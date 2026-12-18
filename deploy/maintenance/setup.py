"""Von der Systemverwaltung einmalig aus einem geprüften, root-eigenen Verzeichnis ausführen.

Keine Ausführung bei Adapterstart oder npm-Installation. Nur feste Aktionen, keine Pfade,
Benutzer, Systembefehle oder Paketnamen als Eingaben. Einziges Installationsargument ist
der öffentliche P-256-Schlüssel des freigegebenen Wartungsgeräts. Keine privaten Schlüssel.
"""
from contextlib import contextmanager, nullcontext
import os
from pathlib import Path
import re
import stat
import subprocess
import sys


ACCOUNT = 'eos-maintenance'
CALLER = 'iobroker'
CONFIG = Path('/etc/nexowatt-updates')
PROGRAM = Path('/usr/local/lib/nexowatt-updates')
RUNTIME = Path('/run/nexowatt-updates')
UNITS = Path('/etc/systemd/system')
SOCKET = UNITS / 'nexowatt-updates.socket'
SERVICE = UNITS / 'nexowatt-updates.service'
APT_SOCKET = UNITS / 'nexowatt-apt.socket'
APT_SERVICE = UNITS / 'nexowatt-apt@.service'
APT_PROBE = 'nexowatt-apt@eos-check.service'
WANTED = UNITS / 'sockets.target.wants' / SOCKET.name
RULE = Path('/etc/polkit-1/rules.d/00-nexowatt-updates.rules')
ENABLED = CONFIG / 'enabled'
KEY = CONFIG / 'approval.pub'
OWNER = CONFIG / 'identity'
SYSTEMCTL = '/usr/bin/systemctl'
STAGE = Path(__file__).absolute().parent
PK = 'org.freedesktop.PackageKit'
ACTIONS = ('org.freedesktop.packagekit.system-sources-refresh', 'org.freedesktop.packagekit.system-update')
ENV = {'HOME': '/', 'LC_ALL': 'C', 'PATH': '/usr/sbin:/usr/bin:/sbin:/bin', 'SYSTEMD_PAGER': 'cat'}


class SetupError(Exception):
    """Nicht unterstützter oder nicht eindeutig sicherer Systemzustand."""


def require(condition, message):
    if not condition:
        raise SetupError(message)


def directory(path):
    """Vertrauensgrenze ab Dateisystemwurzel. Auch Eltern dürfen keine Symlinks sein."""
    require(path.is_absolute() and '..' not in path.parts, 'Ungültiger Verzeichnispfad')
    for parent in (*reversed(path.parents), path):
        info = parent.lstat()
        require(stat.S_ISDIR(info.st_mode) and info.st_uid == 0 and not info.st_mode & 0o022,
                f'Unsicheres Verzeichnis {parent}')


def read(path, installed=False):
    directory(path.parent)
    info = path.lstat()
    require(stat.S_ISREG(info.st_mode) and info.st_uid == 0 and info.st_nlink == 1
            and not info.st_mode & 0o022 and 0 < info.st_size <= 512 * 1024,
            f'Unsichere oder fehlende Datei {path}')
    if installed:
        require(info.st_gid == 0 and stat.S_IMODE(info.st_mode) == 0o644, f'Dateirechte verändert {path}')
    return path.read_bytes()


def create(path, content):
    directory(path.parent)
    # O_EXCL verhindert das Überschreiben bereits vorhandener Dateien und Symlinks.
    with path.open('xb') as handle:
        try:
            handle.write(content)
            handle.flush()
            os.fchown(handle.fileno(), 0, 0)
            os.fchmod(handle.fileno(), 0o644)
            os.fsync(handle.fileno())
        except BaseException:
            path.unlink()
            raise


def command(*args, identity=None, permitted=(0,)):
    credentials = {}
    if identity is not None:
        credentials = dict(user=identity.pw_uid, group=identity.pw_gid,
                           extra_groups=os.getgrouplist(identity.pw_name, identity.pw_gid))
    result = subprocess.run(args, cwd='/', env=ENV, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                            stderr=subprocess.DEVNULL, shell=False, timeout=40, check=False, **credentials)
    require(result.returncode in permitted, f'Prüfung fehlgeschlagen: {Path(args[0]).name} {args[1]}')
    return result.stdout.decode('utf-8', errors='strict').strip()


