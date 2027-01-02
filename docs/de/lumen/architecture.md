---
id: "de/lumen/architecture"
slug: "/de/docs/lumen/architecture"
title: "Lumen-Architektur"
description: "Verfolgen Sie ein Dokument durch Parsing, Zugriffsprojektion, statisches Rendering, lokale Suche und Browser-Aktivierung."
locale: "de"
canonicalId: "lumen/architecture"
canonicalSha256: "ae98326d8e231679"
---

# Lumen-Architektur {#lumen-architecture}

Lumen trennt Dokumentbedeutung, Veröffentlichung und Browser-Verhalten. Der Compiler erzeugt einen typisierten Baum; der Corpus weist Dokumentidentitäten zu und löst Referenzen auf; der Publisher gibt die Artefakte für eine ausgewählte Zielgruppe aus. Vertrauenswürdige React-Komponenten machen anschließend ausgewählte Bereiche interaktiv. Durch diese Trennung kann dasselbe Dokument eine Webseite, einen Markdown-Client, einen Suchindex oder ein PDF speisen, ohne dass die Quelle als Anwendungsmodul behandelt werden muss.

## Pipeline erkunden {#explore-the-pipeline}

Wählen Sie eine Phase in diesem funktionsfähigen Prism-Beispiel aus. Die Bereiche für Parsing, Link-Auflösung, Verifizierung, Projektion und Veröffentlichung zeigen Ergebnisse, die über die installierten Lumen-APIs für einen kleinen fiktiven Corpus erfasst wurden. Die Phase **Aktivieren** enthält eine echte Aktualisierung des React-States. Die Phasenauswahl selbst erstellt weder eine Website neu noch startet sie einen Dienst.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="de" />

Die Phase **Verifizieren** vergleicht einen akzeptierten Link mit einem fehlenden Ziel; **Projizieren** zeigt, warum sich das Entfernen geschützter Inhalte vor der Veröffentlichung vom Ausblenden im Browser unterscheidet. Mit **Rendern** können Sie HTML, Markdown, Sucheinträge und den Agenten-Index untersuchen. Der Quellcode-Bereich zeigt die hier verwendete Beispielkomponente.

## Ein Dokument verfolgen {#follow-a-document}

| Phase | Eingabe | Ausgabe | Läuft in |
| --- | --- | --- | --- |
| Parsen | Markdown/PDX und Frontmatter | `LumenDocumentAst`, Positionen und Diagnosen | Build-Prozess; Parsing-APIs sind auch eigenständig nutzbar |
| Zusammensetzen | Geparste Dokumente und Routen-Konfiguration | `CorpusGraph` mit IDs, Routen, Ankern und deklarierten Beziehungen | Build-Prozess |
| Verifizieren | Graph, Dokumentbäume und ausgewählte Gates | Benannte Ergebnisse mit Fehlern oder Warnungen | CLI oder Ihrer eigenen Integration |
| Projizieren | Corpus plus Zielgruppenrollen | Zulässige Dokumente und Abschnitte mit abgeleiteten Metadaten | Vor öffentlichem Rendering, Indexierung und Exporten |
| Veröffentlichen | Projizierte Dokumente, vertrauenswürdiges Layout und Island-Registry | HTML, gebündelte Assets, Pagefind-Dateien, Markdown-Spiegel und Agenten-Exporte | Build-Prozess |
| Aktivieren | Veröffentlichtes HTML, Island-Deskriptoren und Client-Registry | Interaktive Komponenten unter `LumenShell` | Browser der Lesenden |

