# OVUM MIRA in EOS einrichten

Ab EOS 9.0.48 wählen das WPM- und das HSM-Profil bei Modbus TCP und RTU das passende Anmeldeverfahren. Im vorhandenen Geräteeintrag bleibt der für die Anlage gespeicherte Code maßgeblich. Den Code einmal eintragen, wenn das Gerät die Anmeldung verlangt und EOS noch keinen Code für diese Verbindung hat. Laut OVUM übernimmt ein mit dem MIRA-Display (LSM) verbundenes Modul den dort eingestellten Code dauerhaft. Für eine RTU-Anlage ohne Display beschreibt OVUM einen eigenen Inbetriebnahmefall. [OVUM-Schnittstellenhandbuch, Kapitel 6](https://susi.ovum.at/api/1/assets/7085c03c-98da-4ebf-8fb2-862e85620d7f/asset?culture=de)

## Wenn das WPM eine Anmeldung verlangt

1. Bei Modbus TCP am MIRA-Display **Einstellungen → Netzwerk** öffnen. Dort den Modbus-Dienst und den für die Anlage eingestellten Modbus-Login-Code prüfen. Unter **Einstellungen → Informationen** lässt sich die Nummer der Wärmepumpe ablesen.
2. In EOS unter **Geräte** das vorhandene **Wärmepumpenmodul (WPM)** bearbeiten. Im Abschnitt für die Geräteverbindung den **MIRA Modbus-Login-Code** eingeben. Bis einschließlich EOS 9.0.45 heißt das Feld **Schreibpasswort (optional)**. Für WPM 1 ist die Unit-ID 111 vorgesehen. Weitere WPM haben eigene Unit-IDs bis 118. Das Hydraulikmodul (HSM) verwendet 110.
3. Im Dialog **Speichern**, anschließend in der Geräteverwaltung **Speichern und übernehmen** wählen. Das WPM kann elektrische Leistung erst liefern, wenn es die Anmeldung bestätigt oder bereits für den Zugriff freigegeben ist. EOS zeigt den Grund eines ausstehenden Logins im Gerätezustand an. Die nächste erfolgreiche Messung hebt die Störung auf.

Der Code gehört ausschließlich in die geschützte Geräteverbindung. [OVUM-Handbuch zur Modbus-Schnittstelle, Kapitel 3, 4 und 6](https://susi.ovum.at/api/1/assets/7085c03c-98da-4ebf-8fb2-862e85620d7f/asset?culture=de)

**„Gerät verlangt Anmeldung … Login-Code … fehlt“** erscheint, wenn das WPM auf die Statusabfrage antwortet, die Anmeldung verlangt und EOS für diese Unit keinen Code geladen hat. **„Anmeldung nicht bestätigt“** bedeutet, dass EOS bereits einen Code hat und das WPM die Anmeldung noch nicht bestätigt hat.

Öffne nach dem Übernehmen in den ioBroker-Objekten beim vorhandenen Gerät **aliases → v1 → r**. Nach erfolgreichem Empfang steht `online` auf `true`, `lastSeenMs` wird aktualisiert und `power` enthält die gemessene Leistung in Watt. Bleibt der Empfang aus, zeigt **info → lastError** den aktuellen Gerätefehler. Bei einer Supportanfrage genügen die Uhrzeit und die Fehlermeldung. Der Login-Code bleibt auf der Anlage.

## Leistung im Energiefluss prüfen

Nach einer automatischen Bestandsübernahme bleibt die separate Devices-Instanz gestoppt. Das integrierte EOS-Gerätemodul führt die übernommenen Geräte und eine später in EOS ergänzte Wärmepumpe gemeinsam. Wenn bei der Übernahme der ursprüngliche Namensraum erhalten wurde, können auch neue Messwerte unter `nexowatt-devices.<Instanz>.devices.<Geräte-ID>` liegen. Unter **Geräte** den vorhandenen Eintrag bearbeiten. Die Altinstanz und ihre Objekte auf dieser Anlage erhalten, solange EOS, Aliase oder Historien diese IDs verwenden.

Unter **Gerät bearbeiten → Funktion im Energiesystem** die Wärmepumpe zuordnen und übernehmen. Bei einer Bestandsanlage kontrollieren, welcher Verbraucherplatz bereits die elektrische Aufnahmeleistung des WPM verwendet. Für Messung und Visualisierung reicht das WPM. Für eine Leistungsanforderung benötigt EOS zusätzlich das zugeordnete HSM und dessen ausdrücklich freigegebene Steuerung.

Der Hinweis **„Manuell prüfen“** zur früheren MIRA-Zuordnung betrifft beim WPM den Verbraucherplatz im Energiefluss. Erscheint er bei einer übernommenen Anlage, zuerst den Empfang am WPM prüfen. Liefert `aliases.v1.r.power` bereits aktuelle Werte, den eingestellten Verbraucherplatz mit dessen Leistungsdatenpunkt im App-Center vergleichen. Ein bereits zugeordneter Zähler soll nur einmal in die Gebäudebilanz eingehen.

Im Livebild den aktuellen elektrischen Leistungswert mit der MIRA-Anzeige vergleichen. Ein fehlender oder veralteter Messwert erscheint als **–**. **0 W** bedeutet, dass eine gültige Messung tatsächlich null ergeben hat. Zwei unabhängig gemessene Pumpen können zwei Verbraucherplätze belegen. [Einrichtung und Feldprüfung der MIRA-Regelung](START_HIER_9.0.34.md)
