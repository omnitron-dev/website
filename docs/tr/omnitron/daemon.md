---
sidebar_position: 4
id: "tr/omnitron/daemon"
slug: "/tr/docs/omnitron/daemon"
title: "Arka Plan Servisi (Daemon)"
description: "Uzun süre çalışan denetleyici — yaşam döngüsü, durum yönetimi ve RPC yüzeyi."
locale: "tr"
canonicalId: "omnitron/daemon"
canonicalSha256: "1a378c6ff4b6e53f"
---

# Arka Plan Servisi {#daemon}

Arka uç; CLI, Console ve mesh ağına hizmet verir. Varsayılan bağlı (coupled) modda
uygulama süreçlerinin sahipliğini de üstlenir. İsteğe bağlı yerleşik (resident) yürütme
ise bu süreçleri ayrı bir sahipte tutar; böylece arka uç, uygulamalar yeniden
başlatılmadan değiştirilebilir. İlk bakım penceresi, desteklenen ortamlar, yapıt
doğrulaması ve kurtarma işlemleri için [arka uç değiştirme](./backend-handoff.md)
belgesine bakın.

Aşağıdaki yaşam döngüsü bağlı modu açıklar. Yerleşik modda arka uç emekliye
ayrıldığında sahip korunur; ancak açık bir kapatma komutu yine de uygulamaları durdurur.

`src/daemon/` dizinine göre doğrulanmıştır:

:::filetree{title="daemon/"}
- `daemon.ts` — ana daemon sınıfı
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

## Başlatma ve düğüm tanılamaları {#startup-and-node-diagnostics}

Bir master düğüm, Titan sağlayıcıları (providers) erken (eagerly) başlatmadan
önce kontrol düzlemi veritabanını hazırlar. Ön planda çalışan CLI, ayrık (detached)
CLI ve yerel denetim (native supervision) bu yolu paylaşır. Yapılandırılmış bir
`OMNITRON_DATABASE_URL`, yerel bir PostgreSQL konteyneri oluşturmadan sağlanan
veritabanını kullanır. `--no-infra` Docker tedarikini atlar, ancak yine de paylaşılan
Kysera migration çalıştırıcısı üzerinden master şemasını başlatır. Bir slave düğüm
ise SQLite yaşam döngüsünü korur ve PostgreSQL'e bağlanmaz.

Arka uç devri (backend handoff) sırasında bu aşama yalnızca şema uyumluluğunu
doğrular; tedarik veya migration işlemi yapmaz. Veritabanı ya da migration hataları,
yerleşik sahibi devralmadan veya dinleyicileri yayınlamadan önce başlatmayı durdurur
ve somut nedeni önyükleme tanılamasında (boot diagnostic) saklar. Arka ucu
değiştirmeden önce şema değişikliklerini hazırlayın.

`omnitron up` ayrık bir daemon başlatır ve hem alt süreç hem de IPC olay döngüsü
referanslarını serbest bırakır. CLI, hazırlık kontrollerinin ardından çıkış yaparken
daemon çalışmaya devam eder. RPC kullanılabilir hale gelmeden önceki hatalar da dahil
olmak üzere başlatma stderr çıktısı, komut tarafından bildirilen önyükleme günlüğüne
eklenir.

Nodes API, kayıtlı her düğüm için `getNodeDaemonStatus`, `getNodeDaemonHealth` ve
`getNodeDaemonMetrics` uç noktalarını sunar. Yerel istekler CLI ile aynı canlı
daemon okuyucularını kullanır; uzak istekler ise kimliği doğrulanmış mesh ağını
kullanır. `reachable: false` alanı hata nedenini içerir ve yanıt dönmez. Bu bir
sağlık kararı değildir ve uzak bir hata hiçbir zaman yerel düğümün verilerine geri
dönmez (fallback yapmaz).

### Başlatma sırasında kapatma {#shutdown-during-startup}

Daemon, Titan sinyal işleyicilerini kurmadan önce temizleme (cleanup) işlemini
kaydeder. Başlatma sırasında `SIGTERM` veya `SIGINT` gelirse, yeni başlatma
aşamalarını ve etkin yığınları (stacks) başlatmayı durdurur. Titan'ın ilk kapatma
görevi, temizleme işlemi kaynakları kapatmadan önce mevcut başlatma işleminin ve
devam eden (in-flight) sağlık izleyici başlatma ya da yeniden başlatma işlemlerinin
tamamlanmasını bekler. Mevcut Titan kapatma zaman aşımı yine geçerlidir:
tamamlanamayan bir işlem başarılı bir temizleme olarak değil, kapatma hatası
olarak raporlanır.

