---
sidebar_position: 9
id: "tr/omnitron/cluster"
slug: "/tr/docs/omnitron/cluster"
title: "Küme + Filo"
description: "Çok düğümlü Omnitron — lider seçimi, durum çoğaltması, filo operasyonları."
locale: "tr"
canonicalId: "omnitron/cluster"
canonicalSha256: "c206b30444f4423f"
---

# Küme + filo {#cluster-fleet}

Omnitron'u birden fazla düğümde çalıştırdığınızda bunları iki alt sistem
koordine eder: **küme** (lider seçimi, kontrol düzlemi
tutarlılığı) ve **filo** (düğüm envanteri, düğümler arası sorgular).

Bu sayfa her ikisini de kapsar. Tek düğümlü operatörler burayı atlayabilir —
`cluster.enabled: true` ayarı yapılmadan veya filo düğümleri kaydedilmeden
bunların hiçbiri çalışmaz.

`apps/omnitron/src/cluster/` ve
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts` dosyalarına göre doğrulanmıştır.

Sahip (owner), koruyucu (guardian), düğüm topolojisi ve Console terminolojisine
görsel bir giriş için [mimari kılavuzu](./architecture.md) ile başlayın.

## İki rol, iki katman {#two-roles-two-layers}

| Katman | Kavram | Servis kimliği |
| ----- | ------- | ---------- |
| Küme | Küçük bir daemon grubu arasında lider / takipçi | `OmnitronCluster` |
| Filo | Düğüm envanteri, düğümler arası filo operasyonları | `OmnitronFleet`, `OmnitronNodes` |
| Durum senkronizasyonu | Daemon'dan daemon'a toplu çoğaltma | `OmnitronSync` |

`role: master` rolündeki bir daemon kontrol düzlemidir. `role: slave`
rolündeki bir daemon otonom olarak çalışır ve `OmnitronSync` üzerinden
master'a geri senkronize olur. İsteğe bağlı küme koordinasyonu, mevcut veritabanı kira sahibini
`OmnitronCluster` üzerinden gözlemler; uygulama sahipliğini otomatik olarak devretmez.

## Hangisini ne zaman kullanmalı {#when-to-use-what}

| Kurulum | Kullanım |
| ----- | --- |
| Tek makine, yüksek erişilebilirlik (HA) gerekmiyor | İkisi de değil — varsayılan `role: master`, küme yok |
| Birden fazla makine, lider kavramı yok (her daemon bağımsız) | Filo — düğümleri kaydedin, üzerlerinde çapraz sorgu yapın |
| Paylaşılan bir yetki gözlemi gerektiren birden fazla denetleyici | İsteğe bağlı PostgreSQL kira koordinasyonu; harici etkiler yine de alıcı çitlemesi (recipient fencing) gerektirir |
| Merkezi bir master'a senkronize olan otonom uç düğümlere sahip çoklu bölge | Filo + master-slave rol deseni (küme gerekmez) |

## PostgreSQL yetkili koordinasyon {#postgresql-authoritative-coordination}

`LeaderElection` artık isteğe bağlı
`@omnitron-dev/titan-database/coordination` sağlayıcısını kullanır. `titan_database_leases`
içindeki bir satır; denetleyici kimliğini, her süreç yaşam döngüsü için yeni bir enkarnasyonu (incarnation),
kalıcı bir ondalık dönemi (epoch) ve PostgreSQL tarafından ölçülen sona erme zamanını kaydeder.
`016_cluster_lease` migrasyonu bu tabloyu Omnitron'un migrasyon cephesi aracılığıyla oluşturur.
Sağlayıcı başlangıç sırasında tablo oluşturmaz.

Bu yapı önceki eşler arası seçim uygulamasının yerini alır. `requestVote` ve
`leaderHeartbeat` artık RPC metodu değildir. Uzaktaki bir çağırıcı kendisini
lider olarak ilan edemez, bir dönemi (term) değiştiremez veya seçimleri bastıramaz. Kalan tüm küme RPC metotları
kimliği doğrulanmış yetki gerektirir.

Kira edinme ve yenileme işlemleri eşzamanlı olarak commit edilir. Adaylar aynı
veritabanı satırı üzerinden sıraya dizilir; bir kirayı serbest bırakmak epoch değerini silmek yerine korur.
Yeni bir sahip daha yüksek bir epoch alır. Süresi dolmuş bir yetki (grant) yenilenemez ve eski bir
sahip kendisinden sonra gelenin kirasını serbest bırakamaz. Ondalık dizeler (decimal strings),
JavaScript'in güvenli tam sayı aralığının üzerindeki epoch değerlerini korur.

PostgreSQL; [çakışma duyarlı ekleme](https://www.postgresql.org/docs/current/sql-insert.html),
[satır kilitleme](https://www.postgresql.org/docs/current/explicit-locking.html) ve
[veritabanı saati](https://www.postgresql.org/docs/current/functions-datetime.html) özelliklerini sağlar.
Tüm adaylar aynı yazılabilir veritabanını kullanmalıdır. Veritabanının kurtarma/devretme politikası
commit edilmiş epoch değerlerini korumalıdır. Bu, bağımsız bir Raft quorum'u veya
çoğaltılmış bir Omnitron komut günlüğü değil, veritabanı destekli bir koordinasyondur.

### Yetki ve etki çitlemesi (effect fencing) {#authority-and-effect-fencing}

Bir çalışan (worker) düğüm, yönetilen bir yığın durdurma işlemini ancak denetleyicinin Ed25519
imzasını doğruladıktan ve yazılabilir PostgreSQL birincil sunucusu üzerindeki güncel kirayı okuduktan sonra kabul eder.
İmzalı plan; kayıtlı küme ve düğümü, kaynak projeyi ve yığını, sahip
revizyonunu, uygulama nesillerini, değişmez konteyner kimliklerini ve son kullanma süresini bağlar. Çalışan,
kabul edilen en yüksek epoch değerini kalıcı durumunda saklar. Uygulama kapatma,
altyapı emekliye ayırma ve konteyner kaldırma adımları arasında yetkiyi yeniden kontrol eder.
Kaybedilen bir kira kısmi bir durdurma bırakabilir. Devam etmeden önce düğüm bazındaki sonucu inceleyin ve
mevcut liderden yeni bir plan alın. Devirden önce kabul edilmiş işler
tamamlanabilir. Ulaşılamayan bir düğüm doğrulanmamış olarak kalır.

Aynı PostgreSQL işlemi (transaction) içindeki etkiler için `PostgresLeaseStore.withLease` kullanın.
Alıcı protokolü `stack.stop` ve `stack.resume-installed` işlemlerini destekler.
Kurtarma işlemi; son düğüm durdurmasını, uygulama nesillerini, korunan sürümü, başlatma
yapılandırmasını ve yerleşimi yeni bir imzalı operasyona bağlar. Her düğüm, sahibini (owner)
açmadan önce ve her başlatmayı göndermeden önce canlı kirayı kontrol eder. Halihazırda
kabul edilmiş bir başlatma, liderlik devri sırasında tamamlanabilir. Sonraki başlatmalar güncel
yetki gerektirir. Bir kurtarma planının beş dakikalık bir kabul penceresi vardır. Yeni dağıtımlar ve altyapı sağlama (provisioning) işlemleri ayrı alıcı
bağdaştırıcıları gerektirir. Bkz. [Kurulu uygulamaları sürdürme](./projects.md#resume-installed-applications). Durum bilgili devretme (stateful failover) ayrıca
veri servisi tarafından uygulanan bir çit (fence) gerektirir. Bkz. [teslimat kapıları](./release-readiness.md).

Denetleyici, yerel güncelliği veritabanı isteğinden **önceki** andan itibaren sınırlar; bunun için
monotonik zamanı ve ana bilgisayar askıya alma durumları için bir duvar saati (wall-clock) süre sonu korumasını kullanır (ve bir kirayı uzatmadan önce
`NodeLease.authorizeRenewal` kontrolünü yapar). Gecikmiş bir yanıt
yeni ve tam bir yaşam süresi başlatamaz. Veritabanı arızası, kaybedilen yenileme veya süresi dolmuş
onay, denetleyiciyi takipçi konumuna düşürür. Bekleyen istekler, kapatma veya operatör tarafından istenen bir
görevden çekilme (step-down) sonrasında onu yeniden canlandıramaz.

### Denetleyici veya çalışan kaydetme {#enroll-a-controller-or-worker}

Paylaşılan yetki veritabanına `016_cluster_lease` Omnitron migrasyonunu uygulayın.
Daemon servis ortamını `OMNITRON_CLUSTER_DATABASE_URL` ile yapılandırın.
Denetleyicilere `titan_database_leases` üzerinde `SELECT`, `INSERT` ve `UPDATE` yetkisi verin.
Çalışanlar yalnızca `SELECT` yetkisine ihtiyaç duyar. Uzak bağlantılar `sslmode=verify-full` gerektirir.
Onaylanmış kira yazmalarını koruyan bir veritabanı devretme politikası kullanın.

Örneğe özel `$OMNITRON_HOME/config.json` dosyasında aşağıdaki alanları ayarlayın.
Katılımcılar arasında aynı küme kimliğini (cluster ID) ve kurulum başına benzersiz, kararlı bir alıcı kimliğini (recipient ID)
kullanın. Her hedefin eşleşen `nodeId` değerini yığın topolojisinde sabitleyin. Bir düğümün
adresi, bir tahsisi kabul eden kimlikten bağımsız olarak değişebilir.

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

İki zamanlama alanı isteğe bağlıdır. Her kira en az üç heartbeat
aralığını kapsamalıdır. Denetleyiciler ayrıca seçim için yerel bir filo kimliğine ihtiyaç duyar. Bir çalışanın
kalıcı kaydı, yeniden başlatmada eksik bir yapılandırmayı veya farklı bir kimliği reddeder.
Sıradan tek denetleyicili filolar varsayılan devre dışı modunu kullanabilir.

## `OmnitronCluster` RPC servisi {#omnitroncluster-rpc-service}

| Metot | Yetki | Etki |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin veya kontrol düzlemi servisi | Koordinasyon, yetki nedeni, epoch, gözlemlenen lider ve kira güncelliği |
| `stepDown()` | administrator | Yerel olarak yetkiyi düşür, bu epoch'u serbest bırak ve yeniden yarışmadan önce bir kira aralığı bekle |
| `isLeader()` | viewer/operator/admin veya kontrol düzlemi servisi | Bu denetleyicinin şu anda onaylanmış güncel bir yetkiye (grant) sahip olup olmadığı |

```bash
omnitron cluster status
omnitron cluster step-down
```

Durum çıktısı `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` alanlarını ve
bu arka uç tarafından desteklenen alıcı operasyonlarını `fencedOperations` içinde içerir.
Otomasyonda `omnitron --json cluster status` komutunu kullanın. `participant` alanı bir
denetleyiciyi, kayıtlı çalışanı ve tek başına çalışan daemon'u ayırt eder. Çalışanlar kayıtlı
kimliklerini bildirir. Tanılama servisi olmayan eski bir eş düğüm, bilinmeyen katılım
ve sıfır olmayan bir CLI çıkış durumu döndürür. Kurtarma ön kontrolü, süreç sahibinin
yeteneklerini ve korunan kanıtları ayrı olarak denetler.
`term` ondalık bir epoch dizesidir veya hiçbir yetki gözlemlenmediğinde `null` değerini alır.
Süresi dolmuş bir gözlemde `leaderId` bulunmaz. Eski `votedFor` alanı kaldırılmıştır.
CLI, Console'un düğüm tanılamasına döndürülen aynı yetki ve nedenleri raporlar.

Bir kira serbest bırakma işlemi onaylanamazsa görevden çekilme (step-down) başarısızlık bildirir; yerel
denetleyici yetkisi düşürülmüş olarak kalır ve veritabanı kirasının süresi normal şekilde dolar. Başka bir
denetleyicinin devraldığını asla iddia etmez. Süreç kapatma işlemi de
yetkiyi serbest bırakmadan önce bekleyen edinme/yenileme sonuçlarını geçersiz kılar.

### Yükseltme sınırı {#upgrade-boundary}

Bir arka ucu değiştirmeden önce eklemeli şema genişletmesini hazırlayın ve doğrulanmış bir geri alma (rollback)
artefaktı saklayın. Mevcut master/slave süreçlerinin küme
koordinasyonunun etkinleştirilmesine ihtiyacı yoktur. Etkinleştirilmiş bir kontrol düzleminde eski eşler arası seçim denetleyicileri ile
kira denetleyicilerini karıştırmayın: yeni koordinasyon modunu kabul etmeden önce tüm
katılımcılarda eski seçimi devre dışı bırakın. Bu değişiklik tek başına
ne çalışan iş yüklerini aktarır ne de durum bilgili bir devretmenin güvenli olduğunu kanıtlar.

## Yapılandırma senkronizasyonu — `ConfigSyncService` {#config-sync--configsyncservice}

Bir denetleyicide küme başlatma başarılı olduğunda daemon bir yapılandırma karması (hash) izleyicisi oluşturur.
İzleyici, karşılaştırma ve senkronizasyon yardımcıları sunar. Ekosistem dosyalarının denetleyiciler arasında
otomatik dağıtımı daemon başlangıcına bağlı değildir. Gözden geçirilmiş bildirimleri
her denetleyicide bağımsız olarak sağlayın.

## `OmnitronFleet` RPC servisi — düğüm envanteri {#omnitronfleet-rpc-service--node-inventory}

Kümelerden ayrıdır. Filo, kayıtlı düğümlerden oluşan herhangi bir kümedir;
lider seçimine ihtiyaç duymazlar.

| Metot | Yetki | Etki |
| ------ | ---- | ------ |
| `listNodes()` | viewer | Kayıtlı tüm filo düğümleri |
| `getNode({nodeId})` | viewer | Kimliğe göre tek bir düğüm |
| `getSummary()` | viewer | Toplu sağlık durumu, sayımlar |
| `registerNode(registration)` | operator | Filoya bir düğüm ekle |
| `removeNode({nodeId})` | operator | Kaldır |
| `setRole({nodeId, role})` | operator | Yükselt / düşür |
| `drainNode({nodeId})` | operator | Uç nokta yerleşim duraklatması koy (`{ success, drainRevision }`); çalışan süreçler ayakta kalır |
| `resumeNode({nodeId, drainRevision})` | operator | Düğüm heartbeat'i güncel (`<= 30s`) ve `drainRevision` eşleşiyorsa yerleşim duraklatmasını kaldır |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | Çevrimdışı bir düğümdeki yerleşim duraklatmasını kaldır ve onu çevrimdışı olarak işaretle |

### `FleetNode` {#fleetnode}

```typescript
interface FleetNode {
  id:             string;
  hostname:       string;
  address:        string;
  port:           number;
  role:           'leader' | 'follower' | 'candidate' | 'database' | 'cache' | 'gateway' | 'worker';
  status:         'online' | 'offline' | 'draining' | 'joining';
  lastHeartbeat:  string | null;
  heartbeatFresh: boolean;
  drainRevision:  string | null;
  metadata:       Record<string, unknown> | null;
  apps?:          string[];
  createdAt:      string;
}
```

`FleetSummary` ayrıca çevrimiçi/çevrimdışı sayımların yanında `drainingNodes` değerini de raporlar. Boşaltma (draining), tam olarak o uç noktaya (`host` büyük/küçük harf duyarsız + `port`) bir kabul duraklatması koyar; böylece yeni yerleşimler burayı atlarken çalışan iş yükleri açıkça taşınana veya durdurulana kadar çevrimiçi kalır.

### Filo canlılığı {#fleet-liveness}

Master zamanlayıcı, kendi kayıtlı satırını yapılandırılmış sağlık kontrolü aralığında günceller. Uzak sağlık ve bağlantı bilgileri, kayıtlı düğümlere yapılan kontrollerden ve kimliği doğrulanmış ağ (mesh) gözlemlerinden gelir. Bir çağırıcı, kimliğini sağlayarak rastgele bir düğümün canlılığını güncelleyemez.

Filonun çevrimdışı algılama eşiği
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs` tarafından belirlenir
(varsayılan `90_000 ms`).

