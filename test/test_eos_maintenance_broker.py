"""Linux-only checks with real local sockets and keys. No real package or bus calls."""

import importlib.util
import io
import json
import os
from pathlib import Path
import socket
import stat
import sys
import threading
import unittest
from unittest.mock import Mock, patch


ROOT = Path(__file__).resolve().parents[1]


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, ROOT / path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


if sys.platform == "linux":
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import ec, utils

    broker = load("maintenance", "deploy/maintenance/broker.py")
    read_public_key = broker.public_key
    dispatch_worker = broker.dispatch
    read_index = broker.index_date
    alarm = broker.signal.alarm
    helper = load("bridge", "deploy/eos-packagekit.py")
    fake = load("fixtures", "test/test_eos_packagekit.py")
    plan = [fake.pkg, fake.dep]


def line(data):
    return json.dumps(data, separators=(",", ":")).encode("ascii") + b"\n"


@unittest.skipUnless(sys.platform == "linux", "SO_PEERCRED and systemd require Linux")
class Maintenance(unittest.TestCase):
    def setUp(self):
        self.fake = fake.PackageKitBridge()
        self.fake.setUp()
        self.fake.client.refresh_cache.return_value = fake.result([], role=13)
        self.service = broker.Broker(helper, os.getuid())
        self.key = ec.generate_private_key(ec.SECP256R1())
        self.enabled = self.override(broker, "enabled", return_value=None)
        self.index = self.override(broker, "index_date", return_value=12345)
        self.public = self.override(broker, "public_key", return_value=self.key.public_key())
        self.override(helper, "existing_host", new=self.fake.host)
        self.override(broker.signal, "alarm")
        self.worker = self.override(broker, "dispatch", side_effect=lambda h, tx, _: tx.run(h))

    def override(self, target, key, **options):
        replacement = patch.object(target, key, **options)
        self.addCleanup(replacement.stop)
        return replacement.start()

    def talk(self, operation):
        """One client, one accepted connection, then a simulated idle timeout."""
        server, peer = socket.socketpair()
        listener = Mock()
        listener.accept.side_effect = [(server, None), TimeoutError()]
        errors = []

        def serve():
            try:
                self.service.serve(listener)
            except Exception as error:
                errors.append(error)

        thread = threading.Thread(target=serve)
        thread.start()
        try:
            with peer:
                peer.settimeout(3)
                return operation(peer)
        finally:
            thread.join(5)
            self.assertFalse(thread.is_alive())
            self.assertEqual(errors, [])
            self.assertEqual(server.fileno(), -1)

    def wire(self, data):
        def call(peer):
            peer.sendall(data)
            peer.shutdown(socket.SHUT_WR)
            return peer.recv(128)
        return self.talk(call)

    def exchange(self, action, data=b"", on_ready=None):
        return self.talk(lambda peer: helper.exchange(peer, action, io.BytesIO(data), on_ready or Mock()))

    def proof(self, action, packages=(), nonce=None):
        nonce = nonce or self.exchange("challenge")
        rows = [[p[k] for k in ("name", "arch", "installed", "version")] for p in packages]
        message = line(["nexowatt-eos-system-v1", nonce, action, rows])[:-1]
        signature = self.key.sign(message, ec.ECDSA(hashes.SHA256()))
        r, s = utils.decode_dss_signature(signature)
        return dict(nonce=nonce, signature=f"{r:064x}{s:064x}")

    def test_exact_signed_install_revalidates_trusted_plan(self):
        self.fake.client.resolve.side_effect = [
            fake.result(self.fake.installed), fake.result(self.fake.installed),
            fake.result([fake.package(row, 1) for row in plan]),
        ]
        data = line(self.proof("install", plan)) + line(plan) + b"CONFIRM\n"
        ready = Mock()
        self.assertEqual(self.exchange("install", data, ready), "SUCCESS")
        ready.assert_called_once_with("READY")
        self.assertEqual([c.args[0] for c in self.fake.client.update_packages.call_args_list], [6, 6, 2])
        self.assertEqual(self.fake.authorize.call_count, 2)
        self.assertEqual(self.index.call_count, 3)
        self.assertEqual(self.public.call_count, 3)
        self.assertEqual(self.service.approvals.pending, {})
        self.assertEqual(self.exchange("install", data), "AUTHORIZATION_FAILED")
        self.worker.assert_called_once()

    def test_preview_cannot_install_even_with_confirm_suffix(self):
        self.assertEqual(self.exchange("preview", line(plan)), "READY")
        self.assertEqual(self.wire(line(dict(action="preview", packages=plan)) + b"CONFIRM\n"), b"MANUAL_REVIEW\n")
        self.assertEqual(self.fake.client.update_packages.call_count, 1)
        self.fake.assert_no_change()

    def test_refresh_requires_valid_proof_and_eof(self):
        data = line(self.proof("refresh")) + b"CONFIRM\n"
        self.assertEqual(self.exchange("refresh", data), "SUCCESS")
        self.fake.client.refresh_cache.assert_called_once()
        self.fake.client.update_packages.assert_not_called()
        self.index.assert_not_called()
        self.assertEqual(self.exchange("refresh", data), "AUTHORIZATION_FAILED")
        self.fake.client.refresh_cache.assert_called_once()

    def test_signature_action_order_version_and_key_are_bound(self):
        for rows in (plan[::-1], [dict(fake.pkg, version="22.25.0"), fake.dep]):
            data = line(self.proof("install", plan)) + line(rows) + b"CONFIRM\n"
            self.assertEqual(self.exchange("install", data), "AUTHORIZATION_FAILED")
        self.assertEqual(self.exchange("refresh", line(self.proof("install", plan))), "AUTHORIZATION_FAILED")
        self.public.return_value = ec.generate_private_key(ec.SECP256R1()).public_key()
        data = line(self.proof("refresh")) + b"CONFIRM\n"
        self.assertEqual(self.exchange("refresh", data), "AUTHORIZATION_FAILED")
        self.worker.assert_not_called()
        self.fake.host.assert_not_called()

    def test_expiry_nonce_and_request_caps(self):
        with patch.object(broker, "now", return_value=100) as clock:
            proof = self.proof("refresh")
            for _ in range(15):
                self.assertRegex(self.exchange("challenge"), "^[0-9a-f]{64}$")
            self.assertEqual(self.exchange("challenge"), "BUSY")
            clock.return_value += 60
            self.assertEqual(self.exchange("refresh", line(proof)), "AUTHORIZATION_FAILED")
            self.exchange("challenge")
            self.assertEqual(len(self.service.approvals.pending), 1)
            self.service.attempts.extend([clock.return_value] * 30)
            server, peer = socket.socketpair()
            with server, peer:
                with self.assertRaisesRegex(broker.Refused, "BUSY"):
                    self.service.handle(server, None)
        self.worker.assert_not_called()

    def test_request_schema_and_runtime_policy(self):
        for body in (
            b'{"action":"challenge","action":"challenge"}\n', b'{"action":"apt"}\n',
            b'{"action":[]}\n', b'{"action":"refresh","packages":[],"proof":{}}\n',
            b'{"action":"install","packages":[]}\n', b'{"action":"challenge","args":[]}\n',
            b'{"action":"preview","packages":[{"name":"aa","name":"bb"}]}\n',
            b'{"action":"refresh","proof":{"nonce":"a","nonce":"a"}}\n',
            b'[[]]\n', b'{}\n{}\n', b'\xff\n',
        ):
            self.assertEqual(self.wire(body), b"MANUAL_REVIEW\n")
        for rows in (
            [fake.pkg] * 257, [dict(fake.pkg, version="24.22.1")],
            [dict(fake.pkg, version="1:22.23.3-1")], [dict(fake.pkg, version="22.23.4~rc1")],
            [dict(fake.pkg, version="022.24.0-1")],
            [dict(fake.pkg, installed="24.22.0", version="24.22.0-2")],
            [dict(fake.pkg, installed="23.0.0", version="23.1.0")],
            [dict(fake.pkg, name="npm", installed="11.19.1", version="12.0.0")],
            [dict(fake.pkg, name="npm", installed="11.19.1", version="1:11.19.0")],
            [fake.pkg, dict(fake.dep, name="npm")], [dict(fake.pkg, arch="arm64", flags="--force")],
        ):
            self.assertEqual(self.exchange("preview", line(rows)), "MANUAL_REVIEW")
        self.worker.assert_not_called()

    def test_peer_ownership_and_disabled_service(self):
        server, peer = socket.socketpair()
        with server, peer:
            self.service.uid += 1
            with self.assertRaisesRegex(broker.Refused, "AUTHORIZATION_FAILED"):
                self.service.handle(peer, None)
            self.service.uid -= 1
            self.enabled.side_effect = FileNotFoundError()
            with self.assertRaises(FileNotFoundError):
                self.service.handle(peer, None)
            self.worker.assert_not_called()

    def test_stale_index_and_no_permission_deny_install(self):
        self.index.side_effect = broker.Refused("MANUAL_REVIEW")
        self.assertEqual(self.exchange("preview", line(plan)), "MANUAL_REVIEW")
        self.fake.host.assert_not_called()
        self.index.side_effect = None
        self.fake.authorize.side_effect = helper.NotAuthorized()
        self.assertEqual(self.exchange("preview", line(plan)), "NOT_AUTHORIZED")
        self.fake.client.update_packages.assert_not_called()

    def test_no_preconfirmation_or_malformed_confirmation(self):
        for suffix in (b"", b"CONFIRM", b"YES\n", b"CONFIRM\nx", b"CONFIRM\nCONFIRM\n"):
            message = line(dict(action="refresh", proof=self.proof("refresh")))

            def operation(peer):
                peer.sendall(message)
                self.assertEqual(peer.recv(100), b"READY\n")
                peer.sendall(suffix)
                peer.shutdown(socket.SHUT_WR)
                peer.recv(100)

            self.talk(operation)
        message = line(dict(action="refresh", proof=self.proof("refresh")))
        self.assertNotEqual(self.wire(message + b"CONFIRM\n"), b"SUCCESS\n")
        self.fake.client.refresh_cache.assert_not_called()

    def test_revocation_after_ready_denies_changes(self):
        def revoke(_):
            self.public.return_value = ec.generate_private_key(ec.SECP256R1()).public_key()

        data = line(self.proof("install", plan)) + line(plan) + b"CONFIRM\n"
        self.assertEqual(self.exchange("install", data, revoke), "FAILED")
        self.fake.assert_no_change()

    def test_worker_closes_fds_and_reaps_process_after_simulation(self):
        receive, peer = socket.socketpair()
        with receive, peer, socket.socket(socket.AF_UNIX) as listener:
            peer.settimeout(3)
            tx = broker.Transaction(receive, "preview", line(plan), None)
            with patch.object(broker.signal, "alarm", alarm):
                dispatch_worker(helper, tx, listener)
            self.assertGreaterEqual(listener.fileno(), 0)
            receive.close()
            self.assertEqual(peer.recv(100), b"READY\n")
            self.assertEqual(peer.recv(100), b"")
            with self.assertRaises(ChildProcessError):
                os.waitpid(-1, os.WNOHANG)

    def test_freshness_requires_security_index_or_success_stamp(self):
        security = Path("deb.example_trixie-security_InRelease")
        vendor = Path("vendor.example_node_InRelease")
        current = 1000000
        old = current - 172801
        dates = {security: old, vendor: current}

        def metadata(path, directory=False):
            if directory:
                return None
            if path not in dates:
                raise FileNotFoundError()
            return fake.Fields(st_size=1, st_mtime=dates[path])

        with patch.object(broker, "protected", metadata), patch.object(broker.time, "time", return_value=current), \
                patch.object(Path, "iterdir", return_value=[security, vendor]):
            with self.assertRaisesRegex(broker.Refused, "MANUAL_REVIEW"):
                read_index()
            dates[security] = current
            self.assertEqual(read_index(), current)
            dates[security] = current + 61
            with self.assertRaisesRegex(broker.Refused, "MANUAL_REVIEW"):
                read_index()
            dates[Path("/var/lib/apt/periodic/update-success-stamp")] = current - 1
            self.assertEqual(read_index(), current - 1)
            with patch.object(broker, "maintenance_stamp", return_value=current):
                self.assertEqual(read_index(), current)
            with patch.object(broker, "maintenance_stamp", return_value=current + 61):
                with self.assertRaisesRegex(broker.Refused, "MANUAL_REVIEW"):
                    read_index()

    def test_only_complete_protected_apt_refresh_counts(self):
        directory = fake.Fields(st_gid=0, st_mode=stat.S_IFDIR | 0o755)
        stamp = fake.Fields(st_mtime=45, st_ino=789, st_dev=12)
        replaced = fake.Fields(st_mtime=46, st_ino=790, st_dev=12)
        for mode, value, after, expected in (
            (0o755, b"1\n", stamp, 45), (0o755, b"0\n", stamp, None),
            (0o755, b"1\n", replaced, None), (0o775, b"1\n", stamp, None),
        ):
            directory.st_mode = stat.S_IFDIR | mode
            with patch.object(broker, "protected", side_effect=[directory, stamp, after]), \
                    patch.object(broker, "setting", return_value=value):
                self.assertEqual(broker.maintenance_stamp(), expected)

    def test_root_boundary_rejects_writable_or_relinked_settings(self):
        for owner, mode, links in (
            (1000, stat.S_IFREG | 0o644, 1), (0, stat.S_IFREG | 0o664, 1),
            (0, stat.S_IFREG | 0o644, 2), (0, stat.S_IFLNK | 0o644, 1),
            (0, stat.S_IFREG | 0o655, 1),
        ):
            info = fake.Fields(st_uid=owner, st_gid=0, st_mode=mode, st_nlink=links, st_size=2)
            directory = fake.Fields(st_uid=0, st_mode=stat.S_IFDIR | 0o755)
            with patch.object(Path, "lstat", side_effect=[directory, info]):
                with self.assertRaises(broker.Refused):
                    broker.setting("enabled", 2)

    def test_preflight_checks_both_actions_without_marker_or_package_writes(self):
        account = lambda name: fake.Fields(pw_uid={"eos-maintenance": 997, "iobroker": 998}[name])
        flags = fake.Fields(isolated=True, dont_write_bytecode=True)
        with patch.object(broker.sys, "flags", flags), patch.object(broker.pwd, "getpwnam", account), \
                patch.object(broker.os, "getuid", return_value=997), patch.object(broker.os, "geteuid", return_value=997), \
                patch.object(broker, "__file__", str(broker.ROOT / "broker.py")), patch.object(broker, "protected"), \
                patch.object(broker.importlib.util, "spec_from_file_location", return_value=Mock()), \
                patch.object(broker.importlib.util, "module_from_spec", return_value=helper):
            broker.main(["--check-permissions"])
            self.assertEqual([call.kwargs["refresh_index"] for call in self.fake.host.call_args_list], [True, False])
            self.assertEqual(self.fake.authorize.call_count, 2)
            self.enabled.assert_not_called()
            self.fake.client.refresh_cache.assert_not_called()
            self.fake.client.update_packages.assert_not_called()
            self.fake.authorize.side_effect = helper.NotAuthorized()
            with self.assertRaises(helper.NotAuthorized):
                broker.main(["--check-permissions"])
            with patch.object(broker.os, "geteuid", return_value=0):
                with self.assertRaises(broker.Refused):
                    broker.main(["--check-permissions"])

    def test_wire_size_and_absolute_deadlines(self):
        peer = Mock()
        peer.recv.side_effect = lambda limit: b"x" * limit
        with self.assertRaisesRegex(broker.Refused, "MANUAL_REVIEW"):
            broker.receive(peer, 270000, broker.now() + 2)
        self.assertEqual(peer.recv.call_count, 17)
        with patch.object(broker, "now", side_effect=[100, 103]):
            with self.assertRaises(broker.Refused):
                broker.receive(peer, 270000, 103)
        self.assertEqual(peer.recv.call_count, 18)

    def test_registered_key_encoding(self):
        public = self.key.public_key().public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)
        raw = public.hex().encode("ascii")
        with patch.object(broker, "setting", return_value=raw + b"\n") as setting:
            self.assertEqual(read_public_key().public_numbers(), self.key.public_key().public_numbers())
            setting.assert_called_once_with("approval.pub", 131)
            for bad in (raw, raw.upper() + b"\n", b"04" + b"0" * 128 + b"\n"):
                setting.return_value = bad
                with self.assertRaises((ValueError, broker.Refused)):
                    read_public_key()


if __name__ == "__main__":
    unittest.main()
