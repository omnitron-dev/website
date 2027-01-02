---
sidebar_position: 5
id: "tr/omnitron/orchestrator"
slug: "/tr/docs/omnitron/orchestrator"
title: "Orkestratör"
description: "Uygulama bazlı başlatma hattı — bootstrap, fork, izleme ve devir."
locale: "tr"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "9d558d7902eb47d5"
---

# Orkestratör {#orchestrator}

Orkestratör, daemon'ın uygulama bazlı başlatma hattıdır. Daemon bir
uygulamanın **ne zaman** başlatılacağına karar verir; orkestratör ise
**nasıl** başlatılacağını yönetir — bootstrap'ı bulur, gerekirse
TypeScript'i derler, bağımlılıkları çözer, doğru alt süreçleri fork
eder, DI bağlantısını kurar, geliştirme ortamında dosya izleyici ekler,
çökmeleri denetler ve temiz bir şekilde sonlandırır.

`src/orchestrator/` dizinine göre doğrulanmıştır:

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — üst düzey servis
- `app-handle.ts` — uygulama bazlı gözetmen (supervisor) durumu
- `bootstrap-loader.ts` — bootstrap.{js,ts} dosyasını bulur ve yükler
- `bootstrap-process.ts` — uygulama bazlı bootstrap giriş noktası (klasik)
- `module-worker-process.ts` — süreç bazlı giriş noktası (worker modu)
- `classic-launcher.ts` — klasik mod bootstrap'ını fork eder
- `ts-compiler.ts` — JIT TypeScript derlemesi
- `file-watcher.ts` — geliştirme ortamında hot reload
- `dependency-resolver.ts` — topolojiye göre başlatma sıralaması
- `service-router.ts` — uygulamalara RPC yönlendirmesi
- `process-janitor.ts` — sahipsiz (orphan) ve zombi süreç temizliği
- `build-service.ts` — production paketi / tarball
:::

## İki başlatma modu {#two-launch-modes}

Orkestratör iki farklı uygulama başlatma biçimini destekler. Mod,
doğrudan `IEcosystemAppEntry` bildiriminden seçilir: `bootstrap`
ayarlayan girdiler **bootstrap (module-worker) modunda**, `script`
ayarlayan girdiler ise **klasik modda** çalışır.

### Klasik mod {#classic-mode}

Tek bir alt süreç, girdinin `script` dosyasını doğrudan ayrılmış
(detached) bir süreç grubunda çalıştırır. Bu giriş noktası; her
`Application` nesnesini, her `@Module` yapısını ve tüm dahili alt
süreç yönetimini oluşturmaktan sorumludur.

| Özellik                        | Davranış                                                 |
| ------------------------------ | -------------------------------------------------------- |
| Fork sayısı                    | Uygulama başına 1                                        |
| Bellek                         | Tüm Titan modülleri tek süreçte                          |
| Başlatma süresi                | Daha yüksek — her şeyi yükler                            |
| Kullanım alanı                 | Eski (legacy) uygulamalar, monolit tarzı servisler       |
| Çökme semantiği                | Uygulama geneli; tüm süreç sonlanır, daemon yeniden başlatır |

### Module-worker modu (yeni uygulamalar için varsayılan) {#module-worker-mode-default-for-new-apps}

`defineSystem({processes: [...]})` içinde bildirilen her `IProcessEntry`
için bir alt süreç oluşturulur. Her alt süreç **yalnızca** kendi
sürecinin modül dosyasını içe aktarır ve doğrudan
`Application.create(module)` çağrısını çalıştırır.

| Özellik                        | Davranış                                                                         |
| ------------------------------ | -------------------------------------------------------------------------------- |
| Fork sayısı                    | N — her `IProcessEntry` için bir tane (× `instances`)                            |
| Bellek                         | Süreç başına minimum — yalnızca o modülün kullandığı kadar                       |
| Başlatma süresi                | Süreç başına daha düşük; toplam süre benzer olabilir ancak paralelleştirilebilir |
| Kullanım alanı                 | Modern çok süreçli uygulamalar, worker havuzları, izolasyon gereksinimleri       |
| Çökme semantiği                | Süreç bazlı; daemon yalnızca başarısız olan süreci yeniden başlatır              |

