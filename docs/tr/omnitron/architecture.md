---
sidebar_position: 2
id: "tr/omnitron/architecture"
slug: "/tr/docs/omnitron/architecture"
title: "Mimari"
description: "Bir Omnitron düğümünü, owner ve guardian bileşenlerini, özel filo yönetimini, veri akışlarını ve güncelleme sınırlarını anlatan görsel rehber."
locale: "tr"
canonicalId: "omnitron/architecture"
canonicalSha256: "66d8a820409a23ab"
---

# Düğümün içinde. Filonuz genelinde. {#inside-a-node-across-your-fleet}

**Düğüm (node)**, bir Omnitron örneği çalıştıran makinedir. **Yığın (stack)** ise bir proje için seçilmiş uygulamalar ve altyapı kümesidir. İş istasyonunuz kendi yığınlarını ve uzak düğümleri yönetebilir; adanmış bir yönetim sunucusu da açık bir dizüstü bilgisayara bağlı kalmadan aynı işlemi yapabilir.

Kontrol düzlemi kendi kurulumunuza aittir. Sizinle bu makineler arasında Omnitron tarafından işletilen bir bulut gerekmez. Operasyonel verilerin nereye gittiğini öğrenmek için [gizlilik ve sahiplik](../foundations/privacy.md) belgesine; Titan, Netron, Prism ve Lumen'in süpervizörün etrafında nasıl konumlandığını görmek için [tam yığın haritası](../foundations/architecture.md) belgesine bakın.

## Tek düğüm, üç farklı görev {#component-map}

**Yerleşik modda (resident mode)** backend yönetim isteklerini kabul eder, owner uygulamaları denetler ve guardian da backend'i denetler. Bu görevleri ayırmak, uyumlu bir backend güncellemesinin çalışan uygulama süreçlerini korumasını sağlar.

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

Durum silindiri birkaç depoyu gruplar; tek bir paylaşılan işlem (transaction) değildir. Her bileşen kendi kalıcı kayıtlarının sahibidir. Docker, PostgreSQL ve uygulama verilerinin kendi yaşam döngüleri vardır.

| Bileşen | Yalın dille görevi | Ne anlama gelmez |
| --- | --- | --- |
| **Backend** | Komutları alır, yetkiyi denetler, projeleri, sürümleri ve tanılamaları yönetir | Her uygulamanın üst süreci (parent) olması gereken süreç |
| **Owner** | Uygulama süreçlerini, worker'ları, havuzları ve geliştirme izleyicilerini (watch) barındırır | Bir yönetici hesabı veya bir proje sahibi |
| **Guardian** | Seçili backend neslini denetim altında tutar ve değiştirilmesini koordine eder | İkinci bir makine veya yüksek erişilebilirlik kümesi |
| **İS servis yöneticisi** | Ana makinede owner ve guardian'ı bağımsız olarak denetler | Ana makineyi veya diskini kaybetmeye karşı koruma |
| **Console** | Backend gözlemlerini gösterir ve yetkilendirilmiş istekler gönderir | Bağımsız bir uygulama durumu kaynağı |

Varsayılan **bağlı mod (coupled mode)** yürütmeyi backend sürecinin içinde tutar. Yerleşik moddaki uygulamayı koruyarak backend değiştirme özelliğine sahip değildir. Yerleşik modu ilk kez etkinleştirmek uygulama yeniden başlatması gerektirir. Yönetilen yerleşik denetim şu anda macOS ve Linux'u hedeflemektedir. Bir güncelleme yolu seçmeden önce [devir sözleşmesini](./backend-handoff.md) okuyun.

## Hata sınırlarını keşfedin {#failure-boundaries}

<RuntimeArchitecture hydrate="visible" locale="tr" />

Bunlar açıklayıcı senaryolardır, makinelerinize canlı bir bağlantı değildir. Kaybedilen bir kontrol bağlantısı durdurulduğu değil, **bilinmiyor** olduğu anlamına gelir. Owner'ı değiştirmek yalnızca backend'i değiştirmekten ayrı bir işlemdir ve bir uygulama bakım penceresi gerektirir.

## Console'daki yürütme kartını okuma {#console-execution-card}

`Owner PID 12871 · epoch 134 · active` gibi bir kart için:

