---
id: "de/lumen/this-site"
slug: "/de/docs/lumen/this-site"
title: "Wie dieses Handbuch erstellt wird"
description: "Erfahren Sie, wie omnitron.dev seine Seiten, die lokale Suche und Markdown-Exporte erstellt, prüft und veröffentlicht."
locale: "de"
canonicalId: "lumen/this-site"
canonicalSha256: "2411a0b353e9e176"
---

# Wie dieses Handbuch erstellt wird {#how-this-manual-is-built}

Dieses Repository nutzt die reguläre CLI von Lumen. Sein Layout verwendet Lumen-Navigationskomponenten sowie die gemeinsame Prism-Identität, die auch in der Omnitron Console zum Einsatz kommt.

## Der Build-Pfad {#the-build-path}

1. Der native Xec-Task `build` führt Lumen aus und prüft anschließend die erzeugten Routen. `lumen.config.ts` deklariert Dokument- und Seitenverzeichnisse, `titleTemplate: '{title} · {site}'` für einheitliche Browser-Tab-Titel, `llmsFull: { mode: 'split', maxBytes: 1_048_576 }` für einen sprachspezifischen `llms-full.txt`-Katalog mit 1-MiB-Teilen über alle 16 Locales hinweg, das SSR-Layout, die gemeinsame Island-Registry sowie den Client-Einstiegspunkt.
2. Lumen parst den Korpus, löst öffentliche Routen auf und prüft interne Links sowie Anker.
3. Die Projektion für das öffentliche Publikum liefert HTML, Suche und Markdown-Exporte.
4. Registrierte React-Beispiele werden während des Builds mit dem Seitenkontext gerendert, einschließlich verzögert geladener (lazy) Module. Vite bündelt den deklarierten Client-Einstiegspunkt; `LumenShell` hält die statische Vorschau sichtbar, bis der interaktive Ersatz übernommen wurde.
5. Die fertiggestellte Generation ersetzt die vorherige Ausgabe, nachdem ihr vollständiges Inventar geschrieben wurde. Schlägt eine Inhaltsprüfung fehl, bleibt die vorherige Generation erhalten.

Zum Lesen oder Durchsuchen dieses statischen Handbuchs ist kein Anwendungs-RPC erforderlich.

Die Befehle für Build, Prüfung, Vorschau, Entwicklung und Korpus-Export laden denselben ausführbaren Projektgraphen, einschließlich `import.meta.glob` und Raw-Quelltextimporten. Programmatische Integrationen verwenden `withLumenProject(root, async ({ config, build }) => { ... })` und schließen ihre Arbeit ab, bevor dieser Callback zurückkehrt.

Vite kompiliert die vertrauenswürdige Konfiguration, das Layout und den Renderer gemeinsam. Lokale Komponenten und importierte Pakete teilen sich die React-Peer-Abhängigkeiten des Projekts. Lumen hält kompilierte Server-Module während Builds und beim Start der Vorschau im Arbeitsspeicher, einschließlich Lazy-Imports. Das spart einen Schreibvorgang pro JavaScript-Chunk. Veröffentlichte Dateien, das Inventar und der Vorschau-Snapshot benötigen dennoch Speicherplatz auf dem Datenträger.

Browser-Ressourcen gelangen über `clientEntry`, `stylesheets` oder `publicDir` in das Ergebnis. CSS, das vom Server-Layout oder von registrierten Beispielen importiert wird – einschließlich der zugehörigen relativen Schriftarten und Bilder –, fließt in dieselbe verifizierte Ausgabegeneration ein. Der Compiler bewahrt Lazy-Modulgrenzen, sodass eine verzögert geladene Browser-Komponente beim Erstellen einer unabhängigen statischen Vorschau nicht ausgewertet wird. Serverseitige JavaScript-Importe von Ressourcen-URLs erfordern Inline-Assets oder explizite öffentliche URLs; in Konflikt stehende erzeugte Dateien lassen den Build fehlschlagen.

### Die vom Browser verwendete Schriftart vorab laden {#client-asset-url}

Angenommen, ein Client-Stylesheet verweist auf `./book.woff2` und diese Datei liegt neben Ihrem Layout-Modul. Der Client-Build kann sie mit einem Content-Hash umbenennen. Fragen Sie im Server-Layout `clientAssetUrl` nach der erzeugten URL, damit Preload und Stylesheet dieselbe Datei anfordern.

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

