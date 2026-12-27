---
id: "de/lumen/authoring"
slug: "/de/docs/lumen/authoring"
title: "Inhalte mit Lumen verfassen"
description: "Erstellen Sie eine Lumen-Seite mit Links, Tabs, ausführbaren Beispielen, Mathematik und Diagrammen."
locale: "de"
canonicalId: "lumen/authoring"
canonicalSha256: "3287fa2847a3c2bd"
---

# Inhalte mit Lumen verfassen {#authoring-with-lumen}

Halten Sie das Dokument als statisches HTML nutzbar. Fügen Sie eine Island dort hinzu, wo Interaktion den Lesenden beim Prüfen eines Ergebnisses hilft.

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

## Eine Quelle, mehrere Lesende {#one-source-multiple-readers}

:::note{title="Den Vertrag sichtbar halten"}
Geben Sie Eigentumsverhältnisse, Voraussetzungen, Fehlerverhalten und Bereinigung direkt neben dem Beispiel an. Suche und Agenten-Exporte sehen denselben öffentlichen Dokumentbaum.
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

Öffnen Sie **Diagrammquelle** unterhalb der Zeichnung, um die Mermaid-Eingabe anzuzeigen. Es handelt sich um dieselbe Eingabe, die der Browser rendert.

Mermaid-Diagramme nutzen die echte Browser-Engine einschließlich ihrer ELK-Layouts. Statisches HTML behält den lesbaren Diagramm-Quellcode bei. Der Client registriert `MermaidDiagram` und lädt die Engine, sobald die Island sichtbar wird; ungültige Diagramme zeigen einen Fehler an und behalten ihren Quellcode bei. Der gemeinsame Helper ist über `@omnitron-dev/lumen-ast/diagrams` verfügbar. Für das SVG-Rendering ist ein Browser-DOM erforderlich; PDF- und Markdown-Exporte behalten derzeit den Diagramm-Quellcode bei. Setzen Sie Beschriftungen mit Satzzeichen in Anführungszeichen, zum Beispiel `A["Infrastructure (Docker / bare-metal)"]`. Mermaid-Escape-Codes verwenden `#quot;` oder `#40;` ohne ein HTML-Präfix `&`. Scrollen Sie auf schmalen Bildschirmen das Diagramm horizontal oder klappen Sie dessen Quellcode aus.

## Dateibäume {#file-trees}

Verwenden Sie den integrierten Dateibaum-Block für Verzeichnisstrukturen. Belassen Sie Dateinamen in Inline-Code und Beschreibungen in gewöhnlichem Markdown. Ab Lumen 0.4.8 verwenden Ordner mit untergeordneten Einträgen native, per Tastatur bedienbare Aufklapp-Steuerelemente und sind standardmäßig ausgeklappt.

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

Der Block wird als statisches HTML gerendert. Verschachtelte Listen, Dateinamen und Anmerkungen bleiben in der Suche sowie in Markdown- und PDF-Exporten lesbar; Dateien sind keine vorgetäuschten Links. Dies ist eine Lumen-Build-Direktive. Der Prism ResearchEditor bewahrt sie als opaken Quellcode auf; der eigenständige ResearchDocument-Reader meldet eine unbekannte Direktive, anstatt einen Dateibaum zu rendern.

## Selektive React-Islands {#selective-react-islands}

Ein PDX-Widget deklariert literale Props. Der Client-Einstiegspunkt der Website registriert die zugehörige React-Komponente bei `LumenShell`; die gemeinsame Portal-Runtime aktiviert sie beim deklarierten Trigger.

```jsx
<ApiExplorer hydrate="load" />
```

Der [API-Explorer](../reference/api-index.mdx) dieser Website ist eine funktionierende Island, die auf einem generierten Inventar öffentlicher Exporte basiert. Der Rest des Dokuments bleibt serverseitig gerendert und auch ohne JavaScript lesbar.

Unterstützte Aktivierungs-Trigger sind `load`, `idle`, `visible` und `interaction`. Props überschreiten eine strikte JSON-Grenze, die SSR und Browser über `@omnitron-dev/lumen-ast/islands` gemeinsam nutzen. Nicht unterstützte Werte, Zyklen und zu große Props schlagen explizit fehl; sie werden nicht stillschweigend in andere Werte umgewandelt. Beliebige Dokumentausdrücke sind kein Anwendungscode. Importieren und registrieren Sie Anwendungskomponenten im vertrauenswürdigen Client-Einstiegspunkt.

