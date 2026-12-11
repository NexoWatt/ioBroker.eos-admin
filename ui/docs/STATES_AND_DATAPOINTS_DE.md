# NexoWatt UI – State- und Datenpunkt-Katalog

Diese Datei beschreibt wichtige States und Datenpunkte. Sie ist keine vollständige automatisch generierte Liste, sondern eine fachliche Orientierung für Wartung und TypeScript-Migration.

## 1. Grundregeln für Werte

| Regel | Bedeutung |
|---|---|
| Wattwerte | intern als `number` in W führen |
| Prozentwerte | intern als `number` von 0 bis 100 führen |
| Energiewerte | kWh klar von W trennen |
| 0-Wert | ist ein gültiger Messwert |
| fehlender Wert | `null`, `undefined`, leer oder nicht numerisch |
| stale Wert | nur bei Quellen werten, bei denen altes Alter fachlich problematisch ist |

Die EMS-Datenpunkt-Registry wertet das Einheitensymbol `common.unit` aus. Ein Messwert von 1.250 `mW` entspricht 1,25 W. Ein Sollwert von 2.500 W wird an einen Datenpunkt mit `mW` als 2.500.000 gesendet, an einen mit `MW` als 0,0025. Bei Energie gilt dieselbe Unterscheidung für `mWh` und `MWh`. Bestehende Objekte mit den durchgängig kleingeschriebenen Angaben `mw` und `mwh` behalten ihre bisherige Bedeutung als Mega.

Bei einem ioBroker-Alias zählt für Messwerte die Einheit der Lesequelle und für Sollwerte die Einheit des adressierten Alias. Ist im Mapping der Einheitenfaktor oder sein Kehrwert bereits als explizite Skalierung hinterlegt, gilt die konfigurierte Skalierung einmal. Weitere Kalibrierfaktoren werden mit der Einheitenumrechnung kombiniert.

## 2. Energiefluss-States

| State / Key | Bedeutung | Einheit | Schreibt | Liest | Kritisch |
|---|---:|---:|---|---|---|
| `productionTotal` | PV-/Erzeugerleistung gesamt | W | main.js/EMS | app.js/history/KI | positiv führen |
| `gridBuyPower` | Netzbezug | W | main.js/EMS | app.js/history/KI | positiv führen |
| `gridSellPower` | Netzeinspeisung | W | main.js/EMS | app.js/history/KI | positiv führen |
| `consumptionBuilding` | Gebäudeverbrauch ohne optionale externe Lasten | W | main.js/EMS | app.js/history/KI | nicht doppelt mit EVCS zählen |
| `consumptionTotal` | Gesamtverbrauch | W | main.js/EMS | app.js/KPI | abhängig von Konfiguration |
| `storageSoc` | Speicher-SoC | % | main.js/Mapping | app.js/KI/History | normale Anlage bevorzugt vor Farm |
| `storageChargePower` | Speicher lädt | W | Resolver/Mapping | app.js/EMS | 0 W gültig |
| `storageDischargePower` | Speicher entlädt | W | Resolver/Mapping | app.js/EMS | 0 W gültig |
| `storagePower` | signed Speicherleistung | W | Mapping/Resolver | EMS/UI | Vorzeichen dokumentieren |

## 3. Speicher-Datenquellen

### Split-DPs

```text
storageChargePower      Ladeleistung, positiv
storageDischargePower   Entladeleistung, positiv
```

### Signed-DP

```text
storagePower            Speicherleistung mit Vorzeichen
```

Die konkrete Vorzeichenrichtung muss beim Mapping normalisiert werden.

### Fallback

Nur wenn kein Speicher-DP vorhanden ist.

## 4. Heizstab-States

