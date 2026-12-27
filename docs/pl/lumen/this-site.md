---
id: "pl/lumen/this-site"
slug: "/pl/docs/lumen/this-site"
title: "Jak powstaje ten podręcznik"
description: "Zobacz, jak omnitron.dev buduje, weryfikuje i publikuje swoje strony, lokalne wyszukiwanie oraz eksporty do formatu Markdown."
locale: "pl"
canonicalId: "lumen/this-site"
canonicalSha256: "4d5ab4940a12fe19"
---

# Jak powstaje ten podręcznik {#how-this-manual-is-built}

To repozytorium korzysta ze zwykłego CLI narzędzia Lumen. Jego układ opiera się na komponentach nawigacyjnych Lumen oraz na współdzielonej identyfikacji wizualnej Prism używanej w Omnitron Console.

## Ścieżka budowania {#the-build-path}

1. Natywne zadanie `build` narzędzia Xec uruchamia Lumen, a następnie weryfikuje wygenerowane trasy. Plik `lumen.config.ts` deklaruje katalogi dokumentów i stron, układ SSR, współdzielony rejestr wysp oraz punkt wejścia klienta.
2. Lumen parsuje korpus dokumentacji, rozwiązuje publiczne trasy oraz sprawdza odnośniki wewnętrzne i kotwice.
3. Projekcja dla publicznych odbiorców dostarcza HTML, indeks wyszukiwania oraz eksporty w formacie Markdown.
4. Zarejestrowane przykłady React są renderowane w trakcie budowania z kontekstem strony, włącznie z modułami ładowanymi leniwie. Vite pakuje zadeklarowany punkt wejścia klienta; `LumenShell` utrzymuje widoczny statyczny podgląd do momentu zatwierdzenia jego interaktywnego zamiennika.
5. Ukończona generacja zastępuje poprzedni wynik dopiero po zapisaniu pełnego inwentarza. Nieudana weryfikacja zawartości zachowuje poprzednią generację.

Odczyt i przeszukiwanie tego statycznego podręcznika nie wymaga żadnego wywołania RPC aplikacji.

Polecenia budowania, sprawdzania, podglądu, trybu deweloperskiego i eksportu korpusu wczytują ten sam wykonywalny graf projektu, włącznie z `import.meta.glob` i surowymi importami źródeł. Integracje programistyczne używają `withLumenProject(root, async ({ config, build }) => { ... })` i kończą swoje działanie przed powrotem z tego wywołania zwrotnego.

Vite kompiluje zaufaną konfigurację, układ oraz renderer razem. Lokalne komponenty i importowane pakiety współdzielą zależności partnerskie Reacta z projektu. Lumen przechowuje skompilowane moduły serwerowe w pamięci podczas budowania i uruchamiania podglądu, włącznie z importami leniwymi. Pozwala to zaoszczędzić jeden zapis na każdy fragment JavaScript. Opublikowane pliki, inwentarz oraz migawka podglądu nadal wymagają miejsca na dysku.

Zasoby przeglądarkowe trafiają do paczki przez `clientEntry`, `stylesheets` lub `publicDir`. CSS importowany przez układ serwerowy lub zarejestrowane przykłady, wraz ze względnymi czcionkami i obrazami, trafia do tej samej zweryfikowanej generacji wynikowej. Kompilator zachowuje granice modułów ładowanych leniwie, dzięki czemu odroczony komponent przeglądarkowy nie jest ewaluowany podczas budowania niepowiązanego podglądu statycznego. Importy adresów URL zasobów po stronie serwera wymagają zasobów osadzonych lub jawnych publicznych adresów URL; konflikty w emitowanych plikach przerywają budowanie.

### Wstępne ładowanie czcionki używanej przez przeglądarkę {#client-asset-url}

