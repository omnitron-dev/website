---
sidebar_position: 8
id: "tr/auth/token-issuance"
slug: "/tr/docs/auth/token-issuance"
title: "Token dağıtımı ve aktarım yöntemleri"
description: "İmzalanmış bir token'ın Netron istemcisine nasıl ulaşacağını ve sunucunun sonraki isteklerde bunu nasıl doğrulayacağını seçin."
locale: "tr"
canonicalId: "auth/token-issuance"
canonicalSha256: "a59c08b76f487a0a"
---

# Token dağıtımı ve aktarım yöntemleri {#token-issuance-transports}

Başarılı bir oturum açma işleminden sonra token'ların nereye gideceği bir servis
kararı değil, bir **aktarım (transport)** kararıdır. Token'lar ister istemcinin
saklaması için yanıt gövdesinde taşınsın, ister istemcinin hiç görmediği
`HttpOnly` çerezlerinde tutulsun, aynı `signin` işleyicisi çalışır.

Servis kodu *neyin* üretileceğini söyler; yapılandırılmış `ITokenTransport` ise
istemciye *nasıl* ulaşacağına karar verir.

```typescript
import {
  issueTokens,
  clearTokens,
  issueCookie,
  clearCookie,
  readRequestCookie,
  readRequestOrigin,
  createCsrfMiddleware,
  createOriginMiddleware,
} from '@omnitron-dev/titan/netron/auth';
```

`@omnitron-dev/titan-auth` kullanan uygulama kurulumları için paket ayrıca
`createOmniCookieTransport` ve `createOmniCompositeCookieBearer` yardımcılarını da
dışa aktarır; her ikisi de `{ transport, csrf, accessCookieName }` döndürür
(production ortamında `secure: false` yapılandırılmışsa hızlıca hata verir ve
yalnızca host tabanlı HTTPS production modunda otomatik olarak `__Host-` önekini
— `__Host-omni_access` / `__Host-omni_refresh` — uygular). Token dışı yardımcı
çerezler için `issueCookie` ve `clearCookie`, işleyicilerin içinde gelen isteğin
origin bilgisini incelemek için ise `readRequestOrigin` kullanın.

## Token dağıtımı {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

Çerez modunda bile token'ları yukarıda yazıldığı gibi yanıt gövdesinde döndürün.
**Çerez modu bunları serileştirmeden önce gövdeden çıkarır**; bearer modu ise
gövdeye dokunmaz. İşleyiciyi her iki mod için tek seferde yazmanın amacı budur —
token'ları gövdeye eklemeyen bir işleyici bearer moduna geçirilemez ve `issueTokens`
çağrısı yapmayan bir işleyici de çerez moduna geçirilemez.

`issueTokens` idempotent'tir: bir istekteki son çağrı geçerli olur.

## Temizleme {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

Çerez modu, kayıtlı her çerez için `Max-Age=0` gönderir. Bearer modu ise hiçbir
işlem yapmaz (no-op) — istemci kendi depolama alanını kendisi temizler.

## Çerezi geri okuma {#reading-a-cookie-back}

`readRequestCookie(name)` değeri **mevcut isteğin `Cookie` başlığından** okur ve
başlık ya da ilgili çerez yoksa `null` döndürür. Servis kodunun, istemcinin gövdeye
hiç koymadığı bir değeri görmesinin desteklenen tek yolu budur:

```typescript
// Note: when using `createOmniCookieTransport()` in HTTPS host-only production
// mode, cookies are prefixed `__Host-omni_refresh` / `__Host-omni_access`.
const refresh =
  request.refreshToken ??
  readRequestCookie('__Host-omni_refresh') ??
  readRequestCookie('omni_refresh');
```

Bu geri dönüş (fallback) sırası bilinçlidir. Açık bir gövde değeri önceliklidir,
böylece aynı işleyici bir bearer istemcisine de hizmet verebilir; çerez ise
gövdesinde hiçbir şey taşımayan çerez modundaki bir istemci için yanıt verir.

## Bağlam nasıl bulunur {#how-the-context-is-found}

Her iki yardımcı da mevcut isteğin üstverilerine (metadata) ulaşmak için
`AsyncLocalStorage` kullanır; böylece bir `@Public` metodunun framework bağlamı
argümanı kabul etmesi **gerekmez**. HTTP aktarım katmanı her işleyici çağrısının
etrafında bu çerçeveyi (frame) açar.

