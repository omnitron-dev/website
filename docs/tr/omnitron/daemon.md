---
sidebar_position: 4
id: "tr/omnitron/daemon"
slug: "/tr/docs/omnitron/daemon"
title: "Arka Plan Süreci (Daemon)"
description: "Uzun ömürlü denetleyici — yaşam döngüsü, durum yönetimi ve RPC yüzeyi."
locale: "tr"
canonicalId: "omnitron/daemon"
canonicalSha256: "3668e8ff6a657443"
---

# Arka Plan Süreci (Daemon) {#daemon}

Arka uç; CLI, Console ve mesh ağına hizmet verir. Varsayılan birleşik (coupled) modda
uygulama süreçlerinin sahipliğini de üstlenir. İsteğe bağlı yerleşik yürütme
(resident execution) modu ise bu süreçleri ayrı bir sahip altında tutar; böylece
arka uç, uygulamalar yeniden başlatılmadan değiştirilebilir. İlk bakım penceresi,
desteklenen ortamlar, yapıt doğrulaması ve kurtarma süreçleri için
[arka uç değişimi](./backend-handoff.md) belgesine bakın.

Aşağıdaki yaşam döngüsü birleşik modu açıklar. Yerleşik modda arka uç
emekliye ayrıldığında sahip süreç korunur; ancak açık bir kapatma komutu
yine de uygulamaları durdurur.

`src/daemon/` dizinine göre doğrulanmıştır:

:::filetree{title="daemon/"}
- `daemon.ts` — ana arka plan süreci sınıfı
- `daemon.rpc-service.ts` — Netron'a bakan servis
- `daemon.module.ts` — Titan modül bağlantıları
- `daemon-client.ts` — Tipli RPC istemcisi (CLI tarafından kullanılır)
- `daemon-entry.ts` — Bağımsız giriş noktası
- `daemon-scheduler.ts` — Periyodik görev zamanlayıcısı
- `pid-manager.ts` — PID dosya kilidi + canlılık taraması
- `daemon-state-store.service.ts` — İşlemsel (transactional) SQLite durum depolaması
- `state-store.ts` — Uygulama anlık görüntüleri ve yürütme niyeti
- `execution-owner.ts` — Bağımsız uygulama sahibi
- `backend-supervisor.ts` — Arka uç koruyucusu
- `backend-upgrade.ts` — Doğrulanmış arka uç devri
:::

## Yaşam Döngüsü {#lifecycle}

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

Bir master düğüm, Titan sağlayıcıları (providers) erken başlatmadan önce
kontrol düzlemi veritabanını hazırlar. Ön plandaki CLI, ayrılmış (detached) CLI
ve yerel denetim (native supervision) bu yolu ortak kullanır. Yapılandırılmış
bir `OMNITRON_DATABASE_URL`, yerel bir PostgreSQL konteyneri oluşturmadan
sağlanan veritabanını kullanır. `--no-infra` seçeneği Docker sağlamayı atlar,
ancak yine de ortak Kysera geçiş (migration) çalıştırıcısı üzerinden master
şemasını başlatır. Bir slave düğüm kendi SQLite yaşam döngüsünü korur ve
PostgreSQL'e bağlanmaz.

Arka uç devri (handoff) sırasında bu aşama yalnızca şema uyumluluğunu doğrular;
sağlama (provisioning) veya geçiş (migration) yapmaz. Veritabanı veya geçiş
hataları, yerleşik sahip sahiplenilmeden veya dinleyiciler yayınlanmadan önce
başlatmayı durdurur ve somut nedeni önyükleme tanılamasında korur. Bir arka ucu
değiştirmeden önce şema değişikliklerini hazırlayın.

`omnitron up` ayrılmış bir arka plan süreci (daemon) başlatır ve hem alt süreç
hem de IPC olay döngüsü referanslarını serbest bırakır. Arka plan süreci çalışmaya
devam ederken CLI, hazırlık kontrollerinin ardından çıkış yapar. Başlatma
sırasındaki stderr çıktısı, RPC kullanılabilir hale gelmeden önceki hatalar da
dahil olmak üzere komut tarafından bildirilen önyükleme günlüğüne eklenir.

Nodes API, kayıtlı her düğüm için `getNodeDaemonStatus`, `getNodeDaemonHealth`
ve `getNodeDaemonMetrics` uç noktalarını sunar. Yerel istekler CLI ile aynı
canlı arka plan süreci okuyucularını kullanırken, uzak istekler kimliği
doğrulanmış mesh ağını kullanır. `reachable: false` sonucu hata nedenini
içerir ve yanıt döndürmez. Bu bir sağlık kararı değildir ve uzak bir hata
hiçbir zaman yerel düğümün verilerine geri düşmez (fallback).

### Başlatma sırasında kapatma {#shutdown-during-startup}

