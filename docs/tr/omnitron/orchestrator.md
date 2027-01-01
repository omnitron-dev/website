---
sidebar_position: 5
id: "tr/omnitron/orchestrator"
slug: "/tr/docs/omnitron/orchestrator"
title: "Orkestratör"
description: "Uygulama başına başlatma hattı — bootstrap, fork, dosya izleme ve devir."
locale: "tr"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "08c870760fea48af"
---

# Orkestratör {#orchestrator}

Orkestratör, daemon'ın uygulama başına başlatma hattıdır. Daemon bir uygulamanın
**ne zaman** başlatılacağına karar verir; orkestratör ise **nasıl**
başlatılacağını yönetir — bootstrap dosyasını bulur, gerekirse TypeScript'i
derler, bağımlılıkları çözümler, uygun alt süreçleri fork eder, DI
bağlantısını kurar, geliştirme modunda dosya izleyici bağlar, çökmeleri
gözetler ve temiz bir şekilde kapatır.

`src/orchestrator/` üzerinde doğrulanmıştır:

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — üst düzey servis
- `app-handle.ts` — uygulama başına denetleyici (supervisor) durumu
- `bootstrap-loader.ts` — bootstrap.{js,ts} dosyasını bulur ve yükler
- `bootstrap-process.ts` — uygulama başına bootstrap giriş noktası (klasik)
- `module-worker-process.ts` — süreç başına giriş noktası (worker modu)
- `classic-launcher.ts` — klasik mod bootstrap sürecini fork eder
- `ts-compiler.ts` — JIT TypeScript derlemesi
- `file-watcher.ts` — geliştirme modunda hot reload
- `dependency-resolver.ts` — topolojiye göre başlatma sıralaması
- `service-router.ts` — uygulamalara RPC yönlendirmesi
- `process-janitor.ts` — sahipsiz (orphan) ve zombi süreç temizliği
- `build-service.ts` — production paketi / tarball
:::

## İki başlatma modu {#two-launch-modes}

Orkestratör iki farklı uygulama başlatma biçimini destekler. Mod, yalnızca
`IEcosystemAppEntry` bildiriminden seçilir: `bootstrap` ayarlayan girişler
**bootstrap (module-worker) modunda**, `script` ayarlayan girişler ise
**klasik modda** çalışır.

### Klasik mod {#classic-mode}

Tek bir alt süreç, girişin `script` dosyasını doğrudan ayrılmış bir süreç
grubunda çalıştırır. Bu giriş noktası; her `Application` örneğini, her
`@Module` yapısını ve tüm dahili alt süreç yönetimini oluşturmaktan sorumludur.

| Özellik                        | Davranış                                                         |
| ------------------------------ | ---------------------------------------------------------------- |
| Fork sayısı                    | Uygulama başına 1                                                |
| Bellek                         | Tüm Titan modülleri tek süreçte                                  |
| Başlatma süresi                | Daha yüksek — her şeyi yükler                                    |
| Kullanım senaryosu             | Eski uygulamalar, monolit tarzı servisler                        |
| Çökme semantiği                | Uygulama genelinde; tüm süreç ölür, daemon yeniden başlatır      |

### Module-worker modu (yeni uygulamalar için varsayılan) {#module-worker-mode-default-for-new-apps}

`defineSystem({processes: [...]})` içinde bildirilen her `IProcessEntry` için
bir alt süreç başlatılır. Her alt süreç **yalnızca** kendi sürecinin modül
dosyasını içe aktarır ve doğrudan `Application.create(module)` çağrısını
çalıştırır.

| Özellik                        | Davranış                                                                        |
| ------------------------------ | ------------------------------------------------------------------------------- |
| Fork sayısı                    | N — her `IProcessEntry` için bir tane (× `instances`)                           |
| Bellek                         | Süreç başına minimum — yalnızca o modülün kullandığı kadar                      |
| Başlatma süresi                | Süreç başına daha düşük; toplam süre benzer olabilir ancak paralelleştirilebilir |
| Kullanım senaryosu             | Modern çok süreçli uygulamalar, worker havuzları, izolasyon gereksinimleri      |
| Çökme semantiği                | Süreç başına; daemon yalnızca başarısız olan süreci yeniden başlatır            |