Module-worker modu (`processes: [...]` ile `defineSystem`) için
`IEcosystemAppEntry` üzerinde `bootstrap` alanını, klasik tek süreçli
mod için ise `script` alanını ayarlayın.

## Uygulama tutamacı {#app-handle}

`AppHandle`, orkestratör içinde tutulan uygulama bazlı gözetmen
kaydıdır. Şu bilgileri taşır:

```typescript
class AppHandle {
  get entry():         IEcosystemAppEntry; // updated via redefine()
  readonly mode:       'classic' | 'bootstrap';
  get name():          string;             // entry.name
  // Classic mode only — raw ChildProcess
  childProcess:        ChildProcess | null;
  // Bootstrap mode — PM ProcessSupervisor + per-process workers
  supervisor:          ProcessSupervisor | null;
  // Restart accounting (classic crash-restart cooldown timers live on OrchestratorService.coolDownTimers)
  restarts:            number;
  // Persisted to the daemon state store
  status: 'stopped' | 'starting' | 'online' | 'stopping' | 'errored' | 'crashed';
}
```

Her uygulama için bir `AppHandle` bulunur. Bu tutamaç yeniden
başlatmalar boyunca korunur; her yeniden başlatmada `childProcess` /
`supervisor` referansı yenisiyle değiştirilir.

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

Hazır olma el sıkışması (ready handshake) zorunludur — en az bir alt
süreç hazır olduğunu bildirene kadar daemon bir uygulamayı "çalışıyor"
olarak kabul etmez.

## Bootstrap yükleyici — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

`IEcosystemAppEntry.bootstrap` üzerinde bildirilen açık `bootstrapPath`
yolunu yükler. Production ortamında `bootstrapPath`, `/src/<rel>.ts`
yolunu gösterdiğinde ve eşleşen `/dist/<rel>.js` derleme çıktısı
mevcut olduğunda, `bootstrap-loader.ts` otomatik olarak bu derlenmiş
dosyaya eşler (`toCompiledPath()`); bildirilmemiş
`<cwd>/dist/bootstrap.js` veya `<cwd>/src/bootstrap.ts` dosyalarını
otomatik keşfetmez.

Çözümlenen dosya TypeScript olduğunda yerleşik TS derleyicisine
yönlendirilir. Zaten derlenmiş JS olduğunda ise doğrudan `import`
edilir.

## TS derleyicisi — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

Bildirim okuyucu, düz Node'un worker'ları başlatmadan önce güncel
topolojiyi inceleyebilmesi için TypeScript bootstrap tanımlarını esbuild
ile derler. Bildirim okumaları, worker derlemeleri ve izlenen yeniden
derlemeler `runtime-package-resolution.ts` dosyasını paylaşır:

- TypeScript çalışma alanı (workspace) bağımlılıkları; göreli içe
  aktarmaları, dekoratörleri ve kurucu parametre özellikleri ile
  birlikte derlenir. Yalnızca ESM paket dışa aktarımları sorunsuz
  çalışır.
- Derlenmiş SDK ve registry paketleri harici (external) olarak kalır;
  kurulu modül ve DI kimliklerini korur. Her içe aktarma, bir
  kütüphanenin özel bağımlılık sürümü de dahil olmak üzere kendi
  orijinal paketinden seçilen bağımlılığı muhafaza eder.
- Harici yollar **fiziksel çıktı dizinine** göredir. Kayıtlı bir proje
  bir dizin sembolik bağlantısı (symlink) olabilir; Node çıktıyı içe
  aktarırken bu sembolik bağlantıyı çözer. Sözcüksel (lexical)
  derinliğinin kullanılması geçersiz bir bağımlılık yolu üretir. ESM
  yolları ayrıca URL kodlaması aracılığıyla boşlukları, `#` ve `%`
  karakterlerini korur.

Bir geliştirme yığınını yalnızca fiziksel checkout üzerinden değil,
varsa sembolik bağlantısı da dahil olmak üzere kayıtlı yolu üzerinden
doğrulayın. İlk başlatmayı, izlenen bir yeniden derlemeyi tetikleyen
paylaşılan kütüphane düzenlemesini ve izlemeyi devre dışı bıraktıktan
sonraki temiz bir manuel yeniden başlatmayı kontrol edin. Bu işlem,
yerleşik sahibin (resident owner) kullandığı aynı derleme politikasını
sınar.

