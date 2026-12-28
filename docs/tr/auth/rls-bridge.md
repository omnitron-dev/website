---
sidebar_position: 4
id: "tr/auth/rls-bridge"
slug: "/tr/docs/auth/rls-bridge"
title: "RLS Köprüsü"
description: "Uygulama izinlerini bir PostgreSQL satır düzeyi güvenlik politikasına taşıma tasarım önerisi."
locale: "tr"
canonicalId: "auth/rls-bridge"
canonicalSha256: "0cd833488be9f571"
---

# RLS Köprüsü {#rls-bridge}

:::caution{title="Sunulan temel bileşenler ve uygulama mimarisi"}
Alt düzey RLS köprüsü temel bileşenleri **zaten**
`@omnitron-dev/titan/netron/auth` ve `@omnitron-dev/titan-database/rls` paketlerinde **sunulmaktadır**:
`mapAuthToRLSAuthContext`, `mapAuthToRLSContext`, `withAuthRLSContext`,
`withSystemRLSContext`, `getCurrentRLSAuthContext` ile birlikte koruyucu dekoratörler
`@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`,
`@RequirePermission`, `@RequireAdmin`, `@RlsProtected` ve `RlsGuardError`.
Aşağıda gösterilen daha üst düzey uygulama sarmalayıcısı (`createRlsInvocationWrapper`, Redis
`permVer` zorunlu kılması ve `touchUserActivity` boşaltıcısı), kendi uygulama kimlik
doğrulama paketinizde birleştireceğiniz bir referans mimaridir.
:::

Yukarıdaki kimlik doğrulama katmanı **çağrıları** denetler. `@kysera/rls` ise
**satırları** denetler. Her ikisi de aynı kimliği — kullanıcının
`AuthContext` nesnesini — kullanır; bu kimlik, Netron çağrı sarmalayıcısından
@kysera RLS AsyncLocalStorage kapsamına köprülenir.

Bu sayfa; sarmalayıcıyı, politika yazım biçimini ve
sarmalayıcının sıcak yolunu (hot path) paylaşan istek başına izin sürümü (`permVer`)
zorunlu kılma mekanizmasını ele alır.

## Paylaşılan sarmalayıcı {#the-shared-wrapper}

Filodaki her arka uç (ör. `main`, `accounting`, `storage`,
`messaging`, `analytics`), `@yourorg/auth-utils` paketinden AYNI
`createRlsInvocationWrapper` işlevini bağlar.
Sarmalayıcı, kimliği doğrulanmış her RPC çağrısında **dört** işlem gerçekleştirir:

```ts
// packages/auth-utils/src/rls-invocation-wrapper.ts
export function createRlsInvocationWrapper(options) {
  return async (metadata, fn) => {
    const authCtx = metadata.get('authContext');
    if (!authCtx) return fn();                               // 1. anon → no RLS scope

    // 2. permVer check (stale-permissions defence)
    if (options.permVerRedis) {
      const tokenPv = authCtx.metadata?.pv ?? 0;
      const currentPv = parseInt(await options.permVerRedis.get(`perm-v:${authCtx.userId}`) ?? '0', 10);
      if (currentPv > tokenPv) {
        throw Object.assign(new Error('Permission version stale'), {
          code: 'PERMISSION_VERSION_STALE',
          statusCode: 401,
        });
      }
    }

    // 3. User-activity touch — debounced Redis marker that
    //    the flusher worker in `main` batches into
    //    `users.last_active_at`. Fire-and-forget; a Redis
    //    hiccup must never delay the request.
    if (options.activityRedis) {
      void touchUserActivity(options.activityRedis, authCtx.userId).catch(() => undefined);
    }

    // 4. RLS context propagation
    const rlsCtx = mapAuthToRLSContext(authCtx, { defaultTenantId: authCtx.metadata?.tenantId ?? 'default' });
    return rlsContext.runAsync(rlsCtx, fn);
  };
}
```

`bootstrap.ts` içinde:

```ts
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper({
    permVerRedis: deferredPermVerRedis.ref,
    activityRedis: deferredPermVerRedis.activityRef,
  }),
}
```

`deferredPermVerRedis` referansı, Redis DI kapsayıcısından
çözümlenebilir hale geldiğinde `afterCreate` içinde doldurulur; aynı
temel istemci hem permVer araması hem de etkinlik kaydı
hedefi olarak görev yapar.

### Kullanıcı etkinliği {#user-activity}

`touchUserActivity` yardımcısı, atomik bir
`SET omni:activity:dirty:{userId} <iso-now> NX EX 60` komutu çalıştırır — beş arka ucun
tamamındaki istek hacminden bağımsız olarak kullanıcı başına her 60 saniyede en fazla
bir Redis yazma işlemi gerçekleştirilir. `main` içindeki özel bir
`UserActivityFlusherService`, kirli ad alanını SCAN ile taramak,
`users.last_active_at` sütununu `GREATEST()` ile sınırlandırılmış UPDATE FROM
VALUES (monotonik ve idempotent) ile toplu güncellemek ve ardından anahtarları UNLINK
ile kaldırmak için 30 saniyelik aralıklarla çalışır.

"Kullanıcı bir işlem yaptı" anı ile "`users.last_active_at` ilerledi" anı arasındaki
en kötü durum gecikmesi `windowSeconds + flushIntervalMs` ≈ 90 saniyedir.
Yeni bir arka uçlar arası RPC trafiği oluşmaz — her arka uç
paylaşılan Redis ad alanına yazar; yalnızca `main` okur.

## RLS politikaları {#rls-policies}

