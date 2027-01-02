---
sidebar_position: 4
id: "tr/titan/netron/authentication"
slug: "/tr/docs/titan/netron/authentication"
title: "Kimlik Doğrulama"
description: "AuthenticationManager, AuthorizationManager, BuiltInPolicies ve AuthConfig referansı."
locale: "tr"
canonicalId: "titan/netron/authentication"
canonicalSha256: "43135a27f71c842e"
---

# Kimlik Doğrulama {#authentication}

:::info
Bu sayfa `AuthConfig`, PolicyEngine ve `BuiltInPolicies` kütüphanesi için
Netron katmanı referansıdır. Uçtan uca yetkilendirme yüzeyi (izin dilbilgisi,
kullanıcı bazlı geçersiz kılmalar, RLS köprüsü, denetim) için
[Kimlik Doğrulama ve Yetkilendirme](../../auth/index.md) sayfasından başlayın.
Aşağıdaki `@Auth({policies})` biçimine derlenen daha üst düzey cephe (façade)
dekoratörleri için bkz. [İzinler → Kapsamlar](../../auth/permissions.md#scopes).
:::

Netron, **kimlik doğrulamayı** (çağıran kim?) **yetkilendirmeden**
(bu çağıranın bunu yapmasına izin var mı?) ayırır. İki yönetici,
tek bir paylaşılan politika motoru, birleştirilebilir politikalar.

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
| `AuthenticationManager`  | Kimlik bilgilerini doğrular, bir auth bağlamı üretir        |
| `AuthorizationManager`   | Politikaları auth bağlamına göre değerlendirir              |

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

## Taşımalar genelinde tek çağrı kararı {#one-invocation-decision-across-transports}

HTTP ve kalıcı Netron taşımaları aynı yetkilendirme kararını kullanır:
kayıtlı servis ACL'leri, ardından bildirilen metot gereksinimleri, sonra da isteğe bağlı
`authDefaultDeny`. Eksik bir kimlik doğrulama veya yetkilendirme yöneticisi, açıkça
korunan bir metodu asla devre dışı bırakmaz. Gerekli kimlik ve politika sağlayıcılarını
yapılandırın; yeterli yetkisi olmayan istekler metot yürütülmeden önce reddedilir.

`authDefaultDeny: true` ile, yayımlanan bir metodun bir ACL'ye veya açık bir
yetkilendirme bildirimine ihtiyacı vardır. Yalın bir `@Public()` yalnızca erişime açmadır,
izin değildir. Kasıtlı anonim erişimi açıkça bildirin. Kullanılamayan bir servis örneği
veya eksik yetkilendirme üst verisi, denetimleri atlamak yerine servis kullanılamıyor
hatası üretir. Başarısız denetimlerin normal tanılama yoluna sahip olması için HTTP
ardışık düzeni yapılandırma sırasında eş (peer) günlükçüyü gerektirir.

Servis seçimi yetkilendirmeden önce gerçekleşir. Toplu HTTP çağrıları dahil olmak üzere
ACL ve politika değerlendirmesi için tam olarak yayımlanan servis kimliği kullanılır.
Bir sürümü seçmek asla başka bir sürümün izinlerini değerlendirmez.

## Bir ağ geçidi üzerinden yönlendirme {#forwarding-through-a-gateway}

Uzak bir `Interface`'i başka bir Netron uç noktasında yayımlamak bir yetki devri
sınırı oluşturur. Yönlendirilen servis veya metot için o ağ geçidinde bir
`AuthorizationManager` ACL'si kaydedin. Netron, yönlendirmeden önce gelen gerçek
çağıranı bu ACL'ye karşı denetler; ağ geçidinin yukarı akış (upstream) kimlik
bilgileri kendi istemcilerine erişim izni vermez. Eksik ACL'ler, anonim istekler ve
HTTP kimlik doğrulama muafiyetleri dahil olmak üzere isteği reddeder. ACL iptali,
mevcut bağlantılardaki sonraki çağrılara ve özellik işlemlerine uygulanır.

Yukarı akış servisi kendi korumalarını uygulamaya devam eder. Tanımlar yürütülebilir
yetkilendirme politikalarını değil taşıma kısıtlamalarını taşır; bu nedenle ağ geçidi
kendi yetki devri politikasını bildirmelidir. Bir arayüz üzerinden yapılan güvenilir yerel
çağrılar süreç içi sözleşmelerini korur. Dar kapsamlı metot izinlerini ve açık servis
sürümlerini tercih edin.

## Auth bağlamı {#auth-context}

Kimliği doğrulanmış her çağrı şunları içeren bir auth bağlamı taşır:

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

`AuthConfig` politikalarının eşleştirdiği yapı budur. (`userId`, `roles`
ve `permissions` zorunludur; `scopes`, `claims`, `token` ve `metadata`
isteğe bağlıdır.)

## `@Auth(config)` — bir metodu yapılandırma {#authconfig--configuring-a-method}

`AuthConfig` (`@omnitron-dev/titan/decorators` içinden):

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // declared on type; not evaluated at runtime in v0.4.48
  override?:     boolean;      // declared on type; not evaluated at runtime in v0.4.48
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
  // 21 built-in helpers in v0.4.48: requireAuth, requireAnyPermission,
  // requirePermissionPattern, requireScope, requireAnyScope,
  // requireResourceOwner, requireTenantIsolation, requireAttribute,
  // requireEnvironment, requireFeatureFlag, requireIP, requireIPRange,
  // blockIP, requireTimeWindow, requireBusinessHours, rateLimit, …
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
(`role:admin`, `role:any:admin,support` vb.) — kayıt işlemi adı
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

`evaluate` fonksiyonuna geçirilen bağlam bir `ExecutionContext` nesnesidir
(`{ auth?, service?, method?: { name, args }, resource?, environment?, request? }`).
**Hiçbir** `context.args` olmadığını (`context.method?.args` kullanın) ve
bağlamda **hiçbir** DI kancası bulunmadığını unutmayın — politikanızın ihtiyaç
duyduğu bağımlılıkları closure içine alın. Herhangi bir `@Public()` servis metodunun
içinde, mevcut çağrının doğrulanmış auth ve istek üst verilerini
`@omnitron-dev/titan/netron` içindeki `getCurrentInvocationContext()` aracılığıyla okuyun.

## Denetim günlüğü, oturumlar, kaynak denetimleri ve WebSocket kimlik doğrulaması {#audit-sessions-origin-and-ws-auth}

Politika motorunun ötesinde, `@omnitron-dev/titan/netron/auth` ve
`@omnitron-dev/titan/netron/transport/websocket` yardımcı güvenlik yapı
taşlarını dışa aktarır:

| Dışa Aktarım | Giriş noktası | Rol |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | Dosya veya bellek içi hedeflerle yapılandırılmış auth/RPC denetim günlüğü |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | Sunucu tarafı oturum takibi ve iptal denetimleri |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Çerezle kimliği doğrulanan tarayıcı istekleri için birebir `Origin` doğrulaması |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | Hem HTTP-only çerezleri hem de `Authorization: Bearer` belirteçlerini kabul eder |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | Yükseltme el sıkışmalarının kimliğini doğrular ve çağrı başına WS kimlik bilgilerini yeniden doğrular |
| `Netron.setTransportAuthContext(transportName, context)` | `@omnitron-dev/titan/netron` | Güvenilir bir yerel taşımaya (örneğin `0600` Unix soketi) sabit bir ortam `AuthContext` bağlar |
| `@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`, `@RequirePermission`, `@RequireAdmin`, `@RlsProtected`, `RlsGuardError`, `withSystemRLSContext`, `mapAuthToRLSContext`, `mapAuthToRLSAuthContext` | `@omnitron-dev/titan/netron/auth` & `@omnitron-dev/titan/module/rls` | RLS koruma dekoratörleri ve auth-to-RLS bağlam eşleyicileri |

## Servis düzeyinde ACL'ler vs metot düzeyinde `@Auth` {#class-level-vs-method-level}

:::warning{title="`@Auth`, `v0.4.48` sürümünde yalnızca metot düzeyindedir"}
`@Auth(...)` dekoratörünü bir `@Service` sınıf bildirimine **koymayın**: `@Auth`
bir metot dekoratörü olarak tiplenmiştir ve Netron'un yetkilendiricisi yalnızca
metot düzeyindeki `METHOD_AUTH` üst verisini inceler (sınıf düzeyindeki `@Auth`
veya `AuthConfig.inherit` / `override` değerlerini asla okumaz).
:::

Tekil metotları geçersiz kılarken bir servisin her metodunda varsayılan bir politika
uygulamak için `AuthorizationManager` üzerinde bir servis ACL'si kaydedin (servis
varsayılanını değiştirmek için bir metot ACL'sinde `__override: true` kullanarak)
ve `NetronOptions` içinde `authDefaultDeny: true` seçeneğini etkinleştirin —
`new Netron(logger, { authDefaultDeny: true })` veya
`Application.create({ config: { netron: { authDefaultDeny: true } } })`
aracılığıyla (not: `netron.configureAuth(...)` yalnızca
`{ tokenTransport?, allowedOrigins?, httpSecurity? }` kabul eder ve
`authDefaultDeny` kabul etmez). `Netron` dışındaki tek başına ACL denetimleri için
`{ authDefaultDeny: true }` seçeneğini doğrudan
`new AuthorizationManager(logger, { authDefaultDeny: true })` içine geçirin
(süper yönetici atlamasından önce eşleşen bir ACL gerektirir; tek başına
`AuthorizationManager` metot dekoratörlerini incelemez):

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

## Dinlemeden önce HTTP yetkisini kurun {#install-http-authority-before-listening}

HTTP taşımasını başlatmadan önce yerel kimlik doğrulama ve çerez güvenliğini
yapılandırın. Bir `afterStart` kancasından taşımanın özel ara katman (middleware)
ardışık düzenine müdahale etmeyin: soket o noktada zaten istek kabul ediyor olabilir.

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
eş bağlama (peer binding) sırasında kurar. Taşıma başlatıldıktan sonra HTTP güvenliğinin
yapılandırılması reddedilir. İlk oturum açmayı çift gönderimli (double-submit) CSRF'den
muaf tutmak, onu Origin kapısından muaf tutmaz.

`httpSecurity.authenticateEndpoint`, yerleşik `/netron/authenticate` uç noktasını
denetler. Mevcut istemciler için varsayılan değeri `'enabled'` şeklindedir. Kendi
yerel oturum açma servisine sahip uygulamalar bunu `'disabled'` olarak ayarlamalıdır:
bu durumda yerleşik rota, kimlik bilgisi sağlayıcısını yürütmeden veya bir auth
bağlamı döndürmeden 404 döndürür. Etkinleştirildiğinde, hiç çerez gönderilmese bile
yapılandırılan Origin politikasını uygular. RPC CSRF muafiyet listesi bu uç noktayı
Origin doğrulamasından muaf tutmaz.

Node HTTP taşıması, `maxRequestSize` değerinin üzerindeki bildirilen veya akışlı
istek gövdelerini bir servisi çağırmadan önce HTTP 413 ile reddeder. Reddetme
işlemi Node istek geri çağırmasından dışarı sızmamalı veya sunucuyu sonlandırmamalıdır.
İstemci bağlantısının kesilmesi, yanıt bağlantı kapandıktan sonra hazır hale gelse bile
bekleyen bir yanıt akışını da iptal eder.

Kimlik bilgisi doğrulayıcı opak bir oturumu bir veritabanına karşı çözümleyebilir;
JWT zorunlu değildir. `AuthenticationManager`, doğrulanan belirteçleri varsayılan
olarak önbelleğe alır (`60_000` ms TTL, `10_000` girdi), bir sorumluyu (principal)
paylaşan iki belirtecin veya cihazın `contextTokens` içinde bağımsız kalması için
kabul başına (`bindToken`) `AuthContext`'in sığ kopyasını (shallow-clone) alır,
`validateToken(token)` fonksiyonunu ham belirteç dizesiyle çağırır ve bir önbellek
geçersiz kılma işlemi devam eden bir denetimle yarış durumuna girerse
`AuthenticationUnavailableError` (HTTP `503`) döndürür. Bir oturumu kaynağında
iptal ettikten sonra, **her** hizmet veren örnekteki yerel önbelleği geçersiz kılın
(`netron.revokeToken` / `netron.revokeUserSessions`, geçersiz kılmadan önce kaynak
değişikliğini işleyerek) — ya da iptalin çapraz örnek geçersiz kılması olmadan bir
sonraki HTTP veya canlı WebSocket çağrısında hemen etkili olması gerekiyorsa kimlik
doğrulama belirteci önbelleğini devre dışı bırakın. Hassas durum geçişleri, kimlik
bilgisini değiştiren aynı işlem (transaction) içinde oturum sahipliğini yeniden
denetlemelidir.

`issueTokens` ve `clearTokens`, belirteçleri yerel istek kapsamı üzerinden çerez
olarak yayımlar. Bir istemciden asla belirteç verme üst verisi veya `authContext`
kabul etmeyin. HTTP taşıması yetkiyi doğrulanmış kimlik bilgisinden yeniden oluşturur.
`withAuthRLSContext` kullanan bir servis, geçerli sunucu kapsamını
`getCurrentRLSAuthContext()` aracılığıyla okuyabilir; anonim çağrılar kapsayan bir
aktörü devralmak yerine kendi boş kapsamlarını almalıdır.

## Doğrulama başarısızlığına karşılık servis başarısızlığı {#verification-failure-versus-service-failure}

Reddedilen bir kimlik bilgisi ile kullanılamayan bir kimlik bilgisi doğrulayıcısının
farklı anlamları vardır. Doğrulayıcının başarıyla denetlediği ve reddettiği bir
belirteç için olağan geçersiz kimlik bilgisi sonucunu döndürün. Veritabanı, kimlik
sağlayıcısı veya eşdeğeri bir doğrulama altyapısı arızası için
`AuthenticationUnavailableError` fırlatın. Yerel kimlik doğrulama zaman aşımı da aynı
kullanılamıyor sonucunu kullanır.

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
HTTP 503 döndürür; anonim bir işleyici yürütmez veya çerezleri temizlemez. Bu ayrım
tekli isteklerde ve hem sıralı hem de paralel toplu işlemlerde korunur. Bu, bir
düzenleyicinin bir kesinti sırasında önbelleğe alınmış bir tarayıcı kimliğinden yetki
vermeden taslağını koruyabilmesini sağlar. Herkese açık yanıt, altta yatan
veritabanı/sağlayıcı hatasını içermez.

## Hata semantiği {#failure-semantics}

Netron denetim yolu, (`AuthError`/`PermissionError` alt sınıflarını değil)
bir hata **kodu** taşıyan düz bir `TitanError` fırlatır:

| Hata                                          | Fırlatılan   | Kod / Durum          |
| --------------------------------------------- | ------------ | -------------------- |
| Kimlik bilgisi yok                            | `TitanError` | `UNAUTHORIZED` / 401 |
| Geçersiz token                                | `TitanError` | `UNAUTHORIZED` / 401 |
| Kimliği doğrulanmış ancak ilke reddedilmiş    | `TitanError` | `FORBIDDEN` / 403    |

Ayrımı sınıfa göre değil **koda** göre yapın — örneğin
`err.code === ErrorCode.UNAUTHORIZED` ve `ErrorCode.FORBIDDEN` ayrımı
(veya 401/403 HTTP durum kodu). `AuthError` / `PermissionError` sınıfları
hatalar modülünde gerçekten mevcuttur (her ikisi de `TitanError`'ı genişleten
`HttpError` sınıfını genişletir), ancak kimlik doğrulama katmanı bunları
örneklemez; bu nedenle `instanceof AuthError`, fırlatılan bir kimlik
doğrulama hatasıyla eşleşmeyecektir.

## Anti-pattern'ler {#anti-patterns}

- **Metot gövdelerinde kimlik doğrulama kontrolleri.** İlke çerçevesini
  amacından saptırır. `@Auth(...)` kullanın. Satır içi kontroller ilkeyi
  tekrarlar ve kod tabanının geri kalanından sapmasına yol açar.
- **Tek süper kapsam (`'admin'`).** Düz bir kapsam modeli büyüdükçe çöker.
  En az ayrıcalık ilkesini uygulayabilmek için hiyerarşik kapsamları
  (`orders:*`, `orders:read`, `orders:write`) tercih edin.
- **Tek kontrol olarak kimlik doğrulama.** Kimlik doğrulama *kimin* çağrı
  yapabileceğini belirtir. *Girdinin geçerli olup olmadığını* veya
  *kaynağın doğru durumda olup olmadığını* söylemez. `@Validate` ve alan
  (domain) kontrolleriyle birlikte kullanın.
