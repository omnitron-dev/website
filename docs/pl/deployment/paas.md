---
sidebar_position: 4
id: "pl/deployment/paas"
slug: "/pl/docs/deployment/paas"
title: "Platformy PaaS (Fly.io / Railway / Render)"
description: "Sprawdzone konfiguracje wdrożeń PaaS umożliwiające szybkie uruchomienie na produkcji."
locale: "pl"
canonicalId: "deployment/paas"
canonicalSha256: "2fcde1f43b020586"
---

# Platformy PaaS {#paas}

Gdy bardziej zależy Ci na szybkości dostarczania niż na pełnej kontroli operacyjnej.
Poniżej opisano trzy popularne opcje. Wszystkie działają według tego samego schematu:

1. Wypchnij swój plik Dockerfile.
2. Skonfiguruj zmienne środowiskowe i sekrety.
3. Uruchom zarządzane usługi Postgres + Redis u tego samego dostawcy.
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
z podpiętych zasobów. Trwały wolumen zachowuje zawartość
`~/.omnitron/` między wdrożeniami.

Konfiguracja wieloregionowa:

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

Maszyna w każdym regionie widzi lokalnego Postgresa i Redisa (Fly
replikuje je automatycznie). W trybie klastra Omnitron skonfiguruj koordynację
opartą na PostgreSQL jako źródle prawdy (`cluster.discovery: 'postgres'`, `clusterId`, `recipientId` oraz
`OMNITRON_CLUSTER_DATABASE_URL` wskazujący na instancję główną z prawem zapisu — starsze
głosowanie przez `cluster.peers` nie jest obsługiwane; zobacz [Klaster](../omnitron/cluster.md)).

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

Railway odpytuje opublikowany port, więc `healthcheckPath` musi wskazywać na
trasę w transporcie HTTP aplikacji — czyli **`/health`** (JSON
`{"status":"online"}`), a nie `/healthz`. Trasa `/healthz` istnieje
wyłącznie na osobnym porcie metryk daemona (`9803`).

Przebieg pracy:

1. Wypchnij repozytorium na GitHub.
2. Uruchom `railway up` lub połącz projekt przez panel.
3. Dodaj Postgresa i Redisa z szablonów Railway (po jednym kliknięciu dla każdego).
4. Ustaw `JWT_SECRET` w panelu.
5. Railway automatycznie wykryje plik Dockerfile i wdroży aplikację.

Zmienne środowiskowe (wstrzykiwane automatycznie):

- `DATABASE_URL` — z podpiętego Postgresa
- `REDIS_URL` — z podpiętego Redisa
- `PORT` — przypisywana przez Railway. Omnitron nie odczytuje `PORT`; każdy
  proces jawnie deklaruje port w polu `transports.http.port`
  (np. `3001`). Przypnij do niego opublikowany port albo wstrzyknij
  port do konfiguracji procesu z własnej zmiennej środowiskowej.

Aby skonfigurować trwały wolumen (dla stanu Omnitron), dodaj wolumen (Volume) w
panelu, zamontuj go w `/var/lib/omnitron` i ustaw `OMNITRON_HOME` na tę
samą ścieżkę, aby daemon zapisywał swój stan bezpośrednio na tym wolumenie.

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

Resztą zajmie się Render. Opcja `generateValue: true` generuje sekret JWT
podczas pierwszego wdrożenia.

## Wspólne wzorce dla platform PaaS {#common-patterns-across-paas}

### Polecenie startowe {#boot-command}

Zawsze:

```bash
pnpm omnitron up --foreground
```

Flaga `--foreground` utrzymuje proces Node na pierwszym planie, dzięki czemu nadzorca PaaS widzi
działający proces; obsługę sygnałów przejmuje daemon.

### Ścieżka sprawdzania kondycji (health check) {#health-check-path}

