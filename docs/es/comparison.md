---
sidebar_position: 2
id: "es/comparison"
slug: "/es/docs/comparison"
title: "Frente a alternativas"
description: "Evalúa la arquitectura de Omnitron frente a los requisitos de una aplicación existente."
locale: "es"
canonicalId: "comparison"
canonicalSha256: "10ab680a08779cda"
---

# Frente a alternativas {#vs-alternatives}

Utiliza los requisitos de la aplicación para comparar stacks. Los contratos que se describen a continuación corresponden al propio Omnitron; no establecen el origen de su diseño ni una relación histórica con otro proyecto. Las API similares no constituyen evidencia de derivación.

Si vas a migrar desde alguna de estas opciones, las
[guías de migración](./titan/migrations) cubren los aspectos
mecánicos. Esta página trata sobre la **idoneidad**.

## Panorama general {#the-big-picture}

Omnitron se organiza en torno a responsabilidades diferenciadas:

```mermaid
flowchart TB
  Nexus["Nexus: dependency injection"] --> Titan["Titan: modules and lifecycle"]
  Titan --> Services["Application services"]
  Netron["Netron: typed RPC and transports"] --> Services
  Omnitron["Omnitron: supervision and control plane"] --> Titan
  Client["Application clients"] --> Netron
```

Titan compone proveedores y hooks del ciclo de vida de la aplicación. Netron expone métodos de
servicio a través de transportes configurados. Omnitron gestiona los procesos de la aplicación y
ofrece API operativas. Una aplicación de Titan puede ejecutarse sin el demonio de Omnitron.
Consulta [arquitectura](./foundations/architecture.md) para conocer los límites entre paquetes.

## Frente a NestJS {#vs-nestjs}

Al evaluar una aplicación que utiliza NestJS, mapea sus contratos a Titan
de forma explícita en lugar de asumir que los decoradores con nombres similares son compatibles.

| Aspecto | Contrato de Omnitron | Verificación de migración |
| --- | --- | --- |
| Inyección | Tokens, proveedores y ámbitos de Nexus | Visibilidad de proveedores y contexto de solicitud |
| Composición de la aplicación | Módulos y factorías dinámicas de Titan | Orden de inicialización y apagado |
| Exposición de servicios | Servicios y métodos públicos de Netron | Contrato del cliente, transporte y autenticación |
| Validación | Decoradores y esquemas de validación de Titan | Validación de entrada/salida y traducción de errores |
| Infraestructura | [Módulos de Titan](./titan/modules) opcionales | Opciones reales, adaptadores y propiedad de las conexiones |
| Operaciones | Demonio opcional de Omnitron | Configuración de procesos y requisitos de despliegue |

No se implica ninguna clasificación de consumo de recursos ni de rendimiento. Mide la misma carga de trabajo con
las dependencias, transportes y configuraciones de producción que utilizará la aplicación.

### Elige NestJS cuando… {#pick-nestjs-when}

Mantener una aplicación NestJS existente puede evitar una migración cuando su comportamiento
actual ya cumple con los requisitos. Haz un inventario de sus integraciones y procedimientos
operativos antes de estimar un reemplazo.

### Elige Omnitron cuando… {#pick-omnitron-when}

Evalúa Titan cuando la aplicación necesite sus contratos de módulos/DI, el modelo de servicios
de Netron o el control de procesos de Omnitron. Prueba un endpoint representativo y su ruta de
arranque y apagado antes de migrar el resto.

→ Migración: [desde NestJS](./titan/migrations/from-nestjs.md)

## Frente a tRPC {#vs-trpc}

Para un proyecto que utiliza tRPC, compara el contrato de servicio y los requisitos del cliente.
Los clientes de Netron utilizan interfaces de servicio TypeScript compartidas; la configuración de transporte,
la autenticación y la serialización siguen siendo partes explícitas de la aplicación.

| Aspecto | Ruta de Netron/Titan a evaluar |
| --- | --- |
| Contrato | Interfaces de servicio compartidas y métodos públicos |
| Transportes | Implementaciones HTTP, WebSocket, TCP y Unix; verifica la funcionalidad requerida en el transporte seleccionado |
| Streaming | Llamadas en streaming admitidas y comportamiento de cancelación |
| Autenticación | Autenticación configurada de Netron más autorización de la aplicación |
| Clientes React | Proveedores, hooks y caché de consultas de `netron-react` |
| Composición del servidor | Netron independiente o servicios gestionados por Titan |

Consulta [Netron](./titan/netron.md) e [integración con React](./frontend/netron/react.md).
Estas son decisiones de arquitectura, no afirmaciones de compatibilidad con las API de tRPC.

### Elige tRPC cuando… {#pick-trpc-when}

En una aplicación tRPC existente, evalúa si cambiar el límite RPC resuelve
un requisito concreto. Incluye los hooks del cliente, el middleware, los contratos de error y
las suscripciones en el coste de la migración.

### Elige Omnitron cuando… {#pick-omnitron-when-1}

Evalúa Netron cuando su modelo de servicio o el transporte requerido se adapte a la aplicación.
Añade Titan para DI y gestión del ciclo de vida, y luego selecciona los módulos de infraestructura según
el comportamiento que implementen. El demonio de Omnitron es una decisión operativa independiente.

