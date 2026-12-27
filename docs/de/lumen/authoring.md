---
id: "de/lumen/authoring"
slug: "/de/docs/lumen/authoring"
title: "Inhalte mit Lumen erstellen"
description: "Erstellen Sie eine Lumen-Seite mit Links, Tabs, ausführbaren Beispielen, mathematischen Formeln und Diagrammen."
locale: "de"
canonicalId: "lumen/authoring"
canonicalSha256: "3fafe58efdbc5dbe"
---

# Inhalte mit Lumen erstellen {#authoring-with-lumen}

Halten Sie das Dokument bereits als statisches HTML nützlich. Fügen Sie dort eine Island hinzu, wo Interaktivität den Lesenden hilft, ein Ergebnis zu prüfen.

## Stabile Routen und Überschriften {#stable-routes-and-headings}

```markdown
---
title: Connection lifecycle
slug: /manual/connections
---
# Connection lifecycle

## Shutdown {#shutdown}

Close the client after the last request.
```

Ein führender Schrägstrich macht `slug` zu einer absoluten Website-Route. Ein relativer Slug wird ausgehend vom Dokumentverzeichnis aufgelöst. Eine `index.md` verwendet ihre übergeordnete Route. `id` benennt das Dokument im Korpus und in der Seitenleiste und ist von der öffentlichen Route getrennt.

Verwenden Sie explizite Überschriften-IDs, wenn andere Seiten oder externe Lesende auf einen Link angewiesen sind. Wiederholte automatische Überschriften erhalten eindeutige numerische Suffixe. Doppelte explizite IDs führen zu Fehlern.

## Eine Quelle, mehrere Lesende {#one-source-multiple-readers}

:::note{title="Vertrag sichtbar halten"}
Geben Sie Zuständigkeit, Voraussetzungen, Fehlerverhalten und Bereinigung direkt neben dem Beispiel an. Die Suche und Agent-Exporte sehen denselben öffentlichen Dokumentbaum.
:::

```markdown
:::note{title="Keep the contract visible"}
State ownership, prerequisites, failure behavior and cleanup next to the example. Search and agent exports see the same public document tree.
:::
```

```mermaid
flowchart LR
  Source[Document source] --> AST[Typed AST]
  AST --> HTML[Static HTML]
  AST --> Search[Local search]
  AST --> Markdown[Markdown mirror]
```

Öffnen Sie **Diagram source** unterhalb der Zeichnung, um die Mermaid-Eingabe anzuzeigen. Es handelt sich um dieselbe Eingabe, die der Browser rendert.

Mermaid-Diagramme verwenden die echte Browser-Engine einschließlich ihrer ELK-Layouts. Statisches HTML behält den lesbaren Diagramm-Quelltext bei. Der Client registriert `MermaidDiagram` und lädt die Engine, sobald die Island sichtbar wird; ungültige Diagramme zeigen einen Fehler an und behalten ihren Quelltext bei. Die gemeinsame Hilfsfunktion ist unter `@omnitron-dev/lumen-ast/diagrams` verfügbar. Sie erfordert ein Browser-DOM für das SVG-Rendering; PDF- und Markdown-Exporte behalten derzeit den Diagramm-Quelltext bei. Setzen Sie Beschriftungen mit Satzzeichen in Anführungszeichen, zum Beispiel `A["Infrastructure (Docker / bare-metal)"]`. Mermaid-Escape-Codes verwenden `#quot;` oder `#40;` ohne ein HTML-Präfix `&`. Auf schmalen Bildschirmen können Sie das Diagramm horizontal scrollen oder seinen Quelltext aufklappen.

## Dateibäume {#file-trees}

Verwenden Sie den integrierten Dateibaum-Block für Verzeichnisstrukturen. Belassen Sie Dateinamen in Inline-Code und Beschreibungen in gewöhnlichem Markdown. Ab Lumen 0.4.8 verwenden Ordner mit untergeordneten Elementen native, per Tastatur bedienbare Ausklapp-Steuerelemente und starten aufgeklappt.

