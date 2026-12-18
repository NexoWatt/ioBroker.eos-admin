# Manuelle Systemupdates für Debian und Raspberry Pi OS

Teststand 9.0.59 vom 18.12.2026 auf Basis von `master`, `6823c129b` (9.0.58). Ab 9.0.59 lassen sich die Paketlisten in EOS aktualisieren und die gewünschten Kategorien einzeln prüfen. Die vorherige 9.0.58 kann die Listen nur lokal prüfen.

Für Kundenanlagen mit gemeinsamem ioBroker-Dienstkonto die [einmalige Einrichtung der EOS-Systemwartung](../../deploy/maintenance/README.md) verwenden. Der dort beschriebene Dienst und die Browserfreigabe gehören ebenfalls zum neuen Arbeitsstand. Weder npm noch der Adapterstart richten Linux-Rechte ein.

## Bedienung

1. Als Administrator **Einstellungen → EOS-Updates → Linux, Node.js und npm** öffnen. Angemeldete Kunden und Installateure sehen einen Status mit Hinweisen am Zahnrad. Die Aktionen zur Systemwartung erfordern eine Admin-Sitzung. Im Kiosk entfällt der Systembericht.
2. Bei veraltetem Stand **Paketlisten aktualisieren** wählen. Der Host ruft Metadaten von seinen eingerichteten Quellen ab. Dabei werden keine Pakete installiert. Nach der Rückmeldung **Node.js**, **Linux-Sicherheitsupdates**, **npm** oder **Alle Systemupdates** wählen und **Systemupdates prüfen** drücken. Die lokale Prüfung benötigt keinen Internetzugriff. Auch nach erfolgreichem Abruf muss ein aktueller Listenstand erkennbar sein.
3. Stand der Paketliste, aktuell installierte und angebotene Versionen, neue Abhängigkeiten und Neustarthinweise prüfen. Die Sicherheitsauswahl berücksichtigt in der APT-Simulation erkennbare Sicherheitsquellen. Andere Quellen können ebenfalls Sicherheitskorrekturen enthalten. Node.js und npm separat prüfen. Bei gebündeltem npm führen beide Auswahlen zum gleichen Paket `nodejs`. Abhängigkeiten können weitere Pakete erfordern. EOS zeigt die gesamte ermittelte Transaktion vor der Freigabe.
4. Vor dem Start eine aktuelle, wiederherstellbare Systemsicherung einschließlich ioBroker-Daten und Schlüsseln bereithalten. Wartungsfenster wählen und die Anlage für den möglichen Ausfall von EMS und Kommunikation absichern. Paketinstallationen können Dienste unterbrechen.
5. **Installation prüfen …** öffnen und die angezeigte Liste als Ganzes mit **Jetzt installieren** bestätigen. **Abbrechen** schließt die Rückfrage. Ein Plan gilt höchstens fünf Minuten in derselben Admin-Sitzung. Geänderte Pakete, Zeitstempel oder Laufzeiten erfordern eine neue Prüfung.
6. Die Auftragsübergabe bestätigt noch keine Installation. Nach Abschluss **Systemupdates prüfen** erneut aufrufen. Bei ausbleibender Rückmeldung zuerst PackageKit, den Paketstatus und das Systemprotokoll am Host kontrollieren. EOS wiederholt keinen Auftrag selbstständig.
7. Einen erforderlichen System- oder ioBroker-Neustart im Wartungsfenster separat durchführen. Danach aktive Node.js-Version, Geräteeigentümerschaft, Messwertalter, Sollwertrückmeldungen, Verbindungsstatus und Schutzgrenzen prüfen. Erst dann wieder in den normalen Betrieb wechseln.

## Voraussetzungen und Grenzen

