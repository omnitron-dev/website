---
id: "de/lumen/architecture"
slug: "/de/docs/lumen/architecture"
title: "Lumen-Architektur"
description: "Verfolgen Sie ein Dokument durch Parsing, Zugriffsprojektion, statisches Rendering, lokale Suche und Browser-Aktivierung."
locale: "de"
canonicalId: "lumen/architecture"
canonicalSha256: "908e48c4c3f6220b"
---

# Lumen-Architektur {#lumen-architecture}

Lumen trennt Dokumentbedeutung, Publikation und Browser-Verhalten. Der Compiler erzeugt einen typisierten Baum; der Korpus weist die Dokumentidentität zu und löst Referenzen auf; der Publisher gibt die Artefakte für eine ausgewählte Zielgruppe aus. Vertrauenswürdige React-Komponenten machen anschließend ausgewählte Bereiche interaktiv. Durch diese Trennung kann dasselbe Dokument eine Webseite, einen Markdown-Client, einen Suchindex oder ein PDF speisen, ohne die Quelle als Anwendungsmodul zu behandeln.

## Die Pipeline erkunden {#explore-the-pipeline}

Wählen Sie in diesem funktionierenden Prism-Beispiel eine Phase aus. Die Bereiche für Parsing, Link-Auflösung, Verifizierung, Projektion und Publikation zeigen Ergebnisse, die über die installierten Lumen-APIs für einen kleinen fiktiven Korpus erfasst wurden. Die Phase **Activate** enthält eine echte React-Zustandsaktualisierung. Die Phasenauswahl selbst baut weder eine Website neu noch startet sie einen Dienst.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="de" />

Die Phase **Verify** vergleicht einen akzeptierten Link mit einem fehlenden Ziel; **Project** zeigt, warum sich das Entfernen eingeschränkter Inhalte vor der Veröffentlichung vom bloßen Ausblenden im Browser unterscheidet. In **Render** können Sie HTML, Markdown, Suchdatensätze und den Agenten-Index inspizieren. Der Quellcode-Bereich zeigt die hier verwendete Beispielkomponente.

## Ein Dokument verfolgen {#follow-a-document}

| Phase | Eingabe | Ausgabe | Läuft in |
| --- | --- | --- | --- |
| Parse | Markdown/PDX und Frontmatter | `LumenDocumentAst`, Positionen und Diagnosen | Build-Prozess; Parsing-APIs sind auch eigenständig nutzbar |
| Assemble | Geparste Dokumente und Routen-Konfiguration | `CorpusGraph` mit IDs, Routen, Ankern und deklarierten Beziehungen | Build-Prozess |
| Verify | Graph, Dokumentbäume und ausgewählte Gates | Benannte Ergebnisse mit Fehlern oder Warnungen | CLI oder Ihre eigene Integration |
| Project | Korpus plus Zielgruppenrollen | Zulässige Dokumente und Abschnitte mit abgeleiteten Metadaten | Vor öffentlichem Rendering, Indexierung und Exporten |
| Publish | Projizierte Dokumente, vertrauenswürdiges Layout und Island-Registry | HTML, gebündelte Assets, Pagefind-Dateien, Markdown-Spiegelungen und Agenten-Exporte | Build-Prozess |
| Activate | Veröffentlichtes HTML, Island-Deskriptoren und Client-Registry | Interaktive Komponenten unter `LumenShell` | Browser der Lesenden |

