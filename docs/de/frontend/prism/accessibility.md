---
id: "de/frontend/prism/accessibility"
slug: "/de/docs/frontend/prism/accessibility"
title: "Barrierefreiheit"
description: "Simulation der Farbwahrnehmung, Tastaturinteraktion und barrierefreie Komposition mit Prism."
locale: "de"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "aebb3284f0d9240b"
---

# Barrierefreiheit {#accessibility}

Der Accessibility-Subpath von Prism exportiert Werkzeuge zur **Simulation der Farbwahrnehmung**:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` und
`VISION_MODE_OPTIONS`. Allgemeine Helfer für ARIA, Skip-Links, Fokus und Tastatur
befinden sich in `@omnitron-dev/prism/core` (`SkipLink`, `srOnly`, `focusVisibleStyles`,
`announceToScreenReader`, `ARIA_LABELS`, `generateAriaId`,
`combineAriaDescribedBy`, `getAriaExpanded`, `handleListKeyDown` und
`useOverlayFocusReturn`). Die Barrierefreiheit einer Komponente hängt außerdem von den
Beschriftungen, der Semantik und dem Fokusverhalten ab, die von der Anwendung bereitgestellt werden.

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
Verwenden Sie ihn auf einer Entwicklungs- oder Vorschauoberfläche mit einer sichtbaren Zurücksetzen-Schaltfläche.

| Provider-Option | Bedeutung |
| --- | --- |
| `defaultMode` | Initialer Modus, wenn keine gespeicherte Einstellung Vorrang hat |
| `storageKey` | Persistenzschlüssel; Standardwert ist `prism-vision-mode` |
| `disablePersistence` | Startet ohne Lesen oder Schreiben der gespeicherten Einstellung |
| `attributeName` | Für den Filter verwendetes Attribut; Standardwert ist `data-vision` |

Die Simulation hilft dabei, farbabhängige Unterscheidungen zu erkennen. Sie misst weder
den Kontrast, noch weist sie Konformität nach oder ersetzt Tests mit Tastatur und assistiven Technologien.

## Barrierefreie Ansichten komponieren {#compose-accessible-screens}

| Bereich | Verantwortung der Anwendung |
| --- | --- |
| Reine Icon-Aktionen | Vergeben Sie einen klaren barrierefreien Namen wie `aria-label`; nutzen Sie [`iconFocusRingProps`](./theme.md#mixins) für kompakte kreisförmige Fokusringe um Icons |
| Eingabefelder | Verknüpfen Sie Labels und Beschreibungen; binden Sie Validierungsfehler an das Feld |
| Dialoge und Drawers | Prüfen Sie den initialen Fokus, das Escape-Verhalten und die Wiederherstellung des Fokus |
| Tabellen & Vergleiche | Erhalten Sie Überschriften; legen Sie den Sortierstatus offen, lokalisieren Sie Kontrollkästchen von `AdminDataTable` mit `selectionLabels` und verwenden Sie [`ComparisonScale`](./components.md#table) für numerische Vergleiche mit gemeinsamem Wertebereich |
| Interaktive Ziele & deaktivierte Steuerelemente | Breadcrumb-Links erzwingen `24 × 24` px große Klickziele; nicht verfügbare `Editor`-Toolbar-Aktionen sind tatsächlich deaktiviert und werden in der Tab-Reihenfolge übersprungen; setzen Sie `interactive={false}` bei dekorativen [`MapMarker`](./maps.md#mapmarker)-Labels, um `inert` anzuwenden |
| Asynchrone Ergebnisse | Stellen Sie Lade-, Leer- und Fehlerzustände bereit; kündigen Sie relevante Änderungen an |
| Statusfarben | Ergänzen Sie Farben immer durch Text oder eine Icon-Form |
| Bewegung | Respektieren Sie Präferenzen für reduzierte Bewegung |

Beginnen Sie mit der Semantik des zugrunde liegenden Steuerelements. Vermeiden Sie es, einen
Button durch ein anklickbares `div` zu ersetzen. Benutzerdefinierte Renderer und Slots können
die Semantik entfernen, die eine Standardkomponente mitbringt – testen Sie daher die endgültige Komposition.

## Menüs und Popover {#menus-and-popovers}

Unter `createPrismTheme` oder `PrismProvider` geben Menüs, Select-Dropdowns und
Popover die Zeigereingabe frei, sobald `open` auf `false` wechselt. Ihre Exit-Animation
kann im DOM noch zu Ende laufen, aber der nächste Klick auf ein benachbartes Steuerelement
funktioniert sofort. Geöffnete Overlays behalten das Click-away-Verhalten, die Tastaturnavigation
und die Fokuswiederherstellung von MUI bei. Das Schließen eines Menüs innerhalb eines Dialogs
belässt den übergeordneten Dialog modal.

Halten Sie den Trigger eingehängt und geben Sie ihm einen barrierefreien Namen. Nutzen Sie das native
Escape- und Fokuswiederherstellungsverhalten; es zu deaktivieren, um eine Animation auszugleichen,
kann Tastaturnutzer aussperren. Wo eine Interaktion ein sofortiges visuelles Entfernen erfordert,
akzeptiert das aus `@omnitron-dev/prism/ui` exportierte MUI-`Menu` über seine reguläre öffentliche API
`transitionDuration={{ exit: 0 }}`.

Testen Sie den ersten Klick nach der Auswahl, das sofortige erneute Öffnen, Escape gefolgt
von Tab sowie Menüs innerhalb von Dialogen. Ein Test, der einen blockierten Klick so lange wiederholt,
bis eine Animation endet, kann einen verlorenen ersten Klick verbergen.

## Überprüfungsschleife {#verification-loop}

Navigieren Sie eine repräsentative Ansicht ausschließlich mit Tab, Shift+Tab, Enter, Space
und Escape. Prüfen Sie den sichtbaren Fokus in beiden Themes und testen Sie anschließend Zoom sowie einen schmalen
Viewport. Führen Sie die Suite `pnpm -F @omnitron-dev/prism test:a11y` des Repositorys
für dessen Testanwendung aus und fügen Sie Prüfungen für Ihre eigenen Ansichten hinzu.
Lesen Sie [React-Tests](../../testing/react.md) für Beispiele auf Komponentenebene.
