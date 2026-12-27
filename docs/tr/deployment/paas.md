---
sidebar_position: 4
id: "tr/deployment/paas"
slug: "/tr/docs/deployment/paas"
title: "PaaS Platformları (Fly.io / Railway / Render)"
description: "Hızlı canlıya çıkış için hazır yapılandırılmış PaaS dağıtımları."
locale: "tr"
canonicalId: "deployment/paas"
canonicalSha256: "0af23db4f55f026d"
---

# PaaS {#paas}

Operasyonel kontrol yerine yayınlama hızını tercih ettiğiniz durumlar için.
Aşağıda üç popüler seçenek ele alınmaktadır. Hepsi aynı temel akışı paylaşır:

1. Dockerfile dosyanızı gönderin.
2. Ortam değişkenlerini / gizli anahtarları (secrets) yapılandırın.
3. Aynı sağlayıcıdan yönetilen Postgres + Redis kaynaklarını oluşturun.
4. Hazır.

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
otomatik olarak enjekte eder. Kalıcı birim (persistent volume),
dağıtımlar arasında `~/.omnitron/` dizinini korur.

Çoklu bölge (multi-region) için:

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

Her bölgedeki makine yerel Postgres/Redis örneğini görür (Fly
bunları çoğaltır). Omnitron küme modu için `cluster.peers` değerini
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

Railway yayımlanan portu yoklar; bu nedenle `healthcheckPath`,
uygulamanın HTTP aktarımı üzerindeki bir rotaya istek atmalıdır — bu
rota `/healthz` değil, **`/health`** (`{"status":"online"}` JSON yanıtı)
rotasıdır. `/healthz` rotası yalnızca daemon'ın ayrı metrik portunda
(`9803`) bulunur.

İş akışı:

1. Depoyu GitHub'a gönderin.
2. `railway up` komutunu çalıştırın veya kontrol paneli üzerinden bağlayın.
3. Railway şablonlarından Postgres + Redis ekleyin (her biri tek tıkla).
4. Kontrol paneli üzerinden `JWT_SECRET` değerini ayarlayın.
5. Railway, Dockerfile dosyasını otomatik olarak algılar ve dağıtımı gerçekleştirir.

Ortam değişkenleri (otomatik enjekte edilir):

- `DATABASE_URL` — bağlı Postgres üzerinden
- `REDIS_URL` — bağlı Redis üzerinden
- `PORT` — Railway tarafından atanır. Omnitron `PORT` değişkenini
  okumaz; her süreç `transports.http.port` içinde açık bir port
  tanımlar (ör. `3001`). Yayımlanan portu buna sabitleyin veya kendi
  belirlediğiniz bir ortam değişkeninden portu süreç yapılandırmasına
  şablon olarak aktarın.

Kalıcı birimler (Omnitron durumu) için kontrol panelinden bir Volume
ekleyin, bunu `/var/lib/omnitron` dizinine bağlayın ve daemon'ın
`~/.omnitron` durumunu oraya yazması için `HOME` değişkenini aynı yola
ayarlayın.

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
      - { key: HOME, value: /var/lib/omnitron }   # daemon state → $HOME/.omnitron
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

Geri kalanını Render halleder. `generateValue: true` ilk dağıtımda
bir JWT gizli anahtarı üretir.

## PaaS genelinde ortak kalıplar {#common-patterns-across-paas}

### Başlatma komutu {#boot-command}

Her zaman:

```bash
pnpm omnitron up --foreground
```

`--foreground`, PaaS denetleyicisinin çalışan bir süreç görmesi için
Node'u bağlı tutar; sinyal yönetimini daemon devralır.

### Sağlık kontrolü yolu {#health-check-path}

