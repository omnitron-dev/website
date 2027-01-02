---
sidebar_position: 6
id: "tr/omnitron/services-reference"
slug: "/tr/docs/omnitron/services-reference"
title: "Servisler referansı"
description: "Daemon tarafından sunulan tüm RPC servisleri — adlar, metotlar, roller."
locale: "tr"
canonicalId: "omnitron/services-reference"
canonicalSha256: "36d60db48439cfe0"
---

# Servisler referansı {#services-reference}

Aşağıdaki [dizinlenmiş kaynak](../reference/api-index.mdx) için servis kimliğine ve herkese açık metot sayısına bakın. Bir istemcinin hangi çağrıları yapabileceğini roller, aktarım kısıtlamaları ve etkinleştirilmiş modüller belirler. Yerel bir yönetici ile kayıtlı bir eş, bir akış aktarımını incelemek için farklı servisler kullanır. [Daemon kimlik doğrulaması](./daemon.md#auth-flow)

Örnek yolu ayrı olarak edindiğiniz Omni kaynak kod kopyanızla değiştirerek bu sayfayı web sitesi deposu kökünden yeniden doğrulayın:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Bu denetim, daemon'dan ve içe aktarılan Titan sağlık servisinden her bir servis sınıfını ve kendi `@Public` metotlarını okur, ardından bunları tabloyla karşılaştırır. Bkz. [kaynak kod indirme yönergeleri](../community/contributing.md#work-on-the-documentation).

## Hızlı dizin {#quick-index}

| Dosya | Servis kimliği (Netron) | Metotlar | Rol kapısı (tipik) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | kontrol düzlemi okuma (durum); yerel Unix yöneticisi (kontrol adresi ve Console yayını) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (etkin izinler) + admin (hesaplar) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + canlı insan oturumu / güvenilir yerel CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (okuma + kendi okundu bilgileri) + operator (değişiklik) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | karma (5 allowAnonymous; 2 kimliği doğrulanmış) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (okuma) + admin (değişiklik) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (geçmiş) + operator (dağıtım/geri alma) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (abone olma, abonelikten çıkma, istatistikler) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Viewer okumaları, operator envanter ve yerleştirme bekletmeleri (`drainNode`/`resumeNode`), admin çevrimdışı serbest bırakma |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operatörler grafikleri önizler ve oda önerileri gönderir. Yöneticiler aktivasyonları, teslimatları ve okundu bilgilerini yönetir. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Yönetici hazırlar, davet eder, iptal eder, teslim eder ve alıcı denetleyicinin alındısını denetler. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Eş yoklaması ve alındısı için kayıtlı servis kimliği ve aktarım kabulü. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Viewer envanter ve depolama gözlemleri, operator konteyner kontrolü, kontrol düzlemi depolama kabulü, kısıtlı ana bilgisayar ve ağ geçidi eylemleri |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | günlük sorguları ve istatistikleri için viewer, `readLocalLaunchLogs` için `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 53 | Viewer envanteri, operator paket işlemleri, admin onarımı, tatbikatlar, sistem geçişleri ve Linux user-manager çifti güncellemeleri |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Her işlem kendi kayıtlı kimliğini, imzasını veya seremoniye özgü kanıtını denetler. [Sahip kurtarma](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + canlı insan oturumu / güvenilir yerel CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Viewer okumaları ve durdurma incelemeleri; operator yaşam döngüsü, başlatma incelemeleri ve sürüm kontrolleri; yönetici kayıtları, ana bilgisayar/taşıma/yerleştirme incelemelerini, yerel ağ geçidi yeniden yüklemelerini, hazırlanmış sürüm taşımalarını, incelenmiş eklemeli PostgreSQL taşımalarını ve makine kimlik bilgisi alıcı protokolünü yönetir |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Viewer envanteri, operator test önizlemesi, günlükler, derleme ve tasdikleme, admin budama ve geçersiz kılmalar |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Özel yerel Unix soketi üzerinden örnek yöneticisi. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Operator oda eylemleri, tur kapsamlı araçlar ve yerel olarak bağlı bağdaştırıcılar. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Kontrol düzlemi okumaları, kısıtlı onarım ve yalnızca makineye özel tatbikat işlemleri |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (okuma); operator/admin (veri alımı) |

Küme katılımı denetleyiciler, worker'lar ve tek başına çalışan daemon'lar üzerinde sunulur:

| Dosya | Servis kimliği (Netron) | Metotlar | Rol kapısı |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | kimliği doğrulanmış okumalar ve yönetici görevden çekilme |

Ayrıca çekirdek süpervizör:

| Dosya | Servis kimliği | Metotlar | Rol kapısı |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | karma — bkz. [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Daemon, rol korumalı metrik cephesini dışa sunar ve Titan sağlık servisini içe aktarır:

| Dosya | Servis kimliği | Metotlar | Rol kapısı |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Viewer/kontrol düzlemi okumaları (`getStorageStatus` dahil); operator/kontrol düzlemi `flush`; admin `cleanup` ve `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | herkese açık `live` ve `ready`, 5 ayrıntılı metot kontrol düzlemi okuma erişimi gerektirir |

`OmnitronMetrics` her metot için yetkilendirme gerektirir. Belirli bir daemon'un kimliği doğrulanmamış bir bağlantıya hangi tanılama metotlarını sunduğunu denetlemek için `omnitron doctor` komutunu kullanın. Gözlemlenen erişimi `auth.anonymous-surface` olarak raporlar.

## Adlandırma kuralı {#naming-convention}

Çoğu servis kimliği sürüm soneki olmayan `Omnitron<Subsystem>` PascalCase biçimini kullanır. `Health@1.0.0` bir istisnadır ve yeniden adlandırılmayacaktır: bu kimlik, modülü içe aktaran her uygulama için `@omnitron-dev/titan-health` tarafından bildirilen Netron'un kendi sürümlü biçimidir; dolayısıyla bunu değiştirmek omnitron'a ait değildir. Soneki dahil ederek sorgulayın.

## `availableServices` listesinin içeriği {#what-availableservices-lists}

Bir `query_interface` çağrısı başarısız olduğunda daemon sahip olduğu kimlikleri günlüğe yazar. Bu liste, bu sayfanın bir **üst kümesidir**: yönetilen uygulamalar kendi servislerini aynı Netron kayıt defterine kaydeder. Bir uygulama, daemon'un kendi servislerinin yanında `TransformWorker` servisini kaydedebilir. Bu listede yer alan bir ad bir daemon servisinin kanıtı değildir ve bu sayfada bulunmaması da bir eksiklik kanıtı değildir.

Servisleri Netron'un standart arayüz mekanizması üzerinden sorgulayın:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI ve web uygulaması perde arkasında tam olarak bunu yapar. Daemon servisleri için tipli istemci arayüzleri `@omnitron-dev/omnitron/dto/services` paketinden yayımlanır (`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`, `IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`, `IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`, `IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`, `IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService` ve diğerleri dahil); özel yerel Unix soketlerindeki dahili daemon/guardian IPC servisleri (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`, `OmnitronPreservedDataOwner`) genel daemon veri yolu üzerinde sunulmaz.

## Servis bazında özet {#per-service-summary}

Her alt bölüm doğrudan çağırabileceğiniz metotları listeler. Tam
parametre ve dönüş tipleri için `src/services/<name>.rpc-service.ts` dosyasına
ve içe aktardığı `src/shared/dto/` tiplerine başvurun.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Operatör tarafından tanımlanan eşikler için uyarı kuralları ve iletimi (metriğin
değeri aşması, uygulamanın N kez çökmesi vb.).

| Metot | Etki |
| ------ | ------ |
| `getRules()` | Tüm uyarı kuralları |
| `createRule(...)` | Yeni bir kural tanımlar |
| `updateRule({id, expectedRevision?, ...})` | Bir kuralı günceller (isteğe bağlı `expectedRevision`, eşzamanlı düzenlemelere karşı koruma sağlar) |
| `deleteRule({id, expectedRevision?})` | Bir kuralı siler (isteğe bağlı `expectedRevision` ile `AlertRuleTarget`) |
| `getEvents({ruleId?, status?, limit?})` | Tetiklenen uyarı olayları |
| `acknowledgeAlert({alertId})` | Onaylandı olarak işaretler (onaylayan kişi kimliği doğrulanmış oturumdan türetilir) |
| `getActiveAlerts({limit?, inboxFor?})` | Şu anda tetiklenen, çözülmemiş uyarılar (kullanıcı bazlı okunma durumunu yansıtmak için `inboxFor` geçin) |
| `markNotificationsRead({inboxFor, ids})` | Kullanıcı bazlı uyarı gelen kutusu okundu bilgilerini kalıcı olarak kaydeder (`viewer`+) |
| `getSummary()` | Toplam sayılar (açık / onaylanmış / çözülmüş) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Kullanıcı kimlik doğrulaması, oturum yönetimi, JWT üretimi.

| Metot | Etki |
| ------ | ------ |
| `signIn(credentials)` | Oturum başlatır; JWT + oturum kimliği döndürür |
| `validateToken({token})` | Bir JWT'yi doğrular; claim'leri döndürür |
| `validateSession({sessionId})` | Bir oturum kimliğini doğrular |
| `refreshSession({sessionId})` | Oturum süresini yeniler |
| `signOut({sessionId})` | Oturumu sonlandırır |
| `getActiveSessions()` | Çağrıyı yapanın kendi etkin oturumlarını listeler |
| `changePassword({oldPassword, newPassword})` | Self-servis parola değişikliği |

`signIn`, `validateToken`, `validateSession`, `refreshSession` ve
`signOut` metotlarının tümü `allowAnonymous` olarak işaretlenmiştir (oturum kimliği / token
kimlik bilgisidir). `getActiveSessions` ve `changePassword` ise
`@Public({ auth: true })` şeklindedir — yani kimliği doğrulanmış herhangi bir çağrıcı,
kendi kimliği üzerinde işlem yapabilir (yönetici yetkisi gerektirmez).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Veritabanı yedekleme, geri yükleme, zamanlama.

| Metot | Etki |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Tek bir veritabanının tek seferlik yedeğini alır |
| `createArtifactBackup({project, stack, kind, bucket?})` | Bir stack'in `storage-objects` (açık bucket) veya `tor-keys` verisini yakalar |
| `createAllBackups(...)` | Kayıtlı tüm veritabanlarını yedekler |
| `createFullBackup(...)` | Veritabanı dışı durumlar dahil tam yedek alır |
| `listBackups({database?})` | Kullanılabilir yedekleri listeler |
| `restoreBackup({backupId, operationId?})` | Bir yedekten geri yükleme yapar |
| `deleteBackup({backupId})` | Bir yedek dosyasını siler |
| `setSchedule({database, cron})` | Yinelenen yedeklemeleri yapılandırır |
| `getSchedule({database})` | Geçerli zamanlamayı okur |
| `listSchedules()` | Yapılandırılmış tüm zamanlamalar |
| `getBackupStatus()` | Etkin veritabanı aktarım bütçesi, zamanlama sonuçları, sonraki çalıştırmalar ve stack kapsamı |
| `removeSchedule({database})` | Bir zamanlamayı kaldırır |
| `listOperations()` | İncelenmiş bilinmeyen yedekler dahil, bekleyen yedekleme ve geri yükleme makbuzları |
| `getOperation({id})` | Saklanan bir işlem makbuzunu okur; yoksa `null` döndürür |
| `cancelOperation({id, revision})` | İncelenen tam işlem revizyonunun iptalini ister |
| `reconcileOperation({id, revision})` | Backend sahipliği kaybedildikten sonra saklanan yürütme kanıtlarını inceler; etkiyi asla yeniden yürütmez |
| `acknowledgeUnknownBackup({id, revision, reason})` | Bilinmeyen sonucu ve geri yükleme kısıtlamasını korurken yeni bir yedeğe izin verme yönündeki yönetici kararını kaydeder; 0.4.13 sürümünden itibaren kullanılabilir |

`omnitron backup` komutları tarafından yönlendirilir. Okuma işlemleri (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) `viewer` rolünü
gerektirir; her yazma/değişiklik işlemi `admin` yetkisi gerektirir.

Bir işlem kimliği (operation ID) tek bir denemeyi tanımlar;
yeniden kullanılması yedekleme veya geri yüklemeyi tekrar yürütmez. İptal veya uzlaştırma (reconciliation)
öncesinde en güncel makbuzu okuyun: değişmiş bir revizyon reddedilir. İptal işlemi,
tamamlanma doğrulanmadığı sürece `cancelling` veya `unknown` döndürebilir ve bir geri yükleme
tarafından halihazırda uygulanmış veritabanı yazma işlemlerini geri almaz. Uzlaştırma,
kayıtlı yürütme kaynağını gözlemler; eksik bir süreçten başarı çıkarımı yapamaz veya
doğrulanmamış bir işlemi yeniden oynatamaz. Yönetici incelemesi, kimliği doğrulanmış aktörü
ve tam revizyonu kaydeder; bir arşivi onaylamaz veya bir yürütücüyü durdurmaz. Çevrimiçi/çevrimdışı
kabul ve uyumlu çalışma zamanı gereksinimi için [bilinmeyen yedek incelemesi](./cli.md#backup-unknown-review) bölümüne bakın.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Eski uygulama bazlı işlem kayıtlarına uyumluluk erişimi.

| Metot | Etki |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Reddeder: release/stack dağıtım iş akışını kullanın |
| `rollback({app, deployedBy?})` | Herhangi bir değişiklikten önce reddeder; stack iş akışı üzerinden önceki release'i seçin |
| `getHistory({app?, limit?})` | Saklanan eski işlem kayıtları; etiketler artefakt kanıtı değildir |
| `listDeployableApps()` | Boş liste: uygulama bazlı artefakt yürütücüsü yüklü değildir |

Geçmiş strateji etiketleri uygulanmış bir dağıtımın kanıtı olarak değil, kaydedilmiş istekler olarak saklanır.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Docker ve SSH genelinde Omnitron tarafından yönetilen hedeflerin keşfi.

| Metot | Etki |
| ------ | ------ |
| `discoverContainers()` | Yerel Docker'ı tarar |
| `discoverNodes({hosts})` | Verilen sunucuları SSH ile tarar |
| `scanAll()` | Birleşik tarama |

`omnitron discover` tarafından kullanılır.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Netron üzerinden süreçler arası olay veri yolu (event bus). Web uygulaması canlı
arayüz güncellemeleri için buraya abone olur.

| Metot | Etki |
| ------ | ------ |
| `subscribe({channels, ...})` | Bir abone kaydeder; `subscriberId` döndürür |
| `unsubscribe()` | Çağrıyı yapan bağlantıya ait aboneliği sonlandırır |
| `getStats()` | Abone sayısı |

Her üç metot da `viewer` rolüne açıktır. Yayınlama (publication) daemon içine özgüdür.

Tiplendirilmiş kanal sabitleri ve olay yükleri (event payloads)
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

Düğümler arası filo işlemleri: düğüm kaydetme, boşaltma (drain), rol atama.

| Metot | Etki |
| ------ | ------ |
| `listNodes()` | Kayıtlı tüm düğümler |
| `getNode({nodeId})` | Tek bir düğümü inceler |
| `getSummary()` | Toplam sağlık durumu / sayılar |
| `registerNode(registration)` | Filoya bir düğüm ekler |
| `removeNode({nodeId})` | Kaldırır |
| `setRole({nodeId, role})` | Bir düğümün rolünü yükseltir / düşürür |
| `drainNode({nodeId})` | Bir uç nokta yerleştirme duraklatması koyar (`{ success, drainRevision }`); çalışan süreçler ayakta kalır |
| `resumeNode({nodeId, drainRevision})` | Düğümün güncel bir heartbeat'i (`<= 30s`) ve eşleşen `drainRevision` değeri olduğunda yerleştirme duraklatmasını kaldırır (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Çevrimdışı bir düğümdeki yerleştirme duraklatmasını kaldırır ve düğümü çevrimdışı olarak işaretler (`admin`) |

Okuma işlemleri (`listNodes`, `getNode`, `getSummary`) `viewer` rolüne;
envanter güncellemeleri ve yerleştirme duraklatmaları (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
`operator` rolüne bağlıdır; `releaseOfflineNode` ise `admin` yetkisi gerektirir. Zamanlayıcı, yerel canlılık durumunu kendi kaydı üzerinden tutar.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Etkin sağlık yoklamaları — isteğe bağlı olarak HTTP / TCP / DB kontrolleri çalıştırır.

| Metot | Etki |
| ------ | ------ |
| `checkApp({appName, port?})` | Tek bir uygulamayı yoklar |
| `checkApps()` | Her uygulamayı yoklar |
| `checkInfrastructure()` | Postgres / Redis vb. bileşenleri yoklar |
| `checkAll()` | Tam platform sağlık raporu |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Sağlanan altyapı envanteri, konteyner denetimi ve ana makine sahipliğindeki ingress.

| Metot | Etki |
| ------ | ------ |
| `getState()` | Tam altyapı durumu (konteynerler, env, ağlar) |
| `listContainers({owner?}?)` | Yönetilen tüm konteynerler (isteğe bağlı `owner` filtresi) |
| `getConnectionInfo({service, project?, stack?})` | Mantıksal bir servis için çözümlenmiş ana makine / port / kimlik bilgileri |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Tek bir konteynerin loglarını sonundan okur |
| `startContainer({container, expectedContainerId?})` | Yönetilen bir konteyneri başlatır (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Yönetilen bir konteyneri durdurur (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Yönetilen bir konteyneri kaldırır (`ManagedContainerTarget`) |
| `reviewStack` | Mevcut bir stack altyapısını mutabık kılmadan (reconcile etmeden) koruma amaçlı inceler |
| `provisionStack` / `inspectHostServices` | Yürütülen ana makinedeki altyapıyı mutabık kılar veya inceler |
| `observeHostStartup` | Komut satırlarını, logları veya kimlik bilgilerini okumadan seçili ana makine birimlerini yoklar |
| `selectGatewayModule` | Alıcı durdurması altındaki korunan bir ağ geçidinde incelenen Lua modülünü doğrular ve seçer |
| `configureHostIngress` / `getHostIngress` | Ingress sahipliğini yapılandırır veya yapılandırılmış/gözlemlenen durumu okur |
| `checkHostIngress` / `validateHostIngress` | Önerilen değişikliği inceler ve yayınlama girdilerini doğrular |
| `applyHostIngress` / `removeHostIngress` | Üretim (generation) kontrolleriyle bir sahibin ingress yapılandırmasını yayınlar veya kaldırır |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Beklenen üretimi kullanarak bir sahibi geri yükler veya bir devralmayı geri alır |
| `recoverHostIngress` | Kesintiye uğramış bir ingress yayınlamasını kurtarır |
| `observeStorage` / `storageActivity` | Yerel depolama marjlarını, bağlama sınırlarını (`readyDecline?`) ve etkin/duraklatılmış depolama toplu iş rezervasyonlarını okur (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Sınırlı denetleyici depolama toplu iş biletlerini inceler, rezerve eder, gönderir ve sonuçlandırır (`CONTROL_PLANE_ROLES`); `observedSettlement: true`, `jobVersion` / `withdrawalDigest` bağlaması (`outstandingVersionDigest`, `outstandingTopology`, `declined`, `recovered`), yazma sonrası güncel `settleStorage({ ticket, outcome, snapshot?, recovery? })` ve `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })` aracılığıyla sahipsiz geri çekme işlemlerini destekler |

İzleyiciler (viewer) envanteri ve logları okuyabilir. Konteyner başlatma, durdurma ve kaldırma
işlemleri `operator` veya `admin` yetkisi gerektirir. Bağlantı ayrıntıları, altyapı sağlama (provisioning), ana makine
incelemesi ve ağ geçidi seçimi `operator`, `admin` ve kimliği doğrulanmış
makinelere açıktır. Ingress yapılandırması, devralma geri alımı ve kurtarma işlemleri `admin`
veya `service_role` gerektirir. Bir servis kimlik bilgisi yalnızca kendisine izin veren metotlara erişim sağlar.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes entegrasyonu.

| Yöntem | Etki |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Pod'ları listeler |
| `getPod({name, namespace?})` | Tek bir pod döndürür |
| `deletePod({name, namespace?})` | Pod'u siler |
| `getPodLogs({name, namespace?, tail?})` | Son log satırlarını getirir |
| `listDeployments({namespace?})` | Deployment'ları listeler |
| `scaleDeployment({name, replicas, namespace?})` | Ölçeklendirir |
| `restartDeployment({name, namespace?})` | Sıralı yeniden başlatma yapar |
| `listServices({namespace?})` | Servisleri listeler |
| `execInPod({pod, command, namespace?})` | Pod içinde komut çalıştırır |

`omnitron k8s ...` tarafından kullanılır. Her yöntem `admin` gerektirir.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Log sorgulama + akış (streaming).

| Yöntem | Etki |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Logları filtreler |
| `getLogStats()` | Uygulama başına log boyutu + döndürme (rotation) istatistikleri |
| `getIngestionStats()` | Alınan / düşürülen toplamlar ve tampon derinliği |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | En eskiden başlayarak son `tail` girdi (varsayılan 100) |
| `readLocalLaunchLogs({handles, ...})` | Onaylanmış tanıtıcılar ve başlatma penceresi için alıcıya yerel `logs` veritabanı satırlarını (`nodeId IS NULL`) sayfalar (`service_role`) |

`omnitron logs`, `queryLogs` veya `streamLogs` yöntemlerini çağırır. Tam metin filtresinin `grep` değil `search` olduğuna ve `streamLogs` yönteminin bir yoklama (poll) olduğuna dikkat edin; şu ana kadar olan bir sayfa döndürür, açık bir abonelik tutmaz.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Kayıtlı bir makineyi kontrol etmek, sağlık geçmişini incelemek veya yazılımını yönetmek için `OmnitronNodes` kullanın. İşlem sırası için [Linux dağıtımı ve kurtarma](./cluster.md#linux-system-delivery) bölümüne bakın.

| Yöntem kategorisi | Yöntemler |
| --------------- | ------- |
| Envanter | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Kontroller | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Geçmiş | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Çeşitli | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Uzak daemon | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Ağ (mesh) ve telemetri | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Geçmiş onarımı (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Paket (bundle) işlemleri | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Uyarı iletim tatbikatı](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Pasif aşama kurtarma | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Sistem dağıtımı ve etkinleştirme | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| Kullanıcı yöneticisi çifti güncellemeleri (admin) | `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| Yükseltmeler | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Yönetilen arka uç dağıtımı | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` (`KernelRolloutTarget` üzerinde `preflightSelectionRevision` alanını sunar) |

Web uygulamasının yeşil/sarı/kırmızı erişilebilirlik çubuklarını çizmek için kullandığı çalışma süresi çubuğu (uptime-bar) mekanizmasını içerir.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Console, CLI ve yerel MCP tarafından paylaşılan Xec ve kabuk otomasyonu. Omnitron 0.4.13 itibarıyla `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` ve çağıran tarafından üretilen kararlı çalıştırma kimlikleri (run ID) tek bir kalıcı yürütme sözleşmesini paylaşır. Tüm yöntemler `admin` gerektirir; insan oturumu servis sınırında yeniden doğrulanır. Değişiklikler, yürürlüğe girmeden önce bir denetim amacı (audit intent) kaydetmelidir.

| Yöntem | Etki |
| ------ | ------ |
| `createPipeline(definition)` | Bir pipeline tanımlar |
| `updatePipeline({id, definition, expectedRevision})` | İncelenen tanımı, kimliğini ve çalıştırma geçmişini koruyarak koşullu olarak değiştirir |
| `getPipeline({id, workspace?})` | Bir pipeline'ı, revizyonunu ve koşullu güncelleme yeteneğini okur |
| `listPipelines(query?)` | Kayıtlı tanımları listeler (isteğe bağlı sayfalama/filtre sorgusu) |
| `listWorkspace({project, stack?, limit?})` | Seçili çalışma alanı için tanımları ve geçmiş çalıştırma özetlerini döndürür. Tanımlar geçerli hedeflerini, çalıştırmalar ise kabul anında kaydedilen hedefleri kullanır. |
| `deletePipeline({id})` | Bir pipeline'ı siler |
| `prepareRun({runId, id, expectedRevision, params?})` | Kararlı bir isteği yürütmeden kalıcı olarak kaydeder |
| `startRun({runId, expectedDigest, params?})` | İncelenen isteği bir kez sahiplenir veya mevcut alındısını kurtarır |
| `resumeRun({runId, expectedDigest, params?})` | Tamamlanan işi koruyarak ve belirsiz etkileri engelleyerek incelenen kontrol noktasından devam eder |
| `reconcileRun({runId})` | Gönderim yapmadan uzak başlatma alındılarını inceler; hedef yakınsamasını veya bilinmeyen sonucu korur |
| `executePipeline({runId, id, expectedRevision, params?})` | Aynı kararlı çalıştırma kimliği sözleşmesi üzerinden hazırlar ve başlatır |
| `cancelRun({runId})` | İptal ister ve sahiplenilen yürütmeyi bekler |
| `getRunStatus({runId})` | Adım başına sınırlı çıktı ve tanılama bilgileriyle tek bir çalıştırma döndürür |
| `listRuns({pipelineId?, limit?})` | Sınırlı geçmiş özetleri; adım çıktısını ve parametreleri hariç tutar |
| `inspectPhysicalRestore({project, stack, ...})` | Fiziksel bir PostgreSQL geri yükleme provasını ve kaydedilen kanıtlarını inceler |

Yürütme sınırları, revizyon incelemesi, iptal ve hata kurtarma için [Xec otomasyonu](./automation.md) bölümüne bakın. `kind: "release"` türünde bir adım bir `PipelineReleaseTarget` taşır: kayıtlı proje, yığın (stack), uygulama, üretici yapay nesne (artifact) kimliği ve pakete göreli derlenmiş giriş noktası. Doğrulanmış yerleşik sahip (resident owner) çalıştırılabilir dosyayı sağlar. Deneme başına tutulan `PipelineReleaseExecution` kayıtları, gözlemlenen kurulum ve sahip kanıtlarını kaydedilen tanımdan ayrı tutar. Bkz. [sabitlenmiş sürüm adımları](./automation.md#execute-a-pinned-release). Bir alt süreç, güvenilmeyen ajan kodu için bir korumalı alan (sandbox) değildir.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` yalnızca yönetici yetkisine açıktır:
sınırlandırılmış alt süreçlerde önyükleme bildirimlerini yakalar ve son başarılı
anlık görüntüyü kalıcı olarak kaydeder. `refreshed` ve uygulama bazlı `failures`
döndürür; hata durumunda önceki meta verileri korur. Görüntüleyici yöntemleri olan
`getTopology` ve `getTopologyWorkspace`, önyükleme kodunu içe aktarmadan bildirim
kaynağını, yakalama zamanını ve kapsama uyarılarını raporlar. Bkz.
[bildirim kapsamı](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` açık bir görüntüleyici işlemidir. Korunan arşiv karmalarını ve bayt sayılarını sürüm kataloğuyla karşılaştırır, değiştirilmiş kurulu giriş noktalarını ve framework derleme meta verilerini raporlar ve hiçbir zaman başlatma makbuzu oluşturmaz. Düğüm tarafındaki karşılığı olan `OmnitronDaemon.inspectInstalledArtifacts({ names })`, kanonik sahip envanter anahtarlarını kabul eder ve insan okuyucuların yanı sıra kimliği doğrulanmış küme servis kimliklerine izin verir. Her ikisi de salt okunurdur, sınırlandırılmıştır ve durum yoklamasından hariç tutulmuştur. Bkz. [sürüm kanıtları](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` bir görüntüleyici işlemidir. Uygulama önyüklemelerini
sağlamadan veya içe aktarmadan zaman damgalı ön koşul kontrollerini, planlanan
değişiklikleri ve açıkça doğrulanmamış kapsamı döndürür. İçe aktarılan yapılandırma
adları Başlat (Start) ile aynı çalışma zamanı kapsamına çözümlenir; rapor genel proje
ve yığın adlarını korur. Eşzamanlı okuyucular devam eden bir incelemeyi paylaşır. Bkz.
[başlatma öncesi hazırlık](./console.md#stacks).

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
| Yerleşim | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Sürüm hazırlığı | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Geçiş ve kurtarma | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Dağıtım | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` ve `migrateRelease` (yalnızca yönetici), hazırlanmış yerel sürüm geçişlerini program bazlı defterlerle korunan PostgreSQL bağlamalarına karşı gözden geçirir ve çalıştırır (`reviewStackMigrations`/`migrateStack`/`getStackMigration` tarafından reddedilir). `dispatchReviewedRelease` (yalnızca yönetici), devam ettirilebilir sürüm gönderimi için tek kullanımlık denetleyici deneme sayaçlarını bağlar; `checkRelease`/`deployReviewedRelease`, `infrastructure: 'preserve'` altında `applicationChange` (`{ add }` veya `{ returnOf }`) kabul eder ve `stackMaintenance`, `userHold` ile gözden geçirilmiş kullanıcı çifti bakım eylemleri olan `'review' | 'hold' | 'verify' | 'release'` değerlerini ek olarak destekler (`UserMaintenanceReceipt` ve `holdReview` döndürür).

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
yalnızca yönetici yetkisine açıktır. `review` olmadan, bağlı çalışma dizini ve
korunan konteynere karşı iki farklı 40 karakterlik Git commit'i arasındaki tek bir
`lua/*.lua` değişikliği için yerel bir çalışma ağacı ağ geçidi yeniden yüklemesini
önizler (`operation: 'reload'` veya `'adopt'`). `retainedStop` (devre dışı
bırakılmış yerel bir yığındaki mevcut tamamlanmış `--keep-infrastructure` durdurma
işleminin küçük harfli v4 UUID'si) geçirildiğinde, uygulamaları başlatmadan soğuk
bir çalışma dizini ağ geçidini gözden geçirir (`savedStart: null`,
`launch: 'separate-review-required'`). Döndürülen 64 karakterlik SHA-256 `review`
özetini geçirmek tam olarak o geçişi uygular ve yerel yolları, dosya içeriklerini
veya worker gözlemlerini kaydetmeden `project.infrastructure.reload-gateway`
denetim kaydını oluşturur (mevcut olduğunda `retainedStop` dahil).

`reviewGatewayPreparation` ve `retryPublishedApplications` (her ikisi de yalnızca
yönetici) reddedilen bir doğrudan ağ geçidi yüklemesinden sonraki gözden geçirilmiş
kurtarmayı koordine eder. `reviewGatewayPreparation`, bir ana makine kiralaması
altında her iki kurulu uygulama ağacını, doğrudan seçiciyi, hizmet veren nesli ve
ret kanıtlarını doğrular ve `{ gatewayReview }` döndürür. `gatewayReview` değerini
`retryPublishedApplications` yöntemine geçirmek, uygulamaları yeniden kurmadan,
seçiciyi değiştirmeden veya ağ geçidini yeniden yüklemeden yalnızca statik tek bir
yeniden deneme gerçekleştirir.

`updateProject({ name, path })`, proje adını, kayıt geçmişini, etkin yığın
ayarlarını ve çalışma alanı ad alanını koruyarak kayıtlı konumu değiştirir.
Dizin temel adı bir yeniden adlandırma isteği değildir. Bir projeyi başka bir sürüm
dizinine taşımadan önce çalışan/başlatılmakta olan yığınları durdurun. Yapılandırma
bir sonraki başlatmada yeni yoldan yeniden yüklenir. Reddedilen bir yol, kaydı
değiştirmeden bırakır. Güncellemeler için değişmez bir sürüm dizini kullanın;
aksi takdirde değişebilir bir `current` sembolik bağı süreç tanımlarının ve kurulu
paket kimliklerinin uyuşmamasına neden olabilir.

Roller: tüm okumalar (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) `viewer` rolüne;
`startStack`, `stopStack` ve `resumeInstalledStack` `operator` rolüne; proje CRUD
işlemleri (`addProject`, `updateProject`, `removeProject`) ve yığın CRUD işlemleri
(`createStack`, `deleteStack`) `admin` rolüne bağlıdır. Hedef mutasyonları
(`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) da `admin` gerektirir.
Bunlar yürütülebilir dağıtım yapılandırmasını değil, hedef niyeti kalıcı olarak
saklar. Bkz. [çalışma alanı sözleşmesi](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` ve
`stopStack({ project, stack, review?, keepInfrastructure? })` aynı katı boolean
modunu paylaşır. Belirtilmediğinde veya `false` olduğunda uygulamalar durduktan sonra
yığının konteynerlerini kaldırır; `true` olduğunda ise konteynerleri ve sahipliklerini
korur. Dizeler, sayılar ve `null` geçersizdir. Bu mod inceleme özetinin, düğüm
planının ve imzalı küme izninin bir parçasıdır; değiştirilmesi incelemeyi geçersiz
kılar. Onaylanmış bir koruma makbuzu `keepInfrastructure: true`, `keptContainers` ve
boş bir `removedContainers` listesi kaydeder. Genel `stopOperation.keepInfrastructure`
alanı seçilen modu sayfa ve arka uç yeniden yüklemeleri boyunca taşır. Koruma, sürüm
seçimini muhafaza eder ancak tıpkı tam bir durdurma gibi otomatik uygulama başlatmayı
devre dışı bırakır. Yalnızca yöneticiye özel bir yürütme yolu eklemez veya bir
görüntüleyiciye değişiklik yapma izni vermez.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Şifrelenmiş gizli veri (secret) CRUD işlemleri.

| Yöntem | Etki |
| ------ | ---- |
| `get({key})` | Şifreyi çöz ve bir tanesini oku |
| `set({key, value})` | Şifrele ve sakla |
| `delete({key})` | Kaldır |
| `list()` | Anahtarları listele (değerler gizli) |
| `generate({key, bytes?, encoding?})` | Düz metnini döndürmeden rastgele bir gizli anahtar üret ve sakla |
| `copy({from, to})` | Düz metnini açığa çıkarmadan bir gizli anahtarı kasa anahtarları arasında kopyala |

Her zaman `admin` rolüyle sınırlandırılmıştır.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Daemon'lar arası durum senkronizasyonu (servisten servise, küme modunda kullanılır).

| Yöntem | Etki |
| ------ | ---- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Bekleyen senkronizasyon verilerini çek |
| `issueAlertDrill()` | Kimliği doğrulanmış denetleyici için worker üzerinde işaretli bir test olayı kuyruğa al |
| `inspectAlertDrill(ticket)` | Orijinal bilet için worker kanıtını oku. Her iki tatbikat yöntemi de `service_role` gerektirir. |
| `ackDrained({ids, receipt?})` | Çağıranın kalıcı olarak aldıklarını onayla |
| `getSyncStatus()` | Geçerli senkronizasyon durumu |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Korunan geçmiş metriklerin sınırlandırılmış bir sayfasını oku; yönetici veya servis kimliği |
| `acknowledgeReconciliation({proofs})` | Korunan kanıtları yükle ilişkilendirilmiş veritabanı kanıtlarına göre uzlaştır (yalnızca servis kimliği) |

`drainBuffer` ve `readUnverifiedMetrics` yöneticileri ve kimliği doğrulanmış makineleri kabul eder. Boşaltılmış bir toplu işi yalnızca `service_role` onaylayabilir veya geçmiş kanıtları uzlaştırabilir. Yöneticiler denetleyici üzerindeki `OmnitronNodes.reconcileNodeMetrics` aracılığıyla kayıtları inceler ve onarır. İnceleme varsayılandır. Onarım için `restore: true` geçirin. Denetleyici her toplu işi kimliği doğrulanmış düğüm bağlantısına bağlar. Tüm Console okuma rolleri ve kimliği doğrulanmış makine `getSyncStatus` çağrısı yapabilir.

Üretim replikasyonu, her slave düğümden `drainBuffer` toplu işlerini çekmek için
master'ın kimliği doğrulanmış mesh bağlantısını kullanır. Master, `ackDrained`
çağrısını yapmadan önce bir toplu işi alır; bekleyen girişler onaylanana kadar
yeniden deneme için kullanılabilir kalır. Reddedilen girişler beklemeye devam eder.
Kalıcı olarak atılan girişler hata olarak günlüğe kaydedilir ve açıkça onaylanır.

Replikasyonu tanılarken bekleyen girişleri, son onayı, düğüm erişilebilirliğini ve
mesh günlüklerini inceleyin. Kullanılamayan bir okuma boş bir birikmiş iş listesi
değil, bilinmeyen durumdur.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Ana makine envanteri.

| Yöntem | Etki |
| ------ | ---- |
| `getSnapshot({ fresh?, section? }?)` | Ana makine CPU, bellek, bağlama noktaları, harici arayüzler, konteynerler ve çalışan daemon. Önbelleğe alınmış anlık görüntü eskidiğinde taze bir okuma tek bir paylaşılan toplama işlemini bekler; hafif bir `DiskSnapshot` için `{ fresh: true, section: 'disks' }` geçirin. |

Web uygulaması bunu ana makine bilgisi kartı için kullanır.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Yöntem | Rol | Etki |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Master üzerindeki yetkili okuyucular ve makine eşleri için aktarım istatistikleri |
| `previewReset({ scope })` | `admin` | Etkilenen tablo boyutlarını (`TelemetryResetPreview`) önizler ve 2 dakika geçerli tek kullanımlık bir inceleme UUID'si oluşturur |
| `resetHistory({ scope, review })` | `admin` | Bağlı incelemeyi doğrular, seçili tabloları temizler (truncate) ve `telemetry.reset` denetim makbuzunu tek bir işlemde (transaction) işler (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Kaybolan bir onay yanıtının ardından işlenmiş `TelemetryResetResult` değerini (veya `null`) arar |

Worker'lar günlük ve metrik çoğaltması için kimliği doğrulanmış `OmnitronSync`
protokolünü kullanır; bir denetleyici işlenen verileri onaylar (bkz.
[çoğaltma kanıtları](./cluster.md)).

Sıfırlama işlemleri, denetim depolaması etkinleştirilmiş bir PostgreSQL denetleyicisi
gerektirir (worker/slave düğümleri ve yalnızca SQLite kullanan daemon'lar bu işlemleri reddeder).
Her inceleme çağıranın `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`)
değerlerine ve veritabanı/tablo kimliğine (`oid` ve `pg_relation_filenode`) bağlıdır,
120 saniye sonra süresi dolar ve veritabanı yürütmesi başlamadan önce tüketilir.

Paylaşılan DTO'lar ve çalışma zamanı tür korumaları
`@omnitron-dev/omnitron/dto/services` üzerinden dışa aktarılır: `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview` ve `isTelemetryResetResult`.
Bkz. [`omnitron telemetry reset`](./cli.md#telemetry-reset) ve
[Telemetri geçmişini sıfırlama](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Denetleyiciler, worker'lar ve tek başına çalışan daemon'lar katılımlarını bildirir. Kayıtlı bir denetleyici ek olarak PostgreSQL kirasını (lease) bildirir.

| Yöntem | Etki |
| --- | --- |
| `getClusterState()` | Yetki, neden, kalıcı dönem (epoch), kira güncelliği, gözlemlenen lider ve eş sayısı |
| `stepDown()` | Yerel olarak rütbeyi düşürür ve bu denetleyicinin dönemini serbest bırakır |
| `isLeader()` | Bu düğümün doğrulanmış güncel bir kiraya sahip olup olmadığı |

Tüm okumalar viewer/operator/admin rolü veya bir kontrol düzlemi hizmet kimliği
gerektirir. Rütbe düşürme işlemi yönetici gerektirir. Önceki
anonim oylama ve nabız (heartbeat) yöntemleri kaldırılmıştır. Bir kira gözlemi
uzak etkiler için bir çit (fence) değildir; bkz. [küme koordinasyonu](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Dağıtık iz (trace) alımı + sorgulama.

| Yöntem | Etki |
| ------ | ---- |
| `ingestSpan(span)` | Tek bir span gönderir |
| `ingestBatch({spans})` | Birden fazla span gönderir |
| `getTrace({traceId})` | Tek bir izi getirir |
| `queryTraces(filter)` | Hizmet / işlem / süre / etiket / zaman aralığına göre filtreler |
| `getServiceMap()` | Türetilmiş hizmet çağrı topolojisi |

## Kimlik doğrulama rolleri özeti {#auth-role-recap}

| Rol         | Üyeler                             | Tipik yetki |
| ----------- | ---------------------------------- | ----------- |
| `viewer`    | `viewer`, `operator`, `admin`      | Salt okunur inceleme |
| `operator`  | `operator`, `admin`                | Yaşam döngüsü + ölçeklendirme |
| `admin`     | Yalnızca `admin`                   | İsteğe bağlı yürütme, otomasyon, SSH, kapatma, gizli anahtarlar, rol değişiklikleri |
| anonim      | soket erişimi olan herkes          | `ping` ve herkese açık oturum açma/oturum uç noktaları |

Aynı hizmet üzerindeki yöntemler farklı roller gerektirebilir:
- `OmnitronAuth.signIn` anonimdir;
  `OmnitronAuth.getActiveSessions` kimliği doğrulanmış herhangi bir çağıran
  gerektirir (`@Public({ auth: true })`), çağıranın kendi kimliği üzerinde
  çalışır — yönetici kısıtlamasına tabi değildir.
- `OmnitronProject.listProjects` viewer rolündedir;
  `OmnitronProject.startStack` operator rolündedir; `OmnitronProject.deleteStack`
  admin rolündedir.

## Kodunuzdan bir hizmeti sorgulama {#querying-a-service-from-your-code}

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
çalışır. `@omnitron-dev/omnitron/dto/services` ayrıca `isLostRpcAcknowledgement`
(belirsiz aktarım kaybını doğrulanmış RPC reddinden ayırt eder), `LONG_REQUEST_TIMEOUT`,
`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`,
`defaultProjectStarterNeeds`, `isProjectStarterNeeds` ve `projectStarterOptions`
dahil olmak üzere paylaşılan kontrol düzlemi yardımcılarını dışa aktarır.

### Yalnızca istek tabanlı önyükleme bildirimleri — `defineRequestOnly` {#define-request-only}

Mühürlü bir önyükleme yapıtı (bootstrap artifact), yan etkili arka plan görevlerini
açık doğrulamaya kadar ertelerken kaydırılmış bir port ofseti üzerinden istekleri
kabul etmek zorunda olduğunda, tanımını `@omnitron-dev/omnitron` paketinden
`defineRequestOnly(input, spec)` ile dışa aktarın (`RequestOnlyDefinition`,
`RequestOnlySpec`). Bu işlev, dinleyici portları veya dışa açık topolojisi olmayan
yalnızca arka plan modüllerini filtreler, `spec.portOffset` değerini uygular ve meta
veri okuyucularının ile sıradan süreç sahiplerinin ertelenmiş worker'ları yanlışlıkla
başlatamaması için yaşam döngüsü kancalarını mühürler.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **RBAC olmadan genel TCP düzlemi üzerinden mutasyon yapan yöntemleri çağırmak.**
  Operator düzeyindeki yöntemler uygulama durumunu değiştirir — yalnızca uygun
  kimlik doğrulama arkasında dışa açın.
- **RPC üzerinde uzun süren çağrılar yapmak.** Bazı yöntemler (dağıtım, yedek
  geri yükleme) dakikalarca sürebilir — uzun süre açık tutulan bir RPC yerine
  ateşle ve unut (fire-and-forget) kalıplarını (çalıştırmayı başlat; durumu yokla)
  tercih edin.
- **Daemon'a kimliği doğrulanmamış telemetri göndermek.** Yönetilen worker'lar çoğaltma girdilerini giden kutularında (outbox) tutar. Teslimatı kayıtlı düğüm ve kalıcılık makbuzları üzerinden izleyin.
- **`OmnitronSync` hizmetini genel bir API olarak ele almak.** Bu, daemon'dan
  daemon'a iletişim altyapısıdır. Biçimi sürümler arasında bildirim yapılmaksızın
  değişebilir.

## Sürüm ve denetim hizmetleri {#release-and-audit-services}

`OmnitronRelease` hizmeti `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` ve
`deployments` yöntemlerini sağlar. Operatörler bir derleme başlatmadan önce istenen
proje revizyonundaki test seçimini incelemek için `previewTests` kullanabilir. `prune`
(yalnızca admin) isteğe bağlı bir `project` kapsamı kabul eder, aktif yığın seçimlerini
(`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`
ve worker veya tüketici kanıtlarını) denetim geçmişiyle birlikte korur, eski `apply: true`
kullanımını reddeder ve yapıtları silmeden önce önizlemesi tarafından döndürülen
64 karakterlik onaltılık `review` özetini gerektirir. Derleme yürütmesi ve yapıt durumu
dağıtım geçmişinden ayrıdır. İş akışı için bkz. [Sürümler ve doğrulama](./releases.md).

`OmnitronAudit` hizmeti her ikisi de yöneticilere kısıtlı olan `available` ve `list`
yöntemlerini sunar. Boş bir sonucu hiçbir işlem gerçekleşmediğinin kanıtı olarak
yorumlamadan önce kullanılabilirliği kontrol edin. Denetim izi, kontrol düzlemi
değişikliklerini kimin istediğini ve sonuçlarını kaydeder.

## Console yönetimi ve SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. İşlemler, denetim ve iptal için bkz. [Console erişimi](./access.md).

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Sahiplik, ana bilgisayar doğrulama ve sınırlı ikili G/Ç için bkz. [SSH çalışma alanı](./terminal.md). Her iki hizmet de bir master üzerinde kayıtlıdır; uygulama kullanıcı yönetimi API'leri değildirler.

## Ek daemon hizmet yöntemleri {#additional-daemon-service-methods}

| Hizmet | Genel yöntemler |
| --- | --- |
| `OmnitronBackend` (3) | `status`, `controlAddress`, `startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, `flush`, `cleanup`, `evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`, `enroll`, `begin`, `getChallenge`, `approve`, `claim`, `acknowledge`, `status`, `cancel` |
| `OmnitronRetainedBindings` (4) | `identity`, `approve`, `apply`, `revoke` |
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submit`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `workspace`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `review`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |


## Dosya çalışma alanı hizmetleri {#file-workspace-services}

| Dosya | Hizmet kimliği | Yöntemler | Rol kapısı |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + canlı insan oturumu / güvenilir yerel CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | kimliği doğrulanmış ağ (mesh) hizmet kimliği |

`OmnitronFiles` yalnızca master'a özel yönetici API'sidir: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Her çağrı insan yetkisini yeniden doğrular; mutasyonlar ve içerik okumaları denetim niyeti (audit intent) gerektirir.

`OmnitronFileNode.invoke` her düğümde çalışır ve v1 türlendirilmiş dosya protokolünü yalnızca kimliği doğrulanmış kontrol düzlemi hizmet eşleri için kabul eder. İşletim sistemi erişimini, özel hazırlama (staging) alanını ve kalıcı yazma makbuzlarını uygular. Bir tarayıcı veya uygulama RPC vekili değildir. Bkz. [Dosya çalışma alanı](./files.md).


`OmnitronProject` içindeki alıcı durdurma, devam ettirme, yönlendirme ve devretme işlemleri yalnızca kimliği doğrulanmış bir makine kimlik bilgisini kabul eder.
`stopStack` ve `resumeInstalledStack` bunları bir operatör adına koordine eder.
Düğümler bir etkiyi uygulamadan önce sahipliği ve kabulü doğrular. Kalıcı
makbuzları bir aktarım kesintisinin ardından denetleyici tarafından erişilebilir durumdadır.

`OmnitronProject` ayrıca altı yöntem (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`) aracılığıyla incelenmiş eklemeli
PostgreSQL geçişlerini koordine eder ve yazıcı çitleme (writer fencing) ile kalıcı sonuç
saklamayı alıcının bağımsız yerel Unix soketi `OmnitronPreservedDataOwner` hizmetine
(`serveMigrationDataOwner`, `@omnitron-dev/omnitron/recovery-review` paketinden) devreder.
`OmnitronFlows` ek olarak Netron (`daemon.inbox_changed`) üzerinden özel gelen kutusu okundu
makbuzlarını senkronize etmek için `OmnitronAlerts.markNotificationsRead` ile birlikte
`markNotificationsRead` (ve `notifications` üzerinde `inboxFor`) yöntemini sunar.
`OmnitronInfra` üzerindeki kapsayıcı (container) mutasyonları, eski bir eylemin yeniden
oluşturulmuş bir kapsayıcı üzerinde çalışamaması için `ManagedContainerTarget`
(`expectedContainerId`) kabul eder. Bkz.
[İncelenmiş eklemeli PostgreSQL geçişleri](./migrations.md#reviewed-additive-postgres-migrations).

## Ayrıca bakınız {#see-also}

- [Daemon](./daemon.md) — `OmnitronDaemon` hizmeti + kimlik doğrulama modeli
- [Mimari](./architecture.md) — bu hizmetlerin yaşadığı yer
- [CLI](./cli.md) — çoğu komut doğrudan buradaki bir yöntemle eşleşir
- [Console](./console.md) — web uygulaması aynı hizmetleri kullanır