Diese Abfrage erzeugt keine neuen Dateien. Die URL enthält bereits das Deployment-Präfix. Verzichten Sie auf den Preload, wenn die Binärdatei als Inline-Asset eingebettet wurde, die Quelle auf mehrere Ausgaben abgebildet wird, die Datei fehlt oder der Client keine Build-Metadaten hat. Filtern Sie im Netzwerk-Tab des Browsers nach `woff2` und prüfen Sie, ob Preload und CSS bei einem Kaltaufruf dieselbe Anfrage nutzen.

Bei identischen Server- und Client-Stylesheets im selben Asset-Verzeichnis kann Lumen dieselbe URL an beiden Positionen wiederverwenden. Das Beibehalten beider Links erhält die CSS-Kaskade. Unterschiedliche Verzeichnisse können relative URLs unterschiedlich auflösen, weshalb diese Ressourcen getrennt bleiben.

Lumen sammelt beim Rendern einer Seite außerdem den [Theme-Initializer](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr) und die [Sidebar-Positionierung](../frontend/prism/components.md#sidebar-position) von Prism ein. Keines von beiden benötigt ein zweites Website-Skript.

### Eine vollständige Generation ersetzen {#replace-generation}

Bei der Veröffentlichung wird ein kleines Wiederherstellungsjournal persistiert, bevor die vorherige Ausgabe verschoben wird. Nach einer Unterbrechung prüft der nächste Build- oder Serve-Vorgang Eigentümerschaft und Datei-Hashes, bevor entweder die vollständige neue Generation beibehalten oder die vollständige vorherige wiederhergestellt wird. `lumen serve` hält einen verifizierten Snapshot bis zum Beenden vor; starten Sie den Befehl neu, um eine spätere Build-Ausgabe in der Vorschau anzuzeigen. Richten Sie während eines Rebuilds keinen anderen Entwicklungsserver auf das veränderliche Ausgabeverzeichnis. Es handelt sich um einen wiederherstellbaren Verzeichnisaustausch auf einem lokalen macOS- oder Linux-Dateisystem mit einer kurzen Umbenennungslücke; die Veröffentlichung unter Windows wird nicht unterstützt.

## Was interaktiv ist {#what-is-interactive}

- Die Kopfzeile öffnet den lokalen Suchdialog von Lumen.
- Reguläre Prism-Beispiele enthalten ihre initiale Vorschau und ihren Quelltext im statischen HTML. Ihre Steuerelemente werden aktiviert, sobald die Handler bereit sind. Unmittelbare Beispiele lassen das asynchrone Laden bis zur äußeren Grenze von Lumen vordringen, die die vollständige statische Vorschau beibehält; sie ersetzen diese nicht durch einen Ladeplatzhalter. Beispiele, die reine Browser-Bibliotheken erfordern, bieten explizit **Beispiel laden** an, statt während des Builds stillschweigend fehlzuschlagen.
- Der [Lumen-Architektur-Explorer](./architecture.md#explore-the-pipeline) zeigt reproduzierbare Compiler-/Korpus-Ausgaben sowie eine echte lokale React-Interaktion über dieselbe Prism-Beispiel-Registry.
- Der API-Index filtert die generierten öffentlichen Symbole nach Paket, Importpfad und Art.
- Der Leitfaden zur Dokumenterstellung führt editierbares JavaScript in einem begrenzten QuickJS-Worker aus und rendert ein Mermaid-Diagramm mit der eigentlichen Browser-Engine.
- Typannotationen und mathematischer Formelsatz werden während des Builds erzeugt und bleiben auch ohne JavaScript lesbar.
- Das Theme-Menü bietet Hell, Dunkel und System. Es merkt sich den gewählten Modus; System folgt Änderungen der Betriebssystemeinstellung. Gemeinsame Farb-Tokens werden angewendet, bevor der Client mountet, und PrismProvider steuert Live-Theme-Aktualisierungen.
- Das Zeichen in der Kopfzeile entfaltet sich beim Überfahren mit der Maus oder bei Tastaturfokus und kehrt danach zurück. Wenn reduzierte Bewegung angefordert ist, bleibt es ruhig.
- Das API-Inventar wird nur abgerufen, wenn sein Island auf der Seite vorhanden ist.
- Der aktive Abschnitt folgt dem Dokument auf Desktop und Mobilgeräten. Breadcrumbs verlinken auf veröffentlichte übergeordnete Seiten. Auf schmalen Bildschirmen öffnet **Auf dieser Seite** die Abschnittslinks und den Markdown-Export. Seiten ohne Abschnitte bieten **Seitenoptionen** an.
- „Zurück“ und „Weiter“ folgen dem linken Menü in Lesereihenfolge. Überschreitet ein Link eine Kategoriegrenze, nennt die Richtungszeile die Zielkategorie.
- Navigation und Seiteninhalte bleiben reguläre Links und statisches HTML. Theme- und Such-Steuerelemente werden aktiviert, sobald ihre Client-Handler bereit sind; Dokument und Navigation bleiben ohne JavaScript nutzbar.

Das API-Inventar wird aus öffentlichen Paket-Manifesten und TypeScript-Re-Exports generiert. Es prüft, ob für jeden Einstiegspunkt ein Leitfaden existiert; es beweist nicht, dass jedes Verhalten über ein vollständiges Beispiel verfügt.

## Eine Seite für Menschen und Werkzeuge {#a-page-for-people-and-tools}

Die interaktiven Tabs für das Leseformat und die direkten Markdown-Spiegellinks in diesem Abschnitt erfordern Lumen 0.4.8 oder höher.

Wählen Sie ein Format für den Leitfaden zur Dokumenterstellung. Alle drei Links sind Bestandteil des statischen Dokuments. Verwenden Sie die Pfeiltasten zum Wechseln der Tabs oder Pos1 und Ende, um an den Anfang oder das Ende zu springen.

:::tabs{label="Öffentliche Leseformate"}
:::tab{label="HTML" value="html"}
Nutzen Sie den [Leitfaden zur Dokumenterstellung](./authoring.md), um das Diagramm und den Playground auszuprobieren.
:::
:::tab{label="Markdown" value="markdown"}
Lesen Sie den [Leitfaden zur Dokumenterstellung als Markdown](/de/docs/lumen/authoring.md), um Text und Code weiterzuverwenden.
:::
:::tab{label="Agenten-Index" value="agents"}
Finden Sie öffentliche Dokumente im [Agenten-Index](https://omnitron.dev/llms.txt).
:::
:::

Das folgende Markdown erzeugt diese Gruppe. Fügen Sie mehreren Gruppen auf einer Seite einen gemeinsamen `syncKey` hinzu, wenn dieselbe Auswahl für die Lesenden beibehalten werden soll. Geben Sie übereinstimmenden Auswahlmöglichkeiten denselben `value`.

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

Die Migration zeichnet das Routen- und Anker-Inventar der zuvor gebauten Website in `migration/url-contract.json` auf. Die Validierung vergleicht die neue Ausgabe mit diesem Vertrag und prüft interne Links im erzeugten HTML, einschließlich Fragment-Zielen. Inhaltsänderungen müssen extern nützliche Anker beibehalten oder eine explizite, geprüfte Weiterleitung bereitstellen.

### Pakete für Layout, Suche und Migration {#layout-search-and-migration-packages}

Diese Website setzt ihre Seitenhülle und lokale Suche aus `@omnitron-dev/lumen-ui` zusammen und wahrt die Docusaurus-Routenparität mit `@omnitron-dev/lumen-migrate`:

| Einstiegspunkt | Wichtige Exporte |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `resolveSearchSelection` (`LumenSearchTarget`, `LumenSearchSelection`), `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages` (umfasst `translationMissing` und `sectionMissing` über alle 8 integrierten Kataloge hinweg), `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` & `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `loadDocusaurusConfigFromDir`, `parseConfigFile`, `parseSidebarsFile`, `parseDocusaurusConfigContent`, `parseDocusaurusSidebarsContent`, `convertSidebarItem`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `crawlDocumentationDirectory`, `compareUrlArrays`, `normalizeUrl`, `normalizeAnchor`, `formatParityReport` |

Führen Sie `@omnitron-dev/lumen-migrate` über die Befehlszeile aus, um einen bestehenden Docusaurus-Korpus zu konvertieren und die exakte Routen- und Ankerparität zu überprüfen:

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

**Migrationsvertrag und Sicherheitsgrenzen (`@omnitron-dev/lumen-migrate`):**

- **Staging und Zieleigentümerschaft:** `docusaurus` konvertiert Dateien zunächst in ein privates `.lumen-migrate-stage-*`-Verzeichnis und prüft die Routen-/Ankerparität, bevor ein **nicht existierendes** `targetDir` exklusiv beansprucht wird (`mkdir`-Modus `0700`; bestehende Verzeichnisse – auch leere – sowie Symlinks werden abgelehnt, und das übergeordnete Verzeichnis muss bereits existieren). Das Kopieren in `targetDir` ist **kein** atomarer Verzeichnistausch: Bei einem fehlgeschlagenen Kopiervorgang bleiben sowohl der Staging-Pfad als auch ein bereits angelegtes, unvollständiges Zielverzeichnis zur Prüfung durch den Operator erhalten. Quelle und Ziel müssen getrennte, sich nicht überlappende physische Pfade sein; die Quelle bleibt schreibgeschützt.
- **Konvertierungsumfang und -grenzen:** Wählt `<sourceDir>/docs`, sofern vorhanden (andernfalls `<sourceDir>`), konvertiert `.md`- / `.mdx`- / `.pdx`-Dateien nach `.pdx` und kopiert andere Assets Byte für Byte. Das Parsen von Konfigurationen und Sidebars erfolgt strikt statisch – dynamische JS-/TS-Ausdrücke schlagen explizit fehl, und benutzerdefinierte React-Komponenten, Plugins, Themes sowie `package.json` werden nicht konvertiert. Aufnahmegrenzen (`DOCUMENTATION_LIMITS`) begrenzen Eingaben auf `10,000` Einträge, `64` Verzeichnisebenen, `16 MiB` pro Datei und `128 MiB` insgesamt. `verify` beendet sich bei jeder fehlenden Route oder Abweichung der Ankerparität mit Exit-Code `1`. Zu den wichtigsten exportierten Typen gehören `MigrationOptions`, `MigrationResult`, `ParityReport`, `ConvertedLumenConfig`, `DocusaurusConfigInput`, `CrawledProjectUrls` sowie die `SidebarItem`-Union (`SidebarDocItem`, `SidebarCategoryItem`, `SidebarLinkItem`, `SidebarAutogeneratedItem`).

## Wie die interaktiven Leitfäden funktionieren {#interactive-guides}

Der [HTTP-Durchlauf](../getting-started/quickstart.md#inside-the-call) verwendet zwei aufgezeichnete Aufrufe aus dem veröffentlichten SDK. Beide richten sich an denselben lokalen Titan-Service. Lediglich die vom Client angeforderte Version ändert sich. Die Seite kann Anfrage, Antwort und zugehörige Kennungen ohne Live-API anzeigen.

Der [Stack-Befehls-Builder](../omnitron/cli.md#inspect-one-stack) formatiert Namen und schreibgeschützte Optionen im Browser. Lumen rendert ein Beispiel auf dem Server und aktiviert die Steuerelemente, sobald Sie diese erreichen. Das Layout verwendet die gemeinsame Prism-Palette, Überschriftennavigation und Kopier-Steuerelemente. Gemeinsame SSR-Styles werden einmal pro Build mit einem Fingerprint versehen. Reguläre Code-Listings verzichten auf zusätzliche Zeilen-Wrapper, während annotierte Beispiele diese beibehalten.

## Quelle und Distribution {#source-and-distribution}

Die Website und das Framework sind getrennte Repositories. Leser können HTML,
Markdown und den Agent-Index ohne Konto nutzen. Der Pages-Build lädt Pakete
anonym aus der [Omnitron-Registry](../getting-started/package-registry.md) herunter.
Er verifiziert die Paketmanager-Archive anhand ihrer Lockfiles und prüft
fixierte Paketversionen mit OSV. Nur die akzeptierte statische Ausgabe gelangt auf Pages.

Die CI installiert die veröffentlichten Lumen- und Prism-Versionen aus dem
Lockfile der Website und verifiziert die Dokumentation anschließend anhand des
exakten in `src/data/api-index.json` hinterlegten Omni-Commits. Dieser Commit
darf neuere Plattform-APIs enthalten, muss jedoch bereits auf GitHub verfügbar
sein, bevor die Website gepusht wird. Der API-Index verwendet dieselbe Revision
für Deklarationslinks. Eine erfolgreiche lokale Quellprüfung belegt nicht, dass
die CI diesen abrufen kann.

Verwenden Sie für einen Entwicklungs-Checkout den regulären Omnitron-SDK-Workflow
und für die Distribution veröffentlichte Paketversionen. Ein unveröffentlichter
SDK-Kandidat muss explizit qualifiziert werden; ein lokaler Dependency-Link ist
kein Nachweis für eine reproduzierbare Registry-Installation. Live-Beispiele
müssen mit dem fixierten Renderer funktionieren.

Siehe [Mitwirken](../community/contributing.md) für den Projekt-Workflow und [Kompatibilität](../reference/compatibility.md) für unterstützte Versionen.


## Siehe auch {#see-also}

- [Lumen-Architektur](./architecture.md)
- [Funktionsfähiger Showcase](./showcase.md)
- [Technischer Vergleich](./comparison.md)
- [Autorenleitfaden](./authoring.md)
