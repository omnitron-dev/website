---
sidebar_position: 9
id: "tr/omnitron/cluster"
slug: "/tr/docs/omnitron/cluster"
title: "Küme + Filo"
description: "Çok düğümlü Omnitron — lider seçimi, durum çoğaltma, filo operasyonları."
locale: "tr"
canonicalId: "omnitron/cluster"
canonicalSha256: "77271699e9f22892"
---

# Küme + filo {#cluster-fleet}

Omnitron'u birden fazla düğümde çalıştırdığınızda bunları iki alt sistem
koordine eder: **küme** (lider seçimi, kontrol düzlemi
tutarlılığı) ve **filo** (düğüm envanteri, düğümler arası sorgular).

Bu sayfa her ikisini de kapsar. Tek düğümlü operatörler bu bölümü atlayabilir —
`cluster.enabled: true` ayarlanmadan veya filo düğümleri kaydedilmeden
bunların hiçbiri çalışmaz.

`apps/omnitron/src/cluster/` ve
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts` ile doğrulanmıştır.

Sahip (owner), koruyucu (guardian), düğüm topolojisi ve Console terminolojisine
görsel bir giriş için [mimari kılavuzu](./architecture.md) ile başlayın.

## İki rol, iki katman {#two-roles-two-layers}

| Katman | Kavram | Servis kimliği |
| ----- | ------- | ---------- |
| Küme | Küçük bir daemon kümesi arasında lider / takipçi | `OmnitronCluster` |
| Filo | Düğüm envanteri, düğümler arası filo operasyonları | `OmnitronFleet`, `OmnitronNodes` |
| Durum senkronizasyonu | Daemon'dan daemon'a toplu çoğaltma | `OmnitronSync` |

`role: master` modundaki bir daemon kontrol düzlemidir. `role: slave`
modundaki bir daemon otonom olarak çalışır ve `OmnitronSync` üzerinden
master'a geri senkronize olur. İsteğe bağlı küme koordinasyonu, mevcut veritabanı
kira (lease) sahibini `OmnitronCluster` aracılığıyla gözlemler; uygulama sahipliğini
otomatik olarak devretmez.

## Ne zaman hangisi kullanılmalı {#when-to-use-what}

| Kurulum | Kullanım |
| ----- | --- |
| Tek makine, HA gerekmiyor | Hiçbiri — varsayılan `role: master`, küme yok |
| Birden fazla makine, lider kavramı yok (her daemon bağımsız) | Filo — düğümleri kaydedin, aralarında sorgulama yapın |
| Paylaşılan bir otorite gözlemi gerektiren birden fazla denetleyici | İsteğe bağlı PostgreSQL kira koordinasyonu; harici etkiler yine alıcı çitlemesi (recipient fencing) gerektirir |
| Merkezi bir master'a senkronize olan otonom uçlarla çok bölgeli kurulum | Filo + master-slave rol deseni (küme gerekmez) |

## PostgreSQL otoriteli koordinasyon {#postgresql-authoritative-coordination}

`LeaderElection` artık isteğe bağlı `@omnitron-dev/titan-database/coordination`
sağlayıcısını kullanır. `titan_database_leases` tablosundaki bir satır;
denetleyici kimliğini, her süreç yaşam döngüsü için yeni bir enkarnasyonu,
kalıcı bir ondalık dönemi (epoch) ve PostgreSQL tarafından ölçülen sona erme
zamanını kaydeder. `016_cluster_lease` migrasyonu bu tabloyu Omnitron'un
migrasyon cephesi (facade) aracılığıyla oluşturur. Sağlayıcı başlangıç
sırasında tablo oluşturmaz.

Bu yapı önceki eşler arası seçim (peer-election) uygulamasının yerini alır.
`requestVote` ve `leaderHeartbeat` artık RPC metodu değildir. Uzak bir
çağırıcı kendini lider ilan edemez, bir dönemi (term) değiştiremez veya
seçimleri bastıramaz. Kalan tüm küme RPC metotları kimliği doğrulanmış
otorite gerektirir.

Edinim ve yenileme eşzamanlı olarak işlenir (commit). Adaylar aynı veritabanı
satırı üzerinden sıraya girer; bir kiranın serbest bırakılması dönemi silmek
yerine korur. Yeni bir sahip daha yüksek bir dönem alır. Süresi dolmuş bir
izin yenilenemez ve eski bir sahip halefinin kirasını serbest bırakamaz.
Ondalık dizeler, JavaScript'in güvenli tam sayı aralığının üzerindeki dönemleri korur.

PostgreSQL; [çakışma farkındalıklı ekleme](https://www.postgresql.org/docs/current/sql-insert.html),
[satır kilitleme](https://www.postgresql.org/docs/current/explicit-locking.html) ve
[veritabanı saatini](https://www.postgresql.org/docs/current/functions-datetime.html) sağlar.
Tüm adaylar aynı yazılabilir veritabanını kullanmalıdır. Kurtarma/yük devretme
politikası işlenmiş (committed) dönemleri korumalıdır. Bu, bağımsız bir Raft
çoğunluğu (quorum) veya çoğaltılmış bir Omnitron komut günlüğü değil,
veritabanı destekli bir koordinasyondur.

### Otorite ve etki çitlemesi {#authority-and-effect-fencing}

Bir worker, yönetilen bir yığın durdurma (stack stop) işlemini yalnızca
denetleyicinin Ed25519 imzasını doğruladıktan ve yazılabilir PostgreSQL
birincil (primary) sunucusundaki mevcut kirayı okuduktan sonra kabul eder.
İmzalanan plan; kayıtlı küme ve düğümü, kaynak proje ve yığını, sahip
revizyonunu, uygulama nesillerini (generations), değişmez kapsayıcı (container)
kimliklerini ve sona erme süresini bağlar. Worker kabul edilen en yüksek dönemi
kalıcı durumunda saklar. Uygulama kapatma, altyapı emekliye ayırma ve
kapsayıcı kaldırma adımları arasında otoriteyi yeniden kontrol eder.
Kaybedilen bir kira kısmi bir durdurmaya yol açabilir. Devam etmeden önce
düğüm bazındaki sonucu inceleyin ve mevcut liderden yeni bir plan alın.
Bir devirden önce kabul edilen iş tamamlanabilir. Ulaşılamayan bir düğüm
onaylanmamış olarak kalır.

Aynı PostgreSQL işlemi (transaction) içindeki etkiler için
`PostgresLeaseStore.withLease` kullanın. Alıcı protokolü `stack.stop` ve
`stack.resume-installed` işlemlerini destekler. Kurtarma; son düğüm
durdurmasını, uygulama nesillerini, tutulan sürümü, başlatma yapılandırmasını
ve yerleşimi yeni bir imzalanmış işleme bağlar. Her düğüm, sahibini açmadan önce
ve her başlatmayı dağıtmadan önce canlı kirayı kontrol eder. Halihazırda kabul
edilmiş bir başlatma, liderlik devri sırasında tamamlanabilir. Sonraki
başlatmalar mevcut otoriteyi gerektirir. Kurtarma planının beş dakikalık bir
kabul penceresi vardır. Yeni dağıtımlar ve altyapı sağlama (provisioning)
işlemleri ayrı alıcı bağdaştırıcıları gerektirir. Bkz. [Kurulu uygulamaları sürdür](./projects.md#resume-installed-applications).
Durumlu (stateful) yük devretme ek olarak veri servisi tarafından uygulanan bir
çit (fence) gerektirir. Bkz. [teslimat kapıları](./release-readiness.md).

Denetleyici, ana bilgisayarın askıya alınmasına karşı monotonik zaman ve
duvar saati sona erme koruması kullanarak yerel tazeliği veritabanı isteğinden
**önce** sınırlar. Gecikmiş bir yanıt yeni bir tam yaşam süresi başlatamaz.
Veritabanı hatası, kaybedilen yenileme veya süresi dolmuş onay denetleyiciyi
takipçi yapar. Bekleyen istekler, kapatma veya operatör tarafından istenen bir
görev bırakma (step-down) sonrasında denetleyiciyi yeniden canlandıramaz.

### Bir denetleyici veya worker kaydetme {#enroll-a-controller-or-worker}

Paylaşılan otorite veritabanına `016_cluster_lease` Omnitron migrasyonunu uygulayın.
Daemon servis ortamını `OMNITRON_CLUSTER_DATABASE_URL` ile yapılandırın.
Denetleyicilere `titan_database_leases` üzerinde `SELECT`, `INSERT` ve `UPDATE`
yetkileri verin. Worker'lar yalnızca `SELECT` gerektirir. Uzak bağlantılar
`sslmode=verify-full` gerektirir. Onaylanmış kira yazımlarını koruyan bir
veritabanı yük devretme politikası kullanın.

Örneğin özel `$OMNITRON_HOME/config.json` dosyasında aşağıdaki alanları ayarlayın.
Katılımcılar arasında aynı küme kimliğini ve her kurulum için benzersiz, kararlı
bir alıcı kimliğini kullanın. Her hedefin eşleşen `nodeId` değerini yığın
topolojisinde sabitleyin. Bir düğümün adresi, tahsisi kabul eden kimlikten
bağımsız olarak değişebilir.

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
aralığını kapsamalıdır. Denetleyiciler seçim için yerel bir filo kimliğine de
ihtiyaç duyar. Bir worker'ın kalıcı kaydı, yeniden başlatmada eksik bir
yapılandırmayı veya farklı bir kimliği reddeder. Sıradan tek denetleyicili
filolar varsayılan devre dışı modu kullanabilir.

## `OmnitronCluster` RPC servisi {#omnitroncluster-rpc-service}

| Metot | Yetki | Etki |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin veya kontrol düzlemi servisi | Koordinasyon, otorite nedeni, dönem, gözlemlenen lider ve kira tazeliği |
| `stepDown()` | yönetici | Yerel olarak rütbe düşür, bu dönemi serbest bırak ve yeniden yarışmadan önce bir kira aralığı bekle |
| `isLeader()` | viewer/operator/admin veya kontrol düzlemi servisi | Bu denetleyicinin şu anda onaylanmış taze bir izne sahip olup olmadığı |

```bash
omnitron cluster status
omnitron cluster step-down
```

Durum çıktısı; `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'`
alanlarını ve bu arka uç tarafından desteklenen alıcı işlemlerini `fencedOperations`
içinde içerir. Otomasyonda `omnitron --json cluster status` kullanın. `participant`,
bir denetleyiciyi, kayıtlı worker'ı ve bağımsız daemon'ı ayırt eder. Worker'lar
kayıtlı kimliklerini raporlar. Tanılama servisi olmayan eski bir eş, bilinmeyen
katılım ve sıfır olmayan bir CLI çıkış durumu döndürür. Kurtarma ön kontrolü
(preflight), süreç sahibinin yeteneklerini ve tutulan kanıtları ayrı ayrı kontrol eder.
`term`, ondalık bir dönem dizesidir veya hiçbir otorite gözlemlenmediğinde `null`
değerindedir. Süresi dolmuş bir gözlemde `leaderId` bulunmaz. Eski `votedFor` alanı
kaldırılmıştır. CLI, Console'un düğüm tanılamasına döndürülen aynı otoriteyi ve
nedenleri raporlar.

