---
id: "pl/lumen/architecture"
slug: "/pl/docs/lumen/architecture"
title: "Architektura Lumen"
description: "Prześledź drogę dokumentu przez parsowanie, projekcję dostępu, renderowanie statyczne, wyszukiwanie lokalne oraz aktywację w przeglądarce."
locale: "pl"
canonicalId: "lumen/architecture"
canonicalSha256: "ae98326d8e231679"
---

# Architektura Lumen {#lumen-architecture}

Lumen oddziela znaczenie dokumentu, jego publikację oraz zachowanie w przeglądarce. Kompilator tworzy typowane drzewo; korpus przypisuje dokumentom tożsamość i rozwiązuje referencje; wydawca generuje artefakty dla wybranej grupy odbiorców. Następnie zaufane komponenty React nadają interaktywność wybranym fragmentom. Taki podział sprawia, że ten sam dokument może zasilać stronę internetową, klienta Markdown, indeks wyszukiwania lub plik PDF bez traktowania źródła jako modułu aplikacji.

## Poznaj potok {#explore-the-pipeline}

Wybierz etap w tym działającym przykładzie Prism. Panele parsowania, rozwiązywania odnośników, weryfikacji, projekcji i publikacji prezentują wyniki przechwycone z zainstalowanych interfejsów API Lumen dla niewielkiego, fikcyjnego korpusu. Etap **Aktywacja** zawiera rzeczywistą aktualizację stanu React. Samo przełączanie etapów nie przebudowuje witryny ani nie uruchamia usługi.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="pl" />

Etap **Weryfikacja** porównuje zaakceptowany odnośnik z brakującym celem; **Projekcja** pokazuje, dlaczego usunięcie treści o ograniczonym dostępie przed publikacją różni się od jej ukrycia w przeglądarce. **Renderowanie** pozwala podejrzeć kod HTML, Markdown, rekordy wyszukiwania oraz indeks dla agentów. Panel kodu źródłowego udostępnia użyty tutaj przykładowy komponent.

## Śledzenie dokumentu {#follow-a-document}

| Etap | Wejście | Wyjście | Gdzie działa |
| --- | --- | --- | --- |
| Parsowanie | Markdown/PDX i frontmatter | `LumenDocumentAst`, pozycje i diagnostyka | Proces budowania; z interfejsów API parsowania można też korzystać niezależnie |
| Składanie | Sparsowane dokumenty i konfiguracja tras | `CorpusGraph` z identyfikatorami, trasami, kotwicami i zadeklarowanymi relacjami | Proces budowania |
| Weryfikacja | Graf, drzewa dokumentów oraz wybrane bramki | Nazwane wyniki z błędami lub ostrzeżeniami | CLI lub własna integracja |
| Projekcja | Korpus oraz role odbiorców | Dozwolone dokumenty i sekcje wraz z wyprowadzonymi metadanymi | Przed publicznym renderowaniem, indeksowaniem i eksportem |
| Publikacja | Dokumenty po projekcji, zaufany układ i rejestr wysp | HTML, spakowane zasoby, pliki Pagefind, lustrzane kopie Markdown i eksporty dla agentów | Proces budowania |
| Aktywacja | Opublikowany HTML, deskryptory wysp i rejestr klienta | Interaktywne komponenty w ramach `LumenShell` | Przeglądarka czytelnika |

