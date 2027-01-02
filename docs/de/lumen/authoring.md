---
id: "de/lumen/authoring"
slug: "/de/docs/lumen/authoring"
title: "Inhalte mit Lumen verfassen"
description: "Erstellen Sie eine Lumen-Seite mit Links, Tabs, ausführbaren Beispielen, Mathematik und Diagrammen."
locale: "de"
canonicalId: "lumen/authoring"
canonicalSha256: "a65c2904cca05484"
---

# Inhalte mit Lumen verfassen {#authoring-with-lumen}

Halten Sie das Dokument als statisches HTML nutzbar. Fügen Sie eine Island hinzu, wo Interaktion den Lesenden hilft, ein Ergebnis zu untersuchen.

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

Ein führender Schrägstrich macht `slug` zu einer absoluten Website-Route. Ein relativer Slug wird vom Dokumentverzeichnis aus aufgelöst. Eine `index.md` verwendet ihre übergeordnete Route. `id` benennt das Dokument im Korpus und in der Seitenleiste; sie ist von der öffentlichen Route getrennt.

Verwenden Sie explizite Überschriften-IDs, wenn andere Seiten oder externe Leser auf einen Link angewiesen sind. Wiederholte automatische Überschriften erhalten eindeutige numerische Suffixe. Doppelte explizite IDs führen zu einem Fehler.

### Frontmatter-Schema und Zugriffsprojektion {#frontmatter-and-access}

`LumenFrontmatterSchema` (`@omnitron-dev/lumen-ast`, mit den festen Obergrenzen
`MAX_DOCUMENT_BYTES` = `10 MiB` und `MAX_FRONTMATTER_BYTES` = `64 KiB`)
validiert `id`, `title`, `titleTemplate` (`false`, um eine Seite vom
`titleTemplate` der Website auszunehmen), `description`, `status`, `version`, `tags`,
`relations` (`dependsOn`, `proves`, `seeAlso`, `relatesTo`), `access`
(`'public' | 'internal' | 'confidential'`), `sidebar_position`,
`sidebar_label`, `paper`, `authors`, `abstract`, `keywords`,
`hide_table_of_contents`, `slug` und `custom_edit_url` (mit `.passthrough()`,
wodurch zusätzliche Schlüssel wie `locale` an den Corpus-Loader weitergegeben werden).
`toHtmlSsr` und `toHtmlTree` geben `data-status` / `properties.dataStatus` auf
`<article class="lumen-doc">` **nur** dann aus, wenn im Frontmatter ein nicht-leerer `status`
deklariert ist (andernfalls wird das Attribut weggelassen; deklarieren Sie `status: draft` und
selektieren Sie `article[data-status="draft"]`, um Entwürfe zu gestalten). Wenn eine Seite im
Frontmatter keinen `title` angibt, leitet Lumen den öffentlichen Titel aus der ersten **sichtbaren**
Überschrift nach der Zugriffsprojektion ab (mit Rückfall auf die Dokument-ID, damit eingeschränkte
Überschriften niemals durchsickern).

Die Zugriffsprojektion verwendet `defaultDocRoleHierarchy` (`anonymous` `0` < `staff` `10`
< `security_officer` `20` < `admin` `30`) und `defaultRoleGrants`
(`docs.read.public`, `docs.read.internal`, `docs.read.*`, `*`) und schlägt bei
nicht erkannten Werten mit `FRONTMATTER_INVALID_ACCESS` geschlossen fehl. Sie können auch
eine einzelne Überschrift oder einen einzelnen Block mit einem `access`- / `data-access`-Attribut
einschränken – das Einschränken einer Überschrift entfernt den gesamten Abschnitt samt
verschachtelten Unterabschnitten vor dem HTML-, Such- oder Markdown-Export.

## Eine Quelle, mehrere Leser {#one-source-multiple-readers}

Lumen unterstützt sechs integrierte Admonition-Typen (`ADMONITION_KINDS`: `note`, `tip`,
`warning`, `danger`, `info`, `caution`) mit der Syntax `:::<kind>{title="..."}`:

:::note{title="Den Vertrag sichtbar halten"}
Zustandsverantwortung, Voraussetzungen, Fehlerverhalten und Bereinigung direkt neben dem Beispiel. Suche und Agent-Exporte sehen denselben öffentlichen Dokumentbaum.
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

Öffnen Sie **Diagram source** unterhalb der Zeichnung, um die Mermaid-Eingabe anzuzeigen. Es ist genau die Eingabe, die der Browser rendert.

