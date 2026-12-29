---
id: "de/lumen/authoring"
slug: "/de/docs/lumen/authoring"
title: "Dokumente mit Lumen verfassen"
description: "Erstellen Sie eine Lumen-Seite mit Links, Tabs, ausführbaren Beispielen, Mathematik und Diagrammen."
locale: "de"
canonicalId: "lumen/authoring"
canonicalSha256: "afbb65a7e399406a"
---

# Dokumente mit Lumen verfassen {#authoring-with-lumen}

Halten Sie das Dokument als statisches HTML nutzbar. Fügen Sie eine Island hinzu, wenn Interaktion den Lesenden hilft, ein Ergebnis zu untersuchen.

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

Ein führender Schrägstrich macht `slug` zu einer absoluten Website-Route. Ein relativer Slug wird ausgehend vom Dokumentverzeichnis aufgelöst. Eine `index.md` verwendet ihre übergeordnete Route. `id` benennt das Dokument im Korpus und in der Seitenleiste; es ist von der öffentlichen Route getrennt.

Verwenden Sie explizite Überschriften-IDs, wenn andere Seiten oder externe Lesende auf einen Link angewiesen sind. Wiederholte automatische Überschriften erhalten eindeutige numerische Suffixe. Doppelte explizite IDs sind Fehler.

### Frontmatter-Schema und Zugriffsprojektion {#frontmatter-and-access}

`LumenFrontmatterSchema` (`@omnitron-dev/lumen-ast`, mit den harten Grenzen
`MAX_DOCUMENT_BYTES` = `10 MiB` und `MAX_FRONTMATTER_BYTES` = `64 KiB`)
validiert `id`, `title`, `description`, `status`, `version`, `tags`,
`relations` (`dependsOn`, `proves`, `seeAlso`, `relatesTo`), `access`
(`'public' | 'internal' | 'confidential'`), `sidebar_position`,
`sidebar_label`, `paper`, `authors`, `abstract`, `keywords`,
`hide_table_of_contents`, `slug`, `custom_edit_url` und `locale`.

Die Zugriffsprojektion verwendet `defaultDocRoleHierarchy` (`anonymous` `0` < `staff` `10`
< `security_officer` `20` < `admin` `30`) und `defaultRoleGrants`
(`docs.read.public`, `docs.read.internal`, `docs.read.*`, `*`) und schlägt bei
unbekannten Werten im Fail-Closed-Verfahren mit `FRONTMATTER_INVALID_ACCESS` fehl.
Sie können auch eine einzelne Überschrift oder einen Block mit einem `access`- bzw.
`data-access`-Attribut einschränken — das Einschränken einer Überschrift entfernt den
gesamten Abschnitt samt verschachtelten Unterabschnitten vor dem HTML-, Such- oder Markdown-Export.

## Eine Quelle, mehrere Leser {#one-source-multiple-readers}

Lumen unterstützt sechs integrierte Admonition-Arten (`ADMONITION_KINDS`: `note`, `tip`,
`warning`, `danger`, `info`, `caution`) über die Syntax `:::<kind>{title="..."}`:

:::note{title="Vertrag sichtbar halten"}
Halten Sie Zustandsverantwortung, Voraussetzungen, Fehlerverhalten und Bereinigung direkt neben dem Beispiel fest. Suche und Agenten-Exporte sehen denselben öffentlichen Dokumentbaum.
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

Öffnen Sie **Diagram source** unterhalb der Zeichnung, um die Mermaid-Eingabe zu sehen. Es ist dieselbe Eingabe, die auch der Browser rendert.

