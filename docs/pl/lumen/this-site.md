---
id: "pl/lumen/this-site"
slug: "/pl/docs/lumen/this-site"
title: "Jak powstaje ten podręcznik"
description: "Zobacz, jak omnitron.dev buduje, weryfikuje i publikuje swoje strony, wyszukiwanie lokalne oraz eksporty do Markdown."
locale: "pl"
canonicalId: "lumen/this-site"
canonicalSha256: "2411a0b353e9e176"
---

# Jak powstaje ten podręcznik {#how-this-manual-is-built}

To repozytorium korzysta ze standardowego interfejsu CLI narzędzia Lumen. Jego układ wykorzystuje komponenty nawigacyjne Lumen oraz współdzieloną identyfikację wizualną Prism stosowaną w Omnitron Console.

## Ścieżka budowania {#the-build-path}

1. Natywne zadanie `build` narzędzia Xec uruchamia Lumen, a następnie weryfikuje wygenerowane trasy. Plik `lumen.config.ts` deklaruje katalogi dokumentów i stron, `titleTemplate: '{title} · {site}'` dla spójnych tytułów kart przeglądarki, `llmsFull: { mode: 'split', maxBytes: 1_048_576 }` dla katalogu `llms-full.txt` w podziale na języki z częściami o wielkości 1 MiB we wszystkich 16 wersjach językowych, układ SSR, współdzielony rejestr wysp oraz punkt wejścia klienta.
2. Lumen parsuje korpus, rozwiązuje trasy publiczne oraz sprawdza linki wewnętrzne i kotwice.
3. Projekcja dla odbiorców publicznych dostarcza eksporty HTML, wyszukiwania oraz Markdown.
4. Zarejestrowane przykłady Reacta renderują się z kontekstem strony podczas budowania, włącznie z modułami ładowanymi leniwie. Vite tworzy pakiet z zadeklarowanego punktu wejścia klienta; `LumenShell` utrzymuje podgląd statyczny widoczny do momentu zatwierdzenia jego interaktywnego zamiennika.
5. Ukończona generacja zastępuje poprzednie wyjście po zapisaniu pełnego inwentarza. Nieudana kontrola zawartości zachowuje poprzednią generację.

Do czytania lub przeszukiwania tego statycznego podręcznika nie jest wymagane żadne RPC aplikacji.

Polecenia budowania, sprawdzania, podglądu, trybu deweloperskiego i eksportu korpusu ładują ten sam wykonywalny graf projektu, w tym `import.meta.glob` oraz surowe importy źródeł. Integracje programistyczne korzystają z `withLumenProject(root, async ({ config, build }) => { ... })` i kończą swoje działanie przed powrotem tego wywołania zwrotnego.

Vite kompiluje wspólnie zaufaną konfigurację, układ oraz renderer. Lokalne komponenty i importowane pakiety współdzielą zależności peer Reacta z projektu. Lumen przechowuje skompilowane moduły serwerowe w pamięci podczas budowania i uruchamiania podglądu, włączając w to leniwe importy. Oszczędza to zapis jednego pliku na każdy fragment JavaScript. Opublikowane pliki, inwentarz oraz migawka podglądu nadal wymagają miejsca na dysku.

Zasoby przeglądarkowe trafiają przez `clientEntry`, `stylesheets` lub `publicDir`. CSS zaimportowany przez układ serwerowy lub zarejestrowane przykłady, wraz z jego względnymi czcionkami i obrazami, trafia do tej samej zweryfikowanej generacji wyjściowej. Kompilator zachowuje granice leniwych modułów, dzięki czemu odroczony komponent przeglądarkowy nie jest ewaluowany podczas budowania niepowiązanego podglądu statycznego. Serwerowe importy JavaScript wskazujące na adresy URL zasobów wymagają zasobów osadzonych lub jawnych publicznych adresów URL; kolidujące pliki wyjściowe przerywają budowanie błędem.

### Wstępne ładowanie czcionki używanej przez przeglądarkę {#client-asset-url}

Załóżmy, że arkusz stylów klienta odwołuje się do `./book.woff2`, a plik ten znajduje się obok modułu układu. Budowanie klienta może zmienić jego nazwę, dodając hash zawartości. W układzie serwerowym poproś `clientAssetUrl` o wyemitowany adres URL, aby wstępne ładowanie oraz arkusz stylów żądały tego samego pliku.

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

