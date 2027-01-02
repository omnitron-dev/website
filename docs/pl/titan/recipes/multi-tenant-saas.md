---
sidebar_position: 6
id: "pl/titan/recipes/multi-tenant-saas"
slug: "/pl/docs/titan/recipes/multi-tenant-saas"
title: "SaaS multi-tenant"
description: "Baza danych izolowana per tenant (RLS), wstrzykiwanie kontekstowe per tenant, limity zapytań ograniczone do tenanta."
locale: "pl"
canonicalId: "titan/recipes/multi-tenant-saas"
canonicalSha256: "e1566a15fcddf516"
---

# SaaS multi-tenant {#multi-tenant-saas}

Backend SaaS, w którym jeden proces obsługuje wielu tenantów i **nie
może** dopuścić do wycieku danych między nimi. Trzy fundamentalne prymitywy
sprawiają, że takie rozwiązanie jest bezpieczne i ergonomiczne:

1. **Row-level security na poziomie bazy danych.** Każde zapytanie jest
   automatycznie ograniczane do bieżącego tenanta.
2. **Wstrzykiwanie kontekstowe w kontenerze DI.** Ten sam token
   usługi może rozwiązywać różne implementacje dostawców per tenant,
   bez wiedzy po stronie kodu biznesowego.
3. **Limity zapytań ograniczone do tenanta.** Plany free / pro / enterprise
   rozliczane per tenant, a nie per proces.

Ten przepis rozszerza [stos usługi API](./api-service.md) —
przeczytaj go najpierw; różnice opisane poniżej to wzorce izolacji
tenantów nałożone jako kolejna warstwa.

## Struktura {#shape}

- **Tożsamość → tenant.** JWT zawiera `tenantId`; middleware
  uwierzytelniania zapisuje go w kontekście żądania.
- **RLS przy każdym zapytaniu.** Dekoratory `@Policy`, `@Filter`, `@Allow`,
  `@Deny` na repozytoriach ograniczają wyniki według `tenantId`.
- **Rozwiązywanie zależności per tenant.** Token `STORAGE` rozwiązuje
  się do S3 dla tenantów enterprise oraz do lokalnego dysku dla planu
  darmowego — ten sam kod, inny backend.
- **Limity zależne od planu.** Limit zapytań każdego tenanta odzwierciedla
  jego plan.
- **Klucze cache per tenant.** Klucze cache zawierają prefiks tenanta,
  dzięki czemu odczyty nigdy nie przenikają między tenantami.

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

## Ustawianie kontekstu tenanta {#setting-the-tenant-context}

Niestandardowy krok middleware uwierzytelniania, który po weryfikacji
JWT zapisuje `tenantId` w kontekście żądania:

```typescript
import { Injectable, Inject } from '@omnitron-dev/titan';
import { getContextManager, createContextKey }
  from '@omnitron-dev/titan/nexus';
import { JWTService, JWT_SERVICE_TOKEN } from '@omnitron-dev/titan-auth';

export const TENANT_ID = createContextKey<string>('tenant.id');
export const USER_TIER = createContextKey<string>('user.tier');

@Injectable()
class TenantContextMiddleware {
  constructor(
    @Inject(JWT_SERVICE_TOKEN) private readonly jwt: JWTService,
  ) {}

  async handle(request: { headers: Record<string, string> }, next: () => Promise<unknown>) {
    const token = request.headers['authorization']?.replace(/^Bearer /, '');
    const ctxMgr = getContextManager();
    const scoped = ctxMgr.createScopedContext();
    if (token) {
      // IJWTPayload uses snake_case `tenant_id`; `tier` is a custom claim.
      const claims = await this.jwt.verify(token);
      // Always populate a per-request scoped context (never mutate globalContext).
      scoped.set(TENANT_ID, claims.tenant_id as string);
      scoped.set(USER_TIER, claims.tier as string);
    }
    return ctxMgr.runWithContext(scoped, () => next());
  }
}
```

Podepnij go jako middleware Netron (lub w adapterze transportu), aby
uruchamiał się przed każdą metodą `@Service`.

## DI per tenant — dostawcy kontekstowi {#per-tenant-di--contextual-providers}

Założenie: pojedynczy token `STORAGE` rozwiązuje się do S3 dla tenantów
enterprise oraz do lokalnego dysku dla planu darmowego — ten sam kod
usługi, inny backend, bez instrukcji `if` przeciekających do logiki
biznesowej.

Zarejestruj `STORAGE` w Nexus jako **dostawcę fabrykującego `Scope.Request`**,
który odczytuje `USER_TIER` z aktywnego kontekstu zakresowego (`Scope.Singleton`
zapamiętałby w cache backend pierwszego tenanta dla wszystkich):

