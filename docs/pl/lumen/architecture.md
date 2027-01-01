---
id: "pl/lumen/architecture"
slug: "/pl/docs/lumen/architecture"
title: "Architektura Lumen"
description: "Prześledź drogę dokumentu przez parsowanie, projekcję dostępu, renderowanie statyczne, wyszukiwanie lokalne oraz aktywację w przeglądarce."
locale: "pl"
canonicalId: "lumen/architecture"
canonicalSha256: "f583b16e9454cdaf"
---

# Architektura Lumen {#lumen-architecture}

Lumen oddziela znaczenie dokumentu, jego publikację oraz zachowanie w przeglądarce. Kompilator tworzy typowane drzewo; korpus przypisuje tożsamość dokumentu i rozwiązuje odwołania; wydawca emituje artefakty dla wybranej grupy odbiorców. Następnie zaufane komponenty React sprawiają, że wybrane obszary stają się interaktywne. Takie rozdzielenie pozwala temu samemu dokumentowi zasilać stronę internetową, klienta Markdown, indeks wyszukiwania czy plik PDF bez traktowania źródła jako modułu aplikacji.

## Poznaj potok przetwarzania {#explore-the-pipeline}

Wybierz etap w tym działającym przykładzie Prism. Panele parsowania, rozwiązywania linków, weryfikacji, projekcji i publikacji pokazują wyniki przechwycone z zainstalowanych interfejsów API Lumen dla niewielkiego fikcyjnego korpusu. Etap **Activate** zawiera rzeczywistą aktualizację stanu React. Samo wybranie etapu nie przebudowuje witryny ani nie uruchamia usługi.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="pl" />

Etap **Verify** porównuje zaakceptowany link z brakującym celem; etap **Project** pokazuje, dlaczego usunięcie zastrzeżonej treści przed publikacją różni się od ukrywania jej w przeglądarce. Etap **Render** pozwala sprawdzić kod HTML, Markdown, rekordy wyszukiwania oraz indeks agentów. Panel źródła udostępnia użyty tutaj przykładowy komponent.

## Prześledź drogę dokumentu {#follow-a-document}

| Etap | Wejście | Wyjście | Działa w |
| --- | --- | --- | --- |
| Parse | Markdown/PDX i frontmatter | `LumenDocumentAst`, pozycje oraz diagnostyka | Proces budowania; interfejsy API parsowania są również dostępne niezależnie |
| Assemble | Sparsowane dokumenty i konfiguracja tras | `CorpusGraph` z identyfikatorami, trasami, kotwicami oraz zadeklarowanymi relacjami | Proces budowania |
| Verify | Graf, drzewa dokumentów oraz wybrane bramki | Nazwane wyniki z błędami lub ostrzeżeniami | CLI lub własna integracja |
| Project | Korpus oraz role odbiorców | Dozwolone dokumenty i sekcje wraz z wyprowadzonymi metadanymi | Przed publicznym renderowaniem, indeksowaniem i eksportami |
| Publish | Dokumenty po projekcji, zaufany układ i rejestr wysp | Kod HTML, spakowane zasoby, pliki Pagefind, kopie lustrzane Markdown oraz eksporty dla agentów | Proces budowania |
| Activate | Opublikowany kod HTML, deskryptory wysp i rejestr po stronie klienta | Interaktywne komponenty w ramach `LumenShell` | Przeglądarka czytelnika |

