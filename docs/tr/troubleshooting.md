---
sidebar_position: 4
id: "tr/troubleshooting"
slug: "/tr/docs/troubleshooting"
title: "SSS + Sorun Giderme"
description: "Yığın genelinde sık sorulan sorular ve karşılaşılan engeller."
locale: "tr"
canonicalId: "troubleshooting"
canonicalSha256: "97f870854e32ff81"
---

# SSS + Sorun Giderme {#faq-troubleshooting}

`E401`, eksik paket sürümleri, kilit dosyası bütünlüğü veya minimum sürüm yaşı hatası için [kayıt defteri tanılama](./getting-started/package-registry.md#troubleshooting) ile başlayın.

En sık karşılaşılan sorular ve hatalar. Modül bazlı sayfaların her
birinde bir "Anti-desenler" bölümü bulunur; bu sayfa ise birden
fazla modülü ilgilendiren ortak konuları bir araya getirir.

## SSS {#faq}

### Neden dekoratörler? {#why-decorators}

Titan; servis, modül ve enjeksiyon bildirimlerini TypeScript dekoratörlerinden okur. Yayımlanan yapılandırma için `experimentalDecorators` ve `emitDecoratorMetadata` seçeneklerini etkinleştirin ve önyüklemeden önce `reflect-metadata` paketini içe aktarın. Açık belirteçler çalışma zamanında arayüzleri tanımlar. [Hızlı başlangıç](./getting-started/quickstart.md) · [Bağımlılık enjeksiyonu](./titan/di/overview.md)

### Neden özel bir DI konteyneri (Nexus)? {#why-a-custom-di-container-nexus}

Nexus, Titan içindeki sağlayıcıları yönetir. Bir belirteç neyin çözümleneceğini tanımlar, bir sağlayıcı bunun nasıl oluşturulacağını açıklar ve kapsam da örneğin ne kadar süre yaşayacağını kontrol eder. Bir veritabanı havuzu uygulamanın yaşam süresi boyunca yaşayabilirken bir istek bağlamı tek bir çağrıya aittir. [Sağlayıcı bildirimleri](./titan/di/providers.md) · [Kapsamlar](./titan/di/scopes.md)

### İletişim katmanında neden JSON yerine MessagePack? {#why-messagepack-over-json-for-the-wire}

Netron’un ikili protokolü MessagePack kullanır. Bir değer düz bir sayı, dize, nesne veya diziden daha fazlasını gerektirdiğinde her iki ucun da uzantı türleri üzerinde anlaşması gerekir. Titan; `Date`, `Map` ve `BigInt` gibi değerler için kodekler kaydeder. Kodlanmış boyut gerçek mesajlara bağlıdır. [İletim türleri ve uzantı kodları](./titan/netron/serialization.md)

### Neden uygulama başına sidecar yerine tek bir arka plan servisi? {#why-one-daemon-not-per-app-sidecars}

Her düğüm, kayıtlı uygulamalar için tek bir kontrol düzlemi sunar. CLI ve Console, durumu okumak ve yaşam döngüsü işlemlerini istemek için Netron’u kullanır. Yerleşik yürütme ile sahip uygulama süreçlerini tutar ve koruyucu da arka ucu denetler. Bu sayede arka uç değişimi sırasında çalışan uygulamalar korunur. [Görselleştirilmiş düğüm mimarisi](./omnitron/architecture.md) · [Arka uç değişimi](./omnitron/backend-handoff.md)

### Neden monorepo? {#why-monorepo}

Çalışma alanı, geliştiricilerin bir servis sözleşmesini, istemcisini ve testlerini birlikte değiştirmesine olanak tanır. Ayrı depolardaki uygulamalar paylaşılan türlerini bir paket olarak yayımlayabilir. İstemci ve sunucu bağımsız olarak dağıtıldığında her iki düzen de yine bir uyumluluk planı gerektirir. [Çalışma alanı düzeni](./foundations/monorepo.md)

### Titan üretime hazır mı? {#is-titan-production-ready}

Uygulamanızın bağımlı olduğu yolları değerlendirin. Temsili yük altında başlatma, düzgün kapatma, başarısız bağımlılıklar, geçişler ve kurtarma süreçlerini test edin. Hazırlık kılavuzu kontrolleri listeler; uyumluluk sayfası ise desteklenen çalışma zamanlarını belirtir. [Üretim hazırlığı](./deployment/production-readiness.md) · [Uyumluluk](./reference/compatibility.md)

### Neden X modülü yok? {#why-isnt-there-x-module}

[Modül haritası](./titan/modules/module-map.mdx), yayımlanan entegrasyonları ve sorumluluklarını listeler. Uygulamaya özgü bir yetenek için sağlayıcılarını, bağımlılıklarını ve yaşam döngüsünü bir Titan modülü olarak bildirin. [Modül geliştirme](./titan/modules-system/authoring-modules.md)

### Bun veya Deno kullanabilir miyim? {#can-i-use-bun-or-deno}

Omnitron arka plan servisi Node.js üzerinde çalışır. Bazı kütüphane paketleri seçili API’leri Bun ve Deno üzerinde de test eder. Uygulamanızın içe aktardığı paket ve çalışma zamanı çiftini kontrol edin. [Çapraz çalışma zamanı kapsamı](./testing/cross-runtime.md) · [Uyumluluk](./reference/compatibility.md)

### Fiyatlandırma / lisanslama nasıl işliyor? {#how-does-pricing--licensing-work}

Herkese açık Omnitron deposu MIT lisanslıdır. Lisansı, kodu kullanma ve dağıtma koşullarını sağlar. Barındırma, alan adları ve etkinleştirdiğiniz tüm harici servisler ayrı maliyetlerdir. [Lisans](https://github.com/omnitron-dev/omni/blob/v0.4.43/LICENSE)

### Bu yığını NE ZAMAN kullanmamalıyım? {#when-should-i-not-use-this-stack}

Projenizin ihtiyaç duyduğu paketleri seçin. Lumen statik bir siteyi sıradan bir web sunucusuna yayımlayabilir. Xec tek bir otomasyonu bağımsız olarak çalıştırabilir. Bir tarayıcı, React olmadan `netron-browser` üzerinden Netron’u çağırabilir. Denetleyici ise süreçler ve altyapı için kalıcı bir kontrol düzlemi istediğinizde anlamlıdır. [Lumen kullanım senaryoları](./lumen/use-cases.md) · [Proje başlangıç şablonları](./omnitron/projects.md#choose-a-project) · [Uyumluluk](./reference/compatibility.md)

## Sorun Giderme {#troubleshooting}

### "Cannot resolve token X" hatası {#cannot-resolve-token-x}

Konteyner `X` token'ı için bir sağlayıcı (provider) bulamadı. Nedenleri:

| Neden | Çözüm |
| ----- | --- |
| Modül içe aktarılmamış | Üst modülün `imports: [...]` listesine ekleyin |
| Sağlayıcı eksik | `providers: [...]` listesine `{provide: TOKEN, useClass: ...}` ekleyin |
| Döngüsel bağımlılık | Bağımlılık yolunu inceleyin ve paylaşılan sağlayıcıyı ayırın veya açık bir sınır (boundary) tanımlayın |
| İki farklı `@omnitron-dev/titan` sürümü yüklü | `pnpm why @omnitron-dev/titan` — tek bir çözümlenmiş sürüm bildirmelidir |
| Yanlış modül referansı (ör. servis `Bar` içindeyken `Foo` uygulamasını içe aktarmak) | İncelemek için `app.resolve(TOKEN)` kullanın, ardından bildirimleri (declarations) takip edin |

### "Container class identity mismatch" hatası {#container-class-identity-mismatch}

Bir uygulamayı Omnitron'un module-worker modunda başlatırken bunu görürsünüz:

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

Neden: Uygulama, daemon'dan farklı bir `@omnitron-dev/titan` sürümünü sabitlemiş (pinned) **veya** çalışma alanında (workspace) farklı şekilde çözümlenen paralel `node_modules` dizinleri var.

Çözüm: `pnpm dedupe` çalıştırın, ardından `pnpm why @omnitron-dev/titan` komutunu kullanın — tek bir çözümlenmiş sürüm döndürmelidir. Döndürmezse, paketler genelindeki eş bağımlılık (peer-dependency) aralıklarını hizalayın.

### Uygulama başlıyor ancak ilk istek askıda kalıyor {#app-boots-but-first-request-hangs}

Büyük olasılıkla ağır bir servis henüz başlatılmamıştır. `afterCreate` içinde erken yükleme (eager-load) yapın:

```typescript
hooks: {
  afterCreate: async (app) => {
    await app.container.resolveAsync(HEAVY_SERVICE_TOKEN);
    // ... auth wiring ...
  },
}
```

Bkz. [En iyi uygulamalar / Ağır servisleri erken yükleme](./omnitron/best-practices.md#eager-loading-heavy-services).

### Geliştirme ortamında izleyici (watcher) sürekli tetikleniyor {#watcher-fires-constantly-in-dev}

Öncelikle izleyiciyi belirleyin. Bootstrap uygulamaları esbuild'in içe aktarma grafiğini (import graph); komut tabanlı uygulamalar ise dosya sistemi izleyicisini kullanır. Test dosyaları, bağımlılıklar ve oluşturulan çıktı dizinleri (`node_modules`, `dist`, `.turbo`, `coverage` ve `.next` dahil) dosya sistemi izleyicisi tarafından varsayılan olarak yoksayılır.

Ek yoksaymalar glob ifadeleri değil, **yol segmentleridir (path segments)**:

```typescript
watch: {
  directory: './apps/api',
  ignore: ['generated-assets'],
}
```

`**/dist/**` kullanmayın: bu eşleşen bir segment değildir. Günlükteki değişen yolu inceleyin ve bir bootstrap uygulamasının harici paketlerinden oluşturulan çıktıyı izlemek yerine gereksiz bir izleyiciyi kaldırın. Bkz. [paylaşılan çalışma alanı geliştirme](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps).

### Önyükleme (bootstrap) tanımı okunurken kaynak çalışma alanı paketi başarısız oluyor {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

Kaynak dışa aktaran (source-exporting) bir paket, yalnızca TypeScript olarak var olan kardeş bir `.js` modülünü içe aktarıyorsa, düz Node yüklemesi yetersiz kalır. Tanım okuyucunun, söz konusu çalışma alanı grafiğini uygulama paketleyicisiyle (bundler) aynı ilkeyle derlemesi gerekir. Dekoratörler (decorators) ve parametre özellikleri (parameter properties) de derleme gerektirir; yalnızca içe aktarma uzantısını değiştirmek bu sözleşmeyi (contract) çözmez.

`omnitron backend status` ile hem etkin sahibi (owner) hem de arka ucu (backend) kontrol edin. Bir arka uç devri (handoff), sahibinin yüklü kodunu korur. İş yüklerini başlatmadan önce geliştirme kaynak yolunu tam olarak sahip çalışma zamanına (owner runtime) göre doğrulayın; gerekli herhangi bir sahip değişimini somut bir duraklatma ve geri alma (rollback) planı arkasında tutun. Arka uç kaynak izlemenin etkin olduğunu iddia ederken kaynak dizinlerine JavaScript dosyaları kopyalamayın veya sabit bir sürümü yerine koymayın.

### "Daemon already running" hatası {#daemon-already-running}

Hizmet veren arka ucu, sahibini ve çalışan uygulamaları belirlemek için `omnitron backend status` ve `omnitron status` komutlarını çalıştırın. Yeniden başlatma sonrasında yalnızca bir süreç tanımlayıcısı (process identifier) sahipliği doğrulayamaz. Kesintiye uğramış bir çalışma zamanı güncellemesi için `omnitron runtime update status` ile kayıtlı planı inceleyin; çıktısı (receipt) desteklenen kurtarma eylemini belirtir. [Daemon yaşam döngüsü](./omnitron/daemon.md) · [Çalışma zamanı güncellemeleri](./omnitron/cli.md#local-runtime-updates)

### Heartbeat / keşif (discovery) kararsızlığı {#heartbeat--discovery-flapping}

Kaybı bildiren katmanı belirleyin. `omnitron node check` kayıtlı düğüm (node) bağlantısını test eder. Titan Discovery kullanan bir uygulama, kendi kayıt defterinde (registry) kendi heartbeat ve TTL değerlerini tutar. Eşik değerlerini değiştirmeden önce gerçek heartbeat boşluklarını, kayıt defteri gecikmesini ve yapılandırılan TTL değerini karşılaştırın. [Discovery TTL ayarlaması](./titan/modules/discovery.mdx#ttl-tuning-guide)

### Derleme "broken anchor" hatasıyla başarısız oluyor {#build-fails-with-broken-anchor}

Lumen Markdown bağlantıları, başlıklardan türetilen
başlık çapa kimliklerini (heading anchor IDs) kullanır. Başlık `## Some long heading`
iken `#someAnchor` bağlantısını verirseniz, doğru çapa `#some-long-heading` olur.

Çözüm: otomatik oluşturulan slug ile eşleştirin. Derlemeyi çalıştırın; uyarı
çözümlenen yolu gösterir.

### React bileşeni çok sık yeniden render ediliyor {#react-component-re-renders-too-often}

Öncelikle tarayıcının Network panelini kullanarak bir React render işlemini bir ağ isteğinden ayırt edin. Netron React, önbellek anahtarını (cache key) servisten, yöntemden ve serileştirilmiş argümanlardan türetir. Aynı değerleri içeren yeni ayrılmış bir dizi bile aynı sorguyu tanımlayabilir.

Bir istek tekrarlanıyorsa anahtarı, bileşenin yeniden bağlanmalarını (remounts), `staleTime`, geçersiz kılma (invalidation) ve yeniden getirme (refetch) ayarlarını kontrol edin. Anahtar ve istek sayısı sabitse, değişen durumu (state) veya üst bileşen render işlemini bulmak için React profiler'ı kullanın. [Sorgu önbelleği ve yeniden getirme seçenekleri](./frontend/netron/caching.md#cache-key)

### Sunucu değişikliğinden sonra TypeScript "Type X is not assignable to type Y" hatası {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

Çağıranın argümanlarını ve dönüş türünü yeni servis bildirimiyle karşılaştırın. Tüketiciyi ve testlerini hedeflenen sözleşmeye göre güncelleyin. İstemciler ve sunucular ayrı dağıtılıyorsa, yeni yapıyı zorunlu kılmadan önce uyumlu bir geçiş aşaması ekleyin. [Servis sözleşmeleri](./titan/netron/services.md)

### Ara yazılımda (middleware) "Maximum call stack exceeded" hatası {#maximum-call-stack-exceeded-in-middleware}

Özyinelemeli (recursive) ara yazılım — genellikle aynı ara yazılıma
yeniden giren `next()` çağrısıdır (unutulan koruma koşulu, sonsuz yeniden deneme).

Çözüm: yeniden denemeleri sınırlandırın, her çağrıda `next()` işlevinin tam olarak bir kez çağrıldığından emin olun.

### Dağıtım sonrası web uygulaması ChunkLoadError gösteriyor {#webapp-shows-chunkloaderror-after-deploy}

Kullanıcının tarayıcısında önbelleğe alınan eski HTML, önceki derlemeden silinen JS parçalarını (chunks) getirmeye çalışır.

Çözümler (ikisini birden uygulayın):
1. **Önceki karma (hashed) parçaları sürümler arasında çevrimiçi tutun:** `omnitron --json fleet publish-assets` aracılığıyla önceki derleme varlıklarını ana makinenin değişmez statik varlık havuzuna (immutable static asset pool) aktarın (veya `carryPreviousBuildForward` / `publishLocalAssets` — bkz. [Değişmez statik varlık havuzları](./omnitron/releases.md#immutable-static-asset-pools)) ve eksik varlıklar için SPA HTML geri dönüşü yerine `Cache-Control: no-store` ile gerçek `404` döndürün.
2. **Tarayıcıda sorunsuz kurtarma sağlayın:** Etkin bir paket (bundle) geçersiz kılındığında oturum başına bir kez sayfayı yeniden yüklemek için Prism'in `useUpdateMonitor` / `isChunkLoadError` işlevini (veya genel bir `error`/`unhandledrejection` dinleyicisini) kullanın.

### Ana makine girişi (host ingress) `recoveryPending` durumunda veya nesil (generation) çakışmasında takılı kalıyor {#host-ingress-recovery-pending}

Kesintiye uğramış bir `omnitron infra ingress apply`, `remove` veya `takeover` komutu kalıcı bir yayın günlüğü bırakır veya sizin `apply` işleminiz çalışmadan önce başka bir operatör ana makine giriş neslini (host ingress generation) ilerletmiş olabilir.

- Önce durumu inceleyin: `omnitron --json infra ingress status` (`generation`, `observedGeneration`, `ownerRevisions`, `recoveryPending`).
- Bir çökme veya başarısız yeniden yükleme sonrasında `recoveryPending` değeri `true` ise, herhangi bir dağıtımı yeniden denemeden önce `omnitron --json infra ingress recover` ile günlüğü açıkça uzlaştırın (reconcile).
- Nesil çakışması durumunda durumu yeniden okuyun, yeni `expectedGeneration` değeriyle `infra ingress validate` komutunu yeniden çalıştırın ve yalnızca kendi `(project, stack, app)` sahip bildiriminizi (manifest) uygulayın. Bkz. [Ana makine sahipliğinde genel giriş](./omnitron/infrastructure.md#host-owned-public-ingress).

### Kesinti sonrası arka uç yükseltmesi veya yerel ağ geçidi yeniden yüklemesi engelleniyor {#backend-upgrade-recovery}

- Bir aday arka uç sertifikasını yayınladıktan sonra başarısız olduysa veya `unconfirmed` beklemesi altında sonlandıysa, kurtarma planını `omnitron backend installation --recovery` ve `omnitron backend recover <checkpoint> --certified-candidate --check` (veya `omnitron backend recover --current-state --check`) ile inceleyin, ardından yalnızca eşleşen inceleme özetini (`--review <digest>`) uygulayın. Bkz. [Arka uç devri](./omnitron/backend-handoff.md).
- Yerel bir Docker yeniden başlatması ağ geçidi yukarı akış (upstream) kablolamasını bozduysa, `omnitron stack reload-gateway <project> <stack> --from <A> --to <B> --revalidate` ile doğrulayıp yeniden yükleyin.

### Geliştirme başlangıcında Redis "ECONNREFUSED" hatası {#redis-econnrefused-on-dev-boot}

Altyapı konteyneri çalışmıyor. Şunlardan birini yapın:

- `omnitron up` (altyapıyı otomatik olarak sağlar).
- `omnitron infra up` (yalnızca altyapıyı başlatır).
- `omnitron infra status` (takma adı `ps`) ile kontrol edin.

### Veritabanı geçişi (migration) kilitli {#database-migration-locked}

Çalıştırıcı (runner) geçiş kilidini alamadı. Halihazırda devam eden dağıtımı kontrol edin ve aynı veritabanı için geçiş durumunu inceleyin. PostgreSQL'de `pg_locks` danışma kilidi (advisory lock) sahiplerini, `pg_stat_activity` ise oturumlarını belirler. Oturum düzeyindeki danışma kilitleri, kilidi tutan bağlantı sonlandığında serbest bırakılır. `pg_advisory_unlock_all()` yalnızca onu çağıran oturumu etkiler.

Etkin geçişin tamamlanmasını bekleyin veya sahip dağıtımın kurtarma prosedürünü kullanın. Kilit sahibi tamamlandıktan sonra yeniden denemeden önce geçiş geçmişini ve sağlama toplamlarını (checksums) doğrulayın. [Omnitron geçişleri](./omnitron/migrations.md) · [PostgreSQL danışma kilitleri](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### "Sağlık probu zaman aşımına uğruyor" {#health-probe-times-out}

Sağlık uç noktası (health endpoint) `health.timeout` değerinden (varsayılan 5 sn) daha uzun sürüyor.

Nedenleri:
- Prob gerçek bir veritabanı sorgusu yapıyor — bunun yerine önbelleğe alınmış sağlık özetini kullanmalıdır.
- Bir gösterge (indicator) askıda kalıyor — ayrıntılı prob bazlı rapor için `omnitron health-check <app>` komutunu çalıştırın ve yavaş olan göstergeyi bulun.

Çözüm: sağlık sonucunu önceden önbelleğe alın; gösterge bazında zaman aşımları ayarlayın.

### Az önce giriş yapmama rağmen "JWT expired" hatası alıyorum {#jwt-expired-but-i-just-signed-in}

Doğrulayıcının (verifier) saatini token'ı veren servisle karşılaştırın ve token'ın son kullanma tarihi (expiry) ile geçerlilik başlangıcı (start-of-validity) iddialarını (claims) yapılandırılan sapma toleransıyla (skew tolerance) karşılaştırın. Token'ı uygulamanın güvenilen araçları içinde tutun. Önce saat kaymasını (clock drift) düzeltin, ardından erişim token'ı ömrünü ve yenileme (refresh) yönetimini gözden geçirin. [Token verme ve döndürme](./auth/token-issuance.md)

### CLI komutu hiçbir şey döndürmüyor {#cli-command-returns-nothing}

Ham çıktıyı görmek için `--json` kullanın. Çoğu komut, görüntülenecek bir şey yoksa çıktıyı gizler.

```bash
omnitron --json status
```

### Pull request ilgisiz bir test nedeniyle CI'da başarısız oluyor {#pull-request-fails-ci-on-unrelated-test}

Testler arasında paylaşılan durum (shared state) olup olmadığını kontrol edin. Yaygın nedenler:
- `vi.useFakeTimers()` geri yüklenmemiş — bir sonraki teste sızıyor.
- Tekil (singleton) sahte durum — `beforeEach` içinde `vi.clearAllMocks()` kullanın.
- Geri alma (rollback) yapılmayan bir testten kalan veritabanı satırı.
- `tmp/` dışına yapılan dosya sistemi yazmaları.

Başarısız olan testi yalıtılmış olarak çalıştırın: `vitest run path/to/file.test.ts -t 'test name'`.

## Sonraki adımda nereye bakmalı {#where-to-look-next}

Yukarıdaki soru yardımcı olmadıysa:

| Belirti | Sayfa |
| ------- | ---- |
| Modüle özgü sorun | İlgili modülün sayfası → "Anti-patterns" bölümü |
| RPC / aktarım (wire) sorunu | [Netron aktarımları](./frontend/netron/transports.md) + [hatalar](./frontend/netron/errors.md) |
| Kimlik doğrulama sorunu | [Kimlik Doğrulama ve RBAC](./omnitron/auth-rbac.md) |
| Daemon başlamıyor | [Daemon](./omnitron/daemon.md) |
| Test sorunu | [Test Etme](./testing/index.md) |
| Yavaşlık / yüksek CPU | [Gözlemlenebilirlik](./omnitron/observability.md) |
| Altyapı (Postgres/Redis) | [Altyapı](./omnitron/infrastructure.md) |
| Bileşen yanlış render ediliyor | [Prism bileşenleri](./frontend/prism/components.md) |
| Bir düzeltmeye katkıda bulunmak istiyorum | [Katkıda Bulunma](./community/contributing.md) |

## Ayrıca bakınız {#see-also}

- [Karşılaştırma](./comparison.md) — "neden bu yığın" için bağlam
- [En iyi uygulamalar](./omnitron/best-practices.md) — yukarıdaki sorunların çoğunu önleyen kalıplar
- [Mimari](./foundations/architecture.md) — katmanların nasıl bir araya geldiği
