"""Prüft den lokalen APT-Plan oder lädt nach Bestätigung ausschließlich Paketlisten.

Nur als normaler Dienstbenutzer über /usr/bin/python3 -I -B starten. Die vorhandene
Hostberechtigung bleibt Voraussetzung. Der Aufrufer begrenzt Laufzeit und Ausgabe.
Keine Paketnamen aus Browseranfragen und keine Anforderung zusätzlicher Rechte.
"""

import json
import os
import re
import socket
import stat
import struct
import sys
import time


class ManualReview(Exception):
    """Der APT-Plan lässt sich nicht eindeutig bestätigen."""


class NoInstaller(Exception):
    """Der vorhandene Systemdienst ist nicht ohne Rückfrage verfügbar."""

    reason = "NO_INSTALLER"


class MissingPackageKit(NoInstaller):
    reason = "NO_PACKAGEKIT"


class MissingBackend(NoInstaller):
    reason = "NO_BACKEND"


class UnsafePackageKit(NoInstaller):
    reason = "PACKAGEKIT_SECURITY"


def verified_packagekit(apt_pkg):
    """GHSA-rrjq-gjgq-xvgj. Never activate an affected daemon over D-Bus."""
    try:
        versions = [row.get("Version") for row in apt_pkg.TagFile("/var/lib/dpkg/status")
                    if row.get("Package") == "packagekit" and row.get("Status") == "install ok installed"]
    except (OSError, ValueError, SystemError) as error:
        raise UnsafePackageKit from error
    if not versions:
        raise MissingPackageKit
    if len(versions) != 1 or not isinstance(versions[0], str):
        raise UnsafePackageKit
    match = re.fullmatch(r"([0-9]{1,4})\.([0-9]{1,4})\.([0-9]{1,4})(?:-[0-9][0-9a-zA-Z.+]*)?", versions[0])
    if not match or "+really" in versions[0]:
        raise UnsafePackageKit
    version = tuple(map(int, match.groups()))
    if version < (1, 4, 1):
        raise UnsafePackageKit
    return version


class NotAuthorized(NoInstaller):
    reason = "NOT_AUTHORIZED"


def require(condition):
    if not condition:
        raise ManualReview


def unique_fields(pairs):
    result = dict(pairs)
    require(len(pairs) == len(result))
    return result


def package_key(name, arch):
    require(isinstance(arch, str) and re.fullmatch(r"[a-z0-9][a-z0-9-]{0,30}", arch))
    require(arch not in {"any", "native", "source"} and not arch.endswith("-"))
    require(isinstance(name, str) and re.fullmatch(r"[a-z0-9][a-z0-9.+-]{1,127}(:[a-z0-9-]{1,31})?", name))
    base, separator, suffix = name.partition(":")
    require(not separator or suffix == arch)
    return base, arch


def check_version(version):
    require(isinstance(version, str) and len(version) <= 256)
    epoch, colon, rest = version.partition(":")
    if colon:
        require(re.fullmatch(r"[0-9]{1,10}", epoch) and int(epoch) <= 2147483647)
    else:
        rest = version
    require(re.fullmatch(r"[0-9][0-9A-Za-z.+~:-]*", rest))
    if "-" in rest:
        require(re.fullmatch(r"[0-9A-Za-z.+~]+", rest.rsplit("-", 1)[1]))


def read_plan(stream):
    line = stream.readline(262145)
    require(len(line) <= 262144 and line.endswith(b"\n"))
    rows = json.loads(line.decode("ascii"), object_pairs_hook=unique_fields)
    require(isinstance(rows, list) and 1 <= len(rows) <= 256)
    plan = {}
    for row in rows:
        require(isinstance(row, dict) and row.keys() == {"name", "arch", "version", "installed"})
        key = package_key(row["name"], row["arch"])
        require(key not in plan)
        check_version(row["version"])
        if row["installed"] != "neu":
            check_version(row["installed"])
            require(row["installed"] != row["version"])
        plan[key] = (row["installed"], row["version"])
    require(any(old != "neu" for old, _ in plan.values()))
    return plan


