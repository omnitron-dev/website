---
sidebar_position: 1
id: "es/titan/netron"
slug: "/es/docs/titan/netron"
title: "RPC de Netron"
description: "Un plano RPC independiente del transporte: la misma superficie de servicio a través de HTTP, WebSocket, TCP y Unix."
locale: "es"
canonicalId: "titan/netron"
canonicalSha256: "c5e69ee0023764c0"
---

# RPC de Netron {#netron-rpc}

Netron es el plano RPC que incluye Titan. Hace una sola cosa: tomar una clase de TypeScript, exponer sus métodos a través de la red y despachar las llamadas entrantes de vuelta a esos métodos. El formato de transmisión es msgpack binario; el contrato es la interfaz de TypeScript.

Esta página es el punto de entrada de Netron. Los detalles de funcionamiento se encuentran en:

| Página                                            | Tema                                                   |
| ------------------------------------------------- | ------------------------------------------------------ |
| [Servicios](./netron/services.md)                 | Definición de clases `@Service`, descriptores y pares  |
| [Transportes](./netron/transports.md)             | HTTP / WebSocket / TCP / Unix — cuándo elegir cada uno |
| [Middleware](./netron/middleware.md)              | Envoltorio por llamada (autenticación, límite de tasa, trazado) |
| [Autenticación](./netron/authentication.md)       | Identidad, *claims*, políticas                         |
| [Streaming](./netron/streaming.md)                | Métodos `AsyncIterable`, contrapresión                 |
| [Multi-backend](./netron/multi-backend.md)        | Cliente → múltiples servidores, conmutación por error, balanceo de carga |
| [Serialización](./netron/serialization.md)        | Formato de transmisión, msgpack, códecs personalizados |

## Recorrido breve {#the-short-tour}

Servidor — define el servicio y luego vincula un servidor de transporte en la instancia de `Netron` en ejecución:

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

Cliente — conéctate para obtener un `RemotePeer` y luego resuelve un proxy tipado:

```typescript
const peer  = await app.netron!.connect('http://127.0.0.1:3000');
const users = await peer.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
```

Esa es la superficie principal de la API. El versionado, el enrutamiento, la serialización, el mapeo de errores y la propagación de trazas ocurren por detrás.

> El cliente en el navegador es un paquete independiente
> (`@omnitron-dev/netron-browser`) con su propia API de conexión; esta
> página cubre el entorno de ejecución del lado del servidor `@omnitron-dev/titan/netron`.

## Qué es Netron {#what-netron-is}

Un conjunto concreto de capacidades, cada una con un alcance deliberado:

- **Un sistema de descriptores de servicio.** `@Service` registra un contrato
  tipado; los clientes lo resuelven por nombre y versión.
- **Una abstracción de transporte.** Cuatro transportes integrados que comparten
  la misma superficie de servicio; extensible para transportes personalizados.
- **Una canalización de middleware (transporte HTTP).** Envoltorio por llamada para
  aspectos transversales: autenticación, limitación de tasa, trazado y registro. Los
  transportes persistentes (WS/TCP/Unix) aplican la autenticación en línea durante el despacho
  en lugar de hacerlo a través de la canalización.
- **Un marco de políticas de autenticación.** La autenticación y la autorización son
  responsabilidades separadas con políticas componibles mediante `BuiltInPolicies`
  (`requireRole`, `requireAnyRole`, `requirePermission`, …).
- **Un cliente multi-backend.** Un único cliente puede enrutar hacia múltiples servidores
  con conmutación por error basada en estado de salud, disyuntores (*circuit breaking*) y
  reglas de enrutamiento por servicio.
- **Una primitiva de streaming.** `NetronReadableStream` /
  `NetronWritableStream` (streams de Node en modo objeto mediante `readable-stream`) transportan
  datos de larga duración sobre WebSocket / TCP / Unix. Un método generador `async *` se
  envuelve automáticamente en un stream para los llamadores remotos.

## Qué no es Netron {#what-netron-is-not}

- **No es una malla de servicios (*service mesh*).** El descubrimiento, mTLS y el control de tráfico
  a escala de clúster quedan fuera de alcance. Usa una malla real (Linkerd, Istio,
  Consul Connect) para ello.
- **No es una cola.** Las llamadas de Netron son de solicitud/respuesta; la respuesta
  puede ser un stream. Para trabajo desacoplado, usa
  [`titan-events`](./modules/events) o
  [`titan-notifications`](./modules/notifications).
- **No es un lenguaje de esquemas.** La interfaz de TypeScript es el esquema.
  Sin archivos `.proto`, sin OpenAPI YAML.

## Características de rendimiento {#performance-characteristics}

Costo por llamada en una conexión ya inicializada (HTTP/1.1, localhost,
sin middleware):

| Operación                                  | Costo aproximado  |
| ------------------------------------------ | ----------------- |
| Codificación msgpack (carga útil pequeña)  | 5–10 µs           |
| Búsqueda de descriptor de servicio         | <1 µs             |
| Validación (esquema típico)                | 1–5 µs            |
| Invocación de método (tu código)           | variable          |
| Decodificación msgpack                     | 5–10 µs           |
| Entramado HTTP (*framing*)                 | 50–200 µs         |

Para rendimiento sostenido, usa WebSocket (sin costo de entramado HTTP por
llamada) o TCP. Para clientes efímeros con ráfagas de tráfico, HTTP es adecuado y funciona
a través de cualquier proxy inverso.
