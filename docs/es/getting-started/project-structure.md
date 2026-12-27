---
sidebar_position: 3
id: "es/getting-started/project-structure"
slug: "/es/docs/getting-started/project-structure"
title: "Estructura del proyecto"
description: "Organiza una aplicación de Titan, sus contratos de servicio, clientes y pruebas en un espacio de trabajo de proyecto."
locale: "es"
canonicalId: "getting-started/project-structure"
canonicalSha256: "67b8b9d66bdf7c27"
---

# Estructura del proyecto {#project-structure}

Una estructura de referencia para un proyecto basado en Titan. El propio monorrepositorio de Omnitron sigue esta forma; los proyectos consumidores no necesitan ser un monorrepositorio para usar las mismas convenciones.

## Estructura de una sola aplicación {#single-app-layout}

:::filetree{title="my-app/"}
- `src/`
  - `modules/`
    - `users/`
      - `users.service.ts`
      - `users.module.ts`
      - `users.types.ts`
    - `orders/`
  - `app.module.ts` — Módulo raíz que importa el resto
  - `main.ts` — Application.create + inicio
- `tsconfig.json`
- `package.json`
:::

## Estructura de monorrepositorio {#monorepo-layout}

Para proyectos multiservicio, replica la estructura del monorrepositorio de Omnitron:

:::filetree{title="my-monorepo/"}
- `apps/`
  - `api/` — Servicio Titan expuesto por HTTP/WS
  - `worker/` — Servicio Titan expuesto solo por TCP
  - `web/` — Frontend en React (Prism + netron-react)
- `packages/`
  - `shared-types/` — Interfaces de servicio compartidas por todas las aplicaciones
  - `shared-modules/` — Módulos reutilizables de Titan
- `pnpm-workspace.yaml`
- `turbo.json`
:::

### `pnpm-workspace.yaml` {#pnpm-workspaceyaml}

```yaml
packages:
  - apps/*
  - packages/*
```

### Compartir tipos de servicio {#sharing-service-types}

Las interfaces de servicio deben residir en un paquete compartido para que tanto la implementación del servidor como la llamada `queryInterface<T>()` del cliente vean el mismo tipo:

:::filetree{title="packages/shared-types/"}
- `src/`
  - `users.contract.ts` — `interface UsersContract { … }`
  - `orders.contract.ts`
- `package.json`
:::

La clase del servidor implementa el contrato; el cliente parametriza `queryInterface<UsersContract>()` con él.

## Configuración {#configuration}

El `ConfigModule` de Titan lee desde cualquier combinación de archivos, variables de entorno y sobrescrituras validadas por esquema. Un proyecto típico:

:::filetree{title="my-app/"}
- `config/`
  - `default.yaml` — Valores predeterminados que se aplican en todas partes
  - `development.yaml` — Sobrescrituras para desarrollo local
  - `production.yaml` — Sobrescrituras para producción
- `src/`
  - `app.module.ts` — Módulo raíz y registro de configuración
:::

Consulta [ConfigModule](../titan/modules/config.mdx) para conocer las fuentes de configuración, la validación y la precedencia.

## Convenciones {#conventions}

- **Un módulo por contexto delimitado.** Agrupa servicios, repositorios y esquemas por dominio, no por capa.
- **Contratos en un paquete compartido.** Mantén los archivos `*.contract.ts` libres de importaciones en tiempo de ejecución para que el paquete del navegador no arrastre código del servidor.
- **Un `main.ts` por aplicación.** El archivo raíz inicia `Application.create`; debe ser el único punto de entrada que realice efectos secundarios al importarse.