Bir kira serbest bırakma işlemi onaylanamazsa görev bırakma işlemi hata bildirir; yerel
denetleyici rütbesi düşürülmüş olarak kalır ve veritabanı kirası normal şekilde
sona erer. Başka bir denetleyicinin devraldığını asla iddia etmez. Süreç kapatma
işlemi de otoriteyi serbest bırakmadan önce bekleyen edinim/yenileme sonuçlarını
geçersiz kılar.

### Yükseltme sınırı {#upgrade-boundary}

Bir arka ucu değiştirmeden önce eklemeli şema genişletmesini hazırlayın ve
doğrulanmış bir geri alma (rollback) yapısını saklayın. Mevcut master/slave
süreçlerinin küme koordinasyonunun etkinleştirilmesine ihtiyacı yoktur. Etkin
bir kontrol düzleminde eski eşler arası seçim denetleyicileri ile kira
denetleyicilerini karıştırmayın: yeni koordinasyon modunu kabul etmeden önce
tüm katılımcılarda eski seçimi devre dışı bırakın. Bu değişiklik tek başına
ne çalışan iş yüklerini aktarır ne de durumlu bir yük devretmenin güvenli
olduğunu kanıtlar.

## Yapılandırma senkronizasyonu — `ConfigSyncService` {#config-sync--configsyncservice}

Bir denetleyicide küme başlatma başarılı olduğunda daemon bir yapılandırma
karma (hash) izleyicisi oluşturur. İzleyici, karşılaştırma ve senkronizasyon
yardımcıları sunar. Ecosystem dosyalarının denetleyiciler arasında otomatik
dağıtımı daemon başlangıcına bağlı değildir. Gözden geçirilmiş bildirimleri
her denetleyicide bağımsız olarak sağlayın.

## `OmnitronFleet` RPC servisi — düğüm envanteri {#omnitronfleet-rpc-service--node-inventory}

Kümelerden ayrıdır. Bir filo, kayıtlı herhangi bir düğüm kümesidir;
lider seçimine ihtiyaç duymazlar.

| Metot | Yetki | Etki |
| ------ | ---- | ------ |
| `listNodes()` | viewer | Kayıtlı tüm filo düğümleri |
| `getNode({nodeId})` | viewer | Kimliğe göre tek bir düğüm |
| `getSummary()` | viewer | Toplu sağlık durumu, sayılar |
| `registerNode(registration)` | operator | Filoya bir düğüm ekle |
| `removeNode({nodeId})` | operator | Kaldır |
| `setRole({nodeId, role})` | operator | Yükselt / rütbe düşür |
| `drainNode({nodeId})` | operator | Bu düğümdeki iş yüklerini boşalt (drain) |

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

