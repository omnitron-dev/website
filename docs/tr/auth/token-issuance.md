---
sidebar_position: 8
id: "tr/auth/token-issuance"
slug: "/tr/docs/auth/token-issuance"
title: "Token üretimi ve aktarım katmanları"
description: "İmzalı bir token'ın Netron istemcisine nasıl ulaşacağını ve sunucunun sonraki isteklerde bunu nasıl doğrulayacağını seçin."
locale: "tr"
canonicalId: "auth/token-issuance"
canonicalSha256: "0ee3ed5b01221e26"
---

# Token üretimi ve aktarım katmanları {#token-issuance-transports}

Başarılı bir oturum açma işleminden sonra token'ların nereye gideceği bir servis kararı değil, bir **aktarım** kararıdır. Aynı `signin` işleyicisi, token'lar ister istemcinin saklaması için yanıt gövdesinde taşınsın ister istemcinin hiç görmediği `HttpOnly` çerezlerde yer alsın aynı şekilde çalışır.

Servis kodu *neyin* üretileceğini söyler; yapılandırılmış `ITokenTransport` ise istemciye *nasıl* ulaşacağına karar verir.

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

`@omnitron-dev/titan-auth` kullanan uygulama kurulumları için paket ayrıca `createOmniCookieTransport` ve `createOmniCompositeCookieBearer` işlevlerini de dışa aktarır (bunlar production ortamında `secure: false` yapılandırılmışsa hızlıca hata verir ve yalnızca ana makineye özel HTTPS production modunda `__Host-` önekini — `__Host-omni_access` / `__Host-omni_refresh` — otomatik olarak uygular). Token dışındaki yardımcı çerezler için `issueCookie` ve `clearCookie` kullanın; işleyiciler içinde gelen isteğin origin bilgisini incelemek içinse `readRequestOrigin` kullanın.

## Token üretimi {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

Çerez modunda bile token'ları yukarıda yazıldığı gibi yanıt gövdesinde döndürün. **Çerez modu, serileştirmeden önce bunları gövdeden çıkarır**; bearer modu ise gövdeye dokunmaz. İşleyiciyi her iki mod için de tek seferde yazmanın amacı budur — bunları dışarıda bırakan bir işleyici bearer moduna geçirilemez ve `issueTokens` çağrısını atlayan bir işleyici çerez moduna geçirilemez.

`issueTokens` eşgüçlüdür (idempotent): bir istek içindeki son çağrı geçerli olur.

## Temizleme {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

Çerez modu, kayıtlı her çerez için `Max-Age=0` yazar. Bearer modu ise hiçbir işlem yapmaz — istemci kendi depolama alanını kendisi temizler.

## Çerezi geri okuma {#reading-a-cookie-back}

`readRequestCookie(name)`, **mevcut isteğin `Cookie` başlığından** okuma yapar ve bu başlık ya da ilgili çerez yoksa `null` döndürür. Servis kodunun, istemcinin gövdeye hiç koymadığı bir değeri görmesi için desteklenen tek yol budur:

```typescript
// Note: when using `createOmniCookieTransport()` in HTTPS host-only production
// mode, cookies are prefixed `__Host-omni_refresh` / `__Host-omni_access`.
const refresh =
  request.refreshToken ??
  readRequestCookie('__Host-omni_refresh') ??
  readRequestCookie('omni_refresh');
```

Bu geri dönüş sırası bilinçli olarak belirlenmiştir. Aynı işleyicinin bearer istemcisine de hizmet verebilmesi için gövdedeki açık değer öncelik kazanır; gövdesinde hiçbir şey taşımayan çerez modundaki istemci için ise çerez yanıt verir.

## Bağlamın nasıl bulunduğu {#how-the-context-is-found}

Her iki yardımcı da mevcut isteğin üstverilerine ulaşmak için `AsyncLocalStorage` kullanır; bu nedenle `@Public` bir metodun bir framework bağlam argümanı kabul etmesi **gerekmez**. HTTP aktarım katmanı, her işleyici çağrısının etrafında bu çerçeveyi açar.

Böyle bir çerçevenin dışında — örneğin yardımcıyı doğrudan çağıran bir birim testinde veya kendi bağlamını tutan bir ara yazılımda — bağlamı açıkça geçin:

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

İkisinden birini ne ortam çerçevesi ne de açık bir bağlam olmadan çağırmak, iki çözüm yolunu da belirterek **hata fırlatır**. Sessizce hiçbir şey yapmadan devam etmez; aksi halde oturum kapatma işleminde kullanıcının kapandığını sandığı bir oturum açık kalmış olurdu.

## Aktarım katmanları {#the-transports}

`Netron.tokenTransport` varsayılan olarak `BearerTokenTransport` değerini alır.

| Aktarım | `usesCookies` | `extract` okur | `issue` yazar |
| ----------- | ------------- | ----------------------- | ------------------------------------ |
| `bearer` | `false` | `Authorization` başlığı | hiçbir şey — token'ları gövde taşır |
| `cookie` | `true` | `Cookie` başlığı | `Set-Cookie` yazar ve gövdeyi temizler |
| `composite` | `true` (herhangi bir üye çerez kullandığında) | isteğe göre çerez veya bearer | `isBrowserRequest(req)` aracılığıyla her istek için **tek** bir kanal seçer: tarayıcı istekleri (`Origin` veya `Sec-Fetch-Site` mevcutsa ya da `req === undefined` ise) gövdesi temizlenmiş yalnızca çerez `Set-Cookie` alır; tarayıcı dışı istemciler (CLI, mobil, sunucudan sunucuya) ise çerezsiz yalnızca bearer gövdesi alır |

