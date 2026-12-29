---
sidebar_position: 5
id: "tr/omnitron/orchestrator"
slug: "/tr/docs/omnitron/orchestrator"
title: "Orkestratör"
description: "Uygulama başına başlatma hattı — bootstrap, fork, izleme ve devir."
locale: "tr"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "e9d493c3a569ace8"
---

# Orkestratör {#orchestrator}

Orkestratör, daemon'ın uygulama başına başlatma hattıdır. Bir uygulamanın
**ne zaman** başlatılacağına daemon karar verir; **nasıl** başlatılacağını ise
orkestratör yönetir — bootstrap dosyasını bulur, gerekirse TypeScript'i derler,
bağımlılıkları çözer, doğru alt süreçleri (child process) fork eder, DI
bağlantılarını kurar, geliştirme modunda dosya izleyiciyi bağlar, çökmeleri
denetler ve temiz bir şekilde kapatır.

`src/orchestrator/` dizinine göre doğrulanmıştır:

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — üst düzey servis
- `app-handle.ts` — uygulama başına denetleyici (supervisor) durumu
- `bootstrap-loader.ts` — bootstrap.{js,ts} dosyasını bulur ve yükler
- `bootstrap-process.ts` — uygulama başına bootstrap giriş noktası (klasik)
- `module-worker-process.ts` — süreç başına giriş noktası (worker modu)
- `classic-launcher.ts` — klasik mod bootstrap'ını fork eder
- `ts-compiler.ts` — JIT TypeScript derleyicisi
- `file-watcher.ts` — geliştirme modunda hot reload
- `dependency-resolver.ts` — topolojiye göre başlatma sıralaması
- `service-router.ts` — uygulamalara RPC yönlendirmesi
- `process-janitor.ts` — yetim (orphan) ve zombi süreç temizliği
- `build-service.ts` — production paketi / tarball oluşturma
:::

## İki başlatma modu {#two-launch-modes}

Orkestratör iki farklı uygulama başlatma biçimini destekler. Mod, doğrudan
`IEcosystemAppEntry` bildirimine göre seçilir: `bootstrap` ayarlayan girdiler
**bootstrap (module-worker) modunda**, `script` ayarlayan girdiler ise
**klasik modda** çalışır.

### Klasik mod {#classic-mode}

Tek bir alt süreç, girdinin `script` dosyasını doğrudan ayrılmış bir süreç
grubunda (detached process group) çalıştırır. Bu giriş noktası; her
`Application` örneğini, her `@Module` yapısını ve varsa dahili alt süreç
yönetimini oluşturmaktan sorumludur.

| Özellik | Davranış |
| ------------------------------ | -------------------------------------------------- |
| Fork sayısı | Uygulama başına 1 |
| Bellek | Tüm Titan modülleri tek bir süreçte |
| Başlatma süresi | Daha yüksek — her şeyi yükler |
| Kullanım senaryosu | Eski (legacy) uygulamalar, monolit tarzı servisler |
| Çökme davranışı | Uygulama genelinde; tüm süreç sonlanır, daemon yeniden başlatır |

### Module-worker modu (yeni uygulamalar için varsayılan) {#module-worker-mode-default-for-new-apps}

`defineSystem({processes: [...]})` içinde bildirilen her `IProcessEntry` için bir
alt süreç başlatılır. Her alt süreç **yalnızca** kendi sürecinin modül
dosyasını içe aktarır ve doğrudan `Application.create(module)` çalıştırır.

| Özellik | Davranış |
| ------------------------------ | --------------------------------------------------------------- |
| Fork sayısı | N — her `IProcessEntry` için bir tane (× `instances`) |
| Bellek | Süreç başına minimum — yalnızca o modülün kullandığı kadar |
| Başlatma süresi | Süreç başına daha düşük; toplam süre benzer olabilir ancak paralelleştirilebilir |
| Kullanım senaryosu | Modern çok süreçli uygulamalar, worker havuzları, izolasyon gereksinimleri |
| Çökme davranışı | Süreç bazında; daemon yalnızca başarısız olan süreci yeniden başlatır |

