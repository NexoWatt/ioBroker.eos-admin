# OVUM MIRA in EOS einrichten

## Wenn das WPM eine Anmeldung verlangt

1. Bei Modbus TCP am MIRA-Display **Einstellungen → Netzwerk** öffnen. Dort den Modbus-Dienst und den für die Anlage eingestellten Modbus-Login-Code prüfen. Unter **Einstellungen → Informationen** lässt sich die Nummer der Wärmepumpe ablesen.
2. In EOS unter **Geräte** das vorhandene **Wärmepumpenmodul (WPM)** bearbeiten. Im Abschnitt für die Geräteverbindung den **MIRA Modbus-Login-Code** eingeben. Bis einschließlich EOS 9.0.45 heißt das Feld **Schreibpasswort (optional)**. Für WPM 1 ist die Unit-ID 111 vorgesehen. Weitere WPM haben eigene Unit-IDs bis 118. Das Hydraulikmodul (HSM) verwendet 110.
3. Im Dialog **Speichern**, anschließend in der Geräteverwaltung **Speichern und übernehmen** wählen. Das WPM kann elektrische Leistung erst liefern, wenn es die Anmeldung bestätigt oder bereits für den Zugriff freigegeben ist. EOS zeigt den Grund eines ausstehenden Logins im Gerätezustand an. Die nächste erfolgreiche Messung hebt die Störung auf.

Der Code gehört ausschließlich in die geschützte Geräteverbindung. [OVUM-Handbuch zur Modbus-Schnittstelle, Kapitel 3, 4 und 6](https://susi.ovum.at/api/1/assets/7085c03c-98da-4ebf-8fb2-862e85620d7f/asset?culture=de)

## Leistung im Energiefluss prüfen

Nach einer automatischen Bestandsübernahme bleibt die separate Devices-Instanz gestoppt. Das integrierte EOS-Gerätemodul führt die übernommenen Geräte und eine später in EOS ergänzte Wärmepumpe gemeinsam. Wenn bei der Übernahme der ursprüngliche Namensraum erhalten wurde, können auch neue Messwerte unter `nexowatt-devices.<Instanz>.devices.<Geräte-ID>` liegen. Unter **Geräte** den vorhandenen Eintrag bearbeiten. Die Altinstanz und ihre Objekte auf dieser Anlage erhalten, solange EOS, Aliase oder Historien diese IDs verwenden.

Unter **Gerät bearbeiten → Funktion im Energiesystem** die Wärmepumpe zuordnen und übernehmen. Bei einer Bestandsanlage kontrollieren, welcher Verbraucherplatz bereits die elektrische Aufnahmeleistung des WPM verwendet. Für Messung und Visualisierung reicht das WPM. Für eine Leistungsanforderung benötigt EOS zusätzlich das zugeordnete HSM und dessen ausdrücklich freigegebene Steuerung.

Im Livebild den aktuellen elektrischen Leistungswert mit der MIRA-Anzeige vergleichen. Ein fehlender oder veralteter Messwert erscheint als **–**. **0 W** bedeutet, dass eine gültige Messung tatsächlich null ergeben hat. Zwei unabhängig gemessene Pumpen können zwei Verbraucherplätze belegen. [Einrichtung und Feldprüfung der MIRA-Regelung](START_HIER_9.0.34.md)
