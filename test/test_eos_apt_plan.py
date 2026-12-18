"""Verify exact direct APT plans. EOS_TEST_LOCAL_APT=1 adds a read-only Linux comparison."""

import importlib.util
import os
from pathlib import Path
import re
import subprocess
from types import SimpleNamespace
import unittest


ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("apt_plan", ROOT / "deploy/maintenance/apt_plan.py")
resolver = importlib.util.module_from_spec(spec)
spec.loader.exec_module(resolver)

NODE = ("nodejs", "arm64")
LIB = ("libssl3t64", "arm64")
DATA = ("ca-certificates", "all")
OLD = "24.22.3-1nodesource1"
NEW = "24.24.0-1nodesource1"
PLAN = {NODE: (OLD, NEW), LIB: ("1", "2"), DATA: ("neu", "1")}
# The artificial versions in this fixture sort identically as strings and Debian versions.
API = SimpleNamespace(CURSTATE_INSTALLED=6, SELSTATE_HOLD=2, version_compare=lambda x, y: (x > y) - (x < y))


class Package:
    def __init__(self, key, *, automatic=False):
        name, arch = key
        installed, candidate = PLAN[key]
        self.name = name if arch == "all" else f"{name}:{arch}"
        self.installed = None if installed == "neu" else SimpleNamespace(version=installed, architecture=arch)
        self._pkg = SimpleNamespace(current_state=6 if self.installed else 0, selected_state=1)
        self.candidate = SimpleNamespace(
            architecture=arch, version=candidate, downloadable=True,
            sha256="a" * 64, origins=[SimpleNamespace(trusted=True)],
        )
        self.is_auto_installed = automatic
        self.is_upgradable = self.installed is not None
        self.marked_delete = self.marked_reinstall = self.marked_downgrade = False
        self.marked_install = self.marked_upgrade = False
        self.dependencies = []
        self.requests = []

    def mark_install(self, *, auto_fix, auto_inst, from_user):
        self.requests.append((auto_fix, auto_inst, from_user))
        self.is_auto_installed = not from_user
        self.marked_upgrade = self.installed is not None
        self.marked_install = self.installed is None
        if auto_inst:
            for dep in self.dependencies:
                dep.marked_install = True
                dep.is_auto_installed = True


class Cache(dict):
    def __init__(self):
        self.node = Package(NODE)
        self.lib = Package(LIB, automatic=True)
        self.data = Package(DATA)
        self.node.dependencies = [self.data]
        super().__init__((p.name, p) for p in (self.node, self.lib, self.data))
        self.dpkg_journal_dirty = False
        self.broken_count = 0
        self.after_marking = lambda: None

    def get_changes(self):
        if self.node.requests:
            self.after_marking()
        return [p for p in self.values() if p.marked_upgrade or p.marked_install or p.marked_delete]


