---
sidebar_position: 10
id: "tr/omnitron/observability"
slug: "/tr/docs/omnitron/observability"
title: "Gözlemlenebilirlik"
description: "Logların, metriklerin, izlerin ve sağlık sinyallerinin Omnitron içindeki akışı."
locale: "tr"
canonicalId: "omnitron/observability"
canonicalSha256: "e94d594f06535bdf"
---

# Gözlemlenebilirlik {#observability}

Denetlenen uygulamalar Titan ve Omnitron üzerinden loglar, metrikler, izler ve sağlık sinyalleri üretebilir. Kullanılabilir sinyaller uygulama modüllerine, enstrümantasyona ve yapılandırılmış depolamaya bağlıdır. Çalışan bir daemon, tam enstrümantasyon bulunduğu anlamına gelmez. Temel kurulum ayrı bir Prometheus, Loki veya Tempo dağıtımı gerektirmez.

Bu sayfa, bir sorun çıktığında hangi ayarı değiştirmeniz ve hangi depolamayı incelemeniz gerektiğini bilmeniz için bu veri hatlarını uçtan uca açıklar.

`apps/omnitron/src/{observability,monitoring,services}/` dizinine göre doğrulanmıştır.

## Dört veri hattı {#the-four-pipelines}

| Sinyal | Sorumlu | Depolama | Erişim |
| ------ | ------- | -------- | ------ |
| **Loglar** | Titan PM yakalama + `LogManager` + `LogCollectorService` | Özel SQLite teslimat günlükleri; uygulama bazlı dosyalar; PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metrikler** | `MetricsBridge`, Titan depolama ve `OmnitronSync` | Denetleyicilerde PostgreSQL, worker'larda SQLite geçmişi ve giden kutusu (outbox) | CLI ve Console, `OmnitronMetrics` üzerinden sorgular |
| **İzler** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), yazma arabellekli | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Sağlık** | `OmnitronHealth` (uygulama/altyapı yoklamaları) + `OmnitronNodes` sağlık izleyicisi (filo) | state-store / düğüm geçmişinde kayan pencere (rolling window) | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

## Loglar {#logs}

### Yakalama, kalıcılık ve yeniden oynatma {#capture-persistence-and-replay}

```mermaid
sequenceDiagram
  participant App as Fork or worker thread
  participant PM as Titan PM capture
  participant Journal as Private SQLite journal
  participant Backend as Omnitron backend
  participant DB as PostgreSQL or node SQLite
  participant Files as Application files
  App->>PM: stdout / stderr, including startup failures
  PM->>Journal: ID + source + capture time + message bytes
  Note over Journal: WAL + synchronous=FULL<br/>unfinished multiline records persist too
  Journal->>Files: Append with a durable file offset<br/>fsync
  Files-->>Journal: File projection confirmed
  Backend->>Journal: Read a bounded page
  Backend->>DB: Commit logs and node replication outbox together
  DB-->>Backend: Transaction committed
  Backend->>Journal: Confirm exact IDs and payload digests
  Note over Journal: Release only after both destinations confirm
```

Titan PM, bir havuz (pool) tarafından değiştirilen worker'lar dahil olmak üzere hazırlık (readiness) aşamasından önce çıktı yakalamayı kurar. Başlatmadan EOF'ye kadar her boruyu (pipe) tek bir UTF-8 okuyucu yönetir. Başarısız bir başlatma durumunda çıktının depolamaya ulaşması için bir `WorkerHandle` varlığı gerekmez. Farklı süreç örneklerinden gelen stdout ve stderr ayrı ayrı birleştirilir. Aynı kanonik kayıt dosyaları, veritabanını ve replikasyonu besler.

Yerel teslimat dosyaları, yapılandırılmış Omnitron depolama dizini altındaki `data/application-logs.sqlite` ve `data/backend-logs.sqlite` dosyalarıdır. Bunlar `synchronous=FULL` ve özel dosya izinleriyle SQLite WAL kullanır. Bekleyen mesajlar ve sonlandırılmış kayıtlar süreç değişiminden sağ çıkar. Onaylanmamış loglara en eskiden başlayarak silme (oldest-first eviction) uygulanmaz. Kurtarma işlemi yalnızca PID'yi değil, yazıcının ana makine önyükleme (host boot) ve süreç başlangıç kimliğini de kontrol eder. Tamamlanmamış kayıtları periyodik olarak yeniden ziyaret eder; böylece devirden (handoff) sonra ölen önceki bir arka uç (backend), bu kayıtları başka bir yeniden başlatmaya kadar askıda bırakmaz. Orijinal yazıcının yaşam süresi doğrulanamıyorsa, bu baytlar açık bir tanılama bilgisiyle beklemede kalır; bir yazıcı hâlâ onları birleştiriyor olabileceğinden sonlandırılmazlar. macOS üzerinde tüm süreç okuyucuları önyükleme oturumu UUID'sini ve açıkça UTC olarak yakalanmış bir oluşturma zaman damgasını kullanır. Eski zaman damgaları saat dilimlerini korumazdı: değişen bir biçimlendirme veya karma eski/UTC kimliği yazıcının çıkış yaptığını kanıtlamaz. Tamamlanmamış baytları, yerel ölüm veya ana makine önyüklemesinde doğrulanmış bir değişiklik gözlemlenene kadar beklemede kalır. Yakalama mekanizması kendi günlüğüne (journal) yazamazsa boru duraklatılır ve aynı çerçeve (frame) yeniden denenir. Depolama alanını izleyin: geri basınç (backpressure), dolu bir boruya yazmaya devam eden bir uygulamayı sonunda engelleyebilir.

Bir veritabanı yanıtı yalnızca kapsayan işlem (transaction) commit edildikten sonra onaylanır. PostgreSQL onayı `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` ayarlarını ve loglanan bir `logs` tablosunu gerektirir. Kalıcı SQLite için `FULL`/`EXTRA` ile WAL veya `EXTRA` ile disk geri alma günlüğü (rollback journal) gerekir. Bir ikincil düğümün (slave) yerel satırları ile replikasyon giden kutusu (outbox) tek bir işlemi paylaşır. Yeniden denemeler orijinal kimlikleri (ID) korur; mevcut bir ID altındaki çakışan içerik korunur ve raporlanır, asla üzerine yazılmaz.

Veritabanı ve giden kutusu hataları, boş mesajlı bir `AggregateError` içindeki temel bağlantı hataları dahil olmak üzere Titan'ın sınırlı tanılama biçimlendiricisini kullanır. Yaygın kimlik bilgisi biçimleri sansürlenir. Başarısız bir onay mevcut boşaltma (drain) işlemini reddeder ve aynı kayıtları daha sonraki bir yeniden deneme için saklar; sahip (owner) onayı veya kapatma sırasında hemen döngüye girmez. CLI alım (ingestion) durumu ve Console aynı veriyi okur ve alım, yerel günlük ve sahip günlüğü hatalarını ayrı ayrı gösterir. Eski bir arka uç tarafından bildirilen boş bir hata da hâlâ bir başarısızlıktır ve ayrıntılarının kullanılamadığına dair açık bir bildirimle gösterilir.

Dosya projeksiyonunun (file projection) kendi onay mekanizması vardır. Ekleme (append) yapmadan önce günlük, dosya kimliğini ve orijinal ofseti kaydeder. Bir çökmeden sonra eşleşen tam baytlar bir kez kabul edilir; kanıtlanmış kısmi bir ekleme o ofsetten yeniden oynatılır. İlgisiz veya değiştirilmiş baytlar bir tanılama kaydına yol açar ve bozulmadan bırakılır. Döndürme (rotation) ve sıkıştırma, ekleme işlemleriyle sıralı (serialized) yürütülür. Dosya saklama (retention) politikası `maxSize`/`maxFiles` ayarlarına göre onaylanmış geçmiş arşivleri silebilir; bekleyen teslimat kayıtlarını silmez.

### Zaman ve çok satırlı mesajlar {#time-and-multiline-messages}

