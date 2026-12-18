# Integriertes OCPP-Modul 0.4.4

Dieses Modul ist seit NexoWatt EOS 9.0.24 Teil der gemeinsamen Installation. Es enthält den gelieferten und geprüften OCPP-Kern 0.4.3 unter MIT-Lizenz sowie eine neue typisierte Prozessgrenze. Eine zweite Installation von `iobroker.ocpp21` ist für neue Anlagen nicht erforderlich. Herkunft, Originalprüfsummen und Änderungen stehen in `provenance.json`.

## Online-Status nach Wiederverbindung

Beim Stoppen des integrierten OCPP-Moduls entzieht EOS dem bisherigen Prozess die Schreibberechtigung. Der Server beendet seine Verbindungen ohne weitere Stationsmeldungen oder Stellbefehle. Die neue Laufzeit setzt beim Start den gespeicherten Online-Status und die Bestätigung des Ladeprofils zurück, bevor sie Verbindungen annimmt. Trennt sich die Wallbox bei laufendem Modul, meldet EOS sie weiterhin als offline und erklärt die bisherige Limitbestätigung für ungültig.

Die [lokalen WebSocket-Tests](test/hosted.test.cjs) unterscheiden das Stoppen mit verbundenen Stationen, einen echten Verbindungsabbruch und den Neustart mit gespeichertem Profil. Vor Ort bei einer beaufsichtigten Wiederverbindung die neue `info.sessionId`, `health.online` und `control.chargeLimitStatus` gemeinsam prüfen. Die Bestätigung muss zur neuen Sitzung gehören.

Meldet ein Anschluss den Ladestart und fehlt die aktuelle Wirkleistung, zieht EOS bei aktiver Messwertabfrage die nächste `MeterValues`-Anfrage vor. Der reguläre Verbindungscheck läuft standardmäßig alle fünf Sekunden. Eine gültige Leistung oder eine Ladepause beendet den Bedarf für die vorgezogene Anfrage. Laufende Stellbefehle und Konfigurationsaufträge haben Vorrang. Abstände zwischen Anfragen, Sperrzeiten nach Fehlern und die Registrierung der Station gelten weiterhin. Die Wallbox bestimmt, wann sie tatsächlich Messwerte sendet.

Der Verbindungscheck und eingehende Messungen aktualisieren den Messstatus in einer gemeinsamen Reihenfolge pro Sitzung. Ein zeitgleich begonnener Check konnte zuvor die erste Leistungsmessung wieder als veraltet einstufen oder den vorherigen Leerlauf melden. Nach einem unterbrochenen Schreibvorgang darf der Check den fehlenden Wert erst nach erfolgreicher Veröffentlichung als aktuell melden.

Bei OCPP 1.6 zählt auch eine Meldung mit ausschließlich gültiger Eingangswirkleistung als neuer Messverkehr für die Wiederverbindung. `health.meterFresh` bezieht sich auf den Messverkehr. Für die ausgewählte Wirkleistung zählt `health.powerFresh`. Vor Ort nach einem Wiederverbinden bei Ladestart `health.refreshStatus`, die Gerätezeit des zugeordneten Zählers und den Energiefluss gemeinsam prüfen. Die lokalen Tests verwenden simulierte Stationen und einen WebSocket auf dem Testrechner. [Tests für Ladestart und Verbindungswechsel](test/telemetry-refresh-reconnect.test.js)

Nach einer Wiederverbindung erkennt EOS eine Station auch dann als online, wenn zuerst eine Transaktionsnachricht eintrifft. Bei OCPP 1.6 genügt ein gültiger Start oder Stopp des Ladevorgangs. Bei OCPP 2.0.1 und 2.1 genügt ein aktuelles `TransactionEvent`. Als offline markierte Nachlieferungen bestätigen die Sitzung nicht. Fehlt bei der wiederaufgenommenen Transaktion die Zuordnung zum Anschluss, erhält die Station den Online-Status. Die Ladeleistung bleibt bis zu einer zuordenbaren Messung unbekannt.

Bei OCPP 1.6 kann die Wallbox nach einer Netzunterbrechung ohne erneute `BootNotification` weiterarbeiten. Für automatische `MeterValues`-Nachfragen prüft EOS die frühere Registrierung derselben Stationskennung und Protokollversion sowie eine gültige neue Messmeldung auf der aktuellen Verbindung. `health.refreshStatus` zeigt den Stand dieser Nachfrage. `awaiting-boot` bedeutet, dass die Registrierung noch offen ist, `awaiting-meter` wartet auf die erste gültige Messmeldung. `disabled` kennzeichnet die ausgeschaltete Nachfrage, `suppressed` die Schutzpause nach einem Verbindungsabbruch und `requested` eine angenommene Anfrage. Ob die Wallbox dabei aktuelle Wirkleistung liefert, zeigen `health.powerFresh` und `measurements.powerW`. Eine automatische Abfrage der Stationskonfiguration setzt weiterhin eine aktuelle Bootmeldung voraus.

