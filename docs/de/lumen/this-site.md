---
id: "de/lumen/this-site"
slug: "/de/docs/lumen/this-site"
title: "So wird dieses Handbuch erstellt"
description: "Erfahren Sie, wie omnitron.dev seine Seiten, die lokale Suche und die Markdown-Exporte erstellt, überprüft und veröffentlicht."
locale: "de"
canonicalId: "lumen/this-site"
canonicalSha256: "4d5ab4940a12fe19"
---

# So wird dieses Handbuch erstellt {#how-this-manual-is-built}

Dieses Repository nutzt das reguläre CLI von Lumen. Sein Layout verwendet Lumen-Navigationskomponenten sowie die gemeinsame Prism-Identität der Omnitron Console.

## Der Build-Pfad {#the-build-path}

1. Der native Xec-Task `build` führt Lumen aus und überprüft anschließend die erzeugten Routen. `lumen.config.ts` deklariert die Dokument- und Seitenverzeichnisse, das SSR-Layout, die gemeinsame Island-Registry sowie den Client-Einstiegspunkt.
2. Lumen parst den Korpus, löst öffentliche Routen auf und prüft interne Links sowie Anker.
3. Die Projektion für die öffentliche Zielgruppe liefert HTML-, Such- und Markdown-Exporte.
4. Registrierte React-Beispiele werden während des Builds mit dem Seitenkontext gerendert, einschließlich Lazy-Modulen. Vite bündelt den deklarierten Client-Einstiegspunkt; `LumenShell` hält die statische Vorschau sichtbar, bis ihre interaktive Ersetzung übernommen wird.
5. Die abgeschlossene Generation ersetzt die vorherige Ausgabe, nachdem ihr vollständiges Inventar geschrieben wurde. Schlägt eine Inhaltsprüfung fehl, bleibt die vorherige Generation erhalten.

Zum Lesen oder Durchsuchen dieses statischen Handbuchs ist kein Anwendungs-RPC erforderlich.

Befehle für Build, Prüfung, Vorschau, Entwicklung und Korpus-Export laden denselben ausführbaren Projektgraphen, einschließlich `import.meta.glob` und Rohquellcode-Importen. Programmatische Integrationen verwenden `withLumenProject(root, async ({ config, build }) => { ... })` und schließen ihre Arbeit ab, bevor dieser Callback zurückkehrt.

Vite kompiliert die vertrauenswürdige Konfiguration, das Layout und den Renderer gemeinsam. Lokale Komponenten und importierte Pakete teilen sich die React-Peer-Abhängigkeiten des Projekts. Lumen hält kompilierte Server-Module während Builds und beim Start der Vorschau im Arbeitsspeicher, einschließlich Lazy-Importen. Dies spart einen Schreibvorgang pro JavaScript-Chunk. Veröffentlichte Dateien, das Inventar und der Vorschau-Snapshot benötigen dennoch Speicherplatz auf dem Datenträger.

Browser-Ressourcen gelangen über `clientEntry`, `stylesheets` oder `publicDir` in den Build. CSS, das vom Server-Layout oder registrierten Beispielen importiert wird – einschließlich seiner relativen Schriftarten und Bilder –, geht in dieselbe verifizierte Ausgabegeneration ein. Der Compiler bewahrt Grenzen für Lazy-Module, sodass eine verzögert geladene Browser-Komponente beim Erstellen einer unabhängigen statischen Vorschau nicht ausgewertet wird. Serverseitige JavaScript-Importe von Ressourcen-URLs erfordern Inline-Assets oder explizite öffentliche URLs; miteinander in Konflikt stehende ausgegebene Dateien lassen den Build fehlschlagen.

### Die vom Browser verwendete Schriftart vorladen {#client-asset-url}

Angenommen, ein Client-Stylesheet verweist auf `./book.woff2` und diese Datei liegt neben Ihrem Layout-Modul. Der Client-Build benennt sie möglicherweise mit einem Content-Hash um. Fragen Sie im Server-Layout `clientAssetUrl` nach der ausgegebenen URL, damit das Preload und das Stylesheet dieselbe Datei anfordern.

