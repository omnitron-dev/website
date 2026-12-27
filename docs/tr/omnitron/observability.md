---
sidebar_position: 10
id: "tr/omnitron/observability"
slug: "/tr/docs/omnitron/observability"
title: "Gözlemlenebilirlik"
description: "Günlüklerin, metriklerin, izlerin ve sağlık sinyallerinin Omnitron içerisindeki akışı."
locale: "tr"
canonicalId: "omnitron/observability"
canonicalSha256: "1ee6f375fafaf858"
---

# Gözlemlenebilirlik {#observability}

Denetlenen uygulamalar Titan ve Omnitron üzerinden günlük, metrik, iz ve sağlık sinyalleri üretebilir. Kullanılabilir sinyaller; uygulama modüllerine, enstrümantasyona ve yapılandırılmış depolamaya bağlıdır. Çalışan bir daemon, tam enstrümantasyon sağlandığı anlamına gelmez. Temel kurulum ayrı bir Prometheus, Loki veya Tempo dağıtımı gerektirmez.

Bu sayfa söz konusu veri hatlarını uçtan uca açıklar; böylece bir sorun
çıktığında hangi ayarı değiştirmeniz ve hangi depolama alanını incelemeniz
gerektiğini bilirsiniz.

`apps/omnitron/src/{observability,monitoring,services}/` dizinlerine göre doğrulanmıştır.

## Dört veri hattı {#the-four-pipelines}

| Sinyal | Sorumlu | Depolama | Erişim |
| ------ | ----- | ------- | -------- |
| **Günlükler** | Titan PM yakalama + `LogManager` + `LogCollectorService` | Özel SQLite teslimat günlükleri; uygulama başına dosyalar; PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metrikler** | `MetricsBridge`, Titan depolama ve `OmnitronSync` | Controller'larda PostgreSQL, worker'larda SQLite geçmişi ve outbox | CLI ve Console `OmnitronMetrics`'i sorgular |
| **İzler** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), yazma arabellekli | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Sağlık** | `OmnitronHealth` (uygulama/altyapı yoklamaları) + `OmnitronNodes` sağlık izleyicisi (filo) | state-store içinde kayan pencere / düğüm geçmişi | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

## Günlükler {#logs}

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

Titan PM, bir havuz tarafından değiştirilen çalışanlar (workers) da dahil olmak üzere, hazırlık durumuna (readiness) geçilmeden önce çıktı yakalamayı kurar. Başlatmadan (spawn) EOF'ye kadar her boruyu (pipe) tek bir UTF-8 okuyucu yönetir. Başarısız bir başlatma işleminde, çıktının depolamaya ulaşması için bir `WorkerHandle` nesnesinin var olması gerekmez. Farklı süreç örneklerinden gelen stdout ve stderr ayrı ayrı birleştirilir. Aynı kanonik kayıt; dosyaları, veritabanını ve çoğaltmayı (replication) besler.

Yerel teslimat dosyaları, yapılandırılan Omnitron depolama dizini altındaki `data/application-logs.sqlite` ve `data/backend-logs.sqlite` dosyalarıdır. Bunlar `synchronous=FULL` ve özel izinlerle SQLite WAL kullanır. Bekleyen mesajlar ve sonlandırılmış kayıtlar süreç değişimi (process replacement) sırasında korunur. Onaylanmamış günlüklere en eskiden başlayarak tahliye (oldest-first eviction) uygulanmaz. Kurtarma işlemi yalnızca PID'yi değil, yazıcının ana makine önyükleme (host boot) ve süreç başlangıç kimliğini de kontrol eder. Tamamlanmamış kayıtları periyodik olarak yeniden ziyaret eder; böylece devirden sonra sonlanan önceki bir arka uç (backend), başka bir yeniden başlatmaya kadar bu kayıtları sahipsiz bırakmaz. Özgün yazıcının yaşam süresi doğrulanamazsa, söz konusu baytlar açık bir tanılama bilgisiyle beklemede kalır; bir yazıcı hâlâ bunları birleştiriyor olabileceğinden sonlandırılmazlar. macOS üzerinde tüm süreç okuyucuları önyükleme oturumu UUID'sini ve açıkça UTC cinsinden yakalanmış bir oluşturma zaman damgasını kullanır. Eski zaman damgaları saat dilimlerini korumamıştır: değişmiş bir biçim veya karışık bir eski/UTC kimliği yazıcının sonlandığını kanıtlamaz. Tamamlanmamış baytları, yerel sonlanma veya doğrulanmış bir ana makine önyükleme değişikliği gözlemlenene kadar beklemede kalır. Yakalama mekanizması günlüğüne (journal) yazamazsa boru duraklatılır ve aynı çerçeve yeniden denenir. Depolama alanının kullanılabilirliğini izleyin: geri basınç (backpressure), dolu bir boruya yazmaya devam eden bir uygulamayı eninde sonunda bloke edebilir.

Bir veritabanı yanıtı yalnızca kapsayan işlem (transaction) onaylandıktan (commit) sonra kabul edilir. PostgreSQL onayı için `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` ve günlüklü (logged) bir `logs` tablosu gerekir. Kalıcı SQLite için `FULL`/`EXTRA` ile WAL veya `EXTRA` ile disk geri alma günlüğü (rollback journal) gerekir. Bir ikincil düğümün (slave) yerel satırları ve çoğaltma giden kutusu (outbox) tek bir işlemi paylaşır. Yeniden denemeler özgün kimlikleri korur; mevcut bir kimlik altındaki çakışan içerikler korunur ve raporlanır, hiçbir zaman üzerine yazılmaz.

Veritabanı ve giden kutusu hataları, boş bir mesaja sahip bir `AggregateError` hatasının temel bağlantı hataları da dahil olmak üzere Titan'ın sınırlı tanılama biçimlendiricisini kullanır. Yaygın kimlik bilgisi biçimleri sansürlenir. Başarısız bir onay, geçerli boşaltma (drain) işlemini reddeder ve aynı kayıtları daha sonraki bir yeniden deneme için tutar; sahip (owner) onayı veya kapatma sırasında hemen döngüye girmez. CLI alım (ingestion) durumu ve Console aynı veriyi okur; alım, yerel günlük ve sahip günlüğü hatalarını ayrı ayrı gösterir. Daha eski bir arka uç tarafından bildirilen boş bir hata da hâlâ bir hatadır ve ayrıntılarının kullanılamadığına dair açık bir bildirimle gösterilir.

