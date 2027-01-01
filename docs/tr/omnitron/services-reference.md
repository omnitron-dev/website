---
sidebar_position: 6
id: "tr/omnitron/services-reference"
slug: "/tr/docs/omnitron/services-reference"
title: "Servisler referansı"
description: "Daemon tarafından sunulan her RPC servisi — adlar, metotlar, roller."
locale: "tr"
canonicalId: "omnitron/services-reference"
canonicalSha256: "5b6e7f2c8810ebd0"
---

# Servisler referansı {#services-reference}

Aşağıdaki [dizinlenmiş kaynak](../reference/api-index.mdx) için servis kimliğini ve genel metot sayısını inceleyin. Bir istemcinin hangi çağrıları yapabileceğini roller, aktarım kısıtlamaları ve etkin modüller belirler. Yerel bir yönetici ile kayıtlı bir eş (peer), akış aktarımını incelemek için farklı servisler kullanır. [Daemon kimlik doğrulaması](./daemon.md#auth-flow)

Örnek yolu ayrı olarak edindiğiniz Omni kaynak deposu kopyasıyla değiştirerek bu sayfayı
web sitesi deposu kök dizininden yeniden doğrulayın:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Bu kontrol, daemon'dan ve içe aktarılan Titan sağlık servisinden her bir servis sınıfını ve kendine ait `@Public` metotlarını okur, ardından bunları tabloyla karşılaştırır. Bkz.
[kaynak kodu indirme talimatları](../community/contributing.md#work-on-the-documentation).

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
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Viewer okumaları, operator envanteri ve yerleştirme bekletmeleri (`drainNode`/`resumeNode`), admin çevrimdışı sürüm çıkarma |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operatörler grafikleri önizler ve oda önerileri gönderir. Yöneticiler etkinleştirmeleri, teslimatları ve okundu bilgilerini yönetir. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Yönetici hazırlar, davet eder, iptal eder, teslim eder ve alıcı denetleyicinin teslim alındı bilgisini kontrol eder. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Eş yoklaması ve teslim alındı bilgisi için kayıtlı servis kimliği ve aktarım kabulü. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Viewer envanter ve depolama gözlemleri, operator konteyner denetimi, kontrol düzlemi depolama kabulü, kısıtlı ana makine ve ağ geçidi eylemleri |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | günlük sorguları ve istatistikleri için viewer, `readLocalLaunchLogs` için `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 49 | Viewer envanteri, operator paket işlemleri, admin onarımı, tatbikatlar ve sistem geçişleri |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Her işlem kendi kayıtlı kimliğini, imzasını veya seremoniye özgü kanıtını kontrol eder. [Sahip kurtarma](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + canlı insan oturumu / güvenilir yerel CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Viewer okumaları ve incelemeleri, operator başlatma/durdurma işlemleri, yönetici ise kayıtları, yerel ağ geçidi yeniden yüklemelerini, hazırlanmış sürüm geçişlerini, incelenmiş eklemeli PostgreSQL geçişlerini ve makine kimlik bilgisi alıcı protokolünü yönetir |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Viewer envanteri, operator test önizlemesi, günlükler, derleme ve doğrulama (attestation), admin temizleme (pruning) ve geçersiz kılmalar |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Özel yerel Unix soketi üzerinden örnek yöneticisi. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Operator oda eylemleri, tur kapsamlı araçlar ve yerel olarak bağlı bağdaştırıcılar. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Kontrol düzlemi okumaları, kısıtlı onarım ve yalnızca makineye özel tatbikat işlemleri |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (okuma); operator/admin (veri alımı) |

Küme katılımı; denetleyiciler, worker'lar ve bağımsız daemon'lar üzerinde sunulur:

| Dosya | Servis kimliği (Netron) | Metotlar | Rol kapısı |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | kimliği doğrulanmış okumalar ve yönetici çekilmesi (step-down) |

Ek olarak çekirdek denetleyici (supervisor):

| Dosya | Servis kimliği | Metotlar | Rol kapısı |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | karma — bkz. [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Daemon, rol korumalı metrik arayüzünü (facade) sunar ve Titan sağlık servisini içe aktarır:

| Dosya | Servis kimliği | Metotlar | Rol kapısı |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Viewer/kontrol düzlemi okumaları (`getStorageStatus` dahil); operator/kontrol düzlemi `flush`; admin `cleanup` ve `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | herkese açık `live` ve `ready`, 5 ayrıntılı metot kontrol düzlemi okuma erişimi gerektirir |

`OmnitronMetrics` her metot için yetkilendirme gerektirir. Belirli bir daemon'ın kimliği doğrulanmamış bir bağlantıya hangi tanılama metotlarını açtığını kontrol etmek için `omnitron doctor` komutunu kullanın. Gözlemlenen açık yüzeyi `auth.anonymous-surface` olarak raporlar.

## Adlandırma kuralı {#naming-convention}

Çoğu servis kimliği sürüm eki olmadan `Omnitron<Subsystem>` PascalCase biçimini kullanır. `Health@1.0.0` bunun istisnasıdır ve yeniden adlandırılmayacaktır: bu kimlik, modülü içe aktaran her uygulama için `@omnitron-dev/titan-health` tarafından bildirilen Netron'un kendi sürümlü biçimidir; dolayısıyla değiştirilmesi omnitron'un yetkisinde değildir. Sürüm ekini dahil ederek sorgulayın.

## `availableServices` neleri listeler {#what-availableservices-lists}

Bir `query_interface` başarısız olduğunda daemon, sahip olduğu kimlikleri günlüğe kaydeder.
Bu liste bu sayfanın bir **üst kümesidir**: yönetilen uygulamalar
kendi servislerini aynı Netron kayıt defterine kaydeder. Bir uygulama,
daemon'ın kendi servislerinin yanı sıra `TransformWorker` servisini de kaydedebilir.
Bu listede yer alan bir ad bir daemon servisi olduğunun kanıtı değildir ve
bu sayfada bulunmaması da bir eksiklik olduğu anlamına gelmez.

Servisleri Netron'un standart arayüz mekanizması aracılığıyla sorgulayın:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI ve web uygulaması perde arkasında tam olarak bunu yapar. Tipli istemci
arayüzleri `@omnitron-dev/omnitron/dto/services` alt yolundan yayımlanır
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); diğer servisler ise
`queryInterface(serviceId)` üzerinden tipsiz olarak sorgulanabilir.

## Servis bazında özet {#per-service-summary}

Her alt bölüm doğrudan çağırabileceğiniz metotları listeler. Tam parametre
ve dönüş tipleri için `src/services/<name>.rpc-service.ts` dosyasına
ve içe aktardığı `src/shared/dto/` tiplerine bakın.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Operatör tarafından tanımlanan eşikler için uyarı kuralları + teslimat
(metriğin değeri aşması, uygulamanın N kez çökmesi vb.).

| Metot | Etki |
| ------ | ------ |
| `getRules()` | Tüm uyarı kuralları |
| `createRule(...)` | Yeni bir kural tanımla |
| `updateRule({id, expectedRevision?, ...})` | Bir kuralı güncelle (isteğe bağlı `expectedRevision` eşzamanlı düzenlemelere karşı korur) |
| `deleteRule({id, expectedRevision?})` | Bir kuralı kaldır (isteğe bağlı `expectedRevision` içeren `AlertRuleTarget`) |
| `getEvents({ruleId?, status?, limit?})` | Tetiklenen uyarı olayları |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Onaylandı (acknowledged) olarak işaretle |
| `getActiveAlerts({limit?, inboxFor?})` | Şu anda tetiklenen, çözülmemiş uyarılar (kullanıcı bazlı okundu durumunu yansıtmak için `inboxFor` geçin) |
| `markNotificationsRead({inboxFor, ids})` | Kullanıcı bazlı uyarı gelen kutusu okundu bilgilerini kalıcı olarak kaydet (`viewer`+) |
| `getSummary()` | Toplu sayımlar (açık / onaylanmış / çözülmüş) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Kullanıcı kimlik doğrulaması, oturum yönetimi, JWT düzenleme.

| Metot | Etki |
| ------ | ------ |
| `signIn(credentials)` | Oturum başlat; JWT + oturum kimliği döndürür |
| `validateToken({token})` | Bir JWT'yi doğrula; hak taleplerini (claims) döndürür |
| `validateSession({sessionId})` | Bir oturum kimliğini doğrula |
| `refreshSession({sessionId})` | Oturum süresini yenile |
| `signOut({sessionId})` | Oturumu sonlandır |
| `getActiveSessions()` | Çağıranın kendi etkin oturumlarını listele |
| `changePassword({oldPassword, newPassword})` | Self servis parola değişikliği |

`signIn`, `validateToken`, `validateSession`, `refreshSession` ve
`signOut` metotlarının tümü `allowAnonymous` niteliğindedir (oturum kimliği / token
kimlik bilgisinin kendisidir). `getActiveSessions` ve `changePassword` ise
`@Public({ auth: true })` kapsamındadır — kimliği doğrulanmış herhangi bir çağıran,
kendi kimliği üzerinde işlem yapabilir (admin kapısına tabi değildir).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Veritabanı yedekleme, geri yükleme, zamanlama.

| Metot | Etki |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Tek bir veritabanının tek seferlik yedeği |
| `createArtifactBackup({project, stack, kind, bucket?})` | Bir yığının `storage-objects` (açık bucket) veya `tor-keys` varlıklarını yakala |
| `createAllBackups(...)` | Kayıtlı tüm veritabanlarını yedekle |
| `createFullBackup(...)` | Veritabanı dışı durumları da içeren tam yedekleme |
| `listBackups({database?})` | Kullanılabilir yedekleri listele |
| `restoreBackup({backupId, operationId?})` | Bir yedekten geri yükle |
| `deleteBackup({backupId})` | Bir yedek dosyasını sil |
| `setSchedule({database, cron})` | Yinelenen yedeklemeleri yapılandır |
| `getSchedule({database})` | Geçerli zamanlamayı oku |
| `listSchedules()` | Yapılandırılmış tüm zamanlamalar |
| `getBackupStatus()` | Etkin veritabanı aktarım bütçesi, zamanlama sonuçları, sonraki çalıştırmalar ve yığın kapsamı |
| `removeSchedule({database})` | Bir zamanlamayı kaldır |
| `listOperations()` | İncelenmiş bilinmeyen yedekler dahil bekleyen yedekleme ve geri yükleme alındı bilgileri |
| `getOperation({id})` | Korunan bir işlem alındı bilgisini oku veya yoksa `null` döndür |
| `cancelOperation({id, revision})` | İncelenen tam işlem revizyonunun iptalini iste |
| `reconcileOperation({id, revision})` | Backend sahipliği kaybedildikten sonra korunan yürütme kanıtlarını incele; etkiyi asla yeniden yürütme |
| `acknowledgeUnknownBackup({id, revision, reason})` | Bilinmeyen sonucu ve geri yükleme kısıtlamasını koruyarak yeni bir yedeklemeye izin veren yönetici kararını kaydet; 0.4.13 sürümünden itibaren kullanılabilir |

`omnitron backup` komutları tarafından yönlendirilir. Okumalar (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) `viewer` rolüne
tabidir; her değişiklik işlemi `admin` gerektirir.

Bir işlem kimliği tek bir girişimi tanımlar;
aynı kimliği yeniden kullanmak yedeklemeyi veya geri yüklemeyi tekrar çalıştırmaz. İptal
veya uzlaştırma (reconciliation) öncesinde en son alındı bilgisini okuyun: değişmiş bir revizyon reddedilir. İptal,
tamamlanma doğrulanmadığı sürece `cancelling` veya `unknown` döndürebilir ve bir geri yükleme tarafından
hâlihazırda uygulanmış veritabanı yazma işlemlerini geri almaz. Uzlaştırma, kaydedilen
yürütme kaynağını gözlemler; eksik bir süreçten başarı çıkarımı yapamaz veya
doğrulanmamış bir işlemi yeniden yürütemez. Yönetici incelemesi, kimliği doğrulanmış aktörü
ve tam revizyonu kaydeder; bir arşivi sertifikalandırmaz veya bir yürütücüyü durdurmaz. Çevrimiçi/çevrimdışı
kabul ve uyumlu çalışma zamanı gereksinimi için bkz.
[bilinmeyen yedek incelemesi](./cli.md#backup-unknown-review).

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Eski uygulama bazlı işlem kayıtlarına uyumluluk erişimi.

| Yöntem | Etki |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Reddeder: sürüm/yığın dağıtım iş akışını kullanın |
| `rollback({app, deployedBy?})` | Herhangi bir değişiklik yapılmadan önce reddeder; önceki sürümü yığın iş akışı üzerinden seçin |
| `getHistory({app?, limit?})` | Korunan eski işlem kayıtları; etiketler artefakt kanıtı değildir |
| `listDeployableApps()` | Boş liste: kurulu uygulama bazlı artefakt yürütücüsü yok |

Tarihsel strateji etiketleri, uygulanmış bir yayılımın kanıtı olarak değil, kaydedilmiş istekler olarak saklanır.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Docker ve SSH genelinde Omnitron tarafından yönetilen hedeflerin keşfi.

| Yöntem | Etki |
| ------ | ------ |
| `discoverContainers()` | Yerel Docker'ı tarar |
| `discoverNodes({hosts})` | Verilen sunucuları SSH ile tarar |
| `scanAll()` | Birleşik tarama |

`omnitron discover` tarafından kullanılır.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Netron üzerinden süreçler arası olay veri yolu. Webapp canlı kullanıcı arayüzü güncellemeleri için buraya abone olur.

| Yöntem | Etki |
| ------ | ------ |
| `subscribe({channels, ...})` | Bir abone kaydeder; `subscriberId` döndürür |
| `unsubscribe()` | Çağıran bağlantıya ait aboneliği sonlandırır |
| `getStats()` | Abone sayısı |

Üç yöntem de `viewer` rolüne açıktır. Yayınlama işlemi daemon'a özgü dahili bir işlemdir.

Tipli kanal sabitleri ve olay yükleri `@omnitron-dev/omnitron/dto/events` paketinden dışa aktarılır (`APP_EVENTS`, `INFRA_EVENTS`, `ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`, `NODE_EVENTS`, `DAEMON_EVENTS` — `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'` dahil — `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` = `'omnitron:event'`, ayrıca `DaemonEvent<T>` ve `EventChannel` tipleri):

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
| `listNodes()` | Tüm kayıtlı düğümler |
| `getNode({nodeId})` | Tek bir düğümü inceler |
| `getSummary()` | Toplu sağlık / sayı özeti |
| `registerNode(registration)` | Filoya bir düğüm ekler |
| `removeNode({nodeId})` | Kaldırır |
| `setRole({nodeId, role})` | Bir düğümün rolünü yükseltir / düşürür |
| `drainNode({nodeId})` | Bir uç nokta yerleştirme bekletmesi koyar (`{ success, drainRevision }`); çalışan süreçler ayakta kalır |
| `resumeNode({nodeId, drainRevision})` | Düğümün güncel bir sinyal bildirimine (`<= 30s`) ve eşleşen `drainRevision` değerine sahip olması durumunda yerleştirme bekletmesini kaldırır (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Çevrimdışı bir düğümdeki yerleştirme bekletmesini kaldırır ve düğümü çevrimdışı olarak işaretler (`admin`) |

Okumalar (`listNodes`, `getNode`, `getSummary`) `viewer` rolüyle sınırlandırılmıştır; envanter güncellemeleri ve yerleştirme bekletmeleri (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`) `operator` rolü gerektirir; `releaseOfflineNode` için `admin` gerekir. Zamanlayıcı, yerel canlılık durumunu kendi kaydı üzerine işler.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Aktif sağlık yoklamaları — isteğe bağlı olarak HTTP / TCP / DB kontrolleri çalıştırır.

| Yöntem | Etki |
| ------ | ------ |
| `checkApp({appName, port?})` | Tek bir uygulamayı yoklar |
| `checkApps()` | Her uygulamayı yoklar |
| `checkInfrastructure()` | Postgres / Redis vb. bileşenleri yoklar |
| `checkAll()` | Tam platform sağlık raporu |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Sağlanmış altyapı envanteri, konteyner denetimi ve ana bilgisayar sahipliğindeki giriş (ingress) yönetimi.

| Yöntem | Etki |
| ------ | ------ |
| `getState()` | Tam altyapı durumu (konteynerler, env, ağlar) |
| `listContainers()` | Tüm yönetilen konteynerler |
| `getConnectionInfo({service})` | Mantıksal bir servis için çözümlenmiş host / port / kimlik bilgileri |
| `getContainerLogs({container, tail?})` | Tek bir konteynerin son günlüklerini takip eder |
| `startContainer({container, expectedContainerId?})` | Yönetilen bir konteyneri başlatır (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Yönetilen bir konteyneri durdurur (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Yönetilen bir konteyneri kaldırır (`ManagedContainerTarget`) |
| `reviewStack` | Mevcut bir yığın altyapısını uzlaştırma yapmadan koruma amacıyla inceler |
| `provisionStack` / `inspectHostServices` | Yürütücü ana bilgisayardaki altyapıyı uzlaştırır veya inceler |
| `observeHostStartup` | Seçili ana bilgisayar birimlerini komut satırlarını, günlükleri veya kimlik bilgilerini okumadan yoklar |
| `selectGatewayModule` | Alıcı durdurma altında korunan bir ağ geçidinde incelenen Lua modülünü doğrular ve seçer |
| `configureHostIngress` / `getHostIngress` | Giriş sahipliğini yapılandırır veya yapılandırılmış/gözlemlenen durumu okur |
| `checkHostIngress` / `validateHostIngress` | Önerilen değişikliği inceler ve yayınlama girdilerini doğrular |
| `applyHostIngress` / `removeHostIngress` | Nesil kontrolleriyle bir sahibin girişini yayınlar veya kaldırır |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Beklenen nesli kullanarak bir sahibi geri yükler veya bir devralmayı geri alır |
| `recoverHostIngress` | Kesintiye uğramış bir giriş yayınlamasını kurtarır |
| `observeStorage` / `storageActivity` | Yerel depolama marjlarını, bağlama sınırlarını ve aktif/duraklatılmış depolama toplu iş rezervasyonlarını okur (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Sınırlı denetleyici depolama toplu iş biletlerini inceler, rezerve eder, gönderir ve mutabakatını yapar (`CONTROL_PLANE_ROLES`); `StorageBatch`/`StorageReservation` üzerinde `observedSettlement: true` değerini ve `settleStorage({ ticket, outcome, snapshot? })` aracılığıyla yazma sonrası güncel mutabakatı destekler |

Görüntüleyiciler (`viewer`) envanteri ve günlükleri okuyabilir. Konteyner başlatma, durdurma ve kaldırma işlemleri bir operatör veya yönetici (`admin`) gerektirir. Bağlantı ayrıntıları, sağlama (provisioning), ana bilgisayar incelemesi ve ağ geçidi seçimi operatörlere, yöneticilere ve kimliği doğrulanmış makinelere açıktır. Giriş yapılandırması, devralma geri alımı ve kurtarma işlemleri `admin` veya `service_role` gerektirir. Bir servis kimlik bilgisi yalnızca izin verdiği yöntemlere erişim sağlar.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes entegrasyonu.

| Yöntem | Etki |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Pod'ları listeler |
| `getPod({name, namespace?})` | Tek bir pod |
| `deletePod({name, namespace?})` | Pod'u siler |
| `getPodLogs({name, namespace?, tail?})` | Günlüklerin son kısmını okur |
| `listDeployments({namespace?})` | Dağıtımları listeler |
| `scaleDeployment({name, replicas, namespace?})` | Ölçeklendirir |
| `restartDeployment({name, namespace?})` | Sıralı yeniden başlatma (rolling restart) |
| `listServices({namespace?})` | Servisleri listeler |
| `execInPod({pod, command, namespace?})` | Pod içinde komut çalıştırır |

`omnitron k8s ...` tarafından yönlendirilir. Her yöntem `admin` yetkisi gerektirir.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Günlük sorgulama + akış.

| Yöntem | Etki |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Günlükleri filtreler |
| `getLogStats()` | Uygulama bazlı günlük boyutu + döndürme istatistikleri |
| `getIngestionStats()` | Alınan / düşürülen toplamlar ve tampon derinliği |
| `streamLogs({app?, level?, search?, tail?, since?})` | En eskiden başlayarak son `tail` kaydı (varsayılan 100) |
| `readLocalLaunchLogs({app, ...})` | Yerel stdout/stderr başlatma dosyalarını okur (`service_role`) |

`omnitron logs`, `queryLogs` veya `streamLogs` yöntemini çağırır. Tam metin filtresinin `grep` değil `search` olduğuna ve `streamLogs` yönteminin açık bir abonelik tutmayıp şimdiki zamanda biten bir sayfa döndüren bir yoklama (poll) olduğuna dikkat edin.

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
| Tarihsel onarım (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Paket işlemleri | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Uyarı iletim tatbikatı](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Pasif aşama kurtarma | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Sistem dağıtımı ve etkinleştirme | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`) |
| Yükseltmeler | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Yönetilen arka uç yayılımı | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Webapp'in yeşil/sarı/kırmızı erişilebilirlik çubuklarını çizmek için kullandığı çalışma süresi çubuğu (uptime-bar) mekanizmasını içerir.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Console, CLI ve yerel MCP tarafından paylaşılan Xec ve kabuk otomasyonu. Omnitron 0.4.13 sürümünden itibaren `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` ve çağıran tarafından oluşturulan kararlı çalıştırma kimlikleri tek bir kalıcı yürütme sözleşmesini paylaşır. Tüm yöntemler `admin` gerektirir; insan oturumu servis sınırında yeniden doğrulanır. Değişiklikler yürürlüğe girmeden önce bir denetim amacı (audit intent) kaydetmelidir.

| Yöntem | Etki |
| ------ | ------ |
| `createPipeline(definition)` | Bir ardışık düzen (pipeline) tanımlar |
| `updatePipeline({id, definition, expectedRevision})` | İncelenen tanımı kimliğini ve çalıştırma geçmişini koruyarak koşullu olarak değiştirir |
| `getPipeline({id})` | Tek bir ardışık düzeni, revizyonunu ve koşullu güncelleme yeteneğini okur |
| `listPipelines()` | Kayıtlı tüm tanımları listeler |
| `listWorkspace({project, stack?, limit?})` | Seçilen çalışma alanı için tanımları ve tarihsel çalıştırma özetlerini döndürür. Tanımlar geçerli hedeflerini, çalıştırmalar ise kabul sırasında kaydedilen hedefleri kullanır. |
| `deletePipeline({id})` | Bir ardışık düzeni siler |
| `prepareRun({runId, id, expectedRevision, params?})` | Kararlı bir isteği yürütmeden kalıcı hale getirir |
| `startRun({runId, expectedDigest, params?})` | İncelenen isteği bir kez sahiplenir veya mevcut makbuzunu kurtarır |
| `resumeRun({runId, expectedDigest, params?})` | Tamamlanan işi koruyarak ve belirsiz etkileri engelleyerek incelenen kontrol noktasını sürdürür |
| `reconcileRun({runId})` | Dağıtım yapmadan uzak başlatma makbuzlarını inceler; hedef yakınsamasını veya bilinmeyen sonucu korur |
| `executePipeline({runId, id, expectedRevision, params?})` | Aynı kararlı çalıştırma kimliği sözleşmesi üzerinden hazırlar ve başlatır |
| `cancelRun({runId})` | İptal ister ve sahip olunan yürütmeyi bekler |
| `getRunStatus({runId})` | Adım başına sınırlı çıktı ve tanılama bilgileriyle tek bir çalıştırma |
| `listRuns({pipelineId?, limit?})` | Sınırlı geçmiş özetleri; adım çıktılarını ve parametreleri hariç tutar |
| `inspectPhysicalRestore({project, stack, ...})` | Fiziksel bir PostgreSQL geri yükleme provasını ve kaydedilen kanıtlarını inceler |

Yürütme sınırları, revizyon incelemesi, iptal ve hata kurtarma için [Xec otomasyonu](./automation.md) bölümüne bakın. Bir `kind: "release"` adımı bir `PipelineReleaseTarget` taşır: kayıtlı proje, yığın, uygulama, üretici artefakt kimliği ve pakete göreli derlenmiş giriş noktası. Doğrulanmış yerleşik sahip (resident owner) yürütülebilir dosyayı sağlar. Deneme bazlı `PipelineReleaseExecution` kayıtları, gözlemlenen kurulum ve sahip kanıtlarını kaydedilmiş tanımdan ayrı tutar. Bkz. [sabitlenmiş sürüm adımları](./automation.md#execute-a-pinned-release). Bir alt süreç, güvenilmeyen ajan kodu için bir yalıtım ortamı (sandbox) değildir.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` yalnızca yöneticiye (`admin`) açıktır: önyükleme (bootstrap) bildirimlerini sınırlı alt süreçlerde yakalar ve son başarılı anlık görüntüyü kalıcı olarak saklar. `refreshed` ile uygulama başına `failures` döndürür ve başarısızlık durumunda önceki üstveriyi korur. `viewer` rolündeki `getTopology` ve `getTopologyWorkspace`, önyükleme kodunu içe aktarmadan bildirim kaynağını, yakalama zamanını ve kapsama uyarılarını raporlar. Bkz. [bildirim kapsamı](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` açıkça çağrılan bir `viewer` işlemidir. Tutulan arşiv özetlerini (hash) ve bayt sayılarını sürüm kataloğuyla karşılaştırır, değiştirilmiş kurulu giriş noktalarını ve framework derleme üstverisini raporlar ve hiçbir zaman başlatma makbuzu (launch receipt) oluşturmaz. Düğüm tarafındaki karşılığı olan `OmnitronDaemon.inspectInstalledArtifacts({ names })`, kanonik sahip envanter anahtarlarını kabul eder ve insan okuyucuların yanı sıra kimliği doğrulanmış küme servis kimliklerine de izin verir. Her ikisi de salt okunurdur, sınırlıdır ve durum yoklamalarında (status polling) yer almaz. Bkz. [sürüm kanıtı](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` bir `viewer` işlemidir. Uygulama önyüklemelerini tedarik etmeden veya içe aktarmadan zaman damgalı önkoşul kontrollerini, planlanan değişiklikleri ve açıkça doğrulanmamış kapsamı döndürür. İçe aktarılan yapılandırma adları Başlatma (Start) ile aynı çalışma zamanı kapsamına çözümlenir; rapor herkese açık proje ve yığın adlarını korur. Eşzamanlı okuyucular sürmekte olan bir incelemeyi paylaşır. Bkz. [başlatma öncesi hazırlık](./console.md#stacks).

Proje ve yığın kayıt defteri; sürüm kontrollerini, hesap işlemlerini, altyapı sahipliğini ve düğüm başına yaşam döngüsü makbuzlarını sunar.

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
| Yerleşim | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Sürüm hazırlığı | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Geçiş (migration) ve kurtarma | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Dağıtım | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` ve `migrateRelease` (yalnızca yöneticiye açık), hazırlanmış yerel sürüm geçişlerini (migration) tutulan PostgreSQL bağlamalarına karşı program başına defterlerle (ledger) gözden geçirir ve çalıştırır (`reviewStackMigrations`/`migrateStack`/`getStackMigration` tarafından reddedilir). `dispatchReviewedRelease` (yalnızca yöneticiye açık), sürdürülebilir sürüm dağıtımı için tek kullanımlık denetleyici deneme sayaçlarını bağlar; `checkRelease` ve `deployReviewedRelease` ise `infrastructure: 'preserve'` altında `applicationChange` (`{ add }` veya `{ returnOf }`) parametresini kabul eder.

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` yalnızca yöneticiye açıktır. `review` olmadan, bağlanmış çalışma kopyasına (checkout) ve korunmuş konteynere karşı iki farklı 40 karakterlik Git commit'i arasındaki tek bir `lua/*.lua` değişikliği için yerel çalışma ağacı ağ geçidi yeniden yüklemesinin önizlemesini oluşturur (`operation: 'reload'` veya `'adopt'`). `retainedStop` (devre dışı bırakılmış yerel bir yığındaki mevcut tamamlanmış `--keep-infrastructure` durdurma işleminin küçük harfli v4 UUID'si) geçirildiğinde, uygulamaları başlatmadan soğuk bir çalışma kopyası ağ geçidini gözden geçirir (`savedStart: null`, `launch: 'separate-review-required'`). Döndürülen 64 karakterlik SHA-256 `review` özetini geçirmek tam olarak o geçişi uygular ve yerel yolları, dosya içeriklerini veya işçi (worker) gözlemlerini kaydetmeden `project.infrastructure.reload-gateway` denetim kaydını (varsa `retainedStop` dahil) oluşturur.

`reviewGatewayPreparation` ve `retryPublishedApplications` (ikisi de yalnızca yöneticiye açık), reddedilmiş bir doğrudan ağ geçidi yüklemesinin ardından gözden geçirilmiş kurtarmayı koordine eder. `reviewGatewayPreparation`, bir ana makine kiralaması (host lease) altında hem kurulu uygulama ağaçlarını, doğrudan seçiciyi, hizmet veren nesli (generation) hem de ret kanıtını doğrular ve `{ gatewayReview }` döndürür. `gatewayReview` değerini `retryPublishedApplications` yöntemine geçirmek, uygulamaları yeniden kurmadan, seçiciyi değiştirmeden veya ağ geçidini yeniden yüklemeden yalnızca statik içerikli tek bir yeniden deneme gerçekleştirir.

`updateProject({ name, path })`, proje adını, kayıt geçmişini, etkin yığın ayarlarını ve çalışma alanı ad alanını koruyarak kayıtlı konumu değiştirir. Dizin temel adı (basename) bir yeniden adlandırma isteği değildir. Bir projeyi başka bir sürüm dizinine taşımadan önce çalışan veya başlatılmakta olan yığınları durdurun. Yapılandırma bir sonraki başlatmada yeni yoldan yeniden yüklenir. Reddedilen bir yol kaydı değiştirmeden bırakır. Güncellemeler için değişmez (immutable) bir sürüm dizini kullanın; aksi halde değiştirilebilir bir `current` sembolik bağlantısı, süreç tanımları ile kurulu paket kimliklerinin uyuşmamasına yol açabilir.

Roller: tüm okuma işlemleri (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) `viewer` rolü gerektirir; `startStack`, `stopStack` ve `resumeInstalledStack` `operator` rolü; proje CRUD (`addProject`, `updateProject`, `removeProject`) ve yığın CRUD (`createStack`, `deleteStack`) işlemleri ise `admin` rolü gerektirir. Hedef mutasyonları (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) da `admin` gerektirir. Bunlar çalıştırılabilir dağıtım yapılandırmasını değil, hedef niyeti kalıcı olarak saklar. Bkz. [çalışma alanı sözleşmesi](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` ve `stopStack({ project, stack, review?, keepInfrastructure? })` aynı katı boolean modunu paylaşır. Belirtilmezse veya `false` olursa uygulamalar durduktan sonra yığının konteynerleri kaldırılır; `true` olursa konteynerler ve sahiplikleri korunur. Dizeler, sayılar ve `null` geçersizdir. Bu mod inceleme özetinin, düğüm planının ve imzalı küme izninin bir parçasıdır; değiştirilmesi incelemeyi geçersiz kılar. Onaylanmış bir koruma makbuzu `keepInfrastructure: true`, `keptContainers` ve boş bir `removedContainers` listesi kaydeder. Herkese açık `stopOperation.keepInfrastructure` alanı seçili modu sayfa ve arka uç yeniden yüklemeleri boyunca taşır. Koruma, tıpkı tam bir durdurma gibi sürüm seçimini muhafaza eder ancak otomatik uygulama başlatmayı devre dışı bırakır. Yalnızca yöneticiye özel bir yürütme yolu eklemez veya bir `viewer` rolüne değişiklik yapma izni vermez.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Şifrelenmiş gizli veri (secret) CRUD işlemleri.

| Yöntem | Etki |
| ------ | ------ |
| `get({key})` | Bir gizli verinin şifresini çöz ve oku |
| `set({key, value})` | Şifrele ve sakla |
| `delete({key})` | Kaldır |
| `list()` | Anahtarları listele (değerler gizlenir) |
| `generate({key, bytes?, encoding?})` | Düz metnini döndürmeden rastgele bir gizli veri üret ve sakla |
| `copy({from, to})` | Düz metnini açığa çıkarmadan bir gizli veriyi kasa (vault) anahtarları arasında kopyala |

Her zaman `admin` rolüyle sınırlandırılmıştır.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Arka plan servisleri arası (cross-daemon) durum eşitlemesi (servisten servise, küme modunda kullanılır).

| Yöntem | Etki |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Bekleyen eşitleme verilerini çek |
| `issueAlertDrill()` | Kimliği doğrulanmış denetleyici için işçi (worker) üzerinde işaretli bir test olayı kuyruğa al |
| `inspectAlertDrill(ticket)` | Orijinal bilet için işçi kanıtını oku. Her iki tatbikat (drill) yöntemi de `service_role` gerektirir. |
| `ackDrained({ids})` | Çağrı sahibinin kalıcı olarak aldığı verileri onayla |
| `getSyncStatus()` | Mevcut eşitleme durumu |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Tutulan geçmiş metriklerin sınırlı bir sayfasını oku; yönetici veya servis kimliği |
| `acknowledgeReconciliation({proofs})` | Tutulan kanıtları yüke bağlı veritabanı kanıtlarına karşı kapat (yalnızca servis kimliği) |

`drainBuffer` ve `readUnverifiedMetrics` yöneticileri ve kimliği doğrulanmış makineleri kabul eder. Çekilmiş bir grubu yalnızca `service_role` onaylayabilir veya geçmiş kanıtları kapatabilir. Yöneticiler denetleyici üzerindeki `OmnitronNodes.reconcileNodeMetrics` aracılığıyla kayıtları inceler ve onarır. İnceleme varsayılan davranıştır. Onarım için `restore: true` geçirin. Denetleyici her grubu kendi kimliği doğrulanmış düğüm bağlantısına bağlar. Tüm Console okuma rolleri ve kimliği doğrulanmış makine `getSyncStatus` yöntemini çağırabilir.

Üretim replikasyonu, her bir ikincilden (slave) `drainBuffer` gruplarını çekmek için birincilin (master) kimliği doğrulanmış örgü (mesh) bağlantısını kullanır. Birincil, `ackDrained` çağrısı yapmadan önce bir grubu içeri alır; bekleyen kayıtlar onaylanana kadar yeniden denenebilir durumda kalır. Reddedilen kayıtlar beklemede kalır. Kalıcı olarak atılan kayıtlar hata olarak günlüğe kaydedilir ve açıkça onaylanır.

Replikasyonu tanılarken bekleyen kayıtları, son onayı, düğüm erişilebilirliğini ve örgü (mesh) günlüklerini inceleyin. Erişilemeyen bir okuma boş bir birikim değil, bilinmeyen bir durumdur.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Ana makine envanteri.

| Yöntem | Etki |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | Ana makine CPU, bellek, bağlama noktaları (mount), harici arayüzler, konteynerler ve çalışan arka plan servisi (daemon). Önbelleğe alınmış anlık görüntü eskidiğinde taze bir okuma ortak bir toplama işlemini bekler; hafif bir `DiskSnapshot` için `{ fresh: true, section: 'disks' }` geçirin. |

Web uygulaması bunu ana makine bilgisi kartı için kullanır.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Metot | Rol | Etki |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Master üzerindeki yetkili okuyucular ve makine eşleri için aktarım istatistikleri |
| `previewReset({ scope })` | `admin` | Etkilenen tablo boyutlarını önizler (`TelemetryResetPreview`) ve 2 dakika geçerli tek kullanımlık bir inceleme UUID'si üretir |
| `resetHistory({ scope, review })` | `admin` | Bağlı incelemeyi doğrular, seçili tabloları temizler ve `telemetry.reset` denetim alındısını tek bir işlemde işler (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Kaybolan bir onay yanıtının ardından işlenmiş `TelemetryResetResult` kaydını (veya `null`) sorgular |

İşçiler, günlük ve metrik replikasyonu için kimliği doğrulanmış `OmnitronSync` protokolünü kullanır; bir denetleyici işlenen verileri onaylar (bkz. [replikasyon kanıtı](./cluster.md)).

Sıfırlama işlemleri, denetim depolaması etkinleştirilmiş bir PostgreSQL denetleyicisi gerektirir (işçiler/köle düğümler ve yalnızca SQLite kullanan daemon'lar bunları reddeder). Her inceleme, çağıranın `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) ve veritabanı/tablo kimliğine (`oid` ve `pg_relation_filenode`) bağlanır, 120 saniye sonra süresi dolar ve veritabanı yürütmesi başlamadan önce tüketilir.

Paylaşılan DTO'lar ve çalışma zamanı tür koruyucuları `@omnitron-dev/omnitron/dto/services` içinden dışa aktarılır: `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview` ve `isTelemetryResetResult`.
Bkz. [`omnitron telemetry reset`](./cli.md#telemetry-reset) ve
[Telemetri geçmişini sıfırlama](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Denetleyiciler, işçiler ve bağımsız daemon'lar katılımlarını bildirir. Kayıtlı bir denetleyici ek olarak PostgreSQL kiralamasını (lease) da bildirir.

| Metot | Etki |
| --- | --- |
| `getClusterState()` | Yetki, neden, kalıcı dönem (durable epoch), kiralama tazeliği, gözlemlenen lider ve eş sayısı |
| `stepDown()` | Yerel olarak yetkiyi düşürür ve bu denetleyicinin dönemini serbest bırakır |
| `isLeader()` | Bu düğümün onaylanmış taze bir kiralamaya sahip olup olmadığı |

Tüm okuma işlemleri viewer/operator/admin rolü veya bir kontrol düzlemi servis kimliği gerektirir.
Yetki düşürme işlemi yönetici gerektirir. Önceki anonim oylama ve kalp atışı metotları kaldırılmıştır. Bir kiralama gözlemi, uzak etkiler için bir çit (fence) değildir; bkz. [küme koordinasyonu](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Dağıtık iz (trace) alımı ve sorgulama.

| Metot | Etki |
| ------ | ------ |
| `ingestSpan(span)` | Tek bir span gönderir |
| `ingestBatch({spans})` | Birden fazla span gönderir |
| `getTrace({traceId})` | Tek bir izi getirir |
| `queryTraces(filter)` | Servis / işlem / süre / etiketler / zaman aralığına göre filtreler |
| `getServiceMap()` | Türetilmiş servis çağrı topolojisi |

## Kimlik doğrulama rolleri özeti {#auth-role-recap}

| Rol         | Üyeler                             | Tipik yetki        |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Salt okunur inceleme |
| `operator`  | `operator`, `admin`                | Yaşam döngüsü + ölçeklendirme |
| `admin`     | yalnızca `admin`                   | İsteğe bağlı yürütme, otomasyon, SSH, kapatma, gizli anahtarlar, rol değişiklikleri |
| anonim      | soket erişimine sahip herkes       | `ping` ve herkese açık oturum açma/oturum uç noktaları |

Aynı servisteki metotlar rol açısından farklılık gösterebilir:
- `OmnitronAuth.signIn` anonimdir;
  `OmnitronAuth.getActiveSessions` kimliği doğrulanmış herhangi bir çağıran gerektirir
  (`@Public({ auth: true })`) ve çağıranın kendi kimliği üzerinde çalışır
  — yönetici kısıtlamasına tabi değildir.
- `OmnitronProject.listProjects` viewer;
  `OmnitronProject.startStack` operator; `OmnitronProject.deleteStack`
  admin yetkisi gerektirir.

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

Aynı kod, URL'yi değiştirerek (`tcp://server:9700`) uzak bir daemon üzerinde de çalışır.
`@omnitron-dev/omnitron/dto/services` ayrıca `isLostRpcAcknowledgement` (belirsiz aktarım kaybını onaylanmış RPC reddinden ayırt eder), `LONG_REQUEST_TIMEOUT`,
`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`,
`defaultProjectStarterNeeds`, `isProjectStarterNeeds` ve
`projectStarterOptions` dahil olmak üzere paylaşılan kontrol düzlemi yardımcılarını dışa aktarır.

### Yalnızca istek kabul eden önyükleme bildirimleri — `defineRequestOnly` {#define-request-only}

Mühürlenmiş bir önyükleme yapısının, yan etkili arka plan görevlerini açık bir doğrulamaya kadar ertelerken kaydırılmış bir port ofseti üzerinden istekleri kabul etmesi gerektiğinde, tanımını `@omnitron-dev/omnitron` içinden `defineRequestOnly(input, spec)` (`RequestOnlyDefinition`, `RequestOnlySpec`) ile dışa aktarın. Bu işlev, dinleyici portları veya dışa açık topolojisi olmayan yalnızca arka plana yönelik modülleri filtreler, `spec.portOffset` değerini uygular ve meta veri okuyucularının ve sıradan süreç sahiplerinin ertelenmiş işçileri yanlışlıkla başlatamaması için yaşam döngüsü kancalarını mühürler.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Genel TCP düzlemi üzerinden RBAC olmadan durum değiştiren metotlar çağırmak.** Operatör düzeyindeki metotlar uygulama durumunu değiştirir — yalnızca uygun kimlik doğrulama arkasında dışa açın.
- **RPC üzerinde uzun süren çağrılar yapmak.** Bazı metotlar (dağıtım, yedek geri yükleme) dakikalarca sürebilir — uzun süre açık tutulan bir RPC yerine başlat-unut (fire-and-forget) kalıplarını (çalıştırmayı başlatın; durumu yoklayın) tercih edin.
- **Daemon'a kimliği doğrulanmamış telemetri göndermek.** Yönetilen işçiler replikasyon kayıtlarını giden kutularında tutar. Teslimatı kayıtlı düğüm ve kalıcılık alındıları üzerinden izleyin.
- **`OmnitronSync`'i herkese açık bir API olarak ele almak.** Bu, daemon'dan daemon'a iletişim altyapısıdır. Biçimi sürümler arasında bildirim yapılmaksızın değişebilir.

## Sürüm ve denetim servisleri {#release-and-audit-services}

`OmnitronRelease`; `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` ve
`deployments` metotlarını sağlar. Operatörler, bir derleme başlatmadan önce istenen proje revizyonundaki test seçimini incelemek için `previewTests` kullanabilir. `prune` (yalnızca admin) isteğe bağlı bir `project` kapsamı kabul eder; denetim geçmişiyle birlikte etkin yığın seçimlerini (`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` ve işçi veya tüketici kanıtlarını) korur, eski `apply: true` parametresini reddeder ve yapıları silmeden önce önizlemesi tarafından döndürülen 64 karakterlik onaltılık `review` özetini gerektirir. Derleme yürütmesi ve yapı durumu, dağıtım geçmişinden ayrıdır. İş akışı için bkz. [Sürümler ve doğrulama](./releases.md).

`OmnitronAudit`, her ikisi de yöneticilere kısıtlı olan `available` ve `list` metotlarını sunar. Boş bir sonucu hiçbir işlemin gerçekleşmediğinin kanıtı olarak yorumlamadan önce kullanılabilirliği kontrol edin. Denetim izi, kontrol düzlemi değişikliklerini kimin talep ettiğini ve sonuçlarını kaydeder.

## Konsol yönetimi ve SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. İşlemler, denetim ve iptal için bkz. [Konsol erişimi](./access.md).

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Sahiplik, ana bilgisayar doğrulaması ve sınırlı ikili G/Ç için bkz. [SSH çalışma alanı](./terminal.md). Her iki servis de bir master üzerinde kayıtlıdır; uygulama kullanıcı yönetimi API'leri değildirler.

## Ek daemon servis metotları {#additional-daemon-service-methods}

| Servis | Herkese açık metotlar |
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

| Dosya | Servis kimliği | Metotlar | Rol kapısı |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + canlı insan oturumu / güvenilir yerel CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | kimliği doğrulanmış ağ (mesh) servis kimliği |

`OmnitronFiles`, yalnızca master üzerinde çalışan yönetici API'sidir: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Her çağrı insan yetkisini yeniden doğrular; değişiklikler ve içerik okumaları denetim amacı gerektirir.

`OmnitronFileNode.invoke` her düğümde çalışır ve v1 tipli dosya protokolünü yalnızca kimliği doğrulanmış kontrol düzlemi servis eşleri için kabul eder. İşletim sistemi erişimi, özel hazırlama alanı ve kalıcı yazma alındıları uygular. Bir tarayıcı veya uygulama RPC vekili değildir. Bkz. [Dosya çalışma alanı](./files.md).


`OmnitronProject` içindeki alıcı durdurma, devam ettirme, yönlendirme ve devretme işlemleri yalnızca kimliği doğrulanmış bir makine kimlik bilgisini kabul eder.
`stopStack` ve `resumeInstalledStack` bunları bir operatör adına koordine eder.
Düğümler bir etki uygulamadan önce sahipliği ve kabulü doğrular. Kalıcı alındıları, bir aktarım kesintisinden sonra denetleyici tarafından erişilebilir durumdadır.

`OmnitronProject` ayrıca incelenmiş eklemeli PostgreSQL geçişlerini
altı metot aracılığıyla koordine eder (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`) ve yazıcı çitlemesi ile
kalıcı sonuç saklamayı alıcının bağımsız yerel Unix soket servisi `OmnitronPreservedDataOwner`'a (`serveMigrationDataOwner`
from `@omnitron-dev/omnitron/recovery-review` — `@omnitron-dev/omnitron/recovery-review` içinden `serveMigrationDataOwner`) devreder. `OmnitronFlows` ek olarak, Netron üzerinden (`daemon.inbox_changed`) özel gelen kutusu okundu alındılarını senkronize etmek için
`OmnitronAlerts.markNotificationsRead` yanında `markNotificationsRead` (ve `notifications` üzerinde `inboxFor`) metodunu sunar. `OmnitronInfra` üzerindeki konteyner değişiklikleri `ManagedContainerTarget` (`expectedContainerId`) kabul eder; böylece bayat bir eylem yeniden oluşturulmuş bir konteyner üzerinde işlem yapamaz. Bkz.
[İncelenmiş eklemeli PostgreSQL geçişleri](./migrations.md#reviewed-additive-postgres-migrations).

## Ayrıca bkz. {#see-also}

- [Daemon](./daemon.md) — `OmnitronDaemon` servisi + kimlik doğrulama modeli
- [Mimari](./architecture.md) — bu servislerin bulunduğu yer
- [CLI](./cli.md) — çoğu komut doğrudan buradaki bir metoda karşılık gelir
- [Konsol](./console.md) — web uygulaması aynı servisleri kullanır
