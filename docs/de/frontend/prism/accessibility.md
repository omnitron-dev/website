---
id: "de/frontend/prism/accessibility"
slug: "/de/docs/frontend/prism/accessibility"
title: "Barrierefreiheit"
description: "Simulation von Sehbeeinträchtigungen, Tastaturinteraktion und barrierefreie Komposition mit Prism."
locale: "de"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "5ff5bc6cf3dbbde0"
---

# Barrierefreiheit {#accessibility}

Der Subpath für Barrierefreiheit von Prism exportiert Werkzeuge zur **Simulation von Sehbeeinträchtigungen**:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` und
`VISION_MODE_OPTIONS`. Allgemeine Hilfsfunktionen für ARIA, Skip-Links, Fokus und Tastatursteuerung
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
Verwenden Sie ihn in einer Entwicklungs- oder Vorschauoberfläche mit einer sichtbaren Schaltfläche zum Zurücksetzen.

| Provider-Option | Bedeutung |
| --- | --- |
| `defaultMode` | Anfangsmodus, wenn keine gespeicherte Einstellung Vorrang hat |
| `storageKey` | Persistenzschlüssel; standardmäßig `prism-vision-mode` |
| `disablePersistence` | Startet ohne Lesen oder Schreiben der gespeicherten Einstellung |
| `attributeName` | Für den Filter verwendetes Attribut; standardmäßig `data-vision` |

Die Simulation hilft dabei, farbabhängige Unterscheidungen aufzudecken. Sie misst
jedoch keine Kontraste, weist keine Konformität nach und ersetzt keine Tests mit Tastatur und
assistiven Technologien.

## Barrierefreie Ansichten erstellen {#compose-accessible-screens}

| Bereich | Verantwortung der Anwendung |
| --- | --- |
| Reine Symbol-Aktionen | Vergeben Sie einen eindeutigen barrierefreien Namen wie `aria-label`; verwenden Sie [`iconFocusRingProps`](./theme.md#mixins) für kompakte kreisförmige Symbol-Fokusringe |
| Eingabefelder | Verknüpfen Sie Beschriftungen und Beschreibungen; verbinden Sie Validierungsfehler mit dem jeweiligen Feld |
| Dialoge und Drawer | Überprüfen Sie den initialen Fokus, das Escape-Verhalten und die Fokuswiederherstellung; temporäre `Drawer` verknüpfen automatisch `aria-labelledby` mit dem sichtbaren `title`, unterstützen ein lokalisiertes `closeLabel`, erzwingen eine Schaltfläche zum Schließen mit `44 × 44` px und akzeptieren über `useOverlayFocusReturn` ein geordnetes `fallbackFocusRef`-Array (unter Prüfung von `visualViewport`, beschneidenden Scroll-Containern und Sticky-Überlappungen) |
| Tabellen & Vergleiche | Bewahren Sie Überschriften; legen Sie den Sortierzustand offen, lokalisieren Sie `AdminDataTable`-Checkboxen mit `selectionLabels`, übergeben Sie `viewportRef`, wenn ein Drawer für Zeilendetails einen dauerhaften Fokus-Fallback über Aktualisierungen oder leere Zustände hinweg benötigt, liefern Sie stabile Zeilenschlüssel (`rowKey` oder `row.id`), damit `AdminDataTable` den Tastaturfokus und ungespeicherte Zellenbearbeitungen über `refreshing`-Updates im Hintergrund, Zeilenaufklappen/-sortieren (flache Geschwisterzeilen mit `detail:`), deaktivierte Kopfzeilen-Steuerelemente, verschwindende Sammelaktionen und Paginierungsübergänge (einschließlich Seiten, die leer werden) hinweg beibehält, nutzen Sie die automatische horizontale Einblendung abgeschnittener `:focus-visible`-Steuerelemente sowie `scrollMarginBlock` bei umbrechenden Sammelaktionen mit 200 % Textgröße und verwenden Sie [`ComparisonScale`](./components.md#table) für numerische Vergleiche mit gemeinsamem Wertebereich |
| Interaktive Ziele & deaktivierte Steuerelemente | Breadcrumb-Links erzwingen eine Zielgröße von `24 × 24` px; scrollbare `Tabs` verwenden nach innen versetzte Fokusrahmen (`outlineOffset: -4`) und brechen eine verzögerte Fokuswiederherstellung beim Schließen ab, wenn der Fokus anderweitig verschoben wird; `ConfirmDialog` verschiebt den Fokus auf `[role="dialog"]`, wenn `busy` oder `disabled` die fokussierte Aktionsschaltfläche deaktiviert, sodass `Escape` innerhalb des Dialogs bleibt; `FilterToolbar` stellt `aria-pressed` auf booleschen Chips und `<fieldset>`/`<legend>`-Grenzen für numerische Bereiche bereit; `DurationPicker` bricht lange übersetzte Einheitenbeschriftungen bei starkem Zoom um und meldet ungültige Eingaben über `onValidityChange` und `role="alert"`; `CountrySelect` kündigt jedes Land genau einmal an und hält dekorative Flaggen aus dem Accessibility-Tree heraus, während ein eigenständiges `FlagIcon` `role="img"` + `aria-label` bei Bildladefehlern beibehält; nicht verfügbare `Editor`-Toolbar-Aktionen sind echt deaktiviert und werden in der Tab-Reihenfolge übersprungen; setzen Sie `interactive={false}` bei dekorativen [`MapMarker`](./maps.md#mapmarker)-Beschriftungen, um `inert` anzuwenden |
| Asynchrone Ergebnisse | Stellen Sie Lade-, Leer- und Fehlerzustände bereit; kündigen Sie wesentliche Änderungen an |
| Statusfarben | Ergänzen Sie Farben zusätzlich um Text oder eine Symbolform |
| Bewegung | Respektieren Sie Einstellungen für reduzierte Bewegung (`FormAlert` `autoScroll` wechselt zu `'instant'` und temporäre `Drawer` verwenden `transitionDuration={0}` bei `prefers-reduced-motion: reduce`) |

Beginnen Sie mit der Semantik des zugrunde liegenden Steuerelements. Vermeiden Sie es, einen
Button durch ein anklickbares `div` zu ersetzen. Benutzerdefinierte Renderer und Slots können
Semantik entfernen, die eine Standardkomponente mitliefert; testen Sie daher stets die endgültige Komposition.

## Menüs und Popover {#menus-and-popovers}

Unter `createPrismTheme` oder `PrismProvider` geben Menüs, Select-Dropdowns und
Popover die Pointer-Eingabe frei, sobald `open` zu `false` wird. Ihre Ausblendanimation
läuft zwar im DOM möglicherweise noch zu Ende, der nächste Klick auf ein benachbartes Steuerelement
funktioniert jedoch sofort. Geöffnete Overlays behalten das Click-Away-Verhalten, die Tastaturnavigation
und die Fokuswiederherstellung von MUI bei. Das Schließen eines Menüs innerhalb eines Dialogs belässt
den übergeordneten Dialog modal.

Belassen Sie den Auslöser im DOM und geben Sie ihm einen barrierefreien Namen. Nutzen Sie das native
Escape- und Fokuswiederherstellungsverhalten; es zu deaktivieren, um eine Animation auszugleichen,
kann Tastaturnutzer blockieren. `Select`, `TextField` (mit
`select`), `Field.Select`, die Einheitenauswahl von `DurationPicker` sowie Tabellen-Paginierungsmenüs
von Prism setzen außerdem den wandernden Menüfokus bei schnellem Escape + erneutem Öffnen auf die ausgewählte Option zurück,
ohne das Feld neu zu mounten. In `AdminDataTable` wird jedes geöffnete, über ein Portal gerenderte
Menü für Zeilen pro Seite sofort geschlossen,
wenn ein Lesevorgang es unterbricht. Wo eine Interaktion eine sofortige
visuelle Entfernung erfordert, akzeptiert das aus `@omnitron-dev/prism/ui` exportierte MUI-`Menu`
die Angabe `transitionDuration={{ exit: 0 }}` über seine reguläre öffentliche API.

Testen Sie den ersten Klick nach einer Auswahl, das sofortige erneute Öffnen, Escape gefolgt
von Tab sowie Menüs innerhalb von Dialogen. Ein Test, der einen blockierten Klick so lange wiederholt, bis
eine Animation endet, kann einen verlorenen ersten Klick verdecken.

## Verifizierungsschleife {#verification-loop}

Navigieren Sie durch eine repräsentative Ansicht ausschließlich mit Tab, Shift+Tab, Enter, Leertaste
und Escape. Prüfen Sie den sichtbaren Fokus in beiden Themes und testen Sie anschließend die Zoom-Stufen sowie einen schmalen
Viewport. Führen Sie die Suite `pnpm -F @omnitron-dev/prism test:a11y` des Repositories
für die zugehörige Testanwendung aus und ergänzen Sie Prüfungen für Ihre eigenen Ansichten.
Lesen Sie [React-Tests](../../testing/react.md) für Beispiele auf Komponentenebene.