- Yapılandırılmış bir mesaj sağlanan zaman damgasını korur. PostgreSQL mikrosaniyeleri saklar; orijinal zaman damgası yakalama üst verilerinde (metadata) de korunur. Sıralama hiçbir zaman kesirli saniye uydurmaz. Yakalama sırası ve kararlı kimlikler olay zamanından ayrıdır.
- Yapılandırılmamış mesajlar, üst sürecin borudan ilk okuma zamanını taşır. Bu yakalama zamanıdır; alt sürecin metni ne zaman ürettiğinin kanıtı değildir. Kayıt ayrıntısı zamanı `reported`, `captured`, `inferred` veya eski `observed` olarak tanımlar.
- JSON satırları açık sınırlar tanımlar. Girintili devam satırları ve bitişik yapılandırılmamış stderr çıktıları, bir sonraki yapılandırılmış sınıra veya 100 ms boşta kalma süresine kadar süreç/akış bazında birleştirilir. Rastgele düz metin çıktılarının evrensel bir mesaj sınırı protokolü yoktur; uygulama tarafından tam olarak tanımlanan sınırlar için satır sonuyla ayrılmış (newline-delimited) yapılandırılmış JSON kullanın.
- Bekleyen çok satırlı bir kayıt, kabul edilmiş sayılmadan önce günlüğe kaydedilir. Kesintiye uğrayan bir sahip (owner), bu baytları kurtarılabilir durumda bırakır. 256 KiB üzerindeki fiziksel satırlar bağlantılı parçalar (fragments) kullanır; aşırı büyük çok satırlı kayıtlar bir devam referansı saklar. Parça sınırları atılan metinler değil, açık üst verilerdir.
- Yalnızca günün saatini içeren okunabilir (pretty) başlıklar tarih çıkarımı gerektirir. Tarihsiz geçmiş çıktılar belirsiz kalır; bu uygulama eski dosyalar için geriye dönük zaman damgası uydurmaz.

### Dosyalar ve başlangıç hataları {#files-and-startup-failures}

Tekil (standalone) uygulamalar `logs/{app}/app.log` dosyasına; proje uygulamaları `projects/{project}/{stack}/logs/{app}/app.log` dosyasına yazar. Hata (error) ve ölümcül (fatal) kayıtlar ayrıca `error.log` dosyasına gider. JSON dosyaları `_omnitron` yakalama üst verilerini içerir. Daemon `logs/omnitron.log` dosyasına yazar. Varsayılan değerler `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true` olarak kalır; uygulama bazlı geçersiz kılmalar için `observability.logging` kullanılır.

Yerel giriş korumaları (native entry guards), Titan kullanılabilir olmadan önceki içe aktarmaları ve başlatma işlemlerini kapsar. UTC zamanı, kimlik, bileşen ve yığın izini (stack) içeren yapılandırılmış bir hatayı senkron olarak stderr'e bildirir ve `$OMNITRON_HOME/data/startup-failures` altında özel bir kaynak dosya saklar. Bir sonraki çalışan arka uç, bu dosyaları atomik bir içe aktarma kontrol noktasıyla kalıcı günlüğü üzerinden içe aktarır. Tekrarlanan başlatmalar satırı çoğaltmaz. Bu kaynak dosyaları kanıt olarak saklayın; bir depolama arızası hâlâ stderr'i kullanılabilir son hedef olarak bırakabilir.

Bellek içi kuyruk (in-memory tail) sınırlı bir kolaylık görünümüdür. Veritabanı geçmişi, kalıcı bekleyen teslimat ve döndürülmüş dosyalar farklı saklama sürelerine ve kullanılabilirliğe sahiptir; dolu bir canlı pencere başka kayıt bulunmadığının kanıtı değildir.

`LogManager.dispose()` sırasındaki dosya projeksiyonu varsayılan olarak beş saniyelik bir bütçeye sahiptir ve `LogManagerConfig.shutdownProjectionTimeoutMs` üzerinden yapılandırılabilir. İşlenmekte olan bir kayıt, günlük kapanmadan önce tamamlanır; bütçe dolduğunda bir sonraki kayıt ertelenir. Bu, takılı kalmış bir işletim sistemi G/Ç çağrısını değil, birikmiş işlerin boşaltılmasını sınırlar. Ertelenen kayıtlar ve ekleme niyetleri SQLite'ta kalır ve bir sonraki başlatmadan sonra aynı kimlikler ve ofsetlerle yeniden oynatılır. Eşzamanlı dispose çağrıcıları aynı tamamlanmayı bekler. Bu, büyük bir türetilmiş dosya birikiminin sahip kapatma onayını süresiz olarak bekletmesini önler; yazılmamış kayıtları atmaz veya onaylamış saymaz. Dispose dışındaki açık bir `flush()` çağrısı yine de dosya projeksiyonunu bekler.

### Sahip ve gözetmen günlükleri {#owner-and-supervisor-journals}

Yerleşik yürütme sahibi (execution owner), arka uç (backend) değiştirildiğinde bile işçi havuzlarının (worker pools) sahipliğini korur. Yapılandırılmış stdout çıktısı; işçi değiştirme nedenlerini (`max_lifetime`, `request_count`, `memory_limit`, `memory_warning`) ve süreç çıkışlarını içerir. Yalnızca stderr akışını tutmak, JSON günlükçüsü (JSON logger) tarafından üretilen hatalar da dahil olmak üzere bu olayların kaybedilmesine yol açar.

Oluşturulan launchd işleri hem stdout hem de stderr akışlarını saklar. Yerleşik modda sahip `$OMNITRON_HOME/execution/owner-service.log` dosyasına, arka uç koruyucusu ise `$OMNITRON_HOME/execution/supervisor.log` dosyasına yazar (geçersiz kılındığında yapılandırılan yürütme dizini altına). Programatik birim oluşturma (unit rendering) sırasında ayrı bir `stdoutLog` ayarlanabilir; aksi takdirde her iki akış da `stderrLog` dosyasını paylaşır. Çöpe yönlendirilen, göreli veya kontrol karakteri içeren yollar reddedilir. Oluşturulan systemd birimleri her iki akışı da açıkça günlüğe (journal) yönlendirir:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Bu yerel gözetmen günlükleri, uygulama günlük arşivinden ve onun saklama politikasından ayrıdır. Bunlara ana bilgisayar günlüğü saklama politikası veya dosya döndürme (file rotation) uygulayın. Kurulu bir birimi düzenlemek, çalışan bir sürecin dosya tanımlayıcılarını (file descriptors) yeniden bağlamaz. Eski ve yeni tanımları gözden geçirin, özgün çalışma zamanı ve özel yapılandırmayı koruyun ve kontrollü bir sahip yeniden başlatması planlayın; bu işlem sahibin uygulamalarını yeniden başlatır. Yalnızca arka uca yönelik bir devir (handoff), sahip günlüklemesini değiştirmez. Eski bir birim tarafından zaten atılmış kayıtlar yeniden oluşturulamaz.

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| Yöntem | Etki |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Kayıtları filtreler ve döndürür (not: tam metin filtresi `grep` değil `search` parametresidir; `limit`/`offset` ile sayfalayın) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Son `tail` adet kaydı (varsayılan 100) kronolojik sırayla döndürür — neredeyse gerçek zamanlı izleme (tailing) için yoklama (polling) yapın |
| `getLogStats()` | Depolanan kesin kayıt sayılarını ve arşiv aralığını verir; yoklamalı bir sağlık kontrolü değil, analitik bir sorgudur |
| `getIngestionStats()` | Yakalama yeteneği, kalıcı bekleyen kayıtlar/baytlar, sahip hataları, son onaylanan veritabanı işlemesi (commit) ve son yazma hatası; yoklaması düşük maliyetlidir |

`streamLogs`, bir itme aboneliği (push subscription) yerine yoklama dostu bir "son kayıtlar" çağrısıdır. `since` kendi zaman damgası sınırını içerir; satır kimliğine (row ID) göre tekilleştirme yapın. Yanıt `tail` ile sınırlıdır; bu nedenle tüm geçmiş zaman pencerelerini veya canlı kuyruktan (live tail) daha büyük yoğunluk patlamalarını incelemek için `queryLogs` kullanın.

### CLI {#cli}

```bash
omnitron logs --status              # same persistence verdict as Console Logs
omnitron --json logs --status       # structured queue, capability and commit evidence
omnitron logs                       # daemon log
omnitron logs api                   # one app
omnitron logs api -f -l warn -g err # follow + level filter + regex
omnitron logs api --file            # read directly from files (bypass daemon)
omnitron --json logs api            # JSON envelope with source and entries
omnitron logs sample/production/mail --node worker-1 -n 100
```

