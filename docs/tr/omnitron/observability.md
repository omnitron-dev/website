---
sidebar_position: 10
id: "tr/omnitron/observability"
slug: "/tr/docs/omnitron/observability"
title: "Gözlemlenebilirlik"
description: "Logların, metriklerin, izlerin ve sağlık sinyallerinin Omnitron üzerinden nasıl aktığı."
locale: "tr"
canonicalId: "omnitron/observability"
canonicalSha256: "f2cdccdbfe8b4c4f"
---

# Gözlemlenebilirlik {#observability}

Denetlenen uygulamalar Titan ve Omnitron üzerinden log, metrik, iz (trace) ve sağlık sinyalleri üretebilir. Kullanılabilir sinyaller uygulama modüllerine, enstrümantasyona ve yapılandırılmış depolamaya bağlıdır. Çalışan bir daemon, eksiksiz bir enstrümantasyon olduğu anlamına gelmez. Temel kurulum ayrı bir Prometheus, Loki veya Tempo dağıtımı gerektirmez.

Bu sayfa, bir sorun çıktığında hangi ayarı değiştirmeniz ve hangi depolamayı incelemeniz gerektiğini bilmeniz için bu veri hatlarını uçtan uca açıklar.

`apps/omnitron/src/{observability,monitoring,services}/` dizinine göre doğrulanmıştır.

## Dört veri hattı {#the-four-pipelines}

| Sinyal | Sorumlu | Depolama | Erişim |
| ------ | ------- | -------- | ------ |
| **Loglar** | Titan PM yakalama + `LogManager` + `LogCollectorService` | Özel SQLite teslimat günlükleri; uygulama bazlı dosyalar; PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metrikler** | `MetricsBridge`, Titan depolaması ve `OmnitronSync` | Denetleyicilerde PostgreSQL, worker'larda SQLite geçmişi ve giden kutusu (outbox) | CLI ve Console `OmnitronMetrics` üzerinden sorgular |
| **İzler (Traces)** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), yazma arabellekli | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Sağlık** | `OmnitronHealth` (uygulama/altyapı probları) + `OmnitronNodes` sağlık izleyicisi (filo) | state-store / düğüm geçmişinde kayan pencere (rolling window) | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM, bir havuz (pool) tarafından değiştirilen worker'lar da dahil olmak üzere, hazırlık (readiness) aşamasından önce çıktı yakalamayı kurar. Her boruyu (pipe) başlatılmadan (spawn) EOF'a kadar tek bir UTF-8 okuyucu yönetir. Başarısız bir başlatma durumunda çıktının depolamaya ulaşması için bir `WorkerHandle` nesnesinin var olması gerekmez. Farklı süreç örneklerinden gelen stdout ve stderr ayrı ayrı birleştirilir. Aynı kanonik kayıt dosyaları, veritabanını ve replikasyonu besler.

Yerel teslimat dosyaları, yapılandırılmış Omnitron depolama dizini altındaki `data/application-logs.sqlite` ve `data/backend-logs.sqlite` dosyalarıdır. Bunlar `synchronous=FULL` ayarı ve özel izinlerle SQLite WAL kullanır. Bekleyen mesajlar ve sonlandırılmış kayıtlar süreç değişimi boyunca korunur. Onaylanmamış loglara en eskiden başlayarak silme (oldest-first eviction) uygulanmaz. Kurtarma işlemi yalnızca PID'yi değil, yazıcının ana makine önyükleme (host boot) ve süreç başlangıç kimliğini de kontrol eder. Tamamlanmamış kayıtları periyodik olarak yeniden ziyaret eder; böylece devir teslimden sonra sonlanan önceki bir backend bu kayıtları bir sonraki yeniden başlatmaya kadar sahipsiz bırakmaz. Özgün yazıcının yaşam döngüsü doğrulanamıyorsa, bu baytlar açık bir tanılama bilgisiyle beklemede kalır; bir yazıcı hâlâ bunları birleştiriyor olabileceğinden sonlandırılmazlar. macOS üzerinde tüm süreç okuyucuları önyükleme oturumu UUID'sini (boot-session UUID) ve açıkça UTC olarak yakalanmış bir oluşum zaman damgasını (birth timestamp) kullanır. Eski zaman damgaları saat dilimlerini saklamazdı: değişen bir gösterim veya karma bir eski/UTC kimliği yazıcının sonlandığını kanıtlamaz. Tamamlanmamış baytları, yerel sonlanma veya ana makine önyüklemesinde doğrulanmış bir değişiklik gözlemlenene kadar beklemede kalır. Yakalama birimi günlüğüne yazamazsa boru duraklatılır ve aynı çerçeve (frame) yeniden denenir. Depolama alanının kullanılabilirliğini izleyin: geri basınç (backpressure), dolu bir boruya yazmaya devam eden bir uygulamayı sonunda bloke edebilir.

Bir veritabanı yanıtı yalnızca kapsayan işlem (transaction) commit edildikten sonra onaylanır. PostgreSQL onayı için `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` ve loglanan (logged) bir `logs` tablosu gerekir. Kalıcı SQLite için `FULL`/`EXTRA` ayarlı WAL veya `EXTRA` ayarlı bir disk geri alma günlüğü (rollback journal) gerekir. Bir slave'in yerel satırları ve replikasyon giden kutusu (outbox) tek bir işlemi paylaşır. Yeniden denemeler özgün kimlikleri (ID) korur; mevcut bir ID altındaki çakışan içerik korunur ve raporlanır, asla üzerine yazılmaz.

Veritabanı ve giden kutusu (outbox) hataları, boş mesajlı bir `AggregateError` içindeki temel bağlantı hataları da dahil olmak üzere Titan'ın sınırlı tanılama biçimlendiricisini (bounded diagnostic formatter) kullanır. Yaygın kimlik bilgisi biçimleri sansürlenir (redacted). Başarısız bir onay, mevcut boşaltma (drain) işlemini reddeder ve aynı kayıtları daha sonraki bir yeniden deneme için saklar; sahip onayı veya kapanış sırasında hemen döngüye girmez. CLI alım (ingestion) durumu ve Console aynı okumayı kullanır ve alım, yerel günlük ve sahip günlüğü hatalarını ayrı ayrı gösterir. Daha eski bir backend tarafından bildirilen boş bir hata yine de bir başarısızlık olarak kabul edilir ve ayrıntılarının kullanılamadığına dair açık bir bildirimle gösterilir.

Dosya projeksiyonunun (file projection) kendi onay mekanizması vardır. Ekleme yapmadan önce günlük, dosya kimliğini ve özgün ofseti kaydeder. Bir çökmeden sonra, eşleşen tam baytlar bir kez kabul edilir; kanıtlanmış kısmi bir ekleme o ofsetten yeniden oynatılır. İlgisiz veya değiştirilmiş baytlar bir tanılama kaydına yol açar ve dokunulmadan bırakılır. Döndürme (rotation) ve sıkıştırma işlemleri eklemelerle sıralı (serialized) yürütülür. Dosya saklama politikası, `maxSize`/`maxFiles` ayarlarına göre onaylanmış geçmiş arşivleri kaldırabilir; bekleyen teslimat kayıtlarını silmez.

### Zaman ve çok satırlı mesajlar {#time-and-multiline-messages}

