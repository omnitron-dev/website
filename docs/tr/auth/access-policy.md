---
id: "tr/auth/access-policy"
slug: "/tr/docs/auth/access-policy"
title: "Paylaşımlı erişim politikası"
description: "Belirteç düzenleyicileri, sunucular ve arayüzler tarafından paylaşılan küçük, taşınabilir roller ve izinler."
locale: "tr"
canonicalId: "auth/access-policy"
canonicalSha256: "d0a2dde153e8d4b2"
---

# Paylaşımlı erişim politikası {#shared-access-policy}

`@omnitron-dev/access`, bağımlılıksız olarak uygulanmış politika çekirdeğidir.
Tarayıcılarda, sunucularda ve worker ortamlarda çalışır. Kendi rol sözlüğünüzü ve
izin kataloğunuzu kullanabilir ya da isteğe bağlı platform ön ayarını içe
aktarabilirsiniz. Kimlik doğrulama, kalıcılık, kaynak sahipliği ve altyapı ayrı
tercihler olarak kalır.

Paketi [Omnitron paket kayıt defterinden](../getting-started/package-registry.md) yükleyin:

```bash
pnpm add @omnitron-dev/access
```

## Yalnızca ihtiyacınız olanı seçin {#choose-exactly-what-you-need}

| Giriş noktası | İçerik |
| --- | --- |
| `@omnitron-dev/access` | Rol fabrikası ve izin temel yapı taşları |
| `@omnitron-dev/access/roles` | `createRoleHierarchy`, `RoleDefinition`, `RoleHierarchy` |
| `@omnitron-dev/access/permissions` | Eşleştirme, derlenmiş kontroller, katalog yardımcıları ve tipler |
| `@omnitron-dev/access/platform` | İsteğe bağlı `user` → `superadmin` ön ayarı |
| `@omnitron-dev/access/session-policy` | `evaluateSessionPolicy`, `SessionPolicy`, `SessionFacts`, `SessionPolicyDecision` |
| `@omnitron-dev/titan-auth/access` | Çekirdek ve platform ön ayarı için uyumluluk arayüzü |

Paket, `sideEffects: false` ayarıyla ESM ve tip bildirimlerini sunar. Herhangi
bir Node yerleşik modülünü, JWT kütüphanesini, Titan konteynerini, React'ı veya
ağ istemcisini içe aktarmaz. Hem dar kapsamlı içe aktarmalar hem de kökten
yapılan adlandırılmış içe aktarmalar tree shaking destekler. İzin
yardımcılarını içe aktarmak platform hiyerarşisini oluşturmaz.

## Bir rol politikası tanımlayın {#define-a-role-policy}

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

Derece ve kalıtım farklı sorulara yanıt verir. `level` görünürlüğü, moderasyonu
ve atamayı sıralar. `inherits` ise yetenekleri açıkça ekler. Bir incelemeci,
yazardan daha yüksek bir dereceye sahiptir ancak yazarlık yetkisini devralmaz.
Eşit derecedeki araştırma ve müşteri rolleri bağımsız kalabilir. Kalıtım
döngüsüz olmalıdır; bilinmeyen üst roller, geçersiz dereceler ve boş tanımlar
oluşturma aşamasında hata verir.

Tanımlar kopyalanır ve genişletmeler önceden hesaplanır. Döndürülen diziler
politikayı değiştiremez. Bağımsız uygulamalar, global yapılandırma veya
paylaşılan durum olmadan rol adlarını yeniden kullanabilir.

| İşlem | Sözleşme |
| --- | --- |
| `rolePriority(role)` | Bilinen derece; bilinmeyen, null veya undefined için `-1` |
| `effectiveLevel(roles)` | Tanınan en yüksek derece; hiçbiri yoksa `-1` |
| `canSeeRole(actorRoles, targetRole)` | Aktörün derecesinde veya altında olan bilinen hedef |
| `canModerateRole(actorRoles, targetRole)` | Aktörün derecesinin kesinlikle altında olan bilinen hedef |
| `visibleRolesFor(actorRoles, candidates)` | Adayları görünürlük kullanarak filtreler |
| `assignableRolesFor(actorRoles, candidates, currentRole?)` | Derece dahilindeki bilinen, atanabilir adaylar; sağlanan mevcut rolü hariç tutar |
| `expandRoles(role)` / `expandRoleSet(roles)` | Kararlı, tekilleştirilmiş kalıtım genişletmesi |
| `priorities` | SQL üretimi gibi adaptörler için dondurulmuş, prototipsiz arama tablosu |

