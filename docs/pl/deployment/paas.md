---
sidebar_position: 4
id: "pl/deployment/paas"
slug: "/pl/docs/deployment/paas"
title: "Wdrożenia PaaS (Fly.io / Railway / Render)"
description: "Wzorcowe wdrożenia PaaS zapewniające szybkie wejście na produkcję."
locale: "pl"
canonicalId: "deployment/paas"
canonicalSha256: "b33c6d03c1609d54"
---

# Platformy PaaS {#paas}

Gdy zależy Ci bardziej na szybkości dostarczania niż na pełnej kontroli operacyjnej.
Poniżej opisano trzy popularne platformy. Wszystkie działają według tego samego schematu:

1. Wypchnij swój plik Dockerfile.
2. Skonfiguruj zmienne środowiskowe i sekrety.
3. Uruchom zarządzane usługi Postgres i Redis u tego samego dostawcy.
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
  # lives on port 9803, which is loopback-only (127.0.0.1) in v0.4.48.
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

Fly automatycznie wstrzykuje zmienne środowiskowe `DATABASE_URL` i `REDIS_URL`
z podłączonych zasobów. Wolumen trwały zachowuje katalog
`~/.omnitron/` pomiędzy wdrożeniami.

Dla konfiguracji wieloregionowej:

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

Maszyna w każdym regionie widzi lokalnego Postgresa i Redisa (Fly
je replikuje). W przypadku trybu klastra Omnitron skonfiguruj koordynację
z PostgreSQL jako autorytatywnym źródłem (`cluster.discovery: 'postgres'`, `clusterId`, `recipientId` oraz
`OMNITRON_CLUSTER_DATABASE_URL` wskazujące na zapisywalną instancję główną — starsze głosowanie
przez `cluster.peers` nie jest wspierane; zobacz [Klaster](../omnitron/cluster.md)).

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

Railway sonduje opublikowany port, dlatego `healthcheckPath` musi trafiać
w trasę na transporcie HTTP aplikacji — czyli **`/health`** (JSON
`{"status":"online"}`), a nie `/healthz`. Trasa `/healthz` istnieje
wyłącznie na osobnym porcie metryk demona (`9803`).

Przebieg pracy:

1. Wypchnij repozytorium na GitHuba.
2. Uruchom `railway up` lub połącz projekt przez panel sterowania.
3. Dodaj usługi Postgres i Redis z szablonów Railway (po jednym kliknięciu dla każdej).
4. Ustaw zmienne `JWT_SECRET` oraz `OMNITRON_DATABASE_URL` (używając parametrów połączenia podpiętego Postgresa) w panelu sterowania.
5. Railway automatycznie wykryje plik Dockerfile i wdroży aplikację.

Zmienne środowiskowe (wstrzykiwane automatycznie):

- `DATABASE_URL` — z podłączonego Postgresa
- `REDIS_URL` — z podłączonego Redisa
- `PORT` — przydzielany przez Railway. Omnitron nie odczytuje zmiennej `PORT`; każdy
  proces deklaruje jawny port w swoim polu `transports.http.port`
  (np. `3001`). Przypnij opublikowany port do tej wartości albo wstaw port
  do konfiguracji procesu jako szablon z własnej zmiennej środowiskowej.

Aby zachować stan Omnitron na wolumenie trwałym, dodaj Volume w panelu sterowania,
zamontuj go w `/var/lib/omnitron` i ustaw `OMNITRON_HOME` na tę samą
ścieżkę, aby demon zapisywał swój stan bezpośrednio na tym wolumenie.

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

Render zajmuje się resztą. `generateValue: true` generuje sekret JWT
przy pierwszym wdrożeniu.

## Wspólne wzorce dla platform PaaS {#common-patterns-across-paas}

### Polecenie uruchomieniowe {#boot-command}

Zawsze:

```bash
pnpm omnitron up --foreground --master --no-infra
```

Flaga `--foreground` utrzymuje proces Node na pierwszym planie, dzięki czemu nadzorca PaaS widzi
działający proces, a demon przejmuje obsługę sygnałów; `--master`
zapobiega zakończeniu pierwszego uruchomienia w trybie bez TTY na świeżym wolumenie `OMNITRON_HOME`;
`--no-infra` pomija lokalne uruchamianie kontenerów Docker, gdy podłączone są zarządzany Postgres
(przekazywany przez `OMNITRON_DATABASE_URL`) oraz Redis.

### Ścieżka sprawdzania kondycji (health check) {#health-check-path}

