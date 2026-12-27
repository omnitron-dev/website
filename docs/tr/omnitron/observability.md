---
sidebar_position: 10
id: "tr/omnitron/observability"
slug: "/tr/docs/omnitron/observability"
title: "Gözlemlenebilirlik"
description: "Günlüklerin, metriklerin, izlerin ve sağlık sinyallerinin Omnitron içerisindeki akışı."
locale: "tr"
canonicalId: "omnitron/observability"
canonicalSha256: "ceb9b6c089655e9e"
---

# Gözlemlenebilirlik {#observability}

Denetlenen uygulamalar Titan ve Omnitron üzerinden günlük, metrik, iz ve sağlık sinyalleri üretebilir. Kullanılabilir sinyaller uygulama modüllerine, enstrümantasyona ve yapılandırılmış depolamaya bağlıdır. Çalışan bir arka plan servisi (daemon), enstrümantasyonun eksiksiz olduğu anlamına gelmez. Temel kurulum için ayrı bir Prometheus, Loki veya Tempo dağıtımı gerekmez.

Bu sayfa, bir sorun çıktığında hangi ayarı değiştireceğinizi ve hangi depolamayı inceleyeceğinizi bilmeniz için bu veri hatlarını uçtan uca açıklar.

`apps/omnitron/src/{observability,monitoring,services}/` dizinlerine göre doğrulanmıştır.

## Dört veri hattı {#the-four-pipelines}

| Sinyal | Sorumlu | Depolama | Erişim |
| ------ | ------- | -------- | ------ |
| **Günlükler** | Titan PM yakalama + `LogManager` + `LogCollectorService` | Özel SQLite teslimat günlükleri; uygulama bazlı dosyalar; PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metrikler** | `MetricsBridge`, Titan depolama ve `OmnitronSync` | Denetleyicilerde PostgreSQL, worker düğümlerde SQLite geçmişi ve giden kutusu (outbox) | CLI ve Console, `OmnitronMetrics` üzerinden sorgular |
| **İzler** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), yazma arabelleğiyle (write-buffered) | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Sağlık** | `OmnitronHealth` (uygulama/altyapı yoklamaları) + `OmnitronNodes` sağlık izleyicisi (filo) | durum deposunda (state-store) / düğüm geçmişinde kayan pencere | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM, bir havuz tarafından değiştirilen worker'lar da dahil olmak üzere, hazırlık (readiness) aşamasından önce çıktı yakalamayı kurar. Başlatma anından EOF'a kadar her bir pipe'ı tek bir UTF-8 okuyucu yönetir. Başarısız bir başlatma işleminde, çıktının depolamaya ulaşması için bir `WorkerHandle` nesnesinin mevcut olması gerekmez. Farklı süreç örneklerinden gelen stdout ve stderr ayrı ayrı birleştirilir. Aynı kanonik kayıt; dosyaları, veritabanını ve replikasyonu besler.

Yerel teslimat dosyaları, yapılandırılan Omnitron depolama dizini altında bulunan `data/application-logs.sqlite` ve `data/backend-logs.sqlite` dosyalarıdır. Bu dosyalar `synchronous=FULL` ayarıyla ve özel izinlerle SQLite WAL kullanır. Bekleyen mesajlar ve kesinleşmiş kayıtlar süreç değişiminden sağ çıkar. Onaylanmamış loglara en eskiden başlayarak silme (oldest-first eviction) uygulanmaz. Kurtarma işlemi yalnızca PID'yi değil, yazıcının ana makine önyükleme (host boot) ve süreç başlangıç kimliğini de denetler. Tamamlanmamış kayıtları periyodik olarak yeniden ziyaret eder; böylece devir işleminden sonra çöken önceki bir backend bu kayıtları bir sonraki yeniden başlatmaya kadar sahipsiz bırakmaz. Özgün yazıcının yaşam süresi doğrulanamazsa bu baytlar açık bir tanılama kaydıyla beklemeye alınır; bir yazıcı hâlâ bunları birleştiriyor olabileceğinden kesinleştirilmezler. macOS'ta tüm süreç okuyucuları önyükleme oturumu UUID'sini ve açıkça UTC olarak yakalanmış bir oluşturma (birth) zaman damgasını kullanır. Eski zaman damgaları saat dilimlerini korumuyordu: değişen bir gösterim veya karma bir eski/UTC kimliği yazıcının sonlandığını kanıtlamaz. Tamamlanmamış baytlar, yerel sonlanma veya doğrulanmış bir ana makine önyüklemesi değişikliği gözlemlenene kadar beklemede kalır. Yakalama mekanizması kendi günlüğüne yazamazsa pipe duraklatılır ve aynı çerçeve yeniden denenir. Depolama alanının kullanılabilirliğini izleyin: geri basınç (backpressure), dolu bir pipe'a yazmaya devam eden bir uygulamayı sonunda engelleyebilir.

Bir veritabanı yanıtı yalnızca kapsayan işlem (transaction) onaylandıktan (commit) sonra teyit edilir. PostgreSQL onayı `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` ayarlarını ve günlüklenen (logged) bir `logs` tablosunu gerektirir. Kalıcı SQLite ise `FULL`/`EXTRA` ile WAL veya `EXTRA` ile bir disk geri alma günlüğü (rollback journal) gerektirir. Bir ikincil düğümün (slave) yerel satırları ve replikasyon giden kutusu (outbox) tek bir işlemi paylaşır. Yeniden denemeler özgün kimlikleri (ID) korur; mevcut bir kimlik altındaki çakışan içerik korunur ve raporlanır, asla üzerine yazılmaz.

Veritabanı ve giden kutusu hataları, boş mesajlı bir `AggregateError` hatasının temel bağlantı hataları da dahil olmak üzere Titan'ın sınırlı tanılama biçimlendiricisini kullanır. Yaygın kimlik bilgisi biçimleri sansürlenir. Başarısız bir onay, mevcut boşaltma (drain) işlemini reddeder ve aynı kayıtları daha sonraki bir yeniden deneme için saklar; yürütme sahibi onayı veya kapatma sırasında hemen döngüye girmez. CLI alım (ingestion) durumu ve Console aynı veriyi okur; alım, yerel günlük ve yürütme sahibi günlüğü hatalarını ayrı ayrı gösterir. Daha eski bir backend tarafından bildirilen boş bir hata yine de bir başarısızlık olarak kabul edilir ve ayrıntılarının kullanılamadığına dair açık bir bildirim içerir.

