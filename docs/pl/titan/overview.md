---
sidebar_position: 1
id: "pl/titan/overview"
slug: "/pl/docs/titan/overview"
title: "Framework Titan"
description: "Komponowalny framework backendowy w TypeScript — DI, cykl życia, walidacja i płaszczyzna RPC niezależna od transportu."
locale: "pl"
canonicalId: "titan/overview"
canonicalSha256: "cc075064c446fd88"
---

# Framework Titan {#titan-framework}

Titan to **framework backendowy**. Działa wewnątrz aplikacji Node.js
i może uruchamiać się bezpośrednio poleceniem `node dist/main.js`. Zainstaluj jego
zależności uruchomieniowe oraz dostarcz konfigurację i infrastrukturę wymagane przez
wybrane moduły. Wdrożenie produkcyjne wymaga także własnych procedur aplikacji w zakresie
gotowości, bezpieczeństwa, migracji danych i odzyskiwania; zobacz
[gotowość produkcyjna](../deployment/production-readiness.md).

> **Titan jest samowystarczalny.** [Omnitron](../omnitron/overview.md)
> to osobna, opcjonalna warstwa powyżej — przydatna dla flot wielu aplikacji,
> konsoli webowej, deklaratywnego provisioningu infrastruktury czy serwera MCP dla
> agentów AI. W przypadku pojedynczej usługi backendowej nie jest potrzebny. Zobacz
> [Titan vs Omnitron](../foundations/titan-vs-omnitron.md), aby poznać
> dokładne granice.

Jest celowo mały w swoim rdzeniu i rozbudowany na powierzchni —
skupione jądro aplikacji oraz obszerny katalog opcjonalnych modułów.

## Czym jest Titan {#what-titan-is}

Framework backendowy daje Ci cztery rzeczy, które w przeciwnym razie musiałbyś budować ręcznie:

1. **Sposób na deklarowanie struktury** — jakie usługi istnieją, jak od siebie
   zależą, kiedy się uruchamiają i zatrzymują.
2. **Sposób na ich udostępnianie** — przez sieć, za uwierzytelnianiem,
   z wbudowaną obserwowalnością.
3. **Sposób na operowanie** — konfiguracja, logowanie, health checki, metryki,
   śledzenie, zadania cykliczne.
4. **Sposób na odzyskiwanie sprawności** — typowane błędy, kontrolowane zamykanie (graceful shutdown), ponawianie prób,
   wyłączniki awaryjne (circuit breakers), blokady.

Titan dostarcza wszystkie cztery za pomocą celowo minimalnego rdzenia
(`Application`, `Container`, `Lifecycle`) oraz biblioteki modułów,
które składają się w środowisko uruchomieniowe, jakiego rzeczywiście potrzebujesz.

## Czym Titan nie jest {#what-titan-is-not}

- **Nie jest środowiskiem typu „rób wszystko”.** Moduły są oddzielnie instalowalnymi
  pakietami w workspace. Możesz uruchomić aplikację Titan tylko z jednym z nich.
- **Nie jest pozbawiony własnych założeń.** Titan ma wyraźne zasady dotyczące jawności:
  deklarowani providerzy i jawna własność cyklu życia. Kontekst żądania
  wykorzystuje AsyncLocalStorage tam, gdzie wymagają tego API transportu i uwierzytelniania.
- **Nie jest wymiennym API dekoratorów.** Nexus zapewnia wstrzykiwanie zależności
  w Titanie; Titan i Netron definiują własne kontrakty modułów, cyklu życia oraz
  usług. Sprawdź te granice podczas migracji istniejącej aplikacji.
  [Przewodnik migracji z NestJS](./migrations/from-nestjs.md) mapuje API;
  podobieństwa nie przesądzają o rodowodzie projektowym. Zobacz
  [zgodność](../reference/compatibility.md), aby poznać obsługiwane środowiska uruchomieniowe.

## Model mentalny {#the-mental-model}

