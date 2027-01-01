---
sidebar_position: 4
id: "tr/titan/netron/authentication"
slug: "/tr/docs/titan/netron/authentication"
title: "Kimlik Doğrulama"
description: "AuthenticationManager, AuthorizationManager, BuiltInPolicies ve AuthConfig."
locale: "tr"
canonicalId: "titan/netron/authentication"
canonicalSha256: "85a28f3d0fd66101"
---

# Kimlik Doğrulama {#authentication}

:::info
Bu sayfa `AuthConfig`, PolicyEngine ve `BuiltInPolicies` kütüphanesi için
Netron katmanı referansıdır. Uçtan uca yetkilendirme yüzeyi (izin dilbilgisi,
kullanıcı bazlı geçersiz kılmalar, RLS köprüsü, denetim) için
[Kimlik Doğrulama ve Yetkilendirme](../../auth/index.md) sayfasından başlayın.
Aşağıdaki `@Auth({policies})` biçimine derlenen daha üst düzey façade dekoratörleri
için bkz. [İzinler → Kapsamlar](../../auth/permissions.md#scopes).
:::

Netron, **kimlik doğrulamayı** (çağrıyı yapan kim?) **yetkilendirmeden**
(bu çağrıyı yapanın buna izni var mı?) ayırır. İki yönetici, tek bir ortak
politika motoru ve birleştirilebilir politikalar.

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

| Yönetici                 | Görev                                                       |
| ------------------------ | ----------------------------------------------------------- |
| `AuthenticationManager`  | Kimlik bilgilerini doğrula, bir kimlik doğrulama bağlamı üret |
| `AuthorizationManager`   | Politikaları kimlik doğrulama bağlamına göre değerlendir    |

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

Uygulama başlangıcında kimlik doğrulama ve yetkilendirme yöneticilerini `netron.configureAuth` işlevine iletin. [Oturum eğitimi](../../tutorial/03-auth.md#wire-the-module) paylaşılan oturum ön ayarını PostgreSQL'e bağlar ve HTTP dinleyicisi başlamadan önce her iki yöneticiyi de ekler.

## Aktarım katmanları genelinde tek çağrı kararı {#one-invocation-decision-across-transports}

HTTP ve kalıcı Netron aktarım katmanları aynı yetkilendirme kararını kullanır:
kayıtlı servis ACL'leri, ardından bildirilen metot gereksinimleri ve sonra isteğe bağlı
`authDefaultDeny`. Eksik bir kimlik doğrulama veya yetkilendirme yöneticisi, açıkça
korunan bir metodu hiçbir zaman devre dışı bırakmaz. Gerekli kimlik ve politika
sağlayıcılarını yapılandırın; yeterli yetkisi olmayan istekler metot yürütülmeden
önce reddedilir.

`authDefaultDeny: true` ile yayımlanan bir metodun bir ACL'ye veya açık bir
yetkilendirme bildirimine ihtiyacı vardır. Yalın bir `@Public()` izin değil,
dışa açmadır. Kasıtlı anonim erişimi açıkça bildirin. Kullanılamayan bir servis
örneği veya eksik yetkilendirme üst verisi, kontrolleri atlamak yerine servis
kullanılamıyor hatası üretir. Başarısız kontrollerin normal tanılama yoluna sahip
olması için HTTP ardışık düzeni yapılandırma sırasında eş (peer) günlükçüsünü gerektirir.

Servis seçimi yetkilendirmeden önce gerçekleşir. Toplu (batch) HTTP çağrıları da
dahil olmak üzere ACL ve politika değerlendirmesi için yayımlanan tam servis
kimliği kullanılır. Bir sürümün seçilmesi hiçbir zaman başka bir sürümün izinlerini
değerlendirmez.

## Ağ geçidi üzerinden yönlendirme {#forwarding-through-a-gateway}

Uzak bir `Interface`'i başka bir Netron uç noktasında yayımlamak bir delegasyon
sınırı oluşturur. O ağ geçidinde yönlendirilen servis veya metot için bir
`AuthorizationManager` ACL'si kaydedin. Netron yönlendirmeden önce gelen gerçek
çağırıcıyı bu ACL'ye göre kontrol eder; ağ geçidinin yukarı akış (upstream) kimlik
bilgileri kendi istemcilerine erişim hakkı vermez. Eksik ACL'ler anonim istekler
ve HTTP kimlik doğrulama muafiyetleri dahil olmak üzere isteği reddeder. ACL iptali
sonraki çağrılar ve mevcut bağlantılardaki özellik (property) işlemleri için geçerlidir.

Yukarı akış servisi kendi korumalarını yine de uygular. Tanımlar çalıştırılabilir
yetkilendirme politikalarını değil aktarım kısıtlamalarını taşır; bu nedenle ağ
geçidi kendi delegasyon politikasını bildirmelidir. Bir arayüz üzerinden yapılan
güvenilir yerel çağrılar süreç içi (in-process) sözleşmelerini korur. Dar kapsamlı
metot izinlerini ve açık servis sürümlerini tercih edin.

## Kimlik doğrulama bağlamı {#auth-context}

Kimliği doğrulanmış her çağrı şu alanlara sahip bir kimlik doğrulama bağlamı taşır:

```typescript
{
  userId:       string;
  roles:        string[];
  permissions:  string[];
  scopes?:      string[];                // optional
  claims?:      Record<string, unknown>; // optional token claims
  token?:       { /* … */ };             // optional, integration extras
  metadata?:    Record<string, any>;     // optional
}
```

`AuthConfig` politikalarının eşleştirme yaptığı yapı budur. (`userId`, `roles`
ve `permissions` zorunludur; `scopes`, `claims`, `token` ve `metadata` isteğe
bağlıdır.)

## `@Auth(config)` — bir metodu yapılandırma {#authconfig--configuring-a-method}

`AuthConfig` (`@omnitron-dev/titan/decorators` içinden):

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // declared on type; not evaluated at runtime in v0.4.45
  override?:     boolean;      // declared on type; not evaluated at runtime in v0.4.45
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

## `BuiltInPolicies` — yeniden kullanılabilir politika tanımları {#builtinpolicies--reusable-policy-definitions}

`BuiltInPolicies` ad alanı politika motoruna kaydedebileceğiniz politika
tanımları üretir:

```typescript
import { BuiltInPolicies } from '@omnitron-dev/titan/netron/auth';

const policies = [
  BuiltInPolicies.requireRole('admin'),
  BuiltInPolicies.requireAnyRole(['admin', 'support']),
  BuiltInPolicies.requireAllRoles(['user', 'verified']),
  BuiltInPolicies.requirePermission('users:read'),
  // 21 built-in helpers in v0.4.45: requireAuth, requireAnyPermission,
  // requirePermissionPattern, requireScope, requireAnyScope,
  // requireResourceOwner, requireTenantIsolation, requireAttribute,
  // requireEnvironment, requireFeatureFlag, requireIP, requireIPRange,
  // blockIP, requireTimeWindow, requireBusinessHours, rateLimit, …
];

// Register them with the engine:
policyEngine.registerPolicies(policies);   // array form; single: registerPolicy(p)
```

`AuthConfig` içinde adıyla başvurun:

```typescript
@Auth({ policies: ['role:admin'] })
async deleteAll() { /* … */ }
```

Politika adı yardımcı işlevde gösterilen kuralı izler (`role:admin`,
`role:any:admin,support` vb.) — kayıt işlemi adı yardımcı işlevin mantığına göre
belirler.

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

`evaluate` işlevine iletilen bağlam bir `ExecutionContext` nesnesidir
(`{ auth?, service?, method?: { name, args }, resource?, environment?, request? }`).
Bağlam üzerinde `context.args` **olmadığına** (`context.method?.args` kullanın) ve
**hiçbir** DI kancası bulunmadığına dikkat edin — politikanızın ihtiyaç duyduğu
bağımlılıkları closure içine alın. Herhangi bir `@Public()` servis metodunun içinde
mevcut çağrının doğrulanmış kimlik bilgilerini ve istek üst verilerini
`@omnitron-dev/titan/netron` içinden `getCurrentInvocationContext()` aracılığıyla okuyun.

## Denetim günlüğü, oturumlar, Origin kontrolleri ve WebSocket kimlik doğrulaması {#audit-sessions-origin-and-ws-auth}

Politika motorunun ötesinde `@omnitron-dev/titan/netron/auth` ve
`@omnitron-dev/titan/netron/transport/websocket` eşlik eden güvenlik yapı taşlarını
dışa aktarır:

| Dışa aktarım | Giriş noktası | Rol |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | Dosya veya bellek içi havuzlarla yapılandırılmış kimlik doğrulama/RPC denetim günlüğü |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | Sunucu taraflı oturum takibi ve iptal kontrolleri |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Çereze dayalı kimlik doğrulamalı tarayıcı istekleri için birebir `Origin` doğrulaması |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | HTTP-only çerezleri veya `Authorization: Bearer` belirteçlerini kabul etme |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | Yükseltme (upgrade) el sıkışmalarının kimliğini doğrulama ve çağrı başına WS kimlik bilgilerini yeniden doğrulama |
| `Netron.setTransportAuthContext(transportName, context)` | `@omnitron-dev/titan/netron` | Güvenilir bir yerel aktarım katmanına (örneğin `0600` Unix soketine) sabit bir ortam `AuthContext`'i bağlama |
| `@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`, `@RequirePermission`, `@RequireAdmin`, `@RlsProtected`, `RlsGuardError`, `withSystemRLSContext`, `mapAuthToRLSContext`, `mapAuthToRLSAuthContext` | `@omnitron-dev/titan/netron/auth` & `@omnitron-dev/titan/module/rls` | RLS koruma dekoratörleri ve kimlik doğrulamadan RLS bağlamına eşleyiciler |

## Servis düzeyinde ACL'ler ve metot düzeyinde `@Auth` {#class-level-vs-method-level}

:::warning{title="`@Auth` `v0.4.45` sürümünde yalnızca metot düzeyindedir"}
`@Auth(...)` dekoratörünü bir `@Service` sınıf bildirimine **yerleştirmeyin**:
`@Auth` bir metot dekoratörü olarak tiplenmiştir ve Netron'un yetkilendiricisi
yalnızca metot düzeyindeki `METHOD_AUTH` üst verisini inceler (sınıf düzeyindeki
`@Auth` veya `AuthConfig.inherit` / `override` alanlarını hiçbir zaman okumaz).
:::

Bir servisin her metodunda varsayılan bir politikayı zorunlu kılarken tekil
metotları geçersiz kılmak için `AuthorizationManager` üzerine bir servis ACL'si
kaydedin (servis varsayılanını değiştirmek amacıyla bir metot ACL'sinde
`__override: true` kullanarak) ve `netron.configureAuth(...)` üzerinde
`authDefaultDeny: true` seçeneğini etkinleştirin — ya da bağımsız ACL kontrolleri
için doğrudan `new AuthorizationManager(logger, { authDefaultDeny: true })`
çağrısına `{ authDefaultDeny: true }` geçirin (süper yönetici atlamasından önce
eşleşen bir ACL gerektirir; bağımsız `AuthorizationManager` metot dekoratörlerini
incelemez):

```typescript
authorizationManager.registerServiceACL('orders@1.0.0', {
  scopes: ['orders:*'],
  methods: {
    listPublic: { allowAnonymous: true, __override: true },
    deleteAll:  { roles: ['admin'],     __override: true },
  },
});

@Service('orders@1.0.0')
class OrdersService {
  @Public()
  async list() { /* covered by service ACL */ }

  @Public()
  @Auth({ allowAnonymous: true })
  async listPublic() { /* explicit anonymous */ }

  @Public()
  @Auth({ roles: ['admin'] })
  async deleteAll() { /* requires admin role */ }
}
```

## Dinlemeye başlamadan önce HTTP yetkisini kurun {#install-http-authority-before-listening}

HTTP aktarım katmanını başlatmadan önce yerel kimlik doğrulama ve çerez
güvenliğini yapılandırın. Bir `afterStart` kancası içinden aktarım katmanının
özel ara yazılım (middleware) ardışık düzenine müdahale etmeyin: o noktada
soket zaten istekleri kabul ediyor olabilir.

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

HTTP sunucusu bu kapıları hem tekli hem de toplu çağrılar için `listen` öncesinde
eş bağlama (peer binding) sırasında kurar. Aktarım katmanı başlatıldıktan sonra
HTTP güvenliğini yapılandırmak reddedilir. İlk oturum açmayı çift gönderimli (double-submit)
CSRF'den muaf tutmak, onu Origin kapısından muaf tutmaz.

`httpSecurity.authenticateEndpoint` yerleşik `/netron/authenticate` uç noktasını
denetler. Mevcut istemciler için varsayılan olarak `'enabled'` değerini alır. Kendi
yerel oturum açma servisine sahip uygulamalar bunu `'disabled'` olarak ayarlamalıdır:
bu durumda yerleşik rota, kimlik bilgisi sağlayıcısını yürütmeden veya bir kimlik
doğrulama bağlamı döndürmeden 404 döndürür. Etkinleştirildiğinde, çerez gönderilmediğinde
bile yapılandırılmış Origin politikasını zorunlu kılar. RPC CSRF muafiyet listesi
bu uç noktayı Origin doğrulamasından muaf tutmaz.

Node HTTP aktarım katmanı, `maxRequestSize` sınırının üzerindeki bildirilen veya
akışla gelen istek gövdelerini bir servisi çağırmadan önce HTTP 413 ile reddeder.
Reddetme işlemi Node istek geri çağrısından dışarı taşmamalı veya sunucuyu
sonlandırmamalıdır. İstemci bağlantısının kesilmesi de bekleyen bir yanıt akışını
iptal eder; yanıt bağlantı kapandıktan sonra hazır hale gelse bile bu geçerlidir.

Kimlik bilgisi doğrulayıcısı opak bir oturumu bir veritabanına karşı çözümleyebilir;
JWT zorunlu değildir. `AuthenticationManager` doğrulanan belirteçleri varsayılan
olarak önbelleğe alır (`60_000` ms TTL, `10_000` girdi), aynı asıl kimliği (principal)
paylaşan iki belirtecin veya cihazın `contextTokens` içinde bağımsız kalması için
kabul başına `AuthContext`'i sığ olarak klonlar (`bindToken`), metot kapsamlı
servis belirteçleri için sunucu tarafından çözümlenen
`{ transport, serviceName, methodName }` nesnesini `validateToken(token, target)`
işlevine iletir ve bir önbellek geçersiz kılma işlemi devam eden bir kontrolle
yarış durumuna girerse `AuthenticationUnavailableError` (HTTP `503`) döndürür.
Bir oturumu kaynağında iptal ettikten sonra, hizmet veren **her** örnek üzerindeki
yerel önbelleği geçersiz kılın (`netron.revokeToken` / `netron.revokeUserSessions`,
geçersiz kılmadan önce kaynak değişikliğini işleyerek) — ya da iptalin örnekler arası
geçersiz kılma olmadan bir sonraki HTTP veya canlı WebSocket çağrısında hemen
etkili olması gerekiyorsa kimlik doğrulama belirteci önbelleğini devre dışı bırakın.
Hassas durum geçişleri, kimlik bilgisini değiştiren aynı işlem (transaction) içinde
oturum sahipliğini yeniden kontrol etmelidir.

`issueTokens` ve `clearTokens` çerezleri yerel istek kapsamı üzerinden yayımlar.
Hiçbir zaman bir istemciden belirteç verme üst verisi veya `authContext` kabul
etmeyin. HTTP aktarım katmanı yetkiyi doğrulanan kimlik bilgisinden yeniden
oluşturur. `withAuthRLSContext` kullanan bir servis, geçerli sunucu kapsamını
`getCurrentRLSAuthContext()` üzerinden okuyabilir; anonim çağrılar kapsayan bir
aktörü devralmak yerine kendi boş kapsamlarını almalıdır.

## Doğrulama hatası ve servis hatası farkı {#verification-failure-versus-service-failure}

Reddedilen bir kimlik bilgisi ile kullanılamayan bir kimlik bilgisi doğrulayıcısı
farklı anlamlara sahiptir. Doğrulayıcının başarıyla kontrol edip reddettiği bir
belirteç için olağan geçersiz kimlik bilgisi sonucunu döndürün. Bir veritabanı,
kimlik sağlayıcı veya eşdeğer doğrulama altyapısı arızası için
`AuthenticationUnavailableError` fırlatın. Yerel kimlik doğrulama zaman aşımı da
aynı kullanılamıyor sonucunu kullanır.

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
HTTP 503 döndürür; anonim bir işleyici çalıştırmaz veya çerezleri temizlemez.
Bu ayrım tekli isteklerde ve hem sıralı hem de paralel toplu işlemlerde korunur.
Bir düzenleyicinin kesinti sırasında önbelleğe alınmış bir tarayıcı kimliğinden
yetki vermeden taslağını korumasına olanak tanır. Genel yanıt altta yatan
veritabanı/sağlayıcı hatasını gizler.

## Hata semantiği {#failure-semantics}

Netron denetim yolu, bir hata **kodu** taşıyan yalın bir `TitanError` fırlatır
(`AuthError`/`PermissionError` alt sınıflarını değil):

| Hata                                      | Fırlatılan                                   | Kod / Durum                  |
| ----------------------------------------- | -------------------------------------------- | ---------------------------- |
| Kimlik bilgisi yok                        | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Geçersiz token                            | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Kimliği doğrulanmış ancak ilke reddedildi | `TitanError`                                 | `FORBIDDEN` / 403            |

Ayrımı sınıfa göre değil **koda** göre yapın — örn.
`err.code === ErrorCode.UNAUTHORIZED` ile `ErrorCode.FORBIDDEN` (veya
401/403 HTTP durumu). `AuthError` / `PermissionError` sınıfları
hatalar modülünde gerçekten mevcuttur (her ikisi de `TitanError`'ı
genişleten `HttpError`'ı genişletir), ancak kimlik doğrulama katmanı bunları
örneklemez; bu nedenle `instanceof AuthError` fırlatılan bir kimlik doğrulama
hatasıyla eşleşmez.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Metot gövdelerinde kimlik doğrulama kontrolleri.** İlke çerçevesini boşa
  çıkarır. `@Auth(...)` kullanın. Satır içi kontroller ilkeyi yineler ve
  kod tabanının geri kalanından sapar.
- **Tek bir süper kapsam (`'admin'`).** Düz bir kapsam modeli büyüme
  altında çöker. En az ayrıcalık ilkesini uygulayabilmek için hiyerarşik
  kapsamları (`orders:*`, `orders:read`, `orders:write`) tercih edin.
- **Tek kontrol olarak kimlik doğrulama.** Kimlik doğrulama *kimin* çağrı
  yapabileceğini söyler. *Girdinin geçerli olup olmadığını* veya *kaynağın
  doğru durumda olup olmadığını* söylemez. `@Validate` ve alan (domain)
  kontrolleriyle birleştirin.