## Frente a Fastify / Express / Hono {#vs-fastify--express--hono}

Compara el contrato HTTP que necesita la aplicación con el contrato de métodos de servicio
de Netron. Una API orientada a rutas y una interfaz de métodos RPC tienen requisitos diferentes
de cliente, autenticación y manejo de errores.

Omnitron no establece ninguna ventaja de rendimiento ni de tamaño de paquete sobre estos
proyectos. Realiza una comparativa reproducible con las mismas configuraciones de enrutamiento,
validación, serialización y conexión antes de hacer una afirmación de rendimiento.

### Elige el servidor HTTP cuando… {#pick-the-http-server-when}

Conserva el límite HTTP actual cuando sus rutas y middleware ya implementen
el contrato requerido. Ten en cuenta los clientes externos que dependen de rutas, códigos de
estado, cabeceras y formatos de cuerpo.

### Elige Omnitron cuando… {#pick-omnitron-when-2}

Evalúa un límite de servicio Netron cuando los clientes puedan consumir métodos RPC tipados.
Titan puede gestionar los proveedores y el ciclo de vida del servicio. Prueba el comportamiento HTTP
personalizado por separado donde la aplicación siga necesitándolo.

## Frente a PM2 / systemd / Docker Compose {#vs-pm2--systemd--docker-compose}

Omnitron proporciona supervisión de procesos y API RPC operativas. Su configuración,
el ciclo de vida de la aplicación y los controles de acceso deben evaluarse frente al gestor de
despliegue existente; responsabilidades similares de gestión de procesos no implican un
origen de diseño compartido.

Verifica la política de reinicio, los plazos de apagado, la entrega de variables de entorno, el manejo de registros,
los límites de recursos, la persistencia y la recuperación ante fallos en la ruta de despliegue real.
La presencia de una opción en un tipo no demuestra su aplicación en tiempo de ejecución.

### Elige PM2 cuando… {#pick-pm2-when}

Si un despliegue utiliza actualmente PM2, haz un inventario de sus definiciones de procesos y su comportamiento
de reinicio antes de reemplazarlos. Confirma que un despliegue con Omnitron preserva las
garantías operativas específicas de las que depende la aplicación.

### Elige systemd cuando… {#pick-systemd-when}

Para despliegues gestionados con systemd, ten en cuenta el orden de los servicios, las credenciales,
los permisos y las políticas a nivel de host. La supervisión de aplicaciones y la gestión de servicios del sistema operativo
son responsabilidades separadas que pueden coexistir.

### Elige Docker Compose / k8s cuando… {#pick-docker-compose--k8s-when}

Para despliegues basados en contenedores, mantén explícitos los requisitos de red de contenedores, volúmenes
y orquestación. Verifica cómo interactúan el propietario de procesos de Omnitron y el orquestador de
contenedores durante el arranque, el reinicio y el apagado.

### Elige Omnitron cuando… {#pick-omnitron-when-3}

Evalúa Omnitron cuando las aplicaciones necesiten su registro, control de procesos,
inspección y API operativas. Ejecuta la ruta normal de despliegue y recuperación;
una llamada RPC directa exitosa por sí sola no valida la supervisión.

## Frente al típico «stack moderno de TypeScript» {#vs-the-typical-modern-typescript-stack}

Mapea cada responsabilidad de la aplicación de forma independiente:

| Responsabilidad | Paquete o integración propiedad de la aplicación |
| --- | --- |
| DI y ciclo de vida | Nexus y Titan |
| RPC de servicios | Netron |
| Estado de cliente React | `netron-react` |
| Componentes de interfaz de usuario | Prism |
| Integración de base de datos | `titan-database`, Kysely y Kysera |
| Verificación JWT/tokens de recursos | `titan-auth`; los flujos de inicio de sesión/sesión/OAuth requieren código de la aplicación |
| Infraestructura | Módulos seleccionados de Titan y sus adaptadores configurados |
| Operaciones de procesos | Demonio y clientes de Omnitron |

La composición de paquetes no conecta automáticamente la autenticación, la invalidación de caché,
los endpoints de salud ni los backends de telemetría externos. Revisa cada límite de integración
en el [mapa de módulos](./titan/modules/module-map.mdx).

## Compromisos reales {#honest-tradeoffs}

El uso de estos paquetes introduce contratos de los que la aplicación debe hacerse cargo: interfaces
de servicio, visibilidad de DI, comportamiento del transporte y limpieza del ciclo de vida. Pueden ser
necesarios adaptadores para bases de datos existentes, proveedores de notificaciones o destinos de telemetría.

Consulta las páginas de los módulos para ver el comportamiento implementado y las limitaciones conocidas. No existe
una garantía general de que cada opción declarada esté activa, de que cada backend sea durable
o de que cada decorador se conecte automáticamente. El rendimiento, el consumo de recursos y la idoneidad
para el despliegue requieren evidencia de la aplicación prevista.

## Véase también {#see-also}

- [Migración / desde NestJS](./titan/migrations/from-nestjs.md)
- [Migración / desde Express](./titan/migrations/from-express.md)
- [Migración / desde prom-client](./titan/migrations/from-prom-client.md)
- [Principios](./foundations/principles.md) — por qué este stack tiene esta forma
- [Arquitectura](./foundations/architecture.md) — la composición de capas
