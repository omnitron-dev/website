---
sidebar_position: 2
id: "pl/titan/recipes/api-service"
slug: "/pl/docs/titan/recipes/api-service"
title: "Stos usług API"
description: "Zbuduj infrastrukturę API z wyraźnymi granicami uwierzytelniania, buforowania, kontroli stanu oraz instrumentacji."
locale: "pl"
canonicalId: "titan/recipes/api-service"
canonicalSha256: "c99eacfb70c5a8b5"
---

# Stos usług API {#api-service-stack}

Ten przepis komponuje dostawców dla aplikacji API. Samo zaimportowanie modułów
nie uruchamia serwera HTTP, nie autoryzuje żądań ani nie instrumentuje każdej metody.
Aplikacja musi samodzielnie połączyć tych dostawców ze swoimi ścieżkami usług i transportu.

## Struktura {#shape}

| Wymaganie | Granica implementacji |
| --- | --- |
| Uwierzytelnianie | Skonfiguruj uwierzytelnianie Netron oraz autoryzację w aplikacji; `titan-auth` dostarcza prymitywy weryfikacji |
| Baza danych | Dostarcz połączenie, schemat oraz politykę repozytorium |
| Pamięć podręczna | Zacznij od lokalnej pamięci podręcznej; współdzielona pamięć L2 wymaga adaptera `IL2CacheAdapter` |
| Limity żądań | Sprawdzaj klucz wywiedziony ze zweryfikowanej tożsamości wywołującego; współdzielony magazyn musi być faktycznie połączony |
| Kontrola stanu | Zarejestruj wskaźniki zależności i jawnie udostępnij ewentualne trasy sond HTTP |
| Metryki | Rejestruj obserwacje aplikacji i wybierz magazyn historii; opcjonalne wyjście tekstowe jest osobnym elementem |

## Architektura {#architecture}

```mermaid
flowchart LR
  Client[Client] --> Boundary[Configured Netron authentication]
  Boundary --> API[Application authorization and service methods]
  API --> Limit[RateLimitService]
  API --> Cache[Local cache]
  API --> DB[DatabaseManager and repositories]
  API --> Metrics[MetricsService]
  Limit --> Redis[(Configured Redis client)]
  DB --> PG[(PostgreSQL)]
  Metrics --> History[(Selected metric history store)]
  Probe[Application HTTP probe route] --> Health[HealthService indicators]
```

Aplikacja implementuje powiązania od obsługi żądań do ograniczania liczby żądań,
pamięci podręcznej oraz metryk. Skonfiguruj wskaźniki stanu dla zależności wymaganych
przez politykę gotowości; importy modułów nie rejestrują automatycznie każdej zależności.

## `AppModule` {#appmodule}

Ta konfiguracja dostawców zakłada dostępność baz PostgreSQL oraz Redis. Wykorzystuje
pamięć podręczną i historię metryk w pamięci operacyjnej, dzięki czemu ich cykl życia jest jawny.

```typescript
import { Module } from '@omnitron-dev/titan';
import { LoggerModule } from '@omnitron-dev/titan/module/logger';
import { TitanRedisModule } from '@omnitron-dev/titan-redis';
import { TitanDatabaseModule } from '@omnitron-dev/titan-database';
import { TitanCacheModule } from '@omnitron-dev/titan-cache';
import { TitanRateLimitModule } from '@omnitron-dev/titan-ratelimit';
import { TitanHealthModule } from '@omnitron-dev/titan-health';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';

@Module({
  imports: [
    LoggerModule.forRoot({ level: 'info', redact: ['password', 'token'] }),
    TitanRedisModule.forRoot({
      config: { host: 'localhost', port: 6379, db: 0 },
    }),
    TitanDatabaseModule.forRoot({
      connection: {
        dialect: 'postgres',
        connection: process.env.DATABASE_URL!,
      },
    }),
    TitanCacheModule.forRoot({ maxSize: 5_000, defaultTtl: 60, evictionPolicy: 'lru' }),
    TitanRateLimitModule.forRoot({
      storageType: 'redis',
      strategy: 'sliding-window',
      defaultLimit: 100,
      defaultWindowMs: 60_000,
    }),
    TitanHealthModule.forRoot({
      enableMemoryIndicator: true,
      enableEventLoopIndicator: true,
      timeout: 3_000,
    }),
    TitanMetricsModule.forRoot({
      appName: 'my-api',
      collection: { process: true, system: false, interval: 10_000 },
      storage: { type: 'memory', batchSize: 500, flushInterval: 10_000 },
    }),
  ],
})
export class AppModule {}
```

Zweryfikuj wymaganą konfigurację przed uruchomieniem. Zarejestruj dostawców usług
aplikacji i skonfiguruj [uwierzytelnianie Netron](../netron/authentication.md)
przed wystawieniem nasłuchiwacza. Zobacz [auth](../modules/auth.mdx), aby uzyskać
informacje o konfiguracji weryfikacji; samo zaimportowanie tego modułu nie uwierzytelnia wywołań Netron.

