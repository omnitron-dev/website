---
sidebar_position: 12
id: "de/frontend/prism/research"
slug: "/de/docs/frontend/prism/research"
title: "Forschungsarbeitsbereiche"
description: "Wissenschaftliche Dokumente, Block-Bearbeitung und typisierte Wissensgraphen mit einem gemeinsamen MUI-Theme."
locale: "de"
canonicalId: "frontend/prism/research"
canonicalSha256: "4ec683dfd0b30f75"
---

# Forschungsarbeitsbereiche {#research-workspaces}

Prism stellt unabhängig kombinierbare Komponenten für Forschungsanwendungen bereit:

| Komponente | Import | Zuständigkeit |
| --- | --- | --- |
| `ResearchDocument` | `@omnitron-dev/prism/components/research` | Markdown, Gleichungen, Diagramme, Quell-Metadaten und registrierte interaktive Blöcke rendern |
| `ResearchEditor` | `@omnitron-dev/prism/components/research-editor` | Wissenschaftliche Blöcke bearbeiten und einen exakten Quell-Snapshot liefern |
| `MathInput` | `@omnitron-dev/prism/components/research-editor` | LaTeX direkt visuell an Ort und Stelle oder über das Quellfeld bearbeiten |
| `KnowledgeGraph` | `@omnitron-dev/prism/components/knowledge-graph` | Entitäten und typisierte Relationen über einen Graphen oder einen durchsuchbaren Index inspizieren |

Importieren Sie für jede Komponente den entsprechenden `styles.css`-Subpfad. Rendern Sie die Komponenten unter dem Prism-Theme der Anwendung. Schaltflächen, Suchfelder, Einfügedialoge und Blockmenüs verwenden MUI, sodass Komponenten-Overrides und Locale-Einstellungen der Anwendung auch innerhalb des Arbeitsbereichs greifen.

`parseResearchMarkdown` erkennt Inline- und Blockgleichungen, ohne einen Gleichungs-Renderer zu laden. Übergeben Sie `sourceProfile="docusaurus"` an `ResearchDocument` oder `parseResearchMarkdown`, wenn Sie Dokumente rendern, die explizite `{#id}`-Überschriftenanker und mit Namespace versehene `#fragment`-Links deklarieren (das Standardprofil `'research'` behandelt Überschriften wörtlich). Der Reader und der Editor rendern über die von Prism deklarierte KaTeX-Abhängigkeit; der Markdown-Tokenizer wird mit Prism ausgeliefert. Konsumenten müssen keine zweite Renderer-Version überschreiben. Diagramme werden bis zu ihrer natürlichen Breite zentriert und auf schmalen Bildschirmen auf 75 % skaliert, bevor horizontal gescrollt wird; eigene Renderer können dieselbe Größenanpassung über `diagramMediaStyle(viewBox, fit)` und `useDiagramFontRevision(fontFamily)` aus `@omnitron-dev/prism/components/doc-layout` nutzen.

## Ein einheitliches visuelles System {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="de" />

Farben stammen aus `theme.palette`; die Radien von Editor und Graph stammen aus `theme.shape.borderRadius`. Überschreiben Sie diese über das [Prism-Theme](./theme.md), statt globales CSS für `button` oder `input` hinzuzufügen. Die wissenschaftlichen Komponenten stellen außerdem zwei vererbte CSS-Variablen bereit:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

Die erste steuert strukturelle Begrenzungen. Die zweite steuert den Tastaturfokus und den Einfügeindikator des Editors. Eine Auswahl ändert die Farbe, ohne das Layout zu verschieben. React-Flow-Knoten, Steuerelemente, Kanten und der durchsuchbare Index erben dieselbe Palette. Native Canvas-Steuerelemente bleiben auf den Graphen beschränkt.

`className` und `sx` ermöglichen die Komposition pro Instanz. Die Beschriftungen von Graph und Editor sind konfigurierbar; übergeben Sie ein `labels`-Objekt, um deren Steuerelemente zu lokalisieren. Der `renderDetails`-Slot eines Graphen kann anwendungsspezifische Revisions- und Verifizierungsinformationen enthalten, ohne Prism an das Backend dieser Anwendung zu koppeln.

