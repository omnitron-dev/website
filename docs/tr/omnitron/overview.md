---
sidebar_position: 1
id: "tr/omnitron/overview"
slug: "/tr/docs/omnitron/overview"
title: "Operasyonlara genel bakış"
description: "Kontrolünüz altındaki altyapıda projeleri çalıştırmak, düğümleri yönetmek, işleri otomatikleştirmek ve uygulamaları kurtarmak için denetleyiciyi kullanın."
locale: "tr"
canonicalId: "omnitron/overview"
canonicalSha256: "23fc54915ed00f6c"
---

# Omnitron ile çalışma {#operating-with-omnitron}

Omnitron'un denetleyicisi, kontrolünüz altındaki makinelerde projeleri, süreçleri, sürümleri ve altyapıyı yönetir. CLI, Console ve ajan entegrasyonları aynı kontrol düzlemini kullanır. Bir Titan uygulaması doğrudan Node.js altında da çalışabilir. [Çalışma zamanı ve denetleyici sorumlulukları](../foundations/titan-vs-omnitron.md)

Yerleşik (resident) modda arka uç (backend), sahip (owner) ve koruyucu (guardian) ayrı görevlere sahiptir. [Görselleştirilmiş mimari](./architecture.md) bir komutu bu bileşenler üzerinden takip eder, Console'ın yürütme alanlarını açıklar ve düğümlerin nasıl özel bir filo oluşturduğunu gösterir. [Sahiplik kılavuzu](../foundations/privacy.md) ise veri sınırlarını tanımlar.

