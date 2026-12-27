---
id: "pl/lumen/architecture"
slug: "/pl/docs/lumen/architecture"
title: "Architektura Lumen"
description: "Prześledź drogę dokumentu przez parsowanie, projekcję dostępu, renderowanie statyczne, wyszukiwanie lokalne oraz aktywację w przeglądarce."
locale: "pl"
canonicalId: "lumen/architecture"
canonicalSha256: "077b29ee4440dbe8"
---

# Architektura Lumen {#lumen-architecture}

Lumen oddziela znaczenie dokumentu, jego publikację oraz zachowanie w przeglądarce. Kompilator generuje typowane drzewo; korpus przypisuje dokumentom tożsamość i rozwiązuje odniesienia; wydawca emituje artefakty przeznaczone dla wybranej grupy odbiorców. Następnie zaufane komponenty React nadają interaktywność wybranym obszarom. Taki podział pozwala temu samemu dokumentowi zasilać stronę internetową, klienta Markdown, indeks wyszukiwania lub plik PDF bez traktowania źródła jako modułu aplikacji.

## Przegląd potoku przetwarzania {#explore-the-pipeline}

Wybierz etap w tym działającym przykładzie Prism. Panele parsowania, rozwiązywania odsyłaczy, weryfikacji, projekcji i publikacji prezentują wyniki przechwycone z zainstalowanych interfejsów API Lumen dla niewielkiego fikcyjnego korpusu. Etap **Aktywacji** zawiera rzeczywistą aktualizację stanu React. Samo wybranie etapu nie przebudowuje witryny ani nie uruchamia usługi.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="pl" />

Etap **Weryfikacji** porównuje zaakceptowany odsyłacz z brakującym celem; **Projekcja** pokazuje, dlaczego usunięcie zastrzeżonych treści przed publikacją różni się od ukrywania ich w przeglądarce. **Renderowanie** pozwala podejrzeć kod HTML, Markdown, rekordy wyszukiwania oraz indeks dla agentów. Panel źródła udostępnia użyty tutaj komponent przykładowy.

## Droga dokumentu {#follow-a-document}

| Etap | Dane wejściowe | Dane wyjściowe | Środowisko wykonania |
| --- | --- | --- | --- |
| Parsowanie | Markdown/PDX i frontmatter | `LumenDocumentAst`, pozycje oraz diagnostyka | Proces budowania; interfejsy API parsowania mogą być też używane niezależnie |
| Składanie | Sparsowane dokumenty i konfiguracja tras | `CorpusGraph` z identyfikatorami, trasami, kotwicami i zadeklarowanymi relacjami | Proces budowania |
| Weryfikacja | Graf, drzewa dokumentów oraz wybrane bramki | Nazwane wyniki z błędami lub ostrzeżeniami | CLI lub własna integracja |
| Projekcja | Korpus oraz role odbiorców | Dozwolone dokumenty i sekcje wraz z wyprowadzonymi metadanymi | Przed publicznym renderowaniem, indeksowaniem i eksportem |
| Publikacja | Dokumenty po projekcji, zaufany układ i rejestr wysp | HTML, spakowane zasoby, pliki Pagefind, kopie Markdown i eksporty dla agentów | Proces budowania |
| Aktywacja | Opublikowany kod HTML, deskryptory wysp i rejestr po stronie klienta | Interaktywne komponenty wewnątrz `LumenShell` | Przeglądarka czytelnika |

