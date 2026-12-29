---
sidebar_position: 4
id: "tr/auth/rls-bridge"
slug: "/tr/docs/auth/rls-bridge"
title: "RLS Köprüsü"
description: "Uygulama izinlerini bir PostgreSQL satır düzeyi güvenlik (row-level security) politikasına taşımaya yönelik tasarım önerisi."
locale: "tr"
canonicalId: "auth/rls-bridge"
canonicalSha256: "a77bcb064481429e"
---

# RLS Köprüsü {#rls-bridge}

:::caution{title="Hazır temel bileşenler ve uygulama mimarisi"}
Düşük seviyeli RLS köprüsü temel bileşenleri
`@omnitron-dev/titan/netron/auth` ve `@omnitron-dev/titan-database/rls` paketlerinde **halihazırda sunulmaktadır**:
`mapAuthToRLSAuthContext`, `mapAuthToRLSContext`, `withAuthRLSContext`,
`withSystemRLSContext`, `getCurrentRLSAuthContext` işlevlerinin yanı sıra
`@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`,
`@RequirePermission`, `@RequireAdmin`, `@RlsProtected` koruma dekoratörleri ve `RlsGuardError`
(not: `@RequireRlsContext({ permissions })`, tüm izinleri kontrol eden (**ALL-of**)
Netron `@Auth({ permissions })` dekoratörünün aksine `.some(...)` aracılığıyla
izinlerden **HERHANGİ BİRİNİ** (**ANY-of**) kontrol eder).
Aşağıda gösterilen daha üst düzey uygulama sarmalayıcısı (`createRlsInvocationWrapper`, Redis
`permVer` zorunluluğu ve `touchUserActivity` aktarıcısı), kendi uygulama kimlik doğrulama
paketinizde oluşturacağınız bir referans mimaridir.
:::

Yukarıdaki kimlik doğrulama katmanı **çağrıları** denetler. `@kysera/rls` ise
**satırları** denetler. Her ikisi de Netron çağrı sarmalayıcısından
@kysera RLS AsyncLocalStorage kapsamına köprülenen aynı kimliği — kullanıcının
`AuthContext` bilgisini — kullanır.

Bu sayfa sarmalayıcıyı, politika yazım biçimini ve
sarmalayıcının sıcak yolunu paylaşan istek başına izin sürümü (`permVer`)
denetimini ele almaktadır.

## Paylaşılan sarmalayıcı {#the-shared-wrapper}

Filodaki her arka uç (ör. `main`, `accounting`, `storage`,
`messaging`, `analytics`), `@yourorg/auth-utils` paketindeki AYNI
`createRlsInvocationWrapper` sarmalayıcısını bağlar. Bu sarmalayıcı,
kimliği doğrulanmış her RPC çağrısında **dört** işlem gerçekleştirir:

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
çözümlenebilir hale geldiğinde `afterCreate` içinde doldurulur; altta yatan
aynı istemci hem permVer araması hem de
etkinlik kaydı hedefi olarak ikili görev görür.

### Kullanıcı etkinliği {#user-activity}

`touchUserActivity` yardımcısı atomik bir
`SET omni:activity:dirty:{userId} <iso-now> NX EX 60` işlemi gerçekleştirir —
beş arka uçtaki istek hacminden bağımsız olarak kullanıcı başına 60 saniyede
en fazla bir Redis yazma işlemi yapılır. `main` içindeki özel
`UserActivityFlusherService`, kirli ad alanını SCAN ile taramak,
`users.last_active_at` alanını `GREATEST()` ile sınırlandırılmış UPDATE FROM
VALUES (monotonik ve idempotent) kullanarak toplu güncellemek ve ardından
anahtarları UNLINK ile kaldırmak için 30 saniyelik aralıklarla çalışır.

"Kullanıcı bir işlem yaptı" anı ile "`users.last_active_at`
güncellendi" anı arasındaki en kötü durum gecikmesi `windowSeconds + flushIntervalMs` ≈ 90 saniyedir.
Arka uçlar arasında yeni bir RPC trafiği oluşmaz — her arka uç paylaşılan
Redis ad alanına yazar; yalnızca `main` okur.

## RLS politikaları {#rls-policies}

Bir politika, her SELECT / INSERT / UPDATE / DELETE işleminden ÖNCE
eklenti içinde çalışan tablo bazlı bir izin verme/reddetme/filtreleme kuralıdır.
`defineRLSSchema`, `allow`, `deny`, `filter` oluşturucuları,
`@omnitron-dev/titan-database/rls` üzerinden yeniden dışa aktarılan gerçek `@kysera/rls` API'sidir.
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
`permissions`, `tenantId`, `attributes` ve `isSystem` alanlarını taşır —
köprü bu nesneyi uygulamanın `AuthContext` bilgisinden doldurur; böylece
veritabanı katmanı, çağrı tarafındaki kapıların kontrol ettiği kimliğin aynısını görür.

## STRICT ve PERMISSIVE eklenti katmanları {#strict-vs-permissive-plugin-tiers}

`allowUnfilteredQueries: true` ayarına sahip tek bir eklenti örneği,
RLS'i yalnızca tavsiye niteliğinde bir ipucuna indirger.
Şema, iki eklenti örneği aracılığıyla iki katmana ayrılmıştır:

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
| PERMISSIVE  | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | Anonim herkese açık okumalar çalışır. Politikalar kimliği doğrulanmış çağırıcılara uygulanır. |

Geçişler, arka plan çalışanları ve açık servis katmanı işlemleri için meşru
kaçış yolu olarak her politikaya `'system'` skipFor kuralı yerleştirilmiştir.

## permVer sayacı {#permver-counter}

`perm-v:{userId}` Redis anahtarı, bir kullanıcının etkin izin kümesini
değiştiren herhangi bir kod yolu tarafından artırılır:

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

Artırma noktaları (üretim):

| Değişiklik                                        | Çağıran                                           |
|---------------------------------------------------|---------------------------------------------------|
| Platform rolü değişikliği (`adminUpdateRole`)     | `UsersService.adminUpdateRole`                    |
| Kullanıcı bazlı platform geçersiz kılma verme / geri alma | `UserPermissionService.{grant,revoke,replaceAll}` |
| Çalışan bazlı organizasyon geçersiz kılma verme / geri alma | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| Organizasyon sahipliğini zorla devretme            | `OrganizationsService.forceTransferOwnership`     |

JWT, bu anlık görüntüyü `pv` talebinde taşır. Her arka ucun
çağrı sarmalayıcısı her çağrıda canlı sayaca danışır —
uyuşmazlık ⇒ `PERMISSION_VERSION_STALE` (401) ⇒ istemci yenilemesi
güncel izin kümesiyle yeni bir JWT üretir.

## Redis fail-open davranışı {#redis-fail-open}

permVer kontrolü en iyi çaba (best-effort) esasına dayanır: GET sırasındaki
bir Redis kesintisi, `auth.session.fail_open` (MED-2) davranışını yansıtacak şekilde
`auth.permver.fail_open` günlük etiketiyle fail-open durumuna geçer.
Veritabanı tarafındaki oturum iptali yolu yetkili acil durdurma mekanizması olarak kalmaya devam eder.

## Ayrıca bakınız {#see-also}

- [Kullanıcı bazlı geçersiz kılmalar](./overrides.md) — artırmayı neyin tetiklediği.
- [Denetim izi](./audit-trail.md) — her artırma, kendisini tetikleyen
  değişiklikle birlikte denetim günlüğüne kaydedilir.
- `@kysera/rls` kaynak belgeleri — yukarıdaki köprünün ötesindeki şema
  yazım ayrıntıları.