Arka plan süreci, Titan kendi sinyal işleyicilerini kurmadan önce temizleme
işlemini kaydeder. Başlatma sırasında `SIGTERM` veya `SIGINT` gelirse, yeni
başlatma aşamalarını ve etkin yığınları (stacks) başlatmayı durdurur. Titan'ın
ilk kapatma görevi, temizlik işlemi kaynakları kapatmadan önce mevcut başlatma
işleminin ve sürmekte olan sağlık izleyici başlatma veya yeniden başlatma
işlemlerinin tamamlanmasını bekler. Mevcut Titan kapatma zaman aşımı hâlâ
geçerlidir: tamamlanamayan bir işlem, başarılı bir temizlik olarak değil, bir
kapatma hatası olarak raporlanır.

Kesintiye uğrayan bir başlatma, `daemon.started` olayını veya yedek bir arka
ucun hazır olduğunu duyurmaz. Kapatma beklerken gerçek bir işlem başarısız
olmuşsa başlatma tanılaması hata olarak kalır. Yalnızca arka ucu sonlandığında
yerleşik sahibin uygulamaları çalışmaya devam eder; açıkça çalıştırılan
`omnitron down` ise yine uygulama kapatma isteği gönderir. Olay döngüsü
izleme ve yeniden yükleme sinyal işleyicisi arka uç ile birlikte elden
çıkarılır.

## PID yöneticisi — `pid-manager.ts` {#pid-manager--pid-managerts}

`~/.omnitron/daemon.pid` kilit dosyasının sahibidir. Sorumlulukları:

- **Önyüklemede edinme (Acquire):** `process.pid` değerini özel (exclusive)
  açma kipiyle dosyaya yazar. Dosya zaten varsa ve içindeki PID hâlâ
  canlıysa işlemi iptal eder.
- **İmza doğrulaması.** PID dosyası `${process.pid}\n${process.argv[1]}\n`
  bilgisini (PID ve giriş noktası betik yolu, `PidManager.currentSignature()`)
  kaydeder. Çalışan bir sürece sinyal (`SIGTERM`/`SIGKILL`) göndermeden önce
  `PidManager`, yeniden kullanılmış (recycled) bir PID'e yanlışlıkla sinyal
  gönderilmemesi için canlı işletim sistemi süreç ömrünü (`readProcessLifetime(pid)`)
  doğrular.
- **İsteğe bağlı eski kilit temizliği.** `cleanupStale(socketPath)`, isteğe
  bağlı olarak (örneğin `omnitron up` ve `awaitExit` sırasında) canlılığı ve
  soket erişilebilirliğini kontrol eder; önceki sahibi kilidi serbest
  bırakmadan çöktüyse kilidi geri alır.
- **Serbest bırakma (Release):** `SIGTERM` / `SIGINT` / normal çıkış
  durumunda kilidi kaldırır.

`omnitron up` "daemon already running" (arka plan süreci zaten çalışıyor)
bildirimini verdiğinde tetiklenen kontrol budur.

## Durum deposu — `state-store.ts` {#state-store--state-storets}

Arka plan sürecinin niyetini, diğer durum yüzeyleriyle (PID kilidi, proje
kayıt defteri, düğüm kayıt defteri, yedekleme dizini) aynı konumda bulunan
**SQLite tabanlı** bir anahtar/değer satırında (`DaemonStateStore`, `state_kv`
anahtarı `orchestrator:persisted-state`) kalıcı hale getirir. SQLite WAL
modundaki işlemler (transactions), eski `fsync` + atomik yeniden adlandırma
JSON yönteminin koruma sağladığı yarım yazma (torn-write) riskini ortadan
kaldırır. Yazma işlemleri dahili bir promise zinciri üzerinden sıraya konur;
böylece art arda yapılan `save()` çağrıları hiçbir zaman birbirine karışmaz.
Çağıranlar senkron bir API kullanır ve asıl yazma işlemi arka planda beklenir.

Kalıcı hale getirilen her uygulama kaydı `name`, `pid`, `status`,
`mode` (`classic` | `bootstrap`), `startedAt`, `restarts` ve `port`
alanlarını tutar:

| Mod         | Ne Zaman                                                        | Düzen                                                   |
| ----------- | --------------------------------------------------------------- | ------------------------------------------------------- |
| `classic`   | Uygulama klasik başlatıcı ile başlatıldığında (tekil fork)      | Uygulama başına bir PID + durum                         |
| `bootstrap` | Uygulama PM denetleyicisi ile başlatıldığında (süreç başına)    | Süreç başına PID + durum, üst uygulama bunları birleştirir |

**Eski sürümden geçiş.** SQLite tabanlı kodun ilk önyüklemesinde, eski bir
`~/.omnitron/state.json` dosyası varsa bir kez okunur, SQLite satırına
aktarılır ve dosya silinir (unlink). Bundan sonra JSON dosyası bir daha
oluşturulmaz.

