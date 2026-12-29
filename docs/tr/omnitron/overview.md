---
sidebar_position: 1
id: "tr/omnitron/overview"
slug: "/tr/docs/omnitron/overview"
title: "Operasyonlara genel bakış"
description: "Kontrolünüz altındaki altyapıda projeleri çalıştırmak, düğümleri yönetmek, işleri otomatikleştirmek ve uygulamaları kurtarmak için denetleyiciyi kullanın."
locale: "tr"
canonicalId: "omnitron/overview"
canonicalSha256: "17d6577235d123ec"
---

# Omnitron ile Çalışma {#operating-with-omnitron}

Omnitron’un denetleyicisi, kontrolünüz altındaki makinelerde projeleri, süreçleri, sürümleri ve altyapıyı yönetir. CLI, Console ve ajan entegrasyonları aynı kontrol düzlemini kullanır. Bir Titan uygulaması doğrudan Node.js altında da çalışabilir. [Çalışma zamanı ve denetleyici sorumlulukları](../foundations/titan-vs-omnitron.md)

Yerleşik (resident) modda arka uç (backend), sahip (owner) ve koruyucu (guardian) ayrı görevlere sahiptir.
[Görselleştirilmiş mimari](./architecture.md), bir komutu bu bileşenler boyunca takip eder,
Console'un yürütme alanlarını açıklar ve düğümlerin nasıl özel bir filo oluşturduğunu gösterir.
[Sahiplik kılavuzu](../foundations/privacy.md) veri sınırlarını açıklar.

