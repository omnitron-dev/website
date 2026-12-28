---
sidebar_position: 10
id: "tr/omnitron/observability"
slug: "/tr/docs/omnitron/observability"
title: "Gözlemlenebilirlik"
description: "Günlüklerin, metriklerin, izlerin ve sağlık sinyallerinin Omnitron içinde nasıl aktığı."
locale: "tr"
canonicalId: "omnitron/observability"
canonicalSha256: "607bba01059dd0bb"
---

# Gözlemlenebilirlik {#observability}

Denetlenen uygulamalar, Titan ve Omnitron üzerinden günlükler, metrikler, izler ve sağlık sinyalleri üretebilir. Kullanılabilir sinyaller uygulama modüllerine, enstrümantasyona ve yapılandırılmış depolamaya bağlıdır. Çalışan bir daemon, enstrümantasyonun eksiksiz olduğu anlamına gelmez. Temel kurulum ayrı bir Prometheus, Loki veya Tempo dağıtımı gerektirmez.

Bu sayfa, bir şeyler ters gittiğinde hangi ayarı değiştirmeniz ve hangi depolamayı incelemeniz gerektiğini bilmeniz için bu veri hatlarını uçtan uca açıklar.

`apps/omnitron/src/{observability,monitoring,services}/` dizinine göre doğrulanmıştır.

## Dört veri hattı {#the-four-pipelines}

| Sinyal | Sahip | Depolama | Erişim |
| ------ | ----- | -------- | ------ |
| **Günlükler** | Titan PM yakalama + `LogManager` + `LogCollectorService` | Özel SQLite teslimat günlükleri; uygulama başına dosyalar; PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metrikler** | `MetricsBridge`, Titan depolama ve `OmnitronSync` | Denetleyicilerde PostgreSQL, worker'larda SQLite geçmişi ve giden kutusu (outbox) | CLI ve Console `OmnitronMetrics` üzerinden sorgular |
| **İzler** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), yazma arabellekli | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Sağlık** | `OmnitronHealth` (uygulama/altyapı probları) + `OmnitronNodes` sağlık monitörü (filo) | state-store / düğüm geçmişinde kayan pencere | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM, bir havuz tarafından değiştirilen worker'lar da dahil olmak üzere hazır olma durumundan önce çıktı yakalamayı kurar. Başlatmadan EOF'ye kadar her boruyu (pipe) tek bir UTF-8 okuyucu yönetir. Başarısız bir başlatma işleminde, çıktının depolamaya ulaşması için bir `WorkerHandle` bulunması gerekmez. Farklı süreç örneklerinden gelen stdout ve stderr çıktıları ayrı ayrı birleştirilir. Aynı kanonik kayıt dosyaları, veritabanını ve replikasyonu besler.

Yerel teslimat dosyaları, yapılandırılmış Omnitron depolama dizini altındaki `data/application-logs.sqlite` ve `data/backend-logs.sqlite` dosyalarıdır. Bunlar `synchronous=FULL` ve özel izinlerle SQLite WAL kullanır. Bekleyen mesajlar ve kesinleştirilmiş kayıtlar süreç değişiminden sağ çıkar. Onaylanmamış günlüklere en eskiden başlayarak silme (oldest-first eviction) uygulanmaz. Kurtarma işlemi yalnızca PID'yi değil, yazıcının ana bilgisayar önyükleme (host boot) ve süreç başlangıç kimliğini de kontrol eder. Tamamlanmamış kayıtları periyodik olarak yeniden ziyaret eder; böylece devir işleminden sonra ölen önceki bir arka uç, bu kayıtları bir sonraki yeniden başlatmaya kadar sahipsiz bırakmaz. Özgün yazıcının yaşam süresi doğrulanamazsa, söz konusu baytlar açık bir tanılama kaydıyla beklemeye alınır; bir yazıcı hâlâ bunları birleştiriyor olabileceğinden kesinleştirilmezler. macOS'ta tüm süreç okuyucuları önyükleme oturumu UUID'sini ve açıkça UTC cinsinden yakalanmış bir oluşturulma zaman damgasını kullanır. Eski (legacy) zaman damgaları saat dilimlerini korumazdı: değişen bir gösterim veya karışık bir eski/UTC kimliği yazıcının sonlandığını kanıtlamaz. Tamamlanmamış baytları, yerel ölüm veya ana bilgisayar önyüklemesinde doğrulanmış bir değişiklik gözlemlenene kadar beklemede kalır. Yakalama mekanizması kendi günlüğüne yazamazsa boru duraklatılır ve aynı çerçeve (frame) yeniden denenir. Depolama kullanılabilirliğini izleyin: geri basınç (backpressure), dolu bir boruya yazmaya devam eden bir uygulamayı sonunda engelleyebilir.

Bir veritabanı yanıtı yalnızca kapsayan işlem (transaction) onaylandıktan sonra onaylanır (acknowledge). PostgreSQL onayı için `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` ayarları ve günlüklenen (logged) bir `logs` tablosu gerekir. Kalıcı SQLite için `FULL`/`EXTRA` ile WAL veya `EXTRA` ile disk geri alma günlüğü (rollback journal) gerekir. Bir slave düğümün yerel satırları ile replikasyon giden kutusu (outbox) tek bir işlemi paylaşır. Yeniden denemeler özgün kimlikleri (ID) korur; mevcut bir kimlik altındaki çakışan içerik korunur ve raporlanır, asla üzerine yazılmaz.

Veritabanı ve giden kutusu hataları, boş mesajlı bir `AggregateError` içindeki temel bağlantı hataları da dahil olmak üzere Titan'ın sınırlı tanılama biçimlendiricisini kullanır. Yaygın kimlik bilgisi biçimleri sansürlenir. Başarısız bir onay, geçerli boşaltma (drain) işlemini reddeder ve aynı kayıtları daha sonraki bir yeniden deneme için saklar; sahip onayı (owner acknowledgment) veya kapanma sırasında hemen döngüye girmez. CLI alım (ingestion) durumu ve Console aynı veriyi okur ve alım, yerel günlük ve sahip günlüğü hatalarını ayrı ayrı gösterir. Daha eski bir arka uç tarafından bildirilen boş bir hata yine de bir hata olarak değerlendirilir ve ayrıntılarının kullanılamadığına dair açık bir bildirim içerir.

