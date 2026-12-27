---
sidebar_position: 9
id: "tr/omnitron/cluster"
slug: "/tr/docs/omnitron/cluster"
title: "Küme + Filo"
description: "Çok düğümlü Omnitron — lider seçimi, durum replikasyonu, filo operasyonları."
locale: "tr"
canonicalId: "omnitron/cluster"
canonicalSha256: "fbf8aeac9871a062"
---

# Küme + filo {#cluster-fleet}

Omnitron'u birden fazla düğümde çalıştırdığınızda iki alt sistem
bunları koordine eder: **küme** (lider seçimi, kontrol düzlemi
tutarlılığı) ve **filo** (düğüm envanteri, düğümler arası sorgular).

Bu sayfa her ikisini de kapsar. Tek düğümlü operatörler burayı atlayabilir —
`cluster.enabled: true` ayarlanmadan veya filo düğümleri kaydedilmeden
bunların hiçbiri çalışmaz.

`apps/omnitron/src/cluster/` ve
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`
üzerinden doğrulanmıştır.

Sahip (owner), koruyucu (guardian), düğüm topolojisi ve Console terminolojisine
görsel bir giriş için [mimari kılavuzu](./architecture.md) ile başlayın.

## İki rol, iki katman {#two-roles-two-layers}

| Katman | Kavram | Servis kimliği |
| ----- | ------- | ---------- |
| Küme | Küçük bir arka plan programı kümesi arasında lider / takipçi | `OmnitronCluster` |
| Filo | Düğüm envanteri, düğümler arası filo operasyonları | `OmnitronFleet`, `OmnitronNodes` |
| Durum eşitleme | Arka plan programından arka plan programına toplu replikasyon | `OmnitronSync` |

`role: master` rolündeki bir arka plan programı kontrol düzlemidir.
`role: slave` rolündeki bir arka plan programı otonom olarak çalışır ve
`OmnitronSync` üzerinden master ile geri eşitlenir. İsteğe bağlı küme koordinasyonu,
`OmnitronCluster` aracılığıyla mevcut veritabanı kira (lease) sahibini gözlemler;
uygulama sahipliğini otomatik olarak devretmez.

## Ne zaman ne kullanılmalı {#when-to-use-what}

| Kurulum | Kullanım |
| ----- | --- |
| Tek makine, HA gerekmiyor | Hiçbiri — varsayılan `role: master`, küme yok |
| Birden fazla makine, lider kavramı yok (her arka plan programı bağımsız) | Filo — düğümleri kaydedin, bunlar arasında sorgulama yapın |
| Paylaşılan bir otorite gözlemi gerektiren birden fazla denetleyici | İsteğe bağlı PostgreSQL kira koordinasyonu; harici etkiler yine alıcı çitlemesi (fencing) gerektirir |
| Merkezi bir master ile eşitlenen otonom uçlara sahip çok bölgeli yapı | Filo + master-slave rol deseni (küme gerekmez) |

## PostgreSQL otoriteli koordinasyon {#postgresql-authoritative-coordination}

`LeaderElection` artık isteğe bağlı
`@omnitron-dev/titan-database/coordination` sağlayıcısını kullanır.
`titan_database_leases` içindeki bir satır; denetleyici kimliğini, her süreç
yaşam döngüsü için yeni bir enkarnasyonu, kalıcı bir ondalık dönemi (epoch) ve
PostgreSQL tarafından ölçülen sona erme süresini kaydeder.
`016_cluster_lease` geçişi (migration), bu tabloyu Omnitron'un geçiş cephesi
(facade) üzerinden oluşturur. Sağlayıcı başlangıç sırasında tablo oluşturmaz.

Bu, önceki eşler arası seçim (peer-election) uygulamasının yerini alır.
`requestVote` ve `leaderHeartbeat` artık RPC metotları değildir. Uzaktaki bir
çağıran kendini lider olarak ilan edemez, bir dönemi (term) değiştiremez veya
seçimleri bastıramaz. Kalan tüm küme RPC metotları kimliği doğrulanmış otorite
gerektirir.

Kira edinme ve yenileme eşzamanlı olarak işlenir (commit). Yarışmacılar aynı
veritabanı satırı üzerinden sıralanır; bir kiranın serbest bırakılması dönemi
(epoch) silmek yerine korur. Yeni bir sahip daha yüksek bir dönem alır. Süresi
dolmuş bir izin yenilenemez ve eski bir sahip halefinin kirasını serbest
bırakamaz. Ondalık dizeler, JavaScript'in güvenli tamsayı aralığının üzerindeki
dönemleri korur.

PostgreSQL; [çakışma duyarlı ekleme](https://www.postgresql.org/docs/current/sql-insert.html),
[satır kilitleme](https://www.postgresql.org/docs/current/explicit-locking.html) ve
[veritabanı saati](https://www.postgresql.org/docs/current/functions-datetime.html)
sağlar. Tüm yarışmacılar aynı yazılabilir veritabanını kullanmalıdır. Kurtarma/yük
devretme (failover) politikası, işlenmiş dönemleri korumalıdır. Bu, bağımsız bir
Raft çoğunluğu (quorum) veya replike edilmiş bir Omnitron komut günlüğü değil,
veritabanı destekli bir koordinasyondur.

### Otorite ve etki çitlemesi {#authority-and-effect-fencing}

Bir çalışan (worker), yönetilen bir yığın (stack) durdurma işlemini yalnızca
denetleyicinin Ed25519 imzasını doğruladıktan ve yazılabilir PostgreSQL birincil
sunucusundaki güncel kirayı okuduktan sonra kabul eder. İmzalı plan; kayıtlı
küme ve düğümü, kaynak proje ve yığını, sahip revizyonunu, uygulama nesillerini,
değişmez konteyner kimliklerini ve sona erme süresini bağlar. Çalışan, kabul
edilen en yüksek dönemi kalıcı durumunda hatırlar. Uygulama kapatma, altyapı
emekliye ayırma ve konteyner kaldırma adımları arasında otoriteyi yeniden
kontrol eder. Kaybedilen bir kira kısmi bir durdurma bırakabilir. Devam etmeden
önce düğüm bazındaki sonucu inceleyin ve mevcut liderden yeni bir plan alın.
Bir devir öncesinde kabul edilen iş tamamlanabilir. Ulaşılamayan bir düğüm
onaylanmamış olarak kalır.

Aynı PostgreSQL işlemi (transaction) içindeki etkiler için
`PostgresLeaseStore.withLease` kullanın. Alıcı protokolü `stack.stop` ve
`stack.resume-installed` işlemlerini destekler. Kurtarma işlemi; son düğüm
durdurmasını, uygulama nesillerini, tutulan sürümü, başlatma yapılandırmasını ve
yerleşimi yeni bir imzalı operasyona bağlar. Her düğüm, sahibini açmadan önce
ve her başlatmayı göndermeden önce canlı kirayı kontrol eder. Zaten kabul
edilmiş bir başlatma, liderlik devri boyunca tamamlanabilir. Sonraki
başlatmalar güncel otorite gerektirir. Bir kurtarma planının beş dakikalık bir
kabul penceresi vardır. Yeni dağıtımlar ve altyapı sağlama (provisioning) ayrı
alıcı bağdaştırıcıları gerektirir. Bkz. [Kurulu uygulamaları sürdürme](./projects.md#resume-installed-applications).
Durumlu yük devretme (stateful failover) ek olarak veri servisi tarafından
uygulanan bir çit (fence) gerektirir. Bkz. [teslimat kapıları](./release-readiness.md).

Denetleyici, yerel güncelliği veritabanı isteğinden **öncesinden** başlayarak,
konak askıya alma (host suspension) için monotonik zaman ve duvar saati sona
erme koruması kullanarak sınırlar. Gecikmeli bir yanıt yeni bir tam yaşam süresi
başlatamaz. Veritabanı hatası, kaybedilen yenileme veya süresi dolmuş onay,
denetleyiciyi takipçi durumuna düşürür. Bekleyen istekler, kapatma veya
operatörün talep ettiği görevden çekilme (step-down) sonrasında onu yeniden
canlandıramaz.

### Bir denetleyici veya çalışan kaydetme {#enroll-a-controller-or-worker}

`016_cluster_lease` Omnitron geçişini paylaşılan otorite veritabanına uygulayın.
Arka plan programı servis ortamını `OMNITRON_CLUSTER_DATABASE_URL` ile yapılandırın.
Denetleyicilere `titan_database_leases` üzerinde `SELECT`, `INSERT` ve `UPDATE`
yetkisi verin. Çalışanlar yalnızca `SELECT` gerektirir. Uzak bağlantılar
`sslmode=verify-full` gerektirir. Onaylanmış kira yazımlarını koruyan bir
veritabanı yük devretme politikası kullanın.

İlgili örneğin özel `$OMNITRON_HOME/config.json` dosyasında aşağıdaki alanları
ayarlayın. Katılımcılar arasında aynı küme kimliğini ve her kurulum için
benzersiz, kararlı bir alıcı kimliği kullanın. Her hedefin eşleşen `nodeId`
değerini yığın topolojisinde sabitleyin. Bir düğümün adresi, bir tahsisi kabul
eden kimlikten bağımsız olarak değişebilir.

```json
{
  "cluster": {
    "enabled": true,
    "clusterId": "west",
    "recipientId": "edge-01",
    "discovery": "postgres",
    "leaseTtlMs": 15000,
    "heartbeatInterval": 2000
  }
}
```

İki zamanlama alanı isteğe bağlıdır. Her kira en az üç nabız (heartbeat)
aralığını kapsamalıdır. Denetleyicilerin ayrıca seçim için yerel bir filo
kimliğine ihtiyacı vardır. Bir çalışanın kalıcı kaydı, yeniden başlatmada eksik
yapılandırmayı veya farklı bir kimliği reddeder. Sıradan tek denetleyicili
filolar varsayılan devre dışı modu kullanabilir.

## `OmnitronCluster` RPC servisi {#omnitroncluster-rpc-service}

| Metot | Yetki | Etki |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin veya kontrol düzlemi servisi | Koordinasyon, otorite nedeni, dönem, gözlemlenen lider ve kira güncelliği |
| `stepDown()` | administrator | Yerel olarak rütbe düşür, bu dönemi serbest bırak ve yeniden yarışmadan önce bir kira aralığı bekle |
| `isLeader()` | viewer/operator/admin veya kontrol düzlemi servisi | Bu denetleyicinin şu anda onaylanmış taze bir izne sahip olup olmadığı |

```bash
omnitron cluster status
omnitron cluster step-down
```

Durum çıktısı `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` ve
bu arka ucun desteklediği alıcı operasyonlarını `fencedOperations` içinde
içerir. Otomasyonda `omnitron --json cluster status` kullanın. `participant`;
denetleyici, kayıtlı çalışan ve tek başına arka plan programını ayırt eder.
Çalışanlar kayıtlı kimliklerini bildirir. Tanılama servisi olmayan eski bir eş,
bilinmeyen katılım ve sıfır olmayan bir CLI çıkış durumu üretir. Kurtarma ön
kontrolü, süreç sahibinin yeteneklerini ve tutulan kanıtları ayrı ayrı denetler.
`term` ondalık bir dönem dizesidir veya hiçbir otorite gözlemlenmediğinde
`null` olur. Süresi dolmuş bir gözlemin `leaderId` değeri yoktur. Eski `votedFor`
alanı kaldırılmıştır. CLI, Console'un düğüm tanılamasına döndürülen aynı otorite
ve nedenleri bildirir.

Bir kira serbest bırakma onaylanamazsa görevden çekilme başarısızlık bildirir;
yerel denetleyici rütbesi düşürülmüş olarak kalır ve veritabanı kirası normal
şekilde sona erer. Asla başka bir denetleyicinin zaten görevi devraldığını iddia
etmez. Süreç kapatma da otoriteyi serbest bırakmadan önce bekleyen edinme/yenileme
sonuçlarını geçersiz kılar.

### Yükseltme sınırı {#upgrade-boundary}

Bir arka ucu değiştirmeden önce eklemeli şema genişletmesini hazırlayın ve
doğrulanmış bir geri alma (rollback) yapıtı saklayın. Mevcut master/slave
süreçlerinin küme koordinasyonunun etkinleştirilmesine ihtiyacı yoktur. Etkin bir
kontrol düzleminde eski eşler arası seçim denetleyicilerini kira
denetleyicileriyle karıştırmayın: yeni koordinasyon modunu kabul etmeden önce tüm
katılımcılarda eski seçimi devre dışı bırakın. Bu değişiklik tek başına ne
çalışan iş yüklerini aktarır ne de durumlu bir yük devretmenin güvenli olduğunu
kanıtlar.

## Yapılandırma eşitleme — `ConfigSyncService` {#config-sync--configsyncservice}

Arka plan programı, bir denetleyicide küme başlangıcı başarılı olduğunda bir
yapılandırma karma (hash) izleyicisi oluşturur. İzleyici karşılaştırma ve
eşitleme yardımcıları sunar. Ekosistem dosyalarının denetleyiciler arasında
otomatik dağıtımı arka plan programı başlangıcına bağlı değildir. Gözden
geçirilmiş bildirimleri her denetleyicide bağımsız olarak sağlayın.

## `OmnitronFleet` RPC servisi — düğüm envanteri {#omnitronfleet-rpc-service--node-inventory}

Kümelerden ayrıdır. Bir filo, kayıtlı herhangi bir düğüm kümesidir;
lider seçimine ihtiyaç duymazlar.

| Metot | Yetki | Etki |
| ------ | ---- | ------ |
| `listNodes()` | viewer | Tüm kayıtlı filo düğümleri |
| `getNode({nodeId})` | viewer | Kimliğe göre tek düğüm |
| `getSummary()` | viewer | Toplu sağlık durumu, sayılar |
| `registerNode(registration)` | operator | Filoya bir düğüm ekle |
| `removeNode({nodeId})` | operator | Kaldır |
| `setRole({nodeId, role})` | operator | Yükselt / düşür |
| `drainNode({nodeId})` | operator | Bu düğümdeki iş yüklerini boşalt |

### `FleetNode` {#fleetnode}

```typescript
interface FleetNode {
  id:       string;
  hostname: string;
  address:  string;
  role:     'master' | 'slave';
  status:   'online' | 'offline' | 'draining';
  lastSeen: number;
  // ... metadata (CPU/RAM snapshots, app counts)
}
```

### Filo canlılığı {#fleet-liveness}

Master zamanlayıcı, kendi kayıtlı satırını yapılandırılmış sağlık kontrolü
aralığında günceller. Uzak sağlık ve bağlantı bilgileri, kayıtlı düğümlere
yapılan kontrollerden ve kimliği doğrulanmış ağ (mesh) gözlemlerinden gelir. Bir
çağıran, yalnızca kimliğini belirterek rastgele bir düğümün canlılığını
güncelleyemez.

Filonun çevrimdışı algılama eşiği
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
(varsayılan `90_000 ms`) tarafından belirlenir.

## `OmnitronNodes` — genişletilmiş düğüm yönetimi {#omnitronnodes--extended-node-management}

Filo servisi canlı kayıt defterini tutar; `OmnitronNodes` ise
**kayıtlı envanteri** (bildirilen düğümler, SSH kimlik bilgileri,
sağlık geçmişi) tutar. Örtüşürler ancak farklı amaçlara hizmet ederler.

Temel metot kategorileri:

- **Envanter**: `listNodes`, `getNode`, `addNode`,
  `updateNode`, `removeNode`.
- **Bağlanabilirlik**: `checkNodeStatus`, `checkAllNodes`,
  `triggerNodeCheck`.
- **Geçmiş**: `getCheckHistory`, `getUptimeBar`,
  `getNodeHealthSummaries`.
- **SSH**: `listSshKeys`.
- **Kontrol yapılandırması**: `getCheckConfig`, `setCheckConfig`
  (ping/SSH/omnitron zaman aşımları).

### Çalışma süresi çubukları {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})`, zaman dilimlerine
bölünmüş geçmiş sağlık verilerini döndürür. Web uygulaması bunu
yeşil/sarı/kırmızı erişilebilirlik çubukları için kullanır.

