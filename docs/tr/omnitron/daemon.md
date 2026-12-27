---
sidebar_position: 4
id: "tr/omnitron/daemon"
slug: "/tr/docs/omnitron/daemon"
title: "Daemon Servisi"
description: "Uzun ömürlü denetleyici — yaşam döngüsü, durumu ve RPC yüzeyi."
locale: "tr"
canonicalId: "omnitron/daemon"
canonicalSha256: "6e0667d490a8d438"
---

# Daemon Servisi {#daemon}

Arka uç (backend); CLI, Console ve mesh yapılarına hizmet verir. Varsayılan bağlı
(coupled) modda uygulama süreçlerinin sahipliğini de üstlenir. İsteğe bağlı
etkinleştirilen yerleşik (resident) yürütme ise bu süreçleri ayrı bir sahiplik
katmanında tutar; böylece arka uç, uygulamalar yeniden başlatılmadan
değiştirilebilir. İlk bakım penceresi, desteklenen ortamlar, yapıt doğrulaması
ve kurtarma süreçleri için [arka uç değiştirme](./backend-handoff.md) belgesine bakın.

Aşağıdaki yaşam döngüsü bağlı modu açıklar. Yerleşik modda, arka ucun devre dışı
bırakılması sahip süreci korur; ancak açık bir kapatma komutu uygulamaları yine durdurur.

`src/daemon/` kaynağına göre doğrulanmıştır:

:::filetree{title="daemon/"}
- `daemon.ts` — ana daemon sınıfı
- `daemon.rpc-service.ts` — Netron'a bakan servis
- `daemon.module.ts` — Titan modül bağlantıları
- `daemon-client.ts` — Tipli RPC istemcisi (CLI tarafından kullanılır)
- `daemon-entry.ts` — Bağımsız giriş noktası
- `daemon-scheduler.ts` — Periyodik görev zamanlayıcı
- `pid-manager.ts` — PID dosyası kilidi + canlılık taraması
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

## Başlatma ve düğüm tanılama {#startup-and-node-diagnostics}

Bir master düğüm, Titan sağlayıcıları erken (eager) olarak başlatmadan önce
kontrol düzlemi veritabanını hazırlar. Ön plan CLI, ayrılmış (detached) CLI ve
yerel denetim bu yolu paylaşır. Yapılandırılmış bir `OMNITRON_DATABASE_URL`,
yerel bir PostgreSQL kapsayıcısı oluşturmadan sağlanan veritabanını kullanır.
`--no-infra` Docker tedarikini atlar, ancak master şemasını paylaşılan Kysera
migrasyon çalıştırıcısı aracılığıyla yine de başlatır. Bir slave düğüm kendi
SQLite yaşam döngüsünü korur ve PostgreSQL'e bağlanmaz.

Arka uç devri sırasında bu aşama yalnızca şema uyumluluğunu doğrular; tedarik
veya migrasyon işlemi yapmaz. Veritabanı veya migrasyon hataları, yerleşik sahip
devralınmadan ya da dinleyiciler yayınlanmadan önce başlatmayı durdurur ve somut
nedeni önyükleme tanılamasında saklar. Bir arka ucu değiştirmeden önce şema
değişikliklerini hazırlayın.

`omnitron up` ayrılmış bir daemon başlatır ve hem alt süreç hem de IPC olay
döngüsü referanslarını serbest bırakır. CLI, hazırlık kontrollerini tamamladıktan
sonra sonlanırken daemon çalışmaya devam eder. Başlatma sırasındaki stderr
çıktısı, RPC kullanılabilir hale gelmeden önceki hatalar da dahil olmak üzere
komut tarafından raporlanan önyükleme günlüğüne eklenir.

Nodes API, kayıtlı her düğüm için `getNodeDaemonStatus`, `getNodeDaemonHealth`
ve `getNodeDaemonMetrics` uç noktalarını sunar. Yerel istekler CLI ile aynı
canlı daemon okuyucularını kullanır; uzak istekler ise kimliği doğrulanmış mesh
üzerinden geçer. `reachable: false` başarısızlık nedenini içerir ve yanıt
döndürmez. Bu bir sağlık kararı değildir ve uzak bir başarısızlık hiçbir zaman
yerel düğümün verilerine geri düşmez (fallback).

### Başlatma sırasında kapatma {#shutdown-during-startup}

