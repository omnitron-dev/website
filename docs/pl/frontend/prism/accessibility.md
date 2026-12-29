---
id: "pl/frontend/prism/accessibility"
slug: "/pl/docs/frontend/prism/accessibility"
title: "Dostępność"
description: "Symulacja widzenia, obsługa klawiatury oraz budowanie dostępnych interfejsów w Prism."
locale: "pl"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "aebb3284f0d9240b"
---

# Dostępność {#accessibility}

Podścieżka dostępności w Prism eksportuje narzędzia do **symulacji widzenia**:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` oraz
`VISION_MODE_OPTIONS`. Ogólne funkcje pomocnicze dla ARIA, łączy przeskoku (skip-link),
fokusu i obsługi klawiatury znajdują się w `@omnitron-dev/prism/core` (`SkipLink`, `srOnly`, `focusVisibleStyles`,
`announceToScreenReader`, `ARIA_LABELS`, `generateAriaId`,
`combineAriaDescribedBy`, `getAriaExpanded`, `handleListKeyDown` oraz
`useOverlayFocusReturn`). Dostępność komponentów zależy również od etykiet,
semantyki i zachowania fokusu dostarczanych przez aplikację.

## Symulacja percepcji kolorów {#simulate-colour-perception}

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
`achromatopsia`. Hook udostępnia także `toggle`, `reset` i `isFiltered`.
Provider instaluje filtry SVG i stosuje wybrany tryb globalnie.
Używaj go w środowisku deweloperskim lub w widoku podglądu z widoczną kontrolką resetowania.

| Opcja providera | Znaczenie |
| --- | --- |
| `defaultMode` | Tryb początkowy, gdy żadna zapisana preferencja nie ma pierwszeństwa |
| `storageKey` | Klucz trwałego zapisu; domyślnie `prism-vision-mode` |
| `disablePersistence` | Uruchamia się bez odczytywania ani zapisywania przechowywanej preferencji |
| `attributeName` | Atrybut używany dla filtra; domyślnie `data-vision` |

Symulacja pomaga wykrywać rozróżnienia oparte wyłącznie na kolorze. Nie mierzy
kontrastu, nie potwierdza zgodności ze standardami ani nie zastępuje testów
z użyciem klawiatury i technologii asystujących.

## Tworzenie dostępnych ekranów {#compose-accessible-screens}

| Obszar | Odpowiedzialność aplikacji |
| --- | --- |
| Akcje tylko z ikoną | Zapewnij jasną nazwę dostępną, np. przez `aria-label`; użyj [`iconFocusRingProps`](./theme.md#mixins) dla zwartych, okrągłych obwódek fokusu ikon |
| Pola formularzy | Powiąż etykiety i opisy; połącz komunikaty błędów walidacji z odpowiednim polem |
| Okna dialogowe i szuflady (drawers) | Zweryfikuj fokus początkowy, działanie klawisza Escape oraz przywracanie fokusu |
| Tabele i porównania | Zachowaj nagłówki; udostępnij stan sortowania, zlokalizuj pola wyboru `AdminDataTable` za pomocą `selectionLabels` i użyj [`ComparisonScale`](./components.md#table) do porównań liczbowych ze wspólnym zakresem |
| Cele interaktywne i wyłączone kontrolki | Linki nawigacji okruszkowej (breadcrumb) wymuszają cele `24 × 24` px; niedostępne akcje paska narzędzi `Editor` są faktycznie wyłączone i pomijane w kolejności Tab; ustaw `interactive={false}` na dekoracyjnych etykietach [`MapMarker`](./maps.md#mapmarker), aby zastosować `inert` |
| Wyniki asynchroniczne | Obsłuż stany ładowania, braku danych i błędu; ogłaszaj istotne zmiany |
| Kolory statusu | Oprócz koloru dodaj tekst lub ikonę o rozpoznawalnym kształcie |
| Ruch i animacje | Respektuj preferencje ograniczonego ruchu |

Zacznij od semantyki bazowej kontrolki. Unikaj zastępowania przycisku
klikalnym elementem `div`. Niestandardowe renderery i sloty mogą usuwać
semantykę zapewnianą przez domyślny komponent, dlatego zawsze testuj finalną kompozycję.

## Menu i popovery {#menus-and-popovers}

W ramach `createPrismTheme` lub `PrismProvider` menu, listy rozwijane Select oraz
popovery zwalniają obsługę wskaźnika, gdy `open` zmienia się na `false`. Ich animacja
wyjścia może dokończyć się w drzewie DOM, ale kolejne kliknięcie sąsiedniej kontrolki
działa natychmiast. Otwarte nakładki zachowują domyślne dla MUI zamykanie kliknięciem poza element (click-away),
nawigację klawiaturą oraz przywracanie fokusu. Zamknięcie menu wewnątrz okna dialogowego pozostawia
nadrzędne okno dialogowe w trybie modalnym.

Utrzymuj wyzwalacz zamontowany w drzewie i nadaj mu dostępną nazwę. Korzystaj z natywnego
zachowania klawisza Escape oraz przywracania fokusu; wyłączanie ich w celu skompensowania
animacji może uwięzić użytkowników klawiatury. Tam, gdzie interakcja wymaga natychmiastowego
usunięcia wizualnego, komponent MUI `Menu` eksportowany z `@omnitron-dev/prism/ui` przyjmuje
`transitionDuration={{ exit: 0 }}` w swoim standardowym publicznym API.

Przetestuj pierwsze kliknięcie po wyborze opcji, natychmiastowe ponowne otwarcie, Escape i
naciśnięcie Tab bezpośrednio po nim, a także menu wewnątrz okien dialogowych. Test, który ponawia
zablokowane kliknięcie aż do zakończenia animacji, może ukryć problem utraconego pierwszego kliknięcia.

## Pętla weryfikacji {#verification-loop}

Przejdź przez reprezentatywny ekran, używając wyłącznie klawiszy Tab, Shift+Tab, Enter, Space
oraz Escape. Sprawdź widoczność fokusu w obu motywach, a następnie przetestuj powiększenie i wąski
widok (viewport). Uruchom zestaw testów repozytorium `pnpm -F @omnitron-dev/prism test:a11y`
dla jego aplikacji testowej i dodaj testy dla własnych ekranów.
Zobacz [testowanie w React](../../testing/react.md), aby poznać przykłady na poziomie komponentów.
