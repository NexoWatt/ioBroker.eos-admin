"""Isolierte Tests. Weder der reale Systembus noch ein Paketmanager werden aufgerufen."""

import io
import json
import runpy
import socket
import stat
import struct
import sys
import unittest
from pathlib import Path
from types import SimpleNamespace as Fields
from unittest.mock import Mock, patch


bridge = runpy.run_path(str(Path(__file__).resolve().parents[1] / "deploy" / "eos-packagekit.py"))
pk = Fields(
    InfoEnum=Fields(INSTALLED=1, LOW=3, ENHANCEMENT=4, NORMAL=5, BUGFIX=6,
                    IMPORTANT=7, SECURITY=8, UPDATING=11, INSTALLING=12),
    TransactionFlagEnum=Fields(ONLY_TRUSTED=1, SIMULATE=2),
    FilterEnum=Fields(INSTALLED=2), ExitEnum=Fields(SUCCESS=1),
    RoleEnum=Fields(UPDATE_PACKAGES=22, REFRESH_CACHE=13), AuthorizeEnum=Fields(YES=1),
)
pkg = dict(name="nodejs:arm64", installed="22.23.4-1", version="22.24.0-1", arch="arm64")
dep = dict(name="libfoo2", installed="neu", version="1:2.4-1+deb13u1", arch="all")
confirm = b"CONFIRM\n"


def package(row, info, source="debian-security-main", version=None):
    name = row["name"].split(":")[0]
    arch = row["arch"]
    version = version or row["version"]
    return Fields(
        get_name=lambda: name, get_version=lambda: version, get_arch=lambda: arch,
        get_info=lambda: info, get_id=lambda: f"{name};{version};{arch};{source}",
    )


def result(packages, flags=0, success=True, role=22):
    items = list(packages)

    def consume():
        copy = list(items)
        items.clear()
        return copy

    return Fields(
        get_package_array=consume, get_exit_code=lambda: 1 if success else 2, get_error_code=lambda: None,
        get_repo_signature_required_array=list, get_eula_required_array=list,
        get_media_change_required_array=list, get_role=lambda: role, get_transaction_flags=lambda: flags,
    )


