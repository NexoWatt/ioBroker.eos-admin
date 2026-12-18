"""NexoWatt EOS – isolierte Vermittlung fest bestätigter Systemaufträge.

Nur über die zugehörige systemd-Socket-Unit starten. Das gemeinsame ioBroker-Konto
darf die Vorschau lesen. Für jede Wirkung muss das registrierte Wartungsgerät den
exakten Plan bzw. den Listenabruf mit einer neuen Einmalanforderung bestätigen.
Der Dienst besitzt keinen Netzwerkzugang und startet keine externen Programme.
"""

import importlib.util
import io
import json
import os
from pathlib import Path
import pwd
import re
import secrets
import select
import signal
import socket
import stat
import struct
import sys
import time
from collections import deque

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import ec, utils


ROOT = Path("/usr/local/lib/nexowatt-updates")
CONFIG = Path("/etc/nexowatt-updates")
SOCKET = "/run/nexowatt-updates/control.sock"
APT_SOCKET = "/run/nexowatt-updates/apt.sock"
FIELDS = {"challenge": {"action"}, "preview": {"action", "packages"},
          "refresh": {"action", "proof"}, "install": {"action", "packages", "proof"}}


class Refused(Exception):
    """Der Aufrufer erhält nur einen definierten Fehlercode."""


def check(condition, reason="SERVICE_UNAVAILABLE"):
    if not condition:
        raise Refused(reason)


def now():
    # Auch ein Ruhezustand des Linux-Hosts verbraucht die Freigabezeit.
    return time.clock_gettime(time.CLOCK_BOOTTIME)


def protected(path, directory=False):
    info = path.lstat()
    check(info.st_uid == 0 and not info.st_mode & 0o022)
    if directory:
        check(stat.S_ISDIR(info.st_mode))
    else:
        check(stat.S_ISREG(info.st_mode) and info.st_nlink == 1)
    return info


def setting(name, size):
    protected(CONFIG, directory=True)
    path = CONFIG / name
    expected = protected(path)
    check(expected.st_size == size and expected.st_gid == 0 and stat.S_IMODE(expected.st_mode) == 0o644)
    fd = os.open(path, os.O_RDONLY | os.O_CLOEXEC | os.O_NOFOLLOW | os.O_NONBLOCK)
    with os.fdopen(fd, "rb") as stream:
        check(os.path.samestat(expected, os.fstat(fd)))
        data = stream.read(size + 1)
    check(len(data) == size)
    return data


def public_key():
    data = setting("approval.pub", 131)
    check(re.fullmatch(rb"04[0-9a-f]{128}\n", data))
    return ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), bytes.fromhex(data.decode("ascii")))


def enabled():
    check(setting("enabled", 2) == b"1\n")


def maintenance_stamp():
    """Only trust a successful full refresh attested by the local system manager."""
    try:
        parent = protected(CONFIG, directory=True)
        stamp = protected(CONFIG / "apt-success")
        if parent.st_gid != 0 or stat.S_IMODE(parent.st_mode) != 0o755:
            return None
        if setting("apt-success", 2) != b"1\n":
            return None
        if not os.path.samestat(stamp, protected(CONFIG / "apt-success")):
            return None
        return stamp.st_mtime
    except (OSError, Refused):
        # Older deployments only have APT's own stamp or the signed indexes.
        return None


def index_date():
    """Die 48-Stunden-Sperre gilt auch bei direktem Zugriff auf den Socket."""
    directory = Path("/var/lib/apt/lists")
    protected(directory, directory=True)
    files = []
    for path in directory.iterdir():
        if path.name.endswith("_InRelease"):
            files.append(path)
            check(len(files) <= 64, "MANUAL_REVIEW")
    check(files, "MANUAL_REVIEW")
    try:
        stamp = protected(Path("/var/lib/apt/periodic/update-success-stamp")).st_mtime
    except FileNotFoundError:
        stamp = None
    maintenance = maintenance_stamp()
    if maintenance is not None:
        stamp = max(stamp or 0, maintenance)
    security = [path for path in files if re.search(r"(?:^|[-_/])security[_-]", path.name)]
    current = time.time()
    if stamp is not None and (not security or current - stamp <= 172800):
        date = stamp
    else:
        dates = []
        for path in security or files:
            info = protected(path)
            check(info.st_size > 0 and info.st_mtime <= current + 60, "MANUAL_REVIEW")
            dates.append(info.st_mtime)
        date = max(stamp or 0, min(dates)) if security else max(dates)
    check(-60 <= current - date <= 172800, "MANUAL_REVIEW")
    return date