Bilinmeyen roller hiçbir zaman görünürlük, moderasyon veya atama hedefi olmaz.
Genişletme, bağımsız rollere sahip uygulamalar için bilinmeyen talepleri korur;
bir dizenin korunması yetkisini kanıtlamaz. Politikayı çağırmadan önce ilgili
aktörün kimliğini doğrulayın ve kalıcı hale getirilmiş yetkileri kataloğunuza
göre doğrulayın.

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

`PermissionDefinition<Scope>`, bir uygulamanın kapsam sözlüğünü korur.
`domain`, `category`, `label`, `description` ve `risk` alanları yönetim
arayüzlerini destekler; eşleştirmeyi değiştirmez. Yeni bir yetkiyi doğrulamadan
önce kataloğu ilgili kapsamla sınırlandırın. `*` karakteri doğrulayıcı tarafından
kabul edilir, bu nedenle onu kimin devredebileceğini ayrıca zorunlu kılın.

## Eşleştirme semantiğini açıkça seçin {#select-matching-semantics-explicitly}

| Verilen yetki → gerekli | `explicit` | `hierarchical` (varsayılan) |
| --- | --- | --- |
| `documents.read` → `documents.read` | true | true |
| `documents` → `documents.read` | false | true |
| `documents.*` → `documents.read` | true | true |
| `documents.*` → `documents` | false | false |
| `documents.*` → `documents.` | true, aktarım uyumluluğu | false |
| `document` → `documents.read` | false | false |
| `research` → `research:read` | false | false |
| `*` → herhangi bir anahtar | true | true |

Noktalar hiyerarşiyi tanımlar; iki nokta üst üste işaretleri düz karakterlerdir.
Genel bir glob veya regex dili yoktur. Yalnızca tam `*` ve sonek `.*` joker
karakter anlamına sahiptir. Uygulama kataloğunda doğrulanmış, boş olmayan somut
anahtarları tercih edin.

`permissionGrants` tek bir yetkiyi karşılaştırır. `hasPermission`, gerekli bir
anahtar için bir listeyi tarar. `createPermissionChecker` yetkilerin anlık
görüntüsünü bir kez alır, tam Set araması kullanır ve gerekli anahtarın nokta
sınırlarını kontrol eder. Bu nedenle tekrarlanan kontroller her yetkiyi yeniden
taramaz. Aktörü veya yetkileri değiştirdikten sonra denetleyiciyi yeniden
oluşturun; istekler arasında global bir denetleyici tutmayın.

`hasAllPermissions` ve `hasAnyPermission` çağrı başına bir kez derlenir. Boş
gereksinimler all-of koşulunu karşılar ve any-of koşulunda başarısız olur.
`resolvePermissions` tanınan etkin anahtarları katalog sırasıyla döndürür.
`expandWildcards` bir uyumluluk yardımcısıdır: joker karakterleri genişletir
ancak kayıtlı olmayanlar da dahil olmak üzere somut yetkileri olduğu gibi korur.

## Kimlik doğrulama ve yaptırımı birleştirin {#compose-authentication-and-enforcement}

- Opak oturumlarla, hesabı ve yetkileri oturum adaptörünüzden yükleyin,
  ardından saf politikayı değerlendirin. JWT ve Titan Auth gereksizdir.
- [shared-session ön ayarı](../titan/modules/shared-session.md) ile
  `roleExpander: rolePolicy.expandRoleSet` geçirin. Belirteç üretimi ve
  doğrulama sırasında aynı tanımı kullanın. Düzenleyiciyi, oturum ad alanını ve
  iptal politikasını kimlik doğrulama adaptöründe tutun.
- Netron'un `@Auth` kapısıyla izin eşleştirmesi **explicit** kalır. Mevcut
  yardımcıları artık bu aktarım sözleşmesini değiştirmeden işi bu çekirdeğe
  devreder.
- Bir kullanıcı arayüzünde, hangi eylemlerin görüntüleneceğine karar vermek için
  aynı kataloğu ve eşleştiriciyi kullanın. Her değişiklik yine de mevcut yetkiye
  karşı bir sunucu kararı gerektirir.

