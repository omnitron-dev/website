---
id: "de/lumen/authoring"
slug: "/de/docs/lumen/authoring"
title: "Dokumente mit Lumen erstellen"
description: "Erstellen Sie eine Lumen-Seite mit Links, Tabs, ausführbaren Beispielen, Mathematik und Diagrammen."
locale: "de"
canonicalId: "lumen/authoring"
canonicalSha256: "29e39ba6d4d8916a"
---

# Dokumente mit Lumen erstellen {#authoring-with-lumen}

Halten Sie das Dokument als statisches HTML nutzbar. Fügen Sie dort ein Island hinzu, wo Interaktion den Leserinnen und Lesern hilft, ein Ergebnis zu prüfen.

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

Verwenden Sie explizite Überschriften-IDs, wenn andere Seiten oder externe Leserinnen und Leser auf einen Link angewiesen sind. Wiederholte automatische Überschriften erhalten eindeutige numerische Suffixe. Doppelte explizite IDs führen zu Fehlern.

### Frontmatter-Schema und Zugriffsprojektion {#frontmatter-and-access}

`LumenFrontmatterSchema` (`@omnitron-dev/lumen-ast`, mit den harten Grenzen
`MAX_DOCUMENT_BYTES` = `10 MiB` und `MAX_FRONTMATTER_BYTES` = `64 KiB`)
validiert `id`, `title`, `description`, `status`, `version`, `tags`,
`relations` (`dependsOn`, `proves`, `seeAlso`, `relatesTo`), `access`
(`'public' | 'internal' | 'confidential'`), `sidebar_position`,
`sidebar_label`, `paper`, `authors`, `abstract`, `keywords`,
`hide_table_of_contents`, `slug` und `custom_edit_url` (mit `.passthrough()`,
wodurch zusätzliche Schlüssel wie `locale` an den Korpus-Loader durchgereicht werden).

Die Zugriffsprojektion verwendet `defaultDocRoleHierarchy` (`anonymous` `0` < `staff` `10`
< `security_officer` `20` < `admin` `30`) sowie `defaultRoleGrants`
(`docs.read.public`, `docs.read.internal`, `docs.read.*`, `*`) und schlägt bei
unbekannten Werten mit `FRONTMATTER_INVALID_ACCESS` nach dem Fail-Closed-Prinzip fehl.
Sie können außerdem eine einzelne Überschrift oder einen Block mit einem
`access`- bzw. `data-access`-Attribut einschränken – das Einschränken einer
Überschrift entfernt ihren gesamten Abschnitt samt verschachtelten Unterabschnitten
vor dem HTML-, Such- oder Markdown-Export.

## Eine Quelle, mehrere Leser {#one-source-multiple-readers}

Lumen unterstützt sechs integrierte Admonition-Arten (`ADMONITION_KINDS`: `note`, `tip`,
`warning`, `danger`, `info`, `caution`) über die Syntax `:::<kind>{title="..."}`:

:::note{title="Vertrag sichtbar halten"}
Nennen Sie Zuständigkeit, Voraussetzungen, Fehlerverhalten und Bereinigung direkt neben dem Beispiel. Such- und Agent-Exporte sehen denselben öffentlichen Dokumentbaum.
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

Öffnen Sie **Diagrammquellcode** unterhalb der Zeichnung, um die Mermaid-Eingabe anzuzeigen. Es ist dieselbe Eingabe, die der Browser rendert.

Mermaid-Diagramme nutzen die echte Browser-Engine einschließlich ihrer ELK-Layouts.
Statisches HTML behält den lesbaren Diagrammquellcode bei. Der Client registriert
`MermaidDiagram` und lädt die Engine, sobald das Island sichtbar wird; ungültige
Diagramme zeigen eine Fehlermeldung und behalten ihren Quellcode bei. Der gemeinsame
Helper ist über `@omnitron-dev/lumen-ast/diagrams` verfügbar. Für das SVG-Rendering
ist ein Browser-DOM erforderlich; PDF- und Markdown-Exporte behalten derzeit den
Diagrammquellcode bei. Setzen Sie Beschriftungen mit Satzzeichen in Anführungszeichen,
zum Beispiel `A["Infrastructure (Docker / bare-metal)"]`. Mermaid-Escape-Codes
verwenden `#quot;` oder `#40;` ohne ein HTML-`&`-Präfix. Auf schmalen Bildschirmen
können Sie das Diagramm horizontal scrollen oder seinen Quellcode aufklappen.

