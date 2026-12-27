---
sidebar_position: 1
id: "es/intro"
slug: "/es/docs/intro"
title: "Introducción"
description: "Elige un tutorial, inspecciona un nodo en ejecución, sigue un despliegue o encuentra una API pública."
locale: "es"
canonicalId: "intro"
canonicalSha256: "d2e2f69bd6d8d16b"
---

# Comienza con Omnitron {#get-started-with-omnitron}

Crea un servicio en TypeScript, conecta un cliente o ejecuta servicios en tus propias máquinas. Comienza con la [guía de inicio rápido](./getting-started/quickstart.md) para ver cómo un cliente llama a `signals.read()` por HTTP. Ejecuta el ejemplo en tu propia máquina con Node.js y npm. No se requiere cuenta, base de datos, Docker ni daemon.

## Elige un punto de partida {#choose-a-starting-point}

| Quiero… | Empieza aquí | Comprueba el resultado |
| --- | --- | --- |
| Instalar un paquete | [Registro de paquetes](./getting-started/package-registry.md) | Lee una versión específica de Titan sin iniciar sesión |
| Aprender construyendo | [Tutorial de aplicación](./tutorial/index.md) | Llama a un servicio desde un cliente React |
| Comprobar un nodo en ejecución | [Estado de la CLI](./omnitron/cli.md#check-a-running-node) | Haz coincidir el propietario, la compilación y los procesos secundarios |
| Investigar un único stack | [Crear un comando de solo lectura](./omnitron/cli.md#inspect-one-stack) | Compara el estado de salud de la aplicación con la disponibilidad de la infraestructura |
| Seguir una versión | [Comprobaciones de despliegue](./omnitron/cli.md#trace-a-deployment) | Verifica la versión seleccionada y cada generación en ejecución |
| Encontrar un paquete o símbolo | [Índice de API](./reference/api-index.mdx) | Compara la ruta de importación y el código fuente con tu compilación |
| Decidir dónde ejecutar el sistema | [Privacidad y propiedad](./foundations/privacy.md) | Identifica cada almacén de datos y conexión externa |

## El stack {#the-stack}

[Titan](./titan/overview.md) ejecuta tu servicio. [Netron](./titan/netron.md) lo conecta a un cliente de navegador por HTTP o WebSocket. [Prism](./frontend/prism/index.md) proporciona componentes de React. [Lumen](./lumen/overview.md) publica la documentación.

El [supervisor de Omnitron](./omnitron/overview.md) es opcional. Gestiona procesos e infraestructura mediante la CLI y Console. [Explora un nodo](./omnitron/architecture.md) para rastrear un comando a través del backend, el propietario y el guardián.

## Contratos a través de la red {#contracts-across-the-wire}

Compartir un tipo de TypeScript detecta errores cuando ambos lados se compilan contra el mismo contrato. En tiempo de ejecución, [valida las entradas](./titan/validation/overview.md), [autentica a los llamadores](./titan/netron/authentication.md) y [versiona los servicios](./titan/netron/services.md) que se despliegan de forma independiente.

## Añade capacidades de forma deliberada {#add-capabilities-deliberately}

Elige la siguiente tarea en el [mapa para desarrolladores](./getting-started/developer-map.md). Empareja cada guía con una comprobación concreta. Para los requisitos del ciclo de vida y la configuración de paquetes individuales, usa el [mapa de módulos de Titan](./titan/modules/module-map.mdx).

## Lee el estado de implementación antes de adoptar un diseño {#read-implementation-status-before-adopting-a-design}

Un **Design RFC** describe una propuesta. Por ejemplo, el [diseño de autorización](./auth/index.md) cubre más que los [roles de operador](./omnitron/auth-rbac.md) del supervisor. Consulta la [compatibilidad](./reference/compatibility.md) y las [notas de la versión](./community/changelog.md) para la versión que ejecutas.

## Trabajar desde el código fuente {#work-from-source}

La [plataforma](https://github.com/omnitron-dev/omni) y la [documentación](https://github.com/omnitron-dev/website) tienen repositorios independientes. La [guía de contribución](./community/contributing.md) explica cómo verificar ambos.
