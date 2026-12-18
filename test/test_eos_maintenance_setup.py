"""Hosteinrichtung mit Testdateien und simuliertem Systemdienst. Keine Aktivierung."""
import importlib.util
import os
from pathlib import Path
import shutil
import stat
import subprocess
import sys
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch


SOURCE = Path(__file__).resolve().parents[1] / 'deploy' / 'maintenance'
spec = importlib.util.spec_from_file_location('setup', SOURCE / 'setup.py')
setup = importlib.util.module_from_spec(spec)
spec.loader.exec_module(setup)


class TrustChecks(unittest.TestCase):
    def test_old_apt_backend_is_blocked_before_bus_activation(self):
        for value in ('1.3.1-1+deb13u1', '1.4.0', '1.4.1~rc1', '1.4.1-1+really1.3.0', 'x'):
            with patch.object(setup, 'command', return_value='install ok installed ' + value):
                with self.assertRaises(setup.SetupError):
                    setup.check_packagekit()
        with patch.object(setup, 'command', return_value='install ok installed 1.4.1-1') as query:
            setup.check_packagekit()
            self.assertEqual(query.call_args.args[0], '/usr/bin/dpkg-query')
            self.assertEqual(query.call_args.args[-1], 'packagekit')

    def test_bad_paths_do_not_reach_the_reader(self):
        for owner, mode in ((1000, stat.S_IFDIR | 0o755), (0, stat.S_IFDIR | 0o775),
                            (0, stat.S_IFLNK | 0o755)):
            with self.subTest(owner=owner, mode=mode), patch.object(
                    Path, 'lstat', return_value=SimpleNamespace(st_mode=mode, st_uid=owner)):
                with self.assertRaises(setup.SetupError):
                    setup.directory(SOURCE)
        with patch.object(setup, 'STAGE', SOURCE / 'node_modules' / 'deploy' / 'maintenance'):
            with self.assertRaises(setup.SetupError):
                setup.source_files()

    def test_secret_keys_and_malformed_input_rejected(self):
        for wrong in ('', 'ff' * 32, '04' + '1a' * 64 + '\n', '04' + '1A' * 64, '02' + '1a' * 64):
            with self.assertRaises(setup.SetupError):
                setup.validate_key(wrong)

    @unittest.skipUnless(importlib.util.find_spec('cryptography'), 'Python-Kryptografiemodul fehlt')
    def test_key_must_be_point_on_curve(self):
        from cryptography.hazmat.primitives.asymmetric import ec
        from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat
        public = ec.generate_private_key(ec.SECP256R1()).public_key()
        key = public.public_bytes(Encoding.X962, PublicFormat.UncompressedPoint).hex()
        self.assertEqual(setup.validate_key(key), key.encode('ascii') + b'\n')
        with self.assertRaises(setup.SetupError):
            setup.validate_key('04' + '00' * 64)

    def test_shared_account_must_not_have_direct_update_rights(self):
        account = SimpleNamespace(pw_uid=999, pw_gid=888, pw_name='iobroker')
        directory = dict(pwd=SimpleNamespace(getpwnam=lambda _: account),
                         grp=SimpleNamespace(getgrnam=lambda _: SimpleNamespace(gr_gid=888)))
        with patch.dict(sys.modules, directory):
            for result in ('u 1', 'u 0', '', 'u 8'):
                with patch.object(setup, 'command', side_effect=['0', 'u 3', result]):
                    with self.assertRaises(setup.SetupError):
                        setup.unprivileged_caller()
            with patch.object(setup, 'command', side_effect=['0', 'u 3', 'u 2']) as mock:
                self.assertEqual(setup.unprivileged_caller(), 888)
                self.assertEqual([call.args[-1] for call in mock.call_args_list[1:]], list(setup.ACTIONS))
                for call in mock.call_args_list[1:]:
                    self.assertIs(call.kwargs['identity'], account)

    def test_existing_service_cannot_get_an_implicit_exemption(self):
        user = SimpleNamespace(pw_uid=999, pw_gid=888)
        directory = dict(pwd=SimpleNamespace(getpwnam=lambda _: user),
                         grp=SimpleNamespace(getgrnam=lambda _: SimpleNamespace(gr_gid=888)))
        with patch.dict(sys.modules, directory), patch.object(
                Path, 'read_text', return_value='12 (name with ) parens) S ' + ('0 ' * 18) + '123'), patch.object(
                Path, 'stat', return_value=SimpleNamespace(st_uid=999)), patch.object(
                setup, 'command', side_effect=['12', 'u 3', setup.SetupError('Direktrecht')]) as run:
            with self.assertRaises(setup.SetupError):
                setup.unprivileged_caller()
            self.assertEqual(run.call_args.args[-1], '12,123,999')
            self.assertNotIn(0, run.call_args.kwargs['permitted'])

    def test_unit_overrides_block_activation(self):
        for fragment, extras in [('/tmp/fremd', ''), (str(setup.SOCKET), '/etc/override.conf')]:
            with patch.object(setup, 'command', side_effect=[fragment, extras]):
                with self.assertRaises(setup.SetupError):
                    setup.check_units()

    def test_socket_must_have_exact_owner_and_mode(self):
        for uid, gid, mode, ok in [(0, 888, 0o660, True), (0, 888, 0o666, False),
                                  (0, 100, 0o660, False), (100, 888, 0o660, False)]:
            info = SimpleNamespace(st_uid=uid, st_gid=gid, st_mode=stat.S_IFSOCK | mode)
            with patch.object(setup, 'directory'), patch.object(Path, 'lstat', return_value=info):
                if ok:
                    setup.verify_socket(888)
                else:
                    with self.assertRaises(setup.SetupError):
                        setup.verify_socket(888)

    @unittest.skipUnless(sys.platform == 'linux' and shutil.which('systemd-analyze'), 'Linux mit systemd erforderlich')
    def test_unit_syntax(self):
        with tempfile.TemporaryDirectory() as tmp:
            paths = [Path(tmp) / unit.name for unit in (setup.SOCKET, setup.SERVICE)]
            for path in paths:
                path.write_bytes((SOURCE / path.name).read_bytes())
                path.chmod(0o644)
            subprocess.run(['systemd-analyze', 'verify', *paths], check=True, timeout=20)


