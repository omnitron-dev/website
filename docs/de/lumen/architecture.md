---
id: "de/lumen/architecture"
slug: "/de/docs/lumen/architecture"
title: "Lumen-Architektur"
description: "Verfolgen Sie ein Dokument durch Parsing, Zugriffsprojektion, statisches Rendering, lokale Suche und Browser-Aktivierung."
locale: "de"
canonicalId: "lumen/architecture"
canonicalSha256: "9532576dbf4c1d31"
---

# Lumen-Architektur {#lumen-architecture}

Lumen trennt Dokumentbedeutung, Publikation und Browser-Verhalten. Der Compiler erzeugt einen typisierten Baum; der Korpus weist Dokument-Identitäten zu und löst Referenzen auf; der Publisher gibt die Artefakte für eine ausgewählte Zielgruppe aus. Vertrauenswürdige React-Komponenten machen anschließend ausgewählte Bereiche interaktiv. Durch diese Trennung kann dasselbe Dokument eine Webseite, einen Markdown-Client, einen Suchindex oder ein PDF speisen, ohne die Quelle als Anwendungsmodul zu behandeln.

## Pipeline erkunden {#explore-the-pipeline}

Wählen Sie in diesem funktionierenden Prism-Beispiel eine Phase aus. Die Panels für Parsing, Link-Auflösung, Verifizierung, Projektion und Publikation zeigen Ergebnisse, die von den installierten Lumen-APIs für einen kleinen fiktiven Korpus erfasst wurden. Die Phase **Activate** enthält ein echtes React-State-Update. Die Phasenauswahl selbst erstellt keine Website neu und startet keinen Dienst.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="de" />

Die Phase **Verify** vergleicht einen akzeptierten Link mit einem fehlenden Ziel; **Project** zeigt, warum sich das Entfernen eingeschränkter Inhalte vor der Publikation vom Ausblenden im Browser unterscheidet. In **Render** können Sie HTML, Markdown, Suchdatensätze und den Agent-Index inspizieren. Das Quell-Panel zeigt die hier verwendete Beispielkomponente.

## Ein Dokument verfolgen {#follow-a-document}

| Phase | Eingabe | Ausgabe | Läuft in |
| --- | --- | --- | --- |
| Parse | Markdown/PDX und Frontmatter | `LumenDocumentAst`, Positionen und Diagnosen | Build-Prozess; Parsing-APIs sind auch eigenständig nutzbar |
| Assemble | Geparste Dokumente und Routen-Konfiguration | `CorpusGraph` mit IDs, Routen, Ankern und deklarierten Beziehungen | Build-Prozess |
| Verify | Graph, Dokumentbäume und ausgewählte Gates | Benannte Ergebnisse mit Fehlern oder Warnungen | CLI oder Ihrer eigenen Integration |
| Project | Korpus plus Zielgruppen-Rollen | Zulässige Dokumente und Abschnitte mit abgeleiteten Metadaten | Vor öffentlichem Rendering, Indexierung und Exporten |
| Publish | Projizierte Dokumente, vertrauenswürdiges Layout und Island-Registry | HTML, gebündelte Assets, Pagefind-Dateien, Markdown-Spiegel und Agent-Exporte | Build-Prozess |
| Activate | Publiziertes HTML, Island-Deskriptoren und Client-Registry | Interaktive Komponenten unter `LumenShell` | Browser des Lesers |

