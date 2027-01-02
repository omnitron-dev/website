---
id: "de/frontend/prism/accessibility"
slug: "/de/docs/frontend/prism/accessibility"
title: "Barrierefreiheit"
description: "Simulation der Sehwahrnehmung, Tastaturinteraktion und barrierefreie Komposition mit Prism."
locale: "de"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "1bebba442f335ccb"
---

# Barrierefreiheit {#accessibility}

Der Accessibility-Subpath von Prism exportiert Tools zur **Simulation der Sehwahrnehmung**:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` und
`VISION_MODE_OPTIONS`. Allgemeine Hilfsfunktionen für ARIA, Skip-Links, Fokus und Tastatursteuerung
befinden sich in `@omnitron-dev/prism/core` (`SkipLink`, `srOnly`, `focusVisibleStyles`,
`announceToScreenReader`, `ARIA_LABELS`, `generateAriaId`,
`combineAriaDescribedBy`, `getAriaExpanded`, `handleListKeyDown` und
`useOverlayFocusReturn`). Die Barrierefreiheit einer Komponente hängt außerdem von den Beschriftungen,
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
| `defaultMode` | Ausgangsmodus, wenn keine gespeicherte Einstellung Vorrang hat |
| `storageKey` | Schlüssel für die Persistierung; Standardwert ist `prism-vision-mode` |
| `disablePersistence` | Startet, ohne die gespeicherte Einstellung zu lesen oder zu schreiben |
| `attributeName` | Für den Filter verwendetes Attribut; Standardwert ist `data-vision` |

Die Simulation hilft dabei, farbabhängige Unterscheidungen zu erkennen. Sie misst weder
Kontraste noch weist sie Konformität nach oder ersetzt Tests mit Tastatur und unterstützenden Technologien.

## Barrierefreie Ansichten gestalten {#compose-accessible-screens}

| Oberfläche | Verantwortung der Anwendung |
| --- | --- |
| Reine Icon-Aktionen | Geben Sie einen klaren barrierefreien Namen wie `aria-label` an; verwenden Sie [`iconFocusRingProps`](./theme.md#mixins) für kompakte, kreisförmige Icon-Fokusringe |
| Eingabefelder | Verknüpfen Sie Labels und Beschreibungen; verbinden Sie Validierungsfehler mit dem Feld |
| Dialoge und Drawer | Prüfen Sie den initialen Fokus, das Escape-Verhalten und die Wiederherstellung des Fokus |
| Tabellen & Vergleiche | Behalten Sie Überschriften bei; legen Sie den Sortierzustand offen, lokalisieren Sie Checkboxen von `AdminDataTable` über `selectionLabels`, vergeben Sie stabile Zeilenschlüssel (`rowKey` oder `row.id`), damit `AdminDataTable` den Tastaturfokus über Hintergrund-Updates mit `refreshing` hinweg (einschließlich innerhalb aufgeklappter Detailzeilen mit Schlüssel) sowie über Seitenwechsel per Tastatur hinweg (einschließlich leer werdender Seiten) parken und wiederherstellen kann, und verwenden Sie [`ComparisonScale`](./components.md#table) für numerische Vergleiche über einen gemeinsamen Wertebereich |
| Interaktive Ziele & deaktivierte Steuerelemente | Breadcrumb-Links erzwingen eine Zielgröße von `24 × 24` px; scrollbare `Tabs` verwenden innenliegende Fokus-Outlines (`outlineOffset: -4`), damit Fokusringe an beiden Scroll-Rändern unbeschnitten bleiben; `ConfirmDialog` verschiebt den Fokus auf `[role="dialog"]`, wenn ein Busy-Zustand eine Aktionsschaltfläche deaktiviert, sodass `Escape` innerhalb des Dialogs bleibt; nicht verfügbare Aktionen in der `Editor`-Toolbar sind tatsächlich deaktiviert und werden in der Tab-Reihenfolge übersprungen; setzen Sie `interactive={false}` bei dekorativen [`MapMarker`](./maps.md#mapmarker)-Labels, um `inert` anzuwenden |
| Asynchrone Ergebnisse | Stellen Sie Lade-, Leer- und Fehlerzustände bereit; kündigen Sie relevante Änderungen an |
| Statusfarben | Ergänzen Sie Farben stets durch Text oder eine Icon-Form |
| Bewegung | Berücksichtigen Sie Einstellungen für reduzierte Bewegung |

Beginnen Sie mit der Semantik des zugrunde liegenden Steuerelements. Vermeiden Sie es, einen
Button durch ein klickbares `div` zu ersetzen. Benutzerdefinierte Renderer und Slots können
die von einer Standardkomponente bereitgestellte Semantik entfernen; testen Sie daher die endgültige Komposition.

## Menüs und Popovers {#menus-and-popovers}

Unter `createPrismTheme` oder `PrismProvider` geben Menüs, Select-Dropdowns und
Popovers die Zeigereingabe frei, sobald `open` zu `false` wird. Ihre Exit-Animation
kann im DOM noch zu Ende laufen, aber der nächste Klick auf ein benachbartes Steuerelement
funktioniert sofort. Geöffnete Overlays behalten das Click-Away-Verhalten, die Tastaturnavigation
und die Fokuswiederherstellung von MUI bei. Beim Schließen eines Menüs innerhalb eines Dialogs bleibt
der übergeordnete Dialog modal.

Halten Sie den Trigger eingehängt und geben Sie ihm einen barrierefreien Namen. Nutzen Sie das native
Escape- und Fokuswiederherstellungsverhalten; es zu deaktivieren, um eine Animation
auszugleichen, kann Tastaturnutzer aussperren. `Select`, `TextField` (mit
`select`), `Field.Select` und Tabellen-Paginierungsmenüs von Prism setzen außerdem den Roving-Menüfokus
bei schnellem Escape + erneutem Öffnen auf die ausgewählte Option zurück, ohne das Feld
neu zu mounten. In `AdminDataTable` wird jedes geöffnete, über ein Portal gerenderte Zeilen-pro-Seite-Menü
sofort geschlossen, wenn ein Lesevorgang es unterbricht. Wo eine Interaktion eine sofortige
visuelle Entfernung erfordert, akzeptiert das aus `@omnitron-dev/prism/ui` exportierte MUI `Menu`
`transitionDuration={{ exit: 0 }}` über seine reguläre öffentliche API.

Testen Sie den ersten Klick nach einer Auswahl, das sofortige erneute Öffnen, Escape gefolgt
von Tab sowie Menüs innerhalb von Dialogen. Ein Test, der einen blockierten Klick so lange wiederholt,
bis eine Animation endet, kann einen verloren gegangenen ersten Klick verbergen.

## Verifizierungsschleife {#verification-loop}

Navigieren Sie durch eine repräsentative Ansicht ausschließlich mit Tab, Shift+Tab, Enter, Leertaste
und Escape. Prüfen Sie den sichtbaren Fokus in beiden Themes und testen Sie anschließend den Zoom sowie einen schmalen
Viewport. Führen Sie die Suite `pnpm -F @omnitron-dev/prism test:a11y` des Repositorys
für dessen Testanwendung aus und ergänzen Sie Prüfungen für Ihre eigenen Ansichten.
Lesen Sie [React-Testing](../../testing/react.md) für Beispiele auf Komponentenebene.
