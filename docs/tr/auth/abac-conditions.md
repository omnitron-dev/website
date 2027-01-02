---
sidebar_position: 3
id: "tr/auth/abac-conditions"
slug: "/tr/docs/auth/abac-conditions"
title: "ABAC Koşulları"
description: "PolicyEngine ve @Auth ile bağlamsal erişim politikalarını (zaman pencereleri, IP kuralları, hız sınırları, özellik bayrakları ve özel koşullar) değerlendirin."
locale: "tr"
canonicalId: "auth/abac-conditions"
canonicalSha256: "43d18f5ca41e9ca1"
---

# ABAC Koşulları {#abac-conditions}

`PolicyEngine`, `PolicyDefinition` ve `BuiltInPolicies`
`@omnitron-dev/titan/netron/auth` içinde yer alırken; `@Auth`, `@Public` ve `@Service`
dekoratörleri `@omnitron-dev/titan/decorators` paketinden gelir. Rol + izin
kontrolünün yeterli olmadığı durumlarda — erişimin çağıranın **ne zaman**,
**nerede** veya **ne kadar yakın zamanda kimlik doğrulaması yaptığına** da bağlı
olduğu senaryolarda — `PolicyEngine` üzerine yerleşik veya özel bir ABAC
politikası kaydedin.

Bir `PolicyDefinition`, isteğin `ExecutionContext` nesnesini alıp bir
`PolicyDecision` döndüren adlandırılmış, asenkron ve yan etkisiz (side-effect-free)
bir fonksiyondur.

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

`BuiltInPolicies` yaygın kullanım kalıplarını hazır olarak sunar:

| Fabrika                                          | Üretilen politika adı / amacı                                  |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                  | Anonim çağıranları reddeder                                    |
| `requireRole(role)`                              | Tek bir rol gerektirir                                         |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Birden fazla rolü birleştirir                                  |
| `requirePermission(perm)`                        | Tek bir izin gerektirir (joker karakter destekli)              |
| `requireAnyPermission([…])`                      | Herhangi biri                                                  |
| `requirePermissionPattern(pattern)`              | Çağıranın izinlerini iki nokta üst üste ile ayrılmış `*` segment joker karakterleriyle eşleştirir (`[^:]*`, en fazla 5 joker karakter; regex meta karakterleri kaçışlıdır) |
| `requireResourceOwner()`                         | `auth.userId === resource.owner` (yalnızca `policyEngine.evaluate()` üzerinden manuel `ExecutionContext` ile — Netron RPC `context.resource` alanını doldurmaz) |
| `requireTimeWindow(start, end, tz?)`             | Günün belirli saat aralığı (`cacheable: false`)                |
| `requireBusinessHours(config)`                   | İş günü ve çalışma saati penceresi (`cacheable: false`)        |
| `requireIP([…])` / `blockIP([…])`                | IP izin (`ip:whitelist:...`) / engelleme (`ip:blacklist:...`) listeleri |
| `requireIPRange(cidr)`                           | Bir CIDR bloğu içindeki çağıranlara izin verir                 |
| `requireAttribute(path, value)`                  | `ExecutionContext` üzerinde nokta ile ayrılmış rastgele yol eşleşmesi (ör. `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`   | OAuth2/OIDC kapsamı (scope)                                    |
| `rateLimit(maxRequests, windowMs)`               | Çağıran başına bellek içi hız sınırı (`cacheable: false`)      |
| `requireRateLimit(logger, config)`               | Logger destekli yapılandırılabilir hız sınırı (`cacheable: false`) |
| `requireTenantIsolation()`                       | Çok kiracılı (multi-tenant) değişmez kural: aktörün kiracısı === kaynağın kiracısı (yalnızca `policyEngine.evaluate()` üzerinden manuel `ExecutionContext` ile — Netron RPC `context.resource` alanını doldurmaz) |
| `requireEnvironment(env)`                        | Yalnızca belirli bir dağıtım ortamında izin verir (yalnızca `policyEngine.evaluate()` üzerinden manuel `ExecutionContext` ile — Netron RPC `context.environment.env` alanını doldurmaz) |
| `requireFeatureFlag(flag, enabled?)`             | Bir özellik bayrağı arkasına geçit koyar (`feature:<flag>:<enabled>`) |

## Özel politikalar {#custom-policies}

Özel bir politika sade bir nesnedir — bunu `PolicyEngine` üzerine
kaydedin ve `@Auth` içinden adıyla referans verin:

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
      return {
        allowed: false,
        reason: 'Step-up MFA required',
        metadata: { ageSeconds: Math.floor(ageMs / 1000) },
      };
    }
    return { allowed: true };
  },
});