Module-worker modu (`processes: [...]` ile `defineSystem`) için
`IEcosystemAppEntry` üzerinde `bootstrap`, klasik tek süreçli mod için ise
`script` alanını ayarlayın.

## Uygulama tutamacı (App handle) {#app-handle}

`AppHandle`, orkestratör içinde tutulan uygulama başına denetleyici kaydıdır.
Şunları taşır:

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

Uygulama başına bir `AppHandle` bulunur. Bu tutamaç yeniden başlatmalar
boyunca korunur; `childProcess` / `supervisor` referansı her yeniden
başlatmada değiştirilir.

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
    Orch->>CL: fork entry.script (detached group)
    CL-->>Child: spawn
    Child->>Child: run script
    Child-->>Orch: ready
  end
  Orch-->>D: ProcessInfoDto
```

Hazır olma el sıkışması (ready handshake) zorunludur — en az bir alt süreç
hazır olduğunu bildirene kadar daemon uygulamayı "çalışıyor" olarak kabul etmez.

## Bootstrap yükleyicisi — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

`IEcosystemAppEntry.bootstrap` üzerinde bildirilen açık `bootstrapPath` değerini
yükler. Production ortamında `bootstrapPath` bir `/src/<rel>.ts` dosyasını
işaret ettiğinde ve karşılık gelen `/dist/<rel>.js` derleme çıktısı mevcut
olduğunda, `bootstrap-loader.ts` otomatik olarak bu derlenmiş dosyaya eşler
(`toCompiledPath()`); bildirilmemiş `<cwd>/dist/bootstrap.js` veya
`<cwd>/src/bootstrap.ts` dosyalarını kendiliğinden keşfetmeye çalışmaz.

Çözümlenen dosya TypeScript olduğunda gömülü TS derleyicisinden geçirilir.
Zaten derlenmiş JS olduğunda ise doğrudan `import` edilir.

## TS derleyicisi — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

Bildirim okuyucusu (declaration reader), düz Node'un worker'ları başlatmadan önce
güncel topolojiyi inceleyebilmesi için TypeScript bootstrap tanımlarını esbuild
ile derler. Bildirim okumaları, worker derlemeleri ve izlenen yeniden derlemeler
`runtime-package-resolution.ts` modülünü paylaşır:

- TypeScript çalışma alanı (workspace) bağımlılıkları; göreceli içe
  aktarmaları, dekoratörleri ve yapıcı parametre özellikleriyle birlikte
  derlenir. Yalnızca ESM (ESM-only) paket dışa aktarımları sorunsuz çalışır.
- Derlenmiş SDK ve registry paketleri harici (external) olarak bırakılır; böylece
  kurulu modül ve DI kimlikleri korunur. Her içe aktarma, bir kütüphanenin özel
  bağımlılık sürümü de dahil olmak üzere, kendi özgün paketinden seçilen
  bağımlılığı korur.
- Harici yollar **fiziksel çıktı dizinine** göredir. Kayıtlı bir proje bir
  dizin sembolik bağlantısı (symlink) olabilir; Node çıktıyı içe aktarırken bu
  sembolik bağlantıyı çözümler. Sözcüksel (lexical) derinliğinin kullanılması
  geçersiz bir bağımlılık yolu üretir. ESM yolları ayrıca URL kodlaması
  aracılığıyla boşlukları, `#` ve `%` karakterlerini de korur.

Bir geliştirme yığınını yalnızca fiziksel checkout üzerinden değil, varsa
sembolik bağlantısı da dahil olmak üzere kayıtlı yolu üzerinden doğrulayın. İlk
başlatmayı, izlenen bir yeniden derlemeyi tetikleyen paylaşılan kütüphane
düzenlemesini ve izlemeyi devre dışı bıraktıktan sonraki temiz bir manuel
yeniden başlatmayı test edin. Bu, yerleşik sahip (resident owner) tarafından
kullanılan derleme politikasının aynısını kontrol eder.

