---
sidebar_position: 10
id: "tr/omnitron/observability"
slug: "/tr/docs/omnitron/observability"
title: "Gözlemlenebilirlik"
description: "Günlüklerin, metriklerin, izlerin ve sağlık sinyallerinin Omnitron içindeki akışı."
locale: "tr"
canonicalId: "omnitron/observability"
canonicalSha256: "6bce9a59e6581179"
---

# Gözlemlenebilirlik {#observability}

Denetlenen uygulamalar; Titan ve Omnitron aracılığıyla günlük, metrik, iz ve sağlık sinyalleri üretebilir. Kullanılabilir sinyaller uygulama modüllerine, enstrümantasyona ve yapılandırılmış depolamaya bağlıdır. Çalışan bir arka plan servisi, eksiksiz enstrümantasyon bulunduğu anlamına gelmez. Temel kurulum için ayrı bir Prometheus, Loki veya Tempo dağıtımı gerekmez.

Bu sayfa, bir şeyler ters gittiğinde hangi ayarı değiştirmeniz
ve hangi depolamayı incelemeniz gerektiğini bilmeniz için bu veri hatlarını
uçtan uca açıklar.

`apps/omnitron/src/{observability,monitoring,services}/` dizinine göre doğrulanmıştır.

## Dört veri hattı {#the-four-pipelines}

| Sinyal | Sorumlu | Depolama | Sunum |
| ------ | ------- | -------- | ----- |
| **Günlükler** | Titan PM yakalama + `LogManager` + `LogCollectorService` | Özel SQLite teslimat günlükleri; uygulama bazlı dosyalar; PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metrikler** | `MetricsBridge`, Titan depolaması ve `OmnitronSync` | Kontrolcülerde PostgreSQL, worker'larda SQLite geçmişi ve outbox | CLI ve Console, `OmnitronMetrics` üzerinden sorgular |
| **İzler** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), yazma arabellekli | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Sağlık** | `OmnitronHealth` (uygulama/altyapı yoklamaları) + `OmnitronNodes` sağlık izleyicisi (filo) | durum deposunda / düğüm geçmişinde kayan pencere | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM, bir havuz tarafından değiştirilen worker'lar dahil olmak üzere hazırlık (readiness) aşamasından önce çıktı yakalamayı kurar. Başlatmadan EOF'a kadar her boruyu (pipe) tek bir UTF-8 okuyucu işler. Başarısız bir başlatma durumunda çıktının depolamaya ulaşması için bir `WorkerHandle` varlığı gerekmez. Farklı süreç örneklerinden gelen stdout ve stderr çıktıları ayrı ayrı birleştirilir. Aynı kanonik kayıt hem dosyaları, hem veritabanını hem de çoğaltmayı (replication) besler.

Yerel teslimat dosyaları, yapılandırılmış Omnitron depolama dizini altındaki `data/application-logs.sqlite` ve `data/backend-logs.sqlite` dosyalarıdır. Bu dosyalar `synchronous=FULL` ayarıyla SQLite WAL ve özel izinler kullanır. Bekleyen iletiler ve kesinleştirilmiş kayıtlar süreç değişimlerinde korunur. Onaylanmamış günlüklere en eskiden başlayarak silme (oldest-first eviction) uygulanmaz. Kurtarma mekanizması yalnızca PID'yi değil, yazıcının konak önyükleme (host boot) ve süreç başlangıç kimliğini de kontrol eder. Tamamlanmamış kayıtları periyodik olarak yeniden ziyaret eder; böylece devirden sonra ölen önceki bir arka uç, başka bir yeniden başlatmaya kadar bu kayıtları sahipsiz bırakmaz. Özgün yazıcının yaşam süresi doğrulanamıyorsa, bu baytlar açık bir tanılama kaydıyla bekleyen durumda kalır; bir yazıcı hâlâ bunları birleştiriyor olabileceği sürece kesinleştirilmezler. macOS'ta tüm süreç okuyucuları önyükleme oturumu UUID'sini ve açıkça UTC olarak yakalanmış bir oluşum zaman damgasını (birth timestamp) kullanır. Eski zaman damgaları saat dilimini korumamıştır: değişen bir gösterim veya karma bir eski/UTC kimliği, yazıcının sonlandığını kanıtlamaz. Tamamlanmamış baytları, yerel süreç ölümü veya doğrulanmış bir konak önyükleme değişikliği gözlemlenene kadar bekleyen durumda kalır. Yakalama mekanizması kendi günlüğüne (journal) yazamazsa boru duraklatılır ve aynı çerçeve yeniden denenir. Depolama kullanılabilirliğini izleyin: geri basınç (backpressure), dolu bir boruya yazmaya devam eden bir uygulamayı sonunda engelleyebilir.

Bir veritabanı yanıtı yalnızca kapsayan işlem (transaction) işlendikten (commit) sonra onaylanır. PostgreSQL onayı için `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` ve günlüklü (logged) bir `logs` tablosu gerekir. Kalıcı SQLite için `FULL`/`EXTRA` ayarlı WAL veya `EXTRA` ayarlı bir disk geri alma günlüğü (rollback journal) gerekir. Bir ikincil düğümün (slave) yerel satırları ve çoğaltma outbox'ı tek bir işlemi paylaşır. Yeniden denemeler özgün kimlikleri (ID) korur; mevcut bir kimlik altındaki çakışan içerikler korunur ve raporlanır, asla üzerine yazılmaz.

Veritabanı ve outbox hataları, boş bir iletiye sahip bir `AggregateError` hatasının temel bağlantı hatalarını da kapsayacak şekilde Titan'ın sınırlı tanılama biçimlendiricisini kullanır. Yaygın kimlik bilgisi biçimleri gizlenir (redact edilir). Başarısız bir onay, mevcut boşaltma (drain) işlemini reddeder ve aynı kayıtları daha sonra yeniden denemek üzere saklar; sahip onayı (owner acknowledgment) veya kapanış sırasında hemen döngüye girmez. CLI alım (ingestion) durumu ve Console aynı okumayı kullanır; alım, yerel günlük ve sahip günlüğü hatalarını ayrı ayrı gösterir. Daha eski bir arka uç tarafından bildirilen boş bir hata hâlâ bir hata sayılır ve ayrıntılarının kullanılamadığına dair açık bir uyarı içerir.