Do sprawdzania **opublikowanego portu aplikacji** użyj ścieżki `/health` —
transport HTTP Titan zwraca tam kod `200` `{"status":"online"}`.
Trasa `/healthz` w stylu Prometheusa (zwykłe `200 ok`) działa
wyłącznie na **porcie metryk daemona** (`9803`); jeśli Twoja platforma PaaS na to pozwala,
skieruj na nią test uwzględniający port (np. `[checks]` we Fly).
Ani `/readyz`, ani żadna trasa gotowości HTTP nie istnieją domyślnie
— zobacz [uwagę dotyczącą k8s](./kubernetes.md#per-app-deployment), aby
dodać ją przez `customRoutes`.

### Trwały wolumen {#persistent-volume}

Zamontuj wolumen na przykład w `/var/lib/omnitron` i ustaw `OMNITRON_HOME` na
tę samą ścieżkę, dzięki czemu stan daemona (PID, stan SQLite,
magazyn sekretów) przetrwa bez nadpisywania zmiennej `HOME` użytkownika. Bez tego każde
wdrożenie uruchamia czystego daemona — co wystarcza dla obciążeń bezstanowych, ale powoduje utratę historii czasu działania oraz
sekretów przy restarcie.

### Sekrety {#secrets}

Zawsze przez menedżer sekretów platformy PaaS. Nigdy w `omnitron.config.ts`
ani w `config/default.json`.

### Migracje bazy danych {#database-migrations}

Większość platform PaaS obsługuje polecenie typu „pre-deploy” lub „release”:

```toml
# Fly.io fly.toml
[deploy]
  release_command = "pnpm omnitron migrate up --config omnitron.migrations.js"

# Railway — separate one-off command
# Render — pre-deploy script in render.yaml
```

W kontenerowych poleceniach wydania bez uruchomionego daemona użyj samodzielnego
`omnitron migrate up --config <file>`. Wykonuje się ono raz na wdrożenie, zanim nowy obraz zacznie
przyjmować ruch.

### Skalowanie {#scaling}

| PaaS | Sposób |
| ---- | ------ |
| Fly | `fly scale count N --region X` |
| Railway | Suwak w panelu (repliki) |
| Render | Zależne od planu; autoskalowanie w płatnych planach |

Skalowanie na poziomie PaaS jest **poziome** (więcej podów). Skalowanie
na poziomie Omnitron (pule workerów wewnątrz poda) konfiguruje się **osobno dla każdego procesu**
w `defineSystem` — ustaw `instances` na procesie i dodaj blok
`scaling` (`{ strategy, maxInstances, targetCPU, ... }`).
Nie ma bloku `scaling` na poziomie całej aplikacji.

### Logi {#logs}

Każda platforma PaaS zbiera standardowe wyjście (stdout) kontenera. Na produkcji:

- **Fly** — `fly logs` do podglądu na żywo; wysyłka do Datadog/Logtail.
- **Railway** — podgląd na żywo w panelu; webhook do zewnętrznego agregatora
  logów.
- **Render** — podgląd na żywo w panelu; strumieniowanie logów do S3/SIEM.

Na produkcji ustaw `logging.level` na `'info'`; poziom `'debug'` włączaj wyłącznie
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

Wdrożenie jednokontenerowe jest tańsze, ale traci izolację —
wszystkie aplikacje współdzielą zasoby kontenera.

## Ograniczenia PaaS {#paas-limitations}

- **Nietrwałość systemu plików** — bez jawnie podpiętych wolumenów katalog
  `~/.omnitron/` jest resetowany przy każdym wdrożeniu. Na produkcji wolumeny są
  obowiązkowe.
- **Hosting PostgreSQL** — zarządzany Postgres na każdej z platform PaaS
  radzi sobie dobrze z setkami żądań na sekundę. Przy danych rzędu terabajtów przenieś bazę do AWS RDS
  lub GCP Cloud SQL.
- **Limity obliczeniowe** — plany rozliczeniowe PaaS nakładają limity CPU / RAM. Ciężkie
  obciążenia szybko z nich wyrastają.
- **Tryb klastra** — wzorce klastra i floty w Omnitron zakładają
  długo żyjące daemony o znanych adresach. Platformy PaaS często
  przenoszą kontenery na inne hosty. Zamiast tego użyj jednowęzłowego
  daemona na region z zarządzanym Postgres / Redis.

Aby uzyskać większą kontrolę, zobacz [Kubernetes](./kubernetes.md) lub
[Docker Compose na maszynie wirtualnej](./docker.md).

## Szacunkowe koszty {#cost-rough-order}

Przybliżony koszt miesięczny dla małego środowiska produkcyjnego:

| PaaS | Zasoby obliczeniowe + DB + Redis | Razem |
| ---- | -------------------------------- | ----- |
| Fly | współdzielone CPU, 2 GB + mała DB + mały Redis | $30–60 |
| Railway | plan starter + DB + Redis | $20–50 |
| Render | plan standard + DB + Redis | $50–100 |

Kwoty mocno zależą od ruchu. Platformy PaaS sprawdzają się świetnie w przedziale $0–$300/mies.;
powyżej tej granicy Kubernetes wyrównuje się kosztowo.

## Zobacz także {#see-also}

- [Docker Compose](./docker.md) — alternatywa na pojedynczy host
- [Kubernetes](./kubernetes.md) — gdy wyrośniesz z PaaS
- [Bare-metal](./bare-metal.md) — opcja własnego serwera
- [Konfiguracja](./../omnitron/configuration.md)
