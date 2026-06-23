# Design: LaTeX-Editor

**Datum:** 2026-06-23
**Teilprojekt:** 3 von 3 (LaTeX-Editor) der Dokument-Editor-Plattform
**Status:** Genehmigt (Design), bereit für Implementierungsplan
**Baut auf:** Teilprojekt 1 (Fundament) und 2 (HTML-Editor) — beide in `main`

---

## 0. Kontext & Rahmenentscheidungen

Der LaTeX-Editor (`/latex-editor/`) ist ein code-basierter Editor für LaTeX-Dokumente
mit einfügbaren Code-Bausteinen und – als zentralem Feature – einem **grafischen
Formel-Editor**, da LaTeX-Formelsyntax nicht vorausgesetzt wird.

Er baut auf dem Fundament auf und nutzt dessen Bausteine unverändert: Storage-Fassade,
Autosave (`createAutosaver`), `<app-header>`, Theme, und den Boot-Vertrag
`bootEditorPage(type, renderContent)` (`EditorRenderer`). Der opake `data`-Payload
eines Projekts mit `type: 'latex'` trägt den `.tex`-Quelltext.

| Bereich | Entscheidung |
|---|---|
| Vorschau-Stufe | **Basis**: Live-Formelvorschau (MathLive); Gesamtdokument extern (pdflatex/xelatex) nach Export, **nicht** im Browser kompiliert |
| Code-Editor | **CodeMirror 6** (Highlighting, Zeilennummern, Klammer-Matching) |
| Formel-Editor | **MathLive** (`<math-field>`: visuelle Eingabe → LaTeX, Live-Rendering, Rückübersetzung) |
| Export | **`.tex`-only** (kein Bündeln referenzierter Bild-Assets in dieser Version) |
| Baustein-Umfang | Voller Satz laut Funktionsbeschreibung |
| Neue Abhängigkeiten | `codemirror`, `@codemirror/legacy-modes`, `mathlive` (KaTeX entfällt – MathLive deckt Eingabe + Vorschau ab) |

### Harte Randbedingungen (vom Fundament geerbt)

- Rein statisch auf GitHub Pages; kein Backend. Die WASM-Live-Kompilierung ist
  bewusst **nicht** Teil dieser Version.
- UI-Texte Deutsch, Code-Bezeichner Englisch.
- Persistenz ausschließlich über die Storage-Fassade des Fundaments; kein direkter
  localStorage/IndexedDB-Zugriff aus dem Editor.
- TDD, DRY, YAGNI; Vitest + happy-dom; `npm run typecheck` + Tests müssen grün sein
  (CI gated beides vor dem Build).

---

## A. Datenmodell (`data`-Payload für Typ `latex`)

Ein LaTeX-Dokument ist im Kern Text (der `.tex`-Quelltext):

```ts
interface LatexDoc {
  docVersion: 1;
  source: string;
}
```

`loadSource(data: unknown): string` ist tolerant:
- `LatexDoc` → `data.source`
- blanker String (vom alten Platzhalter gespeichert) → als `source` übernehmen
- ungültig/leer → Default-Gerüst (`emptyDoc().source`)

Autosave speichert `{ docVersion: 1, source }`. Das gesamte `LatexDoc` ist der opake
`ProjectRecord.data`.

## B. Modulstruktur (`src/latex-editor/`)

Bewusst so geschnitten, dass die **Logik bibliotheksunabhängig und testbar** ist;
CodeMirror/MathLive docken nur dünn an.

| Datei | Verantwortung |
|---|---|
| `model.ts` | `LatexDoc`-Typ, `emptyDoc()` (Default-Gerüst), `isLatexDoc`, `loadSource` |
| `snippets.ts` | Liste der Code-Bausteine als reine Daten: `Array<{ id; label; code }>` |
| `formula/wrap.ts` | reine Logik: `wrapFormula(latex, mode)`, `stripDelimiters(text)` |
| `editor.ts` | CodeMirror-6-Wrapper über `source`; `getSource`/`setSource`/`insertAtCursor`/`replaceSelection`/`getSelection`; Änderungen → Autosave-Callback |
| `palette.ts` | `mountPalette(container, snippets, onInsert)` — Klick ruft `onInsert(code)` |
| `formula/mathfield.ts` | dünner Loader/Setup für MathLive (Web Component registrieren) |
| `formula/formulaModal.ts` | Modal mit `<math-field>`; öffnet leer oder mit LaTeX; ruft `onInsert(wrapped)` |
| `latexEditor.ts` | Verdrahtung + Layout; `renderLatexEditor: EditorRenderer` |
| `latexEditor.css` | Styles |
| `main.ts` | Entry: `bootEditorPage('latex', renderLatexEditor)` |

Layout: zwei Spalten — **Palette** links, **Editor** rechts; darüber eine Toolbar
mit „Formel einfügen/bearbeiten", „Als .tex exportieren", „.tex importieren";
unter dem gemeinsamen `<app-header>`.

## C. Grafischer Formel-Editor (zentrales Feature)

- Modal mit MathLive-`<math-field>`. MathLive liefert **visuelle Eingabe**
  (Brüche, Wurzeln, Exponenten/Indizes, Summen/Integrale, griechische Buchstaben,
  Matrizen, Pfeile – eigene virtuelle Tastatur) **und** live gerendertes
  Mathematik-Rendering in einem Element. KaTeX ist für die Basis-Stufe daher nicht
  nötig.
