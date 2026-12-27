---
id: "de/lumen/architecture"
slug: "/de/docs/lumen/architecture"
title: "Lumen-Architektur"
description: "Begleiten Sie ein Dokument durch Parsing, Zugriffsprojektion, statisches Rendering, lokale Suche und Browser-Aktivierung."
locale: "de"
canonicalId: "lumen/architecture"
canonicalSha256: "adeac2dc5c5c9a84"
---

# Lumen-Architektur {#lumen-architecture}

Lumen trennt Dokumentbedeutung, Publikation und Browser-Verhalten. Der Compiler erzeugt einen typisierten Baum; der Korpus weist Dokumentidentitäten zu und löst Referenzen auf; der Publisher gibt die Artefakte für eine ausgewählte Zielgruppe aus. Vertrauenswürdige React-Komponenten machen ausgewählte Bereiche anschließend interaktiv. Durch diese Trennung kann dasselbe Dokument eine Webseite, einen Markdown-Client, einen Suchindex oder ein PDF speisen, ohne die Quelle als Anwendungsmodul zu behandeln.

## Pipeline erkunden {#explore-the-pipeline}

Wählen Sie in diesem funktionsfähigen Prism-Beispiel eine Phase aus. Die Panels für Parsing, Link-Auflösung, Verifizierung, Projektion und Publikation zeigen Ergebnisse, die aus den installierten Lumen-APIs für einen kleinen fiktiven Korpus erfasst wurden. Die Phase **Aktivieren** enthält eine echte React-Zustandsaktualisierung. Die Phasenauswahl selbst erstellt keine Site neu und startet keinen Dienst.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="de" />

Die Phase **Verifizieren** vergleicht einen akzeptierten Link mit einem fehlenden Ziel; **Projizieren** zeigt, warum sich das Entfernen eingeschränkter Inhalte vor der Publikation vom Ausblenden im Browser unterscheidet. Unter **Rendern** können Sie HTML, Markdown, Sucheinträge und den Agenten-Index untersuchen. Das Quellcode-Panel legt die hier verwendete Beispielkomponente offen.

## Ein Dokument verfolgen {#follow-a-document}

| Phase | Eingabe | Ausgabe | Läuft in |
| --- | --- | --- | --- |
| Parsen | Markdown/PDX und Frontmatter | `LumenDocumentAst`, Positionen und Diagnosen | Build-Prozess; Parsing-APIs sind auch eigenständig nutzbar |
| Assemblieren | Geparste Dokumente und Routen-Konfiguration | `CorpusGraph` mit IDs, Routen, Ankern und deklarierten Beziehungen | Build-Prozess |
| Verifizieren | Graph, Dokumentbäume und ausgewählte Gates | Benannte Ergebnisse mit Fehlern oder Warnungen | CLI oder Ihre eigene Integration |
| Projizieren | Korpus plus Zielgruppenrollen | Zulässige Dokumente und Abschnitte mit abgeleiteten Metadaten | Vor öffentlichem Rendering, Indexierung und Exporten |
| Publizieren | Projizierte Dokumente, vertrauenswürdiges Layout und Island-Registry | HTML, gebündelte Assets, Pagefind-Dateien, Markdown-Spiegelungen und Agenten-Exporte | Build-Prozess |
| Aktivieren | Publiziertes HTML, Island-Deskriptoren und Client-Registry | Interaktive Komponenten unter `LumenShell` | Browser des Lesers |

