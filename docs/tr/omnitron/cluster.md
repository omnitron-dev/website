---
sidebar_position: 9
id: "tr/omnitron/cluster"
slug: "/tr/docs/omnitron/cluster"
title: "Küme + Filo"
description: "Çok düğümlü Omnitron — lider seçimi, durum çoğaltması ve filo operasyonları."
locale: "tr"
canonicalId: "omnitron/cluster"
canonicalSha256: "e1a5b329822f7466"
---

# Küme + filo {#cluster-fleet}

Omnitron'u birden fazla düğüm üzerinde çalıştırdığınızda iki alt sistem bunları koordine eder: **küme** (lider seçimi, denetim düzlemi tutarlılığı) ve **filo** (düğüm envanteri, düğümler arası sorgular).

Bu sayfa her ikisini de kapsar. Tek düğümlü operatörler bu bölümü atlayabilir — `cluster.enabled: true` ayarı olmadan veya kayıtlı filo düğümleri bulunmadan bunların hiçbiri çalışmaz.

`apps/omnitron/src/cluster/` ve
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts` dosyalarına göre doğrulanmıştır.

Owner, guardian, düğüm topolojisi ve Console terminolojisine görsel bir giriş için [mimari kılavuzu](./architecture.md) ile başlayın.

## İki rol, iki katman {#two-roles-two-layers}

| Katman | Kavram | Servis kimliği |
| ------ | ------ | -------------- |
| Küme | Küçük bir daemon grubu arasında lider / takipçi | `OmnitronCluster` |
| Filo | Düğüm envanteri, düğümler arası filo operasyonları | `OmnitronFleet`, `OmnitronNodes` |
| Durum senkronizasyonu | Daemon'dan daemon'a toplu çoğaltma | `OmnitronSync` |

`role: master` rolündeki bir daemon denetim düzlemidir. `role: slave` rolündeki bir daemon otonom olarak çalışır ve `OmnitronSync` aracılığıyla master'a geri senkronize olur. İsteğe bağlı küme koordinasyonu, `OmnitronCluster` üzerinden mevcut veritabanı kira sahibini gözlemler; uygulama sahipliğini otomatik olarak devretmez.

## Ne zaman hangisi kullanılmalı {#when-to-use-what}

| Kurulum | Kullanım |
| ------- | -------- |
| Tek makine, HA gerekmiyor | Hiçbiri — varsayılan `role: master`, küme yok |
| Birden fazla makine, lider kavramı yok (her daemon bağımsız) | Filo — düğümleri kaydedin, üzerlerinde sorgulama yapın |
| Paylaşılan bir yetki gözlemi gerektiren birden fazla denetleyici | İsteğe bağlı PostgreSQL kira koordinasyonu; harici etkiler için yine de alıcı düzeyinde fencing gerekir |
| Merkezi bir master'a senkronize olan otonom uç düğümlerle çoklu bölge | Filo + master-slave rol deseni (küme gerekmez) |

## PostgreSQL yetkili koordinasyonu {#postgresql-authoritative-coordination}

`LeaderElection` artık isteğe bağlı `@omnitron-dev/titan-database/coordination` sağlayıcısını kullanır. `titan_database_leases` tablosundaki bir satır; denetleyici kimliğini, her süreç yaşam döngüsü için yeni bir enkarnasyonu, kalıcı bir ondalık epoch'u ve PostgreSQL tarafından ölçülen sona erme zamanını kaydeder. `016_cluster_lease` migrasyonu bu tabloyu Omnitron'un migrasyon cephesi üzerinden oluşturur. Sağlayıcı, başlangıç sırasında tablo oluşturmaz.

Bu yapı önceki eşler arası seçim (peer-election) uygulamasının yerini alır. `requestVote` ve `leaderHeartbeat` artık RPC metodu değildir. Uzak bir çağırıcı kendisini lider ilan edemez, bir dönemi değiştiremez veya seçimleri bastıramaz. Kalan tüm küme RPC metotları kimliği doğrulanmış yetki gerektirir.

Kira alma ve yenileme işlemleri eşzamanlı olarak işlenir. Adaylar aynı veritabanı satırı üzerinden sıralanır; bir kirayı serbest bırakmak epoch'u silmek yerine korur. Yeni bir sahip daha yüksek bir epoch alır. Süresi dolmuş bir tahsis yenilenemez ve eski bir sahip halefinin kirasını serbest bırakamaz. Ondalık dizeler, JavaScript'in güvenli tam sayı aralığının üzerindeki epoch değerlerini korur.

PostgreSQL; [çakışma duyarlı ekleme](https://www.postgresql.org/docs/current/sql-insert.html), [satır kilitleme](https://www.postgresql.org/docs/current/explicit-locking.html) ve [veritabanı saati](https://www.postgresql.org/docs/current/functions-datetime.html) özelliklerini sağlar. Tüm adaylar aynı yazılabilir veritabanını kullanmalıdır. Veritabanının kurtarma/yük devretme (failover) politikası, işlenmiş epoch'ları korumalıdır. Bu, bağımsız bir Raft çoğunluğu veya çoğaltılmış bir Omnitron komut günlüğü değil, veritabanı destekli bir koordinasyondur.

### Yetki ve etki yalıtımı (fencing) {#authority-and-effect-fencing}

Bir worker, yönetilen bir yığın durdurma işlemini yalnızca denetleyicinin Ed25519 imzasını doğruladıktan ve yazılabilir PostgreSQL birincil sunucusundaki geçerli kirayı okuduktan sonra kabul eder. İmzalı plan; kayıtlı küme ve düğümü, kaynak proje ve yığını, owner revizyonunu, uygulama nesillerini, değişmez konteyner kimliklerini ve sona erme süresini bağlar. Worker, kabul edilen en yüksek epoch'u kalıcı durumunda saklar. Uygulamanın kapatılması, altyapının devre dışı bırakılması ve konteynerin kaldırılması adımları arasında yetkiyi yeniden kontrol eder. Kaybedilen bir kira, kısmi bir durdurmaya yol açabilir. Devam etmeden önce düğüm bazlı sonucu inceleyin ve mevcut liderden yeni bir plan alın. Devir öncesinde kabul edilmiş işler tamamlanabilir. Erişilemeyen bir düğüm doğrulanmamış durumda kalır.

Aynı PostgreSQL işlemi içindeki etkiler için `PostgresLeaseStore.withLease` kullanın. Alıcı protokolü `stack.stop` ve `stack.resume-installed` işlemlerini destekler. Kurtarma işlemi; son düğüm durdurmasını, uygulama nesillerini, tutulan sürümü, başlatma yapılandırmasını ve yerleştirmeyi yeni bir imzalı işleme bağlar. Her düğüm, kendi owner'ını açmadan önce ve her başlatmayı göndermeden önce canlı kirayı kontrol eder. Zaten kabul edilmiş bir başlatma, liderlik devri sırasında tamamlanabilir. Sonraki başlatmalar ise geçerli yetki gerektirir. Bir kurtarma planının beş dakikalık kabul penceresi vardır. Yeni dağıtımlar ve altyapı sağlama işlemleri ayrı alıcı adaptörleri gerektirir. Bkz. [Kurulu uygulamaları sürdür](./projects.md#resume-installed-applications). Durumlu yük devretme (stateful failover) ayrıca veri servisi tarafından zorlanan bir engel (fence) gerektirir. Bkz. [teslimat kapıları](./release-readiness.md).

Denetleyici, yerel güncelliği veritabanı isteğinden **önce** başlatarak sınırlar; bunun için monoton zaman ve ana makinenin askıya alınmasına karşı duvar saati süre sonu koruması kullanır (ve kirayı uzatmadan önce `NodeLease.authorizeRenewal` kontrolünü yapar). Gecikmiş bir yanıt yeni bir tam yaşam süresi başlatamaz. Veritabanı hatası, kaybedilen yenileme veya süresi dolmuş onay, denetleyiciyi takipçi konumuna düşürür. Bekleyen istekler, kapatma veya operatör tarafından istenen görevden çekilme sonrasında denetleyiciyi yeniden canlandıramaz.

### Bir denetleyici veya worker kaydetme {#enroll-a-controller-or-worker}

Paylaşılan yetki veritabanına `016_cluster_lease` Omnitron migrasyonunu uygulayın. Daemon servis ortamını `OMNITRON_CLUSTER_DATABASE_URL` ile yapılandırın. Denetleyicilere `titan_database_leases` üzerinde `SELECT`, `INSERT` ve `UPDATE` yetkileri verin. Worker'lar yalnızca `SELECT` yetkisine ihtiyaç duyar. Uzak bağlantılar `sslmode=verify-full` gerektirir. Onaylanmış kira yazmalarını koruyan bir veritabanı yük devretme politikası kullanın.

Örneğin özel `$OMNITRON_HOME/config.json` dosyasında aşağıdaki alanları ayarlayın. Katılımcılar arasında aynı küme kimliğini ve her kurulum için benzersiz, kararlı bir alıcı kimliği kullanın. Her hedefin eşleşen `nodeId` değerini yığın topolojisinde sabitleyin. Bir düğümün adresi, tahsisi kabul eden kimlikten bağımsız olarak değişebilir.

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

İki zamanlama alanı isteğe bağlıdır. Her kira en az üç yaşam sinyali (heartbeat) aralığını kapsamalıdır. Denetleyiciler ayrıca seçim için yerel bir filo kimliğine ihtiyaç duyar. Bir worker'ın kalıcı kaydı, yeniden başlatmada eksik bir yapılandırmayı veya farklı bir kimliği reddeder. Sıradan tek denetleyicili filolar varsayılan devre dışı modu kullanabilir.

## `OmnitronCluster` RPC servisi {#omnitroncluster-rpc-service}

| Metot | Yetki | Etki |
| ----- | ----- | ---- |
| `getClusterState()` | viewer/operator/admin veya denetim düzlemi servisi | Koordinasyon, yetki nedeni, epoch, gözlemlenen lider ve kira güncelliği |
| `stepDown()` | administrator | Yerel olarak rütbeyi düşürür, bu epoch'u serbest bırakır ve tekrar rekabet etmeden önce bir kira aralığı bekler |
| `isLeader()` | viewer/operator/admin veya denetim düzlemi servisi | Bu denetleyicinin şu anda onaylanmış güncel bir tahsise sahip olup olmadığı |

```bash
omnitron cluster status
omnitron cluster step-down
```

Durum çıktısı; `coordination: 'postgres-lease'`, `authority`, `reason`, `leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` alanlarını ve bu arka uç tarafından desteklenen alıcı işlemlerini `fencedOperations` içinde içerir. Otomasyonda `omnitron --json cluster status` komutunu kullanın. `participant` alanı bir denetleyiciyi, kayıtlı bir worker'ı ve tek başına çalışan bir daemon'u ayırt eder. Worker'lar kendi kayıtlı kimliklerini raporlar. Tanılama servisi olmayan eski bir eş, bilinmeyen katılım ve sıfırdan farklı bir CLI çıkış durumu döndürür. Kurtarma ön kontrolü, süreç sahibinin yeteneklerini ve korunan kanıtları ayrı ayrı denetler. `term` ondalık bir epoch dizesidir veya herhangi bir yetki gözlemlenmediğinde `null` değerini alır. Süresi dolmuş bir gözlemde `leaderId` bulunmaz. Önceki `votedFor` alanı kaldırılmıştır. CLI, Console'un düğüm tanılamasına döndürülen yetki ve nedenlerin aynısını raporlar.

Bir kira serbest bırakma işlemi onaylanamazsa görevden çekilme başarısızlık bildirir; yerel denetleyici rütbesi düşürülmüş olarak kalır ve veritabanı kirası normal şekilde sona erer. Başka bir denetleyicinin devraldığını asla iddia etmez. Süreç kapatma işlemi de yetkiyi serbest bırakmadan önce bekleyen alma/yenileme sonuçlarını geçersiz kılar.

### Yükseltme sınırı {#upgrade-boundary}

Bir arka ucu değiştirmeden önce eklemeli şema genişletmesini hazırlayın ve doğrulanmış bir geri alma (rollback) yapıtı saklayın. Mevcut master/slave süreçlerinin küme koordinasyonunu etkinleştirmesine gerek yoktur. Etkin bir denetim düzleminde eski eşler arası seçim denetleyicileri ile kira denetleyicilerini karıştırmayın: yeni koordinasyon modunu kabul etmeden önce tüm katılımcılarda eski seçimi devre dışı bırakın. Bu değişiklik tek başına çalışan iş yüklerini taşımaz veya durumlu bir yük devretmenin güvenli olduğunu kanıtlamaz.

## Yapılandırma senkronizasyonu — `ConfigSyncService` {#config-sync--configsyncservice}

Daemon, bir denetleyicide küme başlatması başarılı olduğunda bir yapılandırma karma (hash) izleyicisi oluşturur. İzleyici, karşılaştırma ve senkronizasyon yardımcıları sunar. Ekosistem dosyalarının denetleyiciler arasında otomatik dağıtımı daemon başlatmasına bağlı değildir. İncelenmiş bildirimleri her denetleyici üzerinde bağımsız olarak sağlayın.

## `OmnitronFleet` RPC servisi — düğüm envanteri {#omnitronfleet-rpc-service--node-inventory}

Kümelerden ayrıdır. Bir filo, kayıtlı herhangi bir düğüm kümesidir; lider seçimine ihtiyaç duymazlar.

| Metot | Yetki | Etki |
| ----- | ----- | ---- |
| `listNodes()` | viewer | Tüm kayıtlı filo düğümleri |
| `getNode({nodeId})` | viewer | Kimliğe göre tek bir düğüm |
| `getSummary()` | viewer | Toplu sağlık durumu, sayılar |
| `registerNode(registration)` | operator | Filoya bir düğüm ekler |
| `removeNode({nodeId})` | operator | Kaldırır |
| `setRole({nodeId, role})` | operator | Yükseltir / düşürür |
| `drainNode({nodeId})` | operator | Bir uç nokta yerleştirme bekletmesi koyar (`{ success, drainRevision }`); çalışan süreçler açık kalır |
| `resumeNode({nodeId, drainRevision})` | operator | Düğüm yaşam sinyali güncel olduğunda (`<= 30s`) ve `drainRevision` eşleştiğinde yerleştirme bekletmesini kaldırır |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | Çevrimdışı bir düğümdeki yerleştirme bekletmesini kaldırır ve düğümü çevrimdışı olarak işaretler |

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

`FleetSummary` ayrıca çevrimiçi/çevrimdışı sayılarının yanında `drainingNodes` bilgisini de raporlar. Boşaltma (draining), tam olarak o uç noktaya (`host` büyük/küçük harf duyarsız + `port`) bir kabul bekletmesi uygular; böylece yeni yerleştirmeler bu düğümü atlarken çalışan iş yükleri açıkça taşınana veya durdurulana kadar çevrimiçi kalır.

### Filo canlılığı {#fleet-liveness}

Master zamanlayıcı, kendi kayıtlı satırını yapılandırılan sağlık kontrolü aralığında günceller. Uzak sağlık ve bağlantı bilgileri, kayıtlı düğümlere yapılan kontrollerden ve kimliği doğrulanmış ağ (mesh) gözlemlerinden gelir. Bir çağırıcı, kimliğini sağlayarak keyfi bir düğümün canlılığını güncelleyemez.

Filonun çevrimdışı algılama eşiği,
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
(varsayılan `90_000 ms`) tarafından belirlenir.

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
- **Kontrol yapılandırması**: `getCheckConfig`, `setCheckConfig`
  (ping/SSH/omnitron zaman aşımları).
- **Linux dağıtımı ve kayıt (admin)**: teslimat, önizleme, geçiş ve kullanıcı çifti işlemlerinin yanında `inspectUserEnrollment`, `completeSystemReceiver`, `sealSystemPreparation` (toplam 56 açık metot).

### Çalışma süresi çubukları {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` metodu, zaman dilimlerine ayrılmış geçmiş sağlık durumunu döndürür. Web uygulaması bunu yeşil/sarı/kırmızı erişilebilirlik çubukları için kullanır.

