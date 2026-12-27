---
id: "pl/lumen/comparison"
slug: "/pl/docs/lumen/comparison"
title: "Porównanie inżynieryjne systemu Lumen"
description: "Porównanie systemu Lumen z innymi systemami dokumentacji pod kątem modelu tworzenia treści, renderowania, wyszukiwania i wymagań publikacji."
locale: "pl"
canonicalId: "lumen/comparison"
canonicalSha256: "218e16b3a5c8c91e"
---

# Porównanie inżynieryjne systemu Lumen {#lumen-engineering-comparison}

Lumen to kompilator dokumentów, wydawca statyczny oraz opcjonalna integracja usługowa w ramach Omnitron. Sensowne porównanie go z innymi narzędziami dotyczy tego, co się uruchamia, co mogą wyrazić autorzy, dokąd trafiają dane i co zespół musi utrzymywać. Podobne funkcje nie oznaczają wspólnego pochodzenia ani zależności architektonicznej.

Niniejsze porównanie opiera się na zaimplementowanych granicach pakietów Lumen oraz podlinkowanej oficjalnej dokumentacji pozostałych systemów. Nie tworzy rankingu niezmierzonej szybkości, rozmiaru paczki (bundle size) ani bezpieczeństwa. Nazwa Docusaurus odnosi się do udokumentowanej rodziny 3.x; pozostałe nazwy identyfikują projekty, a nie konkretne twierdzenia o ich najnowszym wydaniu.

## Jak czytać to porównanie {#how-to-read-the-comparison}

**Zaimplementowane** oznacza, że istniejący mechanizm można zidentyfikować w publicznych punktach wejścia i implementacji Lumen. **Integracja** oznacza, że aplikacja hostująca musi go złożyć, skonfigurować lub zweryfikować. **Brakujący przepływ pracy** oznacza, że obecna konfiguracja i CLI systemu Lumen nie zapewniają pełnej funkcji end-to-end. Znajoma nazwa typu lub pole konfiguracji nie zamienia zadania integracyjnego w gotowy przepływ pracy.

| Kryterium | Obecna granica Lumen |
| --- | --- |
| Renderowanie i wyspy | **Zaimplementowane:** statyczny HTML oraz zarejestrowane wyspy Reacta w ramach współdzielonego kontekstu, z wyzwalaczami load/idle/visible/interaction |
| Tworzenie i walidacja treści | **Zaimplementowane:** AST Markdown/PDX, literałowe propsy widżetów, weryfikacja tras/linków/kotwic oraz konfigurowalne bramki. **Integracja:** przegląd zachowania i kompilacja importujących przykładów |
| Typowanie | **Zaimplementowane:** typowane AST/konfiguracja, publiczne unie identyfikatorów oraz opcjonalny Twoslash. **Ograniczenie:** bloki kodu nie są automatycznie sprawdzane pod kątem typów względem zainstalowanych pakietów SDK |
| Wyszukiwanie i prywatność | **Zaimplementowane:** lokalny wynik Pagefind budowany z publicznej projekcji. **Integracja:** reguły dostępu po stronie hosta, polityka cache i ewentualni dodatkowi dostawcy |
| Lokalizacja i wersjonowanie | **Zaimplementowane:** metadane lokalizacji i sprawdzanie aktualności tłumaczeń. **Brakujący przepływ pracy:** automatyczny routing lokalizacji/wersji, migawki wydań i selektory. **Od wersji 0.4.13:** Pagefind indeksuje każdy dokument pod jego kanoniczną lokalizacją. Wyszukiwanie serwerowe nie wymusza jeszcze swojej opcji lokalizacji |
| Interaktywne demonstracje | **Zaimplementowane:** zarejestrowane komponenty i izolowane wykonywanie w QuickJS. **Integracja:** powiązanie źródła z podglądem, kompatybilność z SSR i testy przeglądarkowe w witrynie |
| Kontrola rozszerzeń | **Zaimplementowane:** własne bramki, zaufany układ (layout), rejestr wysp oraz oddzielne API parsera i renderera. **Integracja:** utrzymanie i kwalifikacja tych rozszerzeń |
| Wdrażanie i materiał dowodowy | **Zaimplementowane:** publikacja statyczna oraz oddzielne eksporty PDF/typów. **Integracja:** hosting, uwierzytelnione usługi Titan, powtarzalna instalacja zależności i weryfikacja artefaktów |