> Bu modül `@deprecated` olarak işaretlenmiştir — her giriş noktasını önceden
> paketleyen `BuildService` onun yerini almıştır. `bootstrap-loader` geri dönüş
> (fallback) yolu ve classic-launcher uyumluluğu için korunmaktadır.

| Davranış | Ne zaman |
| ---------------------------------- | --------------------------------------------- |
| Yeni derleme | Soğuk başlatma (cold start); önbellek ıskalaması (kaynak `mtime` değerine göre) |
| Önbellekteki çıktının yeniden kullanımı | Son derlemeden bu yana kaynak `mtime` değişmediyse |
| Derleme hataları | Fırlatılır — çağırana iletilir |
| Source map'ler | Üretilmez (`sourcemap: false`) |
| Çıktı konumu | Kaynağın yanında `<name>.omnitron-compiled.mjs` olarak (gitignore'da), daemon yolunda içe aktarıldıktan sonra silinir (`unlink`) — genel önbellek dizini kullanılmaz |

## Bağımlılık çözücüsü — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

Her sürecin `topology` bildirimlerinin (`expose` / `access`) ima ettiği
topoloji grafiğini okur. **Sağlayıcıların** (providers) **tüketicilerden**
(consumers) önce başlayacağı bir başlatma sırası hesaplar:

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

`topology: { access: ['SomeService'] }` bildiren bir süreç, `SomeService`
üzerinde `topology: { expose: true }` bildiren sürecin hazır olmasını bekler.
Döngüler (cycles) başlangıçta tespit edilir ve yapılandırma hatası olarak
raporlanır.

## Servis yönlendiricisi — `service-router.ts` {#service-router--service-routerts}

Orkestratör ile tekil uygulama süreçleri arasındaki RPC çağrılarını yönlendirir.
Daemon'ın `exec({name, service, method, args})` çağrısı geldiğinde
yönlendirici:

1. Uygulama adına göre `AppHandle` kaydını bulur.
2. Keşfedilen servis haritası üzerinden uygulama içinde istenen servisi
   barındıran süreci bulur.
3. Çağrıyı o sürecin Netron aktarımı (transport) üzerinden iletir.
4. Sonucu döndürür.

Havuz modu (`instances > 1`) için yönlendirici, yükü örnekler arasında
power-of-two-choices (P2C) politikasıyla dengeleyen PM havuzunun `execute()`
metodu üzerinden dağıtım yapar.

## Dosya izleyici — `file-watcher.ts` {#file-watcher--file-watcherts}

Geliştirme modunda (veya bir uygulamanın `watch` seçeneği etkinleştirildiğinde),
orkestratör Node'un yerleşik `fs.watch({ recursive: true })` API'si üzerine
kurulu (chokidar değil) uygulama başına bir `FileWatcher` çalıştırır. Dosya
değiştiğinde:

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

Sezgisel kurallar (heuristics):

- **Bootstrap modundaki uygulamalar `fs.watch` adımını tamamen atlar.** İçe
  aktarma grafikleri, pakete hangi dosyaların katkıda bulunduğunu tam olarak
  bilen `BuildService` (esbuild `context.watch`) tarafından hassas bir şekilde
  izlenir — bunun üzerine aynı ağaçta `fs.watch` çalıştırmak yinelenen,
  kademeli yeniden başlatma tetiklemelerine yol açıyordu (geliştirme modundaki
  yeniden başlatma fırtınalarının başlıca nedeni).
- **Klasik / bootstrap olmayan uygulamalar**, bir değişiklik olduğunda debounce
  uygulayıp ardından `restartApp` çağıran `fs.watch` izleyicisini kullanır.
- Eksik bir izleme dizini `warn` yerine **error** seviyesinde günlüğe kaydedilir
  (aksi halde hot reload sessizce bozulmuş olur).

Varsayılan debounce süresi **300 ms**'dir ve uygulama başına `watch`
yapılandırması üzerinden geçersiz kılınabilir; editör kaydetme işlemleri
genellikle birden fazla olay ürettiğinden izleyici, bir olay patlamasını pencere
başına tek bir yeniden başlatmaya indirger.

## Klasik başlatıcı — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

`entry.script` dosyasını doğrudan ayrılmış bir süreç grubunda fork eder
(`.ts` dosyalarını `tsx` geri dönüşüyle birlikte esbuild aracılığıyla derler)
ve hazır olmasını bekler. Şunları yönetir:

- Günlük toplama için stdio yönlendirmesi (piping).
- Sinyal iletimi (`SIGTERM` → alt süreç).
- Çıkış kodu gözlemi yoluyla çökme tespiti.
- Uygulama başına çökme-yeniden başlatma gecikme (backoff) zamanlayıcısı.

## Module-worker giriş noktası — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

PM worker-runtime'ının her modül tabanlı topoloji girdisi (`IProcessEntry`
başına bir tane) için örneklediği genel `@Process` uyumlu sınıftır.
Orkestratör bunları doğrudan bu dosyayı fork etmek yerine bir PM
`ProcessSupervisor` üzerinden bağlar. Her worker:

1. `init(bootstrapPath, processName)` aracılığıyla `bootstrapPath` +
   `processName` bilgilerini alır.
2. Eşleşen `IProcessEntry` kaydını bulmak için bootstrap tanımını yükler.
3. Sürecin `module` dosyasını içe aktarır.
4. Modülün üst verilerinde (metadata) `@Service` dekoratörlü sağlayıcıyı
   keşfeder.
5. Girdinin modülüyle bir Titan `Application` oluşturur.
6. Yaşam döngüsünü çalıştırır (`onInit` → `onStart`).
7. Servisin metotlarını Netron RPC üzerinden dışa açar ve hazır olduğunu
   bildirir.

Temel değişmez (invariant): alt süreç tüm bootstrap'ı değil, yalnızca
`IProcessEntry.module` içinde bildirilen **tek modül dosyasını** içe aktarır —
böylece 10 sürece sahip bir uygulama birbirinden ayrık 10 kod alt kümesi
yükler.

## Titan kimliği ve kurulu uygulama yolları {#titan-identity-and-installed-application-paths}

Uygulama ve önyükleme adaptörü aynı fiziksel Titan kurulumunu çözümlemelidir. Aynı sürümün iki kopyası farklı `Container` sınıfları dışa aktarır. Bağımlılık enjeksiyonu bir kimlik uyuşmazlığı bildirirse, başlangıç tanılama çıktısındaki her iki yolu da kontrol edin ve uygulamanın dondurulmuş kurulumunu geri yükleyin.

Hem bağlı (coupled) hem de yerleşik (resident) daemon'lar adaptörü uygulamanın mevcut bağımlılıklarından çözümler. Uygulama nesli başına bir kez temiz bir okuyucu çalıştırılır; böylece tekil süreçler ve havuz çalışanları seçilen adaptörü paylaşır. Hasarlı bir adaptör veya farklı bir Titan kurulumu başlatmayı engeller. Yalnızca Titan kurulu olduğunda, uygulama aynı Titan'ı çözümleyen bir sahip adaptörü kullanabilir.

Bağlı mod ayrıca hiçbir framework paketi kurulmamış veya bildirilmemiş sade bir önyüklemeyi (bootstrap) de kabul eder. Bu durumda daemon kendi adaptörünü sağlar.

