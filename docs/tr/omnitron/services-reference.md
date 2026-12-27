---
sidebar_position: 6
id: "tr/omnitron/services-reference"
slug: "/tr/docs/omnitron/services-reference"
title: "Servisler referansı"
description: "Daemon tarafından sunulan her RPC servisi — adlar, metotlar ve roller."
locale: "tr"
canonicalId: "omnitron/services-reference"
canonicalSha256: "352aa6f39b4a7e18"
---

# Servisler referansı {#services-reference}

Aşağıdan [indekslenmiş kaynak](../reference/api-index.mdx) için servis kimliğini ve herkese açık metot sayısını kontrol edebilirsiniz. Bir istemcinin hangi çağrıları yapabileceğini roller, aktarım kısıtlamaları ve etkin modüller belirler. Yerel bir yönetici ile kayıtlı bir eş (peer), bir akış transferini incelemek için farklı servisler kullanır. [Daemon kimlik doğrulaması](./daemon.md#auth-flow)

Örnek yolu ayrı olarak edindiğiniz Omni kaynak deposu kopyasıyla değiştirerek bu sayfayı web sitesi deposunun kök dizininden yeniden doğrulayın:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Bu kontrol, daemon'dan ve içe aktarılan Titan sağlık servisinden her servis sınıfını ve kendi `@Public` metotlarını okur, ardından bunları tabloyla karşılaştırır. Bkz.
[kaynak deposu alma talimatları](../community/contributing.md#work-on-the-documentation).

## Hızlı dizin {#quick-index}

| Dosya | Servis kimliği (Netron) | Metotlar | Rol kapısı (tipik) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | kontrol düzlemi okuması (durum); yerel Unix yöneticisi (kontrol adresi ve Console yayını) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (etkin izinler) + admin (hesaplar) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + canlı insan oturumu / güvenilir yerel CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 8 | viewer (okuma) + operator (değiştirme) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | karma (5 allowAnonymous; 2 kimliği doğrulanmış) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (okuma) + admin (değiştirme) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (geçmiş) + operator (dağıtım/geri alma) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (abone olma, abonelikten çıkma, istatistikler) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Viewer okumaları ve operator envanter değişiklikleri |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 12 | Operator'lar grafikleri önizler ve oda önerileri gönderir. Yöneticiler etkinleştirmeleri ve teslimatları yönetir. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Yönetici hazırlar, davet eder, iptal eder, teslim eder ve alıcı denetleyicinin alındısını kontrol eder. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Eş yoklaması ve alındısı için kayıtlı servis kimliği ve transfer kabulü. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Viewer envanteri, operator konteyner kontrolü, kısıtlı ana bilgisayar ve ağ geçidi eylemleri |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | günlük sorguları ve istatistikler için viewer, `readLocalLaunchLogs` için `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Viewer envanteri, operator paket işlemleri, admin onarım, tatbikatlar ve sistem geçişleri |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Her işlem kendi kayıtlı kimliğini, imzasını veya törene özgü kanıtını kontrol eder. [Sahip kurtarma](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + canlı insan oturumu / güvenilir yerel CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 82 | Viewer okumaları ve incelemeleri, operator başlatma/durdurma işlemleri, yönetici kayıtları, yerel ağ geçidi yeniden yüklemelerini ve makine kimlik bilgisi alıcı protokolünü yönetir |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Viewer envanteri, operator test önizlemesi, günlükler, derleme ve tasdik, admin budama ve geçersiz kılmalar |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Özel yerel Unix soketi üzerinden örnek yöneticisi. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Operator oda eylemleri, tur kapsamlı araçlar ve yerel olarak bağlı bağdaştırıcılar. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Kontrol düzlemi okumaları, kısıtlı onarım ve yalnızca makineye özel tatbikat işlemleri |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 1 | Kimliği doğrulanmış aktarım istatistikleri |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (okuma); operator/admin (veri alımı) |

Küme katılımı denetleyicilerde, çalışanlarda ve tek başına daemon'larda sunulur:

| Dosya | Servis kimliği (Netron) | Metotlar | Rol kapısı |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | kimliği doğrulanmış okumalar ve yönetici çekilmesi |

Artı çekirdek denetleyici:

| Dosya | Servis kimliği | Metotlar | Rol kapısı |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | karma — bkz. [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Daemon rol korumalı metrik cephesini sunar ve Titan sağlık servisini içe aktarır:

| Dosya | Servis kimliği | Metotlar | Rol kapısı |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Viewer/kontrol düzlemi okumaları (`getStorageStatus` dahil); operator/kontrol düzlemi `flush`; admin `cleanup` ve `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | herkese açık `live` ve `ready`, 5 ayrıntılı metot kontrol düzlemi okuma erişimi gerektirir |

`OmnitronMetrics` her metot için yetkilendirme gerektirir. Belirli bir daemon'ın kimliği doğrulanmamış bir bağlantıya hangi tanılama metotlarını sunduğunu kontrol etmek için `omnitron doctor` komutunu kullanın. Gözlemlenen maruziyeti `auth.anonymous-surface` olarak raporlar.

## Adlandırma kuralı {#naming-convention}

Çoğu servis kimliği sürüm soneki olmadan `Omnitron<Subsystem>` PascalCase biçimini kullanır. `Health@1.0.0` bunun istisnasıdır ve yeniden adlandırılmayacaktır: bu kimlik, modülü içe aktaran her uygulama için `@omnitron-dev/titan-health` tarafından bildirilen Netron'un kendi sürümlendirilmiş biçimidir; dolayısıyla değiştirilmesi Omnitron'un elinde değildir. Sorgularken soneki dahil edin.

## `availableServices` neleri listeler {#what-availableservices-lists}

Bir `query_interface` çağrısı başarısız olduğunda daemon sahip olduğu kimlikleri günlüğe kaydeder.
Bu liste bu sayfanın bir **üst kümesidir**: yönetilen uygulamalar kendi servislerini aynı Netron kayıt defterine kaydeder. Bir uygulama daemon'ın kendi servislerinin yanında `TransformWorker` servisini kaydedebilir. Bu listede bir adın bulunması onun bir daemon servisi olduğunun kanıtı değildir ve bu sayfada yer almaması da bir eksiklik kanıtı değildir.

Servisleri Netron'un standart arayüz mekanizması üzerinden sorgulayın:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI ve web uygulaması arka planda tam olarak bunu yapar. Tipli istemci arayüzleri `@omnitron-dev/omnitron/dto/services` alt yolundan yayımlanır (`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`, `IInfraService`); diğer servisler `queryInterface(serviceId)` aracılığıyla tipsiz olarak sorgulanabilir.

## Servis bazında özet {#per-service-summary}

Her alt bölüm doğrudan çağırabileceğiniz metotları listeler. Tam parametre ve dönüş tipleri için `src/services/<name>.rpc-service.ts` dosyasına ve içe aktardığı `src/shared/dto/` tiplerine bakın.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Operator tarafından tanımlanan eşikler (metriğin değeri aşması, uygulamanın N kez çökmesi vb.) için uyarı kuralları ve teslimatı.

| Metot | Etki |
| ------ | ------ |
| `getRules()` | Tüm uyarı kuralları |
| `createRule(...)` | Yeni bir kural tanımlar |
| `updateRule({id, updates})` | Bir kuralı günceller |
| `deleteRule({id})` | Bir kuralı kaldırır |
| `getEvents({ruleId?, status?, limit?})` | Tetiklenen uyarı olayları |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Onaylandı olarak işaretler |
| `getActiveAlerts()` | Şu anda tetiklenen, çözülmemiş uyarılar |
| `getSummary()` | Toplu sayılar (açık / onaylanmış / çözülmüş) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Kullanıcı kimlik doğrulaması, oturum yönetimi, JWT düzenleme.

| Metot | Etki |
| ------ | ------ |
| `signIn(credentials)` | Bir oturum başlatır; JWT + oturum kimliği döndürür |
| `validateToken({token})` | Bir JWT'yi doğrular; talepleri döndürür |
| `validateSession({sessionId})` | Bir oturum kimliğini doğrular |
| `refreshSession({sessionId})` | Oturum süresini yeniler |
| `signOut({sessionId})` | Oturumu sonlandırır |
| `getActiveSessions()` | Çağıranın kendi etkin oturumlarını listeler |
| `changePassword({oldPassword, newPassword})` | Self-servis parola değişikliği |

`signIn`, `validateToken`, `validateSession`, `refreshSession` ve `signOut` metotlarının tümü `allowAnonymous` durumundadır (oturum kimliği / belirteç kimlik bilgisi görevi görür). `getActiveSessions` ve `changePassword` ise `@Public({ auth: true })` olarak işaretlenmiştir — admin kapısına tabi olmadan, kendi kimliği üzerinde işlem yapan kimliği doğrulanmış herhangi bir çağıran tarafından kullanılabilir.

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Veritabanı yedekleme, geri yükleme, zamanlama.

| Metot | Etki |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Tek bir veritabanının tek seferlik yedeği |
| `createArtifactBackup({project, stack, kind, bucket?})` | Bir yığının `storage-objects` (açık bucket) veya `tor-keys` verisini yakalar |
| `createAllBackups(...)` | Kayıtlı her veritabanını yedekler |
| `createFullBackup(...)` | Veritabanı dışı durum dahil tam yedekleme |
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
| `cancelOperation({id, revision})` | Tam olarak incelenen işlem revizyonunun iptalini ister |
| `reconcileOperation({id, revision})` | Arka uç sahipliği kaybolduktan sonra saklanan yürütme kanıtını inceler; etkiyi asla yeniden oynatmaz |
| `acknowledgeUnknownBackup({id, revision, reason})` | Bilinmeyen sonucu ve geri yükleme kısıtlamasını korurken yeni bir yedeklemeye izin veren yönetici kararını kaydeder; 0.4.13 sürümünden itibaren kullanılabilir |

`omnitron backup` komutlarıyla yönlendirilir. Okumalar (`listBackups`, `getSchedule`, `listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) `viewer` rolüne tabidir; her değiştirme işlemi `admin` gerektirir.

Bir işlem kimliği tek bir denemeyi tanımlar;
bunu yeniden kullanmak yedeklemeyi veya geri yüklemeyi tekrar çalıştırmaz. İptal veya uzlaştırma öncesinde en son alındıyı okuyun: değişmiş bir revizyon reddedilir. Tamamlanma doğrulanmadığı sürece iptal işlemi `cancelling` veya `unknown` döndürebilir ve bir geri yükleme tarafından halihazırda uygulanmış veritabanı yazma işlemlerini geri almaz. Uzlaştırma, kaydedilen yürütme kaynağını gözlemler; eksik bir süreçten başarı çıkarımı yapamaz veya doğrulanmamış bir işlemi yeniden oynatamaz. Yönetici incelemesi kimliği doğrulanmış aktörü ve tam revizyonu kaydeder; bir arşivi onaylamaz veya bir yürütücüyü durdurmaz. Çevrimiçi/çevrimdışı kabul ve uyumlu çalışma zamanı gereksinimi için bkz.
[bilinmeyen yedek incelemesi](./cli.md#backup-unknown-review).

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Eski uygulama bazlı işlem kayıtlarına uyumluluk erişimi.

| Yöntem | Etki |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Reddeder: sürüm/yığın dağıtım iş akışını kullanın |
| `rollback({app, deployedBy?})` | Herhangi bir değişiklik yapılmadan reddeder; yığın iş akışı üzerinden önceki sürümü seçin |
| `getHistory({app?, limit?})` | Korunan eski işlem kayıtları; etiketler artifakt kanıtı değildir |
| `listDeployableApps()` | Boş liste: uygulama bazlı bir artifakt yürütücüsü kurulu değildir |

Geçmiş strateji etiketleri, uygulanmış bir dağıtımın kanıtı olarak değil, kaydedilmiş istekler olarak tutulur.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Docker ve SSH genelinde Omnitron tarafından yönetilen hedeflerin keşfi.

| Yöntem | Etki |
| ------ | ------ |
| `discoverContainers()` | Yerel Docker'ı tarar |
| `discoverNodes({hosts})` | Verilen ana makineleri SSH ile tarar |
| `scanAll()` | Birleşik tarama |

`omnitron discover` tarafından kullanılır.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Netron üzerinden süreçler arası olay veri yolu (event bus). Web uygulaması canlı arayüz güncellemeleri için buraya abone olur.

| Yöntem | Etki |
| ------ | ------ |
| `subscribe({channels, ...})` | Bir abone kaydeder; `subscriberId` döndürür |
| `unsubscribe()` | Çağıran bağlantıya ait aboneliği sonlandırır |
| `getStats()` | Abone sayısı |

Her üç yöntem de izleyicilere açıktır. Yayınlama daemon içinde dahili olarak gerçekleşir.

### `OmnitronFleet` — `fleet.rpc-service.ts` {#omnitronfleet--fleetrpc-servicets}

Düğümler arası filo (fleet) işlemleri: düğüm kaydetme, boşaltma (drain) ve rol atama.

| Yöntem | Etki |
| ------ | ------ |
| `listNodes()` | Kayıtlı tüm düğümler |
| `getNode({nodeId})` | Tek bir düğümü inceler |
| `getSummary()` | Toplu sağlık durumu / sayılar |
| `registerNode(registration)` | Filoya bir düğüm ekler |
| `removeNode({nodeId})` | Kaldırır |
| `setRole({nodeId, role})` | Bir düğümün rolünü yükseltir / düşürür |
| `drainNode({nodeId})` | İş yüklerini bir düğümden boşaltır |

Okuma işlemleri (`listNodes`, `getNode`, `getSummary`) `viewer` rolünü gerektirir; değişiklik işlemleri (`registerNode`, `removeNode`, `setRole`, `drainNode`) ise `operator` rolünü gerektirir. Zamanlayıcı (scheduler), yerel canlılık (liveness) bilgisini kendi kaydı üzerine işler.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Etkin sağlık yoklamaları — isteğe bağlı olarak HTTP / TCP / DB kontrolleri çalıştırır.

| Yöntem | Etki |
| ------ | ------ |
| `checkApp({appName, port?})` | Tek bir uygulamayı yoklar |
| `checkApps()` | Her uygulamayı yoklar |
| `checkInfrastructure()` | Postgres / Redis vb. bileşenleri yoklar |
| `checkAll()` | Tam platform sağlık raporu |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Sağlanan (provisioned) altyapı envanteri, konteyner kontrolü ve ana makineye ait ingress yönetimi.

| Yöntem | Etki |
| ------ | ------ |
| `getState()` | Tam altyapı durumu (konteynerler, ortam değişkenleri, ağlar) |
| `listContainers()` | Yönetilen tüm konteynerler |
| `getConnectionInfo({service})` | Mantıksal bir servis için çözümlenmiş ana makine / port / kimlik bilgileri |
| `getContainerLogs({container, tail?})` | Tek bir konteynerin son günlüklerini (tail) alır |
| `startContainer({container})` | Yönetilen bir konteyneri başlatır |
| `stopContainer({container})` | Yönetilen bir konteyneri durdurur |
| `removeContainer({container})` | Yönetilen bir konteyneri kaldırır |
| `reviewStack` | Mevcut bir yığın altyapısını uzlaştırmadan koruma amaçlı inceler |
| `provisionStack` / `inspectHostServices` | Çalıştıran ana makinedeki altyapıyı uzlaştırır veya inceler |
| `observeHostStartup` | Komut satırlarını, günlükleri veya kimlik bilgilerini okumadan seçili ana makine birimlerini yoklar |
| `selectGatewayModule` | Alıcı durdurulmuş durumdayken korunan bir ağ geçidinde incelenen Lua modülünü doğrular ve seçer |
| `configureHostIngress` / `getHostIngress` | Ingress sahipliğini yapılandırır veya yapılandırılmış/gözlemlenen durumu okur |
| `checkHostIngress` / `validateHostIngress` | Önerilen değişikliği inceler ve yayınlama girdilerini doğrular |
| `applyHostIngress` / `removeHostIngress` | Nesil (generation) kontrolleriyle bir sahibin ingress yapılandırmasını yayınlar veya kaldırır |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Beklenen nesil değerini kullanarak bir sahibi geri yükler veya bir devralmayı geri alır |
| `recoverHostIngress` | Kesintiye uğramış bir ingress yayınını kurtarır |

İzleyiciler envanteri ve günlükleri okuyabilir. Konteynerleri başlatma, durdurma ve kaldırma işlemleri operatör veya yönetici yetkisi gerektirir. Bağlantı ayrıntıları, altyapı sağlama (provisioning), ana makine incelemesi ve ağ geçidi seçimi; operatörlere, yöneticilere ve kimliği doğrulanmış makinelere açıktır. Ingress yapılandırması, devralma geri alımı ve kurtarma işlemleri `admin` veya `service_role` yetkisi gerektirir. Bir servis kimlik bilgisi yalnızca kendisini kabul eden yöntemlere erişim sağlar.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes entegrasyonu.

| Yöntem | Etki |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Pod'ları listeler |
| `getPod({name, namespace?})` | Tek bir pod |
| `deletePod({name, namespace?})` | Pod'u siler |
| `getPodLogs({name, namespace?, tail?})` | Günlüklerin son kısmını alır |
| `listDeployments({namespace?})` | Deployment'ları listeler |
| `scaleDeployment({name, replicas, namespace?})` | Ölçeklendirir |
| `restartDeployment({name, namespace?})` | Sıralı yeniden başlatma (rolling restart) |
| `listServices({namespace?})` | Servisleri listeler |
| `execInPod({pod, command, namespace?})` | Pod içinde komut çalıştırır |

`omnitron k8s ...` komutuyla yönetilir. Her yöntem `admin` yetkisi gerektirir.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Günlük (log) sorgulama ve akışı.

| Yöntem | Etki |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Günlükleri filtreler |
| `getLogStats()` | Uygulama bazlı günlük boyutu ve döndürme (rotation) istatistikleri |
| `getIngestionStats()` | Alınan / düşürülen toplamlar ve arabellek derinliği |
| `streamLogs({app?, level?, search?, tail?, since?})` | Son `tail` kaydı, en eskiden yeniye doğru (varsayılan 100) |

`omnitron logs` komutu `queryLogs` veya `streamLogs` yöntemini çağırır. Tam metin filtresinin `grep` değil `search` olduğuna ve `streamLogs`'un bir yoklama (poll) olduğuna dikkat edin — şimdiki zamanda biten bir sayfa döndürür, açık bir abonelik tutmaz.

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
| Geçmiş onarımı (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Paket (bundle) işlemleri | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Uyarı iletim tatbikatı](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Pasif aşama kurtarma | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Sistem dağıtımı ve etkinleştirme | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Yükseltmeler | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Yönetilen arka uç dağıtımı | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Web uygulamasının yeşil/sarı/kırmızı erişilebilirlik çubuklarını çizmek için kullandığı çalışma süresi çubuğu (uptime-bar) mekanizmasını içerir.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Console, CLI ve yerel MCP tarafından paylaşılan Xec ve kabuk otomasyonu. Omnitron 0.4.13'ten itibaren `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` ve çağıran tarafından üretilen kararlı çalıştırma kimlikleri tek bir kalıcı yürütme sözleşmesini paylaşır. Tüm yöntemler `admin` yetkisi gerektirir; insan oturumu servis sınırında yeniden doğrulanır. Değişiklik işlemleri, yürürlüğe girmeden önce bir denetim amacı (audit intent) kaydetmelidir.

| Yöntem | Etki |
| ------ | ------ |
| `createPipeline(definition)` | Bir işlem hattı (pipeline) tanımlar |
| `updatePipeline({id, definition, expectedRevision})` | Kimliğini ve çalıştırma geçmişini koruyarak, incelenen tanımı koşullu olarak değiştirir |
| `getPipeline({id})` | Tek bir işlem hattını, revizyonunu ve koşullu güncelleme yeteneğini okur |
| `listPipelines()` | Kayıtlı tüm tanımları listeler |
| `listWorkspace({project, stack?, limit?})` | Seçili çalışma alanı için tanımları ve geçmiş çalıştırma özetlerini döndürür. Tanımlar güncel hedeflerini, çalıştırmalar ise kabul sırasında kaydedilen hedefleri kullanır. |
| `deletePipeline({id})` | Bir işlem hattını siler |
| `prepareRun({runId, id, expectedRevision, params?})` | Yürütmeden kararlı bir istek kaydeder |
| `startRun({runId, expectedDigest, params?})` | İncelenen isteği bir kez sahiplenir veya mevcut alındısını kurtarır |
| `resumeRun({runId, expectedDigest, params?})` | Tamamlanan işi koruyarak ve belirsiz etkileri engelleyerek incelenen kontrol noktasından (checkpoint) devam eder |
| `reconcileRun({runId})` | Hedef yakınsamasını veya bilinmeyen sonucu koruyarak, dağıtım (dispatch) yapmadan uzak başlatma alındılarını inceler |
| `executePipeline({runId, id, expectedRevision, params?})` | Aynı kararlı çalıştırma kimliği sözleşmesi üzerinden hazırlar ve başlatır |
| `cancelRun({runId})` | İptal talep eder ve sahip olunan yürütmeyi bekler |
| `getRunStatus({runId})` | Sınırlı adım bazlı çıktı ve tanılama bilgileriyle tek bir çalıştırma |
| `listRuns({pipelineId?, limit?})` | Sınırlı geçmiş özetleri; adım çıktısını ve parametreleri hariç tutar |

Yürütme sınırları, revizyon incelemesi, iptal ve hata kurtarma için [Xec otomasyonu](./automation.md) bölümüne bakın. Bir `kind: "release"` adımı bir `PipelineReleaseTarget` taşır: kayıtlı proje, yığın, uygulama, üretici artifakt kimliği ve pakete göre derlenmiş giriş noktası. Yürütülebilir dosyayı doğrulanmış yerleşik sahip (resident owner) sağlar. Deneme bazlı `PipelineReleaseExecution` kayıtları, gözlemlenen kurulum ve sahip kanıtlarını kaydedilmiş tanımdan ayrı tutar. [Sabitlenmiş sürüm adımları](./automation.md#execute-a-pinned-release) bölümüne bakın. Bir alt süreç (child process), güvenilmeyen ajan kodu için bir yalıtım alanı (sandbox) değildir.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` yalnızca yönetici (`admin`) erişimine açıktır:
sınırlandırılmış alt süreçlerde bootstrap bildirimlerini yakalar ve son başarılı
anlık görüntüyü kalıcı olarak kaydeder. Başarısızlık durumunda önceki meta verileri
koruyarak `refreshed` ve uygulama başına `failures` döndürür. Görüntüleyici (`viewer`)
işlemleri olan `getTopology` ve `getTopologyWorkspace`, bootstrap kodunu içe aktarmadan
bildirim kaynağını, yakalama zamanını ve kapsama uyarılarını raporlar. Bkz.
[bildirim kapsamı](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` açık bir görüntüleyici (`viewer`) işlemidir. Saklanan arşiv karma değerlerini (hash) ve bayt sayılarını sürüm kataloğuyla karşılaştırır, değiştirilmiş kurulu giriş noktalarını ve framework derleme meta verilerini raporlar ve hiçbir zaman başlatma makbuzu (launch receipt) oluşturmaz. Düğüm tarafındaki karşılığı olan `OmnitronDaemon.inspectInstalledArtifacts({ names })`, kanonik sahip envanter anahtarlarını kabul eder ve insan okuyucuların yanı sıra kimliği doğrulanmış küme servis kimliklerine de izin verir. Her ikisi de salt okunurdur, sınırlandırılmıştır ve durum yoklamasından (status polling) hariç tutulmuştur. Bkz. [sürüm kanıtları](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` bir görüntüleyici (`viewer`) işlemidir. Uygulama
bootstrap'larını sağlamadan veya içe aktarmadan zaman damgalı ön koşul kontrollerini,
planlanan değişiklikleri ve açıkça doğrulanmamış kapsamı döndürür. İçe aktarılan
yapılandırma adları, Başlat (`Start`) ile aynı çalışma zamanı kapsamına çözümlenir;
rapor herkese açık proje ve yığın adlarını korur. Eşzamanlı okuyucular devam eden
bir incelemeyi paylaşır. Bkz. [başlatma öncesi hazırlık](./console.md#stacks).

Proje ve yığın kayıt defteri sürüm kontrollerini, hesap işlemlerini, altyapı sahipliğini ve düğüm bazlı yaşam döngüsü makbuzlarını sunar.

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
| Geçiş ve kurtarma | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations` |
| Dağıtım | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, review? })`
yalnızca yönetici (`admin`) erişimine açıktır. `review` olmadan, bağlanmış çalışma
kopyası (checkout) ve korunan konteynere karşı iki farklı 40 karakterlik Git commit'i
arasındaki tek bir `lua/*.lua` değişikliği için yerel çalışma ağacı ağ geçidi
yeniden yüklemesini (`operation: 'reload'` veya `'adopt'`) önizler. Döndürülen
64 karakterlik SHA-256 `review` özetini geçirmek, bu tam geçişi uygular ve yerel
yolları, dosya içeriklerini veya işçi (worker) gözlemlerini kaydetmeden
`project.infrastructure.reload-gateway` denetim kaydını oluşturur.

`reviewGatewayPreparation` ve `retryPublishedApplications` (her ikisi de yalnızca
`admin` içindir) reddedilen bir doğrudan ağ geçidi yüklemesinin ardından gözden
geçirilmiş kurtarmayı koordine eder. `reviewGatewayPreparation`, bir ana makine
kiralaması (host lease) altında her iki kurulu uygulama ağacını, doğrudan seçiciyi,
hizmet veren nesli (serving generation) ve reddetme kanıtını doğrular ve
`{ gatewayReview }` döndürür. `gatewayReview` değerini `retryPublishedApplications`
yöntemine geçirmek, uygulamaları yeniden kurmadan, seçiciyi değiştirmeden veya
ağ geçidini yeniden yüklemeden yalnızca statik tek bir yeniden deneme gerçekleştirir.

`updateProject({ name, path })`, proje adını, kayıt geçmişini, etkin yığın
ayarlarını ve çalışma alanı ad alanını koruyarak kayıtlı konumu değiştirir.
Dizin taban adı (basename) bir yeniden adlandırma isteği değildir. Bir projeyi
başka bir sürüm dizinine taşımadan önce çalışan/başlatılan yığınları durdurun.
Yapılandırma bir sonraki başlatmada yeni yoldan yeniden yüklenir. Reddedilen
bir yol kaydı değiştirmeden bırakır. Güncellemeler için değiştirilemez (immutable)
bir sürüm dizini kullanın; aksi halde değiştirilebilir bir `current` sembolik
bağlantısı, süreç tanımları ile kurulu paket kimliklerinin uyuşmamasına neden olabilir.

Roller: tüm okuma işlemleri (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) `viewer`
rolünü gerektirir; `startStack`, `stopStack` ve `resumeInstalledStack` işlemleri `operator`
rolünü; proje CRUD işlemleri (`addProject`, `updateProject`, `removeProject`) ve
yığın CRUD işlemleri (`createStack`, `deleteStack`) ise `admin` rolünü gerektirir.
Hedef değişiklikleri (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) de
`admin` gerektirir. Bunlar çalıştırılabilir dağıtım yapılandırmasını değil, hedef
niyetini kalıcı hale getirir. Bkz. [çalışma alanı sözleşmesi](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` ve
`stopStack({ project, stack, review?, keepInfrastructure? })` aynı katı boolean
modunu paylaşır. Belirtilmediğinde veya `false` olduğunda uygulamalar durdurulduktan
sonra yığının konteynerlerini kaldırır; `true` olduğunda ise konteynerleri ve
sahipliklerini korur. Dizeler, sayılar ve `null` geçersizdir. Bu mod inceleme
özetinin, düğüm planının ve imzalı küme izninin bir parçasıdır; değiştirilmesi
incelemeyi geçersiz kılar. Onaylanmış bir saklama makbuzu `keepInfrastructure: true`,
`keptContainers` ve boş bir `removedContainers` listesi kaydeder. Herkese açık
`stopOperation.keepInfrastructure` alanı, seçilen modu sayfa ve arka uç yeniden
yüklemeleri boyunca taşır. Saklama, sürüm seçimini korur ancak tıpkı tam bir
durdurma gibi otomatik uygulama başlatmayı devre dışı bırakır. Yalnızca yöneticiye
özel bir yürütme yolu eklemez veya bir görüntüleyiciye değişiklik yapma izni vermez.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Şifrelenmiş gizli veri (secret) CRUD işlemleri.

| Yöntem | Etki |
| ------ | ------ |
| `get({key})` | Şifresini çöz ve bir tanesini oku |
| `set({key, value})` | Şifrele ve sakla |
| `delete({key})` | Kaldır |
| `list()` | Anahtarları listele (değerler gizlidir) |

Her zaman `admin` rolüyle sınırlandırılmıştır.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Daemon'lar arası durum senkronizasyonu (servisten servise, küme modunda
kullanılır).

| Yöntem | Etki |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Bekleyen senkronizasyon verilerini çek |
| `issueAlertDrill()` | Kimliği doğrulanmış denetleyici için işçi üzerinde işaretli bir test olayı kuyruğa al |
| `inspectAlertDrill(ticket)` | Orijinal bilet (ticket) için işçi kanıtını oku. Her iki tatbikat yöntemi de `service_role` gerektirir. |
| `ackDrained({ids})` | Çağıranın kalıcı olarak teslim aldığını onayla |
| `getSyncStatus()` | Güncel senkronizasyon durumu |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Saklanan geçmiş metriklerden sınırlandırılmış bir sayfa oku; `admin` veya servis kimliği |
| `acknowledgeReconciliation({proofs})` | Saklanan kanıtları yükle (payload) bağlantılı veritabanı kanıtlarına karşı kapat (yalnızca servis kimliği) |

`drainBuffer` ve `readUnverifiedMetrics` yöneticileri (`admin`) ve kimliği doğrulanmış makineleri kabul eder. Yalnızca `service_role` boşaltılmış bir yığını (batch) onaylayabilir veya geçmiş kanıtları kapatabilir. Yöneticiler, denetleyici üzerindeki `OmnitronNodes.reconcileNodeMetrics` aracılığıyla kayıtları inceler ve onarır. Varsayılan davranış incelemedir. Onarım için `restore: true` geçirin. Denetleyici her yığını kimliği doğrulanmış düğüm bağlantısına bağlar. Tüm Console okuma rolleri ve kimliği doğrulanmış makine `getSyncStatus` çağrısını yapabilir.

Üretim çoğaltması (replication), her bir ikincil düğümden (slave) `drainBuffer`
yığınlarını çekmek için birincil düğümün (master) kimliği doğrulanmış mesh bağlantısını
kullanır. Birincil düğüm, `ackDrained` çağrısını yapmadan önce bir yığını işler;
bekleyen girdiler onaylanana kadar yeniden denenmek üzere kullanılabilir kalır.
Reddedilen girdiler bekleyen durumda kalır. Kalıcı olarak atılan girdiler hata
olarak günlüğe kaydedilir ve açıkça onaylanır.

Çoğaltmayı tanılarken bekleyen girdileri, son onayı, düğüm erişilebilirliğini
ve mesh günlüklerini inceleyin. Kullanılamayan bir okuma boş bir birikim değil,
bilinmeyen bir durumdur.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Ana makine envanteri.

| Yöntem | Etki |
| ------ | ------ |
| `getSnapshot({ fresh? }?)` | Ana makine CPU'su, belleği, bağlama noktaları (mounts), harici arayüzler, konteynerler ve çalışan daemon. Önbelleğe alınmış anlık görüntü eskidiğinde taze (fresh) bir okuma tek bir paylaşılan toplama işlemini bekler. |

Web uygulaması bunu ana makine bilgi kartı (host-info card) için kullanır.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()`, birincil düğümdeki yetkili okuyuculara ve makine eşlerine aktarım (relay) istatistiklerini döndürür. İşçiler günlük ve metrik çoğaltması için kimliği doğrulanmış `OmnitronSync` protokolünü kullanır. Bir denetleyici işlenen (committed) verileri onaylar. Bkz. [çoğaltma kanıtları](./cluster.md).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Denetleyiciler, işçiler ve bağımsız daemon'lar katılımlarını raporlar. Kayıtlı bir denetleyici ek olarak PostgreSQL kiralamasını (lease) raporlar.

| Yöntem | Etki |
| --- | --- |
| `getClusterState()` | Yetki, neden, kalıcı dönem (epoch), kiralama tazeliği, gözlemlenen lider ve eş sayısı |
| `stepDown()` | Yerel olarak yetkiyi düşür ve bu denetleyicinin dönemini (epoch) serbest bırak |
| `isLeader()` | Bu düğümün onaylanmış taze bir kiralamaya sahip olup olmadığı |

Tüm okumalar `viewer`/`operator`/`admin` veya bir kontrol düzlemi (control-plane)
servis kimliği gerektirir. Yetki düşürme (`stepDown`) bir yönetici (`admin`)
gerektirir. Önceki anonim oylama ve kalp atışı (heartbeat) yöntemleri kaldırılmıştır.
Bir kiralama gözlemi uzak etkiler için bir çit (fence) değildir; bkz. [küme koordinasyonu](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Dağıtık iz (trace) alma + sorgulama.

| Yöntem | Etki |
| ------ | ------ |
| `ingestSpan(span)` | Tek bir span gönder |
| `ingestBatch({spans})` | Birden fazla gönder |
| `getTrace({traceId})` | Tek bir iz |
| `queryTraces(filter)` | Servis / süre / durum / zaman aralığına göre filtrele |
| `getServiceMap()` | Türetilmiş servis çağrı topolojisi |

## Yetkilendirme rolleri özeti {#auth-role-recap}

| Rol         | Üyeler                             | Tipik yetki |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Salt okunur inceleme |
| `operator`  | `operator`, `admin`                | Yaşam döngüsü + ölçeklendirme |
| `admin`     | yalnızca `admin`                   | Rastgele komut yürütme, otomasyon, SSH, kapatma, gizli veriler (secrets), rol değişiklikleri |
| anonim      | soket erişimine sahip herkes       | `ping` ve herkese açık oturum açma/oturum uç noktaları |

Aynı servis üzerindeki yöntemler rol açısından farklılık gösterebilir:
- `OmnitronAuth.signIn` anonimdir;
  `OmnitronAuth.getActiveSessions` kimliği doğrulanmış herhangi bir çağıran
  gerektirir (`@Public({ auth: true })`) ve çağıranın kendi kimliği üzerinde
  çalışır — yönetici (`admin`) kısıtlamasına tabi değildir.
- `OmnitronProject.listProjects` `viewer` yetkisindedir;
  `OmnitronProject.startStack` `operator` yetkisindedir; `OmnitronProject.deleteStack`
  `admin` yetkisindedir.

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

## Anti-pattern'ler {#anti-patterns}

- **RBAC olmadan genel TCP düzlemi üzerinden durum değiştiren metotları çağırmak.** Operatör düzeyindeki metotlar uygulama durumunu değiştirir — yalnızca uygun kimlik doğrulama arkasında dışa açın.
- **RPC üzerinden uzun süren çağrılar yapmak.** Bazı metotlar (dağıtım, yedek geri yükleme) dakikalarca sürebilir — uzun süre açık tutulan bir RPC yerine fire-and-forget kalıplarını (çalıştırmayı başlatın; durumu periyodik sorgulayın) tercih edin.
- **Daemon'a kimlik doğrulaması olmadan telemetri göndermek.** Yönetilen worker'lar replikasyon kayıtlarını outbox'larında tutar. Teslimatı kayıtlı düğüm ve kalıcılık makbuzları (persistence receipts) üzerinden izleyin.
- **`OmnitronSync` servisini genel bir API gibi kullanmak.** Bu, daemon'lar arası iç altyapıdır. Yapısı sürümler arasında önceden haber verilmeksizin değişebilir.

## Sürüm ve denetim servisleri {#release-and-audit-services}

`OmnitronRelease`; `preflight`, `list`, `get`, `getLog`, `builds`, `getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` ve `deployments` metotlarını sunar. Operatörler bir derlemeyi başlatmadan önce istenen proje revizyonundaki test seçimini incelemek için `previewTests` metodunu kullanabilir. Derleme yürütmesi ve artifact durumu, dağıtım geçmişinden ayrıdır. İş akışı için [Sürümler ve doğrulama](./releases.md) sayfasına bakın.

`OmnitronAudit`, her ikisi de yöneticilere kısıtlı olan `available` ve `list` metotlarını dışa açar. Boş bir sonucu hiçbir işlemin gerçekleşmediğinin kanıtı olarak yorumlamadan önce kullanılabilirliği kontrol edin. Denetim izi (audit trail), kontrol düzlemi değişikliklerini kimin talep ettiğini ve sonuçlarını kaydeder.

## Konsol yönetimi ve SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. İşlemler (transactions), denetim ve iptal için [Konsol erişimi](./access.md) sayfasına bakın.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Sahiplik, sunucu doğrulaması ve sınırlı ikili (binary) G/Ç için [SSH çalışma alanı](./terminal.md) sayfasına bakın. Her iki servis de master üzerinde kayıtlıdır; uygulama kullanıcı yönetimi API'leri değildir.

## Dosya çalışma alanı servisleri {#file-workspace-services}

| Dosya | Servis kimliği | Metotlar | Rol kapısı |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | yönetici + aktif insan oturumu / güvenilir yerel CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | kimliği doğrulanmış ağ (mesh) servis kimliği |

`OmnitronFiles`, yalnızca master'a özel yönetici API'sidir: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Her çağrı insan yetkisini yeniden doğrular; değişiklikler ve içerik okumaları denetim amacı (audit intent) gerektirir.

`OmnitronFileNode.invoke` her düğümde çalışır ve v1 tipli dosya protokolünü yalnızca kimliği doğrulanmış kontrol düzlemi servis eşleri (peers) için kabul eder. İşletim sistemi erişimini, özel hazırlama (staging) alanını ve kalıcı yazma makbuzlarını uygular. Bir tarayıcı veya uygulama RPC proxy'si değildir. Bkz. [Dosya çalışma alanı](./files.md).

`OmnitronProject` içindeki alıcı durdurma, devam ettirme, yönlendirme ve devretme (handoff) işlemleri yalnızca kimliği doğrulanmış bir makine kimlik bilgisini kabul eder. `stopStack` ve `resumeInstalledStack`, bunları bir operatör adına koordine eder. Düğümler bir etkiyi uygulamadan önce sahipliği ve kabul koşullarını doğrular. Kalıcı makbuzları, bir aktarım kesintisinden sonra denetleyici (controller) tarafından erişilebilir olur.

## Ayrıca bakınız {#see-also}

- [Daemon](./daemon.md) — `OmnitronDaemon` servisi + kimlik doğrulama modeli
- [Mimari](./architecture.md) — bu servislerin nerede yaşadığı
- [CLI](./cli.md) — çoğu komut doğrudan buradaki bir metotla eşleşir
- [Konsol](./console.md) — web uygulaması aynı servisleri kullanır
