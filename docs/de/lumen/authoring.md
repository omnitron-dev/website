---
id: "de/lumen/authoring"
slug: "/de/docs/lumen/authoring"
title: "Inhalte mit Lumen verfassen"
description: "Erstellen Sie eine Lumen-Seite mit Links, Tabs, ausführbaren Beispielen, Mathematik und Diagrammen."
locale: "de"
canonicalId: "lumen/authoring"
canonicalSha256: "335686912b764c63"
---

# Inhalte mit Lumen verfassen {#authoring-with-lumen}

Halten Sie das Dokument als statisches HTML nutzbar. Fügen Sie dort eine Island hinzu, wo Interaktion dabei hilft, ein Ergebnis zu untersuchen.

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

Ein führender Schrägstrich macht `slug` zu einer absoluten Website-Route. Ein relativer Slug wird ausgehend vom Dokumentverzeichnis aufgelöst. Eine `index.md` verwendet ihre übergeordnete Route. `id` benennt das Dokument im Korpus und in der Seitenleiste; dies ist von der öffentlichen Route getrennt.

Verwenden Sie explizite Überschriften-IDs, wenn andere Seiten oder externe Reader auf einen Link angewiesen sind. Wiederholte automatische Überschriften erhalten eindeutige numerische Suffixe. Doppelte explizite IDs führen zu Fehlern.

## Eine Quelle, mehrere Reader {#one-source-multiple-readers}

:::note{title="Den Vertrag sichtbar halten"}
Geben Sie Zuständigkeit, Voraussetzungen, Fehlerverhalten und Cleanup direkt neben dem Beispiel an. Such- und Agent-Exporte sehen denselben öffentlichen Dokumentbaum.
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

Öffnen Sie **Diagrammquelle** unterhalb der Zeichnung, um die Mermaid-Eingabe zu sehen. Es ist dieselbe Eingabe, die der Browser rendert.

Mermaid-Diagramme verwenden die echte Browser-Engine einschließlich ihrer ELK-Layouts. Statisches HTML behält den lesbaren Diagramm-Quellcode bei. Der Client registriert `MermaidDiagram` und lädt die Engine, sobald die Island sichtbar wird; ungültige Diagramme zeigen einen Fehler an und behalten ihren Quellcode bei. Der gemeinsame Helper ist über `@omnitron-dev/lumen-ast/diagrams` verfügbar. Er erfordert ein Browser-DOM für das SVG-Rendering; PDF- und Markdown-Exporte behalten derzeit den Diagramm-Quellcode bei. Setzen Sie Beschriftungen mit Satzzeichen in Anführungszeichen, zum Beispiel `A["Infrastructure (Docker / bare-metal)"]`. Mermaid-Escape-Codes verwenden `#quot;` oder `#40;` ohne ein HTML-Präfix `&`. Scrollen Sie das Diagramm auf schmalen Bildschirmen horizontal oder klappen Sie dessen Quellcode aus.

## Dateibäume {#file-trees}

Verwenden Sie den integrierten Dateibaum-Block für Verzeichnisstrukturen. Setzen Sie Dateinamen in Inline-Code und Beschreibungen in normales Markdown. Ab Lumen 0.4.8 verwenden Ordner mit untergeordneten Elementen native, per Tastatur bedienbare Disclosure-Steuerelemente und starten ausgeklappt.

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

Der Block wird als statisches HTML gerendert. Verschachtelte Listen, Dateinamen und Anmerkungen bleiben in Such-, Markdown- und PDF-Exporten lesbar; Dateien sind keine Schein-Links. Dies ist eine Lumen-Build-Direktive. Prism ResearchEditor behält sie als opaken Quellcode bei; der eigenständige ResearchDocument-Reader meldet eine unbekannte Direktive, anstatt einen Dateibaum zu rendern.

## Selektive React-Islands {#selective-react-islands}

Ein PDX-Widget deklariert literale Props. Der Client-Einstiegspunkt der Website registriert seine React-Komponente bei `LumenShell`; die gemeinsame Portal-Runtime aktiviert sie beim deklarierten Trigger.

```jsx
<ApiExplorer hydrate="load" />
```

Der [API-Explorer](../reference/api-index.mdx) dieser Website ist eine funktionierende Island, die auf einem generierten öffentlichen Export-Inventar basiert. Der Rest des Dokuments bleibt serverseitig gerendert und ohne JavaScript lesbar.

Unterstützte Aktivierungstrigger sind `load`, `idle`, `visible` und `interaction`. Props überschreiten eine strikte JSON-Grenze, die von SSR und dem Browser über `@omnitron-dev/lumen-ast/islands` geteilt wird. Nicht unterstützte Werte, Zyklen und zu große Props schlagen explizit fehl; sie werden nicht stillschweigend in andere Werte umgewandelt. Beliebige Dokumentausdrücke sind kein Anwendungscode. Importieren und registrieren Sie Anwendungskomponenten im vertrauenswürdigen Client-Einstiegspunkt.

