---
sidebar_position: 1
id: "tr/titan/concepts/design-principles"
slug: "/tr/docs/titan/concepts/design-principles"
title: "Tasarım İlkeleri"
description: "Titan'daki her API'yi şekillendiren yedi mühendislik kararı."
locale: "tr"
canonicalId: "titan/concepts/design-principles"
canonicalSha256: "f03494cb9d62041c"
---

# Tasarım İlkeleri {#design-principles}

Her framework'ün temelini oluşturan birkaç ana kararı vardır. Titan'ın yedi temel kararı bulunur. Bunlar framework içinde tartışmaya açık değildir — framework'ün nasıl tasarlandığını, API'lerin neden bu şekilde göründüğünü ve üzerine inşa ettiğinizde nelerin değiştiğini belirlerler.

## 1. Sihir yerine açıklık {#1-explicitness-over-magic}

Uygulama sağlayıcılarını (provider) ve içe aktarımları (import) açıkça kaydedin:

```typescript
import { Module } from '@omnitron-dev/titan';

@Module({ providers: [UsersService] })
export class AppModule {}
```

Bazı API'ler keşif (discovery) ve uzlaşımları (convention) da kullanır: zamanlayıcı/olay dekoratörleri kayıtlı sağlayıcıları tarar, modül keşfi yapılandırılmış yolları yükleyebilir ve belirli metot dekoratörleri uzlaşımsal örnek alanlarını ya da ortamda bulunan bir yedeği (ambient fallback) okur. Tek bağımlılık kaynağının constructor injection olduğunu varsaymak yerine her dekoratörün bağlantı (wiring) sözleşmesini inceleyin.

## 2. Yalnızca kullandığınız kadar ödeyin {#2-pay-only-for-what-you-use}

Titan modülleri ayrı workspace paketleridir, ancak Titan çekirdeği hâlihazırda Pino, Zod, WebSocket desteği ve diğer çalışma zamanı kütüphanelerine bağımlıdır. Çekirdek modüller devre dışı bırakılmadığı sürece Config ve Logger varsayılan olarak yüklenir. Kullanılmayan bir entegrasyon, paketini kurulum grafiğinden kaldırmadan başlatılmaktan kaçınabilir.