## Dokument- und Wissenssemantik getrennt halten {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="de" />

`ResearchEditor` akzeptiert `initialSource`. Sein `onChange`-Callback liefert einen `ResearchSnapshot`; rufen Sie `getSource()` auf, um den exakten aktuellen Quelltext zu erhalten. Das imperative `ResearchEditorHandle.getSnapshot()` liest denselben Zustand einschließlich der zuletzt ausgelieferten Transaktion. Ersetzen Sie den React-Key, wenn Sie eine andere Ausgabe laden, oder gleichen Sie einen vorhandenen Entwurf vor dem Ersetzen explizit ab. `readOnly` deaktiviert die Bearbeitung direkt auf der Contenteditable-Oberfläche.

Registrierte wissenschaftliche Widgets verwenden explizite Typ-/Versionseinträge. Ein Dokument kann keine neuen ausführbaren Widgets autorisieren. Nicht unterstützte Quellblöcke bleiben erhalten, und eine Änderung der Widget-Registry des Hosts verwirft den Entwurf nicht.

`KnowledgeGraph` erwartet `KnowledgeGraphData` mit stabilen Entitäts- und Relationsidentitäten. Relationen besitzen geordnete Ein-/Ausgabe-Ports: Sie werden nicht zu beliebigen paarweisen Kanten abgeflacht. Die Komponente validiert Referenzen vor der Projektion und begrenzt die angezeigte Nachbarschaft über `visibleBudget`. Ausgelassene Relationen werden explizit gezählt. Das Ziehen ändert visuelle Koordinaten über `onLayoutChange`; es verändert nicht die Wissensrelation.

Kantenrollen werden gemeinsam vermessen und platziert, mit nicht überlappenden Label-Boxen, die auch Knotengrenzen meiden. Gepunktete Führungslinien erhalten die Zuordnung zu verschobenen Beschriftungen; wiederholte Rollen werden niemals zusammengeführt. `edgeLabelGap` und `edgeLabelMaxWidth` konfigurieren Abstand und Umbruch. Die Ansichtsanpassung („Fit-to-view“) schließt die Ausdehnung der Beschriftungen ein. Ein Klick auf eine Linie wählt die Relation aus; Ziehen ändert weiterhin nur Koordinaten. Das Erweitern des Graphen öffnet einen Vollbilddialog, dessen barrierefreier Name vom sichtbaren Graphtitel (`labels.title`) stammt, und das Drücken von Escape oder „Einklappen“ setzt den Tastaturfokus wieder auf die Inline-Schaltfläche zum Erweitern (`labels.expand` / `labels.collapse`).

Der Host ist für Persistenz, Berechtigungen, Revisionsauswahl und Beweisprüfung zuständig. Eine visuelle Auswahl oder eine gerenderte Gleichung ist kein Beweiszertifikat. Stellen Sie den verifizierten Status und Diagnosedaten vom Host über `renderDetails` und reguläre Prism-Komponenten bereit.

## Gleichungen direkt im Dokument {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="de" />

Inline- und abgesetzte Gleichungen öffnen sich direkt im Dokument. Klicken Sie auf eine Gleichung oder wechseln Sie mit einer Pfeiltaste in eine angrenzende Inline-Gleichung. `Ctrl/Command + Shift + M` fügt eine Inline-Gleichung ein. `Escape` oder `Enter` kehrt zum Dokument zurück; `Shift + Enter` bleibt für MathLive verfügbar. Pfeiltasten am Rand navigieren aus der Formel heraus. Eine abgesetzte Gleichung ohne erreichbaren Textnachbarn erzeugt beim Verlassen einen bearbeitbaren Absatz. Formelbearbeitungen nehmen am Rückgängig-/Wiederherstellen-Verlauf des Dokuments teil, einschließlich Bearbeitungen im LaTeX-Quellfeld.