[Paket kayıt defteri herkese açık okuma erişimine izin verir](../getting-started/package-registry.md#access). Genel (global) bir kurulum için kayıt defterini açıkça belirtin.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --help
```

Halihazırda çalışan bir denetleyiciniz varsa [salt okunur durum kontrolleriyle](./cli.md#check-a-running-node) başlayın. Yeni bir kurulumda, `omnitron up` komutunu çalıştırmadan önce yapılandırmayı gözden geçirin. Daemon'ı başlatmak, yapılandırılmış yığınları (stack) da başlatabilir.

```bash
omnitron status
omnitron logs --grep error
omnitron webapp status
```

[Web konsolu](./console.md) çalışırken onu açmak için `omnitron webapp open` komutunu kullanın. Yeni günlük kayıtlarını canlı izlemek için logs komutuna `--follow` bayrağını ekleyin.

## Neler elde edersiniz {#what-you-get}

| Katman | Sorumluluk |
| ----- | -------------- |
| **CLI** | Uygulamalar, yığınlar, dağıtımlar, altyapı, tanılama ve arka uç güncellemeleri için tek `omnitron` giriş noktası. |
| **Daemon** | Kalıcı yerel duruma sahip tipli Netron kontrol düzlemi. Bağlı (coupled) mod uygulamaları doğrudan sahiplenir; yerleşik (resident) mod ise onları bağımsız bir sahip (owner) içinde tutar. |
| **Orchestrator** | Uygulama başına başlatma hattı: TS derleme / modül yükleme / süreç çatallama (fork) / DI bağlama / yaşam döngüsünü başlatma / geliştirme ortamında dosyaları izleme |
| **Süreç ağacı** | Bildirdiğiniz her `IProcessEntry` için bir işletim sistemi süreci; süreç başına ≥ 1 örnek; üstel geri çekilme (exponential backoff) ile otomatik yeniden başlatma |
| **Servisler** | Kimlik doğrulama, dağıtım, filo envanteri, gizli bilgiler (secrets), altyapı ve tanılama için rol korumalı daemon RPC'si. Kullanılabilirlik daemon rolüne bağlıdır. |
| **Agent Studio** | Adaptörleri bir proje odasına bağlayın, iş atayın ve paylaşılan notları saklayın. [Bir ekiple çalışma](./studio.md#team-room) |
| **Flows** | Olayları önizleyin, bir grafik revizyonunu inceleyin ve teslimatlarını denetleyin. [Disk alanı izleyicisi oluşturma](./flows.md#disk-space) |
| **Webapp** | React + Vite tek sayfa konsolu — aynı RPC yüzeyi; `apps/omnitron/webapp/` konumunda bulunur |
| **Altyapı** | Docker (geliştirme) veya bare-metal kancaları (üretim) aracılığıyla Postgres / Redis / S3 uyumlu / özel kapsayıcıları (container) sağlar |
| **MCP** | Yerleşik Model Context Protocol yüzeyi — ajanların (IDE asistanları, CI botları) durumu okumasına ve işlemleri tetiklemesine olanak tanır |

## Omnitron'a ne zaman ihtiyaç duyarsınız {#when-you-reach-for-omnitron}

- **Bir proje çalıştırın.** Bir depoyu kaydedin, uygulamalarını seçin ve her ortam için bir yığın (stack) bildirin. [Projeler ve yığınlar](./projects.md)
- **Bir düğümü veya filoyu yönetin.** Bir yaşam döngüsü komutunu arka uç ve sahip üzerinden takip edin, ardından komutu fiilen çalıştıran ana makineyi inceleyin. [Düğüm mimarisi](./architecture.md)
- **İş devredin veya otomatikleştirin.** [Studio](./studio.md#team-room) içinde bir proje ekibine sınırları belirlenmiş bir görev verin ya da bir ana makine olayını açıkça incelenmiş bir [akışa (flow)](./flows.md) bağlayın.
- **Bir arızayı araştırın.** [Console'da bir sağlık uyarısını izleyin](./console.md#read-a-warning) ve uygulamayı en güncel gözlemleriyle karşılaştırın. [Operasyonel tanılama](./diagnostics.md)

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

Diyagram **yerleşik (resident) modu** gösterir: koruyucu (guardian) arka ucu değiştirirken sahip (owner) uygulamaları elinde tutar. Varsayılan bağlı (coupled) modda uygulama yaşam döngüsünü de arka uç yönetir. Bağlı moddan yerleşik moda geçmek başlangıçta bir uygulama yeniden başlatması gerektirir; sonraki uyumlu arka uç devirleri bu süreçleri koruyabilir. Bkz. [arka uç değişimi](./backend-handoff.md).

Sıradan CLI çağrıları kısa ömürlü RPC istemcileridir. Takip (follow) ve izleme (watch) komutları, operatör ihtiyaç duyduğu sürece bağlantılarını veya yoklama (polling) döngülerini açık tutar.

## Dosya sistemi düzeni {#filesystem-layout}

Varsayılan olarak Omnitron, kontrol düzlemi dosyalarını `~/.omnitron/` altında saklar. `OMNITRON_HOME` başka bir örnek dizini seçer. Öne çıkan dizin düzeni şöyledir:

:::filetree{title="~/.omnitron/"}
- `daemon.sock` — Özel yönetim soketi
- `daemon.pid` — Arka uç süreç kimliği
- `data/`
  - `daemon-state.db` — Kayıtlar, yürütme niyeti ve kalıcı durum
  - `application-logs.sqlite` — Uygulama günlüğü teslimat günlüğü (journal)
  - `backend-logs.sqlite` — Arka uç günlüğü teslimat günlüğü (journal)
- `runtime/`
  - `releases/` — Doğrulanmış, kurulu arka uç çalışma zamanları
- `execution/` — Yerleşik sahip ve koruyucu kontrol dosyaları
- `secrets.enc` — Şifrelenmiş dosya sağlayıcı gizli bilgileri
- `logs/`
  - `omnitron.log` — Arka uç günlüğü
  - `omnitron.error.log` — Arka uç hataları
- `projects/` — Uygulama günlüğü arşivleri dahil proje ve yığın durumu
- `backups/` — Veritabanı dökümleri ve yakalanan kaynak arşivleri
:::

Mevcut durum deposu SQLite'tır; `state.json` yalnızca eski kurulumlar için bir içe aktarma kaynağıdır. Yedeklemeler, seçilen `OMNITRON_HOME` altındaki `backups/` dizinini kullanır; ayrı bir yedekleme dizini ayarı yoktur. Proje derlemeleri, kapsayıcı (container) birimleri ve yerel servis tanımları kendi konumlarına sahiptir. [Gözlemlenebilirlik kılavuzu](./observability.md#putting-it-together--what-the-daemon-stores), sorgu depolamasını teslimat günlüklerinden ve günlük arşivlerinden ayırt eder.

## Varsayılan uç noktalar {#default-endpoints}

| Düzlem | Uç nokta | Amaç |
| ----- | -------- | ------- |
| Yönetim | `unix://~/.omnitron/daemon.sock` (kip `0o600`, yalnızca sahip) | CLI ↔ daemon — `OmnitronDaemon` servisi + yerleşik servislerin geri kalanı |
| TCP | Varsayılan olarak `tcp://127.0.0.1:9700` | Kimlik doğrulamalı daemon RPC'si; uzaktan erişim için bağlama (bind) adresini yapılandırın |
| Console | Varsayılan olarak `http://localhost:9800` | Tarayıcı arayüzü; yayınlama ve arka uç uç noktaları yapılandırılan ağ geçidini (gateway) izler |

Unix soketi **güven sınırıdır** — yalnızca sahibe açık dosya izinleri yerel CLI çağrılarının örtük kimlik doğrulamalı (implicit-auth) olmasını sağlar. TCP ve HTTP ise JWT gerektirir.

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

Her uygulamanın `bootstrap.ts` dosyası, **süreçleri** (her `IProcessEntry` için bir işletim sistemi süreci) bildiren bir `defineSystem(...)` dışa aktarır.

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
  D-->>Op: { status: 'running', pid: 1234, ... }
```

`defineSystem(...)` içinde bildirilen her `IProcessEntry`, tam olarak bir alt süreç çatallaması (fork) haline gelir (veya `instances > 1` olduğunda bir havuz olur). Alt süreç **yalnızca** o modülün dosyasını içe aktarır — tam bootstrap yeniden yüklemesi yapılmaz — böylece bağımlılıklar süreç bazında izole kalır.

## Çoklu proje / çoklu yığın {#multi-project--multi-stack}

Bir **proje**, bir veya daha fazla **yığına (stack)** sahiptir. Her yığın bir ortam için uygulama yapılandırmasını, altyapıyı ve yerleşimi seçer:

| Proje | Yığın | Uygulamalar |
| --- | --- | --- |
| `monorepo-A` | `dev` | `api`, `worker` |
| `monorepo-A` | `staging` | `api`, `worker`, `batch` |
| `monorepo-A` | `prod` | `api`, `worker`, `batch`, `scheduler` |
| `monorepo-B` | `prod` | `gateway`, `events` |

Yığın odaklı komutlar (`omnitron stack status <project> <stack>`) o yığın üzerinde çalışır. Ortamlar bir düğümü paylaşabilir veya farklı düğümleri hedefleyebilir; yine de aynı projenin yapılandırmaları olarak kalırlar. Yerleşim ve yaşam döngüsü komutları için bkz. [projeler ve yığınlar](./projects.md).

## Yerleşik gözlemlenebilirlik {#built-in-observability}

Denetleyici süreç durumunu ve çıktısını yakalar. Ek sinyaller, uygulama enstrümantasyonuna ve yapılandırılmış toplayıcılara (collector) bağlıdır:

| Sinyal | Nerede |
| ------ | ----- |
| Uygulama çıktısı ve yapılandırılmış günlükler | Kalıcı yakalama ve uygulama bazında döndürülen (rotated) dosyalar; bkz. [günlükler](./observability.md#logs) |
| Süreç başına metrikler | Daemon tarafından toplanır, RPC + Prometheus metin formatıyla sunulur |
| Sağlık yoklamaları (health probes) | Uygulama tarafından sağlanan kontroller ve bildirilen hazırlık (readiness) yoklamaları |
| Çökme takibi | Yeniden başlatma sayısı, son hata, geri çekilme (backoff) durumu |
| Dağıtık izler (distributed traces) | Yapılandırılmış uygulama izleme (tracing) ve toplayıcılar |

Hem CLI hem de web uygulaması bunları daemon aracılığıyla okur — dağıtılması gereken ayrı bir metrik ajanı yoktur.

## Web Uygulaması (Omnitron Console) {#webapp-omnitron-console}

Konsol, `apps/omnitron/webapp/` konumunda yer alan ve daemon ile `@omnitron-dev/netron-react` entegrasyonu ve tarayıcı istemcisi üzerinden iletişim kuran bir React + Vite + MUI tek sayfa uygulamasıdır (SPA). Size şunları sunar:

- Uygulama bazlı durum kartlarıyla proje + yığın görünümü
- Filtrelemeli canlı günlük akışları
- Metrik grafikleri (CPU / RSS / olay döngüsü gecikmesi / RPC gecikmesi)
- Sağlık yoklamaları ve yeniden başlatma geçmişi
- Altyapı envanteri (Docker kapsayıcıları)
- Gizli bilgi (secret) düzenleyici (daemon'ın şifreli deposuna karşı)
- Uzak daemon'lar genelinde filo görünümü

Yayınlanan paket Console varlıklarını içerir. `omnitron webapp start` sunum ağ geçidini (gateway) uzlaştırır; `omnitron webapp open` yapılandırılmış adresi açar. `omnitron webapp build` ise bir kaynak kodu checkout'u içindir. Geliştirme için, HMR destekli bir Vite geliştirme sunucusu başlatmak üzere `apps/omnitron/webapp/` içinde `pnpm dev` çalıştırın.

→ Tam web uygulaması referansı: [console](./console.md).

## Uyumluluk {#compatibility}

| Bileşen | Gereksinim |
| --------- | ----------- |
| Node.js | [Uyumluluk referansından](../reference/compatibility.md) desteklenen bir çalışma zamanı kullanın; yerel (native) bağımlılıklar hedef Node ve işletim sistemi için doğrulanmıştır |
| İşletim Sistemi | macOS, Linux. Windows, CLI + denetleyici dışı komutlar için çalışır; daemon Unix soketleri varsayar |
| Docker | `infra` komutları için gereklidir (Postgres / Redis vb. sağlama) |
| Bun / Deno | Uygulamalar bireysel olarak Bun/Deno üzerinde çalışabilir, ancak daemon Node bekler |

## Sonraki adımlar {#where-to-go-next}

- **Mimari derinlemesine inceleme:** [Mimari](./architecture.md) — her bileşen, her düzlem, her veri akışı.
- **CLI referansı:** [CLI](./cli.md) — her komut, her bayrak.
- **Daemon iç yapısı:** [Daemon](./daemon.md) — PID, durum deposu, zamanlayıcı, yaşam döngüsü.
- **Orchestrator:** [Orchestrator](./orchestrator.md) — bootstrap, dosya izleyici, bağımlılık çözücü.
- **RPC servisleri:** [Servisler referansı](./services-reference.md) — tüm yerleşik servisler ve yöntemleri.
- **Console arayüzü:** [Console](./console.md).
