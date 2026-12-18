# Benutzerverwaltung und Erstanmeldung

Entwicklungsstand vom 18.12.2026 auf Basis von 9.0.59, Commit `a07cc29da`. Die Änderung betrifft die lokalen EOS-Konten. Das veröffentlichte Paket und Kundenanlagen werden dadurch nicht aktualisiert.

## Zugang übergeben

| Rolle | Aufgabe | Wo? |
| --- | --- | --- |
| Admin | NexoWatt verwaltet Konten und stellt Startpasswörter für Installateure und User aus. | System → Zugänge & Rechte → Zugänge & Rollen |
| Installateur | Der Fachbetrieb kann für berechtigte User ein Startpasswort ausstellen oder den Zugang zurücksetzen. | System → Übersicht → User-Zugänge |
| User | Der Kunde legt sein persönliches Passwort fest und nutzt die freigegebenen Funktionen. | Anmeldung der jeweiligen Anlage |

1. Bei einer neuen Anlage richtet der Admin zunächst den Zugang für den Installateur ein. Für den vorbereiteten Kundenaccount `user` kann anschließend auch der Installateur das erste Startpasswort erstellen. Weitere individuelle Konten legt der Admin deaktiviert an, ordnet ihnen die Rolle User oder Installateur zu und stellt das erste Startpasswort aus. Nach einer Gruppenänderung kann eine erneute Anmeldung erforderlich sein.
2. Anlage und Benutzer-ID prüfen. **Startpasswort erstellen** oder für ein bestehendes Konto **Passwort zurücksetzen** wählen und bestätigen. Das zufällige Passwort persönlich oder über einen geschützten Kanal übergeben. Die Anzeige schließt nach zwei Minuten. Das Passwort selbst gilt bis zur persönlichen Passwortvergabe oder einem erneuten Reset. Bei Verlust ein neues erzeugen.
3. Der Kunde öffnet die vertrauenswürdige HTTPS-Adresse der Anlage. Im Kioskbetrieb direkt `/login.html` aufrufen. Mit Benutzername und Startpasswort anmelden. Im Dialog **Persönliches Passwort festlegen** das Startpasswort bestätigen und das neue Passwort zweimal eingeben. Standardmäßig sind mindestens zehn Zeichen mit Groß- und Kleinbuchstaben, Zahl und Sonderzeichen erforderlich. Das Passwort muss vom Startpasswort abweichen und darf den Kontonamen nicht enthalten.
4. Nach **Passwort speichern** meldet sich der Kunde mit dem eigenen Passwort neu an. Die Verwaltung zeigt das persönliche Passwort zu keinem Zeitpunkt an. Bei einem Reset werden bisherige Sitzungen des betroffenen Kontos widerrufen und der Ablauf beginnt erneut.

## Bestehende Anlagen

- Die drei Rollen fassen vorhandene Gruppen inklusive älterer Bezeichnungen zusammen. EOS löscht keine Plattformgruppen, Konten oder Gruppenzuordnungen. Bei Überschneidungen gilt die Reihenfolge Admin, Installateur, User. Die Admin-Rolle ist in der vereinfachten Oberfläche geschützt. Es wird kein zusätzlicher Gastzugang angelegt.
- Bereits eingerichtete persönliche Passwörter bleiben bestehen. Ohne bestätigten Einrichtungsstatus kann EOS bei der nächsten Anmeldung die persönliche Passwortwahl verlangen. Leere oder bekannte frühere gemeinsame Passwörter eigener EOS-Standardkonten werden gesperrt. Bewusst deaktivierte Konten bleiben gesperrt.
- Für durch eine frühere Passwortmigration gesperrte Konten ohne eindeutiges Kennzeichen der Neuanlage muss zuerst der Admin prüfen und freigeben. Fehlt bei der Übernahme die Rolle, die Gruppenzuordnung prüfen. Ein reiner Fallback auf User, externe Anmeldung oder unklare Zusatzrechte berechtigen den Installateur nicht zum Reset.

## Änderung und Nachweis

