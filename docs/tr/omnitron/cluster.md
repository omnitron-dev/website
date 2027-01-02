---
sidebar_position: 9
id: "tr/omnitron/cluster"
slug: "/tr/docs/omnitron/cluster"
title: "Küme + Filo"
description: "Çok düğümlü Omnitron — lider seçimi, durum çoğaltma ve filo operasyonları."
locale: "tr"
canonicalId: "omnitron/cluster"
canonicalSha256: "0362ccdfa3733a05"
---

# Küme + filo {#cluster-fleet}

Omnitron'u birden fazla düğümde çalıştırdığınızda koordinasyonu iki alt sistem sağlar: **küme** (lider seçimi, kontrol düzlemi tutarlılığı) ve **filo** (düğüm envanteri, düğümler arası sorgular).

Bu sayfa her ikisini de kapsar. Tek düğümlü operatörler bu bölümü atlayabilir — `cluster.enabled: true` ayarlanmadan veya filo düğümleri kaydedilmeden bunların hiçbiri çalışmaz.

`apps/omnitron/src/cluster/` ve
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts` dosyalarına göre doğrulanmıştır.

Sahip (owner), koruyucu (guardian), düğüm topolojisi ve Console terminolojisine görsel bir giriş için [mimari kılavuzu](./architecture.md) ile başlayın.

## İki rol, iki katman {#two-roles-two-layers}

| Katman | Kavram | Servis kimliği |
| ----- | ------- | ---------- |
| Küme | Küçük bir daemon grubu arasında lider / takipçi | `OmnitronCluster` |
| Filo | Düğüm envanteri, düğümler arası filo işlemleri | `OmnitronFleet`, `OmnitronNodes` |
| Durum eşitleme | Daemon'dan daemon'a toplu çoğaltma | `OmnitronSync` |

`role: master` rolündeki bir daemon kontrol düzlemidir. `role: slave` rolündeki bir daemon otonom olarak çalışır ve `OmnitronSync` üzerinden master'a geri eşitleme yapar. İsteğe bağlı küme koordinasyonu, `OmnitronCluster` aracılığıyla mevcut veritabanı kira (lease) sahibini gözlemler; uygulama sahipliğini otomatik olarak devretmez.

## Hangisini ne zaman kullanmalı {#when-to-use-what}

| Kurulum | Kullanım |
| ----- | --- |
| Tek makine, HA gerekmiyor | İkisi de değil — varsayılan `role: master`, küme yok |
| Birden fazla makine, lider kavramı yok (her daemon bağımsız) | Filo — düğümleri kaydedin, üzerlerinde sorgu çalıştırın |
| Paylaşılan bir yetki gözlemi gerektiren birden fazla denetleyici | İsteğe bağlı PostgreSQL kira koordinasyonu; harici etkiler yine alıcı çitlemesi (fencing) gerektirir |
| Merkezi bir master'a eşitleme yapan otonom uç düğümlü çoklu bölge | Filo + master-slave rol deseni (küme gerekmez) |

## PostgreSQL yetkili koordinasyon {#postgresql-authoritative-coordination}

`LeaderElection` artık isteğe bağlı `@omnitron-dev/titan-database/coordination` sağlayıcısını kullanır. `titan_database_leases` içindeki bir satır; denetleyici kimliğini, her süreç ömrü için yeni bir enkarnasyonu (incarnation), kalıcı bir ondalık dönemi (epoch) ve PostgreSQL tarafından ölçülen sona erme süresini kaydeder. `016_cluster_lease` geçişi (migration) bu tabloyu Omnitron'un geçiş cephesi (facade) aracılığıyla oluşturur. Sağlayıcı başlangıç sırasında tablo oluşturmaz.

Bu yapı önceki eşler arası seçim (peer-election) uygulamasının yerini alır. `requestVote` ve `leaderHeartbeat` artık RPC metodu değildir. Uzaktaki bir çağırıcı kendini lider ilan edemez, bir dönemi (term) değiştiremez veya seçimleri bastıramaz. Kalan tüm küme RPC metotları kimliği doğrulanmış yetki gerektirir.

Kira edinme ve yenileme işlemleri eşzamanlı (senkron) olarak işlenir (commit). Adaylar aynı veritabanı satırı üzerinden sıraya dizilir; bir kirayı serbest bırakmak dönemi (epoch) silmek yerine korur. Yeni sahip daha yüksek bir dönem alır. Süresi dolmuş bir tahsis yenilenemez ve eski bir sahip kendisinden sonra gelenin kirasını serbest bırakamaz. Ondalık dizeler (decimal strings), JavaScript'in güvenli tam sayı aralığının üzerindeki dönem değerlerini korur.

PostgreSQL, [çakışma farkında ekleme](https://www.postgresql.org/docs/current/sql-insert.html), [satır kilitleme](https://www.postgresql.org/docs/current/explicit-locking.html) ve [veritabanı saati](https://www.postgresql.org/docs/current/functions-datetime.html) sağlar. Tüm adaylar aynı yazılabilir veritabanını kullanmalıdır. Veritabanının kurtarma/devralma (recovery/failover) politikası işlenmiş (committed) dönemleri korumalıdır. Bu, bağımsız bir Raft çoğunluğu (quorum) veya çoğaltılmış bir Omnitron komut günlüğü değil, veritabanı destekli bir koordinasyondur.

### Yetki ve etki çitlemesi (fencing) {#authority-and-effect-fencing}

Bir işçi (worker), yönetilen bir yığın (stack) durdurma işlemini yalnızca denetleyicinin Ed25519 imzasını doğruladıktan ve yazılabilir PostgreSQL birincil sunucusundaki geçerli kirayı okuduktan sonra kabul eder. İmzalı plan; kayıtlı küme ve düğümü, kaynak projeyi ve yığını, sahip revizyonunu, uygulama nesillerini, değişmez kapsayıcı (container) kimliklerini ve sona erme süresini birbirine bağlar. İşçi, kabul edilen en yüksek dönemi (epoch) kalıcı durumunda saklar. Uygulama kapatma, altyapıyı emekliye ayırma ve kapsayıcı kaldırma adımları arasında yetkiyi yeniden kontrol eder. Kaybedilen bir kira, kısmi bir durdurma durumuna yol açabilir. Devam etmeden önce düğüm bazlı sonucu inceleyin ve mevcut liderden yeni bir plan alın. Devir öncesinde kabul edilmiş işler tamamlanabilir. Erişilemeyen bir düğüm doğrulanmamış olarak kalır.

Aynı PostgreSQL işlemi (transaction) içindeki etkiler için `PostgresLeaseStore.withLease` kullanın. Alıcı protokolü `stack.stop` ve `stack.resume-installed` işlemlerini destekler. Kurtarma işlemi; son düğüm durdurmasını, uygulama nesillerini, korunan sürümü (retained release), başlatma yapılandırmasını ve yerleşimi yeni bir imzalı işleme bağlar. Her düğüm, sahibini (owner) açmadan önce ve her başlatmayı göndermeden önce canlı kirayı kontrol eder. Halihazırda kabul edilmiş bir başlatma, liderlik devri sırasında tamamlanabilir. Sonraki başlatmalar güncel yetki gerektirir. Bir kurtarma planının beş dakikalık kabul penceresi vardır. Yeni dağıtımlar ve altyapı sağlama (provisioning) ayrı alıcı bağdaştırıcıları gerektirir. Bkz. [Kurulu uygulamaları sürdür](./projects.md#resume-installed-applications). Durumlu devralma (stateful failover) ayrıca veri servisi tarafından uygulanan bir çitleme (fence) gerektirir. Bkz. [teslimat kapıları](./release-readiness.md).

Denetleyici, ana bilgisayarın askıya alınmasına (suspension) karşı monotonik zaman ve duvar saati sona erme koruması kullanarak (ve bir kirayı uzatmadan önce `NodeLease.authorizeRenewal` kontrolü yaparak) yerel güncelliği veritabanı isteğinden **öncesinden** itibaren sınırlar. Geciken bir yanıt yeni ve tam bir ömür başlatamaz. Veritabanı arızası, yenilemenin kaybedilmesi veya süresi dolmuş onay denetleyiciyi takipçi konumuna düşürür. Bekleyen istekler, kapatma veya operatör tarafından istenen görevden çekilme (step-down) sonrasında onu yeniden canlandıramaz.

### Denetleyici veya işçi kaydetme {#enroll-a-controller-or-worker}

Paylaşılan yetki veritabanına `016_cluster_lease` Omnitron geçişini uygulayın. Daemon servis ortamını `OMNITRON_CLUSTER_DATABASE_URL` ile yapılandırın. Denetleyicilere `titan_database_leases` üzerinde `SELECT`, `INSERT` ve `UPDATE` yetkisi verin. İşçiler yalnızca `SELECT` gerektirir. Uzak bağlantılar `sslmode=verify-full` gerektirir. Onaylanmış kira yazmalarını koruyan bir veritabanı devralma politikası kullanın.

Örneğin özel `$OMNITRON_HOME/config.json` dosyasında aşağıdaki alanları ayarlayın. Katılımcılar arasında aynı küme kimliğini ve her kurulum için benzersiz, kararlı bir alıcı kimliğini kullanın. Her hedefin eşleşen `nodeId` değerini yığın topolojisinde sabitleyin. Bir düğümün adresi, tahsisi kabul eden kimlikten bağımsız olarak değişebilir.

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

İki zamanlama alanı isteğe bağlıdır. Her kira en az üç nabız (heartbeat) aralığını kapsamalıdır. Denetleyiciler ayrıca seçim için yerel bir filo kimliğine ihtiyaç duyar. Bir işçinin kalıcı kaydı, yeniden başlatmada eksik yapılandırmayı veya farklı bir kimliği reddeder. Sıradan tek denetleyicili filolar varsayılan devre dışı modu kullanabilir.

## `OmnitronCluster` RPC servisi {#omnitroncluster-rpc-service}

| Metot | Yetki | Etki |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin veya kontrol düzlemi servisi | Koordinasyon, yetki nedeni, dönem (epoch), gözlenen lider ve kira güncelliği |
| `stepDown()` | administrator | Yerel olarak düşür, bu dönemi serbest bırak ve yeniden yarışmadan önce bir kira aralığı bekle |
| `isLeader()` | viewer/operator/admin veya kontrol düzlemi servisi | Bu denetleyicinin şu anda doğrulanmış güncel bir tahsise sahip olup olmadığı |

```bash
omnitron cluster status
omnitron cluster step-down
```

Durum çıktısı `coordination: 'postgres-lease'`, `authority`, `reason`, `leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` alanlarını ve bu arka uç tarafından desteklenen alıcı işlemlerini `fencedOperations` içinde içerir. Otomasyonda `omnitron --json cluster status` komutunu kullanın. `participant`; denetleyici, kayıtlı işçi ve bağımsız daemon arasında ayrım yapar. İşçiler kayıtlı kimliklerini bildirir. Tanılama (diagnostics) servisi olmayan eski bir eş (legacy peer), bilinmeyen katılım ve sıfırdan farklı bir CLI çıkış kodu döndürür. Kurtarma ön kontrolü (preflight), süreç sahibinin yeteneklerini ve korunan kanıtları ayrı ayrı denetler.
`term`, ondalık bir dönem (epoch) dizesidir; herhangi bir yetki gözlenmediğinde ise `null` olur. Süresi dolmuş bir gözlemin `leaderId` değeri yoktur. Önceki `votedFor` alanı kaldırılmıştır. CLI, Console'un düğüm tanılamasına döndürülen aynı yetki ve nedenleri bildirir.

Bir kira serbest bırakma işlemi onaylanamazsa görevden çekilme (step-down) başarısızlık bildirir; yerel denetleyici düşürülmüş olarak kalır ve veritabanı kirası normal şekilde sona erer. Başka bir denetleyicinin halihazırda devraldığını asla iddia etmez. Süreç kapatma işlemi de yetkiyi serbest bırakmadan önce bekleyen edinme/yenileme sonuçlarını geçersiz kılar.

### Yükseltme sınırı {#upgrade-boundary}

Bir arka ucu değiştirmeden önce eklemeli (additive) şema genişletmesini hazırlayın ve doğrulanmış bir geri alma (rollback) yapıtını (artifact) saklayın. Mevcut master/slave süreçlerinin küme koordinasyonunun etkinleştirilmesine ihtiyacı yoktur. Etkin bir kontrol düzleminde eski eşler arası seçim denetleyicileri ile kira denetleyicilerini karıştırmayın: yeni koordinasyon modunu kabul etmeden önce tüm katılımcılarda eski seçimi devre dışı bırakın. Bu değişiklik tek başına çalışan iş yüklerini devretmez ve durumlu bir devralmanın güvenli olduğunu kanıtlamaz.

## Yapılandırma eşitleme — `ConfigSyncService` {#config-sync--configsyncservice}

Bir denetleyicide küme başlatması başarılı olduğunda daemon bir yapılandırma özet (hash) izleyicisi oluşturur. İzleyici, karşılaştırma ve eşitleme yardımcılarını kullanıma sunar. Ekosistem dosyalarının denetleyiciler arasında otomatik dağıtımı daemon başlatmasına bağlı değildir. İncelenmiş bildirimleri her denetleyici üzerinde bağımsız olarak sağlayın.

## `OmnitronFleet` RPC servisi — düğüm envanteri {#omnitronfleet-rpc-service--node-inventory}

Kümelerden ayrıdır. Filo, kayıtlı düğümlerden oluşan herhangi bir kümedir; lider seçimine ihtiyaç duymazlar.

| Metot | Yetki | Etki |
| ------ | ---- | ------ |
| `listNodes()` | viewer | Tüm kayıtlı filo düğümleri |
| `getNode({nodeId})` | viewer | Kimliğe göre tek düğüm |
| `getSummary()` | viewer | Toplu sağlık durumu, sayımlar |
| `registerNode(registration)` | operator | Filoya bir düğüm ekle |
| `removeNode({nodeId})` | operator | Kaldır |
| `setRole({nodeId, role})` | operator | Yükselt / düşür |
| `drainNode({nodeId})` | operator | Uç nokta yerleşim bekletmesi koy (`{ success, drainRevision }`); çalışan süreçler açık kalır |
| `resumeNode({nodeId, drainRevision})` | operator | Düğüm nabzı güncel olduğunda (`<= 30s`) ve `drainRevision` eşleştiğinde yerleşim bekletmesini temizle |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | Çevrimdışı bir düğümdeki yerleşim bekletmesini temizle ve çevrimdışı olarak işaretle |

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

`FleetSummary` ayrıca çevrimiçi/çevrimdışı sayımların yanında `drainingNodes` değerini de bildirir. Boşaltma (draining), tam olarak o uç noktaya (`host` büyük/küçük harf duyarsız + `port`) bir kabul bekletmesi koyar; böylece yeni yerleşimler burayı atlarken çalışan iş yükleri açıkça taşınana veya durdurulana kadar çevrimiçi kalır.

### Filo canlılığı {#fleet-liveness}

Master zamanlayıcı, yapılandırılan sağlık denetimi aralığında kendi kayıtlı satırını günceller. Uzak sağlık ve bağlantı bilgileri, kayıtlı düğümlere yapılan denetimlerden ve kimliği doğrulanmış ağ (mesh) gözlemlerinden gelir. Bir çağırıcı, düğüm kimliğini vererek rastgele bir düğümün canlılığını güncelleyemez.

Filonun çevrimdışı algılama eşiği `DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs` tarafından belirlenir (varsayılan `90_000 ms`).

## `OmnitronNodes` — genişletilmiş düğüm yönetimi {#omnitronnodes--extended-node-management}

Filo servisi canlı kayıt defterini tutar; `OmnitronNodes` ise **kayıtlı envanteri** (bildirilen düğümler, SSH kimlik bilgileri, sağlık geçmişi) tutar. Kesişirler ancak farklı amaçlara hizmet ederler.

Temel metot kategorileri:

- **Envanter**: `listNodes`, `getNode`, `addNode`,
  `updateNode`, `removeNode`.
- **Bağlanabilirlik**: `checkNodeStatus`, `checkAllNodes`,
  `triggerNodeCheck`.
- **Geçmiş**: `getCheckHistory`, `getUptimeBar`,
  `getNodeHealthSummaries`.
- **SSH**: `listSshKeys`.
- **Denetim yapılandırması**: `getCheckConfig`, `setCheckConfig`
  (ping/SSH/omnitron zaman aşımları).
- **Linux dağıtımı ve kayıt (admin)**: teslimat, önizleme, geçiş ve kullanıcı çifti
  işlemlerinin yanında `inspectUserEnrollment`, `completeSystemReceiver`,
  `sealSystemPreparation` (toplam 56 genel metot).

### Çalışma süresi çubukları {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})`, zaman dilimlerine (bucket) ayrılmış geçmiş sağlık durumunu döndürür. Web uygulaması bunu yeşil/sarı/kırmızı erişilebilirlik çubukları için kullanır.

