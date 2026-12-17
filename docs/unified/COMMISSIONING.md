# Prüfplan und Inbetriebnahme

**NexoWatt EOS · 9.0.5 · EOS-MERGE-001**

Dieser Plan nennt Sollwerte und Abläufe, keine vorweggenommenen Testergebnisse.
Softwarebefunde und Rohbelege für 9.0.5 gehören in den neuen Abschlussbericht;
Ergebnisse früherer Alpha-Versionen werden nicht umetikettiert. Zielsystem-/Gerätetests
sind offen, solange sie nicht mit konkreter Umgebung dokumentiert wurden.

## Vorbereitungen

Version/Hash des Pakets, Hardware, OS, Node, Controller, Geräte-/Adapterversionen,
öffentliche Origin, Netzplan sowie vorhandene Konfiguration erfassen. Persönliche
Daten und Geheimnisse nicht in Testprotokolle übernehmen. Sicherung und Schlüssel
auf Wiederherstellbarkeit prüfen. Vor Störtests Geräte in einen betrieblich geeigneten
Testzustand bringen; unabhängige Schutzfunktionen und Anlagenlimits bleiben wirksam.

Alte UI-/Admin-Probleme getrennt dokumentieren. Erwartete Ladebetriebsarten, M0-/M1-
Messpunkte, Speichergrenzen und Bedienwerte vor der Umstellung festhalten. Die erste
Prüfung mit begrenztem Anlagenumfang und beobachtbaren Stellbefehlen durchführen.

## Software- und Integrationsprüfungen