| Parametre | Varsayılan (RPC metodu) |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (dilim başına 5 dk) |

Her dilim, ping / omnitron çalışma süresini `0.0–1.0` arası bir
yüzde olarak raporlar. (Arka plan programının sağlık izleyici çalışanı
daha uzun bir saklama penceresi tutar — `retentionDays: 90`, `uptimeIntervalMs:
86_400_000` — ancak bunlar bu metodun varsayılan pencerelemesini değil,
kontrol depolamasını yönetir.)

## Durum senkronizasyonu — `OmnitronSync` servisi {#state-sync--omnitronsync-service}

Master-slave çoğaltma (replication) mekanizmasıdır. Slave düğümler yerel olarak metrikleri, günlükleri (log), izleri (trace) ve uyarı olaylarını toplar. Master düğüm, kimliği doğrulanmış Netron bağlantısı üzerinden her 15 saniyede bir yığınları (batch) çeker, bunları işleyip veritabanına alır (ingest), ardından kabul edilen, mükerrer olan veya açıkça reddedilen (discard) kimlikleri onaylar (acknowledge). Başarısız olan kayıtlar beklemede kalır.

| Yöntem | Etki |
| ------ | ------ |
| `drainBuffer({limit?})` | Slave tarafı: periyodik senkronizasyonu beklemeden bekleyen verileri çeker |
| `ackDrained({ids, receipt?})` | Kimlikleri atomik olarak serbest bırakır ve kesinleşmiş (committed), atılmış (discarded) veya doğrulanmamış (unverified) sonuçlarını kaydeder |
| `getSyncStatus()` | Ölçülen kuyruk bayt/yaş değerleri, kalıcı alındı (receipt) geçmişi, kesintisiz ilerleme ve kaydedilen kayıplar |

