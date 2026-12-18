# EOS-Systemwartung auf Kundenanlagen

Stand 18.12.2026 · Für die Abnahme auf einem Testsystem. Die Freigabe auf Debian und Raspberry Pi OS mit echter Paketinstallation steht noch aus.

## Direkte APT-Wartung für Debian und Raspberry Pi OS

Für den neuen Entwicklungsstand nach 9.0.59 ist `install-apt` die Variante ohne PackageKit. Sie erfordert eine einmalige Einrichtung durch die Linux-Systemverwaltung pro Anlage. Eine normale npm-Installation ändert keine Systemrechte. EOS läuft als `iobroker`, der Vermittlungsdienst als `eos-maintenance`. Nur der zeitlich auf einen Auftrag begrenzte Linux-Prozess arbeitet mit Systemrechten. Er hat keinen Netzwerklistener. Er kommuniziert über einen privaten lokalen Socket und prüft selbst die Signatur. Der Paketmanager benötigt ausgehenden Zugriff auf die eingerichteten Paketquellen.

1. Zunächst auf einem isolierten Testhost mit wiederherstellbarem Systemabbild arbeiten. Regelung und Kommunikation für das Wartungsfenster absichern. Debian oder Raspberry Pi OS mit systemd ab 250, APT, Python 3, `python3-apt`, `python3-cryptography` und dem normalen Dienstkonto samt Gruppe `iobroker` vorbereiten. Nur administrativ gepflegte signaturgeprüfte Quellen und Schlüssel verwenden. Unsichere Quellenoptionen, fremde APT-Hooks, alte Paketmanagerrechte und direkte sudo-Berechtigungen vorab prüfen. Das Setup braucht weder PackageKit noch dessen Polkit-Regel. Ein bereits vorhandener betroffener PackageKit-Dienst erfordert unabhängig davon eine Sicherheitsprüfung.
2. Die geprüfte und unabhängig auf Integrität kontrollierte Bereitstellung unter `/root/eos-host/deploy/` außerhalb von `node_modules` ablegen. Dazu gehören `eos-packagekit.py` als gemeinsamer Protokollparser und im Unterordner `maintenance/` die Dateien `setup.py`, `broker.py`, `apt_plan.py`, `apt_execution.py`, `apt_job.py`, `nexowatt-updates.socket`, `nexowatt-updates-apt.service`, `nexowatt-apt.socket` und `nexowatt-apt@.service`. Alle Dateien und Eltern müssen root gehören und vor Schreibzugriff anderer Benutzer geschützt sein. Keine Links oder ausführbaren Dateien aus dem beschreibbaren Adapterbaum verwenden. Diese Kopie für die Entfernung aufbewahren.
3. Als EOS-Admin über vertrauenswürdiges HTTPS **Einstellungen → EOS-Updates → Wartungsgerät einrichten** öffnen. Den Schlüssel im dauerhaften, geschützten Browserprofil dieser Anlage erzeugen. Den öffentlichen Schlüssel mit 130 Hexadezimalzeichen über einen vertrauenswürdigen Weg vollständig abgleichen und der lokalen Shell-Variablen `EOS_PUBLIC_KEY` zuweisen. Kein persönliches Kennwort eintragen. Schlüssel und freigegebene Images nicht zwischen Anlagen teilen.
4. Bei einer früheren Wartungseinrichtung zunächst das Ende aller Aufträge abwarten. Die alte Einrichtung mit der zugehörigen, unveränderten Bereitstellung und deren Befehl `remove` beziehungsweise `remove-apt` zurücknehmen. Kein Setup überschreibt einen vorhandenen Bestand.
5. In der administrativen Sitzung auf dem Testhost die Einrichtung und Kontrolle ausführen.

```sh
/usr/bin/python3 -I -B /root/eos-host/deploy/maintenance/setup.py install-apt "${EOS_PUBLIC_KEY:?Freigabeschluessel fehlt}"
systemctl status nexowatt-updates.socket nexowatt-apt.socket
journalctl -u nexowatt-updates.service -u 'nexowatt-apt@*.service'
```

6. Im registrierten Browser zuerst den Listenabruf bestätigen. Danach **Node.js → Systemupdates prüfen → Installation prüfen …** wählen und die komplette Liste einschließlich Abhängigkeiten prüfen. Erst **Jetzt installieren** gibt die Änderung frei. Bei NodeSource wird das enthaltene npm gemeinsam aktualisiert. Linux-Sicherheitsupdates separat prüfen. Mit `dpkg-query -W nodejs`, `node --version`, `npm --version` und einer erneuten Prüfung den Stand kontrollieren. Die Version des weiterlaufenden Prozesses kann bis zum geplanten Dienstneustart abweichen. Nach dem Wiederanlauf Anmeldung, EMS, Geräteverbindungen und Schutzgrenzen prüfen.

