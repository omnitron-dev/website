---
id: "de/lumen/architecture"
slug: "/de/docs/lumen/architecture"
title: "Lumen-Architektur"
description: "Verfolgen Sie ein Dokument durch Parsing, Zugriffsprojektion, statisches Rendering, lokale Suche und Browser-Aktivierung."
locale: "de"
canonicalId: "lumen/architecture"
canonicalSha256: "a946690f0ea2f68a"
---

# Lumen-Architektur {#lumen-architecture}

Lumen trennt Dokumentbedeutung, Veröffentlichung und Browser-Verhalten. Der Compiler erzeugt einen typisierten Baum; der Korpus weist Dokumentidentitäten zu und löst Referenzen auf; der Publisher gibt die Artefakte für eine ausgewählte Zielgruppe aus. Vertrauenswürdige React-Komponenten machen anschließend ausgewählte Bereiche interaktiv. Durch diese Trennung kann dasselbe Dokument eine Webseite, einen Markdown-Client, einen Suchindex oder ein PDF speisen, ohne die Quelle als Anwendungsmodul zu behandeln.

## Die Pipeline erkunden {#explore-the-pipeline}

Wählen Sie in diesem funktionsfähigen Prism-Beispiel eine Phase aus. Die Bereiche für Parsing, Link-Auflösung, Verifizierung, Projektion und Veröffentlichung zeigen Ergebnisse, die über die installierten Lumen-APIs für einen kleinen fiktiven Korpus erfasst wurden. Die Phase **Activate** enthält ein echtes React-State-Update. Die Phasenauswahl selbst erstellt keine Website neu und startet keinen Dienst.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="de" />

Die Phase **Verify** vergleicht einen akzeptierten Link mit einem fehlenden Ziel; **Project** zeigt, warum sich das Entfernen eingeschränkter Inhalte vor der Veröffentlichung vom Ausblenden im Browser unterscheidet. In **Render** können Sie HTML, Markdown, Sucheinträge und den Agent-Index inspizieren. Der Quellcode-Bereich zeigt die hier verwendete Beispielkomponente.

## Ein Dokument verfolgen {#follow-a-document}

| Phase | Eingabe | Ausgabe | Läuft in |
| --- | --- | --- | --- |
| Parse | Markdown/PDX und Frontmatter | `LumenDocumentAst`, Positionen und Diagnosen | Build-Prozess; Parsing-APIs sind auch eigenständig nutzbar |
| Assemble | Geparste Dokumente und Routen-Konfiguration | `CorpusGraph` mit IDs, Routen, Ankern und deklarierten Beziehungen | Build-Prozess |
| Verify | Graph, Dokumentbäume und ausgewählte Gates | Benannte Ergebnisse mit Fehlern oder Warnungen | CLI oder Ihrer eigenen Integration |
| Project | Korpus plus Zielgruppenrollen | Erlaubte Dokumente und Abschnitte mit abgeleiteten Metadaten | Vor öffentlicher Darstellung, Indexierung und Exporten |
| Publish | Projizierte Dokumente, vertrauenswürdiges Layout und Island-Registry | HTML, gebündelte Assets, Pagefind-Dateien, Markdown-Spiegelungen und Agent-Exporte | Build-Prozess |
| Activate | Veröffentlichtes HTML, Island-Deskriptoren und Client-Registry | Interaktive Komponenten unter `LumenShell` | Browser der Lesenden |