Dosya yansıtmasının (file projection) kendi onay mekanizması vardır. Ekleme işleminden önce günlük, dosya kimliğini ve özgün ofseti kaydeder. Bir çökmeden sonra eşleşen tam baytlar bir kez kabul edilir; kısmi olduğu kanıtlanan bir ekleme o ofsetten itibaren yeniden oynatılır. İlgisiz veya değiştirilmiş baytlar bir tanılama kaydına yol açar ve dokunulmadan bırakılır. Döndürme (rotation) ve sıkıştırma işlemleri eklemelerle sıraya konur (serialized). Dosya saklama politikası, `maxSize`/`maxFiles` ayarlarına göre onaylanmış geçmiş arşivleri silebilir; ancak bekleyen teslimat kayıtlarını tahliye etmez.

### Zaman ve çok satırlı mesajlar {#time-and-multiline-messages}

- Yapılandırılmış bir mesaj kendisine sağlanan zaman damgasını korur. PostgreSQL mikrosaniyeleri saklar; özgün zaman damgası yakalama meta verilerinde de korunur. Sıralama hiçbir zaman kesirli saniyeler üretmez. Yakalama sırası ve kararlı kimlikler olay zamanından ayrıdır.
- Yapılandırılmamış mesajlar, üst sürecin borudan ilk okuma zamanını taşır. Bu yakalama zamanıdır; alt sürecin metni ne zaman ürettiğinin kanıtı değildir. Kayıt ayrıntısı `reported`, `captured`, `inferred` veya eski `observed` zaman türünü belirtir.
- JSON satırları açık sınırlar tanımlar. Girintili devam satırları ve bitişik yapılandırılmamış stderr çıktıları, bir sonraki yapılandırılmış sınıra veya 100 ms boşta kalma süresine kadar süreç/akış başına birleştirilir. Keyfi düz metin çıktısının evrensel bir mesaj sınırı protokolü yoktur; uygulama tarafından tanımlanan kesin sınırlar için satır sonu ile ayrılmış yapılandırılmış JSON kullanın.
- Bekleyen çok satırlı bir kayıt, kabul edilmiş sayılmadan önce günlüğe yazılır. Kesintiye uğrayan bir sahip bu baytları kurtarılabilir durumda bırakır. 256 KiB üzerindeki fiziksel satırlar bağlantılı parçalar (linked fragments) kullanır; aşırı büyük çok satırlı kayıtlar bir devam referansı tutar. Parça sınırları atılan metinler değil, açık meta verilerdir.
- Yalnızca günün saatini içeren biçimlendirilmiş başlıklar tarih çıkarımı gerektirir. Geçmişteki tarihsiz çıktılar belirsiz kalır; bu uygulama eski dosyalar için geriye dönük zaman damgaları uydurmaz.

### Dosyalar ve başlangıç hataları {#files-and-startup-failures}

Bağımsız uygulamalar `logs/{app}/app.log` dosyasına; proje uygulamaları `projects/{project}/{stack}/logs/{app}/app.log` dosyasına yazar. Hata (error) ve ölümcül (fatal) kayıtlar ayrıca `error.log` dosyasına da gider. JSON dosyaları `_omnitron` yakalama meta verilerini içerir. Arka plan servisi (daemon) `logs/omnitron.log` dosyasına yazar. Varsayılanlar `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true` olarak kalır; uygulama bazlı geçersiz kılmalar için `observability.logging` kullanılır.

Yerel giriş korumaları (native entry guards), Titan kullanılabilir olmadan önceki içe aktarmaları (imports) ve başlatma aşamasını kapsar. Bunlar UTC zamanı, kimlik, bileşen ve yığın iziyle (stack) tek bir yapılandırılmış hatayı senkron olarak stderr'e bildirir ve `$OMNITRON_HOME/data/startup-failures` altında özel bir kaynak dosya saklar. Bir sonraki çalışan arka uç, bu dosyaları atomik bir içe aktarma kontrol noktasıyla kalıcı günlüğü üzerinden içe aktarır. Tekrarlanan başlatmalar satırı çoğaltmaz. Bu kaynak dosyaları kanıt olarak saklayın; bir depolama arızası yine de stderr'i kullanılabilir son hedef olarak bırakabilir.

Bellek içi kuyruk (in-memory tail), kolaylık sağlayan sınırlı bir görünümdür. Veritabanı geçmişi, kalıcı bekleyen teslimat ve döndürülmüş dosyalar farklı saklama sürelerine ve erişilebilirliğe sahiptir; dolu bir canlı pencere başka kayıtların bulunmadığının kanıtı değildir.

`LogManager.dispose()` sırasındaki dosya yansıtması, `LogManagerConfig.shutdownProjectionTimeoutMs` üzerinden yapılandırılabilen varsayılan beş saniyelik bir süre bütçesine sahiptir. İşlenmekte olan kayıt günlük kapanmadan önce tamamlanır; süre bütçesi dolduğunda bir sonraki kayıt ertelenir. Bu, takılı kalmış bir işletim sistemi G/Ç çağrısını değil, biriken işlerin boşaltılmasını sınırlar. Ertelenen kayıtlar ve ekleme niyetleri SQLite içinde kalır ve bir sonraki başlatmanın ardından aynı kimlikler ve ofsetlerle yeniden oynatılır. Eşzamanlı dispose çağrıları aynı tamamlanmayı bekler. Bu mekanizma, türetilmiş dosyalardaki büyük bir birikimin sahip kapatma onayını süresiz olarak bekletmesini önler; yazılmamış kayıtları atmaz veya onaylamış saymaz. Dispose dışındaki açık bir `flush()` çağrısı ise dosya yansıtmasını beklemeye devam eder.