| ID | Ablauf / negativer Fall | Soll |
| --- | --- | --- |
| EOS-MERGE-P01 | Frisch entpacktes Repository und npm-Paket prüfen | Versionen/Hashes konsistent; erwartete Runtime vorhanden; keine private Konfiguration oder Signiergeheimnisse. |
| EOS-MERGE-P02 | Adapter installieren, starten, stoppen und neu starten | Eine Controllerinstanz; keine offenen Listener/Timer nach Stop; keine Doppelzyklen. |
| EOS-MERGE-P03 | Ohne Login Dashboard, Installer, System, API und Socket aufrufen | Keine geschützten Daten/Funktionen; sichtbarer zentraler Login, APIs liefern passende Fehler. |
| EOS-MERGE-P04 | Erstlogin, Erstpasswortwechsel, falsches Passwort, gesperrtes Konto; gesetztes TOTP/fehlerhaftes externalAuthentication | Erstpasswortwechsel funktioniert. TOTP-/fehlerhafte externe Auth-Konfiguration sperrt Zugang und bestehende Sitzungen; keine Passwort-only-Umgehung. Kein positiver TOTP-Challenge-/Passkey-Test, da nicht implementiert. |
| EOS-MERGE-P05 | Admin ohne Lizenz, gültige NWL3-Lizenz, Ab-/Anmeldung und Neustart | Einmalige zentrale Aktivierung; gültiger Bestand bleibt erhalten; keine zweite UI-Lizenz. |
| EOS-MERGE-P06 | Signatur/UUID/kid/Payload manipulieren, Größenlimit überschreiten | Ablehnung ohne Freigabe, Absturz oder Geheimnisleck; gültiger Bestand nicht beschädigt. |
| EOS-MERGE-P07 | NWL2-Kompatibilität, falsche Adapterliste, unbekannte Features | Nur vertraglich erlaubte Freigaben/Mengen; kein Format- oder Rechtefallback. |
| EOS-MERGE-P08 | Benutzer/Installer/Admin, direkte API-/Socketbefehle | Server prüft jeweilige Funktion und Objekt-ACL; Navigation bildet Rechte ab. |
| EOS-MERGE-P09 | Zwei Nutzer parallel, einer meldet sich zentral ab; außerdem Gruppenentzug/Passwortänderung mit offener PWA/SSE/Socket | Der Logout dieses Teststands widerruft die globale Sitzungsgeneration: beide Nutzer müssen sich neu anmelden, offene Verbindungen verlieren ihre Rechte. Kein isolierter Einzelsitzungslogout behaupten. |
| EOS-MERGE-P10 | Direkter HTTPS-Zugang auf 8188; fremde Origin/Host/Forwarding-Header und CSRF | TLS und Authentisierung aktiv, gültiges Zertifikat/Vertrauen; kein Origin-/Identitätsbypass und kein HTTP-Login-Fallback. |
| EOS-MERGE-P11 | Deep Links/Reload in Installer/System, Downloads, Adapterkonfiguration | Keine Pfad-/Routingregression, kein HTML-200-Fallback auf API-Fehler. |
| EOS-MERGE-P12 | PWA-Offlinecache und Update mit alter PWA | Kein gecachter Auth-/Lizenz-/Admininhalt, keine alte Sitzung; nötige Assets laden. |
| EOS-MERGE-P13 | TLS-Fehler auf 8188; optionaler 443-Proxy mit falscher Upstream-CA oder falschem Zertifikatsnamen; Port belegt, Disconnect, große Requests | Verständliche Diagnose, begrenzte Ressourcen, kein ungeschützter Ersatz und kein Abschalten der CA-/Namensprüfung. |
| EOS-MERGE-P14 | Migration abbrechen, alter Regler noch aktiv, Neustart während Übergabe | Keine parallelen Stellbefehle; konsistenter Zustand und kontrollierte Wiederaufnahme. |
| EOS-ACCESS-P01 | Vorhandenes `admin.0` mit eigenen Einstellungen; EOS-Start, Wiederholung und gespeicherte Legacy-Sperrflags | Bestehender Zugang, `enabled`, Port und Bindung bleiben durch den entfernten Legacy-Sperrpfad unverändert. |
| EOS-ACCESS-P02 | Frische Instanz vs. vorhandene Instanzkonfiguration; direkte und optionale Proxyzugänge | Neue Defaults: `0.0.0.0:8188`, TLS/Auth aktiv, `defaultPublic`/`defaultPrivate`; externe Origin bleibt für parallele IP-/Namenszugänge auch mit HTTPS-Proxy leer. Gespeicherte Altwerte ausdrücklich prüfen. |
| EOS-ACCESS-P03 | Lokaler Name `NexoWattEOS` fehlt oder zeigt auf falsche IP; Zertifikat ohne passenden SAN | Kein angeblich automatischer DNS-Erfolg; Name/IP und Zertifikat werden passend eingerichtet. |
| EOS-ACCESS-P04 | Nicht provisioniertes/fehlendes Kontopasswort | Sicherer Fehler, kein Standardpasswort-/Login-Bypass. Berechtigte interaktive Passwortsetzung gesondert nachweisen. |
| EOS-WEBSTART-001 / P01 | Gültig lizenzierter Start mit verzögertem beziehungsweise nie abgeschlossenem operativem UI-Start | Tatsächlicher HTTPS-Listener und geschützte Anmeldung werden unabhängig davon bereit; explizite Webbereitschaft statt Ableitung aus Lizenz-/Engine-Logs. Keine Freigabe operativer Zugriffe ohne Lizenz/Ownership. |
| EOS-WEBSTART-001 / P02 | Operativer Start schlägt fehl; Stop/Neustart während Initialisierung; verspäteter Startabschluss | Verständlicher getrennter Startstatus, keine ungeschützte Ersatzseite, kein nachträgliches Wiederbeleben nach Stop, keine doppelte operative Initialisierung. |
| EOS-WEBSTART-001 / P03 | Eigene EOS-Instanz-/Übersichtskachel aus `/system/` direkt über 8188 beziehungsweise über HTTPS-Alias/443 öffnen | Standardlink der verbundenen Instanz bleibt auf aktueller HTTPS-Browser-Origin und führt auf `/`. Andere Instanzen und benutzerdefinierte URLs werden nicht überschrieben. |
| HISTORY-001 | History-Adapter antwortet nicht, antwortet spät/mehrfach oder liefert Fehler/leere Daten; mehrere Fallback-Kandidaten; Shutdown bei offener Anfrage | Höchstens 5 Sekunden je betroffenem Einzelaufruf und ein gemeinsames monotones 5-Sekunden-Budget für alle Kandidaten von `_nwGetHistoryAvgSeriesAny`; keine neue Fallbackrunde nach Fristablauf. Alte gültige CO₂-Werte/Zeiten bleiben bei fehlenden Daten erhalten, echte Nullproben sind zulässig; keine späte Mutation nach Abschluss. |
| MULTIUSE-001 | Frische Datenbank, MultiUse deaktiviert; Managerinitialisierung und Deaktivierung, danach regulär aktivierter Vergleich | Die vier `multiUse.control`-Objekte active/requestW/budgetW/status existieren vor Statusschreibzugriffen. Keine Gerätekommandos aus deaktivierter Initialisierung, keine Konfigurationsresets; bestehende Lizenz-/Safetygrenzen bleiben wirksam. |
| EOS-SOCKET-001 / P01 | Frischer Adapterstart ohne Browser, State-Ereignislast über 200/s über mindestens drei Intervalle; nach Lastende mindestens 70 Sekunden weiter beobachten | Kein `Object.keys`-Fehler, keine unbehandelte Promise-Ablehnung, kein Prozessneustart; HTTPS bleibt nach der Bereitschaftsmeldung erreichbar. Reale Timer, kontrollierte Testuhr und Controllerlauf im Prüfbericht unterscheiden. |
| EOS-SOCKET-001 / P02 | Browser abonniert Messwerte, meldet sich ab; Ereignisbegrenzung tritt ein und wird wieder aufgehoben | Oberflächenereignisse werden begrenzt und anschließend wieder zugestellt. Benötigte EMS-/Ownership-Abonnements bleiben wirksam, auch bei gleichen oder überlappenden Mustern. |
| EOS-SOCKET-001 / P03 | Stop während eines ausstehenden Schwellenwertwechsels, anschließender Neustart | Keine nachlaufende Neuabonnierung durch die gestoppte Socket-Instanz; keine doppelten Timer oder dauerhaft fehlenden Abonnements. |
| EOS-HTTP-QUERY-001 / P01 | History im tatsächlichen Express-5→Express-4-Hosted-Pfad öffnen; mit/ohne Query sowie normalen from/to-Werten | Kein Zugriff auf undefiniertes `req.query`, keine unbehandelte Promise-Ablehnung, kein Prozessneustart; nachfolgender HTTPS-Aufruf bleibt erreichbar. Standalone-Express-4-Tests allein genügen nicht. |
| EOS-HTTP-QUERY-001 / P02 | Asynchrone Route gezielt mit Fehler ablehnen; unberechtigten Aufruf und Client-Abbruch prüfen | Kontrollierte Antwort beziehungsweise geschlossenes Request; Auth-/Lizenzgrenzen unverändert, keine Stacktraces oder Requestgeheimnisse in Browserantworten. |
| HISTORY-905-02 / P01 | Ungültige Zeiten/Intervalle, zu große Zeitspanne, parallele Aufrufe, malformed/mehrfache/späte Callbacks und ausbleibende History-Antwort | Begrenzte Laufzeit, Parallelität und Ausgabegröße; sichere Fehlerantwort ohne Absturz, späte Mutation oder erfundene frische Messwerte. Limits: gemeinsames 5.000-ms-Budget, 10.000 Rohzeilen, 4.096 Rasterpunkte, 4 unterschiedliche Berechnungen und 4 Cacheeinträge/5 Sekunden; Jahresbericht mit 2 Workern bis 10 Jahre. |
| EOS-SHUTDOWN-001 / P01 | Geordneter Stop mit noch offenen Browser-Abonnements und verspätetem Unsubscribe | Aufräumen bleibt wiederholbar; kein erneutes Subscribe nach Stop und keine Fehlerflut durch bereits geschlossene Zuständigkeit. |
| EOS-BRANDING / P01 | `/system/` bei leerem Browsercache mit verzögertem JS laden, danach erneuter normaler Aufruf | NexoWatt-Startanzeige bereits vor React-Start und während des Ladens; kein ioBroker-Bootlogo innerhalb der EOS-Systemverwaltung. Bestehender eigenständiger Admin und Drittanbieterrechte bleiben erhalten. |
| EOS-MEMORY / P01 | Gleiche Objekt-/State-Menge vor und nach Änderung, wiederholte History-Navigation, mehrere Tabs; Leerlauf und Last messen | RSS, Heap, externe Puffer und Cachebestände mit gleicher Umgebung dokumentieren; keine nicht gemessene Zielgeräteersparnis behaupten. Konfigurierte Messwerte/Heartbeat/Verbindungen und Mappingänderungen bleiben funktional. |

