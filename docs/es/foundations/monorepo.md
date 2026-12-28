---
sidebar_position: 3
id: "es/foundations/monorepo"
slug: "/es/docs/foundations/monorepo"
title: "Estructura del monorepo"
description: "Localiza el supervisor, los paquetes públicos, las tareas de compilación y las pruebas en el repositorio fuente de Omnitron."
locale: "es"
canonicalId: "foundations/monorepo"
canonicalSha256: "cc18448e529d02ce"
---

# Estructura del monorepo {#monorepo-layout}

El árbol fuente de Omnitron en <https://github.com/omnitron-dev/omni>.

:::filetree{title="omni/"}
- `apps/`
  - `omnitron/` — Supervisor, CLI y plano de control
    - `webapp/` — Consola, registrada como su propio workspace
- `packages/`
  - `titan/` — Ciclo de vida de aplicaciones, inyección de dependencias y núcleo de Netron
  - `titan-auth/` — Autenticación
  - `titan-cache/` — Caché
  - `titan-database/` — Integración con Kysely y migraciones
  - `titan-discovery/` — Descubrimiento de servicios
  - `titan-events/` — Bus de eventos
  - `titan-health/` — Indicadores de salud
  - `titan-lock/` — Bloqueos distribuidos
  - `titan-lumen/` — Servicios de documentos autorizados y autoría durable
  - `titan-mailer/` — Envío de correo electrónico
  - `titan-metrics/` — Recopilación y persistencia de métricas
  - `titan-notifications/` — Canales de notificación
  - `titan-pm/` — Gestión de procesos
  - `titan-ratelimit/` — Limitación de tasa
  - `titan-redis/` — Integración con Redis
  - `titan-scheduler/` — Tareas programadas
  - `titan-storage/` — Contratos y adaptadores de almacenamiento
  - `titan-telemetry-relay/` — Entrega durable de telemetría
  - `prism/` — Componentes React compartidos y sistema de diseño
  - `lumen/` — Compilaciones de documentación, CLI y generación de sitios estáticos
  - `lumen-ast/` — Compilador de documentos y salida en HTML, Markdown y Typst
  - `lumen-ui/` — Navegación de documentos y componentes interactivos
  - `lumen-migrate/` — Herramientas de migración de documentación
  - `netron-browser/` — Cliente RPC para navegador
  - `netron-http-core/` — Contratos compartidos de transporte HTTP
  - `netron-protocol/` — Protocolo de red compartido
  - `netron-react/` — Integración RPC para React
  - `access/` — Primitivas compartidas de control de acceso
  - `common/` — Utilidades compartidas
  - `cuid/` — Identificadores únicos
  - `eventemitter/` — Eventos síncronos y asíncronos
  - `msgpack/` — Serialización MessagePack
  - `testing/` — Auxiliares de pruebas y adaptadores de ejecución
  - `kb/` — Herramientas de base de conocimiento
- `tools/` — Herramientas internas del repositorio (como `tools/lint`)
- `.xec/` — Comandos de repositorio y lanzamiento
- `pnpm-workspace.yaml` — Políticas de workspaces y dependencias
- `turbo.json` — Grafo de tareas y configuración de caché
- `package.json` — Puntos de entrada del repositorio
:::

## Límites de los workspaces {#workspace-boundaries}

`pnpm-workspace.yaml` declara cuatro globs de workspace:

```yaml
packages:
  - apps/*
  - apps/omnitron/webapp
  - packages/*
  - tools/*
```

La consola web se registra explícitamente porque vive dentro del
árbol de la aplicación `omnitron`, pero es su propio workspace.

## Orquestación de compilación {#build-orchestration}

Xec orquesta la calificación y los lanzamientos del repositorio. Turbo aporta el
grafo de tareas de los paquetes y la caché de compilación declarados en `turbo.json`. Los scripts
de paquete siguen disponibles para desarrollo focalizado:

```bash
pnpm build       # turbo build + turbo build:titan
pnpm test        # turbo test
pnpm lint        # eslint across apps/ + packages/
```

## Independencia de los paquetes {#package-independence}

Cada paquete en `packages/` se publica de forma independiente. Quien lo consume incorpora
solo lo que necesita; nada en `@omnitron-dev/titan` importa
`@omnitron-dev/prism` ni viceversa.

Los módulos de Titan declaran sus propias dependencias y requisitos peer. Selecciona
las integraciones que necesita una aplicación; por ejemplo, `titan-cache` no
requiere `titan-database`. Consulta el manifiesto de cada paquete para conocer su contrato exacto.
