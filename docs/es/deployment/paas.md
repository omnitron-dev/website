---
sidebar_position: 4
id: "es/deployment/paas"
slug: "/es/docs/deployment/paas"
title: "Plataformas PaaS (Fly.io / Railway / Render)"
description: "Despliegues en PaaS con configuración predefinida para una rápida puesta en producción."
locale: "es"
canonicalId: "deployment/paas"
canonicalSha256: "b039aadc4d42e8af"
---

# PaaS {#paas}

Para cuando priorizas la velocidad de entrega sobre el control operativo.
A continuación se cubren tres opciones populares. Todas siguen la misma estructura:

1. Sube tu Dockerfile.
2. Configura las variables de entorno / los secretos.
3. Aprovisiona instancias administradas de Postgres + Redis del mismo proveedor.
4. Listo.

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
  # lives on port 9803, which is loopback-only (127.0.0.1) in v0.4.49.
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

Fly inyecta automáticamente las variables de entorno `DATABASE_URL` y `REDIS_URL` a partir de
los recursos vinculados. El volumen persistente conserva
`~/.omnitron/` entre despliegues.

Para múltiples regiones:

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

La máquina de cada región ve las instancias locales de Postgres/Redis (Fly
las replica). Para el modo de clúster de Omnitron, configura la coordinación
autoritativa con PostgreSQL (`cluster.discovery: 'postgres'`, `clusterId`, `recipientId` y
`OMNITRON_CLUSTER_DATABASE_URL` apuntando al nodo primario de escritura; la votación
heredada de `cluster.peers` no está soportada; consulta [Clúster](../omnitron/cluster.md)).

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

Railway sondea el puerto publicado, por lo que `healthcheckPath` debe apuntar a
una ruta en el transporte HTTP de la aplicación: esa ruta es **`/health`** (JSON
`{"status":"online"}`), no `/healthz`. La ruta `/healthz` solo
existe en el puerto de métricas separado del daemon (`9803`).

Flujo de trabajo:

1. Sube el repositorio a GitHub.
2. Ejecuta `railway up` o conecta el repositorio desde el panel de control.
3. Añade Postgres + Redis desde las plantillas de Railway (un clic cada uno).
4. Configura `JWT_SECRET` y `OMNITRON_DATABASE_URL` (usando la cadena de conexión de Postgres vinculado) desde el panel de control.
5. Railway detecta automáticamente el Dockerfile y realiza el despliegue.

Variables de entorno (inyectadas automáticamente):

- `DATABASE_URL` — del Postgres vinculado
- `REDIS_URL` — del Redis vinculado
- `PORT` — asignado por Railway. Omnitron no lee `PORT`; cada
  proceso declara un puerto explícito en su `transports.http.port`
  (por ejemplo, `3001`). Fija el puerto publicado a ese valor o inserta el
  puerto en la configuración del proceso mediante una variable de entorno que definas tú mismo.

Para volúmenes persistentes (estado de Omnitron), añade un Volume en el
panel de control, móntalo en `/var/lib/omnitron` y establece `OMNITRON_HOME` en esa
misma ruta para que el daemon escriba su estado directamente en ese volumen.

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

Render se encarga del resto. `generateValue: true` genera un secreto
JWT en el primer despliegue.

## Patrones comunes entre plataformas PaaS {#common-patterns-across-paas}

### Comando de arranque {#boot-command}

Siempre:

```bash
pnpm omnitron up --foreground --master --no-infra
```

`--foreground` mantiene a Node en primer plano para que el supervisor del PaaS vea un
proceso en ejecución y el daemon gestione las señales; `--master`
evita la salida en la primera ejecución sin TTY sobre un volumen `OMNITRON_HOME` nuevo;
`--no-infra` omite el aprovisionamiento local con Docker cuando hay instancias administradas de Postgres
(suministrado mediante `OMNITRON_DATABASE_URL`) y Redis conectadas.

### Ruta de comprobación de estado {#health-check-path}

