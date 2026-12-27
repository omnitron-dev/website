---
sidebar_position: 12
id: "de/frontend/prism/research"
slug: "/de/docs/frontend/prism/research"
title: "Forschungs-Workspaces"
description: "Wissenschaftliche Dokumente, Block-Bearbeitung und typisierte Wissensgraphen mit einem gemeinsamen MUI-Theme."
locale: "de"
canonicalId: "frontend/prism/research"
canonicalSha256: "8b28710f0d77f855"
---

# Forschungs-Workspaces {#research-workspaces}

Prism stellt unabhängig kombinierbare Komponenten für Forschungsanwendungen bereit:

| Komponente | Import | Zuständigkeit |
| --- | --- | --- |
| `ResearchDocument` | `@omnitron-dev/prism/components/research` | Markdown, Gleichungen, Diagramme, Quell-Metadaten und registrierte interaktive Blöcke rendern |
| `ResearchEditor` | `@omnitron-dev/prism/components/research-editor` | Wissenschaftliche Blöcke bearbeiten und einen exakten Quell-Snapshot liefern |
| `MathInput` | `@omnitron-dev/prism/components/research-editor` | LaTeX visuell direkt vor Ort oder über das zugehörige Quellfeld bearbeiten |
| `KnowledgeGraph` | `@omnitron-dev/prism/components/knowledge-graph` | Entitäten und typisierte Relationen über einen Graphen oder einen durchsuchbaren Index inspizieren |

Importieren Sie für jede Komponente den entsprechenden `styles.css`-Subpath. Rendern Sie die Komponenten innerhalb des Prism-Themes Ihrer Anwendung. Schaltflächen, Suchfelder, Einfügedialoge und Blockmenüs verwenden MUI, sodass Komponenten-Overrides und Locale-Einstellungen der Anwendung auch innerhalb des Workspaces greifen.

`parseResearchMarkdown` erkennt Inline- und Blockgleichungen, ohne einen Gleichungs-Renderer zu laden. Reader und Editor rendern über die in Prism deklarierte KaTeX-Abhängigkeit; der Markdown-Tokenizer wird mit Prism ausgeliefert. Konsumenten müssen keine zweite Renderer-Version überschreiben.

## Ein einheitliches visuelles System {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="de" />

Farben stammen aus `theme.palette`; die Radien für Editor und Graph stammen aus `theme.shape.borderRadius`. Überschreiben Sie diese über das [Prism-Theme](./theme.md), statt globales CSS für `button` oder `input` hinzuzufügen. Die wissenschaftlichen Komponenten stellen außerdem zwei vererbte CSS-Variablen bereit:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

Die erste steuert strukturelle Begrenzungen. Die zweite steuert den Tastaturfokus sowie den Einfügeindikator des Editors. Eine Auswahl ändert die Farbe, ohne das Layout zu verschieben. React-Flow-Knoten, Steuerelemente, Kanten und der durchsuchbare Index erben dieselbe Farbpalette. Native Canvas-Steuerelemente bleiben auf den Graphen beschränkt.

`className` und `sx` ermöglichen eine instanzspezifische Komposition. Die Beschriftungen von Graph und Editor sind konfigurierbar; übergeben Sie ein `labels`-Objekt, um die Steuerelemente zu lokalisieren. Der Slot `renderDetails` eines Graphen kann anwendungsspezifische Revisions- und Verifizierungsinformationen enthalten, ohne Prism an das Backend dieser Anwendung zu koppeln.

## Dokument- und Wissenssemantik getrennt halten {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="de" />

`ResearchEditor` akzeptiert `initialSource`. Der Callback `onChange` liefert einen `ResearchSnapshot`; rufen Sie `getSource()` auf, um die exakte aktuelle Quelle zu erhalten. Die imperative Methode `ResearchEditorHandle.getSnapshot()` liest denselben Zustand aus, einschließlich der zuletzt ausgelieferten Transaktion. Tauschen Sie den React-Key aus, wenn Sie eine andere Fassung laden, oder führen Sie vor dem Ersetzen explizit einen Abgleich mit einem bestehenden Entwurf durch. `readOnly` deaktiviert die Bearbeitung direkt auf der `contenteditable`-Oberfläche.

Registrierte wissenschaftliche Widgets verwenden explizite Typ-/Versionseinträge. Ein Dokument kann keine neuen ausführbaren Widgets autorisieren. Nicht unterstützte Quellblöcke bleiben erhalten, und eine Änderung an der Widget-Registry des Hosts verwirft den Entwurf nicht.

`KnowledgeGraph` erwartet `KnowledgeGraphData` mit stabilen Entitäts- und Relationsidentitäten. Relationen besitzen geordnete Ein- und Ausgabe-Ports: Sie werden nicht zu beliebigen paarweisen Kanten abgeflacht. Die Komponente validiert Referenzen vor der Projektion und begrenzt die angezeigte Nachbarschaft über `visibleBudget`. Ausgelassene Relationen werden explizit gezählt. Das Ziehen ändert visuelle Koordinaten über `onLayoutChange`; es verändert nicht die Wissensrelation.

