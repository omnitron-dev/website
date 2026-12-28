---
sidebar_position: 6
id: "tr/omnitron/services-reference"
slug: "/tr/docs/omnitron/services-reference"
title: "Servisler referansı"
description: "Daemon tarafından sunulan tüm RPC servisleri — adlar, metotlar ve roller."
locale: "tr"
canonicalId: "omnitron/services-reference"
canonicalSha256: "6779cee7f73337f9"
---

# Servisler referansı {#services-reference}

Aşağıdaki [dizinlenmiş kaynak](../reference/api-index.mdx) için servis kimliğini ve genel metot sayısını inceleyin. Bir istemcinin hangi çağrıları yapabileceğini roller, aktarım kısıtlamaları ve etkin modüller belirler. Yerel bir yönetici ve kayıtlı bir eş (peer), bir akış aktarımını incelemek için farklı servisler kullanır. [Daemon kimlik doğrulaması](./daemon.md#auth-flow)

Örnek yolu ayrı olarak edindiğiniz Omni kaynak kod dizininizle değiştirerek bu sayfayı web sitesi deposunun kök dizininden yeniden doğrulayın:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Bu kontrol, daemon'dan ve içe aktarılan Titan sağlık servisinden her servis sınıfını ve kendi `@Public` metotlarını okur, ardından bunları tabloyla karşılaştırır. Bkz.
[kaynak kod indirme talimatları](../community/contributing.md#work-on-the-documentation).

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
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Viewer okumaları ve operator envanter değişiklikleri |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operatörler grafikleri önizler ve oda önerileri gönderir. Yöneticiler etkinleştirmeleri, teslimatları ve okundu bilgilerini yönetir. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Yönetici hazırlar, davet eder, iptal eder, teslim eder ve alıcı denetleyicinin alındısını kontrol eder. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Eş yoklaması ve alındısı için kayıtlı servis kimliği ve aktarım kabulü. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Viewer envanteri, operator kapsayıcı kontrolü, kısıtlı ana bilgisayar ve ağ geçidi eylemleri |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | günlük sorguları ve istatistikler için viewer, `readLocalLaunchLogs` için `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Viewer envanteri, operator paket işlemleri, admin onarımı, tatbikatlar ve sistem geçişleri |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Her işlem kayıtlı kimliğini, imzasını veya seremoniye özel kanıtını kontrol eder. [Sahip kurtarma](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + canlı insan oturumu / güvenilir yerel CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 88 | Viewer okumaları ve incelemeleri, operator başlatma/durdurma işlemleri, yönetici kayıtları, yerel ağ geçidi yeniden yüklemelerini, incelenmiş eklemeli PostgreSQL geçişlerini ve makine kimlik bilgisi alıcı protokolünü yönetir |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Viewer envanteri, operator test önizlemesi, günlükler, derleme ve doğrulama, admin temizleme ve geçersiz kılmalar |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Özel yerel Unix soketi üzerinden örnek yöneticisi. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Operator oda eylemleri, tur kapsamlı araçlar ve yerel olarak bağlı bağdaştırıcılar. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Kontrol düzlemi okumaları, kısıtlı onarım ve yalnızca makineye özgü tatbikat işlemleri |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (okuma); operator/admin (veri alımı) |

Küme katılımı denetleyicilerde, çalışan düğümlerde ve tek başına çalışan daemon'larda sunulur:

| Dosya | Servis kimliği (Netron) | Metotlar | Rol kapısı |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | kimlik doğrulamalı okumalar ve yönetici görev devri |

Artı çekirdek denetleyici:

| Dosya | Servis kimliği | Metotlar | Rol kapısı |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | karma — bkz. [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Daemon, rol korumalı metrik cephesini sunar ve Titan sağlık servisini içe aktarır:

| Dosya | Servis kimliği | Metotlar | Rol kapısı |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Viewer/kontrol düzlemi okumaları (`getStorageStatus` dahil); operator/kontrol düzlemi `flush`; admin `cleanup` ve `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | herkese açık `live` ve `ready`, 5 ayrıntılı metot kontrol düzlemi okuma erişimi gerektirir |

`OmnitronMetrics` her metot için yetkilendirme gerektirir. Belirli bir daemon'ın kimliği doğrulanmamış bir bağlantıya hangi tanılama metotlarını açtığını kontrol etmek için `omnitron doctor` komutunu kullanın. Gözlemlenen erişimi `auth.anonymous-surface` olarak raporlar.

## Adlandırma kuralı {#naming-convention}

Çoğu servis kimliği, sürüm son eki olmaksızın `Omnitron<Subsystem>` PascalCase biçimini kullanır. `Health@1.0.0` bunun istisnasıdır ve yeniden adlandırılmayacaktır: bu kimlik, modülü içe aktaran her uygulama için `@omnitron-dev/titan-health` tarafından bildirilen Netron'un kendi sürümlenmiş biçimidir; dolayısıyla bunu değiştirmek omnitron'un yetkisinde değildir. Sorgularken son eki dahil ederek kullanın.

## `availableServices` neleri listeler {#what-availableservices-lists}

Bir `query_interface` çağrısı başarısız olduğunda daemon, sahip olduğu kimlikleri günlüğe kaydeder.
Bu liste bu sayfanın bir **üst kümesidir**: yönetilen uygulamalar kendi servislerini aynı Netron kayıt defterine kaydeder. Bir uygulama, daemon'ın kendi servislerinin yanı sıra `TransformWorker` servisini de kaydedebilir.
Bu listede bir adın bulunması onun bir daemon servisi olduğunun kanıtı değildir ve bu sayfada yer almaması da bir eksiklik olduğu anlamına gelmez.

Servisleri Netron'un standart arayüz mekanizması üzerinden sorgulayın:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI ve web uygulaması perde arkasında tam olarak bunu yapar. Tipli istemci arayüzleri `@omnitron-dev/omnitron/dto/services` alt yolundan yayımlanır (`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`, `IInfraService`); diğer servisler `queryInterface(serviceId)` aracılığıyla tipsiz olarak sorgulanabilir.

## Servis bazında özet {#per-service-summary}

Her alt bölüm doğrudan çağırabileceğiniz metotları listeler. Tam parametre ve dönüş tipleri için `src/services/<name>.rpc-service.ts` dosyasına ve içe aktardığı `src/shared/dto/` tiplerine başvurun.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Operatör tarafından tanımlanan eşikler için uyarı kuralları + teslimat (metriğin değeri aşması, uygulamanın N kez çökmesi vb.).

| Metot | Etki |
| ------ | ------ |
| `getRules()` | Tüm uyarı kuralları |
| `createRule(...)` | Yeni bir kural tanımlar |
| `updateRule({id, expectedRevision?, ...})` | Bir kuralı günceller (isteğe bağlı `expectedRevision` eşzamanlı düzenlemelere karşı koruma sağlar) |
| `deleteRule({id, expectedRevision?})` | Bir kuralı kaldırır (isteğe bağlı `expectedRevision` içeren `AlertRuleTarget`) |
| `getEvents({ruleId?, status?, limit?})` | Tetiklenen uyarı olayları |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Onaylandı olarak işaretler |
| `getActiveAlerts({limit?, inboxFor?})` | Halen tetiklenmekte olan, çözülmemiş uyarılar (kullanıcı başına okuma durumunu yansıtmak için `inboxFor` geçirin) |
| `markNotificationsRead({inboxFor, ids})` | Kullanıcı başına uyarı gelen kutusu okundu bilgilerini kalıcı olarak kaydeder (`viewer`+) |
| `getSummary()` | Toplu sayımlar (açık / onaylanmış / çözülmüş) |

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

`signIn`, `validateToken`, `validateSession`, `refreshSession` ve `signOut` metotlarının tümü `allowAnonymous` durumundadır (oturum kimliği / token kimlik bilgisinin kendisidir). `getActiveSessions` ve `changePassword` ise `@Public({ auth: true })` olarak işaretlenmiştir — yani admin kapısına takılmadan, kendi kimliği üzerinde işlem yapan kimliği doğrulanmış herhangi bir çağıran tarafından kullanılabilir.

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Veritabanı yedekleme, geri yükleme, zamanlama.

| Metot | Etki |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Tek bir veritabanının tek seferlik yedeğini alır |
| `createArtifactBackup({project, stack, kind, bucket?})` | Bir yığının `storage-objects` (açık bucket ile) veya `tor-keys` verilerini yakalar |
| `createAllBackups(...)` | Kayıtlı tüm veritabanlarını yedekler |
| `createFullBackup(...)` | Veritabanı dışı durumları da içeren tam yedekleme alır |
| `listBackups({database?})` | Kullanılabilir yedekleri listeler |
| `restoreBackup({backupId, operationId?})` | Bir yedekten geri yükleme yapar |
| `deleteBackup({backupId})` | Bir yedek dosyasını siler |
| `setSchedule({database, cron})` | Yinelenen yedeklemeleri yapılandırır |
| `getSchedule({database})` | Geçerli zamanlamayı okur |
| `listSchedules()` | Yapılandırılmış tüm zamanlamalar |
| `getBackupStatus()` | Etkin veritabanı aktarım bütçesi, zamanlama sonuçları, sonraki çalıştırmalar ve yığın kapsamı |
| `removeSchedule({database})` | Bir zamanlamayı kaldırır |
| `listOperations()` | İncelenmiş bilinmeyen yedekler dahil, bekleyen yedekleme ve geri yükleme alındıları |
| `getOperation({id})` | Saklanan bir işlem alındısını okur veya yoksa `null` döndürür |
| `cancelOperation({id, revision})` | Tam olarak incelenen işlem revizyonunun iptalini ister |
| `reconcileOperation({id, revision})` | Arka uç sahipliği kaybolduktan sonra saklanan yürütme kanıtlarını inceler; etkiyi asla yeniden oynatmaz |
| `acknowledgeUnknownBackup({id, revision, reason})` | Bilinmeyen sonucu ve geri yükleme kısıtlamasını korurken yeni bir yedeklemeye izin verme yönündeki yönetici kararını kaydeder; 0.4.13 sürümünden itibaren kullanılabilir |

`omnitron backup` komutları tarafından yönlendirilir. Okumalar (`listBackups`, `getSchedule`, `listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) `viewer` rolüyle korunur; her değişiklik işlemi `admin` gerektirir.

Bir işlem kimliği tek bir denemeyi tanımlar;
bunu yeniden kullanmak yedekleme veya geri yüklemeyi tekrar yürütmez. İptal veya mutabakat öncesinde en güncel alındıyı okuyun:
değişmiş bir revizyon reddedilir. İptal işlemi, tamamlanma doğrulanmadığı sürece `cancelling` veya `unknown` döndürebilir ve
bir geri yükleme tarafından halihazırda uygulanmış veritabanı yazmalarını geri almaz. Mutabakat,
kaydedilmiş yürütme kaynağını gözlemler; eksik bir süreçten başarı çıkarımı yapamaz veya
doğrulanmamış bir işlemi yeniden oynatamaz. Yönetici incelemesi kimliği doğrulanmış aktörü
ve tam revizyonu kaydeder; bir arşivi onaylamaz veya bir yürütücüyü durdurmaz. Çevrimiçi/çevrimdışı kabul
ve uyumlu çalışma zamanı gereksinimi için bkz. [bilinmeyen yedek incelemesi](./cli.md#backup-unknown-review).

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Eski uygulama bazlı işlem kayıtlarına uyumluluk erişimi.

| Yöntem | Etki |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Reddeder: sürüm/yığın dağıtım iş akışını kullanın |
| `rollback({app, deployedBy?})` | Herhangi bir değişiklikten önce reddeder; yığın iş akışı üzerinden önceki sürümü seçin |
| `getHistory({app?, limit?})` | Korunan eski işlem kayıtları; etiketler artifakt kanıtı değildir |
| `listDeployableApps()` | Boş liste: uygulama bazlı bir artifakt yürütücüsü yüklü değildir |

Geçmiş strateji etiketleri, uygulanmış bir devreye alımın kanıtı olarak değil, kaydedilmiş istekler olarak korunur.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Docker ve SSH genelinde Omnitron tarafından yönetilen hedeflerin keşfi.

| Yöntem | Etki |
| ------ | ------ |
| `discoverContainers()` | Yerel Docker'ı tara |
| `discoverNodes({hosts})` | Verilen ana bilgisayarları SSH ile tara |
| `scanAll()` | Birleşik tarama |

`omnitron discover` tarafından kullanılır.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Netron üzerinden süreçler arası olay veri yolu. Web uygulaması, canlı arayüz güncellemeleri için
buraya abone olur.

| Yöntem | Etki |
| ------ | ------ |
| `subscribe({channels, ...})` | Bir abone kaydeder; `subscriberId` döndürür |
| `unsubscribe()` | Çağıran bağlantıya ait aboneliği sonlandırır |
| `getStats()` | Abone sayısı |

Üç yöntemin tamamı görüntüleyicileri kabul eder. Yayınlama işlemi daemon'a dahildir.

Tipli kanal sabitleri ve olay yükleri `@omnitron-dev/omnitron/dto/events`
modülünden dışa aktarılır (`APP_EVENTS`, `INFRA_EVENTS`,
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

Düğümler arası filo işlemleri: düğüm kaydetme, boşaltma, rol atama.

| Yöntem | Etki |
| ------ | ------ |
| `listNodes()` | Kayıtlı tüm düğümler |
| `getNode({nodeId})` | Tek bir düğümü incele |
| `getSummary()` | Toplu sağlık durumu / sayılar |
| `registerNode(registration)` | Filoya bir düğüm ekle |
| `removeNode({nodeId})` | Kaldır |
| `setRole({nodeId, role})` | Bir düğümü yükselt / düşür |
| `drainNode({nodeId})` | Bir düğümdeki iş yüklerini boşalt |

Okuma işlemleri (`listNodes`, `getNode`, `getSummary`) `viewer` rolüne tabidir;
değişiklik işlemleri (`registerNode`, `removeNode`, `setRole`, `drainNode`)
ise `operator` rolüne tabidir. Zamanlayıcı, yerel canlılık durumunu kendi kaydına işler.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Aktif sağlık yoklamaları — isteğe bağlı olarak HTTP / TCP / DB kontrolleri çalıştırır.

| Yöntem | Etki |
| ------ | ------ |
| `checkApp({appName, port?})` | Tek bir uygulamayı yokla |
| `checkApps()` | Tüm uygulamaları yokla |
| `checkInfrastructure()` | Postgres / Redis vb. bileşenleri yokla |
| `checkAll()` | Tam platform sağlık raporu |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Sağlanmış altyapı envanteri, konteyner kontrolü ve ana bilgisayar sahipliğindeki ingress yönetimi.

| Yöntem | Etki |
| ------ | ------ |
| `getState()` | Tam altyapı durumu (konteynerler, ortam değişkenleri, ağlar) |
| `listContainers()` | Yönetilen tüm konteynerler |
| `getConnectionInfo({service})` | Mantıksal bir servis için çözümlenmiş ana bilgisayar / port / kimlik bilgileri |
| `getContainerLogs({container, tail?})` | Tek bir konteynerin günlüklerini takip et |
| `startContainer({container, expectedContainerId?})` | Yönetilen bir konteyneri başlat (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Yönetilen bir konteyneri durdur (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Yönetilen bir konteyneri kaldır (`ManagedContainerTarget`) |
| `reviewStack` | Mevcut bir yığın altyapısını uzlaştırmadan koruma amacıyla incele |
| `provisionStack` / `inspectHostServices` | Yürütücü ana bilgisayarda altyapıyı uzlaştır veya incele |
| `observeHostStartup` | Komut satırlarını, günlükleri veya kimlik bilgilerini okumadan seçili ana bilgisayar birimlerini yokla |
| `selectGatewayModule` | Alıcı durdurulmuş durumdayken korunan bir ağ geçidi üzerinde incelenmiş Lua modülünü doğrula ve seç |
| `configureHostIngress` / `getHostIngress` | Ingress sahipliğini yapılandır veya yapılandırılmış/gözlemlenen durumu oku |
| `checkHostIngress` / `validateHostIngress` | Önerilen değişikliği incele ve yayınlama girdilerini doğrula |
| `applyHostIngress` / `removeHostIngress` | Bir sahibin ingress'ini nesil kontrolleriyle yayınla veya kaldır |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Beklenen nesli kullanarak bir sahibi geri yükle veya bir devralmayı geri al |
| `recoverHostIngress` | Kesintiye uğramış bir ingress yayınlamasını kurtar |

Görüntüleyiciler envanteri ve günlükleri okuyabilir. Konteynerleri başlatmak, durdurmak ve kaldırmak
operatör veya yönetici gerektirir. Bağlantı ayrıntıları, altyapı sağlama, ana bilgisayar
incelemesi ve ağ geçidi seçimi; operatörleri, yöneticileri ve kimliği doğrulanmış
makineleri kabul eder. Ingress yapılandırması, devralma geri alma ve kurtarma işlemleri `admin`
veya `service_role` gerektirir. Bir servis kimlik bilgisi, yalnızca kendisine izin veren yöntemlere erişim sağlar.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes entegrasyonu.

| Yöntem | Etki |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Pod'ları listele |
| `getPod({name, namespace?})` | Tek bir pod |
| `deletePod({name, namespace?})` | Pod'u sil |
| `getPodLogs({name, namespace?, tail?})` | Günlükleri takip et |
| `listDeployments({namespace?})` | Deployment'ları listele |
| `scaleDeployment({name, replicas, namespace?})` | Ölçeklendir |
| `restartDeployment({name, namespace?})` | Sıralı yeniden başlatma |
| `listServices({namespace?})` | Servisleri listele |
| `execInPod({pod, command, namespace?})` | Pod içinde komut çalıştır |

`omnitron k8s ...` tarafından yönlendirilir. Her yöntem `admin` gerektirir.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Günlük sorgulama + akış.

| Yöntem | Etki |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Günlükleri filtrele |
| `getLogStats()` | Uygulama bazlı günlük boyutu + döndürme istatistikleri |
| `getIngestionStats()` | Alınan / düşürülen toplamlar ve arabellek derinliği |
| `streamLogs({app?, level?, search?, tail?, since?})` | En eskiden başlayarak son `tail` girdisi (varsayılan 100) |
| `readLocalLaunchLogs({app, ...})` | Yerel stdout/stderr başlatma dosyalarını oku (`service_role`) |

`omnitron logs` komutu `queryLogs` veya `streamLogs` çağrısı yapar. Tam metin
filtresinin `grep` değil `search` olduğuna ve `streamLogs` yönteminin bir
yoklama (poll) olduğuna dikkat edin — açık bir abonelik tutmaz, şu ana kadar
olan bir sayfayı döndürür.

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
| Paket işlemleri | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Uyarı iletim tatbikatı](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Pasif aşama kurtarma | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Sistem teslimatı ve etkinleştirme | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Yükseltmeler | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Yönetilen arka uç devreye alımı | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Web uygulamasının yeşil/sarı/kırmızı erişilebilirlik çubuklarını çizmek için
kullandığı çalışma süresi çubuğu mekanizmasını içerir.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Console, CLI ve yerel MCP tarafından paylaşılan Xec ve kabuk otomasyonu. Omnitron 0.4.13 sürümünden itibaren `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` ve çağıran tarafından oluşturulan kararlı çalıştırma kimlikleri tek bir dayanıklı yürütme sözleşmesini paylaşır. Tüm yöntemler `admin` gerektirir; insan oturumu servis sınırında yeniden doğrulanır. Değişiklikler yürürlüğe girmeden önce bir denetim amacı kaydetmelidir.

| Yöntem | Etki |
| ------ | ------ |
| `createPipeline(definition)` | Bir pipeline tanımla |
| `updatePipeline({id, definition, expectedRevision})` | İncelenen tanımı kimliğini ve çalıştırma geçmişini koruyarak koşullu olarak değiştir |
| `getPipeline({id})` | Tek bir pipeline'ı, revizyonunu ve koşullu güncelleme yeteneğini oku |
| `listPipelines()` | Kayıtlı tüm tanımları listele |
| `listWorkspace({project, stack?, limit?})` | Seçilen çalışma alanı için tanımları ve geçmiş çalıştırma özetlerini döndür. Tanımlar güncel hedeflerini, çalıştırmalar ise kabul sırasında kaydedilen hedefleri kullanır. |
| `deletePipeline({id})` | Bir pipeline'ı sil |
| `prepareRun({runId, id, expectedRevision, params?})` | Kararlı bir isteği yürütmeden kalıcı hale getir |
| `startRun({runId, expectedDigest, params?})` | İncelenen isteği bir kez sahiplen veya mevcut alındısını kurtar |
| `resumeRun({runId, expectedDigest, params?})` | İncelenen kontrol noktasından devam et; tamamlanan işleri koru ve belirsiz etkileri engelle |
| `reconcileRun({runId})` | Gönderim yapmadan uzak başlatma alındılarını incele; hedef yakınsamasını veya bilinmeyen sonucu koru |
| `executePipeline({runId, id, expectedRevision, params?})` | Aynı kararlı run-ID sözleşmesi üzerinden hazırla ve başlat |
| `cancelRun({runId})` | İptal isteğinde bulun ve sahiplenilen yürütmeyi bekle |
| `getRunStatus({runId})` | Adım bazlı sınırlı çıktı ve tanılama bilgileriyle tek bir çalıştırma |
| `listRuns({pipelineId?, limit?})` | Sınırlı geçmiş özetleri; adım çıktılarını ve parametreleri hariç tutar |
| `inspectPhysicalRestore({project, stack, ...})` | Fiziksel bir PostgreSQL geri yükleme provasını ve kaydedilmiş kanıtlarını incele |

Yürütme sınırları, revizyon incelemesi, iptal ve hata kurtarma için [Xec otomasyonu](./automation.md) bölümüne bakın. Bir `kind: "release"` adımı `PipelineReleaseTarget` taşır: kayıtlı proje, yığın, uygulama, üretici artifakt kimliği ve pakete göre derlenmiş giriş noktası. Doğrulanmış yerleşik sahip çalıştırılabilir dosyayı sağlar. Deneme bazlı `PipelineReleaseExecution` kayıtları, gözlemlenen kurulum ve sahip kanıtlarını kaydedilen tanımdan ayrı tutar. Bkz. [sabitlenmiş sürüm adımları](./automation.md#execute-a-pinned-release). Bir alt süreç, güvenilmeyen ajan kodu için bir yalıtım alanı değildir.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` yalnızca yöneticiye özeldir: bootstrap bildirimlerini sınırlandırılmış alt süreçlerde yakalar ve son başarılı anlık görüntüyü kalıcı hale getirir. `refreshed` ve uygulama başına `failures` değerlerini döndürür; başarısızlık durumunda önceki meta verileri korur. Görüntüleyici yetkili `getTopology` ve `getTopologyWorkspace`, bootstrap kodunu içe aktarmadan bildirim kaynağını, yakalama zamanını ve kapsam uyarılarını raporlar. Bkz. [bildirim kapsamı](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` açıkça çağrılan bir görüntüleyici işlemidir. Saklanan arşiv hash değerlerini ve bayt sayılarını sürüm kataloğuyla karşılaştırır, değiştirilmiş kurulu giriş noktalarını ve framework derleme meta verilerini raporlar ve hiçbir zaman başlatma makbuzu oluşturmaz. Düğüm tarafındaki karşılığı olan `OmnitronDaemon.inspectInstalledArtifacts({ names })`, kanonik sahip envanter anahtarlarını kabul eder ve insan okuyucuların yanı sıra kimliği doğrulanmış küme servis kimliklerine de izin verir. Her ikisi de salt okunur, sınırlandırılmış ve durum yoklamasından (status polling) hariç tutulmuştur. Bkz. [sürüm kanıtları](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` bir görüntüleyici işlemidir. Uygulama bootstrap'larını sağlamadan veya içe aktarmadan zaman damgalı ön koşul kontrollerini, planlanan değişiklikleri ve açıkça doğrulanmamış kapsamı döndürür. İçe aktarılan yapılandırma adları, Start ile aynı çalışma zamanı kapsamına çözümlenir; rapor genel proje ve stack adlarını korur. Eşzamanlı okuyucular devam eden tek bir incelemeyi paylaşır. Bkz. [başlatma öncesi hazırlık](./console.md#stacks).

Proje ve stack kayıt defteri; sürüm kontrollerini, hesap işlemlerini, altyapı sahipliğini ve düğüm bazlı yaşam döngüsü makbuzlarını sunar.

| Yöntem kategorisi | Yöntemler |
| --------------- | ------- |
| Projeler | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Proje uygulamaları ve topoloji | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Hedef çalışma alanı | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Stack envanteri | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Yaşam döngüsü | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Altyapı sahipliği | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Ana makine yapılandırması | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Stack hesapları | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Alıcı durdurma ve devam ettirme | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Alıcı yönlendirme ve devretme | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Yerleşim | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Sürüm hazırlığı | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Geçiş ve kurtarma | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Dağıtım | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, review? })`
yalnızca yöneticiye özeldir. `review` olmadan, bağlı checkout ve korunan kapsayıcı (`operation: 'reload'` veya `'adopt'`) üzerinde iki farklı 40 karakterlik Git commit'i arasındaki tek bir `lua/*.lua` değişikliği için yerel çalışma ağacı ağ geçidi yeniden yüklemesini önizler. Döndürülen 64 karakterlik SHA-256 `review` özetini geçirmek tam olarak bu geçişi uygular ve yerel yolları, dosya içeriklerini veya worker gözlemlerini kaydetmeden `project.infrastructure.reload-gateway` denetim kaydını oluşturur.

`reviewGatewayPreparation` ve `retryPublishedApplications` (her ikisi de yalnızca yöneticiye özeldir), reddedilen doğrudan ağ geçidi yüklemesinin ardından gözden geçirilmiş kurtarma sürecini koordine eder. `reviewGatewayPreparation`, bir ana makine kiralaması (host lease) altında hem kurulu uygulama ağaçlarını hem de doğrudan seçiciyi, hizmet veren nesli ve ret kanıtlarını doğrulayarak `{ gatewayReview }` döndürür. `gatewayReview` değerini `retryPublishedApplications` yöntemine geçirmek, uygulamaları yeniden kurmadan, seçiciyi değiştirmeden veya ağ geçidini yeniden yüklemeden tek bir yalnızca statik (static-only) yeniden deneme gerçekleştirir.

`updateProject({ name, path })`, proje adını, kayıt geçmişini, etkin stack ayarlarını ve çalışma alanı ad alanını koruyarak kayıtlı konumu değiştirir. Dizinin temel adı (basename) bir yeniden adlandırma isteği değildir. Bir projeyi başka bir sürüm dizinine taşımadan önce çalışan/başlatılan stack'leri durdurun. Yapılandırma bir sonraki başlatmada yeni yoldan yeniden yüklenir. Reddedilen bir yol kaydı değiştirmeden bırakır. Güncellemeler için değişmez (immutable) bir sürüm dizini kullanın; aksi halde değiştirilebilir bir `current` sembolik bağlantısı, süreç tanımları ile kurulu paket kimliklerinin uyuşmamasına yol açabilir.

Roller: tüm okuma işlemleri (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) `viewer` rolünü gerektirir; `startStack`, `stopStack` ve `resumeInstalledStack` işlemleri `operator` rolünü gerektirir; proje CRUD (`addProject`, `updateProject`, `removeProject`) ve stack CRUD (`createStack`, `deleteStack`) işlemleri ise `admin` rolünü gerektirir. Hedef mutasyonları (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) da `admin` gerektirir. Bunlar yürütülebilir dağıtım yapılandırmasını değil, hedef niyeti (target intent) kalıcı hale getirir. Bkz. [çalışma alanı sözleşmesi](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` ve `stopStack({ project, stack, review?, keepInfrastructure? })` aynı katı boolean modunu paylaşır. Belirtilmezse veya `false` olursa uygulamalar durdurulduktan sonra stack'in kapsayıcıları kaldırılır; `true` olursa kapsayıcılar ve sahiplikleri korunur. Dizeler, sayılar ve `null` geçersizdir. Bu mod inceleme özetinin, düğüm planının ve imzalı küme izninin bir parçasıdır; değiştirilmesi incelemeyi geçersiz kılar. Onaylanmış bir koruma makbuzu `keepInfrastructure: true`, `keptContainers` ve boş bir `removedContainers` listesi kaydeder. Genel `stopOperation.keepInfrastructure` alanı, seçilen modu sayfa ve arka uç yeniden yüklemeleri boyunca taşır. Koruma modu, sürüm seçimini muhafaza eder ancak tıpkı tam bir durdurma gibi otomatik uygulama başlatmayı devre dışı bırakır. Yalnızca yöneticiye özel bir yürütme yolu eklemez veya bir görüntüleyiciye değişiklik yapma izni vermez.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Şifreli gizli anahtar (secret) CRUD işlemleri.

| Yöntem | Etki |
| ------ | ------ |
| `get({key})` | Şifresini çöz ve tek bir gizli anahtarı oku |
| `set({key, value})` | Şifrele ve sakla |
| `delete({key})` | Kaldır |
| `list()` | Anahtarları listele (değerler gizlenir) |
| `generate({key, bytes?, encoding?})` | Düz metnini döndürmeden rastgele bir gizli anahtar üret ve sakla |
| `copy({from, to})` | Düz metnini açığa çıkarmadan bir gizli anahtarı kasa anahtarları arasında kopyala |

Her zaman `admin` rolüyle sınırlandırılmıştır.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Daemon'lar arası durum senkronizasyonu (servisten servise, küme modunda kullanılır).

| Yöntem | Etki |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Bekleyen senkronizasyon verilerini çek |
| `issueAlertDrill()` | Kimliği doğrulanmış denetleyici için worker üzerinde işaretli bir test olayı kuyruğa al |
| `inspectAlertDrill(ticket)` | Orijinal bilet (ticket) için worker kanıtlarını oku. Her iki tatbikat yöntemi de `service_role` gerektirir. |
| `ackDrained({ids})` | Çağıranın kalıcı olarak teslim aldığı verileri onayla |
| `getSyncStatus()` | Güncel senkronizasyon durumu |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Saklanan geçmiş metriklerin sınırlandırılmış bir sayfasını oku; admin veya servis kimliği gerektirir |
| `acknowledgeReconciliation({proofs})` | Saklanan kanıtları yüke bağlı (payload-bound) veritabanı kanıtlarına karşı kesinleştir (yalnızca servis kimliği) |

`drainBuffer` ve `readUnverifiedMetrics`, yöneticileri ve kimliği doğrulanmış makineleri kabul eder. Boşaltılan bir toplu işi onaylayabilen veya geçmiş kanıtları kesinleştirebilen yalnızca `service_role` rolüdür. Yöneticiler, denetleyici üzerindeki `OmnitronNodes.reconcileNodeMetrics` aracılığıyla kayıtları inceler ve onarır. Varsayılan davranış incelemedir. Onarım için `restore: true` geçirin. Denetleyici her toplu işi kendi kimliği doğrulanmış düğüm bağlantısına bağlar. Tüm Console okuma rolleri ve kimliği doğrulanmış makine `getSyncStatus` yöntemini çağırabilir.

Üretim çoğaltması (production replication), her slave düğümünden `drainBuffer` toplu işlerini çekmek için master düğümünün kimliği doğrulanmış ağ (mesh) bağlantısını kullanır. Master, `ackDrained` çağrısını yapmadan önce bir toplu işi işleyip içeri alır; bekleyen kayıtlar onaylanana kadar yeniden deneme için erişilebilir kalır. Reddedilen kayıtlar bekleyen durumda kalır. Kalıcı olarak atılan kayıtlar hata olarak günlüğe kaydedilir ve açıkça onaylanır.

Çoğaltmayı tanılarken bekleyen kayıtları, son onayı, düğüm erişilebilirliğini ve ağ (mesh) günlüklerini inceleyin. Erişilemeyen bir okuma sonucu boş bir birikmiş iş (backlog) değil, bilinmeyen durumdur.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Ana makine envanteri.

| Yöntem | Etki |
| ------ | ------ |
| `getSnapshot({ fresh? }?)` | Ana makine CPU, bellek, bağlama noktaları (mounts), harici arayüzler, kapsayıcılar ve çalışan daemon bilgileri. Önbelleğe alınmış anlık görüntü eskidiyse taze bir okuma işlemi, paylaşılan tek bir toplama işleminin tamamlanmasını bekler. |

Web uygulaması bunu ana makine bilgi kartı (host-info card) için kullanır.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()`, aktarım (relay) istatistiklerini master üzerindeki yetkili okuyuculara ve makine eşlerine döndürür. Worker'lar, günlük ve metrik çoğaltması için kimliği doğrulanmış `OmnitronSync` protokolünü kullanır. Bir denetleyici, işlenmiş (committed) verileri onaylar. Bkz. [çoğaltma kanıtları](./cluster.md).

Yöneticiler `previewReset({ scope })` ile etkilenecek tabloları inceler ve `resetHistory({ scope, review })` ile onaylar. Denetleyici makbuzu aynı işlemde kaydeder. Makbuzu `resetReceipt({ scope, review })` ile alın. [`omnitron telemetry reset`](./cli.md#telemetry-reset)

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Denetleyiciler, worker'lar ve tekil daemon'lar katılımlarını bildirir. Kayıtlı bir denetleyici ek olarak PostgreSQL kiralamasını (lease) bildirir.

| Yöntem | Etki |
| --- | --- |
| `getClusterState()` | Yetki, neden, kalıcı dönem (durable epoch), kiralama güncelliği, gözlemlenen lider ve eş sayısı |
| `stepDown()` | Yerel olarak rütbe düşür ve bu denetleyicinin dönemini serbest bırak |
| `isLeader()` | Bu düğümün doğrulanmış güncel bir kiralamaya sahip olup olmadığı |

Tüm okuma işlemleri viewer/operator/admin veya bir kontrol düzlemi servis kimliği gerektirir. Rütbe düşürme işlemi yönetici gerektirir. Önceki anonim oylama ve nabız (heartbeat) yöntemleri kaldırılmıştır. Bir kiralama gözlemi, uzak etkiler için bir çit (fence) değildir; bkz. [küme koordinasyonu](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Dağıtık iz (trace) alımı + sorgulama.

| Yöntem | Etki |
| ------ | ------ |
| `ingestSpan(span)` | Tek bir span gönder |
| `ingestBatch({spans})` | Birden fazla gönder |
| `getTrace({traceId})` | Tek bir iz |
| `queryTraces(filter)` | Servis / süre / durum / zaman aralığına göre filtrele |
| `getServiceMap()` | Türetilmiş servis çağrı topolojisi |

## Yetki rolü özeti {#auth-role-recap}

| Rol         | Üyeler                             | Tipik yetkinlik |
| ----------- | ---------------------------------- | --------------- |
| `viewer`    | `viewer`, `operator`, `admin`      | Salt okunur inceleme |
| `operator`  | `operator`, `admin`                | Yaşam döngüsü + ölçeklendirme |
| `admin`     | yalnızca `admin`                   | Keyfi çalıştırma, otomasyon, SSH, kapatma, gizli anahtarlar, rol değişiklikleri |
| anonim      | soket erişimine sahip herkes       | `ping` ve herkese açık oturum açma/oturum uç noktaları |

Aynı servis üzerindeki metotlar rol açısından farklılık gösterebilir:
- `OmnitronAuth.signIn` anonimdir;
  `OmnitronAuth.getActiveSessions` ise kimliği doğrulanmış herhangi bir çağırıcı
  gerektirir (`@Public({ auth: true })`), çağırıcının kendi kimliği üzerinde
  çalışır — yönetici yetkisiyle sınırlandırılmamıştır.
- `OmnitronProject.listProjects`, `viewer` rolündedir;
  `OmnitronProject.startStack`, `operator` rolündedir; `OmnitronProject.deleteStack`
  ise `admin` rolündedir.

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

Aynı kod, URL değiştirilerek (`tcp://server:9700`) uzak bir daemon'a karşı da
çalışır.

### Yalnızca istek odaklı önyükleme bildirimleri — `defineRequestOnly` {#define-request-only}

Mühürlü bir önyükleme yapıtının, yan etkiye sahip arka plan görevlerini
açık doğrulamaya kadar ertelerken kaydırılmış bir port ofseti üzerinden istekleri
kabul etmesi gerektiğinde, tanımını `@omnitron-dev/omnitron` paketinden
`defineRequestOnly(input, spec)` (`RequestOnlyDefinition`, `RequestOnlySpec`)
ile dışa aktarın. Bu işlev, dinleyici portları veya dışa açık topolojisi olmayan
yalnızca arka plan modüllerini filtreler, `spec.portOffset` değerini uygular ve
meta veri okuyucular ile sıradan süreç sahiplerinin ertelenmiş worker'ları
yanlışlıkla başlatamaması için yaşam döngüsü kancalarını mühürler.

## Anti-pattern'ler {#anti-patterns}

- **RBAC olmadan herkese açık TCP düzlemi üzerinden durum değiştiren
  metotları çağırmak.** Operatör düzeyindeki metotlar uygulama durumunu
  değiştirir — bunları yalnızca uygun kimlik doğrulamanın arkasında dışa açın.
- **RPC üzerinden uzun süren çağrılar yapmak.** Bazı metotlar (dağıtım,
  yedek geri yükleme) dakikalarca sürebilir — uzun süre açık tutulan bir RPC
  yerine ateşle-ve-unut (fire-and-forget) kalıplarını (çalıştırmayı başlatın;
  durumu yoklayın) tercih edin.
- **Daemon'a kimliği doğrulanmamış telemetri göndermek.** Yönetilen worker'lar çoğaltma girdilerini giden kutularında (outbox) tutar. Teslimatı kayıtlı düğüm ve kalıcılık makbuzları aracılığıyla izleyin.
- **`OmnitronSync` servisini herkese açık bir API olarak değerlendirmek.** Bu
  servis, daemon'dan daemon'a iletişim altyapısıdır. Arayüz yapısı sürümler
  arasında bildirim yapılmaksızın değişebilir.

## Sürüm ve denetim servisleri {#release-and-audit-services}

`OmnitronRelease`; `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` ve
`deployments` metotlarını sağlar. Operatörler, bir derleme başlatmadan önce
istenen proje revizyonundaki test seçimini incelemek için `previewTests` metodunu
kullanabilir. Derleme yürütmesi ve yapıt durumu, dağıtım geçmişinden ayrıdır.
İş akışı için [Sürümler ve doğrulama](./releases.md) sayfasına bakın.

`OmnitronAudit`, her ikisi de yöneticilerle sınırlandırılmış `available` ve `list`
metotlarını sunar. Boş bir sonucu hiçbir işlemin gerçekleşmediğinin kanıtı
olarak yorumlamadan önce kullanılabilirliği kontrol edin. Denetim izi, kontrol
düzlemi değişikliklerini kimin talep ettiğini ve bunların sonuçlarını kaydeder.

## Konsol yönetimi ve SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. İşlemler, denetim ve iptal için [Konsol erişimi](./access.md) sayfasına bakın.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Sahiplik, ana bilgisayar doğrulaması ve sınırlı ikili G/Ç için [SSH çalışma alanı](./terminal.md) sayfasına bakın. Her iki servis de bir master üzerinde kayıtlıdır; uygulama kullanıcı yönetimi API'leri değildirler.

## Ek daemon servisi metotları {#additional-daemon-service-methods}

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
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | yönetici + canlı insan oturumu / güvenilir yerel CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | kimliği doğrulanmış ağ (mesh) servisi kimliği |

`OmnitronFiles`, yalnızca master'a özel yönetici API'sidir: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Her çağrı insan yetkisini yeniden doğrular; veri değişiklikleri ve içerik okumaları denetim amacı gerektirir.

`OmnitronFileNode.invoke` her düğümde çalışır ve v1 tiplenmiş dosya protokolünü yalnızca kimliği doğrulanmış kontrol düzlemi servis eşleri için kabul eder. İşletim sistemi erişimini, özel hazırlama (staging) alanını ve kalıcı yazma makbuzlarını uygular. Bir tarayıcı veya uygulama RPC vekili (proxy) değildir. Bkz. [Dosya çalışma alanı](./files.md).


`OmnitronProject` içindeki alıcı durdurma, devam ettirme, yönlendirme ve devretme işlemleri yalnızca kimliği doğrulanmış bir makine kimlik bilgisini kabul eder.
`stopStack` ve `resumeInstalledStack` bunları bir operatör adına koordine eder.
Düğümler bir etkiyi uygulamadan önce sahipliği ve kabulü doğrular. Kalıcı
makbuzları, bir aktarım kesintisinden sonra denetleyici tarafından kullanılabilir.

`OmnitronProject` ayrıca incelenmiş eklemeli PostgreSQL geçişlerini altı metot
aracılığıyla (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`) koordine eder; yazıcı
yalıtımını ve kalıcı sonuç sürekliliğini alıcının bağımsız yerel Unix soketi
servisi `OmnitronPreservedDataOwner`'a (`@omnitron-dev/omnitron/recovery-review`
içinden `serveMigrationDataOwner`) devreder. Ek olarak `OmnitronFlows`, Netron
(`daemon.inbox_changed`) üzerinden özel gelen kutusu okundu bilgilerini
senkronize etmek için `OmnitronAlerts.markNotificationsRead` ile birlikte
`markNotificationsRead` (ve `notifications` üzerinde `inboxFor`) metodunu
sunar. `OmnitronInfra` üzerindeki konteyner değişiklikleri, eski bir eylemin
yeniden oluşturulmuş bir konteyner üzerinde çalışamaması için
`ManagedContainerTarget` (`expectedContainerId`) kabul eder. Bkz.
[İncelenmiş eklemeli PostgreSQL geçişleri](./migrations.md#reviewed-additive-postgres-migrations).

## Ayrıca bakınız {#see-also}

- [Daemon](./daemon.md) — `OmnitronDaemon` servisi + kimlik doğrulama modeli
- [Mimari](./architecture.md) — bu servislerin nerede yer aldığı
- [CLI](./cli.md) — çoğu komut doğrudan buradaki bir metotla eşleşir
- [Konsol](./console.md) — web uygulaması aynı servisleri kullanır
