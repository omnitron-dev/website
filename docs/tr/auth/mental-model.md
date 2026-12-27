---
sidebar_position: 6
id: "tr/auth/mental-model"
slug: "/tr/docs/auth/mental-model"
title: "Zihinsel Model"
description: "Kimliği doğrulanmış bir aktörden bir izne ve kaynağa kadar önerilen bir uygulama erişim kararını izleyin."
locale: "tr"
canonicalId: "auth/mental-model"
canonicalSha256: "50b7a311ca757997"
---

# Zihinsel Model {#mental-model}

:::caution{title="Tasarım RFC'si"}
Bu sayfa hedef yetkilendirme modelini açıklamaktadır. Omnitron bugün yalnızca temel kimlik doğrulama yüzeyini sunar; aşağıda gösterilen rol/izin/koşul/RLS katmanlaması bir tasarım referansıdır.
:::

```mermaid
flowchart TB
  Token["Verified JWT: sub, roles, permissions, pv, sid, cnf.fp"]
  Counter[("Permission version in Redis")]
  Invocation["Netron invocation wrapper"]
  Context["Admitted AuthContext"]
  Token --> Invocation
  Counter -->|Check permission version| Invocation
  Invocation -->|Admit request| Context
  Context --> Gate["Authorization gate"]
  Context --> RLS["Kysera row-level policies"]
  Context --> Policy["Organization policy"]
  Context --> Service["Service permission checks"]
  Gate --> Audit["Privileged-action audit"]
  RLS --> Audit
  Policy --> Audit
  Service --> Audit
```

Dört katman. Bunlar **tek** bir kimliği (JWT üzerinden çözümlenen `AuthContext`), **tek** bir izin eşleştiriciyi (`netron/auth/utils.ts` içindeki `permissionMatches` / `hasPermission`), **tek** bir sayacı (`perm-v:{userId}`) ve **tek** bir denetim havuzunu (`audit_logs`) paylaşır.

## Katman 1 — Roller {#layer-1--roles}

Bir kullanıcının bir veya daha fazla rolü vardır. Her rol varsayılan bir izin kümesini adlandırır. Roller kaba tanelidir — platform genelinde ondan az ve organizasyon başına bir avuç kadardır. Katman yüklemleri (`canModerateUserWithRole`) `@yourorg/auth-utils/role-hierarchy` içinde yer alır ve rol öncelik numaralarının tek tüketicisidir; belirli yeteneklerle ilgilenen kapılar rolleri değil, **izinleri** denetler.

## Katman 2 — İzinler {#layer-2--permissions}

Kanonik kayıt defterindeki dizgelerdir; `permissionMatches` tarafından eşleştirilir ve oluşturulma anında JWT içine gömülür. `.*` joker karakteri, kendi öneki altındaki anahtar kümesine genişler (yıldız olmadan yalın bir önek hiyerarşik bir yetkilendirme *değildir* — yalnızca tam anahtarla eşleşir). Eşleştirici, "verilen bu küme, gereken bu izni yetkilendiriyor mu?" sorusu için **tek doğruluk kaynağıdır** — hem platform hem de organizasyon kapsamlarında, sunucudaki `@Auth` dekoratöründe, @kysera/rls politika bağlamında (ctx) ve ön uçtaki `<PermissionGuard>` / `usePermission()` bileşenlerinde değiştirilmeden kullanılır.

## Katman 3 — ABAC koşulları {#layer-3--abac-conditions}

Rol + izin yeterli olmadığında bir `PolicyDefinition` bir öznitelik testi ekler: zaman penceresi, yakın tarihli kademeli MFA, istek IP'si, özellik bayrağı, hız sınırı. Yerleşik fabrikalar yaygın kalıpları kapsar; özel politikalar `PolicyEngine` üzerine kaydedilen yalın nesnelerdir. Bileşim `{and|or|not}` üzerinden yapılır.

## Katman 4 — RLS {#layer-4--rls}

@kysera/rls politikaları her veritabanı sorgusunda tetiklenir ve uygulama tarafındaki kapıların gördüğü AYNI `AuthContext` nesnesini tüketir. STRICT katmanı (`audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles`) eksik bir kimlik doğrulama bağlamında kapalı hata verir (fail-closed) — bağlamı olmayan ham SQL sızamaz. Diğer tablolar anonim okumalar için izin verici modda çalışır.

## Canlı yayılım {#live-propagation}

Bir kullanıcının etkin izin kümesindeki her değişiklik `perm-v:{userId}` değerini artırır. Çağrı sarmalayıcısı her çağrıda JWT'nin `pv` anlık görüntüsünü canlı sayaçla karşılaştırır; uyuşmazlık ⇒ yenileme belirteci akışı ⇒ güncellenmiş kümeyi içeren yeni JWT. Yayılım penceresi tek bir RPC gidiş-dönüşüyle sınırlıdır — yeniden oturum açma gerekmez.

## Neden tek bir zihinsel model? {#why-one-mental-model}

Birleştirmeden önce:

- Platform kapsamlı eşleştirici (`shared/permissions.ts`) yalnızca `.*` joker karakterlerini kabul ediyordu.
- Organizasyon kapsamlı eşleştirici (`dynamic-policy.service.ts`) segment joker karakterlerini dolaşıyor VE hiyerarşik önek yetkilendirmesini uyguluyordu.
- İki kayıt defteri (`shared/permissions.ts` + org-roles JSON) birbiriyle çelişebiliyordu.
- `ADMIN_ROLES = ['admin','superadmin']` tanımının üç ön uç kopyası zamanla birbirinden sapıyordu.
- `audit_logs` tablosunun doğrudan geçişe izin veren (pass-through) bir RLS politikası vardı.
- `/admin` rotası, moderatör ve güvenlik katmanlarını sessizce dışlayan elle kodlanmış bir rol kümesine göre kapı kontrolü yapıyordu.

Bunların her biri gerçek bir hataydı. Yukarıdaki mimari, katmanların ortak bir alt katmanı paylaşmasını sağlayarak bu hataları kapatır — bir şey beklenmedik şekilde yetkilendirildiğinde (veya yetkilendirilmediğinde) bakılacak tek bir yer vardır.

## Ayrıca bakınız {#see-also}

- [İzinler](./permissions.md) — dilbilgisi, eşleştirici, kayıt defteri.
- [Kullanıcı başına geçersiz kılmalar](./overrides.md) — eklemeli yetkilendirmeler ve canlı yayılım.
- [ABAC koşulları](./abac-conditions.md) — izin dışı kapılar.
- [RLS köprüsü](./rls-bridge.md) — veritabanı katmanı yaptırımı + permVer bağlantısı.
- [Denetim izi](./audit-trail.md) — hesap verebilirlik katmanı.