Mermaid-Diagramme verwenden die echte Browser-Engine einschließlich ihrer ELK-Layouts. Statisches
HTML behält einen lesbaren Diagramm-Quelltext bei. Der Client registriert `MermaidDiagram` und
lädt die Engine, sobald die Island sichtbar wird; ungültige Diagramme zeigen einen Fehler an
und behalten ihren Quelltext. Der gemeinsame Helper ist über
`@omnitron-dev/lumen-ast/diagrams` verfügbar. Er erfordert ein Browser-DOM für das SVG-Rendering;
PDF- und Markdown-Exporte behalten derzeit den Diagramm-Quelltext bei. Setzen Sie Beschriftungen mit Satzzeichen in Anführungszeichen, zum Beispiel `A["Infrastructure (Docker / bare-metal)"]`. Mermaid-Escape-Codes verwenden `#quot;` oder `#40;` ohne ein HTML-`&`-Präfix. Auf schmalen Bildschirmen können Sie das Diagramm horizontal scrollen oder seinen Quelltext aufklappen.

## Dateibäume {#file-trees}

Verwenden Sie den integrierten Dateibaum-Block für Verzeichnisstrukturen. Belassen Sie Dateinamen in Inline-Code und Beschreibungen in gewöhnlichem Markdown. Ab Lumen 0.4.8 verwenden Ordner mit untergeordneten Elementen native, über die Tastatur bedienbare Aufklapp-Steuerelemente und sind standardmäßig ausgeklappt.

:::filetree{title="my-service/"}
- `src/` — Anwendungsquellcode
  - `main.ts` — Einstiegspunkt
  - `modules/`
    - `users.module.ts` — Feature-Modul
- `package.json` — Abhängigkeiten und Befehle
:::

Kopieren Sie dieses Markdown, um den Baum nachzubilden:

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
in der Suche sowie in Markdown- und PDF-Exporten lesbar; Dateien sind keine Schein-Links.
Dies ist eine Lumen-Build-Direktive. Prism ResearchEditor bewahrt sie als opaken
Quelltext; der eigenständige ResearchDocument-Reader meldet eine unbekannte Direktive,
anstatt einen Dateibaum zu rendern.

## Selektive React-Islands {#selective-react-islands}

Ein PDX-Widget deklariert literale Props. Der Client-Einstiegspunkt der Website registriert seine React-Komponente bei `LumenShell`; die gemeinsame Portal-Runtime aktiviert sie beim deklarierten Trigger.

```jsx
<ApiExplorer hydrate="load" />
```

Der [API-Explorer](../reference/api-index.mdx) dieser Website ist eine funktionsfähige Island, die auf einem generierten öffentlichen Export-Inventar basiert. Der Rest des Dokuments bleibt serverseitig gerendert und ohne JavaScript lesbar.

Unterstützte Aktivierungs-Trigger sind `load`, `idle`, `visible`, `interaction` sowie
benutzerdefinierte DOM-Event-Trigger (`on<event>`, z. B. `onopen-inspector`, gestützt durch
`setupEventTrigger`).
Props passieren eine strikte JSON-Grenze, die von SSR und Browser über
`@omnitron-dev/lumen-ast/islands` geteilt wird (`MAX_ISLAND_PROPS_BYTES` = `256 KiB`, max.
`64` Verschachtelungsebenen). Nicht unterstützte Werte, Zyklen und zu große Props
schlagen explizit fehl; sie werden nicht stillschweigend in andere Werte umgewandelt. Beliebige Dokumentausdrücke sind kein Anwendungscode. Importieren und registrieren Sie Anwendungskomponenten im vertrauenswürdigen Client-Einstiegspunkt.

## Komponenten-Quelltext {#component-source}

Verwenden Sie `ComponentExample` aus `@omnitron-dev/lumen-ui/blocks`, um eine vertrauenswürdige React-Vorschau neben genau dem Modul darzustellen, das sie implementiert:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Versionsanforderungen"}
`ComponentExample`, sein natives Source-Aufklappelement und das Reset-Steuerelement sind ab Lumen 0.4.8 verfügbar. Die Fehlerisolation der Vorschau, progressives Syntax-Highlighting und der Einstiegspunkt `@omnitron-dev/lumen-ast/highlight` erfordern Lumen 0.4.9 oder neuer.
:::

