---
sidebar_position: 9
id: "tr/omnitron/cluster"
slug: "/tr/docs/omnitron/cluster"
title: "Küme + Filo"
description: "Çok düğümlü Omnitron — lider seçimi, durum çoğaltma, filo operasyonları."
locale: "tr"
canonicalId: "omnitron/cluster"
canonicalSha256: "75f3a77753550f1c"
---

# Küme + filo {#cluster-fleet}

Omnitron'u birden fazla düğümde çalıştırdığınızda koordinasyonu iki alt sistem sağlar: **küme** (lider seçimi, kontrol düzlemi tutarlılığı) ve **filo** (düğüm envanteri, düğümler arası sorgular).

Bu sayfa her ikisini de kapsar. Tek düğümlü operatörler bu bölümü atlayabilir — `cluster.enabled: true` ayarlanmadan veya filo düğümleri kaydedilmeden bunların hiçbiri çalışmaz.

`apps/omnitron/src/cluster/` ve `apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts` ile doğrulanmıştır.

Owner, guardian, düğüm topolojisi ve Console terminolojisine görsel bir giriş için [mimari kılavuzu](./architecture.md) ile başlayın.

## İki rol, iki katman {#two-roles-two-layers}

| Katman | Kavram | Servis kimliği |
| ------ | ------ | -------------- |
| Küme | Küçük bir daemon kümesi arasında lider / takipçi | `OmnitronCluster` |
| Filo | Düğüm envanteri, düğümler arası filo operasyonları | `OmnitronFleet`, `OmnitronNodes` |
| Durum eşitleme | Daemon'dan daemon'a toplu çoğaltma | `OmnitronSync` |

`role: master` rolündeki bir daemon kontrol düzlemidir. `role: slave` rolündeki bir daemon otonom olarak çalışır ve `OmnitronSync` üzerinden master'a geri senkronize olur. İsteğe bağlı küme koordinasyonu, `OmnitronCluster` aracılığıyla mevcut veritabanı kiralama (lease) sahibini gözlemler; uygulama sahipliğini otomatik olarak devretmez.

## Ne zaman hangisi kullanılmalı {#when-to-use-what}

| Kurulum | Kullanım |
| ------- | -------- |
| Tek makine, HA gerekmez | Hiçbiri — varsayılan `role: master`, küme yok |
| Birden fazla makine, lider kavramı yok (her daemon bağımsız) | Filo — düğümleri kaydedin, aralarında sorgu çalıştırın |
| Paylaşılan bir otorite gözlemi gerektiren birden fazla denetleyici | İsteğe bağlı PostgreSQL kiralama koordinasyonu; harici etkiler yine alıcı çitlemesi (fencing) gerektirir |
| Merkezi bir master'a senkronize olan otonom uçlarla çok bölgeli kurulum | Filo + master-slave rol deseni (küme gerekmez) |

## PostgreSQL otoriteli koordinasyon {#postgresql-authoritative-coordination}

`LeaderElection` artık isteğe bağlı `@omnitron-dev/titan-database/coordination` sağlayıcısını kullanır. `titan_database_leases` içindeki bir satır denetleyici kimliğini, her süreç ömrü için yeni bir enkarnasyonu (incarnation), kalıcı bir ondalık dönemi (epoch) ve PostgreSQL tarafından ölçülen süre sonunu kaydeder. `016_cluster_lease` migrasyonu bu tabloyu Omnitron'un migrasyon cephesi (facade) üzerinden oluşturur. Sağlayıcı başlangıç sırasında tablo oluşturmaz.

Bu, önceki eşler arası seçim (peer-election) uygulamasının yerini alır. `requestVote` ve `leaderHeartbeat` artık RPC metotları değildir. Uzaktaki bir çağrıcı kendini lider ilan edemez, bir dönemi değiştiremez veya seçimleri bastıramaz. Kalan tüm küme RPC metotları kimliği doğrulanmış otorite gerektirir.

Edinme ve yenileme eşzamanlı olarak işlenir. Adaylar aynı veritabanı satırı üzerinden sıraya girer; bir kiralamanın serbest bırakılması dönemi silmek yerine korur. Yeni bir sahip daha yüksek bir dönem alır. Süresi dolmuş bir yetki yenilenemez ve eski bir sahip kendisinden sonraki sahibin kiralamasını serbest bırakamaz. Ondalık dizeler, JavaScript'in güvenli tamsayı aralığının üzerindeki dönemleri korur.

