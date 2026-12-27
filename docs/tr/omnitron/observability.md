---
sidebar_position: 10
id: "tr/omnitron/observability"
slug: "/tr/docs/omnitron/observability"
title: "Gözlemlenebilirlik"
description: "Logların, metriklerin, izlerin ve sağlık sinyallerinin Omnitron üzerinden nasıl aktığı."
locale: "tr"
canonicalId: "omnitron/observability"
canonicalSha256: "aa95c78e64c88352"
---

# Gözlemlenebilirlik {#observability}

Denetlenen uygulamalar Titan ve Omnitron üzerinden log, metrik, iz ve sağlık sinyalleri üretebilir. Kullanılabilir sinyaller uygulama modüllerine, enstrümantasyona ve yapılandırılmış depolamaya bağlıdır. Çalışan bir daemon, eksiksiz enstrümantasyon bulunduğu anlamına gelmez. Temel kurulum ayrı bir Prometheus, Loki veya Tempo dağıtımı gerektirmez.

Bu sayfa söz konusu veri hatlarını uçtan uca açıklar; böylece bir sorun
çıktığında hangi ayarı değiştireceğinizi ve hangi depolama alanını
inceleyeceğinizi bilirsiniz.

`apps/omnitron/src/{observability,monitoring,services}/` dizini esas alınarak doğrulanmıştır.

## Dört veri hattı {#the-four-pipelines}

| Sinyal | Sorumlu | Depolama | Erişim |
| ------ | ------- | -------- | ------ |
| **Loglar** | Titan PM yakalama + `LogManager` + `LogCollectorService` | Özel SQLite teslimat günlükleri; uygulama bazlı dosyalar; PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metrikler** | `MetricsBridge`, Titan depolama ve `OmnitronSync` | Denetleyicilerde PostgreSQL, worker'larda SQLite geçmişi ve outbox | CLI ve Console `OmnitronMetrics` üzerinden sorgular |
| **İzler** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), yazma tamponlu | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Sağlık** | `OmnitronHealth` (uygulama/altyapı yoklamaları) + `OmnitronNodes` sağlık monitörü (filo) | state-store / düğüm geçmişinde kayan pencere | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM, çıktı yakalamayı hazır olma durumundan önce kurar; buna bir havuz tarafından değiştirilen worker'lar da dahildir. Başlatma anından EOF'a kadar her veri yolunu (pipe) tek bir UTF-8 okuyucu yönetir. Başarısız bir başlatma durumunda çıktının depolamaya ulaşması için bir `WorkerHandle` nesnesinin mevcut olması gerekmez. Farklı süreç örneklerinden gelen stdout ve stderr ayrı ayrı birleştirilir. Aynı kanonik kayıt; dosyaları, veritabanını ve çoğaltmayı (replication) besler.

Yerel teslimat dosyaları, yapılandırılmış Omnitron depolama dizini altındaki `data/application-logs.sqlite` ve `data/backend-logs.sqlite` dosyalarıdır. Bunlar `synchronous=FULL` ve özel izinlerle SQLite WAL kullanır. Bekleyen iletiler ve kesinleşmiş kayıtlar süreç değişimlerinden sağ çıkar. Onaylanmamış günlüklere en eskiden başlayarak silme (oldest-first eviction) uygulanmaz. Kurtarma işlemi yalnızca PID'yi değil, yazıcının ana makine önyükleme (host boot) ve süreç başlangıç kimliğini de denetler. Tamamlanmamış kayıtları periyodik olarak yeniden ziyaret eder; böylece devir işleminden sonra sonlanan önceki bir backend, bir sonraki yeniden başlatmaya kadar bu kayıtları sahipsiz bırakmaz. Özgün yazıcının yaşam süresi doğrulanamazsa bu baytlar açık bir tanılama ile beklemede kalır; bir yazıcı bunları hâlâ birleştiriyor olabileceği sürece kesinleştirilmezler. macOS'ta tüm süreç okuyucuları, önyükleme oturumu UUID'sini ve açıkça UTC olarak yakalanmış bir oluşturma zaman damgasını kullanır. Eski zaman damgaları saat dilimlerini korumazdı: değişen bir gösterim veya karma bir eski/UTC kimliği, yazıcının sonlandığını kanıtlamaz. Tamamlanmamış baytları, doğal sonlanma veya doğrulanmış bir ana makine önyükleme değişikliği gözlemlenene kadar beklemede kalır. Yakalama mekanizması kendi kayıt günlüğüne yazamazsa veri yolu duraklatılır ve aynı çerçeve yeniden denenir. Depolama kullanılabilirliğini izleyin: geri basınç, dolu bir veri yoluna yazmaya devam eden bir uygulamayı sonunda engelleyebilir.

Bir veritabanı yanıtı yalnızca kapsayan işlem (transaction) işlendikten (commit) sonra onaylanır. PostgreSQL onayı `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` ve günlük kaydı tutulan (logged) bir `logs` tablosu gerektirir. Kalıcı SQLite; `FULL`/`EXTRA` ile WAL veya `EXTRA` ile disk tabanlı bir geri alma günlüğü (rollback journal) gerektirir. Bir ikincil düğümün (slave) yerel satırları ile çoğaltma giden kutusu (outbox) tek bir işlemi paylaşır. Yeniden denemeler özgün kimlikleri (ID) korur; mevcut bir kimlik altındaki çakışan içerik korunur ve raporlanır, asla üzerine yazılmaz.