| Davranış                           | Ne zaman                                                                                              |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Temiz derleme                      | Her `compileBootstrap` çağrısında (başlatmalar arasında mtime önbelleği veya yeniden kullanım yoktur) |
| Derleme hataları                   | Fırlatılır — çağırana iletilir                                                                        |
| Source map'ler                     | `onInputs` sağlandığında harici (`sourcemap: 'external'`); aksi halde `false`                         |
| Çıktı konumu                       | Kaynağın yanında özel `0o600` izinli bir gizli dosya `.${name}.<uuid>.omnitron-compiled.mjs` (gitignore kapsamındadır), bırakıldığında / süreç çıkışında silinir — genel bir önbellek dizini kullanılmaz |

## Bağımlılık çözücü — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

Her sürecin `topology` bildirimlerinin (`expose` / `access`) ima
ettiği topoloji grafiğini okur. **Sağlayıcıların** **tüketicilerden**
önce başlamasını sağlayacak bir başlatma sırası hesaplar:

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

`topology: { access: ['SomeService'] }` bildiren bir süreç,
`SomeService` üzerinde `topology: { expose: true }` bildiren sürecin
hazır olmasını bekler. Döngüler tespit edilir ve başlatma sırasında
yapılandırma hatası olarak raporlanır.

## Servis yönlendirici — `service-router.ts` {#service-router--service-routerts}

Orkestratör ile tekil uygulama süreçleri arasındaki RPC çağrılarını
yönlendirir. Daemon'ın `exec({name, service, method, args})` isteği
geldiğinde yönlendirici:

1. Uygulama adına göre `AppHandle` kaydını bulur.
2. İstenen servisi barındıran uygulama içindeki süreci (keşfedilen
   servis haritası üzerinden) bulur.
3. Çağrıyı o sürecin Netron aktarımı üzerinden vekaleten (proxy)
   iletir.
4. Sonucu döndürür.

Havuz modu (`instances > 1`) için yönlendirici, yükü örnekler arasında
iki seçenekten iyisini seçme (power-of-two-choices / P2C) politikasıyla
dengeleyen PM havuzunun `execute()` yöntemi üzerinden dağıtım yapar.

## Dosya izleyici — `file-watcher.ts` {#file-watcher--file-watcherts}

Geliştirme modunda (veya bir uygulamanın `watch` seçeneği
etkinleştirildiğinde), orkestratör Node'un yerleşik
`fs.watch({ recursive: true })` API'si üzerine kurulu (chokidar değil)
uygulama bazlı bir `FileWatcher` çalıştırır. Dosya değişikliğinde:

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

Buluşsal yöntemler:

- **Bootstrap modundaki uygulamalar `fs.watch` kullanımını tamamen atlar.**
  İçe aktarma grafikleri, pakete hangi dosyaların katkıda bulunduğunu
  tam olarak bilen `BuildService` (esbuild `context.watch`) tarafından
  hassas biçimde izlenir — bunun üzerine aynı ağaçta `fs.watch`
  çalıştırmak yinelenen, kademeli yeniden başlatma tetiklemelerine
  (geliştirme modundaki yeniden başlatma fırtınalarının başlıca nedeni)
  yol açıyordu.
- **Klasik / bootstrap olmayan uygulamalar**, bir değişiklikte debounce
  uygulayıp ardından `restartApp` çağrısı yapan `fs.watch` izleyicisini
  kullanır.
- Eksik bir izleme dizini warn yerine **error** seviyesinde günlüğe
  kaydedilir (aksi takdirde hot reload sessizce bozulur).
- **Durdurmadan önce derleme ve izleme olayları:** Yürütme sahibi,
  hizmet veren nesli durdurmadan önce tüm süreç paketlerini hazırlar
  (veya klasik TypeScript'i derler / klasik JavaScript üzerinde bir Node
  sözdizimi denetimi çalıştırır). Başarısız bir derleme, hizmet veren
  PID'yi ve izleme kaydını korur; yapılandırılmış bir
  `SourceWatchReading` kaydı (`omnitron watch status` ve Console
  tarafından sunulan `build.state`, `attempt`, `accepted` ve temizlenmiş
  `issue`) tutar ve alt süreç çıkışında sahiplenilen geçici derlenmiş
  giriş noktalarını kaldırır.