def unprivileged_caller(direct=False):
    """Ein bereits autorisiertes gemeinsames Dienstkonto könnte die Freigabe umgehen."""
    import grp
    import pwd
    account = pwd.getpwnam(CALLER)
    group = grp.getgrnam(CALLER)
    require(account.pw_uid > 0 and group.gr_gid > 0 and account.pw_gid == group.gr_gid,
            'Das ioBroker-Dienstkonto oder seine Primärgruppe ist ungeeignet')
    if direct:
        # APT verwendet weder PackageKit noch dessen Autorisierungsdienst.
        groups = os.getgrouplist(CALLER, account.pw_gid)
        require(0 not in groups and not any(grp.getgrgid(gid).gr_name in
                ('sudo', 'admin', 'wheel', 'docker', 'lxd', 'disk') for gid in groups),
                'Direkte Systemrechte des ioBroker-Dienstkontos prüfen')
        return group.gr_gid
    main_pid = command(SYSTEMCTL, 'show', '-p', 'MainPID', '--value', 'iobroker.service')
    require(main_pid.isdecimal(), 'ioBroker-Dienst nicht eindeutig erkannt')
    for action in ACTIONS:
        reply = command('/usr/bin/busctl', '--system', 'call', PK, '/org/freedesktop/PackageKit',
                        PK, 'CanAuthorize', 's', action, identity=account)
        require(reply in ('u 2', 'u 3'), f'ioBroker ist schon direkt berechtigt oder unklar: {action}')
        if int(main_pid) > 0:
            # Eine vorhandene Polkit-Regel kann auch nur für die echte Dienst-Unit gelten.
            proc = Path('/proc') / main_pid
            fields = (proc / 'stat').read_text('utf-8').rsplit(')', 1)[-1].split()
            require(len(fields) > 19 and fields[19].isdecimal() and proc.stat().st_uid == account.pw_uid,
                    'ioBroker-Prozessidentität ist unklar')
            subject = f'{main_pid},{fields[19]},{account.pw_uid}'
            command('/usr/bin/pkcheck', '--action-id', action, '--process', subject, permitted=(1, 2))
    return group.gr_gid


def validate_key(key):
    require(re.fullmatch(r'04[0-9a-f]{128}', key), 'Öffentlichen Schlüssel des Wartungsgeräts prüfen')
    from cryptography.hazmat.primitives.asymmetric import ec
    try:
        ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), bytes.fromhex(key))
    except ValueError as exc:
        raise SetupError('Kein gültiger öffentlicher P-256-Schlüssel') from exc
    return (key + '\n').encode('ascii')


def source_files(direct=False):
    require('node_modules' not in STAGE.parts, 'Geprüfte Kopie außerhalb des Adapterbaums verwenden')
    read(STAGE / 'setup.py')
    payload = {
        PROGRAM / 'broker.py': read(STAGE / 'broker.py'),
        PROGRAM / 'eos-packagekit.py': read(STAGE.parent / 'eos-packagekit.py'),
        SERVICE: read(STAGE / ('nexowatt-updates-apt.service' if direct else SERVICE.name)),
        SOCKET: read(STAGE / SOCKET.name),
    }
    if direct:
        for name in ('apt_plan.py', 'apt_execution.py', 'apt_job.py'):
            payload[PROGRAM / name] = read(STAGE / name)
        for unit in (APT_SOCKET, APT_SERVICE):
            payload[unit] = read(STAGE / unit.name)
    else:
        payload[RULE] = read(STAGE / RULE.name)
    return payload


def dedicated_identity():
    import grp
    import pwd
    account = pwd.getpwnam(ACCOUNT)
    group = grp.getgrnam(ACCOUNT)
    require(account.pw_uid > 0 and account.pw_gid > 0 and group.gr_gid == account.pw_gid
            and not group.gr_mem and account.pw_shell == '/usr/sbin/nologin'
            and account.pw_dir == '/nonexistent'
            and set(os.getgrouplist(ACCOUNT, account.pw_gid)) == {account.pw_gid},
            'Wartungskonto nicht eindeutig isoliert')
    return f'{account.pw_uid}:{account.pw_gid}\n'.encode('ascii')


def unit_names(direct):
    # systemd benötigt für die Abfrage einer Vorlage eine konkrete Instanz.
    units = {SOCKET: SOCKET.name, SERVICE: SERVICE.name}
    if direct:
        units.update({APT_SOCKET: APT_SOCKET.name, APT_SERVICE: APT_PROBE})
    return units


