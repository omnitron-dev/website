---
id: "pl/lumen/this-site"
slug: "/pl/docs/lumen/this-site"
title: "Jak powstaje ten podręcznik"
description: "Zobacz, jak serwis omnitron.dev buduje, weryfikuje i publikuje swoje strony, lokalną wyszukiwarkę oraz eksporty do formatu Markdown."
locale: "pl"
canonicalId: "lumen/this-site"
canonicalSha256: "b9932b08d224ddab"
---

# Jak powstaje ten podręcznik {#how-this-manual-is-built}

To repozytorium korzysta ze standardowego CLI narzędzia Lumen. Jego układ wykorzystuje komponenty nawigacyjne Lumen oraz współdzieloną identyfikację wizualną Prism stosowaną w Omnitron Console.

## Ścieżka budowania {#the-build-path}

1. Natywne zadanie `build` w Xec uruchamia narzędzie Lumen, a następnie weryfikuje wyemitowane trasy. Plik `lumen.config.ts` deklaruje katalogi dokumentów i stron, układ SSR, współdzielony rejestr wysp oraz punkt wejścia klienta.
2. Lumen parsuje korpus, rozwiązuje trasy publiczne oraz sprawdza wewnętrzne odnośniki i kotwice.
3. Projekcja dla odbiorców publicznych dostarcza kod HTML, dane wyszukiwarki oraz eksporty w formacie Markdown.
4. Zarejestrowane przykłady React renderują się w kontekście strony podczas budowania, w tym moduły ładowane leniwie. Vite pakuje zadeklarowany punkt wejścia klienta; `LumenShell` utrzymuje statyczny podgląd widoczny do momentu zatwierdzenia jego interaktywnego zamiennika.
5. Ukończona generacja zastępuje poprzedni wynik po zapisaniu pełnego inwentarza. Nieudana weryfikacja treści zachowuje poprzednią generację.

Do odczytu lub przeszukiwania tego statycznego podręcznika nie jest wymagane żadne RPC aplikacji.

Polecenia budowania, sprawdzania, podglądu, trybu deweloperskiego i eksportu korpusu wczytują ten sam wykonywalny graf projektu, w tym wywołania `import.meta.glob` oraz surowe importy źródeł. Integracje programistyczne używają `withLumenProject(root, async ({ config, build }) => { ... })` i kończą swoje działanie przed powrotem z tego wywołania zwrotnego.

Vite kompiluje wspólnie zaufaną konfigurację, układ oraz silnik renderujący. Lokalne komponenty i zaimportowane pakiety współdzielą zależności partnerskie React projektu. Lumen przechowuje skompilowane moduły serwerowe w pamięci podczas budowania oraz uruchamiania podglądu, w tym importy ładowane leniwie. Oszczędza to zapis na dysku dla każdego fragmentu JavaScript. Opublikowane pliki, inwentarz oraz migawka podglądu nadal wymagają miejsca na dysku.

Zasoby przeglądarkowe trafiają przez `clientEntry`, `stylesheets` lub `publicDir`. Pliki CSS zaimportowane przez układ serwerowy lub zarejestrowane przykłady, wraz ze względnymi czcionkami i obrazami, trafiają do tej samej zweryfikowanej generacji wynikowej. Kompilator zachowuje granice modułów ładowanych leniwie, dzięki czemu odroczony komponent przeglądarkowy nie jest ewaluowany podczas budowania niepowiązanego statycznego podglądu. Importy adresów URL zasobów po stronie serwera w kodzie JavaScript wymagają zasobów wbudowanych lub jawnych publicznych adresów URL; kolidujące wyemitowane pliki powodują błąd budowania.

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

To wyszukiwanie nie emituje żadnych nowych plików. Adres URL zawiera już prefiks wdrożenia. Pomiń wstępne ładowanie, jeśli zasób binarny został wbudowany, źródło mapuje się na wiele wyników, pliku brakuje lub klient nie ma metadanych budowania. W panelu sieciowym przeglądarki przefiltruj żądania po `woff2` i sprawdź, czy przy pierwszej wizycie wstępne ładowanie i plik CSS współdzielą jedno żądanie.