Etapy opisują podział odpowiedzialności, a nie obietnicę, że każde polecenie uruchamia każdą bramkę. [Tabela weryfikacji](#what-checks-prove) wyjaśnia to rozróżnienie. Aktywacja w przeglądarce ani nie parsuje ponownie całego korpusu źródłowego, ani nie uruchamia usługi Titan.

## Dokument to dane; komponent to zaufany kod {#a-document-is-data-a-component-is-trusted-code}

Publiczny punkt wejścia `@omnitron-dev/lumen-ast` eksportuje funkcje `parseDocument`, `parseDocumentSync`, typowane węzły oraz transformacje. Parser akceptuje Markdown, obsługiwane dyrektywy i literałowe widżety PDX. Nie wykonuje importów MDX, dowolnych wyrażeń JavaScript ani wyrażeń procedur obsługi zdarzeń z treści dokumentu.

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

Widżet wskazuje nazwę komponentu w zaufanym rejestrze witryny i przekazuje serializowalne dane. Proces budowania potrzebuje tego komponentu do wygenerowania użytecznego podglądu początkowego; przeglądarka potrzebuje odpowiadającej rejestracji do podpięcia zachowania. Brak rejestracji stanowi błąd integracji, a nie nowy komponent wywnioskowany na podstawie nazwy.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` to wrapper tej witryny wokół komponentu `ComponentExample` z pakietu Prism; nie jest to wbudowany znacznik Lumen dostępny w każdym projekcie. Jego kod źródłowy i podgląd pochodzą z tego samego modułu przykładowego. Szczegóły dotyczące rejestracji i wyświetlania kodu źródłowego znajdziesz w rozdziale [tworzenie treści](./authoring.md).

## Graf łączy dokumenty {#the-graph-connects-documents}

`CorpusGraph` przechowuje identyfikatory dokumentów, ścieżki źródłowe, trasy wyjściowe, kotwice nagłówków, obiekty matematyczne oraz relacje. Odsyłacze mogą być rozwiązywane przez graf zamiast opierać się wyłącznie na nazwach plików. Jawne krawędzie zależności biorą udział w ustalaniu kolejności zależności; zwykłe odsyłacze nawigacyjne mogą tworzyć cykle.

`lumen types --outDir generated` publikuje unie publicznych identyfikatorów dokumentów, tras oraz identyfikatorów obiektów matematycznych. Aplikacje mogą korzystać z tych deklaracji tam, gdzie potrzebują sprawdzania identyfikatorów na etapie kompilacji. Nie typuje to automatycznie każdego odsyłacza Markdown ani każdego dowolnego ciągu znaków w kodzie aplikacji.

## Co potwierdzają testy kontrolne {#what-checks-prove}

| Kontrola | Zaimplementowany dowód | Ograniczenie |
| --- | --- | --- |
| Parsowanie i składanie tras | Diagnostyka składni; zduplikowane identyfikatory/trasy i nieprawidłowe trasy są odrzucane | Poprawny składniowo dokument nadal może zawierać błędne stwierdzenie |
| `linksGate` i `anchorsGate` | Wewnętrzne cele i fragmenty rozwiązują się w ramach korpusu | Zewnętrzne adresy URL i zachowanie HTTP po wdrożeniu wymagają osobnych kontroli |
| `codeDefaultsGate` | Wybrane udokumentowane wartości domyślne są porównywane z obsługiwanymi deklaracjami TypeScript, w tym z jawnie wskazanymi plikami źródłowymi | Nie potrafi wywnioskować każdej wartości domyślnej w czasie wykonania ani każdej gałęzi konfiguracji |
| `undocumentedExportsGate` | Zadeklarowane symbole i wybrane eksporty źródłowe są zestawiane z dowodami w dokumentacji | Sama wzmianka o symbolu nie dowodzi pokrycia jego zachowania |
| `codeExamplesGate` | Puste bloki kodu najwyższego poziomu są odrzucane | Nie kompiluje ani nie wykonuje przykładów |
| `mathKernelGate` | Integralność zależności i odwołań matematycznych, sprawdzanie cykli oraz diagnostyka nieaktualnych tłumaczeń | Nie jest asystentem dowodów ani weryfikatorem twierdzeń |
| Blok kodu `typescript twoslash` | Analiza tego bloku przez usługę językową TypeScript wraz z dołączonymi bibliotekami standardowymi | Nie wykonuje przykładu ani nie rozwiązuje zależności przestrzeni roboczej tej witryny |

`lumen check` uruchamia wbudowany zestaw bramek oraz skonfigurowane bramki niestandardowe; flaga `--gates` wybiera ich podzbiór. `lumen build` wykonuje kontrole parsowania/tras, skonfigurowane kontrole odsyłaczy/kotwic oraz bramki niestandardowe. Nie uruchamia domyślnie całego zestawu `check`. Skonfiguruj uszkodzone odsyłacze i kotwice jako `throw`, jeśli publikacja ma zostać zatrzymana w przypadku takich błędów.

To repozytorium dodaje kontrole źródeł, importów, tras oraz przeglądarki, aby zweryfikować własne założenia. Skrypty te stanowią integrację tej witryny, a nie możliwości automatycznie dziedziczone przez nowy projekt Lumen. Niepowodzenie powinno wskazywać konkretny dowód: błąd parsowania, nierozwiązaną kotwicę, nieprawidłowy import, niedostępny element sterujący lub nieścisłą treść.

## Jedna projekcja publiczna, wiele wyników {#one-public-projection-several-outputs}

Domyślnym odbiorcą jest użytkownik anonimowy. Funkcje `projectDocumentAst`, `projectCorpusDocument` i `projectCorpus` stosują reguły dostępu przed wyprowadzeniem publicznych danych wyjściowych. Drzewo po projekcji dostarcza treść dla kodu HTML, tekstu wyszukiwania, kopii Markdown oraz eksportów dla agentów. Publiczna nawigacja i dane układu muszą korzystać z tego samego korpusu po projekcji.

Statyczny artefakt nie wykonuje weryfikacji tożsamości w czasie żądania. Każdy, kto otrzyma uprzywilejowaną kompilację, może odczytać jej pliki, w tym shardy wyszukiwania i eksporty Markdown. Utrzymuj artefakty publiczne i uprzywilejowane w osobnych granicach publikacji oraz kontroluj wszystkie formaty wyjściowe. Ukrycie elementu nawigacji nie jest polityką dostępu.

Pagefind tworzy lokalny indeks podczas budowania. Przeglądarka pobiera opublikowane moduły i shardy z hosta witryny; zwykłe zapytania nie wymagają usługi SaaS do wyszukiwania ani punktu końcowego Titan. Logi hostingu, niestandardowe wyspy, analityka oraz dodatkowi dostawcy wyszukiwania pozostają osobnymi decyzjami dotyczącymi prywatności. Pagefind indeksuje każdy dokument w ramach jego kanonicznego ustawienia regionalnego (powracając do skonfigurowanej wartości domyślnej tylko wtedy, gdy je pominięto), emituje indeksy tytułów dla poszczególnych ustawień regionalnych (`lumen-titles.<tag>.<hash>.json`), a gdy obsługa japońskiego ICU wykryje jednoznaczne granice — emituje zweryfikowaną tablicę segmentacji japońskiej (`lumen-segments.ja.<hash>.json`) ładowaną na żądanie z weryfikacją skrótu. Zarówno klienci wyszukiwania typu Worker, jak i inline używają sumy SHA-256 pliku `pagefind-entry.json` jako znacznika pamięci podręcznej metadanych, dopuszczają 15 sekund bezczynności / 90 sekund łącznie na transfer pliku i wykonują jedną ponowną próbę z pominięciem pamięci podręcznej przy przejściowych błędach sieciowych/408/429/5xx; wdrażaj cały katalog `pagefind/` razem i jawnie waliduj wyemitowane indeksy językowe.

W przypadku podręcznika udostępnianego pod ścieżką `/manual/` wskaż niestandardowemu komponentowi `LumenSearchDialog` ścieżkę `/manual/pagefind/pagefind.js`. Lumen 0.4.13 zapisuje trasy względem indeksu i pozostawia narzędziu Pagefind rozwiązanie prefiksu wdrożenia. Publiczne wpisy `buildSearchIndex` zawierają pełną ścieżkę witryny i respektują ustawienie `trailingSlash`.

## Statyczny kod HTML i selektywna aktywacja React {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` eksportuje `LumenShell`, prymitywy środowiska uruchomieniowego wysp oraz komponenty nawigacji i wyszukiwania. Wyspy współdzielą kontekst dostawców React powłoki. Ich wyzwalacz `load`, `idle`, `visible` lub `interaction` kontroluje moment aktywacji. Środowisko uruchomieniowe zachowuje podgląd serwerowy do czasu zatwierdzenia jego zamiennika; źródłowy kod HTML pozostaje dostępny podczas ładowania odroczonego kodu.

Ten podręcznik dostarcza klienta obejmującego całą witrynę dla swojego nagłówka, wyszukiwania i przykładów. W projektach korzystających z domyślnego układu i klienta Lumen ładuje klienta na stronach zawierających karty dokumentu, diagramy lub widżety. Podręcznik, którego jedynym elementem sterującym jest grupa `:::tabs`, otrzymuje nawigację klawiaturą, a zwykłe strony Markdown w tej samej kompilacji nie potrzebują skryptu klienta. Wszystkie panele pozostają czytelne przed aktywacją. Podczas hydracji kart panel, który ma już fokus klawiatury, ma pierwszeństwo przed fragmentem adresu URL i propaguje swoją wartość do pasujących grup `syncKey`, natomiast `LumenShell` opóźnia zwinięcie statycznych paneli kart do zakończenia dowolnego aktywnego naciśnięcia wskaźnika w dokumencie, aby odsyłacze poniżej grupy kart nie przesuwały się pod kliknięciem.

Wyspa nie jest piaskownicą bezpieczeństwa. Jej zaufany kod komponentu ma zwykłe uprawnienia aplikacji klienckiej. Izolowany plac zabaw QuickJS jest odrębnym mechanizmem wykonania z inną granicą bezpieczeństwa. Nie używaj opóźnionego ładowania wyspy jako ograniczenia dostępu.

Mermaid jest również odrębnym obciążeniem po stronie przeglądarki: jego właściwy silnik konwertuje źródło diagramu na kod SVG po aktywacji. Bez JavaScript czytelnicy zachowują rezerwowy widok kodu źródłowego. Podświetlanie składni, jawnie żądana analiza Twoslash oraz skład HTML w KaTeX mogą odbywać się podczas budowania. Operacje te mają różne koszty i nie powinny być wrzucane do jednego worka pod twierdzeniem, że każda funkcja jest statyczna.

### Renderowanie dużego korpusu {#rendering-a-large-corpus}

Od wersji Lumen 0.4.13 renderer przetwarza domyślnie cztery dokumenty naraz. Ustaw
`renderConcurrency` w pliku `lumen.config.ts`, aby wybrać inną dodatnią liczbę
całkowitą. 30-sekundowy limit czasu dla strony zaczyna biec w momencie rozpoczęcia jej renderowania. Jeśli strona
zakończy się błędem, Lumen anuluje aktywne renderowania i zachowuje poprzednią opublikowaną
generację. Trasy i wpisy manifestu zachowują kolejność korpusu, nawet gdy późniejsza
strona zakończy się jako pierwsza. Renderer oddaje sterowanie między stronami, aby wstrzymane podglądy React
mogły zakończyć ładowanie podczas równoległego budowania. W przypadku kompilacji statycznych korzystających z pojedynczej
niezmiennej tożsamości Prism opcje `externalSsrStyles: true`, `cacheSsrThemes: true`
(wspierane przez `createPrismSsrThemeScope()` z `@omnitron-dev/prism/core`),
`singleClientStylesheet: true` oraz `compactCodeLines: true` deduplikują wspólny
kod CSS i opakowania wierszy pomiędzy stronami. Programowi odbiorcy opakowują ładowanie korpusu,
kontrole i renderowanie w `withLumenProject(root, async ({ config, build }) => { ... })`.
[Renderer statyczny](https://github.com/omnitron-dev/omni/blob/v0.4.40/packages/lumen/src/ssg/ssg-engine.ts)

## Formaty i punkty wejścia środowiska uruchomieniowego {#formats-and-runtime-entry-points}

| Zastosowanie | Publiczny punkt wejścia lub polecenie | Granica integracji |
| --- | --- | --- |
| Parsowanie lub transformacja dokumentu | `@omnitron-dev/lumen-ast` | Typowane drzewo i transformacje wyjściowe |
| Podświetlanie składni lub diagramy w przeglądarce | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Ładuj konkretną funkcję przeglądarkową; unikaj szerokiego importu przeznaczonego dla serwera |
| Projekt statyczny | `@omnitron-dev/lumen`, `lumen check/build/serve` | Konfiguracja budowania, korpus, układ i wdrażanie |
| Współdzielone UI i wyspy | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Jawnie rejestruj komponenty i zachowanie po stronie klienta |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Worker Typst offline działający wyłącznie w Node; wybrane sekcje dokumentu i czcionki |
| Lokalny dostęp agentów | `lumen mcp --stdio` | Anonimowa projekcja lokalnego korpusu; kontrakt MCP wyłącznie dla Node |
| Uwierzytelnione dokumenty na żywo | `@omnitron-dev/titan-lumen` | Aplikacja hosta, dopuszczona tożsamość Netron, trwałość danych i polityki |

Eksport do PDF wykorzystuje prawdziwy kompilator Typst z wbudowanymi czcionkami i źródłem przechowywanym w pamięci. Nie odpytuje rejestru pakietów ani czcionek systemu hosta. Nieobsługiwane zapisy matematyczne lub brakujące glify powodują błąd, a diagramy zachowują w tym formacie wyjściowym swój kod źródłowy. Jest to eksport dokumentu, a nie zrzut układu React witryny.

Titan-Lumen udostępnia `LumenService`, fabrykę modułu, filtrowanie dostępu, edycję na żywo z obsługą rewizji oraz `LumenMcpAdapter` (zobacz [przewodnik po module Titan-Lumen](../titan/modules/lumen.mdx)). Role pochodzą z dopuszczonego wywołania Netron. Adapter HTTP MCP deleguje żądania przez istniejący handler Netron hosta — nie tworzy osobnego stosu uwierzytelniania ani nasłuchu. Wyszukiwanie po plikach lokalnych jest odrębne od statycznego wyszukiwania Pagefind. Opcjonalna skonfigurowana baza wiedzy dodaje kolejną zależność pobierania danych. Bieżące wyszukiwanie po stronie serwera przyjmuje opcję `locale`, ale nie stosuje jej do żadnego ze źródeł; nie używaj tej opcji jako wymuszonego filtra językowego. Naprawienie tego wymaga wspólnego kontraktu filtrowania stosowanego przed limitami wyników, w tym podczas pobierania z bazy wiedzy.

## Odtwarzanie przebiegu {#reproduce-the-walkthrough}

W repozytorium tej witryny zadanie Xec w `.xec/tasks/lumen-example.js` buduje tymczasowy korpus złożony z dwóch dokumentów przy użyciu publicznych eksportów pakietów. Uruchamia rzeczywisty parser, graf, bramki linków i kotwic, projekcję dla odbiorców, serializatory oraz generator Pagefind, a następnie zapisuje ich wyniki w `src/data/lumen-pipeline.json`.

Z katalogu głównego repozytorium witryny, po zainstalowaniu zablokowanych zależności:

```bash
pnpm exec xec run check-lumen-example
```

Weryfikacja porównuje zapisany wynik z zainstalowanym SDK, w tym celowo uszkodzony link oraz pominięcie przykładowej notatki zespołowej w publicznych wynikach. Standardowe polecenie `pnpm build` obejmuje tę weryfikację. Użyj `pnpm exec xec run update-lumen-example`, aby ponownie wygenerować dane testowe (fixture) do przeglądu. Jest to weryfikacja demonstracyjna witryny, a nie dodatkowe wbudowane polecenie Lumen. Kompletna witryna statyczna nadal wymaga własnego budowania oraz weryfikacji w przeglądarce.

## Przegląd implementacji {#review-the-implementation}

Główne granice kodu źródłowego to `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` oraz `packages/titan-lumen/src`. Manifesty pakietów określają, które punkty wejścia są publiczne. Sprawdzaj implementację i testy pod kątem zachowania, na którym polegasz; same wyeksportowane nazwy typów ani historyczne raporty z audytów nie gwarantują tego zachowania.

## Zobacz także {#see-also}

- [Przypadki użycia i odpowiedzialności wdrożeniowe](./use-cases.md)
- [Porównanie inżynieryjne](./comparison.md)
- [Działająca prezentacja](./showcase.md)
- [Tworzenie treści i polecenia eksportu](./authoring.md)
- [Implementacja tej witryny](./this-site.md)