Module-worker modu için `IEcosystemAppEntry` üzerinde `bootstrap` (`processes: [...]`
ile `defineSystem`), klasik tek süreçli mod içinse `script` alanını ayarlayın.

## Uygulama tutamacı {#app-handle}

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

Her uygulama için bir `AppHandle` bulunur. Tutamaç yeniden başlatmalar boyunca
korunur; `childProcess` / `supervisor` referansı ise her yeniden başlatmada
değiştirilir.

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

Hazır olma el sıkışması (ready handshake) zorunludur — daemon, en az bir alt
süreç hazır olduğunu bildirene kadar bir uygulamayı "çalışıyor" olarak kabul
etmez.

## Bootstrap yükleyici — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

`IEcosystemAppEntry.bootstrap` üzerinde açıkça bildirilen `bootstrapPath`
yolunu yükler. Production ortamında `bootstrapPath` yolu `/src/<rel>.ts`
konumunu gösterdiğinde ve eşleşen `/dist/<rel>.js` derleme çıktısı mevcut
olduğunda `bootstrap-loader.ts` otomatik olarak bu derlenmiş dosyaya eşler
(`toCompiledPath()`); bildirilmemiş `<cwd>/dist/bootstrap.js` veya
`<cwd>/src/bootstrap.ts` dosyalarını kendiliğinden keşfetmez.

Çözümlenen dosya TypeScript ise gömülü TS derleyicisinden geçirilir. Halihazırda
derlenmiş JS ise doğrudan `import` edilir.

## TS derleyici — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

Bildirim okuyucusu, düz Node'un worker'ları başlatmadan önce güncel topolojiyi
inceleyebilmesi için TypeScript bootstrap tanımlarını esbuild ile derler.
Bildirim okumaları, worker derlemeleri ve izlenen yeniden derlemeler
`runtime-package-resolution.ts` dosyasını paylaşır:

- TypeScript çalışma alanı bağımlılıkları; göreli içe aktarmaları,
  decorator'ları ve constructor parametre özellikleriyle birlikte derlenir.
  Yalnızca ESM olan paket dışa aktarımları çalışır.
- Derlenmiş SDK ve registry paketleri harici (external) tutulur; böylece kurulu
  modül ve DI kimlikleri korunur. Her içe aktarma, bir kütüphanenin özel
  bağımlılık sürümü de dahil olmak üzere kendi özgün paketinden seçilen
  bağımlılığı korur.
- Harici yollar **fiziksel çıktı dizinine** göredir. Kayıtlı bir proje bir
  dizin sembolik bağı (symlink) olabilir; Node çıktıyı içe aktarırken bu
  sembolik bağı çözümler. Sözcüksel (lexical) derinliğinin kullanılması geçersiz
  bir bağımlılık yoluna yol açar. ESM yolları ayrıca URL kodlaması aracılığıyla
  boşlukları, `#` ve `%` karakterlerini korur.

Bir geliştirme yığınını yalnızca fiziksel checkout üzerinden değil, varsa
sembolik bağ da dahil olmak üzere kayıtlı yolu üzerinden doğrulayın. İlk
başlatmayı, izlenen yeniden derlemeyi tetikleyen bir paylaşılan kütüphane
düzenlemesini ve izlemeyi devre dışı bıraktıktan sonra temiz bir manuel yeniden
başlatmayı doğrulayın. Bu işlem, yerleşik sahip (resident owner) tarafından
kullanılan aynı derleme politikasını denetler.

> Bu modül `@deprecated` durumundadır — yerini her giriş noktasını önceden
> paketleyen `BuildService` almıştır. Bootstrap-loader geri dönüşü ve klasik
> başlatıcı uyumluluğu için korunmaktadır.

