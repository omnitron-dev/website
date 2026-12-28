---
id: "pl/lumen/this-site"
slug: "/pl/docs/lumen/this-site"
title: "Jak powstaje ten podręcznik"
description: "Zobacz, jak omnitron.dev buduje, weryfikuje i publikuje swoje strony, lokalną wyszukiwarkę oraz eksporty Markdown."
locale: "pl"
canonicalId: "lumen/this-site"
canonicalSha256: "bd5c28a7a50e36d9"
---

# Jak powstaje ten podręcznik {#how-this-manual-is-built}

To repozytorium korzysta ze standardowego interfejsu CLI narzędzia Lumen. Jego układ wykorzystuje komponenty nawigacyjne Lumen oraz wspólną identyfikację wizualną Prism stosowaną w Omnitron Console.

## Ścieżka budowania {#the-build-path}

1. Natywne zadanie `build` narzędzia Xec uruchamia Lumen, a następnie weryfikuje wyemitowane trasy. Plik `lumen.config.ts` deklaruje katalogi dokumentów i stron, układ SSR, współdzielony rejestr wysp oraz punkt wejścia po stronie klienta.
2. Lumen parsuje korpus dokumentacji, rozwiązuje publiczne trasy oraz sprawdza wewnętrzne odnośniki i kotwice.
3. Projekcja dla odbiorców publicznych dostarcza eksporty HTML, wyszukiwania i Markdown.
4. Zarejestrowane przykłady React renderują się z kontekstem strony podczas budowania, włącznie z modułami ładowanymi leniwie. Vite pakuje zadeklarowany punkt wejścia klienta; `LumenShell` utrzymuje widoczny statyczny podgląd do momentu zatwierdzenia jego interaktywnego odpowiednika.
5. Ukończona generacja zastępuje poprzednie wyjście po zapisaniu pełnego inwentarza. Nieudana weryfikacja treści zachowuje poprzednią generację.

Czytanie i przeszukiwanie tego statycznego podręcznika nie wymaga żadnego RPC aplikacji.

Polecenia budowania, sprawdzania, podglądu, trybu deweloperskiego i eksportu korpusu ładują ten sam wykonywalny graf projektu, w tym `import.meta.glob` oraz bezpośrednie importy surowych źródeł. Integracje programistyczne używają `withLumenProject(root, async ({ config, build }) => { ... })` i kończą swoją pracę przed powrotem tego wywołania zwrotnego.

Vite kompiluje zaufaną konfigurację, układ i renderer razem. Lokalne komponenty oraz importowane pakiety współdzielą zależności równorzędne (peer dependencies) Reacta z projektu. Lumen przechowuje skompilowane moduły serwerowe w pamięci podczas budowania i uruchamiania podglądu, w tym leniwe importy. Oszczędza to osobny zapis na każdy fragment JavaScript. Opublikowane pliki, inwentarz oraz migawka podglądu nadal wymagają miejsca na dysku.

Zasoby przeglądarkowe trafiają do projektu poprzez `clientEntry`, `stylesheets` lub `publicDir`. Pliki CSS importowane przez układ serwerowy lub zarejestrowane przykłady, wraz z ich względnymi czcionkami i obrazami, wchodzą do tej samej zweryfikowanej generacji wyjściowej. Kompilator zachowuje granice leniwych modułów, dzięki czemu odroczony komponent przeglądarkowy nie jest ewaluowany podczas budowania niepowiązanego podglądu statycznego. Serwerowe importy JavaScript adresów URL zasobów wymagają zasobów wbudowanych (inline) lub jawnych publicznych adresów URL; konflikty emitowanych plików przerywają budowanie błędem.

### Wstępne ładowanie czcionki używanej przez przeglądarkę {#client-asset-url}

Załóżmy, że arkusz stylów klienta odwołuje się do `./book.woff2`, a plik ten znajduje się obok modułu układu. Budowanie klienckie może zmienić jego nazwę, dodając skrót zawartości (content hash). W układzie serwerowym zapytaj `clientAssetUrl` o wyemitowany adres URL, aby wstępne ładowanie (preload) i arkusz stylów żądały tego samego pliku.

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

To wyszukiwanie nie emituje żadnych nowych plików. Adres URL zawiera już prefiks wdrożenia. Pomiń wstępne ładowanie, jeśli plik binarny został osadzony bezpośrednio (inline), źródło mapuje się na wiele plików wyjściowych, pliku brakuje lub klient nie ma metadanych budowania. W panelu sieciowym przeglądarki przefiltruj żądania według `woff2` i upewnij się, że przy pierwszej wizycie (cold visit) wstępne ładowanie i plik CSS współdzielą jedno żądanie.

Dla identycznych arkuszy stylów serwera i klienta w tym samym katalogu zasobów Lumen może ponownie użyć jednego adresu URL w obu miejscach. Zachowanie obu odsyłaczy utrzymuje poprawną kaskadę stylów. Różne katalogi mogą inaczej rozwiązywać względne adresy URL, dlatego takie zasoby pozostają rozdzielone.

