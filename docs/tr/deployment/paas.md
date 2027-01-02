---
sidebar_position: 4
id: "tr/deployment/paas"
slug: "/tr/docs/deployment/paas"
title: "PaaS Dağıtımı (Fly.io / Railway / Render)"
description: "Üretime hızlı çıkış için hazır yaklaşımlı PaaS dağıtımları."
locale: "tr"
canonicalId: "deployment/paas"
canonicalSha256: "256b0bace93c7371"
---

# PaaS {#paas}

Operasyonel kontrol yerine yayınlama hızını tercih ettiğiniz durumlar için.
Aşağıda üç popüler seçenek ele alınmaktadır. Hepsi aynı temel akışı izler:

1. Dockerfile dosyanızı gönderin.
2. Ortam değişkenlerini / gizli anahtarları (secrets) yapılandırın.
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
  # lives on port 9803, which is loopback-only (127.0.0.1) in v0.4.51.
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

# Secrets (also set OMNITRON_DATABASE_URL to the attached Postgres URL for master boot):
fly secrets set JWT_SECRET=$(openssl rand -hex 48) OMNITRON_DATABASE_URL="<postgres-url>"

# Deploy:
fly deploy
```

Fly, bağlı kaynaklardan `DATABASE_URL` ve `REDIS_URL` ortam değişkenlerini
otomatik olarak enjekte eder. Kalıcı disk birimi, dağıtımlar boyunca
`~/.omnitron/` dizinini korur.

Çoklu bölge (multi-region) için:

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

Her bölgedeki makine yerel Postgres/Redis örneğini görür (Fly bunları
replike eder). Omnitron küme modu için PostgreSQL yetkili koordinasyonu
yapılandırın (`cluster.discovery: 'postgres'`, `clusterId`, `recipientId` ve
yazılabilir birincil sunucuyu işaret eden `OMNITRON_CLUSTER_DATABASE_URL` —
eski `cluster.peers` oylaması desteklenmemektedir; bkz. [Küme](../omnitron/cluster.md)).

## Railway {#railway}

`railway.json`:

```json
{
  "$schema": "https://railway.app/railway.schema.json",
  "build":   { "builder": "DOCKERFILE" },
  "deploy": {
    "startCommand":         "pnpm omnitron up --foreground --master --no-infra",
    "healthcheckPath":      "/health",
    "healthcheckTimeout":   30,
    "restartPolicyType":    "ON_FAILURE",
    "restartPolicyMaxRetries": 10
  }
}
```

Railway yayınlanan portu yoklar; bu nedenle `healthcheckPath`, uygulamanın
HTTP aktarım katmanındaki bir rotaya yönelmelidir — bu rota `/healthz`
değil, **`/health`** (`{"status":"online"}` JSON yanıtı) olmalıdır. `/healthz`
rotası yalnızca daemon'un ayrı metrik portunda (`9803`) bulunur.

İş akışı:

1. Depoyu GitHub'a gönderin.
2. `railway up` komutunu çalıştırın veya kontrol paneli üzerinden bağlayın.
3. Railway şablonlarından Postgres + Redis ekleyin (her biri tek tıkla).
4. Kontrol paneli üzerinden `JWT_SECRET` ve `OMNITRON_DATABASE_URL` (bağlı Postgres bağlantı dizesini kullanarak) değerlerini ayarlayın.
5. Railway, Dockerfile'ı otomatik olarak algılar ve dağıtımı gerçekleştirir.

Ortam değişkenleri (otomatik enjekte edilen):

- `DATABASE_URL` — bağlı Postgres örneğinden
- `REDIS_URL` — bağlı Redis örneğinden
- `PORT` — Railway tarafından atanır. Omnitron `PORT` değişkenini okumaz;
  her süreç kendi `transports.http.port` alanında açık bir port belirtir
  (ör. `3001`). Yayınlanan portu bu değere sabitleyin veya kendi tanımladığınız
  bir ortam değişkeninden portu süreç yapılandırmasına şablon olarak aktarın.

Kalıcı disk birimleri (Omnitron durumu) için kontrol panelinden bir
Volume ekleyin, `/var/lib/omnitron` yoluna bağlayın ve daemon'un durumunu
doğrudan bu birime yazması için `OMNITRON_HOME` değişkenini aynı yola ayarlayın.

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
      - { fromDatabase: { name: platform-pg, property: connectionString }, key: OMNITRON_DATABASE_URL }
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

Geri kalanını Render halleder. `generateValue: true`, ilk dağıtımda
otomatik olarak bir JWT gizli anahtarı üretir.

## PaaS Platformlarında Ortak Örüntüler {#common-patterns-across-paas}

### Başlatma komutu {#boot-command}

Her zaman:

```bash
pnpm omnitron up --foreground --master --no-infra
```

`--foreground`, PaaS denetleyicisinin çalışan bir süreç görmesi ve sinyal
yönetiminin daemon'da kalması için Node'u ön planda tutar; `--master`, yeni bir
`OMNITRON_HOME` biriminde TTY olmayan ilk çalıştırma çıkışını engeller;
`--no-infra` ise yönetilen Postgres (`OMNITRON_DATABASE_URL` aracılığıyla
sağlanan) ve Redis bağlı olduğunda yerel Docker kurulumunu atlar.

### Sağlık kontrolü yolu {#health-check-path}

**Yayınlanan uygulama portuna** karşı yapılacak kontroller için `/health` yolunu
kullanın — Titan HTTP aktarım katmanı burada `200` `{"status":"online"}` döndürür.
Prometheus tarzı `/healthz` (düz `200 ok`) yalnızca **daemon'un metrik portunda**
(`9803`) bulunur; bu port `v0.4.51` sürümünde loopback (`127.0.0.1`) adresine
sabitlenmiştir ve dolayısıyla harici PaaS port kontrolleri tarafından erişilemez
— bu yüzden her zaman uygulamanın `/health` rotasını hedefleyin. Varsayılan
olarak ne `/readyz` ne de bir HTTP hazırlık (readiness) rotası mevcuttur —
`customRoutes` üzerinden eklemek için [k8s notuna](./kubernetes.md#per-app-deployment) bakın.

### Kalıcı disk birimi {#persistent-volume}

Örneğin `/var/lib/omnitron` yoluna bir disk birimi bağlayın ve `OMNITRON_HOME`
değişkenini aynı yola ayarlayın; böylece daemon durumu (PID, SQLite durumu,
gizli anahtar deposu) oturum açma `HOME` dizinini değiştirmeden kalıcı hale gelir.
Bu olmadan her dağıtım sıfırdan bir daemon başlatır — durumsuz iş yükleri için
uygundur ancak yeniden başlatmada çalışma süresi geçmişini ve gizli anahtarları kaybeder.

### Gizli anahtarlar {#secrets}

Her zaman PaaS gizli anahtar yöneticisi aracılığıyla yönetin. Asla
`omnitron.config.ts` veya `config/default.json` içinde tutmayın.

### Veritabanı migrasyonları {#database-migrations}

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
almaya başlamadan önce dağıtım başına bir kez çalışır.

### Ölçeklendirme {#scaling}

| PaaS | Yöntem |
| ---- | ------ |
| Fly | `fly scale count N --region X` |
| Railway | Kontrol paneli kaydırıcısı (replikalar) |
| Render | Plan tabanlı; ücretli planlarda otomatik ölçeklendirme |

PaaS ölçeklendirmesi **yataydır** (daha fazla pod). Omnitron düzeyindeki
ölçeklendirme (bir pod içindeki worker havuzları), `defineSystem` içinde
**süreç başına** yapılandırılır — bir süreçte `instances` değerini ayarlayın ve
ona bir `scaling` bloğu (`{ strategy, maxInstances, targetCPU, ... }`) verin.
Uygulama düzeyinde bir `scaling` bloğu yoktur.

### Günlükler {#logs}

Her PaaS, konteyner `stdout` çıktısını toplar. Üretim ortamı için:

- **Fly** — canlı takip için `fly logs`; Datadog/Logtail'e aktarın.
- **Railway** — Kontrol panelinde canlı takip; harici günlük toplayıcıya
  webhook ile aktarım.
- **Render** — Kontrol panelinde canlı takip; S3/SIEM'e günlük akışı.

Üretim ortamında `logging.level` değerini `'info'` olarak ayarlayın; `'debug'`
değerini yalnızca belirli bir süreyle sınırlı incelemeler için kullanın.

## Tek PaaS Hizmetinde Çoklu Uygulama {#multi-app-on-one-paas-service}

Tek bir Omnitron daemon'u, tek bir konteyner içinde birden fazla Titan
uygulamasını denetleyebilir. `omnitron.config.ts` dosyasında yapılandırın:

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

Ardından PaaS çoklu port yapılandırması (Fly) veya birden fazla hizmet
(Railway) aracılığıyla her biri için portları dışa açın.

Tek konteynerli dağıtım daha ucuzdur ancak izolasyonu ortadan kaldırır —
tüm uygulamalar konteynerin kaynaklarını paylaşır.

## PaaS Sınırlamaları {#paas-limitations}

- **Dosya sistemi geçiciliği** — açıkça tanımlanmış disk birimleri olmadan
  `~/.omnitron/` her dağıtımda sıfırlanır. Üretim ortamı için kalıcı disk
  birimleri zorunludur.
- **PostgreSQL barındırma** — her PaaS üzerindeki yönetilen Postgres,
  saniyede yüzlerce istek için yeterlidir. TB ölçeğindeki veriler için AWS RDS
  / GCP Cloud SQL'e geçin.
- **Hesaplama limitleri** — PaaS faturalandırma katmanları CPU / RAM sınırları
  koyar. Yoğun iş yükleri bu sınırları aşar.
- **Küme modu** — Omnitron'un küme + filo örüntüleri, bilinen adreslere sahip
  uzun ömürlü daemon'lar varsayar. PaaS genellikle konteynerleri farklı ana
  bilgisayarlara yeniden zamanlar. Bunun yerine yönetilen Postgres / Redis ile
  bölge başına tek düğümlü daemon kullanın.

Daha fazla kontrol için [Kubernetes](./kubernetes.md) veya
[Bir Sanal Makinede Docker Compose](./docker.md) belgelerine bakın.

## Yaklaşık Maliyetler {#cost-rough-order}

Küçük bir üretim kurulumu için aylık yaklaşık maliyetler:

| PaaS | İşlem Gücü + DB + Redis | Toplam |
| ---- | ----------------------- | ------ |
| Fly | paylaşımlı CPU, 2 GB + küçük DB + küçük Redis | $30–60 |
| Railway | başlangıç katmanı + DB + Redis | $20–50 |
| Render | standart plan + DB + Redis | $50–100 |

Rakamlar trafiğe bağlı olarak büyük ölçüde değişir. PaaS, aylık $0–$300
aralığında öne çıkar; bunun ötesinde Kubernetes maliyet açısından avantaj yakalar.

## Ayrıca bakınız {#see-also}

- [Docker Compose](./docker.md) — tek sunucu alternatifi
- [Kubernetes](./kubernetes.md) — PaaS sınırlarını aştığınızda
- [Bare-metal](./bare-metal.md) — kendi sunucunuz seçeneği
- [Yapılandırma](./../omnitron/configuration.md)
