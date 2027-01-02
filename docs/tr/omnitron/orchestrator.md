---
sidebar_position: 5
id: "tr/omnitron/orchestrator"
slug: "/tr/docs/omnitron/orchestrator"
title: "Orkestratör"
description: "Uygulama başına başlatma hattı — bootstrap, fork, izleme ve devir."
locale: "tr"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "616b8d8d033c30ca"
---

# Orkestratör {#orchestrator}

Orkestratör, daemon'ın uygulama başına başlatma hattıdır. Daemon bir uygulamanın
**ne zaman** başlatılacağına karar verir; orkestratör ise **nasıl** başlatılacağını
yönetir — bootstrap dosyasını bulur, gerekirse TypeScript'i derler, bağımlılıkları
çözümler, doğru alt süreçleri (`fork`) oluşturur, DI bağlantısını kurar, geliştirme
ortamında dosya izleyici ekler, çökmeleri denetler ve temiz bir şekilde kapatır.

`src/orchestrator/` dizinine göre doğrulanmıştır:

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — en üst düzey servis
- `app-handle.ts` — uygulama başına denetleyici (supervisor) durumu
- `bootstrap-loader.ts` — bootstrap.{js,ts} dosyasını bulur ve yükler
- `bootstrap-process.ts` — uygulama başına bootstrap giriş noktası (klasik)
- `module-worker-process.ts` — süreç başına giriş noktası (worker modu)
- `classic-launcher.ts` — klasik mod bootstrap sürecini fork eder
- `ts-compiler.ts` — JIT TypeScript derlemesi
- `file-watcher.ts` — geliştirme ortamında hot reload
- `dependency-resolver.ts` — topolojiye göre başlatma sıralaması
- `service-router.ts` — uygulamalara RPC yönlendirmesi
- `process-janitor.ts` — yetim ve zombi süreç temizliği
- `build-service.ts` — production paketi / tarball oluşturma
:::

## İki başlatma modu {#two-launch-modes}

Orkestratör iki farklı uygulama başlatma biçimini destekler. Mod, kesin olarak
`IEcosystemAppEntry` bildiriminden seçilir: `bootstrap` ayarlayan girdiler
**bootstrap (module-worker) modunda**, `script` ayarlayan girdiler ise
**klasik modda** çalışır.

### Klasik mod {#classic-mode}

Tek bir alt süreç, girdinin `script` dosyasını doğrudan ayrılmış (detached) bir
süreç grubunda çalıştırır. Bu giriş noktası; her `Application` nesnesini, her
`@Module` tanımını ve tüm dahili alt süreç yönetimini oluşturmaktan sorumludur.

| Özellik                        | Davranış                                                      |
| ------------------------------ | ------------------------------------------------------------- |
| Fork sayısı                    | Uygulama başına 1                                             |
| Bellek                         | Tüm Titan modülleri tek bir süreçte                           |
| Başlatma süresi                | Daha yüksek — her şeyi yükler                                 |
| Kullanım senaryosu             | Eski uygulamalar, monolit tarzı servisler                     |
| Çökme semantiği                | Uygulama geneli; tüm süreç ölür, daemon yeniden başlatır      |

### Module-worker modu (yeni uygulamalar için varsayılan) {#module-worker-mode-default-for-new-apps}

`defineSystem({processes: [...]})` içinde bildirilen her `IProcessEntry` için
bir alt süreç çalıştırılır. Her alt süreç **yalnızca** kendi sürecinin modül
dosyasını içe aktarır ve doğrudan `Application.create(module)` çağrısını çalıştırır.

| Özellik                        | Davranış                                                                  |
| ------------------------------ | ------------------------------------------------------------------------- |
| Fork sayısı                    | N — her `IProcessEntry` (× `instances`) için bir tane                     |
| Bellek                         | Süreç başına minimum — yalnızca o modülün kullandığı kadar               |
| Başlatma süresi                | Süreç başına daha düşük; toplam benzer olabilir ancak paralelleştirilebilir |
| Kullanım senaryosu             | Modern çok süreçli uygulamalar, worker havuzları, izolasyon gereksinimleri |
| Çökme semantiği                | Süreç başına; daemon yalnızca başarısız olan süreci yeniden başlatır      |

