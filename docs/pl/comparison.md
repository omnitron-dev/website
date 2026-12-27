---
sidebar_position: 2
id: "pl/comparison"
slug: "/pl/docs/comparison"
title: "Porównanie z alternatywami"
description: "Oceń architekturę Omnitron pod kątem wymagań istniejącej aplikacji."
locale: "pl"
canonicalId: "comparison"
canonicalSha256: "10ab680a08779cda"
---

# Porównanie z alternatywami {#vs-alternatives}

Do porównania stosów technologicznych wykorzystaj wymagania swojej aplikacji. Poniższe kontrakty opisują sam ekosystem Omnitron; nie przesądzają one o pochodzeniu jego projektu ani o historycznych powiązaniach z innymi projektami. Podobne interfejsy API nie stanowią dowodu na zapożyczenie.

Jeśli migrujesz z jednego z tych rozwiązań,
[przewodniki migracji](./titan/migrations) omawiają techniczne
aspekty migracji. Ta strona dotyczy **dopasowania**.

## Ogólny obraz {#the-big-picture}

Omnitron jest zorganizowany wokół wyraźnie rozdzielonych odpowiedzialności:

```mermaid
flowchart TB
  Nexus["Nexus: dependency injection"] --> Titan["Titan: modules and lifecycle"]
  Titan --> Services["Application services"]
  Netron["Netron: typed RPC and transports"] --> Services
  Omnitron["Omnitron: supervision and control plane"] --> Titan
  Client["Application clients"] --> Netron
```

Titan łączy dostawców i hooki cyklu życia aplikacji. Netron udostępnia metody
serwisów poprzez skonfigurowane transporty. Omnitron zarządza procesami aplikacji
i dostarcza operacyjne interfejsy API. Aplikacja Titan może działać bez demona Omnitron.
Zobacz [architekturę](./foundations/architecture.md), aby poznać granice między pakietami.

## vs NestJS {#vs-nestjs}

Oceniając aplikację opartą na NestJS, jawnie zmapuj jej kontrakty na Titan,
zamiast zakładać, że podobnie nazwane dekoratory są ze sobą kompatybilne.

| Obszar | Kontrakt Omnitron | Weryfikacja przed migracją |
| --- | --- | --- |
| Wstrzykiwanie zależności | Tokeny Nexus, dostawcy i zakresy | Widoczność dostawców i kontekst żądania |
| Kompozycja aplikacji | Moduły Titan i fabryki dynamiczne | Kolejność inicjalizacji i zamykania |
| Udostępnianie serwisów | Serwisy Netron i metody publiczne | Kontrakt klienta, transport i uwierzytelnianie |
| Walidacja | Dekoratory walidacji i schematy Titan | Walidacja wejścia/wyjścia i mapowanie błędów |
| Infrastruktura | Opcjonalne [moduły Titan](./titan/modules) | Rzeczywiste opcje, adaptery i odpowiedzialność za połączenia |
| Operacje | Opcjonalny demon Omnitron | Konfiguracja procesów i wymagania wdrożeniowe |

Zestawienie to nie implikuje żadnego rankingu zużycia zasobów ani przepustowości.
Zmierz to samo obciążenie z wykorzystaniem zależności, transportów i ustawień
produkcyjnych, których aplikacja będzie używać docelowo.

### Wybierz NestJS, gdy… {#pick-nestjs-when}

Pozostawienie istniejącej aplikacji NestJS pozwala uniknąć migracji, gdy jej
obecne zachowanie już spełnia wymagania. Przed oszacowaniem kosztów wymiany
zinwentaryzuj jej integracje oraz procedury operacyjne.

### Wybierz Omnitron, gdy… {#pick-omnitron-when}

Rozważ Titan, gdy aplikacja potrzebuje jego kontraktów modułów i DI, modelu
serwisów Netron lub kontroli procesów oferowanej przez Omnitron. Przetestuj
reprezentatywny punkt końcowy oraz ścieżkę uruchamiania i zamykania przed migracją reszty systemu.

→ Migracja: [z NestJS](./titan/migrations/from-nestjs.md)

