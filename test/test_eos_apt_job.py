"""End-to-end socket protocol with real keys. No privileges or active package manager needed."""
import importlib.util
import io
import json
import os
from pathlib import Path
import socket
import struct
import sys
import tempfile
import threading
import unittest
from unittest.mock import Mock, patch
from types import SimpleNamespace


def load(relpath):
    source = Path(__file__).resolve().parents[1] / relpath
    spec = importlib.util.spec_from_file_location(source.stem, source)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


if sys.platform == "linux":
    from cryptography.hazmat.primitives import hashes
    from cryptography.hazmat.primitives.asymmetric import ec, utils
    client = load("deploy/eos-packagekit.py")
    broker = load("deploy/maintenance/broker.py")
    job = load("deploy/maintenance/apt_job.py")
    plan_module = load("deploy/maintenance/apt_plan.py")
    row = dict(name="nodejs", arch="arm64", installed="24.22.3-1nodesource1", version="24.24.0-1nodesource1")
    plan = [row]


def line(obj):
    return json.dumps(obj, separators=(",", ":")).encode("ascii") + b"\n"


def sign(key, action, nonce, packages):
    rows = [[p[k] for k in ("name", "arch", "installed", "version")] for p in packages]
    payload = line(["nexowatt-eos-system-v1", nonce, action, rows])[:-1]
    der = key.sign(payload, ec.ECDSA(hashes.SHA256()))
    r, s = utils.decode_dss_signature(der)
    return dict(nonce=nonce, signature=f"{r:064x}{s:064x}")


