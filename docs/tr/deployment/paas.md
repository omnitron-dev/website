---
sidebar_position: 4
id: "tr/deployment/paas"
slug: "/tr/docs/deployment/paas"
title: "PaaS Dağıtımı (Fly.io / Railway / Render)"
description: "Üretime hızlı geçiş için hazır kalıplı PaaS dağıtımları."
locale: "tr"
canonicalId: "deployment/paas"
canonicalSha256: "4b05caee3b53e204"
---

# PaaS {#paas}

Operasyonel kontrol yerine yayınlama hızını tercih ettiğiniz durumlar için.
Aşağıda üç popüler seçenek ele alınmaktadır. Hepsi aynı temel yapıya sahiptir:

1. Dockerfile dosyanızı gönderin (push).
2. Ortam değişkenlerini / gizli bilgileri (secrets) yapılandırın.
3. Aynı sağlayıcıdan yönetilen Postgres + Redis kaynaklarını oluşturun.
4. İşlem tamam.

## Fly.io {#flyio}

`fly.toml`:

```toml
app = "platform"
primary_region = "fra"

[build]
  dockerfile = "Dockerfile"

[env]
  NODE_ENV = "production"
  OMNITRON_HOME = "/var/lib/omnitron"   # persistent controller state

[mounts]
  source      = "omnitron_data"
  destination = "/var/lib/omnitron"

[http_service]
  internal_port = 3001                 # public app (Titan HTTP transport)
  force_https   = true
  auto_stop_machines  = false
  auto_start_machines = true
  min_machines_running = 1
  # The app transport serves /health (JSON {status:"online"}); use that for the
  # HTTP check below. There is no /healthz on this port — the daemon's /healthz
  # lives on port 9803, bound to loopback by default.
  [[http_service.checks]]
    method   = "GET"
    path     = "/health"
    interval = "15s"
    timeout  = "5s"

[[vm]]
  cpu_kind = "shared"
  cpus     = 2
  memory_mb = 2048
```

```bash
# Provision DB:
fly postgres create --name platform-pg --region fra
fly postgres attach platform-pg

# Provision Redis:
fly redis create --name platform-redis --region fra
fly redis attach platform-redis

# Secrets:
fly secrets set JWT_SECRET=$(openssl rand -hex 48)

# Deploy:
fly deploy
```

Fly, bağlı kaynaklardan `DATABASE_URL` ve `REDIS_URL` ortam değişkenlerini
otomatik olarak enjekte eder. Kalıcı birim (persistent volume), dağıtımlar
arasında `~/.omnitron/` dizinini korur.

Çoklu bölge (multi-region) için:

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

Her bölgedeki makine yerel Postgres/Redis örneğini görür (Fly bunları
çoğaltır). Omnitron küme (cluster) modu için `cluster.peers` değerini
Fly dahili DNS adlarına ayarlayın.

## Railway {#railway}

`railway.json`:

```json
{
  "$schema": "https://railway.app/railway.schema.json",
  "build":   { "builder": "DOCKERFILE" },
  "deploy": {
    "startCommand":         "pnpm omnitron up --foreground",
    "healthcheckPath":      "/health",
    "healthcheckTimeout":   30,
    "restartPolicyType":    "ON_FAILURE",
    "restartPolicyMaxRetries": 10
  }
}
```

Railway yayınlanan portu yoklar, bu nedenle `healthcheckPath` uygulamanın
HTTP aktarımındaki (transport) bir rotaya istek atmalıdır; bu rota `/healthz`
değil, **`/health`** (JSON `{"status":"online"}`) rotasıdır. `/healthz` rotası
yalnızca daemon'ın ayrı metrik portunda (`9803`) bulunur.

İş akışı:

1. Depoyu GitHub'a gönderin.
2. `railway up` komutunu çalıştırın veya kontrol paneli üzerinden bağlayın.
3. Railway şablonlarından Postgres + Redis ekleyin (her biri tek tıkla).
4. Kontrol paneli üzerinden `JWT_SECRET` değerini ayarlayın.
5. Railway, Dockerfile'ı otomatik olarak algılar ve dağıtımı gerçekleştirir.

Ortam değişkenleri (otomatik enjekte edilen):

- `DATABASE_URL` — bağlı Postgres'ten
- `REDIS_URL` — bağlı Redis'ten
- `PORT` — Railway tarafından atanır. Omnitron `PORT` değişkenini okumaz;
  her işlem kendi `transports.http.port` alanında açık bir port belirtir
  (ör. `3001`). Yayınlanan portu bu değere sabitleyin veya kendi belirlediğiniz
  bir ortam değişkeninden portu işlem yapılandırmasına şablon olarak aktarın.

