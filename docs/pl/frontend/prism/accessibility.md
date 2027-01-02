---
id: "pl/frontend/prism/accessibility"
slug: "/pl/docs/frontend/prism/accessibility"
title: "Dostępność"
description: "Symulacja widzenia, obsługa klawiatury oraz tworzenie dostępnych interfejsów w Prism."
locale: "pl"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "5ff5bc6cf3dbbde0"
---

# Dostępność {#accessibility}

Podścieżka dostępności w Prism eksportuje narzędzia do **symulacji widzenia**:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` oraz
`VISION_MODE_OPTIONS`. Ogólne funkcje pomocnicze dla ARIA, linków pomijających, fokusu
i klawiatury znajdują się w `@omnitron-dev/prism/core` (`SkipLink`, `srOnly`,
`focusVisibleStyles`, `announceToScreenReader`, `ARIA_LABELS`, `generateAriaId`,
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
Używaj go w środowisku deweloperskim lub podglądzie z widoczną kontrolką resetowania.

| Opcja providera | Znaczenie |
| --- | --- |
| `defaultMode` | Tryb początkowy, gdy żadne zapisane preferencje nie mają pierwszeństwa |
| `storageKey` | Klucz trwałości; domyślnie `prism-vision-mode` |
| `disablePersistence` | Uruchamia się bez odczytywania ani zapisywania przechowywanej preferencji |
| `attributeName` | Atrybut używany dla filtra; domyślnie `data-vision` |

Symulacja pomaga wykrywać rozróżnienia zależne od kolorów. Nie mierzy
kontrastu, nie potwierdza zgodności ze standardami ani nie zastępuje testów
klawiaturą oraz technologiami asystującymi.

## Tworzenie dostępnych ekranów {#compose-accessible-screens}

| Obszar | Odpowiedzialność aplikacji |
| --- | --- |
| Akcje tylko z ikoną | Zapewnij czytelną nazwę dostępną, taką jak `aria-label`; użyj [`iconFocusRingProps`](./theme.md#mixins) dla kompaktowych, okrągłych obramowań fokusu ikon |
| Pola wprowadzania | Powiąż etykiety i opisy; połącz komunikaty błędów walidacji z polem |
| Okna dialogowe i szuflady | Zweryfikuj początkowy fokus, obsługę klawisza Escape i przywracanie fokusu; tymczasowe komponenty `Drawer` automatycznie podłączają `aria-labelledby` z widocznego `title`, obsługują zlokalizowane `closeLabel`, wymuszają przycisk zamykania o wymiarach `44 × 44` px oraz przyjmują uporządkowaną tablicę `fallbackFocusRef` przez `useOverlayFocusReturn` (sprawdzając `visualViewport`, przycinające kontenery przewijania i nakładające się elementy sticky) |
| Tabele i porównania | Zachowaj nagłówki; ujawniaj stan sortowania, lokalizuj pola wyboru `AdminDataTable` za pomocą `selectionLabels`, przekazuj `viewportRef`, gdy szuflada szczegółów wiersza potrzebuje trwałego zapasowego fokusu między odświeżeniami/pustymi stanami, podawaj stabilne klucze wierszy (`rowKey` lub `row.id`), aby `AdminDataTable` zachowywał fokus klawiatury i niezapisane edycje komórek podczas aktualizacji `refreshing` w tle, rozwijania/sortowania wierszy (płaskie siostrzane wiersze `detail:`), wyłączonych kontrolek nagłówka, znikających akcji masowych oraz przejść paginacji (w tym stron, które stają się puste), polegaj na automatycznym poziomym odsłanianiu przyciętych kontrolek `:focus-visible` oraz `scrollMarginBlock` zawijającym akcje masowe przy rozmiarze tekstu 200%, a do porównań liczbowych ze wspólnym zakresem używaj [`ComparisonScale`](./components.md#table) |
| Cele interaktywne i wyłączone kontrolki | Linki okruszków (breadcrumb) wymuszają cele o rozmiarze `24 × 24` px; przewijane `Tabs` używają wewnętrznych obrysów fokusu (`outlineOffset: -4`) i anulują odroczone przywracanie fokusu po zamknięciu, jeśli fokus przeniesie się gdzie indziej; `ConfirmDialog` przenosi fokus na `[role="dialog"]`, gdy `busy` lub `disabled` wyłącza sfocusowany przycisk akcji, dzięki czemu `Escape` pozostaje wewnątrz okna dialogowego; `FilterToolbar` udostępnia `aria-pressed` na chipach logicznych oraz granice `<fieldset>`/`<legend>` dla zakresów liczbowych; `DurationPicker` zawija długie przetłumaczone etykiety jednostek przy dużym powiększeniu i zgłasza nieprawidłowe wersje robocze przez `onValidityChange` oraz `role="alert"`; `CountrySelect` ogłasza każdy kraj raz, utrzymując dekoracyjne flagi poza drzewem dostępności, a samodzielny `FlagIcon` zachowuje `role="img"` + `aria-label` w zapasowych elementach błędu obrazu; niedostępne akcje paska narzędzi `Editor` są faktycznie wyłączone i pomijane w kolejności Tab; ustaw `interactive={false}` na dekoracyjnych etykietach [`MapMarker`](./maps.md#mapmarker), aby zastosować `inert` |
| Wyniki asynchroniczne | Zapewnij stany ładowania, pusty oraz błędu; ogłaszaj istotne zmiany |
| Kolory statusu | Oprócz koloru uwzględnij tekst lub kształt ikony |
| Ruch | Respektuj preferencje ograniczonego ruchu (`autoScroll` w `FormAlert` przełącza się na `'instant'`, a tymczasowy `Drawer` używa `transitionDuration={0}` przy `prefers-reduced-motion: reduce`) |

Zacznij od semantyki bazowej kontrolki. Unikaj zastępowania przycisku
klikalnym elementem `div`. Niestandardowe renderery i sloty mogą usuwać
semantykę dostarczaną przez domyślny komponent, dlatego przetestuj finalną kompozycję.

## Menu i okna popover {#menus-and-popovers}

W ramach `createPrismTheme` lub `PrismProvider` menu, listy rozwijane Select oraz
okna popover zwalniają obsługę wskaźnika, gdy `open` przyjmie wartość `false`. Ich
animacja wyjścia może dokończyć się w DOM, ale kolejne kliknięcie sąsiedniej kontrolki
działa natychmiast. Otwarte nakładki zachowują obsługę kliknięć poza obszarem, nawigację
klawiaturą oraz przywracanie fokusu z MUI. Zamknięcie menu wewnątrz okna dialogowego
pozostawia nadrzędne okno dialogowe modalnym.

Utrzymuj wyzwalacz zamontowany i nadaj mu nazwę dostępną. Korzystaj z natywnego
zachowania Escape i przywracania fokusu; wyłączanie go w celu skompensowania
animacji może uwięzić użytkowników klawiatury. Komponenty `Select`, `TextField` (z
`select`), `Field.Select`, selektor jednostek `DurationPicker` oraz menu paginacji
tabeli z Prism również resetują wędrujący fokus menu do wybranej opcji przy szybkim
użyciu Escape + ponownym otwarciu bez ponownego montowania pola. W `AdminDataTable`
każde otwarte w portalu menu liczby wierszy na stronę jest zamykane natychmiast,
jeśli przerwie je odczyt. Tam, gdzie interakcja wymaga natychmiastowego usunięcia
wizualnego, komponent `Menu` z MUI eksportowany z `@omnitron-dev/prism/ui` przyjmuje
`transitionDuration={{ exit: 0 }}` poprzez swoje zwykłe publiczne API.

Przetestuj pierwsze kliknięcie po wyborze, natychmiastowe ponowne otwarcie, Escape
po którym następuje Tab oraz menu wewnątrz okien dialogowych. Test ponawiający
zablokowane kliknięcie aż do zakończenia animacji może ukryć utracone pierwsze kliknięcie.

## Pętla weryfikacji {#verification-loop}

Przejdź po reprezentatywnym ekranie używając wyłącznie klawiszy Tab, Shift+Tab, Enter,
Space i Escape. Sprawdź widoczny fokus w obu motywach, a następnie przetestuj
powiększenie oraz wąski viewport. Uruchom zestaw testów `pnpm -F @omnitron-dev/prism test:a11y`
w repozytorium dla aplikacji testowej i dodaj sprawdzenia dla własnych ekranów.
Przeczytaj [Testowanie w React](../../testing/react.md), aby zobaczyć przykłady na poziomie komponentów.