Dosya projeksiyonunun kendi onayı vardır. Ekleme yapmadan önce günlük, dosya kimliğini ve özgün ofseti kaydeder. Bir çökmeden sonra eşleşen tam baytlar bir kez kabul edilir; kanıtlanmış bir kısmi ekleme ise o ofsetten yeniden oynatılır. İlgisiz veya değiştirilmiş baytlar bir tanılama kaydına yol açar ve dokunulmadan bırakılır. Döndürme (rotation) ve sıkıştırma, ekleme işlemleriyle sıraya konur (serialize edilir). Dosya saklama politikası, `maxSize`/`maxFiles` ayarlarına göre onaylanmış geçmiş arşivleri silebilir; ancak bekleyen teslimat kayıtlarını silmez.

### Zaman ve çok satırlı iletiler {#time-and-multiline-messages}

- Yapılandırılmış bir ileti, sağlanan zaman damgasını korur. PostgreSQL mikrosaniyeleri saklar; özgün zaman damgası da yakalama meta verilerinde korunur. Sıralama asla kesirli saniyeler üretmez. Yakalama sırası ve kararlı kimlikler (ID), olay zamanından ayrıdır.
- Yapılandırılmamış iletiler, ebeveynin borudan ilk okuma yaptığı zamanı taşır. Bu, yakalama zamanıdır; alt sürecin metni ne zaman ürettiğinin kanıtı değildir. Kayıt ayrıntısı `reported`, `captured`, `inferred` veya eski `observed` zaman türünü belirtir.
- JSON satırları açık sınırlar tanımlar. Girintili devam satırları ve bitişik yapılandırılmamış stderr çıktıları, bir sonraki yapılandırılmış sınıra veya 100 ms boşta kalma süresine kadar süreç/akış başına birleştirilir. Keyfi düz metin çıktısının evrensel bir ileti sınırı protokolü yoktur; uygulama tarafından tanımlanan kesin sınırlar için satır sonuyla ayrılmış yapılandırılmış JSON kullanın.
- Bekleyen çok satırlı bir kayıt, kabul edilmiş sayılmadan önce günlüğe yazılır. Kesintiye uğrayan bir sahip (owner), bu baytları kurtarılabilir durumda bırakır. 256 KiB üzerindeki fiziksel satırlar bağlantılı parçalar (linked fragments) kullanır; aşırı büyük çok satırlı kayıtlar bir devam referansı saklar. Parça sınırları açık meta verilerdir, atılan metin değildir.
- Yalnızca günün saatini içeren süslü başlıklar (pretty headers) bir tarih çıkarımı gerektirir. Tarihsiz geçmiş çıktılar belirsiz kalır; bu uygulama eski dosyalar için geriye dönük zaman damgaları uydurmaz.

### Dosyalar ve başlangıç hataları {#files-and-startup-failures}

Bağımsız uygulamalar `logs/{app}/app.log` dosyasına; proje uygulamaları ise `projects/{project}/{stack}/logs/{app}/app.log` dosyasına yazar. Error ve fatal kayıtları ayrıca `error.log` dosyasına da gider. JSON dosyaları `_omnitron` yakalama meta verilerini içerir. Arka plan servisi `logs/omnitron.log` dosyasına yazar. Varsayılanlar `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true` olarak kalır; uygulama bazlı geçersiz kılmalar için `observability.logging` kullanılır.

Yerel giriş korumaları (native entry guards), Titan kullanılabilir olmadan önceki içe aktarmaları ve başlatma işlemlerini kapsar. UTC zamanı, kimlik, bileşen ve yığın izini (stack) içeren yapılandırılmış tek bir hatayı eşzamanlı olarak stderr'e bildirir ve `$OMNITRON_HOME/data/startup-failures` altında özel bir kaynak dosyası saklar. Bir sonraki çalışan arka uç, bu dosyaları atomik bir içe aktarma kontrol noktasıyla kendi dayanıklı günlüğü üzerinden içe aktarır. Tekrarlanan başlangıçlar satırı çoğaltmaz. Bu kaynak dosyalarını kanıt olarak saklayın; bir depolama hatası stderr'i yine de kullanılabilir son hedef olarak bırakabilir.

Bellek içi kuyruk (tail), sınırlı bir kolaylık görünümüdür. Veritabanı geçmişi, dayanıklı bekleyen teslimat ve döndürülmüş dosyalar farklı saklama sürelerine ve kullanılabilirliğe sahiptir; dolu bir canlı pencere, başka kayıt olmadığının kanıtı değildir.

`LogManager.dispose()` sırasındaki dosya projeksiyonunun varsayılan beş saniyelik
bir bütçesi vardır ve bu süre `LogManagerConfig.shutdownProjectionTimeoutMs` üzerinden
yapılandırılabilir. İşlenmekte olan bir kayıt, günlük kapanmadan önce tamamlanır;
bütçe dolduğunda bir sonraki kayıt ertelenir. Bu, takılı kalmış bir işletim sistemi
G/Ç çağrısını değil, birikmiş kuyruğun (backlog) boşaltılmasını sınırlar. Ertelenen
kayıtlar ve ekleme niyetleri (append intents) SQLite içinde kalır ve bir sonraki
başlatmadan sonra aynı kimlikler ve ofsetlerle yeniden oynatılır. Eşzamanlı
kapatma (dispose) çağrıları aynı tamamlanmayı bekler. Bu, büyük bir türetilmiş dosya
birikiminin sahip kapanış onayını süresiz olarak tutmasını engeller; yazılmamış
kayıtları atmaz veya onaylamaz. Kapatma dışındaki açık bir `flush()` çağrısı ise
hâlâ dosya projeksiyonunu bekler.

### Owner ve supervisor günlükleri {#owner-and-supervisor-journals}

Yerleşik yürütme sahibi (resident execution owner), backend değiştirildiğinde bile worker havuzlarının sahipliğini korur. Yapılandırılmış stdout çıktısı worker değiştirme nedenlerini (`max_lifetime`, `request_count`, `memory_limit`, `memory_warning`) ve süreç çıkışlarını içerir. Yalnızca stderr akışının saklanması, JSON logger tarafından üretilen hatalar da dahil olmak üzere bu olayların kaybolmasına neden olur.

