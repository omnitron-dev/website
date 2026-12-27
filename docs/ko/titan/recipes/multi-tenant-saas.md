---
sidebar_position: 6
id: "ko/titan/recipes/multi-tenant-saas"
slug: "/ko/docs/titan/recipes/multi-tenant-saas"
title: "멀티테넌트 SaaS"
description: "테넌트 격리 데이터베이스(RLS), 테넌트별 컨텍스트 주입, 테넌트 범위 속도 제한(rate limit)."
locale: "ko"
canonicalId: "titan/recipes/multi-tenant-saas"
canonicalSha256: "6045c30932867097"
---

# 멀티테넌트 SaaS {#multi-tenant-saas}

하나의 프로세스가 여러 테넌트를 동시에 처리하면서도 테넌트 간에 데이터를 **절대** 유출해서는 안 되는 SaaS 백엔드입니다. 다음 세 가지 핵심 기본 요소가 이를 안전하고 인체공학적으로 구현해 줍니다.

1. **데이터베이스 수준의 행 수준 보안(Row-level security, RLS).** 모든 쿼리가 현재 테넌트로 자동 제한됩니다.
2. **DI 컨테이너의 컨텍스트 기반 주입.** 동일한 서비스 토큰이 코드의 인지 없이도 테넌트별로 서로 다른 프로바이더를 해석할 수 있습니다.
3. **테넌트 범위의 속도 제한(Rate limit).** 프로세스 단위가 아니라 테넌트별로 free / pro / enterprise 등급이 적용됩니다.

이 레시피는 [API 서비스 스택](./api-service.md)을 확장한 것입니다. 먼저 해당 문서를 읽어보시기 바라며, 여기에서는 그 위에 덧붙여지는 테넌트 격리 패턴의 차이점을 다룹니다.

## 전체 구조 {#shape}

- **신원(Identity) → 테넌트.** JWT에 `tenantId`가 포함되며, 인증 미들웨어가 이를 요청 컨텍스트에 설정합니다.
- **모든 쿼리에서의 RLS 적용.** 리포지토리의 `@Policy`, `@Filter`, `@Allow`, `@Deny`가 `tenantId`를 기준으로 결과를 제한합니다.
- **테넌트별 의존성 해석.** `STORAGE` 토큰은 enterprise 테넌트에는 S3로, free 등급에는 로컬 디스크로 해석됩니다. 동일한 코드로 서로 다른 백엔드를 사용합니다.
- **등급별 제한.** 각 테넌트의 속도 제한은 해당 테넌트의 요금제를 반영합니다.
- **테넌트별 캐시 키.** 캐시 키에 테넌트 접두사를 포함하여 캐시 읽기가 테넌트 경계를 넘지 않도록 합니다.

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

## 테넌트 컨텍스트 설정 {#setting-the-tenant-context}

JWT 검증 후 요청 컨텍스트에 `tenantId`를 기록하는 커스텀 인증 미들웨어 단계입니다.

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

모든 `@Service` 메서드 실행 전에 동작하도록 Netron 미들웨어(또는 트랜스포트 어댑터)로 연결하세요.

## 테넌트별 DI — 컨텍스트 기반 프로바이더 {#per-tenant-di--contextual-providers}

의도는 명확합니다. 단일 `STORAGE` 토큰이 enterprise 테넌트에서는 S3로, free 등급에서는 로컬 디스크로 해석되어, 비즈니스 로직에 `if` 문이 새어 나오지 않으면서 동일한 서비스 코드로 서로 다른 백엔드를 사용하는 것입니다.

`createContextAwareProvider`는 `ContextAwareProvider` 인터페이스를 감싸는 항등 헬퍼(identity helper)로, `provide(context)` 메서드와 선택적 `canProvide(context)` 가드를 가진 단일 객체입니다(`packages/titan/src/nexus/context.ts`의 `createContextAwareProvider`). 여기에는 `strategies` 배열이나 `factory` 키가 **없으며**, 분기 처리는 `provide` 내부에 위치하고 테넌트 정보는 해석 컨텍스트의 `metadata`에서 읽어옵니다.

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

테넌트 정보가 `context.metadata`에 담기는 이유는 `ContextManager.createResolutionContext`가 활성 `ContextProvider`를 `metadata`에 병합하기 때문입니다(따라서 미들웨어가 설정한 `TENANT_ID`와 내장 `ContextKeys.Tenant`를 그 안에서 확인할 수 있습니다). 내장 `ResolutionStrategy` 클래스(`TenantStrategy` 등)는 **별개의** 메커니즘으로, `ContextManager.selectProvider()`가 등록된 *여러* 프로바이더 중 하나를 선택할 때 사용되며 `createContextAwareProvider`에 전달되지 않습니다.