def check_instance_paths():
    """Instanzbezogene Fragmente und Drop-ins erscheinen nicht bei einer Probeinstanz."""
    roots = command(SYSTEMCTL, 'show', '-p', 'UnitPath', '--value').split()
    require(str(UNITS) in roots, 'Systemd-Suchpfad unklar')
    for location in roots:
        root = Path(location)
        require(root.is_absolute(), 'Ungültiger Systemd-Suchpfad')
        try:
            with os.scandir(root) as entries:
                for entry in entries:
                    if entry.name.startswith('nexowatt-apt@') and '.service' in entry.name:
                        require(root / entry.name == APT_SERVICE, 'Fremde APT-Instanz oder Ergänzung')
        except FileNotFoundError:
            # Die Suchliste umfasst auch noch nicht angelegte Generatorpfade.
            continue


def check_units(direct=False):
    if direct:
        check_instance_paths()
    for unit, name in unit_names(direct).items():
        fragment = command(SYSTEMCTL, 'show', '--value', '-p', 'FragmentPath', name)
        extras = command(SYSTEMCTL, 'show', '--value', '-p', 'DropInPaths', name)
        require(fragment == str(unit) and not extras, f'Abweichende System-Unit {unit.name}')


def clear_account(identity):
    require(dedicated_identity() == identity, 'Wartungskonto wurde verändert')
    command('/usr/sbin/userdel', ACCOUNT)
    # Debian kann die private Benutzergruppe beim Löschen automatisch entfernen.
    import grp
    try:
        group = grp.getgrnam(ACCOUNT)
    except KeyError:
        return
    require(not group.gr_mem and group.gr_gid == int(identity.split(b':')[1]), 'Wartungsgruppe wurde verändert')
    command('/usr/sbin/groupdel', ACCOUNT)


def check_packagekit():
    # Vor dem ersten D-Bus-Aufruf prüfen, damit die Einrichtung keinen betroffenen
    # Dienst aktiviert. Die Unit prüft die laufende Version nochmals separat.
    version = command('/usr/bin/dpkg-query', '--show', '--showformat=${Status} ${Version}', 'packagekit')
    match = re.fullmatch(r'install ok installed ([0-9]{1,4})\.([0-9]{1,4})\.([0-9]{1,4})(?:-[0-9][0-9a-zA-Z.+]*)?', version)
    require(match and '+really' not in version and tuple(map(int, match.groups())) >= (1, 4, 1),
            'PackageKit ab 1.4.1 erforderlich. Sicherheitsmeldung GHSA-rrjq-gjgq-xvgj prüfen.')


def install(key, direct=False):
    import grp
    import pwd
    key_data = validate_key(key)
    payload = source_files(direct)
    os_info = Path('/etc/os-release').read_text('utf-8')
    require(re.search(r'^ID=(debian|raspbian|"debian"|"raspbian")$', os_info, re.M),
            'Nur Debian und Raspberry Pi OS mit systemd werden unterstützt')
    parents = (CONFIG.parent, RUNTIME.parent, PROGRAM.parent, UNITS)
    for directory_path in parents if direct else (*parents, RULE.parent):
        directory(directory_path)
    if os.path.lexists(WANTED.parent):
        directory(WANTED.parent)
    units = unit_names(direct)
    for target in (CONFIG, PROGRAM, RUNTIME, *units, WANTED, RULE):
        require(not os.path.lexists(target), f'Vorhandener Pfad wird nicht überschrieben: {target}')
    if direct:
        check_instance_paths()
    for name in units.values():
        state = command(SYSTEMCTL, 'show', '-p', 'LoadState', '--value', name, permitted=(0, 4))
        require(state == 'not-found', f'Vorhandene System-Unit wird nicht übernommen: {name}')
    for lookup in (pwd.getpwnam, grp.getgrnam):
        try:
            lookup(ACCOUNT)
        except KeyError:
            continue
        raise SetupError('Vorhandenes Wartungskonto wird nicht übernommen')
    import apt_pkg
    if direct:
        import apt
        require(apt_pkg.VERSION and apt.Cache and hasattr(apt.package.Version, 'sha256'),
                'Python-Module für APT fehlen')
        # ExitType=cgroup wird vom laufenden Systemmanager ausgewertet. Das
        # installierte systemctl kann nach einem Upgrade bereits neuer sein.
        running = command(SYSTEMCTL, 'show', '-p', 'Version', '--value')
        version = re.fullmatch(r'([0-9]{3,4})(?:[.+-][0-9A-Za-z.+~-]+)?', running)
        require(version and int(version.group(1)) >= 250, 'Laufendes systemd ab 250 erforderlich')
    else:
        check_packagekit()
        import gi
        gi.require_version('PackageKitGlib', '1.0')
        from gi.repository import PackageKitGlib
        require(apt_pkg.VERSION and PackageKitGlib.Client, 'Python-Module für PackageKit und APT fehlen')
    # Kein Paketdownload und kein Start des privilegierten Installationspfades.
    activate(payload, key_data, unprivileged_caller(direct), direct)


