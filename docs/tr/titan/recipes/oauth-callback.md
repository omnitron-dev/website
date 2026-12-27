---
sidebar_position: 8
id: "tr/titan/recipes/oauth-callback"
slug: "/tr/docs/titan/recipes/oauth-callback"
title: "OAuth geri çağrısı"
description: "Titan kimlik doğrulama yapı taşları etrafında uygulama sorumluluğundaki OAuth durum ve oturum sınırları."
locale: "tr"
canonicalId: "titan/recipes/oauth-callback"
canonicalSha256: "c2f59dd45203e8f3"
---

# OAuth geri çağrısı {#oauth-callback}

Titan; JWT doğrulama, imzalı kaynak belirteçleri, hız sınırlama ve depolama yapı taşları sunar. Tam bir OAuth istemcisi veya tek kullanımlık bir OAuth durum (state) deposu sağlamaz. Bu sayfa, söz konusu temel yapı taşları etrafında gereken uygulama sınırlarını açıklar; modülleri tek başına içe aktarmak çalışan veya tekrar oynatma saldırılarına karşı güvenli bir oturum açma akışı kurmaz.

## Yapı {#shape}

- Rastgele bir durum (state) ve bir PKCE doğrulayıcısı (verifier) üretin; yetkilendirme isteğinde yalnızca challenge değerini gönderin.
- Durumu başlatan tarayıcıya/oturuma bağlayın ve süre aşımı denetimiyle atomik olarak tüketin.
- Yapılandırılan sağlayıcıda kodu takas edin; kimlik belirtecini (identity token) o sağlayıcının anahtarları ve talepleri (claims) ile doğrulayın.
- Uygulamanın oturum yetkilisi ve seçilen çerez politikası aracılığıyla yerel oturumu oluşturun.

`titan-cache` atomik bir karşılaştır-ve-tüket (compare-and-consume) API'sine sahip değildir. Ayrı `get` ve `delete` çağrıları yarış durumuna (race condition) girebilir ve isteği bir tarayıcıya bağlamaz. İmzalı bir kaynak belirteci bir sona erme süresine ve benzersiz bir kimliğe sahiptir, ancak yerleşik bir tek kullanımlık tüketim deposu içermez.

## Mimari {#architecture}

```mermaid
sequenceDiagram
  participant Browser
  participant App
  participant State as Application state store
  participant IDP as Identity provider
  Browser->>App: start login
  App->>State: save state + browser binding + verifier + expiry
  App-->>Browser: provider redirect with state and challenge
  Browser->>IDP: authenticate
  IDP-->>Browser: authorization callback
  Browser->>App: code, state and browser session
  App->>State: atomically validate binding/expiry and consume
  State-->>App: verifier or rejected state
  App->>IDP: exchange code with verifier
  IDP-->>App: provider tokens
  App->>App: verify identity and create local session
  App-->>Browser: session cookie and redirect
```

## Kurulum {#setup}

Sağlayıcının gerçek algoritması, JWKS URL'si, yayıncısı (issuer) ve hedef kitlesi (audience) için bir JWT doğrulayıcı yapılandırın. Simetrik bir yerel oturum sırrı, harici sağlayıcının doğrulama anahtarı değildir. Tek bir doğrulayıcı yapılandırmasını ilgisiz yayıncılar veya hedef kitleler için yeniden kullanmayın.

Uygulama ayrıca atomik tüketime sahip yetkili bir durum deposu, HTTP rotaları/çerezleri, sağlayıcı yapılandırması, belirteç takası ve yerel oturum oluşturma işlemlerini sağlar. Geri çağrıların başka bir kopyaya (replica) ulaşabileceği durumlarda durumu paylaşılan depolamada saklayın. Bir LRU önbelleği durumu silebilir ve kopyalar arası tüketim garantisi sunmaz.

Hız sınırlarını gerçek HTTP/RPC işleyicilerine uygulayın. Yalnızca `TitanRateLimitModule` modülünü kaydetmek, enstrümantasyon eklenmemiş bir uç noktayı korumaz.

## Uygulama {#implementation}

PKCE üretimi, Node'un kripto yapı taşlarını kullanan uygulama kodudur:

```typescript
import { createHash, randomBytes } from 'node:crypto';

export function createAuthorizationAttempt() {
  const state = randomBytes(32).toString('base64url');
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  return { state, verifier, challenge };
}
```

Aşağıdaki, Titan'dan dışa aktarılan bir bileşen değil, **uygulama sorumluluğundaki bir sözleşmedir**:

```typescript
interface OAuthStateStore {
  save(attempt: {
    state: string;
    browserBinding: string;
    verifier: string;
    expiresAt: number;
  }): Promise<void>;
  // One storage operation: verify browser binding and expiry, then consume.
  // Exactly one competing caller may receive a verifier.
  consume(state: string, browserBinding: string): Promise<string | null>;
}
```

Bu atomik işlemi seçilen veritabanında veya Redis betiğinde uygulayın ve test edin. Geri çağrı, belirteç takasından önce eksik bir sonucu reddeder. Ne `get` ardından `delete` çağrısı ne de `createSignedToken` bu sözleşmeyi gerçekleştirir.

Takastan sonra, yerel bir oturum vermeden önce sağlayıcı kimlik belirtecini ve uygulamaya özgü talepleri (claims) doğrulayın. `JWTService.createSignedToken` bir kaynak yükünü (`resourceId`, `resourcePath`, `operation`, isteğe bağlı `transform`) imzalar; genel bir oturum açma/oturum oluşturma API'si değildir. Bir uygulama önyükleme (bootstrap) bağlantısı kullanmayı seçerse, tek seferlik izni (grant) ayrıca saklamalı ve atomik olarak tüketmelidir. Tek başına kısa bir geçerlilik süresi yeniden kullanımı engellemez.

## Modüller arası bağlantı notları {#cross-module-wiring-notes}

| Konu | Sınır |
| --- | --- |
| Durum (state) ve PKCE | Uygulama tarafından üretim, tarayıcıya bağlama, paylaşılan geçerlilik süresi ve atomik tüketim |
| Sağlayıcı JWT'si | Sağlayıcıya özgü anahtarlar/yayıncı/hedef kitle ile `JWTService.verify`; tam OAuth istemci davranışı uygulama kodunda kalır |
| Durum önbellekleme | Önbellek TTL değeri ve `get`/`delete` işlemleri tek kullanımlığı garanti etmez |
| İmzalı kaynak belirteci | Oturum oluşturma veya tekrar oynatma önleme değil, imza ve geçerlilik süresi sağlar |
| Hız sınırlama | Gerçek başlatma ve geri çağrı işleyicilerine uygulayın |
| Oturum | Uygulama yetkilisi kimliği doğrular ve oturumu oluşturur/iptal eder |
| Yenileme belirteçleri (refresh tokens) | Uygulamanın korumalı sunucu tarafı deposunda saklayın |

## Üretim kontrol listesi {#production-checklist}

- Eşzamanlı geri çağrıları test edin: aynı tarayıcıya bağlı durumu yalnızca biri tüketebilmelidir.
- Süresi dolmuş durumu ve farklı bir başlatan tarayıcıdan/oturumdan gelen geri çağrıyı reddedin.
- Yerel oturumu oluşturmadan önce seçilen sağlayıcının kimlik belirtecini doğrulayın.
- Yönlendirme URI'sini ve sağlayıcı uç noktalarını güvenilir uygulama yapılandırmasında tutun.
- Kopyalar (replicas) ve yeniden başlatmalar genelinde geri çağrı yönlendirmesini ve durum depolamasını doğrulayın.
- Önyükleme izinleri (bootstrap grants) kullanılıyorsa, atomik tüketimi ve tekrar oynatma reddini imza doğrulamasından ayrı olarak test edin.

## Ayrıca bakınız {#see-also}

- [`titan-auth`](../modules/auth.mdx) — JWT + imzalı URL'ler
- [`titan-cache`](../modules/cache.mdx) — durum depolama
- [`titan-ratelimit`](../modules/ratelimit.mdx) — her iki uç noktayı da koruyun
- [API servis yığını](./api-service.md) — kullanıcı kimliği doğrulandıktan sonra çalışan bileşenler
