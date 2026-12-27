---
id: "tr/auth/access-policy"
slug: "/tr/docs/auth/access-policy"
title: "Paylaşılan erişim politikası"
description: "Yayınlayıcılar, sunucular ve arayüzler tarafından paylaşılan küçük, taşınabilir roller ve izinler."
locale: "tr"
canonicalId: "auth/access-policy"
canonicalSha256: "0fe572dc00beb837"
---

# Paylaşılan erişim politikası {#shared-access-policy}

`@omnitron-dev/access`, bağımlılıksız olarak geliştirilmiş politika çekirdeğidir.
Tarayıcılarda, sunucularda ve worker'larda çalışır. Kendi rol sözlüğünüzü ve izin
kataloğunuzu kullanabilir ya da isteğe bağlı platform ön ayarını içe
aktarabilirsiniz. Kimlik doğrulama, kalıcılık, kaynak sahipliği ve altyapı ayrı
seçimler olarak kalır.

Bu kılavuz mevcut kaynak çalışma alanını temel alır. Paketi içeren bir kayıt
defteri sürümü için paketi normal şekilde kurun:

```bash
pnpm add @omnitron-dev/access
```

Bu sürümden önce paketi framework çalışma alanından derleyip paketleyin, ardından
oluşan arşivi uygulamanıza ekleyin ve kilit dosyasını commit edin:

```bash
pnpm --filter @omnitron-dev/access build
pnpm --filter @omnitron-dev/access pack --pack-destination /tmp/access-package
# In the consuming application:
mkdir -p vendor
cp /tmp/access-package/omnitron-dev-access-0.3.1.tgz vendor/
pnpm add ./vendor/omnitron-dev-access-0.3.1.tgz
```

Tekrarlanabilir bir kurulum için arşivi uygulamanın `vendor/` dizinine kopyalayın
ve göreli bir `file:vendor/...tgz` bağımlılığı kullanın. Framework çalışma alanı
ile kurulu kayıt defteri sürümü farklılık gösterebilir; yeni bir giriş noktasını
benimsemeden önce kurulu paketin `exports` tanımlarını doğrulayın.

## Tam olarak ihtiyacınız olanı seçin {#choose-exactly-what-you-need}

| Giriş noktası | İçerik |
| --- | --- |
| `@omnitron-dev/access` | Rol fabrikası ve izin ilkelleri |
| `@omnitron-dev/access/roles` | `createRoleHierarchy`, `RoleDefinition`, `RoleHierarchy` |
| `@omnitron-dev/access/permissions` | Eşleştirme, derlenmiş kontroller, katalog yardımcıları ve tipler |
| `@omnitron-dev/access/platform` | İsteğe bağlı `user` → `superadmin` ön ayarı |
| `@omnitron-dev/titan-auth/access` | Çekirdek ve platform ön ayarı için uyumluluk cephesi |

Paket, ESM ve tip bildirimlerini `sideEffects: false` ile sunar. Herhangi bir
Node yerleşik modülünü, JWT kütüphanesini, Titan konteynerini, React'i veya ağ
istemcisini içe aktarmaz. Hem daraltılmış içe aktarmalar hem de kökten
adlandırılmış içe aktarma tree shaking'i destekler. İzin yardımcılarını içe
aktarmak platform hiyerarşisini oluşturmaz.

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

Derece ve kalıtım farklı soruları yanıtlar. `level` görünürlüğü, moderasyonu ve
atamayı sıralar. `inherits` ise açıkça yetenekler ekler. Bir incelemeci
(reviewer), bir yazardan (author) daha yüksek bir dereceye sahiptir ancak
yazarlık yetkisini devralmaz. Eşit dereceli araştırma ve müşteri rolleri bağımsız
kalabilir. Kalıtım döngüsüz olmalıdır; bilinmeyen üst roller, geçersiz dereceler
ve boş tanımlar oluşturma sırasında hata verir.

Tanımlar kopyalanır ve genişletmeler önceden hesaplanır. Döndürülen diziler
politikayı değiştiremez. Bağımsız uygulamalar global yapılandırma veya paylaşılan
durum olmadan rol adlarını yeniden kullanabilir.