Master zamanlayıcı, kendi kayıtlı satırını yapılandırılan sağlık kontrolü
aralığında günceller. Uzak sağlık durumu ve bağlantı bilgileri, kayıtlı düğümlere
yönelik kontrollerden ve kimliği doğrulanmış ağ (mesh) gözlemlerinden gelir.
Bir çağırıcı, düğüm kimliğini vererek keyfi bir düğümün canlılığını güncelleyemez.

Filonun çevrimdışı algılama eşiği,
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
(varsayılan `90_000 ms`) tarafından belirlenir.

## `OmnitronNodes` — genişletilmiş düğüm yönetimi {#omnitronnodes--extended-node-management}

Filo servisi canlı kayıt defterini tutar; `OmnitronNodes` ise
**kayıtlı envanteri** (bildirilen düğümler, SSH kimlik bilgileri,
sağlık geçmişi) tutar. Örtüşseler de farklı amaçlara hizmet ederler.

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
bölünmüş geçmiş sağlık verilerini döndürür. Web uygulaması bunu yeşil/sarı/kırmızı
erişilebilirlik çubukları için kullanır.

| Parametre | Varsayılan (RPC metodu) |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (dilim başına 5 dk) |

Her dilim, ping / omnitron çalışma süresini `0.0–1.0` arası bir
yüzde olarak raporlar. (Daemon'ın sağlık izleyici worker'ı daha uzun
bir saklama penceresi tutar — `retentionDays: 90`, `uptimeIntervalMs:
86_400_000` — ancak bunlar bu metodun varsayılan pencerelemesini değil,
kontrol depolamasını yönetir.)

## Durum senkronizasyonu — `OmnitronSync` servisi {#state-sync--omnitronsync-service}

Master-slave çoğaltma mekanizmasıdır. Slave düğümler metrikleri, günlükleri (logs), izleri (traces) ve uyarı olaylarını yerel olarak toplar. Master düğüm, kimliği doğrulanmış Netron bağlantısı üzerinden her 15 saniyede bir yığınları (batches) çeker, bunları işleyip alır ve ardından kabul edilen, yinelenen veya açıkça reddedilen kimlikleri onaylar. Başarısız olan girdiler bekleyen durumda kalır.

| Yöntem | Etki |
| ------ | ------ |
| `drainBuffer({limit?})` | Slave tarafı: periyodik senkronizasyonu beklemeden bekleyen verileri çeker |
| `ackDrained({ids, receipt?})` | Kimlikleri atomik olarak serbest bırakır ve işlenmiş, reddedilmiş veya doğrulanmamış sonuçlarını kaydeder |
| `getSyncStatus()` | Ölçülen kuyruk baytları/yaşı, kalıcı alındı geçmişi, kesintisiz ilerleme ve kaydedilen kayıplar |

