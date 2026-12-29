---
id: "de/lumen/this-site"
slug: "/de/docs/lumen/this-site"
title: "Wie dieses Handbuch erstellt wird"
description: "Erfahren Sie, wie omnitron.dev seine Seiten, die lokale Suche und Markdown-Exporte erstellt, prüft und veröffentlicht."
locale: "de"
canonicalId: "lumen/this-site"
canonicalSha256: "49b182d3f56d0d06"
---

# Wie dieses Handbuch erstellt wird {#how-this-manual-is-built}

Dieses Repository nutzt die reguläre CLI von Lumen. Das Layout verwendet Navigationskomponenten von Lumen sowie die gemeinsame Prism-Identität, die auch von der Omnitron Console genutzt wird.

## Der Build-Pfad {#the-build-path}

1. Der native Xec-Task `build` führt Lumen aus und verifiziert anschließend die ausgegebenen Routen. `lumen.config.ts` deklariert Dokument- und Seitenverzeichnisse, das SSR-Layout, die gemeinsame Island-Registry sowie den Client-Einstiegspunkt.
2. Lumen parst den Korpus, löst öffentliche Routen auf und prüft interne Links und Anker.
3. Die Projektion für das öffentliche Publikum liefert HTML-, Such- und Markdown-Exporte.
4. Registrierte React-Beispiele werden während des Builds mit dem Seitenkontext gerendert, einschließlich Lazy-Modulen. Vite bündelt den deklarierten Client-Einstiegspunkt; `LumenShell` hält die statische Vorschau sichtbar, bis sein interaktiver Ersatz übernommen ist.
5. Die abgeschlossene Generation ersetzt die vorherige Ausgabe, nachdem das vollständige Inventar geschrieben wurde. Eine fehlgeschlagene Inhaltsprüfung behält die vorherige Generation bei.

Zum Lesen oder Durchsuchen dieses statischen Handbuchs ist kein Anwendungs-RPC erforderlich.

Build-, Check-, Preview-, Development- und Corpus-Export-Befehle laden denselben ausführbaren Projektgraphen, einschließlich `import.meta.glob` und Raw-Source-Imports. Programmatische Integrationen verwenden `withLumenProject(root, async ({ config, build }) => { ... })` und schließen ihre Arbeit ab, bevor dieser Callback zurückkehrt.

Vite kompiliert die vertrauenswürdige Konfiguration, das Layout und den Renderer gemeinsam. Lokale
Komponenten und importierte Pakete teilen sich die React-Peer-Dependencies des Projekts. Lumen hält
kompilierte Server-Module während Builds und beim Start der Vorschau im Arbeitsspeicher, einschließlich
Lazy-Imports. Dies spart einen Schreibvorgang pro JavaScript-Chunk. Veröffentlichte Dateien, das
Inventar und der Preview-Snapshot benötigen dennoch Speicherplatz auf der Festplatte.

Browser-Ressourcen gelangen über `clientEntry`, `stylesheets` oder `publicDir` in den Build. CSS, das vom Server-Layout oder von registrierten Beispielen importiert wird – einschließlich seiner relativen Schriftarten und Bilder –, fließt in dieselbe verifizierte Ausgabegeneration ein. Der Compiler bewahrt Lazy-Modulgrenzen, sodass eine verzögert geladene Browser-Komponente beim Erstellen einer unabhängigen statischen Vorschau nicht ausgewertet wird. Serverseitige JavaScript-Imports von Ressourcen-URLs erfordern Inline-Assets oder explizite öffentliche URLs; kollidierende ausgegebene Dateien lassen den Build fehlschlagen.

### Die vom Browser verwendete Schriftart vorab laden {#client-asset-url}

Angenommen, ein Client-Stylesheet verweist auf `./book.woff2` und diese Datei liegt
neben Ihrem Layout-Modul. Der Client-Build benennt sie möglicherweise mit einem Content-Hash
um. Fragen Sie im Server-Layout `clientAssetUrl` nach der ausgegebenen URL ab, damit
der Preload und das Stylesheet dieselbe Datei anfordern.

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

Dieses Nachschlagen gibt keine neuen Dateien aus. Die URL enthält bereits das
Deployment-Präfix. Lassen Sie den Preload weg, wenn die Binärdatei geinlined wurde,
die Quelle auf mehrere Ausgaben abgebildet wird, die Datei fehlt oder der Client keine Build-Metadaten hat.
Filtern Sie im Netzwerk-Panel des Browsers nach `woff2` und verifizieren Sie, dass sich
der Preload und das CSS bei einem kalten Besuch eine Anfrage teilen.