Bu davranış, `omnitron status --json` ve paylaşılan daemon durum API'si tarafından `execution.ownerCapabilities` içinde raporlanan `applicationRuntimeResolution: 1` sahip yeteneği olarak duyurulur. Daha eski sahipler, uygulama yeniden başlatmaları boyunca Node paket çözümlemelerini koruyabilir. Bu durumda aynı mutlak önyükleme yolu altında `node_modules` dizininin değiştirilmesi, yeni uygulamaya karşı önceki adaptörün başlatılmasına yol açabilir. Yalnızca arka ucu güncellemek sahibin çözümleyicisini güncellemez. Önceki tutarlı uygulama SDK'sını geri yükleyin veya uygulama duraklatma ve geri alma adımlarını içeren nitelikli bir sahip geçişi hazırlayın.

Bir geliştirme SDK güncellemesi için yalnızca etkilenen kaynak izleyicilerini ve uygulamaları duraklatın, normal dondurulmuş bağımlılık kurulumunu gerçekleştirin, ardından giriş noktalarını yeniden derlemek için bu uygulamaları Omnitron üzerinden yeniden başlatın. Diğer projelerin izleyici seçimlerini koruyun. Özgün seçimi geri yüklemeden önce hazırlık durumunu doğrulayın. Nitelik doğrulaması, tek bir yerleşik sahip altında yükseltme ve geri almayı test etmelidir; temiz bir kabuktan yapılan başarılı bir içe aktarma, sahibin önbelleğe alınmış çözümleme geçmişini kapsamaz.

Kurulu bir uygulama için her kod revizyonunu ve bağımlılıklarını ayrı bir fiziksel dizinde tutun. Projenin kayıt ve durum yollarını koruyun. Mevcut sahip üzerinden yeni başlatmayı doğrulayın, olağan uygulama başlatmasını tekrarlayın ve önceki kuruluma dönüşü test edin. Zamanlanmış bir iş kendi yorumlayıcısını başlattığında iş komutlarını ayrı ayrı kontrol edin. Olağan bir yerel geliştirme yığını kendi çalışma ağacını çalıştırır.

## Süreç temizleyici — `process-janitor.ts` {#process-janitor--process-janitorts}

Şunları toplayan arka plan taraması:

- **Yetimler (Orphans)** — `AppHandle` nesnesi artık var olmayan alt
  süreçler (örneğin daemon, süreç oluşturma sırasında sonlandırıldığında).
- **Zombiler (Zombies)** — sonlanmış ancak çıkış durumu henüz
  toplanmamış alt süreçler.

Periyodik olarak çalışır; meşru alt süreçleri öldürecek kadar
agresif değildir. Temizleyicinin varlığı, daemon yeniden
başlatmasının yetim kalmış alt süreç PID sızıntısı bırakmamasını sağlar.

## Derleme servisi — `build-service.ts` {#build-service--build-servicets}

Her süreç giriş noktasını (esbuild aracılığıyla) uygulamanın
`.omnitron-build/` dizinine önceden paketler; böylece daemon, her
başlatmada kaynağı yeniden derlemek yerine derlenmiş tek bir
`bootstrap.js` dosyasını içe aktarır. Bu, çalışma zamanı paketleme
yoludur; ayrıca önyükleme modunda sıcak yeniden yükleme (hot reload)
için kullanılan esbuild içe aktarma grafiği izleyicisini de yönlendirir.

> `omnitron deploy build <app>` için dağıtım **tarball** paketi
> ayrı bir yoldur: uygulamanın `pnpm build` komutunu çalıştıran,
> çalışma alanı bağımlılıklarını çözümleyen ve
> `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz` dosyasını
> yazan `ArtifactBuilder` (`src/project/artifact-builder.ts`) üzerinden
> geçer. CLI; artefakt yolunu, sürümü, boyutu ve sağlama toplamını
> raporlar.

## Yeniden yükleme semantiği {#reload-semantics}

`omnitron reload <app>` desteklenen durumlarda kademeli (rolling) yeniden yüklemeyi tetikler:

- **Module-worker modunda**: `ProcessSupervisor.restartChild()` bildirilen
  her alt süreci sırayla yeniden başlatır. Çok örnekli havuzlar (`instances > 1`),
  yenilerini hazır hale getirirken mevcut çalışanları boşaltır; tek örnekli
  alt süreçler ise kısa bir kesintiyle durur ve yeniden başlar.