Załóżmy, że arkusz stylów klienta odwołuje się do `./book.woff2`, a plik ten znajduje się obok modułu układu. Budowanie klienta może zmienić jego nazwę, dodając skrót zawartości. W układzie serwerowym zapytaj `clientAssetUrl` o wyemitowany adres URL, aby wstępne ładowanie i arkusz stylów żądały tego samego pliku.

```tsx
import type { LumenPageLayoutProps } from '@omnitron-dev/lumen';

export function Layout({ children, clientAssetUrl }: LumenPageLayoutProps) {
  const source = new URL(import.meta.resolve('./book.woff2'));
  const href = clientAssetUrl?.(source);
  return <>
    {href && <link rel="preload" as="font" type="font/woff2"
      crossOrigin="anonymous" href={href} />}
    <main>{children}</main>
  </>;
}
```

To wyszukanie nie emituje żadnych nowych plików. Adres URL zawiera już prefiks wdrożenia. Pomiń wstępne ładowanie, jeśli plik binarny został osadzony, źródło mapuje się na wiele plików wynikowych, pliku brakuje lub klient nie ma metadanych budowania. W panelu sieci przeglądarki przefiltruj żądania po `woff2` i upewnij się, że przy pierwszej wizycie wstępne ładowanie oraz CSS współdzielą jedno żądanie.

W przypadku identycznych arkuszy stylów serwera i klienta w tym samym katalogu zasobów Lumen może ponownie użyć jednego adresu URL w obu miejscach. Zachowanie obu odnośników chroni kaskadę stylów. Różne katalogi mogą inaczej rozwiązywać względne adresy URL, dlatego takie zasoby pozostają rozdzielone.