Varsayılan debounce süresi **300 ms**'dir ve `watch` yapılandırması
üzerinden uygulama bazında geçersiz kılınabilir; düzenleyici kayıtları
genellikle birden fazla olay ürettiğinden izleyici, aynı penceredeki
olay patlamasını tek bir yeniden başlatmada birleştirir.

## Klasik başlatıcı — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

`entry.script` dosyasını doğrudan ayrılmış bir süreç grubunda fork eder
(`.ts` dosyalarını `tsx` yedeklemesiyle esbuild üzerinden derler) ve
hazır olmasını bekler. Şunları yönetir:

- Günlük toplama için stdio yönlendirmesi.
- Sinyal iletimi (`SIGTERM` → alt süreç).
- Çıkış kodu gözlemi yoluyla çökme tespiti ve alt süreç çıkışında
  sahiplenilen geçici derlenmiş giriş noktalarının temizlenmesi (dosya
  izleyici tarafından yok sayılır; klasik çökme-yeniden başlatma
  bekleme zamanlayıcıları `OrchestratorService.coolDownTimers` tarafından
  yönetilir).

## Module-worker giriş noktası — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

PM worker-runtime'ın her modül tabanlı topoloji girdisi
(`IProcessEntry` başına bir tane) için örneklediği genel `@Process`
uyumlu sınıftır. Orkestratör bunları doğrudan bu dosyayı fork etmek
yerine bir PM `ProcessSupervisor` üzerinden bağlar. Her worker:

1. `init(bootstrapPath, processName)` üzerinden kendi `bootstrapPath` +
   `processName` bilgisini alır.
2. Eşleşen `IProcessEntry` girdisini bulmak için bootstrap tanımını
   yükler.
3. Sürecin `module` dosyasını içe aktarır.
4. Modülün meta verilerinde `@Service` dekoratörlü sağlayıcıyı keşfeder.
5. Girdinin modülüyle bir Titan `Application` oluşturur.
6. Yaşam döngüsünü çalıştırır (`onInit` → `onStart`;
   `activation: 'after-ready'` bildirildiğinde, `hooks.prepare(app, signal)`
   bir `PreparedOperation` döndürür ve sahip, `claim` çağrısından önce
   ve `activate` öncesinde tüm worker'ları ve probe'ları doğrular;
   sağlayıcı imha edilmeden önce hazırlanan işi boşaltır).
7. Servisin yöntemlerini Netron RPC üzerinden dışa açar ve hazır
   olduğunu bildirir.

Temel bir değişmez kural: Alt süreç tüm bootstrap'ı değil,
`IProcessEntry.module` içinde bildirilen **tek modül dosyasını** içe
aktarır — bu sayede 10 sürece sahip bir uygulama 10 ayrık kod alt
kümesini yükler.

## Titan kimliği ve kurulu uygulama yolları {#titan-identity-and-installed-application-paths}

Uygulama ve bootstrap bağdaştırıcısı aynı fiziksel Titan kurulumunu çözümlemelidir. Aynı sürümün iki kopyası farklı `Container` sınıfları dışa aktarır. Bağımlılık enjeksiyonu bir kimlik uyuşmazlığı bildirirse, başlangıç tanılamasında her iki yolu da kontrol edin ve uygulamanın dondurulmuş (frozen) kurulumunu geri yükleyin.

Hem eşleşik (coupled) hem de yerleşik (resident) daemon'lar, bağdaştırıcıyı uygulamanın mevcut bağımlılıklarından çözümler. Uygulama nesli başına yeni bir okuyucu bir kez çalışır; böylece tekli süreçler ve havuz işçileri seçilen bağdaştırıcıyı paylaşır. Hasarlı bir bağdaştırıcı veya farklı bir Titan kurulumu başlatmayı engeller. Yalnızca Titan kurulu olduğunda, uygulama aynı Titan'ı çözümleyen bir sahip (owner) bağdaştırıcısı kullanabilir.