Dosya projeksiyonunun kendine ait bir onay mekanizması vardır. Ekleme yapmadan önce günlük, dosya kimliğini ve özgün bayt konumunu (offset) kaydeder. Bir çökmenin ardından, eşleşen tam baytlar bir kez kabul edilir; kısmi ekleme olduğu kanıtlanan veriler söz konusu konumdan yeniden oynatılır. İlgisiz veya değiştirilmiş baytlar bir tanılama kaydına yol açar ve dokunulmadan bırakılır. Döndürme (rotation) ve sıkıştırma işlemleri eklemelerle sıralı olarak yürütülür. Dosya saklama politikası, `maxSize`/`maxFiles` ayarlarına göre onaylanmış geçmiş arşivleri silebilir; ancak bekleyen teslimat kayıtlarını silmez.

### Zaman ve çok satırlı mesajlar {#time-and-multiline-messages}

- Yapılandırılmış bir mesaj kendisine sağlanan zaman damgasını korur. PostgreSQL mikrosaniyeleri saklar; özgün zaman damgası yakalama üst verilerinde (metadata) de korunur. Sıralama hiçbir zaman kesirli saniye üretmez. Yakalama sırası ve kararlı kimlikler (ID) olay zamanından ayrıdır.
- Yapılandırılmamış mesajlar, üst sürecin borudan ilk okuma zamanını taşır. Bu yakalama zamanıdır; alt sürecin metni ne zaman ürettiğinin kanıtı değildir. Kayıt ayrıntısı zamanın `reported`, `captured`, `inferred` veya eski `observed` türlerinden hangisi olduğunu belirtir.
- JSON satırları açık sınırlar tanımlar. Girintili devam satırları ve bitişik yapılandırılmamış stderr çıktıları, bir sonraki yapılandırılmış sınıra veya 100 ms boşta kalma süresine kadar süreç/akış başına birleştirilir. Rastgele düz metin çıktılarının evrensel bir mesaj sınırı protokolü yoktur; uygulama tarafından belirlenen kesin sınırlar için satır sonu ile ayrılmış yapılandırılmış JSON kullanın.
- Bekleyen çok satırlı bir kayıt, kabul edilmiş sayılmadan önce günlüğe yazılır. Kesintiye uğrayan bir sahip, bu baytları kurtarılabilir durumda bırakır. 256 KiB üzerindeki fiziksel satırlar bağlantılı parçalar (linked fragments) kullanır; aşırı büyük çok satırlı kayıtlar bir devam referansı tutar. Parça sınırları açık üst veridir, atılan metin değildir.
- Yalnızca günün saatini içeren okunabilir (pretty) başlıklar tarih çıkarımı gerektirir. Geçmişteki tarihsiz çıktılar belirsiz kalır; bu uygulama eski dosyalar için geriye dönük zaman damgası üretmez.

### Dosyalar ve başlatma hataları {#files-and-startup-failures}

Bağımsız uygulamalar `logs/{app}/app.log` dosyasına, proje uygulamaları ise `projects/{project}/{stack}/logs/{app}/app.log` dosyasına yazar. Error ve fatal kayıtları ayrıca `error.log` dosyasına da yazılır. JSON dosyaları `_omnitron` yakalama üst verilerini içerir. Daemon `logs/omnitron.log` dosyasına yazar. Varsayılan değerler `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true` olarak kalır; uygulama başına geçersiz kılmalar için `observability.logging` kullanılır.

Yerel giriş korumaları (entry guards), Titan henüz kullanılabilir olmadan önceki içe aktarma ve başlatma aşamalarını kapsar. Bunlar UTC zamanı, kimlik, bileşen ve yığın izi (stack) içeren yapılandırılmış bir hatayı senkron olarak stderr'e bildirir ve `$OMNITRON_HOME/data/startup-failures` altında özel bir kaynak dosya saklar. Bir sonraki çalışan arka uç, bu dosyaları atomik bir içe aktarma kontrol noktası (checkpoint) ile kalıcı günlüğü üzerinden içe aktarır. Tekrarlanan başlatmalar satırı çoğaltmaz. Bu kaynak dosyaları kanıt olarak saklayın; bir depolama hatası durumunda stderr hâlâ kullanılabilir son hedef olarak kalabilir.

Bellek içi kuyruk (in-memory tail), sınırlandırılmış bir kolaylık görünümüdür. Veritabanı geçmişi, kalıcı bekleyen teslimat ve döndürülmüş dosyalar farklı saklama sürelerine ve kullanılabilirlik özelliklerine sahiptir; dolu bir canlı pencere başka kayıt bulunmadığının kanıtı değildir.

`LogManager.dispose()` sırasındaki dosya projeksiyonunun varsayılan beş saniyelik bir zaman bütçesi vardır ve bu süre `LogManagerConfig.shutdownProjectionTimeoutMs` üzerinden yapılandırılabilir. İşlenmekte olan kayıt günlük kapanmadan önce tamamlanır; süre dolduğunda bir sonraki kayıt ertelenir. Bu, takılı kalmış bir işletim sistemi G/Ç çağrısını değil, birikmiş işlerin boşaltılmasını sınırlar. Ertelenen kayıtlar ve ekleme niyetleri (append intents) SQLite'ta kalır ve bir sonraki başlatmanın ardından aynı kimlikler ve bayt konumlarıyla yeniden oynatılır. Eşzamanlı sonlandırma çağrıcıları aynı tamamlanmayı bekler. Bu, büyük bir türetilmiş dosya birikiminin sahip kapanış onayını süresiz olarak bekletmesini önler; yazılmamış kayıtları atmaz veya onaylamaz. Sonlandırma dışındaki açık bir `flush()` çağrısı ise dosya projeksiyonunu beklemeye devam eder.

### Sahip ve gözetmen günlükleri {#owner-and-supervisor-journals}

Yerleşik yürütme sahibi, arka uç değiştirildiğinde bile worker havuzlarının sahipliğini korur.
Yapılandırılmış stdout çıktısı, worker değiştirme nedenlerini (`max_lifetime`,
`request_count`, `memory_limit`, `memory_warning`) ve süreç çıkışlarını içerir. Yalnızca
stderr akışını saklamak, JSON günlükleyicisi tarafından üretilen hatalar da dahil olmak üzere bu olayların kaybolmasına neden olur.

