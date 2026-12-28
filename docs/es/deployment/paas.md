---
sidebar_position: 4
id: "es/deployment/paas"
slug: "/es/docs/deployment/paas"
title: "Plataformas PaaS (Fly.io / Railway / Render)"
description: "Despliegues PaaS con configuración predefinida para llegar rápido a producción."
locale: "es"
canonicalId: "deployment/paas"
canonicalSha256: "4b05caee3b53e204"
---

# PaaS {#paas}

Para cuando prefieres velocidad de despliegue por encima del control operativo.
A continuación se cubren tres opciones populares. Todas comparten la misma estructura:

1. Sube tu Dockerfile.
2. Configura las variables de entorno y los secretos.
3. Aprovisiona Postgres + Redis gestionados desde el mismo proveedor.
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

Fly inyecta automáticamente las variables de entorno `DATABASE_URL` y `REDIS_URL` desde
los recursos adjuntos. El volumen persistente conserva
`~/.omnitron/` entre despliegues.

Para multirregión:

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

La máquina de cada región ve el Postgres/Redis local (Fly
los replica). Para el modo clúster de Omnitron, establece `cluster.peers`
con los nombres DNS internos de Fly.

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

Railway sondea el puerto publicado, por lo que `healthcheckPath` debe apuntar a
una ruta en el transporte HTTP de la aplicación: esa ruta es **`/health`** (JSON
`{"status":"online"}`), no `/healthz`. La ruta `/healthz` solo
existe en el puerto de métricas independiente del daemon (`9803`).

Flujo de trabajo:

1. Sube el repositorio a GitHub.
2. Ejecuta `railway up` o conéctalo desde el panel de control.
3. Agrega Postgres + Redis desde las plantillas de Railway (un clic cada uno).
4. Configura `JWT_SECRET` desde el panel de control.
5. Railway detecta automáticamente el Dockerfile y realiza el despliegue.

Variables de entorno (inyectadas automáticamente):

- `DATABASE_URL` — desde la instancia de Postgres vinculada
- `REDIS_URL` — desde la instancia de Redis vinculada
- `PORT` — asignado por Railway. Omnitron no lee `PORT`; cada
  proceso declara un puerto explícito en su `transports.http.port`
  (p. ej., `3001`). Fija el puerto publicado a ese valor o parametriza el
  puerto en la configuración del proceso a partir de una variable de entorno definida por ti.

Para volúmenes persistentes (estado de Omnitron), agrega un volumen en el
panel de control, móntalo en `/var/lib/omnitron` y establece `OMNITRON_HOME` en la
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

## Patrones comunes entre PaaS {#common-patterns-across-paas}

### Comando de arranque {#boot-command}

Siempre:

```bash
pnpm omnitron up --foreground
```

`--foreground` mantiene Node en primer plano para que el supervisor de la PaaS vea un
proceso en ejecución; el daemon asume el manejo de señales.

### Ruta de comprobación de estado {#health-check-path}