Para realizar una comprobación contra el **puerto publicado de la aplicación**, usa `/health`:
el transporte HTTP de Titan devuelve allí `200` `{"status":"online"}`.
La ruta al estilo Prometheus `/healthz` (`200 ok` en texto plano) vive
únicamente en el **puerto de métricas del daemon** (`9803`), que está fijado
en el código a loopback (`127.0.0.1`) en `v0.4.49` y, por lo tanto, es inaccesible para
las comprobaciones externas de puerto del PaaS; apunta siempre a la ruta `/health` de la aplicación.
Tampoco existe `/readyz` ni una ruta HTTP de preparación de forma
predeterminada; consulta la [nota sobre k8s](./kubernetes.md#per-app-deployment) para
añadir una mediante `customRoutes`.

### Volumen persistente {#persistent-volume}

Monta un volumen en, por ejemplo, `/var/lib/omnitron` y establece `OMNITRON_HOME` en
la misma ruta para que el estado del daemon (PID, estado de SQLite,
almacén de secretos) persista sin reutilizar el `HOME` de inicio de sesión. Sin él, cada
despliegue es un daemon nuevo: válido para cargas de trabajo sin estado, pero pierde el historial de actividad y
los secretos al reiniciar.

### Secretos {#secrets}

Siempre a través del gestor de secretos del PaaS. Nunca en `omnitron.config.ts`
ni en `config/default.json`.

### Migraciones de base de datos {#database-migrations}

La mayoría de los PaaS admiten un comando de «pre-deploy» o «release»:

```toml
# Fly.io fly.toml
[deploy]
  release_command = "pnpm omnitron migrate up --config omnitron.migrations.js"

# Railway — separate one-off command
# Render — pre-deploy script in render.yaml
```

Usa el comando independiente `omnitron migrate up --config <file>` para comandos de lanzamiento
en contenedores sin un daemon. Se ejecuta una vez por despliegue, antes de que la nueva imagen reciba
tráfico.

### Escalado {#scaling}

| PaaS | Cómo |
| ---- | ---- |
| Fly | `fly scale count N --region X` |
| Railway | Control deslizante en el panel (réplicas) |
| Render | Basado en el plan; escalado automático en planes de pago |

El escalado en PaaS es **horizontal** (más pods). El escalado a nivel de Omnitron
(grupos de workers dentro de un pod) se configura **por proceso**
en `defineSystem`: establece `instances` en un proceso y asígnale un
bloque `scaling` (`{ strategy, maxInstances, targetCPU, ... }`).
No existe un bloque `scaling` a nivel de aplicación.

### Registros {#logs}

Cada PaaS agrega la salida estándar (stdout) del contenedor. Para producción:

- **Fly** — `fly logs` para seguimiento en tiempo real; envíalos a Datadog/Logtail.
- **Railway** — Seguimiento en tiempo real en el panel de control; webhook hacia un agregador de
  registros externo.
- **Render** — Seguimiento en tiempo real en el panel de control; flujos de registros hacia S3/SIEM.

Establece `logging.level` en `'info'` en producción; usa `'debug'` solo
para investigaciones acotadas en el tiempo.

## Múltiples aplicaciones en un mismo servicio PaaS {#multi-app-on-one-paas-service}

Un único daemon de Omnitron puede supervisar múltiples aplicaciones Titan en
un contenedor. Configúralo en `omnitron.config.ts`:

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

Luego expón los puertos de cada una mediante la configuración multipuerto del PaaS (Fly) o
múltiples servicios (Railway).

El despliegue en un único contenedor es más económico, pero pierde aislamiento:
todas las aplicaciones comparten los recursos del contenedor.

## Limitaciones de PaaS {#paas-limitations}

- **Sistema de archivos efímero** — sin volúmenes explícitos,
  `~/.omnitron/` se restablece en cada despliegue. Los volúmenes son obligatorios
  en producción.
- **Alojamiento de PostgreSQL** — el Postgres administrado en cada PaaS es
  suficiente para cientos de req/s. Para datos a escala de TB, migra a AWS RDS
  / GCP Cloud SQL.
- **Límites de cómputo** — los niveles de facturación del PaaS limitan la CPU y la RAM. Las cargas
  de trabajo intensivas los superan rápidamente.
- **Modo clúster** — los patrones de clúster y flota de Omnitron asumen
  daemons de larga duración con direcciones conocidas. Los PaaS suelen
  reprogramar contenedores en distintos hosts. En su lugar, utiliza un daemon de nodo único
  por región con Postgres / Redis administrados.

Para tener mayor control, consulta [Kubernetes](./kubernetes.md) o
[Docker Compose en una VM](./docker.md).

## Estimación aproximada de costos {#cost-rough-order}

Aproximadamente por mes para una configuración pequeña de producción:

| PaaS | Cómputo + BD + Redis | Total |
| ---- | -------------------- | ----- |
| Fly | CPU compartida, 2 GB + BD pequeña + Redis pequeño | $30–60 |
| Railway | nivel inicial + BD + Redis | $20–50 |
| Render | plan estándar + BD + Redis | $50–100 |

Las cifras varían ampliamente según el tráfico. Los PaaS destacan en el rango de $0–$300/mes;
por encima de eso, Kubernetes iguala los costos.

## Véase también {#see-also}

- [Docker Compose](./docker.md) — alternativa en un solo host
- [Kubernetes](./kubernetes.md) — cuando el PaaS se queda corto
- [Bare-metal](./bare-metal.md) — opción de servidor propio
- [Configuración](./../omnitron/configuration.md)