:::filetree{title="my-service/"}
- `src/` — Anwendungsquellcode
  - `main.ts` — Einstiegspunkt
  - `modules/`
    - `users.module.ts` — Feature-Modul
- `package.json` — Abhängigkeiten und Befehle
:::

Kopieren Sie dieses Markdown, um den Baum zu reproduzieren:

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

Der Block wird als statisches HTML gerendert. Verschachtelte Listen, Dateinamen und Anmerkungen bleiben in der Suche sowie in Markdown- und PDF-Exporten lesbar; Dateien sind keine vorgetäuschten Links. Dies ist eine Lumen-Build-Direktive. Prism ResearchEditor bewahrt sie als opaken Quelltext auf; der eigenständige ResearchDocument-Reader meldet eine unbekannte Direktive, anstatt einen Dateibaum zu rendern.

## Selektive React-Islands {#selective-react-islands}

Ein PDX-Widget deklariert literale Props. Der Client-Einstiegspunkt der Website registriert seine React-Komponente bei `LumenShell`; die gemeinsame Portal-Runtime aktiviert sie beim deklarierten Trigger.

```jsx
<ApiExplorer hydrate="load" />
```

Der [API-Explorer](../reference/api-index.mdx) dieser Website ist eine funktionierende Island, die auf einem generierten öffentlichen Export-Inventar basiert. Der Rest des Dokuments bleibt serverseitig gerendert und ohne JavaScript lesbar.

Unterstützte Aktivierungs-Trigger sind `load`, `idle`, `visible` und `interaction`. Props überschreiten über `@omnitron-dev/lumen-ast/islands` eine strikte JSON-Grenze, die von SSR und Browser gemeinsam genutzt wird. Nicht unterstützte Werte, Zyklen und zu große Props schlagen explizit fehl; sie werden nicht stillschweigend in andere Werte konvertiert. Beliebige Dokumentausdrücke sind kein Anwendungscode. Importieren und registrieren Sie Anwendungskomponenten im vertrauenswürdigen Client-Einstiegspunkt.

## Komponenten-Quelltext {#component-source}

Verwenden Sie `ComponentExample` aus `@omnitron-dev/lumen-ui/blocks`, um eine vertrauenswürdige React-Vorschau direkt neben genau dem Modul zu halten, das sie implementiert:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Versionsanforderungen"}
`ComponentExample`, der native Bereich „Source“ und das Steuerelement „Reset“ sind ab Lumen 0.4.8 verfügbar. Die Fehlerisolierung der Vorschau, progressives Syntax-Highlighting und der Einstiegspunkt `@omnitron-dev/lumen-ast/highlight` erfordern Lumen 0.4.9 oder neuer.
:::

„Source“ verwendet ein natives Ausklappelement und bleibt bereits vor der Hydration lesbar. „Reset“ bindet die Vorschau neu ein und lässt den Quelltext dabei geöffnet; ein clientseitiger Render-Fehler bleibt auf die Vorschau beschränkt, sodass „Source“ und „Reset“ weiterhin verfügbar bleiben. Die Kopierfunktion bewahrt den ursprünglichen Text, Kommentare und Zeilenumbrüche. Der [Prism-Katalog](../frontend/prism/components.md) nutzt denselben Rahmen.

`CodeBlock` ergänzt helle und dunkle Syntaxfarben, sobald sein Quelltext sichtbar wird. Dazu wird der browser-sichere Einstiegspunkt `@omnitron-dev/lumen-ast/highlight` verwendet, der `highlightCode` und literale Token-Typen exportiert und die angeforderte Sprachgrammatik bei Bedarf lädt. Der TypeScript-Compiler und Twoslash bleiben außerhalb des Client-Bundles. Unbekannte Sprachen verbleiben als reiner Text; bei einem fehlgeschlagenen Grammatik-Download wird neben dem vollständigen Quelltext ein Status angezeigt.