Etapy opisują zakres odpowiedzialności, a nie obietnicę, że każde polecenie uruchamia każdą bramkę. [Tabela weryfikacji](#what-checks-prove) wyjaśnia to rozróżnienie. Aktywacja w przeglądarce ani nie parsuje ponownie całego korpusu źródłowego, ani nie uruchamia usługi Titan.

## Dokument to dane; komponent to zaufany kod {#a-document-is-data-a-component-is-trusted-code}

Publiczny punkt wejścia `@omnitron-dev/lumen-ast` eksportuje `parseDocument`, `parseDocumentSync`, typowane węzły oraz transformacje. Parser akceptuje Markdown, obsługiwane dyrektywy i literałowe widżety PDX. Nie wykonuje importów MDX, dowolnych wyrażeń JavaScript ani wyrażeń procedur obsługi zdarzeń z tekstu dokumentu.

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

Widżet wskazuje nazwę komponentu w zaufanym rejestrze witryny i przekazuje serializowalne dane. Proces budowania potrzebuje tego komponentu do wygenerowania użytecznego podglądu początkowego; przeglądarka potrzebuje odpowiadającej mu rejestracji, aby podpiąć zachowanie. Brakująca rejestracja jest błędem integracji, a nie nowym komponentem wywnioskowanym z nazwy.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` to wrapper tej witryny wokół komponentu `ComponentExample` z pakietu Prism; nie jest to wbudowany znacznik Lumen dostępny w każdym projekcie. Jego źródło i podgląd pochodzą z tego samego modułu przykładu. Szczegóły rejestracji oraz wyświetlania kodu źródłowego znajdziesz w sekcji [tworzenie treści](./authoring.md).

## Graf łączy dokumenty {#the-graph-connects-documents}

`CorpusGraph` przechowuje identyfikatory dokumentów, ścieżki źródłowe, trasy wyjściowe, kotwice nagłówków, obiekty matematyczne oraz relacje. Linki mogą być rozwiązywane za pośrednictwem grafu, zamiast polegać wyłącznie na nazwach plików. Jawne krawędzie zależności biorą udział w ustalaniu kolejności zależności; zwykłe linki nawigacyjne mogą tworzyć cykle.

Polecenie `lumen types --outDir generated` publikuje unie publicznych identyfikatorów dokumentów, tras oraz identyfikatorów obiektów matematycznych. Aplikacje mogą korzystać z tych deklaracji tam, gdzie potrzebują sprawdzania identyfikatorów na etapie kompilacji. Nie typuje to jednak automatycznie każdego linku Markdown ani każdego dowolnego ciągu znaków w kodzie aplikacji.

## Co potwierdzają sprawdzenia {#what-checks-prove}

| Sprawdzenie | Zaimplementowany dowód | Ograniczenie |
| --- | --- | --- |
| Parsowanie i składanie tras | Diagnostyka składniowa; zduplikowane identyfikatory/trasy oraz nieprawidłowe trasy są odrzucane | Poprawny składniowo dokument wciąż może zawierać błędne twierdzenie |
| `linksGate` i `anchorsGate` | Cele wewnętrzne i fragmenty rozwiązują się w korpusie | Zewnętrzne adresy URL oraz zachowanie HTTP po wdrożeniu wymagają osobnych sprawdzeń |
| `codeDefaultsGate` | Wybrane udokumentowane wartości domyślne są porównywane z obsługiwanymi deklaracjami TypeScript, w tym z jawnie wskazanymi plikami źródłowymi | Nie potrafi wywnioskować każdej wartości domyślnej w czasie wykonywania ani każdej gałęzi konfiguracji |
| `undocumentedExportsGate` | Zadeklarowane symbole i wybrane eksporty źródłowe są dopasowywane do dowodów w dokumentacji | Sama wzmianka o symbolu nie oznacza pokrycia opisu zachowania |
| `codeExamplesGate` | Puste bloki kodu na najwyższym poziomie są odrzucane | Nie kompiluje ani nie wykonuje przykładów |
| `mathKernelGate` | Spójność zależności/odwołań matematycznych, wykrywanie cykli oraz diagnostyka nieaktualnych tłumaczeń | Nie jest asystentem dowodzenia ani weryfikatorem twierdzeń |
| Blok kodu `typescript twoslash` | Analiza tego bloku przez usługę językową TypeScript z dołączonymi bibliotekami standardowymi | Nie wykonuje przykładu ani nie rozwiązuje zależności przestrzeni roboczej tej witryny |

`lumen check` uruchamia wbudowany zestaw bramek oraz skonfigurowane bramki niestandardowe; flaga `--gates` wybiera ich podzbiór. `lumen build` wykonuje sprawdzenia parsowania/tras, skonfigurowane sprawdzenia linków/kotwic oraz bramki niestandardowe. Nie uruchamia domyślnie całego pakietu `check`. Skonfiguruj uszkodzone linki i kotwice jako `throw`, gdy takie błędy mają zatrzymać publikację.

To repozytorium dodaje własne sprawdzenia źródeł, importów, tras i przeglądarki, aby zweryfikować własne założenia. Skrypty te stanowią integrację samej witryny, a nie możliwości automatycznie dziedziczone przez nowy projekt Lumen. Niepowodzenie powinno wskazywać konkretny dowód: błąd parsowania, nierozwiązaną kotwicę, nieprawidłowy import, niedostępny element sterujący lub nieścisły opis.

## Jedna projekcja publiczna, wiele wyników {#one-public-projection-several-outputs}

Domyślną grupą odbiorców są użytkownicy anonimowi. Funkcje `projectDocumentAst`, `projectCorpusDocument` oraz `projectCorpus` stosują reguły dostępu przed wyprowadzeniem publicznych danych wyjściowych. Drzewo po projekcji dostarcza treść dla kodu HTML, tekstu wyszukiwania, kopii lustrzanych Markdown i eksportów dla agentów. Dane publicznej nawigacji oraz układu muszą korzystać z tego samego korpusu po projekcji.

Statyczny artefakt nie wykonuje weryfikacji tożsamości w czasie żądania. Każdy, kto otrzyma kompilację z podwyższonymi uprawnieniami, może odczytać jej pliki, w tym fragmenty indeksu wyszukiwania i eksporty Markdown. Przechowuj artefakty publiczne i uprzywilejowane w oddzielnych granicach publikacji i sprawdzaj wszystkie formaty wyjściowe. Ukrycie elementu nawigacji nie jest polityką dostępu.

Pagefind tworzy lokalny indeks podczas budowania. Przeglądarka pobiera opublikowane moduły oraz fragmenty indeksu z hosta witryny; zwykłe zapytania nie wymagają usługi SaaS do wyszukiwania ani punktu końcowego Titan. Logi hostingu, niestandardowe wyspy, analityka i dodatkowi dostawcy wyszukiwania pozostają odrębnymi decyzjami dotyczącymi prywatności. Pagefind indeksuje każdy dokument pod jego kanonicznymi ustawieniami regionalnymi (wracając do skonfigurowanej wartości domyślnej wyłącznie wtedy, gdy ustawienia te pominięto), emituje indeksy tytułów dla poszczególnych ustawień regionalnych (`lumen-titles.<tag>.<hash>.json`), a — gdy obsługa japońskiego ICU wykryje jednoznaczne granice — emituje zweryfikowaną tablicę segmentacji języka japońskiego (`lumen-segments.ja.<hash>.json`) ładowaną na żądanie z weryfikacją skrótu. Zarówno klient wyszukiwania oparty na Workerze, jak i klient wbudowany używają sumy SHA-256 pliku `pagefind-entry.json` jako znacznika pamięci podręcznej metadanych, dopuszczają 15 sekund bezczynności / 90 sekund łącznie na transfer pliku oraz wykonują jedną ponowną próbę z pominięciem pamięci podręcznej przy przejściowych błędach sieciowych/408/429/5xx; wdrażaj cały katalog `pagefind/` razem i jawnie waliduj wyemitowane indeksy językowe.

W przypadku podręcznika hostowanego pod ścieżką `/manual/` wskaż niestandardowemu komponentowi `LumenSearchDialog` adres `/manual/pagefind/pagefind.js`. Lumen 0.4.13 przechowuje trasy względnie do indeksu i pozostawia Pagefind rozwiązanie prefiksu wdrożenia. Jego publiczne wpisy `buildSearchIndex` zawierają pełną ścieżkę witryny i respektują `trailingSlash`. `LumenSearchDialog` akceptuje również `describeResult` (w parze z `resolveSearchSelection`), aby bez dodatkowych zapytań sieciowych walidować kotwice opublikowanych rozdziałów względem manifestu i identyfikować `contentLocale` dostępnego rozdziału, gdy brakuje tłumaczenia.

## Statyczny kod HTML i selektywna aktywacja React {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` eksportuje komponent `LumenShell`, prymitywy środowiska uruchomieniowego wysp oraz komponenty nawigacji i wyszukiwania. Wyspy współdzielą kontekst dostawców React powłoki. Ich wyzwalacz `load`, `idle`, `visible`, `interaction` lub niestandardowy `on<event>` steruje momentem aktywacji (właściwości przechodzą przez ścisłą granicę JSON ograniczoną do `MAX_ISLAND_PROPS_BYTES` = `256 KiB` i `64` poziomów zagnieżdżenia). Środowisko uruchomieniowe zachowuje podgląd wygenerowany przez serwer do czasu zatwierdzenia jego zamiennika; źródłowy kod HTML pozostaje dostępny podczas ładowania odroczonego kodu. Podczas przekazania podglądu `replacePreview` sprawdza, czy docelowy element fokusu w zamienniku lub którykolwiek z jego przodków jest wyłączony, ukryty, nieaktywny (inert) lub ma atrybut `aria-hidden="true"`, zachowując fokus na kontrolce podglądu, gdy zamiennik jest ukryty przed technologiami asystującymi.

Ten podręcznik dostarcza klienta o zasięgu całej witryny dla nagłówka, wyszukiwarki i przykładów. W projektach korzystających z domyślnego układu i klienta Lumen ładuje klienta na stronach zawierających karty dokumentu, diagramy lub widżety. Podręcznik, którego jedyną kontrolką jest grupa `:::tabs`, otrzymuje nawigację klawiaturą, a zwykłe strony Markdown w tej samej kompilacji nie potrzebują żadnego skryptu klienckiego. Wszystkie panele pozostają czytelne przed aktywacją. Podczas hydracji kart panel, który już posiada fokus klawiatury, ma pierwszeństwo przed fragmentem adresu URL i propaguje swoją wartość do pasujących grup `syncKey`, podczas gdy `LumenShell` wstrzymuje zwijanie statycznych paneli kart do momentu zakończenia każdego aktywnego naciśnięcia wskaźnika w dowolnym miejscu dokumentu, tak aby linki poniżej grupy kart nie przesuwały się pod kliknięciem.

Wyspa nie jest piaskownicą bezpieczeństwa. Kod jej zaufanego komponentu ma zwykłe uprawnienia aplikacji klienckiej. Izolowane środowisko testowe QuickJS to odrębny mechanizm wykonywania o innej granicy izolacji. Nie używaj opóźnionego ładowania wyspy jako ograniczenia dostępu.

Mermaid również stanowi odrębne obciążenie po stronie przeglądarki: jego właściwy silnik konwertuje źródło diagramu na SVG po aktywacji. Bez obsługi JavaScript czytelnicy zachowują awaryjny kod źródłowy. Podświetlanie składni, jawnie zażądana analiza Twoslash oraz skład HTML w KaTeX mogą odbywać się podczas budowania. Operacje te mają różne koszty i nie należy ich łączyć w twierdzenie, że każda funkcja jest statyczna.

### Renderowanie dużego korpusu {#rendering-a-large-corpus}

Od wersji Lumen 0.4.13 renderer przetwarza domyślnie cztery dokumenty naraz. Ustaw `renderConcurrency` w `lumen.config.ts`, aby wybrać inną dodatnią liczbę całkowitą. 30-sekundowy limit czasu dla strony zaczyna biec w momencie rozpoczęcia jej renderowania. Jeśli renderowanie strony zakończy się niepowodzeniem, Lumen anuluje aktywne operacje renderowania i zachowuje poprzednią opublikowaną generację. Trasy i wpisy manifestu zachowują kolejność korpusu, nawet gdy późniejsza strona zakończy się jako pierwsza. Renderer oddaje sterowanie między stronami, aby wstrzymane podglądy React mogły dokończyć ładowanie podczas równoległego budowania. W przypadku kompilacji statycznych korzystających z jednej niezmiennej tożsamości Prism opcje `externalSsrStyles: true`, `cacheSsrThemes: true` (wspierane przez `createPrismSsrThemeScope()` z `@omnitron-dev/prism/core`), `singleClientStylesheet: true` oraz `compactCodeLines: true` deduplikują wspólny kod CSS i wrappery wierszy między stronami. Gdy aktywna jest opcja `externalSsrStyles: true`, kompilacja kliencka utrzymuje kod startowy przekazania stylów SSR wraz z jego statycznymi importami razem w początkowym fragmencie (`$initial`), dzięki czemu style wyrenderowane po stronie serwera są przejmowane przed inicjalizacją współdzielonych pamięci podręcznych klienta, podczas gdy leniwie ładowane interaktywne przykłady nadal są dzielone na żądanie. Konsumenci programowi opakowują ładowanie korpusu, sprawdzenia oraz renderowanie w `withLumenProject(root, async ({ config, build }) => { ... })`. [Renderer statyczny](https://github.com/omnitron-dev/omni/blob/v0.4.45/packages/lumen/src/ssg/ssg-engine.ts)

## Formaty i punkty wejścia środowiska uruchomieniowego {#formats-and-runtime-entry-points}

| Potrzeba | Publiczny punkt wejścia lub polecenie | Granica integracji |
| --- | --- | --- |
| Parsowanie lub transformacja dokumentu | `@omnitron-dev/lumen-ast` | Typowane drzewo i transformacje wyjściowe |
| Podświetlanie składni lub diagramy w przeglądarce | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Ładowanie konkretnej funkcji przeglądarkowej; należy unikać ogólnego importu zorientowanego na serwer |
| Projekt statyczny | `@omnitron-dev/lumen`, `lumen check/build/serve` | Konfiguracja budowania, korpus, układ i wdrażanie |
| Współdzielone UI i wyspy | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Jawna rejestracja komponentów i zachowania po stronie klienta |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Działający wyłącznie w Node worker Typst offline; wybrane sekcje dokumentu i czcionki |
| Lokalny dostęp dla agentów | `lumen mcp --stdio` | Anonimowa projekcja lokalnego korpusu; kontrakt MCP wyłącznie dla Node |
| Uwierzytelnione dokumenty na żywo | `@omnitron-dev/titan-lumen` | Aplikacja hostująca, dopuszczona tożsamość Netron, trwałość danych i polityki |

Eksport do PDF wykorzystuje prawdziwy kompilator Typst z dołączonymi czcionkami i źródłem przechowywanym w pamięci. Nie odwołuje się on do rejestru pakietów ani czcionek systemu hosta. Nieobsługiwane wyrażenia matematyczne lub brakujące glify powodują błąd; diagramy zachowują w tym formacie wyjściowym swoją postać źródłową. Jest to eksport dokumentu, a nie zrzut układu React witryny.

Titan-Lumen udostępnia `LumenService`, swoją fabrykę modułów, filtrowanie dostępu, edycję na żywo świadomą rewizji oraz `LumenMcpAdapter` (zobacz [przewodnik po module Titan-Lumen](../titan/modules/lumen.mdx)). Role pochodzą z dopuszczonego wywołania Netron. Adapter HTTP MCP deleguje żądania przez istniejący handler Netron hosta; nie tworzy osobnego stosu uwierzytelniania ani nasłuchiwania. Lokalne wyszukiwanie plików jest oddzielone od statycznego wyszukiwania Pagefind. Opcjonalnie skonfigurowana baza wiedzy dodaje kolejną zależność pobierania danych. Obecne wyszukiwanie po stronie serwera akceptuje opcję `locale`, ale nie stosuje jej do żadnego ze źródeł; nie należy używać tej opcji jako wymuszonego filtra języka. Naprawienie tego wymaga wspólnego kontraktu filtrowania stosowanego przed limitami wyników, obejmującego również pobieranie z bazy wiedzy.

## Odtworzenie przykładu krok po kroku {#reproduce-the-walkthrough}

W tym repozytorium witryny zadanie Xec w pliku `.xec/tasks/lumen-example.js` buduje tymczasowy dwudokumentowy korpus przy użyciu publicznych eksportów pakietów. Uruchamia rzeczywisty parser, graf, bramki linków i kotwic, projekcję odbiorców, serializatory oraz builder Pagefind, a następnie zapisuje ich wyniki w `src/data/lumen-pipeline.json`.

Z katalogu głównego repozytorium witryny po instalacji zamrożonych zależności:

```bash
pnpm exec xec run check-lumen-example
```

Sprawdzenie porównuje zapisany wynik z zainstalowanym SDK, uwzględniając celowo uszkodzony link oraz pominięcie przykładowej notatki zespołowej z publicznych danych wyjściowych. Standardowe polecenie `pnpm build` zawiera to sprawdzenie. Użyj `pnpm exec xec run update-lumen-example`, aby wygenerować ponownie plik testowy do przeglądu. Jest to demonstracyjne sprawdzenie w ramach witryny, a nie dodatkowe wbudowane polecenie Lumen. Kompletna witryna statyczna nadal wymaga własnego budowania i weryfikacji w przeglądarce.

## Przegląd implementacji {#review-the-implementation}

Główne granice kodu źródłowego to `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` oraz `packages/titan-lumen/src`. Manifesty pakietów definiują, które punkty wejścia są publiczne. Aby potwierdzić zachowanie, na którym polegasz, czytaj implementację i testy; same wyeksportowane nazwy typów ani historyczne raporty z audytów nie gwarantują tego zachowania.

## Zobacz także {#see-also}

- [Przypadki użycia i odpowiedzialności wdrożeniowe](./use-cases.md)
- [Porównanie inżynieryjne](./comparison.md)
- [Działająca prezentacja](./showcase.md)
- [Polecenia tworzenia treści i eksportu](./authoring.md)
- [Implementacja tej witryny](./this-site.md)
