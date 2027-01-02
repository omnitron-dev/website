---
id: "pl/frontend/prism/accessibility"
slug: "/pl/docs/frontend/prism/accessibility"
title: "Dostępność"
description: "Symulacja widzenia, obsługa klawiatury oraz tworzenie dostępnych interfejsów za pomocą Prism."
locale: "pl"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "1bebba442f335ccb"
---

# Dostępność {#accessibility}

Podścieżka dostępności pakietu Prism eksportuje narzędzia do **symulacji widzenia**:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` oraz
`VISION_MODE_OPTIONS`. Ogólne funkcje pomocnicze dla ARIA, łączy pomijania (skip-link),
fokusu i klawiatury znajdują się w `@omnitron-dev/prism/core` (`SkipLink`, `srOnly`, `focusVisibleStyles`,
`announceToScreenReader`, `ARIA_LABELS`, `generateAriaId`,
`combineAriaDescribedBy`, `getAriaExpanded`, `handleListKeyDown` oraz
`useOverlayFocusReturn`). Dostępność komponentów zależy również od etykiet,
semantyki i obsługi fokusu dostarczanych przez aplikację.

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
Dostawca (provider) instaluje filtry SVG i stosuje wybrany tryb globalnie.
Należy go używać w środowisku deweloperskim lub w widoku podglądu z widoczną kontrolką resetowania.

| Opcja dostawcy | Znaczenie |
| --- | --- |
| `defaultMode` | Tryb początkowy, gdy żadna zapisana preferencja nie ma pierwszeństwa |
| `storageKey` | Klucz utrwalania; domyślnie `prism-vision-mode` |
| `disablePersistence` | Uruchamia bez odczytywania ani zapisywania przechowywanej preferencji |
| `attributeName` | Atrybut używany przez filtr; domyślnie `data-vision` |

Symulacja pomaga wykrywać rozróżnienia oparte na kolorze. Nie mierzy jednak
kontrastu, nie potwierdza zgodności ze standardami ani nie zastępuje testów
obsługi klawiatury i technologii wspomagających.

## Tworzenie dostępnych ekranów {#compose-accessible-screens}

| Obszar | Odpowiedzialność aplikacji |
| --- | --- |
| Akcje tylko z ikoną | Zapewnij czytelną nazwę dostępną, np. `aria-label`; użyj [`iconFocusRingProps`](./theme.md#mixins) dla kompaktowych okrągłych obramowań fokusu ikon |
| Pola wprowadzania | Powiąż etykiety i opisy; połącz komunikaty błędów walidacji z odpowiednim polem |
| Okna dialogowe i panele boczne (drawers) | Zweryfikuj początkowy fokus, obsługę klawisza Escape oraz przywracanie fokusu |
| Tabele i porównania | Zachowuj nagłówki; udostępniaj stan sortowania, zlokalizuj pola wyboru `AdminDataTable` za pomocą `selectionLabels`, przekazuj stabilne klucze wierszy (`rowKey` lub `row.id`), aby `AdminDataTable` mógł zaparkować i przywrócić fokus klawiatury podczas aktualizacji `refreshing` w tle (w tym wewnątrz rozwiniętych wierszy szczegółów z kluczami) oraz podczas przejść stronicowania klawiaturą (w tym na stronach, które stają się puste), a także użyj [`ComparisonScale`](./components.md#table) do porównań liczbowych o wspólnym zakresie |
| Elementy interaktywne i wyłączone kontrolki | Linki nawigacji okruszkowej (breadcrumb) wymuszają rozmiar obszaru docelowego `24 × 24` px; przewijane `Tabs` używają wewnętrznych obrysów fokusu (`outlineOffset: -4`), aby obramowanie fokusu nie było przycinane na obu krawędziach obszaru przewijania; `ConfirmDialog` przenosi fokus na `[role="dialog"]`, gdy stan zajętości wyłącza przycisk akcji, dzięki czemu `Escape` pozostaje wewnątrz okna dialogowego; niedostępne akcje paska narzędzi `Editor` są rzeczywiście wyłączone i pomijane w kolejności Tab; ustaw `interactive={false}` dla dekoracyjnych etykiet [`MapMarker`](./maps.md#mapmarker), aby zastosować `inert` |
| Wyniki asynchroniczne | Zapewnij stany ładowania, pustego wyniku oraz błędu; ogłaszaj istotne zmiany |
| Kolory statusów | Oprócz koloru dołącz tekst lub ikonę o odpowiednim kształcie |
| Ruch | Respektuj preferencje ograniczonego ruchu (reduced-motion) |

Zacznij od semantyki bazowej kontrolki. Unikaj zastępowania przycisku klikalnym elementem `div`. Niestandardowe renderery i sloty mogą usuwać semantykę dostarczaną domyślnie przez komponent, dlatego zawsze testuj finalną kompozycję.

## Menu i popovery {#menus-and-popovers}

W konfiguracji z `createPrismTheme` lub `PrismProvider` menu, listy rozwijane `Select` oraz popovery zwalniają obsługę zdarzeń wskaźnika, gdy `open` zmienia wartość na `false`. Ich animacja wyjścia może dokończyć się w DOM, ale kolejne kliknięcie sąsiedniej kontrolki działa natychmiast. Otwarte nakładki zachowują zachowanie MUI dla kliknięcia poza obszarem (click-away), nawigację klawiaturą oraz przywracanie fokusu. Zamknięcie menu wewnątrz okna dialogowego pozostawia nadrzędne okno dialogowe w trybie modalnym.

Utrzymuj element wyzwalający (trigger) zamontowany i nadaj mu dostępną nazwę. Korzystaj z natywnego zachowania klawisza Escape oraz przywracania fokusu; wyłączanie go w celu zrekompensowania animacji może uwięzić użytkowników klawiatury. Komponenty Prism `Select`, `TextField` (z `select`), `Field.Select` oraz menu stronicowania tabeli resetują również wędrujący fokus menu do wybranej opcji przy szybkim naciśnięciu Escape i ponownym otwarciu bez ponownego montowania pola. W `AdminDataTable` każde otwarte portalowe menu liczby wierszy na stronę jest natychmiast zamykane, jeśli przerwie je operacja odczytu. Tam, gdzie interakcja wymaga natychmiastowego wizualnego usunięcia, komponent MUI `Menu` eksportowany z `@omnitron-dev/prism/ui` akceptuje `transitionDuration={{ exit: 0 }}` poprzez swoje standardowe publiczne API.

Przetestuj pierwsze kliknięcie po wyborze, natychmiastowe ponowne otwarcie, Escape a następnie Tab oraz menu wewnątrz okien dialogowych. Test, który ponawia zablokowane kliknięcie aż do zakończenia animacji, może ukryć utracone pierwsze kliknięcie.

## Pętla weryfikacji {#verification-loop}

Przejdź przez reprezentatywny ekran, używając wyłącznie klawiszy Tab, Shift+Tab, Enter, Space i Escape. Sprawdź widoczność fokusu w obu motywach, a następnie przetestuj powiększenie oraz wąski obszar widoku (viewport). Uruchom zestaw testów repozytorium `pnpm -F @omnitron-dev/prism test:a11y` dla aplikacji testowej i dodaj sprawdzenia dla własnych ekranów. Przeczytaj [Testowanie Reacta](../../testing/react.md), aby zapoznać się z przykładami na poziomie komponentów.