## Komponenten-Quellcode {#component-source}

Verwenden Sie `ComponentExample` aus `@omnitron-dev/lumen-ui/blocks`, um eine vertrauenswürdige React-Vorschau direkt neben dem exakten Modul bereitzustellen, das sie implementiert:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Versionsanforderungen"}
`ComponentExample`, die native Source-Ansicht und das Reset-Steuerelement sind ab Lumen 0.4.8 verfügbar. Die Fehlerisolation der Vorschau, progressives Syntax-Highlighting und der Einstiegspunkt `@omnitron-dev/lumen-ast/highlight` erfordern Lumen 0.4.9 oder neuer.
:::

Die Source-Ansicht nutzt ein natives Aufklapp-Element und bleibt schon vor der Hydration lesbar. Reset bindet die Vorschau neu ein, während der Quellcode geöffnet bleibt; ein Client-Render-Fehler bleibt auf die Vorschau beschränkt, sodass Source und Reset weiterhin verfügbar sind. Die Kopier-Schaltfläche erhält den Originaltext, Kommentare und Zeilenumbrüche. Der [Prism-Katalog](../frontend/prism/components.md) verwendet denselben Rahmen.

`CodeBlock` fügt helle und dunkle Syntaxfarben hinzu, sobald sein Quellcode sichtbar wird. Er verwendet den browser-sicheren Einstiegspunkt `@omnitron-dev/lumen-ast/highlight`, der `highlightCode` sowie literale Token-Typen exportiert und die angeforderte Sprachgrammatik bei Bedarf lädt. Der TypeScript-Compiler und Twoslash bleiben außerhalb des Client-Bundles. Unbekannte Sprachen bleiben Klartext; ein fehlgeschlagener Grammatik-Download zeigt neben dem vollständigen Quellcode einen Status an.

Ab Version 0.4.12 sind die Syntaxfarben unabhängig von der Systemauslastung. Die Tokenisierung nutzt ein deterministisches Eingabebudget: bis zu 2.500 Zeilen (bei größeren Blöcken die ersten 400), 2.048 Zeichen pro Zeile und 131.072 Zeichen insgesamt. Sie stoppt vor der ersten Zeile, die das Budget überschreitet, und belässt diese sowie den gesamten nachfolgenden Quellcode als Klartext. Beim Kopieren bleiben stets der vollständige Originalquellcode und die Zeilenenden erhalten.

## Abgeleitete Typen prüfen {#inspect-inferred-types}

Ein `typescript twoslash`-Codeblock fordert eine Analyse vom tatsächlichen TypeScript-Sprachdienst an. Das Caret-Zeichen verweist auf das Symbol in der vorhergehenden Zeile:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

Die obige Annotation wird während des Builds dieser Website generiert. Sie ist keine von Hand geschriebene Typbeschriftung. Die Analyse nutzt die mitgelieferten Standardbibliotheken des Compilers in einer eigenständigen virtuellen Datei; sie führt den Code nicht aus und importiert keine Workspace-Abhängigkeiten dieser Website.

## Mathematische Dokumente {#mathematical-documents}

Inline-Mathematik wie $E = mc^2$ und abgesetzte Gleichungen verwenden KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Der Client-Einstiegspunkt dieser Website importiert `@omnitron-dev/prism/components/research/styles.css`, sodass Vite das gemeinsame Mathematik-Stylesheet und seine Schriftarten zusammen mit den anderen lokalen Assets veröffentlicht. Es ist kein Font-CDN erforderlich.

Setzen Sie für ein Paper `pdf.paperSections` auf die gewünschten Dokument-IDs oder Quellpfade und führen Sie dann Folgendes aus:

```bash
lumen pdf --outDir papers
```

Der Befehl schreibt mithilfe des Offline-Typst-Compilers eine PDF-Datei pro ausgewähltem öffentlichem Dokument. Das Ausgabeverzeichnis ist erforderlich; eine leere öffentliche Auswahl oder ein unbekannter Eintrag in `pdf.paperSections` schlägt vor der Kompilierung fehl. Dokument-IDs bestimmen die PDF-Dateinamen innerhalb dieses Verzeichnisses; absolute Pfade und Path-Traversal werden abgewiesen. Nicht unterstützte mathematische Befehle schlagen explizit fehl. Die `katexMacros` für HTML definieren keine PDF-Makros; Diagrammblöcke behalten in der PDF-Ausgabe ihren Quellcode bei.