Kesintiye uğrayan bir başlatma `daemon.started` olayını veya yedek arka ucun
hazır olduğunu bildirmez. Kapatma beklerken gerçek bir işlem başarısız olduysa
başlatma tanılaması hata durumunda kalır. Yalnızca arka ucu sonlandırıldığında
yerleşik bir sahibin uygulamaları çalışmaya devam eder; açık bir `omnitron down`
komutu ise yine uygulama kapatma isteği gönderir. Olay döngüsü izleme ve yeniden
yükleme sinyal işleyicisi arka uç ile birlikte sonlandırılır.

## PID yöneticisi — `pid-manager.ts` {#pid-manager--pid-managerts}

`~/.omnitron/daemon.pid` daemon kilit dosyasının sahibidir. Sorumlulukları:

- Önyüklemede **Edinme (Acquire)**: `process.pid` değerini özel (exclusive)
  açma moduyla dosyaya yazar. Dosya mevcutsa ve içindeki PID hâlâ canlıysa
  işlemi iptal eder.
- **İmza doğrulaması.** Dosya bir süreç başlatma imzası (PID + başlangıç zamanı
  parmak izi) taşır. Geri dönüştürülmüş yeni bir süreçle aynı sayısal değere
  sahip bayat (stale) bir PID tespit edilir ve ölü olarak değerlendirilir.
- **Canlılık taraması.** Periyodik bir kontrol, kilit sahibinin hâlâ hayatta
  olduğundan emin olur; sahip kilidi bırakmadan çöktüyse kilidi geri alır.
- `SIGTERM` / `SIGINT` / normal çıkışta **Serbest bırakma (Release)**.

`omnitron up` komutu "daemon already running" (daemon zaten çalışıyor) bildirdiğinde
tetiklenen kontrol budur.

## Durum deposu — `state-store.ts` {#state-store--state-storets}

Daemon niyetini, daemon'ın diğer durum yüzeyleriyle (PID kilidi, proje kayıt
defteri, düğüm kayıt defteri, yedekleme dizini) aynı konumda bulunan **SQLite
destekli** bir anahtar/değer satırında (`DaemonStateStore`, `state_kv` anahtarı
`orchestrator:persisted-state`) kalıcı hale getirir. SQLite WAL modu işlemleri,
eski `fsync` + atomik yeniden adlandırma JSON yönteminin koruma sağladığı
yarım yazma (torn-write) riskini ortadan kaldırır. Arka arkaya gelen `save()`
çağrılarının asla iç içe geçmemesi için yazma işlemleri dahili bir promise
zinciri üzerinden sıralanır; çağırıcılar senkron bir API kullanır ve gerçek
yazma işlemi arka planda beklenir.

Kalıcı hale getirilen her uygulama kaydı `name`, `pid`, `status`,
`mode` (`classic` | `bootstrap`), `startedAt`, `restarts` ve
`port` alanlarını saklar:

| Mod         | Ne zaman                                                 | Düzen                                                      |
| ----------- | -------------------------------------------------------- | ---------------------------------------------------------- |
| `classic`   | Uygulama klasik başlatıcı ile başlatıldığında (tek fork) | Uygulama başına bir PID + durum                            |
| `bootstrap` | Uygulama PM denetleyicisi ile başlatıldığında (süreç bazlı) | Süreç başına PID + durum, üst uygulama bunları bir araya getirir |

**Eski sürümden geçiş (Legacy migration).** SQLite destekli kodun ilk
önyüklemesinde, eski bir `~/.omnitron/state.json` dosyası varsa bir kez okunur,
SQLite satırına taşınır ve dosya bağlantısı kaldırılır (unlink). Bundan sonra
JSON dosyası bir daha asla oluşturulmaz.

Durum her durum geçişinde (başlatma, durdurma, çökme, yeniden başlatma) kalıcı
hale getirilir. Daemon'ın kendisinin çökmesi satırı tutarlı bir durumda bırakır —
bir sonraki önyüklemede daemon durumu yeniden yükler (rehydrate) ve çalışmakta
olan her şeyi yeniden başlatır.

### Dosya izinleri ve SQLite kilitleri {#file-permissions-and-sqlite-locks}

