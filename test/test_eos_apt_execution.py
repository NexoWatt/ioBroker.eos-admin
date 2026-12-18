"""Isolated APT submission tests. No real package module, lock or installer is used."""

from contextlib import contextmanager
import importlib.util
import os
from pathlib import Path
import sys
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch


ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("execution", ROOT / "deploy/maintenance/apt_execution.py")
execution = importlib.util.module_from_spec(spec)
spec.loader.exec_module(execution)
PLAN = {("nodejs", "arm64"): ("24.22.3-1nodesource1", "24.24.0-1nodesource1")}


class Execution(unittest.TestCase):
    def setUp(self):
        self.events = []
        self.locked = False
        self.config = Mock()
        self.config.find_b.return_value = False
        self.config.find_file.return_value = "/var/lib/dpkg/status"
        self.config.find_dir.return_value = "/var/cache/apt/archives/"
        self.config.value_list.return_value = []
        self.api = SimpleNamespace(
            SystemLock=self.lock, config=self.config, pkgsystem_is_locked=lambda: self.locked,
            CURSTATE_NOT_INSTALLED=0, CURSTATE_INSTALLED=6, CURSTATE_CONFIG_FILES=5,
        )
        self.before = SimpleNamespace(_cache=self.snapshot(), commit=Mock(side_effect=self.commit))
        self.after = SimpleNamespace(_cache=self.snapshot())
        self.caches = iter([self.before, self.after])
        self.apt = SimpleNamespace(Cache=self.cache)
        self.resolver = Mock()
        self.resolver.resolve.side_effect = lambda *args: self.events.append("resolve")
        self.resolver.verify_installed.side_effect = lambda *args: self.events.append("verify")
        self.guard = Mock(side_effect=lambda: self.events.append("guard"))
        for item in (patch.dict(sys.modules, {"apt": self.apt, "apt_pkg": self.api}),
                     patch.dict(os.environ, {"DEBIAN_FRONTEND": "noninteractive"}, clear=True),
                     patch.object(os, "geteuid", return_value=0, create=True)):
            item.start()
            self.addCleanup(item.stop)

    @staticmethod
    def snapshot():
        return SimpleNamespace(packages=[SimpleNamespace(current_state=n) for n in (0, 5, 6)])

    @contextmanager
    def lock(self):
        self.assertFalse(self.locked)
        self.locked = True
        self.events.append("lock")
        try:
            yield
        finally:
            self.locked = False
            self.events.append("unlock")

    @contextmanager
    def cache(self, *, memonly):
        self.assertTrue(self.locked)
        self.assertIs(memonly, True)
        self.events.append("open")
        try:
            yield next(self.caches)
        finally:
            self.events.append("close")

    def commit(self, *, allow_unauthenticated):
        self.assertTrue(self.locked)
        self.assertIs(allow_unauthenticated, False)
        self.events.append("commit")
        return True

    def run_job(self):
        return execution.install(self.resolver, PLAN, self.guard)

    def test_exact_cache_validated_then_committed_once_then_reopened_under_lock(self):
        self.assertIs(self.run_job(), True)
        self.assertEqual(self.events, [
            "lock", "open", "resolve", "guard", "commit", "close", "open", "verify", "close", "unlock",
        ])
        self.resolver.resolve.assert_called_once_with(self.before, PLAN, self.api)
        self.before.commit.assert_called_once_with(allow_unauthenticated=False)
        self.resolver.verify_installed.assert_called_once_with(self.after, PLAN, self.api)
        self.config.set.assert_any_call("Dpkg::Options::", "--force-confold")
        self.config.set.assert_any_call("Acquire::AllowInsecureRepositories", "false")
        self.config.set.assert_any_call("Dpkg::Use-Pty", "false")

    def test_wrong_identity_interactive_or_overridden_environment_rejected(self):
        with patch.object(os, "geteuid", return_value=1000), self.assertRaises(PermissionError):
            self.run_job()
        for override in ({"APT_CONFIG": "/tmp/untrusted"}, {"DEBIAN_FRONTEND": "dialog"}):
            with patch.dict(os.environ, override), self.assertRaises(PermissionError):
                self.run_job()
        self.assertEqual(self.events, [])

    def test_no_lock_bypass_alternate_paths_or_unsafe_overrides(self):
        for name, result in (("find_b", True), ("find_file", "/tmp/status"), ("find_dir", "/tmp/cache/"),
                             ("value_list", ["--force-all"])):
            with self.subTest(name=name), patch.object(self.config, name, return_value=result):
                with self.assertRaises(RuntimeError):
                    self.run_job()
        self.assertEqual(self.events, [])

    def test_unrelated_unconfigured_package_blocks_submission(self):
        self.before._cache.packages.append(SimpleNamespace(current_state=1))
        with self.assertRaises(RuntimeError):
            self.run_job()
        self.resolver.resolve.assert_not_called()
        self.before.commit.assert_not_called()
        self.assertFalse(self.locked)

    def test_resolution_failure_propagates_and_cannot_submit(self):
        self.resolver.resolve.side_effect = ValueError("changed plan")
        with self.assertRaisesRegex(ValueError, "changed plan"):
            self.run_job()
        self.guard.assert_not_called()
        self.before.commit.assert_not_called()
        self.assertFalse(self.locked)

    def test_revocation_after_resolution_never_reaches_commit(self):
        self.guard.side_effect = PermissionError("expired")
        with self.assertRaisesRegex(PermissionError, "expired"):
            self.run_job()
        self.resolver.resolve.assert_called_once()
        self.before.commit.assert_not_called()
        self.assertFalse(self.locked)

    def test_commit_errors_or_unconfirmed_result_never_trigger_retry(self):
        self.before.commit.side_effect = OSError("transaction interrupted")
        with self.assertRaises(execution.InstallationUncertain) as caught:
            self.run_job()
        self.assertIsInstance(caught.exception.__cause__, OSError)
        self.before.commit.assert_called_once()
        self.resolver.verify_installed.assert_not_called()
        self.assertFalse(self.locked)

    def test_negative_commit_is_not_success(self):
        self.before.commit.side_effect = None
        self.before.commit.return_value = False
        with self.assertRaises(execution.InstallationUncertain):
            self.run_job()
        self.before.commit.assert_called_once()
        self.resolver.verify_installed.assert_not_called()

    def test_failed_postcondition_is_uncertain(self):
        self.resolver.verify_installed.side_effect = ValueError("old package remains")
        with self.assertRaises(execution.InstallationUncertain) as caught:
            self.run_job()
        self.assertIsInstance(caught.exception.__cause__, ValueError)
        self.before.commit.assert_called_once()
        self.assertFalse(self.locked)

    def test_incomplete_dpkg_configuration_after_commit_is_uncertain(self):
        self.after._cache.packages.append(SimpleNamespace(current_state=2))
        with self.assertRaises(execution.InstallationUncertain):
            self.run_job()
        self.before.commit.assert_called_once()
        self.resolver.verify_installed.assert_not_called()


if __name__ == "__main__":
    unittest.main()
