---
id: "tr/auth/access-policy"
slug: "/tr/docs/auth/access-policy"
title: "Paylaşılan erişim politikası"
description: "Sağlayıcılar, sunucular ve arayüzler tarafından paylaşılan küçük ve taşınabilir roller ile izinler."
locale: "tr"
canonicalId: "auth/access-policy"
canonicalSha256: "b823d8583659c913"
---

# Paylaşılan erişim politikası {#shared-access-policy}

`@omnitron-dev/access`, bağımlılığı olmayan ve kullanıma hazır politika çekirdeğidir.
Tarayıcılarda, sunucularda ve worker'larda çalışır. Kendi rol sözlüğünüzü ve izin
kataloğunuzu kullanabilir veya isteğe bağlı platform ön ayarını içe aktarabilirsiniz.
Kimlik doğrulama, kalıcılık, kaynak sahipliği ve altyapı ayrı seçimler olarak kalır.

[Omnitron paket kayıt defterinden](../getting-started/package-registry.md) kurun:

```bash
pnpm add @omnitron-dev/access
```

## Tam olarak ihtiyacınız olanı seçin {#choose-exactly-what-you-need}

| Giriş noktası | İçerik |
| --- | --- |
| `@omnitron-dev/access` | Rol fabrikası ve izin ilkelleri |
| `@omnitron-dev/access/roles` | `createRoleHierarchy`, `RoleDefinition`, `RoleHierarchy` |
| `@omnitron-dev/access/permissions` | Eşleştirme, derlenmiş kontroller, katalog yardımcıları ve tipler |
| `@omnitron-dev/access/platform` | İsteğe bağlı `user` → `superadmin` ön ayarı |
| `@omnitron-dev/access/session-policy` | `evaluateSessionPolicy`, `SessionPolicy`, `SessionFacts`, `SessionPolicyDecision` |
| `@omnitron-dev/titan-auth/access` | Çekirdek ve platform ön ayarı için uyumluluk cephesi |

Paket, `sideEffects: false` ayarıyla ESM ve tip bildirimlerini sunar. Herhangi bir
Node yerleşik modülü, JWT kütüphanesi, Titan konteyneri, React veya ağ istemcisi
içe aktarmaz. Hem dar kapsamlı içe aktarmalar hem de kökten yapılan adlandırılmış
içe aktarma tree shaking'i destekler. İzin yardımcılarını içe aktarmak platform
hiyerarşisini oluşturmaz.

## Rol politikası tanımlayın {#define-a-role-policy}

```ts
import { createRoleHierarchy } from '@omnitron-dev/access/roles';

export const rolePolicy = createRoleHierarchy({
  reader: { level: 0 },
  author: { level: 10, inherits: ['reader'] },
  reviewer: { level: 20, inherits: ['reader'] },
  editor: { level: 30, inherits: ['author', 'reviewer'] },
  owner: { level: 40, inherits: ['editor'], assignable: false },
});

rolePolicy.expandRoles('reviewer'); // ['reader', 'reviewer']
rolePolicy.canSeeRole(['editor'], 'editor'); // true: visible peers
rolePolicy.canModerateRole(['editor'], 'editor'); // false: strictly higher rank required
rolePolicy.assignableRolesFor(['owner'], ['reader', 'editor', 'owner']);
// ['reader', 'editor']; nonassignable roles stay out of selection lists
```

Sıra ve kalıtım farklı soruları yanıtlar. `level` görünürlüğü, moderasyonu ve
atamayı sıralar. `inherits` yetenekleri açıkça ekler. Bir incelemeci (reviewer),
yazara göre daha yüksek bir sıraya sahiptir ancak yazarlık yetkisini devralmaz.
Eşit sıradaki araştırma ve müşteri rolleri bağımsız kalabilir. Kalıtım döngüsüz
(acyclic) olmalıdır; bilinmeyen üst roller, geçersiz sıralar ve boş tanımlar
oluşturma sırasında başarısız olur.