Kurulum maliyetini anlamak için [modül bağımlılık envanterini](../modules/module-map.mdx#install-footprint) ve paket bildirimlerini (manifest) kullanın. Paket ayrımı tek başına daha küçük bir çalışma zamanı ayak izi veya bağımsız sürüm uyumluluğu sağlamaz.

## 3. Sistemi aynı yapı taşları işletir {#3-the-same-primitives-operate-the-system}

Omnitron; Titan'ın yaşam döngüsü, DI ve Netron RPC üzerine kuruludur. CLI ve Console, yayımlanan daemon servislerini kullanır. Tek başına çalışan (standalone) Titan servislerinin yine kendi bağlantılarına, kimlik doğrulamasına ve enstrümantasyonuna ihtiyacı vardır; yalnızca bir modülü içe aktararak daemon'ın HTTP metrik sunucusunu veya orkestratör köprülerini edinmezler.

Health RPC ve HTTP yoklamaları (probe) farklı giriş noktalarıdır. Bir davranışı bir modüle atfetmeden önce, operatörün kullandığı gerçek rotayı veya servis metodunu izleyin.

## 4. Sözleşme bir TypeScript tipidir {#4-the-contract-is-a-typescript-type}

Sunucu ile herhangi bir çağırıcı — tarayıcı, mobil, servisten servise, CLI — arasındaki iletişim sözleşmesi (wire contract), **TypeScript servis arayüzünün kendisidir**. Kod üretimi (codegen) adımı yoktur. Senkronize tutulacak bir OpenAPI spesifikasyonu yoktur. Protobuf derlemesi yoktur.

```typescript
// Server — the contract is the class.
@Service('users@1.0.0')
export class UsersService {
  @Public()
  async findById(id: string): Promise<User | null> { … }
}

// Client — the same type, imported from a shared package.
const users = await client.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
//    ^? User | null   — the *server's* return type
```

Sunucu tarafındaki bir imza değişikliği, aynı `tsc` çalıştırmasında her çağırıcıda derlemeyi başarısız kılar. Sapma (drift), gece saat 03:00'te gelen bir üretim alarmı değil, derleme zamanı hatasıdır.

## 5. Hatalar birer değerdir {#5-errors-are-values}

Başarısız olabilen servis metotları tipli hatalar (`TitanError` ve alt sınıfları) fırlatır; her biri HTTP tarzı bir durum kodu, yapılandırılmış bir `details` yükü ve kararlı bir `code` taşır. İstemci, aynı yüke sahip aynı tipli hatayı alır.

```typescript
// Server — typed failure.
import { Errors, ErrorCode, TitanError } from '@omnitron-dev/titan/errors';

class Users {
  @Public()
  async findById(id: string): Promise<User> {
    const user = await usersRepo.findById(id);
    if (!user) throw Errors.notFound('user', id);
    return user;
  }
}

// Client — discriminate by code (or by class for AuthError /
// PermissionError / RateLimitError subclasses).
try {
  await users.findById('missing');
} catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
    /* handle */
  }
}
```

Kodunuzdan dışarı sızan yerleşik `Error` örnekleri `ErrorCode.INTERNAL_ERROR` (durum 500) ile sarmalanır ve sunucuda orijinal yığın izi (stack) ile günlüğe kaydedilir. İstemci hiçbir zaman yapısı olmayan belirsiz bir 500 görmez.

## 6. Yaşam döngüsü gözlemlenebilirdir {#6-lifecycle-is-observable}

Her servis `onInit`, `onStart`, `onStop`, `onDestroy` tanımlayabilir. Konteyner bunları **bağımlılık sırasıyla** tetikler — daha fazla bağımlılığı olan servisler bağımlılıklarından sonra başlatılır, onlardan önce kapatılır. Herhangi bir aşamadaki bir hata, ilgili geçişi tipli bir hatayla iptal eder. Bazı servislerin hazır olup bazılarının olmadığı "yarı başlatılmış" bir durum yoktur.

```typescript
@Service('users@1.0.0')
export class UsersService implements OnInit, OnStop {
  async onInit() { await this.cache.warm(); }
  async onStop() { await this.queue.flush(); }
}
```

Kapatma işlemi, küresel bir `gracefulShutdownTimeout` gözetim zamanlayıcısı (watchdog) ile yaşam döngüsü kancalarını ters sırada çalıştırır. Sert bir çıkış (hard exit), zombi süreç kalmamasını garanti eder.

## 7. Tek doğruluk kaynağı konteynerdir {#7-the-container-is-the-single-source-of-truth}

Titan tarafından yönetilen her nesnenin sahibi Nexus konteyneridir. Konteyner bağımlılıkları çözümler, kapsamları (scope) yönetir, ara yazılımları (middleware) uygular, yaşam döngüsü kancalarını tetikler. Üç doğal sonuç:

- **Global nesne yoktur.** "Global servis", konteynerdeki singleton kapsamlı bir sağlayıcıdır.
- **Örnek sızıntısı yoktur.** Testler her test için yeni bir konteyner örneği oluşturur; testler arasında hiçbir şey taşınmaz.
- **Bakılacak tek bir yer vardır.** "Bu uygulama neler içeriyor?" diye sorduğunuzda yanıt şudur: "Modüller tarafından bildirilen topoloji içinde konteynerin tuttuğu her şey."

## Bu kararların ortaya çıkardığı yapı {#the-shape-these-decisions-produce}

Dışarıdan bakıldığında bir Titan uygulaması şudur:

- Her şeye sahip olan tek bir `Application` nesnesi.
- Bildirilmiş import / export / provider'lardan oluşan bir modül ağacı.
- Netron üzerinden dışa açılmış bir servis kümesi.
- İsteğe bağlı bir ekosistem modülleri kümesi (config, logger, db, cache vb.).
- Sıfır ortam durumu (ambient state).

Bir servis metodunun içinden bakıldığında bir Titan uygulaması şudur:

- `this`, bağımlılıkları constructor üzerinden enjekte edilmiş servis örneğidir.
- Metot parametreleri, bildirdiğiniz şemaya göre doğrulanır.
- İzleme bağlamı (trace context) mevcut asenkron kapsama eklenir.
- `this.logger` üzerinden erişilebilen günlükleyici (logger), servis adına bağlanmıştır.
- Fırlatılan hatalar ağ üzerinde tipli yanıtlara dönüşür.

Framework'ün tamamı budur. Mekanikleri öğrenmek için okumaya devam edin.