## Komponenten-Quellcode {#component-source}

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
`ComponentExample`, das native Source-Disclosure und das Reset-Steuerelement sind ab Lumen 0.4.8 verfügbar. Die Fehlerisolierung der Vorschau, progressives Syntax-Highlighting und der Einstiegspunkt `@omnitron-dev/lumen-ast/highlight` erfordern Lumen 0.4.9 oder neuer.
:::

Source verwendet ein natives Disclosure-Element und bleibt bereits vor der Hydration lesbar. Reset hängt die Vorschau neu ein (Remount) und hält dabei den Quellcode geöffnet; ein clientseitiger Renderfehler bleibt auf die Vorschau beschränkt, sodass Source und Reset verfügbar bleiben. Die Kopierfunktion behält den ursprünglichen Text, Kommentare und Zeilenumbrüche bei. Der [Prism-Katalog](../frontend/prism/components.md) verwendet denselben Rahmen.

`CodeBlock` fügt helle und dunkle Syntaxfarben hinzu, sobald sein Quellcode sichtbar wird. Es verwendet den browsersicheren Einstiegspunkt `@omnitron-dev/lumen-ast/highlight`, der `highlightCode` sowie literale Token-Typen exportiert und die angeforderte Sprachgrammatik bei Bedarf nachlädt. Der TypeScript-Compiler und Twoslash bleiben außerhalb des Client-Bundles. Unbekannte Sprachen bleiben Klartext; ein fehlgeschlagener Grammatik-Download zeigt einen Status neben dem vollständigen Quellcode an.

Ab 0.4.12 sind Syntaxfarben unabhängig von der Systemlast. Die Tokenisierung verwendet ein deterministisches Eingabebudget: bis zu 2.500 Zeilen (die ersten 400 bei größeren Blöcken), 2.048 Zeichen pro Zeile und insgesamt 131.072 Zeichen. Sie stoppt vor der ersten Zeile, die das Budget überschreitet, und belässt diese Zeile sowie den gesamten nachfolgenden Quellcode als Klartext. Beim Kopieren bleiben stets der vollständige Originalquellcode und die Zeilenenden erhalten.

## Abgeleitete Typen inspizieren {#inspect-inferred-types}

Ein `typescript twoslash`-Codeblock fordert eine Analyse vom tatsächlichen TypeScript Language Service an. Das Caret-Zeichen verweist auf das Symbol in der vorhergehenden Zeile:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

Die obige Annotation wird während des Builds dieser Website generiert. Es handelt sich nicht um ein handgeschriebenes Typ-Label. Die Analyse verwendet die mitgelieferten Standardbibliotheken des Compilers in einer eigenständigen virtuellen Datei; sie führt den Code nicht aus und importiert keine Workspace-Abhängigkeiten dieser Website.

## Mathematische Dokumente {#mathematical-documents}

Inline-Mathematik wie $E = mc^2$ und abgesetzte Gleichungen verwenden KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Der Client-Einstiegspunkt dieser Website importiert `@omnitron-dev/prism/components/research/styles.css`, sodass Vite das gemeinsame Mathematik-Stylesheet und seine Schriftarten zusammen mit den anderen lokalen Assets veröffentlicht. Es ist kein Font-CDN erforderlich.

Für ein Paper setzen Sie `pdf.paperSections` auf die gewünschten Dokument-IDs oder Quellpfade und führen dann Folgendes aus:

```bash
lumen pdf --outDir papers
```

Der Befehl schreibt mithilfe des Offline-Typst-Compilers eine PDF-Datei pro ausgewähltem öffentlichem Dokument. Das Ausgabeverzeichnis ist erforderlich; eine leere öffentliche Auswahl oder ein unbekannter Eintrag in `pdf.paperSections` schlägt vor der Kompilierung fehl. Dokument-IDs bestimmen die PDF-Dateinamen innerhalb dieses Verzeichnisses; absolute Pfade und Path-Traversal werden abgelehnt. Nicht unterstützte mathematische Befehle schlagen explizit fehl. Die `katexMacros` für HTML definieren keine PDF-Makros; Diagrammblöcke behalten ihren Quellcode in der PDF-Ausgabe bei.

Verwenden Sie `lumen types --outDir generated`, um TypeScript-Unions öffentlicher Dokument-IDs, Routen und mathematischer Objekt-IDs zu exportieren. Ein absichtlich leerer Korpus erzeugt `never`-Unions. Beide Exportbefehle lehnen Parsing-Fehler ab und ersetzen ihre vollständige vorherige Generierung über den verifizierten Publisher von Lumen. Eine fehlgeschlagene Kompilierung behält die vorherige Ausgabe bei. Verwenden Sie für jeden Export ein eigenes Verzeichnis, getrennt von der Ausgabe der statischen Website sowie deren über- oder untergeordneten Verzeichnissen.

Das konfigurierte Quellverzeichnis (standardmäßig `docs`) muss existieren. Es darf leer sein, einschließlich einer Website, die nur Inhalte in `pagesDir` hat; ein explizit konfiguriertes Pages-Verzeichnis muss ebenfalls existieren. Ein fehlendes Verzeichnis ist ein Fehler, kein leerer Korpus.