```typescript
import { createToken, getContextManager, Scope }
  from '@omnitron-dev/titan/nexus';

const STORAGE = createToken<IStorage>('Storage');

const storageProvider = {
  provide: STORAGE,
  scope:   Scope.Request,
  useFactory: () => {
    const tier = getContextManager().getCurrentContext().get(USER_TIER);
    return tier === 'enterprise' ? new S3Storage() : new LocalDiskStorage();
  },
};
```

> **`createContextAwareProvider` a dostawcy `Container` w Nexus:**
> `createContextAwareProvider` (z `@omnitron-dev/titan/nexus`) buduje
> obiekt `ContextAwareProvider` (`{ provide(context), canProvide?(context) }`)
> dla `ContextManager.selectProvider(...)` oraz klas `ResolutionStrategy`
> (`TenantStrategy` itp.), zamiast być przekazywanym bezpośrednio jako
> definicja dostawcy w `Container`. Gdy używasz `createContextAwareProvider`
> z `ContextManager.createResolutionContext()`, odczytuj `USER_TIER` przez
> `getContextManager().getCurrentContext().get(USER_TIER)` (a nie przez
> nietypowany klucz `'tenant'`) z aktywnego kontekstu. Zobacz
> [DI / Wstrzykiwanie kontekstowe](../di/contextual-injection.md), aby poznać
> pełny model dostawców kontekstowych, `@InjectContext` oraz tworzenie
> własnej strategii `ResolutionStrategy`.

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

Kontekst RLS ustanawia się za pomocą `rlsContext.runAsync(...)` (z
`@kysera/rls`) wokół zapytania — podepnij go w middleware uwierzytelniania,
aby każde żądanie wykonywało się w kontekście swojego tenanta:

```typescript
import { rlsContext } from '@kysera/rls';

return rlsContext.runAsync(
  { auth: { userId, tenantId, roles, isSystem: false }, timestamp: new Date() },
  async () => this.ordersRepo.findAll(),   // automatically filtered by tenant_id
);
```

Każde zwykłe zapytanie przez `OrdersRepository` jest wtedy ograniczone
do tenanta z aktywnego kontekstu RLS. `@BypassRLS` to jawna furtka
dla operacji międzytenantowych — każde jej użycie powinno podlegać
audytowi.

> Egzekwowanie RLS wymaga, aby wtyczka Kysera `rlsPlugin` była aktywna
> na połączeniu (dodaj ją do `kysera.plugins`). Dekoratory `@Policy`/`@Filter`/
> `@Allow`/`@Deny` deklarują reguły; wtyczka je egzekwuje.

## Klucze cache izolowane per tenant {#tenant-scoped-cache-keys}

Wywołania zwrotne `keyGenerator`/`tags` w `@Cacheable` otrzymują
**argumenty metody** (`(...args)`), a nie kontekst otoczenia. Dlatego
`tenantId`, którym poprzedzany jest klucz, musi być osiągalny z argumentów
— najprostszym kontraktem jest przekazanie go jawnie:

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/netron';
import {
  Cacheable,
  CacheInvalidate,
  CACHE_SERVICE_TOKEN,
  type ICacheService,
} from '@omnitron-dev/titan-cache';

