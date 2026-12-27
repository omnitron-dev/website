---
id: "de/frontend/prism/accessibility"
slug: "/de/docs/frontend/prism/accessibility"
title: "Barrierefreiheit"
description: "Sehschwächen-Simulation, Tastaturinteraktion und barrierefreie Komposition mit Prism."
locale: "de"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "7ea2510cdfa788ee"
---

# Barrierefreiheit {#accessibility}

Der Barrierefreiheits-Subpath von Prism exportiert Werkzeuge zur **Sehschwächen-Simulation**:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` und
`VISION_MODE_OPTIONS`. Er exportiert keine allgemeine ARIA-Utility-Bibliothek.
Die Barrierefreiheit der Komponenten hängt zudem von den Beschriftungen, der Semantik
und dem Fokusverhalten ab, die von der Anwendung bereitgestellt werden.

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
Verwenden Sie ihn in einer Entwicklungs- oder Vorschauoberfläche mit einer sichtbaren
Zurücksetzen-Schaltfläche.

| Provider-Option | Bedeutung |
| --- | --- |
| `defaultMode` | Anfangsmodus, sofern keine gespeicherte Einstellung Vorrang hat |
| `storageKey` | Persistenzschlüssel; Standardwert ist `prism-vision-mode` |
| `disablePersistence` | Startet, ohne die gespeicherte Einstellung zu lesen oder zu schreiben |
| `attributeName` | Für den Filter verwendetes Attribut; Standardwert ist `data-vision` |

Die Simulation hilft dabei, farbabhängige Unterscheidungen zu erkennen. Sie misst
keinen Kontrast, stellt keine Konformität fest und ersetzt keine Tests mit
Tastatur und assistiven Technologien.

## Barrierefreie Ansichten komponieren {#compose-accessible-screens}

| Oberfläche | Verantwortung der Anwendung |
| --- | --- |
| Reine Icon-Aktionen | Vergeben Sie einen eindeutigen barrierefreien Namen wie `aria-label` |
| Eingabefelder | Verknüpfen Sie Labels und Beschreibungen; binden Sie Validierungsfehler an das Feld |
| Dialoge und Drawer | Prüfen Sie den initialen Fokus, das Escape-Verhalten und die Fokuswiederherstellung |
| Tabellen | Erhalten Sie Überschriften; legen Sie den Sortierzustand offen und beschriften Sie Zeilenaktionen |
| Asynchrone Ergebnisse | Stellen Sie Lade-, Leer- und Fehlerzustände bereit; kündigen Sie relevante Änderungen an |
| Statusfarben | Ergänzen Sie Farben zusätzlich um Text oder eine Icon-Form |
| Animationen | Respektieren Sie Präferenzen für reduzierte Bewegung |

Beginnen Sie mit der Semantik des zugrunde liegenden Steuerelements. Vermeiden Sie es,
einen Button durch ein klickbares `div` zu ersetzen. Benutzerdefinierte Renderer und Slots
können Semantik entfernen, die eine Standardkomponente mitbringt; testen Sie daher
die finale Komposition.

## Menüs und Popovers {#menus-and-popovers}

Unter `createPrismTheme` oder `PrismProvider` geben Menüs, Select-Dropdowns und
Popovers die Pointer-Eingabe frei, sobald `open` zu `false` wird. Ihre Ausblendanimation
läuft möglicherweise noch im DOM zu Ende, aber der nächste Klick auf ein benachbartes
Steuerelement funktioniert sofort. Geöffnete Overlays behalten das Click-away-Verhalten,
die Tastaturnavigation und die Fokuswiederherstellung von MUI bei. Das Schließen eines
Menüs innerhalb eines Dialogs belässt den übergeordneten Dialog modal.

Halten Sie den Trigger gemountet und geben Sie ihm einen barrierefreien Namen. Nutzen Sie das
native Escape- und Fokuswiederherstellungsverhalten; dessen Deaktivierung zur Kompensation
einer Animation kann Tastaturnutzer aussperren. Wenn eine Interaktion ein sofortiges
visuelles Entfernen erfordert, akzeptiert das aus `@omnitron-dev/prism/ui` exportierte
MUI-`Menu` über seine reguläre öffentliche API `transitionDuration={{ exit: 0 }}`.

Testen Sie den ersten Klick nach einer Auswahl, das sofortige erneute Öffnen, Escape gefolgt
von Tab sowie Menüs innerhalb von Dialogen. Ein Test, der einen blockierten Klick so lange
wiederholt, bis eine Animation endet, kann einen verlorenen ersten Klick verdecken.

## Verifizierungsschleife {#verification-loop}

Navigieren Sie eine repräsentative Ansicht ausschließlich mit Tab, Shift+Tab, Enter,
Leertaste und Escape. Prüfen Sie den sichtbaren Fokus in beiden Themes und testen Sie
anschließend Zoom sowie einen schmalen Viewport. Führen Sie für die Testanwendung die
Suite `pnpm -F @omnitron-dev/prism test:a11y` des Repositories aus und ergänzen Sie Prüfungen
für Ihre eigenen Ansichten. Lesen Sie [React-Tests](../../testing/react.md) für Beispiele auf
Komponentenebene.