@unittest.skipUnless(sys.platform == "linux", "Linux socket semantics")
class DirectApt(unittest.TestCase):
    def replace(self, module, name, **kwargs):
        patcher = patch.object(module, name, **kwargs)
        self.addCleanup(patcher.stop)
        return patcher.start()

    def setUp(self):
        self.private = ec.generate_private_key(ec.SECP256R1())
        self.public = self.replace(broker, "public_key", return_value=self.private.public_key())
        self.enabled = self.replace(broker, "enabled")
        self.index = self.replace(broker, "index_date", return_value=12345)
        self.auth = self.replace(job, "validate_peer")
        self.replace(broker.signal, "alarm")
        self.preview = self.replace(plan_module, "preview")
        self.execution = Mock()
        self.execution.install.side_effect = lambda _, p, guard: guard() is None
        self.refresh = self.replace(job, "refresh", side_effect=lambda _, guard: guard() is None)
        self.errors = []
        self.threads = []
        self.service = broker.Broker(client, os.getuid(), plan_module)
        self.open = self.replace(broker, "apt_channel", side_effect=self.channel)
        self.replace(broker, "dispatch", side_effect=lambda h, tx, _: tx.run(h))
        self.addCleanup(self.finish)

    def start(self, handler):
        sock, peer = socket.socketpair()

        def run():
            with sock:
                try:
                    handler(sock)
                except (broker.Refused, client.ManualReview, OSError) as exc:
                    self.errors.append(exc)

        thread = threading.Thread(target=run, daemon=True)
        self.threads.append(thread)
        thread.start()
        peer.settimeout(3)
        return peer

    def finish(self):
        self.service.close_channel()
        for thread in self.threads:
            thread.join(3)
            self.assertFalse(thread.is_alive())

    def channel(self):
        def run(sock):
            job.process_request(sock, broker, client, plan_module, self.execution)

        peer = self.start(run)
        nonce = broker.receive(peer, 65, broker.now() + 2).decode("ascii").strip()
        self.assertRegex(nonce, "^[0-9a-f]{64}$")
        return peer, nonce

    def exchange(self, action, body=b"", on_ready=None):
        def handle(sock):
            try:
                self.service.handle(sock, None)
            except broker.Refused as error:
                if not self.service.channel:
                    broker.reply(sock, str(error))

        with self.start(handle) as peer:
            return client.exchange(peer, action, io.BytesIO(body), on_ready or Mock())

    def test_exact_nodesource_upgrade_no_packagekit_and_no_replay(self):
        with patch.object(client, "existing_host", side_effect=AssertionError):
            self.assertEqual(self.exchange("preview", line(plan)), "READY")
            self.open.assert_not_called()
            self.execution.install.assert_not_called()
            nonce = self.exchange("challenge")
            proof = sign(self.private, "install", nonce, plan)
            payload = line(proof) + line(plan) + b"CONFIRM\n"
            ready = Mock()
            self.assertEqual(self.exchange("install", payload, ready), "SUCCESS")
            ready.assert_called_once_with("READY")
            self.assertEqual(self.exchange("install", payload), "AUTHORIZATION_FAILED")
            self.assertEqual(self.preview.call_count, 2)
            self.execution.install.assert_called_once()
            self.assertEqual(self.execution.install.call_args.args[1], {
                ("nodejs", "arm64"): ("24.22.3-1nodesource1", "24.24.0-1nodesource1")})
            self.assertEqual(self.service.approvals.pending, {})
            self.refresh.assert_not_called()
            self.assertEqual(self.errors, [])

    def test_refresh_requires_confirmation_and_has_no_packages(self):
        nonce = self.exchange("challenge")
        data = line(sign(self.private, "refresh", nonce, []))
        self.assertEqual(self.exchange("refresh", data), "FAILED")
        self.refresh.assert_not_called()
        nonce = self.exchange("challenge")
        data = line(sign(self.private, "refresh", nonce, [])) + b"CONFIRM\n"
        self.assertEqual(self.exchange("refresh", data), "SUCCESS")
        self.refresh.assert_called_once()
        self.index.assert_not_called()
        self.execution.install.assert_not_called()

    def test_direct_job_rejects_reuse_tampering_major_and_extra_keys(self):
        prior = None
        for case in ("altered", "replay", "major", "unsigned", "extra", "trailing", "refresh"):
            with self.subTest(case=case):
                peer, nonce = self.channel()
                rows = [dict(row, version="25.0.0-1")] if case == "major" else plan
                proof = sign(self.private, "install", nonce, rows)
                data = dict(action="install", proof=proof, packages=rows)
                if case == "altered":
                    data["packages"] = [dict(row, version="24.25.0-1")]
                    prior = proof
                if case == "replay":
                    data["proof"] = prior
                if case == "unsigned":
                    data.pop("proof")
                if case == "extra":
                    data["options"] = []
                if case == "refresh":
                    data = dict(action="refresh", proof=proof)
                with peer:
                    peer.sendall(line(data) + (b"more" if case == "trailing" else b""))
                    peer.shutdown(socket.SHUT_WR)
                    self.assertEqual(peer.recv(10), b"")
        self.execution.install.assert_not_called()
        self.refresh.assert_not_called()

    def test_recheck_at_handover_denies_changed_index_or_key(self):
        nonce = self.exchange("challenge")
        body = line(sign(self.private, "install", nonce, plan)) + line(plan) + b"CONFIRM\n"
        self.assertNotEqual(self.exchange("install", body, lambda _: setattr(self.index, "return_value", 456)), "SUCCESS")
        self.execution.install.assert_not_called()
        peer, nonce = self.channel()
        with peer:
            self.public.return_value = ec.generate_private_key(ec.SECP256R1()).public_key()
            peer.sendall(line(dict(action="refresh", proof=sign(self.private, "refresh", nonce, []))))
            peer.shutdown(socket.SHUT_WR)
            self.assertEqual(peer.recv(10), b"")
        self.refresh.assert_not_called()

    def test_unknown_job_result_is_not_success_or_automatic_retry(self):
        self.execution.install.side_effect = OSError("no final status")
        nonce = self.exchange("challenge")
        body = line(sign(self.private, "install", nonce, plan)) + line(plan) + b"CONFIRM\n"
        self.assertEqual(self.exchange("install", body), "UNKNOWN")
        self.execution.install.assert_called_once()


