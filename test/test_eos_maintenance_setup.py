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
from unittest.mock import call, patch


SOURCE = Path(__file__).resolve().parents[1] / 'deploy' / 'maintenance'
spec = importlib.util.spec_from_file_location('setup', SOURCE / 'setup.py')
setup = importlib.util.module_from_spec(spec)
spec.loader.exec_module(setup)


class TrustChecks(unittest.TestCase):
    def test_apt_manifest_does_not_read_polkit_or_packagekit_service(self):
        with patch.object(setup, 'read', side_effect=lambda path: path.name) as read:
            files = setup.source_files(True)
        self.assertEqual(set(files), {setup.PROGRAM / name for name in
                         ('broker.py', 'eos-packagekit.py', 'apt_plan.py', 'apt_execution.py', 'apt_job.py')}
                         | {setup.APT_SOCKET, setup.APT_SERVICE, setup.SOCKET, setup.SERVICE})
        self.assertEqual(files[setup.SERVICE], 'nexowatt-updates-apt.service')
        self.assertNotIn(call(SOURCE / setup.RULE.name), read.call_args_list)
        self.assertNotIn(call(SOURCE / setup.SERVICE.name), read.call_args_list)
        self.assertNotIn(setup.RULE, files)

    def test_apt_setup_does_not_require_or_activate_packagekit(self):
        def absent(_):
            raise KeyError()

        modules = dict(pwd=SimpleNamespace(getpwnam=absent), grp=SimpleNamespace(getgrnam=absent),
                       apt_pkg=SimpleNamespace(VERSION='3.0'),
                       apt=SimpleNamespace(Cache=object, package=SimpleNamespace(
                           Version=SimpleNamespace(sha256=object))), gi=None)
        with patch.dict(sys.modules, modules), patch.object(setup, 'check_packagekit') as pk, \
                patch.object(setup, 'validate_key', return_value=b'public'), patch.object(setup, 'directory'), \
                patch.object(setup, 'source_files', return_value={}), patch.object(setup, 'check_instance_paths'), \
                patch.object(Path, 'read_text', return_value='ID=debian\n'), \
                patch.object(os.path, 'lexists', return_value=False), \
                patch.object(setup, 'unprivileged_caller', return_value=888) as account, \
                patch.object(setup, 'activate') as activate, patch.object(setup, 'command') as run:
            for version in ('247.3-7+deb11u8', 'unknown', '252.38-1~deb12u1'):
                run.side_effect = ['not-found'] * 4 + [version]
                if '252' in version:
                    setup.install('public', direct=True)
                else:
                    with self.assertRaises(setup.SetupError):
                        setup.install('public', direct=True)
            pk.assert_not_called()
            account.assert_called_once_with(True)
            activate.assert_called_once_with({}, b'public', 888, True)
            self.assertTrue(all(c.args[0] == setup.SYSTEMCTL for c in run.call_args_list))
            self.assertEqual(run.call_args.args, (setup.SYSTEMCTL, 'show', '-p', 'Version', '--value'))

    def test_direct_caller_has_no_maintenance_or_administrative_group(self):
        user = SimpleNamespace(pw_uid=999, pw_gid=888)
        for extra in ('sudo', 'disk', 'docker', 'dialout'):
            group = SimpleNamespace(getgrnam=lambda _: SimpleNamespace(gr_gid=888),
                                    getgrgid=lambda n: SimpleNamespace(gr_name=extra if n == 9 else 'iobroker'))
            with patch.dict(sys.modules, dict(pwd=SimpleNamespace(getpwnam=lambda _: user), grp=group)), \
                    patch.object(os, 'getgrouplist', return_value=[888, 9], create=True), \
                    patch.object(setup, 'command') as run:
                if extra == 'dialout':
                    self.assertEqual(setup.unprivileged_caller(True), 888)
                else:
                    with self.assertRaises(setup.SetupError):
                        setup.unprivileged_caller(True)
                run.assert_not_called()

    def test_instance_specific_overrides_are_rejected_even_without_probe_override(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            unit = root / setup.APT_SERVICE.name
            unit.write_bytes(b'example')
            with patch.multiple(setup, UNITS=root, APT_SERVICE=unit), \
                    patch.object(setup, 'command', return_value=str(root)):
                setup.check_instance_paths()
                for name in ('nexowatt-apt@3-123-456.service.d', 'nexowatt-apt@.service.d',
                             'nexowatt-apt@6.service', 'nexowatt-apt@2.service.wants'):
                    override = root / name
                    override.mkdir()
                    with self.assertRaises(setup.SetupError):
                        setup.check_instance_paths()
                    override.rmdir()

    def test_direct_units_allow_only_fixed_exec_and_one_private_connection(self):
        def entries(name, key):
            return [line.split('=', 1)[1] for line in (SOURCE / name).read_text('utf-8').splitlines()
                    if line.startswith(key + '=')]
        for unit, settings in [
                ('nexowatt-updates-apt.service',
                 dict(User='eos-maintenance', Group='eos-maintenance', ProtectSystem='strict',
                      Requires='nexowatt-updates.socket nexowatt-apt.socket',
                      After='nexowatt-updates.socket nexowatt-apt.socket',
                      RestrictAddressFamilies='AF_UNIX', CapabilityBoundingSet='', NoNewPrivileges='yes',
                      ExecStartPre='/usr/bin/python3 -I -B /usr/local/lib/nexowatt-updates/broker.py --apt --check-permissions',
                      ExecStart='/usr/bin/python3 -I -B /usr/local/lib/nexowatt-updates/broker.py --apt')),
                (setup.APT_SOCKET.name,
                 dict(SocketUser='root', SocketGroup='eos-maintenance', SocketMode='0660',
                      ListenStream='/run/nexowatt-updates/apt.sock', DirectoryMode='0755',
                      Accept='yes', MaxConnections='1', RemoveOnStop='yes')),
                (setup.APT_SERVICE.name,
                 dict(User='root', Group='root', StandardInput='socket', StandardOutput='journal',
                      StandardError='journal', Restart='no', RuntimeMaxSec='infinity', ExitType='cgroup',
                      RefuseManualStart='yes', RefuseManualStop='yes', SendSIGKILL='no',
                      ExecStart='/usr/bin/python3 -I -B /usr/local/lib/nexowatt-updates/apt_job.py'))]:
            for name, value in settings.items():
                self.assertEqual(entries(unit, name), [value], (unit, name))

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
        for direct in (False, True):
            with self.subTest(direct=direct), tempfile.TemporaryDirectory() as tmp:
                with patch.object(setup, 'read', side_effect=lambda path: path.read_bytes()):
                    payload = setup.source_files(direct)
                paths = []
                for unit in setup.unit_names(direct):
                    path = Path(tmp) / unit.name
                    path.write_bytes(payload[unit])
                    path.chmod(0o644)
                    paths.append(path)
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
        self.active_jobs = ''
        self.mocked(patch.multiple(setup, PROGRAM=program, CONFIG=cfg, RUNTIME=self.root / 'run',
                                   OWNER=cfg / 'identity', ENABLED=cfg / 'enabled', KEY=cfg / 'approval.pub',
                                   SOCKET=unit, SERVICE=service, WANTED=self.root / 'link', RULE=rule,
                                   APT_SOCKET=self.root / 'apt.socket', APT_SERVICE=self.root / 'apt@.service'))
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
            self.assertEqual(setup.RULE.is_file(), setup.RULE in self.payload)
            self.assertTrue(setup.KEY.is_file())
        self.commands.append(args)
        if args[1] == 'list-units':
            return self.active_jobs

    def prepare_direct(self):
        self.payload.pop(setup.RULE)
        self.payload.update({setup.APT_SOCKET: b'private socket', setup.APT_SERVICE: b'job',
                             setup.PROGRAM / 'apt_job.py': b'job-script'})
        self.mocked(patch.object(setup, 'require_managed_folder'))
        self.mocked(patch.object(Path, 'is_symlink', return_value=True))
        self.mocked(patch.object(os, 'readlink', return_value=str(setup.SOCKET)))
        if sys.platform != 'linux':
            self.mocked(patch.object(setup, 'removal_lease', return_value=setup.nullcontext()))

    def test_direct_install_and_removal_with_or_without_stamp(self):
        self.prepare_direct()
        for with_stamp in (False, True):
            setup.verify_socket.reset_mock()
            setup.activate(self.payload, b'public\n', 888, direct=True)
            self.assertEqual(setup.verify_socket.call_args_list, [call(888), call(989, 'apt.sock')])
            self.assertFalse(setup.RULE.exists())
            self.assertTrue(setup.ENABLED.exists())
            if with_stamp:
                stamp = setup.CONFIG / 'apt-success'
                stamp.write_bytes(b'1\n')
            setup.remove(True)
            if with_stamp:
                setup.read.assert_any_call(stamp, installed=True)
            self.assertEqual(list(self.root.iterdir()), [])
        self.assertIn((setup.SYSTEMCTL, 'stop', 'test.socket', 'test.service', 'apt.socket'), self.commands)
        self.assertFalse(any('apt@.service' in args for args in self.commands))

    def test_direct_failure_at_private_socket_never_enables_or_leaves_units(self):
        self.prepare_direct()
        setup.verify_socket.side_effect = [None, setup.SetupError('socket')]
        with self.assertRaises(setup.SetupError):
            setup.activate(self.payload, b'public\n', 888, direct=True)
        self.assertEqual(list(self.root.iterdir()), [])
        self.assertIn((setup.SYSTEMCTL, 'stop', 'test.socket', 'test.service', 'apt.socket'), self.commands)

    def test_bad_stamp_foreign_file_and_active_job_each_prevent_removal_before_any_stop(self):
        self.prepare_direct()
        setup.activate(self.payload, b'public\n', 888, direct=True)
        for name in ('apt-success', 'foreign'):
            file = setup.CONFIG / name
            file.write_bytes(b'other')
            with self.assertRaises(setup.SetupError):
                setup.remove(True)
            self.assertEqual(file.read_bytes(), b'other')
            file.unlink()
        self.active_jobs = 'nexowatt-apt@4-123-456.service loaded active running'
        with self.assertRaises(setup.SetupError):
            setup.remove(True)
        self.assertTrue(setup.ENABLED.exists())
        self.assertFalse(any(args[1] == 'stop' for args in self.commands))
        setup.clear_account.assert_not_called()

    @unittest.skipUnless(sys.platform == 'linux', 'Verzeichnissperre erfordert Linux')
    def test_direct_removal_cannot_race_a_real_shared_directory_lock(self):
        import fcntl
        self.prepare_direct()
        setup.activate(self.payload, b'public\n', 888, direct=True)
        fd = os.open(setup.CONFIG, os.O_DIRECTORY | os.O_CLOEXEC | os.O_NOFOLLOW)
        try:
            fcntl.flock(fd, fcntl.LOCK_SH | fcntl.LOCK_NB)
            with self.assertRaisesRegex(setup.SetupError, 'APT-Auftrag'):
                setup.remove(True)
            self.assertFalse(any(args[1] == 'stop' for args in self.commands))
            self.assertTrue(setup.ENABLED.exists())
        finally:
            os.close(fd)
        setup.remove(True)
        self.assertEqual(list(self.root.iterdir()), [])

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
