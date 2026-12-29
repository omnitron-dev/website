---
sidebar_position: 4
id: "tr/omnitron/daemon"
slug: "/tr/docs/omnitron/daemon"
title: "Arka Plan Süreci"
description: "Uzun süre çalışan denetleyici — yaşam döngüsü, durumu ve RPC arayüzü."
locale: "tr"
canonicalId: "omnitron/daemon"
canonicalSha256: "cfe593c26e9bbd78"
---

# Arka Plan Süreci {#daemon}

Arka uç; CLI, Console ve ağ örgüsüne (mesh) hizmet verir. Varsayılan bağlı (coupled) modda
uygulama süreçlerinin sahipliğini de üstlenir. İsteğe bağlı etkinleştirilen yerleşik (resident)
yürütme modu ise bu süreçleri ayrı bir sahip (owner) altında tutarak arka ucun, uygulamaları
yeniden başlatmadan değiştirilebilmesini sağlar. İlk bakım penceresi, desteklenen ortamlar,
yapıt (artifact) doğrulaması ve kurtarma süreçleri için [arka uç değişimi](./backend-handoff.md)
sayfasına bakın.

Aşağıdaki yaşam döngüsü bağlı modu açıklar. Yerleşik modda arka ucun devreden çıkarılması
uygulama sahibini korur; açıkça yapılan bir kapatma işlemi ise uygulamaları yine durdurur.

`src/daemon/` kaynağına göre doğrulanmıştır:

:::filetree{title="daemon/"}
- `daemon.ts` — ana daemon sınıfı
- `daemon.rpc-service.ts` — Netron tarafına bakan servis
- `daemon.module.ts` — Titan modül bağlantısı
- `daemon-client.ts` — Tipli RPC istemcisi (CLI tarafından kullanılır)
- `daemon-entry.ts` — Bağımsız giriş noktası
- `daemon-scheduler.ts` — Periyodik görev zamanlayıcısı
- `pid-manager.ts` — PID dosyası kilidi + canlılık taraması
- `daemon-state-store.service.ts` — İşlemsel (transactional) SQLite durum depolaması
- `state-store.ts` — Uygulama anlık görüntüleri ve yürütme niyeti
- `execution-owner.ts` — Bağımsız uygulama sahibi
- `backend-supervisor.ts` — Arka uç koruyucusu (guardian)
- `backend-upgrade.ts` — Doğrulanmış arka uç devri (handoff)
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

Bir master düğüm, Titan sağlayıcıları (providers) önceden başlatmadan önce kontrol
düzlemi veritabanını hazırlar. Ön plan CLI, ayrılmış (detached) CLI ve yerel gözetim
(native supervision) bu yolu paylaşır. Yapılandırılmış bir `OMNITRON_DATABASE_URL`,
yerel bir PostgreSQL konteyneri oluşturmadan sağlanan veritabanını kullanır. `--no-infra`
Docker sağlamasını (provisioning) atlar, ancak ortak Kysera migrasyon çalıştırıcısı
aracılığıyla master şemasını yine de başlatır. Bir slave düğüm ise kendi SQLite yaşam
döngüsünü korur ve PostgreSQL'e bağlanmaz.

Arka uç devri (handoff) sırasında bu aşama yalnızca şema uyumluluğunu doğrular; sağlama
veya migrasyon yapmaz. Veritabanı veya migrasyon hataları, yerleşik sahibi devralmadan ya
da dinleyicileri (listeners) yayınlamadan önce başlatmayı durdurur ve somut nedeni
önyükleme tanılamasında (boot diagnostic) saklar. Arka ucu değiştirmeden önce şema
değişikliklerini hazırlayın.

`omnitron up`, ayrılmış (detached) bir daemon başlatır ve hem alt süreç (child-process)
hem de IPC olay döngüsü referanslarını serbest bırakır. CLI, hazırlık kontrollerini
tamamladıktan sonra çıkış yaparken daemon çalışmaya devam eder. Başlatma sırasındaki
stderr çıktısı, RPC kullanılabilir hale gelmeden önceki hatalar da dahil olmak üzere
komut tarafından bildirilen önyükleme günlüğüne eklenir.

Nodes API, kayıtlı her düğüm için `getNodeDaemonStatus`, `getNodeDaemonHealth` ve
`getNodeDaemonMetrics` uç noktalarını sunar. Yerel istekler CLI ile aynı canlı daemon
okuyucularını kullanır; uzak istekler ise kimliği doğrulanmış ağ örgüsünü (mesh) kullanır.
`reachable: false` durumu başarısızlık nedenini içerir ve yanıt döndürmez. Bu bir sağlık
hükmü değildir ve uzak bir istek başarısız olduğunda asla yerel düğümün verilerine geri
dönüş (fallback) yapılmaz.

### Başlatma sırasında kapatma {#shutdown-during-startup}