Module-worker modu (`processes: [...]` ile `defineSystem`) için `IEcosystemAppEntry`
üzerinde `bootstrap`, klasik tek süreçli mod için ise `script` alanını ayarlayın.

## Uygulama tutamacı (`AppHandle`) {#app-handle}

`AppHandle`, orkestratör içinde tutulan uygulama başına denetleyici kaydıdır.
Şunları taşır:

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

Uygulama başına bir `AppHandle` bulunur. Tutamaç yeniden başlatmalar boyunca
korunur; `childProcess` / `supervisor` referansı her yeniden başlatmada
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

Hazır (ready) el sıkışması zorunludur — daemon, en az bir alt süreç hazır
olduğunu bildirene kadar uygulamayı "çalışıyor" olarak kabul etmez.

## Bootstrap yükleyici — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

`IEcosystemAppEntry.bootstrap` üzerinde bildirilen açık `bootstrapPath` yolunu
yükler. Production ortamında `bootstrapPath` bir `/src/<rel>.ts` dosyasına
işaret ettiğinde ve karşılık gelen `/dist/<rel>.js` derleme çıktısı mevcut
olduğunda `bootstrap-loader.ts` otomatik olarak bu derlenmiş dosyaya eşler
(`toCompiledPath()`); bildirilmemiş `<cwd>/dist/bootstrap.js` veya
`<cwd>/src/bootstrap.ts` dosyalarını otomatik keşfetmez.

Çözümlenen dosya TypeScript olduğunda gömülü TS derleyiciden geçirilir.
Zaten derlenmiş JS olduğunda ise doğrudan `import` edilir.

## TS derleyici — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

Bildirim okuyucu, sade Node'un worker'ları başlatmadan önce güncel topolojiyi
inceleyebilmesi için TypeScript bootstrap tanımlarını esbuild ile derler. Bildirim
okumaları, worker derlemeleri ve izlenen yeniden derlemeler
`runtime-package-resolution.ts` modülünü paylaşır:

- TypeScript çalışma alanı bağımlılıkları; göreli içe aktarmaları, dekoratörleri
  ve constructor parametre özellikleriyle birlikte derlenir. Yalnızca ESM paket
  dışa aktarımları sorunsuz çalışır.
- Derlenmiş SDK ve kayıt defteri (registry) paketleri harici (external) olarak
  bırakılır; böylece kurulu modül ve DI kimlikleri korunur. Her içe aktarma, bir
  kütüphanenin özel bağımlılık sürümü dahil olmak üzere orijinal paketinden
  seçilen bağımlılığı korur.
- Harici yollar **fiziksel çıktı dizinine** göre göreli belirlenir. Kayıtlı bir
  proje bir dizin sembolik bağlantısı (symlink) olabilir; Node çıktıyı içe
  aktarırken bu symlink'i çözümler. Sözcüksel (lexical) derinliğin kullanılması
  geçersiz bir bağımlılık yolu üretir. ESM yolları ayrıca URL kodlaması aracılığıyla
  boşluk, `#` ve `%` karakterlerini korur.

Bir geliştirme yığınını yalnızca fiziksel checkout üzerinden değil, varsa
symlink'ler dahil kayıtlı yolu üzerinden doğrulayın. İlk başlatmayı, izlenen
yeniden derlemeyi tetikleyen bir paylaşılan kütüphane düzenlemesini ve izlemeyi
devre dışı bıraktıktan sonra temiz bir manuel yeniden başlatmayı kontrol edin.
Bu, yerleşik sahip (resident owner) tarafından kullanılan derleme politikasıyla
aynısını sınar.

