---
sidebar_position: 10
id: "tr/omnitron/observability"
slug: "/tr/docs/omnitron/observability"
title: "Gözlemlenebilirlik"
description: "Logların, metriklerin, izlerin ve sağlık verilerinin Omnitron üzerinden nasıl aktığı."
locale: "tr"
canonicalId: "omnitron/observability"
canonicalSha256: "8f9a6feac3bbbfa7"
---

# Gözlemlenebilirlik {#observability}

Denetlenen uygulamalar, Titan ve Omnitron aracılığıyla log, metrik, iz (trace) ve sağlık sinyalleri üretebilir. Kullanılabilir sinyaller; uygulama modüllerine, enstrümantasyona ve yapılandırılmış depolamaya bağlıdır. Çalışan bir daemon, eksiksiz bir enstrümantasyon bulunduğu anlamına gelmez. Temel kurulum ayrı bir Prometheus, Loki veya Tempo dağıtımı gerektirmez.

Bu sayfa, bir sorun çıktığında hangi ayarı değiştirmeniz ve hangi depolama alanını incelemeniz gerektiğini bilmeniz için bu veri hatlarını uçtan uca açıklar.

`apps/omnitron/src/{observability,monitoring,services}/` diziniyle doğrulanmıştır.

## Dört veri hattı {#the-four-pipelines}

| Sinyal | Sorumlu Bileşen | Depolama | Dışa Açılım |
| ------ | --------------- | -------- | ----------- |
| **Loglar** | Titan PM yakalama + `LogManager` + `LogCollectorService` | Özel SQLite teslimat günlükleri; uygulama başına dosyalar; PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metrikler** | `MetricsBridge`, Titan depolama ve `OmnitronSync` | Denetleyicilerde PostgreSQL, çalışanlarda SQLite geçmişi ve giden kutusu (outbox) | CLI ve Console `OmnitronMetrics` üzerinden sorgular |
| **İzler (Traces)** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), yazma arabellekli | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Sağlık** | `OmnitronHealth` (uygulama/altyapı yoklamaları) + `OmnitronNodes` sağlık monitörü (filo) | state-store / düğüm geçmişinde kayan pencere | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM, bir havuz tarafından değiştirilen çalışanlar (workers) dahil olmak üzere, hazırlık (readiness) aşamasından önce çıktı yakalamayı kurar. Başlatmadan EOF'a kadar her bir veri borusunu (pipe) tek bir UTF-8 okuyucusu yönetir. Başarısız bir başlatma durumunda, çıktının depolamaya ulaşması için bir `WorkerHandle` nesnesinin var olması gerekmez. Farklı süreç örneklerinden gelen stdout ve stderr çıktıları ayrı ayrı birleştirilir. Aynı kanonik kayıt; dosyaları, veritabanını ve replikasyonu besler.

Yerel teslimat dosyaları, yapılandırılmış Omnitron depolama dizini altındaki `data/application-logs.sqlite` ve `data/backend-logs.sqlite` dosyalarıdır. Bunlar `synchronous=FULL` ve özel dosya izinleriyle SQLite WAL kullanır. Bekleyen mesajlar ve sonlandırılmış kayıtlar süreç değişimlerinde (process replacement) korunur. Onaylanmamış loglar için en eskiden başlayarak silme (oldest-first eviction) uygulanmaz. Kurtarma işlemi yalnızca PID'yi değil, yazıcının ana makine önyükleme (host boot) ve süreç başlangıç kimliğini de denetler. Tamamlanmamış kayıtları periyodik olarak yeniden gözden geçirir; böylece devir işleminden sonra çöken önceki bir arka uç, bu kayıtları bir sonraki yeniden başlatmaya kadar sahipsiz bırakmaz. Orijinal yazıcının yaşam döngüsü doğrulanamazsa, söz konusu baytlar açık bir tanılama kaydıyla beklemede kalır; bir yazıcı bunları hâlâ birleştiriyor olabileceğinden sonlandırılmazlar. macOS üzerinde tüm süreç okuyucuları, önyükleme oturumu UUID'sini ve açıkça UTC olarak yakalanmış bir doğum zaman damgasını kullanır. Eski zaman damgaları saat dilimi bilgisini korumuyordu: değişmiş bir gösterim veya karma bir legacy/UTC kimliği, yazıcının sonlandığını kanıtlamaz. Doğal süreç ölümü veya ana makine önyüklemesinde doğrulanmış bir değişiklik gözlemlenene kadar tamamlanmamış baytlar beklemede kalır. Yakalama mekanizması günlüğüne yazamazsa veri borusu (pipe) duraklatılır ve aynı çerçeve (frame) yeniden denenir. Depolama alanının kullanılabilirliğini izleyin: geri basınç (backpressure), dolu bir veri borusuna yazmaya devam eden bir uygulamayı eninde sonunda bloke edebilir.

Bir veritabanı yanıtı yalnızca kapsayan işlem (transaction) commit edildikten sonra onaylanır. PostgreSQL onayı için `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` ayarları ve günlüklenen bir `logs` tablosu gerekir. Kalıcı SQLite için `FULL`/`EXTRA` ile WAL veya `EXTRA` ile disk geri alma günlüğü (rollback journal) gerekir. Bir ikincil düğümün (slave) yerel satırları ile replikasyon giden kutusu (outbox) tek bir işlemi paylaşır. Yeniden denemeler orijinal kimlikleri (ID) korur; mevcut bir kimlik altındaki çakışan içerikler korunur ve raporlanır, asla üzerine yazılmaz.

Veritabanı ve giden kutusu hataları, boş mesajlı bir `AggregateError` içindeki altta yatan bağlantı hataları dahil olmak üzere Titan'ın sınırlandırılmış tanılama biçimlendiricisini kullanır. Yaygın kimlik bilgisi biçimleri sansürlenir. Başarısız bir onay mevcut boşaltma (drain) işlemini reddeder ve aynı kayıtları daha sonraki bir yeniden deneme için saklar; sahip onayı (owner acknowledgment) veya kapatma sırasında hemen döngüye girmez. CLI alım (ingestion) durumu ve Console aynı veriyi okur; alım, yerel günlük ve sahip günlüğü hatalarını ayrı ayrı gösterir. Eski bir arka uç tarafından bildirilen boş bir hata da yine bir hata olarak kabul edilir ve ayrıntılarının kullanılamadığına dair açık bir bildirim içerir.

