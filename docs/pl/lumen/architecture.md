---
id: "pl/lumen/architecture"
slug: "/pl/docs/lumen/architecture"
title: "Architektura Lumen"
description: "Prześledź drogę dokumentu przez parsowanie, projekcję dostępu, renderowanie statyczne, wyszukiwanie lokalne oraz aktywację w przeglądarce."
locale: "pl"
canonicalId: "lumen/architecture"
canonicalSha256: "4b7e480009bcc570"
---

# Architektura Lumen {#lumen-architecture}

Lumen rozdziela znaczenie dokumentu, publikację oraz zachowanie w przeglądarce. Kompilator wytwarza typowane drzewo; korpus nadaje dokumentom tożsamość i rozwiązuje odwołania; wydawca generuje artefakty dla wybranej grupy odbiorców. Zaufane komponenty React nadają następnie interaktywność wybranym obszarom. Taki podział sprawia, że ten sam dokument może zasilać stronę WWW, klienta Markdown, indeks wyszukiwania lub plik PDF bez traktowania źródła jako modułu aplikacji.

## Poznaj potok przetwarzania {#explore-the-pipeline}

Wybierz etap w tym działającym przykładzie Prism. Panele parsowania, rozwiązywania linków, weryfikacji, projekcji i publikacji prezentują wyniki przechwycone z zainstalowanych interfejsów API Lumen dla niewielkiego, fikcyjnego korpusu. Etap **Activate** zawiera rzeczywistą aktualizację stanu React. Sama zmiana etapu nie przebudowuje witryny ani nie uruchamia usługi.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="pl" />

Etap **Verify** porównuje zaakceptowany link z brakującym elementem docelowym; **Project** pokazuje, dlaczego usunięcie zastrzeżonej treści przed publikacją różni się od jej ukrywania w przeglądarce. **Render** pozwala obejrzeć kod HTML, Markdown, rekordy wyszukiwania oraz indeks dla agentów. Panel źródłowy udostępnia użyty tutaj przykładowy komponent.

## Prześledź drogę dokumentu {#follow-a-document}

| Etap | Dane wejściowe | Dane wyjściowe | Środowisko wykonania |
| --- | --- | --- | --- |
| Parse | Markdown/PDX oraz frontmatter | `LumenDocumentAst`, pozycje i diagnostyka | Proces budowania; interfejsy API parsowania mogą być też używane niezależnie |
| Assemble | Sparsowane dokumenty i konfiguracja tras | `CorpusGraph` z identyfikatorami, trasami, kotwicami oraz zadeklarowanymi relacjami | Proces budowania |
| Verify | Graf, drzewa dokumentów oraz wybrane bramki | Nazwane wyniki z błędami lub ostrzeżeniami | CLI lub własna integracja |
| Project | Korpus oraz role odbiorców | Dozwolone dokumenty i sekcje wraz z pochodnymi metadanymi | Przed publicznym renderowaniem, indeksowaniem i eksportem |
| Publish | Dokumenty po projekcji, zaufany układ oraz rejestr wysp | HTML, spakowane zasoby, pliki Pagefind, lustrzane kopie Markdown oraz eksporty dla agentów | Proces budowania |
| Activate | Opublikowany HTML, deskryptory wysp oraz rejestr klienta | Interaktywne komponenty w ramach `LumenShell` | Przeglądarka czytelnika |