Bir rol atamadan önce, aktörün hedefin mevcut rolünü modere edebileceğini
kontrol edin, istenen rolü izin verilen seçeneklere göre doğrulayın ve kendi
kendini düzenleme ile kiracı kurallarını uygulayın. Tek başına bir açılır
menüdeki seçenekler bir erişim kapısı değildir. SQL filtrelemesi için,
seviyeleri karşılaştırmadan önce bilinmeyen hedef derecelerini reddedin: tek
başına `-1 <= 3` koşulu bilinmeyen rolleri hatalı biçimde açığa çıkaracaktır.
Politika arama hatası durumunda erişimi reddedin; boş bir hariç tutma listesi
sınırsız bir yetki verir.

Servis kimlikleri, insan rol derecesinden ayrıdır. `service_role` adlı bir talep
tek başına bir makinenin kimliğini doğrulamaz veya kaynak politikasını atlamaz.
Bu kimliği yalnızca güvenilir bir kimlik doğrulama sınırı oluşturabilir.

## Oturum politikası kısıtlamalarını değerlendirin {#evaluate-session-policy}

Halihazırda kimliği doğrulanmış bir oturum üzerinde aktarımdan ve depolamadan
bağımsız kısıtlamaları uygulamak için `@omnitron-dev/access/session-policy`
kullanın:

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

`evaluateSessionPolicy`, bilinmeyen anahtarlar, geçersiz süreler, hatalı
biçimlendirilmiş zaman pencereleri (en fazla 64 pencere, geçerli IANA saat
dilimi adları) veya gelecekteki `createdAt` zaman damgaları durumunda kapalı
kalır. Gece yarısını aşan pencereler (`startHour > endHour`), listelenen her
günün `startHour` saatinden o pencerenin saat dilimindeki ertesi günün
`endHour` saatine kadar uzanır. `null` değerini geçmek, ek kısıtlamalar
olmadan oturuma açıkça izin verir.

## İsteğe bağlı platform ön ayarı ve geçiş {#optional-platform-preset-and-migration}

Ön ayar `PLATFORM_ROLES`, `PlatformRole`, `ROLE_PRIORITY`, `rolePriority`,
`effectiveLevel`, `canSeeUserWithRole`, `canModerateUserWithRole`,
`visibleRolesFor`, `assignableRolesFor`, `expandRoles` ve `expandRoleSet`
öğelerini dışa aktarır.

Dereceleri `user: 0`, `moderator: 1`, `security: 2`, `admin: 3`, `superadmin: 4`
şeklindedir. Security yalnızca user rolünü devralır; admin ise moderasyon ve
güvenliği birleştirir. Kullanımdan kaldırılan `boss` talebi uyumluluk için `user`
rolüne genişler ancak bağımsız bir dereceye veya atanabilirliğe sahip değildir.
Bilinmeyen talepler, atanabilir platform rollerine dönüşmeden genişletmeden
geçer.

Mevcut `titan-auth/access` içe aktarmaları desteklenmeye devam eder. Yeni
paylaşılan UI/sunucu politikası doğrudan `access/permissions` ile birlikte
`access/roles` veya `access/platform` modüllerini içe aktarmalıdır. Anlamlı
sıkılaştırma, bilinmeyen hedef rollerin reddedilmesidir. Mevcut geçerli platform
rolleri ve izin desenleri davranışlarını korur. Geçiş yaparken Netron'un
explicit modunu ve uygulamanın hierarchical modunu bilinçli olarak koruyun.

## Doğrulama ve derleme bütçesi {#verification-and-build-budget}

Kaynak çalışma alanında `pnpm --filter @omnitron-dev/access test` ve
`pnpm --filter @omnitron-dev/access check:bundle` komutlarını çalıştırın.
Paket kontrolü tarayıcı ESM'i derler, harici çalışma zamanı modüllerini ve
istenmeyen rol ön ayarlarını reddeder ve test edilen giriş başına 8 KiB
küçültülmüş bütçe zorunluluğu uygular. esbuild 0.28.2 ile permission-checker
test örneği küçültülmüş 328 bayt / gzip 242 bayttır; role-factory test örneği
ise 1.651 / 797 bayttır. Bunlar uygulama paket boyutları veya gecikme ölçümleri
değil, izole test örnekleridir.

Regresyon paketi bağımsız hiyerarşileri, döngüleri, prototip şekilli adları,
bilinmeyen rolleri, değişmez anlık görüntüleri ve her iki modda derlenmiş ile
tekli yetki eşleştirmesi arasındaki kapsamlı uyumu kapsar. Tüketici testleri
ayrıca kiracı sahipliğini, belirteç/oturum iptalini ve veritabanı yaptırımını
da kapsamalıdır.