Durum her durum geçişinde (başlatma, durdurma, çökme, yeniden başlatma)
kalıcı hale getirilir. Arka plan sürecinin kendisinin çökmesi satırı
tutarlı bir durumda bırakır — bir sonraki önyüklemede arka plan süreci
durumu yeniden yükler ve çalışmakta olan ne varsa tekrar başlatır.

### Dosya izinleri ve SQLite kilitleri {#file-permissions-and-sqlite-locks}

Durum, kurtarma sertifikaları ve günlük kaydı (log journal) POSIX sistemlerde
yalnızca sahibin erişebildiği dizinler (`0700`) ve dosyalar (`0600`) kullanır.
Açık bir SQLite veritabanı üzerindeki izin kontrolleri, başka bir dosya
tanımlayıcısı (descriptor) açıp kapatmadan meta verileri inceler. Aynı
inode için herhangi bir tanımlayıcının kapatılması — tanımlayıcı yalnızca
izinleri daraltmak için açılmış olsa bile — sürecin SQLite kilitlerini iptal
edebilir ([SQLite kilitleme rehberi](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)).

Mevcut izinlerin onarılması gerekiyorsa Omnitron, sembolik bağlantıları takip
etmeyen ve sahip kontrolü yapan işlemi kısa ömürlü ayrı bir Node sürecinde
gerçekleştirir ve sonucu doğrular. Zaten özel durumda olan veritabanları
alt süreç gerektirmez. Sembolik bağlantılar ve ek sabit bağlantılar (hard
links) reddedilir. Eşdeğer Windows koruması işletim sistemi ACL'lerine
dayanır; POSIX kipleri Windows erişim kontrolü sağlamaz.

Canlı veritabanları için SQLite'ın çevrimiçi yedekleme API'sini kullanın.
Canlı bir veritabanının WAL/SHM dosyalarını kopyalamayın, değiştirmeyin veya
kaldırmayın. Bellekte tutulan bir kurtarma durumu etkinleştirme için yeterli
kanıt değildir: şema geçişleri, çalışan arka ucu ve sahibi tanımlayan güncel,
kalıcı olarak okunabilir bir sertifika gerektirir.
`pnpm --filter @omnitron-dev/omnitron test:private-storage` komutu, derlenmiş
çalışma zamanına karşı süreçler arası yazıcı dışlamasını, tekrarlanan
okuyucuları, işlenmiş görünürlüğü ve dosya izinlerini denetler; CI derlemesi
değişiklikleri kabul etmeden önce bunu çalıştırır.

## Arka plan zamanlayıcısı — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

`titan-scheduler` üzerinde kayıtlı ve arka plan sürecinin yaşam döngüsüne
bağlı küçük bir periyodik iş kümesidir. `registerDaemonJobs()` şunları bağlar:

| İş                   | Sıklık                                             | Notlar                                                                        |
| -------------------- | -------------------------------------------------- | ----------------------------------------------------------------------------- |
| `metrics-collection` | `monitoring.metrics.interval` (varsayılan 5 sn)    | Uygulama durumunu yoklar, `titan-metrics` üzerinden kaydeder                  |
| `log-rotation`       | 60 sn                                              | `LogManager.checkRotation`                                                    |
| `session-cleanup`    | 5 dk                                               | Yalnızca master (kimlik doğrulama servisini / PG gerektirir)                  |
| `alert-evaluation`   | `monitoring.healthCheck.interval` (varsayılan 15 sn) | Master ve slave (kabul sırasında hemen çalışır, ardından `healthCheckInterval` ile) |
| `fleet-heartbeat`    | `monitoring.healthCheck.interval` (varsayılan 15 sn) | Yalnızca master (PG gerektirir)                                               |

Kimlik doğrulama / uyarı / filo (fleet) servislerinin bağlı olmadığı
bağımsız tek düğümlü (standalone single-node) bir kurulumda yalnızca master'a
özgü işler atlanır.

## Daemon yapılandırması {#daemon-configuration}

Daemon'ın kendi yapılandırması (proje / ekosistem yapılandırması değil)
`DEFAULT_DAEMON_CONFIG` nesnesinde yer alır; çoğu operatör buna hiç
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
| `secrets.provider`                   | `file` (SQLite `daemon-state.db` içinde canlı kasa) |
| `secrets.path`                       | `~/.omnitron/secrets.enc` (eski içe aktarma yolu) |
| `healthMonitor.intervalMs`           | `60 000` (dakikada 1)                           |
| `healthMonitor.concurrency`          | `20`                                            |
| `healthMonitor.offlineTimeoutMs`     | `90 000`                                        |
| `healthMonitor.startupTimeoutMs`     | `120 000`                                       |
| `healthMonitor.pingEnabled`          | `true` (`pingTimeout` `5 000`, `sshTimeout` `10 000`, `omnitronCheckTimeout` `15 000`) |
| `healthMonitor.retentionDays`        | `90` (çalışma süresi geçmişi)                   |
| `healthMonitor.uptimeIntervalMs`     | `86 400 000` (çubuk segmenti başına 24 sa)      |

