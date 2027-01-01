---
id: "de/lumen/this-site"
slug: "/de/docs/lumen/this-site"
title: "Wie dieses Handbuch erstellt wird"
description: "Erfahren Sie, wie omnitron.dev seine Seiten, die lokale Suche und die Markdown-Exporte erstellt, verifiziert und veröffentlicht."
locale: "de"
canonicalId: "lumen/this-site"
canonicalSha256: "b9932b08d224ddab"
---

# Wie dieses Handbuch erstellt wird {#how-this-manual-is-built}

Dieses Repository nutzt das reguläre CLI von Lumen. Sein Layout verwendet Lumen-Navigationskomponenten sowie die gemeinsame Prism-Identität, die auch von der Omnitron Console genutzt wird.

## Der Build-Pfad {#the-build-path}

1. Der native `build`-Task von Xec führt Lumen aus und verifiziert anschließend die erzeugten Routen. `lumen.config.ts` deklariert Dokument- und Seitenverzeichnisse, das SSR-Layout, das gemeinsame Island-Verzeichnis und den Client-Einstiegspunkt.
2. Lumen parst den Korpus, löst öffentliche Routen auf und prüft interne Links sowie Anker.
3. Die öffentliche Zielgruppenprojektion stellt HTML, Suche und Markdown-Exporte bereit.
4. Registrierte React-Beispiele werden während des Builds mit dem Seitenkontext gerendert, einschließlich Lazy-Modulen. Vite bündelt den deklarierten Client-Einstiegspunkt; `LumenShell` hält die statische Vorschau sichtbar, bis der interaktive Ersatz übernommen wird.
5. Die abgeschlossene Generation ersetzt die vorherige Ausgabe, nachdem ihr vollständiges Inventar geschrieben wurde. Schlägt eine Inhaltsprüfung fehl, bleibt die vorherige Generation erhalten.

Zum Lesen oder Durchsuchen dieses statischen Handbuchs ist kein Anwendungs-RPC erforderlich.

Befehle für Build, Prüfung, Vorschau, Entwicklung und Korpus-Export laden denselben ausführbaren Projektgraphen, einschließlich `import.meta.glob` und Raw-Quelltextimporten. Programmatische Integrationen verwenden `withLumenProject(root, async ({ config, build }) => { ... })` und schließen ihre Arbeit ab, bevor dieser Callback zurückkehrt.

Vite kompiliert die vertrauenswürdige Konfiguration, das Layout und den Renderer gemeinsam. Lokale Komponenten und importierte Pakete teilen sich die React-Peer-Abhängigkeiten des Projekts. Lumen hält kompilierte Servermodule während Builds und beim Start der Vorschau im Arbeitsspeicher, einschließlich Lazy-Importen. Das spart einen Schreibvorgang pro JavaScript-Chunk. Veröffentlichte Dateien, das Inventar und der Vorschau-Snapshot benötigen dennoch Speicherplatz auf der Festplatte.

Browser-Ressourcen werden über `clientEntry`, `stylesheets` oder `publicDir` eingebunden. Vom Server-Layout oder registrierten Beispielen importiertes CSS – einschließlich der relativen Schriftarten und Bilder – fließt in dieselbe verifizierte Ausgabegeneration ein. Der Compiler bewahrt Lazy-Modulgrenzen, sodass eine verzögert geladene Browser-Komponente beim Erstellen einer unabhängigen statischen Vorschau nicht ausgewertet wird. Serverseitige JavaScript-Importe von Ressourcen-URLs erfordern Inline-Assets oder explizite öffentliche URLs; kollidierende erzeugte Dateien lassen den Build fehlschlagen.

### Die vom Browser verwendete Schriftart vorladen {#client-asset-url}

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

Diese Abfrage erzeugt keine neuen Dateien. Die URL enthält bereits das Deployment-Präfix. Verzichten Sie auf das Preload, wenn die Binärdatei als Inline-Asset eingebettet wurde, die Quelle auf mehrere Ausgaben abbildet, die Datei fehlt oder der Client keine Build-Metadaten besitzt. Filtern Sie im Netzwerk-Tab des Browsers nach `woff2` und prüfen Sie, ob Preload und CSS bei einem ersten Besuch eine gemeinsame Anfrage nutzen.

