---
id: "pl/lumen/showcase"
slug: "/pl/docs/lumen/showcase"
title: "Prezentacja Lumen"
description: "Wypróbuj działające przykłady Lumen i zobacz, które elementy renderują się podczas budowania, a które działają w przeglądarce."
locale: "pl"
canonicalId: "lumen/showcase"
canonicalSha256: "e2c20773cc58775f"
---

# Prezentacja Lumen {#lumen-showcase}

Te przykłady działają wewnątrz tej publikacji Lumen. Każdy z nich ma wyraźnie określoną granicę działania: nawigację po dokumencie, stan w przeglądarce lub odizolowany worker. Demonstrują one komponenty oraz integrację, a nie sterowanie wdrożoną instancją Omnitron.

## Prześledź potok publikacji {#follow-the-publishing-pipeline}

Otwórz [interaktywne omówienie architektury](./architecture.md#explore-the-pipeline). Jego sześć etapów prezentuje rzeczywiste, przechwycone wyniki API dla dwóch dokumentów: sparsowane węzły, rozwiązane kotwice, pomyślne i nieudane przebiegi bramek, anonimową projekcję oraz artefakty publikacji. Ostatni etap dodaje działającą kontrolkę React z jawnym przełącznikiem między trybem statycznym a interaktywnym.

Jest to model wyjaśniający z odtwarzalnymi danymi testowymi (fixtures). Nie udaje on kompilacji witryny w przeglądarce. Użyj opcji **Missing target**, aby sprawdzić rzeczywistą diagnostykę, oraz porównaj **HTML**, **Markdown**, **Search** i **Agent index**, aby zobaczyć granice poszczególnych formatów wyjściowych.

## Nawigacja po małym dokumencie {#navigate-a-small-document}

Wybierz **Prepare** lub **Verify** albo użyj przycisku, aby przełączać się między nimi. Wybrana sekcja to stan Reacta wewnątrz komponentów `DocLayout` i `DocSidebar` z pakietu Prism. Jest to działający podgląd komponentu — nie zmienia on ścieżki (route) witryny. Otaczający go pasek boczny oraz linki na stronie stanowią rzeczywistą nawigację witryny.

<PrismExample example="doc-layout" hydrate="visible" locale="pl" />

Panel kodu źródłowego w przykładzie wyświetla ten sam moduł TSX, który renderuje podgląd. Przycisk Reset ponownie montuje komponent. To powiązanie między implementacją a wyświetlanym kodem jest częścią wrappera przykładów w tej witrynie i korzysta z komponentu `ComponentExample` z pakietu Lumen UI (`@omnitron-dev/lumen-ui/blocks`).

## Edycja lokalnego dokumentu {#edit-a-local-document}

Zmień tekst w edytorze i wybierz **Save snapshot**. Rozwiń **Saved Markdown**, aby podejrzeć przechwycone źródło. Operacja aktualizuje wyłącznie pamięć przeglądarki: przeładowanie strony powoduje odrzucenie zmian i nie wywołuje żadnej usługi dokumentów.

<PrismExample example="research-editor" hydrate="visible" locale="pl" />

Komponent `ResearchEditor` z pakietu Prism emituje migawkę źródła. Produkcyjna aplikacja do tworzenia treści może podłączyć tę wartość do usługi Titan-Lumen obsługującej wersjonowanie, jednak musi samodzielnie zapewnić uwierzytelnianie, warstwę składowania oraz obsługę konfliktów. Zdanie dotyczące czasu w podglądzie jest tekstem przykładowym, a nie pomiarem wydajności.

## Wykonywanie ograniczonych obliczeń {#execute-a-bounded-computation}

Zmień mnożnik lub tablicę, a następnie uruchom wyrażenie. Wynik jest generowany przez nowe uruchomienie silnika QuickJS w workerze przeglądarki — nie jest to wcześniej zapisana odpowiedź. Przykład nie ma dostępu do drzewa DOM, sieci, systemu plików ani poświadczeń hosta.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Błąd składniowy pojawia się w obszarze wyników. Kolejne uruchomienie rozpoczyna nowe wykonanie. Ten playground demonstruje obliczenia w języku JavaScript; nie importuje Omnitron SDK ani nie wywołuje żadnej zdalnej usługi.

## Odczyt jednego dokumentu w różnych formatach {#read-one-document-in-several-formats}

Poniższe karty są dyrektywami dokumentu Lumen. Ich zawartość znajduje się w statycznym kodzie HTML, a kod w przeglądarce dodaje możliwość wyboru oraz nawigację z klawiatury. Użyj klawiszy strzałek, aby przełączać karty, lub klawiszy Home i End, aby przejść na początek lub koniec.

:::tabs{label="Zbadaj jeden dokument Lumen"}
:::tab{label="HTML" value="html"}
Przeczytaj [architekturę](./architecture.md) wraz z jej nagłówkami, tabelami i nawigacją.
:::
:::tab{label="Markdown" value="markdown"}
Otwórz [kopię Markdown architektury](/pl/docs/lumen/architecture.md) i przejrzyj ten sam publiczny tekst.
:::
:::tab{label="Indeks agentów" value="agents"}
Użyj [indeksu agentów](https://omnitron.dev/llms.txt), aby odkrywać dokumenty bez scrapowania nawigacji.
:::
:::

## Wyszukiwanie w tej publikacji {#search-this-publication}

Otwórz kontrolkę wyszukiwania w nagłówku i wyszukaj **Architektura Lumen**. Przejdź z wyników do właściwego dokumentu. Klient ładuje zasoby Pagefind z opublikowanych plików tej witryny — nie jest tu zaangażowana żadna usługa wyszukiwania Titan. [Indeks API](../reference/api-index.mdx) to osobny interaktywny widok oparty na wygenerowanym wykazie symboli, wyposażony w filtry pakietów i ścieżek importu.

Wyszukiwanie i filtrowanie odpowiadają na różne pytania. Wyszukiwanie pełnotekstowe pozwala znaleźć wyjaśnienie, natomiast indeks API wskazuje publiczny eksport. Żadne z nich nie dowodzi, że opisywane zachowanie w czasie wykonywania zostało przetestowane.

## Inspekcja granic renderowania {#inspect-rendering-boundaries}

[Przewodnik tworzenia treści](./authoring.md) zawiera rzeczywisty diagram Mermaid renderowany w przeglądarce, wynik KaTeX wygenerowany podczas budowania oraz zapytanie o typy Twoslash. Porównaj ich początkowy kod HTML ze stanem po aktywacji. Zapasowy kod źródłowy diagramu, złożony kod HTML równania oraz adnotacja wygenerowana przez kompilator odzwierciedlają różne etapy potoku.

Szczegóły implementacji znajdziesz w opisie [budowania tej witryny](./this-site.md). Obsługiwaną składnię oraz rejestrację opisuje dokument [tworzenia treści](./authoring.md). Te prezentacje korzystają z istniejącego motywu Prism witryny oraz środowiska uruchomieniowego wysp Lumen i nie dodają osobnego frameworka aplikacyjnego.

## Zobacz też {#see-also}

- [Architektura](./architecture.md)
- [Przykłady tworzenia treści](./authoring.md)
- [Przypadki użycia](./use-cases.md)
- [Porównanie inżynierskie](./comparison.md)
- [Implementacja tej witryny](./this-site.md)
