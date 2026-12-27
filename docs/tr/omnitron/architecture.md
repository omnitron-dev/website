---
sidebar_position: 2
id: "tr/omnitron/architecture"
slug: "/tr/docs/omnitron/architecture"
title: "Mimari"
description: "Bir Omnitron düğümüne, owner ve guardian bileşenlerine, özel filo yönetimine, veri akışlarına ve güncelleme sınırlarına yönelik resimli rehber."
locale: "tr"
canonicalId: "omnitron/architecture"
canonicalSha256: "ec1dffaf3c549fa7"
---

# Bir düğümün içinde. Filonuzun genelinde. {#inside-a-node-across-your-fleet}

Bir **düğüm (node)**, bir Omnitron örneği çalıştıran makinedir. Bir **yığın (stack)**, bir proje için seçilmiş uygulamalar ve altyapı kümesidir. İş istasyonunuz kendi yığınlarını ve uzak düğümleri yönetebilir; adanmış bir yönetim sunucusu da açık bir dizüstü bilgisayara bağlı kalmadan aynı işi yapabilir.

Kontrol düzlemi sizin kurulumunuza aittir. Sizinle bu makineler arasında Omnitron tarafından işletilen bir bulut gerekmez. Operasyonel verilerin nereye gittiğini öğrenmek için [gizlilik ve sahiplik](../foundations/privacy.md) belgesine, Titan, Netron, Prism ve Lumen bileşenlerinin denetleyicinin (supervisor) etrafında nasıl konumlandığını görmek için [tam yığın haritası](../foundations/architecture.md) belgesine bakın.

## Tek düğüm, üç ayrı görev {#component-map}

**Yerleşik modda (resident mode)** backend yönetim isteklerini kabul eder, owner uygulamaları denetler ve guardian da backend'i denetler. Bu görevlerin ayrılması, uyumlu bir backend güncellemesinin çalışmakta olan uygulama süreçlerini korumasını sağlar.

```mermaid
flowchart TB
  Human["CLI / Console / agent"]
  subgraph Node["One machine under your control"]
    OS["OS service manager"]
    Guardian["Guardian"]
    Backend["Management backend"]
    Owner["Execution owner"]
    Apps["Services and workers"]
    State[("Control state and journals")]
    Infra[("Databases and storage")]
    OS -->|Independent service| Guardian
    OS -->|Independent service| Owner
    Guardian -->|Start and recover| Backend
    Backend -->|Fenced Netron RPC| Owner
    Owner -->|Start, observe and stop| Apps
    Backend --> State
    Owner --> State
    Backend -.->|Provision| Infra
    Apps -->|Application data| Infra
  end
  Human -->|Management API| Backend
```

Durum silindiri birkaç depoyu bir arada gruplar; tek bir paylaşılan işlem (transaction) değildir. Her bileşen kendi kalıcı kayıtlarının sahibidir. Docker, PostgreSQL ve uygulama verilerinin kendi yaşam döngüleri vardır.

| Bileşen | Yalın görevi | Ne anlama gelmez |
| --- | --- | --- |
| **Backend** | Komutları alır, yetkiyi denetler; projeleri, sürümleri ve tanılamaları yönetir | Her uygulamanın üst süreci (parent) olması gereken süreç |
| **Owner** | Uygulama süreçlerini, worker'ları, havuzları ve geliştirme izleyicilerini (watch) tutar | Bir yönetici hesabı veya proje sahibi |
| **Guardian** | Seçili backend neslini denetim altında tutar ve değiştirilmesini koordine eder | İkinci bir makine veya yüksek erişilebilirlik kümesi |
| **İşletim sistemi servis yöneticisi** | Ana makinede owner ve guardian'ı bağımsız olarak denetler | Ana makineyi veya diskini kaybetmeye karşı koruma |
| **Console** | Backend gözlemlerini gösterir ve yetkili istekleri gönderir | Bağımsız bir uygulama durumu kaynağı |