## vs tRPC {#vs-trpc}

W przypadku projektu korzystającego z tRPC porównaj kontrakt serwisu oraz
wymagania po stronie klienta. Klienci Netron wykorzystują współdzielone interfejsy
serwisów w TypeScript; konfiguracja transportu, uwierzytelnianie i serializacja
pozostają jawnymi elementami aplikacji.

| Obszar | Ścieżka Netron/Titan do oceny |
| --- | --- |
| Kontrakt | Współdzielone interfejsy serwisów i metody publiczne |
| Transporty | Implementacje HTTP, WebSocket, TCP i Unix; zweryfikuj wymagane funkcje na wybranym transporcie |
| Strumieniowanie | Obsługiwane wywołania strumieniowe i zachowanie przy anulowaniu |
| Uwierzytelnianie | Skonfigurowane uwierzytelnianie Netron oraz autoryzacja na poziomie aplikacji |
| Klienci React | Dostawcy, hooki i pamięć podręczna zapytań `netron-react` |
| Kompozycja serwera | Samodzielny Netron lub serwisy zarządzane przez Titan |

Zobacz [Netron](./titan/netron.md) oraz [integrację z Reactem](./frontend/netron/react.md).
Są to decyzje architektoniczne, a nie deklaracja kompatybilności z interfejsami API tRPC.

### Wybierz tRPC, gdy… {#pick-trpc-when}

W istniejącej aplikacji tRPC oceń, czy zmiana granicy RPC rozwiązuje konkretne
wymaganie. W kosztach migracji uwzględnij hooki klienckie, middleware, kontrakty
błędów oraz subskrypcje.

### Wybierz Omnitron, gdy… {#pick-omnitron-when-1}

Rozważ Netron, gdy jego model serwisów lub wymagany transport pasuje do aplikacji.
Dodaj Titan do obsługi DI i zarządzania cyklem życia, a następnie dobierz moduły
infrastrukturalne według zachowań, które implementują. Demon Omnitron jest odrębną decyzją operacyjną.

## vs Fastify / Express / Hono {#vs-fastify--express--hono}

Porównaj kontrakt HTTP potrzebny aplikacji z kontraktem metod serwisowych Netron.
API zorientowane na ścieżki oraz interfejs metod RPC mają różne wymagania
dotyczące klienta, uwierzytelniania i obsługi błędów.

Omnitron nie zakłada przewagi pod względem przepustowości ani rozmiaru paczki
nad tymi projektami. Przed formułowaniem twierdzeń wydajnościowych przeprowadź
powtarzalny benchmark z identycznymi ustawieniami routingu, walidacji, serializacji i połączeń.

### Wybierz serwer HTTP, gdy… {#pick-the-http-server-when}

Zachowaj obecną warstwę HTTP, gdy jej trasy i middleware już realizują wymagany
kontrakt. Uwzględnij zewnętrznych klientów zależnych od ścieżek, kodów statusu,
nagłówków oraz formatów treści.

### Wybierz Omnitron, gdy… {#pick-omnitron-when-2}

Rozważ warstwę serwisów Netron, gdy klienci mogą korzystać z typowanych metod RPC.
Titan może zarządzać dostawcami i cyklem życia serwisu. Niestandardowe zachowania
HTTP przetestuj osobno tam, gdzie aplikacja nadal ich wymaga.

## vs PM2 / systemd / Docker Compose {#vs-pm2--systemd--docker-compose}

Omnitron zapewnia nadzór nad procesami oraz operacyjne interfejsy RPC API. Jego
konfigurację, cykl życia aplikacji i kontrolę dostępu należy ocenić w zestawieniu
z istniejącym menedżerem wdrożeń; podobne zadania w zakresie zarządzania procesami
nie oznaczają wspólnego pochodzenia projektu.

Sprawdź politykę restartów, limity czasu zamykania, przekazywanie zmiennych
środowiskowych, obsługę logów, limity zasobów, trwałość danych i odzyskiwanie po
awariach na docelowej ścieżce wdrożeniowej. Sama obecność opcji w definicji typu
nie gwarantuje jej egzekwowania w czasie wykonania.