Automatisierte Tests können Teile dieser Fälle mit Mocks abdecken. Im Protokoll
kenntlich machen, ob reale HTTP-Verbindungen, Controllerkomponenten oder nur isolierte
Funktionen verwendet wurden. Ein Mock beweist keine Gerätewirkung.

Beim Start drei Beobachtungen getrennt protokollieren: tatsächliche
HTTPS-Bereitschaft mit Browser-/TLS-Aufruf, operativen EMS-Startzustand und
Messdatenqualität. `LICENSE_VALID`, ein Engine-Start, PV-Forecast-Informationen oder
`0` erkannte Ladepunkte beweisen keinen Listener. NVP-`stale`/`split-stale` bleibt
eine eigenständige Schutzdiagnose; ihre konkrete Messwertursache muss separat
geprüft werden und wird nicht mit dem Webstartfehler erklärt.

## Anlagenfunktion und Fehlerfälle

| ID | Zu prüfen | Abnahmekriterium |
| --- | --- | --- |
| EOS-MERGE-H01 | Dashboard/Verlauf/Livewerte und Datenpunktmapping | Einheiten, Vorzeichen, Messalter und Zuordnung wie im dokumentierten Soll; keine gültige Null aus fehlenden Werten. |
| EOS-MERGE-H02 | Laden: Auto, PV und alle vorher genutzten Modi | Richtiger Modus auch nachts/über Zeitwechsel; Start/Stop und Wiederanlauf ohne unbeabsichtigt nötiges Abziehen. |
| EOS-MERGE-H03 | Speicher, statischer/dynamischer NVP, M0/M1 | Grenzen und Prioritäten bleiben wirksam; keine Gegenregelung oder unerwünschte gegenseitige Beladung. |
| EOS-MERGE-H04 | PV-/Null-/Volleinspeisung und Verbraucher | Richtiger Messpunkt, korrekter Energiefluss, unveränderte Grenz-/Rampenlogik. |
| EOS-MERGE-H05 | Geräte offline, Timeouts, veraltete/ungültige Messungen, Wiederverbindung | Je Gerät festgelegter Fallback, erkennbare Diagnose, keine Wiederholung überholter Befehle. |
| EOS-MERGE-H06 | Wetter-/Tarifausfall, fehlende Zeitreihe, Uhrzeitsprung | Lokale Schutzlogik bleibt wirksam; Daten werden nicht als frisch erfunden; kontrollierte Wiederaufnahme. |
| EOS-MERGE-H07 | Parallel offene Oberflächen, Verwaltung, Logs/Downloads und Regelung | CPU/RAM/Event-Loop und Befehlslatenzen messen; 50-/100-ms-Ziele samt Überschreitungen erfassen. |
| EOS-MERGE-H08 | Adapter-/Controllerneustart, Strom-/Datenträgerfehler im geeigneten Testaufbau | Kein gefährlicher Startimpuls; nachgewiesene Geräteausfallreaktion, konsistente Konfiguration. |
| EOS-MERGE-H09 | Betrieb mit regulärem Dienstkonto | Keine Rootabhängigkeit; benötigte Datei-/Port-/Geräterechte reichen aus. |

