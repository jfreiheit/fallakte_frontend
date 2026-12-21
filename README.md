# BEM digital – Fallakte · Frontend

Web-Oberfläche der **BEM-Fallakte**, einer Anwendung für das Betriebliche Eingliederungsmanagement (BEM).
Fallmanager:innen (AF-Coaches) verwalten damit BEM-Fälle, füllen Formulare und den KFZA-Fragebogen aus,
planen Termine und laden Dokumente hoch. Admins verwalten zusätzlich die Benutzerkonten.

Das zugehörige Backend (REST-API) liegt in **[fallakte_backend](https://github.com/jfreiheit/fallakte_backend)**.
Planung und Fortschritt: **[GitHub Project 6](https://github.com/users/jfreiheit/projects/6)**.

📖 **Anwenderhandbuch:** [docs/handbuch-fallmanager.md](./docs/handbuch-fallmanager.md) – in der App ohne Login über die
Anmeldeseite und den Menüpunkt „Hilfe“ erreichbar.

## Technik

| Bereich | Technologie |
|---------|-------------|
| Framework | Angular 22 (Standalone-Komponenten, Signals, **ohne zone.js**) |
| Sprache | TypeScript 6.0 |
| Styling | reines CSS je Komponente, globale Design-Tokens in `src/styles.css` |
| Tests | Vitest 5 mit jsdom (`ng test`) |

Seit Dezember 2026 auf Angular 22 ([US-05](https://github.com/jfreiheit/fallakte_frontend/issues/4)). TypeScript 7 unterstützt
Angular 22 noch nicht (verlangt `>=6.0 <6.1`).

## Lokal starten

Voraussetzungen: Node.js 26 (LTS; mindestens 22.22.3 oder 24.15) und ein laufendes Backend auf `http://localhost:3000`
(siehe [fallakte_backend](https://github.com/jfreiheit/fallakte_backend#lokal-starten)).

```bash
npm install
npm start          # App auf http://localhost:4200, /api wird per proxy.conf.json an :3000 weitergeleitet
npm test           # Unit-Tests
npm run build      # Produktions-Build nach dist/fallakte/browser
```

## Projektstruktur

```
src/styles.css            globale Design-Tokens (Farben, Radien, Schrift)
src/app/app.*             Root-Shell (Layout, Sicht-Umschaltung)
src/app/models/           Datentypen: Fall, Dokument, KFZA, Termin, Benutzer
src/app/services/         api.service (HTTP + Mapping), case.service (zentraler State), auth.service
src/app/interceptors/     hängt das Anmelde-Token an jede API-Anfrage
src/app/components/       je Komponente .ts/.html/.css (Fallliste, Fallakte, Formulare, KFZA, Uploads, Termine, …)
public/handbuch/          Anwenderhandbuch als HTML für die App
docs/                     Anwenderhandbuch (Markdown + Bilder)
```

## Deployment

Jeder Merge auf `main` wird automatisch auf https://gaw.f4.htw-berlin.de ausgeliefert –
siehe [Betriebsdoku im Backend-Repo](https://github.com/jfreiheit/fallakte_backend/blob/main/docs/betrieb/deployment.md).

## Mitarbeiten

Der Ablauf (User Story → Sub-Issue → Feature-Branch → Pull Request) ist in
[`CONTRIBUTING.md`](./CONTRIBUTING.md) beschrieben.

## Lizenz

[EUPL-1.2](./LICENSE) – European Union Public Licence v. 1.2.
