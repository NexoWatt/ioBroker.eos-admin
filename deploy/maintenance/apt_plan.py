"""Reproduce an EOS update selection in a fresh python-apt cache, without writing it.

The client has no say over repositories, APT options, packages to remove or the
resolver's choice of candidates. A new package must be pulled in as a dependency.
"""

import os
import re


class PlanMismatch(Exception):
    """Local package state does not match the reviewed proposal."""


def require(condition):
    if not condition:
        raise PlanMismatch()


def preflight():
    """No privilege, no network and no interaction with PackageKit."""
    import apt
    import apt_pkg
    require(os.getuid() != 0 and os.geteuid() != 0)
    require(apt_pkg.VERSION and apt.Cache and hasattr(apt.package.Version, "sha256"))


def preview(plan):
    preflight()
    import apt
    import apt_pkg
    with apt.Cache() as cache:
        resolve(cache, plan, apt_pkg)


def package(cache, key):
    name, arch = key
    try:
        # Architecture-independent packages are indexed as the native arch.
        return cache[name if arch == "all" else f"{name}:{arch}"]
    except KeyError as error:
        raise PlanMismatch() from error


def installed_version(pkg, arch, apt_pkg):
    old = pkg.installed
    if old is None:
        return "neu"
    require(old.architecture == arch and pkg._pkg.current_state == apt_pkg.CURSTATE_INSTALLED)
    return old.version


def verify_candidate(pkg, key, versions, apt_pkg):
    name, arch = key
    old, new = versions
    require(pkg.name.split(":")[0] == name and installed_version(pkg, arch, apt_pkg) == old)
    require(pkg._pkg.selected_state != apt_pkg.SELSTATE_HOLD)
    candidate = pkg.candidate
    require(candidate is not None and candidate.architecture == arch and candidate.version == new)
    require(candidate.downloadable and re.fullmatch(r"[a-fA-F0-9]{64}", candidate.sha256 or ""))
    origins = candidate.origins
    require(origins and all(origin.trusted for origin in origins))
    require(old == "neu" or (pkg.is_upgradable and apt_pkg.version_compare(new, old) > 0))


def resolve(cache, plan, apt_pkg):
    """Mark only installed targets and require exact equality of the complete solution."""
    require(plan and len(plan) <= 256 and not cache.dpkg_journal_dirty and not cache.broken_count)
    require(not cache.get_changes())
    targets = []
    for key, versions in plan.items():
        pkg = package(cache, key)
        verify_candidate(pkg, key, versions, apt_pkg)
        if versions[0] != "neu":
            targets.append((pkg, pkg.is_auto_installed))
    require(targets)
    for pkg, automatic in targets:
        pkg.mark_install(auto_fix=False, auto_inst=True, from_user=not automatic)
    require(not cache.broken_count and not cache.dpkg_journal_dirty)
    seen = set()
    for pkg in cache.get_changes():
        require(not pkg.marked_delete and not pkg.marked_downgrade and not pkg.marked_reinstall)
        require(pkg.candidate is not None)
        key = (pkg.name.split(":")[0], pkg.candidate.architecture)
        require(key in plan and key not in seen)
        verify_candidate(pkg, key, plan[key], apt_pkg)
        require(pkg.marked_install if plan[key][0] == "neu" else pkg.marked_upgrade)
        seen.add(key)
    require(seen == plan.keys())
    require(all(pkg.is_auto_installed == automatic for pkg, automatic in targets))


def verify_installed(cache, plan, apt_pkg):
    """A positive completion needs a fresh, fully configured local package snapshot."""
    require(plan and not cache.dpkg_journal_dirty and not cache.broken_count)
    for key, (_, new) in plan.items():
        require(installed_version(package(cache, key), key[1], apt_pkg) == new)