Durum, kurtarma sertifikaları ve günlük kaydı (log journal), POSIX sistemlerinde
yalnızca sahibe özel dizinler (`0700`) ve dosyalar (`0600`) kullanır. Açık bir
SQLite veritabanındaki izin kontrolleri, başka bir dosya tanımlayıcısı (descriptor)
açmadan veya kapatmadan meta verileri inceler. Aynı inode için herhangi bir
tanımlayıcının kapatılması, tanımlayıcı yalnızca izinleri sıkılaştırmak için
açılmış olsa bile sürecin SQLite kilitlerini iptal edebilir
([SQLite kilitleme kılavuzu](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)).

Mevcut izinlerin onarılması gerekiyorsa Omnitron, sembolik bağlantıları takip
etmeyen (no-follow) ve sahip kontrollü işlemi kısa ömürlü ayrı bir Node sürecinde
gerçekleştirir ve sonucu doğrular. Hâlihazırda özel izinlere sahip veritabanları
alt süreç gerektirmez. Sembolik bağlantılar ve ek sabit bağlantılar (hard links)
reddedilir. Eşdeğer Windows koruması işletim sistemi ACL'lerine bağlıdır; POSIX
modları Windows erişim denetimi sağlamaz.

Canlı veritabanları için SQLite'ın çevrimiçi yedekleme API'sini kullanın. Canlı
bir veritabanının WAL/SHM dosyalarını kopyalamayın, değiştirmeyin veya silmeyin.
Bellekte tutulan bir kurtarma durumu etkinleştirme için yeterli kanıt değildir:
şema geçişleri, çalışan arka ucu ve sahibi tanımlayan güncel, kalıcı olarak
okunabilir bir sertifika gerektirir.
`pnpm --filter @omnitron-dev/omnitron test:private-storage`, derlenmiş çalışma
zamanına karşı süreçler arası yazıcı dışlamasını, tekrarlanan okuyucuları,
işlenmiş (committed) görünürlüğü ve dosya izinlerini denetler; CI derlemesi
değişiklikleri kabul etmeden önce bu testi çalıştırır.

## Daemon zamanlayıcısı — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

`titan-scheduler` üzerine kaydedilen ve daemon'ın yaşam döngüsüne bağlı
olan küçük bir periyodik görev kümesidir. `registerDaemonJobs()` şunları bağlar:

| Görev                | Sıklık                                            | Notlar                                               |
| -------------------- | ------------------------------------------------- | ---------------------------------------------------- |
| `metrics-collection` | `monitoring.metrics.interval` (varsayılan 5 sn)   | Uygulama durumunu yoklar, `titan-metrics` ile kaydeder |
| `log-rotation`       | 60 sn                                             | `LogManager.checkRotation`                           |
| `session-cleanup`    | 5 dk                                              | Yalnızca master (kimlik doğrulama servisi / PG gerekir) |
| `alert-evaluation`   | `monitoring.healthCheck.interval` (varsayılan 15 sn) | Yalnızca master (PG gerekir)                      |
| `fleet-heartbeat`    | `monitoring.healthCheck.interval` (varsayılan 15 sn) | Yalnızca master (PG gerekir)                      |

Yalnızca master'a özgü görevler, kimlik doğrulama / uyarı / filo servislerinin
bağlı olmadığı bağımsız tek düğümlü kurulumlarda atlanır.

## Daemon yapılandırması {#daemon-configuration}

Daemon'ın kendi yapılandırması (proje / ekosistem yapılandırması değil)
`DEFAULT_DAEMON_CONFIG` nesnesinde yer alır — çoğu operatör buna hiç
dokunmaz. Değerler:

| Alan                                 | Varsayılan                                               |
| ------------------------------------ | -------------------------------------------------------- |
| `socketPath`                         | `~/.omnitron/daemon.sock`                                |
| `port` (TCP)                         | `9700`                                                   |
| `host` (TCP)                         | `127.0.0.1`                                              |
| `httpPort`                           | `9800`                                                   |
| `pidFile`                            | `~/.omnitron/daemon.pid`                                 |
| `stateFile`                          | `~/.omnitron/state.json`                                 |
| `logDir`                             | `~/.omnitron/logs`                                       |
| `role`                               | `master`                                                 |
| `cluster.enabled`                    | `false`                                                  |
| `cluster.discovery`                  | `postgres`                                               |
| `cluster.clusterId`                  | `'default'`                                              |
| `cluster.leaseTtlMs`                 | `15 000 ms`                                              |
| `cluster.heartbeatInterval`          | `2 000 ms`                                               |
| `secrets.provider`                   | `file` (SQLite `daemon-state.db` içinde canlı kasa)      |
| `secrets.path`                       | `~/.omnitron/secrets.enc` (eski içe aktarma yolu)        |
| `healthMonitor.intervalMs`           | `60 000` (dakikada 1)                                    |
| `healthMonitor.concurrency`          | `20`                                                     |
| `healthMonitor.offlineTimeoutMs`     | `90 000`                                                 |
| `healthMonitor.startupTimeoutMs`     | `120 000`                                                |
| `healthMonitor.pingEnabled`          | `true` (`pingTimeout` `5 000`, `sshTimeout` `10 000`, `omnitronCheckTimeout` `15 000`) |
| `healthMonitor.retentionDays`        | `90` (çalışma süresi geçmişi)                            |
| `healthMonitor.uptimeIntervalMs`     | `86 400 000` (çubuk segmenti başına 24 sa)               |

