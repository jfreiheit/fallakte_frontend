# Regressionstest im Browser

**Die Checkliste selbst gibt es nur einmal**, im Backend-Repo:
[docs/betrieb/regressions-checkliste.md](https://github.com/jfreiheit/fallakte_backend/blob/main/docs/betrieb/regressions-checkliste.md).
Sie gilt für Frontend und Backend gemeinsam. Hier stehen die Durchläufe nach größeren Frontend-Änderungen.

So wird geprüft:
- Backend im Profil `dev` gegen eine leere Wegwerf-Datenbank (Docker), also nur Demo-Daten
- `ng serve` mit Proxy auf `localhost:3000`
- Ablauf im Browser, Meldungen von `alert` und `confirm` mitprotokolliert

## 2026-12-21 – Angular 22 (US-05, #5, #6, #7)

Stand: Angular 22.3.4, TypeScript 6.0, Vitest 5, Node 26; Backend mit #39.

| Bereich | Geprüft | Ergebnis |
|---|---|---|
| Anmelden | Demo-Konto; Konto mit Startpasswort → Seite „Eigenes Passwort vergeben“ | ✅ |
| Fallliste | 4 Demo-Fälle, Kacheln und Status-Filter mit Zahlen | ✅ |
| Suche / Filter | Suche „Regression“, Status „Ausstehend“, Unternehmen „Demo GmbH“ | ✅ |
| Fall anlegen | ohne Namen → Hinweis; mit Unternehmen, E-Mail → in der Liste „Offen“, „gerade eben“ | ✅ |
| Fall bearbeiten | Vorname, E-Mail, Status, Interessenvertretung → in Liste und Fallakte geändert | ✅ |
| Formulare | Informationsgespräch: zwei Felder, „Gespeichert.“, nach erneutem Öffnen vorhanden | ✅ |
| Uploads | PDF mit Umlauten hochgeladen; Download über die API (200, richtiger Name, gleiche Größe); `.txt` abgelehnt; gelöscht nach Rückfrage | ✅ |
| Termine | Termin anlegen und nach Rückfrage löschen | ✅ |
| KFZA | 27 Fragen, Entwurf automatisch gespeichert, „Ergebnisse speichern“ → 1 Auswertung | ✅ |
| Abschließen / Wiederöffnen | Status „Abgeschlossen“, „Fall wieder öffnen …“ → „Aktiv“ | ✅ |
| Fall löschen | Sicherheitsabfrage, Fall verschwindet aus der Liste | ✅ |
| Benutzerverwaltung | Liste, Hinweis „Startpasswort“, neues Startpasswort vergeben | ✅ |
| Passwort ändern | Pflichtseite und Dialog aus der Kopfleiste | ✅ |
| Handbuch | `/handbuch/` lädt (200) | ✅ |
| Mobile Ansicht (390 px) | untere Navigation, Karten | ✅ nach Korrektur, siehe unten |

**Befund:** Auf dem Handy zeigten die Fallkarten Unternehmen und Datum statt Name und Status. Die Ursache war älter als
Angular 22: Die mobile CSS rechnete noch mit einer Checkbox-Spalte, die es nicht mehr gibt. Behoben in `case-list.css`.

**Nicht automatisch geprüft:** die rote Meldung bei falschem Passwort auf der Anmeldeseite. Eine Passwort-Erweiterung im
Test-Browser hat das Formular blockiert. Der Code der Anmeldeseite ist unverändert; beim nächsten Durchlauf von Hand prüfen.
