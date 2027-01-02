---
id: "de/frontend/prism/accessibility"
slug: "/de/docs/frontend/prism/accessibility"
title: "Barrierefreiheit"
description: "Simulation von Sehbeeinträchtigungen, Tastaturinteraktion und barrierefreie Komposition mit Prism."
locale: "de"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "360d51da6d1ec533"
---

# Barrierefreiheit {#accessibility}

Der Accessibility-Subpath von Prism exportiert Tools zur **Simulation von Sehbeeinträchtigungen**:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` und
`VISION_MODE_OPTIONS`. Allgemeine Hilfsfunktionen für ARIA, Skip-Links, Fokus und Tastatur
befinden sich in `@omnitron-dev/prism/core` (`SkipLink`, `srOnly`, `focusVisibleStyles`,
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

Die verfügbaren Modi sind `normal`, `protanopia`, `deuteranopia`, `tritanopia` und
`achromatopsia`. Der Hook stellt außerdem `toggle`, `reset` und `isFiltered` bereit.
Der Provider installiert SVG-Filter und wendet den ausgewählten Modus global an.
Verwenden Sie ihn in einer Entwicklungs- oder Vorschauoberfläche mit einer sichtbaren Zurücksetzen-Schaltfläche.

| Provider-Option | Bedeutung |
| --- | --- |
| `defaultMode` | Ausgangsmodus, wenn keine gespeicherte Einstellung Vorrang hat |
| `storageKey` | Persistenzschlüssel; standardmäßig `prism-vision-mode` |
| `disablePersistence` | Startet, ohne die gespeicherte Einstellung zu lesen oder zu schreiben |
| `attributeName` | Für den Filter verwendetes Attribut; standardmäßig `data-vision` |

Die Simulation hilft dabei, farbabhängige Unterscheidungen zu erkennen. Sie misst jedoch keinen
Kontrast, weist keine Konformität nach und ersetzt keine Tests mit der Tastatur oder mit assistiven Technologien.

## Barrierefreie Ansichten zusammenstellen {#compose-accessible-screens}

| Bereich | Verantwortung der Anwendung |
| --- | --- |
| Reine Icon-Aktionen | Vergeben Sie einen eindeutigen barrierefreien Namen wie `aria-label`; verwenden Sie [`iconFocusRingProps`](./theme.md#mixins) für kompakte kreisförmige Icon-Fokusringe |
| Eingabefelder | Verknüpfen Sie Labels und Beschreibungen; verbinden Sie Validierungsfehler mit dem jeweiligen Feld |
| Dialoge und Drawer | Überprüfen Sie den initialen Fokus, das Escape-Verhalten und die Fokuswiederherstellung |
| Tabellen & Vergleiche | Behalten Sie Überschriften bei; machen Sie den Sortierstatus zugänglich, lokalisieren Sie `AdminDataTable`-Checkboxen mit `selectionLabels`, geben Sie stabile Zeilenschlüssel (`rowKey` oder `row.id`) an, damit `AdminDataTable` den Tastaturfokus bei `refreshing`-Updates im Hintergrund zwischenspeichern und wiederherstellen kann, und verwenden Sie [`ComparisonScale`](./components.md#table) für numerische Vergleiche über einen gemeinsamen Wertebereich |
| Interaktive Ziele & deaktivierte Steuerelemente | Breadcrumb-Links erzwingen eine Zielgröße von `24 × 24` px; nicht verfügbare `Editor`-Toolbar-Aktionen sind tatsächlich deaktiviert und werden in der Tab-Reihenfolge übersprungen; setzen Sie `interactive={false}` bei rein dekorativen [`MapMarker`](./maps.md#mapmarker)-Labels, um `inert` anzuwenden |
| Asynchrone Ergebnisse | Stellen Sie Lade-, Leer- und Fehlerzustände bereit; kündigen Sie relevante Änderungen an |
| Statusfarben | Ergänzen Sie Farben stets durch Text oder eine Icon-Form |
| Bewegung | Respektieren Sie Präferenzen für reduzierte Bewegung |

Beginnen Sie mit der Semantik des zugrunde liegenden Steuerelements. Vermeiden Sie es, einen
Button durch ein klickbares `div` zu ersetzen. Benutzerdefinierte Renderer und Slots können die
Semantik entfernen, die eine Standardkomponente mitbringt – testen Sie daher die endgültige Komposition.

## Menüs und Popovers {#menus-and-popovers}

Unter `createPrismTheme` oder `PrismProvider` geben Menüs, Select-Dropdowns und
Popovers die Zeigereingabe frei, sobald `open` auf `false` wechselt. Ihre Exit-Animation
kann im DOM noch zu Ende laufen, der nächste Klick auf ein benachbartes Steuerelement
funktioniert jedoch sofort. Geöffnete Overlays behalten das Click-Away-Verhalten, die Tastaturnavigation
und die Fokuswiederherstellung von MUI bei. Wenn ein Menü innerhalb eines Dialogs geschlossen wird, bleibt
der übergeordnete Dialog modal.

Halten Sie den Trigger gemountet und geben Sie ihm einen barrierefreien Namen. Nutzen Sie das native
Escape- und Fokuswiederherstellungsverhalten; es zu deaktivieren, um eine Animation zu
kompensieren, kann Tastaturnutzer aussperren. Prisms `Select`, `TextField` (mit
`select`), `Field.Select` sowie Tabellen-Paginierungsmenüs setzen beim schnellen Schließen per Escape und erneutem Öffnen außerdem den Roving-Menüfokus auf die ausgewählte Option zurück, ohne das Feld neu zu mounten. Wenn eine Interaktion eine sofortige
visuelle Entfernung erfordert, akzeptiert das aus `@omnitron-dev/prism/ui` exportierte MUI-`Menu`
`transitionDuration={{ exit: 0 }}` über seine reguläre öffentliche API.

Testen Sie den ersten Klick nach der Auswahl, das sofortige erneute Öffnen, Escape gefolgt
von Tab sowie Menüs innerhalb von Dialogen. Ein Test, der einen blockierten Klick so lange wiederholt, bis
eine Animation endet, kann einen verlorenen ersten Klick verdecken.

## Überprüfungsschleife {#verification-loop}

Navigieren Sie durch eine repräsentative Ansicht ausschließlich mit Tab, Shift+Tab, Enter, Leertaste
und Escape. Prüfen Sie den sichtbaren Fokus in beiden Themes und testen Sie anschließend die Zoom-Stufe sowie einen schmalen
Viewport. Führen Sie die `pnpm -F @omnitron-dev/prism test:a11y`-Suite des Repositories
für die zugehörige Testanwendung aus und ergänzen Sie Prüfungen für Ihre eigenen Ansichten.
Lesen Sie [React-Testing](../../testing/react.md) für Beispiele auf Komponentenebene.
