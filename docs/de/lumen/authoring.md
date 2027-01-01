---
id: "de/lumen/authoring"
slug: "/de/docs/lumen/authoring"
title: "Dokumente mit Lumen erstellen"
description: "Schreiben Sie eine Lumen-Seite mit Links, Tabs, ausführbaren Beispielen, Mathematik und Diagrammen."
locale: "de"
canonicalId: "lumen/authoring"
canonicalSha256: "3ebf0ab8eee3e923"
---

# Dokumente mit Lumen erstellen {#authoring-with-lumen}

Halten Sie das Dokument als statisches HTML nutzbar. Fügen Sie dort eine Island ein, wo Interaktion den Lesenden hilft, ein Ergebnis zu untersuchen.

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

Ein führender Schrägstrich macht `slug` zu einer absoluten Website-Route. Ein relativer Slug wird ausgehend vom Dokumentverzeichnis aufgelöst. Eine `index.md` verwendet ihre übergeordnete Route. `id` benennt das Dokument im Korpus und in der Seitenleiste; sie ist von der öffentlichen Route getrennt.

Verwenden Sie explizite Überschriften-IDs, wenn andere Seiten oder externe Lesende auf einen Link angewiesen sind. Wiederholte automatische Überschriften erhalten eindeutige numerische Suffixe. Doppelte explizite IDs führen zu Fehlern.

### Frontmatter-Schema und Zugriffsprojektion {#frontmatter-and-access}

`LumenFrontmatterSchema` (`@omnitron-dev/lumen-ast`, mit den festen Obergrenzen
`MAX_DOCUMENT_BYTES` = `10 MiB` und `MAX_FRONTMATTER_BYTES` = `64 KiB`)
validiert `id`, `title`, `description`, `status`, `version`, `tags`,
`relations` (`dependsOn`, `proves`, `seeAlso`, `relatesTo`), `access`
(`'public' | 'internal' | 'confidential'`), `sidebar_position`,
`sidebar_label`, `paper`, `authors`, `abstract`, `keywords`,
`hide_table_of_contents`, `slug` und `custom_edit_url` (mit `.passthrough()`,
wodurch zusätzliche Schlüssel wie `locale` an den Korpus-Loader weitergereicht werden).

Die Zugriffsprojektion verwendet `defaultDocRoleHierarchy` (`anonymous` `0` < `staff` `10`
< `security_officer` `20` < `admin` `30`) sowie `defaultRoleGrants`
(`docs.read.public`, `docs.read.internal`, `docs.read.*`, `*`) und schlägt bei nicht
erkannten Werten im Fail-Closed-Verfahren mit `FRONTMATTER_INVALID_ACCESS` fehl. Sie können auch eine
einzelne Überschrift oder einen einzelnen Block mit einem `access`- bzw. `data-access`-Attribut einschränken —
das Einschränken einer Überschrift entfernt den gesamten Abschnitt samt verschachtelter Unterabschnitte vor
dem HTML-, Such- oder Markdown-Export.

## Eine Quelle, mehrere Lesende {#one-source-multiple-readers}

Lumen unterstützt sechs integrierte Hinweis-Typen (`ADMONITION_KINDS`: `note`, `tip`,
`warning`, `danger`, `info`, `caution`) über die Syntax `:::<kind>{title="..."}`:

:::note{title="Vertrag sichtbar halten"}
Halten Sie Zuständigkeiten, Voraussetzungen, Fehlerverhalten und Bereinigung direkt neben dem Beispiel fest. Such- und Agent-Exporte sehen denselben öffentlichen Dokumentbaum.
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

Öffnen Sie **Diagrammquelle** unterhalb der Zeichnung, um die Mermaid-Eingabe anzuzeigen. Es ist dieselbe Eingabe, die der Browser rendert.

Mermaid-Diagramme nutzen die echte Browser-Engine einschließlich ihrer ELK-Layouts. Statisches
HTML behält den lesbaren Diagramm-Quelltext bei. Der Client registriert `MermaidDiagram` und
lädt die Engine, sobald die Island sichtbar wird; ungültige Diagramme zeigen eine Fehlermeldung an
und behalten ihren Quelltext bei. Der gemeinsame Helper ist über
`@omnitron-dev/lumen-ast/diagrams` verfügbar. Für das SVG-Rendering ist ein Browser-DOM erforderlich;
PDF- und Markdown-Exporte behalten derzeit den Diagramm-Quelltext bei. Setzen Sie Beschriftungen mit Satzzeichen in Anführungszeichen, zum Beispiel `A["Infrastructure (Docker / bare-metal)"]`. Mermaid-Escape-Codes verwenden `#quot;` oder `#40;` ohne ein HTML-Präfix `&`. Auf schmalen Bildschirmen können Sie das Diagramm horizontal scrollen oder seinen Quelltext ausklappen.

