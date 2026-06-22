# Design: HTML/PDF-Editor

**Datum:** 2026-06-22
**Teilprojekt:** 2 von 3 (HTML/PDF-Editor) der Dokument-Editor-Plattform
**Status:** Genehmigt (Design), bereit für Implementierungsplan
**Baut auf:** Teilprojekt 1 (Fundament) — bereits in `main`

---

## 0. Kontext & Rahmenentscheidungen

Der HTML/PDF-Editor (`/html-editor/`) ist das visuelle, blockbasierte Werkzeug
zum Zusammensetzen eines Dokuments, das als **eigenständige HTML-Datei** exportiert
wird. Die Umwandlung in PDF erfolgt **außerhalb der Seite**, lokal mit WeasyPrint.

Er baut auf dem Fundament auf und nutzt dessen Bausteine unverändert:
Storage-Fassade (`getProject`/`saveProject`/…), Autosave (`createAutosaver`),
`<app-header>`, Theme. Der opake `data`-Payload eines Projekts mit `type: 'html'`
trägt das Block-Dokument dieses Editors.

| Bereich | Entscheidung |
|---|---|
| Block-Engine | Eigene Vanilla-Engine (kein GrapesJS), typisiertes JSON-Block-Modell |
| Baustein-Umfang | Voller Satz laut Funktionsbeschreibung (inkl. Tabelle + Kopf-/Fußzeile) |
| Text-Formatierung | Auf Block-Ebene (Klartext pro Baustein; Styling übers Eigenschaften-Panel) |
| Stack | Vanilla TS + Web Components/DOM, keine neuen Frameworks |
| Export-Ziel | WeasyPrint-taugliches, rein statisches HTML/CSS (kein JS) |

### Harte Randbedingungen (vom Fundament geerbt)

- Rein statisch auf GitHub Pages; kein Backend.
- UI-Texte Deutsch, Code-Bezeichner Englisch.
- Persistenz ausschließlich über die Storage-Fassade des Fundaments
  (localStorage-Index + IndexedDB); kein direkter Storage-Zugriff aus dem Editor.
- TDD, DRY, YAGNI; Vitest + happy-dom; `npm run typecheck` + Tests müssen grün sein
  (CI gated beides vor dem Build).

---

## A. Datenmodell (der `data`-Payload für Typ `html`)

Ein Dokument besteht aus einer Seiten-Konfiguration und einer geordneten
Baustein-Liste. Das gesamte `HtmlDoc` ist der opake `data`-Payload des
`ProjectRecord`.

```ts
interface HtmlDoc {
  docVersion: 1;          // erlaubt spätere Migration
  page: PageConfig;
  blocks: Block[];
}

interface PageConfig {
  size: 'A4' | 'Letter' | 'A5';
  margin: { top: number; right: number; bottom: number; left: number }; // mm
  header?: { text: string; align: 'left' | 'center' | 'right' };
  footer?: { text: string; align: 'left' | 'center' | 'right'; showPageNumber: boolean };
}

type Align = 'left' | 'center' | 'right' | 'justify';

interface BlockStyle {
  fontSize?: number;      // pt
  color?: string;         // hex
  align?: Align;
  marginTop?: number;     // mm
  marginBottom?: number;  // mm
  padding?: number;       // mm
  border?: { width: number; style: 'solid' | 'dashed'; color: string };
}

type Block =
  | { id: string; type: 'heading'; level: 1 | 2 | 3 | 4; text: string; style: BlockStyle }
  | { id: string; type: 'paragraph'; text: string; style: BlockStyle }
  | { id: string; type: 'image'; src: string /* data:-URL */; alt: string; widthPct?: number; style: BlockStyle }
  | { id: string; type: 'table'; rows: string[][]; headerRow: boolean; style: BlockStyle }
  | { id: string; type: 'list'; ordered: boolean; items: string[]; style: BlockStyle }
  | { id: string; type: 'divider'; style: BlockStyle }
  | { id: string; type: 'spacer'; height: number /* mm */ }
  | { id: string; type: 'pagebreak' };
```

- Jeder Block hat eine `id` (für Auswahl, Drag-&-Drop, Schlüssel beim Rendern).
- **Kopf-/Fußzeile** ist Teil von `PageConfig` (kein Baustein), weil sie sich in
  `@page`-Margin-Boxen übersetzt.