def runtime_version(text):
    match = re.fullmatch(r"(?:[0-9]+:)?([0-9]{1,6})\.([0-9]{1,6})\.([0-9]{1,6})(?:[-+].+)?", text)
    check(match and all(part == "0" or not part.startswith("0") for part in match.groups()), "MANUAL_REVIEW")
    return tuple(map(int, match.groups()))


def validate_plan(helper, packages):
    raw = json.dumps(packages, separators=(",", ":"), ensure_ascii=True).encode("ascii") + b"\n"
    plan = helper.read_plan(io.BytesIO(raw))
    for (name, _), (installed, version) in plan.items():
        if name in {"nodejs", "npm"}:
            old, new = runtime_version(installed), runtime_version(version)
            check(new[0] == old[0] and new >= old, "MANUAL_REVIEW")
            if name == "nodejs":
                floor = {22: (22, 23, 4), 24: (24, 22, 1)}.get(new[0])
                check(floor and new >= floor, "MANUAL_REVIEW")
    return raw


class Approvals:
    """Nur der Elternprozess stellt Nonces aus und verbraucht sie vor dem Fork."""

    def __init__(self):
        self.pending = {}

    def issue(self):
        current = now()
        self.pending = {n: limit for n, limit in self.pending.items() if limit > current}
        check(len(self.pending) < 16, "BUSY")
        nonce = secrets.token_hex(32)
        self.pending[nonce] = current + 60
        return nonce

    def verify(self, action, packages, proof):
        denied = "AUTHORIZATION_FAILED"
        check(isinstance(proof, dict) and proof.keys() == {"nonce", "signature"}, denied)
        nonce, signature = proof["nonce"], proof["signature"]
        check(isinstance(nonce, str) and re.fullmatch("[0-9a-f]{64}", nonce), denied)
        deadline = self.pending.pop(nonce, 0)
        check(deadline > now(), denied)
        check(isinstance(signature, str) and re.fullmatch("[0-9a-f]{128}", signature), denied)
        rows = [[p["name"], p["arch"], p["installed"], p["version"]] for p in packages]
        message = json.dumps(["nexowatt-eos-system-v1", nonce, action, rows],
                             separators=(",", ":"), ensure_ascii=True).encode("ascii")
        der = utils.encode_dss_signature(int(signature[:64], 16), int(signature[64:], 16))
        key = public_key()
        try:
            key.verify(der, message, ec.ECDSA(hashes.SHA256()))
        except InvalidSignature as error:
            raise Refused(denied) from error
        return deadline, key.public_numbers()


def receive(peer, maximum, deadline):
    buf = bytearray()
    while len(buf) < maximum:
        remaining = deadline - now()
        check(remaining > 0)
        peer.settimeout(remaining)
        data = peer.recv(min(16384, maximum - len(buf)))
        check(data)
        buf.extend(data)
        if b"\n" in data:
            check(data.count(b"\n") == 1 and data.endswith(b"\n"), "MANUAL_REVIEW")
            return bytes(buf)
    raise Refused("MANUAL_REVIEW")


def require_eof(peer, deadline):
    remaining = deadline - now()
    check(remaining > 0)
    peer.settimeout(remaining)
    check(peer.recv(1) == b"", "MANUAL_REVIEW")


def reply(peer, text):
    peer.settimeout(1)
    peer.sendall(text.encode("ascii") + b"\n")


def apt_channel():
    """A challenge is tied to one local system job and cannot survive its exit."""
    location = Path(APT_SOCKET)
    protected(location.parent, directory=True)
    info = location.lstat()
    check(stat.S_ISSOCK(info.st_mode) and info.st_uid == 0 and info.st_gid == os.getegid()
          and stat.S_IMODE(info.st_mode) == 0o660)
    peer = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
    try:
        deadline = now() + 3
        peer.settimeout(3)
        peer.connect(APT_SOCKET)
        credentials = peer.getsockopt(socket.SOL_SOCKET, socket.SO_PEERCRED, struct.calcsize("3i"))
        check(struct.unpack("3i", credentials)[1] == 0)
        nonce = receive(peer, 65, deadline)
        check(re.fullmatch(rb"[0-9a-f]{64}\n", nonce))
        return peer, nonce[:-1].decode("ascii")
    except BaseException:
        peer.close()
        raise