Eşleşik mod ayrıca hiçbir çerçeve paketi kurulu veya bildirilmiş olmayan yalın bir bootstrap'ı da kabul eder. Bu durumda daemon kendi bağdaştırıcısını sağlar.

Bu davranış, `omnitron status --json` ve paylaşılan daemon durum API'si tarafından `execution.ownerCapabilities` içinde bildirilen `applicationRuntimeResolution: 1` sahip yeteneği olarak duyurulur. Eski sahipler, uygulama yeniden başlatmaları boyunca Node paket çözümlemelerini koruyabilir. Aynı mutlak bootstrap yolu altında `node_modules` dizinini değiştirmek, o durumda önceki bağdaştırıcıyı yeni uygulamaya karşı başlatabilir. Yalnızca arka ucu güncellemek sahibin çözümleyicisini güncellemez. Önceki tutarlı uygulama SDK'sını geri yükleyin veya bir uygulama duraklatma ve geri alma (rollback) ile nitelikli bir sahip geçişi hazırlayın.

Bir geliştirme SDK güncellemesi için yalnızca etkilenen kaynak izleyicilerini ve uygulamaları duraklatın, normal dondurulmuş bağımlılık kurulumunu gerçekleştirin, ardından giriş noktalarını yeniden derlemek için bu uygulamaları Omnitron üzerinden yeniden başlatın. Diğer projelerin izleyici seçimlerini koruyun. Orijinal seçimi geri yüklemeden önce hazır olma durumunu doğrulayın. Niteliklendirme (qualification), tek bir yerleşik sahip altında yükseltme ve geri alma işlemlerini sınamalıdır; yeni bir kabuktan yapılan başarılı bir içe aktarma, önbelleğe alınmış çözümleme geçmişini kapsamaz.

Kurulu bir uygulama için her kod revizyonunu ve bağımlılıklarını ayrı bir fiziksel dizinde tutun. Projenin kayıt ve durum yollarını koruyun. Yeni başlatmayı mevcut sahip üzerinden doğrulayın, olağan uygulama başlatmasını tekrarlayın ve önceki kuruluma dönüşü test edin. Zamanlanmış bir iş kendi yorumlayıcısını başlattığında iş komutlarını ayrı olarak kontrol edin. Olağan bir yerel geliştirme yığını kendi çalışma ağacını çalıştırır.

## Süreç temizleyicisi — `process-janitor.ts` {#process-janitor--process-janitorts}

Aşağıdakileri toplayıp temizleyen arka plan taraması:

- **Sahipsizler (Orphans)** — `AppHandle` nesnesi artık mevcut olmayan alt süreçler (örneğin daemon oluşturma ortasında sonlandırıldığında).
- **Zombiler (Zombies)** — çıkış yapmış ancak çıkış durumu henüz toplanmamış alt süreçler.

Periyodik olarak çalışır; hiçbir zaman meşru alt süreçleri sonlandıracak kadar agresif değildir. Temizleyicinin varlığı, daemon yeniden başlatmasının sahipsiz alt PID sızıntısı bırakmamasını sağlar.

## Derleme servisi — `build-service.ts` {#build-service--build-servicets}

Her süreç giriş noktasını (esbuild aracılığıyla) uygulamanın `.omnitron-build/` dizinine önceden paketler; böylece daemon her başlatmada kaynağı yeniden derlemek yerine tek bir derlenmiş `bootstrap.js` dosyasını içe aktarır. Bu, çalışma zamanı paketleme yoludur; ayrıca bootstrap modu sıcak yeniden yükleme (hot reload) için kullanılan esbuild içe aktarma grafiği izleyicisini de yürütür.

> `omnitron deploy build <app>` için dağıtım **tarball** paketi ayrı bir yoldur: uygulamanın `pnpm build` komutunu çalıştıran, çalışma alanı bağımlılıklarını çözümleyen ve `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz` dosyasını yazan `ArtifactBuilder` (`src/project/artifact-builder.ts`) üzerinden geçer. CLI; yapıt (artifact) yolunu, sürümünü, boyutunu ve sağlama toplamını (checksum) bildirir.

