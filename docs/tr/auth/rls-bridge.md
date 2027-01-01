---
sidebar_position: 4
id: "tr/auth/rls-bridge"
slug: "/tr/docs/auth/rls-bridge"
title: "RLS Köprüsü"
description: "Uygulama izinlerini bir PostgreSQL satır düzeyi güvenlik ilkesine taşımaya yönelik tasarım önerisi."
locale: "tr"
canonicalId: "auth/rls-bridge"
canonicalSha256: "44ca43323cde0b20"
---

# RLS Köprüsü {#rls-bridge}

:::caution{title="Yerleşik yapı taşları ve uygulama mimarisi"}
Düşük seviyeli RLS köprü yapı taşları `@omnitron-dev/titan/netron/auth` ve
`@omnitron-dev/titan-database/rls` içinde **halihazırda sunulmaktadır**:
`mapAuthToRLSAuthContext`, `mapAuthToRLSContext`, `withAuthRLSContext`,
`withSystemRLSContext`, ayrıca (yalnızca `@omnitron-dev/titan/netron/auth`
üzerinden dışa aktarılan) `getCurrentRLSAuthContext` ile
`@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`,
`@RequirePermission`, `@RequireAdmin`, `@RlsProtected` koruma dekoratörleri
ve `RlsGuardError` (not: `@RequireRlsContext({ permissions })`, **TÜMÜNÜ**
denetleyen Netron `@Auth({ permissions })` dekoratörünün aksine
`.some(...)` aracılığıyla **HERHANGİ BİRİNİ** denetler). Aşağıda gösterilen
daha üst seviyedeki uygulama sarmalayıcısı (`createRlsInvocationWrapper`,
Redis `permVer` zorunluluğu ve `touchUserActivity` temizleyicisi), kendi
uygulama kimlik doğrulama paketinizde bir araya getireceğiniz bir
referans mimaridir.
:::

Yukarıdaki kimlik doğrulama katmanı **çağrıları** denetler. `@kysera/rls` ise
**satırları** denetler. Her ikisi de Netron çağrı sarmalayıcısından
@kysera RLS AsyncLocalStorage kapsamına köprülenen aynı kimliği —
kullanıcının `AuthContext` bağlamını — kullanır.

Bu sayfa; sarmalayıcıyı, ilke yazım biçimini ve sarmalayıcının sıcak
yolunu paylaşan istek başına izin sürümü (`permVer`) zorunluluğunu
ele alır.

## Paylaşılan sarmalayıcı {#the-shared-wrapper}

Filodaki her arka uç (ör. `main`, `accounting`, `storage`, `messaging`,
`analytics`), `@yourorg/auth-utils` içindeki AYNI
`createRlsInvocationWrapper` sarmalayıcısını bağlar. Sarmalayıcı,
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

`deferredPermVerRedis` referansı, Redis DI kapsayıcısından çözümlenebilir
hale geldiğinde `afterCreate` içinde doldurulur; aynı temel istemci hem
permVer araması hem de etkinlik kaydı hedefi olarak çift görev görür.

### Kullanıcı etkinliği {#user-activity}

`touchUserActivity` yardımcısı atomik bir
`SET omni:activity:dirty:{userId} <iso-now> NX EX 60` komutu çalıştırır —
beş arka ucun tamamındaki istek hacminden bağımsız olarak, 60 saniyede
kullanıcı başına en fazla bir Redis yazma işlemi yapılır. `main` içindeki
özel bir `UserActivityFlusherService`, 30 saniyelik aralıklarla çalışarak
kirli ad alanını SCAN ile tarar, `GREATEST()` ile sınırlandırılmış bir
UPDATE FROM VALUES sorgusuyla (monoton ve idempotent)
`users.last_active_at` sütununu toplu günceller ve ardından anahtarları
UNLINK ile siler.

"Kullanıcı bir işlem yaptı" anından "`users.last_active_at` ilerledi"
anına kadarki en kötü durum gecikmesi `windowSeconds + flushIntervalMs` ≈ 90
saniyedir. Yeni bir arka uçlar arası RPC trafiği oluşmaz — her arka uç
paylaşılan Redis ad alanına yazar; yalnızca `main` okur.