`omnitron up` üzerindeki CLI bayrakları veya daemon yapılandırma
dosyası aracılığıyla geçersiz kılabilirsiniz (gelişmiş düzey — proje
ekosistem yapılandırmasının parçası değildir).

### Console istek sınırları {#console-request-limits}

Daemon, HTTP ve WebSocket arasında tek bir Netron sınırlayıcısı paylaşır. Daemon ayarlarında `requestRateLimit` yapılandırmasını kullanın. Varsayılan değerleri, 60 saniyelik pencerede istemci başına 3.000 istek ve toplamda 6.000 istektir. Aktarım katmanını değiştirmek veya başka bir sekme açmak aynı kotayı tüketir. Eski `httpRateLimit` ayarı her iki dinleyiciyi de kapsar. Her iki ayar da mevcutsa `requestRateLimit` önceliklidir.

Console ağ geçidi, HTTP ve WebSocket üzerinde `X-Forwarded-For` ve `X-Real-IP` başlıklarının üzerine yazar. Varsayılan `trustProxy: false` değeriyle, aynı proxy arkasındaki istemciler o proxy'nin soket adresi kotasını paylaşır. `trustProxy: true` ayarını yalnızca yukarı akış dinleyicilerine erişim o güvenilir proxy ile sınırlandırıldığında etkinleştirin. Yerel yönetimsel Unix soketinin kendi işletim sistemi erişim sınırı vardır. [Netron istek bütçeleri](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## RPC yüzeyi — `OmnitronDaemon` servisi {#rpc-surface--omnitrondaemon-service}

