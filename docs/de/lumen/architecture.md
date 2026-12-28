---
id: "de/lumen/architecture"
slug: "/de/docs/lumen/architecture"
title: "Lumen-Architektur"
description: "Verfolgen Sie ein Dokument durch Parsing, Zugriffsprojektion, statisches Rendering, lokale Suche und Browser-Aktivierung."
locale: "de"
canonicalId: "lumen/architecture"
canonicalSha256: "e282d011c24b0fc5"
---

# Lumen-Architektur {#lumen-architecture}

Lumen trennt Dokumentbedeutung, Publikation und Browser-Verhalten. Der Compiler erzeugt einen typisierten Baum; der Corpus weist Dokumentidentitäten zu und löst Referenzen auf; der Publisher gibt die Artefakte für eine ausgewählte Zielgruppe aus. Vertrauenswürdige React-Komponenten machen ausgewählte Bereiche anschließend interaktiv. Durch diese Trennung kann dasselbe Dokument eine Webseite, einen Markdown-Client, einen Suchindex oder ein PDF speisen, ohne die Quelle als Anwendungsmodul zu behandeln.

## Die Pipeline erkunden {#explore-the-pipeline}

Wählen Sie eine Phase in diesem funktionierenden Prism-Beispiel aus. Die Panels für Parsing, Link-Auflösung, Verifizierung, Projektion und Publikation zeigen Ergebnisse, die aus den installierten Lumen-APIs für einen kleinen fiktiven Corpus erfasst wurden. Die Phase **Aktivieren** enthält eine echte React-Statusaktualisierung. Die Auswahl einer Phase selbst baut weder eine Website neu noch startet sie einen Dienst.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="de" />

Die Phase **Verifizieren** vergleicht einen akzeptierten Link mit einem fehlenden Ziel; **Projizieren** zeigt, warum sich das Entfernen eingeschränkter Inhalte vor der Publikation vom Ausblenden im Browser unterscheidet. Unter **Rendern** können Sie HTML, Markdown, Suchdatensätze und den Agent-Index untersuchen. Das Quellcode-Panel legt die hier verwendete Beispielkomponente offen.

## Ein Dokument verfolgen {#follow-a-document}

| Phase | Eingabe | Ausgabe | Läuft in |
| --- | --- | --- | --- |
| Parsen | Markdown/PDX und Frontmatter | `LumenDocumentAst`, Positionen und Diagnosen | Build-Prozess; die Parsing-APIs sind auch eigenständig nutzbar |
| Zusammenführen | Geparste Dokumente und Routenkonfiguration | `CorpusGraph` mit IDs, Routen, Ankern und deklarierten Beziehungen | Build-Prozess |
| Verifizieren | Graph, Dokumentbäume und ausgewählte Gates | Benannte Ergebnisse mit Fehlern oder Warnungen | CLI oder eigene Integration |
| Projizieren | Corpus plus Zielgruppenrollen | Zulässige Dokumente und Abschnitte mit abgeleiteten Metadaten | Vor öffentlichem Rendering, Indexierung und Exporten |
| Publizieren | Projizierte Dokumente, vertrauenswürdiges Layout und Island-Registry | HTML, gebündelte Assets, Pagefind-Dateien, Markdown-Spiegelungen und Agent-Exporte | Build-Prozess |
| Aktivieren | Publiziertes HTML, Island-Deskriptoren und Client-Registry | Interaktive Komponenten unter `LumenShell` | Browser der Lesenden |