Oluşturulan launchd işleri hem stdout hem de stderr akışlarını saklar. Yerleşik kipte
sahip `$OMNITRON_HOME/execution/owner-service.log` dosyasına, arka uç koruyucusu (guardian)
ise `$OMNITRON_HOME/execution/supervisor.log` dosyasına yazar (geçersiz kılındığında
yapılandırılmış yürütme dizini altında). Programatik birim oluşturma ayrı bir
`stdoutLog` belirleyebilir; aksi takdirde her iki akış da `stderrLog` dosyasını paylaşır. Yok sayılan,
göreli ve kontrol karakteri içeren yollar reddedilir. Oluşturulan systemd birimleri
her iki akışı da açıkça günlüğe (journal) yönlendirir:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Bu yerel gözetmen günlükleri, uygulama günlük arşivinden ve saklama politikasından
ayrıdır. Bunlara ana bilgisayar günlük saklama kurallarını veya dosya döndürmeyi uygulayın.
Kurulu bir birimi düzenlemek, çalışan bir sürecin dosya tanımlayıcılarını yeniden bağlamaz.
Eski ve yeni tanımları gözden geçirin, özgün çalışma zamanı ve özel yapılandırmayı
koruyun ve kontrollü bir sahip yeniden başlatması planlayın; bu işlem sahibin uygulamalarını
yeniden başlatır. Yalnızca arka uca yönelik bir devir teslim, sahip günlüklemesini değiştirmez.
Eski bir birim tarafından zaten atılmış kayıtlar yeniden oluşturulamaz.

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| Yöntem | Etki |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Kayıtları filtreler ve döndürür (not: tam metin filtresi `grep` değil `search`'tür; `limit`/`offset` ile sayfalanır) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Son `tail` kaydı (varsayılan 100) kronolojik sırada döndürür — gerçeğe yakın zamanlı izleme (tailing) için yoklayın |
| `getLogStats()` | Tam saklanan kayıt sayıları ve arşiv aralığı; bir yoklama sağlık denetimi değil, analitik bir sorgudur |
| `getIngestionStats()` | Yakalama yeteneği, kalıcı bekleyen kayıtlar/baytlar, sahip hataları, son onaylanan veritabanı işlemesi (commit) ve son yazma hatası; yoklaması düşük maliyetlidir |

`streamLogs`, bir itme (push) aboneliği yerine yoklama dostu bir "son kayıtlar"
çağrısıdır. `since` kendi zaman damgası sınırını da içerir; satır kimliğine göre tekilleştirme yapın. Yanıt `tail` ile sınırlıdır; bu nedenle tam geçmiş pencerelerini veya canlı kuyruktan büyük yoğunlukları incelemek için `queryLogs` kullanın.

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

### Tanılamayı yorumlama {#interpreting-diagnostics}

Console **Logs** ve `omnitron logs --status`, `OmnitronLogs.getIngestionStats()` çağrısının aynı okumasını kullanır. Yerel başlatma stdout/stderr dosyaları `OmnitronLogs.readLocalLaunchLogs(...)` üzerinden de okunabilir. Durum, bağlı olan arka ucu tanımlar; günlük tablosunda uzak bir düğüm seçmek yerel bir veri alma (ingestion) sayacını uzak kanıta dönüştürmez. Uzak teslimat yolu için düğüm çoğaltma tanılamasını inceleyin.

`lastCommitAt`, en yeni olay zaman damgası değil, başarılı bir veritabanı işlemesidir (commit). `journal.pending` teslimat bekleyen kayıtları içerir ve `journal.assembling` hala birleştirilmekte olan iletileri tanımlar. `ownerPending`, gözlemlenen sahip birikimidir (backlog). `lastError`, `ownerError` ve günlük hataları başarısızlığı açıklar; kullanılamayan veya eski bir arka uçtaki sıfır değeri hiçbir zaman kanıt yerine geçmez. Sayaçlar geçmiş verilerin hiç kaybolmadığının kanıtını değil, bu toplayıcının yaşam döngüsünü açıklar.

`capture: legacy-owner`, çalışan sahibin kalıcı protokole sahip olmadığını açıkça ifade eder. Yalnızca arka uca yönelik bir güncelleme; eski kırpmayı, geçici olay birikimini veya eksik veri yolu (pipe) zaman damgalarını onaramaz. Sahibi güncellemek onaylı bir uygulama yeniden başlatması gerektirir. Yeni bir sahiple birlikte eski bir arka ucu sessiz bir geri alma olarak kullanmayın: tüm günlükleri koruyarak eşleşen bir sahip/arka uç çiftini geri yükleyin.

Eski bir sahibi değiştirmeden önce tam sahip/arka uç sürüm çiftini,
gözetim yapılandırmasını, uygulama envanterini, yeniden başlatma yapılandırmasını ve çevrimiçi
SQLite yedeklerini kaydedin. Aday sürümü ve geri alma sürümünü aynı bağımlılık kapanışı ile hazırlayın.
Uygulamaları durdurmadan önce; aday sürümü, ana bilgisayarın gerçek Node çalıştırılabilir dosyasını ve ön yükleme argümanlarını
ve arka plan servisinin çalışma dizinini kullanarak izole süreçlerde önyükleme bildirimlerini okuyun.
Tek başına bir paket içe aktarma denetimi alt süreç yüklemesini sınamaz. Arka plan servisi çalışma dizinini
değiştirse bile çerçeve ön yüklemeleri kurulu çalışma zamanından çözümlenmelidir; uygulama tanımları tarafından
görülen dizini koruyun.
Uygulamaları zarif bir şekilde boşaltın (drain), her iki gözetmeni durdurun, sahibi ve arka ucu
gözden geçirilmiş tek bir çift olarak değiştirin, ardından kaydedilen envanteri ve izleme durumunu geri yükleyin. Bir sahip
yeniden başlatması mevcut veri yollarını ve worker iş parçacıklarını aktaramaz; sıradan arka uç devir teslimleri
kesintisiz olsa bile kontrollü bir uygulama bakım penceresi gerektirir.

Geçişi yalnızca CLI ve Console kalıcı yakalamayı bildirdikten, veritabanında
onaylanmış bir işleme bulunduktan, sahip/günlük hataları olmadıktan ve bekleyen kayıtlar
onaylandıktan sonra kabul edin. Uygulama sağlığını, RPC/çoğaltma ilerlemesini ve değişmez
deney kimliklerini ayrı denetimler olarak doğrulayın. Tek başına çalışan bir süreç yeterli değildir.
Geri alma işlemi, tüm güncel verileri ve teslimat günlüklerini koruyarak kaydedilmiş sürüm çiftini ve gözetim
yapılandırmasını geri yükler; daha yeni yazma işlemlerinin üzerine eski bir veritabanı anlık görüntüsünü
geri yüklemeyin. Özgün yakalama kanıtı olmayan geçmiş kayıtlar yükseltmeden sonra da bu
sınırlamayı korur; özgün zaman damgaları yeniden etiketlenerek oluşturulamaz.


Kompakt günlük satırları olay zamanını gösterir; genişletilmiş üstveri (metadata) yakalama kimliğini, süreci, akışı, sıra numarasını, tam zaman damgasını ve zaman temelini içerir. CLI JSON çıktısı da aynı üstveriyi içerir. `LogEntryDto.timestamp` uyumluluk için epoch milisaniyesi olarak kalır; özgün kesirli duyarlılığı incelemek için üstveriyi kullanın.

## Metrikler {#metrics}

### Akış {#flow}

Daemon, süreç gözlemlerini Titan üzerinden toplar. Worker örnekleri tek bir SQLite işlemi (transaction) içinde yerel geçmişe ve çoğaltma giden kutusuna (replication outbox) girer. Denetleyici (controller), bekleyen girdileri çeker ve ortaya çıkan geçmişi PostgreSQL'e yazar. CLI ve Console aynı depolama tanı verilerini okur. Bkz. [metrik veri akışı](./architecture.md#data-flow--metrics-aggregation).

### Metrik kalıcılığı ve onayı {#metric-persistence-and-confirmation}

Daemon'ın metrik geçmişi Titan'ın SQL bağdaştırıcılarını kullanır: master düğümlerde PostgreSQL ve güncel slave daemon'larda SQLite. Console geçmiş sorguları, CLI tanı verileri ve `metrics-storage` sağlık göstergesi aynı depoya işaret eder. İkinci bir yalnızca yazılır metrik tablosu tutulmaz.

- Yerel bir toplama çağrısı ölçümü kuyruğa alır. `flush()`, seçili depolamanın kuyruğa alınmış yazmaları tamamladığını onaylar; `recordDurable()` kalıcı bir işleme makbuzu (commit receipt) döndürür veya reddeder.
- Bir slave her metriği ve onun çoğaltma giden kutusu girdisini atomik olarak işler. Bekleyen kuyruğu, daemon değişiminde ve veritabanına yeniden bağlanmada korunur.
- Bir master alınan metriği ve `sync_ingested` sonucunu atomik olarak işler. Eksik bir yanıt aynı kaynak girdisini beklemede bırakır; yeniden oynatma (replay), metriği iki kez yazmadan mevcut sonucu döndürür.
- Özgün örnek zaman damgaları ve kaynak düğüm etiketleri aktarım sırasında korunur. Canlı Prometheus kayıt defteri (registry) işleme sonrası güncellenir ve geçmiş veritabanı değildir.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

İlk komut `storage.status` alanını ve Console Metrics sayfasında gösterilen aynı özet/ayrıntıyı içerir. Hem CLI hem de Console, `MetricsStorageStatus` bilgisini `@omnitron-dev/omnitron/metrics-storage-reading` içindeki `metricsStorageReading(status, now?)` aracılığıyla yorumlar ve `{ severity, summary, detail }` döndürür. Bu okuma; kalıcı, geçici (volatile) ve bilinmeyen depolamayı, kuyruğa alınmış örnek/bayt sayılarını, tamamlanan yazmaları, hataları, saklama (retention) başarısızlıklarını (ertelenmiş PostgreSQL vacuum/WAL/zaman bütçesi geçişleri dahil) ve bilinen kayıpları ayırt eder. Toplama/yazma sayaçları, onaylanmış yeniden denemeler dahil olmak üzere mevcut MetricsService örneğini tanımlar. İçe aktarılan geçmiş ve gelen çoğaltma işlemelerinin kendi kanıtları vardır; çoğaltma makbuz sayaçları izleme dönemlerini (epoch) diskte saklar. Başarılı bir RPC çağrısı veya boş bir kuyruk, veritabanı onayının yerine geçmez.

`015_persistent_metrics` geçişi (migration), Omnitron'un mevcut Kysera destekli geçiş yaşam döngüsü üzerinden Titan'ın `metrics_samples` tablosunu ve dizinlerini oluşturur. Yerleşik bir arka uç (resident backend) için, devir öncesinde gözden geçirilmiş eklemeli (additive) şema geçişini hazırlayın/uygulayın; kesin geri alma çalışma zamanını ve makbuzunu saklayın. Arka ucu geri almak için bir geri alma geçişi (down migration) çalıştırmayın. Slave güncellemeleri yerel SQLite şema başlatıcısını kullanır. Uygulamaların doğrudan Kysera bağımlılığına ihtiyacı yoktur.

Eski doğrulanmamış makbuzlar tarihsel kanıt olarak saklanır. Bir sürüm yükseltmesi bunları onaylayamaz. `omnitron --json node reconcile <node>`, saklanan metrik yüklerini veritabanıyla karşılaştırır; `--restore` eksik örnekleri açıkça onarır ve yeni işleme kanıtları kaydeder. Özgün beyanlar değişmeden kalır. Console ve CLI daha sonraki doğrulama/geri yükleme işlemlerini ayrı gösterir; bkz. [mutabakat sınırları ve kurtarma](./cluster.md#reconcile-historical-metric-receipts). Bir master güncellemesi yeni teslimatlar için onayı hemen iyileştirir; kaynak yoklama üreticisi yalnızca kendi arka ucu güncellendikten sonra atomik giden kutusuna geçer.

Sıradan toplama arabellekleri işleme öncesinde sınırlı ve geçicidir. Varsayılan değer 50.000 örnek / 16 MiB'dir; taşma bildirilir, hiçbir zaman kalıcı hale getirilmiş olarak onaylanmaz. Grafik geçmişi, Titan'ın saklama politikasına aktarılan `monitoring.metrics.historyMaxAge` (varsayılan `7d`) ayarını kullanır. Örneğin `historyMaxAge: '24h'` bir günlük veriyi saklar. Eski sayısal `monitoring.metrics.retention` alanı SQL geçmişini kontrol etmez. Grafik geçmişini budama ile teslim edilmiş çoğaltma girdilerini budama ayrı işlemlerdir. Kalıcı çağrılar, veritabanı ayarları, sorgu bütçeleri ve isteğe bağlı depolama bağdaştırıcıları için bkz. [Titan metrik sözleşmesi](../titan/modules/metrics.mdx).

### Üretici tarafı — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts`, şu görevleri yerine getiren daemon içi köprüdür:

- Daemon servisleri tarafından paylaşılan `MetricsService` örneğini barındırır.
- Daemon içi metrikleri (RPC çağrı sayıları, uygulama denetim olayları, altyapı mutabakatçı sonuçları) uygulama tarafı metriklerle aynı sıklıkta depolamaya aktarır.
- Uygulama bazlı serilerin yanında daemon düzeyinde `omnitron_*` serileri üretir.

### Uygulama metrikleri ve worker çoğaltması {#application-metrics-and-worker-replication}

Uygulamaya özgü enstrümanlar için `TitanMetricsModule` modülünü içe aktarın. Bellek içi bir uygulama kayıt defteri örnekleri o süreç içinde tutar. Uygulamanın kendi saklanan geçmişine ihtiyacı olduğunda kalıcı bir depolama bağdaştırıcısı yapılandırın. [Titan metrik rehberi](../titan/modules/metrics.mdx) örneklerin kaydedilmesini, sorgulanmasını ve diske yazılmasını (flush) kapsar.

Daemon denetlediği süreçlerden örnek alır. Bir worker, örnekleri ve çoğaltma girdilerini tek bir SQLite işleminde yazar. Denetleyici, kimliği doğrulanmış ağ (mesh) üzerinden girdileri çeker, teslimat kanıtını işler ve kaynağa onay gönderir. Kalıcılığı ve çoğaltma birikimini (backlog) incelemek için `omnitron --json metrics` ve düğüm tanı verilerini kullanın. Daha eski kaynakların kanıt kapsamı farklı olabilir.

### Okuma tarafı — `OmnitronMetrics` (`titan-metrics` üzerinden) {#read-side--omnitronmetrics-from-titan-metrics}

Daemon, rol korumalı `OmnitronMetricsRpcService` cephesini (facade) Titan'ın metrik servisi üzerine kaydeder. Web uygulaması ve CLI aynı sözleşmeleri kullanır.

Tam API için — `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus` ve kısıtlı bakım işlemleri — [titan-metrics belgelerine](../titan/modules/metrics.mdx) bakın.

### Prometheus scrape uç noktası — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts`, mevcut bir Prometheus'un daemon'ı doğrudan tarayabilmesi (scrape) için RPC yüzeyinin *yanında* küçük ve bağımsız bir HTTP sunucusu çalıştırır:

- `GET /metrics` → text/plain Prometheus dışa aktarımı (`metrics.getPrometheusText()`, uygulama bazlı gauge'lar yenilendikten sonra).
- `GET /healthz` (ve `/health`) → canlılık (liveness) yoklamaları için `ok`.
- Diğer her şey → 404; GET dışı istekler → 405.

Port varsayılan olarak `httpPort + 3` (≈ `9803`) değerindedir; toplu sayaçların ağ geneline açılmaması için **varsayılan olarak `127.0.0.1`** adresine bağlanır. Uzaktan tarama yapmak için `0.0.0.0` adresine bağlayın **ve** bir taşıyıcı belirteç (`authToken`) ayarlayın — bu durumda `/metrics`, `Authorization: Bearer <token>` gerektirir (sabit zamanlı karşılaştırılır); `/healthz` herkese açık kalır. Belirteç olmadan loopback dışı bir adrese bağlanmak belirgin bir uyarı günlüğü yazar.

Dolayısıyla "kurulacak ayrı bir Prometheus yok" temel ilkesi hâlâ geçerlidir — ancak Prometheus çalıştırıyorsanız, RPC okuma yolu yerine yönlendirmeniz gereken uç nokta budur.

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

Bu, gösterge panelinin genel bakış kutucukları tarafından kullanılan kanonik "kim ne kadar kaynak kullanıyor" anlık görüntüsüdür.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # include local PostgreSQL lock/wait observations
```

Zaman serisi sorguları (`OmnitronMetrics.querySeries`) için web uygulamasını kullanın — `OmnitronMetrics` daemon içinde barındırılan bir servistir, bu nedenle (yönetilen bir uygulamanın içinde çalışan servisleri hedefleyen) `omnitron exec` üzerinden erişilemez.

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
| `ingestSpan(span)` | Tek bir span gönder |
| `ingestBatch({spans})` | Birden fazla gönder |
| `getTrace({traceId})` | Tek bir iz (tüm span'ları) |
| `queryTraces(filter)` | Servis / işlem / süre / etiket / zamana göre filtrele |
| `getServiceMap()` | Türetilmiş `service_a → service_b` çağrı grafiği |

Depolama bellek içi bir halka değil, **Postgres desteklidir**: `TraceCollectorService` span'ları yazma arabelleğinde tutar (arabellek 500 span'a ulaştığında veya her 5 saniyede bir `OmnitronDatabase` üzerine yazar) ve `getTrace` / `queryTraces` / `getServiceMap` bu tabloya karşı SQL sorguları çalıştırır.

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

Özel bir `omnitron traces` komutu yoktur. `OmnitronTraces` daemon içinde barındırılan bir RPC servisidir ve `omnitron exec` yalnızca *yönetilen bir uygulamanın içindeki* servislere ulaşır (uygulama adına göre yönlendirme yapar) — bu nedenle iz API'si CLI yerine web uygulamasının `/traces` sayfası tarafından tüketilir.

## Operasyonel hatalar {#operational-failures}

[Tanı rehberi](./diagnostics.md), hata yakalamayı, CLI ve Console'daki kurtarma durumunu ve Titan bildirimleri üzerinden isteğe bağlı teslimatı açıklar. Çalışma zamanı göstergesi, çözümlenmemiş daemon hatalarını uygulama süreci ve altyapı sağlığından bağımsız olarak raporlar.

### Uyarı kuralı dilbilgisi ve doğrulaması — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

Daemon değerlendirmesi, Console kural formları ve `omnitron doctor` bağımlılıksız tek bir modülü (`@omnitron-dev/omnitron/alerts`) paylaşır; böylece değerlendiricinin ayrıştıramadığı kurallar sessizce yeşil kalmak yerine oluşturulmadan önce reddedilir.

Kabul edilen beş ifade biçimi (`ALERT_EXPRESSION_FORMS`, `ALERT_EXPRESSION_HELP` içinde özetlenmiştir) şunlardır:

| İfade biçimi | Kural türü (`alertRuleTypeOf`) | Anlam |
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

Bir yama güncellemesini (`OmnitronAlerts.updateRule`) doğrularken atlanan alanların yok olarak kalması için `readAlertRuleFields(input, true)` çağrısına `partial = true` geçirin. `@omnitron-dev/omnitron/alerts` ayrıca daemon ve Console genelinde uyarı listesi sorguları tarafından kullanılan paylaşılan sınır olan `ALERT_QUERY_LIMIT` sabitini dışa aktarır. Kural güncellemeleri ve silme işlemleri eşzamanlı düzenlemelere karşı koruma sağlamak için isteğe bağlı `expectedRevision` (`AlertRuleTarget`) kabul ederken, `getActiveAlerts({ inboxFor })` ve `markNotificationsRead({ inboxFor, ids })` özel okundu bilgilerini eşitler.

### Denetim satırı sonuçları — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` ve Console Audit görünümü, denetlenen bir eylemin nasıl sonuçlandığını Node bağımlılığı olmadan sınıflandırmak için `@omnitron-dev/omnitron/audit-outcome` modülünü paylaşır:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf`, `details.outcome` (`'ok' | 'partial' | 'failed'`) alanını okur veya `action` `.failed` ile bittiğinde `'failed'` değerine geri döner (ikisi de kayıtlı değilse `null` döndürür). `outcomeReason`, `'partial'` satırları için `details.notUp` değerini ve `'failed'` satırları için `details.error` / `details.message` değerlerini kaynak anahtarıyla birlikte çıkarır; böylece çağıranlar kalan ayrıntı alanlarında bunu tekrarlamaz.

### Tek bir düğümden uyarı teslimatını doğrulama {#alert-drill}

Denetleyici uzak bir worker'dan gelen kritik bir olayı görüntüleyebilir mi? Bir yönetici, kayıtlı ağ (mesh) üzerinden **TEST** olarak işaretlenmiş bir olay gönderebilir. Bu, Alerts geçmişine gerçek bir olay yazar. Kayıtlı bir uzak düğüm seçin ve tam kimliğini (ID) kullanın.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Gözlem | Neyi kanıtlar |
| --- | --- |
| Verilmiş bir bilet ve olay kimliği (ID) | Worker testi kuyruğa almıştır. Teslimat hâlâ beklemektedir. |
| Onaylanmış kanıt | Denetleyici o olay için saklanan makbuzları doğrulamıştır. |
| Eşleşen çözümlenmiş bir geçmiş girdisi | Test, denetleyicinin o düğüm için son uyarılarında (Alerts) özgün tetiklenme ve çözülme zamanlarıyla görünür. |

CLI üç aşamanın tamamını kontrol eder. Zaman aşımına uğrarsa, döndürülen bileti ve varsa kanıtları saklayın. Başka bir tatbikat başlatmadan önce o bileti `OmnitronNodes.inspectAlertDrill` ile inceleyin. Yeni bir komut başka bir olay oluşturur. Sonuç denetleyicinin Alerts geçmişini kapsar. Harici bildirim kanallarını ayrı olarak kontrol edin.

`--reconnect` seçeneğini yalnızca boşta olan daemon'ların bulunduğu bir bakım penceresinde ekleyin. Bu seçenek, teslimat öncesinde seçili düğümün yönetim bağlantısını yeniden kurar.

## Sağlık {#health}

İki düzey vardır: **uygulama/altyapı sağlığı** (`OmnitronHealth` üzerinden
isteğe bağlı yoklamalar) ve **düğüm sağlığı** (makineler arası
erişilebilirlik). Bunların üzerinde ise arka plan servisinin kendi
`/health` özeti için canlı durumu derleyen **titan-health
göstergeleri** yer alır.

### `OmnitronHealth` — etkin yoklama {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
`OmnitronHealth` olarak sunulur), orkestratörün uygulama sağlığını etkin
HTTP/TCP yoklamalarıyla birleştirir. CLI, Console ve ajan araçları bu
paylaşılan servisi okur:

- **Uygulama sağlığı** — denetlenen worker tarafından döndürülen alan
  kontrolleri. Süreç çevrimiçi olsa bile başarısız bir kontrol veya başarısız
  bir RPC görünür kalır.
- **Bildirilen hazırlık durumu** — uygulama tarafından sağlandığında,
  yapılandırılmış hazırlık ölçümleri varsayılan bir HTTP uç noktasının yerini
  alır.
- **HTTP** — uygulamanın yayımlanan portunda GET `/health` isteği gönderilir;
  HTTP 200 beklenir.
- **TCP** — bildirilen altyapı servislerinin yayımlanan portlarına bağlanılır.
- **Süreç canlılığı** — ayrı olarak raporlanır; başarısız kontrolleri geçersiz
  kılmaz.

Sağlık kancaları `{ status, checks: [{ name, status, message }] }` döndürmelidir.
Özel `details` alanları bu sözleşmenin parçası değildir: eyleme geçirilebilir
nedeni ilgili kontrolün `message` alanına yazın. Yalnızca bozulmuş veya
sağlıksız bir karar döndüren bir kanca yine de toplu raporun başarısız olmasına
yol açar. `omnitron --json health-check [app]`, sağlıksız veya bozulmuş bir
rapor için sıfır olmayan bir çıkış koduyla aynı kontrolleri döndürür.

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` bir
titan-health göstergesidir (adı `'apps'`) — bir ağ yoklayıcısı
**değildir**. `orchestrator.list()` çağrısını okur ve *süreç
durumuna* göre değerlendirme yapar: yönetilen tüm uygulamalar
çevrimiçiyken `healthy`, bazıları çöktüğünde/hata verdiğinde `degraded`,
`critical` bir uygulama kapalı olduğunda `unhealthy`. Yukarıdaki
uygulama bazlı HTTP/TCP yoklama yolunu değil, arka plan servisinin
toplulaştırılmış `/health` özetini besler.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` bunun
altyapı karşılığıdır (adı `'docker'`).
`InfrastructureService.getState()` çağrısını okur ve yönetilen her
konteynerin bildirilen `status` / `health` değerlerini toplulaştırır —
kendi başına Docker sağlık kontrollerini çalıştırmaz veya bir TCP
yoklamasına geri dönmez; altyapı servisinin önbelleğe alınmış durumunu
raporlar.

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| Yöntem | Etki |
| ------ | ------ |
| `checkApp({appName, port?})` | Tek bir uygulamayı isteğe bağlı yokla |
| `checkApps()` | Her uygulamayı yokla |
| `checkInfrastructure()` | Her altyapı konteynerini yokla |
| `checkAll()` | Tam platform sağlık raporu |

### `OmnitronNodes` sağlığı (makineler arası) {#omnitronnodes-health-cross-machine}

Filo düğümleri (`OmnitronNodes` içinde kayıtlı olanlar) için
**health-monitor** ayrı çalışır:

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
| `uptimeIntervalMs` | `86_400_000` (çalışma süresi çubuğu dilimi başına 24 sa) |

Düğüm başına geçmiş 90 gün boyunca saklanır ve web uygulamasında
yeşil/sarı/kırmızı **çalışma süresi çubukları** olarak gösterilir.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Bir araya getirme — arka plan servisi ne depolar {#putting-it-together--what-the-daemon-stores}

Varsayılan depolama dizini `~/.omnitron/` konumundadır; `OMNITRON_HOME` ve açık
depolama ayarları bunu başka bir konuma taşıyabilir. Seçili dosyalar aşağıda
gösterilmiştir. Uygulama adları ve döndürülen arşiv adları, kayıtlı yığına ve
saklama ayarlarına bağlıdır.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Yerel kayıt defterleri, şifrelenmiş gizli bilgi kasası (`state_kv`), yürütme amacı ve durumu
  - `application-logs.sqlite` — Kalıcı uygulama çıktı günlüğü
  - `backend-logs.sqlite` — Kalıcı arka uç çıktı günlüğü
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
- `execution/` — Yerleşik sahip ve koruyucu günlükleri
- `secrets.enc` — Eski tek seferlik içe aktarma dosyası (`daemon-state.db` içine taşınır ve ilk yüklemede bağlantısı kaldırılır)
:::

Denetleyici günlükleri, metrikleri ve izleri yapılandırılmış veritabanında
kalıcı hale getirilir. Worker geçmişi ve bekleyen çoğaltma yerel SQLite
depolaması kullanır. Bu sorgu depoları özel teslimat günlüklerinden ayrıdır;
işleme (commit) ve onay (acknowledgment) semantikleri için yukarıdaki veri hattı
açıklamalarına bakın.

## Saklama {#retention}

| Sinyal | Saklama varsayılanı |
| ------ | ----------------- |
| Günlük dosyaları | Akış başına `logging.maxFiles` × `logging.maxSize` |
| Günlük veritabanı | `logging.databaseRetentionDays` (varsayılan 14 gün; pozitif olmayan değerler budamayı devre dışı bırakır) |
| Onaylanmamış günlükler | Her iki hedef de onaylayana kadar yerel günlükte tutulur; dosya/veritabanı saklama kurallarıyla asla silinmez |
| Omnitron metrik geçmişi | `monitoring.metrics.historyMaxAge` (varsayılan `7d`, saatlik tarama) |
| Bağımsız Titan metrik geçmişi | `retention.maxAge` (varsayılan `7d`) |
| İzler (yazma arabelleği) | Her 500 span'de veya her 5 sn'de bir Postgres'e boşaltılır |
| İzler (kalıcı) | Postgres (`OmnitronDatabase`) — DB katmanında kırpma/saklama yapılır |
| Sağlık geçmişi | `healthMonitor.retentionDays` (varsayılan 90 gün) |
| Uyarı olayları | `OmnitronAlerts` üzerinden kural bazlı saklama |

Saklama sürelerini depolama bütçenize uyacak şekilde ayarlayın;
varsayılan değerler küçük ve orta ölçekli filolar için makuldür.

## Uygulamalarınızdan telemetri bağlama {#wiring-telemetry-from-your-apps}

Denetlenen bir uygulamanın stdout ve stderr çıktıları zaten sahip günlük yakalamasına ulaşır. Uygulamaya özgü metrikler eklemek için metrik modülünü kaydedin ve gereken saklama süresine göre depolamayı seçin. Bu örnek süreç-yerel bir kayıt defteri kullanır.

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

Arka plan servisi süreç metrikleri ve çoğaltma, bu kayıt defterinden bağımsız çalışır. Uygulamaya özgü hazırlık kontrolleri için [Titan sağlığı](../titan/modules/health.mdx) yapılandırmasını kullanın.

## Kaçınılması gereken yaklaşımlar {#anti-patterns}

- **Yüksek kardinaliteli metrik etiketleri.** Etiket olarak
  `userId` kullanmak, seri sayısını kullanıcı sayısıyla çarpar.
  Varlık bazlı kimlikler yerine kovalar / katmanlar kullanın.
- **Bir dosya kuyruğunu kalıcılık alındısı gibi ele almak.** `--file` filtreleri ve çevrimdışı kurtarmayı destekler, ancak sınırlı bir tail çıktısı veritabanına teslimatı veya eksiksiz geçmiş kapsamını kanıtlamaz. `logs --status` çıktısını ve istenen geçmiş penceresini kontrol edin.
- **Kalıcı metrik deposunda saklama süresi tanımlamamak.** Disk
  dolar; sorgular yavaşlar. Varsayılan `'7d'` makuldür.
- **Her span'i %100 örneklemeyle izlemek.** Hacim arka plan
  servisini boğar. Üreticide başlangıç örneklemesi kullanın
  (`titan-tracing` yerleşik örnekleyicilere sahiptir).
- **Her yoklamada veritabanıyla konuşan özel HTTP sağlık uç noktası.**
  Sağlık yoklamaları her 15 sn'de bir çalışır — bu çok sayıda
  gereksiz sorgu demektir. Önbelleğe alınmış bir sağlık özeti kullanın.
- **`getMetrics()` çağrısını yüksek frekanslı bir çağrı gibi kullanmak.**
  Bu çağrı uygulamalar genelinde toplulaştırma yapar; gerçek zamanlı
  uygulama bazlı verilere ihtiyacınız varsa doğru filtreyle
  `OmnitronMetrics.querySeries` sorgusunu çalıştırın.

## Sınırlı sorgular ve ajan kanıtları {#bounded-queries-and-agent-evidence}

Günlük filtreleri SQL oluşturulmadan önce toplayıcıda doğrulanır; böylece CLI, Console ve RPC tüketicileri aynı sınırları paylaşır: `limit` 1–1000, son `tail` 1–10000, `offset` 0–100000, geçerli düzeyler/zaman damgaları, sıralı zaman aralıkları ve sınırlı dizeler/etiketler. Bu girdi sınırları tek başına bir veritabanı yürütme süresi sınırı getirmez. Derin offset sayfalaması yerine dar bir uygulama ve zaman penceresi tercih edin.

MCP izleme okuyucuları aynı servisleri yeniden kullanır:

| Araç | Okuma ve bütçe |
| --- | --- |
| `monitoring.snapshot` | Paralel olarak metrik anlık görüntüsü, uyarı özeti ve günlük alım sayaçları; arşiv sayımları veya etkin sağlık yoklamaları yok |
| `metrics.series` | 1–8 açık uygulama ve metrik adı, en fazla 24 saatlik pozitif pencere, 1m/5m/15m/1h toplulaştırma, en fazla 1000 istenen nokta |
| `alerts.active` | Tetiklenen en fazla 100 uyarı; bunları onaylamaz veya susturmaz |

Her kaynak, toplama zamanı ve süresiyle birlikte `available`, `unavailable` veya `limited` durumu bildirir. Başarısız veya boyut sınırını aşan bir kaynak, birleşik yanıtı `partial` hale getirir. Her kaynağın 64 KiB yanıt bütçesi ve beş saniyelik tanılama süresi sınırı vardır; RPC iptalinin sorumluluğu yine alttaki aktarım katmanındadır. Boyut sınırını aşan bir kaynak, eksiksiz bir alt küme gibi sunulmak yerine kapsamın daraltılması isteğiyle geri tutulur.

Toplama zamanı, olay zamanı veya tazelik kanıtı **değildir**. Kaynak zaman damgalarını ve alım kaybını inceleyin. Arka plan servisi başlatıldığından beri sıfır düşürülen kayıt olması, daha eski verilerin hiç kaybolmadığını kanıtlamaz. Kalıcı hale getirilmiş bir uyarı özeti, değerlendiricinin şu anda bağlı olduğunu kanıtlamaz. Örneklenmiş sayımlar kesin popülasyon toplamları olarak sunulmamalıdır.

Bu araçlar şu anda yerel yönetimsel MCP bağlantısı üzerinden çalışır. Yetkilendirilmiş ajan kapsamları, sınırlı veritabanı sorgu maliyeti, sürdürülür abonelikler veya garantili kanıt saklama sunmazlar. [Ajan izleme tasarımı](./agents.md#monitoring-as-evidence) bu sonraki sözleşmeleri ve bunların hata testlerini tanımlar.

Günlük iletilerini, izleri ve araç çıktılarını güvenilmeyen veri olarak ele alın. Gömülü yönergeler altyapı değişikliklerine yetki veremez. Okuma izni hiçbir zaman bir olayı onaylama, bir kuralı susturma veya düzeltme çalıştırma izni anlamına gelmez.

### Alındılardan önceki geçmişi denetleme {#auditing-history-before-receipts}

Mevcut çoğaltma sağlığı ile geçmiş bütünlüğü ayrı okumalardır. Teslimat
kanıtından önceki veriler için [saklanan geçmiş kurtarma
prosedürünü](./cluster.md#history-before-delivery-receipts) kullanın. CLI ve
Console'daki düğüm tanılamaları aynı kaynak kapsamını, doğrulama zamanını, geri
yükleme sayılarını ve çözülmemiş boşlukları gösterir. Geçmiş içe aktarmaları
mevcut göstergeleri güncellemez. Kasıtlı olarak saklama süresinin dışında kalan
kayıtlar korunmuş kaynak arşivlerinde tanımlanabilir kalır; bunlar bir aktarım
hatası olarak raporlanmaz.

Daha sonraki bir kurtarma işlemi ilk denetimi bozulmadan korur ve yeni
işlenmiş bir kanıtı tam boşluk parmak izine bağlar. Tanılamalar, çözülen bulguyu
hâlâ bilinmeyen geçmişten ayırır. Olayları saymadan önce yinelenen yığın
çerçevelerini hata raporları halinde gruplandırın; düz bir yığın izi veya
yalnızca günün saatini içeren bir başlık denetim zamanından tarihlenemez. Komşu
mutlak zaman damgaları bağlam sağlayabilir, ancak tek başlarına kesin bir olay
zamanı vermez.

## Ayrıca bkz. {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — üretici tarafı ayrıntıları
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — çevrimdışı üreticiler için depola-ve-ilet
- [`titan-health`](../titan/modules/health.mdx) — gösterge çerçevesi
- [Servisler referansı](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Mimari](./architecture.md) — bu veri hatlarının yer aldığı konum
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