Daemon, Netron veri yolu üzerine `@Service({ name: 'OmnitronDaemon' })`
kaydını yapar.
[`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/src/daemon/daemon.rpc-service.ts)
üzerinden doğrulanmıştır.

Daemon, her istek için aşağıdaki rolleri kontrol eder.

| Rol          | Üyeler                               | Yöntemler                                                               |
| ------------ | ------------------------------------ | ----------------------------------------------------------------------- |
| Kontrol düzlemi okuma | `viewer`, `operator`, `admin`, kimliği doğrulanmış `service_role` | `list`, `getApp`, `status`, `getMetrics`, `getHealth`, `getLogs`, `inspect`, `inspectInstalledArtifacts`, `getDependencyGraph`, `getWatchStatus`, `inspectSourceWatch` |
| Kontrol düzlemi işlemi | `operator`, `admin`, kimliği doğrulanmış `service_role` | `getEnv` (sansürlenmiş değerler), `attestApplicationOwner` |
| `operator`   | `operator`, `admin`                  | `startApp`, `startAll`, `stopApp`, `stopAll`, `restartApp`, `restartAfterChange`, `restartAll`, `reloadApp`, `scale`, `enableWatch`, `disableWatch`, `suspendSourceWatch`, `resumeSourceWatch` |
| `admin`      | yalnızca `admin`                     | `shutdown`, `reloadConfig`, `setMetricsEnabled`, `exec`, `revealEnv` |
| anonim       | soket erişimi olan herkes            | `ping` (allowAnonymous) |

### Amacına göre yöntemler {#methods-by-intent}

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
| `scale({ name, process, instances })`                           | `ProcessInfoDto`                 |

`scale`, açıkça bildirilmiş bir havuz süreci ve pozitif bir güvenli tam sayı
gerektirir. Mevcut `ProcessInfoDto` nesnesini döndürür; seçilen havuzun
gözlemlenen `instances` ve değişmeyen `declaredInstances` değerleri için
`processes` alanını okuyun. Yeniden boyutlandırma yeniden başlatmaya kadar sürer
ve otomatik ölçeklendirmeyi etkin bırakır. Sahip (owner), havuzun yapılandırılmış
sınırlarını uygular ve `processPoolResize@1` yeteneğini duyurmalıdır; daha eski
bir sahip değişiklik yapmadan önce isteği reddeder. Bu isteğe bağlı yetenek,
sahip değişmeden kaldığında arka uç güncellemesini engellemez.

`restartAfterChange`, SDK izleme modu tarafından kullanılan otomatik kaynak
yenileme işlemidir. `getWatchStatus()` içinde gözlemlenen kanonik uygulama
adını, nesil (generation) değerini ve bildirim revizyonunu sağlayın. Yürütme
sahibi `sourceRefresh@1` yeteneğini duyurmalıdır; yeniden başlatmadan önce
bayat bağlamaları, devre dışı bırakılmış izlemeyi ve sabitlenmiş sürüm
uygulamalarını reddeder. Yanıt, sahibin birebir `SourceRefreshReceipt`
nesnesidir: `{ process, source }`. `process`, yeni bir çevrimiçi nesli
onaylar; `source` ise `name`, `directory` ve `definitionRevision` alanlarıyla
birlikte aynı nesli taşır. Daha sonraki bir envanter okuması bu onayın yerine
geçirilmemelidir. Başarılı bir derleme tek başına bir uygulamanın onu
yüklediğini kanıtlamaz. Uygulama sağlık yoklamaları yenileme alındısından ayrı
kalır.

#### İnceleme (`viewer`) {#inspection-viewer}

| Yöntem                                                          | Dönüş Değeri                     |
| --------------------------------------------------------------- | -------------------------------- |
| `list()`                                                        | `ProcessInfoDto[]`               |
| `getApp({ name })`                                              | `ProcessInfoDto`                 |
| `status()`                                                      | `DaemonStatusDto`                |
| `getMetrics({ name? })`                                         | `AggregatedMetricsDto`           |
| `getHealth({ name? })`                                          | `AggregatedHealthDto` (uygulama başına girdiler isteğe bağlı `observedAt` alanını içerir) |
| `getLogs({ name?, lines? })`                                    | `LogEntryDto[]`                  |
| `inspect({ name })`                                             | `AppDiagnosticsDto`              |
| `inspectInstalledArtifacts({ names })`                          | Uygulama başına kurulu yapıt kanıtı |
| `getDependencyGraph({ name })`                                  | Graf nesnesi                     |
| `inspectSourceWatch({ name })`                                  | Uygulamanın mevcut kaynak gözlemi ve son sahip alındısı |
| `getWatchStatus()`                                              | `{ enabled, watching, apps: WatchedApplication[] }` |

#### Sahip ve ortam incelemesi {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })` gözlemlenen
sahibin temiz derleme damgasını döndürür. Düğüm, etkin denetleyici kiralamasını
(lease) kontrol eder. Eski bir sahip için, kiralamayı yeniden kontrol etmeden
önce denetlenen süreci ve mühürlü çalışma zamanını doğrular. Normal durum
yoklaması disk taraması yapmaz. Bkz.
[uygulama sürümü kabulü](./releases.md#build-and-inspect).

`getEnv({ name })` sansürlenmiş ortam değerlerini döndürür. `revealEnv({ name })`
yönetici yetkisi gerektirir ve açık değerleri yalnızca denetim veritabanı yazma
işlemini onayladıktan sonra serbest bırakır. Denetim depolaması olmayan bir düğüm
yine de sansürlenmiş değerleri döndürebilir.

#### İzleme kontrolü (`operator`) {#watch-control-operator}

| Yöntem                                                          | Dönüş Değeri                     |
| --------------------------------------------------------------- | -------------------------------- |
| `enableWatch({ apps? })`                                        | `{ watching: WatchedApplication[] }` |
| `suspendSourceWatch`                                            | Tek bir uygulama için gözlemi bekletir ve alındısını döndürür |
| `resumeSourceWatch`                                             | Bu alındı tarafından tanımlanan kaydı geri yükler |
| `disableWatch()`                                                | `{ success: boolean }`           |

#### Yönetici (`admin`) {#admin-admin}

| Yöntem                                                          | Dönüş Değeri                     |
| --------------------------------------------------------------- | -------------------------------- |
| `shutdown({ force? })`                                          | `{ success: boolean }`           |
| `reloadConfig()`                                                | `{ success: boolean }`           |
| `setMetricsEnabled({ name?, enabled })`                         | `{ success: boolean }`           |

#### Nabız yoklaması (anonim) {#heartbeat-anonymous}

| Yöntem                                                          | Dönüş Değeri                     |
| --------------------------------------------------------------- | -------------------------------- |
| `ping()`                                                        | `{ uptime, version, pid }`       |

#### RPC altyapısı (`admin`) {#rpc-plumbing-admin}

| Yöntem                                                          | Dönüş Değeri                     |
| --------------------------------------------------------------- | -------------------------------- |
| `exec({ name, service, method, args })`                         | `unknown` (çağrılan yöntem ne döndürürse) |

`exec`, `omnitron exec api users findById u_42` komutunun yönlendirildiği
yöntemdir. **Yönetici yetkisiyle sınırlandırılmıştır** — yönetilen bir
uygulamada keyfi yöntemler çağırmak ayrıcalıklı bir işlemdir.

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

Unix soketinde kimlik doğrulamanın atlanması **kasıtlıdır**: `0o600` dosya modu,
soketi yalnızca daemon'ın UID'sinin açabileceği anlamına gelir. İşletim sistemi
sokete yazmanıza güveniyorsa, daemon da isteğe güvenir. TCP ve HTTP her zaman
JWT gerektirir.

## Daemon istemcisi — `daemon-client.ts` {#daemon-client--daemon-clientts}

Operatör API'si, tiplendirilmiş yerel istemciyi
`@omnitron-dev/omnitron/operations` üzerinden sunar. Daemon sahibinin Unix
soketine bağlanır ve yerel CLI ile aynı yetkiye sahiptir. Bunu tarayıcı kodunda
değil, operatör ana bilgisayarında tutun.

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
arka uç değişiminden sonra yeniden bağlanır. Bağlanma, erişilebilirlik ve kapatma
ayrı sınırlara sahiptir. Kaybolan bir uçuş halindeki yanıt, çağrıyı yeniden oynatmadan
reddeder. `@omnitron-dev/omnitron/operations` ayrıca ana bilgisayar otomasyonu,
statik varlık doğrulaması ve yetenek kontrolleri için `LONG_REQUEST_TIMEOUT`,
`assertExecutionCapabilities`, `PLATFORM_PROBE`, `parsePlatformProbe`,
`planProvisioning`, `summariseProvisioning`, `compileCustomRoutes` ve
`verifyLocalAssets` (`LocalAssetProof`) öğelerini de dışa aktarır. Arka uç
değişimleri boyunca bir istemciyi elinde tutan bir uygulamayı yükseltmeden önce
[uzun ömürlü RPC istemcileri](./backend-handoff.md#long-lived-rpc-clients)
bölümüne bakın.

## Otomatik yeniden başlatma ve geri çekilme {#auto-restart-and-backoff}

Uygulamalar ekosistemin `supervision` ayarlarını devralır. Bunları tek bir uygulama
için `apps[].restartPolicy` ile geçersiz kılabilirsiniz. Varsayılan olarak, 60 saniyelik
kayan bir pencerede en fazla beş otomatik yeniden başlatma başlayabilir. İlk yeniden
deneme 1 sn bekler. Aynı penceredeki sonraki yeniden denemeler 30 sn'ye kadar üstel
geri çekilme kullanır. Otomatik yeniden denemeleri devre dışı bırakmak için
uygulamanın yeniden başlatma politikasında `maxRestarts: 0` veya `enabled: false`
değerini ayarlayın.

Klasik bir betik yeniden deneme haklarını tüketip tekrar başarısız olursa, sahip onu
`crashed` olarak işaretler, `app:escalated` olayını yayar ve yeni bir bütçeyle
tekrar denemeden önce on dakika bekler. Titan tarafından denetlenen alt süreçler
için tükenen bir bütçe, o alt sürecin otomatik kurtarılmasını sonlandırır. Kritik bir
alt süreç arızası denetleyicisine yükseltilir.

Bekleyen başlatmayı iptal etmek için geri çekilme veya soğuma süresi boyunca
`omnitron stop <app>` komutunu kullanın. Uygulama yeni bir başlatma istenene kadar
durdurulmuş kalır. Hazır olduğunuzda `omnitron start <app>` çalıştırın. Durdurulmuş
bir yığın için uygulamalarını birlikte geri yüklemek üzere
`omnitron stack start <project> <stack>` kullanın.

## Arıza senaryoları {#failure-scenarios}

| Senaryo                                            | Daemon ne yapar                                                                                                                                                                                                       |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Klasik uygulama istenen bir durdurma sırasında çıkar | Uygulamayı durdurulmuş olarak işaretler                                                                                                                                                                             |
| Klasik uygulama beklenmedik şekilde çıkar          | Çıkışı kaydeder ve yapılandırılmış yeniden başlatma politikasını uygular                                                                                                                                             |
| Alt süreç takılır (heartbeat yok)                  | Sağlık yoklaması başarısız olur; ek süre sonrasında yeniden başlatır                                                                                                                                                 |
| Daemon'ın kendisi çöker                            | systemd / launchd yeniden başlatır; kalıcı SQLite durumu yeniden yüklenir                                                                                                                                             |
| Kilit dosyası PID'si canlı ancak daemon takılı kalmış | `omnitron kill` kilidi zorla kaldırır                                                                                                                                                                               |
| İki `omnitron up` yarışa girer                     | İkinci PID kilidini kaybeder; hata ile çıkar                                                                                                                                                                          |
| Durum kalıcılaştırılırken depolama hatası          | Hata düzeyinde günlükler; bellek içi durum devam eder; sonraki boşaltmada yeniden dener                                                                                                                               |
| Disk dolu                                          | Durum kalıcılığı + günlükler açıkça hata vererek başarısız olur                                                                                                                                                       |
| Küme bölünmesi (cluster.enabled)                   | Bölünen denetleyici PostgreSQL kiralama yetkisini kaybeder ve takipçi rolüne düşer; işçiler çitlenmemiş veya eski dönemli işlemleri reddeder (bkz. [Küme yük devretme](./cluster.md#connectivity-loss-and-database-failover)) |

## İşletim el kitabı {#operating-runbook}

| Amaç                                         | Komut                                                                                                    |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Daemon ayakta mı?                            | `omnitron ping`                                                                                          |
| Şu anda neler çalışıyor?                     | `omnitron status` / `omnitron --json status`                                                             |
| Zorla kapatma                                | `omnitron down` (düzgün) veya `omnitron kill` (zorla)                                                    |
| Değişen daemon başlatma politikasını uygula | Bir [arka uç değişimi](./backend-handoff.md) hazırlayıp gözden geçirin veya yeniden başlatma planlayın |
| Kilit sahibini gör                           | `cat ~/.omnitron/daemon.pid`                                                                             |
| Değişim/kurtarma durumunu incele             | `omnitron backend status`                                                                                |

Bir süreci sıfırlamak için `daemon-state.db` dosyasını silmeyin: bu dosya proje ve
düğüm kayıtlarını, şifrelenmiş gizli bilgi kasasını (`state_kv`), yürütme niyetini
ve yedek dizinini tutar (eski `secrets.enc` dosyası varsa ilk yüklemede
`daemon-state.db` içine aktarılır ve kaldırılır). Bu depoları yalnızca gözden
geçirilmiş bir veri kaybı ve geri alma planıyla doğrulanmış bir yedekten kurtarın.
Süreç değişiklikleri için normal uygulama ve yığın yaşam döngüsü komutlarını
kullanın.

## Kaçınılması gereken yaklaşımlar {#anti-patterns}

- **Daemon durum veritabanını elle düzenlemek.** Kalıcı durum, elle düzenlenebilir
  bir JSON dosyasında değil, bir SQLite veritabanında (`~/.omnitron/data/daemon-state.db`)
  tutulur. Şema değişebilir; doğrudan müdahale ederseniz bir sonraki yeniden
  başlatmanın bozulma riskiyle karşılaşırsınız. Durum değişikliklerini yönetmek için
  CLI kullanmayı tercih edin.
- **Aynı `~/.omnitron/` dizinine karşı iki daemon çalıştırmak.** Kilit için
  birbirleriyle çatışırlar. Birden fazla daemon farklı ana dizinlere ihtiyaç duyar.
- **TCP portunu bir JWT gizli anahtarı olmadan açmak.** Porta erişebilen herkes en
  azından inceleme yapabilir ve varsayılan rollerle işlem / yönetim yetkisi elde
  edebilir. `9700` portunu açmadan önce kimlik doğrulamayı yapılandırın.
- **`kill` komutunu rutin bir işlem gibi kullanmak.** Zorla sonlandırma düzgün
  kapatmayı atlar — bekleyen günlükler kaybolabilir, alt süreçlerin üst süreci
  init olarak değişebilir. Önce `down` kullanın.
- **Daemon çalışırken kilit dosyasını kaldırmak.** Sonrasında iki daemon'ın
  başlayabildiği tutarsız bir duruma yol açar.

## Kaynak çalışma zamanını güncelleme {#updating-a-source-runtime}

Bağlı modda daemon uygulama süreçlerini doğrudan denetler. Onu değiştirmek
kontrollü bir bakım penceresi gerektirir. Yerleşik bir sahip ise bir arka uç
güncellemesi boyunca çalışan uygulamaları koruyabilir.
[Devir prosedürünü](./backend-handoff.md) seçmeden önce bildirilen yürütme modunu
kontrol edin.

1. Etkin derlemeyi, etkinleştirilmiş yığınları, uygulama durumlarını ve uzak düğüm
   süreç kimliklerini kaydedin. Geri alma için gereken daemon yapılandırmasını,
   hesap veritabanını, proje kaydını, çalışma zamanı bağımlılıklarını ve derlemeleri
   saklayın. Kalıcı veri birimlerini ve mevcut deney kayıtlarını koruyun.
2. Hedef revizyonu ayrı olarak derleyin ve doğrulayın. Deponun tam
   `packageManager` sürümünü kullanın ve yerel bağımlılıkları kurulu servis
   tarafından kullanılan Node yürütülebilir dosyasıyla test edin. Paket yöneticisini
   bu servisin erişebileceği kalıcı bir yolda tutun.
3. İzlenen bir çalışma kopyasını değiştirmeden önce işletim sistemi denetleyicisini
   kaldırın. Sahip olunan uygulama süreçlerinin durmasını bekleyin. Temiz çalışma
   kopyalarını ileri sarın ve doğrulanmış kilit dosyalarından kurulum yapın; diğer
   dalları ve yerel yapılandırmayı koruyun.
4. Her kaynak uygulamanın bağdaştırıcısını ve Titan'ı dondurulmuş kilit dosyasından
   kurun. Bunlar tek bir fiziksel Titan paketine çözümlenmelidir. Daemon kendi
   SDK'sını kullanabilir. Daha eski bir kurulumu yükseltirken etkin sahibin
   yeteneklerini kontrol edin. Yayımlanmış dağıtımlar sabitlenmiş çerçeve yapıtlarını
   kullanır.
5. Daemon'ı ve Console'u aynı revizyondan derleyin, ardından işletim sistemi
   denetimini geri yükleyin. Etkinleştirilmiş her yığını ve alt süreçlerini
   kaydedilen temel çizgiyle karşılaştırarak kontrol edin. Yanıt veren bir daemon,
   uygulamalarının başlatmayı tamamladığı anlamına gelmez.
6. Console'u yeniden yükleyin ve [erişim kontrollerini](./access.md),
   [SSH ana bilgisayar kimliğini ve oturumlarını](./terminal.md), uygulama
   sağlığını ve denetim kayıtlarını doğrulayın. Yerel bir yükseltme için uzak düğüm
   süreçlerinin değişmeden kaldığını onaylayın.

Kayıtlı paket ağaçları erişilebilir olmadığında değişmez deney bildirimlerini
bozmadan koruyun. Orijinal ortamı kurtarın veya ayrı olarak kayıtlı yeni bir deney
oluşturun; eski özet değerlerini değiştirmek tekrarlanabilirliğini geçersiz kılar.


### Yürütme devri: mimari sınır {#execution-handoff-architecture-boundary}

Bağlı modda kontrol daemon'ı Titan PM denetleyicilerine, fork IPC kanallarına,
işçi iş parçacıklarına ve uygulama yönlendirmesine sahiptir. Fork işçileri üst
süreç bağlantısı koptuğunda sonlanır; üst süreç ölümü gözetleyicisi ve soğuk
başlatma temizleyicisi bu sahipliği zorunlu kılar. Yalnızca `stopAll` işlevini
devre dışı bırakmak veya PID'leri yeniden kullanmak ya süreç içi işçileri
kaybeder ya da yönetilmeyen süreçler oluşturur.

Yerleşik modda ise ayrı olarak denetlenen bir yürütme sahibi, arka uç değişimleri
boyunca uygulama süreçlerini, iş parçacıklarını, yeniden başlatma politikasını,
günlük yakalamayı, metrikleri ve alt süreç kaydını yönetmek için Titan PM'i
kullanır. Omnitron proje orkestrasyonunu ve RBAC'yi elinde tutar ve kimliği
doğrulanmış yerel Netron RPC üzerinden iletişim kurar. Bir denetleyici
bağlanabilmeden önce özel bir soket ve kalıcı bir ana bilgisayar kimliği
doğrulanmalıdır; tek başına PID varlığı kimlik kanıtı değildir.

Sahiplik devri, monotonik bir çitleme dönemi ve tek bir etkin yazıcı gerektirir.
Yeni denetleyiciyi hazırlayın, istenen yapılandırmasını ana bilgisayarın gerçek
kaydıyla uzlaştırın, ardından yazıcı kiralamasını atomik olarak devredin.
Komutlar dönem ve işlem kimliği taşır; ana bilgisayar eski yazıcıları reddeder ve
yeniden denemeleri tekilleştirir. Bir denetleyici kesintisi mevcut işi denetim
altında bırakırken, yetkilendirme ve sahiplik doğrulanana kadar yeni değişiklikler
durur. Telemetri sınırlı, gözlemlenebilir bir tampona sahiptir ve sessiz kayıp
yerine alındı bildirimleriyle devam eder.

Yetenekleri incelemek, adayı hazırlamak, denetleyicileri değiştirmek ve geri
almayı doğrulamak için [arka uç devir prosedürünü](./backend-handoff.md) kullanın.
Mevcut bağlı işçilerin taşınması kontrollü bir yeniden başlatma gerektirir;
yalnızca yürütme ana bilgisayarının zaten sahip olduğu işçiler sonraki kontrol
daemon'ı güncellemelerinden sağ çıkabilir. Değişmez uygulama çalışma zamanları ve
deney kayıtları denetleyici yükseltmelerinden ayrı tutulmalıdır.

## Ayrıca bakınız {#see-also}

- [Mimari](./architecture.md) — daemon'ın daha geniş resimde nereye oturduğu
- [Orkestratör](./orchestrator.md) — daemon'ın uygulamaları devrettiği bileşen
- [Servisler referansı](./services-reference.md) — tüm 35 daemon RPC servisi (içe aktarılan `Health` dahil 36, ayrıca ana bilgisayara yerel `OmnitronPreservedDataOwner`)
- [CLI](./cli.md) — bu daemon ile konuşan her komut
