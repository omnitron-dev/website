---
sidebar_position: 10
id: "tr/omnitron/observability"
slug: "/tr/docs/omnitron/observability"
title: "Gözlemlenebilirlik"
description: "Günlüklerin, metriklerin, izlerin ve sağlık sinyallerinin Omnitron içindeki akışı."
locale: "tr"
canonicalId: "omnitron/observability"
canonicalSha256: "a427b6977d7e6e9b"
---

# Gözlemlenebilirlik {#observability}

Denetlenen uygulamalar; Titan ve Omnitron aracılığıyla günlük, metrik, iz ve sağlık sinyalleri üretebilir. Kullanılabilir sinyaller uygulama modüllerine, enstrümantasyona ve yapılandırılmış depolamaya bağlıdır. Çalışan bir arka plan süreci (daemon), enstrümantasyonun eksiksiz olduğu anlamına gelmez. Temel kurulum ayrı bir Prometheus, Loki veya Tempo dağıtımı gerektirmez.

Bu sayfa, bir sorun çıktığında hangi ayarı değiştireceğinizi ve hangi depolamayı inceleyeceğinizi bilmeniz için bu veri hatlarını uçtan uca açıklar.

`apps/omnitron/src/{observability,monitoring,services}/` dizinine göre doğrulanmıştır.

## Dört veri hattı {#the-four-pipelines}

| Sinyal | Sahip | Depolama | Sunum |
| ------ | ----- | -------- | ----- |
| **Günlükler** | Titan PM yakalama + `LogManager` + `LogCollectorService` | Özel SQLite teslimat günlükleri; uygulama bazlı dosyalar; PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metrikler** | `MetricsBridge`, Titan depolama ve `OmnitronSync` | Kontrolcülerde PostgreSQL, worker'larda SQLite geçmişi ve giden kutusu (outbox) | CLI ve Console `OmnitronMetrics` sorgular |
| **İzler** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), yazma arabellekli | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Sağlık** | `OmnitronHealth` (uygulama/altyapı yoklamaları) + `OmnitronNodes` sağlık izleyicisi (filo) | durum deposu / düğüm geçmişinde kayan pencere | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM, bir havuz tarafından değiştirilen worker'lar da dahil olmak üzere hazır olma (readiness) öncesinde çıktı yakalamayı kurar. Başlatmadan EOF'a kadar her boruyu (pipe) tek bir UTF-8 okuyucu yönetir. Başarısız bir başlatmada, çıktının depolamaya ulaşması için bir `WorkerHandle` varlığı gerekmez. Farklı süreç örneklerinden gelen stdout ve stderr ayrı ayrı birleştirilir. Aynı kanonik kayıt; dosyaları, veritabanını ve replikasyonu besler.

Yerel teslimat dosyaları, yapılandırılmış Omnitron depolama dizini altında `data/application-logs.sqlite` ve `data/backend-logs.sqlite` olarak bulunur. Bunlar `synchronous=FULL` ve özel dosya izinleriyle SQLite WAL kullanır. Bekleyen mesajlar ve kesinleşmiş kayıtlar süreç değişiminde korunur. Onaylanmamış günlüklere en eskiden başlayarak çıkarma (eviction) uygulanmaz. Kurtarma işlemi yalnızca PID'yi değil, yazıcının ana makine önyükleme (host boot) ve süreç başlangıç kimliğini de kontrol eder. Tamamlanmamış kayıtları periyodik olarak yeniden ziyaret eder; böylece devirden (handoff) sonra sonlanan önceki bir arka uç bu kayıtları bir sonraki yeniden başlatmaya kadar sahipsiz bırakmaz. Özgün yazıcının yaşam süresi doğrulanamazsa, bu baytlar açık bir tanılama kaydıyla bekleyen durumda kalır; bir yazıcı hâlâ bunları birleştiriyor olabileceğinden kesinleştirilmezler. macOS üzerinde tüm süreç okuyucuları önyükleme oturumu UUID'sini ve açıkça UTC olarak yakalanmış bir oluşum zaman damgasını (birth timestamp) kullanır. Eski zaman damgaları saat dilimlerini saklamazdı: değişen bir biçim veya karma bir eski/UTC kimliği, yazıcının çıkış yaptığını kanıtlamaz. Tamamlanmamış baytları, doğal süreç sonlanması veya doğrulanmış bir ana makine önyükleme değişikliği gözlemlenene kadar beklemeye devam eder. Yakalama kendi günlüğüne yazamazsa boru duraklatılır ve aynı çerçeve (frame) yeniden denenir. Depolama kullanılabilirliğini izleyin: geri basınç (backpressure), dolu bir boruya yazmaya devam eden bir uygulamayı en sonunda bloke edebilir.

Bir veritabanı yanıtı, yalnızca kapsayan işlem (transaction) commit edildikten sonra onaylanır. PostgreSQL onayı için `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` ve günlüklenen (logged) bir `logs` tablosu gerekir. Kalıcı SQLite için `FULL`/`EXTRA` ile WAL veya `EXTRA` ile disk geri alma günlüğü (rollback journal) gerekir. Bir slave'in yerel satırları ve replikasyon giden kutusu (outbox) tek bir işlemi paylaşır. Yeniden denemeler özgün kimlikleri (ID) korur; mevcut bir ID altındaki çakışan içerik korunur ve raporlanır, asla üzerine yazılmaz.

Veritabanı ve giden kutusu (outbox) hataları, boş mesajlı bir `AggregateError`'ın temel bağlantı hataları dahil olmak üzere Titan'ın sınırlı tanılama biçimlendiricisini kullanır. Yaygın kimlik bilgisi biçimleri sansürlenir. Başarısız bir onay, geçerli boşaltma (drain) işlemini reddeder ve aynı kayıtları daha sonraki bir yeniden deneme için saklar; sahip onayı veya kapanış sırasında hemen döngüye girmez. CLI alım (ingestion) durumu ve Console aynı okumayı kullanır ve alım, yerel günlük ve sahip günlüğü hatalarını ayrı ayrı gösterir. Daha eski bir arka uç tarafından bildirilen boş bir hata da ayrıntılarının kullanılamadığına dair açık bir bildirimle yine bir hata olarak ele alınır.

Dosya projeksiyonunun kendi onayı vardır. Ekleme yapmadan önce günlük, dosya kimliğini ve özgün ofseti kaydeder. Bir çökmeden sonra eşleşen tam baytlar bir kez kabul edilir; kanıtlanmış bir kısmi ekleme ise o ofsetten itibaren yeniden oynatılır. İlgisiz veya değiştirilmiş baytlar bir tanılama kaydına yol açar ve dokunulmadan bırakılır. Döndürme (rotation) ve sıkıştırma, ekleme işlemleriyle sıraya konur. Dosya saklama politikası, onaylanmış geçmiş arşivleri `maxSize`/`maxFiles` değerlerine göre silebilir; ancak bekleyen teslimat kayıtlarını çıkarmaz.