Oluşturulan launchd işleri hem stdout hem de stderr akışlarını saklar. Yerleşik (resident) modda owner `$OMNITRON_HOME/execution/owner-service.log` dosyasına, backend guardian ise `$OMNITRON_HOME/execution/supervisor.log` dosyasına (geçersiz kılındığında yapılandırılan execution dizininin altına) yazar. Programatik unit oluşturma ayrı bir `stdoutLog` belirleyebilir; aksi durumda her iki akış da `stderrLog` dosyasını paylaşır. Atılan (discarded), göreli ve kontrol karakteri içeren yollar reddedilir. Oluşturulan systemd unit'leri her iki akışı da açıkça journal'a yönlendirir:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Bu yerel supervisor günlükleri, uygulama log arşivinden ve onun saklama politikasından ayrıdır. Bunlar için konak journal saklama kuralları veya dosya döndürme (file rotation) uygulayın. Kurulu bir unit dosyasını düzenlemek, çalışan bir sürecin dosya tanımlayıcılarını (file descriptors) yeniden bağlamaz. Eski ve yeni tanımları gözden geçirin, özgün çalışma zamanı ve özel yapılandırmayı koruyun ve kontrollü bir owner yeniden başlatması planlayın; bu işlem owner'a bağlı uygulamaları yeniden başlatır. Yalnızca backend devri (handoff) owner loglamasını değiştirmez. Eski bir unit tarafından halihazırda atılmış kayıtlar yeniden oluşturulamaz.

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| Yöntem | Etki |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Kayıtları filtreler ve döndürür (not: tam metin filtresi `grep` değil `search`'tür; `limit`/`offset` ile sayfalanır) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Son `tail` kaydını (varsayılan 100) kronolojik sırada döndürür — gerçeğe yakın zamanlı izleme (tailing) için yoklama (poll) yapın |
| `getLogStats()` | Depolanan kesin kayıt sayıları ve arşiv aralığı; yoklama tabanlı bir sağlık kontrolü değil, analitik bir sorgudur |
| `getIngestionStats()` | Yakalama yeteneği, kalıcı bekleyen kayıt/bayt sayısı, owner hataları, son onaylanan DB commit'i ve son yazma hatası; yoklaması maliyetsizdir |

`streamLogs`, bir push aboneliğinden ziyade yoklama dostu bir "son kayıtlar" çağrısıdır. `since` kendi zaman damgası sınırını da içerir; satır kimliğine (row ID) göre tekilleştirme yapın. Yanıt `tail` ile sınırlıdır; bu nedenle tam geçmiş pencerelerini veya canlı kuyruktan (tail) daha büyük ani artışları incelemek için `queryLogs` kullanın.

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

Console **Logs** ekranı ve `omnitron logs --status` komutu, `OmnitronLogs.getIngestionStats()` üzerindeki aynı okumayı kullanır. Yerel başlatma stdout/stderr dosyaları da `OmnitronLogs.readLocalLaunchLogs(...)` üzerinden okunabilir. Durum bilgisi bağlı olan backend'i tanımlar; log tablosunda uzak bir düğüm (node) seçmek yerel bir alım (ingestion) sayacını uzak kanıta dönüştürmez. Uzak teslimat yolu için düğüm replikasyonu tanılama verilerini inceleyin.

`lastCommitAt`, en yeni olay zaman damgası değil, başarılı bir veritabanı commit zamanıdır. `journal.pending` teslimat bekleyen kayıtları içerir; `journal.assembling` ise halen birleştirilmekte olan mesajları belirtir. `ownerPending`, gözlemlenen owner birikimidir (backlog). `lastError`, `ownerError` ve journal hataları başarısızlık nedenini açıklar; erişilemeyen veya eski bir backend'deki sıfır değeri hiçbir zaman kanıt yerine geçmez. Sayaçlar bu toplayıcının yaşam döngüsünü tanımlar; geçmiş verilerin hiçbir zaman kaybolmadığının kanıtı değildir.

`capture: legacy-owner` açıkça çalışan owner'ın kalıcı protokolden yoksun olduğu anlamına gelir. Yalnızca backend'i güncelleyen bir işlem; eski kesilmeleri (truncation), geçici olay birikimini veya eksik pipe zaman damgalarını onaramaz. Owner'ı güncellemek onaylı bir uygulama yeniden başlatması gerektirir. Yeni bir owner ile eski bir backend'i sessiz bir geri alma (rollback) olarak kullanmayın: tüm journal'ları koruyarak eşleşen bir owner/backend çiftini geri yükleyin.

Eski (legacy) bir owner'ı değiştirmeden önce tam owner/backend sürüm çiftini, denetim (supervision) yapılandırmasını, uygulama envanterini, yeniden başlatma yapılandırmasını ve çevrimiçi SQLite yedeklerini kaydedin. Aday sürümü ve geri alma (rollback) paketini aynı bağımlılık kapanımı (dependency closure) ile hazırlayın. Uygulamaları durdurmadan önce; adayı, konağın gerçek Node yürütülebilir dosyasını, preload argümanlarını ve daemon'un çalışma dizinini kullanarak izole süreçlerde önyükleme (bootstrap) bildirimlerini okuyun. Tek başına bir paket içe aktarma (import) kontrolü alt süreç yüklemesini test etmez. Daemon çalışma dizinini değiştirdiğinde bile framework preload'ları kurulu çalışma zamanından çözümlenebilmelidir; uygulama tanımlarının gördüğü dizini koruyun.
Uygulamaları zarifçe boşaltın (drain), her iki supervisor'ı durdurun, owner ve backend'i gözden geçirilmiş tek bir çift olarak değiştirin, ardından kaydedilen envanteri ve izleme (watch) durumunu geri yükleyin. Bir owner yeniden başlatması mevcut pipe'ları ve worker iş parçacıklarını (threads) aktaramaz; sıradan backend devirleri kesintisiz olsa bile kontrollü bir uygulama bakım penceresi gerektirir.

Geçişi yalnızca CLI ve Console kalıcı yakalamayı (durable capture) bildirdikten, veritabanı onaylanmış bir commit'e sahip olduktan, owner/journal hataları bulunmadıktan ve bekleyen kayıtlar onaylandıktan sonra kabul edin. Uygulama sağlığını, RPC/replikasyon ilerlemesini ve değişmez deney kimliklerini (immutable experiment identities) ayrı kontroller olarak doğrulayın. Tek başına çalışan bir süreç yeterli değildir. Geri alma işlemi, mevcut tüm verileri ve teslimat journal'larını koruyarak kaydedilen sürüm çiftini ve denetim yapılandırmasını geri yükler; daha yeni yazma işlemlerinin üzerine eski bir veritabanı anlık görüntüsünü geri yüklemeyin. Özgün yakalama kanıtı olmayan geçmiş kayıtlar yükseltmeden sonra da bu kısıtlamayı korur; özgün zaman damgaları yeniden etiketlenerek oluşturulamaz.


Sıkıştırılmış (compact) log satırları olay zamanını gösterir; genişletilmiş üst veriler (metadata) yakalama kimliğini (capture ID), süreci, akışı (stream), sıra numarasını (sequence), tam zaman damgasını ve zaman tabanını (time basis) içerir. CLI JSON çıktısı da aynı üst verileri içerir. `LogEntryDto.timestamp` uyumluluk amacıyla epoch milisaniyesi olarak kalır; özgün kesirli hassasiyeti incelemek için üst verileri kullanın.

## Metrikler {#metrics}

### Akış {#flow}

Daemon, süreç gözlemlerini Titan üzerinden toplar. Worker örnekleri tek bir SQLite işleminde (transaction) yerel geçmişe ve replikasyon giden kutusuna (outbox) girer. Denetleyici (controller) bekleyen girdileri çeker ve ortaya çıkan geçmişi PostgreSQL'e yazar. CLI ve Console aynı depolama tanılamalarını okur. Bkz. [metrik veri akışı](./architecture.md#data-flow--metrics-aggregation).

### Metrik kalıcılığı ve onayı {#metric-persistence-and-confirmation}

Daemon'ın metrik geçmişi Titan'ın SQL bağdaştırıcılarını kullanır: master düğümlerde PostgreSQL, güncellenmiş slave daemon'larda ise SQLite. Console geçmiş sorguları, CLI tanılamaları ve `metrics-storage` sağlık göstergesi aynı depoya işaret eder. İkinci bir yalnızca yazılabilir (write-only) metrik tablosu tutulmaz.

- Yerel bir toplama çağrısı bir ölçümü kuyruğa alır. `flush()`, seçili depolamanın kuyruktaki yazma işlemlerini tamamladığını onaylar; `recordDurable()` kalıcı bir commit alındısı döndürür veya reddeder.
- Bir slave, her metriği ve replikasyon giden kutusu girdisini atomik olarak işler (commit). Bekleyen kuyruğu, daemon değişiminden ve veritabanı yeniden bağlantısından etkilenmeden varlığını sürdürür.
- Bir master, alınan metriği ve `sync_ingested` sonucunu atomik olarak işler. Yanıtın eksik kalması aynı kaynak girdisini beklemede bırakır; yeniden oynatma (replay) metriği iki kez yazmadan mevcut sonucu döndürür.
- Orijinal örnek zaman damgaları ve kaynak düğüm etiketleri aktarım boyunca korunur. Canlı Prometheus kayıt defteri (registry) commit sonrasında güncellenir ve geçmiş veritabanı değildir.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

İlk komut `storage.status` alanını ve Console Metrikler sayfasında gösterilen aynı özet/ayrıntıyı içerir. Hem CLI hem de Console, `MetricsStorageStatus` bilgisini `@omnitron-dev/omnitron/metrics-storage-reading` içinden gelen `metricsStorageReading(status, now?)` aracılığıyla yorumlayarak `{ severity, summary, detail }` döndürür. Kalıcı, geçici (volatile) ve bilinmeyen depolamayı, kuyruktaki örnekleri/baytları, tamamlanan yazma işlemlerini, hataları, saklama (retention) başarısızlıklarını (ertelenmiş PostgreSQL vacuum/WAL/zaman bütçesi geçişleri dahil) ve bilinen kayıpları ayırt eder. Toplama/yazma sayaçları, onaylanmış yeniden denemeler dahil olmak üzere mevcut MetricsService örneğini tanımlar. İçe aktarılan geçmiş ve gelen replikasyon commit'leri kendi kanıtlarına sahiptir; replikasyon alındı sayaçları takip dönemlerini (epoch) diskte saklar. Başarılı bir RPC çağrısı veya boş bir kuyruk, veritabanı onayının yerine geçmez.

`015_persistent_metrics` migrasyonu, Omnitron'un mevcut Kysera destekli migrasyon yaşam döngüsü aracılığıyla Titan'ın `metrics_samples` tablosunu ve indekslerini oluşturur. Yerleşik (resident) bir arka uç için, devir (handoff) öncesinde gözden geçirilmiş eklemeli şema geçişini hazırlayın/uygulayın; kesin geri alma (rollback) çalışma zamanını ve alındısını saklayın. Arka ucu geri almak için down migrasyonu çalıştırmayın. Slave güncellemeleri yerel SQLite şema başlatıcısını kullanır. Uygulamaların doğrudan bir Kysera bağımlılığına ihtiyacı yoktur.

Doğrulanmamış eski alındılar tarihsel kanıt olarak saklanır. Bir yükseltme bunları doğrulayamaz (certify). `omnitron --json node reconcile <node>` saklanan metrik yüklerini (payload) veritabanıyla karşılaştırır; `--restore` eksik örnekleri açıkça onarır ve yeni commit kanıtları kaydeder. Orijinal iddialar değişmeden kalır. Console ve CLI sonraki doğrulama/geri yükleme işlemlerini ayrı gösterir; bkz. [uzlaştırma sınırları ve kurtarma](./cluster.md#reconcile-historical-metric-receipts). Bir master güncellemesi yeni teslimatlar için onayı hemen iyileştirir; kaynak yoklama (polling) üreticisi ise ancak arka ucu güncellendikten sonra atomik giden kutusuna (outbox) geçer.

Normal toplama arabellekleri commit öncesinde sınırlı ve geçicidir (volatile). Varsayılan değer 50.000 örnek / 16 MiB'dir; taşma raporlanır, hiçbir zaman kalıcı olarak onaylanmaz. Grafik geçmişi, Titan'ın saklama politikasına geçirilen `monitoring.metrics.historyMaxAge` (varsayılan `7d`) ayarını kullanır. Örneğin `historyMaxAge: '24h'` bir günlük veriyi saklar. Eski sayısal `monitoring.metrics.retention` alanı SQL geçmişini kontrol etmez. Grafik geçmişini budama ile teslim edilmiş replikasyon girdilerini budama ayrı işlemlerdir. Kalıcı çağrılar, veritabanı ayarları, sorgu bütçeleri ve isteğe bağlı depolama bağdaştırıcıları için [Titan metrik sözleşmesine](../titan/modules/metrics.mdx) bakın.

### Üretici tarafı — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts`, daemon içindeki şu görevleri üstlenen köprüdür:

- Daemon servisleri tarafından paylaşılan `MetricsService` hizmetini barındırır.
- Daemon içi metrikleri (RPC çağrı sayıları, uygulama denetleme olayları, altyapı uzlaştırıcı sonuçları) uygulama tarafı metriklerle aynı tempoda depolamaya iletir.
- Uygulama bazlı serilerin yanında daemon düzeyinde `omnitron_*` serilerini üretir.

### Uygulama metrikleri ve worker replikasyonu {#application-metrics-and-worker-replication}

Uygulamaya özel enstrümanlar için `TitanMetricsModule` modülünü içe aktarın. Bellek içi bir uygulama kayıt defteri (registry) örnekleri o süreç içinde tutar. Uygulamanın kendi saklanan geçmişine ihtiyacı olduğunda kalıcı bir depolama bağdaştırıcısı yapılandırın. [Titan metrik kılavuzu](../titan/modules/metrics.mdx) örneklerin kaydedilmesini, sorgulanmasını ve diske aktarılmasını (flush) kapsar.

Daemon, denetlediği süreçlerden örnekler toplar. Bir worker, örnekleri ve replikasyon girdilerini tek bir SQLite işleminde yazar. Denetleyici girdileri kimliği doğrulanmış ağ (mesh) üzerinden çeker, teslimat kanıtını işler (commit) ve kaynağa onay bildirir. Kalıcılığı ve replikasyon birikmesini (backlog) incelemek için `omnitron --json metrics` ve düğüm tanılamalarını kullanın. Daha eski kaynaklar farklı kanıt kapsamına sahip olabilir.

### Okuma tarafı — `OmnitronMetrics` (`titan-metrics` üzerinden) {#read-side--omnitronmetrics-from-titan-metrics}

Daemon, Titan'ın metrik servisi üzerinde rol korumalı `OmnitronMetricsRpcService` cephesini (facade) kaydeder. Web uygulaması ve CLI aynı sözleşmeleri kullanır.

Tam API — `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus` ve kısıtlı bakım işlemleri — için [titan-metrics belgelerine](../titan/modules/metrics.mdx) bakın.

### Prometheus scrape uç noktası — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts`, RPC yüzeyinin *yanında* küçük ve bağımsız bir HTTP sunucusu çalıştırır; böylece mevcut bir Prometheus doğrudan daemon'dan veri çekebilir (scrape):

- `GET /metrics` → text/plain Prometheus exposition (`metrics.getPrometheusText()`, uygulama bazlı gauge'lar yenilendikten sonra).
- `GET /healthz` (ve `/health`) → canlılık yoklamaları (liveness probes) için `ok`.
- Diğer her şey → 404; GET dışı istekler → 405.

Port varsayılan olarak `httpPort + 3` (≈ `9803`) değerindedir; birleştirilmiş sayaçların ağ geneline açılmaması için **varsayılan olarak `127.0.0.1` adresine bağlanır**. Uzaktan scrape etmek için `0.0.0.0` adresine bağlayın **ve** bir bearer token (`authToken`) ayarlayın — bu durumda `/metrics` için `Authorization: Bearer <token>` (sabit zamanlı karşılaştırma) gerekir; `/healthz` herkese açık kalır. Token olmadan loopback dışı bir adrese bağlamak yüksek öncelikli bir uyarı günlüğe kaydeder.

Dolayısıyla "ayrı bir Prometheus dağıtmaya gerek yok" temel yaklaşımı hâlâ geçerlidir — ancak yine de Prometheus *çalıştırıyorsanız*, RPC okuma yolu yerine yönlendirmeniz gereken uç nokta budur.

### Birleştirilmiş metrikler — `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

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

Bu, gösterge panelinin genel bakış kartları tarafından kullanılan standart "herkes ne kullanıyor" anlık görüntüsüdür.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # include local PostgreSQL lock/wait observations
```

Zaman serisi sorguları (`OmnitronMetrics.querySeries`) için web uygulamasını kullanın — `OmnitronMetrics` daemon tarafından barındırılan bir servistir, bu nedenle `omnitron exec` üzerinden (yönetilen bir uygulamanın içinde çalışan servisleri hedefler) erişilemez.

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
| ------ | ---- |
| `ingestSpan(span)` | Tek bir span gönder |
| `ingestBatch({spans})` | Birden fazla span gönder |
| `getTrace({traceId})` | Tek bir iz (tüm span'larıyla birlikte) |
| `queryTraces(filter)` | Servis / işlem / süre / etiketler / zamana göre filtrele |
| `getServiceMap()` | Türetilmiş `service_a → service_b` çağrı grafiği |

Depolama, bellek içi bir halka arabellek değil **Postgres desteklidir**: `TraceCollectorService` span'ları yazma arabelleğinde toplar (arabellek 500 span'a ulaştığında veya her 5 saniyede bir `OmnitronDatabase` içine aktarır) ve `getTrace` / `queryTraces` / `getServiceMap` bu tabloya karşı SQL sorguları çalıştırır.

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

Özel bir `omnitron traces` komutu yoktur. `OmnitronTraces` daemon tarafından barındırılan bir RPC servisidir ve `omnitron exec` yalnızca *yönetilen bir uygulamanın içindeki* servislere ulaşır (uygulama adına göre yönlendirme yapar) — bu nedenle iz API'si CLI yerine web uygulamasının `/traces` sayfası tarafından tüketilir.

## Operasyonel hatalar {#operational-failures}

[Tanılama kılavuzu](./diagnostics.md), hata yakalamayı, CLI ve Console'daki kurtarma durumunu ve Titan bildirimleri aracılığıyla isteğe bağlı iletimi açıklar. Çalışma zamanı göstergesi, çözümlenmemiş daemon hatalarını uygulama süreci ve altyapı sağlığından bağımsız olarak raporlar.

### Uyarı kuralı dilbilgisi ve doğrulaması — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

Daemon değerlendirmesi, Console kural formları ve `omnitron doctor` bağımlılıksız tek bir modülü, `@omnitron-dev/omnitron/alerts` modülünü paylaşır; böylece değerlendiricinin ayrıştıramadığı kurallar sessizce yeşil kalmak yerine oluşturulmadan önce reddedilir.

Kabul edilen beş ifade biçimi (`ALERT_EXPRESSION_FORMS`, `ALERT_EXPRESSION_HELP` içinde özetlenmiştir) şunlardır:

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

Bir yama güncellemesini (`OmnitronAlerts.updateRule`) doğrularken atlanan alanların eksik kalması için `readAlertRuleFields(input, true)` çağrısına `partial = true` geçirin. `@omnitron-dev/omnitron/alerts` ayrıca daemon ve Console genelinde uyarı listesi sorguları tarafından kullanılan paylaşımlı sınır olan `ALERT_QUERY_LIMIT` sabitini de dışa aktarır. Kural güncellemeleri ve silmeleri eşzamanlı düzenlemelere karşı koruma sağlamak için isteğe bağlı bir `expectedRevision` (`AlertRuleTarget`) kabul eder; `getActiveAlerts({ inboxFor })` ve `markNotificationsRead({ inboxFor, ids })` ise özel okundu bilgilerini senkronize eder.

### Denetim satırı sonuçları — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` ve Console Denetim görünümü, denetlenmiş bir eylemin nasıl sonlandığını Node bağımlılıkları olmadan sınıflandırmak için `@omnitron-dev/omnitron/audit-outcome` modülünü paylaşır:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf`, `details.outcome` (`'ok' | 'partial' | 'failed'`) alanını okur veya `action` `.failed` ile bittiğinde `'failed'` değerine geri döner (ikisi de kayıtlı değilse `null` döndürür). `outcomeReason`, `'partial'` satırları için `details.notUp` ve `'failed'` satırları için `details.error` / `details.message` alanlarını kaynak anahtarla birlikte çıkarır; böylece çağıranlar kalan ayrıntı alanlarında bunu tekrarlamaz.

### Tek bir düğümden uyarı iletimini doğrulama {#alert-drill}

Denetleyici uzak bir worker'dan gelen kritik bir olayı görüntüleyebilir mi? Bir yönetici, kayıtlı ağ (enrolled mesh) üzerinden **TEST** olarak işaretlenmiş bir olay gönderebilir. Bu, Uyarılar geçmişine gerçek bir olay yazar. Kayıtlı bir uzak düğüm seçin ve tam kimliğini (ID) kullanın.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Gözlem | Neyi kanıtlar |
| --- | --- |
| Düzenlenmiş bir bilet ve olay kimliği | Worker testi kuyruğa aldı. Teslimat hâlâ beklemede. |
| Onaylanmış kanıt | Denetleyici o olay için saklanan alındıları doğruladı. |
| Eşleşen çözümlenmiş bir geçmiş girdisi | Test, orijinal tetiklenme ve çözülme zamanlarıyla birlikte o düğüm için denetleyicinin son Uyarılarında görünür. |

CLI üç aşamanın tümünü kontrol eder. Zaman aşımına uğrarsa, döndürülen bileti ve varsa kanıtları saklayın. Başka bir tatbikat (drill) başlatmadan önce o bileti `OmnitronNodes.inspectAlertDrill` ile inceleyin. Yeni bir komut başka bir olay oluşturur. Sonuç, denetleyicinin Uyarılar geçmişini kapsar. Harici bildirim kanallarını ayrı olarak kontrol edin.

`--reconnect` seçeneğini yalnızca boşta daemon'ların bulunduğu bir bakım penceresinde ekleyin. Bu seçenek, teslimattan önce seçili düğümün yönetim bağlantısını yeniden kurar.

## Sağlık {#health}

İki düzey vardır: **uygulama/altyapı sağlığı** (`OmnitronHealth` üzerinden isteğe bağlı yoklamalar) ve **düğüm sağlığı** (makineler arası erişilebilirlik). Bunların üzerinde ise arka plan servisinin kendi `/health` özeti için canlı durumu toplayan **titan-health göstergeleri** yer alır.

### `OmnitronHealth` — etkin yoklama {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`, `OmnitronHealth` olarak dışa açılır), orkestratörün uygulama sağlığını etkin HTTP/TCP yoklamalarıyla birleştirir. CLI, Console ve ajan araçları bu paylaşılan servisi okur:

- **Uygulama sağlığı** — denetlenen çalışan tarafından döndürülen alan kontrolleri. Süreç çevrimiçi olsa bile başarısız bir kontrol veya başarısız bir RPC görünür kalır.
- **Bildirilen hazırlık durumu** — uygulama tarafından sağlandığında, yapılandırılan hazırlık ölçümleri varsayılan bir HTTP uç noktasının yerini alır.
- **HTTP** — uygulamanın yayımlanan portunda GET `/health` isteği yapar; HTTP 200 yanıtı bekler.
- **TCP** — bildirilen altyapı servislerinin yayımlanan portlarına bağlanır.
- **Süreç canlılığı** — ayrı olarak raporlanır; başarısız kontrolleri geçersiz kılmaz.

Sağlık kancaları `{ status, checks: [{ name, status, message }] }` yapısını döndürmelidir. Özel `details` alanları bu sözleşmenin parçası değildir: eyleme geçirilebilir nedeni kontrolün `message` alanına yazın. Yalnızca `degraded` veya `unhealthy` sonucu döndüren bir kanca yine de toplam raporun başarısız olmasına yol açar. `omnitron --json health-check [app]`, `unhealthy` veya `degraded` bir rapor için sıfır olmayan çıkış koduyla aynı kontrolleri döndürür.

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

`apps/omnitron/src/monitoring/app-health.indicator.ts`, bir titan-health göstergesidir (adı `'apps'`) — ağ yoklayıcısı **değildir**. `orchestrator.list()` çıktısını okur ve *süreç durumuna* göre derecelendirir: yönetilen tüm uygulamalar çevrimiçiyken `healthy`, bazıları çökmüş/hatalı durumdayken `degraded`, `critical` bir uygulama kapalıyken `unhealthy` olur. Yukarıdaki uygulama bazlı HTTP/TCP yoklama yolunu değil, arka plan servisinin birleştirilmiş `/health` özetini besler.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` ise altyapı karşılığıdır (adı `'docker'`). Proje yöneticisinin altyapı sağlık bağlamıyla ilişkilendirilen `check()` metodu, Docker'ı `listManagedContainers({ orThrow: true, consoleEvidence: true })` aracılığıyla etkin biçimde sorgular; Docker yanıt vermezse `unhealthy` olarak başarısız olur ve yönetilen konteynerleri yerel yığın niyetine (gerekli, kasıtlı olarak devre dışı, kullanımdan kaldırılmış veya çözümlenmemiş — bkz. [Konteyner durumu ve yığın niyeti](./diagnostics.md#container-state-and-stack-intent)) göre değerlendirir.

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| Yöntem | Etki |
| ------ | ---- |
| `checkApp({appName, port?})` | Tek bir uygulamayı isteğe bağlı yoklar |
| `checkApps()` | Tüm uygulamaları yoklar |
| `checkInfrastructure()` | Tüm altyapı konteynerlerini yoklar |
| `checkAll()` | Tam platform sağlık raporu üretir |

### `OmnitronNodes` sağlığı (makineler arası) {#omnitronnodes-health-cross-machine}

Filo düğümleri (`OmnitronNodes` içine kayıtlı olanlar) için **health-monitor** ayrı olarak çalışır:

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

Düğüm başına geçmiş 90 gün boyunca saklanır ve web uygulamasında yeşil/sarı/kırmızı **çalışma süresi çubukları** olarak sunulur.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Hepsini bir araya getirme — arka plan servisi ne depolar {#putting-it-together--what-the-daemon-stores}

Varsayılan depolama dizini `~/.omnitron/` konumudur; `OMNITRON_HOME` ve açık depolama ayarları bu konumu değiştirebilir. Seçili dosyalar aşağıda gösterilmiştir. Uygulama adları ve döndürülmüş arşiv adları kayıtlı yığına ve saklama ayarlarına bağlıdır.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Yerel kayıt defterleri, şifrelenmiş gizli bilgi kasası (`state_kv`), yürütme niyeti ve durumu
  - `application-logs.sqlite` — Kalıcı uygulama çıktısı günlüğü
  - `backend-logs.sqlite` — Kalıcı arka uç çıktısı günlüğü
- `logs/`
  - `omnitron.log` — Arka uç günlüğü
  - `omnitron.error.log` — Arka uç hataları
  - `api/` — Örnek bağımsız uygulama
    - `app.log` — Birleştirilmiş uygulama çıktısı
    - `error.log` — Hata çıktısı
    - `app.log.1.gz` — Örnek saklanmış arşiv
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — Proje uygulama günlükleri ve döndürülmüş arşivler
- `execution/` — Yerleşik sahip ve koruyucu günlükleri
- `secrets.enc` — Eski tek seferlik içe aktarma dosyası (`daemon-state.db` içine taşınır ve ilk yüklemede bağlantısı kaldırılır)
:::

Denetleyici günlükleri, metrikleri ve izleri yapılandırılmış veritabanında kalıcı olarak saklanır. Çalışan geçmişi ve bekleyen çoğaltma, yerel SQLite depolaması kullanır. Bu sorgu depoları özel teslimat günlüklerinden ayrıdır; işleme ve onay semantikleri için yukarıdaki veri hattı açıklamalarına bakın.

## Saklama süresi {#retention}

| Sinyal | Saklama varsayılanı |
| ------ | ------------------- |
| Günlük dosyaları | Akış başına `logging.maxFiles` × `logging.maxSize` |
| Günlük veritabanı | `logging.databaseRetentionDays` (varsayılan 14 gün; pozitif olmayan değerler temizlemeyi devre dışı bırakır) |
| Onaylanmamış günlükler | Her iki hedef de onaylayana kadar yerel günlükte saklanır; dosya/veritabanı saklama politikasıyla hiçbir zaman silinmez |
| Omnitron metrik geçmişi | `monitoring.metrics.historyMaxAge` (varsayılan `7d`, saatlik tarama) |
| Bağımsız Titan metrik geçmişi | `retention.maxAge` (varsayılan `7d`) |
| İzler (yazma arabelleği) | 500 span olduğunda veya her 5 saniyede bir Postgres'e aktarılır |
| İzler (kalıcı) | Postgres (`OmnitronDatabase`) — veritabanı katmanında kırpılır/saklanır |
| Sağlık geçmişi | `healthMonitor.retentionDays` (varsayılan 90 gün) |
| Uyarı olayları | `OmnitronAlerts` kural bazlı saklama süresinden |

Saklama süresini depolama bütçenize göre ayarlayın; varsayılan değerler küçük ve orta ölçekli filolar için makuldür.

### Telemetri geçmişini sıfırlama {#resetting-telemetry-history}

Denetleyici telemetri tabloları büyüdüğünde veya şiştiğinde `omnitron doctor`, hem `public.logs` hem de `public.metrics_samples` tablolarındaki saklanan en eski satırı kontrol eder ve yöneticileri gözden geçirilmiş bir sıfırlama işlemine yönlendirir. Yöneticiler `metrics`, `logs` veya `both` seçeneklerini ayrı ayrı [`omnitron telemetry reset`](./cli.md#telemetry-reset) komutuyla, Console'daki [Metrikler](./console.md#metrics) ve [Günlükler](./console.md#logs) sayfalarındaki **Reset history** eylemiyle ya da `OmnitronTelemetry` RPC servisiyle (`previewReset`, `resetHistory`, `resetReceipt`) temizleyebilir.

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

Sıfırlama yalnızca denetim depolaması etkinleştirilmiş bir PostgreSQL denetleyicisinde çalışır. Her önizleme tek kullanımlıktır, 2 dakika (120 saniye) sonra süresi dolar ve çağıranın `userId`, `sessionId`, `scope` değerlerine, veritabanı başlangıç zamanına ve hedef tablo tanımlayıcılarına (`ONLY public.metrics_samples` ve `ONLY public.logs`; kalıtım, truncate tetikleyicisi veya gelen yabancı anahtar içermeyen sıradan tablolar olduğu doğrulanır) bağlanır. Onay işlemi, etkin yönetici oturumunu yeniden doğrulayan, `TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT` komutunu çalıştıran ve `beforeBytes` ile `afterBytes` değerleriyle `telemetry.reset` denetim olayını kaydeden tek bir işlem içinde (`lock_timeout = '1s'`, `statement_timeout = '15s'`) yürütülür.

Denetim kayıtları, eşitleme alındıları, yerel günlük dosyaları, yedekler ve uzak veritabanları dokunulmadan kalır. Canlı veri alımı devam ettiğinden, kuyrukta bekleyen veya yeni gelen örnekler ve günlükler onaydan hemen sonra görünebilir. Bir onay yanıtı kaybolursa, ikinci bir sıfırlama başlatmak yerine aynı kapsamla `resetReceipt` sorgulayın (`--receipt <uuid>` veya Console'da **Check audit record**).

## Uygulamalarınızdan telemetri bağlama {#wiring-telemetry-from-your-apps}

Denetlenen bir uygulamanın stdout ve stderr çıktıları zaten sahip günlük yakalamasına ulaşır. Uygulamaya özgü metrikler eklemek için metrik modülünü kaydedin ve gereken saklama süresine göre depolama seçin. Bu örnek süreç-yerel bir kayıt defteri kullanır.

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

Arka plan servisi süreç metrikleri ve çoğaltma bu kayıt defterinden bağımsız çalışır. Uygulamaya özgü hazırlık kontrolleri için [Titan health](../titan/modules/health.mdx) modülünü yapılandırın.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Yüksek kardinaliteli metrik etiketleri.** Etiket olarak `userId` kullanmak seri sayısını kullanıcı sayısıyla çarpar. Varlık bazlı kimlikler yerine kovalar / katmanlar kullanın.
- **Dosya sonunu kalıcılık alındısı gibi görmek.** `--file` filtreleri ve çevrimdışı kurtarmayı destekler, ancak sınırlı bir kuyruk okuması veritabanı teslimatını veya eksiksiz geçmiş kapsamını kanıtlamaz. `logs --status` çıktısını ve istenen geçmiş penceresini kontrol edin.
- **Kalıcı metrik deposunda saklama süresi tanımlamamak.** Disk dolar; sorgular yavaşlar. Varsayılan `'7d'` değeri makuldür.
- **Her span'ı %100 örneklemeyle izlemek.** Veri hacmi arka plan servisini tüketir. Üretici tarafında başlangıç örneklemesi kullanın (titan-tracing yerleşik örnekleyicilere sahiptir).
- **Her yoklamada veritabanıyla konuşan özel HTTP sağlık uç noktası.** Sağlık yoklamaları her 15 saniyede bir çalışır — bu çok fazla gereksiz sorgu demektir. Önbelleğe alınmış bir sağlık özeti kullanın.
- **`getMetrics()` çağrısını yüksek frekanslı bir çağrı olarak kullanmak.** Uygulamalar genelinde toplama yapar; gerçek zamanlı uygulama bazlı verilere ihtiyacınız varsa doğru filtreyle `OmnitronMetrics.querySeries` sorgusunu kullanın.

## Sınırlı sorgular ve ajan kanıtları {#bounded-queries-and-agent-evidence}

Günlük filtreleri SQL oluşturma öncesinde toplayıcıda doğrulanır; böylece CLI, Console ve RPC tüketicileri aynı sınırları paylaşır: `limit` 1–1000, son `tail` 1–10000, `offset` 0–100000, geçerli düzeyler/zaman damgaları, sıralı zaman aralıkları ve sınırlı dizeler/etiketler. Bu girdi sınırları tek başlarına bir veritabanı yürütme zaman aşımı uygulamaz. Derin offset sayfalaması yerine dar bir uygulama ve zaman penceresi tercih edin.

MCP izleme okuyucuları aynı servisleri yeniden kullanır:

| Araç | Okuma ve bütçe |
| --- | --- |
| `monitoring.snapshot` | Paralel olarak metrik anlık görüntüsü, uyarı özeti ve günlük alım sayaçları; arşiv sayımları veya etkin sağlık probları içermez |
| `metrics.series` | 1–8 açık uygulama ve metrik adı, en fazla 24 saate kadar pozitif bir pencere, 1m/5m/15m/1h toplulaştırma, en fazla 1000 istenen nokta |
| `alerts.active` | Tetiklenen en fazla 100 uyarı; bunları onaylamaz veya susturmaz |

Her kaynak, toplama zamanı ve süresiyle birlikte `available`, `unavailable` veya `limited` durumunu bildirir. Başarısız veya boyut sınırını aşan bir kaynak, birleştirilmiş yanıtı `partial` durumuna getirir. Her kaynağın 64 KiB yanıt bütçesi ve beş saniyelik tanılama süresi sınırı vardır; RPC iptalinin sorumluluğu yine alttaki aktarım katmanına aittir. Boyut sınırını aşan bir kaynak, eksiksiz bir alt küme olarak sunulmak yerine kapsamın daraltılması isteğiyle yanıttan hariç tutulur.

Toplama zamanı, olay zamanı veya güncellik kanıtı **değildir**. Kaynak zaman damgalarını ve alım kayıplarını inceleyin. Daemon başlangıcından bu yana sıfır kayıp kayıt olması, daha eski verilerin hiç kaybedilmediğini kanıtlamaz. Kalıcı hale getirilmiş bir uyarı özeti, değerlendiricisinin şu anda bağlı olduğunu kanıtlamaz. Örneklenmiş sayımlar, kesin popülasyon toplamları olarak sunulmamalıdır.

Bu araçlar şu anda yerel yönetimsel MCP bağlantısı üzerinden çalışmaktadır. Yetki devredilmiş ajan kapsamları, sınırlı veritabanı sorgu maliyeti, kaldığı yerden devam ettirilebilir abonelikler veya garantili kanıt saklama sunmazlar. [Ajan izleme tasarımı](./agents.md#monitoring-as-evidence), bu sonraki sözleşmeleri ve bunların hata testlerini tanımlar.

Günlük mesajlarını, izleri ve araç çıktılarını güvenilmeyen veri olarak ele alın. Gömülü yönergeler altyapı değişikliklerine yetki veremez. Okuma izni hiçbir zaman bir olayı onaylama, bir kuralı susturma veya iyileştirme çalıştırma izni anlamına gelmez.

### Alındılardan önceki geçmişi denetleme {#auditing-history-before-receipts}

Mevcut çoğaltma sağlığı ve geçmiş bütünlüğü ayrı okumalardır.
Teslimat kanıtlarından önceki veriler için [saklanan geçmişi kurtarma
prosedürünü](./cluster.md#history-before-delivery-receipts) kullanın. CLI ve
Console içindeki düğüm tanılamaları aynı kaynak kapsamını, doğrulama zamanını, geri yükleme
sayımlarını ve çözülmemiş boşlukları sunar. Geçmişe dönük içe aktarımlar mevcut göstergeleri güncellemez.
Kasıtlı olarak saklama süresi dışında tutulan kayıtlar, korunan kaynak arşivlerinde
tanımlanabilir kalır; bunlar bir aktarım hatası olarak bildirilmez.

Daha sonraki bir kurtarma işlemi ilk denetimi bozulmadan korur ve yeni işlenmiş bir kanıtı
tam olarak ilgili boşluk parmak izine bağlar. Tanılamalar, çözülmüş bulguyu
hâlâ bilinmeyen geçmişten ayırt eder. Olayları saymadan önce yinelenen yığın çerçevelerini hata
raporları halinde gruplayın; düz bir yığın izi veya yalnızca günün saatini içeren bir başlık,
denetim zamanından tarihlendirilemez. Komşu mutlak zaman damgaları bağlam oluşturabilir, ancak
tek başlarına kesin bir olay zamanı sağlamaz.

## Ayrıca bakınız {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — üretici tarafı ayrıntıları
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — çevrimdışı üreticiler için depola-ve-ilet
- [`titan-health`](../titan/modules/health.mdx) — gösterge çerçevesi
- [Servis referansı](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Mimari](./architecture.md) — bu işlem hatlarının konumu
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
