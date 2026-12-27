---
sidebar_position: 6
id: "tr/omnitron/services-reference"
slug: "/tr/docs/omnitron/services-reference"
title: "Servis referansı"
description: "Daemon tarafından sunulan tüm RPC servisleri — adlar, metotlar, roller."
locale: "tr"
canonicalId: "omnitron/services-reference"
canonicalSha256: "b36b1d8b8dd81c21"
---

# Servis referansı {#services-reference}

Aşağıdaki [dizinlenmiş kaynak](../reference/api-index.mdx) için servis kimliğini ve genel metot sayısını inceleyin. Bir istemcinin hangi çağrıları yapabileceğini roller, aktarım kısıtlamaları ve etkin modüller belirler. Yerel bir yönetici ile kayıtlı bir eş, bir akış aktarımını gözden geçirmek için farklı servisler kullanır. [Daemon kimlik doğrulaması](./daemon.md#auth-flow)

Örnek yolu ayrı olarak edindiğiniz Omni kaynak kod diziniyle değiştirerek
bu sayfayı web sitesi deposunun kök dizininden yeniden doğrulayın:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Bu kontrol, daemon'dan ve içe aktarılan Titan sağlık servisinden her bir servis sınıfını ve kendi `@Public` metotlarını okur, ardından bunları tabloyla karşılaştırır. Bkz.
[kaynak kodu alma talimatları](../community/contributing.md#work-on-the-documentation).

## Hızlı dizin {#quick-index}

| Dosya | Servis kimliği (Netron) | Metotlar | Rol kapısı (tipik) |
| ----- | ----------------------- | -------- | ------------------ |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | kontrol düzlemi okuması (durum); yerel Unix yöneticisi (kontrol adresi ve Console yayını) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (etkin izinler) + admin (hesaplar) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + canlı insan oturumu / güvenilir yerel CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 8 | viewer (okuma) + operator (değişiklik) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | karma (5 allowAnonymous; 2 kimlik doğrulamalı) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (okuma) + admin (değişiklik) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (geçmiş) + operator (dağıtım/geri alma) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (abone ol, abonelikten çık, istatistikler) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Viewer okumaları ve operator envanter değişiklikleri |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 12 | Operator'lar grafikleri önizler ve oda önerileri gönderir. Yöneticiler etkinleştirmeleri ve teslimatları yönetir. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Yönetici hazırlar, davet eder, iptal eder, teslim eder ve alıcı denetleyicinin alındısını kontrol eder. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Eş yoklaması ve alındısı için kayıtlı servis kimliği ve aktarım kabulü. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Viewer envanteri, operator konteyner kontrolü, kısıtlı ana bilgisayar ve ağ geçidi eylemleri |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | günlük sorguları ve istatistikler için viewer, `readLocalLaunchLogs` için `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Viewer envanteri, operator paket işlemleri, admin onarımı, tatbikatlar ve sistem geçişleri |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Her işlem kendi kayıtlı kimliğini, imzasını veya törene özgü kanıtını doğrular. [Sahip kurtarma](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + canlı insan oturumu / güvenilir yerel CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 82 | Viewer okumaları ve incelemeleri, operator başlatma/durdurma işlemleri, yönetici kayıtları, yerel ağ geçidi yeniden yüklemelerini ve makine kimlik bilgisi alıcı protokolünü yönetir |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Viewer envanteri, operator test önizlemesi, günlükler, derleme ve doğrulama, admin budama ve geçersiz kılmalar |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Özel yerel Unix soketi üzerinden örnek yöneticisi. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Operator oda eylemleri, tur kapsamlı araçlar ve yerel olarak bağlı bağdaştırıcılar. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Kontrol düzlemi okumaları, kısıtlı onarım ve yalnızca makineye yönelik tatbikat işlemleri |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 1 | Kimlik doğrulamalı aktarım istatistikleri |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (okuma); operator/admin (veri alımı) |

Küme katılımı denetleyicilerde, worker'larda ve bağımsız daemon'larda sunulur:

| Dosya | Servis kimliği (Netron) | Metotlar | Rol kapısı |
| ----- | ----------------------- | -------- | ---------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | kimlik doğrulamalı okumalar ve yönetici görevden çekilmesi |

Ayrıca çekirdek denetleyici (supervisor):

| Dosya | Servis kimliği | Metotlar | Rol kapısı |
| ----- | -------------- | -------- | ---------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | karma — bkz. [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Daemon, rol korumalı metrik arayüzünü sunar ve Titan sağlık servisini içe aktarır:

| Dosya | Servis kimliği | Metotlar | Rol kapısı |
| ----- | -------------- | -------- | ---------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Viewer/kontrol düzlemi okumaları (`getStorageStatus` dahil); operator/kontrol düzlemi `flush`; admin `cleanup` ve `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | genel `live` ve `ready`, 5 ayrıntılı metot kontrol düzlemi okuma erişimi gerektirir |

`OmnitronMetrics`, her metot için yetkilendirme gerektirir. Belirli bir daemon'ın kimlik doğrulamasız bir bağlantıya hangi tanılama metotlarını açtığını kontrol etmek için `omnitron doctor` komutunu kullanın. Gözlemlenen erişimi `auth.anonymous-surface` olarak raporlar.

## Adlandırma kuralı {#naming-convention}

Çoğu servis kimliği sürüm soneki olmadan `Omnitron<Subsystem>` PascalCase biçimini
kullanır. `Health@1.0.0` bunun istisnasıdır ve yeniden
adlandırılmayacaktır: bu kimlik, modülü içe aktaran her uygulama için
`@omnitron-dev/titan-health` tarafından bildirilen Netron'un kendi sürümlü biçimidir,
dolayısıyla değiştirilmesi omnitron'a ait değildir. Sorgularken soneki
dahil edin.

## `availableServices` neleri listeler {#what-availableservices-lists}

Bir `query_interface` çağrısı başarısız olduğunda daemon sahip olduğu kimlikleri günlüğe kaydeder.
Bu liste, bu sayfanın bir **üst kümesidir**: yönetilen uygulamalar
kendi servislerini aynı Netron kayıt defterine kaydeder. Bir uygulama
daemon'ın kendi servislerinin yanına `TransformWorker` kaydedebilir.
Bu listede yer alan bir ad bir daemon servisinin kanıtı değildir ve
bu sayfada bulunmaması da bir eksiklik kanıtı değildir.

Servisleri Netron'un standart arayüz mekanizmasıyla sorgulayın:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI ve web uygulaması arka planda tam olarak bunu yapar. Tipli istemci
arayüzleri `@omnitron-dev/omnitron/dto/services` alt yolundan
yayımlanır (`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); diğer servisler
`queryInterface(serviceId)` üzerinden tipsiz olarak sorgulanabilir.

## Servis bazında özet {#per-service-summary}

Her alt bölüm doğrudan çağırabileceğiniz metotları listeler. Tam parametre
ve dönüş tipleri için `src/services/<name>.rpc-service.ts` dosyasına ve
içe aktardığı `src/shared/dto/` tiplerine bakın.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Operator tarafından tanımlanan eşikler için uyarı kuralları + teslimat (metriğin
değeri aşması, uygulamanın N kez çökmesi vb.).

| Metot | Etki |
| ----- | ---- |
| `getRules()` | Tüm uyarı kuralları |
| `createRule(...)` | Yeni bir kural tanımla |
| `updateRule({id, updates})` | Bir kuralı güncelle |
| `deleteRule({id})` | Bir kuralı kaldır |
| `getEvents({ruleId?, status?, limit?})` | Tetiklenen uyarı olayları |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Onaylandı olarak işaretle |
| `getActiveAlerts()` | Şu anda tetiklenen, çözülmemiş uyarılar |
| `getSummary()` | Toplam sayılar (açık / onaylandı / çözüldü) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Kullanıcı kimlik doğrulaması, oturum yönetimi, JWT üretimi.

| Metot | Etki |
| ----- | ---- |
| `signIn(credentials)` | Bir oturum başlat; JWT + oturum kimliği döndürür |
| `validateToken({token})` | Bir JWT'yi doğrula; talepleri döndürür |
| `validateSession({sessionId})` | Bir oturum kimliğini doğrula |
| `refreshSession({sessionId})` | Oturum süresini yenile |
| `signOut({sessionId})` | Oturumu sonlandır |
| `getActiveSessions()` | Çağıranın kendi etkin oturumlarını listele |
| `changePassword({oldPassword, newPassword})` | Self-servis parola değişikliği |

`signIn`, `validateToken`, `validateSession`, `refreshSession` ve
`signOut` metotlarının tümü `allowAnonymous` durumundadır (oturum kimliği / belirteç
kimlik bilgisidir). `getActiveSessions` ve `changePassword` ise
`@Public({ auth: true })` ile işaretlidir — admin kısıtlaması olmadan,
kendi kimliği üzerinde işlem yapan herhangi bir kimlik doğrulamalı çağıran kullanabilir.

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Veritabanı yedekleme, geri yükleme, zamanlama.

| Metot | Etki |
| ----- | ---- |
| `createBackup({database, compress?, operationId?})` | Tek bir veritabanının tek seferlik yedeği |
| `createArtifactBackup({project, stack, kind, bucket?})` | Bir yığının `storage-objects` (açık bucket) veya `tor-keys` verilerini al |
| `createAllBackups(...)` | Kayıtlı tüm veritabanlarını yedekle |
| `createFullBackup(...)` | Veritabanı dışı durum dahil tam yedek |
| `listBackups({database?})` | Kullanılabilir yedekleri listele |
| `restoreBackup({backupId, operationId?})` | Bir yedekten geri yükle |
| `deleteBackup({backupId})` | Bir yedek dosyasını sil |
| `setSchedule({database, cron})` | Yinelenen yedeklemeleri yapılandır |
| `getSchedule({database})` | Geçerli zamanlamayı oku |
| `listSchedules()` | Yapılandırılmış tüm zamanlamalar |
| `getBackupStatus()` | Etkin veritabanı aktarım bütçesi, zamanlama sonuçları, sonraki çalıştırmalar ve yığın kapsamı |
| `removeSchedule({database})` | Bir zamanlamayı kaldır |
| `listOperations()` | İncelenen bilinmeyen yedekler dahil bekleyen yedekleme ve geri yükleme alındıları |
| `getOperation({id})` | Saklanan bir işlem alındısını oku veya yoksa `null` döndür |
| `cancelOperation({id, revision})` | İncelenen tam işlem revizyonunun iptalini iste |
| `reconcileOperation({id, revision})` | Backend sahipliği kaybedildikten sonra saklanan yürütme kanıtını incele; etkiyi asla yeniden oynatma |
| `acknowledgeUnknownBackup({id, revision, reason})` | Bilinmeyen sonucu ve geri yükleme kısıtlamasını korurken yeni bir yedeklemeye izin verme yönündeki yönetici kararını kaydet; 0.4.13 sürümünden itibaren kullanılabilir |

`omnitron backup` komutları tarafından yürütülür. Okuma işlemleri (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`)
`viewer` rolüne bağlıdır; her değişiklik işlemi `admin` gerektirir.

Bir işlem kimliği tek bir denemeyi tanımlar;
yeniden kullanılması yedeklemeyi veya geri yüklemeyi tekrar yürütmez. İptal veya
mutabakat öncesinde en son alındıyı okuyun: değişen bir revizyon reddedilir. Tamamlanma
onaylanmamışken iptal işlemi `cancelling` veya `unknown` döndürebilir ve geri yükleme
tarafından zaten uygulanmış veritabanı yazma işlemlerini geri almaz. Mutabakat, kayıtlı
yürütme kaynağını gözlemler; eksik bir süreçten başarı çıkarımı yapamaz veya
onaylanmamış bir işlemi yeniden oynatamaz. Yönetici incelemesi kimliği doğrulanmış aktörü
ve tam revizyonu kaydeder; bir arşivi sertifikalandırmaz veya bir yürütücüyü durdurmaz. Çevrimiçi/çevrimdışı
kabul ve uyumlu çalışma zamanı gereksinimi için [bilinmeyen yedek incelemesi](./cli.md#backup-unknown-review)
bölümüne bakın.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Eski uygulama bazlı işlem kayıtlarına uyumluluk erişimi.

| Yöntem | Etki |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Reddeder: sürüm/yığın dağıtım iş akışını kullanın |
| `rollback({app, deployedBy?})` | Herhangi bir değişiklikten önce reddeder; önceki sürümü yığın iş akışı üzerinden seçin |
| `getHistory({app?, limit?})` | Korunan eski işlem kayıtları; etiketler yapıt kanıtı değildir |
| `listDeployableApps()` | Boş liste: kurulu uygulama bazlı yapıt yürütücüsü yok |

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

Netron üzerinde süreçler arası olay veri yolu. Web uygulaması canlı
arayüz güncellemeleri için buraya abone olur.

| Yöntem | Etki |
| ------ | ------ |
| `subscribe({channels, ...})` | Bir abone kaydeder; `subscriberId` döndürür |
| `unsubscribe()` | Çağıran bağlantıya ait aboneliği sonlandırır |
| `getStats()` | Abone sayısı |

Üç yöntemin tamamı izleyicilere açıktır. Yayınlama arka plan servisi (daemon) içinde dahili olarak gerçekleşir.

Tiplendirilmiş kanal sabitleri ve olay yükleri
`@omnitron-dev/omnitron/dto/events` modülünden dışa aktarılır (`APP_EVENTS`, `INFRA_EVENTS`,
`ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`,
`NODE_EVENTS`, `DAEMON_EVENTS`, `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` =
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

Düğümler arası filo işlemleri: düğüm kaydetme, yük boşaltma (drain), rol atama.

| Yöntem | Etki |
| ------ | ------ |
| `listNodes()` | Kayıtlı tüm düğümler |
| `getNode({nodeId})` | Tek bir düğümü incele |
| `getSummary()` | Toplu sağlık / sayı özeti |
| `registerNode(registration)` | Filoya bir düğüm ekle |
| `removeNode({nodeId})` | Kaldır |
| `setRole({nodeId, role})` | Bir düğümü yükselt / düşür |
| `drainNode({nodeId})` | Bir düğümdeki iş yüklerini boşalt |

Okuma işlemleri (`listNodes`, `getNode`, `getSummary`) `viewer` yetkisiyle;
değişiklik işlemleri (`registerNode`, `removeNode`, `setRole`, `drainNode`)
`operator` yetkisiyle denetlenir. Zamanlayıcı (scheduler), yerel canlılık durumunu kendi kaydı altında tutar.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Etkin sağlık yoklamaları — talep üzerine HTTP / TCP / DB kontrolleri çalıştırır.

| Yöntem | Etki |
| ------ | ------ |
| `checkApp({appName, port?})` | Tek bir uygulamayı yokla |
| `checkApps()` | Her uygulamayı yokla |
| `checkInfrastructure()` | Postgres / Redis vb. bileşenleri yokla |
| `checkAll()` | Tam platform sağlık raporu |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Sağlanan altyapı envanteri, konteyner kontrolü ve ana bilgisayar sahipliğindeki giriş (ingress) yönetimi.

| Yöntem | Etki |
| ------ | ------ |
| `getState()` | Tam altyapı durumu (konteynerler, ortam değişkenleri, ağlar) |
| `listContainers()` | Yönetilen tüm konteynerler |
| `getConnectionInfo({service})` | Mantıksal bir servis için çözümlenmiş ana bilgisayar / port / kimlik bilgileri |
| `getContainerLogs({container, tail?})` | Tek bir konteynerin günlüklerini sondan takip et |
| `startContainer({container})` | Yönetilen bir konteyneri başlat |
| `stopContainer({container})` | Yönetilen bir konteyneri durdur |
| `removeContainer({container})` | Yönetilen bir konteyneri kaldır |
| `reviewStack` | Mevcut bir yığın altyapısını mutabakat (reconciliation) yapmadan koruma amacıyla incele |
| `provisionStack` / `inspectHostServices` | Yürütücü ana bilgisayar üzerinde altyapıyı mutabakata al veya incele |
| `observeHostStartup` | Komut satırlarını, günlükleri veya kimlik bilgilerini okumadan seçili ana bilgisayar birimlerini yokla |
| `selectGatewayModule` | Alıcı durdurması altında korunan bir ağ geçidi üzerinde incelenmiş Lua modülünü doğrula ve seç |
| `configureHostIngress` / `getHostIngress` | Giriş (ingress) sahipliğini yapılandır veya yapılandırılmış/gözlemlenen durumu oku |
| `checkHostIngress` / `validateHostIngress` | Önerilen değişikliği incele ve yayınlama girdilerini doğrula |
| `applyHostIngress` / `removeHostIngress` | Nesil (generation) kontrolleriyle bir sahibin girişini yayınla veya kaldır |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Beklenen nesil bilgisini kullanarak bir sahibi geri yükle veya devralmayı geri al |
| `recoverHostIngress` | Kesintiye uğramış bir giriş yayınını kurtar |

İzleyiciler envanteri ve günlükleri okuyabilir. Konteyner başlatma, durdurma ve kaldırma
işlemleri operatör veya yönetici yetkisi gerektirir. Bağlantı ayrıntıları, altyapı sağlama, ana bilgisayar
inceleme ve ağ geçidi seçimi; operatörlere, yöneticilere ve kimliği doğrulanmış
makinelere açıktır. Giriş (ingress) yapılandırması, devralma geri alma ve kurtarma işlemleri `admin`
veya `service_role` gerektirir. Bir servis kimlik bilgisi yalnızca izin verdiği yöntemlere erişim sağlar.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes entegrasyonu.

| Yöntem | Etki |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Pod'ları listele |
| `getPod({name, namespace?})` | Tek pod |
| `deletePod({name, namespace?})` | Pod sil |
| `getPodLogs({name, namespace?, tail?})` | Günlükleri sondan takip et |
| `listDeployments({namespace?})` | Deployment'ları listele |
| `scaleDeployment({name, replicas, namespace?})` | Ölçeklendir |
| `restartDeployment({name, namespace?})` | Kademeli yeniden başlatma (rolling restart) |
| `listServices({namespace?})` | Servisleri listele |
| `execInPod({pod, command, namespace?})` | Pod içinde komut çalıştır |

`omnitron k8s ...` tarafından yönlendirilir. Her yöntem `admin` yetkisi gerektirir.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Günlük sorgulama + akış.

| Yöntem | Etki |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Günlükleri filtrele |
| `getLogStats()` | Uygulama bazlı günlük boyutu + döndürme (rotation) istatistikleri |
| `getIngestionStats()` | Alınan / düşürülen toplamlar ve tampon derinliği |
| `streamLogs({app?, level?, search?, tail?, since?})` | En eskiden yeniye doğru son `tail` kayıt (varsayılan 100) |

`omnitron logs`, `queryLogs` veya `streamLogs` yöntemini çağırır. Tam metin
filtresinin `grep` değil `search` olduğuna ve `streamLogs` yönteminin bir
yoklama (poll) olduğuna dikkat edin — şu ana kadar olan bir sayfayı döndürür, açık bir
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
| [Uyarı iletim tatbikatı](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Pasif aşama kurtarma | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Sistem teslimatı ve etkinleştirme | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Yükseltmeler | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Yönetilen arka uç dağıtımı | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Web uygulamasının yeşil/sarı/kırmızı erişilebilirlik çubuklarını çizmek için kullandığı
çalışma süresi çubuğu (uptime-bar) mekanizmasını içerir.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Console, CLI ve yerel MCP tarafından paylaşılan Xec ve kabuk otomasyonu. Omnitron 0.4.13 itibarıyla `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` ve çağıran tarafından üretilen kararlı çalıştırma kimlikleri tek bir kalıcı yürütme sözleşmesini paylaşır. Tüm yöntemler `admin` gerektirir; insan oturumu servis sınırında yeniden doğrulanır. Değişiklikler yürürlüğe girmeden önce bir denetim amacı (audit intent) kaydetmelidir.

| Yöntem | Etki |
| ------ | ------ |
| `createPipeline(definition)` | Bir ardışık düzen (pipeline) tanımla |
| `updatePipeline({id, definition, expectedRevision})` | İncelenen tanımı, kimliğini ve çalıştırma geçmişini koruyarak koşullu olarak değiştir |
| `getPipeline({id})` | Tek bir ardışık düzeni, revizyonunu ve koşullu güncelleme yeteneğini oku |
| `listPipelines()` | Kayıtlı tüm tanımları listele |
| `listWorkspace({project, stack?, limit?})` | Seçilen çalışma alanı için tanımları ve geçmiş çalıştırma özetlerini döndür. Tanımlar güncel hedeflerini, çalıştırmalar ise kabul sırasında kaydedilen hedefleri kullanır. |
| `deletePipeline({id})` | Bir ardışık düzeni sil |
| `prepareRun({runId, id, expectedRevision, params?})` | Kararlı bir isteği yürütmeden kalıcı olarak kaydet |
| `startRun({runId, expectedDigest, params?})` | İncelenen isteği bir kez üstlen veya mevcut alındısını kurtar |
| `resumeRun({runId, expectedDigest, params?})` | Tamamlanan işi koruyarak ve belirsiz etkileri engelleyerek incelenen kontrol noktasından devam et |
| `reconcileRun({runId})` | Gönderim yapmadan uzak başlatma alındılarını incele; hedef yakınsamasını veya bilinmeyen sonucu koru |
| `executePipeline({runId, id, expectedRevision, params?})` | Aynı kararlı çalıştırma kimliği sözleşmesi üzerinden hazırla ve başlat |
| `cancelRun({runId})` | İptal isteğinde bulun ve sahip olunan yürütmeyi bekle |
| `getRunStatus({runId})` | Sınırlı adım bazlı çıktı ve tanılama bilgileriyle tek bir çalıştırma |
| `listRuns({pipelineId?, limit?})` | Sınırlı geçmiş özetleri; adım çıktısını ve parametreleri hariç tutar |

Yürütme sınırları, revizyon incelemesi, iptal ve hata kurtarma için [Xec otomasyonu](./automation.md) bölümüne bakın. Bir `kind: "release"` adımı bir `PipelineReleaseTarget` taşır: kayıtlı proje, yığın, uygulama, üretici yapıt kimliği ve pakete göreli derlenmiş giriş noktası. Doğrulanmış yerleşik sahip (resident owner) yürütülebilir dosyayı sağlar. Deneme bazlı `PipelineReleaseExecution` kayıtları, gözlemlenen kurulum ve sahip kanıtlarını kaydedilmiş tanımdan ayrı tutar. Bkz. [sabitlenmiş sürüm adımları](./automation.md#execute-a-pinned-release). Bir alt süreç, güvenilmeyen ajan kodu için bir sanal alan (sandbox) değildir.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` yalnızca `admin` içindir: sınırlı
alt süreçlerde önyükleme bildirimlerini yakalar ve son başarılı anlık görüntüyü
kalıcı hale getirir. `refreshed` ve uygulama başına `failures` döndürür; hata
durumunda önceki üstveriyi korur. `viewer` rolündeki `getTopology` ve
`getTopologyWorkspace`, önyükleme kodunu içe aktarmadan bildirim kaynağını,
yakalama zamanını ve kapsam uyarılarını raporlar. Bkz.
[bildirim kapsamı](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` açık bir `viewer` işlemidir. Saklanan arşiv karmalarını ve bayt sayılarını sürüm kataloğuyla karşılaştırır, değiştirilmiş kurulu giriş noktalarını ve çerçeve derleme üstverilerini raporlar ve hiçbir zaman başlatma makbuzu oluşturmaz. Düğüm tarafındaki karşılığı olan `OmnitronDaemon.inspectInstalledArtifacts({ names })`, kanonik sahip envanter anahtarlarını kabul eder ve insan okuyucuların yanı sıra kimliği doğrulanmış küme servis kimliklerine izin verir. Her ikisi de salt okunur, sınırlı ve durum yoklamasından bağımsızdır. Bkz. [sürüm kanıtları](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` bir `viewer` işlemidir. Uygulama
önyüklemelerini tedarik etmeden veya içe aktarmadan zaman damgalı ön koşul
kontrollerini, planlanan değişiklikleri ve açıkça doğrulanmamış kapsamı döndürür.
İçe aktarılan yapılandırma adları Başlatma ile aynı çalışma zamanı kapsamına
çözümlenir; rapor genel proje ve yığın adlarını korur. Eşzamanlı okuyucular
devam eden bir incelemeyi paylaşır. Bkz.
[başlatma öncesi hazırlık](./console.md#stacks).

Proje ve yığın kayıt defteri; sürüm kontrollerini, hesap işlemlerini, altyapı sahipliğini ve düğüm bazlı yaşam döngüsü makbuzlarını sunar.

| Yöntem kategorisi | Yöntemler |
| ----------------- | --------- |
| Projeler | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Proje uygulamaları ve topoloji | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Hedef çalışma alanı | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Yığın envanteri | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Yaşam döngüsü | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Altyapı sahipliği | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Sunucu yapılandırması | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Yığın hesapları | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Alıcı durdurma ve sürdürme | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Alıcı yönlendirme ve devretme | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Yerleştirme | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Sürüm hazırlama | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Göç ve kurtarma | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations` |
| Dağıtım | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, review? })`
yalnızca `admin` içindir. `review` olmadan, bağlanmış çalışma kopyası ve
korunan kapsayıcıya karşı iki farklı 40 karakterlik Git commit'i arasındaki tek
bir `lua/*.lua` değişikliği için yerel çalışma ağacı ağ geçidi yeniden
yüklemesini önizler (`operation: 'reload'` veya `'adopt'`). Döndürülen 64
karakterlik SHA-256 `review` özetinin geçilmesi tam olarak o geçişi uygular ve
yerel yolları, dosya içeriklerini veya çalışan gözlemlerini kaydetmeden
`project.infrastructure.reload-gateway` denetim kaydını oluşturur.

`reviewGatewayPreparation` ve `retryPublishedApplications` (her ikisi de
yalnızca `admin` içindir), reddedilen bir doğrudan ağ geçidi yüklemesinin
ardından incelenmiş kurtarmayı koordine eder. `reviewGatewayPreparation` bir
sunucu kirası altında her iki kurulu uygulama ağacını, doğrudan seçiciyi, hizmet
veren nesli ve ret kanıtını doğrulayarak `{ gatewayReview }` döndürür.
`gatewayReview` değerinin `retryPublishedApplications` yöntemine geçilmesi;
uygulamaları yeniden kurmadan, seçiciyi değiştirmeden veya ağ geçidini yeniden
yüklemeden yalnızca statik içerik için tek bir yeniden deneme gerçekleştirir.

`updateProject({ name, path })`, proje adını, kayıt geçmişini, etkin yığın
ayarlarını ve çalışma alanı ad alanını koruyarak kayıtlı konumu değiştirir.
Dizin temel adı bir yeniden adlandırma isteği değildir. Bir projeyi başka bir
sürüm dizinine taşımadan önce çalışan/başlatılmakta olan yığınları durdurun.
Yapılandırma bir sonraki başlatmada yeni yoldan yeniden yüklenir. Reddedilen bir
yol kaydı değiştirmeden bırakır. Güncellemeler için değişmez bir sürüm dizini
kullanın; aksi takdirde değiştirilebilir bir `current` sembolik bağlantısı,
süreç tanımları ile kurulu paket kimliklerinin uyuşmamasına neden olabilir.

Roller: tüm okumalar (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) `viewer` rolüne;
`startStack`, `stopStack` ve `resumeInstalledStack` `operator` rolüne; proje CRUD işlemleri
(`addProject`, `updateProject`, `removeProject`) ve yığın CRUD işlemleri
(`createStack`, `deleteStack`) `admin` rolüne bağlıdır. Hedef değişiklikleri (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) de `admin` gerektirir. Bunlar çalıştırılabilir
dağıtım yapılandırmasını değil, hedef niyetini kalıcı hale getirir. Bkz. [çalışma alanı sözleşmesi](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` ve
`stopStack({ project, stack, review?, keepInfrastructure? })` aynı katı boole
modunu paylaşır. Belirtilmemesi veya `false` olması, uygulamalar durduktan sonra
yığının kapsayıcılarını kaldırır; `true` olması bunları ve sahipliklerini korur.
Dizeler, sayılar ve `null` geçersizdir. Mod; inceleme özetinin, düğüm planının ve
imzalı küme izninin bir parçasıdır; değiştirilmesi incelemeyi geçersiz kılar.
Onaylanmış bir koruma makbuzu `keepInfrastructure: true`, `keptContainers` ve boş
bir `removedContainers` listesi kaydeder. Genel
`stopOperation.keepInfrastructure` alanı, seçilen modu sayfa ve arka uç yeniden
yüklemeleri boyunca taşır. Koruma modu, tıpkı tam durdurma gibi sürüm seçimini
muhafaza eder ancak otomatik uygulama başlatmayı devre dışı bırakır. Yalnızca
yöneticiye özel bir yürütme yolu eklemez veya bir `viewer` rolüne değişiklik
yapma izni vermez.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Şifrelenmiş gizli bilgi CRUD işlemleri.

| Yöntem | Etki |
| ------ | ---- |
| `get({key})` | Bir gizli bilginin şifresini çöz ve oku |
| `set({key, value})` | Şifrele ve sakla |
| `delete({key})` | Kaldır |
| `list()` | Anahtarları listele (değerler gizlidir) |

Her zaman `admin` rolüyle korunur.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Arka plan servisleri arası durum senkronizasyonu (küme modunda kullanılan
servisten servise iletişim).

| Yöntem | Etki |
| ------ | ---- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Bekleyen senkronizasyon verilerini çek |
| `issueAlertDrill()` | Kimliği doğrulanmış denetleyici için çalışan düğüm üzerinde işaretli bir test olayı kuyruğa al |
| `inspectAlertDrill(ticket)` | Orijinal bilet için çalışan düğüm kanıtını oku. Her iki tatbikat yöntemi de `service_role` gerektirir. |
| `ackDrained({ids})` | Çağrı sahibinin kalıcı olarak aldığı verileri onayla |
| `getSyncStatus()` | Geçerli senkronizasyon durumu |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Saklanan geçmiş metriklerin sınırlı bir sayfasını oku; `admin` veya servis kimliği |
| `acknowledgeReconciliation({proofs})` | Saklanan kanıtları yüke bağlı veritabanı kanıtlarıyla mutabık kılarak kapat (yalnızca servis kimliği) |

`drainBuffer` ve `readUnverifiedMetrics`, yöneticileri ve kimliği doğrulanmış makineleri kabul eder. Yalnızca `service_role`, çekilmiş bir yığını onaylayabilir veya geçmiş kanıtları mutabık kılarak kapatabilir. Yöneticiler kayıtları denetleyici üzerindeki `OmnitronNodes.reconcileNodeMetrics` aracılığıyla inceler ve onarır. Varsayılan davranış incelemedir. Onarım için `restore: true` geçin. Denetleyici her yığını kimliği doğrulanmış düğüm bağlantısına bağlar. Tüm Console okuma rolleri ve kimliği doğrulanmış makine `getSyncStatus` yöntemini çağırabilir.

Üretim replikasyonu, her bağımlı (slave) düğümden `drainBuffer` yığınlarını
çekmek için ana (master) düğümün kimliği doğrulanmış mesh bağlantısını
kullanır. Ana düğüm, `ackDrained` çağrısını yapmadan önce bir yığını içeri alır;
bekleyen girdiler onaylanana kadar yeniden deneme için erişilebilir kalır.
Reddedilen girdiler beklemeye devam eder. Kalıcı olarak atılan girdiler hata
olarak günlüğe kaydedilir ve açıkça onaylanır.

Replikasyonu tanılarken bekleyen girdileri, son onayı, düğüm erişilebilirliğini
ve mesh günlüklerini inceleyin. Erişilemeyen bir okuma değeri boş bir birikim
değil, bilinmeyen bir durumdur.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Sunucu envanteri.

| Yöntem | Etki |
| ------ | ---- |
| `getSnapshot({ fresh? }?)` | Sunucu CPU'su, bellek, bağlama noktaları, harici arayüzler, kapsayıcılar ve çalışan arka plan servisi. Önbelleğe alınmış anlık görüntü eskidiğinde güncel bir okuma, tek bir ortak toplama işlemini bekler. |

Web uygulaması bunu sunucu bilgisi kartı için kullanır.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()`, ana düğümdeki yetkili okuyuculara ve makine eşlerine aktarım (relay) istatistiklerini döndürür. Çalışan düğümler, günlük ve metrik replikasyonu için kimliği doğrulanmış `OmnitronSync` protokolünü kullanır. Bir denetleyici işlenmiş verileri onaylar. Bkz. [replikasyon kanıtları](./cluster.md).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Denetleyiciler, çalışan düğümler ve tekil arka plan servisleri katılımlarını raporlar. Kayıtlı bir denetleyici ek olarak PostgreSQL kirasını da raporlar.

| Yöntem | Etki |
| --- | --- |
| `getClusterState()` | Yetki, neden, kalıcı dönem (epoch), kira güncelliği, gözlemlenen lider ve eş sayısı |
| `stepDown()` | Yerel olarak görevden çekil ve bu denetleyicinin dönemini serbest bırak |
| `isLeader()` | Bu düğümün doğrulanmış güncel bir kiraya sahip olup olmadığı |

Tüm okumalar `viewer`/`operator`/`admin` veya bir kontrol düzlemi servis kimliği gerektirir.
Görevden çekilme yönetici gerektirir. Eski anonim oylama ve kalp atışı
yöntemleri kaldırılmıştır. Bir kira gözlemi uzak etkiler için bir bariyer
(fence) değildir; bkz. [küme koordinasyonu](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Dağıtık iz (trace) alımı ve sorgulama.

| Yöntem | Etki |
| ------ | ---- |
| `ingestSpan(span)` | Tek bir span gönder |
| `ingestBatch({spans})` | Birden fazla span gönder |
| `getTrace({traceId})` | Tek bir iz getir |
| `queryTraces(filter)` | Servis / süre / durum / zaman aralığına göre filtrele |
| `getServiceMap()` | Türetilmiş servis çağrı topolojisi |

## Yetkilendirme rolleri özeti {#auth-role-recap}

| Rol         | Üyeler                             | Tipik yetki        |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Salt okunur inceleme |
| `operator`  | `operator`, `admin`                | Yaşam döngüsü ve ölçeklendirme |
| `admin`     | yalnızca `admin`                   | İsteğe bağlı yürütme, otomasyon, SSH, kapatma, gizli bilgiler, rol değişiklikleri |
| anonim      | soket erişimi olan herkes          | `ping` ve herkese açık oturum açma/oturum uç noktaları |

Aynı servis üzerindeki yöntemler farklı roller gerektirebilir:
- `OmnitronAuth.signIn` anonimdir;
  `OmnitronAuth.getActiveSessions` ise kimliği doğrulanmış herhangi bir çağırıcı
  gerektirir (`@Public({ auth: true })`) ve çağırıcının kendi kimliği üzerinde
  çalışır — `admin` rolüyle sınırlandırılmamıştır.
- `OmnitronProject.listProjects` `viewer`;
  `OmnitronProject.startStack` `operator`; `OmnitronProject.deleteStack`
  `admin` rolü gerektirir.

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

Aynı kod, URL'yi (`tcp://server:9700`) değiştirerek uzak bir daemon üzerinde de çalışır.

### Yalnızca istek tabanlı bootstrap bildirimleri — `defineRequestOnly` {#define-request-only}

Mühürlü bir bootstrap yapısının (artifact), yan etkili arka plan görevlerini açık doğrulamaya kadar ertelerken kaydırılmış bir port ofseti üzerinden istekleri kabul etmesi gerektiğinde, tanımını `@omnitron-dev/omnitron` paketinden `defineRequestOnly(input, spec)` (`RequestOnlyDefinition`, `RequestOnlySpec`) ile dışa aktarın. Bu fonksiyon, dinleyici portu veya dışa açılmış topolojisi olmayan yalnızca arka plan modüllerini filtreler, `spec.portOffset` değerini uygular ve meta veri okuyucuları ile sıradan süreç sahiplerinin ertelenmiş worker'ları yanlışlıkla başlatamaması için yaşam döngüsü kancalarını (lifecycle hooks) mühürler.

## Anti-pattern'ler {#anti-patterns}

- **RBAC olmadan herkese açık TCP düzlemi üzerinden durum değiştiren metotlar çağırmak.** Operatör düzeyindeki metotlar uygulama durumunu değiştirir — bunları yalnızca uygun yetkilendirme arkasında dışa açın.
- **RPC üzerinde uzun süren çağrılar yapmak.** Bazı metotlar (dağıtım, yedek geri yükleme) dakikalarca sürebilir — uzun süre açık tutulan bir RPC çağrısı yerine tetikle-ve-unut (fire-and-forget) kalıplarını (çalıştırmayı başlatın; durumu yoklayın) tercih edin.
- **Daemon'a kimlik doğrulamasız telemetri göndermek.** Yönetilen worker'lar çoğaltma (replication) kayıtlarını kendi giden kutularında (outbox) tutar. İletimi kayıtlı düğüm (node) ve kalıcılık makbuzları (persistence receipts) üzerinden izleyin.
- **`OmnitronSync` servisini herkese açık bir API olarak görmek.** Bu, daemon'dan daemon'a çalışan bir iç altyapı mekanizmasıdır. Yapısı sürümler arasında bildirim yapılmaksızın değişebilir.

## Sürüm ve denetim servisleri {#release-and-audit-services}

`OmnitronRelease`; `preflight`, `list`, `get`, `getLog`, `builds`, `getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` ve `deployments` metotlarını sunar. Operatörler, bir derlemeyi (build) başlatmadan önce istenen proje revizyonundaki test seçimini incelemek için `previewTests` metodunu kullanabilir. Derleme yürütme ve yapı (artifact) durumu, dağıtım geçmişinden ayrıdır. İş akışı için [Sürümler ve doğrulama](./releases.md) sayfasına bakın.

`OmnitronAudit`, her ikisi de yalnızca yöneticilere açık olan `available` ve `list` metotlarını sunar. Boş bir sonucu hiçbir işlemin gerçekleşmediğinin kanıtı olarak yorumlamadan önce kullanılabilirliği kontrol edin. Denetim izi (audit trail), kontrol düzlemi değişikliklerini kimin talep ettiğini ve sonuçlarını kaydeder.

## Console yönetimi ve SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. İşlemler, denetim ve oturum iptali için [Console erişimi](./access.md) sayfasına bakın.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Sahiplik, sunucu doğrulaması ve sınırlı ikili (binary) G/Ç için [SSH çalışma alanı](./terminal.md) sayfasına bakın. Her iki servis de bir master üzerinde kayıtlıdır; uygulama kullanıcı yönetimi API'leri değildirler.


## Dosya çalışma alanı servisleri {#file-workspace-services}

| Dosya | Servis kimliği | Metotlar | Rol kısıtı |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | yönetici + canlı insan oturumu / güvenilir yerel CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | kimliği doğrulanmış ağ (mesh) servis kimliği |

`OmnitronFiles`, yalnızca master üzerinde çalışan yönetici API'sidir: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Her çağrı insan yetkisini yeniden doğrular; değişiklikler ve içerik okumaları denetim amacı (audit intent) gerektirir.

`OmnitronFileNode.invoke` her düğümde çalışır ve v1 tipli dosya protokolünü yalnızca kimliği doğrulanmış kontrol düzlemi servis eşleri (peers) için kabul eder. İşletim sistemi erişimini, özel hazırlama (staging) alanını ve kalıcı yazma makbuzlarını uygular. Bir tarayıcı veya uygulama RPC proxy'si değildir. Bkz. [Dosya çalışma alanı](./files.md).


`OmnitronProject` içindeki alıcı durdurma, devam ettirme, yönlendirme ve devretme (handoff) işlemleri yalnızca kimliği doğrulanmış bir makine kimlik bilgisini kabul eder.
`stopStack` ve `resumeInstalledStack` bir operatör adına bunları koordine eder.
Düğümler bir etkiyi uygulamadan önce sahipliği ve kabulü (admission) doğrular. Kalıcı makbuzları, bir aktarım kesintisinden sonra denetleyici tarafından erişilebilir olur.

## Ayrıca bakınız {#see-also}

- [Daemon](./daemon.md) — `OmnitronDaemon` servisi + kimlik doğrulama modeli
- [Mimari](./architecture.md) — bu servislerin bulunduğu yer
- [CLI](./cli.md) — komutların çoğu doğrudan buradaki bir metotla eşleşir
- [Console](./console.md) — web uygulaması da aynı servisleri kullanır