Kalıcı birimler (Omnitron durumu) için kontrol panelinde bir Volume ekleyin,
bunu `/var/lib/omnitron` yoluna bağlayın ve daemon'ın durumunu doğrudan bu
birime yazması için `OMNITRON_HOME` değişkenini aynı yola ayarlayın.

## Render {#render}

`render.yaml`:

```yaml
services:
  - type: web
    name: platform
    runtime: docker
    dockerfilePath: ./Dockerfile
    plan: standard
    region: oregon
    autoDeploy: true
    healthCheckPath: /health          # app transport route; /healthz is daemon-only (port 9803)
    envVars:
      - { key: NODE_ENV, value: production }
      - { key: OMNITRON_HOME, value: /var/lib/omnitron }   # persistent controller state directory
      - { key: JWT_SECRET, generateValue: true }
      - { fromDatabase: { name: platform-pg, property: connectionString }, key: DATABASE_URL }
      - { fromService:  { name: platform-redis, type: redis, property: connectionString }, key: REDIS_URL }
    disk:
      name: omnitron-state
      mountPath: /var/lib/omnitron
      sizeGB: 5

databases:
  - name: platform-pg
    plan: standard
    region: oregon

  - type: redis
    name: platform-redis
    plan: standard
    region: oregon
```

```bash
# Or just connect the repo via the dashboard — render.yaml is auto-detected.
```

Kalanını Render halleder. `generateValue: true` ilk dağıtımda bir JWT
gizli anahtarı üretir.

## PaaS genelinde ortak kalıplar {#common-patterns-across-paas}

### Başlatma komutu {#boot-command}

Her zaman:

```bash
pnpm omnitron up --foreground
```

`--foreground` Node'u ön planda bağlı tutar, böylece PaaS denetleyicisi
çalışan bir işlem görür; sinyal yönetimini daemon devralır.

### Sağlık kontrolü yolu {#health-check-path}

**Yayınlanan uygulama portuna** yönelik bir kontrol için `/health` yolunu
kullanın — Titan HTTP aktarımı burada `200` `{"status":"online"}` döndürür.
Prometheus tarzı `/healthz` (düz `200 ok`) yalnızca **daemon'ın metrik
portunda** (`9803`) bulunur; PaaS sağlayıcınız izin veriyorsa bunu port
duyarlı bir kontrolle (Fly `[checks]`) hedefleyin. Varsayılan olarak ne
`/readyz` ne de bir HTTP hazırlık (readiness) rotası mevcuttur —
`customRoutes` aracılığıyla bir tane eklemek için
[k8s notuna](./kubernetes.md#per-app-deployment) bakın.

### Kalıcı birim {#persistent-volume}

Örneğin `/var/lib/omnitron` yoluna bir birim bağlayın ve `OMNITRON_HOME`
değişkenini aynı yola ayarlayın; böylece daemon'ın durumu (PID, SQLite
durumu, gizli bilgi deposu) oturum `HOME` dizinini yeniden kullanmaya gerek
kalmadan korunur. Bu olmadan her dağıtım sıfırdan bir daemon başlatır —
durumsuz (stateless) iş yükleri için uygundur ancak yeniden başlatmada çalışma
süresi geçmişini ve gizli bilgileri kaybeder.

### Gizli bilgiler {#secrets}

Her zaman PaaS gizli bilgi yöneticisi üzerinden yönetin. Asla
`omnitron.config.ts` veya `config/default.json` içine yazmayın.

### Veritabanı geçişleri (migrations) {#database-migrations}

Çoğu PaaS bir "pre-deploy" (dağıtım öncesi) veya "release" (sürüm) komutunu destekler:

```toml
# Fly.io fly.toml
[deploy]
  release_command = "pnpm omnitron migrate up --config omnitron.migrations.js"

# Railway — separate one-off command
# Render — pre-deploy script in render.yaml
```

Daemon olmadan konteynerize sürüm komutları için tek başına çalışan
`omnitron migrate up --config <file>` komutunu kullanın. Yeni imaj trafik
almadan önce dağıtım başına bir kez çalışır.

### Ölçeklendirme {#scaling}

