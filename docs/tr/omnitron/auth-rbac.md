---
sidebar_position: 14
id: "tr/omnitron/auth-rbac"
slug: "/tr/docs/omnitron/auth-rbac"
title: "Kimlik Doğrulama ve RBAC"
description: "Kimlik doğrulama, oturumlar, JWT, RBAC rolleri ve RLS bağlamı yayılımı."
locale: "tr"
canonicalId: "omnitron/auth-rbac"
canonicalSha256: "f80ab69ed011be8f"
---

# Kimlik Doğrulama ve RBAC {#auth-rbac}

:::info
Bu sayfa **operatör odaklı** kimlik doğrulama yüzeyini (CLI, web uygulaması, MCP, servisten servise iletişim) kapsar. Çerçeveden bağımsız yetkilendirme yapı taşları (izin dilbilgisi, kullanıcı bazlı geçersiz kılmalar, ABAC koşulları, RLS köprüsü, denetim izi) için [Kimlik Doğrulama ve Yetkilendirme](../auth/index.md) sayfasından başlayın.
:::

Omnitron, kontrol düzleminde insan operatörlerin ve makine kimliklerinin kimliğini doğrular. [Console erişimi](./access.md), web uygulaması ve CLI tarafından paylaşılan uygulanmış hesap yönetimi akışını belgeler. Aşağıdaki son kullanıcı kimliğine ilişkin örnekler uygulama entegrasyon örüntüleridir; ek Console oturum açma yöntemleri değildir.

## Üç kimlik yüzeyi {#three-identity-surfaces}

| Yüzey | Güven kaynağı | Kimlik doğrulama akışı |
| ----- | ------------- | ---------------------- |
| Yerel CLI | İşletim sistemi düzeyinde dosya izni (Unix soketi `0o600`) | Örtük yönetici — JWT gerekmez |
| Web uygulaması / uzak CLI | `OmnitronAuth.signIn` tarafından üretilen JWT | Jeton destekli eş; güncel yetki her çağrıda kontrol edilir |
| Servisten servise (küme, filo, eşitleme) | Kayıtlı SSH bağlantısı üzerinden erişilen düğüme özgü imzalama gizli anahtarı | Kimliği doğrulanmış eş üzerinde kısa ömürlü `service_role` JWT |

Ekosisteminizdeki uygulamalar **dördüncü** bir yüzey ekler — uygulamalarınızdan birine karşı kimlik doğrulaması yapan son kullanıcılar. Önerilen örüntü (üretim referansı tarafından da kullanılan) şudur:

| Yüzeyiniz | Güven kaynağı | Kimlik doğrulama akışı |
| --------- | ------------- | ---------------------- |
| Son kullanıcı HTTP / WS çağrıları | *Sizin* kimlik uygulamanız tarafından üretilen JWT | Dağıtım (fan-out) içindeki her uygulama tarafından doğrulanan aynı JWT |

## Üç RBAC rolü {#three-rbac-roles}

| Rol | Devraldıkları | Yapabilecekleri |
| --- | ------------- | --------------- |
| `viewer` | — | Salt okunur: listeleme / inceleme / durum / metrikler / sağlık / günlükler |
| `operator` | `viewer` | Viewer + yaşam döngüsü: başlatma / durdurma / yeniden başlatma / yeniden yükleme / ölçekleme |
| `admin` | `operator`, `viewer` | Operator + keyfi çalıştırma, SSH, otomasyon, shutdown / reloadConfig / secrets / setMetricsEnabled |

Çoğaltma (replication) alımı ve giden kutusu (outbox) onayları yönetici veya servis yetkisi gerektirir. Operatörler tanılama verilerini inceleyebilir ancak kalıcılık kanıtı oluşturamaz veya kuyruktaki kayıtları serbest bırakamaz.

Yöntemler `VIEWER_ROLES`, `OPERATOR_ROLES` ve `ADMIN_ROLES` aracılığıyla açık rol listeleri bildirir. `@omnitron-dev/access/roles` içindeki paylaşılan hiyerarşi ayrıca hesap ve terminal sınırlarında canlı sorumlu (principal) kontrollerini destekler. Bilinmeyen rollere örtük hiçbir yetki verilmez.

