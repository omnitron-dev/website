---
sidebar_position: 14
id: "tr/omnitron/auth-rbac"
slug: "/tr/docs/omnitron/auth-rbac"
title: "Kimlik Doğrulama ve RBAC"
description: "Kimlik doğrulama, oturumlar, JWT, RBAC rolleri, RLS bağlamı yayılımı."
locale: "tr"
canonicalId: "omnitron/auth-rbac"
canonicalSha256: "55869078d3b0793c"
---

# Kimlik Doğrulama ve RBAC {#auth-rbac}

:::info
Bu sayfa **operatör odaklı** kimlik doğrulama yüzeyini
(CLI, web uygulaması, MCP, servisten servise) kapsar. Çatıdan bağımsız
yetkilendirme temel yapı taşları (izin dilbilgisi, kullanıcı bazlı
geçersiz kılmalar, ABAC koşulları, RLS köprüsü, denetim
izi) için [Kimlik Doğrulama ve Yetkilendirme](../auth/index.md) sayfasından başlayın.
:::

Omnitron, kontrol düzleminde insan operatörlerin ve makine kimliklerinin kimliğini doğrular. [Console erişimi](./access.md), web uygulaması ve CLI tarafından paylaşılan uygulanmış hesap yönetimi akışını belgeler. Aşağıdaki son kullanıcı kimliğine ilişkin örnekler uygulama entegrasyon kalıplarıdır; ek Console oturum açma yöntemleri değillerdir.

## Üç kimlik yüzeyi {#three-identity-surfaces}

| Yüzey | Güven kaynağı | Kimlik doğrulama akışı |
| ------- | ------------ | --------- |
| Yerel CLI | İşletim sistemi düzeyinde dosya izni (Unix soketi `0o600`) | Örtük yönetici (`admin`) — JWT gerekmez |
| Web uygulaması / uzak CLI | `OmnitronAuth.signIn` tarafından verilen JWT | Jeton destekli eş; her çağrıda güncel yetki kontrol edilir |
| Servisten servise (küme, filo, eşitleme) | Kayıtlı SSH bağlantısı üzerinden erişilen düğüme özgü imzalama sırrı | Kimliği doğrulanmış bir eş üzerinde kısa ömürlü `service_role` JWT'si |

Ekosisteminizdeki uygulamalar **dördüncü** bir yüzey ekler — uygulamalarınızdan
birinde kimlik doğrulaması yapan son kullanıcılar. Önerilen
kalıp (üretim referansı tarafından kullanılan) şudur:

| Sizin yüzeyiniz | Güven kaynağı | Kimlik doğrulama akışı |
| ------------ | ------------ | --------- |
| Son kullanıcı HTTP / WS çağrıları | *Sizin* kimlik uygulamanız tarafından verilen JWT | Dağıtımdaki (fan-out) her uygulama tarafından doğrulanan aynı JWT |

## Üç RBAC rolü {#three-rbac-roles}

| Rol | Devraldıkları | Yapabilecekleri |
| ---- | -------- | ---------------- |
| `viewer` | — | Salt okunur: listeleme / inceleme / durum / metrikler / sağlık / günlükler |
| `operator` | `viewer` | Viewer + yaşam döngüsü: başlatma / durdurma / yeniden başlatma / yeniden yükleme / ölçeklendirme |
| `admin` | `operator`, `viewer` | Operator + keyfi komut çalıştırma, SSH, otomasyon, shutdown / reloadConfig / secrets / setMetricsEnabled |

Çoğaltma (replication) alımı ve giden kutusu (outbox) onayları yönetici veya
servis yetkisi gerektirir. Operatörler tanılama verilerini inceleyebilir ancak kalıcılık
kanıtı üretemez veya kuyruktaki kayıtları serbest bırakamaz.

Metotlar `VIEWER_ROLES`, `OPERATOR_ROLES` ve `ADMIN_ROLES` aracılığıyla açık rol listeleri bildirir. `@omnitron-dev/access/roles` içindeki paylaşılan hiyerarşi, hesap ve terminal sınırlarında canlı sorumlu (principal) kontrollerini de destekler. Bilinmeyen roller örtük hiçbir yetki almaz.

