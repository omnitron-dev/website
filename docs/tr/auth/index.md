---
sidebar_position: 0
id: "tr/auth/index"
slug: "/tr/docs/auth"
title: "Kimlik Doğrulama ve Yetkilendirme"
description: "Uygulanmış erişim ve token API'lerini bulun, ardından önerilen uygulama yetkilendirme modelini keşfedin."
locale: "tr"
canonicalId: "auth/index"
canonicalSha256: "f7eadce22db5bbb7"
---

# Kimlik Doğrulama ve Yetkilendirme {#authentication-authorisation}

:::info{title="Uygulama durumu"}
[Paylaşılan erişim politikası](./access-policy.md), Titan JWT/oturum bağdaştırıcıları ve Netron yetkilendirme kapıları uygulanmıştır. Açıkça Design RFC olarak işaretlenen sayfalar ek uygulama mimarisini açıklar. Mevcut Omnitron daemon'u JWT üretimi, oturum yaşam döngüsü ve `admin`, `operator` ile `viewer` rollerini içerir ([services-reference](../omnitron/services-reference.md#omnitronauth--authrpc-servicets) içindeki `OmnitronAuth` bölümüne bakın). Bu sayfalar daha kapsamlı uygulama yetkilendirme tasarımını açıklamaktadır. Uygulanmış daemon rol kontrolleri için [operatör kimlik doğrulaması](../omnitron/auth-rbac.md) sayfasına bakın.
:::

Titan/Omnitron kimlik doğrulama ve yetkilendirme yüzeyi dört katmana ayrılmıştır. Her
katman bağımsız olarak birleştirilebilir; bundan sonra okuyacağınız sayfayı
ne yapmak istediğinize göre seçmelisiniz.

| Ne yapmak istiyorsanız…                                        | Buradan başlayın                          |
|----------------------------------------------------------------|-------------------------------------------|
| Sunucu ve kullanıcı arayüzü arasında rol ve izinleri paylaşmak | [Paylaşılan erişim politikası](./access-policy.md) |
| Bir JWT'yi doğrulamak ve bir kullanıcıyı çözümlemek            | [`@titan-auth` JWT temel yapıları](../titan/modules/auth.mdx) |
| Bir RPC metodunu rol / izin / politika ile kısıtlamak          | [`@Auth` dekoratörü ve PolicyEngine](../titan/netron/authentication.md) |
| Bir izin dizesi oluşturmak (dil bilgisi, joker karakterler, hiyerarşi) | [İzinler](./permissions.md)       |
| Tek bir kullanıcıya rolünün üzerine ek izin vermek             | [Kullanıcı bazlı geçersiz kılmalar](./overrides.md) |
| Öznitelik tabanlı koşullar uygulamak (zaman aralığı, MFA, IP)  | [ABAC koşulları](./abac-conditions.md)    |
| Kimlik doğrulama bağlamını bir `@kysera/rls` politikasına yansıtmak | [RLS köprüsü](./rls-bridge.md)        |
| Denetim için her yetkilendirme kararını kaydetmek              | [Denetim izi](./audit-trail.md)           |
| Token'ları istemciye ulaştırmak — çerezler veya bearer ve CSRF | [Token üretimi ve aktarım mekanizmaları](./token-issuance.md) |
| Dört katmanın birlikte nasıl çalıştığını anlamak               | [Zihinsel model](./mental-model.md)       |
| `@RequireRole(...)` kullanımından izin dizelerine geçmek       | [Geçiş: auth v1 → v2](../titan/migrations/auth-1-to-2.md) |

## İlk kez entegre edenler için okuma sırası {#reading-order-for-first-time-integrators}

1. **[Zihinsel model](./mental-model.md)** — tek sayfa, tek diyagram;
   rollerin / izinlerin / koşulların / RLS'nin nasıl birleştiği.
2. **[İzinler](./permissions.md)** — dil bilgisi, joker karakterler,
   hiyerarşik ön ek izni. Bir kez okuyun, her zaman başvurun.
3. **[`@titan-auth`](../titan/modules/auth.mdx)** — JWT doğrulayıcıyı
   ve `@Auth` dekoratörünü kurun.
4. **[ABAC koşulları](./abac-conditions.md)** — rol/izin ötesinde
   kapılara (günün saati, MFA doğrulama adımı, istek IP'si, özellik bayrağı)
   ihtiyaç duyduğunuzda.
5. **[RLS köprüsü](./rls-bridge.md)** — kapılarınızın veritabanı
   katmanında da uygulanması gerektiğinde.
6. **[Denetim izi](./audit-trail.md)** — bir kararın neden o şekilde
   verildiğini sonradan kanıtlamanız gerektiğinde.

Her sayfa [`recipes/api-service`](../titan/recipes/api-service.md) ve
[`recipes/multi-tenant-saas`](../titan/recipes/multi-tenant-saas.md) içindeki
çalıştırılabilir örneklere bağlantı verir.
