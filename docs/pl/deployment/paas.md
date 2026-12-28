---
sidebar_position: 4
id: "pl/deployment/paas"
slug: "/pl/docs/deployment/paas"
title: "Platformy PaaS (Fly.io / Railway / Render)"
description: "Gotowe schematy wdrożeń PaaS dla szybkiego uruchomienia na produkcji."
locale: "pl"
canonicalId: "deployment/paas"
canonicalSha256: "4b05caee3b53e204"
---

# Platformy PaaS {#paas}

Gdy zależy Ci bardziej na szybkości dostarczania niż na kontroli operacyjnej.
Poniżej omówiono trzy popularne opcje. Wszystkie mają ten sam schemat:

1. Wypchnij swój Dockerfile.
2. Skonfiguruj zmienne środowiskowe / sekrety.
3. Uruchom zarządzane instancje Postgres i Redis od tego samego dostawcy.
4. Gotowe.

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

Fly automatycznie wstrzykuje zmienne środowiskowe `DATABASE_URL` oraz `REDIS_URL`
z podłączonych zasobów. Trwały wolumin zachowuje zawartość `~/.omnitron/`
pomiędzy wdrożeniami.

Dla konfiguracji wieloregionowej:

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

Maszyna w każdym regionie widzi lokalnego Postgresa/Redisa (Fly
je replikuje). W trybie klastra Omnitron ustaw `cluster.peers`
na wewnętrzne nazwy DNS Fly.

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

Railway sonduje opublikowany port, dlatego `healthcheckPath` musi trafiać
w trasę w transporcie HTTP aplikacji — jest to **`/health`** (JSON
`{"status":"online"}`), a nie `/healthz`. Trasa `/healthz` istnieje
wyłącznie na osobnym porcie metryk daemona (`9803`).

Przebieg pracy:

1. Wypchnij repozytorium na GitHub.
2. Uruchom `railway up` lub połącz projekt przez panel.
3. Dodaj Postgres + Redis z szablonów Railway (po jednym kliknięciu).
4. Ustaw `JWT_SECRET` w panelu.
5. Railway automatycznie wykryje Dockerfile i wykona wdrożenie.

Zmienne środowiskowe (wstrzykiwane automatycznie):

- `DATABASE_URL` — z podpiętej instancji Postgres
- `REDIS_URL` — z podpiętej instancji Redis
- `PORT` — przypisywany przez Railway. Omnitron nie odczytuje zmiennej `PORT`; każdy
  proces deklaruje jawny port w swoim `transports.http.port`
  (np. `3001`). Przypnij opublikowany port do tej wartości albo wstaw port
  do konfiguracji procesu za pomocą własnej zmiennej środowiskowej.

Aby użyć trwałych woluminów (stan Omnitron), dodaj Volume w
panelu, zamontuj go pod ścieżką `/var/lib/omnitron` i ustaw `OMNITRON_HOME` na tę
samą ścieżkę, dzięki czemu daemon zapisze swój stan bezpośrednio w tym woluminie.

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

Render zajmie się resztą. `generateValue: true` generuje sekret JWT
przy pierwszym wdrożeniu.

## Wspólne wzorce na platformach PaaS {#common-patterns-across-paas}

### Polecenie startowe {#boot-command}

Zawsze:

```bash
pnpm omnitron up --foreground
```

Flaga `--foreground` utrzymuje proces Node na pierwszym planie, dzięki czemu nadzorca PaaS widzi
działający proces; daemon przejmuje obsługę sygnałów.

### Ścieżka sprawdzania kondycji (health check) {#health-check-path}

