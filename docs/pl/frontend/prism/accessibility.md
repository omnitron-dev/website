---
id: "pl/frontend/prism/accessibility"
slug: "/pl/docs/frontend/prism/accessibility"
title: "Dostępność"
description: "Symulacja widzenia, obsługa klawiatury i komponowanie dostępnych interfejsów w Prism."
locale: "pl"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "7ea2510cdfa788ee"
---

# Dostępność {#accessibility}

Podścieżka accessibility pakietu Prism eksportuje narzędzia do **symulacji widzenia**:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` oraz
`VISION_MODE_OPTIONS`. Nie eksportuje ona ogólnej biblioteki narzędziowej ARIA.
Dostępność komponentów zależy również od etykiet, semantyki i zachowania fokusu
dostarczanych przez aplikację.

## Symulacja postrzegania kolorów {#simulate-colour-perception}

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

Dostępne tryby to `normal`, `protanopia`, `deuteranopia`, `tritanopia` oraz
`achromatopsia`. Hook udostępnia również `toggle`, `reset` i `isFiltered`.
Provider instaluje filtry SVG i stosuje wybrany tryb globalnie.
Używaj go w środowisku deweloperskim lub podglądu z widoczną kontrolką resetu.

| Opcja providera | Znaczenie |
| --- | --- |
| `defaultMode` | Tryb początkowy, gdy żadne zapisane preferencje nie mają pierwszeństwa |
| `storageKey` | Klucz trwałości; domyślnie `prism-vision-mode` |
| `disablePersistence` | Uruchamia bez odczytu ani zapisu przechowywanych preferencji |
| `attributeName` | Atrybut używany dla filtra; domyślnie `data-vision` |

Symulacja pomaga wykrywać rozróżnienia oparte wyłącznie na kolorze. Nie mierzy
kontrastu, nie potwierdza zgodności ze standardami ani nie zastępuje testów
z użyciem klawiatury i technologii asystujących.

## Komponowanie dostępnych ekranów {#compose-accessible-screens}

| Obszar | Odpowiedzialność aplikacji |
| --- | --- |
| Akcje tylko z ikoną | Zapewnij czytelną nazwę dostępną, taką jak `aria-label` |
| Pola formularzy | Powiąż etykiety i opisy; połącz błędy walidacji z polem |
| Okna dialogowe i panele wysuwane | Zweryfikuj początkowy fokus, zachowanie Escape oraz przywracanie fokusu |
| Tabele | Zachowaj nagłówki; ujawniaj stan sortowania i opisuj akcje wierszy |
| Wyniki asynchroniczne | Zapewnij stany ładowania, pustych danych i błędów; ogłaszaj istotne zmiany |
| Kolory statusów | Oprócz koloru dołącz tekst lub kształt ikony |
| Ruch | Respektuj preferencje ograniczonego ruchu |

Zacznij od semantyki bazowej kontrolki. Unikaj zastępowania przycisku
klikalnym elementem `div`. Niestandardowe renderery i sloty mogą usuwać
semantykę zapewnianą przez domyślny komponent, dlatego testuj finalną kompozycję.

## Menu i okna typu popover {#menus-and-popovers}

Pod kontrolą `createPrismTheme` lub `PrismProvider` menu, listy rozwijane Select oraz
okna popover zwalniają obsługę zdarzeń wskaźnika, gdy `open` przyjmie wartość `false`. Ich
animacja wyjścia może dokończyć się w DOM, ale kolejne kliknięcie sąsiedniej kontrolki
działa natychmiast. Otwarte nakładki zachowują obsługę kliknięcia poza elementem (click-away),
nawigację klawiaturą oraz przywracanie fokusu z MUI. Zamknięcie menu wewnątrz okna
dialogowego pozostawia nadrzędne okno dialogowe w trybie modalnym.

Utrzymuj wyzwalacz zamontowany w DOM i nadaj mu nazwę dostępną. Korzystaj z natywnego
zachowania klawisza Escape oraz przywracania fokusu; wyłączenie go w celu skompensowania
animacji może zablokować użytkowników korzystających z klawiatury. Tam, gdzie interakcja
wymaga natychmiastowego usunięcia wizualnego, komponent MUI `Menu` eksportowany z
`@omnitron-dev/prism/ui` akceptuje `transitionDuration={{ exit: 0 }}` poprzez swoje zwykłe publiczne API.

Przetestuj pierwsze kliknięcie po wyborze, natychmiastowe ponowne otwarcie, Escape i
następujący po nim Tab oraz menu wewnątrz okien dialogowych. Test ponawiający zablokowane
kliknięcie do końca animacji może ukryć utracone pierwsze kliknięcie.

## Pętla weryfikacji {#verification-loop}

Przejdź przez reprezentatywny ekran, używając wyłącznie klawiszy Tab, Shift+Tab, Enter, Spacja
oraz Escape. Sprawdź widoczność fokusu w obu motywach, a następnie przetestuj powiększenie oraz
wąskie okno przeglądarki. Uruchom zestaw testów `pnpm -F @omnitron-dev/prism test:a11y` dla
aplikacji testowej w repozytorium i dodaj własne testy dla swoich ekranów.
Przeczytaj [Testowanie w React](../../testing/react.md), aby zobaczyć przykłady na poziomie komponentów.