class ExactPlan(unittest.TestCase):
    def test_upgrades_preserve_auto_flags_and_only_resolver_adds_dependency(self):
        cache = Cache()
        resolver.resolve(cache, PLAN, API)
        self.assertEqual(cache.node.requests, [(False, True, True)])
        self.assertEqual(cache.lib.requests, [(False, True, False)])
        self.assertEqual(cache.data.requests, [])
        self.assertTrue(cache.data.marked_install and cache.data.is_auto_installed)
        self.assertEqual(cache.node.installed.version, OLD)

    def test_unreviewed_or_unnecessary_dependency_cannot_be_added(self):
        with self.assertRaises(resolver.PlanMismatch):
            resolver.resolve(Cache(), {NODE: (OLD, NEW)}, API)
        cache = Cache()
        cache.node.dependencies.clear()
        with self.assertRaises(resolver.PlanMismatch):
            resolver.resolve(cache, PLAN, API)
        self.assertEqual(cache.data.requests, [])

    def test_no_empty_oversized_new_only_or_substituted_selection(self):
        for plan in (
            {}, {(f"lib{i}", "arm64"): ("1", "2") for i in range(257)}, {DATA: PLAN[DATA]},
            {("nodejs", "armhf"): PLAN[NODE]}, {NODE: ("24.21.1", NEW)}, {NODE: (OLD, "24.25.0")},
        ):
            with self.subTest(count=len(plan), example=next(iter(plan.items()), None)):
                cache = Cache()
                with self.assertRaises(resolver.PlanMismatch):
                    resolver.resolve(cache, plan, API)
                self.assertEqual(cache.node.requests, [])

    def test_held_untrusted_unavailable_or_inconsistent_candidates_fail_before_marking(self):
        for attr, value in (
            ("_pkg.selected_state", API.SELSTATE_HOLD), ("_pkg.current_state", 0),
            ("installed.architecture", "amd64"), ("is_upgradable", False), ("candidate", None),
            ("candidate.architecture", "all"), ("candidate.downloadable", False),
            ("candidate.sha256", None), ("candidate.sha256", "z" * 64), ("candidate.origins", []),
            ("candidate.origins", [SimpleNamespace(trusted=True), SimpleNamespace(trusted=False)]),
        ):
            with self.subTest(attr=attr, value=value):
                cache = Cache()
                field, _, leaf = attr.rpartition(".")
                setattr(getattr(cache.lib, field) if field else cache.lib, leaf, value)
                with self.assertRaises(resolver.PlanMismatch):
                    resolver.resolve(cache, PLAN, API)
                self.assertFalse(cache.node.requests)

    def test_candidate_cannot_be_reinstall_or_downgrade(self):
        for version in (OLD, "24.20.0"):
            cache = Cache()
            cache.node.candidate.version = version
            with self.assertRaises(resolver.PlanMismatch):
                resolver.resolve(cache, {NODE: (OLD, version), DATA: PLAN[DATA]}, API)

    def test_dirty_broken_or_previously_modified_cache_is_rejected(self):
        for attr, value in (("dpkg_journal_dirty", True), ("broken_count", 1)):
            cache = Cache()
            setattr(cache, attr, value)
            with self.assertRaises(resolver.PlanMismatch):
                resolver.resolve(cache, PLAN, API)
            self.assertFalse(cache.node.requests)
        cache = Cache()
        cache.lib.marked_delete = True
        with self.assertRaises(resolver.PlanMismatch):
            resolver.resolve(cache, PLAN, API)
        self.assertFalse(cache.node.requests)

    def test_unsafe_changes_during_resolution_are_rejected(self):
        for attr, value in (
            ("marked_delete", True), ("marked_downgrade", True), ("marked_reinstall", True),
            ("is_auto_installed", False), ("marked_upgrade", False), ("candidate", None),
        ):
            with self.subTest(attr=attr):
                cache = Cache()
                cache.after_marking = lambda: setattr(cache.lib, attr, value)
                with self.assertRaises(resolver.PlanMismatch):
                    resolver.resolve(cache, PLAN, API)

    def test_completion_requires_every_package_fully_configured_at_approved_version(self):
        def result():
            cache = Cache()
            for package in cache.values():
                package.installed = package.candidate
                package._pkg.current_state = API.CURSTATE_INSTALLED
            return cache

        resolver.verify_installed(result(), PLAN, API)
        for change in (
            lambda c: setattr(c, "dpkg_journal_dirty", True), lambda c: setattr(c, "broken_count", 1),
            lambda c: setattr(c.node.installed, "version", OLD), lambda c: setattr(c.data, "installed", None),
            lambda c: setattr(c.lib._pkg, "current_state", 2), lambda c: setattr(c.lib.installed, "architecture", "amd64"),
        ):
            cache = result()
            change(cache)
            with self.assertRaises(resolver.PlanMismatch):
                resolver.verify_installed(cache, PLAN, API)


@unittest.skipUnless(os.environ.get("EOS_TEST_LOCAL_APT") == "1", "opt-in local APT simulation")
class LocalComparison(unittest.TestCase):
    def test_local_upgrade_matches_python_apt_without_commit(self):
        self.assertNotEqual(os.geteuid(), 0, "use an unprivileged test account")
        import apt
        import apt_pkg

        output = subprocess.run(
            ["/usr/bin/apt-get", "--simulate", "--no-remove", "--with-new-pkgs", "upgrade"],
            env={"LC_ALL": "C", "PATH": "/usr/bin:/bin", "HOME": "/"}, timeout=30,
            check=True, text=True, capture_output=True,
        ).stdout
        plan = {}
        for line in output.splitlines():
            if line.startswith("Inst "):
                row = re.fullmatch(r"Inst (\S+) (?:\[([^\]]+)\] )?\((\S+) .+ \[([a-z0-9-]+)\]\)(?: \[.*)?", line)
                self.assertIsNotNone(row, line)
                name, old, new, arch = row.groups()
                key = (name.split(":")[0], arch)
                self.assertNotIn(key, plan)
                plan[key] = (old or "neu", new)
        if not plan or len(plan) > 256:
            self.skipTest("local upgrade must contain 1 to 256 packages")
        with apt.Cache() as cache:
            resolver.resolve(cache, plan, apt_pkg)
            self.assertEqual(len(cache.get_changes()), len(plan))


if __name__ == "__main__":
    unittest.main()