Do sprawdzania **opublikowanego portu aplikacji** używaj `/health` —
transport HTTP Titan zwraca tam kod `200` oraz `{"status":"online"}`.
Endpoint `/healthz` w stylu Prometheusa (zwykłe `200 ok`) działa
wyłącznie na **porcie metryk daemona** (`9803`); kieruj na niego
sprawdzanie uwzględniające port (`[checks]` w Fly), jeśli Twój PaaS na to pozwala.
Domyślnie nie ma ani `/readyz`, ani trasy HTTP gotowości (readiness) — zobacz
[notatkę dla k8s](./kubernetes.md#per-app-deployment), aby dowiedzieć się, jak
dodać ją przez `customRoutes`.

### Trwały wolumin {#persistent-volume}

Zamontuj wolumin np. pod ścieżką `/var/lib/omnitron` i ustaw `OMNITRON_HOME` na
tę samą ścieżkę, aby stan daemona (PID, stan SQLite,
magazyn sekretów) przetrwał bez przejmowania katalogu `HOME` użytkownika logowania. Bez tego każde
wdrożenie uruchamia świeżego daemona — to w porządku dla obciążeń bezstanowych, ale przy restarcie traci historię czasu pracy (uptime) i
sekrety.

### Sekrety {#secrets}

Zawsze przez menedżer sekretów platformy PaaS. Nigdy w `omnitron.config.ts`
ani `config/default.json`.

### Migracje bazy danych {#database-migrations}

Większość platform PaaS obsługuje polecenie „pre-deploy” lub „release”:

```toml
# Fly.io fly.toml
[deploy]
  release_command = "pnpm omnitron migrate up --config omnitron.migrations.js"

# Railway — separate one-off command
# Render — pre-deploy script in render.yaml
```

Użyj samodzielnego polecenia `omnitron migrate up --config <file>` dla skonteneryzowanych poleceń
wydania (release) bez daemona. Uruchamia się raz na wdrożenie, zanim nowy obraz zacznie
obsługiwać ruch.

### Skalowanie {#scaling}

| PaaS | Sposób |
| ---- | --- |
| Fly | `fly scale count N --region X` |
| Railway | Suwak w panelu (repliki) |
| Render | Zależne od planu; autoskalowanie w płatnych planach |

Skalowanie po stronie PaaS jest **horyzontalne** (więcej podów). Skalowanie
na poziomie Omnitron (pule workerów wewnątrz poda) konfiguruje się **na poziomie procesu**
w `defineSystem` — ustaw `instances` dla procesu i dodaj mu blok
`scaling` (`{ strategy, maxInstances, targetCPU, ... }`).
Nie ma bloku `scaling` na poziomie aplikacji.

### Logi {#logs}

Każda platforma PaaS agreguje strumień stdout kontenera. Na produkcji:

- **Fly** — `fly logs` do podglądu na żywo; wysyłka do Datadog/Logtail.
- **Railway** — podgląd na żywo w panelu; webhook do zewnętrznego
  agregatora logów.
- **Render** — podgląd na żywo w panelu; strumieniowanie logów do S3/SIEM.

Ustaw `logging.level` na `'info'` na produkcji; `'debug'` wyłącznie
na czas ograniczonych dochodzeń diagnostycznych.

## Wiele aplikacji w jednej usłudze PaaS {#multi-app-on-one-paas-service}

Pojedynczy daemon Omnitron może nadzorować wiele aplikacji Titan w
jednym kontenerze. Skonfiguruj to w `omnitron.config.ts`:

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

Następnie wystaw porty dla każdej z nich poprzez konfigurację wieloportową PaaS (Fly) lub
wiele usług (Railway).

Wdrożenie w jednym kontenerze jest tańsze, ale traci izolację —
wszystkie aplikacje współdzielą zasoby kontenera.

## Ograniczenia platform PaaS {#paas-limitations}

- **Ulotność systemu plików** — bez jawnie podpiętych woluminów
  katalog `~/.omnitron/` jest resetowany przy każdym wdrożeniu. Woluminy są obowiązkowe
  na produkcji.
- **Hosting PostgreSQL** — zarządzany Postgres na każdej z platform PaaS sprawdza się
  przy setkach żądań/s. Dla danych w skali TB przejdź na AWS RDS
  / GCP Cloud SQL.
- **Limity obliczeniowe** — plany cenowe PaaS nakładają limity CPU / RAM. Ciężkie
  obciążenia szybko z nich wyrastają.
- **Tryb klastra** — wzorce klastra i floty Omnitron zakładają
  długowieczne daemony o znanych adresach. Platformy PaaS często
  przenoszą kontenery na różne hosty. Zamiast tego użyj jednowęzłowego
  daemona na region z zarządzanym Postgres / Redis.

Więcej kontroli uzyskasz, korzystając z [Kubernetes](./kubernetes.md) lub
[Docker Compose na maszynie wirtualnej](./docker.md).

## Orientacyjne koszty {#cost-rough-order}

Szacunkowo miesięcznie dla małego środowiska produkcyjnego:

| PaaS | Obliczenia + DB + Redis | Razem |
| ---- | ---------------------- | ----- |
| Fly | współdzielone CPU, 2 GB + mała DB + mały Redis | $30–60 |
| Railway | plan starter + DB + Redis | $20–50 |
| Render | plan standard + DB + Redis | $50–100 |

Kwoty mocno zależą od ruchu. PaaS najlepiej sprawdza się w przedziale $0–$300/mies.;
powyżej tej kwoty Kubernetes zaczyna dorównywać kosztowo.

## Zobacz też {#see-also}

- [Docker Compose](./docker.md) — alternatywa dla pojedynczego hosta
- [Kubernetes](./kubernetes.md) — gdy wyrośniesz z PaaS
- [Bare-metal](./bare-metal.md) — opcja na własnym serwerze
- [Konfiguracja](./../omnitron/configuration.md)
