---
sidebar_position: 4
id: "tr/titan/netron/authentication"
slug: "/tr/docs/titan/netron/authentication"
title: "Kimlik Doğrulama"
description: "AuthenticationManager, AuthorizationManager, BuiltInPolicies ve AuthConfig."
locale: "tr"
canonicalId: "titan/netron/authentication"
canonicalSha256: "afb248ee5b81d2e0"
---

# Kimlik Doğrulama {#authentication}

:::info
Bu sayfa `AuthConfig`, PolicyEngine ve `BuiltInPolicies` kütüphanesi için Netron katmanı referansıdır. Uçtan uca yetkilendirme yüzeyi (izin grameri, kullanıcı bazlı geçersiz kılmalar, RLS köprüsü, denetim) için [Kimlik Doğrulama ve Yetkilendirme](../../auth/index.md) sayfasından başlayın. Aşağıdaki `@Auth({policies})` biçimine derlenen daha üst düzey cephe dekoratörleri için [İzinler → Kapsamlar](../../auth/permissions.md#scopes) bölümüne bakın.
:::

Netron, **kimlik doğrulamayı** (çağıran kim?) **yetkilendirmeden** (bu çağıranın bunu yapmasına izin var mı?) ayırır. İki yönetici, tek ortak politika motoru, birleştirilebilir politikalar.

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

| Yönetici                 | Görev                                                           |
| ------------------------ | --------------------------------------------------------------- |
| `AuthenticationManager`  | Kimlik bilgilerini doğrular, bir kimlik doğrulama bağlamı üretir |
| `AuthorizationManager`   | Politikaları kimlik doğrulama bağlamına göre değerlendirir       |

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

Uygulama başlangıcında, kimlik doğrulama ve yetkilendirme yöneticilerini `netron.configureAuth` metoduna iletin. [Oturum eğitimi](../../tutorial/03-auth.md#wire-the-module), paylaşılan oturum ön ayarını PostgreSQL'e bağlar ve HTTP dinleyicisi başlamadan önce her iki yöneticiyi de ekler.

## Aktarımlar arasında tek çağrı kararı {#one-invocation-decision-across-transports}

HTTP ve kalıcı Netron aktarımları aynı yetkilendirme kararını kullanır:
önce kayıtlı servis ACL'leri, ardından bildirilen metot gereksinimleri ve sonra isteğe bağlı
`authDefaultDeny`. Eksik bir kimlik doğrulama veya yetkilendirme yöneticisi, açıkça korunmuş
bir metodu asla devre dışı bırakmaz. Gerekli kimlik ve politika sağlayıcılarını yapılandırın;
yeterli yetkisi olmayan istekler metot çalıştırılmadan önce reddedilir.

`authDefaultDeny: true` ile yayımlanan bir metodun bir ACL'ye veya açık bir
yetkilendirme bildirimine ihtiyacı vardır. Yalın bir `@Public()` izin değil, dışa açmadır.
Kasıtlı anonim erişimi açıkça bildirin. Kullanılamayan bir servis örneği veya eksik
yetkilendirme üst verisi, denetimleri atlamak yerine servis kullanılamıyor hatası üretir.
HTTP ardışık düzeni, başarısız denetimlerin normal tanılama yoluna sahip olması için
yapılandırma sırasında eş günlükçüyü (peer logger) gerektirir.

Servis seçimi yetkilendirmeden önce gerçekleşir. Toplu HTTP çağrıları da dahil olmak üzere
ACL ve politika değerlendirmesi için kesin yayımlanan servis kimliği kullanılır. Bir sürümü
seçmek hiçbir zaman başka bir sürümün izinlerini değerlendirmez.

## Ağ geçidi üzerinden yönlendirme {#forwarding-through-a-gateway}

Uzak bir `Interface` arayüzünü başka bir Netron uç noktasında yayımlamak bir yetki devri
sınırı oluşturur. Yönlendirilen servis veya metot için o ağ geçidinde bir `AuthorizationManager`
ACL'si kaydedin. Netron, yönlendirmeden önce gerçek gelen çağıranı bu ACL'ye karşı denetler;
ağ geçidinin yukarı akış kimlik bilgileri istemcilerine erişim hakkı vermez. Eksik ACL'ler,
anonim istekler ve HTTP kimlik doğrulama muafiyetleri dahil olmak üzere isteği reddeder.
ACL iptali, mevcut bağlantılardaki sonraki çağrılara ve özellik işlemlerine uygulanır.

Yukarı akış servisi kendi korumalarını uygulamaya devam eder. Tanımlar, çalıştırılabilir
yetkilendirme politikalarını değil aktarım kısıtlamalarını taşır; bu nedenle ağ geçidi
kendi yetki devri politikasını bildirmelidir. Bir arayüz üzerinden yapılan güvenilir yerel
çağrılar süreç içi sözleşmelerini korur. Dar metot izinlerini ve açık servis sürümlerini
tercih edin.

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

`AuthConfig` politikalarının eşleştirdiği yapı budur (`userId`, `roles` ve
`permissions` zorunludur; `scopes` isteğe bağlıdır).

## `@Auth(config)` — bir metodu yapılandırma {#authconfig--configuring-a-method}

`AuthConfig` (`@omnitron-dev/titan/decorators` içinden):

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

Aynı yapılandırma `@Public` aracılığıyla satır içi olarak da kabul edilir:

```typescript
@Public({ auth: { scopes: ['orders:read'] } })
async list() { /* … */ }
```

Proje başına bir stil seçin.

## `BuiltInPolicies` — yeniden kullanılabilir politika tanımları {#builtinpolicies--reusable-policy-definitions}

`BuiltInPolicies` ad alanı, politika motoruna kaydedebileceğiniz politika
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

`AuthConfig` içinde adıyla referans verin:

```typescript
@Auth({ policies: ['role:admin'] })
async deleteAll() { /* … */ }
```

Politika adı yardımcı fonksiyonda gösterilen kuralı izler
(`role:admin`, `role:any:admin,support` vb.) — kayıt, adı
yardımcı fonksiyonun mantığına göre belirler.

## Özel politikalar {#custom-policies}

Bir politika bir `PolicyDefinition` nesnesidir:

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

`evaluate` metoduna iletilen bağlam bir `ExecutionContext` nesnesidir
(`{ auth?, service?, method?: { name, args }, resource?, environment?, request? }`).
`context.args` alanının **bulunmadığına** (`context.method?.args` kullanın) ve bağlam
üzerinde **hiçbir** DI kancası olmadığına dikkat edin — politikanızın ihtiyaç duyduğu
bağımlılıkları closure ile yakalayın. Herhangi bir `@Public()` servis metodu içinde,
mevcut çağrının doğrulanmış kimlik doğrulama ve istek üst verilerini
`@omnitron-dev/titan/netron` içindeki `getCurrentInvocationContext()` aracılığıyla okuyun.

## Denetim günlüğü, oturumlar, kaynak denetimleri ve WebSocket kimlik doğrulaması {#audit-sessions-origin-and-ws-auth}

Politika motorunun ötesinde, `@omnitron-dev/titan/netron/auth` ve
`@omnitron-dev/titan/netron/transport/websocket` yardımcı güvenlik yapı taşlarını
dışa aktarır:

| Dışa Aktarım | Giriş noktası | Rol |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | Dosya veya bellek içi havuzlarla yapılandırılmış kimlik doğrulama/RPC denetim günlüğü |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | Sunucu taraflı oturum izleme ve iptal denetimleri |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Çerez ile kimliği doğrulanan tarayıcı istekleri için kesin `Origin` doğrulaması |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | Hem HTTP-only çerezleri hem de `Authorization: Bearer` belirteçlerini kabul eder |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | Yükseltme el sıkışmalarının kimliğini doğrular ve çağrı bazında WS kimlik bilgilerini yeniden doğrular |

## Sınıf düzeyi ve metot düzeyi {#class-level-vs-method-level}

Her ikisi de çalışır; metot düzeyi o metot için sınıf düzeyini geçersiz kılar:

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

Ayrıntılı durumlarda birleştirme semantiğini kontrol etmek için `AuthConfig` içinde
`inherit` / `override` bayraklarını kullanın.

## Dinlemeden önce HTTP yetkisini kurun {#install-http-authority-before-listening}

HTTP aktarımını başlatmadan önce yerel kimlik doğrulamayı ve çerez güvenliğini
yapılandırın. Bir `afterStart` kancasından aktarımın özel ara katman ardışık düzenine
müdahale etmeyin: bu noktada soket zaten istekleri kabul ediyor olabilir.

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

HTTP sunucusu bu kapıları hem tekli hem de toplu çağrılar için `listen` öncesinde,
eş bağlama sırasında kurar. Aktarım başlatıldıktan sonra HTTP güvenliğinin yapılandırılması
reddedilir. İlk oturum açmayı çift gönderimli CSRF'den muaf tutmak, onu Origin kapısından
muaf tutmaz.

`httpSecurity.authenticateEndpoint`, yerleşik `/netron/authenticate` uç noktasını
kontrol eder. Mevcut istemciler için varsayılan olarak `'enabled'` değerindedir. Kendi
yerel oturum açma servisine sahip uygulamalar bunu `'disabled'` olarak ayarlamalıdır:
bu durumda yerleşik rota, kimlik bilgisi sağlayıcısını çalıştırmadan veya bir kimlik
doğrulama bağlamı döndürmeden 404 döndürür. Etkinleştirildiğinde, çerez gönderilmediğinde
bile yapılandırılmış Origin politikasını uygular. RPC CSRF muafiyet listesi, bu uç noktayı
Origin doğrulamasından muaf tutmaz.

Node HTTP aktarımı, `maxRequestSize` değerinin üzerindeki bildirilen veya akışlı istek
gövdelerini bir servisi çağırmadan önce HTTP 413 ile reddeder. Reddetme işlemi Node istek
geri çağrısından dışarı taşmamalı veya sunucuyu sonlandırmamalıdır. İstemci bağlantısının
kesilmesi, bağlantı kapandıktan sonra yanıt hazır hale geldiği durumlar dahil olmak üzere
bekleyen bir yanıt akışını da iptal eder.

Kimlik bilgisi doğrulayıcısı bir veritabanına karşı opak bir oturumu çözümleyebilir; JWT
zorunlu değildir. Rol/oturum iptalinin hemen bir sonraki isteği etkilemesi gerekiyorsa ve
açık bir önbellek geçersiz kılma protokolü yoksa kimlik doğrulama belirteci önbelleğini
devre dışı bırakın. Hassas durum geçişleri, kimlik bilgisini değiştiren aynı işlem (transaction)
içinde oturum sahipliğini yeniden denetlemelidir.

`issueTokens` ve `clearTokens` yerel istek kapsamı üzerinden çerezler yayımlar.
Bir istemciden asla belirteç verme üst verisi veya `authContext` kabul etmeyin. HTTP
aktarımı, yetkiyi doğrulanmış kimlik bilgisinden yeniden oluşturur. `withAuthRLSContext`
kullanan bir servis, mevcut sunucu kapsamını `getCurrentRLSAuthContext()` aracılığıyla
okuyabilir; anonim çağrılar kapsayan bir aktörü devralmak yerine kendi boş kapsamlarını
almalıdır.

## Doğrulama hatası ve servis hatası {#verification-failure-versus-service-failure}

Reddedilen bir kimlik bilgisi ile kullanılamayan bir kimlik bilgisi doğrulayıcısı farklı
anlamlara sahiptir. Doğrulayıcının başarıyla denetleyip reddettiği bir belirteç için olağan
geçersiz kimlik bilgisi sonucunu döndürün. Veritabanı, kimlik sağlayıcı veya eşdeğer
bir doğrulama altyapısı hatası için `AuthenticationUnavailableError` fırlatın. Yerel
kimlik doğrulama zaman aşımı da aynı kullanılamıyor sonucunu kullanır.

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

Kullanılamayan bir doğrulayıcı kararlı `authentication_unavailable` hata koduyla HTTP 503
döndürür; anonim bir işleyiciyi çalıştırmaz veya çerezleri temizlemez. Bu ayrım tekli
isteklerde ve hem sıralı hem de paralel toplu işlemlerde korunur. Bir kesinti sırasında
düzenleyicinin önbelleğe alınmış bir tarayıcı kimliğinden yetki vermeden taslağını
korumasını sağlar. Genel yanıt, altta yatan veritabanı/sağlayıcı hatasını gizler.

## Hata semantiği {#failure-semantics}

Netron uygulama yolu, bir hata **kodu** taşıyan düz bir `TitanError` fırlatır
(`AuthError`/`PermissionError` alt sınıflarını değil):

| Hata                                      | Fırlatılan                                   | Kod / Durum                  |
| ----------------------------------------- | -------------------------------------------- | ---------------------------- |
| Kimlik bilgisi yok                        | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Geçersiz belirteç                         | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Kimlik doğrulandı ancak politika reddetti | `TitanError`                                 | `FORBIDDEN` / 403            |

Sınıfa göre değil **koda** göre ayrım yapın — örn.
`err.code === ErrorCode.UNAUTHORIZED` ile `ErrorCode.FORBIDDEN` (veya
401/403 HTTP durumu). `AuthError` / `PermissionError` sınıfları
errors modülünde mevcuttur (her ikisi de `TitanError` sınıfını genişleten
`HttpError` sınıfından türer), ancak kimlik doğrulama katmanı bunları
örneklemez; bu nedenle `instanceof AuthError` fırlatılan bir kimlik
doğrulama hatasıyla eşleşmez.

## Anti-kalıplar {#anti-patterns}

- **Metot gövdelerinde kimlik doğrulama denetimleri.** Politika çerçevesini
  boşa çıkarır. `@Auth(...)` kullanın. Satır içi denetimler politikayı çoğaltır
  ve kod tabanının geri kalanından sapar.
- **Tek süper kapsam (`'admin'`).** Düz bir kapsam modeli büyüdükçe
  çöker. En az ayrıcalık ilkesini uygulayabilmek için hiyerarşik kapsamları
  (`orders:*`, `orders:read`, `orders:write`) tercih edin.
- **Tek denetim olarak kimlik doğrulama.** Kimlik doğrulama *kimin* çağrı
  yapabileceğini söyler. *Girdinin geçerli olup olmadığını* veya *kaynağın
  doğru durumda olup olmadığını* söylemez. `@Validate` ve alan adı (domain)
  denetimleriyle birleştirin.