## RLS ilkeleri {#rls-policies}

İlke, her SELECT / INSERT / UPDATE / DELETE işleminden ÖNCE eklenti
içinde çalışan tablo bazlı bir allow/deny/filter kuralıdır.
`defineRLSSchema`, `allow`, `deny`, `filter` oluşturucuları,
`@omnitron-dev/titan-database/rls` üzerinden yeniden dışa aktarılan
gerçek `@kysera/rls` API'sidir. Koşul işlevi bir
`PolicyEvaluationContext` alır: kimlik için `ctx.auth` ve
değerlendirilen kayıt için `ctx.row` (okuma/güncelleme/silme) veya
`ctx.data` (oluşturma):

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

`ctx.auth` (bir `RLSAuthContext`), `userId`, `roles`, `permissions`,
`tenantId`, `attributes` ve `isSystem` alanlarını taşır — köprü bunu
uygulamanın `AuthContext` bağlamından doldurur; böylece DB katmanı da
çağrı tarafındaki kapıların denetlediği aynı kimliği görür.

## STRICT ve PERMISSIVE eklenti katmanları {#strict-vs-permissive-plugin-tiers}

`allowUnfilteredQueries: true` ayarlı tek bir eklenti örneği, tarihsel
olarak RLS'yi yalnızca tavsiye niteliğinde bir ipucuna indirger. Şema,
iki eklenti örneği aracılığıyla iki katmana ayrılır:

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

| Katman     | Tablolar                                                                                                   | Davranış                                                                                       |
|------------|------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------|
| STRICT     | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles`                             | Kimlik doğrulama bağlamı olmayan sorgular → 0 satır / reddedilir. `'system'` kaçış kapısı.     |
| PERMISSIVE | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | Anonim herkese açık okumalar çalışır. İlkeler kimliği doğrulanmış çağrıcılara uygulanır.        |

Her ilkeye; migrasyonlar, arka plan çalışanları ve açık servis katmanı
işlemleri için meşru kaçış yolu olarak bir `'system'` skipFor kuralı
yerleşik olarak eklenir.

## permVer sayacı {#permver-counter}

`perm-v:{userId}` Redis anahtarı, bir kullanıcının etkin izin kümesini
değiştiren herhangi bir kod yolu tarafından artırılır:

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

Artırım noktaları (üretim):

| Değişiklik                                                   | Çağrıcı                                               |
|--------------------------------------------------------------|-------------------------------------------------------|
| Platform rolü değişikliği (`adminUpdateRole`)                | `UsersService.adminUpdateRole`                        |
| Kullanıcı bazlı platform geçersiz kılma verme / geri alma    | `UserPermissionService.{grant,revoke,replaceAll}`     |
| Çalışan bazlı organizasyon geçersiz kılma verme / geri alma  | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| Organizasyon sahipliğini zorla devretme                      | `OrganizationsService.forceTransferOwnership`         |

JWT, anlık görüntüyü `pv` talebinde (claim) taşır. Her arka ucun çağrı
sarmalayıcısı, her çağrıda canlı sayacı kontrol eder — uyuşmazlık ⇒
`PERMISSION_VERSION_STALE` (401) ⇒ istemci yenilemesi güncel kümeye sahip
yeni bir JWT oluşturur.

## Redis kesintisinde açık kalma (fail-open) {#redis-fail-open}

permVer denetimi en iyi çaba (best-effort) esasına dayanır: GET
işlemindeki bir Redis kesintisi, `auth.session.fail_open` (MED-2)
davranışını yansıtarak `auth.permver.fail_open` günlük etiketiyle açık
kalır (fail open). DB tarafındaki oturum iptali yolu ise yetkili
sonlandırma anahtarı olmaya devam eder.

## Ayrıca bakınız {#see-also}

- [Kullanıcı bazlı geçersiz kılmalar](./overrides.md) — artırımı neyin tetiklediği.
- [Denetim izi](./audit-trail.md) — her artırım, kendisini tetikleyen
  değişiklikle birlikte denetim günlüğüne kaydedilir.
- `@kysera/rls` kaynak dokümantasyonu — yukarıdaki köprünün ötesindeki
  şema yazım ayrıntıları.
