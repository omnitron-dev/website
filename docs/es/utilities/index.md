---
sidebar_position: 1
id: "es/utilities/index"
slug: "/es/docs/utilities"
title: "Resumen"
description: "Elige una utilidad para promesas, identificadores, eventos, datos binarios o una base de conocimiento con búsqueda."
locale: "es"
canonicalId: "utilities/index"
canonicalSha256: "ddee5bebb7502fc8"
---

# Utilidades {#utilities}

Estos paquetes se pueden instalar de forma individual y comparten la versión de lanzamiento de Omnitron. Elige el que mejor se adapte a tu aplicación.

| Tarea | Paquete | Qué ofrece |
| --- | --- | --- |
| Coordinar trabajo asíncrono | [Common](./common.md) | Ayudantes de promesas, concurrencia acotada, predicados de tipos y estructuras de datos |
| Generar un identificador seguro para URL | [Cuid](./cuid.md) | Identificadores de cadena resistentes a colisiones |
| Entregar un evento dentro de un proceso | [EventEmitter](./eventemitter.md) | Oyentes con modos paralelo, en serie y de reducción |
| Codificar un valor para almacenamiento o transporte | [MessagePack](./msgpack.md) | Serialización binaria con extensiones registradas para tipos adicionales |
| Indexar una base de código para búsquedas | [KB](./kb.md) | Extracción de código fuente, indexación y consultas |

## Dónde se utilizan {#where-theyre-used}

Titan Events utiliza EventEmitter para su bus de eventos. El serializador de paquetes de Netron utiliza MessagePack para RPC binario. La CLI de Omnitron expone la búsqueda e indexación de KB a los agentes mediante `omnitron kb mcp`.

## Uso independiente {#standalone-use}

Para serializar y deserializar un valor en un proyecto de Node.js, instala el códec e importa sus dos operaciones.

```bash
pnpm add @omnitron-dev/msgpack
```

```typescript
import { encode, decode } from '@omnitron-dev/msgpack';

const bytes = encode({ status: 'ready' });
const record = decode(bytes);
```

El gestor de paquetes instala las dependencias de tiempo de ejecución del códec, incluido Common. El [índice de paquetes](../reference/packages.md) enumera los demás paquetes de la plataforma y sus funciones.
