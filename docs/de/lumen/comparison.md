---
id: "de/lumen/comparison"
slug: "/de/docs/lumen/comparison"
title: "Technischer Vergleich von Lumen"
description: "Vergleichen Sie Lumen mit anderen Dokumentationssystemen anhand von Autorenmodell, Rendering, Suche und Publikationsanforderungen."
locale: "de"
canonicalId: "lumen/comparison"
canonicalSha256: "218e16b3a5c8c91e"
---

# Technischer Vergleich von Lumen {#lumen-engineering-comparison}

Lumen ist ein Dokumenten-Compiler, ein statischer Publisher und eine optionale Service-Integration innerhalb von Omnitron. Ein sinnvoller Vergleich mit anderen Tools richtet sich darauf, was ausgeführt wird, was Autoren ausdrücken können, wohin Daten fließen und was ein Team warten muss. Ähnliche Funktionen begründen weder einen gemeinsamen Ursprung noch eine architektonische Abhängigkeit.

Dieser Vergleich stützt sich auf die implementierten Paketgrenzen von Lumen sowie auf die verlinkte offizielle Dokumentation der anderen Systeme. Er nimmt keine Bewertung ungemessener Geschwindigkeit, Bundle-Größe oder Sicherheit vor. Docusaurus bezieht sich auf die dokumentierte 3.x-Familie; andere Namen bezeichnen Projekte und stellen keine Aussage über deren jeweils neueste Version dar.

## So lesen Sie diesen Vergleich {#how-to-read-the-comparison}

**Implementiert** bedeutet, dass ein vorhandener Mechanismus in den öffentlichen Einstiegspunkten und der Implementierung von Lumen nachweisbar ist. **Integration** bedeutet, dass die Host-Anwendung ihn zusammenführen, konfigurieren oder verifizieren muss. **Fehlender Workflow** bedeutet, dass die aktuelle Lumen-Konfiguration und die CLI die End-to-End-Funktion nicht bereitstellen. Ein vertrauter Typname oder ein Konfigurationsfeld macht aus einer Integrationsaufgabe noch keinen fertigen Workflow.

| Kriterium | Aktuelle Grenze von Lumen |
| --- | --- |
| Rendering und Islands | **Implementiert:** statisches HTML plus registrierte React-Islands unter einem gemeinsamen Context mit Triggern für Load, Idle, Sichtbarkeit und Interaktion |
| Authoring und Inhaltsvalidierung | **Implementiert:** Markdown/PDX-AST, literale Widget-Props, Routen-/Link-/Ankerprüfungen und konfigurierbare Gates. **Integration:** Verhaltensprüfung und Kompilierung importierender Beispiele |
| Typisierung | **Implementiert:** typisierter AST / typisierte Konfiguration, öffentliche Bezeichner-Unions und opt-in Twoslash. **Einschränkung:** Code-Fences werden nicht automatisch gegen installierte SDKs typgeprüft |
| Suche und Datenschutz | **Implementiert:** lokale Pagefind-Ausgabe aus der öffentlichen Projektion. **Integration:** Host-Zugriffsregeln, Cache-Richtlinie und etwaige zusätzliche Provider |
| Lokalisierung und Versionen | **Implementiert:** Locale-Metadaten und Prüfungen auf veraltete Übersetzungen. **Fehlender Workflow:** automatisches Locale-/Versions-Routing, Release-Snapshots und Selektoren. **Ab 0.4.13:** Pagefind indexiert jedes Dokument unter seiner kanonischen Locale. Die serverseitige Suche erzwingt ihre Locale-Option noch nicht |
| Interaktive Demonstrationen | **Implementiert:** registrierte Komponenten und isolierte QuickJS-Ausführung. **Integration:** Kopplung von Quelle und Vorschau, SSR-Kompatibilität und Browser-Tests in der Website |
| Erweiterungskontrolle | **Implementiert:** benutzerdefinierte Gates, vertrauenswürdiges Layout, Island-Registry sowie getrennte Parser- und Renderer-APIs. **Integration:** Wartung und Qualifizierung dieser Erweiterungen |
| Deployment und Nachweise | **Implementiert:** statische Publikation und separate PDF-/Typ-Exporte. **Integration:** Hosting, authentifizierte Titan-Services, reproduzierbare Abhängigkeitsinstallation und Artefaktverifizierung |