Daemon, Titan kendi sinyal işleyicilerini kurmadan önce temizleme işlemini
kaydeder. Başlatma sırasında `SIGTERM` veya `SIGINT` gelirse yeni başlatma
aşamalarını ve etkinleştirilmiş yığınları başlatmayı durdurur. Titan'ın ilk
kapatma görevi, temizleme işlemi kaynaklarını kapatmadan önce mevcut başlatma
işleminin ve devam eden herhangi bir sağlık monitörü başlatma veya yeniden
başlatma işleminin tamamlanmasını bekler. Mevcut Titan kapatma zaman aşımı yine
geçerlidir: tamamlanamayan bir işlem, başarılı bir temizleme olarak değil kapatma
hatası olarak raporlanır.

Kesintiye uğramış bir başlatma `daemon.started` olayını veya yedek bir arka ucun
hazır olduğunu duyurmaz. Kapatma beklerken gerçek bir işlem başarısız olmuşsa
başlatma tanılaması hata olarak kalır. Yalnızca arka ucu sonlandığında yerleşik
bir sahibin uygulamaları çalışmaya devam eder; açık bir `omnitron down` komutu
ise uygulamaların kapatılmasını istemeye devam eder. Olay döngüsü izlemesi ve
yeniden yükleme sinyal işleyicisi arka uçla birlikte sonlandırılır.

## PID yöneticisi — `pid-manager.ts` {#pid-manager--pid-managerts}

`~/.omnitron/daemon.pid` daemon kilit dosyasının sahibidir. Sorumlulukları:

- Önyüklemede **kilidi al**: dosyayı özel (exclusive) açılışla açarak içine
  `process.pid` değerini yaz. Dosya mevcutsa ve içindeki PID hâlâ canlıysa
  işlemi iptal et.
- **İmza doğrulaması.** Dosya bir süreç başlangıç imzası (PID + başlangıç
  zamanı parmak izi) taşır. Yeniden kullanılmış yeni bir süreçle aynı sayısal
  değere sahip bayat (stale) bir PID tespit edilir ve ölü olarak değerlendirilir.
- **Canlılık taraması.** Periyodik bir kontrol, kilit sahibinin hâlâ canlı
  olduğundan emin olur; kilidi tutan süreç serbest bırakmadan çöktüyse kilidi
  geri alır.
- `SIGTERM` / `SIGINT` / normal çıkışta **kilidi serbest bırak**.

`omnitron up` "daemon already running" hatası bildirdiğinde tetiklenen kontrol
budur.

## Durum deposu — `state-store.ts` {#state-store--state-storets}

Daemon niyetini, daemon'ın diğer durum yüzeyleriyle (PID kilidi, proje kayıt
defteri, düğüm kayıt defteri, yedekleme dizini) aynı konumda bulunan **SQLite
destekli** bir anahtar/değer satırında (`DaemonStateStore`, `state_kv` anahtarı
`orchestrator:persisted-state`) kalıcı hale getirir. SQLite WAL modu işlemleri,
eski `fsync` + atomik yeniden adlandırma JSON yönteminin koruma sağladığı yarım
yazım (torn-write) riskini ortadan kaldırır. Yazma işlemleri dahili bir promise
zinciri üzerinden sıralanır; böylece art arda yapılan `save()` çağrıları asla
iç içe geçmez. Çağıranlar senkron bir API kullanır ve gerçek yazma işlemi arka
planda beklenir.

Kalıcı hale getirilen her uygulama kaydı `name`, `pid`, `status`, `mode`
(`classic` | `bootstrap`), `startedAt`, `restarts` ve `port` alanlarını tutar:

| Mod         | Ne zaman                                                     | Düzen                                                      |
| ----------- | ------------------------------------------------------------ | ---------------------------------------------------------- |
| `classic`   | Uygulama klasik başlatıcı (tek fork) ile başlatıldığında     | Uygulama başına bir PID + durum                            |
| `bootstrap` | Uygulama PM denetleyicisi (süreç başına) ile başlatıldığında | Süreç başına PID + durum, üst uygulama bunları birleştirir |

**Eski sürümden geçiş.** SQLite destekli kodun ilk önyüklemesinde, eski bir
`~/.omnitron/state.json` dosyası varsa bir kez okunur, SQLite satırına
aktarılır ve silinir (unlink). Bundan sonra JSON dosyası bir daha oluşturulmaz.

Durum her durum geçişinde (başlatma, durdurma, çökme, yeniden başlatma) kalıcı
hale getirilir. Daemon'ın kendisinin çökmesi satırı tutarlı bir durumda bırakır
— bir sonraki önyüklemede daemon durumu yeniden yükler ve çalışmakta olan
uygulamaları tekrar başlatır.

### Dosya izinleri ve SQLite kilitleri {#file-permissions-and-sqlite-locks}