Die Systemverwaltung kann die direkte APT-Freigabe nach Abschluss aller Aufträge mit der ursprünglichen, geprüften Bereitstellung zurücknehmen. Bei Verlust des Browsers den bisherigen Schlüssel auf diesem Weg widerrufen und anschließend neu zuordnen. Installierte Pakete und die EOS-Konfiguration bleiben erhalten.

```sh
/usr/bin/python3 -I -B /root/eos-host/deploy/maintenance/setup.py remove-apt
```

### Was die Bestätigung abdeckt

Nur der Vermittlungsdienst darf den Auftrag über `apt.sock` anfordern. Jede Verbindung liefert eine neue Zufallszahl für genau eine Signatur und verfällt nach höchstens 60 Sekunden. Eine spätere Anfrage ersetzt eine noch offene Freigabe. Der Vermittlungsdienst prüft die von EOS bestätigte Auswahl lokal ohne Schreibrechte. Das System prüft die registrierte Identität, den öffentlichen Schlüssel, die Signatur über Aktion und Paketliste sowie vor der Übergabe an APT die Gültigkeit erneut. Neue Pakete sind nur als aufgelöste, angezeigte und bestätigte Abhängigkeiten zulässig. Die lokale APT-Konfiguration, ihre Schlüssel sowie Paket- und Wartungsskripte gehören zur Vertrauensgrenze. Ein kompromittierter Browser oder fremder Code auf derselben Webherkunft kann den Browserschlüssel verwenden.