## Dateibäume {#file-trees}

Verwenden Sie den integrierten Dateibaum-Block für Verzeichnisstrukturen. Belassen Sie Dateinamen in Inline-Code
und Beschreibungen in gewöhnlichem Markdown. Ab Lumen 0.4.8 verwenden Ordner mit
Unterelementen native, per Tastatur bedienbare Aufklapp-Steuerelemente und sind standardmäßig ausgeklappt.

:::filetree{title="my-service/"}
- `src/` — Anwendungsquellcode
  - `main.ts` — Einstiegspunkt
  - `modules/`
    - `users.module.ts` — Feature-Modul
- `package.json` — Abhängigkeiten und Befehle
:::

Kopieren Sie dieses Markdown, um den Dateibaum zu reproduzieren:

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

Der Block wird als statisches HTML gerendert. Verschachtelte Listen, Dateinamen und Anmerkungen bleiben
in der Suche sowie in Markdown- und PDF-Exporten lesbar; Dateien werden nicht als vorgetäuschte Links dargestellt.
Dies ist eine Lumen-Build-Direktive. Prism ResearchEditor bewahrt sie als opaken
Quelltext; der eigenständige ResearchDocument-Reader meldet eine unbekannte Direktive,
anstatt einen Dateibaum zu rendern.

## Selektive React-Islands {#selective-react-islands}

Ein PDX-Widget deklariert literale Props. Der Client-Einstiegspunkt der Website registriert die zugehörige React-Komponente bei `LumenShell`; die gemeinsame Portal-Runtime aktiviert sie beim deklarierten Trigger.

```jsx
<ApiExplorer hydrate="load" />
```

Der [API-Explorer](../reference/api-index.mdx) dieser Website ist eine funktionierende Island, die durch ein generiertes öffentliches Export-Inventar gestützt wird. Der Rest des Dokuments bleibt serverseitig gerendert und ohne JavaScript lesbar.

Unterstützte Aktivierungstrigger sind `load`, `idle`, `visible`, `interaction` sowie
benutzerdefinierte DOM-Event-Trigger (`on<event>`, z. B. `onopen-inspector`, gestützt durch
`setupEventTrigger`).
Props überqueren eine strikte, von SSR und Browser gemeinsam genutzte JSON-Grenze über
`@omnitron-dev/lumen-ast/islands` (`MAX_ISLAND_PROPS_BYTES` = `256 KiB`, maximal
`64` Verschachtelungsebenen). Nicht unterstützte Werte, Zyklen und übergroße Props
schlagen explizit fehl; sie werden nicht stillschweigend in andere Werte umgewandelt. Beliebige Dokumentausdrücke sind kein Anwendungscode. Importieren und registrieren Sie Anwendungskomponenten im vertrauenswürdigen Client-Einstiegspunkt.

## Komponentenquelltext {#component-source}

Verwenden Sie `ComponentExample` aus `@omnitron-dev/lumen-ui/blocks`, um eine vertrauenswürdige React-Vorschau direkt neben genau dem Modul bereitzustellen, das sie implementiert:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Versionsanforderungen"}
`ComponentExample`, das native Aufklappelement Source und die Schaltfläche Reset sind ab Lumen 0.4.8 verfügbar. Die Fehlerisolation in der Vorschau, progressives Syntax-Highlighting und der Einstiegspunkt `@omnitron-dev/lumen-ast/highlight` erfordern Lumen 0.4.9 oder neuer.
:::

Source verwendet ein natives Aufklappelement und bleibt bereits vor der Hydration lesbar. Reset mountet die Vorschau neu, während der Quelltext geöffnet bleibt; ein Render-Fehler auf Client-Seite verbleibt in der Vorschau, sodass Source und Reset weiterhin verfügbar bleiben. Die Kopier-Schaltfläche bewahrt den Originaltext, Kommentare und Zeilenumbrüche. Der [Prism-Katalog](../frontend/prism/components.md) nutzt denselben Rahmen.

