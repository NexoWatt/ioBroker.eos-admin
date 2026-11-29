# MultiUse und Mindest-SoC der Speicherfarm

## Eigenverbrauch mit MultiUse von 0 bis 100 %

Im EOS Installer unter **Apps** die MultiUse-App installieren und einschalten. Zum Reiter **MultiUse** wechseln und **MultiUse aktiv** wählen. Notstromreserve und Lastspitzenkappung ausschalten. Eigenverbrauch aktivieren, als **Min** den Wert **0 %** und als **Max** den Wert **100 %** eintragen. **Speichern** wählen und die Seite erneut öffnen, um die gespeicherten Werte zu prüfen.

## Mindestgrenze für die Farm ohne MultiUse

Im Installer unter **Speicherfarm → Mindest-SoC für Eigenverbrauch (%)** die Grenze eintragen. Ein ausdrücklich eingetragener Wert von 0 % ist eine gültige Untergrenze. Ein leeres Feld übernimmt die bisher wirksame Vorgabe für den Eigenverbrauch ohne MultiUse.

Bei 5 % Farmgrenze und aktivem MultiUse mit Eigenverbrauch von 0 bis 100 % gilt im EMS **0 %**. Wird MultiUse ausgeschaltet, gelten wieder **5 %**. Gruppenfenster, weitere Gerätegrenzen und das Batteriemanagement können die Entladung eines einzelnen Speichers früher begrenzen. Eine Änderung in diesem Formular erteilt keine Freigabe des Batteriemanagementsystems.

## Hochladen und auf der Hausanlage prüfen

Das ZIP in einen leeren Ordner entpacken und im Unterordner `NexoWatt_EOS_9.0.42/iobroker.eos-admin` den Befehl `npm publish` ausführen. Als Ziel ist der Testkanal `next` voreingestellt. Alternativ lässt sich die separate TGZ-Datei mit `npm publish ./iobroker.eos-admin-9.0.42.tgz --tag next` hochladen.

Vor dem Anlagenversuch die Konfiguration sichern. Nach dem Update zuerst MultiUse-Schalter, Grenzen und Farmkonfiguration vergleichen. Beim nächsten normalen Ladezyklus den Sperrgrund, den wirksamen Mindest-SoC und die gemeldeten Geräteleistungen prüfen. [Prüfbericht](../reports/unified-9.0.42/PRUEFBERICHT.md)