```mermaid
flowchart TB
  subgraph App["Application (kernel)"]
    Bootstrap[Bootstrap]
    Container[Nexus DI Container]
    Lifecycle[Lifecycle State Machine]
    Events[Application Event Bus]
  end

  subgraph Modules["Your modules + ecosystem modules"]
    UserMod[User Modules]
    Auth[titan-auth]
    DB[titan-database]
    Cache[titan-cache]
    Etc[…]
  end

  subgraph Netron["Netron RPC Plane"]
    Services[Your @Service classes]
    Transports[HTTP / WS / TCP / Unix]
    Auth2[Authn + Authz]
    Middleware[Middleware Stack]
  end

  Bootstrap --> Container
  Container --> Modules
  Container --> Services
  Lifecycle --> Modules
  Modules --> Container
  Services --> Transports
  Auth2 --> Middleware
  Middleware --> Services
```

Jądro Application zarządza kontenerem, cyklem życia oraz szyną zdarzeń.
Moduły rejestrują providerów w kontenerze. Usługi to providerzy,
którzy dodatkowo rejestrują się w Netronie. Netron udostępnia je przez
transporty. Middleware opakowuje każde wywołanie.

To wszystko. Cała reszta — opcjonalne moduły ekosystemu, dekoratory
walidacji, narzędzia niezawodności — jest zbudowana na tych czterech
prymitywach.

## Co obejmuje ta sekcja {#what-this-section-covers}

To jest sekcja referencyjna samego Titana. Jest treściwa, techniczna
i zakłada, że przeczytałeś
[wprowadzenie](../intro.md) oraz przeszedłeś przez
[szybki start](../getting-started/quickstart.md).

| Obszar                                                        | Kiedy czytać                                          |
| ------------------------------------------------------------- | ----------------------------------------------------- |
| [Koncepcje](./concepts/design-principles.md)                  | Przed zaprojektowaniem nowego systemu opartego na Titanie |
| [Aplikacja](./application/bootstrap.md)                       | Gdy uruchamiasz, zatrzymujesz lub nadzorujesz aplikację |
| [Moduły](./modules-system/defining-modules.md)                | Gdy organizujesz usługi w jednostki wielokrotnego użytku |
| [Wstrzykiwanie zależności](./di/overview.md)                  | Gdy musisz kontrolować sposób konstruowania obiektów  |
| [Dekoratory](./decorators/index.md)                           | Dokumentacja każdego dekoratora dostarczanego przez framework |
| [Walidacja](./validation/overview.md)                         | Gdy dane wejściowe przekraczają granicę zaufania      |
| [Błędy](./errors/overview.md)                                 | Gdy potrzebujesz typowanych, klasyfikowalnych błędów  |
| [Netron RPC](./netron.md)                                     | Gdy udostępniasz usługi przez sieć                    |
| [Konfiguracja](./configuration/overview.md)                   | Gdy środowisko uruchomieniowe musi odczytywać ustawienia |
| [Logowanie](./logging/overview.md)                            | Gdy potrzebujesz ustrukturyzowanych logów świadomych kontekstu |
| [Śledzenie](./tracing.md)                                     | Gdy korelujesz pracę między usługami                 |
| [Odporność](./resilience/overview.md)                         | Gdy chronisz system przed częściowymi awariami        |
| [Testowanie](./testing/overview.md)                           | Gdy piszesz szybkie, deterministyczne testy           |
| [Dobre praktyki](./best-practices/structuring-services.md)    | Gdy chcesz, aby zespół przyjął wspólne konwencje      |
| [Katalog modułów](./modules/index.mdx)                        | Publiczne moduły i ich integracje                     |

## Wersjonowanie i granice publiczne {#versioning-and-public-boundaries}

Titan jest w wersji przed 1.0. Korzystaj z deklarowanych punktów wejścia pakietów,
przypinaj wersje i weryfikuj aktualizacje względem kontraktów konsumowanych przez Twoją aplikację.
Wydanie minor może zmienić kontrakt publiczny. Zobacz [zgodność](../reference/compatibility.md).

[Indeks API](../reference/api-index.mdx) wyprowadza ścieżki importów z manifestów pakietów,
a symbole z eksportów TypeScript. Pliki źródłowe, które nie są osiągalne
przez te punkty wejścia, są szczegółami implementacyjnymi. Sama adnotacja w źródle
nie czyni dowolnego głębokiego importu wspieranym.

Czytaj dalej: [Zasady projektowe](./concepts/design-principles.md).
