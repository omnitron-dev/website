---
sidebar_position: 4
id: "pl/deployment/paas"
slug: "/pl/docs/deployment/paas"
title: "Platformy PaaS (Fly.io / Railway / Render)"
description: "Gotowe wzorce wdrożeń PaaS dla szybkiego uruchomienia na produkcji."
locale: "pl"
canonicalId: "deployment/paas"
canonicalSha256: "0af23db4f55f026d"
---

# PaaS {#paas}

Gdy szybkość wdrożenia jest ważniejsza niż pełna kontrola operacyjna.
Poniżej omówiono trzy popularne opcje. Wszystkie działają według tego samego schematu:

1. Wypchnij swój plik Dockerfile.
2. Skonfiguruj zmienne środowiskowe / sekrety.
3. Utwórz zarządzane instancje Postgresa i Redisa u tego samego dostawcy.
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

Fly automatycznie wstrzykuje zmienne środowiskowe `DATABASE_URL` i `REDIS_URL` z
podłączonych zasobów. Trwały wolumen zachowuje zawartość
`~/.omnitron/` między wdrożeniami.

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

Railway odpytuje opublikowany port, więc `healthcheckPath` musi trafiać
w trasę w transporcie HTTP aplikacji — czyli **`/health`** (JSON
`{"status":"online"}`), a nie `/healthz`. Trasa `/healthz` istnieje
wyłącznie na osobnym porcie metryk demona (`9803`).

Przebieg prac:

1. Wypchnij repozytorium na GitHuba.
2. Uruchom `railway up` lub połącz się przez panel administracyjny.
3. Dodaj Postgresa i Redisa z szablonów Railway (po jednym kliknięciu).
4. Ustaw `JWT_SECRET` w panelu administracyjnym.
5. Railway automatycznie wykryje plik Dockerfile i wdroży aplikację.

Zmienne środowiskowe (wstrzykiwane automatycznie):

- `DATABASE_URL` — z powiązanego Postgresa
- `REDIS_URL` — z powiązanego Redisa
- `PORT` — przypisywany przez Railway. Omnitron nie odczytuje `PORT`; każdy
  proces deklaruje jawny port w swoim `transports.http.port`
  (np. `3001`). Przypnij opublikowany port do tej wartości albo podstaw
  port w konfiguracji procesu ze zmiennej środowiskowej, którą ustawisz samodzielnie.

Aby użyć trwałych wolumenów (stan Omnitron), dodaj wolumen w
panelu administracyjnym, zamontuj go w `/var/lib/omnitron` i ustaw `HOME` na tę
samą ścieżkę, aby demon zapisywał tam swój stan `~/.omnitron`.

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

Render zajmuje się resztą. `generateValue: true` generuje sekret
JWT przy pierwszym wdrożeniu.

## Wspólne wzorce na platformach PaaS {#common-patterns-across-paas}

### Polecenie uruchamiające {#boot-command}

Zawsze:

```bash
pnpm omnitron up --foreground
```

`--foreground` utrzymuje proces Node na pierwszym planie, dzięki czemu nadzorca PaaS widzi
działający proces; obsługę sygnałów przejmuje demon.

### Ścieżka sprawdzenia kondycji {#health-check-path}

