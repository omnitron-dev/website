---
sidebar_position: 4
id: "tr/omnitron/daemon"
slug: "/tr/docs/omnitron/daemon"
title: "Arka Plan Süreci (Daemon)"
description: "Uzun süreli çalışan denetleyici — yaşam döngüsü, durumu ve RPC yüzeyi."
locale: "tr"
canonicalId: "omnitron/daemon"
canonicalSha256: "a21a76ec61fea635"
---

# Arka Plan Süreci (Daemon) {#daemon}

Arka uç (backend), CLI, Console ve ağ yapısına (mesh) hizmet verir. Varsayılan
bağlı (coupled) modda uygulama süreçlerinin sahipliğini de üstlenir. İsteğe
bağlı yerleşik yürütme (resident execution) modu ise bu süreçleri ayrı bir sahip
altında tutar; böylece arka uç, uygulamalar yeniden başlatılmadan
değiştirilebilir. İlk bakım penceresi, desteklenen ortamlar, yapıt doğrulaması
ve kurtarma işlemleri için [arka uç değişimi](./backend-handoff.md) belgesine
bakın.

Aşağıdaki yaşam döngüsü bağlı modu açıklar. Yerleşik modda arka ucun
sonlandırılması sahip süreci korur; açıkça yapılan bir kapatma işlemi ise
uygulamaları yine de durdurur.

`src/daemon/` dizinine göre doğrulanmıştır:

:::filetree{title="daemon/"}
- `daemon.ts` — ana daemon sınıfı
- `daemon.rpc-service.ts` — Netron yönlü servis
- `daemon.module.ts` — Titan modül bağlantıları
- `daemon-client.ts` — Tipli RPC istemcisi (CLI tarafından kullanılır)
- `daemon-entry.ts` — Bağımsız giriş noktası
- `daemon-scheduler.ts` — Periyodik görev zamanlayıcısı
- `pid-manager.ts` — PID dosya kilidi ve canlılık taraması
- `daemon-state-store.service.ts` — İşlemsel (transactional) SQLite durum depolaması
- `state-store.ts` — Uygulama anlık görüntüleri ve yürütme niyeti
- `execution-owner.ts` — Bağımsız uygulama sahibi
- `backend-supervisor.ts` — Arka uç koruyucusu
- `backend-upgrade.ts` — Doğrulanmış arka uç devri
:::

## Yaşam döngüsü {#lifecycle}

```mermaid
sequenceDiagram
  participant Init as omnitron up
  participant PM as PID manager
  participant SS as State store
  participant N as Netron bus
  participant SVC as RPC services
  participant Orch as Orchestrator
  participant Apps

  Init->>PM: acquire ~/.omnitron/daemon.pid
  alt lock held by live process
    PM-->>Init: error — already running
    Init->>Init: exit 1
  end
  Init->>SS: open durable state and project registry
  Init->>Init: register cleanup before signal handlers
  Init->>N: bind Unix socket + [TCP / HTTP]
  Init->>SVC: register all services
  Init->>Orch: read registered projects and enabled stacks
  loop per enabled stack
    Orch->>Apps: resume selected release or development configuration
  end
  Init-->>Init: ready
  Note over Init: serve indefinitely
  Note over Init: SIGTERM
  Init->>Init: cancel remaining startup steps, join in-flight work
  Init->>Orch: stopAll (coupled mode)
  Init->>SS: persist final state
  Init->>PM: release lock
  Init->>Init: exit 0
```

## Başlatma ve düğüm tanılaması {#startup-and-node-diagnostics}

Bir master düğüm, Titan sağlayıcıları (providers) erken olarak başlatmadan önce
kontrol düzlemi (control-plane) veritabanını hazırlar. Ön plandaki CLI,
ayrılmış (detached) CLI ve yerel denetim bu yolu paylaşır. Yapılandırılmış bir
`OMNITRON_DATABASE_URL`, yerel bir PostgreSQL konteyneri oluşturmadan sağlanan
veritabanını kullanır. `--no-infra` seçeneği Docker kaynak sağlamasını
(provisioning) atlar, ancak master şemasını yine de paylaşılan Kysera taşıma
(migration) çalıştırıcısı aracılığıyla ilklendirir. Bir slave düğüm ise kendi
SQLite yaşam döngüsünü korur ve PostgreSQL'e bağlanmaz.

Arka uç devri (handoff) sırasında bu aşama yalnızca şema uyumluluğunu doğrular;
kaynak sağlama veya taşıma işlemi yapmaz. Veritabanı veya taşıma hataları,
yerleşik sahip (resident owner) devralınmadan ya da dinleyiciler yayınlanmadan
önce başlatmayı durdurur ve somut nedeni önyükleme tanılamasında (boot
diagnostic) saklar. Bir arka ucu değiştirmeden önce şema değişikliklerini
hazırlayın.

`omnitron up` ayrılmış bir daemon başlatır ve hem alt süreç (child-process) hem
de IPC olay döngüsü (event-loop) referanslarını serbest bırakır. CLI, hazırlık
kontrollerinin ardından çıkış yaparken daemon çalışmaya devam eder. RPC
kullanılabilir hale gelmeden önceki hatalar da dahil olmak üzere başlatma
stderr çıktısı, komut tarafından raporlanan önyükleme günlüğüne eklenir.