Mermaid-Diagramme verwenden die echte Browser-Engine einschließlich ihrer ELK-Layouts.
Statisches HTML behält den lesbaren Diagrammquelltext bei. Der Client registriert `MermaidDiagram`
und lädt die Engine, sobald die Island sichtbar wird; ungültige Diagramme zeigen einen Fehler an
und behalten ihren Quelltext. Der gemeinsame Hilfsbaustein steht über
`@omnitron-dev/lumen-ast/diagrams` zur Verfügung. Für das SVG-Rendering ist ein Browser-DOM erforderlich;
PDF- und Markdown-Exporte behalten derzeit den Diagrammquelltext bei. Setzen Sie Beschriftungen mit Satzzeichen in Anführungszeichen, zum Beispiel `A["Infrastructure (Docker / bare-metal)"]`. Mermaid-Escape-Codes verwenden `#quot;` oder `#40;` ohne ein HTML-Präfix `&`. Auf schmalen Bildschirmen können Sie das Diagramm horizontal scrollen oder seinen Quelltext ausklappen.

## Dateibäume {#file-trees}

Verwenden Sie den integrierten Dateibaum-Block für Verzeichnisstrukturen. Belassen Sie Dateinamen in Inline-Code
und Beschreibungen in normalem Markdown. Ab Lumen 0.4.8 verwenden Ordner mit
Unterelementen native, per Tastatur bedienbare Aufklapp-Steuerelemente und starten aufgeklappt.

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

Der Block wird als statisches HTML gerendert. Verschachtelte Listen, Dateinamen und Anmerkungen bleiben
in Such-, Markdown- und PDF-Exporten lesbar; Dateien sind keine vorgetäuschten Links.
Dies ist eine Lumen-Build-Direktive. Prism ResearchEditor bewahrt sie als opaken
Quelltext; der eigenständige Reader ResearchDocument meldet eine unbekannte Direktive,
anstatt einen Dateibaum zu rendern.

## Selektive React-Islands {#selective-react-islands}

Ein PDX-Widget deklariert literale Props. Der Client-Einstiegspunkt der Website registriert seine React-Komponente bei `LumenShell`; die gemeinsame Portal-Runtime aktiviert sie beim deklarierten Trigger.

```jsx
<ApiExplorer hydrate="load" />
```

Der [API-Explorer](../reference/api-index.mdx) dieser Website ist eine funktionierende Island, die auf einem generierten öffentlichen Export-Inventar basiert. Der Rest des Dokuments bleibt serverseitig gerendert und ohne JavaScript lesbar.

Unterstützte Aktivierungs-Trigger sind `load`, `idle`, `visible`, `interaction` sowie
benutzerdefinierte DOM-Event-Trigger (`on<event>`, z. B. `onopen-inspector`, unterstützt durch
`setupEventTrigger`).
Props überschreiten eine strikte JSON-Grenze, die von SSR und dem Browser über
`@omnitron-dev/lumen-ast/islands` geteilt wird (`MAX_ISLAND_PROPS_BYTES` = `256 KiB`, max.
`64` Verschachtelungsebenen). Nicht unterstützte Werte, Zyklen und zu große Props
schlagen explizit fehl; sie werden nicht stillschweigend in andere Werte umgewandelt. Beliebige Dokumentausdrücke sind kein Anwendungscode. Importieren und registrieren Sie Anwendungskomponenten im vertrauenswürdigen Client-Einstiegspunkt.

## Komponentenquellcode {#component-source}

Verwenden Sie `ComponentExample` aus `@omnitron-dev/lumen-ui/blocks`, um eine vertrauenswürdige React-Vorschau direkt neben genau dem Modul anzuzeigen, das sie implementiert:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Versionsanforderungen"}
`ComponentExample`, die native Source-Ansicht zum Aufklappen und die Reset-Steuerung sind ab Lumen 0.4.8 verfügbar. Die Fehlerisolation in der Vorschau, progressives Syntax-Highlighting und der Einstiegspunkt `@omnitron-dev/lumen-ast/highlight` erfordern Lumen 0.4.9 oder neuer.
:::

Die Quellansicht nutzt ein natives Aufklapp-Element und bleibt vor der Hydration lesbar. Reset mountet die Vorschau neu, während der Quelltext geöffnet bleibt; ein Client-Renderfehler verbleibt in der Vorschau, sodass Source und Reset weiterhin verfügbar sind. Die Kopierfunktion bewahrt den ursprünglichen Text, Kommentare und Zeilenumbrüche. Der [Prism-Katalog](../frontend/prism/components.md) verwendet denselben Rahmen.