Die Phasen beschreiben Zuständigkeiten, kein Versprechen, dass jeder Befehl jedes Gate ausführt. Die [Verifizierungstabelle](#what-checks-prove) erläutert diese Unterscheidung. Die Browser-Aktivierung parst weder den gesamten Quellkorpus erneut noch startet sie einen Titan-Dienst.

## Ein Dokument besteht aus Daten; eine Komponente ist vertrauenswürdiger Code {#a-document-is-data-a-component-is-trusted-code}

Der öffentliche Einstiegspunkt `@omnitron-dev/lumen-ast` exportiert `parseDocument`, `parseDocumentSync`, typisierte Knoten und Transformationen. Der Parser akzeptiert Markdown, unterstützte Direktiven und literale PDX-Widgets. Er führt weder MDX-Importe noch beliebige JavaScript-Ausdrücke oder Event-Handler-Ausdrücke aus dem Dokumenttext aus.

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

Ein Widget benennt eine Komponente in der vertrauenswürdigen Registry der Site und übergibt serialisierbare Daten. Der Build benötigt diese Komponente, um eine brauchbare erste Vorschau zu erzeugen; der Browser benötigt die entsprechende Registrierung, um Verhalten anzuhängen. Eine fehlende Registrierung ist ein Integrationsfehler, keine neue, aus ihrem Namen abgeleitete Komponente.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` ist der Wrapper dieser Website um `ComponentExample` von Prism; es ist kein integriertes Lumen-Tag, das in jedem Projekt verfügbar ist. Sein Quellcode und seine Vorschau stammen aus demselben Beispielmodul. Einzelheiten zur Registrierung und Quellcode-Anzeige finden Sie unter [Dokumente verfassen](./authoring.md).

## Der Graph verbindet Dokumente {#the-graph-connects-documents}

`CorpusGraph` speichert Dokument-IDs, Quellpfade, Ausgaberouten, Überschriften-Anker, mathematische Objekte und Beziehungen. Links können über den Graph aufgelöst werden, statt sich allein auf Dateinamen zu verlassen. Explizite Abhängigkeitskanten fließen in die Abhängigkeitsreihenfolge ein; gewöhnliche Navigationslinks dürfen Zyklen bilden.

`lumen types --outDir generated` veröffentlicht Unions öffentlicher Dokument-IDs, Routen und IDs mathematischer Objekte. Anwendungen können diese Deklarationen dort einbinden, wo sie eine Bezeichnerprüfung zur Kompilierzeit benötigen. Dadurch wird nicht automatisch jeder Markdown-Link oder jede beliebige Zeichenkette im Anwendungscode typisiert.

## Was Prüfungen belegen {#what-checks-prove}

| Prüfung | Implementierter Nachweis | Grenze |
| --- | --- | --- |
| Parsing und Routen-Assemblierung | Syntaxdiagnosen; doppelte IDs/Routen und ungültige Routen werden zurückgewiesen | Ein valides Dokument kann dennoch eine unzutreffende Behauptung enthalten |
| `linksGate` und `anchorsGate` | Interne Ziele und Fragmente werden im Korpus aufgelöst | Externe URLs und das HTTP-Verhalten nach dem Deployment erfordern separate Prüfungen |
| `codeDefaultsGate` | Ausgewählte dokumentierte Standardwerte werden mit unterstützten TypeScript-Deklarationen verglichen, einschließlich explizit referenzierter Quelldateien | Es kann nicht jeden Runtime-Standardwert oder jeden Konfigurationszweig ableiten |
| `undocumentedExportsGate` | Deklarierte Symbole und ausgewählte Quellcode-Exporte werden mit Dokumentationsnachweisen abgeglichen | Die Erwähnung eines Symbols belegt noch keine Verhaltensabdeckung |
| `codeExamplesGate` | Leere Codeblöcke auf oberster Ebene werden zurückgewiesen | Es kompiliert oder führt Beispiele nicht aus |
| `mathKernelGate` | Mathematische Abhängigkeits-/Referenzintegrität, Zyklenprüfungen und Diagnosen zu veralteten Übersetzungen | Es ist kein Beweisassistent und kein Theoremverifizierer |
| Ein `typescript twoslash`-Codeblock | TypeScript-Language-Service-Analyse dieses Codeblocks mit den paketierten Standardbibliotheken | Er führt das Beispiel nicht aus und löst nicht die Workspace-Abhängigkeiten dieser Website auf |

`lumen check` führt den integrierten Gate-Satz und konfigurierte benutzerdefinierte Gates aus; `--gates` wählt eine Teilmenge aus. `lumen build` führt Parsing-/Routenprüfungen, konfigurierte Link-/Ankerprüfungen und benutzerdefinierte Gates aus. Es führt nicht implizit die gesamte `check`-Suite aus. Konfigurieren Sie defekte Links und Anker als `throw`, wenn die Publikation bei solchen Fehlern abbrechen soll.

Dieses Repository ergänzt Quellcode-, Import-, Routen- und Browser-Prüfungen, um seine eigenen Zusicherungen abzudecken. Diese Skripte sind Teil der Website-Integration und keine Fähigkeiten, die ein neues Lumen-Projekt automatisch erbt. Ein Fehlschlag sollte seinen Nachweis benennen: Parsing-Fehler, nicht aufgelöster Anker, ungültiger Import, nicht barrierefreies Steuerelement oder ungenauer Text.

## Eine öffentliche Projektion, mehrere Ausgaben {#one-public-projection-several-outputs}

Die Standard-Zielgruppe ist anonym. `projectDocumentAst`, `projectCorpusDocument` und `projectCorpus` wenden Zugriffsregeln an, bevor öffentliche Ausgaben abgeleitet werden. Der projizierte Baum liefert Inhalte für HTML, Suchtext, Markdown-Spiegelungen und Agenten-Exporte. Öffentliche Navigations- und Layoutdaten müssen denselben projizierten Korpus verwenden.

Ein statisches Artefakt verfügt über keine Identitätsprüfung zur Anfragezeit. Jeder, der einen privilegierten Build erhält, kann dessen Dateien lesen, einschließlich Such-Shards und Markdown-Exporten. Halten Sie öffentliche und privilegierte Artefakte in getrennten Publikationsgrenzen und prüfen Sie alle Ausgabeformate. Das Ausblenden eines Navigationselements ist keine Zugriffsrichtlinie.

Pagefind erstellt während des Builds einen lokalen Index. Der Browser ruft die publizierten Module und Shards vom Host der Site ab; gewöhnliche Abfragen erfordern weder ein Such-SaaS noch einen Titan-Endpunkt. Ihre Hosting-Logs, benutzerdefinierten Islands, Analytics und zusätzlichen Suchanbieter bleiben gesonderte Datenschutzentscheidungen. Pagefind indiziert jedes Dokument unter seinem kanonischen Gebietsschema (und fällt nur dann auf den konfigurierten Standard zurück, wenn es weggelassen wurde), gibt Titelindizes je Gebietsschema aus (`lumen-titles.<tag>.<hash>.json`) und – wenn die japanische ICU-Unterstützung eindeutige Grenzen erkennt – eine verifizierte japanische Segmentierungstabelle (`lumen-segments.ja.<hash>.json`), die bei Bedarf mit Digest-Verifizierung geladen wird. Sowohl Worker- als auch Inline-Suchclients verwenden den SHA-256-Hash von `pagefind-entry.json` als Metadaten-Cache-Tag, erlauben 15 Sekunden Leerlaufzeit / 90 Sekunden Gesamtzeit pro Dateiübertragung und führen bei vorübergehenden Netzwerk-/408-/429-/5xx-Fehlern einen Cache-umgehenden Wiederholungsversuch durch; stellen Sie das gesamte `pagefind/`-Verzeichnis gemeinsam bereit und validieren Sie ausgegebene Sprachindizes explizit.

Für ein Handbuch, das unter `/manual/` gehostet wird, richten Sie ein benutzerdefiniertes `LumenSearchDialog` auf `/manual/pagefind/pagefind.js` aus. Lumen 0.4.13 speichert Routen relativ zum Index und überlässt es Pagefind, das Deployment-Präfix aufzulösen. Seine öffentlichen `buildSearchIndex`-Einträge enthalten den vollständigen Site-Pfad und berücksichtigen `trailingSlash`.

## Statisches HTML und selektive React-Aktivierung {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` exportiert `LumenShell`, Island-Runtime-Primitive, Navigations- und Suchkomponenten. Islands teilen sich den React-Provider-Kontext der Shell. Ihr `load`-, `idle`-, `visible`- oder `interaction`-Trigger steuert den Aktivierungszeitpunkt. Die Runtime bewahrt die Server-Vorschau, bis ihr Ersatz übernommen wird; das Quell-HTML bleibt verfügbar, während verzögerter Code geladen wird.

Dieses Handbuch stellt einen siteweiten Client für Kopfzeile, Suche und Beispiele bereit. Bei Projekten, die das Standard-Layout und den Standard-Client verwenden, lädt Lumen den Client auf Seiten, die Dokument-Tabs, Diagramme oder Widgets enthalten. Ein Handbuch, dessen einziges Steuerelement eine `:::tabs`-Gruppe ist, erhält Tastaturnavigation, und einfache Markdown-Seiten im selben Build benötigen kein Client-Skript. Alle Panels bleiben vor der Aktivierung lesbar. Während der Tab-Hydration hat ein Panel, das bereits den Tastaturfokus besitzt, Vorrang vor dem URL-Fragment und überträgt seinen Wert auf passende `syncKey`-Gruppen, während `LumenShell` das Einklappen statischer Tab-Panels verzögert, bis ein aktiver Zeigerdruck irgendwo im Dokument abgeschlossen ist, damit sich Links unterhalb einer Tab-Gruppe nicht unter einem Klick verschieben.

Ein Island ist keine Sicherheits-Sandbox. Sein vertrauenswürdiger Komponentencode verfügt über die regulären Fähigkeiten Ihrer Client-Anwendung. Der isolierte QuickJS-Playground ist ein separater Ausführungsmechanismus mit einer anderen Grenze. Verwenden Sie das verzögerte Laden eines Islands nicht als Zugriffsbeschränkung.

Mermaid ist ebenfalls eine eigene Browser-Arbeitslast: Seine eigentliche Engine wandelt Diagramm-Quellcode nach der Aktivierung in SVG um. Ohne JavaScript behalten Leser den Quellcode-Fallback. Syntaxhervorhebung, explizit angeforderte Twoslash-Analyse und KaTeX-HTML-Textsatz können während des Builds stattfinden. Diese Operationen verursachen unterschiedliche Kosten und sollten nicht zu der Behauptung zusammengefasst werden, jede Funktion sei statisch.

### Einen großen Korpus rendern {#rendering-a-large-corpus}

Ab Lumen 0.4.13 verarbeitet der Renderer standardmäßig vier Dokumente gleichzeitig. Setzen Sie `renderConcurrency` in `lumen.config.ts`, um eine andere positive Ganzzahl festzulegen. Das 30-Sekunden-Zeitlimit einer Seite beginnt, sobald ihr Rendering startet. Schlägt eine Seite fehl, bricht Lumen die aktiven Renderings ab und behält die zuvor publizierte Generation bei. Routen und Manifesteinträge folgen der Korpusreihenfolge, selbst wenn eine spätere Seite zuerst fertig wird. Der Renderer gibt zwischen den Seiten die Kontrolle ab, damit pausierte React-Vorschauen während eines parallelen Builds fertig geladen werden können. Für statische Builds mit einer einzigen unveränderlichen Prism-Identität deduplizieren `externalSsrStyles: true`, `cacheSsrThemes: true` (gestützt durch `createPrismSsrThemeScope()` aus `@omnitron-dev/prism/core`), `singleClientStylesheet: true` und `compactCodeLines: true` gemeinsame CSS- und Zeilen-Wrapper über Seiten hinweg. Programmatische Konsumenten kapseln Korpusladen, Prüfungen und Rendering in `withLumenProject(root, async ({ config, build }) => { ... })`.
[Statischer Renderer](https://github.com/omnitron-dev/omni/blob/v0.4.41/packages/lumen/src/ssg/ssg-engine.ts)

## Formate und Runtime-Einstiegspunkte {#formats-and-runtime-entry-points}

| Bedarf | Öffentlicher Einstiegspunkt oder Befehl | Integrationsgrenze |
| --- | --- | --- |
| Ein Dokument parsen oder transformieren | `@omnitron-dev/lumen-ast` | Typisierter Baum und Ausgabe-Transformationen |
| Syntax-Highlighting oder Diagramme im Browser | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Das spezifische Browser-Feature laden; einen breiten, serverorientierten Import vermeiden |
| Statisches Projekt | `@omnitron-dev/lumen`, `lumen check/build/serve` | Build-Konfiguration, Korpus, Layout und Deployment |
| Gemeinsame UI und Islands | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Komponenten und Client-Verhalten explizit registrieren |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Reiner Node-Offline-Typst-Worker; ausgewählte Papierabschnitte und Schriftarten |
| Lokaler Agent-Zugriff | `lumen mcp --stdio` | Anonyme lokale Korpusprojektion; reiner Node-MCP-Vertrag |
| Authentifizierte Live-Dokumente | `@omnitron-dev/titan-lumen` | Host-Anwendung, zugelassene Netron-Identität, Persistenz und Richtlinien |

Der PDF-Export verwendet einen echten Typst-Compiler mit gebündelten Schriftarten und einer In-Memory-Quelle. Er führt keine Abfrage von Paket-Registries oder Host-Schriftarten durch. Nicht unterstützte mathematische Ausdrücke oder fehlende Glyphen schlagen fehl; Diagramme behalten in dieser Ausgabe ihren Quelltext bei. Es handelt sich um einen Dokumentexport, nicht um einen Screenshot des React-Layouts der Website.

Titan-Lumen stellt `LumenService`, dessen Modul-Factory, Zugriffsfilterung, revisionsbewusste Live-Bearbeitung und `LumenMcpAdapter` bereit (siehe den [Titan-Lumen-Modulleitfaden](../titan/modules/lumen.mdx)). Rollen stammen aus dem zugelassenen Netron-Aufruf. Der HTTP-MCP-Adapter delegiert über den bestehenden Netron-Handler des Hosts; er richtet keinen weiteren Authentifizierungs-Stack oder Listener ein. Die lokale Dateisuche unterscheidet sich von der statischen Pagefind-Suche. Eine optional konfigurierte Wissensdatenbank fügt eine weitere Retrieval-Abhängigkeit hinzu. Die aktuelle Serversuche akzeptiert eine `locale`-Option, wendet sie aber auf keine der beiden Quellen an; verwenden Sie diese Option nicht als erzwungenen Sprachfilter. Um dies zu beheben, ist ein gemeinsamer Filtervertrag erforderlich, der vor den Ergebnislimits greift – einschließlich des Retrievals aus der Wissensdatenbank.

## Den Walkthrough reproduzieren {#reproduce-the-walkthrough}

In diesem Website-Repository erstellt der Xec-Task in `.xec/tasks/lumen-example.js` unter Verwendung öffentlicher Paket-Exporte einen temporären Korpus aus zwei Dokumenten. Er führt den echten Parser, den Graphen, die Link-/Anker-Gates, die Zielgruppenprojektion, die Serializer und den Pagefind-Builder aus und speichert deren Ergebnisse anschließend in `src/data/lumen-pipeline.json`.

Aus dem Stammverzeichnis des Website-Repositories nach der fixierten Installation der Abhängigkeiten:

```bash
pnpm exec xec run check-lumen-example
```

Die Prüfung vergleicht das erfasste Ergebnis mit dem installierten SDK, einschließlich eines absichtlich fehlerhaften Links und dem Auslassen der Team-Notiz des Beispiels aus den öffentlichen Ausgaben. Der reguläre `pnpm build` umfasst diese Prüfung. Verwenden Sie `pnpm exec xec run update-lumen-example`, um die Fixture zur Überprüfung neu zu generieren. Dies ist eine Demonstrationsprüfung der Website und kein zusätzlicher integrierter Lumen-Befehl. Die vollständige statische Website benötigt weiterhin ihren eigenen Build und eine Browser-Verifizierung.

## Die Implementierung überprüfen {#review-the-implementation}

Die wichtigsten Quellcode-Grenzen sind `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` und `packages/titan-lumen/src`. Paket-Manifeste definieren, welche Einstiegspunkte öffentlich sind. Lesen Sie die Implementierung und die Tests für das Verhalten, auf das Sie sich verlassen; exportierte Typnamen und historische Audit-Berichte begründen dieses Verhalten für sich allein nicht.

## Siehe auch {#see-also}

- [Anwendungsfälle und Deployment-Verantwortlichkeiten](./use-cases.md)
- [Technischer Vergleich](./comparison.md)
- [Funktionsfähiges Showcase](./showcase.md)
- [Autoren- und Exportbefehle](./authoring.md)
- [Implementierung dieser Website](./this-site.md)
