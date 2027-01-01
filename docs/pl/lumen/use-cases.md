---
id: "pl/lumen/use-cases"
slug: "/pl/docs/lumen/use-cases"
title: "Przypadki użycia Lumen"
description: "Wybierz przepływ publikacji dla podręcznika, interaktywnej dokumentacji referencyjnej lub uwierzytelnionej usługi dokumentów."
locale: "pl"
canonicalId: "lumen/use-cases"
canonicalSha256: "c6da58280ee138b5"
---

# Przypadki użycia Lumen {#lumen-use-cases}

Wybierz tryb pracy Lumen odpowiedni do cyklu życia Twoich treści. Opublikowany przewodnik, interaktywna dokumentacja komponentów oraz uwierzytelniona usługa edycji współdzielą struktury dokumentów, lecz wymagają różnych prac wdrożeniowych i weryfikacyjnych.

## Wybierz najmniejszą użyteczną granicę {#choose-the-smallest-useful-boundary}

| Sytuacja | Dostępny fundament | Praca po stronie aplikacji |
| --- | --- | --- |
| Publiczna dokumentacja produktu lub SDK | Strony statyczne, kontrole korpusu, Pagefind, kopie lustrzane i eksporty dla agentów | Nawigacja, przykłady, weryfikacja źródeł, publikacja i przekierowania |
| Prywatna dokumentacja inżynierska | Projekcja odbiorców i niezależne artefakty statyczne | Uwierzytelnianie na granicy hostingu, polityka pamięci podręcznej i separacja artefaktów |
| Interaktywna dokumentacja komponentów | Zarejestrowane wyspy React, `ComponentExample` z Lumen UI (`@omnitron-dev/lumen-ui/blocks`), wyświetlanie kodu źródłowego | Przykłady zgodne z SSR, rejestracja po stronie klienta, testy klawiatury i przeglądarek |
| Publikacja matematyczna lub techniczna | KaTeX, numerowane obiekty matematyczne, graf odniesień i generowanie PDF w Typst offline | Przegląd redakcyjny, obsługiwana notacja, pokrycie fontów i kontrola eksportu |
| Dokumentacja na żywo wewnątrz aplikacji Titan | `LumenModule`, `LumenService`, polityka dostępu, usługa edycji na żywo i adapter MCP | Dopuszczanie tożsamości, warstwa zapisu, obsługa konfliktów rewizji i wdrożenie usługi |
| Wielojęzyczny, wielowersyjny portal produktowy | Metadane lokalizacji, dowody nieaktualności tłumaczeń i niestandardowe układy | Trasy lokalizacji, migawki wersji, selektory, przetłumaczony interfejs i walidacja wyszukiwania |

