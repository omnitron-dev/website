---
sidebar_position: 6
id: "pl/titan/recipes/multi-tenant-saas"
slug: "/pl/docs/titan/recipes/multi-tenant-saas"
title: "Wielodostępny SaaS"
description: "Baza danych z izolacją najemców (RLS), kontekstowe wstrzykiwanie zależności dla najemcy oraz limity żądań na poziomie najemcy."
locale: "pl"
canonicalId: "titan/recipes/multi-tenant-saas"
canonicalSha256: "6045c30932867097"
---

# Wielodostępny SaaS {#multi-tenant-saas}

Backend SaaS, w którym jeden proces obsługuje wielu najemców (tenantów) i **nie może** dopuścić do wycieku danych między nimi. Trzy podstawowe prymitywy sprawiają, że jest to bezpieczne i ergonomiczne:

1. **Zabezpieczenia na poziomie wiersza w bazie danych (RLS).** Każde zapytanie jest automatycznie ograniczane do bieżącego najemcy.
2. **Wstrzykiwanie kontekstowe w kontenerze DI.** Ten sam token usługi może rozwiązywać różne providery dla poszczególnych najemców, bez wiedzy Twojego kodu.
3. **Limity żądań przypisane do najemcy.** Plany free / pro / enterprise na poziomie najemcy, a nie procesu.

Ten przepis rozszerza [stos usługi API](./api-service.md) — przeczytaj go w pierwszej kolejności; opisane tutaj różnice to wzorce izolacji najemców nałożone na tę bazę.

## Struktura rozwiązania {#shape}

- **Tożsamość → najemca.** Token JWT przenosi `tenantId`; middleware uwierzytelniania ustawia go w kontekście żądania.
- **RLS w każdym zapytaniu.** Dekoratory `@Policy`, `@Filter`, `@Allow`, `@Deny` w repozytoriach ograniczają wyniki według `tenantId`.
- **Rozwiązywanie zależności dla najemcy.** Token `STORAGE` rozwiązuje się do S3 dla najemców enterprise oraz do dysku lokalnego dla planu darmowego — ten sam kod, inny backend.
- **Limity warstwowe.** Limit żądań każdego najemcy odzwierciedla jego plan.
- **Klucze pamięci podręcznej dla najemcy.** Klucze cache zawierają prefiks najemcy, dzięki czemu odczyty nigdy nie przenikają między najemcami.

## Architektura {#architecture}

```mermaid
flowchart LR
  Req[Incoming request<br/>JWT with tenantId]
  Req --> Auth[titan-auth<br/>validate JWT]
  Auth --> Ctx[ContextManager<br/>set TENANT_ID]
  Ctx --> Strat[ResolutionStrategy<br/>per-tenant provider selection]
  Strat --> Service[Your @Service classes]
  Service --> RLS[titan-database<br/>RLS-enforced query]
  Service --> Cache[titan-cache<br/>key prefixed with tenantId]
  Service --> RL[titan-ratelimit<br/>tier from tenant plan]
  RLS --> PG[(PostgreSQL)]
  Cache -.L2.-> Redis[(Redis)]
  RL --> Redis
```

## Ustawianie kontekstu najemcy {#setting-the-tenant-context}

Niestandardowy krok middleware uwierzytelniania, który po weryfikacji JWT zapisuje `tenantId` w kontekście żądania:

```typescript
import { Injectable, Inject } from '@omnitron-dev/titan';
import { ContextManager, createContextKey }
  from '@omnitron-dev/titan/nexus';
import { JWTService, JWT_SERVICE_TOKEN } from '@omnitron-dev/titan-auth';

export const TENANT_ID = createContextKey<string>('tenant.id');
export const USER_TIER = createContextKey<string>('user.tier');

@Injectable()
class TenantContextMiddleware {
  constructor(
    @Inject(JWT_SERVICE_TOKEN) private readonly jwt:     JWTService,
    private readonly context:                            ContextManager,
  ) {}

  async handle(request: { headers: Record<string, string> }, next: () => Promise<unknown>) {
    const token = request.headers['authorization']?.replace(/^Bearer /, '');
    if (token) {
      // IJWTPayload uses snake_case `tenant_id`; `tier` is a custom claim.
      const claims = await this.jwt.verify(token);
      // `set` lives on the ContextProvider, not on the manager: the manager
      // selects and scopes providers, the provider holds the values.
      const ctx = this.context.getCurrentContext();
      ctx.set(TENANT_ID, claims.tenant_id as string);
      ctx.set(USER_TIER, claims.tier as string);
    }
    return next();
  }
}
```