Durum, kurtarma sertifikaları ve günlük kaydı (log journal), POSIX
sistemlerinde yalnızca sahibe özel dizinler (`0700`) ve dosyalar (`0600`)
kullanır. Açık bir SQLite veritabanındaki izin kontrolleri, başka bir dosya
tanımlayıcısı (descriptor) açmadan veya kapatmadan üstveriyi inceler. Aynı
inode için herhangi bir tanımlayıcının kapatılması — yalnızca izinleri
sıkılaştırmak için açılmış olsa bile — sürecin SQLite kilitlerini iptal
edebilir ([SQLite kilitleme kılavuzu](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)).

Mevcut izinlerin onarılması gerekiyorsa Omnitron, sembolik bağlantıları izlemeyen
(no-follow) ve sahip kontrolü yapan işlemi kısa ömürlü ayrı bir Node sürecinde
gerçekleştirir ve sonucu doğrular. Zaten özel olan veritabanları için alt süreç
gerekmez. Sembolik bağlantılar ve ek sabit bağlantılar (hard link) reddedilir.
Eşdeğer Windows koruması işletim sistemi ACL'lerine bağlıdır; POSIX modları
Windows erişim denetimi sağlamaz.

Canlı veritabanları için SQLite'ın çevrimiçi yedekleme API'sini kullanın. Canlı
bir veritabanının WAL/SHM dosyalarını kopyalamayın, değiştirmeyin veya silmeyin.
Bellekte tutulan bir kurtarma durumu etkinleştirme için yeterli kanıt değildir:
şema geçişleri, çalışan arka ucu ve sahibi tanımlayan güncel, kalıcı olarak
okunabilir bir sertifika gerektirir.
`pnpm --filter @omnitron-dev/omnitron test:private-storage` komutu derlenmiş
çalışma zamanına karşı süreçler arası yazıcı dışlamasını, tekrarlanan
okuyucuları, işlenmiş (committed) görünürlüğü ve dosya izinlerini denetler; CI
derlemesi değişiklikleri kabul etmeden önce bunu çalıştırır.

## Daemon zamanlayıcısı — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

`titan-scheduler` üzerinde kayıtlı olan ve daemon'ın yaşam döngüsüne bağlı
küçük bir periyodik görev kümesidir. `registerDaemonJobs()` şunları bağlar:

| Görev                | Sıklık                                               | Notlar                                                 |
| -------------------- | ---------------------------------------------------- | ------------------------------------------------------ |
| `metrics-collection` | `monitoring.metrics.interval` (varsayılan 5 sn)      | Uygulama durumunu yoklar, `titan-metrics` ile kaydeder |
| `log-rotation`       | 60 sn                                                | `LogManager.checkRotation`                             |
| `session-cleanup`    | 5 dk                                                 | Yalnızca master (auth servisi / PG gerektirir)         |
| `alert-evaluation`   | `monitoring.healthCheck.interval` (varsayılan 15 sn) | Yalnızca master (PG gerektirir)                        |
| `fleet-heartbeat`    | `monitoring.healthCheck.interval` (varsayılan 15 sn) | Yalnızca master (PG gerektirir)                        |

Yalnızca master'a özgü görevler, auth / alert / fleet servislerinin bağlı
olmadığı bağımsız tek düğümlü kurulumlarda atlanır.

## Daemon yapılandırması {#daemon-configuration}

Daemon'ın kendi yapılandırması (proje / ekosistem yapılandırması değil)
`DEFAULT_DAEMON_CONFIG` nesnesinde bulunur — çoğu operatör buna hiç dokunmaz.
Değerler:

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
| `cluster.leaseTtlMs`                 | `15 000 ms`                                     |
| `cluster.heartbeatInterval`          | `2 000 ms`                                      |
| `secrets.provider`                   | `file`                                          |
| `secrets.path`                       | `~/.omnitron/secrets.enc`                       |
| `healthMonitor.intervalMs`           | `60 000` (1/dk)                                 |
| `healthMonitor.concurrency`          | `20`                                            |
| `healthMonitor.offlineTimeoutMs`     | `90 000`                                        |
| `healthMonitor.retentionDays`        | `90` (çalışma süresi geçmişi)                   |
| `healthMonitor.uptimeIntervalMs`     | `86 400 000` (çubuk segmenti başına 24 sa)      |

`omnitron up` üzerindeki CLI bayrakları veya daemon yapılandırma dosyası
aracılığıyla geçersiz kılınabilir (gelişmiş düzey — proje ekosistem
yapılandırmasının bir parçası değildir).

### Console istek sınırları {#console-request-limits}