Die Phasen beschreiben Verantwortlichkeiten, kein Versprechen, dass jeder Befehl jedes Gate ausführt. Die [Prüfungstabelle](#what-checks-prove) erläutert diesen Unterschied. Die Browser-Aktivierung parst weder den gesamten Quellkorpus erneut noch startet sie einen Titan-Dienst.

## Ein Dokument sind Daten; eine Komponente ist vertrauenswürdiger Code {#a-document-is-data-a-component-is-trusted-code}

Der öffentliche Einstiegspunkt `@omnitron-dev/lumen-ast` exportiert `parseDocument`, `parseDocumentSync`, typisierte Knoten und Transformationen. Der Parser akzeptiert Markdown, unterstützte Direktiven und literale PDX-Widgets. Er führt keine MDX-Importe, beliebigen JavaScript-Ausdrücke oder Event-Handler-Ausdrücke aus Dokumenttext aus.

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

Ein Widget benennt eine Komponente in der vertrauenswürdigen Registry der Website und übergibt serialisierbare Daten. Der Build benötigt diese Komponente, um eine brauchbare erste Vorschau zu erzeugen; der Browser benötigt die entsprechende Registrierung, um das Verhalten anzubinden. Eine fehlende Registrierung ist ein Integrationsfehler und keine neue, aus ihrem Namen abgeleitete Komponente.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` ist der Wrapper dieser Website für `ComponentExample` von Prism; es ist kein integriertes Lumen-Tag, das in jedem Projekt verfügbar ist. Sein Quellcode und seine Vorschau stammen aus demselben Beispielmodul. Details zur Registrierung und Quellcode-Anzeige finden Sie unter [Dokumente verfassen](./authoring.md).

## Der Graph verbindet Dokumente {#the-graph-connects-documents}

`CorpusGraph` speichert Dokument-IDs, Quellpfade, Ausgaberouten, Überschriftenanker, mathematische Objekte und Beziehungen. Links können über den Graph aufgelöst werden, statt sich allein auf Dateinamen zu verlassen. Explizite Abhängigkeitskanten nehmen an der Abhängigkeitsreihenfolge teil; gewöhnliche Navigationslinks dürfen Zyklen bilden.

`lumen types --outDir generated` veröffentlicht Unions öffentlicher Dokument-IDs, Routen und mathematischer Objekt-IDs. Anwendungen können diese Deklarationen dort verwenden, wo sie eine Identifier-Prüfung zur Compile-Zeit benötigen. Dies typisiert nicht automatisch jeden Markdown-Link oder jeden beliebigen String im Anwendungscode.

## Was Prüfungen belegen {#what-checks-prove}

| Prüfung | Implementierter Nachweis | Grenze |
| --- | --- | --- |
| Parsing und Routen-Zusammenstellung | Syntax-Diagnosen; doppelte IDs/Routen und ungültige Routen werden abgelehnt | Ein gültiges Dokument kann dennoch eine falsche Aussage enthalten |
| `linksGate` und `anchorsGate` | Interne Ziele und Fragmente werden im Korpus aufgelöst | Externe URLs und das HTTP-Verhalten im Deployment erfordern separate Prüfungen |
| `codeDefaultsGate` | Ausgewählte dokumentierte Standardwerte werden mit unterstützten TypeScript-Deklarationen verglichen, einschließlich explizit referenzierter Quelldateien | Es kann nicht jeden Runtime-Standardwert oder Konfigurationszweig ableiten |
| `undocumentedExportsGate` | Deklarierte Symbole und ausgewählte Quell-Exporte werden mit Dokumentationsnachweisen abgeglichen | Eine Erwähnung eines Symbols belegt noch keine Verhaltensabdeckung |
| `codeExamplesGate` | Leere Codeblöcke auf oberster Ebene werden abgelehnt | Es kompiliert und führt keine Beispiele aus |
| `mathKernelGate` | Integrität mathematischer Abhängigkeiten und Referenzen, Zyklusprüfungen und Diagnosen veralteter Übersetzungen | Es ist kein Beweisassistent und kein Theorem-Verifizierer |
| Ein `typescript twoslash`-Codeblock | TypeScript-Language-Service-Analyse dieses Codeblocks mit gebündelten Standardbibliotheken | Es führt das Beispiel nicht aus und löst nicht die Workspace-Abhängigkeiten dieser Website auf |

`lumen check` führt den integrierten Gate-Satz und konfigurierte benutzerdefinierte Gates aus; `--gates` wählt eine Teilmenge aus. `lumen build` führt Parse-/Routen-Prüfungen, konfigurierte Link-/Anker-Prüfungen und benutzerdefinierte Gates aus. Es führt nicht implizit die gesamte `check`-Suite aus. Konfigurieren Sie defekte Links und Anker als `throw`, wenn die Veröffentlichung bei diesen Fehlern stoppen muss.

Dieses Repository fügt Quellcode-, Import-, Routen- und Browser-Prüfungen hinzu, um seine eigenen Zusicherungen abzudecken. Diese Skripte sind Teil der Website-Integration und keine Fähigkeiten, die ein neues Lumen-Projekt automatisch erbt. Ein Fehlschlag sollte seinen Nachweis benennen: Parse-Fehler, nicht aufgelöster Anker, ungültiger Import, nicht barrierefreies Steuerelement oder ungenauer Text.

## Eine öffentliche Projektion, mehrere Ausgaben {#one-public-projection-several-outputs}

Die Standardzielgruppe ist anonym. `projectDocumentAst`, `projectCorpusDocument` und `projectCorpus` wenden Zugriffsregeln an, bevor öffentliche Ausgaben abgeleitet werden. Der projizierte Baum liefert den Inhalt für HTML, Suchtext, Markdown-Spiegelungen und Agent-Exporte. Öffentliche Navigations- und Layoutdaten müssen denselben projizierten Korpus verwenden.

Ein statisches Artefakt verfügt über keine Identitätsprüfung zur Anfragezeit. Jeder, der einen privilegierten Build erhält, kann dessen Dateien lesen, einschließlich Such-Shards und Markdown-Exporte. Halten Sie öffentliche und privilegierte Artefakte in getrennten Veröffentlichungsgrenzen und prüfen Sie alle Ausgabeformate. Das Ausblenden eines Navigationselements ist keine Zugriffsrichtlinie.

Pagefind erstellt während des Builds einen lokalen Index. Der Browser ruft seine veröffentlichten Module und Shards vom Host der Website ab; gewöhnliche Suchanfragen erfordern weder ein Such-SaaS noch einen Titan-Endpunkt. Ihre Hosting-Logs, benutzerdefinierten Islands, Analytics und zusätzlichen Suchanbieter bleiben separate Datenschutzentscheidungen. Ab Lumen 0.4.13 indiziert Pagefind jedes Dokument unter seiner kanonischen Locale, wobei der konfigurierte Standardwert nur für Dokumente ohne eigene Locale verwendet wird. Validieren Sie die ausgegebenen Sprachindizes, wenn Sie eine mehrsprachige Website veröffentlichen.

Für ein Handbuch, das unter `/manual/` gehostet wird, verweisen Sie mit einem benutzerdefinierten `LumenSearchDialog` auf `/manual/pagefind/pagefind.js`. Lumen 0.4.13 speichert Routen relativ zum Index und überlässt es Pagefind, das Deployment-Präfix aufzulösen. Seine öffentlichen `buildSearchIndex`-Einträge enthalten den vollständigen Website-Pfad und berücksichtigen `trailingSlash`.

## Statisches HTML und selektive React-Aktivierung {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` exportiert `LumenShell`, Island-Runtime-Primitive, Navigations- und Suchkomponenten. Islands teilen sich den React-Provider-Kontext der Shell. Ihr Trigger `load`, `idle`, `visible` oder `interaction` steuert den Zeitpunkt der Aktivierung. Die Runtime bewahrt die Server-Vorschau, bis ihr Ersatz committet wird; das Quell-HTML bleibt verfügbar, während verzögerter Code geladen wird.

Dieses Handbuch stellt einen websiteweiten Client für seinen Header, seine Suche und seine Beispiele bereit. Bei Projekten, die das Standard-Layout und den Standard-Client verwenden, lädt Lumen 0.4.13 den Client auf Seiten mit Dokument-Tabs, Diagrammen oder Widgets. Ein Handbuch, dessen einziges Steuerelement eine `:::tabs`-Gruppe ist, erhält Tastaturnavigation, und reine Markdown-Seiten im selben Build benötigen kein Client-Skript. Alle Panels bleiben vor der Aktivierung lesbar.

Ein Island ist keine Sicherheits-Sandbox. Sein vertrauenswürdiger Komponentencode verfügt über die regulären Fähigkeiten Ihrer Client-Anwendung. Der isolierte QuickJS-Playground ist ein separater Ausführungsmechanismus mit einer anderen Grenze. Verwenden Sie das verzögerte Laden eines Islands nicht als Zugriffsbeschränkung.

Mermaid ist ebenfalls eine eigenständige Browser-Arbeitslast: Seine eigentliche Engine wandelt Diagramm-Quellcode nach der Aktivierung in SVG um. Ohne JavaScript behalten Lesende den Quellcode-Fallback. Syntax-Highlighting, explizit angeforderte Twoslash-Analyse und KaTeX-HTML-Textsatz können während des Builds stattfinden. Diese Operationen haben unterschiedliche Kosten und sollten nicht zu der Behauptung zusammengefasst werden, dass jedes Feature statisch sei.

### Einen großen Korpus rendern {#rendering-a-large-corpus}

Ab Lumen 0.4.13 verarbeitet der Renderer standardmäßig vier Dokumente gleichzeitig. Setzen Sie
`renderConcurrency` in `lumen.config.ts`, um eine andere positive ganze
Zahl zu wählen. Die 30-Sekunden-Frist einer Seite beginnt, wenn ihr Rendering startet. Schlägt eine Seite
fehl, bricht Lumen die aktiven Renderings ab und behält die vorherige veröffentlichte
Generation bei. Routen und Manifest-Einträge folgen der Korpus-Reihenfolge, auch wenn eine spätere
Seite zuerst fertig wird. In 0.4.15 gibt der Renderer zwischen den Seiten die Kontrolle frei, sodass pausierte React-Vorschauen während eines parallelen Builds fertig geladen werden können.
[Statischer Renderer](https://github.com/omnitron-dev/omni/blob/v0.4.15/packages/lumen/src/ssg/ssg-engine.ts)

## Formate und Runtime-Einstiegspunkte {#formats-and-runtime-entry-points}

| Bedarf | Öffentlicher Einstiegspunkt oder Befehl | Integrationsgrenze |
| --- | --- | --- |
| Dokument parsen oder transformieren | `@omnitron-dev/lumen-ast` | Typisierter Baum und Ausgabetransformationen |
| Browser-Highlighting oder -Diagramme | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Spezifisches Browser-Feature laden; breiten serverorientierten Import vermeiden |
| Statisches Projekt | `@omnitron-dev/lumen`, `lumen check/build/serve` | Build-Konfiguration, Korpus, Layout und Deployment |
| Geteilte UI und Islands | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Komponenten und Client-Verhalten explizit registrieren |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Nur-Node-Offline-Typst-Worker; ausgewählte Papierabschnitte und Schriftarten |
| Lokaler Agent-Zugriff | `lumen mcp --stdio` | Anonyme lokale Korpus-Projektion; Nur-Node-MCP-Vertrag |
| Authentifizierte Live-Dokumente | `@omnitron-dev/titan-lumen` | Host-Anwendung, zugelassene Netron-Identität, Persistenz und Richtlinien |

Der PDF-Export verwendet einen echten Typst-Compiler mit gebündelten Schriftarten und einer In-Memory-Quelle. Er führt kein Nachschlagen in einer Package-Registry oder in Host-Schriftarten durch. Nicht unterstützte Mathematik oder fehlende Glyphen schlagen fehl; Diagramme behalten in dieser Ausgabe ihren Quellcode. Es handelt sich um einen Dokumentexport, nicht um einen Screenshot des React-Layouts der Website.

Titan-Lumen stellt `LumenService`, seine Modul-Factory, Zugriffsfilterung, revisionsbewusste Live-Bearbeitung und `LumenMcpAdapter` bereit. Rollen stammen aus dem zugelassenen Netron-Aufruf. Der HTTP-MCP-Adapter delegiert über den bestehenden Netron-Handler des Hosts; er richtet keinen weiteren Authentifizierungs-Stack oder Listener ein. Die lokale Dateisuche unterscheidet sich von der statischen Pagefind-Suche. Eine optional konfigurierte Wissensbasis fügt eine weitere Retrieval-Abhängigkeit hinzu. Die aktuelle Serversuche akzeptiert eine `locale`-Option, wendet sie aber auf keine der beiden Quellen an; verwenden Sie diese Option nicht als erzwungenen Sprachfilter. Die Korrektur erfordert einen gemeinsamen Filtervertrag, der vor Ergebnislimits greift, einschließlich des Abrufs aus der Wissensbasis.

## Den Walkthrough reproduzieren {#reproduce-the-walkthrough}

In diesem Website-Repository erstellt der Xec-Task in `.xec/tasks/lumen-example.js` einen temporären Korpus aus zwei Dokumenten mithilfe öffentlicher Paket-Exporte. Er führt den echten Parser, den Graphen, die Link-/Anker-Gates, die Zielgruppen-Projektion, die Serialisierer sowie den Pagefind-Builder aus und erfasst deren Ergebnisse anschließend in `src/data/lumen-pipeline.json`.

Aus dem Root-Verzeichnis des Website-Repositories nach der eingefrorenen Abhängigkeitsinstallation:

```bash
pnpm exec xec run check-lumen-example
```

Die Prüfung vergleicht das erfasste Ergebnis mit dem installierten SDK, einschließlich eines absichtlich fehlerhaften Links und des Auslassens der Team-Notiz des Beispiels in den öffentlichen Ausgaben. Der reguläre Befehl `pnpm build` umfasst diese Prüfung. Verwenden Sie `pnpm exec xec run update-lumen-example`, um die Fixture zur Überprüfung neu zu generieren. Dies ist eine Demonstrationsprüfung für die Website und kein zusätzlicher integrierter Lumen-Befehl. Die vollständige statische Website erfordert weiterhin einen eigenen Build sowie eine Überprüfung im Browser.

## Implementierung prüfen {#review-the-implementation}

Die wesentlichen Quellcode-Grenzen liegen in `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` und `packages/titan-lumen/src`. Paket-Manifeste definieren, welche Einstiegspunkte öffentlich sind. Lesen Sie die Implementierung und die Tests für das Verhalten, auf das Sie sich verlassen; exportierte Typnamen und historische Audit-Berichte begründen dieses Verhalten für sich genommen nicht.

## Siehe auch {#see-also}

- [Anwendungsfälle und Deployment-Verantwortlichkeiten](./use-cases.md)
- [Technischer Vergleich](./comparison.md)
- [Funktionierendes Showcase](./showcase.md)
- [Autoren- und Export-Befehle](./authoring.md)
- [Implementierung dieser Website](./this-site.md)