Die [Aktualisierung der Paketlisten](https://manpages.debian.org/trixie/apt/apt-get.8.en.html) läuft mit festen Optionen und höchstens 100 Sekunden. Nur ein erfolgreicher vollständiger Abruf schreibt `/etc/nexowatt-updates/apt-success`. Die [Paketinstallation](https://apt-team.pages.debian.net/python-apt/library/apt.cache.html) verwendet die System-Paketsperre. EOS beendet laufendes dpkg bei einem Browserabbruch oder Ablauf der Beobachtungszeit nicht. Bei unklarem Ausgang vor einem neuen Versuch den Dienststatus, `dpkg --audit`, die installierten Versionen und das APT-Protokoll kontrollieren. Falls nötig das geprüfte Abbild wiederherstellen. Ein erneuter Versuch erfordert eine neue Freigabe.

## Bestehende Variante mit PackageKit

**Vor jeder Einrichtung den PackageKit-Stand prüfen.** Wegen der [Sicherheitsmeldung GHSA-rrjq-gjgq-xvgj](https://github.com/PackageKit/PackageKit/security/advisories/GHSA-rrjq-gjgq-xvgj) verlangt EOS einen von der Distribution gepflegten, geprüften Stand ab 1.4.1. Die [Debian-Übersicht](https://security-tracker.debian.org/tracker/source-package/packagekit) führt den gezeigten Stand `1.3.1-1+deb13u1` als betroffen. Auf einem solchen System den Dienst nicht neu installieren oder aktivieren. Vorhandene Installationen durch die Systemverwaltung prüfen und nach den Sicherheitshinweisen der Distribution absichern. Eine Sperre in EOS schützt nicht vor einem bereits angreifbaren Systemdienst.

Die Kontrolle mit `apt-cache policy packagekit` benötigt keinen Start von PackageKit. Solange keine geeignete Version für die eigene Distribution vorliegt, reguläre APT-Wartung über die Systemverwaltung verwenden. Keine fremden Distributionszweige einbinden. Zurückportierte Korrekturen unterhalb der Versionsgrenze benötigen eine gesonderte Prüfung und werden in 9.0.59 nicht automatisch akzeptiert.

## Einmalige Einrichtung

Die Systemverwaltung kann die folgenden Schritte in die Inbetriebnahme jeder Anlage aufnehmen. Änderungen an Linux erfordern einmalig eine administrativ kontrollierte Bereitstellung. Das normale EOS-Update, der npm-Installationsvorgang und der Adapterstart richten keine Rechte ein. Für weitere bestätigte Updates über den freigegebenen Browser entfällt der SSH-Zugriff.

1. Vor dem Test ein wiederherstellbares Systemabbild bereithalten. Eine Anlage im Wartungsfenster gegen den Ausfall von Regelung und Kommunikation absichern. Administrativ gepflegte Quellen, Schlüssel und aktuelle Paketlisten prüfen. Zunächst auf einem unabhängigen Testhost arbeiten.
2. Debian oder Raspberry Pi OS mit APT, systemd, System-D-Bus, kompatiblem Polkit und den Paketen `packagekit`, `python3-apt`, `python3-gi`, `gir1.2-packagekitglib-1.0` und `python3-cryptography` bereitstellen. Auch `busctl` und `pkcheck` müssen vorhanden sein. Das Setup lädt keine Pakete nach. Die [Polkit-Regel](https://manpages.debian.org/trixie/polkitd/polkit.8.en.html) setzt die Felder `system_unit` und `no_new_privileges` voraus. Fehlen diese, bleibt die Einrichtung gesperrt. Das gemeinsame Dienstkonto und seine Primärgruppe heißen `iobroker`. Die normale Dienst-Unit ist `iobroker.service`.
3. Die freigegebenen und unabhängig auf Herkunft und Integrität geprüften Wartungsdateien außerhalb des Adapterbaums bereitstellen. Im folgenden Beispiel liegen sie in `/root/eos-host/deploy/`. Dort müssen `eos-packagekit.py` und im Unterordner `maintenance/` die Dateien `setup.py`, `broker.py`, `00-nexowatt-updates.rules`, `nexowatt-updates.service` und `nexowatt-updates.socket` liegen. Alle Dateien und übergeordneten Verzeichnisse müssen root gehören und gegen Schreibzugriff anderer Konten geschützt sein. Keine symbolischen Links verwenden. Niemals Code aus dem laufenden, durch ioBroker beschreibbaren Adapterverzeichnis als root ausführen. Die geprüfte Kopie für die spätere Entfernung aufbewahren.
4. Die neue EOS-Oberfläche als Administrator über eine feste, vertrauenswürdige HTTPS-Adresse öffnen. Unter **Einstellungen → EOS-Updates → Linux, Node.js und npm → Wartungsgerät einrichten** auf **Öffentlichen Schlüssel anzeigen** klicken. Beim ersten Mal **Schlüssel für diesen Browser erstellen** wählen. Nur ein eigenes, dauerhaft gesichertes Browserprofil verwenden. Den öffentlichen Schlüssel über einen vertrauenswürdigen Weg übernehmen und vollständig mit der Anzeige abgleichen. Er besteht aus 130 kleinen Hexadezimalzeichen und beginnt mit `04`. Keine private Schlüsseldatei und kein Linux-Passwort in EOS eingeben.
5. Den folgenden einmaligen Schritt in der administrativen Provisionierung ausführen. `EOS_PUBLIC_KEY` enthält den zuvor geprüften öffentlichen Schlüssel dieser Anlage. Den Schlüssel pro Anlage und Browserprofil zuordnen. Kein bereits freigeschaltetes Image einschließlich Schlüsseln klonen.

```sh
/usr/bin/python3 -I -B /root/eos-host/deploy/maintenance/setup.py install "${EOS_PUBLIC_KEY:?Freigabeschluessel fehlt}"
```

6. Die Erfolgsmeldung abwarten. Bei einem Fehler Dienstprotokoll und Dateirechte prüfen. Vorhandene Dateien, Konten, abweichende Units, veränderbare Verzeichnisse oder direkte PackageKit-Rechte des gemeinsamen ioBroker-Kontos verhindern die Einrichtung. Keine allgemeinen Rechte an `iobroker` vergeben. Bei unvollständiger Rücknahme den Bestand administrativ prüfen.
7. Mit `systemctl status nexowatt-updates.socket` und `journalctl -u nexowatt-updates.service` den Status prüfen. Der Dienst beendet sich nach 90 Sekunden Leerlauf. Der Socket bleibt bereit und startet ihn bei Bedarf erneut. Das Konto `iobroker` soll bei der bisherigen Abfrage von `CanAuthorize` weiterhin keine direkte Erlaubnis erhalten. Der [PackageKit-Rückgabewert](https://github.com/PackageKit/PackageKit/blob/v1.3.1/lib/packagekit-glib2/pk-enum.h#L724-L739) `u 3` steht für interaktive Authentifizierung. Der Selbsttest der eigenen Wartungs-Unit verlangt dagegen `u 1` für genau die beiden benötigten Aktionen.

## Bedienung und Abnahme

Die Paketlisten getrennt bestätigen und anschließend die gewünschte Kategorie prüfen. Bei NodeSource kann npm im Debian-Paket `nodejs` enthalten sein. Vor **Jetzt installieren** alle angezeigten Zielversionen und Abhängigkeiten prüfen. Jeder Start erfordert eine neue Freigabe. Die Laufzeitbeobachtung endet nach 120 Sekunden für den Listenabruf oder 30 Minuten für die Installation. Ein Abbruch der Anzeige beendet keine bereits übergebene Pakettransaktion. Bei unbekanntem Ergebnis den tatsächlichen Paketstand und die Protokolle prüfen, bevor ein weiterer Auftrag gestartet wird.

Für die Abnahme auf jeder Zielplattform zunächst mit einem anderen Browserprofil prüfen, dass keine Änderung möglich ist. Mit dem freigegebenen Browser eine Vorschau abbrechen und unveränderte Pakete prüfen. Im abgesicherten Wartungsfenster die Listen aktualisieren, ein unterstütztes Update einzeln freigeben, den Paketstand prüfen und erforderliche Neustarts separat planen. Die laufende Node.js-Version kann bis zum Neustart abweichen. Anschließend EMS, Geräteverbindungen, Messwerte, Schutzgrenzen und die Ablehnung im fremden Profil erneut prüfen. Eine ungeprüfte Wiederholung bei Zeitüberschreitung ist unzulässig.

## Rechte und Grenzen

- Nur der Systemverwalter registriert den öffentlichen Schlüssel. Der nicht exportierbare private WebCrypto-Schlüssel liegt im Browserprofil unter der betreffenden Herkunft. Das ist keine hardwaregebundene Identitätsprüfung. Ein kompromittiertes Browserprofil oder eingeschleuster Code derselben Webherkunft kann den Schlüssel im Browser verwenden. Ein gesicherter Administrationszugang, vertrauenswürdiger EOS-Code, HTTPS und getrennte Browserprofile bleiben erforderlich.
- Der Dienst `eos-maintenance` läuft ohne Login, ohne Linux-Capabilities und ohne TCP-Listener. Er akzeptiert nur den lokalen ioBroker-Benutzer am systemd-Socket. Andere Prozesse unter derselben UID können eine Vorschau oder eine Einmalanforderung anfordern. Für eine Wirkung prüft der Dienst zusätzlich die Signatur über Aktion, einmalige Zufallszahl und vollständige Paketliste mit Architektur und Versionswechsel. Die Freigabe verfällt nach 60 Sekunden. Auch bei einer Wiederverbindung bleibt sie einmalig. Der Dienst prüft den Paketplan erneut und lässt nur vertrauenswürdige Paketquellen gemäß Hostkonfiguration zu.
- PackageKit führt die tatsächliche Betriebssystemänderung mit Systemrechten aus. Die Polkit-Regel ist auf Listenabruf und Paketaktualisierung in der dedizierten Unit beschränkt. Der Dienst, die lokale Paketverwaltung und deren Quellen sind Teil der Vertrauensgrenze. Das Setup ersetzt weder ein Systembackup noch die Prüfung der Zielplattform.
- Zeitgleich läuft höchstens ein Auftrag. Der Eingang ist auf 32 Anfragen je Minute, 16 offene Einmalanforderungen, 270.000 Byte pro Anfrage und 256 Paketänderungen begrenzt. Ohne Schlüssel ist keine signierte Aktion möglich. Bei teilweiser Einrichtung, nicht erreichbarem Dienst oder fehlerhafter Bestätigung gibt es keinen automatischen Wechsel auf einen anderen Installationsweg.

## Browserwechsel und Rücknahme

Pro Anlage wird ein öffentlicher Schlüssel hinterlegt. Bei Verlust des Wartungsgeräts, gelöschten Websitedaten oder Wechsel von Browserprofil, Hostname oder Port den bisherigen Zugang am Host widerrufen. Vorher laufende Transaktionen prüfen und abschließen lassen. Mit derselben geprüften Bereitstellung in der Systemverwaltung ausführen.

```sh
/usr/bin/python3 -I -B /root/eos-host/deploy/maintenance/setup.py remove
```

Die Entfernung prüft die installierten Dateien und die Dienstidentität. Bei Abweichungen ist eine administrative Bestandsprüfung nötig. Installierte Systempakete und die EOS-Konfiguration bleiben erhalten. Bei einem Browserwechsel anschließend die Einrichtung mit dem neuen öffentlichen Schlüssel wiederholen. Auch eine Aktualisierung des unabhängigen Wartungsdienstes erfolgt kontrolliert über die Systemverwaltung. Ein Adapterupdate überschreibt dessen Dateien nicht.