`CodeBlock` fügt helle und dunkle Syntaxfarben hinzu, sobald der Quelltext sichtbar wird. Er verwendet den browser-sicheren Einstiegspunkt `@omnitron-dev/lumen-ast/highlight`, der `highlightCode(code, language?, { signal? })` sowie literale Token-Typen exportiert und die angeforderte Sprachgrammatik bei Bedarf nachlädt. Die Übergabe eines `AbortSignal` teilt den Grammatik-Download über Aufrufer hinweg und überspringt die Tokenisierung, wenn eine Navigation oder Prop-Änderung den Block überholt (`CodeBlock` übergibt automatisch ein Effect-gebundenes Signal). Der TypeScript-Compiler und Twoslash bleiben außerhalb des Client-Bundles. Unbekannte Sprachen bleiben Reintext; ein fehlgeschlagener Grammatik-Download zeigt einen Status neben dem vollständigen Quelltext an.

Ab 0.4.12 sind die Syntaxfarben unabhängig von der Maschinenauslastung. Die Tokenisierung verwendet ein deterministisches Eingabebudget: bis zu 2.500 Zeilen (bei größeren Blöcken die ersten 400), 2.048 Zeichen pro Zeile und insgesamt 131.072 Zeichen. Sie stoppt vor der ersten Zeile, die das Budget überschreitet, und behält diese Zeile sowie den gesamten nachfolgenden Quelltext als einen einzigen Reintextknoten mit exakten UTF-16-Code-Units und Zeilenenden `\n`/`\r\n`/`\r` bei. Beim Kopieren bleiben stets der vollständige Originalquelltext und die Zeilenenden erhalten. Der Copy-Control-Controller von `LumenShell` (`DocumentCode`) verfolgt die Host-Zugehörigkeit inkrementell in einer `WeakMap` (unabhängige DOM-Entfernungen scannen Codeblöcke nicht neu), blendet Kopier-Schaltflächen innerhalb von `contenteditable="true"`-Bereichen aus und stellt sie wieder her, wenn der Bearbeitungsmodus endet, und aktualisiert Kopierziele sauber, wenn ein `<pre>` ersetzt oder in `.lumen-doc` verschoben wird.

Codeblöcke unterstützen außerdem magische Zeilenkommentare (`parseCodeDirectives` in
`@omnitron-dev/lumen-ast`): `[!code highlight]`, `[!code ++]` (Diff hinzugefügt),
`[!code --]` (Diff entfernt) und `[!code focus]` in `//`-, `#`- oder `/* */`-Kommentaren.

## Abgeleitete Typen inspizieren {#inspect-inferred-types}

Ein `typescript twoslash`-Codeblock fordert eine Analyse vom echten TypeScript-Language-Service an. Das Caret-Zeichen verweist auf das Symbol in der vorhergehenden Zeile:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

Die obige Annotation wird während des Builds dieser Website erzeugt. Es handelt sich nicht um eine handgeschriebene Typbeschriftung. Die Analyse nutzt die mitgelieferten Standardbibliotheken des Compilers in einer eigenständigen virtuellen Datei; sie führt den Code nicht aus und importiert keine Workspace-Abhängigkeiten dieser Website.

## Mathematische Dokumente {#mathematical-documents}

Inline-Mathematik wie $E = mc^2$ und abgesetzte Gleichungen verwenden KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Der Client-Einstiegspunkt dieser Website importiert `@omnitron-dev/prism/components/research/styles.css`, sodass Vite das gemeinsame Mathematik-Stylesheet und seine Schriftarten zusammen mit den übrigen lokalen Assets veröffentlicht. Es ist kein Schriftarten-CDN erforderlich.