### Tanılama verilerini yorumlama {#interpreting-diagnostics}

Console üzerindeki **Logs** görünümü ve `omnitron logs --status` komutu, `OmnitronLogs.getIngestionStats()` çıktısının aynı okumasını kullanır. Uzak başlatma doğrulaması için yalnızca `service_role` yetkisine sahip `OmnitronLogs.readLocalLaunchLogs(...)` RPC çağrısı, onaylanmış uygulama tanıtıcıları (handles) ve bir başlatma zaman penceresi kapsamındaki alıcıya yerel `logs` veritabanı satırlarını (`nodeId IS NULL`) sayfalar (ham yerel stdout/stderr dosyalarını okumaz). Bu durum bilgisi bağlı olan arka ucu açıklar; günlük tablosunda uzak bir düğüm seçmek, yerel bir alım (ingestion) sayacını uzak kanıta dönüştürmez. Uzak teslimat yolu için düğüm çoğaltma (replication) tanılama verilerini inceleyin.

`lastCommitAt`, en yeni olay zaman damgası değil, başarılı bir veritabanı işlemesini (commit) gösterir. `journal.pending` teslim edilmeyi bekleyen kayıtları içerir ve `journal.assembling` hâlâ birleştirilmekte olan iletileri tanımlar. `ownerPending`, gözlemlenen sahip birikimidir (backlog). `lastError`, `ownerError` ve günlük hataları başarısızlığı açıklar; kullanılamayan veya daha eski bir arka uçtaki sıfır değeri hiçbir zaman kanıt yerine geçmez. Sayaçlar bu toplayıcının yaşam döngüsünü tanımlar; geçmiş verilerin hiçbir zaman kaybolmadığının kanıtı değildir.

`capture: legacy-owner`, çalışan sahibin kalıcı protokolden yoksun olduğu anlamına gelir. Yalnızca arka uca yönelik bir güncelleme; eski kırpma (truncation) davranışını, uçucu olay birikimini veya eksik boru (pipe) zaman damgalarını onaramaz. Sahibi güncellemek onaylı bir uygulama yeniden başlatması gerektirir. Sessiz bir geri alma (rollback) olarak eski bir arka ucu yeni bir sahiple birlikte kullanmayın: tüm günlükleri koruyarak eşleşen bir sahip/arka uç çiftini geri yükleyin.

Eski bir sahibi değiştirmeden önce tam sahip/arka uç sürüm çiftini, gözetim yapılandırmasını, uygulama envanterini, yeniden başlatma yapılandırmasını ve çevrimiçi SQLite yedeklerini kaydedin. Aday sürümü ve geri alma sürümünü aynı bağımlılık kapanışı (dependency closure) ile hazırlayın. Uygulamaları durdurmadan önce; aday sürümü, ana bilgisayarın gerçek Node çalıştırılabilir dosyasını, ön yükleme (preload) argümanlarını ve arka plan servisinin (daemon) çalışma dizinini kullanarak izole süreçlerde önyükleme bildirimlerini (bootstrap declarations) okuyun. Tek başına bir paket içe aktarma kontrolü, alt süreç yüklemesini test etmez. Çerçeve ön yüklemeleri (framework preloads), arka plan servisi çalışma dizinini değiştirdiğinde bile kurulu çalışma zamanından çözümlenmelidir; uygulama tanımları tarafından görülen dizini koruyun.
Uygulamaları zarifçe boşaltın (drain), her iki gözetmeni durdurun, sahibi ve arka ucu gözden geçirilmiş tek bir çift olarak değiştirin, ardından kaydedilen envanteri ve izleme durumunu geri yükleyin. Bir sahip yeniden başlatması mevcut boruları (pipes) ve işçi iş parçacıklarını (worker threads) aktaramaz; olağan arka uç devirleri kesintisiz olsa bile kontrollü bir uygulama bakım penceresi gerektirir.

Geçişi yalnızca CLI ve Console kalıcı yakalamayı bildirdikten, veritabanı onaylanmış bir işlemeye (commit) sahip olduktan, sahip/günlük hataları ortadan kalktıktan ve bekleyen kayıtlar onaylandıktan sonra kabul edin. Uygulama sağlığını, RPC/çoğaltma ilerlemesini ve değişmez deney kimliklerini ayrı kontroller olarak doğrulayın. Tek başına çalışan bir süreç yeterli değildir.
Geri alma, mevcut tüm verileri ve teslimat günlüklerini koruyarak kaydedilen sürüm çiftini ve gözetim yapılandırmasını geri yükler; daha yeni yazma işlemlerinin üzerine eski bir veritabanı anlık görüntüsünü geri yüklemeyin. Özgün yakalama kanıtı olmayan geçmiş kayıtlar yükseltmeden sonra da bu sınırlamayı korur; özgün zaman damgaları yeniden etiketlenerek yeniden oluşturulamaz.


Sıkıştırılmış günlük satırları olay zamanını gösterir; genişletilmiş üst veriler (metadata) yakalama kimliğini (capture ID), süreci, akışı, sırayı, tam zaman damgasını ve zaman temelini içerir. CLI JSON çıktısı da aynı üst verileri içerir. `LogEntryDto.timestamp` uyumluluk için epoch milisaniyesi olarak kalır; özgün kesirli hassasiyeti incelemek için üst verileri kullanın.

## Metrikler {#metrics}

### Akış {#flow}

Daemon, süreç gözlemlerini Titan aracılığıyla toplar. Worker örnekleri tek bir SQLite işlemi (transaction) içinde yerel geçmişe ve çoğaltma (replication) giden kutusuna (outbox) girer. Denetleyici (controller) bekleyen kayıtları çeker ve oluşan geçmişi PostgreSQL'e yazar. CLI ve Console aynı depolama tanı verilerini okur. Bkz. [metrik veri akışı](./architecture.md#data-flow--metrics-aggregation).

### Metrik kalıcılığı ve onayı {#metric-persistence-and-confirmation}

Daemon'ın metrik geçmişi Titan'ın SQL bağdaştırıcılarını kullanır: master düğümlerde PostgreSQL ve
güncel slave daemon'larda SQLite. Console geçmiş sorguları, CLI tanı verileri ve
`metrics-storage` sağlık göstergesi aynı depoya işaret eder. İkinci bir yalnızca yazma amaçlı
metrik tablosu tutulmaz.

- Yerel bir toplama çağrısı bir ölçümü kuyruğa alır. `flush()`, seçilen
  depolama biriminin kuyruktaki yazma işlemlerini tamamladığını onaylar; `recordDurable()`
  kalıcı bir işleme (commit) makbuzu döndürür veya reddeder.
- Bir slave her metriği ve çoğaltma giden kutusu kaydını atomik olarak işler.
  Bekleyen kuyruğu daemon değişiminden ve veritabanı yeniden bağlanmasından etkilenmeden korunur.
- Bir master alınan metriği ve `sync_ingested` sonucunu atomik olarak işler.
  Yanıtın kaybolması aynı kaynak kaydını bekleyen durumda bırakır; yeniden oynatma (replay)
  metriği iki kez yazmadan mevcut sonucu döndürür.
- Orijinal örnek zaman damgaları ve kaynak düğüm etiketleri aktarım sırasında korunur. Her
  yoklama (polling) döngüsü tek bir süreç örnekleyicisi çalıştırır (eşzamanlı yinelenen örnekleyicileri önler)
  ve canlı Prometheus kayıt defteri (registry), onaylanmamış bekleyen değerler yerine
  çoğaltma tarafından işlenen tam örnekleri sunar; bu kayıt defteri geçmiş veritabanı değildir.
  PostgreSQL saklama (retention) temizliği yavaş yazmalar nedeniyle ertelendiğinde, gecikmiş temizlik
  yeniden denemeden önce replika işlemeleri arasındaki yerel yazıcı/iş birikimi sakin aralıklarını yoklar.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