`CodeBlock` fügt helle und dunkle Syntaxfarben hinzu, sobald sein Quelltext sichtbar wird. Es verwendet den browsersicheren Einstiegspunkt `@omnitron-dev/lumen-ast/highlight`, der `highlightCode(code, language?, { signal? })` sowie literale Token-Typen exportiert und die angeforderte Sprachgrammatik bei Bedarf lädt. Die Übergabe eines `AbortSignal` teilt den Grammatik-Download über mehrere Aufrufer hinweg und überspringt die Tokenisierung, wenn Navigation oder Prop-Änderungen den Block obsolet machen (`CodeBlock` übergibt automatisch ein Effect-gebundenes Signal). Der TypeScript-Compiler und Twoslash bleiben außerhalb des Client-Bundles. Unbekannte Sprachen verbleiben als Klartext; ein fehlgeschlagener Grammatik-Download zeigt einen Statushinweis neben dem vollständigen Quelltext an.

Ab Version 0.4.12 sind die Syntaxfarben unabhängig von der Systemauslastung. Die Tokenisierung verwendet ein deterministisches Eingabebudget: bis zu 2.500 Zeilen (bei größeren Blöcken die ersten 400), 2.048 Zeichen pro Zeile und insgesamt 131.072 Zeichen. Sie stoppt vor der ersten Zeile, die das Budget überschreitet, und belässt diese Zeile sowie den gesamten nachfolgenden Quelltext als einzelnen Klartext-Knoten, wobei exakte UTF-16-Code-Units sowie `\n`/`\r\n`/`\r`-Zeilenenden erhalten bleiben. Beim Kopieren bleiben stets der vollständige Originalquelltext und alle Zeilenenden erhalten. Der Kopier-Controller von `LumenShell` (`DocumentCode`) verfolgt die Host-Zugehörigkeit inkrementell in einer `WeakMap` (unabhängige DOM-Entfernungen lösen keinen erneuten Scan von Codeblöcken aus), blendet Kopier-Schaltflächen innerhalb von `contenteditable="true"`-Bereichen aus und stellt sie nach Ende des Bearbeitungsmodus wieder her, und aktualisiert Kopierziele sauber, wenn ein `<pre>` ersetzt oder in `.lumen-doc` verschoben wird.

Codeblöcke unterstützen außerdem spezielle Zeilenkommentare (`parseCodeDirectives` in
`@omnitron-dev/lumen-ast`): `[!code highlight]`, `[!code ++]` (Diff hinzugefügt),
`[!code --]` (Diff entfernt) und `[!code focus]` in `//`-, `#`- oder `/* */`-Kommentaren.

## Abgeleitete Typen untersuchen {#inspect-inferred-types}

Ein `typescript twoslash`-Codeblock fordert eine Analyse direkt vom eigentlichen TypeScript Language Service an. Das Caret-Zeichen zeigt auf das Symbol in der vorangehenden Zeile:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

Die obige Annotation wird während des Builds dieser Website generiert. Sie ist keine handgeschriebene Typbeschriftung. Die Analyse nutzt die mitgelieferten Standardbibliotheken des Compilers in einer eigenständigen virtuellen Datei; sie führt den Code nicht aus und importiert keine Workspace-Abhängigkeiten dieser Website.

## Mathematische Dokumente {#mathematical-documents}

Inline-Mathematik wie $E = mc^2$ und abgesetzte Gleichungen verwenden KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Der Client-Einstiegspunkt dieser Website importiert `@omnitron-dev/prism/components/research/styles.css`, sodass Vite das gemeinsame Mathematik-Stylesheet und dessen Schriftarten zusammen mit den übrigen lokalen Assets veröffentlicht. Ein Schriftarten-CDN ist nicht erforderlich.

### Formale mathematische Umgebungen und intelligente Querverweise {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` unterstützt zehn formale mathematische Umgebungstypen
(`FORMAL_MATH_ENV_TYPES`: `axiom`, `definition`, `theorem`, `lemma`,
`proposition`, `corollary`, `proof`, `remark`, `example`, `hypothesis`) mit den
Attributen `id`, `title`, `status` (`MATH_STATUS_VALUES`: `verified`, `draft`,
`axiom`, `deprecated`), `dependsOn`, `proves`, `number`, `unnumbered`,
`of`/`for` und `access`. `MathNumberingEngine`, `resolveProofLink`,
`generateMathAnchor` und `QED_SYMBOL` steuern die automatische Nummerierung und Beweisverknüpfung
dokumentübergreifend.

