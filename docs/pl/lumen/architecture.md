---
id: "pl/lumen/architecture"
slug: "/pl/docs/lumen/architecture"
title: "Architektura Lumen"
description: "Prześledź drogę dokumentu przez parsowanie, projekcję dostępu, renderowanie statyczne, wyszukiwanie lokalne oraz aktywację w przeglądarce."
locale: "pl"
canonicalId: "lumen/architecture"
canonicalSha256: "a946690f0ea2f68a"
---

# Architektura Lumen {#lumen-architecture}

Lumen oddziela znaczenie dokumentu, publikację oraz zachowanie w przeglądarce. Kompilator tworzy typowane drzewo; korpus przypisuje dokumentom tożsamość i rozwiązuje odniesienia; publikator emituje artefakty dla wybranej grupy odbiorców. Zaufane komponenty React nadają następnie wybranym obszarom interaktywność. Taki podział pozwala temu samemu dokumentowi zasilać stronę internetową, klienta Markdown, indeks wyszukiwania lub plik PDF bez traktowania źródła jako modułu aplikacji.

## Poznaj potok przetwarzania {#explore-the-pipeline}

Wybierz etap w tym działającym przykładzie Prism. Panele parsowania, rozwiązywania odsyłaczy, weryfikacji, projekcji i publikacji pokazują wyniki przechwycone z zainstalowanych interfejsów API Lumen dla niewielkiego fikcyjnego korpusu. Etap **Activate** zawiera rzeczywistą aktualizację stanu React. Samo wybranie etapu nie przebudowuje witryny ani nie uruchamia usługi.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="pl" />

Etap **Verify** porównuje zaakceptowany odsyłacz z brakującym elementem docelowym; **Project** pokazuje, dlaczego usunięcie treści zastrzeżonych przed publikacją różni się od ukrycia ich w przeglądarce. **Render** pozwala sprawdzić kod HTML, Markdown, rekordy wyszukiwania oraz indeks agenta. Panel kodu źródłowego udostępnia użyty tutaj komponent przykładowy.

## Śledzenie dokumentu {#follow-a-document}

| Etap | Dane wejściowe | Dane wyjściowe | Miejsce wykonania |
| --- | --- | --- | --- |
| Parsowanie (`Parse`) | Markdown/PDX oraz frontmatter | `LumenDocumentAst`, pozycje i komunikaty diagnostyczne | Proces budowania; interfejsy API parsowania można również używać niezależnie |
| Składanie (`Assemble`) | Sparsowane dokumenty i konfiguracja tras | `CorpusGraph` z identyfikatorami, trasami, kotwicami i zadeklarowanymi relacjami | Proces budowania |
| Weryfikacja (`Verify`) | Graf, drzewa dokumentów i wybrane bramki | Nazwane wyniki z błędami lub ostrzeżeniami | CLI lub własna integracja |
| Projekcja (`Project`) | Korpus oraz role odbiorców | Dozwolone dokumenty i sekcje wraz z pochodnymi metadanymi | Przed renderowaniem publicznym, indeksowaniem i eksportem |
| Publikacja (`Publish`) | Dokumenty po projekcji, zaufany układ i rejestr wysp | HTML, spakowane zasoby, pliki Pagefind, lustra Markdown i eksporty dla agentów | Proces budowania |
| Aktywacja (`Activate`) | Opublikowany HTML, deskryptory wysp i rejestr po stronie klienta | Interaktywne komponenty w ramach `LumenShell` | Przeglądarka czytelnika |