Die Phasen beschreiben Verantwortlichkeiten, kein Versprechen, dass jeder Befehl jedes Gate ausführt. Die [Prüfungstabelle](#what-checks-prove) erläutert diese Unterscheidung. Die Browser-Aktivierung parst weder den gesamten Quellkorpus erneut noch startet sie einen Titan-Dienst.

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

Ein Widget benennt eine Komponente in der vertrauenswürdigen Registry der Website und übergibt serialisierbare Daten. Der Build benötigt diese Komponente, um eine brauchbare initiale Vorschau zu erzeugen; der Browser benötigt die entsprechende Registrierung, um Verhalten anzubinden. Eine fehlende Registrierung ist ein Integrationsfehler und keine neue Komponente, die aus ihrem Namen abgeleitet wird.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` ist der Wrapper dieser Website um `ComponentExample` von Prism; es ist kein integriertes Lumen-Tag, das in jedem Projekt verfügbar ist. Seine Quelle und Vorschau stammen aus demselben Beispielmodul. Details zur Registrierung und Quellcode-Anzeige finden Sie unter [Dokumenterstellung](./authoring.md).

## Der Graph verbindet Dokumente {#the-graph-connects-documents}

`CorpusGraph` speichert Dokument-IDs, Quellpfade, Ausgaberouten, Überschriftenanker, mathematische Objekte und Beziehungen. Links können über den Graph aufgelöst werden, statt sich allein auf Dateinamen zu verlassen. Explizite Abhängigkeitskanten nehmen an der Abhängigkeitsreihenfolge teil; gewöhnliche Navigationslinks dürfen Zyklen bilden.

`lumen types --outDir generated` veröffentlicht Unions von öffentlichen Dokument-IDs, Routen und IDs mathematischer Objekte. Anwendungen können diese Deklarationen nutzen, wo sie eine Bezeichnerprüfung zur Compile-Zeit benötigen. Dies typisiert nicht automatisch jeden Markdown-Link oder jede beliebige Zeichenkette im Anwendungscode.

## Was Prüfungen belegen {#what-checks-prove}

| Prüfung | Implementierter Nachweis | Grenze |
| --- | --- | --- |
| Parsing und Routen-Zusammenstellung | Syntaxdiagnosen; doppelte IDs/Routen und ungültige Routen werden abgelehnt | Ein gültiges Dokument kann dennoch eine falsche Aussage enthalten |
| `linksGate` und `anchorsGate` | Interne Ziele und Fragmente werden im Korpus aufgelöst | Externe URLs und das HTTP-Verhalten im Deployment erfordern separate Prüfungen |
| `codeDefaultsGate` | Ausgewählte dokumentierte Standardwerte werden mit unterstützten TypeScript-Deklarationen abgeglichen, einschließlich explizit referenzierter Quelldateien | Es kann nicht jeden Runtime-Standardwert oder Konfigurationszweig ableiten |
| `undocumentedExportsGate` | Deklarierte Symbole und ausgewählte Quellexporte werden mit Dokumentationsnachweisen abgeglichen | Die Erwähnung eines Symbols belegt noch keine Verhaltensabdeckung |
| `codeExamplesGate` | Leere Codeblöcke auf oberster Ebene werden abgelehnt | Es kompiliert oder führt keine Beispiele aus |
| `mathKernelGate` | Integrität mathematischer Abhängigkeiten/Referenzen, Zyklusprüfungen und Diagnosen für veraltete Übersetzungen | Es ist kein Beweisassistent und kein Theoremverifizierer |
| Ein `typescript twoslash`-Fence | TypeScript-Language-Service-Analyse dieses Fences mit paketierten Standardbibliotheken | Es führt das Beispiel nicht aus und löst nicht die Workspace-Abhängigkeiten dieser Website auf |

`lumen check` führt das integrierte Gate-Set und konfigurierte benutzerdefinierte Gates aus; `--gates` wählt eine Teilmenge aus. `lumen build` führt Parse-/Routenprüfungen, konfigurierte Link-/Ankerprüfungen und benutzerdefinierte Gates durch. Es führt nicht implizit die gesamte `check`-Suite aus. Konfigurieren Sie fehlerhafte Links und Anker als `throw`, wenn die Publikation bei solchen Fehlern anhalten muss.

Dieses Repository fügt Quell-, Import-, Routen- und Browser-Prüfungen hinzu, um seine eigenen Zusicherungen abzudecken. Diese Skripte sind Teil der Website-Integration, keine Fähigkeiten, die automatisch von einem neuen Lumen-Projekt geerbt werden. Ein Fehlschlag sollte seinen Nachweis benennen: Parse-Fehler, unaufgelöster Anker, ungültiger Import, nicht barrierefreies Steuerelement oder ungenauer Text.

## Eine öffentliche Projektion, mehrere Ausgaben {#one-public-projection-several-outputs}

Die Standard-Zielgruppe ist anonym (`anonymous`). `projectDocumentAst`, `projectCorpusDocument` und `projectCorpus` wenden Zugriffsregeln an, bevor öffentliche Ausgaben abgeleitet werden. Der projizierte Baum liefert Inhalte für HTML, Suchtext, Markdown-Spiegel und Agent-Exporte. Öffentliche Navigations- und Layout-Daten müssen denselben projizierten Korpus verwenden.

Ein statisches Artefakt besitzt keine Identitätsprüfung zur Request-Zeit. Jeder, der einen privilegierten Build erhält, kann dessen Dateien lesen, einschließlich Such-Shards und Markdown-Exporten. Halten Sie öffentliche und privilegierte Artefakte in getrennten Publikationsgrenzen und prüfen Sie alle Ausgabeformate. Das Ausblenden eines Navigationselements ist keine Zugriffsrichtlinie.

Pagefind erstellt während des Builds einen lokalen Index. Der Browser ruft dessen publizierte Module und Shards vom Host der Website ab; gewöhnliche Abfragen erfordern weder einen Such-SaaS-Dienst noch einen Titan-Endpunkt. Ihre Hosting-Logs, benutzerdefinierten Islands, Analytics und zusätzliche Suchanbieter bleiben separate Datenschutzentscheidungen. Pagefind indexiert jedes Dokument unter seiner kanonischen Locale (und fällt nur dann auf den konfigurierten Standard zurück, wenn sie weggelassen wurde), gibt Titelindizes pro Locale aus (`lumen-titles.<tag>.<hash>.json`) und erstellt – sofern die japanische ICU-Unterstützung eindeutige Grenzen erkennt – eine verifizierte japanische Segmentierungstabelle (`lumen-segments.ja.<hash>.json`), die bei Bedarf mit Digest-Verifizierung geladen wird. Sowohl der Worker- als auch der Inline-Suchclient verwenden den SHA-256 von `pagefind-entry.json` als Metadaten-Cache-Tag, erlauben 15 Sekunden Leerlaufzeit / 90 Sekunden Gesamtzeit pro Dateiübertragung und führen bei vorübergehenden Netzwerk-/408-/429-/5xx-Fehlern einen Cache-umgehenden Wiederholungsversuch durch; deployen Sie das gesamte `pagefind/`-Verzeichnis zusammen und validieren Sie ausgegebene Sprachindizes explizit.

Für ein Handbuch, das unter `/manual/` gehostet wird, richten Sie einen benutzerdefinierten `LumenSearchDialog` auf `/manual/pagefind/pagefind.js` aus. Lumen 0.4.13 speichert Routen relativ zum Index und überlässt es Pagefind, das Deployment-Präfix aufzulösen. Seine öffentlichen `buildSearchIndex`-Einträge enthalten den vollständigen Website-Pfad und berücksichtigen `trailingSlash`.

## Statisches HTML und selektive React-Aktivierung {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` exportiert `LumenShell`, Island-Runtime-Primitive, Navigations- und Suchkomponenten. Islands teilen sich den React-Provider-Kontext der Shell. Ihr `load`-, `idle`-, `visible`-, `interaction`- oder benutzerdefinierter `on<event>`-Trigger steuert den Aktivierungszeitpunkt (Props passieren eine strikte JSON-Grenze, die auf `MAX_ISLAND_PROPS_BYTES` = `256 KiB` und `64` Verschachtelungsebenen begrenzt ist). Die Runtime bewahrt die Server-Vorschau auf, bis ihr Ersatz committet wird; das Quell-HTML bleibt verfügbar, während verzögerter Code lädt. Während der Vorschau-Übergabe prüft `replacePreview`, ob das Fokus-Ziel des Ersatzes oder eines seiner Vorfahrenelemente deaktiviert (`disabled`), ausgeblendet (`hidden`), `inert` oder `aria-hidden="true"` ist, und behält den Fokus auf dem Vorschau-Steuerelement bei, wenn ein Ersatz vor assistiven Technologien verborgen ist.

Dieses Handbuch stellt einen websiteweiten Client für seinen Header, seine Suche und seine Beispiele bereit. Bei Projekten, die das Standardlayout und den Standard-Client verwenden, lädt Lumen den Client auf Seiten mit Dokument-Tabs, Diagrammen oder Widgets. Ein Handbuch, dessen einziges Steuerelement eine `:::tabs`-Gruppe ist, erhält Tastaturnavigation, und reine Markdown-Seiten im selben Build benötigen kein Client-Skript. Alle Panels bleiben vor der Aktivierung lesbar. Während der Tab-Hydration hat ein Panel, das bereits Tastaturfokus enthält, Vorrang vor dem URL-Fragment und propagiert seinen Wert an passende `syncKey`-Gruppen, während `LumenShell` das Einklappen statischer Tab-Panels verzögert, bis ein aktiver Pointer-Press irgendwo im Dokument beendet ist, damit sich Links unterhalb einer Tab-Gruppe während eines Klicks nicht verschieben.

Ein Island ist keine Sicherheits-Sandbox. Sein vertrauenswürdiger Komponentencode verfügt über die regulären Fähigkeiten Ihrer Client-Anwendung. Der isolierte QuickJS-Playground ist ein separater Ausführungsmechanismus mit einer anderen Grenze. Verwenden Sie das verzögerte Laden eines Islands nicht als Zugriffsbeschränkung.

Mermaid ist ebenfalls eine eigenständige Browser-Workload: Seine eigentliche Engine wandelt Diagramm-Quelltext nach der Aktivierung in SVG um. Ohne JavaScript behalten Leser den Quell-Fallback. Syntax-Highlighting, explizit angeforderte Twoslash-Analyse und KaTeX-HTML-Textsatz können während des Builds stattfinden. Diese Operationen haben unterschiedliche Kosten und sollten nicht in der Behauptung zusammengefasst werden, dass jedes Feature statisch sei.

### Einen großen Korpus rendern {#rendering-a-large-corpus}

Ab Lumen 0.4.13 verarbeitet der Renderer standardmäßig vier Dokumente gleichzeitig. Setzen Sie `renderConcurrency` in `lumen.config.ts`, um eine andere positive Ganzzahl zu wählen. Die 30-Sekunden-Frist einer Seite beginnt, sobald ihr Rendering startet. Schlägt eine Seite fehl, bricht Lumen die aktiven Render-Vorgänge ab und behält die vorherige publizierte Generation bei. Routen und Manifest-Einträge folgen der Korpus-Reihenfolge, selbst wenn eine spätere Seite zuerst fertig wird. Der Renderer gibt zwischen den Seiten die Kontrolle ab, damit pausierte React-Vorschauen während eines parallelen Builds fertig laden können. Für statische Builds mit einer einzigen unveränderlichen Prism-Identität deduplizieren `externalSsrStyles: true`, `cacheSsrThemes: true` (gestützt durch `createPrismSsrThemeScope()` aus `@omnitron-dev/prism/core`), `singleClientStylesheet: true` und `compactCodeLines: true` gemeinsame CSS-Regeln und Zeilen-Wrapper über Seiten hinweg. Wenn `externalSsrStyles: true` aktiv ist, hält der Client-Build den SSR-Style-Handoff-Bootstrap und seine statischen Importe zusammen im initialen Chunk (`$initial`), sodass servergerenderte Styles übernommen werden, bevor gemeinsame Client-Caches initialisiert werden, während träge geladene interaktive Beispiele weiterhin bei Bedarf aufgeteilt werden. Programmatische Konsumenten umschließen Korpus-Laden, Prüfungen und Rendering mit `withLumenProject(root, async ({ config, build }) => { ... })`.
[Statischer Renderer](https://github.com/omnitron-dev/omni/blob/v0.4.42/packages/lumen/src/ssg/ssg-engine.ts)

## Formate und Runtime-Einstiegspunkte {#formats-and-runtime-entry-points}

| Bedarf | Öffentlicher Einstiegspunkt oder Befehl | Integrationsgrenze |
| --- | --- | --- |
| Dokument parsen oder transformieren | `@omnitron-dev/lumen-ast` | Typisierter Baum und Ausgabetransformationen |
| Syntax-Highlighting oder Diagramme im Browser | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Spezifisches Browser-Feature laden; einen breiten, serverorientierten Import vermeiden |
| Statisches Projekt | `@omnitron-dev/lumen`, `lumen check/build/serve` | Build-Konfiguration, Korpus, Layout und Deployment |
| Gemeinsame UI und Islands | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Komponenten und Client-Verhalten explizit registrieren |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Reiner Node-Offline-Typst-Worker; ausgewählte Papierabschnitte und Schriftarten |
| Lokaler Agentenzugriff | `lumen mcp --stdio` | Anonyme lokale Korpusprojektion; reiner Node-MCP-Vertrag |
| Authentifizierte Live-Dokumente | `@omnitron-dev/titan-lumen` | Host-Anwendung, zugelassene Netron-Identität, Persistenz und Richtlinien |

Der PDF-Export verwendet einen echten Typst-Compiler mit gebündelten Schriftarten und einer Quelle im Arbeitsspeicher. Es gibt keine Package-Registry- oder Host-Schriftarten-Suche. Nicht unterstützte mathematische Ausdrücke oder fehlende Glyphen schlagen fehl; Diagramme behalten in dieser Ausgabe ihren Quelltext bei. Es handelt sich um einen Dokumentexport, nicht um einen Screenshot des React-Layouts der Website.

Titan-Lumen stellt `LumenService`, dessen Modul-Factory, Zugriffsfilterung, revisionsbewusste Live-Bearbeitung und `LumenMcpAdapter` bereit (siehe den [Titan-Lumen-Modulleitfaden](../titan/modules/lumen.mdx)). Rollen stammen aus dem zugelassenen Netron-Aufruf. Der HTTP-MCP-Adapter delegiert über den bestehenden Netron-Handler des Hosts; er richtet keinen weiteren Authentifizierungs-Stack oder Listener ein. Die lokale Dateisuche unterscheidet sich von der statischen Pagefind-Suche. Eine optional konfigurierte Wissensdatenbank fügt eine weitere Retrieval-Abhängigkeit hinzu. Die aktuelle Serversuche akzeptiert eine `locale`-Option, wendet sie aber auf keine der beiden Quellen an; verwenden Sie diese Option nicht als erzwungenen Sprachfilter. Die Behebung erfordert einen gemeinsamen Filtervertrag, der vor den Ergebnislimits greift, einschließlich des Wissensdatenbank-Retrievals.

## Den Walkthrough reproduzieren {#reproduce-the-walkthrough}

In diesem Website-Repository erstellt der Xec-Task in `.xec/tasks/lumen-example.js` einen temporären Korpus aus zwei Dokumenten mithilfe öffentlicher Paket-Exporte. Er führt den echten Parser, den Graphen, die Link-/Anker-Gates, die Zielgruppenprojektion, die Serializer und den Pagefind-Builder aus und erfasst deren Ergebnisse anschließend in `src/data/lumen-pipeline.json`.

Vom Stammverzeichnis des Website-Repositorys aus nach der Installation mit eingefrorenen Abhängigkeiten:

```bash
pnpm exec xec run check-lumen-example
```

Die Prüfung vergleicht das erfasste Ergebnis mit dem installierten SDK, einschließlich eines absichtlich defekten Links und der Auslassung der Team-Notiz des Beispiels aus öffentlichen Ausgaben. Der normale `pnpm build` schließt diese Prüfung ein. Verwenden Sie `pnpm exec xec run update-lumen-example`, um die Fixture zur Überprüfung neu zu generieren. Dies ist eine Demonstrationsprüfung der Website, kein zusätzlicher integrierter Lumen-Befehl. Die vollständige statische Website benötigt weiterhin einen eigenen Build und eine eigene Browser-Verifizierung.

## Die Implementierung überprüfen {#review-the-implementation}

Die wichtigsten Quellcode-Grenzen sind `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` und `packages/titan-lumen/src`. Paket-Manifeste definieren, welche Einstiegspunkte öffentlich sind. Lesen Sie Implementierung und Tests für das Verhalten, auf das Sie sich verlassen; exportierte Typnamen und historische Audit-Berichte belegen dieses Verhalten für sich allein nicht.

## Siehe auch {#see-also}

- [Anwendungsfälle und Deployment-Verantwortlichkeiten](./use-cases.md)
- [Technischer Vergleich](./comparison.md)
- [Funktionsfähiger Showcase](./showcase.md)
- [Autoren- und Exportbefehle](./authoring.md)
- [Implementierung dieser Website](./this-site.md)