Etapy opisują podział odpowiedzialności, a nie obietnicę, że każde polecenie uruchamia każdą bramkę. [Tabela weryfikacji](#what-checks-prove) wyjaśnia to rozróżnienie. Aktywacja w przeglądarce ani nie parsuje ponownie całego korpusu źródłowego, ani nie uruchamia usługi Titan.

## Dokument to dane; komponent to zaufany kod {#a-document-is-data-a-component-is-trusted-code}

Publiczny punkt wejścia `@omnitron-dev/lumen-ast` eksportuje funkcje `parseDocument`, `parseDocumentSync`, typowane węzły oraz transformacje. Parser akceptuje składnię Markdown, obsługiwane dyrektywy oraz literałowe widżety PDX. Nie wykonuje importów MDX, dowolnych wyrażeń JavaScript ani wyrażeń obsługi zdarzeń pochodzących z tekstu dokumentu.

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

Widżet wskazuje nazwę komponentu w zaufanym rejestrze witryny i przekazuje serializowalne dane. Proces budowania potrzebuje tego komponentu do wygenerowania użytecznego podglądu początkowego; przeglądarka potrzebuje odpowiadającej mu rejestracji, aby podpiąć zachowanie. Brakująca rejestracja jest błędem integracji, a nie nowym komponentem wywnioskowanym na podstawie nazwy.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` jest używanym w tej witrynie opakowaniem komponentu `ComponentExample` z pakietu Lumen UI (`@omnitron-dev/lumen-ui/blocks`); nie jest to wbudowany znacznik Lumen dostępny w każdym projekcie. Jego kod źródłowy i podgląd pochodzą z tego samego modułu przykładu. Szczegóły dotyczące rejestracji i wyświetlania kodu źródłowego znajdziesz w dokumencie [Tworzenie treści](./authoring.md).

## Graf łączy dokumenty {#the-graph-connects-documents}

`CorpusGraph` przechowuje identyfikatory dokumentów, ścieżki źródłowe, trasy wyjściowe, kotwice nagłówków, obiekty matematyczne oraz relacje. Linki mogą być rozwiązywane za pośrednictwem grafu, zamiast polegać wyłącznie na nazwach plików. Jawne krawędzie zależności biorą udział w ustalaniu kolejności zależności; zwykłe linki nawigacyjne mogą tworzyć cykle.

Polecenie `lumen types --outDir generated` publikuje unie publicznych identyfikatorów dokumentów, tras oraz identyfikatorów obiektów matematycznych. Aplikacje mogą wykorzystywać te deklaracje wszędzie tam, gdzie potrzebują sprawdzania identyfikatorów na etapie kompilacji. Nie powoduje to automatycznego typowania każdego linku Markdown ani każdego dowolnego ciągu znaków w kodzie aplikacji.

## Co potwierdzają kontrole {#what-checks-prove}

| Kontrola | Zaimplementowany dowód | Ograniczenie |
| --- | --- | --- |
| Parsowanie i składanie tras | Diagnostyka składni; zduplikowane identyfikatory/trasy oraz nieprawidłowe trasy są odrzucane | Poprawny dokument nadal może zawierać błędne twierdzenie |
| `linksGate` i `anchorsGate` | Wewnętrzne cele i fragmenty są rozwiązywane w ramach korpusu | Zewnętrzne adresy URL oraz działanie wdrożonego protokołu HTTP wymagają osobnych kontroli |
| `codeDefaultsGate` | Wybrane udokumentowane wartości domyślne są porównywane z obsługiwanymi deklaracjami TypeScript, w tym z jawnie wskazanymi plikami źródłowymi | Nie potrafi wywnioskować każdej wartości domyślnej czasu wykonania ani każdej gałęzi konfiguracji |
| `undocumentedExportsGate` | Zadeklarowane symbole i wybrane eksporty źródłowe są dopasowywane do dowodów w dokumentacji | Sama wzmianka o symbolu nie potwierdza pokrycia jego zachowania |
| `codeExamplesGate` | Puste bloki kodu najwyższego poziomu są odrzucane | Nie kompiluje ani nie wykonuje przykładów |
| `mathKernelGate` | Integralność zależności i odwołań matematycznych, wykrywanie cykli oraz diagnostyka nieaktualnych tłumaczeń | Nie jest asystentem dowodzenia ani weryfikatorem twierdzeń |
| Blok kodu `typescript twoslash` | Analiza tego bloku przez usługę językową TypeScript z dołączonymi bibliotekami standardowymi | Nie wykonuje przykładu ani nie rozwiązuje zależności przestrzeni roboczej tej witryny |

`lumen check` uruchamia wbudowany zestaw bramek oraz skonfigurowane bramki niestandardowe; flaga `--gates` wybiera podzbiór. `lumen build` wykonuje kontrole parsowania i tras, skonfigurowane kontrole linków/kotwic oraz bramki niestandardowe. Nie uruchamia ono niejawnie całego zestawu polecenia `check`. Skonfiguruj uszkodzone linki i kotwice jako `throw`, gdy publikacja musi zostać zatrzymana przy takich błędach.

To repozytorium dodaje kontrole źródeł, importów, tras oraz przeglądarki w celu weryfikacji własnych założeń. Skrypty te są elementem integracji tej witryny, a nie możliwościami dziedziczonymi automatycznie przez nowy projekt Lumen. Błąd powinien wskazywać swój dowód: błąd parsowania, nierozwiązaną kotwicę, nieprawidłowy import, niedostępny element sterujący lub nieścisłą treść.

## Jedna projekcja publiczna, kilka formatów wyjściowych {#one-public-projection-several-outputs}

Domyślnym odbiorcą jest użytkownik anonimowy. Funkcje `projectDocumentAst`, `projectCorpusDocument` i `projectCorpus` stosują reguły dostępu przed wyprowadzeniem publicznych wyników. Drzewo po projekcji dostarcza treść dla kodu HTML, tekstu wyszukiwania, lustrzanych kopii Markdown oraz eksportów dla agentów. Publiczna nawigacja i dane układu muszą korzystać z tego samego korpusu po projekcji.

Statyczny artefakt nie ma weryfikacji tożsamości w czasie żądania. Każdy, kto otrzyma uprzywilejowaną kompilację, może odczytać jej pliki, w tym shardy wyszukiwania i eksporty Markdown. Utrzymuj publiczne i uprzywilejowane artefakty w oddzielnych granicach publikacji i sprawdzaj wszystkie formaty wyjściowe. Ukrycie pozycji nawigacji nie stanowi polityki dostępu.

Pagefind tworzy lokalny indeks podczas budowania. Przeglądarka pobiera opublikowane moduły i shardy z hosta witryny; zwykłe zapytania nie wymagają usługi SaaS do wyszukiwania ani punktu końcowego Titan. Twoje logi hostingu, niestandardowe wyspy, analityka oraz dodatkowi dostawcy wyszukiwania pozostają osobnymi decyzjami dotyczącymi prywatności. Pagefind indeksuje każdy dokument w jego kanonicznej lokalizacji językowej (sięgając po skonfigurowaną wartość domyślną tylko wtedy, gdy została pominięta), emituje indeksy tytułów dla poszczególnych lokalizacji (`lumen-titles.<tag>.<hash>.json`), a także — gdy obsługa ICU dla języka japońskiego wykryje jednoznaczne granice — emituje zweryfikowaną tablicę segmentacji japońskiej (`lumen-segments.ja.<hash>.json`) ładowaną na żądanie z weryfikacją skrótu. Zarówno klient wyszukiwania oparty na Workerze, jak i klient wbudowany używają sumy SHA-256 pliku `pagefind-entry.json` jako znacznika pamięci podręcznej metadanych, dopuszczają 15 sekund bezczynności / 90 sekund łącznie na transfer pliku oraz wykonują jedną ponowną próbę z pominięciem pamięci podręcznej przy przejściowych błędach sieciowych lub błędach 408/429/5xx; wdrażaj cały katalog `pagefind/` razem i jawnie waliduj wyemitowane indeksy językowe.

Dla podręcznika hostowanego pod ścieżką `/manual/` wskaż niestandardowemu komponentowi `LumenSearchDialog` ścieżkę `/manual/pagefind/pagefind.js`. Lumen 0.4.13 zapisuje trasy względem indeksu i pozostawia Pagefind rozwiązanie prefiksu wdrożenia. Jego publiczne wpisy `buildSearchIndex` zawierają pełną ścieżkę witryny i respektują ustawienie `trailingSlash`. `LumenSearchDialog` przyjmuje również funkcję `describeResult` (w parze z `resolveSearchSelection`), aby weryfikować opublikowane kotwice rozdziałów względem manifestu i identyfikować `contentLocale` dostępnego rozdziału, gdy brakuje tłumaczenia, bez dodatkowych żądań sieciowych.

## Statyczny HTML i selektywna aktywacja React {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` eksportuje `LumenShell`, prymitywy środowiska uruchomieniowego wysp, komponenty nawigacji oraz wyszukiwania. Wyspy współdzielą kontekst dostawcy React powłoki. Ich wyzwalacz `load`, `idle`, `visible`, `interaction` lub niestandardowy `on<event>` kontroluje moment aktywacji (właściwości props przekraczają ścisłą granicę JSON ograniczoną przez `MAX_ISLAND_PROPS_BYTES` = `256 KiB` oraz `64` poziomy zagnieżdżenia). Środowisko uruchomieniowe zachowuje podgląd wygenerowany po stronie serwera do momentu zatwierdzenia jego zamiennika; źródłowy kod HTML pozostaje dostępny podczas ładowania odroczonego kodu. Podczas przekazywania podglądu funkcja `replacePreview` sprawdza, czy docelowy element fokusa zamiennika lub którykolwiek z jego przodków jest wyłączony, ukryty, nieaktywny (inert) lub ma ustawione `aria-hidden="true"`, zachowując fokus na kontrolce podglądu, gdy zamiennik jest ukryty przed technologiami asystującymi.

Ten podręcznik dostarcza klienta dla całej witryny na potrzeby nagłówka, wyszukiwarki i przykładów. W projektach korzystających z domyślnego układu i klienta Lumen ładuje klienta na stronach zawierających zakładki dokumentu, diagramy lub widżety. Podręcznik, którego jedyną kontrolką jest grupa `:::tabs`, otrzymuje nawigację klawiaturą, a zwykłe strony Markdown w tej samej kompilacji nie wymagają żadnego skryptu klienckiego. Wszystkie panele pozostają czytelne przed aktywacją. Podczas hydracji zakładek panel zawierający już fokus klawiatury ma pierwszeństwo przed fragmentem URL i propaguje swoją wartość do pasujących grup `syncKey`, podczas gdy `LumenShell` odracza zwijanie statycznych paneli zakładek do chwili zakończenia dowolnego aktywnego naciśnięcia wskaźnika w obrębie dokumentu, aby linki poniżej grupy zakładek nie przesuwały się pod kliknięciem.

Wyspa nie jest piaskownicą bezpieczeństwa. Jej zaufany kod komponentu ma zwykłe uprawnienia aplikacji klienckiej. Izolowane środowisko uruchomieniowe QuickJS jest osobnym mechanizmem wykonywania o innej granicy izolacji. Nie używaj opóźnionego ładowania wyspy jako ograniczenia dostępu.

Mermaid jest również odrębnym obciążeniem w przeglądarce: jego właściwy silnik przekształca źródło diagramu na format SVG po aktywacji. Bez obsługi JavaScript czytelnicy zachowują rezerwowy widok źródłowy. Podświetlanie składni, jawnie zlecona analiza Twoslash oraz skład matematyczny KaTeX w HTML mogą odbywać się podczas budowania. Operacje te mają różne koszty i nie należy ich łączyć w twierdzenie, że każda funkcja jest statyczna.

### Renderowanie dużego korpusu {#rendering-a-large-corpus}

Od wersji Lumen 0.4.13 renderer przetwarza domyślnie cztery dokumenty jednocześnie. Ustaw
`renderConcurrency` w `lumen.config.ts`, aby wybrać inną dodatnią liczbę
całkowitą. 30-sekundowy limit czasu dla strony rozpoczyna się w momencie rozpoczęcia jej renderowania. Jeśli strona
zakończy się błędem, Lumen anuluje aktywne renderowania i zachowuje poprzednią opublikowaną
generację. Trasy oraz wpisy manifestu zachowują kolejność korpusu nawet wtedy, gdy późniejsza
strona zakończy się jako pierwsza. Renderer oddaje sterowanie między stronami, aby wstrzymane podglądy React
mogły dokończyć ładowanie podczas równoległego budowania. W przypadku statycznych kompilacji używających jednej,
niezmiennej tożsamości Prism opcje `externalSsrStyles: true`, `cacheSsrThemes: true`
(wspierana przez `createPrismSsrThemeScope()` z `@omnitron-dev/prism/core`),
`singleClientStylesheet: true` oraz `compactCodeLines: true` deduplikują wspólny
CSS i opakowania wierszy pomiędzy stronami. Gdy opcja `externalSsrStyles: true` jest aktywna,
kompilacja kliencka utrzymuje kod startowy przekazania stylów SSR oraz jego statyczne importy
razem w początkowym fragmencie (`$initial`), dzięki czemu style wyrenderowane na serwerze są
przyjmowane przed inicjalizacją współdzielonych pamięci podręcznych klienta, podczas gdy leniwe interaktywne przykłady
nadal dzielą się na żądanie. Konsumenci korzystający z API programowego opakowują ładowanie korpusu,
kontrole oraz renderowanie w `withLumenProject(root, async ({ config, build }) => { ... })`.
[Statyczny renderer](https://github.com/omnitron-dev/omni/blob/v0.4.48/packages/lumen/src/ssg/ssg-engine.ts)

## Formaty i punkty wejścia środowiska uruchomieniowego {#formats-and-runtime-entry-points}

| Potrzeba | Publiczny punkt wejścia lub polecenie | Granica integracji |
| --- | --- | --- |
| Parsowanie lub transformacja dokumentu | `@omnitron-dev/lumen-ast` | Typowane drzewo i transformacje wyjściowe |
| Podświetlanie składni lub diagramy w przeglądarce | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Załaduj konkretną funkcję przeglądarkową; unikaj szerokiego importu zorientowanego na serwer |
| Projekt statyczny | `@omnitron-dev/lumen`, `lumen check/build/serve` | Konfiguracja budowania, korpus, układ i wdrożenie |
| Współdzielone UI i wyspy | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Jawna rejestracja komponentów i zachowania po stronie klienta |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Worker Typst offline wyłącznie dla Node; wybrane sekcje papieru i czcionki |
| Lokalny dostęp dla agentów | `lumen mcp --stdio` | Anonimowa lokalna projekcja korpusu; kontrakt MCP wyłącznie dla Node |
| Uwierzytelnione dokumenty na żywo | `@omnitron-dev/titan-lumen` | Aplikacja hostująca, dopuszczona tożsamość Netron, trwałość danych i polityki |

Eksport do PDF wykorzystuje prawdziwy kompilator Typst z dołączonymi czcionkami oraz źródłem w pamięci. Nie wykonuje zapytań do rejestru pakietów ani wyszukiwania czcionek systemu hosta. Nieobsługiwane wyrażenia matematyczne lub brakujące glify powodują błąd; diagramy zachowują w tym formacie wyjściowym postać źródłową. Jest to eksport dokumentu, a nie zrzut ekranu układu React witryny.

Titan-Lumen udostępnia `LumenService`, fabrykę modułu, filtrowanie dostępu, edycję na żywo świadomą rewizji oraz `LumenMcpAdapter` (zobacz [przewodnik po module Titan-Lumen](../titan/modules/lumen.mdx)). Role pochodzą z dopuszczonego wywołania Netron. Adapter HTTP MCP deleguje żądania przez istniejący handler Netron hosta; nie tworzy kolejnego stosu uwierzytelniania ani nasłuchiwacza. Lokalne wyszukiwanie plików jest odrębne od statycznego wyszukiwania Pagefind. Opcjonalna skonfigurowana baza wiedzy dodaje kolejną zależność pobierania danych. Obecne wyszukiwanie serwerowe akceptuje opcję `locale`, ale nie stosuje jej do żadnego ze źródeł; nie należy używać tej opcji jako wymuszanego filtra języka. Naprawienie tego wymaga wspólnego kontraktu filtrowania stosowanego przed limitami wyników, włącznie z wyszukiwaniem w bazie wiedzy.

## Odtworzenie przykładu krok po kroku {#reproduce-the-walkthrough}

W tym repozytorium witryny zadanie Xec w `.xec/tasks/lumen-example.js` buduje tymczasowy korpus złożony z dwóch dokumentów przy użyciu publicznych eksportów pakietów. Uruchamia rzeczywisty parser, graf, bramki linków i kotwic, projekcję odbiorców, serializatory oraz konstruktor Pagefind, a następnie zapisuje ich wyniki w pliku `src/data/lumen-pipeline.json`.

Z katalogu głównego repozytorium witryny po instalacji zamrożonych zależności:

```bash
pnpm exec xec run check-lumen-example
```

Sprawdzenie porównuje zapisany wynik z zainstalowanym SDK, wliczając celowo uszkodzony link oraz pominięcie przykładowej notatki zespołowej w publicznych danych wyjściowych. Zwykłe polecenie `pnpm build` zawiera to sprawdzenie. Użyj `pnpm exec xec run update-lumen-example`, aby ponownie wygenerować plik testowy do przeglądu. Jest to kontrola demonstracyjna witryny, a nie dodatkowe wbudowane polecenie Lumen. Kompletna witryna statyczna nadal wymaga własnego budowania oraz weryfikacji w przeglądarce.

## Przegląd implementacji {#review-the-implementation}

Główne granice kodu źródłowego to `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` oraz `packages/titan-lumen/src`. Manifesty pakietów definiują, które punkty wejścia są publiczne. Czytaj implementację i testy dla zachowań, na których polegasz; same wyeksportowane nazwy typów i historyczne raporty z audytów nie potwierdzają tego zachowania.

## Zobacz też {#see-also}

- [Przypadki użycia i zakres odpowiedzialności wdrożenia](./use-cases.md)
- [Porównanie inżynierskie](./comparison.md)
- [Działająca prezentacja](./showcase.md)
- [Tworzenie treści i polecenia eksportu](./authoring.md)
- [Implementacja tej witryny](./this-site.md)