Böyle bir çerçevenin dışında — örneğin yardımcıyı doğrudan çağıran bir birim
testinde veya kendi bağlamını tutan bir ara yazılımda (middleware) — bağlamı
açıkça geçirin:

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

Herhangi bir ortam çerçevesi ve açık bir bağlam olmadan bu yardımcılardan birini
çağırmak, çıkış için iki yolu da belirterek **hata fırlatır**. Sessizce hiçbir şey
yapmadan geçmez; aksi halde bir oturum kapatma işleminde bu, kullanıcının
kapandığını sandığı bir oturumun açık kalması anlamına gelirdi.

## Aktarım yöntemleri {#the-transports}

`Netron.tokenTransport` varsayılan olarak `BearerTokenTransport` kullanır.

| Aktarım | `usesCookies` | `extract` ne okur | `issue` ne yazar |
| ----------- | ------------- | ----------------------- | ------------------------------------ |
| `bearer` | `false` | `Authorization` başlığı | hiçbir şey — token'ları gövde taşır |
| `cookie` | `true` | `Cookie` başlığı | `Set-Cookie` yazar ve gövdeden çıkarır |
| `composite` | `true` (herhangi bir üye çerez kullandığında) | isteğe göre çerez veya bearer | `isBrowserRequest(req)` ile her istek için **tek** bir kanal seçer: tarayıcı istekleri (`Origin` veya `Sec-Fetch-Site` mevcutsa ya da `req === undefined` ise) yalnızca gövdesi temizlenmiş çerez `Set-Cookie` alır; tarayıcı dışı istemciler (CLI, mobil, sunucudan sunucuya) ise çerez olmadan yalnızca bearer gövdesi alır |

`usesCookies` bir süs değildir: **iki ara yazılım buna göre kapı görevi görür** —
`createCsrfMiddleware` (CSRF double-submit kontrolü) ve `createOriginMiddleware`
(origin izin listesi kontrolü). Her ikisi de bu değer false olduğunda atlar;
çünkü bearer istemcisinin otomatik olarak hiçbir şey eklemediği ve dolayısıyla
zararlı bir sayfa tarafından işlem yapmaya zorlanamayacağı varsayılır. Bu nedenle
çerez taşıdığı halde bunu bildirmeyen bir aktarım katmanı, her iki korumayı da
sessizce devre dışı bırakmış olur.

`CompositeTokenTransport`, **aynı uç nokta üzerinden tarayıcılara çerezlerle,
tarayıcı dışı istemcilere (CLI, mobil, servisler) ise bearer ile** hizmet
vermek içindir — mevcut bir tarayıcı bearer sayfasını geçirmek için değildir
(tarayıcı istekleri her zaman çerez dalını izler ve token'lar yanıt gövdesinden
çıkarılır). Üyelerden herhangi biri çerez kullandığında `usesCookies: true`
bildirir; böylece CSRF ve origin korumaları etkin kalır.

## CSRF iki parçadan oluşur ve ikisi de isteğe bağlıdır {#csrf-is-two-pieces-and-both-are-optional}

Çerez modu tek başına CSRF korumasını etkinleştirmez. İki şeyin yapılandırılması
gerekir ve her ikisi de varsayılan olarak yoktur:

1. `CookieTokenTransport` üzerinde bir `csrf` yöneticisi; bu, `issue()`
   çağrısının her oturum açma ve yenileme işleminde bir CSRF çerezi (kimlik
   doğrulama çerezlerinin aksine istemci JS tarafından okunabilir) üretmesini ve
   oturum kapatmada temizlemesini sağlar;
2. Sunucuda kurulu `createCsrfMiddleware(...)`; bu da korunan RPC'lerde
   double-submit doğrulamasını zorunlu kılar.

| aktarım `csrf` | ara yazılım | sonuç |
| --- | --- | --- |
| ayarlı | kurulu | korumalı |
| ayarlı | yok | kimsenin kontrol etmediği bir CSRF çerezi |
| yok | kurulu | **çerezle kimliği doğrulanan her istek reddedilir** — gönderilecek hiçbir çerez üretilmediği için doğrulama her zaman başarısız olur |
| yok | yok | **CSRF koruması yok** ve bunu bildiren hiçbir şey yok |