Varsayılan **bağlı mod (coupled mode)** yürütmeyi backend sürecinin içinde tutar. Yerleşik modun uygulamayı koruyan backend değiştirme özelliğine sahip değildir. Yerleşik modu ilk kez etkinleştirmek bir uygulama yeniden başlatması gerektirir. Yönetilen yerleşik denetim şu anda macOS ve Linux'u hedeflemektedir. Bir güncelleme yolu seçmeden önce [devir sözleşmesini](./backend-handoff.md) okuyun.

## Hata sınırlarını inceleyin {#failure-boundaries}

<RuntimeArchitecture hydrate="visible" locale="tr" />

Bunlar makinelerinize canlı bir bağlantı değil, açıklayıcı senaryolardır. Kaybedilen bir kontrol bağlantısı durduruldu değil, **bilinmiyor** anlamına gelir. Owner'ı değiştirmek yalnızca backend'i değiştirmekten ayrı bir işlemdir ve bir uygulama bakım penceresi gerektirir.

## Console'daki yürütme kartını okuma {#console-execution-card}

`Owner PID 12871 · epoch 134 · active` gibi bir kart için:

| Alan | Anlamı | Nasıl kullanılır |
| --- | --- | --- |
| **Owner PID** | O makinedeki owner süreç kimliği (PID) | İlgili süreci tanılamak için; tek başına bir PID kalıcı bir kimlik değildir |
| **Epoch** | Yerel owner/denetleyici yetki devrinin bir nesli | Eski yetkiyi o an kabul edilen yetki devrinden ayırmak için; bir paket sürümü veya uygulama yeniden başlatma sayacı değildir |
| **Active** | Söz konusu yürütme kontrolü yetkisinin aşaması | Her uygulamanın sağlıklı olduğunu kanıtlamaz |
| **Bağımsız işletim sistemi denetimi** | Owner ve guardian ana makinede ayrı servis denetimine sahiptir | Bir backend yeniden başlatmasının uygulama süreç ağacını sonlandırması gerekmez |
| **Guardian PID** | Backend nesillerini denetleyen yerel süreç | Backend denetimini uygulama denetiminden ayrı olarak tanılamak için |
| **Son owner gözlemi** | Backend'in en son ne zaman bir owner gözlemi aldığı | Güncelliği değerlendirmek için; bayatlamış bir gözlem süreçlerin durduğuna dair kanıt değildir |

Uygulama ve yığın adları kendi projeleri tarafından seçilir. Bu diyagramda ek roller değildirler. Uygulama sağlığı, sürüm doğrulaması ve denetleyici bağlantısı ayrı gözlemlerdir.

## Bir iş istasyonundan özel bir filoya {#cluster-subsystem}

```mermaid
flowchart TB
  Engineer["Engineer: browser, CLI or mobile browser"]
  subgraph Control["Choose where management runs"]
    Workstation["Workstation controller"]
    Server["Always-on controller in management network"]
  end
  subgraph Fleet["Your enrolled nodes"]
    A["Node A: backend, owner, applications"]
    B["Node B: backend, owner, applications"]
    C["Node C: backend, owner, applications"]
  end
  Engineer -->|Option A| Workstation
  Engineer -->|Option B| Server
  Workstation -->|Configured authenticated connections| A
  Server -->|Configured authenticated connections| B
  Server -->|Configured authenticated connections| C
  A -.->|Configured operational data path| Storage
  B -.->|Configured operational data path| Storage
  C -.->|Configured operational data path| Storage
  Storage[("Your controller database and release storage")]
```

Bunlar iki rakip denetleyici oluşturmaya yönelik bir talimat değil, yerleşim seçenekleridir. Bir denetleyici topolojisi ve yetki politikası seçin. DMZ'deki bir denetleyicinin kayıtlı düğümlerine açık güvenlik duvarı yönlendirmelerine ihtiyacı vardır; bir ana makineyi DMZ'ye koymak tek başına bir güvenlik sınırı oluşturmaz.