Ostatni wiersz stanowi projekt integracyjny. Jeśli głównym wymaganiem są gotowe przepływy pracy dla lokalizacji i wersji, porównaj te mechanizmy bezpośrednio z [Docusaurus, Starlight, Rspress i innymi systemami](./comparison.md#locales-and-versions).

## Publikuj przewodnik z powtarzalnymi kontrolami {#publish-a-guide-with-repeatable-checks}

Przechowuj źródła dokumentów i zaufany kod witryny w systemie kontroli wersji. Przed wygenerowaniem pełnej publikacji uruchom kontrole korpusu. Minimalną konfigurację przedstawiono w [przeglądzie](./overview.md#build-a-document-site).

```bash
lumen check
lumen build
lumen serve --host 127.0.0.1 --port 4173
```

Sprawdź wygenerowany kod HTML, wynik wyszukiwania, kopię lustrzaną Markdown oraz wpis dla agenta na reprezentatywnej stronie. W przypadku przewodnika SDK skompiluj przykłady importujące względem wersji pakietów, które zainstalują czytelnicy. `codeExamplesGate` nie wykonuje tej kompilacji za Ciebie. Podczas migracji porównaj wygenerowane trasy i fragmenty z poprzednią publikacją, uwzględniając kotwice wywoływane spoza witryny.

Wynik można serwować jako pliki statyczne. System publikacji nadal wymaga hosta, certyfikatów, reguł pamięci podręcznej i metody wycofania wdrożenia. Lokalna podmiana plików wyjściowych przez Lumen nie jest usługą wdrożeniową.

## Wyjaśniaj API za pomocą działającego komponentu {#explain-an-api-with-a-working-component}

Umieść przykład w zwykłym module React w TypeScript. Użyj kontrolek i tokenów motywu Prism, zarejestruj komponent w Lumen i wyświetl kod źródłowy z tego samego modułu. Czytelnik może wtedy sprawdzić dokładną implementację zamiast osobno utrzymywanego przybliżenia.

Początkowe renderowanie wymaga użytecznego podglądu statycznego. Kontrolki powinny stać się aktywne dopiero po podpięciu ich procedur obsługi. Zależności działające wyłącznie w przeglądarce wymagają jawnej ścieżki ładowania. [Prezentacja możliwości](./showcase.md) demonstruje nawigację, edycję i izolowane wykonywanie oraz wskazuje, które akcje wpływają wyłącznie na pamięć przeglądarki.

Dla kodu, który jedynie ilustruje wynik, użyj bloku kodu. Użyj Twoslash, gdy adnotacja typu wygenerowana przez kompilator pomaga w wyjaśnieniu. Wykorzystaj izolowany playground do niewielkich, edytowalnych obliczeń w JavaScript. Są to różne rodzaje dowodów; zrzut ekranu, adnotacja typu i pomyślne wykonanie nie są zamienne.

## Publikuj artykuł naukowy lub inżynierski {#publish-a-research-or-engineering-paper}

Utrzymuj narrację, równania oraz zadeklarowane zależności matematyczne w drzewie dokumentu. Graf potrafi wykryć nierozwiązane odniesienie lub cykl zależności, lecz recenzenci nadal muszą ocenić wywód i jego dowody.

Wybierz `pdf.paperSections` i uruchom `lumen pdf --outDir papers`. Sprawdź wynikowe strony, fonty, równania oraz zapasowe wersje źródłowe dla diagramów. Transformacje HTML i PDF służą różnym kontekstom czytania, więc wizualna identyczność nie jest gwarantowana. Zobacz [tworzenie dokumentów matematycznych](./authoring.md#mathematical-documents).

Lumen nie dostarcza potoku wykonawczego Jupyter/Knitr. W przypadku badań opartych na notatnikach Python/R/Julia porównaj Quarto lub MyST oraz ich przepływy pracy zapewniające odtwarzalność, zanim zdecydujesz, czy niestandardowa integracja jest uzasadniona.

## Dodaj uwierzytelnione usługi w razie potrzeby {#add-authenticated-services-when-needed}

Titan-Lumen to opcjonalna integracja serwerowa. `LumenService` odczytuje i przeszukuje dozwolone dokumenty, udostępnia dokumenty edytowalne poprzez dopuszczone wywołania oraz obsługuje edycje świadome rewizji i skrótów. `LumenMcpAdapter` kieruje odczyty MCP przez istniejący handler Netron hosta. Lokalny serwer MCP CLI pozostaje anonimowym interfejsem korpusu plików.

Użyteczny produkt do edycji wymaga uwierzytelnionego hosta, skonfigurowanej warstwy trwałości, uprawnień, edytora połączonego z usługą oraz obsługi konfliktów i ponownych prób. `ResearchEditor` z Prism dostarcza interfejs edycji, ale nie podejmuje tych decyzji wdrożeniowych. Skonfigurowana baza wiedzy jest dodatkową ścieżką wyszukiwania, a nie elementem uruchamianym automatycznie przez budowanie statyczne.

Zweryfikuj pełną ścieżkę żądania z rzeczywistymi rolami wywołującego, w tym odmowy odczytu, nieaktualną rewizję edycji oraz ograniczone wyniki wyszukiwania. Nie przedstawiaj przeglądarkowego edytora działającego w pamięci jako trwałej edycji zespołowej.

## Co zmierzyć przed wdrożeniem {#what-to-measure-before-adopting}

Użyj własnego korpusu oraz reprezentatywnych czytelników. Zarejestruj czas publikacji, rozmiar artefaktów, kod kliencki dla każdej istotnej trasy, rozmiar transferu i trafność wyszukiwania, czas do aktywności kontrolek, obsługę klawiatury oraz nakład pracy potrzebny do odtworzenia budowania. Przetestuj wybraną ścieżkę hostingu i eksportu z treściami o ograniczonym dostępie, tam gdzie ma to zastosowanie.

Pomiary te stanowią przesłanki decyzyjne, a nie uniwersalne rankingi. Lokalny indeks zamienia zależność od usługi zewnętrznej na generowanie artefaktów i pobieranie danych przez klienta. Niestandardowa wyspa daje kontrolę, ale tworzy także kod wymagający utrzymania. Współdzielony kompilator ogranicza powielanie transformacji, jednak każdy wyeksportowany format nadal wymaga walidacji.

## Zobacz też {#see-also}

- [Architektura i granice weryfikacji](./architecture.md)
- [Porównanie inżynierskie](./comparison.md)
- [Działająca prezentacja](./showcase.md)
- [Tworzenie treści](./authoring.md)
- [Framework aplikacyjny Titan](../titan/overview.md)