[Kayıt defteri herkese açık okumalara izin verir](../getting-started/package-registry.md#access). Global bir kurulum için kayıt defterini açıkça belirtin.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --help
```

Zaten çalışan bir denetleyiciniz varsa [salt okunur durum
kontrolleriyle](./cli.md#check-a-running-node) başlayın. Yeni bir kurulumda,
`omnitron up` komutunu çalıştırmadan önce yapılandırmasını gözden geçirin. Daemon'ı başlatmak
yapılandırılmış yığınları (stack) da başlatabilir.

```bash
omnitron status
omnitron logs --grep error
omnitron webapp status
```

[Web konsolu](./console.md) çalışırken açmak için `omnitron webapp open`
komutunu kullanın. Yeni günlük kayıtlarını izlemek için logs komutuna `--follow` ekleyin.

## Neler elde edersiniz {#what-you-get}

| Katman | Sorumluluk |
| ----- | -------------- |
| **CLI** | Uygulamalar, yığınlar, dağıtımlar, altyapı, tanılama ve arka uç güncellemeleri için tek bir `omnitron` giriş noktası. |
| **Daemon** | Kalıcı yerel duruma sahip tipli Netron kontrol düzlemi. Bağlı (coupled) mod uygulamalara doğrudan sahip olur; yerleşik (resident) mod ise onları bağımsız bir sahibin (owner) altında tutar. |
| **Orkestratör** | Uygulama başına başlatma hattı: TS derleme / modül yükleme / süreç çatallama (fork) / DI bağlama / yaşam döngüsünü başlatma / geliştirme modunda dosyaları izleme |
| **Süreç ağacı** | Tanımladığınız her `IProcessEntry` için bir işletim sistemi süreci; süreç başına ≥ 1 örnek; üstel geri çekilme (exponential backoff) ile otomatik yeniden başlatma |
| **Servisler** | Kimlik doğrulama, dağıtım, filo envanteri, gizli anahtarlar (secrets), altyapı ve tanılama için rol korumalı daemon RPC'si. Kullanılabilirlik daemon rolüne bağlıdır. |
| **Agent Studio** | Bağdaştırıcıları bir proje odasına bağlayın, iş atayın ve paylaşılan notları saklayın. [Bir ekiple çalışın](./studio.md#team-room) |
| **Akışlar (Flows)** | Olayları önizleyin, bir grafik revizyonunu gözden geçirin ve teslimatlarını inceleyin. [Bir disk alanı izleyicisi oluşturun](./flows.md#disk-space) |
| **Webapp** | React + Vite tek sayfalı konsol — aynı RPC yüzeyi; `apps/omnitron/webapp/` konumunda yer alır |
| **Altyapı** | Docker (geliştirme) veya bare-metal kancaları (üretim) aracılığıyla Postgres / Redis / S3 uyumlu / özel konteynerler sağlar |
| **MCP** | Yerleşik Model Context Protocol yüzeyi — ajanların (IDE asistanları, CI botları) durumu okumasına ve işlemleri tetiklemesine olanak tanır |

## Omnitron'a ne zaman başvurursunuz {#when-you-reach-for-omnitron}

- **Bir proje çalıştırmak için.** Bir depoyu kaydedin, uygulamalarını seçin ve her ortam için bir yığın (stack) tanımlayın. [Projeler ve yığınlar](./projects.md)
- **Bir düğümü veya filoyu yönetmek için.** Bir yaşam döngüsü komutunu arka uç ve sahip (owner) boyunca takip edin, ardından komutu gerçekten çalıştıran ana makineyi inceleyin. [Düğüm mimarisi](./architecture.md)
- **İş devretmek veya otomatikleştirmek için.** Bir proje ekibine [Studio](./studio.md#team-room) içinde sınırları belirlenmiş bir görev verin veya bir ana makine olayını açıkça gözden geçirilmiş bir [akışa](./flows.md) bağlayın.
- **Bir hatayı araştırmak için.** [Console'da bir sağlık uyarısını izleyin](./console.md#read-a-warning) ve uygulamayı en son gözlemleriyle karşılaştırın. [Operasyonel tanılama](./diagnostics.md)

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

Diyagram **yerleşik modu (resident mode)** gösterir: koruyucu (guardian) arka ucu değiştirirken
sahip (owner) uygulamaları elinde tutar. Varsayılan bağlı modda (coupled mode), uygulama
yaşam döngüsüne arka uç da sahip olur. Bağlı moddan yerleşik moda geçmek ilk seferde bir
uygulama yeniden başlatması gerektirir; sonraki uyumlu arka uç devirleri bu süreçleri
koruyabilir. Bkz. [arka uç değişimi](./backend-handoff.md).

Sıradan CLI çağrıları kısa ömürlü RPC istemcileridir. Follow ve watch komutları,
operatör ihtiyaç duyduğu sürece bağlantılarını veya yoklama (polling) döngülerini açık tutar.

## Dosya sistemi düzeni {#filesystem-layout}

Varsayılan olarak Omnitron, kontrol düzlemi dosyalarını `~/.omnitron/` dizininde saklar.
`OMNITRON_HOME` başka bir örnek dizini seçer. Seçili düzen şu şekildedir:

:::filetree{title="~/.omnitron/"}
- `daemon.sock` — Özel yönetim soketi
- `daemon.pid` — Arka uç süreç kimliği
- `data/`
  - `daemon-state.db` — Kayıt defterleri, şifrelenmiş gizli anahtar kasası (`state_kv`), yürütme niyeti ve kalıcı durum
  - `application-logs.sqlite` — Uygulama günlüğü teslimat günlüğü (journal)
  - `backend-logs.sqlite` — Arka uç günlüğü teslimat günlüğü
- `runtime/`
  - `releases/` — Doğrulanmış, kurulu arka uç çalışma zamanları
- `execution/` — Yerleşik sahip (owner) ve koruyucu (guardian) kontrol dosyaları
- `secrets.enc` — Eski tek seferlik gizli anahtar içe aktarma dosyası (ilk yüklemede `daemon-state.db` içine taşınır ve bağlantısı kaldırılır)
- `logs/`
  - `omnitron.log` — Arka uç günlüğü
  - `omnitron.error.log` — Arka uç hataları
- `projects/` — Uygulama günlüğü arşivleri dahil proje ve yığın durumu
- `backups/` — Veritabanı dökümleri ve yakalanan kaynak arşivleri
:::

Mevcut durum deposu SQLite'dır; `state.json` yalnızca eski kurulumlar için bir içe
aktarma kaynağıdır. Yedeklemeler seçili `OMNITRON_HOME` altındaki `backups/` dizinini
kullanır; ayrı bir yedekleme dizini ayarı yoktur. Proje derlemeleri, konteyner birimleri
(volumes) ve yerel servis tanımları kendi konumlarına sahiptir.
[Gözlemlenebilirlik kılavuzu](./observability.md#putting-it-together--what-the-daemon-stores)
sorgu depolamasını teslimat günlüklerinden ve günlük arşivlerinden ayırt eder.

## Varsayılan uç noktalar {#default-endpoints}

| Düzlem | Uç Nokta | Amaç |
| ----- | -------- | ------- |
| Yönetim | `unix://~/.omnitron/daemon.sock` (mod `0o600`, yalnızca sahip) | CLI ↔ daemon — `OmnitronDaemon` servisi + yerleşik servislerin geri kalanı |
| TCP | Varsayılan olarak `tcp://127.0.0.1:9700` | Kimliği doğrulanmış daemon RPC'si; uzaktan erişim için bağlama adresini (bind address) yapılandırın |
| Console | Varsayılan olarak `http://localhost:9800` | Tarayıcı arayüzü; yayınlama ve arka uç uç noktaları yapılandırılan ağ geçidini (gateway) takip eder |

Unix soketi **güven sınırıdır** — yalnızca sahibe izin veren dosya
izinleri yerel CLI çağrılarını örtük kimlik doğrulamalı (implicit-auth) yapar. TCP ve HTTP
ise JWT gerektirir.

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
(her `IProcessEntry` için bir işletim sistemi süreci) tanımlayan bir `defineSystem(...)` dışa aktarır.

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

`defineSystem(...)` içinde tanımlanan her `IProcessEntry` tam olarak bir çatala
(fork) dönüşür (veya `instances > 1` olduğunda bir havuza). Alt süreç **yalnızca**
o modülün dosyasını içe aktarır — tam bir bootstrap yeniden yüklemesi yapılmaz —
böylece bağımlılıklar süreç düzeyinde izole kalır.

## Çoklu proje / çoklu yığın {#multi-project--multi-stack}

Bir **proje** bir veya daha fazla **yığına (stack)** sahiptir. Her yığın, bir ortam
için uygulama yapılandırmasını, altyapıyı ve yerleşimi seçer:

| Proje | Yığın | Uygulamalar |
| --- | --- | --- |
| `monorepo-A` | `dev` | `api`, `worker` |
| `monorepo-A` | `staging` | `api`, `worker`, `batch` |
| `monorepo-A` | `prod` | `api`, `worker`, `batch`, `scheduler` |
| `monorepo-B` | `prod` | `gateway`, `events` |

Yığın duyarlı komutlar (`omnitron stack status <project> <stack>`)
o yığın üzerinde çalışır. Ortamlar bir düğümü paylaşabilir veya farklı düğümleri
hedefleyebilir; aynı projenin yapılandırmaları olarak kalırlar. Yerleşim ve yaşam
döngüsü komutları için bkz. [projeler ve yığınlar](./projects.md).

## Yerleşik gözlemlenebilirlik {#built-in-observability}

Denetleyici süreç durumunu ve çıktısını yakalar. Ek sinyaller, uygulama
enstrümantasyonuna ve yapılandırılmış toplayıcılara (collectors) bağlıdır:

| Sinyal | Nerede |
| ------ | ----- |
| Uygulama çıktısı ve yapılandırılmış günlükler | Kalıcı yakalama ve uygulama başına döndürülen (rotated) dosyalar; bkz. [günlükler](./observability.md#logs) |
| Süreç başına metrikler | daemon tarafından toplanır, RPC + Prometheus metin formatıyla sunulur |
| Sağlık yoklamaları (probes) | Uygulama tarafından sağlanan kontroller ve tanımlanan hazırlık (readiness) yoklamaları |
| Çökme takibi | Yeniden başlatma sayısı, son hata, geri çekilme (backoff) durumu |
| Dağıtık izler (traces) | Yapılandırılmış uygulama izleme ve toplayıcılar |

Hem CLI hem de webapp bunları daemon üzerinden okur — dağıtılacak ayrı
bir metrik ajanı yoktur.

## Webapp (Omnitron Console) {#webapp-omnitron-console}

Console, `apps/omnitron/webapp/` konumunda yer alan ve daemon ile
`@omnitron-dev/netron-react` entegrasyonu ve tarayıcı istemcisi aracılığıyla iletişim kuran
bir React + Vite + MUI SPA'sıdır. Size şunları sunar:

- Uygulama başına durum kartlarıyla proje + yığın görünümü
- Filtrelemeli canlı günlük akışları
- Metrik grafikleri (CPU / RSS / olay döngüsü gecikmesi / RPC gecikmesi)
- Sağlık yoklamaları ve yeniden başlatma geçmişi
- Altyapı envanteri (Docker konteynerleri)
- Gizli anahtar (secret) düzenleyicisi (daemon'ın şifreli deposuna karşı)
- Uzak daemon'lar genelinde filo görünümü

Yayımlanan paket Console varlıklarını içerir. `omnitron webapp start`
sunum ağ geçidini uzlaştırır; `omnitron webapp open` yapılandırılmış adresi
açar. `omnitron webapp build` kaynak koddan çalışma (source checkout) içindir. Geliştirme için
HMR destekli bir Vite geliştirme sunucusu başlatmak üzere `apps/omnitron/webapp/` dizininde `pnpm dev`
komutunu çalıştırın.

→ Tam webapp referansı: [console](./console.md).

## Uyumluluk {#compatibility}

| Bileşen | Gereksinim |
| --------- | ----------- |
| Node.js | [Uyumluluk referansından](../reference/compatibility.md) desteklenen bir çalışma zamanı kullanın; yerel bağımlılıklar hedef Node ve işletim sistemi için nitelendirilmiştir |
| İşletim Sistemi | macOS, Linux. Windows, CLI + denetleyici dışı komutlar için çalışır; daemon Unix soketlerini varsayar |
| Docker | `infra` komutları için gereklidir (Postgres / Redis vb. sağlama) |
| Bun / Deno | Uygulamalar ayrı ayrı Bun/Deno üzerinde çalışabilir, ancak daemon Node bekler |

## Sonraki adımlar {#where-to-go-next}

- **Mimariye derinlemesine bakış:** [Mimari](./architecture.md) —
  her bileşen, her düzlem, her veri akışı.
- **CLI referansı:** [CLI](./cli.md) — her komut, her bayrak.
- **Daemon iç yapısı:** [Daemon](./daemon.md) — PID, durum deposu,
  zamanlayıcı, yaşam döngüsü.
- **Orkestratör:** [Orkestratör](./orchestrator.md) —
  bootstrap, dosya izleyici, bağımlılık çözümleyici.
- **RPC servisleri:** [Servisler referansı](./services-reference.md) —
  tüm yerleşik servisler ve metotları.
- **Console arayüzü:** [Console](./console.md).