- Yapılandırılmış bir mesaj kendisine sağlanan zaman damgasını korur. PostgreSQL mikrosaniyeleri saklar; özgün zaman damgası da yakalama üst verilerinde (metadata) korunur. Sıralama hiçbir zaman yapay kesirli saniyeler üretmez. Yakalama sırası ve kararlı kimlikler (ID) olay zamanından ayrıdır.
- Yapılandırılmamış mesajlar, üst sürecin borudan ilk okuma zamanını taşır. Bu yakalama zamanıdır; alt sürecin metni ne zaman ürettiğinin kanıtı değildir. Kayıt ayrıntısı `reported`, `captured`, `inferred` veya eski `observed` zaman türünü belirtir.
- JSON satırları açık sınırlar tanımlar. Girintili devam satırları ve bitişik yapılandırılmamış stderr çıktıları, bir sonraki yapılandırılmış sınıra veya 100 ms boşta kalma süresine kadar süreç/akış başına birleştirilir. Rastgele düz metin çıktısının evrensel bir mesaj sınırı protokolü yoktur; uygulama tarafından tam olarak tanımlanan sınırlar için yeni satırla ayrılmış yapılandırılmış JSON kullanın.
- Bekleyen çok satırlı bir kayıt, kabul edilmiş sayılmadan önce günlüğe kaydedilir. Kesintiye uğrayan bir sahip bu baytları kurtarılabilir durumda bırakır. 256 KiB üzerindeki fiziksel satırlar bağlantılı parçalar (linked fragments) kullanır; aşırı büyük çok satırlı kayıtlar bir devam referansı tutar. Parça sınırları atılan metin değil, açık üst verilerdir.
- Yalnızca günün saatini içeren okunabilir (pretty) başlıklar tarih çıkarımı gerektirir. Tarihsiz geçmiş çıktılar belirsiz kalır; bu uygulama eski dosyalar için geriye dönük zaman damgaları uydurmaz.

### Dosyalar ve başlangıç hataları {#files-and-startup-failures}

Bağımsız uygulamalar `logs/{app}/app.log` dosyasına; proje uygulamaları ise `projects/{project}/{stack}/logs/{app}/app.log` dosyasına yazar. Error ve fatal kayıtları ayrıca `error.log` dosyasına da gider. JSON dosyaları `_omnitron` yakalama üst verilerini içerir. Daemon `logs/omnitron.log` dosyasına yazar. Varsayılan ayarlar `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true` olarak kalır; uygulama bazlı geçersiz kılmalar için `observability.logging` kullanılır.

Yerel giriş korumaları (native entry guards), Titan kullanıma hazır olmadan önceki içe aktarmaları (imports) ve başlatma aşamasını kapsar. Bunlar stderr'e UTC zamanı, ID, bileşen ve yığın iziyle (stack) tek bir yapılandırılmış hata raporunu eşzamanlı olarak bildirir ve `$OMNITRON_HOME/data/startup-failures` altında özel bir kaynak dosyası saklar. Bir sonraki çalışan backend, bu dosyaları atomik bir içe aktarma kontrol noktası (checkpoint) ile dayanıklı günlüğü üzerinden içe aktarır. Tekrarlanan başlatmalar satırı çoğaltmaz. Bu kaynak dosyalarını kanıt olarak saklayın; bir depolama hatası stderr'i yine de kullanılabilir son hedef olarak bırakabilir.

Bellek içi kuyruk (in-memory tail), kolaylık sağlayan sınırlı bir görünümdür. Veritabanı geçmişi, dayanıklı bekleyen teslimat ve döndürülmüş dosyalar farklı saklama sürelerine ve erişilebilirliğe sahiptir; dolu bir canlı pencere, başka kayıtların bulunmadığının kanıtı değildir.

`LogManager.dispose()` sırasındaki dosya projeksiyonu, `LogManagerConfig.shutdownProjectionTimeoutMs` üzerinden yapılandırılabilen varsayılan beş saniyelik bir süre bütçesine sahiptir. İşlenmekte olan bir kayıt günlük kapanmadan önce tamamlanır; süre bütçesi dolduğunda bir sonraki kayıt ertelenir. Bu, takılı kalmış bir işletim sistemi G/Ç (I/O) çağrısını değil, birikmiş kuyruğun boşaltılmasını sınırlar. Ertelenen kayıtlar ve ekleme niyetleri SQLite'ta kalır ve bir sonraki başlatmanın ardından aynı kimlikler (ID) ve ofsetlerle yeniden oynatılır. Eşzamanlı `dispose` çağrıcıları aynı tamamlanmayı bekler. Bu sayede büyük bir türetilmiş dosya birikiminin sahip kapanış onayını süresiz olarak tutması önlenir; yazılmamış kayıtlar atılmaz veya onaylanmaz. Kapanış (disposal) dışındaki açık bir `flush()` çağrısı dosya projeksiyonunu beklemeye devam eder.

### Sahip ve denetleyici günlükleri {#owner-and-supervisor-journals}

Yerleşik yürütme sahibi (resident execution owner), arka uç (backend) değiştirildiğinde bile işçi havuzlarının (worker pools) sahipliğini korur. Yapılandırılmış stdout çıktısı; işçi değiştirme nedenlerini (`max_lifetime`, `request_count`, `memory_limit`, `memory_warning`) ve süreç çıkışlarını içerir. Yalnızca stderr akışını tutmak, JSON günlükleyici (logger) tarafından üretilen hatalar da dahil olmak üzere bu olayların kaybedilmesine yol açar.

Oluşturulan launchd işleri hem stdout hem de stderr akışlarını tutar. Yerleşik modda yürütme sahibi `$OMNITRON_HOME/execution/owner-service.log` dosyasına, arka uç koruyucusu (backend guardian) ise `$OMNITRON_HOME/execution/supervisor.log` dosyasına yazar (geçersiz kılındığında yapılandırılan yürütme dizini altına yazılır). Programatik birim (unit) oluşturma sırasında ayrı bir `stdoutLog` ayarlanabilir; aksi durumda her iki akış da `stderrLog` dosyasını paylaşır. Yok sayılan, göreli ve kontrol karakteri içeren yollar reddedilir. Oluşturulan systemd birimleri her iki akışı da açıkça journal'a yönlendirir:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Bu yerel denetleyici günlükleri, uygulama günlük arşivinden ve onun saklama politikasından ayrıdır. Bunlara ana makine (host) journal saklama kuralları veya dosya döndürme (file rotation) uygulayın. Kurulu bir birimi düzenlemek, çalışmakta olan bir sürecin dosya tanımlayıcılarını (file descriptors) yeniden bağlamaz. Eski ve yeni tanımları gözden geçirin, özgün çalışma zamanı ve özel yapılandırmayı koruyun ve kontrollü bir sahip yeniden başlatması planlayın; bu işlem sahibin uygulamalarını yeniden başlatır. Yalnızca arka ucu kapsayan bir devir (handoff), sahip günlüklemesini değiştirmez. Eski bir birim tarafından halihazırda atılmış kayıtlar yeniden oluşturulamaz.

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| Metot | Etki |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Kayıtları filtreler ve döndürür (not: tam metin filtresi `grep` değil `search` parametresidir; `limit`/`offset` ile sayfalanır) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Son `tail` kaydı (varsayılan 100) kronolojik sırada döndürür — gerçeğe yakın zamanlı izleme (tailing) için yoklama (poll) yapın |
| `getLogStats()` | Kesin saklanan kayıt sayılarını ve arşiv aralığını döndürür; yoklama tabanlı bir sağlık denetimi değil, analitik bir sorgudur |
| `getIngestionStats()` | Yakalama yeteneği, kalıcı bekleyen kayıtlar/baytlar, sahip hataları, son onaylanan DB işlemesi (commit) ve son yazma hatası; yoklama maliyeti düşüktür |

