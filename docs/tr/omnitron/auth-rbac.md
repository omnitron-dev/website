---
sidebar_position: 14
id: "tr/omnitron/auth-rbac"
slug: "/tr/docs/omnitron/auth-rbac"
title: "Kimlik Doğrulama ve RBAC"
description: "Kimlik doğrulama, oturumlar, JWT, RBAC rolleri ve RLS bağlam aktarımı."
locale: "tr"
canonicalId: "omnitron/auth-rbac"
canonicalSha256: "9c26c97a05c68721"
---

# Kimlik Doğrulama ve RBAC {#auth-rbac}

:::info
Bu sayfa **operatör odaklı** kimlik doğrulama yüzeyini (CLI, web uygulaması, MCP, servisten servise iletişim) kapsar. Çatıdan bağımsız yetkilendirme temel yapı taşları (izin dilbilgisi, kullanıcı bazlı geçersiz kılmalar, ABAC koşulları, RLS köprüsü, denetim kaydı) için [Kimlik Doğrulama ve Yetkilendirme](../auth/index.md) sayfasından başlayın.
:::

Omnitron, kontrol düzleminde insan operatörlerin ve makine kimliklerinin kimliğini doğrular. [Console erişimi](./access.md), web uygulaması ve CLI tarafından paylaşılan uygulanmış hesap yönetimi akışını belgeler. Aşağıdaki son kullanıcı kimliğine ilişkin örnekler uygulama entegrasyon desenleridir; ek Console oturum açma yöntemleri değildir.

## Üç kimlik yüzeyi {#three-identity-surfaces}

| Yüzey | Güven kaynağı | Kimlik doğrulama akışı |
| ----- | ------------- | ---------------------- |
| Yerel CLI | İşletim sistemi düzeyinde dosya izni (Unix soketi `0o600`) | Örtük yönetici (admin) — JWT gerekmez |
| Web uygulaması / uzak CLI | `OmnitronAuth.signIn` tarafından verilen JWT | Token destekli eş (peer); her çağrıda geçerli yetki denetlenir |
| Servisten servise (küme, filo, eşitleme) | Kayıtlı SSH bağlantısı üzerinden ulaşılan düğüme özgü imzalama gizli anahtarı | Kimliği doğrulanmış bir eş üzerinde kısa ömürlü `service_role` JWT |

Ekosisteminizdeki uygulamalar **dördüncü** bir yüzey ekler — uygulamalarınızdan birine karşı kimlik doğrulaması yapan son kullanıcılar. Önerilen desen (üretim referansında kullanılan):

| Yüzeyiniz | Güven kaynağı | Kimlik doğrulama akışı |
| --------- | ------------- | ---------------------- |
| Son kullanıcı HTTP / WS çağrıları | *Kendi* kimlik uygulamanız tarafından verilen JWT | Dağıtım (fan-out) kapsamındaki her uygulama tarafından doğrulanan aynı JWT |

## Üç RBAC rolü {#three-rbac-roles}

| Rol | Devraldıkları | Yapabilecekleri |
| --- | ------------- | --------------- |
| `viewer` | — | Salt okunur: listeleme / inceleme / durum / metrikler / sağlık / günlükler |
| `operator` | `viewer` | Viewer + yaşam döngüsü: başlatma / durdurma / yeniden başlatma / yeniden yükleme / ölçeklendirme |
| `admin` | `operator`, `viewer` | Operator + keyfi çalıştırma, SSH, otomasyon, kapatma / reloadConfig / gizli anahtarlar / setMetricsEnabled |

Çoğaltma alımı (replication ingestion) ve giden kutusu (outbox) onayları yönetici veya servis yetkisi gerektirir. Operatörler tanılama bilgilerini inceleyebilir ancak kalıcılık kanıtı üretemez veya kuyruktaki kayıtları serbest bırakamaz.

Yöntemler; `VIEWER_ROLES`, `OPERATOR_ROLES` ve `ADMIN_ROLES` aracılığıyla açık rol listeleri bildirir. `@omnitron-dev/access/roles` içindeki paylaşılan hiyerarşi, hesap ve terminal sınırlarında canlı sorumlu (principal) denetimlerini de destekler. Bilinmeyen rollere örtük izin verilmez.

