---
sidebar_position: 9
id: "tr/omnitron/cluster"
slug: "/tr/docs/omnitron/cluster"
title: "Küme + Filo"
description: "Çok düğümlü Omnitron — lider seçimi, durum replikasyonu, filo işlemleri."
locale: "tr"
canonicalId: "omnitron/cluster"
canonicalSha256: "1fd88246587d1191"
---

# Küme + filo {#cluster-fleet}

Omnitron'u birden fazla düğümde çalıştırdığınızda, iki alt sistem aralarındaki koordinasyonu sağlar: **cluster** (lider seçimi, kontrol düzlemi tutarlılığı) ve **fleet** (düğüm envanteri, düğümler arası sorgular).

Bu sayfa her ikisini de kapsar. Tek düğümlü operatörler bu bölümü atlayabilir — `cluster.enabled: true` ayarı yapılmadan veya filo düğümleri kaydedilmeden bunların hiçbiri çalışmaz.

`apps/omnitron/src/cluster/` ve `apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts` kaynaklarına göre doğrulanmıştır.

Owner, guardian, düğüm topolojisi ve Console terminolojisine görsel bir giriş için [mimari kılavuzu](./architecture.md) ile başlayın.

## İki rol, iki katman {#two-roles-two-layers}

| Katman | Kavram | Servis kimliği |
| ----- | ------- | ---------- |
| Cluster (Küme) | Küçük bir arka plan programı kümesi arasında lider / takipçi | `OmnitronCluster` |
| Fleet (Filo) | Düğüm envanteri, düğümler arası filo işlemleri | `OmnitronFleet`, `OmnitronNodes` |
| Durum eşitlemesi | Arka plan programından arka plan programına toplu replikasyon | `OmnitronSync` |

`role: master` rolündeki bir arka plan programı (daemon) kontrol düzlemidir. `role: slave` rolündeki bir arka plan programı otonom olarak çalışır ve `OmnitronSync` üzerinden master ile eşitlenir. İsteğe bağlı küme koordinasyonu, mevcut veritabanı kiralama (lease) sahibini `OmnitronCluster` üzerinden gözlemler; uygulama sahipliğini otomatik olarak devretmez.

## Ne zaman hangisi kullanılmalı {#when-to-use-what}

| Kurulum | Kullanım |
| ----- | --- |
| Tek makine, HA gerekmiyor | Hiçbiri — varsayılan `role: master`, küme yok |
| Çoklu makine, lider kavramı yok (her arka plan programı bağımsız) | Filo — düğümleri kaydedin, üzerlerinde sorgu çalıştırın |
| Paylaşılan bir yetki gözlemi gerektiren çoklu denetleyiciler | İsteğe bağlı PostgreSQL kiralama koordinasyonu; harici etkiler yine de alıcı çitlemesi (recipient fencing) gerektirir |
| Merkezi bir master ile eşitlenen otonom uç düğümlere sahip çoklu bölge | Filo + master-slave rol deseni (küme gerekmez) |

## PostgreSQL yetkili koordinasyon {#postgresql-authoritative-coordination}

`LeaderElection` artık isteğe bağlı `@omnitron-dev/titan-database/coordination` sağlayıcısını kullanır. `titan_database_leases` tablosundaki bir satır; denetleyici kimliğini, her süreç ömrü için yeni bir enkarnasyonu (incarnation), kalıcı bir ondalık dönemi (epoch) ve PostgreSQL tarafından ölçülen sona erme süresini kaydeder. `016_cluster_lease` migrasyonu bu tabloyu Omnitron'un migrasyon cephesi (facade) aracılığıyla oluşturur. Sağlayıcı başlangıç sırasında tablo oluşturmaz.

Bu yapı, önceki eşler arası seçim (peer-election) uygulamasının yerini alır. `requestVote` ve `leaderHeartbeat` artık RPC metodu değildir. Uzak bir çağırıcı kendisini lider ilan edemez, bir dönemi (term) değiştiremez veya seçimleri bastıramaz. Kalan tüm küme RPC metotları kimliği doğrulanmış yetki gerektirir.

Kiralama alma ve yenileme işlemleri eşzamanlı (senkron) olarak commit edilir. Adaylar aynı veritabanı satırı üzerinden sıralanır; bir kiralamayı serbest bırakmak dönemi (epoch) silmek yerine korur. Yeni bir sahip daha yüksek bir dönem alır. Süresi dolmuş bir hak yenilenemez ve eski bir sahip halefinin kiralamasını serbest bırakamaz. Ondalık dizeler (decimal strings), JavaScript'in güvenli tamsayı aralığının üzerindeki dönemleri korur.

