---
sidebar_position: 9
id: "tr/omnitron/cluster"
slug: "/tr/docs/omnitron/cluster"
title: "Küme + Filo"
description: "Çok düğümlü Omnitron — lider seçimi, durum çoğaltma, filo operasyonları."
locale: "tr"
canonicalId: "omnitron/cluster"
canonicalSha256: "f98991fae5b2aa71"
---

# Küme + filo {#cluster-fleet}

Omnitron'u birden fazla düğümde çalıştırdığınızda, bunları iki alt sistem koordine eder: **küme** (lider seçimi, kontrol düzlemi tutarlılığı) ve **filo** (düğüm envanteri, düğümler arası sorgular).

Bu sayfa her ikisini de kapsar. Tek düğümlü operatörler bu bölümü atlayabilir — `cluster.enabled: true` ayarlanmadan veya filo düğümleri kaydedilmeden bunların hiçbiri çalışmaz.

`apps/omnitron/src/cluster/` ve `apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts` kaynak kodlarına göre doğrulanmıştır.

Owner, guardian, düğüm topolojisi ve Console terminolojisine görsel bir giriş için [mimari rehberi](./architecture.md) ile başlayın.

## İki rol, iki katman {#two-roles-two-layers}

| Katman | Kavram | Servis kimliği |
| ------ | ------ | -------------- |
| Küme | Küçük bir daemon kümesi arasında lider / takipçi | `OmnitronCluster` |
| Filo | Düğüm envanteri, düğümler arası filo operasyonları | `OmnitronFleet`, `OmnitronNodes` |
| Durum eşitleme | Daemon'dan daemon'a toplu çoğaltma | `OmnitronSync` |

`role: master` rolündeki bir daemon kontrol düzlemidir. `role: slave` rolündeki bir daemon otonom olarak çalışır ve `OmnitronSync` üzerinden master ile geri eşitleme yapar. İsteğe bağlı küme koordinasyonu, mevcut veritabanı kira (lease) sahibini `OmnitronCluster` aracılığıyla gözlemler; uygulama sahipliğini otomatik olarak devretmez.

## Ne zaman hangisi kullanılmalı {#when-to-use-what}

| Kurulum | Kullanım |
| ------- | -------- |
| Tek makine, HA gerekmiyor | Hiçbiri — varsayılan `role: master`, küme yok |
| Birden fazla makine, lider kavramı yok (her daemon bağımsız) | Filo — düğümleri kaydedin, aralarında sorgu yapın |
| Paylaşılan bir otorite gözlemi gerektiren birden fazla denetleyici | İsteğe bağlı PostgreSQL kira koordinasyonu; harici etkiler yine alıcı çitlemesi (recipient fencing) gerektirir |
| Merkezi bir master ile eşitleme yapan otonom uçlara sahip çoklu bölge | Filo + master-slave rol deseni (küme gerekmez) |

## PostgreSQL yetkili koordinasyon {#postgresql-authoritative-coordination}

`LeaderElection` artık isteğe bağlı `@omnitron-dev/titan-database/coordination` sağlayıcısını kullanır. `titan_database_leases` tablosundaki bir satır; denetleyici kimliğini, her süreç yaşam döngüsü için yeni bir enkarnasyonu (incarnation), kalıcı bir ondalık dönemi (epoch) ve PostgreSQL tarafından ölçülen sona erme süresini kaydeder. `016_cluster_lease` migrasyonu bu tabloyu Omnitron'un migrasyon cephesi (facade) üzerinden oluşturur. Sağlayıcı başlangıç sırasında tablo oluşturmaz.

Bu, önceki eşler arası seçim (peer-election) uygulamasının yerini alır. `requestVote` ve `leaderHeartbeat` artık RPC metotları değildir. Uzaktaki bir çağrıcı kendini lider ilan edemez, bir dönemi (term) değiştiremez veya seçimleri bastıramaz. Kalan tüm küme RPC metotları kimliği doğrulanmış yetki gerektirir.

Edinme ve yenileme işlemleri eşzamanlı (senkron) olarak commit edilir. Adaylar aynı veritabanı satırı üzerinden sıraya girer; bir kiranın serbest bırakılması dönemi (epoch) silmek yerine korur. Yeni bir sahip daha yüksek bir dönem alır. Süresi dolmuş bir tahsis yenilenemez ve eski bir sahip halefinin kirasını serbest bırakamaz. Ondalık dizeler, JavaScript'in güvenli tam sayı aralığının üzerindeki dönemleri korur.

