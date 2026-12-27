---
sidebar_position: 5
id: "tr/omnitron/orchestrator"
slug: "/tr/docs/omnitron/orchestrator"
title: "Orkestratör"
description: "Uygulama bazlı başlatma hattı — bootstrap, fork, izleme ve devir."
locale: "tr"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "663ff1f555d764bb"
---

# Orkestratör {#orchestrator}

Orkestratör, daemon'un uygulama bazlı başlatma hattıdır. Daemon bir uygulamanın **ne zaman** başlatılacağına karar verir; orkestratör ise **nasıl** başlatılacağını yönetir — bootstrap dosyasını bulur, gerekirse TypeScript derlemesi yapar, bağımlılıkları çözer, doğru alt süreçleri (child process) fork eder, DI bağlantısını kurar, geliştirme ortamında dosya izleyici bağlar, çökmeleri denetler ve temiz bir şekilde kapatır.

`src/orchestrator/` dizini esas alınarak doğrulanmıştır:

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — üst düzey servis
- `app-handle.ts` — uygulama bazlı denetleyici (supervisor) durumu
- `bootstrap-loader.ts` — `bootstrap.{js,ts}` dosyasını bulur ve yükler
- `bootstrap-process.ts` — uygulama bazlı bootstrap giriş noktası (klasik)
- `module-worker-process.ts` — süreç bazlı giriş noktası (worker modu)
- `classic-launcher.ts` — klasik mod bootstrap'ini fork eder
- `ts-compiler.ts` — JIT TypeScript derlemesi
- `file-watcher.ts` — geliştirme ortamında sıcak yeniden yükleme (hot reload)
- `dependency-resolver.ts` — topolojiye göre başlatma sıralaması
- `service-router.ts` — uygulamalara RPC yönlendirmesi
- `process-janitor.ts` — sahipsiz (orphan) ve zombi süreç temizliği
- `build-service.ts` — üretim paketi (bundle) / tarball
:::

## İki başlatma modu {#two-launch-modes}

Orkestratör iki farklı uygulama başlatma yapısını destekler. Mod, uygulamanın `defineSystem(...)` yapısına ve `bootstrap.{js,ts}` dışa aktarımlarına göre belirlenir.

### Klasik mod {#classic-mode}

Tek bir alt süreç, uygulamanın `bootstrap.{js,ts}` dosyasını baştan sona çalıştırır. Bootstrap; her `Application` örneğini, her `@Module` yapısını ve varsa dahili alt süreç yönetimini oluşturmaktan sorumludur.

| Özellik | Davranış |
| ------------------------------ | ---------------------------------------------------------------- |
| Fork sayısı | Uygulama başına 1 |
| Bellek | Tüm Titan modülleri tek bir süreçte |
| Başlatma süresi | Daha yüksek — her şeyi yükler |
| Kullanım senaryosu | Eski (legacy) uygulamalar, monolit tarzı servisler |
| Çökme davranışı | Uygulama genelinde; tüm bootstrap çöker, daemon yeniden başlatır |

### Modül-worker modu (yeni uygulamalar için varsayılan) {#module-worker-mode-default-for-new-apps}

`defineSystem({processes: [...]})` içinde tanımlanan her `IProcessEntry` için bir alt süreç başlatılır. Her alt süreç **yalnızca** o sürecin modül dosyasını içe aktarır ve doğrudan `Application.create(module)` çalıştırır.

| Özellik | Davranış |
| ------------------------------ | -------------------------------------------------------------------------------- |
| Fork sayısı | N — her `IProcessEntry` için bir adet (× `instances`) |
| Bellek | Süreç başına minimum — yalnızca o modülün kullandığı kadar |
| Başlatma süresi | Süreç başına daha düşük; toplam süre benzer olabilir ancak paralelleştirilebilir |
| Kullanım senaryosu | Modern çok süreçli uygulamalar, worker havuzları, izolasyon gereksinimleri |
| Çökme davranışı | Süreç bazlı; daemon yalnızca başarısız olan süreci yeniden başlatır |

