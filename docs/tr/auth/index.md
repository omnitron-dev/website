---
sidebar_position: 0
id: "tr/auth/index"
slug: "/tr/docs/auth"
title: "Kimlik Doğrulama ve Yetkilendirme"
description: "Uygulanan erişim ve token API'lerini bulun, ardından önerilen uygulama yetkilendirme modelini keşfedin."
locale: "tr"
canonicalId: "auth/index"
canonicalSha256: "fbae63ebf0100013"
---

# Kimlik Doğrulama ve Yetkilendirme {#authentication-authorisation}

:::info{title="Uygulama durumu"}
[Paylaşılan erişim politikası](./access-policy.md), Titan JWT/oturum bağdaştırıcıları ve Netron yetkilendirme kapıları halihazırda uygulanmıştır. Açıkça Design RFC olarak işaretlenen sayfalar ek uygulama mimarisini açıklar. Mevcut Omnitron daemon'u JWT üretimi, oturum yaşam döngüsü ile `admin`, `operator` ve `viewer` rollerini içerir (bkz. [servis referansı](../omnitron/services-reference.md#omnitronauth--authrpc-servicets) içindeki `OmnitronAuth`). Bu sayfalar daha kapsamlı uygulama yetkilendirme tasarımını anlatır. Uygulanan daemon rol kontrolleri için [operatör kimlik doğrulaması](../omnitron/auth-rbac.md) sayfasına bakın.
:::

Titan/Omnitron kimlik doğrulama ve yetkilendirme yüzeyi dört katmana ayrılmıştır. Her katman bağımsız olarak birleştirilebilir; sıradaki okuyacağınız sayfayı ne yapmak istediğinize göre seçebilirsiniz.

| Şunu yapmak istiyorsanız…                                                | Buradan başlayın                                |
|----------------------------------------------------------------|-------------------------------------------|
| Sunucu ve kullanıcı arayüzü arasında rol ve izinleri paylaşmak | [Paylaşılan erişim politikası](./access-policy.md) |
| Bir JWT'yi doğrulamak ve kullanıcıyı çözümlemek                                | [`@titan-auth` JWT temel yapıları](../titan/modules/auth.mdx) (ayrıca `./preset/shared-session`, `service_role` + `sessions.resolve` ile korunan `SessionAuthorityService` için `./preset/session-authority` ve çevrimdışı kod/passkey kurtarma için `./owner-recovery`) |
| Bir RPC metodunu rol / izin / politika ile korumak             | [`@Auth` dekoratörü ve PolicyEngine](../titan/netron/authentication.md) |
| İzin dizesi oluşturmak (dilbilgisi, joker karakterler, hiyerarşi)    | [İzinler](./permissions.md)           |
| Bir kullanıcıya rolünün üzerine ek izin tanımlamak       | [Kullanıcı bazlı geçersiz kılmalar](./overrides.md)      |
| Öznitelik tabanlı koşullar uygulamak (zaman penceresi, MFA, IP)        | [ABAC koşulları](./abac-conditions.md)   |
| Kimlik doğrulama bağlamını bir `@kysera/rls` politikasına yansıtmak           | [RLS köprüsü](./rls-bridge.md)             |
| Denetim amacıyla her yetkilendirme kararını kaydetmek                 | [Denetim izi](./audit-trail.md)           |
| Token'ları istemciye ulaştırmak — çerezler veya bearer ve CSRF          | [Token üretimi ve aktarım katmanları](./token-issuance.md) |
| Dört katmanın birbiriyle nasıl uyum içinde çalıştığını anlamak                    | [Zihinsel model](./mental-model.md)         |
| `@RequireRole(...)` yapısından izin dizelerine geçiş yapmak         | [Geçiş: auth v1 → v2](../titan/migrations/auth-1-to-2.md) |

## İlk Kez Entegre Edecekler İçin Okuma Sırası {#reading-order-for-first-time-integrators}

1. **[Zihinsel model](./mental-model.md)** — tek sayfa, tek diyagram; rollerin, izinlerin, koşulların ve RLS'nin nasıl birleştiğini gösterir.
2. **[İzinler](./permissions.md)** — dilbilgisi, joker karakterler, hiyerarşik önek yetkilendirmesi. Bir kez okuyun, her zaman başvurun.
3. **[`@titan-auth`](../titan/modules/auth.mdx)** — JWT doğrulayıcısını ve `@Auth` dekoratörünü kurun.
4. **[ABAC koşulları](./abac-conditions.md)** — rol/iznin ötesinde kapılara (günün saati, kademeli MFA doğrulaması, istek IP'si, özellik bayrağı) ihtiyacınız olduğunda.
5. **[RLS köprüsü](./rls-bridge.md)** — kapılarınızın veritabanı katmanında da uygulanması gerektiğinde.
6. **[Denetim izi](./audit-trail.md)** — bir kararın neden o şekilde verildiğini sonradan kanıtlamanız gerektiğinde.

Her sayfa, [`recipes/api-service`](../titan/recipes/api-service.md) ve [`recipes/multi-tenant-saas`](../titan/recipes/multi-tenant-saas.md) içindeki çalıştırılabilir örneklere geri bağlantı verir.