## Dateibäume {#file-trees}

Verwenden Sie für Verzeichnisstrukturen den integrierten Dateibaum-Block. Setzen Sie
Dateinamen in Inline-Code und Beschreibungen in gewöhnliches Markdown. Ab Lumen 0.4.8
verwenden Ordner mit untergeordneten Einträgen native, per Tastatur bedienbare
Aufklapp-Steuerelemente und starten im ausgeklappten Zustand.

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

Der Block wird als statisches HTML gerendert. Verschachtelte Listen, Dateinamen und
Anmerkungen bleiben in Such-, Markdown- und PDF-Exporten lesbar; Dateien sind keine
Schein-Links. Dies ist eine Lumen-Build-Direktive. Der Prism ResearchEditor bewahrt
sie als opaken Quellcode; der eigenständige ResearchDocument-Reader meldet eine
unbekannte Direktive, statt einen Dateibaum zu rendern.

## Selektive React-Islands {#selective-react-islands}

Ein PDX-Widget deklariert literale Props. Der Client-Einstiegspunkt der Website registriert die zugehörige React-Komponente bei `LumenShell`; die gemeinsame Portal-Runtime aktiviert sie beim deklarierten Trigger.

```jsx
<ApiExplorer hydrate="load" />
```

Der [API-Explorer](../reference/api-index.mdx) dieser Website ist ein funktionierendes Island, das auf einem generierten öffentlichen Export-Inventar basiert. Der Rest des Dokuments bleibt serverseitig gerendert und ohne JavaScript lesbar.

Unterstützte Aktivierungs-Trigger sind `load`, `idle`, `visible`, `interaction` sowie
benutzerdefinierte DOM-Event-Trigger (`on<event>`, z. B. `onopen-inspector`,
unterstützt durch `setupEventTrigger`).
Props passieren eine strikte JSON-Grenze, die von SSR und Browser gemeinsam über
`@omnitron-dev/lumen-ast/islands` genutzt wird (`MAX_ISLAND_PROPS_BYTES` = `256 KiB`,
max. `64` Verschachtelungsebenen). Nicht unterstützte Werte, Zyklen und übergroße
Props schlagen explizit fehl; sie werden nicht stillschweigend in andere Werte
umgewandelt. Beliebige Dokumentausdrücke sind kein Anwendungscode. Importieren und
registrieren Sie Anwendungskomponenten im vertrauenswürdigen Client-Einstiegspunkt.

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
`ComponentExample`, der native Quellcode-Aufklappbereich und das Zurücksetzen-Steuerelement sind ab Lumen 0.4.8 verfügbar. Fehlerisolierung in der Vorschau, progressives Syntax-Highlighting und der Einstiegspunkt `@omnitron-dev/lumen-ast/highlight` erfordern Lumen 0.4.9 oder neuer.
:::

Der Quellcode nutzt ein natives Aufklapp-Steuerelement und bleibt vor der Hydration lesbar. Ein Zurücksetzen bindet die Vorschau neu ein und lässt dabei den Quellcode geöffnet; ein clientseitiger Renderfehler bleibt auf die Vorschau beschränkt, sodass Quellcode und Zurücksetzen weiterhin verfügbar bleiben. Das Kopier-Steuerelement bewahrt den ursprünglichen Text, Kommentare und Zeilenumbrüche. Der [Prism-Katalog](../frontend/prism/components.md) verwendet denselben Rahmen.

`CodeBlock` fügt helle und dunkle Syntaxfarben hinzu, sobald sein Quellcode sichtbar wird. Er verwendet den browser-sicheren Einstiegspunkt `@omnitron-dev/lumen-ast/highlight`, der `highlightCode(code, language?, { signal? })` sowie literale Tokentypen exportiert und die angeforderte Sprachgrammatik bei Bedarf nachlädt. Durch das Übergeben eines `AbortSignal` wird der Grammatik-Download über Aufrufer hinweg geteilt, während die Tokenisierung übersprungen wird, wenn eine Navigation oder Prop-Änderungen den Block überholen (`CodeBlock` übergibt automatisch ein Effect-gebundenes Signal). Der TypeScript-Compiler und Twoslash bleiben außerhalb des Client-Bundles. Unbekannte Sprachen bleiben reiner Text; ein fehlgeschlagener Grammatik-Download zeigt einen Status neben dem vollständigen Quellcode an.