Keine harten Echtzeitzusagen allein aus Mittelwerten ableiten. Messdauer, Häufigkeit,
Perzentile/Maximum, Lastprofil, Geräteantworten und Messpunkt der Zeitkette festhalten.
Die gemeinsame Prozessarchitektur ist dabei besonders zu berücksichtigen.

### Ladestart und Wiederverbindung am 17.12.2026

Arbeitsstand auf Basis von 9.0.55. Im Test verdrängte eine verspätete Leerlaufmeldung einen neueren Messwert von 4.135 W. Der gemeinsame Ladepunktpfad prüft nun die Zeitfolge auch beim Nachlesen. Bei einer neuen Zählerzuordnung verwirft er den alten Wert. Der bestehende Abgleich liest zusätzlich sechs Statuswerte pro integrierter Station nach. Die OCPP-Laufzeit ordnet Messwert- und Frischemeldungen pro Station und zieht bei aktiver Abfrage die Messanforderung zum Ladestart vor. Die Anzeige aktualisiert Ladepunktwarnung und Systemstatus gemeinsam. Fehlende Messungen bleiben erkennbar. Ein Sollwert ersetzt keine Messung.

Bei OCPP-Stellbefehlen konnte die interne Wartezeit von fünf Sekunden vor der Gerätefrist ablaufen. EOS berücksichtigt jetzt die konfigurierte Frist plus eine Sekunde für die Prozesskommunikation und protokolliert einen bereinigten Fehlercode. Der bisherige Eintrag `EOS_MODULE_EVENT_FAILED: ocpp` lässt die konkrete Ursache offen.

