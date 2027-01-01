---
sidebar_position: 6
id: "tr/omnitron/services-reference"
slug: "/tr/docs/omnitron/services-reference"
title: "Servisler referansı"
description: "Daemon tarafından sunulan her RPC servisi — adlar, metotlar, roller."
locale: "tr"
canonicalId: "omnitron/services-reference"
canonicalSha256: "72e342486d11c7d8"
---

# Servisler referansı {#services-reference}

Aşağıdaki [indekslenmiş kaynak](../reference/api-index.mdx) için servis kimliğini ve herkese açık metot sayısını inceleyin. Bir istemcinin hangi çağrıları yapabileceğini roller, aktarım kısıtlamaları ve etkin modüller belirler. Yerel bir yönetici ile kayıtlı bir eş (peer), bir akış aktarımını incelemek için farklı servisler kullanır. [Daemon kimlik doğrulaması](./daemon.md#auth-flow)

Örnek yolu ayrı olarak edindiğiniz Omni kaynak kopyasıyla değiştirerek bu sayfayı web sitesi depo kökünden yeniden doğrulayın:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Bu kontrol, daemon'dan ve içe aktarılan Titan sağlık servisinden her bir servis sınıfını ve kendi `@Public` metotlarını okur, ardından bunları tabloyla karşılaştırır. Bakınız:
[kaynak indirme talimatları](../community/contributing.md#work-on-the-documentation).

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
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (abonelik, abonelikten çıkma, istatistikler) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Viewer okumaları, operator envanter ve yerleştirme bekletmeleri (`drainNode`/`resumeNode`), admin çevrimdışı sürüm |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operatörler grafikleri önizler ve oda önerileri gönderir. Yöneticiler etkinleştirmeleri, teslimatları ve okundu bilgilerini yönetir. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Yönetici hazırlar, davet eder, iptal eder, teslim eder ve alıcı denetleyicinin alındısını kontrol eder. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Eş yoklaması ve alındısı için kayıtlı servis kimliği ve aktarım kabulü. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Viewer envanter ve depolama gözlemleri, operator konteyner kontrolü, kontrol düzlemi depolama kabulü, kısıtlı ana bilgisayar ve ağ geçidi eylemleri |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | günlük sorguları ve istatistikleri için viewer, `readLocalLaunchLogs` için `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 49 | Viewer envanteri, operator paket işlemleri, admin onarımı, tatbikatlar ve sistem geçişleri |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Her işlem kendi kayıtlı kimliğini, imzasını veya seremoniye özgü kanıtını kontrol eder. [Sahip kurtarma](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + canlı insan oturumu / güvenilir yerel CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Viewer okumaları ve durdurma incelemeleri; operator yaşam döngüsü, başlatma incelemeleri ve sürüm kontrolleri; yönetici kayıtları, ana bilgisayar/taşıma/yerleştirme incelemelerini, yerel ağ geçidi yeniden yüklemelerini, hazırlanmış sürüm geçişlerini, incelenmiş eklemeli PostgreSQL geçişlerini ve makine kimlik bilgisi alıcı protokolünü yönetir |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Viewer envanteri, operator test önizlemesi, günlükler, derleme ve doğrulama, admin temizleme ve geçersiz kılmalar |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Özel yerel Unix soketi üzerinden örnek yöneticisi. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Operator oda eylemleri, tur kapsamlı araçlar ve yerel olarak bağlı bağdaştırıcılar. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Kontrol düzlemi okumaları, kısıtlı onarım ve yalnızca makineye özel tatbikat işlemleri |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (okuma); operator/admin (veri alımı) |

Küme katılımı denetleyiciler, çalışanlar (worker) ve tek başına daemon'lar üzerinde sunulur:

| Dosya | Servis kimliği (Netron) | Metotlar | Rol kapısı |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | kimlik doğrulamalı okumalar ve yönetici çekilmesi (step-down) |

Ayrıca çekirdek süpervizör:

| Dosya | Servis kimliği | Metotlar | Rol kapısı |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | karma — bkz. [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Daemon, rol korumalı metrik cephesini (facade) sunar ve Titan sağlık servisini içe aktarır:

| Dosya | Servis kimliği | Metotlar | Rol kapısı |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Viewer/kontrol düzlemi okumaları (`getStorageStatus` dahil); operator/kontrol düzlemi `flush`; admin `cleanup` ve `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | herkese açık `live` ve `ready`; 5 ayrıntılı metot kontrol düzlemi okuma erişimi gerektirir |

`OmnitronMetrics`, her metot için yetkilendirme gerektirir. Belirli bir daemon'ın kimliği doğrulanmamış bir bağlantıya hangi tanılama metotlarını açtığını kontrol etmek için `omnitron doctor` kullanın. Gözlemlenen erişimi `auth.anonymous-surface` olarak raporlar.

## Adlandırma kuralı {#naming-convention}

Çoğu servis kimliği, sürüm son eki olmadan `Omnitron<Subsystem>` PascalCase biçimini kullanır. `Health@1.0.0` bunun istisnasıdır ve yeniden adlandırılmayacaktır: bu kimlik, modülü içe aktaran her uygulama için `@omnitron-dev/titan-health` tarafından bildirilen Netron'un kendi sürümlendirilmiş biçimidir; dolayısıyla değiştirilmesi Omnitron'a bağlı değildir. Sorgulama yaparken son eki dahil edin.

## `availableServices` neleri listeler {#what-availableservices-lists}

Bir `query_interface` başarısız olduğunda, daemon sahip olduğu kimlikleri günlüğe kaydeder.
Bu liste bu sayfanın bir **üst kümesidir**: yönetilen uygulamalar kendi
servislerini aynı Netron kayıt defterine kaydeder. Bir uygulama,
daemon'ın kendi servislerinin yanına `TransformWorker` kaydedebilir.
Bu listedeki bir ad bir daemon servisi olduğunun kanıtı değildir ve
bu sayfada yer almaması da bir eksiklik olduğu anlamına gelmez.

Servisleri Netron'un standart arayüz mekanizması üzerinden sorgulayın:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI ve web uygulaması arka planda tam olarak bunu yapar. Daemon servisleri için
tür güvenli (typed) istemci arayüzleri `@omnitron-dev/omnitron/dto/services`
paketinden yayımlanır (`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IOmnitronInfraService`, `IOmnitronDeployService`,
`IOmnitronNodesService`, `IOmnitronReleaseService`, `IOmnitronPipelinesService`,
`IOmnitronAlertsService`, `IOmnitronFleetService`, `IOmnitronMetricsService`,
`IOmnitronFlowsService`, `IOmnitronStudioService`, `IOmnitronFilesService`,
`ITelemetryResetService` ve diğerleri dahil); özel yerel Unix soketlerindeki
gizli dahili daemon/guardian IPC servisleri (`OmnitronBackendControl`,
`OmnitronExecution`, `OmnitronSupervisor`, `OmnitronPreservedDataOwner`) ise
herkese açık daemon veri yolunda (bus) sunulmaz.

## Servis bazlı özet {#per-service-summary}

Her alt bölüm, doğrudan çağırabileceğiniz metotları listeler. Tam parametre ve
dönüş türleri için `src/services/<name>.rpc-service.ts` dosyasına ve içe
aktardığı `src/shared/dto/` türlerine başvurun.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Operatör tarafından tanımlanan eşikler için uyarı kuralları ve bildirim iletimi
(metriğin değeri aşması, uygulamanın N kez çökmesi vb.).

| Metot | Etki |
| ------ | ------ |
| `getRules()` | Tüm uyarı kuralları |
| `createRule(...)` | Yeni bir kural tanımlar |
| `updateRule({id, expectedRevision?, ...})` | Bir kuralı yamalar (isteğe bağlı `expectedRevision` eşzamanlı düzenlemelere karşı koruma sağlar) |
| `deleteRule({id, expectedRevision?})` | Bir kuralı kaldırır (isteğe bağlı `expectedRevision` ile `AlertRuleTarget`) |
| `getEvents({ruleId?, status?, limit?})` | Tetiklenen uyarı olayları |
| `acknowledgeAlert({alertId})` | Onaylandı olarak işaretler (onaylayan kişi kimliği doğrulanmış oturumdan türetilir) |
| `getActiveAlerts({limit?, inboxFor?})` | Şu anda tetiklenen, çözülmemiş uyarılar (kullanıcı başına okunma durumunu yansıtmak için `inboxFor` parametresini geçirin) |
| `markNotificationsRead({inboxFor, ids})` | Kullanıcı başına uyarı gelen kutusu okundu bilgilerini kalıcı hale getirir (`viewer`+) |
| `getSummary()` | Toplu sayılar (açık / onaylandı / çözüldü) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Kullanıcı kimlik doğrulaması, oturum yönetimi, JWT üretimi.

| Metot | Etki |
| ------ | ------ |
| `signIn(credentials)` | Bir oturum başlatır; JWT + oturum kimliği döndürür |
| `validateToken({token})` | Bir JWT'yi doğrular; talepleri (claims) döndürür |
| `validateSession({sessionId})` | Bir oturum kimliğini doğrular |
| `refreshSession({sessionId})` | Oturum süresini yeniler |
| `signOut({sessionId})` | Oturumu sonlandırır |
| `getActiveSessions()` | Çağıranın kendi etkin oturumlarını listeler |
| `changePassword({oldPassword, newPassword})` | Self-servis parola değişikliği |

`signIn`, `validateToken`, `validateSession`, `refreshSession` ve
`signOut` metotlarının tümü `allowAnonymous` kapsamındadır (oturum kimliği /
token kimlik bilgisidir). `getActiveSessions` ve `changePassword` ise
`@Public({ auth: true })` olarak işaretlenmiştir — kimliği doğrulanmış herhangi
bir çağıran, yalnızca kendi kimliği üzerinde işlem yapabilir (yönetici
kısıtlamasına tabi değildir).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Veritabanı yedekleme, geri yükleme ve zamanlama.

| Metot | Etki |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Tek bir veritabanının tek seferlik yedeğini alır |
| `createArtifactBackup({project, stack, kind, bucket?})` | Bir yığının `storage-objects` (açıkça belirtilen bucket) veya `tor-keys` verilerini yakalar |
| `createAllBackups(...)` | Kayıtlı tüm veritabanlarını yedekler |
| `createFullBackup(...)` | Veritabanı dışı durumu da içeren tam yedek |
| `listBackups({database?})` | Mevcut yedekleri listeler |
| `restoreBackup({backupId, operationId?})` | Bir yedekten geri yükleme yapar |
| `deleteBackup({backupId})` | Bir yedek dosyasını siler |
| `setSchedule({database, cron})` | Yinelenen yedeklemeleri yapılandırır |
| `getSchedule({database})` | Mevcut zamanlamayı okur |
| `listSchedules()` | Yapılandırılmış tüm zamanlamalar |
| `getBackupStatus()` | Geçerli veritabanı aktarım bütçesi, zamanlama sonuçları, sonraki çalıştırmalar ve yığın kapsamı |
| `removeSchedule({database})` | Bir zamanlamayı kaldırır |
| `listOperations()` | İncelenmiş bilinmeyen yedekler dahil, bekleyen yedekleme ve geri yükleme makbuzları |
| `getOperation({id})` | Saklanan bir işlem makbuzunu okur; yoksa `null` döndürür |
| `cancelOperation({id, revision})` | İncelenen tam işlem revizyonunun iptalini ister |
| `reconcileOperation({id, revision})` | Arka uç sahipliği kaybedildikten sonra saklanan yürütme kanıtlarını inceler; etkiyi asla yeniden yürütmez |
| `acknowledgeUnknownBackup({id, revision, reason})` | Bilinmeyen sonucu ve geri yükleme kısıtlamasını korurken yeni bir yedeklemeye izin verme yönündeki yönetici kararını kaydeder; 0.4.13 sürümünden itibaren kullanılabilir |

`omnitron backup` komutları tarafından yönlendirilir. Okuma işlemleri
(`listBackups`, `getSchedule`, `listSchedules`, `getBackupStatus`,
`listOperations`, `getOperation`) `viewer` yetkisi gerektirir; her değişiklik
işlemi ise `admin` yetkisi gerektirir.

Bir işlem kimliği tek bir denemeyi tanımlar;
aynı kimliğin yeniden kullanılması yedeklemeyi veya geri yüklemeyi tekrar
yürütmez. İptal veya mutabakat öncesinde en son makbuzu okuyun: değişmiş bir
revizyon reddedilir. Tamamlanma henüz doğrulanmamışken iptal işlemi
`cancelling` veya `unknown` döndürebilir ve bir geri yükleme tarafından
halihazırda uygulanmış veritabanı yazma işlemlerini geri almaz. Mutabakat,
kaydedilen yürütme kaynağını gözlemler; eksik bir süreçten başarı çıkarımında
bulunamaz veya doğrulanmamış bir işlemi yeniden oynatamaz. Yönetici incelemesi,
kimliği doğrulanmış aktörü ve tam revizyonu kaydeder; bir arşivi
sertifikalandırmaz veya bir yürütücüyü durdurmaz. Çevrimiçi/çevrimdışı kabul ve
uyumlu çalışma zamanı gereksinimi için
[bilinmeyen yedek incelemesi](./cli.md#backup-unknown-review) bölümüne bakın.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Eski uygulama bazlı işlem kayıtlarına uyumluluk erişimi.

| Metot | Etki |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Reddeder: sürüm/yığın dağıtım iş akışını kullanın |
| `rollback({app, deployedBy?})` | Herhangi bir değişiklik yapılmadan reddeder; önceki sürümü yığın iş akışı üzerinden seçin |
| `getHistory({app?, limit?})` | Saklanan eski işlem kayıtları; etiketler yapıt (artifact) kanıtı değildir |
| `listDeployableApps()` | Boş liste: uygulama bazlı yapıt yürütücüsü yüklü değildir |

Geçmiş strateji etiketleri, uygulanmış bir dağıtımın kanıtı olarak değil, kaydedilmiş istekler olarak saklanır.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Docker ve SSH genelinde Omnitron tarafından yönetilen hedeflerin keşfi.

| Metot | Etki |
| ------ | ------ |
| `discoverContainers()` | Yerel Docker'ı tarar |
| `discoverNodes({hosts})` | Verilen ana bilgisayarları SSH ile tarar |
| `scanAll()` | Birleşik tarama |

`omnitron discover` tarafından kullanılır.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Netron üzerinde süreçler arası olay veri yolu. Web uygulaması canlı kullanıcı
arayüzü güncellemeleri için buraya abone olur.

| Metot | Etki |
| ------ | ------ |
| `subscribe({channels, ...})` | Bir abone kaydeder; `subscriberId` döndürür |
| `unsubscribe()` | Çağıran bağlantıya ait aboneliği sonlandırır |
| `getStats()` | Abone sayısı |

Her üç metot da `viewer` rolüne izin verir. Yayınlama işlemi daemon içinde dahili olarak gerçekleşir.

Tür tanımlı kanal sabitleri ve olay yükleri
`@omnitron-dev/omnitron/dto/events` modülünden dışa aktarılır (`APP_EVENTS`,
`INFRA_EVENTS`, `ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`,
`STACK_EVENTS`, `NODE_EVENTS`, `DAEMON_EVENTS` — `DAEMON_EVENTS.INBOX_CHANGED`
= `'daemon.inbox_changed'` dahil — `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK`
= `'omnitron:event'`, ayrıca `DaemonEvent<T>` ve `EventChannel` türleri):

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
| `getSummary()` | Toplu sağlık durumu / sayılar |
| `registerNode(registration)` | Filoya bir düğüm ekler |
| `removeNode({nodeId})` | Kaldırır |
| `setRole({nodeId, role})` | Bir düğümü yükseltir / düşürür |
| `drainNode({nodeId})` | Uç nokta yerleştirme duraklatması koyar (`{ success, drainRevision }`); çalışan süreçler ayakta kalır |
| `resumeNode({nodeId, drainRevision})` | Düğümün güncel bir heartbeat sinyali (`<= 30s`) ve eşleşen `drainRevision` değeri olduğunda yerleştirme duraklatmasını kaldırır (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Çevrimdışı bir düğümdeki yerleştirme duraklatmasını kaldırır ve düğümü çevrimdışı olarak işaretler (`admin`) |

Okuma işlemleri (`listNodes`, `getNode`, `getSummary`) `viewer` yetkisi
gerektirir; envanter güncellemeleri ve yerleştirme duraklatmaları
(`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
`operator` yetkisi gerektirir; `releaseOfflineNode` ise `admin` yetkisi
gerektirir. Zamanlayıcı, yerel canlılık bilgisini kendi kaydına karşı tutar.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Etkin sağlık yoklamaları — isteğe bağlı olarak HTTP / TCP / DB kontrolleri çalıştırır.

| Metot | Etki |
| ------ | ------ |
| `checkApp({appName, port?})` | Tek bir uygulamayı yoklar |
| `checkApps()` | Tüm uygulamaları yoklar |
| `checkInfrastructure()` | Postgres / Redis vb. bileşenleri yoklar |
| `checkAll()` | Tam platform sağlık raporu |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Sağlanmış altyapı envanteri, konteyner kontrolü ve ana bilgisayar sahipliğindeki ingress.

| Metot | Etki |
| ------ | ------ |
| `getState()` | Tam altyapı durumu (konteynerler, ortam değişkenleri, ağlar) |
| `listContainers({owner?}?)` | Yönetilen tüm konteynerler (isteğe bağlı `owner` filtresi) |
| `getConnectionInfo({service, project?, stack?})` | Mantıksal bir servis için çözümlenmiş ana bilgisayar / port / kimlik bilgileri |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Tek bir konteynerin günlüklerinin son satırlarını getirir |
| `startContainer({container, expectedContainerId?})` | Yönetilen bir konteyneri başlatır (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Yönetilen bir konteyneri durdurur (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Yönetilen bir konteyneri kaldırır (`ManagedContainerTarget`) |
| `reviewStack` | Mevcut bir yığın altyapısını mutabık kılmadan korumak amacıyla inceler |
| `provisionStack` / `inspectHostServices` | Yürütücü ana bilgisayardaki altyapıyı mutabık kılar veya inceler |
| `observeHostStartup` | Komut satırlarını, günlükleri veya kimlik bilgilerini okumadan seçili ana bilgisayar birimlerini yoklar |
| `selectGatewayModule` | Alıcı durdurma kapsamında korunan bir ağ geçidinde incelenen Lua modülünü doğrular ve seçer |
| `configureHostIngress` / `getHostIngress` | Ingress sahipliğini yapılandırır veya yapılandırılmış/gözlemlenen durumu okur |
| `checkHostIngress` / `validateHostIngress` | Önerilen değişikliği inceler ve yayınlama girdilerini doğrular |
| `applyHostIngress` / `removeHostIngress` | Nesil kontrolleriyle bir sahibin ingress'ini yayınlar veya kaldırır |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Beklenen nesli kullanarak bir sahibi geri yükler veya devralmayı geri alır |
| `recoverHostIngress` | Kesintiye uğramış bir ingress yayınını kurtarır |
| `observeStorage` / `storageActivity` | Yerel depolama boşluklarını, bağlama sınırlarını ve etkin/duraklatılmış depolama toplu rezervasyonlarını okur (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Sınırlı denetleyici depolama toplu biletlerini inceler, rezerve eder, gönderir ve sonlandırır (`CONTROL_PLANE_ROLES`); `StorageBatch`/`StorageReservation` üzerinde `observedSettlement: true` ve `settleStorage({ ticket, outcome, snapshot? })` aracılığıyla yazma sonrası güncel sonlandırmayı destekler |

İzleyiciler envanteri ve günlükleri okuyabilir. Konteynerleri başlatmak,
durdurmak ve kaldırmak bir operatör veya yönetici gerektirir. Bağlantı
ayrıntıları, sağlama, ana bilgisayar incelemesi ve ağ geçidi seçimi;
operatörlere, yöneticilere ve kimliği doğrulanmış makinelere izin verir. Ingress
yapılandırması, devralma geri alma ve kurtarma işlemleri `admin` veya
`service_role` gerektirir. Bir servis kimlik bilgisi yalnızca kendisine izin
verilen metotlara erişim sağlar.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes entegrasyonu.

| Yöntem | Etki |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Pod'ları listele |
| `getPod({name, namespace?})` | Tek bir pod |
| `deletePod({name, namespace?})` | Pod'u sil |
| `getPodLogs({name, namespace?, tail?})` | Logları kuyruktan oku |
| `listDeployments({namespace?})` | Deployment'ları listele |
| `scaleDeployment({name, replicas, namespace?})` | Ölçekle |
| `restartDeployment({name, namespace?})` | Kademeli yeniden başlatma |
| `listServices({namespace?})` | Servisleri listele |
| `execInPod({pod, command, namespace?})` | Pod içinde komut çalıştır |

`omnitron k8s ...` tarafından yürütülür. Her yöntem `admin` yetkisi gerektirir.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Log sorgulama + akış.

| Yöntem | Etki |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Logları filtrele |
| `getLogStats()` | Uygulama başına log boyutu + döndürme istatistikleri |
| `getIngestionStats()` | Alınan / düşürülen toplamlar ve tampon derinliği |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | En eskiden başlayarak son `tail` girdi (varsayılan 100) |
| `readLocalLaunchLogs({app, ...})` | Yerel stdout/stderr başlatma dosyalarını oku (`service_role`) |

`omnitron logs`, `queryLogs` veya `streamLogs` yöntemini çağırır. Tam metin
filtresinin `grep` değil `search` olduğuna ve `streamLogs` yönteminin bir
yoklama (poll) olduğuna dikkat edin; şu anda sonlanan bir sayfa döndürür,
açık bir abonelik tutmaz.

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
| Geçmiş onarımı (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Paket (bundle) işlemleri | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Uyarı teslimat tatbikatı](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Pasif aşama kurtarma | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Sistem dağıtımı ve etkinleştirme | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`) |
| Yükseltmeler | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Yönetilen arka uç dağıtımı | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Web uygulamasının yeşil/sarı/kırmızı erişilebilirlik çubuklarını çizmek için
kullandığı çalışma süresi çubuğu (uptime-bar) mekanizmasını içerir.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Console, CLI ve yerel MCP tarafından paylaşılan Xec ve kabuk otomasyonu. Omnitron 0.4.13 itibarıyla `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` ve çağıran tarafından oluşturulan kararlı çalıştırma kimlikleri tek bir kalıcı yürütme sözleşmesini paylaşır. Tüm yöntemler `admin` yetkisi gerektirir; insan oturumu servis sınırında yeniden doğrulanır. Değişiklikler yürürlüğe girmeden önce bir denetim niyeti (audit intent) kaydetmelidir.

| Yöntem | Etki |
| ------ | ------ |
| `createPipeline(definition)` | Bir pipeline tanımla |
| `updatePipeline({id, definition, expectedRevision})` | Kimliğini ve çalıştırma geçmişini koruyarak gözden geçirilmiş tanımı koşullu olarak değiştir |
| `getPipeline({id, workspace?})` | Tek bir pipeline'ı, revizyonunu ve koşullu güncelleme yeteneğini oku |
| `listPipelines(query?)` | Kayıtlı tanımları listele (isteğe bağlı sayfalama/filtre sorgusu) |
| `listWorkspace({project, stack?, limit?})` | Seçili çalışma alanı için tanımları ve geçmiş çalıştırma özetlerini döndür. Tanımlar güncel hedeflerini, çalıştırmalar ise kabul sırasında kaydedilen hedefleri kullanır. |
| `deletePipeline({id})` | Bir pipeline'ı kaldır |
| `prepareRun({runId, id, expectedRevision, params?})` | Kararlı bir isteği yürütmeden kalıcı olarak sakla |
| `startRun({runId, expectedDigest, params?})` | Gözden geçirilmiş isteği bir kez sahiplen veya mevcut alındısını kurtar |
| `resumeRun({runId, expectedDigest, params?})` | Tamamlanan işi koruyarak ve belirsiz etkileri engelleyerek gözden geçirilmiş kontrol noktasından devam et |
| `reconcileRun({runId})` | Gönderim yapmadan uzak başlatma alındılarını incele; hedef yakınsamasını veya bilinmeyen sonucu koru |
| `executePipeline({runId, id, expectedRevision, params?})` | Aynı kararlı çalıştırma kimliği sözleşmesi üzerinden hazırla ve başlat |
| `cancelRun({runId})` | İptal isteğinde bulun ve sahip olunan yürütmeyi bekle |
| `getRunStatus({runId})` | Adım başına sınırlandırılmış çıktı ve tanılama bilgileriyle tek bir çalıştırma |
| `listRuns({pipelineId?, limit?})` | Sınırlandırılmış geçmiş özetleri; adım çıktısını ve parametreleri hariç tutar |
| `inspectPhysicalRestore({project, stack, ...})` | Fiziksel bir PostgreSQL geri yükleme provasını ve kaydedilen kanıtlarını incele |

Yürütme sınırları, revizyon incelemesi, iptal ve hata kurtarma için [Xec otomasyonu](./automation.md) bölümüne bakın. Bir `kind: "release"` adımı bir `PipelineReleaseTarget` taşır: kayıtlı proje, yığın (stack), uygulama, üretici yapıt kimliği ve pakete göreli derlenmiş giriş noktası. Çalıştırılabilir dosyayı doğrulanmış yerleşik sahip sağlar. Deneme başına tutulan `PipelineReleaseExecution` kayıtları, gözlemlenen kurulum ve sahip kanıtlarını kaydedilmiş tanımdan ayrı tutar. Bkz. [sabitlenmiş sürüm adımları](./automation.md#execute-a-pinned-release). Bir alt süreç, güvenilmeyen ajan kodu için bir yalıtım alanı (sandbox) değildir.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` yalnızca yöneticiye (`admin`) açıktır:
önyükleme bildirimlerini sınırlı alt süreçlerde yakalar ve son başarılı anlık görüntüyü
kalıcı olarak saklar. Başarısızlık durumunda önceki meta verileri koruyarak `refreshed`
ve uygulama başına `failures` döndürür. İzleyici (`viewer`) düzeyindeki `getTopology` ve
`getTopologyWorkspace` yöntemleri ise önyükleme kodunu içe aktarmadan bildirim kaynağını,
yakalama zamanını ve kapsama uyarılarını raporlar. Bkz.
[bildirim kapsamı](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` açıkça çağrılan bir izleyici (`viewer`) işlemidir. Korunan arşiv karmalarını ve bayt sayılarını sürüm kataloğu ile karşılaştırır, değiştirilmiş kurulu giriş noktalarını ve framework derleme meta verilerini raporlar ve hiçbir zaman başlatma makbuzu oluşturmaz. Düğüm tarafındaki karşılığı olan `OmnitronDaemon.inspectInstalledArtifacts({ names })`, kanonik sahip envanter anahtarlarını kabul eder ve insan okuyucuların yanı sıra kimliği doğrulanmış küme servisi kimliklerine de izin verir. Her ikisi de salt okunurdur, sınırlıdır ve durum yoklamasından hariç tutulmuştur. Bkz. [sürüm kanıtları](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` bir izleyici (`viewer`) işlemidir. Sağlama yapmadan
veya uygulama önyüklemelerini içe aktarmadan zaman damgalı ön koşul kontrollerini,
planlanan değişiklikleri ve açıkça doğrulanmamış kapsamı döndürür. İçe aktarılan yapılandırma
adları Başlatma (Start) ile aynı çalışma zamanı kapsamına çözümlenir; rapor, genel proje
ve yığın adlarını korur. Eşzamanlı okuyucular devam eden bir incelemeyi paylaşır. Bkz.
[başlatma öncesi hazırlık](./console.md#stacks).

Proje ve yığın kayıt defteri; sürüm kontrollerini, hesap işlemlerini, altyapı sahipliğini ve düğüm bazında yaşam döngüsü makbuzlarını sunar.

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
| Alıcı yönlendirme ve devir | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Yerleşim | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Sürüm hazırlama | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Taşıma ve kurtarma | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Dağıtım | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` ve `migrateRelease` (yalnızca yöneticiye açık), hazırlanmış yerel sürüm taşımalarını program bazlı defterlerle korunan PostgreSQL bağlamalarına karşı gözden geçirir ve çalıştırır (`reviewStackMigrations`/`migrateStack`/`getStackMigration` tarafından reddedilir). `dispatchReviewedRelease` (yalnızca yöneticiye açık), sürdürülebilir sürüm dağıtımı için tek kullanımlık denetleyici deneme sayaçları bağlar; `checkRelease` ve `deployReviewedRelease` ise `infrastructure: 'preserve'` altında `applicationChange` (`{ add }` veya `{ returnOf }`) kabul eder.

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
yalnızca yöneticiye (`admin`) açıktır. `review` olmadan, bağlı çalışma kopyası
ve korunan kapsayıcıya karşı iki farklı 40 karakterlik Git commit'i arasındaki
tek bir `lua/*.lua` değişikliği için yerel çalışma ağacı ağ geçidi yeniden yüklemesini
önizler (`operation: 'reload'` veya `'adopt'`). `retainedStop` (devre dışı bırakılmış
bir yerel yığında tamamlanmış mevcut `--keep-infrastructure` durdurmasının küçük harfli
v4 UUID'si) geçirildiğinde, uygulamaları başlatmadan soğuk bir çalışma kopyası ağ geçidini
gözden geçirir (`savedStart: null`, `launch: 'separate-review-required'`). Döndürülen
64 karakterlik SHA-256 `review` özetini geçirmek, yerel yolları, dosya içeriklerini veya
çalışan gözlemlerini kaydetmeden tam olarak bu geçişi uygular ve
`project.infrastructure.reload-gateway` işlemini (mevcutsa `retainedStop` dahil) denetler.

`reviewGatewayPreparation` ve `retryPublishedApplications` (her ikisi de yalnızca yöneticiye açık),
reddedilen doğrudan bir ağ geçidi yüklemesinin ardından gözden geçirilmiş kurtarmayı koordine eder.
`reviewGatewayPreparation`, bir ana makine kiralaması altında her iki kurulu uygulama ağacını,
doğrudan seçiciyi, hizmet veren nesli ve ret kanıtlarını doğrulayarak `{ gatewayReview }` döndürür.
`gatewayReview` değerini `retryPublishedApplications` yöntemine geçirmek, uygulamaları yeniden
kurmadan, seçiciyi değiştirmeden veya ağ geçidini yeniden yüklemeden tek bir yalnızca statik
yeniden deneme gerçekleştirir.

`updateProject({ name, path })`, proje adını, kayıt geçmişini, etkin yığın ayarlarını ve
çalışma alanı ad alanını koruyarak kayıtlı konumu değiştirir. Dizin temel adı bir yeniden
adlandırma isteği değildir. Bir projeyi başka bir sürüm dizinine taşımadan önce çalışan
veya başlatılmakta olan yığınları durdurun. Yapılandırma, bir sonraki başlatmada yeni yoldan
yeniden yüklenir. Reddedilen bir yol kaydı değiştirmeden bırakır. Güncellemeler için değişmez
bir sürüm dizini kullanın; aksi takdirde değişebilir bir `current` sembolik bağlantısı,
süreç tanımları ile kurulu paket kimliklerinin uyuşmamasına neden olabilir.

Roller: tüm okumalar (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) `viewer` rolüne;
`startStack`, `stopStack` ve `resumeInstalledStack` `operator` rolüne; proje CRUD işlemleri
(`addProject`, `updateProject`, `removeProject`) ve yığın CRUD işlemleri
(`createStack`, `deleteStack`) `admin` rolüne bağlıdır. Hedef mutasyonları (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) da `admin` gerektirir. Bunlar çalıştırılabilir dağıtım
yapılandırmasını değil, hedef niyeti kalıcı olarak saklar. Bkz. [çalışma alanı sözleşmesi](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` ve
`stopStack({ project, stack, review?, keepInfrastructure? })` aynı katı boole modunu paylaşır.
Belirtilmediğinde veya `false` olduğunda uygulamalar durduktan sonra yığının kapsayıcıları
kaldırılır; `true` olduğunda ise kapsayıcılar ve sahiplikleri korunur. Dizeler, sayılar ve
`null` geçersizdir. Bu mod inceleme özetinin, düğüm planının ve imzalı küme izninin bir parçasıdır;
değiştirilmesi incelemeyi geçersiz kılar. Onaylanmış bir koruma makbuzu `keepInfrastructure: true`,
`keptContainers` ve boş bir `removedContainers` listesi kaydeder. Genel
`stopOperation.keepInfrastructure` alanı, seçilen modu sayfa ve arka uç yeniden yüklemeleri
boyunca taşır. Koruma, tıpkı tam bir durdurmada olduğu gibi sürüm seçimini muhafaza eder
ancak otomatik uygulama başlatmayı devre dışı bırakır. Yöneticiye özel bir yürütme yolu
eklemez veya bir izleyiciye değişiklik yapma izni vermez.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Şifrelenmiş gizli veri CRUD işlemleri.

| Yöntem | Etki |
| ------ | ---- |
| `get({key})` | Şifresini çöz ve bir tanesini oku |
| `set({key, value})` | Şifrele ve sakla |
| `delete({key})` | Kaldır |
| `list()` | Anahtarları listele (değerler gizlenir) |
| `generate({key, bytes?, encoding?})` | Düz metnini döndürmeden rastgele bir gizli veri üret ve sakla |
| `copy({from, to})` | Düz metnini açığa çıkarmadan bir gizli veriyi kasa anahtarları arasında kopyala |

Her zaman `admin` rolüyle sınırlandırılmıştır.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Daemon'lar arası durum senkronizasyonu (küme modunda servisler arası kullanılır).

| Yöntem | Etki |
| ------ | ---- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Bekleyen senkronizasyon verilerini çek |
| `issueAlertDrill()` | Kimliği doğrulanmış denetleyici için çalışan üzerinde işaretli bir test olayı kuyruğa al |
| `inspectAlertDrill(ticket)` | Orijinal bilet için çalışan kanıtlarını oku. Her iki tatbikat yöntemi de `service_role` gerektirir. |
| `ackDrained({ids, receipt?})` | Çağırıcının kalıcı olarak teslim aldığı verileri onayla |
| `getSyncStatus()` | Geçerli senkronizasyon durumu |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Korunan geçmiş metriklerin sınırlı bir sayfasını oku; yönetici veya servis kimliği |
| `acknowledgeReconciliation({proofs})` | Korunan kanıtları yüke bağlı veritabanı kanıtlarına göre mutabık kıl (yalnızca servis kimliği) |

`drainBuffer` ve `readUnverifiedMetrics` yöntemleri yöneticileri ve kimliği doğrulanmış makineleri kabul eder. Boşaltılmış bir yığını yalnızca `service_role` onaylayabilir veya geçmiş kanıtları mutabık kılabilir. Yöneticiler denetleyici üzerindeki `OmnitronNodes.reconcileNodeMetrics` aracılığıyla kayıtları inceler ve onarır. Varsayılan davranış incelemedir. Onarım için `restore: true` geçirin. Denetleyici her yığını kimliği doğrulanmış düğüm bağlantısına bağlar. Tüm Console okuma rolleri ve kimliği doğrulanmış makine `getSyncStatus` yöntemini çağırabilir.

Üretim çoğaltması, her slave düğümden `drainBuffer` yığınlarını çekmek için master'ın
kimliği doğrulanmış ağ (mesh) bağlantısını kullanır. Master, `ackDrained` çağrısını
yapmadan önce bir yığını içeri alır; bekleyen girdiler onaylanana kadar yeniden deneme
için erişilebilir kalır. Reddedilen girdiler beklemeye devam eder. Kalıcı olarak atılan
girdiler hata olarak günlüklenir ve açıkça onaylanır.

Çoğaltma sorunlarını tanılarken bekleyen girdileri, son onayı, düğüm erişilebilirliğini
ve ağ (mesh) günlüklerini inceleyin. Erişilemeyen bir okuma boş bir birikim değil,
bilinmeyen bir durumdur.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Ana makine envanteri.

| Yöntem | Etki |
| ------ | ---- |
| `getSnapshot({ fresh?, section? }?)` | Ana makine CPU'su, belleği, bağlama noktaları, harici arayüzleri, kapsayıcıları ve çalışan daemon. Önbelleğe alınmış anlık görüntü eskidiğinde taze bir okuma tek bir paylaşılan toplamayı bekler; hafif bir `DiskSnapshot` için `{ fresh: true, section: 'disks' }` geçirin. |

Web uygulaması bunu ana makine bilgisi kartı için kullanır.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Metot | Rol | Etki |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Master üzerindeki yetkili okuyucular ve makine eşleri için aktarım (relay) istatistikleri |
| `previewReset({ scope })` | `admin` | Etkilenen tablo boyutlarını önizler (`TelemetryResetPreview`) ve 2 dakika geçerli tek kullanımlık bir inceleme UUID'si düzenler |
| `resetHistory({ scope, review })` | `admin` | Bağlı incelemeyi doğrular, seçili tabloları temizler ve `telemetry.reset` denetim makbuzunu tek bir işlemde (transaction) kalıcılaştırır (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Kaybolan bir onay yanıtının ardından işlenmiş `TelemetryResetResult` kaydını (veya `null`) sorgular |

Worker'lar günlük ve metrik replikasyonu için kimliği doğrulanmış `OmnitronSync` protokolünü kullanır;
bir denetleyici işlenen verileri onaylar (bkz.
[replikasyon kanıtı](./cluster.md)).

Sıfırlama işlemleri, denetim depolaması etkinleştirilmiş bir PostgreSQL denetleyicisi gerektirir
(worker/slave düğümler ve yalnızca SQLite kullanan arka plan servisleri bunları reddeder). Her inceleme
çağıranın `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) ve
veritabanı/tablo kimliğine (`oid` ve `pg_relation_filenode`) bağlanır, 120 saniye sonra
geçerliliğini yitirir ve veritabanı yürütmesi başlamadan önce tüketilir.

Paylaşılan DTO'lar ve çalışma zamanı tür koruyucuları
`@omnitron-dev/omnitron/dto/services` modülünden dışa aktarılır: `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview` ve `isTelemetryResetResult`.
Bkz. [`omnitron telemetry reset`](./cli.md#telemetry-reset) ve
[Telemetri geçmişini sıfırlama](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Denetleyiciler, worker'lar ve bağımsız arka plan servisleri katılımlarını bildirir. Kayıtlı bir denetleyici ek olarak PostgreSQL kiralama (lease) durumunu bildirir.

| Metot | Etki |
| --- | --- |
| `getClusterState()` | Yetki, neden, kalıcı dönem (durable epoch), kiralama güncelliği, gözlemlenen lider ve eş sayısı |
| `stepDown()` | Yerel olarak görevden çekilir ve bu denetleyicinin dönemini serbest bırakır |
| `isLeader()` | Bu düğümün doğrulanmış güncel bir kiralamaya sahip olup olmadığı |

Tüm okuma işlemleri viewer/operator/admin rolü veya bir kontrol düzlemi servis kimliği gerektirir.
Görevden çekilme işlemi yönetici yetkisi gerektirir. Eski
anonim oylama ve nabız (heartbeat) metotları kaldırılmıştır. Bir kiralama gözlemi
uzak etkiler için bir bariyer (fence) değildir; bkz. [küme koordinasyonu](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Dağıtık iz (trace) alımı ve sorgulama.

| Metot | Etki |
| ------ | ------ |
| `ingestSpan(span)` | Tek bir span gönderir |
| `ingestBatch({spans})` | Birden fazla span gönderir |
| `getTrace({traceId})` | Tek bir izi getirir |
| `queryTraces(filter)` | Servis / işlem / süre / etiket / zaman aralığına göre filtreler |
| `getServiceMap()` | Türetilmiş servis çağrı topolojisi |

## Yetkilendirme rolleri özeti {#auth-role-recap}

| Rol         | Üyeler                             | Tipik yetki |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Salt okunur inceleme |
| `operator`  | `operator`, `admin`                | Yaşam döngüsü + ölçeklendirme |
| `admin`     | Yalnızca `admin`                   | Keyfi çalıştırma, otomasyon, SSH, kapatma, gizli anahtarlar, rol değişiklikleri |
| anonim      | Soket erişimi olan herkes          | `ping` ve herkese açık oturum açma/oturum uç noktaları |

Aynı servisteki metotların rolleri farklılık gösterebilir:
- `OmnitronAuth.signIn` anonimdir;
  `OmnitronAuth.getActiveSessions` ise kimliği doğrulanmış herhangi bir çağıranı gerektirir
  (`@Public({ auth: true })`), çağıranın kendi kimliği üzerinde çalışır
  — yönetici yetkisiyle kısıtlanmamıştır.
- `OmnitronProject.listProjects` `viewer` rolündedir;
  `OmnitronProject.startStack` `operator` rolündedir; `OmnitronProject.deleteStack`
  ise `admin` rolündedir.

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

Aynı kod, URL değiştirilerek (`tcp://server:9700`) uzak bir arka plan servisine karşı da çalışır.
`@omnitron-dev/omnitron/dto/services` ayrıca `isLostRpcAcknowledgement` (belirsiz aktarım kaybını
onaylanmış RPC reddinden ayırt eder), `LONG_REQUEST_TIMEOUT`,
`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`,
`defaultProjectStarterNeeds`, `isProjectStarterNeeds` ve
`projectStarterOptions` dahil paylaşılan kontrol düzlemi yardımcılarını dışa aktarır.

### Yalnızca istek tabanlı bootstrap bildirimleri — `defineRequestOnly` {#define-request-only}

Mühürlü bir bootstrap yapısının, açık doğrulama yapılana kadar yan etkili arka plan görevlerini
erteleyip kaydırılmış bir port ofseti üzerinden istek kabul etmesi gerektiğinde,
tanımını `@omnitron-dev/omnitron` paketinden `defineRequestOnly(input, spec)` ile
dışa aktarın (`RequestOnlyDefinition`, `RequestOnlySpec`). Bu işlev,
dinleyici portu veya dışa açık topolojisi olmayan yalnızca arka plan modüllerini filtreler,
`spec.portOffset` değerini uygular ve meta veri okuyucularının ya da sıradan süreç sahiplerinin
ertelenmiş worker'ları yanlışlıkla başlatamaması için yaşam döngüsü kancalarını mühürler.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **RBAC olmadan herkese açık TCP düzlemi üzerinden durum değiştiren metotları
  çağırmak.** Operatör düzeyindeki metotlar uygulama durumunu değiştirir —
  bunları yalnızca uygun kimlik doğrulama arkasında sunun.
- **RPC üzerinde uzun süren çağrılar yapmak.** Bazı metotlar (dağıtım,
  yedekten geri yükleme) dakikalarca sürebilir — uzun süre açık tutulan bir RPC yerine
  fire-and-forget kalıplarını (çalıştırmayı başlatın; durumu yoklayın) tercih edin.
- **Arka plan servisine kimliği doğrulanmamış telemetri göndermek.** Yönetilen worker'lar replikasyon girdilerini giden kutularında (outbox) tutar. Teslimatı kayıtlı düğüm ve onun kalıcılık makbuzları üzerinden izleyin.
- **`OmnitronSync` servisini herkese açık bir API gibi ele almak.** Bu, arka plan
  servisleri arası iç iletişim altyapısıdır. Yapısı sürümler arasında bildirim
  yapılmaksızın değişebilir.

## Sürüm ve denetim servisleri {#release-and-audit-services}

`OmnitronRelease` şu metotları sağlar: `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` ve
`deployments`. Operatörler, bir derleme başlatmadan önce istenen proje revizyonundaki
test seçimini incelemek için `previewTests` metodunu kullanabilir. `prune` (yalnızca admin)
isteğe bağlı bir `project` kapsamı kabul eder; denetim geçmişinin yanında aktif yığın seçimlerini
(`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` ve
worker veya tüketici kanıtlarını) korur, eski `apply: true` parametresini reddeder ve yapıları
silmeden önce önizlemesi tarafından döndürülen 64 karakterlik onaltılık `review` özetini (digest)
gerektirir. Derleme yürütmesi ve yapı durumu dağıtım geçmişinden ayrıdır. İş akışı için bkz.
[Sürümler ve doğrulama](./releases.md).

`OmnitronAudit`, her ikisi de yöneticilere kısıtlanmış `available` ve `list` metotlarını sunar.
Boş bir sonucu hiçbir işlemin gerçekleşmediğinin kanıtı olarak yorumlamadan önce
kullanılabilirliği kontrol edin. Denetim izi, kontrol düzlemi değişikliklerini kimin talep
ettiğini ve sonuçlarını kaydeder.

## Console yönetimi ve SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. İşlemler, denetim ve yetki iptali için bkz. [Console erişimi](./access.md).

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Sahiplik, ana bilgisayar doğrulaması ve sınırlı ikili G/Ç (I/O) için bkz. [SSH çalışma alanı](./terminal.md). Her iki servis de bir master üzerinde kayıtlıdır; bunlar uygulama kullanıcı yönetimi API'leri değildir.

## Ek arka plan servisi metotları {#additional-daemon-service-methods}

| Servis | Herkese açık metotlar |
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
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | kimliği doğrulanmış ağ (mesh) servis kimliği |

`OmnitronFiles`, yalnızca master üzerinde çalışan yönetici API'sidir: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Her çağrı insan yetkisini yeniden doğrular; durum değiştiren işlemler ve içerik okumaları denetim niyeti gerektirir.

`OmnitronFileNode.invoke` her düğümde çalışır ve v1 tipli dosya protokolünü yalnızca kimliği doğrulanmış kontrol düzlemi servis eşleri için kabul eder. İşletim sistemi erişimini, özel hazırlama (staging) alanını ve kalıcı yazma makbuzlarını uygular. Bir tarayıcı veya uygulama RPC vekili (proxy) değildir. Bkz. [Dosya çalışma alanı](./files.md).


`OmnitronProject` içindeki alıcı durdurma, sürdürme, yönlendirme ve devretme işlemleri yalnızca kimliği doğrulanmış bir makine kimlik bilgisini kabul eder.
`stopStack` ve `resumeInstalledStack` bunları bir operatör adına koordine eder.
Düğümler bir etkiyi uygulamadan önce sahipliği ve kabul koşullarını doğrular. Kalıcı
makbuzları, bir aktarım kesintisinden sonra denetleyici tarafından erişilebilir.

`OmnitronProject` ayrıca altı metot aracılığıyla (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`) incelenmiş eklemeli PostgreSQL geçişlerini koordine eder;
yazıcı bariyerini ve kalıcı sonuç depolamasını alıcının bağımsız yerel
Unix-soket `OmnitronPreservedDataOwner` servisine (`@omnitron-dev/omnitron/recovery-review`
içinden `serveMigrationDataOwner`) devreder. `OmnitronFlows` ek olarak,
Netron (`daemon.inbox_changed`) üzerinden özel gelen kutusu okundu makbuzlarını senkronize etmek için
`OmnitronAlerts.markNotificationsRead` yanında `markNotificationsRead` (ve `notifications`
üzerinde `inboxFor`) metodunu sunar. `OmnitronInfra` üzerindeki kapsayıcı (container) değişiklikleri
`ManagedContainerTarget` (`expectedContainerId`) kabul eder; böylece
bayat bir eylem yeniden oluşturulmuş bir kapsayıcı üzerinde işlem yapamaz. Bkz.
[İncelenmiş eklemeli PostgreSQL geçişleri](./migrations.md#reviewed-additive-postgres-migrations).

## Ayrıca bkz. {#see-also}

- [Arka plan servisi](./daemon.md) — `OmnitronDaemon` servisi + yetkilendirme modeli
- [Mimari](./architecture.md) — bu servislerin bulunduğu yer
- [CLI](./cli.md) — çoğu komut doğrudan buradaki bir metoda karşılık gelir
- [Console](./console.md) — web uygulaması da aynı servisleri kullanır