### Zaman ve çok satırlı mesajlar {#time-and-multiline-messages}

- Yapılandırılmış bir mesaj sağlanan zaman damgasını korur. PostgreSQL mikrosaniye düzeyinde saklama yapar; özgün zaman damgası yakalama meta verilerinde de korunur. Sıralama hiçbir zaman kesirli saniye üretmez. Yakalama sırası ve kararlı ID'ler olay zamanından ayrıdır.
- Yapılandırılmamış mesajlar, üst sürecin borudan ilk okuma zamanını taşır. Bu, yakalama zamanıdır; alt sürecin metni ne zaman ürettiğinin kanıtı değildir. Kayıt ayrıntısı zamanı `reported`, `captured`, `inferred` veya eski `observed` olarak belirtir.
- JSON satırları açık sınırlar tanımlar. Girintili devam satırları ve bitişik yapılandırılmamış stderr çıktıları, bir sonraki yapılandırılmış sınıra veya 100 ms boşta kalma süresine kadar süreç/akış başına birleştirilir. Keyfi düz metin çıktısının evrensel bir mesaj sınırı protokolü yoktur; uygulama tarafından tanımlanan kesin sınırlar için satır sonuyla ayrılmış yapılandırılmış JSON kullanın.
- Bekleyen çok satırlı bir kayıt, kabul edilmiş sayılmadan önce günlüğe yazılır. Kesintiye uğrayan bir sahip, bu baytları kurtarılabilir durumda bırakır. 256 KiB üzerindeki fiziksel satırlar bağlantılı parçalar (fragments) kullanır; aşırı büyük çok satırlı kayıtlar bir devam referansı tutar. Parça sınırları atılan metinler değil, açık meta verilerdir.
- Yalnızca günün saatini içeren biçimli başlıklar (pretty headers) tarih çıkarımı gerektirir. Tarihsiz geçmiş çıktılar belirsiz kalır; bu uygulama eski dosyalar için geriye dönük olarak zaman damgası uydurmaz.

### Dosyalar ve başlangıç hataları {#files-and-startup-failures}

Bağımsız (standalone) uygulamalar `logs/{app}/app.log` dosyasına; proje uygulamaları `projects/{project}/{stack}/logs/{app}/app.log` dosyasına yazar. Error ve fatal kayıtları ayrıca `error.log` dosyasına gider. JSON dosyaları `_omnitron` yakalama meta verilerini içerir. Arka plan süreci (daemon) `logs/omnitron.log` dosyasına yazar. Varsayılanlar `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true` olarak kalır; uygulama bazlı geçersiz kılmalar `observability.logging` kullanır.

Yerel giriş korumaları (native entry guards), Titan kullanılabilir olmadan önceki içe aktarmaları ve başlatmayı kapsar. Bunlar UTC zamanı, ID, bileşen ve yığın iziyle (stack) birlikte yapılandırılmış bir hatayı senkron olarak stderr'a bildirir ve `$OMNITRON_HOME/data/startup-failures` altında özel bir kaynak dosya saklar. Bir sonraki çalışan arka uç, bu dosyaları atomik bir içe aktarma kontrol noktasıyla (checkpoint) kalıcı günlüğü üzerinden içe aktarır. Yinelenen başlatmalar satırı çoğaltmaz. Bu kaynak dosyaları kanıt olarak saklayın; bir depolama hatası, stderr'ı yine de kullanılabilir son hedef olarak bırakabilir.

Bellek içi kuyruk (in-memory tail), sınırlandırılmış bir kolaylık görünümüdür. Veritabanı geçmişi, kalıcı bekleyen teslimat ve döndürülmüş dosyalar farklı saklama sürelerine ve kullanılabilirliğe sahiptir; dolu bir canlı pencere, başka kayıt bulunmadığının kanıtı değildir.

`LogManager.dispose()` sırasındaki dosya projeksiyonu, `LogManagerConfig.shutdownProjectionTimeoutMs` üzerinden yapılandırılabilen varsayılan beş saniyelik bir süre bütçesine sahiptir. İşlemekte olan bir kayıt, günlük kapanmadan önce tamamlanır; bütçe dolduğunda bir sonraki kayıt ertelenir. Bu, takılmış bir işletim sistemi G/Ç (I/O) çağrısını değil, birikmiş işlerin boşaltılmasını sınırlar. Ertelenen kayıtlar ve ekleme niyetleri SQLite içinde kalır ve bir sonraki başlatmanın ardından aynı ID ve ofsetlerle yeniden oynatılır. Eşzamanlı dispose çağrıcıları aynı tamamlanmayı bekler. Bu mekanizma, büyük bir türetilmiş dosya birikiminin sahip kapanış onayını süresiz olarak tutmasını önler; yazılmamış kayıtları atmaz veya onaylamaz. Dispose dışındaki açık bir `flush()` çağrısı hâlâ dosya projeksiyonunu bekler.

### Owner ve denetleyici günlükleri {#owner-and-supervisor-journals}

Yerleşik execution owner, arka uç (backend) değiştirildiğinde bile worker havuzlarının sahipliğini elinde tutar.
Yapılandırılmış stdout çıktısı; worker değiştirme nedenlerini (`max_lifetime`,
`request_count`, `memory_limit`, `memory_warning`) ve süreç çıkışlarını içerir. Yalnızca
stderr çıktısını saklamak, JSON logger tarafından üretilen hatalar da dahil olmak üzere bu olayların kaybolmasına yol açar.

