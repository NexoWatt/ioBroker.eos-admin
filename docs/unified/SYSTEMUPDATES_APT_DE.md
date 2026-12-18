# Manuelle Systemupdates für Debian und Raspberry Pi OS

Die Funktion gehört zum [Teststand 9.0.57](../start/START_HIER_9.0.57.md). Die unten beschriebenen Entwicklungsprüfungen vom 17.12.2026 erfolgten auf Basis von 9.0.56.

## Bedienung

1. Als Administrator **Einstellungen → EOS-Updates → Linux, Node.js und npm** öffnen. **Systemupdates prüfen** liest die lokal vorhandenen APT-Listen. Das Öffnen der Seite löst keine Paketinstallation aus.
2. Stand der Paketliste, Node.js, npm, angebotene Versionen, neue Abhängigkeiten und eventuelle Neustarthinweise prüfen. Die Kennzeichnung „Sicherheitsquelle“ bezieht sich auf die Quellenbezeichnung in der APT-Simulation. Die Liste kann auch reguläre Updates enthalten. Ein fehlender Hinweis schließt eine Sicherheitskorrektur nicht aus.
3. Vor dem Start eine aktuelle, wiederherstellbare Systemsicherung einschließlich ioBroker-Daten und Schlüsseln bereithalten. Wartungsfenster wählen und die Anlage für den möglichen Ausfall von EMS und Kommunikation absichern. Paketinstallation kann Dienste unterbrechen.
4. **Installation prüfen …** öffnen und die angezeigte Liste als Ganzes mit **Jetzt installieren** bestätigen. **Abbrechen** schließt die Rückfrage. Ein Plan gilt höchstens fünf Minuten in derselben Admin-Sitzung. Geänderte Pakete, Zeitstempel oder Laufzeiten erfordern eine neue Prüfung.
5. „Auftrag an den Host übergeben“ bestätigt nur die Übergabe. Nach Abschluss **Systemupdates prüfen** erneut aufrufen. Bei ausbleibender Rückmeldung zuerst PackageKit, den Paketstatus und das Systemprotokoll am Host kontrollieren. EOS wiederholt keinen Auftrag selbstständig.
6. Einen erforderlichen System- oder ioBroker-Neustart im Wartungsfenster separat durchführen. Danach aktive Node.js-Version, Geräteeigentümerschaft, Messwertalter, Sollwertrückmeldungen, Verbindungsstatus und Schutzgrenzen prüfen. Erst dann wieder in den normalen Betrieb wechseln.

## Voraussetzungen und Grenzen

