---
sidebar_position: 4
id: "tr/troubleshooting"
slug: "/tr/docs/troubleshooting"
title: "SSS + Sorun Giderme"
description: "Yığın genelinde sık sorulan sorular ve karşılaşılan engeller."
locale: "tr"
canonicalId: "troubleshooting"
canonicalSha256: "5c5c74edb407ba6a"
---

# SSS + Sorun Giderme {#faq-troubleshooting}

`E401`, eksik paket sürümleri, kilit dosyası bütünlüğü veya minimum sürüm yaşı hatası için [kayıt defteri tanılaması](./getting-started/package-registry.md#troubleshooting) ile başlayın.

En sık karşılaşılan sorular ve hatalar. Modül bazlı
sayfaların her birinde bir "Anti-kalıplar" bölümü bulunur — bu sayfa
birden fazla alanı ilgilendirenleri bir araya getirir.

## SSS {#faq}

### Neden dekoratörler? {#why-decorators}

Titan; servis, modül ve enjeksiyon bildirimlerini TypeScript dekoratörlerinden okur. Yayımlanan yapılandırma için `experimentalDecorators` ve `emitDecoratorMetadata` seçeneklerini etkinleştirin ve başlatma öncesinde `reflect-metadata` paketini içe aktarın. Açık belirteçler çalışma zamanında arayüzleri tanımlar. [Hızlı Başlangıç](./getting-started/quickstart.md) · [Bağımlılık enjeksiyonu](./titan/di/overview.md)

### Neden özel bir DI konteyneri (Nexus)? {#why-a-custom-di-container-nexus}

Nexus, Titan içindeki sağlayıcıları yönetir. Bir belirteç neyin çözümleneceğini tanımlar, bir sağlayıcı bunun nasıl oluşturulacağını açıklar ve kapsam da örneğin ne kadar süre yaşayacağını kontrol eder. Bir veritabanı havuzu uygulamanın ömrü boyunca yaşayabilirken bir istek bağlamı tek bir çağrıya aittir. [Sağlayıcı bildirimleri](./titan/di/providers.md) · [Kapsamlar](./titan/di/scopes.md)

### Ağ iletişimi için neden JSON yerine MessagePack? {#why-messagepack-over-json-for-the-wire}

Netron’ın ikili protokolü MessagePack kullanır. Bir değer düz bir sayı, dize, nesne veya diziden daha fazlasını gerektirdiğinde her iki ucun da uzantı türleri üzerinde uzlaşması gerekir. Titan; `Date`, `Map` ve `BigInt` gibi değerler için kodekler kaydeder. Kodlanmış boyut gerçek mesajlara bağlıdır. [İletim türleri ve uzantı kodları](./titan/netron/serialization.md)

### Neden uygulama başına sidecar yerine tek bir daemon? {#why-one-daemon-not-per-app-sidecars}

Her düğüm, kayıtlı uygulamalar için tek bir kontrol düzlemi sunar. CLI ve Console, durumu okumak ve yaşam döngüsü işlemleri talep etmek için Netron kullanır. Kalıcı yürütme ile owner uygulama süreçlerini tutar ve guardian arka ucu denetler. Bu sayede arka uç değişimi sırasında çalışan uygulamalar korunur. [Görselleştirilmiş düğüm mimarisi](./omnitron/architecture.md) · [Arka uç değişimi](./omnitron/backend-handoff.md)

### Neden monorepo? {#why-monorepo}

Çalışma alanı, bakımcılara bir servis sözleşmesini, istemcisini ve testlerini birlikte değiştirme imkânı verir. Ayrı depolardaki uygulamalar paylaşılan türlerini bir paket olarak yayımlayabilir. İstemci ve sunucu bağımsız olarak dağıtıldığında her iki düzenin de yine bir uyumluluk planına ihtiyacı vardır. [Çalışma alanı düzeni](./foundations/monorepo.md)

### Titan üretim ortamına hazır mı? {#is-titan-production-ready}

Uygulamanızın bağlı olduğu yolları değerlendirin. Başlatma, kontrollü kapatma, başarısız bağımlılıklar, geçişler ve kurtarma süreçlerini temsili yük altında test edin. Hazırlık kılavuzu kontrolleri listeler; uyumluluk sayfası ise desteklenen çalışma zamanlarını belirtir. [Üretime hazırlık](./deployment/production-readiness.md) · [Uyumluluk](./reference/compatibility.md)

### Neden X modülü yok? {#why-isnt-there-x-module}

[Modül haritası](./titan/modules/module-map.mdx), yayımlanan entegrasyonları ve sorumluluklarını listeler. Uygulamaya özgü bir yetenek için sağlayıcılarını, bağımlılıklarını ve yaşam döngüsünü bir Titan modülü olarak bildirin. [Modül oluşturma](./titan/modules-system/authoring-modules.md)

### Bun veya Deno kullanabilir miyim? {#can-i-use-bun-or-deno}

Omnitron daemon’u Node.js üzerinde çalışır. Bazı kütüphane paketleri seçili API’leri Bun ve Deno üzerinde de test eder. Uygulamanızın içe aktardığı paket ve çalışma zamanı çiftini kontrol edin. [Çalışma zamanları arası kapsam](./testing/cross-runtime.md) · [Uyumluluk](./reference/compatibility.md)

### Fiyatlandırma / lisanslama nasıl işliyor? {#how-does-pricing--licensing-work}

Herkese açık Omnitron deposu MIT lisanslıdır. Lisansı, kodu kullanma ve dağıtma koşullarını sağlar. Barındırma, alan adları ve etkinleştirdiğiniz tüm harici servisler ayrı maliyetlerdir. [Lisans](https://github.com/omnitron-dev/omni/blob/v0.4.40/LICENSE)

### Bu yığını NE ZAMAN kullanmamalıyım? {#when-should-i-not-use-this-stack}

Projenizin ihtiyaç duyduğu paketleri seçin. Lumen sıradan bir web sunucusuna statik bir site yayımlayabilir. Xec tek bir otomasyonu bağımsız olarak çalıştırabilir. Bir tarayıcı, React olmadan `netron-browser` aracılığıyla Netron’ı çağırabilir. Denetleyici, süreçler ve altyapı için kalıcı bir kontrol düzlemi istediğinizde anlamlıdır. [Lumen kullanım senaryoları](./lumen/use-cases.md) · [Proje başlangıç şablonları](./omnitron/projects.md#choose-a-project) · [Uyumluluk](./reference/compatibility.md)

## Sorun Giderme {#troubleshooting}

### "Cannot resolve token X" {#cannot-resolve-token-x}

Konteyner `X` belirteci (token) için bir sağlayıcı (provider) bulamadı. Nedenleri:

| Neden | Çözüm |
| ----- | ----- |
| Modül içe aktarılmamış | Üst modülün `imports: [...]` dizisine ekleyin |
| Sağlayıcı eksik | `providers: [...]` dizisine `{provide: TOKEN, useClass: ...}` ekleyin |
| Döngüsel bağımlılık | Bağımlılık yolunu inceleyin ve paylaşılan sağlayıcıyı ayırın ya da açık bir sınır (boundary) tanımlayın |
| İki farklı `@omnitron-dev/titan` sürümü kurulu | `pnpm why @omnitron-dev/titan` — çözümlenmiş tek bir sürüm bildirmelidir |
| Yanlış modül referansı (ör. servis `Bar` içindeyken `Foo` uygulamasını içe aktarmak) | İncelemek için `app.resolve(TOKEN)` kullanın, ardından bildirimleri izleyin |

### "Container class identity mismatch" {#container-class-identity-mismatch}

Bir uygulamayı Omnitron'un module-worker modunda başlatırken bu hatayı görürsünüz:

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

Neden: Uygulama daemon'dan farklı bir `@omnitron-dev/titan` sürümüne sabitlenmiştir **veya** çalışma alanında farklı şekilde çözümlenen paralel `node_modules` dizinleri vardır.

Çözüm: Önce `pnpm dedupe`, ardından `pnpm why @omnitron-dev/titan` çalıştırın — tek bir çözümlenmiş sürüm döndürmelidir. Döndürmüyorsa, paketler genelindeki peer-dependency aralıklarını hizalayın.

### Uygulama başlatılıyor ancak ilk istek askıda kalıyor {#app-boots-but-first-request-hangs}

Büyük olasılıkla ağır bir servis henüz başlatılmamıştır. `afterCreate` içinde önceden yükleyin (eager-load):

```typescript
hooks: {
  afterCreate: async (app) => {
    await app.container.resolveAsync(HEAVY_SERVICE_TOKEN);
    // ... auth wiring ...
  },
}
```

Bkz. [En iyi uygulamalar / Ağır servisleri önceden yükleme](./omnitron/best-practices.md#eager-loading-heavy-services).

### Geliştirme ortamında izleyici (watcher) sürekli tetikleniyor {#watcher-fires-constantly-in-dev}

Önce izleyiciyi belirleyin. Önyükleme (bootstrap) uygulamaları esbuild'in içe aktarma grafiğini; komut tabanlı uygulamalar ise dosya sistemi izleyicisini kullanır. Test dosyaları, bağımlılıklar ve üretilen çıktı dizinleri (`node_modules`, `dist`, `.turbo`, `coverage` ve `.next` dahil) dosya sistemi izleyicisi tarafından varsayılan olarak yok sayılır.

Ek yok saymalar glob ifadeleri değil, **yol segmentleridir** (path segments):

```typescript
watch: {
  directory: './apps/api',
  ignore: ['generated-assets'],
}
```

`**/dist/**` kullanmayın: bu eşleşen bir segment değildir. Günlükte değişen yolu inceleyin ve bir önyükleme uygulamasının harici paketlerinden üretilen çıktıyı izlemek yerine gereksiz izleyiciyi kaldırın. Bkz. [paylaşımlı çalışma alanı geliştirme](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps).

### Önyükleme tanımı okunurken kaynak çalışma alanı paketi başarısız oluyor {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

Kaynak dışa aktaran bir paket yalnızca TypeScript olarak var olan kardeş bir `.js` modülünü içe aktarıyorsa, düz Node yüklemesi yeterli olmaz. Tanım okuyucunun, bu çalışma alanı grafiğini uygulama paketleyicisi (bundler) ile aynı ilkeyle derlemesi gerekir. Dekoratörler ve parametre özellikleri (parameter properties) de derleme gerektirir; yalnızca içe aktarma uzantısını değiştirmek bu sözleşmeyi çözmez.

`omnitron backend status` ile hem etkin sahibi (owner) hem de arka ucu (backend) kontrol edin. Bir arka uç devri (handoff), sahibinin yüklü kodunu korur. İş yüklerini başlatmadan önce geliştirme kaynak yolunu tam sahip çalışma zamanına (owner runtime) karşı doğrulayın; gereken herhangi bir sahip değişimini somut bir duraklatma ve geri alma (rollback) planı arkasında tutun. Arka uç kaynak izlemenin etkin olduğunu iddia ederken kaynak dizinlerine JavaScript dosyaları kopyalamayın veya sabit bir sürümü yerine koymayın.

### "Daemon already running" {#daemon-already-running}

Hizmet veren arka ucu, sahibini ve çalışan uygulamaları belirlemek için `omnitron backend status` ve `omnitron status` komutlarını çalıştırın. Yeniden başlatma sonrasında tek başına bir süreç tanımlayıcısı (PID) sahipliği belirleyemez. Kesintiye uğramış bir çalışma zamanı güncellemesi için kaydedilen planı `omnitron runtime update status` ile inceleyin; alındısı (receipt) desteklenen kurtarma eylemini belirtir. [Daemon yaşam döngüsü](./omnitron/daemon.md) · [Çalışma zamanı güncellemeleri](./omnitron/cli.md#local-runtime-updates)

### Heartbeat / keşif kararsızlığı (flapping) {#heartbeat--discovery-flapping}

Kaybı bildiren katmanı belirleyin. `omnitron node check` kayıtlı düğüm bağlantısını test eder. Titan Discovery kullanan bir uygulama kendi kayıt defterinde (registry) kendi heartbeat ve TTL değerlerini tutar. Eşik değerlerini değiştirmeden önce gerçek heartbeat aralıklarını, kayıt defteri gecikmesini ve yapılandırılmış TTL değerini karşılaştırın. [Discovery TTL ayarlama](./titan/modules/discovery.mdx#ttl-tuning-guide)

### Derleme "broken anchor" hatasıyla başarısız oluyor {#build-fails-with-broken-anchor}

Lumen Markdown bağlantıları, başlıklardan türetilen başlık çapa kimliklerini (anchor ID) kullanır. `#someAnchor` bağlantısını verirseniz ancak başlık `## Some long heading` ise, çapa `#some-long-heading` olur.

Çözüm: Otomatik oluşturulan slug ile eşleştirin. Derlemeyi çalıştırın; uyarı çözümlenen yolu gösterir.

### React bileşeni çok sık yeniden render ediliyor {#react-component-re-renders-too-often}

İlk olarak tarayıcının Network panelini kullanarak bir React render işlemini bir ağ isteğinden ayırt edin. Netron React, önbellek anahtarını servisten, yöntemden ve serileştirilmiş argümanlardan türetir. Aynı değerleri içeren yeni ayrılmış (allocated) bir dizi yine de aynı sorguyu tanımlayabilir.

Bir istek tekrarlanıyorsa anahtarı, bileşenin yeniden bağlanmalarını (remount), `staleTime`, geçersiz kılma (invalidation) ve yeniden getirme (refetch) ayarlarını kontrol edin. Anahtar ve istek sayısı sabitse, değişen durumu veya üst render işlemini bulmak için React Profiler kullanın. [Sorgu önbelleği ve yeniden getirme seçenekleri](./frontend/netron/caching.md#cache-key)

### Sunucu değişikliği sonrasında TypeScript "Type X is not assignable to type Y" hatası {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

Çağıranın argümanlarını ve dönüş tipini yeni servis bildirimiyle karşılaştırın. Tüketiciyi ve testlerini hedeflenen sözleşmeye göre güncelleyin. İstemciler ve sunucular ayrı dağıtılıyorsa, yeni biçimi zorunlu kılmadan önce uyumlu bir geçiş aşaması ekleyin. [Servis sözleşmeleri](./titan/netron/services.md)

### Ara katmanda "Maximum call stack exceeded" hatası {#maximum-call-stack-exceeded-in-middleware}

Özyinelemeli ara katman (middleware) — genellikle `next()` çağıran bir ara katmanın aynı ara katmana yeniden girmesidir (unutulan koruma koşulu, sonsuz yeniden deneme).

Çözüm: Yeniden denemeleri sınırlandırın, çağrı başına `next()` yönteminin tam olarak bir kez çağrıldığından emin olun.

### Dağıtım sonrası web uygulaması ChunkLoadError gösteriyor {#webapp-shows-chunkloaderror-after-deploy}

Kullanıcının tarayıcısında önbelleğe alınmış eski HTML, silinmiş JS parçalarını (chunk) getirmeye çalışıyordur.

Çözüm: Uygulama kabuğunda (ör. genel bir `error`/`unhandledrejection` dinleyicisi veya React hata sınırı) `ChunkLoadError` hatasını yakalayın ve tarayıcının yeni HTML ile parça bildirimini (chunk manifest) getirmesi için oturum başına bir kez sayfayı yeniden yükleyin.

### Geliştirme başlatmasında Redis "ECONNREFUSED" hatası {#redis-econnrefused-on-dev-boot}

Altyapı konteyneri ayakta değildir. Şunlardan birini yapın:

- `omnitron up` (altyapıyı otomatik olarak hazırlar).
- `omnitron infra up` (yalnızca altyapıyı başlatır).
- `omnitron infra status` (takma ad `ps`) ile kontrol edin.

### Veritabanı migrasyonu kilitli {#database-migration-locked}

Çalıştırıcı (runner) migrasyon kilidini alamadı. Halihazırda devam eden dağıtımı kontrol edin ve aynı veritabanı için migrasyon durumunu inceleyin. PostgreSQL'de `pg_locks` danışma kilidi (advisory lock) sahiplerini, `pg_stat_activity` ise oturumlarını gösterir. Oturum düzeyindeki danışma kilitleri, kilidi tutan bağlantı sonlandığında serbest bırakılır. `pg_advisory_unlock_all()` yalnızca onu çağıran oturumu etkiler.

Etkin migrasyonun bitmesini bekleyin veya sahip dağıtımın kurtarma prosedürünü kullanın. Kilit sahibi tamamladıktan sonra, yeniden denemeden önce migrasyon geçmişini ve sağlama toplamlarını (checksum) doğrulayın. [Omnitron migrasyonları](./omnitron/migrations.md) · [PostgreSQL danışma kilitleri](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### "Health probe times out" {#health-probe-times-out}

Sağlık uç noktası `health.timeout` süresinden (varsayılan 5 sn) daha uzun sürüyordur.

Nedenleri:
- Yoklama (probe) gerçek bir veritabanı sorgusu çalıştırıyordur — önbelleğe alınmış sağlık özetini kullanmalıdır.
- Göstergelerden (indicator) biri askıda kalıyordur — yoklama başına ayrıntılı rapor için `omnitron health-check <app>` çalıştırın ve yavaş göstergeyi bulun.

Çözüm: Sağlık sonucunu önceden önbelleğe alın; gösterge başına zaman aşımları ayarlayın.

### "JWT expired" hatası alıyorum ama az önce oturum açtım {#jwt-expired-but-i-just-signed-in}

Doğrulayıcının saatini veren servisle (issuing service) karşılaştırın ve belirtecin son geçerlilik ile geçerlilik başlangıcı taleplerini (claims) yapılandırılmış sapma toleransıyla (skew tolerance) kıyaslayın. Belirteci uygulamanın güvenilir araçları içinde tutun. Önce saat kaymasını düzeltin, ardından erişim belirteci ömrünü ve yenileme yönetimini gözden geçirin. [Belirteç üretimi ve rotasyonu](./auth/token-issuance.md)

### CLI komutu hiçbir şey döndürmüyor {#cli-command-returns-nothing}

Ham çıktıyı görmek için `--json` kullanın. Çoğu komut görüntülenecek bir şey yoksa çıktıyı gizler.

```bash
omnitron --json status
```

### Pull request CI'da ilgisiz bir testten dolayı başarısız oluyor {#pull-request-fails-ci-on-unrelated-test}

Testler arasında paylaşılan durum olup olmadığını kontrol edin. Yaygın nedenler:
- `vi.useFakeTimers()` geri yüklenmemiştir — bir sonraki teste sızar.
- Tekil (singleton) mock durumu — `beforeEach` içinde `vi.clearAllMocks()` kullanın.
- Geri alma (rollback) yapmayan bir testten kalan veritabanı satırı.
- `tmp/` dışına yapılan dosya sistemi yazma işlemleri.

Başarısız olan testi yalıtılmış olarak çalıştırın: `vitest run path/to/file.test.ts -t 'test name'`.

## Sonraki adımda nereye bakmalı {#where-to-look-next}

Yukarıdaki soru yardımcı olmadıysa:

| Belirti | Sayfa |
| ------- | ----- |
| Modüle özgü sorun | İlgili modülün sayfası → "Anti-patterns" bölümü |
| RPC / aktarım (wire) sorunu | [Netron aktarımları](./frontend/netron/transports.md) + [hatalar](./frontend/netron/errors.md) |
| Kimlik doğrulama sorunu | [Kimlik Doğrulama ve RBAC](./omnitron/auth-rbac.md) |
| Daemon başlatılmıyor | [Daemon](./omnitron/daemon.md) |
| Test sorunu | [Test Etme](./testing/index.md) |
| Yavaşlık / yüksek CPU | [Gözlemlenebilirlik](./omnitron/observability.md) |
| Altyapı (Postgres/Redis) | [Altyapı](./omnitron/infrastructure.md) |
| Bileşen yanlış render ediliyor | [Prism bileşenleri](./frontend/prism/components.md) |
| Bir düzeltmeye katkıda bulunmak istiyorum | [Katkıda Bulunma](./community/contributing.md) |

## Ayrıca bakınız {#see-also}

- [Karşılaştırma](./comparison.md) — "neden bu yığın" sorusu için bağlam
- [En iyi uygulamalar](./omnitron/best-practices.md) — yukarıdaki sorunların çoğunu önleyen örüntüler
- [Mimari](./foundations/architecture.md) — katmanların nasıl bir araya geldiği
