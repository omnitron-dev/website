---
sidebar_position: 1
id: "tr/omnitron/overview"
slug: "/tr/docs/omnitron/overview"
title: "Operasyonlara genel bakış"
description: "Kontrolünüz altındaki altyapıda projeleri çalıştırmak, düğümleri yönetmek, işleri otomatikleştirmek ve uygulamaları kurtarmak için denetleyiciyi kullanın."
locale: "tr"
canonicalId: "omnitron/overview"
canonicalSha256: "d2b15ba8ecd0988a"
---

# Omnitron ile işletim {#operating-with-omnitron}

Omnitron'un denetleyicisi; kontrolünüz altındaki makinelerde projeleri, süreçleri, sürümleri ve altyapıyı yönetir. CLI, Console ve ajan entegrasyonları aynı kontrol düzlemini kullanır. Bir Titan uygulaması doğrudan Node.js altında da çalıştırılabilir. [Çalışma zamanı ve denetleyici sorumlulukları](../foundations/titan-vs-omnitron.md)

Yerleşik (resident) modda arka uç (backend), sahip (owner) ve koruyucu (guardian) ayrı görevlere sahiptir.
[Görselleştirilmiş mimari](./architecture.md) bir komutun bunlar üzerindeki akışını izler,
Console'un yürütme alanlarını açıklar ve düğümlerin nasıl özel bir filo oluşturduğunu gösterir.
[Sahiplik kılavuzu](../foundations/privacy.md) ise veri sınırlarını tanımlar.

