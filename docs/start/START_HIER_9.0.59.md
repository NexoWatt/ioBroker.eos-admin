# NexoWatt EOS 9.0.59 im Testsystem prüfen

Die Version im npm-Kanal `next` ist für die Abnahme auf einem abgesicherten Testsystem vorgesehen. Das Update des Adapters allein ändert keine Linux-Berechtigungen.

## Vor der Installation

1. Konfiguration, Daten und Schlüssel sichern und die Wiederherstellung prüfen. Die Anlage gegen einen Ausfall der Regelung absichern. Ein Wartungsfenster wählen.
2. Den bisherigen Stand von Node.js, npm, ioBroker und EOS dokumentieren. Unterstützt sind Node.js 22 ab 22.23.4 und 24 ab 24.22.1 innerhalb der jeweiligen Hauptversion.
3. Das geprüfte Paket `iobroker.eos-admin-9.0.59.tgz` installieren. Nach dem Adapterneustart die gespeicherten Zuordnungen, EMS, Gerätemesswerte und Verbindungen kontrollieren.

## Linux, Node.js und npm

**Zuerst den Host prüfen.** Für die Installation über EOS setzt dieser Teststand PackageKit ab 1.4.1 voraus. Der Stand `1.3.1-1+deb13u1` ist wegen eines [Sicherheitshinweises zum APT-Backend](https://github.com/PackageKit/PackageKit/security/advisories/GHSA-rrjq-gjgq-xvgj) gesperrt. In diesem Fall die Systemwartung über die lokale APT-Verwaltung durchführen. Keine ungeprüfte Paketquelle hinzufügen.

1. Über vertrauenswürdiges HTTPS mit einem eigenen Admin-Browserprofil **Einstellungen → EOS-Updates** öffnen. Unter **Wartungsgerät einrichten** den öffentlichen Schlüssel anzeigen oder erstmals erstellen. Die Systemverwaltung richtet den [Wartungsdienst](../../deploy/maintenance/README.md) einmalig mit dem geprüften Schlüssel ein. Das gemeinsame ioBroker-Konto erhält dafür keine weiteren Rechte.
2. **Paketlisten aktualisieren** bestätigen und das Ergebnis prüfen. Dieser Schritt installiert keine Pakete. Anschließend eine Kategorie auswählen und **Systemupdates prüfen** aufrufen. Bei gebündeltem npm erfolgt das Update gemeinsam mit Node.js.
3. Paketnamen, Architektur, Versionswechsel, Abhängigkeiten und Neustarthinweis prüfen. Zunächst abbrechen und kontrollieren, dass die Versionen unverändert bleiben. Die Freigabe mit einem anderen Browserprofil muss scheitern.
4. Im Wartungsfenster den gewünschten Plan neu prüfen und mit **Jetzt installieren** bestätigen. Nach Abschluss die installierten Versionen kontrollieren. Falls die laufende Node.js-Version noch abweicht, den Neustart von ioBroker im Wartungsfenster einplanen. Den tatsächlichen Paketstand und die Anlagenfunktion danach nochmals prüfen.

Bei unklarem Auftragsstatus zuerst die laufenden Pakettransaktionen und Systemprotokolle prüfen. Bereits übergebene Aufträge können weiterlaufen. Bei Bedarf die [Wartungsfreigabe zurücknehmen](../../deploy/maintenance/README.md#browserwechsel-und-rücknahme). Eine Rückkehr zur vorherigen EOS-Version macht kein bereits installiertes Linux-Paket rückgängig. Dafür das geprüfte Systemabbild bereithalten.

[Bedienung und Fehlerdiagnose](../unified/SYSTEMUPDATES_APT_DE.md) · [Prüfbericht](../reports/unified-9.0.59/PRUEFBERICHT.md)
