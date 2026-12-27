---
id: "pl/lumen/use-cases"
slug: "/pl/docs/lumen/use-cases"
title: "Przypadki użycia Lumen"
description: "Wybierz przepływ publikacji dla podręcznika, interaktywnej dokumentacji referencyjnej lub uwierzytelnionej usługi dokumentów."
locale: "pl"
canonicalId: "lumen/use-cases"
canonicalSha256: "2cd3fc525198ce39"
---

# Przypadki użycia Lumen {#lumen-use-cases}

Dobierz sposób użycia Lumen do cyklu życia, którego wymagają Twoje treści. Opublikowany przewodnik, interaktywna dokumentacja komponentów oraz uwierzytelniona usługa edycji współdzielą struktury dokumentów, ale wymagają odmiennych prac wdrożeniowych i weryfikacyjnych.

## Wybierz najmniejszą użyteczną granicę {#choose-the-smallest-useful-boundary}

| Sytuacja | Dostępny fundament | Praca po stronie aplikacji |
| --- | --- | --- |
| Publiczna dokumentacja produktu lub SDK | Strony statyczne, weryfikacja korpusu, Pagefind, kopie lustrzane i eksporty dla agentów | Nawigacja, przykłady, weryfikacja źródeł, publikacja i przekierowania |
| Prywatna dokumentacja inżynierska | Projekcja odbiorców i niezależne artefakty statyczne | Uwierzytelnianie na granicy hostingu, polityka pamięci podręcznej i separacja artefaktów |
| Interaktywna dokumentacja komponentów | Zarejestrowane wyspy React, `ComponentExample` z Prism, wyświetlanie kodu źródłowego | Przykłady zgodne z SSR, rejestracja po stronie klienta, testy obsługi klawiaturą i w przeglądarce |
| Publikacja matematyczna lub techniczna | KaTeX, numerowane obiekty matematyczne, graf odwołań i generowanie PDF przez Typst offline | Przegląd redakcyjny, obsługiwana notacja, pokrycie fontów i inspekcja eksportu |
| Dokumentacja na żywo wewnątrz aplikacji Titan | `LumenModule`, `LumenService`, polityka dostępu, usługa edycji na żywo i adapter MCP | Dopuszczanie tożsamości, warstwa zapisu, obsługa konfliktów wersji i wdrożenie usługi |
| Wielojęzyczny, wielowersyjny portal produktowy | Metadane lokalizacji, wskaźniki nieaktualności tłumaczeń i niestandardowe układy | Ścieżki lokalizacji, migawki wersji, selektory, przetłumaczony interfejs i walidacja wyszukiwania |