## Yeniden yükleme semantiği {#reload-semantics}

`omnitron reload <app>`, desteklenen yerlerde kademeli (rolling) yeniden yüklemeyi tetikler:

- **Modül-işçi modunda**: `ProcessSupervisor.restartChild()`, bildirilen her alt süreci sırayla yeniden başlatır; sonraki alt süreçlere devam etmek yerine **ilk alt süreç hatasında, kimlik değişikliğinde veya 30 saniyelik sağlık zaman aşımında durur**. Çok örnekli havuzlar (`instances > 1`), yenilerini hazır hale getirirken mevcut işçileri boşaltır (drain); tek örnekli alt süreçler kısa bir kesintiyle durur ve yeniden başlar.
- **Klasik modda** (veya denetleyicisi olmayan herhangi bir uygulamada): doğrudan `restartApp(name)` yöntemine geri döner (önce durdur, sonra başlat — yan yana çatal yok).

(`omnitron reload` komutunda `<app>` belirtilmezse `restartAll()` çağrılır.)

## İzleme kontrolü (operatör API'si) {#watch-control-operator-api}

`OmnitronDaemon` servisi şunları sunar:

| Yöntem                                                            | Etki                                                                                                                                             |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `enableWatch({apps?})`                                            | Listelenen uygulamaları izlemeye başlar (belirtilmezse tümünü) → `{ watching: WatchedApplication[] }`                                           |
| `disableWatch()`                                                  | Tüm dosya izleyicilerini durdurur                                                                                                                |
| `getWatchStatus()`                                                | Her girdinin `{ name, directory, generation, definitionRevision }` taşıdığı `{ enabled, watching, reason?, apps: WatchedApplication[] }`         |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | Alındılar (receipts) ile uygulama bazlı kaynak izlemeyi inceler, duraklatır veya sürdürür                                                        |

CLI bunları `omnitron up` üzerindeki `--no-watch` bayrağı aracılığıyla dolaylı olarak sunar — çalışma zamanında yeniden başlatma olmadan açıp kapatabilirsiniz.

## Uygulama bazlı gözlemlenebilirlik {#per-app-observability}

Başlatılan her uygulama şunları bildirir:

- **stdio günlükleri** → daemon'ın günlük toplama (log-collector) servisi tarafından alınır.
- **Süreç metrikleri** daemon tarafından örneklenir. İşçi örnekleri, kimliği doğrulanmış çoğaltma giden kutusu (replication outbox) üzerinden denetleyiciye ulaşır.
- **Sağlık yoklamaları (Health probes)** → daemon'ın sağlık zamanlayıcısı tarafından çekilir.
- **Hazır / kapanma (Ready / shutdown)** → çatal (fork) kanalı üzerinden IPC el sıkışması.

Orkestratör her çatalı enstrümante eder, böylece bu sinyaller otomatiktir — uygulamaların `titan-health` / `titan-metrics` modüllerini yüklemek dışında açıkça bir bağlantı kurması gerekmez.

## Hata kurtarma {#failure-recovery}

| Belirti                                            | Orkestratör yanıtı                                                                                     |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Alt süreç sıfır dışı kodla çıkar                   | Yeniden başlatma politikasını uygula; geri çekilme (backoff); `restarts++` değerini kalıcı kıl        |
| Alt süreç hazır el sıkışmasında zaman aşımına uğrar | Başlatma hatası olarak değerlendir; geri çekilme; `maxRestarts` sayısına kadar yeniden dene           |
| Container kimlik uyuşmazlığı                       | Hatayı yüzeye çıkar; uygulamayı `crashed` olarak işaretle; otomatik yeniden deneme yok                 |
| TS derleme hatası                                  | Hatayı yüzeye çıkar; geliştirme modundaysa izleyici bir sonraki kayıtta yeniden dener                  |
| Bootstrap modülü bulunamadı                        | `crashed` olarak işaretle; yükleyiciden gelen hatayı yüzeye çıkar                                      |
| Temizleyici (Janitor) sahipsiz süreç bulur         | Sahipsiz sürece `SIGKILL` gönder; günlükle                                                             |

## Kaçınılması gereken örüntüler {#anti-patterns}