Source verwendet ein natives Aufklappelement und bleibt bereits vor der Hydration lesbar. Reset mountet die Vorschau neu und lässt den Quelltext dabei geöffnet; ein Client-Render-Fehler bleibt in der Vorschau, sodass Source und Reset weiterhin verfügbar bleiben. Das Kopier-Steuerelement bewahrt den ursprünglichen Text, Kommentare und Zeilenumbrüche. Der [Prism-Katalog](../frontend/prism/components.md) verwendet denselben Rahmen.

`CodeBlock` fügt helle und dunkle Syntaxfarben hinzu, sobald sein Quelltext sichtbar wird. Es nutzt den browser-sicheren Einstiegspunkt `@omnitron-dev/lumen-ast/highlight`, der `highlightCode(code, language?, { signal? })` und literale Token-Typen exportiert sowie die angeforderte Sprachgrammatik bei Bedarf nachlädt. Durch die Übergabe eines `AbortSignal` wird der Grammatik-Download über Aufrufer hinweg geteilt, während die Tokenisierung übersprungen wird, wenn eine Navigation oder Prop-Änderung den Block überholt (`CodeBlock` übergibt automatisch ein Effect-gebundenes Signal). Der TypeScript-Compiler und Twoslash bleiben außerhalb des Client-Bundles. Unbekannte Sprachen bleiben Klartext; bei einem fehlgeschlagenen Grammatik-Download wird ein Status neben dem vollständigen Quelltext angezeigt.

Ab 0.4.12 sind Syntaxfarben unabhängig von der Systemauslastung. Die Tokenisierung verwendet ein deterministisches Eingabe-Budget: bis zu 2.500 Zeilen (bei größeren Blöcken die ersten 400), 2.048 Zeichen pro Zeile und insgesamt 131.072 Zeichen. Sie stoppt vor der ersten Zeile, die das Budget überschreitet, und belässt diese Zeile sowie den gesamten nachfolgenden Quelltext als einen einzigen Klartext-Knoten unter Beibehaltung der exakten UTF-16-Code-Einheiten und `\n`/`\r\n`/`\r`-Zeilenenden. Beim Kopieren bleiben stets der vollständige Original-Quelltext und die Zeilenenden erhalten. Der Copy-Control-Controller von `LumenShell` (`DocumentCode`) verfolgt die Host-Zugehörigkeit inkrementell in einer `WeakMap` (unabhängige DOM-Entfernungen lösen keinen erneuten Scan von Codeblöcken aus), blendet Kopier-Steuerelemente innerhalb von `contenteditable="true"`-Bereichen aus und stellt sie nach Beendigung des Bearbeitungsmodus wieder her, und aktualisiert Kopierziele sauber, wenn ein `<pre>` ersetzt oder in `.lumen-doc` verschoben wird.

Codeblöcke unterstützen außerdem spezielle Zeilenkommentare (`parseCodeDirectives` in
`@omnitron-dev/lumen-ast`): `[!code highlight]`, `[!code ++]` (im Diff hinzugefügt),
`[!code --]` (im Diff entfernt) und `[!code focus]` in `//`-, `#`- oder `/* */`-Kommentaren.

## Abgeleitete Typen inspizieren {#inspect-inferred-types}

Ein `typescript twoslash`-Codeblock fordert eine Analyse vom eigentlichen TypeScript Language Service an. Das Caret-Zeichen zeigt auf das Symbol in der vorangehenden Zeile:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

Die obige Annotation wird während des Builds dieser Website generiert. Es handelt sich nicht um eine manuell geschriebene Typangabe. Die Analyse verwendet die mitgelieferten Standardbibliotheken des Compilers in einer eigenständigen virtuellen Datei; sie führt den Code nicht aus und importiert keine Workspace-Abhängigkeiten dieser Website.

## Mathematische Dokumente {#mathematical-documents}

Inline-Mathematik wie $E = mc^2$ sowie abgesetzte Gleichungen verwenden KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Der Client-Einstiegspunkt dieser Website importiert `@omnitron-dev/prism/components/research/styles.css`, sodass Vite das gemeinsame Mathematik-Stylesheet und dessen Schriftarten zusammen mit den übrigen lokalen Assets veröffentlicht. Ein Font-CDN ist nicht erforderlich.

### Formale mathematische Umgebungen und intelligente Querverweise {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` unterstützt zehn formale mathematische Umgebungstypen
(`FORMAL_MATH_ENV_TYPES`: `axiom`, `definition`, `theorem`, `lemma`,
`proposition`, `corollary`, `proof`, `remark`, `example`, `hypothesis`) mit den
Attributen `id`, `title`, `status` (`MATH_STATUS_VALUES`: `verified`, `draft`,
`axiom`, `deprecated`), `dependsOn`, `proves`, `number`, `unnumbered`,
`of`/`for` und `access`. `MathNumberingEngine`, `resolveProofLink`,
`generateMathAnchor` und `QED_SYMBOL` steuern die automatische Nummerierung und
Beweisverknüpfung über Dokumente hinweg.

