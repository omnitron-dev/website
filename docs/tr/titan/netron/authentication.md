---
sidebar_position: 4
id: "tr/titan/netron/authentication"
slug: "/tr/docs/titan/netron/authentication"
title: "Kimlik Doğrulama"
description: "AuthenticationManager, AuthorizationManager, BuiltInPolicies ve AuthConfig referansı."
locale: "tr"
canonicalId: "titan/netron/authentication"
canonicalSha256: "3b6208d830934c84"
---

# Kimlik Doğrulama {#authentication}

:::info
Bu sayfa `AuthConfig`, PolicyEngine ve `BuiltInPolicies` kütüphanesi için
Netron katmanı referansıdır. Uçtan uca yetkilendirme yüzeyi (izin dilbilgisi,
kullanıcı bazlı geçersiz kılmalar, RLS köprüsü, denetim) için
[Kimlik Doğrulama ve Yetkilendirme](../../auth/index.md) sayfasından başlayın.
Aşağıdaki `@Auth({policies})` biçimine derlenen daha üst düzey cephe (façade)
dekoratörleri için [İzinler →
Kapsamlar](../../auth/permissions.md#scopes) bölümüne bakın.
:::

Netron, **kimlik doğrulamayı** (çağıran kim?) **yetkilendirmeden**
(bu çağıran bunu yapmaya yetkili mi?) ayırır. İki yönetici, tek bir ortak
politika motoru, birleştirilebilir politikalar.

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
| `AuthenticationManager`  | Kimlik bilgilerini doğrular, bir kimlik doğrulama bağlamı üretir |
| `AuthorizationManager`   | Politikaları kimlik doğrulama bağlamına göre değerlendirir  |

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

Uygulama başlangıcında, kimlik doğrulama ve yetkilendirme yöneticilerini `netron.configureAuth` metoduna iletin. [Oturum öğreticisi](../../tutorial/03-auth.md#wire-the-module), paylaşılan oturum ön ayarını PostgreSQL'e bağlar ve HTTP dinleyicisi başlamadan önce her iki yöneticiyi de ekler.

## Aktarım katmanları genelinde tek bir çağrı kararı {#one-invocation-decision-across-transports}

HTTP ve kalıcı Netron aktarım katmanları aynı yetkilendirme kararını kullanır:
önce kayıtlı servis ACL'leri, ardından bildirilen metot gereksinimleri, sonra
isteğe bağlı `authDefaultDeny`. Eksik bir kimlik doğrulama veya yetkilendirme
yöneticisi, açıkça korunan bir metodu asla devre dışı bırakmaz. Gerekli kimlik
ve politika sağlayıcılarını yapılandırın; yeterli yetkiye sahip olmayan istekler
metot çalıştırılmadan önce reddedilir.

`authDefaultDeny: true` ile, yayımlanan bir metodun bir ACL'ye veya açık bir
yetkilendirme bildirimine ihtiyacı vardır. Yalın bir `@Public()` yalnızca
dışa açmadır, izin değildir. Kasıtlı anonim erişimi açıkça bildirin. Kullanılamayan
bir servis örneği veya eksik yetkilendirme üst verisi, denetimleri atlamak yerine
servis kullanılamıyor hatası üretir. Başarısız denetimlerin normal tanılama yoluna
sahip olabilmesi için HTTP ardışık düzeni yapılandırma sırasında eş günlükçüyü
(peer logger) gerektirir.

Servis seçimi yetkilendirmeden önce gerçekleşir. Toplu HTTP çağrıları da dahil
olmak üzere ACL ve politika değerlendirmesinde tam yayımlanan servis kimliği
kullanılır. Bir sürümü seçmek asla başka bir sürümün izinlerini değerlendirmez.

## Ağ geçidi üzerinden yönlendirme {#forwarding-through-a-gateway}

Başka bir Netron uç noktasında uzak bir `Interface` yayımlamak bir yetki
devri sınırı oluşturur. Söz konusu ağ geçidinde yönlendirilen servis veya
metot için bir `AuthorizationManager` ACL'si kaydedin. Netron, yönlendirmeden
önce gelen gerçek çağıranı bu ACL'ye göre denetler; ağ geçidinin yukarı akış
(upstream) kimlik bilgileri kendi istemcilerine erişim hakkı vermez. Eksik
ACL'ler, anonim istekler ve HTTP kimlik doğrulama muafiyetleri dahil olmak
üzere isteği reddeder. ACL iptali, mevcut bağlantılardaki sonraki çağrılara
ve özellik işlemlerine uygulanır.

Yukarı akış servisi kendi korumalarını uygulamaya devam eder. Tanımlar
çalıştırılabilir yetkilendirme politikalarını değil aktarım kısıtlamalarını
taşır; bu nedenle ağ geçidi kendi yetki devri politikasını bildirmelidir.
Bir arayüz üzerinden yapılan güvenilir yerel çağrılar süreç içi sözleşmelerini
korur. Dar metot izinlerini ve açık servis sürümlerini tercih edin.

## Kimlik doğrulama bağlamı {#auth-context}

Kimliği doğrulanmış her çağrı aşağıdakileri içeren bir kimlik doğrulama bağlamı taşır:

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
ve `permissions` zorunludur; `scopes`, `claims`, `token` ve `metadata` ise
isteğe bağlıdır.)

## `@Auth(config)` — bir metodu yapılandırma {#authconfig--configuring-a-method}

`AuthConfig` (`@omnitron-dev/titan/decorators` paketinden):

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // declared on type; not evaluated at runtime in v0.4.43
  override?:     boolean;      // declared on type; not evaluated at runtime in v0.4.43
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

Proje başına tek bir stil seçin.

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
  // 21 built-in helpers in v0.4.43: requireAuth, requireAnyPermission,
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

Politika adı yardımcı işlevde gösterilen kuralı izler
(`role:admin`, `role:any:admin,support` vb.) — kayıt işlemi,
adı yardımcı işlevin mantığına göre belirler.

## Özel politikalar {#custom-policies}

Bir politika bir `PolicyDefinition` tanımıdır:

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

`evaluate` işlevine geçirilen bağlam bir `ExecutionContext` nesnesidir
(`{ auth?, service?, method?: { name, args }, resource?, environment?, request? }`).
Bağlamda `context.args` bulunmadığına (`context.method?.args` kullanın) ve
bağlam üzerinde DI kancası **olmadığına** dikkat edin — politikanızın ihtiyaç
duyduğu bağımlılıkları closure ile yakalayın. Herhangi bir `@Public()` servis
metodunun içinde, geçerli çağrının doğrulanmış kimlik doğrulama ve istek üst
verilerini `@omnitron-dev/titan/netron` paketinden `getCurrentInvocationContext()`
ile okuyabilirsiniz.

## Denetim günlüklemesi, oturumlar, kaynak denetimleri ve WebSocket kimlik doğrulaması {#audit-sessions-origin-and-ws-auth}

Politika motorunun ötesinde, `@omnitron-dev/titan/netron/auth` ve
`@omnitron-dev/titan/netron/transport/websocket` paketleri yardımcı güvenlik
yapı taşlarını dışa aktarır:

| Dışa Aktarım | Giriş noktası | Görev |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | Dosya veya bellek içi havuzlarla yapılandırılmış auth/RPC denetim günlüklemesi |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | Sunucu tarafı oturum takibi ve iptal denetimleri |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Çerez ile kimliği doğrulanan tarayıcı istekleri için tam `Origin` doğrulaması |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | Yalnızca HTTP çerezlerini veya `Authorization: Bearer` belirteçlerini kabul eder |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | Yükseltme el sıkışmalarını doğrular ve çağrı bazında WS kimlik bilgilerini yeniden doğrular |
| `Netron.setTransportAuthContext(transportName, context)` | `@omnitron-dev/titan/netron` | Güvenilir bir yerel aktarıma (örneğin bir `0600` Unix soketine) sabit bir ortam `AuthContext` bağlar |
| `@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`, `@RequirePermission`, `@RequireAdmin`, `@RlsProtected`, `RlsGuardError`, `withSystemRLSContext`, `mapAuthToRLSContext`, `mapAuthToRLSAuthContext` | `@omnitron-dev/titan/netron/auth` & `@omnitron-dev/titan/module/rls` | RLS koruma dekoratörleri ve auth-to-RLS bağlam eşleyicileri |

## Servis düzeyinde ACL'ler ile metot düzeyinde `@Auth` karşılaştırması {#class-level-vs-method-level}

:::warning{title="`@Auth`, `v0.4.43` sürümünde yalnızca metot düzeyindedir"}
`@Auth(...)` dekoratörünü bir `@Service` sınıf bildirimine koymayın: `@Auth`
bir metot dekoratörü olarak tiplenmiştir ve Netron'un yetkilendiricisi yalnızca
metot düzeyindeki `METHOD_AUTH` üst verisini inceler (sınıf düzeyindeki `@Auth`
dekoratörünü veya `AuthConfig.inherit` / `override` ayarını asla okumaz).
:::

Bir servisin her metodunda varsayılan bir politikayı zorunlu kılarken tekil
metotları geçersiz kılmak için `AuthorizationManager` üzerinde bir servis ACL'si
kaydedin (servis varsayılanını değiştirmek için metot ACL'sinde `__override: true`
kullanarak) ve `netron.configureAuth(...)` üzerinde `authDefaultDeny: true`
seçeneğini etkinleştirin:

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

## Dinlemeye başlamadan önce HTTP yetkisini kurma {#install-http-authority-before-listening}

HTTP aktarımını başlatmadan önce yerel kimlik doğrulamayı ve çerez güvenliğini
yapılandırın. Bir `afterStart` kancasından aktarımın özel ara yazılım ardışık
düzenine müdahale etmeyin: bu noktada soket zaten istek kabul ediyor olabilir.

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

HTTP sunucusu bu kapıları hem tekli hem de toplu çağrılar için `listen`
öncesinde eş bağlama (peer binding) sırasında kurar. HTTP güvenliğinin
aktarım başlatıldıktan sonra yapılandırılması reddedilir. İlk oturum açmayı
çift gönderimli (double-submit) CSRF'den muaf tutmak, onu Origin kapısından
muaf tutmaz.

`httpSecurity.authenticateEndpoint`, yerleşik `/netron/authenticate` uç
noktasını kontrol eder. Mevcut istemciler için varsayılan değeri `'enabled'`
olacak şekilde ayarlıdır. Kendi yerel oturum açma servisine sahip uygulamalar
bunu `'disabled'` olarak ayarlamalıdır: bu durumda yerleşik rota, kimlik
bilgisi sağlayıcısını çalıştırmadan veya bir kimlik doğrulama bağlamı
döndürmeden 404 döndürür. Etkinleştirildiğinde, çerez gönderilmese bile
yapılandırılan Origin politikasını zorunlu kılar. RPC CSRF muafiyet listesi,
bu uç noktayı Origin doğrulamasından muaf tutmaz.

Node HTTP aktarımı, `maxRequestSize` sınırının üzerindeki bildirilen veya
akışla gelen istek gövdelerini bir servisi çağırmadan önce HTTP 413 ile
reddeder. Reddetme işlemi Node istek geri çağrısından dışarı taşmamalı veya
sunucuyu sonlandırmamalıdır. İstemci bağlantısının kesilmesi, yanıt bağlantı
kapandıktan sonra hazır hale geldiği durumlar dahil olmak üzere bekleyen
bir yanıt akışını da iptal eder.

Kimlik bilgisi doğrulayıcı, opak bir oturumu bir veritabanına karşı
çözümleyebilir; JWT zorunlu değildir. Rol veya oturum iptalinin hemen bir
sonraki isteği etkilemesi gerekiyorsa ve açık bir önbellek geçersiz kılma
protokolü yoksa kimlik doğrulama belirteci önbelleğini devre dışı bırakın.
Hassas durum geçişleri, kimlik bilgisini değiştiren aynı işlem (transaction)
içinde oturum sahipliğini yeniden denetlemelidir.

`issueTokens` ve `clearTokens` çerezleri yerel istek kapsamı üzerinden
yayımlar. Bir istemciden asla belirteç düzenleme üst verisi veya `authContext`
kabul etmeyin. HTTP aktarımı yetkiyi doğrulanan kimlik bilgisinden yeniden
oluşturur. `withAuthRLSContext` kullanan bir servis, geçerli sunucu kapsamını
`getCurrentRLSAuthContext()` aracılığıyla okuyabilir; anonim çağrılar,
kapsayan bir aktörden miras almak yerine kendi boş kapsamlarını almalıdır.

## Doğrulama hatası ile servis hatası arasındaki fark {#verification-failure-versus-service-failure}

Reddedilen bir kimlik bilgisi ile kullanılamayan bir kimlik bilgisi doğrulayıcısının
farklı anlamları vardır. Doğrulayıcının başarıyla denetleyip reddettiği bir
belirteç için olağan geçersiz kimlik bilgisi sonucunu döndürün. Bir veritabanı,
kimlik sağlayıcı veya eşdeğer bir doğrulama altyapısı hatası için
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

Kullanılamayan bir doğrulayıcı, kararlı `authentication_unavailable` hata
koduyla HTTP 503 döndürür; anonim bir işleyici çalıştırmaz veya çerezleri
temizlemez. Bu ayrım tekil isteklerde ve hem sıralı hem de paralel toplu
işlemlerde korunur. Bu sayede bir düzenleyici, bir kesinti sırasında önbelleğe
alınmış bir tarayıcı kimliğinden yetki almadan taslağını koruyabilir. Genel
yanıt, altta yatan veritabanı veya sağlayıcı hatasını dışarıda bırakır.

## Hata semantiği {#failure-semantics}

Netron uygulama yolu, bir hata **kodu** taşıyan yalın bir `TitanError`
fırlatır (`AuthError`/`PermissionError` alt sınıflarını değil):

| Hata                                      | Fırlatılan                                   | Kod / Durum                  |
| ----------------------------------------- | -------------------------------------------- | ---------------------------- |
| Kimlik bilgisi yok                        | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Geçersiz belirteç                         | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Kimlik doğrulandı ancak politika reddedildi | `TitanError`                                 | `FORBIDDEN` / 403            |

Sınıfa göre değil **koda** göre ayrım yapın — örn. `err.code === ErrorCode.UNAUTHORIZED`
ile `ErrorCode.FORBIDDEN` karşılaştırması (veya 401/403 HTTP durumu).
`AuthError` / `PermissionError` sınıfları hatalar modülünde mevcuttur (her ikisi
de `TitanError` sınıfından türeyen `HttpError` sınıfını genişletir), ancak
kimlik doğrulama katmanı bunları örneklemez; dolayısıyla `instanceof AuthError`,
fırlatılan bir kimlik doğrulama hatasıyla eşleşmez.

## Kaçınılması gereken yaklaşımlar {#anti-patterns}

- **Metot gövdelerinde kimlik doğrulama denetimleri.** Politika çerçevesini
  işlevsiz kılar. `@Auth(...)` kullanın. Satır içi denetimler politikayı
  yineler ve kod tabanının geri kalanından sapar.
- **Tek bir süper kapsam (`'admin'`).** Düz bir kapsam modeli büyüme altında
  çöker. En az ayrıcalık ilkesini uygulayabilmek için hiyerarşik kapsamları
  (`orders:*`, `orders:read`, `orders:write`) tercih edin.
- **Tek denetim olarak kimlik doğrulama.** Kimlik doğrulama *kimin*
  çağırabileceğini söyler. *Girdinin geçerli olup olmadığını* veya *kaynağın
  doğru durumda olup olmadığını* söylemez. `@Validate` ve alan adı (domain)
  denetimleriyle birleştirin.