| Davranış                           | Ne zaman                                                                         |
| ---------------------------------- | -------------------------------------------------------------------------------- |
| Temiz derleme                      | Her `compileBootstrap` çağrısında (başlatmalar arası mtime önbelleği veya yeniden kullanım yok) |
| Derleme hataları                   | Fırlatılır — çağırana iletilir                                                   |
| Kaynak haritaları (source maps)    | `onInputs` sağlandığında harici (`sourcemap: 'external'`); aksi halde `false`    |
| Çıktı konumu                       | Kaynağın yanında özel `0o600` nokta dosyası `.${name}.<uuid>.omnitron-compiled.mjs` (gitignore'da), serbest bırakmada / süreç çıkışında silinir — genel önbellek dizini yok |

## Bağımlılık çözümleyici — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

Her sürecin `topology` bildirimlerinin (`expose` / `access`) ima ettiği
topoloji grafiğini okur. **Sağlayıcıların (providers)** **tüketicilerden
(consumers)** önce başlamasını sağlayan bir başlatma sırası hesaplar:

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

`topology: { access: ['SomeService'] }` bildiren bir süreç, `SomeService`
üzerinde `topology: { expose: true }` bildiren sürecin hazır olmasını bekler.
Döngüler tespit edilir ve açılışta yapılandırma hatası olarak raporlanır.

## Servis yönlendirici — `service-router.ts` {#service-router--service-routerts}

Orkestratör ile tekil uygulama süreçleri arasındaki RPC çağrılarını yönlendirir.
Daemon'ın `exec({name, service, method, args})` çağrısı geldiğinde yönlendirici:

1. Uygulama adına göre `AppHandle` kaydını bulur.
2. İstenen servisi barındıran uygulama içi süreci bulur (keşfedilen servis
   haritası üzerinden).
3. Çağrıyı o sürecin Netron aktarımı (transport) üzerinden iletir.
4. Sonucu döndürür.

Havuz modunda (`instances > 1`) yönlendirici, P2C (power-of-two-choices)
politikası kullanarak örnekler arasında yük dengelemesi yapan PM havuzunun
`execute()` metodunu üzerinden dağıtım yapar.

## Dosya izleyici — `file-watcher.ts` {#file-watcher--file-watcherts}

Geliştirme modunda (veya bir uygulamanın `watch` ayarı etkinleştirildiğinde)
orkestratör, Node'un yerleşik `fs.watch({ recursive: true })` API'si üzerine
kurulu (chokidar değil) uygulama başına bir `FileWatcher` çalıştırır. Dosya
değişikliğinde:

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

Sezgisel kurallar:

- **Bootstrap modundaki uygulamalar `fs.watch` adımını tamamen atlar.** İçe
  aktarma grafikleri, pakete hangi dosyaların katkıda bulunduğunu tam olarak
  bilen `BuildService` (esbuild `context.watch`) tarafından hassas şekilde
  izlenir — bunun üzerine aynı ağaçta `fs.watch` çalıştırmak yinelenen,
  kademeli yeniden başlatma tetiklemelerine yol açıyordu (geliştirme modundaki
  yeniden başlatma fırtınalarının başlıca nedeni).
- **Klasik / bootstrap olmayan uygulamalar**, bir değişiklikte debounce uygulayıp
  ardından `restartApp` çağıran `fs.watch` izleyicisini alır.
- Eksik bir izleme dizini warn yerine **error** seviyesinde günlüğe kaydedilir
  (aksi halde hot reload sessizce bozulur).
- **Durdurmadan önce derleme ve izleme olayları:** Çalışan nesli durdurmadan
  önce yürütme sahibi tüm süreç paketlerini hazırlar (veya klasik TypeScript'i
  derler / klasik JavaScript üzerinde Node sözdizimi denetimi çalıştırır).
  Başarısız bir derleme, hizmet veren PID'yi ve izleme kaydını korur; yapılandırılmış
  bir `SourceWatchReading` kaydı oluşturur (`build.state`, `attempt`, `accepted` ve
  `omnitron watch status` ile Console tarafından sunulan temizlenmiş `issue`);
  alt süreç çıkışında ise sahip olunan geçici derlenmiş giriş noktalarını kaldırır.

Varsayılan debounce süresi **300 ms**'dir ve `watch` yapılandırması üzerinden
uygulama başına geçersiz kılınabilir; düzenleyici kayıtları genellikle birden
fazla olay ürettiğinden izleyici, bir penceredeki olay patlamasını tek bir
yeniden başlatmaya indirger.

## Klasik başlatıcı — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

`entry.script` dosyasını doğrudan ayrılmış bir süreç grubunda fork eder (`.ts`
dosyalarını `tsx` geri dönüşüyle birlikte esbuild aracılığıyla derler) ve hazır
olmasını bekler. Şunları yönetir:

- Günlük toplama için stdio yönlendirmesi.
- Sinyal iletimi (`SIGTERM` → alt süreç).
- Çıkış kodu gözlemi yoluyla çökme tespiti ve alt süreç çıkışında sahip olunan
  geçici derlenmiş giriş noktalarının temizlenmesi (dosya izleyicisi tarafından
  yok sayılır; klasik çökme-yeniden başlatma bekleme (cooldown backoff)
  zamanlayıcıları `OrchestratorService.coolDownTimers` tarafından yönetilir).

## Module-worker giriş noktası — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

PM worker-runtime'ın her modül tabanlı topoloji girdisi (her `IProcessEntry`
için bir tane) adına örneklediği genel `@Process` uyumlu sınıftır. Orkestratör
bu dosyayı doğrudan fork etmek yerine bir PM `ProcessSupervisor` üzerinden
bağlar. Her worker:

1. `init(bootstrapPath, processName)` aracılığıyla kendi `bootstrapPath` +
   `processName` bilgilerini alır.
2. Eşleşen `IProcessEntry` kaydını bulmak için bootstrap tanımını yükler.
3. Sürecin `module` dosyasını içe aktarır.
4. Modülün meta verilerindeki `@Service` dekoratörlü sağlayıcıyı keşfeder.
5. Girdinin modülüyle bir Titan `Application` oluşturur.
6. Yaşam döngüsünü çalıştırır (`onInit` → `onStart`; `activation: 'after-ready'`
   bildirildiğinde `hooks.prepare(app, signal)` bir `PreparedOperation` döndürür
   ve sahip, `claim` çağrısından önce ve `activate` çağrısından önce tekrar tüm
   worker'ları ve probları doğrular, sağlayıcı imha edilmeden önce hazırlanmış
   işi boşaltır).
7. Servisin metotlarını Netron RPC üzerinden dışa açar ve hazır olduğunu bildirir.

Temel değişmez (invariant): alt süreç tüm bootstrap'ı değil, yalnızca
`IProcessEntry.module` içinde bildirilen **tek modül dosyasını** içe aktarır —
böylece 10 süreçli bir uygulama, kodun 10 ayrık alt kümesini yükler.

## Dahili servis grubu gözlemi {#internal-service-group-observation}