Veritabanı ve giden kutusu hataları, boş bir iletiye sahip bir `AggregateError` içindeki temel bağlantı hataları da dahil olmak üzere Titan'ın sınırlı tanılama biçimlendiricisini kullanır. Yaygın kimlik bilgisi biçimleri sansürlenir. Başarısız bir onay mevcut aktarımı (drain) reddeder ve aynı kayıtları daha sonraki bir yeniden deneme için saklar; sahip (owner) onayı veya kapatma sırasında anında döngüye girmez. CLI alım (ingestion) durumu ve Console aynı okumayı kullanır ve alım, yerel günlük (local-journal) ile sahip günlüğü (owner-journal) hatalarını ayrı ayrı gösterir. Daha eski bir backend tarafından bildirilen boş bir hata bile, ayrıntılarının kullanılamadığına dair açık bir bildirimle birlikte hâlâ bir hata olarak kabul edilir.

Dosya projeksiyonunun kendi onayı vardır. Ekleme yapmadan önce kayıt günlüğü, dosya kimliğini ve özgün konumu (offset) kaydeder. Bir çökmeden sonra, eşleşen tam baytlar bir kez kabul edilir; kanıtlanmış bir kısmi ekleme o konumdan yeniden oynatılır. İlgisiz veya değiştirilmiş baytlar bir tanılama kaydına yol açar ve olduğu gibi korunur. Döndürme (rotation) ve sıkıştırma, ekleme işlemleriyle sıralı (serialized) olarak yürütülür. Dosya saklama politikası, `maxSize`/`maxFiles` ayarlarına göre onaylanmış geçmiş arşivleri silebilir; bekleyen teslimat kayıtlarını silmez.

### Zaman ve çok satırlı iletiler {#time-and-multiline-messages}

- Yapılandırılmış bir ileti, sağlanan zaman damgasını korur. PostgreSQL mikrosaniyeleri saklar; özgün zaman damgası yakalama meta verilerinde de korunur. Sıralama hiçbir zaman yapay kesirli saniyeler üretmez. Yakalama sırası ve kararlı kimlikler (ID), olay zamanından ayrıdır.
- Yapılandırılmamış iletiler, üst sürecin veri yolundan ilk okuma yaptığı zamanı taşır. Bu yakalama zamanıdır; alt sürecin metni ne zaman ürettiğinin kanıtı değildir. Kayıt ayrıntısı `reported`, `captured`, `inferred` veya eski `observed` zamanını belirtir.
- JSON satırları açık sınırlar tanımlar. Girintili devam satırları ve bitişik yapılandırılmamış stderr çıktıları, bir sonraki yapılandırılmış sınıra veya 100 ms boşta kalma süresine kadar süreç/akış başına birleştirilir. Rastgele düz metin çıktılarının evrensel bir ileti sınırı protokolü yoktur; uygulama tarafından tanımlanan kesin sınırlar için satır sonu ile ayrılmış yapılandırılmış JSON kullanın.
- Bekleyen çok satırlı bir kayıt, kabul edilmiş sayılmadan önce kayıt günlüğüne yazılır. Kesintiye uğrayan bir sahip süreci, bu baytları kurtarılabilir durumda bırakır. 256 KiB üzerindeki fiziksel satırlar bağlantılı parçalar (linked fragments) kullanır; aşırı büyük çok satırlı kayıtlar bir devam referansını korur. Parça sınırları atılmış metinler değil, açık meta verilerdir.
- Yalnızca günün saatini içeren süslü (pretty) başlıklar bir tarih çıkarımı gerektirir. Geçmişe dönük tarihsiz çıktılar belirsizliğini korur; bu uygulama eski dosyalar için geriye dönük olarak zaman damgası uydurmaz.

### Dosyalar ve başlangıç hataları {#files-and-startup-failures}

Bağımsız uygulamalar `logs/{app}/app.log` dosyasına; proje uygulamaları ise `projects/{project}/{stack}/logs/{app}/app.log` dosyasına yazar. Error ve fatal kayıtları ayrıca `error.log` dosyasına da gider. JSON dosyaları `_omnitron` yakalama meta verilerini içerir. Arka plan servisi (daemon) `logs/omnitron.log` dosyasına yazar. Varsayılanlar `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true` olarak kalır; uygulama bazlı geçersiz kılmalar `observability.logging` kullanır.

Yerel giriş korumaları (native entry guards), Titan kullanılabilir hale gelmeden önceki içe aktarmaları ve başlatma aşamasını kapsar. UTC zamanı, kimlik, bileşen ve yığın izi (stack) içeren yapılandırılmış bir hatayı senkron olarak stderr'e raporlar ve `$OMNITRON_HOME/data/startup-failures` altında özel bir kaynak dosya saklarlar. Bir sonraki çalışan backend, atomik bir içe aktarma kontrol noktası (checkpoint) ile bu dosyaları kalıcı kayıt günlüğü üzerinden içe aktarır. Tekrarlanan başlatmalar satırı çoğaltmaz. Bu kaynak dosyaları kanıt olarak saklayın; bir depolama hatası yine de stderr'i kullanılabilir son hedef olarak bırakabilir.

Bellek içi kuyruk (tail), sınırlı bir kolaylık görünümüdür. Veritabanı geçmişi, kalıcı bekleyen teslimat ve döndürülmüş dosyalar farklı saklama sürelerine ve kullanılabilirliğe sahiptir; dolu bir canlı pencere, başka hiçbir kaydın bulunmadığının kanıtı değildir.

`LogManager.dispose()` sırasındaki dosya projeksiyonunun varsayılan beş saniyelik bir bütçesi vardır ve bu süre `LogManagerConfig.shutdownProjectionTimeoutMs` üzerinden yapılandırılabilir. İşlenmekte olan bir kayıt, kayıt günlüğü kapanmadan önce tamamlanır; bütçe dolduğunda bir sonraki kayıt ertelenir. Bu durum, takılı kalmış bir işletim sistemi G/Ç çağrısını değil, birikmiş işlerin boşaltılmasını sınırlar. Ertelenen kayıtlar ve ekleme niyetleri SQLite'ta kalır ve bir sonraki başlatmanın ardından aynı kimlikler ve konumlarla yeniden oynatılır. Eşzamanlı kapatma (disposal) çağrıları aynı tamamlanmayı bekler. Bu, türetilmiş dosyalardaki büyük bir birikimin sahip kapatma onayını süresiz olarak bekletmesini önler; yazılmamış kayıtları atmaz veya onaylamaz. Kapatma dışındaki açık bir `flush()` çağrısı dosya projeksiyonunu beklemeye devam eder.