Verwenden Sie `lumen types --outDir generated`, um TypeScript-Unions aus öffentlichen Dokument-IDs, Routen und IDs mathematischer Objekte zu exportieren. Ein absichtlich leerer Korpus erzeugt `never`-Unions. Beide Exportbefehle weisen Parsing-Fehler zurück und ersetzen ihre gesamte vorherige Generierung über Lumens verifizierten Publisher. Bei einer fehlgeschlagenen Kompilierung bleibt die vorherige Ausgabe erhalten. Verwenden Sie für jeden Export ein eigenes Verzeichnis, getrennt von der Ausgabe der statischen Website sowie deren über- oder untergeordneten Verzeichnissen.

Das konfigurierte Quellverzeichnis (standardmäßig `docs`) muss existieren. Es darf leer sein, einschließlich bei einer Website, die ausschließlich Inhalte in `pagesDir` enthält; ein explizit konfiguriertes Seitenverzeichnis muss ebenfalls existieren. Ein fehlendes Verzeichnis ist ein Fehler, kein leerer Korpus.

## Ein isoliertes Beispiel ausführen {#run-an-isolated-example}

Dieses JavaScript-Snippet läuft in einem dedizierten Browser-Worker mit einer fähigkeitsfreien QuickJS-Runtime. Es hat keinen Zugriff auf Netzwerk, DOM, Dateisystem oder Host-Anmeldedaten. Das Bearbeiten des Snippets ändert nur dieses lokale Beispiel; es wird kein Omnitron-Dienst aufgerufen.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Der obige Editor startet mit dem literalen `code`-Wert aus diesem PDX-Widget:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Führen Sie den ursprünglichen Ausdruck aus, um `[2, 4, 6]` zu erzeugen. Ändern Sie den Multiplikator und führen Sie ihn erneut aus. Setzen Sie den Ausdruck zurück, indem Sie die Seite neu laden. Eine Zeitüberschreitung oder ein ungültiger Ausdruck erscheint im Ergebnisbereich; ein nachfolgender Durchlauf startet eine frische Ausführung.

## Breite Inhalte lesen {#reading-wide-content}

Code, Tabellen, Diagramme und die API-Symbolliste behalten ihr eigenes natives Scrollen bei. Interne Bildlaufleisten bleiben schmal und erscheinen beim Überfahren mit der Maus oder bei Tastaturfokus, ohne das Layout zu verändern. Touch- und Hochkontrastmodi behalten die native Sichtbarkeit bei. Nutzen Sie die Tab-Taste, um zu einem Codeblock, einer Tabelle oder einem Diagramm zu gelangen, und anschließend die Pfeiltasten zum Scrollen; Dateibäume verwenden ihre vorhandenen Aufklapp-Steuerelemente. Das statische HTML bleibt ohne Client-JavaScript nutzbar.

In einer Markdown-Tabelle markiert die Zeile aus Bindestrichen die Spaltenüberschriften. Fügen Sie am Ende einen Doppelpunkt hinzu, um eine numerische Spalte rechtsbündig auszurichten, oder an beiden Enden einen Doppelpunkt, um sie zu zentrieren. Dieses Handbuch enthält die Korrektur am Lumen-Renderer, die diese Ausrichtungen in HTML und PDF beibehält. Sein Markdown-Spiegel behält die ursprüngliche Ausrichtung bei. Sie können die Tabelle in [der Paketliste](../reference/packages.md) einsehen.

## Das Ergebnis prüfen {#verify-the-result}

Führen Sie während des Schreibens `lumen check` aus, erstellen Sie dann den Build und prüfen Sie die tatsächliche Ausgabe. Dass ein Parser ein Widget akzeptiert, ist kein Beweis dafür, dass die registrierte Komponente geladen wurde; testen Sie sie in der Produktionsvorschau. Prüfen Sie Tastaturfokus, schmale Viewports und beide Farbthemes.


## Siehe auch {#see-also}

- [Architektur und Verifizierungsgrenzen](./architecture.md)
- [Funktionsfähige Demo](./showcase.md)
- [Anwendungsfälle](./use-cases.md)
- [Der Build dieser Website](./this-site.md)