Tanımlar kopyalanır ve genişletmeler önceden hesaplanır. Döndürülen diziler
politikayı değiştiremez. Bağımsız uygulamalar, genel yapılandırma veya paylaşılan
durum olmadan rol adlarını yeniden kullanabilir.

| İşlem | Sözleşme |
| --- | --- |
| `rolePriority(role)` | Bilinen sıra; bilinmeyen, null veya undefined için `-1` |
| `effectiveLevel(roles)` | Tanınan en yüksek sıra; hiçbiri yoksa `-1` |
| `canSeeRole(actorRoles, targetRole)` | Aktörün sırasında veya altında yer alan bilinen hedef |
| `canModerateRole(actorRoles, targetRole)` | Aktörün sırasının kesinlikle altında yer alan bilinen hedef |
| `visibleRolesFor(actorRoles, candidates)` | Görünürlüğü kullanarak adayları filtreler |
| `assignableRolesFor(actorRoles, candidates, currentRole?)` | Sıra dahilindeki bilinen, atanabilir adaylar; sağlanan mevcut rolü hariç tutar |
| `expandRoles(role)` / `expandRoleSet(roles)` | Kararlı, tekilleştirilmiş kalıtım genişletmesi |
| `priorities` | SQL üretimi gibi bağdaştırıcılar için dondurulmuş, prototipsiz arama tablosu |

Bilinmeyen roller hiçbir zaman görünürlük, moderasyon veya atama hedefi haline
gelmez. Genişletme, bağımsız rollere sahip uygulamalar için bilinmeyen hak
taleplerini (claim) korur; bir dizeyi korumak onun yetkisini oluşturmaz. Politikayı
çağırmadan önce temel varlığın (principal) kimliğini doğrulayın ve kalıcı
yetkileri kataloğunuza göre doğrulayın.

## İzin kataloğunu paylaşın {#share-a-permission-catalog}

```ts
import {
  definePermission, isValidPermissionKey, createPermissionChecker, resolvePermissions,
} from '@omnitron-dev/access/permissions';

export const catalog = [
  definePermission('workspace.documents.read', 'workspace', 'documents', 'content',
    'Read documents', 'Read documents in the current workspace'),
  definePermission('workspace.documents.edit', 'workspace', 'documents', 'content',
    'Edit documents', 'Change documents in the current workspace', 'high'),
];

isValidPermissionKey('workspace.documents.*', catalog); // true
const allows = createPermissionChecker(['workspace.documents.*'], 'explicit');
allows('workspace.documents.edit'); // true
resolvePermissions(['workspace.documents.*'], catalog, 'explicit');
// ['workspace.documents.read', 'workspace.documents.edit']
```

`PermissionDefinition<Scope>` bir uygulamanın kapsam sözlüğünü korur. `domain`,
`category`, `label`, `description` ve `risk` yönetim arayüzlerini destekler;
eşleştirmeyi değiştirmezler. Yeni bir yetkiyi doğrulamadan önce kataloğu ilgili
kapsamla sınırlandırın. `*` doğrulayıcı tarafından kabul edilir, bu nedenle onu
kimin devredebileceğini ayrı olarak zorunlu kılın.

## Eşleştirme semantiğini açıkça seçin {#select-matching-semantics-explicitly}

| Yetki → gereken | `explicit` | `hierarchical` (varsayılan) |
| --- | --- | --- |
| `documents.read` → `documents.read` | true | true |
| `documents` → `documents.read` | false | true |
| `documents.*` → `documents.read` | true | true |
| `documents.*` → `documents` | false | false |
| `documents.*` → `documents.` | true, aktarım uyumluluğu | false |
| `document` → `documents.read` | false | false |
| `research` → `research:read` | false | false |
| `*` → herhangi bir anahtar | true | true |

Noktalar hiyerarşiyi tanımlar; iki nokta üst üste ise düz karakterdir. Genel bir
glob veya regex dili yoktur. Yalnızca tam `*` ve sonek `.*` joker karakter anlamına
sahiptir. Bir uygulamanın kataloğunda doğrulanmış, boş olmayan somut anahtarları
tercih edin.