**Lokaler Prüfstand.** 191 gezielte Linux-Tests und 179 OCPP-Modultests bestanden. In der zusätzlichen OCPP-Reihe bestanden 138 Tests, der optionale externe Altadaptervergleich blieb offen. Chrome mit simulierten Daten bestand die Statusprüfung und 30 Energiefluss-Szenarien. Projekt-Typprüfung und Lint liefen durch, Lint meldete fünf Warnungen.

**Anlagentest offen.** Am zugeordneten Ladepunkt Leerlauf, Ladestart, laufende Ladung, Stopp und Wiederverbindung prüfen. Zeitstempel und Wattwert des konfigurierten Messpunkts mit Ladepunktkarte, Energiefluss und Gebäudebilanz vergleichen. Bei `reportedInletPowerW_c1` die Eingangsleistung für Anschluss 1 prüfen. Bei Messausfall müssen Warnung und fehlende Aufteilung erkennbar sein. Nach einer neuen gültigen Messung müssen beide Anzeigen wieder übereinstimmen. Bei erneuter Modulwarnung Uhrzeit und Fehlercode festhalten.

### Wallbox im Leerlauf und Geräteerreichbarkeit

Bei einer ungenutzten OCPP-Station die Anzeige vor, während und nach einem Ladevorgang vergleichen. Sind alle zugeordneten Anschlüsse nachweislich frei und ist die Station erreichbar, gehört die Ladeleistung mit **0,0 kW** in den Energiefluss. Bei 1,4 kW Gesamtverbrauch und ohne weitere separat abgezogene Verbraucher muss dann auch das Gebäude 1,4 kW zeigen. Ein zugeordneter Rohzähler wie `reportedInletPowerW_c1` kann währenddessen seine letzte Messung samt ursprünglichem Zeitstempel behalten.

Im Stationsobjekt zeigt `health.availableIdleSinceMs` den Zeitpunkt der bestätigten Verfügbarkeit aller Anschlüsse. Der Wert `0` bedeutet, dass diese Bestätigung fehlt. Die Option `zeroPowerWhenIdle` muss für die Anzeige einer aus dem Leerlauf abgeleiteten Null aktiviert sein.

Nach Ladebeginn die angezeigte Leistung und den Messzeitpunkt mit der neuen Zählerprobe vergleichen. Fehlt bei Ladeaktivität die aktuelle Leistung, bleibt die Aufteilung offen. Das gilt auch bei fehlender Rückmeldung eines weiteren Ladepunkts. Vorhandene Anlagenmessungen und die übrigen Verbraucher weiterhin separat prüfen.

Erscheint „Geräte offline · Gerät 2“, den zweiten gespeicherten Eintrag unter **Devices → Geräte → Geräteliste** sowie dessen `info.lastError` und `aliases.v1.r.lastSeenMs` zur Störzeit prüfen. Beim Test eines einzelnen Lese-Timeouts bleibt der Fehler in der Gerätediagnose sichtbar. Für die rote Dashboardmeldung sind der Ablauf der Heartbeat-Frist seit der letzten tatsächlichen Rückmeldung oder ein ausdrücklich gemeldeter Verbindungsfehler maßgeblich.