def verify_socket(caller_gid, name='control.sock'):
    directory(RUNTIME)
    status = (RUNTIME / name).lstat()
    require(stat.S_ISSOCK(status.st_mode) and stat.S_IMODE(status.st_mode) == 0o660
            and status.st_uid == 0 and status.st_gid == caller_gid, 'Unerwartete Socket-Rechte')


def require_managed_folder(path):
    directory(path)
    info = path.lstat()
    require(info.st_gid == 0 and stat.S_IMODE(info.st_mode) == 0o755, f'Verzeichnisrechte verändert {path}')


def stop_services(direct):
    # Eine aktive Auftragsinstanz niemals stoppen oder neu starten.
    sockets = (APT_SOCKET.name,) if direct else ()
    command(SYSTEMCTL, 'stop', SOCKET.name, SERVICE.name, *sockets)


def activate(payload, key_data, caller_gid, direct=False):
    created = []
    folders = []
    identity = None
    started = False
    try:
        # Auf einem Minimalimage kann EOS der erste lokal aktivierte Socket sein.
        required = [CONFIG, PROGRAM, RUNTIME]
        if not os.path.lexists(WANTED.parent):
            required.append(WANTED.parent)
        for folder in required:
            folder.mkdir(mode=0o755)
            folders.append(folder)
            os.chown(folder, 0, 0)
            folder.chmod(0o755)
        command('/usr/sbin/useradd', '--system', '--user-group', '--no-create-home',
                '--home-dir', '/nonexistent', '--shell', '/usr/sbin/nologin', ACCOUNT)
        identity = dedicated_identity()
        for path, data in ((OWNER, identity), (KEY, key_data), *payload.items()):
            create(path, data)
            created.append(path)
        directory(WANTED.parent)
        WANTED.symlink_to(SOCKET)
        created.append(WANTED)
        command(SYSTEMCTL, 'daemon-reload')
        check_units(direct)
        started = True
        # Type=notify: Freigabe erst nach dem Rechte-Selbsttest der isolierten Unit.
        command(SYSTEMCTL, 'start', SERVICE.name)
        verify_socket(caller_gid)
        if direct:
            require_managed_folder(RUNTIME)
            job_gid = int(identity.split(b':')[1])
            require(job_gid != caller_gid, 'Wartungsgruppe ist nicht isoliert')
            verify_socket(job_gid, 'apt.sock')
        create(ENABLED, b'1\n')
    except BaseException:
        # Auch bei blockiertem Dienststopp bleiben weder Freigabe noch Startlink zurück.
        for path in (RULE, WANTED):
            if path in created:
                path.unlink()
                created.remove(path)
        if started:
            stop_services(direct)
        for path in reversed(created):
            path.unlink()
        if SOCKET in created or SERVICE in created:
            command(SYSTEMCTL, 'daemon-reload')
        if identity:
            clear_account(identity)
        for folder in reversed(folders):
            folder.rmdir()
        raise


@contextmanager
def removal_lease():
    """Gegenstück zur gemeinsamen Auftragssperre in apt_job.py."""
    import fcntl
    require_managed_folder(CONFIG)
    fd = os.open(CONFIG, os.O_DIRECTORY | os.O_CLOEXEC | os.O_NOFOLLOW)
    try:
        try:
            fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError as exc:
            raise SetupError('APT-Auftrag läuft noch. Abschluss abwarten.') from exc
        require(os.path.samestat(os.fstat(fd), CONFIG.lstat()), 'Konfigurationsverzeichnis verändert')
        yield
    finally:
        os.close(fd)