### Sahip ve denetleyici günlükleri {#owner-and-supervisor-journals}

Yerleşik yürütme sahibi (execution owner), backend değiştirildiğinde bile worker havuzlarının sahipliğini elinde tutar. Yapılandırılmış stdout çıktısı; worker değiştirme nedenlerini (`max_lifetime`, `request_count`, `memory_limit`, `memory_warning`) ve süreç çıkışlarını içerir. Yalnızca stderr'in saklanması, JSON günlükleyicisi tarafından üretilen hatalar da dahil olmak üzere bu olayları kaybeder.

Oluşturulan launchd işleri hem stdout hem de stderr'i korur. Yerleşik modda yürütme sahibi `$OMNITRON_HOME/execution/owner-service.log` dosyasına, backend koruyucusu (guardian) ise `$OMNITRON_HOME/execution/supervisor.log` dosyasına yazar (geçersiz kılındığında yapılandırılmış yürütme dizini altına). Programatik birim oluşturma ayrı bir `stdoutLog` ayarlayabilir; aksi takdirde her iki akış da `stderrLog` dosyasını paylaşır. Yok sayılan, göreli ve kontrol karakteri içeren yollar reddedilir. Oluşturulan systemd birimleri her iki akışı da açıkça systemd günlüğüne (journal) yönlendirir:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Bu yerel denetleyici günlükleri, uygulama günlük arşivinden ve onun saklama politikasından ayrıdır. Bunlara ana makine günlük saklama politikası veya dosya döndürme uygulayın. Kurulu bir birimi düzenlemek, çalışan bir sürecin dosya tanımlayıcılarını yeniden bağlamaz. Eski ve yeni tanımları gözden geçirin, özgün çalışma zamanı ve özel yapılandırmayı koruyun ve kontrollü bir sahip yeniden başlatması planlayın; bu işlem sahibin uygulamalarını yeniden başlatır. Yalnızca backend devri, sahip günlüklemesini değiştirmez. Eski bir birim tarafından zaten atılmış olan kayıtlar yeniden oluşturulamaz.

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| Yöntem | Etki |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Kayıtları filtreler ve döndürür (not: tam metin filtresi `grep` değil `search` parametresidir; `limit`/`offset` ile sayfalanır) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Son `tail` adet kaydı (varsayılan 100) kronolojik sırayla döndürür — gerçek zamana yakın izleme (tailing) için yoklama (poll) yapın |
| `getLogStats()` | Kesin saklanan kayıt sayıları ve arşiv aralığı; yoklama tabanlı bir sağlık denetimi değil, analitik bir sorgudur |
| `getIngestionStats()` | Yakalama yeteneği, kalıcı bekleyen kayıt/bayt sayısı, sahip hataları, son onaylanan DB commit'i ve son yazma hatası; yoklama için düşük maliyetlidir |

`streamLogs`, bir itme (push) aboneliğinden ziyade yoklama dostu bir "son kayıtlar" çağrısıdır. `since` kendi zaman damgası sınırını içerir; satır kimliğine göre tekilleştirme yapın. Yanıt `tail` ile sınırlıdır; bu nedenle tam geçmiş pencerelerini veya canlı kuyruktan daha büyük yoğunluk patlamalarını incelemek için `queryLogs` kullanın.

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

Console **Günlükler** ve `omnitron logs --status`, `OmnitronLogs.getIngestionStats()` yönteminden gelen aynı okumayı kullanır. Durum, bağlı olan backend'i açıklar; günlük tablosunda uzak bir düğümün seçilmesi yerel bir alım sayacını uzak kanıta dönüştürmez. Uzak teslimat yolu için düğüm çoğaltma tanılamalarını inceleyin.

`lastCommitAt`, en yeni olay zaman damgası değil, başarılı bir veritabanı commit zamanıdır. `journal.pending` teslim edilmeyi bekleyen kayıtları içerir ve `journal.assembling` hâlâ birleştirilmekte olan iletileri belirtir. `ownerPending`, gözlemlenen sahip birikimidir. `lastError`, `ownerError` ve günlük hataları başarısızlığı açıklar; kullanılamayan veya daha eski bir backend'deki sıfır değeri hiçbir zaman kanıt yerine konmaz. Sayaçlar, geçmiş verilerin asla kaybolmadığının kanıtını değil, bu toplayıcının yaşam süresini açıklar.

`capture: legacy-owner`, çalışan yürütme sahibinin kalıcı protokolden yoksun olduğu anlamına gelir. Yalnızca backend güncellemesi; eski kırpmaları, uçucu olay birikimini veya eksik veri yolu zaman damgalarını onaramaz. Yürütme sahibini güncellemek onaylı bir uygulama yeniden başlatması gerektirir. Sessiz bir geri alma (rollback) olarak yeni bir yürütme sahibiyle eski bir backend kullanmayın: tüm kayıt günlüklerini koruyarak eşleşen bir sahip/backend çiftini geri yükleyin.