### Sahip ve denetleyici günlükleri {#owner-and-supervisor-journals}

Yerleşik yürütme sahibi (resident execution owner), arka uç değiştirildiğinde bile çalışan havuzlarının sahipliğini elinde tutar. Yapılandırılmış stdout çıktısı çalışan değiştirme nedenlerini (`max_lifetime`, `request_count`, `memory_limit`, `memory_warning`) ve süreç çıkışlarını içerir. Yalnızca stderr'i saklamak, JSON günlükçüsü tarafından üretilen hatalar da dahil olmak üzere bu olayların kaybolmasına yol açar.

Oluşturulan launchd işleri hem stdout'u hem de stderr'i saklar. Yerleşik modda sahip `$OMNITRON_HOME/execution/owner-service.log` dosyasına, arka uç koruyucusu (backend guardian) ise `$OMNITRON_HOME/execution/supervisor.log` dosyasına (geçersiz kılındığında yapılandırılan yürütme dizini altına) yazar. Programatik birim oluşturma ayrı bir `stdoutLog` belirleyebilir; aksi takdirde her iki akış da `stderrLog` dosyasını paylaşır. Çöpe yönlendirilen, göreli ve kontrol karakteri içeren yollar reddedilir. Oluşturulan systemd birimleri her iki akışı da açıkça journal'a yönlendirir:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Bu yerel denetleyici günlükleri, uygulama günlük arşivinden ve onun saklama politikasından ayrıdır. Bunlara ana makine günlük saklama kurallarını veya dosya döndürmeyi uygulayın. Kurulu bir birimi düzenlemek, çalışan bir sürecin dosya tanımlayıcılarını (file descriptors) yeniden bağlamaz. Eski ve yeni tanımları gözden geçirin, özgün çalışma zamanını ve özel yapılandırmayı koruyun ve kontrollü bir sahip yeniden başlatması planlayın; bu işlem sahibin uygulamalarını yeniden başlatır. Yalnızca arka ucu kapsayan bir devir, sahip günlüklemesini değiştirmez. Eski bir birim tarafından zaten atılmış kayıtlar yeniden oluşturulamaz.

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| Yöntem | Etki |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Kayıtları filtreler ve döndürür (not: tam metin filtresi `grep` değil `search` parametresidir; `limit`/`offset` ile sayfalanır) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Son `tail` adet kaydı (varsayılan 100) kronolojik sırayla döndürür — gerçeğe yakın zamanlı izleme (tailing) için yoklama (poll) yapın |
| `getLogStats()` | Depolanan kesin sayıları ve arşiv aralığını verir; yoklama amaçlı bir sağlık kontrolü değil, analitik bir sorgudur |
| `getIngestionStats()` | Yakalama yeteneği, kalıcı bekleyen kayıtlar/baytlar, sahip hataları, son onaylanan DB commit'i ve son yazma hatası; yoklaması düşük maliyetlidir |

`streamLogs`, bir itme aboneliği (push subscription) değil, yoklama dostu bir "son kayıtlar" çağrısıdır. `since` kendi zaman damgası sınırını da içerir; satır kimliğine göre tekilleştirme yapın. Yanıt `tail` ile sınırlıdır; bu nedenle tam geçmiş aralıkları veya canlı kuyruktan daha büyük ani artışları incelemek için `queryLogs` kullanın.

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

Console **Logs** ve `omnitron logs --status`, `OmnitronLogs.getIngestionStats()` üzerinden aynı veriyi okur. Durum bağlı olan arka ucu tanımlar; günlük tablosunda uzak bir düğüm seçmek yerel bir alım sayacını uzak kanıta dönüştürmez. Uzak teslimat yolu için düğüm çoğaltma tanılamalarını inceleyin.

`lastCommitAt` en yeni olay zaman damgası değil, başarılı bir veritabanı commit zamanıdır. `journal.pending` teslimat bekleyen kayıtları içerir ve `journal.assembling` hâlâ birleştirilmekte olan mesajları belirtir. `ownerPending` gözlemlenen sahip birikimidir (backlog). `lastError`, `ownerError` ve günlük hataları arızaları açıklar; erişilemeyen veya eski bir arka uçtaki sıfır değeri hiçbir zaman kanıt yerine konmaz. Sayaçlar geçmiş verilerin hiç kaybolmadığının kanıtını değil, bu toplayıcının yaşam süresini anlatır.

`capture: legacy-owner`, çalışan sahibin kalıcı protokolden yoksun olduğu anlamına gelir. Yalnızca arka ucu güncelleyen bir işlem; eski kesilmeleri (truncation), geçici olay birikimini veya eksik boru zaman damgalarını onaramaz. Sahibi güncellemek onaylanmış bir uygulama yeniden başlatması gerektirir. Yeni bir sahiple eski bir arka ucu sessiz bir geri alma (rollback) olarak kullanmayın: tüm günlükleri koruyarak eşleşen bir sahip/arka uç çiftini geri yükleyin.

Eski bir sahibi değiştirmeden önce tam sahip/arka uç sürüm çiftini, denetim (supervision) yapılandırmasını, uygulama envanterini, yeniden başlatma yapılandırmasını ve çevrimiçi SQLite yedeklerini kaydedin. Aday sürümü ve geri alma sürümünü aynı bağımlılık kapanışıyla (dependency closure) hazırlayın. Uygulamaları durdurmadan önce; aday sürümü, ana makinenin gerçek Node yürütülebilir dosyasını, ön yükleme (preload) argümanlarını ve arka plan servisinin çalışma dizinini kullanarak izole süreçlerde uygulamaların önyükleme (bootstrap) bildirimlerini okuyun. Tek başına bir paket içe aktarma kontrolü alt süreç yüklemesini test etmez. Çerçeve ön yüklemeleri, arka plan servisi çalışma dizinini değiştirdiğinde bile kurulu çalışma zamanından çözümlenmelidir; uygulama tanımları tarafından görülen dizini koruyun. Uygulamaları kademeli olarak boşaltın (drain), her iki denetleyiciyi durdurun, sahibi ve arka ucu gözden geçirilmiş tek bir çift olarak değiştirin, ardından kaydedilen envanteri ve izleme durumunu geri yükleyin. Bir sahip yeniden başlatması mevcut boruları ve çalışan iş parçacıklarını (worker threads) aktaramaz; olağan arka uç devirleri kesintisiz olsa bile kontrollü bir uygulama bakım penceresi gerektirir.