**Filo (Fleet)** envanter ve uzak işlemleri sağlar. **Küme koordinasyonu (Cluster coordination)** isteğe bağlı olarak PostgreSQL destekli bir yetki kiralaması (authority lease) sunar. İkisi de bir veritabanını otomatik olarak taşımaz, çalışan süreçleri başka bir ana makineye geçirmez veya ağ bölünmesi altında tüm işlemleri güvenli hale getirmez. Her işlem alıcı tarafında yetki kontrolleri ve gözlemlenmiş bir sonuç gerektirir. [Küme rehberi](./cluster.md) uygulanan sözleşmeleri açıklar.

Bir tarayıcıyı kapatmak veya iş istasyonu bağlantısını kaybetmek, uzak bir düğümdeki yerleşik uygulamaları tek başına durdurmaz. Canlı yönetim ve gözlemler için bağlantının geri gelmesi gerekir. Uygulamalar ayrıca kendi veri ve ağ bağımlılıklarına tabi olmaya devam eder.

## Bir başlatma isteğini takip etme {#orchestrator-subsystem}

```mermaid
sequenceDiagram
  participant User as CLI / Console / agent
  participant Backend as Backend
  participant Owner as Resident owner
  participant App as Application
  User->>Backend: Start the selected project and stack
  Backend->>Backend: Check authority, configuration and release selection
  Backend->>Owner: Scoped launch request with current authority
  Owner->>Owner: Validate intent and launch generation
  Owner->>App: Start the selected runtime
  App-->>Owner: Process and declared readiness observations
  Owner-->>Backend: Observed execution result
  Backend-->>User: Result and release evidence
```

Orkestratör seçilen uygulama grafiğini çözümler ve süreçlerini başlatır. Geliştirme modu kaynakları derleyip değişiklikleri izleyebilir; seçili bir sürüm ise saklanan yapısını (artifact) çalıştırır. Başarılı bir fork işlemi, geçen bir sağlık yoklaması (health probe) ve doğrulanmış bir sürüm birbirinden farklı iddialardır. Gönderilen bir komutu doğrudan başarı olarak değerlendirmek yerine ortaya çıkan gözlemleri kullanın.

## Düğüme yapılan bağlantılar {#the-three-planes}

Netron RPC sözleşmelerini sağlar. Aktarım katmanları ve çağıran kimliği bir istemcinin bunlara nasıl ulaşacağını belirler; bir uygulama RPC servisi ile yönetim API'si ayrı yetki sınırlarına sahiptir.

### Yerel yönetim soketi {#1-management-plane--unixomnitrondaemonsock}

Yerel yönetim yolu normalde `~/.omnitron/daemon.sock` konumudur. Dosya sistemi izinleri erişimi örnek hesabıyla sınırlar. Yerel soket erişimi ayrıcalıklıdır; yalnızca yerel olduğu için güvenilmeyen bir süreçle paylaşmayın.

### Uzak RPC {#2-public-tcp-plane--tcp00009700}

Yapılandırılmış TCP dinleyicisi kimliği doğrulanmış uzak istemcilere hizmet verir. Varsayılan ana makine ayarı `127.0.0.1`'dir; kullanılabilir bir uzak dağıtım için bilinçli bir dinleyici ve ağ politikası gerekir. RPC kimlik doğrulaması aktarım şifrelemesi değildir: dağıtıma uygun güvenli ağı veya aktarım katmanını yapılandırın.

### Tarayıcı RPC {#3-http--ws-plane--http00009800}

Standart barındırılan Console kurulumunda nginx web paketini sunar ve Netron HTTP ile WebSocket isteklerini backend'e vekil (proxy) olarak iletir. `httpPort: 9800` ile genel Console `9800` portunda, backend köprü portları ise `9801` ve `9802` portlarındadır. Seçilen ana makine ve portlar için [yapılandırma rehberini](./configuration.md) kullanın; bu sayılar genel internete açılmayı şart koşmaz.

### Kimlik doğrulama ve roller {#auth-model--three-roles}

