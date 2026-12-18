"""One systemd connection, one fresh challenge, at most one signed APT action.

There is no general command API. Only the dedicated maintenance identity reaches
this socket. The job checks the exact request independently of the unprivileged
broker. An interrupted or uncertain transaction is never retried automatically.
"""

from contextlib import contextmanager
import fcntl
import importlib.util
import io
import json
import os
from pathlib import Path
import pwd
import signal
import socket
import stat
import struct
import subprocess
import sys
import tempfile


PROGRAM = Path("/usr/local/lib/nexowatt-updates")
CONFIG = Path("/etc/nexowatt-updates")
SOCKET = "/run/nexowatt-updates/apt.sock"
ENV = {"HOME": "/", "LC_ALL": "C", "PATH": "/usr/sbin:/usr/bin:/sbin:/bin",
       "DEBIAN_FRONTEND": "noninteractive", "NEEDRESTART_MODE": "l"}
REFRESH = ("/usr/bin/apt-get", "--error-on=any", "-o", "Acquire::Retries=0",
           "-o", "Acquire::AllowInsecureRepositories=false",
           "-o", "Acquire::AllowWeakRepositories=false", "-o", "Acquire::Check-Valid-Until=true",
           "-o", "Acquire::AllowDowngradeToInsecureRepositories=false",
           "-o", "Acquire::https::Verify-Peer=true", "-o", "Acquire::https::Verify-Host=true",
           "-o", "Acquire::http::Timeout=15", "-o", "Acquire::https::Timeout=15", "update")


@contextmanager
def shared_lock():
    fd = os.open(CONFIG, os.O_DIRECTORY | os.O_CLOEXEC | os.O_NOFOLLOW)
    try:
        fcntl.flock(fd, fcntl.LOCK_SH | fcntl.LOCK_NB)
        if not os.path.samestat(os.fstat(fd), CONFIG.lstat()):
            raise PermissionError()
        yield
    finally:
        os.close(fd)


def verified_broker():
    """Only import code from the administrator's installed, immutable-to-EOS copy."""
    if Path(__file__) != PROGRAM / "apt_job.py":
        raise PermissionError()
    for path in (PROGRAM, *PROGRAM.parents, Path(__file__), PROGRAM / "broker.py"):
        status = path.lstat()
        if path.suffix == ".py":
            valid = stat.S_ISREG(status.st_mode) and status.st_nlink == 1
        else:
            valid = stat.S_ISDIR(status.st_mode)
        if not valid or status.st_uid != 0 or status.st_mode & 0o022:
            raise PermissionError()
    spec = importlib.util.spec_from_file_location("broker", PROGRAM / "broker.py")
    broker = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(broker)
    return broker


def validate_peer(peer, broker):
    broker.check(peer.family == socket.AF_UNIX and peer.type == socket.SOCK_STREAM
                 and peer.getsockname() == SOCKET)
    credentials = peer.getsockopt(socket.SOL_SOCKET, socket.SO_PEERCRED, struct.calcsize("3i"))
    _, uid, gid = struct.unpack("3i", credentials)
    account = pwd.getpwnam("eos-maintenance")
    broker.check(uid > 0 and gid > 0 and account.pw_uid == uid and account.pw_gid == gid
                 and uid != pwd.getpwnam("iobroker").pw_uid)
    identity = f"{uid}:{gid}\n".encode("ascii")
    broker.check(broker.setting("identity", len(identity)) == identity)


def stamp_success(broker):
    """Only a successful full refresh may replace the trusted freshness marker."""
    folder = broker.CONFIG
    parent = broker.protected(folder, directory=True)
    broker.check(parent.st_gid == 0 and stat.S_IMODE(parent.st_mode) == 0o755)
    target = folder / "apt-success"
    if os.path.lexists(target):
        broker.check(broker.setting("apt-success", 2) == b"1\n")
    with tempfile.NamedTemporaryFile(dir=folder, prefix=".apt-success-", delete=False) as handle:
        path = Path(handle.name)
        try:
            handle.write(b"1\n")
            handle.flush()
            os.fchmod(handle.fileno(), 0o644)
            os.fsync(handle.fileno())
            handle.close()
            os.replace(path, target)
        finally:
            path.unlink(missing_ok=True)
    directory = os.open(folder, os.O_DIRECTORY | os.O_CLOEXEC | os.O_NOFOLLOW)
    try:
        os.fsync(directory)
    finally:
        os.close(directory)