Dla identycznych arkuszy stylów serwera i klienta w tym samym katalogu zasobów Lumen może ponownie użyć jednego adresu URL w obu pozycjach. Zachowanie obu odsyłaczy utrzymuje kaskadę stylów. Różne katalogi mogą rozwiązywać względne adresy URL inaczej, więc takie zasoby pozostają rozdzielone.

Podczas renderowania strony Lumen zbiera również [inicjalizator motywu](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr) oraz [pozycjonowanie paska bocznego](../frontend/prism/components.md#sidebar-position) z pakietu Prism. Żadne z nich nie wymaga drugiego skryptu witryny.

### Zastępowanie kompletnej generacji {#replace-generation}

Publikacja utrwala niewielki dziennik odzyskiwania przed przeniesieniem poprzedniego wyniku. Po przerwaniu procesu kolejne budowanie lub serwowanie weryfikuje własność i skróty plików przed zachowaniem kompletnej nowej generacji lub przywróceniem kompletnej poprzedniej. Polecenie `lumen serve` utrzymuje zweryfikowaną migawkę do momentu zamknięcia; uruchom je ponownie, aby podejrzeć późniejsze budowanie. Nie kieruj innego serwera deweloperskiego na modyfikowalny katalog wyjściowy podczas przebudowy. Jest to odzyskiwalna podmiana katalogów w lokalnym systemie plików macOS lub Linux z krótkim oknem zmiany nazwy; publikacja w systemie Windows nie jest obsługiwana.

## Co jest interaktywne {#what-is-interactive}

- Nagłówek otwiera lokalne okno dialogowe wyszukiwania Lumen.
- Zwykłe przykłady Prism zawierają swój początkowy podgląd i kod źródłowy w statycznym kodzie HTML. Ich elementy sterujące stają się aktywne po przygotowaniu procedur obsługi. Natychmiastowe przykłady pozwalają asynchronicznemu ładowaniu dotrzeć do zewnętrznej granicy Lumen, która zachowuje kompletny statyczny podgląd; nie zastępują go wskaźnikiem ładowania. Przykłady wymagające bibliotek działających wyłącznie w przeglądarce jawnie udostępniają przycisk **Załaduj przykład** zamiast po cichu zawodzić podczas budowania.
- [Eksplorator architektury Lumen](./architecture.md#explore-the-pipeline) wyświetla powtarzalne wyniki działania kompilatora i korpusu oraz prawdziwą lokalną interakcję React, korzystając z tego samego rejestru przykładów Prism.
- Indeks API filtruje wygenerowane symbole publiczne według pakietu, ścieżki importu i rodzaju.
- Przewodnik dla autorów uruchamia edytowalny kod JavaScript wewnątrz ograniczonego workera QuickJS i renderuje diagram Mermaid za pomocą rzeczywistego silnika przeglądarki.
- Adnotacje typów i skład matematyczny są generowane podczas budowania i pozostają czytelne bez JavaScriptu.
- Menu motywu oferuje tryby Jasny, Ciemny i Systemowy. Zapamiętuje wybrany tryb, a tryb Systemowy śledzi zmiany preferencji systemu operacyjnego. Wspólne tokeny kolorów działają przed zamontowaniem po stronie klienta, natomiast bieżące zmiany motywu obsługuje PrismProvider.
- Znak w nagłówku rozwija się po najechaniu kursorem lub ustawieniu fokusu z klawiatury, a następnie wraca do pierwotnego stanu. Pozostaje nieruchomy, gdy włączona jest redukcja ruchu.
- Inwentarz API jest pobierany tylko wtedy, gdy jego wyspa znajduje się na stronie.
- Aktywna sekcja podąża za dokumentem na komputerach i urządzeniach mobilnych. Nawigacja okruszkowa prowadzi do opublikowanych stron nadrzędnych. Na wąskim ekranie przycisk **Na tej stronie** otwiera odnośniki do sekcji oraz eksport do Markdown. Strony bez sekcji oferują menu **Opcje strony**.
- Przyciski Poprzednia i Następna podążają za lewym menu w kolejności czytania. Gdy odnośnik przekracza granicę kategorii, wiersz kierunku podaje nazwę kategorii docelowej.
- Nawigacja i zawartość strony pozostają zwykłymi odnośnikami oraz statycznym kodem HTML. Kontrolki motywu i wyszukiwania uaktywniają się po przygotowaniu ich procedur obsługi po stronie klienta; dokument i nawigacja pozostają użyteczne bez JavaScriptu.

Inwentarz API jest generowany z publicznych manifestów pakietów i reeksportów TypeScript. Sprawdza on, czy każdy punkt wejścia ma przewodnik, lecz nie dowodzi, że każde zachowanie posiada kompletny przykład.

## Strona dla ludzi i narzędzi {#a-page-for-people-and-tools}

Interaktywne karty formatu odczytu oraz bezpośrednie odnośniki lustrzane do plików Markdown w tej sekcji wymagają Lumen w wersji 0.4.8 lub nowszej.

Wybierz format dla przewodnika dla autorów. Wszystkie trzy odnośniki są częścią statycznego dokumentu. Użyj klawiszy strzałek, aby przełączać karty, lub klawiszy Home i End, aby przejść na początek albo koniec.

:::tabs{label="Publiczne formaty odczytu"}
:::tab{label="HTML" value="html"}
Skorzystaj z [przewodnika dla autorów](./authoring.md), aby wypróbować diagram i piaskownicę.
:::
:::tab{label="Markdown" value="markdown"}
Przeczytaj [przewodnik dla autorów w formacie Markdown](/pl/docs/lumen/authoring.md), aby ponownie wykorzystać jego tekst i kod.
:::
:::tab{label="Indeks dla agentów" value="agents"}
Znajdź dokumenty publiczne w [indeksie dla agentów](https://omnitron.dev/llms.txt).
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

Migracja zapisuje inwentarz tras i kotwic poprzednio zbudowanej witryny w pliku `migration/url-contract.json`. Walidacja porównuje nowy wynik z tym kontraktem i sprawdza wewnętrzne odnośniki w wyemitowanym kodzie HTML, w tym cele fragmentów. Zmiany treści muszą zachowywać zewnętrznie użyteczne kotwice lub zapewniać jawne, zweryfikowane przekierowanie.

### Pakiety układu, wyszukiwania i migracji {#layout-search-and-migration-packages}

Ta witryna buduje swoją powłokę strony oraz lokalną wyszukiwarkę za pomocą `@omnitron-dev/lumen-ui` i zachowuje zgodność tras z Docusaurusem dzięki `@omnitron-dev/lumen-migrate`:

| Punkt wejścia | Kluczowe eksporty |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `resolveSearchSelection` (`LumenSearchTarget`, `LumenSearchSelection`), `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages` (zawiera `translationMissing` oraz `sectionMissing` we wszystkich 8 wbudowanych katalogach), `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` i `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `loadDocusaurusConfigFromDir`, `parseConfigFile`, `parseSidebarsFile`, `parseDocusaurusConfigContent`, `parseDocusaurusSidebarsContent`, `convertSidebarItem`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `crawlDocumentationDirectory`, `compareUrlArrays`, `normalizeUrl`, `normalizeAnchor`, `formatParityReport` |

Uruchom `@omnitron-dev/lumen-migrate` z wiersza poleceń, aby przekonwertować istniejący korpus Docusaurusa i zweryfikować dokładną zgodność tras oraz kotwic:

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

**Kontrakt migracji i granice bezpieczeństwa (`@omnitron-dev/lumen-migrate`):**

- **Katalog przejściowy i własność celu:** polecenie `docusaurus` najpierw konwertuje pliki do prywatnego katalogu `.lumen-migrate-stage-*` i weryfikuje zgodność tras oraz kotwic przed wyłącznym zajęciem **nieistniejącego** katalogu `targetDir` (`mkdir` z trybem `0700`; istniejące katalogi — nawet puste — oraz dowiązania symboliczne są odrzucane, a katalog nadrzędny musi już istnieć). Kopiowanie do `targetDir` **nie jest** atomową podmianą katalogów: nieudane kopiowanie pozostawia zarówno ścieżkę przejściową, jak i każdy zajęty, niekompletny cel do inspekcji przez operatora. Źródło i cel muszą być odrębnymi, nienakładającymi się ścieżkami fizycznymi; źródło pozostaje tylko do odczytu.
- **Zakres i limity konwersji:** wybiera `<sourceDir>/docs`, jeśli istnieje (w przeciwnym razie `<sourceDir>`), konwertuje pliki `.md`/`.mdx`/`.pdx` na `.pdx`, a pozostałe zasoby kopiuje bajt po bajcie. Parsowanie konfiguracji i pasków bocznych jest ściśle statyczne — dynamiczne wyrażenia JS/TS kończą się jawnym błędem, a niestandardowe komponenty React, wtyczki, motywy i `package.json` nie są konwertowane. Limity dopuszczalności (`DOCUMENTATION_LIMITS`) ograniczają dane wejściowe do `10,000` wpisów, `64` poziomów katalogów, `16 MiB` na plik oraz `128 MiB` łącznie. Polecenie `verify` kończy się kodem wyjścia `1` przy każdej niezgodności brakującej trasy lub kotwicy. Kluczowe eksportowane typy obejmują `MigrationOptions`, `MigrationResult`, `ParityReport`, `ConvertedLumenConfig`, `DocusaurusConfigInput`, `CrawledProjectUrls` oraz unię `SidebarItem` (`SidebarDocItem`, `SidebarCategoryItem`, `SidebarLinkItem`, `SidebarAutogeneratedItem`).

## Jak działają przewodniki interaktywne {#interactive-guides}

[Przewodnik po wywołaniach HTTP](../getting-started/quickstart.md#inside-the-call) wykorzystuje dwa przechwycone wywołania z opublikowanego pakietu SDK. Oba trafiają do tej samej lokalnej usługi Titan. Zmienia się wyłącznie wersja żądana przez klienta. Strona może wyświetlać żądanie, odpowiedź oraz pasujące identyfikatory bez działającego API.

[Kreator poleceń stosu](../omnitron/cli.md#inspect-one-stack) formatuje nazwy i opcje tylko do odczytu w przeglądarce. Lumen renderuje przykład na serwerze, a następnie aktywuje elementy sterujące, gdy do nich dotrzesz. Układ korzysta ze współdzielonej palety Prism, nawigacji po nagłówkach oraz kontrolek kopiowania. Wspólne style SSR są oznaczane skrótem (fingerprinting) raz na budowanie. Zwykłe listingi kodu pomijają dodatkowe opakowania wierszy, podczas gdy przykłady z adnotacjami je zachowują.

## Źródła i dystrybucja {#source-and-distribution}

Witryna i framework znajdują się w osobnych repozytoriach. Czytelnicy mogą korzystać z formatów HTML,
Markdown oraz indeksu dla agentów bez posiadania konta. Proces budowania w Pages pobiera
pakiety anonimowo z [rejestru Omnitron](../getting-started/package-registry.md).
Weryfikuje on archiwa menedżera pakietów względem ich plików lockfile oraz sprawdza
zablokowane wersje pakietów za pomocą OSV. Do Pages trafia wyłącznie zaakceptowany statyczny wynik budowania.

Środowisko CI instaluje wydane
wersje Lumen i Prism z pliku lockfile witryny, a następnie weryfikuje dokumentację
względem dokładnego commita Omni zapisanego w `src/data/api-index.json`. Ten commit
może zawierać nowsze interfejsy API platformy, ale musi być już dostępny na GitHubie przed
wypchnięciem zmian witryny. Indeks API używa tej samej rewizji do tworzenia linków do
deklaracji. Pomyślne lokalne sprawdzenie źródeł nie dowodzi, że CI zdoła je pobrać.

W przypadku roboczej kopii deweloperskiej stosuj standardowy przepływ pracy Omnitron SDK, a do dystrybucji używaj wydanych
wersji pakietów. Nieopublikowana wersja kandydująca SDK musi zostać
jawnie zakwalifikowana; lokalne dowiązanie zależności nie stanowi dowodu na powtarzalną
instalację z rejestru. Przykłady na żywo muszą działać z zablokowanym rendererem.

Zobacz [współtworzenie](../community/contributing.md), aby poznać przepływ pracy nad projektem, oraz [zgodność](../reference/compatibility.md), aby sprawdzić obsługiwane wersje.


## Zobacz też {#see-also}

- [Architektura Lumen](./architecture.md)
- [Prezentacja działających funkcji](./showcase.md)
- [Porównanie techniczne](./comparison.md)
- [Tworzenie dokumentacji](./authoring.md)