Daemon'ın `viewer`, `operator` ve `admin` rolleri yönetim yöntemlerini denetler. Kimlik doğrulama uç noktalarının kendi politikası vardır. İstek ister CLI'dan, ister Console'dan, ister bir aracı (agent) bağdaştırıcısından gelsin aynı backend kontrolleri uygulanır. Bkz. [kimlik doğrulama ve RBAC](./auth-rbac.md).

## Başlatma, değiştirme ve kurtarma {#daemon-lifecycle}

Yerleşik başlangıç owner, guardian ve seçilen backend'i kurar, kalıcı proje niyetini uzlaştırır ve uygulamaları gözlemler. Uyumlu bir backend devri adayı kontrol eder, bir kontrol noktası kaydeder, kontrolü aktarır ve owner hayatta kalırken kurtarmayı doğrular.

Bir **owner güncellemesi** uygulama yürütme ana makinesini durdurur ve yeniden oluşturur. Planı; yeniden başlatılacak yığınları, durdurulmuş bırakılacakları, korunacak altyapıyı ve kurtarma için gereken önceki yapıları (artifacts) açıkça belirtmelidir. Bir backend geri alması (rollback) bir uygulama veritabanı geçişini geri alamaz. Tam bir ana makine arızası, yalnızca Console'u yeniden bağlamayı değil, ana makineyi ve kalıcı verilerini geri yüklemeyi gerektirir.

### Süreç kimliği {#pid-manager}

PID dosyaları ve özel çalışma zamanı kayıtları yerel süreçleri tanımlar. İşlemler ayrıca owner kimliğine, yetki nesline ve çalışma zamanı kanıtlarına bağlanır. Yeniden kullanılan bir PID, önceki sürecin hayatta kaldığının kanıtı olarak değerlendirilmemelidir.

### Kalıcı durum {#state-store--statejson}

Kontrol durumu SQLite tabanlıdır. Backend'in `data/daemon-state.db` dosyası kayıtları ve niyeti saklar; yerleşik yürütmenin kendi `execution/state.db` dosyası vardır. Çalışma zamanı seçicisinin ayrı bir `runtime/state.db` dosyası bulunur. Günlük teslimi ayrı günlük dosyaları (journals) kullanır. Eski `state.json` ayarı mevcut yetkili depolama modeli değil, eski durumlar için bir içe aktarma yoludur.

Kalıcı hale getirilen niyet neyin çalışması gerektiğini söyler. Süreç gözlemleri gerçekte neyin görüldüğünü söyler. Kaydedilmiş bir gözlem, bir sürecin şu anda hayatta olduğunu kanıtlayamaz. Bilinmeyen bir sonucu çözmek için kontrol durumunu silmeyin.

### Zamanlanmış işler {#daemon-scheduler}

Zamanlanmış tanılamalar, yedeklemeler ve uzlaştırma işlemlerinin kendi yürütme ve kaynak maliyetleri vardır. Güncelleme kabulü, denetleyicilerini emekliye ayırmadan önce bekleyen işlemleri kontrol eder. Uzun süren işler sınırlandırılmış yürütme ve kaydedilmiş bir sonuç gerektirir; tek başına periyodik bir zamanlayıcı kalıcı zamanlama değildir.

## Altyapı ayrı bir yaşam döngüsü olarak kalır {#infrastructure-subsystem}

Backend bildirilen kaynakları çözümler ve ilgili altyapı sağlayıcısını çağırır. Docker konteynerleri ve birimleri (volumes) yönetir; bir veritabanı kendi kalıcı kayıtlarını yönetir. Uygulama owner'ı ise uygulama yürütmesini yönetir.

Gözden geçirilmiş bir uygulama yeniden başlatması mevcut konteynerleri ve verileri koruyabilir. Bir altyapı bildirim değişikliği ayrı bir konteyner güncellemesi gerektirebilir. Tüm yeniden başlatmaların aynı etkiye sahip olduğunu varsaymak yerine plandaki yerel kaynak kimliğini, birim korumasını ve yedek kurtarmasını kontrol edin. Bkz. [altyapı](./infrastructure.md) ve [sürüm hazırlığı](./release-readiness.md).