Ana düğümdeki (master) insan token doğrulaması, geçerli hesap rolünü PostgreSQL'den okur. Eski bir JWT rol iddiası (claim), düşürülmüş bir rolü koruyamaz. `OmnitronAccess.describe()`, kullanıcı arayüzü kataloğunu çalışan servislerin dekoratörlerinden ve Titan yetkilendirme kurallarından türetir. Bkz. [iptal davranışı](./access.md#change-roles-and-revoke-sessions).

```typescript
// From the daemon RPC service:
@Public({ auth: { roles: VIEWER_ROLES } })   // ['admin','operator','viewer']
async list(): Promise<ProcessInfoDto[]> { /* ... */ }

@Public({ auth: { roles: OPERATOR_ROLES } }) // ['admin','operator']
async startApp(...) { /* ... */ }

@Public({ auth: { roles: ADMIN_ROLES } })    // ['admin']
async shutdown(...) { /* ... */ }

@Public({ auth: { allowAnonymous: true } })  // no token required
async ping() { /* ... */ }
```

→ Yöntem bazında tam rol eşlemesi için bkz. [Daemon / RPC yüzeyi](./daemon.md#rpc-surface--omnitrondaemon-service).

## Dağıtımlı (fan-out) uygulamalarda paylaşılan JWT {#shared-jwt-across-fan-out-apps}

Kullanıcı token'larını tek bir kimlik sahibi verir; her arka uç imzayı doğrular ve geçerli oturum ile izinleri kimlik sahibinden sorgular. İmza geçerliliği tek başına güncel yetkiyi kanıtlamaz. İnsan ve servis kimlik bilgilerini açık yayıncı (issuer) denetimi altında tutun ve imzalama gizli anahtarlarını güven sınırına göre yalıtın.

```mermaid
sequenceDiagram
  participant U as User
  participant App as Application backend
  participant Auth as Session authority
  participant DB as Canonical database
  U->>App: Request with access token
  App->>App: Verify signature, issuer and expiry
  App->>Auth: Authenticated session and subject lookup
  Auth->>DB: One consistent session, account and grants snapshot
  DB-->>Auth: Current authority
  Auth-->>App: Live session and permissions
  App->>App: Enforce role, permission and resource policy
  App-->>U: Response
```

## Paylaşılan kimlik doğrulama fabrika deseni {#shared-auth-factory-pattern}

Hazır sunulan [paylaşılan oturum ön ayarını](../titan/modules/shared-session.md) kullanın ve uygulama sahipliğinde bir `sessionAuthority(sessionId, userId)` adaptörü sağlayın. Kimlik sahibi kendi veritabanını doğrudan okur; diğer arka uçlar korumalı `SessionAuthority` servisini çağırır. İlke tanımlarını tarayıcı uyumlu Access katmanında tutarken, önyükleme (bootstrap) bağlantılarını tek bir çalışma alanı paketinde paylaşın.

Kayıt defteri uyumluluk modu `sessionRedis` ve `sessionLookup` seçeneklerini destekler ancak önbellek girdilerini hiçbir zaman otomatik olarak geri yüklemez. Önbellek geri yükleme ve iptal işlemleri aynı serileştirme protokolünü paylaşmalıdır. Bir Redis önbellek isabeti, veritabanındaki daha yeni bir iptal veya izin düzenlemesinin yayıldığını kanıtlamaz.

## Tekrarlayan ilke motorları olmadan uygulama yetkisi {#application-authority-without-duplicate-policy-engines}

Üç sorumluluğu birbirinden ayrı tutun:

- **Access**; izin anahtarlarını, sistem rolü hiyerarşisini ve oturum ilkelerini değerlendirir.
- **Titan / Titan Auth**; kimlik bilgilerini doğrular, geçerli yetkiyi çözümler, çağrı bağlamını yalıtır ve aktarım/yöntem kabulünü uygular.
- **Uygulama**; kendi hesap, atama ve kaynak kayıtlarının sahibidir. Kanonik adaptörü tutarlı bir veritabanı anlık görüntüsünü okur ve paylaşılan yüklemleri (predicates) kullanır; CLI ve tarayıcı denetimleri bu yetkiyi tüketir.

Yeniden kullanılabilir bir uygulama izin rolü, izinlerini her hesaba kopyalamak yerine bir tanıma referans vermelidir. Sistem rütbesini bu tür tanımlardan ayrı tutun: özel bir rolün yeniden adlandırılması bir servis kimliği veya yönetici katmanı oluşturmamalıdır. Geçerli izinlerin birleşimini alın, ancak geçerli **tüm** oturum ilkelerini zorunlu tutun. Atanmış eksik tanımlar, kısıtlamaları sessizce kaldırmak yerine erişimi reddetmelidir.

Hassas atama değişikliklerini geçerli aktör, hedef ve rol tanımlarıyla serileştirin. Yetki devri üst sınırını doğrulayın ve denetim kaydını aynı [Titan veritabanı işlemi (transaction)](../titan/modules/database.mdx) içinde kesinleştirin. Bir form, düzenlediği sürümü veya atamaları taşımalıdır; böylece eşzamanlı değişiklikler başka bir yöneticinin çalışmasının üzerine yazmak yerine çakışma (conflict) döndürür.

Yenileme token'ı (refresh-token) döndürme, oturum uzatma ve erişim token'ı (access-token) üretimi de tek bir işlem (transaction) içinde yer almalıdır. İmzalama veya yetki deposu hatası, sunulan yenileme kimlik bilgisini korumalıdır. Depolar (repositories), işlem/kayıt noktası (transaction/savepoint) davranışını Kysera'ya devreden Titan işlem bağlamına katılır; işlem içinde bağımsız bir işlem başlatmamalıdırlar. Uyumluluk önbelleklerini kesinleştirme (commit) sonrasında güncelleyin ve bunları yetkilendirme kararlarının dışında tutun.

Bunlar uygulama entegrasyon gereksinimleridir. Paylaşılan oturum ön ayarı, bir uygulamanın rol atama şemasını, yenileme token'ı deposunu veya düzenleyicisini oluşturmaz.

## Yetkilendirme güncellemesini etkinleştirme {#activate-an-authorization-update}

Denetleyiciyi (controller), yerleşik yürütme sahibini (resident execution owner) ve uygulama çalışma zamanlarını ayrı yapıtlar (artifacts) olarak ele alın. Başarılı bir arka uç devri (handoff) denetleyiciyi günceller; yürütme sahibi veya bir uygulama tarafından halihazırda yüklenmiş kodu değiştirmez. Bir güvenlik dağıtımını tamamlanmış ilan etmeden önce her bir yapıtı inceleyin. Yürütme sahibini yeniden başlatmak bir uygulama bakım penceresi gerektirir; `handoffSupported` değerinden kesintisiz bir yürütme sahibi yükseltmesi çıkarımı yapmayın.

Paylaşılan bir oturum yetkisi için önce uyumlu eklemeli (additive) şema değişikliklerini uygulayın, ardından yetki servisini, tüketicilerini ve hesap yönetimi arayüzünü güncelleyin. Yetki uç noktasını açıkça yapılandırın. Eşzamanlı Netron istemcilerine benzersiz yönlendirme kimlikleri verin; paylaşılan bir tanılama etiketi kimlik değildir. Bir yapıtı başlatmadan önce, önyükleme adaptörünün ve uygulamanın aynı Titan çalışma zamanını çözümlediğini doğrulayın.

`omnitron access show --json` çıktısını Console **Access** ile karşılaştırın, ancak kimliklerini göz önünde bulundurun: yalnızca yürütme sahibine açık yerel soket yerel yönetici yetkisi verirken, tarayıcı oturum açmış hesabın rolüne sahiptir. Reddedilen yöntemlere yapılan doğrudan çağrılar dahil olmak üzere, gerçek token aktarımı üzerinden bir `viewer` ve bir `operator` hesabını doğrulayın. Yalnızca bir gezinme öğesini gizlemek izin denetimi değildir. Test hesabının rolünü bağlıyken değiştirin ve oturum iptalini doğrulayın; kontrol sonrasında geçici hesabı ve oturumlarını kaldırın.

Kod geri alma (rollback) sırasında eklenen sütunları koruyun. Yeni izin atamaları veya oturum kısıtlamaları kullanılmaya başlandıktan sonra, bunları yok sayan daha eski bir yapıt şemayı okuyabilse bile güvenli bir geri alma hedefi değildir. Eski sürümü geri yüklemeden önce hem veri uyumluluğunu hem de yetkilendirme anlamını (semantiğini) denetleyin.

## Token önbelleği {#token-cache}

Paylaşılan oturum ön ayarı ve Omnitron daemon'u kimlik doğrulama sonucu önbelleğe almayı devre dışı bırakır. İmza doğrulaması bağımsız olarak önbelleğe alınabilir. Netron, kalıcı token destekli eşleri her çağrıdan önce yeniden doğrular; böylece canlı bir rol değişikliği yeniden bağlanmaya gerek kalmadan yöntem kapısına (method gate) ulaşır. Başka bir uygulama önbelleğe almayı açıkça etkinleştirdiğinde, süre sonu (expiry) da önbelleğe alınmış sonuçları sınırlar.

Yetki deposu hataları 503 olarak kalır; bayat (stale) yetkilendirmeye izin vermez. Devam eden (in-flight) işlemler kabul edildikleri bağlamı korur; kritik değişiklikler ek olarak işlem düzeyinde sahiplik ve yetki denetimleri kullanmalıdır.

## `cnf.fp` ile token bağlama {#token-binding-via-cnffp}

Standart JWT kimlik doğrulamasının tek bir zayıf noktası vardır: çalınan kısa ömürlü bir token, süresi dolana kadar çalışmaya devam eder. **`cnf.fp`, JWT'yi bir yenileme zincirine bağlar** — zincir döndürüldüğünde veya iptal edildiğinde JWT, süresi dolmadan bile anında geçersiz hale gelir.

Nasıl çalışır:

1. Kimlik uygulaması bir yenileme token'ı verir ve kimliğini `rtid` olarak kaydeder.
2. Erişim JWT'sini üretirken JWT iddialarına `cnf.fp = HMAC(secret, rtid)` değerini işler.
3. Her arka uç, imza + oturum doğrulamasından sonra ayrıca şunları yapar:
   a. Kanonik yetki anlık görüntüsünden oturumun **o anda etkin** yenileme token'ı kimliğini sorgular.
   b. `HMAC(secret, currentRtid)` değerini hesaplar.
   c. `cnf.fp` eşleşmezse → 401 ile reddeder.

Sonuç: yenileme zinciri döndürülürse (kullanıcı başka bir yerde oturum açtığında) veya iptal edilirse (kullanıcı parolasını değiştirdiğinde), JWT `exp` süresini beklemeden anında çalışmayı durdurur.

```typescript
createJwtAuthManager({
  // ...
  cnfHmacSecret: process.env.JWT_SECRET,  // typically the same JWT signing key
});
```

HMAC gizli anahtarı geleneksel olarak JWT imzalama anahtarıyla aynıdır — `kid` mekanizması tarafından yönetilen tek bir döndürme yüzeyi.

## Yenileme token'ı döndürme {#refresh-token-rotation}

```mermaid
sequenceDiagram
  participant Client
  participant Auth as identity app

  Client->>Auth: POST /sign-in
  Auth-->>Client: { access: JWT(short), refresh: rtid_1 }
  Note over Client: rtid_1 stored in HttpOnly cookie

  loop access expires
    Client->>Auth: POST /refresh (rtid_1)
    Auth->>Auth: mark rtid_1 used<br/>create rtid_2
    Auth-->>Client: { access: JWT(cnf.fp = HMAC(rtid_2)), refresh: rtid_2 }
    Note over Client: rtid_1 now used<br/>only rtid_2 is presentable
  end

  Note over Client: token stolen and used after refresh
  Note over Auth: stolen JWT carries cnf.fp(rtid_1)<br/>session's<br/>currently-active is rtid_2 → mismatch → 401
```

Yenileme token'ları **tek kullanımlıktır** — `rtid_N` kullanıldığında geçersiz kılınır ve `rtid_N+1` üretilir. Eski bir yenileme token'ının yeniden kullanılması, token hırsızlığının güçlü bir işaretidir.

## Çoklu anahtarlı JWT doğrulama (kesintisiz anahtar döndürme) {#multi-key-jwt-verification-rotation-without-downtime}

```typescript
JwtModule.forRoot({
  algorithm: 'HS256',
  jwtSecret: 'current-key',                  // legacy / fallback
  verificationKeys: {
    'k2025-01': 'older-key-still-valid',
    'k2025-04': 'current-key',
    'k2025-07': 'next-key',
  },
});
```

Token üretirken JWT başlığında `kid: 'k2025-04'` değerini ayarlayın. Doğrulayıcılar `kid` değerine göre eşleşen anahtarı seçer. Döndürme adımları:

1. Yeni bir `kid` altında yeni anahtarı ekleyin.
2. Yeni `kid` ile imzalamaya başlayın (her yerde — eşgüdümlü dağıtım).
3. Eski anahtarla imzalanmış tüm token'ların süresinin dolmasını (`exp`) bekleyin.
4. Eski anahtarı `verificationKeys` içinden kaldırın.

Sıfır kesinti, sıfır zorunlu oturum kapatma.

## RLS bağlam aktarımı {#rls-context-propagation}

Netron kimlik doğrulama yöneticisi çağrı üstverisinde `authContext` alanını doldurur; **çağrı sarmalayıcısı (invocation wrapper)** bunu bir kysera RLS kapsamına eşler, böylece Postgres ilkeleri doğru oturum değişkenlerini görür.

```typescript
// Shared wrapper:
import { mapAuthToRLSContext } from '@omnitron-dev/titan/netron/auth';
import { rlsContext }          from '@omnitron-dev/titan-database/rls';

export function createRlsInvocationWrapper() {
  return async (metadata: Map<string, unknown>, fn: () => Promise<unknown>) => {
    const authCtx = metadata.get('authContext') as AuthContext | undefined;
    if (authCtx) {
      const rlsCtx = mapAuthToRLSContext(authCtx);
      return rlsContext.runAsync(rlsCtx, fn);
    }
    return fn();
  };
}

// Supply this object as the auth option in the application's Netron configuration.
const auth = {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),
};
```

Kimliği doğrulanmış bir çağrı, çağrı süresi boyunca kendi RLS bağlamını kurar. Kysera RLS eklentisiyle yapılandırılmış depolar (repositories) bu bağlamı okur. Bu sarmalayıcı, kimlik doğrulama bağlamı olmayan çağrıları uygulamanın herkese açık yöntem ve veritabanı ilkelerine doğrudan geçirir.

:::note{title="Tek sarmalayıcı, onu uygulayan iki nokta"}
`transport/http/server.ts` bunu istek başına uygular. Her soket aktarımı — WebSocket, TCP, Unix — `remote-peer.ts` üzerinden dağıtım yapar; bu dosya sarmalayıcıyı `CALL` dalında çağrı başına uygular ve aynı yapıda bir üstveri eşlemi oluşturur, böylece HTTP'ye göre yazılmış bir sarmalayıcı değişmeden çalışır.

Yakın zamana kadar yalnızca HTTP yarısı mevcuttu ve WebSocket üzerinden gelen bir çağrı **RLS bağlamı olmadan** çalışıyordu. Bu durum açık kalmak yerine kapalı hata verdi (fail-closed) — kysera `SELECT` sorgularına gerçekleşmesi imkansız bir yüklem verdi ve `UPDATE` / `DELETE` işlemlerinin hiçbir satıra dokunmamasına yol açtı — bu yüzden yalnızca boş görünen bir gerçek zamanlı sayfa olarak ortaya çıktı ve fark edilmesi uzun sürdü: yanlış yanıt bir hata gibi değil, veri yokmuş gibi görünüyordu.
:::

## Son kullanıcı RBAC için rol hiyerarşisi desenleri {#role-hierarchy-patterns-for-end-user-rbac}

Uygulamanızın kendi rol sistemi için (yukarıdaki operatör rollerinden ayrı olarak) bir hiyerarşi tanımlayın ve öncelik sırasını kütüphane işlevlerinin yönetmesine izin verin:

```typescript
// packages/auth-utils/src/role-hierarchy.ts
export const ROLE_PRIORITY = {
  guest:     0,
  user:      10,
  contributor: 20,
  moderator: 50,
  admin:     100,
} as const;

export type RoleName = keyof typeof ROLE_PRIORITY;

export function effectiveLevel(roles: readonly RoleName[]): number {
  return Math.max(0, ...roles.map(r => ROLE_PRIORITY[r] ?? 0));
}

export function canModerateUserWithRole(
  actor: readonly RoleName[],
  target: readonly RoleName[],
): boolean {
  return effectiveLevel(actor) > effectiveLevel(target);
}

export function visibleRolesFor(viewerRoles: readonly RoleName[]): RoleName[] {
  const cap = effectiveLevel(viewerRoles);
  return (Object.keys(ROLE_PRIORITY) as RoleName[]).filter(r => ROLE_PRIORITY[r] <= cap);
}
```

Merkezileştirilmiş hiyerarşi = özellik bazlı gelişigüzel denetimlerin olmaması. Kademeli görünürlük (arama sonuçları, profil görüntülemeleri) ve kademeli denetim/moderasyon (kimin kimi yasaklayabileceği) bu temel yapı taşlarından oluşturulur.

## Anonim ve servisten servise uç noktalar {#anonymous-and-service-to-service-endpoints}

Her metot için üç kimlik doğrulama biçimi vardır:

```typescript
// 1. Public — anyone with socket access
@Public({ auth: { allowAnonymous: true } })
async ping() { /* ... */ }

// 2. Authenticated user — any logged-in user
@Public({ auth: { roles: ['user', 'admin'] } })
async getProfile() { /* ... */ }

// 3. Recipient protocol — authenticated machine only
@Public({ auth: { roles: ['service_role'] } })
async prepareNodeStackStop(data: NodeStackStopRequest) { /* ... */ }
```

Master'dan node'a giden yol `cluster/mesh-link.ts` ve `cluster/slave-connector.ts` içinde uygulanmıştır. Bu yol, ilgili node'un imzalama gizli anahtarını (signing secret) almak için node'un kayıtlı SSH bağlantısını kullanır, `omnitron` yayıncısı (issuer) ve `service_role` rolü ile bir HS256 JWT üretir (varsayılan geçerlilik süresi beş dakikadır) ve ardından kalıcı eş (persistent peer) bağlantısını doğrular. Her RPC'nin bu kimliğe açıkça izin vermesi gerekir. `CONTROL_PLANE_ROLES` ve `CONTROL_PLANE_READ_ROLES` bu ayrımı yeniden kullanılabilir hale getirir.

Makine kimliği, insan rol hiyerarşisinin dışındadır. Hesap yönetimi veya etkileşimli SSH yetkisi vermez. `service_role` rolüne sahip bir insan hesabı oluşturmayın, bir Console oturumunu makine kimlik bilgisi olarak yeniden kullanmayın veya bir rol seviyesinden makine erişimi çıkarımında bulunmayın.

## API anahtarı deseni (headless entegrasyonlar için) {#api-key-pattern-for-headless-integrations}

Etkileşimli oturum açma sürecinden geçmemesi gereken CI ajanları, iş ortağı entegrasyonları veya betik tabanlı istemciler için:

```typescript
// In your identity app:
async createApiKey(userId: string, scopes: string[], expiresAt?: Date) {
  const apiKey = `pk_${crypto.randomBytes(32).toString('base64url')}`;
  const hash   = await argon2.hash(apiKey);
  await db.insertInto('api_keys').values({ userId, hash, scopes, expiresAt }).execute();
  return apiKey;     // returned ONCE; not stored in plaintext anywhere
}

async verifyApiKey(presented: string): Promise<AuthContext | null> {
  // Look up by prefix (first 8 chars) for fast filter
  const candidates = await db.selectFrom('api_keys')
    .where('hashPrefix', '=', presented.slice(3, 11))
    .selectAll().execute();
  for (const row of candidates) {
    if (await argon2.verify(row.hash, presented)) {
      return buildAuthContext(row.userId, row.scopes);
    }
  }
  return null;
}
```

Ardından auth manager'ınızda hem JWT hem de API anahtarını kabul edin:

```typescript
if (token.startsWith('pk_')) return verifyApiKey(token);
return verifyJwt(token);
```

API anahtarları, JWT rollerinden daha dar olan kendi kapsam (scope) listelerini taşır; böylece ele geçirilen bir anahtar yalnızca ona verdiğiniz kapıları açar.

## TOTP / WebAuthn ikinci faktörü {#totp--webauthn-second-factor}

İnsan kullanıcılar (özellikle yöneticiler) için oturum açmada ikinci bir faktör zorunlu kılın:

```typescript
async signIn({ email, password, totpCode }) {
  const user = await this.users.verifyPassword(email, password);
  if (!user) throw Errors.unauthorized('invalid credentials');

  if (user.totpEnabled) {
    if (!totpCode) return { requires2fa: true };
    const ok = await verifyTotp(user.totpSecret, totpCode, /* window */ 1);
    if (!ok) throw Errors.unauthorized('invalid 2FA code');
  }

  return this.createSession(user);
}
```

WebAuthn / geçiş anahtarları (passkey) daha güçlüdür; akış yapısı aynıdır.

Console'da şu anda herhangi bir MFA kayıt veya doğrulama akışı bulunmamaktadır. Saklanan `totpEnabled` / `pgpEnabled` alanları böyle bir akışı uygulamaz. `requiresMfa`, zorunlu tutulan bir Titan RPC seçeneği değildir. Gelecekteki bir ikinci faktör kapısının (second-factor gate), kullanıcı arayüzünde sunulabilmesinden önce kanıtı sunucu tarafında doğrulaması, mevcut oturuma bağlaması ve ortak yetkilendirme yolunda zorunlu kılması gerekir.

## Eşleştirilmiş bir hesabı kurulum sahibi olarak kurtarma {#installation-owner-recovery}

Erişim kaybedilmeden önce kurulumu devreye alın, uygulama hesabını eşleştirin ve sahibi Console'a kaydedin. Çevrimdışı kurtarma kodlarını passkey'den ayrı bir yerde saklayın. Kurtarma işlemi yalnızca söz konusu kurulum ve eşleştirilmiş hesap için kullanılabilir.

Kurtarma sırasında sahip, Console'da hesabı ve işlemi inceler; ardından passkey ve kullanılmamış bir kurtarma kodu ile onaylar. Uygulama yeni parolayı alır, hesabın mevcut oturumlarını iptal eder ve sonucu aynı transaction içinde kaydeder. Yanıtın kaybolması durumunda, uygulama replikaları özgün işlem için imzalı makbuzu (signed receipt) okuyabilir. İptal işlemi, uygulamanın halihazırda kalıcı hale getirdiği (commit ettiği) bir değişikliği hesaba katmalıdır. [Uygulama entegrasyonu](../titan/modules/auth.mdx#owner-recovery-protocol) · [Devreye alma ve kurtarma protokolü](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/OWNER-ACCESS-RECOVERY.md)

## WebSocket'lerde kimlik doğrulama {#auth-in-websockets}

WS kimlik doğrulaması yalnızca **upgrade isteği** üzerinde doğrulanır:

```typescript
ws.on('upgrade', async (req) => {
  const token = extractBearer(req) ?? extractCookieToken(req);
  if (!token) return ws.reject(401);
  const authCtx = await authManager.verify(token);
  ws.context = authCtx;
});
```

Upgrade sonrasında Netron, kimlik bilgisini gizli olarak saklar ve her çağrıdan önce yetkisini yeniden doğrular. Değişen roller metot kapısına ulaşır; iptal edilen veya süresi dolan kimlik bilgileri reddedilir. Kimlik doğrulama bilgileri serileştirilmiş bağlam (context) içinde hiçbir zaman dışa açılmaz.

Bir soket açıkken token rotasyonu için: istemci bir `token.expiring-soon` push bildirimi alır, token'ı HTTP üzerinden yeniler ve WS bağlantısını yeniden kurar. Uygulama ayrıca açıkça etkinleştirilmiş bir kimlik doğrulama görevi de kullanabilir; yalnızca HTTP çerezi (cookie) kullanan uygulamalar mevcut yenileme akışlarını korumalıdır.

## Özel çalışma zamanı depolaması {#private-runtime-storage}

POSIX sistemlerinde çalışma zamanı dizinleri `0700`, durum (state), yedekleme ve günlük (journal) dosyaları ise `0600` izinleriyle mühürlenir. Mühürleme işlemi hedefi son sembolik bağlantıyı (leaf symlink) takip etmeden açar, türünü ve sahibini kontrol eder, bu açık dosya üzerinde izinleri değiştirir ve sonucu doğrular. Paylaşılan hard-link dosyalar ve uyumsuz sahipler reddedilir. Başarısız bir izin değişikliği, güvensiz ama başarılı bir yedekleme değil, başarısız bir işlemdir.

Ana dosyanın mevcut olması gerekir. İsteğe bağlı SQLite `-wal`/`-shm` yardımcı dosyalarının eksik olmasına izin verilir; diğer erişim hataları ise üst katmana iletilir. Özel çalışma zamanı dosyalarının yerine sembolik bağlantılar (symlink) kullanmayın. Bu kontroller POSIX'e özgüdür; Windows dağıtımları yalnızca sahibe özel eşdeğer bir ACL politikası gerektirir. Bunlar, yazılabilir bir üst dizini ayrıcalıklı yerel bir sürece (privileged local process) karşı bir sandbox'a dönüştürmez.

## Denetim günlüğü (Audit logging) {#audit-logging}

Daemon, kontrol düzlemi (control-plane) olaylarını `AuditService` aracılığıyla saklar. Mevcut aktarım (wire) alanları `action`, `resourceType`, `resourceId` ve `details` şeklindedir; aktör kimliği istek bağlamından (request context) gelir. Olayları Console'un **Audit** sayfasından veya `omnitron audit` komutuyla okuyabilirsiniz.

Hesap oluşturma, rol değişiklikleri ve oturum iptali işlemleri, denetim satırlarını ilgili değişiklikle (mutation) aynı PostgreSQL transaction'ı içinde yazar. Bir denetim yazma hatası bu işlemleri geri alır (rollback). Etkileşimli SSH, ana bilgisayar güven (host trust) değişikliklerinden veya oturum açılmadan önce başarılı bir denetim yazımı gerektirir; yaşam döngüsü tamamlanması ise en iyi çaba (best-effort) esasına dayanır. Daha eski birçok operasyonel yol, erişilebilirliği korumak için hâlâ best-effort denetim kullanmaktadır. Bu garantiler farklılık gösterir ve evrensel bir fail-closed denetim politikası olarak sunulmamalıdır.

Token'lar, parolalar, SSH anahtarları, komutlar ve terminal dökümleri (transcript) yeni hesap/terminal denetim ayrıntılarının dışında tutulur. Veritabanı kaydı kurcalamaya karşı korumalı (tamper-evident) harici bir arşiv değildir; bu özelliği gerektiren dağıtımların ayrı olarak kontrol edilen bir denetim hedefine (audit sink) ihtiyacı vardır.

## Kaçınılması gereken desenler (Anti-patterns) {#anti-patterns}

- **Özel HTTP rotalarında RPC yüzeyinden daha zayıf kimlik doğrulama kontrolü.** Her iki yoldan da her zaman aynı erişim doğrulama fonksiyonunu (`assertAccess`, `requireRole`) çağırın.
- **URL'lerde token kullanımı.** Proxy günlüklerinde, tarayıcı geçmişinde ve referer başlıklarında görünür. Her zaman `Authorization: Bearer` kullanın.
- **Yüksek değerli işlemlerde `cnf.fp` bulunmaması.** Okuma API'leri için 15 dakikalık bir JWT uygundur; yıkıcı eylemler için rotasyonun anında geçersiz kılma sağlaması adına token-binding'i tercih edin.
- **"Dahili" servisler için RLS'yi atlamak.** Dahili çağrıcılar kendi AuthContext'lerini taşır; kimlik uygulamasının kendi sorguları bile derinlemesine savunma (defense in depth) olarak RLS'den faydalanır.
- **Kapsamı (scope) olmayan API anahtarları.** Kapsamsız bir API anahtarı, kılık değiştirmiş tam yetkili bir kimlik bilgisidir. Her zaman bir kapsam listesi zorunlu kılın.
- **Her şey için tek bir anahtar.** Rotasyon ve iptalin ayrıntılı (granular) olabilmesi için her entegrasyona ayrı anahtarlar atayın.
- **Token'ların günlüğe yazılması.** Hata ayıklama (debug) düzeyinde bile günlüklerdeki JWT'ler, günlüklere erişimi olan herkesin kullanıcıları taklit etmesine olanak tanır. Hatalarda asla tam token'ı değil, `kid` + `code` bilgisini günlüğe yazın.
- **Durum değiştiren bir uç noktada `allowAnonymous: true` kullanımı.** Açık olun; salt okunur otomatik keşif (auto-discovery) uygundur, ancak durum yazan her şey kimlik doğrulama gerektirmelidir.

## Ayrıca bakınız {#see-also}

- [Daemon / Kimlik doğrulama akışı](./daemon.md#auth-flow) — daemon'ın kendi kimlik doğrulaması
- [Console erişimi](./access.md) — hesap yönetimi ve geçerli izinler
- [SSH çalışma alanı](./terminal.md) — sabitlenmiş terminaller ve sahiplik
- [Servisler referansı](./services-reference.md) — `OmnitronAuth`, `OmnitronAccess` ve terminal metotları
- [En iyi uygulamalar / Paylaşılan kimlik doğrulama](./best-practices.md#shared-authentication-across-apps)
- [`titan-auth`](../titan/modules/auth.mdx) — JWT modülü referansı
- [`titan-database`](../titan/modules/database.mdx) — RLS eklentisi
