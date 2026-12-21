# CLAUDE.md – fallakte_frontend

Angular-Frontend der BEM-Fallakte. Backend: `../fallakte_backend` bzw. https://github.com/jfreiheit/fallakte_backend.
Überblick und Start: [README.md](./README.md).

## Arbeitsweise (verbindlich)

- **Erst planen, dann umsetzen:** Vor jeder Aufgabe einen Plan präsentieren und Freigabe abwarten. Rückfragen sind erwünscht.
- Jede Änderung ist eine **User Story** mit Akzeptanzkriterien in [Project 6](https://github.com/users/jfreiheit/projects/6),
  zerlegt in **Sub-Issues**. Pro Sub-Issue ein Branch `feature/<Issue-Nr>-<kurzname>`, Pull Request auf `main` mit „Closes #…“
  (Issues aus dem Backend-Repo: „Closes jfreiheit/fallakte_backend#…“).
- Stories, die Frontend **und** Backend betreffen, liegen im Backend-Repo; Sub-Issues im Repo, in dem gearbeitet wird.
- Eigene PRs dürfen nach grünem Build und dokumentierten Tests selbst gemergt werden (Squash, Branch löschen).
- Immer möglichst **aktuelle Versionen** verwenden.
- Ändert sich etwas für Anwender:innen, wird das **Handbuch** aktualisiert (Zielgruppe nicht technikaffin, einfache Sprache, Screenshots nur mit Demo-Daten).

## Sicherheit

- Das Repo ist **öffentlich** (Open Source, EUPL-1.2). Keine Passwörter, Schlüssel oder echten Personendaten committen – auch nicht in Screenshots.

## Technische Besonderheiten

- **Zoneless Angular (kein zone.js):** Änderungen an normalen (Nicht-Signal-)Feldern in asynchronem Code lösen keine
  Change Detection aus → Signals verwenden oder `ChangeDetectorRef.markForCheck()` aufrufen.
- **Angular 22 (seit #5):** Standard-Change-Detection ist jetzt OnPush. `ng update` hat allen Komponenten
  `changeDetection: ChangeDetectionStrategy.Eager` gegeben (bisheriges Verhalten). Neue Komponenten ebenfalls `Eager`
  setzen oder bewusst OnPush mit Signals schreiben. Change Detection läuft per Timer: Tests mit `vi.useFakeTimers` müssen
  die Uhr vorspulen, sonst wartet `whenStable()` ewig (siehe `stabilMitFalscherUhr` in `kfza-form.spec.ts`).
- `BemCase` nutzt Kurzschlüssel (`v`, `n`, `s`, `d`, `la`, `ab`); das Mapping Backend ↔ Frontend steckt in `services/api.service.ts`.
- API-Basis ist relativ (`/api`): lokal per `proxy.conf.json` an `localhost:3000`, in Produktion per Apache-Reverse-Proxy.
- Das Handbuch existiert derzeit doppelt (`docs/handbuch-fallmanager.md` und `public/handbuch/index.html`); US-08 führt beides auf eine Quelle zusammen.

## Produktion

- `gaw.f4.htw-berlin.de`, Apache liefert `/opt/fallakte/frontend/current` aus. Kein Root-SSH für Claude – Server-Befehle dem Nutzer geben.
- **Deployment automatisch** bei Merge auf `main` (`.github/workflows/ci.yml`): Build/Tests auf GitHub-Runnern, Auslieferung
  durch Self-hosted Runner `gaw-frontend` nach `/opt/fallakte/frontend/releases/<sha>`, Link `current`, Prüfung der ausgelieferten `index.html`.
- Betriebsdoku (Rollback, Server, Wartung): https://github.com/jfreiheit/fallakte_backend/tree/main/docs/betrieb
