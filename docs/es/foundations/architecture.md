---
sidebar_position: 2
id: "es/foundations/architecture"
slug: "/es/docs/foundations/architecture"
title: "Arquitectura full-stack"
description: "Cómo combina Omnitron el backend, la comunicación, las interfaces, la documentación y las operaciones dentro de la infraestructura que controlas."
locale: "es"
canonicalId: "foundations/architecture"
canonicalSha256: "431b7ae774e42bad"
---

# Una plataforma, desde la aplicación hasta la operación {#one-platform-from-application-to-operation}

Omnitron es una plataforma full-stack con límites explícitos. Puedes desarrollar una
aplicación, conectar sus clientes, documentar sus contratos y operar sus
procesos utilizando la misma plataforma. Tú eliges dónde se ejecuta y dónde se
almacenan los datos. [Privacidad y propiedad](./privacy.md) explica por qué ese es
el punto de partida del diseño.

## Las capas {#the-layers}

```mermaid
flowchart TB
  subgraph Product["The application you create"]
    UI["Prism: React interface"]
    Client["Netron browser client and React bindings"]
    Service["Titan: application lifecycle, modules and services"]
    Data[("Your database and storage")]
    UI --> Client
    Client -->|Typed RPC over HTTP or WebSocket| Service
    Service --> Data
  end
  subgraph Knowledge["The knowledge you publish"]
    Source["Documentation, examples and API references"]
    Lumen["Lumen: static pages, local search and tool-readable sources"]
    Source --> Lumen
  end
  subgraph Operations["The infrastructure you operate"]
    Operator["CLI, Console or authorised agent"]
    Backend["Omnitron backend"]
    Owner["Application owner"]
    Operator --> Backend
    Backend --> Owner
  end
  Owner -->|Supervise execution| Service
  Backend -.->|Provision declared resources| Data
```

**Titan se ejecuta dentro de una aplicación. Omnitron supervisa aplicaciones.** Netron
es el núcleo de comunicación utilizado en ambos niveles, con diferentes servicios y
permisos. La sesión de un usuario en la aplicación no otorga acceso a la
API de gestión. Lumen publica el conocimiento de forma independiente; leer un manual
estático no requiere un supervisor en ejecución.

El diagrama de operaciones muestra la ejecución residente. La
[arquitectura de nodos y flotas](../omnitron/architecture.md) detallada explica el
backend, el owner, el guardian, la supervisión del sistema operativo y los límites de actualización.

## Una solicitud, de extremo a extremo {#a-request-end-to-end}

1. Una interfaz de Prism utiliza el cliente de navegador de Netron, directamente o mediante enlaces de React.
2. El cliente envía una llamada de servicio al endpoint HTTP o WebSocket configurado de la aplicación.
3. La frontera del servicio autentica al llamador, autoriza la operación y valida las entradas según el contrato de aplicación registrado.
4. Titan resuelve el servicio y sus dependencias; el código de la aplicación realiza el trabajo.
5. Netron devuelve un resultado o un error estructurado. Los enlaces de React actualizan la interfaz.

Una interfaz de servicio de TypeScript compartida proporciona al llamador tipos en tiempo de compilación.
La validación y la autorización en tiempo de ejecución siguen necesitando sus esquemas y
políticas configurados. Los tipos por sí solos no validan un mensaje de red arbitrario. La
[guía de inicio rápido](../getting-started/quickstart.md) ofrece una configuración ejecutable de registro
y transporte.

Una solicitud de gestión sigue una ruta independiente: operador → backend → owner o
proveedor de infraestructura. Mantener estas rutas diferenciadas permite que los permisos de la
aplicación y los permisos de la infraestructura evolucionen de forma independiente.

## Responsabilidades de los paquetes {#where-each-package-lives-in-this-picture}

| Capa | Paquete | Responsabilidad |
| --- | --- | --- |
| Entorno de ejecución de la aplicación | `@omnitron-dev/titan` | Módulos, inyección de dependencias, ciclo de vida y Netron en el servidor |
| Comunicación en el navegador | `@omnitron-dev/netron-browser` | Transportes RPC para el navegador y contratos de cliente |
| Integración con React | `@omnitron-dev/netron-react` | Enlaces de consulta, mutación y suscripción |
| Interfaz | `@omnitron-dev/prism` | Componentes compartidos, temas, diseños y patrones de interacción |
| Conocimiento | `@omnitron-dev/lumen` y paquetes complementarios | Compilación de documentos, navegación, búsqueda local, islas interactivas y exportaciones |
| Operaciones | `@omnitron-dev/omnitron` | Proyectos, stacks, procesos, lanzamientos, infraestructura, CLI, Console y MCP |
| Capacidades | `@omnitron-dev/titan-*` | Módulos opcionales de base de datos, autenticación, programación de tareas, métricas y otros |
| Primitivas compartidas | Paquetes comunes, CUID, eventos, MessagePack y pruebas | Bloques de construcción reutilizables utilizados en toda la plataforma |

[Xec](https://xec.sh/) proporciona la base de ejecución y automatización utilizada
por los flujos de trabajo de Omnitron. La integración de bases de datos de Titan utiliza
[Kysera](https://kysera.dev/) para sus abstracciones de base de datos. Estos
proyectos relacionados tienen sus propias API y límites de lanzamiento; no requieren un
plano de control de Omnitron alojado.

## Contratos transversales {#cross-cutting-concerns}

- **Privacidad:** los destinos configurados determinan adónde van los datos; ejecutar el
  plano de control no requiere analítica del proveedor ni una cuenta en la nube.
- **Seguridad:** las API tipadas, la validación de entradas, la autenticación y la autoridad
  de operación trabajan juntas. Una red privada por sí sola no constituye autorización.
- **Fiabilidad:** la propiedad del ciclo de vida, el estado de preparación, el estado duradero y los
  resultados de recuperación observados tienen contratos independientes. Iniciar un proceso no es lo mismo
  que aceptar un despliegue saludable.
- **Reutilización:** las interfaces de cliente, los módulos de servidor, las superficies de operador y
  la documentación comparten los mismos componentes de la plataforma en lugar de mantener
  implementaciones independientes de sus contratos.

Usa el [mapa del monorrepositorio](./monorepo.md) para localizar las implementaciones y
[Titan vs Omnitron](./titan-vs-omnitron.md) para elegir un límite de supervisión.