- Text in `heading`/`paragraph` und Zellen/Items in `table`/`list` ist **Klartext**
  (keine Inline-Marks in dieser Version).

## B. Modulstruktur (`src/html-editor/`)

Kleine, fokussierte Einheiten mit klaren Grenzen:

| Datei | Verantwortung |
|---|---|
| `model.ts` | Typen, Defaults, `createBlock(type)`, leeres Default-`HtmlDoc` |
| `state.ts` | Single Source of Truth: hält `HtmlDoc` + Auswahl; Mutationen (Block add/move/duplicate/delete/update, Style-Update, Page-Update); benachrichtigt Abonnenten; verdrahtet Autosave |
| `canvas.ts` | WYSIWYG-Fläche: Seitenrahmen (Größe/Ränder), Baustein-Rendering, Auswahl, Drag-&-Drop-Reihenfolge, Kontextmenü (duplizieren/löschen) |
| `blocks.ts` | Pro Baustein eine Editor-Render-Funktion (Text/Überschrift via `contenteditable` Klartext; Bild-Upload; Tabelle/Liste editierbar) |
| `palette.ts` | Baustein-Palette (Klick/Drag zum Einfügen an Cursor-/Auswahlposition) |
| `properties.ts` | Eigenschaften-Panel: Style-Regler (Schriftgröße, Farbe, Ausrichtung, Abstände, Rahmen) + baustein-spezifische Felder; für „Seite" die `PageConfig` |
| `export/htmlExport.ts` | Serialisiert `HtmlDoc` → eine eigenständige HTML-Datei; Download |
| `htmlEditor.ts` | Bootet den Editor: Layout (Palette \| Canvas \| Eigenschaften), Verdrahtung von `state`, Export-Button |

Layout der Oberfläche: drei Spalten — **Palette** links, **Canvas** Mitte,
**Eigenschaften** rechts; unter dem gemeinsamen `<app-header>`.

## C. Integration ins Fundament (kleiner, gezielter Refactor)

Heute rendert der geteilte `bootEditorPage('html')` (`src/shared/editorPage.ts`)
einen Textarea-Skeleton. Er wird zu einem **dünnen Lader mit Render-Callback**
generalisiert:

```ts
// neue Signatur (sinngemäß)
bootEditorPage(type: EditorType, renderContent: EditorRenderer, root?): Promise<void>
```

`bootEditorPage` übernimmt weiterhin: `initTheme`, Projekt laden, Fallbacks
(kein/falsches Projekt → deutsche Meldung + Link zum Dashboard), `<app-header>`.
Den Inhalt rendert der übergebene `renderContent`-Callback, der Zugriff auf
`{ id, record, meta }` und einen **Autosaver** bekommt (vom Lader erzeugt), sodass
jeder Editor speichert, ohne die Lade-/Fallback-Logik zu duplizieren.

- `src/html-editor/main.ts` übergibt den Block-Editor-Renderer (`htmlEditor.ts`).
- `src/latex-editor/main.ts` behält bis Teilprojekt 3 den bestehenden
  Textarea-Renderer (als kleiner Default-/Platzhalter-Renderer extrahiert).

Dies ist eine gezielte Verbesserung am Code, in dem wir ohnehin arbeiten — die
geteilte Shell bleibt DRY.

## D. WeasyPrint-Export (Kern-Feature)

`export/htmlExport.ts` erzeugt eine **einzelne, in sich geschlossene HTML-Datei**:

- **CSS vollständig inline** in einem `<style>` im `<head>`; **kein JavaScript**;
  keine externen Ressourcen.
- `@page { size: <A4|Letter|A5>; margin: <top> <right> <bottom> <left>; }` aus
  `PageConfig`.
- Kopf-/Fußzeile über CSS-Paged-Media-Margin-Boxen
  (`@page { @top-<align> { content: "…" } @bottom-<align> { content: "… " counter(page) } }`),
  Seitenzahl via `counter(page)` (von WeasyPrint unterstützt).
- Seitenumbruch-Baustein → `break-before: page;` (plus `page-break-before: always;`
  für Kompatibilität).
- Bilder als `data:`-base64 eingebettet.
- Layout per **Block/Inline/Tabelle/einfachem Flex** — **kein CSS-Grid**
  (von WeasyPrint nur eingeschränkt unterstützt).