| Parametre | Varsayılan (RPC metodu) |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (dilim başına 5 dk) |

Her dilim, ping / omnitron çalışma süresini `0.0–1.0` aralığında bir yüzde olarak bildirir. (Daemon'un sağlık izleme işçisi daha uzun bir saklama penceresi tutar — `retentionDays: 90`, `uptimeIntervalMs: 86_400_000` — ancak bunlar bu metodun varsayılan pencerelemesini değil, denetim depolamasını yönetir.)

## Durum senkronizasyonu — `OmnitronSync` servisi {#state-sync--omnitronsync-service}

Master-slave replikasyon mekanizmasıdır. Slave düğümler metrikleri, günlükleri, izleri ve uyarı olaylarını yerel olarak toplar. Master düğüm her 15 saniyede bir kimliği doğrulanmış Netron bağlantısı üzerinden yığınları çeker, bunları içeri alır ve ardından kabul edilen, yinelenen veya açıkça reddedilen kimlikleri onaylar. Başarısız olan kayıtlar beklemede kalır.

| Yöntem | Etki |
| ------ | ------ |
| `drainBuffer({limit?})` | Slave tarafı: periyodik senkronizasyonu beklemeden bekleyen verileri çeker |
| `ackDrained({ids, receipt?})` | Kimlikleri atomik olarak serbest bırakır ve kesinleştirilmiş, reddedilmiş veya doğrulanmamış sonuçlarını kaydeder |
| `getSyncStatus()` | Ölçülen kuyruk bayt/yaş değerleri, kalıcı alındı geçmişi, kesintisiz ilerleme ve kaydedilen kayıplar |

Saklanan geçmiş veriler için [denetleyici mutabakatı](#reconcile-historical-metric-receipts) üzerinden `readUnverifiedMetrics` ve `acknowledgeReconciliation` yöntemlerini kullanın. Yalnızca makine kullanımına yönelik `issueAlertDrill` ve `inspectAlertDrill` yöntemleri ise [uyarı teslim tatbikatının](./observability.md#alert-drill) çalışan tarafını sağlar.

### Bağlantı kimlik bilgileri {#connection-credentials}

Kayıtlı düğümler için denetleyici her zaman arka plan servisine bir Xec SSH tüneli açar ve taşıyıcı belirtecini yalnızca sayısal loopback dinleyicisine sunar. Tek başına erişilebilir bir genel TCP bağlantı noktası yalnızca canlılık yoklamasına izin verir. Yerleşik örgü çeviricisi, her düğüm için beş dakikalık bir `service_role` kimlik bilgisi üretir. Bu kimlik bilgisini, süresi dolmadan 30 saniye önce aynı Netron eşinde yeniler; eşzamanlı çağrıları ve kalp atışı okumalarını birleştirir. SSH tüneli ve çalışan işlemler yerinde kalır. Düğüm, her çağrıda imzalı kimliği ve geçerlilik süresini bağımsız olarak denetler.

Kimlik bilgisi yenileme işleminin on saniyelik bir zaman aşımı sınırı vardır. Başarısızlık, bekleyen işlemin gönderilmesini engeller ve yeni bir kimlik bilgisiyle yeniden bağlanır; bir uygulama mutasyonunu tekrarlamaz. Reddedilen bir imza önbelleğe alınmış düğüm imzalama gizli anahtarını temizlerken, aktarım zaman aşımı gizli anahtarın hatalı olduğunu iddia etmez. Örgü durumu, kimlik bilgisi verilerini açığa çıkarmadan `credentialExpiresAt`, `credentialRefreshedAt` ve `lastCredentialError` alanlarını sunar. CLI ve Console, süresi dolmuş bir kimliği sağlıklı bir kimliği doğrulanmış bağlantıdan ayırt eder.

Çağrı başına belirteç geçerlilik süresini devreye alırken düğümlerden önce master düğümü güncelleyin: eski master sürümleri kabul edilmiş bir eşin kimliğini yenileyemez. Özel bir çevirici `refreshCredential` ve `expiresAt` sağlayabilir; yenilenemeyen kimlik bilgileri süre dolduktan sonra yeni bir bağlantı gerektirir. Kimlik doğrulamasız düz bir bağlantı canlılığı yoklayabilir ancak replikasyon yapamaz.

Örgü kimlik doğrulaması, uzak arka plan servisinin sınırlı bir geçerlilik süresine sahip bir `service_role` sorumlusunu onaylamasını gerektirir. Ping erişilebilirliği kanıtlar. Kabul için sürüm numarasını okuma, bir giden kutusunu yoklama ve komut gönderme işlemlerinin tümü kimliği doğrulanmış eş gerektirir. Aynı arka plan servisi adresini işaret eden birden fazla kayıtlı düğüm kimliği, kayıt belirsizliği giderilene kadar o adresi kontrol için kullanılamaz durumda bırakır.

Yığın dağıtımları, örgü ile aynı kayıtlı arka plan servisi ana bilgisayarını, bağlantı noktasını ve isteğe bağlı düğüm kimliğini kullanır. Bir kayıt defteri veya güven deposu hatası, dağıtımı SSH gönderiminden önce durdurur.

SSH önyüklemesi için, onaylamadan önce gözlemlenen ana bilgisayar parmak izini bağımsız olarak güvenilen bir kopyayla karşılaştırın. Otomasyon, tam ana bilgisayar, SSH bağlantı noktası ve kullanıcı için kayıtlı sabitlemeyi kullanır. Sabitleme olmadan Xec, denetleyici hesabının `known_hosts` dosyasında mevcut ve eşleşen bir kayıt gerektirir. Yeni bir makine, kimlik bilgilerini almadan önce açık bir güven kararına ihtiyaç duyar. [Bir ana bilgisayar anahtarını inceleyin ve onaylayın.](./terminal.md#verify-the-host-before-connecting)

### Senkronizasyon yapılandırması — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

**Nihai tutarlı** replikasyon için tasarlanmıştır:
- Slave düğümler etkinleştirilmiş veri kategorilerini yerel SQLite WAL içinde `synchronous=FULL` ile arabelleğe alır. Yapılandırılan bayt bütçesi, teslim edilmemiş en eski kayıtları çıkarabilir; bu kayıplar kaydedilir.
- Kimliği doğrulanmış yeniden bağlantı sonrasında master çekme işlemi devam eder; başarısız kayıtlar arabellekte kalır.
- Bağlantı yeniden denemeleri üstel geri çekilme kullanır; uygulama süreçleri bağımsız olarak çalışmayı sürdürür.
- İdempotent yığınlar — yeniden denenmesi güvenlidir.
- Çakışma çözümü: yapılandırma için master zaman damgası kazanır; slave
  verileri yalnızca eklenebilir yapıdadır.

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

Master düğüm çevrimdışıysa slave uygulamaları bağımsız olarak çalışmaya devam eder. Replikasyon, verileri yapılandırılan arabellek bütçesine kadar saklar. Master geri döndüğünde bekleyen veriler sonraki taramalarda boşaltılır; durum bilgisi ayrıca varsa herhangi bir kaybın kanıtını da korur.

### Bağlantı, birikmiş kuyruk ve teslimatı ayrı ayrı okuma {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` komutu ve Console düğüm ayrıntıları, tarayıcı uyumlu `@omnitron-dev/omnitron/sync-reading` giriş noktası üzerinden aynı yorumlamayı kullanır:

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

Bağlı bir RPC kanalı replikasyonu değil, erişilebilirliği kanıtlar. Master düğümün ilerleme bildirebilmesi için güncel bir durum bilgisi gerekir. Boş bir kuyruk boşaltılmış demektir; yakın tarihli bir onay ile genç bir kuyruk ise yetişiyor demektir. Eski bekleyen veriler arayı kapatıyor olarak, yakın tarihli onayı olmayan bir kuyruk ise geride kalmış olarak değerlendirilir. Süreler kaynak düğüm üzerinde ölçülür; böylece ana bilgisayar saat sapması yapay bir gecikme üretmez.

Yeni düğümler tam UTF-8 yük bayt değerlerini bildirir. `bufferSize` bekleyen yükleri kapsar; `retainedBufferSize` ayrıca saklama süresi dolmayı bekleyen serbest bırakılmış kayıtları da içerir. Bunların hiçbiri SQLite'ın, dizinlerinin veya WAL'ın dosya sistemi boyutu değildir. İşlemsel tetikleyiciler tarafından güncellenen tekil bir kayıt ve dizinli aramalar, her yoklamada tüm kuyruğu taramadan durum bilgisini sağlar. Eski şemalar ölçülen bir yedek yöntem kullanır.

İsteğe bağlı `evidence` nesnesi, arka plan servisi değişiminden ve normal saklama temizliğinden etkilenmeden varlığını sürdürür:

| Alan | Anlam |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | Kaydedilen geçmişin kapsamı; daha önceki veriler için bir garanti çıkarılmaz |
| `producedThrough` | Bu arabellekte üretilen en yüksek yerel sıra numarası |
| `releasedThrough` | Artık beklemede olmayan kesintisiz sıra numarası; reddetmeleri veya çıkarmaları içerebilir |
| `committedThrough` | `firstTrackedId` değerinden itibaren kesintisiz kalıcı yük alındıları; bekleyen, doğrulanmamış veya kayıp bir kayıtta durur |
| `committedRows` | İlk veritabanı kesinleştirmesi veya sonraki yüke bağlı mutabakat ile onaylanan kayıtlar |
| `discardedRows` | Reddetme kaydedildikten sonra serbest bırakılan, kalıcı olarak reddedilmiş kayıtlar |
| `unverifiedRows` | Kalıcı yük kanıtı olmayan serbest bırakılmış kayıtlar |
| `evictedRows` | Yerel arabellek sınırları nedeniyle kaldırılan teslim edilmemiş kayıtlar |
| `lastCommittedAt`, `lastLossAt` | Onaylanmış kesinleştirmeler ve bilinen kayıplar için kalıcı olarak saklanan zaman damgaları |
| `reconciliation` | Sonraki `verifiedRows`, `restoredRows`, `lastReconciledAt` ve kanıt kapsamı (`master` veya `source`) |

Sıfır değerindeki bir `unverifiedRows` sayısı, `firstTrackedId` değerinden itibaren bu kaydedilen dönemi kapsar. Daha eski arabelleğe alınmış satırlar `syncOutcome = NULL` değerine sahip olabilir; çünkü bunların alıcısı alındı muhasebesinden önceki döneme aittir. Bu eksiklik ne kalıcılığı ne de kaybı kanıtlar; bu satırlar bu mutabakat sınırının dışındadır ve sessizce onaylanmaz.

Bu sıra alanları, tamsayı duyarlılığını korumak amacıyla dize türündedir. İzlenen ilk kayıttan önceki sınır, henüz kesintisiz bir alındının kanıtlanmadığı anlamına gelir. Sayaçlar belirtilen izleme dönemi için geçerlidir. Kayıplar, kuyruk boşalsa bile görünür kalır; bir yeniden başlatma veya saklama temizliği geçişi bunları silmemelidir.

Master düğüm, her alındının sonucunu verisiyle aynı işlem içinde kalıcı hale getirir. Kaybolan bir yanıt ve tekrarlanan bir yığın bu sonucu korur: önceki bir reddetme hiçbir zaman kesinleştirilmiş bir kopyaya dönüşmez. Bir reddetmeyi kaydetme başarısız olursa kaynak, söz konusu kaydı beklemede tutar. `015_persistent_metrics` geçişinden başlayarak metrikler aynı işlem içinde Titan'ın PostgreSQL bağdaştırıcısı aracılığıyla yazılır. Bu nedenle başarılı alındılar hem yükün hem de defter kaydının kesinleştirildiğini kanıtlar. Özgün ölçüm zaman damgası ve kimliği doğrulanmış kaynak düğüm korunur.

Güncellenmiş slave arka plan servislerinde, Titan'ın SQLite bağdaştırıcısı grafik geçmişini ve replikasyon giden kutusunu tek bir işlemde yazar. Başarısız bir giden kutusu yazımı her ikisini de geri alır; aynı örnek kimlikleriyle yapılan yeniden denemeler kuyruğa yinelenen kayıt eklemez. Bu yaklaşım, gecikmiş örnekleri atlayabilen yoklama filigranının yerini alır. Grafik saklama temizliği teslim edilmemiş giden kutusu kayıtlarını hiçbir zaman silmez.

Geçmişe dönük `unverifiedRows` kayıtları bir sürüm yükseltmesiyle otomatik olarak yükseltilmez. Bellek içi çalışan eski bir hedef, özgün örneklerini kalıcı olarak kaydetmeden değerleri almış olabilir. Eski düğümler yeni kalıcı alındıları hemen alabilir, ancak atomik yerel giden kutusuna kavuşmak için kendi arka uç güncellemelerine ihtiyaç duyar. Arabellek sınırları ve bilinen kayıp sayaçları geçerli olmaya devam eder; bkz. [metrik kalıcılığı tanılama](./observability.md#metric-persistence-and-confirmation).

### Geçmiş metrik alındılarının mutabakatı {#reconcile-historical-metric-receipts}

Saklanan, serbest bırakılmış metrik kayıtlarını incelemek için `omnitron --json node reconcile <node>` komutunu kullanın. Tespit edilen geçmişi onarmak istediğinizde `--restore` seçeneğini ekleyin. Sayfalar kayıt sayısı ve bayt miktarıyla sınırlıdır, kaynak dönemini/sınırını sabitler ve bir anahtar kümesi imleci döndürür. Normal veri toplama ve replikasyon bağımsız olarak devam eder.

Bir örnek yalnızca metrik adı, uygulaması, kaynak düğümü, etiketleri, özgün zaman damgası ve değeri eşleştiğinde eşleşmiş sayılır. Yeniden örneklenmiş grafikler birebir kaynak örnekleri değildir. Bir kimliği farklı içerikle yeniden kullanmak işlemi başarısız kılar. Eksik geçmiş, normal veri alımıyla aynı kararlı örnek kimliği ve Titan PostgreSQL bağdaştırıcısı kullanılarak geri yüklenir. Eski bir noktanın geri yüklenmesi en son gauge değerinin üzerine yazmaz.

Master düğümün `sync_reconciliations` günlüğü yeni bir `present` veya `restored` kanıtı, yük karması, örnek kimliği, kaynak dönemi, özgün defter sonucu, alındı kimliği ve doğrulama zamanını kaydeder. Geri yüklenen örnekler, kanıtlar ve özet sayaçlar birlikte kesinleştirilir. Özgün `sync_ingested` iddiası korunur: bugün yapılan bir onarım, eski alıcının veriyi ilk teslimat sırasında kesinleştirdiğini kanıtlamaz.

Kaynak tarafında kanıt, hâlâ saklanmakta olan değişmez yük ve dönemle eşleşmelidir. Günlüğü, `unverifiedRows` değerinin azaltılması ve `committedRows` değerinin artırılması tek bir SQLite WAL/FULL işleminde kesinleştirilir. Onay işlemi, kaynak anlık görüntüsünü okumadan önce SQLite yazıcısını ayırır; böylece eşzamanlı canlı veri alımı, ertelenmiş bir okumadan yazmaya yükseltmeyi geçersiz kılamaz. Özgün `syncOutcome` ve `syncedAt` değerleri değişmez. Tekrarlanan sayfalar ve kaybolan yanıtlar bir kaydı iki kez sayamaz veya geri yükleyemez. Hata sonrasında aynı imleçle yeniden deneyin; kuyruk sıfırlaması veya veritabanı geri yüklemesi gerekmez. Diğer kategoriler, budanmış yükler, reddedilen kayıtlar, çakışan içerikler ve farklı bir dönem bu metrik kurtarma yoluyla onaylanamaz.

İsteğe bağlı günlük, Titan/Kysera aracılığıyla genel Omnitron geçiş çalıştırıcısını kullanarak kendi sağlama toplamlı `sync_reconciliation_migrations` geçmişine sahiptir. İki tablo ekler ve çekirdek kayıt defterini değiştirmeden bırakır. Aynı kodla derlenmiş, incelenmiş bir çalışan, uygulama sahipliğini veya servis birimlerini değiştirmeden çalışan arka plan servisinin yanında eski bir düğümün mutabakatını yapabilir. Çalışanı sabitleyip doğrulayın, düğümün mevcut yerel bağımlılıklarını kullanın ve önce veritabanını eski çalışma zamanıyla yeniden açmayı test edin. Normal CLI, RPC kullanır ve hiçbir zaman örtük olarak bir çalışan yüklemez.

Geri yükleme `monitoring.metrics.historyMaxAge` ayarına uyar; saklama temizliğinden sonra eksik olan, zaten kesinleştirilmiş veriler sessizce diriltilmez. Bir kanıt, süresiz yük saklamasını veya replika/yedek erişilebilirliğini değil, geçmişte gerçekleşmiş bir kesinleştirmeyi kaydeder. Kanıt günlükleri, tam yükler olmadan grafik ve kuyruk saklama temizliğinden bağımsız olarak karmaları ve kimlikleri saklar. Çözülmemiş herhangi bir geçmiş boşluk veya kaydedilmiş kayıp kaldığı sürece kesintisiz sınır ihtiyatlı davranır ve eski sınırında kalabilir. Bu belirsizliğin ötesine yalnızca tüm boşluklar giderildiğinde ve bilinen hiçbir kayıp kalmadığında ilerler. CLI ve Console, doğrulanmış/geri yüklenmiş sayıları çözülmemiş geçmişten ayırt eder; okunamayan bir kanıt günlüğü açık bir tanılama hatası olarak kalır.

### Teslimat makbuzlarından önceki geçmiş {#history-before-delivery-receipts}

`firstTrackedId` öncesindeki verilerin orijinal kalıcı teslimat kanıtı yoktur. Standart `node reconcile` komutu kasıtlı olarak izlenen sınır içinde kalır. Ayrı bir saklanan-geçmiş denetimi, orijinal iddiaları yeniden yazmadan veya bu sınırı geriye çekmeden şu anda nelerin mevcut olduğunu tespit edebilir.

Eski geçmişi kurtarırken şu sırayı izleyin:

1. Kuyruk saklama politikası daha fazla kanıtı silmeden önce, kaynak düğümlerdeki tutarlı SQLite anlık görüntülerini koruyun. Eski anlık görüntülerin ve PostgreSQL yedeklerinin envanterini çıkarın; doğrulama veritabanlarını ve sentetik duman testi kayıtlarını hariç tutun.
2. Örtüşen kaynak kimliklerini eksiksiz içeriklerine göre doğrulayın. Tekrarlanan anlık görüntüleri orijinal arabellek sırasına veya günlük UUID'sine göre birleştirin. Kaynak dosya özetlerini (hash), kesin zaman sınırlarını, satır sayılarını ve eksik sıra aralıklarını kaydedin.
3. Sınırlandırılmış sayfaları hedefe göre inceleyin. Bir metrik; orijinal adı, değeri, zaman damgası ve normalize edilmiş etiketleriyle eşleşmelidir. Yeniden örneklenmiş bir gösterge (gauge) orijinal bir ölçüm değildir. Eski SQLite günlükleri iletilen mikrosaniye sırası yerine milisaniyeyi saklıyordu: tüm yapılandırılmış alanlar ve eşit kayıt sayısı dahil olmak üzere saklanan hassasiyette karşılaştırma yapın.
4. Yalnızca eksik uygun kayıtları geri yükleyin. `reconcileHistoryPage`, Titan'ın PostgreSQL işlem bağdaştırıcısını kullanır; yükler (payload), sayfa kanıtları ve ilerleme sayaçları kalıcı PostgreSQL ayarlarıyla birlikte işlenir (commit). Kimliği doğrulanmış aktarımı, yerel çalışma zamanını ve bellek/sayfa bütçelerini incelenen bakım çalışanında (maintenance worker) açıkça belirtin. Arka plan servisi (daemon) bunları asla örtük olarak kurmaz veya çalıştırmaz.
5. Kurtarma sonrasında salt okunur içerik karşılaştırmasını tekrarlayın. Çözülmemiş aralık veya hassasiyet sınırlamaları dahil olmak üzere anlık görüntüleri ve denetim raporunu saklayın.

Ham dosyalar, veritabanı anlık görüntülerinde bulunmayan ek olaylar sağlayabilir. Aktif dosyalar için sabit bir bayt aralığı da dahil olmak üzere orijinal dosyaları kendi ana bilgisayarlarında koruyun. Yalnızca güvenilir bir mutlak zaman damgasına ve net bir olay kimliğine sahip kayıtları içe aktarın. Eklemeden önce hem tam yapılandırılmış içeriği hem de mevcut olayın zamanını ve mesajını kontrol edin: bir üst veri (metadata) uyuşmazlığı, yinelenen bir kayıt ekleme veya eski satırın üzerine yazma izni değil, açık bir çözülmemiş durumdur. Tarihsiz satırları ve eksik çok satırlı kayıtları arşivlenmiş halde tutun; fiziksel satır sayısı kayıp olay sayısı değildir.

Bir zaman/mesaj çakışması yalnızca ek kimlik kanıtıyla çözülebilir. Örneğin, iki bitişik yaşam döngüsü kaydı aynı milisaniyede farklı `workerId` değerlerini adlandırabilir. Bunları iki ayrı olay olarak ele almadan önce orijinal satırları, özetlerini ve saklanan tüm alanları karşılaştırın. Tek başına farklı bir üst veri değeri, olayın eksik olup olmadığını veya aynı olayın dönüştürülüp dönüştürülmediğini kanıtlamaz.

İncelenmiş bir kurtarmayı `resolvesGap` içeren yeni bir `HistoryManifest` olarak kaydedin: `sourceId`, `gapIndex`, `gapDigest` (`historyGapDigest` kaynağından), `evidenceDigest` ve kısa bir `explanation`. Başvuru, aynı düğüm ve kategoride halihazırda doğrulanmış, yeni kaynağın beklenen sayısına eşit bilinen pozitif bir boşluk (gap) sayısına sahip bir kaynakla eşleşmelidir. Orijinal bildirim (manifest) ve sayfa kanıtları değişmeden kalır. Bilinmeyen sayılar, değişmiş parmak izleri, rekabet eden kurtarmalar ve süresi dolmuş kayıtlar bir boşluğu kapatamaz. Yalnızca beklenen her satırı ve doğru özet zincirini (hash chain) içeren son işlem ayrı kurtarma kanıtını ortaya çıkarır. Bunlar, rastgele çözüm bayrakları kabul eden yeni bir RPC değil, incelenmiş bakım işlemleridir.

`sync_history_sources` değişmez bildirimleri ve ilerlemeyi; `sync_history_pages` ise sıralı sayfa özetlerini ve işleme (commit) sonuçlarını saklar. Bunların ayrı sağlama toplamlı (checksummed) geçiş (migration) geçmişi Omnitron/Titan/Kysera çalıştırıcısını kullanır. Sayfalar, son özeti (digest) ve toplam satır sayısı kaynak bildirimle eşleşmesi gereken bir özet zinciri oluşturur. Kaybolan bir yanıt aynı sayfayı yeniden oynatabilir; değişen veri, kırık bir zincir veya çakışan bir kimlik işlemin başarısız olmasına yol açar. Kısmi bir içe aktarma açıkça kısmi olarak kalır. Normal veri alımı (ingestion), canlı göstergeler, kaynak sayaçları ve uygulama sahipliği etkilenmez.

Kapsamı `omnitron node check <node>` ile inceleyin veya Console düğüm tanılama ekranında **Makbuzlardan önceki geçmiş · kapsam ve boşluklar** bölümünü genişletin. Her ikisi de aynı `history` DTO'sunu okur: kaynak zaman sınırları, kontrol edilen/beklenen satırlar, mevcut/geri yüklenen sayılar, doğrulama zamanı, saklanan zaman damgası hassasiyeti ve açık boşluklar. Kurtarılan bir boşluk; açıklamasını, doğrulama zamanını ve ayrı kaynak kimliğini `resolved` altında görüntüler; çözülmemiş boşluklar görünür kalır. Doğrulanmış bir kaynak aralığı daha önceki geçmişi onaylamaz. Bilinmeyen sayıda eksik satır bilinmeyen olarak kalır; boş bir kuyruk bunu sıfıra dönüştüremez.

Onarım sırasında yapılandırılmış saklama politikasına uyun. Metrik kurtarma, geçmiş ufkunun (horizon) ötesindeki noktaları reddeder. Seçilen günlük ufkunun dışındaki eksik günlükler `expiredRows` olarak sayılır ve korunan kaynak arşivlerinde kalır; yalnızca tekrar budanmak üzere yeniden eklenmezler. İşleme (commit) kanıtları her yükün kalıcı olarak saklanmasını değil, belirli bir zamandaki denetimi tanımlar. Veritabanı yedekleri, canlı tabloda ikinci bir kopya oluşturmadan mevcut günlük UUID'lerini ve tam içeriklerini bağımsız olarak kanıtlayabilir.

### Yeniden üretilebilir yerel düğüm paketleri {#reproducible-native-node-bundles}

Yerel arka plan servisi (daemon) güncellemelerini çalışan sürümün yanında hazırlayın. `package-lock.json` içeren bir paket `npm ci --omit=dev` ile kurulur; yükleyici, aday dizini yayınlamadan önce bu kilit dosyasında yapılacak herhangi bir değişikliği reddeder. Kilit dosyası olmayan eski paketler kurulum yollarını korur, ancak geçişli (transitive) bağımlılık sürümleri dondurulmaz. Tekrarlanabilir bir filo dağıtımı hazırlarken bir kilit dosyası ekleyin ve doğrulayın.

Kurulum ve etkinleştirme ayrıdır. Kurulum; arşiv özetini (hash) doğrular, yeni bir kardeş dizine kurar, CLI'ını çalıştırır ve ortaya çıkan bağımlılık ağacını kaydeder. Bu sürümün yeniden kullanılması, tam kurulum makbuzunu doğrular. Çalışan bir sürümü yerinde onarmaz. Yerel bağımlılıklar hedefin işletim sistemine, mimarisine ve Node çalışma zamanına göre derlenmeli ve test edilmelidir; macOS'ta dondurulmuş bir çalışma zamanı bir Linux paketi değildir.

Hâlâ uygulama süreçlerinin sahibi olan bir arka plan servisi (daemon), tam bir düğüm güncellemesi için kontrollü bir yeniden başlatma gerektirir. Önce tam olarak çalışan ve durdurulmuş uygulama envanterini, proje önyükleme politikasını, mevcut çerçeve (framework) sürümünü, servis birimini, özel durumu ve çoğaltma kuyruğunu yakalayın. Her uygulama, bağımlılıklarının bağımsız olup olmadığını bildirmeli veya geri döndürülebilir bir çerçeve bağlama (framework-binding) sözleşmesi sağlamalıdır. Bakımdan önce yalıtılmış kopyalar üzerinde hem aday bağlamayı hem de önceki bağlamanın geri yüklenmesini doğrulayın. Geri alma (rollback) sırasında uygulama sürümlerini, kimlik bilgilerini ve verileri koruyun; yedekten sonra toplanan girdilerin üzerine asla eski bir çoğaltma veritabanını geri yüklemeyin.

Etkinleştirmeden önce Omnitron; daha önce çevrimiçi olan uygulamaların disk üzerindeki önyükleme (bootstrap) bildirimlerini, adayın yalıtılmış okuyucusu, hizmet veren Node çalıştırılabilir dosyası, ön yükleme (preload) argümanları, çalışma dizini ve özel ortamı ile okur. Başarısız bir okuma, herhangi bir süreç durdurulmadan veya bağımlılık yeniden bağlanmadan geçişi reddeder; CLI ve Console aynı yükseltme hatasını alır. Ortam düğüm üzerinde kalır ve envanter veya kurtarma makbuzlarına yazılmaz. Aynı önyükleme yolları bir kez kontrol edilir, çevrimdışı uygulamalar içe aktarılmaz ve klasik uygulamalar bağlama ve sağlık sözleşmeleri kapsamında kalır. Okumanın toplam iki dakikalık bir zaman aşımı süresi vardır. Bu işlem yükleyiciyi mevcut uygulama bağlamalarına karşı doğrular; aday bağlamaların yalıtılmış kopyalar üzerinde test edilmesinin yerini almaz.

Bir bildirim okuması her çalışan (worker) modülünü içe aktarmaz. Yalıtılmış veya sabitlenmiş (pinned) bir uygulama çalışma zamanını değiştirmeden önce, paket özetleri ve yerel eklentilerin (native addon) yanı sıra eksiksiz fiziksel npm bağımlılık grafiğini de doğrulayın. `process`, `buffer` veya `events` olarak bildirilen bir bağımlılık, Node aynı ada sahip yerleşik bir modüle sahip olsa bile bir npm paketidir; yerleşik modülü onun yerine koyan bir bildirim özet kontrolünden geçebilirken `process/` gibi bir içe aktarmada başarısız olabilir. Her kaydın doğrulayıcısını ve bağımlılık anlık görüntüsünü yapıtlarıyla (artifact) birlikte saklayın ve uygulamaları durdurmadan önce eksik anlık görüntüleri reddedin.

Her seferinde bir düğümü güncelleyin. Bir sonraki düğüme geçmeden önce, daha önce çalışan her uygulamanın sağlığını, RPC kimlik doğrulamasını ve çoğaltma ilerlemesini doğrulayın. Tek başına çalışan bir arka plan servisi (daemon) bu kontrolü karşılamaz. [Arka uç devir iş akışı](./backend-handoff.md) yalnızca ayrı olarak hazırlanmış bir yerleşik sahip (resident-owner) geçişinden sonra kullanılabilir hale gelir; normal bir paket yükseltmesi süreç sahipliğini veya sistem hesabını sessizce değiştirmez.

### Kademeli yükseltmeler ve veritabanı değiştirme {#rolling-upgrades-and-database-replacement}

Ana düğümü (master) ve düğümleri bağımsız olarak yükseltin. Yeni ana düğümler `committedIds` ve `discardedIds` içeren sürümlenmiş bir makbuz ekler; eski düğümler bu fazladan alanı yoksayar. Yeni düğümler eski onayları (acknowledgement) kabul etmeye devam eder ve bunları doğrulanmamış olarak kaydeder. Yalnızca özel bir alıcıya gönderim (push) yapan bir çalışanın (worker), denetleyicisini yükseltmeden önce kimliği doğrulanmış çekmeyi (pull) desteklemesi gerekir. Dağıtımı ilerletmeden önce güncel bir ağ (mesh) durumu ve yeni bir makbuz olup olmadığını kontrol edin.

SQLite geçişi (migration) sırasında mevcut bekleyen kimlikler değişmeden kalır. Yeni eklenen girdiler ağ üzerinde kalıcı, rastgele bir arabellek dönemi (buffer epoch) ve sırası kullanır. Bu nedenle yeni bir yerel veritabanı, ana defterdeki (master ledger) önceki veritabanının kimlikleriyle çakışamaz. Başka bir dönemden gelen bir makbuz reddedilir. Bir veritabanı anlık görüntüsünü geri yüklemek yeni bir veritabanı oluşturmaya eşdeğer değildir: tüm durumunu birlikte geri yükleyin ve yeniden oynatmayı (replay) ana düğümle koordine edin. Tabloları kopyalamayın veya sıraları manuel olarak sıfırlamayın.

SQLite kanıtları, Titan ve Kysera tarafından desteklenen herkese açık Omnitron geçiş çalıştırıcısını (migration runner) kullanır. Şema değişiklikleri ve geçiş geçmişi birlikte işlenir (commit). Geçiş eklemelidir ve yıkıcı otomatik bir geri alması yoktur. Eski ana düğümler yeni düğüm gruplarını (batch) onaylayabilir, ancak makbuzları doğrulanmamış kalır. Bir düğüm dönem-nitelikli (epoch-qualified) kimlikler üretmeye başladıktan sonra ikili dosyasını eski sürüme düşürmek açık bir uyumluluk planı gerektirir: eski bir üretici sayısal kimliklere geri döner ve bekleyen bir girdiyi farklı bir defter anahtarı altında yeniden gönderebilir. Arka uç uyumluluk kontrolleri hem ana düğüm hem de yerel düğüm geçiş kayıtlarını kapsar. `014_replication_receipts` ana düğüm geçişi, önceki atmalar (discard) güvenilir bir şekilde çıkarılamadığı için geçmiş sonuçları doğrulanmamış olarak işaretler. Tekilleştirme (deduplication) defterinin bir saklama penceresi vardır; sınırsız bir tam olarak bir kez (exactly-once) arşivi değildir.

## Linux sistem güncellemesi teslim etme {#linux-system-delivery}

Kayıtlı bir Linux ana bilgisayarı, mevcut servisleri çalışmaya devam ederken kalifiye bir operatör ve bir ana bilgisayar planı alabilir. Teslimat ve etkinleştirmeyi ayrı onaylar olarak ele alın. Bir yönetici hesabı kullanın ve her ana bilgisayar için orijinal gelen kutusu (inbox) kimliklerini, manifest özetlerini ve incelemelerini (review) saklayın.

| Aşama | Komut | Saklanacak kanıt |
| --- | --- | --- |
| Ana bilgisayarı tanımla | `omnitron fleet rollout delivery-recipient <node>` | Sabitlenmiş yönetici kaydı. Bu komut, düğümle iletişime geçmeden denetleyici kaydını okur. |
| Alıcı arşivini kabul et | `omnitron fleet rollout import-receiver-catalog <directory>` | Orijinal arşivin yerel katalog incelemesi ve bağımsız kalifikasyon kanıtı. |
| Alıcıyı bağla | `omnitron fleet rollout import-receiver <binding>` | Seçilen alıcı için yerel gelen kutusu kimliği ve manifest. |
| Alıcıyı kur | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` bir özet (digest) döndürür. `install` ve `inspect` bu özeti ve orijinal manifesti gerektirir. Aktarım öncesi ve açma sonrası birim (volume) bütçeleri, `/root` ve `/root/.omnitron-maintenance/runtime/releases` üzerinde `runtimeReserveBytes` (kapasitenin 1/64'ü, 1–8 GiB) ile birlikte arşiv, doğrulayıcı, kaynak, kopya ve yuvarlama paylarını ayırır (tam birim okumaları mevcut olduğunda, yetersizlik retleri rol başına kesin bayt açıklarını ekler). Doğrulanmış kopyalama öncesi rezerv retleri `runtime-copy-refused` (`copy-refused.json`, denetim kaydı `refused-before-copy`) kaydeder; sonucu bilinmeyen boş bir yuva ise `passive-receiver-vacancy` (`replayAuthorized: false`) kaydeder. Orijinal kurulumu yeniden oynatmadan çözümlenmemiş bir pasif alıcıyı tamamlamak için bağımsız olarak kurulmuş bir denetleyiciyle `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> ...` kullanın. Pasif bir alıcı yüklemesini emekliye ayırmak kalıcı bir `upload-retired.json` makbuzu kaydeder; böylece sonraki katalog hazırlama (staging) işlemleri olağan katalog aktarımına geri dönmeden önce yalnızca emekliye ayrılmış yuvalar üzerinde `verify-tree` çalıştırır. Kurulum, çalışma zamanı seçimini değiştirmez. |
| Bir operatör veya plan içe aktar | `omnitron fleet rollout delivery-import <binding>` | Her teslimat için ayrı bir yerel gelen kutusu ve manifest. |
| Girdileri teslim et | `omnitron fleet rollout delivery <operation> <inboxId>` | `review` adımından alınan alıcı özetini saklayın. Bunu `operator` veya `plan` için ve sonraki `inbox-status` veya `inspect` işlemleri için kullanın. Çekirdek katalog hazırlaması (`stageCatalogRuntime`), doğrulanmış bir pasif alıcının sakladığı `runtime.tgz` dosyasını aynı baytları yeniden yüklemeden stdin üzerinden yeniden kullanır. |
| Geçişi incele | `omnitron fleet rollout system-transition prepare <inboxId>` | **plan** gelen kutusunu, manifestini, alıcı incelemesini ve yerel (native) seçim revizyonunu kullanın. Onaylamadan önce döndürülen yığınları (stack) ve uygulama ile konteyner sayılarını kontrol edin. |
| Doğrudan geçişi gözlemle, mühürle veya yeniden doğrula | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` / `system-seal <review\|seal\|observe> <inboxId>` / `system-revalidate <review\|apply\|observe> <inboxId>` | `system-preview`, saklanan çalışma zamanı önizlemelerini ve kaydedilmiş geri alma (rollback) önyüklemesini (`coldStackAdmissionProtocol: 1`, `runtimeRestartProtocol: 1`) doğrular; `observe-prepare`, hazırlamayı tekrarlamadan hata durumunda tek bir sınırlı `refusal-<hostReview>-<uuid>.json` tanılama çıktısı sunar; `observe-external --review <sha256>`, ana bilgisayarın kabul edilmiş `runtime update status --journal` makbuz özetini kullanarak henüz denenmemiş bir schema-5 planı üzerinde bağımsız olarak tamamlanmış doğrudan kurulumu mutabık kılar; `system-seal` (veya `xec update seal-deploy`), bir değiştirme başlatmadan bağımsız doğrulanmış bir operatör aracılığıyla onaylanmamış doğrudan hazırlığı mühürler; `system-revalidate` (veya `xec update revalidate-deploy`), mühürlenmiş bir korunmuş-yığın başlatma seçimini kalıcı deneme/onay/doğrulama girdileriyle (`node.system-transition.revalidate.<op>`) bağımsız bir yenileme operatörü üzerinden bir kez yeniler. |
| Linux kullanıcı yöneticisi çifti | `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Salt okunur kayıt (`user-enrollment`, `schema: 1`, `activationAuthorized: false`), kalifiye bir kullanıcı yöneticisi operatör arşivi yerleştirme (`xec host-operator --user-pair`), bir `userDeploymentPolicy` schema-1 planını gözlemleme ve teslim etme ile onaylanmış yerleşik kullanıcı-çifti (user-pair) komutunu (`kind: 'user'` ile `xec update deploy <policy>`) yürütme veya gözlemleme. |

Bunlar komut adlarıdır. Gerekli girdiler için sabitlenmiş CLI'ın `--help` çıktısını kullanın. Yalnızca geçişin `apply` komutu incelenen geçişi talep edebilir. Hem `apply` hem de `recover`, `--recipient-review` içindeki alıcı özetine ek olarak `--review` içinde orijinal hazırlık özetini gerektirir.

### Boş bir Linux ana bilgisayarını yerleşik ikincil düğüm (resident slave) olarak devreye alma {#commission-empty-linux-slave}

Kayıtlı bir `root` SSH uç noktasına sahip temiz bir **Debian veya Ubuntu x86-64** systemd ana bilgisayarı için (sabitlenmiş ana bilgisayar anahtarı ve temel kiralama/kilit araçları `flock`, `timeout`, `sync` — Node, global npm veya proje deposu klonlaması gerekmez), doğrulanmış Linux x64 `v24.10.0` dağıtımını denetleyicide bir kez yayımlayabilir ve [Console → Düğümler](./console.md#nodes) üzerinden kurulum yapabilirsiniz:

1. Denetleyicide (`$OMNITRON_HOME/runtime/releases/<readerArtifact>` konumundaki bağımsız olarak doğrulanmış yerel bir SDK'nın Node sürümü altında çalışan, sabitlenmiş `@xec-sh/linux-fs` `0.13.10` tarball paketiyle), tam sürümü kalifiye edin ve `$OMNITRON_HOME/initial-node-catalog/<artifact>` dizinine yayımlayın (`0700` dizini içinde `0600` modlu `inventory.json` ve `verify-tree`; `activationAuthorized: false` döndürür ve hiçbir zaman bir hedefle iletişim kurmaz):

   ```sh
   # Qualify via CI, download (resumable with the same private 0700 --work dir), and publish:
   pnpm exec xec publish-initial-runtime "$COMMIT" \
     --previous "$PREVIOUS_COMMIT" --work "$PRIVATE_WORK_DIR" \
     --reader-artifact "$READER_SHA256" --linux-fs "$LINUX_FS_TGZ"

   # Or publish an already-qualified sealed Linux x64 runtime directory:
   pnpm exec xec publish-initial-runtime "$COMMIT" \
     --source "$SEALED_LINUX_DIR" --artifact "$LINUX_ARTIFACT_SHA256" \
     --reader-artifact "$READER_SHA256" --linux-fs "$LINUX_FS_TGZ"
   ```

2. Kayıtlı düğümde **Console → Düğümler → Omnitron'u Kur** yolunu açın ve onaylayın. Yenilenebilir tek bir Xec dağıtım kirası (lease) altında denetleyici; işletim sistemi/mimari/systemd/disk rezervini ve önceki Omnitron birimlerinin bulunmadığını doğrular, eksik temel paketleri `apt-get` aracılığıyla kurar, `0700` izinli `/var/lib/omnitron-node` ev dizinine ve systemd linger ayarına sahip kilitli `omnitron` hesabını oluşturur, çalışma zamanını `bootstrapReceiver` üzerinden aktarıp doğrular, aşağıdaki 3 adımlı ilk sistem-çifti (system-pair) dizisini yürütür, üç rol PID'sinin tümünü (`ownerPid`, `guardianPid`, `backendPid`) ve daemon sağlığını onaylar, yönetilen güncellemeler için `/root/.omnitron/bin/node` ve `config.json` dosyalarını kaydeder, yeniden başlatma için `omnitron-owner.service` ve `omnitron-daemon.service` birimlerini etkinleştirir ve doğrulayıcıyı korurken geçici hazırlama dosyalarını temizler.

Servis hesabı için köksüz (rootless) Docker halihazırda çalışıyorsa (`/run/user/<uid>/docker.sock`), ilk sistem hazırlığı bunun doğrulanmış `DOCKER_HOST` değerini özel denetim kaydı içine sabitler; iş yükü olmayan dokunulmamış bir ilk ikincil düğümde Docker hiç kurulu değilse, Docker veya bir iş yükü eklenene kadar [`DockerHealthIndicator`](./observability.md#dockerhealthindicator) `healthy` (`source: 'not-required'`) durumunu bildirir.

Boş bir Linux ana bilgisayarını manuel olarak devreye alırken (hem sistem hem de kullanıcı systemd yöneticileri `omnitron-owner.service` ve `omnitron-daemon.service` birimlerinin mevcut olmadığını bildirirken), ayrılmış üç adımı doğrudan çalıştırın:

1. Adanmış root olmayan servis hesabı altında (`OMNITRON_HOME` değeri hesabın `~/.omnitron` dizinine eşit olacak şekilde), yalnızca yerleşik ikincil düğüm ilkesini (`runtime/initial-slave.json` tarafından izlenen, `executionHost.enabled: true` ayarlı `config.json`) inceleyin ve yazın: `omnitron --json service initialize-system-slave --check` ardından `omnitron --json service initialize-system-slave <review>`.
2. Aynı adanmış hesap altında, `omnitron service install --scope system --prepare` ile sistem birimlerini hazırlayın, ardından ilk özel denetim kaydını (`runtime/initial-supervision.json` tarafından izlenen `supervision.json` ve `execution/`) yayımlayın: `omnitron --json service publish-initial-system-plan --check` ardından `omnitron --json service publish-initial-system-plan <review>`.
3. Ana bilgisayar yöneticisi (`root`) olarak (`HOME=/root` içeren ve `OMNITRON_HOME`, `NODE_OPTIONS` veya `NODE_PATH` içermeyen temiz bir ortamda bağımsız doğrulanmış bir çalışma zamanı kullanarak), durdurulmuş `/etc/systemd/system` birim çiftini inceleyin, kurun veya gözlemleyin (`/var/lib/omnitron-system-pair` altına işaretçiler yazar ve `partial` durumunda `1` çıkış koduyla sonlanır): `omnitron --json service system-pair-initial <review|install|observe> --publication <base64url> [--review <digest>]`.

Linux systemd üzerinde (birebir `systemd-run` argümanları kullanılarak systemd 249 dahil) her üç rolün de katılımsız doğrudan soğuk A→C değişimi için, aday C `directPairRestartProtocol: 1` bildirdiğinde (en az 30 saniye boyunca 3 sağlıksız kontrolden sonra otomatik geri almayı prova eden, iki ardışık yerel derleme makbuzu `[A, C]` ile Node `22.23.4` veya `24.10.0` üzerinde kalifiye edilmiş) `xec update deploy <policy>` veya `xec update host-auto <policy>` kullanın. `xec update deploy`, bir sonraki ilke kaydı için `acceptedUnits` değerini (owner/guardian birim SHA-256 parmak izleri) `operation.json` içinde kalıcı hale getirir; hazırlama (staging) öncesinde, kabul sırasında ve geri almada onaylanmış uygulama ağacı yer değiştirmelerini doğrulamak için ilkede `releaseTrees` alanını destekler ve kalıcı kabulden sonra yalnızca doğrulanmış yinelenen gelen kutusu `runtime.tgz` dosyalarını temizler (buna karşın `receiverRetentionProtocol: 1` desteğine sahip olağan ardıl alıcı kurulumları, yeterli RPC bütçesi kaldığında yalnızca önceki yüklemenin yinelenen `source/` ve `runtime.tgz` öğelerini kira altında emekliye ayırır — `inspect` sırasında bunu asla yapmaz — ve onaylanmış Linux sistem veya kullanıcı kapsamlı soğuk güncellemelerden sonra denetleyici otomatik olarak ardışık kabul edilmiş dağıtım kenarlarını türetir ve ayrı bir saklama kirası gönderir — `service system-transition retire --retention <hex>` veya `service user-pair-retention --request <hex>` — geçersiz kılınan çalışma zamanını ayırıp kaldırmadan ve `node.runtime.retention` denetim kaydını oluşturmadan önce dört yerel SQLite deposunun tamamını, etkin süreçleri ve mevcut/geri alma/önyükleme yapıtlarını doğrular). Büyük yapıtları aktarmadan önce `pnpm exec xec host-usage --node-id <uuid> --fingerprint <pin> [--tree root|outside-service|outside-workers|producer|service-data|runtime|capacity]` ile ayrılmış ana bilgisayar disk kullanımını inceleyin (sınırlı boşta-öncelikli GNU `du` veya `--tree capacity` ile `/` ve `/home` için `df` kapasite/inode bilgilerini çalıştırmadan önce SSH sabitini kontrol eden salt okunur bir Pipeline oluşturur). Linux kullanıcı yöneticisi ana bilgisayarları (`kind: 'user'`) için, kayıtlı ana bilgisayarı `omnitron --json fleet rollout user-enrollment <file>` ile salt okunur olarak inceleyin, doğrulanan operatör arşivini `xec host-operator <commit> ... --user-pair [--native-archive <file>]` ile `$OMNITRON_HOME/user-pair-operators/<review>` altına kaydedin ve tek incelemeli arka uç hazırlaması, sürüm/alıcı sabitlenmiş ağ geçidi bekletme/doğrulama/bırakma (`omnitron stack maintenance --user-hold <hex>`), yerleşik kullanıcı-çifti devri (`verifyManagedBoot`) ve daha önce emekliye ayrılmış ölü bir yükleyicinin yayımlanmamış en fazla bir `.install-<token>` kopyasının kabul sonrası emekliye ayrılması için `xec update deploy <policy>` çalıştırın. İncelenmiş bir `NATIVE.json` dosyasına karşı arşiv indirmelerini okuyucu kilitlerinden ayırmak veya özel olarak doğrulanmış bir GitHub Actions ZIP dosyasını yeniden kullanmak için `xec update fetch <commit> ... [--baseline-catalog <file>] [--native-archive <file>]`, onaylanmamış bir doğrudan hazırlamayı yeniden oynatmadan mühürlemek için `xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run | --review <digest> [--observe]]`, mühürlenmiş bir korunmuş-yığın başlatma seçimini bağımsız bir yenileme operatörü üzerinden bir kez yenilemek için `xec update revalidate-deploy <node-id> <request-id> --pins <file> --renewal <file> [--dry-run | --review <digest> [--observe]]`, kabul edilmiş bir doğrudan kurulum veya doğrulanmış geçmiş yer değiştirme sonrasında yerel günlükteki bayatlamış bir `pending: 'prepare'` girdisini emekliye ayırmak için (asla belirsiz bir `apply` için değil) `xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>]` ve servis hesabının seçtiği CLI için `runuser` aracılığıyla root yetkisini bırakan `0700` izinli bir başlatıcı oluşturmak için `xec host-client` kullanın.

**Bir yanıt kaybolursa**, aynı gelen kutusunu koruyun. Alıcı kurulumu için `receiver inspect` kullanın. Pasif teslimat için `delivery inbox-status` ile `delivery inspect` çıktılarını karşılaştırın. Bir geçiş için, kurtarma (recovery) seçeneğini değerlendirmeden önce `system-transition status` / `observe` komutlarını ve orijinal örnek (instance) ile operatör makbuzlarını kontrol edin. Başka bir apply isteği göndermek, halihazırda devam eden bir geçişi kesintiye uğratabilir.

### Ana makinenin devraldığı nokta {#linux-host-operations}

Alıcı tarafta `omnitron service system-delivery`, dosyaları almadan önce kayıtlı uç noktayı, hesabı ve fiziksel örneği kontrol eder;
`omnitron service receiver-completion` ve `omnitron service receiver-retention`
pasif alıcı tamamlama ve önceki yükleme temizliğini yönetir;
`omnitron service system-preview`, hizmet hesabı altında hem saklanan çalışma zamanı önizlemelerini hem de
kaydedilmiş geri alma önyükleme kontrollerini okur; ve
`omnitron service system-transition` (`prepare`, `apply`, `recover`,
`observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`,
`verify-forward`, `--retention <hex>` ile `retire`) gözden geçirilmiş bir
systemd çifti geçişini denetler (onaylanmamış doğrudan hazırlıkları mühürleyen gizli `omnitron service system-seal` ve mühürlenmiş, korunmuş yığın başlatma seçimini bir kez yenileyen gizli `omnitron service system-revalidate` ile birlikte). Boş ana makine
kurulumunda, ayrılmış hesap `initialize-system-slave` ve
`publish-initial-system-plan` komutlarını, root yöneticisi ise
`system-pair-initial` komutunu çalıştırır. Linux kullanıcı yöneticisi (user-manager) ana makineleri için
`omnitron service user-enrollment` (salt okunur), `omnitron service user-operator`,
`user-pair-prepare`, `user-pair-import`, `user-pair` (`execute`, `observe`),
gizli `omnitron service user-pair-maintenance` çalışanı ve gizli
`omnitron service user-pair-retention` çalışanı; salt okunur kaydı,
kiralanmış operatör yerleşimini, plan bağlamayı, ağ geçidi bekletmelerini, tek kullanımlık yürütmeyi ve
yerini yeni sürüme bırakan çalışma zamanının emekliye ayrılmasını yönetir. Ana makine tarafındaki mutabakat, kesintiye uğramış bir işlemi inceleyebilir.
Harici değiştirme sonrasında ileri önyükleme ayrı bir `review-forward`
özeti gerektirir. `omnitron service system-transition-worker`, geçiş mekanizması tarafından
başlatılan gizli bir çalışandır. Manuel olarak çağırmayın.

Yeterlilik girdileri, kabul koşulları, replika kapasite politikaları ve kurtarma prosedürleri için [0.4.51 ana makine yükseltme kılavuzuna](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/HOST-UPGRADES.md),
[alıcı tamamlama kılavuzuna](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/docs/receiver-completion.md),
[dağıtım kılavuzuna](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/DEPLOYMENT.md) ve
[küme kapasitesi kılavuzuna](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/CLUSTER-CAPACITY.md)
bakın.

### Küme kapasitesi ve kademeli kabul {#cluster-capacity-and-rolling-admission}

Gerekli replikaları (en yüksek bağlantı sayısı, saniyedeki en yüksek istek sayısı ve güvenlik payından `serving + reserveNodes`) ve isteğe bağlı minimum ana makine maliyetini hesaplamak için `omnitron.config.ts` içindeki bir yığında isteğe bağlı `capacity` (`StackCapacity`) alanını bildirin. Kademeli küme
dağıtımları, `required - 1` adetten daha az diğer hazır ana makine
(`<= 30s` veya daha yeni gözlemlere sahip) kalırsa otomatik olarak duraklatılır; önce geçiş sahibine, ardından
onaylanmış boş veya durdurulmuş yuvalara öncelik verir ve düğüm bazlı seçimden önce yığın genelindeki Redis veritabanı tahsisini sabitler. Eklemeleri
`omnitron topology capacity <project> <stack> [--draft]` ile inceleyin ve hazırlayın.

## Çok bölgeli desenler {#multi-region-patterns}

Bağımsız her bölge için ayrı bir küme kimliği ve yetki veritabanı kullanın. Tek bir
bölgeler arası kontrol düzlemi, her katılımcının kendi kira süresi bütçesi içinde aynı
yazılabilir birincil sunucuya ulaşmasını gerektirir. Bağımsız olarak yönetilen düğümler, bir kümeye kaydolmadan
filo envanterini ve replikasyonu kullanabilir.

## Bağlantı kaybı ve veritabanı yük devretme {#connectivity-loss-and-database-failover}

Bölünmüş bir denetleyici, yenileme başarısız olduğunda veya yerel son süre dolduğunda kullanılabilir yetkisini kaybeder. Yetkili birincil sunucuyu okuyamayan bir çalışan
yeni bir durdurma etkisini reddeder. Okunabilir bir yedek sunucu durdurmaya yetki veremez.
Bir veritabanı kurtarmasından sonra, geri yüklenen kira geçmişini alıcılar tarafından kabul edilen dönemlerle (epoch) karşılaştırın. Daha eski bir dönem veya aynı dönemdeki çakışan bir örnekleme
mutabakat gerektirir. Kısmi bir işlemi yeniden denemeden önce mevcut uygulama sahiplerini koruyun ve
düğüm alındılarını inceleyin.

## İşlemler {#operations}

| Hedef | Komut |
| ----- | ----- |
| Küme durumunu kontrol et | `omnitron cluster status` |
| Mevcut liderliği bırak (yönetici) | `omnitron cluster step-down` |
| Bir düğüm kaydet | `omnitron node add --name N --host H ...` |
| Tüm düğümleri kontrol et | `omnitron node check` |
| Filo üyelerini ve bekletmeleri listele | `omnitron fleet list` |
| Bir yerleşim bekletmesi koy (boşaltma) | `omnitron fleet drain <member-id> [--apply]` |
| Boşaltılmış bir üyeyi sürdür | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| Çevrimdışı ve boşaltılmış bir üyeyi serbest bırak (yönetici) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Düğüm bazlı bağlantı kontrolü | `omnitron node check <id>` |
| Uyarı iletimi tatbikatı | `omnitron node alert-drill <node> [--reconnect]` |
| Çalışan metriklerini uzlaştır | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Filo durumu | `omnitron fleet status` |
| Filo sağlığı | `omnitron fleet health` |
| Filo metrikleri | `omnitron fleet metrics` |

## Kaçınılması gereken desenler {#anti-patterns}

- **Gözlemlenen bir lideri daha sonraki bir etki için yetki olarak kabul etmek.** Veritabanı işleminde veya uzak alıcıda
  güncel bir dönem (epoch) zorunlu kılın.
- **Tek bir koordinasyon ad alanındaki denetleyiciler için bağımsız veritabanları kullanmak.** Tüm
  adaylar, kurtarması dönemleri koruyan tek bir yazılabilir yetki kullanmalıdır.
- **Eski eş oylamasını PostgreSQL kiralarıyla karıştırmak.** Koordineli işi kabul etmeden önce tüm etkin
  katılımcıları gözden geçirilmiş bir plan üzerinden geçirin.
- **Süresi dolmuş kira satırlarını silmek.** Bu, çitleme (fencing) dönemlerini sıfırlar; geçmişini silmeden
  sahipliği serbest bırakın.
- **Sınırsız havuz/kilit beklemeleri.** Sonlu havuz edinme son süreleri yapılandırın;
  kira işlemleri zaten SQL ifadelerini ve kilit beklemelerini sınırlar.
- **`OmnitronSync` hizmetini düşük gecikmeli RPC olarak görmek.** Nominal 15 saniyelik ana çekme temposuna sahip toplu (batch)
  replikasyondur. Gerçek zamanlı
  süreçler arası koordinasyon için ilgili hizmete doğrudan RPC
  kullanın.
- **Bir ikincil düğümün `data/daemon-state.db` dosyasını düzenleyip yayılmasını beklemek.**
  İkincil düğümler, ana yapılandırmanın alt akışıdır. Düzenlemelerin üzerine bir sonraki senkronizasyonda
  yazılır.

## Ayrıca bakınız {#see-also}

- [Mimari](./architecture.md#cluster-subsystem) — kümenin
  uyduğu yer
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Hizmetler referansı](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Arka plan hizmeti](./daemon.md#daemon-configuration) — küme yapılandırma alanları
