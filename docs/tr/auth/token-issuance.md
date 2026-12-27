---
sidebar_position: 8
id: "tr/auth/token-issuance"
slug: "/tr/docs/auth/token-issuance"
title: "Token dağıtımı ve aktarımlar"
description: "İmzalanmış bir token'ın bir Netron istemcisine nasıl ulaşacağını ve sunucunun sonraki isteklerde bunu nasıl doğrulayacağını seçin."
locale: "tr"
canonicalId: "auth/token-issuance"
canonicalSha256: "1402fbfac8db168c"
---

# Token dağıtımı ve aktarımlar {#token-issuance-transports}

Başarılı bir oturum açma işleminden sonra token'ların nereye gideceği bir servis kararı değil, bir **aktarım (transport)** kararıdır. Token'lar ister istemcinin saklaması için yanıt gövdesinde taşınsın, ister istemcinin hiçbir zaman göremediği `HttpOnly` çerezlerinde gönderilsin, aynı `signin` işleyicisi çalışır.

Servis kodu *neyin* verileceğini söyler; yapılandırılan `ITokenTransport` ise istemciye *nasıl* ulaşacağına karar verir.

```typescript
import { issueTokens, clearTokens, readRequestCookie } from '@omnitron-dev/titan/netron/auth';
```

## Token dağıtımı {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

Çerez modunda bile token'ları yukarıda yazıldığı gibi gövdede döndürün. **Çerez modu serileştirmeden önce bunları gövdeden çıkarır**; bearer modu ise gövdeye dokunmaz. İşleyiciyi her iki mod için de tek bir kez yazmanın amacı budur — gövdede token'ları döndürmeyen bir işleyici bearer moduna geçirilemez, `issueTokens` çağrısını atlayan bir işleyici ise çerez moduna geçirilemez.

`issueTokens` eşgüçlüdür (idempotent): bir istek içindeki son çağrı geçerli olur.

## Temizleme {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

Çerez modu, kayıtlı her çerez için `Max-Age=0` yayınlar. Bearer modu ise hiçbir işlem yapmaz — istemci kendi depolama alanını kendisi temizler.

## Bir çerezi geri okuma {#reading-a-cookie-back}

`readRequestCookie(name)`, **mevcut isteğin `Cookie` başlığından** okuma yapar ve başlık ya da ilgili çerez yoksa `null` döndürür. Servis kodunun, istemcinin gövdeye hiç koymadığı bir değeri görmesinin desteklenen tek yolu budur:

```typescript
const refresh = request.refreshToken ?? readRequestCookie('omni_refresh');
```

Bu geri dönüş sırası kasıtlıdır. Aynı işleyicinin bir bearer istemcisine de hizmet verebilmesi için gövdedeki açık değer önceliklidir; gövdesinde hiçbir şey taşımayan çerez modundaki bir istemci için ise çerez yanıt verir.

## Bağlamın nasıl bulunduğu {#how-the-context-is-found}

Her iki yardımcı da mevcut isteğin üst verilerine ulaşmak için `AsyncLocalStorage` kullanır; bu sayede bir `@Public` metodunun bir framework bağlam argümanı kabul etmesi **gerekmez**. HTTP aktarım katmanı, her işleyici çağrısının etrafında bu çerçeveyi açar.

Böyle bir çerçevenin dışında — örneğin yardımcıyı doğrudan çağıran bir birim testinde veya kendi bağlamını tutan bir ara yazılımda — bağlamı açıkça geçirin:

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

Herhangi bir ortam çerçevesi ve açık bir bağlam olmadan bu yardımcılardan birini çağırmak **hata fırlatır** ve iki çözüm yolunu belirtir. Sessizce hiçbir şey yapmadan geçmez; aksi halde bir oturum kapatma işleminde kullanıcının kapandığını sandığı bir oturum açık kalmış olurdu.

## Aktarım yöntemleri {#the-transports}

`Netron.tokenTransport` varsayılan olarak `BearerTokenTransport` kullanır.

| Aktarım     | `usesCookies`           | `extract` ne okur        | `issue` ne yazar                          |
| ----------- | ----------------------- | ------------------------ | ----------------------------------------- |
| `bearer`    | `false`                 | `Authorization` başlığı  | hiçbir şey — token'ları gövde taşır       |
| `cookie`    | `true`                  | `Cookie` başlığı         | `Set-Cookie` ve gövdeden çıkarır          |
| `composite` | ikisinden biri öyleyse  | sırayla her ikisi        | devreder                                  |