## `OmnitronNodes` — genişletilmiş düğüm yönetimi {#omnitronnodes--extended-node-management}

Filo servisi canlı kayıt defterini tutar; `OmnitronNodes` ise
**kayıtlı envanteri** (bildirilen düğümler, SSH kimlik bilgileri,
sağlık geçmişi) tutar. Kesişimleri vardır ancak farklı amaçlara hizmet ederler.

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

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` geçmiş sağlık verilerini
zaman dilimlerine (bucket) ayrılmış şekilde döndürür. Web uygulaması bunu
yeşil/sarı/kırmızı erişilebilirlik çubukları için kullanır.

| Parametre | Varsayılan (RPC metodu) |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (dilim başına 5 dk) |

Her dilim, ping / omnitron çalışma süresini `0.0–1.0` arasında bir yüzde olarak
raporlar. (Daemon'un sağlık izleme çalışanı daha uzun bir
saklama penceresi tutar — `retentionDays: 90`, `uptimeIntervalMs:
86_400_000` — ancak bunlar bu metodun varsayılan pencerelemesini değil,
kontrol depolamasını yönetir.)

## Durum eşitleme — `OmnitronSync` servisi {#state-sync--omnitronsync-service}

Master-slave çoğaltma mekanizması. Slave düğümler metrikleri, günlükleri, izleri (traces) ve uyarı olaylarını yerel olarak toplar. Master düğüm, kimliği doğrulanmış Netron bağlantısı üzerinden her 15 saniyede bir toplu işleri çeker, bunları işleyerek içeri alır ve ardından kabul edilen, yinelenen veya açıkça reddedilen kimlikleri onaylar. Başarısız olan girdiler beklemede kalır.

| Yöntem | Etki |
| ------ | ------ |
| `drainBuffer({limit?})` | Slave tarafı: periyodik eşitlemeyi beklemeden bekleyen verileri çeker |
| `ackDrained({ids, receipt?})` | Kimlikleri atomik olarak serbest bırakır ve işlenmiş (committed), reddedilmiş (discarded) veya doğrulanmamış (unverified) sonuçlarını kaydeder |
| `getSyncStatus()` | Ölçülen kuyruk bayt/yaş değerleri, kalıcı alındı geçmişi, kesintisiz ilerleme ve kaydedilen kayıplar |

Saklanan geçmiş için [denetleyici uzlaştırması](#reconcile-historical-metric-receipts) aracılığıyla `readUnverifiedMetrics` ve `acknowledgeReconciliation` yöntemlerini kullanın.
Yalnızca makinelere özel `issueAlertDrill` ve `inspectAlertDrill` yöntemleri, [uyarı teslim tatbikatının](./observability.md#alert-drill) işçi (worker) tarafını sağlar.

### Bağlantı kimlik bilgileri {#connection-credentials}

Kayıtlı düğümler için denetleyici her zaman daemon'a bir Xec SSH tüneli açar ve bearer token'ını yalnızca sayısal loopback dinleyicisine sunar. Tek başına erişilebilir bir genel TCP bağlantı noktası yalnızca bir canlılık yoklamasına (liveness probe) izin verir. Yerleşik mesh çeviricisi (dialer), her düğüm için beş dakikalık bir `service_role` kimlik bilgisi üretir. Eşzamanlı çağrıları ve kalp atışı (heartbeat) okumalarını birleştirerek, süresi dolmadan 30 saniye önce bu kimlik bilgisini aynı Netron eşinde (peer) yeniler. SSH tüneli ve çalışmakta olan işlemler yerinde kalır. Düğüm, her çağrıda imzalı kimliği ve geçerlilik süresini bağımsız olarak denetler.

Kimlik bilgisi yenileme işleminin on saniyelik bir zaman sınırı vardır. Başarısızlık, bekleyen işlemin gönderilmesini engeller ve yeni bir kimlik bilgisiyle yeniden bağlanır; uygulama mutasyonunu yeniden oynatmaz. Reddedilen bir imza önbelleğe alınmış düğüm imzalama gizli anahtarını temizlerken, aktarım zaman aşımı gizli anahtarın yanlış olduğunu iddia etmez. Mesh durumu, kimlik bilgisi materyalini içermeden `credentialExpiresAt`, `credentialRefreshedAt` ve `lastCredentialError` alanlarını dışa aktarır. CLI ve Console, süresi dolmuş bir kimlik ile sağlıklı ve kimliği doğrulanmış bir bağlantıyı birbirinden ayırt eder.

Çağrı başına belirteç (token) süre sonu özelliğini devreye alırken düğümlerden önce master'ı güncelleyin: eski master düğümler, kabul edilmiş bir eşin kimliğini yenileyemez. Özel bir çevirici `refreshCredential` ve `expiresAt` sağlayabilir; yenilenemeyen kimlik bilgileri süre dolduktan sonra yeni bir bağlantı gerektirir. Kimliği doğrulanmamış düz bir bağlantı canlılığı yoklayabilir ancak çoğaltma yapamaz.

Mesh kimlik doğrulaması, uzak daemon'ın sonlu bir geçerlilik süresine sahip bir `service_role` sorumlusunu (principal) onaylamasını gerektirir. Bir ping erişilebilirliği kanıtlar. Kabul için bir sürüm numarası okuma, bir giden kutusunu (outbox) yoklama ve komut gönderme işlemlerinin tümü kimliği doğrulanmış bir eş gerektirir. Aynı daemon adresini işaret eden birden fazla kayıtlı düğüm kimliği, kayıt belirsizliği giderilene kadar o adresi kontrol için kullanılamaz durumda bırakır.

Stack dağıtımları, mesh ile aynı kayıtlı daemon ana bilgisayarını, bağlantı noktasını ve isteğe bağlı düğüm kimliğini kullanır. Bir kayıt defteri (registry) veya güven deposu (trust-store) hatası, SSH gönderiminden önce dağıtımı durdurur.

SSH önyüklemesi (bootstrap) için, gözlemlenen ana bilgisayar parmak izini onaylamadan önce bağımsız olarak güvenilen bir kopyayla karşılaştırın. Otomasyon, tam ana bilgisayar, SSH bağlantı noktası ve kullanıcı için kayıtlı sabitlemeyi (pin) kullanır. Bir sabitleme olmadığında Xec, denetleyici hesabının `known_hosts` dosyasında eşleşen mevcut bir girdi gerektirir. Yeni bir makine, kimlik bilgilerini alabilmeden önce açık bir güven kararı gerektirir. [Bir ana bilgisayar anahtarını inceleyin ve onaylayın.](./terminal.md#verify-the-host-before-connecting)

### Eşitleme yapılandırması — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

**Nihai tutarlı (eventually consistent)** çoğaltma için tasarlanmıştır:
- Slave düğümler etkinleştirilmiş veri kategorilerini `synchronous=FULL` ayarlı yerel SQLite WAL içinde arabelleğe alır. Yapılandırılan bayt bütçesi teslim edilmemiş en eski girdileri bellekten çıkarabilir (evict); bu kayıplar kaydedilir.
- Kimliği doğrulanmış yeniden bağlantı sonrasında master çekme işlemi devam eder; başarısız girdiler arabellekte kalır.
- Bağlantı yeniden denemesi üstel geri çekilme (exponential backoff) kullanır; uygulama süreçleri bağımsız olarak çalışmaya devam eder.
- İdempotent (tekrarlanabilir) toplu işler — yeniden denenmesi güvenlidir.
- Çakışma çözümleme: yapılandırma için master zaman damgası kazanır; slave verileri yalnızca eklemelidir (append-only).

### Eşitleme akışı {#sync-flow}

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

Master çevrimdışıysa, slave uygulamaları bağımsız olarak çalışmaya devam eder. Çoğaltma, yapılandırılan arabellek bütçesine kadar veriyi saklar. Master geri döndüğünde, bekleyen veriler sonraki taramalarda boşaltılır; durum ayrıca olası kayıpların kanıtını da korur.

### Bağlantı, birikmiş kuyruk ve teslimatı ayrı okuma {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` ve Console düğüm ayrıntıları, tarayıcı güvenli `@omnitron-dev/omnitron/sync-reading` giriş noktası üzerinden aynı yorumlamayı kullanır:

```typescript
import {
  PULL_OVERDUE_MS,
  syncFinding,
  inSync,
  syncSeverity,
  syncWords,
  syncProgressWords,
  historyWords,
  meshReading,
} from '@omnitron-dev/omnitron/sync-reading';
import type { IMeshNodeStatus } from '@omnitron-dev/omnitron/dto/services';

export function summarizeNodeSync(mesh: IMeshNodeStatus) {
  const reading = meshReading(mesh);
  const finding = mesh.syncStatus ? syncFinding(mesh.syncStatus) : null;
  return {
    overdueMs: PULL_OVERDUE_MS, // 60_000 ms (four missed default 15s sweeps)
    connection: reading.connection,
    replication: reading.replication,
    healthy: finding ? inSync(finding) : false,
    severity: finding ? syncSeverity(finding) : 'warning',
    summary: finding ? syncWords(finding) : reading.replication,
    frontier: finding?.evidence ? syncProgressWords(finding.evidence) : null,
    history: finding?.history?.map(historyWords) ?? [],
  };
}
```

Bağlı bir RPC kanalı çoğaltmayı değil, yalnızca erişilebilirliği kanıtlar. Master'ın ilerleme bildirebilmesi için güncel bir durum gerekir. Boş bir kuyruk boşaltılmış (drained) durumdadır; genç bir kuyrukla birlikte yakın tarihli bir onay yetiştiğini (keeping up) gösterir. Eski bekleyen veriler arayı kapattığını (catching up), yakın tarihli bir onayı olmayan kuyruk ise geride kaldığını (behind) gösterir. Süreler kaynak düğümde ölçülür; böylece ana bilgisayar saat sapması yapay bir gecikme oluşturmaz.