### Formale mathematische Umgebungen und intelligente Querverweise {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` unterstützt zehn formale mathematische Umgebungstypen
(`FORMAL_MATH_ENV_TYPES`: `axiom`, `definition`, `theorem`, `lemma`,
`proposition`, `corollary`, `proof`, `remark`, `example`, `hypothesis`) mit den
Attributen `id`, `title`, `status` (`MATH_STATUS_VALUES`: `verified`, `draft`,
`axiom`, `deprecated`), `dependsOn`, `proves`, `number`, `unnumbered`,
`of`/`for` und `access`. `MathNumberingEngine`, `resolveProofLink`,
`generateMathAnchor` und `QED_SYMBOL` steuern die automatische Nummerierung und die
Beweisverknüpfung über Dokumente hinweg.

Inline-**Smart-Querverweise** (`@<domain>:<target>`, wie etwa
`@thm:spectral-decomp` oder `@api:CorpusGraph#resolveAnchor`) werden von
`parseSmartRef` und `splitTextWithSmartRefs` (`SMART_REF_PATTERN`) geparst und gegen
den Korpus-Graphen aufgelöst.

Für ein Paper setzen Sie `pdf.paperSections` auf die gewünschten Dokument-IDs oder Quellpfade und führen dann Folgendes aus:

```bash
lumen pdf --outDir papers
```

Der Befehl schreibt eine PDF-Datei pro ausgewähltem öffentlichem Dokument mithilfe des Offline-Typst-Compilers (`compileTypst(ast, options)` aus `@omnitron-dev/lumen-ast/typst`). `PdfOptions` / `TypstOptions` konfigurieren `paperSize` (Standard `'a4'`), `title`, `author`, `date`, `lang`, `fonts`, `abstract`, benutzerdefinierte `fontData` (bis zu `16` Dateien / `32 MiB`), `timeoutMs` (Standard `30_000`, max. `120_000`) und `signal`. Mitgelieferte Offline-Schriftarten sind `NewCM10-*`, `NewCMMath-Regular.otf` und `DejaVuSansMono.ttf`; harte Limits begrenzen den Typst-Quelltext auf `2 MiB`, die erzeugte PDF auf `64 MiB`, einzelne Gleichungen auf `32 KiB` und die Parallelität auf `4` Worker. Das Ausgabeverzeichnis ist erforderlich; eine leere öffentliche Auswahl oder ein unbekannter Eintrag in `pdf.paperSections` schlägt vor der Kompilierung fehl. Dokument-IDs bestimmen die PDF-Dateinamen innerhalb dieses Verzeichnisses; absolute Pfade und Pfad-Traversal werden abgewiesen. Nicht unterstützte mathematische Befehle schlagen explizit fehl. HTML-`katexMacros` definieren keine PDF-Makros; Diagrammblöcke behalten in der PDF-Ausgabe ihren Quelltext bei.

Verwenden Sie `lumen types --outDir generated`, um TypeScript-Unions öffentlicher Dokument-IDs, Routen und IDs mathematischer Objekte zu exportieren. Ein absichtlich leerer Korpus erzeugt `never`-Unions. Beide Exportbefehle weisen Parsing-Fehler ab und ersetzen ihre vollständige vorherige Generation über den verifizierten Publisher von Lumen. Bei einer fehlgeschlagenen Kompilierung bleibt die vorherige Ausgabe erhalten. Verwenden Sie für jeden Export ein eigenes Verzeichnis, getrennt von der Ausgabe der statischen Website sowie deren übergeordneten oder untergeordneten Verzeichnissen.

Das konfigurierte Quellverzeichnis (standardmäßig `docs`) muss existieren. Es darf leer sein, einschließlich einer Website, die nur Inhalte in `pagesDir` hat; ein explizit konfiguriertes Pages-Verzeichnis muss ebenfalls existieren. Ein fehlendes Verzeichnis ist ein Fehler, kein leerer Korpus.

## Ein isoliertes Beispiel ausführen {#run-an-isolated-example}