Lumen zbiera również [inicjalizator motywu](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr) oraz [pozycjonowanie paska bocznego](../frontend/prism/components.md#sidebar-position) z Prism podczas renderowania strony. Żaden z nich nie wymaga dodatkowego skryptu witryny.

### Zastępowanie kompletnej generacji {#replace-generation}

Publikacja zapisuje niewielki dziennik odzyskiwania przed przeniesieniem poprzedniego wyniku. Po przerwaniu procesu kolejne budowanie lub serwowanie weryfikuje własność i skróty plików przed zachowaniem kompletnej nowej generacji lub przywróceniem kompletnej poprzedniej. Polecenie `lumen serve` utrzymuje zweryfikowaną migawkę aż do zatrzymania; uruchom je ponownie, aby podejrzeć późniejsze budowanie. Nie kieruj innego serwera deweloperskiego na modyfikowalny katalog wynikowy podczas przebudowywania. Jest to odtwarzalna podmiana katalogów w lokalnym systemie plików macOS lub Linux z krótkim oknem podczas zmiany nazwy; publikacja w systemie Windows nie jest obsługiwana.

## Co jest interaktywne {#what-is-interactive}

- Nagłówek otwiera lokalne okno wyszukiwania Lumen.
- Zwykłe przykłady Prism zawierają swój początkowy podgląd oraz kod źródłowy w statycznym kodzie HTML. Ich kontrolki uaktywniają się, gdy procedury obsługi są gotowe. Przykłady natychmiastowe pozwalają asynchronicznemu ładowaniu dotrzeć do zewnętrznej granicy Lumen, która utrzymuje pełny statyczny podgląd; nie zastępują go symbolem ładowania. Przykłady wymagające bibliotek działających wyłącznie w przeglądarce jawnie oferują przycisk **Załaduj przykład**, zamiast po cichu kończyć się błędem podczas budowania.
- [Eksplorator architektury Lumen](./architecture.md#explore-the-pipeline) prezentuje odtwarzalne wyniki kompilatora i korpusu oraz prawdziwą lokalną interakcję React, korzystając z tego samego rejestru przykładów Prism.
- Indeks API filtruje wygenerowane symbole publiczne według pakietu, ścieżki importu i rodzaju.
- Przewodnik tworzenia treści uruchamia edytowalny kod JavaScript w ograniczonym workerze QuickJS i renderuje diagram Mermaid przy użyciu rzeczywistego silnika przeglądarki.
- Adnotacje typów i skład matematyczny są generowane podczas budowania i pozostają czytelne bez JavaScriptu.
- Menu motywu oferuje tryby Jasny, Ciemny oraz Systemowy. Zapamiętuje wybrany tryb; tryb Systemowy podąża za zmianami preferencji systemu operacyjnego. Wspólne tokeny kolorów są stosowane przed zamontowaniem po stronie klienta, a bieżące przełączanie motywu obsługuje PrismProvider.
- Znak w nagłówku rozwija się po najechaniu kursorem lub ustawieniu fokusu klawiaturą, a następnie powraca do pierwotnego stanu. Pozostaje nieruchomy, gdy włączona jest preferencja ograniczenia ruchu.
- Inwentarz API jest pobierany tylko wtedy, gdy na stronie znajduje się jego wyspa.
- Aktywna sekcja podąża za dokumentem na komputerach i urządzeniach mobilnych. Nawigacja okruszkowa kieruje do opublikowanych stron nadrzędnych. Na wąskim ekranie przycisk **Na tej stronie** otwiera odnośniki do sekcji oraz eksport do Markdown. Strony bez sekcji oferują menu **Opcje strony**.
- Odnośniki Poprzednia i Następna podążają za menu po lewej stronie w kolejności czytania. Gdy odnośnik przekracza granicę kategorii, wiersz kierunku podaje nazwę kategorii docelowej.
- Nawigacja i zawartość strony pozostają zwykłymi odnośnikami oraz statycznym kodem HTML. Kontrolki motywu i wyszukiwania uaktywniają się po przygotowaniu ich procedur obsługi po stronie klienta; dokument i nawigacja pozostają użyteczne bez JavaScriptu.

Inwentarz API jest generowany na podstawie publicznych manifestów pakietów oraz reeksportów TypeScript. Sprawdza, czy każdy punkt wejścia ma swój przewodnik; nie dowodzi natomiast, że każde zachowanie posiada kompletny przykład.

## Strona dla ludzi i narzędzi {#a-page-for-people-and-tools}

Interaktywne karty formatów odczytu oraz bezpośrednie odnośniki do kopii w formacie Markdown w tej sekcji wymagają Lumen 0.4.8 lub nowszego.

Wybierz format dla przewodnika tworzenia treści. Wszystkie trzy odnośniki są częścią statycznego dokumentu. Użyj klawiszy strzałek, aby przełączać karty, albo klawiszy Home i End, aby przejść na początek lub koniec.

:::tabs{label="Publiczne formaty odczytu"}
:::tab{label="HTML" value="html"}
Skorzystaj z [przewodnika tworzenia treści](./authoring.md), aby wypróbować diagram i piaskownicę.
:::
:::tab{label="Markdown" value="markdown"}
Przeczytaj [przewodnik tworzenia treści jako Markdown](/pl/docs/lumen/authoring.md), aby ponownie użyć jego tekstu i kodu.
:::
:::tab{label="Indeks dla agentów" value="agents"}
Znajdź publiczne dokumenty w [indeksie dla agentów](https://omnitron.dev/llms.txt).
:::
:::

Poniższy kod Markdown tworzy tę grupę. Dodaj wspólny atrybut `syncKey` do kilku grup na jednej stronie, gdy ten sam wybór powinien podążać za czytelnikiem. Nadaj pasującym opcjom tę samą wartość `value`.

```markdown
:::tabs{label="Public reading formats"}
:::tab{label="HTML" value="html"}
Use the [authoring guide](./authoring.md) to try the diagram and playground.
:::
:::tab{label="Markdown" value="markdown"}
Read the [authoring guide as Markdown](/docs/lumen/authoring.md) to reuse its text and code.
:::
:::tab{label="Agent index" value="agents"}
Find public documents in the [agent index](https://omnitron.dev/llms.txt).
:::
:::
```

## Zachowywanie publicznych odnośników {#preserving-public-links}

Migracja zapisuje inwentarz tras i kotwic poprzednio zbudowanej witryny w pliku `migration/url-contract.json`. Walidacja porównuje nowy wynik z tym kontraktem i sprawdza odnośniki wewnętrzne w wygenerowanym HTML, włącznie z docelowymi fragmentami. Zmiany treści muszą zachować kotwice przydatne zewnętrznie albo zapewnić jawne, zweryfikowane przekierowanie.

### Pakiety układu, wyszukiwania i migracji {#layout-search-and-migration-packages}

Ta witryna buduje swoją powłokę strony oraz lokalne wyszukiwanie z pakietu `@omnitron-dev/lumen-ui` i zachowuje zgodność tras z Docusaurus za pomocą `@omnitron-dev/lumen-migrate`:

| Punkt wejścia | Kluczowe eksporty |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages`, `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` & `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `formatParityReport` |

## Jak działają interaktywne przewodniki {#interactive-guides}

[Przewodnik krok po kroku po HTTP](../getting-started/quickstart.md#inside-the-call) wykorzystuje dwa przechwycone wywołania z opublikowanego SDK. Oba trafiają do tej samej lokalnej usługi Titan. Zmienia się wyłącznie wersja żądana przez klienta. Strona może wyświetlić żądanie, odpowiedź oraz pasujące identyfikatory bez działającego API.

[Kreator poleceń stosu](../omnitron/cli.md#inspect-one-stack) formatuje nazwy i opcje tylko do odczytu w przeglądarce. Lumen renderuje przykład na serwerze, a następnie aktywuje kontrolki, gdy do nich dotrzesz. Układ korzysta ze współdzielonej palety Prism, nawigacji po nagłówkach oraz przycisków kopiowania. Wspólne style SSR otrzymują odcisk palca raz na budowanie. Zwykłe listingi kodu pomijają dodatkowe opakowania wierszy, natomiast przykłady z adnotacjami je zachowują.

## Kod źródłowy i dystrybucja {#source-and-distribution}

Witryna i framework to osobne repozytoria. Czytelnicy mogą korzystać z formatu HTML, Markdown oraz indeksu dla agentów bez zakładania konta. Proces budowania na Pages pobiera pakiety anonimowo z [rejestru Omnitron](../getting-started/package-registry.md). Weryfikuje archiwa menedżera pakietów względem ich plików blokady oraz sprawdza zablokowane wersje pakietów w bazie OSV. Na Pages trafia wyłącznie zaakceptowany statyczny wynik.

CI instaluje wydane wersje Lumen i Prism z pliku blokady witryny, a następnie weryfikuje dokumentację względem dokładnego commita Omni zapisanego w pliku `src/data/api-index.json`. Ten commit może zawierać nowsze interfejsy API platformy, ale musi być już dostępny w serwisie GitHub przed wypchnięciem zmian witryny. Indeks API używa tej samej rewizji do odnośników do deklaracji. Pomyślne lokalne sprawdzenie źródeł nie dowodzi, że CI zdoła je pobrać.

Korzystaj ze zwykłego przepływu pracy Omnitron SDK w przypadku lokalnego check-outu deweloperskiego oraz z wydanych wersji pakietów przy dystrybucji. Nieopublikowany kandydat SDK musi zostać jawnie zakwalifikowany; lokalne dowiązanie zależności nie stanowi dowodu odtwarzalnej instalacji z rejestru. Przykłady na żywo muszą działać z zablokowaną wersją renderera.

Zobacz [współtworzenie projektu](../community/contributing.md), aby poznać przepływ pracy nad projektem, oraz [zgodność wersji](../reference/compatibility.md), aby sprawdzić obsługiwane wersje.


## Zobacz także {#see-also}

- [Architektura Lumen](./architecture.md)
- [Działająca prezentacja](./showcase.md)
- [Porównanie inżynierskie](./comparison.md)
- [Tworzenie dokumentacji](./authoring.md)
