---
sidebar_position: 10
id: "tr/omnitron/observability"
slug: "/tr/docs/omnitron/observability"
title: "Gözlemlenebilirlik"
description: "Günlüklerin, metriklerin, izlerin ve sağlık sinyallerinin Omnitron üzerinden nasıl aktığı."
locale: "tr"
canonicalId: "omnitron/observability"
canonicalSha256: "6dfb73d10cad112c"
---

# Gözlemlenebilirlik {#observability}

Denetlenen uygulamalar Titan ve Omnitron üzerinden günlük, metrik, iz ve sağlık sinyalleri üretebilir. Kullanılabilir sinyaller; uygulama modüllerine, enstrümantasyona ve yapılandırılmış depolamaya bağlıdır. Çalışan bir daemon, tam enstrümantasyon bulunduğu anlamına gelmez. Temel kurulum ayrı bir Prometheus, Loki veya Tempo dağıtımı gerektirmez.

Bu sayfa söz konusu veri hatlarını uçtan uca açıklar; böylece bir sorun çıktığında
hangi ayarı değiştireceğinizi ve hangi depolama alanını inceleyeceğinizi
bilirsiniz.

`apps/omnitron/src/{observability,monitoring,services}/` dizinlerine göre doğrulanmıştır.

## Dört veri hattı {#the-four-pipelines}

| Sinyal | Sorumlu | Depolama | Sunum |
| ------ | ------- | -------- | ----- |
| **Günlükler** | Titan PM yakalama + `LogManager` + `LogCollectorService` | Özel SQLite teslimat günlükleri; uygulama bazlı dosyalar; PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metrikler** | `MetricsBridge`, Titan depolama ve `OmnitronSync` | Denetleyicilerde PostgreSQL, worker'larda SQLite geçmişi ve giden kutusu | CLI ve Console, `OmnitronMetrics` üzerinden sorgular |
| **İzler** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), yazma arabelleğiyle | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Sağlık** | `OmnitronHealth` (uygulama/altyapı probları) + `OmnitronNodes` sağlık izleyicisi (filo) | durum deposu / düğüm geçmişinde kayan pencere | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM, bir havuz tarafından değiştirilen worker'lar da dahil olmak üzere, hazırlık aşamasından önce çıktı yakalamayı kurar. Başlatmadan EOF'a kadar her veri yolunu (pipe) tek bir UTF-8 okuyucu yönetir. Başarısız bir başlatma durumunda çıktının depolamaya ulaşması için bir `WorkerHandle` nesnesinin var olması gerekmez. Farklı süreç örneklerinden gelen stdout ve stderr ayrı ayrı birleştirilir. Aynı kanonik kayıt dosyaları, veritabanını ve çoğaltmayı besler.

Yerel teslimat dosyaları, yapılandırılmış Omnitron depolama dizini altındaki `data/application-logs.sqlite` ve `data/backend-logs.sqlite` dosyalarıdır. Bunlar `synchronous=FULL` ayarıyla ve özel izinlerle SQLite WAL kullanır. Bekleyen iletiler ve kesinleşmiş kayıtlar süreç değişimini atlatır. Onaylanmamış günlüklere en eskiden başlayarak silme (oldest-first eviction) uygulanmaz. Kurtarma işlemi yalnızca PID'yi değil, yazıcının ana bilgisayar önyükleme (host boot) ve süreç başlangıç kimliğini de denetler. Tamamlanmamış kayıtları düzenli olarak yeniden gözden geçirir; böylece devir sonrasında sonlanan önceki bir backend bu kayıtları bir sonraki yeniden başlatmaya kadar sahipsiz bırakmaz. Özgün yazıcının yaşam döngüsü doğrulanamıyorsa, bu baytlar açık bir tanılama kaydıyla beklemede kalır; bir yazıcı hâlâ bunları birleştiriyor olabileceği sürece kesinleştirilmezler. macOS'ta tüm süreç okuyucuları, önyükleme oturumu UUID'sini ve açıkça UTC olarak yakalanan bir doğum zaman damgasını kullanır. Eski zaman damgaları saat dilimlerini korumazdı: değişen bir gösterim veya karma bir eski/UTC kimliği yazıcının sonlandığını kanıtlamaz. Doğal süreç ölümü veya ana bilgisayar önyüklemesinde doğrulanmış bir değişiklik gözlemlenene kadar tamamlanmamış baytları beklemede kalır. Yakalama mekanizması kendi günlüğüne yazamazsa veri yolu duraklatılır ve aynı çerçeve yeniden denenir. Depolama alanının kullanılabilirliğini izleyin: geri basınç (backpressure), dolu bir veri yoluna yazmaya devam eden bir uygulamayı sonunda engelleyebilir.

Bir veritabanı yanıtı yalnızca kendisini kapsayan işlem (transaction) onaylandıktan (commit) sonra teyit edilir. PostgreSQL onayı `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` ve günlüklü (logged) bir `logs` tablosu gerektirir. Kalıcı SQLite ise `FULL`/`EXTRA` ile WAL veya `EXTRA` ile disk geri alma günlüğü (rollback journal) gerektirir. Bir ikincil (slave) düğümün yerel satırları ve çoğaltma giden kutusu aynı işlemi paylaşır. Yeniden denemeler özgün kimlikleri korur; mevcut bir kimlik altındaki çakışan içerik korunur ve raporlanır, asla üzerine yazılmaz.

Veritabanı ve giden kutusu hataları, boş bir iletiye sahip bir `AggregateError` altındaki bağlantı hataları da dahil olmak üzere, Titan'ın sınırlandırılmış tanılama biçimlendiricisini kullanır. Yaygın kimlik bilgisi biçimleri sansürlenir. Başarısız bir onay, mevcut boşaltma işlemini reddeder ve aynı kayıtları daha sonraki bir yeniden deneme için saklar; sahip onayı veya kapanma sırasında hemen döngüye girmez. CLI alım (ingestion) durumu ve Console aynı okumayı kullanır ve alım, yerel günlük ve sahip günlüğü hatalarını ayrı ayrı gösterir. Daha eski bir backend tarafından bildirilen boş bir hata yine de bir başarısızlıktır ve ayrıntılarının kullanılamadığına dair açık bir bildirimle gösterilir.

Dosya projeksiyonunun kendi onayı vardır. Ekleme yapmadan önce günlük, dosya kimliğini ve özgün ofseti kaydeder. Bir çökmeden sonra eşleşen tam baytlar bir kez kabul edilir; kanıtlanmış kısmi bir ekleme o ofsetten itibaren yeniden oynatılır. İlgisiz veya değiştirilmiş baytlar bir tanılama kaydına yol açar ve bozulmadan bırakılır. Döndürme (rotation) ve sıkıştırma, ekleme işlemleriyle sıraya konur. Dosya saklama politikası, `maxSize`/`maxFiles` ayarlarına göre onaylanmış geçmiş arşivleri silebilir; bekleyen teslimat kayıtlarını silmez.

### Zaman ve çok satırlı iletiler {#time-and-multiline-messages}