Poszczególne etapy opisują zakres odpowiedzialności, a nie gwarancję, że każde polecenie uruchamia wszystkie bramki. Różnicę tę wyjaśnia [tabela weryfikacji](#what-checks-prove). Aktywacja w przeglądarce nie parsuje ponownie całego korpusu źródłowego ani nie uruchamia usługi Titan.

## Dokument to dane, a komponent to zaufany kod {#a-document-is-data-a-component-is-trusted-code}

Publiczny punkt wejścia `@omnitron-dev/lumen-ast` eksportuje funkcje `parseDocument`, `parseDocumentSync`, typowane węzły oraz transformacje. Parser akceptuje składnię Markdown, obsługiwane dyrektywy oraz literałowe widżety PDX. Nie wykonuje importów MDX, dowolnych wyrażeń JavaScript ani wyrażeń obsługi zdarzeń zawartych w tekście dokumentu.

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

Widżet wskazuje nazwę komponentu w zaufanym rejestrze witryny i przekazuje serializowalne dane. Proces budowania potrzebuje tego komponentu do wygenerowania użytecznego podglądu początkowego, a przeglądarka wymaga odpowiadającej mu rejestracji do podpięcia zachowania. Brak rejestracji stanowi błąd integracji, a nie podstawę do wywnioskowania nowego komponentu na podstawie jego nazwy.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` to wrapper tej witryny wokół komponentu `ComponentExample` z Lumen UI (`@omnitron-dev/lumen-ui/blocks`); nie jest to wbudowany znacznik Lumen dostępny w każdym projekcie. Jego kod źródłowy oraz podgląd pochodzą z tego samego modułu przykładu. Szczegóły dotyczące rejestracji i wyświetlania kodu źródłowego znajdziesz w sekcji [tworzenie treści](./authoring.md).

## Graf łączy dokumenty {#the-graph-connects-documents}

`CorpusGraph` przechowuje identyfikatory dokumentów, ścieżki źródłowe, trasy wyjściowe, kotwice nagłówków, obiekty matematyczne oraz relacje. Odnośniki mogą być rozwiązywane za pośrednictwem grafu zamiast opierać się wyłącznie na nazwach plików. Jawne krawędzie zależności biorą udział w ustalaniu kolejności zależności, natomiast zwykłe odnośniki nawigacyjne mogą tworzyć cykle.

`lumen types --outDir generated` publikuje unie publicznych identyfikatorów dokumentów, tras oraz identyfikatorów obiektów matematycznych. Aplikacje mogą wykorzystywać te deklaracje wszędzie tam, gdzie potrzebna jest weryfikacja identyfikatorów w czasie kompilacji. Nie powoduje to jednak automatycznego typowania każdego odnośnika Markdown ani każdego dowolnego ciągu znaków w kodzie aplikacji.

## Czego dowodzą kontrole {#what-checks-prove}

| Kontrola | Zaimplementowany dowód | Ograniczenie |
| --- | --- | --- |
| Parsowanie i składanie tras | Diagnostyka składniowa; duplikaty identyfikatorów/tras oraz nieprawidłowe trasy są odrzucane | Poprawny składniowo dokument nadal może zawierać błędne stwierdzenie |
| `linksGate` i `anchorsGate` | Wewnętrzne cele oraz fragmenty są rozwiązywane w ramach korpusu | Zewnętrzne adresy URL oraz zachowanie HTTP po wdrożeniu wymagają osobnych kontroli |
| `codeDefaultsGate` | Wybrane udokumentowane wartości domyślne są porównywane z obsługiwanymi deklaracjami TypeScript, w tym z jawnie wskazanymi plikami źródłowymi | Nie potrafi wywnioskować każdej wartości domyślnej czasu wykonania ani każdej gałęzi konfiguracji |
| `undocumentedExportsGate` | Zadeklarowane symbole oraz wybrane eksporty źródłowe są dopasowywane do dowodów w dokumentacji | Sama wzmianka o symbolu nie potwierdza pokrycia opisu jego zachowania |
| `codeExamplesGate` | Puste bloki kodu najwyższego poziomu są odrzucane | Nie kompiluje ani nie wykonuje przykładów |
| `mathKernelGate` | Spójność zależności i referencji matematycznych, wykrywanie cykli oraz diagnostyka nieaktualnych tłumaczeń | Nie jest asystentem dowodzenia ani weryfikatorem twierdzeń |
| Blok `typescript twoslash` | Analiza tego bloku przez usługę językową TypeScript z dołączonymi bibliotekami standardowymi | Nie wykonuje przykładu ani nie rozwiązuje zależności obszaru roboczego tej witryny |

`lumen check` uruchamia wbudowany zestaw bramek oraz skonfigurowane bramki niestandardowe; opcja `--gates` pozwala wybrać podzbiór. `lumen build` wykonuje kontrole parsowania i tras, skonfigurowane kontrole odnośników i kotwic oraz bramki niestandardowe — nie uruchamia jednak niejawnie całego zestawu `check`. Skonfiguruj uszkodzone odnośniki i kotwice jako `throw`, jeśli błędy te mają zatrzymywać publikację.

To repozytorium dodaje kontrole źródeł, importów, tras oraz przeglądarki, aby weryfikować własne założenia. Skrypty te stanowią element integracji tej witryny, a nie możliwości automatycznie dziedziczone przez każdy nowy projekt Lumen. Niepowodzenie powinno wskazywać konkretny dowód: błąd parsowania, nierozwiązaną kotwicę, nieprawidłowy import, niedostępny element sterujący lub nieprecyzyjny opis.

## Jedna publiczna projekcja, kilka wyników {#one-public-projection-several-outputs}

Domyślną grupą odbiorców są użytkownicy anonimowi. Funkcje `projectDocumentAst`, `projectCorpusDocument` oraz `projectCorpus` stosują reguły dostępu przed wyprowadzeniem publicznych wyników, odbudowując `headers` na podstawie widocznych nagłówków i ponownie wyznaczając wywnioskowane tytuły z pierwszego widocznego nagłówka (lub identyfikatora dokumentu), dzięki czemu sekcje z ograniczonym dostępem nigdy nie wyciekną do `<title>`, `og:title`, `llms.txt` ani `llms-full.txt`. Przekształcone przez projekcję drzewo dostarcza treść dla HTML, tekstu wyszukiwania, lustrzanych kopii Markdown oraz eksportów dla agentów (w tym części podzielonych według języka `llms-full/<locale>/NNNN.txt`, gdy skonfigurowano `llmsFull: { mode: 'split', maxBytes }`). Publiczna nawigacja oraz dane układu muszą korzystać z tego samego korpusu po projekcji.

Statyczny artefakt nie wykonuje weryfikacji tożsamości w czasie żądania. Każdy, kto otrzyma kompilację uprzywilejowaną, może odczytać jej pliki, w tym fragmenty indeksu wyszukiwania oraz eksporty Markdown. Utrzymuj publiczne i uprzywilejowane artefakty w oddzielnych granicach publikacji i kontroluj wszystkie formaty wyjściowe. Ukrycie elementu nawigacji nie jest polityką dostępu.

Pagefind tworzy lokalny indeks podczas budowania. Przeglądarka pobiera opublikowane moduły i fragmenty indeksu z hosta witryny; zwykłe zapytania nie wymagają usługi SaaS do wyszukiwania ani punktu końcowego Titan. Logi hostingu, niestandardowe wyspy, analityka oraz dodatkowi dostawcy wyszukiwania pozostają osobnymi decyzjami dotyczącymi prywatności. Pagefind indeksuje każdy dokument pod jego kanonicznymi ustawieniami regionalnymi (wracając do skonfigurowanej wartości domyślnej tylko w razie ich pominięcia), generuje indeksy tytułów dla poszczególnych języków (`lumen-titles.<tag>.<hash>.json`), a także — gdy obsługa japońskiego ICU wykryje jednoznaczne granice — generuje zweryfikowaną tabelę segmentacji dla języka japońskiego (`lumen-segments.ja.<hash>.json`), ładowaną na żądanie z weryfikacją skrótu. Zarówno klient Worker, jak i wbudowany klient wyszukiwania używają sumy SHA-256 pliku `pagefind-entry.json` jako znacznika pamięci podręcznej metadanych, dopuszczają 15 sekund bezczynności / 90 sekund łącznie na transfer pliku oraz wykonują jedną ponowną próbę z pominięciem pamięci podręcznej przy przejściowych błędach sieciowych lub kodach 408/429/5xx; wdrażaj cały katalog `pagefind/` razem i jawnie waliduj wygenerowane indeksy językowe.

W przypadku podręcznika udostępnianego pod ścieżką `/manual/` wskaż niestandardowemu komponentowi `LumenSearchDialog` ścieżkę `/manual/pagefind/pagefind.js`. Lumen 0.4.13 przechowuje trasy względem indeksu, pozostawiając Pagefind rozwiązanie prefiksu wdrożenia. Jego publiczne wpisy `buildSearchIndex` zawierają pełną ścieżkę witryny i respektują ustawienie `trailingSlash`. `LumenSearchDialog` akceptuje również funkcję `describeResult` (w parze z `resolveSearchSelection`), aby bez dodatkowych zapytań sieciowych walidować opublikowane kotwice rozdziałów względem manifestu oraz identyfikować `contentLocale` dostępnego rozdziału w razie braku tłumaczenia.

## Statyczny HTML i selektywna aktywacja Reacta {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` eksportuje `LumenShell`, prymitywy środowiska uruchomieniowego wysp (islands) oraz komponenty nawigacji i wyszukiwania. Wyspy współdzielą kontekst dostawcy Reacta powłoki. Ich wyzwalacz `load`, `idle`, `visible`, `interaction` lub niestandardowy `on<event>` kontroluje moment aktywacji (propsy przekraczają ścisłą granicę JSON z limitem `MAX_ISLAND_PROPS_BYTES` = `256 KiB` i `64` poziomami zagnieżdżenia). Środowisko uruchomieniowe zachowuje podgląd serwerowy do momentu zatwierdzenia jego zamiennika; źródłowy HTML pozostaje dostępny podczas ładowania odroczonego kodu. Podczas przekazania podglądu funkcja `replacePreview` sprawdza, czy docelowy element fokusu w zamienniku lub którykolwiek z jego przodków jest wyłączony, ukryty, nieaktywny (inert) lub ma atrybut `aria-hidden="true"`, utrzymując fokus na kontrolce podglądu, gdy zamiennik jest ukryty przed technologiami wspomagającymi.

Ten podręcznik udostępnia ogólnoserwisowego klienta dla swojego nagłówka, wyszukiwania i przykładów. W przypadku projektów korzystających z domyślnego układu i klienta Lumen ładuje klienta na stronach zawierających karty dokumentów, diagramy lub widżety. Podręcznik, którego jedyną kontrolką jest grupa `:::tabs`, otrzymuje nawigację klawiaturą, a zwykłe strony Markdown w tym samym buildzie nie wymagają skryptu klienckiego. Wszystkie panele pozostają czytelne przed aktywacją. Podczas hydracji kart panel zawierający już fokus klawiatury ma priorytet nad fragmentem URL i propaguje swoją wartość do pasujących grup `syncKey`, podczas gdy `LumenShell` wstrzymuje zwijanie statycznych paneli kart do czasu zakończenia dowolnego aktywnego naciśnięcia wskaźnika w obrębie dokumentu, dzięki czemu linki pod grupą kart nie przesuwają się pod kursorem w trakcie kliknięcia.

Wyspa nie stanowi piaskownicy bezpieczeństwa. Jej zaufany kod komponentu dysponuje zwykłymi uprawnieniami aplikacji klienckiej. Izolowany playground QuickJS to odrębny mechanizm wykonywania o innej granicy izolacji. Nie należy traktować opóźnionego ładowania wyspy jako mechanizmu kontroli dostępu.

Mermaid to również odrębne obciążenie po stronie przeglądarki: jego właściwy silnik przekształca kod źródłowy diagramu w SVG po aktywacji. Bez JavaScriptu czytelnicy zachowują zapasową postać źródłową. Podświetlanie składni, jawnie żądana analiza Twoslash oraz skład matematyczny KaTeX HTML mogą odbywać się podczas budowania. Operacje te wiążą się z różnymi kosztami i nie należy ich łączyć w jedno twierdzenie, że każda funkcja jest statyczna.

### Renderowanie dużego korpusu {#rendering-a-large-corpus}

Od wersji Lumen 0.4.13 renderer przetwarza domyślnie cztery dokumenty jednocześnie. Ustaw `renderConcurrency` w `lumen.config.ts`, aby wybrać inną dodatnią liczbę całkowitą. 30-sekundowy limit czasu strony rozpoczyna się w momencie startu jej renderowania. Jeśli któraś strona zakończy się błędem, Lumen anuluje aktywne renderowania i zachowuje poprzednią opublikowaną generację. Trasy oraz wpisy manifestu zachowują kolejność korpusu, nawet jeśli późniejsza strona zakończy się szybciej. Renderer oddaje sterowanie między stronami, aby wstrzymane podglądy Reacta mogły dokończyć ładowanie podczas równoległego budowania. W przypadku buildów statycznych używających pojedynczej niemutowalnej tożsamości Prism opcje `externalSsrStyles: true`, `cacheSsrThemes: true` (wspierane przez `createPrismSsrThemeScope()` z `@omnitron-dev/prism/core`), `singleClientStylesheet: true` oraz `compactCodeLines: true` deduplikują wspólny kod CSS i wrappery wierszy między stronami. Gdy aktywna jest opcja `externalSsrStyles: true`, build kliencki utrzymuje kod rozruchowy przekazania stylów SSR i jego statyczne importy razem w początkowym fragmencie (`$initial`), dzięki czemu style wyrenderowane po stronie serwera są przejmowane przed inicjalizacją współdzielonych pamięci podręcznych klienta, podczas gdy leniwe interaktywne przykłady nadal dzielą się na żądanie. Dowody opublikowanej generacji w `.lumen-generation.json` sortują ścieżki zasobów deterministycznie niezależnie od kolejności kończenia równoległych renderowań. Konsumenci programistyczni opakowują ładowanie korpusu, weryfikację i renderowanie w `withLumenProject(root, async ({ config, build }) => { ... })`.
[Renderer statyczny](https://github.com/omnitron-dev/omni/blob/v0.4.51/packages/lumen/src/ssg/ssg-engine.ts)

## Formaty i punkty wejścia środowiska uruchomieniowego {#formats-and-runtime-entry-points}

| Potrzeba | Publiczny punkt wejścia lub polecenie | Granica integracji |
| --- | --- | --- |
| Parsowanie lub transformacja dokumentu | `@omnitron-dev/lumen-ast` | Typowane drzewo i transformacje wyjściowe |
| Podświetlanie lub diagramy w przeglądarce | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Ładowanie konkretnej funkcji przeglądarkowej; unikanie szerokiego importu serwerowego |
| Projekt statyczny | `@omnitron-dev/lumen`, `lumen check/build/serve` | Konfiguracja budowania, korpus, układ i wdrażanie |
| Współdzielony interfejs UI i wyspy | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Jawna rejestracja komponentów i zachowania klienta |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Worker Typst offline wyłącznie dla Node; wybrane sekcje dokumentu i czcionki |
| Lokalny dostęp agenta | `lumen mcp --stdio` | Anonimowa projekcja lokalnego korpusu; kontrakt MCP wyłącznie dla Node |
| Uwierzytelnione dokumenty na żywo | `@omnitron-dev/titan-lumen` | Aplikacja hostująca, dopuszczona tożsamość Netron, trwałość danych i polityki |

Eksport do PDF wykorzystuje prawdziwy kompilator Typst z wbudowanymi czcionkami i źródłem w pamięci. Nie korzysta z rejestru pakietów ani wyszukiwania czcionek systemu gospodarza. Nieobsługiwane zapisy matematyczne lub brakujące glify powodują błąd; diagramy zachowują w tym formacie wyjściowym postać źródłową. Jest to eksport dokumentu, a nie zrzut ekranu układu Reacta z witryny.

Titan-Lumen udostępnia `LumenService`, fabrykę swojego modułu, filtrowanie dostępu, edycję na żywo świadomą rewizji oraz `LumenMcpAdapter` (zobacz [przewodnik po module Titan-Lumen](../titan/modules/lumen.mdx)). Role pochodzą z dopuszczonego wywołania Netron. Adapter HTTP MCP deleguje obsługę przez istniejący handler Netron hosta; nie tworzy osobnego stosu uwierzytelniania ani nasłuchiwania. Wyszukiwanie po plikach lokalnych jest oddzielne od statycznego wyszukiwania Pagefind. Opcjonalna skonfigurowana baza wiedzy wprowadza dodatkową zależność pobierania danych. Bieżące wyszukiwanie serwerowe przyjmuje opcję `locale`, ale nie stosuje jej do żadnego ze źródeł; nie należy używać tej opcji jako wymuszonego filtra języka. Naprawienie tego wymaga wspólnego kontraktu filtrowania stosowanego przed nałożeniem limitów wyników, obejmującego także pobieranie z bazy wiedzy.

## Odtwarzanie przykładu krok po kroku {#reproduce-the-walkthrough}

W repozytorium tej witryny zadanie Xec w pliku `.xec/tasks/lumen-example.js` buduje tymczasowy korpus złożony z dwóch dokumentów przy użyciu publicznych eksportów pakietów. Uruchamia ono prawdziwy parser, graf, bramki linków i kotwic, projekcję dla odbiorców, serializatory oraz builder Pagefind, a następnie zapisuje ich wyniki w pliku `src/data/lumen-pipeline.json`.

Z poziomu katalogu głównego repozytorium witryny po zamrożonej instalacji zależności:

```bash
pnpm exec xec run check-lumen-example
```

Sprawdzenie porównuje zapisany wynik z zainstalowanym SDK, w tym celowo uszkodzony link oraz pominięcie przykładowej notatki zespołowej w publicznych danych wyjściowych. Standardowe polecenie `pnpm build` zawiera to sprawdzenie. Użyj `pnpm exec xec run update-lumen-example`, aby wygenerować dane testowe (fixture) do przeglądu. Jest to demonstracyjne sprawdzenie w ramach witryny, a nie dodatkowe wbudowane polecenie Lumen. Kompletna witryna statyczna nadal wymaga własnego budowania i weryfikacji w przeglądarce.

## Przegląd implementacji {#review-the-implementation}

Główne granice kodu źródłowego to `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` oraz `packages/titan-lumen/src`. Manifesty pakietów określają, które punkty wejścia są publiczne. Zapoznaj się z implementacją i testami dla zachowań, na których polegasz; same wyeksportowane nazwy typów i historyczne raporty z audytów nie gwarantują takiego zachowania.

## Zobacz także {#see-also}

- [Przypadki użycia i odpowiedzialności wdrożeniowe](./use-cases.md)
- [Porównanie inżynierskie](./comparison.md)
- [Działająca prezentacja](./showcase.md)
- [Polecenia tworzenia treści i eksportu](./authoring.md)
- [Implementacja tej witryny](./this-site.md)