class Activation(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        cfg = self.root / 'config'
        service = self.root / 'test.service'
        unit = self.root / 'test.socket'
        rule = self.root / 'test.rules'
        program = self.root / 'lib'
        self.payload = {program / 'broker.py': b'broker', program / 'eos-packagekit.py': b'client',
                        service: b'unit', unit: b'socket', rule: b'rule'}
        self.commands = []
        self.mocked(patch.multiple(setup, PROGRAM=program, CONFIG=cfg, RUNTIME=self.root / 'run',
                                   OWNER=cfg / 'identity', ENABLED=cfg / 'enabled', KEY=cfg / 'approval.pub',
                                   SOCKET=unit, SERVICE=service, WANTED=self.root / 'link', RULE=rule))
        for name in ('chown', 'fchown', 'fchmod'):
            self.mocked(patch.object(os, name, create=True))
        for name in ('directory', 'check_units', 'clear_account'):
            self.mocked(patch.object(setup, name))
        self.mocked(patch.object(setup, 'dedicated_identity', return_value=b'989:989\n'))
        self.mocked(patch.object(setup, 'source_files', return_value=self.payload))
        self.mocked(patch.object(setup, 'read', side_effect=lambda path, **_: path.read_bytes()))
        self.mocked(patch.object(setup, 'command', side_effect=self.command))
        self.mocked(patch.object(setup, 'verify_socket'))
        self.mocked(patch.object(Path, 'symlink_to', lambda link, target: link.write_text(str(target))))

    def mocked(self, item):
        item.start()
        self.addCleanup(item.stop)

    def command(self, *args):
        if args[1] == 'start':
            self.assertFalse(setup.ENABLED.exists())
            self.assertTrue(setup.RULE.is_file())
            self.assertTrue(setup.KEY.is_file())
        self.commands.append(args)

    def run_setup(self):
        setup.activate(self.payload, b'test public key\n', 888)

    def test_enable_only_after_readiness_and_remove_only_known_files(self):
        self.run_setup()
        setup.verify_socket.assert_called_once_with(888)
        self.assertEqual(setup.ENABLED.read_bytes(), b'1\n')
        setup.RULE.write_bytes(b'other')
        with self.assertRaises(setup.SetupError):
            setup.remove()
        self.assertTrue(setup.ENABLED.is_file())
        setup.RULE.write_bytes(b'rule')
        with patch.object(Path, 'is_symlink', return_value=True), patch.object(os, 'readlink', return_value=str(setup.SOCKET)):
            setup.remove()
        self.assertEqual(list(self.root.iterdir()), [])
        setup.clear_account.assert_called_once_with(b'989:989\n')

    def test_socket_failure_rolls_back(self):
        setup.verify_socket.side_effect = setup.SetupError('Berechtigungen')
        with self.assertRaises(setup.SetupError):
            self.run_setup()
        self.assertEqual(list(self.root.iterdir()), [])
        self.assertIn((setup.SYSTEMCTL, 'stop', setup.SOCKET.name, setup.SERVICE.name), self.commands)

    def test_first_local_socket_creates_missing_wants_directory_and_undoes_only_its_own(self):
        target = self.root / 'sockets.target.wants'
        with patch.object(setup, 'WANTED', target / setup.SOCKET.name):
            setup.verify_socket.side_effect = setup.SetupError('Stopp nach Aktivierung')
            with self.assertRaises(setup.SetupError):
                self.run_setup()
            self.assertFalse(target.exists())
            self.assertIn((setup.SYSTEMCTL, 'start', setup.SERVICE.name), self.commands)
            target.mkdir()
            other = target / 'existing.socket'
            other.write_bytes(b'other')
            with self.assertRaises(setup.SetupError):
                self.run_setup()
            self.assertEqual(list(target.iterdir()), [other])

    def test_conflict_does_not_replace_or_delete_foreign_file(self):
        setup.SERVICE.write_bytes(b'untouched')
        with self.assertRaises(FileExistsError):
            self.run_setup()
        self.assertEqual(list(self.root.iterdir()), [setup.SERVICE])
        self.assertEqual(setup.SERVICE.read_bytes(), b'untouched')

    def test_stop_failure_does_not_leave_polkit_rights_or_start_link(self):
        def fail(*args):
            if args[1] in ('start', 'stop'):
                raise setup.SetupError('Systemdienst nicht verfügbar')
        setup.command.side_effect = fail
        with self.assertRaises(setup.SetupError):
            self.run_setup()
        self.assertFalse(setup.ENABLED.exists())
        self.assertFalse(setup.RULE.exists())
        self.assertFalse(setup.WANTED.exists())
        setup.clear_account.assert_not_called()


if __name__ == '__main__':
    unittest.main()