@unittest.skipUnless(sys.platform == "linux", "Linux socket semantics")
class Boundary(unittest.TestCase):
    def test_identity_checks_use_live_kernel_credentials(self):
        sock = Mock(family=socket.AF_UNIX, type=socket.SOCK_STREAM)
        sock.getsockname.return_value = job.SOCKET
        accounts = {"iobroker": SimpleNamespace(pw_uid=999), "eos-maintenance": SimpleNamespace(pw_uid=900, pw_gid=901)}
        with patch.object(job.pwd, "getpwnam", side_effect=accounts.__getitem__), \
                patch.object(broker, "setting", return_value=b"900:901\n"):
            for uid, gid in [(999, 901), (900, 0), (0, 0), (998, 901)]:
                sock.getsockopt.return_value = struct.pack("3i", 1, uid, gid)
                with self.assertRaises(broker.Refused):
                    job.validate_peer(sock, broker)
            sock.getsockopt.return_value = struct.pack("3i", 1, 900, 901)
            job.validate_peer(sock, broker)

    def test_refresh_marks_only_success_and_passes_fixed_options(self):
        with patch.object(job.subprocess, "Popen") as start, patch.object(broker, "protected"), \
                patch.object(broker, "enabled"), patch.object(job, "stamp_success") as mark:
            proc = start.return_value.__enter__.return_value
            proc.wait.return_value = 100
            self.assertFalse(job.refresh(broker, Mock()))
            mark.assert_not_called()
            proc.wait.return_value = 0
            self.assertTrue(job.refresh(broker, Mock()))
            mark.assert_called_once()
            self.assertEqual(start.call_args.args[0], job.REFRESH)
            self.assertEqual(job.REFRESH[-1], "update")
            self.assertIn("--error-on=any", job.REFRESH)
            self.assertFalse(start.call_args.kwargs["shell"])
            self.assertNotIn("APT_CONFIG", start.call_args.kwargs["env"])

    def test_removal_cannot_overtake_a_running_job(self):
        import fcntl
        with tempfile.TemporaryDirectory() as folder, patch.object(job, "CONFIG", Path(folder)):
            fd = os.open(folder, os.O_DIRECTORY)
            try:
                with job.shared_lock():
                    with self.assertRaises(BlockingIOError):
                        fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
                fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
            finally:
                os.close(fd)

    def test_refresh_timeout_never_creates_success_marker_or_retries(self):
        with patch.object(job.subprocess, "Popen") as start, patch.object(broker, "protected"), \
                patch.object(job.os, "killpg") as terminate, patch.object(job, "stamp_success") as mark:
            proc = start.return_value.__enter__.return_value
            proc.wait.side_effect = job.subprocess.TimeoutExpired(job.REFRESH, 100)
            with self.assertRaises(job.subprocess.TimeoutExpired):
                job.refresh(broker, Mock())
            start.assert_called_once()
            terminate.assert_called_once_with(proc.pid, job.signal.SIGKILL)
            mark.assert_not_called()

    def test_refresh_marker_is_atomic_and_refuses_a_replaced_target(self):
        with tempfile.TemporaryDirectory() as folder, patch.object(broker, "CONFIG", Path(folder)), \
                patch.object(broker, "protected", return_value=SimpleNamespace(st_gid=0, st_mode=0o755)):
            path = Path(folder) / "apt-success"
            job.stamp_success(broker)
            self.assertEqual(path.read_bytes(), b"1\n")
            self.assertEqual(path.stat().st_mode & 0o777, 0o644)
            old = path.stat().st_ino
            with patch.object(broker, "setting", return_value=b"1\n"), \
                    patch.object(job.os, "replace", side_effect=OSError):
                with self.assertRaises(OSError):
                    job.stamp_success(broker)
            self.assertEqual([path], list(Path(folder).iterdir()))
            self.assertEqual(path.stat().st_ino, old)
            with patch.object(broker, "setting", return_value=b"0\n"):
                with self.assertRaises(broker.Refused):
                    job.stamp_success(broker)
            self.assertEqual(path.stat().st_ino, old)


if __name__ == "__main__":
    unittest.main()
