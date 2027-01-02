---
sidebar_position: 4
id: "tr/troubleshooting"
slug: "/tr/docs/troubleshooting"
title: "SSS + Sorun Giderme"
description: "Yığın genelinde sık karşılaşılan sorular ve takılma noktaları."
locale: "tr"
canonicalId: "troubleshooting"
canonicalSha256: "40d98bd36f424760"
---

# SSS + Sorun Giderme {#faq-troubleshooting}

`E401`, eksik paket sürümleri, kilit dosyası (lockfile) bütünlüğü veya minimum sürüm yaşı (minimum release age) hatası için [kayıt defteri tanılaması](./getting-started/package-registry.md#troubleshooting) ile başlayın.

En sık karşılaşılan sorular ve hatalar. Her modül sayfasının
kendi "Anti-pattern'ler" bölümü vardır; bu sayfa ise tüm
katmanları kapsayanları bir araya getirir.

## SSS {#faq}

### Neden decorator'lar? {#why-decorators}

Titan; servis, modül ve enjeksiyon bildirimlerini TypeScript decorator'larından okur. Yayınlanan yapılandırma için `experimentalDecorators` ile `emitDecoratorMetadata` seçeneklerini etkinleştirin ve başlatma (bootstrap) öncesinde `reflect-metadata` paketini içe aktarın. Açık token'lar çalışma zamanında arayüzleri tanımlar. [Hızlı başlangıç](./getting-started/quickstart.md) · [Bağımlılık enjeksiyonu](./titan/di/overview.md)

### Neden özel bir DI konteyneri (Nexus)? {#why-a-custom-di-container-nexus}

Nexus, Titan içindeki sağlayıcıları (provider) yönetir. Token neyin çözümleneceğini tanımlar, provider nasıl oluşturulacağını açıklar ve kapsam (scope) örneğin ne kadar süre yaşayacağını kontrol eder. Bir veritabanı havuzu uygulama ömrü boyunca yaşarken, bir istek bağlamı (request context) tek bir çağrıya aittir. [Sağlayıcı bildirimleri](./titan/di/providers.md) · [Kapsamlar](./titan/di/scopes.md)

### İletişim hattında JSON yerine neden MessagePack? {#why-messagepack-over-json-for-the-wire}

Netron’un ikili protokolü MessagePack kullanır. Bir değer düz bir sayı, string, nesne veya diziden daha fazlasını gerektirdiğinde her iki tarafın da uzantı tipleri (extension types) üzerinde anlaşması gerekir. Titan; `Date`, `Map` ve `BigInt` gibi değerler için kodekler kaydeder. Kodlanmış boyut gerçek mesajlara bağlıdır. [Hat tipleri ve uzantı kodları](./titan/netron/serialization.md)

### Neden uygulama başına sidecar yerine tek bir daemon? {#why-one-daemon-not-per-app-sidecars}

Her düğüm (node), kayıtlı uygulamalar için tek bir kontrol düzlemi sunar. CLI ve Console, durum bilgilerini okumak ve yaşam döngüsü işlemlerini talep etmek için Netron kullanır. Kalıcı yürütme (resident execution) ile owner uygulama süreçlerini tutarken, guardian arka ucu (backend) denetler. Bu sayede arka uç değişimi sırasında çalışan uygulamalar korunabilir. [Görselli düğüm mimarisi](./omnitron/architecture.md) · [Arka uç devri](./omnitron/backend-handoff.md)

### Neden monorepo? {#why-monorepo}

Çalışma alanı (workspace), geliştiricilerin bir servis sözleşmesini, istemcisini ve testlerini birlikte değiştirmesine olanak tanır. Ayrı depolardaki uygulamalar ise paylaştıkları tipleri bir paket olarak yayınlayabilir. İstemci ve sunucu bağımsız olarak dağıtıldığında her iki düzenin de bir uyumluluk planına ihtiyacı vardır. [Çalışma alanı düzeni](./foundations/monorepo.md)

### Titan üretim ortamına hazır mı? {#is-titan-production-ready}

Uygulamanızın bağlı olduğu yolları değerlendirin. Başlatma, kontrollü kapatma (graceful shutdown), başarısız bağımlılıklar, veritabanı geçişleri (migration) ve kurtarma senaryolarını temsili yük altında test edin. Hazırlık kılavuzu kontrolleri listeler; uyumluluk sayfası ise desteklenen çalışma zamanlarını belirtir. [Üretime hazırlık](./deployment/production-readiness.md) · [Uyumluluk](./reference/compatibility.md)

### Neden X modülü yok? {#why-isnt-there-x-module}

[Modül haritası](./titan/modules/module-map.mdx), yayınlanmış entegrasyonları ve sorumluluklarını listeler. Uygulamaya özgü bir yetenek için sağlayıcılarını, bağımlılıklarını ve yaşam döngüsünü bir Titan modülü olarak tanımlayın. [Modül yazma](./titan/modules-system/authoring-modules.md)

### Bun veya Deno kullanabilir miyim? {#can-i-use-bun-or-deno}

Omnitron daemon'ı Node.js üzerinde çalışır. Bazı kütüphane paketleri seçili API'leri Bun ve Deno üzerinde de test eder. Uygulamanızın içe aktardığı paket ve çalışma zamanı ikilisini kontrol edin. [Çapraz çalışma zamanı kapsamı](./testing/cross-runtime.md) · [Uyumluluk](./reference/compatibility.md)

### Fiyatlandırma / lisanslama nasıl işliyor? {#how-does-pricing--licensing-work}

Herkese açık Omnitron deposu MIT lisanslıdır. Lisansı, kodun kullanımı ve dağıtımı için gerekli koşulları sağlar. Barındırma, alan adları ve etkinleştirdiğiniz harici servisler ayrı maliyetlerdir. [Lisans](https://github.com/omnitron-dev/omni/blob/v0.4.49/LICENSE)

### Bu yığını NE ZAMAN kullanmamalıyım? {#when-should-i-not-use-this-stack}

Projenizin ihtiyaç duyduğu paketleri seçin. Lumen sıradan bir web sunucusuna statik bir site yayınlayabilir. Xec tek bir otomasyonu bağımsız olarak çalıştırabilir. Bir tarayıcı, React olmadan `netron-browser` aracılığıyla Netron'u çağırabilir. Denetleyici (supervisor), süreçler ve altyapı için kalıcı bir kontrol düzlemi istediğinizde anlamlıdır. [Lumen kullanım senaryoları](./lumen/use-cases.md) · [Proje başlangıç şablonları](./omnitron/projects.md#choose-a-project) · [Uyumluluk](./reference/compatibility.md)

## Sorun Giderme {#troubleshooting}

### "Cannot resolve token X" {#cannot-resolve-token-x}

Konteyner `X` belirteci (token) için bir sağlayıcı (provider) bulamadı. Nedenler:

| Neden | Çözüm |
| ----- | --- |
| Modül içe aktarılmamış | Üst modülün `imports: [...]` dizisine ekleyin |
| Sağlayıcı eksik | `providers: [...]` dizisine `{provide: TOKEN, useClass: ...}` ekleyin |
| Döngüsel bağımlılık | Bağımlılık yolunu inceleyin ve ortak sağlayıcıyı ayırın veya açık bir sınır (boundary) tanımlayın |
| İki farklı `@omnitron-dev/titan` sürümü kurulu | `pnpm why @omnitron-dev/titan` — tek bir çözümlenmiş sürüm bildirmelidir |
| Yanlış modül referansı (ör. servis `Bar` içindeyken `Foo` uygulamasını içe aktarmak) | İncelemek için `app.resolve(TOKEN)` kullanın, ardından bildirimleri takip edin |

### "Container class identity mismatch" {#container-class-identity-mismatch}

Bir uygulamayı Omnitron'un module-worker modunda başlatırken bu hatayla karşılaşırsınız:

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

Neden: uygulama, daemon'dan farklı bir `@omnitron-dev/titan` sürümünü sabitlemiştir **veya** çalışma alanında farklı şekilde çözümlenen paralel `node_modules` dizinleri vardır.

Çözüm: `pnpm dedupe`, ardından `pnpm why @omnitron-dev/titan` çalıştırın — tek bir çözümlenmiş sürüm döndürmelidir. Döndürmüyorsa, paketler genelindeki `peerDependencies` aralıklarını hizalayın.

### Uygulama başlatılıyor ancak ilk istek askıda kalıyor {#app-boots-but-first-request-hangs}

Büyük olasılıkla ağır bir servis henüz başlatılmamıştır. `afterCreate` içinde erken yükleme (eager-load) yapın:

```typescript
hooks: {
  afterCreate: async (app) => {
    await app.container.resolveAsync(HEAVY_SERVICE_TOKEN);
    // ... auth wiring ...
  },
}
```

Bkz. [En iyi uygulamalar / Ağır servislerin erken yüklenmesi](./omnitron/best-practices.md#eager-loading-heavy-services).

### Geliştirme ortamında izleyici sürekli tetikleniyor {#watcher-fires-constantly-in-dev}

Önce izleyiciyi (watcher) belirleyin. Bootstrap uygulamaları esbuild'in içe aktarma grafiğini; komut tabanlı uygulamalar ise dosya sistemi izleyicisini kullanır. Test dosyaları, bağımlılıklar ve üretilen çıktı dizinleri (`node_modules`, `dist`, `.turbo`, `coverage` ve `.next` dahil) dosya sistemi izleyicisi tarafından varsayılan olarak yoksayılır.

Ek yoksaymalar glob ifadeleri değil, **yol segmentleridir**:

```typescript
watch: {
  directory: './apps/api',
  ignore: ['generated-assets'],
}
```

`**/dist/**` kullanmayın: bu eşleşen bir segment değildir. Günlükteki değişen yolu inceleyin ve bir bootstrap uygulamasının harici paketlerinden üretilen çıktıyı izlemek yerine gereksiz bir izleyiciyi kaldırın. Bkz. [ortak çalışma alanı geliştirme](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps).

### Bootstrap tanımı okunurken kaynak çalışma alanı paketi başarısız oluyor {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

Kaynak dışa aktaran bir paket yalnızca TypeScript olarak var olan kardeş bir `.js` modülünü içe aktarıyorsa, düz Node yüklemesi yetersiz kalır. Tanım okuyucusunun bu çalışma alanı grafiğini uygulama paketleyicisiyle (bundler) aynı ilkeyle derlemesi gerekir. Dekoratörler ve parametre özellikleri de derleme gerektirir; yalnızca içe aktarma uzantısını değiştirmek bu sözleşmeyi çözmez.

Hem etkin sahibi (owner) hem de backend'i `omnitron backend status` ile kontrol edin. Bir backend devri (handoff), sahibin yüklenmiş kodunu korur. İş yüklerini başlatmadan önce geliştirme kaynak yolunu tam olarak ilgili sahip çalışma zamanına göre doğrulayın; gereken herhangi bir sahip değişimini somut bir duraklatma ve geri alma planının arkasında tutun. Backend kaynak izlemesinin etkin olduğunu iddia ederken kaynak dizinlere JavaScript dosyaları kopyalamayın veya sabit bir sürüm ikame etmeyin.

### "Daemon already running" {#daemon-already-running}

Hizmet veren backend'i, sahibini ve çalışan uygulamaları belirlemek için `omnitron backend status` ve `omnitron status` komutlarını çalıştırın. Bir yeniden başlatma sonrasında tek başına bir süreç kimliği (PID) sahipliği doğrulayamaz. Kesintiye uğramış bir çalışma zamanı güncellemesi için kaydedilen planı `omnitron runtime update status` ile inceleyin; çıktısı desteklenen kurtarma eylemini belirtir. [Daemon yaşam döngüsü](./omnitron/daemon.md) · [Çalışma zamanı güncellemeleri](./omnitron/cli.md#local-runtime-updates)

### Heartbeat / discovery kararsızlığı (flapping) {#heartbeat--discovery-flapping}

Kaybı bildiren katmanı belirleyin. `omnitron node check` kayıtlı düğüm bağlantısını test eder. Titan Discovery kullanan bir uygulama, kendi kayıt defterinde (registry) kendi heartbeat ve TTL değerlerini tutar. Eşik değerlerini değiştirmeden önce gerçek heartbeat boşluklarını, kayıt defteri gecikmesini ve yapılandırılmış TTL'i karşılaştırın. [Discovery TTL ayarlaması](./titan/modules/discovery.mdx#ttl-tuning-guide)

### Derleme "broken anchor" hatasıyla başarısız oluyor {#build-fails-with-broken-anchor}

Lumen Markdown bağlantıları, başlıklardan türetilen başlık çapa kimliklerini (anchor ID) kullanır. `#someAnchor` bağlantısı verirseniz ancak başlık `## Some long heading` ise, çapa `#some-long-heading` olur.

Çözüm: otomatik oluşturulan slug ile eşleştirin. Derlemeyi çalıştırın; uyarı mesajı çözümlenen yolu gösterir.

### React bileşeni çok sık yeniden render ediliyor {#react-component-re-renders-too-often}

Önce tarayıcının Ağ (Network) panelini kullanarak bir React render işlemini ağ isteğinden ayırt edin. Netron React, önbellek anahtarını (cache key) servisten, metottan ve serileştirilmiş argümanlardan türetir. Aynı değerleri içeren yeni tahsis edilmiş bir dizi bile aynı sorguyu tanımlayabilir.

Bir istek tekrarlanıyorsa anahtarı, bileşen yeniden bağlanmalarını (remount), `staleTime`, geçersiz kılma (invalidation) ve yeniden getirme (refetch) ayarlarını kontrol edin. Anahtar ve istek sayısı sabitse, değişen durumu (state) veya üst bileşen render'ını bulmak için React Profiler'ı kullanın. [Sorgu önbelleği ve refetch seçenekleri](./frontend/netron/caching.md#cache-key)

### Sunucu değişikliğinden sonra TypeScript "Type X is not assignable to type Y" hatası {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

Çağırıcının argümanlarını ve dönüş türünü yeni servis bildirimiyle karşılaştırın. Tüketiciyi ve testlerini hedeflenen sözleşmeye göre güncelleyin. İstemciler ve sunucular ayrı ayrı dağıtılıyorsa, yeni yapıyı zorunlu kılmadan önce uyumlu bir geçiş süreci tanımlayın. [Servis sözleşmeleri](./titan/netron/services.md)

### Middleware'de "Maximum call stack exceeded" hatası {#maximum-call-stack-exceeded-in-middleware}

Özyinelemeli (recursive) middleware — genellikle aynı middleware'e yeniden giren `next()` çağrısı yapan bir middleware (unutulmuş koruma koşulu, sonsuz yeniden deneme).

Çözüm: yeniden denemeleri sınırlandırın, çağrı başına `next()` metodunun tam olarak bir kez çağrıldığından emin olun.

### Web uygulaması dağıtım sonrasında ChunkLoadError gösteriyor {#webapp-shows-chunkloaderror-after-deploy}

Kullanıcının tarayıcısında önbelleğe alınmış eski HTML, önceki derlemeden silinmiş JS parçalarını (chunk) getirmeye çalışır.

Çözümler (ikisini birlikte uygulayın):
1. **Önceki hash'lenmiş parçaları sürümler boyunca çevrimiçi tutun:** `omnitron --json fleet publish-assets` (veya `carryPreviousBuildForward` / `publishLocalAssets` — bkz. [Değişmez statik varlık havuzları](./omnitron/releases.md#immutable-static-asset-pools)) aracılığıyla önceki derleme varlıklarını ana makinenin değişmez statik varlık havuzuna aktarın ve eksik varlıklar için SPA HTML geri dönüşü (fallback) yerine `Cache-Control: no-store` ile gerçek `404` döndürün.
2. **Tarayıcıda temiz bir şekilde kurtarın:** Etkin bir paket (bundle) geçersiz kılındığında sayfayı oturum başına bir kez yeniden yüklemek için Prism'in `useUpdateMonitor` / `isChunkLoadError` yardımcılarını (veya global bir `error`/`unhandledrejection` dinleyicisini) kullanın.

### Ana makine ingress'i `recoveryPending` durumunda takılı kalıyor veya nesil çakışması yaşanıyor {#host-ingress-recovery-pending}

Kesintiye uğramış bir `omnitron infra ingress configure`, `apply`, `restore`, `rollback-takeover` veya `remove` işlemi kalıcı bir yayın günlüğü (publication journal) bırakır ya da siz `apply` çalıştırmadan önce başka bir operatör ana makine ingress neslini (generation) ilerletmiştir.

- Önce durumu inceleyin: `omnitron --json infra ingress status` (`generation`, `observedGeneration`, `ownerRevisions`, `recoveryPending`).
- Bir çökme veya başarısız yeniden yüklemeden sonra `recoveryPending` değeri `true` ise, herhangi bir dağıtımı yeniden denemeden önce `omnitron --json infra ingress recover` ile günlüğü açıkça uzlaştırın.
- Nesil çakışmasında durumu yeniden okuyun, yeni `expectedGeneration` değeriyle `infra ingress validate` komutunu tekrar çalıştırın ve yalnızca kendi `(project, stack, app)` sahip manifestinizi uygulayın. Bkz. [Ana makine sahipliğindeki genel ingress](./omnitron/infrastructure.md#host-owned-public-ingress).

### Kesinti sonrasında backend yükseltmesi veya yerel ağ geçidi yeniden yüklemesi engellendi {#backend-upgrade-recovery}

- Aday (candidate) bir backend, sertifikasını yayınladıktan sonra başarısız olduysa veya bir `unconfirmed` bekletmesi altında sonlandıysa, kurtarma planını `omnitron backend installation --recovery` ve `omnitron backend recover <checkpoint> --certified-candidate --check` (veya `omnitron backend recover --current-state --check`) ile inceleyin, ardından yalnızca eşleşen inceleme özetini (`--review <digest>`) uygulayın. Bkz. [Backend devri](./omnitron/backend-handoff.md).
- Yerel bir Docker yeniden başlatması, değişmemiş bir checkout üzerinde ağ geçidi (gateway) upstream kablolamasını bozduysa, kurtarmayı `omnitron stack revalidate <project> <stack> --checkout-restart` ile önizleyin ve eşleşen inceleme özetini (`--review <sha256>`) uygulayın. Ayrıca iki farklı tam Git SHA arasında bir `lua/*.lua` değişikliği uygularken `omnitron stack reload-gateway <project> <stack> --from <A> --to <B> --revalidate` ile önizleyin ve `--review <sha256>` ile uygulayın.

### Geliştirme başlatmasında Redis "ECONNREFUSED" hatası {#redis-econnrefused-on-dev-boot}

Altyapı konteyneri çalışmıyordur. Şunlardan birini yapın:

- `omnitron up` (altyapıyı otomatik olarak hazırlar).
- `omnitron infra up` (yalnızca altyapıyı başlatır).
- `omnitron infra status` (takma adı `ps`) ile kontrol edin.

### Veritabanı geçişi (migration) kilitli {#database-migration-locked}

Çalıştırıcı (runner) geçiş kilidini alamadı. Halihazırda devam eden dağıtımı kontrol edin ve aynı veritabanı için geçiş durumunu inceleyin. PostgreSQL'de `pg_locks` danışma kilidi (advisory lock) sahiplerini, `pg_stat_activity` ise onların oturumlarını gösterir. Oturum düzeyindeki danışma kilitleri, kilidi tutan bağlantı sonlandığında serbest bırakılır. `pg_advisory_unlock_all()` yalnızca onu çağıran oturumu etkiler.

Etkin geçişin tamamlanmasını bekleyin veya sahip dağıtımın kurtarma prosedürünü kullanın. Kilit sahibi tamamlandıktan sonra yeniden denemeden önce geçiş geçmişini ve sağlama toplamlarını (checksum) doğrulayın. [Omnitron geçişleri](./omnitron/migrations.md) · [PostgreSQL danışma kilitleri](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### "Health probe times out" {#health-probe-times-out}

Sağlık uç noktası (health endpoint) `health.timeout` süresinden (varsayılan 5 sn) daha uzun sürüyor.

Nedenler:
- Yoklama (probe) gerçek bir veritabanı sorgusu çalıştırıyor — bunun yerine önbelleğe alınmış sağlık özetini kullanmalıdır.
- Göstergelerden biri askıda kalıyor — yoklama başına ayrıntılı rapor almak ve yavaş göstergeyi bulmak için `omnitron health-check <app>` çalıştırın.

Çözüm: sağlık sonucunu önceden önbelleğe alın; gösterge başına zaman aşımı ayarlayın.

### "JWT expired" hatası, ancak az önce giriş yaptım {#jwt-expired-but-i-just-signed-in}

Doğrulayıcının saatini token yayınlayan servisinkiyle karşılaştırın ve token'ın son geçerlilik (`exp`) ile geçerlilik başlangıcı (`nbf`) taleplerini yapılandırılmış saat sapması (skew) toleransıyla kıyaslayın. Token'ı uygulamanın güvenilir araçları içinde tutun. Önce saat kaymasını düzeltin, ardından erişim token'ı ömrünü ve yenileme (refresh) akışını gözden geçirin. [Token yayınlama ve rotasyon](./auth/token-issuance.md)

### CLI komutu hiçbir şey döndürmüyor {#cli-command-returns-nothing}

Ham çıktıyı görmek için `--json` kullanın. Çoğu komut, görüntülenecek bir şey yoksa çıktıyı gizler.

```bash
omnitron --json status
```

### Pull-request, ilgisiz bir testte CI'da başarısız oluyor {#pull-request-fails-ci-on-unrelated-test}

Testler arasında paylaşılan durum (shared state) olup olmadığını kontrol edin. Yaygın sorumlular:
- Geri yüklenmemiş `vi.useFakeTimers()` — bir sonraki teste sızar.
- Tekil (singleton) mock durumu — `beforeEach` içinde `vi.clearAllMocks()` çağırın.
- Geri alınmamış (rollback yapılmamış) bir testten kalan veritabanı satırı.
- `tmp/` dışına yapılan dosya sistemi yazma işlemleri.

Başarısız testi izole olarak çalıştırın: `vitest run path/to/file.test.ts -t 'test name'`.

## Sonraki adımlar için nereye bakmalı {#where-to-look-next}

Yukarıdaki soru yardımcı olmadıysa:

| Belirti | Sayfa |
| ------- | ---- |
| Modüle özgü sorun | İlgili modülün sayfası → "Anti-patterns" bölümü |
| RPC / iletim hattı (wire) sorunu | [Netron aktarımları](./frontend/netron/transports.md) + [hatalar](./frontend/netron/errors.md) |
| Kimlik doğrulama sorunu | [Auth ve RBAC](./omnitron/auth-rbac.md) |
| Daemon başlamıyor | [Daemon](./omnitron/daemon.md) |
| Test sorunu | [Test etme](./testing/index.md) |
| Yavaşlık / yüksek CPU | [Gözlemlenebilirlik](./omnitron/observability.md) |
| Altyapı (Postgres/Redis) | [Altyapı](./omnitron/infrastructure.md) |
| Bileşen yanlış render ediliyor | [Prism bileşenleri](./frontend/prism/components.md) |
| Düzeltmeye katkıda bulunmak istiyorum | [Katkıda bulunma](./community/contributing.md) |

## Ayrıca bakınız {#see-also}

- [Karşılaştırma](./comparison.md) — "neden bu yığın" sorusunun bağlamı
- [En iyi uygulamalar](./omnitron/best-practices.md) — yukarıdaki sorunların çoğunu önleyen kalıplar
- [Mimari](./foundations/architecture.md) — katmanların nasıl bir araya geldiği