| Parametre | Varsayılan (RPC metodu) |
| --------- | ----------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (dilim başına 5 dk) |

Her dilim, ping / omnitron çalışma süresini `0.0–1.0` arası bir yüzde olarak raporlar. (Daemon'un sağlık izleyici çalışanı daha uzun bir saklama penceresi tutar — `retentionDays: 90`, `uptimeIntervalMs: 86_400_000` — ancak bunlar bu metodun varsayılan pencerelemesini değil, kontrol depolamasını yönetir.)

## Durum senkronizasyonu — `OmnitronSync` servisi {#state-sync--omnitronsync-service}

Master-slave replikasyon mekanizması. Slave düğümler metrikleri, logları, izlemeleri (traces) ve uyarı olaylarını yerel olarak toplar. Master düğüm, kimliği doğrulanmış Netron bağlantısı üzerinden her 15 saniyede bir yığınları (batches) çeker, bunları içeri alır, ardından kabul edilen, yinelenen veya açıkça atılan kimlikleri (ID) onaylar. Başarısız olan girdiler bekleyen (pending) durumda kalır.

| Yöntem | Etki |
| ------ | ------ |
| `drainBuffer({limit?})` | Slave tarafı: periyodik senkronizasyonu beklemeden bekleyen verileri çeker |
| `ackDrained({ids, receipt?})` | Kimlikleri atomik olarak serbest bırakır ve işlenen (committed), atılan veya doğrulanmamış (unverified) sonuçlarını kaydeder |
| `getSyncStatus()` | Ölçülen kuyruk baytı/yaşı, kalıcı alındı (receipt) geçmişi, bitişik ilerleme ve kaydedilen kayıplar |

Saklanan geçmiş için, [denetleyici uzlaştırması](#reconcile-historical-metric-receipts) üzerinden `readUnverifiedMetrics` ve `acknowledgeReconciliation` yöntemlerini kullanın.
Yalnızca makinelere yönelik `issueAlertDrill` ve `inspectAlertDrill` yöntemleri ise [uyarı teslimat tatbikatının](./observability.md#alert-drill) worker tarafını sağlar.

### Bağlantı kimlik bilgileri {#connection-credentials}

Kayıtlı düğümler için denetleyici (controller), daemon'a her zaman bir Xec SSH tüneli açar ve taşıyıcı belirtecini (bearer token) yalnızca sayısal loopback dinleyicisine sunar. Tek başına erişilebilir bir genel TCP portu, yalnızca canlılık (liveness) yoklamasına izin verir. Yerleşik mesh bağlayıcısı (dialer), her düğüm için beş dakikalık bir `service_role` kimlik bilgisi üretir. Bu kimlik bilgisini, süresi dolmadan 30 saniye önce aynı Netron eş (peer) bağlantısı üzerinde yeniler; eşzamanlı çağrıları ve heartbeat okumalarını birleştirir. SSH tüneli ve çalışan işlemler yerinde kalır. Düğüm, her çağrıda imzalı kimliği ve geçerlilik süresini bağımsız olarak doğrular.

Kimlik bilgisi yenileme işleminin on saniyelik bir zaman sınırı vardır. Başarısızlık, bekleyen işlemin gönderilmesini engeller ve yeni bir kimlik bilgisiyle yeniden bağlanır; bir uygulama mutasyonunu yeniden oynatmaz. Reddedilen bir imza önbellekteki düğüm imzalama sırrını (signing secret) temizlerken, bir aktarım zaman aşımı sırrın yanlış olduğunu iddia etmez. Mesh durumu, kimlik bilgisi materyalini içermeden `credentialExpiresAt`, `credentialRefreshedAt` ve `lastCredentialError` alanlarını dışa açar. CLI ve Console, süresi dolmuş bir kimliği sağlıklı ve kimliği doğrulanmış bir bağlantıdan ayırt eder.

Çağrı başına belirteç geçerlilik süresini devreye alırken düğümlerden önce master'ı güncelleyin: eski master düğümler, kabul edilmiş bir eşin kimliğini yenileyemez. Özel bir bağlayıcı `refreshCredential` ve `expiresAt` sağlayabilir; yenilenemeyen kimlik bilgileri süre dolduktan sonra yeni bir bağlantı gerektirir. Düz, kimliği doğrulanmamış bir bağlantı canlılığı yoklayabilir ancak replikasyon yapamaz.

Mesh kimlik doğrulaması, uzak daemon'un sonlu bir geçerlilik süresine sahip `service_role` yetkilisini (principal) onaylamasını gerektirir. Bir ping erişilebilirliği kanıtlar. Kabul için bir sürüm numarası okumak, bir giden kutusunu (outbox) yoklamak ve komut göndermek kimliği doğrulanmış bir eş bağlantısı gerektirir. Aynı daemon adresini işaret eden birden fazla kayıtlı düğüm kimliği, kayıt belirsizliği giderilene kadar o adresi kontrol için kullanılamaz durumda bırakır.

Stack dağıtımları, mesh ile aynı kayıtlı daemon ana bilgisayarını, portunu ve isteğe bağlı düğüm kimliğini kullanır. Bir kayıt defteri (registry) veya güven deposu (trust-store) hatası, dağıtımı SSH gönderiminden önce durdurur.

SSH önyüklemesi (bootstrap) için, gözlemlenen ana bilgisayar parmak izini onaylamadan önce bağımsız olarak güvenilen bir kopyayla karşılaştırın. Otomasyon, tam ana bilgisayar, SSH portu ve kullanıcı için kayıtlı sabitlemeyi (pin) kullanır. Bir pin olmadan Xec, denetleyici hesabının `known_hosts` dosyasında eşleşen mevcut bir girdi gerektirir. Yeni bir makine, kimlik bilgilerini alabilmeden önce açık bir güven kararı gerektirir. [Bağlanmadan önce ana bilgisayarı inceleyin ve onaylayın.](./terminal.md#verify-the-host-before-connecting)

### Senkronizasyon yapılandırması — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

**Nihai tutarlılık (eventually consistent)** replikasyonu için tasarlanmıştır:
- Slave düğümler etkinleştirilmiş veri kategorilerini `synchronous=FULL` ayarlı yerel SQLite WAL içinde tamponlar. Yapılandırılan bayt bütçesi, teslim edilmemiş en eski girdileri çıkarabilir (evict); bu kayıplar kaydedilir.
- Kimliği doğrulanmış yeniden bağlantı sonrasında master çekme işlemi devam eder; başarısız girdiler tamponda kalır.
- Bağlantı yeniden denemesi üstel geri çekilme (exponential backoff) kullanır; uygulama süreçleri bağımsız olarak çalışmaya devam eder.
- İdempotent yığınlar — yeniden denemek güvenlidir.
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

Master çevrimdışıysa, slave uygulamaları bağımsız olarak çalışmaya devam eder. Replikasyon, yapılandırılan tampon bütçesine kadar verileri saklar. Master geri döndüğünde, bekleyen veriler sonraki taramalarda boşaltılır; durum ayrıca olası herhangi bir kayba dair kanıtları da korur.

### Bağlantıyı, birikmiş kuyruğu ve teslimatı ayrı ayrı okuma {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` komutu ve Console düğüm ayrıntıları, tarayıcı uyumlu `@omnitron-dev/omnitron/sync-reading` giriş noktası aracılığıyla aynı yorumlamayı kullanır:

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

Bağlı bir RPC kanalı replikasyonu değil, erişilebilirliği kanıtlar. Master ilerleme bildirmeden önce güncel bir durum bilgisi gereklidir. Boş bir kuyruk boşaltılmış (drained) demektir; genç bir kuyrukla birlikte yakın tarihli bir onay, yetişmekte olduğunu (keeping up) gösterir. Eski bekleyen veriler yakalamaya çalışıyor (catching up), yakın tarihli bir onayı olmayan bir kuyruk ise geride kalmış (behind) demektir. Süreler kaynak düğüm üzerinde ölçülür; böylece ana bilgisayar saat sapması (clock skew) yapay bir gecikme üretmez.

Yeni düğümler tam UTF-8 yük (payload) baytlarını bildirir. `bufferSize` bekleyen yükleri kapsar; `retainedBufferSize` ayrıca saklama süresi dolmayı bekleyen serbest bırakılmış girdileri de içerir. Bunların hiçbiri SQLite'ın, indekslerinin veya WAL'ın dosya sistemi boyutu değildir. İşlemsel tetikleyiciler ve indeksli aramalar tarafından sürdürülen bir tekil (singleton), her yoklamada tüm kuyruğu taramadan durum bilgisini sağlar. Eski şemalar ise ölçümlenmiş bir geri dönüş (fallback) yöntemi kullanır.

İsteğe bağlı `evidence` nesnesi, daemon değişiminden ve normal saklama (retention) işlemlerinden etkilenmeden varlığını sürdürür:

| Alan | Anlamı |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | Kaydedilen geçmişin kapsamı; daha önceki veriler için hiçbir garanti çıkarılmaz |
| `producedThrough` | Bu tamponda üretilen en yüksek yerel sıra numarası |
| `releasedThrough` | Artık beklemeyen bitişik sıra numarası; atılanları veya çıkarılanları (evictions) içerebilir |
| `committedThrough` | `firstTrackedId` konumundan itibaren bitişik kalıcı yük alındıları; bekleyen, doğrulanmamış veya kayıp bir girdide durur |
| `committedRows` | İlk veritabanı işlemesi (commit) veya daha sonraki yüke bağlı uzlaştırma ile onaylanan girdiler |
| `discardedRows` | Reddedilme kaydı tutulduktan sonra serbest bırakılan kalıcı olarak reddedilmiş girdiler |
| `unverifiedRows` | Kalıcı yük kanıtı olmayan serbest bırakılmış girdiler |
| `evictedRows` | Yerel tampon sınırları nedeniyle kaldırılan teslim edilmemiş girdiler |
| `lastCommittedAt`, `lastLossAt` | Onaylanan işlemeler ve bilinen kayıplar için kalıcı zaman damgaları |
| `reconciliation` | Sonraki `verifiedRows`, `restoredRows`, `lastReconciledAt` ve kanıt kapsamı (`master` veya `source`) |

Sıfır `unverifiedRows` sayısı, `firstTrackedId` konumundan itibaren bu kaydedilen dönemi (epoch) kapsar. Daha eski tamponlanmış satırlar `syncOutcome = NULL` değerine sahip olabilir; çünkü bunların alıcısı alındı muhasebesinden (receipt accounting) öncesine aittir. Bu eksiklik ne kalıcılığı ne de kaybı kanıtlar; bu satırlar bu uzlaştırma sınırının dışındadır ve sessizce onaylanmış sayılmazlar.

Bu sıra alanları, tamsayı duyarlılığını korumak için dize (string) türündedir. İlk izlenen girdiden önceki sınır, henüz hiçbir bitişik alındının kanıtlanmadığı anlamına gelir. Sayaçlar belirtilen izleme dönemine (epoch) uygulanır. Kayıplar, kuyruk boşaldığında bile görünür kalır; bir yeniden başlatma veya saklama (retention) geçişi bunları silmemelidir.

Master, her alındının sonucunu kendi verileriyle aynı işlem (transaction) içinde kalıcı hale getirir. Kaybolan bir yanıt ve tekrarlanan bir yığın bu sonucu korur: daha önce atılan bir girdi asla işlenmiş bir kopyaya dönüşmez. Bir atma (discard) kaydı başarısız olursa, kaynak o girdiyi bekleyen durumda tutar. `015_persistent_metrics` geçişinden (migration) itibaren metrikler, aynı işlem içinde Titan'ın PostgreSQL bağdaştırıcısı (adapter) üzerinden yazılır. Dolayısıyla başarılı alındılar hem yükün hem de defter (ledger) girdisinin işlendiğini kanıtlar. Orijinal ölçüm zaman damgası ve kimliği doğrulanmış kaynak düğüm korunur.

Güncellenmiş slave daemon'larda Titan'ın SQLite bağdaştırıcısı, grafik geçmişini ve replikasyon giden kutusunu (outbox) tek bir işlemde yazar. Başarısız bir giden kutusu yazma işlemi her ikisini de geri alır (rollback); aynı örnek kimlikleriyle (sample IDs) yapılan yeniden denemeler kuyruğa kopya eklemez. Bu, gecikmiş örnekleri atlayabilen yoklama filigranının (polling watermark) yerini alır. Grafik saklama politikası, teslim edilmemiş giden kutusu girdilerini asla kaldırmaz.

Geçmiş `unverifiedRows` kayıtları, bir yükseltme tarafından otomatik olarak terfi ettirilmez. Daha eski bir bellek içi (in-memory) hedef, orijinal örneklerini kalıcı hale getirmeden değerleri almış olabilir. Eski düğümler yeni kalıcı alındıları hemen alabilir, ancak atomik yerel giden kutusunu kazanmak için kendi arka uç (backend) güncellemelerine ihtiyaç duyarlar. Tampon sınırları ve bilinen kayıp sayaçları uygulanmaya devam eder; bkz. [metrik kalıcılık tanılama](./observability.md#metric-persistence-and-confirmation).

### Geçmiş metrik alındılarının uzlaştırılması {#reconcile-historical-metric-receipts}

Saklanan, serbest bırakılmış metrik girdilerini incelemek için `omnitron --json node reconcile <node>` komutunu kullanın. Tespit edilen geçmişi onarmak amaçlanıyorsa `--restore` bayrağını ekleyin. Sayfalar girdi ve bayt sayısıyla sınırlandırılmıştır, kaynak dönemini/sınırını (epoch/frontier) sabitler ve bir anahtar kümesi imleci (keyset cursor) döndürür. Normal toplama ve replikasyon bağımsız olarak devam eder.

Bir örnek yalnızca metrik adı, uygulama, kaynak düğüm, etiketler, orijinal zaman damgası ve değer eşleştiğinde eşleşmiş sayılır. Yeniden örneklenmiş (resampled) grafikler tam kaynak örnekler değildir. Bir kimliği farklı içerikle yeniden kullanmak işlemi başarısız kılar. Eksik geçmiş, normal veri alımıyla aynı kararlı örnek kimliği ve Titan PostgreSQL bağdaştırıcısı kullanılarak geri yüklenir. Eski bir noktanın geri yüklenmesi en son gösterge (gauge) değerinin yerini almaz.

Master'ın `sync_reconciliations` günlüğü (journal) yeni bir `present` veya `restored` kanıtı, yük özeti (payload hash), örnek kimliği, kaynak dönemi, orijinal defter sonucu, alındı kimliği ve doğrulama zamanını kaydeder. Geri yüklenen örnekler, kanıtlar ve özet sayaçları birlikte işlenir. Orijinal `sync_ingested` iddiası korunur: bugünkü bir onarım, eski alıcının verileri ilk teslimat anında kalıcı hale getirdiğini kanıtlamaz.

Kaynakta kanıt, hâlâ saklanmakta olan değişmez yük ve dönemle eşleşmelidir. Kaynağın günlüğü, `unverifiedRows` sayısının azaltılması ve `committedRows` sayısının artırılması tek bir SQLite WAL/FULL işleminde işlenir. Onay (acknowledgement), kaynak anlık görüntüsünü okumadan önce SQLite yazıcısını rezerve eder; böylece eşzamanlı canlı veri alımı, ertelenmiş bir okumadan-yazmaya yükseltmeyi (deferred read-to-write upgrade) geçersiz kılamaz. Orijinal `syncOutcome` ve `syncedAt` değerleri değiştirilmez. Tekrarlanan sayfalar ve kaybolan yanıtlar bir girdiyi iki kez sayamaz veya geri yükleyemez. Başarısızlıktan sonra aynı imleci yeniden deneyin; kuyruk sıfırlaması veya veritabanı geri yüklemesi gerekmez. Diğer kategoriler, budanmış yükler, reddedilen girdiler, çakışan içerikler ve başka bir dönem bu metrik kurtarma yoluyla onaylanamaz.

İsteğe bağlı günlük, Titan/Kysera aracılığıyla genel Omnitron geçiş çalıştırıcısını (migration runner) kullanarak kendi sağlama toplamlı (checksummed) `sync_reconciliation_migrations` geçmişine sahiptir. İki tablo ekler ve çekirdek kayıt defterini (registry) değiştirmeden bırakır. Aynı kodla derlenmiş ve incelenmiş bir worker, uygulama sahipliğini veya servis birimlerini değiştirmeden, çalışan daemon'un yanında eski bir düğümü uzlaştırabilir. Worker'ı sabitleyip doğrulayın, düğümün mevcut yerel bağımlılıklarını kullanın ve önce veritabanını eski çalışma zamanıyla (runtime) yeniden açmayı test edin. Normal CLI, RPC kullanır ve hiçbir zaman örtük olarak bir worker yüklemez.

Geri yükleme `monitoring.metrics.historyMaxAge` ayarına uyar; saklama süresi sonrasında eksik kalan ve daha önce işlenmiş olan veriler sessizce diriltilmez. Bir kanıt, süresiz yük saklamayı veya replika/yedek erişilebilirliğini değil, geçmişte yapılmış bir işlemeyi (commit) kaydeder. Kanıt günlükleri, tam yükler olmadan, grafik ve kuyruk saklama politikalarından bağımsız olarak özetleri (hashes) ve kimlikleri saklar. Çözülmemiş herhangi bir geçmiş boşluk veya kaydedilmiş kayıp devam ettiği sürece, bitişik sınır tutucu (conservative) davranır ve önceki sınırında kalabilir. Bu belirsizliğin ötesine yalnızca tüm boşluklar giderildiğinde ve bilinen hiçbir kayıp kalmadığında ilerler. CLI ve Console, doğrulanmış/geri yüklenmiş sayıları çözülmemiş geçmişten ayırt eder; okunamayan bir kanıt günlüğü açık bir tanılama hatası olarak kalır.

### Teslimat makbuzlarından önceki geçmiş {#history-before-delivery-receipts}

`firstTrackedId` öncesindeki verilerin özgün, kalıcı bir teslimat kanıtı yoktur. Standart `node reconcile` komutu kasıtlı olarak izlenen sınırın içinde kalır. Ayrı bir saklanan geçmiş denetimi, özgün beyanları yeniden yazmadan veya o sınırı geriye çekmeden şu anda neyin mevcut olduğunu tespit edebilir.

Eski geçmişi kurtarırken şu sırayı izleyin:

1. Kuyruk saklama politikası daha fazla kanıtı silmeden önce, kaynak düğümlerdeki tutarlı SQLite anlık görüntülerini koruma altına alın. Eski anlık görüntülerin ve PostgreSQL yedeklerinin envanterini çıkarın; doğrulama veritabanlarını ve sentetik duman testi (smoke-test) kayıtlarını hariç tutun.
2. Çakışan kaynak kimliklerini tam içeriklerine göre doğrulayın. Tekrarlanan anlık görüntüleri özgün arabellek sıra numarası veya günlük UUID'sine göre birleştirin. Kaynak dosya karmalarını (hash), kesin zaman sınırlarını, satır sayılarını ve varsa eksik sıra aralıklarını kaydedin.
3. Sınırlı sayfaları hedefle karşılaştırarak inceleyin. Bir metrik; özgün adı, değeri, zaman damgası ve normalleştirilmiş etiketleriyle eşleşmelidir. Yeniden örneklenmiş bir gösterge (gauge), özgün bir ölçüm değildir. Eski SQLite günlükleri, iletilen mikrosaniye sırası yerine milisaniye düzeyini saklıyordu: tüm yapılandırılmış alanlar ve eşit kayıt sayısı dahil olmak üzere saklanan hassasiyet düzeyinde karşılaştırma yapın.
4. Yalnızca eksik ve uygun kayıtları geri yükleyin. `reconcileHistoryPage`, Titan'ın PostgreSQL işlem (transaction) bağdaştırıcısını kullanır; yükler, sayfa kanıtları ve ilerleme sayaçları, kalıcı PostgreSQL ayarlarıyla birlikte işlenir. Gözden geçirilmiş bakım çalışanında kimlik doğrulamalı aktarımı, yerel çalışma zamanını ve bellek/sayfa bütçelerini açık tutun. Arka plan servisi (daemon) hiçbir zaman böyle bir çalışanı örtük olarak kurmaz veya çalıştırmaz.
5. Kurtarma sonrasında salt okunur bir içerik karşılaştırmasını tekrarlayın. Çözümlenmemiş aralık veya hassasiyet kısıtlamaları dahil olmak üzere anlık görüntüleri ve denetim raporunu saklayın.

Ham dosyalar, veritabanı anlık görüntülerinde bulunmayan ek olaylar sağlayabilir. Etkin dosyalar için sabit bir bayt aralığı da dahil olmak üzere, özgün dosyaları kendi ana bilgisayarlarında koruyun. Yalnızca güvenilir bir mutlak zaman damgasına ve net bir olay kimliğine sahip kayıtları içe aktarın. Eklemeden önce hem tam yapılandırılmış içeriği hem de mevcut olayın zamanını ve mesajını kontrol edin: bir üstveri uyuşmazlığı, yinelenen kayıt ekleme veya eski satırın üzerine yazma izni değil, açık bir çözümlenmemiş durumdur. Tarihsiz satırları ve tamamlanmamış çok satırlı kayıtları arşivde tutun; fiziksel satır sayısı, kayıp olay sayısı anlamına gelmez.

Bir zaman/mesaj çakışması yalnızca ek kimlik kanıtıyla çözülebilir. Örneğin, iki bitişik yaşam döngüsü kaydı aynı milisaniyede farklı `workerId` değerleri içerebilir. Bunları iki ayrı olay olarak ele almadan önce özgün satırları, karmalarını ve saklanan tüm alanları karşılaştırın. Tek başına farklı bir üstveri değeri, olayın eksik mi olduğunu yoksa aynı olayın dönüştürülüp dönüştürülmediğini belirlemez.

Gözden geçirilmiş bir kurtarmayı `resolvesGap` içeren yeni bir `HistoryManifest` olarak kaydedin: `sourceId`, `gapIndex`, `gapDigest` (`historyGapDigest` üzerinden), `evidenceDigest` ve özlü bir `explanation`. Referans; aynı düğüm ve kategorideki önceden doğrulanmış bir kaynakla eşleşmeli ve bilinen pozitif boşluk sayısı, yeni kaynağın beklenen sayısına eşit olmalıdır. Özgün bildirim (manifest) ve sayfa kanıtları değişmeden kalır. Bilinmeyen sayılar, değişmiş parmak izleri, çakışan kurtarmalar ve süresi dolmuş kayıtlar bir boşluğu kapatamaz. Yalnızca beklenen tüm satırları ve doğru karma zincirini içeren son işlem, ayrı kurtarma kanıtını ortaya çıkarır. Bunlar, keyfi çözüm bayrakları kabul eden yeni bir RPC değil, gözden geçirilmiş bakım işlemleridir.

`sync_history_sources` değişmez bildirimleri ve ilerlemeyi; `sync_history_pages` ise sıralı sayfa karmalarını ve işleme (commit) sonuçlarını depolar. Bunların sağlama toplamlı ayrı taşıma (migration) geçmişi, Omnitron/Titan/Kysera çalıştırıcısını kullanır. Sayfalar, son özeti (digest) ve toplam satır sayısı kaynak bildirimle eşleşmesi gereken bir karma zinciri oluşturur. Kaybolan bir yanıt aynı sayfayı yeniden oynatabilir; değişmiş veri, kırılmış bir zincir veya çakışan bir kimlik işlemi başarısız kılar. Kısmi bir içe aktarma açıkça kısmi olarak kalır. Normal veri alımı, canlı göstergeler, kaynak sayaçları ve uygulama sahipliği bundan etkilenmez.

Kapsamı `omnitron node check <node>` ile inceleyin veya Console düğüm tanılamasında **History before receipts · coverage and gaps** bölümünü genişletin. Her ikisi de aynı `history` DTO'sunu okur: kaynak zaman sınırları, kontrol edilen/beklenen satırlar, mevcut/geri yüklenen sayılar, doğrulama zamanı, saklanan zaman damgası hassasiyeti ve açık boşluklar. Kurtarılan bir boşluk; açıklamasını, doğrulama zamanını ve ayrı kaynak kimliğini `resolved` altında gösterir; çözümlenmemiş boşluklar görünür kalır. Doğrulanmış bir kaynak aralığı daha önceki geçmişi belgelemez. Bilinmeyen sayıda eksik satır bilinmeyen olarak kalır; boş bir kuyruk bunu sıfıra dönüştüremez.

Onarım sırasında yapılandırılmış saklama politikasına uyun. Metrik kurtarma, geçmiş ufkunun ötesindeki noktaları reddeder. Seçilen günlük ufkunun dışındaki eksik günlükler `expiredRows` olarak sayılır ve korunan kaynak arşivlerinde kalır; yalnızca tekrar budanmak üzere yeniden eklenmezler. İşleme (commit) kanıtları, her yükün kalıcı olarak saklanmasını değil, belirli bir zamandaki denetimi tanımlar. Veritabanı yedekleri, canlı tabloda ikinci bir kopya oluşturmadan mevcut günlük UUID'lerini ve tam içeriklerini bağımsız olarak kanıtlayabilir.

### Tekrarlanabilir yerel düğüm paketleri {#reproducible-native-node-bundles}

Yerel arka plan servisi güncellemelerini çalışan sürümün yanında hazırlayın. `package-lock.json` içeren bir paket `npm ci --omit=dev` ile kurulur; yükleyici, aday dizini yayınlamadan önce bu kilit dosyasındaki herhangi bir değişikliği reddeder. Kilit dosyası olmayan eski paketler kurulum yollarını korur, ancak geçişli (transitive) bağımlılık sürümleri dondurulmaz. Tekrarlanabilir bir filo dağıtımı hazırlarken bir kilit dosyası ekleyin ve doğrulayın.

Kurulum ve etkinleştirme birbirinden ayrıdır. Kurulum; arşiv karmasını doğrular, yeni bir kardeş dizine kurar, CLI'ını çalıştırır ve ortaya çıkan bağımlılık ağacını kaydeder. Bu sürümü yeniden kullanmak, tam kurulum makbuzunu doğrular. Çalışan bir sürümü yerinde onarmaz. Yerel bağımlılıklar hedefin işletim sistemine, mimarisine ve Node çalışma zamanına göre derlenmeli ve test edilmelidir; macOS'ta dondurulmuş bir çalışma zamanı, bir Linux paketi değildir.

Hâlâ uygulama süreçlerinin sahibi olan bir arka plan servisi, tam bir düğüm güncellemesi için kontrollü bir yeniden başlatma gerektirir. Önce çalışan ve durdurulmuş uygulama envanterini, proje önyükleme politikasını, geçerli çerçeve sürümünü, servis birimini, özel durumu ve çoğaltma kuyruğunu eksiksiz şekilde yakalayın. Her uygulama, bağımlılıklarının bağımsız olup olmadığını bildirmeli veya geri döndürülebilir bir çerçeve bağlama (framework-binding) sözleşmesi sağlamalıdır. Bakımdan önce yalıtılmış kopyalar üzerinde hem aday bağlamayı hem de önceki bağlamanın geri yüklenmesini doğrulayın. Geri alma sırasında uygulama sürümlerini, kimlik bilgilerini ve verilerini koruyun; yedekten sonra toplanan girdilerin üzerine asla eski bir çoğaltma veritabanını geri yüklemeyin.

Etkinleştirmeden önce Omnitron, önceden çevrimiçi olan uygulamaların disk üzerindeki önyükleme (bootstrap) bildirimlerini adayın yalıtılmış okuyucusu, hizmet veren Node yürütülebilir dosyası, ön yükleme argümanları, çalışma dizini ve özel ortam değişkenleriyle birlikte okur. Başarısız bir okuma, herhangi bir süreç durdurulmadan veya bağımlılık yeniden bağlanmadan önce geçişi reddeder; CLI ve Console aynı yükseltme hatasını alır. Ortam değişkenleri düğümde kalır ve envanter ya da kurtarma makbuzlarına yazılmaz. Aynı önyükleme yolları bir kez kontrol edilir, çevrimdışı uygulamalar içe aktarılmaz ve klasik uygulamalar kendi bağlama ve sağlık sözleşmeleri kapsamında kalır. Okumanın toplam iki dakikalık bir zaman sınırı vardır. Bu işlem yükleyiciyi mevcut uygulama bağlamalarına karşı doğrular; aday bağlamaların yalıtılmış kopyalar üzerinde test edilmesinin yerini almaz.

Bir bildirim okuması her çalışan (worker) modülünü içe aktarmaz. Yalıtılmış veya sabitlenmiş bir uygulama çalışma zamanını değiştirmeden önce, paket karmaları ve yerel eklentilerin (native addons) yanı sıra tam fiziksel npm bağımlılık grafiğini doğrulayın. Node aynı ada sahip yerleşik bir modüle sahip olsa bile `process`, `buffer` veya `events` olarak bildirilen bir bağımlılık bir npm paketidir; yerleşik modülü ikame eden bir bildirim, karma kontrolünden geçebilir ancak `process/` gibi bir içe aktarmada başarısız olur. Her kaydın doğrulayıcısını ve bağımlılık anlık görüntüsünü yapıtlarıyla birlikte saklayın ve uygulamaları durdurmadan önce eksik anlık görüntüleri reddedin.

Her seferinde bir düğümü güncelleyin. Bir sonraki düğüme geçmeden önce önceden çalışan her uygulamanın sağlığını, RPC kimlik doğrulamasını ve çoğaltma ilerlemesini doğrulayın. Yalnızca çalışan bir arka plan servisi bu kontrolü karşılamaz. [Arka uç devir iş akışı](./backend-handoff.md), yalnızca ayrı olarak hazırlanmış bir yerleşik sahip (resident-owner) geçişinden sonra kullanılabilir hale gelir; normal bir paket yükseltmesi süreç sahipliğini veya sistem hesabını sessizce değiştirmez.

### Kademeli yükseltmeler ve veritabanı değiştirme {#rolling-upgrades-and-database-replacement}

Ana sunucuyu (master) ve düğümleri birbirinden bağımsız olarak yükseltin. Yeni ana sunucular `committedIds` ve `discardedIds` içeren sürümlendirilmiş bir makbuz ekler; eski düğümler bu ek alanı yok sayar. Yeni düğümler eski onayları kabul etmeye devam eder ve bunları doğrulanmamış olarak kaydeder. Yalnızca özel bir alıcıya gönderim (push) yapan bir çalışanın, denetleyicisini yükseltmeden önce kimlik doğrulamalı çekmeyi (pull) desteklemesi gerekir. Dağıtımı ilerletmeden önce güncel bir ağ (mesh) durumunu ve yeni bir makbuzu kontrol edin.

SQLite taşıması sırasında mevcut bekleyen kimlikler değişmeden kalır. Yeni eklenen girdiler, aktarım hattında kalıcı rastgele bir arabellek dönemi (epoch) ve sıra numarası kullanır. Bu nedenle yeni bir yerel veritabanı, ana defterdeki (master ledger) önceki veritabanının kimlikleriyle çakışamaz. Başka bir dönemden gelen bir makbuz reddedilir. Bir veritabanı anlık görüntüsünü geri yüklemek, yeni bir veritabanı oluşturmakla eşdeğer değildir: tüm durumunu birlikte geri yükleyin ve yeniden oynatmayı ana sunucuyla koordine edin. Tabloları manuel olarak kopyalamayın veya sıra numaralarını sıfırlamayın.

SQLite kanıtları, Titan ve Kysera tarafından desteklenen genel Omnitron taşıma (migration) çalıştırıcısını kullanır. Şema değişiklikleri ve taşıma geçmişi birlikte işlenir. Taşıma eklemelidir ve yıkıcı bir otomatik geri alma içermez. Eski ana sunucular yeni düğüm yığınlarını onaylayabilir, ancak makbuzları doğrulanmamış kalır. Bir düğüm dönem-nitelikli (epoch-qualified) kimlikler üretmeye başladıktan sonra ikili dosyasını eski sürüme düşürmek açık bir uyumluluk planı gerektirir: eski bir üretici sayısal kimliklere geri döner ve bekleyen bir girdiyi farklı bir defter anahtarı altında yeniden gönderebilir. Arka uç uyumluluk kontrolleri hem ana sunucu hem de yerel düğüm taşıma kayıtlarını kapsar. Ana sunucu taşıması `014_replication_receipts`, önceki atılmalar (discards) güvenilir bir şekilde çıkarılamadığı için geçmiş sonuçları doğrulanmamış olarak işaretler. Yinelenenleri önleme (deduplication) defterinin bir saklama penceresi vardır; sınırsız bir tam olarak bir kez (exactly-once) arşivi değildir.

## Linux sistem güncellemesi teslim etme {#linux-system-delivery}

Kayıtlı bir Linux sunucusu, mevcut servisleri çalışmaya devam ederken
nitelikli bir operatör ve bir sunucu planı alabilir. Teslimatı ve etkinleştirmeyi
ayrı onaylar olarak ele alın. Bir yönetici hesabı kullanın ve her sunucu için
orijinal gelen kutusu kimliklerini, bildirim özetlerini ve incelemelerini saklayın.

| Aşama | Komut | Saklanacak kanıt |
| --- | --- | --- |
| Sunucuyu tanımlama | `omnitron fleet rollout delivery-recipient <node>` | Sabitlenmiş yönetici kaydı. Bu komut, düğümle iletişim kurmadan denetleyici kaydını okur. |
| Alıcı arşivini kabul etme | `omnitron fleet rollout import-receiver-catalog <directory>` | Orijinal arşivin yerel katalog incelemesi ve bağımsız yeterlilik kanıtı. |
| Alıcıyı bağlama | `omnitron fleet rollout import-receiver <binding>` | Seçilen alıcı için yerel gelen kutusu kimliği ve bildirimi. |
| Alıcıyı kurma | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` bir özet döndürür. `install` ve `inspect`, bu özeti ve orijinal bildirimi gerektirir. Aktarım öncesi ve açma sonrası birim bütçeleri, `/root` ve `/root/.omnitron-maintenance/runtime/releases` üzerinde `runtimeReserveBytes` (kapasitenin 1/64'ü, 1–8 GiB) ile arşiv, doğrulayıcı, kaynak, kopya ve yuvarlama payını ayırır. Doğrulanan kopyalama öncesi rezerv retleri `runtime-copy-refused` (`copy-refused.json`, denetim `refused-before-copy`) kaydını düşer; sonucu bilinmeyen boş bir yuva ise `passive-receiver-vacancy` (`replayAuthorized: false`) kaydını düşer. Çözümlenmemiş pasif bir alıcıyı orijinal kurulumu yeniden oynatmadan tamamlamak için bağımsız olarak kurulmuş bir denetleyici ile `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> ...` komutunu kullanın. Kurulum, çalışma zamanı seçimini değiştirmez. |
| Operatör veya plan içe aktarma | `omnitron fleet rollout delivery-import <binding>` | Her teslimat için ayrı bir yerel gelen kutusu ve bildirim. |
| Girdileri teslim etme | `omnitron fleet rollout delivery <operation> <inboxId>` | `review` çıktısından alınan alıcı özetini saklayın. Bunu `operator` veya `plan` için ve sonraki `inbox-status` ya da `inspect` işlemleri için kullanın. Çekirdek katalog hazırlaması (`stageCatalogRuntime`), aynı baytları yeniden yüklemeden doğrulanmış pasif alıcının korunan `runtime.tgz` dosyasını stdin üzerinden yeniden kullanır. |
| Geçişi inceleme | `omnitron fleet rollout system-transition prepare <inboxId>` | **Plan** gelen kutusunu, bildirimini, alıcı incelemesini ve yerel seçim revizyonunu kullanın. Onaylamadan önce döndürülen yığınları, uygulama ve konteyner sayılarını kontrol edin. |
| Doğrudan geçişi gözlemleme veya mühürleme | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` / `system-seal <review\|seal\|observe> <inboxId>` | `system-preview`, korunan çalışma zamanı önizlemelerini ve kaydedilmiş geri alma önyüklemesini (`coldStackAdmissionProtocol: 1`, `runtimeRestartProtocol: 1`) doğrular; `observe-prepare`, hazırlığı tekrarlamadan başarısızlık durumunda tek bir sınırlandırılmış `refusal-<hostReview>-<uuid>.json` tanılama çıktısı üretir; `observe-external --review <sha256>`, denenmemiş bir schema-5 planı üzerinde bağımsız olarak tamamlanmış doğrudan bir kurulumu sunucunun kabul edilmiş `runtime update status --journal` alındı özetini kullanarak uzlaştırır; `system-seal` (veya `xec update seal-deploy`), bir değiştirme başlatmadan bağımsız doğrulanmış bir operatör aracılığıyla onaylanmamış doğrudan bir hazırlığı mühürler. |
| Linux kullanıcı-yöneticisi çifti | `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Salt okunur kayıt (`user-enrollment`, `schema: 1`, `activationAuthorized: false`), nitelikli bir kullanıcı-yöneticisi operatör arşivi yerleştirme (`xec host-operator --user-pair`), bir `userDeploymentPolicy` schema-1 planını gözlemleme ve teslim etme ile onaylanmış yerleşik user-pair komutunu çalıştırma veya gözlemleme (`kind: 'user'` ile `xec update deploy <policy>`). |

Bunlar komut adlarıdır. Gerekli girdiler için sabitlenmiş CLI'ın `--help`
seçeneğini kullanın. İncelenen geçişi yalnızca geçişin `apply` adımı talep
edebilir. Hem `apply` hem de `recover`, `--recipient-review` içindeki alıcı
özetine ek olarak `--review` içinde orijinal hazırlık özetini gerektirir.

Linux systemd üzerinde (birebir `systemd-run` argümanları kullanan systemd 249
dahil) üç rolün tamamının gözetimsiz doğrudan soğuk A→C değişimi için, aday C
`directPairRestartProtocol: 1` bildirdiğinde (`[A, C]` şeklinde ardışık iki
yerel derleme alındısıyla Node `22.23.4` veya `24.10.0` üzerinde nitelendirilmiş,
en az 30 sn boyunca 3 sağlıksız kontrolden sonra otomatik geri almayı prova
etmiş) `xec update deploy <policy>` veya `xec update host-auto <policy>`
kullanın. `xec update deploy`, bir sonraki politika kaydı için `acceptedUnits`
(sahip/koruyucu birim SHA-256 parmak izleri) bilgisini `operation.json` içinde
kalıcı kılar, hazırlık aşamasından önce, kabul anında ve geri almada onaylanmış
uygulama ağacı taşımalarını doğrulamak için politikada `releaseTrees` alanını
destekler ve kalıcı kabulün ardından yalnızca doğrulanmış yinelenen gelen kutusu
`runtime.tgz` dosyalarını temizler (buna karşın `receiverRetentionProtocol: 1`
kullanan olağan ardıl alıcı kurulumları, yalnızca yeterli RPC bütçesi kaldığında
kiralama altında önceki yüklemenin yinelenen `source/` ve `runtime.tgz`
dosyalarını kullanımdan kaldırır, `inspect` sırasında bunu asla yapmaz). Büyük
artifaktları aktarmadan önce, ayrılmış sunucu disk kullanımını
`pnpm exec xec host-usage --node-id <uuid> --fingerprint <pin> [--tree root|outside-service|outside-workers|producer|service-data|runtime]`
ile inceleyin (sınırlandırılmış boşta öncelikli GNU `du` çalıştırmadan önce SSH
pinini kontrol eden salt okunur bir Pipeline oluşturur). Linux kullanıcı-yöneticisi
sunucuları (`kind: 'user'`) için, kayıtlı sunucuyu
`omnitron --json fleet rollout user-enrollment <file>` ile salt okunur olarak
inceleyin, doğrulanmış operatör arşivini
`xec host-operator <commit> ... --user-pair` ile
`$OMNITRON_HOME/user-pair-operators/<review>` altına kaydedin ve tek incelemeli
arka uç hazırlaması, sürüm/alıcı sabitli ağ geçidi tutma/doğrulama/bırakma
(`omnitron stack maintenance --user-hold <hex>`), yerleşik user-pair devri
(`verifyManagedBoot`) ve daha önce kullanımdan kaldırılmış ölü bir kurucunun
yayımlanmamış en fazla bir `.install-<token>` kopyasının kabul sonrası
kullanımdan kaldırılması için `xec update deploy <policy>` çalıştırın. İncelenmiş
bir `NATIVE.json` dosyasına karşı arşiv indirmelerini okuyucu kilitlerinden
ayırmak için `xec update fetch <commit> ... --baseline-catalog <file>`,
onaylanmamış doğrudan bir hazırlığı yeniden oynatmadan mühürlemek için
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run | --review <digest> [--observe]]`,
kabul edilmiş doğrudan bir kurulumdan veya doğrulanmış geçmiş bir taşımadan
sonra (kesin olmayan bir apply için asla kullanılmaz) yerel günlükteki bayat
`pending: 'prepare'` girdisini kullanımdan kaldırmak için
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>]`
ve servis hesabının seçili CLI'ı için `runuser` aracılığıyla root yetkisini
bırakan `0700` başlatıcısı oluşturmak için `xec host-client` komutunu kullanın.

**Bir yanıt kaybolursa**, aynı gelen kutusunu koruyun. Alıcı kurulumu için
`receiver inspect` kullanın. Pasif teslimat için `delivery inbox-status` ile
`delivery inspect` çıktılarını karşılaştırın. Bir geçiş için, kurtarmayı
düşünmeden önce `system-transition status` / `observe` çıktılarını ve orijinal
örnek ile operatör alındılarını kontrol edin. Başka bir apply isteği göndermek,
halihazırda devam eden bir geçişi kesintiye uğratabilir.

### Sunucunun devraldığı nokta {#linux-host-operations}

Alıcı üzerinde `omnitron service system-delivery`, dosyaları almadan önce
kayıtlı uç noktayı, hesabı ve fiziksel örneği kontrol eder;
`omnitron service receiver-completion` ve `omnitron service receiver-retention`
pasif alıcı tamamlamayı ve önceki yükleme temizliğini yönetir;
`omnitron service system-preview` servis hesabı altında hem korunan çalışma
zamanı önizlemelerini hem de kaydedilmiş geri alma önyükleme kontrollerini okur
ve `omnitron service system-transition` (`prepare`, `apply`, `recover`,
`observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`,
`verify-forward`) incelenmiş bir systemd çift geçişini denetler (gizli
`omnitron service system-seal` ise onaylanmamış doğrudan hazırlıkları mühürler).
Linux kullanıcı-yöneticisi sunucuları için `omnitron service user-enrollment`
(salt okunur), `omnitron service user-operator`, `user-pair-prepare`,
`user-pair-import`, `user-pair` (`execute`, `observe`) ve gizli
`omnitron service user-pair-maintenance` çalışanı salt okunur kaydı, kiralanmış
operatör yerleştirmeyi, plan bağlamayı, ağ geçidi tutmalarını ve tek
kullanımlık çalıştırmayı yönetir. Sunucu tarafı uzlaştırma, kesintiye uğramış bir
işlemi inceleyebilir. Harici bir değişimden sonraki ileri önyükleme, ayrı bir
`review-forward` özeti gerektirir. `omnitron service system-transition-worker`,
geçiş mekanizması tarafından başlatılan gizli bir çalışandır. Manuel olarak
çağırmayın.

Yeterlilik girdileri, kabul koşulları, replika kapasite politikaları ve kurtarma
prosedürleri için [0.4.48 sunucu yükseltme kılavuzuna](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/HOST-UPGRADES.md),
[alıcı tamamlama kılavuzuna](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/docs/receiver-completion.md),
[dağıtım kılavuzuna](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/DEPLOYMENT.md) ve
[küme kapasitesi kılavuzuna](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/CLUSTER-CAPACITY.md)
bakın.

### Küme kapasitesi ve aşamalı kabul {#cluster-capacity-and-rolling-admission}

Gerekli replikaları (en yüksek bağlantı sayısı, saniyedeki en yüksek istek
sayısı ve ek paydan hesaplanan `serving + reserveNodes`) ve isteğe bağlı
minimum sunucu maliyetini hesaplamak için `omnitron.config.ts` içinde bir
yığında isteğe bağlı `capacity` (`StackCapacity`) tanımlayın. Aşamalı küme
dağıtımları, `required - 1` değerinden daha az diğer hazır sunucu kalırsa
(gözlemleri `<= 30s` eski olan) otomatik olarak duraklar, geçiş sahibine ve
ardından doğrulanmış boş veya durdurulmuş yuvalara öncelik verir ve düğüm bazlı
seçimden önce yığın çapında Redis veritabanı tahsisini sabitler. Eklemeleri
`omnitron topology capacity <project> <stack> [--draft]` ile inceleyin ve
hazırlayın.

## Çoklu bölge desenleri {#multi-region-patterns}

Her bağımsız bölge için ayrı bir küme kimliği ve yetki veritabanı kullanın.
Bölgeler arası tek bir kontrol düzlemi, her katılımcının kiralama bütçesi
dahilinde aynı yazılabilir birincile ulaşmasını gerektirir. Bağımsız olarak
yönetilen düğümler, bir kümeye kaydolmadan filo envanterini ve replikasyonu
kullanabilir.

## Bağlantı kaybı ve veritabanı yük devri {#connectivity-loss-and-database-failover}

Ağdan izole olmuş bir denetleyici, yenileme başarısız olduğunda veya yerel son
süre dolduğunda kullanılabilir yetkisini kaybeder. Yetkili birincili okuyamayan
bir çalışan yeni bir durdurma etkisini reddeder. Okunabilir bir yedek, durdurma
yetkisi veremez. Bir veritabanı kurtarmasının ardından, geri yüklenen kiralama
geçmişini alıcılar tarafından kabul edilen dönemlerle karşılaştırın. Daha eski
bir dönem veya aynı dönemde çakışan bir örnek uzlaştırma gerektirir. Kısmi bir
işlemi yeniden denemeden önce mevcut uygulama sahiplerini koruyun ve düğüm
alındılarını inceleyin.

## İşlemler {#operations}

| Amaç | Komut |
| ---- | ------- |
| Küme durumunu kontrol etme | `omnitron cluster status` |
| Mevcut liderliği bırakma (yönetici) | `omnitron cluster step-down` |
| Düğüm kaydetme | `omnitron node add --name N --host H ...` |
| Tüm düğümleri kontrol etme | `omnitron node check` |
| Filo üyelerini ve tutmaları listeleme | `omnitron fleet list` |
| Yerleştirme tutması koyma (drain) | `omnitron fleet drain <member-id> [--apply]` |
| Boşaltılmış bir üyeyi devam ettirme | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| Çevrimdışı ve boşaltılmış bir üyeyi serbest bırakma (yönetici) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Düğüm bazında bağlantı kontrolü | `omnitron node check <id>` |
| Uyarı teslimat tatbikatı | `omnitron node alert-drill <node> [--reconnect]` |
| Çalışan metriklerini uzlaştırma | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Filo durumu | `omnitron fleet status` |
| Filo sağlığı | `omnitron fleet health` |
| Filo metrikleri | `omnitron fleet metrics` |

## Anti-pattern'ler {#anti-patterns}

- **Gözlemlenen bir lideri daha sonraki bir etki için yetkilendirme olarak kabul etmek.** Veritabanı işleminde veya uzak alıcıda güncel bir epoch zorunlu kılın.
- **Tek bir koordinasyon ad alanındaki denetleyiciler için bağımsız veritabanları kullanmak.** Tüm adaylar, kurtarma sürecinde epoch'ları koruyan tek bir yazılabilir yetkili kaynak kullanmalıdır.
- **Eski eş oylamasını (peer voting) PostgreSQL kiralama (lease) mekanizmasıyla karıştırmak.** Koordine edilen işleri kabul etmeden önce tüm etkin katılımcıları gözden geçirilmiş bir plan üzerinden geçirin.
- **Süresi dolmuş kiralama satırlarını silmek.** Bu işlem fencing epoch'larını sıfırlar; sahipliği geçmişini silmeden serbest bırakın.
- **Sınırsız havuz/kilit beklemeleri.** Sonlu havuz edinme süre sınırları yapılandırın; kiralama işlemleri SQL ifadelerini ve kilit beklemelerini zaten sınırlar.
- **`OmnitronSync`'i düşük gecikmeli bir RPC gibi kullanmak.** Bu, nominal olarak 15 sn'lik bir master çekme (pull) periyoduna sahip toplu replikasyondur. Daemon'lar arası gerçek zamanlı koordinasyon için ilgili servise doğrudan RPC kullanın.
- **Bir slave'in `data/daemon-state.db` dosyasını düzenleyip bunun yayılmasını beklemek.** Slave'ler master yapılandırmasının alt akışındadır (downstream). Yapılan düzenlemeler bir sonraki senkronizasyonda üzerine yazılarak silinir.

## Ayrıca bkz. {#see-also}

- [Mimari](./architecture.md#cluster-subsystem) — kümenin sistem içindeki yeri
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Servis referansı](./services-reference.md) — `OmnitronFleet`, `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — küme yapılandırma alanları
