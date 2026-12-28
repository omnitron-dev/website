---
id: "pl/lumen/architecture"
slug: "/pl/docs/lumen/architecture"
title: "Architektura Lumen"
description: "Prześledź drogę dokumentu przez parsowanie, projekcję dostępu, renderowanie statyczne, lokalne wyszukiwanie oraz aktywację w przeglądarce."
locale: "pl"
canonicalId: "lumen/architecture"
canonicalSha256: "07df836c21569793"
---

# Architektura Lumen {#lumen-architecture}

Lumen rozdziela znaczenie dokumentu, publikację oraz zachowanie w przeglądarce. Kompilator tworzy typowane drzewo; korpus przypisuje tożsamość dokumentu i rozwiązuje odniesienia; wydawca generuje artefakty dla wybranej grupy odbiorców. Zaufane komponenty React następnie nadają wybranym obszarom interaktywność. Ten podział pozwala temu samemu dokumentowi zasilać stronę internetową, klienta Markdown, indeks wyszukiwania lub plik PDF bez traktowania źródła jako modułu aplikacji.

## Poznaj potok przetwarzania {#explore-the-pipeline}

Wybierz etap w tym działającym przykładzie Prism. Panele parsowania, rozwiązywania odnośników, weryfikacji, projekcji i publikacji prezentują wyniki przechwycone z zainstalowanych interfejsów API Lumen dla niewielkiego fikcyjnego korpusu. Etap **Activate** zawiera rzeczywistą aktualizację stanu React. Samo wybranie etapu nie przebudowuje witryny ani nie uruchamia usługi.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="pl" />

Etap **Verify** porównuje zaakceptowany odnośnik z brakującym celem; **Project** pokazuje, dlaczego usunięcie treści z ograniczonym dostępem przed publikacją różni się od ukrywania jej w przeglądarce. **Render** pozwala podejrzeć kod HTML, Markdown, rekordy wyszukiwania oraz indeks agenta. Panel źródłowy udostępnia użyty tutaj przykładowy komponent.

## Śledzenie dokumentu {#follow-a-document}

| Etap | Wejście | Wyjście | Działa w |
| --- | --- | --- | --- |
| Parse | Markdown/PDX i frontmatter | `LumenDocumentAst`, pozycje i diagnostyka | Proces budowania; interfejsy API parsowania można też używać niezależnie |
| Assemble | Sparsowane dokumenty i konfiguracja tras | `CorpusGraph` z identyfikatorami, trasami, kotwicami i zadeklarowanymi relacjami | Proces budowania |
| Verify | Graf, drzewa dokumentów i wybrane bramki | Nazwane wyniki z błędami lub ostrzeżeniami | CLI lub własna integracja |
| Project | Korpus oraz role odbiorców | Dozwolone dokumenty i sekcje z pochodnymi metadanymi | Przed publicznym renderowaniem, indeksowaniem i eksportami |
| Publish | Dokumenty po projekcji, zaufany układ i rejestr wysp | HTML, spakowane zasoby, pliki Pagefind, lustrzane wersje Markdown i eksporty dla agentów | Proces budowania |
| Activate | Opublikowany HTML, deskryptory wysp i rejestr klienta | Interaktywne komponenty w ramach `LumenShell` | Przeglądarka czytelnika |