Daemon, Titan kendi sinyal işleyicilerini kurmadan önce temizleme (cleanup) işlemini
kaydeder. Başlatma sırasında `SIGTERM` veya `SIGINT` gelirse, yeni başlatma aşamalarının ve
etkinleştirilmiş yığınların (stacks) başlatılması durdurulur. Titan'ın ilk kapatma görevi,
temizleme işlemi kaynaklarını kapatmadan önce mevcut başlatma işleminin ve sürmekte olan
herhangi bir sağlık izleyici (health-monitor) başlatma veya yeniden başlatma işleminin
tamamlanmasını bekler. Mevcut Titan kapatma zaman aşımı hâlâ geçerlidir: tamamlanamayan
bir işlem başarılı bir temizleme olarak değil, kapatma hatası olarak raporlanır.

Kesintiye uğramış bir başlatma, `daemon.started` olayını veya yeni bir arka ucun hazır
olduğunu duyurmaz. Kapatma beklenirken gerçek bir işlem başarısız olmuşsa başlatma
tanılaması hata olarak kalır. Yalnızca arka ucu sonlandığında yerleşik bir sahibin
uygulamaları çalışmaya devam eder; açıkça çalıştırılan `omnitron down` ise yine uygulama
kapatma talebinde bulunur. Olay döngüsü izlemesi ve yeniden yükleme sinyal işleyicisi arka
uçla birlikte sonlandırılır (dispose).

## PID yöneticisi — `pid-manager.ts` {#pid-manager--pid-managerts}

`~/.omnitron/daemon.pid` daemon kilit dosyasının sahibidir. Sorumlulukları:

- **Önyüklemede edinme (Acquire):** `process.pid` değerini özel (exclusive) açılış ile
  dosyaya yazar. Dosya zaten varsa ve içindeki PID hâlâ canlıysa işlemi iptal eder.
- **İmza doğrulaması.** PID dosyası `${process.pid}\n${process.argv[1]}\n` bilgisini
  kaydeder (PID ve giriş noktası betik yolu, `PidManager.currentSignature()`). Çalışan bir
  sürece sinyal göndermeden (`SIGTERM`/`SIGKILL`) önce `PidManager`, yeniden kullanılmış
  (recycled) bir PID'e yanlışlıkla sinyal gönderilmemesi için canlı işletim sistemi süreç
  ömrünü (`readProcessLifetime(pid)`) doğrular.
- **İsteğe bağlı eski kilit temizliği.** `cleanupStale(socketPath)` gerektiğinde
  (örneğin `omnitron up` ve `awaitExit` sırasında) canlılığı ve soket erişilebilirliğini
  kontrol eder ve önceki sahibi kilidi serbest bırakmadan çöktüyse kilidi geri alır.
- **Serbest bırakma (Release):** `SIGTERM` / `SIGINT` / normal çıkışta kilidi serbest bırakır.

`omnitron up` "daemon already running" bildirdiğinde tetiklenen kontrol budur.

## Durum deposu — `state-store.ts` {#state-store--state-storets}

Daemon niyetini, daemon'ın diğer durum yüzeyleriyle (PID kilidi, proje kayıt defteri,
düğüm kayıt defteri, yedekleme dizini) aynı konumda bulunan **SQLite destekli** bir
anahtar/değer satırında (`DaemonStateStore`, `state_kv` anahtarı `orchestrator:persisted-state`)
kalıcı hale getirir. SQLite WAL modu işlemleri (transactions), eski `fsync` + atomik
yeniden adlandırma (atomic-rename) JSON yönteminin koruma sağladığı yarım kalmış yazma
(torn-write) riskini ortadan kaldırır. Yazma işlemleri dahili bir promise zinciri
üzerinden sıralanır, böylece art arda yapılan `save()` çağrıları asla birbirine karışmaz;
çağıranlar senkron bir API kullanır ve gerçek yazma işlemi arka planda beklenir.

Kalıcı hale getirilen her uygulama kaydı `name`, `pid`, `status`, `mode`
(`classic` | `bootstrap`), `startedAt`, `restarts` ve `port` alanlarını saklar:

| Mod         | Ne zaman                                                              | Düzen                                                   |
| ----------- | --------------------------------------------------------------------- | ------------------------------------------------------- |
| `classic`   | Uygulama klasik başlatıcı (tek fork) üzerinden başlatıldığında        | Uygulama başına bir PID + durum                         |
| `bootstrap` | Uygulama PM gözetmeni (süreç başına) üzerinden başlatıldığında        | Süreç başına PID + durum, üst uygulama bunları birleştirir |

**Eski sürümden geçiş (Legacy migration).** SQLite destekli kodun ilk önyüklemesinde,
eski bir `~/.omnitron/state.json` dosyası varsa bir kez okunur, SQLite satırına aktarılır
ve dosya silinir (unlink). Bundan sonra JSON dosyası bir daha oluşturulmaz.

