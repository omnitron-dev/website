---
sidebar_position: 3
id: "tr/auth/abac-conditions"
slug: "/tr/docs/auth/abac-conditions"
title: "ABAC Koşulları"
description: "PolicyEngine ve @Auth ile bağlamsal erişim politikalarını (zaman pencereleri, IP kuralları, hız sınırları, özellik bayrakları ve özel koşullar) değerlendirin."
locale: "tr"
canonicalId: "auth/abac-conditions"
canonicalSha256: "3577fdc22ccf1124"
---

# ABAC Koşulları {#abac-conditions}

`PolicyEngine`, `PolicyDefinition`, `BuiltInPolicies` ve `@Auth({ policies })`
`@omnitron-dev/titan/netron/auth` içinde uygulanır ve zorunlu kılınır. Rol +
izin denetimi yeterli olmadığında — erişim aynı zamanda çağıranın **ne zaman**,
**nereden** veya **ne kadar yakın zamanda kimlik doğrulaması yaptığına** da bağlı
olduğunda — `PolicyEngine` üzerine yerleşik veya özel bir ABAC politikası
kaydedin.

Bir `PolicyDefinition`, isteğin `ExecutionContext` nesnesini alan ve bir
`PolicyDecision` döndüren, adlandırılmış, asenkron ve yan etkisiz bir işlevdir.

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

| Fabrika                                          | Üretilen politika adı / amacı                                  |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                  | Anonim çağıranları reddet                                      |
| `requireRole(role)`                              | Tek bir rol gerekli                                            |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Birden fazla rolü birleştir                                    |
| `requirePermission(perm)`                        | Tek bir izin gerekli (joker karakter destekli)                 |
| `requireAnyPermission([…])`                      | Herhangi biri                                                  |
| `requirePermissionPattern(pattern)`              | Çağıran izinlerini bir glob/regex deseniyle eşleştir           |
| `requireResourceOwner()`                         | `auth.userId === resource.owner`                               |
| `requireTimeWindow(start, end, tz?)`             | Günün saat aralığı penceresi (`cacheable: false`)              |
| `requireBusinessHours(config)`                   | İş günü ve mesai saati penceresi (`cacheable: false`)          |
| `requireIP([…])` / `blockIP([…])`                | IP izin (`ip:whitelist:...`) / engelleme (`ip:blacklist:...`) listeleri |
| `requireIPRange(cidr)`                           | Bir CIDR bloğu içindeki çağıranlara izin ver                   |
| `requireAttribute(path, value)`                  | `ExecutionContext` üzerinde isteğe bağlı noktalı yol eşleşmesi (ör. `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`   | OAuth2/OIDC kapsamı                                            |
| `rateLimit(maxRequests, windowMs)`               | Çağıran başına bellek içi hız sınırı (`cacheable: false`)      |
| `requireRateLimit(logger, config)`               | Günlükleyici destekli yapılandırılabilir hız sınırı (`cacheable: false`) |
| `requireTenantIsolation()`                       | Çok kiracılı değişmez: aktörün kiracısı === kaynağın kiracısı  |
| `requireEnvironment(env)`                        | Yalnızca belirli bir dağıtım ortamında izin ver                |
| `requireFeatureFlag(flag, enabled?)`             | Bir özellik bayrağının arkasına kilitle (`feature:<flag>:<enabled>`) |

## Özel politikalar {#custom-policies}

Özel bir politika düz bir nesnedir — onu PolicyEngine üzerine kaydedin ve
`@Auth` içinden adıyla referans verin:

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

// Direct blacklist — BuiltInPolicies.blockIP(['203.0.113.10']) generates 'ip:blacklist:203.0.113.10'
// (already returns { allowed: !blocked }; do NOT wrap it in `not`, which would allow ONLY the blocked IP!)
@Auth({ policies: ['ip:blacklist:203.0.113.10'] })

// NOT — negate an allow-policy (e.g. deny in production)
@Auth({ policies: { not: 'env:production' } })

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

> **Zamana ve hıza duyarlı özel politikalarda `cacheable: false` ayarlayın.**
> `PolicyEngine`, `policy.cacheable === false` olmadığı sürece politika kararlarını
> varsayılan olarak 60 saniye boyunca önbelleğe alır. Yerleşik zaman penceresi ve
> hız sınırı fabrikaları `cacheable: false` değerini otomatik olarak ayarlar;
> özel bir kademeli MFA veya zamana bağlı politikada bunun atlanması, süresi
> dolmuş bir denetimin 60 saniyeye kadar geçmeye devam etmesine yol açabilir.

`or` / `evaluateAny`, bir dal izin verdiği anda sırayla kısa devre yapar;
`and` / `evaluateAll` tüm dalları `Promise.all` aracılığıyla eşzamanlı olarak
çalıştırır (kısa devre **yapmaz**).

## Hata semantiği {#failure-semantics}

`enforceMethodAuthorization`, `message` alanı
`PolicyDecision.reason || 'Access denied by policy'` olan bir `TitanError`
(`ErrorCode.FORBIDDEN`) oluşturur ve HTTP aktarımı bu mesajı doğrudan HTTP
`403` JSON yanıtına serileştirir. `PolicyDecision.reason` alanını çağıranlar
için genel ve güvenli tutun — `reason` içine asla dahili tanılama bilgileri,
zaman damgaları, gizli eşikler veya hesap durumu koymayın. Yalnızca operatöre
yönelik ayrıntıları `PolicyDecision.metadata` içine ve denetim günlüğünüze
koyun (bkz. [Denetim izi](./audit-trail.md)).

## Çağrı başına yapılandırma {#per-call-configuration}

Yerleşik politikalardan birkaçı kapıya özgü parametreler alır.
`@Auth({ policies })`, **politika adı dizelerini** `PolicyEngine` kayıt
defterine karşı çözümler — satır içi politika nesnelerini kabul etmez — bu
nedenle parametreli fabrikayı önyükleme sırasında bir kez kaydedin, ardından
fabrikanın ürettiği adla ona referans verin:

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

Her fabrika `name` değerini argümanlarından deterministik olarak türetir
(bkz. `BuiltInPolicies` kaynak kodu), böylece kayıtlı örnek ile `@Auth`
referansı senkronize kalır.

## Ayrıca bakınız {#see-also}

- [İzinler](./permissions.md) — durumların yaklaşık %80'ini kapsayan daha
  basit, yalnızca izin tabanlı kapı.
- [Kullanıcı bazlı geçersiz kılmalar](./overrides.md) — rolden türetilen
  izinlerin üzerine eklenen ek yetkiler.
- [Denetim izi](./audit-trail.md) — her politika kararı reddetme nedeni ile
  denetim günlüğüne kaydedilir.