| İşlem | Sözleşme |
| --- | --- |
| `rolePriority(role)` | Bilinen derece; bilinmeyen, null veya undefined için `-1` |
| `effectiveLevel(roles)` | Tanınan en yüksek derece; hiçbiri yoksa `-1` |
| `canSeeRole(actorRoles, targetRole)` | Aktörün derecesinde veya altında olan bilinen hedef |
| `canModerateRole(actorRoles, targetRole)` | Aktörün derecesinin kesin olarak altında olan bilinen hedef |
| `visibleRolesFor(actorRoles, candidates)` | Adayları görünürlüğe göre filtreler |
| `assignableRolesFor(actorRoles, candidates, currentRole?)` | Derece dahilindeki bilinen, atanabilir adaylar; verilen mevcut rolü hariç tutar |
| `expandRoles(role)` / `expandRoleSet(roles)` | Kararlı, tekilleştirilmiş kalıtım genişletmesi |
| `priorities` | SQL üretimi gibi adaptörler için dondurulmuş, prototipsiz arama tablosu |

Bilinmeyen roller hiçbir zaman görünürlük, moderasyon veya atama hedefi haline
gelmez. Genişletme, bağımsız rollere sahip uygulamalar için bilinmeyen talepleri
(claim) korur; bir dizeyi korumak ona yetki kazandırmaz. Politikayı çağırmadan
önce oturum sahibini (principal) doğrulayın ve kalıcı olarak saklanan izinleri
kataloğunuza göre onaylayın.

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

`PermissionDefinition<Scope>`, uygulamanın kapsam (scope) sözlüğünü korur.
`domain`, `category`, `label`, `description` ve `risk` yönetim arayüzlerini
destekler; eşleştirmeyi değiştirmezler. Yeni bir izni doğrulamadan önce
kataloğu ilgili kapsamla sınırlandırın. `*` doğrulayıcı tarafından kabul edilir;
bu nedenle onu kimin devredebileceğini ayrıca zorunlu kılın.

## Eşleştirme semantiğini açıkça seçin {#select-matching-semantics-explicitly}

| Verilen → gerekli | `explicit` | `hierarchical` (varsayılan) |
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
Genel bir glob veya düzenli ifade (regex) dili yoktur. Yalnızca tam `*` ve `.*`
soneki joker karakter anlamına sahiptir. Uygulamanın kataloğunda doğrulanmış,
boş olmayan somut anahtarları tercih edin.

`permissionGrants` tek bir izni karşılaştırır. `hasPermission` gerekli bir
anahtar için listeyi tarar. `createPermissionChecker` verilen izinlerin anlık
görüntüsünü bir kez alır, tam Set araması kullanır ve gerekli anahtarın nokta
sınırlarını yoklar. Bu nedenle tekrarlanan kontroller her izni baştan taramaz.
Oturum sahibini veya izinleri değiştirdikten sonra denetleyiciyi yeniden
oluşturun; istekler arasında global bir denetleyici tutmayın.

`hasAllPermissions` ve `hasAnyPermission` çağrı başına bir kez derlenir. Boş
gereksinimler tümü (all-of) koşulunu sağlar ve herhangi biri (any-of)
koşulunda başarısız olur. `resolvePermissions` tanınan etkin anahtarları katalog
sırasına göre döndürür. `expandWildcards` bir uyumluluk yardımcısıdır: joker
karakterleri genişletir ancak kayıtlı olmayanlar da dahil olmak üzere somut
izinleri olduğu gibi korur.

## Kimlik doğrulama ve yaptırımı birleştirin {#compose-authentication-and-enforcement}

- Opak (opaque) oturumlarla hesabı ve izinleri oturum adaptörünüzden yükleyin,
  ardından saf politikayı değerlendirin. JWT ve Titan Auth gerekmez.
- [Paylaşılan oturum ön ayarı](../titan/modules/shared-session.md) ile
  `roleExpander: rolePolicy.expandRoleSet` parametresini geçirin. Token
  düzenleme ve doğrulama sırasında aynı tanımı kullanın. Yayınlayıcıyı, oturum
  ad alanını ve iptal politikasını kimlik doğrulama adaptöründe tutun.
- Netron'un `@Auth` kapısıyla izin eşleştirme **explicit** (açık) modda kalır.
  Mevcut yardımcıları artık bu aktarım sözleşmesini değiştirmeden bu çekirdeğe
  devreder.