Saklanan geçmiş için [denetleyici uzlaştırması](#reconcile-historical-metric-receipts) üzerinden `readUnverifiedMetrics` ve `acknowledgeReconciliation` yöntemlerini kullanın. Yalnızca makine kullanımına yönelik `issueAlertDrill` ve `inspectAlertDrill` yöntemleri, [uyarı teslimat tatbikatının](./observability.md#alert-drill) worker tarafını sağlar.

### Bağlantı kimlik bilgileri {#connection-credentials}

Kayıtlı düğümler için denetleyici her zaman daemon'a bir Xec SSH tüneli açar ve bearer belirtecini yalnızca sayısal loopback dinleyicisine sunar. Tek başına erişilebilir bir genel TCP bağlantı noktası yalnızca canlılık yoklamasına (liveness probe) izin verir. Yerleşik mesh arayıcısı (dialer), her düğüm için beş dakikalık bir `service_role` kimlik bilgisi üretir. Süresi dolmadan 30 saniye önce aynı Netron eşinde bu kimlik bilgisini yenileyerek eşzamanlı çağrıları ve heartbeat okumalarını birleştirir. SSH tüneli ve çalışan işlemler yerinde kalır. Düğüm, her çağrıda imzalanmış kimliği ve süresini bağımsız olarak denetler.

Kimlik bilgisi yenileme işleminin on saniyelik bir zaman aşımı sınırı vardır. Başarısızlık, bekleyen işlemin gönderilmesini engeller ve yeni bir kimlik bilgisiyle yeniden bağlanır; bir uygulama mutasyonunu yeniden oynatmaz. Reddedilen bir imza, önbelleğe alınmış düğüm imzalama gizli anahtarını temizler; buna karşın bir aktarım zaman aşımı, gizli anahtarın yanlış olduğunu iddia etmez. Mesh durumu, kimlik bilgisi materyalini ifşa etmeden `credentialExpiresAt`, `credentialRefreshedAt` ve `lastCredentialError` alanlarını sunar. CLI ve Console, süresi dolmuş bir kimliği sağlıklı bir kimliği doğrulanmış bağlantıdan ayırt eder.

Çağrı başına belirteç süresi sonunu devreye alırken düğümlerden önce master'ı güncelleyin: eski master sürümleri, kabul edilmiş bir eşin kimliğini yenileyemez. Özel bir arayıcı `refreshCredential` ve `expiresAt` sağlayabilir; yenilenemeyen kimlik bilgileri süre dolduktan sonra yeni bir bağlantı gerektirir. Kimliği doğrulanmamış düz bir bağlantı canlılık yoklaması yapabilir ancak çoğaltma gerçekleştiremez.

Mesh kimlik doğrulaması, uzak daemon'ın sonlu bir süreye sahip bir `service_role` sorumlusunu doğrulamasını gerektirir. Ping erişilebilirliği kanıtlar. Kabul için sürüm okuma, giden kutusunu (outbox) yoklama ve komut gönderme işlemlerinin tümü kimliği doğrulanmış eşi gerektirir. Aynı daemon adresini işaret eden birden fazla kayıtlı düğüm kimliği, kayıt belirsizliği giderilene kadar o adresi kontrol için kullanılamaz durumda bırakır.

Yığın (stack) dağıtımları, mesh ile aynı kayıtlı daemon ana bilgisayarını, bağlantı noktasını ve isteğe bağlı düğüm kimliğini kullanır. Bir kayıt defteri veya güven deposu hatası, dağıtımı SSH gönderiminden önce durdurur.

SSH önyüklemesi (bootstrap) için, onaylamadan önce gözlemlenen ana bilgisayar parmak izini bağımsız olarak güvenilen bir kopyayla karşılaştırın. Otomasyon; tam ana bilgisayar, SSH bağlantı noktası ve kullanıcı için kayıtlı sabitlemeyi (pin) kullanır. Bir sabitleme yoksa Xec, denetleyici hesabının `known_hosts` dosyasında eşleşen mevcut bir girdi gerektirir. Yeni bir makine, kimlik bilgilerini alabilmeden önce açık bir güven kararına ihtiyaç duyar. [Ana bilgisayar anahtarını inceleyin ve onaylayın.](./terminal.md#verify-the-host-before-connecting)

### Senkronizasyon yapılandırması — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:  number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?: number;     // 1_000 entries when a drain request omits its limit
}
```

**Nihai tutarlılığa (eventually consistent)** sahip çoğaltma için tasarlanmıştır:
- Slave düğümler, etkinleştirilmiş veri kategorilerini `synchronous=FULL` ayarlı yerel SQLite WAL içinde arabelleğe alır. Yapılandırılan bayt bütçesi, teslim edilmemiş en eski girdileri çıkarabilir (evict); bu kayıplar kaydedilir.
- Kimliği doğrulanmış yeniden bağlantının ardından master çekme işlemi devam eder; başarısız girdiler arabellekte kalır.
- Bağlantı yeniden denemesi üstel geri çekilme (exponential backoff) kullanır; uygulama süreçleri bağımsız olarak çalışmaya devam eder.
- İdempotent yığınlar — yeniden denenmesi güvenlidir.
- Çakışma çözümü: yapılandırma için master zaman damgası kazanır; slave verileri yalnızca eklenebilir (append-only) niteliktedir.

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

Master çevrimdışıysa, slave uygulamaları bağımsız olarak çalışmaya devam eder. Çoğaltma, verileri yapılandırılan arabellek bütçesine kadar saklar. Master geri döndüğünde, bekleyen veriler sonraki taramalarda boşaltılır; durum bilgisi ayrıca olası kayıpların kanıtını da korur.

### Bağlantı, birikmiş iş yükü ve teslimatı ayrı ayrı okuma {#reading-connection-backlog-and-delivery-separately}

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

Bağlı bir RPC kanalı çoğaltmayı değil, erişilebilirliği kanıtlar. Master'ın ilerleme bildirmesinden önce güncel bir durum bilgisi gereklidir. Boş bir kuyruk boşaltılmış (drained) sayılır; genç bir kuyrukla birlikte yakın tarihli bir onay, akışa yetişildiğini (keeping up) gösterir. Eski bekleyen veriler arayı kapatıyor (catching up) demektir; yakın tarihli bir onayı olmayan kuyruk ise geride kalmıştır (behind). Süreler kaynak düğümde ölçülür, böylece ana bilgisayar saat sapması (clock skew) yapay gecikme üretmez.

Yeni düğümler tam UTF-8 yük (payload) baytlarını raporlar. `bufferSize` bekleyen yükleri kapsar; `retainedBufferSize` ayrıca saklama süresini bekleyen serbest bırakılmış girdileri de içerir. Bunların hiçbiri SQLite'ın, dizinlerinin veya WAL dosyasının dosya sistemi boyutu değildir. İşlemsel tetikleyicilerle sürdürülen bir tekil kayıt (singleton) ve dizinli aramalar, her yoklamada tüm kuyruğu taramadan durum bilgisi sağlar. Eski şemalar ölçülmüş bir geri dönüş mekanizması kullanır.

İsteğe bağlı `evidence` nesnesi daemon değişiminde ve normal saklama süreçlerinde korunur:

| Alan | Anlamı |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | Kaydedilen geçmişin kapsamı; daha önceki veriler için hiçbir garanti çıkarılmaz |
| `producedThrough` | Bu arabellekte üretilen en yüksek yerel sıra numarası |
| `releasedThrough` | Artık beklemeyen kesintisiz sıra numarası; reddedilen veya çıkarılan girdileri içerebilir |
| `committedThrough` | `firstTrackedId` değerinden başlayan kesintisiz kalıcı yük alındıları; bekleyen, doğrulanmamış veya kayıp bir girdide durur |
| `committedRows` | İlk veritabanı işlemesi (commit) veya sonraki yüke bağlı uzlaştırma ile onaylanan girdiler |
| `discardedRows` | Reddi kaydedildikten sonra serbest bırakılan kalıcı olarak reddedilmiş girdiler |
| `unverifiedRows` | Kalıcı yük kanıtı olmayan serbest bırakılmış girdiler |
| `evictedRows` | Yerel arabellek sınırları nedeniyle kaldırılan teslim edilmemiş girdiler |
| `lastCommittedAt`, `lastLossAt` | Onaylanan işlemeler ve bilinen kayıplar için kalıcı zaman damgaları |
| `reconciliation` | Sonraki `verifiedRows`, `restoredRows`, `lastReconciledAt` alanları ve kanıt kapsamı (`master` veya `source`) |

Sıfır `unverifiedRows` sayısı, `firstTrackedId` değerinden itibaren bu kaydedilen dönemi (epoch) kapsar. Daha eski arabelleğe alınmış satırlar, alıcıları alındı muhasebesinden önceki döneme ait olduğu için `syncOutcome = NULL` değerine sahip olabilir. Bu eksiklik ne kalıcılığı ne de kaybı kanıtlar; bunlar bu uzlaştırma sınırının (frontier) dışındadır ve sessizce onaylanmaz.

Bu sıra alanları tam sayı hassasiyetini korumak için dize (string) türündedir. İlk izlenen girdiden önceki sınır, henüz kesintisiz bir alındının kanıtlanmadığı anlamına gelir. Sayaçlar belirtilen izleme dönemi için geçerlidir. Kuyruk boşaldığında bile kayıplar görünür kalır; yeniden başlatma veya saklama geçişi bunları silmemelidir.

Master, her alındının sonucunu verisiyle aynı işlem (transaction) içinde kalıcı hale getirir. Kaybolan bir yanıt ve yinelenen bir yığın bu sonucu korur: önceki bir ret asla işlenmiş bir yinelemeye dönüşmez. Bir reddi kaydetme başarısız olursa kaynak o girdiyi bekleyen durumda tutar. `015_persistent_metrics` geçişinden başlayarak metrikler, aynı işlem içinde Titan'ın PostgreSQL bağdaştırıcısı aracılığıyla yazılır. Bu nedenle başarılı alındılar hem yükün hem de defter girdisinin işlendiğini kanıtlar. Özgün ölçüm zaman damgası ve kimliği doğrulanmış kaynak düğüm korunur.

Güncellenmiş slave daemon'larında Titan'ın SQLite bağdaştırıcısı, grafik geçmişini ve çoğaltma giden kutusunu tek bir işlemde yazar. Başarısız bir giden kutusu yazımı her ikisini de geri alır (roll back); aynı örnek kimlikleriyle yapılan yeniden denemeler kuyruğa yinelenen kayıt eklemez. Bu yaklaşım, geciken örnekleri atlayabilen yoklama filigranının (watermark) yerini alır. Grafik saklama politikası, teslim edilmemiş giden kutusu girdilerini asla kaldırmaz.

Geçmiş `unverifiedRows` kayıtları bir yükseltme ile otomatik olarak yükseltilmez. Eski bir bellek içi hedef, özgün örnekleri kalıcı hale getirmeden değerleri almış olabilir. Eski düğümler yeni kalıcı alındıları hemen alabilir, ancak atomik yerel giden kutusuna kavuşmak için kendi arka uç güncellemelerine ihtiyaç duyar. Arabellek sınırları ve bilinen kayıp sayaçları uygulanmaya devam eder; bkz. [metrik kalıcılığı tanılama](./observability.md#metric-persistence-and-confirmation).

### Geçmiş metrik alındılarını uzlaştırma {#reconcile-historical-metric-receipts}

Saklanan ve serbest bırakılmış metrik girdilerini incelemek için `omnitron --json node reconcile <node>` komutunu kullanın. Tanımlanan geçmişin onarılması amaçlandığında `--restore` bayrağını ekleyin. Sayfalar girdi ve bayt cinsinden sınırlandırılır, kaynak dönemi/sınırı sabitler ve bir anahtar kümesi imleci (keyset cursor) döndürür. Normal toplama ve çoğaltma bağımsız olarak devam eder.

Bir örnek yalnızca metrik adı, uygulaması, kaynak düğümü, etiketleri, özgün zaman damgası ve değeri eşleştiğinde eşleşmiş sayılır. Yeniden örneklenmiş (resampled) grafikler tam kaynak örnekler değildir. Bir kimliğin farklı içerikle yeniden kullanılması işlemi başarısız kılar. Eksik geçmiş, normal veri alımıyla aynı kararlı örnek kimliği ve Titan PostgreSQL bağdaştırıcısı kullanılarak geri yüklenir. Eski bir noktayı geri yüklemek en son gösterge (gauge) değerinin yerini almaz.

Master'ın `sync_reconciliations` günlüğü yeni bir `present` veya `restored` kanıtı, yük özeti (hash), örnek kimliği, kaynak dönemi, özgün defter sonucu, alındı kimliği ve doğrulama zamanını kaydeder. Geri yüklenen örnekler, kanıtlar ve özet sayaçları birlikte işlenir. Özgün `sync_ingested` iddiası korunur: bugün yapılan bir onarım, eski alıcının veriyi özgün teslimat sırasında işlediğini kanıtlamaz.

Kaynakta kanıt, hâlâ saklanan değiştirilemez yük ve dönem ile eşleşmelidir. Kaynağın günlüğü, `unverifiedRows` değerinin azaltılması ve `committedRows` değerinin artırılması tek bir SQLite WAL/FULL işleminde işlenir. Onaylama, kaynak anlık görüntüsünü okumadan önce SQLite yazıcısını ayırır; böylece eşzamanlı canlı veri alımı, ertelenmiş bir okumadan yazmaya yükseltmeyi geçersiz kılamaz. Özgün `syncOutcome` ve `syncedAt` değerleri değiştirilmez. Yinelenen sayfalar ve kaybolan yanıtlar bir girdiyi iki kez sayamaz veya geri yükleyemez. Başarısızlık sonrasında aynı imleçle yeniden deneyin; kuyruk sıfırlaması veya veritabanı geri yüklemesi gerekmez. Diğer kategoriler, budanmış (pruned) yükler, reddedilen girdiler, çakışan içerik ve başka bir dönem bu metrik kurtarma yoluyla onaylanamaz.

İsteğe bağlı günlüğün, Titan/Kysera aracılığıyla herkese açık Omnitron geçiş çalıştırıcısını kullanan kendi sağlama toplamlı `sync_reconciliation_migrations` geçmişi vardır. İki tablo ekler ve çekirdek kayıt defterini değiştirmeden bırakır. Aynı kodla oluşturulmuş, gözden geçirilmiş bir worker; uygulama sahipliğini veya servis birimlerini değiştirmeden, çalışan daemon'ının yanında daha eski bir düğümü uzlaştırabilir. Worker'ı sabitleyin ve doğrulayın, düğümün mevcut yerel bağımlılıklarını kullanın ve önce veritabanını eski çalışma zamanıyla yeniden açmayı test edin. Normal CLI, RPC kullanır ve hiçbir zaman örtük olarak bir worker yüklemez.

Geri yükleme `monitoring.metrics.historyMaxAge` ayarına uyar; saklama süresi sonrasında kaybolan önceden işlenmiş veriler sessizce diriltilmez. Bir kanıt, süresiz yük saklamayı veya çoğaltma/yedekleme kullanılabilirliğini değil, geçmiş bir işlemeyi kaydeder. Kanıt günlükleri, tam yükler olmaksızın grafik ve kuyruk saklamasından bağımsız olarak özetleri ve kimlikleri korur. Çözülmemiş herhangi bir geçmiş boşluk veya kaydedilmiş kayıp kaldığı sürece kesintisiz sınır ihtiyatlı davranır ve önceki sınırında kalabilir. Bu belirsizliğin ötesine yalnızca tüm boşluklar kapatıldığında ve bilinen hiçbir kayıp kalmadığında ilerler. CLI ve Console, doğrulanmış/geri yüklenmiş sayıları çözülmemiş geçmişten ayırt eder; okunamayan bir kanıt günlüğü açık bir tanılama hatası olarak kalır.

### Teslimat makbuzlarından önceki geçmiş {#history-before-delivery-receipts}

`firstTrackedId` öncesindeki verilerin özgün kalıcı teslimat kanıtı yoktur. Standart
`node reconcile` komutu kasıtlı olarak izlenen sınır içinde kalır. Ayrı bir
saklanan geçmiş denetimi, özgün iddiaları yeniden yazmadan veya o sınırı geriye
çekmeden şu anda nelerin mevcut olduğunu tespit edebilir.

Eski geçmişi kurtarırken şu sırayı izleyin:

1. Kuyruk saklama politikası daha fazla kanıtı silmeden önce, kaynak düğümlerdeki
   tutarlı SQLite anlık görüntülerini koruyun. Eski anlık görüntülerin ve PostgreSQL
   yedeklerinin envanterini çıkarın; doğrulama veritabanlarını ve sentetik duman
   testi kayıtlarını hariç tutun.
2. Çakışan kaynak kimliklerini eksiksiz içeriklerine göre doğrulayın. Tekrarlanan
   anlık görüntüleri özgün arabellek sırasına veya günlük UUID'sine göre birleştirin.
   Kaynak dosya özetlerini (hash), kesin zaman sınırlarını, satır sayılarını ve
   eksik sıra aralıklarını kaydedin.
3. Sınırlı sayfaları hedefle karşılaştırarak inceleyin. Bir metrik özgün adı,
   değeri, zaman damgası ve normalleştirilmiş etiketleriyle eşleşmelidir. Yeniden
   örneklenmiş bir gauge, özgün bir ölçüm değildir. Eski SQLite günlükleri iletilen
   mikrosaniye sırası yerine milisaniyeleri saklamıştır: tüm yapılandırılmış
   alanlar ve eşit kayıtların sayısı dahil olmak üzere saklanan hassasiyet düzeyinde
   karşılaştırın.
4. Yalnızca eksik ve uygun kayıtları geri yükleyin. `reconcileHistoryPage`, Titan'ın
   PostgreSQL işlem bağdaştırıcısını kullanır; yükler, sayfa kanıtları ve ilerleme
   sayaçları kalıcı PostgreSQL ayarlarıyla birlikte kesinleştirilir (commit). Gözden
   geçirilmiş bakım çalışanında kimliği doğrulanmış aktarımı, yerel çalışma zamanını
   ve bellek/sayfa bütçelerini açıkça belirtin. Arka plan servisi (daemon) bunları
   asla örtük olarak kurmaz veya çalıştırmaz.
5. Kurtarmadan sonra salt okunur bir içerik karşılaştırmasını tekrarlayın.
   Çözümlenmemiş aralıkları veya hassasiyet kısıtlamalarını da içerecek şekilde
   anlık görüntüleri ve denetim raporunu saklayın.

Ham dosyalar, veritabanı anlık görüntülerinde bulunmayan ek olaylar sağlayabilir.
Etkin dosyalar için sabit bir bayt aralığı da dahil olmak üzere özgün dosyaları
kendi ana bilgisayarlarında koruyun. Yalnızca güvenilir bir mutlak zaman damgasına
ve net bir olay kimliğine sahip kayıtları içe aktarın. Eklemeden önce hem tam
yapılandırılmış içeriği hem de mevcut olayın zamanını ve mesajını kontrol edin: bir
üstveri uyuşmazlığı, yinelenen bir kayıt ekleme veya eski satırın üzerine yazma
izni değil, açık bir çözümlenmemiş durumdur. Tarihsiz satırları ve tamamlanmamış
çok satırlı kayıtları arşivde tutun; fiziksel satır sayısı kayıp olayların sayısı
değildir.

Bir zaman/mesaj çakışması yalnızca ek kimlik kanıtıyla çözülebilir. Örneğin, iki
bitişik yaşam döngüsü kaydı aynı milisaniyede farklı `workerId` değerleri
içerebilir. Bunları iki ayrı olay olarak ele almadan önce özgün satırları,
özetlerini (hash) ve saklanan tüm alanları karşılaştırın. Tek başına farklı bir
üstveri değeri, olayın eksik olup olmadığını veya aynı olayın dönüştürülüp
dönüştürülmediğini kanıtlamaz.

Gözden geçirilmiş bir kurtarmayı `resolvesGap` içeren yeni bir `HistoryManifest`
olarak kaydedin: `sourceId`, `gapIndex`, `gapDigest` (`historyGapDigest` üzerinden),
`evidenceDigest` ve özlü bir `explanation`. Referans, aynı düğüm ve kategorideki
önceden doğrulanmış bir kaynakla eşleşmeli ve yeni kaynağın beklenen sayısına eşit,
bilinen pozitif bir boşluk sayısına sahip olmalıdır. Özgün bildirim (manifest) ve
sayfa kanıtları değişmeden kalır. Bilinmeyen sayılar, değişmiş parmak izleri,
çakışan kurtarmalar ve süresi dolmuş kayıtlar bir boşluğu kapatamaz. Ayrı kurtarma
kanıtını yalnızca beklenen her satırı ve doğru özet zincirini içeren son işlem
ortaya koyar. Bunlar gözden geçirilmiş bakım işlemleridir; keyfi çözüm bayrakları
kabul eden yeni bir RPC değildir.

`sync_history_sources` değişmez bildirimleri ve ilerlemeyi; `sync_history_pages`
ise sıralı sayfa özetlerini ve kesinleştirme sonuçlarını saklar. Sağlama toplamlı
ayrı taşıma (migration) geçmişleri Omnitron/Titan/Kysera çalıştırıcısını kullanır.
Sayfalar, son özeti ve toplam satır sayısı kaynak bildirimle eşleşmesi gereken bir
özet zinciri oluşturur. Kaybolan bir yanıt aynı sayfayı yeniden oynatabilir;
değişmiş veri, kopmuş bir zincir veya çakışan bir kimlik işlemi başarısız kılar.
Kısmi bir içe aktarım açıkça kısmi olarak kalır. Normal veri alımı, canlı gauge
ölçümleri, kaynak sayaçları ve uygulama sahipliği bundan etkilenmez.

Kapsamı `omnitron node check <node>` ile inceleyin veya Console düğüm tanılamasında
**History before receipts · coverage and gaps** bölümünü genişletin. Her ikisi de
aynı `history` DTO'sunu okur: kaynak zaman sınırları, kontrol edilen/beklenen
satırlar, mevcut/geri yüklenen sayılar, doğrulama zamanı, saklanan zaman damgası
hassasiyeti ve açık boşluklar. Kurtarılan bir boşluk; açıklamasını, doğrulama
zamanını ve ayrı kaynak kimliğini `resolved` altında gösterir; çözümlenmemiş
boşluklar görünür kalır. Doğrulanmış bir kaynak aralığı daha önceki geçmişi
doğrulamaz. Bilinmeyen sayıda eksik satır bilinmeyen olarak kalır; boş bir kuyruk
bunu sıfıra çeviremez.

Onarım sırasında yapılandırılmış saklama politikasına uyun. Metrik kurtarma,
geçmiş ufkunun ötesindeki noktaları reddeder. Seçilen günlük ufkunun dışındaki
eksik günlükler `expiredRows` olarak sayılır ve korunan kaynak arşivlerinde kalır;
yalnızca tekrar budanmak üzere yeniden eklenmezler. Kesinleştirme kanıtları belirli
bir zamandaki denetimi tanımlar; her yükün kalıcı olarak saklanmasını garanti
etmez. Veritabanı yedekleri, canlı tabloda ikinci bir kopya oluşturmadan mevcut
günlük UUID'lerini ve tam içeriklerini bağımsız olarak kanıtlayabilir.

### Tekrarlanabilir yerel düğüm paketleri {#reproducible-native-node-bundles}

Yerel arka plan servisi güncellemelerini çalışan sürümün yanında hazırlayın. `package-lock.json` içeren bir paket `npm ci --omit=dev` ile kurulur; yükleyici, aday dizini yayımlamadan önce bu kilit dosyasında yapılacak herhangi bir değişikliği reddeder. Kilit dosyası olmayan eski paketler kurulum yollarını korur ancak geçişli bağımlılık sürümleri dondurulmaz. Tekrarlanabilir bir filo dağıtımı hazırlarken bir kilit dosyası ekleyin ve doğrulayın.

Kurulum ve etkinleştirme ayrı aşamalardır. Kurulum arşiv özetini (hash) doğrular, yeni bir kardeş dizine kurar, CLI'ını çalıştırır ve oluşan bağımlılık ağacını kaydeder. Aynı sürümün yeniden kullanılması tüm kurulum makbuzunu doğrular. Çalışan bir sürümü yerinde onarmaz. Yerel bağımlılıklar hedefin işletim sistemi, mimarisi ve Node çalışma zamanına göre derlenmeli ve test edilmelidir; macOS üzerinde dondurulmuş bir çalışma zamanı bir Linux paketi değildir.

Hâlâ uygulama süreçlerine sahip olan bir arka plan servisi, tam bir düğüm güncellemesi için kontrollü bir yeniden başlatma gerektirir. Önce çalışan ve durdurulmuş tam uygulama envanterini, proje önyükleme politikasını, geçerli çerçeve (framework) sürümünü, servis birimini, özel durumu ve replikasyon kuyruğunu kaydedin. Her uygulama bağımlılıklarının bağımsız olup olmadığını bildirmeli veya geri alınabilir bir çerçeve bağlama sözleşmesi sağlamalıdır. Bakım öncesinde hem aday bağlamayı hem de önceki bağlamanın geri yüklenmesini yalıtılmış kopyalar üzerinde doğrulayın. Geri alma sırasında uygulama sürümlerini, kimlik bilgilerini ve verileri koruyun; yedekten sonra toplanan girdilerin üzerine asla eski bir replikasyon veritabanını geri yüklemeyin.

Etkinleştirmeden önce Omnitron, adayın yalıtılmış okuyucusu, hizmet veren Node çalıştırılabilir dosyası, önyükleme (preload) argümanları, çalışma dizini ve özel ortam ile daha önce çevrimiçi olan uygulamaların disk üzerindeki önyükleme bildirimlerini okur. Başarısız bir okuma, herhangi bir süreç durdurulmadan veya bağımlılık yeniden bağlanmadan önce geçişi reddeder; CLI ve Console aynı yükseltme hatasını alır. Ortam düğümde kalır ve envantere ya da kurtarma makbuzlarına yazılmaz. Özdeş önyükleme yolları bir kez kontrol edilir, çevrimdışı uygulamalar içe aktarılmaz ve klasik uygulamalar kendi bağlama ve sağlık sözleşmeleri kapsamında kalır. Okuma işleminin toplam iki dakikalık bir zaman sınırı vardır. Bu, yükleyiciyi geçerli uygulama bağlamalarına göre doğrular; aday bağlamaların yalıtılmış kopyalar üzerinde test edilmesinin yerini almaz.

Bir bildirim okuması her çalışan (worker) modülü içe aktarmaz. Yalıtılmış veya sabitlenmiş bir uygulama çalışma zamanını değiştirmeden önce, paket özetleri (hash) ve yerel eklentilerin yanı sıra eksiksiz fiziksel npm bağımlılık grafiğini doğrulayın. `process`, `buffer` veya `events` olarak bildirilen bir bağımlılık, Node aynı ada sahip yerleşik bir modüle sahip olsa bile bir npm paketidir; yerleşik modülü bunun yerine koyan bir bildirim özet kontrolünden geçebilir ancak `process/` gibi bir içe aktarmada başarısız olur. Her kaydın doğrulayıcısını ve bağımlılık anlık görüntüsünü yapıtlarıyla birlikte saklayın ve uygulamaları durdurmadan önce eksik anlık görüntüleri reddedin.

Her seferinde bir düğümü güncelleyin. Bir sonraki düğüme geçmeden önce önceden çalışan her uygulamanın sağlığını, RPC kimlik doğrulamasını ve replikasyon ilerlemesini doğrulayın. Tek başına çalışan bir arka plan servisi bu kontrolü karşılamaz. [backend devir iş akışı](./backend-handoff.md) yalnızca ayrı olarak hazırlanmış bir yerleşik sahip geçişinden sonra kullanılabilir hale gelir; normal bir paket yükseltmesi süreç sahipliğini veya sistem hesabını sessizce değiştirmez.

### Sıralı yükseltmeler ve veritabanı değişimi {#rolling-upgrades-and-database-replacement}

Ana sunucuyu (master) ve düğümleri bağımsız olarak yükseltin. Yeni ana sunucular
`committedIds` ve `discardedIds` içeren sürümlendirilmiş bir makbuz ekler; eski
düğümler bu fazladan alanı yoksayar. Yeni düğümler eski onayları kabul etmeye
devam eder ancak bunları doğrulanmamış olarak kaydeder. Yalnızca özel bir alıcıya
gönderim (push) yapan bir çalışanın, denetleyicisi yükseltilmeden önce kimliği
doğrulanmış çekmeyi (pull) desteklemesi gerekir. Dağıtımı ilerletmeden önce
güncel bir ağ (mesh) durumunu ve yeni bir makbuzu kontrol edin.

SQLite taşıması sırasında mevcut bekleyen kimlikler değişmeden kalır. Yeni eklenen
girdiler hat üzerinde kalıcı bir rastgele arabellek dönemi (epoch) ve sıra numarası
kullanır. Bu nedenle yeni bir yerel veritabanı, ana sunucu defterindeki önceki
veritabanının kimlikleriyle çakışamaz. Başka bir dönemden gelen bir makbuz
reddedilir. Bir veritabanı anlık görüntüsünü geri yüklemek, yeni bir veritabanı
oluşturmakla eşdeğer değildir: tüm durumunu birlikte geri yükleyin ve yeniden
oynatmayı ana sunucu ile koordine edin. Tabloları manuel olarak kopyalamayın veya
sıraları sıfırlamayın.

SQLite kanıtları, Titan ve Kysera tarafından desteklenen herkese açık Omnitron
taşıma çalıştırıcısını kullanır. Şema değişiklikleri ve taşıma geçmişi birlikte
kesinleştirilir (commit). Taşıma eklemelidir ve yıkıcı bir otomatik geri almaya
sahip değildir. Eski ana sunucular yeni düğüm yığınlarını onaylayabilir, ancak
makbuzları doğrulanmamış kalır. Bir düğüm dönem (epoch) nitelikli kimlikler
üretmeye başladıktan sonra ikili dosyasını eski sürüme düşürmek açık bir uyumluluk
planı gerektirir: eski bir üretici sayısal kimliklere geri döner ve bekleyen bir
girdiyi farklı bir defter anahtarı altında yeniden gönderebilir. Backend uyumluluk
kontrolleri hem ana sunucu hem de yerel düğüm taşıma kayıtlarını kapsar. Ana sunucu
taşıması `014_replication_receipts`, önceki atmalar güvenilir bir şekilde
çıkarılamadığı için geçmiş sonuçları doğrulanmamış olarak işaretler. Yinelenenleri
önleme defterinin bir saklama penceresi vardır; sınırsız bir tam olarak bir kez
(exactly-once) arşivi değildir.

## Linux sistem güncellemesi teslim etme {#linux-system-delivery}

Kayıtlı bir Linux sunucusu, mevcut servisleri çalışmaya devam ederken
doğrulanmış bir operatör ve bir sunucu planı alabilir. Teslimatı ve
etkinleştirmeyi ayrı onaylar olarak ele alın. Bir yönetici hesabı kullanın ve
her sunucu için orijinal gelen kutusu kimliklerini, manifest özetlerini ve
incelemelerini saklayın.

| Aşama | Komut | Saklanacak kanıt |
| --- | --- | --- |
| Sunucuyu belirleme | `omnitron fleet rollout delivery-recipient <node>` | Sabitlenmiş yönetici kaydı. Bu komut, düğümle iletişime geçmeden denetleyici kaydını okur. |
| Alıcı arşivini kabul etme | `omnitron fleet rollout import-receiver-catalog <directory>` | Orijinal arşivin yerel katalog incelemesi ve bağımsız doğrulama kanıtı. |
| Alıcıyı bağlama | `omnitron fleet rollout import-receiver <binding>` | Seçilen alıcı için yerel gelen kutusu kimliği ve manifest. |
| Alıcıyı kurma | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` bir özet döndürür. `install` ve `inspect` bu özeti ve orijinal manifesti gerektirir. Kurulum, çalışma zamanı seçimini değiştirmez. |
| Bir operatör veya plan içe aktarma | `omnitron fleet rollout delivery-import <binding>` | Her teslimat için ayrı bir yerel gelen kutusu ve manifest. |
| Girdileri teslim etme | `omnitron fleet rollout delivery <operation> <inboxId>` | `review` adımından dönen alıcı özetini saklayın. Bunu `operator` veya `plan` için ve sonraki `inbox-status` veya `inspect` işlemleri için kullanın. |
| Geçişi inceleme | `omnitron fleet rollout system-transition prepare <inboxId>` | **plan** gelen kutusunu, manifestini, alıcı incelemesini ve yerel seçim revizyonunu kullanın. Onaylamadan önce döndürülen yığınları, uygulama ve konteyner sayılarını kontrol edin. |

Bunlar komut adlarıdır. Gerekli girdiler için sabitlenmiş CLI'ın `--help`
seçeneğini kullanın. İncelenen geçişi yalnızca transition komutunun `apply`
alt komutu isteyebilir. Hem `apply` hem de `recover`, `--recipient-review`
içindeki alıcı özetine ek olarak `--review` içinde orijinal hazırlık özetini
gerektirir.

**Bir yanıt kaybolursa**, aynı gelen kutusunu koruyun. Alıcı kurulumu için
`receiver inspect` kullanın. Pasif teslimat için `delivery inbox-status`
çıktısını `delivery inspect` ile karşılaştırın. Bir geçiş için kurtarma
seçeneğini değerlendirmeden önce orijinal örnek ve operatör makbuzlarını
kontrol edin. Başka bir apply isteği göndermek halihazırda devam eden bir
geçişi kesintiye uğratabilir.

### Sunucunun devraldığı nokta {#linux-host-operations}

Alıcı tarafta `omnitron service system-delivery`, dosyaları almadan önce
kayıtlı uç noktayı, hesabı ve fiziksel örneği kontrol eder.
`omnitron service system-transition`, incelenmiş bir systemd çifti geçişini
denetler. Sunucu taraflı mutabakat, kesintiye uğramış bir işlemi
inceleyebilir. Harici değiştirme sonrasında ileri önyükleme için ayrı bir
`review-forward` özeti gerekir. `omnitron service system-transition-worker`,
geçiş mekanizması tarafından başlatılan gizli bir çalışan sürecidir. Manuel
olarak çağırmayın.

Doğrulama girdileri, kabul koşulları ve kurtarma prosedürleri için
[0.4.42 sunucu yükseltme kılavuzuna](https://github.com/omnitron-dev/omni/blob/v0.4.42/apps/omnitron/HOST-UPGRADES.md)
bakın.

## Çok bölgeli desenler {#multi-region-patterns}

Her bağımsız bölge için ayrı bir küme kimliği ve yetki veritabanı kullanın.
Bölgeler arası tek bir kontrol düzlemi, her katılımcının kira süresi bütçesi
içinde aynı yazılabilir birincil veritabanına ulaşmasını gerektirir. Bağımsız
olarak yönetilen düğümler, bir kümeye kaydolmadan filo envanteri ve çoğaltma
kullanabilir.

## Bağlantı kaybı ve veritabanı yük devretme {#connectivity-loss-and-database-failover}

Ağdan ayrılmış bir denetleyici, yenileme başarısız olduğunda veya yerel son
süre dolduğunda kullanılabilir yetkisini kaybeder. Yetkili birincil veritabanını
okuyamayan bir çalışan, yeni bir durdurma etkisini reddeder. Okunabilir bir
yedek, durdurma yetkisi veremez. Bir veritabanı kurtarma işleminden sonra,
geri yüklenen kira geçmişini alıcıların kabul ettiği dönemlerle (epoch)
karşılaştırın. Daha eski bir dönem veya aynı dönemdeki çakışan bir
enkarnasyon, mutabakat gerektirir. Kısmi bir işlemi yeniden denemeden önce
mevcut uygulama sahiplerini koruyun ve düğüm makbuzlarını inceleyin.

## İşlemler {#operations}

| Amaç | Komut |
| ---- | ------- |
| Küme durumunu kontrol etme | `omnitron cluster status` |
| Mevcut liderliği bırakma (yönetici) | `omnitron cluster step-down` |
| Düğüm kaydetme | `omnitron node add --name N --host H ...` |
| Tüm düğümleri kontrol etme | `omnitron node check` |
| Düğümü boşaltma | `omnitron --json` ardından `OmnitronFleet.drainNode` (henüz CLI kısayolu yok) |
| Düğüm bazında bağlantı kontrolü | `omnitron node check <id>` |
| Filo durumu | `omnitron fleet status` |
| Filo sağlığı | `omnitron fleet health` |
| Filo metrikleri | `omnitron fleet metrics` |

## Anti-desenler {#anti-patterns}

- **Gözlemlenen bir lideri sonraki bir etki için yetkilendirme olarak ele almak.**
  Veritabanı işleminde veya uzak alıcıda geçerli bir dönem (epoch) zorunlu
  kılın.
- **Tek bir koordinasyon ad alanındaki denetleyiciler için bağımsız veritabanları kullanmak.**
  Tüm adaylar, kurtarma sonrasında dönemleri koruyan tek bir yazılabilir yetki
  kaynağı kullanmalıdır.
- **Eski eş oylamasını PostgreSQL kiralarıyla karıştırmak.** Koordineli
  işleri kabul etmeden önce tüm etkin katılımcıları incelenmiş bir plan
  üzerinden geçirin.
- **Süresi dolmuş kira satırlarını silmek.** Bu işlem yalıtım (fencing)
  dönemlerini sıfırlar; sahipliği geçmişini silmeden serbest bırakın.
- **Sınırsız havuz/kilit beklemeleri.** Sonlu havuz edinme zaman aşımları
  yapılandırın; kira işlemleri SQL ifadelerini ve kilit beklemelerini zaten
  sınırlar.
- **`OmnitronSync`'i düşük gecikmeli RPC olarak ele almak.** Bu, nominal
  15 saniyelik bir master çekme kadansına sahip toplu çoğaltmadır. Gerçek
  zamanlı daemon'lar arası koordinasyon için ilgili servise doğrudan RPC
  kullanın.
- **Bir slave'in `data/daemon-state.db` dosyasını düzenleyip yayılmasını beklemek.**
  Slave'ler, master yapılandırmasının alt akışındadır. Yapılan düzenlemeler
  bir sonraki senkronizasyonda üzerine yazılır.

## Ayrıca bakınız {#see-also}

- [Mimari](./architecture.md#cluster-subsystem) — kümenin yerleştiği yer
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Servis referansı](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — küme yapılandırma alanları