- **Einfügen:** Modal leer öffnen, Formel visuell bauen; bei Bestätigung wird
  `mathfield.value` (LaTeX) gelesen und via `wrapFormula(latex, mode)` als inline
  `$…$` oder display `\[…\]` (Umschalter im Modal) an der Cursorposition eingesetzt
  (`onInsert`).
- **Bearbeiten / Rückübersetzung:** ist im Code-Editor eine Formel **selektiert**,
  öffnet „Formel bearbeiten" das Modal mit deren LaTeX (Delimiter via
  `stripDelimiters` entfernt) als Startwert; bei Bestätigung wird die Selektion
  ersetzt. Selektions-basiert statt fragiler Cursor-Kontext-Erkennung – robust und
  testbar.

### Reine Formel-Logik (`formula/wrap.ts`)

```ts
type FormulaMode = 'inline' | 'display';
wrapFormula(latex: string, mode: FormulaMode): string
  // 'inline'  → `$<latex>$`
  // 'display' → `\[<latex>\]`
stripDelimiters(text: string): { latex: string; mode: FormulaMode | 'raw' }
  // erkennt $…$, \(…\), \[…\], $$…$$ und gibt inneren LaTeX + Modus zurück
```

## D. Code-Bereich & Palette

- **CodeMirror 6** mit `basicSetup` (Zeilennummern, Klammer-Matching, History,
  etc.) + `stex`-Modus aus `@codemirror/legacy-modes` (via
  `StreamLanguage.define(stex)`) für LaTeX-Highlighting. Manuelles Tippen jederzeit
  möglich.
- **Palette (voller Satz):** Dokumentgerüst (`\documentclass{article}` …
  `\begin{document}` … `\end{document}`), `\section`, `\subsection`, `itemize`,
  `tabular`, `figure`, `quote`, `equation`, `align`, `matrix`, `\ref`, `\cite`.
  Klick fügt den Snippet an der Cursorposition ein.

## E. Boot, Export/Import

- `renderLatexEditor` lädt `source` via `loadSource(record.data)`, baut das Layout,
  erzeugt den CodeMirror-Editor, mountet die Palette und verdrahtet Formel-Button +
  Autosave (`editor`-Änderung → `autosaver.schedule({ docVersion: 1, source })`).
- **Export:** `.tex`-Datei herunterladen (`downloadTex(source, filename)`,
  Dateiname aus dem Projektnamen sanitisiert).
- **Import:** `.tex`-Datei einlesen → `editor.setSource(text)`. (Der generische
  Projekt-`.json`-Import bleibt im Dashboard.)
- Ersetzt den LaTeX-Platzhalter in `src/latex-editor/main.ts`.

## F. Fehlerbehandlung

| Fall | Verhalten |
|---|---|
| `record.data` ungültig/leer | Default-Gerüst laden |
| `record.data` alter blanker String | als `source` übernehmen |
| MathLive lädt/initialisiert nicht | Formel-Button degradiert (Hinweis); Code-Editor bleibt voll nutzbar |
| `.tex`-Import nicht lesbar | Hinweis, Editor-Inhalt bleibt unverändert |
| Autosave-Fehler (Quota) | nicht-destruktiv (Autosaver loggt bereits) |

## G. Tests (Vitest + happy-dom, TDD)

Schwerpunkt auf **reiner, bibliotheksunabhängiger Logik**:
- `model`: `emptyDoc`-Gerüst, `isLatexDoc`, `loadSource` (LatexDoc / blanker String /
  Junk → Default).
- `snippets`: Liste nicht leer; ausgewählte Snippets enthalten die erwarteten
  `\begin{…}`/Befehle.
- `formula/wrap`: `wrapFormula` inline/display; `stripDelimiters` für `$…$`,
  `\[…\]`, `$$…$$`, roh.
- `palette`: `mountPalette` rendert je Snippet einen Button; Klick ruft `onInsert`
  mit dem Snippet-Code (über die Callback-Schnittstelle, ohne CodeMirror).

**Bibliotheks-Integration (CodeMirror, MathLive):** Beide rendern layout-abhängig.
Ihre Integration wird – soweit happy-dom es trägt – dünn getestet (z. B. CodeMirror
`getSource`/`insertAtCursor` über eine konstruierte View; MathLive nur Setup), und
ansonsten über `npm run build` + manuellen Lauf verifiziert. Die Kernlogik
(`wrap`, `snippets`, `model`, `palette`) ist bewusst davon entkoppelt und voll
getestet. Falls happy-dom CodeMirror/MathLive nicht konstruieren kann, wird die
betroffene Integration nur über Build/Lauf abgesichert (im Plan als Risiko vermerkt).

---

## Nicht-Ziele (dieses Teilprojekts)

- Keine clientseitige LaTeX-Kompilierung im Browser (Basis-Stufe; Gesamtdokument
  wird lokal kompiliert).
- Kein vollständiger Paketmanager; Beschränkung auf den vereinbarten Baustein-Satz.
- Kein Bündeln referenzierter Bild-Assets beim `.tex`-Export (spätere Erweiterung).
- Keine Kollaboration / Mehrnutzer-Bearbeitung.

## Offene Punkte / spätere Erweiterungen

- Ausbaustufe „Erweitert" (WASM-Live-Kompilierung) als späteres Upgrade.
- KaTeX für ein read-only Gesamtdokument-Mathematik-Rendering (erst mit einer
  Doku-Vorschau sinnvoll).
- `.tex`-Export mit referenzierten Bild-Assets.
