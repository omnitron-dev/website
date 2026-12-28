---
id: "de/lumen/this-site"
slug: "/de/docs/lumen/this-site"
title: "So wird dieses Handbuch erstellt"
description: "Erfahren Sie, wie omnitron.dev seine Seiten, die lokale Suche und Markdown-Exporte erstellt, überprüft und veröffentlicht."
locale: "de"
canonicalId: "lumen/this-site"
canonicalSha256: "bd5c28a7a50e36d9"
---

# So wird dieses Handbuch erstellt {#how-this-manual-is-built}

Dieses Repository nutzt das reguläre CLI von Lumen. Sein Layout verwendet Lumen-Navigationskomponenten und die gemeinsame Prism-Identität der Omnitron Console.

## Der Build-Pfad {#the-build-path}

1. Der native Xec-Task `build` führt Lumen aus und überprüft anschließend die erzeugten Routen. `lumen.config.ts` deklariert die Dokument- und Seitenverzeichnisse, das SSR-Layout, die gemeinsame Island-Registry und den Client-Einstiegspunkt.
2. Lumen parst den Korpus, löst öffentliche Routen auf und prüft interne Links sowie Anker.
3. Die Projektion für die öffentliche Zielgruppe liefert HTML-, Such- und Markdown-Exporte.
4. Registrierte React-Beispiele werden während des Builds im Seitenkontext gerendert, einschließlich Lazy-Modulen. Vite bündelt den deklarierten Client-Einstiegspunkt; `LumenShell` hält die statische Vorschau sichtbar, bis der interaktive Ersatz übernommen wird.
5. Die fertiggestellte Generation ersetzt die vorherige Ausgabe, nachdem ihr vollständiges Inventar geschrieben wurde. Schlägt eine Inhaltsprüfung fehl, bleibt die vorherige Generation erhalten.

Zum Lesen oder Durchsuchen dieses statischen Handbuchs ist kein Anwendungs-RPC erforderlich.

Build-, Prüf-, Vorschau-, Entwicklungs- und Korpus-Export-Befehle laden denselben ausführbaren Projektgraphen, einschließlich `import.meta.glob` und Raw-Source-Importen. Programmatische Integrationen verwenden `withLumenProject(root, async ({ config, build }) => { ... })` und schließen ihre Arbeit ab, bevor dieser Callback zurückkehrt.

Vite kompiliert die vertrauenswürdige Konfiguration, das Layout und den Renderer gemeinsam. Lokale Komponenten und importierte Pakete teilen sich die React-Peer-Abhängigkeiten des Projekts. Lumen hält kompilierte Server-Module während Builds und beim Start der Vorschau im Arbeitsspeicher, einschließlich Lazy-Importen. Das spart einen Schreibvorgang pro JavaScript-Chunk. Veröffentlichte Dateien, das Inventar und der Vorschau-Snapshot benötigen weiterhin Speicherplatz auf dem Datenträger.

Browser-Ressourcen gelangen über `clientEntry`, `stylesheets` oder `publicDir` in das System. CSS, das vom Server-Layout oder registrierten Beispielen importiert wird – einschließlich der zugehörigen relativen Schriftarten und Bilder –, gelangt in dieselbe verifizierte Ausgabegeneration. Der Compiler bewahrt Lazy-Modulgrenzen, sodass eine verzögert geladene Browser-Komponente nicht ausgewertet wird, während eine unabhängige statische Vorschau erstellt wird. Serverseitige JavaScript-Importe von Ressourcen-URLs erfordern Inline-Assets oder explizite öffentliche URLs; kollidierende ausgegebene Dateien lassen den Build fehlschlagen.

### Die vom Browser verwendete Schriftart vorab laden {#client-asset-url}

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

Dieses Nachschlagen gibt keine neuen Dateien aus. Die URL enthält bereits das Deployment-Präfix. Lassen Sie das Preload weg, wenn die Binärdatei als Inline-Asset eingebettet wurde, die Quelle auf mehrere Ausgaben abbildet, die Datei fehlt oder der Client über keine Build-Metadaten verfügt. Filtern Sie im Netzwerk-Tab des Browsers nach `woff2` und prüfen Sie, ob sich das Preload und das CSS bei einem ersten Besuch (Cold Visit) eine Anfrage teilen.

Bei identischen Server- und Client-Stylesheets im selben Asset-Verzeichnis kann Lumen eine einzige URL an beiden Positionen wiederverwenden. Das Beibehalten beider Links wahrt die CSS-Kaskade. Unterschiedliche Verzeichnisse können relative URLs unterschiedlich auflösen, daher bleiben diese Ressourcen getrennt.