Inline verwendete **intelligente Querverweise** (`@<domain>:<target>`, etwa
`@thm:spectral-decomp` oder `@api:CorpusGraph#resolveAnchor`) werden von
`parseSmartRef` und `splitTextWithSmartRefs` (`SMART_REF_PATTERN`) geparst und
gegen den Korpus-Graphen aufgelöst.

Für ein Paper setzen Sie `pdf.paperSections` auf die gewünschten Dokument-IDs oder Quellpfade und führen anschließend aus:

```bash
lumen pdf --outDir papers
```

Der Befehl schreibt mithilfe des Offline-Typst-Compilers (`compileTypst(ast, options)` aus `@omnitron-dev/lumen-ast/typst`) eine PDF-Datei pro ausgewähltem öffentlichen Dokument. `PdfOptions` / `TypstOptions` konfigurieren `paperSize` (Standard `'a4'`), `title`, `author`, `date`, `lang`, `fonts`, `abstract`, benutzerdefinierte `fontData` (bis zu `16` Dateien / `32 MiB`), `timeoutMs` (Standard `30_000`, max. `120_000`) und `signal`. Mitgelieferte Offline-Schriftarten sind `NewCM10-*`, `NewCMMath-Regular.otf` und `DejaVuSansMono.ttf`; feste Obergrenzen limitieren den Typst-Quelltext auf `2 MiB`, das ausgegebene PDF auf `64 MiB`, einzelne Gleichungen auf `32 KiB` und die Parallelität auf `4` Worker. Das Ausgabeverzeichnis ist erforderlich; eine leere öffentliche Auswahl oder ein unbekannter Eintrag in `pdf.paperSections` schlägt vor der Kompilierung fehl. Dokument-IDs bestimmen die PDF-Dateinamen innerhalb dieses Verzeichnisses; absolute Pfade und Pfad-Traversal werden abgewiesen. Nicht unterstützte mathematische Befehle schlagen explizit fehl. HTML-`katexMacros` definieren keine PDF-Makros; Diagrammblöcke behalten in der PDF-Ausgabe ihren Quelltext bei.

Verwenden Sie `lumen types --outDir generated`, um TypeScript-Unions öffentlicher Dokument-IDs, Routen und mathematischer Objekt-IDs zu exportieren. Ein absichtlich leerer Korpus erzeugt `never`-Unions. Beide Exportbefehle weisen Parsing-Fehler ab und ersetzen ihre vollständige vorherige Generierung über Lumens verifizierten Publisher. Eine fehlgeschlagene Kompilierung bewahrt die vorherige Ausgabe. Verwenden Sie für jeden Export ein eigenes Verzeichnis, getrennt von der Ausgabe der statischen Website sowie deren übergeordneten oder untergeordneten Verzeichnissen.

Das konfigurierte Quellverzeichnis (standardmäßig `docs`) muss existieren. Es darf leer sein, einschließlich einer Website, die nur Inhalte in `pagesDir` enthält; ein explizit konfiguriertes Pages-Verzeichnis muss ebenfalls existieren. Ein fehlendes Verzeichnis stellt einen Fehler dar, keinen leeren Korpus.

## Ein isoliertes Beispiel ausführen {#run-an-isolated-example}

Dieses JavaScript-Snippet läuft in einem dedizierten Browser-Worker mit einer
QuickJS-Runtime ohne Capabilities. Es hat keinen Zugriff auf Netzwerk, DOM, Dateisystem oder Host-Anmeldeinformationen. Das Bearbeiten des
Snippets ändert nur dieses lokale Beispiel; es ruft keinen Omnitron-Dienst auf.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Der Editor oben startet mit dem literalen `code`-Wert aus diesem PDX-Widget:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Führen Sie den ursprünglichen Ausdruck aus, um `[2, 4, 6]` zu erhalten. Ändern Sie den Multiplikator und führen Sie ihn erneut aus. Setzen Sie den Ausdruck zurück, indem Sie die Seite neu laden. Ein Timeout oder ein ungültiger Ausdruck erscheint im Ergebnisbereich; ein nachfolgender Durchlauf startet eine neue Ausführung.

