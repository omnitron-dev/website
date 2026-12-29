---
sidebar_position: 8
id: "tr/auth/token-issuance"
slug: "/tr/docs/auth/token-issuance"
title: "Token verme ve aktarım katmanları"
description: "İmzalanmış bir token'ın Netron istemcisine nasıl ulaştığını ve sunucunun sonraki isteklerde bunu nasıl doğruladığını seçin."
locale: "tr"
canonicalId: "auth/token-issuance"
canonicalSha256: "e2772e10970507c0"
---

# Token verme ve aktarım katmanları {#token-issuance-transports}

Başarılı bir oturum açma işleminden sonra token'ların nereye gideceği bir servis kararı değil, **aktarım (transport)** kararıdır. Aynı `signin` işleyicisi, token'lar ister istemcinin saklaması için yanıt gövdesinde gitsin, ister istemcinin hiç görmediği `HttpOnly` çerezlerinde taşınsın çalışır.

Servis kodu *neyin* verileceğini söyler; yapılandırılmış `ITokenTransport` ise istemciye *nasıl* ulaşacağına karar verir.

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

`@omnitron-dev/titan-auth` kullanan uygulama kurulumları için paket ayrıca `createOmniCookieTransport` ve `createOmniCompositeCookieBearer` fonksiyonlarını da dışa aktarır; bunların her biri `{ transport, csrf, accessCookieName }` döndürür (üretim ortamında `secure: false` yapılandırılmışsa hızlıca hata verir ve yalnızca ana makineye özel HTTPS üretim modunda `__Host-` önekini — `__Host-omni_access` / `__Host-omni_refresh` — otomatik olarak uygular). Token dışı yardımcı çerezler için `issueCookie` ve `clearCookie`, işleyicilerin içinde gelen isteğin origin bilgisini incelemek için ise `readRequestOrigin` kullanın.

## Token verme {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

Çerez modunda bile token'ları yukarıda yazıldığı gibi gövdede döndürün. **Çerez modu serileştirmeden önce bunları gövdeden çıkarır**; bearer modu ise gövdeye dokunmaz. İşleyiciyi her ikisi için tek seferde yazmanın amacı budur — bunları dışarıda bırakan bir işleyici bearer moduna geçirilemez, `issueTokens` çağrısını atlayan bir işleyici de çerez moduna geçirilemez.

`issueTokens` eşgüçlüdür (idempotent): bir istekteki son çağrı geçerli olur.

## Temizleme {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

Çerez modu kayıtlı her çerez için `Max-Age=0` yayar. Bearer modu ise hiçbir işlem yapmaz (no-op) — istemci kendi depolama alanını kendisi temizler.

## Çerezi geri okuma {#reading-a-cookie-back}

`readRequestCookie(name)` **mevcut isteğin `Cookie` başlığından** okuma yapar ve başlık ya da ilgili çerez bulunmadığında `null` döndürür. Servis kodunun istemcinin gövdeye hiç koymadığı bir değeri görmesinin desteklenen tek yolu budur:

```typescript
// Note: when using `createOmniCookieTransport()` in HTTPS host-only production
// mode, cookies are prefixed `__Host-omni_refresh` / `__Host-omni_access`.
const refresh =
  request.refreshToken ??
  readRequestCookie('__Host-omni_refresh') ??
  readRequestCookie('omni_refresh');
```

Bu geri dönüş sırası kasıtlıdır. Açıkça gövdede verilen değer önceliklidir, böylece aynı işleyici bir bearer istemcisine de hizmet verir; gövdesi hiçbir şey taşımayan çerez modundaki bir istemci için ise çerez yanıt verir.

## Bağlamın bulunma şekli {#how-the-context-is-found}

Her iki yardımcı da mevcut isteğin üstverilerine ulaşmak için `AsyncLocalStorage` kullanır; bu nedenle bir `@Public` yönteminin framework bağlam argümanı kabul etmesi **gerekmez**. HTTP aktarımı her işleyici çağrısının etrafında bu çerçeveyi açar.

Böyle bir çerçevenin dışında — yardımcıyı doğrudan çağıran bir birim testi veya kendi bağlamını tutan bir ara yazılım gibi — bağlamı açıkça iletin:

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

İkisinden birini ne ortam çerçevesi ne de açık bir bağlam olmadan çağırmak, iki çıkış yolunu belirterek **hata fırlatır**. Sessizce hiçbir şey yapmadan geçmez; çünkü oturum kapatma işleminde bu, kullanıcının kapandığını sandığı bir oturum anlamına gelirdi.

## Aktarım katmanları {#the-transports}

`Netron.tokenTransport` varsayılan olarak `BearerTokenTransport` kullanır.

| Aktarım     | `usesCookies` | `extract` okur          | `issue` yazar                        |
| ----------- | ------------- | ----------------------- | ------------------------------------ |
| `bearer`    | `false`       | `Authorization` başlığı | hiçbir şey — token'ları gövde taşır  |
| `cookie`    | `true`        | `Cookie` başlığı        | `Set-Cookie`, ve gövdeyi temizler    |
| `composite` | `true` (herhangi bir üye çerez kullandığında) | istek başına çerez veya bearer | `isBrowserRequest(req)` aracılığıyla istek başına **tek** bir kanal seçer: tarayıcı istekleri (`Origin` veya `Sec-Fetch-Site` mevcutsa ya da `req === undefined` ise) gövdesi temizlenmiş şekilde yalnızca çerez `Set-Cookie` alır; tarayıcı dışı istemciler (CLI, mobil, sunucudan sunucuya) çerez olmadan yalnızca bearer gövdesi alır |