`omnitron up` üzerindeki CLI bayraklarıyla veya daemon yapılandırma dosyası
aracılığıyla geçersiz kılınabilir (gelişmiş — proje ekosistem yapılandırmasının
bir parçası değildir).

### Console istek limitleri {#console-request-limits}

Daemon, HTTP ve WebSocket arasında tek bir Netron sınırlayıcı paylaşır. Daemon
ayarlarında `requestRateLimit` değerini yapılandırın. Varsayılanları 60 saniyelik
pencere başına istemci başına 3.000 istek ve toplam 6.000 istektir. Aktarım
(transport) değiştirmek veya başka bir sekme açmak aynı kotadan harcar. Eski
`httpRateLimit` ayarı her iki dinleyiciyi de kapsar. Her iki ayar da mevcutsa
`requestRateLimit` önceliklidir.

Console ağ geçidi HTTP ve WebSocket üzerinde `X-Forwarded-For` ve `X-Real-IP`
başlıklarının üzerine yazar. Varsayılan `trustProxy: false` değeriyle, aynı
proxy arkasındaki istemciler onun soket adresi kotasını paylaşır. `trustProxy: true`
değerini yalnızca yukarı akış (upstream) dinleyicilere erişim o güvenilen proxy ile
sınırlandırıldığında ayarlayın. Yerel yönetimsel Unix soketinin kendi işletim
sistemi erişim sınırı vardır. [Netron istek bütçeleri](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## RPC yüzeyi — `OmnitronDaemon` servisi {#rpc-surface--omnitrondaemon-service}

Daemon, Netron veri yolu üzerine `@Service({ name: 'OmnitronDaemon' })` kaydını yapar. [`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/src/daemon/daemon.rpc-service.ts) dosyasından doğrulanmıştır.

Daemon, her istek için şu rolleri denetler.

| Rol          | Üyeler                               | Metotlar                                                                |
| ------------ | ------------------------------------ | ----------------------------------------------------------------------- |
| Kontrol düzlemi okuma | `viewer`, `operator`, `admin`, kimliği doğrulanmış `service_role` | `list`, `getApp`, `status`, `getMetrics`, `getHealth`, `getLogs`, `inspect`, `inspectInstalledArtifacts`, `getDependencyGraph`, `getWatchStatus`, `inspectSourceWatch` |
| Kontrol düzlemi işlemi | `operator`, `admin`, kimliği doğrulanmış `service_role` | `getEnv` (gizlenmiş değerler), `attestApplicationOwner` |
| `operator`   | `operator`, `admin`                  | `startApp`, `startAll`, `stopApp`, `stopAll`, `restartApp`, `restartAfterChange`, `restartAll`, `reloadApp`, `scale`, `enableWatch`, `disableWatch`, `suspendSourceWatch`, `resumeSourceWatch` |
| `admin`      | yalnızca `admin`                     | `shutdown`, `reloadConfig`, `setMetricsEnabled`, `exec`, `revealEnv` |
| anonim       | soket erişimi olan herkes            | `ping` (allowAnonymous) |

### Amaca göre metotlar {#methods-by-intent}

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

`scale`, açıkça bildirilmiş bir havuz süreci ve pozitif bir güvenli tam sayı (safe integer) gerektirir. Mevcut `ProcessInfoDto` nesnesini döndürür; seçilen havuzun gözlemlenen `instances` ve değişmeyen `declaredInstances` değerleri için `processes` alanını okuyun. Yeniden boyutlandırma yeniden başlatmaya kadar geçerlidir ve otomatik ölçeklendirmeyi etkin bırakır. Sahip (owner), havuzun yapılandırılmış sınırlarını uygular ve `processPoolResize@1` yeteneğini duyurmalıdır; daha eski bir sahip değişiklik yapmadan önce isteği reddeder. Bu isteğe bağlı yetenek, sahip değişmeden kaldığında bir arka uç güncellemesini engellemez.

`restartAfterChange`, SDK izleme modu tarafından kullanılan otomatik kaynak yenileme işlemidir. `getWatchStatus()` içinde gözlemlenen kurallı uygulama adını, nesli (generation) ve bildirim revizyonunu sağlayın. Yürütme sahibi `sourceRefresh@1` yeteneğini duyurmalıdır; yeniden başlatmadan önce eski bağlamaları, devre dışı bırakılmış izlemeyi ve sabitlenmiş sürüm uygulamalarını reddeder. Yanıt, sahibin birebir `SourceRefreshReceipt` nesnesidir: `{ process, source }`. `process` yeni bir çevrimiçi nesli onaylar; `source` ise `name`, `directory` ve `definitionRevision` alanlarıyla birlikte aynı nesli taşır. Daha sonra yapılacak bir envanter okuması bu onayın yerine kullanılmamalıdır. Tek başına başarılı bir derleme, uygulamanın onu yüklediğini kanıtlamaz. Uygulama sağlık yoklamaları yenileme alındısından ayrı tutulur.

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
| `getDependencyGraph({ name })`                                  | Graf nesnesi                     |
| `inspectSourceWatch({ name })`                                  | Uygulamanın mevcut kaynak gözlemi ve son sahip alındısı |
| `getWatchStatus()`                                              | `{ enabled, watching, apps: WatchedApplication[] }` |

#### Sahip ve ortam incelemesi {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })`, gözlemlenen sahibin temiz derleme damgasını döndürür. Düğüm etkin denetleyici kirasını (lease) kontrol eder. Eski (legacy) bir sahip için, kirayı tekrar kontrol etmeden önce denetlenen süreci ve mühürlü çalışma zamanını doğrular. Normal durum yoklaması disk taraması yapmaz. Bkz. [uygulama sürüm kabulü](./releases.md#build-and-inspect).

`getEnv({ name })` gizlenmiş ortam değerlerini döndürür. `revealEnv({ name })` yönetici yetkisi gerektirir ve açık değerleri yalnızca denetim veritabanı yazma işlemini onayladıktan sonra paylaşır. Denetim depolaması olmayan bir düğüm yine de gizlenmiş değerleri döndürebilir.

#### İzleme kontrolü (`operator`) {#watch-control-operator}

| Metot                                                           | Dönüş Değeri                     |
| --------------------------------------------------------------- | -------------------------------- |
| `enableWatch({ apps? })`                                        | `{ watching: WatchedApplication[] }` |
| `suspendSourceWatch`                                            | Bir uygulama için gözlemi bekletir ve alındısını döndürür |
| `resumeSourceWatch`                                             | Bu alındıyla tanımlanan kaydı geri yükler |
| `disableWatch()`                                                | `{ success: boolean }`           |

#### Yönetici (`admin`) {#admin-admin}

| Metot                                                           | Dönüş Değeri                     |
| --------------------------------------------------------------- | -------------------------------- |
| `shutdown({ force? })`                                          | `{ success: boolean }`           |
| `reloadConfig()`                                                | `{ success: boolean }`           |
| `setMetricsEnabled({ name?, enabled })`                         | `{ success: boolean }`           |

#### Yaşam sinyali (anonim) {#heartbeat-anonymous}

| Metot                                                           | Dönüş Değeri                     |
| --------------------------------------------------------------- | -------------------------------- |
| `ping()`                                                        | `{ uptime, version, pid }`       |

#### RPC altyapısı (`admin`) {#rpc-plumbing-admin}

| Metot                                                           | Dönüş Değeri                     |
| --------------------------------------------------------------- | -------------------------------- |
| `exec({ name, service, method, args })`                         | `unknown` (çağrılan metot ne döndürürse) |

`exec`, `omnitron exec api users findById u_42` komutunun yönlendirildiği noktadır. **Yönetici yetkisiyle sınırlandırılmıştır** — yönetilen bir uygulamada rastgele metotlar çağırmak ayrıcalıklı bir işlemdir.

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

Unix soketinde kimlik doğrulamanın atlanması **kasıtlıdır**: `0o600` dosya modu, soketi yalnızca daemon'ın UID'sinin açabileceği anlamına gelir. İşletim sistemi sokete yazmanıza güveniyorsa, daemon da isteğe güvenir. TCP ve HTTP her zaman JWT gerektirir.

## Daemon istemcisi — `daemon-client.ts` {#daemon-client--daemon-clientts}

Operatör API'si, tiplendirilmiş yerel istemciyi `@omnitron-dev/omnitron/operations` üzerinden sunar. Daemon sahibinin Unix soketine bağlanır ve yerel CLI ile aynı yetkiye sahiptir. Tarayıcı kodunda değil, operatör ana bilgisayarında tutun.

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

Yerel ve filo TCP istemcileri bağlantı yaşam süresi yönetimini paylaşır. Eşzamanlı çağrılar tek bir bağlantı girişimini paylaşır; elde tutulan servis tutamaçları arka uç değişiminden sonra yeniden bağlanır. Bağlanma, erişilebilirlik ve sonlandırma için ayrı sınırlar vardır. İşlem sırasında kaybolan bir yanıt, çağrıyı yeniden yürütmeden reddeder. Arka uç değişimleri boyunca bir istemciyi elinde tutan bir uygulamayı yükseltmeden önce bkz. [uzun ömürlü RPC istemcileri](./backend-handoff.md#long-lived-rpc-clients).

## Otomatik yeniden başlatma ve geri çekilme (backoff) {#auto-restart-and-backoff}

Uygulamalar, ekosistemin `supervision` ayarlarını devralır. Bunları tek bir uygulama için `apps[].restartPolicy` ile geçersiz kılabilirsiniz. Varsayılan olarak, kayan 60 saniyelik bir pencerede en fazla beş otomatik yeniden başlatma başlayabilir. İlk yeniden deneme 1 sn bekler. Aynı penceredeki sonraki denemeler 30 sn'ye kadar üstel geri çekilme (exponential backoff) kullanır. Otomatik yeniden denemeleri devre dışı bırakmak için uygulamanın yeniden başlatma politikasında `maxRestarts: 0` veya `enabled: false` ayarlayın.

Klasik bir betik yeniden deneme hakkını tüketir ve tekrar başarısız olursa, sahip onu `crashed` olarak işaretler, `app:escalated` olayını yayar ve yeni bir bütçeyle tekrar denemeden önce on dakika bekler. Titan tarafından denetlenen alt süreçler için bütçenin tükenmesi o alt sürecin otomatik kurtarılmasını sonlandırır. Kritik bir alt süreç hatası üst denetleyicisine yükseltilir.

Bekleyen başlatmayı iptal etmek için geri çekilme veya soğuma süresi sırasında `omnitron stop <app>` komutunu kullanın. Yeni bir başlatma istenene kadar uygulama durdurulmuş olarak kalır. Hazır olduğunda `omnitron start <app>` çalıştırın. Durdurulmuş bir yığın (stack) için uygulamalarını birlikte geri yüklemek üzere `omnitron stack start <project> <stack>` kullanın.

## Hata senaryoları {#failure-scenarios}

| Senaryo                                                    | Daemon'ın yaptığı                                                          |
| ---------------------------------------------------------- | -------------------------------------------------------------------------- |
| İstenen bir durdurma sırasında klasik uygulama sonlanır    | Uygulamayı durdurulmuş olarak işaretler                                    |
| Klasik uygulama beklenmedik şekilde sonlanır               | Çıkışı kaydeder ve yapılandırılmış yeniden başlatma politikasını uygular   |
| Alt süreç yanıt vermez (yaşam sinyali yok)                 | Sağlık yoklaması başarısız olur; tanınan süre sonrasında yeniden başlatır  |
| Daemon'ın kendisi çöker                                    | systemd / launchd yeniden başlatır; kalıcı SQLite durumu yeniden yüklenir  |
| Kilit dosyası PID'si canlı ama daemon kilitlenmiş          | `omnitron kill` kilidi zorla kaldırır                                      |
| İki `omnitron up` yarış durumu                             | İkincisi PID kilidini kaybeder; hata ile çıkar                             |
| Durumu kalıcı hale getirirken depolama hatası              | Hata düzeyinde günlükler; bellek içi durum devam eder; sonraki boşaltmada yeniden dener |
| Disk dolu                                                  | Durum kalıcılığı + günlükler yüksek sesle hata verir                       |
| Küme bölünmesi (cluster.enabled)                           | Her iki taraf da lider seçebilir; manuel `step-down` ile çözülür           |

## İşletim kılavuzu {#operating-runbook}

| Hedef                                         | Komut                                                                                 |
| --------------------------------------------- | ------------------------------------------------------------------------------------- |
| Daemon ayakta mı?                             | `omnitron ping`                                                                       |
| Şu anda ne çalışıyor?                         | `omnitron status` / `omnitron --json status`                                          |
| Zorla kapatma                                 | `omnitron down` (düzgün kapatma) veya `omnitron kill` (zorla sonlandırma)             |
| Değiştirilmiş daemon başlatma ilkesini uygula | Bir [backend değişimi](./backend-handoff.md) hazırlayıp inceleyin veya yeniden başlatma planlayın |
| Kilit sahibini gör                            | `cat ~/.omnitron/daemon.pid`                                                          |
| Değişim/kurtarma durumunu incele              | `omnitron backend status`                                                             |

Bir süreci sıfırlamak için `daemon-state.db` dosyasını silmeyin: bu dosya proje ve düğüm (node) kayıtlarını, şifreli gizli bilgi kasasını (`state_kv`), yürütme niyetini ve yedekleme indeksini içerir (eski `secrets.enc` dosyaları ilk yüklemede `daemon-state.db` içine aktarılır ve silinir). Bu depoları yalnızca gözden geçirilmiş bir veri kaybı ve geri alma planıyla birlikte doğrulanmış bir yedekten kurtarın. Süreç değişiklikleri için normal uygulama ve yığın (stack) yaşam döngüsü komutlarını kullanın.

## Kaçınılması gereken uygulamalar {#anti-patterns}

- **Daemon durum veritabanını elle düzenlemek.** Kalıcı durum, elle düzenlenebilir bir JSON dosyasında değil bir SQLite veritabanında (`~/.omnitron/data/daemon-state.db`) tutulur. Şema değişebilir; doğrudan müdahale ederseniz bir sonraki yeniden başlatmanın bozulma riskini alırsınız. Durum değişikliklerini yönlendirmek için CLI kullanmayı tercih edin.
- **Aynı `~/.omnitron/` dizinine karşı iki daemon çalıştırmak.** Kilit üzerinde çakışırlar. Birden fazla daemon için farklı ana dizinler gerekir.
- **JWT gizli anahtarı olmadan TCP portunu dışa açmak.** Porta erişebilen herkes en azından inceleme yapabilir; varsayılan rollerle ise işletim ve yönetim işlemlerini gerçekleştirebilir. `9700` portunu açmadan önce kimlik doğrulamayı yapılandırın.
- **`kill` komutunu rutin bir işlem gibi kullanmak.** Zorla sonlandırma düzgün kapatma sürecini atlar; bekleyen günlükler kaybolabilir, alt süreçlerin üst süreci init olarak yeniden atanabilir. Önce `down` komutunu kullanın.
- **Daemon çalışırken kilit dosyasını silmek.** Sonrasında iki daemon'ın birden başlayabileceği tutarsız bir duruma yol açar.

## Kaynak çalışma zamanını güncelleme {#updating-a-source-runtime}

Bağlı (coupled) modda daemon, uygulama süreçlerini doğrudan denetler. Değiştirilmesi kontrollü bir bakım penceresi gerektirir. Yerleşik (resident) bir sahip ise bir backend güncellemesi boyunca çalışan uygulamaları koruyabilir. [Devir prosedürünü](./backend-handoff.md) seçmeden önce raporlanan yürütme modunu kontrol edin.

1. Etkin derlemeyi, etkinleştirilmiş yığınları, uygulama durumlarını ve uzak düğüm süreç kimliklerini kaydedin. Geri alma için gereken daemon yapılandırmasını, hesap veritabanını, proje kayıt defterini, çalışma zamanı bağımlılıklarını ve derlemeleri saklayın. Kalıcı veri birimlerini ve mevcut deney kayıtlarını koruyun.
2. Hedef revizyonu ayrı olarak derleyip doğrulayın. Deponun tam `packageManager` sürümünü kullanın ve yerel bağımlılıkları kurulu servis tarafından kullanılan Node çalıştırılabilir dosyasıyla test edin. Paket yöneticisini bu servisin erişebileceği kalıcı bir yolda tutun.
3. İzlenen bir çalışma kopyasını değiştirmeden önce işletim sistemi denetleyicisini kaldırın. Sahip olunan uygulama süreçlerinin durmasını bekleyin. Temiz çalışma kopyalarını ileri sarın ve doğrulanmış kilit dosyalarından kurulum yapın; diğer dalları ve yerel yapılandırmayı koruyun.
4. Her kaynak uygulamanın bağdaştırıcısını ve Titan'ı dondurulmuş kilit dosyasından kurun. Bunlar tek bir fiziksel Titan paketine çözümlenmelidir. Daemon kendi SDK'sını kullanabilir. Daha eski bir kurulumu yükseltirken etkin sahibin yeteneklerini kontrol edin. Yayınlanmış dağıtımlar sabitlenmiş framework artefaktlarını kullanır.
5. Daemon'ı ve Console'u aynı revizyondan derleyin, ardından işletim sistemi denetlemesini geri yükleyin. Etkinleştirilmiş her yığını ve alt süreçlerini kaydedilen temel durumla karşılaştırarak kontrol edin. Yanıt veren bir daemon, uygulamalarının başlatmayı tamamladığı anlamına gelmez.
6. Console'u yeniden yükleyin ve [erişim denetimlerini](./access.md), [SSH ana bilgisayar kimliğini ve oturumlarını](./terminal.md), uygulama sağlığını ve denetim kayıtlarını doğrulayın. Yerel bir yükseltme için uzak düğüm süreçlerinin değişmeden kaldığını onaylayın.

Kayıtlı paket ağaçları kullanılamadığında değişmez deney bildirimlerini bozulmadan koruyun. Orijinal ortamı kurtarın veya ayrı olarak kayıtlı bir deney oluşturun; eski karma değerlerini değiştirmek tekrarlanabilirliğini geçersiz kılar.


### Yürütme devri: mimari sınır {#execution-handoff-architecture-boundary}

Bağlı (coupled) modda kontrol daemon'ı Titan PM denetleyicilerine, fork IPC kanallarına, worker iş parçacıklarına ve uygulama yönlendirmesine sahiptir. Fork worker'ları üst süreç bağlantısı koptuğunda sonlanır; üst süreç ölümü izleme mekanizması ve soğuk başlatma temizleyicisi bu sahipliği zorunlu kılar. Yalnızca `stopAll` işlevini devre dışı bırakmak veya PID'leri yeniden kullanmak ya süreç içi worker'ları kaybetmeye ya da yönetilmeyen süreçler oluşturmaya yol açar.

Yerleşik (resident) modda ise ayrı olarak denetlenen bir yürütme sahibi, backend değişimleri boyunca uygulama süreçlerini, iş parçacıklarını, yeniden başlatma ilkesini, günlük yakalamayı, metrikleri ve alt süreç kayıt defterini yönetmek için Titan PM kullanır. Omnitron proje orkestrasyonunu ve RBAC'yi elinde tutar; kimliği doğrulanmış yerel Netron RPC üzerinden iletişim kurar. Bir denetleyicinin bağlanabilmesi için özel bir soket ve kalıcı bir ana bilgisayar kimliği doğrulanmalıdır; yalnızca PID varlığı kimlik kanıtı değildir.

Sahiplik aktarımı, monotonik bir çit dönemi (fencing epoch) ve tek bir etkin yazıcı gerektirir. Yeni denetleyiciyi hazırlayın, istenen yapılandırmasını ana bilgisayarın gerçek kayıt defteriyle uzlaştırın, ardından yazıcı kirasını atomik olarak aktarın. Komutlar dönem ve işlem kimliği taşır; ana bilgisayar eski yazıcıları reddeder ve yeniden denemeleri tekilleştirir. Bir denetleyici kesintisi mevcut işlerin denetlenmeye devam etmesini sağlarken, yetkilendirme ve sahiplik doğrulanana kadar yeni değişiklikler durur. Telemetri sınırlı, gözlemlenebilir bir arabelleğe sahiptir ve sessiz veri kaybı yerine onaylarla devam eder.

Yetenekleri incelemek, adayı hazırlamak, denetleyicileri değiştirmek ve geri almayı doğrulamak için [backend devir prosedürünü](./backend-handoff.md) kullanın. Mevcut bağlı worker'ların taşınması kontrollü bir yeniden başlatma gerektirir; sonraki kontrol daemon'ı güncellemelerinde yalnızca halihazırda yürütme ana bilgisayarı tarafından sahiplenilen worker'lar hayatta kalabilir. Değişmez uygulama çalışma zamanları ve deney kayıtları denetleyici yükseltmelerinden ayrı tutulmalıdır.

## Ayrıca bakınız {#see-also}

- [Mimari](./architecture.md) — daemon'ın genel resimdeki yeri
- [Orkestratör](./orchestrator.md) — daemon'ın uygulamaları devrettiği bileşen
- [Servis referansı](./services-reference.md) — 35 daemon RPC servisinin tamamı (içe aktarılan `Health` ile birlikte 36, ayrıca ana bilgisayara yerel `OmnitronPreservedDataOwner`)
- [CLI](./cli.md) — bu daemon ile konuşan her komut