Ostatni wiersz to projekt integracyjny. Jeśli głównym wymaganiem są gotowe przepływy pracy dla lokalizacji i wersjonowania, porównaj te mechanizmy bezpośrednio z [Docusaurus, Starlight, Rspress i innymi systemami](./comparison.md#locales-and-versions).

## Publikuj przewodnik z powtarzalną weryfikacją {#publish-a-guide-with-repeatable-checks}

Trzymaj źródła dokumentów i zaufany kod witryny w systemie kontroli wersji. Uruchom testy korpusu przed wygenerowaniem pełnej publikacji. Minimalną konfigurację przedstawiono w [przeglądzie](./overview.md#build-a-document-site).

```bash
lumen check
lumen build
lumen serve --host 127.0.0.1 --port 4173
```

Sprawdź wygenerowany kod HTML, wyniki wyszukiwania, kopię lustrzaną Markdown oraz wpis dla agenta na reprezentatywnej stronie. W przypadku przewodnika SDK skompiluj przykłady importujące pakiety względem wersji, które zainstalują czytelnicy. `codeExamplesGate` nie wykonuje tej kompilacji za Ciebie. W przypadku migracji porównaj wygenerowane trasy i fragmenty z poprzednią publikacją, uwzględniając kotwice używane w odnośnikach spoza witryny.

Wynik może być serwowany jako pliki statyczne. System publikacji nadal potrzebuje hosta, certyfikatów, reguł buforowania oraz metody wycofywania zmian. Lokalna podmiana plików wyjściowych w Lumen nie jest usługą wdrażania.

## Wyjaśniaj API za pomocą działającego komponentu {#explain-an-api-with-a-working-component}

Umieść przykład w zwykłym module TypeScript React. Skorzystaj z kontrolek oraz tokenów motywu Prism, zarejestruj komponent w Lumen i wyświetl kod źródłowy z tego samego modułu. Czytelnik może przejrzeć dokładną implementację zamiast osobno utrzymywanego przybliżenia.

Początkowe renderowanie wymaga użytecznego podglądu statycznego. Kontrolki powinny stać się aktywne dopiero po podpięciu ich procedur obsługi. Zależności działające wyłącznie w przeglądarce wymagają jawnej ścieżki ładowania. [Prezentacja możliwości](./showcase.md) demonstruje nawigację, edycję i izolowane wykonywanie kodu oraz wskazuje, które akcje wpływają wyłącznie na pamięć przeglądarki.

Do kodu, który jedynie ilustruje wynik, użyj zwykłego bloku kodu. Użyj Twoslash, gdy adnotacja typu wygenerowana przez kompilator ułatwia zrozumienie. Użyj izolowanego playgroundu dla niewielkiego, edytowalnego obliczenia w JavaScript. Są to różne rodzaje dowodu — zrzut ekranu, adnotacja typu oraz pomyślne wykonanie kodu nie są wymienne.

## Publikuj artykuł naukowy lub dokumentację badawczo-inżynierską {#publish-a-research-or-engineering-paper}

Utrzymuj narrację, równania oraz zadeklarowane zależności matematyczne w drzewie dokumentu. Graf potrafi wykryć nierozwiązane odwołanie lub cykl zależności; recenzenci nadal muszą jednak ocenić sam wywód i jego dowody.

Skonfiguruj `pdf.paperSections` i uruchom `lumen pdf --outDir papers`. Sprawdź wynikowe strony, fonty, równania oraz tekstowe reprezentacje zastępcze dla diagramów. Transformacje HTML i PDF służą różnym kontekstom czytania, dlatego identyczność wizualna nie jest gwarantowana. Zobacz [tworzenie treści matematycznych](./authoring.md#mathematical-documents).

Lumen nie dostarcza potoku wykonywania kodu dla Jupyter/Knitr. W przypadku prac badawczych opartych na notatnikach Python/R/Julia porównaj Quarto lub MyST oraz ich przepływy zapewniania powtarzalności wyników przed podjęciem decyzji, czy niestandardowa integracja jest uzasadniona.

## Dodaj uwierzytelnione usługi, gdy są potrzebne {#add-authenticated-services-when-needed}

Titan-Lumen to opcjonalna integracja serwerowa. `LumenService` odczytuje i przeszukuje dozwolone dokumenty, udostępnia dokumenty edytowalne poprzez dopuszczone wywołania oraz obsługuje edycje świadome rewizji i skrótu (hash). `LumenMcpAdapter` kieruje odczyty MCP przez istniejący handler Netron hosta. Lokalny serwer CLI MCP pozostaje anonimowym interfejsem dla korpusu plików.

Użyteczny produkt do edycji wymaga uwierzytelnionego hosta, skonfigurowanej warstwy trwałości danych, uprawnień, edytora podłączonego do usługi oraz mechanizmu obsługi konfliktów i ponawiania prób. Komponent `ResearchEditor` z Prism dostarcza interfejs edycji, ale nie podejmuje tych decyzji wdrożeniowych. Skonfigurowana baza wiedzy jest dodatkową ścieżką wyszukiwania, a nie elementem uruchamianym automatycznie przez statyczne budowanie.

Zweryfikuj pełną ścieżkę żądania z użyciem rzeczywistych ról wywołującego, w tym odmowy odczytu, nieaktualną rewizję edycji oraz ograniczone wyniki wyszukiwania. Nie przedstawiaj edytora działającego w pamięci przeglądarki jako trwałej wspólnej edycji.

## Co zmierzyć przed wdrożeniem {#what-to-measure-before-adopting}

Użyj własnego korpusu dokumentów i reprezentatywnej grupy czytelników. Zarejestruj czas publikacji, rozmiar artefaktów, ilość kodu klienckiego dla każdej istotnej trasy, rozmiar transferu wyszukiwarki i trafność wyników, czas do uzyskania gotowości kontrolek, zachowanie przy nawigacji klawiaturą oraz nakład pracy potrzebny do odtworzenia kompilacji. Przetestuj wybraną ścieżkę hostingu i eksportu na treściach o ograniczonym dostępie, tam gdzie ma to zastosowanie.

Te pomiary stanowią dowody wspierające decyzję, a nie uniwersalne rankingi. Lokalny indeks zamienia zależność od usługi zewnętrznej na generowanie artefaktów i pobieranie danych przez klienta. Własna wyspa daje kontrolę, ale tworzy także kod wymagający utrzymania. Współdzielony kompilator ogranicza duplikację transformacji, jednak każdy eksportowany format nadal wymaga walidacji.

## Zobacz też {#see-also}

- [Architektura i granice weryfikacji](./architecture.md)
- [Porównanie inżynierskie](./comparison.md)
- [Działająca prezentacja](./showcase.md)
- [Tworzenie treści](./authoring.md)
- [Framework aplikacji Titan](../titan/overview.md)