Durum her durum geçişinde (başlatma, durdurma, çökme, yeniden başlatma) kalıcı hale
getirilir. Daemon'ın kendisinin çökmesi satırı tutarlı bir durumda bırakır — bir sonraki
önyüklemede daemon durumu yeniden yükler (rehydrate) ve çalışmakta olan uygulamaları
yeniden başlatır.

### Dosya izinleri ve SQLite kilitleri {#file-permissions-and-sqlite-locks}

Durum, kurtarma sertifikaları ve günlük kaydı (log journal), POSIX sistemlerinde yalnızca
sahibe özel dizinler (`0700`) ve dosyalar (`0600`) kullanır. Açık bir SQLite
veritabanındaki izin kontrolleri, başka bir dosya tanımlayıcısı (descriptor) açmadan veya
kapatmadan meta verileri inceler. Aynı inode için herhangi bir tanımlayıcının kapatılması,
tanımlayıcı yalnızca izinleri sıkılaştırmak amacıyla açılmış olsa bile sürecin SQLite
kilitlerini iptal edebilir ([SQLite kilitleme kılavuzu](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)).

Mevcut izinlerin onarılması gerekiyorsa, Omnitron sembolik bağlantıları izlemeyen
(no-follow) ve sahip kontrolü yapan işlemi ayrı, kısa ömürlü bir Node sürecinde
gerçekleştirir ve sonucu doğrular. Zaten özel (private) durumda olan veritabanları için
alt süreç gerekmez. Sembolik bağlantılar ve ek sabit bağlantılar (hard links) reddedilir.
Eşdeğer Windows koruması işletim sistemi ACL'lerine bağlıdır; POSIX modları Windows erişim
denetimi sağlamaz.

Canlı veritabanları için SQLite'ın çevrimiçi yedekleme (online backup) API'sini kullanın.
Canlı bir veritabanının WAL/SHM dosyalarını kopyalamayın, değiştirmeyin veya silmeyin.
Bellekte tutulan bir kurtarma durumu etkinleştirme için yeterli kanıt değildir: şema
geçişleri, çalışan arka ucu ve sahibi tanımlayan güncel, kalıcı olarak okunabilir bir
sertifika gerektirir. `pnpm --filter @omnitron-dev/omnitron test:private-storage` komutu
derlenmiş çalışma zamanına karşı süreçler arası yazıcı dışlamasını, tekrarlanan
okuyucuları, işlenmiş (committed) görünürlüğü ve dosya izinlerini kontrol eder; CI
derlemesi değişiklikleri kabul etmeden önce bunu çalıştırır.

## Daemon zamanlayıcısı — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

`titan-scheduler` üzerine kaydedilen ve daemon'ın yaşam döngüsüne bağlı olan küçük bir
periyodik görev kümesidir. `registerDaemonJobs()` şunları bağlar:

| Görev                | Sıklık                                             | Notlar                                                                                          |
| -------------------- | -------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `metrics-collection` | `monitoring.metrics.interval` (varsayılan 5 sn)    | Uygulama durumunu yoklar, `titan-metrics` üzerinden kaydeder                                    |
| `log-rotation`       | 60 sn                                              | `LogManager.checkRotation`                                                                      |
| `session-cleanup`    | 5 dk                                               | Yalnızca master (kimlik doğrulama servisi / PG gerektirir)                                      |
| `alert-evaluation`   | `monitoring.healthCheck.interval` (varsayılan 15 sn) | Master ve slave (kabul anında hemen çalışır, ardından `healthCheckInterval` aralığıyla devam eder) |
| `fleet-heartbeat`    | `monitoring.healthCheck.interval` (varsayılan 15 sn) | Yalnızca master (PG gerektirir)                                                                 |

Master-only görevler, kimlik doğrulama / uyarı / filo servislerinin bağlı olmadığı
bağımsız tek düğümlü (single-node) kurulumlarda atlanır.

## Daemon yapılandırması {#daemon-configuration}

Daemon'ın kendi yapılandırması (proje / ekosistem yapılandırması değil)
`DEFAULT_DAEMON_CONFIG` nesnesinde yer alır; çoğu operatör buna
hiç dokunmaz. Değerler:

| Alan                                 | Varsayılan                                      |
| ------------------------------------ | ----------------------------------------------- |
| `socketPath`                         | `~/.omnitron/daemon.sock`                       |
| `port` (TCP)                         | `9700`                                          |
| `host` (TCP)                         | `127.0.0.1`                                     |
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
| `healthMonitor.retentionDays`        | `90` (kesintisiz çalışma geçmişi)               |
| `healthMonitor.uptimeIntervalMs`     | `86 400 000` (çubuk segmenti başına 24 sa)      |

