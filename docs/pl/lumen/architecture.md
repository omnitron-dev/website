---
id: "pl/lumen/architecture"
slug: "/pl/docs/lumen/architecture"
title: "Architektura Lumen"
description: "Prześledź drogę dokumentu przez parsowanie, projekcję dostępu, renderowanie statyczne, wyszukiwanie lokalne oraz aktywację w przeglądarce."
locale: "pl"
canonicalId: "lumen/architecture"
canonicalSha256: "9532576dbf4c1d31"
---

# Architektura Lumen {#lumen-architecture}

Lumen oddziela znaczenie dokumentu, publikację oraz zachowanie w przeglądarce. Kompilator tworzy typowane drzewo; korpus nadaje dokumentowi tożsamość i rozwiązuje odwołania; wydawca emituje artefakty dla wybranej grupy odbiorców. Zaufane komponenty React następnie nadają interaktywność wybranym obszarom. Takie rozdzielenie pozwala temu samemu dokumentowi zasilać stronę internetową, klienta Markdown, indeks wyszukiwania lub plik PDF bez traktowania źródła jako modułu aplikacji.

## Poznaj potok przetwarzania {#explore-the-pipeline}

Wybierz etap w tym działającym przykładzie Prism. Panele parsowania, rozwiązywania linków, weryfikacji, projekcji i publikacji pokazują wyniki przechwycone z zainstalowanych interfejsów API Lumen dla niewielkiego fikcyjnego korpusu. Etap **Activate** zawiera rzeczywistą aktualizację stanu w Reactcie. Sam wybór etapu nie przebudowuje witryny ani nie uruchamia usługi.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="pl" />

Etap **Verify** porównuje zaakceptowany link z brakującym celem; **Project** pokazuje, dlaczego usunięcie zastrzeżonej treści przed publikacją różni się od ukrycia jej w przeglądarce. **Render** pozwala podejrzeć kod HTML, Markdown, rekordy wyszukiwania oraz indeks dla agentów. Panel kodu źródłowego udostępnia użyty tutaj przykładowy komponent.

## Prześledź dokument {#follow-a-document}

| Etap | Wejście | Wyjście | Środowisko wykonania |
| --- | --- | --- | --- |
| Parsowanie | Markdown/PDX i frontmatter | `LumenDocumentAst`, pozycje i diagnostyka | Proces budowania; interfejsy API parsowania są też dostępne niezależnie |
| Składanie | Sparsowane dokumenty i konfiguracja tras | `CorpusGraph` z identyfikatorami, trasami, kotwicami i zadeklarowanymi relacjami | Proces budowania |
| Weryfikacja | Graf, drzewa dokumentów i wybrane bramki | Nazwane wyniki z błędami lub ostrzeżeniami | CLI lub własna integracja |
| Projekcja | Korpus wraz z rolami odbiorców | Dozwolone dokumenty i sekcje z wyprowadzonymi metadanymi | Przed publicznym renderowaniem, indeksowaniem i eksportami |
| Publikacja | Dokumenty po projekcji, zaufany układ i rejestr wysp | HTML, spakowane zasoby, pliki Pagefind, lustra Markdown i eksporty dla agentów | Proces budowania |
| Aktywacja | Opublikowany HTML, deskryptory wysp i rejestr klienta | Interaktywne komponenty w ramach `LumenShell` | Przeglądarka czytelnika |

