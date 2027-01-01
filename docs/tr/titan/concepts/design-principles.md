---
sidebar_position: 1
id: "tr/titan/concepts/design-principles"
slug: "/tr/docs/titan/concepts/design-principles"
title: "Tasarım İlkeleri"
description: "Titan'daki her API'yi şekillendiren yedi mühendislik kararı."
locale: "tr"
canonicalId: "titan/concepts/design-principles"
canonicalSha256: "c26af7e112795a5f"
---

# Tasarım İlkeleri {#design-principles}

Her framework'ün yük taşıyan birkaç temel kararı vardır. Titan'da bunlardan yedi tane bulunur. Bunlar framework içinde tartışmaya açık değildir — framework'ün nasıl tasarlandığını, API'lerin neden bu şekilde göründüğünü ve üzerine inşa ettiğinizde nelerin değiştiğini belirlerler.

## 1. Sihir yerine açıklık {#1-explicitness-over-magic}

Uygulama sağlayıcılarını (provider) ve içe aktarımları (import) açıkça kaydedin:

```typescript
import { Module } from '@omnitron-dev/titan';

@Module({ providers: [UsersService] })
export class AppModule {}
```

Bazı API'ler keşif (discovery) ve uzlaşımlardan (convention) da yararlanır: zamanlayıcı/olay dekoratörleri kayıtlı sağlayıcıları tarar, modül keşfi yapılandırılmış yolları yükleyebilir ve belirli metot dekoratörleri uzlaşımsal örnek alanlarını ya da ortam (ambient) yedek mekanizmalarını okur. Bir bağımlılığın tek kaynağının kurucu (constructor) enjeksiyonu olduğunu varsaymak yerine her dekoratörün bağlama (wiring) sözleşmesini inceleyin.

## 2. Yalnızca kullandığınız kadarını ödeyin {#2-pay-only-for-what-you-use}

Titan modülleri ayrı workspace paketleridir, ancak Titan çekirdeği zaten Pino, Zod, WebSocket desteği ve diğer çalışma zamanı kütüphanelerine bağımlıdır. Çekirdek modüller devre dışı bırakılmadığı sürece Config ve Logger varsayılan olarak yüklenir. Kullanılmayan bir entegrasyon, paketini kurulum grafiğinden çıkarmadan başlatılmaktan (initialization) kaçınabilir.

