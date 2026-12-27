---
sidebar_position: 6
id: "tr/omnitron/services-reference"
slug: "/tr/docs/omnitron/services-reference"
title: "Servis referansı"
description: "Daemon tarafından sunulan tüm RPC servisleri — adlar, metotlar ve roller."
locale: "tr"
canonicalId: "omnitron/services-reference"
canonicalSha256: "9f3f638794cce52e"
---

# Servis referansı {#services-reference}

Aşağıdaki [dizinlenmiş kaynak](../reference/api-index.mdx) için servis kimliğini ve herkese açık metot sayısını inceleyin. Bir istemcinin hangi çağrıları yapabileceğini roller, aktarım kısıtlamaları ve etkin modüller belirler. Yerel bir yönetici ile kayıtlı bir eş (peer), bir akış aktarımını incelemek için farklı servisler kullanır. [Daemon kimlik doğrulaması](./daemon.md#auth-flow)

Örnek yolu ayrı olarak edindiğiniz Omni kaynak kod diziniyle değiştirerek bu sayfayı
web sitesi deposu kök dizininden yeniden doğrulayın:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Bu kontrol, daemon'dan ve içe aktarılan Titan sağlık servisinden her servis sınıfını ve kendi `@Public` metotlarını okur, ardından bunları tabloyla karşılaştırır. Bkz.
[kaynak kod edinme talimatları](../community/contributing.md#work-on-the-documentation).

## Hızlı dizin {#quick-index}

| Dosya | Servis kimliği (Netron) | Metotlar | Rol kapısı (tipik) |
| ----- | ----------------------- | -------- | ------------------- |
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
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Viewer envanteri, operator konteyner kontrolü, kısıtlı ana bilgisayar ve ağ geçidi eylemleri |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | günlük sorguları ve istatistikleri için viewer, `readLocalLaunchLogs` için `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Viewer envanteri, operator paket işlemleri, admin onarımı, tatbikatlar ve sistem geçişleri |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Her işlem kendi kayıtlı kimliğini, imzasını veya seremoniye özgü kanıtını doğrular. [Sahip kurtarma](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + canlı insan oturumu / güvenilir yerel CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 88 | Viewer okumaları ve incelemeleri, operator başlatma/durdurma işlemleri; yönetici kayıtları, yerel ağ geçidi yeniden yüklemelerini, incelenmiş eklemeli PostgreSQL geçişlerini ve makine kimlik bilgisi alıcı protokolünü yönetir |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Viewer envanteri, operator test önizlemesi, günlükler, derleme ve tasdik (attestation), admin budama ve geçersiz kılmalar |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Özel yerel Unix soketi üzerinden örnek yöneticisi. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Operator oda eylemleri, tur kapsamlı araçlar ve yerel olarak bağlı bağdaştırıcılar. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Kontrol düzlemi okumaları, kısıtlı onarım ve yalnızca makineye özel tatbikat işlemleri |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 1 | Kimliği doğrulanmış aktarıcı (relay) istatistikleri |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (okuma); operator/admin (veri alımı) |

Küme katılımı; denetleyiciler, çalışanlar (worker) ve tek başına daemon'lar üzerinde sunulur:

| Dosya | Servis kimliği (Netron) | Metotlar | Rol kapısı |
| ----- | ----------------------- | -------- | ---------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | kimliği doğrulanmış okumalar ve yöneticinin görevden çekilmesi (step-down) |

Artı çekirdek gözetmen (supervisor):

| Dosya | Servis kimliği | Metotlar | Rol kapısı |
| ----- | -------------- | -------- | ---------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | karma — bkz. [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Daemon, rol korumalı metrik cephesini (facade) sunar ve Titan sağlık servisini içe aktarır:

| Dosya | Servis kimliği | Metotlar | Rol kapısı |
| ----- | -------------- | -------- | ---------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Viewer/kontrol düzlemi okumaları (`getStorageStatus` dahil); operator/kontrol düzlemi `flush`; admin `cleanup` ve `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | herkese açık `live` ve `ready`, 5 ayrıntılı metot kontrol düzlemi okuma erişimi gerektirir |

`OmnitronMetrics` her metot için yetkilendirme gerektirir. Belirli bir daemon'ın kimliği doğrulanmamış bir bağlantıya hangi tanılama metotlarını açtığını kontrol etmek için `omnitron doctor` komutunu kullanın. Gözlemlenen açık yüzeyi `auth.anonymous-surface` olarak raporlar.

## Adlandırma kuralı {#naming-convention}

Çoğu servis kimliği, sürüm son eki olmadan `Omnitron<Subsystem>` PascalCase
biçimini kullanır. `Health@1.0.0` bunun istisnasıdır ve yeniden
adlandırılmayacaktır: bu kimlik, modülü içe aktaran her uygulama için
`@omnitron-dev/titan-health` tarafından bildirilen, Netron'un kendi sürümlenmiş
biçimidir; dolayısıyla bunu değiştirmek Omnitron'a ait değildir. Sorgularken
son eki dahil ederek sorgulayın.

## `availableServices` neleri listeler {#what-availableservices-lists}

Bir `query_interface` çağrısı başarısız olduğunda daemon, sahip olduğu
kimlikleri günlüğe kaydeder. Bu liste bu sayfanın bir **üst kümesidir**:
yönetilen uygulamalar kendi servislerini aynı Netron kayıt defterine
kaydeder. Bir uygulama, daemon'ın kendi servislerinin yanına `TransformWorker`
kaydı ekleyebilir. Bu listede yer alan bir ad, bunun bir daemon servisi
olduğunun kanıtı değildir; bu sayfada yer almaması da bir eksiklik olduğu
anlamına gelmez.

Servisleri Netron'un standart arayüz mekanizması üzerinden sorgulayın:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI ve web uygulaması perde arkasında tam olarak bunu yapar. Tipli istemci
arayüzleri `@omnitron-dev/omnitron/dto/services` alt yolundan yayımlanır
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); diğer servisler
`queryInterface(serviceId)` üzerinden tipsiz olarak sorgulanabilir.

## Servis bazlı özet {#per-service-summary}

Her alt bölüm doğrudan çağırabileceğiniz metotları listeler. Tam parametre
ve dönüş tipleri için `src/services/<name>.rpc-service.ts` dosyasına ve
içe aktardığı `src/shared/dto/` tiplerine başvurun.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Operatör tarafından tanımlanan eşikler (metriğin değeri aşması, uygulamanın
N kez çökmesi vb.) için uyarı kuralları ve teslimatı.

| Metot | Etki |
| ----- | ---- |
| `getRules()` | Tüm uyarı kuralları |
| `createRule(...)` | Yeni bir kural tanımlar |
| `updateRule({id, expectedRevision?, ...})` | Bir kuralı yamalar (isteğe bağlı `expectedRevision` eşzamanlı düzenlemelere karşı koruma sağlar) |
| `deleteRule({id, expectedRevision?})` | Bir kuralı kaldırır (isteğe bağlı `expectedRevision` ile `AlertRuleTarget`) |
| `getEvents({ruleId?, status?, limit?})` | Tetiklenmiş uyarı olayları |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Onaylandı (acknowledged) olarak işaretler |
| `getActiveAlerts({limit?, inboxFor?})` | Şu anda tetiklenen, çözülmemiş uyarılar (kullanıcı bazlı okundu durumunu yansıtmak için `inboxFor` geçin) |
| `markNotificationsRead({inboxFor, ids})` | Kullanıcı bazlı uyarı gelen kutusu okundu bilgilerini kalıcı olarak kaydeder (`viewer`+) |
| `getSummary()` | Toplu sayılar (açık / onaylandı / çözüldü) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Kullanıcı kimlik doğrulaması, oturum yönetimi, JWT üretimi.

| Metot | Etki |
| ----- | ---- |
| `signIn(credentials)` | Bir oturum başlatır; JWT + oturum kimliği döndürür |
| `validateToken({token})` | Bir JWT'yi doğrular; hak taleplerini (claims) döndürür |
| `validateSession({sessionId})` | Bir oturum kimliğini doğrular |
| `refreshSession({sessionId})` | Oturum geçerlilik süresini yeniler |
| `signOut({sessionId})` | Oturumu sonlandırır |
| `getActiveSessions()` | Çağıranın kendi etkin oturumlarını listeler |
| `changePassword({oldPassword, newPassword})` | Self-servis parola değişikliği |

`signIn`, `validateToken`, `validateSession`, `refreshSession` ve
`signOut` metotlarının tümü `allowAnonymous` kapsamındadır (oturum kimliği /
belirteç, kimlik bilgisinin kendisidir). `getActiveSessions` ve
`changePassword` ise `@Public({ auth: true })` ile işaretlenmiştir — kimliği
doğrulanmış herhangi bir çağıran, kendi kimliği üzerinde işlem yapar (admin
yetkisi gerektirmez).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Veritabanı yedekleme, geri yükleme, zamanlama.

| Metot | Etki |
| ----- | ---- |
| `createBackup({database, compress?, operationId?})` | Tek bir veritabanının tek seferlik yedeğini alır |
| `createArtifactBackup({project, stack, kind, bucket?})` | Bir yığının `storage-objects` (açık bucket) veya `tor-keys` verilerini yakalar |
| `createAllBackups(...)` | Kayıtlı tüm veritabanlarını yedekler |
| `createFullBackup(...)` | Veritabanı dışı durumlar dahil tam yedekleme alır |
| `listBackups({database?})` | Mevcut yedekleri listeler |
| `restoreBackup({backupId, operationId?})` | Bir yedekten geri yükler |
| `deleteBackup({backupId})` | Bir yedek dosyasını siler |
| `setSchedule({database, cron})` | Yinelenen yedeklemeleri yapılandırır |
| `getSchedule({database})` | Geçerli zamanlamayı okur |
| `listSchedules()` | Yapılandırılmış tüm zamanlamalar |
| `getBackupStatus()` | Etkin veritabanı aktarım bütçesi, zamanlama sonuçları, sonraki çalıştırmalar ve yığın kapsamı |
| `removeSchedule({database})` | Bir zamanlamayı kaldırır |
| `listOperations()` | İncelenen bilinmeyen yedeklemeler dahil bekleyen yedekleme ve geri yükleme alındıları |
| `getOperation({id})` | Saklanan bir işlem alındısını okur veya yoksa `null` döndürür |
| `cancelOperation({id, revision})` | Tam olarak incelenen işlem revizyonunun iptalini ister |
| `reconcileOperation({id, revision})` | Arka uç sahipliği kaybolduktan sonra saklanan yürütme kanıtlarını inceler; etkiyi asla yeniden oynatmaz |
| `acknowledgeUnknownBackup({id, revision, reason})` | Bilinmeyen sonucu ve geri yükleme kısıtlamasını korurken yeni bir yedeklemeye izin verme yönündeki yönetici kararını kaydeder; 0.4.13 sürümünden itibaren kullanılabilir |

`omnitron backup` komutlarıyla yönetilir. Okuma işlemleri (`listBackups`,
`getSchedule`, `listSchedules`, `getBackupStatus`, `listOperations`,
`getOperation`) `viewer` rolüyle kısıtlıdır; her değişiklik işlemi `admin`
gerektirir.

Bir işlem kimliği (operation ID) tek bir denemeyi tanımlar; aynı kimliği
yeniden kullanmak yedeklemeyi veya geri yüklemeyi tekrar çalıştırmaz. İptal
veya uzlaştırma (reconciliation) öncesinde en son alındıyı okuyun: değişmiş
bir revizyon reddedilir. Tamamlanma doğrulanmadığı sürece iptal işlemi
`cancelling` veya `unknown` döndürebilir ve bir geri yükleme tarafından
halihazırda uygulanmış veritabanı yazma işlemlerini geri almaz. Uzlaştırma,
kaydedilen yürütme kaynağını gözlemler; eksik bir süreçten başarı çıkarımı
yapamaz veya doğrulanmamış bir işlemi yeniden oynatamaz. Yönetici incelemesi,
kimliği doğrulanmış aktörü ve tam revizyonu kaydeder; bir arşivi onaylamaz
veya bir yürütücüyü durdurmaz. Çevrimiçi/çevrimdışı kabul ve uyumlu çalışma
zamanı gereksinimi için bkz. [bilinmeyen yedekleme incelemesi](./cli.md#backup-unknown-review).

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Eski uygulama bazlı işlem kayıtlarına uyumluluk erişimi.

| Yöntem | Etki |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Reddeder: sürüm/yığın (release/stack) dağıtım iş akışını kullanın |
| `rollback({app, deployedBy?})` | Herhangi bir değişiklik yapılmadan reddeder; önceki sürümü yığın iş akışı üzerinden seçin |
| `getHistory({app?, limit?})` | Saklanan eski işlem kayıtları; etiketler yapay olgu (artifact) kanıtı değildir |
| `listDeployableApps()` | Boş liste: uygulama bazlı yapay olgu çalıştırıcısı kurulu değildir |

Geçmiş strateji etiketleri, uygulanmış bir dağıtımın kanıtı olarak değil, kaydedilmiş istekler olarak saklanır.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Docker ve SSH genelinde Omnitron tarafından yönetilen hedeflerin keşfi.

| Yöntem | Etki |
| ------ | ------ |
| `discoverContainers()` | Yerel Docker'ı tara |
| `discoverNodes({hosts})` | Verilen ana bilgisayarları SSH ile tara |
| `scanAll()` | Birleşik tarama |

`omnitron discover` tarafından kullanılır.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Netron üzerinden süreçler arası olay veri yolu. Web uygulaması canlı kullanıcı arayüzü
güncellemeleri için buraya abone olur.

| Yöntem | Etki |
| ------ | ------ |
| `subscribe({channels, ...})` | Bir abone kaydeder; `subscriberId` döndürür |
| `unsubscribe()` | Çağıran bağlantıya ait aboneliği sonlandırır |
| `getStats()` | Abone sayısı |

Her üç yöntem de izleyicileri (`viewer`) kabul eder. Yayınlama işlemi daemon içinde dahili olarak gerçekleşir.

Tiplendirilmiş kanal sabitleri ve olay yükleri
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

Düğümler arası filo işlemleri: düğümleri kaydetme, boşaltma (drain) ve rol atama.

| Yöntem | Etki |
| ------ | ------ |
| `listNodes()` | Kayıtlı tüm düğümler |
| `getNode({nodeId})` | Tek bir düğümü incele |
| `getSummary()` | Toplam sağlık durumu / sayılar |
| `registerNode(registration)` | Filoya bir düğüm ekle |
| `removeNode({nodeId})` | Kaldır |
| `setRole({nodeId, role})` | Bir düğümün rolünü yükselt / düşür |
| `drainNode({nodeId})` | Bir düğümdeki iş yüklerini boşalt |

Okuma işlemleri (`listNodes`, `getNode`, `getSummary`) `viewer` yetkisine;
değişiklik işlemleri (`registerNode`, `removeNode`, `setRole`, `drainNode`)
`operator` yetkisine tabidir. Zamanlayıcı, yerel canlılık durumunu kendi kaydı üzerinde tutar.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Etkin sağlık yoklamaları — isteğe bağlı olarak HTTP / TCP / DB kontrolleri çalıştırır.

| Yöntem | Etki |
| ------ | ------ |
| `checkApp({appName, port?})` | Tek bir uygulamayı yokla |
| `checkApps()` | Her uygulamayı yokla |
| `checkInfrastructure()` | Postgres / Redis vb. altyapıyı yokla |
| `checkAll()` | Tam platform sağlık raporu |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Sağlanmış altyapı envanteri, konteyner kontrolü ve ana bilgisayar sahipliğindeki ingress.

| Yöntem | Etki |
| ------ | ------ |
| `getState()` | Tam altyapı durumu (konteynerler, ortam, ağlar) |
| `listContainers()` | Yönetilen tüm konteynerler |
| `getConnectionInfo({service})` | Mantıksal bir servis için çözümlenmiş ana bilgisayar / port / kimlik bilgileri |
| `getContainerLogs({container, tail?})` | Tek bir konteynerin son günlüklerini getir |
| `startContainer({container})` | Yönetilen bir konteyneri başlat |
| `stopContainer({container})` | Yönetilen bir konteyneri durdur |
| `removeContainer({container})` | Yönetilen bir konteyneri kaldır |
| `reviewStack` | Mevcut bir yığın altyapısını mutabık kılmadan korunması açısından incele |
| `provisionStack` / `inspectHostServices` | Çalıştırılan ana bilgisayarda altyapıyı mutabık kıl veya incele |
| `observeHostStartup` | Komut satırlarını, günlükleri veya kimlik bilgilerini okumadan seçili ana bilgisayar birimlerini yokla |
| `selectGatewayModule` | Alıcı durdurma altında tutulan bir ağ geçidinde gözden geçirilmiş Lua modülünü doğrula ve seç |
| `configureHostIngress` / `getHostIngress` | Ingress sahipliğini yapılandır veya yapılandırılmış/gözlemlenen durumu oku |
| `checkHostIngress` / `validateHostIngress` | Önerilen değişikliği incele ve yayınlama girdilerini doğrula |
| `applyHostIngress` / `removeHostIngress` | Nesil (generation) kontrolleriyle bir sahibin ingress yapılandırmasını yayınla veya kaldır |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Beklenen nesli kullanarak bir sahibi geri yükle veya devralmayı geri al |
| `recoverHostIngress` | Kesintiye uğramış bir ingress yayınlamasını kurtar |

İzleyiciler (`viewer`) envanteri ve günlükleri okuyabilir. Konteyner başlatma, durdurma ve kaldırma
işlemleri operatör veya yönetici yetkisi gerektirir. Bağlantı ayrıntıları, altyapı sağlama, ana bilgisayar
incelemesi ve ağ geçidi seçimi; operatörleri, yöneticileri ve kimliği doğrulanmış makineleri
kabul eder. Ingress yapılandırması, devralma geri alma ve kurtarma işlemleri `admin`
veya `service_role` gerektirir. Bir servis kimlik bilgisi yalnızca kendisini kabul eden yöntemlere erişim izni verir.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes entegrasyonu.

| Yöntem | Etki |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Pod'ları listele |
| `getPod({name, namespace?})` | Tek bir pod |
| `deletePod({name, namespace?})` | Pod'u sil |
| `getPodLogs({name, namespace?, tail?})` | Son günlükleri getir |
| `listDeployments({namespace?})` | Deployment'ları listele |
| `scaleDeployment({name, replicas, namespace?})` | Ölçeklendir |
| `restartDeployment({name, namespace?})` | Sıralı yeniden başlatma (rolling restart) |
| `listServices({namespace?})` | Servisleri listele |
| `execInPod({pod, command, namespace?})` | Pod içinde komut çalıştır |

`omnitron k8s ...` tarafından yönlendirilir. Her yöntem `admin` yetkisi gerektirir.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Günlük sorgulama + akış.

| Yöntem | Etki |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Günlükleri filtrele |
| `getLogStats()` | Uygulama bazlı günlük boyutu + döndürme istatistikleri |
| `getIngestionStats()` | Alınan / düşürülen toplamlar ve tampon derinliği |
| `streamLogs({app?, level?, search?, tail?, since?})` | En eskiden yeniye son `tail` kaydı (varsayılan 100) |

`omnitron logs`, `queryLogs` veya `streamLogs` yöntemini çağırır. Tam metin
filtresinin `grep` değil `search` olduğuna ve `streamLogs` yönteminin bir
yoklama (poll) olduğuna dikkat edin — şu anda biten bir sayfa döndürür,
açık bir abonelik tutmaz.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Kayıtlı bir makineyi kontrol etmek, sağlık geçmişini incelemek veya yazılımını yönetmek için `OmnitronNodes` kullanın. İşlem sırası için [Linux dağıtımı ve kurtarma](./cluster.md#linux-system-delivery) bölümüne bakın.

| Yöntem kategorisi | Yöntemler |
| ----------------- | --------- |
| Envanter | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Kontroller | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Geçmiş | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Çeşitli | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Uzak daemon | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Örgü (mesh) ve telemetri | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Geçmiş onarımı (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Paket (bundle) işlemleri | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Uyarı teslimat tatbikatı](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Pasif aşama kurtarma | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Sistem dağıtımı ve etkinleştirme | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Yükseltmeler | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Yönetilen arka uç dağıtımı | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Web uygulamasının yeşil/sarı/kırmızı erişilebilirlik çubuklarını çizmek için
kullandığı çalışma süresi çubuğu (uptime-bar) mekanizmasını içerir.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Console, CLI ve yerel MCP tarafından paylaşılan Xec ve kabuk (shell) otomasyonu. Omnitron 0.4.13 sürümünden itibaren `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` ve çağıran tarafından oluşturulan kararlı çalıştırma kimlikleri tek bir kalıcı yürütme sözleşmesini paylaşır. Tüm yöntemler `admin` yetkisi gerektirir; insan oturumu servis sınırında yeniden doğrulanır. Değişiklikler yürürlüğe girmeden önce bir denetim niyeti (audit intent) kaydetmelidir.

| Yöntem | Etki |
| ------ | ------ |
| `createPipeline(definition)` | Bir işlem hattı (pipeline) tanımla |
| `updatePipeline({id, definition, expectedRevision})` | Gözden geçirilmiş tanımı, kimliğini ve çalıştırma geçmişini koruyarak koşullu olarak değiştir |
| `getPipeline({id})` | Tek bir işlem hattını, revizyonunu ve koşullu güncelleme yeteneğini oku |
| `listPipelines()` | Kayıtlı tüm tanımları listele |
| `listWorkspace({project, stack?, limit?})` | Seçili çalışma alanı için tanımları ve geçmiş çalıştırma özetlerini döndür. Tanımlar geçerli hedeflerini, çalıştırmalar ise kabul sırasında kaydedilen hedefleri kullanır. |
| `deletePipeline({id})` | Bir işlem hattını sil |
| `prepareRun({runId, id, expectedRevision, params?})` | Kararlı bir isteği yürütmeden kalıcı olarak kaydet |
| `startRun({runId, expectedDigest, params?})` | Gözden geçirilmiş isteği bir kez üstlen veya mevcut alındısını kurtar |
| `resumeRun({runId, expectedDigest, params?})` | Tamamlanan işi koruyarak ve belirsiz etkileri engelleyerek gözden geçirilmiş kontrol noktasından devam et |
| `reconcileRun({runId})` | Gönderim yapmadan uzak başlatma alındılarını incele; hedef yakınsamasını veya bilinmeyen sonucu koru |
| `executePipeline({runId, id, expectedRevision, params?})` | Aynı kararlı çalıştırma kimliği sözleşmesi üzerinden hazırla ve başlat |
| `cancelRun({runId})` | İptal isteğinde bulun ve sahip olunan yürütmeyi bekle |
| `getRunStatus({runId})` | Adım başına sınırlı çıktı ve tanılama bilgileriyle tek bir çalıştırma |
| `listRuns({pipelineId?, limit?})` | Sınırlı geçmiş özetleri; adım çıktısını ve parametreleri hariç tutar |

Yürütme sınırları, revizyon incelemesi, iptal ve hata kurtarma için [Xec otomasyonu](./automation.md) bölümüne bakın. Bir `kind: "release"` adımı şu bilgileri içeren bir `PipelineReleaseTarget` taşır: kayıtlı proje, yığın, uygulama, üretici yapay olgu kimliği ve pakete göre derlenmiş giriş noktası. Çalıştırılabilir dosyayı doğrulanmış yerleşik sahip sağlar. Deneme bazlı `PipelineReleaseExecution` kayıtları, gözlemlenen kurulum ve sahip kanıtlarını kaydedilmiş tanımdan ayrı tutar. Bkz. [sabitlenmiş sürüm adımları](./automation.md#execute-a-pinned-release). Alt süreç (child process), güvenilmeyen ajan kodu için bir yalıtım alanı (sandbox) değildir.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` yalnızca yöneticiye (`admin`) açıktır: bootstrap bildirimlerini sınırlandırılmış alt süreçlerde yakalar ve son başarılı anlık görüntüyü kalıcı olarak saklar. `refreshed` ve uygulama başına `failures` döndürür; başarısızlık durumunda önceki üst veriyi korur. İzleyici (`viewer`) uç noktaları `getTopology` ve `getTopologyWorkspace`, bootstrap kodunu içe aktarmadan bildirim kaynağını, yakalama zamanını ve kapsama uyarılarını raporlar. Bkz. [bildirim kapsamı](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` açıkça başlatılan bir izleyici (`viewer`) işlemidir. Saklanan arşiv karma değerlerini (hash) ve bayt sayılarını sürüm kataloğuyla karşılaştırır, değiştirilmiş kurulu giriş noktalarını ve framework derleme üst verilerini raporlar ve asla başlatma makbuzu (launch receipt) oluşturmaz. Düğüm tarafındaki karşılığı olan `OmnitronDaemon.inspectInstalledArtifacts({ names })`, kanonik sahip envanter anahtarlarını kabul eder ve insan okuyucuların yanı sıra kimliği doğrulanmış küme servis kimliklerine de izin verir. Her ikisi de salt okunurdur, sınırlandırılmıştır ve durum yoklamasında (status polling) yer almaz. Bkz. [sürüm kanıtı](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` bir izleyici (`viewer`) işlemidir. Uygulama bootstrap'larını sağlamadan veya içe aktarmadan zaman damgalı ön koşul kontrollerini, planlanan değişiklikleri ve açıkça doğrulanmamış kapsamı döndürür. İçe aktarılan yapılandırma adları, Başlat (`Start`) ile aynı çalışma zamanı kapsamına çözümlenir; rapor, genel proje ve yığın (stack) adlarını korur. Eşzamanlı okuyucular devam eden tek bir incelemeyi paylaşır. Bkz. [başlatma öncesi hazırlık](./console.md#stacks).

Proje ve yığın kayıt defteri sürüm kontrollerini, hesap işlemlerini, altyapı sahipliğini ve düğüm başına yaşam döngüsü makbuzlarını sunar.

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
| Geçiş ve kurtarma | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations` |
| Dağıtım | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, review? })` yalnızca yöneticiye (`admin`) açıktır. `review` olmadan, bağlanmış (mounted) çalışma kopyası ve korunmuş konteynere karşı iki farklı 40 karakterlik Git commit'i arasındaki tek bir `lua/*.lua` değişikliği için yerel çalışma ağacı ağ geçidi yeniden yüklemesinin önizlemesini oluşturur (`operation: 'reload'` veya `'adopt'`). Döndürülen 64 karakterlik SHA-256 `review` özetinin (digest) geçirilmesi tam olarak o geçişi uygular ve yerel yolları, dosya içeriklerini veya işçi (worker) gözlemlerini kaydetmeden `project.infrastructure.reload-gateway` denetim kaydını oluşturur.

`reviewGatewayPreparation` ve `retryPublishedApplications` (her ikisi de yalnızca yöneticiye açıktır), reddedilen doğrudan ağ geçidi yüklemesinden sonra gözden geçirilmiş kurtarmayı koordine eder. `reviewGatewayPreparation`, bir ana makine kiralaması (host lease) altında her iki kurulu uygulama ağacını, doğrudan seçiciyi, hizmet veren nesli (serving generation) ve ret kanıtını doğrulayarak `{ gatewayReview }` döndürür. `gatewayReview` değerinin `retryPublishedApplications` yöntemine geçirilmesi; uygulamaları yeniden kurmadan, seçiciyi değiştirmeden veya ağ geçidini yeniden yüklemeden yalnızca statik içerik için tek bir yeniden deneme gerçekleştirir.

`updateProject({ name, path })`, proje adını, kayıt geçmişini, etkin yığın ayarlarını ve çalışma alanı ad alanını koruyarak kayıtlı konumu değiştirir. Dizin temel adı (basename) bir yeniden adlandırma isteği değildir. Bir projeyi başka bir sürüm dizinine taşımadan önce çalışan veya başlatılmakta olan yığınları durdurun. Yapılandırma bir sonraki başlatmada yeni yoldan yeniden yüklenir. Reddedilen bir yol kaydı değiştirmeden bırakır. Güncellemeler için değişmez (immutable) bir sürüm dizini kullanın; aksi halde değiştirilebilir bir `current` sembolik bağlantısı, süreç tanımları ile kurulu paket kimliklerinin birbiriyle uyumsuz olmasına yol açabilir.

Roller: tüm okuma işlemleri (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) `viewer` rolünü; `startStack`, `stopStack` ve `resumeInstalledStack` işlemleri `operator` rolünü; proje CRUD (`addProject`, `updateProject`, `removeProject`) ve yığın CRUD (`createStack`, `deleteStack`) işlemleri `admin` rolünü gerektirir. Hedef değişiklikleri (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) de `admin` gerektirir. Bunlar çalıştırılabilir dağıtım yapılandırmasını değil, hedef niyetini kalıcı olarak saklar. Bkz. [çalışma alanı sözleşmesi](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` ve `stopStack({ project, stack, review?, keepInfrastructure? })` aynı katı mantıksal (boolean) modu paylaşır. Belirtilmediğinde veya `false` olduğunda uygulamalar durdurulduktan sonra yığının konteynerleri kaldırılır; `true` olduğunda konteynerler ve sahiplikleri korunur. Dizeler, sayılar ve `null` geçersizdir. Mod, inceleme özetinin (review digest), düğüm planının ve imzalı küme izninin bir parçasıdır; değiştirilmesi incelemeyi geçersiz kılar. Onaylanmış bir koruma makbuzu `keepInfrastructure: true`, `keptContainers` ve boş bir `removedContainers` listesi kaydeder. Genel `stopOperation.keepInfrastructure` alanı, seçilen modu sayfa ve arka uç yeniden yüklemeleri boyunca taşır. Koruma modu, sürüm seçimini muhafaza eder ancak tıpkı tam bir durdurmada olduğu gibi otomatik uygulama başlatmayı devre dışı bırakır. Yalnızca yöneticiye özel bir yürütme yolu eklemez veya bir izleyiciye (`viewer`) değişiklik yapma izni vermez.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Şifreli gizli anahtar (secret) CRUD işlemleri.

| Yöntem | Etki |
| ------ | ---- |
| `get({key})` | Şifresini çöz ve tek bir kaydı oku |
| `set({key, value})` | Şifrele ve sakla |
| `delete({key})` | Kaldır |
| `list()` | Anahtarları listele (değerler gizlidir) |

Her zaman `admin` rolüyle sınırlandırılmıştır.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Arka plan süreçleri (daemon) arası durum senkronizasyonu (servisten servise, küme modunda kullanılır).

| Yöntem | Etki |
| ------ | ---- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Bekleyen senkronizasyon verilerini çek |
| `issueAlertDrill()` | Kimliği doğrulanmış denetleyici için işçi (worker) üzerinde işaretli bir test olayı kuyruğa al |
| `inspectAlertDrill(ticket)` | Orijinal bilet için işçi kanıtını oku. Her iki tatbikat yöntemi de `service_role` gerektirir. |
| `ackDrained({ids})` | Çağıranın kalıcı olarak teslim aldığı kayıtları onayla |
| `getSyncStatus()` | Geçerli senkronizasyon durumu |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Saklanan geçmiş metriklerden sınırlandırılmış bir sayfa oku; yönetici veya servis kimliği |
| `acknowledgeReconciliation({proofs})` | Saklanan kanıtları yükle (payload) ilişkili veritabanı kanıtlarına karşı kesinleştir (yalnızca servis kimliği) |

`drainBuffer` ve `readUnverifiedMetrics`, yöneticileri ve kimliği doğrulanmış makineleri kabul eder. Boşaltılmış (drained) bir grubu yalnızca `service_role` onaylayabilir veya geçmiş kanıtları kesinleştirebilir. Yöneticiler denetleyici üzerinde `OmnitronNodes.reconcileNodeMetrics` aracılığıyla kayıtları inceler ve onarır. Varsayılan davranış incelemedir. Onarım için `restore: true` geçirin. Denetleyici her grubu kendi kimliği doğrulanmış düğüm bağlantısına bağlar. Tüm Console okuma rolleri ve kimliği doğrulanmış makine `getSyncStatus` yöntemini çağırabilir.

Üretim çoğaltması (replication), her ikincil düğümden (slave) `drainBuffer` gruplarını çekmek için ana düğümün (master) kimliği doğrulanmış ağ (mesh) bağlantısını kullanır. Ana düğüm, `ackDrained` çağrısını yapmadan önce grubu işler; bekleyen girdiler onaylanana kadar yeniden deneme için erişilebilir kalır. Reddedilen girdiler beklemede kalır. Kalıcı olarak atılan girdiler hata olarak günlüğe kaydedilir ve açıkça onaylanır.

Çoğaltma sorunlarını tanılarken bekleyen girdileri, son onayı, düğüm erişilebilirliğini ve mesh günlüklerini inceleyin. Erişilemeyen bir ölçüm sonucu boş bir birikim (backlog) değil, bilinmeyen bir durumdur.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Ana makine envanteri.

| Yöntem | Etki |
| ------ | ---- |
| `getSnapshot({ fresh? }?)` | Ana makine CPU, bellek, bağlama noktaları (mounts), harici arayüzler, konteynerler ve çalışan daemon. Önbelleğe alınmış anlık görüntü eskidiğinde güncel (fresh) bir okuma, ortak bir toplama işlemini bekler. |

Web uygulaması bunu ana makine bilgisi kartı için kullanır.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()`, ana düğüm üzerindeki yetkili okuyuculara ve makine eşlerine (machine peers) aktarım (relay) istatistiklerini döndürür. İşçiler (workers), günlük ve metrik çoğaltması için kimliği doğrulanmış `OmnitronSync` protokolünü kullanır. Bir denetleyici, işlenmiş (committed) verileri onaylar. Bkz. [çoğaltma kanıtı](./cluster.md).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Denetleyiciler, işçiler ve bağımsız daemon'lar katılımlarını raporlar. Kayıtlı bir denetleyici ek olarak PostgreSQL kiralamasını (lease) da raporlar.

| Yöntem | Etki |
| --- | --- |
| `getClusterState()` | Yetki, neden, kalıcı dönem (epoch), kiralama güncelliği, gözlemlenen lider ve eş sayısı |
| `stepDown()` | Yerel olarak yetkiyi bırak ve bu denetleyicinin dönemini (epoch) serbest bırak |
| `isLeader()` | Bu düğümün onaylanmış güncel bir kiralamaya sahip olup olmadığı |

Tüm okuma işlemleri viewer/operator/admin veya bir kontrol düzlemi servis kimliği gerektirir. Yetki bırakma (`stepDown`), yönetici yetkisi gerektirir. Önceki anonim oylama ve yaşam sinyali (heartbeat) yöntemleri kaldırılmıştır. Bir kiralama gözlemi uzak etkiler için bir koruma bariyeri (fence) değildir; bkz. [küme koordinasyonu](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Dağıtık iz (trace) alımı ve sorgulaması.

| Yöntem | Etki |
| ------ | ---- |
| `ingestSpan(span)` | Tek bir span gönder |
| `ingestBatch({spans})` | Çoklu gönder |
| `getTrace({traceId})` | Tek bir iz |
| `queryTraces(filter)` | Servis / süre / durum / zaman aralığına göre filtrele |
| `getServiceMap()` | Türetilmiş servis çağrı topolojisi |

## Yetkilendirme rolleri özeti {#auth-role-recap}

| Rol | Üyeler | Tipik yetkinlik |
| --- | ------ | --------------- |
| `viewer` | `viewer`, `operator`, `admin` | Salt okunur inceleme |
| `operator` | `operator`, `admin` | Yaşam döngüsü + ölçeklendirme |
| `admin` | yalnızca `admin` | Keyfi yürütme, otomasyon, SSH, kapatma, gizli anahtarlar, rol değişiklikleri |
| anonim | soket erişimi olan herkes | `ping` ve herkese açık oturum açma/oturum uç noktaları |

Aynı servisteki yöntemlerin gerektirdiği roller farklılık gösterebilir:
- `OmnitronAuth.signIn` anonimdir; `OmnitronAuth.getActiveSessions` kimliği doğrulanmış herhangi bir çağıran gerektirir (`@Public({ auth: true })`) ve yönetici kısıtlamasına tabi olmadan çağıranın kendi kimliği üzerinde çalışır.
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

Aynı kod, URL'yi (`tcp://server:9700`) değiştirerek uzak bir daemon ile de çalışır.

### Yalnızca istek tabanlı önyükleme bildirimleri — `defineRequestOnly` {#define-request-only}

Mühürlü bir önyükleme (bootstrap) yapıtının, yan etkili arka plan görevlerini açık doğrulamaya kadar ertelerken kaydırılmış bir port ofseti üzerinden istek kabul etmesi gerektiğinde, tanımını `@omnitron-dev/omnitron` paketinden `defineRequestOnly(input, spec)` (`RequestOnlyDefinition`, `RequestOnlySpec`) ile dışa aktarın. Bu işlev, dinleyici portları veya dışa açık topolojisi olmayan yalnızca arka plan modüllerini filtreler, `spec.portOffset` değerini uygular ve meta veri okuyucuları ile sıradan süreç sahiplerinin ertelenmiş çalışanları (worker) yanlışlıkla başlatamaması için yaşam döngüsü kancalarını (lifecycle hooks) mühürler.

## Anti-pattern'ler {#anti-patterns}

- **RBAC olmadan herkese açık TCP düzlemi üzerinden durum değiştiren metotları çağırmak.** Operatör düzeyindeki metotlar uygulama durumunu değiştirir — bunları yalnızca uygun kimlik doğrulama arkasında dışa açın.
- **RPC üzerinde uzun süren çağrılar yapmak.** Bazı metotlar (dağıtım, yedek geri yükleme) dakikalarca sürebilir — uzun süre açık tutulan bir RPC yerine başlat ve unut (fire-and-forget) kalıplarını (çalıştırmayı başlat; durumu yokla) tercih edin.
- **Daemon'a kimlik doğrulamasız telemetri göndermek.** Yönetilen çalışanlar (managed workers) çoğaltma girdilerini giden kutularında (outbox) tutar. Teslimatı kayıtlı düğüm (node) ve kalıcılık makbuzları üzerinden izleyin.
- **`OmnitronSync` servisini herkese açık bir API gibi kullanmak.** Bu, daemon'dan daemon'a iletişim sağlayan dahili bir altyapıdır. Yapısı sürümler arasında bildirim yapılmaksızın değişebilir.

## Sürüm ve denetim servisleri {#release-and-audit-services}

`OmnitronRelease`; `preflight`, `list`, `get`, `getLog`, `builds`, `getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` ve `deployments` metotlarını sağlar. Operatörler, bir derleme (build) başlatmadan önce istenen proje revizyonundaki test seçimini incelemek için `previewTests` metodunu kullanabilir. Derleme yürütmesi ve yapıt durumu, dağıtım geçmişinden ayrıdır. İş akışı için [Sürümler ve doğrulama](./releases.md) sayfasına bakın.

`OmnitronAudit`, her ikisi de yalnızca yöneticilere açık olan `available` ve `list` metotlarını sunar. Boş bir sonucu hiçbir işlemin gerçekleşmediğinin kanıtı olarak yorumlamadan önce kullanılabilirliği kontrol edin. Denetim izi (audit trail), kontrol düzlemi değişikliklerini kimin talep ettiğini ve sonuçlarını kaydeder.

## Console yönetimi ve SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. İşlemler, denetim ve iptal (revocation) için [Console erişimi](./access.md) sayfasına bakın.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Sahiplik, ana bilgisayar doğrulaması ve sınırlı ikili (binary) G/Ç için [SSH çalışma alanı](./terminal.md) sayfasına bakın. Her iki servis de bir ana düğüm (master) üzerinde kayıtlıdır; uygulama kullanıcı yönetimi API'leri değildir.

## Dosya çalışma alanı servisleri {#file-workspace-services}

| Dosya | Servis kimliği | Metotlar | Rol kapısı |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | yönetici + aktif insan oturumu / güvenilir yerel CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | kimliği doğrulanmış ağ (mesh) servis kimliği |

`OmnitronFiles`, yalnızca ana düğüme (master) özel yönetici API'sidir: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Her çağrı insan yetkisini yeniden doğrular; durum değişiklikleri ve içerik okumaları denetim amacı (audit intent) gerektirir.

`OmnitronFileNode.invoke` her düğümde çalışır ve v1 tipli dosya protokolünü yalnızca kimliği doğrulanmış kontrol düzlemi servis eşleri (peers) için kabul eder. İşletim sistemi erişimini, özel hazırlama (staging) alanını ve kalıcı yazma makbuzlarını uygular. Bir tarayıcı veya uygulama RPC vekili (proxy) değildir. Bkz. [Dosya çalışma alanı](./files.md).

`OmnitronProject` içindeki alıcı durdurma, devam ettirme, yönlendirme ve devretme (handoff) işlemleri yalnızca kimliği doğrulanmış bir makine kimlik bilgisini (credential) kabul eder. `stopStack` ve `resumeInstalledStack` bu işlemleri bir operatör adına koordine eder. Düğümler, bir etkiyi uygulamadan önce sahipliği ve kabulü (admission) doğrular. Kalıcı makbuzları, bir aktarım kesintisinden sonra denetleyici (controller) tarafından erişilebilir durumdadır.

`OmnitronProject` ayrıca incelenmiş eklemeli (additive) PostgreSQL geçişlerini altı metot (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) aracılığıyla koordine eder; yazıcı çitlenmesini (writer fencing) ve kalıcı sonuç depolamasını alıcının bağımsız yerel Unix soketi `OmnitronPreservedDataOwner` servisine (`@omnitron-dev/omnitron/recovery-review` içinden `serveMigrationDataOwner`) devreder. `OmnitronFlows`, özel gelen kutusu okundu bilgilerini Netron (`daemon.inbox_changed`) üzerinden senkronize etmek için `OmnitronAlerts.markNotificationsRead` yanında ek olarak `markNotificationsRead` (ve `notifications` üzerinde `inboxFor`) metodunu sunar. `OmnitronInfra` üzerindeki konteyner değişiklikleri, eski (stale) bir eylemin yeniden oluşturulmuş bir konteyner üzerinde işlem yapamaması için `ManagedContainerTarget` (`expectedContainerId`) kabul eder. Bkz. [İncelenmiş eklemeli PostgreSQL geçişleri](./migrations.md#reviewed-additive-postgres-migrations).

## Ayrıca bakınız {#see-also}

- [Daemon](./daemon.md) — `OmnitronDaemon` servisi + kimlik doğrulama modeli
- [Mimari](./architecture.md) — bu servislerin bulunduğu yer
- [CLI](./cli.md) — çoğu komut doğrudan buradaki bir metotla eşleşir
- [Console](./console.md) — web uygulaması da aynı servisleri kullanır
