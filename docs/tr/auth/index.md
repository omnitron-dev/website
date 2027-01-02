---
sidebar_position: 0
id: "tr/auth/index"
slug: "/tr/docs/auth"
title: "Kimlik Doğrulama ve Yetkilendirme"
description: "Uygulanan erişim ve token API'lerini bulun, ardından önerilen uygulama yetkilendirme modelini inceleyin."
locale: "tr"
canonicalId: "auth/index"
canonicalSha256: "b4ee3486931112a4"
---

# Kimlik Doğrulama ve Yetkilendirme {#authentication-authorisation}

:::info{title="Uygulama durumu"}
[Paylaşılan erişim ilkesi](./access-policy.md), Titan JWT/oturum adaptörleri ve Netron yetkilendirme kapıları uygulanmıştır. Açıkça Tasarım RFC'si olarak işaretlenen sayfalar ek uygulama mimarisini açıklar. Mevcut Omnitron daemon'ı JWT üretimi, oturum yaşam döngüsü ile `admin`, `operator` ve `viewer` rollerini içerir ([services-reference](../omnitron/services-reference.md#omnitronauth--authrpc-servicets) içindeki `OmnitronAuth` bölümüne bakın). Bu sayfalar daha kapsamlı uygulama yetkilendirme tasarımını anlatır. Uygulanan daemon rol kontrolleri için [operatör kimlik doğrulaması](../omnitron/auth-rbac.md) sayfasına bakın.
:::

Titan/Omnitron auth yüzeyi dört katmana ayrılmıştır. Her
katman bağımsız olarak birleştirilebilir; sıradaki okuyacağınız
sayfayı yapmak istediğiniz şeye göre seçmelisiniz.

| Yapmak istediğiniz…                                                                 | Buradan başlayın                          |
|-------------------------------------------------------------------------------------|-------------------------------------------|
| Sunucu ve UI arasında rolleri ve izinleri paylaşmak                                 | [Paylaşılan erişim ilkesi](./access-policy.md) |
| Bir JWT'yi doğrulamak ve bir kullanıcıyı çözümlemek                                 | [`@titan-auth` JWT temel bileşenleri](../titan/modules/auth.mdx) (ayrıca `./preset/shared-session`, `service_role` + `sessions.resolve` ile korunan `SessionAuthorityService` için `./preset/session-authority`, kapsamlı S2S `ServiceTokenPolicy` token'ları için `./preset/service-token` ve çevrimdışı kod/passkey kurtarma için `./owner-recovery`) |
| Bir RPC metodunu rol / izin / ilke ile korumaya almak                                | [`@Auth` dekoratörü ve PolicyEngine](../titan/netron/authentication.md) |
| İzin dizesi oluşturmak (dilbilgisi, joker karakterler, hiyerarşi)                   | [İzinler](./permissions.md)           |
| Tek bir kullanıcıya rolünün üzerine ek izin vermek                                  | [Kullanıcı bazlı geçersiz kılmalar](./overrides.md) |
| Öznitelik tabanlı koşullar uygulamak (zaman penceresi, MFA, IP)                     | [ABAC koşulları](./abac-conditions.md)   |
| Auth bağlamını bir `@kysera/rls` ilkesine yansıtmak                                 | [RLS köprüsü](./rls-bridge.md)             |
| Denetim için her yetkilendirme kararını kaydetmek                                   | [Denetim kaydı](./audit-trail.md)          |
| Token'ları istemciye ulaştırmak — çerezler veya bearer ve CSRF                      | [Token üretimi ve aktarım yöntemleri](./token-issuance.md) |
| Dört katmanın birlikte nasıl çalıştığını anlamak                                    | [Zihinsel model](./mental-model.md)         |
| `@RequireRole(...)` kullanımından izin dizelerine geçiş yapmak                      | [Geçiş: auth v1 → v2](../titan/migrations/auth-1-to-2.md) |

## İlk kez entegrasyon yapacaklar için okuma sırası {#reading-order-for-first-time-integrators}

1. **[Zihinsel model](./mental-model.md)** — tek sayfa, tek diyagram;
   rollerin, izinlerin, koşulların ve RLS'in nasıl birleştiğini gösterir.
2. **[İzinler](./permissions.md)** — dilbilgisi, joker karakterler,
   hiyerarşik ön ek yetki devri. Bir kez okuyun, her zaman başvurun.
3. **[`@titan-auth`](../titan/modules/auth.mdx)** — JWT doğrulayıcıyı
   ve `@Auth` dekoratörünü kurun.
4. **[ABAC koşulları](./abac-conditions.md)** — rol/izin ötesinde
   kapılara ihtiyaç duyduğunuzda (günün saati, kademeli MFA doğrulaması,
   istek IP'si, özellik bayrağı).
5. **[RLS köprüsü](./rls-bridge.md)** — kapılarınızın veritabanı
   katmanında da uygulanması gerektiğinde.
6. **[Denetim kaydı](./audit-trail.md)** — bir kararın neden o şekilde
   verildiğini sonradan kanıtlamanız gerektiğinde.

Her sayfa, [`recipes/api-service`](../titan/recipes/api-service.md) ve
[`recipes/multi-tenant-saas`](../titan/recipes/multi-tenant-saas.md)
içindeki çalıştırılabilir örneklere bağlantı verir.