Anwendungen, die ihren eigenen interaktiven Playground einbetten, können `NetronPlayground`
und `executeSandboxedCode` aus `@omnitron-dev/lumen-ui` verwenden (`mode: 'local' | 'server'`,
`execute`, `timeoutMs`, `readOnly`, `snapshot`, `onExecute`).

## Breite Inhalte lesen {#reading-wide-content}

Code, Tabellen, Diagramme und die API-Symbolliste behalten ihr eigenes natives Scrollen bei.
Interne Scrollbars bleiben schmal und erscheinen beim Überfahren mit der Maus oder bei Tastaturfokus, ohne
das Layout zu verändern. Touch- und Hochkontrastmodi behalten die native Sichtbarkeit bei.
Verwenden Sie die Tab-Taste, um zu einem Codeblock, einer Tabelle oder einem Diagramm zu navigieren, und dann die Pfeiltasten zum Scrollen; Dateibäume
nutzen ihre bestehenden Aufklapp-Steuerelemente. Das statische HTML bleibt
ohne clientseitiges JavaScript nutzbar.

In einer Markdown-Tabelle markiert die Zeile mit Bindestrichen die Spaltenüberschriften. Fügen Sie am Ende einen Doppelpunkt hinzu, um eine numerische Spalte rechtsbündig auszurichten, oder Doppelpunkte an beiden Enden, um sie zu zentrieren. Dieses Handbuch enthält die Korrektur für den Lumen-Renderer, die diese Ausrichtungen in HTML und PDF beibehält. Sein Markdown-Spiegel behält die ursprüngliche Ausrichtung bei. Sie können die Tabelle in [der Paketliste](../reference/packages.md) einsehen.

## Ergebnis überprüfen {#verify-the-result}

Führen Sie während der Erstellung `lumen check` aus, erstellen Sie anschließend den Build und prüfen Sie die tatsächliche Ausgabe. Dass ein Parser ein Widget akzeptiert, ist noch kein Beweis dafür, dass die zugehörige registrierte Komponente geladen wurde; testen Sie sie in der Produktionsvorschau. Überprüfen Sie den Tastaturfokus, schmale Viewports und beide Farbthemes.

## Programmatische AST- und UI-Einstiegspunkte {#programmatic-ast-and-ui}

Benutzerdefinierte Build-Tools, Editoren und interaktive Islands können den zugrunde liegenden
AST-Compiler und die UI-Primitive direkt verwenden, ohne die CLI als Unterprozess aufzurufen:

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

`projectTextRange(input, leaf, rendered, space, range)` bildet nullbasierte
halboffene UTF-16-Bereiche (`LumenTextRange`) in beide Richtungen ab (`'text'` →
`'source'` oder `'source'` → `'text'`), lässt dabei nur die Zeilenende-Normalisierung CRLF/CR → LF
zu und gibt `{ kind: 'unavailable', reason }` zurück, sobald Positionen
fehlen, Text transformiert wurde, Grenzen ungültig sind oder eine Grenze ein
CRLF- oder Surrogatpaar teilt.

| Einstiegspunkt | Wichtige Exporte |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `parseSafeFrontmatter`, `toHtmlSsr`, `toHtmlTree`, `htmlHeadTitles`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `projectDocumentAccess`, `buildTableOfContents`, `computeTocFromNodes`, `slugifyHeading`, `validateFrontmatter`, `createDocumentAccessPredicate`, `renderKaTeX`, `parseTwoslashAnnotations`, `renderCodeBlockHtml`, `sanitizeUrl`, `sanitizeTypstPaperSize`, `escapeTypst`, `LumenMacroRegistry`, `LumenHighlighter`, `getShikiHighlighter`, `defaultHighlighter` und AST-Type-Guards (`isHeading`, `isParagraph`, `isText`, `isCodeBlock`, `isAdmonition`, `isTabs`, `isJsxWidget`, `isMathInline`, `isMathBlock`, `isMathEnvironment`, `isDiagram`, `isSmartRef`, `isFormalMathEnv`) |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui` | `ApiExplorer` (hält die Tastaturauswahl und `aria-activedescendant` beim Scrollen auf sichtbare Zeilen begrenzt), `MermaidDiagram`, `NetronPlayground`, `executeSandboxedCode`, `getIslandComponent`, `getLumenDiagramMessages` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger`, `setupEventTrigger` |


## Siehe auch {#see-also}

- [Architektur und Verifizierungsgrenzen](./architecture.md)
- [Funktionsfähiges Showcase](./showcase.md)
- [Anwendungsfälle](./use-cases.md)
- [Build dieser Website](./this-site.md)