Oluşturulan launchd işleri hem stdout hem de stderr akışlarını saklar. Yerleşik modda
owner `$OMNITRON_HOME/execution/owner-service.log` dosyasına, arka uç
koruyucusu (guardian) ise `$OMNITRON_HOME/execution/supervisor.log` dosyasına yazar (geçersiz kılındığında
yapılandırılmış yürütme dizininin altında). Programatik birim oluşturma işlemi ayrı bir
`stdoutLog` ayarlayabilir; aksi takdirde her iki akış da `stderrLog` dosyasını paylaşır. Yok sayılan,
göreli ve kontrol karakteri içeren yollar reddedilir. Oluşturulan systemd birimleri
her iki akışı da açıkça journal'a yönlendirir:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Bu yerel denetleyici günlükleri, uygulama günlük arşivinden
ve onun saklama politikasından ayrıdır. Bunlar için ana makine günlük saklama veya dosya döndürme (rotation) politikası uygulayın.
Kurulu bir birimi düzenlemek, çalışmakta olan bir sürecin dosya tanımlayıcılarını yeniden bağlamaz.
Eski ve yeni tanımları gözden geçirin, özgün çalışma zamanı ve özel
yapılandırmayı koruyun ve kontrollü bir owner yeniden başlatması planlayın; bu işlem owner'ın
uygulamalarını yeniden başlatır. Yalnızca arka ucu kapsayan bir devir işlemi, owner günlüklemesini değiştirmez. Daha eski bir birim tarafından
halihazırda atılmış kayıtlar yeniden oluşturulamaz.

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| Yöntem | Etki |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Kayıtları filtreler ve döndürür (not: tam metin filtresi `grep` değil `search` parametresidir; `limit`/`offset` ile sayfalandırın) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Son `tail` adet kaydı (varsayılan 100) kronolojik sırada döndürür — gerçek zamana yakın takip için yoklama (polling) yapın |
| `getLogStats()` | Saklanan kesin kayıt sayıları ve arşiv aralığı; yoklamalı bir sağlık kontrolü değil, analitik bir sorgudur |
| `getIngestionStats()` | Yakalama yeteneği, kalıcı bekleyen kayıtlar/baytlar, owner hataları, son onaylanan veritabanı commit'i ve son yazma hatası; yoklama maliyeti düşüktür |

`streamLogs`, itme (push) tabanlı bir abonelikten ziyade yoklama dostu bir "son kayıtlar" çağrısıdır. `since` kendi zaman damgası sınırını da içerir; satır kimliğine (row ID) göre tekilleştirme yapın. Yanıt `tail` ile sınırlıdır; bu nedenle tüm geçmiş zaman pencerelerini veya canlı takip sınırını aşan ani artışları incelemek için `queryLogs` kullanın.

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

Console **Logs** ekranı ve `omnitron logs --status` komutu, `OmnitronLogs.getIngestionStats()` yönteminden gelen aynı veriyi okur. Yerel başlatma stdout/stderr dosyaları da `OmnitronLogs.readLocalLaunchLogs(...)` üzerinden okunabilir. Durum bilgisi bağlı olan arka ucu tanımlar; günlük tablosunda uzak bir düğüm (node) seçmek yerel bir veri alım sayacını uzak kanıta dönüştürmez. Uzak teslimat yolu için düğüm çoğaltma (replication) tanılama verilerini inceleyin.

`lastCommitAt` en yeni olay zaman damgası değil, başarılı bir veritabanı commit işlemidir. `journal.pending` teslim edilmeyi bekleyen kayıtları içerir ve `journal.assembling` hâlâ birleştirilmekte olan mesajları belirtir. `ownerPending` gözlemlenen owner birikimidir (backlog). `lastError`, `ownerError` ve günlük hataları başarısızlık nedenini açıklar; erişilemeyen veya daha eski bir arka uçtaki sıfır değeri hiçbir zaman kanıt yerine geçmez. Sayaçlar bu toplayıcının yaşam döngüsünü tanımlar; geçmiş verilerin hiçbir zaman kaybolmadığının kanıtı değildir.

`capture: legacy-owner` açıkça çalışmakta olan owner'ın kalıcı protokole sahip olmadığı anlamına gelir. Yalnızca arka ucu güncelleyen bir işlem; eski kesilmeleri (truncation), geçici olay birikimini veya eksik pipe zaman damgalarını onaramaz. Owner'ı güncellemek onaylı bir uygulama yeniden başlatması gerektirir. Eski bir arka ucu yeni bir owner ile birlikte sessiz bir geri alma (rollback) olarak kullanmayın: tüm günlükleri koruyarak eşleşen bir owner/arka uç çiftini geri yükleyin.

Eski bir owner'ı değiştirmeden önce kesin owner/arka uç sürüm çiftini,
denetim yapılandırmasını, uygulama envanterini, yeniden başlatma yapılandırmasını ve çevrimiçi
SQLite yedeklerini kaydedin. Aday sürümü ve geri alma sürümünü aynı bağımlılık kapanımı (dependency closure) ile hazırlayın.
Uygulamaları durdurmadan önce; aday sürümü, ana makinenin gerçek Node yürütülebilir dosyasını ve önyükleme (preload) argümanlarını ayrıca
arka plan hizmetinin (daemon) çalışma dizinini kullanarak izole süreçlerde önyükleme bildirimlerini okuyun. Tek başına bir paket içe aktarma kontrolü,
alt süreç yüklemesini test etmez. Çerçeve (framework) önyüklemeleri, arka plan hizmeti çalışma dizinini değiştirdiğinde bile kurulu çalışma zamanından
çözümlenmelidir; uygulama tanımları tarafından görülen dizini koruyun.
Uygulamaları düzgün bir şekilde boşaltın (drain), her iki denetleyiciyi de durdurun, owner ve arka ucu
gözden geçirilmiş tek bir çift olarak değiştirin, ardından kaydedilmiş envanteri ve izleme (watch) durumunu geri yükleyin. Bir owner
yeniden başlatması mevcut pipe'ları ve worker iş parçacıklarını aktaramaz; sıradan arka uç devirleri kesintisiz olsa bile kontrollü bir
uygulama bakım penceresi gerektirir.

Geçişi yalnızca CLI ve Console kalıcı yakalama bildirdikten, veritabanında
onaylanmış bir commit bulunduktan, owner/günlük hataları olmadıktan ve bekleyen kayıtlar
onaylandıktan sonra kabul edin. Uygulama sağlığını, RPC/çoğaltma ilerlemesini ve değişmez
deney kimliklerini ayrı kontroller olarak doğrulayın. Tek başına çalışan bir süreç yeterli değildir.
Geri alma işlemi, mevcut tüm verileri ve teslimat günlüklerini koruyarak kaydedilen sürüm çiftini ve denetim yapılandırmasını geri yükler;
daha yeni yazma işlemlerinin üzerine eski bir veritabanı anlık görüntüsü geri yüklemeyin. Özgün yakalama kanıtı olmayan geçmiş kayıtlar
yükseltmeden sonra da bu kısıtlamayı korur; özgün zaman damgaları yeniden etiketlenerek
yeniden oluşturulamaz.


Sıkıştırılmış günlük satırları olay zamanını gösterir; genişletilmiş üst veriler (metadata) yakalama kimliğini, süreci, akışı, sıra numarasını, tam zaman damgasını ve zaman tabanını içerir. CLI JSON çıktısı da aynı üst verileri içerir. `LogEntryDto.timestamp` uyumluluk için epoch milisaniyesi olarak kalır; özgün kesirli hassasiyeti incelemek için üst verileri kullanın.