W przypadku sprawdzenia kierowanego na **opublikowany port aplikacji** użyj `/health` —
transport HTTP Titan zwraca tam `200` `{"status":"online"}`.
Trasa `/healthz` w stylu Prometheusa (zwykłe `200 ok`) działa
wyłącznie na **porcie metryk demona** (`9803`); kieruj na nią sprawdzenie
świadome portu (w Fly sekcja `[checks]`), jeśli Twoja platforma PaaS na to pozwala.
Domyślnie nie ma ani `/readyz`, ani trasy gotowości HTTP — zobacz [uwagę dotyczącą k8s](./kubernetes.md#per-app-deployment), aby
dodać ją przez `customRoutes`.

### Trwały wolumen {#persistent-volume}

Zamontuj wolumen np. w `/var/lib/omnitron` i ustaw `HOME` na tę
samą ścieżkę, aby zawartość `~/.omnitron` demona (PID, stan SQLite,
magazyn sekretów) była zachowywana. Bez tego każde wdrożenie uruchamia świeżego
demona — co wystarcza przy obciążeniach bezstanowych, ale powoduje utratę historii czasu działania oraz
sekretów przy restarcie.

### Sekrety {#secrets}

Zawsze przez menedżer sekretów platformy PaaS. Nigdy w `omnitron.config.ts`
ani w `config/default.json`.

### Migracje bazy danych {#database-migrations}

Większość platform PaaS obsługuje polecenie „pre-deploy” lub „release”:

```toml
# Fly.io fly.toml
[deploy]
  release_command = "pnpm omnitron infra migrate"

# Railway — separate one-off command
# Render — pre-deploy script in render.yaml
```

Uruchamia się raz na wdrożenie, zanim nowy obraz zacznie przyjmować ruch.

### Skalowanie {#scaling}

| PaaS | Jak |
| ---- | --- |
| Fly | `fly scale count N --region X` |
| Railway | Suwak w panelu administracyjnym (repliki) |
| Render | Zależne od planu; autoskalowanie w płatnych planach |

Skalowanie PaaS jest **poziome** (więcej podów). Skalowanie na poziomie
Omnitron (pule workerów w obrębie jednego poda) konfiguruje się **dla każdego procesu**
w `defineSystem` — ustaw `instances` dla procesu i dodaj mu
blok `scaling` (`{ strategy, maxInstances, targetCPU, ... }`).
Nie ma bloku `scaling` na poziomie całej aplikacji.

### Logi {#logs}

Każda platforma PaaS zbiera strumień stdout kontenera. Na produkcji:

- **Fly** — `fly logs` do podglądu na żywo; wysyłaj do Datadog/Logtail.
- **Railway** — podgląd na żywo w panelu; webhook do zewnętrznego agregatora
  logów.
- **Render** — podgląd na żywo w panelu; strumienie logów do S3/SIEM.

Ustaw `logging.level` na `'info'` na produkcji; `'debug'` tylko
na czas ograniczonych dochodzeń.

## Wiele aplikacji w jednej usłudze PaaS {#multi-app-on-one-paas-service}

Pojedynczy demon Omnitron może nadzorować wiele aplikacji Titan w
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

Następnie wystaw porty dla każdej z nich za pomocą konfiguracji wielu portów PaaS (Fly) lub
wielu usług (Railway).

Wdrożenie w pojedynczym kontenerze jest tańsze, ale traci izolację —
wszystkie aplikacje współdzielą zasoby kontenera.

## Ograniczenia PaaS {#paas-limitations}

- **Ulotność systemu plików** — bez jawnie skonfigurowanych wolumenów
  katalog `~/.omnitron/` jest resetowany przy każdym wdrożeniu. Wolumeny są obowiązkowe
  na produkcji.
- **Hosting PostgreSQL** — zarządzany Postgres na każdej z tych platform PaaS
  wystarcza do setek zapytań na sekundę. Przy danych rzędu TB przenieś się na AWS RDS
  / GCP Cloud SQL.
- **Limity obliczeniowe** — plany rozliczeniowe PaaS nakładają limity CPU / RAM. Ciężkie
  obciążenia szybko z nich wyrastają.
- **Tryb klastra** — wzorce klastra i floty w Omnitron zakładają
  długo działające demony o znanych adresach. Platformy PaaS często
  przenoszą kontenery na inne hosty. Zamiast tego użyj jednowęzłowego
  demona na region z zarządzanym Postgres / Redis.

Aby uzyskać większą kontrolę, zobacz [Kubernetes](./kubernetes.md) lub
[Docker Compose na VM](./docker.md).

## Szacunkowe koszty {#cost-rough-order}

Orientacyjnie miesięcznie dla małej konfiguracji produkcyjnej:

| PaaS | Moc obliczeniowa + DB + Redis | Razem |
| ---- | ----------------------------- | ----- |
| Fly | współdzielone CPU, 2 GB + mała DB + mały Redis | $30–60 |
| Railway | plan startowy + DB + Redis | $20–50 |
| Render | plan standardowy + DB + Redis | $50–100 |

Kwoty różnią się znacznie w zależności od ruchu. PaaS sprawdza się świetnie w przedziale $0–$300/mies.;
powyżej tej granicy Kubernetes zrównuje się pod względem kosztów.

## Zobacz też {#see-also}

- [Docker Compose](./docker.md) — alternatywa na jednym hoście
- [Kubernetes](./kubernetes.md) — gdy wyrośniesz z PaaS
- [Bare-metal](./bare-metal.md) — opcja własnego serwera
- [Konfiguracja](./../omnitron/configuration.md)
