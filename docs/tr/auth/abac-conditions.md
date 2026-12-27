---
sidebar_position: 3
id: "tr/auth/abac-conditions"
slug: "/tr/docs/auth/abac-conditions"
title: "ABAC Koşulları"
description: "Zaman aralıkları, ağ koşulları ve yakın zamanda gerçekleşmiş kimlik doğrulama gibi bağlamsal erişim kurallarını değerlendirmeye yönelik tasarım önerisi."
locale: "tr"
canonicalId: "auth/abac-conditions"
canonicalSha256: "07943e4c92523e86"
---

# ABAC Koşulları {#abac-conditions}

:::caution{title="Tasarım RFC'si"}
ABAC koşulları (günün saati, IP, güncel MFA kapıları), planlanan yetkilendirme yığınının bir parçasıdır. Günümüz Omnitron'u istek özniteliği yüklemlerini değerlendirmez; aşağıdaki politika yapıları hedef tasarımı yansıtmaktadır.
:::

Rol + izin kontrolünün yeterli olmadığı durumlarda — erişimin, çağıranın **ne zaman**, **nereden** veya **ne kadar yakın zamanda kimlik doğrulaması yaptığına** da bağlı olduğu durumlarda — bir ABAC politikası yazın.

Bir `PolicyDefinition`, isteğin `ExecutionContext` nesnesini alan ve bir `PolicyDecision` döndüren adlandırılmış, asenkron, yan etkisiz bir fonksiyondur.

```ts
interface PolicyDefinition {
  name: string;
  description?: string;
  tags?: string[];
  evaluate: (ctx: ExecutionContext) => Promise<PolicyDecision> | PolicyDecision;
}

interface PolicyDecision {
  allowed: boolean;
  reason?: string;
  metadata?: Record<string, unknown>;
}
```

## Yerleşik politikalar {#built-in-policies}

`BuiltInPolicies` yaygın kullanılan yapıları hazır olarak sunar:

| Fabrika                                          | Amaç                                                           |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                   | Anonim çağıranları reddeder                                    |
| `requireRole(role)`                               | Tek bir rol gerektirir                                         |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Birden fazla rolü birleştirir                                  |
| `requirePermission(perm)`                         | Tek bir izin gerektirir (joker karakter destekli)              |
| `requireAnyPermission([…])`                       | Herhangi biri                                                  |
| `requireResourceOwner()`                          | `auth.userId === resource.owner`                               |
| `requireTimeWindow(start, end, tz?)`              | Günün belirli bir saat aralığı                                 |
| `requireIP([…])` / `blockIP([…])`                 | IP izin / engelleme listeleri                                  |
| `requireAttribute(path, value)`                   | `ExecutionContext` üzerinde noktalı yol ile rastgele eşleştirme (ör. `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`    | OAuth2/OIDC kapsamı                                            |
| `rateLimit(maxRequests, windowMs)`                | Çağıran bazında hız sınırı (kota aşıldığında politika red kararı döndürür) |
| `requireTenantIsolation()`                        | Çok kiracılı değişmez kural: aktörün kiracısı === kaynağın kiracısı |
| `requireEnvironment(env)`                         | Yalnızca belirli bir dağıtım ortamında izin verir              |
| `requireFeatureFlag(flag, enabled?)`              | Bir özellik bayrağı arkasına kapı koyar                        |

## Özel politikalar {#custom-policies}

Özel bir politika yalın bir nesnedir — bunu
PolicyEngine üzerinde kaydedin ve `@Auth` üzerinden adıyla referans verin:

```ts
// my-policies.ts
import type { PolicyDefinition } from '@omnitron-dev/titan/netron/auth';

export const requireRecentMfa = (maxAgeSeconds: number): PolicyDefinition => ({
  name: `recent-mfa:${maxAgeSeconds}s`,
  description: `Caller must have stepped up MFA within the last ${maxAgeSeconds} seconds`,
  tags: ['mfa', 'step-up'],
  evaluate: (ctx) => {
    const stepUpAt = (ctx.auth?.metadata as { stepUpAt?: number } | undefined)?.stepUpAt;
    if (!stepUpAt) return { allowed: false, reason: 'No step-up MFA in session' };
    const ageMs = Date.now() - stepUpAt;
    if (ageMs > maxAgeSeconds * 1000) {
      return { allowed: false, reason: `Step-up MFA expired (${Math.floor(ageMs / 1000)}s ago)` };
    }
    return { allowed: true };
  },
});

// app bootstrap
policyEngine.registerPolicy(requireRecentMfa(300));

class Transfers {
  @Auth({ policies: ['recent-mfa:300s'] })
  async transferLargeAmount(request: TransferRequest) {
    return ledger.submit(request);
  }
}
```

## Bileşim {#composition}

```ts
// AND (default)
@Auth({ policies: ['role:admin', 'recent-mfa:300s'] })

// OR
@Auth({ policies: { any: ['role:admin', 'role:security'] } })

// NOT
@Auth({ policies: { not: 'block-ip:tor-exits' } })

// Nested
@Auth({
  policies: {
    and: [
      'role:admin',
      { or: ['recent-mfa:300s', 'feature-flag:mfa-bypass'] },
    ],
  },
})
```

Motor, belirleyici olan ilk dalda kısa devre yapar — AND
bir yaprak reddettiği anda başarısız olur, OR ise bir
yaprak izin verdiği anda başarılı olur.

## Başarısızlık semantiği {#failure-semantics}

`PolicyDecision.reason`, `false` kararıyla birlikte denetim
günlüğüne kaydedilir; böylece operatör hangi kapının neden
reddettiğini görebilir. Nedeni yöneticilere aynı denetim günlüğü
arayüzü üzerinden gösterin (bkz. [Denetim izi](./audit-trail.md));
çağıran tarafa asla geri döndürmeyin — bu bir bilgi sızıntısıdır.

## Çağrı bazlı yapılandırma {#per-call-configuration}

Yerleşik politikalardan bazıları kapıya özgü parametreler alır.
`@Auth({ policies })`, **politika adı dizgelerini** `PolicyEngine`
kayıt defterine göre çözümler — satır içi politika nesnelerini
kabul etmez — bu nedenle parametreli fabrikayı başlatma
aşamasında bir kez kaydedin, ardından fabrikanın ürettiği adla
ona referans verin:

```ts
// bootstrap — register the parametrised instances
policyEngine.registerPolicies([
  BuiltInPolicies.rateLimit(100, 60_000),                                   // name: ratelimit:100/60000
  BuiltInPolicies.requireTimeWindow('09:00', '18:00', 'Europe/Berlin'),     // name: time:09:00-18:00:Europe/Berlin
  BuiltInPolicies.requireFeatureFlag('beta-checkout-v2', true),             // name: feature:beta-checkout-v2:true
]);

// service — reference by generated name
@Auth({
  policies: [
    'ratelimit:100/60000',
    'time:09:00-18:00:Europe/Berlin',
    'feature:beta-checkout-v2:true',
  ],
})
```

Her fabrika, `name` değerini argümanlarından deterministik
olarak türetir (bkz. `BuiltInPolicies` kaynak kodu); böylece
kayıtlı örnek ile `@Auth` referansı senkronize kalır.

## Ayrıca bakınız {#see-also}

- [İzinler](./permissions.md) — vakaların yaklaşık %80'ini
  kapsayan, yalnızca izne dayalı daha basit kapı.
- [Kullanıcı bazlı geçersiz kılmalar](./overrides.md) — rolden
  türetilen izinlerin üzerine eklenen ilave yetkiler.
- [Denetim izi](./audit-trail.md) — her politika kararı,
  reddetme nedeni ile birlikte denetim günlüğüne kaydedilir.