Nimmt eine OCPP-1.6-Station die Messwertabfrage für einen Anschluss an und liefert weiterhin keine neue Wirkleistung, fragt EOS beim nächsten fälligen Abruf einmal die gesamte Station ab. Diese Form von `TriggerMessage` ohne Anschlussnummer verwendet auch der separate Community-Adapter. Lehnt die Station eine Anschlussabfrage ab, wartet EOS vor dem Wechsel die regulären zehn Minuten. Trifft eine neue Wirkleistung ein, bevorzugt EOS für die nächste Abfrage auf derselben Verbindung die zuletzt erfolgreiche Form. Bei mehreren Anschlüssen genügt eine stationsweite Anfrage pro Zyklus.

Einige Stationen weisen die Anschlussnummer mit einem OCPP-Payloadfehler wie `PropertyConstraintViolation` zurück. EOS versucht nach der zehnminütigen Wartezeit die stationsweite Messwertabfrage. Bei einem Netzwerk-Timeout bleibt die bisherige Abfrageform erhalten. Eine neue Ladeleistung erscheint, sobald die Station einen zuordenbaren Leistungswert liefert.

Unter „OCPP-Ladestationen“ zeigt die Stationskarte für OCPP 1.6 die zuletzt auf der Verbindung empfangene gültige Eingangsmessung mit Leistung, Anschluss und Gerätezeit an. Unter „Wichtige Datenpunkte“ steht der zugehörige Pfad. Für die Zuteilung zum geladenen Fahrzeug ist der Messort relevant. Bei mehreren Ladepunkten kann ein gemeinsamer Eingangszähler weitere Verbraucher enthalten.

## Gesamtleistung aus Phasenwerten

Für OCPP 2.0.1 und 2.1 berücksichtigt EOS die vom Ladepunkt im laufenden Vorgang gemeldete Phasenzahl (`TransactionEvent.numberOfPhasesUsed`). Bei bestätigter Dreiphasigkeit braucht der abgeleitete Gesamtwert alle drei Phasen vom selben Messzeitpunkt. Ein einzelner späterer Phasenwert aktualisiert seine eigene Messung. Der bisherige vollständige Gesamtwert behält seine Messzeit und läuft mit dem Telemetriezeitfenster ab. Eine explizite Gesamtmessung der Station und die Messung eines bestätigt einphasigen Ladevorgangs werden weiterhin verarbeitet.

Bei OCPP 1.6 und bei OCPP 2.x ohne aktuelle Phasenrückmeldung bilden entweder der direkt gemeldete Gesamtwert oder die drei gemessenen Außenleiter zusammen die Gesamtleistung. Getrennte Nachrichten dürfen die Phasen vervollständigen, wenn Gerätezeit, Anschluss und Messort übereinstimmen. Fehlt bei unbekannter Phasenzahl ein Außenleiter, bleibt dessen Beitrag offen. Spannung, angebotene Leistung und Scheinleistung dienen jeweils als eigene Messgrößen. Für den Vergleich vor Ort die direkt gemeldete Wirkleistung oder einen separaten Ladezähler verwenden.

## Fehlende Leistung bei einer OCPP-1.6-Station prüfen

Unter „OCPP-Ladestationen“ in der Stationskarte „Wichtige Datenpunkte“ öffnen. Der dort angezeigte Pfad zu `measurements.powerW` führt zum verwendeten Stationskanal. Während das Fahrzeug lädt, dort zwei Ablesungen im Abstand eines Messintervalls vergleichen.

| Beobachtung | Weiterführende Prüfung |
| --- | --- |
| `health.lastSeen` läuft weiter, `health.lastMeterValue` bleibt stehen | EOS erkennt Stationsaktivität. Zeitpunkt der letzten verarbeiteten Messung mit `measurements.lastUpdate` (Gerätezeit) vergleichen. |
| `health.lastMeterValue` läuft weiter, `health.powerFresh` bleibt `false` | `health.lastPowerValue`, `health.powerSource`, `info.connectorCount` und die einzelnen Phasenwerte prüfen. EOS kann andere Messgrößen bereits empfangen, während eine aktuelle Stationsleistung fehlt. |
| Die Messgrößen einer OCPP-1.6-Station sind unklar | `health.meterSampleProfile` zeigt die Messgrößen zum jüngsten Gerätezeitpunkt eines eingegangenen `MeterValues`, einschließlich gemeldeter Einheit, Phase und Messort. Eine fehlende Dimension erscheint als `null`, eine unbekannte als `other`. |
| `health.powerFresh` ist `true` und `measurements.powerW` zeigt die erwartete Leistung, im Dashboard fehlt sie | Im EMS-Ladepunkt den Datenpunkt für die tatsächliche Ladeleistung mit dem vollständigen Stationspfad vergleichen. |
| `measurements.powerW` zeigt 0 W | Bei `health.safeZeroApplied = true` leitet EOS die Null aus dem gemeldeten Ruhestatus ab. Bei `health.powerFresh = true` liegt ein aktueller Leistungswert vor. Sind beide Merkmale falsch, fehlt eine aktuelle Leistungsbestätigung. |