- **Klasik modda birçok `@Module` içeren tek bir devasa bootstrap.**
  Her şeyi tek bir süreçte yükler. İlgi alanı başına bir süreç içeren modül-işçi modunu tercih edin.
- **Çökmüş bir uygulamayı kaldırmak için daemon durum veritabanına müdahale etmek.**
  Etkilenen uygulamayı ele almak için `omnitron stop project/stack/app` kullanın.
- **Üretimde dosya izleyicisi kullanmak.** CPU boşa harcar ve bir yapılandırma gönderiminde üretimi yanlışlıkla sıcak yeniden yükleme riski taşır. Üretim ekosistemleri, yığın veya uygulama girdisinde `watch: false` ayarlamalıdır (veya daemon'ı `omnitron up --no-watch` / `OMNITRON_NO_WATCH=1` ile başlatmalıdır).
- **Döngüsel topoloji bildirimleri.** Bağımlılık çözümleyici döngüleri tespit eder ve başlatmayı reddeder. Döngüyü kırmak için yeniden düzenleyin (genellikle: her iki tarafın da içe aktardığı paylaşılan bir arayüz modülü ekleyin).
- **Tek bir uygulamada klasik ve işçi modunu karıştırmak.** Birini seçin. Orkestratör her iki modu yan yana çalıştırabilir, ancak yalnızca uygulamalar arasında — tek bir uygulama içinde mod geneldir.

## Durdurma onayları {#stop-acknowledgements}

Bir uygulama yalnızca denetleyicisi, klasik süreç grubu ve topoloji havuzları sonlanmayı onayladıktan sonra `stopped` olarak işaretlenir. Başarısız olan havuzlar kurtarma için tanıtıcılarını (handles) korur. Klasik başlatıcı, Titan'ın süreç sonlandırma yardımcısını kullanır; gönderilen bir sinyal veya süresi dolmuş bir bekleme başarılı bir durdurma sayılmaz.

Altyapı kaldırma (teardown) işlemi başarısız konteynerleri bildirir ve kaldırma başarılı olana kadar yığın sahipliğini ve port rezervasyonlarını korur. Xec Docker bağdaştırıcısı bir adı değişmez bir konteyner kimliğine (ID) çözümler ve kaldırma sonrasında yokluğunu doğrular. Değiştirilmiş bir ad, kullanılamayan bir daemon veya reddedilen bir istek açık bir hatadır.

Xec Docker bağdaştırıcısı istenen durdurma mühletini (grace period) korur ve aktarım onayı için süre tanır. Son teslim süresi dolarsa sonuç belirsizdir. Yeniden denemeden veya üst seviyeye iletmeden önce konteyneri orijinal kimliğiyle inceleyin.

RPC servisinin geri çekilmesi onayın bir parçasıdır. Başarısız geri çekme işlemi, süreç sonlandırma devam ederken yeniden deneme için yönlendiricisini (router) korur. Yok edilmiş havuzlar geç gelen arka plan oluşturmalarını reddeder; yok etme işlemi kesindir (terminal).

Sahip, proje/yığın başına FULL dayanıklılığa (durability) sahip bir SQLite çiti (fence) saklar. Bu çit, durdurmayı kesin tanıtıcı nesillerine ve bir işlem kimliğine bağlar. Otomatik sürdürme (resume), kasıtlı bir durdurmayı temizleyemez. Denetleyici/düğüm alındılarını, yayılım (rollout) ön koşullarını ve kalan tahsis sınırlarını görmek için [onaylanmış yığın durdurmaları](./projects.md#confirmed-stack-stops) bölümüne bakın.

## Ayrıca bakınız {#see-also}

- [Daemon](./daemon.md) — orkestratörü neyin çağırdığı
- [Mimari](./architecture.md) — orkestratörün nereye oturduğu
- [titan-pm](../titan/modules/pm.mdx) — orkestratörün üzerine inşa edildiği süreç yöneticisi
- [Servisler referansı](./services-reference.md) — `OmnitronDaemon.exec` servis yönlendiricisi üzerinden yönlenir
- [CLI](./cli.md) — `start`, `stop`, `reload`, `restart`, `scale`