| PaaS | Nasıl |
| ---- | --- |
| Fly | `fly scale count N --region X` |
| Railway | Kontrol paneli kaydırıcısı (replikalar) |
| Render | Plana dayalı; ücretli planlarda otomatik ölçeklendirme |

PaaS ölçeklendirmesi **yataydır** (daha fazla pod). Omnitron düzeyindeki
ölçeklendirme (bir pod içindeki worker havuzları) `defineSystem` içinde
**işlem başına** yapılandırılır — bir işlem üzerinde `instances` değerini
ayarlayın ve ona bir `scaling` bloğu
(`{ strategy, maxInstances, targetCPU, ... }`) verin. Uygulama düzeyinde
bir `scaling` bloğu yoktur.

### Günlükler (Logs) {#logs}

Her PaaS, konteyner stdout çıktısını toplar. Üretim ortamı için:

- **Fly** — Canlı takip için `fly logs`; Datadog/Logtail'e aktarın.
- **Railway** — Kontrol paneli canlı takibi; harici günlük toplayıcıya
  webhook ile aktarın.
- **Render** — Kontrol paneli canlı takibi; S3/SIEM'e günlük akışı sağlayın.

Üretim ortamında `logging.level` ayarını `'info'` yapın; `'debug'` düzeyini
yalnızca belirli bir süreyle sınırlı incelemeler için kullanın.

## Tek bir PaaS servisinde çoklu uygulama {#multi-app-on-one-paas-service}

Tek bir Omnitron daemon'ı, bir konteyner içinde birden fazla Titan
uygulamasını denetleyebilir. `omnitron.config.ts` içinde yapılandırın:

```typescript
export default defineEcosystem({
  apps: [
    { name: 'api',    bootstrap: './apps/api/dist/bootstrap.js' },
    { name: 'worker', bootstrap: './apps/worker/dist/bootstrap.js' },
    { name: 'ws',     bootstrap: './apps/ws/dist/bootstrap.js' },
  ],
  // ...
});
```

Ardından her biri için PaaS çoklu port yapılandırması (Fly) veya birden çok
servis (Railway) aracılığıyla portları dışa açın.

Tek konteynerli dağıtım daha ucuzdur ancak izolasyonu ortadan kaldırır —
tüm uygulamalar konteynerin kaynaklarını paylaşır.

## PaaS sınırlamaları {#paas-limitations}

- **Dosya sistemi geçiciliği** — açıkça tanımlanmış birimler olmadan
  `~/.omnitron/` her dağıtımda sıfırlanır. Üretim ortamı için birimler zorunludur.
- **PostgreSQL barındırma** — her PaaS üzerindeki yönetilen Postgres saniyede
  yüzlerce istek için yeterlidir. TB ölçeğindeki veriler için AWS RDS /
  GCP Cloud SQL'e geçin.
- **Hesaplama sınırları** — PaaS faturalandırma katmanları CPU / RAM'i sınırlar.
  Ağır iş yükleri bu sınırları aşar.
- **Küme (cluster) modu** — Omnitron'un küme + filo (fleet) kalıpları,
  bilinen adreslere sahip uzun ömürlü daemon'lar varsayar. PaaS genellikle
  konteynerleri farklı ana bilgisayarlara yeniden zamanlar. Bunun yerine
  yönetilen Postgres / Redis ile bölge başına tek düğümlü daemon kullanın.

Daha fazla kontrol için [Kubernetes](./kubernetes.md) veya
[Bir VM üzerinde Docker Compose](./docker.md) belgelerine bakın.

## Yaklaşık maliyet tahmini {#cost-rough-order}

Küçük bir üretim kurulumu için aylık yaklaşık maliyet:

| PaaS | Hesaplama + DB + Redis | Toplam |
| ---- | ---------------------- | ----- |
| Fly | paylaşımlı CPU, 2 GB + küçük DB + küçük Redis | $30–60 |
| Railway | başlangıç katmanı + DB + Redis | $20–50 |
| Render | standart plan + DB + Redis | $50–100 |

Rakamlar trafiğe bağlı olarak büyük ölçüde değişir. PaaS aylık $0–$300
aralığında öne çıkar; bunun ötesinde Kubernetes maliyet açısından avantajı yakalar.

## Ayrıca bakınız {#see-also}

- [Docker Compose](./docker.md) — tek sunuculu alternatif
- [Kubernetes](./kubernetes.md) — PaaS sınırlarını aştığınızda
- [Bare-metal](./bare-metal.md) — kendi sunucunuz seçeneği
- [Yapılandırma](./../omnitron/configuration.md)