Das Messprofil erkennt auch Temperatur, Netzfrequenz, Fahrzeug-SoC und Drehzahl. In `measurements.temperatureC` steht die Temperatur in °C. Meldet eine Station beispielsweise 68 °F, zeigt dieser Datenpunkt 20 °C. Das Messprofil lässt die von der Station gemeldete Einheit erkennen.

EOS übernimmt Messwerte mit passender physikalischer Einheit. Beispielsweise bleiben die zuletzt gemessenen 50 Hz erhalten, wenn die nächste Frequenzmeldung eine Leistungseinheit enthält. Der Leistungsfaktor ist dimensionslos. Eine ausdrückliche Angabe von 90 Prozent ergibt 0,9. Bei einem Update korrigiert EOS eine frühere Einheitenbeschriftung an eigenen Messobjekten mit der ersten erfolgreich gespeicherten aktuellen Messung. Vorhandene Historieneinträge behalten ihre ursprünglichen Zahlenwerte und Zeitstempel.

In der Objektliste enthält die Spalte „Wert“ von `measurements.lastUpdate` die Gerätezeit der letzten verarbeiteten Messmeldung. Die Spalte „Zeitstempel“ kann sich beim erneuten Schreiben des Status ändern. Eine Meldung kann beispielsweise Intervallenergie in Wh und drei Phasenspannungen enthalten. Die aktuelle Wirkleistung in W braucht eine eigene Messung.

In EOS Admin 9.0.49 kann die EMS-Übersicht bei fehlender Leistung „Ist 0 W“ anzeigen. Zur Diagnose auf dieser Version die Datenpunkte des Ladepunkts verwenden. „Soll“ und „reserviert“ geben die Vorgabe und das dafür eingeplante Leistungsbudget an.

Fehlt die Liste der konfigurierten Messgrößen, nach dem regulären Ladeende bei verbundener Wallbox im Stationskanal einmal den Button `configuration.refresh` auslösen. Bei OCPP 1.6 liest EOS mit `GetConfiguration` die Stationskonfiguration. Sobald `configuration.status` auf `ready` steht, geben `configuration.MeterValuesSampledData` und `configuration.MeterValueSampleInterval` die von der Station gemeldete Auswahl und das Intervall in Sekunden an. Für periodische direkte Wirkleistungsmessungen auf `Power.Active.Import` und ein positives Intervall achten. Bei ausschließlicher Verwendung uhrzeitsynchroner Messungen sind `MeterValuesAlignedData` und `ClockAlignedDataInterval` relevant.

### Fünf Sekunden Messtakt während des Ladens einrichten

Nach dem regulären Ladeende die verbundene Wallbox unter **OCPP-Ladestationen** öffnen. **5-Sekunden-Messung in Datenpunkten einrichten** führt zum Auftrag `configuration.configureFiveSecondMetering` der ausgewählten Station. Den Auftrag dort einmal auslösen. EOS liest die periodischen Messgrößen und das Intervall, ergänzt bei Bedarf `Power.Active.Import` und stellt ein Intervall von höchstens fünf Sekunden ein. Bereits konfigurierte Messgrößen und ein schnelleres aktives Intervall bleiben erhalten.

Bei `configuration.status = metering-verified` hat die Station beide Einstellungen beim Zurücklesen bestätigt. Bei `busy-charging` das reguläre Ladeende abwarten. Bei `reboot-required` verlangt die Station einen Neustart. Diesen für ein Wartungsfenster einplanen und die Einstellung anschließend erneut prüfen. Weitere Hinweise zu abgelehnten oder nicht unterstützten Einstellungen stehen in `configuration.error`.

In Version **9.0.52** stehen die einzelnen Einstellungen bereits nach `configuration.refresh` zur Verfügung. In `configuration.MeterValuesSampledData` muss `Power.Active.Import` enthalten sein. Beim Ergänzen die vorhandene Liste beibehalten, bei leerer Liste den OCPP-Standard `Energy.Active.Import.Register` mitführen. Ein ausgeschaltetes oder größeres `configuration.MeterValueSampleInterval` auf `5` Sekunden setzen und die Werte anschließend mit `configuration.refresh` zurücklesen.

