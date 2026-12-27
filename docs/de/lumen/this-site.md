---
id: "de/lumen/this-site"
slug: "/de/docs/lumen/this-site"
title: "Wie dieses Handbuch erstellt wird"
description: "Erfahren Sie, wie omnitron.dev seine Seiten, die lokale Suche und die Markdown-Exporte erstellt, überprüft und veröffentlicht."
locale: "de"
canonicalId: "lumen/this-site"
canonicalSha256: "b7bdf30933c84ff5"
---

# Wie dieses Handbuch erstellt wird {#how-this-manual-is-built}

Dieses Repository nutzt die reguläre CLI von Lumen. Sein Layout verwendet Lumen-Navigationskomponenten und die gemeinsame Prism-Identität, die auch von der Omnitron Console genutzt wird.

## Der Build-Pfad {#the-build-path}

1. Der native Xec-Task `build` führt Lumen aus und überprüft anschließend die ausgegebenen Routen. `lumen.config.ts` deklariert die Dokument- und Seitenverzeichnisse, das SSR-Layout, die gemeinsame Island-Registry und den Client-Einstiegspunkt.
2. Lumen parst den Korpus, löst öffentliche Routen auf und prüft interne Links sowie Anker.
3. Die Projektion für die öffentliche Zielgruppe liefert HTML, Suche und Markdown-Exporte.
4. Registrierte React-Beispiele werden während des Builds mit dem Seitenkontext gerendert, einschließlich Lazy-Modulen. Vite bündelt den deklarierten Client-Einstiegspunkt; `LumenShell` hält die statische Vorschau sichtbar, bis der interaktive Ersatz übernommen wird.
5. Die fertiggestellte Generation ersetzt die vorherige Ausgabe, nachdem ihr vollständiges Inventar geschrieben wurde. Schlägt eine Inhaltsprüfung fehl, bleibt die vorherige Generation erhalten.

Zum Lesen oder Durchsuchen dieses statischen Handbuchs ist kein Anwendungs-RPC erforderlich.

Build-, Prüf-, Vorschau-, Entwicklungs- und Korpus-Export-Befehle laden denselben ausführbaren Projektgraphen, einschließlich `import.meta.glob` und Raw-Source-Importen. Programmatische Integrationen verwenden `withLumenProject(root, async ({ config, build }) => { ... })` und schließen ihre Arbeit ab, bevor dieser Callback zurückkehrt.

Vite kompiliert die vertrauenswürdige Konfiguration, das Layout und den Renderer gemeinsam. Lokale Komponenten und importierte Pakete teilen sich die React-Peer-Dependencies des Projekts. Lumen hält kompilierte Servermodule während Builds und beim Start der Vorschau im Arbeitsspeicher, einschließlich Lazy-Importen. Dadurch entfällt ein Schreibvorgang pro JavaScript-Chunk. Veröffentlichte Dateien, das Inventar und der Vorschau-Snapshot benötigen weiterhin Speicherplatz auf dem Datenträger.

Browser-Ressourcen gelangen über `clientEntry`, `stylesheets` oder `publicDir` in den Build. CSS, das vom Server-Layout oder von registrierten Beispielen importiert wird – einschließlich der zugehörigen relativen Schriftarten und Bilder –, fließt in dieselbe verifizierte Ausgabegeneration ein. Der Compiler bewahrt Lazy-Modulgrenzen, sodass eine verzögerte Browser-Komponente beim Erstellen einer unabhängigen statischen Vorschau nicht ausgewertet wird. Serverseitige JavaScript-Importe von Ressourcen-URLs erfordern Inline-Assets oder explizite öffentliche URLs; widersprüchliche ausgegebene Dateien lassen den Build fehlschlagen.

### Die vom Browser verwendete Schriftart vorab laden {#client-asset-url}

Angenommen, ein Client-Stylesheet verweist auf `./book.woff2` und diese Datei liegt neben Ihrem Layout-Modul. Der Client-Build kann sie mit einem Content-Hash umbenennen. Fragen Sie im Server-Layout `clientAssetUrl` nach der ausgegebenen URL, damit Preload und Stylesheet dieselbe Datei anfordern.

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

Dieser Nachschlagevorgang gibt keine neuen Dateien aus. Die URL enthält bereits das Deployment-Präfix. Lassen Sie den Preload weg, wenn die Binärdatei geinlinet wurde, die Quelle auf mehrere Ausgaben abgebildet wird, die Datei fehlt oder der Client über keine Build-Metadaten verfügt. Filtern Sie im Netzwerk-Panel des Browsers nach `woff2` und prüfen Sie, ob Preload und CSS bei einem Kaltaufruf dieselbe Anfrage teilen.

