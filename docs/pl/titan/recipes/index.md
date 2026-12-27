---
sidebar_position: 1
id: "pl/titan/recipes/index"
slug: "/pl/docs/titan/recipes"
title: "Przepisy"
description: "Kompleksowe, wielomodułowe kompozycje dla typowych architektur backendowych."
locale: "pl"
canonicalId: "titan/recipes/index"
canonicalSha256: "b202da88fce0e083"
---

# Przepisy {#recipes}

Strony poświęcone poszczególnym modułom opisują, co robi każdy z nich. Ta
sekcja pokazuje, jak się je **komponuje** — gotowe stosy dla najczęstszych
kształtów backendu, z pełnymi konfiguracjami `forRoot` oraz powiązaniami
międzymodułowymi sprawiającymi, że współpracują ze sobą.

Każdy przepis czyta się od góry do dołu: wybierz ten pasujący do Twojego
obciążenia, skopiuj `AppModule`, podmień wartości zmiennych środowiskowych
i wdrażaj.

## Przepisy {#recipes-1}

| Przepis                                                                      | Przypadek użycia                                                      |
| ---------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| [Stos usługi API](./api-service.md)                                          | Publiczne API HTTP / WS: uwierzytelnianie, baza danych, pamięć podręczna, ograniczanie liczby żądań, stan usługi, metryki |
| [Flota workerów](./worker-fleet.md)                                          | Zadania w tle rozłożone na pody: menedżer procesów, rozproszona blokada, harmonogram, metryki |
| [Stos obserwowalności](./observability-stack.md)                            | Logi / metryki / ślady / stan usługi przesyłane przez przekaźnik |
| [Potok powiadomień](./notifications-pipeline.md)                              | Producent → kolejka → worker → kanały, z ograniczaniem liczby żądań i preferencjami |
| [Wielodostępny SaaS](./multi-tenant-saas.md)                                | Baza danych izolowana przez RLS, wstrzykiwanie kontekstowe, limity żądań na poziomie tenanta |

## Jak czytać przepis {#how-to-read-a-recipe}

Każdy przepis ma taką samą strukturę:

1. **Kształt** — jaki to rodzaj backendu i kiedy po niego sięgnąć.
2. **Diagram architektury** — zaangażowane moduły i sposób przekazywania danych między nimi.
3. **`AppModule`** — kanoniczny moduł główny ze wszystkimi potrzebnymi wywołaniami `forRoot`.
4. **Uwagi dotyczące powiązań międzymodułowych** — nieoczywiste szczegóły: który token z modułu A jest konsumowany przez moduł B, jaka kolejność ma znaczenie i które wartości konfiguracyjne muszą być spójne.
5. **Lista kontrolna przed produkcją** — co należy zweryfikować przed wdrożeniem.

## Mapa zależności modułów {#module-dependency-map}

```mermaid
flowchart LR
  subgraph Foundation
    Redis[titan-redis]
    Logger[LoggerModule built-in]
    Config[ConfigModule built-in]
  end

  subgraph Storage
    DB[titan-database]
    Cache[titan-cache]
  end

  subgraph Coordination
    Lock[titan-lock]
    Discovery[titan-discovery]
    Scheduler[titan-scheduler]
  end

  subgraph Edge
    Auth[titan-auth]
    RateLimit[titan-ratelimit]
  end

  subgraph Workflows
    Events[titan-events]
    Notify[titan-notifications]
    PM[titan-pm]
  end

  subgraph Observability
    Health[titan-health]
    Metrics[titan-metrics]
    Relay[titan-telemetry-relay]
  end

  Cache -.L2.-> Redis
  Lock --> Redis
  Discovery --> Redis
  RateLimit -.optional.-> Redis
  Notify --> Redis
  Notify --> Events
  Scheduler -.distributed.-> Lock
  Health -.indicator.-> DB
  Health -.indicator.-> Redis
  Metrics -.ships via.-> Relay
```

Użyj tej mapy do zaplanowania swojego stosu: zacznij od rodzaju obciążenia
(API / worker / powiadomienia) i prześledź zależności.