Dosya projeksiyonunun kendi onay mekanizması vardır. Ekleme işleminden önce günlük, dosya kimliğini ve özgün ofseti kaydeder. Bir çökmeden sonra eşleşen tam baytlar bir kez kabul edilir; kanıtlanmış bir kısmi ekleme ise o ofsetten yeniden oynatılır. İlgisiz veya değiştirilmiş baytlar bir tanılama kaydına yol açar ve olduğu gibi korunur. Döndürme (rotation) ve sıkıştırma işlemleri eklemelerle sıralı (serialized) olarak yürütülür. Dosya saklama politikası, `maxSize`/`maxFiles` ayarlarına göre onaylanmış geçmiş arşivleri silebilir; bekleyen teslimat kayıtlarını silmez.

### Zaman ve çok satırlı mesajlar {#time-and-multiline-messages}

- Yapılandırılmış bir mesaj, sağlanan zaman damgasını korur. PostgreSQL mikrosaniyeleri saklar; özgün zaman damgası yakalama meta verilerinde de korunur. Sıralama hiçbir zaman yapay kesirli saniyeler üretmez. Yakalama sırası ve kararlı kimlikler (ID) olay zamanından ayrıdır.
- Yapılandırılmamış mesajlar, üst sürecin pipe'tan ilk okuma zamanını taşır. Bu yakalama zamanıdır; alt sürecin metni ne zaman ürettiğinin kanıtı değildir. Kayıt ayrıntısı zamanın `reported`, `captured`, `inferred` veya eski `observed` türlerinden hangisi olduğunu belirtir.
- JSON satırları açık sınırlar tanımlar. Girintili devam satırları ve bitişik yapılandırılmamış stderr çıktıları, bir sonraki yapılandırılmış sınıra veya 100 ms boşta kalma süresine kadar süreç/akış bazında birleştirilir. Rastgele düz metin çıktılarının evrensel bir mesaj sınırı protokolü yoktur; uygulama tarafından tanımlanan kesin sınırlar için satır sonuyla ayrılmış (newline-delimited) yapılandırılmış JSON kullanın.
- Bekleyen çok satırlı bir kayıt, kabul edilmiş sayılmadan önce günlüğe kaydedilir. Kesintiye uğrayan bir yürütme sahibi bu baytları kurtarılabilir durumda bırakır. 256 KiB üzerindeki fiziksel satırlar bağlantılı parçalar (fragments) kullanır; aşırı büyük çok satırlı kayıtlar bir devam referansı tutar. Parça sınırları atılan metinler değil, açık meta verilerdir.
- Yalnızca günün saatini içeren okunaklı (pretty) üstbilgiler tarih çıkarımı gerektirir. Tarihsiz geçmiş çıktılar belirsizliğini korur; bu uygulama eski dosyalar için geriye dönük zaman damgası icat etmez.

### Dosyalar ve başlangıç hataları {#files-and-startup-failures}

Bağımsız uygulamalar `logs/{app}/app.log` dosyasına yazar; proje uygulamaları ise `projects/{project}/{stack}/logs/{app}/app.log` dosyasına yazar. Error ve fatal kayıtları ayrıca `error.log` dosyasına da gider. JSON dosyaları `_omnitron` yakalama meta verilerini içerir. Arka plan servisi (daemon) `logs/omnitron.log` dosyasına yazar. Varsayılanlar `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true` olarak kalır; uygulama bazlı geçersiz kılmalar için `observability.logging` kullanılır.

Yerel giriş korumaları (native entry guards), Titan henüz kullanılabilir olmadan önceki içe aktarmaları (imports) ve başlatma işlemlerini kapsar. UTC zamanı, kimlik, bileşen ve yığın izi (stack) içeren yapılandırılmış tek bir hatayı eşzamanlı olarak stderr'a bildirirler ve `$OMNITRON_HOME/data/startup-failures` altında özel bir kaynak dosyası saklarlar. Bir sonraki çalışan backend, bu dosyaları atomik bir içe aktarma kontrol noktasıyla kalıcı günlüğü üzerinden içeri aktarır. Tekrarlanan başlatmalar satırın kopyalanmasına yol açmaz. Bu kaynak dosyalarını kanıt olarak saklayın; bir depolama arızası yine de stderr'ı kullanılabilir son hedef olarak bırakabilir.

Bellek içi kuyruk (in-memory tail) sınırlı bir kolaylık görünümüdür. Veritabanı geçmişi, kalıcı bekleyen teslimatlar ve döndürülmüş dosyalar farklı saklama sürelerine ve erişilebilirliğe sahiptir; canlı pencerenin dolu olması başka kayıtların bulunmadığının kanıtı değildir.

`LogManager.dispose()` sırasındaki dosya projeksiyonunun varsayılan olarak beş saniyelik bir zaman bütçesi vardır ve bu süre `LogManagerConfig.shutdownProjectionTimeoutMs` üzerinden yapılandırılabilir. İşlenmekte olan kayıt günlük kapanmadan önce tamamlanır; süre dolduğunda bir sonraki kayıt ertelenir. Bu, takılmış bir işletim sistemi G/Ç çağrısını değil, birikmiş işlerin boşaltılmasını sınırlar. Ertelenen kayıtlar ve ekleme niyetleri SQLite içinde kalır ve bir sonraki başlatmanın ardından aynı kimlik ve ofsetlerle yeniden oynatılır. Eşzamanlı dispose çağrıları aynı tamamlanmayı bekler. Bu mekanizma, büyük bir türetilmiş dosya birikiminin yürütme sahibinin kapatma onayını süresiz olarak bekletmesini önler; yazılmamış kayıtları atmaz veya onaylamış saymaz. Dispose dışındaki açık bir `flush()` çağrısı ise dosya projeksiyonunu beklemeye devam eder.

### Yürütme sahibi ve denetleyici günlükleri {#owner-and-supervisor-journals}

Yerleşik yürütme sahibi (resident execution owner), backend değiştirildiğinde bile worker havuzlarının sahipliğini elinde tutar. Yapılandırılmış stdout çıktısı worker değiştirme nedenlerini (`max_lifetime`, `request_count`, `memory_limit`, `memory_warning`) ve süreç çıkışlarını içerir. Yalnızca stderr'ı tutmak, JSON loglayıcı tarafından yayılan hatalar dahil olmak üzere bu olayların kaybedilmesine neden olur.