İlk komut `storage.status` alanını ve Console Metrikler sayfasında gösterilen aynı
özet/ayrıntı bilgisini içerir. Hem CLI hem de Console, `MetricsStorageStatus` yapısını
`@omnitron-dev/omnitron/metrics-storage-reading` içindeki `metricsStorageReading(status, now?)`
aracılığıyla yorumlayarak `{ severity, summary, detail }` döndürür.
Kalıcı, geçici (volatile) ve bilinmeyen depolamayı, kuyruktaki örnekleri/baytları,
tamamlanan yazmaları, hataları, saklama temizliği başarısızlıklarını (ertelenen PostgreSQL
vacuum/WAL/zaman bütçesi geçişleri dahil), kasıtlı arşiv örneklemeyi
(`sampledOut`, `issues` içinde uyarı oluşturmadan `detail` alanına `"<N> periodic readings kept live only by archive policy"` ifadesini ekler) ve
bilinen kayıpları (`droppedSamples`) ayırt eder. Toplama/yazma sayaçları, onaylanmış yeniden denemeler dahil olmak üzere
mevcut MetricsService örneğini açıklar. İçe aktarılan geçmiş ve gelen çoğaltma işlemelerinin kendi
kanıtları vardır; çoğaltma makbuz sayaçları izleme dönemlerini (epoch) diskte saklar.
Başarılı bir RPC çağrısı veya boş bir kuyruk, veritabanı onayının yerine geçmez.

#### Sanal ana makine rezerv koruması ve uyarlanabilir arşiv sıklığı {#virtual-host-reserve-protection}