**Sicherheitsprüfung vor der Einrichtung** – Die [PackageKit-Sicherheitsmeldung](https://github.com/PackageKit/PackageKit/security/advisories/GHSA-rrjq-gjgq-xvgj) betrifft das APT-Backend bis einschließlich 1.4.0. EOS prüft vor der Busaktivierung den installierten Paketstand und vor der Freigabe die Versionsangaben des laufenden Dienstes. In 9.0.59 werden nur eindeutig erkannte Versionen ab 1.4.1 mit übereinstimmender laufender Version akzeptiert. Auch Rückportierungen unterhalb dieser Grenze bleiben bis zur gesonderten Prüfung gesperrt. Die lokale APT-Vorschau bleibt verfügbar. Ein vorhandener verwundbarer Dienst muss unabhängig von EOS durch die Systemverwaltung abgesichert werden.

- Die Prüfung arbeitet mit der [lokalen APT-Simulation](https://manpages.debian.org/trixie/apt/apt-get.8.en.html). Die Systemverwaltung verantwortet die signaturgeprüften Quellen. EOS ändert keine Quellen und prüft keine externen CVE-Datenbanken. Bei unbekanntem oder über 48 Stunden altem Stand ist der Start gesperrt. EOS wertet den geschützten APT-Erfolgsstempel aus und berücksichtigt bei älterem Stempel auch gemeinsam neuere InRelease-Dateien der Sicherheitsquellen. Ohne Stempel dienen die Sicherheitsquellen, ersatzweise die jüngste InRelease-Datei, als Anhaltspunkt. Diese Zeit belegt keine vollständige Synchronisation aller Quellen. Ein erfolgreicher PackageKit-Aufruf allein setzt das Alter nicht zurück.
- npm ist je nach Installation Teil des Node.js-Pakets oder ein eigenes Debian-Paket. Bei gemeinsamem Paket gibt es keine getrennte Zielversion für npm. Außerhalb von APT verwaltete Werkzeuge und einzelne npm-Bibliotheken werden nicht aktualisiert. Der laufende Adapter muss zur installierten Node.js-Version passen. Eigenständige Node.js- und npm-Pakete dürfen nicht auf eine neue Hauptversion wechseln. Für Node.js gelten die im Projekt geprüften Bereiche ab 22.23.4 innerhalb 22 beziehungsweise ab 24.22.1 innerhalb 24. Das von einem Node.js-Paket mitgelieferte npm wird vom Paketlieferanten bestimmt.
- Für Abruf und Installation benötigt der Host **PackageKit** mit APT-Backend, System-D-Bus, Python 3 mit `python3-gi` und `gir1.2-packagekitglib-1.0`, für die Installation zusätzlich `python3-apt`. Abruf und Installation prüfen getrennt die [PackageKit-Aktionen](https://github.com/PackageKit/PackageKit/blob/v1.3.1/src/pk-transaction.c) `org.freedesktop.packagekit.system-sources-refresh` und `org.freedesktop.packagekit.system-update`. Die optionale Einrichtung durch die Systemverwaltung erfordert außerdem `python3-cryptography`, richtet einen eigenen Dienst und eine eng begrenzte Polkit-Regel ein und prüft die Freigabe mit einem registrierten Browser. EOS verlangt kein Linux-Passwort. Bestehende Hosts ohne diese Einrichtung behalten die bisherige Prüfung ihrer eigenen PackageKit-Rechte. Dem gemeinsamen ioBroker-Konto keine zusätzlichen Paketmanagerrechte geben.
- Der Installationspfad verwendet ausschließlich von PackageKit bestätigte Paketkennungen. Vorab werden Zielversion, Architektur, installierte Version, Abhängigkeiten und Simulationsaktionen abgeglichen. Entfernen, Zurückstufen, zurückgehaltene Pakete, mehrdeutige Daten oder über 256 Änderungen erfordern eine manuelle Prüfung. Das System prüft die Paketvertrauensstellung. Die Anwendung setzt die bestehende APT-Vertrauenskonfiguration voraus.
- Nur der lokale Host mit einer aktiven, eindeutigen EOS-Instanz ist vorgesehen. Während einer EOS-Vorbereitung oder -Installation, einer Konfigurationsübernahme oder eines noch offenen Systemauftrags ist kein paralleler Start vorgesehen. Es gibt keine automatische Linux-Neustartaktion. Andere Wartungskanäle am Host währenddessen nicht verwenden.
- Die alte Node.js-Aktion in der separaten Systemübersicht nutzt weiterhin den ioBroker-Controller. Dessen Aufruf mit einem Paketnamen plante im lokalen APT-Test auch weitere Systempakete ein. Für die beschriebene Prüfung den neuen Bereich unter Einstellungen verwenden.

## Wenn die Installation gesperrt bleibt

| Meldung oder Beobachtung | Vorgehen |
| --- | --- |
| Systemwartung wegen PackageKit gesperrt | Mit `apt-cache policy packagekit` den installierten Stand und das Angebot der eigenen Distribution prüfen. Für `1.3.1-1+deb13u1` die direkte Wartung mit APT im Wartungsfenster nutzen. Keinen anderen Distributionszweig einbinden. |
| Stand vom 24.11. bei Prüfung am 18.12. | Paketlisten aktualisieren. In 9.0.58 kann die Systemverwaltung dafür am Host mit administrativen Rechten `apt-get update` ausführen. Fehler aller Quellen kontrollieren und danach die lokale Prüfung wiederholen. |
| Stand bleibt nach dem Abruf alt | Uhrzeit, Erreichbarkeit, Signaturen und Aktualität der APT-Quellen sowie den APT-Erfolgsstempel prüfen. Unveränderte Metadaten können einen älteren Zeitstempel behalten. Keinen Zeitstempel manuell setzen. |
| PackageKit fehlt, Systembus nicht erreichbar oder keine Berechtigung | Die Systemverwaltung prüft die genannten Voraussetzungen. Bei fehlender Freigabe die Wartung am Host durchführen. |
| Beide Berechtigungsabfragen für `iobroker` liefern `u 3` | PackageKit verlangt eine interaktive Authentifizierung. Mit der einmaligen Einrichtung prüft eine separate Unit ihre eigenen Rechte. Für `iobroker` darf die direkte Freigabe weiterhin fehlen. |
| Freigabe fehlt oder Wartungsdienst ist nicht erreichbar | Browserprofil, HTTPS-Adresse, hinterlegten öffentlichen Schlüssel, Socket und Dienstprotokoll prüfen. Bei unklarem Auftragsstatus zuerst den tatsächlichen Paketstand prüfen. |
| Kein Angebot für Node.js | APT-Kandidaten für `nodejs` und Eigentümer von Node.js und npm am Host prüfen. Eine im Internet verfügbare Version muss in der eingerichteten Quelle noch nicht angeboten werden. |
| Node.js wurde ersetzt | Den ioBroker-Neustart getrennt im Wartungsfenster durchführen. Anschließend die aktive Version und Regelung prüfen. |

Die obere EOS-Prüfung liest die Versionsanforderungen aus den npm-Metadaten des Adapters. Eine andere EOS-Hauptversion und eine nicht unterstützte Node.js-Version werden hier getrennt ausgewiesen. Diese Diagnose ist unabhängig vom Alter der APT-Listen.

## Änderungs- und Prüfvermerk vom 18.12.2026

Die lokale Gesamtprüfung wird bei Statusabruf zusammengefasst und höchstens sechs Stunden zwischengespeichert, bei Blockaden höchstens 15 Minuten. Der Bericht für Kunden enthält keine Paketliste, Plan-ID oder Systembefehle. Das Browserfenster fragt während der Systemwartung in den Einstellungen für höchstens zwei Minuten alle fünf Sekunden nach dem Status, danach minütlich. In verdeckten Tabs pausiert die Abfrage. Es gibt keinen zusätzlichen Server-Timer für regelmäßige Installationen.

Die vier POST-Aktionen unter `/api/eos-update/system/` prüfen Herkunft, CSRF, Admin-Sitzung und Erstpasswortstatus. `check` akzeptiert ausschließlich die festgelegten Kategorien. Die APT-Simulationen teilen sich acht Sekunden. Die gezielte Simulation überprüft Abhängigkeiten gegen die Gesamtvorschau. `challenge` holt für eine bestätigte Aktion den am Host festgelegten Freigabemodus. Der geschützte Modus verlangt eine einmalige, höchstens 60 Sekunden gültige Signatur und bindet sie an die Sitzung und den Auftrag. `refresh` verwirft den bisherigen Installationsplan. `start` verlangt zusätzlich zur Bestätigung die Plan-ID. Die API nimmt keine Paketnamen oder ausführbaren Befehle entgegen. EOS prüft die Auswahl erneut und vergleicht den Plan mit der PackageKit-Simulation.

Der unprivilegierte Client übergibt den signierten Auftrag über einen lokalen Unix-Socket. Nur auf Hosts ohne gesonderte Einrichtung bleibt der direkte PackageKit-Weg mit den vorhandenen Rechten verfügbar. Der Client beobachtet den Abruf bis zu 120 Sekunden und eine Installation bis zu 30 Minuten. Im Protokoll stehen für den Abruf `EOS_SYSTEM_UPDATE_INDEX_SUBMITTED`, `INDEX_SUCCESS`, `INDEX_FAILED` oder `INDEX_UNKNOWN` mit demselben Präfix. Bei einem Verbindungsverlust den Host prüfen. Ein erfolgreicher Abruf löst keine Installation aus und hebt eine unbestätigte Installation nicht auf.

### Nachweise vor der ergänzenden PackageKit-Versionsprüfung

Die folgenden Ergebnisse beschreiben den Entwicklungsstand vor dem abschließenden Sicherheitsabgleich. Für das ausgelieferte Paket gilt der [Prüfbericht zu 9.0.59](../reports/unified-9.0.59/PRUEFBERICHT.md).

| Prüfung | Ergebnis |
| --- | --- |
| Linux unter WSL, `node --test --test-concurrency=2 test/eos-customer-update*.test.cjs` und `node --test test/eos-maintenance-policy.test.cjs` | Jeweils 134 Update- und drei Richtlinientests unter Node.js 22.24.0 und 24.24.0 bestanden. Unter anderem wurden verlorene Rechte, Änderungen am Plan, abgelaufene Sitzungen und unterbrochene Installationen geprüft. |
| `test/test_eos_packagekit.py`, `test/test_eos_maintenance_setup.py` und `test/test_eos_maintenance_broker.py` | Unter WSL mit `/usr/bin/python3 -I -B -W error` jeweils 21, 13 und 16 Prüfungen bestanden. Echte lokale Unix-Sockets, Signaturprüfung und systemd-Syntaxprüfung. Simulierte Systemänderungen, Dienstaktivierung und PackageKit-Transaktionen. |
| UI und Browser | 34 Oberflächentests bestanden. Chrome 158 bei 390 × 844 Pixeln mit echter WebCrypto-Signatur, IndexedDB, Neuladen und Rollenwechsel. Sieben abgefangene Anfragen mit simulierten Antworten, kein Zugriff auf eine Anlage. |
| Statische Prüfung und Build | Strikte Typprüfungen für Update-Backend und UI, ESLint der geänderten Produktpfade, Backend-Build, Abgleich der 218 ausführbaren UI-Dateien und `git diff --check` bestanden. |
| Paketinhalt | Der lokale npm-Probelauf ohne Skripte und Netzwerk enthält die Update-Oberfläche, das kompilierte Backend, den PackageKit-Client sowie Setup, Wartungsdienst, systemd-Units und Polkit-Regel. Version unverändert bei 9.0.58. |

Im Zwischenlauf traf der Linux-Test zum Abbruch des EOS-Installationsprozesses einmal noch auf einen laufenden Test-Unterprozess. In zwölf Einzelwiederholungen und im abschließenden Lauf trat das nicht mehr auf. Die Ursache bleibt offen. Der Worker und seine Abbruchprüfung wurden nicht geändert. Ein Zwischenlauf mit unterschiedlichen Bearbeitungsständen von UI und Tests wurde nach der Synchronisierung vollständig wiederholt.

Der globale Abgleich der nicht produktiven TS-Parallelspiegel meldet noch 93 Abweichungen außerhalb der Update-Datei. Der Spiegel für `www/eos-updates.js` ist synchron. Keine Messung am Kundensystem, keine Aussage zur RAM-Einsparung. Die lokalen Prüfungen belegen weder eine Paketinstallation noch die Wiederanlauffähigkeit realer Anlagen.

**Abnahme im Wartungsfenster** auf einem abgesicherten Debian- und einem Raspberry-Pi-OS-Testhost mit der vorgesehenen Dienstidentität durchführen. Paketlistenabruf und eine abgelehnte Freigabe prüfen. Eine gezielte Vorschau mit den Hostpaketen abgleichen, abbrechen und unveränderte Versionen kontrollieren. Danach einzeln bestätigen, den tatsächlichen Paketstand und die aktive Laufzeit nach dem geplanten Neustart verifizieren. Fehlerhafte Quellen, konkurrierende Paketverwaltung, Stromausfall, Wiederherstellung und die reale Regelung bleiben vor der produktiven Freigabe zu prüfen.

## Frühere Prüfung vom 17.12.2026 und Rückfall

Der folgende Nachweis gehört zur früheren [Version 9.0.57](../start/START_HIER_9.0.57.md).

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
