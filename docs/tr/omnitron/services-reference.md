---
sidebar_position: 6
id: "tr/omnitron/services-reference"
slug: "/tr/docs/omnitron/services-reference"
title: "Servisler referansı"
description: "Daemon tarafından sunulan tüm RPC servisleri — adlar, metotlar, roller."
locale: "tr"
canonicalId: "omnitron/services-reference"
canonicalSha256: "ecea13d294b35ed3"
---

# Servisler referansı {#services-reference}

Aşağıdaki [dizinlenmiş kaynak](../reference/api-index.mdx) için servis kimliğini (id) ve herkese açık metot sayısını inceleyin. Bir istemcinin hangi çağrıları yapabileceğini roller, aktarım kısıtlamaları ve etkin modüller belirler. Yerel bir yönetici ile kayıtlı bir eş (peer), bir akış aktarımını incelemek için farklı servisler kullanır. [Daemon kimlik doğrulaması](./daemon.md#auth-flow)

Bu sayfayı, örnek yolu ayrı olarak edindiğiniz Omni kaynak deposu kopyasıyla değiştirerek web sitesi deposu kök dizininden yeniden doğrulayın:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Bu kontrol, daemon'dan ve içe aktarılan Titan sağlık servisinden her bir servis sınıfını ve kendi `@Public` metotlarını okur, ardından bunları tabloyla karşılaştırır. Bkz.
[kaynak kodu edinme talimatları](../community/contributing.md#work-on-the-documentation).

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
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Viewer okumaları ve operator envanter değişiklikleri |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operatörler grafikleri önizler ve oda önerileri gönderir. Yöneticiler etkinleştirmeleri, teslimatları ve okundu bilgilerini yönetir. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Yönetici hazırlar, davet eder, iptal eder, teslim eder ve alıcı denetleyicinin alındısını kontrol eder. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Eş yoklaması ve alındısı için kayıtlı servis kimliği ve aktarım kabulü. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Viewer envanteri, operator konteyner kontrolü, kısıtlı ana bilgisayar ve ağ geçidi (gateway) işlemleri |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | günlük sorguları ve istatistikler için viewer, `readLocalLaunchLogs` için `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Viewer envanteri, operator paket (bundle) işlemleri, admin onarım, tatbikatlar ve sistem geçişleri |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Her işlem kendi kayıtlı kimliğini, imzasını veya seremoniye özgü kanıtını doğrular. [Sahip kurtarma](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + canlı insan oturumu / güvenilir yerel CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 88 | Viewer okumaları ve incelemeleri, operator başlatma/durdurma işlemleri, yönetici ise kayıtları, yerel ağ geçidi yeniden yüklemelerini, incelenmiş eklemeli PostgreSQL geçişlerini (migrations) ve makine kimlik bilgisi alıcı protokolünü yönetir |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Viewer envanteri, operator test önizlemesi, günlükler, derleme ve doğrulama (attestation), admin budama ve geçersiz kılmalar |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Özel yerel Unix soketi üzerinden örnek yöneticisi. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Operator oda işlemleri, tur kapsamlı araçlar ve yerel olarak bağlı bağdaştırıcılar. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Kontrol düzlemi okumaları, kısıtlı onarım ve yalnızca makinelere yönelik tatbikat işlemleri |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (okuma); operator/admin (veri alımı) |

Küme (cluster) katılımı denetleyicilerde (controllers), çalışanlarda (workers) ve bağımsız daemon'larda sunulur:

| Dosya | Servis kimliği (Netron) | Metotlar | Rol kapısı |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | kimliği doğrulanmış okumalar ve yönetici çekilmesi (step-down) |

Artı çekirdek denetleyici (supervisor):

| Dosya | Servis kimliği | Metotlar | Rol kapısı |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | karma — bkz. [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Daemon, rol korumalı metrik arayüzünü (facade) sunar ve Titan sağlık servisini içe aktarır:

| Dosya | Servis kimliği | Metotlar | Rol kapısı |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Viewer/kontrol düzlemi okumaları (`getStorageStatus` dahil); operator/kontrol düzlemi `flush`; admin `cleanup` ve `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | herkese açık `live` ve `ready`; 5 ayrıntılı metot kontrol düzlemi okuma erişimi gerektirir |

`OmnitronMetrics`, her metot için yetkilendirme gerektirir. Belirli bir daemon'ın kimliği doğrulanmamış bir bağlantıya hangi tanılama metotlarını açtığını kontrol etmek için `omnitron doctor` komutunu kullanın. Gözlemlenen erişim yüzeyini `auth.anonymous-surface` olarak raporlar.

## Adlandırma kuralı {#naming-convention}

Çoğu servis kimliği, sürüm soneki olmaksızın `Omnitron<Subsystem>` PascalCase biçimini kullanır. `Health@1.0.0` bu kuralın istisnasıdır ve yeniden adlandırılmayacaktır: bu kimlik, modülü içe aktaran her uygulama için `@omnitron-dev/titan-health` tarafından bildirilen Netron'un kendi sürümlü biçimidir; dolayısıyla değiştirilmesi Omnitron'un kontrolünde değildir. Sorgularken soneki dahil edin.

## `availableServices` neleri listeler {#what-availableservices-lists}

Bir `query_interface` çağrısı başarısız olduğunda, daemon sahip olduğu kimlikleri günlüğe kaydeder. Bu liste, bu sayfanın bir **üst kümesidir (superset)**: yönetilen uygulamalar kendi servislerini aynı Netron kayıt defterine kaydeder. Bir uygulama, daemon'ın kendi servislerinin yanına `TransformWorker` servisini kaydedebilir. Bu listede yer alan bir ad bir daemon servisinin kanıtı değildir ve bu sayfada bulunmaması da bir eksiklik olduğu anlamına gelmez.

Servisleri Netron'un standart arayüz mekanizması üzerinden sorgulayın:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI ve web uygulaması arka planda tam olarak bunu yapar. Tür tanımlı (typed) istemci arayüzleri `@omnitron-dev/omnitron/dto/services` alt yolundan yayımlanır (`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`, `IInfraService`); diğer servisler `queryInterface(serviceId)` aracılığıyla türsüz olarak sorgulanabilir.

## Servis bazında özet {#per-service-summary}

Her alt bölüm doğrudan çağırabileceğiniz metotları listeler. Tam parametre ve dönüş türleri için `src/services/<name>.rpc-service.ts` dosyasına ve içe aktardığı `src/shared/dto/` türlerine başvurun.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Operatör tarafından tanımlanan eşikler için uyarı kuralları ve teslimatı (metriğin bir değeri aşması, uygulamanın N kez çökmesi vb.).

| Metot | Etki |
| ------ | ------ |
| `getRules()` | Tüm uyarı kuralları |
| `createRule(...)` | Yeni bir kural tanımlar |
| `updateRule({id, expectedRevision?, ...})` | Bir kuralı yamalar (isteğe bağlı `expectedRevision` eşzamanlı düzenlemelere karşı koruma sağlar) |
| `deleteRule({id, expectedRevision?})` | Bir kuralı kaldırır (isteğe bağlı `expectedRevision` içeren `AlertRuleTarget`) |
| `getEvents({ruleId?, status?, limit?})` | Tetiklenen uyarı olayları |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Onaylandı (acknowledged) olarak işaretler |
| `getActiveAlerts({limit?, inboxFor?})` | Şu anda tetiklenmekte olan, çözülmemiş uyarılar (kullanıcı bazlı okunma durumunu yansıtmak için `inboxFor` geçin) |
| `markNotificationsRead({inboxFor, ids})` | Kullanıcı bazlı uyarı gelen kutusu okundu bilgilerini kalıcı olarak kaydeder (`viewer`+) |
| `getSummary()` | Toplu sayımlar (açık / onaylanmış / çözülmüş) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Kullanıcı kimlik doğrulaması, oturum yönetimi, JWT düzenleme.

| Metot | Etki |
| ------ | ------ |
| `signIn(credentials)` | Bir oturum başlatır; JWT + oturum kimliği döndürür |
| `validateToken({token})` | Bir JWT'yi doğrular; talepleri (claims) döndürür |
| `validateSession({sessionId})` | Bir oturum kimliğini doğrular |
| `refreshSession({sessionId})` | Oturum süresini yeniler |
| `signOut({sessionId})` | Oturumu sonlandırır |
| `getActiveSessions()` | Çağıranın kendi etkin oturumlarını listeler |
| `changePassword({oldPassword, newPassword})` | Self-servis parola değişikliği |

`signIn`, `validateToken`, `validateSession`, `refreshSession` ve `signOut` metotlarının tümü `allowAnonymous` olarak işaretlidir (oturum kimliği / belirteç kimlik bilgisinin kendisidir). `getActiveSessions` ve `changePassword` ise `@Public({ auth: true })` şeklindedir — kendi kimliği üzerinde işlem yapan, kimliği doğrulanmış herhangi bir çağıran tarafından kullanılabilir (yönetici kısıtlamasına tabi değildir).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Veritabanı yedekleme, geri yükleme, zamanlama.

| Metot | Etki |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Tek bir veritabanının tek seferlik yedeğini alır |
| `createArtifactBackup({project, stack, kind, bucket?})` | Bir yığının (stack) `storage-objects` (açıkça belirtilen bucket) veya `tor-keys` verisini yakalar |
| `createAllBackups(...)` | Kayıtlı tüm veritabanlarını yedekler |
| `createFullBackup(...)` | Veritabanı dışı durumları da içeren tam yedek |
| `listBackups({database?})` | Mevcut yedekleri listeler |
| `restoreBackup({backupId, operationId?})` | Bir yedekten geri yükler |
| `deleteBackup({backupId})` | Bir yedek dosyasını siler |
| `setSchedule({database, cron})` | Yinelenen yedeklemeleri yapılandırır |
| `getSchedule({database})` | Geçerli zamanlamayı okur |
| `listSchedules()` | Yapılandırılmış tüm zamanlamalar |
| `getBackupStatus()` | Etkin veritabanı aktarım bütçesi, zamanlama sonuçları, sonraki çalıştırmalar ve yığın kapsamı |
| `removeSchedule({database})` | Bir zamanlamayı kaldırır |
| `listOperations()` | İncelenmiş bilinmeyen yedekler dahil, bekleyen yedekleme ve geri yükleme alındıları |
| `getOperation({id})` | Saklanan bir işlem alındısını okur, yoksa `null` döndürür |
| `cancelOperation({id, revision})` | İncelenen tam işlem revizyonunun iptalini ister |
| `reconcileOperation({id, revision})` | Arka uç sahipliği kaybolduktan sonra saklanan yürütme kanıtlarını inceler; etkiyi asla yeniden oynatmaz |
| `acknowledgeUnknownBackup({id, revision, reason})` | Bilinmeyen sonucu ve geri yükleme kısıtlamasını korurken yeni bir yedeklemeye izin verme yönündeki yönetici kararını kaydeder; 0.4.13 sürümünden itibaren kullanılabilir |

`omnitron backup` komutları tarafından yönlendirilir. Okuma işlemleri (`listBackups`, `getSchedule`, `listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) `viewer` rolüne tabidir; her değişiklik işlemi `admin` gerektirir.

Bir işlem kimliği (operation ID) tek bir denemeyi tanımlar; bunu yeniden kullanmak yedeklemeyi veya geri yüklemeyi tekrar yürütmez. İptal veya mutabakat (reconciliation) öncesinde en son alındıyı okuyun: değişmiş bir revizyon reddedilir. Tamamlanma doğrulanmamışken iptal işlemi `cancelling` veya `unknown` döndürebilir ve geri yükleme tarafından halihazırda uygulanmış veritabanı yazma işlemlerini geri almaz. Mutabakat, kaydedilmiş yürütme kaynağını gözlemler; eksik bir süreçten başarı çıkarımı yapamaz veya doğrulanmamış bir işlemi yeniden oynatamaz. Yönetici incelemesi, kimliği doğrulanmış aktörü ve tam revizyonu kaydeder; bir arşivi onaylamaz veya bir yürütücüyü durdurmaz. Çevrimiçi/çevrimdışı kabul ve uyumlu çalışma zamanı gereksinimi için [bilinmeyen yedek incelemesi](./cli.md#backup-unknown-review) bölümüne bakın.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Eski uygulama bazlı işlem kayıtlarına uyumluluk erişimi.

| Metot | Etki |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Reddeder: sürüm/yığın dağıtım iş akışını kullanın |
| `rollback({app, deployedBy?})` | Herhangi bir değişiklik yapılmadan önce reddeder; yığın iş akışı üzerinden önceki sürümü seçin |
| `getHistory({app?, limit?})` | Korunan eski işlem kayıtları; etiketler artifakt kanıtı değildir |
| `listDeployableApps()` | Boş liste: uygulama bazlı artifakt yürütücüsü kurulu değil |

Geçmiş strateji etiketleri, uygulanmış bir kullanıma sunumun (rollout) kanıtı olarak değil, kaydedilmiş istekler olarak saklanır.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Docker ve SSH genelinde Omnitron tarafından yönetilen hedeflerin keşfi.

| Metot | Etki |
| ------ | ------ |
| `discoverContainers()` | Yerel Docker'ı tarar |
| `discoverNodes({hosts})` | Verilen sunucuları SSH ile tarar |
| `scanAll()` | Birleşik tarama |

`omnitron discover` tarafından kullanılır.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Netron üzerinde süreçler arası olay veri yolu. Web uygulaması canlı arayüz güncellemeleri için buraya abone olur.

| Metot | Etki |
| ------ | ------ |
| `subscribe({channels, ...})` | Bir abone kaydeder; `subscriberId` döndürür |
| `unsubscribe()` | Çağıran bağlantıya ait aboneliği sonlandırır |
| `getStats()` | Abone sayısı |

Üç metot da izleyicilere (`viewer`) açıktır. Yayınlama işlemi daemon'a özgü içsel bir süreçtir.

Tiplendirilmiş kanal sabitleri ve olay yükleri `@omnitron-dev/omnitron/dto/events` modülünden dışa aktarılır (`APP_EVENTS`, `INFRA_EVENTS`, `ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`, `NODE_EVENTS`, `DAEMON_EVENTS` — `'daemon.inbox_changed'` değerine sahip `DAEMON_EVENTS.INBOX_CHANGED` dahil — `ALL_EVENT_CHANNELS`, `'omnitron:event'` değerine sahip `DAEMON_EVENT_TASK` ile `DaemonEvent<T>` ve `EventChannel` tipleri):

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

| Metot | Etki |
| ------ | ------ |
| `listNodes()` | Kayıtlı tüm düğümler |
| `getNode({nodeId})` | Tek bir düğümü inceler |
| `getSummary()` | Toplu sağlık durumu / sayılar |
| `registerNode(registration)` | Filoya bir düğüm ekler |
| `removeNode({nodeId})` | Kaldırır |
| `setRole({nodeId, role})` | Bir düğümü yükseltir / düşürür |
| `drainNode({nodeId})` | İş yüklerini bir düğümden boşaltır |

Okuma işlemleri (`listNodes`, `getNode`, `getSummary`) `viewer` yetkisi gerektirir; değişiklik işlemleri (`registerNode`, `removeNode`, `setRole`, `drainNode`) ise `operator` yetkisine tabidir. Zamanlayıcı, yerel canlılık durumunu kendi kaydına işler.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Aktif sağlık yoklamaları — isteğe bağlı olarak HTTP / TCP / DB kontrollerini çalıştırır.

| Metot | Etki |
| ------ | ------ |
| `checkApp({appName, port?})` | Tek bir uygulamayı yoklar |
| `checkApps()` | Her uygulamayı yoklar |
| `checkInfrastructure()` | Postgres / Redis vb. bileşenleri yoklar |
| `checkAll()` | Tam platform sağlık raporu |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Sağlanan altyapı envanteri, konteyner kontrolü ve sunucu sahipliğinde ingress yönetimi.

| Metot | Etki |
| ------ | ------ |
| `getState()` | Tam altyapı durumu (konteynerler, ortam değişkenleri, ağlar) |
| `listContainers()` | Yönetilen tüm konteynerler |
| `getConnectionInfo({service})` | Mantıksal bir servis için çözümlenmiş sunucu / port / kimlik bilgileri |
| `getContainerLogs({container, tail?})` | Bir konteynerin son günlüklerini okur |
| `startContainer({container, expectedContainerId?})` | Yönetilen bir konteyneri başlatır (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Yönetilen bir konteyneri durdurur (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Yönetilen bir konteyneri kaldırır (`ManagedContainerTarget`) |
| `reviewStack` | Mevcut bir yığın altyapısını uzlaştırmadan koruma amacıyla inceler |
| `provisionStack` / `inspectHostServices` | Yürütülen sunucu üzerindeki altyapıyı uzlaştırır veya inceler |
| `observeHostStartup` | Komut satırlarını, günlükleri veya kimlik bilgilerini okumadan seçili sunucu birimlerini yoklar |
| `selectGatewayModule` | Alıcı durdurma aşamasında korunan bir ağ geçidinde incelenen Lua modülünü doğrular ve seçer |
| `configureHostIngress` / `getHostIngress` | Ingress sahipliğini yapılandırır veya yapılandırılmış/gözlemlenen durumu okur |
| `checkHostIngress` / `validateHostIngress` | Önerilen değişikliği inceler ve yayınlama girdilerini doğrular |
| `applyHostIngress` / `removeHostIngress` | Nesil (generation) kontrolleriyle bir sahibin ingress yapılandırmasını yayınlar veya kaldırır |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Beklenen nesli kullanarak bir sahibi geri yükler veya devralmayı geri alır |
| `recoverHostIngress` | Kesintiye uğramış bir ingress yayınını kurtarır |

İzleyiciler (`viewer`) envanteri ve günlükleri okuyabilir. Konteynerleri başlatmak, durdurmak ve kaldırmak için operatör veya yönetici yetkisi gerekir. Bağlantı ayrıntıları, altyapı sağlama, sunucu incelemesi ve ağ geçidi seçimi; operatörlere, yöneticilere ve kimliği doğrulanmış makinelere açıktır. Ingress yapılandırması, devralma geri alımı ve kurtarma işlemleri `admin` veya `service_role` gerektirir. Bir servis kimlik bilgisi yalnızca kendisini kabul eden metotlara erişim sağlar.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes entegrasyonu.

| Metot | Etki |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Pod'ları listeler |
| `getPod({name, namespace?})` | Tek pod |
| `deletePod({name, namespace?})` | Pod'u siler |
| `getPodLogs({name, namespace?, tail?})` | Son günlükleri okur |
| `listDeployments({namespace?})` | Deployment'ları listeler |
| `scaleDeployment({name, replicas, namespace?})` | Ölçeklendirir |
| `restartDeployment({name, namespace?})` | Sıralı yeniden başlatma (rolling restart) |
| `listServices({namespace?})` | Servisleri listeler |
| `execInPod({pod, command, namespace?})` | Pod içinde komut çalıştırır |

`omnitron k8s ...` tarafından yönlendirilir. Her metot `admin` gerektirir.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Günlük sorgulama + akış.

| Metot | Etki |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Günlükleri filtreler |
| `getLogStats()` | Uygulama bazlı günlük boyutu + rotasyon istatistikleri |
| `getIngestionStats()` | Alınan / düşürülen toplamlar ve tampon derinliği |
| `streamLogs({app?, level?, search?, tail?, since?})` | En eskiden yeniye doğru son `tail` kaydı (varsayılan 100) |
| `readLocalLaunchLogs({app, ...})` | Yerel stdout/stderr başlatma dosyalarını okur (`service_role`) |

`omnitron logs`, `queryLogs` veya `streamLogs` metotlarını çağırır. Tam metin filtresinin `grep` değil `search` olduğuna ve `streamLogs` metodunun bir yoklama (poll) olduğuna dikkat edin — şu ana kadar olan bir sayfa döndürür, açık bir abonelik tutmaz.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Kayıtlı bir makineyi kontrol etmek, sağlık geçmişini incelemek veya yazılımını yönetmek için `OmnitronNodes` kullanın. İşlem sırası için [Linux dağıtımı ve kurtarma](./cluster.md#linux-system-delivery) bölümüne bakın.

| Metot kategorisi | Metotlar |
| --------------- | ------- |
| Envanter | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Kontroller | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Geçmiş | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Çeşitli | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Uzak daemon | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Ağ örgüsü (mesh) ve telemetri | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Geçmiş onarımı (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Paket (bundle) işlemleri | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Uyarı teslimat tatbikatı](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Pasif aşama kurtarma | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Sistem dağıtımı ve etkinleştirme | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Yükseltmeler | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Yönetilen arka uç dağıtımı | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Web uygulamasının yeşil/sarı/kırmızı erişilebilirlik çubuklarını çizmek için kullandığı uptime çubuğu mekanizmasını içerir.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Console, CLI ve yerel MCP tarafından paylaşılan Xec ve kabuk otomasyonu. Omnitron 0.4.13 sürümünden itibaren `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` ve çağıran tarafından üretilen kararlı çalıştırma kimlikleri tek bir dayanıklı yürütme sözleşmesini paylaşır. Tüm metotlar `admin` gerektirir; insan oturumu servis sınırında yeniden doğrulanır. Değişiklikler yürürlüğe girmeden önce bir denetim niyeti (audit intent) kaydetmelidir.

| Metot | Etki |
| ------ | ------ |
| `createPipeline(definition)` | Bir işlem hattı (pipeline) tanımlar |
| `updatePipeline({id, definition, expectedRevision})` | İncelenen tanımı kimliğini ve çalıştırma geçmişini koruyarak koşullu olarak değiştirir |
| `getPipeline({id})` | Tek bir işlem hattını, revizyonunu ve koşullu güncelleme yeteneğini okur |
| `listPipelines()` | Kayıtlı tüm tanımları listeler |
| `listWorkspace({project, stack?, limit?})` | Seçilen çalışma alanı için tanımları ve geçmiş çalıştırma özetlerini döndürür. Tanımlar güncel hedeflerini, çalıştırmalar ise kabul sırasında kaydedilen hedefleri kullanır. |
| `deletePipeline({id})` | Bir işlem hattını kaldırır |
| `prepareRun({runId, id, expectedRevision, params?})` | Kararlı bir isteği yürütmeden kalıcı olarak kaydeder |
| `startRun({runId, expectedDigest, params?})` | İncelenen isteği bir kez sahiplenir veya mevcut makbuzunu kurtarır |
| `resumeRun({runId, expectedDigest, params?})` | Tamamlanan işi koruyarak ve belirsiz etkileri engelleyerek incelenen kontrol noktasından devam eder |
| `reconcileRun({runId})` | Dağıtım yapmadan uzak başlatma makbuzlarını inceler; hedef yakınsamasını veya bilinmeyen sonucu korur |
| `executePipeline({runId, id, expectedRevision, params?})` | Aynı kararlı çalıştırma kimliği sözleşmesi üzerinden hazırlar ve başlatır |
| `cancelRun({runId})` | İptal ister ve sahip olunan yürütmeyi bekler |
| `getRunStatus({runId})` | Adım başına sınırlı çıktı ve tanılama bilgileriyle tek bir çalıştırma |
| `listRuns({pipelineId?, limit?})` | Sınırlı geçmiş özetleri; adım çıktısını ve parametreleri hariç tutar |
| `inspectPhysicalRestore({project, stack, ...})` | Fiziksel bir PostgreSQL geri yükleme provasını ve kaydedilen kanıtlarını inceler |

Yürütme sınırları, revizyon incelemesi, iptal ve hata kurtarma için [Xec otomasyonu](./automation.md) bölümüne bakın. Bir `kind: "release"` adımı bir `PipelineReleaseTarget` taşır: kayıtlı proje, yığın, uygulama, üretici artifakt kimliği ve pakete göre derlenmiş giriş noktası. Doğrulanmış yerleşik sahip (resident owner) çalıştırılabilir dosyayı sağlar. Deneme bazlı `PipelineReleaseExecution` kayıtları, gözlemlenen kurulum ve sahip kanıtlarını kaydedilen tanımdan ayrı tutar. Bkz. [sabitlenmiş sürüm adımları](./automation.md#execute-a-pinned-release). Bir alt süreç, güvenilmeyen ajan kodu için bir yalıtım ortamı (sandbox) değildir.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` yalnızca yöneticiye (`admin`) açıktır: bootstrap bildirimlerini sınırlı alt süreçlerde yakalar ve son başarılı anlık görüntüyü kalıcı olarak kaydeder. `refreshed` değerini ve uygulama başına `failures` bilgilerini döndürür; hata durumunda önceki meta verileri korur. Görüntüleyici (`viewer`) rollü `getTopology` ve `getTopologyWorkspace` yöntemleri, bootstrap kodunu içe aktarmadan bildirim kaynağını, yakalama zamanını ve kapsama uyarılarını raporlar. Bkz. [bildirim kapsamı](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` açık bir görüntüleyici (`viewer`) işlemidir. Saklanan arşiv karma değerlerini ve bayt sayılarını sürüm kataloğuyla karşılaştırır, değiştirilmiş kurulu giriş noktalarını ve framework derleme meta verilerini raporlar ve hiçbir zaman başlatma alındısı oluşturmaz. Düğüm tarafındaki karşılığı olan `OmnitronDaemon.inspectInstalledArtifacts({ names })`, kurallı sahip envanter anahtarlarını kabul eder ve insan okuyucuların yanı sıra kimliği doğrulanmış küme servis kimliklerine de izin verir. Her ikisi de salt okunurdur, sınırlıdır ve durum yoklamasında yer almaz. Bkz. [sürüm kanıtı](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` bir görüntüleyici (`viewer`) işlemidir. Provizyon yapmadan veya uygulama bootstrap'larını içe aktarmadan zaman damgalı ön koşul kontrollerini, planlanan değişiklikleri ve açıkça doğrulanmamış kapsamı döndürür. İçe aktarılan yapılandırma adları, Start ile aynı çalışma zamanı kapsamına çözümlenir; rapor, genel proje ve yığın adlarını korur. Eşzamanlı okuyucular devam eden tek bir incelemeyi paylaşır. Bkz. [başlatma öncesi hazırlık](./console.md#stacks).

Proje ve yığın kayıt defteri; sürüm kontrollerini, hesap işlemlerini, altyapı sahipliğini ve düğüm bazlı yaşam döngüsü alındılarını sunar.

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
| Geçiş ve kurtarma | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Dağıtım | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
yalnızca yöneticiye (`admin`) açıktır. `review` olmadan, bağlanmış çalışma kopyası ve korunan kapsayıcıya karşı iki farklı 40 karakterlik Git commit'i arasındaki tek bir `lua/*.lua` değişikliği için yerel çalışma ağacı ağ geçidi yeniden yüklemesini önizler (`operation: 'reload'` veya `'adopt'`). `retainedStop` parametresinin (devre dışı bırakılmış bir yerel yığında tamamlanmış mevcut `--keep-infrastructure` durdurma işleminin küçük harfli v4 UUID'si) geçilmesi, uygulamaları başlatmadan soğuk bir çalışma kopyası ağ geçidini gözden geçirir (`savedStart: null`, `launch: 'separate-review-required'`). Döndürülen 64 karakterlik SHA-256 `review` özetinin geçilmesi bu kesin geçişi uygular ve yerel yolları, dosya içeriklerini veya worker gözlemlerini kaydetmeden `project.infrastructure.reload-gateway` olayını (mevcut olduğunda `retainedStop` dahil) denetler.

`reviewGatewayPreparation` ve `retryPublishedApplications` (her ikisi de yalnızca yöneticiye açıktır) reddedilen bir doğrudan ağ geçidi yüklemesinin ardından gözden geçirilmiş kurtarmayı koordine eder. `reviewGatewayPreparation`, bir ana makine kiralaması altında her iki kurulu uygulama ağacını, doğrudan seçiciyi, hizmet veren nesli ve reddetme kanıtını doğrulayarak `{ gatewayReview }` döndürür. `gatewayReview` değerinin `retryPublishedApplications` yöntemine geçirilmesi, uygulamaları yeniden kurmadan, seçiciyi değiştirmeden veya ağ geçidini yeniden yüklemeden tek bir salt statik yeniden deneme gerçekleştirir.

`updateProject({ name, path })` proje adını, kayıt geçmişini, etkin yığın ayarlarını ve çalışma alanı ad alanını koruyarak kayıtlı konumu değiştirir. Dizin taban adı bir yeniden adlandırma isteği değildir. Bir projeyi başka bir sürüm dizinine taşımadan önce çalışan/başlatılan yığınları durdurun. Yapılandırma bir sonraki başlatmada yeni yoldan yeniden yüklenir. Reddedilen bir yol kaydı değiştirmeden bırakır. Güncellemeler için değişmez bir sürüm dizini kullanın; aksi takdirde değişebilir bir `current` sembolik bağlantısı süreç tanımları ile kurulu paket kimliklerinin uyuşmamasına neden olabilir.

Roller: tüm okuma işlemleri (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) `viewer` rolü gerektirir; `startStack`, `stopStack` ve `resumeInstalledStack` `operator` rolü; proje CRUD (`addProject`, `updateProject`, `removeProject`) ve yığın CRUD (`createStack`, `deleteStack`) işlemleri ise `admin` rolü gerektirir. Hedef mutasyonları (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) da `admin` gerektirir. Bunlar yürütülebilir dağıtım yapılandırmasını değil, hedef niyeti kalıcı olarak saklar. Bkz. [çalışma alanı sözleşmesi](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` ve `stopStack({ project, stack, review?, keepInfrastructure? })` aynı katı boolean modunu paylaşır. Atlandığında veya `false` olduğunda uygulamalar durduktan sonra yığının kapsayıcılarını kaldırır; `true` olduğunda ise kapsayıcıları ve sahipliklerini korur. Dizeler, sayılar ve `null` geçersizdir. Mod, inceleme özetinin, düğüm planının ve imzalı küme izninin bir parçasıdır; değiştirilmesi incelemeyi geçersiz kılar. Onaylanmış bir koruma alındısı `keepInfrastructure: true`, `keptContainers` ve boş bir `removedContainers` listesi kaydeder. Genel `stopOperation.keepInfrastructure` alanı, seçilen modu sayfa ve arka uç yeniden yüklemeleri boyunca taşır. Koruma, sürüm seçimini muhafaza eder ancak tıpkı tam bir durdurma gibi otomatik uygulama başlatmayı devre dışı bırakır. Yalnızca yöneticiye özel bir yürütme yolu eklemez veya bir görüntüleyiciye değişiklik yapma izni vermez.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Şifrelenmiş gizli veri CRUD işlemleri.

| Yöntem | Etkisi |
| ------ | ------ |
| `get({key})` | Şifresini çöz ve bir tanesini oku |
| `set({key, value})` | Şifrele ve sakla |
| `delete({key})` | Kaldır |
| `list()` | Anahtarları listele (değerler gizli) |
| `generate({key, bytes?, encoding?})` | Düz metnini döndürmeden rastgele bir gizli veri oluştur ve sakla |
| `copy({from, to})` | Düz metnini açığa çıkarmadan bir gizli veriyi kasa anahtarları arasında kopyala |

Her zaman `admin` rolüyle kısıtlıdır.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Daemon'lar arası durum senkronizasyonu (küme modunda servisler arası kullanılır).

| Yöntem | Etkisi |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Bekleyen senkronizasyon verilerini çek |
| `issueAlertDrill()` | Kimliği doğrulanmış denetleyici için worker üzerinde işaretli bir test olayı kuyruğa al |
| `inspectAlertDrill(ticket)` | Orijinal bilet için worker kanıtını oku. Her iki tatbikat yöntemi de `service_role` gerektirir. |
| `ackDrained({ids})` | Çağıranın kalıcı olarak aldığı verileri onayla |
| `getSyncStatus()` | Geçerli senkronizasyon durumu |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Saklanan geçmiş metriklerin sınırlı bir sayfasını oku; yönetici veya servis kimliği |
| `acknowledgeReconciliation({proofs})` | Saklanan kanıtları yüke bağlı veritabanı kanıtlarına göre uzlaştır (yalnızca servis kimliği) |

`drainBuffer` ve `readUnverifiedMetrics` yöneticileri ve kimliği doğrulanmış makineleri kabul eder. Yalnızca `service_role` boşaltılmış bir yığını onaylayabilir veya geçmiş kanıtları uzlaştırabilir. Yöneticiler kayıtları denetleyici üzerindeki `OmnitronNodes.reconcileNodeMetrics` aracılığıyla inceler ve onarır. Varsayılan davranış incelemedir. Onarım için `restore: true` geçin. Denetleyici her yığını kimliği doğrulanmış düğüm bağlantısına bağlar. Tüm Console okuma rolleri ve kimliği doğrulanmış makine `getSyncStatus` yöntemini çağırabilir.

Üretim replikasyonu, her slave düğümden `drainBuffer` yığınlarını çekmek için master düğümün kimliği doğrulanmış ağ bağlantısını kullanır. Master, `ackDrained` yöntemini çağırmadan önce bir yığını işler; bekleyen girdiler onaylanana kadar yeniden deneme için kullanılabilir kalır. Reddedilen girdiler beklemede kalır. Kalıcı olarak atılan girdiler hata olarak günlüğe kaydedilir ve açıkça onaylanır.

Replikasyonu teşhis ederken bekleyen girdileri, son onayı, düğüm erişilebilirliğini ve ağ günlüklerini inceleyin. Kullanılamayan bir okuma boş bir birikim değil, bilinmeyen bir durumdur.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Ana makine envanteri.

| Yöntem | Etkisi |
| ------ | ------ |
| `getSnapshot({ fresh? }?)` | Ana makine CPU, bellek, bağlama noktaları, harici arayüzler, kapsayıcılar ve çalışan daemon. Önbelleğe alınmış anlık görüntü eskidikçe yeni bir okuma, paylaşılan tek bir toplama işleminin tamamlanmasını bekler. |

Web uygulaması bunu ana makine bilgisi kartı için kullanır.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Metot | Rol | Etki |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Master üzerindeki yetkili okuyucular ve makine eşleri için aktarım (relay) istatistikleri |
| `previewReset({ scope })` | `admin` | Etkilenen tablo boyutlarını önizler (`TelemetryResetPreview`) ve 2 dakika geçerli tek kullanımlık bir inceleme UUID'si oluşturur |
| `resetHistory({ scope, review })` | `admin` | Bağlı incelemeyi doğrular, seçili tabloları boşaltır (`truncate`) ve `telemetry.reset` denetim makbuzunu tek bir işlemde (transaction) işler (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Kaybolan bir onay yanıtının ardından işlenmiş `TelemetryResetResult` sonucunu (veya `null`) arar |

İşçiler (worker), günlük ve metrik replikasyonu için kimliği doğrulanmış `OmnitronSync` protokolünü kullanır; bir denetleyici (controller) işlenen veriyi onaylar (bkz. [replikasyon kanıtı](./cluster.md)).

Sıfırlama işlemleri, denetim depolaması etkinleştirilmiş bir PostgreSQL denetleyicisi gerektirir (işçiler/slave düğümler ve yalnızca SQLite kullanan daemon'lar bunları reddeder). Her inceleme; çağıranın `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) ve veritabanı/tablo kimliğine (`oid` ve `pg_relation_filenode`) bağlanır, 120 saniye sonra sona erer ve veritabanı yürütmesi başlamadan önce tüketilir.

Paylaşılan DTO'lar ve çalışma zamanı tür koruyucuları (type guard) `@omnitron-dev/omnitron/dto/services` paketinden dışa aktarılır: `ITelemetryResetService`, `TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`, `TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`, `isTelemetryReview`, `isTelemetryResetPreview` ve `isTelemetryResetResult`. Bkz. [`omnitron telemetry reset`](./cli.md#telemetry-reset) ve [Telemetri geçmişini sıfırlama](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Denetleyiciler, işçiler ve bağımsız daemon'lar katılımlarını bildirir. Kayıtlı bir denetleyici ek olarak PostgreSQL kira (lease) bilgisini de bildirir.

| Metot | Etki |
| --- | --- |
| `getClusterState()` | Yetki, neden, kalıcı dönem (epoch), kira tazeliği, gözlemlenen lider ve eş sayısı |
| `stepDown()` | Yerel olarak yetkiyi düşürür ve bu denetleyicinin dönemini serbest bırakır |
| `isLeader()` | Bu düğümün onaylanmış taze bir kiraya sahip olup olmadığı |

Tüm okumalar `viewer`/`operator`/`admin` veya bir kontrol düzlemi servis kimliği gerektirir. Yetki düşürme (`stepDown`) bir yönetici (`admin`) gerektirir. Eski anonim oylama ve kalp atışı (heartbeat) metotları kaldırılmıştır. Bir kira gözlemi uzak etkiler için bir çit (fence) değildir; bkz. [küme koordinasyonu](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Dağıtık iz (trace) alımı + sorgulama.

| Metot | Etki |
| ------ | ------ |
| `ingestSpan(span)` | Tek bir span gönderir |
| `ingestBatch({spans})` | Birden fazla span gönderir |
| `getTrace({traceId})` | Tek bir iz getirir |
| `queryTraces(filter)` | Servis / işlem / süre / etiketler / zaman aralığına göre filtreler |
| `getServiceMap()` | Türetilmiş servis çağrı topolojisi |

## Yetkilendirme rolleri özeti {#auth-role-recap}

| Rol         | Üyeler                             | Tipik yetki |
| ----------- | ---------------------------------- | ----------- |
| `viewer`    | `viewer`, `operator`, `admin`      | Salt okunur inceleme |
| `operator`  | `operator`, `admin`                | Yaşam döngüsü + ölçeklendirme |
| `admin`     | Yalnızca `admin`                   | Serbest yürütme, otomasyon, SSH, kapatma, gizli anahtarlar, rol değişiklikleri |
| anonim      | soket erişimi olan herkes          | `ping` ve herkese açık oturum açma/oturum uç noktaları |

Aynı servis üzerindeki metotlar farklı roller gerektirebilir:
- `OmnitronAuth.signIn` anonimdir;
  `OmnitronAuth.getActiveSessions` herhangi bir kimliği doğrulanmış çağıran gerektirir (`@Public({ auth: true })`) ve yalnızca çağıranın kendi kimliği üzerinde çalışır — yönetici (`admin`) kısıtlamasına tabi değildir.
- `OmnitronProject.listProjects` `viewer`, `OmnitronProject.startStack` `operator`, `OmnitronProject.deleteStack` ise `admin` rolü gerektirir.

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

Aynı kod, URL'yi değiştirerek (`tcp://server:9700`) uzak bir daemon'a karşı da çalışır. `@omnitron-dev/omnitron/dto/services` ayrıca belirsiz taşıma kaybını onaylanmış RPC reddinden ayıran `isLostRpcAcknowledgement`, `LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`, `defaultProjectStarterNeeds`, `isProjectStarterNeeds` ve `projectStarterOptions` gibi paylaşılan kontrol düzlemi yardımcılarını da dışa aktarır.

### Yalnızca istek tabanlı önyükleme bildirimleri — `defineRequestOnly` {#define-request-only}

Mühürlenmiş bir önyükleme yapısının (bootstrap artifact), yan etkili arka plan görevlerini açık doğrulamaya kadar ertelerken kaydırılmış bir port ofseti üzerinde istekleri kabul etmesi gerektiğinde, tanımını `@omnitron-dev/omnitron` içinden `defineRequestOnly(input, spec)` (`RequestOnlyDefinition`, `RequestOnlySpec`) ile dışa aktarın. Bu yardımcı; dinleyici portu veya açık topolojisi olmayan yalnızca arka plan modüllerini filtreler, `spec.portOffset` değerini uygular ve meta veri okuyucularının veya sıradan süreç sahiplerinin ertelenmiş işçileri yanlışlıkla başlatamaması için yaşam döngüsü kancalarını (hook) mühürler.

## Kaçınılması gereken yaklaşımlar {#anti-patterns}

- **Herkese açık TCP düzleminde RBAC olmadan durum değiştiren metotları çağırmak.** `operator` düzeyindeki metotlar uygulama durumunu değiştirir — yalnızca uygun kimlik doğrulamanın arkasında kullanıma açın.
- **RPC üzerinde uzun süren çağrılar yapmak.** Bazı metotlar (dağıtım, yedekten geri yükleme) dakikalarca sürebilir — uzun süre açık tutulan bir RPC yerine başlat-ve-unut (fire-and-forget) kalıplarını (çalıştırmayı başlatın; durumu yoklayın) tercih edin.
- **Daemon'a kimliği doğrulanmamış telemetri göndermek.** Yönetilen işçiler replikasyon kayıtlarını giden kutularında (outbox) tutar. Teslimatı kayıtlı düğüm ve kalıcılık makbuzları üzerinden izleyin.
- **`OmnitronSync` servisini herkese açık bir API gibi ele almak.** Bu, daemon'lar arası dahili bir iletişim mekanizmasıdır. Yapısı sürümler arasında bildirim yapılmaksızın değişebilir.

## Sürüm ve denetim servisleri {#release-and-audit-services}

`OmnitronRelease` şu metotları sağlar: `preflight`, `list`, `get`, `getLog`, `builds`, `getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` ve `deployments`. Operatörler, bir derleme başlatmadan önce istenen proje revizyonundaki test seçimini incelemek için `previewTests` metodunu kullanabilir. Derleme yürütmesi ve yapı (artifact) durumu dağıtım geçmişinden ayrıdır. İş akışı için bkz. [Sürümler ve doğrulama](./releases.md).

`OmnitronAudit`, her ikisi de yöneticilere (`admin`) kısıtlanmış olan `available` ve `list` metotlarını sunar. Boş bir sonucu hiçbir işlemin gerçekleşmediğinin kanıtı olarak yorumlamadan önce kullanılabilirliği (`available`) kontrol edin. Denetim izi (audit trail), kontrol düzlemi değişikliklerini kimin talep ettiğini ve sonuçlarını kaydeder.

## Console yönetimi ve SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. İşlemler (transaction), denetim ve oturum iptali için bkz. [Console erişimi](./access.md).

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Sahiplik, sunucu doğrulaması ve sınırlı ikili (binary) G/Ç için bkz. [SSH çalışma alanı](./terminal.md). Her iki servis de master üzerinde kayıtlıdır; uygulama kullanıcı yönetimi API'leri değildir.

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
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | `admin` + aktif insan oturumu / güvenilir yerel CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | kimliği doğrulanmış ağ (mesh) servis kimliği |

`OmnitronFiles`, yalnızca master üzerinde çalışan yönetici API'sidir: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Her çağrı insan yetkisini yeniden doğrular; değişiklikler ve içerik okumaları denetim amacı (audit intent) gerektirir.

`OmnitronFileNode.invoke` her düğümde çalışır ve v1 tiplenmiş dosya protokolünü yalnızca kimliği doğrulanmış kontrol düzlemi servis eşleri için kabul eder. İşletim sistemi erişimini, özel hazırlama alanını (private staging) ve kalıcı yazma makbuzlarını uygular. Bir tarayıcı veya uygulama RPC vekili (proxy) değildir. Bkz. [Dosya çalışma alanı](./files.md).


`OmnitronProject` içindeki alıcı durdurma, sürdürme, yönlendirme ve devretme (handoff) işlemleri yalnızca kimliği doğrulanmış bir makine kimlik bilgisini kabul eder. `stopStack` ve `resumeInstalledStack`, bir operatör adına bunları koordine eder. Düğümler bir etkiyi uygulamadan önce sahipliği ve kabulü doğrular. Kalıcı makbuzları, bir taşıma kesintisinden sonra denetleyici tarafından erişilebilir durumdadır.

`OmnitronProject` ayrıca altı metot aracılığıyla (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) incelenmiş eklemeli (additive) PostgreSQL geçişlerini koordine eder; yazıcı çitlemesini (writer fencing) ve kalıcı sonuç depolamasını alıcının bağımsız yerel Unix soketli `OmnitronPreservedDataOwner` servisine (`@omnitron-dev/omnitron/recovery-review` içinden `serveMigrationDataOwner`) devreder. `OmnitronFlows`, Netron üzerinden özel gelen kutusu okundu makbuzlarını (`daemon.inbox_changed`) senkronize etmek için `OmnitronAlerts.markNotificationsRead` yanında ek olarak `markNotificationsRead` (ve `notifications` üzerinde `inboxFor`) metodunu sunar. `OmnitronInfra` üzerindeki konteyner değişiklikleri, eski bir eylemin yeniden oluşturulmuş bir konteyner üzerinde işlem yapamaması için `ManagedContainerTarget` (`expectedContainerId`) kabul eder. Bkz. [İncelenmiş eklemeli PostgreSQL geçişleri](./migrations.md#reviewed-additive-postgres-migrations).

## Ayrıca bakınız {#see-also}

- [Daemon](./daemon.md) — `OmnitronDaemon` servisi + yetkilendirme modeli
- [Mimari](./architecture.md) — bu servislerin bulunduğu yer
- [CLI](./cli.md) — çoğu komut doğrudan buradaki bir metotla eşleşir
- [Console](./console.md) — web uygulaması aynı servisleri kullanır
