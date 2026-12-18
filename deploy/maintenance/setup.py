"""Von der Systemverwaltung einmalig aus einem geprüften, root-eigenen Verzeichnis ausführen.

Keine Ausführung bei Adapterstart oder npm-Installation. Nur zwei feste Aktionen, keine Pfade,
Benutzer, Systembefehle oder Paketnamen als Eingaben. Einziges Installationsargument ist
der öffentliche P-256-Schlüssel des freigegebenen Wartungsgeräts. Keine privaten Schlüssel.
"""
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


def unprivileged_caller():
    """Ein bereits autorisiertes gemeinsames Dienstkonto könnte die Freigabe umgehen."""
    import grp
    import pwd
    account = pwd.getpwnam(CALLER)
    group = grp.getgrnam(CALLER)
    require(account.pw_uid > 0 and group.gr_gid > 0 and account.pw_gid == group.gr_gid,
            'Das ioBroker-Dienstkonto oder seine Primärgruppe ist ungeeignet')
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


def source_files():
    require('node_modules' not in STAGE.parts, 'Geprüfte Kopie außerhalb des Adapterbaums verwenden')
    read(STAGE / 'setup.py')
    return {
        PROGRAM / 'broker.py': read(STAGE / 'broker.py'),
        PROGRAM / 'eos-packagekit.py': read(STAGE.parent / 'eos-packagekit.py'),
        SERVICE: read(STAGE / SERVICE.name),
        SOCKET: read(STAGE / SOCKET.name),
        RULE: read(STAGE / RULE.name),
    }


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


def check_units():
    for unit in (SOCKET, SERVICE):
        fragment = command(SYSTEMCTL, 'show', '--value', '-p', 'FragmentPath', unit.name)
        extras = command(SYSTEMCTL, 'show', '--value', '-p', 'DropInPaths', unit.name)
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


def install(key):
    import grp
    import pwd
    key_data = validate_key(key)
    payload = source_files()
    os_info = Path('/etc/os-release').read_text('utf-8')
    require(re.search(r'^ID=(debian|raspbian|"debian"|"raspbian")$', os_info, re.M),
            'Nur Debian und Raspberry Pi OS mit systemd werden unterstützt')
    for directory_path in (CONFIG.parent, RUNTIME.parent, PROGRAM.parent, UNITS, RULE.parent):
        directory(directory_path)
    if os.path.lexists(WANTED.parent):
        directory(WANTED.parent)
    for target in (CONFIG, PROGRAM, RUNTIME, SOCKET, SERVICE, WANTED, RULE):
        require(not os.path.lexists(target), f'Vorhandener Pfad wird nicht überschrieben: {target}')
    for unit in (SERVICE, SOCKET):
        state = command(SYSTEMCTL, 'show', '-p', 'LoadState', '--value', unit.name, permitted=(0, 4))
        require(state == 'not-found', f'Vorhandene System-Unit wird nicht übernommen: {unit.name}')
    for lookup in (pwd.getpwnam, grp.getgrnam):
        try:
            lookup(ACCOUNT)
        except KeyError:
            continue
        raise SetupError('Vorhandenes Wartungskonto wird nicht übernommen')
    check_packagekit()
    caller_gid = unprivileged_caller()
    # Kein Paketdownload und kein Start des privilegierten Installationspfades.
    import apt_pkg
    import gi
    gi.require_version('PackageKitGlib', '1.0')
    from gi.repository import PackageKitGlib
    require(apt_pkg.VERSION and PackageKitGlib.Client, 'Python-Module für PackageKit und APT fehlen')
    activate(payload, key_data, caller_gid)


def verify_socket(caller_gid):
    directory(RUNTIME)
    status = (RUNTIME / 'control.sock').lstat()
    require(stat.S_ISSOCK(status.st_mode) and stat.S_IMODE(status.st_mode) == 0o660
            and status.st_uid == 0 and status.st_gid == caller_gid, 'Unerwartete Socket-Rechte')


def activate(payload, key_data, caller_gid):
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
        check_units()
        started = True
        # Type=notify: Freigabe erst nach dem Rechte-Selbsttest der isolierten Unit.
        command(SYSTEMCTL, 'start', SERVICE.name)
        verify_socket(caller_gid)
        create(ENABLED, b'1\n')
    except BaseException:
        # Auch bei blockiertem Dienststopp bleiben weder Freigabe noch Startlink zurück.
        for path in (RULE, WANTED):
            if path in created:
                path.unlink()
                created.remove(path)
        if started:
            command(SYSTEMCTL, 'stop', SOCKET.name, SERVICE.name)
        for path in reversed(created):
            path.unlink()
        if SOCKET in created or SERVICE in created:
            command(SYSTEMCTL, 'daemon-reload')
        if identity:
            clear_account(identity)
        for folder in reversed(folders):
            folder.rmdir()
        raise


def remove():
    # Ein abweichender Bestand muss manuell geprüft werden. Keine rekursive Löschung.
    payload = source_files()
    for path, expected in payload.items():
        require(read(path, installed=True) == expected, f'Abweichender Bestand: {path}')
    identity = read(OWNER, installed=True)
    require(dedicated_identity() == identity, 'Abweichendes Wartungskonto')
    require(read(ENABLED, installed=True) == b'1\n', 'Unvollständige Einrichtung')
    read(KEY, installed=True)
    directory(WANTED.parent)
    require(WANTED.is_symlink() and os.readlink(WANTED) == str(SOCKET), 'Fremder Aktivierungslink')
    check_units()
    command(SYSTEMCTL, 'stop', SOCKET.name, SERVICE.name)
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
    if len(args) == 2 and args[0] == 'install':
        install(args[1])
        print('EOS-Systemwartung eingerichtet. Die Bedienung erfolgt jetzt über das freigegebene Wartungsgerät.')
    elif args == ['remove']:
        remove()
        print('EOS-Systemwartung entfernt.')
    else:
        raise SetupError('Aufruf: setup.py install <öffentlicher Schlüssel> oder setup.py remove')


if __name__ == '__main__':
    try:
        main(sys.argv[1:])
    except (OSError, KeyError, ValueError, ImportError, SetupError, subprocess.SubprocessError) as error:
        print(f'Einrichtung abgebrochen. Dienststatus und Journal prüfen. {error}', file=sys.stderr)
        raise SystemExit(1) from error
