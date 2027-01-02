---
sidebar_position: 6
id: "ko/titan/recipes/multi-tenant-saas"
slug: "/ko/docs/titan/recipes/multi-tenant-saas"
title: "멀티테넌트 SaaS"
description: "테넌트별로 격리된 데이터베이스(RLS), 테넌트별 컨텍스트 기반 주입, 테넌트 범위의 속도 제한을 다룹니다."
locale: "ko"
canonicalId: "titan/recipes/multi-tenant-saas"
canonicalSha256: "e1566a15fcddf516"
---

# 멀티테넌트 SaaS {#multi-tenant-saas}

단일 프로세스가 여러 테넌트에게 서비스를 제공하면서도 테넌트 간 데이터가 **절대** 유출되어서는 안 되는 SaaS 백엔드입니다. 다음 세 가지 핵심 기본 요소가 이러한 구조를 안전하고 편리하게 만들어 줍니다.

1. **데이터베이스의 행 수준 보안(RLS).** 모든 쿼리가 현재 테넌트로 자동 제한됩니다.
2. **DI 컨테이너에서의 컨텍스트 기반 주입.** 코드가 이를 인지하지 않아도 동일한 서비스 토큰이 테넌트별로 서로 다른 프로바이더를 리졸브할 수 있습니다.
3. **테넌트 범위의 속도 제한(Rate Limit).** 프로세스 단위가 아니라 테넌트별로 무료 / 프로 / 엔터프라이즈 등급이 적용됩니다.

이 레시피는 [API 서비스 스택](./api-service.md)을 확장한 것이므로 해당 문서를 먼저 읽어보시기 바랍니다. 여기서는 그 위에 덧입혀지는 테넌트 격리 패턴의 차이점을 다룹니다.

## 구성 형태 {#shape}

- **신원 → 테넌트.** JWT에 `tenantId`가 포함되며, 인증 미들웨어가 이를 요청 컨텍스트에 설정합니다.
- **모든 쿼리에 RLS 적용.** 리포지토리의 `@Policy`, `@Filter`, `@Allow`, `@Deny`가 `tenantId` 기준으로 결과를 제한합니다.
- **테넌트별 리졸브.** `STORAGE` 토큰은 엔터프라이즈 테넌트의 경우 S3로, 무료 등급의 경우 로컬 디스크로 리졸브됩니다. 코드는 동일하지만 백엔드만 달라집니다.
- **등급별 제한.** 각 테넌트의 속도 제한은 해당 테넌트의 요금제를 반영합니다.
- **테넌트별 캐시 키.** 캐시 키에 테넌트 접두사가 포함되어 조회 결과가 테넌트 간에 섞이지 않습니다.

## 아키텍처 {#architecture}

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

## 테넌트 컨텍스트 설정하기 {#setting-the-tenant-context}

JWT 검증 후 요청 컨텍스트에 `tenantId`를 기록하는 커스텀 인증 미들웨어 단계입니다.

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

모든 `@Service` 메서드보다 먼저 실행되도록 Netron 미들웨어(또는 전송 어댑터)로 연결합니다.

## 테넌트별 DI — 컨텍스트 기반 프로바이더 {#per-tenant-di--contextual-providers}

목적은 분명합니다. 단일 `STORAGE` 토큰이 엔터프라이즈 테넌트에는 S3로, 무료 등급에는 로컬 디스크로 리졸브되도록 하는 것입니다. 서비스 코드는 동일하고 백엔드만 다르며, 비즈니스 로직에 `if` 문이 스며들지 않습니다.

Nexus에 `STORAGE`를 활성 스코프 컨텍스트에서 `USER_TIER`를 읽는 **`Scope.Request` 팩토리 프로바이더**로 등록합니다(`Scope.Singleton`을 사용하면 첫 번째 테넌트의 백엔드가 모든 사용자에게 캐시됩니다).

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

> **`createContextAwareProvider` vs Nexus `Container` 프로바이더:**
> `@omnitron-dev/titan/nexus`의 `createContextAwareProvider`는 `Container` 프로바이더 정의로 직접 전달되는 것이 아니라, `ContextManager.selectProvider(...)` 및 `ResolutionStrategy` 클래스(`TenantStrategy` 등)에서 사용할 `ContextAwareProvider` 객체(`{ provide(context), canProvide?(context) }`)를 생성합니다. `createContextAwareProvider`를 `ContextManager.createResolutionContext()`와 함께 사용할 때는 활성 컨텍스트에서 타입이 지정되지 않은 `'tenant'` 키가 아니라 `getContextManager().getCurrentContext().get(USER_TIER)`를 통해 `USER_TIER`를 읽어야 합니다. 전체 컨텍스트 기반 프로바이더 모델, `@InjectContext`, 커스텀 `ResolutionStrategy` 작성 방법은 [DI / 컨텍스트 기반 주입](../di/contextual-injection.md)을 참조하세요.