**Yayımlanan uygulama portuna** karşı bir kontrol için `/health` yolunu
kullanın — Titan HTTP aktarımı orada `200` `{"status":"online"}`
döndürür. Prometheus tarzı `/healthz` (düz `200 ok`) yalnızca
**daemon'ın metrik portunda** (`9803`) bulunur; PaaS sağlayıcınız
izin veriyorsa portu dikkate alan bir kontrolle (Fly `[checks]`)
burayı hedefleyin. Ne `/readyz` ne de bir HTTP hazırlık (readiness)
rotası varsayılan olarak mevcuttur — `customRoutes` üzerinden bir tane
eklemek için [k8s notuna](./kubernetes.md#per-app-deployment) bakın.

### Kalıcı birim {#persistent-volume}

Örneğin `/var/lib/omnitron` dizinine bir birim bağlayın ve daemon'ın
`~/.omnitron` dizininin (PID, SQLite durumu, gizli anahtar deposu)
kalıcı olması için `HOME` değişkenini aynı yola ayarlayın. Bu olmadan
her dağıtım sıfırdan bir daemon başlatır — durumsuz (stateless) iş
yükleri için uygundur, ancak yeniden başlatmada çalışma süresi geçmişini
ve gizli anahtarları kaybeder.

### Gizli anahtarlar {#secrets}

Her zaman PaaS gizli anahtar yöneticisi (secret manager) üzerinden
yönetin. Asla `omnitron.config.ts` veya `config/default.json` içine yazmayın.

### Veritabanı geçişleri (migrations) {#database-migrations}

Çoğu PaaS bir "pre-deploy" veya "release" komutunu destekler:

```toml
# Fly.io fly.toml
[deploy]
  release_command = "pnpm omnitron infra migrate"

# Railway — separate one-off command
# Render — pre-deploy script in render.yaml
```

Yeni imaj trafik almaya başlamadan önce her dağıtımda bir kez çalışır.

### Ölçeklendirme {#scaling}

| PaaS | Nasıl |
| ---- | ----- |
| Fly | `fly scale count N --region X` |
| Railway | Kontrol paneli kaydırıcısı (replikalar) |
| Render | Plan tabanlı; ücretli planlarda otomatik ölçeklendirme |

PaaS ölçeklendirmesi **yataydır** (daha fazla pod). Omnitron düzeyindeki
ölçeklendirme (bir pod içindeki worker havuzları) `defineSystem` içinde
**süreç başına** yapılandırılır — bir süreçte `instances` değerini
ayarlayın ve ona bir `scaling` bloğu
(`{ strategy, maxInstances, targetCPU, ... }`) verin. Uygulama düzeyinde
bir `scaling` bloğu yoktur.

### Günlükler (Logs) {#logs}

Her PaaS, konteyner standart çıktısını (stdout) toplar. Üretim ortamı için:

- **Fly** — canlı takip için `fly logs`; Datadog/Logtail'e gönderin.
- **Railway** — Kontrol panelinden canlı takip; harici bir günlük
  toplayıcıya webhook ile aktarım.
- **Render** — Kontrol panelinden canlı takip; S3/SIEM'e günlük akışları.

Üretimde `logging.level` değerini `'info'` olarak ayarlayın; `'debug'`
değerini yalnızca süresi sınırlı incelemeler için kullanın.

## Tek bir PaaS servisinde çoklu uygulama {#multi-app-on-one-paas-service}

Tek bir Omnitron daemon'ı, tek bir konteyner içinde birden fazla Titan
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

Ardından PaaS çoklu port yapılandırması (Fly) veya birden fazla servis
(Railway) aracılığıyla her biri için portları dışa açın.

Tek konteynerli dağıtım daha ucuzdur ancak yalıtımı kaybeder —
tüm uygulamalar konteynerin kaynaklarını paylaşır.

## PaaS sınırlamaları {#paas-limitations}

- **Dosya sistemi geçiciliği** — açıkça tanımlanmış birimler olmadan
  `~/.omnitron/` her dağıtımda sıfırlanır. Üretim ortamı için birimler
  zorunludur.
- **PostgreSQL barındırma** — her PaaS üzerindeki yönetilen Postgres,
  saniyede yüzlerce istek için yeterlidir. TB ölçeğindeki veriler için
  AWS RDS / GCP Cloud SQL'e geçin.
- **İşlem gücü sınırları** — PaaS faturalandırma katmanları CPU / RAM'i
  sınırlar. Yoğun iş yükleri bu sınırları aşar.
- **Küme modu** — Omnitron'un küme (cluster) + filo (fleet) kalıpları,
  bilinen adreslere sahip uzun ömürlü daemon'lar varsayar. PaaS ise
  konteynerleri sıklıkla farklı ana makinelere yeniden zamanlar. Bunun
  yerine yönetilen Postgres / Redis ile bölge başına tek düğümlü
  daemon kullanın.

Daha fazla kontrol için [Kubernetes](./kubernetes.md) veya
[VM üzerinde Docker Compose](./docker.md) belgelerine bakın.

## Kabaca maliyet tahmini {#cost-rough-order}

Küçük bir üretim kurulumu için aylık yaklaşık maliyet:

| PaaS | İşlem Gücü + DB + Redis | Toplam |
| ---- | ----------------------- | ------ |
| Fly | paylaşımlı CPU, 2 GB + küçük DB + küçük Redis | $30–60 |
| Railway | başlangıç katmanı + DB + Redis | $20–50 |
| Render | standart plan + DB + Redis | $50–100 |

Rakamlar trafiğe göre büyük ölçüde değişir. PaaS, aylık $0–$300
aralığında öne çıkar; bunun ötesinde Kubernetes maliyet açısından
avantajı yakalar.

## Ayrıca bakınız {#see-also}

- [Docker Compose](./docker.md) — tek ana makine alternatifi
- [Kubernetes](./kubernetes.md) — PaaS yetersiz kaldığında
- [Bare-metal](./bare-metal.md) — kendi sunucunuz seçeneği
- [Yapılandırma](./../omnitron/configuration.md)