Dosya projeksiyonunun (file projection) kendi onay mekanizması vardır. Ekleme işleminden önce günlük, dosya kimliğini ve orijinal ofseti kaydeder. Bir çökmenin ardından, eşleşen tam baytlar bir kez kabul edilir; kanıtlanmış bir kısmi ekleme ise o ofsetten yeniden oynatılır. İlgisiz veya değiştirilmiş baytlar bir tanılama kaydına yol açar ve dokunulmadan bırakılır. Döndürme (rotation) ve sıkıştırma işlemleri eklemelerle sıralı (serialized) olarak yürütülür. Dosya saklama politikası, `maxSize`/`maxFiles` ayarlarına göre onaylanmış geçmiş arşivleri silebilir; ancak bekleyen teslimat kayıtlarını silmez.

### Zaman ve çok satırlı mesajlar {#time-and-multiline-messages}

- Yapılandırılmış (structured) bir mesaj kendisine sağlanan zaman damgasını korur. PostgreSQL mikrosaniyeleri saklar; orijinal zaman damgası yakalama üst verilerinde (metadata) de korunur. Sıralama işlemi asla yapay kesirli saniyeler üretmez. Yakalama sırası ve kararlı kimlikler, olay zamanından ayrıdır.
- Yapılandırılmamış mesajlar, üst sürecin veri borusundan (pipe) ilk okuma zamanını taşır. Bu yakalama zamanıdır; alt sürecin metni ne zaman ürettiğinin kanıtı değildir. Kayıt detayı zamanın `reported`, `captured`, `inferred` veya eski `observed` türünden hangisi olduğunu belirtir.
- JSON satırları açık sınırlar tanımlar. Girintili devam satırları ve bitişik yapılandırılmamış stderr çıktıları, bir sonraki yapılandırılmış sınıra veya 100 ms boşta kalma süresine kadar süreç/akış başına birleştirilir. Rastgele düz metin çıktılarının evrensel bir mesaj sınırı protokolü yoktur; kesin uygulama tanımlı sınırlar için satır sonu ile ayrılmış yapılandırılmış JSON kullanın.
- Bekleyen çok satırlı bir kayıt, kabul edilmiş sayılmadan önce günlüğe yazılır. Kesintiye uğrayan bir sahip (owner), bu baytları kurtarılabilir durumda bırakır. 256 KiB üzerindeki fiziksel satırlar bağlantılı parçalar (linked fragments) kullanır; aşırı büyük çok satırlı kayıtlar bir devam referansı tutar. Parça sınırları açık üst verilerdir, atılan metinler değildir.
- Yalnızca günün saatini içeren okunaklı başlıklar (pretty headers) bir tarih çıkarımı gerektirir. Tarihsiz geçmiş çıktılar belirsiz kalır; bu uygulama eski dosyalar için geriye dönük olarak zaman damgası üretmez.

### Dosyalar ve başlangıç hataları {#files-and-startup-failures}

Bağımsız uygulamalar `logs/{app}/app.log` dosyasına; proje uygulamaları ise `projects/{project}/{stack}/logs/{app}/app.log` dosyasına yazar. Error ve fatal kayıtları ayrıca `error.log` dosyasına da gider. JSON dosyaları `_omnitron` yakalama üst verilerini içerir. Daemon `logs/omnitron.log` dosyasına yazar. Varsayılan değerler `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true` olarak kalır; uygulama bazlı geçersiz kılmalar için `observability.logging` kullanılır.

Yerel giriş korumaları (native entry guards), Titan kullanılabilir olmadan önceki içe aktarmaları ve başlatma işlemlerini kapsar. UTC zamanı, kimlik, bileşen ve yığın izi (stack) içeren tek bir yapılandırılmış hatayı senkron olarak stderr'e raporlar ve `$OMNITRON_HOME/data/startup-failures` altında özel bir kaynak dosya saklarlar. Bir sonraki çalışan arka uç, bu dosyaları atomik bir içe aktarma kontrol noktasıyla (import checkpoint) kalıcı günlüğü üzerinden içe aktarır. Tekrarlanan başlatmalar satırı çoğaltmaz. Bu kaynak dosyaları kanıt olarak saklayın; bir depolama arızası hâlâ stderr'i kullanılabilir son hedef olarak bırakabilir.

Bellek içi kuyruk (in-memory tail), sınırlandırılmış bir kolaylık görünümüdür. Veritabanı geçmişi, kalıcı bekleyen teslimat ve döndürülmüş (rotated) dosyalar farklı saklama sürelerine ve kullanılabilirliğe sahiptir; dolu bir canlı pencere, başka kayıt bulunmadığının kanıtı değildir.

`LogManager.dispose()` sırasındaki dosya projeksiyonu, `LogManagerConfig.shutdownProjectionTimeoutMs` üzerinden yapılandırılabilen varsayılan beş saniyelik bir süre bütçesine sahiptir. İşlenmekte olan bir kayıt günlük kapanmadan önce tamamlanır; süre bütçesi dolduğunda bir sonraki kayıt ertelenir. Bu mekanizma, takılı kalmış bir işletim sistemi G/Ç çağrısını değil, birikmiş işlerin (backlog) boşaltılmasını sınırlandırır. Ertelenen kayıtlar ve ekleme niyetleri (append intents) SQLite içinde kalır ve bir sonraki başlatmanın ardından aynı kimlikler ve ofsetlerle yeniden oynatılır. Eşzamanlı kapatma (disposal) çağrıları aynı tamamlanmayı bekler. Bu durum, büyük bir türetilmiş dosya birikiminin sahip kapatma onayını (shutdown receipt) süresiz olarak tutmasını engeller; yazılmamış kayıtları atmaz veya onaylamaz. Kapatma dışındaki açık bir `flush()` çağrısı ise dosya projeksiyonunu beklemeye devam eder.

### Sahip ve denetleyici günlükleri {#owner-and-supervisor-journals}

Yerleşik yürütme sahibi, arka uç değiştirildiğinde bile worker havuzlarının sahipliğini elinde tutar. Yapılandırılmış stdout çıktısı; worker değiştirme nedenlerini (`max_lifetime`, `request_count`, `memory_limit`, `memory_warning`) ve süreç çıkışlarını içerir. Yalnızca stderr'ı tutmak, JSON günlükçüsü tarafından üretilen hatalar dahil olmak üzere bu olayların kaybedilmesine yol açar.