## 모든 리포지토리에 RLS 적용하기 {#rls-on-every-repository}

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

RLS 컨텍스트는 쿼리 주변에서 `@kysera/rls`의 `rlsContext.runAsync(...)`로 설정됩니다. 모든 요청이 해당 테넌트의 컨텍스트 안에서 실행되도록 인증 미들웨어에서 연결하세요.

```typescript
import { rlsContext } from '@kysera/rls';

return rlsContext.runAsync(
  { auth: { userId, tenantId, roles, isSystem: false }, timestamp: new Date() },
  async () => this.ordersRepo.findAll(),   // automatically filtered by tenant_id
);
```

그러면 `OrdersRepository`를 통해 실행되는 모든 일반 쿼리가 활성 RLS 컨텍스트의 테넌트로 제한됩니다. `@BypassRLS`는 교차 테넌트 작업을 위한 명시적 우회 수단이며, 모든 사용 내역은 반드시 감사를 거쳐야 합니다.

> RLS를 강제하려면 연결에 Kysera `rlsPlugin`이 활성화되어 있어야 합니다(`kysera.plugins`에 추가하세요). `@Policy`/`@Filter`/`@Allow`/`@Deny` 데코레이터가 규칙을 선언하고, 플러그인이 이를 강제합니다.

## 테넌트 범위 캐시 키 {#tenant-scoped-cache-keys}

`@Cacheable`의 `keyGenerator`/`tags` 콜백은 주변 컨텍스트가 아니라 **메서드 인자**(`(...args)`)를 전달받습니다. 따라서 키 접두사로 사용할 `tenantId`는 인자에서 접근할 수 있어야 하며, 가장 간단한 계약은 이를 명시적으로 전달하는 것입니다.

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

캐시 키에는 `tenantId` 접두사가 붙으므로 테넌트 A의 캐시 히트가 테넌트 B에게 **반환될 수 없습니다**. (매개변수 대신 요청 컨텍스트에서 테넌트를 가져오고 싶다면 메서드 본문 내부에서 nexus `ContextManager`로부터 테넌트를 읽고, `keyGenerator` 대신 `keyPrefix`와 호출별 캐시 핸들을 사용해 키를 구성하세요.)

## 테넌트 등급별 속도 제한 {#tenant-tier-rate-limits}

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

서비스 내부에서의 사용 예입니다. `@RateLimit`은 옵션 객체만 받으며, `keyGenerator`는 컨텍스트가 아닌 메서드 인자를 받고, `tier`는 등급 이름 문자열입니다. 테넌트(및 리졸브된 등급)를 인자로 전달하세요.

```typescript
@Public()
@RateLimit({
  tier:         'pro',                              // tier name from this tenant's plan
  keyGenerator: (tenantId: string) => `tenant:${tenantId}`,
})
async create(tenantId: string, input: CreateInput) { /* … */ }
```

> `@RateLimit`은 먼저 `this.__rateLimitService__`를 확인하고, 없으면 `TitanRateLimitModule`이 게시한 주변 `RateLimitService`로 폴백합니다(`@Inject(RATE_LIMIT_SERVICE_TOKEN) private readonly __rateLimitService__`를 주입하면 의존성이 명시적이 되며, `TitanRateLimitModule` 외부에서 실행할 때는 이 주입이 필수입니다).

## 모듈 간 연결 참고 사항 {#cross-module-wiring-notes}

