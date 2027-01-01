---
sidebar_position: 4
id: "tr/titan/netron/authentication"
slug: "/tr/docs/titan/netron/authentication"
title: "Kimlik Doğrulama"
description: "AuthenticationManager, AuthorizationManager, BuiltInPolicies ve AuthConfig referansı."
locale: "tr"
canonicalId: "titan/netron/authentication"
canonicalSha256: "f4d49c82155319ec"
---

# Kimlik Doğrulama {#authentication}

:::info
Bu sayfa `AuthConfig`, PolicyEngine ve `BuiltInPolicies` kütüphanesi için Netron katmanı referansıdır. Uçtan uca yetkilendirme yüzeyi (izin dilbilgisi, kullanıcı bazlı geçersiz kılmalar, RLS köprüsü, denetim) için [Kimlik Doğrulama ve Yetkilendirme](../../auth/index.md) sayfasından başlayın. Aşağıdaki `@Auth({policies})` biçimine derlenen üst düzey cephe (façade) dekoratörleri için bkz. [İzinler → Kapsamlar](../../auth/permissions.md#scopes).
:::

Netron, **kimlik doğrulamayı** (çağrıyı yapan kim?) **yetkilendirmeden** (çağrıyı yapanın bunu yapmasına izin var mı?) ayırır. İki yönetici, tek bir paylaşılan ilke motoru ve birleştirilebilir ilkeler sunar.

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

| Yönetici                 | Görevi                                                         |
| ------------------------ | -------------------------------------------------------------- |
| `AuthenticationManager`  | Kimlik bilgilerini doğrular, bir kimlik doğrulama bağlamı üretir |
| `AuthorizationManager`   | İlkeleri kimlik doğrulama bağlamına göre değerlendirir         |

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

Uygulama başlangıcında kimlik doğrulama ve yetkilendirme yöneticilerini `netron.configureAuth` metoduna iletin. [Oturum eğitimi](../../tutorial/03-auth.md#wire-the-module), paylaşılan oturum ön ayarını PostgreSQL'e bağlar ve HTTP dinleyicisi başlamadan önce her iki yöneticiyi de ekler.

## Taşıma katmanları genelinde tek çağrı kararı {#one-invocation-decision-across-transports}

HTTP ve kalıcı Netron taşıma katmanları aynı yetkilendirme kararını kullanır: önce kayıtlı servis ACL'leri, ardından bildirilen metot gereksinimleri ve son olarak isteğe bağlı `authDefaultDeny`. Eksik bir kimlik doğrulama veya yetkilendirme yöneticisi, açıkça korunmuş bir metodu asla devre dışı bırakmaz. Gerekli kimlik ve ilke sağlayıcılarını yapılandırın; yeterli yetkiye sahip olmayan istekler metot yürütülmeden önce reddedilir.

`authDefaultDeny: true` ile yayımlanan bir metodun bir ACL'ye veya açık bir yetkilendirme bildirimine ihtiyacı vardır. Yalın bir `@Public()` dekoratörü yalnızca erişime açma anlamına gelir, izin değildir. Kasıtlı anonim erişimi açıkça bildirin. Kullanılamayan bir servis örneği veya eksik yetkilendirme üst verisi, kontrolleri atlamak yerine servisin kullanılamadığına dair bir hata üretir. Başarısız kontrollerin normal tanılama yoluna sahip olması için HTTP ardışık düzeni yapılandırma sırasında eş günlükleyiciyi (peer logger) gerektirir.

Servis seçimi yetkilendirmeden önce gerçekleşir. Toplu HTTP çağrıları da dahil olmak üzere ACL ve ilke değerlendirmesinde yayımlanan servisin tam kimliği kullanılır. Bir sürümün seçilmesi asla başka bir sürümün izinlerini değerlendirmez.

## Bir ağ geçidi üzerinden yönlendirme {#forwarding-through-a-gateway}

Uzak bir `Interface`'i başka bir Netron uç noktasında yayımlamak bir yetki devri sınırı oluşturur. İletilen servis veya metot için o ağ geçidinde bir `AuthorizationManager` ACL'si kaydedin. Netron, yönlendirmeden önce gelen gerçek çağırıcıyı bu ACL'ye göre kontrol eder; ağ geçidinin yukarı akış (upstream) kimlik bilgileri istemcilerine erişim izni vermez. Eksik ACL'ler anonim istekler ve HTTP kimlik doğrulama muafiyetleri dahil olmak üzere isteği reddeder. ACL iptali, mevcut bağlantılardaki sonraki çağrılara ve özellik işlemlerine uygulanır.

Yukarı akış servisi kendi korumalarını uygulamaya devam eder. Tanımlar yürütülebilir yetkilendirme ilkeleri değil taşıma kısıtlamaları taşır; bu nedenle ağ geçidi kendi yetki devri ilkesini bildirmelidir. Bir arayüz üzerinden yapılan güvenilir yerel çağrılar süreç içi sözleşmelerini korur. Dar kapsamlı metot yetkilerini ve açık servis sürümlerini tercih edin.

## Kimlik doğrulama bağlamı {#auth-context}

Kimliği doğrulanmış her çağrı şu alanları içeren bir kimlik doğrulama bağlamı taşır:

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

`AuthConfig` ilkeleri bu alanlara göre eşleştirme yapar. (`userId`, `roles` ve `permissions` zorunludur; `scopes`, `claims`, `token` ve `metadata` isteğe bağlıdır.)

## `@Auth(config)` — bir metodu yapılandırma {#authconfig--configuring-a-method}

`AuthConfig` (`@omnitron-dev/titan/decorators` paketinden):

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // declared on type; not evaluated at runtime in v0.4.46
  override?:     boolean;      // declared on type; not evaluated at runtime in v0.4.46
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

## `BuiltInPolicies` — yeniden kullanılabilir ilke tanımları {#builtinpolicies--reusable-policy-definitions}

`BuiltInPolicies` ad alanı, ilke motoruna kaydedebileceğiniz ilke tanımları üretir:

```typescript
import { BuiltInPolicies } from '@omnitron-dev/titan/netron/auth';

const policies = [
  BuiltInPolicies.requireRole('admin'),
  BuiltInPolicies.requireAnyRole(['admin', 'support']),
  BuiltInPolicies.requireAllRoles(['user', 'verified']),
  BuiltInPolicies.requirePermission('users:read'),
  // 21 built-in helpers in v0.4.46: requireAuth, requireAnyPermission,
  // requirePermissionPattern, requireScope, requireAnyScope,
  // requireResourceOwner, requireTenantIsolation, requireAttribute,
  // requireEnvironment, requireFeatureFlag, requireIP, requireIPRange,
  // blockIP, requireTimeWindow, requireBusinessHours, rateLimit, …
];

// Register them with the engine:
policyEngine.registerPolicies(policies);   // array form; single: registerPolicy(p)
```

`AuthConfig` içinde ada göre başvurun:

```typescript
@Auth({ policies: ['role:admin'] })
async deleteAll() { /* … */ }
```

İlke adı yardımcı fonksiyonda gösterilen kuralı izler (`role:admin`, `role:any:admin,support` vb.) — kayıt, adı yardımcı fonksiyonun mantığına göre belirler.

## Özel ilkeler {#custom-policies}

Bir ilke, bir `PolicyDefinition` nesnesidir:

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

`evaluate` metoduna iletilen bağlam bir `ExecutionContext` nesnesidir (`{ auth?, service?, method?: { name, args }, resource?, environment?, request? }`). Bağlamda `context.args` alanının **bulunmadığına** (`context.method?.args` kullanın) ve DI kancasının **olmadığına** dikkat edin — ilkenizin ihtiyaç duyduğu bağımlılıkları closure ile yakalayın. Herhangi bir `@Public()` servis metodunun içinde, mevcut çağrının doğrulanmış kimlik doğrulama ve istek üst verilerini `@omnitron-dev/titan/netron` içindeki `getCurrentInvocationContext()` aracılığıyla okuyun.

## Denetim günlükleme, oturumlar, kaynak kontrolleri ve WebSocket kimlik doğrulaması {#audit-sessions-origin-and-ws-auth}

İlke motorunun ötesinde, `@omnitron-dev/titan/netron/auth` ve `@omnitron-dev/titan/netron/transport/websocket` tamamlayıcı güvenlik yapı taşlarını dışa aktarır:

| Dışa Aktarım | Giriş noktası | Görev |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | Dosya veya bellek içi havuzlarla yapılandırılmış kimlik doğrulama/RPC denetim günlüklemesi |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | Sunucu tarafı oturum takibi ve iptal kontrolleri |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Çerezle kimliği doğrulanan tarayıcı istekleri için birebir `Origin` doğrulaması |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | Yalnızca HTTP çerezlerini veya `Authorization: Bearer` belirteçlerini kabul eder |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | Yükseltme (upgrade) el sıkışmalarının kimliğini doğrular ve çağrı başına WS kimlik bilgilerini yeniden doğrular |
| `Netron.setTransportAuthContext(transportName, context)` | `@omnitron-dev/titan/netron` | Güvenilir bir yerel taşıma katmanına (örneğin `0600` Unix soketi) sabit bir ortam `AuthContext`'i bağlar |
| `@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`, `@RequirePermission`, `@RequireAdmin`, `@RlsProtected`, `RlsGuardError`, `withSystemRLSContext`, `mapAuthToRLSContext`, `mapAuthToRLSAuthContext` | `@omnitron-dev/titan/netron/auth` & `@omnitron-dev/titan/module/rls` | RLS koruma dekoratörleri ve kimlik doğrulamadan RLS bağlamına eşleyiciler |

## Servis düzeyinde ACL'ler ve metot düzeyinde `@Auth` {#class-level-vs-method-level}

:::warning{title="`@Auth` `v0.4.46` sürümünde yalnızca metot düzeyindedir"}
`@Service` sınıf bildirimine `@Auth(...)` **koymayın**: `@Auth` bir metot dekoratörü olarak tiplenmiştir ve Netron'un yetkilendiricisi yalnızca metot düzeyindeki `METHOD_AUTH` üst verisini inceler (sınıf düzeyindeki `@Auth` veya `AuthConfig.inherit` / `override` alanlarını asla okumaz).
:::

Bir servisin her metodunda varsayılan bir ilke uygularken tekil metotları geçersiz kılmak için `AuthorizationManager` üzerine bir servis ACL'si kaydedin (servis varsayılanını değiştirmek amacıyla bir metot ACL'sinde `__override: true` kullanarak) ve `NetronOptions` içinde `authDefaultDeny: true` seçeneğini etkinleştirin — `new Netron(logger, { authDefaultDeny: true })` veya `Application.create({ config: { netron: { authDefaultDeny: true } } })` yoluyla (not: `netron.configureAuth(...)` yalnızca `{ tokenTransport?, allowedOrigins?, httpSecurity? }` kabul eder ve `authDefaultDeny` almaz). `Netron` dışındaki tek başına ACL kontrolleri için `{ authDefaultDeny: true }` seçeneğini doğrudan `new AuthorizationManager(logger, { authDefaultDeny: true })` yapıcısına iletin (süper yönetici atlamasından önce eşleşen bir ACL gerektirir; tek başına `AuthorizationManager` metot dekoratörlerini incelemez):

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

## Dinlemeden önce HTTP yetki mekanizmasını kurun {#install-http-authority-before-listening}

HTTP taşıma katmanını başlatmadan önce yerel kimlik doğrulamayı ve çerez güvenliğini yapılandırın. Bir `afterStart` kancasından taşıma katmanının özel ara yazılım ardışık düzenine müdahale etmeyin: soket o noktada zaten istek kabul ediyor olabilir.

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

HTTP sunucusu bu kapıları hem tekil hem de toplu çağrılar için `listen` öncesinde, eş bağlama (peer binding) sırasında kurar. Taşıma katmanı başlatıldıktan sonra HTTP güvenliğini yapılandırmak reddedilir. İlk oturum açma işlemini double-submit CSRF kontrolünden muaf tutmak, onu Origin kapısından muaf tutmaz.

`httpSecurity.authenticateEndpoint`, yerleşik `/netron/authenticate` uç noktasını denetler. Mevcut istemciler için varsayılan değeri `'enabled'` şeklindedir. Kendi yerel oturum açma servisine sahip uygulamalar bunu `'disabled'` olarak ayarlamalıdır: bu durumda yerleşik rota, kimlik bilgisi sağlayıcısını yürütmeden veya bir kimlik doğrulama bağlamı döndürmeden 404 döndürür. Etkinleştirildiğinde, çerez gönderilmediğinde bile yapılandırılmış Origin ilkesini uygular. RPC CSRF muafiyet listesi bu uç noktayı Origin doğrulamasından muaf tutmaz.

Node HTTP taşıma katmanı, `maxRequestSize` sınırının üzerindeki bildirilen veya akış halinde gelen istek gövdelerini bir servisi çağırmadan önce HTTP 413 ile reddeder. Reddetme işlemi Node istek geri çağrısından dışarı taşmamalı veya sunucuyu sonlandırmamalıdır. İstemci bağlantısının kesilmesi de, bağlantı kapandıktan sonra yanıt hazır hale geldiğinde dahi bekleyen bir yanıt akışını iptal eder.

Kimlik bilgisi doğrulayıcısı, opak bir oturumu bir veritabanına karşı çözümleyebilir; JWT gerekli değildir. `AuthenticationManager`, doğrulanmış belirteçleri varsayılan olarak önbelleğe alır (`60_000` ms TTL, `10_000` giriş), aynı asıl kimliği (principal) paylaşan iki belirtecin veya cihazın `contextTokens` içinde bağımsız kalması için kabul başına (`bindToken`) `AuthContext`'i sığ olarak klonlar (shallow-clone), metot kapsamlı servis belirteçleri için sunucu tarafından çözümlenen `{ transport, serviceName, methodName }` bilgisini `validateToken(token, target)` metoduna iletir ve bir önbellek geçersiz kılma işlemi devam eden bir kontrolle yarışırsa `AuthenticationUnavailableError` (HTTP `503`) döndürür. Bir oturumu kaynağında iptal ettikten sonra, hizmet veren **her** örnekteki yerel önbelleği geçersiz kılın (`netron.revokeToken` / `netron.revokeUserSessions`, geçersiz kılmadan önce kaynak değişikliğini kalıcı hale getirerek) — ya da iptalin örnekler arası geçersiz kılma olmadan hemen bir sonraki HTTP veya canlı WebSocket çağrısında geçerli olması gerekiyorsa kimlik doğrulama belirteci önbelleğini devre dışı bırakın. Hassas durum geçişleri, kimlik bilgisini değiştiren aynı işlem (transaction) içinde oturum sahipliğini yeniden kontrol etmelidir.

`issueTokens` ve `clearTokens`, çerezleri yerel istek kapsamı üzerinden yayımlar. İstemciden asla belirteç düzenleme üst verisi veya `authContext` kabul etmeyin. HTTP taşıma katmanı, yetkiyi doğrulanan kimlik bilgisinden yeniden oluşturur. `withAuthRLSContext` kullanan bir servis, mevcut sunucu kapsamını `getCurrentRLSAuthContext()` üzerinden okuyabilir; anonim çağrılar, kapsayan bir aktörü miras almak yerine kendi boş kapsamlarını almalıdır.

## Doğrulama hatasına karşı servis hatası {#verification-failure-versus-service-failure}

Reddedilen bir kimlik bilgisi ile kullanılamayan bir kimlik bilgisi doğrulayıcısı farklı anlamlara gelir. Doğrulayıcının başarıyla kontrol edip reddettiği bir belirteç için olağan geçersiz kimlik bilgisi sonucunu döndürün. Veritabanı, kimlik sağlayıcısı veya eşdeğer bir doğrulama altyapısı hatası için `AuthenticationUnavailableError` fırlatın. Yerel kimlik doğrulama zaman aşımı da aynı kullanılamıyor sonucunu kullanır.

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

Kullanılamayan bir doğrulayıcı, kararlı `authentication_unavailable` hata koduyla HTTP 503 döndürür; anonim bir işleyici yürütmez veya çerezleri temizlemez. Bu ayrım tekil isteklerde ve hem sıralı hem de paralel toplu işlemlerde korunur. Bu sayede bir düzenleyici, önbelleğe alınmış bir tarayıcı kimliğinden yetki vermeksizin bir kesinti sırasında taslağını koruyabilir. Herkese açık yanıt, altta yatan veritabanı/sağlayıcı hatasını dışarıda bırakır.

## Hata semantiği {#failure-semantics}

Netron denetim yolu, bir hata **kodu** taşıyan yalın bir `TitanError`
fırlatır (`AuthError`/`PermissionError` alt sınıflarını değil):

| Hata                                      | Fırlatılan                                   | Kod / Durum                  |
| ----------------------------------------- | -------------------------------------------- | ---------------------------- |
| Kimlik bilgisi yok                        | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Geçersiz token                            | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Kimlik doğrulandı ancak politika reddetti | `TitanError`                                 | `FORBIDDEN` / 403            |

Ayrımı sınıfa göre değil, **koda** göre yapın — örn.
`err.code === ErrorCode.UNAUTHORIZED` ile `ErrorCode.FORBIDDEN` arasında
(veya 401/403 HTTP durumu). `AuthError` / `PermissionError` sınıfları
errors modülünde gerçekten mevcuttur (her ikisi de `TitanError`'dan
türeyen `HttpError`'ı genişletir), ancak kimlik doğrulama katmanı bunları
örneklememektedir; bu nedenle `instanceof AuthError`, fırlatılan bir
kimlik doğrulama hatasıyla eşleşmez.

## Anti-pattern'ler {#anti-patterns}

- **Metot gövdelerinde kimlik doğrulama kontrolleri.** Politika çatısının
  amacını boşa çıkarır. `@Auth(...)` kullanın. Satır içi kontroller
  politikayı kopyalar ve kod tabanının geri kalanından sapar.
- **Tek bir süper kapsam (`'admin'`).** Düz bir kapsam modeli büyüme
  altında çöker. En az ayrıcalık ilkesiyle yetki verebilmek için
  hiyerarşik kapsamları (`orders:*`, `orders:read`, `orders:write`)
  tercih edin.
- **Tek kontrol olarak kimlik doğrulama.** Kimlik doğrulama *kimin*
  çağrı yapabileceğini söyler. *Girdinin geçerli olup olmadığını* veya
  *kaynağın doğru durumda olup olmadığını* söylemez. `@Validate` ve
  alan (domain) kontrolleriyle birleştirin.