Orkestratör; bootstrap'in `processes: [...]` içeren bir `defineSystem()` sonucu (modül-worker modu) mu yoksa klasik tek uygulamalı bir modül (klasik mod) mü dışa aktardığına göre modu otomatik olarak seçer.

## Uygulama tutamacı {#app-handle}

`AppHandle`, orkestratör içinde tutulan uygulama bazlı denetleyici (supervisor) kaydıdır. Şunları taşır:

```typescript
class AppHandle {
  readonly entry:      IEcosystemAppEntry;
  readonly mode:       'classic' | 'bootstrap';
  get name():          string;        // entry.name
  // Classic mode only — raw ChildProcess
  childProcess:        ChildProcess | null;
  // Bootstrap mode — PM ProcessSupervisor + per-process workers
  supervisor:          ProcessSupervisor | null;
  // Timer for classic-mode crash restart backoff (cleared on explicit stop)
  crashRestartTimer:   ReturnType<typeof setTimeout> | null;
  // Restart accounting
  restarts:            number;
  // Persisted to the daemon state store
  status: 'stopped' | 'starting' | 'online' | 'stopping' | 'errored' | 'crashed';
}
```

Uygulama başına bir `AppHandle` bulunur. Tutamaç yeniden başlatmalarda korunur; `childProcess` / `supervisor` referansı her yeniden başlatmada yenilenir.

## Başlatma hattı {#launch-pipeline}

```mermaid
sequenceDiagram
  participant D as Daemon
  participant Orch as Orchestrator
  participant BL as BootstrapLoader
  participant TSC as TS compiler
  participant DR as DepResolver
  participant CL as Launcher
  participant Child as Child process

  D->>Orch: launch(name)
  Orch->>BL: locate bootstrap path
  alt bootstrap is TypeScript (dev)
    BL->>TSC: compile to ESM
    TSC-->>BL: compiled artefact path
  end
  BL->>BL: import(bootstrap)
  BL-->>Orch: { mode, definition }
  alt mode = bootstrap (module-worker)
    Orch->>DR: resolve startup order
    DR-->>Orch: ordered processes
    loop per process
      Orch->>CL: fork module-worker-process.js
      CL-->>Child: spawn
      Child->>Child: init({bootstrapPath, processName})
      Child->>Child: Application.create(module)
      Child->>Child: onInit → onStart
      Child-->>Orch: ready handshake
    end
  else mode = classic
    Orch->>CL: fork bootstrap-process.js
    CL-->>Child: spawn
    Child->>Child: import(bootstrap)
    Child->>Child: run app
    Child-->>Orch: ready
  end
  Orch-->>D: ProcessInfoDto
```

Hazır olma el sıkışması (ready handshake) zorunludur — en az bir alt süreç hazır olduğunu bildirene kadar daemon uygulamayı "çalışıyor" (running) kabul etmez.

## Bootstrap yükleyici — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

Uygulamanın bootstrap modülünü bulur ve yükler. Çözümleme sırası:

1. `IEcosystemAppEntry.bootstrap` üzerinden belirtilen açık yol.
2. `<cwd>/dist/bootstrap.js` (üretim derlemeleri).
3. `<cwd>/src/bootstrap.ts` (geliştirme modu — TS derleyicisi gerektirir).

Kaynak TypeScript olduğunda gömülü TS derleyicisinden geçirilir. Kaynak zaten derlenmiş JS olduğunda doğrudan `import` edilir.

## TS derleyicisi — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

Bildirim okuyucu (declaration reader), düz Node'un worker'ları başlatmadan önce güncel topolojiyi inceleyebilmesi için TypeScript bootstrap tanımlarını esbuild ile derler. Bildirim okumaları, worker derlemeleri ve izlemeli yeniden derlemeler `runtime-package-resolution.ts` modülünü paylaşır:

- TypeScript çalışma alanı (workspace) bağımlılıkları; göreli içe aktarımları, dekoratörleri ve yapıcı (constructor) parametre özellikleriyle birlikte derlenir. Yalnızca ESM (ESM-only) paket dışa aktarımları çalışır.
- Derlenmiş SDK ve kayıt defteri (registry) paketleri harici (external) olarak bırakılır; böylece kurulu modül ve DI kimlikleri korunur. Her içe aktarım, bir kütüphanenin özel bağımlılık sürümü de dahil olmak üzere kendi özgün paketinden seçilen bağımlılığı korur.
- Harici yollar **fiziksel çıktı dizinine** göredir. Kayıtlı bir proje bir dizin sembolik bağlantısı (symlink) olabilir; Node çıktıyı içe aktarırken bu sembolik bağlantıyı çözer. Sözcüksel (lexical) derinliğinin kullanılması geçersiz bir bağımlılık yolu üretir. ESM yolları ayrıca URL kodlaması aracılığıyla boşlukları, `#` ve `%` karakterlerini korur.

Bir geliştirme yığınını yalnızca fiziksel checkout üzerinden değil, varsa sembolik bağlantısı dahil olmak üzere kayıtlı yolu üzerinden doğrulayın. İlk başlatmayı, izlemeli yeniden derlemeyi tetikleyen bir paylaşımlı kütüphane düzenlemesini ve izlemeyi devre dışı bıraktıktan sonraki temiz bir manuel yeniden başlatmayı doğrulayın. Bu, yerleşik sahip (resident owner) tarafından kullanılan derleme politikasının aynısını sınar.

> Bu modül `@deprecated` durumundadır — yerini tüm giriş noktalarını önceden paketleyen `BuildService` almıştır. Bootstrap-loader geri dönüşü (fallback) ve klasik başlatıcı uyumluluğu için korunmaktadır.

| Davranış | Ne zaman |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Temiz derleme | Soğuk başlatma; önbellek ıskalaması (kaynak mtime değerine göre) |
| Önbelleğe alınmış çıktının kullanımı | Son derlemeden bu yana kaynak `mtime` değeri değişmediyse |
| Derleme hataları | Fırlatılır — çağırana iletilir |
| Kaynak haritaları | Üretilmez (`sourcemap: false`) |
| Çıktı konumu | Kaynağın yanında `<name>.omnitron-compiled.mjs` olarak (gitignore kapsamında), daemon yolunda import sonrası silinir — genel önbellek dizini yok |

## Bağımlılık çözücü — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

Her sürecin `topology` bildirimlerinin (`expose` / `access`) ima ettiği topoloji grafiğini okur. **Sağlayıcıların** (providers) **tüketicilerden** (consumers) önce başlamasını sağlayacak bir başlatma sırası hesaplar:

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

`topology: { access: ['SomeService'] }` bildiren bir süreç, `SomeService` üzerinde `topology: { expose: true }` bildiren sürecin hazır olmasını bekler. Döngüler tespit edilir ve açılışta yapılandırma hatası olarak raporlanır.

## Servis yönlendirici — `service-router.ts` {#service-router--service-routerts}

Orkestratör ile tekil uygulama süreçleri arasında RPC çağrılarını yönlendirir. Daemon'un `exec({name, service, method, args})` çağrısı geldiğinde yönlendirici:

1. Uygulama adına göre `AppHandle` kaydını arar.
2. Uygulama içinde istenen servisi barındıran süreci bulur (keşfedilen servis haritası aracılığıyla).
3. Çağrıyı o sürecin Netron aktarımı (transport) üzerinden iletir.
4. Sonucu döndürür.

Havuz modunda (`instances > 1`), yönlendirici çağrıyı PM havuzunun `execute()` yöntemi üzerinden dağıtır; bu yöntem iki seçenekli güç (power-of-two-choices — P2C) politikası kullanarak örnekler arasında yük dengelemesi yapar.

## Dosya izleyici — `file-watcher.ts` {#file-watcher--file-watcherts}

Geliştirme modunda (veya bir uygulamanın `watch` özelliği etkinleştirildiğinde), orkestratör Node'un yerleşik `fs.watch({ recursive: true })` (chokidar değil) API'si üzerine kurulu uygulama bazlı bir `FileWatcher` çalıştırır. Dosya değişikliğinde:

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

