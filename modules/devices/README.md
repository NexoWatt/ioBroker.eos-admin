# NexoWatt Devices in EOS 9.0.7

Das Gerätemodul enthält die bestehenden Geräteprofile und Protokolltreiber aus NexoWatt Devices **0.5.176**. Es startet im EOS-Prozess unter der gemeinsamen EOS-Systemlizenz. Es gibt keine zweite Adapterinstanz und keine zusätzliche Lizenzaktivierung. Die vollständige Geräteverwaltung ist unter `/modules/devices/` über die angemeldete EOS-Administration erreichbar.

## Messwertfrische bei openWB über MQTT

Bei den Profilen für Ladepunkt 1 und 2 aktualisiert EOS die Zeit der gemessenen Ladeleistung erst bei einer neuen Leistungsnachricht. Meldungen zu Spannung oder Fehlerstatus lassen den letzten Leistungswert mit seiner ursprünglichen Zeit stehen. Das gilt auch beim erneuten Verbinden. Eine bei der Anmeldung vom Broker wiederholte openWB-Nachricht enthält keinen Messzeitpunkt. Für die Regelung wartet EOS auf die nächste Live-Meldung des Ladepunkts. Ein frisch gemeldeter Wert von 0 W ist gültig. [Regressionstest für beide Ladepunkte](test/deviceAliasFreshness.test.js)

## Modbus-Anmeldung im Geräteprofil

Ein mitgeliefertes Profil kann unter `driverHints.modbus.authentication` ein vom Treiber unterstütztes Anmeldeverfahren auswählen. Für OVUM MIRA heißt es `ovumMiraLoginV1`. Das WPM- und das HSM-Profil beschreiben die jeweilige Modulrolle und die unterstützten Transporte. Der zur Installation gehörende Login-Code liegt unter `device.connection.writePassword`. Der Editor kann ein gespeichertes Geheimnis beim Bearbeiten mit dem vorhandenen Platzhalter erhalten.

Für ein weiteres Gerät zunächst anhand der Herstellerdokumentation prüfen, wie das Gerät die Anmeldung bestätigt, welche Unit sie benötigt und welche Mess- und Stellregister die Firmware unterstützt. Ein anderes Verfahren braucht eine eigene geprüfte Treiberimplementierung. Die Profile in beiden mitgelieferten Katalogen abgleichen und die Anmeldung über den Geräteeditor bis zur Geräteantwort testen. Zu den Prüffällen gehören ein bereits freigegebenes Gerät, ein fehlender oder abgelehnter Code, eine bestätigte Anmeldung und die Wiederverbindung nach einem Update. Eine Freigabe zur Regelung erfordert separat geprüfte Schreibdatenpunkte und Rückmeldungen. [Einrichtung der MIRA](../../docs/start/MIRA_GERAET_UND_LEISTUNG.md)

## KOSTAL PIKO über TCP und RS485

Die PIKO-Profile für einphasige und dreiphasige Wechselrichter sowie PIKO BA lesen die Betriebsdaten. Jede Anfrage übernimmt höchstens eine geprüfte Antwort. Zusätzliche Antworten der vorigen Anfrage oder ein Telegramm mit fehlerhafter Prüfsumme dürfen den folgenden Leistungswert nicht bestätigen. Beim RS485-Zähler für die Einspeisezeit verwendet EOS eine vorzeichenlose 32-Bit-Ganzzahl in Stunden. Der Regressionstest arbeitet bei TCP mit einer lokalen Gegenstelle und bei RS485 mit einem simulierten seriellen Port und dem ausgelieferten Decoder. [KOSTAL-Transporttest](test/kostalTransport.test.js)

## Rückmeldungen von Modbus-Relais und Digitaleingängen

Bei FC1 und FC2 prüft EOS die angeforderte Bitanzahl, den Datentyp und, soweit mitgeliefert, die gepackten Antwortbytes. Eine unvollständige Antwort liefert keinen neuen Schaltzustand. Ein vom Gerät bestätigtes Aus bleibt als `false` erkennbar. Das gilt auch für eine über einen Digitaleingang gemeldete Ladefreigabe. [Regressionstest](test/modbusReadIntegrity.test.js)

## Messqualität bei M-Bus und SMA Speedwire