```tsx
<ResearchEditor
  initialSource={source}
  onChange={(snapshot) => saveDraft(snapshot.getSource())}
  math={{
    locale: 'en',
    maxLength: 16_384,
    labels: { field: 'Equation', done: 'Return to document' },
    options: { mathVirtualKeyboardPolicy: 'manual' },
  }}
/>
```

`math.labels` lokalisiert die Steuerelemente des Hosts; `math.locale` wählt die Locale von MathLive aus. MathLive verwendet eine dokumentweite Locale und virtuelle Tastatur. Editoren auf einer Seite sollten die Locale der Anwendung teilen. Der Host kann Makros, Inline-Kürzel und Tastenkombinationen über `math.options` konfigurieren. Dies sind initiale, vertrauenswürdige Einstellungen: Mounten Sie das Eingabefeld neu, um sie zu ersetzen. Importierter Dokumenttext liefert niemals eine ausführbare Konfiguration.

`MathInput` kann auch eigenständig verwendet werden. Übergeben Sie ein kontrolliertes `value` und `onChange`; die Rückgabe von `false` lehnt die Bearbeitung synchron ab. `onExit` gibt den Fokus an den Host zurück, und `onHistory` delegiert Rückgängig/Wiederherstellen an dessen Transaktionsverlauf. `readOnly`, Beschriftungen und `value` bleiben reaktiv. Der Host ist für die Entwurfsspeicherung und Konfliktlösung zuständig.

Die visuelle Engine ist [MathLive](https://mathlive.io/mathfield/guides/integration/) und wird bei der ersten Bearbeitung geladen. Schriftarten sind lokal gebündelt; die Komponente lädt keine CDN-Assets, Audiodateien oder eine Compute-Engine. MUI-Steuerelemente und Tastaturfarben erben das Prism-Theme. Ein Sanitizer erhält das mathematische Layout, die bearbeitbare Eingabesenke und lokale SVG-Icons, während aktives Markup und Verweise auf externe Ressourcen entfernt werden. Falls das Laden der visuellen Darstellung fehlschlägt, bleibt das LaTeX-Quellfeld nutzbar.

Ein unberührter Block behält seinen exakten Quelltext einschließlich der Zeilenenden. Ein bearbeiteter Block wird als Markdown/LaTeX serialisiert; benachbarte unberührte Blöcke bleiben byte-identisch. Nicht unterstützte Math-Metadaten verbleiben im quellerhaltenden Block-Editor. Ein leerer visueller Platzhalter wird explizit als `\placeholder{}` gespeichert. Syntaxfehler bleiben zusammen mit ihrem Quelltext sichtbar. Eingabe- und Dokumentgrenzen lehnen eine Änderung atomar ab, statt einen abgeschnittenen Ausdruck zu speichern.

Hierbei handelt es sich um eine Notationsbearbeitung. Sie stellt keine mathematische Äquivalenz fest, validiert keinen Beweis und vergibt kein Zertifikat; diese Operationen gehören zum Verifizierungsdienst des Hosts. Längenbegrenzungen setzen keine Zeitgrenze für beliebiges LaTeX oder vertrauenswürdige benutzerdefinierte Makros.

### Beobachtungs-Badges in Wissensgraphen {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` und `KnowledgeRelation` akzeptieren optionales `badges: readonly KnowledgeBadge[]`. Jedes Badge besitzt ein `label` und einen optionalen MUI-`tone` (`default`, `info`, `success`, `warning`, `error`). Canvas und Index rendern dieselben umbrechenden MUI-Chips; der Badge-Text wird in der Indexsuche berücksichtigt. Das Aktualisieren von Beobachtungen erhält Objektidentität, Auswahl und Inzidenzstruktur.

Badges sind vom Host bereitgestellte Beobachtungen. Prism leitet weder die Gültigkeit eines Beweises noch die Aktualität von Abhängigkeiten aus einer Farbe, einer Relation oder einem erfolgreichen Layout ab. Halten Sie unabhängige Dimensionen getrennt, zum Beispiel `Judgment verified` und `Review dependencies`, und bewahren Sie die exakte Beobachtungsidentität im Inspektor.