Die Phasen beschreiben Zuständigkeiten, kein Versprechen, dass jeder Befehl jedes Gate ausführt. Die [Verifizierungstabelle](#what-checks-prove) erläutert diese Unterscheidung. Die Browser-Aktivierung parst weder den gesamten Quell-Corpus erneut noch startet sie einen Titan-Dienst.

## Ein Dokument sind Daten; eine Komponente ist vertrauenswürdiger Code {#a-document-is-data-a-component-is-trusted-code}

Der öffentliche Einstiegspunkt `@omnitron-dev/lumen-ast` exportiert `parseDocument`, `parseDocumentSync`, typisierte Knoten und Transformationen. Der Parser akzeptiert Markdown, unterstützte Direktiven und literale PDX-Widgets. Er führt weder MDX-Importe noch beliebige JavaScript-Ausdrücke oder Event-Handler-Ausdrücke aus dem Dokumenttext aus.

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

Ein Widget benennt eine Komponente in der vertrauenswürdigen Registry der Website und übergibt serialisierbare Daten. Der Build benötigt diese Komponente, um eine brauchbare initiale Vorschau zu erzeugen; der Browser benötigt die entsprechende Registrierung, um Verhalten anzuhängen. Eine fehlende Registrierung ist ein Integrationsfehler und keine neue Komponente, die aus ihrem Namen abgeleitet wird.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` ist der Wrapper dieser Website um `ComponentExample` von Prism; es ist kein integriertes Lumen-Tag, das in jedem Projekt verfügbar ist. Sein Quellcode und seine Vorschau stammen aus demselben Beispielmodul. Details zur Registrierung und Quellcode-Anzeige finden Sie unter [Dokumente verfassen](./authoring.md).

## Der Graph verbindet Dokumente {#the-graph-connects-documents}

`CorpusGraph` speichert Dokument-IDs, Quellpfade, Ausgaberouten, Überschriftenanker, mathematische Objekte und Beziehungen. Links können über den Graphen aufgelöst werden, statt sich allein auf Dateinamen zu verlassen. Explizite Abhängigkeitskanten nehmen an der Abhängigkeitsreihenfolge teil; gewöhnliche Navigationslinks dürfen Zyklen bilden.

`lumen types --outDir generated` veröffentlicht Unions öffentlicher Dokument-IDs, Routen und mathematischer Objekt-IDs. Anwendungen können diese Deklarationen dort nutzen, wo sie eine Prüfung von Bezeichnern zur Kompilierzeit benötigen. Dadurch wird nicht automatisch jeder Markdown-Link oder jeder beliebige String im Anwendungscode typisiert.

## Was Prüfungen belegen {#what-checks-prove}

| Prüfung | Implementierter Nachweis | Grenze |
| --- | --- | --- |
| Parsing und Routen-Zusammenführung | Syntaxdiagnosen; doppelte IDs/Routen und ungültige Routen werden abgelehnt | Ein gültiges Dokument kann dennoch eine unzutreffende Aussage enthalten |
| `linksGate` und `anchorsGate` | Interne Ziele und Fragmente werden im Corpus aufgelöst | Externe URLs und das HTTP-Verhalten im Deployment erfordern separate Prüfungen |
| `codeDefaultsGate` | Ausgewählte dokumentierte Standardwerte werden mit unterstützten TypeScript-Deklarationen verglichen, einschließlich explizit referenzierter Quelldateien | Es kann nicht jeden Runtime-Standardwert oder jeden Konfigurationszweig ableiten |
| `undocumentedExportsGate` | Deklarierte Symbole und ausgewählte Quell-Exporte werden mit Dokumentationsnachweisen abgeglichen | Die Erwähnung eines Symbols belegt noch keine Verhaltensabdeckung |
| `codeExamplesGate` | Leere Codeblöcke auf oberster Ebene werden abgelehnt | Es kompiliert oder führt keine Beispiele aus |
| `mathKernelGate` | Mathematische Abhängigkeits-/Referenzintegrität, Zyklenprüfungen und Diagnosen für veraltete Übersetzungen | Es ist kein Beweisassistent und kein Theorembeweiser |
| Ein `typescript twoslash`-Codeblock | Analyse dieses Codeblocks durch den TypeScript-Language-Service mit gebündelten Standardbibliotheken | Er führt das Beispiel nicht aus und löst keine Workspace-Abhängigkeiten dieser Website auf |

`lumen check` führt den integrierten Gate-Satz und konfigurierte benutzerdefinierte Gates aus; `--gates` wählt eine Teilmenge aus. `lumen build` führt Parsing-/Routenprüfungen, konfigurierte Link-/Ankerprüfungen und benutzerdefinierte Gates aus. Die gesamte `check`-Suite wird dabei nicht implizit ausgeführt. Konfigurieren Sie defekte Links und Anker als `throw`, wenn die Publikation bei diesen Fehlern anhalten muss.

Dieses Repository ergänzt Quellcode-, Import-, Routen- und Browser-Prüfungen, um seine eigenen Zusagen abzudecken. Diese Skripte sind Teil der Website-Integration und keine Fähigkeiten, die ein neues Lumen-Projekt automatisch erbt. Ein Fehlschlag sollte seinen Nachweis benennen: Parsing-Fehler, nicht aufgelöster Anker, ungültiger Import, nicht barrierefreies Steuerelement oder ungenauer Fließtext.

## Eine öffentliche Projektion, mehrere Ausgaben {#one-public-projection-several-outputs}

Die Standard-Zielgruppe ist anonym. `projectDocumentAst`, `projectCorpusDocument` und `projectCorpus` wenden Zugriffsregeln an, bevor öffentliche Ausgaben abgeleitet werden. Der projizierte Baum liefert Inhalte für HTML, Suchtext, Markdown-Spiegelungen und Agent-Exporte. Öffentliche Navigations- und Layout-Daten müssen denselben projizierten Corpus verwenden.

Ein statisches Artefakt verfügt über keine Identitätsprüfung zur Anfragezeit. Jeder, der einen privilegierten Build erhält, kann dessen Dateien lesen, einschließlich Such-Shards und Markdown-Exporten. Halten Sie öffentliche und privilegierte Artefakte in getrennten Publikationsgrenzen und überprüfen Sie alle Ausgabeformate. Das Ausblenden eines Navigationselements ist keine Zugriffsrichtlinie.

Pagefind erstellt während des Builds einen lokalen Index. Der Browser ruft die veröffentlichten Module und Shards vom Host der Website ab; gewöhnliche Suchanfragen erfordern weder einen Such-SaaS-Dienst noch einen Titan-Endpunkt. Ihre Hosting-Protokolle, benutzerdefinierte Islands, Analytics und zusätzliche Suchanbieter bleiben eigenständige Datenschutzentscheidungen. Pagefind indiziert jedes Dokument unter seiner kanonischen Locale (und fällt nur dann auf den konfigurierten Standard zurück, wenn sie weggelassen wird), gibt pro Locale Titelindizes (`lumen-titles.<tag>.<hash>.json`) aus und erzeugt — wenn die japanische ICU-Unterstützung eindeutige Grenzen erkennt — eine verifizierte japanische Segmentierungstabelle (`lumen-segments.ja.<hash>.json`), die bei Bedarf mit Digest-Verifizierung geladen wird. Sowohl der Worker- als auch der Inline-Suchclient verwenden den SHA-256-Hash von `pagefind-entry.json` als ihren Metadaten-Cache-Tag, erlauben pro Dateiübertragung 15 Sekunden Leerlaufzeit / 90 Sekunden Gesamtzeit und führen bei vorübergehenden Netzwerk-/408-/429-/5xx-Fehlern einen einmaligen Wiederholungsversuch unter Umgehung des Caches durch; deployen Sie das gesamte `pagefind/`-Verzeichnis zusammen und validieren Sie ausgegebene Sprachindizes explizit.

Richten Sie für ein unter `/manual/` gehostetes Handbuch ein benutzerdefiniertes `LumenSearchDialog` auf `/manual/pagefind/pagefind.js` aus. Lumen 0.4.13 speichert Routen relativ zum Index und überlässt es Pagefind, das Deployment-Präfix aufzulösen. Die öffentlichen `buildSearchIndex`-Einträge enthalten den vollständigen Website-Pfad und berücksichtigen `trailingSlash`.

## Statisches HTML und selektive React-Aktivierung {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` exportiert `LumenShell`, Island-Runtime-Primitive sowie Navigations- und Suchkomponenten. Islands teilen den React-Provider-Kontext der Shell. Ihr `load`-, `idle`-, `visible`-, `interaction`- oder benutzerdefinierter `on<event>`-Trigger steuert den Aktivierungszeitpunkt (Props überschreiten eine strikte JSON-Grenze, die auf `MAX_ISLAND_PROPS_BYTES` = `256 KiB` und `64` Verschachtelungsebenen begrenzt ist). Die Runtime bewahrt die Server-Vorschau auf, bis deren Ersatz committet wird; das Quell-HTML bleibt verfügbar, während verzögerter Code geladen wird.

Dieses Handbuch stellt einen websiteweiten Client für Header, Suche und Beispiele bereit. Bei Projekten, die das Standard-Layout und den Standard-Client verwenden, lädt Lumen den Client auf Seiten, die Dokument-Tabs, Diagramme oder Widgets enthalten. Ein Handbuch, dessen einziges Steuerelement eine `:::tabs`-Gruppe ist, erhält Tastaturnavigation, und einfache Markdown-Seiten im selben Build benötigen kein Client-Skript. Alle Panels bleiben vor der Aktivierung lesbar. Während der Tab-Hydration hat ein Panel, das bereits den Tastaturfokus enthält, Vorrang vor dem URL-Fragment und überträgt seinen Wert auf passende `syncKey`-Gruppen, während `LumenShell` das Einklappen statischer Tab-Panels aufschiebt, bis ein aktiver Zeigerdruck irgendwo im Dokument beendet ist, sodass sich Links unterhalb einer Tab-Gruppe nicht während eines Klicks verschieben.

Ein Island ist keine Sicherheits-Sandbox. Sein vertrauenswürdiger Komponentencode verfügt über die normalen Fähigkeiten Ihrer Client-Anwendung. Der isolierte QuickJS-Playground ist ein separater Ausführungsmechanismus mit einer anderen Grenze. Verwenden Sie das verzögerte Laden eines Islands nicht als Zugriffsbeschränkung.

Mermaid ist ebenfalls eine eigenständige Browser-Arbeitslast: Seine eigentliche Engine wandelt den Diagramm-Quellcode erst nach der Aktivierung in SVG um. Ohne JavaScript behalten Lesende den Quellcode-Fallback. Syntaxhervorhebung, explizit angeforderte Twoslash-Analyse und KaTeX-HTML-Textsatz können während des Builds erfolgen. Diese Vorgänge verursachen unterschiedliche Kosten und sollten nicht zu der Behauptung zusammengefasst werden, dass jedes Feature statisch sei.

### Rendern eines großen Corpus {#rendering-a-large-corpus}

Ab Lumen 0.4.13 verarbeitet der Renderer standardmäßig vier Dokumente gleichzeitig. Setzen Sie `renderConcurrency` in `lumen.config.ts`, um eine andere positive Ganzzahl zu wählen. Das 30-Sekunden-Zeitlimit einer Seite beginnt, sobald deren Rendering startet. Schlägt eine Seite fehl, bricht Lumen die aktiven Render-Vorgänge ab und behält die vorherige publizierte Generation bei. Routen und Manifest-Einträge folgen der Corpus-Reihenfolge, selbst wenn eine spätere Seite zuerst fertig wird. Der Renderer gibt zwischen den Seiten die Kontrolle ab, damit unterbrochene React-Vorschauen während eines parallelen Builds fertig geladen werden können. Bei statischen Builds, die eine einzige unveränderliche Prism-Identität verwenden, deduplizieren `externalSsrStyles: true`, `cacheSsrThemes: true` (gestützt durch `createPrismSsrThemeScope()` aus `@omnitron-dev/prism/core`), `singleClientStylesheet: true` und `compactCodeLines: true` gemeinsame CSS- und Zeilen-Wrapper über Seiten hinweg. Programmatische Konsumenten verpacken das Laden des Corpus, Prüfungen und Rendering in `withLumenProject(root, async ({ config, build }) => { ... })`.
[Statischer Renderer](https://github.com/omnitron-dev/omni/blob/v0.4.41/packages/lumen/src/ssg/ssg-engine.ts)

## Formate und Runtime-Einstiegspunkte {#formats-and-runtime-entry-points}

| Bedarf | Öffentlicher Einstiegspunkt oder Befehl | Integrationsgrenze |
| --- | --- | --- |
| Dokument parsen oder transformieren | `@omnitron-dev/lumen-ast` | Typisierter Syntaxbaum und Ausgabetransformationen |
| Browser-Highlighting oder Diagramme | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Laden Sie gezielt das jeweilige Browser-Feature; vermeiden Sie einen breiten, serverorientierten Import |
| Statisches Projekt | `@omnitron-dev/lumen`, `lumen check/build/serve` | Build-Konfiguration, Korpus, Layout und Deployment |
| Gemeinsame UI und Islands | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Komponenten und Client-Verhalten explizit registrieren |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Reiner Node-Offline-Typst-Worker; ausgewählte Papierabschnitte und Schriftarten |
| Lokaler Agentenzugriff | `lumen mcp --stdio` | Anonyme lokale Korpus-Projektion; reiner Node-MCP-Vertrag |
| Authentifizierte Live-Dokumente | `@omnitron-dev/titan-lumen` | Host-Anwendung, zugelassene Netron-Identität, Persistenz und Richtlinien |

Der PDF-Export nutzt einen echten Typst-Compiler mit gebündelten Schriftarten und einer In-Memory-Quelle. Es findet keine Suche in Paket-Registries oder Host-Schriftarten statt. Nicht unterstützte mathematische Ausdrücke oder fehlende Glyphen schlagen fehl; Diagramme behalten in dieser Ausgabe ihren Quelltext. Es handelt sich um einen Dokumentenexport, nicht um einen Screenshot des React-Layouts der Website.

Titan-Lumen stellt `LumenService`, die zugehörige Modul-Factory, Zugriffsfilterung, revisionsbewusste Live-Bearbeitung und `LumenMcpAdapter` bereit (siehe den [Titan-Lumen-Modulleitfaden](../titan/modules/lumen.mdx)). Rollen stammen aus dem zugelassenen Netron-Aufruf. Der HTTP-MCP-Adapter delegiert über den bestehenden Netron-Handler des Hosts; er baut keinen weiteren Authentifizierungs-Stack oder Listener auf. Die lokale Dateisuche ist von der statischen Pagefind-Suche getrennt. Eine optional konfigurierte Wissensdatenbank fügt eine weitere Retrieval-Abhängigkeit hinzu. Die aktuelle Serversuche akzeptiert zwar eine `locale`-Option, wendet sie aber auf keine der beiden Quellen an; verwenden Sie diese Option nicht als erzwungenen Sprachfilter. Um dies zu beheben, ist ein gemeinsamer Filtervertrag erforderlich, der vor den Ergebnislimits greift – einschließlich des Retrievals aus der Wissensdatenbank.

## Den Durchlauf reproduzieren {#reproduce-the-walkthrough}

In diesem Website-Repository erstellt der Xec-Task in `.xec/tasks/lumen-example.js` einen temporären Korpus aus zwei Dokumenten mithilfe öffentlicher Paket-Exporte. Er führt den echten Parser, den Graphen, Link-/Anker-Gates, Zielgruppenprojektion, Serialisierer und den Pagefind-Builder aus und erfasst anschließend die Ergebnisse in `src/data/lumen-pipeline.json`.

Aus dem Wurzelverzeichnis des Website-Repositories nach dessen eingefrorener Abhängigkeitsinstallation:

```bash
pnpm exec xec run check-lumen-example
```

Die Prüfung vergleicht das erfasste Ergebnis mit dem installierten SDK, einschließlich eines absichtlich fehlerhaften Links und des Auslassens der Team-Notiz des Beispiels aus den öffentlichen Ausgaben. Der reguläre `pnpm build` enthält diese Prüfung. Verwenden Sie `pnpm exec xec run update-lumen-example`, um die Fixture zur Überprüfung neu zu generieren. Dies ist eine Demonstrationsprüfung der Website und kein zusätzlicher integrierter Lumen-Befehl. Die vollständige statische Website benötigt weiterhin ihren eigenen Build sowie eine Browser-Verifizierung.

## Die Implementierung überprüfen {#review-the-implementation}

Die wichtigsten Quellcode-Grenzen sind `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` und `packages/titan-lumen/src`. Paket-Manifeste definieren, welche Einstiegspunkte öffentlich sind. Lesen Sie die Implementierung und die Tests für das Verhalten, auf das Sie sich verlassen; exportierte Typnamen und historische Audit-Berichte belegen dieses Verhalten für sich allein genommen nicht.

## Siehe auch {#see-also}

- [Anwendungsfälle und Deployment-Verantwortlichkeiten](./use-cases.md)
- [Technischer Vergleich](./comparison.md)
- [Funktionierender Showcase](./showcase.md)
- [Autoren- und Exportbefehle](./authoring.md)
- [Implementierung dieser Website](./this-site.md)