- **Klasik modda** (veya süpervizörü olmayan herhangi bir uygulamada): doğrudan
  `restartApp(name)` çağrısına geri döner (önce durdur, sonra başlat — yan yana fork yapılmaz).

(`omnitron reload` komutunda `<app>` belirtilmezse `restartAll()` çağrılır.)

## İzleme kontrolü (operatör API'si) {#watch-control-operator-api}

`OmnitronDaemon` servisi şunları dışa sunar:

| Yöntem                                    | Etki                                                  |
| ----------------------------------------- | ----------------------------------------------------- |
| `enableWatch({apps?})`                    | Listelenen uygulamaları izlemeye başlar (belirtilmezse tümünü) → `{ watching: WatchedApplication[] }` |
| `disableWatch()`                          | Tüm dosya izleyicilerini durdurur                     |
| `getWatchStatus()`                        | Her girdinin `{ name, directory, generation, definitionRevision }` taşıdığı `{ enabled, watching, reason?, apps: WatchedApplication[] }` döndürür |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | Uygulama bazında kaynak izlemeyi makbuzlarla (receipts) inceler, duraklatır veya sürdürür |

CLI bunları `omnitron up` üzerindeki `--no-watch` bayrağı
aracılığıyla dolaylı olarak sunar — çalışma zamanında yeniden
başlatmaya gerek kalmadan açıp kapatabilirsiniz.

## Uygulama bazında gözlemlenebilirlik {#per-app-observability}

Başlatılan her uygulama şunları raporlar:

- **stdio günlükleri** → daemon'ın log-collector servisi tarafından toplanır.
- **Süreç metrikleri** daemon tarafından örneklenir. Çalışan örnekleri, kimliği doğrulanmış çoğaltma giden kutusu (replication outbox) aracılığıyla denetleyiciye ulaşır.
- **Sağlık yoklamaları (Health probes)** → daemon'ın sağlık zamanlayıcısı tarafından çekilir.
- **Hazır / kapanma (Ready / shutdown)** → fork kanalı üzerinden IPC el sıkışması.

Orkestratör bu sinyallerin otomatik olması için her fork'u
enstrümante eder — uygulamaların `titan-health` / `titan-metrics`
modüllerini yüklemek dışında açıkça bir şey bağlamasına gerek yoktur.

## Hata kurtarma {#failure-recovery}

| Belirti                            | Orkestratör yanıtı                                             |
| ---------------------------------- | -------------------------------------------------------------- |
| Alt süreç sıfır olmayan çıkış koduyla sonlanır | Yeniden başlatma politikasını uygular; geri çekilme (backoff) uygular; `restarts++` değerini kalıcı kılar |
| Alt süreç hazır el sıkışmasında zaman aşımına uğrar | Başlatma hatası olarak değerlendirir; geri çekilme uygular; `maxRestarts` sayısına kadar yeniden dener |
| Container kimlik uyuşmazlığı        | Hatayı yüzeye çıkarır; uygulamayı `crashed` olarak işaretler; otomatik yeniden deneme yapmaz |
| TS derleme hatası                  | Hatayı yüzeye çıkarır; geliştirme modundaysa izleyici bir sonraki kayıtta yeniden dener |
| Bootstrap modülü bulunamadı        | `crashed` olarak işaretler; yükleyiciden gelen hatayı yüzeye çıkarır |
| Temizleyici yetim süreç bulur      | Yetim sürece `SIGKILL` gönderir; günlüğe kaydeder              |

## Anti-kalıplar {#anti-patterns}

- **Klasik modda çok sayıda `@Module` içeren tek bir devasa önyükleme.**
  Her şeyi tek bir süreçte yükler. Her sorumluluk alanı için bir
  süreç kullanan module-worker modunu tercih edin.
