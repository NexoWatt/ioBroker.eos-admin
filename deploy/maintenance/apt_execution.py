"""Commit only the resolved plan in the isolated, explicitly provisioned APT job."""

import os


class InstallationUncertain(Exception):
    """The commit was submitted. Do not retry or report a definite failure."""


def configure(config):
    # Refuse alternate roots and conflicting dpkg overrides instead of silently
    # discarding an administrator's configuration. No options come from EOS.
    if (config.find_b("Debug::NoLocking", False)
            or config.find_file("Dir::State::status") != "/var/lib/dpkg/status"
            or config.find_dir("Dir::Cache::archives") != "/var/cache/apt/archives/"
            or set(config.value_list("Dpkg::Options")) - {"--force-confold"}):
        raise RuntimeError("Unsupported APT configuration")
    if not config.value_list("Dpkg::Options"):
        config.set("Dpkg::Options::", "--force-confold")
    for key in ("APT::Get::AllowUnauthenticated", "Acquire::AllowInsecureRepositories",
                "Acquire::AllowWeakRepositories", "Acquire::AllowDowngradeToInsecureRepositories",
                "Dpkg::Use-Pty"):
        config.set(key, "false")
    for key in ("Acquire::Check-Valid-Until", "Acquire::https::Verify-Host", "Acquire::https::Verify-Peer"):
        config.set(key, "true")
    config.set("Acquire::Retries", "1")
    for method in ("http", "https", "ftp"):
        config.set(f"Acquire::{method}::Timeout", "15")


def check_dpkg(cache, apt_pkg):
    # No implicit configuration of packages left unpacked by a previous job.
    # Iterate the low-level entries in the same snapshot without materializing
    # hundreds of thousands of high-level Package objects on a Raspberry Pi.
    complete = {apt_pkg.CURSTATE_NOT_INSTALLED, apt_pkg.CURSTATE_CONFIG_FILES, apt_pkg.CURSTATE_INSTALLED}
    if not apt_pkg.pkgsystem_is_locked() or any(p.current_state not in complete for p in cache._cache.packages):
        raise RuntimeError("Package system is not ready")


def install(resolver, plan, guard):
    """Validate under the system lock, submit once and verify a new dpkg snapshot.

    The caller owns the fixed environment, detached stdin and signed approval.
    Rejections before submission propagate unchanged. After submission, even a
    failed download or lost completion signal requires a fresh host inspection.
    """
    if os.geteuid() != 0 or "APT_CONFIG" in os.environ or os.environ.get("DEBIAN_FRONTEND") != "noninteractive":
        raise PermissionError("Requires the isolated system job")
    import apt
    import apt_pkg

    configure(apt_pkg.config)
    submitted = False
    try:
        # python-apt's own nested lock manages the inner dpkg lock during
        # commit. Keep the outer frontend lock through the final status check.
        with apt_pkg.SystemLock():
            with apt.Cache(memonly=True) as cache:
                check_dpkg(cache, apt_pkg)
                resolver.resolve(cache, plan, apt_pkg)
                guard()
                submitted = True
                if cache.commit(allow_unauthenticated=False) is not True:
                    raise RuntimeError("APT did not confirm completion")
            with apt.Cache(memonly=True) as installed:
                check_dpkg(installed, apt_pkg)
                resolver.verify_installed(installed, plan, apt_pkg)
    except Exception as error:
        if submitted:
            raise InstallationUncertain() from error
        raise
    return True