Yeni düğümler tam UTF-8 yük (payload) baytlarını bildirir. `bufferSize` bekleyen yükleri kapsar; `retainedBufferSize` ayrıca saklama süresini bekleyen serbest bırakılmış girdileri de içerir. Bunların hiçbiri SQLite'ın, dizinlerinin veya WAL'ın dosya sistemi boyutu değildir. İşlemsel tetikleyiciler (triggers) ve dizinli aramalarla sürdürülen bir tekil (singleton) kayıt, her yoklamada tüm kuyruğu taramadan durum bilgisini sağlar. Eski şemalar ölçümlü bir geri dönüş (fallback) kullanır.

İsteğe bağlı `evidence` nesnesi daemon değişiminden ve normal saklama (retention) süreçlerinden etkilenmeden kalır:

| Alan | Anlamı |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | Kaydedilen geçmişin kapsamı; daha önceki veriler için bir garanti çıkarılmaz |
| `producedThrough` | Bu arabellekte üretilen en yüksek yerel sıra numarası |
| `releasedThrough` | Artık beklemede olmayan kesintisiz sıra numarası; reddetmeleri veya çıkarmaları (eviction) içerebilir |
| `committedThrough` | `firstTrackedId` değerinden itibaren kesintisiz kalıcı yük alındıları; bekleyen, doğrulanmamış veya kayıp bir girdide durur |
| `committedRows` | İlk veritabanı işlemesiyle veya sonraki yüke bağlı uzlaştırmayla onaylanan girdiler |
| `discardedRows` | Ret kaydedildikten sonra serbest bırakılan, kalıcı olarak reddedilmiş girdiler |
| `unverifiedRows` | Kalıcı yük kanıtı olmadan serbest bırakılan girdiler |
| `evictedRows` | Yerel arabellek sınırları nedeniyle kaldırılan teslim edilmemiş girdiler |
| `lastCommittedAt`, `lastLossAt` | Onaylanmış işlemeler ve bilinen kayıplar için kalıcı zaman damgaları |
| `reconciliation` | Sonraki `verifiedRows`, `restoredRows`, `lastReconciledAt` ve kanıt kapsamı (`master` veya `source`) |

Sıfır `unverifiedRows` sayısı, `firstTrackedId` değerinden itibaren bu kaydedilen dönemi (epoch) kapsar.
Daha eski arabelleğe alınmış satırlar `syncOutcome = NULL` değerine sahip olabilir çünkü alıcıları alındı muhasebesinden önceki sürüme aittir. Bu eksiklik ne kalıcılığı ne de kaybı kanıtlar; bu satırlar bu uzlaştırma sınırının dışındadır ve sessizce onaylanmazlar.

Bu sıra alanları metin (string) türündedir ve tam sayı hassasiyetini korur. İlk izlenen girdiden önceki sınır, henüz kesintisiz bir alındının kanıtlanmadığı anlamına gelir. Sayaçlar belirtilen izleme dönemine (epoch) uygulanır. Kuyruk boşaldığında bile kayıplar görünür kalır; bir yeniden başlatma veya saklama geçişi bunları silmemelidir.

Master, her alındının sonucunu verisiyle aynı işlem (transaction) içinde kalıcı hale getirir.
Kaybolan bir yanıt ve yinelenen bir toplu iş bu sonucu korur: önceki bir ret asla işlenmiş bir yinelenen kayda dönüşmez. Bir reddi kaydetme başarısız olursa kaynak o girdiyi beklemede tutar. `015_persistent_metrics` geçişinden (migration) başlayarak metrikler aynı işlem içinde Titan'ın PostgreSQL bağdaştırıcısı üzerinden yazılır. Bu nedenle başarılı alındılar hem yükün hem de kayıt defteri (ledger) girdisinin işlendiğini kanıtlar. Orijinal ölçüm zaman damgası ve kimliği doğrulanmış kaynak düğüm korunur.

Güncellenmiş slave daemon'larında, Titan'ın SQLite bağdaştırıcısı grafik geçmişini ve çoğaltma giden kutusunu (outbox) tek bir işlemde yazar. Başarısız bir giden kutusu yazımı her ikisini de geri alır; aynı örnek (sample) kimlikleriyle yapılan yeniden denemeler yinelenen kayıtları kuyruğa eklemez. Bu, gecikmeli örnekleri atlayabilen yoklama filigranının (polling watermark) yerini alır. Grafik saklama işlemi teslim edilmemiş giden kutusu girdilerini asla kaldırmaz.

