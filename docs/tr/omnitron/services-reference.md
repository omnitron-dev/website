---
sidebar_position: 6
id: "tr/omnitron/services-reference"
slug: "/tr/docs/omnitron/services-reference"
title: "Servis referansı"
description: "Daemon tarafından sunulan tüm RPC servisleri — adlar, metotlar ve roller."
locale: "tr"
canonicalId: "omnitron/services-reference"
canonicalSha256: "26d180535d4e0957"
---

# Servis referansı {#services-reference}

Aşağıda [indekslenmiş kaynak](../reference/api-index.mdx) için servis kimliğini ve genel metot sayısını inceleyebilirsiniz. Bir istemcinin hangi çağrıları yapabileceğini roller, aktarım kısıtlamaları ve etkin modüller belirler. Yerel bir yönetici ile kayıtlı bir eş (peer), bir akış aktarımını gözden geçirmek için farklı servisler kullanır. [Daemon kimlik doğrulaması](./daemon.md#auth-flow)

Bu sayfayı web sitesi deposunun kök dizininden, örnek yolu ayrı olarak edindiğiniz
Omni kaynak kod diziniyle değiştirerek yeniden doğrulayın:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Bu kontrol, daemon'dan ve içe aktarılan Titan sağlık servisinden her bir servis sınıfını ve kendi `@Public` metotlarını okur, ardından bunları tabloyla karşılaştırır. Bkz.
[kaynak kodu edinme talimatları](../community/contributing.md#work-on-the-documentation).

## Hızlı indeks {#quick-index}

| Dosya | Servis kimliği (Netron) | Metotlar | Rol denetimi (tipik) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | kontrol düzlemi okuması (durum); yerel Unix yöneticisi (kontrol adresi ve Console yayını) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (etkin izinler) + admin (hesaplar) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + canlı insan oturumu / güvenilir yerel CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 8 | viewer (okuma) + operator (değişiklik) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | karma (5 allowAnonymous; 2 kimlik doğrulamalı) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (okuma) + admin (değişiklik) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (geçmiş) + operator (dağıtım/geri alma) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (abone olma, abonelikten çıkma, istatistikler) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Viewer okumaları ve operator envanter değişiklikleri |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 12 | Operator'lar grafikleri önizler ve oda önerileri gönderir. Yöneticiler etkinleştirmeleri ve teslimatları yönetir. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Yönetici hazırlar, davet eder, iptal eder, teslim eder ve alıcı denetleyicinin alındısını kontrol eder. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Eş yoklaması ve alındısı için kayıtlı servis kimliği ve aktarım kabulü. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Viewer envanteri, operator konteyner kontrolü, kısıtlı ana makine ve ağ geçidi eylemleri |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | günlük sorguları ve istatistikler için viewer, `readLocalLaunchLogs` için `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Viewer envanteri, operator paket işlemleri, admin onarımı, tatbikatlar ve sistem geçişleri |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Her işlem kendi kayıtlı kimliğini, imzasını veya seremoniye özgü kanıtını doğrular. [Sahip kurtarma](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + canlı insan oturumu / güvenilir yerel CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 80 | Viewer okumaları ve incelemeleri, operator başlatma/durdurma, yönetici kayıt yönetimi, alıcı protokolünü çalıştıran makine kimlik bilgileri |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Viewer envanteri, operator test önizlemesi, günlükler, derleme ve tasdik, admin temizleme ve geçersiz kılmalar |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Özel yerel Unix soketi üzerinden örnek yöneticisi. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Operator oda eylemleri, tur kapsamlı araçlar ve yerel bağlı bağdaştırıcılar. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Kontrol düzlemi okumaları, kısıtlı onarım ve yalnızca makineye özel tatbikat işlemleri |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 1 | Kimlik doğrulamalı aktarım istatistikleri |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (okuma); operator/admin (veri alımı) |

Küme katılımı denetleyicilerde, worker'larda ve tek başına çalışan daemon'larda sunulur:

| Dosya | Servis kimliği (Netron) | Metotlar | Rol denetimi |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | kimlik doğrulamalı okumalar ve yönetici çekilmesi |

Ayrıca çekirdek denetleyici:

| Dosya | Servis kimliği | Metotlar | Rol denetimi |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | karma — bkz. [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Daemon, rol korumalı metrik arayüzünü (facade) sunar ve Titan sağlık servisini içe aktarır:

| Dosya | Servis kimliği | Metotlar | Rol denetimi |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Viewer/kontrol düzlemi okumaları (`getStorageStatus` dahil); operator/kontrol düzlemi `flush`; admin `cleanup` ve `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | herkese açık `live` ve `ready`, 5 ayrıntılı metot kontrol düzlemi okuma erişimi gerektirir |

`OmnitronMetrics` her metot için yetkilendirme gerektirir. Belirli bir daemon'ın kimliği doğrulanmamış bir bağlantıya hangi tanılama metotlarını açtığını kontrol etmek için `omnitron doctor` komutunu kullanın. Gözlemlenen açık yüzeyi `auth.anonymous-surface` olarak raporlar.

## Adlandırma kuralı {#naming-convention}

Çoğu servis kimliği, sürüm son eki olmadan `Omnitron<Subsystem>` PascalCase
biçimini kullanır. `Health@1.0.0` bunun istisnasıdır ve yeniden
adlandırılmayacaktır: bu kimlik, modülü içe aktaran her uygulama için
`@omnitron-dev/titan-health` tarafından bildirilen Netron'un kendi sürümlenmiş
biçimidir; dolayısıyla bunu değiştirmek Omnitron'un yetkisinde değildir.
Sorgularken sürüm son ekini dahil ederek kullanın.

## `availableServices` neleri listeler {#what-availableservices-lists}

Bir `query_interface` çağrısı başarısız olduğunda, daemon sahip olduğu kimlikleri
günlüğe yazar. Bu liste bu sayfanın bir **üst kümesidir**: yönetilen uygulamalar
kendi servislerini aynı Netron kayıt defterine kaydeder. Bir uygulama, daemon'ın
kendi servislerinin yanı sıra `TransformWorker` servisini de kaydedebilir.
Bu listede bir adın bulunması onun bir daemon servisi olduğunun kanıtı değildir;
bu sayfada yer almaması da bir eksiklik olduğu anlamına gelmez.

Servisleri Netron'un standart arayüz mekanizması üzerinden sorgulayın:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI ve web uygulaması arka planda tam olarak bunu yapar. Tiplendirilmiş istemci
arayüzleri `@omnitron-dev/omnitron/dto/services` alt yolundan yayımlanır
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); diğer servisler
`queryInterface(serviceId)` aracılığıyla tipsiz olarak sorgulanabilir.

## Servis bazında özet {#per-service-summary}

Her alt bölüm doğrudan çağırabileceğiniz metotları listeler. Tam parametre ve
dönüş tipleri için `src/services/<name>.rpc-service.ts` dosyasına ve içe
aktardığı `src/shared/dto/` tiplerine başvurun.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Operatör tarafından tanımlanan eşikler için uyarı kuralları ve teslimatı
(metriğin bir değeri aşması, uygulamanın N kez çökmesi vb.).

| Metot | İşlev |
| ------ | ------ |
| `getRules()` | Tüm uyarı kuralları |
| `createRule(...)` | Yeni bir kural tanımla |
| `updateRule({id, updates})` | Bir kuralı güncelle |
| `deleteRule({id})` | Bir kuralı kaldır |
| `getEvents({ruleId?, status?, limit?})` | Tetiklenen uyarı olayları |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Onaylandı olarak işaretle |
| `getActiveAlerts()` | Şu anda tetiklenen, çözülmemiş uyarılar |
| `getSummary()` | Toplam sayılar (açık / onaylanmış / çözülmüş) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Kullanıcı kimlik doğrulaması, oturum yönetimi, JWT üretimi.

| Metot | İşlev |
| ------ | ------ |
| `signIn(credentials)` | Oturum başlatır; JWT + oturum kimliği döndürür |
| `validateToken({token})` | Bir JWT'yi doğrular; talepleri döndürür |
| `validateSession({sessionId})` | Bir oturum kimliğini doğrular |
| `refreshSession({sessionId})` | Oturum geçerlilik süresini yeniler |
| `signOut({sessionId})` | Oturumu sonlandırır |
| `getActiveSessions()` | Çağıranın kendi etkin oturumlarını listeler |
| `changePassword({oldPassword, newPassword})` | Self-servis parola değişikliği |

`signIn`, `validateToken`, `validateSession`, `refreshSession` ve
`signOut` metotlarının tümü `allowAnonymous` olarak işaretlidir (oturum kimliği /
belirteç zaten kimlik bilgisidir). `getActiveSessions` ve `changePassword` ise
`@Public({ auth: true })` şeklindedir — kendi kimliği üzerinde işlem yapan, kimliği
doğrulanmış herhangi bir çağıran tarafından kullanılabilir (yönetici kısıtlamasına
tabi değildir).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Veritabanı yedekleme, geri yükleme ve zamanlama.

| Metot | İşlev |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Tek bir veritabanının tek seferlik yedeğini alma |
| `createArtifactBackup({project, stack, kind, bucket?})` | Bir yığının `storage-objects` (açık bucket) veya `tor-keys` verilerini yakalama |
| `createAllBackups(...)` | Kayıtlı tüm veritabanlarını yedekleme |
| `createFullBackup(...)` | Veritabanı dışı durumları da içeren tam yedekleme |
| `listBackups({database?})` | Kullanılabilir yedekleri listeleme |
| `restoreBackup({backupId, operationId?})` | Bir yedekten geri yükleme |
| `deleteBackup({backupId})` | Bir yedek dosyasını silme |
| `setSchedule({database, cron})` | Yinelenen yedeklemeleri yapılandırma |
| `getSchedule({database})` | Geçerli zamanlamayı okuma |
| `listSchedules()` | Yapılandırılmış tüm zamanlamalar |
| `getBackupStatus()` | Etkin veritabanı aktarım bütçesi, zamanlama sonuçları, sonraki çalışmalar ve yığın kapsamı |
| `removeSchedule({database})` | Bir zamanlamayı kaldırma |
| `listOperations()` | İncelenmiş bilinmeyen yedekler dahil, bekleyen yedekleme ve geri yükleme alındıları |
| `getOperation({id})` | Tutulan bir işlem alındısını okuma veya yoksa `null` döndürme |
| `cancelOperation({id, revision})` | Tam olarak incelenen işlem revizyonunun iptalini isteme |
| `reconcileOperation({id, revision})` | Arka uç sahipliği kaybolduktan sonra tutulan yürütme kanıtlarını inceleme; etkiyi asla yeniden oynatmaz |
| `acknowledgeUnknownBackup({id, revision, reason})` | Bilinmeyen sonucu ve geri yükleme kısıtlamasını korurken yeni bir yedeklemeye izin veren yönetici kararını kaydetme; 0.4.13 sürümünden itibaren kullanılabilir |

`omnitron backup` komutları tarafından yönlendirilir. Okuma işlemleri (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) `viewer` rolünü
gerektirir; her değişiklik işlemi ise `admin` yetkisi ister.

Bir işlem kimliği tek bir denemeyi tanımlar;
aynı kimliği yeniden kullanmak yedeklemeyi veya geri yüklemeyi tekrar çalıştırmaz.
İptal veya mutabakat öncesinde en son alındıyı okuyun: değişmiş bir revizyon reddedilir.
Tamamlanma doğrulanmadığı sürece iptal işlemi `cancelling` veya `unknown`
döndürebilir ve geri yükleme tarafından halihazırda uygulanmış veritabanı yazmalarını
geri almaz. Mutabakat, kayıtlı yürütme kaynağını gözlemler; eksik bir süreçten
başarı çıkarımı yapamaz veya doğrulanmamış bir işlemi yeniden oynatamaz. Yönetici
incelemesi kimliği doğrulanmış aktörü ve tam revizyonu kaydeder; bir arşivi
sertifikalandırmaz veya bir yürütücüyü durdurmaz. Çevrimiçi/çevrimdışı kabul ve
uyumlu çalışma zamanı gereksinimi için bkz. [bilinmeyen yedek incelemesi](./cli.md#backup-unknown-review).

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Uygulama bazlı eski işlem kayıtlarına uyumluluk erişimi.

| Yöntem | Etki |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Reddeder: sürüm/yığın (release/stack) dağıtım iş akışını kullanın |
| `rollback({app, deployedBy?})` | Herhangi bir değişiklik yapılmadan önce reddeder; yığın iş akışı üzerinden önceki sürümü seçin |
| `getHistory({app?, limit?})` | Saklanan eski işlem kayıtları; etiketler artifakt kanıtı değildir |
| `listDeployableApps()` | Boş liste: kurulu bir uygulama bazlı artifakt yürütücüsü yoktur |

Geçmiş strateji etiketleri, uygulanmış bir devreye alımın kanıtı olarak değil, kaydedilmiş istekler olarak saklanır.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Docker ve SSH genelinde Omnitron tarafından yönetilen hedeflerin keşfi.

| Yöntem | Etki |
| ------ | ------ |
| `discoverContainers()` | Yerel Docker'ı tara |
| `discoverNodes({hosts})` | Verilen ana makineleri SSH ile tara |
| `scanAll()` | Birleşik tarama |

`omnitron discover` tarafından kullanılır.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Netron üzerinden süreçler arası olay veriyolu (event bus). Web uygulaması
canlı arayüz güncellemeleri için buraya abone olur.

| Yöntem | Etki |
| ------ | ------ |
| `subscribe({channels, ...})` | Bir abone kaydeder; `subscriberId` döndürür |
| `unsubscribe()` | Çağıran bağlantıya ait aboneliği sonlandırır |
| `getStats()` | Abone sayısı |

Üç yöntemin tamamı izleyicilere (`viewer`) açıktır. Yayınlama işlemi daemon'a dahildir.

### `OmnitronFleet` — `fleet.rpc-service.ts` {#omnitronfleet--fleetrpc-servicets}

Düğümler arası filo (fleet) işlemleri: düğüm kaydetme, tahliye etme (drain), rol atama.

| Yöntem | Etki |
| ------ | ------ |
| `listNodes()` | Kayıtlı tüm düğümler |
| `getNode({nodeId})` | Tek bir düğümü incele |
| `getSummary()` | Toplu sağlık durumu / sayılar |
| `registerNode(registration)` | Filoya bir düğüm ekle |
| `removeNode({nodeId})` | Kaldır |
| `setRole({nodeId, role})` | Bir düğümü yükselt / düşür |
| `drainNode({nodeId})` | Bir düğümdeki iş yüklerini tahliye et |

Okuma işlemleri (`listNodes`, `getNode`, `getSummary`) `viewer` rolünü,
yazma işlemleri (`registerNode`, `removeNode`, `setRole`, `drainNode`) ise
`operator` rolünü gerektirir. Zamanlayıcı (scheduler), yerel canlılık durumunu kendi kaydı üzerinde tutar.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Aktif sağlık yoklamaları — isteğe bağlı olarak HTTP / TCP / DB kontrollerini çalıştırır.

| Yöntem | Etki |
| ------ | ------ |
| `checkApp({appName, port?})` | Tek bir uygulamayı yokla |
| `checkApps()` | Her uygulamayı yokla |
| `checkInfrastructure()` | Postgres / Redis vb. bileşenleri yokla |
| `checkAll()` | Tam platform sağlık raporu |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Sağlanmış altyapı envanteri, konteyner kontrolü ve ana makine sahipliğinde giriş yönlendirmesi (host-owned ingress).

| Yöntem | Etki |
| ------ | ------ |
| `getState()` | Tam altyapı durumu (konteynerler, ortam değişkenleri, ağlar) |
| `listContainers()` | Yönetilen tüm konteynerler |
| `getConnectionInfo({service})` | Mantıksal bir servis için çözümlenmiş ana makine / port / kimlik bilgileri |
| `getContainerLogs({container, tail?})` | Bir konteynerin günlüklerinin son satırlarını getir |
| `startContainer({container})` | Yönetilen bir konteyneri başlat |
| `stopContainer({container})` | Yönetilen bir konteyneri durdur |
| `removeContainer({container})` | Yönetilen bir konteyneri kaldır |
| `reviewStack` | Mevcut bir yığın altyapısını uzlaştırmadan (reconcile) koruma amacıyla incele |
| `provisionStack` / `inspectHostServices` | Yürütücü ana makinede altyapıyı uzlaştır veya incele |
| `observeHostStartup` | Komut satırlarını, günlükleri veya kimlik bilgilerini okumadan seçili ana makine birimlerini yokla |
| `selectGatewayModule` | Alıcı durdurma (recipient stop) altında korunan bir ağ geçidinde incelenmiş Lua modülünü doğrula ve seç |
| `configureHostIngress` / `getHostIngress` | Ingress sahipliğini yapılandır veya yapılandırılmış/gözlemlenen durumu oku |
| `checkHostIngress` / `validateHostIngress` | Önerilen değişikliği incele ve yayınlama girdilerini doğrula |
| `applyHostIngress` / `removeHostIngress` | Nesil (generation) kontrolleriyle bir sahibin ingress yapılandırmasını yayınla veya kaldır |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Beklenen nesli kullanarak bir sahibi geri yükle veya bir devralmayı geri al |
| `recoverHostIngress` | Kesintiye uğramış bir ingress yayınlamasını kurtar |

İzleyiciler envanteri ve günlükleri okuyabilir. Konteynerleri başlatmak, durdurmak ve kaldırmak
için operatör veya yönetici yetkisi gerekir. Bağlantı ayrıntıları, sağlama (provisioning), ana makine
incelemesi ve ağ geçidi seçimi; operatörlere, yöneticilere ve kimliği doğrulanmış
makinelere açıktır. Ingress yapılandırması, devralma geri alma ve kurtarma işlemleri `admin`
veya `service_role` yetkisi gerektirir. Bir servis kimlik bilgisi yalnızca kabul ettiği yöntemlere izin verir.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes entegrasyonu.

| Yöntem | Etki |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Pod'ları listele |
| `getPod({name, namespace?})` | Tek bir pod |
| `deletePod({name, namespace?})` | Pod sil |
| `getPodLogs({name, namespace?, tail?})` | Günlüklerin son satırlarını getir |
| `listDeployments({namespace?})` | Deployment'ları listele |
| `scaleDeployment({name, replicas, namespace?})` | Ölçekle |
| `restartDeployment({name, namespace?})` | Sıralı yeniden başlatma (rolling restart) |
| `listServices({namespace?})` | Servisleri listele |
| `execInPod({pod, command, namespace?})` | Pod içinde komut çalıştır |

`omnitron k8s ...` tarafından yürütülür. Her yöntem `admin` yetkisi gerektirir.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Günlük sorgulama + akış (streaming).

| Yöntem | Etki |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Günlükleri filtrele |
| `getLogStats()` | Uygulama bazlı günlük boyutu + döndürme (rotation) istatistikleri |
| `getIngestionStats()` | Alınan / düşürülen toplamlar ve tampon derinliği |
| `streamLogs({app?, level?, search?, tail?, since?})` | En eskiden en yeniye son `tail` kaydı (varsayılan 100) |

`omnitron logs`, `queryLogs` veya `streamLogs` yöntemini çağırır. Tam metin
filtresinin `grep` değil `search` olduğuna ve `streamLogs`'un bir yoklama
(poll) olduğuna dikkat edin — şu ana kadar olan bir sayfa döndürür, açık bir
abonelik tutmaz.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Kayıtlı bir makineyi kontrol etmek, sağlık geçmişini incelemek veya yazılımını yönetmek için `OmnitronNodes` kullanın. İşlem sırası için [Linux dağıtımı ve kurtarma](./cluster.md#linux-system-delivery) bölümüne bakın.

| Yöntem kategorisi | Yöntemler |
| --------------- | ------- |
| Envanter | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Kontroller | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Geçmiş | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Çeşitli | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Uzak daemon | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Ağ örgüsü (mesh) ve telemetri | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Geçmiş onarımı (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Paket (bundle) işlemleri | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Uyarı iletim tatbikatı](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Pasif aşama kurtarma | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Sistem dağıtımı ve etkinleştirme | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Yükseltmeler | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Yönetilen arka uç (backend) devreye alımı | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Web uygulamasının yeşil/sarı/kırmızı erişilebilirlik çubuklarını çizmek için kullandığı
çalışma süresi çubuğu (uptime-bar) mekanizmasını içerir.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Console, CLI ve yerel MCP tarafından paylaşılan Xec ve kabuk otomasyonu. Omnitron 0.4.13'ten itibaren `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` ve çağıran tarafından oluşturulan kararlı çalıştırma kimlikleri (run ID) tek bir kalıcı yürütme sözleşmesini paylaşır. Tüm yöntemler `admin` yetkisi gerektirir; insan oturumu servis sınırında yeniden doğrulanır. Değişiklikler etkili olmadan önce bir denetim amacı (audit intent) kaydetmelidir.

| Yöntem | Etki |
| ------ | ------ |
| `createPipeline(definition)` | Bir pipeline tanımla |
| `updatePipeline({id, definition, expectedRevision})` | İncelenen tanımı, kimliğini ve çalıştırma geçmişini koruyarak koşullu olarak değiştir |
| `getPipeline({id})` | Tek bir pipeline'ı, revizyonunu ve koşullu güncelleme yeteneğini oku |
| `listPipelines()` | Kayıtlı tüm tanımları listele |
| `listWorkspace({project, stack?, limit?})` | Seçili çalışma alanı için tanımları ve geçmiş çalıştırma özetlerini döndür. Tanımlar güncel hedeflerini, çalıştırmalar ise kabul anında kaydedilen hedefleri kullanır. |
| `deletePipeline({id})` | Bir pipeline'ı sil |
| `prepareRun({runId, id, expectedRevision, params?})` | Kararlı bir isteği yürütmeden kalıcı olarak kaydet |
| `startRun({runId, expectedDigest, params?})` | İncelenen isteği tek seferlik sahiplen veya mevcut makbuzunu kurtar |
| `resumeRun({runId, expectedDigest, params?})` | Tamamlanan işleri koruyarak ve belirsiz etkileri engelleyerek incelenen kontrol noktasından devam et |
| `reconcileRun({runId})` | Uzak başlatma makbuzlarını gönderim yapmadan incele; hedef yakınsamasını veya bilinmeyen sonucu koru |
| `executePipeline({runId, id, expectedRevision, params?})` | Aynı kararlı run-ID sözleşmesi üzerinden hazırla ve başlat |
| `cancelRun({runId})` | İptal isteğinde bulun ve sahip olunan yürütmeyi bekle |
| `getRunStatus({runId})` | Sınırlı adım bazlı çıktı ve tanılama bilgileriyle tek bir çalıştırma |
| `listRuns({pipelineId?, limit?})` | Sınırlı geçmiş özetleri; adım çıktısını ve parametreleri hariç tutar |

Yürütme sınırları, revizyon incelemesi, iptal ve hata kurtarma için [Xec otomasyonu](./automation.md) sayfasına bakın. `kind: "release"` adımı bir `PipelineReleaseTarget` taşır: kayıtlı proje, yığın, uygulama, üretici artifakt kimliği ve pakete göre derlenmiş giriş noktası. Doğrulanmış yerleşik sahip (resident owner) çalıştırılabilir dosyayı sağlar. Deneme bazlı `PipelineReleaseExecution` kayıtları, gözlemlenen kurulum ve sahip kanıtlarını kaydedilen tanımdan ayrı tutar. Bkz. [sabitlenmiş sürüm adımları](./automation.md#execute-a-pinned-release). Bir alt süreç, güvenilmeyen ajan kodu için bir sandbox değildir.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` yalnızca yöneticiye (admin) açıktır: sınırlandırılmış alt süreçlerde önyükleme (bootstrap) bildirimlerini yakalar ve son başarılı anlık görüntüyü kalıcı olarak saklar. Başarısızlık durumunda önceki üst veriyi koruyarak `refreshed` ve uygulama başına `failures` döndürür. Görüntüleyici (viewer) yöntemleri olan `getTopology` ve `getTopologyWorkspace`, önyükleme kodunu içe aktarmadan bildirim kaynağını, yakalama zamanını ve kapsama uyarılarını raporlar. Bkz. [bildirim kapsamı](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` açık bir görüntüleyici işlemidir. Saklanan arşiv karmalarını (hash) ve bayt sayılarını sürüm kataloğuyla karşılaştırır, değiştirilmiş kurulu giriş noktalarını ve framework derleme üst verilerini raporlar ve hiçbir zaman başlatma makbuzu (launch receipt) oluşturmaz. Düğüm tarafındaki karşılığı olan `OmnitronDaemon.inspectInstalledArtifacts({ names })`, kurallı sahip envanter anahtarlarını kabul eder ve insan okuyucuların yanı sıra kimliği doğrulanmış küme servis kimliklerine de izin verir. Her ikisi de salt okunurdur, sınırlandırılmıştır ve durum yoklamasından (status polling) hariç tutulur. Bkz. [sürüm kanıtları](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` bir görüntüleyici işlemidir. Uygulama önyüklemelerini sağlamadan veya içe aktarmadan zaman damgalı ön koşul kontrollerini, planlanan değişiklikleri ve açıkça doğrulanmamış kapsamı döndürür. İçe aktarılan yapılandırma adları Başlatma (Start) ile aynı çalışma zamanı kapsamına çözümlenir; rapor herkese açık proje ve yığın (stack) adlarını korur. Eşzamanlı okuyucular devam eden (in-flight) bir incelemeyi paylaşır. Bkz. [başlatma öncesi hazırlık](./console.md#stacks).

Proje ve yığın kayıt defteri; sürüm kontrollerini, hesap işlemlerini, altyapı sahipliğini ve düğüm başına yaşam döngüsü makbuzlarını sunar.

| Yöntem kategorisi | Yöntemler |
| ----------------- | --------- |
| Projeler | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Proje uygulamaları ve topoloji | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Hedef çalışma alanı | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Yığın envanteri | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Yaşam döngüsü | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Altyapı sahipliği | `refreshInfrastructureOwnership`, `revalidateStack`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Ana bilgisayar yapılandırması | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Yığın hesapları | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Alıcı durdurma ve devam ettirme | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Alıcı yönlendirme ve devretme | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Yerleştirme | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Sürüm hazırlığı | `prepareRemoteReleaseSource`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Taşıma ve kurtarma | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations` |
| Dağıtım | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`updateProject({ name, path })`, proje adını, kayıt geçmişini, etkin yığın ayarlarını ve çalışma alanı ad alanını koruyarak kayıtlı konumu değiştirir. Dizin temel adı (basename) bir yeniden adlandırma isteği değildir. Bir projeyi başka bir sürüm dizinine taşımadan önce çalışan/başlatılmakta olan yığınları durdurun. Yapılandırma bir sonraki başlatmada yeni yoldan yeniden yüklenir. Reddedilen bir yol, kaydı değiştirmeden bırakır. Güncellemeler için değişmez (immutable) bir sürüm dizini kullanın; aksi halde değiştirilebilir bir `current` sembolik bağlantısı, süreç tanımları ile kurulu paket kimliklerinin uyuşmamasına neden olabilir.

Roller: tüm okuma işlemleri (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) `viewer` rolünü gerektirir; `startStack`, `stopStack` ve `resumeInstalledStack` işlemleri `operator`; proje CRUD (`addProject`, `updateProject`, `removeProject`) ve yığın CRUD (`createStack`, `deleteStack`) işlemleri ise `admin` rolünü gerektirir. Hedef mutasyonları (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) da `admin` gerektirir. Bunlar yürütülebilir dağıtım yapılandırmasını değil, hedef niyeti (target intent) kalıcı olarak saklar. Bkz. [çalışma alanı sözleşmesi](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` ve `stopStack({ project, stack, review?, keepInfrastructure? })` aynı katı boolean modunu paylaşır. Belirtilmediğinde veya `false` olduğunda uygulamalar durduktan sonra yığının konteynerlerini kaldırır; `true` olduğunda ise konteynerleri ve sahipliklerini korur. Dizeler, sayılar ve `null` geçersizdir. Bu mod inceleme özetinin (review digest), düğüm planının ve imzalı küme izninin bir parçasıdır; değiştirilmesi incelemeyi geçersiz kılar. Onaylanmış bir saklama makbuzu `keepInfrastructure: true`, `keptContainers` ve boş bir `removedContainers` listesi kaydeder. Herkese açık `stopOperation.keepInfrastructure`, seçilen modu sayfa ve arka uç yeniden yüklemeleri boyunca taşır. Saklama, tıpkı tam durdurma gibi sürüm seçimini korur ancak otomatik uygulama başlatmayı devre dışı bırakır. Yalnızca yöneticiye özel bir yürütme yolu eklemez veya bir görüntüleyiciye değişiklik yapma izni vermez.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Şifrelenmiş gizli veri (secret) CRUD işlemleri.

| Yöntem | Etki |
| ------ | ---- |
| `get({key})` | Şifresini çöz ve bir tanesini oku |
| `set({key, value})` | Şifrele ve sakla |
| `delete({key})` | Kaldır |
| `list()` | Anahtarları listele (değerler gizli) |

Her zaman `admin` rolüyle sınırlandırılmıştır.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Daemon'lar arası durum senkronizasyonu (küme modunda kullanılan servisten servise iletişim).

| Yöntem | Etki |
| ------ | ---- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Bekleyen senkronizasyon verilerini çek |
| `issueAlertDrill()` | Kimliği doğrulanmış denetleyici (controller) için çalışan düğümde (worker) işaretli bir test olayı kuyruğa al |
| `inspectAlertDrill(ticket)` | Orijinal bilet (ticket) için çalışan kanıtlarını oku. Her iki tatbikat (drill) yöntemi de `service_role` gerektirir. |
| `ackDrained({ids})` | Çağıranın kalıcı olarak teslim aldığını onayla |
| `getSyncStatus()` | Geçerli senkronizasyon durumu |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Saklanan geçmiş metriklerin sınırlandırılmış bir sayfasını oku; yönetici veya servis kimliği gerektirir |
| `acknowledgeReconciliation({proofs})` | Saklanan kanıtları yüke bağlı (payload-bound) veritabanı kanıtlarıyla mutabakatını sağla (yalnızca servis kimliği) |

`drainBuffer` ve `readUnverifiedMetrics` yöneticileri ve kimliği doğrulanmış makineleri kabul eder. Boşaltılmış bir toplu işlemi yalnızca `service_role` onaylayabilir veya geçmiş kanıtların mutabakatını tamamlayabilir. Yöneticiler kayıtları denetleyici üzerindeki `OmnitronNodes.reconcileNodeMetrics` aracılığıyla inceler ve onarır. Varsayılan davranış incelemedir. Onarım için `restore: true` geçirin. Denetleyici her toplu işlemi kendi kimliği doğrulanmış düğüm bağlantısına bağlar. Tüm Console okuma rolleri ve kimliği doğrulanmış makine `getSyncStatus` yöntemini çağırabilir.

Üretim çoğaltması (replication), her bir ikincil (slave) düğümden `drainBuffer` toplu işlemlerini çekmek için ana (master) düğümün kimliği doğrulanmış mesh bağlantısını kullanır. Ana düğüm `ackDrained` çağrısı yapmadan önce bir toplu işlemi içeri alır; bekleyen girişler onaylanana kadar yeniden deneme için erişilebilir kalır. Reddedilen girişler beklemeye devam eder. Kalıcı olarak atılan girişler hata olarak günlüğe kaydedilir ve açıkça onaylanır.

Çoğaltmayı tanılarken bekleyen girişleri, son onayı, düğüm erişilebilirliğini ve mesh günlüklerini inceleyin. Kullanılamayan bir okuma değeri boş bir birikmiş iş (backlog) değil, bilinmeyen durumdur.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Ana bilgisayar (host) envanteri.

| Yöntem | Etki |
| ------ | ---- |
| `getSnapshot({ fresh? }?)` | Ana bilgisayar CPU, bellek, bağlama noktaları, harici arayüzler, konteynerler ve çalışan daemon. Önbelleğe alınmış anlık görüntü eskidiğinde `fresh` okuması paylaşılan tek bir toplama işlemini bekler. |

Web uygulaması bunu ana bilgisayar bilgisi (host-info) kartı için kullanır.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()`, ana düğüm üzerindeki yetkili okuyuculara ve makine eşlerine aktarım (relay) istatistiklerini döndürür. Çalışanlar (worker) günlük ve metrik çoğaltması için kimliği doğrulanmış `OmnitronSync` protokolünü kullanır. Bir denetleyici, işlenmiş (committed) verileri onaylar. Bkz. [çoğaltma kanıtları](./cluster.md).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Denetleyiciler, çalışanlar ve tek başına çalışan (standalone) daemon'lar katılımlarını raporlar. Kayıtlı bir denetleyici ek olarak PostgreSQL kirasını (lease) da raporlar.

| Yöntem | Etki |
| --- | --- |
| `getClusterState()` | Yetki, neden, kalıcı dönem (epoch), kira tazeliği, gözlemlenen lider ve eş sayısı |
| `stepDown()` | Yerel olarak rütbe düşür ve bu denetleyicinin dönemini serbest bırak |
| `isLeader()` | Bu düğümün onaylanmış taze bir kiraya sahip olup olmadığı |

Tüm okuma işlemleri viewer/operator/admin veya bir kontrol düzlemi servis kimliği gerektirir. Görevden çekilme (`stepDown`) yönetici gerektirir. Eski anonim oylama ve nabız (heartbeat) yöntemleri kaldırılmıştır. Bir kira gözlemi uzak etkiler için bir bariyer (fence) değildir; bkz. [küme koordinasyonu](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Dağıtık izleme (trace) toplama + sorgulama.

| Yöntem | Etki |
| ------ | ---- |
| `ingestSpan(span)` | Tek bir span gönder |
| `ingestBatch({spans})` | Birden fazla gönder |
| `getTrace({traceId})` | Tek bir iz |
| `queryTraces(filter)` | Servis / süre / durum / zaman aralığına göre filtrele |
| `getServiceMap()` | Türetilmiş servis çağrı topolojisi |

## Yetkilendirme rolü özeti {#auth-role-recap}

| Rol         | Üyeler                             | Tipik yetkinlik |
| ----------- | ---------------------------------- | --------------- |
| `viewer`    | `viewer`, `operator`, `admin`      | Salt okunur inceleme |
| `operator`  | `operator`, `admin`                | Yaşam döngüsü + ölçeklendirme |
| `admin`     | yalnızca `admin`                   | İsteğe bağlı yürütme, otomasyon, SSH, kapatma, gizli veriler, rol değişiklikleri |
| anonim      | soket erişimi olan herkes          | `ping` ve herkese açık oturum açma/oturum uç noktaları |

Aynı servisteki yöntemler rol bakımından farklılık gösterebilir:
- `OmnitronAuth.signIn` anonimdir;
  `OmnitronAuth.getActiveSessions` kimliği doğrulanmış herhangi bir çağıranı
  (`@Public({ auth: true })`) gerektirir, çağıranın kendi kimliği üzerinde çalışır
  — yönetici ile sınırlandırılmamıştır.
- `OmnitronProject.listProjects` `viewer`;
  `OmnitronProject.startStack` `operator`; `OmnitronProject.deleteStack`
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

Aynı kod, URL'yi (`tcp://server:9700`) değiştirerek uzak bir daemon'a karşı da çalışır.

## Anti-desenler {#anti-patterns}

- **RBAC olmadan herkese açık TCP düzlemi üzerinden mutasyon yapan yöntemleri çağırmak.** Operatör düzeyindeki yöntemler uygulama durumunu değiştirir — yalnızca uygun kimlik doğrulama arkasında sunun.
- **RPC üzerinde uzun süren çağrılar.** Bazı yöntemler (dağıtım, yedek geri yükleme) dakikalarca sürebilir — uzun süre açık tutulan bir RPC yerine ateşle-ve-unut (fire-and-forget) kalıplarını (çalıştırmayı başlatın; durumu yoklayın) tercih edin.
- **Daemon'a kimliği doğrulanmamış telemetri göndermek.** Yönetilen çalışanlar (worker) çoğaltma girişlerini giden kutularında (outbox) tutar. Teslimatı kayıtlı düğüm ve onun kalıcılık makbuzları üzerinden izleyin.
- **`OmnitronSync` servisini herkese açık bir API olarak ele almak.** Bu, daemon'dan daemon'a çalışan bir alt yapıdır. Yapısı sürümler arasında bildirim yapılmaksızın değişebilir.

## Sürüm ve denetim servisleri {#release-and-audit-services}

`OmnitronRelease`; `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` ve
`deployments` metotlarını sağlar. Operatörler, bir derleme (build) başlatmadan önce istenen
proje revizyonundaki test seçimini incelemek için `previewTests` metodunu kullanabilir. Derleme yürütmesi ve yapıt (artifact) durumu, dağıtım
geçmişinden ayrıdır. İş akışı için [Sürümler ve doğrulama](./releases.md) sayfasına bakın.

`OmnitronAudit`, her ikisi de yöneticilere kısıtlı olan `available` ve `list` metotlarını sunar.
Boş bir sonucu hiçbir işlem yapılmadığının kanıtı olarak yorumlamadan önce
kullanılabilirliği kontrol edin. Denetim kaydı (audit trail), kontrol düzlemi
değişikliklerini kimin talep ettiğini ve sonuçlarını kaydeder.

## Console yönetimi ve SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. İşlemler, denetim ve oturum iptali için [Console erişimi](./access.md) sayfasına bakın.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Sahiplik, ana makine (host) doğrulaması ve sınırlı ikili G/Ç (bounded binary I/O) için [SSH çalışma alanı](./terminal.md) sayfasına bakın. Her iki servis de bir master üzerinde kayıtlıdır; uygulama kullanıcı yönetimi API'leri değildirler.


## Dosya çalışma alanı servisleri {#file-workspace-services}

| Dosya | Servis kimliği | Metotlar | Rol kontrolü |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | yönetici + canlı insan oturumu / güvenilen yerel CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | kimliği doğrulanmış mesh servis kimliği |

`OmnitronFiles`, yalnızca master üzerinde çalışan yönetici API'sidir: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Her çağrı insan yetkisini yeniden doğrular; değişiklikler (mutations) ve içerik okumaları denetim amacı (audit intent) gerektirir.

`OmnitronFileNode.invoke` her düğüm (node) üzerinde çalışır ve v1 tipli dosya protokolünü yalnızca kimliği doğrulanmış kontrol düzlemi servis eşleri (peers) için kabul eder. İşletim sistemi erişimini, özel hazırlamayı (private staging) ve kalıcı yazma makbuzlarını (durable write receipts) uygular. Bir tarayıcı veya uygulama RPC vekili (proxy) değildir. Bkz. [Dosya çalışma alanı](./files.md).


`OmnitronProject` içindeki alıcı durdurma, devam ettirme, yönlendirme ve devretme (handoff) işlemleri yalnızca kimliği doğrulanmış bir makine kimlik bilgisini kabul eder.
`stopStack` ve `resumeInstalledStack`, bunları bir operatör adına koordine eder.
Düğümler bir etkiyi uygulamadan önce sahipliği ve kabulü (admission) doğrular. Kalıcı
makbuzları, bir aktarım kesintisinden sonra denetleyici (controller) tarafından erişilebilir durumdadır.

## Ayrıca bakınız {#see-also}

- [Daemon](./daemon.md) — `OmnitronDaemon` servisi + kimlik doğrulama modeli
- [Mimari](./architecture.md) — bu servislerin bulunduğu yer
- [CLI](./cli.md) — çoğu komut doğrudan buradaki bir metotla eşleşir
- [Console](./console.md) — web uygulaması aynı servisleri kullanır