def existing_host(*, refresh_index=False):
    if os.geteuid() == 0 or os.getuid() == 0:
        raise NoInstaller
    try:
        import gi
        gi.require_version("PackageKitGlib", "1.0")
        from gi.repository import Gio, GLib, PackageKitGlib as pk
        import apt_pkg
    except (ImportError, ValueError) as error:
        raise MissingPackageKit from error
    installed = verified_packagekit(apt_pkg)
    compare = None
    if not refresh_index:
        apt_pkg.init_system()
        compare = apt_pkg.version_compare
    try:
        bus = Gio.bus_get_sync(Gio.BusType.SYSTEM, None)
        control = pk.Control.new()
    except GLib.Error as error:
        raise MissingBackend from error
    # PackageKit prüft RefreshCache und UpdatePackages getrennt.
    action = ("org.freedesktop.packagekit.system-sources-refresh" if refresh_index
              else "org.freedesktop.packagekit.system-update")

    def authorize():
        try:
            if not control.get_properties(None) or control.props.backend_name not in {"apt", "aptcc"}:
                raise MissingBackend
            # A package replacement may leave the former daemon running until restart.
            running = tuple(getattr(control.props, "version_" + key, None) for key in ("major", "minor", "micro"))
            if any(type(field) is not int for field in running) or running != installed:
                raise UnsafePackageKit
            reply = bus.call_sync(
                "org.freedesktop.PackageKit", "/org/freedesktop/PackageKit", "org.freedesktop.PackageKit",
                "CanAuthorize", GLib.Variant("(s)", (action,)),
                None, Gio.DBusCallFlags.NONE, 2000, None,
            )
        except GLib.Error as error:
            raise MissingBackend from error
        if reply.unpack() != (int(pk.AuthorizeEnum.YES),):
            raise NotAuthorized

    client = pk.Client.new()
    client.set_interactive(False)
    client.set_cache_age(0 if refresh_index else 4294967295)
    return pk, client, authorize, compare


def progress(*_args):
    """Keine Paket- oder Systemdetails über die Prozessgrenze ausgeben."""


def checked(pk, result):
    require(result.get_exit_code() == pk.ExitEnum.SUCCESS and result.get_error_code() is None)
    require(not result.get_repo_signature_required_array() and not result.get_eula_required_array()
            and not result.get_media_change_required_array())
    return result


def selected_id(package):
    value = package.get_id()
    require(isinstance(value, str) and len(value) <= 768)
    fields = value.split(";")
    require(len(fields) == 4 and re.fullmatch(r"[A-Za-z0-9_.:+~-]{1,256}", fields[3]))
    require(fields[:3] == [package.get_name(), package.get_version(), package.get_arch()])
    return value


def installed_versions(pk, client, plan):
    # Der APT-Backend kann denselben installierten Datensatz mehrfach liefern.
    # Gleiche Duplikate sind erlaubt, widersprüchliche Versionen nie.
    names = sorted({name for name, _ in plan})
    resolved = client.resolve(1 << int(pk.FilterEnum.INSTALLED), names, None, progress, None)
    installed = {}
    for package in checked(pk, resolved).get_package_array():
        key = package_key(package.get_name(), package.get_arch())
        if key in plan:
            require(package.get_info() == pk.InfoEnum.INSTALLED)
            require(installed.setdefault(key, package.get_version()) == package.get_version())
    return installed