Ab 0.4.12 sind die Syntaxfarben unabhängig von der Maschinenlast. Die Tokenisierung verwendet ein deterministisches Eingabebudget: bis zu 2.500 Zeilen (bei größeren Blöcken die ersten 400), 2.048 Zeichen pro Zeile und 131.072 Zeichen insgesamt. Sie stoppt vor der ersten Zeile, die das Budget überschreitet, und behält diese Zeile sowie den gesamten nachfolgenden Quellcode als einzelnen Klartextknoten bei, wobei exakte UTF-16-Code-Units und `\n`/`\r\n`/`\r`-Zeilenenden erhalten bleiben. Beim Kopieren bleiben stets der vollständige Originalquellcode und alle Zeilenenden erhalten. Der Kopier-Controller von `LumenShell` (`DocumentCode`) verfolgt die Host-Zugehörigkeit inkrementell in einer `WeakMap` (unabhängige DOM-Entfernungen lösen keinen erneuten Scan der Codeblöcke aus), blendet Kopier-Steuerelemente innerhalb von `contenteditable="true"`-Bereichen aus, stellt sie nach dem Ende des Bearbeitungsmodus wieder her und aktualisiert Kopierziele sauber, wenn ein `<pre>` ersetzt oder in `.lumen-doc` verschoben wird.

Codeblöcke unterstützen außerdem magische Zeilenkommentare (`parseCodeDirectives` in
`@omnitron-dev/lumen-ast`): `[!code highlight]`, `[!code ++]` (Diff hinzugefügt),
`[!code --]` (Diff entfernt) und `[!code focus]` in `//`-, `#`- oder `/* */`-Kommentaren.

## Abgeleitete Typen prüfen {#inspect-inferred-types}

Ein `typescript twoslash`-Codeblock fordert eine Analyse vom tatsächlichen TypeScript-Language-Service an. Das Caret-Zeichen verweist auf das Symbol in der vorhergehenden Zeile:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

Die obige Annotation wird während des Builds dieser Website erzeugt. Sie ist keine handgeschriebene Typangabe. Die Analyse verwendet die gebündelten Standardbibliotheken des Compilers in einer eigenständigen virtuellen Datei; sie führt den Code nicht aus und importiert keine Workspace-Abhängigkeiten dieser Website.

## Mathematische Dokumente {#mathematical-documents}

Inline-Mathematik wie $E = mc^2$ und abgesetzte Gleichungen verwenden KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Der Client-Einstiegspunkt dieser Website importiert `@omnitron-dev/prism/components/research/styles.css`, sodass Vite das gemeinsame Mathematik-Stylesheet und seine Schriftarten zusammen mit den übrigen lokalen Assets veröffentlicht. Es ist kein Font-CDN erforderlich.

### Formale mathematische Umgebungen und intelligente Querverweise {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` unterstützt zehn formale mathematische Umgebungstypen
(`FORMAL_MATH_ENV_TYPES`: `axiom`, `definition`, `theorem`, `lemma`,
`proposition`, `corollary`, `proof`, `remark`, `example`, `hypothesis`) mit den
Attributen `id`, `title`, `status` (`MATH_STATUS_VALUES`: `verified`, `draft`,
`axiom`, `deprecated`), `dependsOn`, `proves`, `number`, `unnumbered`,
`of`/`for` und `access`. `MathNumberingEngine`, `resolveProofLink`,
`generateMathAnchor` und `QED_SYMBOL` steuern die automatische Nummerierung und
Beweisverknüpfung über Dokumente hinweg.

Inline stehende **intelligente Querverweise** (`@<domain>:<target>`, wie etwa
`@thm:spectral-decomp` oder `@api:CorpusGraph#resolveAnchor`) werden von
`parseSmartRef` und `splitTextWithSmartRefs` (`SMART_REF_PATTERN`) geparst und
gegen den Korpus-Graphen aufgelöst.

