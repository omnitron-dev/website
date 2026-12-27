---
sidebar_position: 5
id: "tr/auth/audit-trail"
slug: "/tr/docs/auth/audit-trail"
title: "Denetim İzi"
description: "Bir uygulama eylemini kimin yetkilendirdiğini kaydetmeye ve bunu bir denetim kaydına kadar takip etmeye yönelik tasarım önerisi."
locale: "tr"
canonicalId: "auth/audit-trail"
canonicalSha256: "cf930197cb3c40dd"
---

# Denetim İzi {#audit-trail}

:::caution{title="Tasarım RFC'si"}
Burada açıklanan yapılandırılmış `audit_logs` + JWT'den aktör çıkarma disiplini, planlanan kimlik doğrulama yığınının bir parçasıdır. Günümüzdeki Omnitron, operatör etkinliklerini yalnızca daemon günlüğüne yazar; tipli denetim tablosu ve aşağıdaki yardımcılar referans tasarımlardır.
:::

Yetkilendirme açısından önem taşıyan her değişiklik, platformun
`audit_logs` tablosuna kaydedilir. Denetim izi, platformun hesap verebilirlik
temelidir — bu iz olmadan, kapalı ve anonim bir platformda olay sonrası
inceleme ve yeniden kurgulama imkânsızdır.

## Yapı {#shape}

```ts
interface NewAuditLog {
  actorId?: string;          // user.id (always from JWT — never from request body)
  actorType: 'user' | 'organization' | 'system' | 'admin';
  action: string;            // dot-separated event name
  targetType?: string;       // 'user' | 'employee' | 'organization' | 'shop' | …
  targetId?: string;
  details?: Record<string, unknown>;
  userAgent?: string;
}
```

Platformun mekanik olarak koruduğu iki değişmez kural vardır:

1. **`actorId` her zaman doğrulanmış JWT'den alınır**
   (`@yourorg/auth-utils` içindeki `actorId()` yardımcısı). ASLA bir istek
   DTO'sundan okunmaz. Bu sayede aktör taklidi (actor-spoofing) sınıfındaki
   hatalar engellenir (DTO'da sahtecilik yapıp eyleminizi başkasının adına kaydetmek).
2. **`audit_logs` tablosu STRICT RLS katmanındadır**
   (`requireContext: true, allowUnfilteredQueries: false`).
   Kimliği doğrulanmış bir bağlam olmadan çalıştırılan ham bir `sql\`SELECT …\``
   sorgusu satır döndürmeyi reddeder — tek geçerli yazıcılar, gerçek bir
   JWT altında çalışan servis katmanı kod yolları veya `'system'` kaçış
   kapısıdır (migrasyonlar, worker'lar).

## Neler kaydedilir {#what-gets-logged}

| Yüzey                                         | Eylem öneki                              |
|-----------------------------------------------|------------------------------------------|
| Kullanıcı askıya alma / yasaklama / rol değişikliği | `admin.user.statusChanged`, `admin.user.roleChanged` |
| Rol CRUD (platform)                           | `admin.role.created`, `admin.role.updated`, `admin.role.deleted` |
| Kullanıcı bazlı platform izni geçersiz kılmaları | `admin.user.permissionGranted`, `admin.user.permissionRevoked`, `admin.user.permissionsReplaced` |
| Çalışan bazlı organizasyon izni geçersiz kılmaları | `org.employee.permissionGranted`, `org.employee.permissionRevoked`, `org.employee.permissionsReplaced` |
| Organizasyon sahipliğini zorla devretme (yönetici kurtarma) | `admin.org.ownership.forceTransferred` |
| Organizasyon yaşam döngüsü (onayla / askıya al / yasakla / doğrula) | `org.approved`, `org.suspended`, `org.banned`, `org.verificationUpdated` |
| Mağaza moderasyonu                            | `shop.approved`, `shop.suspended`, `shop.banned`, `commerce.shop.*` |
| Uyuşmazlıklar                                 | `dispute.moderatorAssigned`, `dispute.resolved` |
| Kimlik doğrulama (bir kullanıcı üzerindeki yetkili eylemler) | `auth.password.reset`, `auth.totp.disabled`, `auth.pgp.disabled`, `auth.sessions.revoked` |

Ayrıcalıklı bir kaynağı değiştiren her yönetici tarafı RPC metodu,
ya doğrudan `AuditLogRepository.log()` aracılığıyla yazar ya da bunu
yapan bir servise devreder ([Kullanıcı bazlı geçersiz kılmalar](./overrides.md)
bölümündeki izin bazlı servisler kurallı şablondur).

## Kurtarma + aktör yakalama değişmezi {#recovery--actor-capture-invariant}

Yönetici kurtarma yüzeyi
(`OrganizationsService.forceTransferOwnership`), operatörün bir
`reason` (en az 8 karakter) sağlamasını zorunlu kılar ve bunu kurtarma
işlemini yapan yöneticinin kimliğiyle birlikte denetim günlüğüne kaydeder:

```ts
{
  actorId,                  // recovering admin (from JWT)
  actorType: 'admin',
  action: 'admin.org.ownership.forceTransferred',
  targetType: 'organization',
  targetId: orgId,
  details: { fromUserId, toUserId, reason },
}
```

Aynı örüntü diğer kurtarma tarzı eylemler için de geçerlidir; gerekçe
RPC-zod şeması düzeyinde zorunlu tutulur, böylece hiçbir zaman alışkanlık
gereği isteğe bağlı hale gelmez.

## Okuma yüzeyi {#read-surface}

Yönetici arayüzü, `Audit` RPC servisi üzerinden okuma yapar:

- `/admin/audit` — `action`, `targetType`, `targetId` ve tarih aralığına
  göre filtrelenebilen genel akış.
- Kullanıcı bazlı/organizasyon bazlı denetim sekmeleri — ilgili varlığa
  kapsamlandırılmış aynı sorgu.

Okuma yolunun kendisi `admin.audit.view` iznine bağlıdır ve `audit_logs`
üzerindeki STRICT RLS politikasıyla çift yönlü olarak korunur:

```ts
audit_logs: {
  policies: [
    allow('read', (ctx) => hasPermission(ctx.auth.permissions ?? [], 'admin.audit.view'), { name: 'adminAuditRead' }),
    deny(['create', 'update', 'delete'], undefined, { name: 'systemOnlyWrite' }),
  ],
  skipFor: ['system'],
  defaultDeny: true,
}
```

`@kysera/rls` `deny(op, condition)` koşul doğru olduğunda engeller;
koşulsuz çağrıldığında ise **her zaman** reddeder. `skipFor: ['system']`
ile birleştirildiğinde, yazma işlemleri `'system'` dışındaki her rol için
reddedilir; böylece denetim kayıtları yalnızca yetkilendirilmiş servis
katmanı yolu üzerinden yazılabilir — asla istemci tarafından gönderilen
ham bir INSERT ile yazılamaz.

## Sansürleme {#redaction}

Serbest biçimli `details` nesneleri olduğu gibi yazılır. İki kural vardır:

1. **Asla parola, gizli anahtar (secret) veya belirteç (token) eklemeyin.**
   Alışılagelmiş yapı `{ field: 'password', changed: true }` şeklindedir
   — alanın değerini değil, değiştiğini kaydedin.
2. **Serbest biçimli metin alanları için** (ör. `reason`), değer
   operatörün yazdığı şekliyle kalır. Denetim günlüğü platformun
   yöneticilerine özel dahili bir kayıttır.

Geçmiş kayıtlar üzerinde yapılan sansürleme taraması ayrı bir toplu
iştir — prosedür için güvenlik kontrol listesine bakın.

## Ayrıca bakınız {#see-also}

- [İzinler](./permissions.md) — `admin.audit.view` ve içinde yer aldığı
  kayıt defteri.
- [RLS köprüsü](./rls-bridge.md) — `audit_logs` üzerindeki STRICT katman
  güvenceleri.
- [Zihinsel model](./mental-model.md) — denetimin dört katmanı nasıl
  birbirine bağladığı.
