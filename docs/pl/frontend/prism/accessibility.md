---
id: "pl/frontend/prism/accessibility"
slug: "/pl/docs/frontend/prism/accessibility"
title: "Dostępność"
description: "Symulacja widzenia, obsługa klawiatury i tworzenie dostępnych interfejsów w Prism."
locale: "pl"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "caa8a2526259d517"
---

# Dostępność {#accessibility}

Podścieżka dostępności pakietu Prism eksportuje narzędzia do **symulacji widzenia**:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` oraz
`VISION_MODE_OPTIONS`. Ogólne funkcje pomocnicze ARIA, linków pomijania, fokusu
i obsługi klawiatury znajdują się w `@omnitron-dev/prism/core` (`SkipLink`,
`srOnly`, `focusVisibleStyles`, `announceToScreenReader`, `ARIA_LABELS`,
`generateAriaId`, `combineAriaDescribedBy`, `getAriaExpanded`,
`handleListKeyDown` oraz `useOverlayFocusReturn`). Dostępność komponentów
zależy również od etykiet, semantyki i zachowania fokusu dostarczonych przez
aplikację.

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

Dostępne tryby to `normal`, `protanopia`, `deuteranopia`, `tritanopia` i
`achromatopsia`. Hook udostępnia również `toggle`, `reset` oraz `isFiltered`.
Provider instaluje filtry SVG i stosuje wybrany tryb globalnie. Używaj go w
środowisku deweloperskim lub podglądzie z widoczną kontrolką resetowania.

| Opcja providera | Znaczenie |
| --- | --- |
| `defaultMode` | Tryb początkowy, gdy nie ma zapisanej preferencji o wyższym priorytecie |
| `storageKey` | Klucz trwałości zapisu; domyślnie `prism-vision-mode` |
| `disablePersistence` | Uruchamia się bez odczytywania ani zapisywania przechowywanej preferencji |
| `attributeName` | Atrybut używany przez filtr; domyślnie `data-vision` |

Symulacja pomaga wykrywać rozróżnienia oparte wyłącznie na kolorze. Nie mierzy
kontrastu, nie potwierdza zgodności ze standardami ani nie zastępuje testów z
użyciem klawiatury i technologii asystujących.

## Tworzenie dostępnych ekranów {#compose-accessible-screens}

| Obszar | Odpowiedzialność aplikacji |
| --- | --- |
| Akcje zawierające wyłącznie ikonę | Zapewnij czytelną nazwę dostępną, taką jak `aria-label`; użyj [`iconFocusRingProps`](./theme.md#mixins) dla zwartych, okrągłych obramowań fokusu wokół ikon |
| Pola wprowadzania | Powiąż etykiety i opisy; połącz komunikaty błędów walidacji z odpowiednim polem |
| Okna dialogowe i panele boczne (drawer) | Zweryfikuj fokus początkowy, obsługę klawisza Escape oraz przywracanie fokusu; tymczasowe komponenty `Drawer` automatycznie podłączają `aria-labelledby` na podstawie widocznego `title`, obsługują zlokalizowane `closeLabel`, wymuszają przycisk zamykania o wymiarach `44 × 44` px oraz przyjmują uporządkowaną tablicę `fallbackFocusRef` przez `useOverlayFocusReturn` (sprawdzając `visualViewport`, przycinające kontenery przewijane i nakładające się elementy sticky) |
| Tabele i porównania | Zachowaj nagłówki; ujawniaj stan sortowania, lokalizuj pola wyboru `AdminDataTable` za pomocą `selectionLabels`, przekazuj `viewportRef`, gdy panel szczegółów wiersza wymaga trwałego awaryjnego celu fokusu po odświeżeniu lub w stanie pustym, dostarczaj stabilne klucze wierszy (`rowKey` lub `row.id`), aby `AdminDataTable` zachowywało fokus klawiatury podczas aktualizacji `refreshing` w tle (w tym wewnątrz rozwiniętych wierszy szczegółów z kluczami) oraz przejść paginacji (w tym stron, które stają się puste), polegaj na automatycznym poziomym odsłanianiu przyciętych kontrolek `:focus-visible` oraz zawijaniu akcji zbiorczych przy powiększeniu tekstu do 200%, a do porównań liczbowych o wspólnym zakresie używaj [`ComparisonScale`](./components.md#table) |
| Elementy interaktywne i wyłączone kontrolki | Linki okruszków (breadcrumb) wymuszają cele o rozmiarze `24 × 24` px; przewijane `Tabs` używają wewnętrznych obrysów fokusu (`outlineOffset: -4`) i anulują odroczone przywracanie fokusu po zamknięciu, jeśli fokus przeniesie się w inne miejsce; `ConfirmDialog` przenosi fokus na `[role="dialog"]`, gdy `busy` lub `disabled` wyłącza aktywny przycisk akcji, dzięki czemu `Escape` pozostaje wewnątrz okna dialogowego; `FilterToolbar` udostępnia `aria-pressed` na chipach logicznych oraz granice `<fieldset>`/`<legend>` dla zakresów liczbowych; `DurationPicker` zgłasza nieprawidłowe wersje robocze przez `onValidityChange` i `role="alert"`; niedostępne akcje paska narzędzi `Editor` są faktycznie wyłączone i pomijane w kolejności Tab; ustaw `interactive={false}` na dekoracyjnych etykietach [`MapMarker`](./maps.md#mapmarker), aby zastosować `inert` |
| Wyniki asynchroniczne | Zapewnij stany ładowania, pustych danych i błędów; ogłaszaj istotne zmiany |
| Kolory statusów | Oprócz koloru dołącz tekst lub kształt ikony |
| Ruch | Szanuj preferencje ograniczonego ruchu (`autoScroll` w `FormAlert` przełącza się na `'instant'`, a tymczasowy `Drawer` używa `transitionDuration={0}` przy `prefers-reduced-motion: reduce`) |

Zacznij od semantyki bazowej kontrolki. Unikaj zastępowania przycisku klikalnym
elementem `div`. Niestandardowe renderery i sloty mogą usuwać semantykę
dostarczaną przez domyślny komponent, dlatego zawsze testuj finalną kompozycję.

## Menu i okna popover {#menus-and-popovers}

W ramach `createPrismTheme` lub `PrismProvider` menu, listy rozwijane Select
oraz okna popover zwalniają obsługę zdarzeń wskaźnika, gdy `open` zmienia się
na `false`. Ich animacja zamykania może dokończyć się w drzewie DOM, ale kolejne
kliknięcie sąsiedniej kontrolki działa natychmiast. Otwarte nakładki zachowują
zachowanie MUI dla kliknięcia poza elementem (click-away), nawigację klawiaturą
oraz przywracanie fokusu. Zamknięcie menu wewnątrz okna dialogowego pozostawia
nadrzędne okno dialogowe w trybie modalnym.

Utrzymuj wyzwalacz zamontowany w drzewie i nadaj mu nazwę dostępną. Korzystaj
z natywnej obsługi klawisza Escape i przywracania fokusu; wyłączanie ich w celu
zrekompensowania animacji może uwięzić użytkowników klawiatury. Komponenty
`Select`, `TextField` (z `select`), `Field.Select`, selektor jednostek w
`DurationPicker` oraz menu paginacji tabeli w Prism resetują również wędrujący
fokus menu do wybranej opcji po szybkim naciśnięciu Escape i ponownym otwarciu
bez ponownego montowania pola. W `AdminDataTable` każde otwarte menu liczby
wierszy na stronę renderowane w portalu jest natychmiast zamykane, jeśli przerwie
je operacja odczytu. Tam, gdzie interakcja wymaga natychmiastowego usunięcia
wizualnego, komponent MUI `Menu` eksportowany z `@omnitron-dev/prism/ui`
akceptuje `transitionDuration={{ exit: 0 }}` poprzez swoje zwykłe publiczne API.

Przetestuj pierwsze kliknięcie po dokonaniu wyboru, natychmiastowe ponowne
otwarcie, sekwencję Escape i Tab oraz menu wewnątrz okien dialogowych. Test,
który ponawia zablokowane kliknięcie aż do zakończenia animacji, może ukryć
utracone pierwsze kliknięcie.

## Pętla weryfikacji {#verification-loop}

Przejdź przez reprezentatywny ekran, używając wyłącznie klawiszy Tab,
Shift+Tab, Enter, Space oraz Escape. Sprawdź widoczność fokusu w obu motywach,
a następnie przetestuj powiększenie i wąski obszar widoku (viewport). Uruchom
zestaw testów repozytorium `pnpm -F @omnitron-dev/prism test:a11y` dla jego
aplikacji testowej i dodaj testy dla własnych ekranów. Przeczytaj
[Testowanie w React](../../testing/react.md), aby zobaczyć przykłady na poziomie
komponentów.