Sezgisel kurallar:

- **Bootstrap modundaki uygulamalar `fs.watch` adımını tamamen atlar.** Bunların içe aktarma grafiği, pakete tam olarak hangi dosyaların katkıda bulunduğunu bilen `BuildService` (esbuild `context.watch`) tarafından hassas biçimde izlenir — bunun üzerine aynı ağaçta `fs.watch` çalıştırmak yinelenen ve kademeli yeniden başlatma tetiklemelerine yol açıyordu (geliştirme modundaki yeniden başlatma fırtınalarının başlıca nedeni).
- **Klasik / bootstrap olmayan uygulamalar**, bir değişiklik olduğunda bekleme (debounce) uygulayıp ardından `restartApp` çağıran `fs.watch` izleyicisini kullanır.
- Eksik bir izleme dizini warn yerine **error** seviyesinde günlüğe kaydedilir (aksi halde sıcak yeniden yükleme sessizce bozulur).

Varsayılan bekleme süresi (debounce) **300 ms** olup `watch` yapılandırması üzerinden uygulama bazında geçersiz kılınabilir; düzenleyici kayıtları genellikle birden fazla olay ürettiğinden izleyici aynı pencere içindeki olay patlamasını tek bir yeniden başlatmada birleştirir.

## Klasik başlatıcı — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

`bootstrap-process.js` dosyasını (ince bir sarmalayıcı) fork eder ve hazır olma el sıkışmasını bekler. Şunları yönetir:

- Günlük toplama için stdio yönlendirmesi (piping).
- Sinyal iletimi (`SIGTERM` → alt süreç).
- Çıkış kodu gözlemi yoluyla çökme tespiti.
- Uygulama bazlı çökme-yeniden başlatma geri çekilme (backoff) zamanlayıcısı.

## Modül-worker giriş noktası — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

PM worker-runtime'ın her modül tabanlı topoloji girdisi (`IProcessEntry` başına bir adet) için örneklediği genel `@Process`-uyumlu sınıftır. Orkestratör bu dosyayı doğrudan fork etmek yerine bir PM `ProcessSupervisor` üzerinden bağlar. Her worker:

1. `init(bootstrapPath, processName)` aracılığıyla kendi `bootstrapPath` + `processName` değerlerini alır.
2. Eşleşen `IProcessEntry` kaydını bulmak için bootstrap tanımını yükler.
3. Sürecin `module` dosyasını içe aktarır.
4. Modülün meta verilerindeki `@Service` dekoratörlü sağlayıcıyı keşfeder.
5. Girdinin modülüyle bir Titan `Application` örneği oluşturur.
6. Yaşam döngüsünü (`onInit` → `onStart`) çalıştırır.
7. Servisin yöntemlerini Netron RPC üzerinden dışa açar ve hazır olduğunu bildirir.

Temel bir değişmez: alt süreç tüm bootstrap'i değil, `IProcessEntry.module` içinde bildirilen **tek modül dosyasını** içe aktarır — dolayısıyla 10 sürece sahip bir uygulama kodun 10 ayrık alt kümesini yükler.

## Titan kimliği ve kurulu uygulama yolları {#titan-identity-and-installed-application-paths}

Uygulama ve onun bootstrap bağdaştırıcısı (adapter) aynı fiziksel Titan kurulumunu çözümlemelidir. Aynı sürümün iki farklı kopyası farklı `Container` sınıfları dışa aktarır. Bağımlılık enjeksiyonu bir kimlik uyuşmazlığı bildirirse, başlangıç tanılamasında her iki yolu da kontrol edin ve uygulamanın dondurulmuş (frozen) kurulumunu geri yükleyin.

Hem bağlı (coupled) hem de yerleşik (resident) daemon'lar bağdaştırıcıyı uygulamanın güncel bağımlılıklarından çözümler. Uygulama nesli başına bir kez temiz bir okuyucu çalıştırılır; böylece tekil süreçler ve havuz worker'ları seçilen bağdaştırıcıyı paylaşır. Hasarlı bir bağdaştırıcı veya farklı bir Titan kurulumu başlatmayı engeller. Yalnızca Titan kurulu olduğunda, uygulama aynı Titan'ı çözümleyen bir sahip (owner) bağdaştırıcısını kullanabilir.

