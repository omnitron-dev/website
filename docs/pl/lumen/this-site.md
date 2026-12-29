---
id: "pl/lumen/this-site"
slug: "/pl/docs/lumen/this-site"
title: "Jak budowany jest ten podręcznik"
description: "Zobacz, jak omnitron.dev buduje, weryfikuje i publikuje swoje strony, lokalne wyszukiwanie oraz eksporty do formatu Markdown."
locale: "pl"
canonicalId: "lumen/this-site"
canonicalSha256: "49b182d3f56d0d06"
---

# Jak budowany jest ten podręcznik {#how-this-manual-is-built}

To repozytorium korzysta ze zwykłego CLI narzędzia Lumen. Jego układ używa komponentów nawigacyjnych Lumen oraz wspólnej identyfikacji wizualnej Prism stosowanej przez Omnitron Console.

## Ścieżka budowania {#the-build-path}

1. Natywne zadanie `build` w Xec uruchamia Lumen, a następnie weryfikuje wygenerowane trasy. Plik `lumen.config.ts` deklaruje katalogi dokumentów i stron, układ SSR, współdzielony rejestr wysp oraz punkt wejścia klienta.
2. Lumen parsuje korpus, rozwiązuje trasy publiczne oraz sprawdza wewnętrzne linki i kotwice.
3. Projekcja dla odbiorców publicznych dostarcza kod HTML, indeks wyszukiwania oraz eksporty do formatu Markdown.
4. Zarejestrowane przykłady React renderują się z kontekstem strony podczas budowania, wliczając moduły ładowane leniwie. Vite tworzy paczkę dla zadeklarowanego punktu wejścia klienta; `LumenShell` utrzymuje statyczny podgląd widoczny do momentu zatwierdzenia jego interaktywnego odpowiednika.
5. Ukończona generacja zastępuje poprzedni wynik dopiero po zapisaniu pełnego inwentarza. Nieudana kontrola treści zachowuje poprzednią generację.

Do czytania ani przeszukiwania tego statycznego podręcznika nie jest wymagane żadne RPC aplikacji.

Polecenia budowania, sprawdzania, podglądu, trybu deweloperskiego oraz eksportu korpusu wczytują ten sam wykonywalny graf projektu, w tym `import.meta.glob` i surowe importy źródeł. Integracje programistyczne używają `withLumenProject(root, async ({ config, build }) => { ... })` i kończą swoje działanie przed powrotem z tego wywołania zwrotnego.

Vite kompiluje zaufaną konfigurację, układ i renderer razem. Lokalne komponenty oraz importowane pakiety współdzielą zależności partnerskie React z projektu. Lumen przechowuje skompilowane moduły serwerowe w pamięci podczas budowania i uruchamiania podglądu, w tym importy leniwe. Oszczędza to po jednym zapisie na każdy fragment JavaScript. Opublikowane pliki, inwentarz oraz migawka podglądu nadal wymagają miejsca na dysku.

Zasoby przeglądarkowe trafiają przez `clientEntry`, `stylesheets` lub `publicDir`. Pliki CSS importowane przez układ serwerowy lub zarejestrowane przykłady, wraz z ich względnymi czcionkami i obrazami, trafiają do tej samej zweryfikowanej generacji wyjściowej. Kompilator zachowuje granice modułów leniwych, więc odroczony komponent przeglądarkowy nie jest ewaluowany podczas budowania niepowiązanego statycznego podglądu. Importy adresów URL zasobów w serwerowym kodzie JavaScript wymagają zasobów osadzonych inline lub jawnych publicznych adresów URL; konflikty w generowanych plikach przerywają budowanie błędem.

### Wstępne ładowanie czcionki używanej przez przeglądarkę {#client-asset-url}

Załóżmy, że kliencki arkusz stylów odwołuje się do `./book.woff2`, a plik ten znajduje się obok modułu układu. Budowanie klienta może zmienić jego nazwę, dodając skrót zawartości. W układzie serwerowym zapytaj `clientAssetUrl` o wygenerowany adres URL, aby wstępne ładowanie i arkusz stylów żądały tego samego pliku.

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

To wyszukiwanie nie generuje żadnych nowych plików. Adres URL zawiera już prefiks wdrożenia. Pomiń wstępne ładowanie, jeśli plik binarny został osadzony inline, źródło mapuje się na wiele plików wyjściowych, pliku brakuje albo klient nie ma metadanych budowania. W panelu sieciowym przeglądarki przefiltruj po `woff2` i upewnij się, że przy pierwszej wizycie wstępne ładowanie oraz CSS współdzielą jedno żądanie.