Podepnij go jako middleware Netron (lub w swoim adapterze transportu), aby uruchamiał się przed każdą metodą `@Service`.

## DI dla każdego najemcy — providery kontekstowe {#per-tenant-di--contextual-providers}

Założenie: pojedynczy token `STORAGE` rozwiązuje się do S3 dla najemców enterprise oraz do dysku lokalnego dla planu darmowego — ten sam kod usługi, inny backend, bez instrukcji `if` przenikających do logiki biznesowej.

`createContextAwareProvider` to funkcja pomocnicza dla interfejsu `ContextAwareProvider` — pojedynczy obiekt z metodą `provide(context)` oraz opcjonalnym strażnikiem `canProvide(context)` (`createContextAwareProvider` w `packages/titan/src/nexus/context.ts`). Nie ma tu tablicy `strategies` ani klucza `factory`; rozgałęzienie znajduje się wewnątrz `provide`, a najemca jest odczytywany z pola `metadata` kontekstu rozwiązywania:

```typescript
import { createContextAwareProvider, createToken }
  from '@omnitron-dev/titan/nexus';

const STORAGE = createToken<IStorage>('Storage');

const storageProvider = createContextAwareProvider<IStorage>({
  // `context` is the active ResolutionContext; read tenant from its metadata.
  provide(context) {
    const tenant = context.metadata?.['tenant'] as { id: string; tier: string } | undefined;
    return tenant?.tier === 'enterprise' ? new S3Storage() : new LocalDiskStorage();
  },
});
```

Najemca trafia do `context.metadata`, ponieważ `ContextManager.createResolutionContext` scala aktywny `ContextProvider` z `metadata` (dzięki czemu zarówno wartość `TENANT_ID` ustawiona przez Twój middleware, jak i wbudowany klucz `ContextKeys.Tenant` są tam widoczne). Wbudowane klasy `ResolutionStrategy` (`TenantStrategy` itd.) to **odrębny** mechanizm — `ContextManager.selectProvider()` używa ich do wyboru spośród *kilku* zarejestrowanych providerów; nie przekazuje się ich do `createContextAwareProvider`.

Rozwiązuj `storageProvider` w zakresie **`Scope.Request`**, aby wywołanie zwrotne `provide` uruchamiało się ponownie dla każdego żądania (`Singleton` zapamiętałby backend pierwszego najemcy dla wszystkich). Zobacz [DI / Wstrzykiwanie kontekstowe](../di/contextual-injection.md), aby poznać pełny model providerów kontekstowych, `@InjectContext` oraz sposób pisania własnej strategii `ResolutionStrategy`.

## RLS w każdym repozytorium {#rls-on-every-repository}

```typescript
import { BaseRepository, Repository, Policy, Filter, BypassRLS }
  from '@omnitron-dev/titan-database';
import { rlsContext } from '@kysera/rls';

@Repository<Order>({ table: 'orders' })
@Policy({ skipFor: ['admin', 'service_role'] })       // these roles bypass RLS
// BaseRepository is an alias of @kysera/repository's ContextAwareRepository,
// which takes two parameters: the DB schema and the table name. The row type
// comes from Database['orders'] — there is no third parameter.
class OrdersRepository extends BaseRepository<Database, 'orders'> {
  // Filter: auto-adds a WHERE clause to reads. The context is the
  // @kysera/rls auth context (ctx.auth), NOT the DI ContextManager.
  @Filter({ operations: ['select', 'update', 'delete'] })
  tenantFilter(ctx: { auth: { tenantId: string } }) {
    return { tenant_id: ctx.auth.tenantId };
  }

  @BypassRLS()
  async adminListAllAcrossTenants() {
    // Reserved for admin / system flows
    return this.findAll();
  }
}
```

Kontekst RLS jest ustanawiany za pomocą `rlsContext.runAsync(...)` (z `@kysera/rls`) wokół zapytania — podepnij go w middleware uwierzytelniania, aby każde żądanie wykonywało się w kontekście swojego najemcy:

```typescript
import { rlsContext } from '@kysera/rls';

return rlsContext.runAsync(
  { auth: { userId, tenantId, roles, isSystem: false }, timestamp: new Date() },
  async () => this.ordersRepo.findAll(),   // automatically filtered by tenant_id
);
```

Każde zwykłe zapytanie przez `OrdersRepository` jest wtedy ograniczane do najemcy z aktywnego kontekstu RLS. `@BypassRLS` to jawna furtka awaryjna dla operacji między najemcami — każde jej użycie powinno podlegać audytowi.

> Wymuszanie RLS wymaga aktywnej wtyczki Kysera `rlsPlugin` na połączeniu (dodaj ją do `kysera.plugins`). Dekoratory `@Policy`/`@Filter`/`@Allow`/`@Deny` deklarują reguły; wtyczka je egzekwuje.

## Klucze pamięci podręcznej przypisane do najemcy {#tenant-scoped-cache-keys}

Wywołania zwrotne `keyGenerator`/`tags` w `@Cacheable` otrzymują **argumenty metody** (`(...args)`), a nie otaczający kontekst. Dlatego `tenantId`, którym poprzedzany jest klucz, musi być dostępny z poziomu argumentów — najprostszym kontraktem jest przekazanie go jawnie:

```typescript
import { Cacheable, CacheInvalidate } from '@omnitron-dev/titan-cache';

@Service('users@1.0.0')
class UsersService {
  @Public()
  @Cacheable({
    cacheName:    'users',
    keyGenerator: (tenantId: string, id: string) => `${tenantId}:u:${id}`,
    ttl:          60,
    tags:         (tenantId: string, id: string) => [`tenant:${tenantId}:user:${id}`],
  })
  async findById(tenantId: string, id: string) {
    return this.repo.find(id);            // RLS applies inside the repo
  }

  @CacheInvalidate({
    cacheName: 'users',
    tags:      (tenantId: string, input: { id: string }) => [`tenant:${tenantId}:user:${input.id}`],
  })
  async update(tenantId: string, input: { id: string; patch: Partial<User> }) {
    return this.repo.update(input.id, input.patch);
  }
}
```

Klucze cache są poprzedzane przez `tenantId`; trafienie w pamięci podręcznej dla najemcy A **nie może** zostać zwrócone najemcy B. (Jeśli wolisz pobierać najemcę z kontekstu żądania zamiast z parametru, odczytaj go z `ContextManager` modułu nexus wewnątrz ciała metody i zbuduj klucz za pomocą `keyPrefix` + uchwytu cache na wywołanie zamiast `keyGenerator`.)

## Limity żądań według planu najemcy {#tenant-tier-rate-limits}

```typescript
TitanRateLimitModule.forRoot({
  storageType: 'redis',
  strategy:    'sliding-window',
  defaultTier: { name: 'free', limit: 100, windowMs: 60_000 },
  tiers: {                                          // each tier needs a `name`
    free:       { name: 'free',       limit: 100,     windowMs: 60_000 },
    pro:        { name: 'pro',        limit: 1_000,   windowMs: 60_000 },
    enterprise: { name: 'enterprise', limit: 100_000, windowMs: 60_000 },
  },
})
```

W Twojej usłudze. `@RateLimit` przyjmuje wyłącznie obiekt opcji; `keyGenerator` otrzymuje argumenty metody (nie kontekst), a `tier` jest łańcuchem z nazwą planu. Przekaż najemcę (oraz jego rozwiązany plan) jako argumenty:

```typescript
@Public()
@RateLimit({
  tier:         'pro',                              // tier name from this tenant's plan
  keyGenerator: (tenantId: string) => `tenant:${tenantId}`,
})
async create(tenantId: string, input: CreateInput) { /* … */ }
```

> Dekorator wymaga również wstrzyknięcia limitera jako `__rateLimitService__` (`@Inject(RATE_LIMIT_SERVICE_TOKEN)`) — zobacz stos usługi API — w przeciwnym razie po cichu przepuszcza każde żądanie.

## Uwagi dotyczące łączenia między modułami {#cross-module-wiring-notes}