- Yapılandırılmış bir ileti kendisine verilen zaman damgasını korur. PostgreSQL mikrosaniyeleri saklar; özgün zaman damgası yakalama üst verilerinde de korunur. Sıralama asla kesirli saniye üretmez. Yakalama sırası ve kararlı kimlikler olay zamanından ayrıdır.
- Yapılandırılmamış iletiler, üst sürecin veri yolundan ilk okuduğu zamanı taşır. Bu yakalama zamanıdır; alt sürecin metni ne zaman ürettiğinin kanıtı değildir. Kayıt ayrıntısı zamanı `reported`, `captured`, `inferred` veya eski `observed` olarak tanımlar.
- JSON satırları açık sınırlar tanımlar. Girintili devam satırları ve bitişik yapılandırılmamış stderr çıktıları, bir sonraki yapılandırılmış sınıra veya 100 ms boşta kalma süresine kadar süreç/akış başına birleştirilir. Rastgele düz metin çıktılarının evrensel bir ileti sınırı protokolü yoktur; uygulama tarafından tanımlanan kesin sınırlar için yeni satırla ayrılmış yapılandırılmış JSON kullanın.
- Bekleyen çok satırlı bir kayıt, kabul edilmiş sayılmadan önce günlüğe yazılır. Kesintiye uğrayan bir sahip bu baytları kurtarılabilir durumda bırakır. 256 KiB üzerindeki fiziksel satırlar bağlantılı parçalar kullanır; boyut sınırını aşan çok satırlı kayıtlar bir devam referansı tutar. Parça sınırları atılan metin değil, açık üst veridir.
- Yalnızca günün saatini içeren süslü başlıklar tarih çıkarımı gerektirir. Tarihsiz geçmiş çıktılar belirsiz kalır; bu uygulama eski dosyalar için geriye dönük zaman damgaları uydurmaz.

### Dosyalar ve başlangıç hataları {#files-and-startup-failures}

Bağımsız uygulamalar `logs/{app}/app.log` dosyasına yazar; proje uygulamaları `projects/{project}/{stack}/logs/{app}/app.log` dosyasına yazar. Error ve fatal kayıtları ayrıca `error.log` dosyasına da gider. JSON dosyaları `_omnitron` yakalama üst verilerini içerir. Daemon `logs/omnitron.log` dosyasına yazar. Varsayılanlar `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true` olarak kalır; uygulama bazlı geçersiz kılmalar `observability.logging` kullanır.

Yerel giriş korumaları (native entry guards), Titan kullanılabilir olmadan önceki içe aktarma ve başlatma işlemlerini kapsar. Stderr'e UTC zamanı, kimlik, bileşen ve yığın izi içeren tek bir yapılandırılmış hata raporunu eşzamanlı olarak yazarlar ve `$OMNITRON_HOME/data/startup-failures` altında özel bir kaynak dosya saklarlar. Bir sonraki çalışan backend, bu dosyaları atomik bir içe aktarma denetim noktasıyla kalıcı günlüğü üzerinden içe aktarır. Tekrarlanan başlangıçlar satırı çoğaltmaz. Bu kaynak dosyaları kanıt olarak saklayın; bir depolama hatası yine de stderr'i kullanılabilir son hedef olarak bırakabilir.

Bellek içi kuyruk (tail) sınırlandırılmış bir kolaylık görünümüdür. Veritabanı geçmişi, kalıcı bekleyen teslimat ve döndürülmüş dosyalar farklı saklama ve erişilebilirlik kurallarına sahiptir; dolu bir canlı pencere, başka kayıtların bulunmadığının kanıtı değildir.

`LogManager.dispose()` sırasındaki dosya projeksiyonunun varsayılan olarak beş saniyelik
bir süresi vardır ve bu süre `LogManagerConfig.shutdownProjectionTimeoutMs` üzerinden
yapılandırılabilir. Günlük kapanmadan önce işlenmekte olan kayıt tamamlanır; süre
dolduğunda bir sonraki kayıt ertelenir. Bu mekanizma, takılı kalmış bir işletim sistemi
G/Ç çağrısını değil, birikmiş işlerin boşaltılmasını sınırlar. Ertelenen kayıtlar ve
ekleme niyetleri SQLite içinde kalır ve bir sonraki başlatmadan sonra aynı kimlikler ve
ofsetlerle yeniden oynatılır. Eşzamanlı sonlandırma (disposal) çağrıları aynı
tamamlanmayı bekler. Bu sayede büyük bir türetilmiş dosya birikiminin sahip kapanma
onayını süresiz olarak tutması önlenir; yazılmamış kayıtlar atılmaz veya onaylanmış
sayılmaz. Sonlandırma dışındaki açık bir `flush()` çağrısı ise dosya projeksiyonunu
beklemeye devam eder.

### Sahip ve gözetmen günlükleri {#owner-and-supervisor-journals}

Kalıcı yürütme sahibi, arka uç değiştirildiğinde bile worker havuzlarının sahipliğini sürdürür.
Yapılandırılmış stdout çıktısı, worker değiştirme nedenlerini (`max_lifetime`,
`request_count`, `memory_limit`, `memory_warning`) ve süreç çıkışlarını içerir. Yalnızca
stderr'i tutmak, JSON günlükleyicisi tarafından üretilen hatalar da dahil olmak üzere bu olayları kaybetmeye neden olur.