Oluşturulan launchd işleri hem stdout hem de stderr çıktılarını korur. Yerleşik modda yürütme sahibi `$OMNITRON_HOME/execution/owner-service.log` dosyasına, backend koruyucusu (guardian) ise `$OMNITRON_HOME/execution/supervisor.log` dosyasına yazar (geçersiz kılındığında yapılandırılan execution dizini altında). Programatik birim oluşturma ayrı bir `stdoutLog` tanımlayabilir; aksi takdirde her iki akış da `stderrLog` yolunu paylaşır. Atılan (discarded), göreli ve kontrol karakteri içeren yollar reddedilir. Oluşturulan systemd birimleri her iki akışı da açıkça journal'a yönlendirir:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Bu yerel denetleyici günlükleri, uygulama log arşivinden ve saklama politikasından ayrıdır. Bunlar için ana makine günlük saklama kurallarını veya dosya döndürmeyi (rotation) uygulayın. Kurulu bir birimi düzenlemek, çalışan bir sürecin dosya tanımlayıcılarını (file descriptors) yeniden bağlamaz. Eski ve yeni tanımları gözden geçirin, özgün çalışma zamanı ve özel yapılandırmayı koruyun ve kontrollü bir yürütme sahibi yeniden başlatması planlayın; bu işlem yürütme sahibinin uygulamalarını yeniden başlatır. Yalnızca backend'i kapsayan bir devir işlemi, yürütme sahibi loglamasını değiştirmez. Eski bir birim tarafından zaten atılmış kayıtlar geri getirilemez.

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| Yöntem | Etki |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Kayıtları filtreler ve döndürür (not: tam metin filtresi `grep` değil `search` parametresidir; `limit`/`offset` ile sayfalama yapılır) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Kronolojik sırada son `tail` kaydı (varsayılan 100) döndürür — gerçek zamanlıya yakın izleme için yoklama (polling) yapın |
| `getLogStats()` | Kesin saklanan sayıları ve arşiv aralığını döndürür; bir yoklama sağlık kontrolü değil, analitik bir sorgudur |
| `getIngestionStats()` | Yakalama yeteneği, kalıcı bekleyen kayıt/bayt sayısı, yürütme sahibi hataları, son onaylanan veritabanı commit'i ve son yazma hatası; yoklama için maliyeti düşüktür |

`streamLogs` bir anlık bildirim (push) aboneliği değil, yoklama dostu bir "son kayıtlar" çağrısıdır. `since` kendi zaman damgası sınırını da içerir; satır kimliğine (ID) göre tekilleştirme yapın. Yanıt `tail` ile sınırlıdır; bu nedenle tam geçmiş aralıklarını veya canlı kuyruktan daha büyük ani yoğunlukları incelemek için `queryLogs` kullanın.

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

Console **Loglar** ekranı ve `omnitron logs --status` komutu `OmnitronLogs.getIngestionStats()` çağrısından gelen aynı veriyi kullanır. Durum bilgisi bağlı olan backend'i açıklar; log tablosunda uzak bir düğüm seçmek yerel alım (ingestion) sayacını uzak düğüm kanıtına dönüştürmez. Uzak teslimat yolu için düğüm replikasyonu tanılama verilerini inceleyin.

`lastCommitAt` en yeni olay zaman damgası değil, başarılı bir veritabanı commit zamanıdır. `journal.pending` teslim edilmeyi bekleyen kayıtları içerir ve `journal.assembling` hâlâ birleştirilmekte olan mesajları belirtir. `ownerPending` gözlemlenen yürütme sahibi birikimidir. `lastError`, `ownerError` ve günlük hataları başarısızlığı açıklar; erişilemeyen veya daha eski bir backend'deki sıfır değeri asla kanıt yerine geçmez. Sayaçlar bu toplayıcının yaşam süresini tanımlar; geçmiş verilerin hiç kaybolmadığının kanıtı değildir.

`capture: legacy-owner` değeri, çalışan yürütme sahibinin kalıcı protokole sahip olmadığını açıkça ifade eder. Yalnızca backend güncellemesi; eski kırpmaları (truncation), uçucu olay birikimini veya eksik pipe zaman damgalarını onaramaz. Yürütme sahibini güncellemek için onaylı bir uygulama yeniden başlatması gerekir. Yeni bir yürütme sahibiyle eski bir backend'i sessiz bir geri alma (rollback) olarak kullanmayın: tüm günlükleri koruyarak uyumlu bir yürütme sahibi/backend çiftini geri yükleyin.

Eski bir yürütme sahibini değiştirmeden önce tam yürütme sahibi/backend sürüm çiftini, denetim (supervision) yapılandırmasını, uygulama envanterini, yeniden başlatma yapılandırmasını ve çevrimiçi SQLite yedeklerini kaydedin. Aday sürümü ve geri alma sürümünü aynı bağımlılık kapanışıyla (dependency closure) hazırlayın. Uygulamaları durdurmadan önce; aday sürümü, ana makinenin gerçek Node yürütülebilir dosyasını ve preload argümanlarını ve daemon'ın çalışma dizinini kullanarak izole süreçlerde önyükleme bildirimlerini okuyun. Tek başına bir paket içe aktarma kontrolü, alt süreç yüklemesini test etmez. Daemon çalışma dizinini değiştirdiğinde bile framework ön yüklemeleri (preloads) kurulu çalışma zamanından çözümlenmelidir; uygulama tanımlarının gördüğü dizini koruyun. Uygulamaları kontrollü şekilde boşaltın (drain), her iki denetleyiciyi de durdurun, yürütme sahibini ve backend'i gözden geçirilmiş tek bir çift olarak değiştirin, ardından kaydedilen envanteri ve izleme (watch) durumunu geri yükleyin. Bir yürütme sahibi yeniden başlatması mevcut pipe'ları ve worker iş parçacıklarını aktaramaz; sıradan backend devirleri kesintisiz olsa bile kontrollü bir uygulama bakım penceresi gerektirir.