Bunları `omnitron up` komutundaki CLI bayraklarıyla veya daemon
yapılandırma dosyası aracılığıyla geçersiz kılabilirsiniz (ileri düzey
kullanım — proje ekosistem yapılandırmasının parçası değildir).

### Console istek sınırları {#console-request-limits}

Daemon, HTTP ve WebSocket genelinde tek bir Netron sınırlayıcısı paylaşır. Daemon ayarlarında `requestRateLimit` yapılandırmasını kullanın. Varsayılan değerleri 60 saniyelik pencerede istemci başına 3.000 istek ve toplamda 6.000 istektir. Aktarım protokolü değiştirmek veya yeni bir sekme açmak aynı kotayı tüketir. Eski `httpRateLimit` ayarı da her iki dinleyiciyi kapsar. Her iki ayar da mevcutsa `requestRateLimit` önceliklidir.

Console ağ geçidi, HTTP ve WebSocket üzerinde `X-Forwarded-For` ve `X-Real-IP` başlıklarının üzerine yazar. Varsayılan `trustProxy: false` değeriyle, aynı proxy arkasındaki istemciler proxy'nin soket adresi kotasını paylaşır. `trustProxy: true` ayarını yalnızca yukarı akış dinleyicilerine erişim söz konusu güvenilir proxy ile sınırlandırıldığında etkinleştirin. Yerel yönetimsel Unix soketi kendi işletim sistemi erişim sınırına sahiptir. [Netron istek bütçeleri](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## RPC yüzeyi — `OmnitronDaemon` servisi {#rpc-surface--omnitrondaemon-service}

