---
sidebar_position: 9
id: "tr/omnitron/cluster"
slug: "/tr/docs/omnitron/cluster"
title: "Küme + Filo"
description: "Çok düğümlü Omnitron — lider seçimi, durum replikasyonu, filo operasyonları."
locale: "tr"
canonicalId: "omnitron/cluster"
canonicalSha256: "791bfb0bd6b2294b"
---

# Küme + filo {#cluster-fleet}

Omnitron'u birden fazla düğümde çalıştırdığınızda bunları iki alt sistem koordine eder: **küme** (lider seçimi, kontrol düzlemi tutarlılığı) ve **filo** (düğüm envanteri, düğümler arası sorgular).

Bu sayfa her ikisini de kapsar. Tek düğümlü operatörler burayı atlayabilir — `cluster.enabled: true` ayarlanmadan veya filo düğümleri kaydedilmeden bunların hiçbiri çalışmaz.

`apps/omnitron/src/cluster/` ve `apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts` kaynaklarına göre doğrulanmıştır.

Sahip (owner), koruyucu (guardian), düğüm topolojisi ve Console terminolojisine görsel bir giriş için [mimari kılavuzu](./architecture.md) ile başlayın.

## İki rol, iki katman {#two-roles-two-layers}

| Katman | Kavram | Servis kimliği |
| ----- | ------- | ---------- |
| Küme | Küçük bir daemon kümesi arasında lider / takipçi | `OmnitronCluster` |
| Filo | Düğüm envanteri, düğümler arası filo operasyonları | `OmnitronFleet`, `OmnitronNodes` |
| Durum senkronizasyonu | Daemon'dan daemon'a toplu replikasyon | `OmnitronSync` |

`role: master` rolündeki bir daemon kontrol düzlemidir. `role: slave` rolündeki bir daemon otonom olarak çalışır ve `OmnitronSync` üzerinden master ile geri senkronize olur. İsteğe bağlı küme koordinasyonu, `OmnitronCluster` aracılığıyla mevcut veritabanı kiralama (lease) sahibini gözlemler; uygulama sahipliğini otomatik olarak devretmez.

## Ne zaman hangisi kullanılmalı {#when-to-use-what}

| Kurulum | Kullanım |
| ----- | --- |
| Tek makine, HA gerekmiyor | Hiçbiri — varsayılan `role: master`, küme yok |
| Birden fazla makine, lider kavramı yok (her daemon bağımsız) | Filo — düğümleri kaydedin, üzerlerinde sorgu çalıştırın |
| Paylaşılan bir otorite gözlemi gerektiren birden fazla denetleyici | İsteğe bağlı PostgreSQL kiralama koordinasyonu; dış etkiler yine de alıcı çitlemesi (recipient fencing) gerektirir |
| Merkezi bir master ile senkronize olan otonom uç düğümlere sahip çoklu bölge | Filo + master-slave rol deseni (küme gerekmez) |

## PostgreSQL yetkili koordinasyon {#postgresql-authoritative-coordination}

`LeaderElection` artık isteğe bağlı `@omnitron-dev/titan-database/coordination` sağlayıcısını kullanır. `titan_database_leases` tablosundaki bir satır; denetleyici kimliğini, her süreç yaşam döngüsü için yeni bir enkarnasyon (incarnation) değerini, kalıcı bir ondalık epoch değerini ve PostgreSQL tarafından ölçülen bitiş süresini kaydeder. `016_cluster_lease` migrasyonu bu tabloyu Omnitron'un migrasyon cephesi (facade) üzerinden oluşturur. Sağlayıcı başlangıç sırasında tablo oluşturmaz.

Bu yapı önceki eşler arası seçim (peer-election) uygulamasının yerini alır. `requestVote` ve `leaderHeartbeat` artık RPC metotları değildir. Uzak bir çağırıcı kendisini lider olarak ilan edemez, bir dönemi (term) değiştiremez veya seçimleri bastıramaz. Kalan tüm küme RPC metotları kimliği doğrulanmış yetki gerektirir.

Kiralama edinimi ve yenileme eşzamanlı olarak işlenir (commit). Adaylar aynı veritabanı satırı üzerinden serileştirilir; bir kiralamayı serbest bırakmak epoch değerini silmek yerine korur. Yeni bir sahip daha yüksek bir epoch alır. Süresi dolmuş bir izin yenilenemez ve eski bir sahip, halefinin kiralamasını serbest bırakamaz. Ondalık dizeler (decimal strings), JavaScript'in güvenli tam sayı aralığının üzerindeki epoch değerlerini korur.

