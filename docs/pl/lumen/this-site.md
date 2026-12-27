---
id: "pl/lumen/this-site"
slug: "/pl/docs/lumen/this-site"
title: "Jak zbudowany jest ten podręcznik"
description: "Zobacz, jak omnitron.dev buduje, weryfikuje i publikuje swoje strony, lokalne wyszukiwanie oraz eksporty do formatu Markdown."
locale: "pl"
canonicalId: "lumen/this-site"
canonicalSha256: "b7bdf30933c84ff5"
---

# Jak zbudowany jest ten podręcznik {#how-this-manual-is-built}

To repozytorium korzysta ze zwykłego interfejsu CLI narzędzia Lumen. Jego układ opiera się na komponentach nawigacyjnych Lumen oraz wspólnej tożsamości wizualnej Prism używanej przez Omnitron Console.

## Ścieżka budowania {#the-build-path}

1. Natywne zadanie Xec `build` uruchamia Lumen, a następnie weryfikuje wyemitowane trasy. Plik `lumen.config.ts` deklaruje katalogi dokumentów i stron, układ SSR, współdzielony rejestr wysp oraz punkt wejścia klienta.
2. Lumen parsuje korpus dokumentów, rozwiązuje trasy publiczne oraz sprawdza wewnętrzne linki i kotwice.
3. Projekcja dla odbiorców publicznych dostarcza kod HTML, indeks wyszukiwania oraz eksporty do formatu Markdown.
4. Zarejestrowane przykłady Reacta renderują się z kontekstem strony podczas budowania, w tym moduły ładowane leniwie. Vite pakuje zadeklarowany punkt wejścia klienta; `LumenShell` utrzymuje statyczny podgląd widoczny do momentu zatwierdzenia jego interaktywnego odpowiednika.
5. Gotowa generacja zastępuje poprzednie wyjście po zapisaniu pełnego inwentarza. Niepowodzenie walidacji treści zachowuje poprzednią generację.

Do czytania lub przeszukiwania tego statycznego podręcznika nie jest wymagane żadne wywołanie RPC aplikacji.

Polecenia budowania, sprawdzania, podglądu, trybu deweloperskiego oraz eksportu korpusu ładują ten sam wykonywalny graf projektu, w tym `import.meta.glob` i surowe importy źródeł. Integracje programistyczne korzystają z `withLumenProject(root, async ({ config, build }) => { ... })` i kończą swoją pracę przed powrotem tego wywołania zwrotnego.

Vite kompiluje wspólnie zaufaną konfigurację, układ i renderer. Lokalne komponenty oraz importowane pakiety współdzielą zależności równorzędne (peer dependencies) Reacta z projektu. Podczas budowania i uruchamiania podglądu Lumen przechowuje skompilowane moduły serwerowe w pamięci, wliczając w to leniwe importy. Oszczędza to operację zapisu dla każdego fragmentu (chunka) JavaScript. Opublikowane pliki, inwentarz oraz migawka podglądu nadal wymagają miejsca na dysku.

Zasoby przeglądarkowe trafiają przez `clientEntry`, `stylesheets` lub `publicDir`. Arkusze CSS zaimportowane przez układ serwerowy lub zarejestrowane przykłady, wraz z ich względnymi czcionkami i obrazami, trafiają do tej samej zweryfikowanej generacji wyjściowej. Kompilator zachowuje granice modułów ładowanych leniwie, dzięki czemu odroczony komponent przeglądarkowy nie jest ewaluowany podczas budowania niepowiązanego statycznego podglądu. Importy adresów URL zasobów w kodzie JavaScript po stronie serwera wymagają zasobów osadzonych (inline) lub jawnych publicznych adresów URL; konflikty emitowanych plików przerywają budowanie błędem.

### Wstępne ładowanie czcionki używanej przez przeglądarkę {#client-asset-url}

Załóżmy, że arkusz stylów klienta odwołuje się do `./book.woff2`, a plik ten znajduje się obok modułu układu. Budowanie klienckie może zmienić jego nazwę, dodając skrót (hash) zawartości. W układzie serwerowym zapytaj `clientAssetUrl` o wyemitowany adres URL, aby dyrektywa preload oraz arkusz stylów żądały tego samego pliku.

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

To wyszukiwanie nie emituje żadnych nowych plików. Adres URL zawiera już prefiks wdrożenia. Pomiń wstępne ładowanie (preload), jeśli plik binarny został osadzony (inlined), źródło mapuje się na wiele plików wyjściowych, pliku brakuje lub klient nie ma metadanych budowania. W panelu sieciowym przeglądarki przefiltruj według `woff2` i sprawdź, czy podczas pierwszej wizyty bez pamięci podręcznej preload oraz CSS współdzielą jedno żądanie.

