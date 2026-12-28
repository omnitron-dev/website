---
sidebar_position: 6
id: "tr/omnitron/services-reference"
slug: "/tr/docs/omnitron/services-reference"
title: "Servis referansı"
description: "Daemon tarafından sunulan her RPC servisi — adlar, metotlar ve roller."
locale: "tr"
canonicalId: "omnitron/services-reference"
canonicalSha256: "a162dfba300fcc2b"
---

# Servis referansı {#services-reference}

Aşağıda [indekslenmiş kaynak](../reference/api-index.mdx) için servis kimliğini ve herkese açık metot sayısını inceleyebilirsiniz. Bir istemcinin hangi çağrıları yapabileceğini roller, aktarım kısıtlamaları ve etkin modüller belirler. Yerel bir yönetici ile kayıtlı bir eş (peer), bir akış aktarımını incelemek için farklı servisler kullanır. [Daemon kimlik doğrulaması](./daemon.md#auth-flow)

Örnek yolu ayrıca edindiğiniz Omni kaynak deposu kopyanızla değiştirerek bu sayfayı web sitesi deposu kök dizininden yeniden doğrulayın:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Bu kontrol, daemon'dan ve içe aktarılan Titan sağlık servisinden her servis sınıfını ve kendi `@Public` metotlarını okur, ardından bunları tabloyla karşılaştırır. Bkz. [kaynak deposu indirme talimatları](../community/contributing.md#work-on-the-documentation).

## Hızlı indeks {#quick-index}

| Dosya | Servis kimliği (Netron) | Metotlar | Rol kapısı (tipik) |
| ----- | ----------------------- | -------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | kontrol düzlemi okuma (durum); yerel Unix yöneticisi (kontrol adresi ve Console yayını) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (etkin izinler) + admin (hesaplar) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + canlı insan oturumu / güvenilir yerel CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (okuma + kendi okundu bilgileri) + operator (değiştirme) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | karma (5 allowAnonymous; 2 kimlik doğrulamalı) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (okuma) + admin (değiştirme) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (geçmiş) + operator (dağıtım/geri alma) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (abone olma, abonelikten çıkma, istatistikler) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Viewer okumaları ve operator envanter değişiklikleri |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operatörler grafikleri önizler ve oda önerileri gönderir. Yöneticiler etkinleştirmeleri, teslimatları ve okundu bilgilerini yönetir. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Yönetici hazırlar, davet eder, iptal eder, teslim eder ve alıcı denetleyicinin alındısını kontrol eder. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Eş yoklaması ve alındısı için kayıtlı servis kimliği ve aktarım kabulü. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Viewer envanteri, operator konteyner kontrolü, kısıtlı ana makine ve ağ geçidi eylemleri |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | günlük sorguları ve istatistikler için viewer, `readLocalLaunchLogs` için `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Viewer envanteri, operator paket işlemleri, admin onarımı, tatbikatlar ve sistem geçişleri |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Her işlem kayıtlı kimliğini, imzasını veya seremoniye özgü kanıtını doğrular. [Sahip kurtarma](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + canlı insan oturumu / güvenilir yerel CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 88 | Viewer okumaları ve incelemeleri, operator başlatma/durdurma işlemleri; yönetici kayıtları, yerel ağ geçidi yeniden yüklemelerini, incelenmiş eklemeli PostgreSQL geçişlerini ve makine kimlik bilgisi alıcı protokolünü yönetir |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Viewer envanteri, operator test önizlemesi, günlükler, derleme ve doğrulama (attestation), admin budama ve geçersiz kılmalar |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Özel yerel Unix soketi üzerinden örnek yöneticisi. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Operator oda eylemleri, tur kapsamlı araçlar ve yerel olarak bağlı bağdaştırıcılar. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Kontrol düzlemi okumaları, kısıtlı onarım ve yalnızca makineye özel tatbikat işlemleri |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (okuma); operator/admin (veri alımı) |

Küme katılımı denetleyicilerde, çalışanlarda (worker) ve tek başına çalışan daemon'larda sunulur:

| Dosya | Servis kimliği (Netron) | Metotlar | Rol kapısı |
| ----- | ----------------------- | -------- | ---------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | kimlik doğrulamalı okumalar ve yönetici görev devri (step-down) |

Ek olarak çekirdek denetleyici (supervisor):

| Dosya | Servis kimliği | Metotlar | Rol kapısı |
| ----- | -------------- | -------- | ---------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | karma — bkz. [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Daemon, rol korumalı metrik cephesini (facade) sunar ve Titan sağlık servisini içe aktarır:

| Dosya | Servis kimliği | Metotlar | Rol kapısı |
| ----- | -------------- | -------- | ---------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Viewer/kontrol düzlemi okumaları (`getStorageStatus` dahil); operator/kontrol düzlemi `flush`; admin `cleanup` ve `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | herkese açık `live` ve `ready`, 5 ayrıntılı metot kontrol düzlemi okuma erişimi gerektirir |

`OmnitronMetrics` her metot için yetkilendirme gerektirir. Belirli bir daemon'ın kimlik doğrulaması yapılmamış bir bağlantıya hangi tanılama metotlarını açtığını kontrol etmek için `omnitron doctor` komutunu kullanın. Gözlemlenen açıklığı `auth.anonymous-surface` olarak raporlar.

## Adlandırma kuralı {#naming-convention}

Çoğu servis kimliği, sürüm son eki olmadan `Omnitron<Subsystem>` PascalCase biçimini kullanır. `Health@1.0.0` bunun istisnasıdır ve yeniden adlandırılmayacaktır: bu kimlik, modülü içe aktaran her uygulama için `@omnitron-dev/titan-health` tarafından bildirilen Netron'un kendi sürümlü biçimidir; dolayısıyla bunu değiştirmek Omnitron'un yetkisinde değildir. Sorgularken son eki de dahil edin.

## `availableServices` neleri listeler {#what-availableservices-lists}

Bir `query_interface` çağrısı başarısız olduğunda, daemon sahip olduğu kimlikleri günlüğe kaydeder. Bu liste, bu sayfanın bir **üst kümesidir**: yönetilen uygulamalar kendi servislerini aynı Netron kayıt defterine kaydeder. Bir uygulama, daemon'ın kendi servislerinin yanı sıra `TransformWorker` servisini de kaydedebilir. O listede bir adın bulunması onun bir daemon servisi olduğunun kanıtı değildir ve bu sayfada yer almaması da bir eksiklik olduğu anlamına gelmez.

Servisleri Netron'un standart arayüz mekanizması üzerinden sorgulayın:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI ve web uygulaması arka planda tam olarak bunu yapar. Tipli istemci arayüzleri `@omnitron-dev/omnitron/dto/services` alt yolundan yayımlanır (`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`, `IInfraService`); diğer servisler `queryInterface(serviceId)` üzerinden tipsiz olarak sorgulanabilir.

## Servis bazında özet {#per-service-summary}

Her alt bölüm doğrudan çağırabileceğiniz metotları listeler. Tam parametre ve dönüş tipleri için `src/services/<name>.rpc-service.ts` dosyasına ve içe aktardığı `src/shared/dto/` tiplerine başvurun.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Operatör tarafından tanımlanan eşikler için uyarı kuralları ve teslimatı (metrik değeri aştığında, uygulama N kez çöktüğünde vb.).

| Metot | Etki |
| ----- | ---- |
| `getRules()` | Tüm uyarı kuralları |
| `createRule(...)` | Yeni bir kural tanımlar |
| `updateRule({id, expectedRevision?, ...})` | Bir kuralı yamalar (isteğe bağlı `expectedRevision` eşzamanlı düzenlemelere karşı koruma sağlar) |
| `deleteRule({id, expectedRevision?})` | Bir kuralı kaldırır (isteğe bağlı `expectedRevision` ile `AlertRuleTarget`) |
| `getEvents({ruleId?, status?, limit?})` | Tetiklenen uyarı olayları |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Onaylandı (acknowledged) olarak işaretler |
| `getActiveAlerts({limit?, inboxFor?})` | Şu anda tetiklenen, çözülmemiş uyarılar (kullanıcı başına okundu durumunu yansıtmak için `inboxFor` geçirin) |
| `markNotificationsRead({inboxFor, ids})` | Kullanıcı başına uyarı gelen kutusu okundu bilgilerini kalıcı hale getirir (`viewer`+) |
| `getSummary()` | Toplam sayılar (açık / onaylanmış / çözülmüş) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Kullanıcı kimlik doğrulaması, oturum yönetimi, JWT düzenleme.

| Metot | Etki |
| ----- | ---- |
| `signIn(credentials)` | Oturum başlatır; JWT + oturum kimliği döndürür |
| `validateToken({token})` | Bir JWT'yi doğrular; talepleri (claims) döndürür |
| `validateSession({sessionId})` | Bir oturum kimliğini doğrular |
| `refreshSession({sessionId})` | Oturum geçerlilik süresini yeniler |
| `signOut({sessionId})` | Oturumu sonlandırır |
| `getActiveSessions()` | Çağıranın kendi etkin oturumlarını listeler |
| `changePassword({oldPassword, newPassword})` | Self-servis parola değişikliği |

`signIn`, `validateToken`, `validateSession`, `refreshSession` ve `signOut` metotlarının tümü `allowAnonymous` olarak işaretlenmiştir (oturum kimliği / belirteç kimlik bilgisidir). `getActiveSessions` ve `changePassword` metotları ise `@Public({ auth: true })` şeklindedir — kendi kimliği üzerinde işlem yapan kimliği doğrulanmış herhangi bir çağıran tarafından kullanılabilir (yönetici kapısına tabi değildir).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Veritabanı yedekleme, geri yükleme, zamanlama.

| Metot | Etki |
| ----- | ---- |
| `createBackup({database, compress?, operationId?})` | Tek bir veritabanının tek seferlik yedeğini alır |
| `createArtifactBackup({project, stack, kind, bucket?})` | Bir yığının `storage-objects` (açıkça belirtilen bucket) veya `tor-keys` verilerini yakalar |
| `createAllBackups(...)` | Kayıtlı tüm veritabanlarını yedekler |
| `createFullBackup(...)` | Veritabanı dışı durumları da içeren tam yedekleme alır |
| `listBackups({database?})` | Mevcut yedeklemeleri listeler |
| `restoreBackup({backupId, operationId?})` | Bir yedeklemeden geri yükleme yapar |
| `deleteBackup({backupId})` | Bir yedekleme dosyasını siler |
| `setSchedule({database, cron})` | Yinelenen yedeklemeleri yapılandırır |
| `getSchedule({database})` | Geçerli zamanlamayı okur |
| `listSchedules()` | Yapılandırılmış tüm zamanlamaları listeler |
| `getBackupStatus()` | Etkin veritabanı aktarım bütçesi, zamanlama sonuçları, sonraki çalıştırmalar ve yığın kapsamı |
| `removeSchedule({database})` | Bir zamanlamayı kaldırır |
| `listOperations()` | İncelenmiş bilinmeyen yedeklemeler dahil bekleyen yedekleme ve geri yükleme alındıları |
| `getOperation({id})` | Saklanan bir işlem alındısını okur; yoksa `null` döndürür |
| `cancelOperation({id, revision})` | Tam olarak incelenen işlem revizyonunun iptalini ister |
| `reconcileOperation({id, revision})` | Arka uç sahipliği kaybolduktan sonra saklanan yürütme kanıtlarını inceler; etkiyi asla yeniden yürütemez |
| `acknowledgeUnknownBackup({id, revision, reason})` | Bilinmeyen sonucu ve geri yükleme kısıtlamasını korurken yeni bir yedeklemeye izin verme yönündeki yönetici kararını kaydeder; 0.4.13 sürümünden itibaren kullanılabilir |

`omnitron backup` komutları tarafından yönlendirilir. Okumalar (`listBackups`, `getSchedule`, `listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) `viewer` rolüne tabidir; her değişiklik işlemi `admin` gerektirir.

Bir işlem kimliği (operation ID) tek bir denemeyi tanımlar; yeniden kullanılması yedeklemeyi veya geri yüklemeyi tekrar çalıştırmaz. İptal veya mutabakat (reconciliation) öncesinde en son alındıyı okuyun: değişmiş bir revizyon reddedilir. Tamamlanma doğrulanmadığı sürece iptal işlemi `cancelling` veya `unknown` döndürebilir ve bir geri yükleme tarafından halihazırda uygulanmış veritabanı yazmalarını geri almaz. Mutabakat, kaydedilen yürütme kaynağını gözlemler; eksik bir süreçten başarı çıkarımı yapamaz veya doğrulanmamış bir işlemi yeniden yürütemez. Yönetici incelemesi kimliği doğrulanmış aktörü ve tam revizyonu kaydeder; bir arşivi sertifikalandırmaz veya bir yürütücüyü durdurmaz. Çevrimiçi/çevrimdışı kabul ve uyumlu çalışma zamanı gereksinimi için bkz. [bilinmeyen yedekleme incelemesi](./cli.md#backup-unknown-review).

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Eski uygulama bazlı işlem kayıtlarına uyumluluk erişimi.

| Yöntem | Etki |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Reddeder: sürüm/yığın dağıtım iş akışını kullanın |
| `rollback({app, deployedBy?})` | Herhangi bir değişiklik yapmadan önce reddeder; önceki sürümü yığın iş akışı üzerinden seçin |
| `getHistory({app?, limit?})` | Saklanan eski işlem kayıtları; etiketler artefakt kanıtı değildir |
| `listDeployableApps()` | Boş liste: uygulama bazlı bir artefakt yürütücüsü yüklü değildir |

Geçmiş strateji etiketleri, uygulanmış bir dağıtımın (rollout) kanıtı olarak değil, kaydedilmiş istekler olarak saklanır.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Docker ve SSH genelinde Omnitron tarafından yönetilen hedeflerin keşfi.

| Yöntem | Etki |
| ------ | ------ |
| `discoverContainers()` | Yerel Docker'ı tarar |
| `discoverNodes({hosts})` | Belirtilen ana bilgisayarları SSH ile tarar |
| `scanAll()` | Birleşik tarama |

`omnitron discover` tarafından kullanılır.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Netron üzerinden süreçler arası olay veri yolu. Web uygulaması canlı kullanıcı
arayüzü güncellemeleri için buraya abone olur.

| Yöntem | Etki |
| ------ | ------ |
| `subscribe({channels, ...})` | Bir abone kaydeder; `subscriberId` döndürür |
| `unsubscribe()` | Çağıran bağlantıya ait aboneliği sonlandırır |
| `getStats()` | Abone sayısı |

Her üç yöntem de izleyicileri kabul eder. Yayınlama işlemi arka plan servisinin (daemon) kendi içindedir.

Tiplendirilmiş kanal sabitleri ve olay yükleri
`@omnitron-dev/omnitron/dto/events` paketinden dışa aktarılır (`APP_EVENTS`, `INFRA_EVENTS`,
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

Düğümler arası filo işlemleri: düğüm kaydetme, iş yükü boşaltma (drain), rol atama.

| Yöntem | Etki |
| ------ | ------ |
| `listNodes()` | Kayıtlı tüm düğümler |
| `getNode({nodeId})` | Tek bir düğümü inceler |
| `getSummary()` | Toplu sağlık durumu / sayılar |
| `registerNode(registration)` | Filoya bir düğüm ekler |
| `removeNode({nodeId})` | Kaldırır |
| `setRole({nodeId, role})` | Bir düğümü yükseltir / düşürür |
| `drainNode({nodeId})` | İş yüklerini bir düğümden boşaltır |

Okuma işlemleri (`listNodes`, `getNode`, `getSummary`) `viewer` rolü gerektirir;
değişiklik işlemleri (`registerNode`, `removeNode`, `setRole`, `drainNode`)
ise `operator` rolü gerektirir. Zamanlayıcı (scheduler), yerel canlılık durumunu kendi kaydına göre işler.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Aktif sağlık yoklamaları — isteğe bağlı olarak HTTP / TCP / DB kontrolleri çalıştırır.

| Yöntem | Etki |
| ------ | ------ |
| `checkApp({appName, port?})` | Tek bir uygulamayı yoklar |
| `checkApps()` | Her uygulamayı yoklar |
| `checkInfrastructure()` | Postgres / Redis vb. bileşenleri yoklar |
| `checkAll()` | Tam platform sağlık raporu |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Sağlanan altyapı envanteri, konteyner kontrolü ve ana bilgisayar sahipliğindeki giriş (ingress) yönetimi.

| Yöntem | Etki |
| ------ | ------ |
| `getState()` | Tam altyapı durumu (konteynerler, ortam değişkenleri, ağlar) |
| `listContainers()` | Yönetilen tüm konteynerler |
| `getConnectionInfo({service})` | Mantıksal bir servis için çözümlenmiş ana bilgisayar / port / kimlik bilgileri |
| `getContainerLogs({container, tail?})` | Tek bir konteynerin günlüklerinin son kısmını alır |
| `startContainer({container, expectedContainerId?})` | Yönetilen bir konteyneri başlatır (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Yönetilen bir konteyneri durdurur (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Yönetilen bir konteyneri kaldırır (`ManagedContainerTarget`) |
| `reviewStack` | Mevcut bir yığın altyapısını mutabakat sağlamadan (reconcile) koruma amacıyla inceler |
| `provisionStack` / `inspectHostServices` | Yürütücü ana bilgisayarda altyapıyı mutabakata bağlar veya inceler |
| `observeHostStartup` | Komut satırlarını, günlükleri veya kimlik bilgilerini okumadan seçili ana bilgisayar birimlerini yoklar |
| `selectGatewayModule` | Alıcı durdurulmuş durumdayken korunan bir ağ geçidi üzerinde incelenmiş Lua modülünü doğrular ve seçer |
| `configureHostIngress` / `getHostIngress` | Giriş (ingress) sahipliğini yapılandırır veya yapılandırılmış/gözlemlenen durumu okur |
| `checkHostIngress` / `validateHostIngress` | Önerilen değişikliği inceler ve yayınlama girdilerini doğrular |
| `applyHostIngress` / `removeHostIngress` | Bir sahibin girişini nesil (generation) kontrolleriyle yayınlar veya kaldırır |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Beklenen nesil bilgisini kullanarak bir sahibi geri yükler veya devralmayı geri alır |
| `recoverHostIngress` | Kesintiye uğramış bir giriş yayınını kurtarır |

İzleyiciler envanteri ve günlükleri okuyabilir. Konteynerleri başlatmak, durdurmak ve kaldırmak
için bir operatör veya yönetici gerekir. Bağlantı ayrıntıları, kaynak sağlama, ana bilgisayar
incelemesi ve ağ geçidi seçimi operatörleri, yöneticileri ve kimliği doğrulanmış
makineleri kabul eder. Giriş yapılandırması, devralma geri alma ve kurtarma işlemleri `admin`
veya `service_role` gerektirir. Bir servis kimlik bilgisi yalnızca kendisini kabul eden yöntemlere erişim izni verir.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes entegrasyonu.

| Yöntem | Etki |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Pod'ları listeler |
| `getPod({name, namespace?})` | Tek bir pod |
| `deletePod({name, namespace?})` | Pod'u siler |
| `getPodLogs({name, namespace?, tail?})` | Günlüklerin son kısmını alır |
| `listDeployments({namespace?})` | Dağıtımları (deployment) listeler |
| `scaleDeployment({name, replicas, namespace?})` | Ölçeklendirir |
| `restartDeployment({name, namespace?})` | Sıralı yeniden başlatma (rolling restart) |
| `listServices({namespace?})` | Servisleri listeler |
| `execInPod({pod, command, namespace?})` | Pod içinde komut çalıştırır |

`omnitron k8s ...` tarafından yönlendirilir. Her yöntem `admin` gerektirir.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Günlük sorgulama + akış.

| Yöntem | Etki |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Günlükleri filtreler |
| `getLogStats()` | Uygulama bazlı günlük boyutu + döndürme (rotation) istatistikleri |
| `getIngestionStats()` | Alınan / bırakılan toplamlar ve arabellek derinliği |
| `streamLogs({app?, level?, search?, tail?, since?})` | En eskiden yeniye doğru son `tail` kaydı (varsayılan 100) |
| `readLocalLaunchLogs({app, ...})` | Yerel stdout/stderr başlatma dosyalarını okur (`service_role`) |

`omnitron logs`, `queryLogs` veya `streamLogs` yöntemini çağırır. Tam metin
filtresinin `grep` değil `search` olduğuna ve `streamLogs`'un bir
yoklama (poll) olduğuna dikkat edin — şu ana kadar olan bir sayfa döndürür, açık bir
abonelik tutmaz.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Kayıtlı bir makineyi kontrol etmek, sağlık geçmişini incelemek veya yazılımını yönetmek için `OmnitronNodes` kullanın. İşlem sırası için [Linux dağıtımı ve kurtarma](./cluster.md#linux-system-delivery) bölümüne bakın.

| Yöntem kategorisi | Yöntemler |
| --------------- | ------- |
| Envanter | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Kontroller | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Geçmiş | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Çeşitli | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Uzak arka plan servisi (daemon) | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh ve telemetri | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Geçmiş onarımı (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Paket (bundle) işlemleri | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Uyarı teslimat tatbikatı](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Pasif aşama kurtarma | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Sistem teslimatı ve etkinleştirme | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Yükseltmeler | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Yönetilen arka uç dağıtımı | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Web uygulamasının yeşil/sarı/kırmızı erişilebilirlik çubuklarını çizmek için kullandığı
çalışma süresi çubuğu (uptime-bar) mekanizmasını içerir.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Console, CLI ve yerel MCP tarafından paylaşılan Xec ve kabuk otomasyonu. Omnitron 0.4.13 sürümünden itibaren `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` ve çağıran tarafından oluşturulan kararlı çalıştırma kimlikleri tek bir kalıcı yürütme sözleşmesini paylaşır. Tüm yöntemler `admin` gerektirir; insan oturumu servis sınırında yeniden doğrulanır. Değişiklik işlemleri, etkisini göstermeden önce bir denetim niyeti (audit intent) kaydetmelidir.

| Yöntem | Etki |
| ------ | ------ |
| `createPipeline(definition)` | Bir ardışık düzen (pipeline) tanımlar |
| `updatePipeline({id, definition, expectedRevision})` | İncelenen tanımı, kimliğini ve çalıştırma geçmişini koruyarak koşullu olarak değiştirir |
| `getPipeline({id})` | Bir ardışık düzeni, revizyonunu ve koşullu güncelleme yeteneğini okur |
| `listPipelines()` | Kayıtlı tüm tanımları listeler |
| `listWorkspace({project, stack?, limit?})` | Seçilen çalışma alanı için tanımları ve geçmiş çalıştırma özetlerini döndürür. Tanımlar güncel hedeflerini, çalıştırmalar ise kabul sırasında kaydedilen hedefleri kullanır. |
| `deletePipeline({id})` | Bir ardışık düzeni siler |
| `prepareRun({runId, id, expectedRevision, params?})` | Kararlı bir isteği yürütmeden kalıcı hale getirir |
| `startRun({runId, expectedDigest, params?})` | İncelenen isteği bir kez üstlenir veya mevcut makbuzunu kurtarır |
| `resumeRun({runId, expectedDigest, params?})` | Tamamlanmış işleri koruyarak ve belirsiz etkileri engelleyerek incelenen kontrol noktasından devam eder |
| `reconcileRun({runId})` | Hedef yakınsamasını veya bilinmeyen sonucu koruyarak, gönderim yapmadan uzak başlatma makbuzlarını inceler |
| `executePipeline({runId, id, expectedRevision, params?})` | Aynı kararlı çalıştırma kimliği sözleşmesi üzerinden hazırlar ve başlatır |
| `cancelRun({runId})` | İptal ister ve sahip olunan yürütmeyi bekler |
| `getRunStatus({runId})` | Adım başına sınırlı çıktı ve tanılama bilgileriyle tek bir çalıştırma |
| `listRuns({pipelineId?, limit?})` | Sınırlı geçmiş özetleri; adım çıktısını ve parametreleri hariç tutar |
| `inspectPhysicalRestore({project, stack, ...})` | Fiziksel bir PostgreSQL geri yükleme provasını ve kaydedilmiş kanıtlarını inceler |

Yürütme sınırları, revizyon incelemesi, iptal ve hata kurtarma için [Xec otomasyonu](./automation.md) sayfasına bakın. Bir `kind: "release"` adımı bir `PipelineReleaseTarget` taşır: kayıtlı proje, yığın, uygulama, üretici artefakt kimliği ve pakete göre derlenmiş giriş noktası. Doğrulanmış yerleşik sahip (resident owner) çalıştırılabilir dosyayı sağlar. Deneme bazlı `PipelineReleaseExecution` kayıtları, gözlemlenen kurulum ve sahip kanıtlarını kaydedilmiş tanımdan ayrı tutar. Bkz. [sabitlenmiş sürüm adımları](./automation.md#execute-a-pinned-release). Bir alt süreç, güvenilmeyen ajan kodu için bir yalıtım ortamı (sandbox) değildir.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` yalnızca yönetici (`admin`) içindir: sınırlandırılmış alt süreçlerde önyükleme (bootstrap) bildirimlerini yakalar ve son başarılı anlık görüntüyü kalıcı olarak saklar. `refreshed` ve uygulama başına `failures` döndürür; hata durumunda önceki üstveriyi (metadata) korur. Görüntüleyici (`viewer`) düzeyindeki `getTopology` ve `getTopologyWorkspace` ise önyükleme kodunu içe aktarmadan bildirim kaynağını, yakalama zamanını ve kapsama uyarılarını raporlar. Bkz. [bildirim kapsamı](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` açık bir görüntüleyici (`viewer`) işlemidir. Saklanan arşiv karmalarını (hash) ve bayt sayılarını sürüm kataloğu ile karşılaştırır, değiştirilmiş kurulu giriş noktalarını ve framework derleme üstverilerini raporlar ve hiçbir zaman başlatma alındısı (launch receipt) oluşturmaz. Düğüm tarafındaki karşılığı olan `OmnitronDaemon.inspectInstalledArtifacts({ names })`, kanonik sahip envanter anahtarlarını kabul eder ve insan okuyucuların yanı sıra kimliği doğrulanmış küme servis kimliklerine izin verir. Her ikisi de salt okunurdur, sınırlandırılmıştır ve durum yoklamasında (status polling) yer almaz. Bkz. [sürüm kanıtı](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` bir görüntüleyici (`viewer`) işlemidir. Kaynak sağlama (provisioning) yapmadan veya uygulama önyüklemelerini (bootstrap) içe aktarmadan zaman damgalı ön koşul denetimlerini, planlanan değişiklikleri ve açıkça doğrulanmamış kapsamı döndürür. İçe aktarılan yapılandırma adları Başlatma (Start) ile aynı çalışma zamanı kapsamına çözümlenir; rapor genel proje ve yığın (stack) adlarını korur. Eşzamanlı okuyucular devam eden bir incelemeyi paylaşır. Bkz. [başlatma öncesi hazırlık](./console.md#stacks).

Proje ve yığın (stack) kayıt defteri; sürüm denetimlerini, hesap işlemlerini, altyapı sahipliğini ve düğüm başına yaşam döngüsü alındılarını sunar.

| Yöntem kategorisi | Yöntemler |
| --------------- | ------- |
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
| Yerleştirme | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Sürüm hazırlığı | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Geçiş ve kurtarma | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Dağıtım | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` yalnızca yönetici (`admin`) içindir. `review` olmadan, bağlı çalışma kopyasına (mounted checkout) ve korunan kapsayıcıya karşı iki farklı 40 karakterlik Git commit'i arasındaki tek bir `lua/*.lua` değişikliği için yerel çalışma ağacı ağ geçidi yeniden yüklemesini önizler (`operation: 'reload'` veya `'adopt'`). `retainedStop` (devre dışı bırakılmış yerel bir yığındaki mevcut tamamlanmış `--keep-infrastructure` durdurma işleminin küçük harfli v4 UUID'si) geçirildiğinde, uygulamaları başlatmadan soğuk bir checkout ağ geçidini inceler (`savedStart: null`, `launch: 'separate-review-required'`). Döndürülen 64 karakterlik SHA-256 `review` özetini geçirmek bu kesin geçişi uygular ve yerel yolları, dosya içeriklerini veya işçi (worker) gözlemlerini kaydetmeden `project.infrastructure.reload-gateway` işlemini (mevcut olduğunda `retainedStop` dahil) denetim günlüğüne (audit) işler.

`reviewGatewayPreparation` ve `retryPublishedApplications` (her ikisi de yalnızca yönetici içindir), reddedilen bir doğrudan ağ geçidi yüklemesinin ardından incelenmiş kurtarma sürecini koordine eder. `reviewGatewayPreparation`, bir ana makine kiralaması (host lease) altında her iki kurulu uygulama ağacını, doğrudan seçiciyi (direct selector), hizmet veren nesli (serving generation) ve ret kanıtını doğrulayarak `{ gatewayReview }` döndürür. `gatewayReview` değerinin `retryPublishedApplications` yöntemine geçirilmesi; uygulamaları yeniden kurmadan, seçiciyi değiştirmeden veya ağ geçidini yeniden yüklemeden tek bir salt statik yeniden deneme gerçekleştirir.

`updateProject({ name, path })`, proje adını, kayıt geçmişini, etkin yığın ayarlarını ve çalışma alanı ad alanını koruyarak kayıtlı konumu değiştirir. Dizin taban adı (basename) bir yeniden adlandırma isteği değildir. Bir projeyi başka bir sürüm dizinine taşımadan önce çalışmakta veya başlamakta olan yığınları durdurun. Yapılandırma, bir sonraki başlatmada yeni yoldan yeniden yüklenir. Reddedilen bir yol, kaydı değiştirmeden bırakır. Güncellemeler için değişmez (immutable) bir sürüm dizini kullanın; aksi takdirde değişebilir bir `current` sembolik bağlantısı, süreç tanımları ile kurulu paket kimliklerinin uyuşmamasına neden olabilir.

Roller: tüm okuma işlemleri (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) `viewer` rolünü gerektirir; `startStack`, `stopStack` ve `resumeInstalledStack` işlemleri `operator` rolünü; proje CRUD (`addProject`, `updateProject`, `removeProject`) ve yığın CRUD (`createStack`, `deleteStack`) işlemleri ise `admin` rolünü gerektirir. Hedef mutasyonları (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) da `admin` rolü gerektirir. Bunlar yürütülebilir dağıtım yapılandırmasını değil, hedef niyeti (target intent) kalıcı hale getirir. Bkz. [çalışma alanı sözleşmesi](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` ve `stopStack({ project, stack, review?, keepInfrastructure? })` aynı katı boole modunu paylaşır. Belirtilmediğinde veya `false` olduğunda uygulamalar durduktan sonra yığının kapsayıcıları kaldırılır; `true` olduğunda ise kapsayıcılar ve sahiplikleri korunur. Dizeler, sayılar ve `null` geçersizdir. Bu mod inceleme özetinin, düğüm planının ve imzalı küme izninin bir parçasıdır; değiştirilmesi incelemeyi geçersiz kılar. Onaylanmış bir koruma alındısı `keepInfrastructure: true`, `keptContainers` ve boş bir `removedContainers` listesi kaydeder. Genel `stopOperation.keepInfrastructure` alanı, seçilen modu sayfa ve arka uç (backend) yeniden yüklemeleri boyunca taşır. Koruma, sürüm seçimini muhafaza eder ancak tıpkı tam durdurma gibi otomatik uygulama başlatmayı devre dışı bırakır. Yalnızca yöneticiye özel bir yürütme yolu eklemez veya bir görüntüleyiciye (`viewer`) mutasyon izni vermez.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Şifrelenmiş gizli veri (secret) CRUD işlemleri.

| Yöntem | Etki |
| ------ | ------ |
| `get({key})` | Şifresini çöz ve oku |
| `set({key, value})` | Şifrele ve sakla |
| `delete({key})` | Kaldır |
| `list()` | Anahtarları listele (değerler gizlidir) |
| `generate({key, bytes?, encoding?})` | Düz metnini döndürmeden rastgele bir gizli veri üret ve sakla |
| `copy({from, to})` | Düz metnini açığa çıkarmadan kasa (vault) anahtarları arasında gizli veri kopyala |

Her zaman `admin` rolüyle sınırlandırılmıştır.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Arka plan servisleri (daemon) arası durum senkronizasyonu (servisten servise, küme modunda kullanılır).

| Yöntem | Etki |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Bekleyen senkronizasyon verilerini çek |
| `issueAlertDrill()` | Kimliği doğrulanmış denetleyici için işçi (worker) üzerinde işaretli bir test olayı kuyruğa al |
| `inspectAlertDrill(ticket)` | Orijinal bilet için işçi kanıtını oku. Her iki tatbikat (drill) yöntemi de `service_role` gerektirir. |
| `ackDrained({ids})` | Çağıranın kalıcı olarak teslim aldığı verileri onayla |
| `getSyncStatus()` | Mevcut senkronizasyon durumu |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Saklanan geçmiş metriklerin sınırlandırılmış bir sayfasını oku; yönetici veya servis kimliği |
| `acknowledgeReconciliation({proofs})` | Saklanan kanıtları yükle (payload) ilişkili veritabanı kanıtlarına karşı kapat (yalnızca servis kimliği) |

`drainBuffer` ve `readUnverifiedMetrics` yöneticileri ve kimliği doğrulanmış makineleri kabul eder. Boşaltılan bir toplu işlemi yalnızca `service_role` onaylayabilir veya geçmiş kanıtları kapatabilir. Yöneticiler denetleyici üzerindeki `OmnitronNodes.reconcileNodeMetrics` aracılığıyla kayıtları inceler ve onarır. Varsayılan işlem incelemedir. Onarım için `restore: true` geçirin. Denetleyici her toplu işlemi kimliği doğrulanmış düğüm bağlantısına bağlar. Tüm Console okuma rolleri ve kimliği doğrulanmış makine `getSyncStatus` yöntemini çağırabilir.

Üretim replikasyonu, her bir slave düğümden `drainBuffer` toplu işlemlerini çekmek için master düğümün kimliği doğrulanmış mesh bağlantısını kullanır. Master, `ackDrained` çağrısını yapmadan önce bir toplu işlemi içeri alır; bekleyen kayıtlar onaylanana kadar yeniden deneme için erişilebilir kalır. Reddedilen kayıtlar beklemede kalır. Kalıcı olarak atılan kayıtlar hata olarak günlüğe kaydedilir ve açıkça onaylanır.

Replikasyon sorunlarını tanılarken bekleyen kayıtları, son onayı, düğüm erişilebilirliğini ve mesh günlüklerini inceleyin. Erişilemeyen bir ölçüm boş bir birikmiş iş listesi değil, bilinmeyen durumdur.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Ana makine envanteri.

| Yöntem | Etki |
| ------ | ------ |
| `getSnapshot({ fresh? }?)` | Ana makine CPU, bellek, bağlama noktaları (mount), harici arayüzler, kapsayıcılar ve çalışan arka plan servisi. Önbellekteki anlık görüntü eskidiyse taze bir okuma tek bir paylaşılan toplamayı bekler. |

Web uygulaması bunu ana makine bilgisi kartı için kullanır.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Yöntem | Rol | Etki |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Master üzerindeki yetkili okuyucular ve makine eşleri için aktarım (relay) istatistikleri |
| `previewReset({ scope })` | `admin` | Etkilenen tablo boyutlarını önizle (`TelemetryResetPreview`) ve 2 dakika geçerli tek kullanımlık bir inceleme UUID'si oluştur |
| `resetHistory({ scope, review })` | `admin` | Bağlı incelemeyi doğrula, seçilen tabloları kes (`truncate`) ve `telemetry.reset` denetim makbuzunu tek bir işlemde (transaction) işle (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Kayıp bir onay yanıtının ardından işlenmiş `TelemetryResetResult` sonucunu (veya `null`) sorgula |

İşçiler (workers), günlük ve metrik replikasyonu için kimliği doğrulanmış `OmnitronSync` protokolünü kullanır; bir denetleyici (controller) işlenen veriyi onaylar (bkz. [replikasyon kanıtı](./cluster.md)).

Sıfırlama işlemleri, denetim depolaması etkinleştirilmiş bir PostgreSQL denetleyicisi gerektirir (işçiler/köle düğümler ve yalnızca SQLite kullanan daemon'lar bunları reddeder). Her inceleme, çağıranın `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) ve veritabanı/tablo kimliğine (`oid` ve `pg_relation_filenode`) bağlıdır, 120 saniye sonra süresi dolar ve veritabanı yürütmesi başlamadan önce tüketilir.

Paylaşılan DTO'lar ve çalışma zamanı tür koruyucuları (type guards) `@omnitron-dev/omnitron/dto/services` üzerinden dışa aktarılır: `ITelemetryResetService`, `TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`, `TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`, `isTelemetryReview`, `isTelemetryResetPreview` ve `isTelemetryResetResult`.
Bkz. [`omnitron telemetry reset`](./cli.md#telemetry-reset) ve [Telemetri geçmişini sıfırlama](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Denetleyiciler (controllers), işçiler (workers) ve tek başına çalışan (standalone) daemon'lar katılımlarını raporlar. Kayıtlı bir denetleyici ek olarak PostgreSQL kirasını (lease) da raporlar.

| Yöntem | Etki |
| --- | --- |
| `getClusterState()` | Yetki, neden, kalıcı dönem (durable epoch), kira tazeliği, gözlemlenen lider ve eş (peer) sayısı |
| `stepDown()` | Yerel olarak rol düşür ve bu denetleyicinin dönemini serbest bırak |
| `isLeader()` | Bu düğümün onaylanmış güncel bir kiraya sahip olup olmadığı |

Tüm okuma işlemleri viewer/operator/admin rolü veya bir kontrol düzlemi (control-plane) servis kimliği gerektirir.
Görevden çekilme (`stepDown`), yönetici (`admin`) yetkisi gerektirir. Eski anonim oylama ve heartbeat yöntemleri kaldırılmıştır. Bir kira gözlemi uzak etkiler için bir çit (fence) değildir; bkz. [küme koordinasyonu](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Dağıtık iz (trace) alımı + sorgulama.

| Yöntem | Etki |
| ------ | ------ |
| `ingestSpan(span)` | Tek bir span gönder |
| `ingestBatch({spans})` | Birden fazla gönder |
| `getTrace({traceId})` | Tek bir iz |
| `queryTraces(filter)` | Servis / süre / durum / zaman aralığına göre filtrele |
| `getServiceMap()` | Türetilmiş servis-çağrı topolojisi |

## Yetki rolü özeti {#auth-role-recap}

| Rol        | Üyeler                            | Tipik yetenek |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Salt okunur inceleme |
| `operator`  | `operator`, `admin`                | Yaşam döngüsü + ölçeklendirme |
| `admin`     | yalnızca `admin`                   | İsteğe bağlı yürütme, otomasyon, SSH, kapatma, gizli anahtarlar (secrets), rol değişiklikleri |
| anonim      | soket erişimi olan herkes          | `ping` ve herkese açık oturum açma/oturum uç noktaları |

Aynı servis üzerindeki yöntemler rol açısından farklılık gösterebilir:
- `OmnitronAuth.signIn` anonimdir; `OmnitronAuth.getActiveSessions` kimliği doğrulanmış herhangi bir çağırıcı (`@Public({ auth: true })`) gerektirir ve yalnızca çağırıcının kendi kimliği üzerinde çalışır — `admin` kısıtlamasına tabi değildir.
- `OmnitronProject.listProjects` `viewer` rolündedir; `OmnitronProject.startStack` `operator` rolündedir; `OmnitronProject.deleteStack` `admin` rolündedir.

## Kodunuzdan bir servisi sorgulama {#querying-a-service-from-your-code}

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';
import type {
  IProjectRpcService,
  IDaemonService,
} from '@omnitron-dev/omnitron/dto/services';

// `Netron` takes a logger — pass your application's, or
// `createNullLogger()` to discard Netron's own output. `create` also
// starts it, which `connect` requires.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('unix://~/.omnitron/daemon.sock');

const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();

// Services without a published interface are queried untyped:
const deploy = await peer.queryInterface('OmnitronDeploy');
const legacyOperations = await deploy.getHistory({ app: 'sample/test/api', limit: 20 });
```

Aynı kod, URL değiştirilerek (`tcp://server:9700`) uzak bir daemon'a karşı da çalışır.

### Yalnızca istek (request-only) önyükleme bildirimleri — `defineRequestOnly` {#define-request-only}

Mühürlü bir önyükleme yapısının (bootstrap artifact), açık doğrulamaya kadar yan etkili arka plan görevlerini ertelerken kaydırılmış bir port ofsetinde istekleri kabul etmesi gerektiğinde, tanımını `@omnitron-dev/omnitron` paketinden `defineRequestOnly(input, spec)` ile dışa aktarın (`RequestOnlyDefinition`, `RequestOnlySpec`). Bu işlev, dinleyici portu veya açık topolojisi olmayan yalnızca arka plan modüllerini filtreler, `spec.portOffset` değerini uygular ve meta veri okuyucularının ve sıradan süreç sahiplerinin ertelenmiş işçileri yanlışlıkla başlatamaması için yaşam döngüsü kancalarını mühürler.

## Anti-pattern'ler {#anti-patterns}

- **RBAC olmadan herkese açık TCP düzlemi üzerinden durum değiştiren yöntemleri çağırmak.** Operatör düzeyindeki yöntemler uygulama durumunu değiştirir — yalnızca uygun kimlik doğrulama arkasından erişime açın.
- **RPC üzerinden uzun süren çağrılar yapmak.** Bazı yöntemler (dağıtım, yedek geri yükleme) dakikalarca sürebilir — uzun süre açık tutulan bir RPC yerine başlat-ve-unut (fire-and-forget) kalıplarını (çalıştırmayı başlat; durumu yokla) tercih edin.
- **Daemon'a kimliği doğrulanmamış telemetri göndermek.** Yönetilen işçiler replikasyon kayıtlarını giden kutularında (outbox) tutar. Teslimatı kayıtlı düğüm ve onun kalıcılık makbuzları üzerinden izleyin.
- **`OmnitronSync` servisini herkese açık bir API olarak görmek.** Bu, daemon'lar arası dahili bir mekanizmadır. Biçimi sürümler arasında bildirim yapılmaksızın değişebilir.

## Sürüm ve denetim servisleri {#release-and-audit-services}

`OmnitronRelease`, `preflight`, `list`, `get`, `getLog`, `builds`, `getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` ve `deployments` yöntemlerini sağlar. Operatörler bir derlemeyi (build) başlatmadan önce istenen proje revizyonundaki bir test seçimini incelemek için `previewTests` yöntemini kullanabilir. Derleme yürütmesi ve yapay nesne (artifact) durumu, dağıtım geçmişinden ayrıdır. İş akışı için bkz. [Sürümler ve doğrulama](./releases.md).

`OmnitronAudit`, her ikisi de yöneticilere (`admin`) kısıtlı olan `available` ve `list` yöntemlerini sunar. Boş bir sonucu hiçbir işlemin gerçekleşmediğinin kanıtı olarak yorumlamadan önce kullanılabilirliği (`available`) kontrol edin. Denetim izi (audit trail), kontrol düzlemi değişikliklerini kimin talep ettiğini ve sonuçlarını kaydeder.

## Console yönetimi ve SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. İşlemler (transactions), denetim ve oturum iptali için bkz. [Console erişimi](./access.md).

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Sahiplik, ana bilgisayar doğrulaması ve sınırlı ikili (binary) G/Ç için bkz. [SSH çalışma alanı](./terminal.md). Her iki servis de bir master üzerinde kayıtlıdır; bunlar uygulama kullanıcı yönetimi API'leri değildir.

## Ek daemon servis yöntemleri {#additional-daemon-service-methods}

| Servis | Herkese açık yöntemler |
| --- | --- |
| `OmnitronBackend` (3) | `status`, `controlAddress`, `startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, `flush`, `cleanup`, `evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`, `enroll`, `begin`, `getChallenge`, `approve`, `claim`, `acknowledge`, `status`, `cancel` |
| `OmnitronRetainedBindings` (4) | `identity`, `approve`, `apply`, `revoke` |
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submitEvent`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `list`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `adapters`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |

## Dosya çalışma alanı servisleri {#file-workspace-services}

| Dosya | Servis kimliği | Yöntemler | Rol kısıtı |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + canlı insan oturumu / güvenilir yerel CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | kimliği doğrulanmış ağ (mesh) servis kimliği |

`OmnitronFiles`, yalnızca master üzerinde çalışan yönetici API'sidir: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Her çağrı insan yetkisini yeniden doğrular; değişiklikler ve içerik okumaları denetim amacı (audit intent) gerektirir.

`OmnitronFileNode.invoke` her düğümde çalışır ve v1 tipli dosya protokolünü yalnızca kimliği doğrulanmış kontrol düzlemi servis eşleri için kabul eder. İşletim sistemi erişimi, özel hazırlama (private staging) ve kalıcı yazma makbuzlarını uygular. Bir tarayıcı veya uygulama RPC vekili (proxy) değildir. Bkz. [Dosya çalışma alanı](./files.md).

`OmnitronProject` içindeki alıcı durdurma, devam ettirme, yönlendirme ve devretme (handoff) işlemleri yalnızca kimliği doğrulanmış bir makine kimlik bilgisini kabul eder. `stopStack` ve `resumeInstalledStack`, bunları bir operatör adına koordine eder. Düğümler, bir etkiyi uygulamadan önce sahipliği ve kabulü doğrular. Kalıcı makbuzları, bir aktarım kesintisinden sonra denetleyici için erişilebilir durumdadır.

`OmnitronProject` ayrıca altı yöntem aracılığıyla (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) incelenmiş eklemeli (additive) PostgreSQL geçişlerini koordine eder; yazıcı çitleme (writer fencing) ve kalıcı sonuç saklama sorumluluğunu alıcının bağımsız yerel Unix soketi `OmnitronPreservedDataOwner` servisine (`@omnitron-dev/omnitron/recovery-review` paketinden `serveMigrationDataOwner`) devreder. `OmnitronFlows` ek olarak, Netron üzerinden (`daemon.inbox_changed`) özel gelen kutusu okundu makbuzlarını eşitlemek için `OmnitronAlerts.markNotificationsRead` yanında `markNotificationsRead` (ve `notifications` üzerinde `inboxFor`) yöntemini sunar. `OmnitronInfra` üzerindeki konteyner değişiklikleri, eski bir eylemin yeniden oluşturulmuş bir konteyner üzerinde işlem yapamaması için `ManagedContainerTarget` (`expectedContainerId`) kabul eder. Bkz. [İncelenmiş eklemeli PostgreSQL geçişleri](./migrations.md#reviewed-additive-postgres-migrations).

## Ayrıca bkz. {#see-also}

- [Daemon](./daemon.md) — `OmnitronDaemon` servisi + kimlik doğrulama modeli
- [Mimari](./architecture.md) — bu servislerin yaşadığı yer
- [CLI](./cli.md) — komutların çoğu doğrudan buradaki bir yöntemle eşleşir
- [Console](./console.md) — web uygulaması aynı servisleri kullanır