Geçişi yalnızca CLI ve Console kalıcı yakalamayı bildirdikten, veritabanı onaylanmış bir commit'e sahip olduktan, sahip/günlük hataları ortadan kalktıktan ve bekleyen kayıtlar onaylandıktan sonra kabul edin. Uygulama sağlığını, RPC/çoğaltma ilerlemesini ve değişmez deney kimliklerini ayrı kontroller olarak doğrulayın. Tek başına çalışan bir süreç yeterli değildir. Geri alma işlemi, tüm mevcut verileri ve teslimat günlüklerini koruyarak kaydedilmiş sürüm çiftini ve denetim yapılandırmasını geri yükler; daha yeni yazma işlemlerinin üzerine eski bir veritabanı anlık görüntüsü geri yüklemeyin. Özgün yakalama kanıtı olmayan geçmiş kayıtlar yükseltmeden sonra da bu sınırlamayı korur; özgün zaman damgaları yeniden etiketlenerek yeniden oluşturulamaz.

Sıkıştırılmış günlük satırları olay zamanını gösterir; genişletilmiş meta veriler yakalama kimliğini, süreci, akışı, sırayı, tam zaman damgasını ve zaman temelini içerir. CLI JSON çıktısı da aynı meta verileri içerir. `LogEntryDto.timestamp` uyumluluk için epoch milisaniyesi olarak kalır; özgün kesirli hassasiyeti incelemek için meta verileri kullanın.

## Metrikler {#metrics}

### Akış {#flow}

Daemon, süreç gözlemlerini Titan aracılığıyla toplar. Worker örnekleri tek bir SQLite işlemi içinde yerel geçmişe ve çoğaltma giden kutusuna (replication outbox) girer. Denetleyici bekleyen girdileri çeker ve oluşan geçmişi PostgreSQL'e yazar. CLI ve Console aynı depolama tanılama verilerini okur. Bkz. [metrik veri akışı](./architecture.md#data-flow--metrics-aggregation).

### Metrik kalıcılığı ve doğrulama {#metric-persistence-and-confirmation}

Daemon'ın metrik geçmişi Titan'ın SQL bağdaştırıcılarını kullanır: master düğümlerde PostgreSQL ve güncel slave daemon'larda SQLite. Console geçmiş sorguları, CLI tanılama çıktıları ve `metrics-storage` sağlık göstergesi aynı depoya işaret eder. İkinci bir salt-yazılır metrik tablosu tutulmaz.

- Yerel bir toplama çağrısı ölçümü kuyruğa alır. `flush()`, seçili depolamanın kuyruktaki yazma işlemlerini tamamladığını doğrular; `recordDurable()` ise kalıcı bir işleme makbuzu döndürür veya reddeder.
- Bir slave, her metriği ve çoğaltma giden kutusu girdisini atomik olarak işler. Bekleyen kuyruğu daemon değişiminden ve veritabanına yeniden bağlanmadan sağ çıkar.
- Bir master, alınan metriği ve `sync_ingested` sonucunu atomik olarak işler. Yanıtın kaybolması durumunda aynı kaynak girdisi beklemeye devam eder; tekrar gönderim metriği iki kez yazmadan mevcut sonucu döndürür.
- Orijinal örnek zaman damgaları ve kaynak düğüm etiketleri aktarım boyunca korunur. Canlı Prometheus kayıt defteri işlemeden sonra güncellenir ve geçmiş veritabanı değildir.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

İlk komut, `storage.status` alanını ve Console Metrikler sayfasında gösterilen aynı özet/ayrıntı bilgisini içerir. Hem CLI hem de Console, `MetricsStorageStatus` verisini `@omnitron-dev/omnitron/metrics-storage-reading` paketindeki `metricsStorageReading(status, now?)` üzerinden yorumlayarak `{ severity, summary, detail }` döndürür. Bu okuma; kalıcı, geçici ve bilinmeyen depolamayı, kuyruktaki örnekleri/baytları, tamamlanan yazmaları, hataları, saklama süresi hatalarını (ertelenmiş PostgreSQL vacuum/WAL/zaman bütçesi geçişleri dahil) ve bilinen kayıpları ayırt eder. Toplama/yazma sayaçları, onaylanmış yeniden denemeler dahil olmak üzere mevcut `MetricsService` örneğini tanımlar. İçe aktarılan geçmişin ve gelen çoğaltma işlemelerinin kendi kanıtları vardır; çoğaltma makbuz sayaçları izleme dönemini (tracking epoch) diskte korur. Başarılı bir RPC çağrısı veya boş bir kuyruk, veritabanı onayının yerine geçmez.

`015_persistent_metrics` geçişi, Omnitron'un mevcut Kysera destekli geçiş yaşam döngüsü üzerinden Titan'ın `metrics_samples` tablosunu ve indekslerini oluşturur. Yerleşik bir arka uç için, devir öncesinde gözden geçirilmiş eklemeli (additive) şema geçişini hazırlayın/uygulayın; tam geri alma çalışma zamanını ve makbuzunu saklayın. Arka ucu geri almak için bir `down` geçişi çalıştırmayın. Slave güncellemeleri yerel SQLite şema başlatıcısını kullanır. Uygulamaların doğrudan bir Kysera bağımlılığına ihtiyacı yoktur.