| 관심사 | 연결 세부 사항 |
| -------------------------------- | --------------------------------------------------------------------------------------------------- |
| 컨텍스트 전파 | 두 개의 서로 다른 컨텍스트가 존재합니다. 미들웨어에서 설정되는 nexus `ContextManager`는 `ResolutionStrategy`와 테넌트별 DI에 공급되고, `rlsContext.runAsync`로 설정되는 `@kysera/rls` 인증 컨텍스트는 RLS `@Filter`/`@Allow` 규칙에 공급됩니다. 캐시 및 속도 제한 키는 메서드 인자에서 가져옵니다. |
| RLS 우회 | `@BypassRLS`는 구조적 우회 수단입니다. 모든 사용 사례에 문서화된 정당한 사유가 필요하며, 감사 로그와 함께 사용해야 합니다. |
| 캐시 키 접두사 | 항상 메서드 인자에서 가져온 테넌트를 `keyGenerator`에 포함하세요. 원시 ID만으로 키를 생성해서는 안 됩니다. |
| 테넌트별 데이터베이스(고급) | 물리적 격리가 필요한 경우 명명된 연결을 여러 개 등록(`TitanDatabaseModule.forRoot({ connections: { tenantA, tenantB }})`)하고 컨텍스트 기반 프로바이더가 올바른 연결을 선택하도록 합니다. |
| 속도 제한 키 | 테넌트 범위 키를 사용하면 한 테넌트가 다른 테넌트의 허용량을 소진하는 것을 방지할 수 있습니다. |
| JWT 클레임 | `tenantId`와 `tier`는 반드시 JWT의 서명된 클레임이어야 합니다. 클라이언트가 임의로 제공할 수 없어야 합니다. |
| 전략의 순수성 | `ResolutionStrategy`의 `applies`/`select`와 프로바이더의 `provide`는 컨텍스트에 대한 순수 함수여야 합니다. 부수 효과가 있으면 테스트가 불가능해지고 실행 순서에 의존하게 됩니다. |

## 프로덕션 체크리스트 {#production-checklist}

- [ ] **JWT가 `tenantId`와 `tier`를 서명된 클레임으로 포함하고 있음** (헤더로 전달받지 않음)
- [ ] **모든 리포지토리에 테넌트 범위를 위한 `@Filter`가 적용되어 있거나** 정당한 사유가 있는 `@BypassRLS`가 적용됨
- [ ] **모든 캐시 키에 예외 없이 테넌트 접두사가 포함됨**
- [ ] **속도 제한 키에도 동일하게 테넌트 접두사가 포함됨**
- [ ] **`STORAGE`(또는 테넌트 조건부 프로바이더)가 요청 단위로 리졸브됨** (요청 스코프) — `Singleton`을 사용하면 첫 번째 테넌트의 인스턴스가 모든 사용자에게 캐시됨
- [ ] **교차 테넌트 쿼리(관리자 플로우)가 감사됨** — 모든 `@BypassRLS` 호출이 로깅됨
- [ ] **`TENANT_ID`와 `USER_TIER` 컨텍스트 키가 한 곳에 정의되어** 모든 곳에서 임포트됨 — 키 오타는 조용히 격리를 깨뜨림
- [ ] **통합 테스트가 교차 테넌트 접근 시도를 검증함** — 유출 시도 시 접근 허용이 아니라 빈 결과가 반환되는지 단언함

## 멀티테넌트에 특화된 안티패턴 {#anti-patterns-specific-to-multi-tenant}

- **테넌트 접두사 없는 캐싱.** 테넌트 A의 캐시 히트가 테넌트 B에게 반환됩니다. 코드 리뷰에서 놓치기 쉬우므로 `@Cacheable`에 `keyGenerator`를 필수로 요구하는 린트 규칙으로 잡아내세요.
- **`Singleton` 컨텍스트 기반 프로바이더.** 첫 번째 테넌트의 인스턴스가 영원히 캐시됩니다. 항상 `Scope.Request`를 사용하세요.
- **풀 제한 없는 테넌트별 데이터베이스 연결.** 테넌트 100개 × 풀 최대치 20개인 파드 하나만으로도 연결이 2,000개가 되며, Postgres는 수백 개를 넘기면 연결을 거부합니다.
- **감사 추적 없는 `@BypassRLS`.** 모든 우회 호출을 로깅하는 메서드별 감사 데코레이터를 사용하세요.
- **헤더에서 가져오는 `tenantId`.** 쉽게 위조될 수 있습니다. 항상 서명된 JWT 클레임에서 도출하세요.

## 함께 보기 {#see-also}

- [API 서비스 스택](./api-service.md) — 이 레시피가 확장하는 기본 스택
- [DI / 컨텍스트 기반 주입](../di/contextual-injection.md) — 기반이 되는 패턴
- [`titan-database` RLS](../modules/database.mdx#row-level-security) — `@Policy`, `@Filter`, `@Allow`, `@Deny`, `@BypassRLS`
- [`titan-cache`](../modules/cache.mdx) — 테넌트별 키를 위한 `keyGenerator`
- [`titan-ratelimit`](../modules/ratelimit.mdx) — 등급별 요금제
