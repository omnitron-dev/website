---
sidebar_position: 4
id: "tr/deployment/paas"
slug: "/tr/docs/deployment/paas"
title: "PaaS ile Dağıtım (Fly.io / Railway / Render)"
description: "Hızlı canlıya alma için hazır kalıplı PaaS dağıtımları."
locale: "tr"
canonicalId: "deployment/paas"
canonicalSha256: "2fcde1f43b020586"
---

# PaaS ile Dağıtım {#paas}

Operasyonel kontrol yerine hızlı dağıtımı tercih ettiğiniz durumlar içindir.
Aşağıda üç popüler seçenek ele alınmaktadır. Hepsi aynı temel akışı izler:

1. Dockerfile dosyanızı gönderin.
2. Ortam değişkenlerini / gizli verileri yapılandırın.
3. Aynı sağlayıcı üzerinden yönetilen Postgres + Redis kaynaklarını oluşturun.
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
otomatik olarak enjekte eder. Kalıcı birim, dağıtımlar arasında
`~/.omnitron/` dizinini korur.

Çoklu bölge için:

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

Her bölgedeki makine yerel Postgres/Redis örneğini görür (Fly bunları
çoğaltır). Omnitron küme modu için PostgreSQL-yetkili koordinasyonu
yapılandırın (`cluster.discovery: 'postgres'`, `clusterId`, `recipientId` ve
yazılabilir birincil düğüme işaret eden `OMNITRON_CLUSTER_DATABASE_URL` — eski
`cluster.peers` oylaması desteklenmez; bkz. [Küme](../omnitron/cluster.md)).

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

Railway yayınlanan portu yoklar; bu nedenle `healthcheckPath` değeri
uygulamanın HTTP aktarımındaki bir rotaya isabet etmelidir — bu rota
`/healthz` değil, **`/health`** (JSON `{"status":"online"}`) rotasıdır.
`/healthz` rotası yalnızca daemon'un ayrı metrik portunda (`9803`) bulunur.

İş akışı:

1. Depoyu GitHub'a gönderin.
2. `railway up` komutunu çalıştırın veya pano üzerinden bağlayın.
3. Railway şablonlarından Postgres + Redis ekleyin (her biri tek tıkla).
4. Pano üzerinden `JWT_SECRET` değerini ayarlayın.
5. Railway, Dockerfile dosyasını otomatik olarak algılar ve dağıtır.

Ortam değişkenleri (otomatik enjekte edilir):

- `DATABASE_URL` — bağlı Postgres kaynağından
- `REDIS_URL` — bağlı Redis kaynağından
- `PORT` — Railway tarafından atanır. Omnitron `PORT` değişkenini okumaz; her
  süreç kendi `transports.http.port` ayarında açık bir port bildirir
  (ör. `3001`). Yayınlanan portu buna sabitleyin veya portu kendi
  belirlediğiniz bir ortam değişkeninden süreç yapılandırmasına şablonlayın.

Kalıcı birimler (Omnitron durumu) için panodan bir Volume ekleyin,
`/var/lib/omnitron` yoluna bağlayın ve daemon'un durumunu doğrudan bu birime
yazması için `OMNITRON_HOME` değişkenini aynı yola ayarlayın.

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

Gerisini Render halleder. `generateValue: true`, ilk dağıtımda bir JWT
gizli anahtarı üretir.

## PaaS genelinde ortak örüntüler {#common-patterns-across-paas}

### Başlatma komutu {#boot-command}

Her zaman:

```bash
pnpm omnitron up --foreground
```

`--foreground`, PaaS denetleyicisinin çalışan bir süreç görmesi için
Node'u bağlı tutar; sinyal yönetimini daemon devralır.

### Sağlık kontrolü yolu {#health-check-path}