| Davranış                           | Ne zaman                                      |
| ---------------------------------- | --------------------------------------------- |
| Temiz derleme                      | Soğuk başlatma; önbellek ıskalaması (kaynak mtime değerine göre) |
| Önbellekteki çıktının yeniden kullanımı | Kaynak `mtime` değeri son derlemeden bu yana değişmemişse |
| Derleme hataları                   | Fırlatılır — çağırana iletilir                |
| Source map'ler                     | Üretilmez (`sourcemap: false`)                |
| Çıktı konumu                       | Kaynağın yanında `<name>.omnitron-compiled.mjs` olarak (gitignore'lu), daemon yolunda içe aktarma sonrası silinir — genel önbellek dizini yok |

## Bağımlılık çözümleyici — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

Her sürecin `topology` bildirimlerinin (`expose` / `access`) ima ettiği
topoloji grafiğini okur. **Sağlayıcıların** **tüketicilerden** önce başlamasını
sağlayacak bir başlatma sırası hesaplar:

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

`topology: { access: ['SomeService'] }` bildiren bir süreç, `SomeService`
üzerinde `topology: { expose: true }` bildiren sürecin hazır olmasını bekler.
Döngüler tespit edilir ve başlatma sırasında yapılandırma hatası olarak
raporlanır.

## Servis yönlendirici — `service-router.ts` {#service-router--service-routerts}

Orkestratör ile tekil uygulama süreçleri arasında RPC çağrılarını yönlendirir.
Daemon'ın `exec({name, service, method, args})` çağrısı geldiğinde
yönlendirici:

1. Uygulama adına göre `AppHandle` kaydını arar.
2. Keşfedilen servis haritası üzerinden uygulama içinde istenen servisi
   barındıran süreci bulur.
3. Çağrıyı o sürecin Netron aktarımı üzerinden vekilleyerek iletir.
4. Sonucu döndürür.

Havuz modunda (`instances > 1`) yönlendirici, dağıtımı PM havuzunun
`execute()` yöntemi üzerinden gerçekleştirir; bu yöntem power-of-two-choices
(P2C) politikasını kullanarak örnekler arasında yük dengelemesi yapar.

## Dosya izleyici — `file-watcher.ts` {#file-watcher--file-watcherts}

Geliştirme modunda (veya bir uygulamanın `watch` seçeneği etkinleştirildiğinde)
orkestratör, Node'un yerleşik `fs.watch({ recursive: true })` arayüzü üzerine
kurulu (chokidar değil) uygulama başına bir `FileWatcher` çalıştırır. Dosya
değişikliğinde:

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

Buluşsal kurallar:

- **Bootstrap modundaki uygulamalar `fs.watch` mekanizmasını tamamen atlar.**
  İçe aktarma grafikleri `BuildService` (esbuild `context.watch`) tarafından
  hassas bir şekilde izlenir; bu sayede pakete hangi dosyaların katkıda
  bulunduğu tam olarak bilinir — bunun üzerine aynı ağaçta `fs.watch`
  çalıştırmak yinelenen, kademeli yeniden başlatma tetiklemelerine (geliştirme
  modundaki yeniden başlatma fırtınalarının başlıca nedenlerinden biri) yol
  açıyordu.
- **Klasik / bootstrap olmayan uygulamalar**, bir değişiklik olduğunda
  debounce uygulayıp ardından `restartApp` çağıran `fs.watch` izleyicisini
  kullanır.
- Eksik bir izleme dizini uyarı (warn) değil **hata** seviyesinde günlüğe
  kaydedilir (aksi takdirde hot reload sessizce bozulur).
- **Durdurmadan önce derleme ve izleme olayları:** hizmet veren nesli
  durdurmadan önce yürütme sahibi tüm süreç paketlerini hazırlar (veya klasik
  TypeScript'i derler / klasik JavaScript üzerinde Node sözdizimi denetimi
  çalıştırır). Başarısız bir derleme, hizmet veren PID'yi ve izleme kaydını
  bozulmadan bırakır; yapılandırılmış bir `SourceWatchReading` kaydı oluşturur
  (`omnitron watch status` ve Console tarafından sunulan `build.state`,
  `attempt`, `accepted` ve temizlenmiş `issue` alanları) ve alt süreç çıkışında
  sahiplenilen geçici derlenmiş giriş noktalarını kaldırır.

Varsayılan debounce süresi **300 ms**'dir ve uygulama başına `watch`
yapılandırması üzerinden geçersiz kılınabilir; düzenleyici kayıtları genellikle
birden fazla olay ürettiğinden izleyici, bir patlamayı pencere başına tek bir
yeniden başlatmaya indirger.

## Klasik başlatıcı — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

`entry.script` dosyasını doğrudan ayrılmış bir süreç grubunda fork eder
(`.ts` dosyalarını `tsx` geri dönüşüyle esbuild üzerinden derler) ve hazır
olmasını bekler. Şunları yönetir:

- Günlük toplama için stdio yönlendirmesi.
- Sinyal iletimi (`SIGTERM` → alt süreç).
- Çıkış kodu gözlemi yoluyla çökme tespiti ve alt süreç çıkışında sahiplenilen
  geçici derlenmiş giriş noktalarının temizlenmesi (dosya izleyici tarafından
  yok sayılır).
- Uygulama başına çökme-yeniden başlatma bekleme (backoff) zamanlayıcısı.

## Module-worker giriş noktası — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

PM worker çalışma zamanının her modül tabanlı topoloji girişi (her
`IProcessEntry` için bir tane) adına örneklediği genel `@Process` uyumlu
sınıftır. Orkestratör bunları doğrudan bu dosyayı fork etmek yerine bir PM
`ProcessSupervisor` üzerinden bağlar. Her worker:

1. `init(bootstrapPath, processName)` üzerinden kendi `bootstrapPath` +
   `processName` bilgilerini alır.
2. Eşleşen `IProcessEntry` kaydını bulmak için bootstrap tanımını yükler.
3. Sürecin `module` dosyasını içe aktarır.
4. Modülün üstverisinde `@Service` ile dekore edilmiş sağlayıcıyı keşfeder.
5. Girişin modülüyle bir Titan `Application` örneği oluşturur.
6. Yaşam döngüsünü çalıştırır (`onInit` → `onStart`;
   `activation: 'after-ready'` bildirildiğinde `hooks.prepare(app, signal)` bir
   `PreparedOperation` döndürür ve sahip, `claim` çağrısından önce ve
   `activate` öncesinde tüm worker'ları ve probe'ları doğrular; sağlayıcı imha
   edilmeden önce hazırlanan işleri boşaltır).
7. Servisin yöntemlerini Netron RPC üzerinden dışa sunar ve hazır olduğunu
   bildirir.

Temel değişmez: alt süreç tüm bootstrap'ı değil, yalnızca
`IProcessEntry.module` içinde bildirilen **tekil modül dosyasını** içe
aktarır — bu sayede 10 süreçli bir uygulama birbirinden ayrık 10 kod alt
kümesi yükler.

## Titan kimliği ve kurulu uygulama yolları {#titan-identity-and-installed-application-paths}

Uygulama ve bootstrap bağdaştırıcısı aynı fiziksel Titan kurulumunu çözümlemelidir. Aynı sürümün iki kopyası farklı `Container` sınıfları dışa aktarır. Bağımlılık enjeksiyonu bir kimlik uyuşmazlığı bildirirse, başlangıç tanılama çıktısında her iki yolu da kontrol edin ve uygulamanın dondurulmuş kurulumunu geri yükleyin.

Hem eşleşik hem de yerleşik daemon'lar bağdaştırıcıyı uygulamanın mevcut bağımlılıklarından çözümler. Her uygulama nesli için yeni bir okuyucu bir kez çalışır; böylece tekli işlemler ve havuz çalışanları seçilen bağdaştırıcıyı paylaşır. Hasarlı bir bağdaştırıcı veya farklı bir Titan kurulumu başlatmayı engeller. Yalnızca Titan kurulu olduğunda, uygulama aynı Titan'ı çözümleyen bir sahip bağdaştırıcısını kullanabilir.

Eşleşik mod ayrıca hiçbir çerçeve paketinin kurulu olmadığı veya bildirilmediği düz bir bootstrap'ı da kabul eder. Bu durumda daemon kendi bağdaştırıcısını sağlar.

Bu davranış, `omnitron status --json` ve paylaşılan daemon durum API'si tarafından `execution.ownerCapabilities` içinde bildirilen `applicationRuntimeResolution: 1` sahip yeteneği olarak duyurulur. Daha eski sahipler, uygulama yeniden başlatmaları boyunca Node paket çözümlemelerini koruyabilir. Aynı mutlak bootstrap yolu altındaki `node_modules` dizininin değiştirilmesi, bu durumda yeni uygulamaya karşı önceki bağdaştırıcıyı başlatabilir. Yalnızca arka ucu güncellemek, sahibin çözümleyicisini güncellemez. Önceki tutarlı uygulama SDK'sını geri yükleyin veya uygulama duraklatma ve geri alma ile doğrulanmış bir sahip geçişi hazırlayın.

Bir geliştirme SDK güncellemesi için yalnızca etkilenen kaynak izleyicilerini ve uygulamaları duraklatın, normal dondurulmuş bağımlılık kurulumunu gerçekleştirin, ardından giriş noktalarını yeniden derlemek için bu uygulamaları Omnitron üzerinden yeniden başlatın. Diğer projelerin izleyici seçimlerini koruyun. Orijinal seçimi geri yüklemeden önce hazır olma durumunu doğrulayın. Doğrulama, tek bir yerleşik sahip altında yükseltme ve geri alma adımlarını test etmelidir; temiz bir kabuktan başarılı bir içe aktarma, sahibin önbelleğe alınmış çözümleme geçmişini kapsamaz.

Kurulu bir uygulama için her kod revizyonunu ve bağımlılıklarını ayrı bir fiziksel dizinde tutun. Projenin kayıt ve durum yollarını koruyun. Mevcut sahip üzerinden yeni başlatmayı doğrulayın, olağan uygulama başlatmasını tekrarlayın ve önceki kuruluma dönüşü test edin. Zamanlanmış bir iş kendi yorumlayıcısını başlattığında iş komutlarını ayrı ayrı kontrol edin. Olağan bir yerel geliştirme yığını kendi çalışma ağacını çalıştırır.

## İşlem temizleyici — `process-janitor.ts` {#process-janitor--process-janitorts}

Şunları toplayıp sonlandıran arka plan taraması:

- **Öksüz işlemler (Orphans)** — `AppHandle` nesnesi artık mevcut
  olmayan alt işlemler (ör. daemon başlatma ortasında sonlandırıldığında).
- **Zombi işlemler (Zombies)** — sonlanmış ancak çıkış durumu henüz
  toplanmamış alt işlemler.

Periyodik olarak çalışır; meşru alt işlemleri sonlandıracak kadar agresif
değildir. Temizleyicinin varlığı, daemon yeniden başlatmasının öksüz
alt PID sızıntısı bırakmamasını sağlar.

## Derleme servisi — `build-service.ts` {#build-service--build-servicets}

Her işlem giriş noktasını (esbuild aracılığıyla) uygulamanın
`.omnitron-build/` dizinine önceden paketler; böylece daemon her başlatmada
kaynağı yeniden derlemek yerine tek bir derlenmiş `bootstrap.js` dosyasını
içe aktarır. Bu, çalışma zamanı paketleme yoludur; ayrıca bootstrap modunda
sıcak yeniden yükleme için kullanılan esbuild içe aktarma grafiği izleyicisini
de yönetir.

> `omnitron deploy build <app>` için dağıtım **tarball** paketi ayrı bir
> yoldur: uygulamanın `pnpm build` komutunu çalıştıran, çalışma alanı
> bağımlılıklarını çözümleyen ve
> `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz` dosyasını yazan
> `ArtifactBuilder` (`src/project/artifact-builder.ts`) üzerinden geçer. CLI,
> yapıt yolunu, sürümünü, boyutunu ve sağlama toplamını bildirir.

## Yeniden yükleme semantiği {#reload-semantics}

`omnitron reload <app>`, desteklenen yerlerde kesintisiz (rolling) bir yeniden yükleme tetikler:

- **module-worker modunda**: `ProcessSupervisor.restartChild()` bildirilen her
  alt işlemi sırayla yeniden başlatır; sonraki alt işlemlere devam etmek yerine
  **ilk alt işlem hatasında, kimlik değişikliğinde veya 30 saniyelik sağlık zaman
  aşımında durur**. Çok örnekli havuzlar (`instances > 1`) yerlerine yenilerini
  hazır hale getirirken çalışanları boşaltır; tek örnekli alt işlemler ise kısa bir
  kesintiyle durur ve yeniden başlar.
- **classic modda** (veya denetleyicisi olmayan herhangi bir uygulamada): doğrudan
  `restartApp(name)` işlevine geri döner (önce durdur, sonra başlat — yan yana fork yoktur).

(`omnitron reload` komutunda `<app>` belirtilmezse `restartAll()` çağrılır.)

## İzleme denetimi (operatör API'si) {#watch-control-operator-api}

`OmnitronDaemon` servisi şunları dışa açar:

| Yöntem                                    | Etki                                                  |
| ----------------------------------------- | ----------------------------------------------------- |
| `enableWatch({apps?})`                    | Listelenen uygulamaları izlemeye başla (belirtilmezse tümünü) → `{ watching: WatchedApplication[] }` |
| `disableWatch()`                          | Tüm dosya izleyicilerini durdur                       |
| `getWatchStatus()`                        | Her girdinin `{ name, directory, generation, definitionRevision }` bilgilerini taşıdığı `{ enabled, watching, reason?, apps: WatchedApplication[] }` çıktısını döndür |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | Uygulama bazlı kaynak izlemeyi alındılarla incele, duraklat veya sürdür |

CLI bunları `omnitron up` üzerindeki `--no-watch` bayrağı aracılığıyla
dolaylı olarak sunar — çalışma zamanında yeniden başlatma olmadan geçiş yapabilirsiniz.

## Uygulama bazlı gözlemlenebilirlik {#per-app-observability}

Başlatılan her uygulama şunları bildirir:

- **stdio günlükleri** → daemon'ın günlük toplayıcı servisi tarafından alınır.
- **İşlem metrikleri** daemon tarafından örneklenir. Çalışan örnekleri, kimliği doğrulanmış çoğaltma giden kutusu üzerinden denetleyiciye ulaşır.
- **Sağlık yoklamaları** → daemon'ın sağlık zamanlayıcısı tarafından çekilir.
- **Hazır / kapanış** → fork kanalı üzerinden IPC el sıkışması.

Orkestratör her fork işlemini enstrümante eder, bu nedenle bu sinyaller
otomatiktir — uygulamaların `titan-health` / `titan-metrics` modüllerini
yüklemek dışında açıkça herhangi bir bağlantı kurması gerekmez.

## Hata kurtarma {#failure-recovery}

| Belirti                               | Orkestratör yanıtı                                             |
| ------------------------------------- | -------------------------------------------------------------- |
| Alt işlem sıfır dışı çıkış koduyla sonlanır | Yeniden başlatma politikasını uygula; geri çekilme (backoff) uygula; `restarts++` değerini kalıcı hale getir |
| Alt işlem hazır el sıkışmasında zaman aşımına uğrar | Başlatma hatası olarak değerlendir; geri çekilme uygula; `maxRestarts` değerine kadar yeniden dene |
| Container kimlik uyuşmazlığı          | Hatayı yüzeye çıkar; uygulamayı `crashed` olarak işaretle; otomatik yeniden deneme yapma |
| TS derleme hatası                     | Hatayı yüzeye çıkar; geliştirme modundaysa izleyici bir sonraki kayıtta yeniden dener |
| Bootstrap modülü bulunamadı           | `crashed` olarak işaretle; yükleyiciden gelen hatayı yüzeye çıkar |
| Temizleyici öksüz işlem bulur         | Öksüz işleme `SIGKILL` gönder; günlük kaydı tut                |

## Kaçınılması gereken yaklaşımlar {#anti-patterns}

- **Classic modda birçok `@Module` içeren tek bir devasa bootstrap.**
  Her şeyi tek bir işlemde yükler. İlgi alanı başına bir işlem kullanan
  module-worker modunu tercih edin.
- **Çökmüş bir uygulamayı kaldırmak için daemon durum veritabanına müdahale etmek.**
  Etkilenen uygulamaya müdahale etmek için `omnitron stop project/stack/app`
  komutunu kullanın.
- **Üretim ortamında dosya izleyicisi.** CPU israfına yol açar ve bir
  yapılandırma gönderiminde üretim ortamını yanlışlıkla sıcak yeniden yükleme
  riski taşır. Üretim ekosistemleri yığın veya uygulama girdisinde `watch: false`
  ayarlamalıdır (veya daemon'ı `omnitron up --no-watch` / `OMNITRON_NO_WATCH=1`
  ile başlatmalıdır).
- **Döngüsel topoloji bildirimleri.** Bağımlılık çözümleyici döngüleri algılar
  ve başlatmayı reddeder. Döngüyü kırmak için yeniden düzenleyin (genellikle:
  her iki tarafın da içe aktardığı ortak bir arayüz modülü ekleyin).
- **Tek bir uygulamada classic ve worker modunu karıştırmak.** Birini seçin.
  Orkestratör her iki modu yan yana çalıştırabilir, ancak yalnızca uygulamalar
  arasında — tek bir uygulama içinde mod geneldir.

## Durdurma onayları {#stop-acknowledgements}

Bir uygulama yalnızca denetleyicisi, classic işlem grubu ve topoloji havuzları
sonlanmayı onayladıktan sonra `stopped` olarak işaretlenir. Başarısız olan
havuzlar kurtarma için tanıtıcılarını korur. Classic başlatıcı Titan'ın işlem
sonlandırma yardımcısını kullanır; gönderilmiş bir sinyal veya süresi dolmuş
bir bekleme başarılı bir durdurma sayılmaz.

Altyapı kaldırma işlemi başarısız kapsayıcıları bildirir ve kaldırma başarılı
olana kadar yığın sahipliğini ile port rezervasyonlarını korur. Xec Docker
bağdaştırıcısı bir adı değişmez bir kapsayıcı kimliğine çözümler ve kaldırma
sonrasında yokluğunu doğrular. Değiştirilmiş bir ad, erişilemeyen bir daemon
veya reddedilen bir istek açık bir hatadır.

Xec Docker bağdaştırıcısı istenen durdurma ek süresini korur ve aktarım onayı
için zaman tanır. Süre sınırı dolarsa sonuç belirsizdir. Yeniden denemeden veya
üst birime iletmeden önce kapsayıcıyı orijinal kimliğiyle inceleyin.

RPC servisinin geri çekilmesi onayın bir parçasıdır. Başarısız geri çekme,
işlem sonlandırması çalışmaya devam ederken yeniden deneme için yönlendiricisini
korur. Yok edilmiş havuzlar geç gelen arka plan başlatmalarını reddeder; yok
etme işlemi nihaidir.

Sahip, proje/yığın başına FULL dayanıklılığa sahip bir SQLite çiti (fence)
saklar. Bu çit, durdurmayı tam tanıtıcı nesillerine ve bir işlem kimliğine
bağlar. Otomatik sürdürme, kasıtlı bir durdurmayı temizleyemez. Denetleyici/düğüm
alındıları, dağıtım önkoşulları ve kalan tahsis sınırları için
[onaylanmış yığın durdurmaları](./projects.md#confirmed-stack-stops) bölümüne bakın.

## Ayrıca bakınız {#see-also}

- [Daemon](./daemon.md) — orkestratörü çağıran bileşen
- [Mimari](./architecture.md) — orkestratörün konumlandığı yer
- [titan-pm](../titan/modules/pm.mdx) — orkestratörün üzerine inşa edildiği
  işlem yöneticisi
- [Servis referansı](./services-reference.md) — `OmnitronDaemon.exec`
  çağrılarının yönlendirildiği servis yönlendiricisi
- [CLI](./cli.md) — `start`, `stop`, `reload`, `restart`, `scale`