W przypadku identycznych serwerowych i klienckich arkuszy stylów w tym samym katalogu zasobów Lumen może ponownie użyć jednego adresu URL w obu miejscach. Zachowanie obu odnośników chroni kaskadę CSS. Różne katalogi mogą inaczej rozwiązywać względne adresy URL, dlatego takie zasoby pozostają rozdzielone.

Podczas renderowania strony Lumen zbiera także [inicjalizator motywu](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr) oraz [pozycjonowanie paska bocznego](../frontend/prism/components.md#sidebar-position) z pakietu Prism. Żadne z nich nie wymaga osobnego skryptu witryny.

### Zastępowanie kompletnej generacji {#replace-generation}

Publikacja zapisuje niewielki dziennik odzyskiwania przed przeniesieniem poprzedniego wyniku. Po przerwaniu procesu kolejne budowanie lub uruchomienie serwera weryfikuje własność i skróty plików przed zachowaniem kompletnej nowej generacji lub przywróceniem kompletnej poprzedniej. Polecenie `lumen serve` utrzymuje zweryfikowaną migawkę aż do zatrzymania; zrestartuj je, aby podejrzeć późniejsze budowanie. Nie kieruj innego serwera deweloperskiego na modyfikowalny katalog wyjściowy podczas przebudowy. Jest to odzyskiwalna podmiana katalogów w lokalnym systemie plików macOS lub Linux z krótkim oknem podczas zmiany nazwy; publikacja w systemie Windows nie jest obsługiwana.

## Co jest interaktywne {#what-is-interactive}

- Nagłówek otwiera okno dialogowe lokalnego wyszukiwania Lumen.
- Zwykłe przykłady Prism zawierają swój początkowy podgląd i kod źródłowy w statycznym kodzie HTML. Ich kontrolki stają się aktywne, gdy procedury obsługi są gotowe. Przykłady natychmiastowe pozwalają asynchronicznemu ładowaniu dotrzeć do zewnętrznej granicy Lumen, która zachowuje kompletny statyczny podgląd zamiast zastępować go symbolem ładowania. Przykłady wymagające bibliotek działających wyłącznie w przeglądarce jawnie udostępniają przycisk **Załaduj przykład**, zamiast po cichu kończyć się błędem podczas budowania.
- [Eksplorator architektury Lumen](./architecture.md#explore-the-pipeline) wyświetla powtarzalne wyniki kompilatora i korpusu oraz prawdziwą lokalną interakcję React, korzystając z tego samego rejestru przykładów Prism.
- Indeks API filtruje wygenerowane symbole publiczne według pakietu, ścieżki importu oraz rodzaju.
- Przewodnik tworzenia treści uruchamia edytowalny kod JavaScript w ograniczonym workerze QuickJS i renderuje diagram Mermaid przy użyciu rzeczywistego silnika przeglądarki.
- Adnotacje typów i skład matematyczny są generowane podczas budowania i pozostają czytelne bez JavaScript.
- Menu motywu oferuje opcje Jasny, Ciemny i Systemowy. Zapamiętuje wybrany tryb; opcja Systemowy podąża za zmianami preferencji systemu operacyjnego. Współdzielone tokeny kolorów są stosowane przed zamontowaniem klienta, a PrismProvider odpowiada za aktualizacje motywu na żywo.
- Znak w nagłówku rozwija się po najechaniu kursorem lub ustawieniu fokusu klawiaturą, a następnie wraca do pierwotnego stanu. Pozostaje nieruchomy, gdy włączona jest preferencja ograniczonego ruchu.
- Inwentarz API jest pobierany tylko wtedy, gdy na stronie znajduje się odpowiadająca mu wyspa.
- Wyróżnienie aktywnej sekcji podąża za dokumentem na komputerach i urządzeniach mobilnych. Ścieżka nawigacyjna prowadzi do opublikowanych stron nadrzędnych. Na wąskim ekranie przycisk **Na tej stronie** otwiera odnośniki do sekcji oraz eksport do formatu Markdown. Strony bez sekcji udostępniają opcję **Opcje strony**.
- Przyciski Poprzednia i Następna podążają za lewym menu w kolejności czytania. Gdy odnośnik przekracza granicę kategorii, wiersz kierunku podaje nazwę kategorii docelowej.
- Nawigacja i treść strony pozostają zwykłymi odnośnikami oraz statycznym kodem HTML. Kontrolki motywu i wyszukiwania uaktywniają się po przygotowaniu ich klienckich procedur obsługi; dokument i nawigacja pozostają użyteczne bez JavaScript.

Inwentarz API jest generowany z publicznych manifestów pakietów oraz reeksportów TypeScript. Sprawdza on, czy każdy punkt wejścia ma swój przewodnik; nie dowodzi jednak, że każde zachowanie posiada kompletny przykład.

## Strona dla ludzi i narzędzi {#a-page-for-people-and-tools}

Interaktywne karty formatu odczytu oraz bezpośrednie odnośniki do lustrzanych wersji Markdown w tej sekcji wymagają wersji Lumen 0.4.8 lub nowszej.

Wybierz format dla przewodnika tworzenia treści. Wszystkie trzy odnośniki są częścią statycznego dokumentu. Użyj klawiszy strzałek, aby przełączać karty, lub klawiszy Home i End, aby przejść na początek albo na koniec.

:::tabs{label="Publiczne formaty odczytu"}
:::tab{label="HTML" value="html"}
Skorzystaj z [przewodnika tworzenia treści](./authoring.md), aby wypróbować diagram i piaskownicę.
:::
:::tab{label="Markdown" value="markdown"}
Przeczytaj [przewodnik tworzenia treści jako Markdown](/pl/docs/lumen/authoring.md), aby ponownie wykorzystać jego tekst i kod.
:::
:::tab{label="Indeks dla agentów" value="agents"}
Znajdź publiczne dokumenty w [indeksie dla agentów](https://omnitron.dev/llms.txt).
:::
:::

Poniższy kod Markdown tworzy tę grupę. Dodaj wspólny atrybut `syncKey` do kilku grup na jednej stronie, gdy ten sam wybór powinien podążać za czytelnikiem. Nadaj pasującym wyborom tę samą wartość `value`.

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

## Zachowywanie publicznych linków {#preserving-public-links}

Migracja zapisuje inwentarz tras i kotwic poprzednio zbudowanej witryny w pliku `migration/url-contract.json`. Walidacja porównuje nowy wynik z tym kontraktem i sprawdza wewnętrzne linki w wygenerowanym kodzie HTML, w tym cele fragmentów URL. Zmiany treści muszą zachowywać zewnętrznie przydatne kotwice lub zapewniać jawne, zweryfikowane przekierowanie.

### Pakiety układu, wyszukiwania i migracji {#layout-search-and-migration-packages}

Ta witryna buduje powłokę strony oraz lokalne wyszukiwanie za pomocą pakietu `@omnitron-dev/lumen-ui` i zachowuje zgodność tras z Docusaurus dzięki `@omnitron-dev/lumen-migrate`:

| Punkt wejścia | Kluczowe eksporty |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages`, `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` & `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `loadDocusaurusConfigFromDir`, `parseConfigFile`, `parseSidebarsFile`, `parseDocusaurusConfigContent`, `parseDocusaurusSidebarsContent`, `convertSidebarItem`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `crawlDocumentationDirectory`, `compareUrlArrays`, `normalizeUrl`, `normalizeAnchor`, `formatParityReport` |

Uruchom `@omnitron-dev/lumen-migrate` z wiersza poleceń, aby przekonwertować istniejący korpus Docusaurus i zweryfikować dokładną zgodność tras oraz kotwic:

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

**Kontrakt migracji i granice bezpieczeństwa (`@omnitron-dev/lumen-migrate`):**

- **Katalog roboczy i własność katalogu docelowego:** `docusaurus` najpierw konwertuje pliki do prywatnego katalogu `.lumen-migrate-stage-*` i weryfikuje zgodność tras/kotwic, zanim przejmie na wyłączność **nieistniejący** `targetDir` (tryb `mkdir` `0700`; istniejące katalogi — nawet puste — oraz dowiązania symboliczne są odrzucane, a katalog nadrzędny musi już istnieć). Kopiowanie do `targetDir` **nie** jest atomową zamianą katalogów: nieudane kopiowanie pozostawia zarówno ścieżkę roboczą, jak i przejęty niekompletny katalog docelowy do inspekcji przez operatora. Źródło i cel muszą być osobnymi, nienakładającymi się ścieżkami fizycznymi; źródło pozostaje tylko do odczytu.
- **Zakres konwersji i limity:** Wybiera `<sourceDir>/docs`, jeśli istnieje (w przeciwnym razie `<sourceDir>`), konwertuje pliki `.md`/`.mdx`/`.pdx` do `.pdx` oraz kopiuje pozostałe zasoby bajt po bajcie. Parsowanie konfiguracji i pasków bocznych jest ściśle statyczne — dynamiczne wyrażenia JS/TS kończą się jawnym błędem, a niestandardowe komponenty React, wtyczki, motywy i `package.json` nie są konwertowane. Limity przyjmowania (`DOCUMENTATION_LIMITS`) ograniczają dane wejściowe do `10,000` wpisów, `64` poziomów katalogów, `16 MiB` na plik oraz `128 MiB` łącznie. Polecenie `verify` kończy się kodem `1` w przypadku jakiejkolwiek brakującej trasy lub niezgodności kotwic. Kluczowe eksportowane typy obejmują `MigrationOptions`, `MigrationResult`, `ParityReport`, `ConvertedLumenConfig`, `DocusaurusConfigInput`, `CrawledProjectUrls` oraz unię `SidebarItem` (`SidebarDocItem`, `SidebarCategoryItem`, `SidebarLinkItem`, `SidebarAutogeneratedItem`).

## Jak działają interaktywne przewodniki {#interactive-guides}

[Przewodnik po wywołaniu HTTP](../getting-started/quickstart.md#inside-the-call) wykorzystuje dwa przechwycone wywołania z opublikowanego pakietu SDK. Oba trafiają do tej samej lokalnej usługi Titan. Zmienia się wyłącznie wersja żądana przez klienta. Strona może wyświetlać żądanie, odpowiedź oraz pasujące identyfikatory bez działającego na żywo API.

[Kreator poleceń stosu](../omnitron/cli.md#inspect-one-stack) formatuje nazwy i opcje tylko do odczytu w przeglądarce. Lumen renderuje przykład na serwerze, a następnie aktywuje kontrolki, gdy do nich przewiniesz. Układ korzysta ze współdzielonej palety Prism, nawigacji po nagłówkach i kontrolek kopiowania. Wspólne style SSR otrzymują odcisk palca raz na budowanie. Zwykłe listingi kodu pomijają dodatkowe opakowania linii, natomiast przykłady z adnotacjami je zachowują.

## Źródła i dystrybucja {#source-and-distribution}

Strona i framework to oddzielne repozytoria. Czytelnicy mogą korzystać z formatu HTML,
Markdown oraz indeksu dla agentów bez posiadania konta. Proces budowania Pages pobiera
pakiety anonimowo z [rejestru Omnitron](../getting-started/package-registry.md).
Weryfikuje on archiwa menedżera pakietów względem ich plików lockfile oraz sprawdza
zablokowane wersje pakietów za pomocą OSV. Na Pages trafiają wyłącznie zaakceptowane statyczne pliki wynikowe.

CI instaluje wydane wersje
Lumen i Prism z pliku lockfile strony, a następnie weryfikuje dokumentację
względem dokładnego commita Omni zapisanego w `src/data/api-index.json`. Ten commit
może zawierać nowsze API platformy, ale musi być już dostępny na GitHubie przed
wypchnięciem zmian strony. Indeks API używa tej samej rewizji do linków
do deklaracji. Pomyślne lokalne sprawdzenie źródeł nie gwarantuje, że CI będzie w stanie je pobrać.

W przypadku kopii roboczej używaj standardowego przepływu pracy Omnitron SDK, a do dystrybucji stosuj
wydane wersje pakietów. Niepublikowany kandydat SDK musi zostać
jawnie zakwalifikowany; lokalne dowiązanie zależności nie jest dowodem na powtarzalną
instalację z rejestru. Przykłady na żywo muszą działać z zablokowanym rendererem.

Zobacz [współtworzenie](../community/contributing.md), aby poznać przepływ pracy nad projektem, oraz [kompatybilność](../reference/compatibility.md), aby sprawdzić obsługiwane wersje.


## Zobacz także {#see-also}

- [Architektura Lumen](./architecture.md)
- [Działająca prezentacja](./showcase.md)
- [Porównanie inżynieryjne](./comparison.md)
- [Tworzenie treści](./authoring.md)