`usesCookies` süs değildir: **iki ara yazılım buna göre karar verir** — `createCsrfMiddleware` (CSRF double-submit kontrolü) ve `createOriginMiddleware` (origin izin listesi kontrolü). Her ikisi de bu değer `false` olduğunda atlar; bunun mantığı, bearer istemcisinin otomatik olarak hiçbir şey eklememesi ve bu nedenle kötü niyetli bir sayfa tarafından işlem yapmaya zorlanamamasıdır. Dolayısıyla bunu bildirmeden çerez taşıyan bir aktarım, her iki korumayı da sessizce devre dışı bırakmış olur.

`CompositeTokenTransport`, **aynı uç nokta üzerinden tarayıcılara çerezlerle ve tarayıcı dışı istemcilere (CLI, mobil, servisler) bearer ile hizmet vermek** içindir — mevcut bir tarayıcı bearer sayfasını taşımak için değildir (tarayıcı istekleri her zaman çerez dalına yönlenir ve yanıt gövdesinden token'lar çıkarılır). Herhangi bir üye çerez kullandığında `usesCookies: true` bildirir; böylece CSRF ve origin korumaları etkin kalır.

## CSRF iki parçadan oluşur ve her ikisi de isteğe bağlıdır {#csrf-is-two-pieces-and-both-are-optional}

Çerez modu CSRF korumasını tek başına etkinleştirmez. İki şeyin yapılandırılması gerekir ve her ikisi de varsayılan olarak yoktur:

1. `CookieTokenTransport` üzerinde bir `csrf` yöneticisi; bu, `issue()` çağrısının her oturum açma ve yenilemede bir CSRF çerezi (kimlik doğrulama çerezlerinin aksine istemci JS'i tarafından okunabilir) yaymasını ve oturum kapatmada bunu temizlemesini sağlar;
2. sunucuda kurulu `createCsrfMiddleware(...)`; bu, korunan RPC'lerde double-submit doğrulamasını zorunlu kılar.

| aktarım `csrf` | ara yazılım | sonuç |
| --- | --- | --- |
| ayarlı | kurulu | korumalı |
| ayarlı | yok | kimsenin kontrol etmediği bir CSRF çerezi |
| yok | kurulu | **çerezle kimlik doğrulanan her istek reddedilir** — gönderilecek hiçbir çerez verilmediğinden doğrulama her zaman başarısız olur |
| yok | yok | **CSRF koruması yok**, üstelik bunu belirten bir uyarı da yok |

Üçüncü satır yüksek sesle ve hemen hata verir; iyi olan durum budur. Dikkat edilmesi gereken dördüncü satırdır: iki parçanın da bulunmadığı çerez modundaki bir dağıtım, birisi ona kötü niyetli bir sayfa yönlendirene kadar kusursuz çalışıyormuş gibi davranır.

Ara yazılımın kendi kararları fail-closed (güvenli tarafta kalarak reddeden) yapıdadır, ancak açıkça bağlamanız gereken iki yapılandırma ayrıntısı vardır:

1. **Üretim ortamında `accessCookieName` değerini eşleştirin (hem CSRF hem de Origin ara yazılımı için):**
   hem `createCsrfMiddleware` hem de `createOriginMiddleware` için `accessCookieName` varsayılan olarak `'omni_access'` değerini alır; oysa `createOmniCookieTransport()` ve `createOmniCompositeCookieBearer()` yalnızca ana makineye özel HTTPS üretim modunda çereze `'__Host-omni_access'` önekini ekler. `accessCookieName` aktarımınızın gerçekten ayarladığı çerezle eşleşmezse her iki ara yazılım da her isteği çerezsiz olarak değerlendirir — **hem CSRF hem de Origin denetimini sessizce atlamış olur**. Her zaman fabrikadan `{ transport, csrf, accessCookieName }` değerlerini ayrıştırın ve aynı `accessCookieName` değerini her iki ara yazılıma da iletin:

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

   `createOriginMiddleware`, `OriginMiddlewareOptions` alır:
   `allowedOrigins: true | string[]`, `exempt?: string[]`,
   `accessCookieName?: string` (varsayılan `'omni_access'`) ve
   `alwaysEnforce?: boolean`; çerezle kimlik doğrulanan tarayıcı isteklerinde `Origin` eksik olduğunda fail-closed (isteği reddederek) davranır.
2. **`exempt` alanını açıkça bildirin:** `exempt` varsayılan olarak `[]` değerini alır (varsayılan olarak hiçbir yöntem muaf değildir). Henüz bir CSRF çerezi mevcut değilken istek kabul etmeleri gerekiyorsa, kimlik doğrulamasız çerez veren yöntemleri (oturum açma, yenileme ve oturum kapatma gibi) açıkça listeleyin.

`Request` nesnesi eksik olan bir istek, atlanmak yerine boş bir başlık kümesi alır; doğrulama başarısızlığı `FORBIDDEN` fırlatır ve hiçbir token baytı olmadan origin bilgisiyle `auth.csrf_violation` günlüğü yazar. Yalnızca bearer aktarımlarını, açıkça `exempt` olarak belirtilen yöntemleri ve eşleşen bir erişim çerezi olmadan gelen istekleri (bearer veya anonim çağıranlar) atlar.

## Her modun istemciden bekledikleri {#what-each-mode-assumes-of-the-client}

Çerez modu, tarayıcının JavaScript'in okuyamadığı kimlik bilgilerini tutması anlamına gelir — `localStorage` içinde çalınacak token yoktur ve uygulamanın elle eklemesi gereken bir token da bulunmaz. Buna karşılık isteğin CSRF korumasına ihtiyacı vardır, çünkü tarayıcı artık kimlik bilgilerini kendiliğinden ekler.

Bearer modu bunun tersi bir dengedir: depolamadan ve başlığı göndermekten istemci sorumludur ve hiçbir şey otomatik olarak eklenmediği için CSRF kontrolü gerekmez.