Bağlı (coupled) mod ayrıca hiçbir çerçeve paketi kurulmamış veya bildirilmemiş düz bir bootstrap'i de kabul eder. Bu durumda daemon kendi bağdaştırıcısını sağlar.

Bu davranış, `omnitron status --json` ve paylaşımlı daemon durum API'si tarafından `execution.ownerCapabilities` içinde raporlanan `applicationRuntimeResolution: 1` sahip yeteneği olarak duyurulur. Daha eski sahipler, uygulama yeniden başlatmaları boyunca Node paket çözümlemelerini önbellekte tutabilir. Aynı mutlak bootstrap yolu altındaki `node_modules` dizininin değiştirilmesi, bu durumda önceki bağdaştırıcıyı yeni uygulamaya karşı başlatabilir. Yalnızca arka ucu (backend) güncellemek sahibin çözümleyicisini güncellemez. Önceki tutarlı uygulama SDK'sını geri yükleyin veya uygulama duraklatma ve geri alma (rollback) adımlarını içeren doğrulanmış bir sahip geçişi hazırlayın.

Bir geliştirme SDK güncellemesi için yalnızca etkilenen kaynak izleyicilerini ve uygulamaları duraklatın, normal dondurulmuş bağımlılık kurulumunu gerçekleştirin ve ardından giriş noktalarını yeniden derlemek için bu uygulamaları Omnitron üzerinden yeniden başlatın. Diğer projelerin izleyici seçimlerini koruyun. Orijinal seçimi geri yüklemeden önce hazır olma durumunu doğrulayın. Doğrulama, tek bir yerleşik sahip altında yükseltme ve geri alma adımlarını mutlaka uygulamalıdır; yeni bir kabuktan (shell) yapılan başarılı bir içe aktarma, sahibin önbelleğe alınmış çözümleme geçmişini kapsamaz.

Kurulu bir uygulama için her kod revizyonunu ve bağımlılıklarını ayrı bir fiziksel dizinde tutun. Projenin kayıt ve durum yollarını koruyun. Yeni başlatmayı mevcut sahip üzerinden doğrulayın, olağan uygulama başlatmasını tekrarlayın ve önceki kuruluma geri dönüşü test edin. Zamanlanmış bir iş kendi yorumlayıcısını başlattığında iş komutlarını ayrıca kontrol edin. Olağan bir yerel geliştirme yığını kendi çalışma ağacını çalıştırır.

## Süreç temizleyici — `process-janitor.ts` {#process-janitor--process-janitorts}

Aşağıdakileri toplayan arka plan taraması:

- **Sahipsiz süreçler (Orphans)** — `AppHandle` kaydı artık mevcut olmayan alt süreçler (ör. daemon spawn sırasında sonlandırıldığında).
- **Zombi süreçler (Zombies)** — çıkış yapmış ancak çıkış durumu henüz toplanmamış alt süreçler.

Periyodik olarak çalışır; geçerli alt süreçleri sonlandıracak kadar agresif değildir. Temizleyicinin varlığı, daemon yeniden başlatmalarının geride sahipsiz alt süreç PID sızıntısı bırakmamasını sağlar.

## Derleme servisi — `build-service.ts` {#build-service--build-servicets}

Her süreç giriş noktasını (esbuild aracılığıyla) uygulamanın `.omnitron-build/` dizinine önceden paketler; böylece daemon her başlatmada kaynak kodu yeniden derlemek yerine tek bir derlenmiş `bootstrap.js` dosyasını içe aktarır. Bu, çalışma zamanı paketleme yoludur; ayrıca bootstrap modunda sıcak yeniden yükleme (hot reload) için kullanılan esbuild içe aktarma grafiği izleyicisini de yönetir.