Daemon, Netron veri yolu üzerinde `@Service({ name: 'OmnitronDaemon' })`
kaydını oluşturur. [`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/src/daemon/daemon.rpc-service.ts)
dosyasından doğrulanmıştır.

Daemon her istek için aşağıdaki rolleri denetler.

| Rol          | Üyeler                               | Metotlar                                                                |
| ------------ | ------------------------------------ | ----------------------------------------------------------------------- |
| Kontrol düzlemi okuma | `viewer`, `operator`, `admin`, kimliği doğrulanmış `service_role` | `list`, `getApp`, `status`, `getMetrics`, `getHealth`, `getLogs`, `inspect`, `inspectInstalledArtifacts`, `getDependencyGraph`, `getWatchStatus`, `inspectSourceWatch` |
| Kontrol düzlemi işlemi | `operator`, `admin`, kimliği doğrulanmış `service_role` | `getEnv` (sansürlenmiş değerler), `attestApplicationOwner` |
| `operator`   | `operator`, `admin`                  | `startApp`, `startAll`, `stopApp`, `stopAll`, `restartApp`, `restartAfterChange`, `restartAll`, `reloadApp`, `scale`, `enableWatch`, `disableWatch`, `suspendSourceWatch`, `resumeSourceWatch` |
| `admin`      | yalnızca `admin`                     | `shutdown`, `reloadConfig`, `setMetricsEnabled`, `exec`, `revealEnv` |
| anonim       | soket erişimi olan herkes            | `ping` (allowAnonymous) |

### Amaçlarına göre metotlar {#methods-by-intent}

#### Uygulama yaşam döngüsü (`operator`) {#app-lifecycle-operator}

| Metot                                                           | Dönüş Değeri                     |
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

`scale` açıkça bildirilmiş bir havuz süreci ve pozitif bir güvenli tamsayı gerektirir.
Mevcut `ProcessInfoDto` nesnesini döndürür; seçilen havuzun gözlemlenen
`instances` değerini ve değişmeyen `declaredInstances` değerini öğrenmek için
`processes` alanını okuyun. Yeniden boyutlandırma yeniden başlatmaya kadar sürer ve
otomatik ölçeklendirmeyi etkin bırakır. Yürütme sahibi havuzun yapılandırılmış
sınırlarını uygular ve `processPoolResize@1` yeteneğini bildirmelidir; daha eski bir
yürütme sahibi değişiklik yapılmadan önce isteği reddeder. Bu isteğe bağlı yetenek,
yürütme sahibi değişmeden kaldığında bir arka uç güncellemesini engellemez.

`restartAfterChange`, SDK izleme modu tarafından kullanılan otomatik kaynak yenileme
işlemidir. `getWatchStatus()` içinde gözlemlenen kurallı uygulama adını, neslini
ve bildirim revizyonunu sağlayın. Yürütme sahibi `sourceRefresh@1` yeteneğini
bildirmelidir; yeniden başlatmadan önce eski bağlamaları, devre dışı bırakılmış
izlemeyi ve sabitlenmiş sürüm uygulamalarını reddeder. Yanıt, yürütme sahibinin
birebir `SourceRefreshReceipt` bilgisidir: `{ process, source }`. `process` yeni
bir çevrimiçi nesli onaylar; `source` ise aynı nesli `name`, `directory` ve
`definitionRevision` alanlarıyla birlikte taşır. Sonradan yapılan bir envanter
okuması bu onayın yerine geçmemelidir. Tek başına başarılı bir derleme, uygulamanın
bunu yüklediğini kanıtlamaz. Uygulama sağlık yoklamaları yenileme makbuzundan ayrı kalır.

#### İnceleme (`viewer`) {#inspection-viewer}

| Metot                                                           | Dönüş Değeri                     |
| --------------------------------------------------------------- | -------------------------------- |
| `list()`                                                        | `ProcessInfoDto[]`               |
| `getApp({ name })`                                              | `ProcessInfoDto`                 |
| `status()`                                                      | `DaemonStatusDto`                |
| `getMetrics({ name? })`                                         | `AggregatedMetricsDto`           |
| `getHealth({ name? })`                                          | `AggregatedHealthDto`            |
| `getLogs({ name?, lines? })`                                    | `LogEntryDto[]`                  |
| `inspect({ name })`                                             | `AppDiagnosticsDto`              |
| `inspectInstalledArtifacts({ names })`                          | Uygulama başına kurulu yapıt kanıtı |
| `getDependencyGraph({ name })`                                  | Grafik nesnesi                   |
| `inspectSourceWatch({ name })`                                  | Uygulamanın geçerli kaynak gözlemi ve son yürütme sahibi makbuzu |
| `getWatchStatus()`                                              | `{ enabled, watching, apps: WatchedApplication[] }` |

#### Yürütme sahibi ve ortam incelemesi {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })`, gözlemlenen
yürütme sahibinin temiz derleme damgasını döndürür. Düğüm kendi etkin denetleyici
kirasını kontrol eder. Eski bir yürütme sahibi için, kirayı tekrar kontrol etmeden
önce gözetim altındaki süreci ve mühürlü çalışma zamanını doğrular. Normal durum
yoklaması disk taraması yapmaz. Bkz. [uygulama sürümü kabulü](./releases.md#build-and-inspect).

`getEnv({ name })` sansürlenmiş ortam değerlerini döndürür. `revealEnv({ name })`
yönetici yetkisi gerektirir ve açık değerleri yalnızca denetim veritabanı yazma
işlemini onayladıktan sonra verir. Denetim depolaması olmayan bir düğüm yine de
sansürlenmiş değerleri döndürebilir.

#### İzleme denetimi (`operator`) {#watch-control-operator}

| Metot                                                           | Dönüş Değeri                     |
| --------------------------------------------------------------- | -------------------------------- |
| `enableWatch({ apps? })`                                        | `{ watching: WatchedApplication[] }` |
| `suspendSourceWatch`                                            | Tek bir uygulama için gözlemi bekletir ve makbuzunu döndürür |
| `resumeSourceWatch`                                             | Bu makbuzla tanımlanan kaydı geri yükler |
| `disableWatch()`                                                | `{ success: boolean }`           |

#### Yönetici (`admin`) {#admin-admin}

| Metot                                                           | Dönüş Değeri                     |
| --------------------------------------------------------------- | -------------------------------- |
| `shutdown({ force? })`                                          | `{ success: boolean }`           |
| `reloadConfig()`                                                | `{ success: boolean }`           |
| `setMetricsEnabled({ name?, enabled })`                         | `{ success: boolean }`           |

#### Nabız (anonim) {#heartbeat-anonymous}

| Metot                                                           | Dönüş Değeri                     |
| --------------------------------------------------------------- | -------------------------------- |
| `ping()`                                                        | `{ uptime, version, pid }`       |

#### RPC altyapısı (`admin`) {#rpc-plumbing-admin}

| Metot                                                           | Dönüş Değeri                     |
| --------------------------------------------------------------- | -------------------------------- |
| `exec({ name, service, method, args })`                         | `unknown` (çağrılan metot ne döndürürse) |

`exec`, `omnitron exec api users findById u_42` komutunun yönlendirildiği
metottur. **Yönetici yetkisiyle sınırlandırılmıştır** — yönetilen bir uygulamada
rastgele metotlar çağırmak ayrıcalıklı bir işlemdir.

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

Unix soketindeki kimlik doğrulama atlaması **kasıtlıdır**: `0o600`
dosya modu, soketi yalnızca daemon'ın UID'sinin açabileceği anlamına gelir.
İşletim sistemi sokete yazmanıza güveniyorsa, daemon da isteğe güvenir.
TCP ve HTTP her zaman JWT gerektirir.

## Daemon istemcisi — `daemon-client.ts` {#daemon-client--daemon-clientts}

Operatör API'si, tiplenmiş yerel istemciyi `@omnitron-dev/omnitron/operations`
üzerinden sunar. Bu istemci, daemon sahibinin Unix soketine bağlanır ve yerel
CLI ile aynı yetkiye sahiptir. Tarayıcı kodunda değil, operatör makinesinde
tutun.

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

Yerel ve filo (fleet) TCP istemcileri ortak bir bağlantı yaşam döngüsü yönetimi
kullanır. Eşzamanlı çağrılar tek bir bağlantı girişimini paylaşır; elde tutulan
servis tanıtıcıları (handle) arka uç değişiminden sonra yeniden bağlanır.
Bağlantı kurma, erişilebilirlik ve sonlandırma işlemleri için ayrı zaman sınırları
bulunur. İletim sırasında kaybolan bir yanıt, çağrıyı tekrarlamadan reddeder.
`@omnitron-dev/omnitron/operations` ayrıca makine otomasyonu ve yetenek
kontrolleri için `LONG_REQUEST_TIMEOUT`, `assertExecutionCapabilities`,
`PLATFORM_PROBE`, `parsePlatformProbe`, `planProvisioning`,
`summariseProvisioning` ve `compileCustomRoutes` öğelerini dışa aktarır. Arka
uç değişimleri boyunca istemciyi koruyan bir uygulamayı yükseltmeden önce
[uzun ömürlü RPC istemcileri](./backend-handoff.md#long-lived-rpc-clients)
bölümüne bakın.

## Otomatik yeniden başlatma ve geri çekilme {#auto-restart-and-backoff}

Uygulamalar ekosistemin `supervision` ayarlarını devralır. Tek bir uygulama için
bunları `apps[].restartPolicy` ile geçersiz kılabilirsiniz. Varsayılan olarak,
kayan 60 saniyelik bir pencerede en fazla beş otomatik yeniden başlatma
başlatılabilir. İlk yeniden deneme 1 saniye bekler. Aynı penceredeki sonraki
yeniden denemeler 30 saniyeye kadar üstel geri çekilme (exponential backoff)
kullanır. Otomatik yeniden denemeleri devre dışı bırakmak için uygulamanın
yeniden başlatma politikasında `maxRestarts: 0` veya `enabled: false` ayarlayın.

Klasik bir betik yeniden deneme hakkını tüketip tekrar başarısız olursa, sahip
onu `crashed` olarak işaretler, `app:escalated` olayını yayar ve yeni bir bütçeyle
tekrar denemeden önce on dakika bekler. Titan tarafından denetlenen alt süreçler
için bütçenin tükenmesi, o alt sürecin otomatik kurtarılmasını sonlandırır.
Kritik bir alt süreç hatası üst denetleyicisine iletilir (escalate).

Bekleyen başlatmayı iptal etmek için geri çekilme veya soğuma süresi sırasında
`omnitron stop <app>` komutunu kullanın. Uygulama, yeni bir başlatma istenene
kadar durdurulmuş durumda kalır. Hazır olduğunuzda `omnitron start <app>`
komutunu çalıştırın. Durdurulmuş bir yığın (stack) için, uygulamalarını birlikte
geri yüklemek üzere `omnitron stack start <project> <stack>` kullanın.

## Hata senaryoları {#failure-scenarios}

| Senaryo                                                    | Daemon'ın yaptığı                                                                                                                                                                                                        |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Klasik uygulama istenen bir durdurma sırasında çıkar       | Uygulamayı durdurulmuş olarak işaretler                                                                                                                                                                                  |
| Klasik uygulama beklenmedik şekilde çıkar                  | Çıkışı kaydeder ve yapılandırılan yeniden başlatma politikasını uygular                                                                                                                                                  |
| Alt süreç yanıt vermemeye başlar (kalp atışı yok)          | Sağlık yoklaması başarısız olur; ek süre (grace period) sonrasında yeniden başlatır                                                                                                                                      |
| Daemon'ın kendisi çöker                                    | systemd / launchd yeniden başlatır; kalıcı SQLite durumu yeniden yüklenir                                                                                                                                                |
| Kilit dosyasındaki PID canlı ama daemon askıda             | `omnitron kill` kilidi zorla kaldırır                                                                                                                                                                                    |
| İki `omnitron up` komutu yarış durumuna girer              | İkincisi PID kilidini kaybeder; hata ile çıkar                                                                                                                                                                           |
| Durumu kalıcı hale getirirken depolama hatası oluşur       | Hata düzeyinde günlük kaydı tutar; bellek içi durum devam eder; sonraki boşaltmada (flush) yeniden dener                                                                                                                 |
| Disk dolu                                                  | Durum kalıcılığı ve günlükler açıkça hata vererek başarısız olur                                                                                                                                                         |
| Küme bölünmesi (cluster.enabled)                           | Bölünmüş denetleyici PostgreSQL kira (lease) yetkisini kaybeder ve takipçi (follower) rolüne düşer; işçiler (worker) çitlenmemiş (unfenced) veya eski dönemli (stale-epoch) işlemleri reddeder (bkz. [Küme yük devri](./cluster.md#connectivity-loss-and-database-failover)) |

## İşletim kılavuzu {#operating-runbook}

| Amaç                                          | Komut                                                                                              |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Daemon çalışıyor mu?                          | `omnitron ping`                                                                                    |
| Şu anda neler çalışıyor?                      | `omnitron status` / `omnitron --json status`                                                       |
| Zorla kapatma                                 | `omnitron down` (düzgün kapatma) veya `omnitron kill` (zorla)                                      |
| Değişen daemon başlatma politikasını uygulama | Bir [arka uç değişimi](./backend-handoff.md) hazırlayıp inceleyin veya bir yeniden başlatma planlayın |
| Kilit sahibini görme                          | `cat ~/.omnitron/daemon.pid`                                                                       |
| Değişim/kurtarma durumunu inceleme            | `omnitron backend status`                                                                          |

Bir süreci sıfırlamak için `daemon-state.db` dosyasını silmeyin: bu dosya proje
ve düğüm kayıtlarını, şifrelenmiş gizli veri kasasını (`state_kv`), yürütme
niyetini ve yedek dizinini tutar (eski `secrets.enc` dosyası ilk yüklemede
`daemon-state.db` içine aktarılır ve kaldırılır). Bu depoları yalnızca gözden
geçirilmiş bir veri kaybı ve geri alma planıyla doğrulanmış bir yedekten
kurtarın. Süreç değişiklikleri için normal uygulama ve yığın yaşam döngüsü
komutlarını kullanın.

## Kaçınılması gereken pratikler {#anti-patterns}

- **Daemon durum veritabanını elle düzenlemek.** Kalıcı durum, elle
  düzenlenebilir bir JSON dosyasında değil, bir SQLite veritabanında
  (`~/.omnitron/data/daemon-state.db`) tutulur. Şema değişebilir; doğrudan
  müdahale ederseniz bir sonraki yeniden başlatmanın bozulma riskini alırsınız.
  Durum değişikliklerini yönlendirmek için CLI kullanmayı tercih edin.
- **Aynı `~/.omnitron/` dizinine karşı iki daemon çalıştırmak.** Kilit için
  birbirleriyle yarışırlar. Birden fazla daemon için farklı ana dizinler
  gerekir.
- **TCP bağlantı noktasını JWT gizli anahtarı olmadan dışa açmak.** Bağlantı
  noktasına erişen herkes en azından inceleme yapabilir ve varsayılan rollerle
  işletim / yönetim gerçekleştirebilir. `9700` bağlantı noktasını açmadan önce
  kimlik doğrulamayı yapılandırın.
- **`kill` komutunu rutin bir işlem gibi kullanmak.** Zorla sonlandırma düzgün
  kapatmayı atlar — bekleyen günlükler kaybolabilir, alt süreçler init'e
  bağlanabilir. Önce `down` kullanın.
- **Daemon çalışırken kilit dosyasını kaldırmak.** Sonrasında iki daemon'ın
  başlayabileceği tutarsız bir duruma yol açar.

## Kaynak çalışma zamanını güncelleme {#updating-a-source-runtime}

Bağlı (coupled) modda daemon, uygulama süreçlerini doğrudan denetler.
Değiştirilmesi kontrollü bir bakım penceresi gerektirir. Yerleşik (resident) bir
sahip ise arka uç güncellemesi boyunca çalışan uygulamaları koruyabilir.
[Devir prosedürünü](./backend-handoff.md) seçmeden önce bildirilen yürütme
modunu kontrol edin.

1. Etkin derlemeyi, etkinleştirilmiş yığınları, uygulama durumlarını ve uzak
   düğüm süreç kimliklerini kaydedin. Daemon yapılandırmasını, hesap
   veritabanını, proje kayıt defterini, çalışma zamanı bağımlılıklarını ve geri
   alma için gereken derlemeleri yedekleyin. Kalıcı veri birimlerini ve mevcut
   deney kayıtlarını koruyun.
2. Hedef revizyonu ayrı olarak derleyin ve doğrulayın. Deponun tam
   `packageManager` sürümünü kullanın ve yerel bağımlılıkları kurulu servis
   tarafından kullanılan Node yürütülebilir dosyasıyla test edin. Paket
   yöneticisini söz konusu servisin erişebileceği kalıcı bir yolda tutun.
3. İzlenen bir çalışma kopyasını değiştirmeden önce işletim sistemi
   denetleyicisini kaldırın (unload). Sahip olunan uygulama süreçlerinin durmasını
   bekleyin. Temiz çalışma kopyalarını ileri sarın (fast-forward) ve doğrulanmış
   kilit dosyalarından kurulum yapın; diğer dalları ve yerel yapılandırmayı
   koruyun.
4. Her kaynak uygulamanın bağdaştırıcısını ve Titan'ı kendi dondurulmuş kilit
   dosyasından kurun. Bunlar tek bir fiziksel Titan paketine çözümlenmelidir.
   Daemon kendi SDK'sını kullanabilir. Daha eski bir kurulumu yükseltirken
   etkin sahibin yeteneklerini kontrol edin. Yayımlanmış dağıtımlar sabitlenmiş
   çerçeve yapıtlarını kullanır.
5. Daemon'ı ve Console'u aynı revizyondan derleyin, ardından işletim sistemi
   denetimini geri yükleyin. Etkinleştirilmiş her yığını ve alt süreçlerini
   kaydedilen temel çizgiyle (baseline) karşılaştırarak kontrol edin. Yanıt
   veren bir daemon, uygulamalarının başlatılmasının tamamlandığı anlamına
   gelmez.
6. Console'u yeniden yükleyin ve [erişim kontrollerini](./access.md),
   [SSH makine kimliğini ve oturumlarını](./terminal.md), uygulama sağlığını ve
   denetim kayıtlarını doğrulayın. Yerel bir yükseltme için uzak düğüm
   süreçlerinin değişmeden kaldığını onaylayın.

Kayıtlı paket ağaçları erişilebilir olmadığında değişmez deney
bildirimlerini (manifest) bozulmadan koruyun. Özgün ortamı kurtarın veya ayrı
kayıtlı bir deney oluşturun; eski özet değerlerini (hash) değiştirmek
tekrarlanabilirliğini geçersiz kılar.


### Yürütme devri: mimari sınır {#execution-handoff-architecture-boundary}

Bağlı modda kontrol daemon'ı Titan PM denetleyicilerine, fork IPC
kanallarına, işçi iş parçacıklarına ve uygulama yönlendirmesine sahiptir. Fork
işçileri üst süreç bağlantısı kesildiğinde sonlanır; üst süreç ölüm gözcüsü ve
soğuk başlatma temizleyicisi bu sahipliği zorunlu kılar. Yalnızca `stopAll`
işlevini devre dışı bırakmak veya PID'leri yeniden kullanmak ya süreç içi
işçilerin kaybolmasına ya da yönetilmeyen süreçlerin oluşmasına yol açar.

Yerleşik modda ayrı olarak denetlenen bir yürütme sahibi, arka uç değişimleri
boyunca uygulama süreçlerini, iş parçacıklarını, yeniden başlatma politikasını,
günlük yakalamayı, metrikleri ve alt süreç kayıt defterini yönetmek için Titan
PM kullanır. Omnitron, kimliği doğrulanmış yerel Netron RPC üzerinden iletişim
kurarak proje orkestrasyonunu ve RBAC'yi elinde tutar. Bir denetleyici
bağlanmadan önce özel bir soket ve kalıcı bir makine kimliği doğrulanmalıdır;
tek başına PID varlığı kimlik kanıtı değildir.

Sahiplik devri, monotonik bir çitleme dönemi (fencing epoch) ve tek bir etkin
yazıcı gerektirir. Yeni denetleyiciyi hazırlayın, istenen yapılandırmasını
makinenin gerçek kayıt defteriyle uzlaştırın, ardından yazıcı kirasını atomik
olarak devredin. Komutlar dönem ve işlem kimliği taşır; makine eski yazıcıları
reddeder ve yeniden denemeleri tekilleştirir. Bir denetleyici kesintisi mevcut
işleri denetim altında bırakırken, yetkilendirme ve sahiplik doğrulanana kadar
yeni değişiklikler durur. Telemetri, sınırlı ve gözlemlenebilir bir arabelleğe
sahiptir ve sessiz veri kaybı yerine onaylarla devam eder.

Yetenekleri incelemek, adayı hazırlamak, denetleyicileri değiştirmek ve geri
almayı doğrulamak için [arka uç devir prosedürünü](./backend-handoff.md)
kullanın. Mevcut bağlı işçilerin taşınması bir kez kontrollü yeniden başlatma
gerektirir; yalnızca hâlihazırda yürütme makinesi tarafından sahiplenilen işçiler
sonraki kontrol daemon'ı güncellemelerinden sağ çıkabilir. Değişmez uygulama
çalışma zamanları ve deney kayıtları denetleyici yükseltmelerinden ayrı
tutulmalıdır.

## Ayrıca bkz. {#see-also}

- [Mimari](./architecture.md) — daemon'ın daha büyük resimde nereye oturduğu
- [Orkestratör](./orchestrator.md) — daemon'ın uygulamaları devrettiği bileşen
- [Servisler referansı](./services-reference.md) — tüm 35 daemon RPC servisi (içe aktarılan `Health` dahil 36, ayrıca makineye özgü `OmnitronPreservedDataOwner`)
- [CLI](./cli.md) — bu daemon ile konuşan tüm komutlar