```tsx
import type { LumenPageLayoutProps } from '@omnitron-dev/lumen';

export function Layout({ children, clientAssetUrl }: LumenPageLayoutProps) {
  const source = new URL(import.meta.resolve('./book.woff2'));
  const href = clientAssetUrl?.(source);
  return <>
    {href && <link rel="preload" as="font" type="font/woff2"
      crossOrigin="anonymous" href={href} />}
    <main>{children}</main>
  </>;
}
```

Dieses Nachschlagen erzeugt keine neuen Dateien. Die URL enthält bereits das Deployment-Präfix. Lassen Sie das Preload weg, wenn die Binärdatei inline eingebettet wurde, die Quelle auf mehrere Ausgaben abgebildet wird, die Datei fehlt oder der Client über keine Build-Metadaten verfügt. Filtern Sie im Netzwerk-Tab des Browsers nach `woff2` und prüfen Sie, ob sich Preload und CSS bei einem ersten Besuch ohne Cache eine Anfrage teilen.

Bei identischen Server- und Client-Stylesheets im selben Asset-Verzeichnis kann Lumen eine einzige URL an beiden Positionen wiederverwenden. Durch Beibehalten beider Links bleibt die Kaskade erhalten. Unterschiedliche Verzeichnisse können relative URLs unterschiedlich auflösen, sodass diese Ressourcen getrennt bleiben.

