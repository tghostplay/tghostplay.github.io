# Design: Fundament (Dashboard-Shell + Storage)

**Datum:** 2026-06-22
**Teilprojekt:** 1 von 3 (Fundament) der Dokument-Editor-Plattform
**Status:** Genehmigt (Design), bereit für Implementierungsplan

---

## 0. Kontext & Zerlegung der Gesamtplattform

Die Gesamtplattform ist eine **statische Website** auf GitHub Pages (kein Backend)
mit drei weitgehend unabhängigen Teilsystemen. Sie wird in drei Teilprojekte
zerlegt, die je einen eigenen Spec→Plan→Umsetzungs-Zyklus bekommen:

1. **Fundament** (dieses Dokument) – Dashboard-Shell, gemeinsamer Header/Navigation,
   Speicherkonzept.
2. **HTML/PDF-Editor** – blockbasiertes WYSIWYG + HTML-Export.
3. **LaTeX-Editor** – Code-Editor + grafischer Formel-Editor.

Reihenfolge: Fundament zuerst, weil beide Editoren davon abhängen.

### Getroffene Rahmenentscheidungen

| Bereich | Entscheidung |
|---|---|
| Tech-Fundament | Vite + Vanilla (TypeScript + Web Components), kein UI-Framework |
| Deployment | GitHub Actions baut mit Vite, published `dist/` nach GitHub Pages |
| Hosting | User-Pages-Site (`tghostplay.github.io`) → Auslieferung an der Wurzel `/`, `base: '/'` |
| Speicher-Backend | Hybrid: Metadaten-Index in `localStorage`, Projektdaten in IndexedDB, gekapselt |
| UI-Sprache | Deutsch |
| Visuelle Richtung | Klar/minimalistisch, hell + dunkel (System-Default), dezente Akzentfarbe |

### Harte Randbedingung

Das Endergebnis muss vollständig auf GitHub Pages laufen. Vite erzeugt einen rein
statischen `dist/`-Ordner; es gibt keinen Server-/Laufzeitanteil. `localStorage` und
IndexedDB laufen im Browser. Der einzige „Server"-Schritt ist der Build in GitHub
Actions.

---

## A. Architektur & Repo-Struktur

**Multi-Page-App** mit Vite – drei echte HTML-Einstiegspunkte, kein Client-Router.
Das entspricht den Spec-Pfaden direkt und hält die Seiten funktional unabhängig
(kein gemeinsamer Laufzeit-Zustand zwischen den Seiten).

```
/
  index.html                  → Dashboard
  html-editor/index.html      → HTML/PDF-Editor (im Fundament nur Skelett)
  latex-editor/index.html     → LaTeX-Editor (im Fundament nur Skelett)
  src/
    shared/
      header.ts               <app-header> Web Component
      storage.ts              Storage-API (Fassade über localStorage + IndexedDB)
      idb.ts                  schlanker IndexedDB-Wrapper
      types.ts                Projekt-Typen, Export-Umschlag-Typen
      theme.ts                Theme-Verwaltung (hell/dunkel/system)
      styles/tokens.css       Design-Tokens (CSS Custom Properties, hell + dunkel)
      styles/base.css         globale Basis-Styles
    dashboard/
      main.ts
      dashboard.css
    html-editor/
      main.ts                 Platzhalter, der den Editor-Vertrag vorführt
    latex-editor/
      main.ts                 Platzhalter, der den Editor-Vertrag vorführt
  vite.config.ts              MPA-Konfiguration (drei Inputs), base '/'
  tsconfig.json
  package.json
  .github/workflows/deploy.yml
```

**Projekt öffnen:** Das Dashboard navigiert zu `/<typ>-editor/?project=<id>`.
Die Editor-Seite liest beim Laden `?project=`, lädt das Projekt über die
Storage-API – oder startet leer, wenn kein Parameter gesetzt ist.

**Deploy-Workflow:** Standard-Pages-Pipeline (`actions/configure-pages`,
Build `npm ci && npm run build`, `actions/upload-pages-artifact` auf `dist/`,
`actions/deploy-pages`). Trigger auf Push nach `main`.

---

## B. Speicher-Schicht & Datenmodell

Eine gekapselte `storage.ts`-Fassade ist die **einzige** Schnittstelle, die beide
Editoren nutzen. Das konkrete Backend (localStorage-Index + IndexedDB-Daten) bleibt
für die Editoren unsichtbar und austauschbar.

### Datenmodell (bewusst zweigeteilt)

**Metadaten** – im `localStorage` unter einem Index-Schlüssel (`doceditor:index`),
als JSON-Array. Synchron lesbar → schnelles Dashboard-Rendering ohne async-Roundtrip.

```ts
interface ProjectMeta {
  id: string;          // UUID
  type: 'html' | 'latex';
  name: string;
  createdAt: number;   // epoch ms
  updatedAt: number;   // epoch ms
}
```

**Projektdaten** – in IndexedDB (Object Store `projects`, Key = `id`).

```ts
interface ProjectRecord {
  id: string;
  type: 'html' | 'latex';
  schemaVersion: number;   // pro Editor-Payload versioniert
  data: unknown;           // editor-spezifischer Payload – für das Fundament
                           // UNDURCHSICHTIG. Definiert den Vertrag, nicht die Interna.
}
```

Der `localStorage`-Index ist ein denormalisierter Metadaten-Cache; die IndexedDB ist
die Quelle der Wahrheit für die Daten. Schreiboperationen halten beide konsistent.
Beim Boot wird bei Inkonsistenz (Index fehlt/weicht ab) der Index aus IndexedDB
rekonstruiert.