- **Çökmüş bir uygulamayı kaldırmak için daemon durum veritabanına müdahale etmek.**
  Etkilenen uygulamayı yönetmek için `omnitron stop project/stack/app`
  komutunu kullanın.
- **Üretim ortamında dosya izleyicisi kullanmak.** CPU'yu boşa harcar
  ve bir yapılandırma gönderiminde üretim ortamını yanlışlıkla sıcak
  yeniden yükleme riski taşır. Üretim ekosistemleri yığın veya uygulama
  girdisinde `watch: false` ayarlamalıdır (veya daemon'ı
  `omnitron up --no-watch` / `OMNITRON_NO_WATCH=1` ile başlatmalıdır).
- **Döngüsel topoloji bildirimleri.** Bağımlılık çözümleyici
  döngüleri algılar ve başlatmayı reddeder. Döngüyü kırmak için kodu
  yeniden düzenleyin (genellikle her iki tarafın da içe aktardığı
  ortak bir arayüz modülü ekleyin).
- **Tek bir uygulamada klasik ve worker modunu karıştırmak.** Birini
  seçin. Orkestratör her iki modu yan yana çalıştırabilir, ancak yalnızca
  farklı uygulamalar arasında — tek bir uygulama içinde mod geneldir.

## Durdurma onayları {#stop-acknowledgements}

Bir uygulama yalnızca süpervizörü, klasik süreç grubu ve topoloji
havuzları sonlanmayı onayladıktan sonra `stopped` olarak işaretlenir.
Başarısız olan havuzlar kurtarma için tutamaçlarını (handle) korur.
Klasik başlatıcı Titan'ın süreç sonlandırma yardımcısını kullanır;
gönderilen bir sinyal veya süresi dolan bir bekleme başarılı bir
durdurma sayılmaz.

Altyapı sökümü (teardown) başarısız olan konteynerleri raporlar ve
kaldırma işlemi başarılı olana kadar yığın sahipliği ile port
rezervasyonlarını korur. Xec Docker adaptörü bir adı değişmez bir
konteyner kimliğine çözümler ve kaldırma sonrasında yokluğunu doğrular.
Değiştirilmiş bir ad, erişilemeyen bir daemon veya reddedilen bir istek
açık bir hata olarak değerlendirilir.

Xec Docker adaptörü istenen durdurma mühletini (grace period) korur
ve aktarım onayı için süre tanır. Son süre dolarsa sonuç belirsizdir.
Yeniden denemeden veya durumu üst kademeye iletmeden önce konteyneri
özgün kimliğiyle inceleyin.

RPC servisinin geri çekilmesi onayın bir parçasıdır. Başarısız olan
geri çekme, süreç sonlandırması çalışmaya devam ederken yeniden deneme
için yönlendiricisini korur. Yok edilen havuzlar geç gelen arka plan
süreç oluşturmalarını reddeder; yok etme işlemi nihaidir.

Sahip, proje/yığın başına FULL dayanıklılık düzeyinde bir SQLite çiti
(fence) saklar. Bu çit, durdurmayı kesin tutamaç nesillerine ve bir
işlem kimliğine bağlar. Otomatik sürdürme kasıtlı bir durdurmayı
temizleyemez. Denetleyici/düğüm makbuzları, dağıtım ön koşulları ve
kalan tahsis sınırları için [onaylanmış yığın durdurmaları](./projects.md#confirmed-stack-stops)
bölümüne bakın.

## Ayrıca bakınız {#see-also}

- [Daemon](./daemon.md) — orkestratörü çağıran bileşen
- [Mimari](./architecture.md) — orkestratörün konumlandığı yer
- [titan-pm](../titan/modules/pm.mdx) — orkestratörün üzerine inşa edildiği
  süreç yöneticisi
- [Servisler referansı](./services-reference.md) — `OmnitronDaemon.exec`
  servis yönlendiricisi üzerinden yönlendirilir
- [CLI](./cli.md) — `start`, `stop`, `reload`, `restart`, `scale`