요청마다 `provide` 콜백이 다시 실행되도록 `storageProvider`는 **`Scope.Request`**로 해석하세요(`Singleton`을 사용하면 첫 번째 테넌트의 백엔드가 모든 사용자에게 캐시됩니다). 전체 컨텍스트 기반 프로바이더 모델, `@InjectContext`, 그리고 커스텀 `ResolutionStrategy` 작성 방법은 [DI / 컨텍스트 기반 주입](../di/contextual-injection.md)을 참고하세요.

## 모든 리포지토리의 RLS 적용 {#rls-on-every-repository}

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

RLS 컨텍스트는 쿼리 주변에서 `rlsContext.runAsync(...)`(`@kysera/rls` 제공)로 설정합니다. 모든 요청이 해당 테넌트의 컨텍스트 내에서 실행되도록 인증 미들웨어에서 연결하세요.

```typescript
import { rlsContext } from '@kysera/rls';

return rlsContext.runAsync(
  { auth: { userId, tenantId, roles, isSystem: false }, timestamp: new Date() },
  async () => this.ordersRepo.findAll(),   // automatically filtered by tenant_id
);
```

그러면 `OrdersRepository`를 통한 모든 일반 쿼리는 활성 RLS 컨텍스트의 테넌트로 제한됩니다. `@BypassRLS`는 테넌트 간(cross-tenant) 작업을 위한 명시적 우회 수단이며, 모든 사용 사례는 반드시 감사(audit)되어야 합니다.

> RLS 강제 적용을 위해서는 연결에 Kysera `rlsPlugin`이 활성화되어 있어야 합니다(`kysera.plugins`에 추가). `@Policy`/`@Filter`/`@Allow`/`@Deny` 데코레이터는 규칙을 선언하고, 실제 강제 적용은 플러그인이 담당합니다.

## 테넌트 범위 캐시 키 {#tenant-scoped-cache-keys}

`@Cacheable`의 `keyGenerator`/`tags` 콜백은 주변 컨텍스트(ambient context)가 아니라 **메서드 인자**(`(...args)`)를 전달받습니다. 따라서 키 접두사로 사용할 `tenantId`는 인자를 통해 접근 가능해야 하며, 가장 간단한 계약은 이를 명시적으로 전달하는 것입니다.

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

캐시 키에는 `tenantId` 접두사가 붙으므로 테넌트 A의 캐시 적중(cache hit) 결과가 테넌트 B로 반환될 수 **없습니다**. (파라미터 대신 요청 컨텍스트에서 테넌트를 가져오고 싶다면, 메서드 본문 내부의 nexus `ContextManager`에서 읽어온 뒤 `keyGenerator` 대신 `keyPrefix`와 호출별 캐시 핸들을 조합해 키를 구성하세요.)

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

서비스 내부에서는 다음과 같이 사용합니다. `@RateLimit`는 옵션 객체만 받으며, `keyGenerator`는 컨텍스트가 아닌 메서드 인자를 전달받고 `tier`는 등급 이름 문자열입니다. 테넌트(와 해석된 등급)를 인자로 전달하세요.

```typescript
@Public()
@RateLimit({
  tier:         'pro',                              // tier name from this tenant's plan
  keyGenerator: (tenantId: string) => `tenant:${tenantId}`,
})
async create(tenantId: string, input: CreateInput) { /* … */ }
```

> 또한 이 데코레이터에는 리미터가 `__rateLimitService__`(`@Inject(RATE_LIMIT_SERVICE_TOKEN)`)로 주입되어야 합니다(API 서비스 스택 참고). 그렇지 않으면 모든 요청을 조용히 허용해 버립니다.

## 모듈 간 연결 시 유의사항 {#cross-module-wiring-notes}

