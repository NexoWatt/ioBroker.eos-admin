# Manuelle Systemupdates für Debian und Raspberry Pi OS

Entwicklungsstand vom 18.12.2026 auf Basis von `master`, `343286455`. Die direkte, signierte APT-Wartung ist eine Ergänzung nach dem ausgelieferten Stand 9.0.59. Version 9.0.59 benötigt für Änderungen noch PackageKit. Version 9.0.58 kann die Listen nur lokal prüfen.

Für Kundenanlagen mit gemeinsamem ioBroker-Dienstkonto die [einmalige Einrichtung der EOS-Systemwartung](../../deploy/maintenance/README.md) verwenden. Der dort beschriebene Dienst und die Browserfreigabe gehören ebenfalls zum neuen Arbeitsstand. Weder npm noch der Adapterstart richten Linux-Rechte ein.

## Bedienung

1. Als Administrator **Einstellungen → EOS-Updates → Linux, Node.js und npm** öffnen. Angemeldete Kunden und Installateure sehen einen Status mit Hinweisen am Zahnrad. Die Aktionen zur Systemwartung erfordern eine Admin-Sitzung. Im Kiosk entfällt der Systembericht.
2. Bei veraltetem Stand **Paketlisten aktualisieren** wählen. Der Host ruft Metadaten von seinen eingerichteten Quellen ab. Dabei werden keine Pakete installiert. Nach der Rückmeldung **Node.js**, **Linux-Sicherheitsupdates**, **npm** oder **Alle Systemupdates** wählen und **Systemupdates prüfen** drücken. Die lokale Prüfung benötigt keinen Internetzugriff. Auch nach erfolgreichem Abruf muss ein aktueller Listenstand erkennbar sein.
3. Stand der Paketliste, aktuell installierte und angebotene Versionen, neue Abhängigkeiten und Neustarthinweise prüfen. Die Sicherheitsauswahl berücksichtigt in der APT-Simulation erkennbare Sicherheitsquellen. Andere Quellen können ebenfalls Sicherheitskorrekturen enthalten. Node.js und npm separat prüfen. Bei gebündeltem npm führen beide Auswahlen zum gleichen Paket `nodejs`. Abhängigkeiten können weitere Pakete erfordern. EOS zeigt die gesamte ermittelte Transaktion vor der Freigabe.
4. Vor dem Start eine aktuelle, wiederherstellbare Systemsicherung einschließlich ioBroker-Daten und Schlüsseln bereithalten. Wartungsfenster wählen und die Anlage für den möglichen Ausfall von EMS und Kommunikation absichern. Paketinstallationen können Dienste unterbrechen.
5. **Installation prüfen …** öffnen und die angezeigte Liste als Ganzes mit **Jetzt installieren** bestätigen. **Abbrechen** schließt die Rückfrage. Ein Plan gilt höchstens fünf Minuten in derselben Admin-Sitzung. Geänderte Pakete, Zeitstempel oder Laufzeiten erfordern eine neue Prüfung.
6. Die Auftragsübergabe bestätigt noch keine Installation. Nach Abschluss **Systemupdates prüfen** erneut aufrufen. Bei ausbleibender Rückmeldung zuerst Wartungsdienst, Paketstatus und Systemprotokoll am Host kontrollieren. EOS wiederholt keinen Auftrag selbstständig.
7. Einen erforderlichen System- oder ioBroker-Neustart im Wartungsfenster separat durchführen. Danach aktive Node.js-Version, Geräteeigentümerschaft, Messwertalter, Sollwertrückmeldungen, Verbindungsstatus und Schutzgrenzen prüfen. Erst dann wieder in den normalen Betrieb wechseln.

## Voraussetzungen und Grenzen

**Direkter APT-Auftrag** – Auf einer neu eingerichteten Anlage mit systemd ab 250 reicht der [signierte Wartungsweg über APT](../../deploy/maintenance/README.md). Die Systemverwaltung richtet ihn einmal mit `install-apt` ein. Ohne diesen Schritt bleibt die bisherige Prüfung aktiv. Das Setup bietet keinen automatischen Wechsel zwischen beiden Wegen. Bei direkter APT-Wartung benötigt der Host weder eine PackageKit-Freigabe noch einen zusätzlichen Netzwerkport. Eine vorhandene PackageKit-Installation muss unabhängig davon abgesichert werden.