## Metrikler {#metrics}

### Akış {#flow}

Arka plan servisi (daemon), süreç gözlemlerini Titan üzerinden toplar. Worker örnekleri tek bir SQLite işlemi (transaction) içinde yerel geçmişe ve çoğaltma (replication) giden kutusuna (outbox) girer. Denetleyici (controller) bekleyen kayıtları çeker ve oluşan geçmişi PostgreSQL'e yazar. CLI ve Console aynı depolama tanılamalarını okur. Bkz. [metrik veri akışı](./architecture.md#data-flow--metrics-aggregation).

### Metrik kalıcılığı ve doğrulama {#metric-persistence-and-confirmation}

Arka plan servisinin metrik geçmişi Titan'ın SQL bağdaştırıcılarını kullanır: ana düğümlerde (master)
PostgreSQL ve güncellenmiş ikincil (slave) arka plan servislerinde SQLite. Console geçmiş sorguları, CLI tanılamaları ve
`metrics-storage` sağlık göstergesi aynı depoya başvurur. İkinci bir yalnızca yazılabilir (write-only)
metrik tablosu tutulmaz.

- Yerel bir toplama çağrısı bir ölçümü kuyruğa alır. `flush()` seçili
  depolamanın kuyruktaki yazma işlemlerini tamamladığını doğrular; `recordDurable()` kalıcı bir
  işleme (commit) makbuzu döndürür veya reddeder.
- İkincil düğüm (slave) her metriği ve çoğaltma giden kutusu (outbox) kaydını atomik olarak işler.
  Bekleyen kuyruğu, arka plan servisinin değiştirilmesinden ve veritabanına yeniden bağlanmadan etkilenmeden korunur.
- Ana düğüm (master) alınan metriği ve `sync_ingested` sonucunu atomik olarak işler.
  Yanıtın kaybolması durumunda kaynak kayıt bekleyen durumda kalır; yeniden oynatma (replay)
  metriği iki kez yazmadan mevcut sonucu döndürür.
- Özgün örnek zaman damgaları ve kaynak düğüm etiketleri aktarım sırasında korunur. Her
  yoklama (polling) döngüsü tek bir süreç örnekleyici çalıştırır (eşzamanlı yinelenen örnekleyicileri önler)
  ve canlı Prometheus kayıt defteri (registry), doğrulanmamış hazırlık değerleri yerine
  çoğaltma tarafından kesin olarak işlenmiş örnekleri sunar; geçmiş veritabanı değildir.
  PostgreSQL saklama (retention) temizliği yavaş yazma işlemleri nedeniyle ertelendiğinde, gecikmiş temizlik
  yeniden denemeden önce çoğaltma işlemeleri (commit) arasındaki yerel yazıcı/birikim (backlog) sakin aralıklarını yoklar.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

İlk komut `storage.status` alanını ve Console Metrikler sayfasında gösterilen
aynı özet/ayrıntı bilgisini içerir. Hem CLI hem de Console, `MetricsStorageStatus` yapısını
`@omnitron-dev/omnitron/metrics-storage-reading` içindeki `metricsStorageReading(status, now?)`
aracılığıyla yorumlayarak `{ severity, summary, detail }` döndürür.
Kalıcı, geçici (volatile) ve bilinmeyen depolamayı, kuyruktaki örnekleri/baytları,
tamamlanan yazma işlemlerini, hataları, saklama (retention) hatalarını (ertelenmiş
PostgreSQL vacuum/WAL/zaman bütçesi geçişleri dahil) ve bilinen kayıpları ayırt eder.
Toplama/yazma sayaçları, doğrulanmış yeniden denemeler dahil olmak üzere geçerli `MetricsService`
örneğini tanımlar. İçe aktarılan geçmiş ve gelen çoğaltma işlemelerinin kendi kanıtları vardır;
çoğaltma makbuz sayaçları izleme dönemlerini (epoch) diskte korur. Başarılı bir RPC çağrısı veya
boş bir kuyruk, veritabanı doğrulamasının yerine geçmez.

`015_persistent_metrics` geçişi (migration), Titan'ın `metrics_samples` tablosunu ve
indekslerini Omnitron'un mevcut Kysera destekli geçiş yaşam döngüsü üzerinden oluşturur. Yerleşik (resident) bir
arka uç için, devir (handoff) öncesinde gözden geçirilmiş eklemeli (additive) şema geçişini hazırlayın/uygulayın;
tam geri alma çalışma zamanını ve makbuzunu saklayın. Arka ucu geri almak için ters geçiş (down migration)
çalıştırmayın. İkincil düğüm (slave) güncellemeleri yerel SQLite şema başlatıcısını kullanır.
Uygulamaların doğrudan bir Kysera bağımlılığına ihtiyacı yoktur.

