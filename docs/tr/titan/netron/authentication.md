---
sidebar_position: 4
id: "tr/titan/netron/authentication"
slug: "/tr/docs/titan/netron/authentication"
title: "Kimlik Doğrulama"
description: "AuthenticationManager, AuthorizationManager, BuiltInPolicies ve AuthConfig referansı."
locale: "tr"
canonicalId: "titan/netron/authentication"
canonicalSha256: "c2b89a9f809f6372"
---

# Kimlik Doğrulama {#authentication}

:::info
Bu sayfa `AuthConfig`, PolicyEngine ve `BuiltInPolicies` kütüphanesi için
Netron katmanı referansıdır. Uçtan uca yetkilendirme yüzeyi (izin dilbilgisi,
kullanıcı bazlı geçersiz kılmalar, RLS köprüsü, denetim) için
[Kimlik Doğrulama ve Yetkilendirme](../../auth/index.md) sayfasından başlayın.
Aşağıdaki `@Auth({policies})` biçimine derlenen üst düzey façade dekoratörleri için
[İzinler → Kapsamlar](../../auth/permissions.md#scopes) bölümüne bakın.
:::

Netron, **kimlik doğrulamayı** (çağıran kim?) **yetkilendirmeden**
(bu çağıranın bunu yapmasına izin var mı?) ayırır. İki yönetici,
bir paylaşılan ilke motoru, birleştirilebilir ilkeler.

İçe aktarma yolu:

```typescript
import {
  AuthenticationManager,
  AuthorizationManager,
  PolicyEngine,
  BuiltInPolicies,
} from '@omnitron-dev/titan/netron/auth';
```

## İki yönetici {#the-two-managers}

| Yönetici                 | Görev                                                        |
| ------------------------ | ------------------------------------------------------------ |
| `AuthenticationManager`  | Kimlik bilgilerini doğrulama, bir kimlik doğrulama bağlamı üretme |
| `AuthorizationManager`   | İlkeleri kimlik doğrulama bağlamına göre değerlendirme       |

```mermaid
flowchart LR
  Req[Incoming RPC call]
  Req --> Authn[AuthenticationManager<br/>validate JWT / token]
  Authn -->|valid| Ctx[AuthContext<br/>userId, roles, scopes]
  Authn -->|invalid| F1[TitanError<br/>UNAUTHORIZED / 401]
  Ctx --> Authz[AuthorizationManager<br/>evaluate policies]
  Authz -->|allowed| Method[Method body]
  Authz -->|denied| F2[TitanError<br/>FORBIDDEN / 403]
```

Uygulama başlangıcında kimlik doğrulama ve yetkilendirme yöneticilerini `netron.configureAuth` metoduna geçirin. [Oturum öğreticisi](../../tutorial/03-auth.md#wire-the-module), paylaşılan oturum ön ayarını PostgreSQL'e bağlar ve HTTP dinleyicisi başlamadan önce her iki yöneticiyi de ekler.

## Taşıma katmanları genelinde tek çağrı kararı {#one-invocation-decision-across-transports}

HTTP ve kalıcı Netron taşıma katmanları aynı yetkilendirme kararını kullanır:
önce kayıtlı servis ACL'leri, ardından bildirilen metot gereksinimleri, sonra isteğe bağlı
`authDefaultDeny`. Eksik bir kimlik doğrulama veya yetkilendirme yöneticisi, açıkça
korunan bir metodu hiçbir zaman devre dışı bırakmaz. Gerekli kimlik ve ilke
sağlayıcılarını yapılandırın; yeterli yetkiye sahip olmayan istekler metot
çalıştırılmadan önce reddedilir.

`authDefaultDeny: true` ayarlandığında, yayımlanan bir metodun bir ACL'ye veya açık
bir yetkilendirme bildirimine ihtiyacı vardır. Yalın bir `@Public()` dekoratörü izin
değil, dışa açmadır. Kasıtlı anonim erişimi açıkça bildirin. Kullanılamayan bir
servis örneği veya eksik yetkilendirme üstverisi, kontrolleri atlamak yerine
servis kullanılamıyor hatası üretir. Başarısız kontrollerin normal tanılama
yoluna sahip olması için HTTP ardışık düzeni yapılandırma sırasında eş günlükçüyü
(peer logger) gerektirir.

Servis seçimi yetkilendirmeden önce gerçekleşir. Toplu HTTP çağrıları da dahil
olmak üzere ACL ve ilke değerlendirmesi için yayımlanan tam servis kimliği
kullanılır. Bir sürümü seçmek hiçbir zaman başka bir sürümün izinlerini
değerlendirmez.

## Bir ağ geçidi üzerinden yönlendirme {#forwarding-through-a-gateway}

Uzak bir `Interface` yapısını başka bir Netron uç noktasında yayımlamak bir
yetki devri sınırı oluşturur. Yönlendirilen servis veya metot için o ağ geçidinde
bir `AuthorizationManager` ACL'si kaydedin. Netron, yönlendirmeden önce gelen
gerçek çağıranı bu ACL'ye göre kontrol eder; ağ geçidinin yukarı akış (upstream)
kimlik bilgileri istemcilerine erişim izni vermez. Eksik ACL'ler; anonim istekler
ve HTTP kimlik doğrulama muafiyetleri de dahil olmak üzere isteği reddeder. ACL
iptali, mevcut bağlantılardaki sonraki çağrılara ve özellik (property) işlemlerine
uygulanır.

Yukarı akış servisi kendi korumalarını uygulamaya devam eder. Tanımlar çalıştırılabilir
yetkilendirme ilkeleri değil, taşıma kısıtlamaları taşır; bu nedenle ağ geçidi kendi
yetki devri ilkesini bildirmelidir. Bir arayüz üzerinden yapılan güvenilir yerel
çağrılar süreç içi sözleşmelerini korur. Dar kapsamlı metot izinlerini ve açık
servis sürümlerini tercih edin.

## Kimlik doğrulama bağlamı {#auth-context}

Kimliği doğrulanmış her çağrı aşağıdakileri içeren bir kimlik doğrulama bağlamı taşır:

```typescript
{
  userId:       string;
  roles:        string[];
  permissions:  string[];
  scopes?:      string[];                // optional
  token?:       { /* … */ };             // optional, integration extras
  metadata?:    Record<string, any>;     // optional
}
```

`AuthConfig` ilkelerinin eşleştirme yaptığı yapı budur. (`userId`, `roles`
ve `permissions` zorunludur; `scopes` isteğe bağlıdır.)

## `@Auth(config)` — bir metodu yapılandırma {#authconfig--configuring-a-method}

`AuthConfig` (`@omnitron-dev/titan/decorators` paketinden):

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // inherit class-level policies
  override?:     boolean;      // override class-level policies
}
```

Kullanım:

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';

@Service('orders@1.0.0')
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* … */ }

  @Public()
  @Auth({ roles: ['admin'] })
  async deleteAll() { /* … */ }

  @Public()
  @Auth({ allowAnonymous: true })          // explicit anonymous
  async ping() { /* … */ }

  @Public()
  @Auth({ policies: { any: ['policy:admin', 'policy:resource-owner'] } })
  async modifyResource(id: string) { /* … */ }
}
```

Aynı yapılandırma `@Public` üzerinden satır içi olarak da kabul edilir:

```typescript
@Public({ auth: { scopes: ['orders:read'] } })
async list() { /* … */ }
```

Proje başına tek bir stil seçin.

## `BuiltInPolicies` — yeniden kullanılabilir ilke tanımları {#builtinpolicies--reusable-policy-definitions}

`BuiltInPolicies` ad alanı, ilke motoruna kaydedebileceğiniz ilke
tanımları üretir:

```typescript
import { BuiltInPolicies } from '@omnitron-dev/titan/netron/auth';

const policies = [
  BuiltInPolicies.requireRole('admin'),
  BuiltInPolicies.requireAnyRole(['admin', 'support']),
  BuiltInPolicies.requireAllRoles(['user', 'verified']),
  BuiltInPolicies.requirePermission('users:read'),
  // …~18 helpers in the source: requireAnyPermission, requireScope,
  // requireResourceOwner, requireIP, requireRateLimit, …
];

// Register them with the engine:
policyEngine.registerPolicies(policies);   // array form; single: registerPolicy(p)
```

`AuthConfig` içinde ada göre referans verin:

```typescript
@Auth({ policies: ['role:admin'] })
async deleteAll() { /* … */ }
```

İlke adı yardımcı fonksiyonda gösterilen kuralı izler
(`role:admin`, `role:any:admin,support` vb.) — kayıt işlemi adı
yardımcının mantığına göre belirler.

## Özel ilkeler {#custom-policies}

Bir ilke bir `PolicyDefinition` yapısıdır:

```typescript
import type { PolicyDefinition } from '@omnitron-dev/titan/netron/auth';

const IsResourceOwner: PolicyDefinition = {
  name:        'resource:owner',
  description: 'Caller must own the resource referenced by the first argument',
  evaluate: async (context) => {
    const resourceId = context.method?.args?.[0];      // method args live here
    const userId = context.auth?.userId;
    if (!userId || typeof resourceId !== 'string') return { allowed: false, reason: 'Missing identity or resource' };
    const resource = await ordersRepo.findById(resourceId);
    const allowed = resource?.userId === userId;
    return {
      allowed,
      reason: allowed ? 'Owner' : 'Not owner',
    };
  },
};

policyEngine.registerPolicies([IsResourceOwner]);

class Orders {
  @Public()
  @Auth({ policies: ['resource:owner'] })
  async getOrder(orderId: string) { return ordersRepo.findById(orderId); }
}
```

`evaluate` fonksiyonuna geçirilen bağlam bir `ExecutionContext` nesnesidir
(`{ auth?, service?, method?: { name, args }, resource?, environment?, request? }`).
Bağlamda `context.args` bulunmadığına (`context.method?.args` kullanın) ve
bağlam üzerinde DI kancası **olmadığına** dikkat edin — ilkenizin ihtiyaç
duyduğu bağımlılıkları closure ile yakalayın. Tam tip tanımları
`netron/auth/policy-engine.ts` ve `netron/auth/types.ts` dosyalarında yer alır.

## Sınıf düzeyi ve metot düzeyi {#class-level-vs-method-level}

Her ikisi de çalışır; metot düzeyi, ilgili metot için sınıf düzeyini geçersiz kılar:

```typescript
@Service('orders@1.0.0')
@Auth({ scopes: ['orders:*'] })                     // class-level default
class OrdersService {
  @Public()                                          // inherits class-level
  async list() { /* … */ }

  @Public()
  @Auth({ allowAnonymous: true })                    // override
  async listPublic() { /* … */ }

  @Public()
  @Auth({ roles: ['admin'] })                        // override
  async deleteAll() { /* … */ }
}
```

İnce ayarlı durumlarda birleştirme semantiğini kontrol etmek için `AuthConfig`
içindeki `inherit` / `override` bayraklarını kullanın.

## Dinlemeye başlamadan önce HTTP yetkisini kurma {#install-http-authority-before-listening}

HTTP taşıma katmanını başlatmadan önce yerel kimlik doğrulamayı ve çerez
güvenliğini yapılandırın. Bir `afterStart` kancası içinden taşıma katmanının
özel ara yazılım (middleware) ardışık düzenine müdahale etmeyin: soket o
noktada zaten istek kabul ediyor olabilir.

```typescript
import { CookieTokenTransport, CsrfManager } from '@omnitron-dev/titan/netron/auth';

const csrf = new CsrfManager({
  headerName: 'X-CSRF-Token',
  cookie: { name: 'app_csrf', path: '/', secure: true, sameSite: 'Lax' },
});
netron.configureAuth(authenticationManager, authorizationManager, {
  tokenTransport: new CookieTokenTransport({
    accessCookie: { name: 'app_session', path: '/', httpOnly: true, secure: true, sameSite: 'Lax' },
    csrf,
  }),
  httpSecurity: {
    authenticateEndpoint: 'disabled', // Auth.login owns the application's sign-in flow
    origin: { allowedOrigins: ['https://app.example'], alwaysEnforce: true },
    csrf: { csrf, accessCookieName: 'app_session', exempt: ['Auth.login'] },
  },
});
```

HTTP sunucusu bu kapıları (gates) eş bağlama (peer binding) sırasında, `listen`
çağrısından önce, hem tekli hem de toplu çağrılar için kurar. HTTP güvenliğinin
taşıma katmanı başlatıldıktan sonra yapılandırılması reddedilir. İlk oturum açma
işlemini double-submit CSRF kontrolünden muaf tutmak, onu Origin kapısından muaf
tutmaz.

`httpSecurity.authenticateEndpoint`, yerleşik `/netron/authenticate` uç noktasını
kontrol eder. Mevcut istemciler için varsayılan değeri `'enabled'` şeklindedir.
Kendi yerel oturum açma servisine sahip uygulamalar bunu `'disabled'` olarak
ayarlamalıdır: bu durumda yerleşik rota, kimlik bilgisi sağlayıcısını çalıştırmadan
veya bir kimlik doğrulama bağlamı döndürmeden 404 döndürür. Etkinleştirildiğinde,
hiçbir çerez gönderilmese bile yapılandırılmış Origin ilkesini zorunlu kılar.
RPC CSRF muafiyet listesi bu uç noktayı Origin doğrulamasından muaf tutmaz.

Node HTTP taşıma katmanı, `maxRequestSize` değerini aşan bildirilmiş veya akışlı
(streamed) istek gövdelerini bir servisi çağırmadan önce HTTP 413 ile reddeder.
Reddetme işlemi Node istek geri çağrısından dışarı sızmamalı veya sunucuyu
sonlandırmamalıdır. İstemci bağlantısının kesilmesi, bağlantı kapandıktan sonra
yanıt hazır hale geldiğinde bile bekleyen bir yanıt akışını iptal eder.

Kimlik bilgisi doğrulayıcısı (credential verifier) opak bir oturumu bir veritabanına
karşı çözümleyebilir; JWT zorunlu değildir. Rol/oturum iptalinin hemen bir sonraki
isteği etkilemesi gerekiyorsa ve açık bir önbellek geçersiz kılma protokolü yoksa
kimlik doğrulama belirteci önbelleğini devre dışı bırakın. Hassas durum geçişleri,
kimlik bilgisini değiştiren aynı işlem (transaction) içinde oturum sahipliğini
yeniden kontrol etmelidir.

`issueTokens` ve `clearTokens`, çerezleri yerel istek kapsamı üzerinden yayımlar.
İstemciden hiçbir zaman belirteç düzenleme üstverisi veya `authContext` kabul etmeyin.
HTTP taşıma katmanı yetkiyi doğrulanmış kimlik bilgisinden yeniden oluşturur.
`withAuthRLSContext` kullanan bir servis, geçerli sunucu kapsamını
`getCurrentRLSAuthContext()` aracılığıyla okuyabilir; anonim çağrılar çevreleyen
bir aktörü devralmak yerine kendi boş kapsamlarını almalıdır.

## Doğrulama hatası ile servis hatası arasındaki fark {#verification-failure-versus-service-failure}

Reddedilen bir kimlik bilgisi ile kullanılamayan bir kimlik bilgisi doğrulayıcısı
farklı anlamlara gelir. Doğrulayıcının başarıyla kontrol edip reddettiği bir
belirteç için olağan geçersiz kimlik bilgisi sonucunu döndürün. Veritabanı,
kimlik sağlayıcı veya eşdeğer bir doğrulama altyapısı arızası için
`AuthenticationUnavailableError` fırlatın. Yerel kimlik doğrulama zaman aşımı
da aynı kullanılamıyor sonucunu kullanır.

```typescript
import { AuthenticationUnavailableError } from '@omnitron-dev/titan/netron/auth';

async function validateToken(token: string) {
  let session;
  try { session = await sessions.resolve(token); }
  catch (cause) {
    throw new AuthenticationUnavailableError(cause instanceof Error ? cause : undefined);
  }
  if (!session) throw new Error('invalid_session');
  return session.authContext;
}
```

Kullanılamayan bir doğrulayıcı, kararlı `authentication_unavailable` hata koduyla
HTTP 503 döndürür; anonim bir işleyiciyi çalıştırmaz veya çerezleri temizlemez.
Bu ayrım tekli isteklerde ve hem sıralı hem de paralel toplu işlemlerde korunur.
Bir kesinti sırasında düzenleyicinin önbelleğe alınmış bir tarayıcı kimliğinden
yetki vermeden taslağını korumasına olanak tanır. Genel yanıt, altta yatan
veritabanı/sağlayıcı hatasını dışarıda bırakır.

## Hata semantiği {#failure-semantics}

Netron yaptırım yolu, bir hata **kodu** taşıyan yalın bir `TitanError` fırlatır
(`AuthError`/`PermissionError` alt sınıflarını değil):

| Hata                               | Fırlatılan                                   | Kod / Durum                  |
| ---------------------------------- | -------------------------------------------- | ---------------------------- |
| Kimlik bilgisi yok                 | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Geçersiz belirteç                  | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Kimliği doğrulanmış ancak ilke reddedilmiş | `TitanError`                         | `FORBIDDEN` / 403            |

Ayrımı sınıfa göre değil, **koda** göre yapın — örn. `err.code === ErrorCode.UNAUTHORIZED`
ile `ErrorCode.FORBIDDEN` (veya 401/403 HTTP durumu). `AuthError` / `PermissionError`
sınıfları errors modülünde mevcuttur (her ikisi de `TitanError` sınıfından türeyen
`HttpError` sınıfını genişletir), ancak kimlik doğrulama katmanı bunları
örneklemez; dolayısıyla `instanceof AuthError` fırlatılan bir kimlik doğrulama
hatasıyla eşleşmeyecektir.

## Anti-pattern'ler {#anti-patterns}

- **Metot gövdelerinde kimlik doğrulama kontrolleri.** İlke çerçevesini işlevsiz
  hale getirir. `@Auth(...)` kullanın. Satır içi kontroller ilkeyi yineler ve
  kod tabanının geri kalanından sapar.
- **Tek süper kapsam (`'admin'`).** Düz bir kapsam modeli büyüdükçe çöker.
  En az ayrıcalık ilkesini uygulayabilmek için hiyerarşik kapsamları (`orders:*`,
  `orders:read`, `orders:write`) tercih edin.
- **Tek kontrol olarak kimlik doğrulama.** Kimlik doğrulama *kimin* çağırabileceğini
  söyler. *Girdinin geçerli olup olmadığını* veya *kaynağın doğru durumda olup
  olmadığını* söylemez. `@Validate` ve alan (domain) kontrolleriyle birleştirin.