Etapy opisują zakres odpowiedzialności, a nie obietnicę, że każde polecenie uruchamia każdą bramkę. [Tabela weryfikacji](#what-checks-prove) wyjaśnia to rozróżnienie. Aktywacja w przeglądarce nie parsuje ponownie całego korpusu źródłowego ani nie uruchamia usługi Titan.

## Dokument to dane; komponent to zaufany kod {#a-document-is-data-a-component-is-trusted-code}

Publiczny punkt wejścia `@omnitron-dev/lumen-ast` eksportuje `parseDocument`, `parseDocumentSync`, typowane węzły i transformacje. Parser akceptuje Markdown, obsługiwane dyrektywy oraz literałowe widżety PDX. Nie wykonuje importów MDX, dowolnych wyrażeń JavaScript ani wyrażeń obsługi zdarzeń pochodzących z tekstu dokumentu.

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

Widżet wskazuje nazwę komponentu w zaufanym rejestrze witryny i przekazuje serializowalne dane. Proces budowania potrzebuje tego komponentu, aby wygenerować użyteczny podgląd początkowy; przeglądarka potrzebuje odpowiadającej mu rejestracji, aby podpiąć zachowanie. Brakująca rejestracja jest błędem integracji, a nie nowym komponentem wywnioskowanym na podstawie jego nazwy.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` jest używanym w tej witrynie opakowaniem komponentu `ComponentExample` z pakietu Prism; nie jest to wbudowany znacznik Lumen dostępny w każdym projekcie. Jego kod źródłowy i podgląd pochodzą z tego samego modułu przykładu. Zobacz [tworzenie treści](./authoring.md), aby poznać szczegóły dotyczące rejestracji i wyświetlania kodu źródłowego.

## Graf łączy dokumenty {#the-graph-connects-documents}

`CorpusGraph` przechowuje identyfikatory dokumentów, ścieżki źródłowe, trasy wyjściowe, kotwice nagłówków, obiekty matematyczne oraz relacje. Linki mogą być rozwiązywane przez graf zamiast opierać się wyłącznie na nazwach plików. Jawne krawędzie zależności biorą udział w ustalaniu kolejności zależności; zwykłe linki nawigacyjne mogą tworzyć cykle.

`lumen types --outDir generated` publikuje unie publicznych identyfikatorów dokumentów, tras oraz identyfikatorów obiektów matematycznych. Aplikacje mogą korzystać z tych deklaracji tam, gdzie potrzebują sprawdzania identyfikatorów na etapie kompilacji. Nie powoduje to automatycznego typowania każdego linku Markdown ani każdego dowolnego ciągu znaków w kodzie aplikacji.

## Czego dowodzą sprawdzenia {#what-checks-prove}

| Sprawdzenie | Zaimplementowany dowód | Ograniczenie |
| --- | --- | --- |
| Parsowanie i składanie tras | Diagnostyka składni; zduplikowane identyfikatory/trasy oraz nieprawidłowe trasy są odrzucane | Poprawny składniowo dokument nadal może zawierać błędne twierdzenie |
| `linksGate` i `anchorsGate` | Wewnętrzne cele i fragmenty rozwiązują się w korpusie | Zewnętrzne adresy URL i zachowanie wdrożonego HTTP wymagają osobnych sprawdzeń |
| `codeDefaultsGate` | Wybrane udokumentowane wartości domyślne są porównywane z obsługiwanymi deklaracjami TypeScript, w tym jawnie wskazanymi plikami źródłowymi | Nie potrafi wywnioskować każdej wartości domyślnej w czasie wykonania ani każdej gałęzi konfiguracji |
| `undocumentedExportsGate` | Zadeklarowane symbole i wybrane eksporty źródłowe są dopasowywane do dowodów w dokumentacji | Sama wzmianka o symbolu nie potwierdza pokrycia jego zachowania |
| `codeExamplesGate` | Puste bloki kodu najwyższego poziomu są odrzucane | Nie kompiluje ani nie wykonuje przykładów |
| `mathKernelGate` | Spójność zależności/odwołań matematycznych, wykrywanie cykli i diagnostyka nieaktualnych tłumaczeń | Nie jest asystentem dowodzenia ani weryfikatorem twierdzeń |
| Blok `typescript twoslash` | Analiza tego bloku przez usługę językową TypeScript z dołączonymi bibliotekami standardowymi | Nie wykonuje przykładu ani nie rozwiązuje zależności obszaru roboczego tej witryny |

`lumen check` uruchamia wbudowany zestaw bramek oraz skonfigurowane bramki niestandardowe; `--gates` wybiera podzbiór. `lumen build` wykonuje sprawdzenia parsowania/tras, skonfigurowane sprawdzenia linków/kotwic oraz bramki niestandardowe. Nie uruchamia domyślnie całego zestawu `check`. Skonfiguruj uszkodzone linki i kotwice jako `throw`, gdy publikacja musi zostać zatrzymana przy takich błędach.

To repozytorium dodaje sprawdzenia źródeł, importów, tras oraz przeglądarki, aby zweryfikować własne obietnice. Te skrypty są częścią integracji witryny, a nie możliwościami automatycznie dziedziczonymi przez nowy projekt Lumen. Niepowodzenie powinno wskazywać konkretny dowód: błąd parsowania, nierozwiązaną kotwicę, nieprawidłowy import, niedostępny element sterujący lub nieścisły opis.

## Jedna publiczna projekcja, wiele wyjść {#one-public-projection-several-outputs}

Domyślną grupą odbiorców są użytkownicy anonimowi. `projectDocumentAst`, `projectCorpusDocument` oraz `projectCorpus` stosują reguły dostępu przed wyprowadzeniem publicznych danych wyjściowych. Drzewo po projekcji dostarcza treść dla kodu HTML, tekstu wyszukiwania, luster Markdown oraz eksportów dla agentów. Publiczna nawigacja i dane układu muszą korzystać z tego samego korpusu po projekcji.

Statyczny artefakt nie wykonuje sprawdzania tożsamości w czasie obsługi żądania. Każdy, kto otrzyma kompilację uprzywilejowaną, może odczytać jej pliki, w tym fragmenty indeksu wyszukiwania i eksporty Markdown. Przechowuj artefakty publiczne i uprzywilejowane w oddzielnych granicach publikacji i weryfikuj wszystkie formaty wyjściowe. Ukrycie elementu nawigacji nie jest polityką dostępu.

Pagefind tworzy lokalny indeks podczas budowania. Przeglądarka pobiera opublikowane moduły i fragmenty indeksu z hosta witryny; zwykłe zapytania nie wymagają usługi SaaS do wyszukiwania ani punktu końcowego Titan. Logi hostingu, niestandardowe wyspy, analityka oraz dodatkowi dostawcy wyszukiwania pozostają osobnymi decyzjami dotyczącymi prywatności. Pagefind indeksuje każdy dokument pod jego kanonicznym kodem lokalizacji (sięgając po skonfigurowaną wartość domyślną tylko w razie jego pominięcia), emituje indeksy tytułów dla poszczególnych lokalizacji (`lumen-titles.<tag>.<hash>.json`) oraz — gdy japońska obsługa ICU wykryje jednoznaczne granice — emituje zweryfikowaną japońską tablicę segmentacji (`lumen-segments.ja.<hash>.json`) ładowaną na żądanie z weryfikacją skrótu. Zarówno klient wyszukiwania oparty na Workerze, jak i klient osadzony (inline) używają skrótu SHA-256 pliku `pagefind-entry.json` jako znacznika pamięci podręcznej metadanych, dopuszczają 15 sekund bezczynności / 90 sekund łącznie na transfer pliku oraz wykonują jedną ponowną próbę z pominięciem pamięci podręcznej przy przejściowych błędach sieciowych / 408 / 429 / 5xx; wdrażaj cały katalog `pagefind/` razem i jawnie waliduj wyemitowane indeksy językowe.

W przypadku podręcznika hostowanego pod ścieżką `/manual/` wskaż niestandardowemu komponentowi `LumenSearchDialog` ścieżkę `/manual/pagefind/pagefind.js`. Lumen 0.4.13 przechowuje trasy względem indeksu i pozostawia Pagefind rozwiązanie prefiksu wdrożenia. Jego publiczne wpisy `buildSearchIndex` zawierają pełną ścieżkę witryny i respektują `trailingSlash`.

## Statyczny HTML i selektywna aktywacja React {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` eksportuje `LumenShell`, prymitywy środowiska uruchomieniowego wysp oraz komponenty nawigacji i wyszukiwania. Wyspy współdzielą kontekst dostawcy React z powłoką. Ich wyzwalacz `load`, `idle`, `visible`, `interaction` lub niestandardowy `on<event>` steruje momentem aktywacji (właściwości przechodzą przez ścisłą granicę JSON z limitem `MAX_ISLAND_PROPS_BYTES` = `256 KiB` oraz `64` poziomów zagnieżdżenia). Środowisko uruchomieniowe zachowuje podgląd serwerowy aż do zatwierdzenia jego zamiennika; źródłowy kod HTML pozostaje dostępny podczas ładowania odroczonego kodu. Podczas przekazania podglądu funkcja `replacePreview` sprawdza, czy docelowy element fokusu w zamienniku lub którykolwiek z jego przodków jest wyłączony, ukryty, nieaktywny (inert) lub ma ustawione `aria-hidden="true"`, utrzymując fokus na kontrolce podglądu, gdy zamiennik jest ukryty przed technologiami asystującymi.

Ten podręcznik dostarcza ogólnowitrynowego klienta dla swojego nagłówka, wyszukiwania i przykładów. W projektach korzystających z domyślnego układu i klienta Lumen ładuje klienta na stronach zawierających karty dokumentu, diagramy lub widżety. Podręcznik, którego jedyną kontrolką jest grupa `:::tabs`, otrzymuje nawigację klawiaturą, a zwykłe strony Markdown w tej samej kompilacji nie potrzebują skryptu klienckiego. Wszystkie panele pozostają czytelne przed aktywacją. Podczas hydracji kart panel, który już posiada fokus klawiatury, ma pierwszeństwo przed fragmentem adresu URL i propaguje swoją wartość do pasujących grup `syncKey`, podczas gdy `LumenShell` odracza zwijanie statycznych paneli kart do momentu zakończenia dowolnego aktywnego naciśnięcia wskaźnika w dokumencie, dzięki czemu linki pod grupą kart nie przesuwają się w trakcie kliknięcia.

Wyspa nie jest piaskownicą bezpieczeństwa. Jej zaufany kod komponentu ma zwykłe uprawnienia aplikacji klienckiej. Izolowany plac zabaw QuickJS jest osobnym mechanizmem wykonywania o innej granicy izolacji. Nie używaj opóźnionego ładowania wyspy jako ograniczenia dostępu.

Mermaid jest również osobnym obciążeniem po stronie przeglądarki: jego właściwy silnik konwertuje kod źródłowy diagramu na SVG po aktywacji. Bez JavaScriptu czytelnicy zachowują rezerwowy kod źródłowy. Podświetlanie składni, jawnie żądana analiza Twoslash oraz skład HTML przez KaTeX mogą odbywać się podczas budowania. Operacje te mają różne koszty i nie powinny być łączone w twierdzenie, że każda funkcja jest statyczna.

### Renderowanie dużego korpusu {#rendering-a-large-corpus}

Od wersji Lumen 0.4.13 renderer przetwarza domyślnie cztery dokumenty jednocześnie. Ustaw `renderConcurrency` w `lumen.config.ts`, aby wybrać inną dodatnią liczbę całkowitą. 30-sekundowy limit czasu dla strony rozpoczyna się w momencie startu jej renderowania. Jeśli strona zakończy się błędem, Lumen anuluje aktywne renderowania i zachowuje poprzednią opublikowaną generację. Trasy oraz wpisy manifestu zachowują kolejność korpusu nawet wtedy, gdy późniejsza strona zakończy się jako pierwsza. Renderer oddaje sterowanie między stronami, aby zawieszone podglądy React mogły zakończyć ładowanie podczas równoległego budowania. W przypadku budowań statycznych korzystających z pojedynczej niezmiennej tożsamości Prism opcje `externalSsrStyles: true`, `cacheSsrThemes: true` (wspierane przez `createPrismSsrThemeScope()` z `@omnitron-dev/prism/core`), `singleClientStylesheet: true` oraz `compactCodeLines: true` deduplikują wspólny kod CSS i opakowania linii między stronami. Gdy aktywna jest opcja `externalSsrStyles: true`, kompilacja kliencka utrzymuje kod rozruchowy przekazania stylów SSR oraz jego statyczne importy razem w początkowym fragmencie (`$initial`), dzięki czemu style wyrenderowane po stronie serwera zostają przyjęte przed inicjalizacją współdzielonych pamięci podręcznych klienta, podczas gdy leniwe przykłady interaktywne nadal dzielą się na żądanie. Konsumenci programistyczni opakowują ładowanie korpusu, sprawdzenia i renderowanie w `withLumenProject(root, async ({ config, build }) => { ... })`.
[Statyczny renderer](https://github.com/omnitron-dev/omni/blob/v0.4.42/packages/lumen/src/ssg/ssg-engine.ts)

## Formaty i punkty wejścia środowiska uruchomieniowego {#formats-and-runtime-entry-points}

| Potrzeba | Publiczny punkt wejścia lub polecenie | Granica integracji |
| --- | --- | --- |
| Parsowanie lub transformacja dokumentu | `@omnitron-dev/lumen-ast` | Typowane drzewo i transformacje wyjściowe |
| Podświetlanie składni lub diagramy w przeglądarce | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Ładuj konkretną funkcję przeglądarkową; unikaj szerokiego importu przeznaczonego dla serwera |
| Projekt statyczny | `@omnitron-dev/lumen`, `lumen check/build/serve` | Konfiguracja budowania, korpus, układ i wdrażanie |
| Współdzielone UI i wyspy | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Jawnie rejestruj komponenty i zachowanie po stronie klienta |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Działający wyłącznie w Node offline'owy worker Typst; wybrane sekcje dokumentu i czcionki |
| Lokalny dostęp dla agentów | `lumen mcp --stdio` | Anonimowa projekcja lokalnego korpusu; kontrakt MCP wyłącznie dla Node |
| Uwierzytelnione dokumenty na żywo | `@omnitron-dev/titan-lumen` | Aplikacja hosta, dopuszczona tożsamość Netron, trwałość danych i polityki |

Eksport do PDF wykorzystuje prawdziwy kompilator Typst z dołączonymi czcionkami oraz źródłem w pamięci. Nie wykonuje on zapytań do rejestru pakietów ani nie wyszukuje czcionek w systemie hosta. Nieobsługiwane zapisy matematyczne lub brakujące glify powodują błąd; diagramy zachowują w tym formacie wyjściowym swój kod źródłowy. Jest to eksport dokumentu, a nie zrzut ekranu układu React witryny.

Titan-Lumen udostępnia `LumenService`, jego fabrykę modułów, filtrowanie dostępu, edycję na żywo świadomą rewizji oraz `LumenMcpAdapter` (zobacz [przewodnik po module Titan-Lumen](../titan/modules/lumen.mdx)). Role pochodzą z dopuszczonego wywołania Netron. Adapter HTTP MCP deleguje żądania przez istniejący handler Netron hosta; nie tworzy osobnego stosu uwierzytelniania ani nasłuchu. Wyszukiwanie w plikach lokalnych różni się od statycznego wyszukiwania Pagefind. Opcjonalnie skonfigurowana baza wiedzy dodaje kolejną zależność pobierania danych. Obecne wyszukiwanie serwerowe przyjmuje opcję `locale`, ale nie stosuje jej do żadnego ze źródeł; nie używaj tej opcji jako wymuszonego filtra językowego. Naprawienie tego wymaga wspólnego kontraktu filtrowania stosowanego przed nałożeniem limitów wyników, obejmującego również pobieranie z bazy wiedzy.

## Odtwarzanie przykładu {#reproduce-the-walkthrough}

W repozytorium tej witryny zadanie Xec w `.xec/tasks/lumen-example.js` buduje tymczasowy korpus złożony z dwóch dokumentów, korzystając z publicznych eksportów pakietów. Uruchamia ono prawdziwy parser, graf, bramki linków/kotwic, projekcję dla odbiorców, serializatory oraz builder Pagefind, a następnie zapisuje ich wyniki w `src/data/lumen-pipeline.json`.

Z katalogu głównego repozytorium witryny, po zainstalowaniu zablokowanych zależności:

```bash
pnpm exec xec run check-lumen-example
```

Test porównuje zapisany wynik z zainstalowanym SDK, uwzględniając celowo uszkodzony link oraz pominięcie przykładowej notatki zespołowej w publicznych wynikach. Standardowe polecenie `pnpm build` obejmuje tę weryfikację. Użyj `pnpm exec xec run update-lumen-example`, aby wygenerować plik testowy (fixture) ponownie do przeglądu. Jest to weryfikacja demonstracyjna witryny, a nie dodatkowe wbudowane polecenie Lumen. Kompletna witryna statyczna nadal wymaga własnego budowania i weryfikacji w przeglądarce.

## Przegląd implementacji {#review-the-implementation}

Główne granice kodu źródłowego to `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` oraz `packages/titan-lumen/src`. Manifesty pakietów określają, które punkty wejścia są publiczne. Czytaj implementację i testy pod kątem zachowania, na którym polegasz; same nazwy eksportowanych typów oraz historyczne raporty z audytów nie gwarantują tego zachowania.

## Zobacz także {#see-also}

- [Przypadki użycia i zakresy odpowiedzialności wdrożenia](./use-cases.md)
- [Porównanie techniczne](./comparison.md)
- [Działająca prezentacja](./showcase.md)
- [Polecenia tworzenia treści i eksportu](./authoring.md)
- [Implementacja tej witryny](./this-site.md)
