---
sidebar_position: 1
id: "es/titan/netron"
slug: "/es/docs/titan/netron"
title: "RPC de Netron"
description: "Un plano RPC independiente del transporte: la misma superficie de servicio en HTTP, WebSocket, TCP y Unix."
locale: "es"
canonicalId: "titan/netron"
canonicalSha256: "e7f0a9b5c103a74f"
---

# RPC de Netron {#netron-rpc}

Netron es el plano RPC que incluye Titan. Hace una sola cosa: toma una
clase de TypeScript, expone sus métodos a través de la red y despacha las
llamadas entrantes de vuelta a los métodos. Los transportes persistentes
orientados a paquetes (WebSocket, TCP, Unix) usan msgpack binario mientras
que HTTP usa JSON; el contrato es la interfaz de TypeScript.

Esta página es el punto de entrada de Netron. La mecánica se detalla en:

| Página                                            | Tema                                                                 |
| ------------------------------------------------- | -------------------------------------------------------------------- |
| [Servicios](./netron/services.md)                 | Definición de clases `@Service`, descriptores, pares                 |
| [Transportes](./netron/transports.md)             | HTTP / WebSocket / TCP / Unix — cuándo elegir cada uno               |
| [Middleware](./netron/middleware.md)              | Envoltura por llamada (autenticación, limitación de tasa, trazado)   |
| [Autenticación](./netron/authentication.md)       | Identidad, reclamos, políticas                                       |
| [Streaming](./netron/streaming.md)                | Métodos `AsyncIterable`, contrapresión                               |
| [Multi-backend](./netron/multi-backend.md)        | Cliente → múltiples servidores, conmutación por error, balanceo de carga |
| [Serialización](./netron/serialization.md)        | Formato de red, msgpack, códecs personalizados                       |

## Recorrido rápido {#the-short-tour}

Servidor: define el servicio y luego vincula un servidor de transporte en la
instancia en ejecución de `Netron`:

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

Esa es la superficie principal de la API. El versionado, el enrutamiento, la
serialización y el mapeo de errores ocurren detrás de ella (para la propagación
de trazas distribuidas, conecta `@omnitron-dev/titan/tracing` explícitamente en
el middleware y en los llamadores salientes).

> El cliente para navegador es un paquete independiente
> (`@omnitron-dev/netron-browser`) con su propia API de conexión; esta
> página cubre el entorno de ejecución del lado del servidor
> `@omnitron-dev/titan/netron`.

## Qué es Netron {#what-netron-is}

Algunas cosas específicas, cada una con un alcance deliberado:

- **Un sistema de descriptores de servicio.** `@Service` registra un contrato
  tipado; los clientes lo resuelven por nombre y versión.
- **Una abstracción de transporte.** Cuatro transportes integrados que comparten
  la misma superficie de servicio; extensible para transportes personalizados.
- **Una canalización de middleware (transporte HTTP).** Envoltura por llamada
  para aspectos transversales: autenticación, limitación de tasa, trazado,
  registro. Los transportes persistentes (WS/TCP/Unix) aplican la
  autenticación en línea durante el despacho en lugar de hacerlo a través de
  la canalización.
- **Un marco de políticas de autenticación.** La autenticación y la
  autorización son responsabilidades separadas con políticas componibles
  mediante `BuiltInPolicies` (`requireRole`, `requireAnyRole`,
  `requirePermission`, …).
- **Un cliente multi-backend.** Un único cliente puede enrutar hacia múltiples
  servidores con conmutación por error basada en salud, disyuntores (circuit
  breaking) y reglas de enrutamiento por servicio.
- **Una primitiva de streaming.** `NetronReadableStream` /
  `NetronWritableStream` (flujos de Node en modo objeto mediante
  `readable-stream`) transportan datos de larga duración sobre WebSocket / TCP /
  Unix. Un método generador `async *` se envuelve automáticamente en un flujo
  para los llamadores remotos.

## Qué no es Netron {#what-netron-is-not}

- **No es una malla de servicios.** El descubrimiento, mTLS y la gestión de
  tráfico a nivel de clúster están fuera de alcance. Usa una malla real
  (Linkerd, Istio, Consul Connect) para eso.
- **No es una cola.** Las llamadas de Netron son de solicitud/respuesta; la
  respuesta puede ser un flujo. Para trabajo desacoplado, usa
  [`titan-events`](./modules/events) o
  [`titan-notifications`](./modules/notifications).
- **No es un lenguaje de esquemas.** La interfaz de TypeScript es el esquema.
  Sin archivos `.proto` ni YAML de OpenAPI.

## Características de rendimiento {#performance-characteristics}

Costo por llamada en una conexión ya inicializada (HTTP/1.1 con JSON,
localhost, sin middleware; la codificación/decodificación binaria con msgpack
en WebSocket/TCP/Unix es de ~5–10 µs):

| Operación                               | Costo aproximado |
| --------------------------------------- | ---------------- |
| Codificación JSON (carga útil pequeña)  | 5–15 µs          |
| Búsqueda de descriptor de servicio      | <1 µs            |
| Validación (esquema típico)             | 1–5 µs           |
| Invocación del método (tu código)       | varía            |
| Decodificación JSON                     | 5–15 µs          |
| Entramado HTTP                          | 50–200 µs        |

Para un rendimiento sostenido, usa WebSocket (sin costo de entramado HTTP por
llamada) o TCP. Para clientes efímeros con tráfico en ráfagas, HTTP funciona
bien y atraviesa cualquier proxy inverso.