Der alte Oberflächen-Code entfernte den Passwortdialog nach dem Öffnen. Der Einstieg für Installateure lag auf der nur für Admins freigegebenen Benutzerseite. Beim erstmaligen Aktivieren scheiterte die Passwortprüfung außerdem am noch deaktivierten Konto. Der neue Ablauf bindet die Passwortoperation an die vollständige Konto-ID, prüft das Schreiben eines geänderten Passwort-Hashes und die Pflicht zum Passwortwechsel vor Aktivierung und prüft das Passwort danach. Bei fehlgeschlagener Verifikation wird das Konto wieder deaktiviert. Ein nicht bestätigter Abschluss meldet keinen Erfolg.

HTTP und Socket-Zugriffe prüfen denselben Einrichtungsstatus. Für die Passwortwahl sind eine gültige Sitzung, die passende Herkunft und das aktuelle Passwort erforderlich. Die alten anonymen Aktivierungswege bleiben gesperrt. Berechtigungen werden im Backend geprüft. Pro Konto kann nur ein Passwortvorgang gleichzeitig laufen. Pro Prozess sind höchstens acht parallele Vorgänge und zehn zugelassene Versuche je ausführendem Konto und Minute vorgesehen. Der Dienst legt keine Warteschlange mit Passwörtern an. Die Oberfläche verwirft die Startpasswortanzeige beim Schließen und bei einem Seitenwechsel.

Die Testreihe verwendet den gebauten Webserver-Code, das OAuth-Testmodell, lokale HTTP-Anfragen, Testkonten mit simulierter Controller-Schnittstelle und Browserprüfungen mit simulierten API-Antworten. Die Windows-Prüfung umfasst den Backend- und Frontend-Typcheck, zielgerichtete Lint-Prüfungen sowie `npm run test:retained`. Ein vorhandener Hinweis in `Intro.tsx` betrifft die Verwendung von `this` in der Rollenanzeige. Der isolierte Ubuntu-Build und `node tools/nexowatt-patch-built-frontend.cjs` prüfen das Frontend inklusive Manifest. Es wurden weder Geräte angesteuert noch EMS-Einstellungen geändert.

Unter Ubuntu bestanden mit Node.js 22.24.0 und 24.24.0 jeweils alle 139 Tests aus 16 Dateien ohne Auslassungen. Dazu gehörten Rollen, Übernahme, erste Passwortvergabe, Reset, Sitzungswiderruf, Kiosk, HTTP-Grenzen und Dateirechte. Unter Windows bestanden bei `npm run test:retained` 93 Tests, der nur unter POSIX ausführbare Test war dort ausgenommen. Der separate Grenztest `node tools/nexowatt-security-boundaries-selftest.cjs` bestand mit 42 Fällen. Die Ergebnisse beziehen sich auf die betroffenen Bereiche.

### Abnahme vor dem Einsatz

Auf einer separaten Testanlage eine Sicherung und einen unabhängigen, funktionierenden Adminzugang bereithalten. Den Ablauf mit einer Neuinstallation und mit einer Kopie einer vorhandenen Konfiguration prüfen.

1. Als Admin und anschließend als Installateur die jeweiligen Kontenlisten vergleichen. Der Installateur darf weder den Admin noch ein anderes Installateurkonto zurücksetzen. Ein User darf keine Zugänge verwalten.
2. Erstanmeldung mit `user` durchführen. Vor dem Passwortwechsel dürfen weder geschützte Dashboarddaten noch Stellbefehle verfügbar sein. Falsches Startpasswort und ungleiche Wiederholung müssen abgewiesen werden. Anschließend neues Passwort setzen und erneut anmelden.
3. Aus zwei Browsern anmelden, über den Fachbetrieb zurücksetzen und beide alten Sitzungen einschließlich offener Datenverbindungen prüfen. Altes Passwort und alte Sitzungen müssen abgewiesen werden. Erneut ein eigenes Passwort vergeben. Bei aktiviertem Kiosk den normalen Start und die ausdrückliche Anmeldung getrennt testen.
4. Neustarten und die bisherigen Benutzer, Rollen, Sperren sowie die Anmeldung mit dem persönlichen Passwort prüfen. Bei unbestätigter Ausgabe den Kontostatus als Admin prüfen und ein frisches Startpasswort ausstellen. Bei einer Rückkehr zum vorigen Softwarestand keine alten Passwortdaten oder Sitzungen ungeprüft wiederherstellen.

Die Abnahme mit echtem Controller und Endgeräten steht aus. Dieser Stand ist keine Produktionsfreigabe.