Eski doğrulanmamış makbuzlar tarihsel kanıt olarak saklanır. Bir sürüm yükseltmesi bunları
onaylayamaz. `omnitron --json node reconcile <node>` saklanan metrik yüklerini (payload)
veritabanıyla karşılaştırır; `--restore` eksik örnekleri açıkça onarır ve
yeni işleme (commit) kanıtları kaydeder. Özgün talepler değişmeden kalır. Console ve CLI,
sonraki doğrulama/geri yükleme işlemlerini ayrı olarak gösterir; bkz. [mutabakat sınırları ve kurtarma](./cluster.md#reconcile-historical-metric-receipts).
Bir ana düğüm güncellemesi yeni teslimatlar için doğrulamayı hemen iyileştirir; kaynak
yoklama üreticisi yalnızca kendi arka ucu güncellendikten sonra atomik giden kutusuna (outbox) geçer.

Normal toplama arabellekleri işlenmeden (commit) önce sınırlı ve geçicidir (volatile). Varsayılan
değer 50.000 örnek / 16 MiB'dir; taşma bildirilir, asla kalıcı olarak kaydedilmiş gibi onaylanmaz.
Grafik geçmişi, Titan'ın saklama politikasına geçirilen `monitoring.metrics.historyMaxAge` (varsayılan `7d`)
ayarını kullanır. Örneğin `historyMaxAge: '24h'` bir günlük veriyi saklar. Eski sayısal
`monitoring.metrics.retention` alanı SQL geçmişini kontrol etmez.
Grafik geçmişini budamak ile teslim edilmiş çoğaltma kayıtlarını budamak ayrı işlemlerdir.
Kalıcı çağrılar, veritabanı ayarları, sorgu bütçeleri ve isteğe bağlı depolama bağdaştırıcıları için
[Titan metrik sözleşmesine](../titan/modules/metrics.mdx) bakın.

### Üretici tarafı — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts`, arka plan servisi içinde
yer alan ve şunları yapan köprüdür:

- Arka plan servisi bileşenleri tarafından paylaşılan `MetricsService` örneğini barındırır.
- Arka plan servisi içi metrikleri (RPC çağrı sayıları, uygulama denetim
  olayları, altyapı mutabakat sonuçları) uygulama tarafındaki metriklerle
  aynı tempoda depolamaya aktarır.
- Uygulama bazlı serilerin yanı sıra arka plan servisi düzeyinde `omnitron_*`
  serileri üretir.

### Uygulama metrikleri ve worker çoğaltması {#application-metrics-and-worker-replication}

Uygulamaya özel ölçüm araçları için `TitanMetricsModule` modülünü içe aktarın. Bellek içi bir uygulama kayıt defteri, örnekleri o süreç içinde tutar. Uygulamanın kendi kalıcı geçmişine ihtiyacı olduğunda kalıcı bir depolama bağdaştırıcısı yapılandırın. [Titan metrik kılavuzu](../titan/modules/metrics.mdx) örneklerin kaydedilmesini, sorgulanmasını ve diske yazılmasını (flushing) kapsar.

Arka plan servisi, denetlediği süreçlerden örnek alır. Bir worker, örnekleri ve çoğaltma kayıtlarını tek bir SQLite işleminde yazar. Denetleyici (controller), kimliği doğrulanmış ağ (mesh) üzerinden kayıtları çeker, teslimat kanıtını işler ve kaynağı onaylar. Kalıcılığı ve çoğaltma birikimini (backlog) incelemek için `omnitron --json metrics` ve düğüm tanılamalarını kullanın. Daha eski kaynakların kanıt kapsamı farklılık gösterebilir.

### Okuma tarafı — `OmnitronMetrics` (`titan-metrics` içinden) {#read-side--omnitronmetrics-from-titan-metrics}

Arka plan servisi, Titan'ın metrik servisi üzerinde rol korumalı
`OmnitronMetricsRpcService` arayüzünü (facade) kaydeder. Web uygulaması ve CLI aynı sözleşmeleri kullanır.

Tam API için — `getSnapshot`, `querySeries`, `getPrometheusText`,
`getStorageStatus` ve kısıtlı bakım işlemleri —
[titan-metrics belgelerine](../titan/modules/metrics.mdx) bakın.

### Prometheus kazıma (scrape) uç noktası — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts`, mevcut bir Prometheus
örneğinin arka plan servisini doğrudan tarayabilmesi (scrape) için RPC yüzeyinin
*yanında* küçük ve bağımsız bir HTTP sunucusu çalıştırır:

- `GET /metrics` → text/plain biçiminde Prometheus sunumu
  (`metrics.getPrometheusText()`, uygulama bazlı göstergeler yenilendikten sonra).
- `GET /healthz` (ve `/health`) → canlılık yoklamaları (liveness probes) için `ok`.
- Diğer her istek → 404; GET dışındaki istekler → 405.

Port varsayılan olarak `httpPort + 3` (≈ `9803`) değerini alır; toplu sayaçların
ağ genelinde açığa çıkmaması için **varsayılan olarak `127.0.0.1` adresine
bağlanır**. Uzaktan tarama için `0.0.0.0` adresine bağlayın **ve** bir taşıyıcı
belirteç (`authToken`) ayarlayın — bu durumda `/metrics` için
`Authorization: Bearer <token>` gerekir (sabit zamanlı karşılaştırma ile);
`/healthz` herkese açık kalır. Belirteç olmadan loopback dışı bir adrese
bağlamak yüksek öncelikli bir uyarı günlük kaydı oluşturur.

Yani "ayrı bir Prometheus dağıtmaya gerek yok" temel ilkesi hâlâ geçerlidir —
ancak Prometheus *çalıştırıyorsanız*, RPC okuma yolu yerine
yönlendirmeniz gereken uç nokta budur.

### Toplulaştırılmış metrikler — `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

`OmnitronDaemon.getMetrics({name?})` şunları döndürür:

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

Bu, gösterge panelinin genel bakış kartları tarafından kullanılan
standart "herkes ne kullanıyor" anlık görüntüsüdür.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

`--local-postgres-waits`, tam veritabanı `databaseBytes` değerini hesaplamadan önce
ilişki boyutlarını (`metrics_samples`, `logs`, `sync_ingested`) ve tek tek `metrics_samples`
indeks boyutları ile tarama sayılarını ölçer; böylece tam veritabanı zaman aşımı
tablo veya indeks bazlı ölçümleri asla çöpe atmaz.

Zaman serisi sorguları (`OmnitronMetrics.querySeries`) için web
uygulamasını kullanın — `OmnitronMetrics` arka plan servisi tarafından barındırılan bir hizmettir, bu nedenle
yönetilen bir uygulama içinde çalışan hizmetleri hedefleyen `omnitron exec` üzerinden erişilemez.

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
| `getTrace({traceId})` | Tek bir iz (tüm span'ları) |
| `queryTraces(filter)` | Servis / işlem / süre / etiket / zamana göre filtreler |
| `getServiceMap()` | Türetilmiş `service_a → service_b` çağrı grafiği |

Depolama bellek içi bir halka arabellek değil, **Postgres desteklidir**:
`TraceCollectorService` span'ları yazma arabelleğinde toplar (arabellek 500 span'a
ulaştığında veya her 5 saniyede bir `OmnitronDatabase`'e yazar) ve `getTrace` /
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

Özel bir `omnitron traces` komutu yoktur. `OmnitronTraces` arka plan servisi
tarafından barındırılan bir RPC hizmetidir ve `omnitron exec` yalnızca
*yönetilen bir uygulama içindeki* hizmetlere ulaşır (uygulama adına göre yönlendirir) — dolayısıyla
izleme API'si CLI yerine web uygulamasının `/traces` sayfası tarafından kullanılır.

## Operasyonel hatalar {#operational-failures}

[Tanılama kılavuzu](./diagnostics.md), hata yakalamayı, CLI ve Console'daki kurtarma
durumunu ve Titan bildirimleri üzerinden isteğe bağlı iletimi açıklar.
Çalışma zamanı göstergesi, çözümlenmemiş daemon hatalarını uygulama süreci
ve altyapı sağlığından bağımsız olarak bildirir.

### Uyarı kuralı dilbilgisi ve doğrulama — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

Daemon değerlendirmesi, Console kural formları ve `omnitron doctor`
bağımlılıksız tek bir modülü (`@omnitron-dev/omnitron/alerts`) paylaşır;
böylece değerlendiricinin ayrıştıramadığı kurallar sessizce yeşil kalmak yerine
oluşturulmadan önce reddedilir.

Kabul edilen beş ifade biçimi (`ALERT_EXPRESSION_HELP` içinde özetlenen
`ALERT_EXPRESSION_FORMS`) şunlardır:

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
`partial = true` geçirin. `@omnitron-dev/omnitron/alerts` ayrıca daemon ve
Console genelindeki uyarı listesi sorguları tarafından kullanılan ortak sınır
olan `ALERT_QUERY_LIMIT` sabitini de dışa aktarır. Kural güncellemeleri ve
silmeleri eşzamanlı düzenlemelere karşı koruma sağlamak için isteğe bağlı
`expectedRevision` (`AlertRuleTarget`) kabul ederken,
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

`outcomeOf`, `details.outcome` (`'ok' | 'partial' | 'failed'`) alanını okur veya
`action` `.failed` ile bittiğinde `'failed'` değerine geri döner (ikisi de
kayıtlı değilse `null` döndürür). `outcomeReason`, çağıranların kalan ayrıntı
alanlarında yinelememesi için kaynak anahtarıyla birlikte `'partial'` satırları
için `details.notUp` ve `'failed'` satırları için `details.error` /
`details.message` değerlerini çıkarır.

### Tek bir düğümden uyarı iletimini doğrulama {#alert-drill}

Denetleyici uzak bir worker'dan gelen kritik bir olayı görüntüleyebilir mi? Bir
yönetici kayıtlı ağ örgüsü (mesh) üzerinden **TEST** işaretli bir olay
gönderebilir. Bu, Alerts geçmişine gerçek bir olay yazar. Kayıtlı bir uzak
düğüm seçin ve tam kimliğini kullanın.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Gözlem | Neyi kanıtlar |
| --- | --- |
| Verilen bilet ve olay kimliği | Worker testi kuyruğa aldı. İletim hâlâ beklemede. |
| Onaylanan kanıt | Denetleyici o olay için saklanan makbuzları doğruladı. |
| Eşleşen çözümlenmiş geçmiş kaydı | Test, orijinal tetiklenme ve çözüm zamanlarıyla birlikte denetleyicinin o düğüme ait son Alerts kayıtlarında görünür. |

CLI her üç aşamayı da denetler. Zaman aşımına uğrarsa döndürülen bileti ve tüm
kanıtları saklayın. Başka bir tatbikat başlatmadan önce o bileti
`OmnitronNodes.inspectAlertDrill` ile inceleyin. Yeni bir komut yeni bir olay
oluşturur. Sonuç, denetleyicinin Alerts geçmişini kapsar. Harici bildirim
kanallarını ayrıca denetleyin.

`--reconnect` seçeneğini yalnızca daemon'ların boşta olduğu bir bakım
penceresinde ekleyin. Bu seçenek, iletimden önce seçilen düğümün yönetim
bağlantısını yeniden kurar.

## Sağlık {#health}

İki düzey vardır: **uygulama/altyapı sağlığı** (`OmnitronHealth` üzerinden
isteğe bağlı yoklamalar) ve **düğüm sağlığı** (makineler arası erişilebilirlik).
Bunların üzerinde ise daemon'ın kendi `/health` özeti için canlı durumu toplayan
**titan-health göstergeleri** yer alır.

### `OmnitronHealth` — etkin yoklama {#omnitronhealth--active-probing}

`OmnitronHealth` olarak sunulan `HealthCheckService`
(`apps/omnitron/src/services/health-check.service.ts`), orkestratörün uygulama
sağlığını etkin HTTP/TCP yoklamalarıyla birleştirir. CLI, Console ve ajan
araçları bu paylaşılan servisi okur:

- **Uygulama sağlığı** — denetlenen worker tarafından döndürülen alan (domain)
  denetimleri. Süreç çevrimiçi olsa bile başarısız bir denetim veya başarısız
  RPC görünür kalır.
- **Bildirilen hazırlık durumu** — yapılandırılmış hazırlık ölçümleri, uygulama
  tarafından sağlandığında varsayılan HTTP uç noktasının yerini alır.
- **HTTP** — uygulamanın yayımlanan portunda GET `/health`; HTTP 200 beklenir.
- **TCP** — bildirilen altyapı servislerinin yayımlanan portlarına bağlanır.
- **Süreç canlılığı** — ayrı olarak raporlanır; başarısız denetimleri geçersiz
  kılmaz.

Sağlık kancaları (hooks) `{ status, checks: [{ name, status, message }] }`
döndürmelidir. Özel `details` alanları bu sözleşmenin parçası değildir: eyleme
geçirilebilir nedeni bir denetimin `message` alanına yazın. Yalnızca bozulmuş
(degraded) veya sağlıksız (unhealthy) bir karar döndüren bir kanca yine de
toplu raporun başarısız olmasına neden olur. `omnitron --json health-check [app]`,
sağlıksız veya bozulmuş bir rapor için aynı denetimleri sıfır olmayan bir çıkış
koduyla döndürür.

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
göstergesidir (adı `'apps'`) — ağ yoklayıcısı **değildir**.
`orchestrator.list()` çıktısını okur ve *süreç durumuna* göre derecelendirir:
yönetilen tüm uygulamalar çevrimiçiyse `healthy`, bazıları çökmüş/hatalıysa
`degraded`, `critical` bir uygulama kapalıysa `unhealthy`. Yukarıdaki uygulama
bazlı HTTP/TCP yoklama yolunu değil, daemon'ın toplu `/health` özetini besler.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` bunun altyapı
karşılığıdır (adı `'docker'`). Proje yöneticisinin altyapı sağlık bağlamına
bağlı olarak, `check()` metodu Docker'ı
`listManagedContainers({ orThrow: true, consoleEvidence: true })` aracılığıyla
etkin biçimde sorgular; Docker yanıt vermezse `unhealthy` olarak başarısız olur
ve yönetilen konteynerleri yerel yığın (stack) niyetine göre değerlendirir
(gerekli, kasıtlı olarak etkin değil, kullanımdan kaldırılmış veya çözümlenmemiş
— bkz. [Konteyner durumu ve yığın niyeti](./diagnostics.md#container-state-and-stack-intent)).

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| Metot | Etkisi |
| ------ | ------ |
| `checkApp({appName, port?})` | Tek bir uygulamayı isteğe bağlı yoklar |
| `checkApps()` | Her uygulamayı yoklar |
| `checkInfrastructure()` | Her altyapı konteynerini yoklar |
| `checkAll()` | Tam platform sağlık raporu |

### `OmnitronNodes` sağlığı (makineler arası) {#omnitronnodes-health-cross-machine}

Filo düğümleri için (`OmnitronNodes` içinde kayıtlı), **health-monitor**
ayrı olarak çalışır:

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
| `uptimeIntervalMs` | `86_400_000` (çalışma süresi çubuğu bölümü başına 24 sa) |

Düğüm başına geçmiş 90 gün boyunca saklanır ve web uygulamasında
yeşil/sarı/kırmızı **çalışma süresi çubukları** olarak sunulur.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Bütünü görmek — daemon neyi saklar {#putting-it-together--what-the-daemon-stores}

Varsayılan depolama dizini `~/.omnitron/` konumundadır; `OMNITRON_HOME` ve açık
depolama ayarları bu konumu değiştirebilir. Seçili dosyalar aşağıda
gösterilmiştir. Uygulama adları ve döndürülmüş arşiv adları kayıtlı yığına ve
saklama ayarlarına bağlıdır.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Yerel kayıt defterleri, şifrelenmiş gizli veri kasası (`state_kv`), yürütme niyeti ve durumu
  - `application-logs.sqlite` — Dayanıklı uygulama çıktı günlüğü
  - `backend-logs.sqlite` — Dayanıklı arka uç çıktı günlüğü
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
- `execution/` — Yerleşik owner ve guardian günlükleri
- `secrets.enc` — Eski tek seferlik içe aktarma dosyası (ilk yüklemede `daemon-state.db` içine taşınır ve bağlantısı kaldırılır)
:::

Denetleyici günlükleri, metrikleri ve izleri yapılandırılmış veritabanında
kalıcı olarak saklanır. Worker geçmişi ve bekleyen çoğaltma yerel SQLite
depolamasını kullanır. Bu sorgu depoları özel iletim günlüklerinden ayrıdır;
işleme (commit) ve onay (acknowledgment) semantikleri için yukarıdaki veri hattı
açıklamalarına bakın.

## Saklama {#retention}

| Sinyal | Varsayılan saklama |
| ------ | ----------------- |
| Günlük dosyaları | Akış başına `logging.maxFiles` × `logging.maxSize` |
| Günlük veritabanı | `logging.databaseRetentionDays` (varsayılan 14 gün; pozitif olmayan değer temizlemeyi devre dışı bırakır) |
| Onaylanmamış günlükler | Her iki hedef de onaylayana kadar yerel günlükte tutulur; dosya/veritabanı saklama kurallarıyla asla silinmez |
| Omnitron metrik geçmişi | `monitoring.metrics.historyMaxAge` (varsayılan `7d`, saatlik tarama) |
| Bağımsız Titan metrik geçmişi | `retention.maxAge` (varsayılan `7d`) |
| İzler (yazma arabelleği) | 500 span'de bir veya her 5 saniyede Postgres'e boşaltılır |
| İzler (kalıcı) | Postgres (`OmnitronDatabase`) — DB katmanında kırpma/saklama |
| Sağlık geçmişi | `healthMonitor.retentionDays` (varsayılan 90 gün) |
| Uyarı olayları | `OmnitronAlerts` üzerinden kural başına saklama süresi |

Saklama sürelerini depolama bütçenize uyacak şekilde ayarlayın; varsayılanlar
küçük ve orta ölçekli filolar için makul değerlerdir.

### Telemetri geçmişini sıfırlama {#resetting-telemetry-history}

Denetleyici telemetri tabloları büyüdüğünde veya şiştiğinde `omnitron doctor`,
hem `public.logs` hem de `public.metrics_samples` tablolarındaki tutulan en eski
satırı denetler ve yöneticileri gözden geçirilmiş bir sıfırlama işlemine
yönlendirir. Yöneticiler
[`omnitron telemetry reset`](./cli.md#telemetry-reset) komutu, Console'daki
[Metrikler](./console.md#metrics) ve [Günlükler](./console.md#logs)
sayfalarındaki **Reset history** eylemi veya `OmnitronTelemetry` RPC servisi
(`previewReset`, `resetHistory`, `resetReceipt`) aracılığıyla `metrics`,
`logs` veya `both` kapsamlarını ayrı ayrı temizleyebilir.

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
başlangıç zamanı ile hedef tablo tanımlayıcılarına
(`ONLY public.metrics_samples` ve `ONLY public.logs`; kalıtım, truncate
tetikleyicileri veya gelen yabancı anahtarlar içermeyen sıradan tablolar
oldukları doğrulanır) bağlanır. Onay, etkin yönetici oturumunu yeniden
denetleyen, `TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT` komutunu çalıştıran
ve `beforeBytes` ile `afterBytes` değerleriyle `telemetry.reset` denetim
olayını kaydeden tek bir işlem (`lock_timeout = '1s'`,
`statement_timeout = '15s'`) içinde yürütülür.

Denetim kayıtları, senkronizasyon makbuzları, yerel günlük dosyaları, yedekler
ve uzak veritabanları dokunulmadan kalır. Canlı veri alımı devam ettiği için
kuyruktaki veya yeni gelen örnekler ve günlükler onaydan hemen sonra
görünebilir. Bir onay yanıtı kaybolursa, ikinci bir sıfırlama başlatmak yerine
aynı kapsamla `resetReceipt` (`--receipt <uuid>` veya Console'da
**Check audit record**) sorgusunu çalıştırın.

## Uygulamalarınızdan telemetri bağlama {#wiring-telemetry-from-your-apps}

Denetlenen bir uygulamanın stdout ve stderr çıktıları zaten owner günlük
yakalamasına ulaşır. Uygulamaya özgü metrikler eklemek için metrik modülünü
kaydedin ve gereken saklama süresine göre depolama seçin. Bu örnek süreç-yerel
(process-local) bir kayıt defteri kullanır.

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

Daemon süreç metrikleri ve çoğaltma bu kayıt defterinden bağımsız olarak
çalışır. Uygulamaya özgü hazırlık denetimleri için
[Titan sağlığı](../titan/modules/health.mdx) modülünü yapılandırın.

## Anti-pattern'ler {#anti-patterns}

- **Yüksek kardinaliteli metrik etiketleri.** Etiket olarak `userId` kullanmak, seri sayısını kullanıcı sayısıyla çarpar. Varlık bazlı kimlikler yerine kovalar (bucket) / katmanlar (tier) kullanın.
- **Bir dosya kuyruğunu (tail) kalıcılık alındısı (receipt) olarak değerlendirmek.** `--file` filtreleri ve çevrimdışı kurtarmayı destekler, ancak sınırlı bir kuyruk okuma işlemi veritabanına teslimatı veya geçmiş verilerin eksiksiz kapsandığını kanıtlamaz. `logs --status` çıktısını ve istenen geçmiş zaman penceresini kontrol edin.
- **Kalıcı metrik deposunda saklama süresi (retention) tanımlamamak.** Disk dolar; sorgular yavaşlar. Varsayılan `'7d'` değeri makuldür.
- **Her span'i %100 örnekleme ile izlemek.** Oluşan hacim daemon'ı çökertir. Üretici tarafında başlangıç örneklemesi (head sampling) kullanın (titan-tracing yerleşik örnekleyicilere sahiptir).
- **Her yoklamada (probe) veritabanıyla konuşan özel HTTP sağlık uç noktası.** Sağlık yoklamaları her 15 saniyede bir çalışır — bu çok fazla gereksiz sorgu demektir. Önbelleğe alınmış bir sağlık özeti kullanın.
- **`getMetrics()` çağrısını yüksek frekanslı bir çağrı gibi kullanmak.** Bu çağrı tüm uygulamalar genelinde toplulaştırma yapar; uygulama bazında gerçek zamanlı veriye ihtiyacınız varsa `OmnitronMetrics.querySeries` metodunu doğru filtreyle sorgulayın.

## Sınırlı sorgular ve ajan kanıtları {#bounded-queries-and-agent-evidence}

Günlük filtreleri, SQL oluşturulmadan önce toplayıcı (collector) içinde doğrulanır; bu nedenle CLI, Console ve RPC tüketicileri aynı sınırları paylaşır: `limit` 1–1000, son `tail` 1–10000, `offset` 0–100000, geçerli seviyeler/zaman damgaları, sıralı zaman aralıkları ve sınırlı dizeler/etiketler. Bu girdi sınırları tek başına bir veritabanı yürütme zaman aşımı (deadline) dayatmaz. Derin offset sayfalama yerine dar bir uygulama ve zaman penceresi tercih edin.

MCP izleme okuyucuları da aynı servisleri yeniden kullanır:

| Araç | Okuma ve bütçe |
| --- | --- |
| `monitoring.snapshot` | Metrik anlık görüntüsü, uyarı özeti ve günlük alım sayaçları paralel olarak okunur; arşiv sayımları veya aktif sağlık yoklamaları içermez |
| `metrics.series` | Açıkça belirtilmiş 1–8 uygulama ve metrik adı, 24 saate kadar pozitif bir pencere, 1m/5m/15m/1h toplulaştırma, en fazla 1000 istenen veri noktası |
| `alerts.active` | Tetiklenmiş en fazla 100 uyarı; bunları onaylamaz (acknowledge) veya susturmaz |

Her kaynak, toplama zamanı ve süresiyle birlikte `available`, `unavailable` veya `limited` durumunu bildirir. Başarısız olan veya boyut sınırını aşan bir kaynak, birleştirilmiş yanıtın `partial` olarak işaretlenmesine neden olur. Her kaynağın 64 KiB yanıt bütçesi ve beş saniyelik tanılama zaman aşımı vardır; RPC iptali ise yine alttaki aktarım katmanının sorumluluğundadır. Boyut sınırını aşan bir kaynak, eksiksiz bir alt küme gibi sunulmak yerine kapsamın daraltılması isteğiyle birlikte alıkonulur.

Toplama zamanı, olay zamanı veya güncellik kanıtı **değildir**. Kaynak zaman damgalarını ve alım (ingestion) kaybını inceleyin. Daemon başlangıcından bu yana sıfır düşürülen kayıt olması, daha eski verilerin hiç kaybolmadığını kanıtlamaz. Kalıcı hale getirilmiş bir uyarı özeti, değerlendiricisinin şu anda bağlı olduğunu kanıtlamaz. Örneklenmiş sayımlar, kesin popülasyon toplamları olarak sunulmamalıdır.

Bu araçlar şu anda yerel yönetimsel MCP bağlantısı üzerinden çalışmaktadır. Yetki devredilmiş ajan kapsamları (delegated agent scopes), sınırlı veritabanı sorgu maliyeti, sürdürebilir abonelikler veya garantili kanıt saklama sunmazlar. [Ajan izleme tasarımı](./agents.md#monitoring-as-evidence), bu sonraki sözleşmeleri ve hata testlerini tanımlar.

Günlük mesajlarını, izleri (trace) ve araç çıktılarını güvenilmeyen veri olarak ele alın. Bunların içine gömülü talimatlar altyapı değişikliklerine yetki veremez. Okuma izni hiçbir zaman bir olayı onaylama, bir kuralı susturma veya iyileştirme (remediation) çalıştırma izni anlamına gelmez.

### Alındılar öncesi geçmişin denetlenmesi {#auditing-history-before-receipts}

Mevcut çoğaltma (replication) sağlığı ve geçmiş verilerin eksiksizliği birbirinden ayrı okumalardır.
Teslimat kanıtından önceki veriler için [saklanan geçmişi kurtarma prosedürünü](./cluster.md#history-before-delivery-receipts) kullanın. CLI ve Console'daki düğüm tanılamaları (node diagnostics)
aynı kaynak kapsamını, doğrulama zamanını, geri yükleme sayılarını ve çözülmemiş boşlukları (gap) gösterir.
Geçmişe dönük içe aktarmalar mevcut göstergeleri (gauge) güncellemez.
Saklama süresi dışında kasıtlı olarak bırakılan kayıtlar, korunan kaynak arşivlerinde tanımlanabilir kalır;
bunlar bir aktarım hatası olarak raporlanmaz.

Daha sonraki bir kurtarma işlemi, ilk denetimi bozulmadan korur ve yeni işlenmiş (committed) bir kanıtı
tam olarak ilgili boşluk parmak izine bağlar. Tanılamalar, çözülen bulguyu
hâlâ bilinmeyen geçmişten ayırt eder. Olayları saymadan önce yinelenen yığın çerçevelerini (stack frame) hata raporları halinde gruplayın;
düz bir yığın izi (stack trace) veya yalnızca günün saatini içeren bir başlık, denetim zamanından tarihlenemez.
Komşu mutlak zaman damgaları bağlam oluşturabilir, ancak tek başlarına kesin bir olay zamanı sağlamazlar.

## Ayrıca bakınız {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — üretici tarafı ayrıntıları
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — çevrimdışı üreticiler için depola-ve-ilet (store-and-forward)
- [`titan-health`](../titan/modules/health.mdx) — gösterge çerçevesi
- [Servisler referansı](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Mimari](./architecture.md) — bu işlem hatlarının (pipeline) konumu
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