[Przewodnik po architekturze](./architecture.md) wskazuje granice źródłowe stojące za tymi stwierdzeniami. [Prezentacja możliwości](./showcase.md) pokazuje rzeczywiste interakcje zamiast samych etykiet możliwości.

## Modele renderowania i komponentów {#rendering-and-component-models}

| System | Model dokumentu i renderowania | Konsekwencje dla interaktywnej dokumentacji referencyjnej |
| --- | --- | --- |
| Lumen | Typowane drzewo Markdown/PDX, publikacja statyczna, jawny rejestr wysp Reacta | Autorzy przekazują dane do zatwierdzonych komponentów; witryna jest właścicielem kodu komponentów i ich aktywacji |
| Docusaurus 3 | MDX kompiluje się do komponentów Reacta; wtyczki Node i motyw Reacta komunikują się przez potok budowania | Aplikacja dokumentacyjna w Reactcie z zakresem komponentów MDX i dostosowywaniem motywu. [MDX](https://docusaurus.io/docs/markdown-features/react), [architektura](https://docusaurus.io/docs/advanced/architecture) |
| Astro Starlight | Astro domyślnie renderuje komponenty do HTML; dyrektywy `client:*` włączają zachowanie po stronie przeglądarki | Bezpośrednie dopasowanie dla głównie statycznych dokumentów z wybranymi regionami interaktywnymi, w tym z Reactem poprzez odpowiednią integrację. [Wyspy Astro](https://docs.astro.build/en/concepts/islands/) |
| Fumadocs | Źródła treści zasilają Core i UI; Fumadocs MDX przekształca dokumenty w komponenty Reacta i dane ustrukturyzowane | Składanie dokumentacji w wybranym frameworku Reacta. Obecna dokumentacja oferuje więcej niż tylko integrację z Next.js. [Wprowadzenie](https://www.fumadocs.dev/docs), [MDX](https://www.fumadocs.dev/docs/mdx) |
| VitePress | Markdown jest przetwarzany jako komponent jednoplikowy Vue; statyczne regiony są usuwane z początkowego JavaScriptu strony i pomijane podczas hydracji | Wykorzystanie komponentów Vue i logiki na stronie z zachowaniem kompatybilności z SSR. Wyspy Reacta nie są jego udokumentowanym modelem komponentów. [Vue w Markdownie](https://vitepress.dev/guide/using-vue) |
| Rspress | Statyczna dokumentacja oparta na Rspack z Reactem i MDX | Użycie komponentów Reacta w dokumentach oraz dostarczonego modelu rozszerzeń motywu i budowania. [Wprowadzenie](https://rspress.rs/guide/start/introduction) |
| Mintlify | Strony MDX mogą zawierać własne komponenty JSX/TSX i stan po stronie klienta | Udokumentowane środowisko komponentów ma ograniczenia: wstrzykiwane hooki, skonfigurowane pakiety firm trzecich, brak eksportów domyślnych, brak dynamicznych importów i `React.lazy`. [Komponenty React](https://www.mintlify.com/docs/customize/react-components) |
| Quarto | Markdown i wykonywalne komórki kodu generują dokumenty oraz witryny | Główny przepływ tworzenia treści łączy narrację z obliczeniami; należy korzystać z mechanizmów interaktywnego wyjścia dla wybranego języka/środowiska uruchomieniowego. [Opcje wykonywania](https://quarto.org/docs/computations/execution-options.html), [witryny](https://quarto.org/docs/websites/) |
| MyST | MyST Markdown i notatniki tworzą ustrukturyzowany model dokumentu; motywy webowe zapewniają doświadczenie czytania książki lub artykułu | Warto ocenić komponowanie dokumentów naukowych oraz ponowne wykorzystanie notatników obok dostosowywania motywu. Dotyczy to CLI MyST, a nie samego oddzielnego parsera Sphinx. [Przegląd](https://mystmd.org/guide), [motywy](https://mystmd.org/guide/website-templates) |

Zarówno Lumen, jak i Astro udostępniają jawne granice aktywacji, jednak są to odrębne implementacje o różnych interfejsach konfiguracji i rozszerzania. Współdzielony kontekst Reacta w Lumen ma znaczenie, gdy kilka kontrolek Prism potrzebuje tego samego motywu lub providera. Udokumentowany model Astro obsługuje również niezależne komponenty oraz wiele frameworków UI. Żadna z tych obserwacji nie przesądza o uniwersalnym wyniku wydajnościowym.

## Tworzenie treści, walidacja i typowanie {#authoring-validation-and-typing}

Źródło dokumentu w Lumen to dane ustrukturyzowane. PDX dopuszcza literałowe propsy dla zarejestrowanych widżetów, podczas gdy ich zaufana implementacja znajduje się w zwykłym module TypeScript. Zawęża to zakres kodu możliwego do wykonania z poziomu dokumentu, co oznacza również, że dowolne importy MDX i wyrażenia JavaScript nie są tu gotową do użycia funkcją autorską. Bramki CLI obejmują zdefiniowane relacje oraz wybrane kontrakty źródłowe; `codeExamplesGate` nie kompiluje fragmentów kodu. Zobacz [co potwierdzają weryfikacje](./architecture.md#what-checks-prove).

Docusaurus i Rspress stawiają tworzenie treści w React/MDX w centrum. Docusaurus obsługuje importy i globalny zakres komponentów; Rspress dokumentuje Markdown, MDX i komponenty Reacta jako część swojego modelu autorskiego. Jest to przydatne, gdy autorzy utrzymują kod UI obok tekstu. Integracja nadal musi określać, w jaki sposób importowany kod ma być sprawdzany pod kątem typów i testowany. [Docusaurus MDX](https://docusaurus.io/docs/markdown-features/react), [przewodnik Rspress](https://rspress.rs/guide/start/introduction).

Starlight akceptuje Markdown z wymaganymi metadanymi strony oraz oferuje MDX lub Markdoc z ich odpowiednią składnią. Jego katalog wtyczek osobno wskazuje społecznościowy walidator linków oraz integrację z TypeDoc. Nie należy utożsamiać metadanych zgodnych ze schematem z poprawnością źródeł lub API. [Tworzenie treści](https://starlight.astro.build/guides/authoring-content/), [wtyczki](https://starlight.astro.build/resources/plugins/).

Fumadocs MDX dostarcza typowane kolekcje treści. Schematy kolekcji walidują frontmatter lub metadane, w tym za pomocą walidatorów kompatybilnych ze Standard Schema. To użyteczne rozróżnienie względem samego typowania konfiguracji witryny. Nadal jednak nie potwierdza to, że przykład kodu działa zgodnie z opisem. [MDX](https://www.fumadocs.dev/docs/mdx), [schematy kolekcji](https://www.fumadocs.dev/docs/mdx/collections).

Kompilacja Vue w VitePress pozwala na użycie wyrażeń szablonowych, dyrektyw i logiki komponentów w Markdownie. Mintlify obsługuje wielokrotnego użytku komponenty Reacta w ramach swoich udokumentowanych ograniczeń MDX. W obu przypadkach należy przetestować konkretne funkcje autorskie i zależności wymagane przez przykłady, zamiast zakładać nieograniczoną obsługę JavaScriptu. [VitePress](https://vitepress.dev/guide/using-vue), [Mintlify](https://www.mintlify.com/docs/customize/react-components).

Wykonywalne komórki Quarto udostępniają kontrolę nad ewaluacją i wyjściem. Naukowe tworzenie treści w MyST obejmuje ustrukturyzowane metadane, cytowania i odsyłacze krzyżowe. Są one cenne, gdy publikacja wymaga zapisu obliczeniowego lub akademickiego. Lumen oferuje obiekty matematyczne, obsługę KaTeX i eksport do Typst, ale nie ma wbudowanego potoku Jupyter/Knitr ani asystenta dowodzenia. [Wykonywanie w Quarto](https://quarto.org/docs/computations/execution-options.html), [dokumenty naukowe MyST](https://mystmd.org/guide/quickstart-myst-documents).

W każdym systemie należy rozdzielić cztery weryfikacje: składnię dokumentu, schemat metadanych, kompilację przykładu oraz zachowanie przykładu. Deklaracje TypeScript dla biblioteki nie zapewniają automatycznie wszystkich czterech. Dobra próba wdrożeniowa obejmuje celowo zepsuty link, nieprawidłowe pole, błędny import oraz niepoprawną asercję, a następnie odnotowuje, która warstwa wychwytuje każdy z tych błędów.

## Wyszukiwanie i prywatność {#search-and-privacy}

| System | Udokumentowana ścieżka wyszukiwania | Decyzja do zweryfikowania |
| --- | --- | --- |
| Lumen | Indeks i zasoby Pagefind zbudowane z anonimowej projekcji | Przetestuj trafność, pobieranie fragmentów (shardów) i każdy opublikowany eksport; uwierzytelnione wyszukiwanie serwerowe to odrębna ścieżka |
| Docusaurus 3 | Algolia DocSearch, Typesense, społecznościowe wtyczki wyszukiwania lokalnego lub własny komponent wyszukiwania | Wybierz dostawcę świadomie; rozwiązanie nie jest z natury ograniczone do SaaS. [Wyszukiwanie](https://docusaurus.io/docs/search) |
| Starlight | Domyślnie Pagefind; opcjonalna wtyczka Algolia DocSearch | Lokalne indeksowanie jest tu już standardową opcją. [Wyszukiwanie w witrynie](https://starlight.astro.build/guides/site-search/) |
| Fumadocs | Wbudowane wyszukiwanie serwerowe lub statycznie wyeksportowany indeks używany przez statycznego klienta; dostępne są też inne rozwiązania | Tryb statyczny pobiera wyeksportowany indeks, więc rozmiar korpusu wpływa na koszt po stronie klienta. [Wbudowane wyszukiwanie](https://www.fumadocs.dev/docs/headless/search/orama) |
| VitePress | MiniSearch w przeglądarce z lokalnym dostawcą; Algolia i inne integracje stanowią alternatywę | Oceń tokenizację, trafność i rozmiar pobieranego indeksu. [Wyszukiwanie](https://vitepress.dev/reference/default-theme-search) |
| Rspress | Wbudowane wyszukiwanie pełnotekstowe wykorzystujące FlexSearch | Sprawdź wyemitowany indeks oraz ewentualne własne rozszerzenie wyszukiwania. [Wprowadzenie](https://rspress.rs/guide/start/introduction) |
| Mintlify | Zarządzane wyszukiwanie dokumentacji z konfigurowalnym rankingiem, wykluczaniem i prezentacją wyników | Zweryfikuj konfigurację usługi i reguły dostępu. Wykluczenie strony z wyszukiwania nie czyni jej niedostępną. [Wyszukiwanie](https://www.mintlify.com/docs/optimize/search) |
| Quarto | Domyślnie lokalnie budowany indeks pełnotekstowy; opcjonalnie hostowana Algolia | Oceń dostarczanie lokalnego indeksu lub wybraną usługę zewnętrzną. [Wyszukiwanie w witrynie](https://quarto.org/docs/websites/website-search.html) |
| MyST | Zachowanie wyszukiwania należy do wybranej witryny/motywu oraz wdrożenia | Zbadaj ruch sieciowy w konkretnym wdrożeniu; niniejsze porównanie nie stawia niepopartej tezy, jakoby każdy motyw MyST używał określonego lokalnego silnika. [Motywy](https://mystmd.org/guide/website-templates), [wdrożenie](https://mystmd.org/guide/deployment) |

Lokalny indeks może utrzymywać przetwarzanie zapytań w przeglądarce, ale host nadal dostarcza strony i zasoby. Analityka, własne komponenty i zewnętrzni dostawcy mogą generować dodatkowy ruch sieciowy. Z drugiej strony usługę wyszukiwania można utrzymywać samodzielnie (self-hosting). Przeanalizuj rzeczywiste żądania i granice wdrożenia; ani „statyczność”, ani „lokalne wyszukiwanie” nie dowodzą poufności wszystkich treści.

## Lokalizacje i wersje {#locales-and-versions}

| System | Ustalony przepływ pracy lub granica integracji |
| --- | --- |
| Lumen | Istnieją pola lokalizacji oraz diagnostyka nieaktualnych tłumaczeń. Trasy dla poszczególnych lokalizacji, przetłumaczony interfejs użytkownika, migawki wersji i selektory wymagają implementacji po stronie aplikacji. Należy zweryfikować obsługę języków w zainstalowanym Pagefind; opcja lokalizacji dla wyszukiwania serwerowego nie jest jeszcze egzekwowana |
| Docusaurus 3 | Wbudowane konwencje plików tłumaczeń oraz wersjonowane migawki dokumentów i pasków bocznych. [i18n](https://docusaurus.io/docs/i18n/introduction), [wersjonowanie](https://docusaurus.io/docs/versioning) |
| Starlight | Wbudowany routing wielojęzyczny, treść zapasowa (fallback) i obsługa RTL. Oficjalny katalog wymienia wersjonowanie dokumentacji jako wtyczkę społecznościową. [i18n](https://starlight.astro.build/guides/i18n/), [wtyczki](https://starlight.astro.build/resources/plugins/) |
| Fumadocs | Internacjonalizacja (i18n) dokumentacji współpracuje z frameworkiem hostującym; wersjonowane katalogi główne mogą współdzielić witrynę albo poszczególne wersje mogą korzystać z oddzielnych wdrożeń. [integracja i18n](https://www.fumadocs.dev/docs/next/internationalization), [nawigacja między wersjami](https://www.fumadocs.dev/docs/next/navigation) |
| VitePress | Udokumentowano katalogi lokalizacji oraz konfigurację specyficzną dla danej lokalizacji. Strategię wdrażania i nawigacji dla wersji wydań należy wybrać i zweryfikować osobno. [Internacjonalizacja](https://vitepress.dev/guide/i18n) |
| Rspress | Konfiguracja języków oraz dokumenty i nawigacja przypisane do języka; konfiguracja wielu wersji i katalogi wersji w domyślnym motywie. [i18n](https://rspress.rs/guide/basic/i18n), [wiele wersji](https://rspress.rs/guide/basic/multi-version) |
| Mintlify | Grupy nawigacyjne obsługują selektory wersji oraz organizację językową. Cykl życia treści i proces tłumaczenia nadal wymagają własnej polityki redakcyjnej. [Nawigacja](https://www.mintlify.com/docs/organize/navigation) |
| Quarto / MyST | Zacznij od struktury publikacji i hostingu, a następnie zweryfikuj wymagane adresy URL dla lokalizacji i wersji, selektory oraz eksporty. Przytoczone tutaj źródła dotyczące witryn i motywów nie ustanawiają równoważnego, gotowego przepływu pracy dla wersjonowania SDK. [Witryny Quarto](https://quarto.org/docs/websites/), [wdrożenie MyST](https://mystmd.org/guide/deployment) |

Metadane tłumaczeń, przetłumaczone etykiety interfejsu, routing lokalizacji oraz obsługa języków w wyszukiwarce to odrębne funkcje. Podobnie lista rozwijana łącząca dwa buildy to co innego niż tworzenie i utrzymywanie migawek wydań. W ramach próby warto uwzględnić stare linki bezpośrednie (deep links), brakujące tłumaczenia oraz nawigację między wersjami.

## Kontrola nad rozszerzeniami, wdrożenie i koszt weryfikacji {#extension-control-deployment-and-evidence-cost}

| Wybór | Co kontroluje zespół | Prace do uwzględnienia |
| --- | --- | --- |
| Lumen | Interfejsy API parsera i transformacji, bramki jakości korpusu, zaufany układ React i wyspy; statyczny wynik lub opcjonalne usługi Titan | Utrzymywanie rozszerzeń; testowanie każdego eksportu i każdej interakcji; jawna konfiguracja uwierzytelnionego hostingu oraz usług działających na żywo |
| Docusaurus 3 | Cykl życia wtyczek Node, motyw oraz komponenty React/MDX | Kwalifikacja zmian we wtyczkach i motywie oraz treści w obsługiwanych wersjach. [Architektura](https://docusaurus.io/docs/advanced/architecture) |
| Starlight | Integracja z Astro, nadpisania interfejsu UI oraz oficjalne i społecznościowe wtyczki | Weryfikacja wybranych wtyczek oraz integracji wysp i frameworków. [Model wtyczek](https://starlight.astro.build/resources/plugins/), [wyspy](https://docs.astro.build/en/concepts/islands/) |
| Fumadocs | Podstawowe narzędzia, interfejs UI oraz źródła treści w ramach wybranego frameworka | Utrzymanie routingu i renderowania po stronie własnego frameworka, schematów źródeł oraz wdrożenia wyszukiwarki. [Wprowadzenie](https://www.fumadocs.dev/docs), [wyszukiwanie](https://www.fumadocs.dev/docs/headless/search/orama) |
| VitePress / Rspress | Kod dokumentacji w Vue lub React, konfiguracja motywu oraz rozszerzenia procesu budowania | Utrzymanie wybranego ekosystemu komponentów oraz weryfikacja SSR, wyszukiwania i niestandardowych integracji. [VitePress](https://vitepress.dev/guide/using-vue), [Rspress](https://rspress.rs/guide/start/introduction) |
| Mintlify | Treść repozytorium, udokumentowane rozszerzenia komponentów oraz zarządzane ustawienia projektu | Przegląd ograniczeń platformy i konfiguracji usługi; przewodnik szybkiego startu korzysta z zarządzanego wdrożenia oraz repozytorium Git lub edytora webowego. Nie oznacza to, że każda inna opcja eksportu lub hostingu jest niedostępna. [Szybki start](https://www.mintlify.com/docs/quickstart), [komponenty](https://www.mintlify.com/docs/customize/react-components) |
| Quarto | Źródła dokumentów, opcje wykonywania oraz wynik publikacji | Odtwarzanie środowisk językowych i generowanych wyników; wspierany jest hosting statycznych witryn. [Wykonywanie](https://quarto.org/docs/computations/execution-options.html), [publikowanie witryny](https://quarto.org/docs/websites/) |
| MyST | Struktura dokumentów, motywy oraz wdrożenie statyczne lub aplikacyjne | Weryfikacja wybranego motywu i ścieżki eksportu; oba tryby wdrożenia mają odmienne zachowanie oraz wymagania operacyjne. [Wdrożenie](https://mystmd.org/guide/deployment) |

Posiadanie własnego rozszerzenia daje kontrolę nad jego zachowaniem, ale też nakłada odpowiedzialność za aktualizacje, dostępność (accessibility) i błędy. Usługa zarządzana przenosi część tej pracy na dostawcę, wprowadza jednak umowę o świadczenie usług. Statyczny build eliminuje konieczność utrzymywania serwera aplikacji do odczytu treści, pozostawiając jednak do utrzymania zależności budowania oraz zasoby klienckie. Żadna z opcji nie usuwa ryzyka związanego z zależnościami ani łańcuchem dostaw.

## Wybór na podstawie małego, działającego korpusu {#choose-with-a-small-working-corpus}

W przypadku portalu SDK w React z ugruntowanymi migawkami wydań i tłumaczeniami w pierwszej kolejności przeanalizuj udokumentowane przepływy pracy Docusaurusa i Rspress. Dla witryny w większości statycznej, z jawnymi wyspami klienckimi i wbudowanym lokalnym wyszukiwaniem, odpowiednim punktem odniesienia jest Starlight. W przypadku dokumentacji osadzonej w aplikacji React oceń kompozycję źródeł i interfejsu UI w Fumadocs. VitePress jest trafnym wyborem, gdy zespół i przykłady korzystają z Vue. Zarządzany przepływ publikacji sprawia, że warto ocenić Mintlify pod kątem wymaganych granic komponentów i danych. Quarto i MyST zasługują na bezpośrednie testy, gdy kluczową rolę odgrywają notatniki, cytowania oraz eksporty naukowe.

Lumen jest wart wypróbowania wtedy, gdy ten sam korpus wymaga walidacji grafu odniesień, projekcji pod kątem odbiorców, wielu formatów eksportu oraz kontrolowanych demonstracji w React w obrębie stosu Omnitron. Jego obecne koszty obejmują zbudowanie przepływów pracy dla lokalizacji i wersji oraz weryfikację przykładów specyficznych dla witryny, sposobu wdrożenia i reguł dostępu. Są to oceny inżynierskie oparte na powyższych mechanizmach, a nie twierdzenia, że którykolwiek system jest najlepszy w każdym scenariuszu.

Użyj jednego reprezentatywnego przewodnika, uszkodzonego odniesienia, przykładu z importem kodu, sekcji z ograniczonym dostępem, przetłumaczonej strony oraz dużego zbioru wyników wyszukiwania. Zbuduj i wdróż je zgodnie z docelową ścieżką każdego z kandydatów. Zapisz powstałe artefakty i nierozwiązane prace integracyjne obok wyników pomiarów. Daje to znacznie bardziej użyteczny zapis decyzji niż samo zliczanie funkcji.

## Zobacz też {#see-also}

- [Architektura i weryfikacja Lumen](./architecture.md)
- [Przypadki użycia i granice wdrożenia](./use-cases.md)
- [Działająca prezentacja możliwości](./showcase.md)
- [Tworzenie treści](./authoring.md)
- [Implementacja tej witryny](./this-site.md)
