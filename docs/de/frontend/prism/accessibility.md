---
id: "de/frontend/prism/accessibility"
slug: "/de/docs/frontend/prism/accessibility"
title: "Barrierefreiheit"
description: "Sehschwächen-Simulation, Tastaturinteraktion und barrierefreie Komposition mit Prism."
locale: "de"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "caa8a2526259d517"
---

# Barrierefreiheit {#accessibility}

Der Accessibility-Subpath von Prism exportiert Werkzeuge zur **Sehschwächen-Simulation**:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` und
`VISION_MODE_OPTIONS`. Allgemeine Hilfsfunktionen für ARIA, Skip-Links, Fokus und Tastatur
befinden sich unter `@omnitron-dev/prism/core` (`SkipLink`, `srOnly`, `focusVisibleStyles`,
`announceToScreenReader`, `ARIA_LABELS`, `generateAriaId`,
`combineAriaDescribedBy`, `getAriaExpanded`, `handleListKeyDown` und
`useOverlayFocusReturn`). Die Barrierefreiheit von Komponenten hängt zudem von den Beschriftungen,
der Semantik und dem Fokusverhalten ab, die von der Anwendung bereitgestellt werden.

## Farbwahrnehmung simulieren {#simulate-colour-perception}

```tsx
import {
  VisionModeProvider, useVisionMode, VISION_MODE_OPTIONS,
  type VisionMode,
} from '@omnitron-dev/prism/accessibility';