`permissionGrants` tek bir yetkiyi karşılaştırır. `hasPermission` gereken tek bir
anahtar için bir listeyi tarar. `createPermissionChecker` yetkilerin anlık
görüntüsünü bir kez alır, tam Set araması kullanır ve gereken anahtarın nokta
sınırlarını yoklar. Bu nedenle tekrarlanan kontroller her yetkiyi taramaz. Temel
varlığı veya yetkileri değiştirdikten sonra denetleyiciyi yeniden oluşturun;
istekler arasında genel bir denetleyici tutmayın.

`hasAllPermissions` ve `hasAnyPermission` çağrı başına bir kez derlenir. Boş
gereksinimler all-of koşulunu karşılar ve any-of koşulunda başarısız olur.
`resolvePermissions` tanınan etkin anahtarları katalog sırasıyla döndürür.
`expandWildcards` bir uyumluluk yardımcısıdır: joker karakterleri genişletir
ancak kayıtlı olmayanlar da dahil olmak üzere somut yetkileri olduğu gibi korur.

## Kimlik doğrulama ve yaptırımı birleştirin {#compose-authentication-and-enforcement}

- Opak oturumlarda hesabı ve yetkileri oturum bağdaştırıcınızdan yükleyin,
  ardından saf politikayı değerlendirin. JWT ve Titan Auth gerekli değildir.
- [shared-session ön ayarıyla](../titan/modules/shared-session.md) birlikte
  `roleExpander: rolePolicy.expandRoleSet` geçirin. Token düzenleme ve doğrulama
  sırasında aynı tanımı kullanın. Düzenleyici (issuer), oturum ad alanı ve iptal
  politikasını kimlik doğrulama bağdaştırıcısında tutun.
- Netron'un `@Auth` kapısıyla izin eşleştirmesi **explicit** kalır. Mevcut
  yardımcıları artık bu aktarım sözleşmesini değiştirmeden bu çekirdeğe devreder.
- Bir kullanıcı arayüzünde hangi eylemlerin görüntüleneceğine karar vermek için
  aynı kataloğu ve eşleştiriciyi kullanın. Her mutasyon yine de güncel yetkiye
  karşı bir sunucu kararı gerektirir.

Bir rol atamadan önce, aktörün hedefin mevcut rolünü modere edip edemeyeceğini
kontrol edin, istenen rolü izin verilen seçeneklere göre doğrulayın ve kendi
kendini düzenleme ile kiracı (tenant) kurallarını zorunlu kılın. Bir açılır
listedeki seçenekler tek başına bir erişim kapısı değildir. SQL filtrelemesi
için seviyeleri karşılaştırmadan önce bilinmeyen hedef sıralarını reddedin:
yalnızca `-1 <= 3` kontrolü bilinmeyen rolleri yanlışlıkla açığa çıkaracaktır.
Politika arama hatası durumunda erişimi reddedin; boş bir hariç tutma listesi
kısıtlamasız bir yetki anlamına gelir.

Hizmet kimlikleri, insan rol sırasından ayrıdır. `service_role` adlı bir hak
talebi tek başına bir makinenin kimliğini doğrulamaz veya kaynak politikasını
atlamaz. Bu kimliği yalnızca güvenilir bir kimlik doğrulama sınırı tesis
edebilir.

## Oturum politikası kısıtlamalarını değerlendirin {#evaluate-session-policy}

Halihazırda kimliği doğrulanmış bir oturumda aktarım ve depolamadan bağımsız
kısıtlamaları zorunlu kılmak için `@omnitron-dev/access/session-policy` kullanın:

```typescript
import {
  evaluateSessionPolicy,
  type SessionPolicy,
  type SessionFacts,
} from '@omnitron-dev/access/session-policy';

const policy: SessionPolicy = {
  requireMfa: true,
  maxSessionDuration: 480, // absolute age in minutes; token refresh does not reset it
  timeWindows: [
    { days: [1, 2, 3, 4, 5], startHour: 8, endHour: 20, timezone: 'UTC' },
  ],
};

const facts: SessionFacts = {
  hasMfa: true,
  createdAt: Date.now() - 60_000,
};

const decision = evaluateSessionPolicy(policy, facts);
// { allowed: true } or { allowed: false, reason: 'invalid_policy' | 'mfa_required' | 'session_expired' | 'outside_time_window' }
```

`evaluateSessionPolicy` bilinmeyen anahtarlarda, geçersiz sürelerde, hatalı
biçimlendirilmiş zaman pencerelerinde (64 pencereye kadar, geçerli IANA saat
dilimi adları) veya gelecekteki `createdAt` zaman damgalarında (`maxSessionDuration`
ayarlandığında kontrol edilir) güvenli tarafta kalarak başarısız olur (fail closed).
Gece yarısını aşan pencereler (`startHour > endHour`), o pencerenin saat diliminde
listelenen her günün `startHour` saatinden ertesi günün `endHour` saatine kadar
uzanır. `null` geçmek, ekstra kısıtlamalar olmadan oturuma açıkça izin verir.

## İsteğe bağlı platform ön ayarı ve geçiş {#optional-platform-preset-and-migration}

Ön ayar `PLATFORM_ROLES`, `PlatformRole`, `ROLE_PRIORITY`, `rolePriority`,
`effectiveLevel`, `canSeeUserWithRole`, `canModerateUserWithRole`,
`visibleRolesFor`, `assignableRolesFor`, `expandRoles` ve `expandRoleSet`
öğelerini dışa aktarır.

Sıraları `user: 0`, `moderator: 1`, `security: 2`, `admin: 3`, `superadmin: 4`
şeklindedir. Security yalnızca user'ı devralır; admin ise moderasyonu ve
güvenliği birleştirir. Kullanımdan kaldırılan `boss` hak talebi uyumluluk için
`user` olarak genişletilir ancak bağımsız bir sıraya veya atanabilirliğe sahip
değildir. Bilinmeyen hak talepleri, atanabilir platform rolleri haline gelmeden
genişletmeden geçer.

Mevcut `titan-auth/access` içe aktarmaları desteklenmeye devam etmektedir. Yeni
paylaşılan UI/sunucu politikası doğrudan `access/permissions` ile birlikte
`access/roles` veya `access/platform` içe aktarmalıdır. Anlamlı sıkılaştırma,
bilinmeyen hedef rollerinin reddedilmesidir. Mevcut geçerli platform rolleri ve
izin kalıpları davranışlarını korur. Geçiş yaparken Netron'un explicit modunu
ve uygulamanın hierarchical modunu bilinçli olarak koruyun.

## Doğrulama ve derleme bütçesi {#verification-and-build-budget}

Kaynak çalışma alanında `pnpm --filter @omnitron-dev/access test` ve
`pnpm --filter @omnitron-dev/access check:bundle` komutlarını çalıştırın. Paket
(bundle) kontrolü tarayıcı ESM'sini derler, harici çalışma zamanı modüllerini ve
istenmeyen rol ön ayarlarını reddeder ve test edilen giriş başına 8 KiB küçültülmüş
(minified) bütçeyi zorunlu kılar. esbuild 0.28.2 ile permission-checker fikstürü
küçültülmüş 328 bayt / gzip 242 bayt; role-factory fikstürü ise 1.651 / 797 bayttır.
Bunlar izole fikstürlerdir; uygulama paket boyutları veya gecikme ölçümleri
değildir.

Regresyon paketi bağımsız hiyerarşileri, döngüleri, prototip şeklindeki adları,
bilinmeyen rolleri, değişmez anlık görüntüleri ve her iki modda derlenmiş ile
tekil yetki eşleştirmesi arasındaki kapsamlı uyumu kapsar. Tüketici testleri
ayrıca kiracı sahipliğini, token/oturum iptalini ve veritabanı yaptırımını da
kapsamalıdır.