Lumen erfasst beim Rendern einer Seite außerdem den [Theme-Initializer](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr) und die [Seitenleisten-Positionierung](../frontend/prism/components.md#sidebar-position) von Prism. Keines von beiden benötigt ein zweites Website-Skript.

### Eine vollständige Generation ersetzen {#replace-generation}

Die Veröffentlichung speichert vor dem Verschieben der vorherigen Ausgabe ein kleines Wiederherstellungsjournal. Nach einer Unterbrechung überprüft der nächste Build- oder Serve-Vorgang Eigentümerschaft und Datei-Hashes, bevor die vollständige neue Generation beibehalten oder die vollständige vorherige wiederhergestellt wird. `lumen serve` hält einen verifizierten Snapshot bis zum Beenden bereit; starten Sie es neu, um einen späteren Build in der Vorschau anzuzeigen. Richten Sie während eines erneuten Builds keinen anderen Entwicklungsserver auf die veränderliche Ausgabe. Es handelt sich um einen wiederherstellbaren Verzeichnisaustausch auf einem lokalen macOS- oder Linux-Dateisystem mit einer kurzen Umbenennungslücke; eine Veröffentlichung unter Windows wird nicht unterstützt.

## Was interaktiv ist {#what-is-interactive}

- Die Kopfzeile öffnet den lokalen Suchdialog von Lumen.
- Gewöhnliche Prism-Beispiele enthalten ihre initiale Vorschau und ihren Quellcode im statischen HTML. Ihre Steuerelemente werden aktiviert, sobald die Handler bereit sind. Sofortige Beispiele lassen das asynchrone Laden bis zur äußeren Grenze von Lumen vordringen, welche die vollständige statische Vorschau beibehält; sie ersetzen diese nicht durch einen Ladeplatzhalter. Beispiele, die reine Browser-Bibliotheken erfordern, bieten explizit **Beispiel laden** an, statt während des Builds stillschweigend fehlzuschlagen.
- Der [Lumen-Architektur-Explorer](./architecture.md#explore-the-pipeline) zeigt reproduzierbare Compiler-/Korpus-Ausgaben sowie eine echte lokale React-Interaktion mithilfe derselben Prism-Beispiel-Registry.
- Der API-Index filtert die generierten öffentlichen Symbole nach Paket, Importpfad und Art.
- Der Leitfaden für Autoren führt bearbeitbares JavaScript in einem begrenzten QuickJS-Worker aus und rendert ein Mermaid-Diagramm mit der echten Browser-Engine.
- Typannotationen und mathematischer Formelsatz werden während des Builds generiert und bleiben auch ohne JavaScript lesbar.
- Das Design-Menü bietet „Hell“, „Dunkel“ und „System“. Es merkt sich den gewählten Modus; „System“ folgt Änderungen an den Betriebssystemeinstellungen. Gemeinsame Farb-Tokens werden angewendet, bevor der Client gemountet wird, und PrismProvider übernimmt Live-Aktualisierungen des Themes.
- Das Zeichen in der Kopfzeile entfaltet sich beim Überfahren mit der Maus oder bei Tastaturfokus und kehrt danach zurück. Wenn reduzierte Bewegung aktiviert ist, bleibt es unbewegt.
- Das API-Inventar wird nur abgerufen, wenn seine Island auf der Seite vorhanden ist.
- Der aktive Abschnitt folgt dem Dokument auf Desktop- und Mobilgeräten. Brotkrümel-Links (Breadcrumbs) verweisen auf veröffentlichte übergeordnete Seiten. Auf schmalen Bildschirmen öffnet **Auf dieser Seite** die Abschnittslinks und den Markdown-Export. Seiten ohne Abschnitte bieten **Seitenoptionen**.
- „Zurück“ und „Weiter“ folgen dem linken Menü in Lesereihenfolge. Überschreitet ein Link eine Kategoriegrenze, nennt die Richtungszeile die Zielkategorie.
- Navigation und Seiteninhalte bleiben gewöhnliche Links und statisches HTML. Steuerelemente für Theme und Suche werden aktiviert, sobald ihre Client-Handler bereit sind; Dokument und Navigation bleiben ohne JavaScript nutzbar.

Das API-Inventar wird aus öffentlichen Paket-Manifesten und TypeScript-Re-Exports generiert. Es prüft, ob jeder Einstiegspunkt über einen Leitfaden verfügt; es belegt jedoch nicht, dass jedes Verhalten ein vollständiges Beispiel besitzt.

## Eine Seite für Menschen und Werkzeuge {#a-page-for-people-and-tools}

Die interaktiven Tabs für das Leseformat und die direkten Links auf die Markdown-Spiegelung in diesem Abschnitt erfordern Lumen 0.4.8 oder höher.

Wählen Sie ein Format für den Leitfaden für Autoren. Alle drei Links sind Teil des statischen Dokuments. Verwenden Sie die Pfeiltasten, um zwischen den Tabs zu wechseln, oder Pos1 und Ende, um jeweils zum Anfang oder Ende zu springen.

:::tabs{label="Öffentliche Leseformate"}
:::tab{label="HTML" value="html"}
Verwenden Sie den [Leitfaden für Autoren](./authoring.md), um das Diagramm und den Playground auszuprobieren.
:::
:::tab{label="Markdown" value="markdown"}
Lesen Sie den [Leitfaden für Autoren als Markdown](/de/docs/lumen/authoring.md), um Text und Code wiederzuverwenden.
:::
:::tab{label="Agenten-Index" value="agents"}
Finden Sie öffentliche Dokumente im [Agenten-Index](https://omnitron.dev/llms.txt).
:::
:::

Das folgende Markdown erzeugt diese Gruppe. Fügen Sie mehreren Gruppen auf einer Seite einen gemeinsamen `syncKey` hinzu, wenn dieselbe Auswahl für den Leser beibehalten werden soll. Geben Sie übereinstimmenden Auswahlmöglichkeiten denselben `value`.

```markdown
:::tabs{label="Public reading formats"}
:::tab{label="HTML" value="html"}
Use the [authoring guide](./authoring.md) to try the diagram and playground.
:::
:::tab{label="Markdown" value="markdown"}
Read the [authoring guide as Markdown](/docs/lumen/authoring.md) to reuse its text and code.
:::
:::tab{label="Agent index" value="agents"}
Find public documents in the [agent index](https://omnitron.dev/llms.txt).
:::
:::
```

## Öffentliche Links erhalten {#preserving-public-links}

Die Migration erfasst das Routen- und Ankerinventar der zuvor erstellten Website in `migration/url-contract.json`. Die Validierung vergleicht die neue Ausgabe mit diesem Vertrag und prüft interne Links im ausgegebenen HTML, einschließlich Fragmentzielen. Inhaltsänderungen müssen extern nützliche Anker beibehalten oder eine explizite, geprüfte Weiterleitung bereitstellen.

### Pakete für Layout, Suche und Migration {#layout-search-and-migration-packages}

Diese Website setzt ihre Seitenhülle und lokale Suche aus `@omnitron-dev/lumen-ui` zusammen und wahrt die Docusaurus-Routenparität mit `@omnitron-dev/lumen-migrate`:

| Einstiegspunkt | Zentrale Exporte |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages`, `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` & `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `formatParityReport` |

## Wie die interaktiven Leitfäden funktionieren {#interactive-guides}

Der [HTTP-Durchlauf](../getting-started/quickstart.md#inside-the-call) verwendet zwei aufgezeichnete Aufrufe aus dem veröffentlichten SDK. Beide richten sich an denselben lokalen Titan-Dienst. Lediglich die vom Client angeforderte Version ändert sich. Die Seite kann Anfrage, Antwort und passende Kennungen ohne Live-API darstellen.

Der [Stack-Befehls-Builder](../omnitron/cli.md#inspect-one-stack) formatiert Namen und schreibgeschützte Optionen direkt im Browser. Lumen rendert ein Beispiel auf dem Server und aktiviert die Steuerelemente, sobald Sie diese erreichen. Das Layout verwendet die gemeinsame Prism-Farbpalette, Überschriftennavigation und Kopier-Steuerelemente. Gemeinsame SSR-Styles erhalten einmal pro Build einen Fingerprint. Gewöhnliche Code-Listings verzichten auf zusätzliche Zeilen-Wrapper, während annotierte Beispiele diese beibehalten.

## Quellcode und Verteilung {#source-and-distribution}

Website und Framework befinden sich in getrennten Repositories. Leser können das HTML, Markdown und den Agenten-Index ohne Konto nutzen. Der Pages-Build lädt Pakete anonym aus der [Omnitron-Registry](../getting-started/package-registry.md) herunter. Er überprüft die Paketmanager-Archive anhand ihrer Lockfiles und prüft die festgeschriebenen Paketversionen mit OSV. Nur die akzeptierte statische Ausgabe wird auf Pages veröffentlicht.

CI installiert die veröffentlichten Lumen- und Prism-Versionen aus dem Lockfile der Website und überprüft anschließend die Dokumentation gegen genau den Omni-Commit, der in `src/data/api-index.json` vermerkt ist. Dieser Commit darf neuere Plattform-APIs enthalten, muss jedoch bereits auf GitHub verfügbar sein, bevor die Website gepusht wird. Der API-Index verwendet dieselbe Revision für Deklarations-Links. Eine erfolgreiche lokale Quellcode-Prüfung belegt nicht, dass CI den Stand abrufen kann.

Verwenden Sie für einen Entwicklungs-Checkout den regulären Omnitron-SDK-Workflow und für die Verteilung veröffentlichte Paketversionen. Ein unveröffentlichter SDK-Kandidat muss explizit qualifiziert werden; ein lokaler Abhängigkeits-Link ist kein Nachweis für eine reproduzierbare Registry-Installation. Live-Beispiele müssen mit dem festgeschriebenen Renderer funktionieren.

Informationen zum Projektablauf finden Sie unter [Mitwirken](../community/contributing.md) und zu unterstützten Versionen unter [Kompatibilität](../reference/compatibility.md).


## Siehe auch {#see-also}

- [Lumen-Architektur](./architecture.md)
- [Funktionsfähiges Showcase](./showcase.md)
- [Technischer Vergleich](./comparison.md)
- [Dokumente verfassen](./authoring.md)