## Ein isoliertes Beispiel ausführen {#run-an-isolated-example}

Dieses JavaScript-Snippet läuft in einem dedizierten Browser-Worker mit einer fähigkeitsfreien (capability-free) QuickJS-Runtime. Es hat keinen Zugriff auf Netzwerk, DOM, Dateisystem oder Host-Anmeldeinformationen. Das Bearbeiten des Snippets ändert nur dieses lokale Beispiel; es ruft keinen Omnitron-Dienst auf.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Der obige Editor startet mit dem literalen `code`-Wert aus diesem PDX-Widget:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Führen Sie den ursprünglichen Ausdruck aus, um `[2, 4, 6]` zu erzeugen. Ändern Sie den Multiplikator und führen Sie ihn erneut aus. Setzen Sie den Ausdruck zurück, indem Sie die Seite neu laden. Ein Timeout oder ein ungültiger Ausdruck erscheint im Ergebnisbereich; eine nachfolgende Ausführung startet einen neuen Durchlauf.

## Breite Inhalte lesen {#reading-wide-content}

Code, Tabellen, Diagramme und die API-Symbolliste behalten ihr eigenes natives Scrolling bei. Interne Scrollbalken bleiben schmal und werden bei Hover oder Tastaturfokus sichtbar, ohne das Layout zu verändern. Touch- und Kontrastmodi behalten die native Sichtbarkeit bei. Verwenden Sie die Tab-Taste, um zu einem Codeblock, einer Tabelle oder einem Diagramm zu gelangen, und dann die Pfeiltasten zum Scrollen; Dateibäume nutzen ihre bestehenden Disclosure-Steuerelemente. Das statische HTML bleibt auch ohne clientseitiges JavaScript nutzbar.

In einer Markdown-Tabelle markiert die Zeile aus Bindestrichen die Spaltenüberschriften. Fügen Sie einen nachgestellten Doppelpunkt hinzu, um eine numerische Spalte rechtsbündig auszurichten, oder Doppelpunkte an beiden Enden, um sie zu zentrieren. Dieses Handbuch enthält den Lumen-Renderer-Fix, der diese Einstellungen in HTML und PDF beibehält. Sein Markdown-Spiegel behält die ursprüngliche Ausrichtung bei. Sie können die Tabelle in [der Paketliste](../reference/packages.md) inspizieren.

## Das Ergebnis überprüfen {#verify-the-result}

Führen Sie während des Schreibens `lumen check` aus, erstellen Sie dann den Build und prüfen Sie die tatsächliche Ausgabe. Dass ein Parser ein Widget akzeptiert, ist kein Beweis dafür, dass die zugehörige registrierte Komponente geladen wurde; testen Sie sie in der Produktionsvorschau. Prüfen Sie den Tastaturfokus, schmale Viewports und beide Farbschemata.

## Programmatische AST- und UI-Einstiegspunkte {#programmatic-ast-and-ui}

Benutzerdefinierte Build-Tools, Editoren und interaktive Islands können den zugrunde liegenden AST-Compiler und die UI-Primitive direkt nutzen, ohne über die CLI eine Shell aufzurufen:

```typescript
import {
  parseDocument,
  toHtmlSsr,
  toCleanMarkdown,
  toTypst,
  projectTextRange,
  type LumenTextNode,
} from '@omnitron-dev/lumen-ast';

const ast = await parseDocument('# Heading {#intro}\n\nInline $E = mc^2$.\n', 'docs/intro.md');
const html = toHtmlSsr(ast);
const markdown = toCleanMarkdown(ast);
const typst = toTypst(ast);

export function sliceRenderedRange(
  input: string,
  leaf: LumenTextNode,
  renderedText: string,
  from: number,
  to: number,
) {
  const projected = projectTextRange(input, leaf, renderedText, 'text', { from, to });
  return projected.kind === 'exact'
    ? input.slice(projected.source.from, projected.source.to)
    : undefined;
}
```

`projectTextRange(input, leaf, rendered, space, range)` bildet nullbasierte halboffene UTF-16-Bereiche (`LumenTextRange`) in beide Richtungen ab (`'text'` → `'source'` oder `'source'` → `'text'`), lässt dabei nur die Zeilenenden-Normalisierung CRLF/CR → LF zu und gibt `{ kind: 'unavailable', reason }` zurück, wann immer Positionen fehlen, Text transformiert wurde, Grenzen ungültig sind oder eine Grenze ein CRLF- oder Surrogat-Paar teilt.

| Einstiegspunkt | Wichtige Exporte |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `buildTableOfContents`, `validateFrontmatter`, `createDocumentAccessPredicate`, `LumenMacroRegistry`, `LumenHighlighter` |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger` |


## Siehe auch {#see-also}

- [Architektur und Verifizierungsgrenzen](./architecture.md)
- [Funktionierendes Showcase](./showcase.md)
- [Anwendungsfälle](./use-cases.md)
- [Der Build dieser Website](./this-site.md)