Inline verwendete **intelligente Querverweise** (`@<domain>:<target>`, wie zum Beispiel
`@thm:spectral-decomp` oder `@api:CorpusGraph#resolveAnchor`) werden durch
`parseSmartRef` und `splitTextWithSmartRefs` (`SMART_REF_PATTERN`) geparst und gegen den
Korpus-Graphen aufgelöst.

Für ein Paper setzen Sie `pdf.paperSections` auf die gewünschten Dokument-IDs oder Quellpfade und führen anschließend Folgendes aus:

```bash
lumen pdf --outDir papers
```

Der Befehl schreibt mithilfe des Offline-Typst-Compilers (`compileTypst(ast, options)` aus `@omnitron-dev/lumen-ast/typst`) ein PDF pro ausgewähltem öffentlichen Dokument. `PdfOptions` / `TypstOptions` konfigurieren `paperSize` (Standard `'a4'`), `title`, `author`, `date`, `lang`, `fonts`, `abstract`, benutzerdefinierte `fontData` (bis zu `16` Dateien / `32 MiB`), `timeoutMs` (Standard `30_000`, maximal `120_000`) und `signal`. Mitgelieferte Offline-Schriftarten sind `NewCM10-*`, `NewCMMath-Regular.otf` und `DejaVuSansMono.ttf`; feste Limits begrenzen den Typst-Quelltext auf `2 MiB`, das erzeugte PDF auf `64 MiB`, einzelne Gleichungen auf `32 KiB` und die Parallelität auf `4` Worker. Das Ausgabeverzeichnis ist erforderlich; eine leere öffentliche Auswahl oder ein unbekannter `pdf.paperSections`-Eintrag schlägt bereits vor der Kompilierung fehl. Dokument-IDs bestimmen die PDF-Dateinamen innerhalb dieses Verzeichnisses; absolute Pfade und Pfad-Traversal werden abgelehnt. Nicht unterstützte mathematische Befehle schlagen explizit fehl. HTML-`katexMacros` definieren keine PDF-Makros; Diagrammblöcke behalten ihren Quelltext in der PDF-Ausgabe bei.

Verwenden Sie `lumen types --outDir generated`, um TypeScript-Unions öffentlicher Dokument-IDs, Routen und mathematischer Objekt-IDs zu exportieren. Ein absichtlich leerer Korpus erzeugt `never`-Unions. Beide Exportbefehle lehnen Parsing-Fehler ab und ersetzen ihre vollständige vorherige Generierung über Lumens verifizierten Publisher. Eine fehlgeschlagene Kompilierung bewahrt die vorherige Ausgabe. Verwenden Sie für jeden Export ein eigenes Verzeichnis, getrennt von der Ausgabe der statischen Website sowie deren über- oder untergeordneten Verzeichnissen.

Das konfigurierte Quellverzeichnis (standardmäßig `docs`) muss existieren. Es darf leer sein, einschließlich einer Website, die ausschließlich Inhalte in `pagesDir` besitzt; ein explizit konfiguriertes Seitenverzeichnis muss ebenfalls existieren. Ein fehlendes Verzeichnis stellt einen Fehler dar, keinen leeren Korpus.

## Ein isoliertes Beispiel ausführen {#run-an-isolated-example}

Dieses JavaScript-Snippet wird in einem dedizierten Browser-Worker mit einer fähigkeitsfreien
QuickJS-Runtime ausgeführt. Es hat keinen Zugriff auf Netzwerk, DOM, Dateisystem oder Host-Zugangsdaten. Eine Bearbeitung des
Snippets ändert nur dieses lokale Beispiel; es wird kein Omnitron-Dienst aufgerufen.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Der obige Editor startet mit dem literalen `code`-Wert aus diesem PDX-Widget:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Führen Sie den initialen Ausdruck aus, um `[2, 4, 6]` zu erzeugen. Ändern Sie den Multiplikator und führen Sie ihn erneut aus. Setzen Sie den Ausdruck zurück, indem Sie die Seite neu laden. Ein Timeout oder ein ungültiger Ausdruck erscheint im Ergebnisbereich; ein anschließender Durchlauf startet eine frische Ausführung.

Anwendungen, die ihren eigenen interaktiven Playground einbetten, können `NetronPlayground`
und `executeSandboxedCode` aus `@omnitron-dev/lumen-ui` verwenden (`mode: 'local' | 'server'`,
`execute`, `timeoutMs`, `readOnly`, `snapshot`, `onExecute`).