Die Phasen beschreiben Zuständigkeiten, nicht das Versprechen, dass jeder Befehl jedes Gate ausführt. Die [Verifizierungstabelle](#what-checks-prove) erläutert diese Unterscheidung. Die Browser-Aktivierung parst weder den gesamten Quell-Corpus erneut, noch startet sie einen Titan-Dienst.

## Ein Dokument sind Daten; eine Komponente ist vertrauenswürdiger Code {#a-document-is-data-a-component-is-trusted-code}

Der öffentliche Einstiegspunkt `@omnitron-dev/lumen-ast` exportiert `parseDocument`, `parseDocumentSync`, typisierte Knoten und Transformationen. Der Parser akzeptiert Markdown, unterstützte Direktiven und literale PDX-Widgets. Er führt keine MDX-Importe, beliebigen JavaScript-Ausdrücke oder Event-Handler-Ausdrücke aus dem Dokumenttext aus.

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

Ein Widget benennt eine Komponente in der vertrauenswürdigen Registry der Website und übergibt serialisierbare Daten. Der Build benötigt diese Komponente, um eine brauchbare initiale Vorschau zu erzeugen; der Browser benötigt die entsprechende Registrierung, um das Verhalten anzubinden. Eine fehlende Registrierung ist ein Integrationsfehler und keine neue Komponente, die aus ihrem Namen abgeleitet wird.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` ist der Wrapper dieser Website um `ComponentExample` aus Lumen UI (`@omnitron-dev/lumen-ui/blocks`); es handelt sich dabei nicht um ein integriertes Lumen-Tag, das in jedem Projekt verfügbar ist. Sein Quellcode und seine Vorschau stammen aus demselben Beispielmodul. Einzelheiten zur Registrierung und zur Quellcode-Anzeige finden Sie unter [Authoring](./authoring.md).

## Der Graph verbindet Dokumente {#the-graph-connects-documents}

`CorpusGraph` speichert Dokument-IDs, Quellpfade, Ausgaberouten, Überschriftenanker, mathematische Objekte und Beziehungen. Links können über den Graphen aufgelöst werden, anstatt sich allein auf Dateinamen zu verlassen. Explizite Abhängigkeitskanten nehmen an der Abhängigkeitsreihenfolge teil; gewöhnliche Navigationslinks dürfen Zyklen bilden.

`lumen types --outDir generated` veröffentlicht Unions öffentlicher Dokument-IDs, Routen und IDs mathematischer Objekte. Anwendungen können diese Deklarationen dort verwenden, wo sie eine Überprüfung von Bezeichnern zur Compile-Zeit benötigen. Dadurch wird nicht automatisch jeder Markdown-Link oder jede beliebige Zeichenkette im Anwendungscode typisiert.

## Was Prüfungen belegen {#what-checks-prove}

| Prüfung | Implementierter Nachweis | Grenze |
| --- | --- | --- |
| Parsing und Routen-Zusammenstellung | Syntaxdiagnosen; doppelte IDs/Routen und ungültige Routen werden zurückgewiesen | Ein gültiges Dokument kann dennoch eine falsche Aussage enthalten |
| `linksGate` und `anchorsGate` | Interne Ziele und Fragmente werden im Corpus aufgelöst | Externe URLs und das HTTP-Verhalten im Deployment erfordern separate Prüfungen |
| `codeDefaultsGate` | Ausgewählte dokumentierte Standardwerte werden mit unterstützten TypeScript-Deklarationen verglichen, einschließlich explizit referenzierter Quelldateien | Nicht jeder Runtime-Standardwert oder Konfigurationszweig kann abgeleitet werden |
| `undocumentedExportsGate` | Deklarierte Symbole und ausgewählte Quell-Exporte werden mit Dokumentationsnachweisen abgeglichen | Die Erwähnung eines Symbols belegt noch keine Verhaltensabdeckung |
| `codeExamplesGate` | Leere Codeblöcke auf oberster Ebene werden zurückgewiesen | Beispiele werden weder kompiliert noch ausgeführt |
| `mathKernelGate` | Mathematische Abhängigkeits-/Referenzintegrität, Zyklusprüfungen und Diagnosen für veraltete Übersetzungen | Es ist kein Beweisassistent und kein Theoremprüfer |
| Ein `typescript twoslash`-Codeblock | Analyse dieses Codeblocks durch den TypeScript Language Service mit den mitgelieferten Standardbibliotheken | Das Beispiel wird nicht ausgeführt und die Workspace-Abhängigkeiten dieser Website werden nicht aufgelöst |

`lumen check` führt den integrierten Satz von Gates sowie konfigurierte benutzerdefinierte Gates aus; `--gates` wählt eine Teilmenge aus. `lumen build` führt Parsing-/Routenprüfungen, konfigurierte Link-/Ankerprüfungen und benutzerdefinierte Gates durch. Es führt nicht implizit die gesamte `check`-Suite aus. Konfigurieren Sie defekte Links und Anker als `throw`, wenn die Veröffentlichung bei solchen Fehlern anhalten muss.

Dieses Repository fügt Quell-, Import-, Routen- und Browserprüfungen hinzu, um seine eigenen Zusicherungen abzudecken. Diese Skripte gehören zur Website-Integration und sind keine Fähigkeiten, die ein neues Lumen-Projekt automatisch erbt. Ein Fehlschlag sollte seinen Nachweis benennen: Parsing-Fehler, nicht aufgelöster Anker, ungültiger Import, nicht barrierefreies Steuerelement oder ungenauer Text.

## Eine öffentliche Projektion, mehrere Ausgaben {#one-public-projection-several-outputs}

Die Standardzielgruppe ist anonym. `projectDocumentAst`, `projectCorpusDocument` und `projectCorpus` wenden Zugriffsregeln an, bevor öffentliche Ausgaben abgeleitet werden, erstellen `headers` aus sichtbaren Überschriften neu und leiten abgeleitete Titel aus der ersten sichtbaren Überschrift (oder Dokument-ID) erneut ab, sodass geschützte Abschnitte niemals in `<title>`, `og:title`, `llms.txt` oder `llms-full.txt` gelangen. Der projizierte Baum liefert Inhalte für HTML, Suchtext, Markdown-Spiegel und Agenten-Exporte (einschließlich aufgeteilter sprachspezifischer `llms-full/<locale>/NNNN.txt`-Teile, wenn `llmsFull: { mode: 'split', maxBytes }` konfiguriert ist). Öffentliche Navigations- und Layoutdaten müssen denselben projizierten Corpus verwenden.

Ein statisches Artefakt verfügt über keine Identitätsprüfung zur Anfragezeit. Jeder, der einen privilegierten Build erhält, kann dessen Dateien lesen, einschließlich Such-Shards und Markdown-Exporten. Halten Sie öffentliche und privilegierte Artefakte in getrennten Veröffentlichungsgrenzen und prüfen Sie alle Ausgabeformate. Das Ausblenden eines Navigationselements ist keine Zugriffsrichtlinie.

Pagefind erstellt während des Builds einen lokalen Index. Der Browser ruft die veröffentlichten Module und Shards vom Host der Website ab; gewöhnliche Abfragen erfordern weder ein Such-SaaS noch einen Titan-Endpunkt. Ihre Hosting-Protokolle, benutzerdefinierte Islands, Analytics und zusätzliche Suchanbieter bleiben separate Datenschutzentscheidungen. Pagefind indexiert jedes Dokument unter seinem kanonischen Locale (und fällt nur dann auf den konfigurierten Standard zurück, wenn keines angegeben ist), gibt sprachspezifische Titelindizes (`lumen-titles.<tag>.<hash>.json`) aus und erzeugt – wenn die japanische ICU-Unterstützung eindeutige Grenzen erkennt – eine verifizierte japanische Segmentierungstabelle (`lumen-segments.ja.<hash>.json`), die bei Bedarf mit Digest-Verifizierung geladen wird. Sowohl Worker- als auch Inline-Suchclients verwenden den SHA-256-Hash von `pagefind-entry.json` als Metadaten-Cache-Tag, erlauben 15 Sekunden Leerlaufzeit / 90 Sekunden Gesamtzeit pro Dateiübertragung und führen bei vorübergehenden Netzwerk-/408-/429-/5xx-Fehlern einen Wiederholungsversuch unter Umgehung des Caches durch; deployen Sie das gesamte `pagefind/`-Verzeichnis zusammen und validieren Sie die ausgegebenen Sprachindizes explizit.

Für ein Handbuch, das unter `/manual/` gehostet wird, verweisen Sie mit einem benutzerdefinierten `LumenSearchDialog` auf `/manual/pagefind/pagefind.js`. Lumen 0.4.13 speichert Routen relativ zum Index und überlässt Pagefind die Auflösung des Deployment-Präfixes. Seine öffentlichen `buildSearchIndex`-Einträge enthalten den vollständigen Website-Pfad und berücksichtigen `trailingSlash`. `LumenSearchDialog` akzeptiert außerdem `describeResult` (gekoppelt mit `resolveSearchSelection`), um veröffentlichte Kapitelanker gegen ein Manifest zu validieren und bei einer fehlenden Übersetzung die `contentLocale` des verfügbaren Kapitels ohne zusätzliche Netzwerkanfragen zu ermitteln.

## Statisches HTML und selektive React-Aktivierung {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` exportiert `LumenShell`, Island-Runtime-Primitive sowie Navigations- und Suchkomponenten. Islands teilen sich den React-Provider-Kontext der Shell. Ihr `load`-, `idle`-, `visible`-, `interaction`- oder benutzerdefinierter `on<event>`-Trigger steuert den Aktivierungszeitpunkt (Props überschreiten eine strikte JSON-Grenze, die auf `MAX_ISLAND_PROPS_BYTES` = `256 KiB` und `64` Verschachtelungsebenen begrenzt ist). Die Runtime behält die Server-Vorschau bei, bis deren Ersatz committet wird; das Quell-HTML bleibt verfügbar, während nachgelagerter Code geladen wird. Während der Vorschau-Übergabe prüft `replacePreview`, ob das Ersatz-Fokusziel oder eines seiner übergeordneten Elemente deaktiviert, ausgeblendet, inert oder `aria-hidden="true"` ist, und belässt den Fokus auf dem Vorschau-Steuerelement, wenn ein Ersatz vor assistiven Technologien verborgen ist.

Dieses Handbuch stellt einen websiteweiten Client für Header, Suche und Beispiele bereit. Bei Projekten mit dem Standardlayout und -Client lädt Lumen den Client auf Seiten, die Dokument-Tabs, Diagramme oder Widgets enthalten. Ein Handbuch, dessen einziges Steuerelement eine `:::tabs`-Gruppe ist, erhält Tastaturnavigation, und einfache Markdown-Seiten im selben Build benötigen kein Client-Skript. Alle Panels bleiben vor der Aktivierung lesbar. Während der Tab-Hydratation hat ein Panel, das bereits den Tastaturfokus enthält, Vorrang vor dem URL-Fragment und überträgt seinen Wert auf passende `syncKey`-Gruppen, während `LumenShell` das Einklappen statischer Tab-Panels aufschiebt, bis ein aktiver Zeigerdruck an beliebiger Stelle im Dokument abgeschlossen ist, sodass sich Links unterhalb einer Tab-Gruppe bei einem Klick nicht verschieben.

Ein Island ist keine Sicherheits-Sandbox. Sein vertrauenswürdiger Komponentencode verfügt über die regulären Fähigkeiten Ihrer Client-Anwendung. Der isolierte QuickJS-Playground ist ein separater Ausführungsmechanismus mit einer anderen Grenze. Nutzen Sie das verzögerte Laden eines Islands nicht als Zugriffsbeschränkung.

Mermaid ist ebenfalls eine eigenständige Browser-Workload: Die eigentliche Engine wandelt den Diagrammquelltext nach der Aktivierung in SVG um. Ohne JavaScript behalten Lesende den Quelltext-Fallback. Syntax-Highlighting, explizit angeforderte Twoslash-Analysen und KaTeX-HTML-Schriftsatz können bereits während des Builds erfolgen. Diese Vorgänge verursachen unterschiedliche Kosten und sollten nicht pauschal zu der Behauptung zusammengefasst werden, dass jedes Feature statisch sei.

### Rendern eines großen Korpus {#rendering-a-large-corpus}

Ab Lumen 0.4.13 verarbeitet der Renderer standardmäßig vier Dokumente gleichzeitig. Setzen Sie
`renderConcurrency` in `lumen.config.ts`, um eine andere positive ganze Zahl
zu wählen. Die 30-Sekunden-Frist einer Seite beginnt, sobald ihr Rendering startet. Schlägt
eine Seite fehl, bricht Lumen die aktiven Renderings ab und behält die vorherige veröffentlichte
Generation bei. Routen und Manifest-Einträge folgen der Korpusreihenfolge, selbst wenn eine spätere
Seite zuerst fertig wird. Der Renderer gibt zwischen den Seiten die Kontrolle ab, damit pausierte React-Vorschauen
während eines parallelen Builds fertig geladen werden können. Bei statischen Builds mit einer einzigen
unveränderlichen Prism-Identität deduplizieren `externalSsrStyles: true`, `cacheSsrThemes: true`
(gestützt durch `createPrismSsrThemeScope()` aus `@omnitron-dev/prism/core`),
`singleClientStylesheet: true` und `compactCodeLines: true` gemeinsame
CSS- und Zeilen-Wrapper über alle Seiten hinweg. Wenn `externalSsrStyles: true` aktiv ist,
hält der Client-Build das SSR-Style-Handoff-Bootstrap und dessen statische Importe
im initialen Chunk (`$initial`) zusammen, sodass servergerenderte Styles
übernommen werden, bevor sich gemeinsame Client-Caches initialisieren, während verzögert geladene interaktive Beispiele weiterhin bei Bedarf aufgeteilt werden. Veröffentlichte Generationsnachweise in `.lumen-generation.json` sortieren Inventarpfade deterministisch, unabhängig von der Abschlussreihenfolge paralleler Renderings. Programmatische Konsumenten umschließen Korpusladen, Prüfungen und Rendering mit `withLumenProject(root, async ({ config, build }) => { ... })`.
[Statischer Renderer](https://github.com/omnitron-dev/omni/blob/v0.4.51/packages/lumen/src/ssg/ssg-engine.ts)

## Formate und Runtime-Einstiegspunkte {#formats-and-runtime-entry-points}

| Bedarf | Öffentlicher Einstiegspunkt oder Befehl | Integrationsgrenze |
| --- | --- | --- |
| Dokument parsen oder transformieren | `@omnitron-dev/lumen-ast` | Typisierter Baum und Ausgabetransformationen |
| Browser-Highlighting oder -Diagramme | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Spezifisches Browser-Feature laden; breiten serverorientierten Import vermeiden |
| Statisches Projekt | `@omnitron-dev/lumen`, `lumen check/build/serve` | Build-Konfiguration, Korpus, Layout und Deployment |
| Gemeinsame UI und Islands | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Komponenten und Client-Verhalten explizit registrieren |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Reiner Node-Offline-Typst-Worker; ausgewählte Papierabschnitte und Schriftarten |
| Lokaler Agentenzugriff | `lumen mcp --stdio` | Anonyme lokale Korpusprojektion; reiner Node-MCP-Vertrag |
| Authentifizierte Live-Dokumente | `@omnitron-dev/titan-lumen` | Host-Anwendung, zugelassene Netron-Identität, Persistenz und Richtlinien |

Der PDF-Export nutzt einen echten Typst-Compiler mit gebündelten Schriftarten und einer In-Memory-Quelle. Er führt keine Paket-Registry- oder Host-Schriftartensuche durch. Nicht unterstützte Mathematik oder fehlende Glyphen schlagen fehl; Diagramme behalten in dieser Ausgabe ihren Quelltext bei. Es handelt sich um einen Dokumentexport, nicht um einen Screenshot des React-Layouts der Website.

Titan-Lumen stellt `LumenService`, dessen Modulfabrik, Zugriffsfilterung, revisionsbewusstes Live-Editing und `LumenMcpAdapter` bereit (siehe den [Titan-Lumen-Modulleitfaden](../titan/modules/lumen.mdx)). Rollen stammen aus dem zugelassenen Netron-Aufruf. Der HTTP-MCP-Adapter delegiert über den bestehenden Netron-Handler des Hosts; er richtet keinen weiteren Authentifizierungs-Stack oder Listener ein. Die lokale Dateisuche unterscheidet sich von der statischen Pagefind-Suche. Eine optional konfigurierte Wissensdatenbank fügt eine weitere Retrieval-Abhängigkeit hinzu. Die aktuelle Serversuche akzeptiert eine Option `locale`, wendet sie jedoch auf keine der beiden Quellen an; verwenden Sie diese Option nicht als erzwungenen Sprachfilter. Um dies zu beheben, ist ein gemeinsamer Filtervertrag erforderlich, der vor den Ergebnislimits greift – einschließlich des Wissensdatenbank-Retrievals.

## Durchlauf reproduzieren {#reproduce-the-walkthrough}

In diesem Website-Repository erstellt der Xec-Task in `.xec/tasks/lumen-example.js` einen temporären Korpus aus zwei Dokumenten über öffentliche Paketexporte. Er führt den echten Parser, den Graphen, die Link-/Anker-Gates, die Zielgruppenprojektion, die Serializer und den Pagefind-Builder aus und erfasst deren Ergebnisse anschließend in `src/data/lumen-pipeline.json`.

Aus dem Stammverzeichnis des Website-Repositories nach dessen eingefrorener Abhängigkeitsinstallation:

```bash
pnpm exec xec run check-lumen-example
```

Die Prüfung vergleicht das erfasste Ergebnis mit dem installierten SDK, einschließlich eines absichtlich defekten Links und der Auslassung der Team-Notiz des Beispiels aus öffentlichen Ausgaben. Der reguläre `pnpm build` enthält diese Prüfung. Verwenden Sie `pnpm exec xec run update-lumen-example`, um das Fixture zur Überprüfung neu zu generieren. Dies ist eine Demonstrationsprüfung der Website und kein zusätzlicher integrierter Lumen-Befehl. Die vollständige statische Website benötigt weiterhin einen eigenen Build und eine eigene Browser-Verifizierung.

## Implementierung prüfen {#review-the-implementation}

Die wichtigsten Quellcode-Grenzen sind `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` und `packages/titan-lumen/src`. Paketmanifeste definieren, welche Einstiegspunkte öffentlich sind. Lesen Sie Implementierung und Tests für das Verhalten, auf das Sie sich verlassen; exportierte Typnamen und historische Audit-Berichte begründen dieses Verhalten für sich allein nicht.

## Siehe auch {#see-also}

- [Anwendungsfälle und Deployment-Verantwortlichkeiten](./use-cases.md)
- [Technischer Vergleich](./comparison.md)
- [Funktionierendes Showcase](./showcase.md)
- [Authoring- und Export-Befehle](./authoring.md)
- [Implementierung dieser Website](./this-site.md)