Etapy opisują zakresy odpowiedzialności, a nie obietnicę, że każde polecenie uruchamia wszystkie bramki. [Tabela weryfikacji](#what-checks-prove) wyjaśnia to rozróżnienie. Aktywacja w przeglądarce nie parsuje ponownie całego korpusu źródłowego ani nie uruchamia usługi Titan.

## Dokument to dane; komponent to zaufany kod {#a-document-is-data-a-component-is-trusted-code}

Publiczny punkt wejścia `@omnitron-dev/lumen-ast` eksportuje `parseDocument`, `parseDocumentSync`, typowane węzły oraz transformacje. Parser akceptuje Markdown, obsługiwane dyrektywy oraz dosłowne widżety PDX. Nie wykonuje importów MDX, dowolnych wyrażeń JavaScript ani wyrażeń procedur obsługi zdarzeń z tekstu dokumentu.

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

Widżet wskazuje nazwę komponentu w zaufanym rejestrze witryny i przekazuje serializowalne dane. Proces budowania potrzebuje tego komponentu do wygenerowania użytecznego podglądu początkowego; przeglądarka potrzebuje odpowiedniej rejestracji, aby podpiąć zachowanie. Brakująca rejestracja jest błędem integracji, a nie nowym komponentem wywnioskowanym na podstawie nazwy.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` to obecny w tej witrynie wrapper wokół komponentu `ComponentExample` z pakietu Prism; nie jest to wbudowany znacznik Lumen dostępny w każdym projekcie. Jego kod źródłowy oraz podgląd pochodzą z tego samego modułu przykładowego. Szczegóły dotyczące rejestracji i wyświetlania kodu źródłowego znajdziesz w sekcji [tworzenie treści](./authoring.md).

## Graf łączy dokumenty {#the-graph-connects-documents}

`CorpusGraph` przechowuje identyfikatory dokumentów, ścieżki źródłowe, trasy wyjściowe, kotwice nagłówków, obiekty matematyczne oraz relacje. Odsyłacze mogą być rozwiązywane za pośrednictwem grafu zamiast polegać wyłącznie na nazwach plików. Jawne krawędzie zależności biorą udział w ustalaniu kolejności zależności; zwykłe odsyłacze nawigacyjne mogą tworzyć cykle.

`lumen types --outDir generated` publikuje unie publicznych identyfikatorów dokumentów, tras oraz identyfikatorów obiektów matematycznych. Aplikacje mogą korzystać z tych deklaracji wszędzie tam, gdzie potrzebują sprawdzania identyfikatorów na etapie kompilacji. Nie typuje to automatycznie każdego odsyłacza Markdown ani każdego dowolnego ciągu znaków w kodzie aplikacji.

## Co potwierdzają mechanizmy sprawdzające {#what-checks-prove}

| Kontrola | Zaimplementowany dowód | Ograniczenie |
| --- | --- | --- |
| Parsowanie i składanie tras | Diagnostyka składniowa; duplikaty identyfikatorów/tras oraz nieprawidłowe trasy są odrzucane | Poprawny składniowo dokument nadal może zawierać błędne stwierdzenie |
| `linksGate` i `anchorsGate` | Wewnętrzne elementy docelowe i fragmenty są rozwiązywane w korpusie | Zewnętrzne adresy URL oraz zachowanie HTTP po wdrożeniu wymagają osobnych kontroli |
| `codeDefaultsGate` | Wybrane udokumentowane wartości domyślne są porównywane z obsługiwanymi deklaracjami TypeScript, w tym jawnie wskazanymi plikami źródłowymi | Nie potrafi wywnioskować każdej wartości domyślnej czasu wykonania ani każdej gałęzi konfiguracji |
| `undocumentedExportsGate` | Zadeklarowane symbole oraz wybrane eksporty źródłowe są dopasowywane do dowodów w dokumentacji | Samo wspomnienie symbolu nie dowodzi pokrycia jego zachowania |
| `codeExamplesGate` | Puste bloki kodu najwyższego poziomu są odrzucane | Nie kompiluje ani nie wykonuje przykładów |
| `mathKernelGate` | Integralność zależności i odniesień matematycznych, wykrywanie cykli oraz diagnostyka nieaktualnych tłumaczeń | Nie jest asystentem dowodzenia ani weryfikatorem twierdzeń |
| Blok `typescript twoslash` | Analiza tego bloku przez usługę językową TypeScript z dołączonymi bibliotekami standardowymi | Nie wykonuje przykładu ani nie rozwiązuje zależności obszaru roboczego tej witryny |

`lumen check` uruchamia wbudowany zestaw bramek oraz skonfigurowane bramki niestandardowe; opcja `--gates` wybiera ich podzbiór. `lumen build` wykonuje kontrole parsowania i tras, skonfigurowane kontrole odsyłaczy/kotwic oraz bramki niestandardowe. Nie uruchamia niejawnie całego zestawu `check`. Skonfiguruj uszkodzone odsyłacze i kotwice jako `throw`, gdy publikacja musi zostać zatrzymana w przypadku tych błędów.

To repozytorium dodaje kontrole źródeł, importów, tras i przeglądarki, aby pokryć własne gwarancje. Skrypty te są elementem integracji witryny, a nie możliwościami dziedziczonymi automatycznie przez nowy projekt Lumen. Niepowodzenie powinno wskazywać swój dowód: błąd parsowania, nierozwiązaną kotwicę, nieprawidłowy import, niedostępną kontrolkę lub nieprecyzyjną treść.

## Jedna publiczna projekcja, kilka wyjść {#one-public-projection-several-outputs}

Domyślną grupą odbiorców są użytkownicy anonimowi. Funkcje `projectDocumentAst`, `projectCorpusDocument` i `projectCorpus` stosują reguły dostępu przed wygenerowaniem publicznych wyjść. Drzewo po projekcji dostarcza treści dla kodu HTML, tekstu wyszukiwania, luster Markdown oraz eksportów dla agentów. Publiczna nawigacja oraz dane układu muszą korzystać z tego samego korpusu po projekcji.

Statyczny artefakt nie wykonuje sprawdzania tożsamości w czasie żądania. Każdy, kto otrzyma uprzywilejowaną kompilację, może odczytać jej pliki, w tym shardy wyszukiwania i eksporty Markdown. Utrzymuj artefakty publiczne i uprzywilejowane w osobnych granicach publikacji i kontroluj wszystkie formaty wyjściowe. Ukrycie elementu nawigacji nie stanowi polityki dostępu.

Pagefind tworzy lokalny indeks podczas budowania. Przeglądarka pobiera opublikowane moduły i shardy z hosta witryny; zwykłe zapytania nie wymagają usługi SaaS wyszukiwania ani punktu końcowego Titan. Logi hostingu, niestandardowe wyspy, analityka i dodatkowi dostawcy wyszukiwania pozostają odrębnymi decyzjami dotyczącymi prywatności. Od wersji Lumen 0.4.13 Pagefind indeksuje każdy dokument pod jego kanonicznym ustawieniem regionalnym (`locale`), używając skonfigurowanej wartości domyślnej wyłącznie dla dokumentów bez niego. Zweryfikuj wyemitowane indeksy językowe podczas publikowania witryny wielojęzycznej.

Dla podręcznika hostowanego pod ścieżką `/manual/` wskaż niestandardowemu komponentowi `LumenSearchDialog` ścieżkę `/manual/pagefind/pagefind.js`. Lumen 0.4.13 zapisuje trasy względnie wobec indeksu i pozostawia rozwiązanie prefiksu wdrożenia narzędziu Pagefind. Jego publiczne wpisy `buildSearchIndex` zawierają pełną ścieżkę witryny i respektują ustawienie `trailingSlash`.

## Statyczny HTML i selektywna aktywacja React {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` eksportuje `LumenShell`, prymitywy środowiska uruchomieniowego wysp oraz komponenty nawigacji i wyszukiwania. Wyspy współdzielą kontekst dostawcy React z powłoki. Ich wyzwalacz `load`, `idle`, `visible` lub `interaction` kontroluje moment aktywacji. Środowisko uruchomieniowe zachowuje podgląd z serwera do czasu zatwierdzenia jego zamiennika; źródłowy HTML pozostaje dostępny podczas ładowania odroczonego kodu.

Ten podręcznik dostarcza klienta o zasięgu całej witryny dla swojego nagłówka, wyszukiwania i przykładów. W projektach korzystających z domyślnego układu i klienta Lumen 0.4.13 ładuje klienta na stronach zawierających karty dokumentu, diagramy lub widżety. Podręcznik, którego jedyną kontrolką jest grupa `:::tabs`, otrzymuje nawigację z klawiatury, a zwykłe strony Markdown w tej samej kompilacji nie potrzebują żadnego skryptu po stronie klienta. Wszystkie panele pozostają czytelne przed aktywacją.

Wyspa nie jest piaskownicą bezpieczeństwa. Kod jej zaufanego komponentu ma zwykłe uprawnienia aplikacji klienckiej. Odizolowany playground QuickJS jest odrębnym mechanizmem wykonywania o innej granicy bezpieczeństwa. Nie używaj opóźnionego ładowania wyspy jako ograniczenia dostępu.

Mermaid jest również odrębnym obciążeniem po stronie przeglądarki: jego właściwy silnik przekształca źródło diagramu w SVG po aktywacji. Bez obsługi JavaScript czytelnicy zachowują źródłową treść zapasową. Podświetlanie składni, jawnie zażądana analiza Twoslash oraz skład matematyczny KaTeX do HTML mogą odbywać się podczas budowania. Operacje te mają różny koszt i nie należy ich łączyć w twierdzenie, że każda funkcja jest statyczna.

### Renderowanie dużego korpusu {#rendering-a-large-corpus}

Od wersji Lumen 0.4.13 renderer przetwarza domyślnie cztery dokumenty jednocześnie. Ustaw `renderConcurrency` w pliku `lumen.config.ts`, aby wybrać inną dodatnią liczbę całkowitą. 30-sekundowy limit czasu strony rozpoczyna się w momencie rozpoczęcia jej renderowania. Jeśli strona zakończy się niepowodzeniem, Lumen anuluje aktywne renderowania i zachowuje poprzednią opublikowaną generację. Trasy oraz wpisy manifestu zachowują kolejność korpusu nawet wtedy, gdy późniejsza strona zakończy się jako pierwsza. W wersji 0.4.15 renderer ustępuje między stronami, aby zawieszone podglądy React mogły dokończyć ładowanie podczas równoległego budowania.
[Statyczny renderer](https://github.com/omnitron-dev/omni/blob/v0.4.15/packages/lumen/src/ssg/ssg-engine.ts)

## Formaty i punkty wejścia środowiska uruchomieniowego {#formats-and-runtime-entry-points}

| Potrzeba | Publiczny punkt wejścia lub polecenie | Granica integracji |
| --- | --- | --- |
| Parsowanie lub transformacja dokumentu | `@omnitron-dev/lumen-ast` | Typowane drzewo i transformacje wyjściowe |
| Podświetlanie lub diagramy w przeglądarce | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Załaduj konkretną funkcję przeglądarkową; unikaj szerokiego importu zorientowanego na serwer |
| Projekt statyczny | `@omnitron-dev/lumen`, `lumen check/build/serve` | Konfiguracja budowania, korpus, układ i wdrożenie |
| Współdzielone UI i wyspy | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Jawna rejestracja komponentów i zachowania po stronie klienta |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Działający wyłącznie w Node worker Typst offline; wybrane sekcje dokumentu i czcionki |
| Lokalny dostęp dla agentów | `lumen mcp --stdio` | Anonimowa projekcja lokalnego korpusu; kontrakt MCP wyłącznie dla Node |
| Uwierzytelnione dokumenty na żywo | `@omnitron-dev/titan-lumen` | Aplikacja hostująca, dopuszczona tożsamość Netron, trwałość danych i polityki |

Eksport do PDF wykorzystuje rzeczywisty kompilator Typst z dołączonymi czcionkami oraz źródłem w pamięci. Nie wykonuje zapytań do rejestru pakietów ani nie wyszukuje czcionek hosta. Nieobsługiwane zapisy matematyczne lub brakujące glify powodują błąd; diagramy w tym wyjściu zachowują postać źródłową. Jest to eksport dokumentu, a nie zrzut ekranu układu React witryny.

Titan-Lumen udostępnia `LumenService`, fabrykę jego modułu, filtrowanie dostępu, edycję na żywo świadomą rewizji oraz `LumenMcpAdapter`. Role pochodzą z dopuszczonego wywołania Netron. Adapter HTTP MCP deleguje żądania przez istniejącą procedurę obsługi Netron hosta; nie tworzy kolejnego stosu uwierzytelniania ani nasłuchiwacza. Lokalne wyszukiwanie plików różni się od statycznego wyszukiwania Pagefind. Opcjonalnie skonfigurowana baza wiedzy dodaje kolejną zależność wyszukiwania. Obecne wyszukiwanie po stronie serwera akceptuje opcję `locale`, lecz nie stosuje jej do żadnego ze źródeł; nie używaj tej opcji jako wymuszonego filtra języka. Naprawienie tego wymaga wspólnego kontraktu filtrowania stosowanego przed nałożeniem limitów wyników, włącznie z wyszukiwaniem w bazie wiedzy.

## Odtwórz przykład krok po kroku {#reproduce-the-walkthrough}

W repozytorium tej witryny zadanie Xec w `.xec/tasks/lumen-example.js` buduje tymczasowy korpus składający się z dwóch dokumentów przy użyciu publicznych eksportów pakietów. Uruchamia ono rzeczywisty parser, graf, bramki linków i kotwic, projekcję odbiorców, serializatory oraz narzędzie budujące Pagefind, a następnie zapisuje uzyskane wyniki w `src/data/lumen-pipeline.json`.

Z katalogu głównego repozytorium witryny, po zainstalowaniu zablokowanych zależności:

```bash
pnpm exec xec run check-lumen-example
```

Kontrola porównuje zapisany wynik z zainstalowanym SDK, uwzględniając celowo uszkodzony link oraz pominięcie notatki zespołowej z przykładu w publicznych danych wyjściowych. Standardowe polecenie `pnpm build` obejmuje tę kontrolę. Użyj `pnpm exec xec run update-lumen-example`, aby ponownie wygenerować dane testowe do przeglądu. Jest to kontrola demonstracyjna tej witryny, a nie dodatkowe wbudowane polecenie Lumen. Kompletna witryna statyczna nadal wymaga własnego budowania oraz weryfikacji w przeglądarce.

## Przejrzyj implementację {#review-the-implementation}

Główne granice kodu źródłowego to `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` oraz `packages/titan-lumen/src`. Manifesty pakietów określają, które punkty wejścia są publiczne. Aby poznać zachowanie, na którym polegasz, przeczytaj implementację i testy; same nazwy eksportowanych typów ani historyczne raporty z audytów nie definiują tego zachowania.

## Zobacz także {#see-also}

- [Przypadki użycia i odpowiedzialności wdrożeniowe](./use-cases.md)
- [Porównanie techniczne](./comparison.md)
- [Działająca prezentacja](./showcase.md)
- [Polecenia tworzenia treści i eksportu](./authoring.md)
- [Implementacja tej witryny](./this-site.md)
