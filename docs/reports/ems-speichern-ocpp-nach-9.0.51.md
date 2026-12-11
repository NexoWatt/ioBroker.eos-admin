# EMS-Konfiguration und Ladeleistung nach 9.0.51

## Speichern bei laufender Speicherfarm

Das App-Center bereitete beim Anzeigen auch die Speicherzeilen für den nächsten Speichervorgang auf. Dabei gingen die Kennung der Zeile und die Zuordnung zum integrierten Gerät verloren. Schon eine Änderung am Ladepunkt konnte deshalb eine Übergabe des bisherigen Speicher-Sollwerts auslösen. Bei fehlender Quittierung antwortete der Server mit HTTP 409.

Das Formular erhält beide Kennungen. Im Integrationstest liest eine angemeldete Installer-Sitzung die Konfiguration, verarbeitet die Speicherzeilen mit dem ausgelieferten Browsercode und speichert eine Ladepunktänderung. Vor der Korrektur tritt derselbe Fehler wie im Screenshot auf. Danach antwortet der Server mit HTTP 200. Beide ausstehenden Sollwerte bleiben auf 300 W. Der Test zählt dabei null Schreibzugriffe auf die Speicheraktoren. Bei einem anschließenden tatsächlichen Wechsel des Gerätebesitzers verweigert der Server die Übernahme weiterhin mit HTTP 409. [Integrationstest](../../test/eos-device-ems-farm-handover.test.cjs)

## OCPP 1.6

Im Feldbild verweist „E-Mobilität“ im Energiefluss auf `transactions.transactionActive` einer alten OCPP-Instanz. EOS zeigt die ID als „nicht gefunden“. Das Feld erwartet eine Leistung in W oder kW. Zum Verwenden der automatischen Ladepunktsumme den Eintrag leeren und speichern. Der Integrationstest prüft, dass die leere Einstellung auch nach erneutem Öffnen erhalten bleibt und die Leistungszuordnung am Ladepunkt weiter besteht.

Eine nachgelieferte ältere Transaktion konnte die aktuelle Sitzung verdrängen. EOS löschte dann die Leistung und verwarf auch die nächste Messung des noch ladenden Fahrzeugs. Im lokalen WebSocket-Test bleiben 10.547,58 W beim aktuellen Anschluss. Die nächste Messung liefert 10.325,5 W mit ihrer Gerätezeit. [WebSocket-Test](../../modules/ocpp/test/hosted.test.cjs)

Bei einer übernommenen Ladepunktkonfiguration bleibt der ausdrücklich gewählte Leistungszähler auch bei erneuter Erkennung erhalten. Beim Import eines Stationszählers berücksichtigt das App-Center die Einheit. Weist eine OCPP-1.6-Station eine Messwertanforderung wegen der Anschlussangabe mit einem Protokollfehler zurück, versucht EOS nach der bestehenden Wartezeit die stationsweite Abfrage. [Zuordnungstests](../../test/eos-ocpp-auto-discovery.test.cjs) · [Test zur Messwertabfrage](../../modules/ocpp/test/telemetry-refresh-reconnect.test.js)

Die Messwerte im WebSocket-Test stammen aus einer Simulation. Die Meldung im Kunden-Dashboard belegt eine fehlende aktuelle Ladeleistung. Welcher der untersuchten Fälle an der Kundenwallbox auftrat, ist offen.
