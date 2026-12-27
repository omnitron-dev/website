---
id: "tr/titan/modules/shared-session"
slug: "/tr/docs/titan/modules/shared-session"
title: "Paylaşımlı oturum kimlik doğrulaması"
description: "Arka uçlar genelinde canlı oturum yetkisi, iptal ve tutarlı izinler."
locale: "tr"
canonicalId: "titan/modules/shared-session"
canonicalSha256: "6b51b71515d38799"
---

# Paylaşımlı oturum kimlik doğrulaması {#shared-session-authentication}

`createSharedSessionAuthManager`, JWT'leri `IJWTService` aracılığıyla doğrular ve
insan kimlik bilgilerini canlı bir oturuma bağlar. Oturum açma, kalıcılık, rol
sözlüğü ve oturum oluşturma sorumluluğu uygulamaya aittir. Titan ise talep
doğrulaması ve aktarım uygulamasından sorumludur.
[Access](../../auth/access-policy.md) saf politika kurallarını sağlar.

## Kanonik yetki {#canonical-authority}

Bir sonraki isteğin oturumlarda, hesaplarda veya rol izinlerinde işlenmiş
değişiklikleri yansıtması gerektiğinde bu modu kullanın. Oturumu ve izinleri tek
bir tutarlı anlık görüntüden döndürün; yetkiyi önbelleğe alınmış bir JWT izin
dizisinden yeniden oluşturmayın.

```ts
import { createSharedSessionAuthManager, type SessionAuthorityLookup }
  from '@omnitron-dev/titan-auth/preset/shared-session';

// Application adapter: one database snapshot, including account status,
// current role grants and any session-specific conditions.
declare const lookup: SessionAuthorityLookup;

const auth = createSharedSessionAuthManager({
  logger,
  jwtService,
  expectedIssuer: 'my-platform',
  sessionAuthority: lookup,
  roleExpander: applicationRoles.expandRoleSet,
});
app.netron.configureAuth(auth);
```

`sessionAuthority(sessionId, userId)`, mevcut olmayan veya iptal edilmiş bir
sorumlu için `undefined` ya da `userId`, `expiresAt`, `isRevoked`, `roles` ve
`permissions` alanlarını içeren bir kayıt döndürür. Ayrıca
`activeRefreshTokenId` alanını da içerebilir. Hesap askıya alma, MFA kanıtı ve
rol koşulları bu uygulama sahipliğindeki sorgulamanın kapsamındadır. Hazır ayar,
yanıtı doğrular ve özne ile sahip arasındaki uyuşmazlığı reddeder. Güncel roller
ve izinler, karşılık gelen JWT taleplerinin yerini alır.

Bir veritabanı veya RPC hatası 503 döndürür; hiçbir zaman kimliği doğrulanmış
bir isteğe veya kullanıcının oturumu kapattığına dair yanlış bir beyana
dönüşmez. Eksik, süresi dolmuş veya iptal edilmiş oturumlar 401 olarak
reddedilir. Belirteçleri ve imzalama materyallerini günlüklerden uzak tutun.

## İş birliği yapan arka uçlar {#cooperating-backends}

`@omnitron-dev/titan-auth/preset/session-authority` paketindeki
`SessionAuthorityService`, sorgulamayı Netron'a uyarlar:

```ts
await app.netron.peer.exposeService(new SessionAuthorityService(lookup));
```

`SessionAuthority.resolve({ sessionId, userId })` **hem** `service_role` **hem de**
`sessions.resolve` yetkilerini gerektirir. Taşıyıcı kimlik bilgileri olmadan
minimal bir yetki anlık görüntüsü döndürür. Tüketici, kimliği doğrulanmış
Netron istemcisi aracılığıyla bu hizmeti çağıran bir `sessionAuthority` geri
çağrısı sağlar. Sınırlı zaman aşımları yapılandırın ve bu istemciyi uygulama
ile birlikte elden çıkarın. Sahip hizmet kullanılamadığında eski izinlere geri
dönmeyin.

Sahip uç noktayı tüketicilerden önce dağıtın. Yüksek erişilebilirlik için
yedekli sahip örnekleri ve uygun bir veritabanı yük devretme politikası
sağlayın. Sorgulama salt okunurdur; yeniden denemeler sınırlı kalmalıdır. Bu
sözleşme, her arka uçta hesap şemasının veya izin motorunun ikinci bir
kopyasını tutma gereksinimini ortadan kaldırır.

## Kayıt defteri uyumluluk modu {#registry-compatibility-mode}