[Kayıt defteri herkese açık okumalara izin verir](../getting-started/package-registry.md#access). Genel (global) bir kurulum için kayıt defterini açıkça belirtin.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --help
```

Halihazırda çalışan bir denetleyiciniz varsa [salt okunur durum
kontrolleri](./cli.md#check-a-running-node) ile başlayın. Yeni bir kurulumda
`omnitron up` komutunu çalıştırmadan önce yapılandırmayı gözden geçirin. Daemon'u başlatmak
yapılandırılmış yığınları da ayağa kaldırabilir.

```bash
omnitron status
omnitron logs --grep error
omnitron webapp status
```

[Web konsolu](./console.md) çalışıyorken açmak için `omnitron webapp open`
komutunu kullanın. Yeni günlük kayıtlarını izlemek için logs komutuna `--follow` bayrağını ekleyin.

## Neler elde edersiniz {#what-you-get}

| Katman | Sorumluluk |
| ----- | -------------- |
| **CLI** | Uygulamalar, yığınlar, dağıtımlar, altyapı, tanılama ve arka uç güncellemeleri için tek `omnitron` giriş noktası. |
| **Daemon** | Kalıcı yerel duruma sahip tipli Netron kontrol düzlemi. Bağlı (coupled) mod uygulamaları doğrudan sahiplenir; yerleşik (resident) mod ise onları bağımsız bir sahibin altında tutar. |
| **Orchestrator** | Uygulama başına başlatma hattı: TS derleme / modül yükleme / süreç dallandırma (fork) / DI bağlama / yaşam döngüsünü başlatma / geliştirme ortamında dosya izleme |
| **Süreç ağacı** | Bildirdiğiniz her `IProcessEntry` için bir işletim sistemi süreci; süreç başına ≥ 1 örnek; üstel geri çekilme (exponential backoff) ile otomatik yeniden başlatma |
| **Servisler** | Kimlik doğrulama, dağıtım, filo envanteri, gizli anahtarlar (secrets), altyapı ve tanılama için rol korumalı daemon RPC'si. Kullanılabilirlik daemon rolüne bağlıdır. |
| **Agent Studio** | Adaptörleri bir proje odasına bağlayın, iş atayın ve paylaşılan notları saklayın. [Bir ekiple çalışın](./studio.md#team-room) |
| **Flows** | Olayları önizleyin, bir grafik revizyonunu inceleyin ve teslimatlarını denetleyin. [Bir disk alanı izleyicisi oluşturun](./flows.md#disk-space) |
| **Webapp** | React + Vite tek sayfa konsolu — aynı RPC yüzeyi; `apps/omnitron/webapp/` dizininde yer alır |
| **Altyapı** | Docker (geliştirme) veya bare-metal kancaları (üretim) aracılığıyla Postgres / Redis / S3 uyumlu / özel konteynerler sağlar |
| **MCP** | Yerleşik Model Context Protocol yüzeyi — ajanların (IDE asistanları, CI botları) durumu okumasına ve işlemleri tetiklemesine olanak tanır |

## Omnitron'a ne zaman başvurursunuz {#when-you-reach-for-omnitron}

- **Bir proje çalıştırın.** Bir depoyu kaydedin, uygulamalarını seçin ve her ortam için bir yığın tanımlayın. [Projeler ve yığınlar](./projects.md)
- **Bir düğümü veya filoyu yönetin.** Bir yaşam döngüsü komutunu arka uç ve sahip üzerinden takip edin, ardından komutu fiilen çalıştıran ana bilgisayarı inceleyin. [Düğüm mimarisi](./architecture.md)
- **İş devredin veya otomatikleştirin.** [Studio](./studio.md#team-room) içinde bir proje ekibine sınırlandırılmış bir görev verin ya da bir ana bilgisayar olayını açıkça gözden geçirilmiş bir [akışa](./flows.md) bağlayın.
- **Bir arızayı araştırın.** [Console'da bir sağlık uyarısını izleyin](./console.md#read-a-warning) ve uygulamayı en son gözlemleriyle karşılaştırın. [Operasyonel tanılama](./diagnostics.md)

## Zihinsel model {#the-mental-model}

```mermaid
flowchart TB
  CLI["CLI"] -->|Unix socket| RPC
  Console["Console"] -->|Netron over HTTP / WebSocket| RPC
  Agent["Agent via MCP"] -->|MCP adapter and local RPC| RPC

  subgraph Instance["Omnitron instance (one per node)"]
    RPC["Backend: Netron RPC services"]
    State[("SQLite state and registries")]
    Guardian["Resident backend guardian"]
    Owner["Application owner"]
    RPC --> State
    Guardian -->|Supervise backend| RPC
    RPC -->|Lifecycle commands| Owner
  end

  Owner -->|Supervise| AppA["Application: API"]
  Owner -->|Supervise| AppB["Application: ingestion"]
  RPC -->|Provision declared resources| Infra
  subgraph Infra["Infrastructure (Docker / bare-metal)"]
    PG[("PostgreSQL")]
    Redis[("Redis")]
    S3[("S3-compatible storage")]
  end
  AppA -. Uses .-> PG
  AppA -. Uses .-> Redis
  AppB -. Uses .-> PG
  AppB -. Uses .-> S3
```

Bu diyagram **yerleşik (resident) modu** gösterir: koruyucu (guardian) arka ucu değiştirirken
sahip (owner) uygulamaları elinde tutar. Varsayılan bağlı (coupled) modda, uygulama yaşam döngüsüne
arka uç da sahip olur. Bağlı moddan yerleşik moda geçmek ilk aşamada bir uygulama yeniden başlatması
gerektirir; sonraki uyumlu arka uç devirleri bu süreçleri koruyabilir. Bkz. [arka uç değişimi](./backend-handoff.md).

Olağan CLI çağrıları kısa ömürlü RPC istemcileridir. Takip (follow) ve izleme (watch) komutları
operatörün ihtiyaç duyduğu süre boyunca bağlantılarını veya yoklama (polling) döngülerini açık tutar.

## Dosya sistemi düzeni {#filesystem-layout}

Varsayılan olarak Omnitron, kontrol düzlemi dosyalarını `~/.omnitron/` dizininde saklar.
`OMNITRON_HOME` başka bir örnek dizini seçer. Seçili bir yerleşim düzeni aşağıdadır:

:::filetree{title="~/.omnitron/"}
- `daemon.sock` — Özel yönetim soketi
- `daemon.pid` — Arka uç süreç kimliği
- `data/`
  - `daemon-state.db` — Kayıt defterleri, şifrelenmiş gizli anahtar kasası (`state_kv`), yürütme niyeti ve kalıcı durum
  - `application-logs.sqlite` — Uygulama günlüğü teslimat jurnali
  - `backend-logs.sqlite` — Arka uç günlüğü teslimat jurnali
- `runtime/`
  - `releases/` — Doğrulanmış, kurulu arka uç çalışma zamanları
- `execution/` — Yerleşik sahip ve koruyucu kontrol dosyaları
- `secrets.enc` — Eski tek seferlik gizli anahtar içe aktarma dosyası (ilk yüklemede `daemon-state.db` içine taşınır ve bağlantısı kaldırılır)
- `logs/`
  - `omnitron.log` — Arka uç günlüğü
  - `omnitron.error.log` — Arka uç hataları
- `projects/` — Uygulama günlüğü arşivleri dahil proje ve yığın durumu
- `backups/` — Veritabanı dökümleri ve yakalanan kaynak arşivleri
:::

Mevcut durum deposu SQLite'tır; `state.json` yalnızca eski kurulumlar için bir içe aktarma
kaynağıdır. Yedeklemeler seçili `OMNITRON_HOME` altındaki `backups/` dizinini kullanır;
ayrı bir yedekleme dizini ayarı yoktur. Proje derlemelerinin, konteyner birimlerinin (volume)
ve yerel servis tanımlarının kendi konumları vardır.
[Gözlemlenebilirlik kılavuzu](./observability.md#putting-it-together--what-the-daemon-stores)
sorgu depolamasını teslimat jurnallerinden ve günlük arşivlerinden ayırır.

## Varsayılan uç noktalar {#default-endpoints}

| Düzlem | Uç nokta | Amaç |
| ----- | -------- | ------- |
| Yönetim | `unix://~/.omnitron/daemon.sock` (`0o600` kipi, yalnızca sahip) | CLI ↔ daemon — `OmnitronDaemon` servisi + yerleşik servislerin geri kalanı |
| TCP | Varsayılan olarak `tcp://127.0.0.1:9700` | Kimlik doğrulamalı daemon RPC'si; uzaktan erişim için bağlama (bind) adresini yapılandırın |
| Console | Varsayılan olarak `http://localhost:9800` | Tarayıcı arayüzü; yayınlama ve arka uç uç noktaları yapılandırılan ağ geçidini izler |

Unix soketi **güven sınırıdır** — yalnızca sahibe açık dosya
izinleri, yerel CLI çağrılarını örtük kimlik doğrulamalı (implicit-auth) yapar.
TCP ve HTTP ise JWT gerektirir.

## Minimal bir `omnitron.config.ts` {#a-minimal-omnitronconfigts}

Depo kökündeki tek yapılandırma dosyası:

```typescript
import { defineEcosystem } from '@omnitron-dev/omnitron';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineEcosystem({
  apps: [
    {
      name:        'api',
      bootstrap:   path.join(__dirname, 'apps/api/dist/bootstrap.js'),
      cwd:         path.join(__dirname, 'apps/api'),
      env:         { NODE_ENV: 'production' },
    },
    {
      name:        'worker',
      bootstrap:   path.join(__dirname, 'apps/worker/dist/bootstrap.js'),
      cwd:         path.join(__dirname, 'apps/worker'),
    },
  ],
  supervision: {
    strategy: 'one_for_one',
    maxRestarts: 5,
    window: 60_000,
    backoff: { type: 'exponential', initial: 1_000, max: 30_000, factor: 2 },
  },
});
```

Her uygulamanın `bootstrap.ts` dosyası, **süreçleri**
(`IProcessEntry` başına bir işletim sistemi süreci) bildiren bir `defineSystem(...)` dışa aktarır.

## Bir uygulama nasıl başlatılır {#how-an-app-launches}

```mermaid
sequenceDiagram
  participant Op as Operator (CLI)
  participant D  as Daemon
  participant Orch as Orchestrator
  participant Boot as bootstrap.js
  participant Child as Child process

  Op->>D: start api
  D->>Orch: launch(app: 'api')
  Orch->>Orch: locate bootstrap.js
  Orch->>Boot: import('bootstrap.js')
  Boot-->>Orch: defineSystem({processes: [...]})
  loop per process
    Orch->>Child: fork(module-worker-process.js)
    Child->>Child: Application.create(module)
    Child->>Child: onInit → onStart
    Child-->>Orch: ready handshake
  end
  Orch-->>D: ProcessInfoDto
  D-->>Op: { status: 'online', pid: 1234, ... }
```

`defineSystem(...)` içinde bildirilen her `IProcessEntry`, tam olarak
bir alt sürece (fork) (veya `instances > 1` olduğunda bir havuza) dönüşür.
Alt süreç **yalnızca** o modülün dosyasını içe aktarır — tam bootstrap yeniden yüklemesi yapılmaz —
böylece bağımlılıklar süreç düzeyinde izole kalır.

## Çoklu proje / çoklu yığın {#multi-project--multi-stack}

Bir **proje** bir veya daha fazla **yığına** sahip olur. Her yığın bir ortam için
uygulama yapılandırmasını, altyapıyı ve yerleşimi seçer:

| Proje | Yığın | Uygulamalar |
| --- | --- | --- |
| `monorepo-A` | `dev` | `api`, `worker` |
| `monorepo-A` | `staging` | `api`, `worker`, `batch` |
| `monorepo-A` | `prod` | `api`, `worker`, `batch`, `scheduler` |
| `monorepo-B` | `prod` | `gateway`, `events` |

Yığın odaklı komutlar (`omnitron stack status <project> <stack>`)
ilgili yığın üzerinde çalışır. Ortamlar aynı düğümü paylaşabilir veya farklı
düğümleri hedefleyebilir; yine de aynı projenin yapılandırmaları olarak kalırlar.
Yerleşim ve yaşam döngüsü komutları için [projeler ve yığınlar](./projects.md) sayfasına bakın.

## Yerleşik gözlemlenebilirlik {#built-in-observability}

Denetleyici süreç durumunu ve çıktısını yakalar. Ek sinyaller
uygulama enstrümantasyonuna ve yapılandırılmış toplayıcılara bağlıdır:

| Sinyal | Nerede |
| ------ | ----- |
| Uygulama çıktısı ve yapılandırılmış günlükler | Dayanıklı yakalama ve uygulama başına döndürülen (rotated) dosyalar; bkz. [günlükler](./observability.md#logs) |
| Süreç başına metrikler | Daemon tarafından toplanır, RPC + Prometheus metni üzerinden sunulur |
| Sağlık yoklamaları | Uygulama tarafından sağlanan kontroller ve bildirilen hazırlık (readiness) yoklamaları |
| Çökme takibi | Yeniden başlatma sayısı, son hata, geri çekilme (backoff) durumu |
| Dağıtık izler (traces) | Yapılandırılmış uygulama izlemesi ve toplayıcılar |

Hem CLI hem de webapp bunları daemon üzerinden okur — ayrıca
dağıtılacak ayrı bir metrik ajanı yoktur.

## Webapp (Omnitron Console) {#webapp-omnitron-console}

Konsol, `apps/omnitron/webapp/` dizininde yer alan ve daemon ile
`@omnitron-dev/prism/netron` (`createMultiBackendClient`) üzerinden konuşan
bir React + Vite + MUI tek sayfa uygulamasıdır (SPA). Size şunları sunar:

- Uygulama başına durum kartlarıyla proje + yığın görünümü
- Filtrelemeli canlı günlük akışları
- Metrik grafikleri (CPU / RSS / event-loop gecikmesi / RPC gecikmesi)
- Sağlık yoklamaları ve yeniden başlatma geçmişi
- Altyapı envanteri (Docker konteynerleri)
- Uzak daemon'lar genelinde filo görünümü

(Şifrelenmiş kasa gizli anahtarları bir tarayıcı düzenleyicisi yerine CLI'daki `omnitron secret` veya yerel MCP aracılığıyla yönetilir.)

Yayınlanan paket Console varlıklarını içerir. `omnitron webapp start`
sunucu ağ geçidini uzlaştırır; `omnitron webapp open` yapılandırılmış
adresi açar. `omnitron webapp build` kaynak kod kontrolünden derleme almak içindir. Geliştirme için, HMR destekli bir Vite geliştirme sunucusu başlatmak üzere `apps/omnitron/webapp/` içinde `pnpm dev` komutunu çalıştırın.

→ Tam webapp başvurusu: [console](./console.md).

## Uyumluluk {#compatibility}

| Bileşen | Gereksinim |
| --------- | ----------- |
| Node.js | [Uyumluluk referansındaki](../reference/compatibility.md) desteklenen bir çalışma zamanını kullanın; yerel bağımlılıklar hedef Node ve işletim sistemi için nitelendirilmiştir |
| İşletim sistemi | macOS, Linux. Windows, CLI + denetleyici dışı komutlar için çalışır; daemon Unix soketlerini varsayar |
| Docker | `infra` komutları için gereklidir (Postgres / Redis vb. sağlama) |
| Bun / Deno | Uygulamalar tekil olarak Bun/Deno üzerinde çalışabilir, ancak daemon Node bekler |

## Sonraki adımlar {#where-to-go-next}

- **Mimari derinlemesine inceleme:** [Mimari](./architecture.md) —
  her bileşen, her düzlem, her veri akışı.
- **CLI başvurusu:** [CLI](./cli.md) — her komut, her bayrak.
- **Daemon iç yapısı:** [Daemon](./daemon.md) — PID, durum deposu,
  zamanlayıcı, yaşam döngüsü.
- **Orchestrator:** [Orchestrator](./orchestrator.md) —
  bootstrap, dosya izleyici, bağımlılık çözümleyici.
- **RPC servisleri:** [Servisler başvurusu](./services-reference.md) —
  tüm yerleşik servisler ve metotları.
- **Console arayüzü:** [Console](./console.md).