W przypadku testów kierowanych na **opublikowany port aplikacji** używaj `/health` —
transport HTTP w Titan zwraca tam kod `200` oraz `{"status":"online"}`.
Endpoint `/healthz` w stylu Prometheusa (zwykłe `200 ok`) działa
wyłącznie na **porcie metryk demona** (`9803`), który w wersji `v0.4.48` jest na stałe
powiązany z interfejsem loopback (`127.0.0.1`), a przez to nieosiągalny dla
zewnętrznych testów portów PaaS — zawsze kieruj testy na trasę `/health` aplikacji.
Domyślnie nie istnieje ani `/readyz`, ani żadna inna trasa gotowości HTTP — zobacz
[notatki dla k8s](./kubernetes.md#per-app-deployment), aby dowiedzieć się, jak dodać taką trasę przez `customRoutes`.

### Wolumen trwały {#persistent-volume}

Zamontuj wolumen np. w `/var/lib/omnitron` i ustaw `OMNITRON_HOME` na
tę samą ścieżkę, aby stan demona (PID, baza stanu SQLite,
magazyn sekretów) przetrwał restarty bez nadpisywania katalogu domowego `HOME` użytkownika. Bez tego każde
wdrożenie uruchamia czystego demona — co wystarcza dla obciążeń bezstanowych, ale powoduje utratę historii czasu działania
oraz sekretów po restarcie.

### Sekrety {#secrets}

Zawsze przez menedżer sekretów platformy PaaS. Nigdy w plikach `omnitron.config.ts`
ani `config/default.json`.

### Migracje bazy danych {#database-migrations}

Większość platform PaaS obsługuje polecenie typu „pre-deploy” lub „release”:

```toml
# Fly.io fly.toml
[deploy]
  release_command = "pnpm omnitron migrate up --config omnitron.migrations.js"

# Railway — separate one-off command
# Render — pre-deploy script in render.yaml
```

Użyj samodzielnego polecenia `omnitron migrate up --config <file>` dla skonteneryzowanych
poleceń wydania (release command) bez uruchomionego demona. Wykonuje się ono raz na wdrożenie, zanim nowy obraz zacznie
obsługiwać ruch.

### Skalowanie {#scaling}

| PaaS | Jak |
| ---- | --- |
| Fly | `fly scale count N --region X` |
| Railway | Suwak w panelu (repliki) |
| Render | Zależnie od planu; auto-skalowanie w płatnych planach |

Skalowanie na poziomie PaaS jest **poziome** (więcej podów/instancji). Skalowanie na poziomie
Omnitron (pule workerów wewnątrz poda) konfiguruje się **dla każdego procesu osobno**
w `defineSystem` — ustaw `instances` na procesie i dodaj do niego blok
`scaling` (`{ strategy, maxInstances, targetCPU, ... }`).
Nie istnieje blok `scaling` na poziomie całej aplikacji.

### Logi {#logs}

Każda platforma PaaS zbiera standardowe wyjście (`stdout`) kontenera. Na produkcji:

- **Fly** — `fly logs` do podglądu na żywo; wysyłka do Datadog/Logtail.
- **Railway** — podgląd na żywo w panelu; webhook do zewnętrznego agregatora
  logów.
- **Render** — podgląd na żywo w panelu; strumienie logów do S3/SIEM.

Na produkcji ustaw `logging.level` na `'info'`; poziomu `'debug'` używaj wyłącznie
do ograniczonych czasowo analiz i diagnostyki.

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

Następnie wystaw porty każdej z nich za pomocą konfiguracji wieloportowej PaaS (Fly) albo
wielu usług (Railway).

Wdrożenie w pojedynczym kontenerze jest tańsze, ale traci izolację —
wszystkie aplikacje współdzielą zasoby tego kontenera.

## Ograniczenia platform PaaS {#paas-limitations}

- **Ulotność systemu plików** — bez jawnie podpiętych wolumenów katalog
  `~/.omnitron/` jest resetowany przy każdym wdrożeniu. Wolumeny są obowiązkowe
  na produkcji.
- **Hosting PostgreSQL** — zarządzany Postgres na każdej z platform PaaS sprawdza się dobrze
  przy setkach zapytań na sekundę. Przy danych rzędu terabajtów przejdź na AWS RDS
  lub GCP Cloud SQL.
- **Limity mocy obliczeniowej** — plany rozliczeniowe PaaS ograniczają CPU i RAM. Ciężkie
  obciążenia szybko z nich wyrastają.
- **Tryb klastra** — wzorce klastra i floty w Omnitron zakładają
  długo działające demony o znanych adresach. Platformy PaaS często
  przenoszą kontenery na inne hosty. Zamiast tego używaj jednowęzłowego
  demona na region z zarządzanym Postgres / Redis.

Aby uzyskać większą kontrolę, zobacz [Kubernetes](./kubernetes.md) lub
[Docker Compose na VM](./docker.md).

## Szacunkowy rząd kosztów {#cost-rough-order}

Orientacyjne koszty miesięczne dla niewielkiego środowiska produkcyjnego:

| PaaS | Moc obliczeniowa + DB + Redis | Razem |
| ---- | ------------------------------ | ----- |
| Fly | współdzielone CPU, 2 GB + mała DB + mały Redis | $30–60 |
| Railway | plan startowy + DB + Redis | $20–50 |
| Render | plan standardowy + DB + Redis | $50–100 |

Kwoty mocno zależą od natężenia ruchu. Platformy PaaS sprawdzają się świetnie w przedziale $0–$300/mies.;
powyżej tego progu Kubernetes zrównuje się pod względem kosztów.

## Zobacz także {#see-also}

- [Docker Compose](./docker.md) — alternatywa dla pojedynczego hosta
- [Kubernetes](./kubernetes.md) — gdy wyrośniesz z PaaS
- [Bare-metal](./bare-metal.md) — wariant na własnym serwerze
- [Konfiguracja](./../omnitron/configuration.md)
