"""Prüft den lokalen APT-Plan über PackageKit und startet nur einen bestätigten Auftrag.

Nur als normaler Dienstbenutzer über /usr/bin/python3 -I -B starten. Die vorhandene
Hostberechtigung bleibt Voraussetzung. Der Aufrufer begrenzt Laufzeit und Ausgabe.
Keine Paketnamen aus Browseranfragen und keine Anforderung zusätzlicher Rechte.
"""

import json
import os
import re
import sys
import time


class ManualReview(Exception):
    """Der APT-Plan lässt sich nicht eindeutig bestätigen."""


class NoInstaller(Exception):
    """Der vorhandene Systemdienst ist nicht ohne Rückfrage verfügbar."""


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


def existing_host():
    if os.geteuid() == 0 or os.getuid() == 0:
        raise NoInstaller
    import apt_pkg
    import gi

    gi.require_version("PackageKitGlib", "1.0")
    from gi.repository import Gio, GLib, PackageKitGlib as pk

    apt_pkg.init_system()
    bus = Gio.bus_get_sync(Gio.BusType.SYSTEM, None)
    control = pk.Control.new()

    def authorize():
        if not control.get_properties(None) or control.props.backend_name not in {"apt", "aptcc"}:
            raise NoInstaller
        reply = bus.call_sync(
            "org.freedesktop.PackageKit", "/org/freedesktop/PackageKit", "org.freedesktop.PackageKit",
            "CanAuthorize", GLib.Variant("(s)", ("org.freedesktop.packagekit.system-update",)),
            None, Gio.DBusCallFlags.NONE, 2000, None,
        )
        if reply.unpack() != (int(pk.AuthorizeEnum.YES),):
            raise NoInstaller

    client = pk.Client.new()
    client.set_interactive(False)
    client.set_cache_age(4294967295)
    return pk, client, authorize, apt_pkg.version_compare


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


def run(stream, emit, host=existing_host):
    try:
        plan = read_plan(stream)
    except (ManualReview, ValueError, RecursionError):
        return "MANUAL_REVIEW"
    try:
        pk, client, authorize, compare = host()
        authorize()
        ids, simulated = preview(pk, client, compare, plan)
        emit("READY")
        confirmation = stream.readline(9)
        if not confirmation:
            return None
        if confirmation != b"CONFIRM\n" or stream.read(1):
            return "FAILED"
        # Bei gesperrtem Paketmanager keinen verspäteten Auftrag nachreichen.
        deadline = time.monotonic() + 10
        require(preview(pk, client, compare, plan) == (ids, simulated))
        authorize()
        trusted = 1 << int(pk.TransactionFlagEnum.ONLY_TRUSTED)
        require(trusted == 2 and time.monotonic() < deadline)
    except ManualReview:
        return "MANUAL_REVIEW"
    except Exception:
        # GI/DBus-Fehler dürfen weder Hostdetails noch Anmeldedialoge auslösen.
        return "NO_INSTALLER"
    try:
        result = checked(pk, client.update_packages(trusted, ids, None, progress, None))
        require(result.get_role() == pk.RoleEnum.UPDATE_PACKAGES and result.get_transaction_flags() == trusted)
        require(installed_versions(pk, client, plan) == {key: new for key, (_, new) in plan.items()})
    except Exception:
        # Nach dem Start ist auch ein Verbindungsabbruch kein sicherer Erfolg.
        return "FAILED"
    return "SUCCESS"


if __name__ == "__main__":
    outcome = run(sys.stdin.buffer, lambda state: print(state, flush=True))
    if outcome is not None:
        print(outcome, flush=True)
