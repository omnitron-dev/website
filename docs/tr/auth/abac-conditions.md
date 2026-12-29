---
sidebar_position: 3
id: "tr/auth/abac-conditions"
slug: "/tr/docs/auth/abac-conditions"
title: "ABAC Koşulları"
description: "PolicyEngine ve @Auth ile bağlamsal erişim politikalarını (zaman pencereleri, IP kuralları, hız sınırları, özellik bayrakları ve özel koşullar) değerlendirin."
locale: "tr"
canonicalId: "auth/abac-conditions"
canonicalSha256: "c71033c0234586c0"
---

# ABAC Koşulları {#abac-conditions}

`PolicyEngine`, `PolicyDefinition`, `BuiltInPolicies` ve `@Auth({ policies })`,
`@omnitron-dev/titan/netron/auth` içinde uygulanır ve zorunlu kılınır. Rol +
izin kontrolünün yeterli olmadığı durumlarda — erişim aynı zamanda çağırının
**ne zaman**, **nereden** veya **ne kadar yakın zamanda kimlik doğrulaması yapılarak**
gerçekleştiğine de bağlı olduğunda — `PolicyEngine` üzerine yerleşik veya özel
bir ABAC politikası kaydedin.

Bir `PolicyDefinition`, isteğin `ExecutionContext` nesnesini alıp bir
`PolicyDecision` döndüren adlandırılmış, asenkron ve yan etkisiz bir
fonksiyondur.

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

`BuiltInPolicies` yaygın kullanılan kalıpları hazır olarak sunar:

| Fabrika                                          | Oluşturulan politika adı / amacı                               |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                   | Anonim çağırıcıları reddeder                                   |
| `requireRole(role)`                               | Tek bir rol gerektirir                                         |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Birden fazla rolü birleştirir                                  |
| `requirePermission(perm)`                         | Tek bir izin gerektirir (joker karakter destekli)              |
| `requireAnyPermission([…])`                       | Herhangi biri                                                  |
| `requirePermissionPattern(pattern)`               | Çağırıcı izinlerini bir glob/regex deseniyle eşleştirir        |
| `requireResourceOwner()`                          | `auth.userId === resource.owner`                               |
| `requireTimeWindow(start, end, tz?)`              | Günün saat aralığı penceresi (`cacheable: false`)              |
| `requireBusinessHours(config)`                    | İş günü ve saat penceresi (`cacheable: false`)                 |
| `requireIP([…])` / `blockIP([…])`                 | IP izin (`ip:whitelist:...`) / engelleme (`ip:blacklist:...`) listeleri |
| `requireIPRange(cidr)`                            | Belirli bir CIDR bloğu içindeki çağırıcılara izin verir        |
| `requireAttribute(path, value)`                   | `ExecutionContext` üzerinde nokta gösterimli herhangi bir yol eşleşmesi (ör. `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`    | OAuth2/OIDC kapsamı                                            |
| `rateLimit(maxRequests, windowMs)`                | Çağırıcı başına bellek içi hız sınırı (`cacheable: false`)     |
| `requireRateLimit(logger, config)`                | Logger destekli yapılandırılabilir hız sınırı (`cacheable: false`) |
| `requireTenantIsolation()`                        | Çok kiracılı değişmez kural: aktörün kiracısı === kaynağın kiracısı |
| `requireEnvironment(env)`                         | Yalnızca belirli bir dağıtım ortamında izin verir              |
| `requireFeatureFlag(flag, enabled?)`              | Bir özellik bayrağının arkasına kapı koyar (`feature:<flag>:<enabled>`) |

## Özel politikalar {#custom-policies}

Özel bir politika düz bir nesnedir — bunu PolicyEngine üzerine kaydedin ve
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

## Bileşim {#composition}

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

> **Zamana ve hıza duyarlı özel politikalarda `cacheable: false` ayarlayın.**
> `policy.cacheable === false` belirtilmediği sürece `PolicyEngine`, politika
> kararlarını varsayılan olarak 60 saniye boyunca önbelleğe alır. Yerleşik
> zaman penceresi ve hız sınırı fabrikaları `cacheable: false` değerini
> otomatik olarak ayarlar; özel bir kademeli (step-up) MFA veya zamana bağlı
> politikada bunun unutulması, süresi dolmuş bir kontrolün 60 saniyeye kadar
> geçmeye devam etmesine yol açabilir.

Motor, ilk belirleyici dalda kısa devre yapar — AND bir yaprak reddettiği
anda başarısız olur, OR ise bir yaprak izin verdiği anda başarılı olur.

## Hata semantiği {#failure-semantics}

`enforceMethodAuthorization`, `message` alanı `PolicyDecision.reason || 'Access denied by policy'`
olan bir `TitanError` (`ErrorCode.FORBIDDEN`) oluşturur ve HTTP aktarım katmanı
bu mesajı doğrudan HTTP `403` JSON yanıtına serileştirir. `PolicyDecision.reason`
alanını genel ve çağırıcılar için güvenli tutun — `reason` içine asla dahili
tanılama bilgileri, zaman damgaları, gizli eşikler veya hesap durumu koymayın.
Yalnızca operatöre yönelik ayrıntıları `PolicyDecision.metadata` alanına ve
denetim günlüğünüze koyun (bkz. [Denetim izi](./audit-trail.md)).

## Çağrı bazında yapılandırma {#per-call-configuration}

Yerleşik politikalardan bazıları kapıya özgü parametreler alır.
`@Auth({ policies })`, `PolicyEngine` kayıt defterine karşı **politika adı
dizelerini** çözümler — satır içi politika nesnelerini kabul etmez — bu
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

Her fabrika kendi `name` değerini argümanlarından deterministik olarak
türetir (bkz. `BuiltInPolicies` kaynak kodu), böylece kayıtlı örnek ile
`@Auth` referansı birbiriyle senkronize kalır.

## Ayrıca bkz. {#see-also}

- [İzinler](./permissions.md) — durumların ~%80'ini kapsayan, yalnızca izne
  dayalı daha basit kapı.
- [Kullanıcı bazlı geçersiz kılmalar](./overrides.md) — rollerden türetilen
  izinlerin üzerine eklenen artımlı yetkiler.
- [Denetim izi](./audit-trail.md) — her politika kararı, ret gerekçesiyle
  birlikte denetim günlüğüne kaydedilir.