> `omnitron deploy build <app>` için dağıtım **tarball** paketi
> ayrı bir yoldur: uygulamanın `pnpm build` komutunu çalıştıran,
> çalışma alanı bağımlılıklarını çözen ve
> `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`
> dosyasına yazan `ArtifactBuilder` (`src/project/artifact-builder.ts`)
> üzerinden ilerler. CLI; yapay nesne (artifact) yolunu, sürümünü,
> boyutunu ve sağlama toplamını raporlar.

## Yeniden yükleme semantiği {#reload-semantics}

`omnitron reload <app>` **zarif (graceful)** bir yeniden başlatma tetikler:

- **module-worker modunda**: worker'lar tek tek döndürülür; havuz boyutu süreç boyunca korunur; istek kaybı yaşanmaz.
- **classic modda**: yan yana yeni bir bootstrap çatallanır (fork); eski olana bağlantıları boşaltma sinyali (`SIGTERM`) gönderilir ve yenisi hazır olduğunu bildirdiğinde devralır.

Yeniden yükleme (reload), yeniden başlatmadan (restart) farklıdır: yeniden başlatma önce her şeyi durdurur ve bir kesinti penceresine yol açar; yeniden yükleme ise kapasiteyi süreç boyunca çevrimiçi tutar.

## İzleme kontrolü (operatör API'si) {#watch-control-operator-api}

`OmnitronDaemon` servisi şunları dışa açar:

| Yöntem                                    | Etki                                                  |
| ----------------------------------------- | ----------------------------------------------------- |
| `enableWatch({apps?})`                    | Listelenen uygulamaları izlemeye başla (belirtilmezse tümü) |
| `disableWatch()`                          | Tüm dosya izleyicilerini durdur                       |
| `getWatchStatus()`                        | `{ enabled, apps: [{name, directory}] }`              |

CLI bunları `omnitron up` komutundaki `--no-watch` bayrağı üzerinden dolaylı olarak sunar — çalışma zamanında yeniden başlatma olmadan geçiş yapabilirsiniz.

## Uygulama başına gözlemlenebilirlik {#per-app-observability}

Başlatılan her uygulama şunları raporlar:

- **stdio günlükleri** → daemon'ın günlük toplayıcı (log-collector) servisi tarafından alınır.
- **Süreç metrikleri** daemon tarafından örneklenir. Worker örnekleri kimliği doğrulanmış çoğaltma giden kutusu (replication outbox) üzerinden denetleyiciye (controller) ulaşır.
- **Sağlık yoklamaları (Health probes)** → daemon'ın sağlık zamanlayıcısı tarafından çekilir.
- **Hazır / kapanma (Ready / shutdown)** → fork kanalı üzerindeki IPC el sıkışması.

Orkestratör bu sinyallerin otomatik olması için her çatallamayı (fork) izlemeyle donatır — uygulamaların `titan-health` / `titan-metrics` modüllerini yüklemenin ötesinde açıkça bir bağlantı kurmasına gerek yoktur.

## Hata kurtarma {#failure-recovery}

| Belirti                            | Orkestratör yanıtı                                             |
| ---------------------------------- | -------------------------------------------------------------- |
| Alt süreç sıfır dışında çıkış yapar | Yeniden başlatma politikasını uygula; bekleme süresi (backoff); `restarts++` değerini kalıcı kıl |
| Alt süreç hazır el sıkışmasında zaman aşımına uğrar | Başlatma hatası olarak değerlendir; bekleme süresi; `maxRestarts` sayısına kadar yeniden dene |
| Konteyner kimlik uyuşmazlığı       | Hatayı yüzeye çıkar; uygulamayı `crashed` olarak işaretle; otomatik yeniden deneme yapma |
| TS derleme hatası                  | Hatayı yüzeye çıkar; geliştirme modundaysa izleyici bir sonraki kayıtta yeniden dener |
| Bootstrap modülü bulunamadı        | `crashed` olarak işaretle; yükleyiciden gelen hatayı yüzeye çıkar |
| Temizleyici sahipsiz süreç bulur   | Sahipsiz sürece `SIGKILL` gönder; günlüğe kaydet               |

## Kaçınılması gereken kalıplar {#anti-patterns}