Bei identischen Server- und Client-Stylesheets im selben Asset-Verzeichnis
kann Lumen an beiden Positionen dieselbe URL wiederverwenden. Das Beibehalten beider Links wahrt
die Kaskade. Unterschiedliche Verzeichnisse können relative URLs unterschiedlich auflösen,
sodass diese Ressourcen getrennt bleiben.

Lumen erfasst außerdem den [Theme-Initializer](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr)
und die [Sidebar-Positionierung](../frontend/prism/components.md#sidebar-position) von Prism,
während eine Seite gerendert wird. Keines von beiden benötigt ein zweites Website-Skript.

### Eine vollständige Generation ersetzen {#replace-generation}

Die Veröffentlichung persistiert ein kleines Wiederherstellungsjournal, bevor die vorherige Ausgabe verschoben wird.
Nach einer Unterbrechung prüft der nächste Build oder Serve-Vorgang die Eigentümerschaft und Datei-Hashes,
bevor entweder die vollständige neue Generation beibehalten oder die vollständige vorherige
wiederhergestellt wird. `lumen serve` hält einen verifizierten Snapshot bis zum Herunterfahren vor; starten Sie den Dienst neu, um
einen späteren Build in der Vorschau anzuzeigen. Richten Sie während eines erneuten Builds keinen anderen Entwicklungsserver auf die veränderbare Ausgabe.
Hierbei handelt es sich um eine wiederherstellbare Verzeichnisersetzung auf einem lokalen macOS- oder
Linux-Dateisystem mit einer kurzen Umbenennungslücke; eine Veröffentlichung unter Windows wird nicht unterstützt.

## Was interaktiv ist {#what-is-interactive}

- Die Kopfzeile öffnet den lokalen Suchdialog von Lumen.
- Reguläre Prism-Beispiele enthalten ihre initiale Vorschau und ihren Quellcode im statischen HTML. Ihre Steuerelemente werden aktiviert, sobald die Handler bereit sind. Sofortige Beispiele lassen asynchrones Laden bis zur äußeren Grenze von Lumen vordringen, die die vollständige statische Vorschau beibehält; sie ersetzen diese nicht durch einen Lade-Platzhalter. Beispiele, die reine Browser-Bibliotheken erfordern, bieten explizit **Beispiel laden** an, anstatt während des Builds stillschweigend fehlzuschlagen.
- Der [Lumen-Architektur-Explorer](./architecture.md#explore-the-pipeline) zeigt reproduzierbare Compiler-/Korpus-Ausgaben und eine echte lokale React-Interaktion unter Verwendung derselben Prism-Beispiel-Registry.
- Der API-Index filtert die generierten öffentlichen Symbole nach Paket, Importpfad und Art.
- Der Autorenleitfaden führt editierbares JavaScript in einem begrenzten QuickJS-Worker aus und rendert ein Mermaid-Diagramm mit der tatsächlichen Browser-Engine.
- Typannotationen und mathematischer Formelsatz werden während des Builds generiert und bleiben ohne JavaScript lesbar.
- Das Theme-Menü bietet Hell, Dunkel und System. Es merkt sich den ausgewählten Modus;
  System folgt Änderungen der Betriebssystemeinstellung. Gemeinsame Farb-Tokens
  werden vor dem Mounten des Clients angewendet, und PrismProvider übernimmt Live-Theme-Aktualisierungen.
- Das Symbol in der Kopfzeile entfaltet sich beim Überfahren mit der Maus oder bei Tastaturfokus und kehrt danach zurück.
  Bei reduzierter Bewegung bleibt es ruhig.
- Das API-Inventar wird nur abgerufen, wenn sein Island auf der Seite vorhanden ist.
- Der aktive Abschnitt folgt dem Dokument auf Desktop und Mobilgeräten. Breadcrumbs verlinken auf veröffentlichte übergeordnete Seiten. Auf schmalen Bildschirmen öffnet **Auf dieser Seite** die Abschnittslinks und den Markdown-Export. Seiten ohne Abschnitte bieten **Seitenoptionen**.
- Zurück und Weiter folgen dem linken Menü in Lesereihenfolge. Wenn ein Link eine Kategoriegrenze überschreitet, nennt die Richtungszeile die Zielkategorie.
- Navigation und Seiteninhalte bleiben gewöhnliche Links und statisches HTML. Theme- und
  Suchsteuerelemente werden aktiviert, sobald ihre Client-Handler bereit sind; Dokument und
  Navigation bleiben ohne JavaScript nutzbar.

Das API-Inventar wird aus öffentlichen Paket-Manifesten und TypeScript-Re-Exports generiert. Es prüft, ob jeder Einstiegspunkt einen Leitfaden hat; es beweist nicht, dass jedes Verhalten über ein vollständiges Beispiel verfügt.

## Eine Seite für Menschen und Werkzeuge {#a-page-for-people-and-tools}

Die interaktiven Tabs für das Leseformat und die direkten Markdown-Mirror-Links in diesem Abschnitt erfordern Lumen 0.4.8 oder neuer.

Wählen Sie ein Format für den Autorenleitfaden. Alle drei Links sind Teil des statischen Dokuments. Verwenden Sie die Pfeiltasten, um zwischen den Tabs zu wechseln, oder Pos1 und Ende, um an den jeweiligen Rand zu springen.

:::tabs{label="Öffentliche Leseformate"}
:::tab{label="HTML" value="html"}
Nutzen Sie den [Autorenleitfaden](./authoring.md), um das Diagramm und den Playground auszuprobieren.
:::
:::tab{label="Markdown" value="markdown"}
Lesen Sie den [Autorenleitfaden als Markdown](/de/docs/lumen/authoring.md), um Text und Code weiterzuverwenden.
:::
:::tab{label="Agenten-Index" value="agents"}
Finden Sie öffentliche Dokumente im [Agenten-Index](https://omnitron.dev/llms.txt).
:::
:::

Das folgende Markdown erzeugt diese Gruppe. Fügen Sie mehreren Gruppen auf einer Seite ein gemeinsames `syncKey` hinzu, wenn dieselbe Auswahl dem Lesenden folgen soll. Geben Sie übereinstimmenden Auswahlmöglichkeiten denselben `value`.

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

Die Migration erfasst das Routen- und Anker-Inventar der zuvor erstellten Website in `migration/url-contract.json`. Die Validierung vergleicht die neue Ausgabe mit diesem Vertrag und prüft interne Links im ausgegebenen HTML, einschließlich Fragment-Zielen. Inhaltsänderungen müssen extern nützliche Anker beibehalten oder eine explizite, geprüfte Weiterleitung bereitstellen.

### Pakete für Layout, Suche und Migration {#layout-search-and-migration-packages}

Diese Website setzt ihre Seiten-Shell und lokale Suche aus `@omnitron-dev/lumen-ui` zusammen
und wahrt die Docusaurus-Routenparität mit `@omnitron-dev/lumen-migrate`:

| Einstiegspunkt | Wichtige Exporte |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages`, `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` & `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `loadDocusaurusConfigFromDir`, `parseConfigFile`, `parseSidebarsFile`, `parseDocusaurusConfigContent`, `parseDocusaurusSidebarsContent`, `convertSidebarItem`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `crawlDocumentationDirectory`, `compareUrlArrays`, `normalizeUrl`, `normalizeAnchor`, `formatParityReport` |

Führen Sie `@omnitron-dev/lumen-migrate` über die Befehlszeile aus, um einen bestehenden
Docusaurus-Korpus zu konvertieren und die exakte Routen- und Ankerparität zu verifizieren:

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

**Migrationsvertrag und Sicherheitsgrenzen (`@omnitron-dev/lumen-migrate`):**

- **Staging und Zieleigentümerschaft:** `docusaurus` konvertiert Dateien zunächst in ein privates
  `.lumen-migrate-stage-*`-Verzeichnis und verifiziert die Routen-/Ankerparität,
  bevor ein **nicht existierendes** `targetDir` exklusiv beansprucht wird (`mkdir`-Modus
  `0700`; vorhandene Verzeichnisse – selbst leere – sowie Symlinks werden abgelehnt, und
  das übergeordnete Verzeichnis muss bereits existieren). Das Kopieren in `targetDir` ist **kein**
  atomarer Verzeichniswechsel: Bei einem fehlgeschlagenen Kopiervorgang bleiben sowohl der Staging-Pfad als auch jedes
  beanspruchte unvollständige Ziel zur Überprüfung durch den Betreiber erhalten. Quelle und Ziel müssen
  getrennte, nicht überlappende physische Pfade sein; die Quelle bleibt schreibgeschützt.
- **Konvertierungsumfang & Grenzen:** Wählt `<sourceDir>/docs` aus, sofern vorhanden (andernfalls
  `<sourceDir>`), konvertiert `.md`-/`.mdx`-/`.pdx`-Dateien nach `.pdx` und kopiert andere
  Assets Byte für Byte. Das Parsen von Konfigurationen und Sidebars erfolgt strikt statisch – dynamische
  JS-/TS-Ausdrücke schlagen explizit fehl, und benutzerdefinierte React-Komponenten, Plugins,
  Themes sowie `package.json` werden nicht konvertiert. Zulassungsgrenzen
  (`DOCUMENTATION_LIMITS`) begrenzen Eingaben auf `10,000` Einträge, `64` Verzeichnisebenen,
  `16 MiB` pro Datei und `128 MiB` insgesamt. `verify` beendet sich bei jeder
  fehlenden Route oder Abweichung bei der Ankerparität mit Exit-Code `1`. Zu den wichtigen exportierten Typen gehören
  `MigrationOptions`, `MigrationResult`, `ParityReport`, `ConvertedLumenConfig`,
  `DocusaurusConfigInput`, `CrawledProjectUrls` sowie die Union `SidebarItem`
  (`SidebarDocItem`, `SidebarCategoryItem`, `SidebarLinkItem`,
  `SidebarAutogeneratedItem`).

## Wie die interaktiven Leitfäden funktionieren {#interactive-guides}

Der [HTTP-Durchlauf](../getting-started/quickstart.md#inside-the-call)
verwendet zwei erfasste Aufrufe des veröffentlichten SDKs. Beide gehen an denselben lokalen
Titan-Dienst. Nur die vom Client angeforderte Version ändert sich. Die Seite
kann Anfrage, Antwort und passende Bezeichner ohne laufende API anzeigen.

Der [Stack-Befehls-Builder](../omnitron/cli.md#inspect-one-stack) formatiert
Namen und schreibgeschützte Optionen im Browser. Lumen rendert ein Beispiel auf dem
Server und aktiviert die Steuerelemente, sobald Sie diese erreichen. Das Layout verwendet
die gemeinsame Prism-Palette, die Überschriftennavigation und die Kopiersteuerelemente. Gängige SSR-Styles
erhalten einmal pro Build einen Fingerprint. Gewöhnliche Code-Listings verzichten auf zusätzliche
Zeilen-Wrapper, während annotierte Beispiele sie beibehalten.

## Quellcode und Distribution {#source-and-distribution}

Die Website und das Framework liegen in getrennten Repositories. Lesende können das HTML, Markdown und den Agenten-Index ohne Konto nutzen. Der Pages-Build lädt Pakete anonym aus der [Omnitron-Registry](../getting-started/package-registry.md) herunter. Er verifiziert die Paketmanager-Archive gegen ihre Lockfiles und prüft fixierte Paketversionen mit OSV. Nur die akzeptierte statische Ausgabe wird auf Pages bereitgestellt.

Die CI installiert die veröffentlichten Lumen- und Prism-Versionen aus dem Lockfile der Website und verifiziert die Dokumentation anschließend anhand des exakten Omni-Commits, der in `src/data/api-index.json` hinterlegt ist. Dieser Commit darf neuere Plattform-APIs enthalten, muss aber bereits auf GitHub verfügbar sein, bevor die Website gepusht wird. Der API-Index verwendet dieselbe Revision für Deklarations-Links. Eine erfolgreiche lokale Quellprüfung belegt nicht, dass die CI ihn abrufen kann.

Verwenden Sie für einen Entwicklungs-Checkout den normalen Omnitron-SDK-Workflow und für die Distribution veröffentlichte Paketversionen. Ein unveröffentlichter SDK-Kandidat muss explizit qualifiziert werden; eine lokale Abhängigkeitsverknüpfung ist kein Nachweis für eine reproduzierbare Registry-Installation. Live-Beispiele müssen mit dem fixierten Renderer funktionieren.

Informationen zum Projekt-Workflow finden Sie unter [Mitwirken](../community/contributing.md) und zu unterstützten Versionen unter [Kompatibilität](../reference/compatibility.md).


## Siehe auch {#see-also}

- [Lumen-Architektur](./architecture.md)
- [Funktionsfähiges Showcase](./showcase.md)
- [Technischer Vergleich](./comparison.md)
- [Inhalte verfassen](./authoring.md)
