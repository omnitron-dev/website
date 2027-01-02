---
sidebar_position: 6
id: "tr/omnitron/services-reference"
slug: "/tr/docs/omnitron/services-reference"
title: "Servis referansı"
description: "Daemon tarafından sunulan tüm RPC servisleri — adlar, metotlar ve roller."
locale: "tr"
canonicalId: "omnitron/services-reference"
canonicalSha256: "96e25077d64ae1e5"
---

# Servis referansı {#services-reference}

Aşağıdaki [dizinlenmiş kaynak](../reference/api-index.mdx) için servis kimliğini (service id) ve genel (public) metot sayısını inceleyin. Bir istemcinin hangi çağrıları yapabileceğini roller, aktarım kısıtlamaları ve etkinleştirilmiş modüller belirler. Yerel bir yönetici ve kayıtlı bir eş (enrolled peer), bir akış transferini incelemek için farklı servisler kullanır. [Daemon kimlik doğrulaması](./daemon.md#auth-flow)

Bu sayfayı web sitesi depo kökünden yeniden doğrulayın ve örnek yolu
ayrı olarak edindiğiniz Omni kaynak kod dizininizle değiştirin:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Bu kontrol, her servis sınıfını ve kendi `@Public` metotlarını daemon ile içe aktarılan Titan sağlık servisinden okur, ardından bunları tabloyla karşılaştırır. Bkz.
[kaynak kodu edinme talimatları](../community/contributing.md#work-on-the-documentation).

## Hızlı dizin {#quick-index}

| Dosya | Servis kimliği (Netron) | Metotlar | Rol kapısı (tipik) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | kontrol düzlemi okuma (durum); yerel Unix yöneticisi (kontrol adresi ve Console yayını) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (etkin izinler) + admin (hesaplar) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + canlı insan oturumu / güvenilir yerel CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (okuma + kendi okundu bilgileri) + operator (değişiklik) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | karma (5 allowAnonymous; 2 kimlik doğrulamalı) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (okuma) + admin (değişiklik) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (geçmiş) + operator (dağıtım/geri alma) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (abone olma, abonelikten çıkma, istatistikler) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Viewer okumaları, operator envanter ve yerleştirme bekletmeleri (`drainNode`/`resumeNode`), admin çevrimdışı bırakma |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operator'ler grafikleri önizler ve oda önerileri gönderir. Yöneticiler etkinleştirmeleri, teslimatları ve okundu bilgilerini yönetir. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Yönetici hazırlar, davet eder, iptal eder, teslim eder ve alıcı denetleyicinin alındısını kontrol eder. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Eş yoklaması (peer probe) ve alındısı için kayıtlı servis kimliği ve aktarım kabulü. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Viewer envanter ve depolama gözlemleri, operator konteyner kontrolü, kontrol düzlemi depolama kabulü, kısıtlı ana bilgisayar ve ağ geçidi eylemleri |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | günlük sorguları ve istatistikleri için viewer, `readLocalLaunchLogs` için `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 56 | Viewer envanteri, operator paket işlemleri, admin onarım, tatbikatlar, sistem geçişleri ve Linux kullanıcı yöneticisi çifti güncellemeleri |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Her işlem kendi kayıtlı kimliğini, imzasını veya seremoniye özgü kanıtını doğrular. [Sahip kurtarma](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + canlı insan oturumu / güvenilir yerel CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Viewer okumaları ve durdurma incelemeleri; operator yaşam döngüsü, başlatma incelemeleri ve sürüm kontrolleri; yönetici kayıtları, ana bilgisayar/taşıma/yerleştirme incelemelerini, yerel ağ geçidi yeniden yüklemelerini, hazırlanmış sürüm taşımalarını, incelenmiş eklemeli PostgreSQL taşımalarını ve makine kimlik bilgisi alıcı protokolünü yönetir |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Viewer envanteri, operator test önizlemesi, günlükler, derleme ve doğrulama (attestation), admin temizleme ve geçersiz kılmalar |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Özel yerel Unix soketi üzerinden örnek yöneticisi. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Operator oda eylemleri, tur kapsamlı araçlar ve yerel olarak bağlı bağdaştırıcılar (adapters). |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Kontrol düzlemi okumaları, kısıtlı onarım ve yalnızca makineye özel tatbikat işlemleri |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (okuma); operator/admin (veri alımı) |

Küme katılımı (cluster participation) denetleyicilerde, worker'larda ve tek başına çalışan daemon'larda sunulur:

| Dosya | Servis kimliği (Netron) | Metotlar | Rol kapısı |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | kimlik doğrulamalı okumalar ve yönetici çekilmesi (step-down) |

Ayrıca çekirdek süpervizör:

| Dosya | Servis kimliği | Metotlar | Rol kapısı |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | karma — bkz. [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Daemon, rol korumalı metrik arayüzünü sunar ve Titan sağlık servisini içe aktarır:

| Dosya | Servis kimliği | Metotlar | Rol kapısı |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Viewer/kontrol düzlemi okumaları (`getStorageStatus` dahil); operator/kontrol düzlemi `flush`; admin `cleanup` ve `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | herkese açık `live` ve `ready`, 5 ayrıntılı metot kontrol düzlemi okuma erişimi gerektirir |

`OmnitronMetrics`, her metot için yetkilendirme gerektirir. Belirli bir daemon'ın kimlik doğrulaması yapılmamış bir bağlantıya hangi tanılama metotlarını açtığını kontrol etmek için `omnitron doctor` komutunu kullanın. Gözlemlenen bu erişim yüzeyini `auth.anonymous-surface` olarak raporlar.

## Adlandırma kuralı {#naming-convention}

Çoğu servis kimliği, sürüm son eki olmayan `Omnitron<Subsystem>` PascalCase biçimini kullanır. `Health@1.0.0` bir istisnadır ve yeniden adlandırılmayacaktır: bu kimlik, modülü içe aktaran her uygulama için `@omnitron-dev/titan-health` tarafından bildirilen Netron'un kendi sürümlendirilmiş biçimidir; dolayısıyla değiştirilmesi omnitron'un yetkisinde değildir. Sorgulama yaparken sürüm son ekini de dahil edin.

## `availableServices` neleri listeler {#what-availableservices-lists}

Bir `query_interface` çağrısı başarısız olduğunda, daemon sahip olduğu kimlikleri günlüğe yazar. Bu liste bu sayfanın bir **üst kümesidir**: yönetilen uygulamalar kendi servislerini aynı Netron kayıt defterine kaydeder. Bir uygulama, daemon'ın kendi servislerinin yanı sıra `TransformWorker` servisini de kaydedebilir. Bu listede bir adın yer alması onun bir daemon servisi olduğunun kanıtı değildir; aynı şekilde bu sayfada yer almaması da bir eksiklik olduğu anlamına gelmez.

Servisleri Netron'un standart arayüz mekanizması üzerinden sorgulayın:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI ve web uygulaması arka planda tam olarak bunu yapar. Daemon servisleri için tipli istemci arayüzleri `@omnitron-dev/omnitron/dto/services` üzerinden yayınlanır (`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`, `IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`, `IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`, `IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`, `IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService` ve diğerleri dahil); ayrılmış yerel Unix soketlerindeki özel dahili daemon/guardian IPC servisleri (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`, `OmnitronPreservedDataOwner`) genel daemon veri yolu (bus) üzerinde sunulmaz.

## Servis bazlı özet {#per-service-summary}

Her alt bölüm doğrudan çağırabileceğiniz yöntemleri listeler. Tam parametre ve dönüş tipleri için `src/services/<name>.rpc-service.ts` dosyasına ve bu dosyanın içe aktardığı `src/shared/dto/` tiplerine başvurun.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Operatör tanımlı eşikler için uyarı kuralları ve iletimi (metrik değeri aştığında, uygulama N kez çöktüğünde vb.).

| Yöntem | Etki |
| ------ | ---- |
| `getRules()` | Tüm uyarı kuralları |
| `createRule(...)` | Yeni bir kural tanımla |
| `updateRule({id, expectedRevision?, ...})` | Bir kuralı güncelle (isteğe bağlı `expectedRevision` eşzamanlı düzenlemelere karşı koruma sağlar) |
| `deleteRule({id, expectedRevision?})` | Bir kuralı kaldır (isteğe bağlı `expectedRevision` ile `AlertRuleTarget`) |
| `getEvents({ruleId?, status?, limit?})` | Tetiklenen uyarı olayları |
| `acknowledgeAlert({alertId})` | Onaylandı (acknowledged) olarak işaretle (onaylayan kişi kimliği doğrulanmış oturumdan türetilir) |
| `getActiveAlerts({limit?, inboxFor?})` | Şu anda tetiklenen, çözülmemiş uyarılar (kullanıcı bazlı okunma durumunu yansıtmak için `inboxFor` geçin) |
| `markNotificationsRead({inboxFor, ids})` | Kullanıcı bazlı uyarı gelen kutusu okundu bilgilerini kalıcı hale getir (`viewer`+) |
| `getSummary()` | Toplu sayılar (açık / onaylanmış / çözülmüş) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Kullanıcı kimlik doğrulaması, oturum yönetimi, JWT üretimi.

| Yöntem | Etki |
| ------ | ---- |
| `signIn(credentials)` | Oturum başlatır; JWT + oturum kimliği döndürür |
| `validateToken({token})` | Bir JWT'yi doğrular; talepleri (claims) döndürür |
| `validateSession({sessionId})` | Bir oturum kimliğini doğrular |
| `refreshSession({sessionId})` | Oturumun geçerlilik süresini yeniler |
| `signOut({sessionId})` | Oturumu sonlandırır |
| `getActiveSessions()` | Çağıranın kendi etkin oturumlarını listeler |
| `changePassword({oldPassword, newPassword})` | Self-servis parola değişikliği |

`signIn`, `validateToken`, `validateSession`, `refreshSession` ve
`signOut` yöntemlerinin tamamı `allowAnonymous` erişimine sahiptir (oturum kimliği / token
kimlik bilgisidir). `getActiveSessions` ve `changePassword` ise
`@Public({ auth: true })` olarak işaretlenmiştir — kimliği doğrulanmış herhangi bir çağıran
kendi kimliği üzerinde işlem yapabilir (yönetici yetkisi gerektirmez).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Veritabanı yedekleme, geri yükleme ve zamanlama.

| Yöntem | Etki |
| ------ | ---- |
| `createBackup({database, compress?, operationId?})` | Tek bir veritabanının tek seferlik yedeğini alır |
| `createArtifactBackup({project, stack, kind, bucket?})` | Tek bir stack'in `storage-objects` (açık bucket ile) veya `tor-keys` verilerini yakalar |
| `createAllBackups(...)` | Kayıtlı tüm veritabanlarını yedekler |
| `createFullBackup(...)` | Veritabanı dışı durumu da içeren tam yedek alır |
| `listBackups({database?})` | Mevcut yedekleri listeler |
| `restoreBackup({backupId, operationId?})` | Bir yedekten geri yükleme yapar |
| `deleteBackup({backupId})` | Bir yedek dosyasını siler |
| `setSchedule({database, cron})` | Yinelenen yedeklemeleri yapılandırır |
| `getSchedule({database})` | Geçerli zamanlamayı okur |
| `listSchedules()` | Yapılandırılmış tüm zamanlamaları listeler |
| `getBackupStatus()` | Etkin veritabanı aktarım bütçesini, zamanlama sonuçlarını, sonraki çalışmaları ve stack kapsamını getirir |
| `removeSchedule({database})` | Bir zamanlamayı kaldırır |
| `listOperations()` | İncelenen bilinmeyen yedekler dahil olmak üzere bekleyen yedekleme ve geri yükleme kayıtlarını (receipts) listeler |
| `getOperation({id})` | Saklanan bir işlem kaydını (receipt) okur veya yoksa `null` döndürür |
| `cancelOperation({id, revision})` | Tam olarak incelenen işlem revizyonunun iptalini ister |
| `reconcileOperation({id, revision})` | Backend sahipliği kaybedildikten sonra saklanan yürütme kanıtlarını inceler; etkiyi asla yeniden oynatmaz |
| `acknowledgeUnknownBackup({id, revision, reason})` | Bilinmeyen sonucu ve geri yükleme kısıtlamasını korurken yeni bir yedeklemeye izin veren yönetici kararını kaydeder; 0.4.13 sürümünden itibaren kullanılabilir |

`omnitron backup` komutları tarafından yönlendirilir. Okuma işlemleri (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) `viewer` rolüyle kısıtlıdır;
her değiştirme işlemi `admin` gerektirir.

Bir işlem kimliği (operation ID) tek bir denemeyi tanımlar;
aynı kimliği yeniden kullanmak yedeklemeyi veya geri yüklemeyi tekrar çalıştırmaz. İptal veya uzlaştırma (reconciliation)
öncesinde en güncel işlem kaydını (receipt) okuyun: değişmiş bir revizyon reddedilir. İptal işlemi,
tamamlanma doğrulanmadığı sürece `cancelling` veya `unknown` döndürebilir ve geri yükleme tarafından
uygulanmış olan veritabanı yazma işlemlerini geri almaz. Uzlaştırma, kaydedilen yürütme kaynağını
gözlemler; eksik bir süreçten başarı çıkarımı yapamaz veya doğrulanmamış bir işlemi yeniden oynatamaz.
Yönetici incelemesi, kimliği doğrulanmış aktörü ve tam revizyonu kaydeder; bir arşivi
sertifikalandırmaz veya bir yürütücüyü durdurmaz. Çevrimiçi/çevrimdışı kabul koşulları ve uyumlu
çalışma zamanı gereksinimi için [bilinmeyen yedekleme incelemesi](./cli.md#backup-unknown-review) bölümüne bakın.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Eski uygulama bazlı işlem kayıtlarına uyumluluk erişimi.

| Yöntem | Etki |
| ------ | ---- |
| `deployApp({app, version, strategy?, deployedBy?})` | Reddeder: release/stack dağıtım iş akışını kullanın |
| `rollback({app, deployedBy?})` | Herhangi bir değişiklik yapmadan önce reddeder; stack iş akışı üzerinden önceki sürümü seçin |
| `getHistory({app?, limit?})` | Saklanan eski işlem kayıtları; etiketler yapıt (artifact) kanıtı değildir |
| `listDeployableApps()` | Boş liste: uygulama bazlı yapıt yürütücüsü yüklü değil |

Geçmiş strateji etiketleri, uygulanmış bir dağıtımın kanıtı olarak değil, kaydedilmiş istekler olarak saklanır.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Docker ve SSH genelinde Omnitron tarafından yönetilen hedeflerin keşfi.

| Yöntem | Etki |
| ------ | ---- |
| `discoverContainers()` | Yerel Docker'ı tara |
| `discoverNodes({hosts})` | Verilen host'ları SSH ile tara |
| `scanAll()` | Birleşik tarama |

`omnitron discover` tarafından kullanılır.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Netron üzerinden süreçler arası olay veri yolu (event bus). Web uygulaması canlı arayüz
güncellemeleri için buraya abone olur.

| Yöntem | Etki |
| ------ | ---- |
| `subscribe({channels, ...})` | Bir abone kaydeder; `subscriberId` döndürür |
| `unsubscribe()` | Çağıran bağlantıya ait aboneliği sonlandırır |
| `getStats()` | Abone sayısı |

Üç yöntemin tamamı görüntüleyicileri (viewers) kabul eder. Yayınlama daemon içinde dahili olarak gerçekleşir.

Tiplenmiş kanal sabitleri ve olay yükleri
`@omnitron-dev/omnitron/dto/events` içinden dışa aktarılır (`APP_EVENTS`, `INFRA_EVENTS`,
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

| Yöntem | Etki |
| ------ | ---- |
| `listNodes()` | Kayıtlı tüm düğümler |
| `getNode({nodeId})` | Tek bir düğümü incele |
| `getSummary()` | Toplu sağlık / sayılar |
| `registerNode(registration)` | Filoya bir düğüm ekle |
| `removeNode({nodeId})` | Kaldır |
| `setRole({nodeId, role})` | Bir düğümü yükselt / düşür |
| `drainNode({nodeId})` | Uç nokta yerleştirme bekletmesi uygula (`{ success, drainRevision }`); çalışan süreçler ayakta kalır |
| `resumeNode({nodeId, drainRevision})` | Düğüm güncel bir heartbeat (`<= 30s`) ve eşleşen `drainRevision` değerine sahip olduğunda yerleştirme bekletmesini temizle (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Çevrimdışı bir düğümdeki yerleştirme bekletmesini temizle ve düğümü çevrimdışı olarak işaretle (`admin`) |

Okumalar (`listNodes`, `getNode`, `getSummary`) `viewer` rolüyle;
envanter güncellemeleri ve yerleştirme bekletmeleri (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
`operator` rolüyle kısıtlıdır; `releaseOfflineNode` ise `admin` gerektirir. Zamanlayıcı (scheduler), kendi kaydına karşı yerel canlılığı (liveness) kaydeder.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Etkin sağlık yoklamaları (probes) — isteğe bağlı olarak HTTP / TCP / DB kontrolleri çalıştırır.

| Yöntem | Etki |
| ------ | ---- |
| `checkApp({appName, port?})` | Tek bir uygulamayı yokla |
| `checkApps()` | Tüm uygulamaları yokla |
| `checkInfrastructure()` | Postgres / Redis / vb. altyapıyı yokla |
| `checkAll()` | Tam platform sağlık raporu |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Sağlanan altyapı envanteri, konteyner kontrolü ve host sahipli ingress.

| Yöntem | Etki |
| ------ | ---- |
| `getState()` | Tam altyapı durumu (konteynerler, ortam değişkenleri, ağlar) |
| `listContainers({owner?}?)` | Yönetilen tüm konteynerler (isteğe bağlı `owner` filtresi) |
| `getConnectionInfo({service, project?, stack?})` | Mantıksal bir servis için çözümlenmiş host / port / kimlik bilgileri |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Tek bir konteynerin günlüklerini takip et (tail) |
| `startContainer({container, expectedContainerId?})` | Yönetilen bir konteyneri başlat (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Yönetilen bir konteyneri durdur (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Yönetilen bir konteyneri kaldır (`ManagedContainerTarget`) |
| `reviewStack` | Mevcut bir stack altyapısını mutabık kılmadan (reconciling) koruma açısından incele |
| `provisionStack` / `inspectHostServices` | Yürütücü host üzerindeki altyapıyı mutabık kıl veya incele |
| `observeHostStartup` | Komut satırlarını, günlükleri veya kimlik bilgilerini okumadan seçili host birimlerini yokla |
| `selectGatewayModule` | Alıcı durdurma altında tutulan bir ağ geçidinde incelenen Lua modülünü doğrula ve seç |
| `configureHostIngress` / `getHostIngress` | Ingress sahipliğini yapılandır veya yapılandırılmış/gözlemlenen durumu oku |
| `checkHostIngress` / `validateHostIngress` | Önerilen değişikliği incele ve yayınlama girdilerini doğrula |
| `applyHostIngress` / `removeHostIngress` | Nesil (generation) kontrolleriyle bir sahibin ingress yapılandırmasını yayınla veya kaldır |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Beklenen nesli kullanarak bir sahibi geri yükle veya bir devralmayı geri al |
| `recoverHostIngress` | Kesintiye uğramış bir ingress yayınlamasını kurtar |
| `observeStorage` / `storageActivity` | Yerel depolama boşluklarını, bağlama sınırlarını (`readyDecline?`) ve etkin/duraklatılmış depolama toplu iş rezervasyonlarını (`CONTROL_PLANE_READ_ROLES`) oku |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Sınırlı denetleyici depolama toplu iş biletlerini (`CONTROL_PLANE_ROLES`) incele, rezerve et, gönder ve kapat (settle); `observedSettlement: true`, `jobVersion` / `withdrawalDigest` bağlaması (`outstandingVersionDigest`, `outstandingTopology`, `declined`, `recovered`), yazma sonrası güncel `settleStorage({ ticket, outcome, snapshot?, recovery? })` ve `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })` aracılığıyla sahipsiz geri çekme işlemlerini destekler |

İzleyiciler (viewers) envanteri ve günlükleri okuyabilir. Konteynerleri başlatmak, durdurmak ve kaldırmak
bir operatör veya yönetici gerektirir. Bağlantı ayrıntıları, sağlama (provisioning), host incelemesi
ve ağ geçidi seçimi; operatörleri, yöneticileri ve kimliği doğrulanmış makineleri kabul eder.
Ingress yapılandırması, devralma geri alma ve kurtarma işlemleri `admin` veya `service_role` gerektirir.
Bir servis kimlik bilgisi yalnızca kendisini kabul eden yöntemlere yetki verir.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes entegrasyonu.

| Yöntem | Etki |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Pod'ları listeler |
| `getPod({name, namespace?})` | Tek bir pod getirir |
| `deletePod({name, namespace?})` | Pod'u siler |
| `getPodLogs({name, namespace?, tail?})` | Logların son satırlarını getirir |
| `listDeployments({namespace?})` | Deployment'ları listeler |
| `scaleDeployment({name, replicas, namespace?})` | Ölçeklendirir |
| `restartDeployment({name, namespace?})` | Sıralı yeniden başlatma yapar |
| `listServices({namespace?})` | Servisleri listeler |
| `execInPod({pod, command, namespace?})` | Pod içinde komut çalıştırır |

`omnitron k8s ...` ile çalıştırılır. Her yöntem `admin` yetkisi gerektirir.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Log sorgulama + akışı.

| Yöntem | Etki |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Logları filtreler |
| `getLogStats()` | Uygulama başına log boyutu + rotasyon istatistikleri |
| `getIngestionStats()` | Alınan / düşürülen toplamlar ve tampon derinliği |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | En eskiden yeniye son `tail` girdi (varsayılan 100) |
| `readLocalLaunchLogs({handles, ...})` | Onaylanan handle'lar ve başlatma penceresi için alıcı yerelindeki `logs` veritabanı satırlarını (`nodeId IS NULL`) sayfalar (`service_role`) |

`omnitron logs`, `queryLogs` veya `streamLogs` yöntemini çağırır. Tam metin
filtresinin `grep` değil `search` olduğuna ve `streamLogs` yönteminin bir
yoklama (poll) olduğuna dikkat edin; açık bir abonelik tutmaz, şu anki
zamana kadar olan bir sayfa döndürür.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Kayıtlı bir makineyi kontrol etmek, sağlık geçmişini incelemek veya yazılımını yönetmek için `OmnitronNodes` kullanın. İşlem sırası için [Linux dağıtımı ve kurtarma](./cluster.md#linux-system-delivery) bölümüne bakın.

| Yöntem kategorisi | Yöntemler |
| ----------------- | --------- |
| Envanter | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Kontroller | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Geçmiş | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Çeşitli | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Uzak daemon | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh ve telemetri | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Geçmiş veri onarımı (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Paket (bundle) işlemleri | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Uyarı iletim tatbikatı](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Pasif aşama kurtarma | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Sistem dağıtımı ve etkinleştirme | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `completeSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `sealSystemPreparation`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| Kullanıcı yöneticisi (user-manager) çifti güncellemeleri (admin) | `inspectUserEnrollment`, `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| Yükseltmeler | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Yönetilen arka uç dağıtımı (rollout) | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` (`KernelRolloutTarget` üzerinde `preflightSelectionRevision` alanını sunar) |

Web uygulamasının yeşil/sarı/kırmızı erişilebilirlik çubuklarını çizmek
için kullandığı çalışma süresi çubuğu (uptime-bar) mekanizmasını içerir.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Console, CLI ve yerel MCP tarafından paylaşılan Xec ve kabuk (shell) otomasyonu. Omnitron 0.4.13 sürümünden itibaren `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` ve çağıran tarafından üretilen kararlı çalıştırma kimlikleri (run ID) tek bir kalıcı yürütme sözleşmesini paylaşır. Tüm yöntemler `admin` yetkisi gerektirir; insan oturumu servis sınırında yeniden doğrulanır. Değişiklik işlemleri yürürlüğe girmeden önce bir denetim amacı (audit intent) kaydetmelidir.

| Yöntem | Etki |
| ------ | ------ |
| `createPipeline(definition)` | Bir pipeline tanımlar |
| `updatePipeline({id, definition, expectedRevision})` | Gözden geçirilen tanımı, kimliğini ve çalışma geçmişini koruyarak koşullu olarak değiştirir |
| `getPipeline({id, workspace?})` | Tek bir pipeline'ı, revizyonunu ve koşullu güncelleme yeteneğini okur |
| `listPipelines(query?)` | Kayıtlı tanımları listeler (isteğe bağlı sayfalama/filtre sorgusu) |
| `listWorkspace({project, stack?, limit?})` | Seçilen çalışma alanı için tanımları ve geçmiş çalıştırma özetlerini döndürür. Tanımlar güncel hedeflerini, çalıştırmalar ise kabul sırasında kaydedilen hedefleri kullanır. |
| `deletePipeline({id})` | Bir pipeline'ı kaldırır |
| `prepareRun({runId, id, expectedRevision, params?})` | Kararlı bir isteği yürütmeden kalıcı olarak kaydeder |
| `startRun({runId, expectedDigest, params?})` | Gözden geçirilen isteği bir kez üstlenir veya mevcut makbuzunu (receipt) kurtarır |
| `resumeRun({runId, expectedDigest, params?})` | Gözden geçirilen kontrol noktasından devam eder; tamamlanan işleri korur ve belirsiz etkileri engeller |
| `reconcileRun({runId})` | Dağıtım (dispatch) yapmadan uzak başlatma makbuzlarını inceler; hedef yakınsamasını veya bilinmeyen sonucu korur |
| `executePipeline({runId, id, expectedRevision, params?})` | Aynı kararlı run-ID sözleşmesi üzerinden hazırlar ve başlatır |
| `cancelRun({runId})` | İptal isteği gönderir ve sahip olunan yürütmeyi bekler |
| `getRunStatus({runId})` | Adım başına sınırlı çıktı ve tanılama bilgileriyle tek bir çalıştırmayı getirir |
| `listRuns({pipelineId?, limit?})` | Sınırlı geçmiş özetleri; adım çıktılarını ve parametreleri hariç tutar |
| `inspectPhysicalRestore({project, stack, ...})` | Fiziksel bir PostgreSQL geri yükleme provasını ve kaydedilmiş kanıtlarını inceler |

Yürütme sınırları, revizyon incelemesi, iptal ve hata kurtarma için [Xec otomasyonu](./automation.md) bölümüne bakın. `kind: "release"` adımı bir `PipelineReleaseTarget` taşır: kayıtlı proje, stack, uygulama, üretici yapay nesne (artifact) kimliği ve pakete göreli derlenmiş giriş noktası. Çalıştırılabilir dosyayı doğrulanmış yerleşik sahip (resident owner) sağlar. Deneme başına tutulan `PipelineReleaseExecution` kayıtları, gözlemlenen kurulum ve sahip kanıtlarını kaydedilmiş tanımdan ayrı tutar. Bkz. [sabitlenmiş sürüm adımları](./automation.md#execute-a-pinned-release). Bir alt süreç (child process), güvenilmeyen ajan kodu için bir sandbox değildir.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` yalnızca yönetici (`admin`) içindir:
bootstrap bildirimlerini sınırlandırılmış alt süreçlerde yakalar ve son başarılı anlık görüntüyü kalıcı hale getirir.
`refreshed` ve uygulama bazında `failures` döndürür; hata durumunda önceki üst veriyi korur.
Görüntüleyici (`viewer`) işlemleri olan `getTopology` ve `getTopologyWorkspace`, bootstrap kodunu içe aktarmadan bildirim kaynağını, yakalama zamanını ve kapsam uyarılarını raporlar. Bkz.
[bildirim kapsamı](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })`, açıkça çağrılan bir görüntüleyici (`viewer`) işlemidir. Saklanan arşiv karmalarını ve bayt sayılarını sürüm kataloğuyla karşılaştırır, değiştirilmiş kurulu giriş noktalarını ve framework derleme üst verilerini raporlar ve hiçbir zaman başlatma alındısı oluşturmaz. Düğüm tarafındaki karşılığı olan `OmnitronDaemon.inspectInstalledArtifacts({ names })`, kanonik sahip envanter anahtarlarını kabul eder ve insan okuyucuların yanı sıra kimliği doğrulanmış küme servis kimliklerine de izin verir. Her ikisi de salt okunurdur, sınırlandırılmıştır ve durum yoklamasında yer almaz. Bkz. [sürüm kanıtı](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` bir görüntüleyici (`viewer`) işlemidir. Uygulama bootstrap'larını sağlamadan veya içe aktarmadan zaman damgalı ön koşul kontrollerini, planlanan değişiklikleri ve açıkça doğrulanmamış kapsamı döndürür. İçe aktarılan yapılandırma adları Start ile aynı çalışma zamanı kapsamına çözümlenir; rapor genel proje ve stack adlarını korur. Eşzamanlı okuyucular devam eden tek bir incelemeyi paylaşır. Bkz.
[başlatma öncesi hazırlık](./console.md#stacks).

Proje ve stack kayıt defteri; sürüm kontrollerini, hesap işlemlerini, altyapı sahipliğini ve düğüm bazlı yaşam döngüsü alındılarını sunar.

| Yöntem kategorisi | Yöntemler |
| ----------------- | --------- |
| Projeler | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Proje uygulamaları ve topoloji | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Hedef çalışma alanı | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Stack envanteri | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Yaşam döngüsü | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Altyapı sahipliği | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Ana makine yapılandırması | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Stack hesapları | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Alıcı durdurma ve sürdürme | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Alıcı yönlendirme ve devretme | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Yerleştirme | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Sürüm hazırlama | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Geçiş ve kurtarma | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Dağıtım | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` ve `migrateRelease` (yalnızca yöneticiye özeldir), hazırlanmış yerel sürüm geçişlerini program bazlı defterlerle korunan PostgreSQL bağlamalarına karşı gözden geçirir ve çalıştırır (`reviewStackMigrations`/`migrateStack`/`getStackMigration` tarafından reddedilir). `dispatchReviewedRelease` (yalnızca yöneticiye özeldir), sürdürülebilir sürüm dağıtımı için tek kullanımlık denetleyici deneme sayaçlarını bağlar; `checkRelease`/`deployReviewedRelease`, `infrastructure: 'preserve'` altında `applicationChange` (`{ add }` veya `{ returnOf }`) kabul eder ve `stackMaintenance` ek olarak `userHold` ile gözden geçirilmiş kullanıcı çifti bakım eylemlerini (`'review' | 'hold' | 'verify' | 'release'`) destekler (`UserMaintenanceReceipt` ve `holdReview` döndürür).

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
yalnızca yönetici (`admin`) içindir. `review` olmadan, bağlı çalışma dizini ve korunan kapsayıcıya karşı iki farklı 40 karakterlik Git commit'i arasındaki tek bir `lua/*.lua` değişikliği için yerel çalışma ağacı ağ geçidi yeniden yüklemesini önizler (`operation: 'reload'` veya `'adopt'`). `retainedStop` (devre dışı bırakılmış yerel bir stack üzerinde tamamlanmış mevcut `--keep-infrastructure` durdurmasının küçük harfli v4 UUID'si) geçirildiğinde, uygulamaları başlatmadan soğuk bir çalışma dizini ağ geçidini inceler (`savedStart: null`, `launch: 'separate-review-required'`). Döndürülen 64 karakterlik SHA-256 `review` özetinin geçirilmesi tam olarak bu geçişi uygular ve yerel yolları, dosya içeriklerini veya worker gözlemlerini kaydetmeden `project.infrastructure.reload-gateway` denetim kaydını (varsa `retainedStop` dahil) oluşturur.

`reviewGatewayPreparation` ve `retryPublishedApplications` (her ikisi de yalnızca yöneticiye özeldir), reddedilen bir doğrudan ağ geçidi yüklemesinin ardından gözden geçirilmiş kurtarmayı koordine eder.
`reviewGatewayPreparation`, bir ana makine kiralaması altında her iki kurulu uygulama ağacını, doğrudan seçiciyi, hizmet veren nesli ve ret kanıtlarını doğrular ve `{ gatewayReview }` döndürür. `gatewayReview` değerinin `retryPublishedApplications` yöntemine geçirilmesi; uygulamaları yeniden kurmadan, seçiciyi değiştirmeden veya ağ geçidini yeniden yüklemeden tek bir yalnızca statik yeniden deneme gerçekleştirir.

`updateProject({ name, path })`, proje adını, kayıt geçmişini, etkin stack ayarlarını ve çalışma alanı ad alanını koruyarak kayıtlı konumu değiştirir.
Dizin temel adı bir yeniden adlandırma isteği değildir. Bir projeyi başka bir sürüm dizinine taşımadan önce çalışan/başlamakta olan stack'leri durdurun. Yapılandırma bir sonraki başlatmada yeni yoldan yeniden yüklenir. Reddedilen bir yol, kaydı değiştirmeden bırakır.
Güncellemeler için değiştirilemez bir sürüm dizini kullanın; aksi halde değiştirilebilir bir `current` sembolik bağlantısı, süreç tanımları ile kurulu paket kimliklerinin uyumsuz olmasına yol açabilir.

Roller: tüm okuma işlemleri (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) `viewer` rolünü gerektirir; `startStack`, `stopStack` ve `resumeInstalledStack` işlemleri `operator`; proje CRUD (`addProject`, `updateProject`, `removeProject`) ve stack CRUD (`createStack`, `deleteStack`) işlemleri `admin` rolünü gerektirir. Hedef mutasyonları (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) da `admin` gerektirir. Bunlar yürütülebilir dağıtım yapılandırmasını değil, hedef niyetini kalıcı hale getirir. Bkz. [çalışma alanı sözleşmesi](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` ve
`stopStack({ project, stack, review?, keepInfrastructure? })` aynı katı mantıksal modu paylaşır. Belirtilmediğinde veya `false` olduğunda, uygulamalar durduktan sonra stack'in kapsayıcılarını kaldırır; `true` olduğunda ise kapsayıcıları ve sahipliklerini korur. Dizeler, sayılar ve `null` geçersizdir. Mod; inceleme özetinin, düğüm planının ve imzalı küme izninin bir parçasıdır; modun değiştirilmesi incelemeyi geçersiz kılar. Onaylanan bir koruma alındısı `keepInfrastructure: true`, `keptContainers` ve boş bir `removedContainers` listesi kaydeder.
Genel `stopOperation.keepInfrastructure` alanı, seçilen modu sayfa ve arka uç yeniden yüklemeleri boyunca taşır. Altyapının korunması sürüm seçimini muhafaza eder ancak tıpkı tam bir durdurmada olduğu gibi otomatik uygulama başlatmayı devre dışı bırakır. Yöneticiye özel bir yürütme yolu eklemez veya bir görüntüleyiciye değişiklik yapma izni vermez.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Şifrelenmiş gizli veri CRUD işlemleri.

| Yöntem | Etki |
| ------ | ---- |
| `get({key})` | Şifresini çöz ve bir adet oku |
| `set({key, value})` | Şifrele ve sakla |
| `delete({key})` | Kaldır |
| `list()` | Anahtarları listele (değerler gizlidir) |
| `generate({key, bytes?, encoding?})` | Düz metnini döndürmeden rastgele bir gizli veri üret ve sakla |
| `copy({from, to})` | Düz metnini açığa çıkarmadan bir gizli veriyi kasa anahtarları arasında kopyala |

Her zaman `admin` rolüyle sınırlandırılmıştır.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Daemon'lar arası durum senkronizasyonu (servisten servise, küme modunda kullanılır).

| Yöntem | Etki |
| ------ | ---- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Bekleyen senkronizasyon verilerini çek |
| `issueAlertDrill()` | Kimliği doğrulanmış denetleyici için worker üzerinde işaretli bir test olayı kuyruğa al |
| `inspectAlertDrill(ticket)` | Orijinal bilet için worker kanıtlarını oku. Her iki tatbikat yöntemi de `service_role` gerektirir. |
| `ackDrained({ids, receipt?})` | Çağrı sahibinin kalıcı olarak aldığını onayla |
| `getSyncStatus()` | Geçerli senkronizasyon durumu |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Saklanan geçmiş metriklerin sınırlandırılmış bir sayfasını oku; yönetici veya servis kimliği |
| `acknowledgeReconciliation({proofs})` | Saklanan kanıtları yüke bağlı veritabanı kanıtlarına göre uzlaştır (yalnızca servis kimliği) |

`drainBuffer` ve `readUnverifiedMetrics` yöneticileri ve kimliği doğrulanmış makineleri kabul eder. Yalnızca `service_role` boşaltılmış bir yığını onaylayabilir veya geçmiş kanıtları uzlaştırabilir. Yöneticiler denetleyici üzerindeki `OmnitronNodes.reconcileNodeMetrics` aracılığıyla kayıtları inceler ve onarır. Varsayılan davranış incelemedir. Onarım için `restore: true` parametresini geçirin. Denetleyici her yığını kendi kimliği doğrulanmış düğüm bağlantısına bağlar. Tüm Console okuma rolleri ve kimliği doğrulanmış makine `getSyncStatus` yöntemini çağırabilir.

Üretim çoğaltması, her bir slave düğümden `drainBuffer` yığınlarını çekmek için master düğümün kimliği doğrulanmış mesh bağlantısını kullanır. Master, `ackDrained` çağrısını yapmadan önce bir yığını işleyip içeri alır; bekleyen girdiler onaylanana kadar yeniden deneme için kullanılabilir kalır.
Reddedilen girdiler bekleyen durumda kalır. Kalıcı olarak atılan girdiler hata olarak günlüğe kaydedilir ve açıkça onaylanır.

Çoğaltmayı tanılarken bekleyen girdileri, son onayı, düğüm erişilebilirliğini ve mesh günlüklerini inceleyin.
Erişilemeyen bir okuma değeri boş bir birikmiş iş değil, bilinmeyen durumdur.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Ana makine envanteri.

| Yöntem | Etki |
| ------ | ---- |
| `getSnapshot({ fresh?, section? }?)` | Ana makine CPU, bellek, bağlama noktaları, harici arayüzler, kapsayıcılar ve çalışan daemon bilgileri. Önbelleğe alınmış anlık görüntü eskidiğinde güncel bir okuma tek bir ortak toplamayı bekler; hafif bir `DiskSnapshot` için `{ fresh: true, section: 'disks' }` geçirin. |

Web uygulaması bunu ana makine bilgi kartı için kullanır.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Yöntem | Rol | Etki |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Ana düğümdeki (master) yetkili okuyucular ve makine eşleri için aktarım (relay) istatistikleri |
| `previewReset({ scope })` | `admin` | Etkilenen tablo boyutlarını (`TelemetryResetPreview`) önizle ve 2 dakika geçerli tek kullanımlık bir inceleme UUID'si oluştur |
| `resetHistory({ scope, review })` | `admin` | Bağlı incelemeyi doğrula, seçili tabloları temizle (truncate) ve `telemetry.reset` denetim makbuzunu tek bir işlemde (transaction) kesinleştir (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Kaybolan bir onay yanıtından sonra kesinleştirilmiş `TelemetryResetResult` kaydını (veya `null`) sorgula |

Worker'lar günlük ve metrik replikasyonu için kimliği doğrulanmış `OmnitronSync` protokolünü kullanır; bir denetleyici (controller) kesinleştirilmiş veriyi onaylar (bkz. [replikasyon kanıtı](./cluster.md)).

Sıfırlama işlemleri, denetim depolaması etkinleştirilmiş bir PostgreSQL denetleyicisi gerektirir (worker/slave düğümler ve yalnızca SQLite kullanan arka plan servisleri bunları reddeder). Her inceleme çağıranın `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) ve veritabanı/tablo kimliğine (`oid` ve `pg_relation_filenode`) bağlanır, 120 saniye sonra süresi dolar ve veritabanı yürütmesi başlamadan önce tüketilir.

Paylaşılan DTO'lar ve çalışma zamanı tür koruyucuları (type guards) `@omnitron-dev/omnitron/dto/services` üzerinden dışa aktarılır: `ITelemetryResetService`, `TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`, `TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`, `isTelemetryReview`, `isTelemetryResetPreview` ve `isTelemetryResetResult`. Bkz. [`omnitron telemetry reset`](./cli.md#telemetry-reset) ve [Telemetri geçmişini sıfırlama](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Denetleyiciler (controllers), worker'lar ve bağımsız arka plan servisleri (daemons) katılımlarını bildirir. Kayıtlı bir denetleyici ek olarak PostgreSQL kira bilgisini (lease) de bildirir.

| Yöntem | Etki |
| --- | --- |
| `getClusterState()` | Yetki, neden, kalıcı dönem (durable epoch), kira tazeliği, gözlemlenen lider ve eş sayısı |
| `stepDown()` | Yerel olarak yetkiyi düşür ve bu denetleyicinin dönemini (epoch) serbest bırak |
| `isLeader()` | Bu düğümün doğrulanmış güncel bir kiraya sahip olup olmadığı |

Tüm okuma işlemleri viewer/operator/admin rolü veya bir kontrol düzlemi (control-plane) servis kimliği gerektirir. Yetki düşürme (step-down) için yönetici (administrator) yetkisi gerekir. Önceki anonim oylama ve kalp atışı (heartbeat) yöntemleri kaldırılmıştır. Bir kira gözlemi uzak etkiler için bir yalıtım bariyeri (fence) değildir; bkz. [küme koordinasyonu](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Dağıtık iz (trace) alımı + sorgulama.

| Yöntem | Etki |
| ------ | ---- |
| `ingestSpan(span)` | Tek bir span gönder |
| `ingestBatch({spans})` | Birden fazla gönder |
| `getTrace({traceId})` | Tek bir iz |
| `queryTraces(filter)` | Servis / işlem / süre / etiketler / zaman aralığına göre filtrele |
| `getServiceMap()` | Türetilmiş servis çağrı topolojisi |

## Yetkilendirme rolleri özeti {#auth-role-recap}

| Rol         | Üyeler                             | Tipik yetki |
| ----------- | ---------------------------------- | ----------- |
| `viewer`    | `viewer`, `operator`, `admin`      | Salt okunur inceleme |
| `operator`  | `operator`, `admin`                | Yaşam döngüsü + ölçeklendirme |
| `admin`     | yalnızca `admin`                   | Keyfi komut yürütme, otomasyon, SSH, kapatma, gizli anahtarlar, rol değişiklikleri |
| anonim      | soket erişimi olan herkes          | `ping` ve herkese açık oturum açma/oturum uç noktaları |

Aynı servis üzerindeki yöntemler farklı roller gerektirebilir:
- `OmnitronAuth.signIn` anonimdir;
  `OmnitronAuth.getActiveSessions` kimliği doğrulanmış herhangi bir çağıran gerektirir
  (`@Public({ auth: true })`), çağıranın kendi kimliği üzerinde çalışır
  — admin yetkisiyle kısıtlı değildir.
- `OmnitronProject.listProjects` için viewer;
  `OmnitronProject.startStack` için operator; `OmnitronProject.deleteStack`
  için admin rolü gerekir.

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

Aynı kod, URL'yi değiştirerek (`tcp://server:9700`) uzak bir arka plan servisine karşı da çalışır. `@omnitron-dev/omnitron/dto/services` ayrıca `isLostRpcAcknowledgement` (belirsiz aktarım kaybını doğrulanmış RPC reddinden ayırt eder), `LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`, `defaultProjectStarterNeeds`, `isProjectStarterNeeds` ve `projectStarterOptions` dahil olmak üzere paylaşılan kontrol düzlemi yardımcılarını dışa aktarır.

### Yalnızca istek odaklı önyükleme bildirimleri — `defineRequestOnly` {#define-request-only}

Mühürlü bir önyükleme yapıtının (bootstrap artifact), yan etkili arka plan görevlerini açık doğrulamaya kadar ertelerken kaydırılmış bir port ofseti üzerinden istek kabul etmesi gerektiğinde, tanımını `@omnitron-dev/omnitron` üzerinden `defineRequestOnly(input, spec)` (`RequestOnlyDefinition`, `RequestOnlySpec`) ile dışa aktarın. Bu işlev, dinleyici portu veya dışa açık topolojisi olmayan yalnızca arka plan modüllerini filtreler, `spec.portOffset` değerini uygular ve meta veri okuyucuları ile sıradan süreç sahiplerinin ertelenmiş worker'ları yanlışlıkla başlatamaması için yaşam döngüsü kancalarını (lifecycle hooks) mühürler.

## Kaçınılması gereken yaklaşımlar {#anti-patterns}

- **Durum değiştiren yöntemleri RBAC olmadan herkese açık TCP düzlemi üzerinden çağırmak.** Operatör düzeyindeki yöntemler uygulama durumunu değiştirir — yalnızca uygun kimlik doğrulamanın arkasında dışa açın.
- **RPC üzerinde uzun süren çağrılar yapmak.** Bazı yöntemler (dağıtım, yedek geri yükleme) dakikalarca sürebilir — uzun süre açık tutulan bir RPC yerine başlat-ve-izle (fire-and-forget) kalıplarını (çalıştırmayı başlatın; durumu yoklayın) tercih edin.
- **Arka plan servisine kimliği doğrulanmamış telemetri göndermek.** Yönetilen worker'lar replikasyon kayıtlarını giden kutularında (outbox) tutar. Teslimatı kayıtlı düğüm ve kalıcılık makbuzları üzerinden izleyin.
- **`OmnitronSync`'i herkese açık bir API olarak görmek.** Bu, arka plan servisleri arası iç iletişim altyapısıdır. Şekli sürümler arasında bildirim yapılmaksızın değişebilir.

## Sürüm ve denetim servisleri {#release-and-audit-services}

`OmnitronRelease`; `preflight`, `list`, `get`, `getLog`, `builds`, `getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` ve `deployments` yöntemlerini sunar. Operatörler, bir derleme (build) başlatmadan önce istenen proje revizyonundaki test seçimini incelemek için `previewTests` yöntemini kullanabilir. `prune` (yalnızca admin) isteğe bağlı bir `project` kapsamı kabul eder; denetim geçmişinin yanı sıra etkin yığın seçimlerini (`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` ile worker veya tüketici kanıtlarını) korur, eski `apply: true` parametresini reddeder ve yapıtları silmeden önce önizlemenin döndürdüğü 64 karakterlik hex `review` özetini gerektirir. Denetleyicinin varsayılan özel sürüm deposunda (`OMNITRON_RELEASES_DIR` ayarlanmadığında ve etkin ya da kuyrukta bekleyen derleme olmadığında), onaylanan uygulama dağıtımları ayrıca geri alma (rollback) hedeflerini, `statics/` ağ geçidi yollarını, bildirim (manifest) kimliğini ve hazırlık günlüklerini koruyarak (`release.retention.archived` veya `release.retention.deferred` denetim kayıtları oluşturarak) referans verilmemiş eski uygulama arşivlerini otomatik olarak emekliye ayırır. Derleme yürütmesi ve yapıt durumu dağıtım geçmişinden ayrıdır. İş akışı için bkz. [Sürümler ve doğrulama](./releases.md).

`OmnitronAudit`, her ikisi de yöneticilere (administrators) kısıtlı olan `available` ve `list` yöntemlerini sunar. Boş bir sonucu hiçbir işlemin gerçekleşmediğinin kanıtı olarak yorumlamadan önce kullanılabilirliği kontrol edin. Denetim izi, kontrol düzlemi değişikliklerini kimin talep ettiğini ve sonuçlarını kaydeder.

## Console yönetimi ve SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. İşlemler, denetim ve iptal mekanizmaları için bkz. [Console erişimi](./access.md).

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Sahiplik, ana bilgisayar doğrulaması ve sınırlı ikili G/Ç (binary I/O) için bkz. [SSH çalışma alanı](./terminal.md). Her iki servis de ana düğümde (master) kayıtlıdır; uygulama kullanıcı yönetimi API'leri değildir.

## Ek arka plan servis yöntemleri {#additional-daemon-service-methods}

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

| Dosya | Servis kimliği | Yöntemler | Rol kısıtı |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + aktif insan oturumu / güvenilir yerel CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | kimliği doğrulanmış örgü (mesh) servis kimliği |

`OmnitronFiles`, yalnızca ana düğümde çalışan yönetici API'sidir: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Her çağrı insan yetkisini yeniden doğrular; değişiklikler ve içerik okumaları denetim amacı (audit intent) gerektirir.

`OmnitronFileNode.invoke` her düğümde çalışır ve v1 tipli dosya protokolünü yalnızca kimliği doğrulanmış kontrol düzlemi servis eşleri için kabul eder. İşletim sistemi erişimini, özel hazırlık (staging) alanını ve kalıcı yazma makbuzlarını uygular. Bir tarayıcı veya uygulama RPC vekili değildir. Bkz. [Dosya çalışma alanı](./files.md).


`OmnitronProject` içindeki alıcı durdurma, devam ettirme, yönlendirme ve devretme (handoff) işlemleri yalnızca kimliği doğrulanmış bir makine kimlik bilgisini kabul eder. `stopStack` ve `resumeInstalledStack` bunları bir operatör adına koordine eder. Düğümler bir etkiyi uygulamadan önce sahiplik ve kabul (admission) doğrulaması yapar. Kalıcı makbuzları bir aktarım kesintisinden sonra denetleyici tarafından erişilebilir durumdadır.

`OmnitronProject` ayrıca altı yöntem (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) aracılığıyla incelenmiş eklemeli (additive) PostgreSQL göçlerini koordine eder; yazıcı yalıtımını (writer fencing) ve kalıcı sonuç depolamasını alıcının bağımsız yerel Unix soketi tabanlı `OmnitronPreservedDataOwner` servisine (`@omnitron-dev/omnitron/recovery-review` içindeki `serveMigrationDataOwner`) devreder. `OmnitronFlows`, özel gelen kutusu okundu bilgilerini Netron üzerinden (`daemon.inbox_changed`) senkronize etmek için `OmnitronAlerts.markNotificationsRead` ile birlikte ek olarak `markNotificationsRead` (ve `notifications` üzerinde `inboxFor`) yöntemini sunar. `OmnitronInfra` üzerindeki konteyner değişiklikleri, eski bir eylemin yeniden oluşturulmuş bir konteyner üzerinde işlem yapamaması için `ManagedContainerTarget` (`expectedContainerId`) kabul eder. Bkz. [İncelenmiş eklemeli PostgreSQL göçleri](./migrations.md#reviewed-additive-postgres-migrations).

## Ayrıca bakınız {#see-also}

- [Arka plan servisi](./daemon.md) — `OmnitronDaemon` servisi + yetkilendirme modeli
- [Mimari](./architecture.md) — bu servislerin bulunduğu yerler
- [CLI](./cli.md) — komutların çoğu doğrudan buradaki bir yöntemle eşleşir
- [Console](./console.md) — web uygulaması aynı servisleri kullanır