| State / Key | Bedeutung | Einheit | Wichtig |
|---|---:|---:|---|
| `heatingRod.*.enabled` | Heizstab aktiv | boolean | Freigabegrundlage |
| `heatingRod.*.powerW` | aktuelle Heizstableistung | W | Dashboard/History |
| `heatingRod.*.storageReserveW` | Speicher-/PV-Reserve | W | darf nicht auf Default zurückspringen |
| `heatingRod.*.allowGrid` | Netzbezug erlaubt | boolean | Regelung |
| `heatingRod.*.allowStorageDischarge` | Speicherentladung erlaubt | boolean | Regelung |

## 5. EVCS-States

| State / Key | Bedeutung | Einheit | Wichtig |
|---|---:|---:|---|
| `chargingManagement.wallboxes.*.actualPowerW` | Ladeleistung | W | nur bei echter Wallbox anzeigen |
| `chargingManagement.wallboxes.*.goalEnabled` | Zielladen aktiv | boolean | KI-Planung |
| `chargingManagement.wallboxes.*.goalTargetSocPct` | Ziel-SoC | % | KI-Planung |
| `chargingManagement.wallboxes.*.goalFinishTs` | Zielzeit | ms | KI-Planung |

Die Ladepunktkarte zeigt die Freigabe des EMS als **Soll**. Fehlen bei aktiver Freigabe die aktuelle Leistung und eine eindeutige Rückmeldung der Wallbox zum Ladevorgang, kennzeichnet die Karte die Ladeleistung als unbekannt. Meldet eine verbundene Wallbox ausdrücklich `Charging`, erscheint der Ladevorgang auch dann, wenn noch keine Wattmessung vorliegt.

Der Gesamtverbrauch kann bei fehlender Wallboxmessung weiterhin gültig sein. Ist der Abzug der Ladestation aktiviert, bleibt der Gebäuderest offen, bis die Ladestation und alle separat abzuziehenden Verbraucher gültige Leistungswerte liefern. Eine bestätigte Wallboxmessung von 0 W erlaubt die Aufteilung.

Verwendet die Anlage denselben Leistungsmesser für den Ladepunkt und für `consumptionEvcs`, übernimmt EOS die Messung mit ihrer Quellzeit an beiden Stellen. Die regelmäßige Aktualisierung liest den zugeordneten Datenpunkt einmal. Dies gilt auch für Messwerte aus dem integrierten OCPP-Prozess. Bei entfernten Messwerten bleibt die Ladeleistung offen, bis wieder eine gültige Beobachtung vorliegt.

Der Zähler `evcs.<Index>.energyTotalKwh` verwendet kWh. Bei einem Wh-Eingang rechnet EOS den Wert einmal pro Ladepunkt um. Der Spiegel behält Quellzeit und Qualität. Tages- und Sitzungswerte verwenden bestätigte, gültige Messwerte. Eine bestätigte Null kann den Tageszähler nach einem Zählerreset neu beginnen.

Für das Ladeprotokoll zählt die Differenz gültiger Zählerstände bei Start und Ende. Fehlt einer davon oder fällt der Zähler zurück, summiert EOS die Leistung über zusammenhängende Messintervalle. Bei ungültiger Leistung bleibt die Sitzung offen. Durch eine Datenlücke oder einen Abstand über der eingestellten Messwertgültigkeit entsteht keine geschätzte Ladeenergie. Eine bestätigte Leistung unter der Stoppschwelle schließt die Sitzung. Eine später gelesene RFID-Kennung kann der laufenden Sitzung zugeordnet werden.

Regel:

```text
EVCS im Kundenfrontend nur sichtbar, wenn echte Ladepunktkonfiguration vorhanden ist.
```

### Zeit-/Zielladen bis 07:00 Uhr prüfen

Für einen Ladepunkt, etwa `lp1`, stehen Benutzerwunsch und aktuelle EMS-Entscheidung getrennt unter `chargingManagement.wallboxes.lp1`. Bei einer Bestandsübernahme den bisherigen UI-Namensraum verwenden.

