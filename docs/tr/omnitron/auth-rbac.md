---
sidebar_position: 14
id: "tr/omnitron/auth-rbac"
slug: "/tr/docs/omnitron/auth-rbac"
title: "Kimlik Doğrulama ve RBAC"
description: "Kimlik doğrulama, oturumlar, JWT, RBAC rolleri, RLS bağlam yayılımı."
locale: "tr"
canonicalId: "omnitron/auth-rbac"
canonicalSha256: "9dd26c1a9e7b96ec"
---

# Kimlik Doğrulama ve RBAC {#auth-rbac}

:::info
Bu sayfa **operatör odaklı** kimlik doğrulama yüzeyini kapsar
(CLI, web uygulaması, MCP, servisten servise). Çerçeveden
bağımsız yetkilendirme ilkeleri için (izin dilbilgisi,
kullanıcı bazlı geçersiz kılmalar, ABAC koşulları, RLS köprüsü,
denetim izi) [Kimlik Doğrulama ve Yetkilendirme](../auth/index.md) sayfasından başlayın.
:::

Omnitron, kontrol düzleminde insan operatörlerin ve makine kimliklerinin kimliğini doğrular. [Console erişimi](./access.md) sayfası, web uygulaması ve CLI tarafından paylaşılan uygulanmış hesap yönetimi akışını belgeler. Aşağıdaki son kullanıcı kimliğine ilişkin örnekler uygulama entegrasyon desenleridir; ek Console oturum açma yöntemleri değillerdir.

## Üç kimlik yüzeyi {#three-identity-surfaces}

| Yüzey | Güven kaynağı | Kimlik doğrulama akışı |
| ----- | ------------- | ---------------------- |
| Yerel CLI | İşletim sistemi düzeyinde dosya izni (Unix soketi `0o600`) | Örtük admin — JWT gerekmez |
| Web uygulaması / uzak CLI | `OmnitronAuth.signIn` tarafından verilen JWT | Token destekli eş; mevcut yetki her çağrıda kontrol edilir |
| Servisten servise (küme, filo, senkronizasyon) | Kayıtlı SSH bağlantısı üzerinden ulaşılan düğüme özgü imzalama gizli anahtarı | Kimliği doğrulanmış bir eş üzerinde kısa ömürlü `service_role` JWT |

Ekosisteminizdeki uygulamalar **dördüncü** bir yüzey ekler — uygulamalarınızdan birine karşı kimlik doğrulaması yapan son kullanıcılar. Önerilen desen (üretim referansı tarafından kullanılan) şudur:

| Sizin yüzeyiniz | Güven kaynağı | Kimlik doğrulama akışı |
| --------------- | ------------- | ---------------------- |
| Son kullanıcı HTTP / WS çağrıları | *Sizin* kimlik uygulamanız tarafından verilen JWT | Fan-out içindeki her uygulama tarafından doğrulanan aynı JWT |

## Üç RBAC rolü {#three-rbac-roles}

| Rol | Devraldıkları | Yapabilecekleri |
| --- | ------------- | --------------- |
| `viewer` | — | Salt okunur: listeleme / inceleme / durum / metrikler / sağlık / günlükler |
| `operator` | `viewer` | Viewer + yaşam döngüsü: başlatma / durdurma / yeniden başlatma / yeniden yükleme / ölçekleme |
| `admin` | `operator`, `viewer` | Operator + keyfi çalıştırma, SSH, otomasyon, shutdown / reloadConfig / secrets / setMetricsEnabled |

Çoğaltma alımı (replication ingestion) ve giden kutusu (outbox) onayları yönetici veya servis yetkisi gerektirir. Operatörler tanılama verilerini inceleyebilir ancak kalıcılık kanıtı üretemez veya kuyruğa alınmış kayıtları serbest bırakamaz.

Yöntemler; `VIEWER_ROLES`, `OPERATOR_ROLES` ve `ADMIN_ROLES` aracılığıyla açık rol listeleri bildirir. `@omnitron-dev/access/roles` içindeki paylaşılan hiyerarşi, hesap ve terminal sınırlarında canlı sorumlu (principal) kontrollerini de destekler. Bilinmeyen rollere örtük yetki verilmez.

