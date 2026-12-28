---
sidebar_position: 0
id: "tr/auth/index"
slug: "/tr/docs/auth"
title: "Kimlik Doğrulama ve Yetkilendirme"
description: "Uygulanan erişim ve token API'lerini bulun, ardından önerilen uygulama yetkilendirme modelini keşfedin."
locale: "tr"
canonicalId: "auth/index"
canonicalSha256: "6efa25094fd1dfa2"
---

# Kimlik Doğrulama ve Yetkilendirme {#authentication-authorisation}

:::info{title="Uygulama durumu"}
[Paylaşılan erişim politikası](./access-policy.md), Titan JWT/oturum bağdaştırıcıları ve Netron yetkilendirme kapıları uygulanmıştır. Açıkça Tasarım RFC'si olarak işaretlenen sayfalar ek uygulama mimarisini açıklar. Mevcut Omnitron arka plan servisi (daemon); JWT oluşturma, oturum yaşam döngüsü ile `admin`, `operator` ve `viewer` rollerini içerir (bkz. [services-reference](../omnitron/services-reference.md#omnitronauth--authrpc-servicets) içindeki `OmnitronAuth`). Bu sayfalar daha kapsamlı uygulama yetkilendirme tasarımını açıklamaktadır. Uygulanan arka plan servisi rol kontrolleri için [operatör kimlik doğrulaması](../omnitron/auth-rbac.md) sayfasına bakın.
:::

Titan/Omnitron kimlik doğrulama ve yetkilendirme yüzeyi dört katmana ayrılmıştır. Her katman bağımsız olarak birleştirilebilir; bir sonraki okuyacağınız sayfayı yapmak istediğiniz işleme göre seçebilirsiniz.

| Şunu yapmak istiyorsanız…                                        | Buradan başlayın                          |
|----------------------------------------------------------------|-------------------------------------------|
| Sunucu ve kullanıcı arayüzü arasında rol ve izinleri paylaşmak | [Paylaşılan erişim politikası](./access-policy.md) |
| Bir JWT doğrulamak ve kullanıcıyı çözümlemek                   | [`@titan-auth` JWT temelleri](../titan/modules/auth.mdx) (ayrıca `./preset/shared-session`, `./preset/session-authority` ve `./owner-recovery`) |
| Bir RPC yöntemini rol / izin / politika ile korumak            | [`@Auth` dekoratörü ve PolicyEngine](../titan/netron/authentication.md) |
| İzin dizesi oluşturmak (dilbilgisi, joker karakterler, hiyerarşi) | [İzinler](./permissions.md)               |
| Tek bir kullanıcıya rolünün üzerine ek bir izin tanımlamak     | [Kullanıcı bazlı geçersiz kılmalar](./overrides.md) |
| Öznitelik tabanlı koşullar uygulamak (zaman aralığı, MFA, IP)  | [ABAC koşulları](./abac-conditions.md)    |
| Yetkilendirme bağlamını bir `@kysera/rls` politikasına yansıtmak | [RLS köprüsü](./rls-bridge.md)            |
| Denetim için her yetkilendirme kararını kaydetmek              | [Denetim kaydı](./audit-trail.md)         |
| İstemciye token ulaştırmak — çerezler veya bearer ve CSRF      | [Token oluşturma ve aktarım yöntemleri](./token-issuance.md) |
| Dört katmanın nasıl bir araya geldiğini anlamak                | [Zihinsel model](./mental-model.md)       |
| `@RequireRole(...)` kullanımından izin dizelerine geçiş yapmak | [Geçiş: auth v1 → v2](../titan/migrations/auth-1-to-2.md) |

## İlk kez entegrasyon yapacaklar için okuma sırası {#reading-order-for-first-time-integrators}

1. **[Zihinsel model](./mental-model.md)** — rollerin / izinlerin / koşulların / RLS'nin nasıl birleştiğini gösteren tek sayfa ve tek diyagram.
2. **[İzinler](./permissions.md)** — dilbilgisi, joker karakterler, hiyerarşik ön ek yetkilendirmesi. Bir kez okuyun, her zaman başvurun.
3. **[`@titan-auth`](../titan/modules/auth.mdx)** — JWT doğrulayıcıyı ve `@Auth` dekoratörünü kurun.
4. Rol/izin ötesinde kontrollere (günün saati, kademeli MFA doğrulaması, istek IP'si, özellik bayrağı) ihtiyaç duyduğunuzda **[ABAC koşulları](./abac-conditions.md)**.
5. Kontrollerinizin veritabanı katmanında da uygulanması gerektiğinde **[RLS köprüsü](./rls-bridge.md)**.
6. Bir kararın neden o şekilde verildiğini sonradan kanıtlamanız gerektiğinde **[Denetim kaydı](./audit-trail.md)**.

Her sayfa [`recipes/api-service`](../titan/recipes/api-service.md) ve [`recipes/multi-tenant-saas`](../titan/recipes/multi-tenant-saas.md) içindeki çalıştırılabilir örneklere geri bağlantı verir.