Kurulum maliyetini anlamak için [modül bağımlılık envanterini](../modules/module-map.mdx#install-footprint) ve paket bildirimlerini (manifest) kullanın. Paket ayrımı tek başına daha küçük bir çalışma zamanı ayak izi veya bağımsız sürüm uyumluluğu sağlamaz.

## 3. Sistemi aynı temel yapı taşları çalıştırır {#3-the-same-primitives-operate-the-system}

Omnitron, Titan'ın yaşam döngüsü, DI ve Netron RPC altyapısı üzerine inşa edilmiştir. CLI ve Console, yayımlanan daemon servislerini kullanır. Bağımsız (standalone) Titan servisleri yine de kendi bağlama, kimlik doğrulama ve izleme (instrumentation) yapılandırmalarına ihtiyaç duyar; bir modülü içe aktararak daemon'un HTTP metrik sunucusunu veya orkestratör köprülerini edinmezler.

Health RPC ve HTTP yoklamaları (probe) farklı giriş noktalarıdır. Bir davranışı bir modüle atfetmeden önce bir operatörün kullandığı gerçek rotayı veya servis metodunu izleyin.

## 4. Sözleşme bir TypeScript tipidir {#4-the-contract-is-a-typescript-type}

Sunucu ile herhangi bir çağırıcı — tarayıcı, mobil, servisten servise, CLI — arasındaki ağ sözleşmesi (wire contract), **TypeScript servis arayüzünün kendisidir**. Kod üretimi (codegen) adımı yoktur. Senkronize tutulması gereken bir OpenAPI spesifikasyonu yoktur. Protobuf derlemesi yoktur.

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

Sunucudaki bir imza değişikliği, aynı `tsc` çağrısındaki her çağırıcıda derlemeyi başarısız kılar. Sapma (drift), gece saat 3'te gelen bir üretim (production) uyarısı değil, bir derleme hatasıdır.

## 5. Hatalar birer değerdir {#5-errors-are-values}

Başarısız olabilecek servis metotları, her biri HTTP tarzı bir durum kodu, yapılandırılmış bir `details` yükü (payload) ve kararlı bir `code` taşıyan tipli hatalar (`TitanError` ve alt sınıfları) fırlatır. İstemci de aynı yüke sahip aynı tipli hatayı alır.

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

**HTTP** aktarımı (transport) üzerinden, kodunuzdan yukarı çıkan yerel (native) `Error` örnekleri `toTitanError` aracılığıyla `ErrorCode.INTERNAL_ERROR` (`500` durumu) hatasına dönüştürülür ve sunucuda günlüğe kaydedilir. **İkili (binary) Netron aktarımları** (WebSocket, TCP, Unix) üzerinden ise standart `Error` alt sınıfları, sınıf kimlikleri ve mesajları korunarak msgpack ext `126` üzerinden serileştirilir (yığın izleri varsayılan olarak çıkarılır). İstemciye dönük hatalar için ham `Error` mesajlarının ağ üzerinden geçmesine izin vermek yerine kasıtlı mesajlar içeren açık `TitanError` örnekleri fırlatın.

## 6. Yaşam döngüsü gözlemlenebilirdir {#6-lifecycle-is-observable}

Sağlayıcılar `onInit` ve `onDestroy` (veya `@PostConstruct` / `@PreDestroy`) metotlarını, `@Module` sınıfları ise `onStart(app)` ve `onStop(app)` metotlarını bildirir. Titan, modül başlatma ve durdurma işlemlerini bağımlılık / ters bağımlılık sırasıyla yürütür ve modül sonlandırmasından önce DI sağlayıcı örneklerini elden çıkarır (dispose). Başlatma sırasındaki bir hata geçişi iptal eder ve başlatılmış modülleri geri alır (roll back); böylece "yarı başlatılmış" bir çalışma durumu oluşmaz.

```typescript
@Service('users@1.0.0')
export class UsersService implements OnInit, OnDestroy {
  async onInit() { await this.cache.warm(); }
  async onDestroy() { await this.queue.flush(); }
}
```

Kapatma (shutdown) işlemi, yaşam döngüsü kancalarını (hook) genel bir `gracefulShutdownTimeout` izleme zamanlayıcısı (watchdog) ile ters sırada çalıştırır. Zorunlu çıkış (hard exit), zombi süreç kalmamasını garanti eder.

## 7. Kapsayıcı tek doğruluk kaynağıdır {#7-the-container-is-the-single-source-of-truth}

Titan tarafından yönetilen her nesnenin sahibi Nexus kapsayıcısıdır (container). Kapsayıcı bağımlılıkları çözer, kapsamları (scope) yönetir, ara katmanları (middleware) uygular ve yaşam döngüsü kancalarını tetikler. Bunun üç doğal sonucu vardır:

- **Global değişken yok.** "Global servis", kapsayıcı içinde singleton kapsamlı bir sağlayıcıdır.
- **Örnek sızıntısı yok.** Testler her test için taze bir kapsayıcı örneği oluşturur; aralarında hiçbir şey taşınmaz.
- **Bakılacak tek bir yer.** "Bu uygulama neler içeriyor?" diye sorduğunuzda yanıt, "modüller tarafından bildirilen topolojide, kapsayıcının tuttuğu her şey"dir.

## Bu kararların ortaya çıkardığı yapı {#the-shape-these-decisions-produce}

Dışarıdan bakıldığında bir Titan uygulaması şudur:

- Her şeye sahip olan tek bir `Application` nesnesi.
- Bildirilmiş imports / exports / providers içeren bir modül ağacı.
- Netron üzerinden dışa açılmış bir servis kümesi.
- İsteğe bağlı bir ekosistem modülleri kümesi (config, logger, db, cache vb.).
- Sıfır ortam (ambient) durumu.

Bir servis metodunun içinden bakıldığında ise bir Titan uygulaması şudur:

- `this`, bağımlılıkları kurucu (constructor) üzerinden enjekte edilmiş servis örneğidir.
- `@Service` üzerinde sınıf düzeyinde bir `@Contract` bildirildiğinde giriş argümanları otomatik olarak doğrulanır (veya `ValidationMiddleware` aracılığıyla tam giriş/çıkış doğrulaması yapılır).
- Giriş ara katmanında (`extractTraceparent` + `withTrace`) bağlandığında, bir W3C izleme bağlamı (trace context) `@omnitron-dev/titan/tracing` aracılığıyla geçerli eşzamansız kapsama (async scope) bağlı kalır.
- Yapılandırılmış günlük kaydı (structured logging) `LOGGER_TOKEN` (`ILogger`) veya `@Logger()` aracılığıyla enjekte edilir.
- Fırlatılan hatalar ağ üzerinde yapılandırılmış yanıtlara dönüşür (tüm aktarımlarda `TitanError`; HTTP düz `Error` nesnelerini `500 INTERNAL_ERROR` olarak sarar).

Framework'ün tamamı budur. Mekanikler için okumaya devam edin.