| Alan | Anlamı | Nasıl kullanılır |
| --- | --- | --- |
| **Owner PID** | O makinedeki owner süreç kimliği (PID) | İlgili süreci tanılamak için kullanılır; tek başına bir PID kalıcı bir kimlik değildir |
| **Epoch** | Yerel owner/denetleyici yetki tahsisinin bir nesli | Eski yetkiyi o anda kabul edilen tahsisten ayırır; bir paket sürümü veya uygulama yeniden başlatma sayacı değildir |
| **Active** | Söz konusu yürütme kontrolü tahsisinin aşaması | Her uygulamanın sağlıklı olduğunu kanıtlamaz |
| **Independent OS supervision** | Owner ve guardian'ın ayrı ana makine servis denetimine sahip olması | Bir backend yeniden başlatmasının uygulama süreç ağacını sonlandırması gerekmez |
| **Guardian PID** | Backend nesillerini denetleyen yerel süreç | Backend denetimini uygulama denetiminden ayrı olarak tanılamak için kullanılır |
| **Last owner observation** | Backend'in en son ne zaman bir owner gözlemi aldığı | Güncelliği değerlendirmek için kullanılır; bayat bir gözlem süreçlerin durduğunun kanıtı değildir |

Uygulama ve yığın adları kendi projeleri tarafından seçilir. Bu diyagramda ek roller değildirler. Uygulama sağlığı, sürüm onayı ve denetleyici bağlantısı ayrı gözlemlerdir.

## İş istasyonundan özel filoya {#cluster-subsystem}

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

Bunlar yerleştirme seçenekleridir; birbiriyle rekabet eden iki denetleyici oluşturma talimatı değildir. Bir denetleyici topolojisi ve yetki politikası seçin. DMZ içindeki bir denetleyici, kayıtlı düğümlerine giden açık güvenlik duvarı rotalarına ihtiyaç duyar; bir ana makineyi DMZ'ye koymak tek başına bir güvenlik sınırı oluşturmaz.

**Filo (Fleet)** envanter ve uzak operasyonlar sağlar. **Küme koordinasyonu (Cluster coordination)** isteğe bağlı olarak PostgreSQL destekli bir yetki kiralaması (lease) sağlar. İkisi de otomatik olarak bir veritabanını taşımaz, çalışan süreçleri başka bir ana makineye geçirmez veya ağ bölünmesi altında tüm operasyonları güvenli hale getirmez. Her işlem, alıcı tarafında yetki denetimleri ve gözlemlenmiş bir sonuç gerektirir. Uygulanan sözleşmeler [küme rehberinde](./cluster.md) açıklanmaktadır.

Tarayıcıyı kapatmak veya bir iş istasyonu bağlantısını kaybetmek, uzak bir düğümdeki yerleşik uygulamaları tek başına durdurmaz. Canlı yönetim ve gözlemler için bağlantının geri dönmesi gerekir. Uygulamalar ayrıca kendi veri ve ağ bağımlılıklarına tabi olmaya devam eder.

## Bir başlatma isteğini takip edin {#orchestrator-subsystem}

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

Orkestratör seçilen uygulama grafiğini çözümler ve süreçlerini başlatır. Geliştirme modu kaynakları derleyebilir ve değişiklikleri izleyebilir; seçilen bir sürüm ise saklanan artefaktını çalıştırır. Başarılı bir fork işlemi, başarılı bir sağlık yoklaması ve onaylanmış bir sürüm birbirinden farklı iddialardır. Gönderilen bir komutu doğrudan başarı saymak yerine ortaya çıkan gözlemleri kullanın.

## Düğüme yapılan bağlantılar {#the-three-planes}

Netron, RPC sözleşmelerini sağlar. Aktarım katmanları ve çağıran kimliği, bir istemcinin bunlara nasıl ulaşacağını belirler; bir uygulama RPC servisi ile yönetim API'si ayrı yetki sınırlarına sahiptir.

### Yerel yönetim soketi {#1-management-plane--unixomnitrondaemonsock}

Yerel yönetim yolu normalde `~/.omnitron/daemon.sock` konumudur. Dosya sistemi izinleri erişimi örnek hesabıyla sınırlar. Yerel soket erişimi ayrıcalıklıdır; yalnızca yerel olduğu için güvenilmeyen bir süreçle paylaşmayın.

### Uzak RPC {#2-public-tcp-plane--tcp00009700}

Yapılandırılmış TCP dinleyicisi kimliği doğrulanmış uzak istemcilere hizmet verir. `host` belirtilmediğinde `effectiveBindHost()`, `master` (varsayılan rol) için `127.0.0.1` ve `slave` için `0.0.0.0` varsayılan değerini alır; kullanılabilir bir uzak dağıtım, bilinçli bir dinleyici ve ağ politikası gerektirir. RPC kimlik doğrulaması aktarım şifrelemesi değildir: dağıtıma uygun güvenli ağı veya aktarımı yapılandırın.