def no_apt_jobs():
    # Auch ein bereits eingeplanter Start oder ein verbliebener dpkg-Prozess
    # (ExitType=cgroup) muss vor der Entfernung vollständig beendet sein.
    jobs = command(SYSTEMCTL, 'list-units', '--plain', '--no-legend', '--full', 'nexowatt-apt@*.service')
    require(not jobs, 'APT-Auftrag ist aktiv oder noch nicht abgeschlossen. Dienststatus prüfen.')


def check_apt_files(payload):
    allowed = {
        CONFIG: {KEY, OWNER, ENABLED, CONFIG / 'apt-success'},
        PROGRAM: {path for path in payload if path.parent == PROGRAM},
        RUNTIME: {RUNTIME / 'control.sock', RUNTIME / 'apt.sock'},
    }
    for folder, files in allowed.items():
        if folder == RUNTIME and not os.path.lexists(folder):
            continue
        require_managed_folder(folder)
        require(set(folder.iterdir()) <= files, f'Fremde Dateien in {folder}')
    stamp = CONFIG / 'apt-success'
    if os.path.lexists(stamp):
        require(read(stamp, installed=True) == b'1\n', 'Abweichender APT-Zeitstempel')
        return stamp
    return None


def remove(direct=False):
    # Ein abweichender Bestand muss manuell geprüft werden. Keine rekursive Löschung.
    payload = source_files(direct)
    with removal_lease() if direct else nullcontext():
        remove_verified(payload, direct)


def remove_verified(payload, direct):
    for path, expected in payload.items():
        require(read(path, installed=True) == expected, f'Abweichender Bestand: {path}')
    identity = read(OWNER, installed=True)
    require(dedicated_identity() == identity, 'Abweichendes Wartungskonto')
    require(read(ENABLED, installed=True) == b'1\n', 'Unvollständige Einrichtung')
    read(KEY, installed=True)
    directory(WANTED.parent)
    require(WANTED.is_symlink() and os.readlink(WANTED) == str(SOCKET), 'Fremder Aktivierungslink')
    check_units(direct)
    if direct:
        stamp = check_apt_files(payload)
        no_apt_jobs()
    stop_services(direct)
    if direct:
        no_apt_jobs()
        require(not os.path.lexists(RUNTIME) or not any(RUNTIME.iterdir()),
                'Socket-Verzeichnis nach Dienststopp nicht leer')
        if stamp is not None:
            stamp.unlink()
    WANTED.unlink()
    for path in reversed(payload):
        path.unlink()
    command(SYSTEMCTL, 'daemon-reload')
    clear_account(identity)
    for folder in (PROGRAM, RUNTIME):
        if os.path.lexists(folder):
            directory(folder)
            folder.rmdir()
    KEY.unlink()
    OWNER.unlink()
    ENABLED.unlink()
    CONFIG.rmdir()


def main(args):
    require(sys.platform == 'linux' and sys.flags.isolated and sys.flags.dont_write_bytecode
            and sys.executable == '/usr/bin/python3'
            and os.getuid() == 0 and os.geteuid() == 0, 'Als Systemverwaltung mit /usr/bin/python3 -I -B starten')
    # Keine abweichenden GI-Typbibliotheken, APT-Pfade oder Busadressen aus der Aufrufumgebung.
    os.environ.clear()
    os.environ.update(ENV)
    os.umask(0o022)
    if len(args) == 2 and args[0] in ('install', 'install-apt'):
        install(args[1], direct=args[0] == 'install-apt')
        print('EOS-Systemwartung eingerichtet. Die Bedienung erfolgt jetzt über das freigegebene Wartungsgerät.')
    elif args in (['remove'], ['remove-apt']):
        remove(direct=args[0] == 'remove-apt')
        print('EOS-Systemwartung entfernt.')
    else:
        raise SetupError('Aufruf: setup.py install|install-apt <öffentlicher Schlüssel> oder setup.py remove|remove-apt')


if __name__ == '__main__':
    try:
        main(sys.argv[1:])
    except (OSError, KeyError, ValueError, ImportError, SetupError, subprocess.SubprocessError) as error:
        print(f'Einrichtung abgebrochen. Dienststatus und Journal prüfen. {error}', file=sys.stderr)
        raise SystemExit(1) from error