### API-Oberfläche (`storage.ts`)

```ts
listProjects(): ProjectMeta[]                          // synchron, aus dem Index
getProject(id: string): Promise<ProjectRecord | null>
createProject(type, name?): Promise<ProjectRecord>     // legt leeren Datensatz an
saveProject(id, data): Promise<void>                   // setzt data, bumpt updatedAt, synct Index
renameProject(id, name): Promise<void>
deleteProject(id): Promise<void>                        // löscht Daten + Index-Eintrag
exportProject(id): Promise<Blob>                        // .json-Umschlag
importProject(file: File): Promise<ProjectMeta>         // validiert, schreibt, neue id
```

**Autosave:** ein debounced-Helper (`createAutosaver(id)`), der `saveProject`
verzögert aufruft. Die Editoren rufen ihn bei Änderungen.

### Generischer Export/Import-Umschlag (Dashboard-Ebene)

Zum Sichern/Weitergeben kompletter Projekte – editor-unabhängig:

```ts
interface ProjectFile {
  format: 'doc-editor-project';
  version: 1;
  project: Omit<ProjectMeta, 'id'>;   // ohne id; Import vergibt neue id
  data: unknown;
}
```

**Abgrenzung:** Die *editor-spezifischen* Exporte – einzelne `.html`-Datei
(HTML-Editor) bzw. `.tex`-Datei (LaTeX-Editor) – gehören in die jeweiligen
Editor-Teilprojekte und sind **nicht** Teil des Fundaments. Das Fundament liefert nur
den generischen `.json`-Projektumschlag.

---

## C. Dashboard & gemeinsame Shell

### `<app-header>` (Web Component, auf allen Seiten)

- Titel/Logo, Link zurück zum Dashboard
- Anzeige des aktuellen Editor-Typs (Dashboard / HTML-Editor / LaTeX-Editor)
- **Theme-Umschalter**: hell / dunkel / system, persistiert in `localStorage`
  (`doceditor:theme`), angewendet via `data-theme` am `<html>` + `prefers-color-scheme`
  für „system". Farben/Abstände als CSS Custom Properties in `tokens.css`.

### Dashboard (`/`)

- **Zwei Editor-Kacheln** (HTML/PDF-Editor, LaTeX-Editor): Name, Kurzbeschreibung,
  Icon, „Neues Projekt"-Button.
- **Liste zuletzt bearbeiteter Projekte**, getrennt nach Editor-Typ, mit relativem
  Zeitstempel der letzten Änderung. Klick öffnet das Projekt im passenden Editor.
- Pro Projekt: öffnen, umbenennen, **exportieren** (`.json`), **zurücksetzen/löschen**
  (Reset-Funktion der Spec).
- Globaler **Import**-Button (`.json`-Projektdatei).
- Dezenter Onboarding-Hinweis („Was kann ich hier tun?").
- „Neues Projekt" legt sofort einen leeren Datensatz an und navigiert hinein
  (erscheint direkt in der Liste; jederzeit löschbar).

---

## D. Editor-Vertrag, Fehlerbehandlung & Tests

### Walking Skeleton (Editor-Platzhalter)

Die beiden Editor-Seiten existieren im Fundament als **minimale Platzhalter**, die
den Vertrag vorführen: Header rendern, `?project=` laden, einen trivialen Payload per
Autosave speichern. Damit ist der gesamte Fluss Ende-zu-Ende testbar:

> anlegen → öffnen → Autosave → erscheint in „zuletzt bearbeitet" → wieder öffnen →
> exportieren → importieren → zurücksetzen

Die echten Editoren (Teilprojekt 2 und 3) ersetzen später nur das Innenleben dieser
Seiten; Vertrag und Storage bleiben unverändert.

### Fehlerbehandlung

| Fall | Verhalten |
|---|---|
| IndexedDB-Quota überschritten | nicht-destruktive Fehlermeldung; In-Memory-Zustand bleibt erhalten |
| localStorage/IndexedDB nicht verfügbar (Private-Mode) | Warnhinweis, dass Autosave evtl. nicht persistiert |
| Defekte/ungültige Importdatei | validieren, ablehnen, verständliche Meldung |
| `?project=<id>` nicht gefunden | Hinweis + Option „neu starten" |
| Index/IndexedDB inkonsistent | Index beim Boot aus IndexedDB rekonstruieren |

### Tests (Vitest + fake-indexeddb, TDD)

- Storage-API: CRUD, Export/Import-Roundtrip, Index-Konsistenz, Quota-Fehlerpfad,
  Index-Rekonstruktion bei Inkonsistenz.
- `<app-header>`: Theme-Umschaltung (hell/dunkel/system) + Persistenz.
- DOM-Integrationstest: Anlegen → Öffnen → Autosave → Liste-Aktualisierung.

---

## Nicht-Ziele (dieses Teilprojekts)

- Keine Editor-Funktionalität (Block-Engine, Formel-Editor) – nur Platzhalter.
- Keine editor-spezifischen Exporte (`.html`, `.tex`) – nur generischer `.json`-Umschlag.
- Kein Login, keine Synchronisation, kein Backend.

## Offene Punkte (für spätere Teilprojekte, hier nur notiert)

- LaTeX-Editor: Ausbaustufe Basis vs. Erweitert (clientseitige Live-Kompilierung) –
  Entscheidung im LaTeX-Teilprojekt.
- Finaler Umfang der LaTeX-Block-Vorlagen – im LaTeX-Teilprojekt.