Die Phasen beschreiben Zuständigkeiten, kein Versprechen, dass jeder Befehl jedes Gate ausführt. Die [Verifizierungstabelle](#what-checks-prove) erläutert diese Unterscheidung. Die Browser-Aktivierung parst weder den gesamten Quellkorpus erneut noch startet sie einen Titan-Dienst.

## Ein Dokument sind Daten; eine Komponente ist vertrauenswürdiger Code {#a-document-is-data-a-component-is-trusted-code}

Der öffentliche Einstiegspunkt `@omnitron-dev/lumen-ast` exportiert `parseDocument`, `parseDocumentSync`, typisierte Knoten und Transformationen. Der Parser akzeptiert Markdown, unterstützte Direktiven und literale PDX-Widgets. Er führt keine MDX-Importe, keine beliebigen JavaScript-Ausdrücke und keine Event-Handler-Ausdrücke aus dem Dokumenttext aus.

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

`PrismExample` ist der Wrapper dieser Website um `ComponentExample` von Lumen UI (`@omnitron-dev/lumen-ui/blocks`); es ist kein integriertes Lumen-Tag, das in jedem Projekt verfügbar ist. Sein Quellcode und seine Vorschau stammen aus demselben Beispielmodul. Details zur Registrierung und Quellcode-Anzeige finden Sie unter [Dokumente verfassen](./authoring.md).

## Der Graph verbindet Dokumente {#the-graph-connects-documents}

`CorpusGraph` speichert Dokument-IDs, Quellpfade, Ausgaberouten, Überschriften-Anker, mathematische Objekte und Beziehungen. Links lassen sich über den Graphen auflösen, statt sich allein auf Dateinamen zu verlassen. Explizite Abhängigkeitskanten nehmen an der Abhängigkeitsreihenfolge teil; gewöhnliche Navigationslinks dürfen Zyklen bilden.

`lumen types --outDir generated` veröffentlicht Unions aus öffentlichen Dokument-IDs, Routen und IDs mathematischer Objekte. Anwendungen können diese Deklarationen dort nutzen, wo sie eine Bezeichnerprüfung zur Compile-Zeit benötigen. Dies typisiert nicht automatisch jeden Markdown-Link oder jede beliebige Zeichenkette im Anwendungscode.

## Was Prüfungen belegen {#what-checks-prove}

| Prüfung | Implementierter Nachweis | Grenze |
| --- | --- | --- |
| Parsing und Routen-Zusammenstellung | Syntaxdiagnosen; doppelte IDs/Routen und ungültige Routen werden abgelehnt | Ein gültiges Dokument kann dennoch eine unzutreffende Aussage enthalten |
| `linksGate` und `anchorsGate` | Interne Ziele und Fragmente werden im Korpus aufgelöst | Externe URLs und das HTTP-Verhalten nach dem Deployment erfordern separate Prüfungen |
| `codeDefaultsGate` | Ausgewählte dokumentierte Standardwerte werden mit unterstützten TypeScript-Deklarationen abgeglichen, einschließlich explizit referenzierter Quelldateien | Kann nicht jeden Runtime-Standardwert oder jeden Konfigurationszweig ableiten |
| `undocumentedExportsGate` | Deklarierte Symbole und ausgewählte Quell-Exporte werden mit Dokumentationsnachweisen abgeglichen | Eine Symbolerwähnung belegt noch keine Verhaltensabdeckung |
| `codeExamplesGate` | Leere Codeblöcke auf oberster Ebene werden abgelehnt | Kompiliert oder führt Beispiele nicht aus |
| `mathKernelGate` | Integrität mathematischer Abhängigkeiten/Referenzen, Zyklenprüfungen und Diagnosen für veraltete Übersetzungen | Kein Beweisassistent und kein Theorem-Verifizierer |
| Ein `typescript twoslash`-Codeblock | Analyse dieses Codeblocks durch den TypeScript Language Service mit den mitgelieferten Standardbibliotheken | Führt das Beispiel nicht aus und löst nicht die Workspace-Abhängigkeiten dieser Website auf |

`lumen check` führt die integrierten Gates und konfigurierte benutzerdefinierte Gates aus; `--gates` wählt eine Teilmenge aus. `lumen build` führt Parsing-/Routenprüfungen, konfigurierte Link-/Ankerprüfungen sowie benutzerdefinierte Gates aus. Die gesamte `check`-Suite wird dabei nicht implizit ausgeführt. Konfigurieren Sie defekte Links und Anker als `throw`, wenn die Publikation bei solchen Fehlern anhalten muss.

Dieses Repository ergänzt Quell-, Import-, Routen- und Browser-Prüfungen, um seine eigenen Zusicherungen abzudecken. Diese Skripte gehören zur Website-Integration und sind keine Fähigkeiten, die ein neues Lumen-Projekt automatisch erbt. Ein Fehlschlag sollte seinen Nachweis benennen: Parse-Fehler, nicht aufgelöster Anker, ungültiger Import, nicht barrierefreies Steuerelement oder ungenauer Text.

## Eine öffentliche Projektion, mehrere Ausgaben {#one-public-projection-several-outputs}

Die Standardzielgruppe ist anonym. `projectDocumentAst`, `projectCorpusDocument` und `projectCorpus` wenden Zugriffsregeln an, bevor öffentliche Ausgaben abgeleitet werden. Der projizierte Baum liefert Inhalte für HTML, Suchtexte, Markdown-Spiegelungen und Agenten-Exporte. Öffentliche Navigations- und Layoutdaten müssen denselben projizierten Korpus verwenden.

Ein statisches Artefakt verfügt über keine Identitätsprüfung zur Anfragezeit. Jeder, der einen privilegierten Build erhält, kann dessen Dateien lesen, einschließlich Such-Shards und Markdown-Exporten. Halten Sie öffentliche und privilegierte Artefakte in getrennten Publikationsgrenzen und prüfen Sie alle Ausgabeformate. Das Ausblenden eines Navigationselements ist keine Zugriffsrichtlinie.

Pagefind erstellt während des Builds einen lokalen Index. Der Browser ruft dessen veröffentlichte Module und Shards vom Host der Website ab; gewöhnliche Abfragen erfordern weder ein Such-SaaS noch einen Titan-Endpunkt. Ihre Hosting-Protokolle, benutzerdefinierten Islands, Analysedienste und zusätzlichen Suchanbieter bleiben eigenständige Datenschutzentscheidungen. Pagefind indexiert jedes Dokument unter seiner kanonischen Locale (und fällt nur bei fehlender Angabe auf die konfigurierte Standard-Locale zurück), gibt Titelindizes pro Locale aus (`lumen-titles.<tag>.<hash>.json`) und erstellt – sofern die japanische ICU-Unterstützung eindeutige Grenzen erkennt – eine verifizierte japanische Segmentierungstabelle (`lumen-segments.ja.<hash>.json`), die bei Bedarf mit Digest-Verifizierung geladen wird. Sowohl Worker- als auch Inline-Suchclients verwenden den SHA-256-Wert von `pagefind-entry.json` als ihren Metadaten-Cache-Tag, erlauben 15 Sekunden Leerlaufzeit / 90 Sekunden Gesamtzeit pro Dateiübertragung und führen bei vorübergehenden Netzwerk-/408-/429-/5xx-Fehlern einen Cache-umgehenden Wiederholungsversuch durch; deployen Sie das gesamte `pagefind/`-Verzeichnis gemeinsam und validieren Sie die ausgegebenen Sprachindizes explizit.

Für ein unter `/manual/` gehostetes Handbuch verweisen Sie einen benutzerdefinierten `LumenSearchDialog` auf `/manual/pagefind/pagefind.js`. Lumen 0.4.13 speichert Routen relativ zum Index und überlässt es Pagefind, das Deployment-Präfix aufzulösen. Die öffentlichen `buildSearchIndex`-Einträge enthalten den vollständigen Website-Pfad und berücksichtigen `trailingSlash`. `LumenSearchDialog` akzeptiert zudem `describeResult` (zusammen mit `resolveSearchSelection`), um veröffentlichte Kapitelanker gegen ein Manifest zu validieren und bei fehlender Übersetzung das `contentLocale` des verfügbaren Kapitels ohne zusätzliche Netzwerkabrufe zu bestimmen.

## Statisches HTML und selektive React-Aktivierung {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` exportiert `LumenShell`, Island-Runtime-Primitive sowie Navigations- und Suchkomponenten. Islands teilen sich den React-Provider-Kontext der Shell. Ihr `load`-, `idle`-, `visible`-, `interaction`- oder benutzerdefinierter `on<event>`-Trigger steuert den Aktivierungszeitpunkt (Props passieren eine strikte JSON-Grenze, die auf `MAX_ISLAND_PROPS_BYTES` = `256 KiB` und `64` Verschachtelungsebenen begrenzt ist). Die Runtime bewahrt die Server-Vorschau auf, bis ihr Ersatz abgeschlossen ist; Quell-HTML bleibt verfügbar, während nachgelagerter Code geladen wird. Während der Vorschau-Übergabe prüft `replacePreview`, ob das neue Fokusziel oder eines seiner übergeordneten Elemente deaktiviert, ausgeblendet, inert oder `aria-hidden="true"` ist, und belässt den Fokus auf dem Vorschau-Steuerelement, wenn ein Ersatz für Hilfstechnologien verborgen ist.

Dieses Handbuch stellt einen websiteweiten Client für Header, Suche und Beispiele bereit. Bei Projekten, die das Standardlayout und den Standardclient verwenden, lädt Lumen den Client auf Seiten, die Dokument-Tabs, Diagramme oder Widgets enthalten. Ein Handbuch, dessen einziges Steuerelement eine `:::tabs`-Gruppe ist, erhält Tastaturnavigation, und reine Markdown-Seiten im selben Build benötigen kein Client-Skript. Alle Panels bleiben vor der Aktivierung lesbar. Während der Tab-Hydratation hat ein Panel, das bereits den Tastaturfokus enthält, Vorrang vor dem URL-Fragment und überträgt seinen Wert auf passende `syncKey`-Gruppen, während `LumenShell` das Einklappen statischer Tab-Panels aufschiebt, bis ein aktiver Zeigerdruck an beliebiger Stelle im Dokument beendet ist, sodass sich Links unterhalb einer Tab-Gruppe während eines Klicks nicht verschieben.

Ein Island ist keine Sicherheits-Sandbox. Sein vertrauenswürdiger Komponentencode verfügt über die normalen Fähigkeiten Ihrer Client-Anwendung. Der isolierte QuickJS-Playground ist ein separater Ausführungsmechanismus mit einer anderen Grenze. Nutzen Sie das verzögerte Laden eines Islands nicht als Zugriffsbeschränkung.

Mermaid ist ebenfalls eine eigenständige Browser-Arbeitslast: Seine eigentliche Engine wandelt Diagrammquelltext nach der Aktivierung in SVG um. Ohne JavaScript behalten Lesende den Quelltext-Fallback. Syntaxhervorhebung, explizit angeforderte Twoslash-Analyse und KaTeX-HTML-Textsatz können während des Builds stattfinden. Diese Operationen verursachen unterschiedliche Kosten und sollten nicht pauschal als vollständig statische Funktionen zusammengefasst werden.

### Einen großen Korpus rendern {#rendering-a-large-corpus}

Ab Lumen 0.4.13 verarbeitet der Renderer standardmäßig vier Dokumente gleichzeitig. Setzen Sie `renderConcurrency` in `lumen.config.ts`, um eine andere positive ganze Zahl zu wählen. Die 30-Sekunden-Frist einer Seite beginnt mit dem Start ihres Renderings. Schlägt eine Seite fehl, bricht Lumen die aktiven Renderings ab und behält die vorherige veröffentlichte Generation bei. Routen und Manifest-Einträge folgen der Korpus-Reihenfolge, selbst wenn eine spätere Seite zuerst fertig wird. Der Renderer gibt zwischen Seiten die Kontrolle ab, damit pausierte React-Vorschauen während eines parallelen Builds fertig geladen werden können. Bei statischen Builds mit einer einzelnen unveränderlichen Prism-Identität deduplizieren `externalSsrStyles: true`, `cacheSsrThemes: true` (gestützt durch `createPrismSsrThemeScope()` aus `@omnitron-dev/prism/core`), `singleClientStylesheet: true` und `compactCodeLines: true` gemeinsame CSS-Regeln und Zeilen-Wrapper über Seiten hinweg. Wenn `externalSsrStyles: true` aktiv ist, hält der Client-Build das SSR-Style-Handoff-Bootstrap und seine statischen Importe gemeinsam im Initial-Chunk (`$initial`), sodass servergerenderte Styles übernommen werden, bevor gemeinsame Client-Caches initialisiert werden, während verzögert geladene interaktive Beispiele weiterhin bei Bedarf aufgeteilt werden. Programmatische Nutzer umschließen Korpus-Laden, Prüfungen und Rendering mit `withLumenProject(root, async ({ config, build }) => { ... })`.
[Statischer Renderer](https://github.com/omnitron-dev/omni/blob/v0.4.47/packages/lumen/src/ssg/ssg-engine.ts)

## Formate und Runtime-Einstiegspunkte {#formats-and-runtime-entry-points}

| Bedarf | Öffentlicher Einstiegspunkt oder Befehl | Integrationsgrenze |
| --- | --- | --- |
| Dokument parsen oder transformieren | `@omnitron-dev/lumen-ast` | Typisierter Syntaxbaum und Ausgabetransformationen |
| Browser-Highlighting oder Diagramme | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Spezifisches Browser-Feature laden; breiten, serverorientierten Import vermeiden |
| Statisches Projekt | `@omnitron-dev/lumen`, `lumen check/build/serve` | Build-Konfiguration, Korpus, Layout und Deployment |
| Gemeinsame UI und Islands | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Komponenten und Client-Verhalten explizit registrieren |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Node-only Offline-Typst-Worker; ausgewählte Papierabschnitte und Schriftarten |
| Lokaler Agentenzugriff | `lumen mcp --stdio` | Anonyme lokale Korpusprojektion; Node-only MCP-Vertrag |
| Authentifizierte Live-Dokumente | `@omnitron-dev/titan-lumen` | Host-Anwendung, zugelassene Netron-Identität, Persistenz und Richtlinien |

Der PDF-Export nutzt einen echten Typst-Compiler mit gebündelten Schriftarten und einer In-Memory-Quelle. Er führt keine Abfrage einer Paket-Registry oder von Host-Schriftarten durch. Nicht unterstützte mathematische Ausdrücke oder fehlende Glyphen schlagen fehl; Diagramme behalten in dieser Ausgabe ihren Quelltext bei. Es handelt sich um einen Dokumentexport und nicht um einen Screenshot des React-Layouts der Website.

Titan-Lumen stellt `LumenService`, dessen Modul-Factory, Zugriffsfilterung, revisionsbewusstes Live-Editing und `LumenMcpAdapter` bereit (siehe den [Titan-Lumen-Modulleitfaden](../titan/modules/lumen.mdx)). Rollen stammen aus dem zugelassenen Netron-Aufruf. Der HTTP-MCP-Adapter delegiert über den bestehenden Netron-Handler des Hosts; er richtet keinen weiteren Authentifizierungs-Stack oder Listener ein. Die lokale Dateisuche unterscheidet sich von der statischen Pagefind-Suche. Eine optional konfigurierte Wissensdatenbank fügt eine weitere Retrieval-Abhängigkeit hinzu. Die aktuelle Serversuche akzeptiert eine `locale`-Option, wendet sie aber auf keine der beiden Quellen an; verwenden Sie diese Option nicht als erzwungenen Sprachfilter. Um dies zu beheben, ist ein gemeinsamer Filtervertrag erforderlich, der vor Ergebnislimits greift, einschließlich des Abrufs aus der Wissensdatenbank.

## Den Durchlauf reproduzieren {#reproduce-the-walkthrough}

In diesem Website-Repository erstellt der Xec-Task in `.xec/tasks/lumen-example.js` mithilfe öffentlicher Paketexporte einen temporären Korpus aus zwei Dokumenten. Er führt den echten Parser, den Graphen, die Link-/Anker-Gates, die Zielgruppenprojektion, die Serialisierer und den Pagefind-Builder aus und erfasst deren Ergebnisse anschließend in `src/data/lumen-pipeline.json`.

Aus dem Stammverzeichnis des Website-Repositories nach dessen eingefrorener Abhängigkeitsinstallation:

```bash
pnpm exec xec run check-lumen-example
```

Die Prüfung vergleicht das erfasste Ergebnis mit dem installierten SDK, einschließlich eines absichtlich fehlerhaften Links und der Auslassung der Team-Notiz des Beispiels aus den öffentlichen Ausgaben. Das reguläre `pnpm build` schließt diese Prüfung ein. Verwenden Sie `pnpm exec xec run update-lumen-example`, um die Fixture zur Überprüfung neu zu generieren. Dies ist eine Demonstrationsprüfung der Website und kein zusätzlicher integrierter Lumen-Befehl. Die vollständige statische Website benötigt weiterhin ihren eigenen Build und eine Browser-Verifizierung.

## Implementierung überprüfen {#review-the-implementation}

Die wichtigsten Quellcode-Grenzen sind `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` und `packages/titan-lumen/src`. Paketmanifeste definieren, welche Einstiegspunkte öffentlich sind. Lesen Sie die Implementierung und Tests für das Verhalten, auf das Sie sich verlassen; exportierte Typnamen und historische Audit-Berichte begründen dieses Verhalten für sich genommen nicht.

## Siehe auch {#see-also}

- [Anwendungsfälle und Deployment-Verantwortlichkeiten](./use-cases.md)
- [Technischer Vergleich](./comparison.md)
- [Funktionsfähiges Showcase](./showcase.md)
- [Autoren- und Exportbefehle](./authoring.md)
- [Implementierung dieser Website](./this-site.md)