Der [Architekturleitfaden](./architecture.md) benennt die Quellgrenzen hinter diesen Aussagen. Das [Showcase](./showcase.md) zeigt tatsächliche Interaktionen statt bloßer Funktionsabzeichen.

## Rendering- und Komponentenmodelle {#rendering-and-component-models}

| System | Dokument- und Rendering-Modell | Konsequenz für eine interaktive Referenz |
| --- | --- | --- |
| Lumen | Typisierter Markdown/PDX-Baum, statische Publikation, explizite React-Island-Registry | Autoren übergeben Daten an freigegebene Komponenten; die Website besitzt den Komponentencode und die Aktivierung |
| Docusaurus 3 | MDX wird zu React-Komponenten kompiliert; Node-Plugins und das React-Theme kommunizieren über die Build-Pipeline | Eine React-Dokumentationsanwendung mit MDX-Komponenten-Scope und Theme-Anpassung. [MDX](https://docusaurus.io/docs/markdown-features/react), [Architektur](https://docusaurus.io/docs/advanced/architecture) |
| Astro Starlight | Astro rendert Komponenten standardmäßig zu HTML; `client:*`-Direktiven schalten Komponenten für Browser-Verhalten frei | Eine direkte Lösung für ein überwiegend statisches Dokument mit ausgewählten interaktiven Bereichen, einschließlich React über die zugehörige Integration. [Astro Islands](https://docs.astro.build/en/concepts/islands/) |
| Fumadocs | Inhaltsquellen speisen Core und UI; Fumadocs MDX wandelt Dokumente in React-Komponenten und strukturierte Daten um | Dokumentation lässt sich in einem gewählten React-Framework zusammenstellen. Die aktuelle Dokumentation bietet mehr als nur eine reine Next.js-Integration. [Einführung](https://www.fumadocs.dev/docs), [MDX](https://www.fumadocs.dev/docs/mdx) |
| VitePress | Markdown wird als Vue-Single-File-Component verarbeitet; statische Bereiche werden aus dem initialen Seiten-JavaScript herausoptimiert und bei der Hydration übersprungen | Verwendung von Vue-Komponenten und seiteninterner Logik unter Berücksichtigung der SSR-Kompatibilität. React-Islands sind nicht das dokumentierte Komponentenmodell. [Vue in Markdown](https://vitepress.dev/guide/using-vue) |
| Rspress | Rspack-basierte statische Dokumentation mit React und MDX | Verwendung von React-Komponenten in Dokumenten sowie des bereitgestellten Theme- und Build-Erweiterungsmodells. [Einführung](https://rspress.rs/guide/start/introduction) |
| Mintlify | MDX-Seiten können benutzerdefinierte JSX/TSX-Komponenten und Client-State enthalten | Die dokumentierte Komponentenumgebung unterliegt Einschränkungen: injizierte Hooks, konfigurierte Drittanbieterpakete, keine Default-Exports, keine dynamischen Imports oder `React.lazy`. [React-Komponenten](https://www.mintlify.com/docs/customize/react-components) |
| Quarto | Markdown und ausführbare Codezellen erzeugen Dokumente und Websites | Der zentrale Authoring-Workflow verbindet Fließtext mit Berechnungen; nutzen Sie die interaktiven Ausgabemechanismen für die gewählte Sprache bzw. Runtime. [Ausführungsoptionen](https://quarto.org/docs/computations/execution-options.html), [Websites](https://quarto.org/docs/websites/) |
| MyST | MyST Markdown und Notebooks bilden ein strukturiertes Dokumentmodell; Web-Themes bieten Buch-/Artikel-Leseerlebnisse | Bewerten Sie den Aufbau wissenschaftlicher Dokumente und die Wiederverwendung von Notebooks neben der Theme-Anpassung. Dies bezieht sich auf die MyST CLI, nicht allein auf den separaten Sphinx-Parser. [Übersicht](https://mystmd.org/guide), [Themes](https://mystmd.org/guide/website-templates) |

Sowohl Lumen als auch Astro legen explizite Aktivierungsgrenzen offen, sind jedoch eigenständige Implementierungen mit unterschiedlichen Konfigurations- und Erweiterungs-APIs. Der gemeinsame React-Context von Lumen ist wichtig, wenn mehrere Prism-Steuerelemente dasselbe Theme oder denselben Provider benötigen. Das dokumentierte Modell von Astro unterstützt zudem unabhängige Komponenten und mehrere UI-Frameworks. Keine der beiden Beobachtungen begründet eine allgemeingültige Performance-Aussage.

## Authoring, Validierung und Typisierung {#authoring-validation-and-typing}

Die Dokumentquelle von Lumen besteht aus strukturierten Daten. PDX erlaubt literale Props für registrierte Widgets, während ein reguläres TypeScript-Modul deren vertrauenswürdige Implementierung enthält. Das grenzt ein, was ein Dokument ausführen kann, und bedeutet auch, dass beliebige MDX-Imports und JavaScript-Ausdrücke keine unmittelbar einsetzbare Authoring-Funktion sind. Die Gates der CLI decken definierte Beziehungen und ausgewählte Quellverträge ab; `codeExamplesGate` kompiliert keine Snippets. Siehe [Was Prüfungen belegen](./architecture.md#what-checks-prove).

Docusaurus und Rspress stellen das React/MDX-Authoring in den Mittelpunkt. Docusaurus unterstützt Imports und einen globalen Komponenten-Scope; Rspress dokumentiert Markdown, MDX und React-Komponenten als Teil seines Authoring-Modells. Dies ist nützlich, wenn Autoren UI-Code zusammen mit Fließtext pflegen. Die Integration muss dennoch festlegen, wie importierter Code typgeprüft und ausgeführt wird. [Docusaurus MDX](https://docusaurus.io/docs/markdown-features/react), [Rspress-Leitfaden](https://rspress.rs/guide/start/introduction).

Starlight akzeptiert Markdown mit erforderlichen Seiten-Metadaten und bietet MDX oder Markdoc mit der jeweiligen Syntax. Der Plugin-Katalog weist separat einen Community-Link-Validator und eine TypeDoc-Integration aus. Setzen Sie schemakonforme Metadaten nicht mit Quell- oder API-Korrektheit gleich. [Authoring](https://starlight.astro.build/guides/authoring-content/), [Plugins](https://starlight.astro.build/resources/plugins/).

Fumadocs MDX stellt typisierte Content-Collections bereit. Collection-Schemas validieren Frontmatter oder Metadaten, einschließlich zu Standard Schema kompatibler Validatoren. Dies ist eine sinnvolle Abgrenzung gegenüber der bloßen Typisierung der Website-Konfiguration. Es belegt jedoch noch nicht, dass sich ein Codebeispiel wie beschrieben verhält. [MDX](https://www.fumadocs.dev/docs/mdx), [Collection-Schemas](https://www.fumadocs.dev/docs/mdx/collections).

Die Vue-Kompilierung von VitePress erlaubt Template-Ausdrücke, Direktiven und Komponentenlogik in Markdown. Mintlify unterstützt wiederverwendbare React-Komponenten innerhalb seiner dokumentierten MDX-Einschränkungen. Testen Sie bei beiden genau die Authoring-Funktionen und Abhängigkeiten, die Ihre Beispiele benötigen, statt von uneingeschränkter JavaScript-Unterstützung auszugehen. [VitePress](https://vitepress.dev/guide/using-vue), [Mintlify](https://www.mintlify.com/docs/customize/react-components).

Die ausführbaren Zellen von Quarto stellen Steuerungen für Auswertung und Ausgabe bereit. Das wissenschaftliche Authoring von MyST umfasst strukturierte Metadaten, Zitationen und Querverweise. Dies ist wertvoll, wenn eine Publikation einen rechnergestützten oder wissenschaftlichen Nachweis benötigt. Lumen verfügt über mathematische Objekte, KaTeX und einen Typst-Export, jedoch über keine integrierte Jupyter-/Knitr-Pipeline und keinen Beweisassistenten. [Quarto-Ausführung](https://quarto.org/docs/computations/execution-options.html), [Wissenschaftliche MyST-Dokumente](https://mystmd.org/guide/quickstart-myst-documents).

Trennen Sie bei jedem System vier Prüfungen voneinander: Dokumentsyntax, Metadatenschema, Beispielkompilierung und Beispielverhalten. TypeScript-Deklarationen für eine Bibliothek sichern nicht automatisch alle vier ab. Ein guter Einführungstest umfasst einen absichtlich defekten Link, ein ungültiges Feld, einen falschen Import und eine fehlerhafte Assertion und hält anschließend fest, welche Ebene welchen Fehler abfängt.

## Suche und Datenschutz {#search-and-privacy}

| System | Dokumentierter Suchpfad | Zu validierende Entscheidung |
| --- | --- | --- |
| Lumen | Pagefind-Index und Assets, erstellt aus der anonymen Projektion | Testen Sie Relevanz, Shard-Downloads und jeden veröffentlichten Export; die authentifizierte serverseitige Suche ist ein eigener Pfad |
| Docusaurus 3 | Algolia DocSearch, Typesense, Community-Plugins für lokale Suche oder eine benutzerdefinierte Suchkomponente | Wählen Sie den Provider bewusst aus; er ist nicht von Natur aus auf SaaS beschränkt. [Suche](https://docusaurus.io/docs/search) |
| Starlight | Standardmäßig Pagefind; optionales Algolia-DocSearch-Plugin | Lokale Indexierung ist hier bereits eine Standardoption. [Websitesuche](https://starlight.astro.build/guides/site-search/) |
| Fumadocs | Integrierte Serversuche oder ein statisch exportierter Index, der über den statischen Client genutzt wird; weitere Provider sind verfügbar | Im statischen Modus wird der exportierte Index heruntergeladen, sodass die Korpusgröße den Client-Aufwand beeinflusst. [Integrierte Suche](https://www.fumadocs.dev/docs/headless/search/orama) |
| VitePress | MiniSearch im Browser mit dem lokalen Provider; Algolia und weitere Integrationen stehen als Alternativen zur Verfügung | Bewerten Sie Tokenisierung, Relevanz und die Größe des heruntergeladenen Index. [Suche](https://vitepress.dev/reference/default-theme-search) |
| Rspress | Integrierte Volltextsuche mit FlexSearch | Prüfen Sie den erzeugten Index sowie etwaige benutzerdefinierte Sucherweiterungen. [Einführung](https://rspress.rs/guide/start/introduction) |
| Mintlify | Verwaltete Dokumentationssuche mit konfigurierbarem Ranking, Ausschluss und Ergebnisdarstellung | Prüfen Sie Service-Konfiguration und Zugriffsregeln. Das Ausschließen einer Seite aus der Suche macht sie nicht unzugänglich. [Suche](https://www.mintlify.com/docs/optimize/search) |
| Quarto | Standardmäßig lokal erstellter Volltextindex; optional gehostetes Algolia | Bewerten Sie die Auslieferung des lokalen Index oder den gewählten externen Dienst. [Websitesuche](https://quarto.org/docs/websites/website-search.html) |
| MyST | Das Suchverhalten hängt von der gewählten Website bzw. dem Theme und dem Deployment ab | Prüfen Sie das Netzwerkverhalten in diesem konkreten Deployment; dieser Vergleich erhebt keine unbelegte Behauptung, dass jedes MyST-Theme eine bestimmte lokale Engine verwendet. [Themes](https://mystmd.org/guide/website-templates), [Deployment](https://mystmd.org/guide/deployment) |

Ein lokaler Index kann die Anfrageverarbeitung im Browser belassen, doch der Host liefert weiterhin Seiten und Assets aus. Analytics, benutzerdefinierte Komponenten und externe Provider können zusätzlichen Netzwerkverkehr verursachen. Umgekehrt lässt sich ein Suchdienst auch selbst hosten. Prüfen Sie die tatsächlichen Anfragen und Deployment-Grenzen; weder „statisch“ noch „lokale Suche“ belegt Vertraulichkeit für alle Inhalte.

## Locales und Versionen {#locales-and-versions}

| System | Etablierter Workflow oder Integrationsgrenze |
| --- | --- |
| Lumen | Locale-Felder und Diagnosen für veraltete Übersetzungen sind vorhanden. Locale-Routen, übersetzte UI, Versions-Snapshots und Selektoren erfordern Anwendungsentwicklung. Validieren Sie die Sprachbehandlung der installierten Pagefind-Version; die Locale-Option für die Server-Suche wird noch nicht erzwungen |
| Docusaurus 3 | Integrierte Konventionen für Übersetzungsdateien sowie versionierte Dokument- und Sidebar-Snapshots. [i18n](https://docusaurus.io/docs/i18n/introduction), [Versionierung](https://docusaurus.io/docs/versioning) |
| Starlight | Integriertes mehrsprachiges Routing, Fallback-Inhalte und RTL-Unterstützung. Der offizielle Katalog führt die Dokumentationsversionierung als Community-Plugin. [i18n](https://starlight.astro.build/guides/i18n/), [Plugins](https://starlight.astro.build/resources/plugins/) |
| Fumadocs | Die Dokumentations-i18n stimmt sich mit dem Host-Framework ab; versionierte Stammordner können sich eine Website teilen oder Versionen nutzen getrennte Deployments. [i18n-Integration](https://www.fumadocs.dev/docs/next/internationalization), [Versionsnavigation](https://www.fumadocs.dev/docs/next/navigation) |
| VitePress | Locale-Verzeichnisse und locale-spezifische Konfiguration sind dokumentiert. Wählen und verifizieren Sie eine Deployment- und Navigationsstrategie für Release-Versionen separat. [Internationalisierung](https://vitepress.dev/guide/i18n) |
| Rspress | Sprachkonfiguration sowie Dokumente und Navigation pro Sprache; Multi-Version-Konfiguration im Standard-Theme und Versionsverzeichnisse. [i18n](https://rspress.rs/guide/basic/i18n), [Multi-Version](https://rspress.rs/guide/basic/multi-version) |
| Mintlify | Navigationsgruppen unterstützen Versionsselektoren und Sprachorganisation. Der Content-Lifecycle und der Übersetzungsprozess erfordern weiterhin eine redaktionelle Richtlinie. [Navigation](https://www.mintlify.com/docs/organize/navigation) |
| Quarto / MyST | Beginnen Sie bei der Publikations- und Hosting-Struktur und qualifizieren Sie dann die erforderlichen Locale-/Versions-URLs, Selektoren und Exporte. Die hier zitierten Website-/Theme-Quellen belegen keinen gleichwertigen schlüsselfertigen Workflow für SDK-Versionen. [Quarto-Websites](https://quarto.org/docs/websites/), [MyST-Deployment](https://mystmd.org/guide/deployment) |

Übersetzungs-Metadaten, übersetzte Oberflächentexte, Locale-Routing und Sprachbehandlung in der Suche sind getrennte Funktionen. Ebenso unterscheidet sich ein Dropdown, das zwei Builds verlinkt, vom Erstellen und Pflegen von Release-Snapshots. Beziehen Sie alte Deep-Links, fehlende Übersetzungen und versionsübergreifende Navigation in eine Erprobung ein.

## Erweiterungskontrolle, Deployment und Nachweisaufwand {#extension-control-deployment-and-evidence-cost}

| Option | Was das Team kontrolliert | Einzuplanender Aufwand |
| --- | --- | --- |
| Lumen | Parser-/Transform-APIs, Korpus-Gates, vertrauenswürdiges React-Layout und Islands; statische Ausgabe oder optionale Titan-Services | Erweiterungen pflegen; jeden Export und jede Interaktion testen; authentifiziertes Hosting und Live-Services explizit konfigurieren |
| Docusaurus 3 | Node-Plugin-Lifecycle, Theme sowie React-/MDX-Komponenten | Plugin-/Theme-Änderungen und Inhalte über alle unterstützten Versionen hinweg qualifizieren. [Architektur](https://docusaurus.io/docs/advanced/architecture) |
| Starlight | Astro-Integration, UI-Overrides sowie offizielle/Community-Plugins | Ausgewählte Plugins und Island-/Framework-Integrationen verifizieren. [Plugin-Modell](https://starlight.astro.build/resources/plugins/), [Islands](https://docs.astro.build/en/concepts/islands/) |
| Fumadocs | Kern-Utilities, UI und Inhaltsquellen innerhalb eines gewählten Frameworks | Framework-Routing/-Rendering, Quell-Schemas und Such-Deployment selbst verantworten. [Einführung](https://www.fumadocs.dev/docs), [Suche](https://www.fumadocs.dev/docs/headless/search/orama) |
| VitePress / Rspress | Dokumentationscode in Vue oder React, Theme-Konfiguration und Build-Erweiterungen | Gewähltes Komponenten-Ökosystem pflegen sowie SSR, Suche und benutzerdefinierte Integrationen verifizieren. [VitePress](https://vitepress.dev/guide/using-vue), [Rspress](https://rspress.rs/guide/start/introduction) |
| Mintlify | Repository-Inhalte, dokumentierte Komponentenerweiterungen und verwaltete Projekteinstellungen | Plattform-Einschränkungen und Service-Konfiguration prüfen; der Quickstart nutzt verwaltetes Deployment sowie Git oder einen Web-Editor. Dies behauptet nicht, dass jede andere Export-/Hosting-Option nicht verfügbar wäre. [Quickstart](https://www.mintlify.com/docs/quickstart), [Komponenten](https://www.mintlify.com/docs/customize/react-components) |
| Quarto | Dokumentquellen, Ausführungsoptionen und Publikationsausgabe | Sprachumgebungen und generierte Ergebnisse reproduzieren; statisches Website-Hosting wird unterstützt. [Ausführung](https://quarto.org/docs/computations/execution-options.html), [Website veröffentlichen](https://quarto.org/docs/websites/) |
| MyST | Dokumentstruktur, Themes sowie statisches oder Anwendungs-Deployment | Gewähltes Theme und Exportpfad verifizieren; die beiden Deployment-Modi weisen unterschiedliche Verhaltensweisen und Betriebsanforderungen auf. [Deployment](https://mystmd.org/guide/deployment) |

Eine eigene Erweiterung verleiht Kontrolle über ihr Verhalten, überträgt aber auch die Verantwortung für Upgrades, Barrierefreiheit und Fehler. Ein verwalteter Service verlagert einen Teil dieser Arbeit an einen Anbieter, führt jedoch einen Servicevertrag ein. Ein statischer Build macht einen Anwendungsserver für den Lesezugriff überflüssig, lässt aber Build-Abhängigkeiten und Client-Assets zur Pflege zurück. Keine Option beseitigt Abhängigkeits- oder Supply-Chain-Risiken.

## Auswahl anhand eines kleinen funktionierenden Korpus {#choose-with-a-small-working-corpus}

Für ein React-SDK-Portal mit etablierten Release-Snapshots und Übersetzungen sollten Sie zuerst die dokumentierten Workflows von Docusaurus und Rspress untersuchen. Für eine überwiegend statische Website mit expliziten Client-Islands und integrierter lokaler Suche ist Starlight ein relevanter Vergleichskandidat. Für Dokumentation, die in eine React-Anwendung eingebettet ist, evaluieren Sie die Quell- und UI-Komposition von Fumadocs. VitePress ist eine relevante Wahl, wenn Team und Beispiele Vue nutzen. Ein verwalteter Publikations-Workflow macht Mintlify einer Evaluierung anhand der erforderlichen Komponenten- und Datengrenzen wert. Quarto und MyST verdienen direkte Erprobungen, wenn Notebooks, Zitationen und wissenschaftliche Exporte im Mittelpunkt der Arbeit stehen.

Lumen ist einen Versuch wert, wenn derselbe Korpus Graph-Prüfungen, Zielgruppenprojektion, mehrere Exporte und kontrollierte React-Demonstrationen innerhalb des Omnitron-Stacks benötigt. Zu den aktuellen Aufwänden gehören der Aufbau von Locale-/Versions-Workflows sowie der Nachweis standortspezifischer Beispiele, des Deployments und des Zugriffsverhaltens. Dies sind technische Einschätzungen auf Basis der oben beschriebenen Mechanismen und keine Behauptungen, dass ein System in jedem Szenario das beste sei.

Verwenden Sie einen repräsentativen Leitfaden, eine defekte Referenz, ein importierendes Beispiel, einen geschützten Abschnitt, eine übersetzte Seite und eine große Suchergebnismenge. Erstellen und deployen Sie diese über den vorgesehenen Pfad jedes Kandidaten. Dokumentieren Sie die Artefakte und den ungelösten Integrationsaufwand zusammen mit Messwerten. Das liefert eine aussagekräftigere Entscheidungsgrundlage als das bloße Zählen von Funktionen.

## Siehe auch {#see-also}

- [Lumen-Architektur und Verifizierung](./architecture.md)
- [Anwendungsfälle und Deployment-Grenzen](./use-cases.md)
- [Funktionierender Showcase](./showcase.md)
- [Autorenleitfaden](./authoring.md)
- [Implementierung dieser Website](./this-site.md)