Politika, eklenti içinde her SELECT / INSERT / UPDATE / DELETE işleminden
ÖNCE çalışan tablo başına bir izin verme/reddetme/filtreleme kuralıdır.
`defineRLSSchema`, `allow`, `deny`, `filter` oluşturucuları gerçek `@kysera/rls`
API'sidir ve `@omnitron-dev/titan-database/rls` üzerinden yeniden dışa aktarılır.
Koşul işlevi bir `PolicyEvaluationContext` alır: kimlik için `ctx.auth` ve
değerlendirilen kayıt için `ctx.row` (okuma/güncelleme/silme) veya `ctx.data` (oluşturma):

```ts
// rls-schema.ts
import { defineRLSSchema, allow } from '@omnitron-dev/titan-database/rls';

export const platformRLSSchema = defineRLSSchema<Database>({
  users: {
    policies: [
      allow('read', () => true, { name: 'publicProfiles' }),
      allow('update', (ctx) => ctx.auth.userId === ctx.row?.id, { name: 'ownUpdate' }),
      allow('update', (ctx) => {
        const targetRole = (ctx.row?.platformRole as string) ?? 'user';
        return canModerateUserWithRole(ctx.auth.roles, targetRole);
      }, { name: 'tieredAdminUpdate' }),
    ],
    skipFor: ['system'],
    defaultDeny: false,
  },
  // …
});
```

`ctx.auth` (bir `RLSAuthContext`), `userId`, `roles`,
`permissions`, `tenantId`, `attributes` ve `isSystem` alanlarını taşır — köprü bunu
uygulamanın `AuthContext` nesnesinden doldurur; böylece veritabanı katmanı,
çağrı tarafındaki kapıların denetlediği aynı kimliği görür.

## STRICT ve PERMISSIVE eklenti katmanları {#strict-vs-permissive-plugin-tiers}

`allowUnfilteredQueries: true` ayarına sahip tek bir eklenti örneği,
tarihsel olarak RLS'yi yalnızca tavsiye niteliğinde bir ipucuna indirger.
Şema, iki eklenti örneği aracılığıyla iki katmana ayrılır:

```ts
// modules/rbac/rls-plugins.ts
const strict = rlsPlugin({
  schema: platformRLSSchema,
  bypassRoles: ['superadmin'],
  requireContext: true,         // fail closed on missing context
  allowUnfilteredQueries: false, // fail closed on missing filters
});

const permissive = rlsPlugin({
  schema: platformRLSSchema,
  bypassRoles: ['superadmin'],
  requireContext: false,         // anonymous reads OK
  allowUnfilteredQueries: true,
});

for (const t of STRICT_RLS_TABLES) registerTablePlugins(t, […existing, strict]);
for (const t of PERMISSIVE_RLS_TABLES) registerTablePlugins(t, […existing, permissive]);
```

| Katman      | Tablolar                                                                   | Davranış                                                                 |
|-------------|----------------------------------------------------------------------------|--------------------------------------------------------------------------|
| STRICT      | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles` | Kimlik doğrulama bağlamı olmayan sorgular → 0 satır / reddedilir. `'system'` kaçış yolu. |
| PERMISSIVE  | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | Anonim herkese açık okumalar çalışır. Politikalar kimliği doğrulanmış çağıranlara uygulanır. |

Migrasyonlar, arka plan çalışanları ve açık servis katmanı işlemleri için
meşru kaçış yolu olarak her politikanın içine bir `'system'` skipFor kuralı
yerleşik olarak eklenmiştir.

## permVer sayacı {#permver-counter}

`perm-v:{userId}` Redis anahtarı, bir kullanıcının etkin izin kümesini
değiştiren herhangi bir kod yolu tarafından artırılır:

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

Artırım noktaları (üretim):

| Değişiklik                                        | Çağıran                                           |
|---------------------------------------------------|---------------------------------------------------|
| Platform rolü değişikliği (`adminUpdateRole`)     | `UsersService.adminUpdateRole`                    |
| Kullanıcı başına platform geçersiz kılması verme / geri alma | `UserPermissionService.{grant,revoke,replaceAll}` |
| Çalışan başına organizasyon geçersiz kılması verme / geri alma | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| Organizasyon sahipliğini zorla devretme           | `OrganizationsService.forceTransferOwnership`     |

JWT, anlık görüntüyü `pv` talebinde (claim) taşır. Her arka ucun
çağrı sarmalayıcısı, her çağrıda canlı sayacı kontrol eder —
uyuşmazlık ⇒ `PERMISSION_VERSION_STALE` (401) ⇒ istemci yenilemesi,
güncel izin kümesiyle yeni bir JWT üretir.

## Redis fail-open davranışı {#redis-fail-open}

permVer denetimi en iyi çaba (best-effort) esaslıdır: GET sırasındaki bir Redis kesintisi,
`auth.session.fail_open` (MED-2) ile paralel olarak `auth.permver.fail_open` günlük etiketiyle
fail-open (açık kalma) moduna geçer. Veritabanı tarafındaki oturum iptal yolu
yetkili sonlandırma anahtarı olmaya devam eder.

## Ayrıca bakınız {#see-also}

- [Kullanıcı başına geçersiz kılmalar](./overrides.md) — artışı neyin tetiklediği.
- [Denetim izi](./audit-trail.md) — her artış, onu tetikleyen değişiklikle
  birlikte denetim günlüğüne kaydedilir.
- `@kysera/rls` üst kaynak (upstream) belgeleri — yukarıdaki köprünün
  ötesindeki şema yazım ayrıntıları.