Etapy opisują podział odpowiedzialności, a nie obietnicę, że każde polecenie uruchamia każdą bramkę. [Tabela weryfikacji](#what-checks-prove) wyjaśnia to rozróżnienie. Aktywacja w przeglądarce ani nie parsuje ponownie całego korpusu źródłowego, ani nie uruchamia usługi Titan.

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

Widżet wskazuje nazwę komponentu w zaufanym rejestrze witryny i przekazuje serializowalne dane. Proces budowania potrzebuje tego komponentu do wygenerowania użytecznego podglądu początkowego; przeglądarka potrzebuje odpowiedniej rejestracji, aby podpiąć zachowanie. Brakująca rejestracja jest błędem integracji, a nie nowym komponentem wywnioskowanym z nazwy.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` jest opakowaniem tej witryny wokół `ComponentExample` z pakietu Prism; nie jest to wbudowany znacznik Lumen dostępny w każdym projekcie. Jego kod źródłowy i podgląd pochodzą z tego samego modułu przykładu. Szczegóły rejestracji i wyświetlania kodu źródłowego znajdziesz w sekcji [tworzenie treści](./authoring.md).

## Graf łączy dokumenty {#the-graph-connects-documents}

`CorpusGraph` przechowuje identyfikatory dokumentów, ścieżki źródłowe, trasy wyjściowe, kotwice nagłówków, obiekty matematyczne oraz relacje. Odnośniki mogą być rozwiązywane przez graf zamiast opierać się wyłącznie na nazwach plików. Jawne krawędzie zależności biorą udział w ustalaniu kolejności zależności; zwykłe odnośniki nawigacyjne mogą tworzyć cykle.

`lumen types --outDir generated` publikuje unie publicznych identyfikatorów dokumentów, tras oraz identyfikatorów obiektów matematycznych. Aplikacje mogą wykorzystywać te deklaracje tam, gdzie potrzebują sprawdzania identyfikatorów na etapie kompilacji. Nie typuje to automatycznie każdego odnośnika Markdown ani każdego dowolnego ciągu znaków w kodzie aplikacji.

## Co potwierdzają sprawdzenia {#what-checks-prove}

| Sprawdzenie | Zaimplementowany dowód | Ograniczenie |
| --- | --- | --- |
| Parsowanie i składanie tras | Diagnostyka składniowa; zduplikowane ID/trasy oraz nieprawidłowe trasy są odrzucane | Poprawny dokument nadal może zawierać błędne twierdzenie |
| `linksGate` oraz `anchorsGate` | Wewnętrzne cele i fragmenty rozwiązują się w korpusie | Zewnętrzne adresy URL i zachowanie HTTP po wdrożeniu wymagają osobnych sprawdzeń |
| `codeDefaultsGate` | Wybrane udokumentowane wartości domyślne są porównywane z obsługiwanymi deklaracjami TypeScript, w tym z jawnie wskazanymi plikami źródłowymi | Nie potrafi wywnioskować każdej wartości domyślnej w czasie wykonania ani każdej gałęzi konfiguracji |
| `undocumentedExportsGate` | Zadeklarowane symbole i wybrane eksporty źródłowe są dopasowywane do dowodów w dokumentacji | Sama wzmianka o symbolu nie potwierdza pokrycia zachowania |
| `codeExamplesGate` | Puste bloki kodu najwyższego poziomu są odrzucane | Nie kompiluje ani nie wykonuje przykładów |
| `mathKernelGate` | Spójność zależności i odniesień matematycznych, wykrywanie cykli oraz diagnostyka nieaktualnych tłumaczeń | Nie jest to asystent dowodzenia ani weryfikator twierdzeń |
| Blok `typescript twoslash` | Analiza tego bloku przez usługę językową TypeScript wraz ze spakowanymi bibliotekami standardowymi | Nie wykonuje przykładu ani nie rozwiązuje zależności przestrzeni roboczej tej witryny |

`lumen check` uruchamia wbudowany zestaw bramek oraz skonfigurowane bramki niestandardowe; `--gates` wybiera podzbiór. `lumen build` wykonuje sprawdzenia parsowania/tras, skonfigurowane sprawdzenia odnośników/kotwic oraz bramki niestandardowe. Nie uruchamia niejawnie całego zestawu `check`. Skonfiguruj uszkodzone odnośniki i kotwice jako `throw`, gdy publikacja ma zostać zatrzymana przy takich błędach.

To repozytorium dodaje sprawdzenia źródeł, importów, tras oraz przeglądarki, aby zweryfikować własne obietnice. Te skrypty są częścią integracji witryny, a nie możliwościami dziedziczonymi automatycznie przez nowy projekt Lumen. Niepowodzenie powinno wskazywać konkretny dowód: błąd parsowania, nierozwiązaną kotwicę, nieprawidłowy import, niedostępną kontrolkę lub nieścisłą treść.

## Jedna publiczna projekcja, wiele formatów wyjściowych {#one-public-projection-several-outputs}

Domyślnym odbiorcą jest użytkownik anonimowy. `projectDocumentAst`, `projectCorpusDocument` i `projectCorpus` stosują reguły dostępu przed wyprowadzeniem publicznych danych wyjściowych. Drzewo po projekcji dostarcza treść dla kodu HTML, tekstu wyszukiwania, lustrzanych wersji Markdown i eksportów dla agentów. Publiczna nawigacja i dane układu muszą korzystać z tego samego korpusu po projekcji.

Statyczny artefakt nie wykonuje weryfikacji tożsamości w czasie żądania. Każdy, kto otrzyma kompilację uprzywilejowaną, może odczytać jej pliki, w tym fragmenty indeksu wyszukiwania i eksporty Markdown. Utrzymuj artefakty publiczne i uprzywilejowane w oddzielnych granicach publikacji i kontroluj wszystkie formaty wyjściowe. Ukrycie elementu nawigacji nie jest polityką dostępu.

Pagefind tworzy lokalny indeks podczas budowania. Przeglądarka pobiera opublikowane moduły i fragmenty indeksu z hosta witryny; zwykłe zapytania nie wymagają zewnętrznej usługi SaaS wyszukiwania ani punktu końcowego Titan. Logi hostingu, niestandardowe wyspy, analityka oraz dodatkowi dostawcy wyszukiwania pozostają odrębnymi decyzjami dotyczącymi prywatności. Pagefind indeksuje każdy dokument w jego kanonicznej lokalizacji (wracając do skonfigurowanej wartości domyślnej tylko wtedy, gdy została pominięta), generuje indeksy tytułów dla poszczególnych lokalizacji (`lumen-titles.<tag>.<hash>.json`), a gdy obsługa japońskiego ICU wykryje jednoznaczne granice — generuje zweryfikowaną tablicę segmentacji języka japońskiego (`lumen-segments.ja.<hash>.json`) ładowaną na żądanie z weryfikacją skrótu. Zarówno klient wyszukiwania w Workerze, jak i klient osadzony używają skrótu SHA-256 pliku `pagefind-entry.json` jako znacznika pamięci podręcznej metadanych, dopuszczają 15 sekund bezczynności / 90 sekund łącznie na transfer pliku oraz wykonują jedną ponowną próbę z pominięciem pamięci podręcznej przy przejściowych błędach sieciowych/408/429/5xx; wdrażaj cały katalog `pagefind/` razem i jawnie waliduj wygenerowane indeksy językowe.

W przypadku podręcznika hostowanego pod adresem `/manual/`, wskaż niestandardowemu `LumenSearchDialog` ścieżkę `/manual/pagefind/pagefind.js`. Lumen 0.4.13 przechowuje trasy względem indeksu i pozostawia Pagefind rozwiązanie prefiksu wdrożenia. Publiczne wpisy `buildSearchIndex` zawierają pełną ścieżkę witryny i respektują `trailingSlash`.

## Statyczny HTML i selektywna aktywacja React {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` eksportuje `LumenShell`, prymitywy środowiska uruchomieniowego wysp oraz komponenty nawigacji i wyszukiwania. Wyspy współdzielą kontekst dostawcy React powłoki. Ich wyzwalacz `load`, `idle`, `visible`, `interaction` lub niestandardowy `on<event>` steruje momentem aktywacji (właściwości przechodzą przez ścisłą granicę JSON ograniczoną do `MAX_ISLAND_PROPS_BYTES` = `256 KiB` i `64` poziomów zagnieżdżenia). Środowisko uruchomieniowe zachowuje podgląd wygenerowany przez serwer do momentu zatwierdzenia jego zamiennika; źródłowy HTML pozostaje dostępny podczas ładowania odroczonego kodu.

Ten podręcznik dostarcza klienta dla całej witryny na potrzeby nagłówka, wyszukiwania i przykładów. W projektach korzystających z domyślnego układu i klienta Lumen ładuje klienta na stronach zawierających karty dokumentu, diagramy lub widżety. Podręcznik, którego jedyną kontrolką jest grupa `:::tabs`, otrzymuje obsługę nawigacji klawiaturą, a zwykłe strony Markdown w tej samej kompilacji nie potrzebują żadnego skryptu po stronie klienta. Wszystkie panele pozostają czytelne przed aktywacją. Podczas hydracji kart panel, który ma już fokus klawiatury, ma pierwszeństwo przed fragmentem adresu URL i propaguje swoją wartość do pasujących grup `syncKey`, natomiast `LumenShell` odracza zwinięcie statycznych paneli kart do zakończenia dowolnego aktywnego naciśnięcia wskaźnika w obrębie dokumentu, aby odnośniki poniżej grupy kart nie przesunęły się pod kliknięciem.

Wyspa nie jest piaskownicą bezpieczeństwa. Jej zaufany kod komponentu ma zwykłe uprawnienia aplikacji klienckiej. Odizolowany plac zabaw QuickJS jest odrębnym mechanizmem wykonywania o innej granicy izolacji. Nie używaj opóźnionego ładowania wyspy jako mechanizmu ograniczania dostępu.

Mermaid jest również osobnym obciążeniem w przeglądarce: jego właściwy silnik konwertuje źródło diagramu na SVG po aktywacji. Bez obsługi JavaScript czytelnicy zachowują rezerwowy widok źródła. Podświetlanie składni, jawnie żądana analiza Twoslash oraz skład matematyczny KaTeX do HTML mogą odbywać się podczas budowania. Operacje te wiążą się z różnym kosztem i nie należy ich łączyć w ogólne twierdzenie, że każda funkcja jest statyczna.

### Renderowanie dużego korpusu {#rendering-a-large-corpus}

Od wersji Lumen 0.4.13 renderer przetwarza domyślnie cztery dokumenty naraz. Ustaw
`renderConcurrency` w `lumen.config.ts`, aby wybrać inną dodatnią liczbę
całkowitą. 30-sekundowy limit czasu dla strony zaczyna biec w momencie rozpoczęcia
jej renderowania. Jeśli renderowanie strony się nie powiedzie, Lumen anuluje aktywne
procesy renderowania i zachowuje poprzednią opublikowaną generację. Trasy i wpisy
manifestu zachowują kolejność korpusu nawet wtedy, gdy późniejsza strona zakończy się
wcześniej. Renderer oddaje sterowanie między stronami, aby wstrzymane podglądy React
mogły zakończyć ładowanie podczas równoległego budowania. W przypadku kompilacji
statycznych korzystających z pojedynczej niezmiennej tożsamości Prism opcje
`externalSsrStyles: true`, `cacheSsrThemes: true` (wspierane przez
`createPrismSsrThemeScope()` z `@omnitron-dev/prism/core`),
`singleClientStylesheet: true` oraz `compactCodeLines: true` deduplikują wspólny
kod CSS i opakowania wierszy pomiędzy stronami. Konsumenci programistyczni opakowują
ładowanie korpusu, sprawdzenia i renderowanie w `withLumenProject(root, async ({ config, build }) => { ... })`.
[Renderer statyczny](https://github.com/omnitron-dev/omni/blob/v0.4.42/packages/lumen/src/ssg/ssg-engine.ts)

## Formaty i punkty wejścia środowiska uruchomieniowego {#formats-and-runtime-entry-points}

| Potrzeba | Publiczny punkt wejścia lub polecenie | Granica integracji |
| --- | --- | --- |
| Parsowanie lub transformacja dokumentu | `@omnitron-dev/lumen-ast` | Typowane drzewo i transformacje wyjściowe |
| Podświetlanie składni lub diagramy w przeglądarce | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Załaduj konkretną funkcję przeglądarkową; unikaj szerokiego importu zorientowanego na serwer |
| Projekt statyczny | `@omnitron-dev/lumen`, `lumen check/build/serve` | Konfiguracja budowania, korpus, układ i wdrożenie |
| Współdzielone UI i wyspy | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Jawnie rejestruj komponenty i zachowanie po stronie klienta |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Worker Typst offline działający wyłącznie w Node; wybrane sekcje wydruku i czcionki |
| Lokalny dostęp agentów | `lumen mcp --stdio` | Anonimowa projekcja lokalnego korpusu; kontrakt MCP wyłącznie dla Node |
| Uwierzytelnione dokumenty na żywo | `@omnitron-dev/titan-lumen` | Aplikacja hostująca, dopuszczona tożsamość Netron, trwałość danych i polityki |

Eksport do PDF wykorzystuje prawdziwy kompilator Typst z wbudowanymi czcionkami i źródłem w pamięci. Nie korzysta z rejestru pakietów ani z wyszukiwania czcionek hosta. Nieobsługiwane wyrażenia matematyczne lub brakujące glify powodują błąd; diagramy zachowują w tym formacie wyjściowym postać źródłową. Jest to eksport dokumentu, a nie zrzut ekranu układu Reacta z witryny.

Titan-Lumen udostępnia `LumenService`, fabrykę swojego modułu, filtrowanie dostępu, edycję na żywo świadomą rewizji oraz `LumenMcpAdapter` (zobacz [przewodnik po module Titan-Lumen](../titan/modules/lumen.mdx)). Role pochodzą z dopuszczonego wywołania Netron. Adapter HTTP MCP deleguje żądania przez istniejący handler Netron aplikacji hostującej; nie tworzy osobnego stosu uwierzytelniania ani nasłuchiwacza. Lokalne wyszukiwanie plików różni się od statycznego wyszukiwania Pagefind. Opcjonalnie skonfigurowana baza wiedzy dodaje kolejną zależność pobierania danych. Obecne wyszukiwanie po stronie serwera przyjmuje opcję `locale`, ale nie stosuje jej do żadnego z tych źródeł; nie należy używać tej opcji jako wymuszanego filtra języka. Naprawienie tego wymaga wspólnego kontraktu filtrowania stosowanego przed limitami wyników, obejmującego również pobieranie danych z bazy wiedzy.

## Odtworzenie przykładu krok po kroku {#reproduce-the-walkthrough}

W repozytorium tej witryny zadanie Xec w pliku `.xec/tasks/lumen-example.js` buduje tymczasowy korpus złożony z dwóch dokumentów, korzystając z publicznych eksportów pakietów. Uruchamia rzeczywisty parser, graf, bramki weryfikacji linków i kotwic, projekcję odbiorców, serializatory oraz konstruktor Pagefind, a następnie zapisuje wyniki w pliku `src/data/lumen-pipeline.json`.

Z katalogu głównego repozytorium witryny, po zainstalowaniu zamrożonych zależności:

```bash
pnpm exec xec run check-lumen-example
```

Weryfikacja porównuje zapisany wynik z zainstalowanym SDK, uwzględniając celowo uszkodzony link oraz pominięcie przykładowej notatki zespołowej w publicznych danych wyjściowych. Standardowe polecenie `pnpm build` zawiera tę weryfikację. Użyj `pnpm exec xec run update-lumen-example`, aby wygenerować dane testowe ponownie do przeglądu. Jest to kontrola demonstracyjna witryny, a nie dodatkowe wbudowane polecenie Lumen. Kompletna witryna statyczna nadal wymaga własnego budowania oraz weryfikacji w przeglądarce.

## Przegląd implementacji {#review-the-implementation}

Główne granice kodu źródłowego to `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` oraz `packages/titan-lumen/src`. Manifesty pakietów określają, które punkty wejścia są publiczne. Aby potwierdzić zachowanie, na którym polegasz, sprawdź implementację i testy; same nazwy eksportowanych typów ani historyczne raporty z audytów nie przesądzają o tym zachowaniu.

## Zobacz także {#see-also}

- [Przypadki użycia i odpowiedzialności wdrożeniowe](./use-cases.md)
- [Porównanie inżynierskie](./comparison.md)
- [Działająca prezentacja](./showcase.md)
- [Polecenia tworzenia treści i eksportu](./authoring.md)
- [Implementacja tej witryny](./this-site.md)
