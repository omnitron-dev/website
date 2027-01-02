---
sidebar_position: 6
id: "tr/omnitron/services-reference"
slug: "/tr/docs/omnitron/services-reference"
title: "Hizmetler referansı"
description: "Daemon tarafından sunulan tüm RPC hizmetleri — adlar, yöntemler, roller."
locale: "tr"
canonicalId: "omnitron/services-reference"
canonicalSha256: "1d214e0941c95b19"
---

# Hizmetler referansı {#services-reference}

Aşağıdaki [dizinlenmiş kaynak](../reference/api-index.mdx) için hizmet kimliğini ve herkese açık yöntem sayısını inceleyin. Roller, aktarım kısıtlamaları ve etkinleştirilmiş modüller, bir istemcinin hangi çağrıları yapabileceğini belirler. Yerel bir yönetici ile kayıtlı bir eş, bir akış aktarımını incelemek için farklı hizmetler kullanır. [Daemon kimlik doğrulaması](./daemon.md#auth-flow)

Bu sayfayı, örnek yolu ayrı olarak edindiğiniz Omni kaynak kod diziniyle değiştirerek web sitesi deposunun kök dizininden yeniden doğrulayın:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Bu kontrol, daemon'dan ve içe aktarılan Titan sağlık hizmetinden her hizmet sınıfını ve kendine ait `@Public` yöntemlerini okur, ardından bunları tabloyla karşılaştırır. [Kaynak kod edinme yönergelerine](../community/contributing.md#work-on-the-documentation) bakın.

## Hızlı dizin {#quick-index}

| Dosya | Hizmet kimliği (Netron) | Yöntemler | Rol kapısı (tipik) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | kontrol düzlemi okuma (durum); yerel Unix yöneticisi (kontrol adresi ve Console yayını) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (etkin izinler) + admin (hesaplar) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + canlı insan oturumu / güvenilir yerel CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (okuma + kendi okundu bilgileri) + operator (değişiklik) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | karma (5 `allowAnonymous` değil, 5 allowAnonymous; 2 kimlik doğrulamalı) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (okuma) + admin (değişiklik) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (geçmiş) + operator (dağıtım/geri alma) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (subscribe, unsubscribe, stats) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Viewer okumaları, operatör envanter ve yerleştirme bekletmeleri (`drainNode`/`resumeNode`), yönetici çevrimdışı serbest bırakma |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operatörler grafikleri önizler ve oda önerileri gönderir. Yöneticiler etkinleştirmeleri, teslimatları ve okundu bilgilerini yönetir. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Yönetici hazırlar, davet eder, iptal eder, teslim eder ve alıcı denetleyicinin alındısını kontrol eder. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Eş yoklaması ve alındısı için kayıtlı hizmet kimliği ve aktarım kabulü. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 31 | Viewer envanter ve depolama gözlemleri, operatör kapsayıcı denetimi, kontrol düzlemi depolama kabulü, ret/kurtarma korumaları ve işleme onayları, kısıtlı ana bilgisayar ve ağ geçidi eylemleri |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | günlük sorguları ve istatistikler için viewer, `readLocalLaunchLogs` için `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 59 | Viewer envanteri, operatör paket işlemleri, yönetici onarımı, tatbikatlar, temiz Linux ilk kurulumu, sistem geçişleri, hazırlık yeniden doğrulaması ve Linux kullanıcı-yönetici çifti güncellemeleri |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Her işlem kendi kayıtlı kimliğini, imzasını veya seremoniye özgü kanıtını denetler. [Sahip kurtarma](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + canlı insan oturumu / güvenilir yerel CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Viewer okumaları ve durdurma incelemeleri; operatör yaşam döngüsü, başlatma incelemeleri ve sürüm denetimleri; yönetici kayıtları, ana bilgisayar/geçiş/yerleştirme incelemelerini, yerel ağ geçidi yeniden yüklemelerini, hazırlanmış sürüm geçişlerini, incelenmiş eklemeli PostgreSQL geçişlerini ve makine kimlik bilgisi alıcı protokolünü yönetir |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Viewer envanteri, operatör test önizlemesi, günlükler, derleme ve tasdik, yönetici budama ve geçersiz kılmalar |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Özel yerel Unix soketi üzerinden örnek yöneticisi. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Operatör oda eylemleri, tur kapsamlı araçlar ve yerel olarak bağlı bağdaştırıcılar. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Kontrol düzlemi okumaları, kısıtlı onarım ve yalnızca makinelere yönelik tatbikat işlemleri |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (okuma); operator/admin (veri alımı) |

Küme katılımı denetleyiciler, çalışanlar ve tek başına çalışan daemon'lar üzerinde sunulur:

| Dosya | Hizmet kimliği (Netron) | Yöntemler | Rol kapısı |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | kimlik doğrulamalı okumalar ve yönetici görev devri |

Ayrıca çekirdek denetleyici (supervisor):

| Dosya | Hizmet kimliği | Yöntemler | Rol kapısı |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | karma — bkz. [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Daemon, rol korumalı metrik cephesini sunar ve Titan sağlık hizmetini içe aktarır:

| Dosya | Hizmet kimliği | Yöntemler | Rol kapısı |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Viewer/kontrol düzlemi okumaları (`getStorageStatus` dahil); operatör/kontrol düzlemi `flush`; yönetici `cleanup` ve `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | herkese açık `live` ve `ready`, 5 ayrıntılı yöntem kontrol düzlemi okuma erişimi gerektirir |

`OmnitronMetrics` her yöntem için yetkilendirme gerektirir. Belirli bir daemon'ın kimliği doğrulanmamış bir bağlantıya hangi tanılama yöntemlerini sunduğunu denetlemek için `omnitron doctor` komutunu kullanın. Gözlemlenen yüzeyi `auth.anonymous-surface` olarak raporlar.

## Adlandırma kuralı {#naming-convention}

Çoğu hizmet kimliği, sürüm son eki olmadan `Omnitron<Subsystem>` PascalCase biçimini kullanır. `Health@1.0.0` bunun istisnasıdır ve yeniden adlandırılmayacaktır: Bu kimlik, modülü içe aktaran her uygulama için `@omnitron-dev/titan-health` tarafından bildirilen Netron'un kendi sürümlendirilmiş biçimidir; dolayısıyla değiştirilmesi omnitron'un elinde değildir. Sorgularken son eki dahil ederek sorgulayın.

## `availableServices` neleri listeler {#what-availableservices-lists}

Bir `query_interface` başarısız olduğunda daemon sahip olduğu kimlikleri günlüğe kaydeder. Bu liste bu sayfanın bir **üst kümesidir**: yönetilen uygulamalar kendi hizmetlerini aynı Netron kayıt defterine kaydeder. Bir uygulama, daemon'ın kendi hizmetlerinin yanı sıra `TransformWorker` hizmetini de kaydedebilir. Bu listede bir adın bulunması bunun bir daemon hizmeti olduğunun kanıtı değildir ve bu sayfada yer almaması da bir eksiklik kanıtı değildir.

Hizmetleri Netron'un standart arayüz mekanizması üzerinden sorgulayın:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI ve web uygulaması arka planda tam olarak bunu yapar. Daemon hizmetleri için tiplendirilmiş istemci arayüzleri `@omnitron-dev/omnitron/dto/services` üzerinden yayımlanır (`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`, `IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`, `IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`, `IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`, `IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService` ve diğerleri dahil); özel yerel Unix soketleri üzerindeki özel dahili daemon/guardian IPC hizmetleri (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`, `OmnitronPreservedDataOwner`) herkese açık daemon veri yolunda sunulmaz.

## Servis bazında özet {#per-service-summary}

Her alt bölüm doğrudan çağırabileceğiniz metotları listeler. Tam
parametre ve dönüş tipleri için `src/services/<name>.rpc-service.ts`
dosyasına ve bu dosyanın içe aktardığı `src/shared/dto/` tiplerine başvurun.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Operatör tarafından tanımlanan eşikler için uyarı kuralları ve teslimatı (metriğin
belirli bir değeri aşması, uygulamanın N kez çökmesi vb.).

| Metot | Etki |
| ------ | ------ |
| `getRules()` | Tüm uyarı kuralları |
| `createRule(...)` | Yeni bir kural tanımlar |
| `updateRule({id, expectedRevision?, ...})` | Bir kuralı yamalar (isteğe bağlı `expectedRevision` eşzamanlı düzenlemelere karşı koruma sağlar) |
| `deleteRule({id, expectedRevision?})` | Bir kuralı kaldırır (isteğe bağlı `expectedRevision` içeren `AlertRuleTarget`) |
| `getEvents({ruleId?, status?, limit?})` | Tetiklenen uyarı olayları |
| `acknowledgeAlert({alertId})` | Onaylandı (acknowledged) olarak işaretler (onaylayan kişi kimliği doğrulanmış oturumdan türetilir) |
| `getActiveAlerts({limit?, inboxFor?})` | Şu anda tetiklenen, çözülmemiş uyarılar (kullanıcı bazlı okundu durumunu yansıtmak için `inboxFor` geçin) |
| `markNotificationsRead({inboxFor, ids})` | Kullanıcı bazlı uyarı gelen kutusu okundu bilgilerini kalıcı olarak kaydeder (`viewer`+) |
| `getSummary()` | Toplu sayılar (açık / onaylanmış / çözülmüş) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Kullanıcı kimlik doğrulaması, oturum yönetimi, JWT üretimi.

| Metot | Etki |
| ------ | ------ |
| `signIn(credentials)` | Bir oturum başlatır; JWT + oturum kimliği döndürür |
| `validateToken({token})` | Bir JWT'yi doğrular; claim'leri döndürür |
| `validateSession({sessionId})` | Bir oturum kimliğini doğrular |
| `refreshSession({sessionId})` | Oturum süresini yeniler |
| `signOut({sessionId})` | Oturumu sonlandırır |
| `getActiveSessions()` | Çağıranın kendi etkin oturumlarını listeler |
| `changePassword({oldPassword, newPassword})` | Self-servis parola değişikliği |

`signIn`, `validateToken`, `validateSession`, `refreshSession` ve
`signOut` metotlarının tümü `allowAnonymous` olarak işaretlidir (oturum kimliği / token
kimlik bilgisinin kendisidir). `getActiveSessions` ve `changePassword` ise
`@Public({ auth: true })` kapsamındadır — kimliği doğrulanmış herhangi bir çağıran,
kendi kimliği üzerinde işlem yapabilir (yönetici yetkisi gerektirmez).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Veritabanı yedekleme, geri yükleme ve zamanlama.

| Metot | Etki |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Tek bir veritabanının tek seferlik yedeğini alır |
| `createArtifactBackup({project, stack, kind, bucket?})` | Bir stack'in `storage-objects` (açıkça belirtilen bucket) veya `tor-keys` verisini yakalar |
| `createAllBackups(...)` | Kayıtlı tüm veritabanlarını yedekler |
| `createFullBackup(...)` | Veritabanı dışı durumu da içeren tam yedek alır |
| `listBackups({database?})` | Kullanılabilir yedekleri listeler |
| `restoreBackup({backupId, operationId?})` | Bir yedekten geri yükleme yapar |
| `deleteBackup({backupId})` | Bir yedek dosyasını siler |
| `setSchedule({database, cron})` | Yinelenen yedeklemeleri yapılandırır |
| `getSchedule({database})` | Mevcut zamanlamayı okur |
| `listSchedules()` | Yapılandırılmış tüm zamanlamalar |
| `getBackupStatus()` | Etkin veritabanı aktarım bütçesi, zamanlama sonuçları, sonraki çalışmalar ve stack kapsamı |
| `removeSchedule({database})` | Bir zamanlamayı kaldırır |
| `listOperations()` | İncelenen bilinmeyen yedekler dahil, bekleyen yedekleme ve geri yükleme makbuzları |
| `getOperation({id})` | Saklanan bir işlem makbuzunu okur veya mevcut değilse `null` döndürür |
| `cancelOperation({id, revision})` | İncelenen tam işlem revizyonunun iptalini ister |
| `reconcileOperation({id, revision})` | Backend sahipliği kaybedildikten sonra saklanan yürütme kanıtlarını inceler; etkiyi asla yeniden yürütmez |
| `acknowledgeUnknownBackup({id, revision, reason})` | Bilinmeyen sonucu ve geri yükleme kısıtlamasını korurken yeni bir yedeklemeye izin veren yönetici kararını kaydeder; 0.4.13 sürümünden itibaren kullanılabilir |

`omnitron backup` komutları tarafından yönlendirilir. Okuma işlemleri (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) `viewer` yetkisi gerektirir;
her değiştirme (mutation) işlemi için `admin` yetkisi gerekir.

Bir işlem kimliği (operation ID) tek bir denemeyi tanımlar;
yeniden kullanılması yedekleme veya geri yüklemeyi tekrar yürütmez. İptal veya mutabakat
öncesinde en güncel makbuzu okuyun: değişmiş bir revizyon reddedilir. İptal işlemi,
tamamlanma durumu doğrulanmadığı sürece `cancelling` veya `unknown` döndürebilir ve bir
geri yükleme tarafından halihazırda uygulanmış veritabanı yazma işlemlerini geri almaz.
Mutabakat, kaydedilen yürütme kaynağını gözlemler; eksik bir süreçten başarı çıkarımı
yapamaz veya doğrulanmamış bir işlemi yeniden oynatamaz. Yönetici incelemesi, kimliği
doğrulanmış aktörü ve tam revizyonu kaydeder; bir arşivi onaylamaz veya bir yürütücüyü
durdurmaz. Çevrimiçi/çevrimdışı kabul ve uyumlu çalışma zamanı gereksinimi için
[bilinmeyen yedek incelemesi](./cli.md#backup-unknown-review) bölümüne bakın.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Eski uygulama bazlı işlem kayıtlarına uyumluluk erişimi.

| Metot | Etki |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Reddeder: release/stack dağıtım iş akışını kullanın |
| `rollback({app, deployedBy?})` | Herhangi bir değişiklik yapmadan önce reddeder; stack iş akışı üzerinden önceki release'i seçin |
| `getHistory({app?, limit?})` | Saklanan eski işlem kayıtları; etiketler artefakt kanıtı değildir |
| `listDeployableApps()` | Boş liste: uygulama bazlı hiçbir artefakt yürütücüsü kurulu değildir |

Geçmiş strateji etiketleri, uygulanmış bir dağıtımın kanıtı olarak değil, kaydedilmiş istekler olarak saklanır.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Docker ve SSH genelinde Omnitron tarafından yönetilen hedeflerin keşfi.

| Metot | Etki |
| ------ | ------ |
| `discoverContainers()` | Yerel Docker'ı tarar |
| `discoverNodes({hosts})` | Verilen host'ları SSH ile tarar |
| `scanAll()` | Birleşik tarama |

`omnitron discover` tarafından kullanılır.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Netron üzerinden süreçler arası olay veri yolu (event bus). Webapp,
canlı arayüz güncellemeleri için buraya abone olur.

| Metot | Etki |
| ------ | ------ |
| `subscribe({channels, ...})` | Bir abone kaydeder; `subscriberId` döndürür |
| `unsubscribe()` | Çağıran bağlantıya ait aboneliği sonlandırır |
| `getStats()` | Abone sayısı |

Her üç metot da `viewer` rolüne izin verir. Yayınlama (publication) daemon içine özgüdür.

Tiplendirilmiş kanal sabitleri ve olay yükleri (payload)
`@omnitron-dev/omnitron/dto/events` modülünden dışa aktarılır (`APP_EVENTS`, `INFRA_EVENTS`,
`ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`,
`NODE_EVENTS`, `DAEMON_EVENTS` — `DAEMON_EVENTS.INBOX_CHANGED` =
`'daemon.inbox_changed'` dahil — `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` =
`'omnitron:event'`, ayrıca `DaemonEvent<T>` ve `EventChannel` tipleri):

```typescript
import {
  APP_EVENTS,
  ALERT_EVENTS,
  DAEMON_EVENT_TASK,
  type DaemonEvent,
  type EventChannel,
} from '@omnitron-dev/omnitron/dto/events';

const channels: EventChannel[] = [
  APP_EVENTS.STARTED,
  APP_EVENTS.CRASHED,
  ALERT_EVENTS.FIRED,
];

function handleDaemonEvent(event: DaemonEvent) {
  if (event.channel === ALERT_EVENTS.FIRED) {
    console.warn(`[${DAEMON_EVENT_TASK}]`, event.data);
  }
}
```

### `OmnitronFleet` — `fleet.rpc-service.ts` {#omnitronfleet--fleetrpc-servicets}

Düğümler arası filo (fleet) işlemleri: düğüm kaydetme, boşaltma (drain), rol atama.

| Metot | Etki |
| ------ | ------ |
| `listNodes()` | Kayıtlı tüm düğümler |
| `getNode({nodeId})` | Tek bir düğümü inceler |
| `getSummary()` | Toplu sağlık / sayılar |
| `registerNode(registration)` | Filoya bir düğüm ekler |
| `removeNode({nodeId})` | Kaldırır |
| `setRole({nodeId, role})` | Bir düğümü yükseltir / düşürür |
| `drainNode({nodeId})` | Uç nokta yerleştirme bekletmesi koyar (`{ success, drainRevision }`); çalışan süreçler ayakta kalır |
| `resumeNode({nodeId, drainRevision})` | Düğümün güncel bir heartbeat'i (`<= 30s`) ve eşleşen `drainRevision` değeri olduğunda yerleştirme bekletmesini kaldırır (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Çevrimdışı bir düğümdeki yerleştirme bekletmesini kaldırır ve düğümü çevrimdışı olarak işaretler (`admin`) |

Okuma işlemleri (`listNodes`, `getNode`, `getSummary`) `viewer` yetkisi gerektirir;
envanter güncellemeleri ve yerleştirme bekletmeleri (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
`operator` gerektirir; `releaseOfflineNode` için `admin` gerekir. Zamanlayıcı (scheduler), yerel canlılık (liveness) bilgisini kendi kaydı üzerine işler.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Etkin sağlık yoklamaları (probes) — isteğe bağlı olarak HTTP / TCP / DB kontrolleri çalıştırır.

| Metot | Etki |
| ------ | ------ |
| `checkApp({appName, port?})` | Tek bir uygulamayı yoklar |
| `checkApps()` | Her uygulamayı yoklar |
| `checkInfrastructure()` | Postgres / Redis vb. bileşenleri yoklar |
| `checkAll()` | Tam platform sağlık raporu |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Sağlanmış (provisioned) altyapı envanteri, konteyner kontrolü ve host sahipliğindeki ingress.

| Metot | Etki |
| ------ | ------ |
| `getState()` | Tam altyapı durumu (konteynerler, ortam değişkenleri, ağlar) |
| `listContainers({owner?}?)` | Yönetilen tüm konteynerler (isteğe bağlı `owner` filtresi) |
| `getConnectionInfo({service, project?, stack?})` | Mantıksal bir servis için çözümlenmiş host / port / kimlik bilgileri |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Tek bir konteynerin günlüklerinin son satırlarını getirir |
| `startContainer({container, expectedContainerId?})` | Yönetilen bir konteyneri başlatır (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Yönetilen bir konteyneri durdurur (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Yönetilen bir konteyneri kaldırır (`ManagedContainerTarget`) |
| `reviewStack` | Mevcut bir stack altyapısını mutabık kılmadan (reconcile etmeden) koruma amaçlı inceler |
| `provisionStack` / `inspectHostServices` | Yürütücü host üzerindeki altyapıyı mutabık kılar veya inceler |
| `observeHostStartup` | Komut satırlarını, günlükleri veya kimlik bilgilerini okumadan seçili host birimlerini yoklar |
| `selectGatewayModule` | Alıcı durağı (recipient stop) altında korunan bir ağ geçidinde incelenmiş Lua modülünü doğrular ve seçer |
| `configureHostIngress` / `getHostIngress` | Ingress sahipliğini yapılandırır veya yapılandırılmış/gözlemlenen durumu okur |
| `checkHostIngress` / `validateHostIngress` | Önerilen değişikliği inceler ve yayınlama girdilerini doğrular |
| `applyHostIngress` / `removeHostIngress` | Bir sahibin ingress'ini nesil (generation) kontrolleriyle yayınlar veya kaldırır |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Beklenen nesil bilgisini kullanarak bir sahibi geri yükler veya bir devralmayı (takeover) geri alır |
| `recoverHostIngress` | Kesintiye uğramış bir ingress yayınlamasını kurtarır |
| `observeStorage` / `storageActivity` | Yerel depolama boşluklarını, bağlama (mount) sınırlarını (`readyDecline?`, `commitReceipts?`) ve etkin/duraklatılmış depolama toplu iş rezervasyonlarını okur (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `guardStorageDecline` / `guardStorageRecovery` / `readStorageRecovery` / `reserveStorage` / `submitStorage` / `settleStorage` / `acknowledgeStorageCommit` | Sınırlı denetleyici depolama toplu iş biletleri (`CONTROL_PLANE_ROLES`) için inceleme yapar, onaylanmamış reddetmeleri veya münhasır kurtarma oturumlarını korur, rezerve eder, gönderir, mutabık kılar (settle) ve saklanan commit makbuzlarını onaylar; `storageStatus(scope)` isteğe bağlı `declineId`, `headroom`, `commitKey` ve `commitSuccessor` (`StorageStatusRequest`) parametrelerini kabul eder ve `headroom`, `declineCheck`, `declineGuard`, `lastDeclineGuard`, `declineAfterMs`, `recoveryPermitDigest`, `recoveryAcquiredMs`, `outstandingRetainCommit` ve `commitReceipt` değerlerini döndürür; `guardStorageDecline` eski bir denetleyicinin onaylanmamış bir reddetmeden sonra ikinci bir yazma işlemini kabul etmesini engeller; `guardStorageRecovery` / `readStorageRecovery` kapsam başına tek bir halef kurtarma oturumu atar ve serbest bırakır; `acknowledgeStorageCommit` yerel onaydan sonra saklanan bir `retainCommit: true` mutabakat yuvasını serbest bırakır; `observedSettlement: true`, `jobVersion` / `withdrawalDigest` bağlamasını (`outstandingVersionDigest`, `outstandingTopology`, `declined`, `recovered`), yazma sonrası güncel `settleStorage({ ticket, outcome, snapshot?, recovery? })` çağrısını ve `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })` aracılığıyla sahipsiz geri çekmeyi destekler |

`viewer` rolündekiler envanteri ve günlükleri okuyabilir. Konteyner başlatma, durdurma ve kaldırma
işlemleri operatör veya yönetici yetkisi gerektirir. Bağlantı ayrıntıları, sağlama (provisioning), host
incelemesi ve ağ geçidi seçimi operatörlere, yöneticilere ve kimliği doğrulanmış makinelere izin verir.
Ingress yapılandırması, devralma geri alımı (takeover rollback) ve kurtarma işlemleri `admin`
veya `service_role` gerektirir. Bir servis kimlik bilgisi yalnızca kendisine izin verilen metotlara erişim sağlar.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes entegrasyonu.

| Yöntem | Etki |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Pod'ları listeler |
| `getPod({name, namespace?})` | Tek bir pod getirir |
| `deletePod({name, namespace?})` | Pod'u siler |
| `getPodLogs({name, namespace?, tail?})` | Son logları getirir |
| `listDeployments({namespace?})` | Deployment'ları listeler |
| `scaleDeployment({name, replicas, namespace?})` | Ölçeklendirir |
| `restartDeployment({name, namespace?})` | Sıralı yeniden başlatma (rolling restart) |
| `listServices({namespace?})` | Servisleri listeler |
| `execInPod({pod, command, namespace?})` | Pod içinde komut çalıştırır |

`omnitron k8s ...` tarafından sürülür. Her yöntem `admin` yetkisi gerektirir.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Log sorgulama + akışı.

| Yöntem | Etki |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Logları filtreler |
| `getLogStats()` | Uygulama başına log boyutu + döndürme (rotation) istatistikleri |
| `getIngestionStats()` | Alınan / düşürülen toplamlar ve tampon derinliği |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | En eskiden yeniye son `tail` kayıtları (varsayılan 100) |
| `readLocalLaunchLogs({handles, ...})` | Onaylanmış tanıtıcılar (handles) ve başlatma penceresi için alıcıya yerel `logs` veritabanı satırlarını (`nodeId IS NULL`) sayfalar (`service_role`) |

`omnitron logs`, `queryLogs` veya `streamLogs` yöntemini çağırır. Tam metin
filtresinin `grep` değil `search` olduğuna ve `streamLogs` yönteminin bir
yoklama (poll) olduğuna dikkat edin; şu ana kadar olan bir sayfa döndürür,
açık bir abonelik tutmaz.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Kayıtlı bir makineyi kontrol etmek, sağlık geçmişini incelemek veya yazılımını yönetmek için `OmnitronNodes` kullanın. İşlem sırası için [Linux dağıtımı ve kurtarma](./cluster.md#linux-system-delivery) bölümüne bakın.

| Yöntem kategorisi | Yöntemler |
| --------------- | ------- |
| Envanter | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Kontroller | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Geçmiş | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Çeşitli | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Uzak arka plan servisi (daemon) | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Ağ (mesh) ve telemetri | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Geçmiş onarımı (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Paket (bundle) işlemleri | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Uyarı iletim tatbikatı](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Pasif aşama kurtarma | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| İlk Linux kurulumu (admin) | `installInitialNode({nodeId, id})`, `getInitialNodeInstall({nodeId})` (`InitialNodeInstall`; temiz bir denetleyici derlemesi gerektirir ve `node.initial.<phase>` denetim kaydını oluşturur) |
| Sistem dağıtımı ve etkinleştirme | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `completeSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `sealSystemPreparation`, `revalidateSystemPreparation`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| Kullanıcı yöneticisi çifti güncellemeleri (admin) | `inspectUserEnrollment`, `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| Yükseltmeler | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Yönetilen arka uç dağıtımı (rollout) | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` (`KernelRolloutTarget` üzerinde `preflightSelectionRevision` alanını sunar) |

Web uygulamasının yeşil/sarı/kırmızı erişilebilirlik çubuklarını çizmek için
kullandığı çalışma süresi çubuğu (uptime-bar) mekanizmasını içerir.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Console, CLI ve yerel MCP tarafından paylaşılan Xec ve kabuk otomasyonu. Omnitron 0.4.13 sürümünden itibaren `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` ve çağıran tarafından oluşturulan kararlı çalıştırma kimlikleri tek bir kalıcı yürütme sözleşmesini paylaşır. Tüm yöntemler `admin` yetkisi gerektirir; insan oturumu servis sınırında yeniden doğrulanır. Mutasyonlar etkili olmadan önce bir denetim amacı (audit intent) kaydetmelidir.

| Yöntem | Etki |
| ------ | ------ |
| `createPipeline(definition)` | Bir pipeline tanımlar |
| `updatePipeline({id, definition, expectedRevision})` | İncelenen tanımı kimliğini ve çalıştırma geçmişini koruyarak koşullu olarak değiştirir |
| `getPipeline({id, workspace?})` | Tek bir pipeline'ı, revizyonunu ve koşullu güncelleme yeteneğini okur |
| `listPipelines(query?)` | Kayıtlı tanımları listeler (isteğe bağlı sayfalama/filtre sorgusu) |
| `listWorkspace({project, stack?, limit?})` | Seçili çalışma alanı için tanımları ve geçmiş çalıştırma özetlerini döndürür. Tanımlar geçerli hedeflerini, çalıştırmalar ise kabul sırasında kaydedilen hedefleri kullanır. |
| `deletePipeline({id})` | Bir pipeline'ı kaldırır |
| `prepareRun({runId, id, expectedRevision, params?})` | Kararlı bir isteği yürütmeden kalıcı olarak kaydeder |
| `startRun({runId, expectedDigest, params?})` | İncelenen isteği bir kez üstlenir veya mevcut makbuzunu (receipt) kurtarır |
| `resumeRun({runId, expectedDigest, params?})` | Tamamlanan işi koruyarak ve belirsiz etkileri engelleyerek incelenen kontrol noktasından (checkpoint) devam eder |
| `reconcileRun({runId})` | Gönderim yapmadan uzak başlatma makbuzlarını inceler; hedef yakınsamasını veya bilinmeyen sonucu korur |
| `executePipeline({runId, id, expectedRevision, params?})` | Aynı kararlı çalıştırma kimliği sözleşmesi üzerinden hazırlar ve başlatır |
| `cancelRun({runId})` | İptal ister ve sahip olunan yürütmeyi bekleyerek `{ success, status?, unconfirmed? }` döndürür |
| `getRunStatus({runId})` | Sınırlı adım başı çıktı, `remoteOutcome?: 'completed' \| 'unconfirmed'` ve tanılamalarla tek bir çalıştırmayı getirir |
| `listRuns({pipelineId?, limit?})` | Sınırlı geçmiş özetleri; adım çıktısını ve parametreleri hariç tutar |
| `inspectPhysicalRestore({project, stack, ...})` | Fiziksel bir PostgreSQL geri yükleme provasını ve kaydedilen kanıtlarını inceler |

Yürütme sınırları, revizyon incelemesi, iptal ve hata kurtarma için [Xec otomasyonu](./automation.md) bölümüne bakın. Bir `kind: "release"` adımı bir `PipelineReleaseTarget` taşır: kayıtlı proje, stack, uygulama, üretici yapıt (artifact) kimliği ve pakete göre derlenmiş giriş noktası. Çalıştırılabilir dosyayı doğrulanmış yerleşik sahip (resident owner) sağlar. Deneme başına `PipelineReleaseExecution` kayıtları, gözlemlenen kurulum ve sahip kanıtlarını kayıtlı tanımdan ayrı tutar. Bkz. [sabitlenmiş sürüm adımları](./automation.md#execute-a-pinned-release). Bir alt süreç, güvenilmeyen ajan kodu için bir yalıtım ortamı (sandbox) değildir.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` yalnızca `admin` rolüne açıktır: sınırlandırılmış alt süreçlerde bootstrap bildirimlerini yakalar ve son başarılı anlık görüntüyü kalıcı olarak saklar. Başarısızlık durumunda önceki üst veriyi koruyarak `refreshed` ve uygulama bazlı `failures` değerlerini döndürür. `viewer` rolündeki `getTopology` ve `getTopologyWorkspace`, bootstrap kodunu içe aktarmadan bildirim kaynağını, yakalama zamanını ve kapsama uyarılarını raporlar. Bkz. [bildirim kapsamı](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` açık bir `viewer` işlemidir. Saklanan arşiv karmalarını (hash) ve bayt sayılarını sürüm kataloğuyla karşılaştırır, değiştirilmiş kurulu giriş noktalarını ve framework derleme üst verilerini raporlar ve hiçbir zaman başlatma makbuzu oluşturmaz. Düğüm tarafındaki karşılığı olan `OmnitronDaemon.inspectInstalledArtifacts({ names })`, kanonik sahip envanter anahtarlarını kabul eder ve insan okuyuculara ek olarak kimliği doğrulanmış küme servis kimliklerine de izin verir. Her ikisi de salt okunurdur, sınırlandırılmıştır ve durum yoklamalarında (status polling) yer almaz. Bkz. [sürüm kanıtları](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` bir `viewer` işlemidir. Sağlama (provisioning) yapmadan veya uygulama bootstrap'lerini içe aktarmadan zaman damgalı ön koşul kontrollerini, planlanan değişiklikleri ve açıkça doğrulanmamış kapsamı döndürür. İçe aktarılan yapılandırma adları Başlat (`Start`) ile aynı çalışma zamanı kapsamına çözümlenir; rapor herkese açık proje ve yığın adlarını korur. Eşzamanlı okuyucular devam eden (in-flight) tek bir incelemeyi paylaşır. Bkz. [başlatma öncesi hazırlık](./console.md#stacks).

Proje ve yığın kayıt defteri sürüm kontrollerini, hesap işlemlerini, altyapı sahipliğini ve düğüm bazlı yaşam döngüsü makbuzlarını sunar.

| Yöntem kategorisi | Yöntemler |
| ----------------- | --------- |
| Projeler | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Proje uygulamaları ve topoloji | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Hedef çalışma alanı | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Yığın envanteri | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Yaşam döngüsü | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Altyapı sahipliği | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Ana makine yapılandırması | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Yığın hesapları | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Alıcı durdurma ve sürdürme | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Alıcı yönlendirme ve devretme | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Yerleştirme | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Sürüm hazırlama | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Geçiş ve kurtarma | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Dağıtım | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` ve `migrateRelease` (yalnızca `admin`), hazırlanmış yerel sürüm geçişlerini program bazlı defterlerle (ledger) korunan PostgreSQL bağlamalarına karşı inceler ve çalıştırır (`reviewStackMigrations`/`migrateStack`/`getStackMigration` tarafından reddedilir). `dispatchReviewedRelease` (yalnızca `admin`), sürdürülebilir sürüm dağıtımı için tek kullanımlık denetleyici deneme sayaçları bağlar; `checkRelease`/`deployReviewedRelease`, `infrastructure: 'preserve'` altında `applicationChange` (`{ add }` veya `{ returnOf }`) kabul eder ve `stackMaintenance` ek olarak `userHold` ile gözden geçirilmiş kullanıcı çifti bakım eylemlerini (`'review' | 'hold' | 'verify' | 'release'`) destekler (`UserMaintenanceReceipt` ve `holdReview` döndürür).

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
yalnızca `admin` rolüne açıktır. `review` olmadan, bağlı çalışma kopyası (checkout) ve
korunan konteynere karşı iki farklı 40 karakterli Git commit'i arasındaki tek bir `lua/*.lua`
değişikliği için yerel çalışma ağacı ağ geçidi yeniden yüklemesini önizler
(`operation: 'reload'` veya `'adopt'`). `retainedStop` (devre dışı bırakılmış yerel
bir yığındaki mevcut tamamlanmış `--keep-infrastructure` durdurma işleminin küçük harfli
v4 UUID'si) geçirildiğinde, uygulamaları başlatmadan soğuk bir çalışma kopyası ağ
geçidini inceler (`savedStart: null`, `launch: 'separate-review-required'`).
Döndürülen 64 karakterli SHA-256 `review` özetinin geçirilmesi tam olarak bu geçişi
uygular ve yerel yolları, dosya içeriklerini veya işçi gözlemlerini kaydetmeden
`project.infrastructure.reload-gateway` denetim kaydını (varsa `retainedStop` dahil)
oluşturur.

`reviewGatewayPreparation` ve `retryPublishedApplications` (her ikisi de yalnızca `admin`),
reddedilen bir doğrudan ağ geçidi yüklemesinden sonra gözden geçirilmiş kurtarmayı koordine
eder. `reviewGatewayPreparation`, bir ana makine kiralaması (host lease) altında hem kurulu
uygulama ağaçlarını, doğrudan seçiciyi, hizmet veren nesli hem de ret kanıtını doğrular
ve `{ gatewayReview }` döndürür. `gatewayReview` değerinin `retryPublishedApplications`
yöntemine geçirilmesi, uygulamaları yeniden yüklemeden, seçiciyi değiştirmeden veya ağ
geçidini yeniden başlatmadan yalnızca statik dosyalar için tek bir yeniden deneme gerçekleştirir.

`updateProject({ name, path })`, proje adını, kayıt geçmişini, etkin yığın ayarlarını ve
çalışma alanı ad alanını koruyarak kayıtlı konumu değiştirir. Dizin taban adı bir
yeniden adlandırma isteği değildir. Bir projeyi başka bir sürüm dizinine taşımadan önce
çalışan/başlatılan yığınları durdurun. Yapılandırma, bir sonraki başlatmada yeni yoldan
yeniden yüklenir. Reddedilen bir yol kaydı değiştirmeden bırakır. Güncellemeler için
değişmez (immutable) bir sürüm dizini kullanın; aksi takdirde değişebilir bir `current`
sembolik bağlantısı, süreç tanımları ile kurulu paket kimliklerinin uyuşmamasına neden olabilir.

Roller: tüm okuma işlemleri (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) `viewer` rolünü gerektirir;
`startStack`, `stopStack` ve `resumeInstalledStack` işlemleri `operator` rolünü; proje CRUD
işlemleri (`addProject`, `updateProject`, `removeProject`) ve yığın CRUD işlemleri
(`createStack`, `deleteStack`) `admin` rolünü gerektirir. Hedef mutasyonları
(`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) da `admin` gerektirir.
Bunlar çalıştırılabilir dağıtım yapılandırmasını değil, hedef niyetini kalıcı olarak
saklar. Bkz. [çalışma alanı sözleşmesi](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` ve
`stopStack({ project, stack, review?, keepInfrastructure? })` aynı katı mantıksal (boolean)
modu paylaşır. Belirtilmezse veya `false` olursa, uygulamalar durdurulduktan sonra yığının
konteynerleri kaldırılır; `true` olursa konteynerler ve sahiplikleri korunur. Dizeler,
sayılar ve `null` geçersizdir. Mod; inceleme özetinin, düğüm planının ve imzalı küme
izninin bir parçasıdır; değiştirilmesi incelemeyi geçersiz kılar. Onaylanmış bir koruma
makbuzu `keepInfrastructure: true`, `keptContainers` ve boş bir `removedContainers`
listesi kaydeder. Herkese açık `stopOperation.keepInfrastructure` alanı, seçilen modu
sayfa ve arka uç yeniden yüklemeleri boyunca taşır. Koruma, tıpkı tam durdurma gibi sürüm
seçimini muhafaza eder ancak otomatik uygulama başlatmayı devre dışı bırakır. Yalnızca
yöneticiye özel bir yürütme yolu eklemez veya bir `viewer` rolüne değişiklik yapma izni
vermez.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Şifreli gizli bilgi (secret) CRUD işlemleri.

| Yöntem | Etki |
| ------ | ---- |
| `get({key})` | Şifresini çöz ve oku |
| `set({key, value})` | Şifrele ve sakla |
| `delete({key})` | Kaldır |
| `list()` | Anahtarları listele (değerler gizli) |
| `generate({key, bytes?, encoding?})` | Düz metnini döndürmeden rastgele bir gizli bilgi oluştur ve sakla |
| `copy({from, to})` | Düz metnini açığa çıkarmadan kasa anahtarları arasında gizli bilgi kopyala |

Her zaman `admin` rolüyle sınırlandırılmıştır.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Daemon'lar arası durum senkronizasyonu (servisler arası, küme modunda kullanılır).

| Yöntem | Etki |
| ------ | ---- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Bekleyen senkronizasyon verilerini çek |
| `issueAlertDrill()` | Kimliği doğrulanmış denetleyici için işçi üzerinde işaretli bir test olayı kuyruğa al |
| `inspectAlertDrill(ticket)` | Orijinal bilet için işçi kanıtını oku. Her iki tatbikat yöntemi de `service_role` gerektirir. |
| `ackDrained({ids, receipt?})` | Çağıranın kalıcı olarak aldığı veriyi onayla |
| `getSyncStatus()` | Mevcut senkronizasyon durumu |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Saklanan geçmiş metriklerden sınırlandırılmış bir sayfa oku; `admin` veya servis kimliği |
| `acknowledgeReconciliation({proofs})` | Saklanan kanıtları yüke bağlı veritabanı kanıtlarıyla mutabık kıl (yalnızca servis kimliği) |

`drainBuffer` ve `readUnverifiedMetrics` yöntemleri yöneticileri ve kimliği doğrulanmış makineleri kabul eder. Boşaltılan bir toplu işi yalnızca `service_role` onaylayabilir veya geçmiş kanıtları mutabık kılabilir. Yöneticiler denetleyici üzerindeki `OmnitronNodes.reconcileNodeMetrics` aracılığıyla kayıtları inceler ve onarır. Varsayılan davranış incelemedir. Onarım için `restore: true` geçirin. Denetleyici her toplu işi kimliği doğrulanmış düğüm bağlantısına bağlar. Tüm Console okuma rolleri ve kimliği doğrulanmış makine `getSyncStatus` yöntemini çağırabilir.

Üretim replikasyonu, her bir slave düğümden `drainBuffer` toplu işlerini çekmek için
master düğümün kimliği doğrulanmış mesh bağlantısını kullanır. Master, `ackDrained`
çağrısı yapmadan önce toplu işi alır (ingest); bekleyen girdiler onaylanana kadar
yeniden denenmek üzere kullanılabilir kalır. Reddedilen girdiler beklemeye devam eder.
Kalıcı olarak atılan girdiler hata olarak günlüğe kaydedilir ve açıkça onaylanır.

Replikasyonu tanılarken bekleyen girdileri, son onayı, düğüm erişilebilirliğini ve
mesh günlüklerini inceleyin. Kullanılamayan bir okuma değeri boş bir birikim
(backlog) değil, bilinmeyen bir durumdur.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Ana makine envanteri.

| Yöntem | Etki |
| ------ | ---- |
| `getSnapshot({ fresh?, section? }?)` | Ana makine CPU, bellek, bağlama noktaları (mounts), harici arayüzler, konteynerler ve çalışan daemon. Önbelleğe alınmış anlık görüntü eskidiğinde taze bir okuma ortak bir toplamayı bekler; hafif bir `DiskSnapshot` için `{ fresh: true, section: 'disks' }` geçirin. |

Web uygulaması bunu ana makine bilgi kartı (host-info card) için kullanır.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Yöntem | Rol | Etki |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Master üzerindeki yetkili okuyucular ve makine eşleri için aktarım (relay) istatistikleri |
| `previewReset({ scope })` | `admin` | Etkilenen tablo boyutlarını önizle (`TelemetryResetPreview`) ve 2 dakika geçerli tek kullanımlık bir inceleme UUID'si üret |
| `resetHistory({ scope, review })` | `admin` | Bağlı incelemeyi doğrula, seçili tabloları temizle (truncate) ve `telemetry.reset` denetim makbuzunu tek bir işlemde (transaction) kalıcı hale getir (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Kaybolan bir onay yanıtının ardından işlenmiş `TelemetryResetResult` kaydını (veya `null`) sorgula |

Worker'lar, günlük (log) ve metrik replikasyonu için kimliği doğrulanmış
`OmnitronSync` protokolünü kullanır; bir controller işlenen verileri onaylar (bkz.
[replikasyon kanıtı](./cluster.md)).

Sıfırlama işlemleri, denetim depolaması etkinleştirilmiş bir PostgreSQL controller'ı
gerektirir (worker/slave düğümler ve yalnızca SQLite kullanan daemon'lar bunları
reddeder). Her inceleme çağıranın `userId`, `sessionId`, `scope`
(`'metrics' | 'logs' | 'both'`) ve veritabanı/tablo kimliğine (`oid` ve
`pg_relation_filenode`) bağlanır, 120 saniye sonra geçerliliğini yitirir ve
veritabanı yürütmesi başlamadan önce tüketilir.

Paylaşılan DTO'lar ve çalışma zamanı tip koruyucuları (type guards)
`@omnitron-dev/omnitron/dto/services` üzerinden dışa aktarılır:
`ITelemetryResetService`, `TelemetryResetScope`, `TelemetryResetKind`,
`TelemetryResetPreview`, `TelemetryResetResult`, `telemetryResetKinds`,
`isTelemetryResetScope`, `isTelemetryReview`, `isTelemetryResetPreview` ve
`isTelemetryResetResult`. Bkz.
[`omnitron telemetry reset`](./cli.md#telemetry-reset) ve
[Telemetri geçmişini sıfırlama](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Controller'lar, worker'lar ve tek başına çalışan (standalone) daemon'lar katılımlarını bildirir. Kayıtlı bir controller ek olarak PostgreSQL kira (lease) bilgisini de bildirir.

| Yöntem | Etki |
| --- | --- |
| `getClusterState()` | Yetki, neden, kalıcı epoch, kira güncelliği, gözlemlenen lider ve eş (peer) sayısı |
| `stepDown()` | Yerel olarak yetkiyi düşür ve bu controller'ın epoch'unu serbest bırak |
| `isLeader()` | Bu düğümün doğrulanmış güncel bir kiraya (lease) sahip olup olmadığı |

Tüm okuma işlemleri viewer/operator/admin rolünü veya bir kontrol düzlemi
(control-plane) servis kimliğini gerektirir. Yetki düşürme (step-down) işlemi
yönetici (admin) yetkisi gerektirir. Eski anonim oylama ve heartbeat yöntemleri
kaldırılmıştır. Bir kira gözlemi uzak etkiler için bir bariyer (fence) değildir;
bkz. [küme koordinasyonu](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Dağıtık iz (trace) toplama ve sorgulama.

| Yöntem | Etki |
| ------ | ---- |
| `ingestSpan(span)` | Tek bir span gönder |
| `ingestBatch({spans})` | Birden fazla span gönder |
| `getTrace({traceId})` | Tek bir izi (trace) getir |
| `queryTraces(filter)` | Servis / işlem / süre / etiketler / zaman aralığına göre filtrele |
| `getServiceMap()` | Türetilmiş servis çağrı topolojisi |

## Yetki rolleri özeti {#auth-role-recap}

| Rol         | Üyeler                             | Tipik yetkinlik |
| ----------- | ---------------------------------- | --------------- |
| `viewer`    | `viewer`, `operator`, `admin`      | Salt okunur inceleme |
| `operator`  | `operator`, `admin`                | Yaşam döngüsü ve ölçeklendirme |
| `admin`     | yalnızca `admin`                   | İsteğe bağlı yürütme, otomasyon, SSH, kapatma, gizli anahtarlar (secrets), rol değişiklikleri |
| anonim      | soket erişimi olan herkes          | `ping` ve herkese açık oturum açma/oturum uç noktaları |

Aynı servis üzerindeki yöntemler farklı roller gerektirebilir:
- `OmnitronAuth.signIn` anonimdir;
  `OmnitronAuth.getActiveSessions` ise kimliği doğrulanmış herhangi bir
  çağırıcıyı gerektirir (`@Public({ auth: true })`) ve çağırıcının kendi kimliği
  üzerinde çalışır — yönetici yetkisi gerektirmez.
- `OmnitronProject.listProjects` `viewer`;
  `OmnitronProject.startStack` `operator`; `OmnitronProject.deleteStack`
  ise `admin` yetkisi gerektirir.

## Kodunuzdan bir servisi sorgulama {#querying-a-service-from-your-code}

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';
import type {
  IProjectRpcService,
  IOmnitronDeployService,
} from '@omnitron-dev/omnitron/dto/services';

// `Netron` takes a logger — pass your application's, or
// `createNullLogger()` to discard Netron's own output. `create` also
// starts it, which `connect` requires.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('unix://~/.omnitron/daemon.sock');

const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();

const deploy = await peer.queryInterface<IOmnitronDeployService>('OmnitronDeploy');
const legacyOperations = await deploy.getHistory({ app: 'sample/test/api', limit: 20 });
```

Aynı kod, URL değiştirilerek (`tcp://server:9700`) uzak bir daemon'a karşı da
çalışır. `@omnitron-dev/omnitron/dto/services` ayrıca
`isLostRpcAcknowledgement` (belirsiz aktarım kaybını onaylanmış RPC reddinden
ayırt eder), `LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`,
`readSystemSnapshot`, `runtimeRoleVersions`, `defaultProjectStarterNeeds`,
`isProjectStarterNeeds` ve `projectStarterOptions` dahil olmak üzere paylaşılan
kontrol düzlemi yardımcılarını da dışa aktarır.

### Yalnızca istek odaklı önyükleme bildirimleri — `defineRequestOnly` {#define-request-only}

Mühürlü bir önyükleme (bootstrap) yapısının, yan etkili arka plan görevlerini
açık doğrulamaya kadar ertelerken kaydırılmış bir port ofseti üzerinden istek
kabul etmesi gerektiğinde, tanımını `@omnitron-dev/omnitron` üzerinden
`defineRequestOnly(input, spec)` (`RequestOnlyDefinition`, `RequestOnlySpec`)
ile dışa aktarın. Bu işlem, dinleyici portu veya dışa açık topolojisi olmayan
yalnızca arka plan modüllerini filtreler, `spec.portOffset` değerini uygular ve
yaşam döngüsü kancalarını (lifecycle hooks) mühürleyerek üstveri okuyucularının
ve sıradan süreç sahiplerinin ertelenmiş worker'ları yanlışlıkla başlatmasını
engeller.

## Kaçınılması gereken pratikler {#anti-patterns}

- **Herkese açık TCP düzlemi üzerinden RBAC olmadan durum değiştiren yöntemleri
  çağırmak.** Operatör düzeyindeki yöntemler uygulama durumunu değiştirir —
  yalnızca uygun kimlik doğrulamanın arkasında dışa açın.
- **RPC üzerinden uzun süren çağrılar yapmak.** Bazı yöntemler (dağıtım, yedek
  geri yükleme) dakikalarca sürebilir — uzun süre açık tutulan bir RPC yerine
  başlat-ve-izle (fire-and-forget; çalıştırmayı başlat, durumu sorgula)
  kalıplarını tercih edin.
- **Daemon'a kimliği doğrulanmamış telemetri göndermek.** Yönetilen worker'lar replikasyon kayıtlarını kendi giden kutularında (outbox) tutar. İletimi, kayıtlı düğüm ve kalıcılık makbuzları üzerinden izleyin.
- **`OmnitronSync` protokolünü herkese açık bir API olarak görmek.** Bu,
  daemon'lar arası iç iletişim altyapısıdır. Yapısı sürümler arasında önceden
  bildirilmeden değişebilir.

## Sürüm ve denetim servisleri {#release-and-audit-services}

`OmnitronRelease`; `preflight`, `list`, `get`, `getLog`, `builds`, `getBuild`,
`previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` ve
`deployments` yöntemlerini sunar. Operatörler, bir derleme (build) başlatmadan
önce istenen proje revizyonundaki test seçimini incelemek için `previewTests`
yöntemini kullanabilir; hem `projectCommit` hem de `testBase`, küçük harfli tam
40 karakterlik SHA-1 veya 64 karakterlik SHA-256 Git OID'lerini kabul eder ve
aynı nesne biçimini paylaşmalıdır. `prune` (yalnızca admin), isteğe bağlı bir
`project` kapsamı kabul eder, aktif yığın (stack) seçimlerini
(`selectedRelease`, `launchConfirmation`,
`deploymentOperation.release`/`rollbackRelease` ve worker ya da tüketici
kanıtları) denetim geçmişiyle birlikte korur, eski `apply: true` parametresini
reddeder ve yapıları silmeden önce önizleme tarafından döndürülen 64 karakterlik
onaltılık (hex) `review` özetini gerektirir. Controller'ın varsayılan özel sürüm
deposunda (`OMNITRON_RELEASES_DIR` ayarlı olmadığında ve aktif veya kuyrukta
bekleyen derleme bulunmadığında), onaylanmış uygulama dağıtımları; geri alma
(rollback) hedeflerini, `statics/` ağ geçidi yollarını, manifest kimliğini ve
hazırlık günlüklerini koruyarak (`release.retention.archived` veya
`release.retention.deferred` denetim kayıtlarını düşerek) referans verilmeyen
eski uygulama arşivlerini de otomatik olarak emekliye ayırır. Derleme yürütmesi
ve yapı (artifact) durumu, dağıtım geçmişinden ayrıdır. İş akışı için bkz.
[Sürümler ve doğrulama](./releases.md).

`OmnitronAudit`, her ikisi de yöneticilere kısıtlı olan `available` ve `list`
yöntemlerini sunar. Boş bir sonucu hiçbir işlem yapılmadığının kanıtı olarak
yorumlamadan önce kullanılabilirliği kontrol edin. Denetim izi (audit trail),
kontrol düzlemi değişikliklerini kimin talep ettiğini ve sonuçlarını kaydeder.

## Console yönetimi ve SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. İşlemler, denetim ve yetki iptali için bkz. [Console erişimi](./access.md).

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Sahiplik, ana bilgisayar (host) doğrulaması ve sınırlı ikili G/Ç (binary I/O) için bkz. [SSH çalışma alanı](./terminal.md). Her iki servis de bir master üzerinde kayıtlıdır; uygulama kullanıcı yönetimi API'leri değildirler.

## Ek daemon servis yöntemleri {#additional-daemon-service-methods}

| Servis | Genel yöntemler |
| --- | --- |
| `OmnitronBackend` (3) | `status`, `controlAddress`, `startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, `flush`, `cleanup`, `evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`, `enroll`, `begin`, `getChallenge`, `approve`, `claim`, `acknowledge`, `status`, `cancel` |
| `OmnitronRetainedBindings` (4) | `identity`, `approve`, `apply`, `revoke` |
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submit`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `workspace`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `review`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |


## Dosya çalışma alanı servisleri {#file-workspace-services}

| Dosya | Servis kimliği | Yöntemler | Rol kapısı |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + canlı insan oturumu / güvenilir yerel CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 2 | kimliği doğrulanmış ağ (mesh) servis kimliği |

`OmnitronFiles`, yalnızca master'a özel yönetici API'sidir: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Her çağrı insan yetkisini yeniden doğrular; değişiklikler ve içerik okumaları denetim amacı (audit intent) gerektirir.

`OmnitronFileNode` her düğümde çalışır ve yalnızca kimliği doğrulanmış kontrol düzlemi servis eşleri (`service_role`) için `invoke` (işletim sistemi erişimi, özel hazırlık alanı ve kalıcı yazma makbuzları için v1 tipli dosya protokolü) ve `confirmArchiveRetirement` (onaylanmış sürüm yükseltmesinden sonra emekliye ayrılmış aktarım arşivlerini doğrulayan, yalnızca slave'e özel alıcı bildirimi) yöntemlerini sunar. Bir tarayıcı veya uygulama RPC vekili (proxy) değildir. Bkz. [Dosya çalışma alanı](./files.md).


`OmnitronProject` içindeki alıcı durdurma, devam ettirme, yönlendirme ve devretme (handoff) işlemleri yalnızca kimliği doğrulanmış bir makine kimlik bilgisini kabul eder.
`stopStack` ve `resumeInstalledStack` bu işlemleri bir operatör adına koordine eder.
Düğümler, bir etkiyi uygulamadan önce sahipliği ve kabulü doğrular. Kalıcı
makbuzları, bir aktarım kesintisinden sonra controller için erişilebilir durumdadır.

`OmnitronProject` ayrıca altı yöntem aracılığıyla (`planPreservedMigration`,
`preservedMigrationEnrollment`, `reviewPreservedMigration`,
`applyPreservedMigration`, `preservedMigrationStatus`,
`receivePreservedMigration`) incelenmiş eklemeli (additive) PostgreSQL
geçişlerini (migration) koordine eder; yazıcı bariyerini (writer fencing) ve
kalıcı sonuç depolamasını alıcının bağımsız yerel Unix soketi
`OmnitronPreservedDataOwner` servisine (`@omnitron-dev/omnitron/recovery-review`
içinden `serveMigrationDataOwner`) devreder. `OmnitronFlows`, özel gelen kutusu
okundu bilgilerini Netron üzerinden (`daemon.inbox_changed`) senkronize etmek
için `OmnitronAlerts.markNotificationsRead` yanında ek olarak
`markNotificationsRead` (ve `notifications` üzerinde `inboxFor`) yöntemini
sunar. `OmnitronInfra` üzerindeki konteyner değişiklikleri
`ManagedContainerTarget` (`expectedContainerId`) kabul eder; böylece bayatlamış
bir eylem yeniden oluşturulmuş bir konteyner üzerinde işlem yapamaz. Bkz.
[İncelenmiş eklemeli PostgreSQL geçişleri](./migrations.md#reviewed-additive-postgres-migrations).

## Ayrıca bkz. {#see-also}

- [Daemon](./daemon.md) — `OmnitronDaemon` servisi ve kimlik doğrulama modeli
- [Mimari](./architecture.md) — bu servislerin yaşadığı yer
- [CLI](./cli.md) — çoğu komut doğrudan buradaki bir yöntemle eşleşir
- [Console](./console.md) — web uygulaması aynı servisleri kullanır