| 관심사                           | 연결 세부 사항                                                                                                                                                                                    |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 컨텍스트 전파                    | 두 개의 서로 다른 컨텍스트가 존재합니다. nexus `ContextManager`(미들웨어에서 설정)는 `ResolutionStrategy`와 테넌트별 DI에 정보를 공급하고, `@kysera/rls` 인증 컨텍스트(`rlsContext.runAsync`로 설정)는 RLS `@Filter`/`@Allow` 규칙에 정보를 공급합니다. 캐시 및 속도 제한 키는 메서드 인자에서 가져옵니다 |
| RLS 우회                         | `@BypassRLS`는 구조적인 예외 처리입니다. 모든 사용 사례에는 문서화된 정당한 사유가 필요하며 감사 로그와 함께 사용해야 합니다                                                                        |
| 캐시 키 접두사                   | 항상 테넌트 정보를(메서드 인자에서 받아) `keyGenerator`에 포함하세요. 원시 ID만으로 키를 생성해서는 안 됩니다                                                                                     |
| 테넌트별 데이터베이스(고급)      | 물리적 격리가 필요한 경우 여러 명명된 연결을 등록(`TitanDatabaseModule.forRoot({ connections: { tenantA, tenantB }})`)하고 컨텍스트 기반 프로바이더가 올바른 연결을 선택하도록 구성합니다          |
| 속도 제한 키                     | 테넌트 범위 키를 사용하여 한 테넌트가 다른 테넌트의 허용량을 소진하는 것을 방지합니다                                                                                                              |
| JWT 클레임                       | `tenantId`와 `tier`는 반드시 JWT의 서명된 클레임이어야 하며, 클라이언트가 임의로 제공할 수 없어야 합니다                                                                                           |
| 전략 순수성                      | `ResolutionStrategy`의 `applies`/`select`(및 프로바이더의 `provide`)는 컨텍스트에 대한 순수 함수여야 합니다. 부수 효과가 있으면 테스트가 불가능해지고 실행 순서에 의존하게 됩니다                  |

## 프로덕션 체크리스트 {#production-checklist}

- [ ] **JWT에 `tenantId`와 `tier`가 서명된 클레임으로 포함됨** (헤더로 전달받지 않음)
- [ ] **모든 리포지토리에 테넌트 범위용 `@Filter`가 있음** 또는 `@BypassRLS` 사용 사유가 정당화됨
- [ ] **모든 캐시 키에 테넌트 접두사가 포함됨** — 예외 없음
- [ ] **속도 제한 키에 테넌트 접두사가 포함됨** — 동일 원칙 적용
- [ ] **`STORAGE`(또는 테넌트 조건부 프로바이더)가 요청 단위로 해석됨** (요청별 스코프) — `Singleton`은 첫 번째 테넌트의 인스턴스를 모든 사용자에게 캐시함
- [ ] **테넌트 간 쿼리(관리자 흐름)에 대한 감사 적용** — 모든 `@BypassRLS` 호출이 로깅됨
- [ ] **`TENANT_ID` 및 `USER_TIER` 컨텍스트 키가 한 곳에 정의되어** 모든 곳에서 임포트됨 — 키 오타는 조용히 격리를 깨뜨림
- [ ] **통합 테스트가 테넌트 간 접근 시도를 검증함** — 유출 시도 시 접근 허용이 아니라 빈 결과를 반환하는지 단언(assert)

## 멀티테넌트 전용 안티패턴 {#anti-patterns-specific-to-multi-tenant}

- **테넌트 접두사 없는 캐싱.** 테넌트 A의 캐시 적중 결과가 테넌트 B에게 반환됩니다. 코드 리뷰에서 놓치기 쉬우므로 `@Cacheable`에 `keyGenerator`를 필수로 요구하는 린트 규칙으로 잡아내세요.
- **`Singleton` 컨텍스트 기반 프로바이더.** 첫 번째 테넌트의 인스턴스가 영구적으로 캐시됩니다. 항상 `Scope.Request`를 사용하세요.
- **풀(pool) 제한 없는 테넌트별 데이터베이스 연결.** 테넌트가 100개인 파드(pod)에서 풀 최대치가 20이면 연결이 2,000개에 달하며, Postgres는 수백 개를 넘어가면 연결을 거부합니다.
- **감사 추적 없는 `@BypassRLS`.** 모든 우회 호출을 로깅하는 메서드별 감사 데코레이터를 사용하세요.
- **헤더에서 가져온 `tenantId`.** 쉽게 스푸핑될 수 있습니다. 항상 서명된 JWT 클레임에서 추출하세요.

## 관련 문서 {#see-also}

- [API 서비스 스택](./api-service.md) — 이 레시피가 확장하는 기반 문서
- [DI / 컨텍스트 기반 주입](../di/contextual-injection.md) — 기반이 되는 핵심 패턴
- [`titan-database` RLS](../modules/database.mdx#row-level-security) — `@Policy`, `@Filter`, `@Allow`, `@Deny`, `@BypassRLS`
- [`titan-cache`](../modules/cache.mdx) — 테넌트별 키를 위한 `keyGenerator`
- [`titan-ratelimit`](../modules/ratelimit.mdx) — 등급별 요금제 제한