Oluşturulan launchd işleri hem stdout hem de stderr çıktısını korur. Yerleşik modda sahip `$OMNITRON_HOME/execution/owner-service.log` dosyasına, arka uç koruyucusu ise `$OMNITRON_HOME/execution/supervisor.log` dosyasına yazar (geçersiz kılındığında yapılandırılan yürütme dizini altına yazılır). Programatik birim oluşturma işlemi ayrı bir `stdoutLog` ayarlayabilir; aksi durumda her iki akış da `stderrLog` dosyasını paylaşır. Yoksayılan, göreli ve kontrol karakteri içeren yollar reddedilir. Oluşturulan systemd birimleri her iki akışı da açıkça günlüğe (journal) yönlendirir:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Bu yerel denetleyici günlükleri, uygulama günlük arşivinden ve onun saklama ilkesinden ayrıdır. Bunlar için konak günlük saklama ilkesi veya dosya döndürme uygulayın. Kurulu bir birimi düzenlemek, çalışmakta olan bir sürecin dosya tanımlayıcılarını yeniden bağlamaz. Eski ve yeni tanımları gözden geçirin, özgün çalışma zamanı ve özel yapılandırmayı koruyun ve kontrollü bir sahip yeniden başlatması planlayın; bu işlem sahibin uygulamalarını yeniden başlatır. Yalnızca arka ucu kapsayan bir devir işlemi, sahip günlüklemesini değiştirmez. Daha eski bir birim tarafından halihazırda atılmış kayıtlar yeniden oluşturulamaz.

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| Yöntem | Etki |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Kayıtları filtreler ve döndürür (not: tam metin filtresi `grep` değil `search`'tür; sayfalama için `limit`/`offset` kullanılır) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Son `tail` kaydını (varsayılan 100) kronolojik sırayla döndürür — gerçeğe yakın zamanlı izleme için yoklama yapın |
| `getLogStats()` | Kesin depolanan sayılar ve arşiv aralığı; yoklama tabanlı bir sağlık denetimi değil, analitik bir sorgudur |
| `getIngestionStats()` | Yakalama yeteneği, bekleyen kalıcı kayıtlar/baytlar, sahip hataları, son onaylanmış DB işlemesi (commit) ve son yazma hatası; yoklaması düşük maliyetlidir |

`streamLogs`, bir itme (push) aboneliğinden ziyade yoklama dostu bir "son kayıtlar" çağrısıdır. `since` kendi zaman damgası sınırını da içerir; satır kimliğine göre tekilleştirme yapın. Yanıt `tail` ile sınırlıdır; bu nedenle eksiksiz geçmiş zaman aralıklarını veya canlı kuyruktan daha büyük ani yoğunlukları incelemek için `queryLogs` kullanın.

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

### Tanılamaları yorumlama {#interpreting-diagnostics}

Console **Logs** ve `omnitron logs --status`, `OmnitronLogs.getIngestionStats()` üzerindeki aynı okumayı kullanır. Yerel başlatma stdout/stderr dosyaları da `OmnitronLogs.readLocalLaunchLogs(...)` üzerinden okunabilir. Durum bilgisi bağlı olan arka ucu tanımlar; günlük tablosunda uzak bir düğüm seçmek yerel bir alım sayacını uzak düğüme ait kanıta dönüştürmez. Uzak teslimat yolu için düğüm çoğaltma tanılamalarını inceleyin.

`lastCommitAt`, en yeni olay zaman damgası değil, başarılı bir veritabanı işlemesidir (commit). `journal.pending` teslim edilmeyi bekleyen kayıtları içerir ve `journal.assembling` hala birleştirilmekte olan iletileri tanımlar. `ownerPending`, gözlemlenen sahip birikimidir. `lastError`, `ownerError` ve günlük hataları başarısızlığı açıklar; erişilemeyen veya daha eski bir arka uçtaki sıfır değeri hiçbir zaman kanıt yerine konmaz. Sayaçlar bu toplayıcının yaşam süresini tanımlar; geçmiş verilerin hiçbir zaman kaybolmadığının kanıtı değildir.

`capture: legacy-owner`, çalışmakta olan sahibin kalıcı protokolden yoksun olduğu anlamına gelir. Yalnızca arka ucu kapsayan bir güncelleme eski kırpma davranışını, geçici olay birikimini veya eksik kanal (pipe) zaman damgalarını onaramaz. Sahibi güncellemek onaylı bir uygulama yeniden başlatması gerektirir. Sessiz bir geri alma olarak yeni bir sahiple eski bir arka ucu birlikte kullanmayın: tüm günlükleri koruyarak eşleşen bir sahip/arka uç çiftini geri yükleyin.

Eski bir sahibi değiştirmeden önce tam sahip/arka uç sürüm çiftini, denetim yapılandırmasını, uygulama envanterini, yeniden başlatma yapılandırmasını ve çevrimiçi SQLite yedeklerini kaydedin. Adayı ve geri alma paketini aynı bağımlılık kapanımıyla (dependency closure) hazırlayın. Uygulamaları durdurmadan önce, adayı, konağın gerçek Node yürütülebilir dosyasını, ön yükleme (preload) argümanlarını ve arka plan servisinin (daemon) çalışma dizinini kullanarak yalıtılmış süreçlerde önyükleme bildirimlerini okuyun. Tek başına bir paket içe aktarma denetimi alt süreç yüklemesini sınamaz. Arka plan servisi çalışma dizinini değiştirdiğinde bile framework ön yüklemeleri kurulu çalışma zamanından çözümlenmelidir; uygulama tanımlarının gördüğü dizini koruyun.
Uygulamaları zarifçe boşaltın, her iki denetleyiciyi de durdurun, sahibi ve arka ucu gözden geçirilmiş tek bir çift olarak değiştirin ve ardından kaydedilmiş envanter ile izleme durumunu geri yükleyin. Bir sahip yeniden başlatması mevcut kanalları (pipes) ve worker iş parçacıklarını aktaramaz; sıradan arka uç devirleri kesintisiz olsa bile kontrollü bir uygulama bakım penceresi gerektirir.

Geçişi yalnızca CLI ve Console kalıcı yakalamayı bildirdikten, veritabanında onaylanmış bir işleme (commit) bulunduktan, sahip/günlük hataları olmadıktan ve bekleyen kayıtlar onaylandıktan sonra kabul edin. Uygulama sağlığını, RPC/çoğaltma ilerlemesini ve değişmez deney kimliklerini ayrı denetimler olarak doğrulayın. Tek başına çalışan bir süreç yeterli değildir. Geri alma işlemi, tüm güncel verileri ve teslimat günlüklerini koruyarak kaydedilmiş sürüm çiftini ve denetim yapılandırmasını geri yükler; daha yeni yazma işlemlerinin üzerine eski bir veritabanı anlık görüntüsünü geri yüklemeyin. Özgün yakalama kanıtı olmayan geçmiş kayıtlar yükseltmeden sonra da bu kısıtlamayı korur; özgün zaman damgaları yeniden etiketlenerek oluşturulamaz.

Kompakt günlük satırları olay zamanını gösterir; genişletilmiş üst veriler ise yakalama kimliğini, süreci, akışı, sırayı, tam zaman damgasını ve zaman temelini içerir. CLI JSON çıktısı da aynı üst verileri içerir. `LogEntryDto.timestamp` uyumluluk için epoch milisaniyesi olarak kalır; özgün kesirli duyarlılığı incelemek için üst verileri kullanın.

## Metrikler {#metrics}

### Akış {#flow}

Daemon, süreç gözlemlerini Titan aracılığıyla toplar. Worker örnekleri tek bir SQLite işlemi (transaction) içinde yerel geçmişe ve replikasyon giden kutusuna (outbox) girer. Denetleyici (controller) bekleyen girdileri çeker ve ortaya çıkan geçmişi PostgreSQL'e yazar. CLI ve Console aynı depolama tanılamalarını okur. Bkz. [metrik veri akışı](./architecture.md#data-flow--metrics-aggregation).

### Metrik kalıcılığı ve doğrulama {#metric-persistence-and-confirmation}

Daemon'ın metrik geçmişi Titan'ın SQL bağdaştırıcılarını kullanır: master düğümlerde PostgreSQL ve güncel slave daemon'larda SQLite. Console geçmiş sorguları, CLI tanılamaları ve `metrics-storage` sağlık göstergesi aynı depoya işaret eder. İkinci bir salt-yazılır (write-only) metrik tablosu tutulmaz.

- Yerel bir toplama çağrısı ölçümü kuyruğa alır. `flush()`, seçili depolamanın kuyruktaki yazma işlemlerini tamamladığını doğrular; `recordDurable()` kalıcı bir commit makbuzu döndürür veya reddeder.
- Bir slave, her metriği ve ilgili replikasyon giden kutusu (outbox) girdisini atomik olarak işler (commit). Bekleyen kuyruğu, daemon değişiminden ve veritabanına yeniden bağlanmadan etkilenmeden korunur.
- Bir master, alınan metriği ve `sync_ingested` sonucunu atomik olarak işler (commit). Eksik bir yanıt aynı kaynak girdisini beklemede bırakır; yeniden oynatma (replay) metriği iki kez yazmadan mevcut sonucu döndürür.
- Orijinal örnek zaman damgaları ve kaynak düğüm etiketleri aktarım sırasında korunur. Canlı Prometheus kayıt defteri commit sonrasında güncellenir ve geçmiş veritabanı değildir.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

İlk komut `storage.status` alanını ve Console'daki Metrics sayfasında gösterilen aynı özet/detayı içerir. Hem CLI hem de Console, `MetricsStorageStatus` değerini `@omnitron-dev/omnitron/metrics-storage-reading` içindeki `metricsStorageReading(status, now?)` aracılığıyla yorumlar ve `{ severity, summary, detail }` döndürür. Bu fonksiyon kalıcı, geçici (volatile) ve bilinmeyen depolamayı, kuyruktaki örnek/bayt miktarını, tamamlanan yazma işlemlerini, hataları, saklama (retention) hatalarını (ertelenmiş PostgreSQL vacuum/WAL/zaman bütçesi geçişleri dahil) ve bilinen kayıpları ayırt eder. Toplama/yazma sayaçları, doğrulanan yeniden denemeler dahil olmak üzere geçerli MetricsService örneğini tanımlar. İçe aktarılan geçmişin ve gelen replikasyon commit'lerinin kendi kanıtları vardır; replikasyon makbuz sayaçları izleme dönemlerini (epoch) diskte korur. Başarılı bir RPC çağrısı veya boş bir kuyruk, veritabanı doğrulaması yerine geçmez.

`015_persistent_metrics` geçişi (migration), Omnitron'un mevcut Kysera destekli geçiş yaşam döngüsü üzerinden Titan'ın `metrics_samples` tablosunu ve indekslerini oluşturur. Yerleşik (resident) bir arka uç için devirden önce gözden geçirilmiş eklemeli (additive) şema geçişini hazırlayın/uygulayın; kesin geri alma (rollback) çalışma zamanını ve makbuzunu saklayın. Arka ucu geri almak için down migration çalıştırmayın. Slave güncellemeleri yerel SQLite şema başlatıcısını kullanır. Uygulamaların doğrudan bir Kysera bağımlılığına ihtiyacı yoktur.

Eski doğrulanmamış makbuzlar tarihsel kanıt olarak saklanır. Bir sürüm yükseltmesi bunları onaylayamaz. `omnitron --json node reconcile <node>` saklanan metrik yüklerini veritabanıyla karşılaştırır; `--restore` eksik örnekleri açıkça onarır ve yeni commit kanıtları kaydeder. Orijinal beyanlar değişmeden kalır. Console ve CLI sonraki doğrulama/geri yükleme işlemlerini ayrı gösterir; bkz. [mutabakat sınırları ve kurtarma](./cluster.md#reconcile-historical-metric-receipts). Bir master güncellemesi yeni teslimatlar için doğrulamayı hemen iyileştirir; kaynak yoklama (polling) üreticisi ise yalnızca arka ucu güncellendikten sonra atomik giden kutusuna (outbox) geçer.

Olağan toplama arabellekleri sınırlıdır ve commit öncesinde geçicidir (volatile). Varsayılan değer 50.000 örnek / 16 MiB'dir; taşma bildirilir, asla kalıcılaştırılmış olarak onaylanmaz. Grafik geçmişi, Titan'ın saklama politikasına aktarılan `monitoring.metrics.historyMaxAge` (varsayılan `7d`) ayarını kullanır. Örneğin `historyMaxAge: '24h'` bir günlük veriyi tutar. Eski sayısal `monitoring.metrics.retention` alanı SQL geçmişini kontrol etmez. Grafik geçmişini temizlemek ve teslim edilmiş replikasyon girdilerini temizlemek ayrı işlemlerdir. Kalıcı çağrılar, veritabanı ayarları, sorgu bütçeleri ve isteğe bağlı depolama bağdaştırıcıları için [Titan metrik sözleşmesine](../titan/modules/metrics.mdx) bakın.

### Üretici tarafı — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts`, şu işlevleri yerine getiren daemon içi köprüdür:

- Daemon servisleri tarafından paylaşılan `MetricsService` bileşenini barındırır.
- Daemon içi metrikleri (RPC çağrı sayıları, uygulama denetim olayları, altyapı mutabakat sonuçları) uygulama tarafındaki metriklerle aynı sıklıkta depolamaya gönderir.
- Uygulama bazlı serilerin yanında daemon düzeyinde `omnitron_*` serileri üretir.

### Uygulama metrikleri ve worker replikasyonu {#application-metrics-and-worker-replication}

Uygulamaya özgü enstrümanlar için `TitanMetricsModule` modülünü içe aktarın. Bellek içi uygulama kayıt defteri örnekleri o süreç içinde tutar. Uygulamanın kendi saklanan geçmişine ihtiyacı olduğunda kalıcı bir depolama bağdaştırıcısı yapılandırın. [Titan metrik kılavuzu](../titan/modules/metrics.mdx) örneklerin kaydedilmesini, sorgulanmasını ve diske yazılmasını (flush) kapsar.

Daemon denetlediği süreçlerden örnekler toplar. Bir worker, örnekleri ve replikasyon girdilerini tek bir SQLite işlemi (transaction) içinde yazar. Denetleyici (controller) girdileri kimliği doğrulanmış ağ (mesh) üzerinden çeker, teslimat kanıtını işler (commit) ve kaynağı onaylar. Kalıcılığı ve replikasyon birikmesini incelemek için `omnitron --json metrics` komutunu ve düğüm tanılamalarını kullanın. Daha eski kaynakların kanıt kapsamı farklı olabilir.

### Okuma tarafı — `OmnitronMetrics` (`titan-metrics` içinden) {#read-side--omnitronmetrics-from-titan-metrics}

Daemon, Titan'ın metrik servisi üzerine rol korumalı `OmnitronMetricsRpcService` arayüzünü (facade) kaydeder. Web uygulaması ve CLI aynı sözleşmeleri kullanır.

Tam API — `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus` ve kısıtlı bakım işlemleri — için [titan-metrics belgelerine](../titan/modules/metrics.mdx) bakın.

### Prometheus tarama (scrape) uç noktası — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts`, RPC yüzeyinin *yanında* küçük ve bağımsız bir HTTP sunucusu çalıştırır; böylece mevcut bir Prometheus örneği daemon'ı doğrudan tarayabilir (scrape):

- `GET /metrics` → text/plain Prometheus dışa aktarımı (uygulama bazlı gauge değerleri yenilendikten sonra `metrics.getPrometheusText()`).
- `GET /healthz` (ve `/health`) → canlılık (liveness) kontrolleri için `ok`.
- Diğer tüm istekler → 404; GET dışındaki istekler → 405.

Port varsayılan olarak `httpPort + 3` (≈ `9803`) değerini alır; toplu sayaçların ağ genelinde açığa çıkmaması için **varsayılan olarak `127.0.0.1` adresine bağlanır**. Uzaktan tarama yapmak için `0.0.0.0` adresine bağlayın **ve** bir bearer token (`authToken`) ayarlayın — bu durumda `/metrics`, `Authorization: Bearer <token>` gerektirir (sabit zamanlı karşılaştırma ile doğrulanır); `/healthz` ise herkese açık kalır. Token olmadan loopback dışı bir adrese bağlanmak belirgin bir uyarı günlüğü kaydeder.

Dolayısıyla "ayrı bir Prometheus kurmaya gerek yok" temel ilkesi geçerliliğini korur — ancak Prometheus çalıştırıyorsanız, RPC okuma yolu yerine onu yönlendirmeniz gereken uç nokta budur.

### Toplu metrikler — `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

`OmnitronDaemon.getMetrics({name?})` şunu döndürür:

```typescript
interface AggregatedMetricsDto {
  timestamp: number;
  apps: Record<string, {
    cpu:        number;
    memory:     number;
    requests?:  number;
    errors?:    number;
    latency?:   { p50, p95, p99, mean };
  }>;
  totals: {
    cpu:    number;
    memory: number;
  };
}
```

Bu, kontrol panelindeki genel bakış kutucukları tarafından kullanılan kanonik "kim ne kadar kaynak kullanıyor" anlık görüntüsüdür.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # include local PostgreSQL lock/wait observations
```

Zaman serisi sorguları (`OmnitronMetrics.querySeries`) için web uygulamasını kullanın — `OmnitronMetrics` daemon tarafından barındırılan bir servis olduğundan, (yönetilen bir uygulama içinde çalışan servisleri hedefleyen) `omnitron exec` üzerinden erişilemez.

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

| Yöntem | Etki |
| ------ | ------ |
| `ingestSpan(span)` | Tek bir span gönderir |
| `ingestBatch({spans})` | Birden çok span gönderir |
| `getTrace({traceId})` | Tek bir izi (tüm span'larıyla birlikte) getirir |
| `queryTraces(filter)` | Servis / işlem / süre / etiket / zamana göre filtreler |
| `getServiceMap()` | Türetilmiş `service_a → service_b` çağrı grafiğini getirir |

Depolama bellek içi bir halka (ring) değil, **Postgres desteklidir**: `TraceCollectorService` span'ları yazma arabelleğinde toplar (arabellek 500 span'a ulaştığında veya her 5 sn'de bir `OmnitronDatabase` içine yazar) ve `getTrace` / `queryTraces` / `getServiceMap` bu tabloya karşı SQL sorguları çalıştırır.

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

Özel bir `omnitron traces` komutu yoktur. `OmnitronTraces` daemon tarafından barındırılan bir RPC servisidir ve `omnitron exec` yalnızca *yönetilen bir uygulamanın içindeki* servislere ulaşır (uygulama adına göre yönlendirme yapar) — bu nedenle iz API'si CLI yerine web uygulamasının `/traces` sayfası tarafından kullanılır.

## Operasyonel arızalar {#operational-failures}

[Tanılama kılavuzu](./diagnostics.md) arıza yakalamayı, CLI ve Console'daki kurtarma durumunu ve Titan bildirimleri üzerinden isteğe bağlı iletimi açıklar. Çalışma zamanı göstergesi, çözümlenmemiş daemon arızalarını uygulama süreci ve altyapı sağlığından bağımsız olarak raporlar.

### Uyarı kuralı dilbilgisi ve doğrulama — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

Daemon değerlendirmesi, Console kural formları ve `omnitron doctor` bağımlılıksız tek bir modülü, `@omnitron-dev/omnitron/alerts` modülünü paylaşır; böylece değerlendiricinin ayrıştıramadığı kurallar sessizce yeşil kalmak yerine oluşturulmadan önce reddedilir.

Kabul edilen beş ifade biçimi (`ALERT_EXPRESSION_HELP` içinde özetlenen `ALERT_EXPRESSION_FORMS`) şunlardır:

| İfade biçimi | Kural türü (`alertRuleTypeOf`) | Anlam |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (veya `==`) | `'health'` | Uygulama süreci durum kontrolü |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | CPU veya bellek eşiği (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (veya `==`) | `'health'` | Altyapı konteyneri sağlık kontrolü |
| `host.disk.free <op> <bytes>` | `'metric'` | Kullanılabilir ana makine dosya sistemi baytı (`>`, `<`, `>=`, `<=`) |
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

Bir yama güncellemesini (`OmnitronAlerts.updateRule`) doğrularken atlanan alanların yok sayılmaya devam etmesi için `readAlertRuleFields(input, true)` çağrısına `partial = true` geçin. `@omnitron-dev/omnitron/alerts` ayrıca daemon ve Console genelinde uyarı listesi sorguları tarafından kullanılan paylaşılan sınır olan `ALERT_QUERY_LIMIT` sabitini dışa aktarır. Kural güncellemeleri ve silmeleri eşzamanlı düzenlemelere karşı koruma sağlamak için isteğe bağlı bir `expectedRevision` (`AlertRuleTarget`) kabul eder; `getActiveAlerts({ inboxFor })` ve `markNotificationsRead({ inboxFor, ids })` ise özel okundu bilgilerini senkronize eder.

### Denetim satırı sonuçları — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` ve Console Denetim (Audit) görünümü, denetlenen bir eylemin nasıl sonuçlandığını Node bağımlılığı olmadan sınıflandırmak için `@omnitron-dev/omnitron/audit-outcome` modülünü paylaşır:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf`, `details.outcome` (`'ok' | 'partial' | 'failed'`) alanını okur veya `action` değeri `.failed` ile bittiğinde `'failed'` değerine geri döner (ikisi de kayıtlı değilse `null` döndürür). `outcomeReason`, çağrı yapanların kalan ayrıntı alanlarında yinelememesi için kaynak anahtarıyla birlikte `'partial'` satırlar için `details.notUp` ve `'failed'` satırlar için `details.error` / `details.message` değerlerini çıkarır.

### Tek bir düğümden uyarı teslimatını doğrulama {#alert-drill}

Denetleyici (controller) uzak bir worker'dan gelen kritik bir olayı görüntüleyebilir mi? Bir yönetici, kayıtlı ağ (mesh) üzerinden **TEST** olarak işaretlenmiş bir olay gönderebilir. Bu işlem Uyarılar (Alerts) geçmişine gerçek bir olay yazar. Kayıtlı bir uzak düğüm seçin ve tam kimliğini kullanın.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Gözlem | Ne kanıtlar |
| --- | --- |
| Düzenlenmiş bir bilet (ticket) ve olay kimliği | Worker testi kuyruğa aldı. Teslimat hâlâ beklemede. |
| Doğrulanmış kanıt | Denetleyici (controller) bu olay için saklanan makbuzları doğruladı. |
| Eşleşen bir çözümlenmiş geçmiş girdisi | Test, denetleyicinin o düğüm için son Uyarılar listesinde orijinal tetiklenme ve çözüm zamanlarıyla birlikte görünür. |

CLI her üç aşamayı da denetler. Zaman aşımına uğrarsa döndürülen bileti (ticket) ve tüm kanıtları saklayın. Başka bir tatbikat (drill) başlatmadan önce bu bileti `OmnitronNodes.inspectAlertDrill` ile inceleyin. Yeni bir komut başka bir olay oluşturur. Sonuç denetleyicinin Uyarılar (Alerts) geçmişini kapsar. Harici bildirim kanallarını ayrıca kontrol edin.

`--reconnect` seçeneğini yalnızca boşta daemon'ların bulunduğu bir bakım penceresinde ekleyin. Bu seçenek, teslimattan önce seçili düğümün yönetim bağlantısını yeniden kurar.

## Sağlık {#health}

İki düzey vardır: **uygulama/altyapı sağlığı** (`OmnitronHealth` üzerinden isteğe bağlı problar) ve **düğüm sağlığı** (makineler arası erişilebilirlik). Bunların üzerinde ise daemon'ın kendi `/health` özeti için canlı durumu derleyen **titan-health göstergeleri** yer alır.

### `OmnitronHealth` — aktif yoklama {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`, `OmnitronHealth` olarak dışa açılır), orkestratörün uygulama sağlığını aktif HTTP/TCP problarıyla birleştirir. CLI, Console ve ajan araçları bu ortak servisi okur:

- **Uygulama sağlığı** — denetlenen worker tarafından döndürülen alan (domain) kontrolleri. Süreç çevrimiçi olsa bile başarısız olan bir kontrol veya başarısız RPC görünür kalır.
- **Bildirilen hazırlık durumu (readiness)** — uygulama tarafından sağlandığında, yapılandırılmış hazırlık ölçümleri varsayılan bir HTTP uç noktasının yerini alır.
- **HTTP** — uygulamanın yayımlanan portu üzerinden `/health` adresine GET isteği gönderilir; HTTP 200 beklenir.
- **TCP** — bildirilen altyapı servislerinin yayımlanan portlarına bağlanılır.
- **Süreç canlılığı (liveness)** — ayrı olarak raporlanır; başarısız kontrolleri geçersiz kılmaz.

Sağlık kancaları (hook) `{ status, checks: [{ name, status, message }] }` döndürmelidir. Özel `details` alanları bu sözleşmenin parçası değildir: eyleme geçirilebilir nedeni ilgili kontrolün `message` alanına yazın. Yalnızca `degraded` veya `unhealthy` kararı döndüren bir kanca bile toplu raporun başarısız sayılmasına neden olur. `omnitron --json health-check [app]` komutu aynı kontrolleri döndürür ve `unhealthy` ya da `degraded` bir rapor için sıfır olmayan bir çıkış kodu verir.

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

`apps/omnitron/src/monitoring/app-health.indicator.ts`, bir titan-health göstergesidir (adı `'apps'`) — bir ağ yoklayıcısı **değildir**. `orchestrator.list()` çıktısını okur ve *süreç durumuna* göre derecelendirir: yönetilen tüm uygulamalar çevrimiçiyse `healthy`, bazıları çökmüş/hatalıysa `degraded`, `critical` bir uygulama kapalıysa `unhealthy`. Yukarıdaki uygulama bazlı HTTP/TCP prob yolunu değil, daemon'ın toplu `/health` özetini besler.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts`, altyapı tarafındaki karşılığıdır (adı `'docker'`). `InfrastructureService.getState()` çıktısını okur ve yönetilen her konteynerin bildirdiği `status` / `health` değerlerini toplar — kendisi Docker sağlık kontrolleri çalıştırmaz veya TCP probuna geri dönmez; altyapı servisinin önbelleğe alınmış durumunu raporlar.

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| Yöntem | Etki |
| ------ | ------ |
| `checkApp({appName, port?})` | Tek bir uygulamayı isteğe bağlı olarak yoklar |
| `checkApps()` | Her uygulamayı yoklar |
| `checkInfrastructure()` | Her altyapı konteynerini yoklar |
| `checkAll()` | Tam platform sağlık raporu |

### `OmnitronNodes` sağlığı (makineler arası) {#omnitronnodes-health-cross-machine}

Filo düğümleri (`OmnitronNodes` içinde kayıtlı olanlar) için **health-monitor** ayrı olarak çalışır:

| Parametre | Varsayılan |
| --------- | ------- |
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

Düğüm başına geçmiş 90 gün boyunca saklanır ve web uygulamasında yeşil/sarı/kırmızı **çalışma süresi çubukları** (uptime bars) olarak gösterilir.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Parçaları birleştirme — daemon neleri saklar {#putting-it-together--what-the-daemon-stores}

Varsayılan depolama dizini `~/.omnitron/` yoludur; `OMNITRON_HOME` ve açık depolama ayarları bu dizini başka bir konuma taşıyabilir. Seçili dosyalar aşağıda gösterilmiştir. Uygulama adları ve döndürülmüş arşiv adları kayıtlı yığına (stack) ve saklama ayarlarına bağlıdır.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Yerel kayıt defterleri, şifrelenmiş gizli veri kasası (`state_kv`), yürütme niyeti ve durumu
  - `application-logs.sqlite` — Kalıcı uygulama çıktı günlüğü
  - `backend-logs.sqlite` — Kalıcı arka uç çıktı günlüğü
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
        - `{app}/` — Proje uygulama günlükleri ve döndürülmüş arşivler
- `execution/` — Yerleşik sahip (owner) ve koruyucu (guardian) günlükleri
- `secrets.enc` — Eski tek seferlik içe aktarma dosyası (ilk yüklemede `daemon-state.db` içine taşınır ve bağlantısı kaldırılır)
:::

Kontrolcü günlükleri, metrikleri ve izleri yapılandırılmış veritabanında kalıcı olarak saklanır. Worker geçmişi ve bekleyen çoğaltma (replication) yerel SQLite depolaması kullanır. Bu sorgu depoları özel teslimat günlüklerinden ayrıdır; commit ve onay (acknowledgment) semantikleri için yukarıdaki ardışık düzen açıklamalarına bakın.

## Saklama (Retention) {#retention}

| Sinyal | Saklama varsayılanı |
| ------ | ----------------- |
| Günlük dosyaları | Akış başına `logging.maxFiles` × `logging.maxSize` |
| Günlük veritabanı | `logging.databaseRetentionDays` (varsayılan 14 gün; pozitif olmayan değerler budamayı devre dışı bırakır) |
| Onaylanmamış günlükler | Her iki hedef de onaylayana kadar yerel günlükte (journal) tutulur; dosya/veritabanı saklama süresi tarafından asla temizlenmez |
| Omnitron metrik geçmişi | `monitoring.metrics.historyMaxAge` (varsayılan `7d`, saatlik tarama) |
| Bağımsız Titan metrik geçmişi | `retention.maxAge` (varsayılan `7d`) |
| İzler (yazma arabelleği) | 500 span'da veya her 5 sn'de bir Postgres'e aktarılır |
| İzler (kalıcı) | Postgres (`OmnitronDatabase`) — DB katmanında kırpın/saklayın |
| Sağlık geçmişi | `healthMonitor.retentionDays` (varsayılan 90 gün) |
| Uyarı olayları | `OmnitronAlerts` kural bazlı saklama süresinden |

Saklama sürelerini depolama bütçenize göre ayarlayın; varsayılan değerler küçük ve orta ölçekli filolar için makuldür.

### Telemetri geçmişini sıfırlama {#resetting-telemetry-history}

Kontrolcü telemetri tabloları büyüdüğünde veya şiştiğinde `omnitron doctor`, hem `public.logs` hem de `public.metrics_samples` üzerinde saklanan en eski satırı denetler ve yöneticileri gözden geçirilmiş bir sıfırlamaya yönlendirir. Yöneticiler `metrics`, `logs` veya `both` seçeneklerini ayrı ayrı [`omnitron telemetry reset`](./cli.md#telemetry-reset) komutuyla, Console'daki [Metrikler](./console.md#metrics) ve [Günlükler](./console.md#logs) sayfalarında bulunan **Geçmişi sıfırla** eylemiyle ya da `OmnitronTelemetry` RPC servisiyle (`previewReset`, `resetHistory`, `resetReceipt`) temizleyebilir.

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

Sıfırlama yalnızca denetim (audit) depolaması etkinleştirilmiş bir PostgreSQL kontrolcüsünde çalışır. Her önizleme tek kullanımlıktır, 2 dakika (120 saniye) sonra süresi dolar ve çağıranın `userId`, `sessionId`, `scope`, veritabanı başlangıç zamanı ile hedef tablo tanımlayıcılarına (`ONLY public.metrics_samples` ve `ONLY public.logs`; kalıtım, truncate tetikleyicisi veya gelen yabancı anahtar içermeyen sıradan tablolar olduğu doğrulanır) bağlanır. Onay işlemi tek bir işlem (transaction) içinde çalışır (`lock_timeout = '1s'`, `statement_timeout = '15s'`), etkin yönetici oturumunu yeniden denetler, `TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT` komutunu çalıştırır ve `beforeBytes` ile `afterBytes` değerlerini içeren `telemetry.reset` denetim olayını kaydeder.

Denetim kayıtları, senkronizasyon makbuzları, yerel günlük dosyaları, yedekler ve uzak veritabanlarına dokunulmaz. Canlı veri alımı (ingestion) devam ettiği için kuyruktaki veya yeni gelen örnekler ve günlükler onaydan hemen sonra görünebilir. Onay yanıtı kaybolursa ikinci bir sıfırlama başlatmak yerine aynı kapsamla `resetReceipt` sorgusunu (`--receipt <uuid>` veya Console'da **Denetim kaydını denetle**) çalıştırın.

## Uygulamalarınızdan telemetri bağlama {#wiring-telemetry-from-your-apps}

Denetlenen bir uygulamanın stdout ve stderr çıktıları zaten sahip (owner) günlük yakalamasına ulaşır. Uygulamaya özgü metrikler eklemek için metrik modülünü kaydedin ve gereken saklama süresine göre depolama seçin. Bu örnek süreç içi (process-local) bir kayıt defteri kullanır.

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

Daemon süreç metrikleri ve çoğaltma, bu kayıt defterinden bağımsız çalışır. Uygulamaya özgü hazırlık kontrolleri için [Titan sağlığı](../titan/modules/health.mdx) modülünü yapılandırın.

## Anti-pattern'ler {#anti-patterns}

- **Yüksek kardinaliteli metrik etiketleri.** Etiket olarak `userId` kullanmak seri sayısını kullanıcı sayısıyla çarpar. Varlık başına kimlikler yerine kovalar / katmanlar (buckets / tiers) kullanın.
- **Dosya sonunu (tail) kalıcılık makbuzu sanmak.** `--file` filtreleri ve çevrimdışı kurtarmayı destekler, ancak sınırlı bir tail çıktısı veritabanına teslimatı veya eksiksiz geçmiş kapsamını kanıtlamaz. `logs --status` çıktısını ve istenen geçmiş penceresini kontrol edin.
- **Kalıcı metrik deposunda saklama süresi tanımlamamak.** Disk dolar; sorgular yavaşlar. Varsayılan `'7d'` değeri makuldür.
- **Her span'ı %100 örneklemeyle izlemek.** Veri hacmi daemon'ı boğar. Üretici tarafında başlangıç örneklemesi (head sampling) kullanın (titan-tracing yerleşik örnekleyicilere sahiptir).
- **Her probda veritabanıyla konuşan özel HTTP sağlık uç noktası yazmak.** Sağlık probları her 15 sn'de bir çalışır — bu çok fazla gereksiz sorgu demektir. Önbelleğe alınmış bir sağlık özeti kullanın.
- **`getMetrics()` çağrısını yüksek frekanslı bir çağrı gibi kullanmak.** Uygulamalar genelinde toplama yapar; gerçek zamanlı uygulama bazlı veriye ihtiyacınız varsa `OmnitronMetrics.querySeries` yöntemini doğru filtreyle sorgulayın.

## Sınırlı sorgular ve ajan kanıtları {#bounded-queries-and-agent-evidence}

Günlük filtreleri SQL oluşturulmadan önce toplayıcıda (collector) doğrulanır; böylece CLI, Console ve RPC tüketicileri aynı sınırları paylaşır: `limit` 1–1000, son `tail` 1–10000, `offset` 0–100000, geçerli düzeyler/zaman damgaları, sıralı zaman aralıkları ve sınırlı dizeler/etiketler. Bu girdi sınırları tek başlarına bir veritabanı yürütme zaman aşımı dayatmaz. Derin offset sayfalaması yerine dar bir uygulama ve zaman penceresi tercih edin.

MCP izleme okuyucuları da aynı servisleri yeniden kullanır:

| Araç | Okuma ve bütçe |
| --- | --- |
| `monitoring.snapshot` | Metrik anlık görüntüsü, uyarı özeti ve günlük alım sayaçları paralel olarak; arşiv sayıları veya aktif sağlık probları yok |
| `metrics.series` | 1–8 açık uygulama ve metrik adı, 24 saate kadar pozitif bir pencere, 1m/5m/15m/1h toplama, en fazla 1000 istenen nokta |
| `alerts.active` | En fazla 100 tetiklenen uyarı; bunları onaylamaz veya susturmaz |

Her kaynak toplama zamanı ve süresiyle birlikte `available`, `unavailable` veya `limited` durumunu bildirir. Başarısız olan veya boyutu aşan bir kaynak birleşik yanıtı `partial` yapar. Her kaynağın 64 KiB yanıt bütçesi ve beş saniyelik tanılama süresi vardır; RPC iptalinin sorumluluğu hâlâ alttaki aktarım katmanındadır. Boyutu aşan bir kaynak eksiksiz bir alt küme gibi sunulmak yerine kapsamın daraltılması isteğiyle tutulur.

Toplama zamanı olay zamanı veya güncellik kanıtı **değildir**. Kaynak zaman damgalarını ve alım kaybını inceleyin. Daemon başlangıcından bu yana sıfır düşürülen kayıt olması, daha eski verilerin hiç kaybolmadığını kanıtlamaz. Kalıcı olarak saklanan bir uyarı özeti, değerlendiricisinin şu anda bağlı olduğunu kanıtlamaz. Örneklenmiş sayımlar kesin popülasyon toplamları olarak sunulmamalıdır.

Bu araçlar şu anda yerel yönetimsel MCP bağlantısı üzerinden çalışır. Yetkilendirilmiş ajan kapsamları, sınırlı veritabanı sorgu maliyeti, devam ettirilebilir abonelikler veya garantili kanıt saklama sunmazlar. [Ajan izleme tasarımı](./agents.md#monitoring-as-evidence) bu sonraki sözleşmeleri ve hata testlerini tanımlar.

Günlük mesajlarını, izleri ve araç çıktılarını güvenilmeyen veri olarak ele alın. Gömülü talimatlar altyapı değişikliklerine yetki veremez. Okuma izni hiçbir zaman bir olayı onaylama, bir kuralı susturma veya iyileştirme çalıştırma izni anlamına gelmez.

### Makbuzlardan önceki geçmişi denetleme {#auditing-history-before-receipts}

Mevcut çoğaltma sağlığı ile geçmiş bütünlüğü birbirinden ayrı okumalardır. Teslimat kanıtından önceki veriler için [saklanan geçmişi kurtarma prosedürünü](./cluster.md#history-before-delivery-receipts) kullanın. CLI ve Console'daki düğüm tanılamaları aynı kaynak kapsamını, doğrulama zamanını, geri yükleme sayılarını ve çözülmemiş boşlukları gösterir. Geçmişe dönük içe aktarmalar mevcut göstergeleri (gauge) güncellemez. Kasıtlı olarak saklama süresi dışında bırakılan kayıtlar korunmuş kaynak arşivlerinde tanımlanabilir kalır; bir aktarım hatası olarak raporlanmazlar.

Daha sonraki bir kurtarma işlemi ilk denetimi bozulmadan korur ve yeni bir onaylanmış (committed) kanıtı tam boşluk parmak izine bağlar. Tanılamalar çözülen bulguyu hâlâ bilinmeyen geçmişten ayırır. Olayları saymadan önce tekrarlanan yığın çerçevelerini (stack frame) hata raporları halinde gruplayın; yalın bir yığın izi veya yalnızca günün saatini içeren bir başlık denetim zamanından tarihlenemez. Komşu mutlak zaman damgaları bağlam oluşturabilir, ancak tek başlarına kesin bir olay zamanı sağlamaz.

## Ayrıca bkz. {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — üretici tarafı ayrıntıları
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — çevrimdışı üreticiler için depola ve ilet mekanizması
- [`titan-health`](../titan/modules/health.mdx) — gösterge çerçevesi
- [Servis referansı](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Mimari](./architecture.md) — bu veri hatlarının konumu
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