**Bisheriger Weg über PackageKit** – Die [PackageKit-Sicherheitsmeldung](https://github.com/PackageKit/PackageKit/security/advisories/GHSA-rrjq-gjgq-xvgj) betrifft das APT-Backend bis einschließlich 1.4.0. EOS prüft vor der Busaktivierung den installierten Paketstand und vor der Freigabe die Versionsangaben des laufenden Dienstes. Nur eindeutig erkannte Versionen ab 1.4.1 mit übereinstimmender laufender Version werden akzeptiert. Auch Rückportierungen unterhalb dieser Grenze bleiben bis zur gesonderten Prüfung gesperrt. Die lokale APT-Vorschau bleibt verfügbar.

- Die Prüfung arbeitet mit der [lokalen APT-Simulation](https://manpages.debian.org/trixie/apt/apt-get.8.en.html). Die Systemverwaltung verantwortet die signaturgeprüften Quellen. EOS ändert keine Quellen und prüft keine externen CVE-Datenbanken. Bei unbekanntem oder über 48 Stunden altem Stand ist der Start gesperrt. EOS wertet den geschützten APT-Erfolgsstempel aus und berücksichtigt bei älterem Stempel auch gemeinsam neuere InRelease-Dateien der Sicherheitsquellen. Ohne Stempel dienen die Sicherheitsquellen, ersatzweise die jüngste InRelease-Datei, als Anhaltspunkt. Diese Zeit belegt keine vollständige Synchronisation aller Quellen. Ein erfolgreicher PackageKit-Aufruf allein setzt das Alter nicht zurück.
- npm ist je nach Installation Teil des Node.js-Pakets oder ein eigenes Debian-Paket. Bei gemeinsamem Paket gibt es keine getrennte Zielversion für npm. Außerhalb von APT verwaltete Werkzeuge und einzelne npm-Bibliotheken werden nicht aktualisiert. Der laufende Adapter muss zur installierten Node.js-Version passen. Eigenständige Node.js- und npm-Pakete dürfen nicht auf eine neue Hauptversion wechseln. Für Node.js gelten die im Projekt geprüften Bereiche ab 22.23.4 innerhalb 22 beziehungsweise ab 24.22.1 innerhalb 24. Das von einem Node.js-Paket mitgelieferte npm wird vom Paketlieferanten bestimmt.
- Nur die PackageKit-Variante benötigt das entsprechende APT-Backend, den System-D-Bus, Python 3 mit `python3-gi` und `gir1.2-packagekitglib-1.0`, für die Installation zusätzlich `python3-apt`. Abruf und Installation prüfen getrennt die [PackageKit-Aktionen](https://github.com/PackageKit/PackageKit/blob/v1.3.1/src/pk-transaction.c) `org.freedesktop.packagekit.system-sources-refresh` und `org.freedesktop.packagekit.system-update`. Die optionale Einrichtung dieses Wegs erfordert außerdem `python3-cryptography` und eine eng begrenzte Polkit-Regel. EOS verlangt kein Linux-Passwort. Bestehende Hosts ohne diese Einrichtung behalten die bisherige Prüfung ihrer eigenen PackageKit-Rechte. Dem gemeinsamen ioBroker-Konto keine zusätzlichen Paketmanagerrechte geben.
- Beide Varianten vergleichen Zielversion, Architektur, installierte Version und Abhängigkeiten mit dem vorgesehenen Plan. Entfernen, Zurückstufen, zurückgehaltene Pakete im Plan, mehrdeutige Daten oder über 256 Änderungen erfordern eine manuelle Prüfung. Die Anwendung setzt die bestehende APT-Vertrauenskonfiguration voraus.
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

Die obere EOS-Prüfung vergleicht zuerst die installierte Version mit dem stabilen npm-Kanal. Liegt dort beispielsweise 8.0.2 und auf der Anlage bereits 9.0.59, bietet EOS kein Downgrade an. Nur eine neuere Hauptversion oder eine unpassende Node.js-Version für ein neueres Angebot erfordert eine gesonderte Prüfung. Diese Diagnose ist unabhängig vom Alter der APT-Listen.

## Prüfvermerk für die direkte APT-Wartung

Die Systemverwaltung kann die signierte Einzelaktion gemäß der Entscheidung zu Abschnitt 8.2 der EOS-Richtlinie einrichten. Die Freigabe zur Entwicklung umfasst keine Aktivierung auf einer Kundenanlage. Die geschützte APT-Ausführung verwendet einen privaten Unix-Socket, prüft den Betriebssystembenutzer und bestätigt die Signatur unabhängig vom Vermittlungsdienst. Der Auftrag liest keine Befehle, Pfade oder Paketoptionen aus der Oberfläche. Die Paketverwaltung und ihre administrativ definierten Quellen und Wartungsskripte bleiben vertrauensrelevant.

Die Liste enthält höchstens 256 Änderungen. Vor dem Start werden Version und Architektur von Node.js und gegebenenfalls npm mit dpkg abgeglichen. Der Resolver überprüft die Kandidaten, alle Abhängigkeiten und den Paketstatus unter der Paketsperre erneut. Die aktive Version des weiterlaufenden Node.js-Prozesses kann von der installierten abweichen. Dann bleibt der Neustarthinweis auch ohne weiteren Kandidaten erhalten. Ein erfolgreich abgeschlossener direkter Listenabruf liefert zusätzlich den geschützten Zeitstempel `/etc/nexowatt-updates/apt-success`. Der bestehende PackageKit-Mindeststand bleibt unverändert.

Der Abruf hat ein festes Zeitlimit von 100 Sekunden. Die Vorschau verwendet einen kurzlebigen Prozess ohne Systemrechte und ohne Netzwerk. Pro Anlage gibt es eine offene direkte APT-Freigabe, höchstens eine aktive Auftragsinstanz und keine automatische Wiederholung. Eine Paketinstallation kann über das 30-minütige Beobachtungsfenster hinauslaufen. Die Rücknahme des Wartungswegs wird während des Auftrags gesperrt. Kein zusätzlicher Dauertimer und keine gemessene Zusage zur Leistung auf dem Raspberry Pi.

| Prüfung | Beobachtung im Arbeitsstand |
|---|---|
| Node.js und Backend | Unter Ubuntu mit UID 1000 je 145 von 145 Tests für Node 22.24.0 und 24.24.0 bestanden, auch im zweiten Lauf mit dem erzeugten Backend. Unter Windows scheiterten 17 Tests aus dem Linux-Updatepfad und 11 wurden übersprungen. Der Linux-Lauf erfasste alle 145. |
| Python und Linux | 91 Tests mit Warnungen als Fehler unter Ubuntu bestanden. Enthalten sind echte lokale Socket-Paare und Signaturen, simulierte Systemaufträge, Abbruch des Listenabrufs, atomare Ablage des Zeitstempels und ein rein lesender Vergleich von 70 APT-Änderungen. Die Prüfung der systemd-Units erfolgte ohne Aktivierung. |
| Begrenzte Ressourcenmessung | Beim separaten Vergleich mit APT 3.2.1 auf Ubuntu unter WSL dauerte der Lauf einschließlich der Simulation 5,43 Sekunden. Der Python-Prüfprozess erreichte laut `ru_maxrss` 102.248 KiB. Der Wert umfasst keine parallelen Dienste und lässt keine Aussage über den Speicherbedarf einer Installation auf Kundenhardware zu. |
| Browser | Chrome 158 mit 390 × 844 Pixeln, Rollenwechsel, geschützter Browserschlüssel, signierter Listenabruf und Installationsauftrag mit abgefangenen Antworten bestanden. Keine echte Hostanfrage. |
| Erstellung | Backend kompiliert, Typprüfung und Lint der geänderten Updatepfade, UI-Abgleich und npm-Dateiliste im Offline-Probelauf geprüft. Keine Veröffentlichung. |

Vor dem Einsatz auf Kundenanlagen bleiben Einrichtung, Reparatur und echte Paketinstallation auf Debian und Raspberry Pi OS offen. Jeweils getrennt NodeSource mit mitgeliefertem npm und getrennte Debian-Pakete prüfen. Im abgesicherten Test außerdem abgelaufene Freigabe, geänderte Kandidaten, Paketkonflikt, Wechsel des Wartungsgeräts, Netzabbruch, Stromausfall mit Wiederherstellung und Wiederanlauf der Regelung abnehmen. Nur nach dokumentierter Kontrolle der aktiven Laufzeit, Geräteverbindungen und Schutzfunktionen freigeben.

## Bisheriger Änderungs- und Prüfvermerk zu 9.0.59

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