Lumen erfasst beim Rendern einer Seite außerdem den [Theme-Initializer](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr) und die [Seitenleisten-Positionierung](../frontend/prism/components.md#sidebar-position) von Prism. Keines von beiden benötigt ein zweites Website-Skript.

### Eine vollständige Generation ersetzen {#replace-generation}

Die Veröffentlichung speichert ein kleines Wiederherstellungsjournal, bevor die vorherige Ausgabe verschoben wird. Nach einer Unterbrechung prüft der nächste Build oder Serve-Aufruf Eigentümerschaft und Datei-Hashes, bevor entweder die vollständige neue Generation beibehalten oder die vollständige vorherige wiederhergestellt wird. `lumen serve` hält einen verifizierten Snapshot bis zum Beenden vor; starten Sie den Prozess neu, um eine Vorschau eines späteren Builds anzuzeigen. Richten Sie während des Neuaufbaus keinen anderen Entwicklungsserver auf das veränderliche Ausgabeverzeichnis. Dies ist ein wiederherstellbarer Verzeichnisaustausch auf einem lokalen macOS- oder Linux-Dateisystem mit einer kurzen Umbenennungslücke; eine Veröffentlichung unter Windows wird nicht unterstützt.

## Was interaktiv ist {#what-is-interactive}

- Die Kopfzeile öffnet den lokalen Suchdialog von Lumen.
- Reguläre Prism-Beispiele enthalten ihre initiale Vorschau und ihren Quellcode im statischen HTML. Ihre Steuerelemente werden aktiviert, sobald die Handler bereit sind. Unmittelbare Beispiele lassen das asynchrone Laden bis zur äußeren Grenze von Lumen vordringen, die die vollständige statische Vorschau beibehält; sie ersetzen diese nicht durch einen Lade-Platzhalter. Beispiele, die reine Browser-Bibliotheken erfordern, bieten explizit **Beispiel laden** an, anstatt während des Builds stillschweigend fehlzuschlagen.
- Der [Lumen-Architektur-Explorer](./architecture.md#explore-the-pipeline) zeigt reproduzierbare Compiler-/Korpus-Ausgaben sowie eine echte lokale React-Interaktion unter Verwendung derselben Prism-Beispiel-Registry.
- Der API-Index filtert die generierten öffentlichen Symbole nach Paket, Importpfad und Art.
- Der Autorenleitfaden führt editierbares JavaScript in einem begrenzten QuickJS-Worker aus und rendert ein Mermaid-Diagramm mit der echten Browser-Engine.
- Typannotationen und mathematischer Formelsatz werden während des Builds generiert und bleiben ohne JavaScript lesbar.
- Das Theme-Menü bietet Hell, Dunkel und System. Es merkt sich den ausgewählten Modus; System folgt Änderungen an den Betriebssystemeinstellungen. Gemeinsame Farb-Tokens greifen noch vor dem Mounten des Clients, und PrismProvider steuert Live-Theme-Aktualisierungen.
- Das Signet in der Kopfzeile entfaltet sich beim Überfahren mit der Maus oder bei Tastaturfokus und kehrt anschließend in seine Ausgangsform zurück. Bei aktivierter Einstellung für reduzierte Bewegung bleibt es unbewegt.
- Das API-Inventar wird nur abgerufen, wenn sein Island auf der Seite vorhanden ist.
- Der aktive Abschnitt folgt dem Dokument auf Desktop- und Mobilgeräten. Brotkrumen-Navigation (Breadcrumbs) verlinkt auf veröffentlichte übergeordnete Seiten. Auf schmalen Bildschirmen öffnet **Auf dieser Seite** die Abschnittslinks und den Markdown-Export. Seiten ohne Abschnitte bieten **Seitenoptionen**.
- „Zurück“ und „Weiter“ folgen dem linken Menü in Lesereihenfolge. Überschreitet ein Link eine Kategoriegrenze, nennt die Richtungszeile die Zielkategorie.
- Navigation und Seiteninhalte bleiben gewöhnliche Links und statisches HTML. Theme- und Such-Steuerelemente werden aktiviert, sobald ihre Client-Handler bereit sind; Dokument und Navigation bleiben auch ohne JavaScript nutzbar.

Das API-Inventar wird aus öffentlichen Paket-Manifesten und TypeScript-Re-Exports generiert. Es prüft, ob jeder Einstiegspunkt über einen Leitfaden verfügt; es beweist nicht, dass für jedes Verhalten ein vollständiges Beispiel existiert.

## Eine Seite für Menschen und Werkzeuge {#a-page-for-people-and-tools}

Die interaktiven Tabs für das Leseformat und direkte Markdown-Spiegel-Links in diesem Abschnitt erfordern Lumen 0.4.8 oder höher.

Wählen Sie ein Format für den Autorenleitfaden. Alle drei Links sind Teil des statischen Dokuments. Verwenden Sie die Pfeiltasten, um zwischen den Tabs zu wechseln, oder Pos1 und Ende, um direkt an den Anfang oder das Ende zu springen.

:::tabs{label="Öffentliche Leseformate"}
:::tab{label="HTML" value="html"}
Nutzen Sie den [Autorenleitfaden](./authoring.md), um das Diagramm und den Playground auszuprobieren.
:::
:::tab{label="Markdown" value="markdown"}
Lesen Sie den [Autorenleitfaden als Markdown](/de/docs/lumen/authoring.md), um Text und Code wiederzuverwenden.
:::
:::tab{label="Agenten-Index" value="agents"}
Finden Sie öffentliche Dokumente im [Agenten-Index](https://omnitron.dev/llms.txt).
:::
:::

Das folgende Markdown erzeugt diese Gruppe. Fügen Sie mehreren Gruppen auf derselben Seite einen gemeinsamen `syncKey` hinzu, wenn dieselbe Auswahl für die lesende Person beibehalten werden soll. Geben Sie übereinstimmenden Auswahlmöglichkeiten denselben `value`.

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

Die Migration zeichnet das Routen- und Ankerinventar der zuvor erstellten Website in `migration/url-contract.json` auf. Die Validierung vergleicht die neue Ausgabe mit diesem Vertrag und prüft interne Links im ausgegebenen HTML, einschließlich Fragment-Zielen. Inhaltsänderungen müssen extern nützliche Anker beibehalten oder eine explizite, geprüfte Weiterleitung bereitstellen.

### Pakete für Layout, Suche und Migration {#layout-search-and-migration-packages}

Diese Website setzt ihre Seitenschale und lokale Suche aus `@omnitron-dev/lumen-ui` zusammen und wahrt die Routen-Parität zu Docusaurus mit `@omnitron-dev/lumen-migrate`:

| Einstiegspunkt | Wichtige Exporte |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages`, `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` & `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `formatParityReport` |

Führen Sie `@omnitron-dev/lumen-migrate` über die Befehlszeile aus, um einen bestehenden Docusaurus-Korpus mit atomarem Staging zu konvertieren und die exakte Routen- und Anker-Parität zu überprüfen:

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

## So funktionieren die interaktiven Leitfäden {#interactive-guides}

Die [HTTP-Einführung](../getting-started/quickstart.md#inside-the-call) verwendet zwei aufgezeichnete Aufrufe aus dem veröffentlichten SDK. Beide gehen an denselben lokalen Titan-Service. Lediglich die vom Client angeforderte Version ändert sich. Die Seite kann Anfrage, Antwort und zugehörige Bezeichner ohne eine Live-API anzeigen.

Der [Stack-Befehlsgenerator](../omnitron/cli.md#inspect-one-stack) formatiert Namen und schreibgeschützte Optionen direkt im Browser. Lumen rendert ein Beispiel auf dem Server und aktiviert die Steuerelemente, sobald Sie diese erreichen. Das Layout nutzt die gemeinsame Prism-Farbpalette, die Überschriften-Navigation und die Kopier-Steuerelemente. Gemeinsame SSR-Styles erhalten einmal pro Build einen Fingerprint. Reguläre Code-Listings verzichten auf zusätzliche Zeilen-Wrapper, während annotierte Beispiele diese beibehalten.

## Quelle und Distribution {#source-and-distribution}

Die Website und das Framework befinden sich in getrennten Repositories. Leserinnen und Leser können HTML, Markdown und den Agenten-Index ohne Benutzerkonto nutzen. Der Pages-Build lädt Pakete anonym aus der [Omnitron-Registry](../getting-started/package-registry.md) herunter. Er überprüft die Archive des Paketmanagers anhand ihrer Lockfiles und prüft die fixierten Paketversionen mit OSV. Nur die akzeptierte statische Ausgabe wird auf Pages veröffentlicht.

Die CI installiert die veröffentlichten Versionen von Lumen und Prism aus dem Lockfile der Website und überprüft anschließend die Dokumentation gegen den exakten in `src/data/api-index.json` verzeichneten Omni-Commit. Dieser Commit kann neuere Plattform-APIs enthalten, muss aber bereits auf GitHub verfügbar sein, bevor die Website gepusht wird. Der API-Index verwendet dieselbe Revision für Deklarationslinks. Eine erfolgreiche lokale Quellprüfung belegt noch nicht, dass die CI diesen Stand abrufen kann.

Verwenden Sie den regulären Omnitron-SDK-Workflow für einen Entwicklungs-Checkout und veröffentlichte Paketversionen für die Distribution. Ein unveröffentlichter SDK-Kandidat muss explizit qualifiziert werden; eine lokale Abhängigkeitsverknüpfung ist kein Nachweis für eine reproduzierbare Registry-Installation. Live-Beispiele müssen mit dem fixierten Renderer funktionieren.

Informationen zum Projektablauf finden Sie unter [Mitwirken](../community/contributing.md) und zu den unterstützten Versionen unter [Kompatibilität](../reference/compatibility.md).


## Siehe auch {#see-also}

- [Lumen-Architektur](./architecture.md)
- [Praxis-Showcase](./showcase.md)
- [Technischer Vergleich](./comparison.md)
- [Inhalte verfassen](./authoring.md)