Ab Version 0.4.12 sind die Syntaxfarben unabhängig von der Systemauslastung. Die Tokenisierung verwendet ein deterministisches Eingabebudget: bis zu 2.500 Zeilen (bei größeren Blöcken die ersten 400), 2.048 Zeichen pro Zeile und insgesamt 131.072 Zeichen. Sie stoppt vor der ersten Zeile, die das Budget überschreitet, und belässt diese Zeile sowie den gesamten nachfolgenden Quelltext als reinen Text. Beim Kopieren bleiben stets der vollständige Original-Quelltext und alle Zeilenenden erhalten.

## Abgeleitete Typen prüfen {#inspect-inferred-types}

Ein `typescript twoslash`-Codeblock fordert eine Analyse vom tatsächlichen TypeScript Language Service an. Das Caret-Zeichen verweist auf das Symbol in der vorhergehenden Zeile:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

Die obige Annotation wird während des Builds dieser Website generiert. Es handelt sich nicht um eine von Hand geschriebene Typangabe. Die Analyse verwendet die mit dem Compiler ausgelieferten Standardbibliotheken in einer eigenständigen virtuellen Datei; sie führt den Code nicht aus und importiert keine Workspace-Abhängigkeiten dieser Website.

## Mathematische Dokumente {#mathematical-documents}

Inline-Mathematik wie $E = mc^2$ und abgesetzte Gleichungen verwenden KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Der Client-Einstiegspunkt dieser Website importiert `@omnitron-dev/prism/components/research/styles.css`, sodass Vite das gemeinsame Mathematik-Stylesheet und dessen Schriftarten zusammen mit den übrigen lokalen Assets veröffentlicht. Ein Schriftarten-CDN ist nicht erforderlich.

Setzen Sie für ein Paper `pdf.paperSections` auf die gewünschten Dokument-IDs oder Quellpfade und führen Sie anschließend Folgendes aus:

```bash
lumen pdf --outDir papers
```

Der Befehl schreibt mithilfe des Offline-Typst-Compilers eine PDF-Datei pro ausgewähltem öffentlichem Dokument. Das Ausgabeverzeichnis ist erforderlich; eine leere öffentliche Auswahl oder ein unbekannter `pdf.paperSections`-Eintrag schlägt vor der Kompilierung fehl. Dokument-IDs bestimmen die PDF-Dateinamen innerhalb dieses Verzeichnisses; absolute Pfade und Pfad-Traversal werden abgelehnt. Nicht unterstützte mathematische Befehle schlagen explizit fehl. HTML-`katexMacros` definieren keine PDF-Makros; Diagrammblöcke behalten ihren Quelltext in der PDF-Ausgabe bei.

Verwenden Sie `lumen types --outDir generated`, um TypeScript-Unions aus öffentlichen Dokument-IDs, Routen und mathematischen Objekt-IDs zu exportieren. Ein absichtlich leerer Korpus erzeugt `never`-Unions. Beide Export-Befehle lehnen Parsing-Fehler ab und ersetzen ihre vollständige vorherige Generierung über den verifizierten Publisher von Lumen. Eine fehlgeschlagene Kompilierung erhält die vorherige Ausgabe. Verwenden Sie für jeden Export ein eigenes Verzeichnis, getrennt von der Ausgabe der statischen Website sowie deren über- oder untergeordneten Verzeichnissen.

Das konfigurierte Quellverzeichnis (standardmäßig `docs`) muss existieren. Es darf leer sein, einschließlich einer Website, die nur Inhalte in `pagesDir` hat; ein explizit konfiguriertes Seitenverzeichnis muss ebenfalls existieren. Ein fehlendes Verzeichnis ist ein Fehler, kein leerer Korpus.

## Ein isoliertes Beispiel ausführen {#run-an-isolated-example}

