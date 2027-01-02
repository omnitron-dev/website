---
id: "pl/frontend/prism/accessibility"
slug: "/pl/docs/frontend/prism/accessibility"
title: "Dostępność"
description: "Symulacja widzenia, obsługa klawiatury oraz tworzenie dostępnych interfejsów w Prism."
locale: "pl"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "360d51da6d1ec533"
---

# Dostępność {#accessibility}

Podścieżka dostępności w Prism eksportuje narzędzia do **symulacji widzenia**:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` oraz
`VISION_MODE_OPTIONS`. Ogólne narzędzia pomocnicze dla ARIA, linków pomijających,
zarządzania fokusem i obsługi klawiatury znajdują się w
`@omnitron-dev/prism/core` (`SkipLink`, `srOnly`, `focusVisibleStyles`,
`announceToScreenReader`, `ARIA_LABELS`, `generateAriaId`,
`combineAriaDescribedBy`, `getAriaExpanded`, `handleListKeyDown` oraz
`useOverlayFocusReturn`). Dostępność komponentów zależy również od etykiet,
semantyki i zachowania fokusa dostarczonych przez aplikację.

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
`achromatopsia`. Hook udostępnia także `toggle`, `reset` i `isFiltered`.
Provider instaluje filtry SVG i stosuje wybrany tryb globalnie.
Używaj go w widoku deweloperskim lub podglądzie razem z widoczną kontrolką
resetowania.

| Opcja providera | Znaczenie |
| --- | --- |
| `defaultMode` | Tryb początkowy, gdy żadne zapisane ustawienie nie ma pierwszeństwa |
| `storageKey` | Klucz trwałości zapisu; domyślnie `prism-vision-mode` |
| `disablePersistence` | Uruchamia się bez odczytywania ani zapisywania przechowywanej preferencji |
| `attributeName` | Atrybut używany dla filtra; domyślnie `data-vision` |

Symulacja pomaga wykryć rozróżnienia oparte na kolorach. Nie mierzy jednak
kontrastu, nie potwierdza zgodności ze standardami ani nie zastępuje testów z
użyciem klawiatury oraz technologii asystujących.

## Tworzenie dostępnych ekranów {#compose-accessible-screens}

| Obszar | Odpowiedzialność aplikacji |
| --- | --- |
| Akcje oparte na samej ikonie | Zapewnij czytelną nazwę dostępną, taką jak `aria-label`; użyj [`iconFocusRingProps`](./theme.md#mixins) dla kompaktowych, okrągłych obwódek fokusa ikon |
| Pola formularzy | Powiąż etykiety i opisy; połącz błędy walidacji z odpowiednim polem |
| Okna dialogowe i szuflady | Zweryfikuj początkowy fokus, zachowanie klawisza Escape oraz przywracanie fokusa |
| Tabele i porównania | Zachowaj nagłówki; ujawniaj stan sortowania, lokalizuj pola wyboru `AdminDataTable` za pomocą `selectionLabels`, podawaj stabilne klucze wierszy (`rowKey` lub `row.id`), aby `AdminDataTable` mógł zaparkować i przywrócić fokus klawiatury podczas aktualizacji `refreshing` w tle, oraz używaj [`ComparisonScale`](./components.md#table) do porównań liczbowych we wspólnym zakresie |
| Cele interaktywne i wyłączone kontrolki | Linki nawigacji okruszkowej wymuszają rozmiar celu `24 × 24` px; niedostępne akcje paska narzędzi `Editor` są faktycznie wyłączone i pomijane w kolejności Tab; ustaw `interactive={false}` na dekoracyjnych etykietach [`MapMarker`](./maps.md#mapmarker), aby zastosować `inert` |
| Wyniki asynchroniczne | Zapewnij stany ładowania, pustego widoku i błędu; ogłaszaj istotne zmiany |
| Kolory statusów | Oprócz koloru dołącz tekst lub kształt ikony |
| Ruch | Respektuj preferencje ograniczonego ruchu |

Zacznij od semantyki bazowej kontrolki. Unikaj zastępowania przycisku klikalnym
elementem `div`. Niestandardowe renderery i sloty mogą usuwać semantykę
dostarczaną domyślnie przez komponent, dlatego testuj finalną kompozycję.

## Menu i popovery {#menus-and-popovers}

W ramach `createPrismTheme` lub `PrismProvider` menu, listy rozwijane Select oraz
popovery zwalniają wejście wskaźnika, gdy `open` zmienia się na `false`. Ich
animacja wyjścia może kończyć się w DOM, ale kolejne kliknięcie sąsiedniej
kontrolki działa natychmiast. Otwarte nakładki zachowują domyślne dla MUI
zamykanie po kliknięciu poza obszarem, nawigację klawiaturą oraz przywracanie
fokusa. Zamknięcie menu wewnątrz okna dialogowego pozostawia nadrzędny dialog w
stanie modalnym.

Utrzymuj wyzwalacz zamontowany i nadaj mu czytelną nazwę dostępną. Korzystaj z
natywnego zachowania klawisza Escape i przywracania fokusa; wyłączanie ich w
celu skompensowania animacji może uwięzić użytkowników klawiatury. Komponenty
`Select`, `TextField` (z `select`), `Field.Select` oraz menu paginacji tabel w
Prism resetują również wędrujący fokus menu do wybranej opcji przy szybkim
naciśnięciu Escape i ponownym otwarciu bez ponownego montowania pola. Tam,
gdzie interakcja wymaga natychmiastowego usunięcia wizualnego, komponent MUI
`Menu` eksportowany z `@omnitron-dev/prism/ui` przyjmuje
`transitionDuration={{ exit: 0 }}` poprzez swoje zwykłe publiczne API.

Testuj pierwsze kliknięcie po wyborze, natychmiastowe ponowne otwarcie, Escape a
następnie Tab oraz menu wewnątrz okien dialogowych. Test ponawiający zablokowane
kliknięcie aż do zakończenia animacji może ukryć utracone pierwsze kliknięcie.

## Pętla weryfikacji {#verification-loop}

Nawiguj po reprezentatywnym ekranie wyłącznie za pomocą klawiszy Tab, Shift+Tab,
Enter, Space i Escape. Sprawdź widoczny fokus w obu motywach, a następnie
przetestuj powiększenie oraz wąski viewport. Uruchom zestaw
`pnpm -F @omnitron-dev/prism test:a11y` z repozytorium dla jego aplikacji
testowej i dodaj testy dla własnych ekranów. Przeczytaj
[Testowanie w React](../../testing/react.md), aby zobaczyć przykłady na poziomie
komponentów.