Nodes API, kayıtlı her düğüm için `getNodeDaemonStatus`, `getNodeDaemonHealth`
ve `getNodeDaemonMetrics` uç noktalarını sunar. Yerel istekler CLI ile aynı
canlı daemon okuyucularını kullanır; uzak istekler ise kimliği doğrulanmış ağ
yapısını (mesh) kullanır. `reachable: false` durumu başarısızlık nedenini içerir
ve yanıt döndürmez. Bu bir sağlık hükmü değildir ve uzak bir başarısızlık hiçbir
zaman yerel düğümün verilerine geri dönüş (fallback) yapmaz.

### Başlatma sırasında kapatma {#shutdown-during-startup}

Daemon, Titan kendi sinyal işleyicilerini kurmadan önce temizleme (cleanup)
işlemini kaydeder. Başlatma sırasında `SIGTERM` veya `SIGINT` sinyali gelirse,
yeni başlatma aşamalarını ve etkinleştirilmiş yığınları (stacks) başlatmayı
durdurur. Titan'ın ilk kapatma görevi, temizleme işlemi kaynaklarını kapatmadan
önce mevcut başlatma işleminin ve devam eden herhangi bir sağlık monitörü
başlatma veya yeniden başlatma işleminin tamamlanmasını bekler. Mevcut Titan
kapatma zaman aşımı yine geçerlidir: tamamlanamayan bir işlem, başarılı bir
temizleme olarak değil, kapatma hatası olarak raporlanır.

Kesintiye uğramış bir başlatma `daemon.started` olayını veya yedek bir arka ucun
hazır olduğunu duyurmaz. Kapatma beklenirken gerçek bir işlem başarısız olduysa
başlatma tanılaması hata olarak kalır. Yalnızca arka ucu sonlandığında yerleşik
bir sahibin uygulamaları çalışmaya devam eder; açıkça çalıştırılan `omnitron
down` ise yine de uygulamaların kapatılmasını ister. Olay döngüsü izleme ve
yeniden yükleme sinyal işleyicisi arka uçla birlikte sonlandırılır.

## PID yöneticisi — `pid-manager.ts` {#pid-manager--pid-managerts}

`~/.omnitron/daemon.pid` daemon kilit dosyasının sahibidir. Sorumlulukları:

- Önyüklemede **edinme (Acquire)**: `process.pid` değerini özel açma (exclusive
  open) ile dosyaya yazar. Dosya mevcutsa ve içindeki PID hâlâ canlıysa işlemi
  iptal eder.
- **İmza doğrulaması.** PID dosyası `${process.pid}\n${process.argv[1]}\n`
  bilgisini (PID ve giriş noktası betik yolu, `PidManager.currentSignature()`)
  kaydeder. Çalışan bir sürece sinyal göndermeden (`SIGTERM`/`SIGKILL`) önce
  `PidManager`, sürecin canlı işletim sistemi yaşam süresini
  (`readProcessLifetime(pid)`) doğrular; böylece yeniden kullanılmış bir PID'e
  yanlışlıkla sinyal gönderilmez.
- **İsteğe bağlı eski kilit temizliği.** `cleanupStale(socketPath)` isteğe
  bağlı olarak (örneğin `omnitron up` ve `awaitExit` sırasında) canlılığı ve
  soket erişilebilirliğini kontrol eder; önceki sahibi kilidi serbest bırakmadan
  çökmüşse kilidi geri alır.
- `SIGTERM` / `SIGINT` / normal çıkış durumlarında kilidi **serbest bırakma
  (Release)**.

`omnitron up` "daemon already running" bildirdiğinde tetiklenen kontrol budur.

## Durum deposu — `state-store.ts` {#state-store--state-storets}

Daemon niyetini, daemon'un diğer durum yüzeyleriyle (PID kilidi, proje kayıt
defteri, düğüm kayıt defteri, yedekleme dizini) aynı konumda bulunan **SQLite
tabanlı** bir anahtar/değer satırında (`DaemonStateStore`, `state_kv` anahtarı
`orchestrator:persisted-state`) kalıcı hale getirir. SQLite WAL modu işlemleri
(transactions), eski `fsync` + atomik yeniden adlandırma JSON yönteminin
önlemeye çalıştığı yarım yazma (torn-write) riskini ortadan kaldırır. Yazma
işlemleri dahili bir promise zinciri üzerinden sıralanır; böylece art arda
yapılan `save()` çağrıları hiçbir zaman iç içe geçmez. Çağırıcılar senkron bir
API kullanır ve gerçek yazma işlemi arka planda beklenir.

Kalıcı hale getirilen her uygulama kaydı `name`, `pid`, `status`, `mode`
(`classic` | `bootstrap`), `startedAt`, `restarts` ve `port` alanlarını tutar:

| Mod         | Ne zaman                                                       | Düzen                                                   |
| ----------- | -------------------------------------------------------------- | ------------------------------------------------------- |
| `classic`   | Uygulama klasik başlatıcı (tek fork) üzerinden başlatıldığında | Uygulama başına bir PID + durum                         |
| `bootstrap` | Uygulama PM denetleyicisi (süreç başına) üzerinden başlatıldığında | Süreç başına PID + durum; üst uygulama bunları birleştirir |

**Eski sürümden geçiş.** SQLite tabanlı kodun ilk önyüklemesinde, eski bir
`~/.omnitron/state.json` dosyası varsa bir kez okunur, SQLite satırına taşınır
ve dosya bağlantısı kaldırılır. Bundan sonra JSON dosyası bir daha oluşturulmaz.