Eski bir yürütme sahibini değiştirmeden önce; kesin sahip/backend sürüm çiftini, denetim yapılandırmasını, uygulama envanterini, yeniden başlatma yapılandırmasını ve çevrimiçi SQLite yedeklerini kaydedin. Aday sürümü ve geri alma sürümünü aynı bağımlılık kapanımı (dependency closure) ile hazırlayın. Uygulamaları durdurmadan önce, aday sürümü, ana makinenin gerçek Node yürütülebilir dosyasını, preload argümanlarını ve arka plan servisinin çalışma dizinini kullanarak izole süreçlerde önyükleme (bootstrap) bildirimlerini okuyun. Tek başına bir paket içe aktarma denetimi alt süreç yüklemesini test etmez. Çerçeve preload'ları, arka plan servisi çalışma dizinini değiştirdiğinde bile kurulu çalışma zamanından çözümlenmelidir; uygulama tanımları tarafından görülen dizini koruyun.
Uygulamaları zarifçe boşaltın, her iki denetleyiciyi de durdurun, sahip ve backend'i gözden geçirilmiş tek bir çift olarak değiştirin, ardından kaydedilmiş envanteri ve izleme durumunu geri yükleyin. Bir sahip yeniden başlatması mevcut veri yollarını ve worker iş parçacıklarını aktaramaz; sıradan backend devirleri kesintisiz olsa bile kontrollü bir uygulama bakım penceresi gerektirir.

Geçişi yalnızca CLI ve Console kalıcı yakalama bildirdikten, veritabanında onaylanmış bir commit bulunduktan, sahip/günlük hataları ortadan kalktıktan ve bekleyen kayıtlar onaylandıktan sonra kabul edin. Uygulama sağlığını, RPC/çoğaltma ilerlemesini ve değişmez deney kimliklerini ayrı denetimler olarak doğrulayın. Çalışan bir süreç tek başına yeterli değildir. Geri alma işlemi, tüm güncel verileri ve teslimat günlüklerini koruyarak kaydedilmiş sürüm çiftini ve denetim yapılandırmasını geri yükler; daha yeni yazmaların üzerine eski bir veritabanı anlık görüntüsü geri yüklemeyin. Özgün yakalama kanıtı olmayan geçmiş kayıtlar yükseltmeden sonra da bu sınırlamayı korur; özgün zaman damgaları yeniden etiketlenerek yeniden oluşturulamaz.


Sıkıştırılmış günlük satırları olay zamanını gösterir; genişletilmiş meta veriler yakalama kimliğini, süreci, akışı, sırayı, tam zaman damgasını ve zaman temelini içerir. CLI JSON çıktısı da aynı meta verileri içerir. `LogEntryDto.timestamp` uyumluluk için epoch milisaniyesi olarak kalır; özgün kesirli hassasiyeti incelemek için meta verileri kullanın.

## Metrikler {#metrics}

### Akış {#flow}

Daemon, süreç gözlemlerini Titan üzerinden toplar. Worker örnekleri tek bir SQLite işlemi (transaction) içinde yerel geçmişe ve çoğaltma giden kutusuna (replication outbox) girer. Denetleyici (controller) bekleyen girdileri çeker ve oluşan geçmişi PostgreSQL'e yazar. CLI ve Console aynı depolama tanılamasını okur. Bkz. [metrik veri akışı](./architecture.md#data-flow--metrics-aggregation).

### Metrik kalıcılığı ve doğrulaması {#metric-persistence-and-confirmation}

Daemon'ın metrik geçmişi Titan'ın SQL bağdaştırıcılarını kullanır: master düğümlerde PostgreSQL ve güncel slave daemon'larda SQLite. Console geçmiş sorguları, CLI tanılamaları ve `metrics-storage` sağlık göstergesi aynı depoya işaret eder. Yalnızca yazma amaçlı ikinci bir metrik tablosu tutulmaz.

- Yerel bir toplama çağrısı bir ölçümü kuyruğa alır. `flush()`, seçilen depolamanın kuyruktaki yazma işlemlerini tamamladığını doğrular; `recordDurable()` kalıcı bir işleme (commit) makbuzu döndürür veya reddeder.
- Bir slave, her metriği ve çoğaltma giden kutusu girdisini atomik olarak işler (commit). Bekleyen kuyruğu, daemon değişiminden ve veritabanına yeniden bağlanmadan etkilenmeden korunur.
- Bir master, alınan metriği ve `sync_ingested` sonucunu atomik olarak işler. Yanıtın kaybolması durumunda aynı kaynak girdi bekleyen durumda kalır; yeniden oynatma (replay) metriği iki kez yazmadan mevcut sonucu döndürür.
- Özgün örnek zaman damgaları ve kaynak düğüm etiketleri aktarım boyunca korunur. Canlı Prometheus kayıt defteri (registry) işlemden (commit) sonra güncellenir ve geçmiş veritabanı değildir.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

İlk komut `storage.status` bilgisini ve Console'un Metrics sayfasında gösterilen aynı özet/ayrıntıyı içerir. Kalıcı, geçici (volatile) ve bilinmeyen depolamayı, kuyruktaki örnekleri/baytları, tamamlanan yazmaları, hataları, saklama (retention) hatalarını ve bilinen kayıpları ayırt eder. Toplama/yazma sayaçları, doğrulanmış yeniden denemeler dahil olmak üzere geçerli MetricsService örneğini tanımlar. İçe aktarılan geçmiş ve gelen çoğaltma işlemelerinin kendi kanıtları vardır; çoğaltma makbuzu sayaçları izleme dönemlerini (epoch) diskte saklar. Başarılı bir RPC çağrısı veya boş bir kuyruk, veritabanı doğrulamasının yerine geçmez.

`015_persistent_metrics` geçişi (migration), Omnitron'ın mevcut Kysera tabanlı geçiş yaşam döngüsü aracılığıyla Titan'ın `metrics_samples` tablosunu ve indekslerini oluşturur. Yerleşik (resident) bir arka uç için, devir teslimden (handoff) önce incelenmiş eklemeli (additive) şema geçişini hazırlayın/uygulayın; birebir geri alma çalışma zamanını ve makbuzunu saklayın. Arka ucu geri almak için ters geçiş (down migration) çalıştırmayın. Slave güncellemeleri yerel SQLite şema başlatıcısını kullanır. Uygulamaların doğrudan bir Kysera bağımlılığına ihtiyacı yoktur.