Oluşturulan launchd işleri hem stdout hem de stderr çıktılarını tutar. Kalıcı modda
sahip `$OMNITRON_HOME/execution/owner-service.log` dosyasına, arka uç koruyucusu (guardian)
ise `$OMNITRON_HOME/execution/supervisor.log` dosyasına (geçersiz kılındığında yapılandırılan
yürütme dizininin altına) yazar. Programatik birim oluşturma işlemi ayrı bir
`stdoutLog` ayarlayabilir; aksi takdirde her iki akış da `stderrLog` dosyasını paylaşır.
Atılan, göreli ve kontrol karakteri içeren yollar reddedilir. Oluşturulan systemd birimleri
her iki akışı da açıkça günlüğe (journal) yönlendirir:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Bu yerel gözetmen günlükleri, uygulama günlük arşivinden ve onun saklama politikasından
ayrıdır. Bunlara ana makine günlük saklama politikası veya dosya döndürme (rotation) uygulayın.
Kurulu bir birimi düzenlemek, çalışan bir sürecin dosya tanımlayıcılarını yeniden bağlamaz.
Eski ve yeni tanımları gözden geçirin, orijinal çalışma zamanı ve özel yapılandırmayı
koruyun ve kontrollü bir sahip yeniden başlatması planlayın; bu işlem sahibin uygulamalarını
yeniden başlatır. Yalnızca arka uç devri, sahip günlüklemesini değiştirmez. Eski bir birim
tarafından halihazırda atılmış kayıtlar yeniden oluşturulamaz.

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| Yöntem | Etki |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Girdileri filtreler ve döndürür (not: tam metin filtresi `grep` değil `search`'tür; `limit`/`offset` ile sayfalanır) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Son `tail` girdiyi (varsayılan 100) kronolojik sırada döndürür — gerçek zamana yakın takip için yoklama (polling) yapın |
| `getLogStats()` | Kesin depolanmış sayımlar ve arşiv aralığı; yoklama tabanlı bir sağlık kontrolü değil, analitik bir sorgudur |
| `getIngestionStats()` | Yakalama yeteneği, dayanıklı bekleyen kayıtlar/baytlar, sahip hataları, son onaylanan DB işlemesi (commit) ve son yazma hatası; yoklama için maliyeti düşüktür |

`streamLogs`, bir itme (push) aboneliği yerine yoklama dostu bir "son girdiler"
çağrısıdır. `since`, kendi zaman damgası sınırını içerir; satır kimliğine göre tekilleştirme yapın. Yanıt `tail` ile sınırlıdır; bu nedenle eksiksiz geçmiş zaman aralıklarını veya canlı kuyruktan daha büyük ani artışları incelemek için `queryLogs` kullanın.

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

Console **Logs** ve `omnitron logs --status`, `OmnitronLogs.getIngestionStats()` çıktısının aynı okumasını kullanır. Uzaktan başlatma doğrulaması için yalnızca `service_role` yetkisine sahip `OmnitronLogs.readLocalLaunchLogs(...)` RPC'si, onaylanmış uygulama tanıtıcıları ve bir başlatma zaman penceresiyle kapsamlandırılmış alıcıya yerel `logs` veritabanı satırlarını (`nodeId IS NULL`) sayfalar (ham yerel stdout/stderr dosyalarını okumaz). Durum, bağlı olan arka ucu açıklar; günlük tablosunda uzak bir düğüm seçmek, yerel bir alım sayacını uzak kanıta dönüştürmez. Uzak teslimat yolu için düğüm çoğaltma tanılamalarını inceleyin.

`lastCommitAt`, en yeni olay zaman damgası değil, başarılı bir veritabanı işlemesidir (commit). `journal.pending` teslimat bekleyen kayıtları içerir ve `journal.assembling` hâlâ birleştirilmekte olan iletileri tanımlar. `ownerPending`, gözlemlenen sahip birikmiş iş yüküdür. `lastError`, `ownerError` ve günlük (journal) hataları başarısızlığı açıklar; kullanılamayan veya daha eski bir arka uçtaki sıfır değeri hiçbir zaman kanıt yerine geçmez. Sayaçlar, geçmiş verilerin asla kaybolmadığının kanıtını değil, bu toplayıcının yaşam süresini açıklar.

`capture: legacy-owner`, çalışan sahibin dayanıklı protokole sahip olmadığı anlamına gelir. Yalnızca arka uç güncellemesi, eski kesilmeleri, uçucu olay birikimini veya eksik boru (pipe) zaman damgalarını onaramaz. Sahibi güncellemek onaylı bir uygulama yeniden başlatması gerektirir. Eski bir arka ucu yeni bir sahip ile sessiz bir geri alma (rollback) olarak kullanmayın: tüm günlükleri koruyarak eşleşen bir sahip/arka uç çiftini geri yükleyin.

Eski bir sahibi değiştirmeden önce tam sahip/arka uç sürüm çiftini,
gözetim yapılandırmasını, uygulama envanterini, yeniden başlatma yapılandırmasını ve çevrimiçi
SQLite yedeklerini kaydedin. Adayı ve geri almayı aynı bağımlılık kapanışı (dependency closure) ile hazırlayın.
Uygulamaları durdurmadan önce; adayı, ana makinenin gerçek Node yürütülebilir dosyasını,
ön yükleme (preload) argümanlarını ve arka plan servisinin (daemon) çalışma dizinini kullanarak
yalıtılmış süreçlerde bunların önyükleme (bootstrap) bildirimlerini okuyun. Tek başına bir paket içe aktarma kontrolü,
alt süreç yüklemesini sınamaz. Arka plan servisi çalışma dizinini değiştirdiğinde bile
çerçeve ön yüklemeleri kurulu çalışma zamanından çözümlenmelidir; uygulama tanımları tarafından
görülen dizini koruyun.
Uygulamaları zarif bir şekilde boşaltın (drain), her iki gözetmeni durdurun, sahip ve arka ucu
gözden geçirilmiş tek bir çift olarak değiştirin, ardından kaydedilen envanteri ve izleme durumunu geri yükleyin. Bir sahip
yeniden başlatması mevcut boruları (pipes) ve worker iş parçacıklarını aktaramaz; sıradan arka uç devirleri
kesintisiz olsa bile kontrollü bir uygulama bakım penceresi gerektirir.

Geçişi yalnızca CLI ve Console dayanıklı yakalama bildirdikten, veritabanında
onaylanmış bir işleme (commit) bulunduktan, sahip/günlük hataları olmadıktan ve bekleyen kayıtlar
onaylandıktan sonra kabul edin. Uygulama sağlığını, RPC/çoğaltma ilerlemesini ve değişmez
deney kimliklerini ayrı kontroller olarak doğrulayın. Tek başına çalışan bir süreç yeterli değildir.
Geri alma işlemi, tüm güncel verileri ve teslimat günlüklerini koruyarak kaydedilen sürüm çiftini ve gözetim
yapılandırmasını geri yükler; daha yeni yazmaların üzerine eski bir veritabanı anlık görüntüsü
geri yüklemeyin. Orijinal yakalama kanıtı olmayan geçmiş kayıtlar yükseltmeden sonra da bu
sınırlamayı korur; orijinal zaman damgaları yeniden etiketlenerek
yeniden oluşturulamaz.


Kompakt günlük satırları olay zamanını gösterir; genişletilmiş üst veriler yakalama kimliğini, süreci, akışı, sırayı, tam zaman damgasını ve zaman temelini içerir. CLI JSON çıktısı da aynı üst verileri içerir. `LogEntryDto.timestamp` uyumluluk için epoch milisaniyesi olarak kalır; orijinal kesirli duyarlılığı incelemek için üst verileri kullanın.

## Metrikler {#metrics}

### Akış {#flow}

Daemon, süreç gözlemlerini Titan üzerinden toplar. Worker örnekleri tek bir SQLite işlemi (transaction) içinde yerel geçmişe ve çoğaltma (replication) giden kutusuna (outbox) girer. Denetleyici bekleyen girdileri çeker ve oluşan geçmişi PostgreSQL'e yazar. CLI ve Console aynı depolama tanılamalarını okur. Bkz. [metrik veri akışı](./architecture.md#data-flow--metrics-aggregation).

### Metrik kalıcılığı ve onaylama {#metric-persistence-and-confirmation}

Daemon'ın metrik geçmişi Titan'ın SQL bağdaştırıcılarını kullanır: master düğümlerde PostgreSQL, güncellenmiş slave daemon'larda ise SQLite. Console geçmiş sorguları, CLI tanılamaları ve `metrics-storage` sağlık göstergesi aynı depoya başvurur. İkinci bir salt-yazılır (write-only) metrik tablosu tutulmaz.

- Yerel bir toplama çağrısı bir ölçümü kuyruğa alır. `flush()` seçilen depolamanın kuyruktaki yazma işlemlerini tamamladığını onaylar; `recordDurable()` ise kalıcı bir işleme (commit) makbuzu döndürür veya reddeder.
- Bir slave düğüm, her metriği ve ona ait çoğaltma giden kutusu girdisini atomik olarak işler. Bekleyen kuyruğu daemon değişiminden ve veritabanına yeniden bağlanmalardan etkilenmez.
- Bir master düğüm, alınan metriği ve `sync_ingested` sonucunu atomik olarak işler. Yanıtın kaybolması durumunda aynı kaynak girdisi bekleyen durumda kalır; yeniden oynatma (replay) metriği iki kez yazmadan mevcut sonucu döndürür.
- Orijinal örnek zaman damgaları ve kaynak düğüm etiketleri aktarım sırasında korunur. Her yoklama döngüsü tek bir süreç örnekleyicisi çalıştırır (eşzamanlı yinelenen örnekleyicileri önleyerek) ve canlı Prometheus kayıt defteri, onaylanmamış bekleyen değerler yerine çoğaltma tarafından kesinleştirilmiş örneklerin birebir aynısını sunar; burası geçmiş veritabanı değildir. PostgreSQL saklama (retention) temizliği yavaş yazmalar nedeniyle ertelendiğinde, gecikmiş temizlik işlemi yeniden denemeden önce replika işlemeleri arasındaki yerel yazıcı/iş yükü (backlog) sakin aralıklarını yoklar.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

İlk komut `storage.status` alanını ve Console Metrikler sayfasında gösterilen aynı özet/ayrıntı bilgisini içerir. Hem CLI hem de Console, `MetricsStorageStatus` durumunu `@omnitron-dev/omnitron/metrics-storage-reading` içindeki `metricsStorageReading(status, now?)` aracılığıyla yorumlayarak `{ severity, summary, detail }` döndürür. Kalıcı, geçici (volatile) ve bilinmeyen depolamayı; kuyruktaki örnek/bayt miktarını, tamamlanan yazmaları, hataları, saklama süresi (retention) başarısızlıklarını (ertelenmiş PostgreSQL vacuum/WAL/zaman bütçesi geçişleri dahil), kasıtlı arşiv örneklemeyi (`sampledOut`, `issues` içinde uyarı oluşturmadan `detail` alanına `"<N> periodic readings kept live only by archive policy"` ifadesini ekler) ve bilinen kayıpları (`droppedSamples`) ayırt eder. Toplama/yazma sayaçları, onaylanmış yeniden denemeler dahil olmak üzere geçerli MetricsService örneğini tanımlar. İçe aktarılan geçmiş ve gelen çoğaltma işlemeleri kendi kanıtlarına sahiptir; çoğaltma makbuz sayaçları izleme dönemlerini (tracking epoch) diskte saklar. Başarılı bir RPC çağrısı veya boş bir kuyruk, veritabanı onayının yerine geçmez.

#### Sanal konak (virtual-host) rezerv koruması ve uyarlanabilir arşiv temposu {#virtual-host-reserve-protection}

Sanal `storageRoots` yapılandırılmış yönetilen bir master daemon üzerinde (bkz. [Depolama kökleri ve toplu rezervasyonlar](./infrastructure.md#storage-roots-and-batch-reservations)), DI kapsayıcısı yalın `PostgresMetricsStorage` yerine `ControllerMetricsStorage` bağlar:

- **Yazma öncesi konak (host) rezerv koruması**: Denetleyici bir PostgreSQL metrik yazma veya makbuz işlemi (transaction) başlatmadan önce hem `vm` hem de `backing` depolama köklerini yeniden kontrol eder (değişmemiş politika özeti ve `< 30_000 ms` taze gözlem gerektirir), kesinleşmemiş toplu depolama rezervasyonlarını (`reservedHostBytes`) düşer ve her iki birimde de **her birimin rezervinin `1/16`'sının** üzerinde kalan boşluk (headroom) bulunmasını zorunlu kılar. Birimlerden herhangi biri bu eşik değerinin altına düşerse veya ölçümü eksik ya da süresi dolmuşsa, yazma işlemi PostgreSQL işlemi başlatılmadan ertelenir; otomatik eşik boşaltmaları (flush) zamanlanmış `flushInterval` değerine geri çekilirken saklama taramaları (`cleanup`) çalışmaya devam eder. Arabellek taşması `droppedSamples` sayacını artırır.
- **Histerezisli uyarlanabilir arşiv temposu**: Baskı modunda ihtiyatlı şekilde başlar (yinelenen daemon, uygulama, durum ve Prometheus scrape göstergeleri için `60_000 ms` arşiv temposu), `vm` ve `backing` genelindeki minimum boşluk **`3×` rezerve** ulaştığında tam frekansa geçer (daemon/uygulama/durum göstergeleri için `0 ms`, Prometheus scrape göstergeleri için `5_000 ms`) ve **`2×` rezervin** altına düştüğünde baskı moduna geri döner.
- **Her zaman arşivlenen sinyaller ve canlı tazelik**: Durum değişiklikleri (`app_status`, `app_restarts`, `app_instances`, istek/hata sayaçları), çalışma süresi (uptime) sıfırlamaları, çağıran kimliği (caller ID) içeren örnekler, `recordTyped` ve `recordDurable` her zaman örneklemeyi atlar. Atlanan periyodik gözlemler `sampledOut` sayacını artırır (asla `droppedSamples` sayacını değil) ve bellek içi canlı önbelleği (`10_000` girdi ile sınırlı, `evictApp` ile temizlenir) yenilemeye devam eder; böylece yazma arabelleği doluyken bile `getLatest()` ve `getSnapshot()` güncel kalır.

`015_persistent_metrics` geçişi (migration), Omnitron'un mevcut Kysera destekli geçiş yaşam döngüsü aracılığıyla Titan'ın `metrics_samples` tablosunu ve dizinlerini oluşturur. Yerleşik bir arka uç (resident backend) için, devir teslimden önce gözden geçirilmiş eklemeli (additive) şema geçişini hazırlayın/uygulayın; birebir geri alma çalışma zamanını ve makbuzunu saklayın. Arka ucu geri almak için aşağı yönlü (down) geçiş çalıştırmayın. Slave güncellemeleri yerel SQLite şema başlatıcısını kullanır. Uygulamaların doğrudan Kysera bağımlılığına ihtiyacı yoktur.

Eski doğrulanmamış makbuzlar tarihsel kanıt olarak saklanır. Bir sürüm yükseltmesi bunları onaylayamaz. `omnitron --json node reconcile <node>`, saklanan metrik yüklerini veritabanı ile karşılaştırır; `--restore` eksik örnekleri açıkça onarır ve yeni işleme kanıtları kaydeder. Orijinal beyanlar değişmeden kalır. Console ve CLI sonraki doğrulama/geri yükleme işlemlerini ayrı gösterir; bkz. [uzlaştırma sınırları ve kurtarma](./cluster.md#reconcile-historical-metric-receipts). Master güncellemesi yeni teslimatlar için onaylamayı hemen iyileştirir; kaynak yoklama üreticisi (polling producer) ise yalnızca kendi arka ucu güncellendikten sonra atomik giden kutusuna geçer.

Olağan toplama arabellekleri işlenmeden önce sınırlı ve geçicidir. Varsayılan değer 50.000 örnek / 16 MiB'dir; taşma bildirilir, asla kalıcı hale getirilmiş olarak onaylanmaz. Grafik geçmişi, Titan'ın saklama politikasına aktarılan `monitoring.metrics.historyMaxAge` ayarını (varsayılan `7d`) kullanır. Örneğin, `historyMaxAge: '24h'` bir gün saklar. Eski sayısal `monitoring.metrics.retention` alanı SQL geçmişini kontrol etmez. Grafik geçmişini budama ile teslim edilmiş çoğaltma girdilerini budama ayrı işlemlerdir. Kalıcı çağrılar, veritabanı ayarları, sorgu bütçeleri ve isteğe bağlı depolama bağdaştırıcıları için [Titan metrik sözleşmesine](../titan/modules/metrics.mdx) bakın.

### Üretici tarafı — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts`, daemon içi bir köprü olarak:

- Daemon servisleri tarafından paylaşılan `MetricsService` örneğini barındırır.
- Daemon içi metrikleri (RPC çağrı sayıları, uygulama denetim olayları, altyapı uzlaştırıcı sonuçları) uygulama tarafındaki metriklerle aynı tempoda depolamaya iletir.
- Uygulama bazlı serilerin yanında daemon düzeyinde `omnitron_*` serileri üretir ve uygulama bazlı Prometheus scrape göstergelerini `refreshAppGauges()` içinde zaman damgalı tek bir `recordBatch()` çağrısıyla yayımlar; böylece arşiv yazmaları depolama politikasıyla sınırlı kalırken canlı göstergeler güncel tutulur.

### Uygulama metrikleri ve worker çoğaltması {#application-metrics-and-worker-replication}

Uygulamaya özgü ölçüm araçları için `TitanMetricsModule` modülünü içe aktarın. Bellek içi bir uygulama kayıt defteri örnekleri o süreçte tutar. Uygulamanın kendi saklanan geçmişine ihtiyacı olduğunda kalıcı bir depolama bağdaştırıcısı yapılandırın. [Titan metrik rehberi](../titan/modules/metrics.mdx) örneklerin kaydedilmesi, sorgulanması ve boşaltılmasını (flush) kapsar.

Daemon denetlediği süreçlerden örnek alır. Bir worker, örnekleri ve çoğaltma girdilerini tek bir SQLite işleminde yazar. Denetleyici kimliği doğrulanmış ağ (mesh) üzerinden girdileri çeker, teslimat kanıtını işler ve kaynağa bildirim (ack) gönderir. Kalıcılığı ve çoğaltma iş yükünü incelemek için `omnitron --json metrics` ve düğüm tanılamalarını kullanın. Daha eski kaynakların kanıt kapsamı farklı olabilir.

### Okuma tarafı — `OmnitronMetrics` (`titan-metrics` kaynağından) {#read-side--omnitronmetrics-from-titan-metrics}

Daemon, Titan'ın metrik servisi üzerinde rol korumalı `OmnitronMetricsRpcService` cephesini (facade) kaydeder. Web uygulaması ve CLI aynı sözleşmeleri kullanır.

Tam API için — `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus` ve kısıtlı bakım işlemleri — [titan-metrics belgelerine](../titan/modules/metrics.mdx) bakın.

### Prometheus scrape uç noktası — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts`, RPC yüzeyinin *yanında* küçük, bağımsız bir HTTP sunucusu çalıştırır; böylece mevcut bir Prometheus sunucusu daemon'ı doğrudan tarayabilir (scrape):

- `GET /metrics` → text/plain Prometheus çıktısı (uygulama bazlı göstergeler tek bir toplu işlemde yenilendikten sonra `metrics.getPrometheusText()`). `ControllerMetricsStorage` altında eşzamanlı `/metrics` taramaları canlı çıktıyı taze tutarken, `omnitron_app_*` göstergelerinin arşiv kalıcılığını yeterli boşluk varken en fazla `5 s`'de bir veya disk baskısı altındayken `60 s`'de bir ile sınırlar (durum geçişlerini, yeniden başlatma değişikliklerini ve çalışma süresi sıfırlamalarını ise hemen kaydeder). Bu dışa aktarıcı serileri `acceptsSnapshotMetric` kapsamı dışında da tutulur; dolayısıyla `/metrics` taraması `getLatest()` / `getSnapshot()` içinde süreç canlılığını sahte olarak üretemez veya yenileyemez.
- `GET /healthz` (ve `/health`) → canlılık (liveness) yoklamaları için `ok`.
- Diğer tüm istekler → 404; GET dışı yöntemler → 405.

Omnitron daemon'ı `MetricsServer` bileşenini daemon `config.json` içinde `host` veya `authToken` alanlarını açmadan `httpPort + 3` (≈ `9803`) portu üzerinden **`127.0.0.1`** adresine bağlar — bir daemon'ı uzaktan taramak için `127.0.0.1:<httpPort + 3>` adresine ters vekil (reverse-proxy) veya SSH tüneli kurun. `MetricsServer` bileşenini programatik olarak (`MetricsServerOptions`) örneklendirirken, bir taşıyıcı belirteç (bearer token) ile birlikte `host` (ör. `0.0.0.0`) ayarlayabilirsiniz (`authToken`, `/metrics` üzerinde sabit zamanlı olarak karşılaştırılırken `/healthz` herkese açık kalır; belirteç olmadan loopback dışı bir adrese bağlanmak belirgin bir uyarı günlüğü yazar).

Dolayısıyla "kurulacak ayrı bir Prometheus yok" temel ilkesi hâlâ geçerlidir — ancak Prometheus *çalıştırıyorsanız*, RPC okuma yolu yerine yönlendireceğiniz uç nokta budur.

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

Bu, kontrol panelinin genel bakış kutucukları tarafından kullanılan kanonik "herkes ne kullanıyor" anlık görüntüsüdür.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

`--local-postgres-waits`, veritabanının tümü için `databaseBytes` değerini hesaplamadan önce ilişki boyutlarını (`metrics_samples`, `logs`, `sync_ingested`) ve tekil `metrics_samples` dizin boyutlarını ile tarama sayılarını ölçer; böylece veritabanı genelindeki bir zaman aşımı tablo veya dizin bazındaki ölçümleri asla çöpe atmaz.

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
| `ingestBatch({spans})` | Birden fazla span gönderir |
| `getTrace({traceId})` | Tek bir iz (tüm span'larıyla birlikte) |
| `queryTraces(filter)` | Servis / işlem / süre / etiket / zamana göre filtreler |
| `getServiceMap()` | Türetilmiş `service_a → service_b` çağrı grafiği |

Depolama bellek içi bir halka arabellek değil, **Postgres desteklidir**: `TraceCollectorService` span'ları yazma arabelleğinde toplar (arabellek 500 span'a ulaştığında veya her 5 sn'de bir `OmnitronDatabase`'e boşaltır) ve `getTrace` / `queryTraces` / `getServiceMap` bu tabloya karşı SQL sorguları çalıştırır.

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

Özel bir `omnitron traces` komutu yoktur. `OmnitronTraces` daemon tarafından barındırılan bir RPC servisidir ve `omnitron exec` yalnızca *yönetilen bir uygulama içindeki* servislere ulaşır (uygulama adına göre yönlendirme yapar) — bu nedenle iz API'si CLI yerine web uygulamasının `/traces` sayfası tarafından tüketilir.

## Operasyonel hatalar {#operational-failures}

[Tanılama kılavuzu](./diagnostics.md); hata yakalama, CLI ve Console'daki kurtarma
durumu ve Titan bildirimleri aracılığıyla isteğe bağlı teslimat süreçlerini açıklar.
Çalışma zamanı göstergesi, çözümlenmemiş daemon hatalarını uygulama süreci ve
altyapı sağlığından bağımsız olarak raporlar.

### Uyarı kuralı dilbilgisi ve doğrulaması — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

Daemon değerlendirmesi, Console kural formları ve `omnitron doctor` bağımlılık
içermeyen tek bir modülü (`@omnitron-dev/omnitron/alerts`) paylaşır; böylece
değerlendiricinin ayrıştıramadığı kurallar sessizce yeşil kalmak yerine daha
oluşturulmadan reddedilir.

Kabul edilen beş ifade biçimi (`ALERT_EXPRESSION_FORMS`, özeti
`ALERT_EXPRESSION_HELP` içinde yer alır) şunlardır:

| İfade biçimi | Kural türü (`alertRuleTypeOf`) | Anlamı |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (veya `==`) | `'health'` | Uygulama süreci durum denetimi |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | CPU veya bellek eşiği (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (veya `==`) | `'health'` | Altyapı konteyneri sağlık denetimi |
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
`partial = true` parametresini geçirin. `@omnitron-dev/omnitron/alerts` ayrıca
daemon ve Console genelinde uyarı listesi sorgularının kullandığı ortak sınır
olan `ALERT_QUERY_LIMIT` sabitini de dışa aktarır. Kural güncellemeleri ve
silme işlemleri eşzamanlı düzenlemelere karşı koruma sağlamak için isteğe bağlı
`expectedRevision` (`AlertRuleTarget`) kabul eder; `getActiveAlerts({ inboxFor })`
ve `markNotificationsRead({ inboxFor, ids })` ise özel okundu bilgilerini
senkronize eder.

### Denetim satırı sonuçları — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` ve Console Denetim görünümü, Node bağımlılıkları olmadan bir
denetim eyleminin nasıl sonlandığını sınıflandırmak için
`@omnitron-dev/omnitron/audit-outcome` modülünü paylaşır:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf`, `details.outcome` (`'ok' | 'partial' | 'failed'`) değerini okur veya
`action` `.failed` ile bitiyorsa `'failed'` değerine geri döner (ikisi de
kayıtlı değilse `null` döndürür). `outcomeReason` ise `'partial'` satırlar için
`details.notUp` ve `'failed'` satırlar için `details.error` / `details.message`
değerlerini kaynak anahtarıyla birlikte ayıklar; böylece çağıranlar kalan ayrıntı
alanlarında aynı bilgiyi tekrarlamaz.

### Tek bir düğümden uyarı teslimatını doğrulama {#alert-drill}

Denetleyici, uzak bir çalışandan gelen kritik bir olayı görüntüleyebilir mi? Bir
yönetici, kayıtlı ağ üzerinden işaretlenmiş bir **TEST** olayı gönderebilir.
Bu işlem, Uyarılar geçmişine gerçek bir olay yazar. Kayıtlı bir uzak düğüm
seçin ve tam kimliğini kullanın.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Gözlem | Neyi kanıtlar |
| --- | --- |
| Verilen bir bilet ve olay kimliği | Çalışan testi kuyruğa aldı. Teslimat hâlâ beklemede. |
| Onaylanmış kanıt | Denetleyici, bu olay için saklanan alındıları doğruladı. |
| Eşleşen çözümlenmiş geçmiş kaydı | Test, orijinal tetiklenme ve çözüm zamanlarıyla birlikte denetleyicinin o düğüm için son Uyarılarında görünür. |

CLI her üç aşamayı da kontrol eder. Zaman aşımına uğrarsa döndürülen bileti ve
tüm kanıtları saklayın. Yeni bir tatbikat başlatmadan önce bu bileti
`OmnitronNodes.inspectAlertDrill` ile inceleyin. Yeni bir komut başka bir olay
oluşturur. Sonuç, denetleyicinin Uyarılar geçmişini kapsar. Harici bildirim
kanallarını ayrıca kontrol edin.

`--reconnect` seçeneğini yalnızca daemon'ların boşta olduğu bir bakım
penceresinde ekleyin. Bu seçenek, teslimattan önce seçilen düğümün yönetim
bağlantısını yeniden kurar.

## Sağlık {#health}

İki düzey vardır: **uygulama/altyapı sağlığı** (`OmnitronHealth` üzerinden
isteğe bağlı yoklamalar) ve **düğüm sağlığı** (makineler arası erişilebilirlik).
Bunların üzerinde ise daemon'ın kendi `/health` özeti için canlı durumu toplayan
**titan-health göstergeleri** yer alır.

### `OmnitronHealth` — aktif yoklama {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
`OmnitronHealth` olarak dışa sunulur), orkestratörün uygulama sağlığını aktif
HTTP/TCP yoklamalarıyla birleştirir. CLI, Console ve ajan araçları bu ortak
hizmeti okur:

- **Uygulama sağlığı** — denetlenen çalışan tarafından döndürülen alan
  denetimleri. Süreç çevrimiçi olsa bile başarısız olan bir denetim veya RPC
  görünür kalır.
- **Bildirilen hazırlık durumu** — uygulama tarafından sağlandığında,
  yapılandırılan hazırlık ölçümleri varsayılan bir HTTP uç noktasının yerini alır.
- **HTTP** — uygulamanın yayımlanan bağlantı noktasında GET `/health` isteği
  yapar; HTTP 200 bekler.
- **TCP** — bildirilen altyapı hizmetlerinin yayımlanan bağlantı noktalarına
  bağlanır.
- **Süreç canlılığı** — ayrı olarak raporlanır; başarısız denetimleri geçersiz
  kılmaz.

Sağlık kancaları `{ status, checks: [{ name, status, message }] }` yapısını
döndürmelidir. Özel `details` alanları bu sözleşmenin parçası değildir:
uygulanabilir nedeni bir denetimin `message` alanına yazın. Yalnızca
`degraded` veya `unhealthy` kararı döndüren bir kanca bile toplu raporun
başarısız olmasına neden olur. `omnitron --json health-check [app]` komutu,
`unhealthy` veya `degraded` bir rapor için sıfır olmayan bir çıkış koduyla aynı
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
göstergesidir (adı `'apps'`) — bir ağ yoklayıcısı **değildir**.
`orchestrator.list()` çıktısını okur ve *süreç durumuna* göre derecelendirir:
yönetilen tüm uygulamalar çevrimiçiyse `healthy`, bazıları çökmüş/hatalıysa
`degraded`, `critical` bir uygulama çalışmıyorsa `unhealthy`. Yukarıdaki
uygulama bazlı HTTP/TCP yoklama yolunu değil, daemon'ın toplu `/health` özetini
besler.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` ise altyapı
karşılığıdır (adı `'docker'`). Proje yöneticisinin altyapı sağlık bağlamıyla
bağlanan `check()` yöntemi, `listManagedContainers({ orThrow: true, consoleEvidence: true })`
aracılığıyla Docker'ı aktif olarak sorgular; Docker yanıt vermezse `unhealthy`
olarak başarısız olur ve yönetilen konteynerleri yerel yığın amacına göre
değerlendirir (gerekli, kasıtlı olarak etkin olmayan, emekliye ayrılmış veya
çözümlenmemiş — bkz. [Konteyner durumu ve yığın amacı](./diagnostics.md#container-state-and-stack-intent)).

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| Yöntem | Etkisi |
| ------ | ------ |
| `checkApp({appName, port?})` | Tek bir uygulamayı isteğe bağlı olarak yoklar |
| `checkApps()` | Her uygulamayı yoklar |
| `checkInfrastructure()` | Her altyapı konteynerini yoklar |
| `checkAll()` | Tam platform sağlık raporu |

### `OmnitronNodes` sağlığı (makineler arası) {#omnitronnodes-health-cross-machine}

Filo düğümleri (`OmnitronNodes` içinde kayıtlı olanlar) için **health-monitor**
ayrı olarak çalışır:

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
yeşil/sarı/kırmızı **çalışma süresi çubukları** olarak gösterilir.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Hepsini bir araya getirelim — daemon ne saklar {#putting-it-together--what-the-daemon-stores}

Varsayılan depolama dizini `~/.omnitron/` dizinidir; `OMNITRON_HOME` ve açık
depolama ayarları bu konumu değiştirebilir. Seçili dosyalar aşağıda
gösterilmiştir. Uygulama adları ve döndürülmüş arşiv adları, kayıtlı yığına ve
saklama ayarlarına bağlıdır.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Yerel kayıt defterleri, şifrelenmiş gizli bilgiler kasası (`state_kv`), yürütme amacı ve durumu
  - `application-logs.sqlite` — Kalıcı uygulama çıktısı günlüğü
  - `backend-logs.sqlite` — Kalıcı arka uç çıktısı günlüğü
- `logs/`
  - `omnitron.log` — Arka uç günlüğü
  - `omnitron.error.log` — Arka uç hataları
  - `api/` — Örnek tek başına uygulama
    - `app.log` — Birleştirilmiş uygulama çıktısı
    - `error.log` — Hata çıktısı
    - `app.log.1.gz` — Örnek saklanan arşiv
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — Proje uygulaması günlükleri ve döndürülmüş arşivler
- `execution/` — Yerleşik sahip ve koruyucu günlükleri
- `secrets.enc` — Eski tek seferlik içe aktarma dosyası (`daemon-state.db` içine taşınır ve ilk yüklemede bağlantısı kaldırılır)
:::

Denetleyici günlükleri, metrikleri ve izleri yapılandırılmış veritabanında
kalıcı olarak saklanır. Çalışan geçmişi ve bekleyen çoğaltma işlemleri yerel
SQLite depolaması kullanır. Bu sorgu depoları özel teslimat günlüklerinden
ayrıdır; işleme ve onaylama semantiği için yukarıdaki ardışık düzen
açıklamalarına bakın.

## Saklama süresi {#retention}

| Sinyal | Saklama varsayılanı |
| ------ | ------------------- |
| Günlük dosyaları | Akış başına `logging.maxFiles` × `logging.maxSize` |
| Günlük veritabanı | `logging.databaseRetentionDays` (varsayılan 14 gün; pozitif olmayan değer temizlemeyi devre dışı bırakır) |
| Onaylanmamış günlükler | Her iki hedef de onaylayana kadar yerel günlükte tutulur; dosya/veritabanı saklama süresi tarafından asla silinmez |
| Omnitron metrik geçmişi | `monitoring.metrics.historyMaxAge` (varsayılan `7d`, saatlik tarama) |
| Tek başına Titan metrik geçmişi | `retention.maxAge` (varsayılan `7d`) |
| İzler (yazma arabelleği) | 500 span'de bir veya her 5 saniyede bir Postgres'e yazılır |
| İzler (kalıcı) | Postgres (`OmnitronDatabase`) — DB katmanında kırpın/saklayın |
| Sağlık geçmişi | `healthMonitor.retentionDays` (varsayılan 90 gün) |
| Uyarı olayları | `OmnitronAlerts` kural başına saklama süresinden alınır |

Saklama süresini depolama bütçenize uyacak şekilde ayarlayın; varsayılanlar
küçük ve orta ölçekli filolar için uygundur.

### Telemetri geçmişini sıfırlama {#resetting-telemetry-history}

Denetleyici telemetri tabloları büyüdüğünde veya şiştiğinde `omnitron doctor`,
hem `public.logs` hem de `public.metrics_samples` tablolarındaki en eski saklanan
satırı denetler ve yöneticileri gözden geçirilmiş bir sıfırlama işlemine
yönlendirir. Yöneticiler [`omnitron telemetry reset`](./cli.md#telemetry-reset),
Console'daki [Metrikler](./console.md#metrics) ve [Günlükler](./console.md#logs)
sayfalarındaki **Geçmişi sıfırla** eylemi ya da `OmnitronTelemetry` RPC hizmeti
(`previewReset`, `resetHistory`, `resetReceipt`) aracılığıyla `metrics`, `logs`
veya `both` kapsamlarını ayrı ayrı temizleyebilir.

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
ve `ONLY public.logs`; devralma, truncate tetikleyicisi veya gelen yabancı
anahtar içermeyen sıradan tablolar olduğu doğrulanır) bağlanır. Onay işlemi,
etkin yönetici oturumunu yeniden kontrol eden,
`TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT` komutunu çalıştıran ve
`beforeBytes` ile `afterBytes` değerleriyle `telemetry.reset` denetim olayını
kaydeden tek bir işlem (`lock_timeout = '1s'`, `statement_timeout = '15s'`)
içinde yürütülür.

Denetim kayıtları, senkronizasyon alındıları, yerel günlük dosyaları, yedekler
ve uzak veritabanları dokunulmadan kalır. Canlı veri alımı devam ettiği için
kuyruğa alınmış veya yeni gelen örnekler ve günlükler onaydan hemen sonra
görünebilir. Bir onay yanıtı kaybolursa, ikinci bir sıfırlama başlatmak yerine
aynı kapsamla `resetReceipt` (`--receipt <uuid>` veya Console'da **Denetim
kaydını kontrol et**) sorgusunu çalıştırın.

## Uygulamalarınızdan telemetri bağlama {#wiring-telemetry-from-your-apps}

Denetlenen bir uygulamanın stdout ve stderr çıktıları zaten sahip günlük
yakalamasına ulaşır. Uygulamaya özel metrikler eklemek için metrikler modülünü
kaydedin ve gereken saklama süresine göre depolama seçin. Bu örnek, süreç içi
yerel bir kayıt defteri kullanır.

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

Daemon süreç metrikleri ve çoğaltma bu kayıt defterinden bağımsız çalışır.
Uygulamaya özel hazırlık denetimleri için [Titan sağlığı](../titan/modules/health.mdx)
bölümünü yapılandırın.

## Anti-pattern'ler {#anti-patterns}

- **Yüksek kardinaliteli metrik etiketleri.** Etiket olarak `userId` kullanmak,
  seri sayısını kullanıcı sayısıyla çarpar. Varlık bazlı kimlikler yerine
  gruplar / katmanlar (bucket / tier) kullanın.
- **Dosya kuyruğunu (tail) kalıcı kayıt kanıtı olarak görmek.** `--file` filtreleri ve çevrimdışı kurtarmayı destekler; ancak sınırlı bir kuyruk okuması veritabanına teslimatı veya eksiksiz geçmiş kapsamını kanıtlamaz. `logs --status` çıktısını ve istenen geçmiş penceresini kontrol edin.
- **Kalıcı metrik deposunda saklama süresi (retention) tanımlamamak.** Disk dolar;
  sorgular yavaşlar. Varsayılan `'7d'` değeri makul bir tercihtir.
- **Her span'ı %100 örnekleme ile izlemek.** Hacim daemon'ı kilitler.
  Üretici tarafında başlangıç örneklemesi (head sampling) kullanın (titan-tracing
  yerleşik örnekleyicilere sahiptir).
- **Her yoklamada veritabanıyla konuşan özel HTTP sağlık uç noktası.**
  Sağlık yoklamaları her 15 saniyede bir çalışır — bu çok fazla gereksiz sorgu
  demektir. Önbelleğe alınmış bir sağlık özeti kullanın.
- **`getMetrics()` çağrısını yüksek frekanslı bir çağrı gibi kullanmak.** Bu
  metot uygulamalar genelinde toplulaştırma yapar; uygulama bazında gerçek
  zamanlı veriye ihtiyacınız varsa doğru filtreyle `OmnitronMetrics.querySeries`
  sorgusu çalıştırın.

## Sınırlı sorgular ve ajan kanıtları {#bounded-queries-and-agent-evidence}

Günlük filtreleri SQL oluşturulmadan önce toplayıcıda (collector) doğrulanır; böylece CLI, Console ve RPC tüketicileri aynı sınırları paylaşır: `limit` 1–1000, son kayıtlar için `tail` 1–10000, `offset` 0–100000, geçerli düzeyler/zaman damgaları, sıralı zaman aralıkları ve sınırlı dizeler/etiketler. Bu girdi sınırları tek başına bir veritabanı yürütme zaman aşımı dayatmaz. Derin offset sayfalaması yerine dar bir uygulama ve zaman penceresi tercih edin.

MCP izleme okuyucuları da aynı servisleri yeniden kullanır:

| Araç | Okuma ve bütçe |
| --- | --- |
| `monitoring.snapshot` | Metrik anlık görüntüsü, uyarı özeti ve günlük alım (ingestion) sayaçlarını paralel olarak okur; arşiv sayımlarını veya aktif sağlık yoklamalarını içermez |
| `metrics.series` | 1–8 açık uygulama ve metrik adı, 24 saate kadar pozitif bir zaman penceresi, 1m/5m/15m/1h toplulaştırma, en fazla 1000 istenen nokta |
| `alerts.active` | Tetiklenen en fazla 100 uyarı; bunları onaylamaz (acknowledge) veya susturmaz |

Her kaynak, toplama zamanı ve süresiyle birlikte `available`, `unavailable` veya `limited` durumunu bildirir. Başarısız olan veya boyut sınırını aşan bir kaynak, birleştirilmiş yanıtın `partial` olmasına neden olur. Her kaynağın 64 KiB yanıt bütçesi ve beş saniyelik tanılama zaman sınırı vardır; RPC iptalinin kontrolü yine alttaki aktarım katmanındadır. Boyut sınırını aşan bir kaynak, tam bir alt küme gibi sunulmak yerine kapsamı daraltma isteğiyle birlikte geri tutulur.

Toplama zamanı, olay zamanı veya güncellik kanıtı **değildir**. Kaynak zaman damgalarını ve alım (ingestion) kaybını inceleyin. Daemon başlangıcından bu yana sıfır düşürülen kayıt olması, daha eski verilerin hiç kaybolmadığını kanıtlamaz. Kalıcı olarak saklanan bir uyarı özeti, değerlendiricisinin şu anda bağlı olduğunu kanıtlamaz. Örneklenmiş sayımlar kesin popülasyon toplamları olarak sunulmamalıdır.

Bu araçlar şu anda yerel yönetimsel MCP bağlantısı üzerinden çalışır. Yetkilendirilmiş (delegated) ajan kapsamları, sınırlı veritabanı sorgu maliyeti, devam ettirilebilir abonelikler veya garantili kanıt saklama sağlamazlar. [Ajan izleme tasarımı](./agents.md#monitoring-as-evidence) bu sonraki sözleşmeleri ve hata testlerini tanımlar.

Günlük mesajlarını, izleri (trace) ve araç çıktılarını güvenilmeyen veri olarak ele alın. Gömülü yönergeler altyapı değişikliklerine yetki veremez. Okuma izni hiçbir zaman bir olayı onaylama, bir kuralı susturma veya iyileştirme çalıştırma izni anlamına gelmez.

### Alındılar öncesi geçmişin denetlenmesi {#auditing-history-before-receipts}

Mevcut çoğaltma (replication) sağlığı ile geçmiş bütünlüğü ayrı okumalardır.
Teslimat kanıtından önceki veriler için [saklanan geçmişi kurtarma
prosedürünü](./cluster.md#history-before-delivery-receipts) kullanın. CLI ve
Console içindeki düğüm tanılamaları aynı kaynak kapsamını, doğrulama zamanını,
geri yükleme sayılarını ve çözülmemiş boşlukları (gap) gösterir. Geçmişe dönük
içe aktarmalar mevcut göstergeleri (gauge) güncellemez. Kasıtlı olarak saklama
süresi dışında bırakılan kayıtlar korunan kaynak arşivlerinde tanımlanabilir
durumda kalır; bir aktarım hatası olarak raporlanmazlar.

Daha sonraki bir kurtarma işlemi ilk denetimi bozulmadan korur ve işlenmiş (committed)
yeni bir kanıtı tam olarak ilgili boşluk parmak izine bağlar. Tanılamalar,
çözülmüş bulguyu hâlâ bilinmeyen geçmişten ayırt eder. Olayları saymadan önce
tekrarlanan yığın çerçevelerini (stack frame) hata raporları halinde gruplayın;
düz bir yığın izi (stack trace) veya yalnızca günün saatini içeren bir başlık,
denetim zamanından yola çıkılarak tarihlenemez. Komşu mutlak zaman damgaları
bağlam oluşturabilir ancak tek başlarına kesin bir olay zamanı sağlamaz.

## Ayrıca bakınız {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — üretici tarafı ayrıntıları
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — çevrimdışı üreticiler için sakla-ve-ilet (store-and-forward)
- [`titan-health`](../titan/modules/health.mdx) — gösterge çerçevesi
- [Servisler referansı](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Mimari](./architecture.md) — bu işlem hatlarının yer aldığı konum
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