Alternatif olarak, kayıt defteri ıskalaması veya kesintisi durumu için
`get(key)` ve isteğe bağlı `sessionLookup(sessionId)` ile `sessionRedis`
sağlayın. Sorgulama `userId`, `expiresAt`, `isRevoked` ve isteğe bağlı olarak
`activeRefreshTokenId` döndürür. Sağlıklı bir kayıt defteri isabetinde yedek
sorgulamaya başvurulmaz.

Hazır ayar **Redis'e hiçbir zaman yazmaz**. Bir sorgulamanın ardından yapılan
koşulsuz bir önbellek yazma işlemi, eşzamanlı olarak iptal edilmiş bir oturumu
yeniden canlandırabilir. Kayıtları yalnızca iptal işlemiyle serileştirilmiş bir
bağdaştırıcı aracılığıyla geri yükleyin. Kayıt defteri modu yalnızca bu
güncelleme protokolü kadar günceldir; işlenmiş durumun anında uygulanması için
kanonik modu kullanın.

## Kimlik bilgileri ve süre sonu {#credentials-and-expiry}

İnsan belirteçleri sınırlı dize `sub` ve `sid` taleplerini ve sonlu, süresi
dolmamış bir tamsayı `exp` değerini gerektirir. `service_role` talep eden bir
insan oturumu reddedilir. Hizmet belirteçleri `sid` içermez ve ayrı olarak
denetlenen bir hizmet kimlik bilgisi akışı üzerinden verilmelidir. Rol mirası,
bir insanı bu katmana yükseltemez.

Netron, belirteç destekli kalıcı eşleri çağrılardan, özellik erişimlerinden ve
çekirdek görevlerden önce yeniden doğrular. Denetlenen bağlam, özellik
alıcıları ve ayarlayıcıları dahil olmak üzere çağrıya bağlanır. Belirteç süre
sonu, kimlik doğrulama önbelleği kayıtlarını sınırlar. Halihazırda kabul edilmiş
bir çağrı kendi anlık görüntüsünü korur; hassas yazma işlemleri ayrıca kendi
işlemlerinin kilitleri altında sahipliği ve güncel yetkiyi de zorunlu
kılmalıdır.

| Seçenek | Anlamı |
| --- | --- |
| `expectedIssuer` | Varsayılan olarak `omnitron` değerini alır; `null` yayıncı denetimini açıkça devre dışı bırakır |
| `sessionAuthority` | Her doğrulamada canlı oturum ve izinler sağlar; kayıt defteri modunu atlar |
| `sessionKeyPrefix` | Kayıt defteri ad alanı; varsayılan olarak `omni:session:` değerini alır |
| `cacheTtl` | Kullanımdan kaldırıldı; bu hazır ayar kimlik doğrulama sonuçlarını hiçbir zaman önbelleğe almaz |
| `cnfHmacSecret` | Bir erişim belirtecinin onayını etkin yenileme belirteci kimliğine karşı denetler |
| `roleExpander` | İsteğe bağlı uygulama rol hiyerarşisi |

İmza doğrulaması `IJWTService` tarafından önbelleğe alınabilir; canlı yetki ise
ayrı bir karardır. Yapılandırılmış bir gizli anahtar ile kanonik modda `cnf.fp`
mevcut olduğunda, eksik veya değişmiş bir etkin yenileme belirteci kimliği
kimlik bilgisini reddeder. Yenileme belirteci kimlikleri olmayan eski kayıt
defteri değerleri bu garantiyi sağlayamaz. Yayıncı ve doğrulayıcı, bağlama gizli
anahtarı ve döndürme protokolü konusunda mutabık olmalıdır.

## Oturum koşulları {#session-conditions}

`@omnitron-dev/access/session-policy` paketindeki `evaluateSessionPolicy`,
`requireMfa`, dakika cinsinden mutlak `maxSessionDuration` ve IANA saat
dilimleriyle `timeWindows` için saf bir değerlendirici sağlar. Orijinal oturum
oluşturma zamanını ve tamamlanmış MFA'nın kalıcı kanıtını sağlayın. Yalnızca
kayıt yeterli değildir. Her korumalı istekte ve yenilemede değerlendirme yapın;
bir belirtecin yenilenmesi oturum yaşını sıfırlamamalıdır. Bilinmeyen veya hatalı
biçimlendirilmiş koşullar kapalı başarısız olur (fail closed).

Çevreleyen yaşam döngüsü için [JWT yapılandırması](./auth.mdx),
[RPC kimlik doğrulaması](../netron/authentication.md) ve
[belirteç verme](../../auth/token-issuance.md) belgelerine bakın.