`streamLogs`, itme (push) tabanlı bir abonelikten ziyade yoklama dostu bir "son kayıtlar" çağrısıdır. `since` zaman damgası sınırını dahil eder; satır kimliğine (row ID) göre tekilleştirme yapın. Yanıt `tail` ile sınırlıdır; bu nedenle tam geçmiş pencerelerini veya canlı kuyruktan (live tail) büyük ani artışları incelemek için `queryLogs` kullanın.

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

Console **Logs** ve `omnitron logs --status`, aynı `OmnitronLogs.getIngestionStats()` okumasını kullanır. Yerel başlatma stdout/stderr dosyaları da `OmnitronLogs.readLocalLaunchLogs(...)` üzerinden okunabilir. Durum bilgisi bağlı olunan arka ucu tanımlar; günlük tablosunda uzak bir düğüm (node) seçmek, yerel bir alım (ingestion) sayacını uzak kanıta dönüştürmez. Uzak teslimat yolu için düğüm çoğaltma (replication) tanılama verilerini inceleyin.

`lastCommitAt`, en yeni olay zaman damgası değil, başarılı bir veritabanı işlemesini (commit) gösterir. `journal.pending` teslim edilmeyi bekleyen kayıtları içerir ve `journal.assembling` hâlâ birleştirilmekte olan iletileri belirtir. `ownerPending`, gözlemlenen sahip birikmiş iş yüküdür (backlog). `lastError`, `ownerError` ve journal hataları başarısızlık nedenlerini açıklar; kullanılamayan veya eski bir arka uçtaki sıfır değeri asla kanıt yerine konmaz. Sayaçlar geçmiş verilerin hiç kaybolmadığının kanıtını değil, bu toplayıcının (collector) yaşam döngüsünü tanımlar.

`capture: legacy-owner`, çalışmakta olan sahibin kalıcı protokolden yoksun olduğunu açıkça belirtir. Yalnızca arka ucu güncelleyen bir işlem; eski kırpmaları, geçici olay birikimini veya eksik veri yolu (pipe) zaman damgalarını onaramaz. Sahibi güncellemek için onaylanmış bir uygulama yeniden başlatması gerekir. Sessiz bir geri alma (rollback) olarak yeni bir sahip ile eski bir arka uç kullanmayın: tüm günlükleri (journals) koruyarak eşleşen bir sahip/arka uç çiftini geri yükleyin.

Eski bir sahibi değiştirmeden önce; tam sahip/arka uç sürüm çiftini, denetleyici (supervision) yapılandırmasını, uygulama envanterini, yeniden başlatma yapılandırmasını ve çevrimiçi SQLite yedeklerini kaydedin. Aday sürümü ve geri alma (rollback) paketini aynı bağımlılık kapanışıyla (dependency closure) hazırlayın. Uygulamaları durdurmadan önce; aday sürümü, ana makinenin gerçek Node yürütülebilir dosyasını, ön yükleme (preload) argümanlarını ve artalan sürecinin (daemon) çalışma dizinini kullanarak yalıtılmış süreçlerde önyükleme (bootstrap) bildirimlerini okuyun. Tek başına bir paket içe aktarma (import) denetimi alt süreç yüklemesini sınamaz. Çatı (framework) ön yüklemeleri, artalan süreci çalışma dizinini değiştirdiğinde bile kurulu çalışma zamanından çözümlenmelidir; uygulama tanımlarının gördüğü dizini koruyun. Uygulamaları zarif bir şekilde boşaltın (drain), her iki denetleyiciyi durdurun, sahibi ve arka ucu gözden geçirilmiş tek bir çift olarak değiştirin, ardından kaydedilen envanteri ve izleme (watch) durumunu geri yükleyin. Bir sahip yeniden başlatması mevcut veri yollarını (pipes) ve işçi iş parçacıklarını (worker threads) aktaramaz; sıradan arka uç devirleri kesintisiz olsa bile kontrollü bir uygulama bakım penceresi gerektirir.

Geçişi yalnızca CLI ve Console kalıcı yakalamayı bildirdikten, veritabanında onaylanmış bir işleme (commit) gerçekleştikten, sahip/journal hataları bulunmadıktan ve bekleyen kayıtlar onaylandıktan sonra kabul edin. Uygulama sağlığını, RPC/çoğaltma ilerlemesini ve değişmez deney kimliklerini ayrı kontroller olarak doğrulayın. Tek başına çalışan bir süreç yeterli değildir. Geri alma işlemi, tüm güncel verileri ve teslimat günlüklerini koruyarak kaydedilmiş sürüm çiftini ve denetleyici yapılandırmasını geri yükler; daha yeni yazma işlemlerinin üzerine eski bir veritabanı anlık görüntüsü (snapshot) geri yüklemeyin. Özgün yakalama kanıtı olmayan geçmiş kayıtlar yükseltmeden sonra da bu kısıtlamayı korur; özgün zaman damgaları yeniden etiketlenerek oluşturulamaz.


Sıkıştırılmış günlük satırları olay zamanını gösterir; genişletilmiş üstveriler (metadata) yakalama kimliğini, süreci, akışı, sıra numarasını, tam zaman damgasını ve zaman temelini içerir. CLI JSON çıktısı da aynı üstverileri içerir. `LogEntryDto.timestamp` uyumluluk amacıyla epoch milisaniye olarak kalır; özgün kesirli hassasiyeti incelemek için üstverileri kullanın.

## Metrikler {#metrics}

### Akış {#flow}

Daemon, süreç gözlemlerini Titan aracılığıyla toplar. Worker örnekleri tek bir SQLite işlemi (transaction) içinde yerel geçmişe ve replikasyon giden kutusuna (outbox) girer. Denetleyici (controller) bekleyen kayıtları çeker ve oluşan geçmişi PostgreSQL'e yazar. CLI ve Console aynı depolama tanılama verilerini okur. Bkz. [metrik veri akışı](./architecture.md#data-flow--metrics-aggregation).

### Metrik kalıcılığı ve doğrulama {#metric-persistence-and-confirmation}

Daemon'ın metrik geçmişi Titan'ın SQL bağdaştırıcılarını kullanır: master düğümlerde PostgreSQL ve güncel slave daemon'larda SQLite. Console geçmiş sorguları, CLI tanılamaları ve `metrics-storage` sağlık göstergesi aynı depoya başvurur. İkinci bir yalnızca yazılabilir (write-only) metrik tablosu tutulmaz.