- Die Prüfung arbeitet mit der [lokalen APT-Simulation](https://manpages.debian.org/trixie/apt/apt-get.8.en.html). Ein Administrator muss am Host für regelmäßig aktualisierte, signaturgeprüfte Paketquellen sorgen. EOS ändert keine Quellen, aktualisiert den Index nicht selbst und prüft keine externen CVE-Datenbanken. Bei unbekanntem oder über 48 Stunden altem Stand ist der Start gesperrt. Als Anhaltspunkt dient der geschützte APT-Erfolgsstempel, ersatzweise die lokale InRelease-Zeit der Sicherheitsquellen oder der jüngsten vorhandenen Quelle. Diese Zeit belegt keine vollständige Synchronisation aller Quellen.
- npm ist je nach Installation Teil des Node.js-Pakets oder ein eigenes Debian-Paket. Bei gemeinsamem Paket gibt es keine getrennte Zielversion für npm. Außerhalb von APT verwaltete Werkzeuge und einzelne npm-Bibliotheken werden nicht aktualisiert. Der laufende Adapter muss zur installierten Node.js-Version passen. Eigenständige Node.js- und npm-Pakete dürfen nicht auf eine neue Hauptversion wechseln. Für Node.js gelten die im Projekt geprüften Bereiche ab 22.23.4 innerhalb 22 beziehungsweise ab 24.22.1 innerhalb 24. Das von einem Node.js-Paket mitgelieferte npm wird vom Paketlieferanten bestimmt.
- Für die Installation benötigt der Host bereits **PackageKit** mit APT-Backend, System-D-Bus, Python 3 mit `python3-apt`, `python3-gi` und `gir1.2-packagekitglib-1.0`. Die vorhandene Hostrichtlinie muss dem normalen Dienstkonto die vertrauenswürdige Systemaktualisierung ohne interaktive Anmeldung erlauben. Verlangt Linux eine Anmeldung, bleibt die Vorschau nutzbar. Die Installation erfolgt dann separat durch die Systemadministration. EOS installiert keinen Systemdienst, fordert keine Linux-Zugangsdaten an und ändert weder sudoers noch Polkit. Keine pauschalen Paketmanagerrechte vergeben.
- Der Installationspfad verwendet ausschließlich von PackageKit bestätigte Paketkennungen. Vorab werden Zielversion, Architektur, installierte Version, Abhängigkeiten und Simulationsaktionen abgeglichen. Entfernen, Zurückstufen, zurückgehaltene Pakete, mehrdeutige Daten oder über 256 Änderungen erfordern eine manuelle Prüfung. Das System prüft die Paketvertrauensstellung. Die Anwendung setzt die bestehende APT-Vertrauenskonfiguration voraus.
- Nur der lokale Host mit einer aktiven, eindeutigen EOS-Instanz ist vorgesehen. Während einer EOS-Vorbereitung oder -Installation, einer Konfigurationsübernahme oder eines noch offenen Systemauftrags ist kein paralleler Start vorgesehen. Es gibt keine automatische Linux-Neustartaktion. Andere Wartungskanäle am Host währenddessen nicht verwenden.
- Die alte Node.js-Aktion in der separaten Systemübersicht nutzt weiterhin den ioBroker-Controller. Dessen Aufruf mit einem Paketnamen plante im lokalen APT-Test auch weitere Systempakete ein. Für die beschriebene Prüfung den neuen Bereich unter Einstellungen verwenden.

## Prüfvermerk und Rückfall

Basis ist `master` bei `bc894d9c0`. Die HTTP-Aktionen `POST /api/eos-update/system/check` und `POST /api/eos-update/system/start` prüfen Ursprung, CSRF, Sitzung, Administratorrolle und Erstpasswortstatus. Der Browser liefert nur eine einmalige Plan-ID und die ausdrückliche Bestätigung. Der nicht privilegierte Client in `deploy/eos-packagekit.py` verwendet keine Shell. Die Vorschau erzeugt keinen dauerhaft laufenden Dienst. Ein Auftrag belegt höchstens einen Client. Bei Überschreitung der 30-minütigen Beobachtungszeit ist das Ergebnis unbestätigt. Eine laufende Systemtransaktion kann fortbestehen.

Die Meldungen `EOS_SYSTEM_UPDATE_SUBMITTED`, `SUCCESS`, `FAILED` und `UNKNOWN` im Adapterlog unterscheiden Auftrag, bestätigte Paketstände und Fehler. Bei Abbruch oder Neustart ist der Stand auf dem Host maßgeblich. Eine Rücknahme des EOS-Adapters setzt Systempakete nicht zurück. Bei nicht behebbaren Problemen im Wartungszustand das geprüfte Systemabbild wiederherstellen und die Anlage erneut abnehmen.

| Prüfung | Ergebnis |
| --- | --- |
| Linux unter WSL, Node.js 22.24.0 und 24.24.0, jeweils `node --test test/eos-customer-update*.test.cjs` | Jeweils 101 bestanden, keine ausgelassen. Die plattformgebundenen Bestandsprüfungen benötigen Linux. |
| `python3 -I -B test/test_eos_packagekit.py` | 13 isolierte Tests mit simulierten Berechtigungen und Installationen bestanden. |
| Lokale Ubuntu-Simulation unter WSL | APT und PackageKit stimmten bei 61 Aktualisierungen und zwei neuen Abhängigkeiten überein. Das Testkonto benötigte eine interaktive Freigabe. Es erfolgte keine Installation. |
| `test/eos-update-system-browser.cjs` mit gebauter UI und simulierten API-Antworten | Chrome 158, 390 × 844 Pixel. Admin-Bereich, Rollenentzug und Paketliste geprüft, kein Installationsaufruf. |
| Build und statische Prüfungen | Backend-Build, 218 ausführbare UI-Laufzeitdateien, strenge Typprüfung und ESLint der geänderten Updatepfade bestanden. Der globale Abgleich der nicht produktiven TS-Spiegel bleibt beim bereits abweichenden `ems/modules/core-limits.js` offen. Der Spiegel der Updateansicht wurde separat erzeugt. |
| npm-Dateiliste | Offline-Probelauf mit deaktivierten npm-Skripten enthält Updateansicht, Backend und PackageKit-Client. Kein Release- oder Publish-Lauf. |

Debian und Raspberry Pi OS wurden mit Testdaten geprüft. Die produktive Plattformprüfung bleibt auf diese Systeme beschränkt.

**Offen vor Kundeneinsatz** sind echte Installationen auf je einem abgesicherten Debian- und Raspberry-Pi-OS-Testsystem mit der vorgesehenen Dienstidentität, Signaturfehler, konkurrierende Paketverwaltung, Stromausfall, Wiederherstellung und der Wiederanlauf der realen Regelung. Keine Produktionsfreigabe.