- Block-Styles (`BlockStyle`) werden zu inline-`style`-Attributen bzw. generierten
  Regeln; Einheiten konsistent (pt für Schrift, mm für Abstände/Ränder).
- Download als `.html`. Die PDF-Konvertierung macht der Nutzer lokal mit
  WeasyPrint — **nicht** auf der Seite.

Der Export ist eine reine Funktion `HtmlDoc → string`, damit er vollständig und
deterministisch testbar ist; der Download-Teil ist davon getrennt.

## E. Bearbeitungs-Interaktion

- **Text/Überschrift:** `contenteditable`, Inhalt als Klartext (`textContent`)
  gespeichert; `input` → Autosave (debounced).
- **Bild:** Upload per Datei-Input → `FileReader` → base64-`data:`-URL in `src`.
- **Tabelle:** Zellen als `contenteditable`; Zeilen/Spalten über das
  Eigenschaften-Panel hinzufügen/entfernen; `headerRow` umschaltbar.
- **Liste:** Items editierbar; hinzufügen/entfernen; geordnet/ungeordnet umschaltbar.
- **Auswahl:** Klick auf einen Baustein wählt ihn (Hervorhebung); das
  Eigenschaften-Panel zeigt seine Einstellungen. Klick auf „Seite" zeigt
  `PageConfig`.
- **Anordnen:** Drag-&-Drop zum Umsortieren; Kontextmenü/Buttons für
  Duplizieren und Löschen.
- **Styles** werden im Canvas als inline-`style` gespiegelt, sodass der Editor das
  spätere Export-Layout direkt zeigt (WYSIWYG).

## F. Fehlerbehandlung

| Fall | Verhalten |
|---|---|
| `record.data` fehlt/leer (neues Projekt) | leeres Default-`HtmlDoc` erzeugen |
| unbekannte/zukünftige `docVersion` oder kaputte Struktur | auf leeres Default-Dokument zurückfallen (keine Korruption), Hinweis anzeigen |
| sehr großes Bild (über Schwellwert) | Warnhinweis (bläht Export & IndexedDB), Upload aber zulassen |
| Export bei leerem Dokument | trotzdem valides, leeres HTML-Gerüst |
| Autosave-Fehler (Quota) | nicht-destruktiv: In-Memory-Zustand bleibt, Hinweis (Autosaver loggt bereits) |

## G. Tests (Vitest + happy-dom, TDD)

- `model`: Defaults, `createBlock(type)` je Typ, leeres Default-Dokument.
- `state`: jede Mutation (add/move/duplicate/delete/update Block, Style-Update,
  Page-Update), Auswahl-Logik, Autosave-Verdrahtung (debounced Save mit dem
  aktuellen Doc).
- `htmlExport` (Schwerpunkt): je Baustein-Typ → erwartetes sauberes HTML/CSS;
  `@page`-Regeln aus `PageConfig` inkl. Kopf-/Fußzeile + `counter(page)`;
  base64-Bild eingebettet; Seitenumbruch → `break-before: page`; **kein** `<script>`,
  **kein** `grid`; Round-Trip-Stabilität.
- `properties`: Änderungen am Panel aktualisieren `state` und Canvas.
- Round-Trip: `HtmlDoc` → `saveProject` → `getProject` → identisches Dokument.
- DOM-Integration: Baustein aus Palette einfügen → erscheint im Canvas → auswählen
  → Eigenschaft ändern → im Canvas sichtbar.

---

## Nicht-Ziele (dieses Teilprojekts)

- Keine PDF-Erzeugung/-Konvertierung im Browser (bleibt lokal bei WeasyPrint).
- Keine Inline-Rich-Text-Formatierung (Fett/Kursiv innerhalb eines Absatzes) —
  bewusst spätere Erweiterung.
- Kein GrapesJS / kein fremdes Block-Framework.
- Keine Änderungen am LaTeX-Editor (bleibt Platzhalter bis Teilprojekt 3).

## Offene Punkte / spätere Erweiterungen

- Inline-Marks (Fett/Kursiv/Link) als konstruierte Erweiterung des Datenmodells.
- Undo/Redo (in dieser Version nicht enthalten; `state` ist so gebaut, dass es
  später ergänzbar bleibt).
- Weitere Seitenformate / Spaltenlayouts.