def refresh(broker, guard):
    broker.protected(Path(REFRESH[0]))
    guard()
    # Only list acquisition has a hard timeout. Never interrupt a dpkg transaction.
    with subprocess.Popen(REFRESH, cwd="/", env=ENV, shell=False, stdin=subprocess.DEVNULL,
                          stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                          close_fds=True, start_new_session=True) as process:
        try:
            status = process.wait(timeout=100)
        except subprocess.TimeoutExpired:
            try:
                os.killpg(process.pid, signal.SIGKILL)
            except ProcessLookupError:
                # The child exited between the timeout and signalling the group.
                process.wait()
            raise
        if status != 0:
            return False
    broker.enabled()
    stamp_success(broker)
    return True


def process_request(peer, broker, helper, resolver, execution):
    """A closed connection after a handover means unknown outcome to the observer."""
    validate_peer(peer, broker)
    broker.enabled()
    key = broker.public_key().public_numbers()
    approvals = broker.Approvals()
    nonce = approvals.issue()
    deadline = approvals.pending[nonce]
    broker.reply(peer, nonce)
    body = broker.receive(peer, 270000, deadline)
    broker.require_eof(peer, deadline)
    broker.check(b"\r" not in body)
    obj = json.loads(body.decode("ascii"), object_pairs_hook=helper.unique_fields)
    broker.check(type(obj) is dict)
    action = obj.get("action")
    broker.check(action in ("refresh", "install") and obj.keys() == broker.FIELDS[action])
    packages = obj.get("packages", [])
    plan = None
    if action == "install":
        plan = helper.read_plan(io.BytesIO(broker.validate_plan(helper, packages)))
    limit, signed_key = approvals.verify(action, packages, obj["proof"])
    broker.check(key == signed_key and deadline == limit)
    index = broker.index_date() if plan else None

    def guard():
        broker.enabled()
        validate_peer(peer, broker)
        broker.check(broker.public_key().public_numbers() == key)
        if plan:
            broker.check(index == broker.index_date())
        broker.check(broker.now() < deadline)

    guard()
    if plan:
        success = execution.install(resolver, plan, guard)
    else:
        success = refresh(broker, guard)
    broker.reply(peer, "SUCCESS" if success is True else "FAILED")


def main():
    if (sys.argv[1:] or not sys.flags.isolated or not sys.flags.dont_write_bytecode
            or sys.executable != "/usr/bin/python3" or os.getuid() != 0 or os.geteuid() != 0
            or os.getgid() != 0 or os.getegid() != 0):
        raise PermissionError()
    os.environ.clear()
    os.environ.update(ENV)
    os.chdir("/")
    os.umask(0o022)
    with socket.socket(fileno=os.dup(0)) as peer, shared_lock():
        # Keep the maintenance connection away from APT and package scripts.
        with open(os.devnull, "rb") as null:
            os.dup2(null.fileno(), 0)
        broker = verified_broker()
        for directory in broker.CONFIG.parents:
            broker.protected(directory, directory=True)
        helper = broker.load_program("eos-packagekit.py")
        resolver = broker.load_program("apt_plan.py")
        execution = broker.load_program("apt_execution.py")
        try:
            process_request(peer, broker, helper, resolver, execution)
        except execution.InstallationUncertain:
            print("EOS_APT_OUTCOME_UNKNOWN", file=sys.stderr)
            return 1
        except (broker.Refused, helper.ManualReview, resolver.PlanMismatch, ValueError, RuntimeError,
                SystemError, PermissionError):
            broker.reply(peer, "FAILED")
            return 1
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception:
        # Never disclose package metadata, identities or approval data to the journal.
        sys.exit("EOS_APT_JOB_INTERRUPTED")