class PackageKitBridge(unittest.TestCase):
    def setUp(self):
        self.installed = [package(pkg, 1, version=pkg["installed"])] * 2
        self.available = [package(pkg, 8)]
        self.simulation = [package(pkg, 11), package(dep, 12)]
        self.client = Mock()
        self.client.resolve.side_effect = lambda *_: result(self.installed)
        self.client.get_updates.side_effect = lambda *_: result(self.available)
        self.client.update_packages.side_effect = lambda flags, *_: result(self.simulation, flags)
        self.authorize = Mock()
        self.host = Mock(return_value=(pk, self.client, self.authorize, lambda new, old: (new > old) - (new < old)))
        self.emitted = []

    def request(self, rows=None, authorization=confirm):
        data = rows if rows is not None else [pkg, dep]
        line = data if isinstance(data, bytes) else json.dumps(data).encode("ascii") + b"\n"
        return bridge["run"](io.BytesIO(line + authorization), self.emitted.append, self.host)

    def assert_no_change(self):
        self.assertTrue(all(call.args[0] == 6 for call in self.client.update_packages.call_args_list))

    def test_confirmed_uses_only_preexisting_ids_and_trusted_packages(self):
        self.client.resolve.side_effect = [
            result(self.installed), result(self.installed), result([package(pkg, 1), package(dep, 1)]),
        ]
        self.assertEqual(self.request(), "SUCCESS")
        self.assertEqual(self.emitted, ["READY"])
        self.assertEqual(self.authorize.call_count, 2)
        updates = self.client.update_packages.call_args_list
        self.assertEqual([call.args[0] for call in updates], [6, 6, 2])
        for call in updates:
            self.assertEqual(call.args[1], ["nodejs;22.24.0-1;arm64;debian-security-main"])

    def test_provider_eof_only_previews(self):
        self.assertIsNone(self.request(authorization=b""))
        self.assertEqual(self.emitted, ["READY"])
        self.assertEqual(self.client.update_packages.call_count, 1)
        self.assert_no_change()

    def test_malformed_confirmation(self):
        for bad in [b"YES\n", confirm * 2, b"CONFIRM", b"confirm\n", confirm + b"x"]:
            self.assertEqual(self.request(authorization=bad), "FAILED")
        self.assert_no_change()

    def test_invalid_plans_never_reach_packagekit(self):
        for invalid in [
            [], [dep], [pkg] * 257, [pkg, dict(pkg, name="nodejs")], [dict(pkg, option="--yes")],
            [dict(pkg, name="nodejs:amd64")], [dict(pkg, installed=pkg["version"])],
            [dict(pkg, name="-apt")], [dict(pkg, name="nodejs;foo")], [dict(pkg, version="1\n")],
            [dict(pkg, version=True)], [dict(pkg, installed=None)], [dict(pkg, arch="native")],
            [dict(pkg, version="1:2.3-")], [dict(pkg, version="1.0;foo")],
            b'[{"name":"a","name":"b"}]\n', b"[" * 262145 + b"\n", b"[]", b"\xff\n",
        ]:
            self.assertEqual(self.request(rows=invalid), "MANUAL_REVIEW")
        self.host.assert_not_called()
        self.assertFalse(self.emitted)

    def test_missing_installer_or_denied(self):
        self.host.side_effect = ImportError()
        self.assertEqual(self.request(), "NO_PACKAGEKIT")
        self.host.side_effect = None
        self.authorize.side_effect = bridge["NoInstaller"]()
        self.assertEqual(self.request(), "NO_INSTALLER")
        self.client.get_updates.assert_not_called()
        self.assert_no_change()

    def refresh(self, data=confirm):
        return bridge["run"](io.BytesIO(data), self.emitted.append, self.host, refresh_index=True)

    def test_refresh_only_after_confirm_has_no_package_operation(self):
        self.client.refresh_cache.return_value = result([], role=pk.RoleEnum.REFRESH_CACHE)
        self.assertEqual(self.refresh(), "SUCCESS")
        self.assertEqual(self.emitted, ["READY"])
        self.host.assert_called_once_with(refresh_index=True)
        self.assertEqual(self.authorize.call_count, 2)
        self.client.refresh_cache.assert_called_once_with(True, None, bridge["progress"], None)
        self.client.resolve.assert_not_called()
        self.client.get_updates.assert_not_called()
        self.client.update_packages.assert_not_called()

    def test_refresh_rejects_package_lists_and_malformed_confirmation(self):
        self.assertIsNone(self.refresh(b""))
        for data in [b"\n", b"[]\n" + confirm, b"CONFIRM", confirm * 2, confirm + b"x", b"yes\n"]:
            self.assertEqual(self.refresh(data), "FAILED")
        self.client.refresh_cache.assert_not_called()
        self.client.update_packages.assert_not_called()

    def test_refresh_checks_permissions_before_and_after_confirmation(self):
        for reason in ("MissingPackageKit", "MissingBackend", "NotAuthorized"):
            error = bridge[reason]()
            self.emitted.clear()
            self.authorize.side_effect = [error]
            self.assertEqual(self.refresh(), error.reason)
            self.assertEqual(self.emitted, [])
            self.authorize.side_effect = [None, error]
            self.assertEqual(self.refresh(), error.reason)
            self.assertEqual(self.emitted, ["READY"])
        self.client.refresh_cache.assert_not_called()
        self.client.update_packages.assert_not_called()

    def test_refresh_requires_confirmed_result_and_role(self):
        untrusted = result([], role=pk.RoleEnum.REFRESH_CACHE)
        untrusted.get_repo_signature_required_array = lambda: ["key"]
        for response in [result([], role=pk.RoleEnum.UPDATE_PACKAGES), untrusted,
                         result([], success=False, role=pk.RoleEnum.REFRESH_CACHE), RuntimeError("bus lost")]:
            self.client.refresh_cache.side_effect = [response]
            self.assertEqual(self.refresh(), "FAILED")
        self.client.update_packages.assert_not_called()

    def test_cli_accepts_only_explicit_modes_and_no_signed_downgrade(self):
        main = bridge["main"]
        stream = io.BytesIO(confirm)
        emit = self.emitted.append
        with patch.dict(main.__globals__, {"run": Mock(return_value="SUCCESS"), "protected_host": lambda: False}):
            operation = main.__globals__["run"]
            for args in [["--refresh-index", "nodejs"], ["--refresh-index", "--refresh-index"],
                         ["refresh"], ["--help"], ["--refresh-index=true"]]:
                self.assertEqual(main(args, stream, emit), "MANUAL_REVIEW")
            operation.assert_not_called()
            self.assertEqual(main(["--challenge"], stream, emit), "DIRECT")
            for args in [["--signed-refresh"], ["--signed-install"]]:
                self.assertEqual(main(args, stream, emit), "SERVICE_UNAVAILABLE")
            operation.assert_not_called()
            for args in [[], ["--refresh-index"]]:
                self.assertEqual(main(args, stream, emit), "SUCCESS")
                operation.assert_called_with(stream, emit, refresh_index=bool(args))

    def test_protected_install_never_uses_direct_packagekit_or_a_different_peer(self):
        main = bridge["main"]
        operation = Mock()
        with patch.dict(main.__globals__, {"run": operation, "protected_host": lambda: True}):
            for args in [["--install"], ["--refresh-index"]]:
                self.assertEqual(main(args, io.BytesIO(confirm), self.emitted.append), "AUTHORIZATION_FAILED")
            with patch.object(socket, "socket") as connect, patch.object(socket, "SO_PEERCRED", 17, create=True), \
                    patch.object(socket, "AF_UNIX", 1, create=True):
                remote = connect.return_value.__enter__.return_value
                remote.getsockopt.return_value = struct.pack("3i", 123, 1000, 1000)
                self.assertEqual(main(["--challenge"], io.BytesIO(), self.emitted.append), "SERVICE_UNAVAILABLE")
                remote.sendall.assert_not_called()
            operation.assert_not_called()

    def test_partial_marker_or_unprotected_socket_fails_closed(self):
        root = Fields(st_uid=0, st_mode=stat.S_IFDIR | 0o755)
        enabled = Fields(st_uid=0, st_mode=stat.S_IFREG | 0o644)
        sock = Fields(st_uid=0, st_mode=stat.S_IFSOCK | 0o660)
        check = bridge["protected_host"]
        with patch("os.lstat", side_effect=[root,enabled,root,sock]):
            self.assertTrue(check())
        for values in [[FileNotFoundError(),sock], [root,FileNotFoundError()],
                       [root,enabled,root,Fields(st_uid=0,st_mode=stat.S_IFSOCK | 0o666)],
                       [root,enabled,root,Fields(st_uid=1000,st_mode=sock.st_mode)]]:
            with patch("os.lstat",side_effect=values), patch.dict(bridge["main"].__globals__, {"run": Mock()}) as env:
                self.assertEqual(bridge["main"](["--challenge"], io.BytesIO(), self.emitted.append), "SERVICE_UNAVAILABLE")
                env["run"].assert_not_called()

    def test_approval_client_requires_exact_acknowledgement_and_strict_result(self):
        proof = {"nonce":"cd"*32, "signature":"12"*64}
        line = json.dumps(proof).encode() + b"\n"
        for ack, response, expected in [(confirm,b"SUCCESS\n","SUCCESS"), (b"",b"SUCCESS\n","FAILED"),
                                        (confirm+b"x",b"SUCCESS\n","FAILED"), (confirm,b"SUCCESS\nextra","UNKNOWN")]:
            left, right = socket.socketpair()
            with left, right:
                left.settimeout(1)
                right.settimeout(1)
                right.sendall(b"READY\n" + response)
                right.shutdown(socket.SHUT_WR)
                output = []
                result = bridge["exchange"](left,"refresh",io.BytesIO(line+ack),output.append)
                self.assertEqual(output,["READY"])
                self.assertEqual(result, expected)
                left.close()
                with right.makefile("rb") as stream:
                    self.assertEqual(json.loads(stream.readline()), {"action":"refresh","proof":proof})
                    self.assertEqual(stream.read(),confirm if ack == confirm else b"")

    def test_invalid_installation_or_ambiguous_candidate(self):
        for installed in [[], self.installed + [package(pkg, 1)], self.installed + [package(dep, 1)]]:
            self.client.resolve.side_effect = lambda *_, values=installed: result(values)
            self.assertEqual(self.request(), "MANUAL_REVIEW")
        self.client.resolve.side_effect = lambda *_: result(self.installed)
        for rows in [[], [package(pkg, 9)], [package(pkg, 8, version="22.25.0")],
                     [package(pkg, 8), package(pkg, 8, source="other")], [package(pkg, 8, source="a;b")]]:
            self.available = rows
            self.assertEqual(self.request(), "MANUAL_REVIEW")
        self.client.update_packages.assert_not_called()

    def test_reject_downgrade(self):
        self.host.return_value = (pk, self.client, self.authorize, lambda *_: -1)
        self.assertEqual(self.request(), "MANUAL_REVIEW")
        self.client.update_packages.assert_not_called()

    def test_unexpected_changes_cannot_be_committed(self):
        scenarios = [[], self.simulation[:1], self.simulation * 2,
                     self.simulation + [package(dict(dep, name="extra"), 12)],
                     [package(pkg, 11, source="other"), package(dep, 12)],
                     [package(pkg, 11), package(dep, 12, version="2")]]
        for action in (1, 13, 14, 15, 19, 20, 23):
            scenarios.append([package(pkg, action), package(dep, 12)])
        for rows in scenarios:
            self.simulation = rows
            self.assertEqual(self.request(), "MANUAL_REVIEW")
        self.assertFalse(self.emitted)
        self.assert_no_change()

    def test_auth_revocation_and_source_change_after_preview(self):
        self.authorize.side_effect = [None, bridge["NoInstaller"]()]
        self.assertEqual(self.request(), "NO_INSTALLER")
        self.authorize.side_effect = None
        self.client.update_packages.side_effect = [
            result(self.simulation, 6), result([package(pkg, 11), package(dep, 12, source="changed")], 6),
        ]
        self.assertEqual(self.request(), "MANUAL_REVIEW")
        self.assert_no_change()

    def test_failed_installation_is_not_retried(self):
        self.client.update_packages.side_effect = [
            result(self.simulation, 6), result(self.simulation, 6), result([], 2, success=False),
        ]
        self.assertEqual(self.request(), "FAILED")
        self.assertEqual(self.client.update_packages.call_count, 3)

    def test_incomplete_installation_is_not_reported_as_success(self):
        self.assertEqual(self.request(), "FAILED")
        self.assertEqual(self.client.resolve.call_count, 3)

    def test_delayed_second_preview_is_never_committed(self):
        with patch.dict(bridge["run"].__globals__, {"time": Fields(monotonic=Mock(side_effect=[1, 12]))}):
            self.assertEqual(self.request(), "MANUAL_REVIEW")
        self.assert_no_change()

    def test_installed_security_floor_checked_before_system_bus(self):
        apt = Mock()
        service = bridge["existing_host"]
        repository = Fields(PackageKitGlib=Mock(), GLib=Mock(), Gio=Mock())
        with patch.dict(sys.modules, {"gi":Mock(), "gi.repository":repository, "apt_pkg":apt}), \
                patch.dict(service.__globals__, {"os":Fields(getuid=lambda:1000, geteuid=lambda:1000)}):
            for version in ["1.3.1-1+deb13u1","1.4.0-1","1.4.1~rc1","1.4.1-1+really1.3.1","unknown",None]:
                apt.TagFile.return_value = [{"Package":"packagekit","Status":"install ok installed","Version":version}]
                for refresh in (True,False):
                    with self.assertRaises(bridge["UnsafePackageKit"]):
                        service(refresh_index=refresh)
            repository.Gio.bus_get_sync.assert_not_called()
            apt.TagFile.return_value = []
            with self.assertRaises(bridge["MissingPackageKit"]):
                service()

    def test_only_apt_and_noninteractive_authorization(self):
        bus, control, client = Mock(), Mock(), Mock()
        control.props.version_major, control.props.version_minor, control.props.version_micro = (1, 4, 1)
        provider = Fields(Control=Fields(new=lambda: control), Client=Fields(new=lambda: client),
                          AuthorizeEnum=pk.AuthorizeEnum)
        repository = Fields(PackageKitGlib=provider, GLib=Mock(Error=RuntimeError), Gio=Mock())
        repository.Gio.bus_get_sync.return_value = bus
        fake_os = Fields(getuid=lambda: 1000, geteuid=lambda: 1000)
        existing = bridge["existing_host"]
        with patch.dict(sys.modules, {"gi": Mock(), "gi.repository": repository, "apt_pkg": Mock()}), \
                patch.dict(existing.__globals__, {"os": fake_os}):
            sys.modules["apt_pkg"].TagFile.return_value = [
                {"Package":"packagekit", "Status":"install ok installed", "Version":"1.4.1-1+deb13u1"}]
            _, _, authorize, _ = existing()
            client.set_interactive.assert_called_once_with(False)
            client.set_cache_age.assert_called_once_with(4294967295)
            for backend, decision in [("apt", 3), ("aptcc", 2), ("apt", 0), ("dnf", 1)]:
                control.props.backend_name = backend
                bus.call_sync.return_value.unpack.return_value = (decision,)
                with self.assertRaises(bridge["MissingBackend" if backend == "dnf" else "NotAuthorized"]):
                    authorize()
            control.props.backend_name = "apt"
            control.props.version_micro = 0
            with self.assertRaises(bridge["UnsafePackageKit"]):
                authorize()
            control.props.version_micro = 1
            authorize()
            repository.GLib.Variant.assert_called_with("(s)", ("org.freedesktop.packagekit.system-update",))
            _, _, refresh, _ = existing(refresh_index=True)
            client.set_interactive.assert_called_with(False)
            client.set_cache_age.assert_called_with(0)
            refresh()
            repository.GLib.Variant.assert_called_with("(s)", ("org.freedesktop.packagekit.system-sources-refresh",))
            bus.call_sync.side_effect = RuntimeError("missing PackageKit")
            with self.assertRaises(bridge["MissingBackend"]):
                refresh()
            repository.Gio.bus_get_sync.side_effect = RuntimeError("system bus unavailable")
            with self.assertRaises(bridge["MissingBackend"]):
                existing()
            sys.modules["gi"].require_version.side_effect = ValueError("typelib not installed")
            with self.assertRaises(bridge["MissingPackageKit"]):
                existing()
            fake_os.geteuid = lambda: 0
            with self.assertRaises(bridge["NoInstaller"]):
                existing()


if __name__ == "__main__":
    unittest.main()