1. Vor dem Update bei angeschlossenem Fahrzeug `userMode`, `goalEnabled`, `goalFinishTs`, `goalTargetSocPct` und `goalBatteryKwh` zusammen mit der Ladepunktzuordnung festhalten. Nach dem Neustart dieselbe Wallbox und die lokale Zieluhrzeit vergleichen. Bei einem aktiven täglichen Ziel darf das Datum nach Erreichen der Abfahrt auf den nächsten Tag wechseln.
2. Mit `userMode=auto` kann die aktuelle Ladeentscheidung zunächst PV sein. Bei ausbleibendem Überschuss hängt der notwendige Netzladestart unter anderem von Energiebedarf, Stations- und Standortgrenze sowie der erlaubten Tarifübersteuerung ab. Mit ausdrücklich gewähltem PV-Modus bleibt ein gespeichertes Ziel pausiert. Ein bei einer anderen Wallbox aktiver Boost gibt diesem Ladepunkt keinen Netzbezug frei.
3. Für die Abnahme die für diese Anlage freigegebenen Grenzen beibehalten. Im Ladeprotokoll Zielzeit, Fahrzeugverbindung, SoC und dessen Aktualität, Tarifentscheidung, EMS-Sollleistung und Wallbox-Istleistung mit Uhrzeit vergleichen. `Ist_W` enthält bei neuen Ereignissen eine bestätigte, frische Leistungsmessung. Eine leere Zelle mit `missing`, `stale` oder `incomplete` weist auf eine fehlende Einzelmessung, eine veraltete Einzelmessung oder eine unvollständige Summe hin. `legacy-unverified` kennzeichnet einen Wert aus dem bisherigen Protokollformat. Zeitfelder mit `Z` verwenden UTC. Bei einer Abweichung diese Werte zusammen mit dem Warte- oder Begrenzungsgrund sichern.

## 6. Speicherfarm-States

| State / Key | Bedeutung | Einheit | Wichtig |
|---|---:|---:|---|
| `storageFarm.totalSoc` | Farm-SoC | % | nur bei aktiver Farm nutzen |
| `storageFarm.totalChargePowerW` | Farm lädt | W | nur bei aktiver Farm |
| `storageFarm.totalDischargePowerW` | Farm entlädt | W | nur bei aktiver Farm |
| `storageFarm.storagesStatusJson` | Farm-Speicherliste | JSON | Tabelle |

Regel:

```text
Eine Einzelanlage darf nicht durch alte storageFarm.* States beeinflusst werden.
```

## 7. KI-Berater States

| State | Bedeutung | Schreibt | Liest |
|---|---|---|---|
| `aiAdvisor.enabled` | KI-App aktiv | AI/App-Center | Frontend |
| `settings.aiAdvisorEnabled` | Kunde will KI sehen | Settings | AI/App |
| `aiAdvisor.suggestionsJson` | Vorschlagsliste | ai-advisor.js | app.js |
| `aiAdvisor.topTitle` | Hauptvorschlag Titel | ai-advisor.js | app.js |
| `aiAdvisor.topText` | Hauptvorschlag Text | ai-advisor.js | app.js |
| `aiAdvisor.peakStateText` | Peakstatus | ai-advisor.js | app.js/Diagnose |
| `aiAdvisor.weatherSummary` | Wetterzusammenfassung | ai-advisor.js | app.js/Diagnose |
| `aiAdvisor.dailyPlanJson` | Tagesplan | ai-advisor.js | spätere UI |

## 8. System-States

| State | Bedeutung | Wichtig |
|---|---|---|
| `info.connection` | Adapter/Webserver erreichbar | wird von ioBroker/Admin genutzt |
| `license.*` | Lizenzstatus | keine maskierten Schlüssel speichern |

## 9. TypeScript-Ableitung

Aus dieser Datei sollen später Typen entstehen, z. B.:

```ts
interface EnergyFlowState {
  productionTotalW: number;
  gridBuyPowerW: number;
  gridSellPowerW: number;
  storageSocPct: number | null;
  storageChargePowerW: number;
  storageDischargePowerW: number;
}
```
