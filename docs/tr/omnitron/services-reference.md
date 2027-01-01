---
sidebar_position: 6
id: "tr/omnitron/services-reference"
slug: "/tr/docs/omnitron/services-reference"
title: "Servis referansı"
description: "Daemon tarafından sunulan tüm RPC servisleri — adlar, metotlar ve roller."
locale: "tr"
canonicalId: "omnitron/services-reference"
canonicalSha256: "bca68d059464b655"
---

# Servis referansı {#services-reference}

Aşağıdaki [dizinlenmiş kaynak](../reference/api-index.mdx) için servis kimliğini ve herkese açık metot sayısını buradan inceleyebilirsiniz. Bir istemcinin hangi çağrıları yapabileceğini roller, aktarım kısıtlamaları ve etkin modüller belirler. Yerel bir yönetici ile kayıtlı bir eş (peer), bir akış transferini incelemek için farklı servisler kullanır. [Daemon kimlik doğrulaması](./daemon.md#auth-flow)

Örnek yolu kendi edindiğiniz Omni kaynak kodu kopyasıyla değiştirerek bu sayfayı
web sitesi deposu kök dizininden yeniden doğrulayın:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Bu kontrol, her servis sınıfını ve sınıfın kendi `@Public` metotlarını daemon'dan ve içe aktarılan Titan sağlık servisinden okur, ardından bunları tabloyla karşılaştırır. Bkz.
[kaynak kodu indirme yönergeleri](../community/contributing.md#work-on-the-documentation).

## Hızlı dizin {#quick-index}

| Dosya | Servis kimliği (Netron) | Metotlar | Rol kapısı (tipik) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | kontrol düzlemi okuma (durum); yerel Unix yöneticisi (kontrol adresi ve Console yayını) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (etkin izinler) + admin (hesaplar) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + canlı insan oturumu / güvenilir yerel CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (okuma + kendi okundu bilgileri) + operator (değişiklik) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | karma (5 `allowAnonymous`; 2 kimlik doğrulamalı) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (okuma) + admin (değişiklik) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (geçmiş) + operator (dağıtım/geri alma) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (abone olma, abonelikten çıkma, istatistikler) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Viewer okumaları, operator envanter ve yerleşim tutmaları (`drainNode`/`resumeNode`), admin çevrimdışı sürüm çıkarma |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operator'lar grafikleri önizler ve oda önerileri gönderir. Yöneticiler etkinleştirmeleri, teslimatları ve okundu bilgilerini yönetir. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Yönetici hazırlar, davet eder, iptal eder, teslim eder ve alıcı denetleyicinin alındısını kontrol eder. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Eş yoklaması ve alındısı için kayıtlı servis kimliği ve aktarım kabulü. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Viewer envanter ve depolama gözlemleri, operator konteyner kontrolü, kontrol düzlemi depolama kabulü, kısıtlı ana bilgisayar ve ağ geçidi eylemleri |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | günlük sorguları ve istatistikleri için viewer, `readLocalLaunchLogs` için `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 49 | Viewer envanteri, operator paket işlemleri, admin onarım, tatbikatlar ve sistem geçişleri |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Her işlem kayıtlı kimliğini, imzasını veya seremoniye özgü kanıtını doğrular. [Sahip kurtarma](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + canlı insan oturumu / güvenilir yerel CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Viewer okumaları ve incelemeleri, operator başlatma/durdurma, yönetici kayıtları, yerel ağ geçidi yeniden yüklemelerini, hazırlanmış sürüm geçişlerini, incelenmiş eklemeli PostgreSQL geçişlerini ve makine kimlik bilgisi alıcı protokolünü yönetir |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Viewer envanteri, operator test önizlemesi, günlükler, derleme ve tasdik (attestation), admin temizleme ve geçersiz kılmalar |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Özel yerel Unix soketi üzerinden örnek yöneticisi. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Operator oda eylemleri, tur kapsamlı araçlar ve yerel bağlı bağdaştırıcılar. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Kontrol düzlemi okumaları, kısıtlı onarım ve yalnızca makineye özgü tatbikat işlemleri |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (okuma); operator/admin (veri alımı) |

Küme katılımı; denetleyiciler, worker'lar ve tek başına çalışan daemon'lar üzerinde sunulur:

| Dosya | Servis kimliği (Netron) | Metotlar | Rol kapısı |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | kimlik doğrulamalı okumalar ve yönetici görev devri |

Ayrıca çekirdek denetleyici (supervisor):

| Dosya | Servis kimliği | Metotlar | Rol kapısı |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | karma — bkz. [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Daemon, rol korumalı metrik cephesini sunar ve Titan sağlık servisini içe aktarır:

| Dosya | Servis kimliği | Metotlar | Rol kapısı |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Viewer/kontrol düzlemi okumaları (`getStorageStatus` dahil); operator/kontrol düzlemi `flush`; admin `cleanup` ve `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | herkese açık `live` ve `ready`, 5 ayrıntılı metot kontrol düzlemi okuma erişimi gerektirir |

`OmnitronMetrics` her metot için yetkilendirme gerektirir. Belirli bir daemon'ın kimliği doğrulanmamış bir bağlantıya hangi tanılama metotlarını açtığını kontrol etmek için `omnitron doctor` kullanın. Gözlemlenen açık yüzeyi `auth.anonymous-surface` olarak raporlar.

## Adlandırma kuralı {#naming-convention}

Çoğu servis kimliği, sürüm son eki olmadan `Omnitron<Subsystem>` PascalCase biçimini kullanır. `Health@1.0.0` bu kuralın istisnasıdır ve yeniden adlandırılmayacaktır: bu kimlik, modülü içe aktaran her uygulama için `@omnitron-dev/titan-health` tarafından bildirilen Netron'un kendi sürümlendirilmiş biçimidir; dolayısıyla omnitron'un değiştirebileceği bir ad değildir. Sorgularken son eki dahil edin.

## `availableServices` neleri listeler {#what-availableservices-lists}

Bir `query_interface` çağrısı başarısız olduğunda, daemon sahip olduğu kimlikleri günlüğe yazar.
Bu liste bu sayfanın bir **üst kümesidir**: yönetilen uygulamalar
kendi servislerini aynı Netron kayıt defterine kaydeder. Bir uygulama,
daemon'ın kendi servislerinin yanı sıra `TransformWorker` servisini de kaydedebilir.
Bu listede yer alan bir ad bir daemon servisinin kanıtı değildir ve
bu sayfada bulunmaması da bir eksiklik kanıtı değildir.

Servisleri Netron'un standart arayüz mekanizması üzerinden sorgulayın:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI ve web uygulaması perde arkasında tam olarak bunu yapar. Tiplenmiş istemci
arayüzleri `@omnitron-dev/omnitron/dto/services` alt yolundan yayımlanır
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); diğer servisler
`queryInterface(serviceId)` ile tipsiz olarak sorgulanabilir.

## Servis bazında özet {#per-service-summary}

Her alt bölüm doğrudan çağırabileceğiniz metotları listeler. Tam parametre ve
dönüş tipleri için `src/services/<name>.rpc-service.ts` dosyasına ve içe
aktardığı `src/shared/dto/` tiplerine bakın.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Operatör tarafından tanımlanan eşikler (metriğin değeri aşması, uygulamanın N kez çökmesi vb.) için uyarı kuralları ve teslimat.

| Metot | Etki |
| ------ | ------ |
| `getRules()` | Tüm uyarı kuralları |
| `createRule(...)` | Yeni bir kural tanımlar |
| `updateRule({id, expectedRevision?, ...})` | Bir kuralı yamalar (isteğe bağlı `expectedRevision` eşzamanlı düzenlemelere karşı korur) |
| `deleteRule({id, expectedRevision?})` | Bir kuralı kaldırır (isteğe bağlı `expectedRevision` ile `AlertRuleTarget`) |
| `getEvents({ruleId?, status?, limit?})` | Tetiklenmiş uyarı olayları |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Onaylandı (acknowledged) olarak işaretler |
| `getActiveAlerts({limit?, inboxFor?})` | Şu anda tetikte olan, çözülmemiş uyarılar (kullanıcı başına okundu durumunu yansıtmak için `inboxFor` geçin) |
| `markNotificationsRead({inboxFor, ids})` | Kullanıcı başına uyarı gelen kutusu okundu bilgilerini kalıcı olarak kaydeder (`viewer`+) |
| `getSummary()` | Toplam sayılar (açık / onaylanmış / çözülmüş) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Kullanıcı kimlik doğrulaması, oturum yönetimi, JWT düzenleme.

| Metot | Etki |
| ------ | ------ |
| `signIn(credentials)` | Oturum başlatır; JWT + oturum kimliği döndürür |
| `validateToken({token})` | Bir JWT'yi doğrular; talepleri (claims) döndürür |
| `validateSession({sessionId})` | Bir oturum kimliğini doğrular |
| `refreshSession({sessionId})` | Oturum süresini yeniler |
| `signOut({sessionId})` | Oturumu sonlandırır |
| `getActiveSessions()` | Çağıranın kendi etkin oturumlarını listeler |
| `changePassword({oldPassword, newPassword})` | Self-servis parola değişikliği |

`signIn`, `validateToken`, `validateSession`, `refreshSession` ve
`signOut` metotlarının tümü `allowAnonymous` durumundadır (oturum kimliği / belirteç
kimlik bilgisidir). `getActiveSessions` ve `changePassword` ise
`@Public({ auth: true })` ile işaretlenmiştir — kimliği doğrulanmış herhangi bir
çağıran kendi kimliği üzerinde işlem yapar (admin kapısına tabi değildir).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Veritabanı yedekleme, geri yükleme, zamanlama.

| Metot | Etki |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Tek bir veritabanının tek seferlik yedeğini alır |
| `createArtifactBackup({project, stack, kind, bucket?})` | Bir yığının `storage-objects` (açık bucket ile) veya `tor-keys` verilerini yakalar |
| `createAllBackups(...)` | Kayıtlı tüm veritabanlarını yedekler |
| `createFullBackup(...)` | Veritabanı dışı durumları da içeren tam yedek alır |
| `listBackups({database?})` | Kullanılabilir yedekleri listeler |
| `restoreBackup({backupId, operationId?})` | Bir yedekten geri yükler |
| `deleteBackup({backupId})` | Bir yedek dosyasını siler |
| `setSchedule({database, cron})` | Yinelenen yedeklemeleri yapılandırır |
| `getSchedule({database})` | Geçerli zamanlamayı okur |
| `listSchedules()` | Yapılandırılmış tüm zamanlamalar |
| `getBackupStatus()` | Etkin veritabanı aktarım bütçesi, zamanlama sonuçları, sonraki çalıştırmalar ve yığın kapsamı |
| `removeSchedule({database})` | Bir zamanlamayı kaldırır |
| `listOperations()` | İncelenmiş bilinmeyen yedekler dahil bekleyen yedekleme ve geri yükleme alındıları |
| `getOperation({id})` | Saklanan bir işlem alındısını okur veya yoksa `null` döndürür |
| `cancelOperation({id, revision})` | İncelenmiş tam işlem revizyonunun iptalini ister |
| `reconcileOperation({id, revision})` | Arka uç sahipliği kaybolduktan sonra saklanan yürütme kanıtını inceler; etkiyi asla yeniden oynatmaz |
| `acknowledgeUnknownBackup({id, revision, reason})` | Bilinmeyen sonucu ve geri yükleme kısıtlamasını korurken yeni bir yedeğe izin veren yönetici kararını kaydeder; 0.4.13 sürümünden itibaren kullanılabilir |

`omnitron backup` komutları tarafından yönlendirilir. Okumalar (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) `viewer` rolüne bağlıdır;
her değişiklik işlemi `admin` gerektirir.

Bir işlem kimliği (operation ID) tek bir denemeyi tanımlar;
bunu yeniden kullanmak yedeklemeyi veya geri yüklemeyi tekrar çalıştırmaz. İptal veya
mutabakat öncesinde en son alındıyı okuyun: değişmiş bir revizyon reddedilir. İptal işlemi,
tamamlanma doğrulanmadığı sürece `cancelling` veya `unknown` döndürebilir ve bir geri yükleme
tarafından hâlihazırda uygulanmış veritabanı yazmalarını geri almaz. Mutabakat, kayıtlı
yürütme kaynağını gözlemler; eksik bir süreçten başarı çıkarımı yapamaz veya doğrulanmamış
bir işlemi yeniden oynatamaz. Yönetici incelemesi, kimliği doğrulanmış aktörü ve tam revizyonu
kaydeder; bir arşivi onaylamaz veya bir yürütücüyü durdurmaz. Çevrimiçi/çevrimdışı kabul ve
uyumlu çalışma zamanı gereksinimi için bkz. [bilinmeyen yedek incelemesi](./cli.md#backup-unknown-review).

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Eski uygulama bazlı işlem kayıtlarına uyumluluk erişimi.

| Yöntem | Etki |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Reddeder: sürüm/yığın (release/stack) dağıtım iş akışını kullanın |
| `rollback({app, deployedBy?})` | Herhangi bir değişiklik yapılmadan önce reddeder; önceki sürümü yığın iş akışı üzerinden seçin |
| `getHistory({app?, limit?})` | Korunan eski işlem kayıtları; etiketler artefakt kanıtı değildir |
| `listDeployableApps()` | Boş liste: uygulama bazlı bir artefakt yürütücüsü kurulu değildir |

Tarihsel strateji etiketleri, uygulanmış bir devreye alımın kanıtı olarak değil, kaydedilmiş istekler olarak saklanır.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Docker ve SSH genelinde Omnitron tarafından yönetilen hedeflerin keşfi.

| Yöntem | Etki |
| ------ | ------ |
| `discoverContainers()` | Yerel Docker'ı tarar |
| `discoverNodes({hosts})` | Verilen ana makineleri SSH ile tarar |
| `scanAll()` | Birleşik tarama |

`omnitron discover` tarafından kullanılır.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Netron üzerinden süreçler arası olay veriyolu. Web uygulaması, canlı kullanıcı arayüzü güncellemeleri için buraya abone olur.

| Yöntem | Etki |
| ------ | ------ |
| `subscribe({channels, ...})` | Bir abone kaydeder; `subscriberId` döndürür |
| `unsubscribe()` | Çağıran bağlantıya ait aboneliği sonlandırır |
| `getStats()` | Abone sayısı |

Her üç yöntem de izleyicilere izin verir. Yayınlama daemon içine özgüdür.

Tiplenmiş kanal sabitleri ve olay yükleri `@omnitron-dev/omnitron/dto/events` modülünden dışa aktarılır (`APP_EVENTS`, `INFRA_EVENTS`, `ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`, `NODE_EVENTS`, `DAEMON_EVENTS` — `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'` dahil — `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` = `'omnitron:event'`, ayrıca `DaemonEvent<T>` ve `EventChannel` tipleri):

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
| ------ | ------ |
| `listNodes()` | Kayıtlı tüm düğümler |
| `getNode({nodeId})` | Tek bir düğümü inceler |
| `getSummary()` | Toplu sağlık durumu / sayılar |
| `registerNode(registration)` | Filoya bir düğüm ekler |
| `removeNode({nodeId})` | Kaldırır |
| `setRole({nodeId, role})` | Bir düğümün rolünü yükseltir / düşürür |
| `drainNode({nodeId})` | Bir uç nokta yerleştirme bekletmesi koyar (`{ success, drainRevision }`); çalışan süreçler ayakta kalır |
| `resumeNode({nodeId, drainRevision})` | Düğüm güncel bir canlılık sinyaline (`<= 30s`) ve eşleşen bir `drainRevision` değerine sahip olduğunda yerleştirme bekletmesini kaldırır (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Çevrimdışı bir düğümdeki yerleştirme bekletmesini kaldırır ve düğümü çevrimdışı olarak işaretler (`admin`) |

Okumalar (`listNodes`, `getNode`, `getSummary`) `viewer` rolüne; envanter güncellemeleri ve yerleştirme bekletmeleri (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`) `operator` rolüne tabidir; `releaseOfflineNode` ise `admin` gerektirir. Zamanlayıcı, yerel canlılık durumunu kendi kaydı üzerinden kaydeder.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Aktif sağlık yoklamaları — isteğe bağlı olarak HTTP / TCP / DB kontrollerini çalıştırır.

| Yöntem | Etki |
| ------ | ------ |
| `checkApp({appName, port?})` | Tek bir uygulamayı yoklar |
| `checkApps()` | Her uygulamayı yoklar |
| `checkInfrastructure()` | Postgres / Redis vb. bileşenleri yoklar |
| `checkAll()` | Tam platform sağlık raporu |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Sağlanmış altyapı envanteri, konteyner kontrolü ve ana makine sahipliğindeki giriş (ingress).

| Yöntem | Etki |
| ------ | ------ |
| `getState()` | Tam altyapı durumu (konteynerler, ortam değişkenleri, ağlar) |
| `listContainers()` | Yönetilen tüm konteynerler |
| `getConnectionInfo({service})` | Mantıksal bir servis için çözümlenmiş ana makine / port / kimlik bilgileri |
| `getContainerLogs({container, tail?})` | Tek bir konteynerin günlüklerinin son satırlarını getirir |
| `startContainer({container, expectedContainerId?})` | Yönetilen bir konteyneri başlatır (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Yönetilen bir konteyneri durdurur (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Yönetilen bir konteyneri kaldırır (`ManagedContainerTarget`) |
| `reviewStack` | Mevcut bir yığın altyapısını uzlaştırmadan koruma açısından inceler |
| `provisionStack` / `inspectHostServices` | Yürütücü ana makine üzerindeki altyapıyı sağlar veya inceler |
| `observeHostStartup` | Komut satırlarını, günlükleri veya kimlik bilgilerini okumadan seçili ana makine birimlerini yoklar |
| `selectGatewayModule` | Alıcı durdurma (recipient stop) altında, korunan bir ağ geçidi üzerindeki gözden geçirilmiş Lua modülünü doğrular ve seçer |
| `configureHostIngress` / `getHostIngress` | Giriş sahipliğini yapılandırır veya yapılandırılmış/gözlemlenen durumu okur |
| `checkHostIngress` / `validateHostIngress` | Önerilen değişikliği inceler ve yayınlama girdilerini doğrular |
| `applyHostIngress` / `removeHostIngress` | Üretim (generation) kontrolleriyle bir sahibin girişini yayınlar veya kaldırır |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Beklenen üretimi kullanarak bir sahibi geri yükler veya devralmayı geri alır |
| `recoverHostIngress` | Kesintiye uğramış bir giriş yayınlamasını kurtarır |
| `observeStorage` / `storageActivity` | Yerel depolama paylarını, bağlama sınırlarını ve aktif/duraklatılmış depolama toplu iş rezervasyonlarını okur (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Sınırlı denetleyici depolama toplu iş biletlerini inceler, rezerve eder, gönderir ve sonuçlandırır (`CONTROL_PLANE_ROLES`) |

İzleyiciler envanteri ve günlükleri okuyabilir. Konteynerleri başlatmak, durdurmak ve kaldırmak için operatör veya yönetici gerekir. Bağlantı ayrıntıları, sağlama, ana makine denetimi ve ağ geçidi seçimi; operatörleri, yöneticileri ve kimliği doğrulanmış makineleri kabul eder. Giriş yapılandırması, devralma geri alımı ve kurtarma işlemleri `admin` veya `service_role` gerektirir. Bir servis kimlik bilgisi yalnızca kendisini kabul eden yöntemlere erişim sağlar.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes entegrasyonu.

| Yöntem | Etki |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Pod'ları listeler |
| `getPod({name, namespace?})` | Tek bir pod |
| `deletePod({name, namespace?})` | Pod'u siler |
| `getPodLogs({name, namespace?, tail?})` | Günlüklerin son satırlarını getirir |
| `listDeployments({namespace?})` | Dağıtımları (deployment) listeler |
| `scaleDeployment({name, replicas, namespace?})` | Ölçeklendirir |
| `restartDeployment({name, namespace?})` | Sıralı yeniden başlatma |
| `listServices({namespace?})` | Servisleri listeler |
| `execInPod({pod, command, namespace?})` | Pod içinde komut çalıştırır |

`omnitron k8s ...` tarafından yönlendirilir. Her yöntem `admin` gerektirir.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Günlük sorgulama + akış (streaming).

| Yöntem | Etki |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Günlükleri filtreler |
| `getLogStats()` | Uygulama bazlı günlük boyutu + döndürme istatistikleri |
| `getIngestionStats()` | Alınan / düşürülen toplamlar ve arabellek derinliği |
| `streamLogs({app?, level?, search?, tail?, since?})` | En eskiden başlayarak son `tail` kaydı (varsayılan 100) |
| `readLocalLaunchLogs({app, ...})` | Yerel stdout/stderr başlatma dosyalarını okur (`service_role`) |

`omnitron logs`, `queryLogs` veya `streamLogs` yöntemini çağırır. Tam metin filtresinin `grep` değil `search` olduğuna ve `streamLogs` yönteminin bir yoklama (poll) olduğuna dikkat edin — şimdiki zamana kadar olan bir sayfayı döndürür, açık bir abonelik tutmaz.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Kayıtlı bir makineyi kontrol etmek, sağlık geçmişini incelemek veya yazılımını yönetmek için `OmnitronNodes` kullanın. İşlem sırası için [Linux teslimatı ve kurtarma](./cluster.md#linux-system-delivery) bölümüne bakın.

| Yöntem kategorisi | Yöntemler |
| --------------- | ------- |
| Envanter | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Kontroller | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Geçmiş | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Çeşitli | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Uzak daemon | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Ağ örgüsü ve telemetri | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Tarihsel onarım (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Paket (bundle) işlemleri | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Uyarı teslimat tatbikatı](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Pasif aşama kurtarma | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Sistem teslimatı ve etkinleştirme | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`) |
| Yükseltmeler | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Yönetilen arka uç devreye alımı | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Web uygulamasının yeşil/sarı/kırmızı erişilebilirlik çubuklarını çizmek için kullandığı çalışma süresi çubuğu (uptime-bar) mekanizmasını içerir.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Console, CLI ve yerel MCP tarafından paylaşılan Xec ve kabuk otomasyonu. Omnitron 0.4.13 sürümünden itibaren `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` ve çağıran tarafından oluşturulan kararlı çalıştırma kimlikleri tek bir dayanıklı yürütme sözleşmesini paylaşır. Tüm yöntemler `admin` gerektirir; insan oturumu servis sınırında yeniden doğrulanır. Değişiklikler yürürlüğe girmeden önce bir denetim niyeti (audit intent) kaydetmelidir.

| Yöntem | Etki |
| ------ | ------ |
| `createPipeline(definition)` | Bir ardışık düzen (pipeline) tanımlar |
| `updatePipeline({id, definition, expectedRevision})` | Kimliğini ve çalıştırma geçmişini koruyarak gözden geçirilmiş tanımı koşullu olarak değiştirir |
| `getPipeline({id})` | Tek bir ardışık düzeni, revizyonunu ve koşullu güncelleme yeteneğini okur |
| `listPipelines()` | Kayıtlı tüm tanımları listeler |
| `listWorkspace({project, stack?, limit?})` | Seçilen çalışma alanı için tanımları ve tarihsel çalıştırma özetlerini döndürür. Tanımlar geçerli hedeflerini, çalıştırmalar ise kabul sırasında kaydedilen hedefleri kullanır. |
| `deletePipeline({id})` | Bir ardışık düzeni siler |
| `prepareRun({runId, id, expectedRevision, params?})` | Kararlı bir isteği yürütmeden kalıcı hale getirir |
| `startRun({runId, expectedDigest, params?})` | Gözden geçirilmiş isteği bir kez sahiplenir veya mevcut alındısını kurtarır |
| `resumeRun({runId, expectedDigest, params?})` | Tamamlanan işi koruyarak ve belirsiz etkileri engelleyerek gözden geçirilmiş kontrol noktasından devam eder |
| `reconcileRun({runId})` | Dağıtım yapmadan uzak başlatma alındılarını inceler; hedef yakınsamasını veya bilinmeyen sonucu korur |
| `executePipeline({runId, id, expectedRevision, params?})` | Aynı kararlı run-ID sözleşmesi üzerinden hazırlar ve başlatır |
| `cancelRun({runId})` | İptal ister ve sahiplenilen yürütmeyi bekler |
| `getRunStatus({runId})` | Adım başına sınırlı çıktı ve tanılama bilgileriyle tek bir çalıştırma |
| `listRuns({pipelineId?, limit?})` | Sınırlı geçmiş özetleri; adım çıktısını ve parametreleri hariç tutar |
| `inspectPhysicalRestore({project, stack, ...})` | Fiziksel bir PostgreSQL geri yükleme provasını ve kaydedilmiş kanıtlarını inceler |

Yürütme sınırları, revizyon incelemesi, iptal ve hata kurtarma için [Xec otomasyonu](./automation.md) bölümüne bakın. Bir `kind: "release"` adımı bir `PipelineReleaseTarget` taşır: kayıtlı proje, yığın, uygulama, üretici artefakt kimliği ve pakete göreli derlenmiş giriş noktası. Doğrulanmış yerleşik sahip çalıştırılabilir dosyayı sağlar. Deneme bazlı `PipelineReleaseExecution` kayıtları, gözlemlenen kurulum ve sahip kanıtlarını kayıtlı tanımdan ayrı tutar. Bkz. [sabitlenmiş sürüm adımları](./automation.md#execute-a-pinned-release). Bir alt süreç, güvenilmeyen ajan kodu için bir yalıtım ortamı (sandbox) değildir.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` yalnızca yönetici (`admin`) rolüne açıktır:
sınırlandırılmış alt süreçlerde bootstrap bildirimlerini yakalar ve son başarılı
anlık görüntüyü kalıcı olarak saklar. Başarısızlık durumunda önceki meta verileri
koruyarak `refreshed` ve uygulama bazlı `failures` değerlerini döndürür. Görüntüleyici
(`viewer`) işlemleri olan `getTopology` ve `getTopologyWorkspace`, bootstrap kodunu
içe aktarmadan bildirim kaynağını, yakalama zamanını ve kapsam uyarılarını raporlar.
Bkz. [bildirim kapsamı](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` açık bir görüntüleyici (`viewer`) işlemidir. Saklanan arşiv karmalarını ve bayt sayılarını sürüm kataloğuyla karşılaştırır, değiştirilen kurulu giriş noktalarını ve framework derleme meta verilerini raporlar ve hiçbir zaman başlatma makbuzu oluşturmaz. Düğüm tarafındaki karşılığı olan `OmnitronDaemon.inspectInstalledArtifacts({ names })`, kanonik sahip envanter anahtarlarını kabul eder ve insan okuyucuların yanı sıra kimliği doğrulanmış küme servis kimliklerine izin verir. Her ikisi de salt okunurdur, sınırlandırılmıştır ve durum yoklamasından hariç tutulmuştur. Bkz. [sürüm kanıtları](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` bir görüntüleyici (`viewer`) işlemidir. Ortam
hazırlığı yapmadan veya uygulama bootstrap'larını içe aktarmadan zaman damgalı ön koşul
kontrollerini, planlanan değişiklikleri ve açıkça doğrulanmamış kapsamı döndürür. İçe
aktarılan yapılandırma adları Start ile aynı çalışma zamanı kapsamına çözümlenir;
rapor herkese açık proje ve yığın adlarını korur. Eşzamanlı okuyucular devam eden
bir incelemeyi paylaşır. Bkz. [başlatma öncesi hazırlık](./console.md#stacks).

Proje ve yığın kayıt defteri; sürüm kontrollerini, hesap işlemlerini, altyapı sahipliğini ve düğüm bazlı yaşam döngüsü makbuzlarını sunar.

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
| Alıcı yönlendirme ve devretme | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Yerleştirme | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Sürüm hazırlığı | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Geçiş ve kurtarma | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Dağıtım | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` ve `migrateRelease` (yalnızca `admin`), program bazlı defterlerle korunan PostgreSQL bağlamalarına karşı hazırlanmış yerel sürüm geçişlerini inceler ve çalıştırır (`reviewStackMigrations`/`migrateStack`/`getStackMigration` tarafından reddedilir). `dispatchReviewedRelease` (yalnızca `admin`), sürdürülebilir sürüm dağıtımı için tek kullanımlık denetleyici deneme sayaçları bağlar; `checkRelease`/`deployReviewedRelease` ise `infrastructure: 'preserve'` altında `applicationChange` (`{ add }` veya `{ returnOf }`) kabul eder.

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
yalnızca `admin` rolüne açıktır. `review` olmadan, bağlanmış çalışma kopyası (checkout)
ve korunmuş kapsayıcıya karşı iki farklı 40 karakterlik Git commit'i arasındaki tek bir
`lua/*.lua` değişikliği için yerel çalışma ağacı ağ geçidi yeniden yüklemesini önizler
(`operation: 'reload'` veya `'adopt'`). `retainedStop` (devre dışı bırakılmış yerel
bir yığındaki mevcut tamamlanmış `--keep-infrastructure` durdurmasının küçük harfli v4
UUID'si) geçirildiğinde, uygulamaları başlatmadan soğuk bir çalışma kopyası ağ geçidini
inceler (`savedStart: null`, `launch: 'separate-review-required'`). Döndürülen 64
karakterlik SHA-256 `review` özeti geçirildiğinde tam olarak bu geçişi uygular ve yerel
yolları, dosya içeriklerini veya çalışan gözlemlerini kaydetmeden
`project.infrastructure.reload-gateway` denetim kaydını (varsa `retainedStop` dahil)
oluşturur.

`reviewGatewayPreparation` ve `retryPublishedApplications` (her ikisi de yalnızca `admin`),
reddedilen bir doğrudan ağ geçidi yüklemesinin ardından incelenmiş kurtarma sürecini
koordine eder. `reviewGatewayPreparation`, bir ana makine kiralaması altında her iki
kurulu uygulama ağacını, doğrudan seçiciyi, hizmet veren nesli ve ret kanıtını
doğrulayarak `{ gatewayReview }` döndürür. `gatewayReview` değerinin
`retryPublishedApplications` yöntemine geçirilmesi, uygulamaları yeniden kurmadan,
seçiciyi değiştirmeden veya ağ geçidini yeniden yüklemeden yalnızca statik tek bir
yeniden deneme gerçekleştirir.

`updateProject({ name, path })`; proje adını, kayıt geçmişini, etkin yığın ayarlarını
ve çalışma alanı ad alanını koruyarak kayıtlı konumu değiştirir. Dizin temel adı bir
yeniden adlandırma isteği değildir. Bir projeyi başka bir sürüm dizinine taşımadan önce
çalışan/başlatılan yığınları durdurun. Yapılandırma bir sonraki başlatmada yeni yoldan
yeniden yüklenir. Reddedilen bir yol kaydı değiştirmeden bırakır. Güncellemeler için
değişmez bir sürüm dizini kullanın; aksi takdirde değiştirilebilir bir `current`
sembolik bağlantısı süreç tanımları ile kurulu paket kimliklerinin uyuşmamasına neden
olabilir.

Roller: tüm okuma işlemleri (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) `viewer` rolüne;
`startStack`, `stopStack` ve `resumeInstalledStack` `operator` rolüne; proje CRUD
işlemleri (`addProject`, `updateProject`, `removeProject`) ve yığın CRUD işlemleri
(`createStack`, `deleteStack`) `admin` rolüne bağlıdır. Hedef değişiklikleri
(`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) de `admin` rolünü gerektirir.
Bunlar yürütülebilir dağıtım yapılandırmasını değil, hedef niyetini kalıcı olarak saklar.
Bkz. [çalışma alanı sözleşmesi](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` ve
`stopStack({ project, stack, review?, keepInfrastructure? })` aynı katı boole modunu
paylaşır. Belirtilmediğinde veya `false` olduğunda uygulamalar durduktan sonra yığının
kapsayıcılarını kaldırır; `true` olduğunda ise kapsayıcıları ve sahipliklerini korur.
Dizeler, sayılar ve `null` geçersizdir. Mod; inceleme özetinin, düğüm planının ve
imzalı küme izninin bir parçasıdır; değiştirilmesi incelemeyi geçersiz kılar.
Onaylanmış bir koruma makbuzu `keepInfrastructure: true`, `keptContainers` ve boş bir
`removedContainers` listesi kaydeder. Herkese açık `stopOperation.keepInfrastructure`
seçilen modu sayfa ve arka uç yeniden yüklemeleri boyunca taşır. Koruma, tam bir
durdurma gibi sürüm seçimini korur ancak otomatik uygulama başlatmayı devre dışı
bırakır. Yöneticiye özel bir yürütme yolu eklemez veya bir görüntüleyiciye değişiklik
yapma izni vermez.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Şifrelenmiş gizli veri (secret) CRUD işlemleri.

| Yöntem | Etki |
| ------ | ------ |
| `get({key})` | Şifreyi çöz ve bir gizli veriyi oku |
| `set({key, value})` | Şifrele ve sakla |
| `delete({key})` | Kaldır |
| `list()` | Anahtarları listele (değerler gizli) |
| `generate({key, bytes?, encoding?})` | Düz metnini döndürmeden rastgele bir gizli veri üret ve sakla |
| `copy({from, to})` | Düz metnini açığa çıkarmadan kasa anahtarları arasında gizli veri kopyala |

Her zaman `admin` rolüne bağlıdır.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Daemon'lar arası durum senkronizasyonu (küme modunda kullanılan servisten servise
iletişim).

| Yöntem | Etki |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Bekleyen senkronizasyon verilerini çek |
| `issueAlertDrill()` | Kimliği doğrulanmış denetleyici için çalışan üzerinde işaretli bir test olayı kuyruğa al |
| `inspectAlertDrill(ticket)` | Orijinal bilet için çalışan kanıtlarını oku. Her iki tatbikat yöntemi de `service_role` gerektirir. |
| `ackDrained({ids})` | Çağırının kalıcı olarak aldığı verileri onayla |
| `getSyncStatus()` | Geçerli senkronizasyon durumu |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Saklanan geçmiş metriklerin sınırlı bir sayfasını oku; `admin` veya servis kimliği |
| `acknowledgeReconciliation({proofs})` | Saklanan kanıtları yükle ilişkili veritabanı kanıtlarına karşı mutabık kıl (yalnızca servis kimliği) |

`drainBuffer` ve `readUnverifiedMetrics` yöneticileri (`admin`) ve kimliği doğrulanmış makineleri kabul eder. Boşaltılmış bir yığını yalnızca `service_role` onaylayabilir veya geçmiş kanıtları mutabık kılabilir. Yöneticiler denetleyici üzerindeki `OmnitronNodes.reconcileNodeMetrics` aracılığıyla kayıtları inceler ve onarır. Varsayılan davranış incelemedir. Onarım için `restore: true` geçirin. Denetleyici her yığını kimliği doğrulanmış düğüm bağlantısına bağlar. Tüm Console okuma rolleri ve kimliği doğrulanmış makine `getSyncStatus` yöntemini çağırabilir.

Üretim çoğaltması, her ikincil düğümden (`slave`) `drainBuffer` yığınlarını çekmek
için ana düğümün (`master`) kimliği doğrulanmış ağ örgü (mesh) bağlantısını kullanır.
Ana düğüm, `ackDrained` çağrısından önce bir yığını içeri alır; bekleyen girdiler
onaylanana kadar yeniden denenebilir durumda kalır. Reddedilen girdiler beklemeye devam
eder. Kalıcı olarak atılan girdiler hata olarak günlüğe kaydedilir ve açıkça onaylanır.

Çoğaltma tanılama sırasında bekleyen girdileri, son onayı, düğüm erişilebilirliğini ve
mesh günlüklerini inceleyin. Kullanılamayan bir okuma boş bir birikim değil,
bilinmeyen bir durumdur.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Ana makine envanteri.

| Yöntem | Etki |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | Ana makine CPU'su, belleği, bağlama noktaları, harici arayüzleri, kapsayıcıları ve çalışan daemon. Önbelleğe alınmış anlık görüntü eskidiğinde taze bir okuma tek bir paylaşılan toplamayı bekler; hafif bir `DiskSnapshot` için `{ fresh: true, section: 'disks' }` geçirin. |

Web uygulaması bunu ana makine bilgisi kartı için kullanır.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Yöntem | Rol | Etki |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Master üzerindeki yetkili okuyucular ve makine eşleri için aktarım (relay) istatistikleri |
| `previewReset({ scope })` | `admin` | Etkilenen tablo boyutlarını (`TelemetryResetPreview`) önizler ve 2 dakika geçerli tek kullanımlık bir inceleme UUID'si üretir |
| `resetHistory({ scope, review })` | `admin` | Bağlı incelemeyi doğrular, seçili tabloları boşaltır (truncate) ve `telemetry.reset` denetim alındısını tek bir işlemde (transaction) işler (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Kaybolan bir onay yanıtının ardından işlenmiş `TelemetryResetResult` değerini (veya `null`) arar |

Çalışan düğümler (worker'lar) günlük ve metrik replikasyonu için kimliği
doğrulanmış `OmnitronSync` protokolünü kullanır; bir denetleyici (controller)
işlenen veriyi onaylar (bkz. [replikasyon kanıtı](./cluster.md)).

Sıfırlama işlemleri, denetim depolaması etkinleştirilmiş bir PostgreSQL
denetleyicisi gerektirir (çalışan/slave düğümler ve yalnızca SQLite kullanan
daemon'lar bu işlemleri reddeder). Her inceleme çağıranın `userId`,
`sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) değerlerine ve
veritabanı/tablo kimliğine (`oid` ve `pg_relation_filenode`) bağlanır,
120 saniye sonra geçerliliğini yitirir ve veritabanı yürütmesi başlamadan
önce tüketilir.

Paylaşılan DTO'lar ve çalışma zamanı tip koruyucuları (type guard)
`@omnitron-dev/omnitron/dto/services` üzerinden dışa aktarılır:
`ITelemetryResetService`, `TelemetryResetScope`, `TelemetryResetKind`,
`TelemetryResetPreview`, `TelemetryResetResult`, `telemetryResetKinds`,
`isTelemetryResetScope`, `isTelemetryReview`, `isTelemetryResetPreview` ve
`isTelemetryResetResult`. Bkz.
[`omnitron telemetry reset`](./cli.md#telemetry-reset) ve
[Telemetri geçmişini sıfırlama](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Denetleyiciler, çalışan düğümler ve tek başına çalışan (standalone) daemon'lar katılımlarını raporlar. Kayıtlı bir denetleyici ek olarak PostgreSQL kirasını (lease) da raporlar.

| Yöntem | Etki |
| --- | --- |
| `getClusterState()` | Yetki, neden, kalıcı dönem (durable epoch), kira güncelliği, gözlemlenen lider ve eş sayısı |
| `stepDown()` | Yerel olarak rütbe düşürür ve bu denetleyicinin dönemini (epoch) serbest bırakır |
| `isLeader()` | Bu düğümün onaylanmış güncel bir kiraya sahip olup olmadığını döner |

Tüm okuma işlemleri viewer/operator/admin rolü veya bir kontrol düzlemi servis
kimliği gerektirir. Rütbe düşürme işlemi yönetici (`admin`) yetkisi gerektirir.
Önceki anonim oylama ve nabız (heartbeat) yöntemleri kaldırılmıştır. Bir kira
gözlemi uzak etkiler için bir çitleme (fence) mekanizması değildir; bkz.
[küme koordinasyonu](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Dağıtık iz (trace) alımı ve sorgulama.

| Yöntem | Etki |
| ------ | ---- |
| `ingestSpan(span)` | Tek bir span gönderir |
| `ingestBatch({spans})` | Birden fazla span gönderir |
| `getTrace({traceId})` | Tek bir izi getirir |
| `queryTraces(filter)` | Servis / işlem / süre / etiketler / zaman aralığına göre filtreler |
| `getServiceMap()` | Türetilmiş servis çağrı topolojisi |

## Yetkilendirme rolleri özeti {#auth-role-recap}

| Rol         | Üyeler                             | Tipik yetkinlik |
| ----------- | ---------------------------------- | --------------- |
| `viewer`    | `viewer`, `operator`, `admin`      | Salt okunur inceleme |
| `operator`  | `operator`, `admin`                | Yaşam döngüsü ve ölçeklendirme |
| `admin`     | yalnızca `admin`                   | İsteğe bağlı yürütme, otomasyon, SSH, kapatma, gizli anahtarlar, rol değişiklikleri |
| anonim      | soket erişimi olan herkes          | `ping` ve herkese açık oturum açma/oturum uç noktaları |

Aynı servis üzerindeki yöntemler farklı roller gerektirebilir:
- `OmnitronAuth.signIn` anonimdir; `OmnitronAuth.getActiveSessions` kimliği
  doğrulanmış herhangi bir çağıran gerektirir (`@Public({ auth: true })`) ve
  yönetici kısıtlamasına tabi olmadan çağıranın kendi kimliği üzerinde çalışır.
- `OmnitronProject.listProjects` `viewer`; `OmnitronProject.startStack`
  `operator`; `OmnitronProject.deleteStack` ise `admin` rolündedir.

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

Aynı kod, URL'yi değiştirerek (`tcp://server:9700`) uzak bir daemon'a karşı da
çalışır. `@omnitron-dev/omnitron/dto/services` ayrıca `isLostRpcAcknowledgement`
(belirsiz aktarım kaybını onaylanmış RPC reddinden ayırt eder),
`LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`,
`runtimeRoleVersions`, `defaultProjectStarterNeeds`, `isProjectStarterNeeds` ve
`projectStarterOptions` dahil olmak üzere paylaşılan kontrol düzlemi
yardımcılarını dışa aktarır.

### Yalnızca istek tabanlı önyükleme bildirimleri — `defineRequestOnly` {#define-request-only}

Mühürlenmiş bir önyükleme yapısının (bootstrap artifact) yan etkili arka plan
görevlerini açık doğrulamaya kadar ertelerken kaydırılmış bir port ofseti
üzerinden istek kabul etmesi gerektiğinde, tanımını `@omnitron-dev/omnitron`
paketindeki `defineRequestOnly(input, spec)` ile dışa aktarın
(`RequestOnlyDefinition`, `RequestOnlySpec`). Bu işlev, dinleyici portu veya
dışa açık topolojisi olmayan yalnızca arka plan modüllerini filtreler,
`spec.portOffset` değerini uygular ve meta veri okuyucularının veya sıradan
süreç sahiplerinin ertelenmiş çalışanları yanlışlıkla başlatamaması için yaşam
döngüsü kancalarını (lifecycle hooks) mühürler.

## Kaçınılması gereken yaklaşımlar {#anti-patterns}

- **RBAC olmadan genel TCP düzlemi üzerinden durum değiştiren yöntemleri
  çağırmak.** Operatör düzeyindeki yöntemler uygulama durumunu değiştirir —
  yalnızca uygun kimlik doğrulamanın arkasında kullanıma sunun.
- **RPC üzerinde uzun süren çağrılar yapmak.** Bazı yöntemler (dağıtım, yedek
  geri yükleme) dakikalarca sürebilir — uzun süre açık tutulan bir RPC yerine
  başlat-ve-unut (fire-and-forget) kalıplarını (çalıştırmayı başlatıp durumu
  yoklama) tercih edin.
- **Daemon'a kimliği doğrulanmamış telemetri göndermek.** Yönetilen çalışan
  düğümler replikasyon kayıtlarını giden kutularında (outbox) tutar. Teslimatı
  kayıtlı düğüm ve kalıcılık alındıları üzerinden izleyin.
- **`OmnitronSync`'i genel bir API gibi kullanmak.** Bu, daemon'lar arası
  dahili bir iletişim mekanizmasıdır. Yapısı sürümler arasında bildirim
  yapılmaksızın değişebilir.

## Sürüm ve denetim servisleri {#release-and-audit-services}

`OmnitronRelease`; `preflight`, `list`, `get`, `getLog`, `builds`, `getBuild`,
`previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` ve
`deployments` yöntemlerini sunar. Operatörler bir derlemeyi başlatmadan önce
istenen proje revizyonundaki test seçimini incelemek için `previewTests`
yöntemini kullanabilir. `prune` (yalnızca admin) isteğe bağlı bir `project`
kapsamı kabul eder, denetim geçmişiyle birlikte aktif yığın seçimlerini
(`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`
ile çalışan veya tüketici kanıtlarını) korur, eski `apply: true` parametresini
reddeder ve yapıları silmeden önce önizlemenin döndürdüğü 64 karakterlik hex
`review` özetini gerektirir. Derleme yürütmesi ve yapı durumu, dağıtım
geçmişinden ayrıdır. İş akışı için bkz. [Sürümler ve doğrulama](./releases.md).

`OmnitronAudit`, her ikisi de yöneticilere kısıtlı olan `available` ve `list`
yöntemlerini sunar. Boş bir sonucu hiçbir işlemin gerçekleşmediğinin kanıtı
olarak yorumlamadan önce kullanılabilirliği kontrol edin. Denetim izi, kontrol
düzlemi değişikliklerini kimin talep ettiğini ve sonuçlarını kaydeder.

## Konsol yönetimi ve SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. İşlemler, denetim ve yetki iptali için bkz. [Konsol erişimi](./access.md).

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Sahiplik, ana bilgisayar doğrulaması ve sınırlı ikili G/Ç (binary I/O) için bkz. [SSH çalışma alanı](./terminal.md). Her iki servis de bir master üzerine kayıtlıdır; uygulama kullanıcı yönetimi API'leri değildirler.

## Ek daemon servis yöntemleri {#additional-daemon-service-methods}

| Servis | Genel yöntemler |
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

| Dosya | Servis kimliği | Yöntemler | Rol kısıtlaması |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + aktif insan oturumu / güvenilir yerel CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | kimliği doğrulanmış ağ (mesh) servis kimliği |

`OmnitronFiles`, yalnızca master üzerinde çalışan yönetici API'sidir: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Her çağrı insan yetkisini yeniden doğrular; değişiklikler ve içerik okumaları denetim amacı gerektirir.

`OmnitronFileNode.invoke` her düğümde çalışır ve v1 tipli dosya protokolünü yalnızca kimliği doğrulanmış kontrol düzlemi servis eşleri için kabul eder. İşletim sistemi erişimini, özel hazırlamayı (private staging) ve kalıcı yazma alındılarını uygular. Bir tarayıcı veya uygulama RPC vekil sunucusu (proxy) değildir. Bkz. [Dosya çalışma alanı](./files.md).


`OmnitronProject` içindeki alıcı durdurma, devam ettirme, yönlendirme ve devretme işlemleri yalnızca kimliği doğrulanmış bir makine kimlik bilgisini kabul eder.
`stopStack` ve `resumeInstalledStack` bu işlemleri bir operatör adına koordine eder.
Düğümler bir etkiyi uygulamadan önce sahipliği ve kabulü doğrular. Kalıcı alındıları,
bir aktarım kesintisinden sonra denetleyici tarafından erişilebilir durumdadır.

`OmnitronProject` ayrıca altı yöntem aracılığıyla (`planPreservedMigration`,
`preservedMigrationEnrollment`, `reviewPreservedMigration`,
`applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`)
incelenmiş eklemeli (additive) PostgreSQL geçişlerini koordine eder; yazıcı
çitlemesini (writer fencing) ve kalıcı sonuç depolamasını alıcının bağımsız yerel
Unix soketli `OmnitronPreservedDataOwner` servisine (`@omnitron-dev/omnitron/recovery-review`
içinden `serveMigrationDataOwner`) devreder. `OmnitronFlows` buna ek olarak, özel
gelen kutusu okundu bilgilerini Netron üzerinden (`daemon.inbox_changed`)
senkronize etmek için `OmnitronAlerts.markNotificationsRead` ile birlikte
`markNotificationsRead` (ve `notifications` üzerinde `inboxFor`) yöntemini sunar.
`OmnitronInfra` üzerindeki konteyner değişiklikleri, eski bir eylemin yeniden
oluşturulmuş bir konteyner üzerinde işlem yapamaması için
`ManagedContainerTarget` (`expectedContainerId`) kabul eder. Bkz.
[İncelenmiş eklemeli PostgreSQL geçişleri](./migrations.md#reviewed-additive-postgres-migrations).

## Ayrıca bkz. {#see-also}

- [Daemon](./daemon.md) — `OmnitronDaemon` servisi ve kimlik doğrulama modeli
- [Mimari](./architecture.md) — bu servislerin bulunduğu yer
- [CLI](./cli.md) — çoğu komut doğrudan buradaki bir yönteme karşılık gelir
- [Konsol](./console.md) — web uygulaması da aynı servisleri kullanır