PostgreSQL, [çakışma duyarlı ekleme](https://www.postgresql.org/docs/current/sql-insert.html), [satır kilitleme](https://www.postgresql.org/docs/current/explicit-locking.html) ve [veritabanı saati](https://www.postgresql.org/docs/current/functions-datetime.html) sağlar. Tüm adaylar aynı yazılabilir veritabanını kullanmalıdır. Veritabanının kurtarma/yük devretme (failover) politikası işlenmiş dönemleri korumalıdır. Bu, bağımsız bir Raft çoğunluğu (quorum) veya çoğaltılmış bir Omnitron komut günlüğü değil, veritabanı destekli koordinasyondur.

### Otorite ve etki çitlemesi {#authority-and-effect-fencing}

Bir çalışan (worker), yönetilen bir yığın (stack) durdurma işlemini yalnızca denetleyicinin Ed25519 imzasını doğruladıktan ve yazılabilir PostgreSQL birincil sunucusundaki mevcut kiralamayı okuduktan sonra kabul eder. İmzalı plan; kayıtlı küme ve düğümü, kaynak proje ve yığını, owner revizyonunu, uygulama nesillerini, değişmez konteyner kimliklerini ve süre sonunu birbirine bağlar. Çalışan, kabul edilen en yüksek dönemi kalıcı durumunda tutar. Uygulama kapatma, altyapı emekliye ayırma ve konteyner kaldırma adımları arasında otoriteyi yeniden kontrol eder. Kaybedilen bir kiralama kısmi bir durdurmaya yol açabilir. Devam etmeden önce düğüm bazındaki sonucu inceleyin ve mevcut liderden yeni bir plan alın. Devirden önce kabul edilen işler tamamlanabilir. Ulaşılamayan bir düğüm onaylanmamış olarak kalır.

Aynı PostgreSQL işlemi (transaction) içindeki etkiler için `PostgresLeaseStore.withLease` kullanın. Alıcı protokolü `stack.stop` ve `stack.resume-installed` işlemlerini destekler. Kurtarma; son düğüm durdurmasını, uygulama nesillerini, tutulan sürümü, başlatma yapılandırmasını ve yerleşimi yeni bir imzalı operasyona bağlar. Her düğüm, owner'ını açmadan önce ve her başlatmayı göndermeden önce canlı kiralamayı kontrol eder. Önceden kabul edilmiş bir başlatma, liderlik devri sırasında tamamlanabilir. Sonraki başlatmalar güncel otorite gerektirir. Bir kurtarma planının beş dakikalık bir kabul penceresi vardır. Yeni dağıtımlar ve altyapı sağlama (provisioning) için ayrı alıcı bağdaştırıcıları gerekir. Bkz. [Kurulu uygulamaları sürdürme](./projects.md#resume-installed-applications). Durum bilgili yük devretme (stateful failover) ayrıca veri servisi tarafından zorlanan bir çit (fence) gerektirir. Bkz. [teslimat kapıları](./release-readiness.md).

Denetleyici, ana bilgisayarın askıya alınmasına karşı monotonik zaman ve duvar saati süre sonu koruması kullanarak (ve bir kiralamayı uzatmadan önce `NodeLease.authorizeRenewal` kontrolünü yaparak) yerel güncelliği veritabanı isteğinden **öncesinden** sınırlar. Gecikmiş bir yanıt yeni bir tam kullanım ömrü başlatamaz. Veritabanı arızası, kaybedilen yenileme veya süresi dolmuş onay, denetleyiciyi takipçi konumuna düşürür. Bekleyen istekler, kapatma veya operatör tarafından istenen bir görevden çekilme (step-down) sonrasında onu yeniden canlandıramaz.

### Denetleyici veya çalışan kaydetme {#enroll-a-controller-or-worker}

Paylaşılan otorite veritabanına `016_cluster_lease` Omnitron migrasyonunu uygulayın. Daemon servis ortamını `OMNITRON_CLUSTER_DATABASE_URL` ile yapılandırın. Denetleyicilere `titan_database_leases` üzerinde `SELECT`, `INSERT` ve `UPDATE` yetkisi verin. Çalışanlar yalnızca `SELECT` gerektirir. Uzak bağlantılar `sslmode=verify-full` gerektirir. Onaylanmış kiralama yazmalarını koruyan bir veritabanı yük devretme politikası kullanın.

Örneğin özel `$OMNITRON_HOME/config.json` dosyasında aşağıdaki alanları ayarlayın. Katılımcılar arasında aynı küme kimliğini ve her kurulum için benzersiz, kararlı bir alıcı kimliği (recipient ID) kullanın. Yığın topolojisinde her hedefin eşleşen `nodeId` değerini sabitleyin. Bir düğümün adresi, tahsisi kabul eden kimlikten bağımsız olarak değişebilir.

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

İki zamanlama alanı isteğe bağlıdır. Her kiralama en az üç kalp atışı (heartbeat) aralığını kapsamalıdır. Denetleyiciler ayrıca seçim için yerel bir filo kimliğine ihtiyaç duyar. Bir çalışanın kalıcı kaydı, yeniden başlatmada eksik bir yapılandırmayı veya farklı bir kimliği reddeder. Sıradan tek denetleyicili filolar varsayılan devre dışı modu kullanabilir.

## `OmnitronCluster` RPC servisi {#omnitroncluster-rpc-service}

| Metot | Yetki | Etki |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin veya kontrol düzlemi servisi | Koordinasyon, otorite nedeni, dönem, gözlemlenen lider ve kiralama güncelliği |
| `stepDown()` | administrator | Yerel olarak düşür, bu dönemi serbest bırak ve yeniden yarışmadan önce bir kiralama aralığı kadar bekle |
| `isLeader()` | viewer/operator/admin veya kontrol düzlemi servisi | Bu denetleyicinin şu anda onaylanmış güncel bir yetkiye sahip olup olmadığı |

```bash
omnitron cluster status
omnitron cluster step-down
```

Durum çıktısı; `coordination: 'postgres-lease'`, `authority`, `reason`, `leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` alanlarını ve bu arka uç tarafından desteklenen alıcı operasyonlarını `fencedOperations` içinde içerir. Otomasyonda `omnitron --json cluster status` komutunu kullanın. `participant`; denetleyici, kayıtlı çalışan ve tekil (standalone) daemon ayrımını yapar. Çalışanlar kayıtlı kimliklerini bildirir. Tanılama servisi olmayan eski bir eş (legacy peer), bilinmeyen katılım ve sıfırdan farklı bir CLI çıkış kodu üretir. Kurtarma ön kontrolü, süreç sahibinin yeteneklerini ve tutulan kanıtları ayrı ayrı denetler. `term` ondalık bir dönem dizesidir veya hiçbir otorite gözlemlenmediğinde `null` olur. Süresi dolmuş bir gözlemin `leaderId` değeri yoktur. Eski `votedFor` alanı kaldırılmıştır. CLI, Console'un düğüm tanılamalarına döndürülen aynı otorite ve nedenleri bildirir.

Bir kiralama serbest bırakma işlemi onaylanamazsa, görevden çekilme (step-down) başarısızlık bildirir; yerel denetleyici düşürülmüş durumda kalır ve veritabanı kiralamasının süresi normal şekilde dolar. Asla başka bir denetleyicinin şimdiden devraldığını iddia etmez. Süreç kapatma da otoriteyi serbest bırakmadan önce bekleyen edinme/yenileme sonuçlarını geçersiz kılar.

### Yükseltme sınırı {#upgrade-boundary}

Bir arka ucu değiştirmeden önce eklemeli şema genişletmesini hazırlayın ve doğrulanmış bir geri alma (rollback) yapıtı saklayın. Mevcut master/slave süreçlerinin küme koordinasyonunun etkinleştirilmesine ihtiyacı yoktur. Etkinleştirilmiş bir kontrol düzleminde eski eşler arası seçim denetleyicileri ile kiralama denetleyicilerini karıştırmayın: yeni koordinasyon modunu kabul etmeden önce tüm katılımcılarda eski seçimi devre dışı bırakın. Bu değişiklik tek başına çalışan iş yüklerini aktarmaz ve durum bilgili yük devretmenin güvenli olduğunu kanıtlamaz.

## Yapılandırma eşitleme — `ConfigSyncService` {#config-sync--configsyncservice}

Daemon, bir denetleyicide küme başlatması başarılı olduğunda bir yapılandırma karması (hash) izleyici oluşturur. İzleyici, karşılaştırma ve eşitleme yardımcıları sunar. Ekosistem dosyalarının denetleyiciler arasında otomatik dağıtımı daemon başlatmasına bağlı değildir. İncelenmiş bildirimleri her denetleyicide bağımsız olarak sağlayın.

## `OmnitronFleet` RPC servisi — düğüm envanteri {#omnitronfleet-rpc-service--node-inventory}

Kümelerden ayrıdır. Filo, kayıtlı düğümlerden oluşan herhangi bir kümedir; lider seçimine ihtiyaç duymazlar.

| Metot | Yetki | Etki |
| ------ | ---- | ------ |
| `listNodes()` | viewer | Tüm kayıtlı filo düğümleri |
| `getNode({nodeId})` | viewer | Kimliğe göre tek düğüm |
| `getSummary()` | viewer | Toplu sağlık durumu, sayılar |
| `registerNode(registration)` | operator | Filoya bir düğüm ekle |
| `removeNode({nodeId})` | operator | Kaldır |
| `setRole({nodeId, role})` | operator | Yükselt / düşür |
| `drainNode({nodeId})` | operator | Uç nokta yerleşim bekletmesi uygula (`{ success, drainRevision }`); çalışan süreçler ayakta kalır |
| `resumeNode({nodeId, drainRevision})` | operator | Düğüm kalp atışı güncel (`<= 30s`) ve `drainRevision` eşleşiyorsa yerleşim bekletmesini temizle |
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

`FleetSummary` ayrıca çevrimiçi/çevrimdışı sayıların yanında `drainingNodes` bilgisini de raporlar. Boşaltma (draining), tam olarak o uç noktaya (`host` büyük/küçük harf duyarsız + `port`) bir kabul bekletmesi koyar; böylece yeni yerleşimler burayı atlarken çalışan iş yükleri açıkça taşınana veya durdurulana kadar çevrimiçi kalır.

### Filo canlılığı {#fleet-liveness}

Master zamanlayıcı, kendi kayıtlı satırını yapılandırılan sağlık kontrolü aralığında günceller. Uzak sağlık ve bağlantı bilgileri, kayıtlı düğümlere yapılan kontrollerden ve kimliği doğrulanmış ağ (mesh) gözlemlerinden gelir. Bir çağrıcı, yalnızca kimliğini vererek rastgele bir düğümün canlılığını güncelleyemez.

Filonun çevrimdışı algılama eşiği `DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs` (varsayılan `90_000 ms`) tarafından belirlenir.

## `OmnitronNodes` — genişletilmiş düğüm yönetimi {#omnitronnodes--extended-node-management}

Filo servisi canlı kayıt defterini tutar; `OmnitronNodes` ise **kayıtlı envanteri** (bildirilen düğümler, SSH kimlik bilgileri, sağlık geçmişi) tutar. Kesişimleri olsa da farklı amaçlara hizmet ederler.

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
- **Linux dağıtım ve kayıt (admin)**: `inspectUserEnrollment`,
  `completeSystemReceiver`, `sealSystemPreparation` ile birlikte teslimat,
  önizleme, geçiş ve kullanıcı-çift operasyonları (toplam 56 herkese açık metot).

### Çalışma süresi çubukları {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})`, zaman dilimlerine ayrılmış geçmiş sağlık verilerini döndürür. Web uygulaması bunu yeşil/sarı/kırmızı erişilebilirlik çubukları için kullanır.

| Parametre | Varsayılan (RPC metodu) |
| --------- | ----------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (dilim başına 5 dk) |

Her dilim, ping / omnitron çalışma süresini `0.0–1.0` yüzdesi olarak raporlar. (Daemon'ın sağlık izleme çalışanı daha uzun bir saklama penceresi tutar — `retentionDays: 90`, `uptimeIntervalMs: 86_400_000` — ancak bunlar bu metodun varsayılan pencerelemesini değil, kontrol depolamasını yönetir.)

## Durum senkronizasyonu — `OmnitronSync` servisi {#state-sync--omnitronsync-service}

Master-slave replikasyon mekanizmasıdır. Slave düğümler metrikleri, günlükleri (log), izleri (trace) ve uyarı olaylarını yerel olarak toplar. Master, kimliği doğrulanmış Netron bağlantısı üzerinden her 15 saniyede bir yığınları (batch) çeker, bunları içeri alır ve ardından kabul edilen, yinelenen veya açıkça reddedilen (discarded) kimlikleri onaylar. Başarısız olan kayıtlar bekleyen (pending) durumda kalır.

| Yöntem | Etki |
| ------ | ------ |
| `drainBuffer({limit?})` | Slave tarafında: periyodik senkronizasyonu beklemeden bekleyen verileri çeker |
| `ackDrained({ids, receipt?})` | Kimlikleri atomik olarak serbest bırakır ve işlenmiş (committed), reddedilmiş veya doğrulanmamış (unverified) sonuçlarını kaydeder |
| `getSyncStatus()` | Ölçülen kuyruk baytları/yaşı, kalıcı alındı geçmişi, kesintisiz ilerleme ve kaydedilen kayıplar |

Saklanan geçmiş için [denetleyici uzlaştırması](#reconcile-historical-metric-receipts) üzerinden `readUnverifiedMetrics` ve `acknowledgeReconciliation` yöntemlerini kullanın. Yalnızca makinelere yönelik `issueAlertDrill` ve `inspectAlertDrill` yöntemleri ise [uyarı teslimat tatbikatının](./observability.md#alert-drill) worker tarafını sağlar.

### Bağlantı kimlik bilgileri {#connection-credentials}

Kayıtlı düğümler için denetleyici, daima daemon'a bir Xec SSH tüneli açar ve bearer belirtecini (token) yalnızca sayısal loopback dinleyicisine sunar. Tek başına erişilebilir bir genel TCP bağlantı noktası yalnızca canlılık (liveness) yoklamasına izin verir. Yerleşik mesh arayıcısı (dialer), her düğüm için beş dakikalık bir `service_role` kimlik bilgisi üretir. Bu kimlik bilgisini süresi dolmadan 30 saniye önce aynı Netron eş (peer) bağlantısı üzerinde yeniler; eşzamanlı çağrıları ve heartbeat okumalarını birleştirir. SSH tüneli ve çalışan işlemler yerinde kalır. Düğüm, her çağrıda imzalı kimliği ve süresinin dolup dolmadığını bağımsız olarak denetler.

Kimlik bilgisi yenilemesi için on saniyelik bir zaman sınırı vardır. Başarısızlık, bekleyen işlemin gönderilmesini engeller ve yeni bir kimlik bilgisiyle yeniden bağlanır; bir uygulama mutasyonunu (değişiklik işlemini) tekrarlamaz. Reddedilen bir imza önbelleğe alınmış düğüm imzalama gizli anahtarını temizlerken, bir aktarım (transport) zaman aşımı gizli anahtarın yanlış olduğunu iddia etmez. Mesh durumu, kimlik bilgisi materyalini açığa çıkarmadan `credentialExpiresAt`, `credentialRefreshedAt` ve `lastCredentialError` alanlarını sunar. CLI ve Console, süresi dolmuş bir kimliği sağlıklı ve kimliği doğrulanmış bir bağlantıdan ayırt eder.

Çağrı başına belirteç süre sonunu devreye alırken düğümlerden önce master'ı güncelleyin: daha eski master'lar, kabul edilmiş bir eşin kimliğini yenileyemez. Özel bir arayıcı `refreshCredential` ve `expiresAt` sağlayabilir; yenilenemeyen kimlik bilgileri süre dolduktan sonra yeni bir bağlantı gerektirir. Kimliği doğrulanmamış düz bir bağlantı canlılığı yoklayabilir ancak replikasyon yapamaz.

Mesh kimlik doğrulaması, uzak daemon'ın sonlu bir süreye sahip bir `service_role` sorumlusunu (principal) onaylamasını gerektirir. Bir ping erişilebilirliği kanıtlar. Kabul için bir sürüm (release) versiyonu okumak, bir giden kutusunu (outbox) yoklamak ve komut göndermek kimliği doğrulanmış bir eş gerektirir. Aynı daemon adresini işaret eden birden fazla kayıtlı düğüm kimliği, kayıt belirsizliği giderilene kadar o adresi kontrol için kullanılamaz durumda bırakır.

Yığın (stack) dağıtımları, mesh ile aynı kayıtlı daemon ana bilgisayarını, bağlantı noktasını ve isteğe bağlı düğüm kimliğini kullanır. Bir kayıt defteri veya güven deposu (trust-store) hatası, SSH gönderiminden önce dağıtımı durdurur.

SSH önyüklemesi (bootstrap) için, onaylamadan önce gözlemlenen ana bilgisayar parmak izini bağımsız olarak güvenilen bir kopyayla karşılaştırın. Otomasyon, tam olarak ilgili ana bilgisayar, SSH bağlantı noktası ve kullanıcı için kayıtlı sabitlemeyi (pin) kullanır. Bir sabitleme olmadığında Xec, denetleyici hesabının `known_hosts` dosyasında eşleşen mevcut bir girdi gerektirir. Yeni bir makine, kimlik bilgilerini alabilmeden önce açık bir güven kararı gerektirir. [Bağlanmadan önce ana bilgisayarı inceleyin ve onaylayın.](./terminal.md#verify-the-host-before-connecting)

### Senkronizasyon yapılandırması — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

**Nihai tutarlılık (eventually consistent)** sağlayan replikasyon için tasarlanmıştır:
- Slave düğümler, etkinleştirilmiş veri kategorilerini `synchronous=FULL` ayarıyla yerel SQLite WAL içinde tamponlar. Yapılandırılan bayt bütçesi, teslim edilmemiş en eski girdileri çıkarabilir (evict); bu kayıplar kaydedilir.
- Master çekme işlemi, kimliği doğrulanmış yeniden bağlantı sonrasında kaldığı yerden devam eder; başarısız girdiler tamponda kalır.
- Bağlantı yeniden denemeleri üstel geri çekilme (exponential backoff) kullanır; uygulama süreçleri bağımsız olarak çalışmaya devam eder.
- Eşgüçlü (idempotent) yığınlar — yeniden denemek güvenlidir.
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

Master çevrimdışıysa slave uygulamaları bağımsız olarak çalışmaya devam eder. Replikasyon, yapılandırılan tampon bütçesine kadar verileri saklar. Master geri döndüğünde, bekleyen veriler sonraki taramalarda boşaltılır; durum bilgisi ayrıca herhangi bir kayba dair kanıtları da korur.

### Bağlantıyı, birikmiş kuyruğu ve teslimatı ayrı okuma {#reading-connection-backlog-and-delivery-separately}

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

Bağlı bir RPC kanalı replikasyonu değil, erişilebilirliği kanıtlar. Master'ın ilerleme bildirebilmesi için taze bir durum bilgisi gerekir. Boş bir kuyruk boşaltılmıştır; yakın tarihli bir onay ile genç bir kuyruk hızı yakalamaktadır. Eski bekleyen veriler yetişmeye çalışmaktadır ve yakın tarihli onayı olmayan bir kuyruk geride kalmıştır. Süreler kaynak düğümde ölçülür, böylece ana bilgisayar saat kayması (clock skew) yapay gecikme üretmez.

Yeni düğümler tam UTF-8 yük (payload) baytlarını bildirir. `bufferSize` bekleyen yükleri kapsar; `retainedBufferSize` ayrıca saklama süresini bekleyen serbest bırakılmış girdileri de içerir. Bunların hiçbiri SQLite'ın, dizinlerinin veya WAL'ın dosya sistemi boyutu değildir. İşlemsel (transactional) tetikleyiciler ve dizinli aramalar tarafından sürdürülen bir tekil (singleton) yapı, her yoklamada tüm kuyruğu taramadan durum bilgisi sağlar. Eski şemalar ölçüme dayalı bir yedek yöntem (fallback) kullanır.

İsteğe bağlı `evidence` nesnesi daemon değişiminde ve normal saklama süreçlerinde varlığını korur:

| Alan | Anlamı |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | Kaydedilen geçmişin kapsamı; daha önceki veriler için garanti verilmez |
| `producedThrough` | Bu tamponda yerel olarak üretilen en yüksek sıra numarası |
| `releasedThrough` | Artık beklemede olmayan kesintisiz sıra numarası; reddedilenleri veya çıkarılanları (eviction) içerebilir |
| `committedThrough` | `firstTrackedId` değerinden itibaren kesintisiz kalıcı yük alındıları; bekleyen, doğrulanmamış veya kayıp bir girdide durur |
| `committedRows` | İlk veritabanı işlemesi veya sonraki yüke bağlı mutabakat ile onaylanan girdiler |
| `discardedRows` | Reddedilme kaydedildikten sonra serbest bırakılan, kalıcı olarak reddedilmiş girdiler |
| `unverifiedRows` | Kalıcı yük kanıtı olmayan serbest bırakılmış girdiler |
| `evictedRows` | Yerel tampon sınırları nedeniyle kaldırılan teslim edilmemiş girdiler |
| `lastCommittedAt`, `lastLossAt` | Onaylanan işlemeler ve bilinen kayıplar için kalıcı zaman damgaları |
| `reconciliation` | Sonraki `verifiedRows`, `restoredRows`, `lastReconciledAt` ve kanıt kapsamı (`master` veya `source`) |

Sıfır `unverifiedRows` sayısı, `firstTrackedId` değerinden itibaren bu kaydedilen dönemi (epoch) kapsar. Daha eski tamponlanmış satırlar, alıcıları alındı muhasebesinden önceki bir sürüme ait olduğu için `syncOutcome = NULL` değerine sahip olabilir. Bu yokluk ne kalıcılığı ne de kaybı kanıtlar; bu satırlar bu mutabakat sınırının dışındadır ve sessizce onaylanmış sayılmaz.

Bu sıra alanları tam sayı hassasiyetini korumak için dize (string) türündedir. İlk izlenen girdiden önceki sınır, henüz kesintisiz bir alındının kanıtlanmadığı anlamına gelir. Sayaçlar belirtilen izleme dönemi (epoch) için geçerlidir. Kayıplar, kuyruk boşaldığında bile görünür kalır; bir yeniden başlatma veya saklama geçişi bunları silmemelidir.

Master, her alındının sonucunu verisiyle aynı işlem (transaction) içinde kalıcı hale getirir. Kaybolan bir yanıt ve tekrarlanan bir yığın bu sonucu korur: önceki bir reddetme asla işlenmiş bir yinelemeye dönüşmez. Bir reddetmeyi kaydetme başarısız olursa, kaynak o girdiyi bekleyen durumda tutar. `015_persistent_metrics` geçişinden (migration) başlayarak metrikler, aynı işlem içinde Titan'ın PostgreSQL bağdaştırıcısı üzerinden yazılır. Dolayısıyla başarılı alındılar hem yükün hem de defter (ledger) girdisinin işlendiğini kanıtlar. Orijinal ölçüm zaman damgası ve kimliği doğrulanmış kaynak düğüm korunur.

Güncellenmiş slave daemon'larında Titan'ın SQLite bağdaştırıcısı, grafik geçmişini ve replikasyon giden kutusunu tek bir işlemde yazar. Başarısız bir giden kutusu yazımı her ikisini de geri alır; aynı örnek kimlikleriyle yapılan yeniden denemeler kuyruğa yineleme eklemez. Bu, gecikmiş örnekleri atlayabilen yoklama filigranının (watermark) yerini alır. Grafik saklama işlemi, teslim edilmemiş giden kutusu girdilerini asla kaldırmaz.

Geçmişe dönük `unverifiedRows` kayıtları, bir yükseltmeyle otomatik olarak terfi ettirilmez. Eski bir bellek içi hedef, orijinal örneklerini kalıcı hale getirmeden değerleri almış olabilir. Eski düğümler yeni kalıcı alındıları hemen alabilir, ancak atomik yerel giden kutusuna kavuşmak için kendi backend güncellemelerine ihtiyaç duyar. Tampon sınırları ve bilinen kayıp sayaçları geçerli olmaya devam eder; bkz. [metrik kalıcılığı tanılamaları](./observability.md#metric-persistence-and-confirmation).

### Geçmiş metrik alındılarının mutabakatı {#reconcile-historical-metric-receipts}

Saklanan, serbest bırakılmış metrik girdilerini incelemek için `omnitron --json node reconcile <node>` komutunu kullanın. Tespit edilen geçmişin onarılması amaçlandığında `--restore` bayrağını ekleyin. Sayfalar girdi ve bayt cinsinden sınırlandırılmıştır, kaynak dönemini/sınırını sabitler ve bir anahtar kümesi imleci (keyset cursor) döndürür. Normal toplama ve replikasyon bağımsız olarak devam eder.

Bir örnek yalnızca metrik adı, uygulama, kaynak düğüm, etiketler, orijinal zaman damgası ve değer eşleştiğinde eşleşmiş sayılır. Yeniden örneklenmiş grafikler birebir kaynak örnekler değildir. Bir kimliği farklı içerikle yeniden kullanmak işlemi başarısız kılar. Eksik geçmiş, normal veri alımıyla aynı kararlı örnek kimliği ve Titan PostgreSQL bağdaştırıcısı kullanılarak geri yüklenir. Eski bir noktayı geri yüklemek en son gösterge (gauge) değerini değiştirmez.

Master'ın `sync_reconciliations` günlüğü yeni bir `present` veya `restored` kanıtını, yük özetini (hash), örnek kimliğini, kaynak dönemini, orijinal defter sonucunu, alındı kimliğini ve doğrulama zamanını kaydeder. Geri yüklenen örnekler, kanıtlar ve özet sayaçlar birlikte işlenir. Orijinal `sync_ingested` iddiası korunur: bugünkü bir onarım, eski alıcının veriyi orijinal teslimatında işlediğini kanıtlamaz.

Kaynakta kanıt, hâlâ saklanan değişmez yük ve dönemle eşleşmelidir. Kaynağın günlüğü, `unverifiedRows` azaltımı ve `committedRows` artışı tek bir SQLite WAL/FULL işleminde işlenir. Onay, kaynak anlık görüntüsünü okumadan önce SQLite yazıcısını rezerve eder; böylece eşzamanlı canlı veri alımı, ertelenmiş bir okumadan-yazmaya yükseltmeyi geçersiz kılamaz. Orijinal `syncOutcome` ve `syncedAt` değerleri değiştirilmez. Tekrarlanan sayfalar ve kaybolan yanıtlar bir girdiyi iki kez sayamaz veya geri yükleyemez. Başarısızlık sonrasında aynı imleçle yeniden deneyin; kuyruk sıfırlaması veya veritabanı geri yüklemesi gerekmez. Diğer kategoriler, budanmış yükler, reddedilen girdiler, çakışan içerikler ve başka bir dönem bu metrik kurtarma yolu tarafından onaylanamaz.

İsteğe bağlı günlük, Titan/Kysera üzerinden genel Omnitron geçiş çalıştırıcısını kullanan kendi sağlama toplamlı `sync_reconciliation_migrations` geçmişine sahiptir. İki tablo ekler ve çekirdek kayıt defterini değiştirmeden bırakır. Aynı kodla derlenmiş ve incelenmiş bir worker, uygulama sahipliğini veya servis birimlerini değiştirmeden çalışan daemon'ının yanında daha eski bir düğümün mutabakatını yapabilir. Worker'ı sabitleyin ve doğrulayın, düğümün mevcut yerel bağımlılıklarını kullanın ve önce veritabanını eski çalışma zamanıyla yeniden açmayı test edin. Normal CLI, RPC kullanır ve asla örtük olarak bir worker kurmaz.

Geri yükleme `monitoring.metrics.historyMaxAge` ayarına uyar; saklama süresinden sonra eksik olan ve önceden işlenmiş veriler sessizce diriltilmez. Bir kanıt, süresiz yük saklamayı veya replika/yedek erişilebilirliğini değil, geçmişte yapılan bir işlemeyi kaydeder. Kanıt günlükleri, tam yükler olmadan grafik ve kuyruk saklama süreçlerinden bağımsız olarak özetleri ve kimlikleri korur. Çözülmemiş herhangi bir geçmiş boşluğu veya kaydedilmiş kayıp kaldığı sürece, kesintisiz sınır muhafazakâr davranır ve önceki sınırında kalabilir. Bu belirsizliğin ötesine yalnızca tüm boşluklar çözüldüğünde ve bilinen hiçbir kayıp kalmadığında ilerler. CLI ve Console, doğrulanan/geri yüklenen sayıları çözülmemiş geçmişten ayırt eder; okunamayan bir kanıt günlüğü ise açık bir tanılama hatası olarak kalır.

### Teslimat makbuzlarından önceki geçmiş {#history-before-delivery-receipts}

`firstTrackedId` öncesindeki verilerin özgün ve kalıcı bir teslimat kanıtı yoktur. Standart `node reconcile` komutu kasıtlı olarak izlenen sınırın içinde kalır. Ayrı bir saklanan geçmiş denetimi, özgün iddiaları yeniden yazmadan veya bu sınırı geriye çekmeden şu anda nelerin mevcut olduğunu tespit edebilir.

Eski geçmişi kurtarırken şu sırayı izleyin:

1. Kuyruk saklama politikası daha fazla kanıtı silmeden önce, tutarlı SQLite anlık görüntülerini kaynak düğümlerinde koruma altına alın. Eski anlık görüntülerin ve PostgreSQL yedeklerinin envanterini çıkarın; doğrulama veritabanlarını ve sentetik duman testi (smoke-test) kayıtlarını hariç tutun.
2. Çakışan kaynak kimliklerini eksiksiz içeriklerine göre doğrulayın. Tekrarlanan anlık görüntüleri özgün arabellek sırasına veya günlük UUID'sine göre birleştirin. Kaynak dosya özetlerini (hash), kesin zaman sınırlarını, satır sayılarını ve varsa eksik sıra aralıklarını kaydedin.
3. Sınırlı sayfaları hedefle karşılaştırarak inceleyin. Bir metrik; özgün adı, değeri, zaman damgası ve normalleştirilmiş etiketleriyle eşleşmelidir. Yeniden örneklenmiş bir gösterge (gauge) özgün bir ölçüm değildir. Eski SQLite günlükleri iletilen mikrosaniye dizisi yerine milisaniyeleri saklıyordu: tüm yapılandırılmış alanlar ve eşit kayıtların sayısı dahil olmak üzere saklanan hassasiyet düzeyinde karşılaştırma yapın.
4. Yalnızca eksik ve uygun kayıtları geri yükleyin. `reconcileHistoryPage`, Titan'ın PostgreSQL işlem (transaction) bağdaştırıcısını kullanır; yükler, sayfa kanıtları ve ilerleme sayaçları kalıcı PostgreSQL ayarlarıyla birlikte işlenir (commit). Kimliği doğrulanmış aktarımı, yerel çalışma zamanını ve bellek/sayfa bütçelerini gözden geçirilmiş bakım çalışanında açıkça belirtin. Arka plan servisi (daemon) hiçbir zaman bunlardan birini örtük olarak kurmaz veya çalıştırmaz.
5. Kurtarma sonrasında salt okunur içerik karşılaştırmasını tekrarlayın. Çözümlenmemiş aralıklar veya hassasiyet sınırlamaları dahil olmak üzere anlık görüntüleri ve denetim raporunu saklayın.

Ham dosyalar, veritabanı anlık görüntülerinde bulunmayan ek olaylar sağlayabilir. Etkin dosyalar için sabit bir bayt aralığı dahil olmak üzere özgün dosyaları kendi ana bilgisayarlarında koruyun. Yalnızca güvenilir bir mutlak zaman damgasına ve net bir olay kimliğine sahip kayıtları içe aktarın. Ekleme yapmadan önce hem tam yapılandırılmış içeriği hem de mevcut olayın zamanını ve mesajını kontrol edin: bir üstveri (metadata) uyuşmazlığı, yinelenen kayıt ekleme veya eski satırın üzerine yazma izni değil, açıkça çözümlenmemiş bir durumdur. Tarihsiz satırları ve eksik çok satırlı kayıtları arşivlenmiş halde tutun; fiziksel satır sayısı kayıp olay sayısı değildir.

Zaman/mesaj çakışması yalnızca ek kimlik kanıtlarıyla çözülebilir. Örneğin, bitişik iki yaşam döngüsü kaydı aynı milisaniyede farklı `workerId` değerleri içerebilir. Bunları iki ayrı olay olarak ele almadan önce özgün satırları, özetlerini ve saklanan tüm alanları karşılaştırın. Tek başına farklı bir üstveri değeri, olayın eksik mi olduğunu yoksa aynı olayın mı dönüştürüldüğünü kanıtlamaz.

Gözden geçirilmiş bir kurtarmayı `resolvesGap` içeren yeni bir `HistoryManifest` olarak kaydedin: `sourceId`, `gapIndex`, `gapDigest` (`historyGapDigest` üzerinden), `evidenceDigest` ve özlü bir `explanation`. Başvuru, aynı düğüm ve kategorideki önceden doğrulanmış bir kaynakla eşleşmeli ve yeni kaynağın beklenen sayısına eşit, bilinen pozitif bir boşluk sayısına sahip olmalıdır. Özgün bildirim (manifest) ve sayfa kanıtları değişmeden kalır. Bilinmeyen sayılar, değişmiş parmak izleri, çakışan kurtarmalar ve süresi dolmuş kayıtlar bir boşluğu kapatamaz. Yalnızca beklenen tüm satırları ve doğru özet zincirini içeren son işlem, ayrı kurtarma kanıtını ortaya çıkarır. Bunlar, keyfi çözümleme bayrakları kabul eden yeni bir RPC değil, gözden geçirilmiş bakım işlemleridir.

`sync_history_sources` değişmez bildirimleri ve ilerlemeyi saklar; `sync_history_pages` ise sıralı sayfa özetlerini ve işleme sonuçlarını saklar. Sağlama toplamlı ayrı geçiş (migration) geçmişleri Omnitron/Titan/Kysera çalıştırıcısını kullanır. Sayfalar, son özeti (digest) ve toplam satır sayısı kaynak bildirimle eşleşmesi gereken bir özet zinciri oluşturur. Kaybolan bir yanıt aynı sayfayı yeniden oynatabilir; değişen veriler, kopuk bir zincir veya çakışan bir kimlik işlemin başarısız olmasına yol açar. Kısmi bir içe aktarma açıkça kısmi olarak kalır. Normal veri alımı, canlı göstergeler, kaynak sayaçları ve uygulama sahipliği bundan etkilenmez.

Kapsamı `omnitron node check <node>` ile inceleyin veya Console düğüm tanılama ekranında **Makbuzlardan önceki geçmiş · kapsam ve boşluklar** bölümünü genişletin. Her ikisi de aynı `history` DTO'sunu okur: kaynak zaman sınırları, denetlenen/beklenen satırlar, mevcut/geri yüklenen sayılar, doğrulama zamanı, saklanan zaman damgası hassasiyeti ve açık boşluklar. Kurtarılan bir boşluk `resolved` altında açıklamasını, doğrulama zamanını ve ayrı kaynak kimliğini gösterir; çözümlenmemiş boşluklar görünür kalır. Doğrulanmış bir kaynak aralığı daha önceki geçmişi doğrulamaz. Eksik satırların bilinmeyen sayısı bilinmeyen olarak kalır; boş bir kuyruk bunu sıfıra dönüştüremez.

Onarım sırasında yapılandırılmış saklama politikasına uyun. Metrik kurtarma, geçmiş ufkunun ötesindeki noktaları reddeder. Seçilen günlük ufkunun dışındaki eksik günlükler `expiredRows` olarak sayılır ve korunan kaynak arşivlerinde kalır; yalnızca tekrar budanmak üzere yeniden eklenmezler. İşleme kanıtları, her yükün kalıcı olarak saklanmasını değil, belirli bir zamandaki denetimi tanımlar. Veritabanı yedekleri, canlı tabloda ikinci bir kopya oluşturmadan mevcut günlük UUID'lerini ve tam içeriklerini bağımsız olarak kanıtlayabilir.

### Tekrarlanabilir yerel düğüm paketleri {#reproducible-native-node-bundles}

Yerel arka plan servisi (daemon) güncellemelerini çalışan sürümün yanında hazırlayın. `package-lock.json` içeren bir paket `npm ci --omit=dev` ile kurulur; yükleyici, aday dizini yayımlamadan önce bu kilit dosyasındaki herhangi bir değişikliği reddeder. Kilit dosyası olmayan eski paketler kurulum yollarını korur, ancak geçişli (transitive) bağımlılık sürümleri dondurulmamıştır. Tekrarlanabilir bir filo dağıtımı hazırlarken bir kilit dosyası ekleyin ve bunu doğrulayın.

Kurulum ve etkinleştirme ayrı süreçlerdir. Kurulum; arşiv özetini doğrular, yeni bir kardeş dizine kurulum yapar, CLI'ını çalıştırır ve ortaya çıkan bağımlılık ağacını kaydeder. Bu sürümün yeniden kullanılması, tam kurulum makbuzunu doğrular. Çalışan bir sürümü yerinde onarmaz. Yerel bağımlılıklar hedefin işletim sistemi, mimarisi ve Node çalışma zamanına göre derlenmeli ve test edilmelidir; macOS üzerinde dondurulmuş bir çalışma zamanı bir Linux paketi değildir.

Hâlâ uygulama süreçlerinin sahibi olan bir arka plan servisi, tam bir düğüm güncellemesi için kontrollü bir yeniden başlatmaya ihtiyaç duyar. Önce çalışan ve durdurulmuş uygulama envanterini, proje önyükleme politikasını, mevcut framework sürümünü, servis birimini, özel durumu ve çoğaltma (replication) kuyruğunu eksiksiz şekilde yakalayın. Her uygulama, bağımlılıklarının bağımsız olup olmadığını bildirmeli veya geri döndürülebilir bir framework bağlama sözleşmesi sağlamalıdır. Bakımdan önce yalıtılmış kopyalar üzerinde hem aday bağlamayı hem de önceki bağlamanın geri yüklenmesini doğrulayın. Geri alma (rollback) sırasında uygulama sürümlerini, kimlik bilgilerini ve verileri koruyun; yedekten sonra toplanan girdilerin üzerine hiçbir zaman eski bir çoğaltma veritabanını geri yüklemeyin.

Etkinleştirmeden önce Omnitron; adayın yalıtılmış okuyucusu, hizmet veren Node yürütülebilir dosyası, önyükleme (preload) argümanları, çalışma dizini ve özel ortam ile daha önce çevrimiçi olan uygulamaların diskteki önyükleme bildirimlerini okur. Başarısız bir okuma, herhangi bir süreç durdurulmadan veya bağımlılık yeniden bağlanmadan önce geçişi reddeder; CLI ve Console aynı yükseltme hatasını alır. Ortam değişkenleri düğümde kalır ve envanter veya kurtarma makbuzlarına yazılmaz. Aynı önyükleme yolları bir kez kontrol edilir, çevrimdışı uygulamalar içe aktarılmaz ve klasik uygulamalar kendi bağlama ve sağlık sözleşmeleri kapsamında kalır. Okuma işleminin toplam iki dakikalık bir zaman sınırı vardır. Bu işlem, yükleyiciyi mevcut uygulama bağlamalarına karşı doğrular; ancak aday bağlamaların yalıtılmış kopyalar üzerinde test edilmesinin yerini almaz.

Bir bildirim okuması her çalışan (worker) modülünü içe aktarmaz. Yalıtılmış veya sabitlenmiş bir uygulama çalışma zamanını değiştirmeden önce, paket özetleri ve yerel eklentilerin yanı sıra tam fiziksel npm bağımlılık grafiğini de doğrulayın. `process`, `buffer` veya `events` olarak bildirilen bir bağımlılık, Node'un aynı ada sahip yerleşik bir modülü olmasına rağmen bir npm paketidir; yerleşik modülü bunun yerine koyan bir bildirim özet kontrolünden geçebilir ancak `process/` gibi bir içe aktarmada başarısız olur. Her kaydın doğrulayıcısını ve bağımlılık anlık görüntüsünü yapıtlarıyla (artifacts) birlikte saklayın ve uygulamaları durdurmadan önce eksik anlık görüntüleri reddedin.

Düğümleri birer birer güncelleyin. Bir sonraki düğüme geçmeden önce daha önce çalışan her uygulamanın sağlığını, RPC kimlik doğrulamasını ve çoğaltma ilerlemesini doğrulayın. Tek başına çalışan bir arka plan servisi bu kontrolü karşılamaz. [Arka uç devir iş akışı](./backend-handoff.md) yalnızca ayrıca hazırlanmış bir yerleşik sahip (resident-owner) geçişinden sonra kullanılabilir hale gelir; normal bir paket yükseltmesi süreç sahipliğini veya sistem hesabını sessizce değiştirmez.

### Kademeli yükseltmeler ve veritabanı değiştirme {#rolling-upgrades-and-database-replacement}

Ana düğümü (master) ve diğer düğümleri bağımsız olarak yükseltin. Yeni ana düğümler, `committedIds` ve `discardedIds` içeren sürümlendirilmiş bir makbuz ekler; eski düğümler bu ek alanı yok sayar. Yeni düğümler hâlâ eski onayları kabul eder ve bunları doğrulanmamış olarak kaydeder. Yalnızca özel bir alıcıya gönderim (push) yapan bir çalışan, denetleyicisi yükseltilmeden önce kimliği doğrulanmış çekmeyi (pull) desteklemelidir. Dağıtımı ilerletmeden önce güncel bir ağ (mesh) durumu ve yeni bir makbuz olup olmadığını kontrol edin.

SQLite geçişi sırasında bekleyen mevcut kimlikler değişmeden kalır. Yeni eklenen girdiler hat üzerinde kalıcı bir rastgele arabellek dönemi (epoch) ve sırası kullanır. Bu nedenle yeni bir yerel veritabanı, ana defterdeki önceki veritabanının kimlikleriyle çakışamaz. Başka bir dönemden gelen bir makbuz reddedilir. Bir veritabanı anlık görüntüsünü geri yüklemek yeni bir veritabanı oluşturmakla eşdeğer değildir: tüm durumunu bir bütün olarak geri yükleyin ve yeniden oynatmayı ana düğümle koordine edin. Tabloları kopyalamayın veya sıraları manuel olarak sıfırlamayın.

SQLite kanıtları, Titan ve Kysera tarafından desteklenen herkese açık Omnitron geçiş çalıştırıcısını kullanır. Şema değişiklikleri ve geçiş geçmişi birlikte işlenir. Geçiş eklemelidir ve yıkıcı bir otomatik geri alma içermez. Eski ana düğümler yeni düğüm gruplarını onaylayabilir, ancak makbuzları doğrulanmamış kalır. Bir düğüm dönem nitelikli kimlikler üretmeye başladıktan sonra ikili dosyasının sürümünü düşürmek açık bir uyumluluk planı gerektirir: daha eski bir üretici sayısal kimliklere geri döner ve bekleyen bir girdiyi farklı bir defter anahtarı altında yeniden gönderebilir. Arka uç uyumluluk kontrolleri hem ana düğüm hem de yerel düğüm geçiş kayıt defterlerini kapsar. `014_replication_receipts` ana geçişi, önceki iptaller güvenilir bir şekilde çıkarılamadığı için geçmiş sonuçları doğrulanmamış olarak işaretler. Tekilleştirme defterinin bir saklama penceresi vardır; sınırsız bir tam olarak bir kez (exactly-once) arşivi değildir.

## Bir Linux sistem güncellemesi teslim edin {#linux-system-delivery}

Kayıtlı bir Linux ana bilgisayarı, mevcut servisleri çalışmaya devam ederken
nitelikli bir operatör ve bir ana bilgisayar planı alabilir. Teslimatı ve
etkinleştirmeyi ayrı onay adımları olarak ele alın. Bir yönetici hesabı kullanın
ve her ana bilgisayar için özgün gelen kutusu kimliklerini, manifest özetlerini
ve incelemelerini saklayın.

| Aşama | Komut | Saklanacak kanıt |
| --- | --- | --- |
| Ana bilgisayarı belirleme | `omnitron fleet rollout delivery-recipient <node>` | Sabitlenmiş yönetici kaydı. Bu komut, düğümle iletişim kurmadan denetleyici kaydını okur. |
| Alıcı arşivini kabul etme | `omnitron fleet rollout import-receiver-catalog <directory>` | Özgün arşivin yerel katalog incelemesi ve bağımsız nitelik doğrulama kanıtı. |
| Alıcıyı bağlama | `omnitron fleet rollout import-receiver <binding>` | Seçilen alıcı için yerel gelen kutusu kimliği ve manifest. |
| Alıcıyı kurma | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` bir özet (digest) döndürür. `install` ve `inspect` bu özeti ve özgün manifesti gerektirir. Aktarım öncesi ve paket açma sonrası birim bütçeleri, `/root` ve `/root/.omnitron-maintenance/runtime/releases` üzerinde `runtimeReserveBytes` (kapasitenin 1/64'ü, 1–8 GiB) ile birlikte arşiv, doğrulayıcı, kaynak, kopya ve yuvarlama paylarını ayırır (tam birim ölçümleri mevcut olduğunda, yetersizlik nedeniyle reddedilmelerde rol başına kesin bayt açıkları eklenir). Doğrulanmış kopyalama öncesi rezerv retleri `runtime-copy-refused` (`copy-refused.json`, denetim `refused-before-copy`) olarak kaydedilir; sonucu bilinmeyen boş bir yuva ise `passive-receiver-vacancy` (`replayAuthorized: false`) olarak kaydedilir. Özgün kurulumu yeniden oynatmadan çözümlenmemiş bir pasif alıcıyı tamamlamak için, bağımsız ve kurulu bir denetleyici (inspector) ile `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> ...` komutunu kullanın. Bir pasif alıcı yüklemesini kullanımdan kaldırmak, kalıcı bir `upload-retired.json` alındısı kaydeder; böylece sonraki katalog hazırlama (staging) işlemleri, olağan katalog aktarımına geri dönmeden önce yalnızca kullanımdan kaldırılmış yuvalar üzerinde `verify-tree` çalıştırır. Kurulum, çalışma zamanı seçimini değiştirmez. |
| Bir operatör veya plan içe aktarma | `omnitron fleet rollout delivery-import <binding>` | Her teslimat için ayrı bir yerel gelen kutusu ve manifest. |
| Girdileri teslim etme | `omnitron fleet rollout delivery <operation> <inboxId>` | `review` adımından elde edilen alıcı özetini saklayın. Bunu `operator` veya `plan` için ve sonraki `inbox-status` veya `inspect` işlemleri için kullanın. Çekirdek katalog hazırlama (`stageCatalogRuntime`), doğrulanmış bir pasif alıcının saklanan `runtime.tgz` dosyasını aynı baytları yeniden yüklemeden stdin üzerinden yeniden kullanır. |
| Geçişi inceleme | `omnitron fleet rollout system-transition prepare <inboxId>` | **plan** gelen kutusunu, manifestini, alıcı incelemesini ve yerel (native) seçim revizyonunu kullanın. Onaylamadan önce döndürülen yığınları (stack), uygulama ve konteyner sayılarını kontrol edin. |
| Doğrudan geçişi gözlemleme, mühürleme veya yeniden doğrulama | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` / `system-seal <review\|seal\|observe> <inboxId>` / `system-revalidate <review\|apply\|observe> <inboxId>` | `system-preview` saklanan çalışma zamanı önizlemelerini ve kaydedilmiş geri alma (rollback) önyüklemesini doğrular (`coldStackAdmissionProtocol: 1`, `runtimeRestartProtocol: 1`); `observe-prepare` başarısızlık durumunda prepare işlemini tekrarlamadan sınırlı bir `refusal-<hostReview>-<uuid>.json` tanılama kaydı sunar; `observe-external --review <sha256>` ana bilgisayarın kabul edilmiş `runtime update status --journal` alındı özetini kullanarak henüz denenmemiş bir schema-5 planı üzerinde bağımsız olarak tamamlanmış doğrudan kurulumu mutabık kılar; `system-seal` (veya `xec update seal-deploy`) bir değiştirme işlemi başlatmadan doğrulanmamış doğrudan hazırlığı bağımsız ve doğrulanmış bir operatör aracılığıyla mühürler; `system-revalidate` (veya `xec update revalidate-deploy`) mühürlenmiş bir korunmuş-yığın (preserved-stack) başlatma seçimini kalıcı deneme/onay/doğrulama girdileriyle (`node.system-transition.revalidate.<op>`) bağımsız bir yenileme operatörü üzerinden bir kez yeniler. |
| Linux kullanıcı-yöneticisi çifti | `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Salt okunur kayıt (`user-enrollment`, `schema: 1`, `activationAuthorized: false`), nitelikli bir kullanıcı-yöneticisi operatör arşivinin yerleştirilmesi (`xec host-operator --user-pair`), bir `userDeploymentPolicy` schema-1 planının gözlemlenmesi ve teslim edilmesi ve onaylı yerleşik kullanıcı-çifti komutunun (`kind: 'user'` ile `xec update deploy <policy>`) yürütülmesi veya gözlemlenmesi. |

Bunlar komut adlarıdır. Gerekli girdiler için sabitlenmiş CLI'ın `--help`
çıktısını kullanın. Yalnızca geçişin `apply` adımı incelenen geçişi talep
edebilir. Hem `apply` hem de `recover`, `--recipient-review` içindeki alıcı
özetine ek olarak `--review` içinde özgün hazırlık özetini gerektirir.

#### Boş bir Linux ana bilgisayarını yerleşik slave olarak devreye alın {#commission-empty-linux-slave}

Henüz kurulu Omnitron systemd servisi bulunmayan yeni bir Linux ana bilgisayarı
için (hem sistem hem de kullanıcı systemd yöneticileri `omnitron-owner.service`
ve `omnitron-daemon.service` birimlerinin mevcut olmadığını bildirir),
durdurulmuş birim çiftini üç ayrı adımda devreye alın:

1. Özel, root olmayan servis hesabı altında (`OMNITRON_HOME` değeri kendi
   `~/.omnitron` dizinine eşit olacak şekilde), yalnızca yerleşik slave
   ilkesini (`executionHost.enabled: true` içeren ve
   `runtime/initial-slave.json` tarafından izlenen `config.json`) inceleyin ve
   yazın:
   `omnitron --json service initialize-system-slave --check` komutunu ve
   ardından `omnitron --json service initialize-system-slave <review>` komutunu
   çalıştırın.
2. Aynı özel hesap altında, `omnitron service install --scope system --prepare`
   ile sistem birimlerini hazırlayın, ardından ilk özel gözetim kaydını
   (`supervision.json` ve `execution/`, `runtime/initial-supervision.json`
   tarafından izlenir) yayımlayın:
   `omnitron --json service publish-initial-system-plan --check` komutunu ve
   ardından `omnitron --json service publish-initial-system-plan <review>`
   komutunu çalıştırın.
3. Ana bilgisayar yöneticisi (`root`) olarak (`HOME=/root` ayarlı ve
   `OMNITRON_HOME`, `NODE_OPTIONS` veya `NODE_PATH` bulunmayan temiz bir ortamda
   bağımsız, doğrulanmış bir çalışma zamanı kullanarak), durdurulmuş
   `/etc/systemd/system` birim çiftini inceleyin, kurun veya gözlemleyin
   (`/var/lib/omnitron-system-pair` altına işaretçiler yazar ve `partial`
   durumunda `1` ile çıkar):
   `omnitron --json service system-pair-initial <review|install|observe> --publication <base64url> [--review <digest>]`.

Linux systemd üzerinde (birebir `systemd-run` argümanları kullanılarak systemd
249 dahil) her üç rolün gözetimsiz doğrudan soğuk A→C değişimi için, aday C
`directPairRestartProtocol: 1` bildirdiğinde (`[A, C]` şeklinde ardışık iki
yerel derleme alındısıyla Node `22.23.4` veya `24.10.0` üzerinde nitelendirilmiş
ve en az 30s boyunca 3 sağlıksız kontrolden sonra otomatik geri alma provası
yapmış olarak) `xec update deploy <policy>` veya `xec update host-auto <policy>`
komutunu kullanın. `xec update deploy`, bir sonraki ilke kaydı için
`operation.json` içinde `acceptedUnits` (owner/guardian birimi SHA-256 parmak
izleri) bilgisini kalıcı hale getirir, hazırlama (staging) öncesinde, kabul
anında ve geri almada onaylı uygulama ağacı yer değiştirmelerini doğrulamak
için ilkede `releaseTrees` alanını destekler ve kalıcı kabul sonrasında
yalnızca doğrulanmış yinelenen gelen kutusu `runtime.tgz` dosyalarını temizler
(buna karşın `receiverRetentionProtocol: 1` destekli olağan ardıl alıcı
kurulumları, yeterli RPC bütçesi kaldığında yalnızca önceki yüklemenin
yinelenen `source/` ve `runtime.tgz` dosyalarını kiralama (lease) altında
kullanımdan kaldırır — `inspect` sırasında asla yapmaz — ve onaylanmış Linux
sistem veya kullanıcı kapsamlı soğuk güncellemelerden sonra denetleyici
otomatik olarak ardışık kabul edilmiş dağıtım kenarlarını türetir ve ayrı bir
saklama kiralaması — `service system-transition retire --retention <hex>` veya
`service user-pair-retention --request <hex>` — göndererek yerine geçilen
çalışma zamanını ayırıp kaldırmadan önce dört yerel SQLite deposunun tümünü,
etkin süreçleri ve mevcut/geri alma/önyükleme yapılarını doğrular ve
`node.runtime.retention` denetim kaydını tutar). Büyük yapıları aktarmadan
önce, ayrılmış ana bilgisayar disk kullanımını
`pnpm exec xec host-usage --node-id <uuid> --fingerprint <pin> [--tree root|outside-service|outside-workers|producer|service-data|runtime|capacity]`
ile inceleyin (boşta öncelikli sınırlı GNU `du` veya `--tree capacity` ile `/`
ve `/home` için `df` kapasite/inode sorgusunu çalıştırmadan önce SSH parmak izini
kontrol eden salt okunur bir Pipeline oluşturur). Linux kullanıcı-yöneticisi
ana bilgisayarları (`kind: 'user'`) için, kayıtlı ana bilgisayarı
`omnitron --json fleet rollout user-enrollment <file>` ile salt okunur olarak
inceleyin, doğrulanmış operatör arşivini
`xec host-operator <commit> ... --user-pair [--native-archive <file>]` ile
`$OMNITRON_HOME/user-pair-operators/<review>` altına kaydedin ve tek incelemeli
arka uç hazırlama, sürüm/alıcı sabitlenmiş ağ geçidi bekletme/doğrulama/serbest
bırakma (`omnitron stack maintenance --user-hold <hex>`), yerleşik kullanıcı-çifti
devri (`verifyManagedBoot`) ve önceden kullanımdan kaldırılmış ölü bir
yükleyicinin yayımlanmamış en fazla bir `.install-<token>` kopyasının kabul
sonrası kullanımdan kaldırılması için `xec update deploy <policy>` komutunu
çalıştırın. İncelenmiş bir `NATIVE.json` karşısında arşiv indirmelerini okuyucu
kilitlerinden ayırmak veya özel, doğrulanmış bir GitHub Actions ZIP dosyasını
yeniden kullanmak için
`xec update fetch <commit> ... [--baseline-catalog <file>] [--native-archive <file>]`
komutunu; doğrulanmamış bir doğrudan hazırlığı yeniden oynatmadan mühürlemek
için
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run | --review <digest> [--observe]]`
komutunu; mühürlenmiş bir korunmuş-yığın başlatma seçimini bağımsız bir
yenileme operatörü üzerinden bir kez yenilemek için
`xec update revalidate-deploy <node-id> <request-id> --pins <file> --renewal <file> [--dry-run | --review <digest> [--observe]]`
komutunu; kabul edilmiş bir doğrudan kurulum veya doğrulanmış geçmiş bir yer
değiştirme sonrasında yerel günlükteki bayatlamış bir `pending: 'prepare'`
girdisini kullanımdan kaldırmak için (belirsiz bir apply durumunda asla
kullanmayın)
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>]`
komutunu; ve servis hesabının seçilen CLI'ı için `runuser` aracılığıyla root
yetkisini bırakan bir `0700` başlatıcı oluşturmak için `xec host-client`
komutunu kullanın.

**Bir yanıt kaybolursa**, aynı gelen kutusunu koruyun. Alıcı kurulumu için
`receiver inspect` kullanın. Pasif teslimat için `delivery inbox-status` ile
`delivery inspect` çıktılarını karşılaştırın. Bir geçiş için, kurtarmayı düşünmeden
önce `system-transition status` / `observe` komutlarını ve özgün örnek ile
operatör makbuzlarını kontrol edin. Başka bir apply isteği göndermek, halihazırda
devam eden bir geçişi kesintiye uğratabilir.

### Ana makinenin devraldığı noktalar {#linux-host-operations}

Alıcı tarafta `omnitron service system-delivery`, dosyaları almadan önce kayıtlı
uç noktayı, hesabı ve fiziksel örneği kontrol eder;
`omnitron service receiver-completion` ve `omnitron service receiver-retention`
pasif alıcı tamamlama ve önceki yüklemelerin temizliği işlemlerini yürütür;
`omnitron service system-preview`, servis hesabı altında hem korunan çalışma zamanı
önizlemelerini hem de kaydedilmiş geri alma (rollback) önyükleme kontrollerini okur; ve
`omnitron service system-transition` (`--retention <hex>` ile `prepare`, `apply`, `recover`,
`observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`,
`verify-forward`, `retire`) gözden geçirilmiş bir systemd çifti geçişini denetler
(onaylanmamış doğrudan hazırlıkları mühürleyen gizli `omnitron service system-seal` ve
mühürlenmiş bir korunan yığın başlatma seçimini bir kez yenileyen gizli
`omnitron service system-revalidate` ile birlikte). Boş ana makine devreye alma için
özel hesap `initialize-system-slave` ve `publish-initial-system-plan` komutlarını,
root yöneticisi ise `system-pair-initial` komutunu çalıştırır. Linux kullanıcı yöneticisi
ana makineleri için `omnitron service user-enrollment` (salt okunur), `omnitron service user-operator`,
`user-pair-prepare`, `user-pair-import`, `user-pair` (`execute`, `observe`),
gizli `omnitron service user-pair-maintenance` çalışanı ve gizli
`omnitron service user-pair-retention` çalışanı; salt okunur kaydı,
kiralanan operatör yerleşimini, plan bağlamayı, ağ geçidi bekletmelerini, tek kullanımlık
yürütmeyi ve yerini yenisine bırakan çalışma zamanlarının emekliye ayrılmasını yönetir.
Ana makine tarafındaki mutabakat, kesintiye uğramış bir işlemi inceleyebilir.
Harici değiştirme sonrası ileri yönlü önyükleme, ayrı bir `review-forward` özeti
gerektirir. `omnitron service system-transition-worker`, geçiş mekanizması tarafından
başlatılan gizli bir çalışandır. Bunu manuel olarak çağırmayın.

Kalifikasyon girdileri, kabul koşulları, replika kapasite politikaları ve kurtarma
prosedürleri için [0.4.49 ana makine yükseltme rehberine](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/HOST-UPGRADES.md),
[alıcı tamamlama rehberine](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/docs/receiver-completion.md),
[dağıtım rehberine](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/DEPLOYMENT.md) ve
[küme kapasitesi rehberine](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/CLUSTER-CAPACITY.md)
bakın.

### Küme kapasitesi ve aşamalı kabul {#cluster-capacity-and-rolling-admission}

Gerekli replikaları (en yüksek bağlantı sayısı, saniyedeki en yüksek istek sayısı ve
yedek kapasite payından hesaplanan `serving + reserveNodes`) ve isteğe bağlı minimum
ana makine maliyetini hesaplamak için `omnitron.config.ts` içinde bir yığın üzerinde
isteğe bağlı `capacity` (`StackCapacity`) tanımlayın. Aşamalı küme dağıtımları,
(gözlemleri `<= 30s` yaşında olan) `required - 1` adetten daha az diğer hazır ana
makine kalırsa otomatik olarak duraklar, önce taşıma sahibine, ardından onaylanmış boş
veya durdurulmuş yuvalara öncelik verir ve düğüm bazlı seçimden önce yığın genelinde
Redis veritabanı tahsisini sabitler. Eklemeleri
`omnitron topology capacity <project> <stack> [--draft]` ile inceleyin ve hazırlayın.

## Çoklu bölge desenleri {#multi-region-patterns}

Her bağımsız bölge için ayrı bir küme kimliği ve otorite veritabanı kullanın. Tek bir
bölgeler arası kontrol düzlemi, her katılımcının kendi kira (lease) bütçesi içinde
aynı yazılabilir birincile ulaşmasını gerektirir. Bağımsız olarak yönetilen düğümler,
bir kümeye kaydolmadan filo envanteri ve replikasyon kullanabilir.

## Bağlantı kaybı ve veritabanı yük devretme {#connectivity-loss-and-database-failover}

Ağ bölünmesine uğrayan bir denetleyici, yenileme başarısız olduğunda veya yerel son
süre geçtiğinde kullanılabilir otoritesini kaybeder. Otoriter birincili okuyamayan bir
çalışan, yeni bir durdurma etkisini reddeder. Okunabilir bir yedek (standby), durdurma
yetkisi veremez. Bir veritabanı kurtarmasının ardından, geri yüklenen kira geçmişini
alıcıların kabul ettiği dönemlerle (epoch) karşılaştırın. Daha eski bir dönem veya
aynı dönemdeki çakışan bir enkarnasyon, mutabakat gerektirir. Kısmi bir işlemi yeniden
denemeden önce mevcut uygulama sahiplerini koruyun ve düğüm makbuzlarını inceleyin.

## İşlemler {#operations}

| Amaç | Komut |
| ---- | ----- |
| Küme durumunu kontrol et | `omnitron cluster status` |
| Mevcut liderliği bırak (yönetici) | `omnitron cluster step-down` |
| Bir düğüm kaydet | `omnitron node add --name N --host H ...` |
| Tüm düğümleri kontrol et | `omnitron node check` |
| Filo üyelerini ve bekletmeleri listele | `omnitron fleet list` |
| Yerleşim bekletmesi uygula (boşalt / drain) | `omnitron fleet drain <member-id> [--apply]` |
| Boşaltılmış bir üyeyi sürdür | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| Çevrimdışı boşaltılmış bir üyeyi serbest bırak (yönetici) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Düğüm bazında bağlantı kontrolü | `omnitron node check <id>` |
| Uyarı teslimatı tatbikatı | `omnitron node alert-drill <node> [--reconnect]` |
| Çalışan metriklerini uzlaştır | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Filo durumu | `omnitron fleet status` |
| Filo sağlığı | `omnitron fleet health` |
| Filo metrikleri | `omnitron fleet metrics` |

## Anti-desenler {#anti-patterns}

- **Gözlemlenen bir lideri daha sonraki bir etki için yetkilendirme olarak görmek.**
  Veritabanı işleminde veya uzak alıcıda güncel bir dönem (epoch) zorunlu kılın.
- **Tek bir koordinasyon ad alanındaki denetleyiciler için bağımsız veritabanları kullanmak.**
  Tüm adaylar, kurtarma sürecinde dönemleri koruyan tek bir yazılabilir otoriteyi kullanmalıdır.
- **Eski eşler arası oylamayı PostgreSQL kiralarıyla karıştırmak.** Koordineli işi
  kabul etmeden önce tüm etkin katılımcıları gözden geçirilmiş bir plan üzerinden geçirin.
- **Süresi dolmuş kira satırlarını silmek.** Bu işlem çitleme (fencing) dönemlerini
  sıfırlar; geçmişini silmeden sahipliği serbest bırakın.
- **Sınırsız havuz/kilit beklemeleri.** Sonlu havuz edinme son süreleri yapılandırın;
  kira işlemleri SQL ifadelerini ve kilit beklemelerini zaten sınırlar.
- **`OmnitronSync`'i düşük gecikmeli RPC olarak görmek.** Bu, nominal 15 saniyelik bir
  ana (master) çekme temposuna sahip toplu replikasyondur. Gerçek zamanlı daemon'lar
  arası koordinasyon için ilgili servise doğrudan RPC kullanın.
- **Bir slave'in `data/daemon-state.db` dosyasını düzenleyip yayılmasını beklemek.**
  Slave'ler, master yapılandırmasının alt akışındadır (downstream). Yapılan düzenlemeler
  bir sonraki senkronizasyonda üzerine yazılır.

## Ayrıca bakınız {#see-also}

- [Mimari](./architecture.md#cluster-subsystem) — kümenin nereye oturduğu
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Servisler referansı](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — küme yapılandırma alanları
