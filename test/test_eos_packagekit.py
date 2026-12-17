"""Isolierte Tests. Weder der reale Systembus noch ein Paketmanager werden aufgerufen."""

import io
import json
import runpy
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
    RoleEnum=Fields(UPDATE_PACKAGES=22), AuthorizeEnum=Fields(YES=1),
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


def result(packages, flags=0, success=True):
    items = list(packages)

    def consume():
        copy = list(items)
        items.clear()
        return copy

    return Fields(
        get_package_array=consume, get_exit_code=lambda: 1 if success else 2, get_error_code=lambda: None,
        get_repo_signature_required_array=list, get_eula_required_array=list,
        get_media_change_required_array=list, get_role=lambda: 22, get_transaction_flags=lambda: flags,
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
        self.assertEqual(self.request(), "NO_INSTALLER")
        self.host.side_effect = None
        self.authorize.side_effect = bridge["NoInstaller"]()
        self.assertEqual(self.request(), "NO_INSTALLER")
        self.client.get_updates.assert_not_called()
        self.assert_no_change()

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

    def test_only_apt_and_noninteractive_authorization(self):
        bus, control, client = Mock(), Mock(), Mock()
        provider = Fields(Control=Fields(new=lambda: control), Client=Fields(new=lambda: client),
                          AuthorizeEnum=pk.AuthorizeEnum)
        repository = Fields(PackageKitGlib=provider, GLib=Mock(), Gio=Mock())
        repository.Gio.bus_get_sync.return_value = bus
        fake_os = Fields(getuid=lambda: 1000, geteuid=lambda: 1000)
        existing = bridge["existing_host"]
        with patch.dict(sys.modules, {"gi": Mock(), "gi.repository": repository, "apt_pkg": Mock()}), \
                patch.dict(existing.__globals__, {"os": fake_os}):
            _, _, authorize, _ = existing()
            client.set_interactive.assert_called_once_with(False)
            client.set_cache_age.assert_called_once_with(4294967295)
            for backend, decision in [("apt", 3), ("aptcc", 2), ("apt", 0), ("dnf", 1)]:
                control.props.backend_name = backend
                bus.call_sync.return_value.unpack.return_value = (decision,)
                with self.assertRaises(bridge["NoInstaller"]):
                    authorize()
            control.props.backend_name = "apt"
            authorize()
            fake_os.geteuid = lambda: 0
            with self.assertRaises(bridge["NoInstaller"]):
                existing()


if __name__ == "__main__":
    unittest.main()