Eski doğrulanmamış makbuzlar tarihsel kanıt olarak saklanır. Bir sürüm yükseltme işlemi bunları onaylayamaz. `omnitron --json node reconcile <node>`, saklanan metrik yüklerini veritabanıyla karşılaştırır; `--restore` eksik örnekleri açıkça onarır ve yeni işleme kanıtları kaydeder. Orijinal iddialar değişmeden kalır. Console ve CLI sonraki doğrulama/geri yükleme işlemlerini ayrı gösterir; bkz. [mutabakat sınırları ve kurtarma](./cluster.md#reconcile-historical-metric-receipts). Bir master güncellemesi yeni teslimatlar için doğrulamayı anında iyileştirir; kaynak yoklama üreticisi ise yalnızca kendi arka ucu güncellendikten sonra atomik giden kutusuna geçer.

Sıradan toplama arabellekleri işlemeden önce sınırlı ve geçicidir. Varsayılan değer 50.000 örnek / 16 MiB'dir; taşma raporlanır, hiçbir zaman kalıcı olarak onaylanmış sayılmaz. Grafik geçmişi, Titan'ın saklama politikasına aktarılan `monitoring.metrics.historyMaxAge` (varsayılan `7d`) ayarını kullanır. Örneğin, `historyMaxAge: '24h'` bir günlük veriyi tutar. Eski sayısal `monitoring.metrics.retention` alanı SQL geçmişini kontrol etmez. Grafik geçmişini budamak ile teslim edilmiş çoğaltma girdilerini budamak ayrı işlemlerdir. Kalıcı çağrılar, veritabanı ayarları, sorgu bütçeleri ve isteğe bağlı depolama bağdaştırıcıları için [Titan metrik sözleşmesine](../titan/modules/metrics.mdx) bakın.

### Üretici tarafı — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts`, daemon içindeki köprüdür ve şunları yapar:

- Daemon servisleri tarafından paylaşılan `MetricsService` bileşenini barındırır.
- Daemon içi metrikleri (RPC çağrı sayıları, uygulama denetim olayları, altyapı mutabakatçı sonuçları) uygulama tarafı metriklerle aynı tempoda depolamaya aktarır.
- Uygulama bazlı serilerin yanında daemon düzeyinde `omnitron_*` serileri üretir.

### Uygulama metrikleri ve worker çoğaltması {#application-metrics-and-worker-replication}

Uygulamaya özel ölçüm araçları için `TitanMetricsModule` modülünü içe aktarın. Bellek içi bir uygulama kayıt defteri, örnekleri o süreçte tutar. Uygulama kendi saklanan geçmişine ihtiyaç duyduğunda kalıcı bir depolama bağdaştırıcısı yapılandırın. [Titan metrik rehberi](../titan/modules/metrics.mdx) örneklerin kaydedilmesini, sorgulanmasını ve diske yazılmasını kapsar.

Daemon denetlediği süreçlerden örnek alır. Bir worker, örnekleri ve çoğaltma girdilerini tek bir SQLite işlemi içinde yazar. Denetleyici girdileri kimliği doğrulanmış ağ örgüsü (mesh) üzerinden çeker, teslimat kanıtını işler ve kaynağa onay gönderir. Kalıcılığı ve çoğaltma birikimini incelemek için `omnitron --json metrics` ve düğüm tanılamasını kullanın. Daha eski kaynakların kanıt kapsamı farklılık gösterebilir.

### Okuma tarafı — `OmnitronMetrics` (`titan-metrics` paketinden) {#read-side--omnitronmetrics-from-titan-metrics}

Daemon, rol korumalı `OmnitronMetricsRpcService` ön yüzünü (facade) Titan'ın metrik servisinin üzerine kaydeder. Web uygulaması ve CLI aynı sözleşmeleri kullanır.

Tam API için (`getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus` ve kısıtlı bakım işlemleri) [titan-metrics belgelerine](../titan/modules/metrics.mdx) bakın.

### Prometheus kazıma uç noktası — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts`, mevcut bir Prometheus'un daemon'ı doğrudan kazıyabilmesi için RPC yüzeyinin *yanında* küçük, bağımsız bir HTTP sunucusu çalıştırır:

- `GET /metrics` → text/plain Prometheus sunumu (uygulama bazlı gauge metriklerini yeniledikten sonra `metrics.getPrometheusText()`).
- `GET /healthz` (ve `/health`) → canlılık kontrolleri için `ok`.
- Diğer her şey → 404; GET olmayan istekler → 405.

Port varsayılan olarak `httpPort + 3` (≈ `9803`) değerini alır; toplu sayaçların ağ genelinde açığa çıkmaması için **varsayılan olarak `127.0.0.1` adresine bağlanır**. Uzaktan kazımak için `0.0.0.0` adresine bağlayın **ve** bir bearer token (`authToken`) ayarlayın — bu durumda `/metrics`, `Authorization: Bearer <token>` başlığını gerektirir (sabit zamanlı karşılaştırılır); `/healthz` herkese açık kalır. Token olmadan loopback dışı bir adrese bağlanmak belirgin bir uyarı günlüğü yazar.

Dolayısıyla "ayrı bir Prometheus kurmaya gerek yok" temel yaklaşımı hâlâ geçerlidir — ancak Prometheus *çalıştırıyorsanız*, RPC okuma yolu yerine yönlendirmeniz gereken uç nokta budur.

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

Bu, "herkes ne kadar kaynak kullanıyor" sorusunun kanonik anlık görüntüsüdür — kontrol panelindeki genel bakış kutucukları tarafından kullanılır.

### CLI {#cli-1}

```bash
omnitron metrics                    # all apps
omnitron metrics api                # one app
omnitron --json metrics             # NDJSON
```

Zaman serisi sorguları (`OmnitronMetrics.querySeries`) için web uygulamasını kullanın — `OmnitronMetrics` daemon üzerinde barındırılan bir servistir; bu nedenle (yönetilen bir uygulamanın içinde çalışan servisleri hedefleyen) `omnitron exec` üzerinden erişilemez.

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
| `ingestSpan(span)` | Tek bir span gönder |
| `ingestBatch({spans})` | Birden fazla span gönder |
| `getTrace({traceId})` | Tek bir iz (tüm span'larıyla birlikte) |
| `queryTraces(filter)` | Servis / işlem / süre / etiket / zamana göre filtrele |
| `getServiceMap()` | Türetilmiş `service_a → service_b` çağrı grafiği |

Depolama bellek içi bir halka arabellek değil, **Postgres tabanlıdır**: `TraceCollectorService` span'ları yazma arabelleğinde toplar (arabellek 500 span'a ulaştığında veya her 5 saniyede bir `OmnitronDatabase`'e aktarır) ve `getTrace` / `queryTraces` / `getServiceMap` bu tabloya karşı SQL sorguları çalıştırır.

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

Özel bir `omnitron traces` komutu yoktur. `OmnitronTraces` daemon üzerinde barındırılan bir RPC servisidir ve `omnitron exec` yalnızca *yönetilen bir uygulamanın içindeki* servislere ulaşır (uygulama adına göre yönlendirir) — dolayısıyla iz API'si CLI yerine web uygulamasının `/traces` sayfası tarafından kullanılır.

## Operasyonel arızalar {#operational-failures}

[Tanılama rehberi](./diagnostics.md); arıza yakalamayı, CLI ve Console'daki kurtarma durumunu ve Titan bildirimleri aracılığıyla isteğe bağlı iletimi açıklar. Çalışma zamanı göstergesi, çözümlenmemiş daemon arızalarını uygulama süreci ve altyapı sağlığından bağımsız olarak raporlar.

### Uyarı kuralı dilbilgisi ve doğrulaması — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

Daemon değerlendirmesi, Console kural formları ve `omnitron doctor` bağımlılıksız tek bir modülü (`@omnitron-dev/omnitron/alerts`) paylaşır; böylece değerlendiricinin ayrıştıramadığı kurallar sessizce yeşil kalmak yerine oluşturulmadan önce reddedilir.

Kabul edilen beş ifade biçimi (`ALERT_EXPRESSION_HELP` içinde özetlenen `ALERT_EXPRESSION_FORMS`) şunlardır:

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

Bir yama güncellemesini (`OmnitronAlerts.updateRule`) doğrularken atlanan alanların eksik kalması için `readAlertRuleFields(input, true)` çağrısına `partial = true` geçirin.

### Denetim satırı sonuçları — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` ve Console Denetim görünümü, denetlenen bir eylemin nasıl sonuçlandığını Node bağımlılıkları olmadan sınıflandırmak için `@omnitron-dev/omnitron/audit-outcome` modülünü paylaşır:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf`, `details.outcome` (`'ok' | 'partial' | 'failed'`) alanını okur veya `action` `.failed` ile bittiğinde `'failed'` değerine geri döner (ikisi de kayıtlı değilse `null` döndürür). `outcomeReason` ise `'partial'` satırları için `details.notUp`, `'failed'` satırları için `details.error` / `details.message` değerini kaynak anahtarıyla birlikte çıkarır; böylece çağıranlar bunu kalan ayrıntı alanlarında tekrarlamaz.

### Tek bir düğümden uyarı teslimatını doğrulama {#alert-drill}

Denetleyici, uzak bir worker'dan gelen kritik bir olayı görüntüleyebiliyor mu? Bir yönetici, kayıtlı ağ örgüsü (mesh) üzerinden **TEST** olarak işaretlenmiş bir olay gönderebilir. Bu işlem Uyarılar geçmişine gerçek bir olay yazar. Kayıtlı bir uzak düğüm seçin ve tam kimliğini kullanın.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Gözlem | Neyi kanıtlar |
| --- | --- |
| Düzenlenmiş bir bilet ve olay kimliği | Worker testi kuyruğa aldı. Teslimat hâlâ beklemede. |
| Onaylanmış kanıt | Denetleyici, bu olay için saklanan makbuzları doğruladı. |
| Eşleşen bir çözümlenmiş geçmiş girdisi | Test, denetleyicinin bu düğüm için son Uyarılar listesinde, orijinal tetiklenme ve çözümlenme zamanlarıyla görünür. |

CLI üç aşamanın tamamını kontrol eder. Zaman aşımına uğrarsa, döndürülen bileti ve varsa kanıtları saklayın. Başka bir tatbikat başlatmadan önce bu bileti `OmnitronNodes.inspectAlertDrill` ile inceleyin. Yeni bir komut başka bir olay oluşturur. Sonuç yalnızca denetleyicinin Uyarılar geçmişini kapsar. Harici bildirim kanallarını ayrı olarak kontrol edin.

`--reconnect` seçeneğini yalnızca daemon'ların boşta olduğu bir bakım penceresinde ekleyin. Bu seçenek, teslimattan önce seçili düğümün yönetim bağlantısını yeniden kurar.

## Sağlık {#health}

İki düzey vardır: **uygulama/altyapı sağlığı** (`OmnitronHealth` üzerinden isteğe bağlı yoklamalar) ve **düğüm sağlığı** (makineler arası erişilebilirlik). Bunların üzerinde, daemon'ın kendi `/health` özeti için canlı durumu bir araya getiren **titan-health göstergeleri** yer alır.

### `OmnitronHealth` — aktif yoklama {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`, `OmnitronHealth` olarak sunulur), orkestratörün uygulama sağlığını aktif HTTP/TCP yoklamalarıyla birleştirir. CLI, Console ve ajan araçları bu paylaşılan servisi okur:

- **Uygulama sağlığı** — denetlenen worker tarafından döndürülen alan (domain) kontrolleri. Süreç çevrimiçi olsa bile başarısız olan bir kontrol veya başarısız olan bir RPC görünür kalır.
- **Bildirilen hazırlık durumu (Declared readiness)** — uygulama tarafından sağlandığında, yapılandırılmış hazırlık ölçümleri varsayılan HTTP uç noktasının yerini alır.
- **HTTP** — uygulamanın yayımlanan portunda GET `/health`; HTTP 200 beklenir.
- **TCP** — bildirilen altyapı servislerinin yayımlanan portlarına bağlanır.
- **Süreç canlılığı** — ayrı olarak raporlanır; başarısız kontrolleri geçersiz kılmaz.

Sağlık kancaları (health hooks) `{ status, checks: [{ name, status, message }] }` döndürmelidir. Özel `details` alanları bu sözleşmenin parçası değildir: eyleme geçirilebilir nedeni kontrolün `message` alanına yazın. Yalnızca `degraded` (bozulmuş) veya `unhealthy` (sağlıksız) bir karar döndüren bir kanca yine de toplu raporun başarısız olmasına neden olur. `omnitron --json health-check [app]`, sağlıksız veya bozulmuş bir rapor için sıfır olmayan bir çıkış koduyla aynı kontrolleri döndürür.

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` bir titan-health göstergesidir (adı `'apps'`) — bir ağ yoklayıcısı **değildir**. `orchestrator.list()` çıktısını okur ve *süreç durumuna* göre derecelendirir: yönetilen tüm uygulamalar çevrimiçiyse `healthy`, bazıları çökmüş/hata vermişse `degraded`, `critical` bir uygulama kapalıysa `unhealthy`. Yukarıdaki uygulama başına HTTP/TCP yoklama yolunu değil, daemon'ın toplu `/health` özetini besler.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` bunun altyapı karşılığıdır (adı `'docker'`). `InfrastructureService.getState()` çıktısını okur ve yönetilen her konteynerin bildirilen `status` / `health` durumunu bir araya getirir — kendi başına Docker sağlık kontrolleri çalıştırmaz veya TCP yoklamasına geri dönmez; altyapı servisinin önbelleğe alınmış durumunu raporlar.

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| Yöntem | Etki |
| ------ | ------ |
| `checkApp({appName, port?})` | Tek bir uygulamayı isteğe bağlı olarak yoklar |
| `checkApps()` | Her uygulamayı yoklar |
| `checkInfrastructure()` | Her altyapı konteynerini yoklar |
| `checkAll()` | Tam platform sağlık raporu |

### `OmnitronNodes` sağlığı (makineler arası) {#omnitronnodes-health-cross-machine}

Filo düğümleri için (`OmnitronNodes` içinde kayıtlı), **health-monitor** ayrı olarak çalışır:

| Parametre | Varsayılan |
| --------- | ---------- |
| `intervalMs` | `60_000` (1/dk) |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `pingEnabled` | `true` (ICMP) |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000` (kesintisiz çalışma çubuğu segmenti başına 24 saat) |

Düğüm başına geçmiş 90 gün boyunca saklanır ve web uygulamasında yeşil/sarı/kırmızı **kesintisiz çalışma çubukları** olarak gösterilir.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Hepsini bir araya getirme — daemon'ın sakladıkları {#putting-it-together--what-the-daemon-stores}

Varsayılan depolama dizini `~/.omnitron/` dizinidir; `OMNITRON_HOME` ve açık depolama ayarları bu konumu değiştirebilir. Seçili dosyalar aşağıda gösterilmiştir. Uygulama adları ve döndürülmüş arşiv adları, kayıtlı yığına ve saklama ayarlarına bağlıdır.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Yerel kayıt defterleri, yürütme amacı ve durum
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
        - `{app}/` — Proje uygulama günlükleri ve döndürülmüş arşivler
- `execution/` — Yerleşik sahip ve koruyucu günlükleri
- `secrets.enc` — Şifrelenmiş dosya sağlayıcısı gizli anahtarları
:::

Denetleyici günlükleri, metrikleri ve izleri yapılandırılmış veritabanında kalıcı hale getirilir. Worker geçmişi ve bekleyen çoğaltma yerel SQLite depolaması kullanır. Bu sorgu depoları özel teslimat günlüklerinden ayrıdır; işleme (commit) ve onaylama (acknowledgment) semantiği için yukarıdaki veri hattı açıklamalarına bakın.

## Saklama süresi {#retention}

| Sinyal | Varsayılan saklama süresi |
| ------ | ------------------------- |
| Günlük dosyaları | Akış başına `logging.maxFiles` × `logging.maxSize` |
| Günlük veritabanı | `logging.databaseRetentionDays` (varsayılan 14 gün; pozitif olmayan değer temizlemeyi devre dışı bırakır) |
| Onaylanmamış günlükler | Her iki hedef de onaylayana kadar yerel günlükte tutulur; dosya/veritabanı saklama süresi tarafından asla silinmez |
| Omnitron metrik geçmişi | `monitoring.metrics.historyMaxAge` (varsayılan `7d`, saatlik tarama) |
| Bağımsız Titan metrik geçmişi | `retention.maxAge` (varsayılan `7d`) |
| İzler (yazma arabelleği) | 500 span'da veya her 5 sn'de bir Postgres'e aktarılır |
| İzler (kalıcı) | Postgres (`OmnitronDatabase`) — veritabanı katmanında kırpılır/saklanır |
| Sağlık geçmişi | `healthMonitor.retentionDays` (varsayılan 90 gün) |
| Uyarı olayları | `OmnitronAlerts` kural bazlı saklama süresinden |

Saklama süresini depolama bütçenize göre ayarlayın; varsayılanlar küçük ve orta ölçekli filolar için makuldür.

## Uygulamalarınızdan telemetri bağlama {#wiring-telemetry-from-your-apps}

Denetlenen bir uygulamanın stdout ve stderr çıktıları zaten sahip günlük yakalamasına ulaşır. Uygulamaya özgü metrikler eklemek için metrik modülünü kaydedin ve gereken saklama süresine göre depolama seçin. Bu örnek süreç-yerel (process-local) bir kayıt defteri kullanır.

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

Daemon süreç metrikleri ve çoğaltma bu kayıt defterinden bağımsız çalışır. Uygulamaya özgü hazırlık kontrolleri için [Titan health](../titan/modules/health.mdx) yapılandırmasını yapın.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Yüksek kardinaliteli metrik etiketleri.** Etiket olarak `userId` kullanmak, seri sayısını kullanıcı sayısıyla çarpar. Varlık bazlı kimlikler değil, kovalar / katmanlar kullanın.
- **Bir dosya sonu (tail) çıktısını kalıcılık makbuzu olarak görmek.** `--file` filtreleri ve çevrimdışı kurtarmayı destekler, ancak sınırlı bir tail çıktısı veritabanına teslimatı veya eksiksiz geçmiş kapsamını kanıtlamaz. `logs --status` çıktısını ve istenen geçmiş penceresini kontrol edin.
- **Kalıcı metrik deposunda saklama süresi tanımlamamak.** Disk dolar; sorgular yavaşlar. Varsayılan `'7d'` makuldür.
- **Her span'ı %100 örnekleme ile izlemek.** Hacim daemon'ı çökertir. Üretici tarafında baştan örnekleme (head sampling) kullanın (titan-tracing yerleşik örnekleyicilere sahiptir).
- **Her yoklamada veritabanıyla konuşan özel HTTP sağlık uç noktası.** Sağlık yoklamaları her 15 sn'de bir çalışır — bu çok fazla gereksiz sorgu demektir. Önbelleğe alınmış bir sağlık özeti kullanın.
- **`getMetrics()` çağrısını yüksek frekanslı bir çağrı gibi kullanmak.** Uygulamalar genelinde toplama yapar; gerçek zamanlı uygulama bazlı veriye ihtiyacınız varsa doğru filtreyle `OmnitronMetrics.querySeries` sorgusu yapın.

## Sınırlı sorgular ve ajan kanıtları {#bounded-queries-and-agent-evidence}

Günlük filtreleri SQL oluşturmadan önce toplayıcıda doğrulanır; böylece CLI, Console ve RPC tüketicileri aynı sınırları paylaşır: `limit` 1–1000, son `tail` 1–10000, `offset` 0–100000, geçerli düzeyler/zaman damgaları, sıralı zaman aralıkları ve sınırlı dizeler/etiketler. Bu girdi sınırları tek başına bir veritabanı yürütme son teslim süresi dayatmaz. Derin ofset sayfalaması yerine dar bir uygulama ve zaman penceresi tercih edin.

MCP izleme okuyucuları aynı servisleri yeniden kullanır:

| Araç | Okuma ve bütçe |
| --- | --- |
| `monitoring.snapshot` | Paralel olarak metrik anlık görüntüsü, uyarı özeti ve günlük alım sayaçları; arşiv sayımları veya aktif sağlık yoklamaları yoktur |
| `metrics.series` | 1–8 açık uygulama ve metrik adı, 24 saate kadar pozitif bir pencere, 1m/5m/15m/1h toplama, en fazla 1000 istenen nokta |
| `alerts.active` | En fazla 100 tetiklenen uyarı; bunları onaylamaz veya susturmaz |

Her kaynak, toplama zamanı ve süresiyle birlikte `available`, `unavailable` veya `limited` bildirir. Başarısız veya boyut sınırını aşan bir kaynak, birleşik yanıtı `partial` yapar. Her kaynağın 64 KiB yanıt bütçesi ve beş saniyelik tanılama son teslim süresi vardır; altta yatan aktarım katmanı RPC iptalinin sahibi olmaya devam eder. Boyut sınırını aşan bir kaynak, eksiksiz bir alt küme gibi sunulmak yerine kapsamın daraltılması isteğiyle alıkonulur.

Toplama zamanı, olay zamanı veya güncellik kanıtı **değildir**. Kaynak zaman damgalarını ve alım kaybını inceleyin. Daemon başlangıcından bu yana sıfır düşürülen kayıt olması, daha eski verilerin hiç kaybolmadığını kanıtlamaz. Kalıcı hale getirilmiş bir uyarı özeti, değerlendiricinin o anda bağlı olduğunu kanıtlamaz. Örneklenmiş sayımlar kesin popülasyon toplamları olarak sunulmamalıdır.

Bu araçlar şu anda yerel yönetimsel MCP bağlantısı üzerinden çalışır. Devredilmiş ajan kapsamları, sınırlı veritabanı sorgu maliyeti, devam ettirilebilir abonelikler veya garantili kanıt saklama sağlamazlar. [Ajan izleme tasarımı](./agents.md#monitoring-as-evidence), bu sonraki sözleşmeleri ve bunların başarısızlık testlerini belirtir.

Günlük mesajlarını, izleri ve araç çıktılarını güvenilmeyen veri olarak ele alın. Gömülü talimatlar altyapı değişikliklerine yetki veremez. Okuma izni asla bir olayı onaylama, bir kuralı susturma veya iyileştirme çalıştırma izni anlamına gelmez.

### Teslimat makbuzları öncesi geçmişi denetleme {#auditing-history-before-receipts}

Mevcut çoğaltma sağlığı ve geçmiş bütünlüğü ayrı okumalardır. Teslimat kanıtlarından önceki veriler için [saklanan geçmişi kurtarma prosedürünü](./cluster.md#history-before-delivery-receipts) kullanın. CLI ve Console'daki düğüm tanılamaları aynı kaynak kapsamını, doğrulama zamanını, geri yükleme sayılarını ve çözülmemiş boşlukları sunar. Geçmişe yönelik içe aktarmalar mevcut göstergeleri (gauges) güncellemez. Kasıtlı olarak saklama süresi dışında kalan kayıtlar, korunan kaynak arşivlerinde tanımlanabilir kalır; bir aktarım hatası olarak raporlanmazlar.

Daha sonraki bir kurtarma, ilk denetimi bozulmadan korur ve yeni bir işlenmiş kanıtı tam boşluk parmak izine bağlar. Tanılamalar, çözülmüş bulguyu hala bilinmeyen geçmişten ayırır. Olayları saymadan önce tekrarlanan yığın çerçevelerini (stack frames) hata raporları altında gruplayın; düz bir yığın izi veya yalnızca günün saatini içeren bir başlık, denetim zamanından tarihlenemez. Komşu mutlak zaman damgaları bağlam oluşturabilir, ancak tek başlarına kesin bir olay zamanı sağlamazlar.

## Ayrıca bakınız {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — üretici tarafı ayrıntıları
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — çevrimdışı üreticiler için sakla ve ilet
- [`titan-health`](../titan/modules/health.mdx) — gösterge çerçevesi
- [Servis referansı](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Mimari](./architecture.md) — bu veri hatlarının konumu
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