function VisionSelector() {
  const { mode, setMode } = useVisionMode();
  return (
    <label>
      Vision simulation
      <select value={mode} onChange={(event) => setMode(event.target.value as VisionMode)}>
        {VISION_MODE_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </label>
  );
}

export function Preview() {
  return (
    <VisionModeProvider defaultMode="normal" disablePersistence>
      <VisionSelector />
      <p>Review your application controls in each mode.</p>
    </VisionModeProvider>
  );
}
```

Die Modi sind `normal`, `protanopia`, `deuteranopia`, `tritanopia` und
`achromatopsia`. Der Hook stellt außerdem `toggle`, `reset` und `isFiltered` bereit.
Der Provider installiert SVG-Filter und wendet den ausgewählten Modus global an.
Verwenden Sie ihn in einer Entwicklungs- oder Vorschauoberfläche mit einer sichtbaren Zurücksetzen-Schaltfläche.

| Provider-Option | Bedeutung |
| --- | --- |
| `defaultMode` | Anfangsmodus, sofern keine gespeicherte Einstellung Vorrang hat |
| `storageKey` | Persistenzschlüssel; standardmäßig `prism-vision-mode` |
| `disablePersistence` | Startet, ohne die gespeicherte Einstellung zu lesen oder zu schreiben |
| `attributeName` | Attribut für den Filter; standardmäßig `data-vision` |

Die Simulation hilft dabei, rein farbabhängige Unterscheidungen zu erkennen. Sie misst
jedoch keine Kontraste, belegt keine Konformität und ersetzt weder Tastaturtests noch
Tests mit assistiven Technologien.

## Barrierefreie Bildschirme zusammenstellen {#compose-accessible-screens}

| Bereich | Verantwortung der Anwendung |
| --- | --- |
| Reine Icon-Aktionen | Vergeben Sie einen eindeutigen barrierefreien Namen wie `aria-label`; nutzen Sie [`iconFocusRingProps`](./theme.md#mixins) für kompakte kreisförmige Icon-Fokusringe |
| Eingabefelder | Verknüpfen Sie Beschriftungen und Beschreibungen; verbinden Sie Validierungsfehler mit dem jeweiligen Feld |
| Dialoge und Drawer | Überprüfen Sie den initialen Fokus, das Escape-Verhalten und die Fokuswiederherstellung; temporäre `Drawer` verknüpfen `aria-labelledby` automatisch mit dem sichtbaren `title`, unterstützen ein lokalisiertes `closeLabel`, erzwingen eine `44 × 44` px große Schließen-Schaltfläche und akzeptieren ein geordnetes `fallbackFocusRef`-Array über `useOverlayFocusReturn` (inklusive Prüfung von `visualViewport`, abschneidenden Scroll-Containern und Sticky-Überlappungen) |
| Tabellen & Vergleiche | Bewahren Sie Überschriften; legen Sie den Sortierstatus offen, lokalisieren Sie `AdminDataTable`-Kontrollkästchen über `selectionLabels`, übergeben Sie `viewportRef`, wenn ein Zeilendetail-Drawer über Aktualisierungen oder leere Zustände hinweg einen dauerhaften Fokus-Fallback benötigt, liefern Sie stabile Zeilenschlüssel (`rowKey` oder `row.id`), damit `AdminDataTable` den Tastaturfokus bei `refreshing`-Hintergrundaktualisierungen (einschließlich innerhalb aufgeklappter Detailzeilen mit Schlüssel) und Seitenwechseln (einschließlich leer werdender Seiten) beibehält, verlassen Sie sich auf das automatische horizontale Einblenden abgeschnittener `:focus-visible`-Steuerelemente und das Umbrechen von Sammelaktionen bei 200 % Textgröße, und nutzen Sie [`ComparisonScale`](./components.md#table) für numerische Vergleiche mit gemeinsamem Wertebereich |
| Interaktive Ziele & deaktivierte Steuerelemente | Breadcrumb-Links erzwingen `24 × 24` px große Klickziele; scrollbare `Tabs` verwenden nach innen versetzte Fokusrahmen (`outlineOffset: -4`) und brechen eine verzögerte Fokuswiederherstellung beim Schließen ab, wenn der Fokus anderweitig verschoben wird; `ConfirmDialog` verschiebt den Fokus auf `[role="dialog"]`, wenn `busy` oder `disabled` die fokussierte Aktionsschaltfläche deaktiviert, sodass `Escape` innerhalb des Dialogs bleibt; `FilterToolbar` stellt `aria-pressed` auf booleschen Chips sowie `<fieldset>`/`<legend>`-Grenzen für numerische Bereiche bereit; `DurationPicker` meldet ungültige Entwürfe über `onValidityChange` und `role="alert"`; nicht verfügbare `Editor`-Symbolleistenaktionen sind tatsächlich deaktiviert und werden in der Tab-Reihenfolge übersprungen; setzen Sie `interactive={false}` auf dekorativen [`MapMarker`](./maps.md#mapmarker)-Beschriftungen, um `inert` anzuwenden |
| Asynchrone Ergebnisse | Stellen Sie Lade-, Leer- und Fehlerzustände bereit; kündigen Sie relevante Änderungen an |
| Statusfarben | Ergänzen Sie Farben stets durch Text oder eine eindeutige Icon-Form |
| Bewegung | Berücksichtigen Sie Präferenzen für reduzierte Bewegung (`FormAlert` `autoScroll` wechselt zu `'instant'` und temporäre `Drawer` verwenden `transitionDuration={0}` bei `prefers-reduced-motion: reduce`) |

Beginnen Sie mit der Semantik des zugrunde liegenden Steuerelements. Vermeiden Sie es,
einen Button durch ein anklickbares `div` zu ersetzen. Eigene Renderer und Slots können
die von einer Standardkomponente bereitgestellte Semantik entfernen; testen Sie daher
immer die endgültige Komposition.

## Menüs und Popovers {#menus-and-popovers}

Unter `createPrismTheme` oder `PrismProvider` geben Menüs, Select-Dropdowns und
Popovers Zeigereingaben frei, sobald `open` auf `false` wechselt. Ihre
Ausblendeanimation läuft im DOM eventuell noch zu Ende, doch der nächste Klick auf ein
benachbartes Steuerelement wirkt sofort. Geöffnete Overlays behalten das Click-Away-Verhalten,
die Tastaturnavigation und die Fokuswiederherstellung von MUI bei. Das Schließen eines Menüs
innerhalb eines Dialogs belässt den übergeordneten Dialog modal.

Lassen Sie den Auslöser eingehängt (mounted) und geben Sie ihm einen barrierefreien Namen.
Nutzen Sie das native Escape- und Fokuswiederherstellungsverhalten; dessen Deaktivierung zum
Ausgleich einer Animation kann Tastaturnutzer aussperren. `Select`, `TextField` (mit
`select`), `Field.Select`, die Einheitenauswahl von `DurationPicker` sowie Tabellen-Paginierungsmenüs
in Prism setzen zudem den wandernden Menüfokus bei schnellem Escape + erneutem Öffnen auf die
ausgewählte Option zurück, ohne das Feld neu einzuhängen. In `AdminDataTable` wird jedes geöffnete,
über ein Portal gerenderte Zeilen-pro-Seite-Menü sofort geschlossen, wenn ein Lesevorgang es
unterbricht. Wo eine Interaktion ein sofortiges visuelles Entfernen erfordert, akzeptiert das aus
`@omnitron-dev/prism/ui` exportierte MUI-`Menu` die Angabe `transitionDuration={{ exit: 0 }}`
über seine reguläre öffentliche API.

Testen Sie den ersten Klick nach einer Auswahl, das sofortige erneute Öffnen, Escape gefolgt
von Tab sowie Menüs innerhalb von Dialogen. Ein Test, der einen blockierten Klick bis zum
Ende einer Animation wiederholt, kann einen verlorenen ersten Klick verdecken.

## Überprüfungsschleife {#verification-loop}

Navigieren Sie durch einen repräsentativen Bildschirm ausschließlich mit Tab, Umschalt+Tab,
Eingabetaste, Leertaste und Escape. Prüfen Sie den sichtbaren Fokus in beiden Themes und testen
Sie anschließend Zoom sowie einen schmalen Viewport. Führen Sie die Suite
`pnpm -F @omnitron-dev/prism test:a11y` des Repositorys für dessen Testanwendung aus und
ergänzen Sie Prüfungen für Ihre eigenen Bildschirme. Lesen Sie
[React-Tests](../../testing/react.md) für Beispiele auf Komponentenebene.
