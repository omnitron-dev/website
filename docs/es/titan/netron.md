---
sidebar_position: 1
id: "es/titan/netron"
slug: "/es/docs/titan/netron"
title: "RPC de Netron"
description: "Un plano RPC independiente del transporte: la misma superficie de servicio en HTTP, WebSocket, TCP y Unix."
locale: "es"
canonicalId: "titan/netron"
canonicalSha256: "927e8164ab2fcdba"
---

# RPC de Netron {#netron-rpc}

Netron es el plano RPC incluido con Titan. Hace una sola cosa: toma una
clase de TypeScript, expone sus métodos a través de la red y despacha las
llamadas entrantes de vuelta a esos métodos. El formato de transmisión es
msgpack binario; el contrato es la interfaz de TypeScript.

Esta página es el punto de entrada a Netron. Los detalles técnicos se encuentran en:

| Página                                            | Tema                                                                 |
| ------------------------------------------------- | -------------------------------------------------------------------- |
| [Servicios](./netron/services.md)                 | Definición de clases `@Service`, descriptores y pares                |
| [Transportes](./netron/transports.md)             | HTTP / WebSocket / TCP / Unix: cuándo elegir cada uno                |
| [Middleware](./netron/middleware.md)              | Envoltura por llamada (autenticación, límite de tasa, trazado)       |
| [Autenticación](./netron/authentication.md)       | Identidad, claims y políticas                                        |
| [Streaming](./netron/streaming.md)                | Métodos AsyncIterable y contrapresión                                |
| [Multibackend](./netron/multi-backend.md)         | Cliente → múltiples servidores, conmutación por error y balanceo de carga |
| [Serialización](./netron/serialization.md)        | Formato de transmisión, msgpack y códecs personalizados              |

## Recorrido breve {#the-short-tour}

Servidor: define el servicio y luego vincula un servidor de transporte en
la instancia de `Netron` en ejecución:

```typescript
import { Service, Public } from '@omnitron-dev/titan/decorators';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

@Service('users@1.0.0')
class UsersService {
  @Public() async findById(id: string): Promise<User | null> { /* … */ }
}

const app = await Application.create(AppModule);
app.netron!.registerTransport('http', () => new HttpTransport());
app.netron!.registerTransportServer('http', { name: 'api', options: { host: '127.0.0.1', port: 3000 } });
await app.start();
```

Cliente: conéctate para obtener un `RemotePeer` y luego resuelve un proxy tipado:

```typescript
const peer  = await app.netron!.connect('http://127.0.0.1:3000');
const users = await peer.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
```

Esa es la superficie principal de la API. El versionado, el enrutamiento,
la serialización, el mapeo de errores y la propagación de trazas ocurren
detrás de ella.

> El cliente en el navegador es un paquete independiente
> (`@omnitron-dev/netron-browser`) con su propia API de conexión; esta
> página cubre el entorno de ejecución del lado del servidor `@omnitron-dev/titan/netron`.

## Qué es Netron {#what-netron-is}

Algunas cosas específicas, cada una con un alcance deliberado:

- **Un sistema de descriptores de servicio.** `@Service` registra un contrato
  tipado; los clientes lo resuelven por nombre y versión.
- **Una abstracción de transporte.** Cuatro transportes integrados que
  comparten la misma superficie de servicio, con soporte extensible para
  transportes personalizados.
- **Un pipeline de middleware (transporte HTTP).** Envoltura por llamada
  para aspectos transversales: autenticación, limitación de tasa, trazado y
  registro. Los transportes persistentes (WS/TCP/Unix) aplican la
  autenticación en línea durante el despacho en lugar de hacerlo a través del pipeline.
- **Un marco de políticas de autorización.** La autenticación y la
  autorización son responsabilidades separadas, con políticas componibles
  mediante `BuiltInPolicies` (`requireRole`, `requireAnyRole`,
  `requirePermission`, …).
- **Un cliente multibackend.** Un solo cliente puede enrutar hacia múltiples
  servidores con conmutación por error consciente del estado de salud,
  disyuntores (circuit breakers) y reglas de enrutamiento por servicio.
- **Una primitiva de streaming.** `NetronReadableStream` /
  `NetronWritableStream` (Node Web Streams) transportan datos de larga
  duración sobre WebSocket / TCP / Unix. Un método generador `async *` se
  envuelve automáticamente en un flujo (stream) para quienes llaman de forma remota.

## Qué no es Netron {#what-netron-is-not}

- **No es una malla de servicios (service mesh).** El descubrimiento, mTLS y
  la gestión de tráfico a nivel de clúster están fuera de su alcance. Usa
  una malla real (Linkerd, Istio, Consul Connect) para eso.
- **No es una cola.** Las llamadas de Netron son de solicitud/respuesta; la
  respuesta puede ser un flujo. Para trabajo desacoplado, usa
  [`titan-events`](./modules/events) o
  [`titan-notifications`](./modules/notifications).
- **No es un lenguaje de esquemas.** La interfaz de TypeScript es el esquema.
  Sin archivos `.proto` ni YAML de OpenAPI.

## Características de rendimiento {#performance-characteristics}

Costo por llamada en una conexión ya preparada (HTTP/1.1, localhost,
sin middleware):

| Operación                            | Costo aproximado |
| ------------------------------------ | ---------------- |
| Codificación msgpack (carga pequeña) | 5–10 µs          |
| Búsqueda de descriptor de servicio   | <1 µs            |
| Validación (esquema típico)          | 1–5 µs           |
| Invocación de método (tu código)     | varía            |
| Decodificación msgpack               | 5–10 µs          |
| Encuadre HTTP (HTTP framing)         | 50–200 µs        |

Para un rendimiento sostenido, usa WebSocket (sin el costo de encuadre HTTP
por llamada) o TCP. Para clientes efímeros con tráfico en ráfagas, HTTP es
adecuado y funciona a través de cualquier proxy inverso.