Daemon, HTTP ve WebSocket arasında tek bir Netron sınırlayıcı paylaşır. Daemon ayarlarında `requestRateLimit` değerini yapılandırın. Varsayılan değerleri 60 saniyelik pencere başına istemci başına 3.000 istek ve toplam 6.000 istektir. Aktarım protokolünü değiştirmek veya başka bir sekme açmak aynı kotayı tüketir. Eski `httpRateLimit` ayarı her iki dinleyiciyi de kapsar. Her iki ayar da mevcutsa `requestRateLimit` önceliklidir.

Console ağ geçidi, HTTP ve WebSocket üzerinde `X-Forwarded-For` ve `X-Real-IP` başlıklarının üzerine yazar. Varsayılan `trustProxy: false` ayarıyla, aynı vekil sunucu (proxy) arkasındaki istemciler onun soket adresi kotasını paylaşır. `trustProxy: true` ayarını yalnızca yukarı akış (upstream) dinleyicilerine erişim söz konusu güvenilir vekil sunucuyla sınırlandırıldığında etkinleştirin. Yerel yönetimsel Unix soketinin kendi işletim sistemi erişim sınırı vardır. [Netron istek bütçeleri](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## RPC yüzeyi — `OmnitronDaemon` servisi {#rpc-surface--omnitrondaemon-service}

Daemon, Netron veri yoluna `@Service({ name: 'OmnitronDaemon' })` servisini kaydeder.
[`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/src/daemon/daemon.rpc-service.ts) üzerinden doğrulanmıştır.

Daemon her istek için aşağıdaki rolleri kontrol eder.

| Rol          | Üyeler                               | Yöntemler                                                               |
| ------------ | ------------------------------------ | ----------------------------------------------------------------------- |
| Kontrol düzlemi okuma | `viewer`, `operator`, `admin`, kimliği doğrulanmış `service_role` | `list`, `getApp`, `status`, `getMetrics`, `getHealth`, `getLogs`, `inspect`, `inspectInstalledArtifacts`, `getDependencyGraph`, `getWatchStatus` |
| Kontrol düzlemi işlemi | `operator`, `admin`, kimliği doğrulanmış `service_role` | `getEnv` (sansürlenmiş değerler), `attestApplicationOwner` |
| `operator`   | `operator`, `admin`                  | `startApp`, `startAll`, `stopApp`, `stopAll`, `restartApp`, `restartAfterChange`, `restartAll`, `reloadApp`, `scale`, `enableWatch`, `disableWatch` |
| `admin`      | Yalnızca `admin`                     | `shutdown`, `reloadConfig`, `setMetricsEnabled`, `exec`, `revealEnv` |
| anonim       | soket erişimi olan herkes            | `ping` (allowAnonymous) |

### Amaca göre yöntemler {#methods-by-intent}

#### Uygulama yaşam döngüsü (`operator`) {#app-lifecycle-operator}

| Yöntem                                                          | Dönüş Değeri                     |
| --------------------------------------------------------------- | -------------------------------- |
| `startApp({ name })`                                            | `ProcessInfoDto`                 |
| `startAll()`                                                    | `ProcessInfoDto[]`               |
| `stopApp({ name, force?, timeout? })`                           | `{ success: boolean }`           |
| `stopAll({ force? })`                                           | `{ count: number }`              |
| `restartApp({ name })`                                          | `ProcessInfoDto`                 |
| `restartAfterChange({ name, generation, definitionRevision })`   | `SourceRefreshReceipt`           |
| `restartAll()`                                                  | `ProcessInfoDto[]`               |
| `reloadApp({ name })`                                           | `ProcessInfoDto`                 |
| `scale({ name, process, instances })`                                    | `ProcessInfoDto`                 |

`scale`, açıkça tanımlanmış bir havuz sürecini (pool process) ve pozitif bir güvenli tam sayıyı (safe integer) gerektirir.
Mevcut `ProcessInfoDto` nesnesini döndürür; seçilen havuzun gözlemlenen `instances` değerini ve değişmeyen `declaredInstances` değerini öğrenmek için `processes` alanını okuyun. Yeniden boyutlandırma yeniden başlatmaya kadar geçerlidir ve otomatik ölçeklendirmeyi etkin bırakır. Sahip (owner), havuzun yapılandırılmış sınırlarını zorunlu kılar ve `processPoolResize@1` yeteneğini duyurmalıdır; daha eski bir sahip değişiklik yapmadan önce isteği reddeder. Bu isteğe bağlı yetenek, sahip değişmediği sürece arka uç (backend) güncellemesini engellemez.

`restartAfterChange`, SDK izleme (watch) modu tarafından kullanılan otomatik kaynak yenileme (source-refresh) işlemidir. `getWatchStatus()` içinde gözlemlenen kanonik uygulama adını, nesil (generation) bilgisini ve bildirim revizyonunu (declaration revision) sağlayın. Yürütme sahibi `sourceRefresh@1` yeteneğini duyurmalıdır; yeniden başlatmadan önce bayat bağlamaları (stale bindings), devre dışı bırakılmış izlemeyi ve sabitlenmiş sürüm (pinned release) uygulamalarını reddeder. Yanıt, sahibinin birebir `SourceRefreshReceipt` çıktısıdır: `{ process, source }`. `process` yeni bir çevrimiçi nesli onaylar; `source` ise aynı nesli `name`, `directory` ve `definitionRevision` alanlarıyla birlikte taşır. Sonraki bir envanter okuması bu onayın yerine geçemez. Başarılı bir derleme tek başına bir uygulamanın o derlemeyi yüklediğini kanıtlamaz. Uygulama sağlık yoklamaları (health probes) yenileme makbuzundan ayrı kalır.

#### İnceleme (`viewer`) {#inspection-viewer}

| Yöntem                                                          | Dönüş Değeri                     |
| --------------------------------------------------------------- | -------------------------------- |
| `list()`                                                        | `ProcessInfoDto[]`               |
| `getApp({ name })`                                              | `ProcessInfoDto`                 |
| `status()`                                                      | `DaemonStatusDto`                |
| `getMetrics({ name? })`                                         | `AggregatedMetricsDto`           |
| `getHealth({ name? })`                                          | `AggregatedHealthDto`            |
| `getLogs({ name?, lines? })`                                    | `LogEntryDto[]`                  |
| `inspect({ name })`                                             | `AppDiagnosticsDto`              |
| `inspectInstalledArtifacts({ names })`                          | Uygulama başına kurulu yapıt (artifact) kanıtı |
| `getDependencyGraph({ name })`                                  | Grafik nesnesi                   |
| `inspectSourceWatch({ name })` | Uygulamanın mevcut kaynak gözlemi ve son sahip makbuzu |
| `getWatchStatus()`                                              | `{ enabled, watching, apps: WatchedApplication[] }` |

#### Sahip ve ortam incelemesi {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })`, gözlemlenen sahibinin temiz derleme damgasını döndürür. Düğüm (node), etkin denetleyici kirasını (controller lease) kontrol eder. Eski (legacy) bir sahip için kirayı tekrar kontrol etmeden önce denetlenen süreci ve mühürlü çalışma zamanını (sealed runtime) doğrular. Normal durum yoklaması disk taraması yapmaz.
Bkz. [uygulama sürümü kabulü](./releases.md#build-and-inspect).

`getEnv({ name })`, sansürlenmiş ortam değişkeni değerlerini döndürür. `revealEnv({ name })` bir yönetici gerektirir ve açık değerleri yalnızca denetim (audit) veritabanı yazma işlemini onayladıktan sonra serbest bırakır. Denetim depolaması olmayan bir düğüm yine de sansürlenmiş değerleri döndürebilir.

#### İzleme kontrolü (`operator`) {#watch-control-operator}

| Yöntem                                                          | Dönüş Değeri                     |
| --------------------------------------------------------------- | -------------------------------- |
| `enableWatch({ apps? })`                                        | `{ watching: WatchedApplication[] }` |
| `suspendSourceWatch` | Tek bir uygulama için gözlemi bekletir ve makbuzunu döndürür |
| `resumeSourceWatch` | O makbuzla tanımlanan kaydı geri yükler |
| `disableWatch()`                                                | `{ success: boolean }`           |

#### Yönetici (`admin`) {#admin-admin}

| Yöntem                                                          | Dönüş Değeri                     |
| --------------------------------------------------------------- | -------------------------------- |
| `shutdown({ force? })`                                          | `{ success: boolean }`           |
| `reloadConfig()`                                                | `{ success: boolean }`           |
| `setMetricsEnabled({ name?, enabled })`                         | `{ success: boolean }`           |

#### Kalp atışı (anonim) {#heartbeat-anonymous}

| Yöntem                                                          | Dönüş Değeri                     |
| --------------------------------------------------------------- | -------------------------------- |
| `ping()`                                                        | `{ uptime, version, pid }`       |

#### RPC tesisatı (`admin`) {#rpc-plumbing-admin}

| Yöntem                                                          | Dönüş Değeri                     |
| --------------------------------------------------------------- | -------------------------------- |
| `exec({ name, service, method, args })`                         | `unknown` (çağrılan yöntem ne döndürürse) |

`exec`, `omnitron exec api users findById u_42` komutunun yönlendirildiği
yöntemdir. **Yönetici iznine tabidir (admin-gated)** — yönetilen bir uygulama üzerinde
keyfi yöntemler çağırmak ayrıcalıklı bir işlemdir.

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

Unix soketi kimlik doğrulama atlaması (auth-bypass) **kasıtlıdır**: `0o600` dosya modu,
soketi yalnızca daemon'ın UID'sinin açabileceği anlamına gelir. İşletim sistemi sokete
yazmanıza güveniyorsa daemon da isteğe güvenir. TCP ve HTTP ise
her zaman JWT gerektirir.

## Daemon istemcisi — `daemon-client.ts` {#daemon-client--daemon-clientts}

Operatör API'si, tipli yerel istemciyi `@omnitron-dev/omnitron/operations`
üzerinden sunar. Daemon sahibinin Unix soketine bağlanır ve yerel CLI ile
aynı yetkiye sahiptir. Bu istemciyi tarayıcı kodunda değil, operatör
makinesinde tutun.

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

Yerel ve filo (fleet) TCP istemcileri aynı bağlantı yaşam döngüsü yönetimini paylaşır. Eşzamanlı
çağrılar tek bir bağlantı denemesini paylaşır; tutulan servis tutamaçları (service handles),
arka uç değiştirildikten sonra yeniden bağlanır. Bağlanma, erişilebilirlik ve kapatma (teardown)
aşamalarının ayrı zaman/deneme sınırları vardır. Uçuş sırasında (in-flight) kaybolan bir yanıt,
çağrıyı yeniden oynatmadan reddeder. Arka uç değişiklikleri boyunca istemciyi elinde tutan bir
uygulamayı yükseltmeden önce [uzun ömürlü RPC istemcileri](./backend-handoff.md#long-lived-rpc-clients)
bölümüne bakın.

## Otomatik yeniden başlatma ve geri çekilme (backoff) {#auto-restart-and-backoff}

Uygulamalar ekosistemin `supervision` ayarlarını miras alır. Tek bir uygulama için bunları
`apps[].restartPolicy` ile geçersiz kılabilirsiniz. Varsayılan olarak, 60 saniyelik kayan bir
pencerede en fazla beş otomatik yeniden başlatma başlayabilir. İlk yeniden deneme 1 sn bekler.
Aynı penceredeki sonraki yeniden denemeler 30 sn'ye kadar üstel geri çekilme (exponential backoff)
kullanır. Otomatik yeniden denemeleri devre dışı bırakmak için uygulamanın yeniden başlatma
politikasında `maxRestarts: 0` veya `enabled: false` ayarlayın.

Klasik bir betik yeniden deneme hakkını tüketir ve tekrar başarısız olursa, sahip onu
`crashed` olarak işaretler, `app:escalated` olayını yayar ve yeni bir bütçeyle tekrar
denemeden önce on dakika bekler. Titan tarafından denetlenen alt süreçler (children) için
tükenen bütçe, o alt sürecin otomatik kurtarılmasını sonlandırır. Kritik bir alt süreç
hatası kendi denetleyicisine (supervisor) yükseltilir.

Geri çekilme veya soğuma (cool-down) sırasında bekleyen başlatmayı iptal etmek için
`omnitron stop <app>` kullanın. Yeni bir başlatma istenene kadar uygulama durdurulmuş olarak
kalır. Hazır olduğunuzda `omnitron start <app>` çalıştırın. Durdurulmuş bir yığın (stack) için
uygulamalarını birlikte geri yüklemek üzere `omnitron stack start <project> <stack>` kullanın.

## Hata senaryoları {#failure-scenarios}

| Senaryo                                          | Daemon ne yapar                                                   |
| ------------------------------------------------ | ----------------------------------------------------------------- |
| Klasik uygulama istenen durdurma sırasında çıkar | Uygulamayı durdurulmuş olarak işaretler                           |
| Klasik uygulama beklenmedik şekilde çıkar        | Çıkışı kaydeder ve yapılandırılmış yeniden başlatma politikasını uygular |
| Alt süreç askıda kalır (kalp atışı yok)          | Sağlık yoklaması başarısız olur; ek süreden (grace period) sonra yeniden başlatır |
| Daemon'ın kendisi çöker                          | systemd / launchd yeniden başlatır; kalıcı SQLite durumu yeniden yüklenir |
| Kilit dosyası PID'si canlı ama daemon kilitlenmiş | `omnitron kill` kilidi zorla kaldırır                             |
| İki `omnitron up` komutu yarışır                 | İkinci komut PID kilidini kaybeder; hatayla çıkar                 |
| Durumu kalıcı hale getirirken depolama hatası    | Hata seviyesinde günlük kaydı düşer; bellek içi durum devam eder; sonraki boşaltmada (flush) yeniden dener |
| Disk dolu                                        | Durum kalıcılığı + günlükler yüksek sesle (açıkça) başarısız olur |
| Küme bölünmesi (cluster.enabled)                 | Her iki taraf da lider seçebilir; manuel `step-down` ile çözülür  |

## İşletim kılavuzu {#operating-runbook}

| Hedef                                      | Komut                                            |
| ------------------------------------------ | ------------------------------------------------ |
| Daemon ayakta mı?                          | `omnitron ping`                                  |
| Şu anda neler çalışıyor?                   | `omnitron status` / `omnitron --json status`     |
| Kapatmaya zorla                            | `omnitron down` (kontrollü) veya `omnitron kill` (zorla) |
| Değiştirilen daemon başlangıç ilkesini uygula | Bir [arka uç değişimi](./backend-handoff.md) hazırlayın ve gözden geçirin veya bir yeniden başlatma planlayın |
| Kilit sahibini gör                         | `cat ~/.omnitron/daemon.pid`                     |
| Değişim/kurtarma durumunu incele           | `omnitron backend status`                        |

Bir süreci sıfırlamak için `daemon-state.db` dosyasını silmeyin: bu dosya proje ve düğüm
kayıtlarını, yürütme niyetini ve yedekleme dizinini de tutar. `secrets.enc` dosyasını
silmek dosya sağlayıcı kasasını yok eder. Bu depoları yalnızca gözden geçirilmiş bir veri kaybı
ve geri alma planıyla birlikte doğrulanmış bir yedekten kurtarın. Süreç değişiklikleri için normal
uygulama ve yığın yaşam döngüsü komutlarını kullanın.

## Anti-kalıplar {#anti-patterns}

- **Daemon durum veritabanını elle düzenlemek.** Kalıcı durum
  elle düzenlenebilir bir JSON dosyasında değil, bir SQLite veritabanında
  (`~/.omnitron/data/daemon-state.db`) tutulur. Şema değişebilir; doğrudan müdahale
  ederseniz bir sonraki yeniden başlatmanın bozulmasına yol açabilirsiniz. Durum
  değişikliklerini yönetmek için CLI kullanmayı tercih edin.
- **Aynı `~/.omnitron/` dizinine karşı iki daemon çalıştırmak.**
  Kilit için rekabet ederler. Birden fazla daemon için farklı ana
  dizinler gerekir.
- **TCP portunu JWT gizli anahtarı olmadan dışa açmak.** Porta erişebilen
  herkes en azından inceleme yapabilir ve varsayılan rollerle işletim / yönetim
  yetkisine sahip olabilir. `9700` portunu açmadan önce kimlik doğrulamayı yapılandırın.
- **`kill` komutunu rutin bir işlem gibi kullanmak.** Zorla kapatma, kontrollü
  kapatmayı atlar — bekleyen günlükler kaybolabilir, alt süreçler init tarafından
  devralınabilir. Önce `down` kullanın.
- **Daemon çalışırken kilit dosyasını kaldırmak.** Sonrasında iki daemon'un
  aynı anda başlayabileceği tutarsız bir duruma yol açar.

## Kaynak çalışma zamanını güncelleme {#updating-a-source-runtime}

Bağlı modda daemon, uygulama süreçlerini doğrudan denetler. Daemon'u değiştirmek
kontrollü bir bakım penceresi gerektirir. Yerleşik bir sahip (resident owner), arka uç güncellemesi
boyunca çalışan uygulamaları koruyabilir. [Devir prosedürünü](./backend-handoff.md) seçmeden önce
bildirilen yürütme modunu kontrol edin.

1. Etkin derlemeyi, etkinleştirilmiş yığınları, uygulama durumlarını ve uzak düğüm
   süreç kimliklerini kaydedin. Geri alma için gereken daemon yapılandırmasını, hesap veritabanını,
   proje kayıt defterini, çalışma zamanı bağımlılıklarını ve derlemeleri yedekleyin. Kalıcı veri
   birimlerini ve mevcut deney kayıtlarını koruyun.
2. Hedef revizyonu ayrı olarak derleyin ve doğrulayın. Deponun tam `packageManager`
   sürümünü kullanın ve yerel bağımlılıkları kurulu servis tarafından kullanılan Node
   yürütülebilir dosyasıyla test edin. Paket yöneticisini bu servisin erişebileceği
   kalıcı bir yolda tutun.
3. İzlenen bir çalışma kopyasını değiştirmeden önce işletim sistemi denetleyicisini devreden çıkarın.
   Sahip olunan uygulama süreçlerinin durmasını bekleyin. Temiz çalışma kopyalarını ileri sarın ve
   doğrulanmış kilit dosyalarından kurulum yapın; diğer dalları ve yerel yapılandırmayı koruyun.
4. Her kaynak uygulamanın bağdaştırıcısını ve Titan'ı dondurulmuş kilit dosyasından kurun.
   Bunlar tek bir fiziksel Titan paketine çözümlenmelidir. Daemon kendi SDK'sını
   kullanabilir. Eski bir kurulumu yükseltirken etkin sahibin yeteneklerini kontrol edin.
   Yayımlanmış dağıtımlar sabitlenmiş çerçeve yapıtlarını kullanır.
5. Daemon'u ve Console'u aynı revizyondan derleyin, ardından işletim sistemi denetimini geri yükleyin.
   Etkinleştirilmiş her yığını ve alt süreçlerini kaydedilen temel durumla karşılaştırarak kontrol edin.
   Yanıt veren bir daemon, uygulamalarının başlatmayı tamamladığı anlamına gelmez.
6. Console'u yeniden yükleyin ve [erişim denetimlerini](./access.md),
   [SSH ana bilgisayar kimliğini ve oturumlarını](./terminal.md), uygulama sağlığını ve denetim
   kayıtlarını doğrulayın. Yerel bir yükseltmede uzak düğüm süreçlerinin değişmeden kaldığını onaylayın.

Kaydedilmiş paket ağaçları kullanılamadığında değişmez deney bildirimlerini olduğu gibi
koruyun. Özgün ortamı kurtarın veya ayrı olarak kaydedilmiş bir deney oluşturun;
eski özet değerlerini değiştirmek tekrarlanabilirliğini geçersiz kılar.


### Yürütme devri: mimari sınır {#execution-handoff-architecture-boundary}

Bağlı modda kontrol daemon'u Titan PM denetleyicilerine, fork IPC
kanallarına, işçi iş parçacıklarına ve uygulama yönlendirmesine sahiptir. Fork işçileri üst süreç bağlantısı kesildiğinde sonlanır; üst-ölüm bekçisi
ve soğuk başlatma temizleyicisi bu sahipliği zorunlu kılar. Yalnızca `stopAll` işlevini devre dışı bırakmak veya
PID'leri yeniden kullanmak, süreç içi işçilerin kaybolmasına ya da yönetilmeyen süreçlerin oluşmasına yol açar.

Yerleşik modda ayrı olarak denetlenen bir yürütme sahibi, arka uç değişimleri boyunca
uygulama süreçlerini, iş parçacıklarını, yeniden başlatma ilkesini, günlük yakalamayı, metrikleri ve
alt süreç kayıt defterini yönetmek için Titan PM kullanır. Omnitron,
proje orkestrasyonunu ve RBAC'yi elinde tutarak kimliği doğrulanmış,
yerel Netron RPC üzerinden iletişim kurar. Bir denetleyicinin bağlanabilmesi için özel bir soket ve kalıcı bir ana bilgisayar kimliği
doğrulanmalıdır; yalnızca PID varlığı kimlik kanıtı değildir.

Sahiplik devri, tekdüze artan bir çitleme dönemi ve tek bir etkin yazıcı gerektirir.
Yeni denetleyiciyi hazırlayın, istenen yapılandırmasını ana bilgisayarın gerçek kayıt defteriyle
uzlaştırın, ardından yazıcı kirasını atomik olarak devredin. Komutlar dönem ve işlem
kimliği taşır; ana bilgisayar eski yazıcıları reddeder ve yeniden denemeleri tekilleştirir.
Bir denetleyici kesintisi mevcut işleri denetim altında bırakırken, yeni değişiklikler
yetkilendirme ve sahiplik doğrulanana kadar durur. Telemetri sınırlı,
gözlemlenebilir bir arabelleğe sahiptir ve sessiz kayıp yerine onaylarla devam eder.

Yetenekleri incelemek, adayı hazırlamak, denetleyicileri değiştirmek ve geri almayı doğrulamak için
[arka uç devir prosedürünü](./backend-handoff.md) kullanın. Mevcut bağlı işçilerin taşınması kontrollü bir yeniden başlatma gerektirir;
yalnızca yürütme ana bilgisayarı tarafından halihazırda sahiplenilen işçiler sonraki kontrol-daemon
güncellemelerinden sağ çıkabilir. Değişmez uygulama çalışma zamanları ve deney kayıtları
denetleyici yükseltmelerinden ayrı tutulmalıdır.

## Ayrıca bkz. {#see-also}

- [Mimari](./architecture.md) — daemon'un genel resimdeki
  yeri
- [Orkestratör](./orchestrator.md) — daemon'un uygulamaları devrettiği bileşen
- [Servisler referansı](./services-reference.md) — 19 RPC servisinin tamamı
- [CLI](./cli.md) — bu daemon ile konuşan tüm komutlar