`usesCookies` süs olsun diye konmuş değildir: **iki ara yazılım buna göre devreye girer** — `createCsrfMiddleware` (CSRF double-submit denetimi) ve `createOriginMiddleware` (origin izin listesi denetimi). İkisi de bu değer false olduğunda atlanır; bunun mantığı bearer istemcisinin otomatik olarak hiçbir şey eklememesi ve dolayısıyla kötü niyetli bir sayfa tarafından işlem yapmaya zorlanamamasıdır. Bu nedenle çerez taşıdığı halde bunu bildirmeyen bir aktarım katmanı, her iki korumayı da sessizce devre dışı bırakmış olur.

`CompositeTokenTransport`, **tarayıcılara çerezler üzerinden, tarayıcı dışı istemcilere (CLI, mobil, servisler) ise bearer üzerinden aynı uç noktadan hizmet vermek** içindir — mevcut bir tarayıcı bearer sayfasını taşımak için değildir (tarayıcı istekleri her zaman çerez dalını seçer ve yanıt gövdesinden token'lar çıkarılır). Herhangi bir üye çerez kullandığında CSRF ve origin korumalarının etkin kalması için `usesCookies: true` bildirir.

## CSRF iki parçadan oluşur ve her ikisi de isteğe bağlıdır {#csrf-is-two-pieces-and-both-are-optional}

Çerez modu tek başına CSRF korumasını etkinleştirmez. İki şeyin yapılandırılması gerekir ve her ikisi de varsayılan olarak yoktur:

1. `CookieTokenTransport` üzerinde bir `csrf` yöneticisi; bu, `issue()` çağrısının her oturum açma ve yenileme işleminde (kimlik doğrulama çerezlerinin aksine istemci JS tarafından okunabilen) bir CSRF çerezi üretmesini ve oturum kapatmada temizlemesini sağlar;
2. sunucuya kurulu `createCsrfMiddleware(...)`; bu da korunan RPC'lerde double-submit doğrulamasını zorunlu kılar.

| aktarım `csrf` | ara yazılım | sonuç |
| --- | --- | --- |
| ayarlı | kurulu | korumalı |
| ayarlı | yok | kimsenin kontrol etmediği bir CSRF çerezi |
| yok | kurulu | **çerezle kimlik doğrulanan her istek reddedilir** — gönderilecek hiçbir çerez üretilmediği için doğrulama her zaman başarısız olur |
| yok | yok | **CSRF koruması yok** ve bunu bildiren hiçbir uyarı da yok |

Üçüncü satır gürültülü ve anında hata verir; bu iyi senaryodur. Asıl dikkat edilmesi gereken dördüncü satırdır: her iki parçadan da yoksun bir çerez modu kurulumu, birisi kötü niyetli bir sayfayı ona yönlendirene kadar kusursuz çalışıyor gibi görünür.

Ara yazılımın kendi kararları fail-closed (varsayılan olarak reddedici) yapıdadır, ancak açıkça bağlamanız gereken iki yapılandırma ayrıntısı vardır:

1. **Production ortamında `accessCookieName` değerini eşleştirin:** `createCsrfMiddleware`, `accessCookieName` değerini varsayılan olarak `'omni_access'` alır; oysa `createOmniCookieTransport()`, HTTPS host-only production modunda çereze `'__Host-omni_access'` önekini ekler. `accessCookieName` değeri, aktarım katmanınızın gerçekte ayarladığı çerezle eşleşmezse `hasAccessCookie` değeri `false` olarak değerlendirilir ve ara yazılım her isteği çerezsizmiş gibi ele alır — **her istekte CSRF denetimini sessizce atlamış olur**. `createCsrfMiddleware({ accessCookieName, ... })` içine her zaman aktarım katmanının tam erişim çerezi adını geçin.
2. **`exempt` listesini açıkça bildirin:** `exempt` varsayılan olarak `[]` değerini alır (varsayılan olarak hiçbir metot muaf değildir). Bir CSRF çerezi henüz mevcut değilken istek kabul etmeleri gerekiyorsa, kimlik doğrulaması gerektirmeyen ve çerez üreten metotları (oturum açma, yenileme ve oturum kapatma gibi) açıkça listeleyin.

`Request` nesnesi eksik olan bir istek, atlama (bypass) almak yerine boş bir başlık kümesi alır; doğrulama başarısızlığı `FORBIDDEN` hatası fırlatır ve token baytları olmadan origin bilgisiyle birlikte `auth.csrf_violation` kaydı düşer. Yalnızca bearer aktarım katmanlarını, açıkça `exempt` olarak işaretlenmiş metotları ve eşleşen bir erişim çerezi olmadan gelen istekleri (bearer veya anonim çağrıcılar) atlar.

## Her modun istemciden bekledikleri {#what-each-mode-assumes-of-the-client}

Çerez modu, tarayıcının JavaScript'in okuyamayacağı kimlik bilgilerini tutması anlamına gelir — `localStorage` içinde çalınabilecek bir token yoktur ve uygulamanın elle ekleyeceği bir token da yoktur. Bunun karşılığında isteğin CSRF korumasına ihtiyacı vardır, çünkü artık kimlik bilgilerini tarayıcı kendi başına eklemektedir.

Bearer modu bunun tersi bir dengedir: depolamadan ve başlığı göndermekten istemci sorumludur ve hiçbir şey otomatik olarak eklenmediği için CSRF denetimi gerekmez.