`usesCookies` yalnızca süs değildir: **iki ara yazılım buna göre karar verir** — CSRF çift gönderim (double-submit) kontrolü ve köken (origin) kontrolü. Bu değer `false` olduğunda her ikisi de atlanır; çünkü bir bearer istemcisinin otomatik olarak hiçbir şey eklemediği ve dolayısıyla kötü niyetli bir sayfa tarafından işlem yapmaya zorlanamayacağı varsayılır. Bu nedenle, bildirmeden çerez taşıyan bir aktarım yöntemi her iki korumayı da sessizce devre dışı bırakacaktır.

`composite` geçiş dönemleri için vardır: istemciler taşınırken her ikisini de kabul edin, ardından birini kaldırın. Üyelerinden herhangi biri çerez kullanıyorsa `usesCookies` değerini `true` olarak bildirir; böylece CSRF kontrolü yalnızca ihtiyaç duyan yarı için değil, tüm geçiş süreci boyunca açık kalır.

## CSRF iki parçadan oluşur ve her ikisi de isteğe bağlıdır {#csrf-is-two-pieces-and-both-are-optional}

Çerez modu CSRF korumasını tek başına etkinleştirmez. İki şeyin yapılandırılması gerekir ve ikisi de varsayılan olarak yoktur:

1. `CookieTokenTransport` üzerinde bir `csrf` yöneticisi; bu yönetici her oturum açma ve yenileme işleminde `issue()` metodunun (kimlik doğrulama çerezlerinin aksine istemci JS tarafından okunabilen) bir CSRF çerezi yayınlamasını ve oturum kapatma işleminde bunu temizlemesini sağlar;
2. sunucuda kurulu `createCsrfMiddleware(...)`; bu ara yazılım korumalı RPC'lerde çift gönderimi (double-submit) zorunlu kılar.

| aktarım `csrf` | ara yazılım | sonuç |
| --- | --- | --- |
| ayarlı | kurulu | korumalı |
| ayarlı | yok | kimsenin kontrol etmediği bir CSRF çerezi |
| yok | kurulu | **çerezle kimliği doğrulanan her istek reddedilir** — gönderilecek bir çerez hiç yayınlanmadığından doğrulama her zaman başarısız olur |
| yok | yok | **CSRF koruması yok** ve bunu bildiren hiçbir şey de yok |

Üçüncü satır yüksek sesle ve anında hata verir, ki bu iyi durumdur. Dikkat edilmesi gereken dördüncü satırdır: her iki parçadan da yoksun bir çerez modu dağıtımı, birisi ona kötü niyetli bir sayfa yönlendirene kadar kusursuz çalışıyormuş gibi davranır.

Ara yazılımın kendi kararlarının tamamı kapalı başarım (fail-closed) ilkesine göre çalışır. `Request` nesnesi eksik olan bir istek, atlanmak yerine boş bir başlık kümesi alır; doğrulama başarısızlığı `FORBIDDEN` fırlatır ve `auth.csrf_violation` kaydını köken bilgisiyle birlikte ancak token baytlarını içermeden günlüğe yazar. Yalnızca CSRF'nin uygulanamayacağı durumları atlar: bearer aktarımları, muafiyet listesi (oturum açma, yenileme, oturum kapatma — henüz çerezi olmayan çağrılar) ve bearer ya da anonim olan, hiç erişim çerezi olmadan gelen istekler.

## Her modun istemciden varsaydıkları {#what-each-mode-assumes-of-the-client}

Çerez modu, tarayıcının JavaScript tarafından okunamayan kimlik bilgilerini tutması anlamına gelir — `localStorage` içinde çalınabilecek bir token yoktur ve uygulamanın elle ekleyeceği bir token da bulunmaz. Bunun karşılığında, tarayıcı artık kimlik bilgilerini kendiliğinden eklediği için isteğin CSRF korumasına ihtiyacı vardır.

Bearer modu ise bunun tam tersi bir dengedir: depolamadan ve başlığı göndermekten istemci sorumludur ve hiçbir şey otomatik olarak eklenmediği için CSRF kontrolü gerekmez.