Dieses JavaScript-Snippet läuft in einem dedizierten Browser-Worker mit einer berechtigungsfreien QuickJS-Runtime. Es hat keinen Zugriff auf Netzwerk, DOM, Dateisystem oder Host-Anmeldeinformationen. Eine Bearbeitung des Snippets ändert nur dieses lokale Beispiel; es wird kein Omnitron-Dienst aufgerufen.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Der obige Editor startet mit dem literalen `code`-Wert aus diesem PDX-Widget:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Führen Sie den ursprünglichen Ausdruck aus, um `[2, 4, 6]` zu erzeugen. Ändern Sie den Multiplikator und führen Sie ihn erneut aus. Setzen Sie den Ausdruck zurück, indem Sie die Seite neu laden. Eine Zeitüberschreitung oder ein ungültiger Ausdruck erscheint im Ergebnisbereich; ein erneuter Durchlauf startet eine frische Ausführung.

## Breite Inhalte lesen {#reading-wide-content}

Code, Tabellen, Diagramme und die API-Symbolliste behalten ihr eigenes natives Scroll-Verhalten bei. Interne Bildlaufleisten bleiben schmal und erscheinen beim Überfahren mit der Maus oder beim Tastaturfokus, ohne das Layout zu verändern. Touch- und Kontrastmodi behalten die native Sichtbarkeit bei. Verwenden Sie die Tab-Taste, um zu einem Codeblock, einer Tabelle oder einem Diagramm zu navigieren, und anschließend die Pfeiltasten zum Scrollen; Dateibäume nutzen ihre vorhandenen Ausklapp-Steuerelemente. Das statische HTML bleibt auch ohne Client-JavaScript nutzbar.

In einer Markdown-Tabelle markiert die Zeile aus Bindestrichen die Spaltenüberschriften. Fügen Sie am Ende einen Doppelpunkt hinzu, um eine numerische Spalte rechtsbündig auszurichten, oder Doppelpunkte an beiden Enden, um sie zu zentrieren. Dieses Handbuch enthält die Korrektur des Lumen-Renderers, die diese Angaben in HTML und PDF beibehält. Die zugehörige Markdown-Kopie behält die ursprüngliche Ausrichtung bei. Sie können die Tabelle in [der Paketliste](../reference/packages.md) einsehen.

## Das Ergebnis überprüfen {#verify-the-result}

Führen Sie während des Schreibens `lumen check` aus, erstellen Sie anschließend das Build und prüfen Sie die tatsächliche Ausgabe. Dass ein Parser ein Widget akzeptiert, ist noch kein Beleg dafür, dass die registrierte Komponente geladen wurde; testen Sie sie in der Produktionsvorschau. Prüfen Sie Tastaturfokus, schmale Viewports und beide Farbthemes.

## Programmatische AST- und UI-Einstiegspunkte {#programmatic-ast-and-ui}

Benutzerdefinierte Build-Tools, Editoren und interaktive Islands können den zugrunde liegenden AST-Compiler und die UI-Primitive direkt nutzen, ohne die CLI über eine Shell aufrufen zu müssen:

```typescript
import {
  parseDocument,
  toHtmlSsr,
  toCleanMarkdown,
  toTypst,
} from '@omnitron-dev/lumen-ast';

const ast = await parseDocument('# Heading {#intro}\n\nInline $E = mc^2$.\n', 'docs/intro.md');
const html = toHtmlSsr(ast);
const markdown = toCleanMarkdown(ast);
const typst = toTypst(ast);
```

| Einstiegspunkt | Wichtige Exporte |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `buildTableOfContents`, `validateFrontmatter`, `createDocumentAccessPredicate`, `LumenMacroRegistry`, `LumenHighlighter` |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger` |


## Siehe auch {#see-also}

- [Architektur und Verifizierungsgrenzen](./architecture.md)
- [Lauffähiges Showcase](./showcase.md)
- [Anwendungsfälle](./use-cases.md)
- [Build dieser Website](./this-site.md)
