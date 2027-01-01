---
id: "de/lumen/architecture"
slug: "/de/docs/lumen/architecture"
title: "Lumen-Architektur"
description: "Verfolgen Sie ein Dokument durch Parsing, Zugriffsprojektion, statisches Rendering, lokale Suche und Browser-Aktivierung."
locale: "de"
canonicalId: "lumen/architecture"
canonicalSha256: "8529106a099775e4"
---

# Lumen-Architektur {#lumen-architecture}

Lumen trennt Dokumentbedeutung, Veröffentlichung und Browser-Verhalten voneinander. Der Compiler erzeugt einen typisierten Baum; der Korpus weist Dokumentidentitäten zu und löst Referenzen auf; der Publisher gibt die Artefakte für eine ausgewählte Zielgruppe aus. Vertrauenswürdige React-Komponenten machen anschließend ausgewählte Bereiche interaktiv. Durch diese Trennung kann dasselbe Dokument eine Webseite, einen Markdown-Client, einen Suchindex oder ein PDF speisen, ohne die Quelle als Anwendungsmodul zu behandeln.

## Die Pipeline erkunden {#explore-the-pipeline}

Wählen Sie eine Phase in diesem funktionsfähigen Prism-Beispiel aus. Die Panels für Parsing, Link-Auflösung, Verifizierung, Projektion und Veröffentlichung zeigen Ergebnisse, die über die installierten Lumen-APIs für einen kleinen fiktiven Korpus erfasst wurden. Die Phase **Activate** enthält ein echtes React-State-Update. Die Phasenauswahl selbst erstellt keine Site neu und startet keinen Service.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="de" />

Die Phase **Verify** vergleicht einen akzeptierten Link mit einem fehlenden Ziel; **Project** zeigt, warum sich das Entfernen geschützter Inhalte vor der Veröffentlichung vom Ausblenden im Browser unterscheidet. Mit **Render** können Sie HTML, Markdown, Sucheinträge und den Agent-Index untersuchen. Das Quellpanel zeigt die hier verwendete Beispielkomponente.

## Ein Dokument verfolgen {#follow-a-document}

| Phase | Eingabe | Ausgabe | Läuft in |
| --- | --- | --- | --- |
| Parse | Markdown/PDX und Frontmatter | `LumenDocumentAst`, Positionen und Diagnosen | Build-Prozess; Parsing-APIs sind auch eigenständig nutzbar |
| Assemble | Geparste Dokumente und Routenkonfiguration | `CorpusGraph` mit IDs, Routen, Ankern und deklarierten Beziehungen | Build-Prozess |
| Verify | Graph, Dokumentbäume und ausgewählte Gates | Benannte Ergebnisse mit Fehlern oder Warnungen | CLI oder Ihre eigene Integration |
| Project | Korpus plus Zielgruppenrollen | Zulässige Dokumente und Abschnitte mit abgeleiteten Metadaten | Vor öffentlichem Rendering, Indexierung und Exporten |
| Publish | Projizierte Dokumente, vertrauenswürdiges Layout und Island-Registry | HTML, gebündelte Assets, Pagefind-Dateien, Markdown-Spiegel und Agent-Exporte | Build-Prozess |
| Activate | Veröffentlichtes HTML, Island-Deskriptoren und Client-Registry | Interaktive Komponenten unter `LumenShell` | Browser der Lesenden |

