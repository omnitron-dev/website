---
sidebar_position: 1
id: "pl/foundations/principles"
slug: "/pl/docs/foundations/principles"
title: "Zasady"
description: "Prywatność, własność, współdzielone kontrakty oraz odpowiedzialna eksploatacja w całym stosie technologicznym."
locale: "pl"
canonicalId: "foundations/principles"
canonicalSha256: "c70e19e0e5eac7e5"
---

# Zasady {#principles}

Omnitron łączy kod aplikacji oraz operacje w jeden system, który możesz
samodzielnie hostować i w pełni kontrolować. Prywatność, bezpieczeństwo i niezawodne
działanie wyznaczają jego granice.

## Utrzymuj jawną własność {#keep-ownership-explicit}

Operator decyduje, gdzie system działa, gdzie przechowywane są jego dane oraz kto
może nim zarządzać. Nie ma żadnej wymaganej płaszczyzny sterowania po stronie dostawcy.
Telemetria operacyjna służy operatorowi poprzez skonfigurowaną pamięć masową oraz połączenia floty.

Dokumentuj połączenia zewnętrzne, oddzielaj uprawnienia aplikacji od uprawnień
operatora oraz zapewniaj widoczność wyników wydań i odzyskiwania. Są to kontrakty
inżynierskie, a nie obietnica, że sam self-hosting automatycznie zabezpiecza system.
Szczegółowy opis tych granic znajduje się w [przewodniku po prywatności i własności](./privacy.md).

## Współdziel kontrakty {#share-contracts}

Klienci Netron mogą kompilować się względem interfejsów usług bez generowania
klienckiego SDK. Przechowuj te typy we współdzielonym pakiecie lub korzystaj
z importów samych typów (type-only imports). Wersjonuj kontrakt, gdy niezależnie
wdrażani wywołujący wymagają odmiennego zachowania.

Sygnatura TypeScript jest ograniczeniem na etapie kompilacji. W czasie wykonania
waliduj dane wejściowe, uwierzytelniaj wywołujących oraz autoryzuj każdą chronioną
operację. Serializacja nie zastępuje tych mechanizmów weryfikacji.

## Komponuj jawnie {#compose-explicitly}

Deklaruj dostawców (providers), importy oraz eksporty w modułach. Używaj tokenów
wstrzykiwania tam, gdzie implementacje mogą się różnić. Konfiguracja oraz logowanie
są domyślnie rejestrowane jako moduły rdzeniowe; dodatkowe możliwości włącza się jawnie (opt-in).

Zależności między modułami wciąż mają znaczenie. Rozproszona blokada wymaga Redisa,
a moduł bazy danych potrzebuje sterownika i aktywnego połączenia. Przeczytaj
[mapę modułów](../titan/modules/module-map.mdx) przed skomponowaniem systemu.

Titan wspiera opcjonalne wykrywanie w systemie plików, jednak jawna rejestracja
modułów ułatwia przegląd i weryfikację zależności startowych.

## Uczyń cykl życia obserwowalnym {#make-lifecycle-observable}

Usługi pozyskują zasoby podczas inicjalizacji i uruchamiania, a następnie zwalniają
je podczas zamykania. Ustawiaj limity czasu (timeouty) i zapewnij bezpieczne zamykanie
dla trwających operacji. Testuj zarówno nieudane uruchomienie i przerwane zamykanie,
jak i ścieżkę pozytywną.

Kolejność zdarzeń opisuje [dokumentacja cyklu życia](../titan/application/lifecycle.md).
Unikaj polegania na dokładnej kolejności przeplatania się niepowiązanych dostawców.

## Oddziel środowisko uruchomieniowe od nadzoru {#separate-runtime-from-supervision}

Aplikacja Titan to zwykły proces. Użyj nadzorcy procesów odpowiedniego dla
Twojego wdrożenia. Dodaj Omnitron, gdy potrzebujesz jego modelu projektu,
zarządzania infrastrukturą, przepływu wydań lub operacji zdalnych.

CLI oraz konsola webowa korzystają z usług RPC demona. Dostęp operacyjny
posiada własną tożsamość i uprawnienia; współdzielenie transportu nie nadaje
każdemu wywołującemu tych samych uprawnień.

## Raportuj, co się wydarzyło {#report-what-happened}

Zwracaj typowane błędy, loguj wystarczający kontekst do diagnozowania awarii
i nie umieszczaj wrażliwych szczegółów w odpowiedziach publicznych. Gotowość (readiness),
pomyślne uruchomienie procesu oraz pomyślne wdrożenie to różne stwierdzenia.
Weryfikuj każde z nich na warstwie, która za nie odpowiada.

Aby poznać praktyki wdrożeniowe, przejdź do sekcji
[Gotowość produkcyjna](../deployment/production-readiness.md).
