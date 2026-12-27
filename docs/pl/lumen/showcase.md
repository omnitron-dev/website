---
id: "pl/lumen/showcase"
slug: "/pl/docs/lumen/showcase"
title: "Prezentacja możliwości Lumen"
description: "Wypróbuj działające przykłady Lumen i zobacz, które elementy są renderowane podczas budowania, a które działają w przeglądarce."
locale: "pl"
canonicalId: "lumen/showcase"
canonicalSha256: "0f2d055460d110e3"
---

# Prezentacja możliwości Lumen {#lumen-showcase}

Te przykłady działają bezpośrednio w tej publikacji Lumen. Każdy z nich ma jasno określoną granicę: nawigację po dokumencie, stan w przeglądarce lub odizolowany worker. Demonstrują one działanie komponentów i ich integrację, a nie sterowanie wdrożoną instancją Omnitron.

## Prześledź potok publikacji {#follow-the-publishing-pipeline}

Otwórz [interaktywne omówienie architektury](./architecture.md#explore-the-pipeline). Jego sześć etapów prezentuje rzeczywiste, przechwycone wyniki API dla dwóch dokumentów: sparsowane węzły, rozwiązane kotwice, zakończone powodzeniem i niepowodzeniem uruchomienia bramek, projekcję anonimową oraz artefakty publikacji. Ostatni etap dodaje działający komponent React z jawnym przełącznikiem trybu statycznego i interaktywnego.

Jest to model objaśniający oparty na powtarzalnych zestawach danych testowych. Nie udaje on kompilacji witryny w przeglądarce. Użyj opcji **Missing target**, aby sprawdzić rzeczywistą diagnostykę, i porównaj widoki **HTML**, **Markdown**, **Search** oraz **Agent index**, aby zobaczyć granice generowanych wyników.

## Nawiguj po małym dokumencie {#navigate-a-small-document}

Wybierz **Prepare** lub **Verify**, albo użyj przycisku, aby przełączać się między nimi. Wybrana sekcja to stan Reacta wewnątrz komponentów `DocLayout` i `DocSidebar` z Prism. Jest to działający podgląd komponentu; nie zmienia on trasy w witrynie. Otaczający pasek boczny i linki na stronie stanowią rzeczywistą nawigację witryny.

<PrismExample example="doc-layout" hydrate="visible" locale="pl" />

Panel kodu źródłowego przykładu wyświetla ten sam moduł TSX, który renderuje podgląd. Przycisk resetowania ponownie montuje komponent. To powiązanie między implementacją a wyświetlanym kodem jest częścią wrappera przykładów w witrynie, wykorzystującego `ComponentExample` z Prism.

## Edytuj lokalny dokument {#edit-a-local-document}

Zmień tekst w edytorze i wybierz **Save snapshot**. Rozwiń **Saved Markdown**, aby podejrzeć przechwycone źródło. Aktualizuje to wyłącznie pamięć przeglądarki: przeładowanie strony powoduje odrzucenie zmian i nie jest wywoływana żadna usługa dokumentów.

<PrismExample example="research-editor" hydrate="visible" locale="pl" />

Komponent `ResearchEditor` z Prism emituje migawkę źródła. Produkcyjna aplikacja do tworzenia treści może podłączyć tę wartość do usługi Titan-Lumen obsługującej rewizje, ale musi zapewnić uwierzytelnianie, przechowywanie danych i obsługę konfliktów. Zdanie o czasie wykonania widoczne w podglądzie to tekst przykładowy, a nie pomiar wydajności.

## Wykonaj ograniczone obliczenia {#execute-a-bounded-computation}

Zmień mnożnik lub tablicę, a następnie uruchom wyrażenie. Wynik jest generowany przez świeże uruchomienie QuickJS w workerze przeglądarki. Nie jest to wcześniej zapisany rezultat. Przykład nie otrzymuje dostępu do DOM, sieci, systemu plików ani poświadczeń hosta.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Błąd składni pojawia się w obszarze wyniku. Kolejne uruchomienie rozpoczyna nowe wykonanie. Ten playground demonstruje obliczenia w JavaScript; nie importuje SDK Omnitron ani nie wywołuje zdalnej usługi.

## Czytaj jeden dokument w różnych formatach {#read-one-document-in-several-formats}

Poniższe zakładki są dyrektywami dokumentów Lumen. Ich treść znajduje się w statycznym kodzie HTML; zachowanie w przeglądarce dodaje wybór zakładki i nawigację klawiaturą. Użyj klawiszy strzałek, aby przełączać zakładki, lub klawiszy Home i End, aby przejść na początek albo na koniec.

:::tabs{label="Sprawdź jeden dokument Lumen"}
:::tab{label="HTML" value="html"}
Przeczytaj [architekturę](./architecture.md) wraz z jej nagłówkami, tabelami i nawigacją.
:::
:::tab{label="Markdown" value="markdown"}
Otwórz [lustrzaną wersję Markdown architektury](/pl/docs/lumen/architecture.md) i sprawdź ten sam publiczny tekst.
:::
:::tab{label="Indeks agentów" value="agents"}
Użyj [indeksu agentów](https://omnitron.dev/llms.txt), aby odkrywać dokumenty bez scrapowania nawigacji.
:::
:::

## Przeszukaj tę publikację {#search-this-publication}

Otwórz kontrolkę wyszukiwania w nagłówku i wyszukaj **Lumen architecture**. Przejdź z wyniku do właściwego dokumentu. Klient ładuje zasoby Pagefind z opublikowanego wyniku tej witryny; nie jest zaangażowana żadna usługa wyszukiwania Titan. [Indeks API](../reference/api-index.mdx) to osobny interaktywny widok nad wygenerowanym spisem symboli, z filtrami pakietów i ścieżek importu.

Wyszukiwanie i filtrowanie odpowiadają na różne pytania. Wyszukiwanie pełnotekstowe odnajduje wyjaśnienie; indeks API wskazuje publiczny eksport. Żadne z nich nie potwierdza, że opisane zachowanie w czasie wykonywania zostało przetestowane.

## Sprawdź granice renderowania {#inspect-rendering-boundaries}

[Przewodnik tworzenia dokumentacji](./authoring.md) zawiera rzeczywisty diagram Mermaid renderowany w przeglądarce, wynik KaTeX wygenerowany w czasie budowania oraz zapytanie o typy Twoslash. Porównaj ich początkowy kod HTML ze stanem po aktywacji. Zapasowy kod źródłowy diagramu, złożone równanie w HTML i adnotacja wygenerowana przez kompilator odzwierciedlają różne etapy potoku.

Aby poznać szczegóły implementacji, zobacz [budowanie tej witryny](./this-site.md). Informacje o obsługiwanej składni i rejestracji znajdziesz w [tworzeniu dokumentacji](./authoring.md). Te demonstracje korzystają z istniejącego motywu Prism oraz środowiska uruchomieniowego wysp Lumen tej witryny; nie dodają one osobnego frameworka aplikacji.

## Zobacz także {#see-also}

- [Architektura](./architecture.md)
- [Przykłady tworzenia dokumentacji](./authoring.md)
- [Przypadki użycia](./use-cases.md)
- [Porównanie inżynierskie](./comparison.md)
- [Implementacja tej witryny](./this-site.md)