### Tarayıcı RPC'si {#3-http--ws-plane--http00009800}

Standart barındırılan Console kurulumunda nginx web paketini sunar ve Netron HTTP ile WebSocket isteklerini backend'e vekil (proxy) olarak iletir. `httpPort: 9800` ile herkese açık Console `9800` portundadır ve backend köprü portları `9801` ve `9802` olur. Seçilen ana makine ve portlar için [yapılandırma rehberini](./configuration.md) kullanın; bu numaralar genel İnternet erişimine açılmasını zorunlu kılmaz.

### Kimlik doğrulama ve roller {#auth-model--three-roles}

Daemon'ın `viewer`, `operator` ve `admin` rolleri yönetim metotlarını denetler. Kimlik doğrulama uç noktalarının kendi politikası vardır. İstek ister CLI'dan, ister Console'dan, ister bir ajan bağdaştırıcısından gelsin aynı backend denetimleri uygulanır. Bkz. [kimlik doğrulama ve RBAC](./auth-rbac.md).

## Başlatma, değiştirme ve kurtarma {#daemon-lifecycle}

Yerleşik bir başlatma işlemi owner'ı, guardian'ı ve seçili backend'i kurar, kalıcı proje niyetini (intent) uzlaştırır ve uygulamaları gözlemler. Uyumlu bir backend devri, adayı denetler, bir kontrol noktası kaydeder, kontrolü aktarır ve owner hayatta kalırken kurtarmayı doğrular.

Bir **owner güncellemesi**, uygulama yürütme ana makinesini durdurur ve yeniden oluşturur. Planı; yeniden başlatılacak yığınları, durdurulmuş bırakılacakları, korunacak altyapıyı ve kurtarma için gereken önceki artefaktları adlandırmalıdır. Bir backend geri alması (rollback) uygulama veritabanı geçişini (migration) geri alamaz. Tam ana makine arızası yalnızca Console'u yeniden bağlamayı değil, ana makineyi ve kalıcı verilerini geri yüklemeyi gerektirir.

### Süreç kimliği {#pid-manager}

PID dosyaları ve özel çalışma zamanı kayıtları yerel süreçleri tanımlar. İşlemler ayrıca owner kimliğine, yetki nesline ve çalışma zamanı kanıtlarına bağlanır. Yeniden kullanılmış bir PID, önceki sürecin hayatta kaldığının kanıtı olarak değerlendirilmemelidir.

### Kalıcı durum {#state-store--statejson}

Kontrol durumu SQLite desteklidir. Backend'in `data/daemon-state.db` dosyası kayıt defterlerini ve niyeti depolar; yerleşik yürütmenin kendi `execution/state.db` dosyası vardır. Çalışma zamanı seçicisinin ayrı bir `runtime/state.db` dosyası bulunur. Günlük teslimi ayrı günlükler (journal) kullanır. Eski `state.json` ayarı mevcut yetkili depolama modeli değil, eski durumlar için bir içe aktarma yoludur.

Kalıcı hale getirilmiş niyet neyin çalışması gerektiğini söyler. Süreç gözlemleri ise gerçekte neyin görüldüğünü söyler. Kaydedilmiş bir gözlem, bir sürecin şu anda hayatta olduğunu kanıtlayamaz. Bilinmeyen bir sonucu çözmek için kontrol durumunu silmeyin.

### Zamanlanmış işler {#daemon-scheduler}

Zamanlanmış tanılamalar, yedeklemeler ve uzlaştırmaların kendi yürütme ve kaynak maliyetleri vardır. Güncelleme kabulü, denetleyiciyi emekliye ayırmadan önce bekleyen işlemleri kontrol eder. Uzun süren işler sınırlı yürütme ve kaydedilmiş bir sonuç gerektirir; tek başına periyodik bir zamanlayıcı kalıcı zamanlama değildir.

## Altyapı ayrı bir yaşam döngüsü olarak kalır {#infrastructure-subsystem}

Backend bildirilen kaynakları çözümler ve ilgili altyapı sağlayıcısını çağırır. Docker konteynerleri ve birimleri (volume) yönetir; bir veritabanı kendi kalıcı kayıtlarını yönetir. Uygulama owner'ı ise uygulama yürütmesini yönetir.

