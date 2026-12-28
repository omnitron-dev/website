---
id: "pl/frontend/prism/accessibility"
slug: "/pl/docs/frontend/prism/accessibility"
title: "Dostępność"
description: "Symulacja widzenia, obsługa klawiatury i komponowanie dostępnych interfejsów w Prism."
locale: "pl"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "1aff8a8989a7b0ee"
---

# Dostępność {#accessibility}

Podścieżka dostępności w Prism eksportuje narzędzia do **symulacji widzenia**:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` oraz
`VISION_MODE_OPTIONS`. Ogólne funkcje pomocnicze ARIA, skip-link, obsługi
fokusu i klawiatury znajdują się w `@omnitron-dev/prism/core` (`SkipLink`,
`srOnly`, `focusVisibleStyles`, `announceToScreenReader`, `ARIA_LABELS`,
`generateAriaId`, `combineAriaDescribedBy`, `getAriaExpanded`,
`handleListKeyDown` oraz `useOverlayFocusReturn`). Dostępność komponentów
zależy również od etykiet, semantyki i zachowania fokusu zapewnianych przez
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

Dostępne tryby to `normal`, `protanopia`, `deuteranopia`, `tritanopia` oraz
`achromatopsia`. Hook udostępnia także `toggle`, `reset` oraz `isFiltered`.
Provider instaluje filtry SVG i stosuje wybrany tryb globalnie.
Używaj go na powierzchni deweloperskiej lub podglądu z widoczną kontrolką
resetowania.

| Opcja providera | Znaczenie |
| --- | --- |
| `defaultMode` | Tryb początkowy, gdy żadna zapisana preferencja nie ma pierwszeństwa |
| `storageKey` | Klucz zapisu; domyślnie `prism-vision-mode` |
| `disablePersistence` | Uruchamia bez odczytu ani zapisu przechowywanej preferencji |
| `attributeName` | Atrybut używany dla filtra; domyślnie `data-vision` |

Symulacja pomaga wykrywać rozróżnienia oparte na kolorze. Nie mierzy
kontrastu, nie potwierdza zgodności ze standardami ani nie zastępuje testów
klawiatury oraz technologii asystujących.

## Komponowanie dostępnych ekranów {#compose-accessible-screens}

| Obszar | Odpowiedzialność aplikacji |
| --- | --- |
| Akcje tylko z ikoną | Zapewnij jasną nazwę dostępną, taką jak `aria-label` |
| Pola wprowadzania | Powiąż etykiety i opisy; podepnij błędy walidacji do pola |
| Okna dialogowe i szuflady | Zweryfikuj początkowy fokus, obsługę klawisza Escape i przywracanie fokusu |
| Tabele | Zachowaj nagłówki; udostępnij stan sortowania i opisz etykietami akcje w wierszach |
| Wyniki asynchroniczne | Zapewnij stany ładowania, pustych danych i błędów; ogłaszaj istotne zmiany |
| Kolory statusów | Oprócz koloru dołącz tekst lub kształt ikony |
| Ruch | Respektuj preferencje ograniczonego ruchu |

Zacznij od semantyki bazowej kontrolki. Unikaj zastępowania przycisku
klikalnym elementem `div`. Niestandardowe renderery i sloty mogą usuwać
semantykę dostarczaną przez domyślny komponent, dlatego przetestuj finalną
kompozycję.

## Menu i popovery {#menus-and-popovers}

Pod kontrolą `createPrismTheme` lub `PrismProvider` menu, listy rozwijane
Select i popovery zwalniają obsługę wskaźnika, gdy `open` zmienia się na
`false`. Ich animacja zamykania może kończyć się w drzewie DOM, ale kolejne
kliknięcie sąsiedniej kontrolki działa natychmiast. Otwarte nakładki zachowują
obsługę kliknięcia poza obszarem z MUI, nawigację klawiaturą i przywracanie
fokusu. Zamknięcie menu wewnątrz okna dialogowego pozostawia nadrzędne okno
dialogowe modalne.

Utrzymuj wyzwalacz zamontowany i nadaj mu dostępną nazwę. Korzystaj z
natywnego zachowania klawisza Escape i przywracania fokusu; wyłączanie go w
celu obejścia animacji może uwięzić użytkowników klawiatury. Tam, gdzie
interakcja wymaga natychmiastowego usunięcia wizualnego, komponent `Menu` z
MUI eksportowany z `@omnitron-dev/prism/ui` akceptuje
`transitionDuration={{ exit: 0 }}` poprzez swoje zwykłe publiczne API.

Przetestuj pierwsze kliknięcie po wyborze, natychmiastowe ponowne otwarcie,
Escape a następnie Tab oraz menu wewnątrz okien dialogowych. Test, który
ponawia zablokowane kliknięcie aż do zakończenia animacji, może ukryć
utracone pierwsze kliknięcie.

## Pętla weryfikacji {#verification-loop}

Przejdź przez reprezentatywny ekran wyłącznie za pomocą klawiszy Tab,
Shift+Tab, Enter, Space i Escape. Sprawdź widoczność fokusu w obu motywach,
a następnie przetestuj powiększenie oraz wąski widok. Uruchom zestaw testów
`pnpm -F @omnitron-dev/prism test:a11y` z repozytorium dla jego aplikacji
testowej i dodaj własne sprawdzenia dla swoich ekranów. Przeczytaj
[Testowanie Reacta](../../testing/react.md), aby zobaczyć przykłady na
poziomie komponentów.