Para una comprobación contra el **puerto publicado de la aplicación**, usa `/health`:
el transporte HTTP de Titan devuelve ahí `200` `{"status":"online"}`.
La ruta estilo Prometheus `/healthz` (`200 ok` en texto plano) vive
únicamente en el **puerto de métricas del daemon** (`9803`); apúntala con una
comprobación sensible al puerto (`[checks]` de Fly) si tu PaaS lo permite.
No existe de forma predeterminada ni `/readyz` ni una ruta HTTP de disponibilidad (*readiness*) — consulta la [nota sobre k8s](./kubernetes.md#per-app-deployment) para
agregar una mediante `customRoutes`.

### Volumen persistente {#persistent-volume}

Monta un volumen en, por ejemplo, `/var/lib/omnitron` y establece `OMNITRON_HOME` en
la misma ruta para que el estado del daemon (PID, estado de SQLite,
almacén de secretos) persista sin reutilizar el `HOME` de inicio de sesión. Sin esto, cada
despliegue arranca un daemon nuevo — válido para cargas sin estado, pero pierde el historial de tiempo activo y
los secretos al reiniciar.

### Secretos {#secrets}

Siempre mediante el gestor de secretos de la PaaS. Nunca en `omnitron.config.ts`
ni en `config/default.json`.

### Migraciones de base de datos {#database-migrations}

La mayoría de las PaaS admiten un comando de «predespliegue» (*pre-deploy*) o «publicación» (*release*):

```toml
# Fly.io fly.toml
[deploy]
  release_command = "pnpm omnitron migrate up --config omnitron.migrations.js"

# Railway — separate one-off command
# Render — pre-deploy script in render.yaml
```

Usa el comando independiente `omnitron migrate up --config <file>` para comandos de publicación
en contenedores sin un daemon. Se ejecuta una vez por despliegue, antes de que la nueva imagen reciba
tráfico.

### Escalado {#scaling}

| PaaS | Cómo |
| ---- | ---- |
| Fly | `fly scale count N --region X` |
| Railway | Control deslizante en el panel (réplicas) |
| Render | Basado en plan; autoescalado en planes de pago |

El escalado de la PaaS es **horizontal** (más pods). El escalado a nivel de Omnitron
(grupos de *workers* dentro de un pod) se configura **por proceso**
en `defineSystem`: define `instances` en un proceso y asígnale un
bloque `scaling` (`{ strategy, maxInstances, targetCPU, ... }`).
No existe un bloque `scaling` a nivel de aplicación.

### Registros {#logs}

Cada PaaS agrega la salida estándar (`stdout`) del contenedor. Para producción:

- **Fly** — `fly logs` para seguimiento en vivo; envía los registros a Datadog/Logtail.
- **Railway** — Seguimiento en vivo desde el panel; webhook hacia un agregador de registros
  externo.
- **Render** — Seguimiento en vivo desde el panel; transmisión de registros hacia S3/SIEM.

Establece `logging.level` en `'info'` en producción; usa `'debug'` únicamente
para investigaciones acotadas en el tiempo.

## Múltiples aplicaciones en un único servicio PaaS {#multi-app-on-one-paas-service}

Un único daemon de Omnitron puede supervisar múltiples aplicaciones Titan en
un mismo contenedor. Configúralo en `omnitron.config.ts`:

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

Luego expón los puertos de cada una mediante la configuración multipuerto de la PaaS (Fly) o
múltiples servicios (Railway).

El despliegue en un solo contenedor es más económico, pero pierde aislamiento:
todas las aplicaciones comparten los recursos del contenedor.

## Limitaciones de las PaaS {#paas-limitations}

- **Sistema de archivos efímero** — sin volúmenes explícitos,
  `~/.omnitron/` se restablece en cada despliegue. Los volúmenes son obligatorios
  en producción.
- **Alojamiento de PostgreSQL** — el Postgres gestionado en cada PaaS es
  suficiente para cientos de peticiones por segundo. Para datos a escala de terabytes, migra a AWS RDS
  / GCP Cloud SQL.
- **Límites de cómputo** — los niveles de facturación de las PaaS limitan la CPU y la RAM. Las cargas
  de trabajo pesadas los superan rápidamente.
- **Modo clúster** — los patrones de clúster y flota de Omnitron asumen
  daemons de larga duración con direcciones conocidas. Las PaaS suelen
  reprogramar los contenedores en distintos hosts. En su lugar, usa un daemon
  de nodo único por región con Postgres / Redis gestionados.

Para mayor control, consulta [Kubernetes](./kubernetes.md) o
[Docker Compose en una VM](./docker.md).

## Orden aproximado de costos {#cost-rough-order}

Aproximadamente por mes para una configuración pequeña en producción:

| PaaS | Cómputo + BD + Redis | Total |
| ---- | -------------------- | ----- |
| Fly | CPU compartida, 2 GB + BD pequeña + Redis pequeño | $30–60 |
| Railway | nivel inicial + BD + Redis | $20–50 |
| Render | plan estándar + BD + Redis | $50–100 |

Las cifras varían ampliamente según el tráfico. Las PaaS destacan en el rango de $0–$300/mes;
por encima de eso, Kubernetes resulta más competitivo en costo.

## Véase también {#see-also}

- [Docker Compose](./docker.md) — alternativa en un único host
- [Kubernetes](./kubernetes.md) — cuando PaaS se quede corto
- [Bare-metal](./bare-metal.md) — opción en servidor propio
- [Configuración](./../omnitron/configuration.md)