Gözden geçirilmiş bir uygulama yeniden başlatması mevcut konteynerleri ve verileri koruyabilir. Bir altyapı bildirimi değişikliği ayrı bir konteyner güncellemesi gerektirebilir. Tüm yeniden başlatmaların aynı etkiye sahip olduğunu varsaymak yerine plandaki yerel kaynak kimliğini, birim korumasını ve yedekten kurtarmayı kontrol edin. Bkz. [altyapı](./infrastructure.md) ve [sürüm hazırlığı](./release-readiness.md).

## Operatör servisleri ve Console {#built-in-rpc-services}

Proje, sürüm, yedekleme, dosya, terminal ve izleme servisleri kapsamı belirlenmiş backend işlemlerini dışa açar. [Servis referansı](./services-reference.md) bunların metot sözleşmelerini listeler; kullanılabilirlik daemon rolüne ve yapılandırmaya bağlıdır.

### Console barındırma {#webapp-host}

Console bir Prism/React istemcisidir. Ön yüzü bir uygulama sürümünden bağımsız olarak değiştirilebilir, ancak ön yüz/arka yüz sözleşmesi uyumlu kalmalıdır. Tabloları ve sağlık kartları, bu gözlemlerin güncel olup olmadığı da dahil olmak üzere backend gözlemlerini gösterir.

## Operasyonel verileri takip edin {#data-flow--log-shipping}

```mermaid
flowchart LR
  App["Application output"] --> Journal[("Local delivery journal")]
  Journal --> Files["Rotated log files"]
  Journal --> Backend["Backend collector"]
  Backend --> Store[("Configured log storage")]
  Store -.->|Optional fleet replication| Controller[("Your controller database")]
```

Teslimat tüketicileri kendi ilerlemelerini onaylar. Gerekli tüketiciler teslimatı onaylayana kadar kayıtlar kalmalıdır. Bu nedenle bağlantısı kesilmiş bir toplayıcı bir birikmeye yol açabilir ve disk alanı tüketebilir. Bu, zorunlu bir satıcı analitik akışı değil, kendi depolama politikanız altındaki operasyonel verilerdir.

### Metrikler {#data-flow--metrics-aggregation}

Süreç gözlemleri yerel geçmişe ve bir çoğaltma giden kutusuna (replication outbox) girer. Denetleyici bekleyen kayıtları çeker ve oluşan geçmişi kalıcı hale getirir. Bir grafik, eksik örnekleri sağlıklı bir sıfırdan ayırt etmelidir. [Gözlemlenebilirlik rehberi](./observability.md) toplama, saklama ve depolama tanılamalarını kapsar.

### Küme yetkisi {#data-flow--leader-election-cluster-mode}

Etkinleştirildiğinde PostgreSQL, denetleyici kiralamasının alınmasını ve yenilenmesini serileştirir. Bunun epoch'u küme yetkisine aittir ve Console'da gösterilen yerel owner epoch'undan farklıdır. Desteklenen alıcılar, korumalı etkileri gerçekleştirmeden önce yetkiyi doğrular. Bu, bağımsız bir uzlaşma çoğunluğu (consensus quorum) veya genel bir otomatik yük devretme (failover) garantisi değildir. Bkz. [yetki ve etki çitleme](./cluster.md#authority-and-effect-fencing).

### Kontrol depolaması ve uygulama depolaması {#database-and-diagnostics-boundaries}

Kontrol düzlemi veritabanı işlemleri ve gözlemleri depolar. Uygulama veritabanı ise o uygulamanın kayıtlarını depolar. Bir veritabanını tanılarken projeyi ve yığını seçin; yeşil görünen bir denetleyici veritabanı, bir proje veritabanının erişilebilir, sağlıklı veya yedeklenmiş olduğunu kanıtlamaz.

## Parçaları bir araya getirme {#putting-it-together}

[Yapılandırma](./configuration.md) ve [proje/yığın modeli](./projects.md) ile başlayın, ardından bir [sürüm iş akışı](./releases.md) seçin. Denetleyici güncellemeleri için [backend değiştirme](./backend-handoff.md) belgesini, yürütme ana makinesinin değişmesi gerektiğinde ise bunun ayrı owner geçiş prosedürünü kullanın. [Dayanıklı kontrol düzlemi tasarımı](./resilient-control-plane.md) önerileri ve yetenek boşluklarını açıkça işaretler; her kurulum tarafından halihazırda sağlanan garantilerin bir listesi değildir.