Saklanan geçmiş veriler için [denetleyici mutabakatı](#reconcile-historical-metric-receipts) üzerinden `readUnverifiedMetrics` ve `acknowledgeReconciliation` yöntemlerini kullanın. Yalnızca makine kullanımına yönelik `issueAlertDrill` ve `inspectAlertDrill` yöntemleri ise [uyarı teslimat tatbikatının](./observability.md#alert-drill) worker tarafını sağlar.

### Bağlantı kimlik bilgileri {#connection-credentials}

Kayıtlı düğümler için denetleyici (controller) her zaman daemon'a bir Xec SSH tüneli açar ve taşıyıcı belirtecini (bearer token) yalnızca sayısal loopback dinleyicisine sunar. Tek başına erişilebilir bir genel TCP portu yalnızca bir canlılık yoklamasına (liveness probe) izin verir. Yerleşik mesh çeviricisi (dialer), her düğüm için beş dakikalık bir `service_role` kimlik bilgisi üretir. Eşzamanlı çağrıları ve heartbeat okumalarını birleştirerek (coalescing), bu kimlik bilgisini süresi dolmadan 30 saniye önce aynı Netron eşinde (peer) yeniler. SSH tüneli ve çalışan işlemler yerinde kalır. Düğüm, her çağrıda imzalı kimliği ve geçerlilik süresini bağımsız olarak denetler.

Kimlik bilgisi yenileme işleminin on saniyelik bir zaman sınırı vardır. Başarısızlık, bekleyen işlemin gönderilmesini engeller ve yeni bir kimlik bilgisiyle yeniden bağlanır; bir uygulama mutasyonunu yeniden oynatmaz (replay). Reddedilen bir imza, önbelleğe alınmış düğüm imzalama gizli anahtarını temizlerken; aktarım zaman aşımı, gizli anahtarın hatalı olduğunu iddia etmez. Mesh durumu, gizli kimlik materyalini içermeden `credentialExpiresAt`, `credentialRefreshedAt` ve `lastCredentialError` alanlarını dışa aktarır. CLI ve Console, süresi dolmuş bir kimliği kimliği doğrulanmış sağlıklı bir bağlantıdan ayırt eder.

Çağrı başına belirteç geçerlilik süresi tanımlarken düğümlerden önce master'ı güncelleyin: eski master sürümleri kabul edilmiş bir eşin kimliğini yenileyemez. Özel bir çevirici `refreshCredential` ve `expiresAt` sağlayabilir; yenilenemeyen kimlik bilgileri süre dolduktan sonra yeni bir bağlantı gerektirir. Düz, kimliği doğrulanmamış bir bağlantı canlılık yoklaması yapabilir ancak çoğaltma gerçekleştiremez.

Mesh kimlik doğrulaması, uzak daemon'ın sınırlı bir geçerlilik süresine sahip bir `service_role` sorumlusunu (principal) onaylamasını gerektirir. Bir ping yalnızca erişilebilirliği kanıtlar. Kabul için bir sürüm numarası okumak, bir giden kutusunu (outbox) yoklamak ve komut göndermek için kimliği doğrulanmış eş gereklidir. Aynı daemon adresine işaret eden birden fazla kayıtlı düğüm kimliği varsa, kayıt belirsizliği giderilene kadar bu adres kontrol için kullanılamaz.

Yığın (stack) dağıtımları, mesh ile aynı kayıtlı daemon ana bilgisayarını, portunu ve isteğe bağlı düğüm kimliğini kullanır. Bir kayıt defteri (registry) veya güven deposu (trust-store) hatası, SSH gönderiminden önce dağıtımı durdurur.

SSH önyüklemesi (bootstrap) için, onaylamadan önce gözlemlenen ana bilgisayar parmak izini bağımsız olarak güvenilen bir kopyayla karşılaştırın. Otomasyon, tam olarak o ana bilgisayar, SSH portu ve kullanıcı için kayıtlı sabitlemeyi (pin) kullanır. Sabitleme olmadan Xec, denetleyici hesabının `known_hosts` dosyasında eşleşen mevcut bir girdi gerektirir. Yeni bir makine, kimlik bilgilerini alabilmeden önce açık bir güven kararına ihtiyaç duyar. [Bir ana bilgisayar anahtarını inceleyin ve onaylayın.](./terminal.md#verify-the-host-before-connecting)

### Senkronizasyon yapılandırması — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:  number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?: number;     // 1_000 entries when a drain request omits its limit
}
```

**Nihai tutarlılık (eventually consistent)** çoğaltması için tasarlanmıştır:
- Slave düğümler, etkinleştirilmiş veri kategorilerini `synchronous=FULL` ayarıyla yerel SQLite WAL içinde arabelleğe alır. Yapılandırılan bayt bütçesi, teslim edilmemiş en eski kayıtları çıkarabilir (evict); bu kayıplar kaydedilir.
- Master çekme işlemi kimliği doğrulanmış yeniden bağlantının ardından kaldığı yerden devam eder; başarısız kayıtlar arabellekte kalır.
- Bağlantı yeniden denemeleri üstel geri çekilme (exponential backoff) kullanır; uygulama süreçleri bağımsız olarak çalışmaya devam eder.
- Eşgüçlü (idempotent) yığınlar — yeniden denenmesi güvenlidir.
- Çakışma çözümü: yapılandırma için master zaman damgası kazanır; slave verileri yalnızca eklenebilir (append-only) yapıdadır.

### Senkronizasyon akışı {#sync-flow}

```mermaid
sequenceDiagram
  participant Slave
  participant Buffer as Slave buffer
  participant Master

  loop continuously
    Slave->>Buffer: append metric/log/trace/alert
  end
  loop master heartbeat (15s default)
    Master->>Slave: drainBuffer({limit: 1000})
    Slave->>Buffer: read pending entries
    Slave-->>Master: batch (entries remain pending)
    Master->>Master: ingest with deduplication
    alt confirmed outcome
      Master->>Slave: ackDrained({ids, receipt})
      Slave->>Buffer: acknowledge confirmed IDs
    else failure
      Master->>Master: retain diagnostic cause<br/>retry later
    end
  end
```

Master çevrimdışıysa, slave uygulamaları bağımsız olarak çalışmaya devam eder. Çoğaltma, verileri yapılandırılan arabellek bütçesine kadar tutar. Master geri döndüğünde, bekleyen veriler sonraki taramalarda boşaltılır; durum bilgisi ayrıca olası kayıpların kanıtını da korur.

### Bağlantı, birikmiş iş yükü ve teslimatı ayrı ayrı okuma {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` komutu ve Console düğüm ayrıntıları aynı yorumlamayı kullanır. Bağlı bir RPC kanalı çoğaltmayı değil, erişilebilirliği kanıtlar. Master'ın ilerleme bildirebilmesi için güncel bir durum bilgisi gerekir. Boş bir kuyruk boşaltılmış (drained) kabul edilir; taze bir kuyrukla birlikte yakın tarihli bir onay varsa senkronizasyon güncel ilerliyor (keeping up) demektir. Eski bekleyen veriler varsa yetişmeye çalışıyor (catching up), yakın tarihli bir onay olmadan bekleyen bir kuyruk varsa geride kalmış (behind) demektir. Süreler kaynak düğümde ölçülür, böylece ana bilgisayar saat sapması yapay bir gecikme oluşturmaz.

Yeni düğümler tam UTF-8 yük (payload) baytlarını raporlar. `bufferSize` bekleyen yükleri kapsar; `retainedBufferSize` ise saklama süresi dolmayı bekleyen serbest bırakılmış kayıtları da içerir. Bunların hiçbiri SQLite'ın, dizinlerinin veya WAL dosyasının dosya sistemi boyutu değildir. İşlemsel tetikleyiciler (transactional triggers) ve dizinli aramalar tarafından sürdürülen bir tekil (singleton) yapı, her yoklamada tüm kuyruğu taramadan durum bilgisi sağlar. Eski şemalar ölçülen bir yedek yöntem (fallback) kullanır.

İsteğe bağlı `evidence` nesnesi, daemon değişiminden ve normal saklama (retention) temizliğinden etkilenmeden korunur:

| Alan | Anlam |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | Kaydedilen geçmişin kapsamı; daha önceki veriler için hiçbir garanti çıkarılmaz |
| `producedThrough` | Bu arabellekte üretilen en yüksek yerel sıra numarası |
| `releasedThrough` | Artık beklemede olmayan kesintisiz sıra numarası; atılan veya çıkarılan kayıtları içerebilir |
| `committedThrough` | `firstTrackedId` değerinden itibaren kesintisiz kalıcı yük alındıları; bekleyen, doğrulanmamış veya kayıp bir kayıtta durur |
| `committedRows` | İlk veritabanı işlemesi (commit) veya sonraki yüke bağlı mutabakat ile onaylanan kayıtlar |
| `discardedRows` | Reddetme kaydedildikten sonra serbest bırakılan, kalıcı olarak reddedilmiş kayıtlar |
| `unverifiedRows` | Kalıcı yük kanıtı olmayan serbest bırakılmış kayıtlar |
| `evictedRows` | Yerel arabellek sınırları nedeniyle kaldırılan teslim edilmemiş kayıtlar |
| `lastCommittedAt`, `lastLossAt` | Onaylanan işlemeler ve bilinen kayıplar için kalıcı zaman damgaları |
| `reconciliation` | Sonraki `verifiedRows`, `restoredRows`, `lastReconciledAt` ve kanıt kapsamı (`master` veya `source`) |

Sıfır `unverifiedRows` sayısı, `firstTrackedId` değerinden itibaren bu kaydedilen dönemi (epoch) kapsar. Daha eski arabellek satırları, alıcıları alındı muhasebesinden önceki döneme ait olduğu için `syncOutcome = NULL` değerine sahip olabilir. Bu eksiklik ne kalıcılığı ne de kaybı kanıtlar; bu satırlar bu mutabakat sınırının (reconciliation frontier) dışındadır ve sessizce onaylanmazlar.

Bu sıra alanları, tamsayı hassasiyetini koruyacak şekilde dize (string) türündedir. İzlenen ilk kayıttan önceki sınır, henüz kesintisiz bir alındının kanıtlanmadığı anlamına gelir. Sayaçlar belirtilen izleme dönemi için geçerlidir. Kayıplar, kuyruk boşaldığında bile görünür kalır; bir yeniden başlatma veya saklama temizliği geçişi bunları silmemelidir.

Master, her alındının sonucunu verisiyle aynı işlem (transaction) içinde kalıcı hale getirir. Kaybolan bir yanıt ve tekrarlanan bir yığın bu sonucu korur: önceki bir reddetme hiçbir zaman kesinleşmiş bir mükerrer kayda dönüşmez. Bir reddetmeyi kaydetme başarısız olursa, kaynak o kaydı beklemede tutar. `015_persistent_metrics` geçişinden (migration) itibaren metrikler, aynı işlem içinde Titan'ın PostgreSQL bağdaştırıcısı aracılığıyla yazılır. Bu nedenle başarılı alındılar hem yükün hem de defter (ledger) kaydının kesinleştiğini kanıtlar. Özgün ölçüm zaman damgası ve kimliği doğrulanmış kaynak düğüm korunur.

Güncellenmiş slave daemon'larında, Titan'ın SQLite bağdaştırıcısı grafik geçmişini ve çoğaltma giden kutusunu tek bir işlemde yazar. Başarısız bir giden kutusu yazımı her ikisini de geri alır (rollback); aynı örnek kimlikleriyle yapılan yeniden denemeler kuyruğa mükerrer kayıt eklemez. Bu yaklaşım, gecikmiş örnekleri atlayabilen yoklama filigranının (polling watermark) yerini alır. Grafik saklama temizliği hiçbir zaman teslim edilmemiş giden kutusu kayıtlarını silmez.

Geçmiş `unverifiedRows` kayıtları bir yükseltme ile otomatik olarak yükseltilmez. Eski bir bellek içi hedef, özgün örneklerini kalıcı hale getirmeden değerleri almış olabilir. Eski düğümler yeni kalıcı alındıları hemen alabilir ancak atomik yerel giden kutusunu kazanmak için kendi arka uç güncellemelerine ihtiyaç duyarlar. Arabellek sınırları ve bilinen kayıp sayaçları uygulanmaya devam eder; bkz. [metrik kalıcılığı tanılaması](./observability.md#metric-persistence-and-confirmation).

### Geçmiş metrik alındılarını mutabık kılma {#reconcile-historical-metric-receipts}

Saklanan ve serbest bırakılmış metrik kayıtlarını incelemek için `omnitron --json node reconcile <node>` komutunu kullanın. Tespit edilen geçmişi onarmak istediğinizde `--restore` bayrağını ekleyin. Sayfalar kayıt ve bayt sayısına göre sınırlandırılır, kaynak dönemini/sınırını sabitler ve bir anahtar kümesi imleci (keyset cursor) döndürür. Normal veri toplama ve çoğaltma bağımsız olarak devam eder.

Bir örnek yalnızca metrik adı, uygulama, kaynak düğüm, etiketler, özgün zaman damgası ve değer eşleştiğinde eşleşmiş sayılır. Yeniden örneklenmiş (resampled) grafikler birebir kaynak örnekler değildir. Bir kimliği farklı bir içerikle yeniden kullanmak işlemi başarısız kılar. Eksik geçmiş, normal veri alımıyla aynı kararlı örnek kimliği ve Titan PostgreSQL bağdaştırıcısı kullanılarak geri yüklenir. Eski bir noktanın geri yüklenmesi en son gauge değerinin yerini almaz.

Master'ın `sync_reconciliations` günlüğü (journal) yeni bir `present` veya `restored` kanıtı, yük karması (hash), örnek kimliği, kaynak dönemi, özgün defter sonucu, alındı kimliği ve doğrulama zamanını kaydeder. Geri yüklenen örnekler, kanıtlar ve özet sayaçlar birlikte kesinleşir. Özgün `sync_ingested` iddiası korunur: bugün yapılan bir onarım, eski alıcının veriyi özgün teslimat sırasında kalıcı hale getirdiğini kanıtlamaz.

Kaynakta kanıt, hâlâ saklanan değişmez yük ve dönemle eşleşmelidir. Kaynağın günlüğü, `unverifiedRows` değerinin azaltılması ve `committedRows` değerinin artırılması tek bir SQLite WAL/FULL işleminde kesinleşir. Onay işlemi, kaynak anlık görüntüsünü okumadan önce SQLite yazıcısını rezerve eder; böylece eşzamanlı canlı veri alımı, ertelenmiş bir okumadan yazmaya yükseltmeyi (read-to-write upgrade) geçersiz kılamaz. Özgün `syncOutcome` ve `syncedAt` değerleri değiştirilmez. Tekrarlanan sayfalar ve kaybolan yanıtlar bir kaydı iki kez sayamaz veya geri yükleyemez. Başarısızlık sonrasında aynı imleçle yeniden deneyin; kuyruk sıfırlaması veya veritabanı geri yüklemesi gerekmez. Diğer kategoriler, budanmış yükler, reddedilmiş kayıtlar, çakışan içerik ve farklı bir dönem bu metrik kurtarma yoluyla onaylanamaz.

İsteğe bağlı günlüğün, Titan/Kysera üzerinden genel Omnitron geçiş çalıştırıcısını (migration runner) kullanan kendi sağlama toplamlı (checksummed) `sync_reconciliation_migrations` geçmişi vardır. İki tablo ekler ve çekirdek kayıt defterini değiştirmeden bırakır. Aynı kodla derlenmiş, gözden geçirilmiş bir worker; uygulama sahipliğini veya servis birimlerini değiştirmeden, çalışan daemon'ın yanında eski bir düğümü mutabık kılabilir. Worker'ı sabitleyip doğrulayın, düğümün mevcut yerel bağımlılıklarını kullanın ve önce veritabanını eski çalışma zamanıyla yeniden açmayı test edin. Normal CLI, RPC kullanır ve hiçbir zaman örtük olarak bir worker kurmaz.

Geri yükleme işlemi `monitoring.metrics.historyMaxAge` ayarına uyar; saklama süresi sonrasında eksik olan ve daha önce kesinleşmiş veriler sessizce diriltilmez. Bir kanıt, süresiz yük saklamayı veya replika/yedek erişilebilirliğini değil, geçmişte yapılmış bir işlemeyi (commit) kaydeder. Kanıt günlükleri, tam yükler olmadan, grafik ve kuyruk saklama sürelerinden bağımsız olarak karmaları ve kimlikleri tutar. Çözülmemiş herhangi bir geçmiş boşluk veya kaydedilmiş kayıp kaldığı sürece, kesintisiz sınır muhafazakâr davranır ve önceki sınırında kalabilir. Yalnızca tüm boşluklar kapatıldığında ve bilinen hiçbir kayıp kalmadığında bu belirsizliğin ötesine ilerler. CLI ve Console, doğrulanmış/geri yüklenmiş sayıları çözülmemiş geçmişten ayırt eder; okunamayan bir kanıt günlüğü açık bir tanılama hatası olarak kalır.

### Teslimat alındıları öncesi geçmiş {#history-before-delivery-receipts}

`firstTrackedId` öncesindeki verilerin özgün kalıcı teslimat kanıtı yoktur. Standart `node reconcile` komutu bilinçli olarak izlenen sınır içinde kalır. Ayrı bir saklanan geçmiş denetimi, özgün beyanları yeniden yazmadan veya bu sınırı geriye çekmeden şu anda nelerin mevcut olduğunu ortaya koyabilir.

Eski geçmişi kurtarırken şu sırayı izleyin:

1. Kuyruk saklama süresi daha fazla kanıtı silmeden önce, kaynak düğümlerdeki tutarlı SQLite anlık görüntülerini koruyun. Eski anlık görüntülerin ve PostgreSQL yedeklerinin envanterini çıkarın; doğrulama veritabanlarını ve sentetik smoke test kayıtlarını hariç tutun.
2. Örtüşen kaynak kimliklerini eksiksiz içerikleriyle karşılaştırarak doğrulayın. Yinelenen anlık görüntüleri özgün arabellek sırasına veya günlük UUID'sine göre birleştirin. Kaynak dosya karmalarını (hash), kesin zaman sınırlarını, satır sayılarını ve varsa eksik sıra aralıklarını kaydedin.
3. Sınırlandırılmış sayfaları hedefle karşılaştırarak inceleyin. Bir metriğin özgün adı, değeri, zaman damgası ve normalleştirilmiş etiketleriyle eşleşmesi gerekir. Yeniden örneklenmiş bir gauge ölçümü özgün bir ölçüm değildir. Eski SQLite günlükleri iletilen mikrosaniye sırası yerine milisaniye bilgisini saklamıştır: tüm yapılandırılmış alanlar ve eşit kayıt sayısı dahil olmak üzere saklanan hassasiyet düzeyinde karşılaştırma yapın.
4. Yalnızca eksik ve uygun kayıtları geri yükleyin. `reconcileHistoryPage`, Titan'ın PostgreSQL işlem (transaction) bağdaştırıcısını kullanır; yükler, sayfa kanıtları ve ilerleme sayaçları kalıcı PostgreSQL ayarlarıyla birlikte işlenir (commit). İncelenmiş bakım çalışanında kimliği doğrulanmış aktarım katmanını, yerel çalışma zamanını ve bellek/sayfa bütçelerini açıkça belirtin. Arka plan servisi (daemon) bunları asla örtük olarak kurmaz veya çalıştırmaz.
5. Kurtarma sonrasında salt okunur bir içerik karşılaştırmasını tekrarlayın. Çözümlenmemiş tüm aralık veya hassasiyet sınırlamaları dahil olmak üzere anlık görüntüleri ve denetim raporunu saklayın.

Ham dosyalar, veritabanı anlık görüntülerinde bulunmayan ek olaylar sağlayabilir. Etkin dosyalar için sabit bir bayt aralığı dahil olmak üzere özgün dosyaları kendi sunucularında koruyun. Yalnızca güvenilir mutlak zaman damgasına ve kesin olay kimliğine sahip kayıtları içe aktarın. Eklemeden önce hem tam yapılandırılmış içeriği hem de mevcut olayın zamanını ve mesajını kontrol edin: bir üstveri (metadata) uyuşmazlığı, yinelenen kayıt eklemek veya eski satırın üzerine yazmak için bir izin değil, açıkça çözümlenmemiş bir durumdur. Tarihsiz satırları ve eksik çok satırlı kayıtları arşivlenmiş olarak saklayın; fiziksel satır sayısı, kayıp olay sayısı değildir.

Bir zaman/mesaj çakışması yalnızca ek kimlik kanıtlarıyla çözülebilir. Örneğin, iki bitişik yaşam döngüsü kaydı aynı milisaniyede farklı `workerId` değerleri taşıyor olabilir. Bunları iki ayrı olay olarak ele almadan önce özgün satırları, karmalarını (hash) ve saklanan tüm alanları karşılaştırın. Tek başına farklı bir üstveri değeri, olayın eksik olup olmadığını veya aynı olayın dönüştürülüp dönüştürülmediğini belirlemez.

İncelenmiş bir kurtarma işlemini `resolvesGap` içeren yeni bir `HistoryManifest` olarak kaydedin: `sourceId`, `gapIndex`, `gapDigest` (`historyGapDigest` üzerinden), `evidenceDigest` ve kısa bir `explanation`. Başvuru, aynı düğüm ve kategoride halihazırda doğrulanmış, bilinen pozitif boşluk sayısı yeni kaynağın beklenen sayısına eşit olan bir kaynakla eşleşmelidir. Özgün bildirim (manifest) ve sayfa kanıtları değişmeden kalır. Bilinmeyen sayılar, değişmiş parmak izleri, çakışan kurtarmalar ve süresi dolmuş kayıtlar bir boşluğu kapatamaz. Yalnızca beklenen tüm satırları ve doğru karma zincirini içeren son işlem, ayrı kurtarma kanıtını ortaya koyar. Bunlar rastgele çözüm bayrakları kabul eden yeni bir RPC değil, incelenmiş bakım işlemleridir.

`sync_history_sources` değişmez bildirimleri ve ilerleme durumunu; `sync_history_pages` ise sıralı sayfa karmalarını ve işleme (commit) sonuçlarını depolar. Bunların sağlama toplamlı (checksum) ayrı geçiş (migration) geçmişi Omnitron/Titan/Kysera çalıştırıcısını kullanır. Sayfalar, son özeti (digest) ve toplam satır sayısı kaynak bildirimle eşleşmesi gereken bir karma zinciri oluşturur. Kaybolan bir yanıt aynı sayfayı yeniden oynatabilir; değişmiş veri, kırılmış bir zincir veya çakışan bir kimlik işlemi başarısız kılar. Kısmi bir içe aktarma açıkça kısmi olarak kalır. Normal veri alımı (ingestion), canlı gauge ölçümleri, kaynak sayaçları ve uygulama sahipliği bundan etkilenmez.

Kapsamı `omnitron node check <node>` ile inceleyin veya Console düğüm tanılamalarında **Teslimat alındıları öncesi geçmiş · kapsam ve boşluklar** bölümünü genişletin. Her ikisi de aynı `history` DTO'sunu okur: kaynak zaman sınırları, kontrol edilen/beklenen satırlar, mevcut/geri yüklenen sayılar, doğrulama zamanı, saklanan zaman damgası hassasiyeti ve açık boşluklar. Kurtarılan bir boşluk açıklamasını, doğrulama zamanını ve ayrı kaynak kimliğini `resolved` altında gösterir; çözümlenmemiş boşluklar görünür kalır. Doğrulanmış bir kaynak aralığı daha eski geçmişi onaylamaz. Bilinmeyen sayıda eksik satır bilinmeyen olarak kalır; boş bir kuyruk bunu sıfıra dönüştüremez.

Onarım sırasında yapılandırılmış saklama politikasına uyun. Metrik kurtarma, geçmiş ufkunun (history horizon) ötesindeki noktaları reddeder. Seçilen günlük ufkunun dışındaki eksik günlükler `expiredRows` olarak sayılır ve korunan kaynak arşivlerinde kalır; sırf yeniden budanmak (prune) üzere tekrar eklenmezler. İşleme (commit) kanıtları, her yükün kalıcı olarak saklanmasını değil, belirli bir zamandaki denetimi tanımlar. Veritabanı yedekleri, canlı tabloda ikinci bir kopya oluşturmadan mevcut günlük UUID'lerini ve tam içeriklerini bağımsız olarak kanıtlayabilir.

### Yeniden üretilebilir yerel düğüm paketleri {#reproducible-native-node-bundles}

Yerel arka plan servisi (daemon) güncellemelerini çalışan sürümün yanında hazırlayın. `package-lock.json` içeren bir paket `npm ci --omit=dev` ile kurulur; kurucu, aday dizini yayımlamadan önce bu kilit dosyasındaki herhangi bir değişikliği reddeder. Kilit dosyası içermeyen eski paketler kurulum yollarını korur, ancak geçişli (transitive) bağımlılık sürümleri dondurulmaz. Tekrarlanabilir bir filo dağıtımı hazırlarken bir kilit dosyası ekleyin ve doğrulayın.

Kurulum ve etkinleştirme ayrı aşamalardır. Kurulum arşiv karmasını doğrular, yeni bir kardeş dizine kurar, CLI'ını çalıştırır ve ortaya çıkan bağımlılık ağacını kaydeder. Bu sürümün yeniden kullanılması, eksiksiz kurulum alındısını doğrular. Çalışan bir sürümü yerinde onarmaz. Yerel (native) bağımlılıklar hedefin işletim sistemine, mimarisine ve Node çalışma zamanına göre derlenmeli ve test edilmelidir; dondurulmuş bir macOS çalışma zamanı bir Linux paketi değildir.

Hâlâ uygulama süreçlerinin sahipliğini elinde tutan bir arka plan servisi, tam bir düğüm güncellemesi için kontrollü bir yeniden başlatma gerektirir. Önce çalışan ve durdurulmuş uygulama envanterinin tam listesini, proje önyükleme politikasını, geçerli çerçeve (framework) sürümünü, servis birimini, özel durumu ve replikasyon kuyruğunu yakalayın. Her uygulama bağımlılıklarının bağımsız olup olmadığını beyan etmeli veya geri alınabilir bir çerçeve bağlama (framework-binding) sözleşmesi sağlamalıdır. Bakımdan önce yalıtılmış kopyalar üzerinde hem aday bağlamayı hem de önceki bağlamanın geri yüklenmesini doğrulayın. Geri alma (rollback) sırasında uygulama sürümlerini, kimlik bilgilerini ve verileri koruyun; yedekten sonra toplanan girdilerin üzerine asla eski bir replikasyon veritabanı geri yüklemeyin.

Etkinleştirmeden önce Omnitron, adayın yalıtılmış okuyucusu, hizmet veren Node yürütülebilir dosyası, ön yükleme (preload) argümanları, çalışma dizini ve özel ortamı ile önceden çevrimiçi olan uygulamaların disk üzerindeki önyükleme (bootstrap) bildirimlerini okur. Başarısız bir okuma, herhangi bir süreç durdurulmadan veya bağımlılık yeniden bağlanmadan önce geçişi reddeder; CLI ve Console aynı yükseltme hatasını alır. Ortam değişkenleri düğümde kalır ve envanter veya kurtarma alındılarının içine yazılmaz. Özdeş önyükleme yolları bir kez denetlenir, çevrimdışı uygulamalar içe aktarılmaz ve klasik uygulamalar kendi bağlama ve sağlık sözleşmeleri kapsamında kalır. Okuma işleminin toplam iki dakikalık bir zaman sınırı vardır. Bu işlem yükleyiciyi mevcut uygulama bağlamalarına karşı doğrular; aday bağlamaların yalıtılmış kopyalar üzerinde test edilmesinin yerini almaz.

Bir bildirim okuması her çalışan (worker) modülünü içe aktarmaz. Yalıtılmış veya sabitlenmiş bir uygulama çalışma zamanına geçiş yapmadan önce, paket karmaları ve yerel eklentilerin (native addon) yanı sıra eksiksiz fiziksel npm bağımlılık grafiğini doğrulayın. Node aynı ada sahip yerleşik bir modüle sahip olsa da `process`, `buffer` veya `events` olarak bildirilen bir bağımlılık bir npm paketidir; yerleşik modülü ikame eden bir bildirim, karma denetiminden geçebilir ancak `process/` gibi bir içe aktarma sırasında başarısız olur. Her kaydın doğrulayıcısını ve bağımlılık anlık görüntüsünü yapıtlarıyla (artifact) birlikte saklayın ve uygulamaları durdurmadan önce eksik anlık görüntüleri reddedin.

Her seferinde tek bir düğümü güncelleyin. Bir sonraki düğüme geçmeden önce önceden çalışan her uygulamanın sağlığını, RPC kimlik doğrulamasını ve replikasyon ilerlemesini doğrulayın. Tek başına çalışan bir arka plan servisi bu denetimi karşılamaz. [Arka uç devir iş akışı](./backend-handoff.md) yalnızca ayrı olarak hazırlanmış bir yerleşik sahip (resident-owner) geçişinden sonra kullanılabilir hale gelir; normal bir paket yükseltmesi süreç sahipliğini veya sistem hesabını sessizce değiştirmez.

### Kademeli yükseltmeler ve veritabanı değiştirme {#rolling-upgrades-and-database-replacement}

Ana sunucuyu (master) ve düğümleri bağımsız olarak yükseltin. Yeni ana sunucular `committedIds` ve `discardedIds` içeren sürümlendirilmiş bir alındı ekler; eski düğümler bu ek alanı yok sayar. Yeni düğümler eski onayları kabul etmeye devam eder, ancak bunları doğrulanmamış (unverified) olarak kaydeder. Yalnızca özel bir alıcıya gönderim (push) yapan bir çalışanın, denetleyicisi yükseltilmeden önce kimliği doğrulanmış çekmeyi (pull) desteklemesi gerekir. Dağıtımı ilerletmeden önce güncel bir ağ (mesh) durumunu ve yeni bir alındıyı kontrol edin.

SQLite geçişi (migration) sırasında mevcut bekleyen kimlikler değişmeden kalır. Yeni eklenen girdiler iletim hattında kalıcı rastgele bir arabellek dönemi (epoch) ve sıra numarası kullanır. Bu nedenle yeni bir yerel veritabanı, ana sunucu defterindeki (ledger) önceki veritabanı kimlikleriyle çakışamaz. Başka bir dönemden gelen alındı reddedilir. Bir veritabanı anlık görüntüsünü geri yüklemek yeni bir veritabanı oluşturmakla eşdeğer değildir: tüm durumunu bir bütün olarak geri yükleyin ve yeniden oynatmayı ana sunucuyla koordine edin. Tabloları el ile kopyalamayın veya sıra numaralarını sıfırlamayın.

SQLite kanıtları, Titan ve Kysera tarafından desteklenen herkese açık Omnitron geçiş (migration) çalıştırıcısını kullanır. Şema değişiklikleri ve geçiş geçmişi birlikte işlenir (commit). Geçiş eklemelidir ve yıkıcı bir otomatik geri alma (rollback) içermez. Eski ana sunucular yeni düğüm toplu işlerini onaylayabilir, ancak alındıları doğrulanmamış olarak kalır. Bir düğüm dönem nitelemeli (epoch-qualified) kimlikler üretmeye başladıktan sonra ikili dosyasının (binary) sürümünü düşürmek açık bir uyumluluk planı gerektirir: daha eski bir üretici sayısal kimliklere geri döner ve bekleyen bir girdiyi farklı bir defter anahtarı altında yeniden gönderebilir. Arka uç uyumluluk denetimleri hem ana sunucu hem de yerel düğüm geçiş kayıtlarını kapsar. `014_replication_receipts` ana sunucu geçişi, önceki atılmalar (discard) güvenilir biçimde çıkarılamadığı için geçmiş sonuçları doğrulanmamış olarak işaretler. Tekilleştirme (deduplication) defterinin bir saklama penceresi vardır; sınırsız bir tam olarak bir kez (exactly-once) arşivi değildir.

## Linux sistem güncellemesi teslim etme {#linux-system-delivery}

Kayıtlı bir Linux ana bilgisayarı, mevcut servisleri çalışmaya devam ederken onaylanmış bir operatör ve bir ana bilgisayar planı alabilir. Teslimatı ve etkinleştirmeyi ayrı onaylar olarak ele alın. Bir yönetici hesabı kullanın ve her ana bilgisayar için orijinal gelen kutusu ID'lerini, manifest özetlerini ve incelemeleri saklayın.

| Aşama | Komut | Saklanacak kanıt |
| --- | --- | --- |
| Ana bilgisayarı tanımlama | `omnitron fleet rollout delivery-recipient <node>` | Sabitlenmiş yönetici kaydı. Bu işlem düğümle iletişime geçmeden denetleyici kaydını okur. |
| Alıcı arşivini kabul etme | `omnitron fleet rollout import-receiver-catalog <directory>` | Orijinal arşivin yerel katalog incelemesi ve bağımsız yeterlilik kanıtı. |
| Alıcıyı bağlama | `omnitron fleet rollout import-receiver <binding>` | Seçilen alıcı için yerel gelen kutusu ID'si ve manifest. |
| Alıcıyı kurma | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` bir özet (digest) döndürür. `install` ve `inspect` bu özeti ve orijinal manifesti gerektirir. Kurulum, çalışma zamanı seçimini değiştirmez. |
| Operatör veya plan içe aktarma | `omnitron fleet rollout delivery-import <binding>` | Her teslimat için ayrı bir yerel gelen kutusu ve manifest. |
| Girdileri teslim etme | `omnitron fleet rollout delivery <operation> <inboxId>` | `review` adımından gelen alıcı özetini saklayın. Bunu `operator` veya `plan` için ve sonraki `inbox-status` ya da `inspect` işlemleri için kullanın. |
| Geçişi inceleme | `omnitron fleet rollout system-transition prepare <inboxId>` | **plan** gelen kutusunu, manifestini, alıcı incelemesini ve yerel seçim revizyonunu kullanın. Onaylamadan önce döndürülen yığınları (stack) ve uygulama ile konteyner sayılarını kontrol edin. |

Bunlar komut adlarıdır. Gerekli girdiler için sabitlenmiş CLI'ın `--help` çıktısını kullanın.
İncelenmiş geçişi yalnızca geçişin `apply` komutu isteyebilir. Hem `apply` hem de `recover`,
`--recipient-review` içindeki alıcı özetine ek olarak `--review` içinde orijinal hazırlık
özetini gerektirir.

**Bir yanıt kaybolursa**, aynı gelen kutusunu koruyun. Alıcı kurulumu için
`receiver inspect` kullanın. Pasif teslimat için `delivery inbox-status` ile
`delivery inspect` çıktılarını karşılaştırın. Bir geçiş için, kurtarmayı düşünmeden önce
orijinal örnek ve operatör makbuzlarını kontrol edin. Başka bir apply isteği göndermek,
halihazırda devam eden bir geçişi kesintiye uğratabilir.

### Ana bilgisayarın devraldığı aşama {#linux-host-operations}

Alıcı tarafında `omnitron service system-delivery`, dosyaları almadan önce kayıtlı
uç noktayı, hesabı ve fiziksel örneği kontrol eder.
`omnitron service system-transition`, incelenmiş bir systemd çifti geçişini denetler.
Ana bilgisayar tarafındaki mutabakat, kesintiye uğramış bir işlemi inceleyebilir.
Harici değiştirme sonrasında ileri yönlü önyükleme (forward boot), ayrı bir `review-forward`
özeti gerektirir. `omnitron service system-transition-worker`, geçiş mekanizması
tarafından başlatılan gizli bir çalışandır. Manuel olarak çağırmayın.

Yeterlilik girdileri, kabul koşulları ve kurtarma prosedürleri için
[0.4.40 ana bilgisayar yükseltme kılavuzuna](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/HOST-UPGRADES.md)
bakın.

## Çok bölgeli desenler {#multi-region-patterns}

Her bağımsız bölge için ayrı bir küme ID'si ve yetki veritabanı kullanın. Tek bir
bölgeler arası kontrol düzlemi, her katılımcının kira (lease) bütçesi içinde aynı
yazılabilir birincil sunucuya ulaşmasını gerektirir. Bağımsız olarak yönetilen düğümler,
bir kümeye kaydolmadan filo envanterini ve çoğaltmayı kullanabilir.

## Bağlantı kaybı ve veritabanı yük devretme {#connectivity-loss-and-database-failover}

Ağ bölünmesine uğrayan bir denetleyici, yenileme başarısız olduğunda veya yerel son süre
dolduğunda kullanılabilir yetkisini kaybeder. Yetkili birincil sunucuyu okuyamayan bir
çalışan, yeni bir durdurma etkisini reddeder. Okunabilir bir yedek sunucu (standby)
durdurma yetkisi veremez. Bir veritabanı kurtarmasından sonra, geri yüklenen kira geçmişini
alıcılar tarafından kabul edilen dönemlerle (epoch) karşılaştırın. Daha eski bir dönem veya
aynı dönemdeki çakışan bir örnekleme (incarnation) mutabakat gerektirir. Kısmi bir işlemi
yeniden denemeden önce mevcut uygulama sahiplerini koruyun ve düğüm makbuzlarını inceleyin.

## İşlemler {#operations}

| Amaç | Komut |
| ---- | ------- |
| Küme durumunu kontrol etme | `omnitron cluster status` |
| Mevcut liderliği bırakma (yönetici) | `omnitron cluster step-down` |
| Bir düğümü kaydetme | `omnitron node add --name N --host H ...` |
| Tüm düğümleri kontrol etme | `omnitron node check` |
| Bir düğümü boşaltma (drain) | `omnitron --json`, ardından `OmnitronFleet.drainNode` (henüz CLI kısayolu yok) |
| Düğüm bazında bağlantı kontrolü | `omnitron node check <id>` |
| Filo durumu | `omnitron fleet status` |
| Filo sağlığı | `omnitron fleet health` |
| Filo metrikleri | `omnitron fleet metrics` |

## Anti-desenler {#anti-patterns}

- **Gözlemlenen bir lideri daha sonraki bir etki için yetki olarak görmek.**
  Veritabanı işleminde veya uzak alıcıda güncel bir dönem (epoch) zorunlu tutun.
- **Tek bir koordinasyon ad alanındaki denetleyiciler için bağımsız veritabanları kullanmak.**
  Tüm adaylar, kurtarma sürecinde dönemleri koruyan tek bir yazılabilir yetki kaynağı kullanmalıdır.
- **Eski eş oylamasını PostgreSQL kiralarıyla karıştırmak.** Koordineli iş
  kabul etmeden önce etkinleştirilmiş tüm katılımcıları incelenmiş bir plan üzerinden geçirin.
- **Süresi dolmuş kira satırlarını silmek.** Bu işlem yalıtım (fencing) dönemlerini
  sıfırlar; sahipliği geçmişini silmeden serbest bırakın.
- **Sınırsız havuz/kilit beklemeleri.** Sonlu havuz edinme son süreleri yapılandırın;
  kira işlemleri SQL ifadelerini ve kilit beklemelerini zaten sınırlar.
- **`OmnitronSync`'i düşük gecikmeli RPC olarak ele almak.** Bu, nominal
  15 sn'lik ana düğüm çekme periyoduna sahip toplu çoğaltmadır. Gerçek zamanlı
  daemonlar arası koordinasyon için ilgili servise doğrudan RPC kullanın.
- **Bir ikincil (slave) düğümün `state.json` dosyasını düzenleyip yayılmasını beklemek.**
  İkincil düğümler, ana düğüm yapılandırmasının alt akışındadır. Düzenlemelerin üzerine
  bir sonraki senkronizasyonda yazılır.

## Ayrıca bakınız {#see-also}

- [Mimari](./architecture.md#cluster-subsystem) — kümenin yerleştiği yer
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Servisler referansı](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — küme yapılandırma alanları