def preview(pk, client, compare, plan):
    installed = installed_versions(pk, client, plan)
    targets = {}
    for key, (old, new) in plan.items():
        if old == "neu":
            require(key not in installed)
        else:
            require(installed.get(key) == old and compare(new, old) > 0)
            targets[key] = new

    candidates = {}
    allowed = {pk.InfoEnum.LOW, pk.InfoEnum.ENHANCEMENT, pk.InfoEnum.NORMAL, pk.InfoEnum.BUGFIX,
               pk.InfoEnum.IMPORTANT, pk.InfoEnum.SECURITY}
    updates = checked(pk, client.get_updates(0, None, progress, None)).get_package_array()
    for package in updates:
        key = package_key(package.get_name(), package.get_arch())
        if key not in targets:
            continue
        require(package.get_info() in allowed and package.get_version() == targets[key])
        identity = selected_id(package)
        require(candidates.setdefault(key, identity) == identity)
    require(candidates.keys() == targets.keys() and candidates)
    ids = sorted(candidates.values())
    flags = (1 << int(pk.TransactionFlagEnum.ONLY_TRUSTED)) | (1 << int(pk.TransactionFlagEnum.SIMULATE))
    require(flags == 6)
    result = checked(pk, client.update_packages(flags, ids, None, progress, None))
    require(result.get_role() == pk.RoleEnum.UPDATE_PACKAGES and result.get_transaction_flags() == flags)
    simulated = {}
    for package in result.get_package_array():
        key = package_key(package.get_name(), package.get_arch())
        require(key in plan and key not in simulated)
        old, new = plan[key]
        action = pk.InfoEnum.INSTALLING if old == "neu" else pk.InfoEnum.UPDATING
        require(package.get_info() == action and package.get_version() == new)
        identity = selected_id(package)
        require(old == "neu" or candidates[key] == identity)
        simulated[key] = identity
    require(simulated.keys() == plan.keys())
    return ids, simulated


def run(stream, emit, host=existing_host, *, refresh_index=False):
    if not refresh_index:
        try:
            plan = read_plan(stream)
        except (ManualReview, ValueError, RecursionError):
            return "MANUAL_REVIEW"
    try:
        pk, client, authorize, compare = host(refresh_index=refresh_index)
        authorize()
        if not refresh_index:
            ids, simulated = preview(pk, client, compare, plan)
        emit("READY")
        confirmation = stream.readline(9)
        if not confirmation:
            return None
        if confirmation != b"CONFIRM\n" or stream.read(1):
            return "FAILED"
        # Bei gesperrtem Paketmanager keinen verspäteten Auftrag nachreichen.
        deadline = time.monotonic() + 10
        if not refresh_index:
            require(preview(pk, client, compare, plan) == (ids, simulated))
        authorize()
        if not refresh_index:
            trusted = 1 << int(pk.TransactionFlagEnum.ONLY_TRUSTED)
            require(trusted == 2)
        require(time.monotonic() < deadline)
    except ManualReview:
        return "MANUAL_REVIEW"
    except NoInstaller as error:
        return error.reason
    except ImportError:
        return "NO_PACKAGEKIT"
    except Exception:
        # GI/DBus-Fehler dürfen weder Hostdetails noch Anmeldedialoge auslösen.
        return "NO_INSTALLER"
    try:
        if refresh_index:
            result = checked(pk, client.refresh_cache(True, None, progress, None))
            require(result.get_role() == pk.RoleEnum.REFRESH_CACHE)
            return "SUCCESS"
        result = checked(pk, client.update_packages(trusted, ids, None, progress, None))
        require(result.get_role() == pk.RoleEnum.UPDATE_PACKAGES and result.get_transaction_flags() == trusted)
        require(installed_versions(pk, client, plan) == {key: new for key, (_, new) in plan.items()})
    except Exception:
        # Nach dem Start ist auch ein Verbindungsabbruch kein sicherer Erfolg.
        return "FAILED"
    return "SUCCESS"


CONFIG = "/etc/nexowatt-updates"
ENDPOINT = "/run/nexowatt-updates/control.sock"
ERRORS = {"MANUAL_REVIEW", "NO_INSTALLER", "NO_PACKAGEKIT", "PACKAGEKIT_SECURITY", "NO_BACKEND", "NOT_AUTHORIZED",
          "SERVICE_UNAVAILABLE", "AUTHORIZATION_FAILED", "BUSY", "CHECK_FAILED"}