// app bootstrap
policyEngine.registerPolicy(requireRecentMfa(300));

// Import `Auth`, `Public`, `Service` from '@omnitron-dev/titan/decorators'
@Service('transfers@1.0.0')
class Transfers {
  @Public()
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

// Direct blacklist — BuiltInPolicies.blockIP(['203.0.113.10']) generates 'ip:blacklist:203.0.113.10'
// (already returns { allowed: !blocked }; do NOT wrap it in `not`, which would allow ONLY the blocked IP!)
@Auth({ policies: ['ip:blacklist:203.0.113.10'] })

// NOT — negate an allow-policy built from Netron-populated fields
// (Do NOT use `env:*`, `requireResourceOwner()`, or `requireTenantIsolation()` directly in `@Auth`:
// Netron RPC does not populate `context.environment.env` or `context.resource`, so `{ not: 'env:production' }`
// would evaluate to allowed everywhere, including in production.)
@Auth({ policies: { not: 'role:guest' } })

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

> **Zaman ve hız duyarlı özel politikalarda `cacheable: false` ayarlayın.**
> `PolicyEngine`, `policy.cacheable === false` olarak belirtilmedikçe politika
> kararlarını varsayılan olarak 60 saniye boyunca önbelleğe alır. Yerleşik
> zaman penceresi ve hız sınırı fabrikaları `cacheable: false` değerini otomatik
> olarak ayarlar; özel bir kademeli MFA veya süre sınırlı politikada bunu
> belirtmemek, süresi dolmuş bir kontrolün 60 saniyeye kadar geçerli sayılmaya
> devam etmesine yol açabilir.

`or` / `evaluateAny`, dallardan biri izin verdiği anda sıralı olarak kısa devre
yapar; `and` / `evaluateAll` ise tüm dalları `Promise.all` ile eşzamanlı olarak
çalıştırır (kısa devre **yapmaz**).

## Hata semantiği {#failure-semantics}

`enforceMethodAuthorization`, `message` alanı `PolicyDecision.reason || 'Access denied by policy'`
olan bir `TitanError` (`ErrorCode.FORBIDDEN`) oluşturur ve HTTP aktarımı bu
mesajı doğrudan HTTP `403` JSON yanıtına serileştirir. `PolicyDecision.reason`
değerini çağıranlar için genel ve güvenli tutun — `reason` içine hiçbir zaman
iç tanılama bilgileri, zaman damgaları, gizli eşikler veya hesap durumu koymayın.
Yalnızca operatörlere yönelik ayrıntıları `PolicyDecision.metadata` içine ve
denetim günlüğünüze yazın (bkz. [Denetim izi](./audit-trail.md)).

## Çağrı bazlı yapılandırma {#per-call-configuration}

Yerleşik politikalardan bazıları ilgili geçide özgü parametreler alır.
`@Auth({ policies })`, **politika adı dizgelerini** `PolicyEngine` kayıt
defterine karşı çözümler — satır içi politika nesneleri kabul etmez — bu
nedenle parametreli fabrikayı önyükleme sırasında bir kez kaydedin, ardından
fabrikanın ürettiği adla referans verin:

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

Her fabrika kendi `name` değerini argümanlarından deterministik olarak türetir
(bkz. `BuiltInPolicies` kaynak kodu), böylece kayıtlı örnek ile `@Auth`
referansı senkronize kalır.

## Ayrıca bkz. {#see-also}

- [İzinler](./permissions.md) — vakaların yaklaşık %80'ini kapsayan,
  yalnızca izne dayalı daha basit geçit.
- [Kullanıcı bazlı geçersiz kılmalar](./overrides.md) — rolden türetilen
  izinlerin üzerine eklenen ilave yetkiler.
- [Denetim izi](./audit-trail.md) — `PolicyEngine` örneğine bir `AuditLogger`
  sağlandığında politika kararları (reddetme nedeni dahil)
  `auditLogger.logAuth(...)` aracılığıyla denetim günlüğüne kaydedilir.