Master üzerinde insan token doğrulaması, mevcut hesap rolünü PostgreSQL'den okur. Eski bir JWT rol talebi (claim), düşürülmüş bir rolü koruyamaz. `OmnitronAccess.describe()`, UI kataloğunu çalışan servislerin dekoratörlerinden ve Titan yetkilendirme kurallarından türetir. Bkz. [iptal davranışına](./access.md#change-roles-and-revoke-sessions).

```typescript
// From the daemon RPC service:
@Public({ auth: { roles: CONTROL_PLANE_READ_ROLES } }) // ['admin','operator','viewer','service_role']
async list(): Promise<ProcessInfoDto[]> { /* ... */ }

@Public({ auth: { roles: OPERATOR_ROLES } }) // ['admin','operator']
async startApp(...) { /* ... */ }

@Public({ auth: { roles: ADMIN_ROLES } })    // ['admin']
async shutdown(...) { /* ... */ }

@Public({ auth: { allowAnonymous: true } })  // no token required
async ping() { /* ... */ }
```

→ Yöntem bazlı tam rol haritası için bkz. [Daemon / RPC yüzeyi](./daemon.md#rpc-surface--omnitrondaemon-service).

## Fan-out uygulamalar arasında paylaşılan JWT {#shared-jwt-across-fan-out-apps}

Tek bir kimlik sahibi kullanıcı token'larını verir; her arka uç imzalarını doğrular ve mevcut oturum ile yetkileri kimlik sahibinden sorar. İmza geçerliliği tek başına mevcut yetkiyi kanıtlamaz. İnsan ve servis kimlik bilgilerini açık bir veren (issuer) kontrolü altında tutun ve imzalama kimlik bilgilerini güven sınırına göre yalıtın.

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

## Paylaşılan kimlik doğrulama fabrikası deseni {#shared-auth-factory-pattern}

Sunulan [shared-session ön ayarını](../titan/modules/shared-session.md) kullanın ve uygulama tarafından sahip olunan bir `sessionAuthority(sessionId, userId)` bağdaştırıcısı sağlayın. Sahip kendi veritabanını doğrudan okur; diğer arka uçlar korunan `SessionAuthority` servisini çağırır. İlke tanımlarını tarayıcı güvenli Access katmanında tutarken, önyükleme (bootstrap) bağlantılarını tek bir çalışma alanı paketinde paylaşın.

Kayıt defteri (registry) uyumluluk modu `sessionRedis` ve `sessionLookup`'ı destekler, ancak önbellek girişlerini hiçbir zaman otomatik olarak geri yüklemez. Önbellek geri yükleme ve iptal işlemleri ortak bir serileştirme protokolünü paylaşmalıdır. Bir Redis isabeti, daha yeni bir veritabanı iptalinin veya izin düzenlemesinin yayıldığını kanıtlamaz.

## Yinelenen politika motorları olmadan uygulama yetkisi {#application-authority-without-duplicate-policy-engines}

Üç sorumluluğu ayrı tutun:

- **Access**, izin anahtarlarını, sistem rolü hiyerarşisini ve oturum politikalarını değerlendirir.
- **Titan / Titan Auth**, kimlik bilgilerini doğrular, mevcut yetkiyi çözümler, çağrı bağlamını yalıtır ve aktarım/yöntem kabulünü zorunlu kılar.
- **Uygulama**, kendi hesap, atama ve kaynak kayıtlarına sahiptir. Kanonik bağdaştırıcısı tutarlı bir veritabanı anlık görüntüsünü okur ve paylaşılan yüklemleri (predicates) kullanır; CLI ve tarayıcı kontrolleri bu yetkiyi tüketir.

Yeniden kullanılabilir bir uygulama izin rolü, yetkilerini her hesaba kopyalamak yerine bir tanıma başvurmalıdır. Sistem sırasını (rank) bu tür tanımlardan ayrı tutun: özel bir rolü yeniden adlandırmak bir servis kimliği veya yönetici katmanı oluşturmamalıdır. Geçerli yetkileri birleştirin (union), ancak geçerli **tüm** oturum politikalarını zorunlu kılın. Eksik atanmış tanımlar, kısıtlamaları sessizce kaldırmak yerine erişimi reddetmelidir.

Hassas atama değişikliklerini mevcut aktör, hedef ve rol tanımlarıyla serileştirin. Yetki devri tavanını doğrulayın ve denetim kaydını aynı [Titan veritabanı işleminde](../titan/modules/database.mdx) onaylayın (commit). Bir form, düzenlediği sürümü veya atamaları taşımalıdır; böylece eşzamanlı değişiklikler başka bir yöneticinin çalışmasının üzerine yazmak yerine çakışma döndürür.

Yenileme token'ı rotasyonu, oturum uzatma ve erişim token'ı düzenleme de tek bir işleme aittir. Bir imzalama veya yetki deposu hatası, sunulan yenileme kimlik bilgisini korumalıdır. Depolar (repositories), işlem/kayıt noktası (savepoint) davranışını Kysera'ya devreden Titan'ın işlem bağlamına katılır; operasyon içinde bağımsız bir işlem başlatmamalıdırlar. Uyumluluk önbelleklerini onaydan (commit) sonra güncelleyin ve yetkilendirme kararlarının dışında tutun.

Bunlar uygulama entegrasyon gereksinimleridir. `shared-session` ön ayarı bir uygulamanın rol atama şemasını, yenileme token'ı deposunu veya düzenleyicisini oluşturmaz.

## Yetkilendirme güncellemesini etkinleştirme {#activate-an-authorization-update}

Denetleyiciyi (controller), yerleşik yürütme sahibini (resident execution owner) ve uygulama çalışma zamanlarını ayrı yapıtlar (artifacts) olarak ele alın. Başarılı bir arka uç devri (handoff) denetleyiciyi günceller; sahip veya bir uygulama tarafından halihazırda yüklenmiş olan kodu değiştirmez. Bir güvenlik dağıtımını tamamlanmış ilan etmeden önce her bir yapıtı inceleyin. Sahibi yeniden başlatmak bir uygulama bakım penceresi gerektirir; `handoffSupported` değerinden kesintisiz bir sahip yükseltmesi anlamı çıkarmayın.

Paylaşılan bir oturum yetkisi için önce uyumlu eklemeli (additive) şema değişikliklerini uygulayın, ardından yetkiyi, tüketicilerini ve hesap yönetimi kullanıcı arayüzünü güncelleyin. Yetki uç noktasını açıkça yapılandırın. Eşzamanlı Netron istemcilerine benzersiz yönlendirme kimlikleri verin; paylaşılan bir tanılama etiketi kimlik değildir. Bir yapıtı başlatmadan önce, önyükleme bağdaştırıcısının ve uygulamanın aynı Titan çalışma zamanını çözümlediğini doğrulayın.

`omnitron access show --json` çıktısını Console **Access** ile karşılaştırın, ancak kimliklerini hesaba katın: yalnızca sahibe özel yerel soket yerel yönetici yetkisi verirken, tarayıcı oturum açmış hesabın rolüne sahiptir. Gerçek token aktarımı üzerinden bir `viewer` ve bir `operator` doğrulayın; buna reddedilen yöntemlere yapılan doğrudan çağrılar da dahildir. Yalnızca bir gezinme öğesini gizlemek izin kontrolü değildir. Test hesabının rolünü bağlıyken değiştirin ve oturum iptalini doğrulayın; kontrol sonrasında geçici hesabı ve oturumlarını kaldırın.

Kod geri alma (rollback) sırasında eklemeli sütunları koruyun. Yeni izin atamaları veya oturum kısıtlamaları kullanıldıktan sonra, bunları yok sayan daha eski bir yapıt şemayı okuyabilse bile güvenli bir geri alma hedefi değildir. Geri yüklemeden önce hem veri uyumluluğunu hem de yetkilendirme semantiğini kontrol edin.

## Token önbelleği {#token-cache}

`shared-session` ön ayarı ve Omnitron daemon'u kimlik doğrulama sonucu önbelleğe almayı devre dışı bırakır. İmza doğrulaması bağımsız olarak önbelleğe alınabilir. Netron, her çağrıdan önce kalıcı token destekli eşleri yeniden doğrular; böylece canlı bir rol değişikliği yeniden bağlanmadan yöntem kapısına ulaşır. Farklı bir uygulama önbelleğe almayı açıkça etkinleştirdiğinde süre sonu (expiry) da önbelleğe alınmış sonuçları sınırlar.

Yetki deposu hataları 503 olarak kalır. Bayat (stale) yetkilendirmeye izin vermezler. Devam eden (in-flight) işlemler kabul edildikleri bağlamı korur; kritik mutasyonlar ek olarak işlem düzeyinde sahiplik ve yetki kontrolleri kullanmalıdır.

## `cnf.fp` üzerinden token bağlama {#token-binding-via-cnffp}

Standart JWT kimlik doğrulamasının bir zayıflığı vardır: çalınan kısa ömürlü bir token süresi dolana kadar çalışır. **`cnf.fp`, JWT'yi bir yenileme zincirine bağlar** — zincir dönerse (rotate) veya iptal edilirse, JWT süresi dolmadan önce bile hemen geçersiz hale gelir.

Nasıl çalışır:

1. Kimlik uygulaması bir yenileme token'ı verir, kimliğini `rtid` olarak kaydeder.
2. Erişim JWT'sini üretirken, JWT taleplerine (claims)
   `cnf.fp = HMAC(secret, rtid)` damgalar.
3. Her arka uç, imzayı + oturumu doğruladıktan sonra ayrıca:
   a. Kanonik yetki anlık görüntüsünden oturumun **şu anda etkin** yenileme token'ı kimliğini arar.
   b. `HMAC(secret, currentRtid)` değerini hesaplar.
   c. `cnf.fp` eşleşmezse → 401 olarak reddeder.

Sonuç: yenileme zinciri dönerse (kullanıcı başka bir yerde oturum açtı) veya iptal edilirse (kullanıcı parolasını değiştirdi), JWT `exp` değerini beklemeden hemen çalışmayı durdurur.

```typescript
import { createSharedSessionAuthManager } from '@omnitron-dev/titan-auth/preset/shared-session';

const authManager = createSharedSessionAuthManager({
  logger,
  jwtService,
  sessionAuthority,
  cnfHmacSecret: process.env.JWT_SECRET,  // typically the same JWT signing key
});
```

HMAC gizli anahtarı geleneksel olarak JWT imzalama anahtarıyla aynıdır — `kid` mekanizması tarafından yönetilen tek bir rotasyon yüzeyi.

## Yenileme token'ı rotasyonu {#refresh-token-rotation}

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

## Çok anahtarlı JWT doğrulaması (kesintisiz rotasyon) {#multi-key-jwt-verification-rotation-without-downtime}

```typescript
import { TitanAuthModule } from '@omnitron-dev/titan-auth';

TitanAuthModule.forRoot({
  algorithm: 'HS256',
  jwtSecret: 'current-key',                  // legacy / fallback
  verificationKeys: {
    'k2025-01': 'older-key-still-valid',
    'k2025-04': 'current-key',
    'k2025-07': 'next-key',
  },
});
```

Düzenlerken JWT başlığında `kid: 'k2025-04'` ayarlayın. Doğrulayıcılar eşleşen anahtarı `kid` ile seçer. Şu adımlarla rotasyon yapın:

1. Yeni bir `kid` altında yeni anahtarı ekleyin.
2. Yeni `kid` ile imzalamaya başlayın (her yerde — koordineli dağıtım).
3. Eski anahtarlı tüm token'ların süresinin dolmasını (`exp`) bekleyin.
4. Eski anahtarı `verificationKeys` içinden kaldırın.

Sıfır kesinti, sıfır zorunlu oturum kapatma.

## RLS bağlam yayılımı {#rls-context-propagation}

Netron kimlik doğrulama yöneticisi, çağrı meta verilerinde `authContext` alanını doldurur; **çağrı sarmalayıcısı (invocation wrapper)** bunu bir kysera RLS kapsamına eşleyerek Postgres politikalarının doğru oturum değişkenlerini görmesini sağlar.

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

Kimliği doğrulanmış bir çağrı, çağrı süresi boyunca RLS bağlamını kurar. Kysera RLS eklentisiyle yapılandırılmış depolar (repositories) bu bağlamı okur. Bu sarmalayıcı, kimlik doğrulama bağlamı olmayan çağrıları uygulamanın genel yöntem ve veritabanı politikalarına iletir.

:::note{title="Bir sarmalayıcı, uygulandığı iki yer"}
`transport/http/server.ts` bunu istek başına uygular. Her soket
aktarımı — WebSocket, TCP, Unix — `CALL` dalında çağrı başına
uygulayan ve aynı biçimde bir meta veri haritası oluşturan
`remote-peer.ts` üzerinden yönlendirir; böylece HTTP'ye göre
yazılmış bir sarmalayıcı değişmeden çalışır.

Yakın zamana kadar yalnızca HTTP yarısı mevcuttu ve WebSocket
üzerinden gelen bir çağrı **RLS bağlamı olmadan** çalışıyordu.
Bu durum açık kalmak yerine kapalı kalarak başarısız oluyordu —
kysera `SELECT` için imkansız bir yüklem verir ve `UPDATE` /
`DELETE` işlemlerinin hiçbir satıra dokunmamasına izin verir —
bu yüzden basitçe boş olan bir gerçek zamanlı sayfa olarak ortaya
çıkıyordu ve uzun süre fark edilmemesinin nedeni de buydu: yanlış
yanıt bir hata yerine veri yokmuş gibi görünüyordu.
:::

## Son kullanıcı RBAC için rol hiyerarşisi desenleri {#role-hierarchy-patterns-for-end-user-rbac}

Uygulamanızın kendi rol sistemi için (yukarıdaki operatör rollerinden ayrı olarak), bir hiyerarşi bildirin ve önceliği kütüphane işlevlerinin yönetmesine izin verin:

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

Merkezi hiyerarşi = özellik bazlı geçici kontrollerin olmaması. Katmanlı görünürlük (arama sonuçları, profil görünümleri) ve katmanlı moderasyon (kimin kimi yasaklayabileceği) bu ilkelerden oluşturulur.

## Anonim ve servisten servise uç noktalar {#anonymous-and-service-to-service-endpoints}

Yöntem başına üç kimlik doğrulama biçimi:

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

Master'dan düğüme giden yol `cluster/mesh-link.ts` ve `cluster/slave-connector.ts` içinde uygulanmıştır. Düğümün kayıtlı SSH bağlantısını kullanarak o düğümün imzalama gizli anahtarını alır, `omnitron` yayıncısı ve `service_role` rolüyle bir HS256 JWT üretir (varsayılan beş dakikalık ömür) ve ardından kalıcı eşin kimliğini doğrular. Her RPC bu kimliğe açıkça izin vermelidir. `CONTROL_PLANE_ROLES` ve `CONTROL_PLANE_READ_ROLES` bu ayrımı yeniden kullanılabilir hale getirir.

Makine kimliği insan rol hiyerarşisinin dışındadır. Hesap yönetimi veya etkileşimli SSH yetkisi vermez. `service_role` ile bir insan hesabı oluşturmayın, bir Console oturumunu makine kimlik bilgisi olarak yeniden kullanmayın veya bir rol derecesinden makine erişimi çıkarımı yapmayın.

## API anahtarı deseni (headless entegrasyonlar için) {#api-key-pattern-for-headless-integrations}

Etkileşimli oturum açma sürecinden geçmemesi gereken CI aracıları, iş ortağı entegrasyonları veya betikli istemciler için:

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

Ardından kimlik doğrulama yöneticinizde hem JWT'yi hem de API anahtarını kabul edin:

```typescript
if (token.startsWith('pk_')) return verifyApiKey(token);
return verifyJwt(token);
```

API anahtarları JWT rollerinden daha dar olan kendi kapsam listelerini taşır; böylece ele geçirilmiş bir anahtar yalnızca ona verdiğiniz kapıları açar.

## TOTP / WebAuthn ikinci faktör {#totp--webauthn-second-factor}

İnsan kullanıcılar (özellikle yöneticiler) için oturum açarken ikinci bir faktör zorunlu kılın:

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

WebAuthn / geçiş anahtarları (passkeys) daha güçlüdür; akış biçimi aynıdır.

Console'da şu anda bir MFA kayıt veya doğrulama akışı yoktur. Saklanan `totpEnabled` / `pgpEnabled` alanları böyle bir akış uygulamaz. `requiresMfa`, zorunlu kılınan bir Titan RPC seçeneği değildir. Gelecekteki bir ikinci faktör kapısı, bir kullanıcı arayüzünün bunu sunabilmesinden önce kanıtı sunucu tarafında doğrulamalı, geçerli oturuma bağlamalı ve paylaşılan yetkilendirme yolunda zorunlu kılmalıdır.

## Eşleştirilmiş bir hesabı kurulum sahibi olarak kurtarma {#installation-owner-recovery}

*Protokol v1 (Omnitron 0.4.17+).* Önceden kaydedilmiş bir kurulum sahibi, uygulama erişimini kaybettikten sonra katılımcı bir uygulamadaki eşleştirilmiş bir hesabın parolasını değiştirebilir. Olağan parola değişikliklerinden farklı olarak, tek başına bir daemon rolü veya yerel Unix soketi bu kimliği doğrulayamaz.

### Bir kurulumu devreye alma {#commissioning-owner-recovery}

1. **Sahip geçiş anahtarını oluşturun:** kullanıcı doğrulamalı bir ES256 geçiş anahtarı oluşturmak ve `id`, `publicKey` (SPKI PEM) ile `userHandle` değerlerini dışa aktarmak için Console HTTPS kaynağı üzerinde `/auth/owner-recovery/enroll` adresini açın. Çevrimdışı Ed25519 devreye alma anahtarını sağlama (provisioning) ana bilgisayarında tutun.
2. **Bildirimi çevrimdışı imzalayın:** değişmez kurulum/sahip/özne kimliklerini, pozitif nesilleri, kesin HTTPS kaynaklarını, denetleyici ve alıcı açık anahtarlarını, dışa aktarılan geçiş anahtarı tanımlayıcısını ve `enrollmentTokenHash` değerini (sahibe gizli olarak verilen rastgele 32 baytlık base64url kayıt belirtecinin küçük harfli SHA-256 özeti) ayarlayın:

   ```bash
   omnitron access sign-owner-recovery manifest.json \
     --key-file offline-key.pem \
     --output signed-manifest.json
   ```

3. **Bağımsız çift depo sağlayın:** bağımsız yedekleme/geri yükleme ilkelerine sahip ayrı `0700` dizinlerinde daemon'a ait iki boş `0600` normal dosya (`databasePath` ve `continuityPath`) oluşturun. SQLite, tek depolu anlık görüntü geri almasını algılamak için her iki dosya genelinde bir geri alma süper günlüğü (rollback super-journal) kullanır.
4. **Denetleyiciyi yapılandırın:** `commissioningPublicKey`, `signingPrivateKey` (PKCS#8 PEM), `databasePath`, `continuityPath` ve `commission` (imzalı bildirim) içeren daemon'a ait `0600` yetki JSON dosyasını yazın ve master'ın `~/.omnitron/config.json` dosyasında `ownerRecovery.authorityFile` ayarını yapın. Slave'ler yetki servisini asla dışa açmaz.
5. **Oturum hâlâ açıkken eşleştirin:** sahip, etkin uygulama oturumundan eşleştirmeyi başlatır, Console üzerinde kayıt belirtecini gönderir ve geçiş anahtarını doğrular. `OmnitronOwnerRecovery.enroll` bir kez **8 adet tek kullanımlık 128-bit çevrimdışı kurtarma kodu** döndürür — bunları kimlik doğrulayıcıdan ayrı bir yerde saklayın. Yetkili servis bekleyen incelemeleri `64` ile sınırlar ve çevrimdışı kod denemelerini 5 dakikada `8` ile kısıtlar.

### Beş adımlı çalışma zamanı kurtarma protokolü {#owner-recovery-runtime-protocol}

1. **Başlatma (Begin):** uygulama arka ucu kimliği doğrulanmış Netron üzerinden `OmnitronOwnerRecovery@1.0.0.begin` yöntemini çağırarak bir niyet özetini ve 5 dakikalık son teslim süresini süresi dolan gizli bir tarayıcı oturumuna bağlar.
2. **Onaylama (Approve):** denetleyicinin kayıtlı HTTPS kaynağında (`/auth/owner-recovery`), sahip WebAuthn doğrulamasını onaylar ve `approve` işlevine bir çevrimdışı kod gönderir; bu işlem kodu atomik olarak harcar ve özne kilidini alır.
3. **Dönüş (Return):** denetleyici kısa ömürlü, tek kullanımlık bir devamlılık belirtecini yalnızca kanıtlayan tarayıcıya verir; tarayıcı da aynı tarayıcı oturum denetimiyle uygulamanın kayıtlı HTTPS geri çağırma adresine geri gönderir.
4. **Talep etme ve uygulama (Claim & apply):** sahip uygulama kaynağında yeni parolayı girer; uygulama etki alanıyla ayrılmış bir izin (grant) almak için `claim` yöntemini çağırır ve `ApplicationOwnerRecovery@1.replaceOwnPassword` işlemini çalıştırarak tek bir işlemde parola doğrulayıcıyı günceller, oturum iptal dönemini (epoch) ilerletir ve imzalı bir alındı (receipt) yazar.
5. **Onay bildirimi / mutabakat (Acknowledge / reconcile):** uygulama imzalı alındıyı `OmnitronOwnerRecovery.acknowledge` yöntemine iletir. `claim` sonrasında bir yanıt kaybolursa, `OmnitronOwnerRecovery.status` ve `cancel` uygulamanın kendi `ApplicationOwnerRecovery@1` servisine karşı yürüteceği imzalı `receipt-query` / `fence` yetkilendirmelerini döndürür (`cancel` yalnızca talep edilmemiş işlemleri kapatır; yeniden denemek tek başına bir işlem kimliğinden yetkiyi yeniden düzenleyemez).

[Uygulama entegrasyonu](../titan/modules/auth.mdx#owner-recovery-protocol) · [Devreye alma ve kurtarma protokolü](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/OWNER-ACCESS-RECOVERY.md)

## WebSocket'lerde kimlik doğrulama {#auth-in-websockets}

WS kimlik doğrulaması yalnızca **yükseltme isteği (upgrade request)** üzerinde doğrulanır:

```typescript
ws.on('upgrade', async (req) => {
  const token = extractBearer(req) ?? extractCookieToken(req);
  if (!token) return ws.reject(401);
  const authCtx = await authManager.verify(token);
  ws.context = authCtx;
});
```

Yükseltme sonrasında Netron kimlik bilgisini gizli olarak saklar ve her çağrıdan önce yetkisini yeniden doğrular. Değişen roller yöntem kapısına ulaşır; iptal edilen veya süresi dolan kimlik bilgileri reddedilir. Kimlik doğrulama bilgileri serileştirilmiş bağlamda asla açığa çıkarılmaz.

Bir soket açıkken belirteç döndürme için: istemci bir `token.expiring-soon` anlık bildirimi alır, belirteci HTTP üzerinden yeniler ve WS bağlantısını yeniden kurar. Uygulama ayrıca açıkça etkinleştirilmiş bir kimlik doğrulama görevini de kullanabilir; yalnızca HTTP çerezi kullanan uygulamalar yerleşik yenileme akışlarını korumalıdır.

## Gizli çalışma zamanı depolaması {#private-runtime-storage}

POSIX sistemlerinde çalışma zamanı dizinleri `0700` ile, durum, yedekleme ve günlük dosyaları ise `0600` ile mühürlenir. Mühürleme işlemi hedefi bir yaprak sembolik bağlantıyı (leaf symlink) izlemeden açar, türünü ve sahibini denetler, o açık dosya üzerindeki izinleri değiştirir ve sonucu doğrular. Paylaşılan sabit bağlantılı (hard-linked) dosyalar ve uyumsuz sahipler reddedilir. Başarısız bir izin değişikliği başarılı bir güvensiz yedekleme değil, bir işlem hatasıdır.

Ana dosya mevcut olmalıdır. İsteğe bağlı SQLite `-wal`/`-shm` yardımcı dosyalarının eksik olmasına izin verilir; diğer erişim hataları yukarı iletilir. Gizli çalışma zamanı dosyalarının yerine sembolik bağlantılar kullanmayın. Bu denetimler POSIX'e özgüdür; Windows dağıtımları eşdeğer bir yalnızca sahip ACL ilkesi gerektirir. Bunlar yazılabilir bir üst dizini ayrıcalıklı bir yerel sürece karşı bir korumalı alana (sandbox) dönüştürmez.

## Denetim günlüğü {#audit-logging}

Daemon, kontrol düzlemi olaylarını `AuditService` aracılığıyla depolar. Geçerli aktarım alanları `action`, `resourceType`, `resourceId` ve `details` şeklindedir; aktör kimliği istek bağlamından gelir. Olayları Console'un **Audit** sayfasından veya `omnitron audit` üzerinden okuyun.

Hesap oluşturma, rol değişiklikleri ve oturum iptali, denetim satırlarını değişiklikle aynı PostgreSQL işlemine yazar. Bir denetim hatası bu işlemleri geri alır. Etkileşimli SSH, ana bilgisayar güveni değişikliklerinden veya oturum açılmadan önce başarılı bir denetim yazımı gerektirir; yaşam döngüsü tamamlanması en iyi çaba (best effort) esasına dayanır. Eski operasyonel yolların birçoğu erişilebilirliği korumak için hâlâ en iyi çaba denetimini kullanır. Bu garantiler farklılık gösterir ve evrensel bir hata durumunda kapanan (fail-closed) denetim ilkesi olarak sunulmamalıdır.

Belirteçler, parolalar, SSH anahtarları, komutlar ve terminal dökümleri yeni hesap/terminal denetim ayrıntılarından hariç tutulur. Veritabanı izi kurcalamaya dayanıklı harici bir arşiv değildir; bu özelliği gerektiren dağıtımların ayrı olarak denetlenen bir denetim hedefine (audit sink) ihtiyacı vardır.

## Anti-desenler {#anti-patterns}

- **Özel HTTP rotalarında RPC yüzeyinden daha zayıf kimlik doğrulama denetimi.** Her iki yoldan da her zaman aynı erişim yüklemini (`assertAccess`, `requireRole`) çağırın.
- **URL'lerde belirteçler.** Proxy günlüklerinde, tarayıcı geçmişinde ve referer başlıklarında görünür. Her zaman `Authorization: Bearer` kullanın.
- **Yüksek değerli işlemlerde `cnf.fp` olmaması.** Okuma API'leri için 15 dakikalık bir JWT uygundur; yıkıcı eylemler için döndürmenin hemen geçersiz kılabilmesi adına belirteç bağlamayı (token-binding) tercih edin.
- **"Dahili" servisler için RLS'yi atlamak.** Dahili çağırıcılar kendi AuthContext bilgilerini taşır; kimlik uygulamasının kendi sorguları bile derinlemesine savunma olarak RLS'den yararlanır.
- **Kapsamsız API anahtarları.** Kapsamı olmayan bir API anahtarı, gizlenmiş tam yetkili bir kimlik bilgisidir. Her zaman bir kapsam listesi zorunlu kılın.
- **Her şey için tek anahtar.** Döndürme ve iptal işlemlerinin ayrıntılı olabilmesi için her entegrasyon için ayrı anahtarlar kullanın.
- **Belirteçleri günlüğe kaydetmek.** Hata ayıklama düzeyinde bile günlüklerdeki JWT'ler, günlüklere erişimi olan herkesin kullanıcıları taklit etmesine olanak tanır. Hatalarda `kid` + `code` kaydedin, asla tam belirteci kaydetmeyin.
- **Durum değiştiren bir uç noktada `allowAnonymous: true`.** Açık olun; salt okunur otomatik keşif sorun değildir, ancak durum yazan her şey kimlik doğrulama gerektirmelidir.

## Ayrıca bakınız {#see-also}

- [Daemon / Kimlik doğrulama akışı](./daemon.md#auth-flow) — daemon'ın kendi kimlik doğrulaması
- [Console erişimi](./access.md) — hesap yönetimi ve geçerli izinler
- [SSH çalışma alanı](./terminal.md) — sabitlenmiş terminaller ve sahiplik
- [Servisler referansı](./services-reference.md) — `OmnitronAuth`, `OmnitronAccess` ve terminal yöntemleri
- [En iyi uygulamalar / Paylaşılan kimlik doğrulama](./best-practices.md#shared-authentication-across-apps)
- [`titan-auth`](../titan/modules/auth.mdx) — JWT modülü referansı
- [`titan-database`](../titan/modules/database.mdx) — RLS eklentisi