Kurulu bir bootstrap uygulaması [yalıtılmış bir dahili servis grubuna](./infrastructure.md#isolated-internal-service-groups)
(`docker.network: { name, internal: true }`) bağımlı olduğunda, denetleyici
`managedServiceGroups` alanını düğüm tahsisine aktarır ve yürütme sahibi (execution owner),
çalışanları (worker) başlatmadan önce sahip tarafından oluşturulan bir `internalServices` (`InternalServicePlan`)
ekler (doğrudan proje girdisinde tanımlanırsa reddedilir):

- **Sabitleme ve zorunlu kritiklik:** Çalışanları başlatmadan önce sahip,
  her dahili grubun konteynerlerini, kök yetkisiz (rootless) birimlerini, yoklama (probe) komutunu ve
  geri döngü (loopback) uç noktalarını sabitler ve o uygulamadaki gözetim altındaki her süreci
  `critical: true` olarak zorlar. Aynı sabitleme, `activation: 'after-ready'`
  durumundaki `claim` ve `activate` adımlarından önce yeniden kontrol edilir.
- **Sahip kapsamlı çalışan IPC'si (`RUNTIME_CONTEXT.observeInternalGroup`):**
  Doğrulanmış kurulu çalışanlar, `InstalledRuntimeContext` (`@omnitron-dev/omnitron/runtime`)
  üzerinde `observeInternalGroup(group): Promise<RuntimeInternalGroupObservation>`
  metodunu alır; bu metot ayrılmış ebeveyn-çocuk IPC kanalı (`omnitron:observe-internal-services`,
  çalışan başına tek eşzamanlı istek, 12 saniyelik zaman aşımı, kapanışta iptal edilir,
  yalnızca sahip fork ile sınırlıdır) tarafından desteklenir.
- **Doğrulanmış eş hazırlığı (`workersReady`):** `workersReady` yalnızca
  istekte bulunan çalışan, tüm süreç havuzlarındaki her kardeş çalışan
  ve doğrulanmış başlatma sürümleri hem dahili grup incelenmeden önce hem de sonra
  çevrimiçi olarak doğrulandığında `true` olur; bu sayede çalışanlar tüm nesil (generation)
  canlı hale gelene kadar arka plan işlerini bekletebilir. Bu sözleşmeyi destekleyen sahipler,
  `execution.ownerCapabilities` içinde `internalServiceObservation: 1` bildirir.

## Titan kimliği ve kurulu uygulama yolları {#titan-identity-and-installed-application-paths}

Uygulama ve bootstrap bağdaştırıcısı aynı fiziksel Titan kurulumunu çözümlemelidir. Aynı sürümün iki kopyası farklı `Container` sınıfları dışa aktarır. Bağımlılık enjeksiyonu bir kimlik uyuşmazlığı bildirirse, başlangıç tanılama çıktısındaki her iki yolu da kontrol edin ve uygulamanın dondurulmuş (frozen) kurulumunu geri yükleyin.

Hem bağlı (coupled) hem de yerleşik (resident) arka plan servisleri, bağdaştırıcıyı uygulamanın güncel bağımlılıklarından çözümler. Her uygulama nesli için yeni bir okuyucu bir kez çalışır; böylece tekil süreçler ve havuz çalışanları seçilen bağdaştırıcıyı paylaşır. Hasarlı bir bağdaştırıcı veya farklı bir Titan kurulumu başlatmayı engeller. Yalnızca Titan kurulu olduğunda, uygulama aynı Titan'ı çözümleyen bir sahip bağdaştırıcısı kullanabilir.

Bağlı mod, hiçbir framework paketinin kurulu veya tanımlı olmadığı yalın bir bootstrap'ı da kabul eder. Bu durumda arka plan servisi kendi bağdaştırıcısını sağlar.

Bu davranış, `omnitron status --json` ve paylaşılan arka plan servisi durum API'si tarafından `execution.ownerCapabilities` içinde bildirilen `applicationRuntimeResolution: 1` sahip yeteneği olarak ilan edilir. Daha eski sahipler, uygulama yeniden başlatmaları arasında Node paket çözümlemelerini önbellekte tutabilir. Bu durumda aynı mutlak bootstrap yolu altındaki `node_modules` dizinini değiştirmek, yeni uygulamaya karşı önceki bağdaştırıcıyı başlatabilir. Yalnızca arka ucu güncellemek sahibin çözümleyicisini güncellemez. Önceki tutarlı uygulama SDK'sını geri yükleyin veya uygulama duraklatma ve geri alma (rollback) adımlarıyla nitelikli bir sahip geçişi hazırlayın.

Bir geliştirme SDK güncellemesi için yalnızca etkilenen kaynak izleyicilerini ve uygulamaları duraklatın, normal dondurulmuş bağımlılık kurulumunu gerçekleştirin, ardından giriş noktalarını yeniden derlemek için bu uygulamaları Omnitron üzerinden yeniden başlatın. Diğer projelerin izleyici seçimlerini koruyun. Orijinal seçimi geri yüklemeden önce hazır olma durumunu doğrulayın. Nitelendirme (qualification) süreci, tek bir yerleşik sahip altında yükseltme ve geri alma işlemlerini test etmelidir; temiz bir kabuktan (shell) yapılan başarılı bir içe aktarma, sahibin önbelleğe alınmış çözümleme geçmişini kapsamaz.

Kurulu bir uygulama için her kod revizyonunu ve bağımlılıklarını ayrı bir fiziksel dizinde tutun. Projenin kayıt ve durum yollarını koruyun. Yeni başlatmayı mevcut sahip üzerinden doğrulayın, olağan uygulama başlatmasını tekrarlayın ve önceki kuruluma dönüşü test edin. Zamanlanmış bir iş kendi yorumlayıcısını başlattığında iş komutlarını ayrı olarak kontrol edin. Olağan bir yerel geliştirme yığını (stack) kendi çalışma ağacını çalıştırır.

## Süreç temizleyici — `process-janitor.ts` {#process-janitor--process-janitorts}

Şunları toplayıp temizleyen arka plan taraması:

- **Sahipsiz süreçler (Orphans)** — `AppHandle` kaydı artık mevcut olmayan
  alt süreçler (ör. arka plan servisi başlatma ortasında sonlandırılmışsa).
- **Zombi süreçler (Zombies)** — sonlanmış ancak çıkış durumu henüz
  toplanmamış alt süreçler.

Periyodik olarak çalışır; meşru alt süreçleri sonlandıracak kadar agresif
değildir. Temizleyicinin varlığı, arka plan servisinin yeniden başlatılmasının
sahipsiz alt PID sızıntısı bırakmamasını sağlar.

## Derleme servisi — `build-service.ts` {#build-service--build-servicets}

Arka plan servisinin her başlatmada kaynak kodu yeniden derlemek yerine tek bir
derlenmiş `bootstrap.js` dosyasını içe aktarabilmesi için her süreç giriş noktasını
(esbuild aracılığıyla) uygulamanın `.omnitron-build/` dizinine önceden paketler.
Bu çalışma zamanı paketleme yoludur; ayrıca bootstrap modundaki sıcak yeniden yükleme
(hot reload) için kullanılan esbuild içe aktarma grafiği izleyicisini de yönlendirir.

> `omnitron deploy build <app>` için dağıtım **tarball** paketi
> ayrı bir yoldur: uygulamanın `pnpm build` komutunu çalıştıran,
> çalışma alanı (workspace) bağımlılıklarını çözümleyen ve
> `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz` dosyasını yazan
> `ArtifactBuilder` (`src/project/artifact-builder.ts`) üzerinden ilerler.
> CLI, yapıt (artifact) yolunu, sürümünü, boyutunu ve sağlama toplamını (checksum) bildirir.

## Yeniden yükleme semantiği {#reload-semantics}

`omnitron reload <app>`, desteklenen yerlerde kademeli bir yeniden yükleme (rolling reload) tetikler:

- **Modül-çalışan (module-worker) modunda**: `ProcessSupervisor.restartChild()` bildirilen
  her alt süreci sırayla yeniden başlatır; sonraki alt süreçlere devam etmek yerine
  **ilk alt süreç hatasında, kimlik değişikliğinde veya 30 saniyelik sağlık zaman aşımında
  durur**. Çoklu örnek havuzları (`instances > 1`) yenilerini hazır hale getirirken mevcut
  çalışanları kademeli olarak boşaltır (drain); tek örnekli alt süreçler kısa bir kesintiyle
  durur ve yeniden başlar.
- **Klasik modda** (veya gözetimcisiz herhangi bir uygulamada): doğrudan
  `restartApp(name)` çağrısına geri döner (önce durdur, sonra başlat — yan yana fork yoktur).

(`omnitron reload` komutunda `<app>` belirtilmezse `restartAll()` çağrılır.)

## İzleme kontrolü (operatör API'si) {#watch-control-operator-api}

`OmnitronDaemon` servisi şunları sunar:

| Metot                                     | Etki                                                  |
| ----------------------------------------- | ----------------------------------------------------- |
| `enableWatch({apps?})`                    | Listelenen uygulamaları izlemeye başla (belirtilmezse tümünü) → `{ watching: WatchedApplication[] }` |
| `disableWatch()`                          | Tüm dosya izleyicilerini durdur                       |
| `getWatchStatus()`                        | Her bir girdinin `{ name, directory, generation, definitionRevision }` taşıdığı `{ enabled, watching, reason?, apps: WatchedApplication[] }` yapısını döndürür |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | Uygulama bazlı kaynak izlemeyi makbuzlarla (receipt) incele, duraklat veya devam ettir |

CLI, bunları `omnitron up` komutundaki `--no-watch` bayrağı aracılığıyla
dolaylı olarak sunar — çalışma zamanında yeniden başlatmaya gerek kalmadan açıp kapatabilirsiniz.

## Uygulama bazlı gözlemlenebilirlik {#per-app-observability}

Başlatılan her uygulama şunları bildirir:

- **stdio günlükleri** → arka plan servisinin günlük toplama servisi tarafından alınır.
- **Süreç metrikleri** arka plan servisi tarafından örneklenir. Çalışan örnekleri, kimliği doğrulanmış çoğaltma giden kutusu (replication outbox) üzerinden denetleyiciye ulaşır.
- **Sağlık yoklamaları (Health probes)** → arka plan servisinin sağlık zamanlayıcısı tarafından çekilir.
- **Hazır / kapanış** → fork kanalı üzerinde IPC el sıkışması (handshake).

Orkestratör her fork'u otomatik olarak enstrümante eder, bu nedenle bu
sinyaller kendiliğinden iletilir — uygulamaların `titan-health` / `titan-metrics`
modüllerini yüklemek dışında açıkça bir bağlantı kurması gerekmez.

## Hata kurtarma {#failure-recovery}

| Belirti                            | Orkestratör yanıtı                                             |
| ---------------------------------- | -------------------------------------------------------------- |
| Alt süreç sıfır dışı kodla sonlanır | Yeniden başlatma politikasını uygula; geri çekilme (backoff) uygula; `restarts++` değerini kalıcı olarak kaydet |
| Alt süreç hazır el sıkışmasında zaman aşımına uğrar | Başlatma hatası olarak değerlendir; geri çekilme uygula; `maxRestarts` değerine kadar yeniden dene |
| Container kimlik uyuşmazlığı       | Hatayı yüzeye çıkar; uygulamayı `crashed` olarak işaretle; otomatik yeniden deneme yapma |
| TS derleme hatası                  | Hatayı yüzeye çıkar; geliştirme modundaysa izleyici bir sonraki kayıtta yeniden dener |
| Bootstrap modülü bulunamadı        | `crashed` olarak işaretle; yükleyiciden gelen hatayı yüzeye çıkar |
| Temizleyici sahipsiz süreç bulur   | Sahipsiz sürece `SIGKILL` gönder; günlüğe kaydet               |

## Kaçınılması gereken yaklaşımlar {#anti-patterns}

- **Klasik modda çok sayıda `@Module` içeren tek bir devasa bootstrap.**
  Her şeyi tek bir süreçte yükler. Her sorumluluk için ayrı süreç kullanan
  modül-çalışan modunu tercih edin.
- **Çökmüş bir uygulamayı kaldırmak için arka plan servisi durum veritabanına müdahale etmek.**
  Etkilenen uygulamayı yönetmek için `omnitron stop project/stack/app` komutunu kullanın.
- **Üretim ortamında dosya izleyicisi kullanmak.** CPU israfına yol açar ve
  bir yapılandırma gönderiminde üretim ortamını yanlışlıkla sıcak yeniden yükleme
  riski taşır. Üretim ekosistemleri yığın veya uygulama girdisinde `watch: false`
  ayarlamalıdır (veya arka plan servisini `omnitron up --no-watch` / `OMNITRON_NO_WATCH=1` ile başlatmalıdır).
- **Döngüsel topoloji bildirimleri.** Bağımlılık çözümleyicisi
  döngüleri tespit eder ve başlatmayı reddeder. Döngüyü kırmak için yeniden düzenleyin
  (genellikle her iki tarafın da içe aktardığı paylaşılan bir arayüz modülü eklemek yeterli olur).
- **Tek bir uygulamada klasik ve çalışan modunu karıştırmak.** Birini seçin.
  Orkestratör her iki modu yan yana çalıştırabilir, ancak yalnızca farklı
  uygulamalar arasında — tek bir uygulama içinde mod geneldir.

## Durdurma onayları {#stop-acknowledgements}

Bir uygulama, yalnızca gözetimcisi, klasik süreç grubu ve topoloji havuzları
sonlanmayı onayladıktan sonra `stopped` olarak işaretlenir. Başarısız olan havuzlar
kurtarma için tanıtıcılarını (handle) korur. Klasik başlatıcı Titan'ın süreç
sonlandırma yardımcısını kullanır; gönderilen bir sinyal veya süresi dolan bir
bekleme başarılı bir durdurma sayılmaz.

Altyapı sökümü (teardown), başarısız olan konteynerleri bildirir ve kaldırma
işlemi başarılı olana kadar yığın sahipliğini ve port rezervasyonlarını korur.
Xec Docker bağdaştırıcısı bir adı değişmez (immutable) bir konteyner kimliğine
çözümler ve kaldırma sonrasında yokluğunu doğrular. Değiştirilmiş bir ad,
erişilemeyen bir arka plan servisi veya reddedilen bir istek açık bir hata olarak değerlendirilir.

Xec Docker bağdaştırıcısı, istenen durdurma ek süresini (grace period) korur ve
aktarım onayı için zaman tanır. Süre dolarsa sonuç belirsizdir. Yeniden denemeden
veya durumu üst seviyeye taşımadan önce konteyneri orijinal kimliğiyle inceleyin.

RPC servisinin geri çekilmesi onayın bir parçasıdır. Başarısız geri çekme, süreç
sonlandırma işlemi devam ederken yeniden deneme için yönlendiricisini (router) korur.
Yok edilen havuzlar geç arka plan başlatmalarını reddeder; yok etme işlemi nihaidir.

Sahip, proje/yığın başına FULL dayanıklılığa (durability) sahip bir SQLite çiti (fence)
saklar. Bu çit, durdurmayı tam tanıtıcı nesillerine (handle generation) ve bir işlem
kimliğine bağlar. Otomatik devam ettirme (resume), kasıtlı bir durdurmayı temizleyemez.
Denetleyici/düğüm makbuzları, dağıtım önkoşulları ve kalan tahsis sınırları için
[onaylanmış yığın durdurmaları](./projects.md#confirmed-stack-stops) bölümüne bakın.

## Ayrıca bakınız {#see-also}

- [Arka Plan Servisi (Daemon)](./daemon.md) — orkestratörü neyin çağırdığı
- [Mimari](./architecture.md) — orkestratörün sistemdeki yeri
- [titan-pm](../titan/modules/pm.mdx) — orkestratörün üzerine inşa edildiği
  süreç yöneticisi
- [Servis referansı](./services-reference.md) — `OmnitronDaemon.exec`
  servis yönlendiricisi üzerinden yönlendirilir
- [CLI](./cli.md) — `start`, `stop`, `reload`, `restart`, `scale`