PostgreSQL; [çakışmaya duyarlı ekleme](https://www.postgresql.org/docs/current/sql-insert.html), [satır kilitleme](https://www.postgresql.org/docs/current/explicit-locking.html) ve [veritabanı saati](https://www.postgresql.org/docs/current/functions-datetime.html) özelliklerini sağlar. Tüm adayların aynı yazılabilir veritabanını kullanması gerekir. Kurtarma/yük devretme (failover) politikası, işlenmiş epoch değerlerini korumalıdır. Bu, bağımsız bir Raft quorum'u veya replike edilmiş bir Omnitron komut günlüğü değil, veritabanı destekli koordinasyondur.

### Yetki ve etki çitlemesi {#authority-and-effect-fencing}

Bir işçi (worker), yönetilen bir yığın durdurma (managed stack stop) işlemini yalnızca denetleyicinin Ed25519 imzasını doğruladıktan ve yazılabilir PostgreSQL birincil sunucusundaki geçerli kiralamayı okuduktan sonra kabul eder. İmzalı plan; kayıtlı küme ve düğümü, kaynak proje ve yığını, sahip revizyonunu, uygulama nesillerini, değişmez konteyner kimliklerini ve bitiş süresini birbirine bağlar. İşçi, kabul edilen en yüksek epoch değerini kalıcı durumunda saklar. Uygulama kapatma, altyapı emekliye ayırma ve konteyner kaldırma adımları arasında yetkiyi yeniden kontrol eder. Kaybedilen bir kiralama kısmi bir durdurma bırakabilir. Devam etmeden önce düğüm bazlı sonucu inceleyin ve mevcut liderden yeni bir plan alın. Devirden önce kabul edilen iş tamamlanabilir. Erişilemeyen bir düğüm doğrulanmamış olarak kalır.

Aynı PostgreSQL işlemi (transaction) içindeki etkiler için `PostgresLeaseStore.withLease` kullanın. Alıcı protokolü `stack.stop` ve `stack.resume-installed` işlemlerini destekler. Kurtarma işlemi; son düğüm durdurmayı, uygulama nesillerini, tutulan sürümü, başlatma yapılandırmasını ve yerleşimi yeni bir imzalı operasyona bağlar. Her düğüm, sahibini açmadan önce ve her başlatmayı göndermeden önce canlı kiralamayı kontrol eder. Zaten kabul edilmiş bir başlatma, liderlik devri sırasında tamamlanabilir. Sonraki başlatmalar geçerli yetki gerektirir. Bir kurtarma planının beş dakikalık bir kabul penceresi vardır. Yeni dağıtımlar ve altyapı sağlama (provisioning) ayrı alıcı bağdaştırıcıları gerektirir. Bkz. [Kurulu uygulamaları sürdürme](./projects.md#resume-installed-applications). Durumlu yük devretme (stateful failover) ayrıca veri servisi tarafından zorlanan bir çit (fence) gerektirir. Bkz. [teslimat kapıları](./release-readiness.md).

Denetleyici, yerel güncelliği veritabanı isteğinden **önce** başlatarak monotonik zaman ve ana bilgisayarın askıya alınmasına (suspension) karşı duvar saati (wall-clock) bitiş koruması kullanarak sınırlar. Gecikmiş bir yanıt yeni bir tam yaşam süresi başlatamaz. Veritabanı hatası, yenileme kaybı veya süresi dolmuş doğrulama denetleyiciyi takipçi konumuna düşürür. Bekleyen istekler, kapatma veya operatör tarafından istenen görevden çekilme (step-down) sonrasında onu yeniden canlandıramaz.

### Bir denetleyici veya işçi kaydetme {#enroll-a-controller-or-worker}

Omnitron'un `016_cluster_lease` migrasyonunu paylaşılan yetki veritabanına uygulayın. Daemon servis ortamını `OMNITRON_CLUSTER_DATABASE_URL` ile yapılandırın. Denetleyicilere `titan_database_leases` üzerinde `SELECT`, `INSERT` ve `UPDATE` yetkisi verin. İşçiler yalnızca `SELECT` gerektirir. Uzak bağlantılar `sslmode=verify-full` gerektirir. Onaylanmış kiralama yazımlarını koruyan bir veritabanı yük devretme politikası kullanın.

Örneğin özel `$OMNITRON_HOME/config.json` dosyasında aşağıdaki alanları ayarlayın. Katılımcılar genelinde aynı küme kimliğini (cluster ID) ve kurulum başına benzersiz, kararlı bir alıcı kimliğini (recipient ID) kullanın. Her hedefin eşleşen `nodeId` değerini yığın topolojisinde sabitleyin. Bir düğümün adresi, bir tahsisi kabul eden kimlikten bağımsız olarak değişebilir.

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

İki zamanlama alanı isteğe bağlıdır. Her kiralama en az üç kalp atışı (heartbeat) aralığını kapsamalıdır. Denetleyiciler ayrıca seçim için yerel bir filo kimliğine ihtiyaç duyar. Bir işçinin kalıcı kaydı, yeniden başlatmada eksik bir yapılandırmayı veya farklı bir kimliği reddeder. Sıradan tek denetleyicili filolar varsayılan devre dışı modunu kullanabilir.

## `OmnitronCluster` RPC servisi {#omnitroncluster-rpc-service}

| Metot | Yetki | Etki |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin veya kontrol düzlemi servisi | Koordinasyon, yetki nedeni, epoch, gözlemlenen lider ve kiralama güncelliği |
| `stepDown()` | administrator | Yerel olarak rütbe düşür, bu epoch'u serbest bırak ve tekrar yarışmadan önce bir kiralama aralığı bekle |
| `isLeader()` | viewer/operator/admin veya kontrol düzlemi servisi | Bu denetleyicinin şu anda onaylanmış taze bir izne sahip olup olmadığı |

```bash
omnitron cluster status
omnitron cluster step-down
```

Durum çıktısı `coordination: 'postgres-lease'`, `authority`, `reason`, `leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` alanlarını ve bu arka uç tarafından desteklenen alıcı operasyonlarını `fencedOperations` içinde içerir. Otomasyonda `omnitron --json cluster status` kullanın. `participant` alanı denetleyiciyi, kayıtlı işçiyi ve bağımsız daemon'ı ayırt eder. İşçiler kendi kayıtlı kimliklerini bildirir. Tanılama servisi olmayan eski bir eş (legacy peer), bilinmeyen katılım ve sıfır olmayan bir CLI çıkış durumu üretir. Kurtarma ön kontrolü (preflight), süreç sahibinin yeteneklerini ve tutulan kanıtları ayrı ayrı denetler.
`term` bir ondalık epoch dizesidir veya henüz hiçbir yetki gözlemlenmemişse `null` değeridir. Süresi dolmuş bir gözlemin `leaderId` değeri yoktur. Eski `votedFor` alanı kaldırılmıştır. CLI, Console'un düğüm tanılamasına döndürülen aynı yetkiyi ve nedenleri raporlar.

Bir kiralama serbest bırakma işlemi onaylanamazsa `stepDown` hata bildirir; yerel denetleyici rütbesi düşürülmüş olarak kalır ve veritabanı kiralamasının süresi normal şekilde dolar. Asla başka bir denetleyicinin devraldığını iddia etmez. Süreç kapatma işlemi de yetkiyi serbest bırakmadan önce bekleyen edinim/yenileme sonuçlarını geçersiz kılar.

### Yükseltme sınırı {#upgrade-boundary}

Bir arka ucu değiştirmeden önce eklemeli şema genişletmesini (additive schema expansion) hazırlayın ve doğrulanmış bir geri alma (rollback) artefaktı saklayın. Mevcut master/slave süreçlerinin küme koordinasyonunu etkinleştirmesi gerekmez. Etkinleştirilmiş bir kontrol düzleminde eski eşler arası seçim denetleyicileriyle kiralama denetleyicilerini karıştırmayın: yeni koordinasyon modunu kabul etmeden önce tüm katılımcılarda eski seçimi devre dışı bırakın. Bu değişiklik tek başına ne çalışan iş yüklerini devreder ne de durumlu bir yük devretmenin güvenli olduğunu kanıtlar.

## Yapılandırma senkronizasyonu — `ConfigSyncService` {#config-sync--configsyncservice}

Denetleyicide küme başlatma başarılı olduğunda daemon bir yapılandırma karma (hash) izleyicisi oluşturur. İzleyici, karşılaştırma ve senkronizasyon yardımcıları sunar. Ekosistem dosyalarının denetleyiciler arasında otomatik dağıtımı daemon başlangıcına bağlı değildir. İncelenmiş bildirimleri her denetleyicide bağımsız olarak sağlayın (provision).

## `OmnitronFleet` RPC servisi — düğüm envanteri {#omnitronfleet-rpc-service--node-inventory}

Kümelerden farklıdır. Filo, kayıtlı herhangi bir düğüm kümesidir; lider seçimine ihtiyaç duymazlar.

| Metot | Yetki | Etki |
| ------ | ---- | ------ |
| `listNodes()` | viewer | Tüm kayıtlı filo düğümleri |
| `getNode({nodeId})` | viewer | Kimliğe göre tek bir düğüm |
| `getSummary()` | viewer | Toplu sağlık durumu, sayımlar |
| `registerNode(registration)` | operator | Filoya bir düğüm ekle |
| `removeNode({nodeId})` | operator | Kaldır |
| `setRole({nodeId, role})` | operator | Yükselt / düşür |
| `drainNode({nodeId})` | operator | Uç nokta yerleşim bekletmesi (placement hold) uygula (`{ success, drainRevision }`); çalışan süreçler ayakta kalır |
| `resumeNode({nodeId, drainRevision})` | operator | Düğüm kalp atışı taze olduğunda (`<= 30s`) ve `drainRevision` eşleştiğinde yerleşim bekletmesini temizle |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | Çevrimdışı bir düğümdeki yerleşim bekletmesini temizle ve düğümü çevrimdışı olarak işaretle |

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

`FleetSummary` ayrıca çevrimiçi/çevrimdışı sayımların yanında `drainingNodes` değerini de raporlar. Boşaltma (draining), tam olarak o uç noktaya (`host` büyük/küçük harf duyarsız + `port`) bir kabul bekletmesi uygular; böylece yeni yerleşimler burayı atlarken çalışan iş yükleri açıkça taşınana veya durdurulana kadar çevrimiçi kalır.

### Filo canlılığı {#fleet-liveness}

Master zamanlayıcı, kendi kayıtlı satırını yapılandırılan sağlık kontrolü aralığında günceller. Uzak sağlık durumu ve bağlanabilirlik, kayıtlı düğümlere yapılan kontrollerden ve kimliği doğrulanmış ağ (mesh) gözlemlerinden gelir. Bir çağırıcı, kimliğini vererek rastgele bir düğümün canlılığını güncelleyemez.

Filonun çevrimdışı algılama eşiği `DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs` (varsayılan `90_000 ms`) tarafından belirlenir.

## `OmnitronNodes` — genişletilmiş düğüm yönetimi {#omnitronnodes--extended-node-management}

Filo servisi canlı kayıt defterini tutar; `OmnitronNodes` ise **kayıtlı envanteri** (bildirilen düğümler, SSH kimlik bilgileri, sağlık geçmişi) tutar. Örtüşürler ancak farklı amaçlara hizmet ederler.

Temel metot kategorileri:

- **Envanter**: `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode`.
- **Bağlanabilirlik**: `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck`.
- **Geçmiş**: `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries`.
- **SSH**: `listSshKeys`.
- **Kontrol yapılandırması**: `getCheckConfig`, `setCheckConfig` (ping/SSH/omnitron zaman aşımları).

### Çalışma süresi çubukları {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` metodu, zaman dilimlerine bölünmüş geçmiş sağlık verilerini döndürür. Web uygulaması bunu yeşil/sarı/kırmızı erişilebilirlik çubukları için kullanır.

| Parametre | Varsayılan (RPC metodu) |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (dilim başına 5 dk) |

Her dilim, ping / omnitron çalışma süresini `0.0–1.0` arası bir yüzde olarak raporlar. (Daemon'ın sağlık izleme işçisi daha uzun bir saklama penceresi tutar — `retentionDays: 90`, `uptimeIntervalMs: 86_400_000` — ancak bunlar bu metodun varsayılan pencerelemesini değil, kontrol depolamasını yönetir.)

## Durum senkronizasyonu — `OmnitronSync` servisi {#state-sync--omnitronsync-service}

Master-slave replikasyon mekanizmasıdır. Slave düğümler metrikleri, günlükleri, izleri (trace) ve uyarı olaylarını yerel olarak toplar. Master, kimliği doğrulanmış Netron bağlantısı üzerinden her 15 saniyede bir yığınları (batch) çeker, bunları işler ve ardından kabul edilen, yinelenen veya açıkça reddedilen (discarded) kimlikleri onaylar. Başarısız kayıtlar bekleyen durumda kalır.

| Yöntem | Etki |
| ------ | ---- |
| `drainBuffer({limit?})` | Slave tarafı: periyodik senkronizasyonu beklemeden bekleyen verileri çeker |
| `ackDrained({ids, receipt?})` | Kimlikleri atomik olarak serbest bırakır ve işlenmiş (committed), reddedilmiş (discarded) veya doğrulanmamış (unverified) sonuçlarını kaydeder |
| `getSyncStatus()` | Ölçülen kuyruk bayt/yaş değerleri, kalıcı alındı geçmişi, kesintisiz ilerleme ve kaydedilen kayıplar |

Tutulan geçmiş veriler için [denetleyici uzlaştırması](#reconcile-historical-metric-receipts) üzerinden `readUnverifiedMetrics` ve `acknowledgeReconciliation` yöntemlerini kullanın. Yalnızca makine kullanımına yönelik `issueAlertDrill` ve `inspectAlertDrill` yöntemleri, [uyarı teslimat tatbikatının](./observability.md#alert-drill) worker tarafını sağlar.

### Bağlantı kimlik bilgileri {#connection-credentials}

Kayıtlı düğümler için denetleyici her zaman daemon'a bir Xec SSH tüneli açar ve bearer belirtecini (token) yalnızca sayısal loopback dinleyicisine sunar. Tek başına erişilebilir bir genel TCP bağlantı noktası yalnızca canlılık yoklamasına (liveness probe) izin verir. Yerleşik mesh çeviricisi (dialer), her düğüm için beş dakikalık bir `service_role` kimlik bilgisi üretir. Eşzamanlı çağrıları ve heartbeat okumalarını birleştirerek bu kimlik bilgisini süresi dolmadan 30 saniye önce aynı Netron eşinde (peer) yeniler. SSH tüneli ve çalışmakta olan işlemler yerinde kalır. Düğüm, her çağrıda imzalı kimliği ve geçerlilik süresini bağımsız olarak doğrular.

Kimlik bilgisi yenileme işleminin on saniyelik bir zaman sınırı vardır. Başarısızlık, bekleyen işlemin gönderilmesini engeller ve yeni bir kimlik bilgisiyle yeniden bağlanır; uygulama mutasyonunu yeniden oynatmaz. Reddedilen bir imza, önbelleğe alınmış düğüm imzalama gizli anahtarını temizler; buna karşılık bir aktarım zaman aşımı, gizli anahtarın hatalı olduğunu varsaymaz. Mesh durumu, kimlik bilgisi verilerini açığa çıkarmadan `credentialExpiresAt`, `credentialRefreshedAt` ve `lastCredentialError` alanlarını sunar. CLI ve Console, süresi dolmuş bir kimliği sağlıklı bir kimliği doğrulanmış bağlantıdan ayırt eder.

Çağrı başına belirteç geçerlilik süresi (expiry) eklerken düğümlerden önce master'ı güncelleyin: eski master'lar kabul edilmiş bir eşin kimliğini yenileyemez. Özel bir çevirici (dialer) `refreshCredential` ve `expiresAt` sağlayabilir; yenilenemeyen kimlik bilgileri süre dolduktan sonra yeni bir bağlantı gerektirir. Kimliği doğrulanmamış düz bir bağlantı canlılık yoklaması yapabilir ancak replikasyon gerçekleştiremez.

Mesh kimlik doğrulaması, uzak daemon'ın sınırlı bir geçerlilik süresine sahip bir `service_role` sorumlusunu (principal) onaylamasını gerektirir. Ping erişilebilirliği kanıtlar. Kabul için sürüm okuma, bir giden kutusunu (outbox) yoklama ve komut gönderme işlemlerinin tümü kimliği doğrulanmış bir eş gerektirir. Aynı daemon adresini işaret eden birden fazla kayıtlı düğüm kimliği varsa, kayıt belirsizliği giderilene kadar bu adres denetim için kullanılamaz durumda kalır.

Yığın (stack) dağıtımları, mesh ile aynı kayıtlı daemon sunucu adını, bağlantı noktasını ve isteğe bağlı düğüm kimliğini kullanır. Bir kayıt defteri (registry) veya güven deposu (trust-store) hatası, dağıtımı SSH gönderiminden önce durdurur.

SSH önyüklemesi (bootstrap) için, onaylamadan önce gözlemlenen ana bilgisayar parmak izini bağımsız olarak güvenilen bir kopyayla karşılaştırın. Otomasyon, tam ana bilgisayar, SSH bağlantı noktası ve kullanıcı için kayıtlı sabitlemeyi (pin) kullanır. Bir sabitleme yoksa Xec, denetleyici hesabının `known_hosts` dosyasında mevcut bir eşleşen kayıt gerektirir. Yeni bir makine, kimlik bilgilerini almadan önce açık bir güven kararı gerektirir. [Ana bilgisayar anahtarını inceleyin ve onaylayın.](./terminal.md#verify-the-host-before-connecting)

### Senkronizasyon yapılandırması — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

**Nihai tutarlı (eventually consistent)** replikasyon için tasarlanmıştır:
- Slave düğümler, etkinleştirilmiş veri kategorilerini `synchronous=FULL` ayarıyla yerel SQLite WAL içinde arabelleğe alır. Yapılandırılan bayt bütçesi, teslim edilmemiş en eski kayıtları çıkarabilir (evict); bu kayıplar kaydedilir.
- Kimliği doğrulanmış yeniden bağlanmanın ardından master çekme işlemi kaldığı yerden devam eder; başarısız kayıtlar arabellekte kalır.
- Bağlantı yeniden denemeleri üstel geri çekilme (exponential backoff) kullanır; uygulama süreçleri bağımsız olarak çalışmaya devam eder.
- İdempotent yığınlar — yeniden denenmesi güvenlidir.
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

Master çevrimdışıysa, slave uygulamalar bağımsız olarak çalışmaya devam eder. Replikasyon, yapılandırılan arabellek bütçesine kadar verileri tutar. Master geri döndüğünde, bekleyen veriler sonraki taramalarda boşaltılır; durum bilgisi ayrıca olası kayıplara dair kanıtları da korur.

### Bağlantıyı, birikmiş işi ve teslimatı ayrı okuma {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` ve Console düğüm ayrıntıları, tarayıcı uyumlu `@omnitron-dev/omnitron/sync-reading` giriş noktası üzerinden aynı yorumlamayı kullanır:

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

Bağlı bir RPC kanalı replikasyonu değil, erişilebilirliği kanıtlar. Master'ın ilerleme bildirebilmesi için güncel bir durum bilgisi gerekir. Boş bir kuyruk boşaltılmış (drained) demektir; yakın zamanlı bir onaya sahip genç bir kuyruk ise yetişiyor (keeping up) demektir. Eski bekleyen veriler arayı kapatıyor (catching up) olarak, yakın zamanlı onayı olmayan bir kuyruk ise geride kalmış (behind) olarak değerlendirilir. Süreler kaynak düğüm üzerinde ölçülür; böylece ana bilgisayar saat kayması yapay bir gecikme üretmez.

Yeni düğümler tam UTF-8 yük (payload) baytlarını bildirir. `bufferSize` bekleyen yükleri kapsar; `retainedBufferSize` ise saklama süresini bekleyen serbest bırakılmış kayıtları da içerir. Bunların hiçbiri SQLite'ın, dizinlerinin veya WAL dosyasının dosya sistemi boyutu değildir. İşlemsel (transactional) tetikleyiciler tarafından korunan bir tekil kayıt (singleton) ile dizinli aramalar, her yoklamada tüm kuyruğu taramadan durum bilgisini sağlar. Eski şemalar ölçüme dayalı bir yedek mekanizma kullanır.

İsteğe bağlı `evidence` nesnesi daemon değişiminde ve normal saklama (retention) döngülerinde korunur:

| Alan | Anlamı |
| ---- | ------ |
| `epoch`, `since`, `firstTrackedId` | Kaydedilen geçmişin kapsamı; daha önceki veriler için bir garanti çıkarılmaz |
| `producedThrough` | Bu arabellekte üretilen en yüksek yerel sıra numarası |
| `releasedThrough` | Artık beklemeyen kesintisiz sıra; reddedilenleri (discard) veya çıkarılanları (eviction) içerebilir |
| `committedThrough` | `firstTrackedId` değerinden itibaren kesintisiz kalıcı yük alındıları; bekleyen, doğrulanmamış veya kayıp bir kayıtta durur |
| `committedRows` | İlk veritabanı işlemesi (commit) veya sonraki yüke bağlı uzlaştırma ile doğrulanan kayıtlar |
| `discardedRows` | Reddetme kaydedildikten sonra serbest bırakılan, kalıcı olarak reddedilmiş kayıtlar |
| `unverifiedRows` | Kalıcı yük kanıtı olmadan serbest bırakılmış kayıtlar |
| `evictedRows` | Yerel arabellek sınırları nedeniyle kaldırılan teslim edilmemiş kayıtlar |
| `lastCommittedAt`, `lastLossAt` | Doğrulanmış işlemeler ve bilinen kayıplar için kalıcı olarak saklanan zaman damgaları |
| `reconciliation` | Sonraki `verifiedRows`, `restoredRows`, `lastReconciledAt` değerleri ve kanıt kapsamı (`master` veya `source`) |

Sıfır `unverifiedRows` sayısı, `firstTrackedId` değerinden itibaren bu kaydedilen dönemi (epoch) kapsar. Daha eski arabelleğe alınmış satırlar, alıcıları alındı muhasebesinden önceki bir sürüme ait olduğu için `syncOutcome = NULL` değerine sahip olabilir. Bu eksiklik ne kalıcılığı ne de kaybı kanıtlar; bu satırlar uzlaştırma sınırının dışındadır ve sessizce onaylanmış sayılmaz.

Bu sıra alanları tam sayı duyarlılığını korumak için dize (string) türündedir. İzlenen ilk kayıttan önceki sınır, henüz kesintisiz bir alındının kanıtlanmadığı anlamına gelir. Sayaçlar belirtilen izleme dönemine uygulanır. Kuyruk boşalsa bile kayıplar görünür kalır; bir yeniden başlatma veya saklama (retention) geçişi bunları silmemelidir.

Master, her alındının sonucunu verileriyle aynı işlem (transaction) içinde kalıcı hale getirir. Kaybolan bir yanıt ve yinelenen bir yığın bu sonucu korur: önceki bir reddetme (discard) asla işlenmiş bir yinelemeye dönüşmez. Bir reddetmenin kaydedilmesi başarısız olursa, kaynak o kaydı bekleyen durumda tutar. `015_persistent_metrics` geçişinden (migration) itibaren metrikler aynı işlem içinde Titan'ın PostgreSQL bağdaştırıcısı üzerinden yazılır. Dolayısıyla başarılı alındılar hem yükün hem de defter (ledger) kaydının işlendiğini kanıtlar. Orijinal ölçüm zaman damgası ve kimliği doğrulanmış kaynak düğüm korunur.

Güncellenmiş slave daemon'larda Titan'ın SQLite bağdaştırıcısı grafik geçmişini ve replikasyon giden kutusunu tek bir işlemde yazar. Başarısız bir giden kutusu yazımı her ikisini de geri alır; aynı örnek kimlikleriyle yapılan yeniden denemeler kuyruğa yineleme eklemez. Bu yaklaşım, gecikmeli örnekleri atlayabilen yoklama filigranının (watermark) yerini alır. Grafik saklama politikası teslim edilmemiş giden kutusu kayıtlarını asla kaldırmaz.

Geçmişe ait `unverifiedRows` kayıtları bir yükseltme ile otomatik olarak terfi ettirilmez. Daha eski bir bellek içi hedef, orijinal örneklerini kalıcı hale getirmeden değerleri almış olabilir. Eski düğümler yeni kalıcı alındıları hemen alabilir, ancak atomik yerel giden kutusuna kavuşmak için kendi arka uç güncellemelerine ihtiyaç duyar. Arabellek sınırları ve bilinen kayıp sayaçları uygulanmaya devam eder; bkz. [metrik kalıcılık tanılaması](./observability.md#metric-persistence-and-confirmation).

### Geçmiş metrik alındılarını uzlaştırma {#reconcile-historical-metric-receipts}

Tutulan ve serbest bırakılmış metrik kayıtlarını incelemek için `omnitron --json node reconcile <node>` komutunu kullanın. Tespit edilen geçmişin onarılması amaçlanıyorsa `--restore` bayrağını ekleyin. Sayfalar kayıt sayısı ve bayt ile sınırlandırılır, kaynak dönemini/sınırını sabitler ve bir keyset imleci (cursor) döndürür. Normal toplama ve replikasyon bağımsız olarak devam eder.

Bir örnek yalnızca metrik adı, uygulama, kaynak düğüm, etiketler, orijinal zaman damgası ve değer eşleştiğinde eşleşmiş sayılır. Yeniden örneklenmiş (resampled) grafikler birebir kaynak örnekler değildir. Bir kimliğin farklı içerikle yeniden kullanılması işlemi başarısız kılar. Eksik geçmiş, normal veri alımıyla aynı kararlı örnek kimliği ve Titan PostgreSQL bağdaştırıcısı kullanılarak geri yüklenir. Eski bir noktanın geri yüklenmesi en son gauge değerinin üzerine yazmaz.

Master'ın `sync_reconciliations` günlüğü (journal) yeni bir `present` veya `restored` kanıtı, yük karması (hash), örnek kimliği, kaynak dönemi, orijinal defter sonucu, alındı kimliği ve doğrulama zamanını kaydeder. Geri yüklenen örnekler, kanıtlar ve özet sayaçlar birlikte işlenir. Orijinal `sync_ingested` iddiası korunur: bugünkü bir onarım, eski alıcının veriyi ilk teslimatta işlediğini kanıtlamaz.

Kaynakta kanıt, hâlâ tutulmakta olan değişmez yük ve dönem (epoch) ile eşleşmelidir. Kaynağın günlüğü, `unverifiedRows` azaltımı ve `committedRows` artışı tek bir SQLite WAL/FULL işleminde işlenir. Onay mekanizması, kaynak anlık görüntüsünü okumadan önce SQLite yazıcısını rezerve eder; böylece eşzamanlı canlı veri alımı, ertelenmiş bir okumadan-yazmaya yükseltmesini geçersiz kılamaz. Orijinal `syncOutcome` ve `syncedAt` değerleri değiştirilmez. Yinelenen sayfalar ve kaybolan yanıtlar bir kaydı iki kez sayamaz veya geri yükleyemez. Hata sonrasında aynı imleçle yeniden deneyin; kuyruk sıfırlaması veya veritabanı geri yüklemesi gerekmez. Diğer kategoriler, budanmış yükler, reddedilmiş kayıtlar, çakışan içerik ve başka bir dönem bu metrik kurtarma yoluyla sertifikalandırılamaz.

İsteğe bağlı günlük, Titan/Kysera aracılığıyla genel Omnitron geçiş (migration) çalıştırıcısını kullanan kendi sağlama toplamlı (checksummed) `sync_reconciliation_migrations` geçmişine sahiptir. İki tablo ekler ve çekirdek kayıt defterini değiştirmeden bırakır. Aynı kodla derlenmiş ve gözden geçirilmiş bir worker, uygulama sahipliğini veya servis birimlerini değiştirmeden, çalışan daemon'ın yanında daha eski bir düğümü uzlaştırabilir. Worker'ı sabitleyip doğrulayın, düğümün mevcut yerel bağımlılıklarını kullanın ve önce veritabanını eski çalışma zamanıyla yeniden açmayı test edin. Normal CLI, RPC kullanır ve hiçbir zaman örtük olarak bir worker kurmaz.

Geri yükleme işlemi `monitoring.metrics.historyMaxAge` ayarına uyar; saklama süresi sonrasında eksik kalan, daha önce işlenmiş veriler sessizce diriltilmez. Bir kanıt, süresiz yük saklamayı veya replika/yedek erişilebilirliğini değil, geçmişte yapılmış bir işlemeyi kaydeder. Kanıt günlükleri, tam yükler olmadan, grafik ve kuyruk saklamasından bağımsız olarak karmaları (hash) ve kimlikleri tutar. Çözülmemiş herhangi bir geçmiş boşluğu veya kaydedilmiş kayıp kaldığı sürece kesintisiz sınır tutucu davranır ve önceki sınırında kalabilir. Bu belirsizliğin ötesine yalnızca tüm boşluklar kapatıldığında ve bilinen hiçbir kayıp kalmadığında ilerler. CLI ve Console, doğrulanmış/geri yüklenmiş sayıları çözülmemiş geçmişten ayırt eder; okunamayan bir kanıt günlüğü açık bir tanılama hatası olarak kalır.

### Teslimat makbuzlarından önceki geçmiş {#history-before-delivery-receipts}

`firstTrackedId` öncesindeki verilerin özgün bir kalıcı teslimat kanıtı yoktur. Standart `node reconcile` komutu bilinçli olarak izlenen sınırın içinde kalır. Ayrı bir saklanan geçmiş denetimi, özgün beyanları yeniden yazmadan veya bu sınırı geriye çekmeden şu anda nelerin mevcut olduğunu belirleyebilir.

Eski geçmişi kurtarırken şu sırayı izleyin:

1. Kuyruk saklama politikası daha fazla kanıtı silmeden önce, kaynak düğümlerdeki tutarlı SQLite anlık görüntülerini koruma altına alın. Eski anlık görüntülerin ve PostgreSQL yedeklerinin envanterini çıkarın; doğrulama veritabanlarını ve sentetik duman testi kayıtlarını hariç tutun.
2. Çakışan kaynak kimliklerini tüm içerikleriyle karşılaştırarak doğrulayın. Tekrarlanan anlık görüntüleri özgün arabellek sırasına veya günlük UUID değerine göre birleştirin. Kaynak dosya karmalarını (hash), kesin zaman sınırlarını, satır sayılarını ve eksik sıra aralıklarını kaydedin.
3. Sınırlandırılmış sayfaları hedefle karşılaştırarak inceleyin. Bir metrik; özgün adı, değeri, zaman damgası ve normalleştirilmiş etiketleriyle eşleşmelidir. Yeniden örneklenmiş bir gösterge (gauge), özgün bir ölçüm değildir. Eski SQLite günlükleri iletilen mikrosaniye sırası yerine milisaniyeleri saklamıştır: tüm yapılandırılmış alanlar ve eşit kayıtların sayısı dahil olmak üzere saklanan hassasiyet düzeyinde karşılaştırma yapın.
4. Yalnızca uygun olan eksik kayıtları geri yükleyin. `reconcileHistoryPage`, Titan'ın PostgreSQL işlem (transaction) bağdaştırıcısını kullanır; yükler, sayfa kanıtları ve ilerleme sayaçları kalıcı PostgreSQL ayarlarıyla birlikte işlenir. Kimliği doğrulanmış aktarımı, yerel çalışma zamanını ve bellek/sayfa bütçelerini gözden geçirilmiş bakım worker'ında açıkça tanımlı tutun. Daemon bunları hiçbir zaman örtük olarak kurmaz veya çalıştırmaz.
5. Kurtarma sonrasında salt okunur bir içerik karşılaştırmasını tekrarlayın. Çözümlenmemiş tüm aralık veya hassasiyet sınırlamaları dahil olmak üzere anlık görüntüleri ve denetim raporunu saklayın.

Ham dosyalar, veritabanı anlık görüntülerinde bulunmayan ek olaylar sağlayabilir. Etkin dosyalar için sabit bir bayt aralığı da dahil olmak üzere, özgün dosyaları kendi sunucularında koruyun. Yalnızca güvenilir bir mutlak zaman damgasına ve net bir olay kimliğine sahip kayıtları içe aktarın. Ekleme işleminden önce hem tam yapılandırılmış içeriği hem de mevcut olayın zamanını ve mesajını kontrol edin: bir üstveri uyuşmazlığı, yinelenen bir kayıt ekleme veya eski satırın üzerine yazma izni değil, açık bir şekilde çözümlenmemiş bir durumdur. Tarihsiz satırları ve tamamlanmamış çok satırlı kayıtları arşivde tutun; fiziksel satır sayısı, kayıp olay sayısı değildir.

Zaman/mesaj çakışması yalnızca ek kimlik kanıtlarıyla çözülebilir. Örneğin, bitişik iki yaşam döngüsü kaydı aynı milisaniyede farklı `workerId` değerlerini adlandırabilir. Bunları iki ayrı olay olarak ele almadan önce özgün satırları, karmalarını ve saklanan tüm alanları karşılaştırın. Tek başına farklı bir üstveri değeri, olayın eksik olduğunu veya aynı olayın dönüştürüldüğünü kanıtlamaz.

Gözden geçirilmiş bir kurtarma işlemini `resolvesGap` içeren yeni bir `HistoryManifest` olarak kaydedin: `sourceId`, `gapIndex`, `gapDigest` (`historyGapDigest` üzerinden), `evidenceDigest` ve kısa bir `explanation`. Referans, aynı düğüm ve kategoride halihazırda doğrulanmış bir kaynakla eşleşmeli ve bilinen pozitif boşluk sayısı yeni kaynağın beklenen sayısına eşit olmalıdır. Özgün bildirim (manifest) ve sayfa kanıtları değişmeden kalır. Bilinmeyen sayılar, değişmiş parmak izleri, çakışan kurtarmalar ve süresi dolmuş kayıtlar bir boşluğu kapatamaz. Yalnızca beklenen her satırı ve doğru karma zincirini içeren son işlem, ayrı kurtarma kanıtını ortaya çıkarır. Bunlar, keyfi çözümleme bayrakları kabul eden yeni bir RPC değil, gözden geçirilmiş bakım işlemleridir.

`sync_history_sources` değişmez bildirimleri ve ilerleme durumunu; `sync_history_pages` ise sıralı sayfa karmalarını ve işleme (commit) sonuçlarını depolar. Bunların ayrı ve sağlama toplamlı (checksummed) geçiş (migration) geçmişi, Omnitron/Titan/Kysera çalıştırıcısını kullanır. Sayfalar, son özeti (digest) ve toplam satır sayısı kaynak bildirimle eşleşmesi gereken bir karma zinciri oluşturur. Kaybolan bir yanıt aynı sayfayı yeniden oynatabilir; değişmiş veriler, kırık bir zincir veya çakışan bir kimlik işlemin başarısız olmasına yol açar. Kısmi bir içe aktarma açıkça kısmi olarak kalır. Normal veri alımı, canlı göstergeler, kaynak sayaçları ve uygulama sahipliği bundan etkilenmez.

Kapsamı `omnitron node check <node>` ile inceleyin veya Console düğüm tanılamalarında **Makbuzlardan önceki geçmiş · kapsam ve boşluklar** bölümünü genişletin. Her ikisi de aynı `history` DTO'sunu okur: kaynak zaman sınırları, kontrol edilen/beklenen satırlar, mevcut/geri yüklenen sayılar, doğrulama zamanı, saklanan zaman damgası hassasiyeti ve açık boşluklar. Kurtarılan bir boşluk; açıklamasını, doğrulama zamanını ve ayrı kaynak kimliğini `resolved` altında gösterir; çözümlenmemiş boşluklar görünür kalır. Doğrulanmış bir kaynak aralığı daha önceki geçmişi doğrulamaz. Bilinmeyen sayıdaki eksik satırlar bilinmeyen olarak kalır; boş bir kuyruk bunu sıfıra dönüştüremez.

Onarım sırasında yapılandırılmış saklama politikasına uyun. Metrik kurtarma işlemi, geçmiş ufkunun ötesindeki noktaları reddeder. Seçilen günlük ufkunun dışındaki eksik günlükler `expiredRows` olarak sayılır ve korunan kaynak arşivlerinde kalır; yalnızca tekrar budanmak üzere yeniden eklenmezler. İşleme kanıtları, her yükün kalıcı olarak saklanmasını değil, belirli bir zamandaki denetimi tanımlar. Veritabanı yedekleri, canlı tabloda ikinci bir kopya oluşturmadan mevcut günlük UUID'lerini ve tam içeriklerini bağımsız olarak kanıtlayabilir.

### Tekrarlanabilir yerel düğüm paketleri {#reproducible-native-node-bundles}

Yerel daemon güncellemelerini çalışan sürümün yanında hazırlayın. `package-lock.json` içeren bir paket `npm ci --omit=dev` ile kurulur; yükleyici, aday dizini yayımlamadan önce bu kilit dosyasında yapılacak her türlü değişikliği reddeder. Kilit dosyası içermeyen eski paketler kurulum yollarını korur, ancak geçişli (transitive) bağımlılık sürümleri dondurulmaz. Tekrarlanabilir bir filo dağıtımı hazırlarken bir kilit dosyası ekleyin ve doğrulayın.

Kurulum ve etkinleştirme ayrı işlemlerdir. Kurulum aşaması arşiv karmasını doğrular, yeni bir kardeş dizine kurulum yapar, CLI'sını çalıştırır ve ortaya çıkan bağımlılık ağacını kaydeder. Bu sürümün yeniden kullanılması, eksiksiz kurulum makbuzunu doğrular. Çalışan bir sürümü yerinde onarmaz. Yerel bağımlılıklar hedefin işletim sistemine, mimarisine ve Node çalışma zamanına göre derlenmeli ve test edilmelidir; macOS üzerinde dondurulmuş bir çalışma zamanı bir Linux paketi değildir.

Halen uygulama süreçlerinin sahibi olan bir daemon, tam bir düğüm güncellemesi için kontrollü bir yeniden başlatma gerektirir. İlk olarak çalışan ve durdurulan kesin uygulama envanterini, proje önyükleme politikasını, geçerli çerçeve (framework) sürümünü, servis birimini, özel durumu ve çoğaltma kuyruğunu yakalayın. Her uygulama, bağımlılıklarının bağımsız olup olmadığını bildirmeli veya geri döndürülebilir bir çerçeve bağlama (framework-binding) sözleşmesi sağlamalıdır. Bakımdan önce yalıtılmış kopyalar üzerinde hem aday bağlamayı hem de önceki bağlamanın geri yüklenmesini doğrulayın. Geri alma sırasında uygulama sürümlerini, kimlik bilgilerini ve verileri koruyun; yedekten sonra toplanan girdilerin üzerine hiçbir zaman eski bir çoğaltma veritabanını geri yüklemeyin.

Etkinleştirmeden önce Omnitron, adayın yalıtılmış okuyucusu, hizmet veren Node çalıştırılabilir dosyası, ön yükleme (preload) argümanları, çalışma dizini ve özel ortamı ile daha önce çevrimiçi olan uygulamaların diskteki önyükleme (bootstrap) bildirimlerini okur. Başarısız bir okuma, herhangi bir süreç durdurulmadan veya bağımlılık yeniden bağlanmadan önce geçişi reddeder; CLI ve Console aynı yükseltme hatasını alır. Ortam düğümde kalır ve envantere veya kurtarma makbuzlarına yazılmaz. Özdeş önyükleme yolları bir kez kontrol edilir, çevrimdışı uygulamalar içe aktarılmaz ve klasik uygulamalar kendi bağlama ve sağlık sözleşmeleri kapsamında kalır. Okuma işleminin toplam iki dakikalık bir zaman sınırı vardır. Bu işlem yükleyiciyi geçerli uygulama bağlamalarına karşı doğrular; aday bağlamaların yalıtılmış kopyalar üzerinde test edilmesinin yerini almaz.

Bir bildirim okuması her worker modülünü içe aktarmaz. Yalıtılmış veya sabitlenmiş bir uygulama çalışma zamanını değiştirmeden önce, paket karmaları ve yerel eklentilerin yanı sıra eksiksiz fiziksel npm bağımlılık grafiğini de doğrulayın. `process`, `buffer` veya `events` olarak bildirilen bir bağımlılık, Node aynı ada sahip yerleşik bir modüle sahip olsa bile bir npm paketidir; yerleşik modülü ikame eden bir bildirim, karma kontrolünden geçebilirken `process/` gibi bir içe aktarmada başarısız olabilir. Her kaydın doğrulayıcısını ve bağımlılık anlık görüntüsünü yapıtlarıyla birlikte saklayın ve uygulamaları durdurmadan önce eksik anlık görüntüleri reddedin.

Her seferinde tek bir düğümü güncelleyin. Bir sonraki düğüme geçmeden önce, daha önce çalışan her uygulamanın sağlığını, RPC kimlik doğrulamasını ve çoğaltma ilerlemesini doğrulayın. Tek başına çalışan bir daemon bu kontrolü karşılamaz. [Backend devir iş akışı](./backend-handoff.md) yalnızca ayrı olarak hazırlanmış bir yerleşik sahip (resident-owner) geçişinden sonra kullanılabilir hale gelir; normal bir paket yükseltmesi süreç sahipliğini veya sistem hesabını sessizce değiştirmez.

### Sıralı yükseltmeler ve veritabanı değişimi {#rolling-upgrades-and-database-replacement}

Master ve düğümleri birbirinden bağımsız olarak yükseltin. Yeni master sunucular, `committedIds` ve `discardedIds` içeren sürümlendirilmiş bir makbuz ekler; eski düğümler bu fazladan alanı yoksayar. Yeni düğümler eski onayları (acknowledgement) kabul etmeye devam eder ve bunları doğrulanmamış olarak kaydeder. Yalnızca özel bir alıcıya gönderim (push) yapan bir worker'ın, denetleyicisi yükseltilmeden önce kimliği doğrulanmış çekme (authenticated pull) işlemini desteklemesi gerekir. Dağıtımı ilerletmeden önce güncel bir mesh durumu ve yeni bir makbuz olup olmadığını kontrol edin.

Mevcut bekleyen kimlikler SQLite geçişi sırasında değişmeden kalır. Yeni eklenen girdiler, aktarım hattında (wire) kalıcı bir rastgele arabellek dönemi (epoch) ve sıra numarası kullanır. Bu nedenle yeni bir yerel veritabanı, master defterindeki (ledger) önceki veritabanının kimlikleriyle çakışamaz. Başka bir dönemden gelen makbuz reddedilir. Bir veritabanı anlık görüntüsünü geri yüklemek, yeni bir veritabanı oluşturmakla eşdeğer değildir: tüm durumunu birlikte geri yükleyin ve yeniden oynatmayı master ile koordine edin. Tabloları kopyalamayın veya sıra numaralarını elle sıfırlamayın.

SQLite kanıtları, Titan ve Kysera tarafından desteklenen genel Omnitron geçiş (migration) çalıştırıcısını kullanır. Şema değişiklikleri ve geçiş geçmişi birlikte işlenir. Geçiş eklemeli (additive) niteliktedir ve yıkıcı bir otomatik geri alma işlemine sahip değildir. Eski master sunucular yeni düğüm yığınlarını onaylayabilir, ancak makbuzları doğrulanmamış kalır. Bir düğüm dönem nitelikli (epoch-qualified) kimlikler üretmeye başladıktan sonra, ikili dosyasının sürümünü düşürmek açık bir uyumluluk planı gerektirir: daha eski bir üretici sayısal kimliklere geri döner ve bekleyen bir girdiyi farklı bir defter anahtarı altında yeniden gönderebilir. Backend uyumluluk kontrolleri hem master hem de yerel düğüm geçiş kayıt defterlerini kapsar. Master geçişi `014_replication_receipts`, önceki atmalar (discard) güvenilir bir şekilde çıkarılamadığı için geçmiş sonuçları doğrulanmamış olarak işaretler. Tekilleştirme defterinin bir saklama penceresi vardır; sınırsız bir tam olarak bir kez (exactly-once) arşivi değildir.

## Linux sistem güncellemesi teslim etme {#linux-system-delivery}

Kayıtlı bir Linux sunucusu, mevcut servisleri çalışmaya devam ederken
nitelikli bir operatör ve bir sunucu planı alabilir. Teslimatı ve
etkinleştirmeyi ayrı onaylar olarak ele alın. Bir yönetici hesabı kullanın
ve her sunucu için orijinal gelen kutusu kimliklerini, bildirim özetlerini
ve incelemeleri saklayın.

| Aşama | Komut | Saklanacak kanıt |
| --- | --- | --- |
| Sunucuyu belirle | `omnitron fleet rollout delivery-recipient <node>` | Sabitlenmiş yönetici kaydı. Bu komut, düğümle iletişim kurmadan denetleyici kaydını okur. |
| Alıcı arşivini kabul et | `omnitron fleet rollout import-receiver-catalog <directory>` | Orijinal arşivin yerel katalog incelemesi ve bağımsız yeterlilik kanıtı. |
| Alıcıyı bağla | `omnitron fleet rollout import-receiver <binding>` | Seçilen alıcı için yerel gelen kutusu kimliği ve bildirimi. |
| Alıcıyı kur | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` bir özet (digest) döndürür. `install` ve `inspect` bu özeti ve orijinal bildirimi gerektirir. Kurulum, çalışma zamanı seçimini değiştirmez. |
| Operatör veya plan içe aktar | `omnitron fleet rollout delivery-import <binding>` | Her teslimat için ayrı bir yerel gelen kutusu ve bildirim. |
| Girdileri teslim et | `omnitron fleet rollout delivery <operation> <inboxId>` | `review` adımından gelen alıcı özetini saklayın. Bunu `operator` veya `plan` için ve daha sonra `inbox-status` veya `inspect` için kullanın. |
| Geçişi incele | `omnitron fleet rollout system-transition prepare <inboxId>` | **plan** gelen kutusunu, bildirimini, alıcı incelemesini ve yerel seçim revizyonunu kullanın. Onaylamadan önce döndürülen yığınları (stack) ve uygulama ile konteyner sayılarını kontrol edin. |
| Doğrudan geçişi gözlemle | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|status` | İş yüklerini durdurmadan veya `apply` komutunu yeniden oynatmadan, saklanan çalışma zamanı önizlemelerini inceleyin ya da SSH/denetleyici kaybından sonra gözlemi sürdürün. |

Bunlar komut adlarıdır. Gerekli girdiler için sabitlenmiş CLI'ın `--help`
çıktısına bakın. İncelenmiş geçişi yalnızca geçişin `apply` alt komutu
isteyebilir. Hem `apply` hem de `recover`, `--recipient-review` içindeki
alıcı özetine ek olarak `--review` içinde orijinal hazırlık özetini
gerektirir.

Linux systemd üzerinde (birebir `systemd-run` argümanları kullanan systemd 249
dahil) her üç rolün gözetimsiz doğrudan soğuk A→C değişimi için, aday C
`directPairRestartProtocol: 1` duyurduğunda (Node `22.23.4` veya `24.10.0`
üzerinde ardışık iki yerel derleme makbuzu `[A, C]` ile nitelendirilmiş, en az
30 sn boyunca 3 sağlıksız kontrolün ardından otomatik geri almayı prova etmiş)
`xec update deploy <policy>` veya `xec update host-auto <policy>` kullanın.
Servis hesabının seçili CLI'ı için `runuser` üzerinden root yetkisini düşüren
`0700` izinli bir başlatıcı oluşturmak için `xec host-client` kullanın.

**Bir yanıt kaybolursa**, aynı gelen kutusunu koruyun. Alıcı kurulumu için
`receiver inspect` kullanın. Pasif teslimat için `delivery inbox-status`
çıktısını `delivery inspect` ile karşılaştırın. Bir geçiş için, kurtarma
seçeneğini değerlendirmeden önce `system-transition status` / `observe` ile
orijinal örnek ve operatör makbuzlarını kontrol edin. Başka bir apply isteği
göndermek halihazırda devam eden bir geçişi kesintiye uğratabilir.

### Sunucunun devraldığı nokta {#linux-host-operations}

Alıcıda `omnitron service system-delivery`, dosyaları almadan önce kayıtlı uç
noktayı, hesabı ve fiziksel örneği doğrular. `omnitron service system-preview`,
servis hesabı altında saklanan her iki çalışma zamanı önizlemesini okur;
`omnitron service system-transition` (`prepare`, `apply`, `recover`,
`observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`,
`verify-forward`) ise incelenmiş bir systemd çifti geçişini denetler.
Sunucu tarafındaki mutabakat, kesintiye uğramış bir işlemi inceleyebilir.
Harici bir değişim sonrasında ileri başlatma (forward boot), ayrı bir
`review-forward` özeti gerektirir. `omnitron service system-transition-worker`,
geçiş mekanizması tarafından başlatılan gizli bir çalışan sürecidir.
Manuel olarak çağırmayın.

Yeterlilik girdileri, kabul koşulları, replika kapasite politikaları ve
kurtarma prosedürleri için [0.4.46 sunucu yükseltme kılavuzuna](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-UPGRADES.md),
[dağıtım kılavuzuna](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/DEPLOYMENT.md) ve
[küme kapasitesi kılavuzuna](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/CLUSTER-CAPACITY.md)
bakın.

### Küme kapasitesi ve aşamalı kabul {#cluster-capacity-and-rolling-admission}

Gerekli replikaları (en yüksek bağlantı sayısı, saniyedeki en yüksek istek
sayısı ve güvenlik payından hesaplanan `serving + reserveNodes`) ve isteğe
bağlı minimum sunucu maliyetini hesaplamak için `omnitron.config.ts`
dosyasındaki bir yığında isteğe bağlı `capacity` (`StackCapacity`) alanını
bildirin. Aşamalı küme dağıtımları, geriye `required - 1` adetten daha az
diğer hazır sunucu (`<= 30s` eski gözlemlere sahip) kalırsa otomatik olarak
duraklatılır; taşıma sahibine ve ardından doğrulanmış boş veya durdurulmuş
yuvalara öncelik verir ve düğüm bazlı seçimden önce yığın genelindeki Redis
veritabanı tahsisini sabitler. Eklemeleri
`omnitron topology capacity <project> <stack> [--draft]` ile inceleyin ve
hazırlayın.

## Çok bölgeli desenler {#multi-region-patterns}

Her bağımsız bölge için ayrı bir küme kimliği ve yetki veritabanı kullanın.
Bölgeler arası tek bir kontrol düzlemi, her katılımcının kira süresi bütçesi
içinde aynı yazılabilir birincil sunucuya ulaşmasını gerektirir. Bağımsız
olarak yönetilen düğümler, bir kümeye kaydolmadan filo envanterini ve
çoğaltmayı kullanabilir.

## Bağlantı kaybı ve veritabanı yük devri {#connectivity-loss-and-database-failover}

Ağdan ayrılmış bir denetleyici, yenileme başarısız olduğunda veya yerel son
süre dolduğunda kullanılabilir yetkisini kaybeder. Yetkili birincil sunucuyu
okuyamayan bir çalışan (worker), yeni bir durdurma etkisini reddeder. Okunabilir
bir yedek (standby), durdurma yetkisi veremez. Bir veritabanı kurtarmasının
ardından, geri yüklenen kira geçmişini alıcılar tarafından kabul edilen
dönemlerle (epoch) karşılaştırın. Aynı dönemde daha eski bir dönem veya
çakışan bir somutlaşma (incarnation) mutabakat gerektirir. Kısmi bir işlemi
yeniden denemeden önce mevcut uygulama sahiplerini koruyun ve düğüm
makbuzlarını inceleyin.

## İşlemler {#operations}

| Amaç | Komut |
| ---- | ----- |
| Küme durumunu kontrol et | `omnitron cluster status` |
| Mevcut liderliği bırak (yönetici) | `omnitron cluster step-down` |
| Bir düğüm kaydet | `omnitron node add --name N --host H ...` |
| Tüm düğümleri kontrol et | `omnitron node check` |
| Filo üyelerini ve bekletmeleri listele | `omnitron fleet list` |
| Yerleştirme bekletmesi (boşaltma) uygula | `omnitron fleet drain <member-id> [--apply]` |
| Boşaltılmış bir üyeyi devam ettir | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| Çevrimdışı boşaltılmış bir üyeyi serbest bırak (yönetici) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Düğüm bazlı bağlantı kontrolü | `omnitron node check <id>` |
| Uyarı teslimatı tatbikatı | `omnitron node alert-drill <node> [--reconnect]` |
| Çalışan metriklerini mutabık kıl | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Filo durumu | `omnitron fleet status` |
| Filo sağlığı | `omnitron fleet health` |
| Filo metrikleri | `omnitron fleet metrics` |

## Kaçınılması gereken desenler {#anti-patterns}

- **Gözlemlenen bir lideri daha sonraki bir etki için yetkilendirme olarak
  ele almak.** Veritabanı işleminde veya uzak alıcıda geçerli bir dönem
  (epoch) zorunlu kılın.
- **Tek bir koordinasyon ad alanındaki denetleyiciler için bağımsız
  veritabanları kullanmak.** Tüm adaylar, kurtarma süreci dönemleri koruyan
  tek bir yazılabilir yetki veritabanı kullanmalıdır.
- **Eski eşler arası oylamayı PostgreSQL kiralarıyla karıştırmak.**
  Koordineli işleri kabul etmeden önce tüm etkin katılımcıları incelenmiş bir
  plan üzerinden geçirin.
- **Süresi dolmuş kira satırlarını silmek.** Bu işlem çitleme (fencing)
  dönemlerini sıfırlar; geçmişini silmeden sahipliği serbest bırakın.
- **Sınırsız havuz/kilit beklemeleri.** Sonlu havuz edinme son süreleri
  yapılandırın; kira işlemleri zaten SQL ifadelerini ve kilit beklemelerini
  sınırlar.
- **`OmnitronSync` bileşenini düşük gecikmeli RPC olarak ele almak.** Bu,
  nominal 15 sn'lik ana düğüm çekme döngüsüne sahip toplu çoğaltmadır. Gerçek
  zamanlı daemon'lar arası koordinasyon için ilgili servise doğrudan RPC
  kullanın.
- **Bir ikincil düğümün (slave) `data/daemon-state.db` dosyasını düzenleyip
  yayılmasını beklemek.** İkincil düğümler ana yapılandırmanın alt
  akışındadır. Düzenlemeler bir sonraki senkronizasyonda üzerine yazılır.

## Ayrıca bakınız {#see-also}

- [Mimari](./architecture.md#cluster-subsystem) — kümenin
  konumlandığı yer
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Servisler referansı](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — küme yapılandırma alanları
