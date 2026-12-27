---
sidebar_position: 1
id: "es/titan/overview"
slug: "/es/docs/titan/overview"
title: "Framework Titan"
description: "Un framework backend componible en TypeScript: inyección de dependencias, ciclo de vida, validación y un plano RPC independiente del transporte."
locale: "es"
canonicalId: "titan/overview"
canonicalSha256: "cc075064c446fd88"
---

# Framework Titan {#titan-framework}

Titan es **el framework backend**. Se ejecuta dentro de tu aplicación Node.js
y puede iniciarse directamente con `node dist/main.js`. Instala sus
dependencias en tiempo de ejecución y proporciona la configuración y la
infraestructura requeridas por los módulos que elijas. El despliegue en
producción también requiere los propios procedimientos de preparación,
seguridad, migración de datos y recuperación de la aplicación; consulta
[preparación para producción](../deployment/production-readiness.md).

> **Titan es autosuficiente.** [Omnitron](../omnitron/overview.md)
> es una capa opcional independiente por encima, útil para flotas de
> múltiples aplicaciones, consola web, aprovisionamiento declarativo de
> infraestructura y servidor MCP para agentes de IA. Para un único
> servicio backend no la necesitas. Consulta
> [Titan frente a Omnitron](../foundations/titan-vs-omnitron.md) para
> conocer el límite exacto.

Es intencionadamente pequeño en su núcleo y amplio en su superficie:
un núcleo de aplicación focalizado junto con un extenso catálogo de
módulos opcionales.

## Qué es Titan {#what-titan-is}

Un framework backend te ofrece cuatro cosas que de otro modo tendrías que construir manualmente:

1. **Una forma de declarar la estructura**: qué servicios existen, cómo dependen
   entre sí y cuándo se inician y se detienen.
2. **Una forma de exponerlos**: a través de la red, detrás de autenticación
   y con observabilidad integrada.
3. **Una forma de operar**: configuración, registro de logs, estado de salud,
   métricas, trazas y tareas programadas.
4. **Una forma de recuperarse**: errores tipados, apagado ordenado, reintentos,
   disyuntores y bloqueos.

Titan proporciona estas cuatro capacidades con un núcleo deliberadamente mínimo
(`Application`, `Container` y `Lifecycle`) y una biblioteca de módulos
que se combinan para formar el entorno de ejecución que realmente necesitas.

## Qué no es Titan {#what-titan-is-not}

- **No es un entorno de ejecución "todo en uno".** Los módulos son paquetes de
  espacio de trabajo instalables por separado. Puedes ejecutar una aplicación de
  Titan con uno solo de ellos.
- **No carece de criterios de diseño.** Titan tiene convenciones firmes sobre la
  explicitación: proveedores declarados y propiedad explícita del ciclo de vida.
  El contexto de solicitud utiliza AsyncLocalStorage donde las API de transporte
  y autenticación lo requieren.
- **No es una API de decoradores intercambiable.** Nexus proporciona la inyección
  de dependencias de Titan; Titan y Netron definen sus propios contratos de módulo,
  ciclo de vida y servicio. Revisa esos límites al migrar una aplicación existente.
  La [guía de migración desde NestJS](./migrations/from-nestjs.md) mapea las API;
  las similitudes no implican un origen de diseño común. Consulta
  [compatibilidad](../reference/compatibility.md) para ver el soporte de ejecución.

## El modelo mental {#the-mental-model}

```mermaid
flowchart TB
  subgraph App["Application (kernel)"]
    Bootstrap[Bootstrap]
    Container[Nexus DI Container]
    Lifecycle[Lifecycle State Machine]
    Events[Application Event Bus]
  end

  subgraph Modules["Your modules + ecosystem modules"]
    UserMod[User Modules]
    Auth[titan-auth]
    DB[titan-database]
    Cache[titan-cache]
    Etc[…]
  end

  subgraph Netron["Netron RPC Plane"]
    Services[Your @Service classes]
    Transports[HTTP / WS / TCP / Unix]
    Auth2[Authn + Authz]
    Middleware[Middleware Stack]
  end

  Bootstrap --> Container
  Container --> Modules
  Container --> Services
  Lifecycle --> Modules
  Modules --> Container
  Services --> Transports
  Auth2 --> Middleware
  Middleware --> Services
```

El núcleo de Application posee el contenedor, el ciclo de vida y el bus de
eventos. Los módulos registran proveedores en el contenedor. Los servicios son
proveedores que también se registran en Netron. Netron los expone a través
de distintos transportes. El middleware envuelve cada llamada.

Eso es todo. Todo lo demás —los módulos opcionales del ecosistema, los
decoradores de validación, las utilidades de resiliencia— se construye sobre
estas cuatro primitivas.

## Qué cubre esta sección {#what-this-section-covers}

Esta es la sección de referencia de Titan propiamente dicho. Es densa, técnica
y asume que has leído la
[introducción](../intro.md) y completado la
[guía de inicio rápido](../getting-started/quickstart.md).

| Área                                                          | Cuándo leerla                                              |
| ------------------------------------------------------------- | ---------------------------------------------------------- |
| [Conceptos](./concepts/design-principles.md)                  | Antes de diseñar un nuevo sistema basado en Titan          |
| [Aplicación](./application/bootstrap.md)                      | Cuando inicias, detienes o supervisas una aplicación       |
| [Módulos](./modules-system/defining-modules.md)               | Cuando organizas servicios en unidades reutilizables       |
| [Inyección de dependencias](./di/overview.md)                 | Cuando necesitas controlar cómo se construyen los componentes |
| [Decoradores](./decorators/index.md)                          | Referencia de cada decorador que incluye el framework      |
| [Validación](./validation/overview.md)                        | Cuando los datos de entrada cruzan un límite de confianza  |
| [Errores](./errors/overview.md)                               | Cuando necesitas fallos tipados y clasificables            |
| [Netron RPC](./netron.md)                                     | Cuando expones servicios a través de la red                |
| [Configuración](./configuration/overview.md)                  | Cuando el entorno de ejecución necesita leer ajustes       |
| [Registro de logs](./logging/overview.md)                     | Cuando necesitas registros estructurados y conscientes del contexto |
| [Trazabilidad](./tracing.md)                                  | Cuando correlacionas trabajo entre servicios               |
| [Resiliencia](./resilience/overview.md)                       | Cuando te proteges frente a fallos parciales               |
| [Pruebas](./testing/overview.md)                              | Cuando escribes pruebas rápidas y deterministas            |
| [Buenas prácticas](./best-practices/structuring-services.md)  | Cuando quieres que el equipo converja en convenciones      |
| [Catálogo de módulos](./modules/index.mdx)                    | Módulos públicos y sus integraciones                       |

## Versionado y límites públicos {#versioning-and-public-boundaries}

Titan se encuentra en versión previa a la 1.0. Utiliza los puntos de entrada
declarados de los paquetes, fija las versiones y verifica las actualizaciones
frente a los contratos que consume tu aplicación. Una versión menor puede
cambiar un contrato público. Consulta [compatibilidad](../reference/compatibility.md).

El [índice de API](../reference/api-index.mdx) deriva las rutas de importación
de los manifiestos de los paquetes y los símbolos de las exportaciones de
TypeScript. Los archivos fuente que no son accesibles a través de esos puntos de
entrada son detalles de implementación. Una anotación en el código fuente por sí
sola no hace que una importación profunda arbitraria esté soportada.

Continúa leyendo: [Principios de diseño](./concepts/design-principles.md).