## Breite Inhalte lesen {#reading-wide-content}

Code, Tabellen, Diagramme und die API-Symbolliste behalten ihr eigenes natives Scrollverhalten.
Interne Scrollleisten bleiben schmal und werden beim Überfahren mit der Maus oder bei Tastaturfokus sichtbar, ohne
das Layout zu verändern. Im Touch-Modus und im Modus für hohen Kontrast bleibt die native Sichtbarkeit erhalten.
Verwenden Sie die Tab-Taste, um einen Codeblock, eine Tabelle oder ein Diagramm anzusteuern, und anschließend die Pfeiltasten zum Scrollen; Dateibäume
nutzen ihre vorhandenen Aufklapp-Steuerelemente. Das statische HTML bleibt auch
ohne clientseitiges JavaScript nutzbar.

In einer Markdown-Tabelle markiert die Bindestrich-Zeile die Spaltenüberschriften. Fügen Sie einen abschließenden Doppelpunkt hinzu, um eine numerische Spalte rechtsbündig auszurichten, oder Doppelpunkte an beiden Enden, um sie zu zentrieren. Dieses Handbuch enthält die Korrektur für den Lumen-Renderer, die diese Ausrichtungswahl in HTML und PDF beibehält. Sein Markdown-Spiegel behält die ursprüngliche Ausrichtung bei. Sie können die Tabelle in [der Paketliste](../reference/packages.md) einsehen.

## Ergebnis überprüfen {#verify-the-result}

Führen Sie während des Schreibens `lumen check` aus, erstellen Sie anschließend das Build und prüfen Sie die tatsächliche Ausgabe. Dass ein Parser ein Widget akzeptiert, ist kein Beleg dafür, dass seine registrierte Komponente geladen wurde; testen Sie sie in der Produktionsvorschau. Überprüfen Sie den Tastaturfokus, schmale Viewports sowie beide Farbthemes.

## Programmatische AST- und UI-Einstiegspunkte {#programmatic-ast-and-ui}

Benutzerdefinierte Build-Tools, Editoren und interaktive Islands können den zugrunde liegenden
AST-Compiler und die UI-Primitive direkt nutzen, ohne die CLI als Subprozess aufzurufen:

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

`projectTextRange(input, leaf, rendered, space, range)` bildet nullbasierte,
halboffene UTF-16-Bereiche (`LumenTextRange`) in beide Richtungen ab (`'text'` →
`'source'` oder `'source'` → `'text'`), lässt dabei ausschließlich eine CRLF/CR-zu-LF-Zeilenenden-Normalisierung zu
und gibt `{ kind: 'unavailable', reason }` zurück, sobald Positionen
fehlen, Text transformiert wurde, Grenzen ungültig sind oder eine Bereichsgrenze ein
CRLF- oder Surrogatpaar teilt.

| Einstiegspunkt | Wichtige Exporte |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `parseSafeFrontmatter`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `projectDocumentAccess`, `buildTableOfContents`, `computeTocFromNodes`, `slugifyHeading`, `validateFrontmatter`, `createDocumentAccessPredicate`, `renderKaTeX`, `parseTwoslashAnnotations`, `renderCodeBlockHtml`, `sanitizeUrl`, `sanitizeTypstPaperSize`, `escapeTypst`, `LumenMacroRegistry`, `LumenHighlighter`, `getShikiHighlighter`, `defaultHighlighter` und AST-Type-Guards (`isHeading`, `isParagraph`, `isText`, `isCodeBlock`, `isAdmonition`, `isTabs`, `isJsxWidget`, `isMathInline`, `isMathBlock`, `isMathEnvironment`, `isDiagram`, `isSmartRef`, `isFormalMathEnv`) |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui` | `ApiExplorer` (hält die Tastaturauswahl und `aria-activedescendant` beim Scrollen innerhalb der sichtbaren Zeilen), `MermaidDiagram`, `NetronPlayground`, `executeSandboxedCode`, `getIslandComponent`, `getLumenDiagramMessages` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger`, `setupEventTrigger` |


## Siehe auch {#see-also}

- [Architektur und Verifizierungsgrenzen](./architecture.md)
- [Funktionsfähiges Showcase](./showcase.md)
- [Anwendungsfälle](./use-cases.md)
- [Build dieser Website](./this-site.md)