To wyszukiwanie nie emituje żadnych nowych plików. Adres URL zawiera już prefiks wdrożenia. Pomiń wstępne ładowanie, jeśli plik binarny został osadzony, źródło mapuje się na wiele plików wyjściowych, pliku brakuje lub klient nie ma metadanych budowania. W panelu sieciowym przeglądarki przefiltruj po `woff2` i sprawdź, czy preload oraz CSS współdzielą jedno żądanie przy pierwszym odwiedzeniu strony.

W przypadku identycznych arkuszy stylów serwera i klienta w tym samym katalogu zasobów Lumen może ponownie użyć jednego adresu URL w obu miejscach. Zachowanie obu linków utrzymuje kaskadę stylów. Różne katalogi mogą rozwiązywać względne adresy URL inaczej, więc te zasoby pozostają oddzielne.

Lumen zbiera także [inicjalizator motywu](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr) Prism oraz [pozycjonowanie paska bocznego](../frontend/prism/components.md#sidebar-position) podczas renderowania strony. Żadne z nich nie wymaga drugiego skryptu witryny.

### Zastępowanie kompletnej generacji {#replace-generation}

Publikacja zapisuje niewielki dziennik odzyskiwania przed przeniesieniem poprzedniego wyjścia. Po przerwaniu operacji kolejne budowanie lub serwowanie weryfikuje własność i hashe plików przed zachowaniem kompletnej nowej generacji lub przywróceniem kompletnej poprzedniej. `lumen serve` utrzymuje zweryfikowaną migawkę do czasu zamknięcia; zrestartuj je, aby podejrzeć późniejsze budowanie. Nie kieruj innego serwera deweloperskiego na modyfikowalne wyjście podczas ponownego budowania. Jest to odzyskiwalne zastępowanie katalogu w lokalnym systemie plików macOS lub Linux, z krótką przerwą na zmianę nazwy; publikacja w systemie Windows nie jest obsługiwana.

## Co jest interaktywne {#what-is-interactive}

- Nagłówek otwiera lokalne okno dialogowe wyszukiwania Lumen.
- Zwykłe przykłady Prism zawierają swój początkowy podgląd i kod źródłowy w statycznym kodzie HTML. Ich elementy sterujące uaktywniają się, gdy procedury obsługi są gotowe. Natychmiastowe przykłady pozwalają ładowaniu asynchronicznemu dotrzeć do zewnętrznej granicy Lumen, która zachowuje kompletny podgląd statyczny; nie zastępują go zastępczym wskaźnikiem ładowania. Przykłady wymagające bibliotek działających wyłącznie w przeglądarce jawnie udostępniają opcję **Załaduj przykład**, zamiast po cichu kończyć się niepowodzeniem podczas budowania.
- [Eksplorator architektury Lumen](./architecture.md#explore-the-pipeline) wyświetla powtarzalne wyniki kompilatora i korpusu oraz prawdziwą lokalną interakcję Reacta, korzystając z tego samego rejestru przykładów Prism.
- Indeks API filtruje wygenerowane symbole publiczne według pakietu, ścieżki importu oraz rodzaju.
- Przewodnik tworzenia treści uruchamia edytowalny kod JavaScript w ograniczonym workerze QuickJS i renderuje diagram Mermaid za pomocą rzeczywistego silnika przeglądarki.
- Adnotacje typów oraz skład matematyczny są generowane podczas budowania i pozostają czytelne bez JavaScriptu.
- Menu motywu oferuje tryby Jasny, Ciemny i Systemowy. Zapamiętuje wybrany tryb; tryb Systemowy podąża za zmianami preferencji systemu operacyjnego. Współdzielone tokeny kolorów są stosowane przed zamontowaniem klienta, a PrismProvider zarządza aktualizacjami motywu na żywo.
- Znak w nagłówku rozwija się po najechaniu kursorem lub ustawieniu fokusu klawiaturą, a następnie wraca do pierwotnego stanu. Pozostaje nieruchomy, gdy włączono ograniczenie ruchu.
- Inwentarz API jest pobierany tylko wtedy, gdy jego wyspa jest obecna na stronie.
- Aktywna sekcja podąża za dokumentem na komputerach i urządzeniach mobilnych. Nawigacja okruszkowa prowadzi do opublikowanych stron nadrzędnych. Na wąskim ekranie przycisk **Na tej stronie** otwiera linki do sekcji oraz eksport do Markdown. Strony bez sekcji udostępniają **Opcje strony**.
- Przyciski Poprzednia i Następna podążają za lewym menu w kolejności czytania. Gdy link przekracza granicę kategorii, wiersz kierunku wskazuje nazwę kategorii docelowej.
- Nawigacja i zawartość strony pozostają zwykłymi linkami oraz statycznym kodem HTML. Elementy sterujące motywem i wyszukiwaniem uaktywniają się po przygotowaniu ich procedur obsługi po stronie klienta; dokument i nawigacja pozostają użyteczne bez JavaScriptu.

Inwentarz API jest generowany na podstawie publicznych manifestów pakietów oraz reeksportów TypeScript. Sprawdza on, czy każdy punkt wejścia ma swój przewodnik; nie dowodzi to jednak, że każde zachowanie posiada kompletny przykład.

## Strona dla ludzi i narzędzi {#a-page-for-people-and-tools}

Interaktywne karty formatu czytania oraz bezpośrednie linki do lustrzanych wersji Markdown w tej sekcji wymagają Lumen w wersji 0.4.8 lub nowszej.

Wybierz format dla przewodnika tworzenia treści. Wszystkie trzy linki są częścią statycznego dokumentu. Użyj klawiszy strzałek, aby przełączać karty, lub klawiszy Home i End, aby przejść na początek lub koniec.

:::tabs{label="Publiczne formaty czytania"}
:::tab{label="HTML" value="html"}
Skorzystaj z [przewodnika tworzenia treści](./authoring.md), aby wypróbować diagram i piaskownicę.
:::
:::tab{label="Markdown" value="markdown"}
Przeczytaj [przewodnik tworzenia treści jako Markdown](/pl/docs/lumen/authoring.md), aby ponownie wykorzystać jego tekst i kod.
:::
:::tab{label="Indeks agentów" value="agents"}
Znajdź publiczne dokumenty w [indeksie agentów](https://omnitron.dev/llms.txt).
:::
:::

Poniższy kod Markdown generuje tę grupę. Dodaj współdzielony `syncKey` do kilku grup na jednej stronie, gdy ten sam wybór powinien podążać za czytelnikiem. Pasującym wyborom przypisz tę samą wartość `value`.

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

## Zachowanie linków publicznych {#preserving-public-links}

Migracja zapisuje inwentarz tras i kotwic poprzednio zbudowanej witryny w pliku `migration/url-contract.json`. Walidacja porównuje nowe wyjście z tym kontraktem i sprawdza linki wewnętrzne w wyemitowanym kodzie HTML, włączając w to cele fragmentów. Zmiany w zawartości muszą zachować zewnętrznie przydatne kotwice lub zapewnić jawne, zweryfikowane przekierowanie.

### Pakiety układu, wyszukiwania i migracji {#layout-search-and-migration-packages}

Ta witryna buduje swoją powłokę strony oraz lokalne wyszukiwanie z `@omnitron-dev/lumen-ui` i zachowuje zgodność tras Docusaurusa dzięki `@omnitron-dev/lumen-migrate`:

| Punkt wejścia | Kluczowe eksporty |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `resolveSearchSelection` (`LumenSearchTarget`, `LumenSearchSelection`), `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages` (zawiera `translationMissing` oraz `sectionMissing` we wszystkich 8 wbudowanych katalogach), `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` & `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `loadDocusaurusConfigFromDir`, `parseConfigFile`, `parseSidebarsFile`, `parseDocusaurusConfigContent`, `parseDocusaurusSidebarsContent`, `convertSidebarItem`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `crawlDocumentationDirectory`, `compareUrlArrays`, `normalizeUrl`, `normalizeAnchor`, `formatParityReport` |

Uruchom `@omnitron-dev/lumen-migrate` z wiersza poleceń, aby przekonwertować istniejący korpus Docusaurusa i zweryfikować dokładną zgodność tras oraz kotwic:

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

**Kontrakt migracji i granice bezpieczeństwa (`@omnitron-dev/lumen-migrate`):**

- **Przygotowanie i własność celu:** `docusaurus` najpierw konwertuje pliki do prywatnego katalogu `.lumen-migrate-stage-*` i weryfikuje zgodność tras i kotwic przed wyłącznym przejęciem **nieistniejącego** `targetDir` (tryb `mkdir` `0700`; istniejące katalogi — nawet puste — oraz dowiązania symboliczne są odrzucane, a katalog nadrzędny musi już istnieć). Kopiowanie do `targetDir` **nie** jest atomową podmianą katalogu: nieudane kopiowanie zachowuje zarówno ścieżkę przejściową, jak i przejęty, niekompletny katalog docelowy do inspekcji przez operatora. Źródło i cel muszą być odrębnymi, nienakładającymi się ścieżkami fizycznymi; źródło pozostaje tylko do odczytu.
- **Zakres i limity konwersji:** Wybiera `<sourceDir>/docs`, jeśli istnieje (w przeciwnym razie `<sourceDir>`), konwertuje pliki `.md`/`.mdx`/`.pdx` na `.pdx` i kopiuje pozostałe zasoby bajt po bajcie. Parsowanie konfiguracji i pasków bocznych jest ściśle statyczne — dynamiczne wyrażenia JS/TS jawnie kończą się błędem, a niestandardowe komponenty Reacta, wtyczki, motywy i `package.json` nie są konwertowane. Limity dopuszczenia (`DOCUMENTATION_LIMITS`) ograniczają dane wejściowe do `10,000` wpisów, `64` poziomów katalogów, `16 MiB` na plik i `128 MiB` łącznie. `verify` kończy działanie z kodem `1` przy każdej niezgodności brakującej trasy lub kotwicy. Kluczowe eksportowane typy obejmują `MigrationOptions`, `MigrationResult`, `ParityReport`, `ConvertedLumenConfig`, `DocusaurusConfigInput`, `CrawledProjectUrls` oraz unię `SidebarItem` (`SidebarDocItem`, `SidebarCategoryItem`, `SidebarLinkItem`, `SidebarAutogeneratedItem`).

## Jak działają interaktywne przewodniki {#interactive-guides}

[Przewodnik HTTP](../getting-started/quickstart.md#inside-the-call) wykorzystuje dwa przechwycone wywołania z opublikowanego SDK. Oba trafiają do tej samej lokalnej usługi Titan. Zmienia się tylko wersja żądana przez klienta. Strona może wyświetlić żądanie, odpowiedź oraz pasujące identyfikatory bez działającego API.

[Kreator poleceń stosu](../omnitron/cli.md#inspect-one-stack) formatuje nazwy i opcje tylko do odczytu w przeglądarce. Lumen renderuje przykład na serwerze, a następnie aktywuje elementy sterujące, gdy do nich przewiniesz. Układ korzysta ze współdzielonej palety Prism, nawigacji po nagłówkach oraz kontrolek kopiowania. Wspólne style SSR są oznaczane odciskiem cyfrowym raz na budowanie. Zwykłe listingi kodu pomijają dodatkowe opakowania wierszy, podczas gdy przykłady z adnotacjami je zachowują.

## Kod źródłowy i dystrybucja {#source-and-distribution}

Strona internetowa i framework znajdują się w osobnych repozytoriach. Czytelnicy mogą korzystać z wersji HTML,
Markdown oraz indeksu dla agentów bez posiadania konta. Proces budowania dla Pages pobiera
pakiety anonimowo z [rejestru Omnitron](../getting-started/package-registry.md).
Weryfikuje on archiwa menedżera pakietów względem ich plików lockfile i sprawdza
zablokowane wersje pakietów za pomocą OSV. Do Pages trafiają wyłącznie zaakceptowane statyczne pliki wynikowe.

Środowisko CI instaluje opublikowane wersje
Lumen i Prism z pliku lockfile strony, a następnie weryfikuje dokumentację
względem dokładnego commita Omni zapisanego w `src/data/api-index.json`. Ten commit
może zawierać nowsze API platformy, ale musi być już dostępny na GitHubie przed
wypchnięciem zmian strony. Indeks API używa tej samej rewizji do odnośników do
deklaracji. Pomyślna lokalna weryfikacja źródeł nie gwarantuje, że CI będzie w stanie je pobrać.

Dla roboczego checkoutu deweloperskiego stosuj standardowy przepływ pracy SDK Omnitron, a do
dystrybucji używaj opublikowanych wersji pakietów. Niepublikowany kandydat SDK musi zostać
jawnie zakwalifikowany; lokalne dowiązanie zależności nie stanowi dowodu na powtarzalną
instalację z rejestru. Przykłady na żywo muszą działać z zablokowaną wersją renderera.

Zobacz [współtworzenie](../community/contributing.md), aby poznać przepływ pracy w projekcie, oraz [kompatybilność](../reference/compatibility.md), aby sprawdzić obsługiwane wersje.


## Zobacz także {#see-also}

- [Architektura Lumen](./architecture.md)
- [Działająca prezentacja](./showcase.md)
- [Porównanie techniczne](./comparison.md)
- [Tworzenie dokumentacji](./authoring.md)