**Prüfvermerk vom 14.12.2026 zum Arbeitsstand auf Basis von 9.0.54.** Der Vergleich mit 9.0.53 reproduzierte in beiden Versionen die fehlende Gebäudeaufteilung, wenn die Wallbox im Leerlauf keine aktuelle Leistung mehr lieferte. Nach der Korrektur bestanden die 171 OCPP-Tests einschließlich lokalem WebSocket mit OCPP 1.6, die 53 gezielten Messwert- und Energieflusstests sowie 30 Chrome-Szenarien in Desktop- und Mobilansicht. Die 417 Geräte- und Dashboardtests bestanden unter Linux. Unter Windows scheiterten zwei Speedwire-Tests beim Belegen eines UDP-Ports auch im unveränderten Stand 9.0.54. Der Abgleich mit der physischen Kundenwallbox und dem zeitweise als offline gemeldeten Gerät steht aus.

Die projektweite Typprüfung und das Linting liefen unter Ubuntu mit Node.js 24.24.0 erfolgreich durch. Das Linting meldete sechs bereits in 9.0.54 vorhandene Warnungen.

## Rückfall und Wiederherstellung

1. Die neue integrierte Regelung kontrolliert stoppen, automatischen Neustart verhindern
   und ausbleibende Stellbefehle bestätigen.
2. Den gesicherten vorherigen Paket-/Konfigurationsstand über den vorgesehenen Recovery-
   Weg wiederherstellen. Vorher Datenmodell- und Sicherheitskompatibilität des Rückfalls prüfen.
3. Genau eine frühere UI-Regelinstanz freigeben; neue und alte Regelung niemals parallel starten.
4. Messwerte, Lizenzerkennung, Rechte, Geräteverbindungen und zuletzt gültige Betriebsarten
   neu abgleichen. Alte ausstehende Befehle nicht ungeprüft wiederholen.
5. Ursache und Ergebnis ohne Geheimnisse dokumentieren. Ein fehlgeschlagener Restore
   verhindert die Freigabe der betreffenden Migration.

## Kompaktes Protokoll

| Feld | Eintrag |
| --- | --- |
| Test-ID / Zeitpunkt | Auszufüllen |
| Paketversion / SHA-256 | Auszufüllen |
| Hardware, OS, Node, Controller und Geräte | Auszufüllen |
| Voraussetzungen / Rolle / Lizenzformat | Ohne Passwörter oder vollständigen Lizenzcode |
| Soll / Ist / Messwerte | Konkrete Beobachtung |
| Ergebnis | Bestanden / fehlgeschlagen / nicht ausgeführt / blockiert / nicht anwendbar |
| Beleg / Befund / nächste Maßnahme | Bereinigter Logpfad und zuständige Person |

Eine erfolgreiche Hausanlagenprüfung gilt nur für den dokumentierten Umfang.
Allgemeine Produktionsfreigabe und CRA-Konformitätsbewertung bleiben eigene
Herstellerentscheidungen auf Grundlage ausreichender Nachweise.

## Fortgeführte Lizenz-Wiederherstellungsabnahme seit 9.0.2

| ID | Ablauf | Soll |
| --- | --- | --- |
| EOS-LIC-P01 | Hersteller-JSON nach Erstlogin importieren; gleiche Datei erneut importieren | Nur autorisierter öffentlicher Schlüssel, gleiche ID/Fingerprint, idempotente Wirkung. |
| EOS-LIC-P02 | Unbekannter/privater Schlüssel, falsche Origin, Benutzerrolle, fehlender CSRF | Sichere Ablehnung ohne Veränderung gültiger Lizenz-/Trustdaten. |
| EOS-LIC-P03 | NWL3 aus Keygen 1.0.4 aktivieren und Gerät neu starten | UUID-/Signaturprüfung bestanden; eine gespeicherte zentrale Freigabe für System und UI. |
| EOS-LIC-P04 | Zielsystem mit tatsächlichen ioBroker-Gruppen-ACLs prüfen | Runtime kompatibel, privater Lizenzordner 0700, Dateien 0600, keine unbeabsichtigten geerbten Rechte. |
| EOS-LIC-P05 | Browser-Reiter, Dateiimport/-export, ungültiger Bestand und erneute Prüfung | Verständliche Fehler oben sichtbar; keine veraltete Freigabe, keine private Tresordatei im Export. |