Die Phasen beschreiben Zuständigkeiten, kein Versprechen, dass jeder Befehl jedes Gate ausführt. Die [Prüfungstabelle](#what-checks-prove) erläutert diese Unterscheidung. Die Browser-Aktivierung parst weder den gesamten Quellkorpus erneut noch startet sie einen Titan-Service.

## Ein Dokument besteht aus Daten; eine Komponente ist vertrauenswürdiger Code {#a-document-is-data-a-component-is-trusted-code}

Der öffentliche Einstiegspunkt `@omnitron-dev/lumen-ast` exportiert `parseDocument`, `parseDocumentSync`, typisierte Knoten und Transformationen. Der Parser akzeptiert Markdown, unterstützte Direktiven und literale PDX-Widgets. Er führt weder MDX-Imports noch beliebige JavaScript-Ausdrücke oder Event-Handler-Ausdrücke aus Dokumenttext aus.

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

Ein Widget benennt eine Komponente in der vertrauenswürdigen Registry der Site und übergibt serialisierbare Daten. Der Build benötigt diese Komponente, um eine brauchbare erste Vorschau zu erzeugen; der Browser benötigt die entsprechende Registrierung, um Verhalten anzubinden. Eine fehlende Registrierung ist ein Integrationsfehler und keine neue Komponente, die aus ihrem Namen abgeleitet wird.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` ist der Wrapper dieser Website um `ComponentExample` von Prism; es ist kein eingebautes Lumen-Tag, das in jedem Projekt verfügbar ist. Quelle und Vorschau stammen aus demselben Beispielmodul. Einzelheiten zur Registrierung und Quellcode-Anzeige finden Sie unter [Dokumenterstellung](./authoring.md).

## Der Graph verbindet Dokumente {#the-graph-connects-documents}

`CorpusGraph` speichert Dokument-IDs, Quellpfade, Ausgaberouten, Überschriftenanker, mathematische Objekte und Beziehungen. Links können über den Graph aufgelöst werden, statt sich allein auf Dateinamen zu stützen. Explizite Abhängigkeitskanten nehmen an der Abhängigkeitsreihenfolge teil; gewöhnliche Navigationslinks dürfen Zyklen bilden.

`lumen types --outDir generated` veröffentlicht Unions öffentlicher Dokument-IDs, Routen und IDs mathematischer Objekte. Anwendungen können diese Deklarationen dort verwenden, wo sie eine Bezeichnerprüfung zur Compile-Zeit benötigen. Dies typisiert jedoch nicht automatisch jeden Markdown-Link oder jeden beliebigen String im Anwendungscode.

## Was Prüfungen belegen {#what-checks-prove}

| Prüfung | Implementierter Nachweis | Grenze |
| --- | --- | --- |
| Parsing und Routenzusammenstellung | Syntaxdiagnosen; doppelte IDs/Routen sowie ungültige Routen werden abgelehnt | Ein valides Dokument kann dennoch eine unzutreffende Aussage enthalten |
| `linksGate` und `anchorsGate` | Interne Ziele und Fragmente werden im Korpus aufgelöst | Externe URLs und das bereitgestellte HTTP-Verhalten erfordern separate Prüfungen |
| `codeDefaultsGate` | Ausgewählte dokumentierte Standardwerte werden mit unterstützten TypeScript-Deklarationen abgeglichen, einschließlich explizit referenzierter Quelldateien | Kann nicht jeden Runtime-Standardwert oder jeden Konfigurationszweig ableiten |
| `undocumentedExportsGate` | Deklarierte Symbole und ausgewählte Quell-Exporte werden mit Dokumentationsnachweisen abgeglichen | Eine Symbolerwähnung belegt noch keine Abdeckung des Verhaltens |
| `codeExamplesGate` | Leere Codeblöcke auf oberster Ebene werden abgelehnt | Kompiliert und führt Beispiele nicht aus |
| `mathKernelGate` | Mathematische Abhängigkeits-/Referenzintegrität, Zyklusprüfungen und Diagnosen für veraltete Übersetzungen | Ist kein Beweisassistent und kein Theoremprüfer |
| Ein `typescript twoslash`-Fence | TypeScript-Language-Service-Analyse dieses Fences mit paketierten Standardbibliotheken | Führt das Beispiel nicht aus und löst die Workspace-Abhängigkeiten dieser Website nicht auf |

`lumen check` führt den integrierten Gate-Satz sowie konfigurierte benutzerdefinierte Gates aus; `--gates` wählt eine Teilmenge aus. `lumen build` führt Parsing-/Routenprüfungen, konfigurierte Link-/Ankerprüfungen und benutzerdefinierte Gates aus. Es führt nicht implizit die gesamte `check`-Suite aus. Konfigurieren Sie defekte Links und Anker als `throw`, wenn die Veröffentlichung bei solchen Fehlern anhalten muss.

Dieses Repository ergänzt Quell-, Import-, Routen- und Browser-Prüfungen, um seine eigenen Zusagen abzudecken. Diese Skripte gehören zur Website-Integration und sind keine Fähigkeiten, die ein neues Lumen-Projekt automatisch erbt. Ein Fehlschlag sollte seinen Nachweis benennen: Parse-Fehler, unaufgelöster Anker, ungültiger Import, nicht barrierefreies Steuerelement oder ungenaue Prosa.

## Eine öffentliche Projektion, mehrere Ausgaben {#one-public-projection-several-outputs}

Die Standardzielgruppe ist anonym. `projectDocumentAst`, `projectCorpusDocument` und `projectCorpus` wenden Zugriffsregeln an, bevor öffentliche Ausgaben abgeleitet werden. Der projizierte Baum liefert Inhalte für HTML, Suchtext, Markdown-Spiegel und Agent-Exporte. Öffentliche Navigations- und Layoutdaten müssen denselben projizierten Korpus verwenden.

Ein statisches Artefakt besitzt keine Identitätsprüfung zur Anfragezeit. Jeder, der einen privilegierten Build erhält, kann dessen Dateien lesen, einschließlich Such-Shards und Markdown-Exporten. Halten Sie öffentliche und privilegierte Artefakte in getrennten Veröffentlichungsgrenzen und prüfen Sie alle Ausgabeformate. Das Ausblenden eines Navigationselements ist keine Zugriffsrichtlinie.

Pagefind erstellt während des Builds einen lokalen Index. Der Browser ruft die veröffentlichten Module und Shards vom Host der Site ab; gewöhnliche Suchanfragen benötigen weder ein Search-SaaS noch einen Titan-Endpunkt. Ihre Hosting-Logs, benutzerdefinierte Islands, Analytics und zusätzliche Suchanbieter bleiben separate Datenschutzentscheidungen. Pagefind indexiert jedes Dokument unter seiner kanonischen Locale (und fällt nur bei Auslassung auf den konfigurierten Standard zurück), gibt sprachspezifische Titelindizes (`lumen-titles.<tag>.<hash>.json`) aus und erzeugt — sofern die japanische ICU-Unterstützung eindeutige Grenzen erkennt — eine verifizierte japanische Segmentierungstabelle (`lumen-segments.ja.<hash>.json`), die bei Bedarf mit Digest-Verifizierung geladen wird. Sowohl Worker- als auch Inline-Suchclients verwenden den SHA-256 von `pagefind-entry.json` als Metadaten-Cache-Tag, erlauben 15 Sekunden Leerlaufzeit bzw. 90 Sekunden Gesamtzeit pro Dateiübertragung und führen bei vorübergehenden Netzwerk-/408/429/5xx-Fehlern einen Cache-umgehenden Wiederholungsversuch durch; stellen Sie das gesamte `pagefind/`-Verzeichnis gemeinsam bereit und validieren Sie ausgegebene Sprachindizes explizit.

Für ein Handbuch unter `/manual/` richten Sie einen benutzerdefinierten `LumenSearchDialog` auf `/manual/pagefind/pagefind.js` aus. Lumen 0.4.13 speichert Routen relativ zum Index und überlässt es Pagefind, das Deployment-Präfix aufzulösen. Die öffentlichen `buildSearchIndex`-Einträge enthalten den vollständigen Site-Pfad und berücksichtigen `trailingSlash`. `LumenSearchDialog` akzeptiert außerdem `describeResult` (gekoppelt mit `resolveSearchSelection`), um veröffentlichte Kapitelanker gegen ein Manifest zu validieren und bei fehlender Übersetzung das `contentLocale` des verfügbaren Kapitels ohne zusätzliche Netzwerkabrufe zu ermitteln.

## Statisches HTML und selektive React-Aktivierung {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` exportiert `LumenShell`, Island-Runtime-Primitive sowie Navigations- und Suchkomponenten. Islands teilen sich den React-Provider-Kontext der Shell. Ihr `load`-, `idle`-, `visible`-, `interaction`- oder benutzerdefinierter `on<event>`-Trigger steuert den Aktivierungszeitpunkt (Props überschreiten eine strikte JSON-Grenze, die auf `MAX_ISLAND_PROPS_BYTES` = `256 KiB` und `64` Verschachtelungsebenen begrenzt ist). Die Runtime bewahrt die Server-Vorschau, bis ihr Ersatz committet wird; das Quell-HTML bleibt verfügbar, während verzögerter Code geladen wird. Während der Vorschauübergabe prüft `replacePreview`, ob das Ziel des Ersatzfokus oder einer seiner Vorfahren deaktiviert, ausgeblendet, inert oder `aria-hidden="true"` ist, und behält den Fokus auf dem Vorschau-Steuerelement bei, wenn ein Ersatz vor unterstützenden Technologien verborgen ist.

Dieses Handbuch stellt einen siteweiten Client für Header, Suche und Beispiele bereit. Bei Projekten mit dem Standard-Layout und -Client lädt Lumen den Client auf Seiten mit Dokument-Tabs, Diagrammen oder Widgets. Ein Handbuch, dessen einziges Steuerelement eine `:::tabs`-Gruppe ist, erhält Tastaturnavigation, und reine Markdown-Seiten im selben Build benötigen kein Client-Skript. Alle Panels bleiben vor der Aktivierung lesbar. Während der Tab-Hydration hat ein Panel, das bereits den Tastaturfokus enthält, Vorrang vor dem URL-Fragment und propagiert seinen Wert an passende `syncKey`-Gruppen, während `LumenShell` das Einklappen statischer Tab-Panels verzögert, bis jeder aktive Zeigerdruck irgendwo im Dokument abgeschlossen ist, sodass Links unterhalb einer Tab-Gruppe unter einem Klick nicht verrutschen.

Ein Island ist keine Sicherheits-Sandbox. Sein vertrauenswürdiger Komponentencode verfügt über die gewöhnlichen Fähigkeiten Ihrer Client-Anwendung. Der isolierte QuickJS-Playground ist ein separater Ausführungsmechanismus mit einer anderen Grenze. Verwenden Sie das verzögerte Laden eines Islands nicht als Zugriffsbeschränkung.

Mermaid ist ebenfalls eine eigenständige Browser-Workload: Die eigentliche Engine wandelt die Diagrammquelle nach der Aktivierung in SVG um. Ohne JavaScript behalten Lesende den Quell-Fallback. Syntax-Highlighting, explizit angeforderte Twoslash-Analyse und KaTeX-HTML-Textsatz können während des Builds stattfinden. Diese Operationen haben unterschiedliche Kosten und sollten nicht in der Behauptung zusammengefasst werden, dass jedes Feature statisch sei.

### Einen großen Korpus rendern {#rendering-a-large-corpus}

Ab Lumen 0.4.13 verarbeitet der Renderer standardmäßig vier Dokumente gleichzeitig. Setzen Sie `renderConcurrency` in `lumen.config.ts`, um eine andere positive Ganzzahl zu wählen. Die 30-Sekunden-Frist einer Seite beginnt mit dem Start ihres Renderings. Schlägt eine Seite fehl, bricht Lumen die aktiven Renderings ab und behält die vorherige veröffentlichte Generation bei. Routen und Manifest-Einträge folgen der Korpusreihenfolge, selbst wenn eine spätere Seite zuerst fertig wird. Der Renderer gibt zwischen den Seiten die Kontrolle ab, damit pausierte React-Vorschauen während eines parallelen Builds fertig geladen werden können. Bei statischen Builds mit einer einzigen unveränderlichen Prism-Identität deduplizieren `externalSsrStyles: true`, `cacheSsrThemes: true` (gestützt durch `createPrismSsrThemeScope()` aus `@omnitron-dev/prism/core`), `singleClientStylesheet: true` und `compactCodeLines: true` gemeinsames CSS und Zeilen-Wrapper über Seiten hinweg. Wenn `externalSsrStyles: true` aktiv ist, hält der Client-Build das SSR-Style-Handoff-Bootstrap und seine statischen Imports im initialen Chunk (`$initial`) zusammen, sodass servergerenderte Styles übernommen werden, bevor gemeinsam genutzte Client-Caches initialisiert werden, während verzögerte interaktive Beispiele weiterhin bei Bedarf aufgeteilt werden. Programmatische Konsumenten umschließen Korpusladung, Prüfungen und Rendering mit `withLumenProject(root, async ({ config, build }) => { ... })`.
[Statischer Renderer](https://github.com/omnitron-dev/omni/blob/v0.4.46/packages/lumen/src/ssg/ssg-engine.ts)

## Formate und Runtime-Einstiegspunkte {#formats-and-runtime-entry-points}

| Bedarf | Öffentlicher Einstiegspunkt oder Befehl | Integrationsgrenze |
| --- | --- | --- |
| Dokument parsen oder transformieren | `@omnitron-dev/lumen-ast` | Typisierter Baum und Ausgabetransformationen |
| Browser-Highlighting oder Diagramme | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Das spezifische Browser-Feature laden; einen breiten serverorientierten Import vermeiden |
| Statisches Projekt | `@omnitron-dev/lumen`, `lumen check/build/serve` | Build-Konfiguration, Korpus, Layout und Deployment |
| Geteilte UI und Islands | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Komponenten und Client-Verhalten explizit registrieren |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Reiner Node-Offline-Typst-Worker; ausgewählte Papierabschnitte und Schriftarten |
| Lokaler Agenten-Zugriff | `lumen mcp --stdio` | Anonyme lokale Korpus-Projektion; reiner Node-MCP-Vertrag |
| Authentifizierte Live-Dokumente | `@omnitron-dev/titan-lumen` | Host-Anwendung, zugelassene Netron-Identität, Persistenz und Richtlinien |

Der PDF-Export verwendet einen echten Typst-Compiler mit gebündelten Schriftarten und einer In-Memory-Quelle. Er führt keine Suche in einer Package-Registry oder nach Host-Schriftarten durch. Nicht unterstützte mathematische Ausdrücke oder fehlende Glyphen schlagen fehl; Diagramme behalten in dieser Ausgabe ihren Quelltext. Es handelt sich um einen Dokumentexport, nicht um einen Screenshot des React-Layouts der Website.

Titan-Lumen stellt `LumenService`, dessen Modulfabrik, Zugriffsfilterung, revisionsbewusstes Live-Editing und `LumenMcpAdapter` bereit (siehe den [Titan-Lumen-Modulleitfaden](../titan/modules/lumen.mdx)). Rollen stammen aus dem zugelassenen Netron-Aufruf. Der HTTP-MCP-Adapter delegiert über den bestehenden Netron-Handler des Hosts; er baut keinen weiteren Authentifizierungs-Stack oder Listener auf. Die lokale Dateisuche unterscheidet sich von der statischen Pagefind-Suche. Eine optional konfigurierte Wissensdatenbank fügt eine weitere Retrieval-Abhängigkeit hinzu. Die aktuelle Serversuche akzeptiert zwar eine `locale`-Option, wendet sie aber auf keine der beiden Quellen an; verwenden Sie diese Option nicht als erzwungenen Sprachfilter. Um dies zu beheben, ist ein gemeinsamer Filtervertrag erforderlich, der vor den Ergebnislimits greift – einschließlich des Wissensdatenbank-Retrievals.

## Den Durchlauf reproduzieren {#reproduce-the-walkthrough}

In diesem Website-Repository erstellt der Xec-Task in `.xec/tasks/lumen-example.js` mithilfe öffentlicher Paket-Exporte einen temporären Korpus aus zwei Dokumenten. Er führt den echten Parser, den Graphen, die Link-/Anker-Gates, die Zielgruppenprojektion, die Serialisierer und den Pagefind-Builder aus und speichert deren Ergebnisse anschließend in `src/data/lumen-pipeline.json`.

Vom Stammverzeichnis des Website-Repositorys aus, nach der Installation der fixierten Abhängigkeiten:

```bash
pnpm exec xec run check-lumen-example
```

Die Prüfung vergleicht das erfasste Ergebnis mit dem installierten SDK, einschließlich eines absichtlich defekten Links und der Auslassung der Team-Notiz des Beispiels aus den öffentlichen Ausgaben. Der reguläre `pnpm build` enthält diese Prüfung. Verwenden Sie `pnpm exec xec run update-lumen-example`, um die Fixture zur Überprüfung neu zu generieren. Dies ist eine Website-Demonstrationsprüfung und kein zusätzlicher integrierter Lumen-Befehl. Die vollständige statische Website benötigt weiterhin einen eigenen Build und eine eigene Browser-Verifizierung.

## Die Implementierung überprüfen {#review-the-implementation}

Die wichtigsten Quellcode-Grenzen sind `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` und `packages/titan-lumen/src`. Paket-Manifeste definieren, welche Einstiegspunkte öffentlich sind. Lesen Sie die Implementierung und Tests für das Verhalten, auf das Sie sich verlassen; exportierte Typnamen und historische Audit-Berichte begründen dieses Verhalten für sich allein nicht.

## Siehe auch {#see-also}

- [Anwendungsfälle und Deployment-Verantwortlichkeiten](./use-cases.md)
- [Technischer Vergleich](./comparison.md)
- [Funktionierendes Showcase](./showcase.md)
- [Autoren- und Exportbefehle](./authoring.md)
- [Implementierung dieser Website](./this-site.md)