- Bir kullanıcı arayüzünde hangi eylemlerin görüntüleneceğine karar vermek için
  aynı kataloğu ve eşleştiriciyi kullanın. Her değişiklik (mutation) yine de
  mevcut yetkiye karşı bir sunucu kararı gerektirir.

Bir rol atamadan önce, aktörün hedefin mevcut rolünü modere edip edemeyeceğini
kontrol edin, istenen rolü izin verilen seçeneklere göre doğrulayın ve kendi
kendini düzenleme (self-edit) ile kiracı (tenant) kurallarını uygulayın. Açılır
listedeki seçenekler tek başına bir erişim kapısı değildir. SQL filtrelemesi
için düzeyleri karşılaştırmadan önce bilinmeyen hedef derecelerini reddedin:
yalnızca `-1 <= 3` kontrolü bilinmeyen rolleri hatalı biçimde görünür kılar.
Politika arama hatasında erişimi reddedin; boş bir hariç tutma listesi
kısıtlamasız bir izin anlamına gelir.

Servis kimlikleri insan rol derecesinden ayrıdır. `service_role` adlı bir talep
(claim) tek başına bir makinenin kimliğini doğrulamaz veya kaynak politikasını
atlamaz. Yalnızca güvenilir bir kimlik doğrulama sınırı bu kimliği tesis
edebilir.

## İsteğe bağlı platform ön ayarı ve geçiş {#optional-platform-preset-and-migration}

Ön ayar `PLATFORM_ROLES`, `PlatformRole`, `ROLE_PRIORITY`, `rolePriority`,
`effectiveLevel`, `canSeeUserWithRole`, `canModerateUserWithRole`,
`visibleRolesFor`, `assignableRolesFor`, `expandRoles` ve `expandRoleSet`
öğelerini dışa aktarır.

Dereceleri `user: 0`, `moderator: 1`, `security: 2`, `admin: 3`,
`superadmin: 4` şeklindedir. Güvenlik yalnızca kullanıcı rolünü miras alır;
yönetici ise moderasyon ve güvenliği birleştirir. Kullanımdan kaldırılan `boss`
talebi uyumluluk amacıyla `user` olarak genişletilir ancak bağımsız bir dereceye
veya atanabilirliğe sahip değildir. Bilinmeyen talepler atanabilir platform
rollerine dönüşmeden genişletmeden olduğu gibi geçer.

Mevcut `titan-auth/access` içe aktarmaları desteklenmeye devam eder. Yeni
paylaşılan UI/sunucu politikaları doğrudan `access/permissions` ve `access/roles`
ya da `access/platform` modüllerini içe aktarmalıdır. Buradaki önemli
sıkılaştırma, bilinmeyen hedef rollerin reddedilmesidir. Mevcut geçerli platform
rolleri ve izin desenleri davranışlarını korur. Geçiş yaparken Netron'un
explicit (açık) modunu ve uygulamanın hierarchical (hiyerarşik) modunu bilinçli
olarak koruyun.

## Doğrulama ve derleme bütçesi {#verification-and-build-budget}

Kaynak çalışma alanında `pnpm --filter @omnitron-dev/access test` ve
`pnpm --filter @omnitron-dev/access check:bundle` komutlarını çalıştırın. Paket
(bundle) kontrolü tarayıcı ESM'i derler, harici çalışma zamanı modüllerini ve
istenmeyen rol ön ayarlarını reddeder ve test edilen giriş noktası başına
küçültülmüş 8 KiB bütçe sınırı uygular. esbuild 0.28.2 ile izin denetleyici
(permission-checker) fikstürü küçültülmüş olarak 328 bayt / gzip olarak 242
bayttır; rol fabrikası (role-factory) fikstürü ise 1.651 / 797 bayttır. Bunlar
yalıtılmış test fikstürleridir; uygulama paket boyutları veya gecikme ölçümleri
değildir.

Regresyon test paketi bağımsız hiyerarşileri, döngüleri, prototip biçimli
adları, bilinmeyen rolleri, değişmez anlık görüntüleri ve her iki modda
derlenmiş eşleştirme ile tekil izin eşleştirmesi arasındaki kapsamlı uyumu
kapsar. Tüketici testleri ayrıca kiracı sahipliğini, token/oturum iptalini ve
veritabanı düzeyinde yaptırımı da kapsamalıdır.
