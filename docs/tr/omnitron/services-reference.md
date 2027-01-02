---
sidebar_position: 6
id: "tr/omnitron/services-reference"
slug: "/tr/docs/omnitron/services-reference"
title: "Servisler referansı"
description: "Daemon tarafından sunulan her RPC servisi — adlar, metotlar ve roller."
locale: "tr"
canonicalId: "omnitron/services-reference"
canonicalSha256: "fed6ccf779dcd643"
---

# Servisler referansı {#services-reference}

Aşağıdan [indekslenmiş kaynak](../reference/api-index.mdx) için servis kimliğini ve genel metot sayısını inceleyebilirsiniz. Bir istemcinin hangi çağrıları yapabileceğini roller, aktarım kısıtlamaları ve etkin modüller belirler. Yerel bir yönetici ile kayıtlı bir eş, akış aktarımını incelemek için farklı servisler kullanır. [Daemon kimlik doğrulaması](./daemon.md#auth-flow)

Bu sayfayı web sitesi deposu kök dizininden, örnek yolu ayrı olarak edindiğiniz
Omni kaynak kodu kopyanızla değiştirerek yeniden doğrulayın:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Bu kontrol, daemon ve içe aktarılan Titan sağlık servisinden her servis sınıfını ve kendi `@Public` metotlarını okur, ardından bunları tabloyla karşılaştırır. Bkz.
[kaynak kodu alma talimatları](../community/contributing.md#work-on-the-documentation).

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
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (abone ol, abonelikten çık, istatistikler) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Viewer okumaları, operator envanter ve yerleşim bekletmeleri (`drainNode`/`resumeNode`), admin çevrimdışı sürüm çıkarma |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operatörler grafikleri önizler ve oda önerileri gönderir. Yöneticiler etkinleştirmeleri, teslimatları ve okundu bilgilerini yönetir. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Yönetici hazırlar, davet eder, iptal eder, teslim eder ve alıcı denetleyicinin alındısını kontrol eder. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Eş yoklaması ve alındısı için kayıtlı servis kimliği ve aktarım kabulü. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 28 | Viewer envanter ve depolama gözlemleri, operator konteyner kontrolü, kontrol düzlemi depolama kabul ve ret korumaları, kısıtlı ana makine ve ağ geçidi eylemleri |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | günlük sorguları ve istatistikler için viewer, `readLocalLaunchLogs` için `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 57 | Viewer envanteri, operator paket işlemleri, admin onarım, tatbikatlar, sistem geçişleri, hazırlık yeniden doğrulama ve Linux kullanıcı yöneticisi çifti güncellemeleri |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Her işlem kendi kayıtlı kimliğini, imzasını veya törene özgü kanıtını kontrol eder. [Sahip kurtarma](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + canlı insan oturumu / güvenilir yerel CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Viewer okumaları ve durdurma incelemeleri; operator yaşam döngüsü, başlatma incelemeleri ve sürüm kontrolleri; yönetici kayıtları, ana makine/geçiş/yerleşim incelemelerini, yerel ağ geçidi yeniden yüklemelerini, hazırlanmış sürüm geçişlerini, incelenmiş eklemeli PostgreSQL geçişlerini ve makine kimlik bilgisi alıcı protokolünü yönetir |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Viewer envanteri, operator test önizlemesi, günlükler, derleme ve tasdik, admin temizleme ve geçersiz kılmalar |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Özel yerel Unix soketi üzerinden örnek yöneticisi. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Operator oda eylemleri, tur kapsamlı araçlar ve yerel olarak bağlı bağdaştırıcılar. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Kontrol düzlemi okumaları, kısıtlı onarım ve yalnızca makinelere özel tatbikat işlemleri |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (okuma); operator/admin (veri alımı) |

Küme katılımı; denetleyiciler, çalışan düğümler ve bağımsız daemon'lar üzerinde sunulur:

| Dosya | Servis kimliği (Netron) | Metotlar | Rol kapısı |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | kimliği doğrulanmış okumalar ve yönetici görevden çekilmesi |

Ayrıca çekirdek denetleyici:

| Dosya | Servis kimliği | Metotlar | Rol kapısı |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | karma — bkz. [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Daemon, rol korumalı metrik cephesini sunar ve Titan sağlık servisini içe aktarır:

| Dosya | Servis kimliği | Metotlar | Rol kapısı |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Viewer/kontrol düzlemi okumaları (`getStorageStatus` dahil); operator/kontrol düzlemi `flush`; admin `cleanup` ve `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | genel `live` ve `ready`, 5 ayrıntılı metot kontrol düzlemi okuma erişimi gerektirir |

`OmnitronMetrics` her metot için yetkilendirme gerektirir. Belirli bir daemon'ın kimliği doğrulanmamış bir bağlantıya hangi tanılama metotlarını sunduğunu kontrol etmek için `omnitron doctor` komutunu kullanın. Gözlemlenen erişim yüzeyini `auth.anonymous-surface` olarak raporlar.

## Adlandırma kuralı {#naming-convention}

Çoğu servis kimliği, sürüm soneki olmadan `Omnitron<Subsystem>` PascalCase biçimini
kullanır. `Health@1.0.0` bunun istisnasıdır ve yeniden adlandırılmayacaktır:
bu kimlik, modülü içe aktaran her uygulama için `@omnitron-dev/titan-health` tarafından
bildirilen Netron'un kendi sürümlenmiş biçimidir; dolayısıyla bunu değiştirmek
omnitron'a ait değildir. Sorgularken soneki dahil edin.

## `availableServices` neleri listeler {#what-availableservices-lists}

Bir `query_interface` başarısız olduğunda, daemon sahip olduğu kimlikleri günlüğe kaydeder.
Bu liste bu sayfanın bir **üst kümesidir**: yönetilen uygulamalar kendi
servislerini aynı Netron kayıt defterine kaydeder. Bir uygulama,
daemon'ın kendi servislerinin yanı sıra `TransformWorker` servisini de kaydedebilir.
Bu listedeki bir ad bunun bir daemon servisi olduğunun kanıtı değildir ve bu
sayfada yer almaması da bir eksiklik olduğu anlamına gelmez.

Servisleri Netron'un standart arayüz mekanizması üzerinden sorgulayın:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI ve web uygulaması arka planda tam olarak bunu yapar. Daemon servisleri için
tiplenmiş istemci arayüzleri `@omnitron-dev/omnitron/dto/services` altından yayımlanır
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`,
`IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`,
`IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`,
`IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`,
`IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService`
ve diğerleri dahil); özel yerel Unix soketleri üzerindeki dahili daemon/guardian
IPC servisleri (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`,
`OmnitronPreservedDataOwner`) genel daemon veri yolu üzerinde sunulmaz.

## Servis bazında özet {#per-service-summary}

Her alt bölüm doğrudan çağırabileceğiniz metotları listeler. Tam parametre ve dönüş tipleri için `src/services/<name>.rpc-service.ts` dosyasına ve bu dosyanın içe aktardığı `src/shared/dto/` tiplerine başvurun.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Operatör tarafından tanımlanan eşikler için uyarı kuralları ve iletimi (metriğin değeri aşması, uygulamanın N kez çökmesi vb.).

| Metot | Etki |
| ------ | ------ |
| `getRules()` | Tüm uyarı kuralları |
| `createRule(...)` | Yeni bir kural tanımlar |
| `updateRule({id, expectedRevision?, ...})` | Bir kuralı günceller (isteğe bağlı `expectedRevision` eşzamanlı düzenlemelere karşı koruma sağlar) |
| `deleteRule({id, expectedRevision?})` | Bir kuralı kaldırır (isteğe bağlı `expectedRevision` ile `AlertRuleTarget`) |
| `getEvents({ruleId?, status?, limit?})` | Tetiklenen uyarı olayları |
| `acknowledgeAlert({alertId})` | Onaylandı olarak işaretler (onaylayan kullanıcı kimliği doğrulanmış oturumdan türetilir) |
| `getActiveAlerts({limit?, inboxFor?})` | Şu anda tetiklenen, çözülmemiş uyarılar (kullanıcı bazında okunma durumunu yansıtmak için `inboxFor` geçin) |
| `markNotificationsRead({inboxFor, ids})` | Kullanıcı bazında uyarı gelen kutusu okundu bilgilerini kalıcı olarak kaydeder (`viewer`+) |
| `getSummary()` | Toplu sayılar (açık / onaylanmış / çözülmüş) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Kullanıcı kimlik doğrulaması, oturum yönetimi, JWT üretimi.

| Metot | Etki |
| ------ | ------ |
| `signIn(credentials)` | Oturum başlatır; JWT + oturum kimliği döndürür |
| `validateToken({token})` | Bir JWT'yi doğrular; claim'leri döndürür |
| `validateSession({sessionId})` | Bir oturum kimliğini doğrular |
| `refreshSession({sessionId})` | Oturumun geçerlilik süresini yeniler |
| `signOut({sessionId})` | Oturumu sonlandırır |
| `getActiveSessions()` | Çağıranın kendi etkin oturumlarını listeler |
| `changePassword({oldPassword, newPassword})` | Self-servis parola değişikliği |

`signIn`, `validateToken`, `validateSession`, `refreshSession` ve `signOut` metotlarının tümü `allowAnonymous` durumundadır (oturum kimliği / token kimlik bilgisi görevi görür). `getActiveSessions` ve `changePassword` ise `@Public({ auth: true })` olarak işaretlenmiştir — kimliği doğrulanmış herhangi bir çağıran kendi kimliği üzerinde işlem yapar (yönetici yetkisi gerektirmez).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Veritabanı yedekleme, geri yükleme, zamanlama.

| Metot | Etki |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Tek bir veritabanının tek seferlik yedeğini alır |
| `createArtifactBackup({project, stack, kind, bucket?})` | Tek bir stack'in `storage-objects` (açıkça belirtilen bucket) veya `tor-keys` verilerini yakalar |
| `createAllBackups(...)` | Kayıtlı tüm veritabanlarını yedekler |
| `createFullBackup(...)` | Veritabanı dışı durumları da içeren tam yedekleme alır |
| `listBackups({database?})` | Mevcut yedekleri listeler |
| `restoreBackup({backupId, operationId?})` | Bir yedekten geri yükler |
| `deleteBackup({backupId})` | Bir yedek dosyasını siler |
| `setSchedule({database, cron})` | Yinelenen yedeklemeleri yapılandırır |
| `getSchedule({database})` | Geçerli zamanlamayı okur |
| `listSchedules()` | Yapılandırılmış tüm zamanlamalar |
| `getBackupStatus()` | Etkin veritabanı aktarım bütçesi, zamanlama sonuçları, sonraki çalıştırmalar ve stack kapsamı |
| `removeSchedule({database})` | Bir zamanlamayı kaldırır |
| `listOperations()` | Gözden geçirilmiş bilinmeyen yedekler dahil bekleyen yedekleme ve geri yükleme alındıları |
| `getOperation({id})` | Tutulan bir işlem alındısını okur veya yoksa `null` döndürür |
| `cancelOperation({id, revision})` | Tam olarak gözden geçirilmiş işlem revizyonunun iptalini ister |
| `reconcileOperation({id, revision})` | Backend sahipliği kaybedildikten sonra tutulan yürütme kanıtlarını inceler; etkiyi asla yeniden oynatmaz |
| `acknowledgeUnknownBackup({id, revision, reason})` | Bilinmeyen sonucu ve geri yükleme kısıtlamasını korurken yeni bir yedeklemeye izin verme yönündeki yönetici kararını kaydeder; 0.4.13 sürümünden itibaren kullanılabilir |

`omnitron backup` komutları tarafından yönlendirilir. Okuma işlemleri (`listBackups`, `getSchedule`, `listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) `viewer` rolünü gerektirir; her mutasyon işlemi için `admin` yetkisi gerekir.

Bir işlem kimliği tek bir denemeyi tanımlar; yeniden kullanılması yedeklemeyi veya geri yüklemeyi tekrar çalıştırmaz. İptal veya mutabakat öncesinde en son alındıyı okuyun: değişen bir revizyon reddedilir. Tamamlanma doğrulanmadığı sürece iptal işlemi `cancelling` veya `unknown` döndürebilir ve geri yükleme tarafından uygulanmış olan veritabanı yazma işlemlerini geri almaz. Mutabakat, kaydedilen yürütme kaynağını gözlemler; eksik bir işlemden başarı çıkarımı yapamaz veya doğrulanmamış bir işlemi yeniden oynatamaz. Yönetici incelemesi, kimliği doğrulanmış aktörü ve tam revizyonu kaydeder; bir arşivi sertifikalandırmaz veya bir yürütücüyü durdurmaz. Çevrimiçi/çevrimdışı kabul ve uyumlu çalışma zamanı gereksinimi için [bilinmeyen yedekleme incelemesi](./cli.md#backup-unknown-review) bölümüne bakın.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Eski uygulama bazlı işlem kayıtlarına uyumluluk erişimi.

| Metot | Etki |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Reddeder: release/stack dağıtım iş akışını kullanın |
| `rollback({app, deployedBy?})` | Herhangi bir mutasyon öncesinde reddeder; stack iş akışı üzerinden önceki sürümü seçin |
| `getHistory({app?, limit?})` | Tutulan eski işlem kayıtları; etiketler artifakt kanıtı değildir |
| `listDeployableApps()` | Boş liste: uygulama bazlı artifakt yürütücüsü kurulu değil |

Geçmiş strateji etiketleri uygulanmış bir dağıtımın kanıtı olarak değil, kaydedilmiş istekler olarak tutulur.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Docker ve SSH genelinde Omnitron tarafından yönetilen hedeflerin keşfi.

| Metot | Etki |
| ------ | ------ |
| `discoverContainers()` | Yerel Docker'ı tarar |
| `discoverNodes({hosts})` | Verilen sunucuları SSH ile tarar |
| `scanAll()` | Birleşik tarama |

`omnitron discover` tarafından kullanılır.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Netron üzerinden süreçler arası olay veri yolu. Web uygulaması canlı arayüz güncellemeleri için buraya abone olur.

| Metot | Etki |
| ------ | ------ |
| `subscribe({channels, ...})` | Bir abone kaydeder; `subscriberId` döndürür |
| `unsubscribe()` | Çağıran bağlantıya ait aboneliği sonlandırır |
| `getStats()` | Abone sayısı |

Her üç metot da görüntüleyicileri (viewer) kabul eder. Yayınlama işlemi daemon içine özgüdür.

Tiplendirilmiş kanal sabitleri ve olay yükleri `@omnitron-dev/omnitron/dto/events` paketinden dışa aktarılır (`APP_EVENTS`, `INFRA_EVENTS`, `ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`, `NODE_EVENTS`, `DAEMON_EVENTS` — `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'` dahil — `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` = `'omnitron:event'`, ayrıca `DaemonEvent<T>` ve `EventChannel` tipleri):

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

Düğümler arası filo işlemleri: düğüm kaydetme, tahliye etme (drain), rol atama.

| Metot | Etki |
| ------ | ------ |
| `listNodes()` | Kayıtlı tüm düğümler |
| `getNode({nodeId})` | Tek bir düğümü inceler |
| `getSummary()` | Toplu sağlık durumu / sayılar |
| `registerNode(registration)` | Filoya bir düğüm ekler |
| `removeNode({nodeId})` | Kaldırır |
| `setRole({nodeId, role})` | Bir düğümü yükseltir / düşürür |
| `drainNode({nodeId})` | Bir uç nokta yerleştirme duraklatması koyar (`{ success, drainRevision }`); çalışan süreçler ayakta kalır |
| `resumeNode({nodeId, drainRevision})` | Düğüm güncel bir heartbeat'e (`<= 30s`) ve eşleşen `drainRevision` değerine sahip olduğunda yerleştirme duraklatmasını kaldırır (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Çevrimdışı bir düğümdeki yerleştirme duraklatmasını kaldırır ve düğümü çevrimdışı olarak işaretler (`admin`) |

Okuma işlemleri (`listNodes`, `getNode`, `getSummary`) `viewer` rolünü gerektirir; envanter güncellemeleri ve yerleştirme duraklatmaları (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`) `operator` rolünü gerektirir; `releaseOfflineNode` için `admin` yetkisi gerekir. Zamanlayıcı, yerel canlılığı kendi kaydına karşı kaydeder.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Etkin sağlık yoklamaları — isteğe bağlı olarak HTTP / TCP / DB kontrolleri çalıştırır.

| Metot | Etki |
| ------ | ------ |
| `checkApp({appName, port?})` | Tek bir uygulamayı yoklar |
| `checkApps()` | Her uygulamayı yoklar |
| `checkInfrastructure()` | Postgres / Redis vb. bileşenleri yoklar |
| `checkAll()` | Tam platform sağlık raporu |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Sağlanmış altyapı envanteri, konteyner kontrolü ve sunucu sahipliğindeki ingress.

| Metot | Etki |
| ------ | ------ |
| `getState()` | Tam altyapı durumu (konteynerler, ortam değişkenleri, ağlar) |
| `listContainers({owner?}?)` | Yönetilen tüm konteynerler (isteğe bağlı `owner` filtresi) |
| `getConnectionInfo({service, project?, stack?})` | Mantıksal bir servis için çözümlenmiş sunucu / port / kimlik bilgileri |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Tek bir konteynerin günlüklerinin son satırlarını getirir |
| `startContainer({container, expectedContainerId?})` | Yönetilen bir konteyneri başlatır (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Yönetilen bir konteyneri durdurur (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Yönetilen bir konteyneri kaldırır (`ManagedContainerTarget`) |
| `reviewStack` | Mevcut bir stack altyapısını uzlaştırma yapmadan koruma açısından inceler |
| `provisionStack` / `inspectHostServices` | Yürütücü sunucu üzerindeki altyapıyı uzlaştırır veya inceler |
| `observeHostStartup` | Komut satırlarını, günlükleri veya kimlik bilgilerini okumadan seçili sunucu birimlerini yoklar |
| `selectGatewayModule` | Alıcı duraklatması altında tutulan bir ağ geçidindeki incelenmiş Lua modülünü doğrular ve seçer |
| `configureHostIngress` / `getHostIngress` | Ingress sahipliğini yapılandırır veya yapılandırılmış/gözlemlenen durumu okur |
| `checkHostIngress` / `validateHostIngress` | Önerilen değişikliği inceler ve yayınlama girdilerini doğrular |
| `applyHostIngress` / `removeHostIngress` | Nesil (generation) kontrolleriyle bir sahibin ingress yapılandırmasını yayınlar veya kaldırır |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Beklenen nesli kullanarak bir sahibi geri yükler veya bir devralmayı geri alır |
| `recoverHostIngress` | Kesintiye uğramış bir ingress yayınlamasını kurtarır |
| `observeStorage` / `storageActivity` | Yerel depolama marjlarını, bağlama sınırlarını (`readyDecline?`) ve etkin/duraklatılmış depolama toplu iş rezervasyonlarını (`CONTROL_PLANE_READ_ROLES`) okur |
| `storageStatus` / `guardStorageDecline` / `reserveStorage` / `submitStorage` / `settleStorage` | Sınırlı denetleyici depolama toplu iş biletlerini (`CONTROL_PLANE_ROLES`) inceler, onaylanmamış reddetmeleri korur, rezerve eder, gönderir ve mutabakatını tamamlar; `storageStatus(scope)` isteğe bağlı `declineId` ve `headroom` anlık görüntü kimliklerini (`StorageStatusRequest`) kabul eder ve `headroom`, `declineCheck`, `declineGuard`, `lastDeclineGuard` ile `declineAfterMs` bilgilerini raporlar; `guardStorageDecline` eski bir denetleyicinin onaylanmamış bir reddetmeden sonra ikinci bir yazma işlemini kabul etmesini önler; `observedSettlement: true`, `jobVersion` / `withdrawalDigest` bağlaması (`outstandingVersionDigest`, `outstandingTopology`, `declined`, `recovered`), yazma sonrası güncel `settleStorage({ ticket, outcome, snapshot?, recovery? })` ve `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })` aracılığıyla sahipsiz geri çekme işlemlerini destekler |

Görüntüleyiciler envanteri ve günlükleri okuyabilir. Konteynerleri başlatmak, durdurmak ve kaldırmak için operatör veya yönetici yetkisi gerekir. Bağlantı ayrıntıları, sağlama (provisioning), sunucu incelemesi ve ağ geçidi seçimi; operatörleri, yöneticileri ve kimliği doğrulanmış makineleri kabul eder. Ingress yapılandırması, devralma geri alma ve kurtarma işlemleri `admin` veya `service_role` gerektirir. Bir servis kimlik bilgisi yalnızca kabul ettiği metotlara erişim verir.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes entegrasyonu.

| Yöntem | Etki |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Pod'ları listeler |
| `getPod({name, namespace?})` | Tek bir pod döndürür |
| `deletePod({name, namespace?})` | Pod'u siler |
| `getPodLogs({name, namespace?, tail?})` | Son günlükleri (tail) alır |
| `listDeployments({namespace?})` | Deployment'ları listeler |
| `scaleDeployment({name, replicas, namespace?})` | Ölçeklendirir |
| `restartDeployment({name, namespace?})` | Sıralı yeniden başlatma (rolling restart) uygular |
| `listServices({namespace?})` | Servisleri listeler |
| `execInPod({pod, command, namespace?})` | Pod içinde komut çalıştırır |

`omnitron k8s ...` tarafından yönlendirilir. Her yöntem `admin` gerektirir.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Günlük sorgulama + akış (streaming).

| Yöntem | Etki |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Günlükleri filtreler |
| `getLogStats()` | Uygulama bazında günlük boyutu + rotasyon istatistikleri |
| `getIngestionStats()` | Alınan (ingested) / düşürülen (dropped) toplamlar ve arabellek derinliği |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | En eskiden başlayarak son `tail` girdisini döndürür (varsayılan 100) |
| `readLocalLaunchLogs({handles, ...})` | Onaylanmış tutamaçlar (handles) ve başlatma penceresi için alıcı-yerel `logs` veritabanı satırlarını (`nodeId IS NULL`) sayfalar (`service_role`) |

`omnitron logs`, `queryLogs` veya `streamLogs` çağrısı yapar. Tam metin filtresinin `grep` değil `search` olduğuna ve `streamLogs` yönteminin bir yoklama (poll) olduğuna dikkat edin; şimdiki zamanda biten bir sayfa döndürür, açık bir abonelik tutmaz.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Kayıtlı bir makineyi kontrol etmek, sağlık geçmişini incelemek veya yazılımını yönetmek için `OmnitronNodes` kullanın. İşlem sırası için [Linux dağıtımı ve kurtarma](./cluster.md#linux-system-delivery) bölümüne bakın.

| Yöntem kategorisi | Yöntemler |
| --------------- | ------- |
| Envanter | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Kontroller | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Geçmiş | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Çeşitli | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Uzak daemon | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh ve telemetri | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Geçmişe dönük onarım (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Paket (bundle) işlemleri | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Uyarı iletim tatbikatı](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Pasif aşama kurtarma | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Sistem teslimatı ve etkinleştirme | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `completeSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `sealSystemPreparation`, `revalidateSystemPreparation`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| Kullanıcı yöneticisi çift güncellemeleri (admin) | `inspectUserEnrollment`, `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| Yükseltmeler | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Yönetilen arka uç dağıtımı (rollout) | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` (`KernelRolloutTarget` üzerinde `preflightSelectionRevision` alanını sunar) |

Web uygulamasının yeşil/sarı/kırmızı kullanılabilirlik çubuklarını çizmek için kullandığı çalışma süresi çubuğu (uptime-bar) mekanizmasını içerir.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Console, CLI ve yerel MCP tarafından paylaşılan Xec ve kabuk (shell) otomasyonu. Omnitron 0.4.13 sürümünden itibaren `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` ve çağıran tarafından üretilen kararlı çalıştırma kimlikleri (run ID) tek bir dayanıklı yürütme sözleşmesini paylaşır. Tüm yöntemler `admin` gerektirir; insan oturumu servis sınırında yeniden doğrulanır. Değişiklik (mutation) işlemleri yürürlüğe girmeden önce bir denetim amacı (audit intent) kaydetmelidir.

| Yöntem | Etki |
| ------ | ------ |
| `createPipeline(definition)` | Bir pipeline tanımlar |
| `updatePipeline({id, definition, expectedRevision})` | İncelenen tanımı kimliğini ve çalıştırma geçmişini koruyarak koşullu olarak değiştirir |
| `getPipeline({id, workspace?})` | Tek bir pipeline'ı, revizyonunu ve koşullu güncelleme yeteneğini okur |
| `listPipelines(query?)` | Kayıtlı tanımları listeler (isteğe bağlı sayfalama/filtre sorgusu) |
| `listWorkspace({project, stack?, limit?})` | Seçili çalışma alanı için tanımları ve geçmiş çalıştırma özetlerini döndürür. Tanımlar geçerli hedeflerini, çalıştırmalar ise kabul (admission) sırasında kaydedilen hedefleri kullanır. |
| `deletePipeline({id})` | Bir pipeline'ı kaldırır |
| `prepareRun({runId, id, expectedRevision, params?})` | Yürütmeden kararlı bir isteği kalıcı olarak kaydeder |
| `startRun({runId, expectedDigest, params?})` | İncelenen isteği bir kez sahiplenir veya mevcut alındısını (receipt) kurtarır |
| `resumeRun({runId, expectedDigest, params?})` | Tamamlanan işi koruyarak ve belirsiz etkileri engelleyerek incelenen kontrol noktasından (checkpoint) devam eder |
| `reconcileRun({runId})` | Gönderim (dispatch) yapmadan uzak başlatma alındılarını inceler; hedef yakınsamasını veya bilinmeyen sonucu korur |
| `executePipeline({runId, id, expectedRevision, params?})` | Aynı kararlı çalıştırma kimliği (run-ID) sözleşmesi üzerinden hazırlar ve başlatır |
| `cancelRun({runId})` | İptal ister ve sahiplenilen yürütmeyi bekleyerek `{ success, status?, unconfirmed? }` döndürür |
| `getRunStatus({runId})` | Adım başına sınırlandırılmış çıktı, `remoteOutcome?: 'completed' \| 'unconfirmed'` ve tanılamalarla tek bir çalıştırmayı döndürür |
| `listRuns({pipelineId?, limit?})` | Sınırlandırılmış geçmiş özetleri; adım çıktısını ve parametreleri hariç tutar |
| `inspectPhysicalRestore({project, stack, ...})` | Fiziksel bir PostgreSQL geri yükleme provasını ve kaydedilen kanıtlarını inceler |

Yürütme sınırları, revizyon incelemesi, iptal ve hata kurtarma için [Xec otomasyonu](./automation.md) bölümüne bakın. Bir `kind: "release"` adımı bir `PipelineReleaseTarget` taşır: kayıtlı proje, yığın (stack), uygulama, üretici yapıt (artifact) kimliği ve pakete göre derlenmiş giriş noktası. Yürütülebilir dosyayı doğrulanmış yerleşik sahip (resident owner) sağlar. Deneme başına `PipelineReleaseExecution` kayıtları, gözlemlenen kurulum ve sahip kanıtlarını kayıtlı tanımdan ayrı tutar. Bkz. [sabitlenmiş sürüm adımları](./automation.md#execute-a-pinned-release). Bir alt süreç (child process), güvenilmeyen ajan kodu için bir yalıtım alanı (sandbox) değildir.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` yalnızca yönetici (`admin`) rolüne açıktır: önyükleme (bootstrap)
bildirimlerini sınırlı alt süreçlerde yakalar ve son başarılı anlık görüntüyü kalıcı olarak kaydeder.
`refreshed` alanını ve uygulama bazında `failures` listesini döndürür; hata durumunda önceki meta verileri
korur. Görüntüleyici (`viewer`) işlemleri olan `getTopology` ve `getTopologyWorkspace`, önyükleme kodunu içe aktarmadan bildirim
kaynağını, yakalama zamanını ve kapsam uyarılarını raporlar. Bkz.
[bildirim kapsamı](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` açık bir görüntüleyici (`viewer`) işlemidir. Saklanan arşiv karmalarını (hash) ve bayt sayılarını sürüm kataloğuyla karşılaştırır, değiştirilmiş kurulu giriş noktalarını ve framework derleme meta verilerini raporlar ve hiçbir zaman başlatma alındısı (launch receipt) oluşturmaz. Düğüm tarafındaki karşılığı olan `OmnitronDaemon.inspectInstalledArtifacts({ names })`, kanonik sahip envanter anahtarlarını kabul eder ve insan okuyucuların yanı sıra kimliği doğrulanmış küme servis kimliklerine de izin verir. Her ikisi de salt okunurdur, sınırlıdır ve durum yoklamasında (status polling) yer almaz. Bkz. [sürüm kanıtları](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` bir görüntüleyici (`viewer`) işlemidir. Uygulama önyüklemelerini
sağlamadan veya içe aktarmadan zaman damgalı ön koşul kontrollerini, planlanan değişiklikleri ve açıkça
doğrulanmamış kapsamı döndürür. İçe aktarılan yapılandırma adları, Start ile aynı çalışma zamanı kapsamına
çözümlenir; rapor genel proje ve yığın (stack) adlarını korur. Eşzamanlı okuyucular devam eden bir incelemeyi paylaşır. Bkz.
[başlatma öncesi hazırlık](./console.md#stacks).

Proje ve yığın (stack) kayıt defteri; sürüm kontrollerini, hesap işlemlerini, altyapı sahipliğini ve düğüm bazında yaşam döngüsü alındılarını sunar.

| Yöntem kategorisi | Yöntemler |
| ----------------- | --------- |
| Projeler | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Proje uygulamaları ve topoloji | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Hedef çalışma alanı | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Yığın envanteri | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Yaşam döngüsü | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Altyapı sahipliği | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Ana bilgisayar yapılandırması | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Yığın hesapları | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Alıcı durdurma ve sürdürme | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Alıcı yönlendirme ve devretme | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Yerleşim | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Sürüm hazırlığı | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migrasyon ve kurtarma | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Dağıtım | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` ve `migrateRelease` (yalnızca `admin`), program bazlı defterlerle (ledger) korunan PostgreSQL bağlamalarına karşı hazırlanmış yerel sürüm migrasyonlarını inceler ve çalıştırır (`reviewStackMigrations`/`migrateStack`/`getStackMigration` tarafından reddedilir). `dispatchReviewedRelease` (yalnızca `admin`), devam ettirilebilir sürüm dağıtımı için tek kullanımlık denetleyici (controller) deneme sayaçlarını bağlar; `checkRelease`/`deployReviewedRelease`, `infrastructure: 'preserve'` altında `applicationChange` (`{ add }` veya `{ returnOf }`) parametresini kabul eder ve `stackMaintenance` ayrıca `userHold` ile gözden geçirilmiş kullanıcı çifti bakım eylemlerini (`'review' | 'hold' | 'verify' | 'release'`) destekler (`UserMaintenanceReceipt` ve `holdReview` döndürür).

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
yalnızca yönetici (`admin`) rolüne açıktır. `review` parametresi olmadan, bağlı çalışma kopyasına (mounted checkout)
ve korunan kapsayıcıya (container) karşı iki farklı 40 karakterlik Git commit'i arasındaki tek bir `lua/*.lua`
değişikliği için yerel çalışma ağacı ağ geçidi yeniden yüklemesini önizler (`operation: 'reload'` veya
`'adopt'`). `retainedStop` parametresini (devre dışı bırakılmış bir yerel yığındaki geçerli tamamlanmış
`--keep-infrastructure` durdurma işleminin küçük harfli v4 UUID'si) geçmek, uygulamaları başlatmadan
soğuk bir checkout ağ geçidini inceler (`savedStart: null`,
`launch: 'separate-review-required'`). Döndürülen 64 karakterlik SHA-256
`review` özetini (digest) geçmek tam olarak o geçişi uygular ve yerel yolları, dosya içeriklerini
veya çalışan (worker) gözlemlerini kaydetmeden `project.infrastructure.reload-gateway` denetim kaydını
(varsa `retainedStop` dahil) oluşturur.

`reviewGatewayPreparation` ve `retryPublishedApplications` (her ikisi de yalnızca `admin`),
reddedilen bir doğrudan ağ geçidi yüklemesinin ardından gözden geçirilmiş kurtarmayı koordine eder.
`reviewGatewayPreparation`, bir ana bilgisayar kiralaması (host lease) altında her iki kurulu uygulama ağacını,
doğrudan seçiciyi (direct selector), hizmet veren nesli (serving generation) ve ret kanıtını doğrulayarak
`{ gatewayReview }` döndürür. `gatewayReview` değerini `retryPublishedApplications` yöntemine geçmek,
uygulamaları yeniden yüklemeden, seçiciyi değiştirmeden veya ağ geçidini yeniden yüklemeden
yalnızca statik tek bir yeniden deneme gerçekleştirir.

`updateProject({ name, path })`; proje adını, kayıt geçmişini, etkin yığın ayarlarını ve çalışma alanı ad alanını (namespace)
koruyarak kayıtlı konumu değiştirir. Dizin temel adı (basename) bir yeniden adlandırma isteği değildir.
Bir projeyi başka bir sürüm dizinine taşımadan önce çalışmakta veya başlamakta olan yığınları durdurun.
Yapılandırma, bir sonraki başlatmada yeni yoldan yeniden yüklenir. Reddedilen bir yol kaydı değiştirmeden bırakır.
Güncellemeler için değişmez (immutable) bir sürüm dizini kullanın; aksi takdirde değişebilir bir `current`
sembolik bağlantısı, süreç tanımları ile kurulu paket kimliklerinin uyuşmamasına neden olabilir.

Roller: tüm okuma işlemleri (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`)
`viewer` rolünü gerektirir; `startStack`, `stopStack` ve `resumeInstalledStack` işlemleri `operator`; proje CRUD işlemleri
(`addProject`, `updateProject`, `removeProject`) ve yığın CRUD işlemleri
(`createStack`, `deleteStack`) ise `admin` rolünü gerektirir. Hedef mutasyonları (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) da `admin` gerektirir. Bunlar yürütülebilir dağıtım yapılandırmasını değil,
hedef niyetini kalıcı olarak kaydeder. Bkz. [çalışma alanı sözleşmesi](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` ve
`stopStack({ project, stack, review?, keepInfrastructure? })` aynı katı
boolean modunu paylaşır. Atlandığında veya `false` olduğunda uygulamalar durduktan sonra
yığının kapsayıcıları kaldırılır; `true` olduğunda kapsayıcılar ve sahiplikleri korunur. Dizeler, sayılar ve `null`
geçersizdir. Bu mod; inceleme özetinin (review digest), düğüm planının ve imzalı küme izninin bir parçasıdır;
değiştirilmesi incelemeyi geçersiz kılar. Onaylanmış bir koruma alındısı;
`keepInfrastructure: true`, `keptContainers` ve boş bir `removedContainers` listesi kaydeder.
Genel `stopOperation.keepInfrastructure` alanı, seçilen modu sayfa ve arka uç yeniden yüklemeleri boyunca taşır.
Koruma, tıpkı tam bir durdurma gibi sürüm seçimini muhafaza eder ancak otomatik uygulama başlatmayı
devre dışı bırakır. Yalnızca yöneticiye özel bir yürütme yolu eklemez veya bir görüntüleyiciye değişiklik yapma izni vermez.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Şifrelenmiş gizli veri (secret) CRUD işlemleri.

| Yöntem | Etki |
| ------ | ---- |
| `get({key})` | Şifresini çöz ve oku |
| `set({key, value})` | Şifrele ve sakla |
| `delete({key})` | Kaldır |
| `list()` | Anahtarları listele (değerler gizli) |
| `generate({key, bytes?, encoding?})` | Düz metnini döndürmeden rastgele bir gizli veri üret ve sakla |
| `copy({from, to})` | Düz metnini açığa çıkarmadan gizli veriyi kasa (vault) anahtarları arasında kopyala |

Her zaman `admin` rolü ile korunur.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Arka plan servisleri (daemon) arası durum senkronizasyonu (küme modunda kullanılan servisten servise iletişim).

| Yöntem | Etki |
| ------ | ---- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Bekleyen senkronizasyon verilerini çek |
| `issueAlertDrill()` | Kimliği doğrulanmış denetleyici için çalışan (worker) üzerinde işaretli bir test olayı kuyruğa al |
| `inspectAlertDrill(ticket)` | Orijinal bilet (ticket) için çalışan kanıtlarını oku. Her iki tatbikat yöntemi de `service_role` gerektirir. |
| `ackDrained({ids, receipt?})` | Çağıranın kalıcı olarak teslim aldığı verileri onayla |
| `getSyncStatus()` | Geçerli senkronizasyon durumu |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Saklanan geçmiş metriklerin sınırlı bir sayfasını oku; yönetici veya servis kimliği |
| `acknowledgeReconciliation({proofs})` | Saklanan kanıtları yükle ilişkili (payload-bound) veritabanı kanıtlarına göre mutabık kıl (yalnızca servis kimliği) |

`drainBuffer` ve `readUnverifiedMetrics` yöneticileri ve kimliği doğrulanmış makineleri kabul eder. Boşaltılmış bir yığını (batch) yalnızca `service_role` onaylayabilir veya geçmiş kanıtları mutabık kılabilir. Yöneticiler, denetleyici üzerindeki `OmnitronNodes.reconcileNodeMetrics` aracılığıyla kayıtları inceler ve onarır. İnceleme varsayılandır. Onarım için `restore: true` geçin. Denetleyici her yığını kendi kimliği doğrulanmış düğüm bağlantısına bağlar. Tüm Console okuma rolleri ve kimliği doğrulanmış makine `getSyncStatus` yöntemini çağırabilir.

Üretim çoğaltması (replication), her bir ikincil düğümden (slave) `drainBuffer` yığınlarını çekmek için
birincil düğümün (master) kimliği doğrulanmış ağ (mesh) bağlantısını kullanır. Birincil düğüm, `ackDrained` çağrısı
yapmadan önce bir yığını içeri alır; bekleyen kayıtlar onaylanana kadar yeniden denenmek üzere kullanılabilir kalır.
Reddedilen kayıtlar beklemede kalır. Kalıcı olarak atılan kayıtlar hata olarak günlüğe kaydedilir
ve açıkça onaylanır.

Çoğaltma sorunlarını tanılarken bekleyen kayıtları, son onayı, düğüm erişilebilirliğini ve ağ günlüklerini inceleyin.
Erişilemeyen bir okuma boş bir birikim (backlog) değil, bilinmeyen bir durumdur.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Ana bilgisayar envanteri.

| Yöntem | Etki |
| ------ | ---- |
| `getSnapshot({ fresh?, section? }?)` | Ana bilgisayar CPU'su, belleği, bağlama noktaları (mounts), harici arayüzleri, kapsayıcıları ve çalışan arka plan servisi. Önbelleğe alınan anlık görüntü eskidiğinde taze bir okuma tek bir paylaşılan toplamayı bekler; hafif bir `DiskSnapshot` için `{ fresh: true, section: 'disks' }` geçin. |

Web uygulaması bunu ana bilgisayar bilgisi (host-info) kartı için kullanır.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Metot | Rol | Etki |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Master üzerindeki yetkili okuyucular ve makine eşleri için aktarım (relay) istatistikleri |
| `previewReset({ scope })` | `admin` | Etkilenen tablo boyutlarını (`TelemetryResetPreview`) önizler ve 2 dakika geçerli tek kullanımlık bir inceleme UUID'si verir |
| `resetHistory({ scope, review })` | `admin` | Bağlı incelemeyi doğrular, seçili tabloları temizler (truncate) ve tek bir işlemde `telemetry.reset` denetim makbuzunu işler (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Kaybolan bir onay yanıtının ardından işlenmiş `TelemetryResetResult` kaydını (veya `null`) arar |

İşçiler (workers), günlük ve metrik çoğaltma için kimliği doğrulanmış `OmnitronSync` protokolünü kullanır; bir denetleyici işlenen verileri onaylar (bkz. [çoğaltma kanıtı](./cluster.md)).

Sıfırlama işlemleri, denetim depolaması etkinleştirilmiş bir PostgreSQL denetleyicisi gerektirir (işçiler/slave düğümler ve yalnızca SQLite kullanan daemon'lar bunları reddeder). Her inceleme; çağıranın `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) ve veritabanı/tablo kimliğine (`oid` ve `pg_relation_filenode`) bağlanır, 120 saniye sonra süresi dolar ve veritabanı yürütmesi başlamadan önce tüketilir.

Paylaşılan DTO'lar ve çalışma zamanı tür koruyucuları (type guards) `@omnitron-dev/omnitron/dto/services` altından dışa aktarılır: `ITelemetryResetService`, `TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`, `TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`, `isTelemetryReview`, `isTelemetryResetPreview` ve `isTelemetryResetResult`. Bkz. [`omnitron telemetry reset`](./cli.md#telemetry-reset) ve [Telemetri geçmişini sıfırlama](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Denetleyiciler, işçiler ve bağımsız daemon'lar katılımlarını raporlar. Kayıtlı bir denetleyici ayrıca PostgreSQL kira (lease) durumunu da raporlar.

| Metot | Etki |
| --- | --- |
| `getClusterState()` | Yetki, neden, kalıcı dönem (epoch), kira güncelliği, gözlemlenen lider ve eş sayısı |
| `stepDown()` | Yerel olarak görevden çekilir ve bu denetleyicinin dönemini serbest bırakır |
| `isLeader()` | Bu düğümün onaylanmış güncel bir kiraya sahip olup olmadığı |

Tüm okuma işlemleri viewer/operator/admin rolü veya bir kontrol düzlemi servis kimliği gerektirir. Görevden çekilme yönetici yetkisi gerektirir. Eski anonim oylama ve nabız (heartbeat) metotları kaldırılmıştır. Bir kira gözlemi uzak etkiler için bir çit (fence) niteliği taşımaz; bkz. [küme koordinasyonu](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Dağıtık iz (trace) alımı ve sorgulama.

| Metot | Etki |
| ------ | ------ |
| `ingestSpan(span)` | Tek bir span gönderir |
| `ingestBatch({spans})` | Birden fazla span gönderir |
| `getTrace({traceId})` | Tek bir izi getirir |
| `queryTraces(filter)` | Servis / işlem / süre / etiketler / zaman aralığına göre filtreler |
| `getServiceMap()` | Türetilmiş servis çağrı topolojisi |

## Yetkilendirme rolleri özeti {#auth-role-recap}

| Rol | Üyeler | Tipik yetki |
| --- | --- | --- |
| `viewer` | `viewer`, `operator`, `admin` | Salt okunur inceleme |
| `operator` | `operator`, `admin` | Yaşam döngüsü + ölçeklendirme |
| `admin` | yalnızca `admin` | İsteğe bağlı yürütme, otomasyon, SSH, kapatma, gizli anahtarlar, rol değişiklikleri |
| anonim | soket erişimi olan herkes | `ping` ve herkese açık oturum açma/oturum uç noktaları |

Aynı servis üzerindeki metotlar farklı rollere sahip olabilir:
- `OmnitronAuth.signIn` anonimdir; `OmnitronAuth.getActiveSessions` ise kimliği doğrulanmış herhangi bir çağıran gerektirir (`@Public({ auth: true })`), çağıranın kendi kimliği üzerinde çalışır — yalnızca admin'e kısıtlı değildir.
- `OmnitronProject.listProjects` `viewer`, `OmnitronProject.startStack` `operator`, `OmnitronProject.deleteStack` ise `admin` yetkisi gerektirir.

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

Aynı kod, URL değiştirilerek (`tcp://server:9700`) uzak bir daemon'a karşı da çalışır. `@omnitron-dev/omnitron/dto/services` ayrıca `isLostRpcAcknowledgement` (belirsiz aktarım kaybını onaylanmış RPC reddinden ayırt eden), `LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`, `defaultProjectStarterNeeds`, `isProjectStarterNeeds` ve `projectStarterOptions` gibi paylaşılan kontrol düzlemi yardımcılarını da dışa aktarır.

### Yalnızca istek tabanlı önyükleme bildirimleri — `defineRequestOnly` {#define-request-only}

Mühürlenmiş bir önyükleme yapıtının, yan etkili arka plan görevlerini açık doğrulamaya kadar ertelerken kaydırılmış bir port ofseti üzerinden istekleri kabul etmesi gerektiğinde, tanımını `@omnitron-dev/omnitron` içinden `defineRequestOnly(input, spec)` ile dışa aktarın (`RequestOnlyDefinition`, `RequestOnlySpec`). Bu işlev, dinleyici portu veya açık topolojisi olmayan yalnızca arka plan modüllerini filtreler, `spec.portOffset` değerini uygular ve meta veri okuyucularının ile sıradan süreç sahiplerinin ertelenmiş işçileri yanlışlıkla başlatamaması için yaşam döngüsü kancalarını mühürler.

## Anti-pattern'ler {#anti-patterns}

- **Herkese açık TCP düzlemi üzerinden RBAC olmadan durum değiştiren metotları çağırmak.** Operatör düzeyindeki metotlar uygulama durumunu değiştirir — yalnızca uygun kimlik doğrulamanın arkasında kullanıma sunun.
- **RPC üzerinde uzun süren çağrılar yapmak.** Bazı metotlar (dağıtım, yedek geri yükleme) dakikalarca sürebilir — uzun süre açık tutulan bir RPC yerine başlat-ve-unut (fire-and-forget) kalıplarını (çalıştırmayı başlat; durumu yokla) tercih edin.
- **Daemon'a kimliği doğrulanmamış telemetri göndermek.** Yönetilen işçiler çoğaltma girdilerini kendi giden kutularında (outbox) tutar. Teslimatı kayıtlı düğüm ve kalıcılık makbuzları üzerinden izleyin.
- **`OmnitronSync`'i herkese açık bir API olarak değerlendirmek.** Bu, daemon'lar arası dahili bir aktarım mekanizmasıdır. Yapısı sürümler arasında bildirim yapılmadan değişebilir.

## Sürüm ve denetim servisleri {#release-and-audit-services}

`OmnitronRelease`, `preflight`, `list`, `get`, `getLog`, `builds`, `getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` ve `deployments` metotlarını sağlar. Operatörler, bir derleme başlatmadan önce istenen proje revizyonundaki test seçimini incelemek için `previewTests` metodunu kullanabilir; hem `projectCommit` hem de `testBase` tam küçük harfli 40 karakterlik SHA-1 veya 64 karakterlik SHA-256 Git OID'lerini kabul eder ve aynı nesne biçimini paylaşmalıdır. `prune` (yalnızca admin) isteğe bağlı bir `project` kapsamı kabul eder; denetim geçmişinin yanı sıra etkin yığın (stack) seçimlerini (`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` ve işçi ya da tüketici kanıtlarını) korur, eski `apply: true` seçeneğini reddeder ve yapıtları silmeden önce önizlemesi tarafından döndürülen 64 karakterlik onaltılık `review` özetini (digest) gerektirir. Denetleyicinin varsayılan özel sürüm deposunda (`OMNITRON_RELEASES_DIR` ayarlanmadığında ve etkin veya kuyrukta bekleyen derleme olmadığında), onaylanmış uygulama dağıtımları ayrıca geri alma hedeflerini, `statics/` ağ geçidi yollarını, bildirim (manifest) kimliğini ve hazırlık günlüklerini koruyarak referanssız kalmış eski uygulama arşivlerini otomatik olarak emekliye ayırır (`release.retention.archived` veya `release.retention.deferred` denetim girdilerini kaydeder). Derleme yürütme ve yapıt durumu, dağıtım geçmişinden ayrıdır. İş akışı için bkz. [Sürümler ve doğrulama](./releases.md).

`OmnitronAudit`, her ikisi de yöneticilere kısıtlı olan `available` ve `list` metotlarını sunar. Boş bir sonucu hiçbir işlemin gerçekleşmediğinin kanıtı olarak yorumlamadan önce kullanılabilirliği kontrol edin. Denetim izi, kontrol düzlemi değişikliklerini kimin istediğini ve sonuçlarını kaydeder.

## Konsol yönetimi ve SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. İşlemler, denetim ve yetki iptali için bkz. [Konsol erişimi](./access.md).

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Sahiplik, ana bilgisayar doğrulaması ve sınırlı ikili G/Ç için bkz. [SSH çalışma alanı](./terminal.md). Her iki servis de master üzerinde kayıtlıdır; uygulama kullanıcı yönetimi API'leri değildirler.

## Ek daemon servis metotları {#additional-daemon-service-methods}

| Servis | Genel metotlar |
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

| Dosya | Servis kimliği | Metotlar | Rol kapısı |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + canlı insan oturumu / güvenilir yerel CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 2 | kimliği doğrulanmış ağ (mesh) servis kimliği |

`OmnitronFiles` yalnızca master'a özel yönetici API'sidir: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Her çağrı insan yetkisini yeniden doğrular; durum değişiklikleri ve içerik okumaları denetim amacı (audit intent) gerektirir.

`OmnitronFileNode` her düğümde çalışır ve yalnızca kimliği doğrulanmış kontrol düzlemi servis eşleri (`service_role`) için `invoke` (işletim sistemi erişimi, özel hazırlık alanı ve kalıcı yazma makbuzları için v1 tipli dosya protokolü) ve `confirmArchiveRetirement` (onaylanmış sürüm yükseltmesinin ardından emekliye ayrılan aktarım arşivlerini doğrulayan yalnızca slave düğüme özel alıcı bildirimi) metotlarını sunar. Bir tarayıcı veya uygulama RPC vekili değildir. Bkz. [Dosya çalışma alanı](./files.md).


`OmnitronProject` içindeki alıcı durdurma, devam ettirme, yönlendirme ve devretme işlemleri yalnızca kimliği doğrulanmış bir makine kimlik bilgisini kabul eder. `stopStack` ve `resumeInstalledStack` bunları bir operatör adına koordine eder. Düğümler bir etkiyi uygulamadan önce sahipliği ve kabulü doğrular. Kalıcı makbuzları, bir aktarım kesintisinin ardından denetleyici tarafından erişilebilir durumdadır.

`OmnitronProject` ayrıca altı metot (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) aracılığıyla incelenmiş eklemeli PostgreSQL geçişlerini koordine eder ve yazıcı çitleme (writer fencing) ile kalıcı sonuç saklama sorumluluğunu alıcının bağımsız yerel Unix-soket `OmnitronPreservedDataOwner` servisine (`@omnitron-dev/omnitron/recovery-review` içinden `serveMigrationDataOwner`) devreder. `OmnitronFlows` buna ek olarak Netron üzerinden (`daemon.inbox_changed`) özel gelen kutusu okundu makbuzlarını senkronize etmek için `OmnitronAlerts.markNotificationsRead` yanında `markNotificationsRead` (ve `notifications` üzerinde `inboxFor`) metodunu sunar. `OmnitronInfra` üzerindeki kapsayıcı (container) değişiklikleri, eski bir eylemin yeniden oluşturulmuş bir kapsayıcı üzerinde işlem yapamaması için `ManagedContainerTarget` (`expectedContainerId`) kabul eder. Bkz. [İncelenmiş eklemeli PostgreSQL geçişleri](./migrations.md#reviewed-additive-postgres-migrations).

## Ayrıca bkz. {#see-also}

- [Daemon](./daemon.md) — `OmnitronDaemon` servisi ve yetkilendirme modeli
- [Mimari](./architecture.md) — bu servislerin bulunduğu yerler
- [CLI](./cli.md) — çoğu komut doğrudan buradaki bir metoda karşılık gelir
- [Konsol](./console.md) — web uygulaması aynı servisleri kullanır