Setzen Sie für ein Paper `pdf.paperSections` auf die gewünschten Dokument-IDs oder Quellpfade und führen Sie dann Folgendes aus:

```bash
lumen pdf --outDir papers
```

Der Befehl schreibt mithilfe des Offline-Typst-Compilers (`compileTypst(ast, options)` aus `@omnitron-dev/lumen-ast/typst`) eine PDF-Datei pro ausgewähltem öffentlichem Dokument. `PdfOptions` / `TypstOptions` konfigurieren `paperSize` (Standard `'a4'`), `title`, `author`, `date`, `lang`, `fonts`, `abstract`, benutzerdefinierte `fontData` (bis zu `16` Dateien / `32 MiB`), `timeoutMs` (Standard `30_000`, max. `120_000`) und `signal`. Die gebündelten Offline-Schriftarten sind `NewCM10-*`, `NewCMMath-Regular.otf` und `DejaVuSansMono.ttf`; harte Limits begrenzen den Typst-Quellcode auf `2 MiB`, die erzeugte PDF auf `64 MiB`, einzelne Gleichungen auf `32 KiB` und die Parallelität auf `4` Worker. Das Ausgabeverzeichnis ist erforderlich; eine leere öffentliche Auswahl oder ein unbekannter `pdf.paperSections`-Eintrag schlägt vor der Kompilierung fehl. Dokument-IDs bestimmen die PDF-Dateinamen innerhalb dieses Verzeichnisses; absolute Pfade und Pfad-Traversal werden abgelehnt. Nicht unterstützte mathematische Befehle schlagen explizit fehl. HTML-`katexMacros` definieren keine PDF-Makros; Diagrammblöcke behalten in der PDF-Ausgabe ihren Quellcode bei.

Verwenden Sie `lumen types --outDir generated`, um TypeScript-Unions für öffentliche Dokument-IDs, Routen und IDs mathematischer Objekte zu exportieren. Ein absichtlich leerer Korpus erzeugt `never`-Unions. Beide Exportbefehle lehnen Parsing-Fehler ab und ersetzen ihre gesamte vorherige Generierung über Lumens verifizierten Publisher. Eine fehlgeschlagene Kompilierung bewahrt die vorherige Ausgabe. Verwenden Sie für jeden Export ein eigenes Verzeichnis, getrennt von der Ausgabe der statischen Website sowie deren über- oder untergeordneten Verzeichnissen.

Das konfigurierte Quellverzeichnis (standardmäßig `docs`) muss existieren. Es darf leer sein, einschließlich einer Website, die ausschließlich Inhalte in `pagesDir` besitzt; ein explizit konfiguriertes Pages-Verzeichnis muss ebenfalls existieren. Ein fehlendes Verzeichnis ist ein Fehler, kein leerer Korpus.

## Isoliertes Beispiel ausführen {#run-an-isolated-example}

Dieses JavaScript-Snippet läuft in einem dedizierten Browser-Worker mit einer
Capability-freien QuickJS-Runtime. Es hat keinen Zugriff auf Netzwerk, DOM,
Dateisystem oder Host-Anmeldedaten. Eine Bearbeitung des Snippets ändert nur
dieses lokale Beispiel; es ruft keinen Omnitron-Dienst auf.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Der obige Editor startet mit dem literalen `code`-Wert aus diesem PDX-Widget:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Führen Sie den ursprünglichen Ausdruck aus, um `[2, 4, 6]` zu erzeugen. Ändern Sie den Multiplikator und führen Sie ihn erneut aus. Setzen Sie den Ausdruck zurück, indem Sie die Seite neu laden. Ein Timeout oder ein ungültiger Ausdruck erscheint im Ergebnisbereich; ein nachfolgender Lauf startet eine frische Ausführung.

Anwendungen, die ihren eigenen interaktiven Playground einbetten, können `NetronPlayground`
und `executeSandboxedCode` aus `@omnitron-dev/lumen-ui` verwenden (`mode: 'local' | 'server'`,
`execute`, `timeoutMs`, `readOnly`, `snapshot`, `onExecute`).