### Wybierz PM2, gdy… {#pick-pm2-when}

Jeśli wdrożenie korzysta obecnie z PM2, przed jego zastąpieniem zinwentaryzuj
definicje procesów i zachowanie podczas restartów. Upewnij się, że wdrożenie
w Omnitron zachowuje konkretne gwarancje operacyjne, na których opiera się aplikacja.

### Wybierz systemd, gdy… {#pick-systemd-when}

W przypadku wdrożeń zarządzanych przez systemd uwzględnij kolejność uruchamiania
usług, poświadczenia, uprawnienia oraz polityki na poziomie hosta. Nadzór nad
aplikacją i zarządzanie usługami systemu operacyjnego to odrębne odpowiedzialności,
które mogą współistnieć.

### Wybierz Docker Compose / k8s, gdy… {#pick-docker-compose--k8s-when}

We wdrożeniach kontenerowych zachowaj jawność wymagań dotyczących sieci kontenerów,
wolumenów i orkiestracji. Zweryfikuj, w jaki sposób właściciel procesów Omnitron
i orkiestrator kontenerów współdziałają podczas uruchamiania, restartu oraz zamykania.

### Wybierz Omnitron, gdy… {#pick-omnitron-when-3}

Rozważ Omnitron, gdy aplikacje potrzebują jego funkcji rejestracji, kontroli
procesów, inspekcji oraz operacyjnych interfejsów API. Przejdź przez standardową
ścieżkę wdrożenia i odzyskiwania po awarii; samo pomyślne bezpośrednie wywołanie
RPC nie weryfikuje działania nadzoru nad procesami.

## vs typowy „nowoczesny stos TypeScript” {#vs-the-typical-modern-typescript-stack}

Zmapuj każdą odpowiedzialność aplikacji niezależnie:

| Odpowiedzialność | Pakiet lub integracja po stronie aplikacji |
| --- | --- |
| DI i cykl życia | Nexus i Titan |
| Serwisowe RPC | Netron |
| Stan klienta React | `netron-react` |
| Komponenty UI | Prism |
| Integracja z bazą danych | `titan-database`, Kysely i Kysera |
| Weryfikacja JWT / tokeny zasobów | `titan-auth`; przepływy logowania/sesji/OAuth wymagają kodu po stronie aplikacji |
| Infrastruktura | Wybrane moduły Titan i ich skonfigurowane adaptery |
| Operacje na procesach | Demon Omnitron i klienci |

Sama kompozycja pakietów nie podłącza automatycznie uwierzytelniania, unieważniania
pamięci podręcznej, punktów końcowych kontroli stanu ani zewnętrznych backendów
telemetrii. Przejrzyj każdą granicę integracji na [mapie modułów](./titan/modules/module-map.mdx).

## Uczciwe kompromisy {#honest-tradeoffs}

Korzystanie z tych pakietów wprowadza kontrakty, za które aplikacja musi wziąć
odpowiedzialność: interfejsy serwisów, widoczność w DI, zachowanie transportu
oraz sprzątanie zasobów w cyklu życia. Istniejące bazy danych, dostawcy powiadomień
czy docelowe systemy telemetrii mogą wymagać napisania adapterów.

Sprawdź strony poszczególnych modułów pod kątem zaimplementowanych zachowań
i znanych braków. Nie ma ogólnej gwarancji, że każda zadeklarowana opcja jest
aktywna, każdy backend zapewnia trwałość lub każdy dekorator jest automatycznie
podpięty. Wydajność, zużycie zasobów i przydatność w docelowym wdrożeniu wymagają
weryfikacji na konkretnej aplikacji.

## Zobacz też {#see-also}

- [Migracja / z NestJS](./titan/migrations/from-nestjs.md)
- [Migracja / z Express](./titan/migrations/from-express.md)
- [Migracja / z prom-client](./titan/migrations/from-prom-client.md)
- [Zasady](./foundations/principles.md) — dlaczego ten stos wygląda w ten sposób
- [Architektura](./foundations/architecture.md) — kompozycja warstw