Kantenrollen werden gemeinsam vermessen und platziert – mit nicht überlappenden Label-Boxen, die zudem Knotengrenzen meiden. Gepunktete Führungslinien erhalten die Zuordnung zu versetzten Labels; wiederholte Rollen werden niemals zusammengeführt. `edgeLabelGap` und `edgeLabelMaxWidth` konfigurieren Abstand und Umbruch. Fit-to-view berücksichtigt die Ausdehnung der Labels. Ein Klick auf eine Linie wählt die Relation aus; Ziehen ändert weiterhin ausschließlich Koordinaten.

Der Host ist für Persistenz, Berechtigungen, Revisionsauswahl und Beweisprüfung zuständig. Eine visuelle Auswahl oder eine gerenderte Gleichung ist kein Beweiszertifikat. Stellen Sie Verifizierungsstatus und Diagnosen vom Host über `renderDetails` und reguläre Prism-Komponenten bereit.

## Gleichungen direkt im Dokument bearbeiten {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="de" />

Inline- und abgesetzte Gleichungen öffnen sich direkt im Dokument. Klicken Sie auf eine Gleichung oder wechseln Sie mit einer Pfeiltaste in eine angrenzende Inline-Gleichung. `Ctrl/Command + Shift + M` fügt eine Inline-Gleichung ein. `Escape` oder `Enter` kehrt zum Dokument zurück; `Shift + Enter` bleibt für MathLive verfügbar. Rand-Pfeiltasten navigieren aus der Formel heraus. Eine abgesetzte Gleichung ohne erreichbaren Textnachbarn erzeugt beim Verlassen einen bearbeitbaren Absatz. Formelbearbeitungen nehmen am Rückgängig-/Wiederherstellen-Verlauf des Dokuments teil – einschließlich Änderungen aus dem LaTeX-Quellfeld.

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

`math.labels` lokalisiert die Steuerelemente des Hosts; `math.locale` wählt die Locale von MathLive aus. MathLive verwendet eine dokumentweite Locale und virtuelle Tastatur. Editoren auf derselben Seite sollten die Locale der Anwendung teilen. Der Host kann Makros, Inline-Shortcuts und Tastaturkürzel über `math.options` konfigurieren. Dies sind initiale, vertrauenswürdige Einstellungen: Mounten Sie das Eingabefeld neu, um sie zu ersetzen. Importierter Dokumenttext liefert niemals ausführbare Konfiguration.

`MathInput` kann auch eigenständig verwendet werden. Übergeben Sie kontrolliertes `value` und `onChange`; die Rückgabe von `false` lehnt die Bearbeitung synchron ab. `onExit` gibt den Fokus an den Host zurück, und `onHistory` delegiert Rückgängig/Wiederherstellen an dessen Transaktionsverlauf. `readOnly`, Labels und Wert bleiben reaktiv. Der Host verwaltet Entwurfsspeicherung und Konfliktlösung.

Die visuelle Engine ist [MathLive](https://mathlive.io/mathfield/guides/integration/), das bei der ersten Bearbeitung geladen wird. Schriftarten sind lokal gebündelt; die Komponente lädt keine CDN-Assets, Audiodateien oder eine Compute-Engine. MUI-Steuerelemente und Tastaturfarben erben das Prism-Theme. Ein Sanitizer bewahrt das mathematische Layout, die bearbeitbare Eingabesenke und lokale SVG-Icons, entfernt jedoch aktives Markup und Verweise auf externe Ressourcen. Schlägt das visuelle Laden fehl, bleibt das LaTeX-Quellfeld nutzbar.

Ein unberührter Block behält seinen exakten Quelltext einschließlich der Zeilenenden bei. Ein bearbeiteter Block wird als Markdown/LaTeX serialisiert; benachbarte unberührte Blöcke bleiben byte-identisch. Nicht unterstützte Mathematik-Metadaten verbleiben im quellerhaltenden Block-Editor. Ein leerer visueller Platzhalter wird explizit als `\placeholder{}` gespeichert. Syntaxfehler bleiben mitsamt ihrem Quelltext sichtbar. Eingabe- und Dokumentlimits weisen eine Änderung atomar zurück, statt einen abgeschnittenen Ausdruck zu speichern.

Dies ist eine Notationsbearbeitung. Sie stellt keine mathematische Äquivalenz her, validiert keinen Beweis und erteilt kein Zertifikat; diese Operationen gehören in den Verifizierungsdienst des Hosts. Längenbegrenzungen begründen keine Laufzeitschranke für beliebiges LaTeX oder vertrauenswürdige benutzerdefinierte Makros.

### Beobachtungs-Badges in Wissensgraphen {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` und `KnowledgeRelation` akzeptieren optionales `badges: readonly KnowledgeBadge[]`.
Jedes Badge besitzt ein `label` und einen optionalen MUI-`tone` (`default`, `info`, `success`, `warning`, `error`).
Canvas und Index rendern dieselben umbrechenden MUI-Chips; der Badge-Text wird in der Indexsuche berücksichtigt.
Das Aktualisieren von Beobachtungen bewahrt Objektidentität, Auswahl und Inzidenzstruktur.

Badges sind vom Host bereitgestellte Beobachtungen. Prism leitet aus einer Farbe, einer Relation oder einem erfolgreichen Layout weder Beweisgültigkeit noch Aktualität von Abhängigkeiten ab. Halten Sie unabhängige Dimensionen getrennt – beispielsweise `Judgment verified` und `Review dependencies` – und bewahren Sie im Inspektor die exakte Beobachtungsidentität.