## Breite Inhalte lesen {#reading-wide-content}

Code, Tabellen, Diagramme und die Liste der API-Symbole behalten ihr eigenes natives Scrollverhalten bei.
Interne Scrollbalken bleiben schmal und werden beim Überfahren mit der Maus oder bei Tastaturfokus eingeblendet, ohne das Layout zu verändern. Im Touch- und Hoher-Kontrast-Modus bleibt die native Sichtbarkeit erhalten.
Navigieren Sie mit der Tab-Taste zu einem Codeblock, einer Tabelle oder einem Diagramm und scrollen Sie anschließend mit den Pfeiltasten; Dateibäume nutzen ihre bestehenden Aufklapp-Steuerelemente. Das statische HTML bleibt auch ohne clientseitiges JavaScript nutzbar.

In einer Markdown-Tabelle kennzeichnet die Trennlinie aus Bindestrichen die Spaltenüberschriften. Fügen Sie einen abschließenden Doppelpunkt hinzu, um eine numerische Spalte rechtsbündig auszurichten, oder Doppelpunkte an beiden Enden, um sie zu zentrieren. Dieses Handbuch enthält den Fix für den Lumen-Renderer, der diese Einstellungen in HTML und PDF beibehält. Sein Markdown-Spiegel behält die ursprüngliche Ausrichtung bei. Sie können die Tabelle in [der Paketliste](../reference/packages.md) ansehen.

## Ergebnis überprüfen {#verify-the-result}

Führen Sie während des Schreibens `lumen check` aus, erstellen Sie anschließend den Build und prüfen Sie die tatsächliche Ausgabe. Dass ein Parser ein Widget akzeptiert, ist kein Beweis dafür, dass die zugehörige registrierte Komponente geladen wurde; testen Sie sie in der Produktionsvorschau. Überprüfen Sie den Tastaturfokus, schmale Viewports und beide Farbthemes.

## Programmatische AST- und UI-Einstiegspunkte {#programmatic-ast-and-ui}

Benutzerdefinierte Build-Tools, Editoren und interaktive Islands können den zugrunde liegenden AST-Compiler und die UI-Primitive direkt verwenden, ohne die CLI über eine Shell aufrufen zu müssen:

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

`projectTextRange(input, leaf, rendered, space, range)` bildet nullbasierte, halboffene UTF-16-Bereiche (`LumenTextRange`) in beide Richtungen (`'text'` → `'source'` oder `'source'` → `'text'`) ab, lässt dabei ausschließlich die Zeilenend-Normalisierung CRLF/CR → LF zu und gibt `{ kind: 'unavailable', reason }` zurück, sobald Positionen fehlen, Text transformiert wurde, Grenzen ungültig sind oder eine Grenze ein CRLF- bzw. Surrogat-Paar teilt.

| Einstiegspunkt | Wichtige Exporte |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `parseSafeFrontmatter`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `projectDocumentAccess`, `buildTableOfContents`, `computeTocFromNodes`, `slugifyHeading`, `validateFrontmatter`, `createDocumentAccessPredicate`, `renderKaTeX`, `parseTwoslashAnnotations`, `renderCodeBlockHtml`, `sanitizeUrl`, `sanitizeTypstPaperSize`, `escapeTypst`, `LumenMacroRegistry`, `LumenHighlighter`, `getShikiHighlighter`, `defaultHighlighter`, sowie AST-Type-Guards (`isHeading`, `isParagraph`, `isText`, `isCodeBlock`, `isAdmonition`, `isTabs`, `isJsxWidget`, `isMathInline`, `isMathBlock`, `isMathEnvironment`, `isDiagram`, `isSmartRef`, `isFormalMathEnv`) |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui` | `ApiExplorer`, `MermaidDiagram`, `NetronPlayground`, `executeSandboxedCode`, `getIslandComponent`, `getLumenDiagramMessages` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger`, `setupEventTrigger` |


## Siehe auch {#see-also}

- [Architektur und Verifizierungsgrenzen](./architecture.md)
- [Funktionierendes Showcase](./showcase.md)
- [Anwendungsfälle](./use-cases.md)
- [Build dieser Website](./this-site.md)
