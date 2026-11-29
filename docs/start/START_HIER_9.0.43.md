# EOS 9.0.43 auf der Nulleinspeiseanlage erproben

## Wallbox mit höchstens 3,7 kW Netzanteil

1. Im EMS-AppCenter unter **Netzlimits** den signierten Netzanschlusspunkt und die tatsächliche PV-Erzeugung prüfen. Positiver Netzwert bedeutet Bezug. Ein Hybridwechselrichter braucht getrennt nachvollziehbare PV- und Speicherleistung. Unter **Einspeisebegrenzung** gilt für diese Anlage eine Exportgrenze von **0 W**. Eine Erzeugungsgrenze von 0 W würde den Wechselrichter abregeln. Die Fachkraft prüft, welches Gerät für die Exportgrenze zuständig ist. [Zuordnung und Betriebsarten](../../ui/docs/NULL_EINSPEISUNG_EINRICHTUNG_DE.md)
2. In den erweiterten Einstellungen **dieses Ladepunkts** „Maximaler Netzanteil je Ladepunkt (W, Nulleinspeisung)“ auf **3700** setzen. **„Bei Nulleinspeisung nur PV als zusätzliche Ladeleistung zulassen“** aktivieren. Speichern und nach erneutem Öffnen beide Werte kontrollieren. Der Schalter schützt die Fahrzeuglast auch bei zuvor erlaubter Speicher-Mitnutzung. Die gespeicherte Kundenwahl gilt wieder, wenn die Anlage die aktive Nulleinspeisung verlässt. Die separate Netzanschlussgrenze gilt für das gesamte Haus.
3. Für eine umschaltbare AC-Wallbox **Auto PV 1p/3p** wählen. Die tatsächliche Ladeleistung und die gerätespezifische Phasensteuerung mit Rückmeldung zuordnen. Unterstützt die Station den Wechsel über ihre Schnittstelle nicht, eine vom Gerät bestätigte feste Phasenzahl verwenden. Bei 230 V sind 1 × 16 A rund 3.680 W, 3 × 6 A rund 4.140 W. Für einen Wechsel braucht das EMS auch die eingestellte stabile Freigabe. Regelt der Wechselrichter beim Umschaltstopp so weit ab, dass für 3p keine aktuelle Deckung mehr vorliegt, kann die Wallbox bei ausreichendem Netzbudget wieder einphasig laden. Diese Beispielwerte ersetzen die tatsächlichen Gerätegrenzen und Stromschritte nicht.
4. Die Anlage darf bei aktiver Nulleinspeisung zusätzliche Last schrittweise prüfen. Ohne aktuelle Messungen kann das EMS die abgeregelte PV-Reserve nicht beziffern. Beim Versuch, den Wechselrichter zum Nachregeln zu bringen, kann kurz Netzenergie fließen. Für eine Anlage mit zusätzlicher Vorgabe „auch kurzzeitig keinerlei Netzenergie im reinen PV-Modus“ sowohl zusätzliche Prüflast als auch Netzüberbrückung auf 0 setzen. Dann kann eine vollständig abgeregelte Anlage ohne bereits messbaren Spielraum unter Umständen keine weitere Stufe selbst erschließen.

| Auswahl am Ladepunkt | Verhalten bei aktiver Nulleinspeisung |
| --- | --- |
| PV | Lädt aus PV, soweit die technische Mindestleistung erreicht ist. Konfigurierte kurze Prüf- und Überbrückungszeiten gesondert beachten. |
| Min+PV | Hält die erlaubte Mindestladung und erhöht mit zugeteilter PV-Leistung. |
| Boost | Ruft die verfügbare Leistung bis zur Gerätegrenze ab. Auch hier gelten die 3.700 W Netzanteil und bei aktivierter Option ausschließlich PV als Zusatz. |
| Auto | Folgt Grundbetrieb, Tarif, Strategie und aktivem Ladeziel. Auch ein dringendes Ziel erhält nur die innerhalb der Grenzen verfügbare Leistung. Kann die bis zur Zielzeit benötigte Energie damit nicht geliefert werden, bleibt das Ziel unerreichbar. |

## Heizstab und Anlagenversuch

Für eine Stufenschaltung die tatsächlichen Stufenleistungen und Schreibziele, die Leistungsrückmeldung sowie Stufenabstand und Mindestlaufzeiten am Gerät kontrollieren. Bei jedem Versuch NVP, PV-Istleistung, Wallbox-Istleistung, aktive Phase, Heizstabstufe und Zeitstempel zusammen aufzeichnen. Unter ausreichender Sonne die erste Stufe, den folgenden Leistungsanstieg des Wechselrichters und anschließend die nächste Stufe beobachten. Bei Wolken, bei öffnendem Thermostat und bei ausbleibender Rückmeldung den Rückgang der Last prüfen. Unabhängige Temperatur-, Netz- und Geräteschutzfunktionen müssen wirksam sein.

Zum Nachweis der 3.700 W am Kundenobjekt die gemessenen Leistungen bei Nacht, bei steigender PV, beim Wechsel 1p/3p und beim PV-Einbruch vergleichen. Der Wert ist eine Obergrenze für den berechneten Netzanteil des Ladepunkts. Messintervall, Wechselrichter und Fahrzeug haben Reaktionszeiten. Eine verzögerungsfreie physische Begrenzung braucht eine dafür geeignete lokale Gerätefunktion. [Prüfstand und offene Geräteprüfung](../reports/unified-9.0.43/PRUEFBERICHT.md)

## Testversion veröffentlichen

Das ZIP in einen leeren Ordner entpacken. Im Unterordner `NexoWatt_EOS_9.0.43/iobroker.eos-admin` führt `npm publish` auf den voreingestellten Testkanal `next`. Für das separat gelieferte Paket lautet der Befehl `npm publish ./iobroker.eos-admin-9.0.43.tgz --tag next`. Vor dem Anlagenversuch die Konfiguration sichern.