Geçişi yalnızca CLI ve Console kalıcı yakalamayı bildirdikten, veritabanı onaylanmış bir commit'e sahip olduktan, yürütme sahibi/günlük hataları ortadan kalktıktan ve bekleyen kayıtlar onaylandıktan sonra kabul edin. Uygulama sağlığını, RPC/replikasyon ilerlemesini ve değişmez deney kimliklerini ayrı kontroller olarak doğrulayın. Çalışan bir süreç tek başına yeterli değildir. Geri alma işlemi, tüm güncel verileri ve teslimat günlüklerini koruyarak kaydedilen sürüm çiftini ve denetim yapılandırmasını geri yükler; yeni yazmaların üzerine eski bir veritabanı anlık görüntüsünü geri yüklemeyin. Özgün yakalama kanıtı olmayan geçmiş kayıtlar, yükseltmeden sonra da bu sınırlamayı korur; bunların özgün zaman damgaları yeniden etiketlenerek oluşturulamaz.

Kompakt log satırları olay zamanını gösterir; genişletilmiş meta veriler ise yakalama kimliğini, süreci, akışı, sıra numarasını, tam zaman damgasını ve zaman temelini içerir. CLI JSON çıktısı da aynı meta verileri içerir. `LogEntryDto.timestamp` uyumluluk için epoch milisaniyesi olarak kalır; özgün kesirli hassasiyeti incelemek için meta verileri kullanın.

## Metrikler {#metrics}

### Akış {#flow}

Daemon, süreç gözlemlerini Titan aracılığıyla toplar. Worker örnekleri tek bir SQLite işleminde (transaction) yerel geçmişe ve replikasyon giden kutusuna (outbox) girer. Denetleyici bekleyen girdileri çeker ve oluşan geçmişi PostgreSQL'e yazar. CLI ve Console aynı depolama tanılamalarını okur. Bkz. [metrik veri akışı](./architecture.md#data-flow--metrics-aggregation).

### Metrik kalıcılığı ve doğrulaması {#metric-persistence-and-confirmation}

Daemon'ın metrik geçmişi Titan'ın SQL bağdaştırıcılarını kullanır: master düğümlerde PostgreSQL, güncellenmiş slave daemon'larda ise SQLite. Console geçmiş sorguları, CLI tanılamaları ve `metrics-storage` sağlık göstergesi bu aynı depoya başvurur. İkinci bir salt-yazılır metrik tablosu tutulmaz.

- Yerel bir toplama çağrısı bir ölçümü kuyruğa alır. `flush()`, seçili depolamanın
  kuyruktaki yazma işlemlerini tamamladığını doğrular; `recordDurable()` kalıcı bir
  commit alındısı döndürür veya işlemi reddeder.
- Bir slave düğüm her metriği ve replikasyon giden kutusu girdisini atomik olarak
  commit eder. Bekleyen kuyruğu, daemon değişiminde ve veritabanına yeniden bağlanmada korunur.
- Bir master düğüm alınan metriği ve `sync_ingested` sonucunu atomik olarak
  commit eder. Yanıtın ulaşmaması aynı kaynak girdiyi bekler durumda bırakır; yeniden
  oynatma (replay) metriği iki kez yazmadan mevcut sonucu döndürür.
- Orijinal örnek zaman damgaları ve kaynak düğüm etiketleri aktarım boyunca korunur.
  Canlı Prometheus kayıt defteri commit sonrasında güncellenir ve geçmiş veritabanı değildir.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

İlk komut `storage.status` alanını ve Console Metrikler sayfasında gösterilen aynı
özet/ayrıntı bilgisini içerir. Hem CLI hem de Console, `@omnitron-dev/omnitron/metrics-storage-reading`
paketinden gelen `metricsStorageReading(status, now?)` aracılığıyla `MetricsStorageStatus`
değerini yorumlayarak `{ severity, summary, detail }` döndürür.
Bu okuma; kalıcı, geçici ve bilinmeyen depolamayı, kuyruktaki örnek/bayt sayılarını,
tamamlanan yazmaları, hataları, saklama (retention) başarısızlıklarını (ertelenmiş
PostgreSQL vacuum/WAL/zaman bütçesi geçişleri dahil) ve bilinen kayıpları ayırt eder.
Toplama/yazma sayaçları, doğrulanan yeniden denemeler dahil olmak üzere mevcut
MetricsService örneğini tanımlar. İçe aktarılan geçmişin ve gelen replikasyon
commit'lerinin kendi kanıtları vardır; replikasyon alındı sayaçları izleme dönemlerini
(epoch) diskte korur. Başarılı bir RPC çağrısı veya boş bir kuyruk, veritabanı
doğrulamasının yerine geçmez.

`015_persistent_metrics` migrasyonu, Omnitron'ın mevcut Kysera tabanlı migrasyon
yaşam döngüsü üzerinden Titan'ın `metrics_samples` tablosunu ve indekslerini
oluşturur. Yerleşik (resident) bir backend için, devirden önce gözden geçirilmiş
eklemeli (additive) şema geçişini hazırlayın/uygulayın; tam geri alma (rollback)
çalışma zamanını ve alındısını saklayın. Backend'i geri almak için down migrasyonu
çalıştırmayın. Slave güncellemeleri yerel SQLite şema başlatıcısını kullanır.
Uygulamaların doğrudan Kysera bağımlılığına ihtiyacı yoktur.

