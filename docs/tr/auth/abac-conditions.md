---
sidebar_position: 3
id: "tr/auth/abac-conditions"
slug: "/tr/docs/auth/abac-conditions"
title: "ABAC Koşulları"
description: "PolicyEngine ve @Auth ile bağlamsal erişim politikalarını (zaman pencereleri, IP kuralları, hız sınırları, özellik bayrakları ve özel koşullar) değerlendirin."
locale: "tr"
canonicalId: "auth/abac-conditions"
canonicalSha256: "62aa1c870ab55f63"
---

# ABAC Koşulları {#abac-conditions}

`PolicyEngine`, `PolicyDefinition`, `BuiltInPolicies` ve `@Auth({ policies })`, `@omnitron-dev/titan/netron/auth` içinde uygulanır ve yürütülür. Rol + izin denetimi yeterli olmadığında — erişim aynı zamanda çağıranın **ne zaman**, **nereden** veya **ne kadar yakın zamanda kimlik doğruladığına** bağlı olduğunda — `PolicyEngine` üzerine yerleşik veya özel bir ABAC politikası kaydedin.

Bir `PolicyDefinition`, isteğin `ExecutionContext` nesnesini alıp bir `PolicyDecision` döndüren adlandırılmış, asenkron ve yan etkisiz bir fonksiyondur.

```ts
interface PolicyDefinition {
  name: string;
  description?: string;
  tags?: string[];
  /** Default true (cached 60s by PolicyEngine); set false for time-sensitive or rate-limit policies. */
  cacheable?: boolean;
  evaluate: (ctx: ExecutionContext) => Promise<PolicyDecision> | PolicyDecision;
  onDestroy?: () => void;
}

interface PolicyDecision {
  allowed: boolean;
  reason?: string;
  metadata?: Record<string, unknown>;
}
```

## Yerleşik politikalar {#built-in-policies}

`BuiltInPolicies` yaygın kalıpları hazır olarak sunar:

| Factory                                          | Üretilen politika adı / amacı                                  |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                   | Anonim çağıranları reddeder                                    |
| `requireRole(role)`                               | Tek bir rol gerektirir                                         |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Birden fazla rolü birleştirir                                  |
| `requirePermission(perm)`                         | Tek bir izin gerektirir (joker karakter destekli)              |
| `requireAnyPermission([…])`                       | Herhangi biri                                                  |
| `requirePermissionPattern(pattern)`               | Çağıran izinlerini bir glob/regex deseniyle eşleştirir         |
| `requireResourceOwner()`                          | `auth.userId === resource.owner`                               |
| `requireTimeWindow(start, end, tz?)`              | Günün saat aralığı (`cacheable: false`)                        |
| `requireBusinessHours(config)`                    | İş günü ve çalışma saatleri penceresi (`cacheable: false`)     |
| `requireIP([…])` / `blockIP([…])`                 | IP izin (`ip:whitelist:...`) / engelleme (`ip:blacklist:...`) listeleri |
| `requireIPRange(cidr)`                            | Bir CIDR bloğu içindeki çağıranlara izin verir                 |
| `requireAttribute(path, value)`                   | `ExecutionContext` üzerinde isteğe bağlı noktalı yol eşleşmesi (ör. `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`    | OAuth2/OIDC kapsamı (scope)                                    |
| `rateLimit(maxRequests, windowMs)`                | Çağıran başına bellek içi hız sınırı (`cacheable: false`)      |
| `requireRateLimit(logger, config)`                | Logger destekli yapılandırılabilir hız sınırı (`cacheable: false`) |
| `requireTenantIsolation()`                        | Çok kiracılı değişmez: aktörün kiracısı === kaynağın kiracısı  |
| `requireEnvironment(env)`                         | Yalnızca belirli bir dağıtım ortamında izin verir              |
| `requireFeatureFlag(flag, enabled?)`              | Bir özellik bayrağı arkasında kapı oluşturur (`feature:<flag>:<enabled>`) |

## Özel politikalar {#custom-policies}

Özel bir politika yalın bir nesnedir — onu `PolicyEngine` üzerine kaydedin ve `@Auth` içinden adıyla referans verin:

```ts
// my-policies.ts
import type { PolicyDefinition } from '@omnitron-dev/titan/netron/auth';

export const requireRecentMfa = (maxAgeSeconds: number): PolicyDefinition => ({
  name: `recent-mfa:${maxAgeSeconds}s`,
  description: `Caller must have stepped up MFA within the last ${maxAgeSeconds} seconds`,
  tags: ['mfa', 'step-up'],
  cacheable: false, // required — PolicyEngine caches decisions for 60s by default!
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

## Birleştirme {#composition}

```ts
// AND (default)
@Auth({ policies: ['role:admin', 'recent-mfa:300s'] })

// OR
@Auth({ policies: { any: ['role:admin', 'role:security'] } })

// NOT — BuiltInPolicies.blockIP(['203.0.113.10']) generates 'ip:blacklist:203.0.113.10'
@Auth({ policies: { not: 'ip:blacklist:203.0.113.10' } })

// Nested — BuiltInPolicies.requireFeatureFlag('mfa-bypass') generates 'feature:mfa-bypass:true'
@Auth({
  policies: {
    and: [
      'role:admin',
      { or: ['recent-mfa:300s', 'feature:mfa-bypass:true'] },
    ],
  },
})
```

> **Zaman ve hız duyarlı özel politikalarda `cacheable: false` ayarını yapın.**
> `PolicyEngine`, `policy.cacheable === false` belirtilmediği sürece politika kararlarını varsayılan olarak 60 saniye boyunca önbelleğe alır. Yerleşik zaman penceresi ve hız sınırı üreteçleri `cacheable: false` değerini otomatik olarak ayarlar; özel bir kademeli (step-up) MFA veya zamana bağlı politikada bunu atlamak, süresi dolmuş bir denetimin 60 saniyeye kadar geçmeye devam etmesine yol açabilir.

Motor, ilk belirleyici dalda kısa devre yapar — AND bir yaprak reddettiği anda başarısız olur, OR ise bir yaprak izin verdiği anda başarılı olur.

## Başarısızlık semantiği {#failure-semantics}

`PolicyDecision.reason`, operatörün hangi kapının neden reddettiğini görebilmesi için `false` kararıyla birlikte denetim günlüğüne (audit-log) kaydedilir. Nedeni yöneticilere aynı denetim günlüğü kullanıcı arayüzü üzerinden gösterin (bkz. [Denetim izi](./audit-trail.md)); asla çağıran tarafa geri yansıtmayın — bu bir bilgi sızıntısıdır.

## Çağrı bazında yapılandırma {#per-call-configuration}

Yerleşik politikaların birkaçı kapıya özgü parametreler alır. `@Auth({ policies })`, **politika adı dizelerini** `PolicyEngine` kayıt defterine göre çözümler — satır içi politika nesneleri kabul etmez — bu nedenle parametreli üreteci başlangıçta (bootstrap) bir kez kaydedin, ardından üretecin oluşturduğu adla referans verin:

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

Her üreteç, `name` değerini argümanlarından deterministik olarak türetir (bkz. `BuiltInPolicies` kaynak kodu), böylece kayıtlı örnek ile `@Auth` referansı senkronize kalır.

## Ayrıca bakınız {#see-also}

- [İzinler](./permissions.md) — vakaların yaklaşık %80'ini kapsayan daha basit, yalnızca izin tabanlı kapı.
- [Kullanıcı bazında geçersiz kılmalar](./overrides.md) — rolden türetilen izinlerin üzerine eklenen izinler.
- [Denetim izi](./audit-trail.md) — her politika kararı reddetme nedeni ile birlikte denetim günlüğüne kaydedilir.
