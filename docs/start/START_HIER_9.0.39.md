# EOS 9.0.39 · Wallbox-Automatik und Zielladen

Diese Version korrigiert zwei Ursachen für ausgebliebenes Zielladen. Beim Wiedererkennen derselben Wallbox bleiben Modus und Ladeziel erhalten. Bei der Wahl des spätesten Netzladestarts berücksichtigt EOS dauerhaft wirksame Leistungsgrenzen von Station und Standort.

## Prüfung auf der Hausanlage

1. Vor dem Update den Anlagenstand sichern. Für den betroffenen Anschluss Wallboxzuordnung, gewählten Modus, Zieluhrzeit, Ziel-SoC und Fahrzeugkapazität festhalten. Auf einer übernommenen Anlage die bisherigen Einzelinstanzen installiert und deaktiviert lassen.
2. Nach dem Neustart denselben Anschluss öffnen. Bei beabsichtigtem Zielladen müssen `userMode=auto`, das aktivierte Ziel und die gewünschte lokale Uhrzeit angezeigt werden. Ein bereits früher überschriebener Bedienwunsch kann nur durch erneutes Auswählen von **Auto** wiederhergestellt werden.
3. Einen Nachtversuch mit angeschlossenem Fahrzeug und frischem Fahrzeug-SoC durchführen. Tarifvorgabe, Standortgrenze und Gerätefreigabe dokumentieren. Der aktuelle Untermodus darf vor dem errechneten Start `PV` anzeigen. Zum Start den EMS-Sollwert mit der von der Wallbox gemessenen Leistung vergleichen. Zur Abfahrt den erreichten Fahrzeug-SoC prüfen.
4. Nach einer Altadapter-Übernahme im Admin die **EMS-Live-Diagnose** öffnen. Zeitstempel und eingehende Werte mit dem laufenden EMS vergleichen. Für den Verlauf denselben historischen Datenpunkt vor und nach dem Wechsel abfragen.

Bei einer Abweichung Zeitpunkt und Ladeprotokoll sichern. Der geprüfte Rückfallweg der Anlage und die bestehende Sicherung werden vor dem Versuch benötigt. Die Freigabe für Kunden setzt die erfolgreiche Erprobung auf der Hausanlage voraus.

[Prüfbericht zu Version 9.0.39](../reports/unified-9.0.39/PRUEFBERICHT.md)