Doğrulanmamış eski alındılar tarihsel kanıt olarak saklanır. Bir yükseltme bunları
onaylayamaz. `omnitron --json node reconcile <node>` komutu, saklanan metrik
yüklerini (payload) veritabanı ile karşılaştırır; `--restore` eksik örnekleri açıkça
onarır ve yeni commit kanıtları kaydeder. Orijinal beyanlar değişmeden kalır.
Console ve CLI sonraki doğrulama/geri yükleme işlemlerini ayrı gösterir; bkz.
[uzlaştırma sınırları ve kurtarma](./cluster.md#reconcile-historical-metric-receipts).
Bir master güncellemesi yeni teslimatlar için doğrulamayı hemen iyileştirir;
kaynak yoklama (polling) üreticisi ise yalnızca kendi backend'i güncellendikten
sonra atomik giden kutusuna (outbox) geçer.

Olağan toplama arabellekleri sınırlıdır ve commit öncesinde geçicidir (volatile).
Varsayılan sınır 50.000 örnek / 16 MiB'dır; taşma bildirilir, asla kalıcı olarak
kaydedilmiş gibi onaylanmaz. Grafik geçmişi, Titan'ın saklama politikasına aktarılan
`monitoring.metrics.historyMaxAge` ayarını (varsayılan `7d`) kullanır. Örneğin,
`historyMaxAge: '24h'` bir günlük veriyi tutar. Eski sayısal `monitoring.metrics.retention`
alanı SQL geçmişini kontrol etmez. Grafik geçmişini budama ile teslim edilmiş
replikasyon girdilerini budama ayrı işlemlerdir. Kalıcı çağrılar, veritabanı ayarları,
sorgu bütçeleri ve isteğe bağlı depolama bağdaştırıcıları için
[Titan metrik sözleşmesine](../titan/modules/metrics.mdx) bakın.

### Üretici tarafı — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts`, şu işlevleri
yerine getiren daemon içi köprüdür:

- Daemon servisleri tarafından paylaşılan `MetricsService` örneğini barındırır.
- Daemon içi metrikleri (RPC çağrı sayıları, uygulama gözetim
  olayları, altyapı uzlaştırıcı sonuçları) uygulama tarafındaki
  metriklerle aynı periyotta depolamaya gönderir.
- Uygulama bazlı serilerin yanında daemon düzeyinde `omnitron_*`
  serileri üretir.

### Uygulama metrikleri ve worker replikasyonu {#application-metrics-and-worker-replication}

Uygulamaya özgü enstrümanlar için `TitanMetricsModule` modülünü içe aktarın. Bellek içi bir uygulama kayıt defteri örnekleri o süreç içinde tutar. Uygulama kendi saklanan geçmişine ihtiyaç duyduğunda kalıcı bir depolama bağdaştırıcısı yapılandırın. [Titan metrik rehberi](../titan/modules/metrics.mdx) örneklerin kaydedilmesini, sorgulanmasını ve diske yazılmasını (flush) kapsar.

Daemon gözettiği süreçlerden örnekler alır. Bir worker, örnekleri ve replikasyon girdilerini tek bir SQLite işleminde yazar. Denetleyici kimliği doğrulanmış mesh ağı üzerinden girdileri çeker, teslimat kanıtını commit eder ve kaynağa onay bildirir. Kalıcılığı ve replikasyon birikmesini (backlog) incelemek için `omnitron --json metrics` ve düğüm tanılamalarını kullanın. Daha eski kaynakların kanıt kapsamı farklı olabilir.

### Okuma tarafı — `OmnitronMetrics` (`titan-metrics` paketinden) {#read-side--omnitronmetrics-from-titan-metrics}

Daemon, Titan'ın metrik servisi üzerinde rol korumalı
`OmnitronMetricsRpcService` cephesini (facade) kaydeder. Web
uygulaması ve CLI aynı sözleşmeleri kullanır.

Tam API — `getSnapshot`, `querySeries`, `getPrometheusText`,
`getStorageStatus` ve kısıtlı bakım işlemleri — için
[titan-metrics belgelerine](../titan/modules/metrics.mdx) bakın.

### Prometheus kazıma (scrape) uç noktası — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts`, mevcut bir
Prometheus'un daemon'ı doğrudan kazıyabilmesi (scrape) için RPC
yüzeyinin *yanında* küçük, bağımsız bir HTTP sunucusu çalıştırır:

- `GET /metrics` → text/plain Prometheus sunumu
  (uygulama bazlı gauge'lar yenilendikten sonra `metrics.getPrometheusText()`).
- `GET /healthz` (ve `/health`) → canlılık (liveness) yoklamaları için `ok`.
- Diğer tüm istekler → 404; GET dışındaki yöntemler → 405.

Port varsayılan olarak `httpPort + 3` (≈ `9803`) değerindedir;
toplu sayaçların ağ geneline açılmaması için **varsayılan olarak
`127.0.0.1` adresine bağlanır**. Uzaktan kazımak için `0.0.0.0`
adresine bağlayın **ve** bir bearer token (`authToken`) ayarlayın —
bu durumda `/metrics` uç noktası `Authorization: Bearer <token>`
gerektirir (sabit zamanlı karşılaştırılır); `/healthz` herkese açık
kalır. Token olmadan loopback dışı bir adrese bağlamak belirgin bir
uyarı günlüğüne yol açar.

Dolayısıyla "ayrı bir Prometheus kurulumu gerekmez" temel ilkesi
geçerliliğini korur — ancak Prometheus *çalıştırıyorsanız*, RPC
okuma yolu yerine yönlendirmeniz gereken uç nokta budur.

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

Bu, gösterge panelindeki genel bakış kutucukları tarafından kullanılan
kanonik "kim ne kadar kullanıyor" anlık görüntüsüdür.

### CLI {#cli-1}

```bash
omnitron metrics                    # all apps
omnitron metrics api                # one app
omnitron --json metrics             # NDJSON
```

Zaman serisi sorguları (`OmnitronMetrics.querySeries`) için web
uygulamasını kullanın — `OmnitronMetrics` daemon üzerinde barındırılan
bir servis olduğundan, (yönetilen bir uygulamanın içinde çalışan
servisleri hedefleyen) `omnitron exec` üzerinden erişilemez.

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
| ------ | ---- |
| `ingestSpan(span)` | Tek bir span gönderir |
| `ingestBatch({spans})` | Çoklu span gönderir |
| `getTrace({traceId})` | Tek bir izi (tüm span'larıyla birlikte) getirir |
| `queryTraces(filter)` | Servis / işlem / süre / etiket / zamana göre filtreler |
| `getServiceMap()` | Türetilmiş `service_a → service_b` çağrı grafiğini getirir |

Depolama, bellek içi bir halka arabellek değil **Postgres tabanlıdır**:
`TraceCollectorService` span'ları yazma arabelleğinde biriktirir
(arabellek 500 span'a ulaştığında veya her 5 saniyede bir
`OmnitronDatabase` veritabanına aktarır) ve `getTrace` /
`queryTraces` / `getServiceMap` bu tabloya karşı SQL sorguları çalıştırır.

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

Özel bir `omnitron traces` komutu yoktur. `OmnitronTraces` daemon
üzerinde barındırılan bir RPC servisidir ve `omnitron exec` yalnızca
*yönetilen bir uygulamanın içindeki* servislere ulaşır (uygulama adına
göre yönlendirme yapar) — bu nedenle iz API'si CLI yerine web
uygulamasının `/traces` sayfası tarafından kullanılır.

## Operasyonel arızalar {#operational-failures}

[Tanılama rehberi](./diagnostics.md) arıza yakalamayı, CLI ve
Console'daki kurtarma durumunu ve Titan bildirimleri aracılığıyla
isteğe bağlı iletimi açıklar. Çalışma zamanı göstergesi, çözümlenmemiş
daemon arızalarını uygulama süreci ve altyapı sağlığından bağımsız
olarak raporlar.

### Uyarı kuralı dilbilgisi ve doğrulaması — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

Daemon değerlendirmesi, Console kural formları ve `omnitron doctor`
bağımlılıksız tek bir modülü, `@omnitron-dev/omnitron/alerts` modülünü
paylaşır; böylece değerlendiricinin ayrıştıramadığı kurallar sessizce
yeşil kalmak yerine oluşturulmadan önce reddedilir.

Kabul edilen beş ifade biçimi (`ALERT_EXPRESSION_FORMS`,
`ALERT_EXPRESSION_HELP` içinde özetlenmiştir) şunlardır:

| İfade biçimi | Kural türü (`alertRuleTypeOf`) | Anlamı |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (veya `==`) | `'health'` | Uygulama süreci durum denetimi |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | CPU veya bellek eşiği (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (veya `==`) | `'health'` | Altyapı konteyneri sağlık denetimi |
| `host.disk.free <op> <bytes>` | `'metric'` | Kullanılabilir ana bilgisayar dosya sistemi baytı (`>`, `<`, `>=`, `<=`) |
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

Kısmi bir güncellemeyi (`OmnitronAlerts.updateRule`) doğrularken eksik
bırakılan alanların mevcut kalmaması için `readAlertRuleFields(input, true)`
çağrısına `partial = true` geçirin. `@omnitron-dev/omnitron/alerts` ayrıca
daemon ve Console genelinde uyarı listesi sorguları tarafından kullanılan
paylaşılan sınır olan `ALERT_QUERY_LIMIT` sabitini de dışa aktarır.
Kural güncellemeleri ve silme işlemleri, eşzamanlı düzenlemelere karşı
koruma sağlamak için isteğe bağlı `expectedRevision` (`AlertRuleTarget`)
parametresini kabul ederken, `getActiveAlerts({ inboxFor })` ve
`markNotificationsRead({ inboxFor, ids })` özel okundu bilgilerini
senkronize eder.

### Denetim satırı sonuçları — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` ve Console Denetim görünümü, denetlenen bir eylemin
nasıl sonlandığını Node bağımlılıkları olmadan sınıflandırmak için
`@omnitron-dev/omnitron/audit-outcome` modülünü paylaşır:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf`, `details.outcome` (`'ok' | 'partial' | 'failed'`) alanını okur
veya `action` değeri `.failed` ile bittiğinde varsayılan olarak `'failed'`
değerine döner (ikisi de kayıtlı değilse `null` döndürür). `outcomeReason`,
çağıranların kalan ayrıntı alanlarında tekrar etmemesi için kaynak anahtarla
birlikte `'partial'` satırları için `details.notUp` değerini, `'failed'`
satırları için ise `details.error` / `details.message` değerlerini çıkarır.

### Tek bir düğümden uyarı teslimatını doğrulama {#alert-drill}

Denetleyici uzak bir worker'dan gelen kritik bir olayı görüntüleyebilir mi?
Bir yönetici, kayıtlı mesh ağı üzerinden **TEST** işaretli bir olay
gönderebilir. Bu işlem Uyarılar geçmişine gerçek bir olay yazar. Kayıtlı
bir uzak düğüm seçin ve tam kimliğini (ID) kullanın.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Gözlem | Neyi kanıtlar |
| --- | --- |
| Düzenlenmiş bir bilet (ticket) ve olay kimliği | Worker testi kuyruğa almıştır. Teslimat hâlâ beklemektedir. |
| Doğrulanmış kanıt | Denetleyici söz konusu olay için saklanan alındıları doğrulamıştır. |
| Eşleşen çözümlenmiş bir geçmiş kaydı | Test, orijinal tetiklenme ve çözüm zamanlarıyla birlikte denetleyicinin o düğüm için son Uyarılar listesinde görünür. |

CLI her üç aşamayı da denetler. Zaman aşımına uğrarsa, döndürülen bileti
ve varsa kanıtları saklayın. Yeni bir tatbikat başlatmadan önce o bileti
`OmnitronNodes.inspectAlertDrill` ile inceleyin. Yeni bir komut başka bir
olay oluşturur. Sonuç denetleyicinin Uyarılar geçmişini kapsar. Harici
bildirim kanallarını ayrı olarak kontrol edin.

`--reconnect` seçeneğini yalnızca daemon'ların boşta olduğu bir bakım
penceresinde ekleyin. Bu seçenek, teslimattan önce seçili düğümün yönetim
bağlantısını yeniden kurar.

## Sağlık {#health}

İki düzey vardır: **uygulama/altyapı sağlığı** (`OmnitronHealth` üzerinden isteğe bağlı yoklamalar) ve **düğüm sağlığı** (makineler arası erişilebilirlik). Bunların üzerinde ise arka plan servisinin kendi `/health` özeti için canlı durumu bir araya getiren **titan-health göstergeleri** yer alır.

### `OmnitronHealth` — aktif yoklama {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`, `OmnitronHealth` olarak dışa açılır), orkestratörün uygulama sağlığını aktif HTTP/TCP yoklamalarıyla birleştirir. CLI, Console ve ajan araçları bu paylaşılan servisi okur:

- **Uygulama sağlığı** — denetlenen worker tarafından döndürülen alan (domain) kontrolleri. Süreç çevrimiçi olsa bile başarısız bir kontrol veya başarısız RPC görünür kalır.
- **Bildirilen hazırlık durumu (readiness)** — uygulama tarafından sağlandığında, yapılandırılmış hazırlık ölçümleri varsayılan bir HTTP uç noktasının yerini alır.
- **HTTP** — uygulamanın yayımlanan portu üzerinden GET `/health` isteği gönderir; HTTP 200 yanıtı bekler.
- **TCP** — bildirilen altyapı servislerinin yayımlanan portlarına bağlanır.
- **Süreç canlılığı (liveness)** — ayrı olarak raporlanır; başarısız kontrolleri geçersiz kılmaz.

Sağlık kancaları (health hooks) `{ status, checks: [{ name, status, message }] }` döndürmelidir. Özel `details` alanları bu sözleşmenin parçası değildir: eyleme geçirilebilir nedeni ilgili kontrolün `message` alanına yazın. Yalnızca `degraded` veya `unhealthy` sonucu döndüren bir kanca bile toplu raporun başarısız olmasına neden olur. `omnitron --json health-check [app]` komutu, `unhealthy` veya `degraded` bir rapor için aynı kontrolleri sıfır olmayan bir çıkış koduyla döndürür.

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` bir titan-health göstergesidir (adı `'apps'`) — bir ağ yoklayıcısı **değildir**. `orchestrator.list()` çıktısını okur ve *süreç durumuna* göre derecelendirir: yönetilen tüm uygulamalar çevrimiçiyse `healthy`, bazıları çökmüş veya hata vermişse `degraded`, `critical` bir uygulama kapalıysa `unhealthy` olarak işaretler. Yukarıdaki uygulama bazlı HTTP/TCP yoklama yolunu değil, arka plan servisinin toplu `/health` özetini besler.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` bunun altyapı tarafındaki karşılığıdır (adı `'docker'`). `InfrastructureService.getState()` çıktısını okur ve yönetilen her bir konteynerin bildirdiği `status` / `health` durumunu bir araya getirir — kendisi Docker sağlık kontrolleri çalıştırmaz veya bir TCP yoklamasına geri dönmez; altyapı servisinin önbelleğe alınmış durumunu raporlar.

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| Metot | Etki |
| ------ | ------ |
| `checkApp({appName, port?})` | İsteğe bağlı olarak tek bir uygulamayı yoklar |
| `checkApps()` | Tüm uygulamaları yoklar |
| `checkInfrastructure()` | Tüm altyapı konteynerlerini yoklar |
| `checkAll()` | Tam platform sağlık raporu |

### `OmnitronNodes` sağlığı (makineler arası) {#omnitronnodes-health-cross-machine}

Filo düğümleri (`OmnitronNodes` içinde kayıtlı olanlar) için **health-monitor** ayrı olarak çalışır:

| Parametre | Varsayılan |
| --------- | ------- |
| `intervalMs` | `60_000` (1/dk) |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `pingEnabled` | `true` (ICMP) |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000` (çalışma süresi çubuğu segmenti başına 24 sa) |

Düğüm başına geçmiş 90 gün boyunca saklanır ve web uygulamasında yeşil/sarı/kırmızı **çalışma süresi çubukları** olarak gösterilir.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Parçaları birleştirme — arka plan servisinin depoladıkları {#putting-it-together--what-the-daemon-stores}

Varsayılan depolama dizini `~/.omnitron/` konumundadır; `OMNITRON_HOME` ve açık depolama ayarları bu dizini taşıyabilir. Seçili dosyalar aşağıda gösterilmiştir. Uygulama adları ve döndürülen arşiv adları kayıtlı yığına ve saklama ayarlarına bağlıdır.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Yerel kayıt defterleri, yürütme amacı (intent) ve durumu
  - `application-logs.sqlite` — Dayanıklı uygulama çıktısı günlüğü (journal)
  - `backend-logs.sqlite` — Dayanıklı arka uç çıktısı günlüğü (journal)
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
- `execution/` — Yerleşik yürütme sahibi (owner) ve koruyucu (guardian) günlükleri
- `secrets.enc` — Şifrelenmiş dosya sağlayıcı sırları
:::

Kontrolcü günlükleri, metrikleri ve izleri yapılandırılmış veritabanında kalıcı olarak saklanır. Worker geçmişi ve bekleyen çoğaltma yerel SQLite depolamasını kullanır. Bu sorgu depoları özel teslimat günlüklerinden (journal) farklıdır; işleme (commit) ve onay (acknowledgment) semantiği için yukarıdaki işlem hattı açıklamalarına bakın.

## Saklama {#retention}

| Sinyal | Varsayılan saklama süresi |
| ------ | ----------------- |
| Günlük dosyaları | Akış başına `logging.maxFiles` × `logging.maxSize` |
| Günlük veritabanı | `logging.databaseRetentionDays` (varsayılan 14 gün; pozitif olmayan değerler temizlemeyi devre dışı bırakır) |
| Onaylanmamış günlükler | Her iki hedef de onaylayana kadar yerel günlükte (journal) tutulur; dosya/veritabanı saklama kurallarıyla asla silinmez |
| Omnitron metrik geçmişi | `monitoring.metrics.historyMaxAge` (varsayılan `7d`, saatlik tarama) |
| Bağımsız Titan metrik geçmişi | `retention.maxAge` (varsayılan `7d`) |
| İzler (yazma arabelleği) | Her 500 span'da veya her 5 sn'de bir Postgres'e aktarılır |
| İzler (kalıcı) | Postgres (`OmnitronDatabase`) — DB katmanında kırpılır/saklanır |
| Sağlık geçmişi | `healthMonitor.retentionDays` (varsayılan 90 gün) |
| Uyarı olayları | `OmnitronAlerts` üzerinden kural başına saklama süresi |

Saklama sürelerini depolama bütçenize göre ayarlayın; varsayılanlar küçük ve orta ölçekli filolar için makul değerlerdir.

## Uygulamalarınızdan telemetri bağlama {#wiring-telemetry-from-your-apps}

Denetlenen bir uygulamanın stdout ve stderr çıktıları zaten yürütme sahibi (owner) günlük yakalamasına ulaşır. Uygulamaya özgü metrikler eklemek için metrik modülünü kaydedin ve gereken saklama süresine göre depolama seçin. Bu örnek sürece yerel (process-local) bir kayıt defteri kullanır.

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

Arka plan servisi süreç metrikleri ve çoğaltma bu kayıt defterinden bağımsız çalışır. Uygulamaya özgü hazırlık kontrolleri için [Titan sağlığını](../titan/modules/health.mdx) yapılandırın.

## Anti-pattern'ler {#anti-patterns}

- **Yüksek kardinaliteli metrik etiketleri.** Etiket olarak `userId` kullanmak seri sayısını kullanıcı sayısıyla çarpar. Varlık başına kimlikler yerine aralıklar (bucket) veya katmanlar kullanın.
- **Dosya kuyruğunu (tail) kalıcılık alındısı gibi değerlendirmek.** `--file` filtreleri ve çevrimdışı kurtarmayı destekler; ancak sınırlı bir kuyruk okuması veritabanına teslimatı veya geçmişin tamamının kapsandığını kanıtlamaz. `logs --status` çıktısını ve istenen geçmiş penceresini kontrol edin.
- **Kalıcı metrik deposunda saklama süresi tanımlamamak.** Disk dolar; sorgular yavaşlar. Varsayılan `'7d'` değeri makuldür.
- **Her span'ı %100 örnekleme ile izlemek.** Veri hacmi arka plan servisini kilitler. Üretici tarafında başlangıç örneklemesi (head sampling) kullanın (titan-tracing yerleşik örnekleyicilere sahiptir).
- **Her yoklamada veritabanıyla konuşan özel HTTP sağlık uç noktası.** Sağlık yoklamaları her 15 sn'de bir çalışır — bu çok fazla gereksiz sorgu demektir. Önbelleğe alınmış bir sağlık özeti kullanın.
- **`getMetrics()` çağrısını yüksek frekanslı bir çağrı gibi kullanmak.** Bu çağrı tüm uygulamalar genelinde toplama yapar; gerçek zamanlı uygulama bazlı veriye ihtiyacınız varsa `OmnitronMetrics.querySeries` metodunu doğru filtreyle sorgulayın.

## Sınırlı sorgular ve ajan kanıtları {#bounded-queries-and-agent-evidence}

Günlük filtreleri SQL oluşturulmadan önce toplayıcıda doğrulanır; bu nedenle CLI, Console ve RPC tüketicileri aynı sınırları paylaşır: `limit` 1–1000, son `tail` 1–10000, `offset` 0–100000, geçerli düzeyler/zaman damgaları, sıralı zaman aralıkları ve sınırlı dizeler/etiketler. Bu girdi sınırları tek başlarına bir veritabanı yürütme zaman aşımı uygulamaz. Derin offset sayfalaması yerine dar bir uygulama ve zaman penceresi tercih edin.

MCP izleme okuyucuları da aynı servisleri yeniden kullanır:

| Araç | Okuma ve bütçe |
| --- | --- |
| `monitoring.snapshot` | Metrik anlık görüntüsü, uyarı özeti ve günlük alma sayaçlarını paralel olarak okur; arşiv sayımları veya aktif sağlık yoklamaları içermez |
| `metrics.series` | 1–8 açık uygulama ve metrik adı, en fazla 24 saatlik pozitif pencere, 1m/5m/15m/1h toplama (aggregation), en fazla 1000 istenen nokta |
| `alerts.active` | Tetiklenen en fazla 100 uyarı; bunları onaylamaz veya susturmaz |

Her kaynak, toplama zamanı ve süresiyle birlikte `available`, `unavailable` veya `limited` durumunu bildirir. Başarısız veya boyut sınırını aşan bir kaynak birleşik yanıtı `partial` yapar. Her kaynağın 64 KiB yanıt bütçesi ve beş saniyelik tanılama zaman sınırı vardır; RPC iptali hâlâ alttaki aktarım katmanının sorumluluğundadır. Boyut sınırını aşan bir kaynak, eksiksiz bir alt küme gibi sunulmak yerine kapsamın daraltılması isteğiyle geri tutulur.

Toplama zamanı, olay zamanı veya güncellik kanıtı **değildir**. Kaynak zaman damgalarını ve veri alım kaybını inceleyin. Arka plan servisi başlangıcından bu yana sıfır düşürülen kayıt olması, daha eski verilerin hiç kaybolmadığını kanıtlamaz. Kalıcı hale getirilmiş bir uyarı özeti, değerlendiricisinin şu anda bağlı olduğunu kanıtlamaz. Örneklenmiş sayımlar, kesin popülasyon toplamları olarak sunulmamalıdır.

Bu araçlar şu anda yerel yönetici MCP bağlantısı üzerinden çalışır. Devredilmiş ajan kapsamları, sınırlı veritabanı sorgu maliyeti, devam ettirilebilir abonelikler veya garantili kanıt saklama sağlamazlar. [Ajan izleme tasarımı](./agents.md#monitoring-as-evidence) bu sonraki sözleşmeleri ve hata testlerini tanımlar.

Günlük iletilerini, izleri ve araç çıktılarını güvenilmeyen veri olarak değerlendirin. Gömülü talimatlar altyapı değişikliklerine yetki veremez. Okuma izni hiçbir zaman bir olayı onaylama, bir kuralı susturma veya iyileştirme çalıştırma izni anlamına gelmez.

### Alındı öncesindeki geçmişi denetleme {#auditing-history-before-receipts}

Mevcut çoğaltma sağlığı ile geçmiş bütünlüğü ayrı okumalardır. Teslimat kanıtından önceki veriler için [saklanan geçmişi kurtarma prosedürünü](./cluster.md#history-before-delivery-receipts) kullanın. CLI ve Console içindeki düğüm tanılamaları aynı kaynak kapsamını, doğrulama zamanını, geri yükleme sayılarını ve çözümlenmemiş boşlukları gösterir. Geçmişe dönük içe aktarmalar mevcut göstergeleri (gauge) güncellemez. Kasıtlı olarak saklama süresi dışında bırakılmış kayıtlar korunan kaynak arşivlerinde tanımlanabilir kalır; bir aktarım hatası olarak raporlanmazlar.

Daha sonraki bir kurtarma işlemi ilk denetimi bozmadan korur ve işlenmiş yeni bir kanıtı tam boşluk parmak izine bağlar. Tanılamalar çözümlenen bulguyu hâlâ bilinmeyen geçmişten ayırt eder. Olayları saymadan önce yinelenen yığın çerçevelerini (stack frame) hata raporları halinde gruplayın; düz bir yığın izi veya yalnızca günün saatini içeren bir başlık denetim zamanından tarihlenemez. Komşu mutlak zaman damgaları bağlam oluşturabilir ancak tek başlarına kesin bir olay zamanı sağlamazlar.

## Ayrıca bakınız {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — üretici tarafı ayrıntıları
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — çevrimdışı üreticiler için sakla-ve-ilet (store-and-forward)
- [`titan-health`](../titan/modules/health.mdx) — gösterge çerçevesi
- [Servis referansı](./services-reference.md) — `OmnitronLogs`, `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronNodes`
- [Mimari](./architecture.md) — bu işlem hatlarının konumlandığı yer
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
