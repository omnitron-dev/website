---
sidebar_position: 4
id: "tr/troubleshooting"
slug: "/tr/docs/troubleshooting"
title: "SSS + Sorun Giderme"
description: "Yığın genelinde sık sorulan sorular ve karşılaşılan engeller."
locale: "tr"
canonicalId: "troubleshooting"
canonicalSha256: "93ea7eb9aa6eef08"
---

# SSS + Sorun Giderme {#faq-troubleshooting}

`E401`, eksik paket sürümleri, kilit dosyası bütünlüğü veya minimum sürüm yaşı hatası için [kayıt defteri tanılaması](./getting-started/package-registry.md#troubleshooting) ile başlayın.

En sık karşılaşılan sorular ve hatalar. Modül başına
sayfaların her birinde bir "Anti-kalıplar" bölümü vardır — bu sayfa ise
kesişen konuları bir araya getirir.

## SSS {#faq}

### Neden dekoratörler? {#why-decorators}

Titan; servis, modül ve enjeksiyon bildirimlerini TypeScript dekoratörlerinden okur. Yayımlanan yapılandırma için `experimentalDecorators` ve `emitDecoratorMetadata` seçeneklerini etkinleştirin ve önyüklemeden önce `reflect-metadata` paketini içe aktarın. Açık belirteçler (token), arayüzleri çalışma zamanında tanımlar. [Hızlı Başlangıç](./getting-started/quickstart.md) · [Bağımlılık enjeksiyonu](./titan/di/overview.md)

### Neden özel bir DI konteyneri (Nexus)? {#why-a-custom-di-container-nexus}

Nexus, Titan içindeki sağlayıcıları (provider) yönetir. Bir belirteç neyin çözümleneceğini tanımlar, bir sağlayıcı bunun nasıl oluşturulacağını açıklar ve kapsam (scope) örneğin ne kadar süre yaşayacağını kontrol eder. Bir veritabanı havuzu uygulamanın yaşam süresi boyunca yaşayabilirken, bir istek bağlamı tek bir çağrıya aittir. [Sağlayıcı bildirimleri](./titan/di/providers.md) · [Kapsamlar](./titan/di/scopes.md)

### İletişim hattında neden JSON yerine MessagePack? {#why-messagepack-over-json-for-the-wire}

Netron’un ikili protokolü MessagePack kullanır. Bir değer düz bir sayı, dize, nesne veya diziden fazlasını gerektirdiğinde her iki ucun da uzantı türleri üzerinde anlaşması gerekir. Titan; `Date`, `Map` ve `BigInt` gibi değerler için kodlayıcılar (codec) kaydeder. Kodlanmış boyut gerçek mesajlara bağlıdır. [İletim türleri ve uzantı kodları](./titan/netron/serialization.md)

### Neden uygulama başına sidecar değil de tek bir arka plan servisi? {#why-one-daemon-not-per-app-sidecars}

Her düğüm (node), kayıtlı uygulamalar için tek bir kontrol düzlemi sunar. CLI ve Console, durumu okumak ve yaşam döngüsü işlemlerini istemek için Netron’u kullanır. Yerleşik yürütme ile sahip (owner) uygulama süreçlerini tutar ve koruyucu (guardian) arka ucu denetler. Bu sayede arka uç değişimi çalışan uygulamaları koruyabilir. [Resimli düğüm mimarisi](./omnitron/architecture.md) · [Arka uç değişimi](./omnitron/backend-handoff.md)

### Neden monorepo? {#why-monorepo}

Çalışma alanı (workspace), geliştiricilerin bir servis sözleşmesini, istemcisini ve testlerini birlikte değiştirmesine olanak tanır. Ayrı depolardaki uygulamalar paylaşılan türlerini bir paket olarak yayımlayabilir. İstemci ve sunucu bağımsız olarak dağıtıldığında her iki düzenin de yine bir uyumluluk planına ihtiyacı vardır. [Çalışma alanı düzeni](./foundations/monorepo.md)

### Titan üretime hazır mı? {#is-titan-production-ready}

Uygulamanızın bağlı olduğu yolları değerlendirin. Başlatma, zarif kapatma (graceful shutdown), başarısız bağımlılıklar, geçişler (migration) ve kurtarma süreçlerini temsili yük altında test edin. Hazırlık kılavuzu kontrolleri listeler; uyumluluk sayfası ise desteklenen çalışma zamanlarını belirtir. [Üretime hazırlık](./deployment/production-readiness.md) · [Uyumluluk](./reference/compatibility.md)

### Neden X modülü yok? {#why-isnt-there-x-module}

[Modül haritası](./titan/modules/module-map.mdx), yayımlanan entegrasyonları ve sorumluluklarını listeler. Uygulamaya özgü bir yetenek için sağlayıcılarını, bağımlılıklarını ve yaşam döngüsünü bir Titan modülü olarak tanımlayın. [Modül yazma](./titan/modules-system/authoring-modules.md)

### Bun veya Deno kullanabilir miyim? {#can-i-use-bun-or-deno}

Omnitron arka plan servisi (daemon) Node.js üzerinde çalışır. Bazı kütüphane paketleri seçili API'leri Bun ve Deno üzerinde de test eder. Uygulamanızın içe aktardığı paket ve çalışma zamanı çiftini kontrol edin. [Çapraz çalışma zamanı kapsamı](./testing/cross-runtime.md) · [Uyumluluk](./reference/compatibility.md)

### Fiyatlandırma / lisanslama nasıl işliyor? {#how-does-pricing--licensing-work}

Halka açık Omnitron deposu MIT lisanslıdır. Lisansı, kodu kullanma ve dağıtma koşullarını tanımlar. Etkinleştirdiğiniz barındırma, alan adları ve tüm harici servisler ayrı maliyetlerdir. [Lisans](https://github.com/omnitron-dev/omni/blob/v0.4.48/LICENSE)

### Bu yığını NE ZAMAN kullanmamalıyım? {#when-should-i-not-use-this-stack}

Projenizin ihtiyaç duyduğu paketleri seçin. Lumen sıradan bir web sunucusuna statik bir site yayımlayabilir. Xec tek bir otomasyonu bağımsız olarak çalıştırabilir. Bir tarayıcı React olmadan `netron-browser` aracılığıyla Netron'u çağırabilir. Denetleyici (supervisor), süreçler ve altyapı için kalıcı bir kontrol düzlemi istediğinizde anlamlıdır. [Lumen kullanım senaryoları](./lumen/use-cases.md) · [Proje başlangıçları](./omnitron/projects.md#choose-a-project) · [Uyumluluk](./reference/compatibility.md)

## Sorun Giderme {#troubleshooting}

### "Cannot resolve token X" hatası {#cannot-resolve-token-x}

Konteyner, `X` token'ı için bir sağlayıcı (provider) bulamadı. Nedenleri:

| Neden | Çözüm |
| ----- | --- |
| Modül içe aktarılmamış | Üst modülün `imports: [...]` listesine ekleyin |
| Sağlayıcı eksik | `providers: [...]` listesine `{provide: TOKEN, useClass: ...}` ekleyin |
| Döngüsel bağımlılık (circular dependency) | Bağımlılık yolunu inceleyin ve ortak sağlayıcıyı ayırın ya da açık bir sınır tanımlayın |
| İki farklı `@omnitron-dev/titan` sürümü yüklü | `pnpm why @omnitron-dev/titan` — tek bir çözümlenmiş sürüm bildirmelidir |
| Yanlış modül referansı (ör. servis `Bar` içindeyken `Foo` uygulamasını içe aktarmak) | İncelemek için `app.resolve(TOKEN)` kullanın, ardından bildirimleri izleyin |

### "Container class identity mismatch" hatası {#container-class-identity-mismatch}

Omnitron'un module-worker modunda bir uygulamayı başlatırken bunu görürsünüz:

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

Neden: Uygulama, daemon'dan farklı bir `@omnitron-dev/titan` sürümünü sabitlemiştir **veya** çalışma alanında farklı çözümlenen paralel `node_modules` dizinleri vardır.

Çözüm: `pnpm dedupe` çalıştırın, ardından `pnpm why @omnitron-dev/titan` komutunu kullanın — tek bir çözümlenmiş sürüm döndürmelidir. Döndürmüyorsa, paketler genelindeki peer-dependency aralıklarını hizalayın.

### Uygulama başlıyor ancak ilk istek askıda kalıyor {#app-boots-but-first-request-hangs}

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

Önce izleyiciyi belirleyin. Bootstrap uygulamaları esbuild'in içe aktarma grafiğini kullanır; komut tabanlı uygulamalar ise dosya sistemi izleyicisini kullanır. Test dosyaları, bağımlılıklar ve üretilen çıktı dizinleri (`node_modules`, `dist`, `.turbo`, `coverage` ve `.next` dahil) varsayılan olarak dosya sistemi izleyicisi tarafından yoksayılır.

Ek yoksaymalar glob ifadeleri değil, **yol segmentleridir** (path segments):

```typescript
watch: {
  directory: './apps/api',
  ignore: ['generated-assets'],
}
```

`**/dist/**` kullanmayın: bu eşleşen bir segment değildir. Günlükteki değişen yolu inceleyin ve bir bootstrap uygulamasının harici paketlerinden üretilen çıktıyı izlemek yerine gereksiz izleyiciyi kaldırın. Bkz. [paylaşılan çalışma alanı geliştirmesi](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps).

### Kaynak çalışma alanı paketi bir bootstrap tanımını okurken başarısız oluyor {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

Kaynak dışa aktaran bir paket yalnızca TypeScript olarak var olan kardeş bir `.js` modülünü içe aktarıyorsa, düz Node yüklemesi yeterli değildir. Tanım okuyucunun, bu çalışma alanı grafiğini uygulama paketleyicisi (bundler) ile aynı ilkeyle derlemesi gerekir. Dekoratörler ve parametre özellikleri de derleme gerektirir; yalnızca bir içe aktarma uzantısını değiştirmek bu sözleşmeyi çözmez.

`omnitron backend status` ile etkin sahibi (owner) ve arka ucu (backend) kontrol edin. Bir arka uç devri (backend handoff), sahibinin yüklediği kodu korur. İş yüklerini başlatmadan önce geliştirme kaynak yolunu tam olarak ilgili sahip çalışma zamanına göre doğrulayın; gerekli herhangi bir sahip değişimini somut bir duraklatma ve geri alma (rollback) planı arkasında tutun. Arka uç kaynak izlemesinin etkin olduğunu iddia ederken kaynak dizinlerine JavaScript dosyaları kopyalamayın veya sabit bir sürümle ikame etmeyin.

### "Daemon already running" hatası {#daemon-already-running}

Hizmet veren arka ucu, sahibini ve çalışan uygulamaları belirlemek için `omnitron backend status` ve `omnitron status` komutlarını çalıştırın. Bir yeniden başlatmanın ardından yalnızca işlem kimliği (PID) sahipliği kanıtlayamaz. Kesintiye uğramış bir çalışma zamanı güncellemesi için kaydedilmiş planı `omnitron runtime update status` ile inceleyin; makbuzu desteklenen kurtarma eylemini belirtir. [Daemon yaşam döngüsü](./omnitron/daemon.md) · [Çalışma zamanı güncellemeleri](./omnitron/cli.md#local-runtime-updates)

### Heartbeat / keşif (discovery) kararsızlığı (flapping) {#heartbeat--discovery-flapping}

Kaybı bildiren katmanı belirleyin. `omnitron node check`, kayıtlı düğüm bağlantısını test eder. Titan Discovery kullanan bir uygulama, kendi kayıt defterinde (registry) kendi heartbeat ve TTL değerlerini tutar. Eşiklerini değiştirmeden önce gerçek heartbeat aralıklarını, kayıt defteri gecikmesini ve yapılandırılmış TTL'yi karşılaştırın. [Discovery TTL ayarlama](./titan/modules/discovery.mdx#ttl-tuning-guide)

### Derleme "broken anchor" hatasıyla başarısız oluyor {#build-fails-with-broken-anchor}

Lumen Markdown bağlantıları, başlıklardan türetilen
başlık çapa (anchor) kimliklerini kullanır. Başlık `## Some long heading` iken
`#someAnchor` bağlantısı verirseniz, çapa `#some-long-heading` olur.

Çözüm: Otomatik oluşturulan slug ile eşleştirin. Derlemeyi çalıştırın; uyarı
çözümlenen yolu gösterir.

### React bileşeni çok sık yeniden render ediliyor {#react-component-re-renders-too-often}

Önce tarayıcının Ağ (Network) panelini kullanarak bir React render işlemini ağ isteğinden ayırt edin. Netron React, önbellek anahtarını servisten, metottan ve serileştirilmiş argümanlardan türetir. Aynı değerleri içeren yeni tahsis edilmiş bir dizi yine aynı sorguyu tanımlayabilir.

Bir istek tekrarlanıyorsa anahtarı, bileşen yeniden bağlanmalarını (remount), `staleTime`, geçersiz kılma (invalidation) ve yeniden getirme (refetch) ayarlarını kontrol edin. Anahtar ve istek sayısı sabitse, değişen durumu veya üst render işlemini bulmak için React profiler kullanın. [Sorgu önbelleği ve yeniden getirme seçenekleri](./frontend/netron/caching.md#cache-key)

### Sunucu değişikliğinden sonra TypeScript "Type X is not assignable to type Y" hatası {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

Çağıranın argümanlarını ve dönüş türünü yeni servis bildirimiyle karşılaştırın. Tüketiciyi ve testlerini amaçlanan sözleşmeye göre güncelleyin. İstemciler ve sunucular ayrı dağıtılıyorsa, yeni yapıyı zorunlu kılmadan önce uyumlu bir geçiş aşaması ekleyin. [Servis sözleşmeleri](./titan/netron/services.md)

### Middleware içinde "Maximum call stack exceeded" hatası {#maximum-call-stack-exceeded-in-middleware}

Özyinelemeli (recursive) middleware — genellikle aynı middleware'e yeniden giren `next()` çağrısı yapan bir middleware (unutulmuş koruma koşulu, sonsuz yeniden deneme).

Çözüm: Yeniden denemeleri sınırlandırın, çağrı başına `next()` fonksiyonunun tam olarak bir kez çağrıldığından emin olun.

### Dağıtımdan sonra web uygulaması ChunkLoadError gösteriyor {#webapp-shows-chunkloaderror-after-deploy}

Kullanıcının tarayıcısında önbelleğe alınmış eski HTML, önceki derlemeden silinmiş JS parçalarını (chunk) getirmeye çalışır.

Çözümler (ikisini birden uygulayın):
1. **Önceki hash'lenmiş parçaları sürümler boyunca çevrimiçi tutun:** `omnitron --json fleet publish-assets` (veya `carryPreviousBuildForward` / `publishLocalAssets` — bkz. [Değişmez statik varlık havuzları](./omnitron/releases.md#immutable-static-asset-pools)) aracılığıyla önceki derleme varlıklarını konağın değişmez statik varlık havuzuna taşıyın ve eksik varlıklar için SPA HTML geri dönüşü (fallback) yerine `Cache-Control: no-store` ile gerçek `404` sunun.
2. **Tarayıcıda temiz şekilde kurtarın:** Etkin bir paket geçersiz kılındığında oturum başına bir kez sayfayı yeniden yüklemek için Prism'in `useUpdateMonitor` / `isChunkLoadError` yardımcısını (veya genel bir `error`/`unhandledrejection` dinleyicisini) kullanın.

### Konak ingress'i `recoveryPending` durumunda takılı kaldı veya nesil (generation) çakışması var {#host-ingress-recovery-pending}

Kesintiye uğramış bir `omnitron infra ingress configure`, `apply`, `restore`,
`rollback-takeover` veya `remove` işlemi kalıcı bir yayın günlüğü (publication journal) bırakır ya da
siz `apply` komutunu çalıştırmadan önce başka bir operatör konak ingress neslini ilerletmiştir.

- Önce durumu inceleyin: `omnitron --json infra ingress status` (`generation`,
  `observedGeneration`, `ownerRevisions`, `recoveryPending`).
- Bir çökme veya başarısız yeniden yüklemeden sonra `recoveryPending` true ise,
  herhangi bir dağıtımı yeniden denemeden önce günlüğü `omnitron --json infra ingress recover` ile
  açıkça uzlaştırın.
- Nesil çakışmasında durumu yeniden okuyun, yeni `expectedGeneration` ile
  `infra ingress validate` komutunu yeniden çalıştırın ve yalnızca kendi `(project, stack, app)`
  sahip manifestinizi uygulayın. Bkz. [Konak sahipliğinde genel ingress](./omnitron/infrastructure.md#host-owned-public-ingress).

### Kesinti sonrası arka uç yükseltmesi veya yerel ağ geçidi (gateway) yeniden yüklemesi engellendi {#backend-upgrade-recovery}

- Aday bir arka uç sertifikasını yayınladıktan sonra başarısız olduysa veya `unconfirmed`
  bekleme durumunda sonlandıysa, `omnitron backend installation --recovery` ve
  `omnitron backend recover <checkpoint> --certified-candidate --check` (veya
  `omnitron backend recover --current-state --check`) ile kurtarma planını inceleyin, ardından
  yalnızca eşleşen inceleme özetini (`--review <digest>`) uygulayın. Bkz.
  [Arka uç devri](./omnitron/backend-handoff.md).
- Yerel bir Docker yeniden başlatması ağ geçidi upstream bağlantısını bozduysa,
  `omnitron stack reload-gateway <project> <stack> --from <A> --to <B> --revalidate` ile
  doğrulayın ve yeniden yükleyin.

### Geliştirme başlatmasında Redis "ECONNREFUSED" hatası {#redis-econnrefused-on-dev-boot}

Altyapı konteyneri çalışmıyor. Şunlardan birini yapın:

- `omnitron up` (altyapıyı otomatik olarak sağlar).
- `omnitron infra up` (yalnızca altyapı).
- `omnitron infra status` (takma ad `ps`) ile kontrol edin.

### Veritabanı migrasyonu kilitlendi {#database-migration-locked}

Çalıştırıcı (runner) migrasyon kilidini alamadı. Halihazırda devam eden dağıtımı kontrol edin ve aynı veritabanı için migrasyon durumunu inceleyin. PostgreSQL'de `pg_locks` danışma (advisory) kilit sahiplerini, `pg_stat_activity` ise oturumlarını tanımlar. Oturum düzeyindeki danışma kilitleri, kilidi tutan bağlantı sonlandığında serbest bırakılır. `pg_advisory_unlock_all()` yalnızca onu çağıran oturumu etkiler.

Etkin migrasyonun bitmesini bekleyin veya sahip dağıtımın kurtarma prosedürünü kullanın. Kilidi tutan işlem tamamlandığında, yeniden denemeden önce migrasyon geçmişini ve sağlama toplamlarını (checksum) doğrulayın. [Omnitron migrasyonları](./omnitron/migrations.md) · [PostgreSQL danışma kilitleri](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### "Health probe times out" hatası {#health-probe-times-out}

Sağlık uç noktası `health.timeout` (varsayılan 5 sn) süresinden daha uzun sürüyor.

Nedenler:
- Yoklama (probe) gerçek bir DB sorgusu yapıyor — önbelleğe alınmış sağlık
  özetini kullanmalıdır.
- Bir gösterge (indicator) askıda kalıyor — yoklama başına ayrıntılı rapor için
  `omnitron health-check <app>` çalıştırın ve yavaş göstergeyi bulun.

Çözüm: Sağlık sonucunu önceden önbelleğe alın; gösterge başına zaman aşımları ayarlayın.

### Yeni oturum açmış olmama rağmen "JWT expired" hatası {#jwt-expired-but-i-just-signed-in}

Doğrulayıcının (verifier) saatini token'ı düzenleyen servisle karşılaştırın ve token'ın son kullanma ile geçerlilik başlangıcı taleplerini (claim) yapılandırılmış saat sapması (skew) toleransıyla kıyaslayın. Token'ı uygulamanın güvenilir araçlarında tutun. Önce saat kaymasını düzeltin, ardından erişim token'ı ömrünü ve yenileme yönetimini gözden geçirin. [Token düzenleme ve döndürme](./auth/token-issuance.md)

### CLI komutu hiçbir şey döndürmüyor {#cli-command-returns-nothing}

Ham çıktıyı görmek için `--json` kullanın. Çoğu komut, görüntülenecek bir şey yoksa
çıktıyı gizler.

```bash
omnitron --json status
```

### Pull-request, CI'da ilgisiz bir testte başarısız oluyor {#pull-request-fails-ci-on-unrelated-test}

Testler arasında paylaşılan durum olup olmadığını kontrol edin. Yaygın nedenler:
- `vi.useFakeTimers()` geri yüklenmemiş — bir sonraki teste sızar.
- Singleton mock durumu — `beforeEach` içinde `vi.clearAllMocks()`.
- Geri alınmamış (non-rollback) bir testten kalan DB satırı.
- `tmp/` dışına yapılan dosya sistemi yazma işlemleri.

Başarısız olan testi yalıtılmış olarak çalıştırın: `vitest run path/to/file.test.ts -t 'test name'`.

## Sonraki adımlar {#where-to-look-next}

Yukarıdaki soru yardımcı olmadıysa:

| Belirti | Sayfa |
| ------- | ---- |
| Modüle özgü sorun | Modülün sayfası → "Anti-patterns" bölümü |
| RPC / kablo (wire) sorunu | [Netron aktarımları](./frontend/netron/transports.md) + [hatalar](./frontend/netron/errors.md) |
| Yetkilendirme (Auth) sorunu | [Auth ve RBAC](./omnitron/auth-rbac.md) |
| Daemon başlamıyor | [Daemon](./omnitron/daemon.md) |
| Test sorunu | [Test etme](./testing/index.md) |
| Yavaş / yüksek CPU | [Gözlemlenebilirlik](./omnitron/observability.md) |
| Altyapı (Postgres/Redis) | [Altyapı](./omnitron/infrastructure.md) |
| Bileşen yanlış render ediliyor | [Prism bileşenleri](./frontend/prism/components.md) |
| Düzeltmeye katkıda bulunmak istiyorum | [Katkıda bulunma](./community/contributing.md) |

## Ayrıca bkz. {#see-also}

- [Karşılaştırma](./comparison.md) — "neden bu teknoloji yığını" için bağlam
- [En iyi uygulamalar](./omnitron/best-practices.md) — yukarıdaki sorunların çoğunu
  önleyen kalıplar
- [Mimari](./foundations/architecture.md) — katmanların nasıl bir araya geldiği