Üçüncü satır yüksek sesle ve anında hata verir; bu iyi durumdur. Dikkat edilmesi
gereken dördüncü satırdır: her iki parçanın da olmadığı bir çerez modu dağıtımı,
birisi ona zararlı bir sayfa yönlendirene kadar kusursuz çalışıyormuş gibi
davranır.

Ara yazılımın kendi kararları varsayılan olarak kapalıdır (fail-closed) ve
açıkça bağlamanız gereken iki yapılandırma detayı vardır:

1. **Production ortamında (hem CSRF hem de Origin ara yazılımı için) `accessCookieName` değerini eşleştirin:**
   hem `createCsrfMiddleware` hem de `createOriginMiddleware` varsayılan olarak
   `accessCookieName` değerini `'omni_access'` alır; oysa `createOmniCookieTransport()`
   ve `createOmniCompositeCookieBearer()` HTTPS yalnızca-host (host-only)
   production modunda çereze `'__Host-omni_access'` önekini ekler.
   `accessCookieName`, aktarım katmanınızın gerçekten ayarladığı çerezle
   eşleşmezse her iki ara yazılım da her isteği çerezsiz olarak değerlendirir —
   **hem CSRF hem de Origin zorunluluğunu sessizce atlatır**. Her zaman factory
   fonksiyonundan `{ transport, csrf, accessCookieName }` yapısını çıkarın ve
   aynı `accessCookieName` değerini her iki ara yazılıma da iletin:

   ```typescript
   import { createOmniCookieTransport } from '@omnitron-dev/titan-auth';
   import { createCsrfMiddleware, createOriginMiddleware } from '@omnitron-dev/titan/netron/auth';

   const { transport, csrf, accessCookieName } = createOmniCookieTransport({
     secure: true,
   });

   const csrfMiddleware = createCsrfMiddleware({
     csrf: csrf!,
     accessCookieName,
     exempt: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
   });
   const originMiddleware = createOriginMiddleware({
     allowedOrigins: ['https://app.example.com'],
     accessCookieName,
     exempt: ['auth@1.0.0.signin'],
   });
   ```

   `createOriginMiddleware`, `OriginMiddlewareOptions` kabul eder:
   `allowedOrigins: true | string[]`, `exempt?: string[]`,
   `accessCookieName?: string` (varsayılan `'omni_access'`) ve
   `alwaysEnforce?: boolean`; çerezle kimliği doğrulanan tarayıcı isteklerinde
   `Origin` eksik olduğunda fail-closed davranarak isteği reddeder.
2. **`exempt` listesini açıkça bildirin:** `exempt` varsayılan olarak `[]`
   değerindedir (varsayılan olarak hiçbir metot muaf değildir). Bir CSRF çerezi
   oluşmadan önce istek kabul etmesi gereken kimlik doğrulamasız çerez üreten
   metotları (oturum açma, yenileme ve oturum kapatma gibi) açıkça listeleyin.

Varsayılan `alwaysEnforce: false` ile, `Request` nesnesi eksik olan bir istek
boş bir başlık kümesi alır (ve dolayısıyla eşleşen bir erişim çerezi olmaz); bu
nedenle bearer ve anonim çağrıcılarla birlikte çerezsiz atlama (bypass) yolunu
izler. Eksik bir `Request` nesnesinin `FORBIDDEN` ile fail-closed hata vermesi ve
`auth.csrf_violation` (origin ile birlikte ve token baytları olmadan) günlüğe
kaydetmesi için `alwaysEnforce: true` ayarlayın. Bir erişim çerezi mevcut
olduğunda (veya `alwaysEnforce: true` olduğunda), doğrulama başarısızlığı
`FORBIDDEN` hatası fırlatır ve yalnızca bearer aktarımlarını ve açıkça `exempt`
edilmiş metotları atlar.

## Her modun istemciden beklentisi {#what-each-mode-assumes-of-the-client}

Çerez modu, tarayıcının JavaScript'in okuyamayacağı kimlik bilgilerini tutması
anlamına gelir — `localStorage` içinde çalınabilecek bir token ve uygulamanın
elle ekleyeceği bir token yoktur. Buna karşılık, tarayıcı artık kimlik
bilgilerini kendiliğinden eklediği için isteğin CSRF korumasına ihtiyacı vardır.

Bearer modu ise bunun tersi bir dengedir: depolamadan ve başlığı göndermekten
istemci sorumludur ve hiçbir şey otomatik olarak eklenmediği için CSRF kontrolü
gerekmez.