@Service('users@1.0.0')
class UsersService {
  constructor(
    private readonly repo: UsersRepository,
    // @Cacheable and @CacheInvalidate read the cache off `this.cacheService`
    @Inject(CACHE_SERVICE_TOKEN) private readonly cacheService: ICacheService,
  ) {}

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

Klucze cache są poprzedzone prefiksem `tenantId`; trafienie cache dla
tenanta A **nie może** zostać zwrócone tenantowi B. (Jeśli wolisz
wyprowadzić tenanta z kontekstu żądania zamiast z parametru, odczytaj go
z `ContextManager` z nexus wewnątrz ciała metody i zbuduj klucz za pomocą
`keyPrefix` + uchwytu cache per wywołanie zamiast `keyGenerator`.)

## Limity zapytań zależne od planu tenanta {#tenant-tier-rate-limits}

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

W swojej usłudze. `@RateLimit` przyjmuje wyłącznie obiekt opcji;
`keyGenerator` otrzymuje argumenty metody (nie kontekst), a `tier` to
ciąg znaków z nazwą planu. Przekaż tenanta (oraz jego rozwiązany plan)
jako argumenty:

```typescript
@Public()
@RateLimit({
  tier:         'pro',                              // tier name from this tenant's plan
  keyGenerator: (tenantId: string) => `tenant:${tenantId}`,
})
async create(tenantId: string, input: CreateInput) { /* … */ }
```

> `@RateLimit` sprawdza najpierw `this.__rateLimitService__`, a w razie jego
> braku korzysta z globalnego `RateLimitService` udostępnianego przez
> `TitanRateLimitModule` (wstrzyknięcie
> `@Inject(RATE_LIMIT_SERVICE_TOKEN) private readonly __rateLimitService__`
> czyni tę zależność jawną i jest wymagane przy uruchamianiu poza
> `TitanRateLimitModule`).

## Uwagi dotyczące integracji między modułami {#cross-module-wiring-notes}

| Obszar | Szczegóły integracji |
| -------------------------------- | --------------------------------------------------------------------------------------------------- |
| Propagacja kontekstu | Dwa odrębne konteksty: `ContextManager` z nexus (ustawiany w middleware) zasila `ResolutionStrategy` + DI per tenant; kontekst uwierzytelniania `@kysera/rls` (ustawiany przez `rlsContext.runAsync`) zasila reguły RLS `@Filter`/`@Allow`. Klucze cache i limitów zapytań pochodzą z argumentów metod |
| Omijanie RLS | `@BypassRLS` ma charakter strukturalny — każdy przypadek użycia wymaga pisemnego uzasadnienia; łącz go z dziennikiem audytu |
| Prefiks klucza cache | Zawsze wplataj tenanta w `keyGenerator` (z argumentu metody) — nigdy nie używaj samego surowego id jako klucza |
| Baza danych per tenant (zaawansowane) | Aby uzyskać izolację fizyczną, zarejestruj wiele nazwanych połączeń (`TitanDatabaseModule.forRoot({ connections: { tenantA, tenantB }})`), a dostawca kontekstowy wybierze właściwe |
| Klucz limitu zapytań | Klucz ograniczony do tenanta zapobiega wyczerpaniu puli jednego tenanta przez innego |
| Oświadczenia JWT | `tenantId` oraz `tier` muszą być podpisanymi oświadczeniami w JWT — nie mogą być dostarczane przez klienta |
| Czystość strategii | Funkcje `applies`/`select` w `ResolutionStrategy` (oraz `provide` dostawcy) muszą być czystymi funkcjami kontekstu — efekty uboczne czynią je nietestowalnymi i zależnymi od kolejności |

## Lista kontrolna przed wdrożeniem na produkcję {#production-checklist}

- [ ] **JWT zawiera `tenantId` i `tier` jako podpisane oświadczenia** (nie są podawane w nagłówku)
- [ ] **Każde repozytorium ma `@Filter` dla zakresu tenanta** LUB uzasadnione użycie `@BypassRLS`
- [ ] **Każdy klucz cache zawiera prefiks tenanta** — bez wyjątków
- [ ] **Klucze limitów zapytań zawierają prefiks tenanta** — tak samo
- [ ] **`STORAGE` (oraz inni dostawcy warunkowi per tenant) rozwiązywani są per żądanie** (zakres per żądanie) — `Singleton` zapamiętałby instancję pierwszego tenanta dla wszystkich
- [ ] **Zapytania międzytenantowe (przepływy administracyjne) podlegają audytowi** — każde wywołanie `@BypassRLS` jest logowane
- [ ] **Klucze kontekstu `TENANT_ID` i `USER_TIER` zdefiniowane są w jednym miejscu** i importowane wszędzie — literówki w kluczach po cichu łamią izolację
- [ ] **Testy integracyjne pokrywają próby dostępu międzytenantowego** — sprawdzaj, że próby wycieku zwracają puste wyniki, a nie dostęp do danych

## Antywzorce specyficzne dla architektury multi-tenant {#anti-patterns-specific-to-multi-tenant}

- **Buforowanie bez prefiksu tenanta.** Trafienie cache dla tenanta A
  zwracane tenantowi B. Łatwe do przeoczenia podczas code review; wykrywaj
  to regułą lintera wymagającą `keyGenerator` przy `@Cacheable`.
- **Dostawcy kontekstowi jako `Singleton`.** Instancja pierwszego tenanta
  zapamiętana w cache na zawsze. Zawsze używaj `Scope.Request`.
- **Połączenia z bazą danych per tenant bez limitów puli.** Pod ze 100
  tenantami × maks. pula 20 = 2_000 połączeń; Postgres odrzuca połączenia
  po przekroczeniu kilkuset.
- **`@BypassRLS` bez śladu audytowego.** Używaj dekoratora audytu per
  metoda, który loguje każde wywołanie omijające RLS.
- **`tenantId` z nagłówka.** Łatwy do sfałszowania. Zawsze wyprowadzaj
  go z podpisanych oświadczeń JWT.

## Zobacz też {#see-also}

- [Stos usługi API](./api-service.md) — baza, którą ten przepis rozszerza
- [DI / Wstrzykiwanie kontekstowe](../di/contextual-injection.md) — wzorzec leżący u podstaw
- [`titan-database` RLS](../modules/database.mdx#row-level-security) — `@Policy`, `@Filter`, `@Allow`, `@Deny`, `@BypassRLS`
- [`titan-cache`](../modules/cache.mdx) — `keyGenerator` dla kluczy per tenant
- [`titan-ratelimit`](../modules/ratelimit.mdx) — plany taryfowe
