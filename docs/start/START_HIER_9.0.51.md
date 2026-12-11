# EOS Admin 9.0.51 an der Anlage prüfen

Der Teststand enthält Korrekturen für die integrierten Komponenten und den Messweg von der Wallbox bis ins EMS. Die Befunde zur Wallbox und der Vergleich aller Geräteprofile stehen im [Prüfbericht](../reports/unified-9.0.51/PRUEFBERICHT.md).

## Installation

1. Vor dem Update eine aktuelle Anlagensicherung erstellen. Für den Vergleich die konfigurierten Geräte-IDs, Betriebsmodi, Sollwerte und Zeitpläne festhalten.
2. Das Archiv auf den ioBroker-Host kopieren. Für eine vorhandene Instanz lautet der lokale Updatebefehl `iobroker url /pfad/zur/iobroker.eos-admin-9.0.51.tgz eos-admin`. Den Pfad an den tatsächlichen Ablageort anpassen. Nach einer Veröffentlichung im Testkanal lässt sich im Adapterupdate auch die Version 9.0.51 auswählen. Die Releaseprüfung verwendet Node.js 22.24.0 und 24.24.0.
3. Nach dem Neustart in der Admin-Übersicht die Adapterversion, die aktiven Prozesse und die gespeicherten Zuordnungen prüfen. Pro Gerät soll ein Prozess für die Befehle zuständig sein. Beim Wechsel zurück zum integrierten OCPP-Prozess muss der separate OCPP-Server den vereinbarten Port freigegeben haben.

## Abnahme vor Ort

| Komponente | Prüfung an der angeschlossenen Hardware |
| --- | --- |
| OCPP-Ladepunkt | Bei laufendem Laden den Zähler der Wallbox und den ausgewählten Anschluss im selben Messintervall vergleichen. In der Stationsdiagnose Messort, Einheit und Zeit ansehen. Anschließend die gemessene Leistung mit der Istleistung im EMS und im Energiefluss vergleichen. Beim Ladestopp den Übergang zu gemessenen oder bestätigten 0 W beobachten. |
| Speicher, PV und Zähler | Netzbezug, Einspeisung, PV-Leistung und Speicherleistung im selben Intervall mit den Gerätezählern vergleichen. Beim Laden und Entladen Vorzeichen und beim Neustart SoC-Grenzen prüfen. |
| Wärme, Ein-/Ausgänge und weitere Geräte | Pro Gerät einen frischen Messwert und den Verbindungsstatus kontrollieren. Für unterstützte Stellfunktionen einen betrieblich zulässigen Sollwert mit der üblichen Bedienung vorgeben und die tatsächliche Geräterückmeldung beobachten. |
| Übernahme und Regelung | Gespeicherten Modus, Zielzeit, Netzgrenze, Zuordnung und Freigabe mit dem Stand vor dem Update vergleichen. Für Nulleinspeisung, Phasenumschaltung und Heizstabstufen den passenden Betriebsfall unter Aufsicht an der Anlage prüfen. |

Eine fehlende Leistung erscheint als unbekannt. Für die Abklärung sind der betroffene Datenpunkt, seine Einheit, sein Zeitstempel und der zeitgleiche Gerätezählerwert aussagekräftig. [Details zum OCPP-Messweg](../reports/ocpp-energiefluss-2026-12-11.md)