- **classic modda çok sayıda `@Module` içeren tek bir devasa bootstrap.**
  Her şeyi tek bir süreçte yükler. Her sorumluluk alanı için bir süreç
  içeren module-worker modunu tercih edin.
- **Çökmüş bir uygulamayı kaldırmak için daemon durum veritabanına müdahale etmek.**
  Etkilenen uygulamaya yönelik `omnitron stop project/stack/app` komutunu kullanın.
- **Üretimde dosya izleyicisi.** CPU israfına yol açar ve bir yapılandırma
  gönderiminde üretim ortamını yanlışlıkla sıcak yeniden yükleme riski taşır.
  Üretim ekosistemleri `watch.enabled: false` ayarlamalıdır.
- **Döngüsel topoloji bildirimleri.** Bağımlılık çözücü döngüleri tespit eder
  ve başlatmayı reddeder. Döngüyü kırmak için yeniden düzenleyin (genellikle:
  her iki tarafın da içe aktardığı paylaşılan bir arayüz modülü ekleyin).
- **Tek bir uygulamada classic ve worker modunu karıştırmak.** Birini seçin.
  Orkestratör her iki modu yan yana çalıştırabilir, ancak yalnızca uygulamalar
  arasında — tek bir uygulama içinde mod geneldir.

## Durdurma onayları {#stop-acknowledgements}

Bir uygulama yalnızca denetleyicisi (supervisor), classic süreç grubu
ve topoloji havuzları sonlanmayı onayladıktan sonra `stopped` olarak işaretlenir.
Başarısız olan havuzlar kurtarma için tanıtıcılarını (handles) korur. Classic
başlatıcı Titan'ın süreç sonlandırma yardımcısını kullanır; gönderilen bir
sinyal veya süresi dolan bir bekleme başarılı bir durdurma sayılmaz.

Altyapı sökümü (teardown) başarısız olan konteynerleri raporlar ve kaldırma
işlemi başarılı olana kadar yığın (stack) sahipliğini ve port rezervasyonlarını
korur. Xec Docker bağdaştırıcısı bir adı değişmez (immutable) bir konteyner
kimliğine çözümler ve kaldırma işleminden sonra yokluğunu doğrular. Değiştirilmiş
bir ad, kullanılamayan bir daemon veya reddedilen bir istek açık bir hatadır.

Xec Docker bağdaştırıcısı istenen durdurma zarafet süresini (grace period) korur
ve aktarım onayı için süre tanır. Son süre dolarsa sonuç belirsizdir. Yeniden
denemeden veya üst birime iletmeden önce konteyneri özgün kimliğiyle inceleyin.

RPC servisinin geri çekilmesi onayın bir parçasıdır. Başarısız geri çekme işlemi,
süreç sonlandırma hâlâ çalışırken yeniden deneme için yönlendiricisini (router)
korur. Yok edilen havuzlar geç gelen arka plan başlatmalarını (spawns) reddeder;
yok etme işlemi nihaidir.

Sahip (owner), proje/yığın başına FULL dayanıklılığa sahip bir SQLite çiti
(fence) saklar. Bu çit durdurma işlemini tam tanıtıcı nesillerine ve bir işlem
kimliğine bağlar. Otomatik devam ettirme (resume), kasıtlı bir durdurmayı
temizleyemez. Denetleyici/düğüm makbuzları, dağıtım ön koşulları ve kalan tahsis
sınırları için [onaylanmış yığın durdurmaları](./projects.md#confirmed-stack-stops)
bölümüne bakın.

## Ayrıca bakınız {#see-also}

- [Daemon](./daemon.md) — orkestratörü neyin çağırdığı
- [Mimari](./architecture.md) — orkestratörün nereye oturduğu
- [titan-pm](../titan/modules/pm.mdx) — orkestratörün üzerine inşa edildiği
  süreç yöneticisi
- [Servisler referansı](./services-reference.md) — `OmnitronDaemon.exec`
  servis yönlendiricisi üzerinden yönlendirilir
- [CLI](./cli.md) — `start`, `stop`, `reload`, `restart`, `scale`
