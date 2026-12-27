---
sidebar_position: 3
id: "es/foundations/monorepo"
slug: "/es/docs/foundations/monorepo"
title: "Estructura del monorepo"
description: "Ubica el supervisor, los paquetes públicos, las tareas de compilación y las pruebas en el repositorio de código fuente de Omnitron."
locale: "es"
canonicalId: "foundations/monorepo"
canonicalSha256: "465ea11dada4d0c3"
---

# Estructura del monorepo {#monorepo-layout}

El árbol de código fuente de Omnitron en <https://github.com/omnitron-dev/omni>.

:::filetree{title="omni/"}
- `apps/`
  - `omnitron/` — Supervisor, CLI y plano de control
    - `webapp/` — Console, registrada como su propio espacio de trabajo
- `packages/`
  - `titan/` — Ciclo de vida de la aplicación, inyección de dependencias y núcleo de Netron
  - `titan-auth/` — Autenticación
  - `titan-cache/` — Almacenamiento en caché
  - `titan-database/` — Integración con Kysely y migraciones
  - `titan-discovery/` — Descubrimiento de servicios
  - `titan-events/` — Bus de eventos
  - `titan-health/` — Indicadores de salud
  - `titan-lock/` — Bloqueos distribuidos
  - `titan-lumen/` — Servicios de documentos autorizados y creación duradera
  - `titan-mailer/` — Entrega de correo electrónico
  - `titan-metrics/` — Recopilación y persistencia de métricas
  - `titan-notifications/` — Canales de notificación
  - `titan-pm/` — Gestión de procesos
  - `titan-ratelimit/` — Limitación de tasa
  - `titan-redis/` — Integración con Redis
  - `titan-scheduler/` — Tareas programadas
  - `titan-storage/` — Contratos y adaptadores de almacenamiento
  - `titan-telemetry-relay/` — Entrega duradera de telemetría
  - `prism/` — Componentes compartidos de React y sistema de diseño
  - `lumen/` — Compilación de documentación, CLI y generación de sitios estáticos
  - `lumen-ast/` — Compilador de documentos y salida en HTML, Markdown y Typst
  - `lumen-ui/` — Navegación de documentos y componentes interactivos
  - `lumen-migrate/` — Herramientas de migración de documentación
  - `netron-browser/` — Cliente RPC para navegador
  - `netron-http-core/` — Contratos compartidos de transporte HTTP
  - `netron-protocol/` — Protocolo de transmisión compartido
  - `netron-react/` — Integración de RPC con React
  - `access/` — Primitivas compartidas de control de acceso
  - `common/` — Utilidades compartidas
  - `cuid/` — Identificadores únicos
  - `eventemitter/` — Eventos síncronos y asíncronos
  - `msgpack/` — Serialización MessagePack
  - `testing/` — Auxiliares de prueba y adaptadores de tiempo de ejecución
  - `kb/` — Herramientas de base de conocimientos
- `.xec/` — Comandos de repositorio y lanzamiento
- `pnpm-workspace.yaml` — Políticas de espacios de trabajo y dependencias
- `turbo.json` — Grafo de tareas y configuración de caché
- `package.json` — Puntos de entrada del repositorio
:::

## Límites de los espacios de trabajo {#workspace-boundaries}

`pnpm-workspace.yaml` declara tres patrones glob de espacio de trabajo:

```yaml
packages:
  - apps/*
  - apps/omnitron/webapp
  - packages/*
```

La consola web se registra explícitamente porque vive dentro del árbol de la aplicación
`omnitron`, pero constituye su propio espacio de trabajo.

## Orquestación de compilación {#build-orchestration}

Xec orquesta la calificación del repositorio y los lanzamientos. Turbo proporciona el
grafo de tareas de paquetes y la caché de compilación declarados en `turbo.json`. Los scripts
de paquete siguen disponibles para el desarrollo focalizado:

```bash
pnpm build       # turbo build + turbo build:titan
pnpm test        # turbo test
pnpm lint        # eslint across apps/ + packages/
```

## Independencia de paquetes {#package-independence}

Cada paquete en `packages/` se distribuye de forma independiente. Un consumidor solo
incorpora lo que necesita; nada en `@omnitron-dev/titan` importa
`@omnitron-dev/prism` ni viceversa.

Los módulos de Titan declaran sus propias dependencias y requisitos pares. Selecciona
las integraciones que una aplicación necesita; por ejemplo, `titan-cache` no
requiere `titan-database`. Consulta el manifiesto de cada paquete para conocer su contrato exacto.