Durum her durum geçişinde (başlatma, durdurma, çökme, yeniden başlatma) kalıcı
hale getirilir. Daemon'un kendisinin çökmesi satırı tutarlı bir durumda bırakır
— bir sonraki önyüklemede daemon durumu yeniden yükler ve çalışmakta olan ne
varsa tekrar başlatır.

### Dosya izinleri ve SQLite kilitleri {#file-permissions-and-sqlite-locks}

Durum, kurtarma sertifikaları ve günlük kaydı (log journal), POSIX
sistemlerinde yalnızca sahibe özel dizinler (`0700`) ve dosyalar (`0600`)
kullanır. Açık bir SQLite veritabanı üzerindeki izin kontrolleri, başka bir
dosya tanımlayıcısı açmadan veya kapatmadan meta verileri inceler. Aynı inode
için herhangi bir tanımlayıcının kapatılması, tanımlayıcı yalnızca izinleri
sıkılaştırmak amacıyla açılmış olsa bile sürecin SQLite kilitlerini iptal
edebilir ([SQLite kilitleme kılavuzu](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)).

Mevcut izinlerin onarılması gerekiyorsa Omnitron, sembolik bağlantıları takip
etmeyen (no-follow) ve sahip kontrolü yapan işlemi ayrı, kısa ömürlü bir Node
sürecinde gerçekleştirir ve sonucu doğrular. Halihazırda özel (private) olan
veritabanları için alt süreç gerekmez. Sembolik bağlantılar ve ek sabit
bağlantılar (hard links) reddedilir. Eşdeğer Windows koruması işletim sistemi
ACL'lerine bağlıdır; POSIX modları Windows erişim denetimi sağlamaz.

Canlı veritabanları için SQLite'ın çevrimiçi yedekleme (online backup) API'sini
kullanın. Canlı bir veritabanının WAL/SHM dosyalarını kopyalamayın,
değiştirmeyin veya silmeyin. Bellekte tutulan bir kurtarma durumu etkinleştirme
için yeterli kanıt değildir: şema geçişleri, çalışan arka ucu ve sahibi
tanımlayan güncel, kalıcı olarak okunabilir bir sertifika gerektirir. `pnpm
--filter @omnitron-dev/omnitron test:private-storage` komutu derlenmiş çalışma
zamanına karşı süreçler arası yazıcı dışlamasını, tekrarlanan okuyucuları,
işlenmiş (committed) görünürlüğü ve dosya izinlerini denetler; CI derlemesi
değişiklikleri kabul etmeden önce bu testi çalıştırır. [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs)
kullanan güvenilir toplu zamanlayıcılar, aynı `0700`/`0600` tek bağlantı
değişmezlerine ek olarak SQLite savunma modunu (`enableDefensive`) uygular.

## Daemon zamanlayıcısı — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

`titan-scheduler` üzerine kaydedilen ve daemon'un yaşam döngüsüne bağlı küçük
bir periyodik görev kümesidir. `registerDaemonJobs()` şunları bağlar:

| Görev                | Sıklık                                           | Notlar                                                                                                                                                  |
| -------------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `metrics-collection` | `monitoring.metrics.interval` (varsayılan 5 sn)  | Uygulama durumunu yoklar, `titan-metrics` üzerinden kaydeder (sanal `storageRoots` içeren yönetilen master'larda [`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection) tarafından denetlenir) |
| `log-rotation`       | 60 sn                                            | `LogManager.checkRotation`                                                                                                                              |
| `session-cleanup`    | 5 dk                                             | Yalnızca master (kimlik doğrulama servisi / PG gerektirir)                                                                                              |
| `alert-evaluation`   | `monitoring.healthCheck.interval` (varsayılan 15 sn) | Master ve slave (kabul anında hemen çalışır, ardından `healthCheckInterval` aralığıyla devam eder)                                                    |
| `fleet-heartbeat`    | `monitoring.healthCheck.interval` (varsayılan 15 sn) | Yalnızca master (PG gerektirir)                                                                                                                         |

Kimlik doğrulama / uyarı / filo servislerinin bağlı olmadığı bağımsız tek
düğümlü bir kurulumda yalnızca master'a özgü görevler atlanır.

## Daemon yapılandırması {#daemon-configuration}

Daemon'ın kendi yapılandırması (proje / ekosistem yapılandırması değil)
`DEFAULT_DAEMON_CONFIG` nesnesinde bulunur — çoğu operatör buna hiç
dokunmaz. Değerler:

| Alan                                 | Varsayılan                                      |
| ------------------------------------ | ----------------------------------------------- |
| `socketPath`                         | `~/.omnitron/daemon.sock`                       |
| `port` (TCP)                         | `9700`                                          |
| `host` (TCP)                         | `127.0.0.1`                                       |
| `httpPort`                           | `9800`                                          |
| `pidFile`                            | `~/.omnitron/daemon.pid`                        |
| `stateFile`                          | `~/.omnitron/state.json`                        |
| `logDir`                             | `~/.omnitron/logs`                              |
| `role`                               | `master`                                        |
| `cluster.enabled`                    | `false`                                         |
| `cluster.discovery`                  | `postgres`                                      |
| `cluster.clusterId`                  | `'default'`                                     |
| `cluster.leaseTtlMs`                 | `15 000 ms`                                     |
| `cluster.heartbeatInterval`          | `2 000 ms`                                      |
| `secrets.provider`                   | `file` (SQLite `daemon-state.db` içindeki canlı kasa) |
| `secrets.path`                       | `~/.omnitron/secrets.enc` (eski içe aktarma yolu) |
| `healthMonitor.intervalMs`           | `60 000` (1/dk)                                 |
| `healthMonitor.concurrency`          | `20`                                            |
| `healthMonitor.offlineTimeoutMs`     | `90 000`                                        |
| `healthMonitor.startupTimeoutMs`     | `120 000`                                       |
| `healthMonitor.pingEnabled`          | `true` (`pingTimeout` `5 000`, `sshTimeout` `10 000`, `omnitronCheckTimeout` `15 000`) |
| `healthMonitor.retentionDays`        | `90` (çalışma süresi geçmişi)                   |
| `healthMonitor.uptimeIntervalMs`     | `86 400 000` (çubuk segmenti başına 24 sa)      |

`omnitron up` üzerindeki CLI bayrakları veya daemon yapılandırma
dosyası aracılığıyla geçersiz kılın (ileri düzey — proje ekosistem
yapılandırmasının bir parçası değildir).

### Console istek sınırları {#console-request-limits}

Daemon, HTTP ve WebSocket arasında tek bir Netron sınırlayıcı paylaşır. Daemon ayarlarında `requestRateLimit` değerini yapılandırın. Varsayılan değerleri, 60 saniyelik pencere başına istemci başına 3.000 istek ve toplam 6.000 istektir. Aktarım protokolü değiştirmek veya başka bir sekme açmak aynı kotayı tüketir. Eski `httpRateLimit` ayarı her iki dinleyiciyi de kapsar. Her iki ayar da mevcutsa `requestRateLimit` önceliklidir.

Console ağ geçidi, HTTP ve WebSocket üzerinde `X-Forwarded-For` ve `X-Real-IP` başlıklarının üzerine yazar. Varsayılan `trustProxy: false` ile aynı proxy arkasındaki istemciler, o proxy'nin soket adresi kotasını paylaşır. `trustProxy: true` ayarını yalnızca yukarı akış dinleyicilerine erişim o güvenilir proxy ile sınırlandırıldığında etkinleştirin. Yerel yönetimsel Unix soketinin kendi işletim sistemi erişim sınırı vardır. [Netron istek bütçeleri](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## RPC yüzeyi — `OmnitronDaemon` servisi {#rpc-surface--omnitrondaemon-service}

Daemon, Netron veri yoluna `@Service({ name: 'OmnitronDaemon' })`
kaydını yapar.
[`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/src/daemon/daemon.rpc-service.ts) dosyasından doğrulanmıştır.

Daemon, her istek için şu rolleri kontrol eder:

| Rol          | Üyeler                               | Metotlar                                                                |
| ------------ | ------------------------------------ | ----------------------------------------------------------------------- |
| Kontrol düzlemi okuma | `viewer`, `operator`, `admin`, kimliği doğrulanmış `service_role` | `list`, `getApp`, `status`, `getMetrics`, `getHealth`, `getLogs`, `inspect`, `inspectInstalledArtifacts`, `getDependencyGraph`, `getWatchStatus`, `inspectSourceWatch` |
| Kontrol düzlemi işlemi | `operator`, `admin`, kimliği doğrulanmış `service_role` | `getEnv` (sansürlenmiş değerler), `attestApplicationOwner` |
| `operator`   | `operator`, `admin`                  | `startApp`, `startAll`, `stopApp`, `stopAll`, `restartApp`, `restartAfterChange`, `restartAll`, `reloadApp`, `scale`, `enableWatch`, `disableWatch`, `suspendSourceWatch`, `resumeSourceWatch` |
| `admin`      | yalnızca `admin`                     | `shutdown`, `reloadConfig`, `setMetricsEnabled`, `exec`, `revealEnv` |
| anonim       | soket erişimi olan herkes            | `ping` (allowAnonymous) |

### Amaçlarına göre metotlar {#methods-by-intent}

#### Uygulama yaşam döngüsü (`operator`) {#app-lifecycle-operator}

| Metot                                                           | Dönüş değeri                     |
| --------------------------------------------------------------- | -------------------------------- |
| `startApp({ name })`                                            | `ProcessInfoDto`                 |
| `startAll()`                                                    | `ProcessInfoDto[]`               |
| `stopApp({ name, force?, timeout? })`                           | `{ success: boolean }`           |
| `stopAll({ force? })`                                           | `{ count: number }`              |
| `restartApp({ name })`                                          | `ProcessInfoDto`                 |
| `restartAfterChange({ name, generation, definitionRevision })`   | `SourceRefreshReceipt`           |
| `restartAll()`                                                  | `ProcessInfoDto[]`               |
| `reloadApp({ name })`                                           | `ProcessInfoDto`                 |
| `scale({ name, process, instances })`                           | `ProcessInfoDto`                 |

`scale`, açıkça tanımlanmış bir havuz süreci ve pozitif bir güvenli tam sayı gerektirir.
Mevcut `ProcessInfoDto` nesnesini döndürür; seçilen havuzun gözlemlenen
`instances` ve değişmemiş `declaredInstances` değerleri için `processes` alanını okuyun.
Yeniden boyutlandırma yeniden başlatmaya kadar sürer ve otomatik ölçeklendirmeyi etkin bırakır.
Sahip, havuzun yapılandırılmış sınırlarını uygular ve `processPoolResize@1` yeteneğini
duyurmalıdır; daha eski bir sahip değişiklik yapılmadan önce isteği reddeder. Bu isteğe
bağlı yetenek, sahip değişmeden kaldığında arka uç güncellemesini engellemez.

`restartAfterChange`, SDK izleme modu tarafından kullanılan otomatik kaynak yenileme
işlemidir. `getWatchStatus()` içinde gözlemlenen kanonik uygulama adını, nesil
değerini ve bildirim revizyonunu sağlayın. Yürütme sahibi `sourceRefresh@1`
yeteneğini duyurmalıdır; yeniden başlatmadan önce bayat bağlamaları, devre dışı bırakılmış
izlemeyi ve sabitlenmiş sürüm uygulamalarını reddeder. Yanıt, sahibin tam
`SourceRefreshReceipt` nesnesidir: `{ process, source }`. `process` yeni bir çevrimiçi
nesli onaylar; `source` ise `name`, `directory` ve `definitionRevision` alanlarıyla
aynı nesli taşır. Daha sonra yapılan bir envanter okuması bu onayın yerine
kullanılmamalıdır. Tek başına başarılı bir derleme, uygulamanın onu yüklediğini kanıtlamaz.
Uygulama sağlık yoklamaları yenileme makbuzundan ayrı kalır.

#### İnceleme (`viewer`) {#inspection-viewer}

| Metot                                                           | Dönüş değeri                     |
| --------------------------------------------------------------- | -------------------------------- |
| `list()`                                                        | `ProcessInfoDto[]`               |
| `getApp({ name })`                                              | `ProcessInfoDto`                 |
| `status()`                                                      | `DaemonStatusDto`                |
| `getMetrics({ name? })`                                         | `AggregatedMetricsDto`           |
| `getHealth({ name? })`                                          | `AggregatedHealthDto` (uygulama bazlı girdiler isteğe bağlı `observedAt` içerir) |
| `getLogs({ name?, lines? })`                                    | `LogEntryDto[]`                  |
| `inspect({ name })`                                             | `AppDiagnosticsDto`              |
| `inspectInstalledArtifacts({ names })`                          | Uygulama başına kurulu yapıt kanıtı |
| `getDependencyGraph({ name })`                                  | Grafik nesnesi                   |
| `inspectSourceWatch({ name })`                                  | Uygulamanın mevcut kaynak gözlemi ve son sahip makbuzu |
| `getWatchStatus()`                                              | `{ enabled, watching, apps: WatchedApplication[] }` |

#### Sahip ve ortam incelemesi {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })`, gözlemlenen
sahibin temiz derleme damgasını döndürür. Düğüm, etkin denetleyici kirasını kontrol
eder. Eski bir sahip için, kirayı tekrar kontrol etmeden önce denetlenen süreci
ve mühürlü çalışma zamanını doğrular. Normal durum yoklaması disk taraması yapmaz.
Bkz. [uygulama sürümü kabulü](./releases.md#build-and-inspect).

`getEnv({ name })`, sansürlenmiş ortam değerlerini döndürür. `revealEnv({ name })`
yönetici yetkisi gerektirir ve açık değerleri yalnızca denetim veritabanı yazma işlemini
onayladıktan sonra paylaşır. Denetim depolaması olmayan bir düğüm yine de sansürlenmiş
değerleri döndürebilir.

#### İzleme denetimi (`operator`) {#watch-control-operator}

| Metot                                                           | Dönüş değeri                     |
| --------------------------------------------------------------- | -------------------------------- |
| `enableWatch({ apps? })`                                        | `{ watching: WatchedApplication[] }` |
| `suspendSourceWatch`                                            | Tek bir uygulama için gözlemi bekletir ve makbuzunu döndürür |
| `resumeSourceWatch`                                             | Bu makbuzla tanımlanan kaydı geri yükler |
| `disableWatch()`                                                | `{ success: boolean }`           |

#### Yönetim (`admin`) {#admin-admin}

| Metot                                                           | Dönüş değeri                     |
| --------------------------------------------------------------- | -------------------------------- |
| `shutdown({ force? })`                                          | `{ success: boolean }`           |
| `reloadConfig()`                                                | `{ success: boolean }`           |
| `setMetricsEnabled({ name?, enabled })`                         | `{ success: boolean }`           |

#### Kalp atışı (anonim) {#heartbeat-anonymous}

| Metot                                                           | Dönüş değeri                     |
| --------------------------------------------------------------- | -------------------------------- |
| `ping()`                                                        | `{ uptime, version, pid }`       |

#### RPC altyapısı (`admin`) {#rpc-plumbing-admin}

| Metot                                                           | Dönüş değeri                     |
| --------------------------------------------------------------- | -------------------------------- |
| `exec({ name, service, method, args })`                         | `unknown` (çağrılan metot ne döndürürse) |

`omnitron exec api users findById u_42` komutunun yönlendirildiği yer
`exec` metodudur. **Yönetici yetkisiyle sınırlandırılmıştır** — yönetilen bir
uygulamada rastgele metotlar çağırmak ayrıcalıklı bir işlemdir.

## Kimlik doğrulama akışı {#auth-flow}

Kimlik doğrulama, aktarım katmanları arasında bilinçli olarak ayrılmıştır:

```mermaid
flowchart LR
  CLI[CLI command]
  Webapp[Webapp]
  Remote[Remote daemon]

  CLI -- Unix socket<br/>OS-level identity --> AuthBypass[implicit admin]
  Webapp -- HTTP + JWT --> JWT
  Remote -- TCP + JWT --> JWT

  JWT[Verify JWT<br/>read roles]
  JWT --> RoleCheck{Role enough<br/>for method?}
  RoleCheck -- yes --> Invoke[Run method]
  RoleCheck -- no --> Reject[403 / FORBIDDEN]
```

Unix soketi kimlik doğrulama atlaması **bilinçlidir**: `0o600` dosya modu,
yalnızca daemon'ın UID'sinin onu açabileceği anlamına gelir. İşletim sistemi
sokete yazmanıza güveniyorsa daemon da isteğe güvenir. TCP ve HTTP her zaman
JWT gerektirir.

## Daemon istemcisi — `daemon-client.ts` {#daemon-client--daemon-clientts}

Operatör API'si, tiplendirilmiş yerel istemciyi
`@omnitron-dev/omnitron/operations` üzerinden dışa açar. Daemon sahibinin Unix
soketine bağlanır ve yerel CLI ile aynı yetkiye sahiptir. Bunu tarayıcı kodunda
değil, operatör ana makinesinde tutun.

```typescript
import { createDaemonClient } from '@omnitron-dev/omnitron/operations';

const client = createDaemonClient();
try {
  await client.ping();
  await client.startApp({ name: 'api' });
  const metrics = await client.getMetrics({ name: 'api' });
  console.log(metrics);
} finally {
  await client.disconnect();
}
```

Yerel ve filo TCP istemcileri bağlantı yaşam süresi yönetimini paylaşır. Eşzamanlı
çağrılar tek bir bağlantı denemesini paylaşır; elde tutulan servis tutamaçları
arka uç değişimi sonrasında yeniden bağlanır. Bağlantı kurma, erişilebilirlik ve
sonlandırma işlemleri ayrı sınırlara sahiptir. İletim sırasında kaybolan bir
yanıt, çağrıyı yeniden oynatmadan reddeder.
`@omnitron-dev/omnitron/operations` ayrıca ana makine otomasyonu, statik varlık
doğrulaması ve yetenek kontrolleri için `LONG_REQUEST_TIMEOUT`,
`assertExecutionCapabilities`, `PLATFORM_PROBE`, `parsePlatformProbe`,
`planProvisioning`, `summariseProvisioning`, `compileCustomRoutes` ve
`verifyLocalAssets` (`LocalAssetProof`) öğelerini dışa aktarır. Arka uç
değişimleri boyunca bir istemciyi elde tutan bir uygulamayı yükseltmeden önce
[uzun ömürlü RPC istemcileri](./backend-handoff.md#long-lived-rpc-clients)
bölümüne bakın.

## Otomatik yeniden başlatma ve geri çekilme {#auto-restart-and-backoff}

Uygulamalar ekosistemin `supervision` ayarlarını devralır. Bunları tek bir
uygulama için `apps[].restartPolicy` ile geçersiz kılabilirsiniz. Varsayılan
olarak, kayan 60 saniyelik bir pencerede en fazla beş otomatik yeniden başlatma
başlayabilir. İlk yeniden deneme 1 sn bekler. Aynı penceredeki sonraki yeniden
denemeler, 30 sn'ye kadar üstel geri çekilme kullanır.
Otomatik yeniden denemeleri devre dışı bırakmak için uygulamanın yeniden
başlatma politikasında `maxRestarts: 0` veya `enabled: false` ayarlayın.

Klasik bir betik yeniden deneme hakkını tüketir ve tekrar başarısız olursa,
sahibi onu `crashed` olarak işaretler, `app:escalated` olayını yayınlar ve yeni
bir bütçeyle tekrar denemeden önce on dakika bekler. Titan tarafından denetlenen
alt süreçler için tükenen bir bütçe, söz konusu alt sürecin otomatik
kurtarılmasını sonlandırır. Kritik bir alt süreç hatası denetleyicisine
yükseltilir.

Bekleyen başlatmayı iptal etmek için geri çekilme veya soğuma süresi sırasında
`omnitron stop <app>` komutunu kullanın. Yeni bir başlatma istenene kadar
uygulama durdurulmuş olarak kalır. Hazır olduğunuzda `omnitron start <app>`
çalıştırın. Durdurulmuş bir yığın için, uygulamalarını birlikte geri yüklemek
üzere `omnitron stack start <project> <stack>` kullanın.

## Hata senaryoları {#failure-scenarios}

| Senaryo                                   | Daemon ne yapar                                                   |
| ----------------------------------------- | ----------------------------------------------------------------- |
| Klasik uygulama istenen bir durdurma sırasında çıkış yapar | Uygulamayı durdurulmuş olarak işaretler            |
| Klasik uygulama beklenmedik şekilde çıkış yapar | Çıkışı kaydeder ve yapılandırılan yeniden başlatma politikasını uygular |
| Alt süreç askıda kalır (heartbeat yok)    | Sağlık yoklaması başarısız olur; ek sürenin ardından yeniden başlatır |
| Daemon'ın kendisi çöker                    | systemd / launchd yeniden başlatır; kalıcı SQLite durumu yeniden yüklenir |
| Kilit dosyasındaki PID canlı ancak daemon askıda | `omnitron kill` kilidi zorla kaldırır                      |
| İki `omnitron up` yarışa girer            | İkincisi PID kilidini kaybeder; hatayla çıkış yapar              |
| Durumu kalıcı hale getirirken depolama hatası | Hata düzeyinde günlük kaydı yazar; bellek içi durum devam eder; sonraki boşaltmada yeniden dener |
| Disk dolu                                 | Durum kalıcılaştırma + günlükler açıkça hata vererek başarısız olur |
| Küme bölünmesi (cluster.enabled)          | Bölünmüş denetleyici PostgreSQL kira yetkisini kaybeder ve takipçi rolüne düşürülür; çalışanlar çitlenmemiş veya eski dönem (stale-epoch) işlemlerini reddeder (bkz. [Küme yük devretmesi](./cluster.md#connectivity-loss-and-database-failover)) |

## İşletim el kitabı {#operating-runbook}

| Amaç                                  | Komut                                            |
| ------------------------------------- | ------------------------------------------------ |
| Daemon çalışıyor mu?                  | `omnitron ping`                                  |
| Şu anda neler çalışıyor?              | `omnitron status` / `omnitron --json status`     |
| Zorla kapatma                         | `omnitron down` (düzgün kapatma) veya `omnitron kill` (zorla kapatma) |
| Değiştirilmiş daemon başlatma politikasını uygula | Bir [arka uç devri](./backend-handoff.md) hazırlayıp gözden geçirin veya yeniden başlatma planlayın |
| Kilit sahibini gör                    | `cat ~/.omnitron/daemon.pid`                     |
| Değiştirme/kurtarma durumunu incele   | `omnitron backend status`                        |

Bir süreci sıfırlamak için `daemon-state.db` dosyasını silmeyin: bu dosya proje
ve düğüm kayıtlarını, şifreli gizli anahtar kasasını (`state_kv`), yürütme
niyetini ve yedekleme dizinini tutar (eski bir `secrets.enc` dosyası varsa ilk
yüklemede `daemon-state.db` içine aktarılır ve kaldırılır). Bu depoları
yalnızca gözden geçirilmiş bir veri kaybı ve geri alma planıyla doğrulanmış bir
yedekten kurtarın. Süreç değişiklikleri için normal uygulama ve yığın yaşam
döngüsü komutlarını kullanın.

## Anti-desenler {#anti-patterns}

- **Daemon durum veritabanını elle düzenlemek.** Kalıcı durum elle
  düzenlenebilir bir JSON dosyasında değil, bir SQLite veritabanında
  (`~/.omnitron/data/daemon-state.db`) tutulur. Şema değişebilir; doğrudan
  müdahale ederseniz bir sonraki yeniden başlatmanın bozulması riskini
  alırsınız. Durum değişikliklerini yönetmek için CLI kullanmayı tercih edin.
- **Aynı `~/.omnitron/` dizinine karşı iki daemon çalıştırmak.** Kilit
  üzerinde çakışırlar. Birden fazla daemon için farklı ana dizinler gerekir.
- **JWT sırrı olmadan TCP portunu dışa açmak.** Porta erişebilen herkes en
  azından inceleme yapabilir ve varsayılan rollerle işletim / yönetim
  yetkilerine sahip olur. `9700` portunu açmadan önce kimlik doğrulamayı
  yapılandırın.
- **`kill` komutunu rutin bir işlem gibi kullanmak.** Zorla sonlandırma düzgün
  kapatmayı atlar — bekleyen günlükler kaybolabilir, alt süreçler init'e
  yeniden bağlanabilir. Önce `down` kullanın.
- **Daemon çalışırken kilit dosyasını kaldırmak.** Sonrasında iki daemon'ın
  başlayabileceği tutarsız bir duruma yol açar.

## Bir kaynak çalışma zamanını güncelleme {#updating-a-source-runtime}

Bağlı (coupled) modda daemon, uygulama süreçlerini doğrudan denetler.
Değiştirilmesi kontrollü bir bakım penceresi gerektirir. Yerleşik (resident) bir
sahip, bir arka uç güncellemesi boyunca çalışan uygulamaları koruyabilir.
[Devir prosedürünü](./backend-handoff.md) seçmeden önce raporlanan yürütme
modunu kontrol edin.

1. Etkin derlemeyi, etkinleştirilmiş yığınları, uygulama durumlarını ve uzak
   düğüm süreç kimliklerini (PID) kaydedin. Geri alma için gereken daemon
   yapılandırmasını, hesap veritabanını, proje kayıt defterini, çalışma zamanı
   bağımlılıklarını ve derlemeleri saklayın. Kalıcı veri birimlerini ve mevcut
   deney kayıtlarını koruyun.
2. Hedef revizyonu ayrı olarak derleyin ve doğrulayın. Deponun tam
   `packageManager` sürümünü kullanın ve yerel (native) bağımlılıkları kurulu
   servis tarafından kullanılan Node yürütülebilir dosyasıyla test edin. Paket
   yöneticisini bu servisin erişebileceği kalıcı bir yolda tutun.
3. İzlenen bir çalışma kopyasını (checkout) değiştirmeden önce işletim sistemi
   denetleyicisini kaldırın (unload). Sahip olunan uygulama süreçlerinin durmasını
   bekleyin. Temiz çalışma kopyalarını ileri sarın (fast-forward) ve
   doğrulanmış kilit dosyalarından kurulum yapın; diğer dalları ve yerel
   yapılandırmayı koruyun.
4. Her kaynak uygulamanın bağdaştırıcısını (adapter) ve Titan'ı dondurulmuş
   kilit dosyasından kurun. Tek bir fiziksel Titan paketine çözümlenmeleri
   gerekir. Daemon kendi SDK'sını kullanabilir. Daha eski bir kurulumu
   yükseltirken etkin sahibin yeteneklerini kontrol edin. Yayınlanmış dağıtımlar
   sabitlenmiş çerçeve yapıtlarını kullanır.
5. Daemon'ı ve Console'u aynı revizyondan derleyin, ardından işletim sistemi
   denetlemesini geri yükleyin. Etkinleştirilmiş her yığını ve alt süreçlerini
   kaydedilen temel durumla (baseline) karşılaştırarak kontrol edin. Yanıt veren
   bir daemon, uygulamalarının başlatmayı tamamladığı anlamına gelmez.
6. Console'u yeniden yükleyin ve [erişim kontrollerini](./access.md),
   [SSH ana makine kimliğini ve oturumlarını](./terminal.md), uygulama sağlığını
   ve denetim kayıtlarını doğrulayın. Yerel bir yükseltme için uzak düğüm
   süreçlerinin değişmeden kaldığını onaylayın.

Kayıtlı paket ağaçları kullanılamadığında değiştirilemez deney bildirimlerini
(manifest) bozulmadan koruyun. Orijinal ortamı kurtarın veya ayrı olarak kayıtlı
bir deney oluşturun; eski özet değerlerini (hash) değiştirmek tekrarlanabilirliğini
geçersiz kılar.


### Yürütme devri: mimari sınır {#execution-handoff-architecture-boundary}

Bağlı (coupled) modda kontrol daemon'ı Titan PM denetleyicilerine, fork IPC
kanallarına, çalışan iş parçacıklarına (worker thread) ve uygulama
yönlendirmesine sahiptir. Fork çalışanları üst süreç bağlantısı kesildiğinde
sonlanır; üst süreç ölüm bekçisi (parent-death watchdog) ve soğuk başlatma
temizleyicisi (cold-start janitor) bu sahipliği zorunlu kılar. Yalnızca
`stopAll` özelliğini devre dışı bırakmak veya PID'leri yeniden kullanmak ya
süreç içi çalışanların kaybolmasına ya da yönetilmeyen süreçlerin oluşmasına
neden olur.

Yerleşik (resident) modda ayrı olarak denetlenen bir yürütme sahibi, arka uç
değişimleri boyunca uygulama süreçlerini, iş parçacıklarını, yeniden başlatma
politikasını, günlük yakalamayı, metrikleri ve alt süreç kayıt defterini
yönetmek için Titan PM kullanır. Omnitron proje orkestrasyonunu ve RBAC'yi
elinde tutar; kimliği doğrulanmış yerel Netron RPC üzerinden iletişim kurar. Bir
denetleyici bağlanmadan önce özel bir soket ve kalıcı bir ana makine kimliği
doğrulanmalıdır; yalnızca PID'nin varlığı kimlik kanıtı değildir.

Sahiplik aktarımı monotonik bir çitleme dönemi (fencing epoch) ve tek bir etkin
yazıcı gerektirir. Yeni denetleyiciyi hazırlayın, hedeflenen yapılandırmasını
ana makinenin gerçek kayıt defteriyle uzlaştırın, ardından yazıcı kirasını
atomik olarak aktarın. Komutlar dönem (epoch) ve işlem kimliği taşır; ana
makine eski yazıcıları reddeder ve yeniden denemeleri tekilleştirir. Bir
denetleyici kesintisi mevcut işleri denetim altında bırakırken, yetkilendirme ve
sahiplik doğrulanana kadar yeni değişiklikler durur. Telemetri sınırlı,
gözlemlenebilir bir arabelleğe sahiptir ve sessiz veri kaybı yerine onaylarla
devam eder.

Yetenekleri incelemek, adayı hazırlamak, denetleyicileri değiştirmek ve geri
almayı doğrulamak için [arka uç devir prosedürünü](./backend-handoff.md)
kullanın. Mevcut bağlı çalışanların geçişi tek bir kontrollü yeniden başlatma
gerektirir; yalnızca yürütme ana makinesi tarafından halihazırda sahiplenilen
çalışanlar sonraki kontrol daemon'ı güncellemelerinden sağ çıkabilir.
Değiştirilemez uygulama çalışma zamanları ve deney kayıtları denetleyici
yükseltmelerinden ayrı kalmalıdır.

## Ayrıca bakınız {#see-also}

- [Mimari](./architecture.md) — daemon'ın genel resimde nereye oturduğu
- [Orkestratör](./orchestrator.md) — daemon'ın uygulamaları kime devrettiği
- [Servisler referansı](./services-reference.md) — tüm 35 daemon RPC servisi (içe aktarılan `Health` dahil 36, ayrıca ana makineye yerel `OmnitronPreservedDataOwner`)
- [CLI](./cli.md) — bu daemon ile konuşan her komut