def protected_host():
    """Nur eine vollständig fehlende Einrichtung erlaubt den bisherigen PackageKit-Weg."""
    try:
        directory = os.lstat(CONFIG)
    except FileNotFoundError:
        for path in (ENDPOINT, "/usr/local/lib/nexowatt-updates"):
            try:
                os.lstat(path)
            except FileNotFoundError:
                continue
            raise NoInstaller
        return False
    marker = os.lstat(CONFIG + "/enabled")
    for info, kind in ((directory, stat.S_ISDIR), (marker, stat.S_ISREG),
                       (os.lstat(os.path.dirname(ENDPOINT)), stat.S_ISDIR)):
        if not kind(info.st_mode) or info.st_uid != 0 or info.st_mode & 0o022:
            raise NoInstaller
    endpoint = os.lstat(ENDPOINT)
    if not stat.S_ISSOCK(endpoint.st_mode) or endpoint.st_uid != 0 or stat.S_IMODE(endpoint.st_mode) != 0o660:
        raise NoInstaller
    return True


def read_message(stream, limit):
    line = stream.readline(limit + 1)
    require(len(line) <= limit and line.endswith(b"\n"))
    return json.loads(line.decode("ascii"), object_pairs_hook=unique_fields)


def exchange(peer, action, stream, emit):
    """Ein Auftrag pro Verbindung. Nur die Anwendung darf nach READY bestätigen."""
    request = {"action": action}
    signed = action in {"install", "refresh"}
    if signed:
        proof = read_message(stream, 256)
        require(isinstance(proof, dict) and proof.keys() == {"nonce", "signature"})
        require(isinstance(proof["nonce"], str) and re.fullmatch("[0-9a-f]{64}", proof["nonce"]))
        require(isinstance(proof["signature"], str) and re.fullmatch("[0-9a-f]{128}", proof["signature"]))
        request["proof"] = proof
    if action in {"preview", "install"}:
        request["packages"] = read_message(stream, 262144)
    payload = json.dumps(request, separators=(",", ":"), ensure_ascii=True).encode("ascii") + b"\n"
    require(len(payload) <= 270000)
    peer.sendall(payload)
    if not signed:
        peer.shutdown(socket.SHUT_WR)
    with peer.makefile("rb") as reader:
        reply = reader.readline(66).decode("ascii")
        if reply.endswith("\n") and reply[:-1] in ERRORS:
            return reply[:-1]
        if action == "challenge":
            require(re.fullmatch("[0-9a-f]{64}\n", reply) and not reader.read(1))
            return reply[:-1]
        require(reply == "READY\n")
        if not signed:
            require(not reader.read(1))
            return "READY"
        emit("READY")
        if stream.readline(9) != b"CONFIRM\n" or stream.read(1):
            return "FAILED"
        peer.sendall(b"CONFIRM\n")
        peer.shutdown(socket.SHUT_WR)
        peer.settimeout(120 if action == "refresh" else 1800)
        final = reader.readline(66)
        if final in (b"SUCCESS\n", b"FAILED\n") and not reader.read(1):
            return final[:-1].decode("ascii")
        return "UNKNOWN"


def main(args, stream, emit):
    modes = {(): "preview", ("--install",): "install", ("--refresh-index",): "refresh",
             ("--challenge",): "challenge", ("--signed-install",): "install", ("--signed-refresh",): "refresh"}
    action = modes.get(tuple(args))
    if not action:
        return "MANUAL_REVIEW"
    signed = args in (["--signed-install"], ["--signed-refresh"])
    try:
        if not protected_host():
            if signed:
                return "SERVICE_UNAVAILABLE"
            if action == "challenge":
                return "DIRECT"
            return run(stream, emit, refresh_index=action == "refresh")
        if action in {"install", "refresh"} and not signed:
            return "AUTHORIZATION_FAILED"
        with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as peer:
            peer.settimeout(9)
            peer.connect(ENDPOINT)
            # The listening socket is created by the system manager, not by an adapter.
            credentials = peer.getsockopt(socket.SOL_SOCKET, socket.SO_PEERCRED, struct.calcsize("3i"))
            if struct.unpack("3i", credentials)[1] != 0:
                return "SERVICE_UNAVAILABLE"
            return exchange(peer, action, stream, emit)
    except (OSError, NoInstaller):
        return "SERVICE_UNAVAILABLE"
    except (ValueError, RecursionError, ManualReview):
        return "MANUAL_REVIEW"


if __name__ == "__main__":
    outcome = main(sys.argv[1:], sys.stdin.buffer, lambda state: print(state, flush=True))
    if outcome is not None:
        print(outcome, flush=True)