class Transaction:
    """PackageKit liest zuerst die validierte Liste, dann eine eigene Bestätigung."""

    def __init__(self, peer, action, payload, approval):
        self.peer = peer
        self.action = action
        self.payload = payload
        self.approval = approval
        self.ready = self.confirmed = False

    def emit(self, code):
        check(code == "READY" and not self.ready)
        if self.approval:
            # Keine vorauseilende Bestätigung oder bereits geschlossene Sitzung.
            check(not select.select([self.peer], [], [], 0)[0], "AUTHORIZATION_FAILED")
        reply(self.peer, code)
        self.ready = True

    def readline(self, limit):
        if self.payload is not None:
            data, self.payload = self.payload, None
            check(not self.ready and len(data) < limit)
            return data
        if not self.approval:
            return b""
        check(self.ready and not self.confirmed and limit == 9)
        deadline = min(self.approval[0], now() + 4)
        check(receive(self.peer, 9, deadline) == b"CONFIRM\n", "AUTHORIZATION_FAILED")
        require_eof(self.peer, deadline)
        self.confirmed = True
        return b"CONFIRM\n"

    def read(self, size):
        check(size == 1 and self.confirmed)
        return b""

    def run(self, helper):
        index = None if self.action == "refresh" else index_date()

        def guarded_host(*, refresh_index):
            pk, client, authorize, compare = helper.existing_host(refresh_index=refresh_index)

            def guard():
                authorize()
                enabled()
                if index is not None:
                    check(index_date() == index, "MANUAL_REVIEW")
                if self.approval:
                    deadline, key = self.approval
                    check(public_key().public_numbers() == key and now() < deadline, "AUTHORIZATION_FAILED")
                    if self.confirmed:
                        # Der lokale Beobachter endet vor dem Client. Nach Übergabe an
                        # PackageKit ist ein Verbindungsverlust kein Erfolgsnachweis.
                        signal.alarm(115 if refresh_index else 1790)
            return pk, client, guard, compare

        result = helper.run(self, self.emit, guarded_host, refresh_index=self.action == "refresh")
        if result is not None:
            reply(self.peer, "FAILED" if self.ready and result != "SUCCESS" else result)


class AptTransaction(Transaction):
    """Read-only resolver here. Only a signed, confirmed request may leave the broker."""

    def __init__(self, peer, action, payload, approval, resolver, channel, body):
        super().__init__(peer, action, payload, approval)
        self.resolver = resolver
        self.channel = channel
        self.body = body

    def run(self, helper):
        index = None
        if self.action != "refresh":
            index = index_date()
            try:
                self.resolver.preview(helper.read_plan(self))
            except self.resolver.PlanMismatch as error:
                raise Refused("MANUAL_REVIEW") from error
            check(index_date() == index, "MANUAL_REVIEW")
        self.emit("READY")
        if self.action == "preview":
            return
        self.readline(9)
        enabled()
        deadline, key = self.approval
        check(public_key().public_numbers() == key and now() < deadline, "AUTHORIZATION_FAILED")
        check(index is None or index_date() == index, "MANUAL_REVIEW")
        self.channel.settimeout(2)
        self.channel.sendall(self.body)
        self.channel.shutdown(socket.SHUT_WR)
        limit = 115 if self.action == "refresh" else 1790
        signal.alarm(limit)
        end = now() + limit
        result = receive(self.channel, 8, end)
        require_eof(self.channel, end)
        check(result in (b"SUCCESS\n", b"FAILED\n"))
        reply(self.peer, result[:-1].decode("ascii"))


def dispatch(helper, transaction, listener):
    # GI/D-Bus bleiben im kurzlebigen Kind. Auch bei einer blockierten Bibliothek
    # erzwingt der Kernel die Deadline. Der Elternprozess erlaubt nur einen Auftrag.
    pid = os.fork()
    if pid == 0:
        exit_code = 1
        try:
            signal.signal(signal.SIGALRM, signal.SIG_DFL)
            signal.alarm(15)
            listener.close()
            transaction.run(helper)
            exit_code = 0
        except (Refused, OSError, ValueError) as error:
            if not transaction.ready:
                reply(transaction.peer, str(error) if isinstance(error, Refused) else "SERVICE_UNAVAILABLE")
            exit_code = 0
        finally:
            os._exit(exit_code)
    _, status = os.waitpid(pid, 0)
    if status != 0:
        print("EOS_SYSTEM_UPDATE_WORKER_INTERRUPTED", file=sys.stderr, flush=True)


