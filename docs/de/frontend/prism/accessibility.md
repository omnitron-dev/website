---
id: "de/frontend/prism/accessibility"
slug: "/de/docs/frontend/prism/accessibility"
title: "Barrierefreiheit"
description: "Simulation von Sehbeeinträchtigungen, Tastaturinteraktion und barrierefreie Komposition mit Prism."
locale: "de"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "1aff8a8989a7b0ee"
---

# Barrierefreiheit {#accessibility}

Der Accessibility-Subpath von Prism exportiert Werkzeuge zur **Simulation von Sehbeeinträchtigungen**:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` und
`VISION_MODE_OPTIONS`. Allgemeine Hilfsfunktionen für ARIA, Skip-Links, Fokus und Tastatur
liegen auf `@omnitron-dev/prism/core` (`SkipLink`, `srOnly`, `focusVisibleStyles`,
`announceToScreenReader`, `ARIA_LABELS`, `generateAriaId`,
`combineAriaDescribedBy`, `getAriaExpanded`, `handleListKeyDown` und
`useOverlayFocusReturn`). Die Barrierefreiheit von Komponenten hängt zudem von den
Bezeichnungen, der Semantik und dem Fokusverhalten ab, die von der Anwendung bereitgestellt werden.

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
Verwenden Sie ihn in einer Entwicklungs- oder Vorschauoberfläche mit einer sichtbaren Schaltfläche zum Zurücksetzen.

| Provider-Option | Bedeutung |
| --- | --- |
| `defaultMode` | Anfangsmodus, sofern keine gespeicherte Einstellung Vorrang hat |
| `storageKey` | Persistenzschlüssel; standardmäßig `prism-vision-mode` |
| `disablePersistence` | Startet, ohne die gespeicherte Einstellung zu lesen oder zu schreiben |
| `attributeName` | Für den Filter verwendetes Attribut; standardmäßig `data-vision` |

Die Simulation hilft dabei, farbabhängige Unterscheidungen zu erkennen. Sie misst keine
Kontraste, weist keine Konformität nach und ersetzt keine Tests mit der Tastatur und assistiven Technologien.

## Barrierefreie Ansichten zusammensetzen {#compose-accessible-screens}

| Bereich | Verantwortung der Anwendung |
| --- | --- |
| Reine Icon-Aktionen | Eindeutige barrierefreie Bezeichnung bereitstellen, z. B. über `aria-label` |
| Eingabefelder | Labels und Beschreibungen verknüpfen; Validierungsfehler mit dem Feld verbinden |
| Dialoge und Drawer | Initialen Fokus, Escape-Verhalten und Wiederherstellung des Fokus prüfen |
| Tabellen | Überschriften beibehalten; Sortierstatus offenlegen und Zeilenaktionen beschriften |
| Asynchrone Ergebnisse | Lade-, Leer- und Fehlerzustände bereitstellen; relevante Änderungen ansagen |
| Statusfarben | Zusätzlich zur Farbe auch Text oder eine Icon-Form einbinden |
| Bewegung | Einstellungen für reduzierte Bewegung respektieren |

Beginnen Sie mit der Semantik des zugrunde liegenden Steuerelements. Vermeiden Sie es,
einen Button durch ein klickbares `div` zu ersetzen. Benutzerdefinierte Renderer und Slots können
Semantik entfernen, die eine Standardkomponente mitbringt; testen Sie daher die endgültige Komposition.

## Menüs und Popovers {#menus-and-popovers}

Unter `createPrismTheme` oder `PrismProvider` geben Menüs, Select-Dropdowns und
Popovers die Pointer-Eingabe frei, sobald `open` auf `false` wechselt. Ihre Exit-Animation
kann im DOM noch zu Ende laufen, aber der nächste Klick auf ein benachbartes Steuerelement
funktioniert sofort. Geöffnete Overlays behalten das Click-Away-Verhalten, die Tastaturnavigation
und die Fokus-Wiederherstellung von MUI bei. Wird ein Menü innerhalb eines Dialogs geschlossen,
bleibt der übergeordnete Dialog modal.

Lassen Sie den Auslöser eingehängt und geben Sie ihm einen barrierefreien Namen. Nutzen Sie das native
Escape- und Fokus-Wiederherstellungsverhalten; es zu deaktivieren, um eine Animation auszugleichen,
kann Tastaturnutzende blockieren. Wo eine Interaktion eine sofortige visuelle Entfernung erfordert, akzeptiert das über `@omnitron-dev/prism/ui` exportierte MUI-`Menu` die Option
`transitionDuration={{ exit: 0 }}` über seine reguläre öffentliche API.

Testen Sie den ersten Klick nach einer Auswahl, das sofortige erneute Öffnen, Escape gefolgt
von Tab sowie Menüs innerhalb von Dialogen. Ein Test, der einen blockierten Klick so lange wiederholt,
bis eine Animation endet, kann einen verlorenen ersten Klick verdecken.

## Überprüfungsschleife {#verification-loop}

Navigieren Sie durch eine repräsentative Ansicht ausschließlich mit Tab, Shift+Tab, Enter, Leertaste
und Escape. Prüfen Sie den sichtbaren Fokus in beiden Themes und testen Sie anschließend Zoom sowie einen schmalen
Viewport. Führen Sie die Suite `pnpm -F @omnitron-dev/prism test:a11y` des Repositorys
für dessen Testanwendung aus und ergänzen Sie Prüfungen für Ihre eigenen Ansichten.
Lesen Sie [React-Tests](../../testing/react.md) für Beispiele auf Komponentenebene.