Bei identischen Server- und Client-Stylesheets im selben Asset-Verzeichnis kann Lumen eine einzige URL an beiden Positionen wiederverwenden. Das Beibehalten beider Links bewahrt die Kaskade. Unterschiedliche Verzeichnisse können relative URLs unterschiedlich auflösen, sodass diese Ressourcen getrennt bleiben.

Lumen erfasst beim Rendern einer Seite außerdem den [Theme-Initialisierer](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr) und die [Seitenleisten-Positionierung](../frontend/prism/components.md#sidebar-position) von Prism. Keines von beiden benötigt ein zweites Website-Skript.

### Eine vollständige Generation ersetzen {#replace-generation}

Die Veröffentlichung speichert ein kleines Wiederherstellungsjournal, bevor die vorherige Ausgabe verschoben wird. Nach einer Unterbrechung überprüft der nächste Build- oder Serve-Vorgang Eigentümerschaft und Datei-Hashes, bevor die vollständige neue Generation beibehalten oder die vollständige vorherige wiederhergestellt wird. `lumen serve` hält einen verifizierten Snapshot bis zum Herunterfahren vor; starten Sie den Befehl neu, um einen späteren Build in der Vorschau anzuzeigen. Richten Sie während eines erneuten Builds keinen anderen Entwicklungsserver auf das veränderliche Ausgabeverzeichnis. Dabei handelt es sich um einen wiederherstellbaren Verzeichnisaustausch auf einem lokalen macOS- oder Linux-Dateisystem mit einer kurzen Umbenennungslücke; die Veröffentlichung unter Windows wird nicht unterstützt.

## Was interaktiv ist {#what-is-interactive}

- Die Kopfzeile öffnet den lokalen Suchdialog von Lumen.
- Reguläre Prism-Beispiele enthalten ihre initiale Vorschau und den Quellcode im statischen HTML. Ihre Steuerelemente werden aktiviert, sobald die Handler bereit sind. Sofortige Beispiele lassen das asynchrone Laden bis zur äußeren Grenze von Lumen vordringen, die die vollständige statische Vorschau beibehält; sie ersetzen diese nicht durch einen Ladeplatzhalter. Beispiele, die reine Browser-Bibliotheken erfordern, bieten explizit **Beispiel laden** an, anstatt während des Builds stillschweigend fehlzuschlagen.
- Der [Lumen-Architektur-Explorer](./architecture.md#explore-the-pipeline) zeigt reproduzierbare Compiler- und Korpus-Ausgaben sowie eine echte lokale React-Interaktion unter Verwendung derselben Prism-Beispiel-Registry.
- Der API-Index filtert die generierten öffentlichen Symbole nach Paket, Importpfad und Art.
- Der Leitfaden für Autoren führt bearbeitbares JavaScript in einem begrenzten QuickJS-Worker aus und rendert ein Mermaid-Diagramm mit der echten Browser-Engine.
- Typannotationen und mathematischer Formelsatz werden während des Builds generiert und bleiben ohne JavaScript lesbar.
- Das Theme-Menü bietet Hell, Dunkel und System. Es merkt sich den ausgewählten Modus; System folgt Änderungen der Betriebssystemeinstellung. Gemeinsame Farb-Tokens werden angewendet, bevor der Client gemountet wird, und PrismProvider übernimmt Live-Theme-Aktualisierungen.
- Das Signet in der Kopfzeile entfaltet sich beim Überfahren mit der Maus oder bei Tastaturfokus und kehrt anschließend zurück. Wenn reduzierte Bewegung angefordert ist, bleibt es statisch.
- Das API-Inventar wird nur abgerufen, wenn sein Island auf der Seite vorhanden ist.
- Der aktive Abschnitt folgt dem Dokument auf Desktop- und Mobilgeräten. Brotkrumen verlinken auf veröffentlichte übergeordnete Seiten. Auf schmalen Bildschirmen öffnet **Auf dieser Seite** die Abschnittslinks und den Markdown-Export. Seiten ohne Abschnitte bieten **Seitenoptionen** an.
- „Zurück“ und „Weiter“ folgen dem linken Menü in Lesereihenfolge. Wenn ein Link eine Kategoriegrenze überschreitet, nennt die Richtungszeile die Zielkategorie.
- Navigation und Seiteninhalte bleiben reguläre Links und statisches HTML. Theme- und Suchsteuerelemente werden aktiviert, sobald ihre Client-Handler bereit sind; das Dokument und die Navigation bleiben ohne JavaScript nutzbar.

Das API-Inventar wird aus öffentlichen Paket-Manifesten und TypeScript-Re-Exports generiert. Es prüft, ob jeder Einstiegspunkt über einen Leitfaden verfügt; es beweist nicht, dass für jedes Verhalten ein vollständiges Beispiel existiert.

## Eine Seite für Menschen und Werkzeuge {#a-page-for-people-and-tools}

Die interaktiven Leseformat-Tabs und direkten Markdown-Mirror-Links in diesem Abschnitt erfordern Lumen 0.4.8 oder höher.

Wählen Sie ein Format für den Leitfaden für Autoren. Alle drei Links sind Teil des statischen Dokuments. Verwenden Sie die Pfeiltasten, um zwischen den Tabs zu wechseln, oder Pos1 und Ende, um an den Anfang oder das Ende zu springen.

:::tabs{label="Öffentliche Leseformate"}
:::tab{label="HTML" value="html"}
Nutzen Sie den [Leitfaden für Autoren](./authoring.md), um das Diagramm und den Playground auszuprobieren.
:::
:::tab{label="Markdown" value="markdown"}
Lesen Sie den [Leitfaden für Autoren als Markdown](/de/docs/lumen/authoring.md), um Text und Code weiterzuverwenden.
:::
:::tab{label="Agenten-Index" value="agents"}
Finden Sie öffentliche Dokumente im [Agenten-Index](https://omnitron.dev/llms.txt).
:::
:::

Das folgende Markdown erzeugt diese Gruppe. Fügen Sie mehreren Gruppen auf einer Seite einen gemeinsamen `syncKey` hinzu, wenn dieselbe Auswahl dem Lesenden folgen soll. Geben Sie zusammengehörenden Auswahlmöglichkeiten denselben `value`.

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

Die Migration erfasst das Routen- und Anker-Inventar der zuvor erstellten Website in `migration/url-contract.json`. Die Validierung vergleicht die neue Ausgabe mit diesem Vertrag und prüft interne Links im ausgegebenen HTML, einschließlich Fragmentzielen. Inhaltsänderungen müssen extern nützliche Anker beibehalten oder eine explizite, geprüfte Weiterleitung bereitstellen.

## Wie die interaktiven Leitfäden funktionieren {#interactive-guides}

Die [HTTP-Schritt-für-Schritt-Anleitung](../getting-started/quickstart.md#inside-the-call) verwendet zwei aufgezeichnete Aufrufe aus dem veröffentlichten SDK. Beide gehen an denselben lokalen Titan-Dienst. Nur die vom Client angeforderte Version ändert sich. Die Seite kann die Anfrage, die Antwort und die passenden Kennungen ohne Live-API anzeigen.

Der [Stack-Befehls-Builder](../omnitron/cli.md#inspect-one-stack) formatiert Namen und schreibgeschützte Optionen im Browser. Lumen rendert ein Beispiel auf dem Server und aktiviert die Steuerelemente, sobald Sie diese erreichen. Das Layout verwendet die gemeinsame Prism-Palette, die Überschriftennavigation und die Kopiersteuerelemente. Gemeinsame SSR-Stile werden einmal pro Build mit einem Fingerprint versehen. Gewöhnliche Code-Listings verzichten auf zusätzliche Zeilen-Wrapper, während annotierte Beispiele sie beibehalten.

## Quellcode und Distribution {#source-and-distribution}

Die Website und das Framework sind getrennte Repositories. Lesende können das HTML, das Markdown und den Agenten-Index ohne Konto nutzen. Der Pages-Build lädt Pakete anonym aus der [Omnitron-Registry](../getting-started/package-registry.md) herunter. Er überprüft die Paketmanager-Archive anhand ihrer Lockfiles und prüft gesperrte Paketversionen mit OSV. Nur die akzeptierte statische Ausgabe gelangt zu Pages.

Die CI installiert die veröffentlichten Lumen- und Prism-Versionen aus dem Website-Lockfile und verifiziert anschließend die Dokumentation gegen genau den Omni-Commit, der in `src/data/api-index.json` hinterlegt ist. Dieser Commit darf neuere Plattform-APIs enthalten, muss aber bereits auf GitHub verfügbar sein, bevor die Website gepusht wird. Der API-Index verwendet dieselbe Revision für Deklarations-Links. Eine erfolgreiche lokale Quellcodeprüfung belegt nicht, dass die CI ihn abrufen kann.

Verwenden Sie den regulären Omnitron-SDK-Workflow für einen Entwicklungs-Checkout und veröffentlichte Paketversionen für die Distribution. Ein unveröffentlichter SDK-Kandidat muss explizit qualifiziert werden; ein lokaler Abhängigkeitslink ist kein Nachweis für eine reproduzierbare Registry-Installation. Live-Beispiele müssen mit dem gesperrten Renderer funktionieren.

Siehe [Mitwirken](../community/contributing.md) für den Projekt-Workflow und [Kompatibilität](../reference/compatibility.md) für unterstützte Versionen.


## Siehe auch {#see-also}

- [Lumen-Architektur](./architecture.md)
- [Funktionsfähige Beispiele](./showcase.md)
- [Technischer Vergleich](./comparison.md)
- [Autorenhandbuch](./authoring.md)