PostgreSQL; [çakışma duyarlı ekleme](https://www.postgresql.org/docs/current/sql-insert.html), [satır kilitleme](https://www.postgresql.org/docs/current/explicit-locking.html) ve [veritabanı saatini](https://www.postgresql.org/docs/current/functions-datetime.html) sağlar. Tüm adaylar aynı yazılabilir veritabanını kullanmalıdır. Veritabanının kurtarma/yük devretme (recovery/failover) politikası commit edilmiş dönemleri korumalıdır. Bu, bağımsız bir Raft çoğunluğu (quorum) veya çoğaltılmış bir Omnitron komut günlüğü değil, veritabanı destekli bir koordinasyondur.

### Yetki ve etki çitlemesi {#authority-and-effect-fencing}

Bir worker, yönetilen bir yığın (stack) durdurma işlemini yalnızca denetleyicinin Ed25519 imzasını doğruladıktan ve yazılabilir PostgreSQL birincil (primary) sunucusundaki mevcut kirayı okuduktan sonra kabul eder. İmzalı plan; kayıtlı küme ve düğümü, kaynak proje ve yığını, owner revizyonunu, uygulama nesillerini (generations), değişmez konteyner kimliklerini ve sona erme süresini birbirine bağlar. Worker, kabul edilen en yüksek dönemi (epoch) kalıcı durumunda saklar. Uygulama kapatma, altyapı emekliye ayırma ve konteyner kaldırma adımları arasında yetkiyi yeniden kontrol eder. Kaybedilen bir kira kısmi bir durdurmaya yol açabilir. Devam etmeden önce düğüm bazındaki sonucu inceleyin ve mevcut liderden yeni bir plan alın. Devirden önce kabul edilen iş tamamlanabilir. Erişilemeyen bir düğüm doğrulanmamış durumda kalır.

Aynı PostgreSQL işlemi içindeki etkiler için `PostgresLeaseStore.withLease` kullanın. Alıcı protokolü `stack.stop` ve `stack.resume-installed` işlemlerini destekler. Kurtarma işlemi; son düğüm durdurmasını, uygulama nesillerini, tutulan sürümü, başlatma yapılandırmasını ve yerleşimi yeni bir imzalı operasyona bağlar. Her düğüm, owner'ını açmadan önce ve her başlatmayı göndermeden önce canlı kirayı kontrol eder. Halihazırda kabul edilmiş bir başlatma, liderlik devri sırasında tamamlanabilir. Sonraki başlatmalar güncel yetki gerektirir. Bir kurtarma planının beş dakikalık bir kabul penceresi vardır. Yeni dağıtımlar ve altyapı sağlama (provisioning) ayrı alıcı bağdaştırıcıları gerektirir. Bkz. [Yüklü uygulamaları sürdür](./projects.md#resume-installed-applications). Durumlu yük devretme (stateful failover) ek olarak veri servisi tarafından uygulanan bir çit (fence) gerektirir. Bkz. [teslimat kapıları](./release-readiness.md).

Denetleyici, ana bilgisayar askıya almalarına (host suspension) karşı monotonik zaman ve duvar saati sona erme koruması kullanarak yerel güncelliği veritabanı isteğinden **önce** sınırlar. Gecikmiş bir yanıt yeni bir tam yaşam süresi başlatamaz. Veritabanı hatası, kaybedilen yenileme veya süresi dolmuş onay, denetleyiciyi takipçi konumuna düşürür. Bekleyen istekler, kapatma veya operatör tarafından istenen bir görevden çekilme (step-down) sonrasında onu yeniden canlandıramaz.

### Denetleyici veya worker kaydetme {#enroll-a-controller-or-worker}

Omnitron `016_cluster_lease` migrasyonunu paylaşılan yetki veritabanına uygulayın. Daemon servis ortamını `OMNITRON_CLUSTER_DATABASE_URL` ile yapılandırın. Denetleyicilere `titan_database_leases` üzerinde `SELECT`, `INSERT` ve `UPDATE` yetkisi verin. Worker'lar yalnızca `SELECT` yetkisine ihtiyaç duyar. Uzak bağlantılar `sslmode=verify-full` gerektirir. Onaylanmış kira yazmalarını koruyan bir veritabanı yük devretme politikası kullanın.

Örneğin özel `$OMNITRON_HOME/config.json` dosyasında aşağıdaki alanları ayarlayın. Katılımcılar arasında aynı küme kimliğini ve kurulum başına benzersiz, kararlı bir alıcı kimliği kullanın. Yığın topolojisinde her hedefin eşleşen `nodeId` değerini sabitleyin. Bir düğümün adresi, tahsisi kabul eden kimlikten bağımsız olarak değişebilir.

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

İki zamanlama alanı isteğe bağlıdır. Her kira en az üç heartbeat aralığını kapsamalıdır. Denetleyiciler ayrıca seçim için yerel bir filo kimliğine ihtiyaç duyar. Bir worker'ın kalıcı kaydı, yeniden başlatmada eksik bir yapılandırmayı veya farklı bir kimliği reddeder. Sıradan tek denetleyicili filolar varsayılan devre dışı (disabled) modu kullanabilir.

## `OmnitronCluster` RPC servisi {#omnitroncluster-rpc-service}

| Metot | Yetki | Etki |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin veya kontrol düzlemi servisi | Koordinasyon, yetki nedeni, dönem (epoch), gözlemlenen lider ve kira güncelliği |
| `stepDown()` | administrator | Yerel olarak rütbe düşür, bu dönemi serbest bırak ve yeniden yarışmadan önce bir kira aralığı bekle |
| `isLeader()` | viewer/operator/admin veya kontrol düzlemi servisi | Bu denetleyicinin şu anda onaylanmış güncel bir tahsise sahip olup olmadığı |

```bash
omnitron cluster status
omnitron cluster step-down
```

Durum çıktısı; `coordination: 'postgres-lease'`, `authority`, `reason`, `leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` alanlarını ve bu arka uç tarafından desteklenen alıcı operasyonlarını `fencedOperations` içinde içerir. Otomasyonda `omnitron --json cluster status` komutunu kullanın. `participant`; denetleyiciyi, kayıtlı worker'ı ve bağımsız daemon'ı ayırt eder. Worker'lar kayıtlı kimliklerini bildirir. Tanılama servisi olmayan eski bir eş (legacy peer), bilinmeyen katılım durumu ve sıfır olmayan bir CLI çıkış kodu döndürür. Kurtarma ön kontrolü (preflight), süreç sahibinin yeteneklerini ve korunan kanıtları ayrı ayrı denetler. `term`, ondalık bir dönem (epoch) dizesidir veya herhangi bir yetki gözlemlenmediğinde `null` değerini alır. Süresi dolmuş bir gözlemde `leaderId` bulunmaz. Eski `votedFor` alanı kaldırılmıştır. CLI, Console'un düğüm tanılamalarına döndürülen yetki ve nedenlerin aynısını raporlar.

Bir kira serbest bırakma işlemi onaylanamazsa, görevden çekilme (step-down) başarısızlık bildirir; yerel denetleyici rütbesi düşürülmüş olarak kalır ve veritabanı kirası normal şekilde sona erer. Başka bir denetleyicinin devraldığını hiçbir zaman iddia etmez. Süreç kapatma işlemi de yetkiyi serbest bırakmadan önce bekleyen edinme/yenileme sonuçlarını geçersiz kılar.

### Yükseltme sınırı {#upgrade-boundary}

Bir arka ucu değiştirmeden önce eklemeli şema genişletmesini hazırlayın ve doğrulanmış bir geri alma (rollback) yapısını saklayın. Mevcut master/slave süreçlerinin küme koordinasyonunun etkinleştirilmesine ihtiyacı yoktur. Etkinleştirilmiş bir kontrol düzleminde eski eşler arası seçim denetleyicileri ile kira denetleyicilerini karıştırmayın: yeni koordinasyon modunu kabul etmeden önce tüm katılımcılarda eski seçimi devre dışı bırakın. Bu değişiklik tek başına ne çalışan iş yüklerini devreder ne de durumlu bir yük devretmenin güvenli olduğunu kanıtlar.

## Yapılandırma eşitlemesi — `ConfigSyncService` {#config-sync--configsyncservice}

Daemon, bir denetleyicide küme başlatması başarılı olduğunda bir yapılandırma hash izleyicisi oluşturur. İzleyici, karşılaştırma ve eşitleme yardımcıları sunar. Ekosistem dosyalarının denetleyiciler arasında otomatik dağıtımı daemon başlangıcına bağlı değildir. İncelenmiş bildirimleri her denetleyicide bağımsız olarak sağlayın.

## `OmnitronFleet` RPC servisi — düğüm envanteri {#omnitronfleet-rpc-service--node-inventory}

Kümelerden ayrıdır. Bir filo, kayıtlı düğümlerden oluşan herhangi bir kümedir; lider seçimine ihtiyaç duymazlar.

| Metot | Yetki | Etki |
| ----- | ----- | ---- |
| `listNodes()` | viewer | Kayıtlı tüm filo düğümleri |
| `getNode({nodeId})` | viewer | Kimliğe göre tek bir düğüm |
| `getSummary()` | viewer | Toplu sağlık durumu, sayılar |
| `registerNode(registration)` | operator | Filoya bir düğüm ekle |
| `removeNode({nodeId})` | operator | Kaldır |
| `setRole({nodeId, role})` | operator | Yükselt / rütbe düşür |
| `drainNode({nodeId})` | operator | Bir uç nokta yerleşim bekletmesi uygula (`{ success, drainRevision }`); çalışan süreçler açık kalır |
| `resumeNode({nodeId, drainRevision})` | operator | Düğüm heartbeat'i güncel olduğunda (`<= 30s`) ve `drainRevision` eşleştiğinde yerleşim bekletmesini kaldır |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | Çevrimdışı bir düğümdeki yerleşim bekletmesini kaldır ve düğümü çevrimdışı olarak işaretle |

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

`FleetSummary` ayrıca çevrimiçi/çevrimdışı sayılarının yanında `drainingNodes` bilgisini de raporlar. Boşaltma (draining), tam olarak o uç noktaya (`host` büyük/küçük harfe duyarsız + `port`) bir kabul bekletmesi uygular; böylece yeni yerleşimler bu düğümü atlarken çalışan iş yükleri açıkça taşınana veya durdurulana kadar çevrimiçi kalır.

### Filo canlılığı {#fleet-liveness}

Master zamanlayıcı kendi kayıtlı satırını yapılandırılmış sağlık kontrolü aralığında günceller. Uzak sağlık ve bağlantı bilgileri, kayıtlı düğümlere yapılan kontrollerden ve kimliği doğrulanmış ağ (mesh) gözlemlerinden gelir. Bir çağrıcı, kimliğini vererek rastgele bir düğümün canlılığını güncelleyemez.

Filonun çevrimdışı algılama eşiği `DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs` (`90_000 ms` varsayılan) tarafından belirlenir.

## `OmnitronNodes` — genişletilmiş düğüm yönetimi {#omnitronnodes--extended-node-management}

Filo servisi canlı kayıt defterini tutar; `OmnitronNodes` ise **kayıtlı envanteri** (bildirilen düğümler, SSH kimlik bilgileri, sağlık geçmişi) tutar. Birbirleriyle örtüşseler de farklı amaçlara hizmet ederler.

Temel metot kategorileri:

- **Envanter**: `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode`.
- **Bağlantı**: `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck`.
- **Geçmiş**: `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries`.
- **SSH**: `listSshKeys`.
- **Kontrol yapılandırması**: `getCheckConfig`, `setCheckConfig` (ping/SSH/omnitron zaman aşımları).

### Çalışma süresi çubukları {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})`, zaman dilimlerine ayrılmış geçmiş sağlık verilerini döndürür. Web uygulaması bunu yeşil/sarı/kırmızı kullanılabilirlik çubukları için kullanır.

| Parametre | Varsayılan (RPC metodu) |
| --------- | ----------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (dilim başına 5 dk) |

Her dilim, ping / omnitron çalışma süresini `0.0–1.0` arası bir yüzde olarak raporlar. (Daemon'ın sağlık izleme worker'ı daha uzun bir saklama penceresi tutar — `retentionDays: 90`, `uptimeIntervalMs: 86_400_000` — ancak bunlar bu metodun varsayılan pencerelemesini değil, kontrol depolamasını yönetir.)

## Durum senkronizasyonu — `OmnitronSync` servisi {#state-sync--omnitronsync-service}

Master-slave replikasyon mekanizmasıdır. Slave düğümler metrikleri, günlükleri, izleri (traces) ve uyarı olaylarını yerel olarak toplar. Master, kimliği doğrulanmış Netron bağlantısı üzerinden her 15 saniyede bir yığınları çeker, bunları işler ve ardından kabul edilen, yinelenen veya açıkça atılan kimlikleri (ID) onaylar. Başarısız kayıtlar bekleyen durumda kalır.

| Yöntem | Etki |
| ------ | ------ |
| `drainBuffer({limit?})` | Slave tarafı: periyodik senkronizasyonu beklemeden bekleyen verileri çeker |
| `ackDrained({ids, receipt?})` | Kimlikleri atomik olarak serbest bırakır ve işlendi (committed), atıldı (discarded) veya doğrulanmadı (unverified) sonuçlarını kaydeder |
| `getSyncStatus()` | Ölçülen kuyruk bayt/yaş bilgisi, kalıcı alındı geçmişi, kesintisiz ilerleme ve kaydedilen kayıplar |

Saklanan geçmiş için [denetleyici uzlaştırması](#reconcile-historical-metric-receipts) üzerinden `readUnverifiedMetrics` ve `acknowledgeReconciliation` kullanın. Yalnızca makineye yönelik `issueAlertDrill` ve `inspectAlertDrill` yöntemleri, [uyarı iletim tatbikatının](./observability.md#alert-drill) worker tarafını sağlar.

### Bağlantı kimlik bilgileri {#connection-credentials}

Kayıtlı düğümler için denetleyici her zaman daemon'a bir Xec SSH tüneli açar ve taşıyıcı belirtecini (bearer token) yalnızca sayısal loopback dinleyicisine sunar. Tek başına erişilebilir bir genel TCP bağlantı noktası yalnızca canlılık yoklamasına (liveness probe) izin verir. Yerleşik mesh çeviricisi her düğüm için beş dakikalık bir `service_role` kimlik bilgisi üretir. Bu kimlik bilgisini, eş zamanlı çağrıları ve heartbeat okumalarını birleştirerek süresi dolmadan 30 saniye önce aynı Netron eşinde yeniler. SSH tüneli ve çalışan işlemler yerinde kalır. Düğüm, her çağrıda imzalanmış kimliği ve geçerlilik süresini bağımsız olarak denetler.

Kimlik bilgisi yenileme işleminin on saniyelik bir zaman sınırı vardır. Başarısızlık, bekleyen işlemin gönderilmesini engeller ve yeni bir kimlik bilgisiyle yeniden bağlanır; uygulama mutasyonunu yeniden oynatmaz. Reddedilen bir imza, önbelleğe alınmış düğüm imzalama sırrını temizlerken, aktarım zaman aşımı sırrın yanlış olduğunu iddia etmez. Mesh durumu, kimlik bilgisi materyali olmaksızın `credentialExpiresAt`, `credentialRefreshedAt` ve `lastCredentialError` alanlarını sunar. CLI ve Console, süresi dolmuş bir kimliği sağlıklı bir kimliği doğrulanmış bağlantıdan ayırt eder.

Çağrı başına belirteç geçerlilik süresini devreye alırken düğümlerden önce master'ı güncelleyin: eski master'lar kabul edilmiş bir eşin kimliğini yenileyemez. Özel bir çevirici `refreshCredential` ve `expiresAt` sağlayabilir; yenilenemeyen kimlik bilgileri süre dolduktan sonra yeni bir bağlantı gerektirir. Kimliği doğrulanmamış düz bir bağlantı canlılığı yoklayabilir ancak replikasyon yapamaz.

Mesh kimlik doğrulaması, uzak daemon'ın sonlu bir geçerlilik süresine sahip bir `service_role` sorumlusunu (principal) doğrulamasını gerektirir. Ping erişilebilirliği kanıtlar. Kabul için bir sürüm numarası okuma, giden kutusunu (outbox) yoklama ve komut gönderme işlemlerinin tümü kimliği doğrulanmış bir eş gerektirir. Aynı daemon adresini işaret eden birden fazla kayıtlı düğüm kimliği, kayıt belirsizliği giderilene kadar bu adresi denetim için kullanılamaz durumda bırakır.

Yığın (stack) dağıtımları, mesh ile aynı kayıtlı daemon ana bilgisayarını, bağlantı noktasını ve isteğe bağlı düğüm kimliğini kullanır. Bir kayıt defteri (registry) veya güven deposu (trust-store) hatası, SSH gönderiminden önce dağıtımı durdurur.

SSH önyüklemesi için, gözlemlenen ana bilgisayar parmak izini onaylamadan önce bağımsız olarak güvenilen bir kopyayla karşılaştırın. Otomasyon; tam ana bilgisayar, SSH bağlantı noktası ve kullanıcı için kayıtlı sabitlemeyi (pin) kullanır. Sabitleme yoksa Xec, denetleyici hesabının `known_hosts` dosyasında eşleşen mevcut bir girdi gerektirir. Yeni bir makinenin kimlik bilgilerini alabilmesi için açık bir güven kararına ihtiyacı vardır. [Bir ana bilgisayar anahtarını inceleyin ve onaylayın.](./terminal.md#verify-the-host-before-connecting)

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
- Slave düğümler, etkinleştirilmiş veri kategorilerini `synchronous=FULL` ayarlı yerel SQLite WAL içinde tamponlar. Yapılandırılan bayt bütçesi, teslim edilmemiş en eski kayıtları çıkarabilir; bu kayıplar kaydedilir.
- Master çekme işlemi kimliği doğrulanmış yeniden bağlanmanın ardından devam eder; başarısız kayıtlar tamponda kalır.
- Bağlantı yeniden denemeleri üstel geri çekilme (exponential backoff) kullanır; uygulama süreçleri bağımsız olarak çalışmaya devam eder.
- İdempotent yığınlar — yeniden denemek güvenlidir.
- Çakışma çözümü: yapılandırma için master zaman damgası kazanır; slave verisi yalnızca eklenebilir (append-only) yapıdadır.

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

Master çevrimdışıysa, slave uygulamaları bağımsız olarak çalışmaya devam eder. Replikasyon, yapılandırılan tampon bütçesine kadar verileri saklar. Master geri döndüğünde, bekleyen veriler sonraki taramalarda boşaltılır; durum bilgisi ayrıca olası kayıpların kanıtını da korur.

### Bağlantıyı, birikmiş işi ve teslimatı ayrı ayrı okuma {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` ve Console düğüm ayrıntıları, tarayıcı dostu `@omnitron-dev/omnitron/sync-reading` giriş noktası üzerinden aynı yorumlamayı kullanır:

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

Bağlı bir RPC kanalı replikasyonu değil, erişilebilirliği kanıtlar. Master'ın ilerleme bildirmesinden önce güncel bir durum bilgisi gerekir. Boş bir kuyruk boşaltılmıştır (drained); genç bir kuyrukla birlikte yakın tarihli bir onay yetiştiğini (keeping up) gösterir. Eski bekleyen veriler arayı kapatıyor (catching up) demektir ve yakın tarihli bir onayı olmayan kuyruk geride kalmıştır (behind). Süreler kaynak düğümde ölçülür, böylece ana bilgisayar saat sapması yapay gecikme oluşturmaz.

Yeni düğümler tam UTF-8 yük baytlarını bildirir. `bufferSize` bekleyen yükleri kapsar; `retainedBufferSize` ise saklama süresini bekleyen serbest bırakılmış kayıtları da içerir. Bunların hiçbiri SQLite'ın, dizinlerinin veya WAL'ın dosya sistemi boyutu değildir. İşlemsel (transactional) tetikleyicilerle sürdürülen bir tekil (singleton) kayıt ve dizinli aramalar, her yoklamada tüm kuyruğu taramadan durum bilgisini sağlar. Eski şemalar ölçüme dayalı bir geri dönüş yöntemi kullanır.

İsteğe bağlı `evidence` nesnesi daemon değişiminde ve normal saklama süreçlerinde varlığını korur:

| Alan | Anlam |
| ---- | ----- |
| `epoch`, `since`, `firstTrackedId` | Kaydedilen geçmişin kapsamı; daha önceki veriler için garanti çıkarılmaz |
| `producedThrough` | Bu tamponda üretilen en yüksek yerel sıra numarası |
| `releasedThrough` | Artık beklemeyen kesintisiz sıra numarası; atılanları veya çıkarılanları içerebilir |
| `committedThrough` | `firstTrackedId` değerinden itibaren kesintisiz kalıcı yük alındıları; bekleyen, doğrulanmamış veya kayıp bir kayıtta durur |
| `committedRows` | İlk veritabanı işlemesiyle veya sonraki yüke bağlı uzlaştırmayla onaylanan kayıtlar |
| `discardedRows` | Reddetme kaydedildikten sonra serbest bırakılan, kalıcı olarak reddedilmiş kayıtlar |
| `unverifiedRows` | Kalıcı yük kanıtı olmadan serbest bırakılmış kayıtlar |
| `evictedRows` | Yerel tampon sınırları nedeniyle kaldırılan teslim edilmemiş kayıtlar |
| `lastCommittedAt`, `lastLossAt` | Onaylanan işlemeler ve bilinen kayıplar için kalıcı zaman damgaları |
| `reconciliation` | Sonraki `verifiedRows`, `restoredRows`, `lastReconciledAt` ve kanıt kapsamı (`master` veya `source`) |

Sıfır `unverifiedRows` sayısı, `firstTrackedId` değerinden başlayarak bu kaydedilmiş dönemi (epoch) kapsar. Daha eski tamponlanmış satırların `syncOutcome = NULL` değeri olabilir, çünkü alıcıları alındı muhasebesinden önceki döneme aittir. Bu eksiklik ne kalıcılığı ne de kaybı kanıtlar; bu satırlar söz konusu uzlaştırma sınırının dışındadır ve sessizce onaylanmaz.

Bu sıra alanları tamsayı hassasiyetini korumak için dizge (string) türündedir. İzlenen ilk kayıttan önceki sınır, henüz kesintisiz bir alındının kanıtlanmadığı anlamına gelir. Sayaçlar belirtilen izleme dönemi için geçerlidir. Kayıplar kuyruk boşaldığında bile görünür kalır; yeniden başlatma veya saklama geçişi bunları silmemelidir.

Master, her alındının sonucunu verisiyle aynı işlem (transaction) içinde kalıcı hale getirir. Kaybolan bir yanıt ve yinelenen bir yığın bu sonucu korur: önceki bir atma işlemi hiçbir zaman işlenmiş bir kopyaya dönüşmez. Bir atma kaydının yazılması başarısız olursa, kaynak bu kaydı bekleyen durumda tutar. `015_persistent_metrics` geçişinden (migration) başlayarak metrikler aynı işlem içinde Titan'ın PostgreSQL bağdaştırıcısı üzerinden yazılır. Dolayısıyla başarılı alındılar hem yükün hem de defter kaydının işlendiğini kanıtlar. Orijinal ölçüm zaman damgası ve kimliği doğrulanmış kaynak düğüm korunur.

Güncellenmiş slave daemon'larında Titan'ın SQLite bağdaştırıcısı, grafik geçmişini ve replikasyon giden kutusunu tek bir işlemde yazar. Başarısız bir giden kutusu yazımı her ikisini de geri alır; aynı örnek kimlikleriyle yapılan yeniden denemeler kuyruğa kopya eklemez. Bu, geciken örnekleri atlayabilen yoklama filigranının (polling watermark) yerini alır. Grafik saklama politikası teslim edilmemiş giden kutusu kayıtlarını hiçbir zaman silmez.

Geçmişe ait `unverifiedRows` kayıtları bir yükseltme ile otomatik olarak yükseltilmez. Eski bir bellek içi hedef, değerleri orijinal örneklerini kalıcı hale getirmeden almış olabilir. Eski düğümler yeni kalıcı alındıları hemen alabilir, ancak atomik yerel giden kutusunu kazanmak için kendi arka uç güncellemelerine ihtiyaç duyar. Tampon sınırları ve bilinen kayıp sayaçları uygulanmaya devam eder; bkz. [metrik kalıcılığı tanılaması](./observability.md#metric-persistence-and-confirmation).

### Geçmiş metrik alındılarını uzlaştırma {#reconcile-historical-metric-receipts}

Saklanan ve serbest bırakılmış metrik kayıtlarını incelemek için `omnitron --json node reconcile <node>` komutunu kullanın. Tanımlanan geçmişi onarmak amaçlandığında `--restore` ekleyin. Sayfalar kayıt ve bayt sayısıyla sınırlandırılır, kaynak dönemini/sınırını sabitler ve bir keyset imleci (cursor) döndürür. Normal toplama ve replikasyon bağımsız olarak devam eder.

Bir örnek yalnızca metrik adı, uygulaması, kaynak düğümü, etiketleri, orijinal zaman damgası ve değeri eşleştiğinde eşleşir. Yeniden örneklenmiş (resampled) grafikler birebir kaynak örnekler değildir. Bir kimliği farklı içerikle yeniden kullanmak işlemi başarısız kılar. Eksik geçmiş, normal veri alımıyla aynı kararlı örnek kimliği ve Titan PostgreSQL bağdaştırıcısı kullanılarak geri yüklenir. Eski bir noktayı geri yüklemek en son gösterge (gauge) değerinin yerini almaz.

Master'ın `sync_reconciliations` günlüğü yeni bir `present` veya `restored` kanıtı, yük karması (hash), örnek kimliği, kaynak dönemi, orijinal defter sonucu, alındı kimliği ve doğrulama zamanını kaydeder. Geri yüklenen örnekler, kanıtlar ve özet sayaçları birlikte işlenir. Orijinal `sync_ingested` iddiası korunur: bugünkü bir onarım, eski alıcının veriyi ilk teslimat anında işlediğini kanıtlamaz.

Kaynakta kanıt, hâlâ saklanan değişmez yük ve dönemle eşleşmelidir. Günlüğü, `unverifiedRows` değerinin azaltılması ve `committedRows` değerinin artırılması tek bir SQLite WAL/FULL işleminde işlenir. Onaylama, kaynak anlık görüntüsünü okumadan önce SQLite yazıcısını ayırır; böylece eş zamanlı canlı veri alımı ertelenmiş bir okumadan yazmaya yükseltmeyi geçersiz kılamaz. Orijinal `syncOutcome` ve `syncedAt` değerleri değişmez. Yinelenen sayfalar ve kaybolan yanıtlar bir kaydı iki kez sayamaz veya geri yükleyemez. Başarısızlık sonrasında aynı imleci yeniden deneyin; kuyruk sıfırlaması veya veritabanı geri yüklemesi gerekmez. Diğer kategoriler, budanmış yükler, reddedilen kayıtlar, çakışan içerikler ve başka bir dönem bu metrik kurtarma yoluyla onaylanamaz.

İsteğe bağlı günlük, Titan/Kysera üzerinden herkese açık Omnitron geçiş çalıştırıcısını (migration runner) kullanarak kendi sağlama toplamlı `sync_reconciliation_migrations` geçmişine sahiptir. İki tablo ekler ve çekirdek kayıt defterini değiştirilmeden bırakır. Aynı kodla derlenmiş, incelenmiş bir worker, uygulama sahipliğini veya servis birimlerini değiştirmeden çalışan daemon'ının yanında daha eski bir düğümü uzlaştırabilir. Worker'ı sabitleyip doğrulayın, düğümün mevcut yerel bağımlılıklarını kullanın ve veritabanını önce eski çalışma zamanıyla yeniden açmayı test edin. Normal CLI, RPC kullanır ve hiçbir zaman örtük olarak bir worker yüklemez.

Geri yükleme `monitoring.metrics.historyMaxAge` ayarına uyar; saklama süresinden sonra eksik olan ve önceden işlenmiş veriler sessizce diriltilmez. Bir kanıt, süresiz yük saklamayı ya da replika/yedek erişilebilirliğini değil, geçmişte yapılmış bir işlemeyi kaydeder. Kanıt günlükleri, tam yükler olmaksızın grafik ve kuyruk saklama politikalarından bağımsız olarak karmaları ve kimlikleri saklar. Çözümlenmemiş herhangi bir geçmiş boşluğu veya kaydedilmiş kayıp kaldığı sürece, kesintisiz sınır tutucu davranır ve eski sınırında kalabilir. Bu belirsizliğin ötesine yalnızca tüm boşluklar kapatıldığında ve bilinen hiçbir kayıp kalmadığında ilerler. CLI ve Console, doğrulanmış/geri yüklenmiş sayıları çözümlenmemiş geçmişten ayırt eder; okunamayan bir kanıt günlüğü açık bir tanılama hatası olarak kalır.

### Teslimat makbuzlarından önceki geçmiş {#history-before-delivery-receipts}

`firstTrackedId` öncesindeki verilerin özgün bir kalıcı teslimat kanıtı yoktur. Standart `node reconcile` komutu bilinçli olarak izlenen sınırın içinde kalır. Ayrı bir saklanan geçmiş denetimi, özgün beyanları yeniden yazmadan veya bu sınırı geriye çekmeden şu anda nelerin mevcut olduğunu tespit edebilir.

Eski geçmişi kurtarırken şu sırayı izleyin:

1. Kuyruk saklama politikası daha fazla kanıtı silmeden önce, kaynak düğümlerdeki tutarlı SQLite anlık görüntülerini koruma altına alın. Eski anlık görüntülerin ve PostgreSQL yedeklerinin envanterini çıkarın; doğrulama veritabanlarını ve sentetik duman testi kayıtlarını hariç tutun.
2. Çakışan kaynak kimliklerini eksiksiz içeriklerine göre doğrulayın. Tekrarlanan anlık görüntüleri özgün arabellek sırasına veya günlük UUID'sine göre birleştirin. Kaynak dosya özetlerini (hash), kesin zaman sınırlarını, satır sayılarını ve varsa eksik sıra aralıklarını kaydedin.
3. Sınırlandırılmış sayfaları hedefle karşılaştırarak inceleyin. Bir metrik; özgün adı, değeri, zaman damgası ve normalize edilmiş etiketleriyle eşleşmelidir. Yeniden örneklenmiş bir gösterge (gauge) özgün bir ölçüm değildir. Eski SQLite günlükleri iletilen mikrosaniye sırası yerine milisaniyeleri saklamıştır: tüm yapılandırılmış alanlar ve eşit kayıtların sayısı dahil olmak üzere saklanan hassasiyet düzeyinde karşılaştırma yapın.
4. Yalnızca eksik ve uygun kayıtları geri yükleyin. `reconcileHistoryPage`, Titan'ın PostgreSQL işlem bağdaştırıcısını kullanır; yükler, sayfa kanıtları ve ilerleme sayaçları kalıcı PostgreSQL ayarlarıyla birlikte işlenir. Kimliği doğrulanmış aktarımı, yerel çalışma zamanını ve bellek/sayfa bütçelerini gözden geçirilmiş bakım çalışanında açıkça belirtin. Arka plan servisi (daemon) bunlardan birini asla örtük olarak kurmaz veya çalıştırmaz.
5. Kurtarma sonrasında salt okunur içerik karşılaştırmasını tekrarlayın. Çözümlenmemiş aralık veya hassasiyet kısıtlamaları dahil olmak üzere anlık görüntüleri ve denetim raporunu saklayın.

Ham dosyalar, veritabanı anlık görüntülerinde bulunmayan ek olaylar sağlayabilir. Etkin dosyalar için sabit bir bayt aralığı dahil olmak üzere özgün dosyaları kendi ana makinelerinde koruyun. Yalnızca güvenilir bir mutlak zaman damgasına ve net bir olay kimliğine sahip kayıtları içe aktarın. Ekleme yapmadan önce hem tam yapılandırılmış içeriği hem de mevcut olayın zamanını ve mesajını kontrol edin: bir üstveri uyuşmazlığı, yinelenen bir kayıt ekleme veya eski satırın üzerine yazma izni değil, açıkça çözümlenmemiş bir durumdur. Tarihsiz satırları ve tamamlanmamış çok satırlı kayıtları arşivde tutun; fiziksel satır sayısı kayıp olay sayısı değildir.

Bir zaman/mesaj çakışması yalnızca ek kimlik kanıtlarıyla çözümlenebilir. Örneğin, bitişik iki yaşam döngüsü kaydı aynı milisaniyede farklı `workerId` değerleri içerebilir. Bunları iki ayrı olay olarak ele almadan önce özgün satırları, özetlerini ve saklanan tüm alanları karşılaştırın. Tek başına farklı bir üstveri değeri, olayın eksik olup olmadığını veya aynı olayın dönüştürülüp dönüştürülmediğini kanıtlamaz.

Gözden geçirilmiş bir kurtarmayı `resolvesGap` içeren yeni bir `HistoryManifest` olarak kaydedin: `sourceId`, `gapIndex`, `gapDigest` (`historyGapDigest` üzerinden), `evidenceDigest` ve kısa bir `explanation`. Referans, aynı düğüm ve kategoride önceden doğrulanmış, yeni kaynağın beklenen sayısına eşit ve bilinen pozitif bir boşluk sayısına sahip bir kaynakla eşleşmelidir. Özgün bildirim ve sayfa kanıtları değişmeden kalır. Bilinmeyen sayılar, değişen parmak izleri, rekabet eden kurtarmalar ve süresi dolmuş kayıtlar bir boşluğu kapatamaz. Yalnızca beklenen tüm satırları ve doğru hash zincirini içeren son işlem ayrı kurtarma kanıtını ortaya koyar. Bunlar rastgele çözümleme bayraklarını kabul eden yeni bir RPC değil, gözden geçirilmiş bakım işlemleridir.

`sync_history_sources` değişmez bildirimleri ve ilerlemeyi; `sync_history_pages` ise sıralı sayfa özetlerini ve işlem sonuçlarını depolar. Bunların sağlama toplamlı ayrı taşıma geçmişi Omnitron/Titan/Kysera çalıştırıcısını kullanır. Sayfalar, son özeti ve toplam satır sayısı kaynak bildirimiyle eşleşmesi gereken bir hash zinciri oluşturur. Kaybolan bir yanıt aynı sayfayı yeniden oynatabilir; değişen veri, kırılmış bir zincir veya çakışan bir kimlik işlemi başarısız kılar. Kısmi bir içe aktarma açıkça kısmi olarak kalır. Normal veri alımı, canlı göstergeler, kaynak sayaçları ve uygulama sahipliği bundan etkilenmez.

Kapsamı `omnitron node check <node>` ile inceleyin veya Console düğüm tanılama bölümünde **Makbuzlardan önceki geçmiş · kapsam ve boşluklar** öğesini genişletin. Her ikisi de aynı `history` DTO'sunu okur: kaynak zaman sınırları, kontrol edilen/beklenen satırlar, mevcut/geri yüklenen sayılar, doğrulama zamanı, saklanan zaman damgası hassasiyeti ve açık boşluklar. Kurtarılan bir boşluk; açıklamasını, doğrulama zamanını ve ayrı kaynak kimliğini `resolved` altında gösterir; çözümlenmemiş boşluklar görünür kalır. Doğrulanmış bir kaynak aralığı daha önceki geçmişi onaylamaz. Bilinmeyen sayıdaki eksik satır bilinmeyen olarak kalır; boş bir kuyruk bunu sıfıra dönüştüremez.

Onarım sırasında yapılandırılmış saklama politikasına uyun. Metrik kurtarma, geçmiş ufkunun ötesindeki noktaları reddeder. Seçilen günlük ufkunun dışındaki eksik günlükler `expiredRows` olarak sayılır ve korunan kaynak arşivlerinde kalır; yalnızca tekrar budanmak üzere yeniden eklenmezler. İşlem kanıtları belirli bir zamandaki bir denetimi tanımlar, her yükün kalıcı olarak saklanmasını değil. Veritabanı yedekleri, canlı tabloda ikinci bir kopya oluşturmadan mevcut günlük UUID'lerini ve tam içeriklerini bağımsız olarak kanıtlayabilir.

### Yeniden üretilebilir yerel düğüm paketleri {#reproducible-native-node-bundles}

Yerel arka plan servisi (daemon) güncellemelerini çalışan sürümün yanında hazırlayın. `package-lock.json` içeren bir paket `npm ci --omit=dev` ile kurulur; yükleyici, aday dizini yayınlamadan önce bu kilit dosyasındaki herhangi bir değişikliği reddeder. Kilit dosyası içermeyen eski paketler kurulum yollarını korur, ancak geçişli bağımlılık sürümleri dondurulmaz. Tekrarlanabilir bir filo dağıtımı hazırlarken bir kilit dosyası ekleyin ve doğrulayın.

Kurulum ve etkinleştirme birbirinden ayrıdır. Kurulum; arşiv özetini doğrular, yeni bir kardeş dizine kurulum yapar, CLI'sını çalıştırır ve ortaya çıkan bağımlılık ağacını kaydeder. Bu sürümün yeniden kullanılması, tam kurulum makbuzunu doğrular. Çalışan bir sürümü yerinde onarmaz. Yerel bağımlılıklar hedefin işletim sistemine, mimarisine ve Node çalışma zamanına göre derlenmeli ve test edilmelidir; macOS üzerinde dondurulmuş bir çalışma zamanı bir Linux paketi değildir.

Hâlâ uygulama süreçlerinin sahipliğini elinde tutan bir arka plan servisi, tam bir düğüm güncellemesi için kontrollü bir yeniden başlatma gerektirir. İlk olarak çalışan ve durdurulmuş tam uygulama envanterini, proje önyükleme politikasını, mevcut çerçeve (framework) sürümünü, servis birimini, özel durumu ve replikasyon kuyruğunu yakalayın. Her uygulama, bağımlılıklarının bağımsız olup olmadığını beyan etmeli veya geri döndürülebilir bir çerçeve bağlama sözleşmesi sağlamalıdır. Bakım öncesinde izole edilmiş kopyalar üzerinde hem aday bağlamayı hem de önceki bağlamanın geri yüklenmesini doğrulayın. Geri alma sırasında uygulama sürümlerini, kimlik bilgilerini ve verileri koruyun; yedekten sonra toplanan girdilerin üzerine asla eski bir replikasyon veritabanını geri yüklemeyin.

Etkinleştirme öncesinde Omnitron, daha önce çevrimiçi olan uygulamaların disk üzerindeki önyükleme beyanlarını adayın izole edilmiş okuyucusu, hizmet veren Node yürütülebilir dosyası, ön yükleme argümanları, çalışma dizini ve özel ortamı ile birlikte okur. Başarısız bir okuma, herhangi bir süreç durdurulmadan veya bağımlılık yeniden bağlanmadan önce geçişi reddeder; CLI ve Console aynı yükseltme hatasını alır. Ortam düğüm üzerinde kalır ve envanter veya kurtarma makbuzlarına yazılmaz. Aynı önyükleme yolları bir kez kontrol edilir, çevrimdışı uygulamalar içe aktarılmaz ve klasik uygulamalar kendi bağlama ve sağlık sözleşmeleri kapsamında kalır. Okuma işleminin toplam iki dakikalık bir zaman aşımı vardır. Bu işlem yükleyiciyi mevcut uygulama bağlamalarına karşı doğrular; aday bağlamaların izole kopyalar üzerinde test edilmesinin yerini almaz.

Bir beyan okuması her çalışan modülünü içe aktarmaz. İzole edilmiş veya sabitlenmiş bir uygulama çalışma zamanını değiştirmeden önce, paket özetleri ve yerel eklentilerin yanı sıra eksiksiz fiziksel npm bağımlılık grafiğini de doğrulayın. Node aynı ada sahip bir yerleşik modüle sahip olsa bile `process`, `buffer` veya `events` olarak beyan edilen bir bağımlılık bir npm paketidir; yerleşik modülü ikame eden bir bildirim bir hash kontrolünden geçebilirken `process/` gibi bir içe aktarmada başarısız olabilir. Her kaydın doğrulayıcısını ve bağımlılık anlık görüntüsünü yapıtlarıyla birlikte saklayın ve uygulamaları durdurmadan önce eksik anlık görüntüleri reddedin.

Her seferinde tek bir düğümü güncelleyin. Bir sonraki düğüme geçmeden önce, daha önce çalışan her uygulamanın sağlığını, RPC kimlik doğrulamasını ve replikasyon ilerlemesini doğrulayın. Tek başına çalışan bir arka plan servisi bu kontrolü karşılamaz. [Arka uç devir iş akışı](./backend-handoff.md), yalnızca ayrıca hazırlanmış bir yerleşik sahip (resident-owner) geçişinden sonra kullanılabilir hale gelir; normal bir paket yükseltmesi süreç sahipliğini veya sistem hesabını sessizce değiştirmez.

### Sıralı yükseltmeler ve veritabanı değiştirme {#rolling-upgrades-and-database-replacement}

Ana sunucuyu ve düğümleri bağımsız olarak yükseltin. Yeni ana sunucular `committedIds` ve `discardedIds` içeren sürümlendirilmiş bir makbuz ekler; eski düğümler bu ek alanı yoksayar. Yeni düğümler eski onayları kabul etmeye devam eder ve bunları doğrulanmamış olarak kaydeder. Yalnızca özel bir alıcıya gönderim yapan bir çalışanın, denetleyicisini yükseltmeden önce kimliği doğrulanmış çekmeyi (authenticated pull) desteklemesi gerekir. Dağıtımı ilerletmeden önce güncel bir ağ (mesh) durumu ve yeni bir makbuz olup olmadığını kontrol edin.

SQLite taşıması sırasında bekleyen mevcut kimlikler değişmeden kalır. Yeni eklenen girdiler, hat üzerinde kalıcı bir rastgele arabellek dönemi (buffer epoch) ve sırası kullanır. Bu nedenle yeni bir yerel veritabanı, ana defterdeki önceki veritabanının kimlikleriyle çakışamaz. Başka bir dönemden gelen bir makbuz reddedilir. Bir veritabanı anlık görüntüsünü geri yüklemek yeni bir veritabanı oluşturmakla eşdeğer değildir: tüm durumunu bir bütün olarak geri yükleyin ve yeniden oynatmayı ana sunucuyla koordine edin. Tabloları kopyalamayın veya sıraları manuel olarak sıfırlamayın.

SQLite kanıtları, Titan ve Kysera tarafından desteklenen herkese açık Omnitron taşıma çalıştırıcısını kullanır. Şema değişiklikleri ve taşıma geçmişi birlikte işlenir. Taşıma eklemeli niteliktedir ve yıkıcı bir otomatik geri alması yoktur. Eski ana sunucular yeni düğüm yığınlarını onaylayabilir, ancak makbuzları doğrulanmamış kalır. Bir düğüm dönem nitelikli kimlikler üretmeye başladıktan sonra ikili dosyasının sürümünü düşürmek açık bir uyumluluk planı gerektirir: daha eski bir üretici sayısal kimliklere geri döner ve bekleyen bir girdiyi farklı bir defter anahtarı altında yeniden gönderebilir. Arka uç uyumluluk kontrolleri hem ana sunucu hem de yerel düğüm taşıma kayıtlarını kapsar. Ana sunucu taşıması `014_replication_receipts`, önceki atmalar güvenilir bir şekilde çıkarılamadığı için geçmiş sonuçları doğrulanmamış olarak işaretler. Tekilleştirme defterinin bir saklama penceresi vardır; sınırsız bir tam olarak bir kez (exactly-once) arşivi değildir.

## Linux sistem güncellemesi teslim etme {#linux-system-delivery}

Kayıtlı bir Linux ana makinesi, mevcut servisleri çalışmaya devam ederken
kalifiye bir operatör ve bir ana makine planı alabilir. Teslimat ve
etkinleştirmeyi ayrı onaylar olarak ele alın. Bir yönetici hesabı kullanın
ve her ana makine için orijinal gelen kutusu kimliklerini, manifest
özetlerini ve incelemeleri saklayın.

| Aşama | Komut | Saklanacak kanıt |
| --- | --- | --- |
| Ana makineyi belirle | `omnitron fleet rollout delivery-recipient <node>` | Sabitlenmiş yönetimsel kayıt. Bu komut, düğümle iletişim kurmadan denetleyici kaydını okur. |
| Alıcı arşivini kabul et | `omnitron fleet rollout import-receiver-catalog <directory>` | Orijinal arşivin yerel katalog incelemesi ve bağımsız yeterlilik kanıtı. |
| Alıcıyı bağla | `omnitron fleet rollout import-receiver <binding>` | Seçilen alıcı için yerel gelen kutusu kimliği ve manifest. |
| Alıcıyı kur | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` bir özet döndürür. `install` ve `inspect` bu özeti ve orijinal manifesti gerektirir. Kurulum, çalışma zamanı seçimini değiştirmez. |
| Bir operatör veya plan içe aktar | `omnitron fleet rollout delivery-import <binding>` | Her teslimat için ayrı bir yerel gelen kutusu ve manifest. |
| Girdileri teslim et | `omnitron fleet rollout delivery <operation> <inboxId>` | `review` adımından gelen alıcı özetini saklayın. Bunu `operator` veya `plan` için ve sonraki `inbox-status` ya da `inspect` işlemleri için kullanın. |
| Geçişi incele | `omnitron fleet rollout system-transition prepare <inboxId>` | **plan** gelen kutusunu, manifestini, alıcı incelemesini ve yerel seçim revizyonunu kullanın. Onaylamadan önce döndürülen yığınları, uygulama ve konteyner sayılarını kontrol edin. |
| Doğrudan geçişi gözlemle | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|status` | İş yüklerini durdurmadan veya `apply` adımını yeniden yürütmeden saklanan çalışma zamanı önizlemelerini inceleyin ya da SSH/denetleyici kaybından sonra gözleme devam edin. |

Bunlar komut adlarıdır. Gerekli girdiler için sabitlenmiş CLI'ın `--help`
çıktısını kullanın. Yalnızca geçişin `apply` adımı incelenmiş geçişi talep
edebilir. Hem `apply` hem de `recover`, `--recipient-review` içindeki alıcı
özetine ek olarak `--review` içinde orijinal hazırlık özetini gerektirir.

Linux systemd üzerinde (birebir `systemd-run` argümanları kullanan systemd 249
dahil) her üç rolün katılımsız doğrudan soğuk A→C değişimi için, aday C
`directPairRestartProtocol: 1` bildirdiğinde (`[A, C]` şeklinde ardışık iki
yerel derleme makbuzuyla Node `22.23.4` veya `24.10.0` üzerinde doğrulanmış, en
az 30 saniye boyunca 3 sağlıksız kontrolden sonra otomatik geri alma provası
yapılmış) `xec update deploy <policy>` veya `xec update host-auto <policy>`
komutunu kullanın. Servis hesabının seçili CLI'ı için `runuser` aracılığıyla
root yetkisini düşüren `0700` izinli bir başlatıcı oluşturmak üzere
`xec host-client` kullanın.

**Bir yanıt kaybolursa**, aynı gelen kutusunu koruyun. Alıcı kurulumu için
`receiver inspect` kullanın. Pasif teslimat için `delivery inbox-status` ile
`delivery inspect` çıktılarını karşılaştırın. Bir geçiş için, kurtarmayı
düşünmeden önce `system-transition status` / `observe` çıktısını ve orijinal
örnek ile operatör makbuzlarını kontrol edin. Başka bir apply isteği
göndermek halihazırda devam eden bir geçişi kesintiye uğratabilir.

### Ana makinenin devraldığı nokta {#linux-host-operations}

Alıcı tarafta `omnitron service system-delivery`, dosyaları almadan önce
kayıtlı uç noktayı, hesabı ve fiziksel örneği kontrol eder.
`omnitron service system-preview`, servis hesabı altında saklanan her iki
çalışma zamanı önizlemesini okur ve `omnitron service system-transition`
(`prepare`, `apply`, `recover`, `observe-prepare`, `observe`), incelenmiş bir
systemd çift geçişini denetler. Ana makine tarafındaki uzlaştırma, kesintiye
uğramış bir işlemi inceleyebilir. Harici değişim sonrasında ileri yönlü
önyükleme ayrı bir `review-forward` özeti gerektirir.
`omnitron service system-transition-worker`, geçiş mekanizması tarafından
başlatılan gizli bir çalışan süreçtir. Bunu el ile çağırmayın.

Yeterlilik girdileri, kabul koşulları, replika kapasite politikaları ve
kurtarma prosedürleri için [0.4.46 ana makine yükseltme kılavuzuna](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-UPGRADES.md),
[dağıtım kılavuzuna](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/DEPLOYMENT.md) ve
[küme kapasitesi kılavuzuna](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/CLUSTER-CAPACITY.md)
bakın.

### Küme kapasitesi ve aşamalı kabul {#cluster-capacity-and-rolling-admission}

Gerekli replikaları (en yüksek bağlantı sayısı, saniyedeki en yüksek istek
sayısı ve güvenlik payından hesaplanan `serving + reserveNodes`) ve isteğe
bağlı minimum ana makine maliyetini hesaplamak için `omnitron.config.ts`
dosyasında bir yığın üzerinde isteğe bağlı `capacity` (`StackCapacity`)
tanımlayın. Aşamalı küme dağıtımları, geriye `required - 1` adetten az diğer
hazır ana makine (gözlemleri `<= 30s` eski olan) kalırsa otomatik olarak
duraklar; önce geçiş sahibine, ardından onaylanmış boş veya durdurulmuş
yuvalara öncelik verir ve düğüm bazlı seçimden önce yığın genelinde Redis
veritabanı tahsisini sabitler. Eklemeleri
`omnitron topology capacity <project> <stack> [--draft]` ile inceleyin ve
hazırlayın.

## Çoklu bölge desenleri {#multi-region-patterns}

Her bağımsız bölge için ayrı bir küme kimliği ve yetki veritabanı kullanın.
Bölgeler arası tek bir kontrol düzlemi, her katılımcının kendi kiralama
(lease) süresi bütçesi içinde aynı yazılabilir birincil düğüme ulaşmasını
gerektirir. Bağımsız olarak yönetilen düğümler, bir kümeye katılmadan filo
envanterini ve replikasyonu kullanabilir.

## Bağlantı kaybı ve veritabanı yük devretme {#connectivity-loss-and-database-failover}

Ağ bölünmesine uğrayan bir denetleyici, yenileme başarısız olduğunda veya
yerel son tarih geçtiğinde kullanılabilir yetkisini kaybeder. Yetkili
birincil veritabanını okuyamayan bir çalışan, yeni bir durdurma etkisini
reddeder. Salt okunur bir yedek (standby), bir durdurmayı yetkilendiremez.
Bir veritabanı kurtarmasının ardından, geri yüklenen kiralama geçmişini
alıcılar tarafından kabul edilen dönemlerle (epoch) karşılaştırın. Daha eski
bir dönem veya aynı dönemdeki çakışan bir enkarne sürüm (incarnation),
uzlaştırma gerektirir. Kısmi bir işlemi yeniden denemeden önce mevcut
uygulama sahiplerini koruyun ve düğüm makbuzlarını inceleyin.

## Operasyonlar {#operations}

| Amaç | Komut |
| ---- | ------- |
| Küme durumunu kontrol et | `omnitron cluster status` |
| Mevcut liderliği devret (yönetici) | `omnitron cluster step-down` |
| Düğüm kaydet | `omnitron node add --name N --host H ...` |
| Tüm düğümleri kontrol et | `omnitron node check` |
| Filo üyelerini ve bekletmeleri listele | `omnitron fleet list` |
| Yerleştirme bekletmesi koy (drain) | `omnitron fleet drain <member-id> [--apply]` |
| Boşaltılmış (drain) üyeyi devam ettir | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| Çevrimdışı boşaltılmış üyeyi serbest bırak (yönetici) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Düğüm bazlı bağlantı kontrolü | `omnitron node check <id>` |
| Uyarı teslimatı tatbikatı | `omnitron node alert-drill <node> [--reconnect]` |
| Çalışan metriklerini uzlaştır | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Filo durumu | `omnitron fleet status` |
| Filo sağlığı | `omnitron fleet health` |
| Filo metrikleri | `omnitron fleet metrics` |

## Anti-desenler {#anti-patterns}

- **Gözlemlenen bir lideri daha sonraki bir etki için yetkilendirme saymak.**
  Veritabanı işleminde veya uzak alıcıda geçerli bir dönem (epoch) zorunlu kılın.
- **Tek bir koordinasyon ad alanındaki denetleyiciler için bağımsız veritabanları kullanmak.**
  Tüm adaylar, kurtarma sürecinde dönemleri koruyan tek bir yazılabilir yetki kullanmalıdır.
- **Eski eş oylamasını PostgreSQL kiralamalarıyla karıştırmak.**
  Koordineli iş kabul etmeden önce tüm etkin katılımcıları incelenmiş bir plan üzerinden geçirin.
- **Süresi dolmuş kiralama satırlarını silmek.**
  Bu işlem çitleme (fencing) dönemlerini sıfırlar; geçmişi silmeden sahipliği serbest bırakın.
- **Sınırsız havuz/kilit beklemeleri.**
  Sonlu havuz edinme son tarihleri yapılandırın; kiralama işlemleri SQL ifadelerini ve kilit beklemelerini zaten sınırlar.
- **`OmnitronSync`'i düşük gecikmeli RPC gibi görmek.**
  Nominal 15 sn'lik bir ana düğüm çekme döngüsüne sahip toplu replikasyondur. Gerçek zamanlı daemon'lar arası koordinasyon için ilgili servise doğrudan RPC kullanın.
- **Bir ikincil düğümün (slave) `data/daemon-state.db` dosyasını düzenleyip yayılmasını beklemek.**
  İkincil düğümler ana yapılandırmanın alt akışındadır. Düzenlemeler bir sonraki senkronizasyonda üzerine yazılarak ezilir.

## Ayrıca bakınız {#see-also}

- [Mimari](./architecture.md#cluster-subsystem) — kümenin
  konumlandığı yer
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Servisler referansı](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — küme yapılandırma alanları