Lumen zbiera również [inicjalizator motywu](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr) oraz [pozycjonowanie paska bocznego](../frontend/prism/components.md#sidebar-position) biblioteki Prism podczas renderowania strony. Żadne z nich nie wymaga osobnego skryptu witryny.

### Zastępowanie kompletnej generacji {#replace-generation}

Publikacja zapisuje niewielki dziennik odzyskiwania przed przeniesieniem poprzedniego wyjścia. Po przerwaniu kolejne budowanie lub uruchomienie serwera weryfikuje własność oraz skróty plików przed zachowaniem kompletnej nowej generacji lub przywróceniem kompletnej poprzedniej. Polecenie `lumen serve` utrzymuje zweryfikowaną migawkę aż do zatrzymania; zrestartuj je, aby podejrzeć późniejszą kompilację. Nie kieruj innego serwera deweloperskiego na modyfikowalny katalog wyjściowy podczas przebudowy. Jest to odzyskiwalna podmiana katalogu w lokalnym systemie plików macOS lub Linux, z krótkim momentem zmiany nazwy; publikacja w systemie Windows nie jest obsługiwana.

## Elementy interaktywne {#what-is-interactive}

- Nagłówek otwiera lokalne okno dialogowe wyszukiwania Lumen.
- Zwykłe przykłady Prism zawierają swój początkowy podgląd i kod źródłowy w statycznym HTML. Ich kontrolki stają się aktywne po przygotowaniu procedur obsługi. Przykłady natychmiastowe pozwalają asynchronicznemu ładowaniu dotrzeć do zewnętrznej granicy Lumen, która zachowuje kompletny podgląd statyczny; nie zastępują go symbolem ładowania. Przykłady wymagające bibliotek działających wyłącznie w przeglądarce jawnie oferują przycisk **Załaduj przykład** zamiast cichego błędu podczas budowania.
- [Eksplorator architektury Lumen](./architecture.md#explore-the-pipeline) wyświetla powtarzalne wyniki kompilatora i korpusu oraz prawdziwą lokalną interakcję React, wykorzystując ten sam rejestr przykładów Prism.
- Indeks API filtruje wygenerowane symbole publiczne według pakietu, ścieżki importu i rodzaju.
- Przewodnik autora uruchamia edytowalny kod JavaScript w ograniczonym workerze QuickJS i renderuje diagram Mermaid za pomocą właściwego silnika przeglądarki.
- Adnotacje typów oraz skład matematyczny są generowane podczas budowania i pozostają czytelne bez JavaScriptu.
- Menu motywów oferuje tryby Jasny, Ciemny i Systemowy. Zapamiętuje wybrany tryb; Systemowy podąża za zmianami preferencji systemu operacyjnego. Współdzielone tokeny kolorów są stosowane przed zamontowaniem klienta, a PrismProvider obsługuje aktualizacje motywu na żywo.
- Znak w nagłówku rozwija się po najechaniu kursorem lub ustawieniu fokusu klawiaturą, a następnie wraca do pierwotnego stanu. Pozostaje nieruchomy, gdy włączono preferencję ograniczonego ruchu.
- Inwentarz API jest pobierany tylko wtedy, gdy jego wyspa znajduje się na stronie.
- Aktywna sekcja podąża za dokumentem na komputerach i urządzeniach mobilnych. Nawigacja okruszkowa (breadcrumbs) prowadzi do opublikowanych stron nadrzędnych. Na wąskim ekranie **Na tej stronie** otwiera odnośniki do sekcji oraz eksport Markdown. Strony bez sekcji oferują **Opcje strony**.
- Poprzednia i Następna podążają za lewym menu w kolejności czytania. Gdy odnośnik przekracza granicę kategorii, wiersz kierunku podaje nazwę docelowej kategorii.
- Nawigacja i treść strony pozostają zwykłymi odnośnikami oraz statycznym HTML. Kontrolki motywu i wyszukiwania uaktywniają się po przygotowaniu ich procedur obsługi po stronie klienta; dokument i nawigacja pozostają użyteczne bez JavaScriptu.

Inwentarz API jest generowany z publicznych manifestów pakietów oraz reeksportów TypeScript. Sprawdza on, czy każdy punkt wejścia ma swój przewodnik; nie dowodzi to jednak, że każde zachowanie posiada kompletny przykład.

## Strona dla ludzi i narzędzi {#a-page-for-people-and-tools}

Interaktywne karty wyboru formatu odczytu oraz bezpośrednie odnośniki do lustrzanych kopii Markdown w tej sekcji wymagają wersji Lumen 0.4.8 lub nowszej.

Wybierz format przewodnika autora. Wszystkie trzy odnośniki są częścią statycznego dokumentu. Użyj klawiszy strzałek, aby przełączać karty, lub klawiszy Home i End, aby przejść na początek albo koniec.

:::tabs{label="Publiczne formaty odczytu"}
:::tab{label="HTML" value="html"}
Skorzystaj z [przewodnika autora](./authoring.md), aby wypróbować diagram i piaskownicę (playground).
:::
:::tab{label="Markdown" value="markdown"}
Przeczytaj [przewodnik autora jako Markdown](/pl/docs/lumen/authoring.md), aby ponownie wykorzystać jego tekst i kod.
:::
:::tab{label="Indeks dla agentów" value="agents"}
Znajdź publiczne dokumenty w [indeksie dla agentów](https://omnitron.dev/llms.txt).
:::
:::

Poniższy kod Markdown generuje tę grupę. Dodaj wspólny atrybut `syncKey` do kilku grup na jednej stronie, gdy ten sam wybór powinien podążać za czytelnikiem. Nadaj pasującym opcjom tę samą wartość `value`.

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

## Zachowanie publicznych odnośników {#preserving-public-links}

Migracja zapisuje inwentarz tras i kotwic poprzedniej zbudowanej witryny w pliku `migration/url-contract.json`. Walidacja porównuje nowe wyjście z tym kontraktem i sprawdza wewnętrzne odnośniki w wyemitowanym HTML, w tym cele fragmentów. Zmiany treści muszą zachować użyteczne zewnętrznie kotwice lub zapewniać jawne, zweryfikowane przekierowanie.

### Pakiety układu, wyszukiwania i migracji {#layout-search-and-migration-packages}

Ta witryna buduje swoją powłokę strony i lokalne wyszukiwanie z pakietu `@omnitron-dev/lumen-ui` oraz zachowuje zgodność tras z Docusaurusem za pomocą `@omnitron-dev/lumen-migrate`:

| Punkt wejścia | Kluczowe eksporty |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages`, `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` & `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `formatParityReport` |

Uruchom `@omnitron-dev/lumen-migrate` z wiersza poleceń, aby przekonwertować istniejący korpus Docusaurusa z atomowym przygotowaniem (staging) i zweryfikować dokładną zgodność tras oraz kotwic:

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

## Jak działają interaktywne przewodniki {#interactive-guides}

[Przewodnik HTTP](../getting-started/quickstart.md#inside-the-call) wykorzystuje dwa przechwycone wywołania z opublikowanego SDK. Oba trafiają do tej samej lokalnej usługi Titan. Zmienia się jedynie wersja żądana przez klienta. Strona może wyświetlać żądanie, odpowiedź i pasujące identyfikatory bez działającego na żywo API.

[Konstruktor poleceń stosu](../omnitron/cli.md#inspect-one-stack) formatuje nazwy oraz opcje tylko do odczytu w przeglądarce. Lumen renderuje przykład na serwerze, a następnie aktywuje kontrolki, gdy do nich dotrzesz. Układ korzysta ze wspólnej palety Prism, nawigacji po nagłówkach i przycisków kopiowania. Wspólne style SSR są oznaczane skrótem (fingerprinted) raz na budowanie. Zwykłe listingi kodu pomijają dodatkowe opakowania wierszy, natomiast przykłady z adnotacjami je zachowują.

## Źródła i dystrybucja {#source-and-distribution}

Witryna i framework to osobne repozytoria. Czytelnicy mogą korzystać z formatu HTML, Markdown oraz indeksu dla agentów bez posiadania konta. Proces budowania Pages pobiera pakiety anonimowo z [rejestru Omnitron](../getting-started/package-registry.md). Weryfikuje on archiwa menedżera pakietów względem ich plików blokady (lockfiles) i sprawdza zablokowane wersje pakietów za pomocą OSV. Do Pages trafia wyłącznie zaakceptowane statyczne wyjście.

System CI instaluje wydane wersje Lumen i Prism z pliku blokady witryny, a następnie weryfikuje dokumentację względem dokładnego commita Omni zapisanego w `src/data/api-index.json`. Commit ten może zawierać nowsze interfejsy API platformy, ale musi być już dostępny na GitHubie przed wypchnięciem zmian witryny. Indeks API używa tej samej rewizji do odnośników do deklaracji. Pomyślne lokalne sprawdzenie źródeł nie gwarantuje, że CI będzie w stanie je pobrać.

Stosuj standardowy przepływ pracy Omnitron SDK w przypadku kopii roboczej do rozwoju oraz wydane wersje pakietów na potrzeby dystrybucji. Nieopublikowany kandydat SDK musi zostać jawnie zakwalifikowany; lokalne dowiązanie zależności nie jest dowodem powtarzalnej instalacji z rejestru. Przykłady na żywo muszą działać z zablokowanym rendererem.

Zobacz [współtworzenie](../community/contributing.md), aby poznać przepływ pracy w projekcie, oraz [kompatybilność](../reference/compatibility.md), aby sprawdzić obsługiwane wersje.

## Zobacz także {#see-also}

- [Architektura Lumen](./architecture.md)
- [Działająca prezentacja](./showcase.md)
- [Porównanie inżynierskie](./comparison.md)
- [Tworzenie treści](./authoring.md)