Bei einer primär adressierten M-Bus-Abfrage nimmt EOS ein Antworttelegramm mit passender Zähleradresse und gültiger Prüfsumme an. Beschädigte oder fremde Antworten lassen den laufenden Leseversuch bis zu seiner Frist weiterwarten. Die im Editor vorgesehenen Primäradressen sind 0 bis 250. Die Testadresse 254 ist für eine Punkt-zu-Punkt-Verbindung mit einem einzelnen Zähler vorgesehen.

Der gemeinsame serielle Bus öffnet das Empfangsfenster beim Senden. Dadurch erfasst er auch Antworten vor Abschluss der seriellen Ausgabe. Zwischen Empfangsblöcken puffert er höchstens ein unvollständiges Telegramm. Nach Abschluss der Abfrage verwirft er weiteren Verkehr bis zur nächsten Anfrage.

Beim Energiewert in Wh verwendet der Treiber für die primären VIF-Codes `0x00` bis `0x07` den Faktor `10^(n−3)`. Bei der Rücklauftemperatur beginnen die vier Auflösungen ab `0x5C` erneut. Frühere Versionen konnten diese Energie- und Rücklaufwerte um den Faktor 1.000 beziehungsweise 10.000 zu groß erfassen. Vor dem Vergleich von Altdaten mit neuen Messwerten den Gerätedisplaywert, den Zeitpunkt des Wechsels und eventuell vorhandene eigene Skalierungen prüfen. Vorhandene Historien behalten ihre gespeicherten Werte. [M-Bus-VIF-Tabelle, Abschnitt 8.4.3](https://m-bus.com/documentation-wired/08-appendix)

Beim SMA-Speedwire-Profil setzt die Nettoleistung gültige Bezugs- und Einspeisewerte im selben Telegramm voraus. Fehlt einer davon, liefern der Nettodatenpunkt und sein Alias `null`. Ein beidseitig gemessener Nullwert bleibt 0 W.

## SunSpec-Geräte erkennen und wiederverbinden

Bei SunSpec-Profilen sucht EOS die Gerätesignatur auf den vorgesehenen Modbus-Adressen und Units. Eine gefundene Signatur bestimmt die physische Basisadresse und die Bytefolge. Antwortet ein Suchkandidat bis zum Modbus-Timeout nicht, setzt EOS die Suche nach Wiederverbindung beim nächsten Kandidaten fort. Nach einer vollständig erfolglosen Suche bleibt die konfigurierte Unit für feste Register erhalten. Fehlt die Signatur beim Hochfahren noch, beginnt EOS beim ersten Bedarf nach 30 Sekunden eine neue Suche.

Für dynamische Datenpunkte liest EOS die Modellkennung und die Anzahl der Register jedes Modells. Nur vollständig im gemeldeten Modell enthaltene Datenpunkte werden darüber gelesen oder beschrieben. Ein bestätigter Endmarker schließt die Suche ab. Liefert ein Gerät vorher einen unvollständigen Header, bleiben bereits erkannte Modelle der laufenden Verbindung nutzbar. Eine weitere Anfrage nach 30 Sekunden prüft die Tabelle erneut. Gleichzeitige Anforderungen teilen sich die Suche.

Nach einem Verbindungsverlust verwirft EOS die erkannten Modelladressen und Skalierungsfaktoren. Die Ersatzverbindung muss die verwendeten Modelle erneut bestätigen. Bereits für die vorherige Verbindung eingereihte Registerzugriffe werden beim Versand geprüft. Für die Abnahme am Gerät einen bekannten Messwert und die Rückmeldung zu einem zulässigen Sollwert auch nach einer Wiederverbindung vergleichen. [Regressionstests für Erkennung und Wiederanlauf](test/sunSpecModelRecovery.test.js)

## Einrichtung und bestehende Anlagen

Beim Start prüft EOS eine vorhandene eindeutige Instanz von Devices 0.5.176 auf demselben Host. Ist der Zielbereich noch nicht konfiguriert, die zentrale Lizenz gültig und jede Vorprüfung erfolgreich, übernimmt EOS die Einstellungen automatisch. Der alte Prozess wird erst nach vollständiger Vorprüfung gestoppt. Sein bestätigter Stillstand wird abgewartet; ein verschlüsseltes Journal schützt den Ablauf gegen Unterbrechungen. Die Originalinstanz bleibt für einen Rückfall erhalten.

Bei dieser automatischen Übernahme bleibt beispielsweise `nexowatt-devices.0.devices.ess1.power` exakt bestehen. Das integrierte Modul verwendet diese IDs weiter; Aliase, History-Einstellungen und vollständige Datenpunktverweise werden weder kopiert noch umgeschrieben. Gerätepasswörter bleiben in der verschlüsselten Konfiguration. Einstellungen und Credentials aus `protectedNative`, die der Controller nicht bereitstellt, dürfen nicht durch leere Werte ersetzt werden: die Übernahme bleibt dann blockiert, die Altadapter laufen weiter.

Der Status steht unter **Bestandsübernahme** (`/migration/`) und im State `eos-admin.N.info.legacyMigration`. Mehrdeutige Instanzen, andere Hosts/Versionen, unbekannte Profile, TLS-Ausnahmen, vorhandene Zielkonfigurationen und erkannte externe `sendTo`-Verweise blockieren den automatischen Wechsel. Dynamische externe RPC-Aufrufer sind zusätzlich zu prüfen. Dieser konservative Ablauf ist keine Garantie für jede beliebige Bestandsanlage; Details und Rückfallgrenzen stehen in `docs/unified/BESTANDSUEBERNAHME_9_0_7.md`.

Der ausdrücklich gewählte **manuelle Konfigurationsimport** im Geräteeditor bleibt eine Alternative für vorbereitete Anlagen: alte Instanz vollständig stoppen, Konfiguration zunächst deaktiviert importieren und die angezeigten neuen Pfade prüfen. Dieser manuelle Import behält das Verhalten aus 9.0.6 und wechselt auf `eos-admin.N.devices.*`; er führt keine automatische Umstellung von EMS-/Skript-/History-Verweisen durch. Nicht zusätzlich importieren, wenn die automatische Übernahme bereits abgeschlossen ist.

Nach dem Bearbeiten eines Geräts zuerst im Gerätefenster speichern und anschließend oben **Speichern und übernehmen** wählen. Die Konfiguration liegt ab 9.0.7 außerhalb des laufenden Adapter-Instanzobjekts, damit das Speichern keinen EOS-Neustart auslöst. Die Oberfläche erhält ausschließlich Passwortplatzhalter; Werte werden anhand stabiler Geräte-IDs erhalten. Bei einer tatsächlich abgelaufenen Sitzung bleibt der Entwurf sichtbar, eine erneute Anmeldung ersetzt keine ungeprüfte automatische Wiederholung eines Schreibauftrags.

## Protokolle und Grenzen

### KEBA KeContact P20/P30 über UDP

EOS verwendet UDP-Port 7090 zum Senden und Empfangen. Mehrere KEBA-Stationen können den lokalen Port gemeinsam nutzen. EOS ordnet Antworten über Stationsadresse und Quellport zu und prüft bei Messwerten die angeforderte Report-ID. Für die Ladefreigabe und den Stromsollwert prüft EOS nach der Empfangsbestätigung zusätzlich den von der Station gemeldeten Wert in Report 2. Die gemessene Fahrzeugleistung kommt aus Report 3. [KEBA-Handbuch P20/P30, S. 5 und 13](https://device.report/m/03e8cfb4e74f7b23d882accc58f60285b40fcdc6f598236010a685571a480097.pdf#page=13) · [KEBA-Herstellerdownloads](https://www.keba.com/en/emobility/service-support/downloads/downloads)

Gegenüber dem Geräteprofil aus dem separaten Adapter 0.5.175 erhalten sieben bestehende Messpunkte korrigierte Faktoren. `power_W` rechnet Milliwatt in Watt um, `currentL1_A` bis `currentL3_A` rechnen Milliampere in Ampere um und `voltageL1_V` bis `voltageL3_V` übernehmen Volt. Aus 10.547.580 mW, 15.180 mA und 233 V werden 10.547,58 W, 15,18 A und 233 V. [KEBA-Handbuch P20/P30, S. 10, Tabelle „report 3“](https://device.report/m/03e8cfb4e74f7b23d882accc58f60285b40fcdc6f598236010a685571a480097.pdf#page=10)

Beim Start verwendet die Runtime das installierte Profil zur gespeicherten Template-ID. Die 18 Datenpunkt-IDs, EMS-Verweise und laufenden History-Aufzeichnungen bleiben erhalten. Ab der ersten neuen Messung gilt die korrigierte Skalierung. Vorher mit dem alten Profil gespeicherte Leistungen können um den Faktor 1.000, Ströme um den Faktor 100 zu hoch und Spannungen um den Faktor 10 zu niedrig sein. Die Korrektur schreibt historische Messreihen nicht um. Bei der Auswertung den Updatezeitpunkt berücksichtigen und eigene bisherige Korrekturfaktoren in nachgelagerten Skripten prüfen. [Test mit vorhandenen Datenpunktobjekten und History-Einstellung](test/kebaUdpTransport.test.js)

Der Prüflauf nutzt lokale UDP-Gegenstellen für Messwerte, Schreibbestätigung, Ablehnung, Sollwertrücklesung, parallele Stationen und Verbindungswechsel. Bei 1-Wire prüft er das DS18B20-Profil mit simulierten Kerneldateien für Temperatur, CRC-Fehler, ungültige Daten und einen vorübergehend fehlenden Sensor. [UDP-Test](test/kebaUdpTransport.test.js) · [1-Wire-Test](test/onewireTemperature.test.js)

### Weitere Protokolle

Der CAN-Empfang verarbeitet die kompakte Ausgabe von `candump -L`. Bei CAN FD steht unmittelbar hinter `##` eine Hexziffer für die Flags. Beispielsweise liefert `123##1AABB` die Nutzdaten `AABB`. Frühere Versionen konnten die Flags als Teil der Nutzdaten anzeigen. Unvollständige Telegramme erneuern den Heartbeat nicht. Bei einem gültigen kurzen Telegramm aktualisiert EOS nur die darin vollständig enthaltenen Messfelder. Der lokale Test speist Telegramme in den Empfänger ein. Für die Abnahme am Gerät die Nutzdaten eines bekannten Telegramms mit `rx.lastData` und dem zugeordneten Messwert vergleichen. [can-utils-Format](https://github.com/linux-can/can-utils/blob/master/cansend.c) · [Regressionstest](test/canbusReceive.test.js)

Enthalten sind Modbus TCP/RTU/ASCII, MQTT, HTTP, Technische Alternative CMI, UDP, Speedwire, M-Bus, 1-Wire, CAN und die vorhandenen Kostal-Schnittstellen. Der Gerätetyp legt die tatsächlich unterstützten Protokolle fest. Serielle Ports benötigen passende Betriebssystemrechte und die vorhandene SerialPort-Laufzeit; CAN benötigt bereits eingerichtete Schnittstellen sowie `candump`/`cansend`. Der Adapter startet weder `sudo` noch eine privilegierte Netzwerkkonfiguration. Frei wählbare CAN-Programme sind gesperrt; 1-Wire verwendet den Kernelpfad `/sys/bus/w1/devices`.

Der Lizenz-/Eigentümerwechsel sperrt neue Ausgaben. Die Prüfung erfolgt zusätzlich bei MQTT-Veröffentlichungen und direkt vor der Ausführung verzögerter serieller Aufträge. HTTP-Anfragen werden beim Stoppen abgebrochen. Bereits auf dem Transport versandte Befehle lassen sich nicht zurückrufen. Geräteeigene Watchdogs und die vorhandenen EOS-Sicherheitsregeln bleiben erforderlich. Bei entzogener Freigabe kann auch der optionale letzte MQTT-Sicherheitswert nicht mehr gesendet werden; das Modul schließt trotzdem Timer und Transport. Deshalb müssen die geräteseitigen sicheren Timeout-Werte vor der Inbetriebnahme eingestellt und geprüft sein.

Die zusätzlichen HTTP-Grenzen betragen höchstens 2 MiB Antwort, 256 KiB Anforderung und eine gemeinsame begrenzte Anfragefrist. Automatische Weiterleitungen sind nicht zugelassen. Private Schlüssel gehören nicht in das CA-Feld.

Fehlt auf dem Gerät das Empfangsprogramm `candump`, meldet das CAN-Gerät einen Verbindungsfehler. Der Geräteprozess läuft für die übrigen Geräte weiter. Nach dem Beheben des Startfehlers die Gerätekonfiguration erneut übernehmen und die Uhrzeit des letzten empfangenen Telegramms prüfen.

## Stabilität und Prüfung

Das Modul lädt seinen Katalog einmal bei Bedarf und erzeugt Laufzeitinstanzen nur für konfigurierte aktive Geräte. Der Devices-Prozess lädt ein Treibermodul bei der ersten Verwendung des jeweiligen Protokolls. Weitere Starts verwenden das geladene Treibermodul und erzeugen pro Gerät eine eigene Treiberinstanz. Es verwendet keine pauschale Subscription auf alle ioBroker-Zustände. Ein erkannter Fehler beim Starten räumt auch bereits angelegte Teillaufzeiten auf. Die Quellfunktion zur globalen Änderung fremder Adapter-`adminUI`-Objekte wurde nicht übernommen.

Die Integration behebt außerdem ein Warteschlangenproblem: Nach einer unterbrochenen seriellen Verbindung durfte ein bereits laufender Auftrag nicht erneut einen Verbindungsauftrag hinter sich selbst einreihen. Verbindungsaufbau erfolgt jetzt vor dem Auftragsblock; unmittelbar vor der Ausgabe werden Verbindung und Freigabe erneut geprüft.

### Alfen ACE nach Neustart oder Verbindungsabbruch

Bei den integrierten Socket- und SCN-Profilen liest EOS die bestätigten Bedienwerte für Strom und Ladefreigabe unter den bisherigen und den v1-Alias-IDs. Der Zeitstempel bestimmt die Reihenfolge. Bei gleichzeitigen widersprüchlichen Werten, ausstehender Bestätigung oder ungültiger Qualität wartet der Watchdog auf einen bestätigten Auftrag. Der frühere Registerspeicher kann eine Ladepause nicht eigenständig aufheben.

Eine frische abweichende Gerätegrenze sperrt die automatische Wiederholung auch direkt nach einem Neustart. Waren 16 A gespeichert und meldet die Station jetzt 8 A als angewandte Grenze, bleibt ihr Stromprofil bis zum nächsten regulären Auftrag unberührt. Ist der bestätigte Bedienwert älter als 60 Sekunden, übernimmt der Watchdog ihn erst bei passender Rückmeldung aus der aktuellen Verbindung. Am Socket prüft EOS den vom Gerät angewandten Maximalstrom und die Bestätigung der Sollwertübernahme. Bei SCN müssen die Steuerfreigabe und die Ist-Grenzen aller drei Phasen dazu passen. Die gespeicherte Einstellung bleibt auch während dieser Prüfung erhalten.

Automatisierte Prüfungen:

```sh
node --test modules/devices/test/*.test.js
npx tsc -p modules/devices/tsconfig.hosted.json
# Zusätzlich auf einem Rechner mit verfügbarem Chromium:
node --test modules/devices/checks/hostedEditor.check.js
```

Enthalten sind übernommene Profil-/Protokollregressionen (u. a. Sungrow, VARTA, DEYE, TESVOLT, Aliase), tatsächlicher lokaler MQTT-Transport mit Testbroker sowie neue Tests für Hosting, Lizenzentzug, Namespace-Zuordnung, Aufräumen und gemeinsam verwendete serielle Warteschlangen. Die vorbereitete browserbasierte Geräteeditor-Prüfung nutzt einen lokalen Testserver. Sie konnte in der Entwicklungsumgebung nicht ausgeführt werden, weil Chromium beim Anlegen seines lokalen IPC-Sockets vom Betriebssystem mit EPERM beendet wird; die visuelle Browserabnahme bleibt offen. Diese Tests sind keine Abnahme an realen Geräten und keine Messung des RAM-Verbrauchs einer Kundenanlage.

`provenance.json` dokumentiert das Quellarchiv und dessen SHA-256-Prüfsumme. `UPSTREAM-LICENSE` enthält die bestehende proprietäre Lizenz. Die Entwicklung richtet sich nach den EOS-Vorgaben; dieses Dokument ist keine CRA-Konformitätserklärung.