Geçmiş `unverifiedRows` değerleri bir yükseltme ile otomatik olarak yükseltilmez. Daha eski bir bellek içi hedef, orijinal örneklerini kalıcı hale getirmeden değerleri almış olabilir. Eski düğümler yeni kalıcı alındıları hemen alabilir, ancak atomik yerel giden kutusunu kazanmak için kendi arka uç (backend) güncellemelerine ihtiyaç duyarlar. Arabellek sınırları ve bilinen kayıp sayaçları uygulanmaya devam eder; bkz. [metrik kalıcılığı tanılama](./observability.md#metric-persistence-and-confirmation).

### Geçmiş metrik alındılarının uzlaştırılması {#reconcile-historical-metric-receipts}

Saklanan, serbest bırakılmış metrik girdilerini incelemek için `omnitron --json node reconcile <node>` komutunu kullanın. Tanımlanan geçmişi onarmak amaçlandığında `--restore` ekleyin.
Sayfalar girdi ve bayt sayısıyla sınırlandırılır, kaynak dönemi/sınırı sabitler ve bir anahtar kümesi imleci (keyset cursor) döndürür. Normal toplama ve çoğaltma bağımsız olarak devam eder.

Bir örnek yalnızca metrik adı, uygulama, kaynak düğüm, etiketler, orijinal zaman damgası ve değer eşleştiğinde eşleşir. Yeniden örneklenmiş (resampled) grafikler tam kaynak örnekleri değildir.
Farklı içerikle bir kimliği yeniden kullanmak işlemi başarısız kılar. Eksik geçmiş, normal veri alımıyla aynı kararlı örnek kimliği ve Titan PostgreSQL bağdaştırıcısı kullanılarak geri yüklenir. Eski bir noktanın geri yüklenmesi en son gauge değerini değiştirmez.

Master'ın `sync_reconciliations` günlüğü (journal) yeni bir `present` veya `restored` kanıtı, yük karması (hash), örnek kimliği, kaynak dönemi, orijinal kayıt defteri sonucu, alındı kimliği ve doğrulama zamanını kaydeder. Geri yüklenen örnekler, kanıtlar ve özet sayaçlar birlikte işlenir. Orijinal `sync_ingested` iddiası korunur: bugün yapılan bir onarım, eski alıcının orijinal teslimat sırasında veriyi işlediğini kanıtlamaz.

Kaynak üzerinde kanıt, hala saklanan değişmez yük ve dönemle eşleşmelidir.
Kendi günlüğü, `unverifiedRows` değerinin azaltılması ve `committedRows` değerinin artırılması tek bir SQLite WAL/FULL işleminde gerçekleştirilir. Onay, kaynak anlık görüntüsünü okumadan önce SQLite yazıcısını rezerve eder; böylece eşzamanlı canlı veri alımı, ertelenmiş bir okuma-yazma yükseltmesini geçersiz kılamaz. Orijinal `syncOutcome` ve `syncedAt` değerleri değişmez. Tekrarlanan sayfalar ve kaybolan yanıtlar bir girdiyi iki kez sayamaz veya geri yükleyemez. Başarısızlıktan sonra aynı imleçle yeniden deneyin; kuyruk sıfırlaması veya veritabanı geri yüklemesi gerekmez. Diğer kategoriler, budanmış yükler, reddedilen girdiler, çakışan içerik ve başka bir dönem bu metrik kurtarma yoluyla onaylanamaz.

İsteğe bağlı günlük, Titan/Kysera aracılığıyla genel Omnitron geçiş çalıştırıcısını kullanarak kendi sağlama toplamlı (checksummed) `sync_reconciliation_migrations` geçmişine sahiptir. İki tablo ekler ve çekirdek kayıt defterini (core registry) değiştirmez. Aynı kodla derlenmiş ve gözden geçirilmiş bir işçi (worker), uygulama sahipliğini veya servis birimlerini değiştirmeden, çalışmakta olan daemon'ın yanında daha eski bir düğümü uzlaştırabilir. İşçiyi sabitleyin ve doğrulayın, düğümün mevcut yerel bağımlılıklarını kullanın ve önce veritabanını eski çalışma zamanıyla yeniden açmayı test edin. Normal CLI, RPC kullanır ve hiçbir zaman örtük olarak bir işçi kurmaz.

Geri yükleme `monitoring.metrics.historyMaxAge` ayarına uyar; saklama süresi sonrasında eksik olan halihazırda işlenmiş veriler sessizce diriltilmez. Bir kanıt, süresiz yük saklamayı veya replika/yedek erişilebilirliğini değil, geçmişte yapılmış bir işlemeyi kaydeder. Kanıt günlükleri, tam yükler olmadan, grafik ve kuyruk saklama sürelerinden bağımsız olarak karmaları ve kimlikleri saklar. Çözülmemiş herhangi bir geçmiş boşluğu veya kaydedilmiş bir kayıp kaldığı sürece, kesintisiz sınır (contiguous frontier) ihtiyatlı davranır ve önceki sınırında kalabilir. Yalnızca tüm boşluklar kapatıldığında ve bilinen hiçbir kayıp kalmadığında bu belirsizliğin ötesine ilerler. CLI ve Console, doğrulanmış/geri yüklenmiş sayıları çözülmemiş geçmişten ayırt eder; okunamayan bir kanıt günlüğü açık bir tanılama hatası olarak kalır.

### Teslimat makbuzları öncesi geçmiş {#history-before-delivery-receipts}

`firstTrackedId` öncesindeki verilerin özgün, kalıcı bir teslimat kanıtı yoktur. Sıradan `node reconcile` komutu kasıtlı olarak izlenen sınırın içinde kalır. Ayrı bir saklanan geçmiş denetimi, özgün iddiaları yeniden yazmadan veya o sınırı geriye çekmeden şu anda nelerin mevcut olduğunu tespit edebilir.

Eski geçmişi kurtarırken şu sırayı izleyin:

1. Kuyruk saklama süresi daha fazla kanıtı silmeden önce, kaynak düğümlerdeki tutarlı SQLite anlık görüntülerini koruyun. Eski anlık görüntülerin ve PostgreSQL yedeklerinin envanterini çıkarın; doğrulama veritabanlarını ve sentetik duman testi (smoke-test) kayıtlarını hariç tutun.
2. Çakışan kaynak kimliklerini eksiksiz içeriklerine göre doğrulayın. Yinelenen anlık görüntüleri özgün arabellek sırasına veya günlük UUID'sine göre birleştirin. Kaynak dosya özetlerini (hash), kesin zaman sınırlarını, satır sayılarını ve eksik sıra aralıklarını kaydedin.
3. Sınırlı sayfaları hedefle karşılaştırarak inceleyin. Bir metrik; özgün adı, değeri, zaman damgası ve normalleştirilmiş etiketleriyle eşleşmelidir. Yeniden örneklenmiş (resampled) bir gösterge, özgün bir ölçüm değildir. Eski SQLite günlükleri iletilen mikrosaniye sırası yerine milisaniyeleri saklamıştır: tüm yapılandırılmış alanlar ve eşit kayıtların sayısı dahil olmak üzere saklanan hassasiyet düzeyinde karşılaştırma yapın.
4. Yalnızca eksik ve uygun kayıtları geri yükleyin. `reconcileHistoryPage`, Titan'ın PostgreSQL işlem bağdaştırıcısını kullanır; yükler, sayfa kanıtları ve ilerleme sayaçları kalıcı PostgreSQL ayarlarıyla birlikte işlenir (commit). İncelenen bakım çalışanında (worker) kimliği doğrulanmış aktarım katmanını, yerel çalışma zamanını ve bellek/sayfa bütçelerini açıkça belirtin. Arka plan servisi (daemon) bunları asla örtük olarak kurmaz veya çalıştırmaz.
5. Kurtarma sonrasında salt okunur bir içerik karşılaştırmasını tekrarlayın. Çözümlenmemiş aralıkları veya hassasiyet sınırlamalarını da içeren denetim raporunu ve anlık görüntüleri saklayın.

Ham dosyalar, veritabanı anlık görüntülerinde bulunmayan ek olaylar sağlayabilir. Etkin dosyalar için sabit bir bayt aralığı da dahil olmak üzere, özgün dosyaları kendi sunucularında koruyun. Yalnızca güvenilir bir mutlak zaman damgasına ve belirsizliği olmayan bir olay kimliğine sahip kayıtları içe aktarın. Eklemeden önce hem tam yapılandırılmış içeriği hem de mevcut olayın zamanını ve mesajını kontrol edin: bir üst veri (metadata) uyuşmazlığı, yinelenen bir kayıt ekleme veya eski satırın üzerine yazma izni değil, açık bir çözümlenmemiş durumdur. Tarihsiz satırları ve tamamlanmamış çok satırlı kayıtları arşivde tutun; fiziksel satır sayısı, kaybolan olayların sayısı değildir.

Bir zaman/mesaj çakışması yalnızca ek kimlik kanıtıyla çözülebilir. Örneğin, bitişik iki yaşam döngüsü kaydı aynı milisaniyede farklı `workerId` değerleri içerebilir. Bunları iki ayrı olay olarak ele almadan önce özgün satırları, özet değerlerini ve saklanan tüm alanları karşılaştırın. Tek başına farklı bir üst veri değeri, olayın eksik olup olmadığını veya aynı olayın dönüştürülüp dönüştürülmediğini kanıtlamaz.

İncelenmiş bir kurtarma işlemini `resolvesGap` içeren yeni bir `HistoryManifest` olarak kaydedin: `sourceId`, `gapIndex`, `gapDigest` (`historyGapDigest`'ten alınır), `evidenceDigest` ve özlü bir `explanation`. Referans, aynı düğüm ve kategorideki önceden doğrulanmış bir kaynakla eşleşmeli ve bilinen pozitif boşluk sayısı yeni kaynağın beklenen sayısına eşit olmalıdır. Özgün bildirim (manifest) ve sayfa kanıtları değişmeden kalır. Bilinmeyen sayılar, değişmiş parmak izleri, çakışan kurtarmalar ve süresi dolmuş kayıtlar bir boşluğu kapatamaz. Ayrı kurtarma kanıtını yalnızca beklenen her satırı ve doğru özet zincirini içeren son işlem ortaya koyar. Bunlar, keyfi çözüm bayrakları kabul eden yeni bir RPC değil, incelenmiş bakım işlemleridir.

`sync_history_sources` değişmez bildirimleri ve ilerleme durumunu; `sync_history_pages` ise sıralı sayfa özetlerini ve işleme sonuçlarını saklar. Sağlama toplamlı ayrı geçiş (migration) geçmişleri Omnitron/Titan/Kysera çalıştırıcısını kullanır. Sayfalar, son özeti (digest) ve toplam satır sayısı kaynak bildirimle eşleşmesi gereken bir özet zinciri oluşturur. Kaybolan bir yanıt aynı sayfayı yeniden oynatabilir; değişmiş veri, kopmuş bir zincir veya çakışan bir kimlik işlemi başarısız kılar. Kısmi bir içe aktarma açıkça kısmi olarak kalır. Normal veri alımı, canlı göstergeler, kaynak sayaçları ve uygulama sahipliği bundan etkilenmez.

Kapsamı `omnitron node check <node>` komutuyla inceleyin veya Console düğüm tanılamalarında **Makbuzlar öncesi geçmiş · kapsam ve boşluklar** bölümünü genişletin. Her ikisi de aynı `history` DTO'sunu okur: kaynak zaman sınırları, kontrol edilen/beklenen satırlar, mevcut/geri yüklenen sayılar, doğrulama zamanı, saklanan zaman damgası hassasiyeti ve açık boşluklar. Kurtarılan bir boşluk; açıklamasını, doğrulama zamanını ve ayrı kaynak kimliğini `resolved` altında gösterir; çözümlenmemiş boşluklar görünür kalmaya devam eder. Doğrulanmış bir kaynak aralığı daha önceki geçmişi onaylamaz. Bilinmeyen sayıdaki eksik satır bilinmeyen olarak kalır; boş bir kuyruk bunu sıfıra dönüştüremez.

Onarım sırasında yapılandırılmış saklama (retention) politikasına uyun. Metrik kurtarma, geçmiş ufkunun (history horizon) ötesindeki noktaları reddeder. Seçilen günlük ufkunun dışındaki eksik günlükler `expiredRows` olarak sayılır ve korunan kaynak arşivlerinde kalır; sırf yeniden budanmak üzere tekrar eklenmezler. İşleme kanıtları, her yükün kalıcı olarak saklanmasını değil, belirli bir zamandaki denetimi tanımlar. Veritabanı yedekleri, canlı tabloda ikinci bir kopya oluşturmadan mevcut günlük UUID'lerini ve tam içeriklerini bağımsız olarak kanıtlayabilir.

### Tekrarlanabilir yerel düğüm paketleri {#reproducible-native-node-bundles}

Yerel arka plan servisi (daemon) güncellemelerini çalışan sürümün yanında hazırlayın. `package-lock.json` içeren bir paket `npm ci --omit=dev` ile kurulur; yükleyici, aday dizini yayımlamadan önce bu kilit dosyasındaki herhangi bir değişikliği reddeder. Kilit dosyası içermeyen eski paketler kurulum yollarını korur, ancak geçişli (transitive) bağımlılık sürümleri dondurulmaz. Tekrarlanabilir bir filo dağıtımı hazırlarken bir kilit dosyası ekleyin ve doğrulayın.

Kurulum ve etkinleştirme ayrı süreçlerdir. Kurulum; arşiv özetini (hash) doğrular, yeni bir kardeş dizine kurar, CLI'ını çalıştırır ve ortaya çıkan bağımlılık ağacını kaydeder. Bu sürümün yeniden kullanılması, kurulum makbuzunun tamamını doğrular. Çalışan bir sürümü yerinde onarmaz. Yerel (native) bağımlılıklar hedefin işletim sistemine, mimarisine ve Node çalışma zamanına göre derlenmeli ve test edilmelidir; dondurulmuş bir macOS çalışma zamanı, bir Linux paketi değildir.

Hâlâ uygulama süreçlerinin sahibi olan bir arka plan servisi, tam bir düğüm güncellemesi için kontrollü bir yeniden başlatma gerektirir. Önce çalışan ve durdurulmuş uygulama envanterini, proje açılış (boot) politikasını, geçerli çerçeve (framework) sürümünü, servis birimini, özel durumu ve çoğaltma (replication) kuyruğunu eksiksiz şekilde yakalayın. Her uygulama, bağımlılıklarının bağımsız olup olmadığını bildirmeli veya geri alınabilir bir çerçeve bağlama sözleşmesi sağlamalıdır. Bakımdan önce yalıtılmış kopyalar üzerinde hem aday bağlamayı hem de önceki bağlamanın geri yüklenmesini doğrulayın. Geri alma (rollback) sırasında uygulama sürümlerini, kimlik bilgilerini ve verileri koruyun; yedeklemeden sonra toplanan girdilerin üzerine asla eski bir çoğaltma veritabanını geri yüklemeyin.

Etkinleştirmeden önce Omnitron, adayın yalıtılmış okuyucusu, hizmet veren Node çalıştırılabilir dosyası, ön yükleme argümanları, çalışma dizini ve özel ortamı ile daha önce çevrimiçi olan uygulamaların diskteki önyükleme (bootstrap) bildirimlerini okur. Başarısız bir okuma, herhangi bir süreç durdurulmadan veya bağımlılık yeniden bağlanmadan önce geçişi reddeder; CLI ve Console aynı yükseltme hatasını alır. Ortam düğüm üzerinde kalır ve envanter ya da kurtarma makbuzlarına yazılmaz. Aynı önyükleme yolları bir kez kontrol edilir, çevrimdışı uygulamalar içe aktarılmaz ve klasik uygulamalar kendi bağlama ve sağlık sözleşmeleri kapsamında kalır. Okuma işleminin toplam iki dakikalık bir zaman aşımı süresi vardır. Bu işlem yükleyiciyi mevcut uygulama bağlamalarına karşı doğrular; aday bağlamaların yalıtılmış kopyalar üzerinde test edilmesinin yerini tutmaz.

Bir bildirim okuması her çalışan (worker) modülünü içe aktarmaz. Yalıtılmış veya sabitlenmiş (pinned) bir uygulama çalışma zamanını değiştirmeden önce, paket özetleri ve yerel eklentilerin yanı sıra tam fiziksel npm bağımlılık grafiğini de doğrulayın. `process`, `buffer` veya `events` olarak bildirilen bir bağımlılık, Node'un aynı ada sahip yerleşik bir modülü olsa bile bir npm paketidir; yerleşik modülü bunun yerine koyan bir bildirim, özet kontrolünden geçebilir ancak `process/` gibi bir içe aktarmada başarısız olur. Her kaydın doğrulayıcısını ve bağımlılık anlık görüntüsünü yapıtlarıyla (artifacts) birlikte saklayın ve uygulamaları durdurmadan önce eksik anlık görüntüleri reddedin.

Her seferinde bir düğümü güncelleyin. Bir sonraki düğüme geçmeden önce, daha önce çalışan her uygulamanın sağlığını, RPC kimlik doğrulamasını ve çoğaltma ilerlemesini doğrulayın. Yalnızca çalışan bir arka plan servisi bu kontrolü karşılamaz. [Arka uç devir iş akışı](./backend-handoff.md) yalnızca ayrı olarak hazırlanmış bir yerleşik sahip (resident-owner) geçişinden sonra kullanılabilir hale gelir; normal bir paket yükseltmesi süreç sahipliğini veya sistem hesabını sessizce değiştirmez.

### Kademeli yükseltmeler ve veritabanı değiştirme {#rolling-upgrades-and-database-replacement}

Ana düğümü (master) ve düğümleri bağımsız olarak yükseltin. Yeni ana düğümler `committedIds` ve `discardedIds` içeren sürümlendirilmiş bir makbuz ekler; eski düğümler bu ek alanı yok sayar. Yeni düğümler eski onayları kabul etmeye devam eder ve bunları doğrulanmamış olarak kaydeder. Yalnızca özel bir alıcıya gönderim (push) yapan bir çalışanın, denetleyicisi yükseltilmeden önce kimliği doğrulanmış çekmeyi (pull) desteklemesi gerekir. Dağıtımı ilerletmeden önce güncel bir ağ (mesh) durumu ve yeni bir makbuz olup olmadığını kontrol edin.

SQLite geçişi sırasında mevcut bekleyen kimlikler değişmeden kalır. Yeni eklenen girdiler, ağ üzerinde kalıcı, rastgele bir arabellek dönemi (epoch) ve sıra numarası kullanır. Bu nedenle yeni bir yerel veritabanı, ana düğüm defterindeki (ledger) önceki veritabanının kimlikleriyle çakışamaz. Başka bir dönemden gelen makbuzlar reddedilir. Bir veritabanı anlık görüntüsünü geri yüklemek, yeni bir veritabanı oluşturmakla eşdeğer değildir: tüm durumunu bir arada geri yükleyin ve yeniden oynatmayı (replay) ana düğümle koordine edin. Tabloları el ile kopyalamayın veya sıra numaralarını sıfırlamayın.

SQLite kanıtları, Titan ve Kysera tarafından desteklenen genel Omnitron geçiş (migration) çalıştırıcısını kullanır. Şema değişiklikleri ve geçiş geçmişi birlikte işlenir. Geçiş eklemeli yapıdadır ve yıkıcı bir otomatik geri alma içermez. Eski ana düğümler yeni düğüm yığınlarını onaylayabilir, ancak makbuzları doğrulanmamış kalır. Bir düğüm dönem nitelikli (epoch-qualified) kimlikler üretmeye başladıktan sonra ikili dosyasını eski sürüme düşürmek açık bir uyumluluk planı gerektirir: eski bir üretici sayısal kimliklere geri döner ve bekleyen bir girdiyi farklı bir defter anahtarı altında yeniden gönderebilir. Arka uç uyumluluk kontrolleri hem ana düğüm hem de yerel düğüm geçiş kayıt defterlerini kapsar. `014_replication_receipts` ana düğüm geçişi, önceki atmalar güvenilir biçimde çıkarılamadığı için geçmiş sonuçları doğrulanmamış olarak işaretler. Tekilleştirme (deduplication) defterinin bir saklama penceresi vardır; sınırsız bir tam olarak bir kez (exactly-once) arşivi değildir.

## Linux sistem güncellemesi teslim etme {#linux-system-delivery}

Kayıtlı bir Linux sunucusu, mevcut servisleri çalışmaya devam ederken
onaylanmış bir operatör ve bir sunucu planı alabilir. Teslimat ve
etkinleştirmeyi ayrı onaylar olarak ele alın. Bir yönetici hesabı kullanın
ve her sunucu için özgün gelen kutusu kimliklerini, manifest özetlerini ve
incelemeleri saklayın.

| Aşama | Komut | Saklanacak kanıt |
| --- | --- | --- |
| Sunucuyu tanımlayın | `omnitron fleet rollout delivery-recipient <node>` | Sabitlenmiş yönetimsel kayıt. Bu komut, düğümle iletişim kurmadan denetleyici kaydını okur. |
| Alıcı arşivini kabul edin | `omnitron fleet rollout import-receiver-catalog <directory>` | Özgün arşivin yerel katalog incelemesi ve bağımsız doğrulama kanıtı. |
| Alıcıyı bağlayın | `omnitron fleet rollout import-receiver <binding>` | Seçilen alıcı için yerel gelen kutusu kimliği ve manifest. |
| Alıcıyı kurun | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` bir özet (digest) döndürür. `install` ve `inspect` bu özeti ve özgün manifesti gerektirir. Kurulum, çalışma zamanı seçimini değiştirmez. |
| Bir operatör veya plan içe aktarın | `omnitron fleet rollout delivery-import <binding>` | Her teslimat için ayrı bir yerel gelen kutusu ve manifest. |
| Girdileri teslim edin | `omnitron fleet rollout delivery <operation> <inboxId>` | `review` adımından dönen alıcı özetini saklayın. Bunu `operator` veya `plan` için ve sonraki `inbox-status` veya `inspect` işlemleri için kullanın. |
| Geçişi inceleyin | `omnitron fleet rollout system-transition prepare <inboxId>` | **plan** gelen kutusunu, manifestini, alıcı incelemesini ve yerel seçim revizyonunu kullanın. Onaylamadan önce döndürülen yığınları, uygulama ve konteyner sayılarını kontrol edin. |
| Doğrudan geçişi gözlemleyin | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` | Saklanan çalışma zamanı önizlemelerini inceleyin, SSH/denetleyici kesintisi sonrasında gözleme devam edin veya iş yüklerini durdurmadan ya da `apply` komutunu yeniden çalıştırmadan, denenmemiş bir şema-5 planında bağımsız olarak tamamlanmış doğrudan kurulumu uzlaştırın (sunucunun kabul edilmiş `runtime update status --journal` alındı özetini kullanan `observe-external --review <sha256>` ile). |
| Linux kullanıcı yöneticisi çifti | `omnitron fleet rollout user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Onaylanmış bir kullanıcı yöneticisi (user-manager) operatör arşivi yerleştirin (`xec host-operator --user-pair`), bir `userDeploymentPolicy` şema-1 planını gözlemleyip teslim edin ve onaylanmış yerleşik user-pair komutunu çalıştırın veya gözlemleyin (`kind: 'user'` ile `xec update deploy <policy>`). |

Bunlar komut adlarıdır. Gerekli girdiler için sabitlenmiş CLI'ın `--help`
çıktısını kullanın. İncelenmiş geçişi yalnızca geçişin `apply` alt komutu
isteyebilir. Hem `apply` hem de `recover`, `--recipient-review` içindeki
alıcı özetine ek olarak `--review` içinde özgün hazırlık özetini gerektirir.

Linux systemd üzerinde (birebir `systemd-run` argümanları kullanan systemd 249
dahil) her üç rolün gözetimsiz doğrudan soğuk A→C değişimi için, aday C
`directPairRestartProtocol: 1` bildirdiğinde `xec update deploy <policy>` veya
`xec update host-auto <policy>` kullanın (Node `22.23.4` veya `24.10.0`
üzerinde art arda iki yerel derleme alındısı `[A, C]` ile onaylanmış, en az
30 saniye boyunca 3 sağlıksız kontrolden sonra otomatik geri almayı prova
ederek). Linux kullanıcı yöneticisi sunucularında (`kind: 'user'`),
`xec host-operator <commit> ... --user-pair` doğrulanmış kullanıcı yöneticisi
operatör arşivini `$OMNITRON_HOME/user-pair-operators/<review>` altına kaydeder
ve `xec update deploy <policy>` tek incelemeli arka uç hazırlığını, ağ geçidi
bekletme/doğrulama/serbest bırakma sürecini (`omnitron stack maintenance --user-hold <hex>`)
ve yerleşik user-pair devrini yönetir (burada `verifyManagedBoot`, yerleşik
yeniden başlatmalar boyunca kurulu alındıları, yürütülebilir dosyaları,
altyapıyı ve sürüm ağaçlarını yeniden kanıtlar). Arşiv indirmelerini incelenmiş
bir `NATIVE.json` dosyasına karşı okuyucu kilitlerinden ayırmak için
`xec update fetch <commit> ... --baseline-catalog <file>`, kabul edilmiş bir
doğrudan kurulumdan sonra (asla belirsiz bir apply işleminden sonra değil) yerel
günlükteki bayat bir `pending: 'prepare'` kaydını sonlandırmak için
`xec update supersede-deploy <node-id> <request-id> --accepted <file>` ve
servis hesabının seçili CLI'ı için `runuser` aracılığıyla root yetkisini
bırakan `0700` izinli bir başlatıcı oluşturmak için `xec host-client` kullanın.

**Bir yanıt kaybolursa**, aynı gelen kutusunu koruyun. Alıcı kurulumu için
`receiver inspect` kullanın. Pasif teslimat için `delivery inbox-status`
çıktısını `delivery inspect` ile karşılaştırın. Bir geçiş için, kurtarmayı
düşünmeden önce `system-transition status` / `observe` komutlarını ve özgün
örnek ile operatör alındılarını kontrol edin. Başka bir apply isteği
göndermek halihazırda devam eden bir geçişi kesintiye uğratabilir.

### Sunucunun devraldığı aşama {#linux-host-operations}

Alıcı tarafta `omnitron service system-delivery`, dosyaları almadan önce
kayıtlı uç noktayı, hesabı ve fiziksel örneği kontrol eder.
`omnitron service system-preview`, servis hesabı altında saklanan her iki
çalışma zamanı önizlemesini okur ve `omnitron service system-transition`
(`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`,
`review-forward`, `resume-forward`, `verify-forward`) incelenmiş bir systemd
çifti geçişini denetler. Linux kullanıcı yöneticisi sunucularında
`omnitron service user-operator`, `user-pair-prepare`, `user-pair-import`,
`user-pair` (`execute`, `observe`) ve gizli
`omnitron service user-pair-maintenance` çalışanı; kiralanmış operatör
yerleştirmesini, plan bağlamayı, ağ geçidi bekletmelerini ve tek kullanımlık
yürütmeyi yönetir. Sunucu tarafı uzlaştırma, kesintiye uğramış bir işlemi
inceleyebilir. Harici değişim sonrası ileri önyükleme, ayrı bir
`review-forward` özeti gerektirir. `omnitron service system-transition-worker`,
geçiş mekanizması tarafından başlatılan gizli bir çalışandır. Bunu elle
çağırmayın.

Doğrulama girdileri, kabul koşulları, replika kapasite politikaları ve
kurtarma prosedürleri için [0.4.47 sunucu yükseltme kılavuzuna](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/HOST-UPGRADES.md),
[dağıtım kılavuzuna](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/DEPLOYMENT.md) ve
[küme kapasitesi kılavuzuna](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/CLUSTER-CAPACITY.md)
bakın.

### Küme kapasitesi ve kademeli kabul {#cluster-capacity-and-rolling-admission}

Gerekli replikaları (en yüksek bağlantı sayısı, saniyedeki en yüksek istek
sayısı ve güvenlik payından hesaplanan `serving + reserveNodes`) ve isteğe
bağlı minimum sunucu maliyetini hesaplamak için `omnitron.config.ts` içindeki
bir yığında isteğe bağlı `capacity` (`StackCapacity`) alanını tanımlayın.
Kademeli küme dağıtımları, geriye `required - 1` adetten daha az sayıda hazır
başka sunucu (`<= 30s` yaşlı gözlemlerle) kalırsa otomatik olarak duraklar,
önce taşıma sahibine ardından doğrulanmış boş veya durdurulmuş yuvalara
öncelik verir ve düğüm bazlı seçimden önce yığın genelinde Redis veritabanı
tahsisini sabitler. Eklemeleri
`omnitron topology capacity <project> <stack> [--draft]` ile inceleyin ve hazırlayın.

## Çok bölgeli kalıplar {#multi-region-patterns}

Her bağımsız bölge için ayrı bir küme kimliği ve yetki veritabanı kullanın.
Bölgeler arası tek bir kontrol düzlemi, her katılımcının kira süresi bütçesi
içinde aynı yazılabilir birincil düğüme ulaşabilmesini gerektirir. Bağımsız
olarak yönetilen düğümler, bir kümeye kaydolmadan filo envanterini ve
çoğaltmayı kullanabilir.

## Bağlantı kaybı ve veritabanı yük devretme {#connectivity-loss-and-database-failover}

Ağdan yalıtılmış bir denetleyici, yenileme başarısız olduğunda veya yerel son
süre dolduğunda kullanılabilir yetkisini kaybeder. Yetkili birincili okuyamayan
bir çalışan, yeni bir durdurma etkisini reddeder. Okunabilir bir yedek (standby),
durdurma yetkisi veremez. Bir veritabanı kurtarmasının ardından, geri yüklenen
kira geçmişini alıcılar tarafından kabul edilen dönemlerle (epoch) karşılaştırın.
Daha eski bir dönem veya aynı dönemdeki çakışan bir örnek (incarnation)
uzlaştırma gerektirir. Kısmi bir işlemi yeniden denemeden önce mevcut uygulama
sahiplerini koruyun ve düğüm alındılarını inceleyin.

## Operasyonlar {#operations}

| Amaç | Komut |
| ---- | ------- |
| Küme durumunu kontrol etme | `omnitron cluster status` |
| Mevcut liderliği bırakma (yönetici) | `omnitron cluster step-down` |
| Düğüm kaydetme | `omnitron node add --name N --host H ...` |
| Tüm düğümleri kontrol etme | `omnitron node check` |
| Filo üyelerini ve bekletmeleri listeleme | `omnitron fleet list` |
| Yerleştirme bekletmesi koyma (boşaltma) | `omnitron fleet drain <member-id> [--apply]` |
| Boşaltılmış bir üyeyi devam ettirme | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| Çevrimdışı boşaltılmış bir üyeyi serbest bırakma (yönetici) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Düğüm bazlı bağlantı kontrolü | `omnitron node check <id>` |
| Uyarı teslimatı tatbikatı | `omnitron node alert-drill <node> [--reconnect]` |
| Çalışan metriklerini uzlaştırma | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Filo durumu | `omnitron fleet status` |
| Filo sağlığı | `omnitron fleet health` |
| Filo metrikleri | `omnitron fleet metrics` |

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Gözlemlenen bir lideri daha sonraki bir etki için yetki olarak kabul etmek.**
  Veritabanı işleminde veya uzak alıcıda güncel bir dönem (epoch) zorunlu kılın.
- **Tek bir koordinasyon ad alanındaki denetleyiciler için bağımsız veritabanları kullanmak.**
  Tüm adaylar, kurtarma sürecinde dönemleri koruyan tek bir yazılabilir yetki
  kullanmalıdır.
- **Eski eş oylamasını PostgreSQL kiralarıyla karıştırmak.** Koordineli işleri
  kabul etmeden önce tüm etkin katılımcıları incelenmiş bir planla geçirin.
- **Süresi dolmuş kira satırlarını silmek.** Bu işlem yalıtım dönemlerini
  (fencing epochs) sıfırlar; geçmişini silmeden sahipliği serbest bırakın.
- **Sınırsız havuz/kilit beklemeleri.** Sonlu havuz edinme zaman aşımları
  yapılandırın; kira işlemleri SQL ifadelerini ve kilit beklemelerini zaten sınırlar.
- **`OmnitronSync`'i düşük gecikmeli RPC gibi kullanmak.** Bu, nominal
  15 saniyelik ana düğüm çekme döngüsüne sahip toplu bir çoğaltmadır. Gerçek
  zamanlı daemonlar arası koordinasyon için ilgili servise doğrudan RPC
  kullanın.
- **Bir ikincil düğümün (slave) `data/daemon-state.db` dosyasını düzenleyip bunun yayılmasını beklemek.**
  İkincil düğümler, ana düğüm yapılandırmasının alt akışındadır. Düzenlemeler
  bir sonraki senkronizasyonda üzerine yazılarak silinir.

## Ayrıca bakınız {#see-also}

- [Mimari](./architecture.md#cluster-subsystem) — kümenin nereye oturduğu
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Servis referansı](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — küme yapılandırma alanları