Dieses JavaScript-Snippet läuft in einem dedizierten Browser-Worker mit einer
funktionsreduzierten (capability-free) QuickJS-Runtime. Es hat keinen Zugriff auf Netzwerk, DOM, Dateisystem oder Host-Anmeldeinformationen. Das Bearbeiten des
Snippets ändert nur dieses lokale Beispiel; es ruft keinen Omnitron-Dienst auf.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Der Editor oben startet mit dem literalen `code`-Wert aus diesem PDX-Widget:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Führen Sie den ursprünglichen Ausdruck aus, um `[2, 4, 6]` zu erzeugen. Ändern Sie den Multiplikator und führen Sie ihn erneut aus. Setzen Sie den Ausdruck zurück, indem Sie die Seite neu laden. Eine Zeitüberschreitung oder ein ungültiger Ausdruck erscheint im Ergebnisbereich; eine nachfolgende Ausführung startet eine frische Instanz.

Anwendungen, die ihren eigenen interaktiven Playground einbetten, können `NetronPlayground`
und `executeSandboxedCode` aus `@omnitron-dev/lumen-ui` verwenden (`mode: 'local' | 'server'`,
`execute`, `timeoutMs`, `readOnly`, `snapshot`, `onExecute`).

## Breite Inhalte lesen {#reading-wide-content}

Code, Tabellen, Diagramme und die API-Symbolliste behalten ihr eigenes natives Scrolling bei. Interne Bildlaufleisten bleiben schmal und werden beim Überfahren mit der Maus oder bei Tastaturfokus eingeblendet, ohne das Layout zu verändern. Im Touch- und Hochkontrastmodus bleibt die native Sichtbarkeit erhalten. Navigieren Sie mit der Tabulatortaste zu einem Codeblock, einer Tabelle oder einem Diagramm und scrollen Sie anschließend mit den Pfeiltasten; Dateibäume nutzen ihre vorhandenen Aufklapp-Bedienelemente. Das statische HTML bleibt auch ohne clientseitiges JavaScript nutzbar.

In einer Markdown-Tabelle markiert die Bindestrichzeile die Spaltenüberschriften. Fügen Sie am Ende einen Doppelpunkt hinzu, um eine numerische Spalte rechtsbündig auszurichten, oder Doppelpunkte an beiden Enden, um sie zu zentrieren. Dieses Handbuch enthält die Korrektur für den Lumen-Renderer, die diese Ausrichtungsvorgaben in HTML und PDF beibehält. Die gespiegelte Markdown-Version behält die ursprüngliche Ausrichtung bei. Sie können die Tabelle in [der Paketliste](../reference/packages.md) ansehen.

## Ergebnis überprüfen {#verify-the-result}

Führen Sie während des Schreibens `lumen check` aus, erstellen Sie anschließend den Build und prüfen Sie die tatsächliche Ausgabe. Dass ein Parser ein Widget akzeptiert, ist noch kein Beleg dafür, dass die zugehörige registrierte Komponente geladen wurde; testen Sie diese in der Produktionsvorschau. Überprüfen Sie den Tastaturfokus, schmale Viewports und beide Farbschemata.

## Programmatische AST- und UI-Einstiegspunkte {#programmatic-ast-and-ui}

Eigene Build-Tools, Editoren und interaktive Islands können den zugrunde liegenden AST-Compiler und die UI-Primitive direkt nutzen, ohne die CLI als Subprozess aufzurufen:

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

`projectTextRange(input, leaf, rendered, space, range)` bildet nullbasierte, halboffene UTF-16-Bereiche (`LumenTextRange`) in beide Richtungen (`'text'` → `'source'` oder `'source'` → `'text'`) ab. Dabei wird ausschließlich die Zeilenenden-Normalisierung CRLF/CR → LF zugelassen und `{ kind: 'unavailable', reason }` zurückgegeben, sobald Positionen fehlen, Text transformiert wurde, Bereichsgrenzen ungültig sind oder eine Grenze ein CRLF- beziehungsweise Surrogatpaar teilt.

| Einstiegspunkt | Wichtige Exporte |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `buildTableOfContents`, `validateFrontmatter`, `createDocumentAccessPredicate`, `LumenMacroRegistry`, `LumenHighlighter` |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger` |


## Siehe auch {#see-also}

- [Architektur- und Verifizierungsgrenzen](./architecture.md)
- [Funktionsfähiges Showcase](./showcase.md)
- [Anwendungsfälle](./use-cases.md)
- [Build dieser Website](./this-site.md)