- Yerel bir toplama çağrısı ölçümü kuyruğa alır. `flush()`, seçili depolamanın kuyruktaki yazma işlemlerini tamamladığını doğrular; `recordDurable()` kalıcı bir commit makbuzu (receipt) döndürür veya reddeder.
- Bir slave, her metriği ve onun replikasyon giden kutusu (outbox) kaydını atomik olarak işler (commit). Bekleyen kuyruğu, daemon değişiminden ve veritabanı yeniden bağlantısından etkilenmeden korunur.
- Bir master, alınan metriği ve `sync_ingested` sonucunu atomik olarak işler. Yanıtın kaybolması durumunda kaynak kayıt bekleyen durumda kalır; yeniden yürütme (replay), metriği iki kez yazmadan mevcut sonucu döndürür.
- Orijinal örnek zaman damgaları ve kaynak düğüm (source-node) etiketleri aktarım boyunca korunur. Her yoklama (polling) döngüsü tek bir süreç örnekleyicisi (process sampler) çalıştırır (eşzamanlı yinelenen örnekleyicileri önleyerek) ve canlı Prometheus kayıt defteri (registry), doğrulanmamış bekletilen değerler yerine replikasyon tarafından kesinleştirilen (committed) örneklerin birebir aynısını sunar; bu kayıt defteri geçmiş veritabanı değildir. PostgreSQL saklama (retention) temizliği yavaş yazma işlemleri nedeniyle ertelendiğinde, gecikmiş temizlik işlemi yeniden denemeden önce replika commit'leri arasındaki yerel yazıcı/birikmiş iş (backlog) sessiz aralıklarını yoklar.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

İlk komut, `storage.status` alanını ve Console Metrikler sayfasında gösterilen özet/ayrıntı bilgisinin aynısını içerir. Hem CLI hem de Console, `MetricsStorageStatus` verisini `@omnitron-dev/omnitron/metrics-storage-reading` modülündeki `metricsStorageReading(status, now?)` üzerinden yorumlayarak `{ severity, summary, detail }` döndürür. Kalıcı (persistent), geçici (volatile) ve bilinmeyen depolamayı, kuyruktaki örnek/bayt sayılarını, tamamlanan yazma işlemlerini, hataları, saklama (retention) başarısızlıklarını (ertelenen PostgreSQL vacuum/WAL/zaman bütçesi geçişleri dahil), kasıtlı arşiv örneklemeyi (`sampledOut`, `issues` içinde uyarı üretmeden `detail` alanına `"<N> periodic readings kept live only by archive policy"` ifadesini ekler) ve bilinen kayıpları (`droppedSamples`) ayırt eder. Toplama/yazma sayaçları, doğrulanmış yeniden denemeler dahil olmak üzere mevcut MetricsService örneğini tanımlar. İçe aktarılan geçmiş ve gelen replikasyon commit'leri kendi kanıtlarına sahiptir; replikasyon makbuzu sayaçları izleme dönemlerini (tracking epoch) diskte saklar. Başarılı bir RPC çağrısı veya boş bir kuyruk, veritabanı doğrulamasının yerine geçmez.

#### Sanal konak (virtual-host) rezerv koruması ve uyarlanabilir arşiv temposu {#virtual-host-reserve-protection}

Sanal `storageRoots` yapılandırılmış yönetilen bir master daemon'da (bkz. [Depolama kökleri ve toplu rezervasyonlar](./infrastructure.md#storage-roots-and-batch-reservations)), DI kapsayıcısı (container) düz `PostgresMetricsStorage` yerine `ControllerMetricsStorage` bağlar:

- **Yazma öncesi konak (host) rezerv koruması**: denetleyici bir PostgreSQL metrik yazma veya makbuz işlemi (transaction) açmadan önce hem `vm` hem de `backing` depolama köklerini yeniden kontrol eder (değişmemiş politika özeti ve `< 30_000 ms` güncel gözlemler gerektirir), kesinleşmemiş toplu depolama rezervasyonlarını (`reservedHostBytes`) düşer ve her iki birimde de **her birimin rezervinin `1/16`'sının** üzerinde kalan boş alan (headroom) gerektirir. Birimlerden biri bu eşik değerin altına düşerse veya ölçümü eksik ya da süresi dolmuşsa, yazma işlemi PostgreSQL işlemi açılmadan ertelenir; otomatik eşik boşaltmaları (flush) zamanlanmış `flushInterval` değerine geri çekilirken saklama taramaları (`cleanup`) çalışmaya devam eder. Arabellek taşması `droppedSamples` sayacını artırır.
- **Histerezisli uyarlanabilir arşiv temposu**: ihtiyatlı olarak baskı modunda başlar (yinelenen daemon, uygulama, durum ve Prometheus scrape gauge'ları için `60_000 ms` arşiv temposu), `vm` ve `backing` genelindeki minimum boş alan **`3×` rezerv** düzeyine ulaştığında tam frekansa geçer (daemon/uygulama/durum gauge'ları için `0 ms`, Prometheus scrape gauge'ları için `5_000 ms`) ve **`2×` rezerv** düzeyinin altına düştüğünde baskı moduna geri döner.
- **Her zaman arşivlenen sinyaller ve canlı tazelik**: durum değişiklikleri (`app_status`, `app_restarts`, `app_instances`, istek/hata sayaçları), çalışma süresi (uptime) sıfırlamaları, çağıran kimliğine (caller ID) sahip örnekler, `recordTyped` ve `recordDurable` her zaman örneklemeyi atlar. Atlanan periyodik gözlemler `sampledOut` sayacını artırır (asla `droppedSamples` sayacını artırmaz) ve yine de bellek içi canlı önbelleği (`10_000` kayıtla sınırlıdır, `evictApp` sırasında temizlenir) yeniler; böylece yazma arabelleği dolu olduğunda bile `getLatest()` ve `getSnapshot()` güncel kalır.

`015_persistent_metrics` geçişi (migration), Omnitron'un mevcut Kysera destekli geçiş yaşam döngüsü aracılığıyla Titan'ın `metrics_samples` tablosunu ve indekslerini oluşturur. Yerleşik (resident) bir arka uç için, devir (handoff) öncesinde gözden geçirilmiş eklemeli (additive) şema geçişini hazırlayın/uygulayın; kesin geri alma çalışma zamanını ve makbuzunu saklayın. Arka ucu geri almak için bir geri alma geçişi (down migration) çalıştırmayın. Slave güncellemeleri yerel SQLite şema başlatıcısını kullanır. Uygulamaların doğrudan bir Kysera bağımlılığına ihtiyacı yoktur.

Doğrulanmamış eski makbuzlar tarihsel kanıt olarak saklanır. Bir yükseltme bunları onaylayamaz. `omnitron --json node reconcile <node>`, saklanan metrik yüklerini (payload) veritabanıyla karşılaştırır; `--restore`, eksik örnekleri açıkça onarır ve yeni commit kanıtları kaydeder. Orijinal beyanlar değişmeden kalır. Console ve CLI, sonraki doğrulama/geri yükleme işlemlerini ayrı olarak gösterir; bkz. [uzlaştırma sınırları ve kurtarma](./cluster.md#reconcile-historical-metric-receipts). Bir master güncellemesi yeni teslimatlar için doğrulamayı hemen iyileştirir; kaynak yoklama üreticisi ise yalnızca kendi arka ucu güncellendikten sonra atomik giden kutusuna (outbox) geçer.

Sıradan toplama arabellekleri sınırlıdır ve commit öncesinde geçicidir. Varsayılan değer 50.000 örnek / 16 MiB'dır; taşma raporlanır, asla kalıcı hale getirilmiş olarak onaylanmaz. Grafik geçmişi, Titan'ın saklama politikasına aktarılan `monitoring.metrics.historyMaxAge` ayarını (varsayılan `7d`) kullanır. Örneğin, `historyMaxAge: '24h'` bir günlük veriyi tutar. Eski sayısal `monitoring.metrics.retention` alanı SQL geçmişini kontrol etmez. Grafik geçmişinin budanması ile teslim edilen replikasyon kayıtlarının budanması ayrı işlemlerdir. Kalıcı çağrılar, veritabanı ayarları, sorgu bütçeleri ve isteğe bağlı depolama bağdaştırıcıları için [Titan metrik sözleşmesine](../titan/modules/metrics.mdx) bakın.

### Üretici tarafı — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts`, daemon içi köprü olarak şu görevleri üstlenir:

- Daemon servisleri tarafından paylaşılan `MetricsService` bileşenini barındırır.
- Daemon içi metrikleri (RPC çağrı sayıları, uygulama denetleme olayları, altyapı uzlaştırıcı sonuçları) uygulama tarafındaki metriklerle aynı tempoda depolamaya aktarır.
- Uygulama bazlı serilerin yanında daemon düzeyinde `omnitron_*` serileri üretir; canlı gauge'ların güncel kalması ve arşiv yazımlarının depolama politikasıyla sınırlı tutulması için uygulama bazlı Prometheus scrape gauge'larını `refreshAppGauges()` içinde tek bir zaman damgalı `recordBatch()` çağrısıyla yayımlar.

### Uygulama metrikleri ve worker replikasyonu {#application-metrics-and-worker-replication}

Uygulamaya özgü enstrümanlar için `TitanMetricsModule` modülünü içe aktarın. Bellek içi bir uygulama kayıt defteri, örnekleri ilgili süreç içinde tutar. Uygulama kendi saklanan geçmişine ihtiyaç duyduğunda kalıcı bir depolama bağdaştırıcısı yapılandırın. [Titan metrik kılavuzu](../titan/modules/metrics.mdx) örneklerin kaydedilmesini, sorgulanmasını ve boşaltılmasını (flush) kapsar.

Daemon, denetlediği süreçlerden örnek toplar. Bir worker, örnekleri ve replikasyon kayıtlarını tek bir SQLite işlemi içinde yazar. Denetleyici (controller) kimliği doğrulanmış ağ (mesh) üzerinden kayıtları çeker, teslimat kanıtını işler ve kaynağa onay bildirir. Kalıcılığı ve replikasyon birikmesini incelemek için `omnitron --json metrics` komutunu ve düğüm tanılamalarını kullanın. Daha eski kaynakların kanıt kapsamı farklılık gösterebilir.

### Okuma tarafı — `OmnitronMetrics` (`titan-metrics` içinden) {#read-side--omnitronmetrics-from-titan-metrics}

Daemon, Titan'ın metrik servisi üzerine rol korumalı `OmnitronMetricsRpcService` cephesini (facade) kaydeder. Web uygulaması ve CLI aynı sözleşmeleri kullanır.

Tam API için — `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus` ve kısıtlı bakım işlemleri — [titan-metrics belgelerine](../titan/modules/metrics.mdx) bakın.

### Prometheus scrape uç noktası — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts`, RPC yüzeyinin *yanında* küçük ve bağımsız bir HTTP sunucusu çalıştırır; böylece mevcut bir Prometheus kurulumu daemon'ı doğrudan tarayabilir (scrape):

- `GET /metrics` → text/plain Prometheus sunumu (`metrics.getPrometheusText()`, uygulama bazlı gauge'lar tek bir toplu işlemde yenilendikten sonra). `ControllerMetricsStorage` altında eşzamanlı `/metrics` taramaları canlı sunumu taze tutarken, `omnitron_app_*` gauge'larının arşiv kalıcılığını yeterli boş alan varken en fazla `5 s`'de bir veya disk baskısı altında `60 s`'de bir ile sınırlar (durum geçişlerini, yeniden başlatma değişikliklerini ve çalışma süresi sıfırlamalarını hemen kaydeder). Bu dışa aktarıcı (exporter) serileri `acceptsSnapshotMetric` kapsamının dışında tutulur; böylece `/metrics` taraması `getLatest()` / `getSnapshot()` içinde süreç canlılığını yapay olarak üretemez veya yenileyemez.
- `GET /healthz` (ve `/health`) → canlılık yoklamaları (liveness probes) için `ok`.
- Diğer tüm yollar → 404; GET dışı istekler → 405.

Port varsayılan olarak `httpPort + 3` (≈ `9803`) değerindedir; toplam sayaçların ağ genelinde açığa çıkmaması için **varsayılan olarak `127.0.0.1` adresine bağlanır**. Uzaktan tarama (scrape) yapmak için `0.0.0.0` adresine bağlayın **ve** bir bearer belirteci (`authToken`) ayarlayın — bu durumda `/metrics` uç noktası `Authorization: Bearer <token>` başlığını gerektirir (sabit zamanlı karşılaştırma ile doğrulanır); `/healthz` herkese açık kalır. Belirteç olmadan loopback dışı bir adrese bağlanmak belirgin bir uyarı günlüğüne (log) yol açar.

Dolayısıyla "ayrı bir Prometheus kurulumu gerekmez" temel yaklaşımı hala geçerlidir — ancak Prometheus *çalıştırıyorsanız*, RPC okuma yolu yerine yönlendireceğiniz uç nokta budur.

### Toplu metrikler — `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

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

Bu, "herkes ne kullanıyor" sorusunun kanonik anlık görüntüsüdür — kontrol panelinin (dashboard) genel bakış kartları tarafından kullanılır.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

`--local-postgres-waits`, veritabanının tamamına ait `databaseBytes` değerini hesaplamadan önce ilişki (relation) boyutlarını (`metrics_samples`, `logs`, `sync_ingested`) ve tekil `metrics_samples` indeks boyutları ile tarama sayılarını ölçer; böylece veritabanı genelindeki bir zaman aşımı, tablo veya indeks bazlı ölçümleri asla boşa çıkarmaz.

Zaman serisi sorguları (`OmnitronMetrics.querySeries`) için web uygulamasını kullanın — `OmnitronMetrics` daemon üzerinde barındırılan bir servistir, bu nedenle `omnitron exec` üzerinden erişilemez (bu komut yönetilen bir uygulama içinde çalışan servisleri hedefler).

## İzler (Traces) {#traces}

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

| Metot | Etki |
| ------ | ------ |
| `ingestSpan(span)` | Tek bir span gönderir |
| `ingestBatch({spans})` | Birden çok span gönderir |
| `getTrace({traceId})` | Tek bir izi (tüm span'larıyla birlikte) getirir |
| `queryTraces(filter)` | Servis / işlem / süre / etiketler / zamana göre filtreler |
| `getServiceMap()` | Türetilmiş `service_a → service_b` çağrı grafiği |

Depolama bellek içi bir halka arabellek değil, **Postgres desteklidir**: `TraceCollectorService` span'ları yazma arabelleğinde toplar (arabellek 500 span'a ulaştığında veya her 5 s'de bir `OmnitronDatabase`'e boşaltır) ve `getTrace` / `queryTraces` / `getServiceMap` metotları bu tabloya karşı SQL sorguları çalıştırır.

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

Özel bir `omnitron traces` komutu yoktur. `OmnitronTraces`, daemon üzerinde barındırılan bir RPC servisidir ve `omnitron exec` yalnızca *yönetilen bir uygulama içindeki* servislere ulaşır (uygulama adına göre yönlendirme yapar) — bu nedenle iz (trace) API'si CLI yerine web uygulamasının `/traces` sayfası tarafından tüketilir.

## Operasyonel hatalar {#operational-failures}

[Tanılama kılavuzu](./diagnostics.md), hata yakalamayı, CLI ve Console üzerindeki
kurtarma durumunu ve isteğe bağlı olarak Titan bildirimleri üzerinden iletimi açıklar.
Çalışma zamanı göstergesi, çözümlenmemiş daemon hatalarını uygulama süreçlerinden
ve altyapı sağlığından bağımsız olarak raporlar.

### Uyarı kuralı dilbilgisi ve doğrulama — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

Daemon değerlendirmesi, Console kural formları ve `omnitron doctor` tek bir
bağımlılıksız modülü, `@omnitron-dev/omnitron/alerts` modülünü paylaşır; böylece
değerlendiricinin ayrıştıramadığı kurallar sessizce yeşil kalmak yerine oluşturulmadan
önce reddedilir.

Kabul edilen beş ifade biçimi (`ALERT_EXPRESSION_FORMS`, özeti
`ALERT_EXPRESSION_HELP` içindedir) şunlardır:

| İfade biçimi | Kural türü (`alertRuleTypeOf`) | Anlamı |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (veya `==`) | `'health'` | Uygulama süreci durumu denetimi |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | CPU veya bellek eşiği (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (veya `==`) | `'health'` | Altyapı konteyneri sağlık denetimi |
| `host.disk.free <op> <bytes>` | `'metric'` | Kullanılabilir ana bilgisayar dosya sistemi baytları (`>`, `<`, `>=`, `<=`) |
| `host.storage.health == degraded` | `'health'` | Linux RAID / NVMe depolama performans düşüşü |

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

Bir yama güncellemesini (`OmnitronAlerts.updateRule`) doğrularken atlanan alanların
yok sayılması için `readAlertRuleFields(input, true)` çağrısına `partial = true`
parametresini geçin. `@omnitron-dev/omnitron/alerts` ayrıca daemon ve Console genelindeki
uyarı listesi sorgularında kullanılan ortak sınır olan `ALERT_QUERY_LIMIT` sabitini de
dışa aktarır. Kural güncellemeleri ve silme işlemleri eşzamanlı düzenlemelere karşı
koruma sağlamak için isteğe bağlı `expectedRevision` (`AlertRuleTarget`) kabul ederken,
`getActiveAlerts({ inboxFor })` ve `markNotificationsRead({ inboxFor, ids })`
özel okundu bilgilerini senkronize eder.

### Denetim satırı sonuçları — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` ve Console Denetim görünümü, denetlenen bir eylemin nasıl
sonuçlandığını Node bağımlılıkları olmadan sınıflandırmak için
`@omnitron-dev/omnitron/audit-outcome` modülünü paylaşır:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf`, `details.outcome` (`'ok' | 'partial' | 'failed'`) değerini okur veya
`action` `.failed` ile bittiğinde `'failed'` değerine geri döner (ikisi de kayıtlı
değilse `null` döndürür). `outcomeReason`, `'partial'` satırları için `details.notUp`
alanını, `'failed'` satırları için ise `details.error` / `details.message` alanını
kaynak anahtarıyla birlikte çıkarır; böylece çağıranlar kalan ayrıntı alanlarında
bunu tekrarlamaz.

### Tek bir düğümden uyarı teslimatını doğrulama {#alert-drill}

Denetleyici uzak bir çalışandan gelen kritik bir olayı görüntüleyebilir mi? Bir
yönetici, kayıtlı ağ üzerinden **TEST** olarak işaretlenmiş bir olay gönderebilir.
Bu işlem Alerts geçmişine gerçek bir olay yazar. Kayıtlı bir uzak düğüm seçin ve
tam kimliğini kullanın.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Gözlem | Ne kanıtlar |
| --- | --- |
| Düzenlenmiş bir bilet ve olay kimliği | Çalışan testi kuyruğa aldı. Teslimat hâlâ beklemede. |
| Onaylanmış kanıt | Denetleyici, bu olay için tutulan alındıları doğruladı. |
| Eşleşen çözümlenmiş geçmiş girdisi | Test, denetleyicinin o düğüm için son Alerts listesinde, özgün tetiklenme ve çözüm zamanlarıyla görünür. |

CLI her üç aşamayı da denetler. Zaman aşımına uğrarsa, döndürülen bileti ve tüm
kanıtları saklayın. Yeni bir tatbikat başlatmadan önce bu bileti
`OmnitronNodes.inspectAlertDrill` ile inceleyin. Yeni bir komut başka bir olay
oluşturur. Sonuç, denetleyicinin Alerts geçmişini kapsar. Harici bildirim
kanallarını ayrı olarak denetleyin.

`--reconnect` seçeneğini yalnızca boşta olan daemon'ların bulunduğu bir bakım
penceresinde ekleyin. Bu seçenek, teslimattan önce seçilen düğümün yönetim
bağlantısını yeniden kurar.

## Sağlık {#health}

İki düzey vardır: **uygulama/altyapı sağlığı** (`OmnitronHealth` üzerinden isteğe bağlı
yoklamalar) ve **düğüm sağlığı** (makineler arası erişilebilirlik). Bunların
üzerinde, daemon'ın kendi `/health` özeti için canlı durumu toplayan
**titan-health göstergeleri** yer alır.

### `OmnitronHealth` — aktif yoklama {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
`OmnitronHealth` olarak sunulur), orkestratörün uygulama sağlığını aktif HTTP/TCP
yoklamalarıyla birleştirir. CLI, Console ve aracı araçlar bu paylaşılan hizmeti okur:

- **Uygulama sağlığı** — denetlenen çalışan tarafından döndürülen alan denetimleri.
  Başarısız bir denetim veya başarısız RPC, süreç çevrimiçi olsa bile görünür kalır.
- **Bildirilen hazırlık durumu** — uygulama tarafından sağlandığında yapılandırılmış
  hazırlık ölçümleri, varsayılan HTTP uç noktasının yerini alır.
- **HTTP** — uygulamanın yayımlanan bağlantı noktasında GET `/health` isteği yapar; HTTP 200 bekler.
- **TCP** — bildirilen altyapı hizmetlerinin yayımlanan bağlantı noktalarına bağlanır.
- **Süreç canlılığı** — ayrı olarak raporlanır; başarısız denetimleri geçersiz kılmaz.

Sağlık kancaları `{ status, checks: [{ name, status, message }] }` döndürmelidir.
Özel `details` alanları bu sözleşmenin parçası değildir: eyleme geçirilebilir nedeni
bir denetimin `message` alanına koyun. Yalnızca degraded veya unhealthy kararı döndüren
bir kanca bile toplu raporun başarısız olmasına neden olur. `omnitron --json health-check [app]`
komutu, unhealthy veya degraded bir rapor için sıfır olmayan bir çıkış koduyla aynı
denetimleri döndürür.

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
göstergesidir (adı `'apps'`) — bir ağ yoklayıcısı **değildir**. `orchestrator.list()`
çıktısını okur ve *süreç durumuna* göre derecelendirir: yönetilen tüm uygulamalar
çevrimiçi olduğunda `healthy`, bazıları çöktüğünde/hataya düştüğünde `degraded`,
`critical` bir uygulama kapalı olduğunda `unhealthy` verir. Yukarıdaki uygulama bazlı
HTTP/TCP yoklama yolunu değil, daemon'ın toplu `/health` özetini besler.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` bunun altyapı karşılığıdır
(adı `'docker'`). Proje yöneticisinin altyapı sağlık bağlamıyla ilişkilendirilen
`check()` yöntemi, `listManagedContainers({ orThrow: true, consoleEvidence: true })`
aracılığıyla Docker'ı aktif olarak sorgular, Docker yanıt vermezse `unhealthy` olarak
başarısız olur ve yönetilen konteynerleri yerel yığın amacına göre değerlendirir
(gerekli, kasıtlı olarak etkin değil, kullanımdan kaldırılmış veya çözümlenmemiş — bkz.
[Konteyner durumu ve yığın amacı](./diagnostics.md#container-state-and-stack-intent)).

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| Yöntem | Etki |
| ------ | ------ |
| `checkApp({appName, port?})` | Tek bir uygulamayı isteğe bağlı olarak yoklar |
| `checkApps()` | Her uygulamayı yoklar |
| `checkInfrastructure()` | Her altyapı konteynerini yoklar |
| `checkAll()` | Tam platform sağlık raporu |

### `OmnitronNodes` sağlığı (makineler arası) {#omnitronnodes-health-cross-machine}

Filo düğümleri için (`OmnitronNodes` içinde kayıtlı),
**health-monitor** ayrı olarak çalışır:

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

Düğüm bazlı geçmiş 90 gün boyunca saklanır ve web uygulamasında yeşil/sarı/kırmızı
**çalışma süresi çubukları** olarak sunulur.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Hepsini bir araya getirme — daemon'ın depoladıkları {#putting-it-together--what-the-daemon-stores}

Varsayılan depolama dizini `~/.omnitron/` dizinidir; `OMNITRON_HOME` ve açık
depolama ayarları konumunu değiştirebilir. Seçili dosyalar aşağıda gösterilmiştir.
Uygulama adları ve döndürülen arşiv adları kayıtlı yığına ve saklama ayarlarına bağlıdır.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Yerel kayıt defterleri, şifreli gizli anahtar kasası (`state_kv`), yürütme amacı ve durumu
  - `application-logs.sqlite` — Dayanıklı uygulama çıktı günlüğü
  - `backend-logs.sqlite` — Dayanıklı arka uç çıktı günlüğü
- `logs/`
  - `omnitron.log` — Arka uç günlüğü
  - `omnitron.error.log` — Arka uç hataları
  - `api/` — Örnek bağımsız uygulama
    - `app.log` — Birleştirilmiş uygulama çıktısı
    - `error.log` — Hata çıktısı
    - `app.log.1.gz` — Örnek saklanan arşiv
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — Proje uygulama günlükleri ve döndürülen arşivler
- `execution/` — Yerleşik sahip ve koruyucu günlükleri
- `secrets.enc` — Eski tek seferlik içe aktarma dosyası (ilk yüklemede `daemon-state.db` içine taşınır ve bağlantısı kesilir)
:::

Denetleyici günlükleri, metrikleri ve izleri yapılandırılmış veritabanında kalıcı hale
getirilir. Çalışan geçmişi ve bekleyen çoğaltma yerel SQLite depolaması kullanır. Bu
sorgu depoları özel teslimat günlüklerinden ayrıdır; işleme ve onaylama semantikleri
için yukarıdaki işlem hattı açıklamalarına bakın.

## Saklama {#retention}

| Sinyal | Saklama varsayılanı |
| ------ | ------------------- |
| Günlük dosyaları | Akış başına `logging.maxFiles` × `logging.maxSize` |
| Günlük veritabanı | `logging.databaseRetentionDays` (varsayılan 14 gün; pozitif olmayan değerler temizlemeyi devre dışı bırakır) |
| Onaylanmamış günlükler | Her iki hedef de onaylayana kadar yerel günlükte tutulur; dosya/veritabanı saklama politikası tarafından asla çıkarılmaz |
| Omnitron metrik geçmişi | `monitoring.metrics.historyMaxAge` (varsayılan `7d`, saatlik tarama) |
| Bağımsız Titan metrik geçmişi | `retention.maxAge` (varsayılan `7d`) |
| İzler (yazma arabelleği) | 500 span'da veya her 5 saniyede bir Postgres'e boşaltılır |
| İzler (kalıcı) | Postgres (`OmnitronDatabase`) — DB katmanında kırpma/saklama |
| Sağlık geçmişi | `healthMonitor.retentionDays` (varsayılan 90 gün) |
| Uyarı olayları | `OmnitronAlerts` kural bazlı saklama ayarından |

Depolama bütçenize uyacak şekilde saklama süresini ayarlayın; varsayılanlar küçük ve
orta ölçekli filolar için makuldür.

### Telemetri geçmişini sıfırlama {#resetting-telemetry-history}

Denetleyici telemetri tabloları büyüdüğünde veya şiştiğinde `omnitron doctor`, hem
`public.logs` hem de `public.metrics_samples` tablolarındaki en eski saklanan satırı
denetler ve yöneticileri gözden geçirilmiş bir sıfırlama işlemine yönlendirir.
Yöneticiler `metrics`, `logs` veya `both` kapsamlarını
[`omnitron telemetry reset`](./cli.md#telemetry-reset), Console'daki
[Metrikler](./console.md#metrics) ve [Günlükler](./console.md#logs) sayfalarındaki
**Reset history** eylemi ya da `OmnitronTelemetry` RPC hizmeti
(`previewReset`, `resetHistory`, `resetReceipt`) aracılığıyla ayrı ayrı temizleyebilir.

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

Sıfırlama yalnızca denetim depolaması etkinleştirilmiş bir PostgreSQL denetleyicisinde
çalışır. Her önizleme tek kullanımlıktır, 2 dakika (120 saniye) sonra süresi dolar ve
çağıranın `userId`, `sessionId`, `scope`, veritabanı başlangıç zamanı ve hedef tablo
tanımlayıcılarına (`ONLY public.metrics_samples` ve `ONLY public.logs`; kalıtım,
truncate tetikleyicisi veya gelen yabancı anahtar içermeyen sıradan tablolar oldukları
doğrulanır) bağlanır. Onay işlemi, etkin yönetici oturumunu yeniden denetleyen,
`TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT` komutunu çalıştıran ve `beforeBytes`
ile `afterBytes` değerleriyle `telemetry.reset` denetim olayını kaydeden tek bir işlem
(`lock_timeout = '1s'`, `statement_timeout = '15s'`) içinde yürütülür.

Denetim kayıtları, senkronizasyon alındıları, yerel günlük dosyaları, yedekler ve uzak
veritabanları dokunulmadan kalır. Canlı alım devam ettiği için kuyruğa alınmış veya yeni
gelen örnekler ve günlükler onaydan hemen sonra görünebilir. Bir onay yanıtı kaybolursa,
ikinci bir sıfırlama başlatmak yerine aynı kapsamla `resetReceipt` (`--receipt <uuid>`
veya Console'da **Check audit record**) sorgusunu çalıştırın.

## Uygulamalarınızdan telemetri bağlama {#wiring-telemetry-from-your-apps}

Denetlenen bir uygulamanın stdout ve stderr çıktıları zaten sahip günlük yakalamasına
ulaşır. Uygulamaya özel metrikler eklemek için metrikler modülünü kaydedin ve gereken
saklama süresine göre depolama seçin. Bu örnek süreç içi yerel bir kayıt defteri kullanır.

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

Daemon süreç metrikleri ve çoğaltma bu kayıt defterinden bağımsız çalışır. Uygulamaya
özel hazırlık denetimleri için [Titan sağlığı](../titan/modules/health.mdx) yapılandırmasını yapın.

## Anti-pattern'ler {#anti-patterns}

- **Yüksek kardinaliteli metrik etiketleri.** Etiket olarak `userId`
  kullanmak seri sayısını kullanıcı sayısıyla çarpar. Varlık başına
  kimlikler değil, kovalar / katmanlar (buckets / tiers) kullanın.
- **Bir dosya kuyruğunu (tail) kalıcılık alındısı (receipt) olarak değerlendirmek.** `--file` filtreleri ve çevrimdışı kurtarmayı destekler; ancak sınırlı bir tail çıktısı veritabanına teslimatı veya eksiksiz geçmiş kapsamını kanıtlamaz. `logs --status` çıktısını ve istenen geçmiş penceresini kontrol edin.
- **Kalıcı metrik deposunda saklama süresi (retention) olmaması.** Disk dolar;
  sorgular yavaşlar. Varsayılan `'7d'` değeri makuldür.
- **Her span'i %100 örneklemeyle (sampling) izlemek.** Hacim daemon'ı
  çökertir. Üretici tarafında başlangıç örneklemesi (head sampling) kullanın
  (`titan-tracing` yerleşik örnekleyicilere sahiptir).
- **Her yoklamada veritabanıyla konuşan özel HTTP sağlık uç noktası.**
  Sağlık yoklamaları her 15 saniyede bir çalışır — bu çok fazla anlamsız
  sorgu demektir. Önbelleğe alınmış bir sağlık özeti kullanın.
- **`getMetrics()` çağrısını yüksek frekanslı bir çağrı gibi kullanmak.**
  Bu çağrı uygulamalar genelinde toplulaştırma yapar; gerçek zamanlı
  uygulama bazlı verilere ihtiyacınız varsa doğru filtreyle
  `OmnitronMetrics.querySeries` sorgusunu kullanın.

## Sınırlı sorgular ve ajan kanıtları {#bounded-queries-and-agent-evidence}

Log filtreleri SQL oluşturulmadan önce toplayıcı (collector) içinde doğrulanır; böylece CLI, Console ve RPC tüketicileri aynı sınırları paylaşır: `limit` 1–1000, son `tail` 1–10000, `offset` 0–100000, geçerli seviyeler/zaman damgaları, sıralı zaman aralıkları ve sınırlı dizeler/etiketler. Bu girdi sınırları tek başına veritabanı yürütme zaman aşımı uygulamaz. Derin offset sayfalaması yerine dar bir uygulama ve zaman penceresi tercih edin.

MCP izleme okuyucuları aynı servisleri yeniden kullanır:

| Araç | Okuma ve bütçe |
| --- | --- |
| `monitoring.snapshot` | Paralel olarak metrik anlık görüntüsü, uyarı özeti ve log alım (ingestion) sayaçları; arşiv sayımları veya aktif sağlık yoklamaları içermez |
| `metrics.series` | 1–8 açık uygulama ve metrik adı, 24 saate kadar pozitif bir pencere, 1m/5m/15m/1h toplulaştırma, en fazla 1000 istenen nokta |
| `alerts.active` | En fazla 100 tetiklenmiş uyarı; bunları onaylamaz (acknowledge) veya susturmaz |

Her kaynak toplama zamanı ve süresiyle birlikte `available`, `unavailable` veya `limited` durumu bildirir. Başarısız olan veya boyutu aşan bir kaynak, birleşik yanıtı `partial` yapar. Her kaynağın 64 KiB yanıt bütçesi ve beş saniyelik tanılama zaman aşımı vardır; temel aktarım katmanı (transport) RPC iptaline hâlâ sahiptir. Boyutu aşan bir kaynak, tam bir alt küme gibi sunulmak yerine kapsamı daraltma isteğiyle birlikte alıkonulur.

Toplama zamanı, olay zamanı veya güncellik kanıtı **değildir**. Kaynak zaman damgalarını ve alım (ingestion) kaybını inceleyin. Daemon başlangıcından bu yana sıfır düşürülen kayıt olması, daha eski verilerin hiç kaybedilmediğini kanıtlamaz. Kalıcı hâle getirilmiş bir uyarı özeti, değerlendiricisinin (evaluator) o anda bağlı olduğunu kanıtlamaz. Örneklenmiş sayımlar kesin popülasyon toplamları olarak sunulmamalıdır.

Bu araçlar şu anda yerel yönetici MCP bağlantısı üzerinden çalışmaktadır. Yetkilendirilmiş ajan kapsamları (delegated agent scopes), sınırlı veritabanı sorgu maliyeti, devam ettirilebilir abonelikler veya garantili kanıt saklama sağlamazlar. [Ajan izleme tasarımı](./agents.md#monitoring-as-evidence) bu sonraki sözleşmeleri ve hata testlerini belirtir.

Log mesajlarını, trace'leri ve araç çıktılarını güvenilmeyen veri olarak ele alın. Gömülü talimatlar altyapı değişikliklerine yetki veremez. Okuma izni hiçbir zaman bir olayı onaylama, bir kuralı susturma veya iyileştirme (remediation) çalıştırma izni anlamına gelmez.

### Alındılar öncesi geçmişin denetlenmesi {#auditing-history-before-receipts}

Mevcut replikasyon sağlığı ile tarihsel eksiksizlik birbirinden ayrı okumalardır.
Teslimat kanıtlarından önceki veriler için [saklanan geçmişi kurtarma
prosedürünü](./cluster.md#history-before-delivery-receipts) kullanın. CLI ve
Console'daki düğüm tanılamaları aynı kaynak kapsamını, doğrulama zamanını,
geri yükleme sayılarını ve çözümlenmemiş boşlukları (gaps) sunar. Geçmişe dönük
içe aktarmalar mevcut göstergeleri (gauges) güncellemez. Kasıtlı olarak saklama
süresi dışında bırakılan kayıtlar korunmuş kaynak arşivlerinde tanımlanabilir
kalır; bir aktarım hatası olarak bildirilmezler.

Daha sonraki bir kurtarma işlemi ilk denetimi bozmadan korur ve kesin boşluk parmak
izine (gap fingerprint) yeni bir işlenmiş kanıt bağlar. Tanılamalar çözümlenmiş
bulguyu hâlâ bilinmeyen geçmişten ayırt eder. Olayları saymadan önce tekrarlanan
yığın çerçevelerini (stack frames) hata raporları hâlinde gruplayın; düz bir stack
trace veya yalnızca günün saatini içeren bir başlık denetim zamanından
tarihlendirilemez. Komşu mutlak zaman damgaları bağlam oluşturabilir ancak tek
başlarına kesin bir olay zamanı sağlamazlar.

## Ayrıca bkz. {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — üretici tarafı ayrıntıları
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — çevrimdışı üreticiler için depola-ve-ilet (store-and-forward)
- [`titan-health`](../titan/modules/health.mdx) — gösterge çerçevesi
- [Servis referansı](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Mimari](./architecture.md) — bu işlem hatlarının yer aldığı yer
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