**Yayınlanan uygulama portuna** karşı yapılacak kontroller için `/health`
yolunu kullanın — Titan HTTP aktarımı burada `200` `{"status":"online"}`
yanıtını döndürür. Prometheus tarzı `/healthz` (düz `200 ok`) yalnızca
**daemon'un metrik portunda** (`9803`) yaşar; PaaS sağlayıcınız izin
veriyorsa port duyarlı bir kontrolle (Fly `[checks]`) burayı hedefleyin.
Kutudan çıktığı haliyle ne `/readyz` ne de bir HTTP hazırlık rotası mevcuttur
— `customRoutes` üzerinden eklemek için [k8s notuna](./kubernetes.md#per-app-deployment)
bakın.

### Kalıcı birim {#persistent-volume}

Örneğin `/var/lib/omnitron` yoluna bir birim bağlayın ve daemon'un
durumunun (PID, SQLite durumu, gizli veri deposu) oturum açma `HOME`
dizinini başka amaçla kullanmadan kalıcı olması için `OMNITRON_HOME`
değişkenini aynı yola ayarlayın. Bu olmadan her dağıtım sıfırdan bir
daemon başlatır — durumsuz iş yükleri için uygundur ancak yeniden
başlatmada çalışma süresi geçmişini ve gizli verileri kaybeder.

### Gizli veriler {#secrets}

Her zaman PaaS gizli veri yöneticisi üzerinden yönetin. Asla
`omnitron.config.ts` veya `config/default.json` içine koymayın.

### Veritabanı migrasyonları {#database-migrations}

Çoğu PaaS bir "pre-deploy" veya "release" komutunu destekler:

```toml
# Fly.io fly.toml
[deploy]
  release_command = "pnpm omnitron migrate up --config omnitron.migrations.js"

# Railway — separate one-off command
# Render — pre-deploy script in render.yaml
```

Daemon olmadan konteynerize edilmiş sürüm komutları için tek başına
`omnitron migrate up --config <file>` kullanın. Yeni imaj trafik almadan
önce her dağıtımda bir kez çalışır.

### Ölçekleme {#scaling}

| PaaS | Yöntem |
| ---- | ------ |
| Fly | `fly scale count N --region X` |
| Railway | Pano kaydırıcısı (kopya sayısı) |
| Render | Plana bağlı; ücretli planlarda otomatik ölçekleme |

PaaS ölçeklemesi **yataydır** (daha fazla pod). Omnitron düzeyinde
ölçekleme (bir pod içindeki worker havuzları) `defineSystem` içinde
**süreç bazında** yapılandırılır — bir süreçte `instances` değerini
ayarlayın ve ona bir `scaling` bloğu verin (`{ strategy, maxInstances, targetCPU, ... }`).
Uygulama düzeyinde bir `scaling` bloğu yoktur.

### Günlükler {#logs}

Her PaaS, konteyner stdout çıktısını toplar. Üretim ortamı için:

- **Fly** — canlı akış için `fly logs`; Datadog/Logtail'e gönderin.
- **Railway** — panodan canlı akış; harici günlük toplayıcıya webhook.
- **Render** — panodan canlı akış; S3/SIEM'e günlük akışları.

Üretimde `logging.level` ayarını `'info'` yapın; `'debug'` seviyesini
yalnızca süresi sınırlı incelemeler için kullanın.

## Tek PaaS servisinde çoklu uygulama {#multi-app-on-one-paas-service}

Tek bir Omnitron daemon'u tek bir konteynerde birden fazla Titan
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

Ardından her biri için PaaS çoklu port yapılandırması (Fly) veya
birden fazla servis (Railway) aracılığıyla portları dışa açın.

Tek konteynerli dağıtım daha ucuzdur ancak izolasyon kaybına yol açar —
tüm uygulamalar konteynerin kaynaklarını paylaşır.

## PaaS sınırlamaları {#paas-limitations}

- **Dosya sistemi geçiciliği** — açık birimler olmadan `~/.omnitron/`
  her dağıtımda sıfırlanır. Üretim için birimler zorunludur.
- **PostgreSQL barındırma** — her PaaS üzerindeki yönetilen Postgres
  saniyede yüzlerce istek için yeterlidir. TB ölçeğindeki veriler için
  AWS RDS / GCP Cloud SQL'e geçin.
- **İşlem gücü sınırları** — PaaS faturalandırma katmanları CPU / RAM
  sınırı koyar. Ağır iş yükleri bunları aşar.
- **Küme modu** — Omnitron'un küme + filo örüntüleri bilinen adreslere
  sahip uzun ömürlü daemon'lar varsayar. PaaS, konteynerleri sıklıkla
  farklı ana bilgisayarlara yeniden zamanlar. Bunun yerine yönetilen
  Postgres / Redis ile bölge başına tek düğümlü daemon kullanın.

Daha fazla kontrol için [Kubernetes](./kubernetes.md) veya
[Bir VM üzerinde Docker Compose](./docker.md) belgelerine bakın.

## Kabaca maliyet tahmini {#cost-rough-order}

Küçük bir üretim kurulumu için yaklaşık aylık maliyet:

| PaaS | İşlem Gücü + DB + Redis | Toplam |
| ---- | ------------------------ | ------ |
| Fly | paylaşımlı CPU, 2 GB + küçük DB + küçük Redis | $30–60 |
| Railway | başlangıç katmanı + DB + Redis | $20–50 |
| Render | standart plan + DB + Redis | $50–100 |

Rakamlar trafiğe göre büyük ölçüde değişir. PaaS, aylık $0–$300
aralığında öne çıkar; bunun ötesinde Kubernetes maliyet açısından
arayı kapatır.

## Ayrıca bakınız {#see-also}

- [Docker Compose](./docker.md) — tek sunuculu alternatif
- [Kubernetes](./kubernetes.md) — PaaS sınırlarını aştığınızda
- [Bare-metal](./bare-metal.md) — kendi sunucunuz seçeneği
- [Yapılandırma](./../omnitron/configuration.md)