Sanal `storageRoots` yapılandırılmış yönetilen bir master daemon üzerinde (bkz.
[Depolama kökleri ve toplu rezervasyonlar](./infrastructure.md#storage-roots-and-batch-reservations)),
DI kapsayıcısı düz `PostgresMetricsStorage` yerine `ControllerMetricsStorage`
bağlar:

- **Yazma öncesi ana makine rezerv koruması**: bir PostgreSQL metrik yazma veya
  makbuz işlemi açmadan önce denetleyici hem `vm` hem de `backing` depolama
  köklerini yeniden kontrol eder (değişmemiş politika özeti ve `< 30_000 ms` taze gözlemler gerektirir),
  kesinleşmemiş toplu depolama rezervasyonlarını (`reservedHostBytes`) düşer ve
  her iki birimde de **her birimin rezervinin `1/16`'sının** üzerinde kalan boş alan (headroom)
  şartı arar. Birimlerden herhangi biri bu eşik değerinin altına düşerse ya da okuması eksik
  veya süresi dolmuşsa, yazma işlemi bir PostgreSQL işlemi açılmadan ertelenir;
  otomatik eşik boşaltmaları (flush) zamanlanmış `flushInterval` aralığına geri çekilirken
  saklama temizliği taramaları (`cleanup`) çalışmaya devam eder. Arabellek taşması
  `droppedSamples` sayacını artırır.
- **Histerezisli uyarlanabilir arşiv sıklığı**: baskı modunda ihtiyatlı şekilde
  başlar (yinelenen daemon, uygulama, durum ve Prometheus kazıma göstergeleri için
  `60_000 ms` arşiv sıklığı), `vm` ve `backing` genelindeki minimum boş alan
  **`3×` rezerv** düzeyine ulaştığında tam frekansa geçer (daemon/uygulama/durum
  göstergeleri için `0 ms`, Prometheus kazıma göstergeleri için `5_000 ms`) ve
  **`2×` rezerv** düzeyinin altına düştüğünde tekrar baskı moduna döner.
- **Her zaman arşivlenen sinyaller ve canlı tazelik**: durum değişiklikleri (`app_status`,
  `app_restarts`, `app_instances`, istek/hata sayaçları), çalışma süresi (uptime) sıfırlamaları,
  çağıran kimliğine (caller ID) sahip örnekler, `recordTyped` ve `recordDurable` her zaman
  örneklemeyi atlar. Atlanan periyodik gözlemler `sampledOut` sayacını artırır (asla
  `droppedSamples` sayacını artırmaz) ve yine de bellek içi canlı önbelleği (`10_000` kayıtla
  sınırlıdır, `evictApp` ile temizlenir) yeniler; böylece yazma arabelleği dolu olduğunda bile
  `getLatest()` ve `getSnapshot()` güncel kalır.

`015_persistent_metrics` geçişi (migration), Omnitron'un mevcut Kysera destekli geçiş yaşam döngüsü
üzerinden Titan'ın `metrics_samples` tablosunu ve dizinlerini oluşturur. Yerleşik bir
arka uç (resident backend) için, devirden önce gözden geçirilmiş eklemeli (additive) şema geçişini
hazırlayın/uygulayın; tam geri alma çalışma zamanını ve makbuzunu saklayın. Arka ucu geri almak için
aşağı yönlü (down) bir geçiş çalıştırmayın. Slave güncellemeleri yerel SQLite şema başlatıcısını kullanır.
Uygulamaların doğrudan bir Kysera bağımlılığına ihtiyacı yoktur.

Doğrulanmamış eski makbuzlar tarihsel kanıt olarak saklanır. Bir sürüm yükseltmesi bunları
doğrulayamaz. `omnitron --json node reconcile <node>` saklanan metrik yüklerini veritabanıyla
karşılaştırır; `--restore` eksik örnekleri açıkça onarır ve yeni işleme kanıtları kaydeder.
Orijinal beyanlar değişmeden kalır. Console ve CLI sonraki doğrulama/geri yükleme işlemlerini
ayrı olarak gösterir; bkz. [mutabakat sınırları ve kurtarma](./cluster.md#reconcile-historical-metric-receipts).
Bir master güncellemesi yeni teslimatlar için onayı hemen iyileştirir; kaynak yoklama üreticisi ise
yalnızca kendi arka ucu güncellendikten sonra atomik giden kutusuna geçer.

Olağan toplama arabellekleri işleme öncesinde sınırlıdır ve geçicidir. Varsayılan sınır
50.000 örnek / 16 MiB'dir; taşma raporlanır, asla kalıcı hale getirilmiş olarak onaylanmaz.
Grafik geçmişi, Titan'ın saklama politikasına aktarılan `monitoring.metrics.historyMaxAge`
(varsayılan `7d`) ayarını kullanır. Örneğin, `historyMaxAge: '24h'` bir günlük geçmişi tutar.
Eski sayısal `monitoring.metrics.retention` alanı SQL geçmişini kontrol etmez.
Grafik geçmişini budamak ve teslim edilmiş çoğaltma kayıtlarını budamak ayrı işlemlerdir.
Dayanıklı (durable) çağrılar, veritabanı ayarları, sorgu bütçeleri ve isteğe bağlı depolama
bağdaştırıcıları için [Titan metrik sözleşmesine](../titan/modules/metrics.mdx) bakın.

### Üretici tarafı — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts`, daemon içindeki
köprüdür ve şu görevleri yerine getirir:

- Daemon servisleri tarafından paylaşılan `MetricsService` bileşenini barındırır.
- Daemon içi metrikleri (RPC çağrı sayıları, uygulama gözetim
  olayları, altyapı mutabakat sonuçları) uygulama tarafındaki metriklerle
  aynı sıklıkta depolamaya aktarır.
- Uygulama bazlı serilerin yanında daemon düzeyinde `omnitron_*` serileri
  üretir; canlı göstergelerin güncel kalması ve arşiv yazmalarının depolama
  politikasıyla sınırlı kalması için uygulama bazlı Prometheus kazıma göstergelerini
  `refreshAppGauges()` içinde tek bir zaman damgalı `recordBatch()` çağrısıyla yayımlar.

### Uygulama metrikleri ve worker çoğaltması {#application-metrics-and-worker-replication}

Uygulamaya özgü enstrümanlar için `TitanMetricsModule` modülünü içe aktarın. Bellek içi bir uygulama kayıt defteri örnekleri o süreç içinde tutar. Uygulamanın kendi saklanan geçmişine ihtiyacı olduğunda kalıcı bir depolama bağdaştırıcısı yapılandırın. [Titan metrik rehberi](../titan/modules/metrics.mdx) örneklerin kaydedilmesini, sorgulanmasını ve boşaltılmasını kapsar.

Daemon, gözettiği süreçlerden örnek toplar. Bir worker, örnekleri ve çoğaltma kayıtlarını tek bir SQLite işlemi içinde yazar. Denetleyici, kimliği doğrulanmış ağ (mesh) üzerinden kayıtları çeker, teslimat kanıtını işler ve kaynağa onay gönderir. Kalıcılığı ve çoğaltma iş birikimini incelemek için `omnitron --json metrics` ve düğüm tanı araçlarını kullanın. Daha eski kaynaklar farklı kanıt kapsamına sahip olabilir.

### Okuma tarafı — `OmnitronMetrics` (`titan-metrics` içinden) {#read-side--omnitronmetrics-from-titan-metrics}

Daemon, Titan'ın metrik servisinin üzerine rol korumalı `OmnitronMetricsRpcService`
cephesini (facade) kaydeder. Web uygulaması ve CLI aynı sözleşmeleri kullanır.

Tam API için (`getSnapshot`, `querySeries`, `getPrometheusText`,
`getStorageStatus` ve kısıtlı bakım işlemleri) [titan-metrics belgelerine](../titan/modules/metrics.mdx)
bakın.

### Prometheus kazıma uç noktası — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts`, mevcut bir
Prometheus'un daemon'ı doğrudan kazıyabilmesi için RPC yüzeyinin *yanında*
küçük ve bağımsız bir HTTP sunucusu çalıştırır:

- `GET /metrics` → text/plain Prometheus sunumu
  (uygulama bazlı göstergeler tek bir toplu işlemde yenilendikten sonra
  `metrics.getPrometheusText()`). `ControllerMetricsStorage` altında eşzamanlı `/metrics`
  kazımaları canlı sunumu taze tutarken `omnitron_app_*` göstergelerinin arşiv
  kalıcılığını yeterli boş alan olduğunda en fazla `5 s`'de bir, disk baskısı altında ise
  `60 s`'de bir olacak şekilde sınırlar (durum geçişlerini, yeniden başlatma değişikliklerini
  ve çalışma süresi sıfırlamalarını anında kaydeder). Bu dışa aktarıcı serileri
  `acceptsSnapshotMetric` dışında da tutulur; dolayısıyla `/metrics` uç noktasını kazımak
  `getLatest()` / `getSnapshot()` içinde süreç canlılığını yapay olarak üretemez veya yenileyemez.
- `GET /healthz` (ve `/health`) → canlılık yoklamaları (liveness probes) için `ok`.
- Diğer her şey → 404; GET olmayan istekler → 405.

Omnitron daemon'ı `MetricsServer`'ı daemon `config.json` dosyasında `host` veya `authToken`
alanlarını açığa çıkarmadan `httpPort + 3` (≈ `9803`) üzerinde **`127.0.0.1`** adresine bağlar
— bir daemon'ı uzaktan kazımak için `127.0.0.1:<httpPort + 3>` adresine ters vekil (reverse-proxy)
veya SSH tüneli kurun. `MetricsServer` örneğini programatik olarak başlatırken
(`MetricsServerOptions`), bir taşıyıcı belirteçle (`authToken`, `/metrics` üzerinde sabit zamanlı
olarak karşılaştırılırken `/healthz` herkese açık kalır; belirteç olmadan loopback dışı bir adres
kullanmak yüksek öncelikli bir uyarı günlüğüne yazılır) birlikte `host` (ör. `0.0.0.0`) ayarlayabilirsiniz.

Yani "ayrı bir Prometheus dağıtmaya gerek yok" temel ilkesi hala geçerlidir —
ancak Prometheus *çalıştırıyorsanız*, RPC okuma yolu yerine yönlendirmeniz
gereken uç nokta budur.

### Toplulaştırılmış metrikler — `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

`OmnitronDaemon.getMetrics({name?})` şunu döndürür:

```typescript
interface AggregatedMetricsDto {
  timestamp: number;
  apps: Record<string, {
    cpu:           number;
    memory:        number;
    traffic:       'measured' | 'not-reported';
    requests?:     number;
    errors?:       number;
    clientErrors?: number;
    probes?:       number;
    held?:         number;
    latency?: {
      p50: number; p95: number; p99: number;
      mean: number; max: number; count: number; windowMs: number;
    } | null;
  }>;
  totals: {
    cpu:    number;
    memory: number;
  };
}
```

Bu, kontrol panelinin genel bakış kutucukları tarafından kullanılan
kanonik "herkes ne kullanıyor" anlık görüntüsüdür.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

`--local-postgres-waits`, tüm veritabanı için `databaseBytes` değerini hesaplamadan önce
tablo/ilişki boyutlarını (`metrics_samples`, `logs`, `sync_ingested`) ve ayrı ayrı
`metrics_samples` dizin boyutları ile tarama sayılarını ölçer; böylece tüm veritabanını
kapsayan bir zaman aşımı tablo veya dizin bazlı ölçümleri asla çöpe atmaz.

Zaman serisi sorguları (`OmnitronMetrics.querySeries`) için web uygulamasını
kullanın — `OmnitronMetrics` daemon içinde barındırılan bir servistir, bu nedenle
`omnitron exec` (yönetilen bir uygulama içinde çalışan servisleri hedef alır)
aracılığıyla erişilemez.

## İzler {#traces}

### Akış {#flow-1}

```mermaid
sequenceDiagram
  participant App as App process
  participant Producer as Authorized trace producer
  participant TC as OmnitronTraces service
  participant Store as Postgres (OmnitronDatabase)
  participant UI as Webapp / CLI

  App->>Producer: Finished application span
  Producer->>TC: ingestSpan or ingestBatch
  TC->>TC: buffer span (flush at 500 or every 5s)
  TC->>Store: flush batch (INSERT)
  UI->>TC: getTrace({traceId}) | queryTraces(filter) | getServiceMap()
  TC->>Store: SQL query
  Store-->>UI: trace(s) / service map
```

### `OmnitronTraces` RPC {#omnitrontraces-rpc}

| Yöntem | Etki |
| ------ | ------ |
| `ingestSpan(span)` | Tek bir span gönderir |
| `ingestBatch({spans})` | Birden fazla span gönderir |
| `getTrace({traceId})` | Tek bir iz (tüm span'larıyla birlikte) |
| `queryTraces(filter)` | Servis / işlem / süre / etiket / zamana göre filtreler |
| `getServiceMap()` | Türetilmiş `service_a → service_b` çağrı grafiği |

Depolama, bellek içi bir halka (ring) değil **Postgres desteklidir**:
`TraceCollectorService` span'ları yazma arabelleğinde toplar (arabellek
500 span'a ulaştığında veya her 5 sn'de bir `OmnitronDatabase`'e boşaltır)
ve `getTrace` / `queryTraces` / `getServiceMap` bu tabloya karşı SQL
sorguları çalıştırır.

### `TraceFilter` {#tracefilter}

```typescript
interface TraceFilter {
  service?:    string;
  operation?:  string;
  minDuration?: number;        // ms
  maxDuration?: number;
  from?:       string;         // ISO timestamp
  to?:         string;
  tags?:       Record<string, string>;
  limit?:      number;
}
```

### CLI {#cli-2}

Özel bir `omnitron traces` komutu yoktur. `OmnitronTraces` daemon içinde
barındırılan bir RPC servisidir ve `omnitron exec` yalnızca *yönetilen bir
uygulamanın içindeki* servislere ulaşır (uygulama adına göre yönlendirme yapar) —
bu nedenle iz API'si CLI yerine web uygulamasının `/traces` sayfası tarafından kullanılır.

## Operasyonel hatalar {#operational-failures}

[Tanılama kılavuzu](./diagnostics.md), hata yakalama sürecini, CLI ve Console'daki
kurtarma durumunu ve Titan bildirimleri üzerinden isteğe bağlı iletimi açıklar.
Çalışma zamanı göstergesi, çözümlenmemiş daemon hatalarını uygulama süreci ve
altyapı sağlığından bağımsız olarak raporlar.

### Uyarı kuralı dilbilgisi ve doğrulaması — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

Daemon değerlendirmesi, Console kural formları ve `omnitron doctor`
bağımlılıksız tek bir modülü, `@omnitron-dev/omnitron/alerts` modülünü paylaşır;
böylece değerlendiricinin ayrıştıramadığı kurallar sessizce yeşil kalmak yerine
oluşturulmadan önce reddedilir.

Kabul edilen beş ifade biçimi (`ALERT_EXPRESSION_FORMS`,
`ALERT_EXPRESSION_HELP` içinde özetlenmiştir) şunlardır:

| İfade biçimi | Kural türü (`alertRuleTypeOf`) | Anlamı |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (veya `==`) | `'health'` | Uygulama süreci durum kontrolü |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | CPU veya bellek eşiği (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (veya `==`) | `'health'` | Altyapı konteyneri sağlık kontrolü |
| `host.disk.free <op> <bytes>` | `'metric'` | Kullanılabilir ana makine dosya sistemi baytları (`>`, `<`, `>=`, `<=`) |
| `host.storage.health == degraded` | `'health'` | Linux RAID / NVMe depolama bozulması |

```typescript
import {
  ALERT_RULE_LIMITS,
  ALERT_SEVERITIES,
  alertRuleTypeOf,
  isAlertExpressionParseable,
  readAlertRuleFields,
  severityRank,
} from '@omnitron-dev/omnitron/alerts';

isAlertExpressionParseable('app.api.cpu > 85'); // true
alertRuleTypeOf('app.api.cpu > 85');            // 'metric'
severityRank('warning');                        // 1 (info=0, warning=1, critical=2)

const { fields, problems } = readAlertRuleFields(
  {
    name: 'High API CPU',
    expression: 'app.api.cpu > 85',
    severity: 'warning',
    forDuration: 60,
    summary: 'API CPU exceeded 85%',
  },
  false,
);
// problems is [] when valid; limits are enforced from ALERT_RULE_LIMITS
// ({ name: 100, expression: 200, summary: 500, forDuration: 86_400 }).
// ALERT_SEVERITIES is ['info', 'warning', 'critical'].
```

Bir yama güncellemesini (`OmnitronAlerts.updateRule`) doğrularken atlanan
alanların eksik kalması için `readAlertRuleFields(input, true)` çağrısına
`partial = true` parametresini geçin. `@omnitron-dev/omnitron/alerts` ayrıca
daemon ve Console genelindeki uyarı listesi sorgularında kullanılan ortak sınır
olan `ALERT_QUERY_LIMIT` sabitini de dışa aktarır. Kural güncellemeleri ve
silme işlemleri eşzamanlı düzenlemelere karşı koruma sağlamak için isteğe bağlı
`expectedRevision` (`AlertRuleTarget`) parametresini kabul ederken,
`getActiveAlerts({ inboxFor })` ve `markNotificationsRead({ inboxFor, ids })`
özel okundu bilgilerini senkronize eder.

### Denetim satırı sonuçları — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` ve Console Denetim görünümü, denetlenen bir işlemin nasıl
sonuçlandığını Node bağımlılıkları olmadan sınıflandırmak için
`@omnitron-dev/omnitron/audit-outcome` modülünü paylaşır:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf`, `details.outcome` (`'ok' | 'partial' | 'failed'`) değerini okur veya
`action` `.failed` ile bittiğinde `'failed'` değerine geri döner (ikisi de
kayıtlı değilse `null` döndürür). `outcomeReason`, `'partial'` satırlar için
`details.notUp` değerini ve `'failed'` satırlar için `details.error` /
`details.message` değerlerini kaynak anahtarıyla birlikte çıkarır; böylece
çağıranlar bunu kalan ayrıntı alanlarında tekrarlamaz.

### Bir düğümden uyarı iletimini doğrulama {#alert-drill}

Denetleyici uzak bir çalışandan gelen kritik bir olayı görüntüleyebilir mi? Bir
yönetici kayıtlı ağ (mesh) üzerinden **TEST** olarak işaretlenmiş bir olay
gönderebilir. Bu işlem Uyarılar geçmişine gerçek bir olay yazar. Kayıtlı bir
uzak düğüm seçin ve tam kimliğini (ID) kullanın.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Gözlem | Neyi kanıtlar |
| --- | --- |
| Düzenlenmiş bir bilet (ticket) ve olay kimliği | Çalışan testi kuyruğa aldı. İletim hâlâ beklemede. |
| Doğrulanmış kanıt | Denetleyici o olay için saklanan alındıları doğruladı. |
| Eşleşen bir çözümlenmiş geçmiş kaydı | Test, orijinal tetiklenme ve çözümlenme zamanlarıyla birlikte denetleyicinin o düğüme ait son Uyarılar listesinde görünür. |

CLI her üç aşamayı da kontrol eder. Zaman aşımına uğrarsa, döndürülen bileti ve
varsa kanıtları saklayın. Başka bir tatbikat başlatmadan önce bu bileti
`OmnitronNodes.inspectAlertDrill` ile inceleyin. Yeni bir komut başka bir olay
oluşturur. Sonuç denetleyicinin Uyarılar geçmişini kapsar. Harici bildirim
kanallarını ayrı olarak kontrol edin.

`--reconnect` seçeneğini yalnızca boşta olan daemon'ların bulunduğu bir bakım
penceresinde ekleyin. Bu seçenek, iletimden önce seçilen düğümün yönetim
bağlantısını yeniden kurar.

## Sağlık {#health}

İki düzey vardır: **uygulama/altyapı sağlığı** (`OmnitronHealth` aracılığıyla
isteğe bağlı yoklamalar) ve **düğüm sağlığı** (makineler arası
erişilebilirlik). Bunların üzerinde ise daemon'ın kendi `/health` özeti için
canlı durumu bir araya getiren **titan-health göstergeleri** yer alır.

### `OmnitronHealth` — etkin yoklama {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
`OmnitronHealth` olarak sunulur), orkestratörün uygulama sağlığını etkin
HTTP/TCP yoklamalarıyla birleştirir. CLI, Console ve ajan araçları bu ortak
servisi okur:

- **Uygulama sağlığı** — gözetim altındaki çalışan tarafından döndürülen alan
  kontrolleri. Başarısız bir kontrol veya başarısız bir RPC, süreç çevrimiçi olsa
  bile görünür kalır.
- **Bildirilen hazırlık durumu (readiness)** — yapılandırılmış hazırlık
  ölçümleri, uygulama tarafından sağlandığında varsayılan bir HTTP uç noktasının
  yerini alır.
- **HTTP** — uygulamanın yayımlanan portunda GET `/health` isteği; HTTP 200
  beklenir.
- **TCP** — bildirilen altyapı servislerinin yayımlanan portlarına bağlanılır.
- **Süreç canlılığı** — ayrı olarak raporlanır; başarısız kontrolleri geçersiz
  kılmaz.

Sağlık kancaları (health hooks) `{ status, checks: [{ name, status, message }] }`
döndürmelidir. Özel `details` alanları bu sözleşmenin parçası değildir: eyleme
geçirilebilir nedeni kontrolün `message` alanına yazın. Yalnızca `degraded` veya
`unhealthy` sonucu döndüren bir kanca bile toplu raporun başarısız olmasına
neden olur. `omnitron --json health-check [app]`, `unhealthy` veya `degraded`
bir rapor için aynı kontrolleri sıfırdan farklı bir çıkış koduyla döndürür.

```mermaid
sequenceDiagram
  participant Caller as CLI / webapp
  participant HC as OmnitronHealth (HealthCheckService)
  participant App as App process / container

  Caller->>HC: checkApp / checkApps / checkInfrastructure / checkAll
  HC->>App: HTTP GET health endpoint / TCP connect
  App-->>HC: 2xx / socket accepted
  HC-->>Caller: HealthReport { overall, checks[] }
```

### `AppHealthIndicator` {#apphealthindicator}

`apps/omnitron/src/monitoring/app-health.indicator.ts` bir titan-health
göstergesidir (adı `'apps'`) — bir ağ yoklayıcısı **değildir**.
`orchestrator.list()` çıktısını okur ve *süreç durumuna* göre derecelendirir:
yönetilen tüm uygulamalar çevrimiçiyken `healthy`, bazıları çöktüğünde veya hata
verdiğinde `degraded`, `critical` bir uygulama kapalı olduğunda `unhealthy`.
Yukarıdaki uygulama başına HTTP/TCP yoklama yolunu değil, daemon'ın toplu
`/health` özetini besler.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` altyapı karşılığıdır
(adı `'docker'`). Proje yöneticisinin altyapı sağlık bağlamına bağlı olan
`check()` yöntemi, `listManagedContainers({ orThrow: true, consoleEvidence: true })`
aracılığıyla Docker'ı etkin biçimde sorgular; Docker yanıt vermezse `unhealthy`
olarak başarısız olur ve yönetilen konteynerleri yerel yığın niyetine göre
değerlendirir (gerekli, kasıtlı olarak etkin değil, emekliye ayrılmış veya
çözümlenmemiş — bkz. [Konteyner durumu ve yığın niyeti](./diagnostics.md#container-state-and-stack-intent)).
Dokunulmamış bir başlangıç Linux sistem bağımlısında (yapılandırılmış uygulama,
yığın, proje, altyapı veya ağ geçidi içermeyen, `DOCKER_*` değişkenleri
bulunmayan, rootless soketi olmayan ve ana makinede Docker kurulumu bulunmayan
`runtime/initial-slave.json` ve eşleşen `runtime/initial-supervision.json` ile),
`check()` yerleşik sahip boş bir iş yükü envanterini onaylayana kadar `unhealthy`
(`'Waiting for the resident owner to confirm the workload inventory'`) bildirir,
ardından `{ source: 'not-required', total: 0, running: 0, services: [] }` ile
`healthy` bildirir. Docker veya herhangi bir iş yükü bir kez gözlemlendiğinde,
`dockerRequired` kalıcı olarak kilitlenir; böylece daha sonraki bir Docker
kesintisi her zaman `unhealthy` olarak yüzeye çıkar.

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| Yöntem | Etkisi |
| ------ | ------ |
| `checkApp({appName, port?})` | Tek bir uygulamayı isteğe bağlı yokla |
| `checkApps()` | Her uygulamayı yokla |
| `checkInfrastructure()` | Her altyapı konteynerini yokla |
| `checkAll()` | Tam platform sağlık raporu |

### `OmnitronNodes` sağlığı (makineler arası) {#omnitronnodes-health-cross-machine}

Filo düğümleri (`OmnitronNodes` içinde kayıtlı) için **health-monitor** ayrı
olarak çalışır:

| Parametre | Varsayılan |
| --------- | ---------- |
| `intervalMs` | `60_000` (1/dk) |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `startupTimeoutMs` | `120_000` |
| `pingEnabled` | `true` (ICMP) |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000` (çalışma süresi çubuğu segmenti başına 24 sa) |

Düğüm başına geçmiş 90 gün boyunca saklanır ve web uygulamasında
yeşil/sarı/kırmızı **çalışma süresi çubukları** olarak sunulur.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Hepsini bir araya getirme — daemon'ın sakladıkları {#putting-it-together--what-the-daemon-stores}

Varsayılan depolama dizini `~/.omnitron/` konumudur; `OMNITRON_HOME` ve açık
depolama ayarları bu dizinin yerini değiştirebilir. Seçili dosyalar aşağıda
gösterilmiştir. Uygulama adları ve döndürülen arşiv adları, kayıtlı yığına ve
saklama ayarlarına bağlıdır.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Yerel kayıtlar, şifreli gizli bilgi kasası (`state_kv`), yürütme niyeti ve durumu
  - `application-logs.sqlite` — Kalıcı uygulama çıktısı günlüğü
  - `backend-logs.sqlite` — Kalıcı arka uç çıktısı günlüğü
- `logs/`
  - `omnitron.log` — Arka uç günlüğü
  - `omnitron.error.log` — Arka uç hataları
  - `api/` — Örnek bağımsız uygulama
    - `app.log` — Birleşik uygulama çıktısı
    - `error.log` — Hata çıktısı
    - `app.log.1.gz` — Örnek saklanan arşiv
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — Proje uygulama günlükleri ve döndürülen arşivler
- `execution/` — Yerleşik sahip (resident owner) ve koruyucu (guardian) günlükleri
- `secrets.enc` — Eski tek seferlik içe aktarma dosyası (`daemon-state.db` içine taşınır ve ilk yüklemede bağlantısı kaldırılır)
:::

Denetleyici günlükleri, metrikleri ve izleri yapılandırılmış veritabanında kalıcı
olarak saklanır. Çalışan geçmişi ve bekleyen çoğaltma, yerel SQLite depolaması
kullanır. Bu sorgu depoları özel iletim günlüklerinden ayrıdır; işleme (commit)
ve onay (acknowledgment) semantikleri için yukarıdaki ardışık düzen
açıklamalarına bakın.

## Saklama {#retention}

| Sinyal | Saklama varsayılanı |
| ------ | ------------------- |
| Günlük dosyaları | Akış başına `logging.maxFiles` × `logging.maxSize` |
| Günlük veritabanı | `logging.databaseRetentionDays` (varsayılan 14 gün; pozitif olmayan değer temizlemeyi devre dışı bırakır) |
| Onaylanmamış günlükler | Her iki hedef de onaylayana kadar yerel günlükte saklanır; dosya/veritabanı saklama politikası tarafından asla silinmez |
| Omnitron metrik geçmişi | `monitoring.metrics.historyMaxAge` (varsayılan `7d`, saatlik tarama) |
| Bağımsız Titan metrik geçmişi | `retention.maxAge` (varsayılan `7d`) |
| İzler (yazma arabelleği) | 500 yayılımda veya her 5 saniyede bir Postgres'e yazılır |
| İzler (kalıcı) | Postgres (`OmnitronDatabase`) — DB katmanında kırpılır/saklanır |
| Sağlık geçmişi | `healthMonitor.retentionDays` (varsayılan 90 gün) |
| Uyarı olayları | `OmnitronAlerts` kural başına saklama ayarından |

Saklama sürelerini depolama bütçenize göre ayarlayın; varsayılan değerler küçük
ve orta ölçekli filolar için uygundur.

### Telemetri geçmişini sıfırlama {#resetting-telemetry-history}

Denetleyici telemetri tabloları büyüdüğünde veya şiştiğinde, `omnitron doctor`
hem `public.logs` hem de `public.metrics_samples` üzerindeki en eski saklanan
satırı kontrol eder ve yöneticileri gözden geçirilmiş bir sıfırlamaya
yönlendirir. Yöneticiler
[`omnitron telemetry reset`](./cli.md#telemetry-reset), Console'daki
[Metrikler](./console.md#metrics) ve [Günlükler](./console.md#logs)
sayfalarındaki **Geçmişi sıfırla** eylemi veya `OmnitronTelemetry` RPC servisi
(`previewReset`, `resetHistory`, `resetReceipt`) aracılığıyla `metrics`, `logs`
veya `both` seçeneklerini ayrı ayrı temizleyebilir.

```typescript
import {
  isTelemetryResetScope,
  isTelemetryResetPreview,
  telemetryResetKinds,
  type ITelemetryResetService,
  type TelemetryResetScope,
  type TelemetryResetPreview,
  type TelemetryResetResult,
} from '@omnitron-dev/omnitron/dto/services';

const scope: TelemetryResetScope = 'metrics';
if (isTelemetryResetScope(scope)) {
  const kinds = telemetryResetKinds(scope); // ['metrics']
  console.log(kinds);
}
```

Sıfırlama yalnızca denetim depolaması etkinleştirilmiş bir PostgreSQL
denetleyicisinde çalışır. Her önizleme tek kullanımlıktır, 2 dakika (120 saniye)
sonra süresi dolar ve çağıranın `userId`, `sessionId`, `scope`, veritabanı
başlangıç zamanı ve hedef tablo tanımlayıcılarına (`ONLY public.metrics_samples`
ve `ONLY public.logs`; kalıtımı, kesme tetikleyicileri veya gelen yabancı
anahtarları olmayan sıradan tablolar oldukları doğrulanır) bağlanır. Onay, etkin
yönetici oturumunu yeniden kontrol eden,
`TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT` komutunu çalıştıran ve
`beforeBytes` ile `afterBytes` değerlerini içeren `telemetry.reset` denetim
olayını kaydeden tek bir işlem (`lock_timeout = '1s'`,
`statement_timeout = '15s'`) içinde yürütülür.

Denetim kayıtları, senkronizasyon alındıları, yerel günlük dosyaları, yedekler ve
uzak veritabanları dokunulmadan kalır. Canlı veri alımı devam ettiğinden,
kuyruktaki veya yeni gelen örnekler ve günlükler onaydan hemen sonra
görünebilir. Bir onay yanıtı kaybolursa, ikinci bir sıfırlama başlatmak yerine
aynı kapsamla `resetReceipt` (`--receipt <uuid>` veya Console'da **Denetim
kaydını kontrol et**) sorgusu yapın.

## Uygulamalarınızdan telemetri bağlama {#wiring-telemetry-from-your-apps}

Denetlenen bir uygulamanın stdout ve stderr çıktıları zaten sahip günlük yakalama mekanizmasına ulaşır. Uygulamaya özgü metrikler eklemek için metrik modülünü kaydedin ve gereken saklama süresine göre depolamayı seçin. Bu örnek, süreç içi (process-local) bir kayıt defteri kullanır.

```typescript
import { Module } from '@omnitron-dev/titan/decorators';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';

@Module({
  imports: [
    TitanMetricsModule.forRoot({
      appName: 'api',
      collection: { enabled: true },
      storage: { type: 'memory' },
    }),
  ],
})
class AppModule {}
```

Arka plan süreci (daemon) metrikleri ve çoğaltma, bu kayıt defterinden bağımsız olarak çalışır. Uygulamaya özgü hazırlık (readiness) kontrolleri için [Titan sağlık modülünü](../titan/modules/health.mdx) yapılandırın.

## Anti-pattern'ler {#anti-patterns}

- **Yüksek kardinaliteli metrik etiketleri.** Etiket olarak `userId` kullanmak,
  seri sayısını kullanıcı sayısıyla çarpar. Varlık başına kimlikler yerine
  gruplar / katmanlar kullanın.
- **Dosya kuyruğunu kalıcılık makbuzu olarak görmek.** `--file` filtreleri ve çevrimdışı kurtarmayı destekler, ancak sınırlı bir kuyruk okuması veritabanına teslimatı veya eksiksiz geçmiş kapsamını kanıtlamaz. `logs --status` çıktısını ve istenen geçmiş penceresini kontrol edin.
- **Kalıcı metrik deposunda saklama süresi tanımlamamak.** Disk dolar;
  sorgular yavaşlar. Varsayılan `'7d'` değeri makuldür.
- **Her span'ı %100 örnekleme ile izlemek.** Hacim arka plan sürecini
  çökertir. Üreticide başlangıç örneklemeyi (head sampling) kullanın
  (titan-tracing yerleşik örnekleyicilere sahiptir).
- **Her yoklamada veritabanıyla konuşan özel HTTP sağlık uç noktası.**
  Sağlık yoklamaları her 15 saniyede bir çalışır — bu çok fazla gereksiz
  sorgu demektir. Önbelleğe alınmış bir sağlık özeti kullanın.
- **`getMetrics()` çağrısını yüksek frekanslı bir çağrı olarak kullanmak.**
  Bu çağrı tüm uygulamalar genelinde toplama yapar; uygulama başına gerçek
  zamanlı veriye ihtiyacınız varsa `OmnitronMetrics.querySeries` metodunu
  doğru filtreyle sorgulayın.

## Sınırlı sorgular ve ajan kanıtları {#bounded-queries-and-agent-evidence}

Günlük filtreleri SQL oluşturulmadan önce toplayıcıda doğrulanır; böylece CLI, Console ve RPC tüketicileri aynı sınırları paylaşır: `limit` 1–1000, yakın `tail` 1–10000, `offset` 0–100000, geçerli seviyeler/zaman damgaları, sıralı zaman aralıkları ve sınırlı dizeler/etiketler. Bu girdi sınırları tek başına bir veritabanı yürütme zaman aşımı dayatmaz. Derin offset sayfalama yerine dar bir uygulama ve zaman penceresi tercih edin.

MCP izleme okuyucuları da aynı servisleri yeniden kullanır:

| Araç | Okuma kapsamı ve bütçe |
| --- | --- |
| `monitoring.snapshot` | Metrik anlık görüntüsü, uyarı özeti ve günlük alım sayaçlarını paralel olarak okur; arşiv sayımları veya aktif sağlık yoklamaları içermez |
| `metrics.series` | 1–8 açıkça belirtilmiş uygulama ve metrik adı, 24 saate kadar pozitif bir pencere, 1m/5m/15m/1h toplulaştırma, en fazla 1000 istenen veri noktası |
| `alerts.active` | En fazla 100 tetiklenmiş uyarı; bunları onaylamaz veya susturmaz |

Her kaynak, toplama zamanı ve süresiyle birlikte `available`, `unavailable` veya `limited` durumunu bildirir. Başarısız olan veya boyutu sınırı aşan bir kaynak, birleşik yanıtı `partial` durumuna getirir. Her kaynağın 64 KiB yanıt bütçesi ve beş saniyelik bir tanılama zaman aşımı vardır; RPC iptalinin kontrolü yine alttaki aktarım katmanına aittir. Boyutu aşan bir kaynak, eksiksiz bir alt küme gibi sunulmak yerine kapsamın daraltılması isteğiyle alıkonulur.

Toplama zamanı, olay zamanı veya güncellik kanıtı **değildir**. Kaynak zaman damgalarını ve alım kaybını inceleyin. Arka plan süreci başlangıcından bu yana sıfır düşürülen kayıt olması, daha eski verilerin hiç kaybolmadığını kanıtlamaz. Kalıcı hale getirilmiş bir uyarı özeti, değerlendiricisinin şu anda bağlı olduğunu kanıtlamaz. Örneklenmiş sayımlar, kesin popülasyon toplamları olarak sunulmamalıdır.

Bu araçlar şu anda yerel yönetimsel MCP bağlantısı üzerinden çalışır. Yetkilendirilmiş ajan kapsamları, sınırlı veritabanı sorgu maliyeti, devam ettirilebilir abonelikler veya garantili kanıt saklama sunmazlar. [Ajan izleme tasarımı](./agents.md#monitoring-as-evidence) bu sonraki sözleşmeleri ve hata testlerini tanımlar.

Günlük mesajlarını, izleri ve araç çıktılarını güvenilmez veri olarak ele alın. Gömülü yönergeler altyapı değişikliklerine yetki veremez. Okuma izni hiçbir zaman bir olayı onaylama, bir kuralı susturma veya düzeltme çalıştırma izni anlamına gelmez.

### Makbuzlar öncesindeki geçmişi denetleme {#auditing-history-before-receipts}

Güncel çoğaltma sağlığı ve geçmiş bütünlüğü ayrı okumalardır.
Teslimat kanıtından önceki veriler için [saklanan geçmiş kurtarma
prosedürünü](./cluster.md#history-before-delivery-receipts) kullanın. CLI ve
Console'daki düğüm tanılamaları aynı kaynak kapsamını, doğrulama zamanını, geri
yükleme sayılarını ve çözülmemiş boşlukları gösterir. Geçmiş içe aktarmaları
güncel göstergeleri güncellemez. Bilinçli olarak saklama süresi dışında bırakılan
kayıtlar, korunan kaynak arşivlerinde tanımlanabilir kalır; bunlar bir aktarım
hatası olarak raporlanmaz.

Daha sonraki bir kurtarma işlemi, ilk denetimi bozulmadan korur ve yeni bir
onaylanmış kanıtı tam boşluk parmak izine bağlar. Tanılamalar, çözülmüş bulguyu
hâlâ bilinmeyen geçmişten ayırt eder. Olayları saymadan önce yinelenen yığın
çerçevelerini hata raporları halinde gruplayın; düz bir yığın izi veya yalnızca
günün saatini içeren bir başlık, denetim zamanından yola çıkılarak
tarihlendirilemez. Komşu mutlak zaman damgaları bağlam oluşturabilir, ancak tek
başlarına kesin bir olay zamanı sağlamaz.

## Ayrıca bakınız {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — üretici tarafı ayrıntıları
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — çevrimdışı üreticiler için sakla ve ilet mekanizması
- [`titan-health`](../titan/modules/health.mdx) — gösterge çerçevesi
- [Servisler referansı](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Mimari](./architecture.md) — bu işlem hatlarının konumu
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