Bei identischen Server- und Client-Stylesheets im selben Asset-Verzeichnis kann Lumen dieselbe URL an beiden Stellen wiederverwenden. Das Beibehalten beider Links wahrt die Kaskade. Unterschiedliche Verzeichnisse können relative URLs unterschiedlich auflösen, sodass diese Ressourcen getrennt bleiben.

Lumen erfasst beim Rendern einer Seite außerdem den [Theme-Initializer](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr) und die [Seitenleisten-Positionierung](../frontend/prism/components.md#sidebar-position) von Prism. Keines von beiden benötigt ein zweites Website-Skript.

### Eine vollständige Generation ersetzen {#replace-generation}

Die Veröffentlichung schreibt ein kleines Wiederherstellungsjournal, bevor die vorherige Ausgabe verschoben wird. Nach einer Unterbrechung prüft der nächste Build- oder Serve-Lauf die Eigentümerschaft und Datei-Hashes, bevor entweder die vollständige neue Generation beibehalten oder die vollständige vorherige wiederhergestellt wird. `lumen serve` hält einen verifizierten Snapshot bis zum Beenden vor; starten Sie den Befehl neu, um einen späteren Build in der Vorschau anzuzeigen. Richten Sie während eines Rebuilds keinen anderen Entwicklungsserver auf das veränderliche Ausgabeverzeichnis. Dies ist ein wiederherstellbarer Verzeichnisaustausch auf einem lokalen macOS- oder Linux-Dateisystem mit einer kurzen Umbenennungslücke; die Veröffentlichung unter Windows wird nicht unterstützt.

## Was interaktiv ist {#what-is-interactive}

- Der Header öffnet den lokalen Suchdialog von Lumen.
- Reguläre Prism-Beispiele enthalten ihre initiale Vorschau und den Quelltext im statischen HTML. Ihre Steuerelemente werden aktiviert, sobald die Handler bereit sind. Unmittelbare Beispiele lassen das asynchrone Laden bis zur äußeren Grenze von Lumen durchlaufen, wodurch die vollständige statische Vorschau erhalten bleibt; sie ersetzen diese nicht durch einen Lade-Platzhalter. Beispiele, die reine Browser-Bibliotheken erfordern, bieten explizit **Beispiel laden** an, statt während des Builds stillschweigend fehlzuschlagen.
- Der [Lumen-Architektur-Explorer](./architecture.md#explore-the-pipeline) zeigt reproduzierbare Compiler-/Korpus-Ausgaben sowie eine echte lokale React-Interaktion über dasselbe Prism-Beispielverzeichnis.
- Der API-Index filtert die generierten öffentlichen Symbole nach Paket, Importpfad und Art.
- Der Leitfaden für Autoren führt editierbares JavaScript in einem begrenzten QuickJS-Worker aus und rendert ein Mermaid-Diagramm mit der echten Browser-Engine.
- Typannotationen und mathematischer Formelsatz werden während des Builds generiert und bleiben auch ohne JavaScript lesbar.
- Das Theme-Menü bietet Hell, Dunkel und System. Es merkt sich den gewählten Modus; System folgt Änderungen der Betriebssystemeinstellung. Gemeinsame Farb-Tokens greifen noch vor dem Mounten des Clients, und PrismProvider übernimmt Live-Theme-Aktualisierungen.
- Das Logo-Zeichen im Header entfaltet sich beim Überfahren mit der Maus oder beim Tastaturfokus und kehrt danach wieder zurück. Bei aktivierter Option für reduzierte Bewegung bleibt es statisch.
- Das API-Inventar wird nur abgerufen, wenn sein Island auf der Seite vorhanden ist.
- Der aktive Abschnitt folgt dem Dokument auf Desktop und Mobilgeräten. Brotkrumen-Navigation verlinkt auf veröffentlichte übergeordnete Seiten. Auf schmalen Bildschirmen öffnet **Auf dieser Seite** die Abschnittslinks und den Markdown-Export. Seiten ohne Abschnitte bieten **Seitenoptionen**.
- Zurück und Weiter folgen dem linken Menü in Lesereihenfolge. Überschreitet ein Link eine Kategoriegrenze, nennt die Richtungszeile die Zielkategorie.
- Navigation und Seiteninhalte bleiben gewöhnliche Links und statisches HTML. Theme- und Suchsteuerelemente werden aktiviert, sobald ihre Client-Handler bereit sind; das Dokument und die Navigation bleiben auch ohne JavaScript nutzbar.

Das API-Inventar wird aus öffentlichen Paket-Manifesten und TypeScript-Re-Exports generiert. Es prüft, ob jeder Einstiegspunkt über einen Leitfaden verfügt; es belegt jedoch nicht, dass jedes Verhalten durch ein vollständiges Beispiel abgedeckt ist.

## Eine Seite für Menschen und Werkzeuge {#a-page-for-people-and-tools}

Die interaktiven Tabs für die Leseformate und die direkten Links auf die Markdown-Spiegelung in diesem Abschnitt erfordern Lumen 0.4.8 oder höher.

Wählen Sie ein Format für den Leitfaden für Autoren. Alle drei Links sind Bestandteil des statischen Dokuments. Verwenden Sie die Pfeiltasten zum Wechseln der Tabs oder Pos1 und Ende, um jeweils zum Anfang oder Ende zu springen.

:::tabs{label="Öffentliche Leseformate"}
:::tab{label="HTML" value="html"}
Nutzen Sie den [Leitfaden für Autoren](./authoring.md), um das Diagramm und den Playground auszuprobieren.
:::
:::tab{label="Markdown" value="markdown"}
Lesen Sie den [Leitfaden für Autoren als Markdown](/de/docs/lumen/authoring.md), um dessen Text und Code weiterzuverwenden.
:::
:::tab{label="Agenten-Index" value="agents"}
Finden Sie öffentliche Dokumente im [Agenten-Index](https://omnitron.dev/llms.txt).
:::
:::

Das unten stehende Markdown erzeugt diese Gruppe. Fügen Sie mehreren Gruppen auf einer Seite einen gemeinsamen `syncKey` hinzu, wenn dieselbe Auswahl für den Leser synchron bleiben soll. Geben Sie zusammengehörigen Auswahlmöglichkeiten denselben `value`.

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

Die Migration erfasst das Routen- und Ankerinventar der zuvor erstellten Website in `migration/url-contract.json`. Die Validierung vergleicht die neue Ausgabe mit diesem Vertrag und prüft interne Links im erzeugten HTML einschließlich Fragment-Zielen. Bei inhaltlichen Änderungen müssen extern nützliche Anker erhalten bleiben oder eine explizite, geprüfte Weiterleitung bereitgestellt werden.

### Pakete für Layout, Suche und Migration {#layout-search-and-migration-packages}

Diese Website setzt ihre Seitenhülle und die lokale Suche aus `@omnitron-dev/lumen-ui` zusammen und wahrt die Docusaurus-Routenparität mit `@omnitron-dev/lumen-migrate`:

| Einstiegspunkt | Wichtige Exporte |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `resolveSearchSelection` (`LumenSearchTarget`, `LumenSearchSelection`), `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages` (enthält `translationMissing` und `sectionMissing` über alle 8 integrierten Kataloge hinweg), `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` & `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `loadDocusaurusConfigFromDir`, `parseConfigFile`, `parseSidebarsFile`, `parseDocusaurusConfigContent`, `parseDocusaurusSidebarsContent`, `convertSidebarItem`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `crawlDocumentationDirectory`, `compareUrlArrays`, `normalizeUrl`, `normalizeAnchor`, `formatParityReport` |

Führen Sie `@omnitron-dev/lumen-migrate` über die Kommandozeile aus, um einen bestehenden Docusaurus-Korpus zu konvertieren und die exakte Routen- und Ankerparität zu verifizieren:

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

**Migrationsvertrag und Sicherheitsgrenzen (`@omnitron-dev/lumen-migrate`):**

- **Staging und Eigentümerschaft des Ziels:** `docusaurus` konvertiert Dateien zunächst in ein privates `.lumen-migrate-stage-*`-Verzeichnis und verifiziert die Routen-/Ankerparität, bevor ein **nicht existierendes** `targetDir` exklusiv angelegt wird (`mkdir`-Modus `0700`; bestehende Verzeichnisse – auch leere – sowie Symlinks werden abgelehnt, und das übergeordnete Verzeichnis muss bereits existieren). Das Kopieren nach `targetDir` ist **kein** atomarer Verzeichnistausch: Bei einem fehlgeschlagenen Kopiervorgang bleiben sowohl der Staging-Pfad als auch ein eventuell bereits angelegtes unvollständiges Ziel zur Überprüfung durch den Operator erhalten. Quelle und Ziel müssen getrennte, sich nicht überlappende physische Pfade sein; die Quelle bleibt schreibgeschützt.
- **Konvertierungsumfang und Grenzwerte:** Wählt `<sourceDir>/docs` aus, sofern vorhanden (andernfalls `<sourceDir>`), konvertiert `.md`-/`.mdx`-/`.pdx`-Dateien nach `.pdx` und kopiert andere Assets Byte für Byte. Das Parsen von Konfigurationen und Sidebars ist strikt statisch – dynamische JS-/TS-Ausdrücke schlagen explizit fehl, und benutzerdefinierte React-Komponenten, Plugins, Themes sowie `package.json` werden nicht konvertiert. Aufnahmegrenzen (`DOCUMENTATION_LIMITS`) begrenzen Eingaben auf `10,000` Einträge, `64` Verzeichnisebenen, `16 MiB` pro Datei und `128 MiB` insgesamt. `verify` beendet sich bei jeder fehlenden Route oder Abweichung bei der Ankerparität mit Exit-Code `1`. Zu den wichtigsten exportierten Typen gehören `MigrationOptions`, `MigrationResult`, `ParityReport`, `ConvertedLumenConfig`, `DocusaurusConfigInput`, `CrawledProjectUrls` sowie die Union `SidebarItem` (`SidebarDocItem`, `SidebarCategoryItem`, `SidebarLinkItem`, `SidebarAutogeneratedItem`).

## Wie die interaktiven Leitfäden funktionieren {#interactive-guides}

Der [HTTP-Durchgang](../getting-started/quickstart.md#inside-the-call) verwendet zwei aufgezeichnete Aufrufe aus dem veröffentlichten SDK. Beide gehen an denselben lokalen Titan-Dienst. Lediglich die vom Client angeforderte Version ändert sich. Die Seite kann Anfrage, Antwort und zugehörige Bezeichner ohne Live-API darstellen.

Der [Stack-Befehlsgenerator](../omnitron/cli.md#inspect-one-stack) formatiert Namen und schreibgeschützte Optionen direkt im Browser. Lumen rendert ein Beispiel auf dem Server und aktiviert die Steuerelemente, sobald Sie diese erreichen. Das Layout verwendet die gemeinsame Prism-Farbpalette, die Überschriftennavigation und die Kopiersteuerelemente. Gemeinsame SSR-Stile erhalten pro Build einmalig einen Fingerprint. Gewöhnliche Code-Listings verzichten auf zusätzliche Zeilen-Wrapper, während annotierte Beispiele diese beibehalten.

## Quelle und Verteilung {#source-and-distribution}

Die Website und das Framework liegen in getrennten Repositories. Leser können das HTML,
das Markdown und den Agenten-Index ohne Konto nutzen. Der Pages-Build lädt
Pakete anonym aus der [Omnitron-Registry](../getting-started/package-registry.md) herunter.
Er überprüft die Paketmanager-Archive gegen ihre Lockfiles und prüft
fixierte Paketversionen mit OSV. Nur die akzeptierte statische Ausgabe gelangt zu Pages.

Die CI installiert die veröffentlichten
Lumen- und Prism-Versionen aus dem Website-Lockfile und prüft anschließend die Dokumentation
gegen den exakt in `src/data/api-index.json` verzeichneten Omni-Commit. Dieser Commit
kann neuere Plattform-APIs enthalten, muss aber bereits auf GitHub verfügbar sein, bevor
die Website gepusht wird. Der API-Index verwendet dieselbe Revision für Deklarationslinks.
Eine erfolgreiche lokale Quellprüfung belegt nicht, dass die CI ihn abrufen kann.

Verwenden Sie den regulären Omnitron-SDK-Workflow für einen Entwicklungs-Checkout und veröffentlichte
Paketversionen für die Distribution. Ein unveröffentlichter SDK-Kandidat muss
explizit qualifiziert werden; ein lokaler Abhängigkeitslink ist kein Nachweis für eine reproduzierbare
Registry-Installation. Live-Beispiele müssen mit dem fixierten Renderer funktionieren.

Informationen zum Projekt-Workflow finden Sie unter [Mitwirken](../community/contributing.md) und zu unterstützten Versionen unter [Kompatibilität](../reference/compatibility.md).


## Siehe auch {#see-also}

- [Lumen-Architektur](./architecture.md)
- [Funktionierendes Showcase](./showcase.md)
- [Technischer Vergleich](./comparison.md)
- [Inhalte verfassen](./authoring.md)