| Zagadnienie | Szczegóły konfiguracji |
| --- | --- |
| Propagacja kontekstu | Dwa odrębne konteksty: `ContextManager` modułu nexus (ustawiany w middleware) zasila `ResolutionStrategy` + DI per najemca; kontekst uwierzytelniania `@kysera/rls` (ustawiany przez `rlsContext.runAsync`) zasila reguły RLS `@Filter`/`@Allow`. Klucze cache i limitów żądań pochodzą z argumentów metod |
| Omijanie RLS | `@BypassRLS` ma charakter strukturalny — każdy przypadek użycia wymaga pisemnego uzasadnienia; łącz go z dziennikiem audytu |
| Prefiks klucza cache | Zawsze włączaj najemcę w `keyGenerator` (z argumentu metody) — nigdy nie używaj samego surowego identyfikatora jako klucza |
| Baza danych per najemca (zaawansowane) | Dla fizycznej izolacji zarejestruj wiele nazwanych połączeń (`TitanDatabaseModule.forRoot({ connections: { tenantA, tenantB }})`) + provider kontekstowy wybierze właściwe |
| Klucz limitu żądań | Klucz przypisany do najemcy zapobiega sytuacji, w której jeden najemca wyczerpuje limit innego |
| Roszczenia JWT | `tenantId` oraz `tier` muszą być podpisanymi roszczeniami (claims) w JWT — nie mogą być dostarczane przez klienta |
| Czystość strategii | Funkcje `applies`/`select` w `ResolutionStrategy` (oraz `provide` w providerze) muszą być czystymi funkcjami kontekstu — efekty uboczne czynią je nietestowalnymi i zależnymi od kolejności |

## Lista kontrolna przed produkcją {#production-checklist}

- [ ] **JWT przenosi `tenantId` i `tier` jako podpisane roszczenia** (nie są podawane w nagłówkach)
- [ ] **Każde repozytorium ma `@Filter` dla zakresu najemcy** LUB uzasadnione `@BypassRLS`
- [ ] **Każdy klucz cache zawiera prefiks najemcy** — bez wyjątków
- [ ] **Klucze limitów żądań zawierają prefiks najemcy** — tak samo
- [ ] **`STORAGE` (lub inne providery zależne od najemcy) są rozwiązywane dla każdego żądania** (zakres per-request) — `Singleton` zapamiętałby instancję pierwszego najemcy dla wszystkich
- [ ] **Zapytania przekrojowe między najemcami (przepływy administracyjne) są audytowane** — każde wywołanie `@BypassRLS` jest logowane
- [ ] **Klucze kontekstu `TENANT_ID` i `USER_TIER` są zdefiniowane w jednym miejscu** i wszędzie importowane — literówki w kluczach po cichu łamią izolację
- [ ] **Testy integracyjne obejmują próby dostępu między najemcami** — sprawdzaj, że próby wycieku zwracają puste wyniki, a nie dostęp

## Antywzorce specyficzne dla architektury multi-tenant {#anti-patterns-specific-to-multi-tenant}

- **Cachowanie bez prefiksu najemcy.** Trafienie w cache dla najemcy A zwrócone najemcy B. Łatwe do przeoczenia w code review; wyłapuj to regułą lintera wymagającą `keyGenerator` w `@Cacheable`.
- **Providery kontekstowe typu `Singleton`.** Instancja pierwszego najemcy zapamiętana na zawsze. Zawsze stosuj `Scope.Request`.
- **Połączenia z bazą danych per najemca bez limitów puli.** Pod obsługujący 100 najemców × maksymalna pula 20 = 2_000 połączeń; Postgres odrzuca połączenia powyżej kilkuset.
- **`@BypassRLS` bez śladu audytowego.** Użyj dekoratora audytu na poziomie metody, który loguje każde wywołanie obejścia.
- **`tenantId` z nagłówka.** Łatwy do sfałszowania. Zawsze wyprowadzaj go z podpisanych roszczeń JWT.

## Zobacz także {#see-also}

- [Stos usługi API](./api-service.md) — baza, którą rozszerza ten przepis
- [DI / Wstrzykiwanie kontekstowe](../di/contextual-injection.md) — leżący u podstaw wzorzec
- [`titan-database` RLS](../modules/database.mdx#row-level-security) — `@Policy`, `@Filter`, `@Allow`, `@Deny`, `@BypassRLS`
- [`titan-cache`](../modules/cache.mdx) — `keyGenerator` dla kluczy na poziomie najemcy
- [`titan-ratelimit`](../modules/ratelimit.mdx) — plany warstwowe
