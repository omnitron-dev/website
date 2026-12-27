---
sidebar_position: 4
id: "tr/auth/rls-bridge"
slug: "/tr/docs/auth/rls-bridge"
title: "RLS Köprüsü"
description: "Uygulama izinlerini PostgreSQL satır düzeyi güvenlik politikasına taşımaya yönelik tasarım önerisi."
locale: "tr"
canonicalId: "auth/rls-bridge"
canonicalSha256: "6d0b5a60e9e4e0dc"
---

# RLS Köprüsü {#rls-bridge}

:::caution{title="Tasarım RFC'si"}
Burada belgelenen RLS köprüsü yığını (sarmalayıcı, `permVer` zorlaması, genel politika projeksiyonu) planlanmış bir mimaridir; Omnitron'un bugün sunduğu yapı değildir. Kod alıntılarını kendi auth-utils paketinizde uygulayacağınız referans şablonlar olarak değerlendirin.
:::

Yukarıdaki kimlik doğrulama katmanı **çağrıları** denetler. `@kysera/rls` ise **satırları** denetler. Her ikisi de aynı kimliği — kullanıcının `AuthContext` bilgisini — Netron çağrı sarmalayıcısından @kysera RLS AsyncLocalStorage kapsamına aktararak kullanır.

Bu sayfa; sarmalayıcıyı, politika yazım yapısını ve sarmalayıcının sıcak yolunu paylaşan istek başına izin sürümü (`permVer`) zorlamasını ele alır.

## Paylaşılan sarmalayıcı {#the-shared-wrapper}

Filodaki her backend (ör. `main`, `accounting`, `storage`, `messaging`, `analytics`), `@yourorg/auth-utils` paketindeki AYNI `createRlsInvocationWrapper` sarmalayıcısını bağlar. Sarmalayıcı, kimliği doğrulanmış her RPC'de **dört** işlem gerçekleştirir:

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

`deferredPermVerRedis` referansı, DI kapsayıcısından Redis çözümlenebilir hale geldiğinde `afterCreate` içinde doldurulur; alttaki aynı istemci hem permVer sorgulaması hem de etkinlik güncelleme (activity-touch) hedefi olarak çift görev görür.

### Kullanıcı etkinliği {#user-activity}

`touchUserActivity` yardımcısı atomik bir `SET omni:activity:dirty:{userId} <iso-now> NX EX 60` işlemi gerçekleştirir — beş backend genelindeki istek hacminden bağımsız olarak kullanıcı başına 60 saniyede en fazla bir Redis yazma işlemi yapılır. `main` içindeki özel bir `UserActivityFlusherService`, kirli ad alanını 30 saniyelik aralıklarla SCAN ederek `users.last_active_at` alanını `GREATEST()` ile sınırlandırılmış UPDATE FROM VALUES kullanarak (monotonik ve idempotent biçimde) toplu günceller ve ardından anahtarları UNLINK ile kaldırır.

"Kullanıcının bir işlem yapması" ile "`users.last_active_at` değerinin ilerlemesi" arasındaki en kötü durum gecikmesi `windowSeconds + flushIntervalMs` ≈ 90 saniyedir. Backend'ler arası yeni bir RPC trafiği oluşmaz — her backend paylaşılan Redis ad alanına yazar; yalnızca `main` okur.

## RLS politikaları {#rls-policies}

Politika, eklenti içinde her SELECT / INSERT / UPDATE / DELETE işleminden ÖNCE çalışan tablo bazlı bir izin ver/reddet/filtrele kuralıdır. `defineRLSSchema`, `allow`, `deny`, `filter` oluşturucuları, `@omnitron-dev/titan-database/rls` üzerinden yeniden dışa aktarılan gerçek `@kysera/rls` API'sidir. Koşul işlevi bir `PolicyEvaluationContext` alır: kimlik için `ctx.auth` ve değerlendirilen kayıt için `ctx.row` (okuma/güncelleme/silme) veya `ctx.data` (oluşturma):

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

`ctx.auth` (bir `RLSAuthContext`) `userId`, `roles`, `permissions`, `tenantId`, `attributes` ve `isSystem` alanlarını taşır — köprü bu yapıyı uygulamanın `AuthContext` nesnesinden doldurur; böylece veritabanı katmanı, çağrı tarafındaki kapıların denetlediği kimliğin aynısını görür.

## STRICT ve PERMISSIVE eklenti katmanları {#strict-vs-permissive-plugin-tiers}

`allowUnfilteredQueries: true` ayarına sahip tek bir eklenti örneği, geçmişte RLS'yi yalnızca tavsiye niteliğinde bir ipucuna indirgerdi. Şema, iki eklenti örneği aracılığıyla iki katmana ayrılır:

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

Her politikanın içine; geçişler, arka plan çalışanları ve açık servis katmanı işlemleri için meşru bir kaçış yolu olarak `'system'` skipFor kuralı yerleşik olarak eklenir.

## permVer sayacı {#permver-counter}

`perm-v:{userId}` Redis anahtarı, bir kullanıcının geçerli izin kümesini değiştiren herhangi bir kod yolu tarafından artırılır:

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

Artırım noktaları (üretim):

| Değişiklik                                        | Çağırıcı                                          |
|---------------------------------------------------|---------------------------------------------------|
| Platform rolü değişikliği (`adminUpdateRole`)     | `UsersService.adminUpdateRole`                    |
| Kullanıcı bazlı platform geçersiz kılma verme / geri alma | `UserPermissionService.{grant,revoke,replaceAll}` |
| Çalışan bazlı organizasyon geçersiz kılma verme / geri alma | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| Organizasyon sahipliğini zorla devretme           | `OrganizationsService.forceTransferOwnership`     |

JWT, anlık görüntüyü `pv` talebinde taşır. Her backend'in çağrı sarmalayıcısı her çağrıda canlı sayaca danışır — uyuşmazlık ⇒ `PERMISSION_VERSION_STALE` (401) ⇒ istemci yenilemesi, güncel kümeyle yeni bir JWT üretir.

## Redis fail-open davranışı {#redis-fail-open}

permVer denetimi iyi niyetli (best-effort) bir mekanizmadır: GET sırasındaki bir Redis kesintisi, `auth.session.fail_open` (MED-2) ile aynı şekilde `auth.permver.fail_open` günlük etiketiyle fail-open olarak geçer. Veritabanı tarafındaki oturum iptal yolu yetkili acil durdurma anahtarı olmaya devam eder.

## Ayrıca bakınız {#see-also}

- [Kullanıcı bazlı geçersiz kılmalar](./overrides.md) — artırımı nelerin tetiklediği.
- [Denetim izi](./audit-trail.md) — her artırım, onu tetikleyen değişiklikle birlikte denetim günlüğüne kaydedilir.
- `@kysera/rls` kaynak belgeleri — yukarıdaki köprünün ötesindeki şema yazım ayrıntıları.