## Operatör servisleri ve Console {#built-in-rpc-services}

Proje, sürüm, yedekleme, dosya, terminal ve izleme servisleri kapsamı belirlenmiş backend işlemlerini sunar. [Servis referansı](./services-reference.md) bu yöntemlerin sözleşmelerini listeler; kullanılabilirlik daemon rolüne ve yapılandırmaya bağlıdır.

### Console barındırma {#webapp-host}

Console bir Prism/React istemcisidir. Ön yüzü bir uygulama sürümünden bağımsız olarak değiştirilebilir, ancak ön yüz/backend sözleşmesi uyumlu kalmalıdır. Tabloları ve sağlık kartları, bu gözlemlerin güncel olup olmadığı da dahil olmak üzere backend gözlemlerini gösterir.

## Operasyonel verileri takip etme {#data-flow--log-shipping}

```mermaid
flowchart LR
  App["Application output"] --> Journal[("Local delivery journal")]
  Journal --> Files["Rotated log files"]
  Journal --> Backend["Backend collector"]
  Backend --> Store[("Configured log storage")]
  Store -.->|Optional fleet replication| Controller[("Your controller database")]
```

Teslimat tüketicileri kendi ilerlemelerini onaylar. Gerekli tüketiciler teslimatı onaylayana kadar kayıtların saklanması gerekir. Bu nedenle bağlantısı kesilmiş bir toplayıcı birikmeye yol açabilir ve disk alanı tüketebilir. Bu veri, zorunlu bir sağlayıcı analiz akışı değil, kendi depolama politikanız kapsamındaki operasyonel veridir.

### Metrikler {#data-flow--metrics-aggregation}

Süreç gözlemleri yerel geçmişe ve bir çoğaltma giden kutusuna (replication outbox) girer. Denetleyici bekleyen kayıtları çeker ve ortaya çıkan geçmişi kalıcı hale getirir. Bir grafik eksik örnekleri sağlıklı bir sıfır değerinden ayırt etmelidir. [Gözlemlenebilirlik rehberi](./observability.md) toplama, saklama ve depolama tanılamalarını kapsar.

### Küme yetkisi {#data-flow--leader-election-cluster-mode}

Etkinleştirildiğinde PostgreSQL, denetleyici kiralamasının (lease) edinilmesini ve yenilenmesini sıraya koyar. Bunun epoch değeri küme yetkisine aittir ve Console'da gösterilen yerel owner epoch değerinden farklıdır. Desteklenen alıcılar korumalı etkileri gerçekleştirmeden önce yetkiyi doğrular. Bu, bağımsız bir fikir birliği çoğunluğu veya genel bir otomatik yük devretme garantisi değildir. Bkz. [yetki ve etki çitlemesi](./cluster.md#authority-and-effect-fencing).

### Kontrol depolaması ve uygulama depolaması {#database-and-diagnostics-boundaries}

Kontrol düzlemi veritabanı işlemleri ve gözlemleri saklar. Uygulama veritabanı ise o uygulamanın kayıtlarını saklar. Bir veritabanını tanılarken projeyi ve yığını seçin; yeşil görünen bir denetleyici veritabanı, bir proje veritabanının erişilebilir, sağlıklı veya yedeklenmiş olduğunu kanıtlamaz.

## Parçaları birleştirme {#putting-it-together}

[Yapılandırma](./configuration.md) ve [proje/yığın modeli](./projects.md) ile başlayın, ardından bir [sürüm iş akışı](./releases.md) seçin. Denetleyici güncellemeleri için [backend değiştirme](./backend-handoff.md) rehberini, yürütme ana makinesinin değişmesi gerektiğinde ise bunun ayrı owner geçiş prosedürünü kullanın. [Dayanıklı kontrol düzlemi tasarımı](./resilient-control-plane.md) önerileri ve yetenek eksiklerini açıkça işaretler; her kurulum tarafından halihazırda sağlanan garantilerin bir listesi değildir.