Ana düğümdeki insan jetonu doğrulaması, güncel hesap rolünü PostgreSQL'den okur. Eski bir JWT rol talebi (claim), düşürülmüş bir rolü koruyamaz. `OmnitronAccess.describe()`, kullanıcı arayüzü kataloğunu çalışan servislerin dekoratörlerinden ve Titan yetkilendirme kurallarından türetir. Bkz. [iptal davranışı](./access.md#change-roles-and-revoke-sessions).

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

→ Yöntem bazında tam rol haritası için bkz. [Daemon / RPC yüzeyi](./daemon.md#rpc-surface--omnitrondaemon-service).

## Dağıtılan uygulamalar arasında paylaşılan JWT {#shared-jwt-across-fan-out-apps}

Tek bir kimlik sahibi kullanıcı jetonlarını üretir; her arka uç bunların imzasını doğrular ve güncel oturum ile yetkiler için kimlik sahibine danışır. İmza geçerliliği tek başına güncel yetkiyi kanıtlamaz. İnsan ve servis kimlik bilgilerini açık yayıncı (issuer) denetimi altında tutun ve imzalama kimlik bilgilerini güven sınırına göre yalıtın.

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

## Paylaşılan kimlik doğrulama fabrikası örüntüsü {#shared-auth-factory-pattern}

Paketle birlikte gelen [shared-session ön ayarını](../titan/modules/shared-session.md) kullanın ve uygulama tarafından sahiplenilen bir `sessionAuthority(sessionId, userId)` bağdaştırıcısı sağlayın. Sahip kendi veritabanını doğrudan okur; diğer arka uçlar korunan `SessionAuthority` servisini çağırır. İlke tanımlarını tarayıcı açısından güvenli Access katmanında tutarken, önyükleme (bootstrap) kablolamasını tek bir çalışma alanı paketinde paylaşın.

Kayıt defteri (registry) uyumluluk modu `sessionRedis` ve `sessionLookup` seçeneklerini destekler, ancak önbellek girdilerini asla otomatik olarak geri yüklemez. Önbellek geri yükleme ve iptal işlemleri ortak bir serileştirme protokolü paylaşmalıdır. Bir Redis önbellek isabeti, daha yeni bir veritabanı iptalinin veya izin düzenlemesinin yayıldığını kanıtlamaz.

## Yinelenen ilke motorları olmadan uygulama yetkisi {#application-authority-without-duplicate-policy-engines}

Üç sorumluluğu birbirinden ayrı tutun:

- **Access** izin anahtarlarını, sistem rolü hiyerarşisini ve oturum ilkelerini değerlendirir.
- **Titan / Titan Auth** kimlik bilgilerini doğrular, güncel yetkiyi çözümler, çağrı bağlamını yalıtır ve aktarım/yöntem kabulünü uygular.
- **Uygulama** kendi hesap, atama ve kaynak kayıtlarının sahibidir. Kanonik bağdaştırıcısı tutarlı bir veritabanı anlık görüntüsü okur ve paylaşılan yüklemleri (predicates) kullanır; CLI ve tarayıcı denetimleri bu yetkiyi tüketir.

Yeniden kullanılabilir bir uygulama izin rolü, yetkilerini her hesaba kopyalamak yerine bir tanıma başvurmalıdır. Sistem rütbesini bu tür tanımlardan ayrı tutun: özel bir rolü yeniden adlandırmak bir servis kimliği veya yönetici katmanı oluşturmamalıdır. Uygulanabilir yetkilerin birleşimini alın, ancak geçerli **tüm** oturum ilkelerini zorunlu kılın. Eksik atanmış tanımlar, kısıtlamaları sessizce kaldırmak yerine erişimi reddetmelidir.

Hassas atama değişikliklerini mevcut aktör, hedef ve rol tanımlarıyla birlikte sıraya koyun. Yetki devri üst sınırını doğrulayın ve denetim kaydını aynı [Titan veritabanı işlemi (transaction)](../titan/modules/database.mdx) içinde onaylayın (commit). Bir form, düzenlediği sürümü veya atamaları taşımalıdır; böylece eşzamanlı değişiklikler başka bir yöneticinin çalışmasının üzerine yazmak yerine çakışma döndürür.

Yenileme jetonu (refresh-token) döndürme, oturum uzatma ve erişim jetonu (access-token) üretme işlemleri de tek bir işlem (transaction) içinde yer almalıdır. İmzalama veya yetki deposu hatası durumunda sunulan yenileme kimlik bilgisi korunmalıdır. Depolar (repositories), işlem/kayıt noktası (transaction/savepoint) davranışını Kysera'ya devreden Titan işlem bağlamına katılır; işlem içinde bağımsız bir işlem başlatmamalıdırlar. Uyumluluk önbelleklerini onaydan (commit) sonra güncelleyin ve bunları yetkilendirme kararlarının dışında tutun.

Bunlar uygulama entegrasyonu gereksinimleridir. Paylaşılan oturum ön ayarı bir uygulamanın rol atama şemasını, yenileme jetonu deposunu veya düzenleyicisini oluşturmaz.

## Yetkilendirme güncellemesini etkinleştirme {#activate-an-authorization-update}

Denetleyiciyi (controller), yerleşik yürütme sahibini (resident execution owner) ve uygulama çalışma zamanlarını ayrı yapılar (artifacts) olarak ele alın. Başarılı bir arka uç devri (handoff) denetleyiciyi günceller; sahip veya bir uygulama tarafından halihazırda yüklenmiş kodu değiştirmez. Bir güvenlik dağıtımının tamamlandığını ilan etmeden önce her bir yapıyı inceleyin. Sahibin yeniden başlatılması bir uygulama bakım penceresi gerektirir; `handoffSupported` değerinden kesintisiz bir sahip yükseltmesi çıkarımı yapmayın.

Paylaşılan bir oturum yetkisi için önce uyumlu eklemeli (additive) şema değişikliklerini uygulayın, ardından yetkiyi, tüketicilerini ve hesap yönetimi arayüzünü güncelleyin. Yetki uç noktasını açıkça yapılandırın. Eşzamanlı Netron istemcilerine benzersiz yönlendirme kimlikleri verin; paylaşılan bir tanılama etiketi bir kimlik değildir. Bir yapıyı başlatmadan önce, önyükleme bağdaştırıcısının ve uygulamasının aynı Titan çalışma zamanını çözümlediğini doğrulayın.

`omnitron access show --json` çıktısını Console **Access** ile karşılaştırın, ancak kimliklerini hesaba katın: yalnızca sahibe açık yerel soket yerel yönetici yetkisi verirken, tarayıcı oturum açmış hesabın rolüne sahiptir. Bir viewer ve bir operator rolünü, reddedilen yöntemlere yapılan doğrudan çağrılar da dahil olmak üzere gerçek jeton aktarımı üzerinden doğrulayın. Yalnızca bir gezinme öğesini gizlemek bir izin kontrolü değildir. Bağlıyken test hesabının rolünü değiştirin ve oturum iptalini doğrulayın; kontrolden sonra geçici hesabı ve oturumlarını kaldırın.

Kod geri alma (rollback) sırasında eklemeli sütunları koruyun. Yeni izin atamaları veya oturum kısıtlamaları bir kez kullanıldıktan sonra, şemayı okuyabilse bile bunları yok sayan daha eski bir yapı güvenli bir geri alma hedefi değildir. Geri yüklemeden önce hem veri uyumluluğunu hem de yetkilendirme anlamını kontrol edin.

## Jeton önbelleği {#token-cache}

Paylaşılan oturum ön ayarı ve Omnitron daemon'u kimlik doğrulama sonucu önbelleğe almayı devre dışı bırakır. İmza doğrulaması bağımsız olarak önbelleğe alınabilir. Netron, kalıcı jeton destekli eşleri her çağrıdan önce yeniden doğrular; bu nedenle canlı bir rol değişikliği yeniden bağlanmaya gerek kalmadan yöntem kapısına ulaşır. Farklı bir uygulama önbelleğe almayı açıkça etkinleştirdiğinde, süre sonu (expiry) da önbelleğe alınmış sonuçları sınırlar.

Yetki deposu hataları 503 olarak kalır. Bayat (stale) yetkilendirmeye izin vermezler. Devam eden (in-flight) işlemler kabul edildikleri bağlamı korur; kritik değişiklikler ek olarak işlem (transaction) düzeyinde sahiplik ve yetki kontrolleri kullanmalıdır.

## `cnf.fp` üzerinden jeton bağlama {#token-binding-via-cnffp}

Standart JWT kimlik doğrulamasının tek bir zayıflığı vardır: çalınan kısa ömürlü bir jeton süresi dolana kadar çalışır. **`cnf.fp`, JWT'yi bir yenileme zincirine bağlar** — zincir döndürülür veya iptal edilirse, JWT süresi dolmadan bile anında geçersiz hale gelir.

Nasıl çalışır:

1. Kimlik uygulaması bir yenileme jetonu üretir ve `rtid` kimliğini kaydeder.
2. Erişim JWT'sini üretirken, JWT taleplerine (claims) `cnf.fp = HMAC(secret, rtid)` değerini damgalar.
3. Her arka uç, imza + oturumu doğruladıktan sonra ayrıca:
   a. Kanonik yetki anlık görüntüsünden oturumun **şu anda etkin** olan yenileme jetonu kimliğini arar.
   b. `HMAC(secret, currentRtid)` değerini hesaplar.
   c. `cnf.fp` eşleşmezse → 401 ile reddeder.

Sonuç: yenileme zinciri döndürülürse (kullanıcı başka bir yerden oturum açtıysa) veya iptal edilirse (kullanıcı parolasını değiştirdiyse), JWT `exp` süresini beklemeden anında çalışmayı durdurur.

```typescript
createJwtAuthManager({
  // ...
  cnfHmacSecret: process.env.JWT_SECRET,  // typically the same JWT signing key
});
```

HMAC gizli anahtarı geleneksel olarak JWT imzalama anahtarıyla aynıdır — `kid` mekanizması tarafından yönetilen tek bir döndürme yüzeyi.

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

Yenileme jetonları **tek kullanımlıktır** — `rtid_N` kullanıldığında geçersiz kılınır ve `rtid_N+1` üretilir. Eski bir yenileme jetonunun yeniden kullanılması, jeton hırsızlığının güçlü bir işaretidir.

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

Üretim sırasında JWT başlığında `kid: 'k2025-04'` ayarlayın. Doğrulayıcılar eşleşen anahtarı `kid` değerine göre seçer. Döndürme adımları:

1. Yeni anahtarı yeni bir `kid` altında ekleyin.
2. Yeni `kid` ile imzalamaya başlayın (her yerde — eşgüdümlü dağıtım).
3. Eski anahtarlı tüm jetonların süresinin dolmasını (`exp`) bekleyin.
4. Eski anahtarı `verificationKeys` içinden kaldırın.

Sıfır kesinti, sıfır zorunlu oturum kapatma.

## RLS bağlamı yayılımı {#rls-context-propagation}

Netron kimlik doğrulama yöneticisi, çağrı üst verilerinde `authContext` alanını doldurur; **çağrı sarmalayıcısı (invocation wrapper)** bunu bir kysera RLS kapsamına eşler, böylece Postgres ilkeleri doğru oturum değişkenlerini görür.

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

Kimliği doğrulanmış bir çağrı, çağrı süresi boyunca kendi RLS bağlamını kurar. Kysera RLS eklentisiyle yapılandırılmış depolar (repositories) bu bağlamı okur. Bu sarmalayıcı, kimlik doğrulama bağlamı olmayan çağrıları uygulamanın herkese açık yöntem ve veritabanı ilkelerine iletir.

:::note{title="Tek sarmalayıcı, uygulayan iki yer"}
`transport/http/server.ts` bunu istek başına uygular. Her soket aktarımı — WebSocket, TCP, Unix — `remote-peer.ts` üzerinden dağıtım yapar; bu dosya da `CALL` dalında çağrı başına bunu uygular ve aynı biçimde bir üst veri haritası oluşturur; böylece HTTP için yazılmış bir sarmalayıcı hiç değiştirilmeden çalışır.

Yakın zamana kadar yalnızca HTTP yarısı mevcuttu ve WebSocket üzerinden gelen bir çağrı **RLS bağlamı olmadan** çalışıyordu. Bu durum açık değil kapalı başarısız oluyordu — kysera `SELECT` sorgusuna imkansız bir yüklem veriyor ve `UPDATE` / `DELETE` işlemlerinin hiçbir satıra dokunmamasına neden oluyordu — dolayısıyla bu sorun yalnızca boş görünen bir gerçek zamanlı sayfa olarak ortaya çıktı ve bu yüzden uzun süre fark edilmedi: yanlış yanıt bir hata yerine veri yokmuş gibi görünüyordu.
:::

## Son kullanıcı RBAC için rol hiyerarşisi örüntüleri {#role-hierarchy-patterns-for-end-user-rbac}

Uygulamanızın kendi rol sistemi için (yukarıdaki operatör rollerinden ayrı olarak), bir hiyerarşi tanımlayın ve öncelik sırasını kütüphane işlevlerinin yönetmesine izin verin:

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

Merkezileştirilmiş hiyerarşi = özellik başına özel (ad-hoc) kontrollerin olmaması. Kademeli görünürlük (arama sonuçları, profil görünümleri) ve kademeli moderasyon (kimin kimi yasaklayabileceği) bu yapı taşlarından oluşturulur.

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

Master'dan düğüme giden yol `cluster/mesh-link.ts` ve `cluster/slave-connector.ts` içinde uygulanmıştır. Düğümün imzalama gizli anahtarını almak için düğümün kayıtlı SSH bağlantısını kullanır, `omnitron` yayıncısı ve `service_role` rolüyle (varsayılan beş dakikalık yaşam süresi) bir HS256 JWT üretir ve ardından kalıcı eşi doğrular. Her RPC'nin bu kimliğe açıkça izin vermesi gerekir. `CONTROL_PLANE_ROLES` ve `CONTROL_PLANE_READ_ROLES` bu ayrımı yeniden kullanılabilir hale getirir.

Makine kimliği insan rol hiyerarşisinin dışındadır. Hesap yönetimi veya etkileşimli SSH yetkisi vermez. `service_role` ile bir insan hesabı oluşturmayın, bir Console oturumunu makine kimlik bilgisi olarak yeniden kullanmayın veya rol derecesinden makine erişimi çıkarmayın.

## API anahtarı deseni (arayüzsüz entegrasyonlar için) {#api-key-pattern-for-headless-integrations}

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

Ardından kimlik doğrulama yöneticinizde JWT veya API anahtarından birini kabul edin:

```typescript
if (token.startsWith('pk_')) return verifyApiKey(token);
return verifyJwt(token);
```

API anahtarları, JWT rollerinden daha dar olan kendi kapsam listelerini taşır — böylece ele geçirilen bir anahtar yalnızca ona verdiğiniz kapıları açar.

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

WebAuthn / geçiş anahtarları daha güçlüdür; akış biçimi aynıdır.

Console'da şu anda MFA kaydı veya doğrulama akışı yoktur. Saklanan `totpEnabled` / `pgpEnabled` alanları böyle bir akış uygulamaz. `requiresMfa`, zorunlu kılınan bir Titan RPC seçeneği değildir. Gelecekteki bir ikinci faktör kapısının, bir kullanıcı arayüzü bunu duyurabilmeden önce kanıtı sunucu tarafında doğrulaması, geçerli oturuma bağlaması ve paylaşılan yetkilendirme yolunda zorunlu kılması gerekir.

## Eşleştirilmiş bir hesabı kurulum sahibi olarak kurtarma {#installation-owner-recovery}

*Protokol v1 (Omnitron 0.4.17+).* Önceden kaydedilmiş bir kurulum sahibi, uygulama erişimini kaybettikten sonra katılımcı bir uygulamadaki eşleştirilmiş hesabın parolasını değiştirebilir. Olağan parola değişikliklerinden farklı olarak, tek başına bir daemon rolü veya yerel Unix soketi bu kimliği doğrulayamaz.

### Kurulumu devreye alma {#commissioning-owner-recovery}

1. **Sahip geçiş anahtarını oluşturun:** Kullanıcı doğrulamalı bir ES256 geçiş anahtarı oluşturmak için Console HTTPS kaynağında `/auth/owner-recovery/enroll` yolunu açın ve `id`, `publicKey` (SPKI PEM) ile `userHandle` değerlerini dışa aktarın. Çevrimdışı Ed25519 devreye alma anahtarını sağlama ana bilgisayarında (provisioning host) saklayın.
2. **Bildirimi çevrimdışı imzalayın:** Değiştirilemez kurulum/sahip/özne kimliklerini, pozitif nesil (generation) değerlerini, tam HTTPS kaynaklarını, denetleyici ve alıcı açık anahtarlarını, dışa aktarılan geçiş anahtarı tanımlayıcısını ve `enrollmentTokenHash` değerini (sahibe gizlice verilen rastgele 32 baytlık base64url kayıt belirtecinin küçük harfli SHA-256 özeti) ayarlayın:

   ```bash
   omnitron access sign-owner-recovery manifest.json \
     --key-file offline-key.pem \
     --output signed-manifest.json
   ```

3. **Bağımsız çift depo sağlayın:** Bağımsız yedekleme/geri yükleme politikalarına sahip ayrı `0700` dizinlerinde, daemon'a ait iki boş `0600` normal dosya (`databasePath` ve `continuityPath`) oluşturun. SQLite, tek depolu anlık görüntü geri alımını tespit etmek için her iki dosya genelinde bir geri alma süper günlüğü (rollback super-journal) kullanır.
4. **Denetleyiciyi yapılandırın:** `commissioningPublicKey`, `signingPrivateKey` (PKCS#8 PEM), `databasePath`, `continuityPath` ve `commission` (imzalanmış bildirim) alanlarını içeren, daemon'a ait `0600` izinli bir yetki JSON dosyası yazın ve master'ın `~/.omnitron/config.json` dosyasında `ownerRecovery.authorityFile` ayarını yapın. Slave'ler yetki servisini hiçbir zaman dışa açmaz.
5. **Oturum hâlâ açıkken eşleştirin:** Sahip, etkin uygulama oturumundan eşleştirmeyi başlatır, kayıt belirtecini Console'da gönderir ve geçiş anahtarını doğrular. `OmnitronOwnerRecovery.enroll`, bir defaya mahsus **8 adet tek kullanımlık 128 bit çevrimdışı kurtarma kodu** döndürür — bunları kimlik doğrulayıcıdan ayrı bir yerde saklayın. Yetkili servis bekleyen incelemeleri `64` ile sınırlar ve çevrimdışı kod denemelerini 5 dakikada `8` ile kısıtlar.

### Beş adımlı çalışma zamanı kurtarma protokolü {#owner-recovery-runtime-protocol}

1. **Başlatma (Begin):** Uygulama arka ucu, kimliği doğrulanmış Netron üzerinden `OmnitronOwnerRecovery@1.0.0.begin` çağrısını yaparak bir niyet özetini ve 5 dakikalık son süreyi süresi dolan özel bir tarayıcı oturumuna bağlar.
2. **Onaylama (Approve):** Denetleyicinin kayıtlı HTTPS kaynağında (`/auth/owner-recovery`) sahip, WebAuthn doğrulamasını (assertion) teyit eder ve `approve` yöntemine bir çevrimdışı kod göndererek kodu atomik olarak harcar ve özne kilidini alır.
3. **Dönüş (Return):** Denetleyici, yalnızca kanıtı sunan tarayıcıya kısa ömürlü, tek kullanımlık bir devam belirteci verir; tarayıcı da aynı tarayıcı oturum kontrolüyle uygulamanın kayıtlı HTTPS geri çağırımına POST isteği gönderir.
4. **Talep etme ve uygulama (Claim & apply):** Sahip, uygulama kaynağında yeni parolayı girer; uygulama, etki alanından ayrılmış bir izin almak için `claim` çağrısı yapar ve `ApplicationOwnerRecovery@1.replaceOwnPassword` yöntemini çalıştırarak tek bir işlemde parola doğrulayıcısını günceller, oturum iptal dönemini (epoch) ilerletir ve imzalı bir alındı yazar.
5. **Alındı bildirme / uzlaştırma (Acknowledge / reconcile):** Uygulama, imzalı alındıyı `OmnitronOwnerRecovery.acknowledge` yöntemine iletir. `claim` sonrasında bir yanıt kaybolursa, `OmnitronOwnerRecovery.status` ve `cancel`, uygulamanın kendi `ApplicationOwnerRecovery@1` servisine karşı yürüteceği imzalı `receipt-query` / `fence` yetkilendirmelerini döndürür (`cancel` yalnızca talep edilmemiş işlemleri kapatır; yeniden deneme tek başına bir işlem kimliğinden yetkiyi yeniden düzenleyemez).

[Uygulama entegrasyonu](../titan/modules/auth.mdx#owner-recovery-protocol) · [Devreye alma ve kurtarma protokolü](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/OWNER-ACCESS-RECOVERY.md)

## WebSocket'lerde kimlik doğrulama {#auth-in-websockets}

WS kimlik doğrulaması yalnızca **yükseltme (upgrade) isteğinde** doğrulanır:

```typescript
ws.on('upgrade', async (req) => {
  const token = extractBearer(req) ?? extractCookieToken(req);
  if (!token) return ws.reject(401);
  const authCtx = await authManager.verify(token);
  ws.context = authCtx;
});
```

Yükseltme sonrasında Netron kimlik bilgisini gizli olarak saklar ve her çağrıdan önce yetkisini yeniden doğrular. Değişen roller yöntem kapısına ulaşır; iptal edilmiş veya süresi dolmuş kimlik bilgileri reddedilir. Kimlik doğrulama bilgileri serileştirilmiş bağlamda hiçbir zaman açığa çıkarılmaz.

Bir soket açıkken belirteç yenileme (rotation) için: istemci bir `token.expiring-soon` bildirimi alır, belirteci HTTP üzerinden yeniler ve WS bağlantısını yeniden kurar. Uygulama ayrıca açıkça etkinleştirilmiş bir kimlik doğrulama görevi de kullanabilir; yalnızca HTTP çerezi kullanan uygulamalar mevcut yenileme akışlarını korumalıdır.

## Özel çalışma zamanı depolaması {#private-runtime-storage}

POSIX sistemlerinde çalışma zamanı dizinleri `0700`, durum, yedek ve günlük dosyaları ise `0600` izinleriyle mühürlenir. Mühürleme, bir yaprak sembolik bağlantıyı izlemeden hedefi açar, türünü ve sahibini denetler, bu açık dosya üzerinde izinleri değiştirir ve sonucu doğrular. Paylaşılan sabit bağlantılı (hard-linked) dosyalar ve uyumsuz sahipler reddedilir. Başarısız bir izin değişikliği, güvenli olmayan başarılı bir yedekleme değil, bir işlem hatasıdır.

Ana dosyanın mevcut olması gerekir. İsteğe bağlı SQLite `-wal`/`-shm` yardımcı dosyalarının eksik olmasına izin verilir; diğer erişim hataları yukarı iletilir. Özel çalışma zamanı dosyalarının yerine sembolik bağlantılar kullanmayın. Bu denetimler POSIX'e özgüdür; Windows dağıtımları yalnızca sahibe özel eşdeğer bir ACL politikası gerektirir. Bunlar, yazılabilir bir üst dizini ayrıcalıklı bir yerel sürece karşı korumalı bir alana (sandbox) dönüştürmez.

## Denetim günlüğü {#audit-logging}

Daemon, kontrol düzlemi olaylarını `AuditService` aracılığıyla saklar. Mevcut aktarım alanları `action`, `resourceType`, `resourceId` ve `details`'dır; aktör kimliği istek bağlamından gelir. Olayları Console'un **Audit** sayfasından veya `omnitron audit` komutuyla okuyun.

Hesap oluşturma, rol değişiklikleri ve oturum iptali, denetim satırlarını değişiklikle aynı PostgreSQL işlemi (transaction) içinde yazar. Bir denetim hatası bunları geri alır. Etkileşimli SSH, ana bilgisayar güveni değişikliklerinden veya oturum açılmasından önce başarılı bir denetim yazımı gerektirir; yaşam döngüsü tamamlanması en iyi çaba (best-effort) esasına dayanır. Birçok eski operasyonel yol, erişilebilirliği korumak için hâlâ en iyi çaba denetimini kullanır. Bu garantiler farklılık gösterir ve evrensel bir hata durumunda kapanan (fail-closed) denetim politikası olarak sunulmamalıdır.

Belirteçler, parolalar, SSH anahtarları, komutlar ve terminal dökümleri yeni hesap/terminal denetim ayrıntılarının dışında tutulur. Veritabanı kaydı kurcalamaya karşı kanıtlanabilir harici bir arşiv değildir; bu özelliği gerektiren dağıtımlar ayrı olarak denetlenen bir denetim alıcısına (audit sink) ihtiyaç duyar.

## Kaçınılması gereken desenler {#anti-patterns}

- **Özel HTTP rotalarında RPC yüzeyinden daha zayıf kimlik doğrulama denetimi.** Her iki yoldan da daima aynı erişim koşulunu (`assertAccess`, `requireRole`) çağırın.
- **URL'lerde belirteç kullanımı.** Proxy günlüklerinde, tarayıcı geçmişinde ve referer başlıklarında görünürler. Her zaman `Authorization: Bearer` kullanın.
- **Yüksek değerli işlemlerde `cnf.fp` olmaması.** Okuma API'leri için 15 dakikalık bir JWT uygundur; yıkıcı eylemler için, yenilemenin (rotation) anında geçersiz kılması adına belirteç bağlamayı tercih edin.
- **"Dahili" servisler için RLS'yi atlama.** Dahili çağrıcılar kendi AuthContext'lerini taşır; kimlik uygulamasının kendi sorguları bile derinlemesine savunma olarak RLS'den yararlanır.
- **Kapsamsız API anahtarları.** Kapsamı olmayan bir API anahtarı, gizlenmiş tam yetkili bir kimlik bilgisidir. Her zaman bir kapsam listesi zorunlu kılın.
- **Her şey için tek anahtar.** Yenileme / iptal işlemlerinin ayrıntılı olabilmesi için her entegrasyon için ayrı anahtarlar kullanın.
- **Belirteçleri günlüğe kaydetme.** Hata ayıklama (debug) düzeyinde bile günlüklerdeki JWT'ler, günlüklere erişimi olan herkesin kullanıcıları taklit etmesine olanak tanır. Hatalarda `kid` + `code` değerlerini günlüğe yazın, tam belirteci asla yazmayın.
- **Durum değiştiren bir uç noktada `allowAnonymous: true`.** Açık olun; salt okunur otomatik keşif uygundur, ancak durum yazan her şey kimlik doğrulama gerektirmelidir.

## Ayrıca bakınız {#see-also}

- [Daemon / Kimlik doğrulama akışı](./daemon.md#auth-flow) — daemon'ın kendi kimlik doğrulaması
- [Console erişimi](./access.md) — hesap yönetimi ve etkin izinler
- [SSH çalışma alanı](./terminal.md) — sabitlenmiş terminaller ve sahiplik
- [Servisler referansı](./services-reference.md) — `OmnitronAuth`, `OmnitronAccess` ve terminal yöntemleri
- [En iyi uygulamalar / Paylaşılan kimlik doğrulama](./best-practices.md#shared-authentication-across-apps)
- [`titan-auth`](../titan/modules/auth.mdx) — JWT modülü referansı
- [`titan-database`](../titan/modules/database.mdx) — RLS eklentisi