Beim nächsten Ladevorgang am zugeordneten Datenpunkt, etwa `measurements.reportedInletPowerW_c1`, die Spalte **Zeitstempel** beobachten. Auch mehrere Messungen mit konstanten 10,6 kW sollen fortlaufende Gerätezeiten haben. **Letzte Änderung** kann bei gleicher Leistung gleich bleiben. Der Messtakt der Station und die Aktualisierung der Browseransicht sind unabhängig. Bei ausbleibenden Messungen altert die letzte echte Probe. Die Stationskonfiguration allein bestätigt den tatsächlichen Sendetakt noch nicht. [OCA-Prüffall für periodische OCPP-1.6-Messungen](https://openchargealliance.org/wp-content/uploads/2026/03/CompliancyTestTool-TestCaseDocument.pdf#page=36)

### Separater Leistungszähler für dieselbe Wallbox

Im EMS kann dem Ladepunkt ein eigener Leistungszähler in W zugeordnet werden. Das kann bei einer Wallbox mit einem einzigen Ladepunkt auch `measurements.reportedInletPowerW_c1` sein, wenn dieser Zähler ausschließlich die Wallbox versorgt und ihr gesamter Netzanschluss als Verbraucher bilanziert werden soll. Bei einer gemeinsamen Einspeisung für mehrere Ladepunkte gehört der gemessene Gesamtbezug nur einmal in die Gebäudebilanz. Die Eingangsleistung umfasst gegebenenfalls den Eigenverbrauch der Station.

Für einen separat zugeordneten Zähler prüft das Lademanagement dessen bestätigten Messzeitpunkt und Datenqualität. Ein frischer Wert von 0 W ist gültig. Eine offene Ladetransaktion verlängert die Gültigkeit einer abgelaufenen Messung dieses Zählers nicht. Der Status `health.dataFresh` der Station beschreibt ihre eigene Leistungsrückmeldung. Ein ausdrücklich zugeordnetes separates Gültigkeitssignal des Zählers wird berücksichtigt.

Der Energiefluss übernimmt neue Proben auch bei gleichbleibender Leistung. Eine verspätete ioBroker-Rückmeldung zur alten Ladepunktsumme konnte eine bereits aktuelle Summe verdrängen. EOS prüft die Rückmeldung jetzt gegen die aus den Ladepunkten berechnete Summe samt Messzeit. Bei 13,2 kW Gesamtverbrauch und 10,6 kW gemessener Ladeleistung entfallen so 2,6 kW auf das übrige Gebäude, sofern keine weiteren separat bilanzierten Verbraucher aktiv sind. Läuft das Messzeitfenster tatsächlich ab, erscheinen die davon abhängigen Leistungen als `--`. Die Ladepunktkarte berücksichtigt ebenfalls die Altersgrenze der Anzeige. Ein aktuell gemeldeter Ladezustand bleibt separat sichtbar. [Regression für Messzeit und Ladepunktsumme](../../test/eos-derived-flow-integrity.test.cjs)

Der lokale OCPP-1.6-Test richtet über WebSocket eine simulierte Station von 60 auf 5 Sekunden ein. Er verfolgt drei Messungen mit identischen 10.547,58 W und fortlaufenden Gerätezeiten bis zum Datenpunkt. Eine verspätete Probe, ein Duplikat und eine neue reine Spannungsmessung lassen dessen letzten gültigen Zeitstempel bestehen. Der Feldnachweis für das Sendeverhalten einer konkreten Wallbox erfolgt beim Laden. [WebSocket-Integrationstest](test/hosted.test.cjs)

### Vergleich mit den eigenständigen Adaptern

Ein lokaler Vergleich hat dieselben OCPP-1.6-Messnachrichten durch die Messwertverarbeitung der Originaladapter geschickt. Die Tabelle zeigt das Ergebnis für Anschluss 1 bei einem einzelnen Ladepunkt. Beim Community-Adapter ist das Zielobjekt unter `<Station>.1.meterValues` angegeben. Bei NexoWatt ist die Spalte die zusammengefasste Leistung `measurements.powerW`. Alle Wattwerte in der Tabelle wurden als W gesendet.

| Synthetische Messung während des Ladens | ioBroker OCPP 1.1.0 | NexoWatt OCPP21 0.4.0 | NexoWatt OCPP21 0.4.2 | EOS Admin 9.0.49 |
| --- | --- | ---: | ---: | ---: |
| Gesamtwirkleistung am Ausgang (`Outlet`), 11.000 W | `Power_Active_Import`, 11.000 W | 11.000 W | 11.000 W | 11.000 W |
| Gesamtwirkleistung am Eingang (`Inlet`), 11.000 W | `Power_Active_Import`, 11.000 W | 11.000 W | fehlt | fehlt |
| Gesamtwirkleistung am Gehäuse (`Body`), 11.000 W | `Power_Active_Import`, 11.000 W | 11.000 W | fehlt | 11.000 W |
| Ausschließlich Intervallenergie und Phasenspannungen | Energie und Spannungen | fehlt | fehlt | fehlt |

Beim Community-Adapter bleibt der Messort in den Objektdetails unter `native.location` erhalten. Unter derselben Leistungs-ID können je nach Meldung unterschiedliche Messorte oder Einheiten stehen. Eine Phasenmessung besitzt dort einen eigenen Namen, etwa `Power_Active_Import_L1`. Wer von diesem Adapter wechselt, kann daher auch bei gestoppter Altinstanz im früheren Leistungsobjekt die letzte bekannte Messgröße, Einheit, Phase und den Messort prüfen. Der Objektinhalt ist eine historische Momentaufnahme. Die verglichenen Installationspakete belegen keine konkrete Gerätemeldung einer Kundenanlage. [Community-Adapter 1.1.0](https://www.npmjs.com/package/iobroker.ocpp/v/1.1.0)

## Messort der Wirkleistung

EOS verarbeitet die tatsächlich gemeldete Importwirkleistung (`Power.Active.Import`) auch vom Zähler im Gehäuse der Wallbox (`Body`). Für denselben Zeitpunkt hat eine vollständige Messung am Ausgang (`Outlet`, bei fehlender Angabe der Standardwert) Vorrang, danach folgen Kabel, Fahrzeug, Gehäuse und Eingang. Bei mehreren Werten desselben Zählers hat seine direkte Gesamtmessung Vorrang vor der Phasensumme. Ein bestätigter Messwert von 0 W bleibt gültig.

Bei OCPP 1.6 kennzeichnet Anschluss 0 die Stationsmessung, bei OCPP 2.x EVSE 0. Bei einem einzelnen Ladebereich kann EOS dessen Gehäusemessung zuordnen. Mehrere unabhängige Ladebereiche können denselben Gehäuse- oder Eingangszähler verwenden. Für ihre Stationssumme benötigt EOS daher einen ausdrücklich an die Gesamtstation adressierten Zähler oder vollständige Anschlussmessungen. Bei OCPP 1.6 mit genau einem bekannten Anschluss liefert auch dessen eindeutige Gesamtmessung `Power.Active.Import` am `Inlet` den gemeinsamen Wert `measurements.powerW`. Die Bezeichnung `Power_Active_Import` des eigenständigen Adapters steht für dieselbe Messgröße. Die Eingangsleistung kann den Eigenverbrauch der Station enthalten. `health.powerSource` zeigt dafür `single-inlet` an. Eine weitere Buchse oder ein Inventarkonflikt hebt diese Zuordnung auf. Bei einer direkten Stations- oder Ausgangsmessung im selben Fünf-Sekunden-Zyklus hat diese Vorrang. EOS addiert die beiden Messorte nie.

Bei gemeldetem Laden überwacht EOS mit aktiver Messwertabfrage einmal pro Sekunde das Alter der echten Leistung. Nach vier bis fünf Sekunden ohne frische Wirkleistung kann EOS über `TriggerMessage` eine neue `MeterValues`-Meldung anfordern. Bei zwei angenommenen Abfragen ohne neue Wirkleistung wechselt EOS zum normalen Rhythmus. Eine Ablehnung oder eine gestörte Verbindung unterliegt den bisherigen Sperrzeiten. Laufende Ladebefehle und Konfigurationsvorgänge haben Vorrang. Abgeschlossene Stellbefehle starten die Wartezeit nicht neu. Zwischen zwei vorgezogenen Messanfragen liegen mindestens vier Sekunden. EOS ändert keine Geräteeinstellungen automatisch. Der tatsächliche Sendetakt hängt von der Station ab. `reportedInletPowerW_c1` speichert nur den letzten echten Eingangsbericht mit Gerätezeit. Ein anderer Messort, ein Heartbeat und ein Sollwert erneuern ihn nicht.

Enthält eine Messnachricht für einen Anschluss einer Mehrplatzstation sowohl dessen Ausgangsleistung als auch einen späteren Gehäusewert, behält EOS die verwendbare Ausgangsleistung mit ihrer ursprünglichen Gerätezeit. Im Regressionstest meldet Anschluss 1 am Ausgang 11.000 W und anschließend am Gehäuse 13.000 W. Anschluss 2 bestätigt Leerlauf. Die Stationssumme beträgt 11.000 W. Ein ausdrücklich an die Gesamtstation adressierter Zähler bleibt als Quelle verwendbar. [Regressionstest](test/meterLocations.test.js)

Bestätigt ein Ladebereich den Leerlauf mit Gerätezeitstempel, verwirft EOS nachgelieferte ältere Strom- und Leistungsproben dieses Ladebereichs. Zählerstände können weiter eintreffen. Die zusätzliche Zeitgrenze für den Stationszähler entsteht erst, wenn alle bekannten Ladebereiche den Leerlauf bestätigt haben. Ein neu erkannter Ladebereich hebt diese Annahme für die Gesamtstation auf. Messungen mit identischem Zeitstempel bleiben für Geräte mit Sekundengenauigkeit zulässig. Der Zeitvergleich gilt für die aktuelle Verbindung.

## Fahrzeugwechsel und nachgelieferte Messungen

Wenn ein Fahrzeug am selben Anschluss wechselt, prüft EOS die Transaktionskennung vor der Übernahme der Live-Daten. Liefert eine OCPP-1.6-Wallbox den Start eines älteren Ladevorgangs nach, verwendet EOS die Gerätezeit zur Zuordnung. Der jüngere Vorgang behält seine Leistungsmessung. Aus Start- und Endzähler der nachgelieferten Transaktion kann EOS deren Verbrauch berechnen. Bei OCPP 2.0.1 und 2.1 berücksichtigt die Prüfung auch die Sequenznummer. Ein zum früheren Fahrzeug gehörender Ladezustand, eine alte Phasenzahl oder die Nulllast in dessen Schlussmeldung können dadurch den laufenden Vorgang nicht überschreiben. Bei OCPP 1.6 bleiben eigenständige Zählermeldungen ohne Transaktionskennung als Anschlussmessung nutzbar.

## Stationszustand im LIVE-Dashboard ab EOS 9.0.35

Ein Boot, Heartbeat oder empfangener Status- bzw. Messwert bestätigt die OCPP-Sitzung. Nach einem Verbindungsabbruch oder nach Ablauf des vorhandenen OCPP-Aktivitätsfensters meldet der Worker eine bestätigte Station als offline. Beim Wiederverbinden wartet er auf die erste Stationsmeldung. Eine betriebsbereite Station ohne Fahrzeug gilt als online.

Im Dashboard erscheinen fortlaufende Namen wie „Ladestation 1“. Ihre Reihenfolge richtet sich nach der Anmeldung im aktuellen Prozess. Die Anzahl ausgefallener Stationen umfasst auch Fälle über die ersten zwölf Namen hinaus. Für interne Benachrichtigungen liefert der Worker bis zu 256 pseudonyme Stationsschlüssel. Die OCPP-Zulassungsliste erlaubt Anmeldungen. Ein Eintrag allein macht eine Station noch nicht zu einem erwarteten Gerät. EOS merkt sich nach bestätigtem Boot, Heartbeat, Status oder Messwert einen pseudonymen Schlüssel im Stationskanal. Beim Neustart lädt es diese Nachweise aus dem verwendeten ioBroker-Namensraum. Bei älteren Ständen zählen ein durch Boot gesetztes Heartbeat-Intervall oder gespeicherte Boot-, Heartbeat- und Messwertzeiten zusammen mit der bestätigten Stationsidentität. Eine Socket-Anmeldung oder ein Eintrag in der Zulassungsliste genügt dafür nicht.

Vorher bestätigte Stationen erscheinen bis zur Wiederanmeldung als unbekannt. Liegt vor dem Neustart ein bestätigter Verbindungsabbruch vor, bleibt die Station offline. Nach Ablauf des regulären OCPP-Aktivitätsfensters gilt auch eine weiterhin ausbleibende Anmeldung als Ausfall. Mit den Standardwerten beträgt das Fenster 750 Sekunden. Erst eine neue OCPP-Aktivität bestätigt die Rückkehr. Beim Start werden höchstens 1.024 Stationswurzeln ausgewertet. Fehlende oder unvollständige historische Auskunft ergibt einen unbekannten Status. Die Datenbankabfrage läuft unabhängig vom Serverstart. Die laufende Dashboard-Abfrage liest ausschließlich aus dem Arbeitsspeicher.

## Laufzeit und Zuständigkeit

Der generische EOS-Modulhost startet OCPP in einem eigenen Node-Prozess. Die bestehende Stations-, Messwert-, Konfigurations- und Protokollimplementierung läuft tatsächlich in diesem Prozess. Sie instanziiert keinen zweiten ioBroker-Adapter und keinen zusätzlichen Controller. IO-Aufrufe gehen über die beschränkte, generationengebundene Host-Schnittstelle.

Der OCPP-Prozess ist unabhängig vom UI-/EMS-Prozess. Ein UI-/EMS-Neustart beendet weder den OCPP-Listener noch EEBUS oder Devices. Ein Widerruf der OCPP-Modulberechtigung hingegen sperrt alte Operationen und schließt dessen Listener. Der Host kann danach eine neue Prozessgeneration starten; eine widerrufene Instanz nimmt alte Aufträge auch nach einer erneuten Freigabe nicht wieder auf.

Neue Anlagen verwenden `eos-admin.N.ocpp`. Die geprüfte Übergabe einer vorhandenen Instanz 0.4.2 oder 0.4.3 kann deren Wurzel `ocpp21.N` erhalten. Die zentrale Übergabe muss den bisherigen Prozess vor Übernahme stoppen und die alleinige Zuständigkeit sichern. Stations-IDs und vorhandene Konfigurationen bleiben dann unter derselben Wurzel. Der Import selbst konvertiert keine Identitäten und liest keine externen Schlüsseldateien.

`info.eosHostedRuntime=true` kennzeichnet die integrierte Laufzeit. `info.runtimeAlive` stammt vom OCPP-Kindprozess, wird nach erfolgreichem Listenerstart und anschließend alle fünf Sekunden mit bestätigtem Zeitstempel geschrieben. Beim Stop erfolgt bestmöglich `false`. Der Zustand des EOS-Elternprozesses ersetzt diesen Nachweis nicht. Zusätzlich bleiben die ursprünglichen Stationsindikatoren für Verbindung, Aktivität und Messwertfrische erforderlich.

## Konfiguration und Kompatibilität

Der Export `createHostedModule({adapter, config, canOperate, getAuthorityGeneration, onAuthorityLost, dataDir})` liefert `start`, `stop`, `getStatus`, `onStateChange` und `command`. `command` erlaubt nur die Statusabfrage. Native Stationsbefehle laufen über die bestehenden kontrollierten States.

`native-defaults.json` enthält alle gelieferten nativen Standardeinstellungen plus `enabled:false`. Erst eine gültige aktivierte Konfiguration und aktuelle Modulberechtigung öffnen den Listener. Der Port ist eine Ganzzahl von 1024 bis 65535, Standard 9220. OCPP 1.6, 2.0.1 und 2.1 bleiben verfügbar. Native Einheiten, Phasen- und Profilparameter bleiben erhalten. Importierte ältere Einstellungen für Alias-Erzeugung und Objektbereinigung werden weiter berücksichtigt; frische Installationen aktivieren diese nicht.

Unbekannte Einstellungen werden abgewiesen. Insbesondere werden nicht implementierte TLS-, Zertifikat- oder Authentifizierungseinstellungen nicht stillschweigend als Klartextbetrieb importiert. Die gelieferte Implementierung bindet standardmäßig einen normalen WebSocket-Listener an `0.0.0.0`; eine Identitätsliste ist ein Namensfilter, kein kryptografischer Stationsnachweis. Die getrennten EOS-Stationsanzeige-Links sind eine andere Funktion und ändern dieses OCPP-Protokoll nicht.

Die neue Prozessgrenze begrenzt Stationsidentitäten auf 128 Zeichen, 256 verschiedene Identitäten je Laufzeit und 256 gleichzeitig registrierte Clients. Die reservierte Identität `info` ist nicht zulässig. WebSocket-Nachrichten sind auf 1 MiB begrenzt; maximal fünf ungültige RPC-Nachrichten werden zugelassen. Die Konfiguration ist auf 128 Schlüssel und 64 KiB begrenzt. Diese Softwaregrenzen ersetzen keine Anlagenprüfung.

## Regelleistung und EMS-Ausfall

Bei einer OCPP-Nachricht mit unterschiedlich datierten Messwerten übernimmt EOS die jüngste gültige Probe je Messgröße. Ein jüngerer Energiezähler oder SoC-Wert erhält keine neue Leistungszeit. Zeitgleiche Phasenleistungen können zusammengezählt werden. Der ioBroker-Zeitstempel von `measurements.powerW` und der Inhalt von `health.lastPowerValue` bezeichnen bei einer gemessenen Leistung den Gerätezeitpunkt. Bei einer Summe aus mehreren Anschlüssen gilt der älteste beteiligte Messwert. Der Test des erhaltenen Namensraums `ocpp21.N` verwendet dieselben nativen Stationsdatenpunkte wie eine neue integrierte Anlage.

Die vorhandene Stationsregelung ist stationsweit: ein Regelobjekt pro physischer Station. Mehrere Stecker sind keine unabhängigen Regler. Wattvorgaben bleiben Watt; ein echtes Nullprofil wird nicht auf einen Mindeststrom angehoben. Eine Eingangsbestätigung des ioBroker-States bestätigt allein noch keine physische Umsetzung.

Der gespeicherte Mindestladestrom je Phase darf 0 sein. Bei der Ausgabe in Ampere bedeutet 0 die AC-Standardschwelle von 6 A. Ergibt die Umrechnung der Leistungsobergrenze weniger als 6 A, pausiert EOS mit dem Diagnosegrund `below-automatic-ac-minimum-paused`. Ein positiver Eintrag setzt die ausdrücklich konfigurierte Geräteuntergrenze. Er muss zur angeschlossenen Station passen. Eine Leistungsvorgabe von 0 W bleibt eine Pause.

`control.chargeLimitStatus` ist die atomare Rückmeldung mit Schema 1, aktuellem `sessionId`, `requestedW`, `appliedW`, `appliedAtMs`, `updatedAtMs`, `valid`, `reason` und `error`. Nur eine passend zur aktuellen Verbindung erhaltene `Accepted`-Antwort bestätigt das Profil. Andere Konfigurationsantworten erzeugen keine Leistungsbestätigung. Zurückgewiesene, abgelaufene oder veraltete Antworten dürfen keine alte gültige Leistungsrückmeldung wiederherstellen.

Bei einem externen OCPP21-Adapter der Version 0.4.0 muss `control.chargeLimitType` für die EOS-Leistungsregelung auf **W** stehen. Diese Version interpretiert den Zahlenwert in der eingestellten Einheit. Bei **A** bleibt eine positive Wattvorgabe gesperrt. Für die anhand des ioBroker-Instanzobjekts erkannten Versionen 0.4.2 und 0.4.3 sendet EOS auch bei A auf der OCPP-Seite die ursprüngliche Wattvorgabe. Diese Adapter übernehmen die Umrechnung selbst. Bei unbekannter Version erlaubt EOS positive Vorgaben nur mit bestätigtem W. Ein Adapterneustart erfordert einen neuen Versionsnachweis.

Bei Einzelrückmeldungen übernimmt EOS die ausdrücklich gemeldete Einheit des angewendeten Limits. Fehlt dieses Feld beim nativen Altadapter, muss seine konfigurierte Watt-Einheit bereits zur Zeit der Profilantwort gegolten haben. Eine unbestätigte Einheit oder eine Rückmeldung oberhalb der Vorgabe lässt das Profil unbestätigt. Für positive Vorgaben gilt 1 W Rundungstoleranz. Ein Sollwert von 0 W bleibt auch bei unklarer Einheit möglich. Seine Bestätigung erfordert genau 0 W in der Profilantwort. Die gemessene Ladeleistung bleibt separat sichtbar.

Der opt-in EOS-Steuerlease bleibt unabhängig vom EMS-Prozess erhalten:

- `info.eosControlLeaseSupported` zeigt die Fähigkeit an.
- Ein neuer gültiger Schreibauftrag an `control.eosLeaseUntilMs` aktiviert die persistente Verriegelung `control.eosLeaseArmed`. Eine Frist muss in der Zukunft und höchstens 30 Sekunden entfernt liegen. Der Auftrag muss aktuell und von bestätigter Qualität sein.
- EOS erneuert im Betrieb die 15-Sekunden-Frist alle fünf Sekunden. Ein separater Ein-Sekunden-Watchdog im OCPP-Prozess überwacht sie.
- Bei Ablauf wird ein echtes Nullprofil in der vorhandenen seriellen Befehlsfolge angefordert. Neue positive Profile sind gesperrt; verspätete Antworten eines früheren positiven Auftrags bestätigen keinen aktuellen Sollwert.
- Eine Erneuerung stellt die alte positive Leistung nicht automatisch wieder her. Nach einem bestätigten Nullprofil ist ein neuer Leistungsauftrag erforderlich.
- Nach einem OCPP-Neustart bleibt die Verriegelung erhalten; gespeicherte Fristen werden nicht als neue Berechtigung wiederverwendet. Ohne zuvor aktivierten EOS-Lease bleibt der eigenständige native Stationsbetrieb erhalten.

Wenn die Netzwerkverbindung zur Station unterbrochen ist oder die Station das Nullprofil ablehnt, kann Software keinen physischen Ladestopp garantieren. Dies wird als unbestätigt dargestellt und erneut versucht. Eine abgelaufene Modulberechtigung schließt die Verbindung; sie berechtigt nicht zu weiteren Steuerbefehlen.

## Persistenz und Sicherung

Das Modul selbst legt keine zusätzlichen Schlüssel- oder Messwertdateien im Datenverzeichnis an. Die zentrale EOS-Modulkonfiguration und die ioBroker-Objekte/States bilden den dauerhaften Zustand. Zu den stationsbezogenen Konfigurationswerten gehören `control.eosLeaseArmed`, `control.numberOfPhases`, `control.chargeLimitType` und die vorhandenen `configuration.*`-Werte samt Metadaten. Gesicherte Telemetrie, Session-IDs, Sollwerte oder alte Lease-Fristen sind bei einer Wiederherstellung keine neue Steuerfreigabe.

## Reproduzierbare Softwareprüfung

Vom EOS-Projektverzeichnis:

```sh
node node_modules/typescript/bin/tsc -p modules/ocpp/tsconfig.json
node node_modules/eslint/bin/eslint.js --config modules/ocpp/eslint.config.mjs modules/ocpp/src/*.ts
node --test modules/ocpp/test/*.test.*
node --test test/eos-module-ems-independence.test.cjs
```

Die neue Lifecycle-, Konfigurations-, Netzwerk- und Dispatch-Grenze ist mit `strict:true` typgeprüft und gelintet. Der übernommene native JavaScript-Kern wird dadurch nicht nachträglich als vollständig TypeScript-geprüft ausgegeben. Seine 74 ursprünglichen Regressionstests bleiben erhalten. Hinzu kommen zehn echte Loopback-WebSocket-/Hosttests, einschließlich aller drei Protokolle, Übernahme des Namensraums, hartem Nullprofil, Leaseablauf, Portkonflikt, Widerruf während eines ausstehenden Befehls und abgelaufener Stationsaktivität. Die eigenen 84 Tests bestanden auf Node 22.23.4 und 24.22.3. Ein separater Integrationstest startet die tatsächlichen Modulprozesse und beendet/ersetzt den tatsächlichen UI-/EMS-Prozess während einer offenen OCPP-Verbindung.

Die produktive Abhängigkeit ist exakt `ocpp-rpc@2.2.1` aus dem zentralen EOS-Lockfile. Dessen upstream gepinntes AJV 8.14.0 bleibt erhalten. Der Produktionsaudit meldet dafür zwei moderate Einträge (AJV und abhängiges ocpp-rpc; GHSA-2g4f-4pwh-qvx6). Das betroffene `$data`-Feature ist im geprüften `new Ajv({strictSchema:false})` nicht aktiviert. Ein zuvor tatsächlich geprüfter Override auf AJV 8.20.0 brach bereits den Modulimport wegen inkompatibler URN-Schemaauflösung und wurde zurückgenommen. Der Befund bleibt offen dokumentiert, nicht als behoben ausgegeben.

Die Prüfungen verwenden lokale Protokollgegenstellen und echte Prozesse. Sie belegen keine Zertifizierung oder vollständige Interoperabilität mit noch nicht angeschlossener Hardware.