class Broker:
    def __init__(self, helper, uid, resolver=None):
        self.helper = helper
        self.uid = uid
        self.resolver = resolver
        self.channel = None
        self.approvals = Approvals()
        self.attempts = deque()

    def close_channel(self):
        if self.channel is not None:
            self.channel.close()
            self.channel = None
            self.approvals.pending.clear()

    def handle(self, peer, listener):
        credentials = peer.getsockopt(socket.SOL_SOCKET, socket.SO_PEERCRED, struct.calcsize("3i"))
        check(struct.unpack("3i", credentials)[1] == self.uid, "AUTHORIZATION_FAILED")
        current = now()
        while self.attempts and current - self.attempts[0] >= 60:
            self.attempts.popleft()
        check(len(self.attempts) < 32, "BUSY")
        self.attempts.append(current)
        enabled()
        deadline = current + 3
        body = receive(peer, 270000, deadline)
        check(b"\r" not in body, "MANUAL_REVIEW")
        obj = json.loads(body.decode("ascii"), object_pairs_hook=self.helper.unique_fields)
        check(isinstance(obj, dict), "MANUAL_REVIEW")
        action = obj.get("action")
        check(isinstance(action, str) and obj.keys() == FIELDS.get(action), "MANUAL_REVIEW")
        if action in {"challenge", "preview"}:
            require_eof(peer, deadline)
        if action == "challenge":
            if self.resolver is None:
                reply(peer, self.approvals.issue())
            else:
                self.close_channel()
                self.channel, nonce = apt_channel()
                self.approvals.pending[nonce] = current + 60
                reply(peer, nonce)
            return
        payload = validate_plan(self.helper, obj["packages"]) if "packages" in obj else None
        if self.resolver is not None:
            if action == "preview":
                dispatch(self.helper, AptTransaction(peer, action, payload, None, self.resolver, None, None), listener)
                return
            try:
                check(self.channel is not None, "AUTHORIZATION_FAILED")
                approval = self.approvals.verify(action, obj.get("packages", []), obj["proof"])
                dispatch(self.helper, AptTransaction(peer, action, payload, approval, self.resolver,
                                                     self.channel, body), listener)
            finally:
                self.close_channel()
            return
        approval = None
        if action != "preview":
            approval = self.approvals.verify(action, obj.get("packages", []), obj["proof"])
        dispatch(self.helper, Transaction(peer, action, payload, approval), listener)

    def serve(self, listener):
        listener.settimeout(90)
        while True:
            try:
                peer, _ = listener.accept()
            except TimeoutError:
                self.close_channel()
                return
            with peer:
                try:
                    self.handle(peer, listener)
                    continue
                except Refused as error:
                    result = str(error)
                except (self.helper.ManualReview, ValueError, RecursionError):
                    result = "MANUAL_REVIEW"
                except OSError:
                    result = "SERVICE_UNAVAILABLE"
                try:
                    reply(peer, result)
                except OSError:
                    # Nach Verbindungsabbruch wird der Auftrag nicht wiederholt.
                    print("EOS_SYSTEM_UPDATE_PEER_CLOSED", file=sys.stderr, flush=True)
                if result in {"BUSY", "AUTHORIZATION_FAILED"}:
                    # Kein ungebremster Annahmezyklus bei dauerhaften Fehlversuchen.
                    time.sleep(0.1)


def load_program(name):
    path = ROOT / name
    protected(path)
    spec = importlib.util.spec_from_file_location(path.stem, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def main(args):
    direct = args[:1] == ["--apt"]
    if direct:
        args = args[1:]
    check(sys.flags.isolated and sys.flags.dont_write_bytecode and args in ([], ["--check-permissions"]))
    uid = pwd.getpwnam("eos-maintenance").pw_uid
    caller = pwd.getpwnam("iobroker").pw_uid
    check(uid > 0 and uid == os.getuid() == os.geteuid() and caller > 0 and caller != uid)
    check(Path(__file__) == ROOT / "broker.py")
    for directory in (ROOT, *ROOT.parents, *CONFIG.parents):
        protected(directory, directory=True)
    protected(Path(__file__))
    helper = load_program("eos-packagekit.py")
    resolver = load_program("apt_plan.py") if direct else None
    public_key()
    if args:
        if direct:
            resolver.preflight()
            return
        for refresh in (True, False):
            _, _, authorize, _ = helper.existing_host(refresh_index=refresh)
            authorize()
        return
    check(os.environ.pop("LISTEN_PID", "") == str(os.getpid()) and os.environ.pop("LISTEN_FDS", "") == "1")
    with socket.socket(fileno=3) as listener:
        check(listener.family == socket.AF_UNIX and listener.type == socket.SOCK_STREAM
              and listener.getsockname() == SOCKET and listener.getsockopt(socket.SOL_SOCKET, socket.SO_ACCEPTCONN))
        address = os.environ.pop("NOTIFY_SOCKET")
        check(address.startswith(("/", "@")))
        with socket.socket(socket.AF_UNIX, socket.SOCK_DGRAM) as notify:
            notify.settimeout(2)
            notify.sendto(b"READY=1", "\0" + address[1:] if address.startswith("@") else address)
        Broker(helper, caller, resolver).serve(listener)


if __name__ == "__main__":
    try:
        main(sys.argv[1:])
    except Exception:
        # Keine Paketlisten, Schlüssel oder Busdetails ins Dienstprotokoll schreiben.
        sys.exit("EOS_SYSTEM_UPDATE_SERVICE_UNAVAILABLE")