Eski doğrulanmamış makbuzlar tarihsel kanıt olarak saklanır. Bir sürüm yükseltme bunları onaylayamaz. `omnitron --json node reconcile <node>`, saklanan metrik yüklerini veritabanıyla karşılaştırır; `--restore` eksik örnekleri açıkça onarır ve yeni işleme (commit) kanıtları kaydeder. Özgün beyanlar değişmeden kalır. Console ve CLI sonraki doğrulama/geri yükleme işlemlerini ayrı olarak gösterir; bkz. [uzlaştırma sınırları ve kurtarma](./cluster.md#reconcile-historical-metric-receipts). Bir master güncellemesi yeni teslimatlar için doğrulamayı hemen iyileştirir; kaynak yoklama üreticisi ise yalnızca kendi arka ucu güncellendikten sonra atomik giden kutusuna geçer.

Sıradan toplama arabellekleri işlemeden (commit) önce sınırlı ve geçicidir. Varsayılan değer 50.000 örnek / 16 MiB'dir; taşma raporlanır, hiçbir zaman kalıcı olarak işlenmiş kabul edilmez. Grafik geçmişi, Titan'ın saklama politikasına aktarılan `monitoring.metrics.historyMaxAge` (varsayılan `7d`) ayarını kullanır. Örneğin `historyMaxAge: '24h'` bir günü tutar. Eski sayısal `monitoring.metrics.retention` alanı SQL geçmişini kontrol etmez. Grafik geçmişini budama ve teslim edilmiş çoğaltma girdilerini budama ayrı işlemlerdir. Dayanıklı çağrılar, veritabanı ayarları, sorgu bütçeleri ve isteğe bağlı depolama bağdaştırıcıları için [Titan metrik sözleşmesine](../titan/modules/metrics.mdx) bakın.

### Üretici tarafı — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts`, daemon içi köprüdür ve şu işlevleri yerine getirir:

- Daemon servisleri tarafından paylaşılan `MetricsService` bileşenini barındırır.
- Daemon içi metrikleri (RPC çağrı sayıları, uygulama denetim olayları, altyapı uzlaştırıcı sonuçları) uygulama tarafındaki metriklerle aynı tempoda depolamaya aktarır.
- Uygulama bazlı serilerin yanında daemon düzeyinde `omnitron_*` serilerini üretir.

### Uygulama metrikleri ve worker çoğaltması {#application-metrics-and-worker-replication}

Uygulamaya özgü enstrümanlar için `TitanMetricsModule` modülünü içe aktarın. Bellek içi bir uygulama kayıt defteri, örnekleri o süreçte tutar. Uygulama kendi saklanan geçmişine ihtiyaç duyduğunda kalıcı bir depolama bağdaştırıcısı yapılandırın. [Titan metrik kılavuzu](../titan/modules/metrics.mdx), örneklerin kaydedilmesi, sorgulanması ve diske yazılmasını (flush) kapsar.

Daemon, denetlediği süreçlerden örnekler alır. Bir worker, örnekleri ve çoğaltma girdilerini tek bir SQLite işlemi içinde yazar. Denetleyici girdileri kimliği doğrulanmış ağ (mesh) üzerinden çeker, teslimat kanıtını işler ve kaynağa onay gönderir. Kalıcılığı ve çoğaltma birikimini (backlog) incelemek için `omnitron --json metrics` ve düğüm tanılamalarını kullanın. Daha eski kaynaklar farklı kanıt kapsamına sahip olabilir.

### Okuma tarafı — `OmnitronMetrics` (`titan-metrics` paketinden) {#read-side--omnitronmetrics-from-titan-metrics}

Daemon, Titan'ın metrik servisi üzerinde rol korumalı `OmnitronMetricsRpcService` cephesini (facade) kaydeder. Web uygulaması ve CLI aynı sözleşmeleri kullanır.

Tam API — `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus` ve kısıtlı bakım işlemleri — için [titan-metrics belgelerine](../titan/modules/metrics.mdx) bakın.

### Prometheus scrape uç noktası — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts`, RPC yüzeyinin *yanında* küçük ve bağımsız bir HTTP sunucusu çalıştırır; böylece mevcut bir Prometheus sunucusu doğrudan daemon'dan veri çekebilir (scrape):

- `GET /metrics` → text/plain Prometheus sunumu (uygulama bazlı gauge değerleri yenilendikten sonra `metrics.getPrometheusText()`).
- `GET /healthz` (ve `/health`) → canlılık yoklamaları (liveness probes) için `ok`.
- Diğer her şey → 404; GET dışındaki istekler → 405.

Port varsayılan olarak `httpPort + 3` (≈ `9803`) değerindedir; toplu sayaçların ağ genelinde açığa çıkmaması için **varsayılan olarak `127.0.0.1`** adresine bağlanır. Uzaktan veri çekmek (scrape) için `0.0.0.0` adresine bağlayın **ve** bir taşıyıcı belirteç (`authToken`) ayarlayın — bu durumda `/metrics` için `Authorization: Bearer <token>` gerekir (sabit zamanlı karşılaştırılır); `/healthz` herkese açık kalır. Belirteç olmadan loopback dışı bir adrese bağlanmak belirgin bir uyarı günlüğü oluşturur.

Dolayısıyla "dağıtılacak ayrı bir Prometheus yok" temel yaklaşımı hâlâ geçerlidir — ancak Prometheus *çalıştırıyorsanız*, RPC okuma yolu yerine onu yönlendirmeniz gereken uç nokta budur.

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

Bu, gösterge panelinin genel bakış kartları tarafından kullanılan standart "herkes ne kullanıyor" anlık görüntüsüdür.

### CLI {#cli-1}

```bash
omnitron metrics                    # all apps
omnitron metrics api                # one app
omnitron --json metrics             # NDJSON
```

Zaman serisi sorguları (`OmnitronMetrics.querySeries`) için web uygulamasını kullanın — `OmnitronMetrics` daemon tarafından barındırılan bir servistir, bu nedenle (yönetilen bir uygulama içinde çalışan servisleri hedefleyen) `omnitron exec` üzerinden erişilemez.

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
| `ingestBatch({spans})` | Birden fazla span gönderir |
| `getTrace({traceId})` | Tek bir iz (tüm span'larıyla birlikte) |
| `queryTraces(filter)` | Servis / işlem / süre / etiketler / zamana göre filtreler |
| `getServiceMap()` | Türetilmiş `service_a → service_b` çağrı grafiği |

Depolama bellek içi bir halka (ring) değil, **Postgres tabanlıdır**: `TraceCollectorService` span'ları yazma arabelleğinde toplar (arabellek 500 span'a ulaştığında veya her 5 saniyede bir `OmnitronDatabase`'e boşaltır) ve `getTrace` / `queryTraces` / `getServiceMap` bu tabloya karşı SQL sorguları çalıştırır.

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

Özel bir `omnitron traces` komutu yoktur. `OmnitronTraces` daemon tarafından barındırılan bir RPC servisidir ve `omnitron exec` yalnızca *yönetilen bir uygulama içindeki* servislere ulaşır (uygulama adına göre yönlendirir) — bu nedenle iz API'si CLI yerine web uygulamasının `/traces` sayfası tarafından kullanılır.

## Operasyonel hatalar {#operational-failures}

[Tanılama kılavuzu](./diagnostics.md), hata yakalamayı, CLI ve Console'daki kurtarma durumunu ve Titan bildirimleri aracılığıyla isteğe bağlı iletimi açıklar. Çalışma zamanı göstergesi, çözülmemiş daemon hatalarını uygulama süreci ve altyapı sağlığından bağımsız olarak raporlar.

### Tek bir düğümden uyarı teslimatını doğrulama {#alert-drill}

Denetleyici uzak bir worker'dan gelen kritik bir olayı görüntüleyebilir mi? Bir yönetici, kayıtlı ağ (mesh) üzerinden **TEST** olarak işaretlenmiş bir olay gönderebilir. Bu, Alerts geçmişine gerçek bir olay yazar. Kayıtlı bir uzak düğüm seçin ve tam ID'sini kullanın.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Gözlem | Neyi kanıtlar |
| --- | --- |
| Verilmiş bir bilet (ticket) ve olay ID'si | Worker testi kuyruğa almıştır. Teslimat hâlâ beklemektedir. |
| Doğrulanmış kanıt | Denetleyici o olay için saklanan makbuzları doğrulamıştır. |
| Eşleşen çözülmüş bir geçmiş girdisi | Test, denetleyicinin o düğüme ait son Alerts kayıtlarında özgün tetiklenme ve çözülme zamanlarıyla birlikte görünür. |

CLI her üç aşamayı da denetler. Zaman aşımına uğrarsa, döndürülen bileti ve varsa kanıtları saklayın. Yeni bir tatbikat başlatmadan önce bu bileti `OmnitronNodes.inspectAlertDrill` ile inceleyin. Yeni bir komut başka bir olay oluşturur. Sonuç denetleyicinin Alerts geçmişini kapsar. Harici bildirim kanallarını ayrı olarak kontrol edin.

`--reconnect` seçeneğini yalnızca daemon'ların boşta olduğu bir bakım penceresinde ekleyin. Bu seçenek, teslimattan önce seçilen düğümün yönetim bağlantısını yeniden kurar.

## Sağlık {#health}

İki düzey vardır: **uygulama/altyapı sağlığı** (`OmnitronHealth` üzerinden
isteğe bağlı yoklamalar) ve **düğüm sağlığı** (makineler arası
erişilebilirlik). Bunların üzerinde ise arka plan servisinin kendi `/health`
özeti için canlı durumu toparlayan **titan-health göstergeleri** yer alır.

### `OmnitronHealth` — etkin yoklama {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
`OmnitronHealth` olarak sunulur), orkestratörün uygulama sağlığını etkin
HTTP/TCP yoklamalarıyla birleştirir. CLI, Console ve ajan araçları bu ortak
servisi okur:

- **Uygulama sağlığı** — gözetim altındaki işçi (worker) tarafından döndürülen alan denetimleri.
  Başarısız bir denetim veya başarısız bir RPC, süreç çevrimiçi olsa bile görünür kalır.
- **Bildirilen hazırlık durumu (readiness)** — uygulama tarafından sağlandığında,
  yapılandırılmış hazırlık ölçümleri varsayılan HTTP uç noktasının yerini alır.
- **HTTP** — uygulamanın yayımlanan portunda GET `/health` isteği gönderilir; HTTP 200 beklenir.
- **TCP** — bildirilen altyapı servislerinin yayımlanan portlarına bağlantı kurulur.
- **Süreç canlılığı (liveness)** — ayrı olarak raporlanır; başarısız denetimleri geçersiz kılmaz.

Sağlık kancaları `{ status, checks: [{ name, status, message }] }` yapısını döndürmelidir.
Özel `details` alanları bu sözleşmenin parçası değildir: eyleme geçirilebilir nedeni
denetimin `message` alanına yazın. Yalnızca `degraded` veya `unhealthy` kararı döndüren
bir kanca bile toplu raporun başarısız sayılmasına neden olur. `omnitron --json health-check [app]`
aynı denetimleri, sağlıksız (`unhealthy`) veya bozulmuş (`degraded`) bir rapor için sıfırdan farklı bir çıkış koduyla döndürür.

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
titan-health göstergesidir (adı `'apps'`) — bir ağ yoklayıcısı **değildir**.
`orchestrator.list()` çıktısını okur ve *süreç durumuna* göre derecelendirir:
yönetilen tüm uygulamalar çevrimiçi olduğunda `healthy`, bazıları çökmüş/hatalı
olduğunda `degraded`, `critical` bir uygulama kapalı olduğunda `unhealthy`.
Yukarıdaki uygulama başına HTTP/TCP yoklama yolunu değil, arka plan servisinin
toplu `/health` özetini besler.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` ise bunun
altyapı karşılığıdır (adı `'docker'`). `InfrastructureService.getState()`
üzerinden okuma yapar ve yönetilen her konteynerin bildirilen `status` / `health`
bilgisini toplar — kendisi Docker sağlık denetimleri çalıştırmaz veya bir TCP
yoklamasına geri düşmez; altyapı servisinin önbelleğe alınmış durumunu raporlar.

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| Yöntem | Etki |
| ------ | ---- |
| `checkApp({appName, port?})` | Tek bir uygulamayı isteğe bağlı olarak yoklar |
| `checkApps()` | Her uygulamayı yoklar |
| `checkInfrastructure()` | Her altyapı konteynerini yoklar |
| `checkAll()` | Tam platform sağlık raporu üretir |

### `OmnitronNodes` sağlığı (makineler arası) {#omnitronnodes-health-cross-machine}

Filo düğümleri (`OmnitronNodes` içinde kayıtlı olanlar) için
**health-monitor** ayrı olarak çalışır:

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
| `uptimeIntervalMs` | `86_400_000` (çalışma süresi çubuğu segmenti başına 24 sa) |

Düğüm başına geçmiş 90 gün boyunca saklanır ve web uygulamasında
yeşil/sarı/kırmızı **çalışma süresi çubukları (uptime bars)** olarak gösterilir.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Tümünü bir araya getirme — arka plan servisinin sakladıkları {#putting-it-together--what-the-daemon-stores}

Varsayılan depolama dizini `~/.omnitron/` konumudur; `OMNITRON_HOME` ve açık
depolama ayarları bu dizini başka bir yere taşıyabilir. Seçili dosyalar aşağıda
gösterilmiştir. Uygulama adları ve döndürülen arşiv adları kayıtlı yığına (stack)
ve saklama ayarlarına bağlıdır.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Yerel kayıtlar, yürütme amacı ve durumu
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
- `execution/` — Yerleşik sahip ve koruyucu (guardian) günlükleri
- `secrets.enc` — Şifrelenmiş dosya sağlayıcısı gizli bilgileri
:::

Denetleyici (controller) günlükleri, metrikleri ve izleri yapılandırılmış
veritabanında kalıcı hale getirilir. İşçi geçmişi ve bekleyen çoğaltma yerel
SQLite depolamayı kullanır. Bu sorgu depoları özel teslimat günlüklerinden
ayrıdır; işleme (commit) ve onay (acknowledgment) semantiği için yukarıdaki
veri hattı açıklamalarına bakın.

## Saklama (Retention) {#retention}

| Sinyal | Saklama varsayılanı |
| ------ | ------------------- |
| Günlük dosyaları | Akış başına `logging.maxFiles` × `logging.maxSize` |
| Günlük veritabanı | `logging.databaseRetentionDays` (varsayılan 14 gün; pozitif olmayan değer temizlemeyi devre dışı bırakır) |
| Onaylanmamış günlükler | Her iki hedef de onaylayana kadar yerel günlükte (journal) tutulur; dosya/veritabanı saklama süresiyle asla silinmez |
| Omnitron metrik geçmişi | `monitoring.metrics.historyMaxAge` (varsayılan `7d`, saatlik tarama) |
| Bağımsız Titan metrik geçmişi | `retention.maxAge` (varsayılan `7d`) |
| İzler (yazma arabelleği) | 500 span olduğunda veya her 5 sn'de bir Postgres'e aktarılır |
| İzler (kalıcı) | Postgres (`OmnitronDatabase`) — DB katmanında kırpma/saklama yapılır |
| Sağlık geçmişi | `healthMonitor.retentionDays` (varsayılan 90 gün) |
| Uyarı olayları | `OmnitronAlerts` kural başına saklama ayarından |

Saklama sürelerini depolama bütçenize göre ayarlayın; varsayılanlar
küçük ve orta ölçekli filolar için makul değerlerdir.

## Uygulamalarınızdan telemetri bağlama {#wiring-telemetry-from-your-apps}

Gözetim altındaki bir uygulamanın stdout ve stderr çıktıları zaten sahip (owner) günlük yakalamasına ulaşır. Uygulamaya özgü metrikler eklemek için metrik modülünü kaydedin ve gereken saklama süresine göre depolamayı seçin. Bu örnek süreç-yerel (process-local) bir kayıt defteri kullanır.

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

Arka plan servisi süreç metrikleri ve çoğaltma, bu kayıt defterinden bağımsız çalışır. Uygulamaya özgü hazırlık (readiness) denetimleri için [Titan sağlık modülünü](../titan/modules/health.mdx) yapılandırın.

## Kaçınılması gereken örüntüler (Anti-patterns) {#anti-patterns}

- **Yüksek kardinaliteli metrik etiketleri.** Etiket olarak `userId` kullanmak
  seri sayısını kullanıcı sayısıyla çarpar. Varlık başına kimlikler yerine
  kovalar (buckets) / katmanlar (tiers) kullanın.
- **Dosya sonu takibini (file tail) kalıcılık makbuzu gibi değerlendirmek.** `--file` filtreleri ve çevrimdışı kurtarmayı destekler, ancak sınırlı bir tail çıktısı veritabanına teslimatı veya eksiksiz geçmiş kapsamını kanıtlamaz. `logs --status` çıktısını ve istenen geçmiş penceresini kontrol edin.
- **Kalıcı metrik deposunda saklama süresi tanımlamamak.** Disk dolar;
  sorgular yavaşlar. Varsayılan `'7d'` makul bir değerdir.
- **Her span'i %100 örnekleme ile izlemek.** Hacim arka plan servisini
  çökertir. Üretici tarafında başlangıç örneklemesi (head sampling) kullanın
  (titan-tracing yerleşik örnekleyicilere sahiptir).
- **Her yoklamada veritabanıyla konuşan özel HTTP sağlık uç noktası.** Sağlık
  yoklamaları her 15 sn'de bir çalışır — bu çok fazla gereksiz sorgu demektir.
  Önbelleğe alınmış bir sağlık özeti kullanın.
- **`getMetrics()` çağrısını yüksek frekanslı bir çağrı olarak kullanmak.**
  Uygulamalar arasında toplama yapar; gerçek zamanlı uygulama başına veriye
  ihtiyacınız varsa `OmnitronMetrics.querySeries` metodunu doğru filtreyle sorgulayın.

## Sınırlandırılmış sorgular ve ajan kanıtları {#bounded-queries-and-agent-evidence}

Günlük filtreleri SQL oluşturulmadan önce toplayıcıda doğrulanır; bu nedenle CLI, Console ve RPC tüketicileri aynı sınırları paylaşır: `limit` 1–1000, son `tail` 1–10000, `offset` 0–100000, geçerli düzeyler/zaman damgaları, sıralı zaman aralıkları ve sınırlandırılmış dizeler/etiketler. Bu girdi sınırları tek başlarına bir veritabanı yürütme zaman aşımı (deadline) dayatmaz. Derin offset sayfalaması yerine dar bir uygulama ve zaman penceresi tercih edin.

MCP izleme okuyucuları aynı servisleri yeniden kullanır:

| Araç | Okuma ve bütçe |
| --- | --- |
| `monitoring.snapshot` | Metrik anlık görüntüsünü, uyarı özetini ve günlük alım sayaçlarını paralel olarak okur; arşiv sayılarını veya etkin sağlık yoklamalarını içermez |
| `metrics.series` | 1–8 açık uygulama ve metrik adı, en fazla 24 saate kadar pozitif bir pencere, 1m/5m/15m/1h toplama (aggregation), en fazla 1000 istenen nokta |
| `alerts.active` | En fazla 100 tetiklenmiş uyarı; bunları onaylamaz (acknowledge) veya susturmaz |

Her kaynak; toplama zamanı ve süresiyle birlikte `available`, `unavailable` veya `limited` durumu bildirir. Başarısız olan veya boyut sınırını aşan bir kaynak, birleşik yanıtı `partial` yapar. Her kaynağın 64 KiB yanıt bütçesi ve beş saniyelik tanılama zaman sınırı vardır; altta yatan aktarım katmanı RPC iptalinin sahibi olmaya devam eder. Boyut sınırını aşan bir kaynak, eksiksiz bir alt küme gibi sunulmak yerine kapsamın daraltılması isteğiyle tutulur.

Toplama zamanı, olay zamanı veya güncellik kanıtı **değildir**. Kaynak zaman damgalarını ve alım kaybını inceleyin. Arka plan servisinin başlangıcından bu yana sıfır düşürülen kayıt olması, daha eski verilerin hiçbir zaman kaybedilmediğini kanıtlamaz. Kalıcı hale getirilmiş bir uyarı özeti, değerlendiricisinin şu anda bağlı olduğunu kanıtlamaz. Örneklenmiş sayımlar kesin popülasyon toplamları olarak sunulmamalıdır.

Bu araçlar şu anda yerel yönetimsel MCP bağlantısı üzerinden çalışmaktadır. Yetki devredilmiş ajan kapsamları, sınırlandırılmış veritabanı sorgu maliyeti, sürdürülür abonelikler veya garantili kanıt saklama sunmazlar. [Ajan izleme tasarımı](./agents.md#monitoring-as-evidence), bu sonraki sözleşmeleri ve hata testlerini belirtir.

Günlük iletilerini, izleri ve araç çıktılarını güvenilmeyen veri olarak ele alın. Gömülü yönergeler altyapı değişikliklerine yetki veremez. Okuma izni hiçbir zaman bir olayı onaylama, bir kuralı susturma veya iyileştirme çalıştırma izni anlamına gelmez.

### Teslimat makbuzları öncesindeki geçmişi denetleme {#auditing-history-before-receipts}

Güncel çoğaltma sağlığı ve geçmiş bütünlüğü ayrı okumalardır.
Teslimat kanıtından önceki veriler için [saklanan geçmiş kurtarma
prosedürünü](./cluster.md#history-before-delivery-receipts) kullanın. CLI ve
Console'daki düğüm tanılamaları aynı kaynak kapsamını, doğrulama zamanını,
geri yükleme sayılarını ve çözülmemiş boşlukları gösterir. Geçmişe dönük içe
aktarımlar mevcut göstergeleri (gauges) güncellemez. Kasıtlı olarak saklama
süresi dışında bırakılan kayıtlar korunan kaynak arşivlerinde tanımlanabilir
kalır; aktarım hatası olarak raporlanmazlar.

Daha sonraki bir kurtarma işlemi ilk denetimi bozulmadan korur ve yeni işlenmiş
bir kanıtı tam boşluk parmak izine (gap fingerprint) bağlar. Tanılamalar, çözülen
bulguyu hâlâ bilinmeyen geçmişten ayırt eder. Olayları saymadan önce yinelenen
yığın çerçevelerini (stack frames) hata raporları halinde gruplayın; düz bir
yığın izi (stack trace) veya yalnızca günün saatini içeren bir üstbilgi, denetim
zamanından tarihlendirilemez. Komşu mutlak zaman damgaları bağlam oluşturabilir,
ancak tek başlarına kesin bir olay zamanı sağlamaz.

## Ayrıca bakınız {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — üretici tarafı ayrıntıları
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — çevrimdışı üreticiler için sakla-ve-ilet (store-and-forward)
- [`titan-health`](../titan/modules/health.mdx) — gösterge çerçevesi
- [Servis referansı](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Mimari](./architecture.md) — bu veri hatlarının bulunduğu yer
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