Ana sunucudaki (master) insan jetonu doğrulaması güncel hesap rolünü PostgreSQL'den okur. Eski bir JWT rol talebi (claim), düşürülmüş bir rolü koruyamaz. `OmnitronAccess.describe()`, UI kataloğunu çalışan servislerin dekoratörlerinden ve Titan yetkilendirme kurallarından türetir. Bkz. [iptal davranışı](./access.md#change-roles-and-revoke-sessions).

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

→ Tam metot bazlı rol haritası için [Arka Plan Servisi / RPC yüzeyi](./daemon.md#rpc-surface--omnitrondaemon-service)
bölümüne bakın.

## Dağıtım uygulamaları arasında paylaşılan JWT {#shared-jwt-across-fan-out-apps}

Kullanıcı jetonlarını tek bir kimlik sahibi düzenler; her arka uç imzalarını
doğrular ve güncel oturum ile izinler için kimlik sahibine danışır. İmzalı geçerlilik tek başına
güncel yetkiyi tesis etmez. İnsan ve servis kimlik bilgilerini açık düzenleyici (issuer)
kontrolü altında tutun ve imzalama kimlik bilgilerini güven sınırına göre yalıtın.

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

## Paylaşılan kimlik doğrulama fabrika kalıbı {#shared-auth-factory-pattern}

Birlikte gelen [paylaşılan oturum ön ayarını](../titan/modules/shared-session.md) kullanın
ve uygulamaya ait bir `sessionAuthority(sessionId, userId)` bağdaştırıcısı sağlayın.
Kimlik sahibi kendi veritabanını doğrudan okur; diğer arka uçlar korunan
`SessionAuthority` servisini çağırır. İlke tanımlarını tarayıcı açısından güvenli Access
katmanında tutarken, önyükleme (bootstrap) bağlantılarını tek bir çalışma alanı paketinde paylaşın.

Kayıt defteri uyumluluk modu `sessionRedis` ve `sessionLookup` seçeneklerini destekler, ancak
önbellek girdilerini hiçbir zaman otomatik olarak geri yüklemez. Önbellek geri yükleme ve iptal işlemleri
ortak bir serileştirme protokolü paylaşmalıdır. Bir Redis isabeti, daha yeni bir
veritabanı iptalinin veya izin düzenlemesinin yayıldığını kanıtlamaz.

## Mükerrer ilke motorları olmadan uygulama yetkisi {#application-authority-without-duplicate-policy-engines}

Üç sorumluluğu birbirinden ayrı tutun:

- **Access**, izin anahtarlarını, sistem rolü hiyerarşisini ve oturum ilkelerini değerlendirir.
- **Titan / Titan Auth**, kimlik bilgilerini doğrular, güncel yetkiyi çözümler,
  çağrı bağlamını yalıtır ve aktarım/metot kabulünü uygular.
- **Uygulama**, kendi hesap, atama ve kaynak kayıtlarının sahibidir. Kanonik
  bağdaştırıcısı tutarlı bir veritabanı anlık görüntüsünü okur ve paylaşılan
  yüklemleri (predicates) kullanır; CLI ve tarayıcı denetimleri bu yetkiyi tüketir.

Yeniden kullanılabilir bir uygulama izin rolü, izinlerini her hesaba kopyalamak yerine
bir tanıma başvurmalıdır. Sistem rütbesini bu tür tanımlardan ayrı tutun:
özel bir rolü yeniden adlandırmak bir servis kimliği veya yönetici katmanı oluşturmamalıdır.
Geçerli izinlerin birleşimini alın, ancak geçerli **tüm** oturum ilkelerini zorunlu kılın. Eksik
atanmış tanımlar, kısıtlamaları sessizce kaldırmak yerine erişimi reddetmelidir.

Hassas atama değişikliklerini mevcut aktör, hedef ve rol tanımlarıyla birlikte
serileştirin. Yetki devri tavanını doğrulayın ve denetim kaydını aynı
[Titan veritabanı işleminde](../titan/modules/database.mdx) onaylayın (commit). Bir form,
düzenlediği sürümü veya atamaları taşımalıdır; böylece eşzamanlı değişiklikler başka bir
yöneticinin çalışmasının üzerine yazmak yerine çakışma (conflict) döndürür.

Yenileme jetonu (refresh-token) döndürme, oturum uzatma ve erişim jetonu düzenleme de
tek bir işleme aittir. Bir imzalama veya yetki deposu hatası, sunulan yenileme
kimlik bilgisini korumalıdır. Depolar (repositories), işlem/kayıt noktası (savepoint)
davranışını Kysera'ya devreden Titan'ın işlem bağlamına katılır; işlem içinde
bağımsız bir işlem başlatmamalıdırlar. Uyumluluk önbelleklerini onaydan (commit) sonra
güncelleyin ve bunları yetkilendirme kararlarının dışında tutun.

Bunlar uygulama entegrasyonu gereksinimleridir. Paylaşılan oturum ön ayarı,
bir uygulamanın rol atama şemasını, yenileme jetonu deposunu veya düzenleyicisini oluşturmaz.

## Bir yetkilendirme güncellemesini etkinleştirme {#activate-an-authorization-update}

Denetleyiciyi, yerleşik yürütme sahibini (resident execution owner) ve uygulama çalışma zamanlarını
ayrı yapılar (artifacts) olarak ele alın. Başarılı bir arka uç devri denetleyiciyi günceller; sahip
veya bir uygulama tarafından halihazırda yüklenmiş olan kodu değiştirmez. Bir güvenlik dağıtımını
tamamlanmış ilan etmeden önce her bir yapıyı inceleyin. Sahibin yeniden başlatılması
bir uygulama bakım penceresi gerektirir; `handoffSupported` değerinden kesintisiz bir sahip
yükseltmesi anlamı çıkarmayın.

Paylaşılan bir oturum yetkisi için önce uyumlu eklemeli şema değişikliklerini uygulayın,
ardından yetkiyi, tüketicilerini ve hesap yönetimi arayüzünü güncelleyin.
Yetki uç noktasını açıkça yapılandırın. Eşzamanlı Netron istemcilerine benzersiz
yönlendirme kimlikleri verin; paylaşılan bir tanılama etiketi bir kimlik değildir. Bir yapıyı
başlatmadan önce önyükleme bağdaştırıcısının ve uygulamanın aynı Titan çalışma zamanını
çözümlediğinden emin olun.

`omnitron access show --json` çıktısını Console **Access** ile karşılaştırın, ancak
kimliklerini hesaba katın: yalnızca sahibe özel yerel soket yerel yönetici
yetkisi verirken, tarayıcı oturum açmış hesabın rolüne sahiptir. Gerçek jeton aktarımı
üzerinden, reddedilen metotlara yapılan doğrudan çağrılar da dahil olmak üzere bir `viewer`
ve bir `operator` rolünü doğrulayın. Yalnızca bir gezinme öğesini gizlemek bir izin kontrolü değildir.
Bağlıyken test hesabının rolünü değiştirin ve oturum iptalini doğrulayın; kontrolün ardından
geçici hesabı ve oturumlarını kaldırın.

Kod geri alma (rollback) sırasında eklenen sütunları koruyun. Yeni izin atamaları veya
oturum kısıtlamaları kullanılmaya başlandıktan sonra, bunları yok sayan daha eski bir yapı,
şemayı okuyabilse bile güvenli bir geri alma hedefi değildir. Geri yüklemeden önce hem veri
uyumluluğunu hem de yetkilendirme anlambilimini kontrol edin.

## Jeton önbelleği {#token-cache}

Paylaşılan oturum ön ayarı ve Omnitron arka plan servisi kimlik doğrulama sonucu
önbelleğe almayı devre dışı bırakır. İmza doğrulaması bağımsız olarak önbelleğe alınabilir. Netron,
kalıcı jeton destekli eşleri her çağrıdan önce yeniden doğrular; böylece canlı bir rol değişikliği
yeniden bağlanmaya gerek kalmadan metot geçidine ulaşır. Başka bir uygulama önbelleğe almayı
açıkça etkinleştirdiğinde, süre dolumu da önbelleğe alınmış sonuçları sınırlar.

Yetki deposu hataları 503 olarak kalır. Bayat (stale) yetkilendirmeye izin vermezler.
Devam eden (in-flight) işlemler kabul edildikleri bağlamı korur; kritik
değişiklikler ayrıca işlem düzeyinde sahiplik ve yetki kontrolleri kullanmalıdır.

## `cnf.fp` üzerinden jeton bağlama {#token-binding-via-cnffp}

Standart JWT kimlik doğrulamasının tek bir zayıf noktası vardır: çalınan kısa ömürlü bir jeton
süresi dolana kadar çalışır. **`cnf.fp`, JWT'yi bir yenileme zincirine
bağlar** — zincir döndürülür veya iptal edilirse, JWT süresi dolmadan
bile anında geçersiz hale gelir.

Nasıl çalışır:

1. Kimlik uygulaması bir yenileme jetonu düzenler, kimliğini (`rtid`) kaydeder.
2. Erişim JWT'sini üretirken JWT taleplerine (claims)
   `cnf.fp = HMAC(secret, rtid)` bilgisini işler.
3. Her arka uç, imzayı + oturumu doğruladıktan sonra ayrıca:
   a. Kanonik yetki anlık görüntüsünden oturumun **o anda etkin olan**
      yenileme jetonu kimliğini sorgular.
   b. `HMAC(secret, currentRtid)` değerini hesaplar.
   c. `cnf.fp` eşleşmiyorsa → 401 ile reddeder.

Sonuç: yenileme zinciri döndürülürse (kullanıcı başka bir yerde oturum açarsa)
veya iptal edilirse (kullanıcı parolasını değiştirirse), JWT `exp` süresini
beklemeden anında çalışmayı durdurur.

```typescript
createJwtAuthManager({
  // ...
  cnfHmacSecret: process.env.JWT_SECRET,  // typically the same JWT signing key
});
```

HMAC sırrı geleneksel olarak JWT imzalama anahtarıyla
aynıdır — `kid` mekanizması tarafından yönetilen tek bir döndürme yüzeyi.

## Yenileme jetonu döndürme {#refresh-token-rotation}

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

Yenileme jetonları **tek kullanımlıktır** — `rtid_N` kullanıldığında geçersiz kılınır
ve `rtid_N+1` üretilir. Eski bir yenileme jetonunun yeniden kullanılması,
jeton hırsızlığının güçlü bir sinyalidir.

## Çok anahtarlı JWT doğrulaması (kesintisiz döndürme) {#multi-key-jwt-verification-rotation-without-downtime}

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

Düzenleme sırasında JWT başlığında `kid: 'k2025-04'` değerini ayarlayın. Doğrulayıcılar
`kid` değerine göre eşleşen anahtarı seçer. Döndürme adımları:

1. Yeni bir `kid` altında yeni anahtar ekleyin.
2. Yeni `kid` ile imzalamaya başlayın (her yerde — koordineli dağıtım).
3. Eski anahtarlı tüm jetonların süresinin dolmasını (`exp`) bekleyin.
4. Eski anahtarı `verificationKeys` içinden kaldırın.

Sıfır kesinti, sıfır zorunlu oturum kapatma.

## RLS bağlamı yayılımı {#rls-context-propagation}

Netron kimlik doğrulama yöneticisi çağrı üstverisinde `authContext` alanını
doldurur; **çağrı sarmalayıcısı** bunu bir kysera RLS kapsamına eşler,
böylece Postgres ilkeleri doğru oturum değişkenlerini görür.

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

Kimliği doğrulanmış bir çağrı, çağrı süresince kendi RLS bağlamını kurar. Kysera RLS eklentisiyle yapılandırılmış depolar bu bağlamı okur. Bu sarmalayıcı, kimlik doğrulama bağlamı olmayan çağrıları uygulamanın genel metot ve veritabanı ilkelerine iletir.

:::note{title="Tek sarmalayıcı, onu uygulayan iki yer"}
`transport/http/server.ts` bunu istek başına uygular. Her soket
aktarımı — WebSocket, TCP, Unix — `remote-peer.ts` üzerinden dağıtılır;
bu da `CALL` dalında çağrı başına uygular ve aynı biçimde bir üstveri haritası
oluşturur, böylece HTTP için yazılmış bir sarmalayıcı değişiklik gerektirmeden çalışır.

Yakın zamana kadar yalnızca HTTP yarısı mevcuttu ve WebSocket üzerinden gelen
bir çağrı **RLS bağlamı olmadan** çalışıyordu. Bu durum açık değil kapalı
başarısız oluyordu — kysera `SELECT` sorgusuna imkansız bir koşul veriyor
ve `UPDATE` / `DELETE` işlemlerinin hiçbir satıra dokunmamasına yol açıyordu — bu yüzden
basitçe boş görünen bir gerçek zamanlı sayfa olarak ortaya çıktı ve fark edilmemesi bu yüzdendi:
yanlış yanıt bir hatadan ziyade veri yokmuş gibi görünüyordu.
:::

## Son kullanıcı RBAC'si için rol hiyerarşisi kalıpları {#role-hierarchy-patterns-for-end-user-rbac}

Uygulamanızın kendi rol sistemi için (yukarıdaki operatör rollerinden
ayrı olarak) bir hiyerarşi bildirin ve öncelik sırasını kütüphane
işlevlerinin yönetmesine izin verin:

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

Merkezileştirilmiş hiyerarşi = özellik başına özel (ad-hoc) kontroller yok. Katmanlı
görünürlük (arama sonuçları, profil görüntülemeleri) ve katmanlı moderasyon
(kimin kimi yasaklayabileceği) bu temel yapı taşlarından oluşturulur.

## Anonim ve servisten servise uç noktalar {#anonymous-and-service-to-service-endpoints}

Her metot için üç kimlik doğrulama biçimi:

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

Master'dan düğüme (node) giden yol `cluster/mesh-link.ts` ve `cluster/slave-connector.ts` içinde uygulanmıştır. Düğümün imzalama gizli anahtarını almak için düğümün kayıtlı SSH bağlantısını kullanır, `omnitron` yayıncısına (issuer) ve `service_role` rolüne sahip bir HS256 JWT üretir (varsayılan yaşam süresi beş dakikadır), ardından kalıcı eşin kimliğini doğrular. Her RPC'nin bu kimliğe açıkça izin vermesi gerekir. `CONTROL_PLANE_ROLES` ve `CONTROL_PLANE_READ_ROLES` bu ayrımı yeniden kullanılabilir kılar.

Makine kimliği insan rol hiyerarşisinin dışındadır. Hesap yönetimi veya etkileşimli SSH yetkisi vermez. `service_role` ile bir insan hesabı oluşturmayın, bir Console oturumunu makine kimlik bilgisi olarak yeniden kullanmayın veya rol sırasından makine erişimi çıkarımı yapmayın.

## API anahtarı örüntüsü (arayüzsüz entegrasyonlar için) {#api-key-pattern-for-headless-integrations}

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

Ardından kimlik doğrulama yöneticinizde JWT'yi veya API anahtarını kabul edin:

```typescript
if (token.startsWith('pk_')) return verifyApiKey(token);
return verifyJwt(token);
```

API anahtarları kendi kapsam (scope) listesini taşır — JWT rollerinden daha dardır — dolayısıyla ele geçirilen bir anahtar yalnızca ona verdiğiniz kapıları açar.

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

WebAuthn / geçiş anahtarları (passkey) daha güçlüdür; akış biçimi aynıdır.

Console'da şu anda bir MFA kayıt veya doğrulama akışı yoktur. Saklanan `totpEnabled` / `pgpEnabled` alanları böyle bir akışı uygulamaz. `requiresMfa` zorunlu kılınan bir Titan RPC seçeneği değildir. Gelecekteki bir ikinci faktör kapısı, bir kullanıcı arayüzü tarafından duyurulabilmeden önce kanıtı sunucu tarafında doğrulamalı, geçerli oturuma bağlamalı ve paylaşılan yetkilendirme yolunda zorunlu kılmalıdır.

## Eşleştirilmiş bir hesabı kurulum sahibi olarak kurtarma {#installation-owner-recovery}

*Protokol v1 (Omnitron 0.4.17+).* Önceden kaydedilmiş bir kurulum sahibi, uygulama erişimini kaybettikten sonra katılımcı bir uygulamadaki eşleştirilmiş hesabın parolasını değiştirebilir. Sıradan parola değişikliklerinin aksine, bir daemon rolü veya yerel Unix soketi tek başına bu kimliği doğrulayamaz.

### Bir kurulumu devreye alma {#commissioning-owner-recovery}

1. **Sahip geçiş anahtarını (passkey) oluşturun:** Kullanıcı doğrulamalı bir ES256 geçiş anahtarı oluşturmak için Console HTTPS kaynağı (origin) üzerinde `/auth/owner-recovery/enroll` adresini açın ve `id`, `publicKey` (SPKI PEM) ile `userHandle` değerlerini dışa aktarın. Çevrimdışı Ed25519 devreye alma anahtarını sağlama (provisioning) ana bilgisayarında tutun.
2. **Bildirimi (manifest) çevrimdışı imzalayın:** Değişmez kurulum/sahip/özne kimliklerini, pozitif nesil (generation) değerlerini, tam HTTPS kaynaklarını, denetleyici ve alıcı açık anahtarlarını, dışa aktarılan geçiş anahtarı tanımlayıcısını ve `enrollmentTokenHash` değerini (sahibe gizli olarak verilen rastgele 32 baytlık base64url kayıt belirtecinin küçük harfli SHA-256 özeti) ayarlayın:

   ```bash
   omnitron access sign-owner-recovery manifest.json \
     --key-file offline-key.pem \
     --output signed-manifest.json
   ```

3. **Bağımsız ikili depoları hazırlayın:** Bağımsız yedekleme/geri yükleme ilkelerine sahip ayrı `0700` dizinlerinde, sahibi daemon olan iki boş `0600` normal dosya (`databasePath` ve `continuityPath`) oluşturun. SQLite, tek depolu anlık görüntü geri almasını (snapshot rollback) algılamak için her iki dosya genelinde bir geri alma süper günlüğü (rollback super-journal) kullanır.
4. **Denetleyiciyi yapılandırın:** `commissioningPublicKey`, `signingPrivateKey` (PKCS#8 PEM), `databasePath`, `continuityPath` ve `commission` (imzalanmış bildirim) alanlarını içeren, sahibi daemon olan bir `0600` yetki (authority) JSON dosyası yazın ve master'ın `~/.omnitron/config.json` dosyasında `ownerRecovery.authorityFile` değerini ayarlayın. Slave düğümler yetki servisini asla dışarı açmaz.
5. **Hâlâ oturum açıkken eşleştirin:** Sahip, etkin uygulama oturumundan eşleştirmeyi başlatır, kayıt belirtecini Console'da gönderir ve geçiş anahtarını doğrular. `OmnitronOwnerRecovery.enroll`, bir defaya mahsus **8 adet tek kullanımlık 128 bitlik çevrimdışı kurtarma kodu** döndürür — bunları kimlik doğrulayıcıdan ayrı bir yerde saklayın. Yetki servisi bekleyen incelemeleri `64` ile sınırlar ve çevrimdışı kod denemelerini 5 dakikada `8` ile kısıtlar.

### Beş adımlı çalışma zamanı kurtarma protokolü {#owner-recovery-runtime-protocol}

1. **Başlat (Begin):** Uygulama arka ucu, kimliği doğrulanmış Netron üzerinden `OmnitronOwnerRecovery@1.0.0.begin` metodunu çağırarak bir niyet özetini (intent digest) ve 5 dakikalık bir son süreyi süresi dolan özel bir tarayıcı oturumuna bağlar.
2. **Onayla (Approve):** Denetleyicinin kayıtlı HTTPS kaynağında (`/auth/owner-recovery`) sahip, WebAuthn onayını (assertion) doğrular ve bir çevrimdışı kodu `approve` metoduna göndererek kodu atomik olarak harcar ve özne kilidini alır.
3. **Dönüş (Return):** Denetleyici, kısa ömürlü ve tek kullanımlık bir devam belirtecini yalnızca kanıtı sunan tarayıcıya verir; tarayıcı da bunu aynı tarayıcı oturum kontrolüyle uygulamanın kayıtlı HTTPS geri çağrı (callback) adresine gönderir.
4. **Talep et ve uygula (Claim & apply):** Sahip yeni parolayı uygulama kaynağında girer; uygulama, etki alanı ayrılmış (domain-separated) bir izin almak için `claim` çağrısı yapar ve `ApplicationOwnerRecovery@1.replaceOwnPassword` metodunu çalıştırarak tek bir işlem (transaction) içinde parola doğrulayıcısını günceller, oturum iptal dönemini (epoch) ilerletir ve imzalı bir alındı yazar.
5. **Onayla / uzlaştır (Acknowledge / reconcile):** Uygulama, imzalı alındıyı `acknowledge` metoduna iletir. `claim` sonrasında bir yanıt kaybolursa replikalar `status`, `receipt` ve `fence` aracılığıyla uzlaşır (`cancel` yalnızca talep edilmemiş işlemleri kapatır; yeniden denemek tek başına bir işlem kimliğinden yetkiyi yeniden düzenleyemez).

[Uygulama entegrasyonu](../titan/modules/auth.mdx#owner-recovery-protocol) · [Devreye alma ve kurtarma protokolü](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/OWNER-ACCESS-RECOVERY.md)

## WebSocket'lerde kimlik doğrulama {#auth-in-websockets}

WS kimlik doğrulaması yalnızca **yükseltme isteğinde (upgrade request)** doğrulanır:

```typescript
ws.on('upgrade', async (req) => {
  const token = extractBearer(req) ?? extractCookieToken(req);
  if (!token) return ws.reject(401);
  const authCtx = await authManager.verify(token);
  ws.context = authCtx;
});
```

Yükseltme sonrasında Netron kimlik bilgisini gizli olarak saklar ve her çağrıdan önce yetkisini yeniden doğrular. Değişen roller metot kapısına ulaşır; iptal edilen veya süresi dolan kimlik bilgileri reddedilir. Kimlik doğrulama bilgileri serileştirilmiş bağlamda (context) asla açığa çıkarılmaz.

Soket açıkken belirteç döndürme (rotation) için: İstemci bir `token.expiring-soon` anlık bildirimi alır, belirteci HTTP üzerinden yeniler ve WS bağlantısını yeniden kurar. Uygulama ayrıca açıkça etkinleştirilmiş bir kimlik doğrulama görevi de kullanabilir; yalnızca HTTP çerezi kullanan uygulamalar mevcut yenileme akışlarını korumalıdır.

## Özel çalışma zamanı depolaması {#private-runtime-storage}

POSIX sistemlerinde çalışma zamanı dizinleri `0700` ile, durum, yedekleme ve günlük dosyaları ise `0600` ile mühürlenir. Mühürleme işlemi hedefi uç sembolik bağlantıyı (leaf symlink) takip etmeden açar, türünü ve sahibini kontrol eder, bu açık dosya üzerinde izinleri değiştirir ve sonucu doğrular. Paylaşılan sabit bağlantılı (hard-linked) dosyalar ve uyumsuz sahipler reddedilir. Başarısız bir izin değişikliği, güvenli olmayan başarılı bir yedekleme değil, bir işlem hatasıdır.

Ana dosya mevcut olmalıdır. İsteğe bağlı SQLite `-wal`/`-shm` eşlikçi dosyalarının eksik olmasına izin verilir; diğer erişim hataları iletilir. Özel çalışma zamanı dosyalarının yerine sembolik bağlantı kullanmayın. Bu kontroller POSIX'e özgüdür; Windows dağıtımlarının yalnızca sahibe özel eşdeğer bir ACL politikasına ihtiyacı vardır. Bunlar, yazılabilir bir üst dizini ayrıcalıklı bir yerel sürece karşı bir korumalı alana (sandbox) dönüştürmez.

## Denetim günlüğü {#audit-logging}

Daemon, kontrol düzlemi olaylarını `AuditService` aracılığıyla depolar. Geçerli aktarım alanları `action`, `resourceType`, `resourceId` ve `details` şeklindedir; aktör kimliği istek bağlamından gelir. Olayları Console'un **Audit** sayfasından veya `omnitron audit` komutuyla okuyun.

Hesap oluşturma, rol değişiklikleri ve oturum iptali, denetim satırlarını değişiklikle aynı PostgreSQL işlemi (transaction) içinde yazar. Bir denetim hatası bunları geri alır (rollback). Etkileşimli SSH, ana bilgisayar güven değişikliklerinden veya oturum açılmasından önce başarılı bir denetim yazımı gerektirir; yaşam döngüsü tamamlama ise en iyi çaba (best-effort) esasına göre çalışır. Pek çok eski operasyonel yol, kullanılabilirliği korumak için hâlâ en iyi çaba denetimini kullanır. Bu garantiler farklılık gösterir ve evrensel bir hata durumunda kapalı (fail-closed) denetim politikası olarak sunulmamalıdır.

Belirteçler, parolalar, SSH anahtarları, komutlar ve terminal dökümleri yeni hesap/terminal denetim ayrıntılarından hariç tutulur. Veritabanı izi, kurcalanmaya karşı kanıt sunan (tamper-evident) harici bir arşiv değildir; bu özelliği gerektiren dağıtımların ayrı olarak denetlenen bir denetim hedefine (audit sink) ihtiyacı vardır.

## Anti-örüntüler {#anti-patterns}

- **Özel HTTP rotalarında RPC yüzeyinden daha zayıf kimlik doğrulama kontrolü.** Her iki yoldan da daima aynı erişim yüklemini (`assertAccess`, `requireRole`) çağırın.
- **URL'lerde belirteç kullanımı.** Proxy günlüklerinde, tarayıcı geçmişinde ve referer başlıklarında görünür. Daima `Authorization: Bearer` kullanın.
- **Yüksek değerli işlemlerde `cnf.fp` olmaması.** Okuma API'leri için 15 dakikalık bir JWT uygundur; yıkıcı eylemler için döndürmenin hemen geçersiz kılması adına belirteç bağlamayı (token-binding) tercih edin.
- **"Dahili" servisler için RLS'yi atlamak.** Dahili çağırıcılar kendi AuthContext'lerini taşır; kimlik uygulamasının kendi sorguları bile derinlemesine savunma olarak RLS'den yararlanır.
- **Kapsamı olmayan API anahtarları.** Kapsamsız bir API anahtarı, kılık değiştirmiş tam yetkili bir kimlik bilgisidir. Daima bir kapsam listesi zorunlu kılın.
- **Her şey için tek anahtar.** Döndürme / iptal işlemlerinin ayrıntılı olabilmesi için entegrasyon başına ayrı anahtarlar kullanın.
- **Belirteçleri günlüğe kaydetmek.** Hata ayıklama (debug) düzeyinde bile günlüklerdeki JWT'ler, günlüğe erişimi olan herkesin kullanıcıları taklit etmesine olanak tanır. Hatalarda `kid` + `code` bilgilerini kaydedin, asla tam belirteci kaydetmeyin.
- **Durum değiştiren bir uç noktada `allowAnonymous: true` kullanmak.** Açık olun; salt okunur otomatik keşif sorun değildir, ancak durum yazan her şey kimlik doğrulama gerektirmelidir.

## Ayrıca bakınız {#see-also}

- [Daemon / Kimlik doğrulama akışı](./daemon.md#auth-flow) — daemon'ın kendi kimlik doğrulaması
- [Console erişimi](./access.md) — hesap yönetimi ve etkin izinler
- [SSH çalışma alanı](./terminal.md) — sabitlenmiş terminaller ve sahiplik
- [Servisler referansı](./services-reference.md) — `OmnitronAuth`, `OmnitronAccess` ve terminal metotları
- [En iyi uygulamalar / Paylaşılan kimlik doğrulama](./best-practices.md#shared-authentication-across-apps)
- [`titan-auth`](../titan/modules/auth.mdx) — JWT modülü referansı
- [`titan-database`](../titan/modules/database.mdx) — RLS eklentisi