PostgreSQL; [çakışma duyarlı ekleme](https://www.postgresql.org/docs/current/sql-insert.html), [satır kilitleme](https://www.postgresql.org/docs/current/explicit-locking.html) ve [veritabanı saati](https://www.postgresql.org/docs/current/functions-datetime.html) özelliklerini sağlar. Tüm adaylar aynı yazılabilir veritabanını kullanmalıdır. Veritabanının kurtarma/yük devretme (recovery/failover) politikası commit edilmiş dönemleri korumalıdır. Bu mekanizma veritabanı destekli bir koordinasyondur; bağımsız bir Raft çoğunluğu (quorum) veya replike edilmiş bir Omnitron komut günlüğü değildir.

### Yetki ve etki çitleme {#authority-and-effect-fencing}

Bir worker, yönetilen bir yığın durdurma (managed stack stop) işlemini yalnızca denetleyicinin Ed25519 imzasını doğruladıktan ve yazılabilir PostgreSQL birincil düğümündeki mevcut kiralamayı okuduktan sonra kabul eder. İmzalı plan; kayıtlı kümeyi ve düğümü, kaynak projeyi ve yığını, owner revizyonunu, uygulama nesillerini, değişmez konteyner kimliklerini ve sona erme süresini birbirine bağlar. Worker, kabul edilen en yüksek dönemi (epoch) kalıcı durumunda saklar. Uygulamanın kapatılması, altyapının kullanımdan kaldırılması ve konteynerin silinmesi adımları arasında yetkiyi yeniden kontrol eder. Kaybedilen bir kiralama kısmi bir durdurmaya yol açabilir. Devam etmeden önce düğüm bazındaki sonucu inceleyin ve mevcut liderden yeni bir plan edinin. Bir devirden önce kabul edilen işler tamamlanabilir. Erişilemeyen bir düğüm doğrulanmamış durumda kalır.

Aynı PostgreSQL işlemi (transaction) içindeki etkiler için `PostgresLeaseStore.withLease` kullanın. Alıcı protokolü `stack.stop` ve `stack.resume-installed` işlemlerini destekler. Kurtarma işlemi; son düğüm durdurmasını, uygulama nesillerini, tutulan sürümü, başlatma yapılandırmasını ve yerleşimi yeni bir imzalı işleme bağlar. Her düğüm, owner'ını açmadan önce ve her başlatmayı göndermeden önce canlı kiralamayı kontrol eder. Halihazırda kabul edilmiş bir başlatma, liderlik devri sırasında tamamlanabilir. Sonraki başlatmalar geçerli yetki gerektirir. Bir kurtarma planının beş dakikalık bir kabul penceresi vardır. Yeni dağıtımlar ve altyapı sağlama (provisioning) işlemleri ayrı alıcı bağdaştırıcıları (adapters) gerektirir. Bkz. [Kurulu uygulamaları sürdürme](./projects.md#resume-installed-applications). Durumlu yük devretme (stateful failover) ayrıca veri servisi tarafından uygulanan bir çit (fence) gerektirir. Bkz. [teslimat kapıları](./release-readiness.md).

Denetleyici, ana makinenin askıya alınmasına (host suspension) karşı monotonik zaman ve duvar saati sona erme koruması kullanarak yerel güncelliği veritabanı isteğinden **öncesinden** itibaren sınırlar. Gecikmiş bir yanıt yeni bir tam yaşam süresi başlatamaz. Veritabanı hatası, kaybedilen yenileme veya süresi dolmuş onay, denetleyiciyi takipçi konumuna düşürür. Bekleyen istekler, kapatma veya operatör tarafından istenen bir görev bırakma (step-down) işleminden sonra onu yeniden canlandıramaz.

### Denetleyici veya worker kaydetme {#enroll-a-controller-or-worker}

Paylaşılan yetki veritabanına `016_cluster_lease` Omnitron migrasyonunu uygulayın. Arka plan programı servis ortamını `OMNITRON_CLUSTER_DATABASE_URL` ile yapılandırın. Denetleyicilere `titan_database_leases` üzerinde `SELECT`, `INSERT` ve `UPDATE` yetkileri verin. Worker'lar yalnızca `SELECT` gerektirir. Uzak bağlantılar `sslmode=verify-full` gerektirir. Onaylanmış kiralama yazımlarını koruyan bir veritabanı yük devretme politikası kullanın.

Örneğin özel `$OMNITRON_HOME/config.json` dosyasında aşağıdaki alanları ayarlayın. Katılımcılar arasında aynı küme kimliğini ve her kurulum için benzersiz, kararlı bir alıcı kimliği kullanın. Her hedefin eşleşen `nodeId` değerini yığın topolojisinde sabitleyin. Bir düğümün adresi, bir tahsisi kabul eden kimlikten bağımsız olarak değişebilir.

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

İki zamanlama alanı isteğe bağlıdır. Her kiralama en az üç kalp atışı (heartbeat) aralığını kapsamalıdır. Denetleyiciler ayrıca seçim için yerel bir filo kimliğine ihtiyaç duyar. Bir worker'ın kalıcı kaydı, yeniden başlatmada eksik bir yapılandırmayı veya farklı bir kimliği reddeder. Sıradan tek denetleyicili filolar varsayılan devre dışı modu kullanabilir.

## `OmnitronCluster` RPC servisi {#omnitroncluster-rpc-service}

| Metot | Yetki | Etki |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin veya kontrol düzlemi servisi | Koordinasyon, yetki nedeni, dönem, gözlemlenen lider ve kiralama güncelliği |
| `stepDown()` | administrator | Yerel olarak yetkiyi bırak, bu dönemi serbest bırak ve yeniden yarışmadan önce bir kiralama aralığı bekle |
| `isLeader()` | viewer/operator/admin veya kontrol düzlemi servisi | Bu denetleyicinin şu anda onaylanmış güncel bir hakka sahip olup olmadığı |

```bash
omnitron cluster status
omnitron cluster step-down
```

Durum çıktısı `coordination: 'postgres-lease'`, `authority`, `reason`, `leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` alanlarını ve bu arka uç tarafından desteklenen alıcı işlemlerini `fencedOperations` içinde içerir. Otomasyonda `omnitron --json cluster status` komutunu kullanın. `participant` alanı bir denetleyiciyi, kayıtlı worker'ı ve bağımsız arka plan programını ayırt eder. Worker'lar kendi kayıtlı kimliklerini bildirir. Tanılama servisine sahip olmayan eski bir eş, bilinmeyen katılım durumu ve sıfır olmayan bir CLI çıkış kodu üretir. Kurtarma ön kontrolü (preflight), süreç sahibinin yeteneklerini ve tutulan kanıtları ayrı ayrı denetler. `term` ondalık bir dönem dizesidir veya herhangi bir yetki gözlemlenmediğinde `null` değerini alır. Süresi dolmuş bir gözlemde `leaderId` bulunmaz. Eski `votedFor` alanı kaldırılmıştır. CLI, Console'un düğüm tanılamasına döndürülen aynı yetkiyi ve nedenleri bildirir.

Bir kiralama serbest bırakma işlemi doğrulanamazsa, görev bırakma (step-down) başarısızlık bildirir; yerel denetleyici yetkisiz kalır ve veritabanı kiralamasının süresi normal şekilde dolar. Başka bir denetleyicinin devraldığını asla iddia etmez. Süreç kapatma işlemi de yetkiyi serbest bırakmadan önce bekleyen kiralama alma/yenileme sonuçlarını geçersiz kılar.

### Yükseltme sınırı {#upgrade-boundary}

Bir arka ucu değiştirmeden önce eklemeli şema genişletmesini hazırlayın ve doğrulanmış bir geri alma (rollback) yapıtı saklayın. Mevcut master/slave süreçlerinin küme koordinasyonunun etkinleştirilmesine ihtiyacı yoktur. Etkinleştirilmiş bir kontrol düzleminde eski eşler arası seçim denetleyicileri ile kiralama denetleyicilerini karıştırmayın: yeni koordinasyon modunu kabul etmeden önce tüm katılımcılarda eski seçimi devre dışı bırakın. Bu değişiklik tek başına ne çalışan iş yüklerini aktarır ne de durumlu bir yük devretmenin güvenli olduğunu kanıtlar.

## Yapılandırma eşitlemesi — `ConfigSyncService` {#config-sync--configsyncservice}

Arka plan programı, bir denetleyicide küme başlatması başarılı olduğunda bir yapılandırma karma (hash) izleyici oluşturur. İzleyici, karşılaştırma ve eşitleme yardımcıları sunar. Ekosistem dosyalarının denetleyiciler arasında otomatik dağıtımı arka plan programı başlangıcına bağlı değildir. İncelenmiş bildirimleri her denetleyicide bağımsız olarak sağlayın.

## `OmnitronFleet` RPC servisi — düğüm envanteri {#omnitronfleet-rpc-service--node-inventory}

Kümelerden ayrıdır. Filo, kayıtlı herhangi bir düğüm kümesidir; lider seçimine ihtiyaç duymazlar.

| Metot | Yetki | Etki |
| ------ | ---- | ------ |
| `listNodes()` | viewer | Kayıtlı tüm filo düğümleri |
| `getNode({nodeId})` | viewer | Kimliğe göre tek bir düğüm |
| `getSummary()` | viewer | Toplu sağlık durumu, sayımlar |
| `registerNode(registration)` | operator | Filoya bir düğüm ekle |
| `removeNode({nodeId})` | operator | Kaldır |
| `setRole({nodeId, role})` | operator | Yükselt / düşür |
| `drainNode({nodeId})` | operator | Bu düğümdeki iş yüklerini boşalt |

### `FleetNode` {#fleetnode}

```typescript
interface FleetNode {
  id:            string;
  hostname:      string;
  address:       string;
  port:          number;
  role:          'leader' | 'follower' | 'candidate' | 'database' | 'cache' | 'gateway' | 'worker';
  status:        'online' | 'offline' | 'draining' | 'joining';
  lastHeartbeat: string | null;
  metadata:      Record<string, unknown> | null;
  apps?:         string[];
  createdAt:     string;
}
```

### Filo canlılığı {#fleet-liveness}

Master zamanlayıcı, yapılandırılmış sağlık kontrolü aralığında kendi kayıtlı satırını günceller. Uzak sağlık ve bağlantı bilgileri, kayıtlı düğümlere yapılan kontrollerden ve kimliği doğrulanmış ağ (mesh) gözlemlerinden gelir. Bir çağırıcı, düğüm kimliğini vererek rastgele bir düğümün canlılığını güncelleyemez.

Filonun çevrimdışı algılama eşiği `DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs` tarafından belirlenir (varsayılan `90_000 ms`).

## `OmnitronNodes` — genişletilmiş düğüm yönetimi {#omnitronnodes--extended-node-management}

Filo servisi canlı kayıt defterini tutar; `OmnitronNodes` ise **kayıtlı envanteri** (bildirilen düğümler, SSH kimlik bilgileri, sağlık geçmişi) tutar. Örtüşseler de farklı amaçlara hizmet ederler.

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

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` zaman dilimlerine ayrılmış geçmiş sağlık verilerini döndürür. Web uygulaması bunu yeşil/sarı/kırmızı erişilebilirlik çubukları için kullanır.

| Parametre | Varsayılan (RPC metodu) |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (dilim başına 5 dk) |

Her dilim, ping / omnitron çalışma süresini `0.0–1.0` arası bir yüzde olarak raporlar. (Arka plan programının sağlık izleme worker'ı daha uzun bir saklama penceresi tutar — `retentionDays: 90`, `uptimeIntervalMs: 86_400_000` — ancak bunlar bu metodun varsayılan pencerelemesini değil, kontrol depolamasını yönetir.)

## Durum senkronizasyonu — `OmnitronSync` servisi {#state-sync--omnitronsync-service}

Master-slave replikasyon mekanizmasıdır. Slave düğümler metrikleri, logları, izleri (traces) ve uyarı olaylarını yerel olarak toplar. Master, kimliği doğrulanmış Netron bağlantısı üzerinden her 15 saniyede bir yığınları çeker, bunları işler ve ardından kabul edilen, yinelenen veya açıkça atılan ID'leri onaylar (acknowledge). Başarısız olan kayıtlar bekleyen (pending) durumda kalır.

| Metot | Etki |
| ------ | ------ |
| `drainBuffer({limit?})` | Slave tarafı: periyodik senkronizasyonu beklemeden bekleyen verileri çeker |
| `ackDrained({ids, receipt?})` | ID'leri atomik olarak serbest bırakır ve kesinleşmiş, atılmış veya doğrulanmamış sonuçlarını kaydeder |
| `getSyncStatus()` | Ölçülen kuyruk baytı/yaşı, kalıcı alındı geçmişi, kesintisiz ilerleme ve kaydedilen kayıplar |

Saklanan geçmiş için [denetleyici mutabakatı](#reconcile-historical-metric-receipts) üzerinden `readUnverifiedMetrics` ve `acknowledgeReconciliation` metotlarını kullanın. Yalnızca makine erişimine açık olan `issueAlertDrill` ve `inspectAlertDrill` metotları ise [uyarı teslimat tatbikatının](./observability.md#alert-drill) worker tarafını sağlar.

### Bağlantı kimlik bilgileri {#connection-credentials}

Kayıtlı düğümler için denetleyici, her zaman arka plan servisine (daemon) bir Xec SSH tüneli açar ve bearer belirtecini yalnızca sayısal loopback dinleyicisine sunar. Tek başına erişilebilir bir genel TCP portu yalnızca bir canlılık (liveness) yoklamasına izin verir. Yerleşik mesh arayıcısı (dialer), her düğüm için beş dakikalık bir `service_role` kimlik bilgisi üretir. Süresi dolmadan 30 saniye önce aynı Netron eşinde bu kimlik bilgisini yenileyerek eşzamanlı çağrıları ve heartbeat okumalarını birleştirir. SSH tüneli ve çalışmakta olan işlemler yerinde kalır. Düğüm, her çağrıda imzalı kimliği ve geçerlilik süresini bağımsız olarak denetler.

Kimlik bilgisi yenileme işleminin on saniyelik bir zaman sınırı vardır. Başarısızlık durumunda bekleyen işlemin gönderilmesi engellenir ve yeni bir kimlik bilgisiyle yeniden bağlanılır; bir uygulama mutasyonu yeniden oynatılmaz. Reddedilen bir imza, önbelleğe alınmış düğüm imzalama sırrını temizlerken, aktarım zaman aşımı sırrın yanlış olduğunu iddia etmez. Mesh durumu, kimlik bilgisi materyalini ifşa etmeden `credentialExpiresAt`, `credentialRefreshedAt` ve `lastCredentialError` alanlarını sunar. CLI ve Console, süresi dolmuş bir kimliği sağlıklı ve kimliği doğrulanmış bir bağlantıdan ayırt eder.

Çağrı başına belirteç geçerlilik süresi özelliğini devreye alırken master'ı düğümlerden önce güncelleyin: eski master sürümleri kabul edilmiş bir eşin kimliğini yenileyemez. Özel bir arayıcı (dialer) `refreshCredential` ve `expiresAt` sağlayabilir; yenilenemeyen kimlik bilgileri süre dolduktan sonra yeni bir bağlantı gerektirir. Düz, kimliği doğrulanmamış bir bağlantı canlılık yoklaması yapabilir ancak replikasyon gerçekleştiremez.

Mesh kimlik doğrulaması, uzak arka plan servisinin sonlu bir geçerlilik süresine sahip bir `service_role` yetkilisini (principal) doğrulamasını gerektirir. Ping erişilebilirliği kanıtlar. Kabul için bir sürüm numarası okumak, bir giden kutusunu (outbox) yoklamak ve komut göndermek için kimliği doğrulanmış eş gereklidir. Aynı arka plan servisi adresini işaret eden birden fazla kayıtlı düğüm ID'si varsa, kayıt belirsizliği giderilene kadar bu adres kontrol için kullanılamaz durumda kalır.

Yığın (stack) dağıtımları, mesh ile aynı kayıtlı arka plan servisi ana bilgisayarını, portunu ve isteğe bağlı düğüm ID'sini kullanır. Bir kayıt defteri veya güven deposu (trust-store) hatası, SSH gönderiminden önce dağıtımı durdurur.

SSH ilk kurulumu (bootstrap) için, onaylamadan önce gözlemlenen ana bilgisayar parmak izini bağımsız olarak güvenilen bir kopyayla karşılaştırın. Otomasyon; tam ana bilgisayar, SSH portu ve kullanıcı için kayıtlı sabitlemeyi (pin) kullanır. Sabitleme yoksa Xec, denetleyici hesabının `known_hosts` dosyasında eşleşen mevcut bir kayıt gerektirir. Yeni bir makinenin kimlik bilgilerini alabilmesi için önce açık bir güven kararı verilmesi gerekir. [Bir ana bilgisayar anahtarını inceleyin ve onaylayın.](./terminal.md#verify-the-host-before-connecting)

### Senkronizasyon yapılandırması — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

**Nihai tutarlılığa (eventually consistent)** dayalı replikasyon için tasarlanmıştır:
- Slave düğümler etkinleştirilmiş veri kategorilerini `synchronous=FULL` ayarıyla yerel SQLite WAL içinde tamponlar. Yapılandırılan bayt bütçesi, teslim edilmemiş en eski kayıtları çıkarabilir (evict); bu kayıplar kayıt altına alınır.
- Kimliği doğrulanmış yeniden bağlantı sonrasında master çekme işlemi devam eder; başarısız kayıtlar tamponda kalır.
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

Master çevrimdışıysa slave uygulamaları bağımsız olarak çalışmaya devam eder. Replikasyon, yapılandırılan tampon bütçesine kadar verileri saklar. Master geri döndüğünde, bekleyen veriler sonraki taramalarda boşaltılır; durum bilgisi ayrıca olası herhangi bir kaybın kanıtını da korur.

### Bağlantıyı, birikmiş işi ve teslimatı ayrı ayrı okuma {#reading-connection-backlog-and-delivery-separately}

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

Bağlı bir RPC kanalı replikasyonu değil, erişilebilirliği kanıtlar. Master'ın ilerleme bildirebilmesi için güncel bir durum bilgisi gerekir. Boş bir kuyruk boşaltılmış (drained) durumdadır; genç bir kuyrukla birlikte yakın tarihli bir onay alınması ise yetişiyor (keeping up) anlamına gelir. Eski bekleyen veriler yakalamaya çalışıyor (catching up) olarak değerlendirilir; yakın tarihli bir onayı olmayan kuyruk ise geride (behind) kalmıştır. Süreler kaynak düğümde ölçülür, böylece ana bilgisayar saat sapması yapay bir gecikme oluşturmaz.

Yeni düğümler tam UTF-8 yük (payload) baytlarını raporlar. `bufferSize` bekleyen yükleri kapsar; `retainedBufferSize` ise saklama süresi dolmayı bekleyen serbest bırakılmış kayıtları da içerir. Bunların hiçbiri SQLite'ın, indekslerinin veya WAL'ın dosya sistemi boyutu değildir. İşlemsel (transactional) tetikleyiciler ve indeksli aramalar tarafından sürdürülen bir tekil (singleton) yapı, her yoklamada tüm kuyruğu taramadan durum bilgisi sağlar. Eski şemalar ölçüme dayalı bir yedek (fallback) yöntem kullanır.

İsteğe bağlı `evidence` nesnesi, arka plan servisi değişiminden ve normal saklama temizliğinden etkilenmeden varlığını sürdürür:

| Alan | Anlam |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | Kaydedilen geçmişin kapsamı; daha önceki veriler için hiçbir garanti çıkarılmaz |
| `producedThrough` | Bu tamponda üretilen en yüksek yerel sıra numarası |
| `releasedThrough` | Artık beklemeyen kesintisiz sıra; atılan veya çıkarılan kayıtları içerebilir |
| `committedThrough` | `firstTrackedId` değerinden itibaren kesintisiz kalıcı yük alındıları; bekleyen, doğrulanmamış veya kayıp bir kayıtta durur |
| `committedRows` | İlk veritabanı kesinleştirmesi veya sonraki yüke bağlı mutabakat ile onaylanan kayıtlar |
| `discardedRows` | Reddetme kaydedildikten sonra serbest bırakılan kalıcı olarak reddedilmiş kayıtlar |
| `unverifiedRows` | Kalıcı yük kanıtı olmayan serbest bırakılmış kayıtlar |
| `evictedRows` | Yerel tampon sınırları nedeniyle kaldırılan teslim edilmemiş kayıtlar |
| `lastCommittedAt`, `lastLossAt` | Onaylanan kesinleştirmeler ve bilinen kayıplar için kalıcı zaman damgaları |
| `reconciliation` | Sonraki `verifiedRows`, `restoredRows`, `lastReconciledAt` ve kanıt kapsamı (`master` veya `source`) |

Sıfır değerindeki bir `unverifiedRows` sayısı, `firstTrackedId` değerinden itibaren bu kaydedilen dönemi (epoch) kapsar. Alıcısı alındı muhasebesinden önceki bir sürüme ait olduğu için daha eski tamponlanmış satırlarda `syncOutcome = NULL` olabilir. Bu eksiklik ne kalıcılığı ne de kaybı kanıtlar; bu satırlar mutabakat sınırının dışındadır ve sessizce onaylanmaz.

Bu sıra alanları tam sayı hassasiyetini korumak amacıyla dize (string) türündedir. İzlenen ilk kayıttan önceki sınır, henüz kesintisiz bir alındının kanıtlanmadığı anlamına gelir. Sayaçlar belirtilen izleme dönemine uygulanır. Kayıplar kuyruk boşaldığında bile görünür kalır; bir yeniden başlatma veya saklama geçişi bunları silmemelidir.

Master, her alındının sonucunu kendi verisiyle aynı işlem (transaction) içinde kalıcı hale getirir. Kaybolan bir yanıt ve tekrarlanan bir yığın bu sonucu korur: önceki bir atma (discard) işlemi asla kesinleşmiş bir kopyaya dönüşmez. Bir atma işlemini kaydetmek başarısız olursa kaynak o kaydı bekleyen durumda tutar. `015_persistent_metrics` geçişinden (migration) itibaren metrikler, aynı işlem içinde Titan'ın PostgreSQL bağdaştırıcısı aracılığıyla yazılır. Bu nedenle başarılı alındılar hem yükün hem de defter (ledger) kaydının kesinleştiğini kanıtlar. Orijinal ölçüm zaman damgası ve kimliği doğrulanmış kaynak düğüm korunur.

Güncellenmiş slave arka plan servislerinde Titan'ın SQLite bağdaştırıcısı, grafik geçmişini ve replikasyon giden kutusunu (outbox) tek bir işlemde yazar. Başarısız bir giden kutusu yazımı her ikisini de geri alır (rollback); aynı örnek ID'leriyle yapılan yeniden denemeler kuyruğa yinelenen kayıt eklemez. Bu yaklaşım, gecikmiş örnekleri atlayabilen yoklama filigranının (watermark) yerini alır. Grafik saklama temizliği teslim edilmemiş giden kutusu kayıtlarını asla kaldırmaz.

Geçmişe ait `unverifiedRows` kayıtları bir yükseltme ile otomatik olarak terfi ettirilmez. Daha eski bir bellek içi hedef, orijinal örnekleri kalıcı hale getirmeden değerleri almış olabilir. Eski düğümler hemen yeni kalıcı alındılar alabilir ancak atomik yerel giden kutusunu kazanmak için kendi arka uç güncellemelerine ihtiyaç duyarlar. Tampon sınırları ve bilinen kayıp sayaçları uygulanmaya devam eder; bkz. [metrik kalıcılığı tanılama](./observability.md#metric-persistence-and-confirmation).

### Geçmiş metrik alındılarını mutabakatla doğrulama {#reconcile-historical-metric-receipts}

Saklanan, serbest bırakılmış metrik kayıtlarını incelemek için `omnitron --json node reconcile <node>` komutunu kullanın. Tespit edilen geçmişin onarılması amaçlanıyorsa `--restore` bayrağını ekleyin. Sayfalar kayıt ve bayt sayısına göre sınırlandırılır, kaynak dönemini/sınırını sabitler ve bir keyset imleci (cursor) döndürür. Normal toplama ve replikasyon bağımsız olarak devam eder.

Bir örnek yalnızca metrik adı, uygulaması, kaynak düğümü, etiketleri, orijinal zaman damgası ve değeri eşleştiğinde eşleşmiş sayılır. Yeniden örneklenmiş (resampled) grafikler tam kaynak örnekleri değildir. Bir kimliğin farklı içerikle yeniden kullanılması işlemi başarısızlığa uğratır. Eksik geçmiş, normal veri alımıyla aynı kararlı örnek kimliği ve Titan PostgreSQL bağdaştırıcısı kullanılarak geri yüklenir. Eski bir noktanın geri yüklenmesi en son gauge değerinin yerini almaz.

Master'ın `sync_reconciliations` günlüğü yeni bir `present` veya `restored` kanıtı, yük özeti (hash), örnek kimliği, kaynak dönemi, orijinal defter sonucu, alındı ID'si ve doğrulama zamanını kaydeder. Geri yüklenen örnekler, kanıtlar ve özet sayaçları birlikte kesinleştirilir. Orijinal `sync_ingested` iddiası korunur: bugün yapılan bir onarım, eski alıcının veriyi ilk teslimat sırasında kesinleştirdiğini kanıtlamaz.

Kaynakta kanıt, hâlâ saklanan değişmez yük ve dönemle eşleşmelidir. Kaynağın günlüğü, `unverifiedRows` azaltımı ve `committedRows` artırımı tek bir SQLite WAL/FULL işleminde kesinleştirilir. Onay işlemi kaynak anlık görüntüsünü okumadan önce SQLite yazıcısını ayırır, böylece eşzamanlı canlı veri alımı ertelenmiş bir okumadan yazmaya yükseltmeyi (read-to-write upgrade) geçersiz kılamaz. Orijinal `syncOutcome` ve `syncedAt` değerleri değiştirilmez. Tekrarlanan sayfalar ve kaybolan yanıtlar bir kaydı iki kez sayamaz veya geri yükleyemez. Hata sonrasında aynı imleçle yeniden deneyin; kuyruk sıfırlaması veya veritabanı geri yüklemesi gerekmez. Diğer kategoriler, budanmış yükler, reddedilmiş kayıtlar, çakışan içerik ve başka bir dönem bu metrik kurtarma yoluyla onaylanamaz.

İsteğe bağlı günlüğün, Titan/Kysera üzerinden genel Omnitron geçiş çalıştırıcısını kullanan kendi sağlama toplamlı (checksummed) `sync_reconciliation_migrations` geçmişi vardır. İki tablo ekler ve çekirdek kayıt defterini değiştirmeden bırakır. Aynı kodla oluşturulmuş, gözden geçirilmiş bir worker, uygulama sahipliğini veya servis birimlerini değiştirmeden çalışmakta olan arka plan servisinin yanında daha eski bir düğümü mutabakatla doğrulayabilir. Worker'ı sabitleyip doğrulayın, düğümün mevcut yerel bağımlılıklarını kullanın ve önce veritabanını eski çalışma zamanıyla yeniden açmayı test edin. Normal CLI, RPC kullanır ve hiçbir zaman örtük olarak bir worker kurmaz.

Geri yükleme `monitoring.metrics.historyMaxAge` ayarına uyar; saklama süresi sonrasında eksik olan ve zaten kesinleşmiş veriler sessizce diriltilmez. Bir kanıt, süresiz yük saklamayı ya da replika/yedek erişilebilirliğini değil, geçmişte yapılmış bir kesinleştirmeyi kaydeder. Kanıt günlükleri, tam yükler olmadan grafik ve kuyruk saklama sürelerinden bağımsız olarak özetleri (hash) ve kimlikleri saklar. Çözülmemiş herhangi bir geçmiş boşluk veya kaydedilmiş kayıp kaldığı sürece kesintisiz sınır ihtiyatlı davranır ve eski sınırında kalabilir. Bu belirsizliğin ötesine yalnızca tüm boşluklar giderildiğinde ve bilinen hiçbir kayıp kalmadığında ilerler. CLI ve Console, doğrulanan/geri yüklenen sayıları çözülmemiş geçmişten ayırt eder; okunamayan bir kanıt günlüğü açık bir tanılama hatası olarak kalır.

### Teslimat alındılarından önceki geçmiş {#history-before-delivery-receipts}

`firstTrackedId` öncesindeki verilerin özgün bir kalıcı teslimat kanıtı yoktur. Standart `node reconcile` komutu kasıtlı olarak izlenen sınır içinde kalır. Ayrı bir tutulan geçmiş denetimi, özgün iddiaları yeniden yazmadan veya o sınırı geriye çekmeden şu anda nelerin mevcut olduğunu ortaya koyabilir.

Eski geçmişi kurtarırken şu sırayı izleyin:

1. Kuyruk saklama süresi daha fazla kanıtı silmeden önce, kaynak düğümlerdeki tutarlı
   SQLite anlık görüntülerini koruma altına alın. Eski anlık görüntülerin ve
   PostgreSQL yedeklerinin envanterini çıkarın; doğrulama veritabanlarını ve
   sentetik duman testi (smoke-test) kayıtlarını hariç tutun.
2. Çakışan kaynak kimliklerini eksiksiz içeriklerine göre doğrulayın. Tekrarlanan
   anlık görüntüleri özgün arabellek sırasına veya günlük UUID'sine göre
   birleştirin. Kaynak dosya özetlerini (hash), kesin zaman sınırlarını, satır
   sayılarını ve varsa eksik sıra aralıklarını kaydedin.
3. Sınırlandırılmış sayfaları hedefle karşılaştırarak inceleyin. Bir metrik; özgün
   adı, değeri, zaman damgası ve normalleştirilmiş etiketleriyle eşleşmelidir.
   Yeniden örneklenmiş bir gauge, özgün bir ölçüm değildir. Eski SQLite günlükleri
   iletilen mikrosaniye sırası yerine milisaniyeleri saklamıştır: tüm
   yapılandırılmış alanlar ve eşit kayıtların sayısı dahil olmak üzere saklanan
   hassasiyet düzeyinde karşılaştırma yapın.
4. Yalnızca eksik ve uygun kayıtları geri yükleyin. `reconcileHistoryPage`,
   Titan'ın PostgreSQL işlem bağdaştırıcısını (transaction adapter) kullanır;
   yükler, sayfa kanıtları ve ilerleme sayaçları kalıcı PostgreSQL ayarlarıyla
   birlikte işlenir (commit). Kimliği doğrulanmış aktarımı, yerel çalışma zamanını
   ve bellek/sayfa bütçelerini gözden geçirilmiş bakım çalışanında (maintenance
   worker) açıkça belirtin. Arka plan servisi (daemon) bunları asla örtük olarak
   kurmaz veya çalıştırmaz.
5. Kurtarma sonrasında salt okunur bir içerik karşılaştırmasını tekrarlayın.
   Anlık görüntüleri ve çözümlenmemiş aralık veya hassasiyet sınırlamaları dahil
   olmak üzere denetim raporunu saklayın.

Ham dosyalar, veritabanı anlık görüntülerinde bulunmayan ek olaylar sağlayabilir.
Etkin dosyalar için sabit bir bayt aralığı da dahil olmak üzere, özgün dosyaları
kendi ana makinelerinde koruyun. Yalnızca güvenilir bir mutlak zaman damgasına
ve net bir olay kimliğine sahip kayıtları içe aktarın. Eklemeden önce hem tam
yapılandırılmış içeriği hem de mevcut olayın zamanını ve mesajını kontrol edin:
bir üstveri uyuşmazlığı, yinelenen bir kayıt eklemek veya eski satırın üzerine
yazmak için bir izin değil, açıkça çözümlenmemiş bir durumdur. Tarihsiz satırları
ve tamamlanmamış çok satırlı kayıtları arşivde tutun; fiziksel satır sayısı,
kayıp olay sayısı değildir.

Bir zaman/mesaj çakışması yalnızca ek kimlik kanıtlarıyla çözülebilir. Örneğin,
iki bitişik yaşam döngüsü kaydı aynı milisaniyede farklı `workerId` değerleri
taşıyabilir. Bunları iki ayrı olay olarak ele almadan önce özgün satırları,
özetlerini (hash) ve saklanan tüm alanları karşılaştırın. Tek başına farklı bir
üstveri değeri, olayın eksik olup olmadığını veya aynı olayın dönüştürülüp
dönüştürülmediğini belirlemez.

Gözden geçirilmiş bir kurtarmayı `resolvesGap` içeren yeni bir `HistoryManifest`
olarak kaydedin: `sourceId`, `gapIndex`, `gapDigest` (`historyGapDigest` üzerinden),
`evidenceDigest` ve kısa bir `explanation`. Referans; aynı düğüm ve kategorideki
önceden doğrulanmış bir kaynakla eşleşmeli ve yeni kaynağın beklenen sayısına
eşit, bilinen pozitif bir boşluk (gap) sayısına sahip olmalıdır. Özgün bildirim
(manifest) ve sayfa kanıtları değişmeden kalır. Bilinmeyen sayılar, değişen
parmak izleri, çakışan kurtarmalar ve süresi dolmuş kayıtlar bir boşluğu
kapatamaz. Yalnızca beklenen her satırı ve doğru özet zincirini (hash chain)
içeren son işlem, ayrı kurtarma kanıtını ortaya koyar. Bunlar rastgele çözümleme
bayrakları kabul eden yeni bir RPC değil, gözden geçirilmiş bakım işlemleridir.

`sync_history_sources` değişmez bildirimleri ve ilerlemeyi saklar;
`sync_history_pages` ise sıralı sayfa özetlerini ve işleme (commit) sonuçlarını
saklar. Bunların ayrı sağlama toplamlı (checksummed) geçiş geçmişi,
Omnitron/Titan/Kysera çalıştırıcısını kullanır. Sayfalar, son özeti (digest) ve
toplam satır sayısı kaynak bildirimle eşleşmesi gereken bir özet zinciri
oluşturur. Kayıp bir yanıt aynı sayfayı yeniden oynatabilir; değişmiş veri,
kırılmış bir zincir veya çakışan bir kimlik işlemi başarısız kılar. Kısmi bir
içe aktarma açıkça kısmi olarak kalır. Normal veri alımı, canlı gauge ölçümleri,
kaynak sayaçları ve uygulama sahipliği bundan etkilenmez.

Kapsamı `omnitron node check <node>` ile inceleyin veya Console düğüm
tanılamasında **Alındılardan önceki geçmiş · kapsam ve boşluklar** bölümünü
genişletin. Her ikisi de aynı `history` DTO'sunu okur: kaynak zaman sınırları,
denetlenen/beklenen satırlar, mevcut/geri yüklenen sayılar, doğrulama zamanı,
saklanan zaman damgası hassasiyeti ve açık boşluklar. Kurtarılan bir boşluk;
açıklamasını, doğrulama zamanını ve ayrı kaynak kimliğini `resolved` altında
gösterir; çözümlenmemiş boşluklar görünür kalır. Doğrulanmış bir kaynak aralığı
daha önceki geçmişi belgelemez. Bilinmeyen sayıdaki eksik satır bilinmeyen
olarak kalır; boş bir kuyruk bunu sıfıra dönüştüremez.

Onarım sırasında yapılandırılmış saklama politikasına uyun. Metrik kurtarma,
geçmiş ufkunun ötesindeki noktaları reddeder. Seçilen günlük ufkunun dışındaki
eksik günlükler `expiredRows` olarak sayılır ve korunan kaynak arşivlerinde
kalır; yalnızca tekrar budanmak üzere yeniden eklenmezler. İşleme (commit)
kanıtları, her yükün kalıcı olarak saklanmasını değil, belirli bir zamandaki
denetimi tanımlar. Veritabanı yedekleri, canlı tabloda ikinci bir kopya
oluşturmadan mevcut günlük UUID'lerini ve tam içeriklerini bağımsız olarak
kanıtlayabilir.

### Yeniden üretilebilir yerel düğüm paketleri {#reproducible-native-node-bundles}

Yerel arka plan servisi (daemon) güncellemelerini çalışan sürümün yanında hazırlayın. `package-lock.json` içeren bir paket `npm ci --omit=dev` ile kurulur; yükleyici, aday dizini yayımlamadan önce bu kilit dosyasında yapılacak herhangi bir değişikliği reddeder. Kilit dosyası olmayan eski paketler kurulum yollarını korur ancak geçişli bağımlılık sürümleri dondurulmaz. Tekrarlanabilir bir filo dağıtımı (rollout) hazırlarken bir kilit dosyası ekleyin ve doğrulayın.

Kurulum ve etkinleştirme ayrı adımlardır. Kurulum; arşiv özetini (hash) doğrular, yeni bir kardeş dizine kurar, CLI'sini çalıştırır ve ortaya çıkan bağımlılık ağacını kaydeder. Bu sürümün yeniden kullanılması, eksiksiz kurulum alındısını doğrular. Çalışan bir sürümü yerinde onarmaz. Yerel (native) bağımlılıklar hedefin işletim sistemine, mimarisine ve Node çalışma zamanına göre derlenmeli ve test edilmelidir; dondurulmuş bir macOS çalışma zamanı, bir Linux paketi değildir.

Hâlâ uygulama süreçlerinin sahibi olan bir arka plan servisi, tam bir düğüm güncellemesi için kontrollü bir yeniden başlatma gerektirir. Önce çalışan ve durdurulmuş uygulama envanterinin tamamını, proje önyükleme politikasını, geçerli çerçeve (framework) sürümünü, servis birimini, özel durumu ve çoğaltma (replication) kuyruğunu yakalayın. Her uygulama, bağımlılıklarının bağımsız olup olmadığını beyan etmeli veya geri alınabilir bir çerçeve bağlama (framework-binding) sözleşmesi sağlamalıdır. Bakımdan önce yalıtılmış kopyalar üzerinde hem aday bağlamayı hem de önceki bağlamanın geri yüklenmesini doğrulayın. Geri alma (rollback) sırasında uygulama sürümlerini, kimlik bilgilerini ve verileri koruyun; yedekten sonra toplanan girdilerin üzerine asla eski bir çoğaltma veritabanını geri yüklemeyin.

Etkinleştirmeden önce Omnitron, adayın yalıtılmış okuyucusu, hizmet veren Node yürütülebilir dosyası, önyükleme (preload) argümanları, çalışma dizini ve özel ortam değişkenleriyle daha önce çevrimiçi olan uygulamaların disk üzerindeki önyükleme (bootstrap) bildirimlerini okur. Başarısız bir okuma, herhangi bir süreç durdurulmadan veya bağımlılık yeniden bağlanmadan önce geçişi reddeder; CLI ve Console aynı yükseltme hatasını alır. Ortam değişkenleri düğümde kalır ve envanter ya da kurtarma alındılarına yazılmaz. Özdeş önyükleme yolları bir kez denetlenir, çevrimdışı uygulamalar içe aktarılmaz ve klasik uygulamalar kendi bağlama ve sağlık sözleşmeleri kapsamında kalır. Okumanın toplam iki dakikalık bir süre sınırı vardır. Bu işlem, yükleyiciyi geçerli uygulama bağlamalarına karşı doğrular; aday bağlamaların yalıtılmış kopyalar üzerinde test edilmesinin yerini almaz.

Bir bildirim okuması her çalışan (worker) modülünü içe aktarmaz. Yalıtılmış veya sabitlenmiş bir uygulama çalışma zamanını değiştirmeden önce, paket özetlerinin ve yerel eklentilerin (native addons) yanı sıra eksiksiz fiziksel npm bağımlılık grafiğini de doğrulayın. Node aynı ada sahip yerleşik bir modül içerse bile `process`, `buffer` veya `events` olarak bildirilen bir bağımlılık bir npm paketidir; yerleşik modülü ikame eden bir bildirim, özet denetiminden geçebilirken `process/` gibi bir içe aktarmada başarısız olabilir. Her kaydın doğrulayıcısını ve bağımlılık anlık görüntüsünü yapıtlarıyla (artifacts) birlikte saklayın ve uygulamaları durdurmadan önce eksik anlık görüntüleri reddedin.

Bir seferde tek bir düğümü güncelleyin. Bir sonraki düğüme geçmeden önce, daha önce çalışan her uygulamanın sağlığını, RPC kimlik doğrulamasını ve çoğaltma ilerlemesini doğrulayın. Tek başına çalışan bir arka plan servisi bu denetimi karşılamaz. [Arka uç devir iş akışı](./backend-handoff.md) yalnızca ayrı olarak hazırlanmış bir yerleşik sahip (resident-owner) geçişinden sonra kullanılabilir hale gelir; normal bir paket yükseltmesi, süreç sahipliğini veya sistem hesabını sessizce değiştirmez.

### Aşamalı yükseltmeler ve veritabanı değiştirme {#rolling-upgrades-and-database-replacement}

Ana düğümü (master) ve düğümleri bağımsız olarak yükseltin. Yeni ana düğümler `committedIds` ve `discardedIds` içeren sürümlü bir alındı ekler; eski düğümler bu fazladan alanı yok sayar. Yeni düğümler eski onayları (acknowledgements) kabul etmeye devam eder ve bunları doğrulanmamış olarak kaydeder. Yalnızca özel bir alıcıya gönderim (push) yapan bir çalışanın, denetleyicisi yükseltilmeden önce kimliği doğrulanmış çekme (authenticated pull) özelliğini desteklemesi gerekir. Dağıtımı ilerletmeden önce güncel bir ağ (mesh) durumu ve yeni bir alındı olup olmadığını kontrol edin.

SQLite geçişi sırasında mevcut bekleyen kimlikler değişmeden kalır. Yeni eklenen girdiler, ağ üzerinde kalıcı bir rastgele arabellek dönemi (epoch) ve sıra numarası kullanır. Bu nedenle yeni bir yerel veritabanı, ana defterdeki (master ledger) önceki veritabanının kimlikleriyle çakışamaz. Başka bir dönemden gelen bir alındı reddedilir. Bir veritabanı anlık görüntüsünü geri yüklemek, yeni bir veritabanı oluşturmakla eşdeğer değildir: tüm durumunu bir arada geri yükleyin ve yeniden oynatmayı ana düğümle koordine edin. Tabloları manuel olarak kopyalamayın veya sıra numaralarını sıfırlamayın.

SQLite kanıtları, Titan ve Kysera tarafından desteklenen herkese açık Omnitron geçiş çalıştırıcısını kullanır. Şema değişiklikleri ve geçiş geçmişi birlikte işlenir (commit). Geçiş eklemeli (additive) yapıdadır ve yıkıcı bir otomatik geri alma işlemi yoktur. Eski ana düğümler yeni düğüm yığınlarını (batches) onaylayabilir ancak alındıları doğrulanmamış olarak kalır. Bir düğüm dönem nitelikli (epoch-qualified) kimlikler üretmeye başladıktan sonra, ikili dosyasının sürümünü düşürmek açık bir uyumluluk planı gerektirir: daha eski bir üretici sayısal kimliklere geri döner ve bekleyen bir girdiyi farklı bir defter anahtarı altında yeniden gönderebilir. Arka uç uyumluluk denetimleri hem ana düğüm hem de yerel düğüm geçiş kayıt defterlerini kapsar. `014_replication_receipts` ana düğüm geçişi, önceki atmalar (discards) güvenilir biçimde çıkarılamadığı için geçmiş sonuçları doğrulanmamış olarak işaretler. Tekilleştirme defterinin bir saklama penceresi vardır; sınırsız bir tam olarak bir kez (exactly-once) arşivi değildir.

## Linux sistem güncellemesi teslim etme {#linux-system-delivery}

Kayıtlı bir Linux sunucusu, mevcut servisleri çalışmaya devam ederken kalifiye bir operatör ve bir sunucu planı alabilir. Teslimat ve etkinleştirmeyi ayrı onaylar olarak ele alın. Bir yönetici hesabı kullanın ve her sunucu için orijinal gelen kutusu (inbox) kimliklerini, manifest özetlerini (digest) ve incelemelerini (review) saklayın.

| Aşama | Komut | Saklanacak kanıt |
| --- | --- | --- |
| Sunucuyu belirle | `omnitron fleet rollout delivery-recipient <node>` | Sabitlenmiş yönetimsel kayıt. Bu işlem düğümle iletişime geçmeden denetleyici kaydını okur. |
| Alıcı arşivini kabul et | `omnitron fleet rollout import-receiver-catalog <directory>` | Orijinal arşivin yerel katalog incelemesi ve bağımsız kalifikasyon kanıtı. |
| Alıcıyı bağla | `omnitron fleet rollout import-receiver <binding>` | Seçilen alıcı için yerel gelen kutusu kimliği ve manifest. |
| Alıcıyı kur | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` bir özet (digest) döndürür. `install` ve `inspect` bu özeti ve orijinal manifesti gerektirir. Kurulum, çalışma zamanı seçimini değiştirmeden bırakır. |
| Bir operatör veya plan içe aktar | `omnitron fleet rollout delivery-import <binding>` | Her teslimat için ayrı bir yerel gelen kutusu ve manifest. |
| Girdileri teslim et | `omnitron fleet rollout delivery <operation> <inboxId>` | `review` adımından gelen alıcı özetini saklayın. Bunu `operator` veya `plan` için ve sonraki `inbox-status` veya `inspect` işlemleri için kullanın. |
| Geçişi incele | `omnitron fleet rollout system-transition prepare <inboxId>` | **Plan** gelen kutusunu, manifestini, alıcı incelemesini ve yerel seçim revizyonunu kullanın. Onaylamadan önce döndürülen yığınları (stack), uygulama ve konteyner sayılarını kontrol edin. |

Bunlar komut adlarıdır. Gerekli girdiler için sabitlenmiş CLI'ın `--help` çıktısını kullanın.
Yalnızca geçişin `apply` işlemi incelenmiş geçişi talep edebilir. Hem `apply`
hem de `recover`, `--recipient-review` içindeki alıcı özetine ek olarak `--review` içinde
orijinal hazırlık özetini gerektirir.

**Bir yanıt kaybolursa**, aynı gelen kutusunu koruyun. Alıcı kurulumu için
`receiver inspect` kullanın. Pasif teslimat için `delivery inbox-status` ile
`delivery inspect` çıktılarını karşılaştırın. Bir geçiş için, kurtarma işlemine
geçmeden önce orijinal örnek (instance) ve operatör makbuzlarını (receipt) kontrol edin.
Yeni bir apply isteği göndermek, halihazırda devam eden bir geçişi kesintiye uğratabilir.

### Sunucunun devraldığı nokta {#linux-host-operations}

Alıcı tarafta `omnitron service system-delivery`, dosyaları almadan önce
kayıtlı uç noktayı, hesabı ve fiziksel örneği doğrular.
`omnitron service system-transition`, incelenmiş bir systemd çifti geçişini
denetler. Sunucu tarafındaki mutabakat (reconciliation), kesintiye uğramış bir işlemi
inceleyebilir. Harici değiştirme sonrası ileri başlatma (forward boot), ayrı bir `review-forward`
özeti gerektirir. `omnitron service system-transition-worker`, geçiş mekanizması
tarafından başlatılan gizli bir işçidir (worker). Bunu manuel olarak çağırmayın.

Kalifikasyon girdileri, kabul koşulları ve kurtarma prosedürleri için
[0.4.43 sunucu yükseltme kılavuzuna](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/HOST-UPGRADES.md) bakın.

## Çok bölgeli (multi-region) desenler {#multi-region-patterns}

Her bağımsız bölge için ayrı bir küme kimliği (cluster ID) ve yetki veritabanı kullanın.
Bölgeler arası tek bir kontrol düzlemi, her katılımcının kira süresi (lease budget)
içinde aynı yazılabilir birincil (primary) düğüme ulaşabilmesini gerektirir. Bağımsız
olarak yönetilen düğümler, bir kümeye kaydolmadan filo envanterini ve replikasyonu kullanabilir.

## Bağlantı kaybı ve veritabanı yük devretme (failover) {#connectivity-loss-and-database-failover}

Ağdan izole (partitioned) olmuş bir denetleyici, yenileme başarısız olduğunda veya
yerel son süre geçtiğinde kullanılabilir yetkisini kaybeder. Yetkili birincil veritabanını
okuyamayan bir işçi (worker), yeni bir durdurma (stop) etkisini reddeder. Okunabilir bir
yedek (standby), durdurma yetkisi veremez. Bir veritabanı kurtarma işleminden sonra,
geri yüklenen kira geçmişini alıcılar tarafından kabul edilen epoch'larla karşılaştırın.
Daha eski bir epoch veya aynı epoch'ta çakışan bir incarnation, mutabakat gerektirir.
Kısmi bir işlemi yeniden denemeden önce mevcut uygulama sahiplerini koruyun ve düğüm
makbuzlarını inceleyin.

## İşlemler {#operations}

| Amaç | Komut |
| ---- | ------- |
| Küme durumunu kontrol et | `omnitron cluster status` |
| Mevcut liderliği devret (yönetici) | `omnitron cluster step-down` |
| Bir düğüm kaydet | `omnitron node add --name N --host H ...` |
| Tüm düğümleri kontrol et | `omnitron node check` |
| Bir düğümü boşalt (drain) | `omnitron --json` ardından `OmnitronFleet.drainNode` (henüz CLI kısayolu yok) |
| Düğüm bazında bağlantı kontrolü | `omnitron node check <id>` |
| Uyarı teslimat tatbikatı | `omnitron node alert-drill <node> [--reconnect]` |
| İşçi metriklerini mutabık kıl | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Filo durumu | `omnitron fleet status` |
| Filo sağlığı | `omnitron fleet health` |
| Filo metrikleri | `omnitron fleet metrics` |

## Kaçınılması gereken yaklaşımlar (Anti-pattern'ler) {#anti-patterns}

- **Gözlemlenen bir lideri daha sonraki bir etki için yetki olarak kabul etmek.** Veritabanı
  işleminde (transaction) veya uzak alıcıda güncel bir epoch zorunlu kılın.
- **Aynı koordinasyon ad alanındaki (namespace) denetleyiciler için bağımsız veritabanları kullanmak.** Tüm
  adaylar, kurtarma sırasında epoch'ları koruyan tek bir yazılabilir yetki kaynağı kullanmalıdır.
- **Eski eşler arası (peer) oylamayı PostgreSQL kiralarıyla (lease) karıştırmak.** Koordineli
  işleri kabul etmeden önce tüm etkin katılımcıları incelenmiş bir plan üzerinden geçirin.
- **Süresi dolmuş kira satırlarını silmek.** Bu, fencing epoch'larını sıfırlar; geçmişi
  silmeden sahipliği serbest bırakın.
- **Sınırsız havuz/kilit beklemeleri.** Sonlu havuz edinme zaman aşımları yapılandırın;
  kira işlemleri SQL ifadelerini ve kilit beklemelerini zaten sınırlar.
- **`OmnitronSync` servisini düşük gecikmeli RPC olarak görmek.** Bu, nominal
  15 saniyelik master çekme döngüsüne sahip bir toplu (batch) replikasyondur. Gerçek zamanlı
  daemon'lar arası koordinasyon için ilgili servise doğrudan RPC kullanın.
- **Bir slave düğümün `data/daemon-state.db` dosyasını düzenleyip yayılmasını beklemek.**
  Slave düğümler master yapılandırmasının alt akışındadır (downstream). Düzenlemeler
  bir sonraki senkronizasyonda üzerine yazılır.

## Ayrıca bakınız {#see-also}

- [Mimari](./architecture.md#cluster-subsystem) — kümenin yerleştiği yer
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Servis referansı](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — küme yapılandırma alanları