W przypadku identycznych arkuszy stylów serwera i klienta w tym samym katalogu zasobów Lumen może ponownie użyć jednego adresu URL w obu pozycjach. Zachowanie obu odnośników chroni kaskadę stylów. Różne katalogi mogą inaczej rozwiązywać względne adresy URL, dlatego takie zasoby pozostają rozdzielone.

Podczas renderowania strony Lumen zbiera również [inicjalizator motywu](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr) oraz [pozycjonowanie paska bocznego](../frontend/prism/components.md#sidebar-position) z pakietu Prism. Żadne z nich nie wymaga drugiego skryptu witryny.

### Zastępowanie kompletnej generacji {#replace-generation}

Publikacja zapisuje niewielki dziennik odzyskiwania przed przeniesieniem poprzedniego wyjścia. Po przerwaniu operacji kolejne budowanie lub serwowanie weryfikuje własność i skróty plików przed zachowaniem kompletnej nowej generacji lub przywróceniem kompletnej poprzedniej. Polecenie `lumen serve` utrzymuje zweryfikowaną migawkę aż do zatrzymania; uruchom je ponownie, aby podejrzeć nowszą kompilację. Podczas przebudowy nie kieruj innego serwera deweloperskiego na modyfikowalny katalog wyjściowy. Jest to odzyskiwalna zamiana katalogów w lokalnym systemie plików macOS lub Linux z krótką przerwą na zmianę nazwy; publikacja w systemie Windows nie jest obsługiwana.

## Co jest interaktywne {#what-is-interactive}

- Nagłówek otwiera okno lokalnego wyszukiwania Lumen.
- Zwykłe przykłady Prism zawierają swój początkowy podgląd i kod źródłowy w statycznym HTML. Ich kontrolki stają się aktywne po załadowaniu procedur obsługi. Natychmiastowe przykłady pozwalają, aby asynchroniczne ładowanie dotarło do zewnętrznej granicy Lumen, która zachowuje kompletny podgląd statyczny; nie zastępują go wskaźnikiem ładowania. Przykłady wymagające bibliotek działających wyłącznie w przeglądarce jawnie oferują przycisk **Załaduj przykład** zamiast cichego błędu podczas budowania.
- [Eksplorator architektury Lumen](./architecture.md#explore-the-pipeline) wyświetla powtarzalne wyniki działania kompilatora i korpusu oraz prawdziwą lokalną interakcję Reacta, korzystając z tego samego rejestru przykładów Prism.
- Indeks API filtruje wygenerowane symbole publiczne według pakietu, ścieżki importu oraz rodzaju.
- Przewodnik tworzenia dokumentacji uruchamia edytowalny kod JavaScript w ograniczonym workerze QuickJS i renderuje diagram Mermaid za pomocą rzeczywistego silnika przeglądarki.
- Adnotacje typów oraz skład matematyczny są generowane podczas budowania i pozostają czytelne bez obsługi JavaScript.
- Menu motywów oferuje tryby Jasny, Ciemny oraz Systemowy. Zapamiętuje ono wybrany tryb; tryb Systemowy podąża za zmianami preferencji systemu operacyjnego. Wspólne tokeny kolorów są stosowane przed zamontowaniem klienta, a PrismProvider odpowiada za aktualizacje motywu na żywo.
- Znak w nagłówku rozwija się po najechaniu kursorem lub ustawieniu fokusu klawiaturą, a następnie wraca do pierwotnego stanu. Pozostaje nieruchomy, gdy włączona jest preferencja ograniczonego ruchu (reduced motion).
- Inwentarz API jest pobierany tylko wtedy, gdy jego wyspa jest obecna na stronie.
- Aktywna sekcja podąża za pozycją w dokumencie zarówno na komputerach, jak i na urządzeniach mobilnych. Ścieżka nawigacyjna (breadcrumbs) prowadzi do opublikowanych stron nadrzędnych. Na wąskich ekranach przycisk **Na tej stronie** otwiera odnośniki do sekcji oraz eksport do formatu Markdown. Strony bez sekcji udostępniają **Opcje strony**.
- Przyciski Poprzednia i Następna podążają za lewym menu w kolejności czytania. Gdy odnośnik przekracza granicę kategorii, wiersz kierunku podaje nazwę kategorii docelowej.
- Nawigacja oraz zawartość strony pozostają zwykłymi odnośnikami i statycznym kodem HTML. Kontrolki motywu i wyszukiwania aktywują się po przygotowaniu ich procedur obsługi po stronie klienta; dokument i nawigacja pozostają w pełni użyteczne bez JavaScriptu.

Inwentarz API jest generowany z publicznych manifestów pakietów oraz re-eksportów TypeScriptu. Sprawdza on, czy każdy punkt wejścia posiada przewodnik; nie dowodzi jednak, że każde zachowanie ma kompletny przykład.

## Strona dla ludzi i narzędzi {#a-page-for-people-and-tools}

Interaktywne karty wyboru formatu odczytu oraz bezpośrednie odnośniki do lustrzanych kopii Markdown w tej sekcji wymagają Lumen w wersji 0.4.8 lub nowszej.

Wybierz format dla przewodnika tworzenia dokumentacji. Wszystkie trzy odnośniki są częścią statycznego dokumentu. Użyj klawiszy strzałek, aby przełączać karty, lub klawiszy Home i End, aby przejść na początek lub koniec.

:::tabs{label="Publiczne formaty odczytu"}
:::tab{label="HTML" value="html"}
Skorzystaj z [przewodnika tworzenia dokumentacji](./authoring.md), aby wypróbować diagram i piaskownicę (playground).
:::
:::tab{label="Markdown" value="markdown"}
Przeczytaj [przewodnik tworzenia dokumentacji jako Markdown](/pl/docs/lumen/authoring.md), aby ponownie wykorzystać jego tekst i kod.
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

## Zachowywanie publicznych odnośników {#preserving-public-links}

Migracja zapisuje inwentarz tras i kotwic poprzednio zbudowanej witryny w pliku `migration/url-contract.json`. Walidacja porównuje nowe wyjście z tym kontraktem i sprawdza wewnętrzne linki w wyemitowanym kodzie HTML, w tym docelowe fragmenty adresów. Zmiany w treści muszą zachowywać zewnętrznie użyteczne kotwice lub zapewniać jawne, zweryfikowane przekierowanie.

## Jak działają interaktywne przewodniki {#interactive-guides}

[Przewodnik po protokole HTTP](../getting-started/quickstart.md#inside-the-call) wykorzystuje dwa przechwycone wywołania z opublikowanego SDK. Oba trafiają do tej samej lokalnej usługi Titan. Zmienia się jedynie wersja żądana przez klienta. Strona może wyświetlać żądanie, odpowiedź oraz pasujące identyfikatory bez uruchomionego na żywo API.

[Kreator poleceń stosu](../omnitron/cli.md#inspect-one-stack) formatuje nazwy i opcje tylko do odczytu bezpośrednio w przeglądarce. Lumen renderuje przykład na serwerze, a następnie aktywuje kontrolki, gdy do nich dotrzesz. Układ korzysta ze wspólnej palety Prism, nawigacji po nagłówkach i kontrolek kopiowania. Wspólne style SSR są oznaczane odciskiem (fingerprint) raz na budowanie. Zwykłe listingi kodu pomijają dodatkowe opakowania wierszy, podczas gdy przykłady z adnotacjami je zachowują.

## Źródła i dystrybucja {#source-and-distribution}

Witryna internetowa oraz framework znajdują się w osobnych repozytoriach. Czytelnicy mogą korzystać z formatu HTML, Markdown oraz indeksu dla agentów bez posiadania konta. Budowanie w usłze Pages pobiera pakiety anonimowo z [rejestru Omnitron](../getting-started/package-registry.md). Weryfikuje ono archiwa menedżera pakietów względem ich plików blokady (lockfile) i sprawdza zablokowane wersje pakietów w bazie OSV. Na serwer Pages trafia wyłącznie zaakceptowane statyczne wyjście.

System CI instaluje wydane wersje pakietów Lumen i Prism z pliku blokady witryny, a następnie weryfikuje dokumentację względem dokładnego commita Omni zapisanego w `src/data/api-index.json`. Ten commit może zawierać nowsze interfejsy API platformy, ale musi być już dostępny w serwisie GitHub przed wypchnięciem zmian witryny. Indeks API wykorzystuje tę samą rewizję do odnośników w deklaracjach. Pomyślna lokalna weryfikacja źródeł nie gwarantuje, że CI będzie w stanie je pobrać.

W przypadku lokalnej kopii roboczej korzystaj ze standardowego przepływu pracy Omnitron SDK, a do dystrybucji używaj wydanych wersji pakietów. Nieopublikowany kandydat SDK musi zostać jawnie zakwalifikowany; lokalne dowiązanie zależności nie stanowi dowodu na powtarzalną instalację z rejestru. Przykłady na żywo muszą działać z zablokowaną wersją renderera.

Zobacz [zasady współtworzenia](../community/contributing.md), aby poznać przepływ pracy w projekcie, oraz [kompatybilność](../reference/compatibility.md), aby sprawdzić obsługiwane wersje.


## Zobacz także {#see-also}

- [Architektura Lumen](./architecture.md)
- [Działająca prezentacja](./showcase.md)
- [Porównanie inżynierskie](./comparison.md)
- [Tworzenie dokumentacji](./authoring.md)