Fabryka limitów żądań korzysta z domyślnej usługi Redis. Jeśli nie uda się jej
uzyskać klienta, może awaryjnie przełączyć się na pamięć operacyjną, dlatego zweryfikuj
wybrany magazyn w działającej aplikacji. Nazwy usług Redis nie przypisują klientów
niejawnie do innych modułów. Dodaj trwały zapis metryk SQL, korzystając z [kontraktu adaptera magazynu](../modules/metrics.mdx#storage-and-commit-boundaries).

## Typowy `@Service` {#a-typical-service}

Usługa może utworzyć ten obiekt odczytujący raz i wywoływać go po autoryzacji oraz
sprawdzeniu limitów żądań. Wywołujący dostarcza pamięć podręczną, dostawcę metryk
oraz wyszukiwanie w repozytorium; ten helper jest kodem aplikacji, a nie eksportem Titan.

```typescript
import { createCacheGetOrSet, type ICache } from '@omnitron-dev/titan-cache';
import type { IMetricsService } from '@omnitron-dev/titan-metrics';

export function createCachedReader<T>(
  cache: ICache<T>,
  metrics: IMetricsService,
  load: (id: string) => Promise<T>,
) {
  const getOrSet = createCacheGetOrSet(cache);
  return async (id: string): Promise<T> => {
    const started = performance.now();
    const labels = { app: 'my-api', operation: 'read' };
    try {
      return await getOrSet(`record:${id}`, () => load(id), { ttl: 60 });
    } finally {
      metrics.recordTyped('histogram', 'api_read_duration_seconds', labels,
        (performance.now() - started) / 1000);
    }
  };
}
```

W przypadku wyników zależnych od najemcy uwzględnij zweryfikowanego najemcę w kluczu
i egzekwuj politykę dostępu repozytorium przed zwróceniem danych. Nie buforuj wyniku
pod kluczem współdzielonym przez wywołujących o różnym poziomie widoczności. Unieważniaj
powiązane klucze po udanym zapisie. Helper łączy współbieżne odczyty wyłącznie w obrębie
swojej instancji; nie stanowi on transakcji rozproszonej ani rejestru idempotentności.

`recordTyped` aktualizuje rejestr i kolejkuje próbkę historii. Z kolei `@Metrics`
wymaga wywołania `attachMetricsService(instance, service)` i aktualizuje wyłącznie rejestr.
Żadna z tych ścieżek nie jest instalowana automatycznie przez `collection.rpc`.

## Uwagi dotyczące łączenia modułów {#cross-module-wiring-notes}

| Zagadnienie | Wymagane połączenie |
| --- | --- |
| Współdzielona pamięć podręczna | Zaimplementuj lub dostarcz `IL2CacheAdapter`; surowy klient `ioredis` nie spełnia kontraktu adaptera pamięci podręcznej |
| Stan bazy danych | Dostarcz `execute`, `raw` lub `query` przez adapter; obiekt Kysely nie może zostać przekazany bezpośrednio |
| Stan Redis | Przekaż wybranego klienta jawnie do wskaźnika |
| Unieważnianie JWT | Wygaśnięcie pamięci podręcznej weryfikacji nie jest równoznaczne z unieważnieniem tokena; zaimplementuj wymaganą politykę unieważniania/sesji osobno |
| Dekorator uwierzytelniania metody | `@RequireAuth` wymaga `__authMiddleware__` oraz argumentu przypominającego żądanie z nagłówkami; dowolne argumenty RPC nie dostarczają takiego kontekstu |
| Dekorator limitu żądań | Rozwiązuje `__rateLimitService__` lub usługę skonfigurowaną w kontekście; brak usługi przepuszcza wywołanie. Użyj zweryfikowanej tożsamości jako klucza |
| Punkty końcowe stanu | `HealthService` dostarcza wyniki; trasy aplikacji wybierają status HTTP, uprawnienia dostępu oraz politykę liveness/readiness |
| Czyszczenie zasobów | Zatrzymaj producentów i zaczekaj na utrwalenie danych; jawnie wywołaj czyszczenie wymagane przez [kontrakt cyklu życia](../modules/lifecycle-reference.mdx) |

## Lista kontrolna przed wdrożeniem produkcyjnym {#production-checklist}

- Zweryfikuj ścieżkę uwierzytelnionego klienta oraz odrzucanie nieautoryzowanych operacji.
- Przetestuj w usłudze nietrafienia do pamięci podręcznej, zapisy, unieważnianie oraz izolację najemców.
- Zweryfikuj limity żądań między instancjami aplikacji, korzystając z faktycznego współdzielonego backendu.
- Zarejestruj i przetestuj wskaźniki stanu zależności; nie oceniaj gotowości wyłącznie na podstawie sprawdzeń w pamięci.
- Zarejestruj, opróżnij bufory i odpytaj znaną metrykę; historia przechowywana w pamięci znika po restarcie.
- Przetestuj zamykanie i odzyskiwanie aplikacji przy użyciu wybranego magazynu oraz właścicieli połączeń.

Te moduły nie zawierają wbudowanego nasłuchiwacza HTTP dla `/metrics`, `/healthz` ani `/readyz`.
Udostępnij i zabezpiecz trasy, których wdrożenie faktycznie potrzebuje.

## Zobacz także {#see-also}

- [Flota workerów](./worker-fleet.md) — gdy obciążenie stanowią zadania
  asynchroniczne, a nie obsługa żądań
- [Stos obserwowalności](./observability-stack.md) — więcej niż metryki:
  śledzenie (traces) + telemetry-relay do przesyłania między podami
- [Wielodostępny SaaS](./multi-tenant-saas.md) — rozszerza ten stos
  o izolację najemców opartą na RLS
