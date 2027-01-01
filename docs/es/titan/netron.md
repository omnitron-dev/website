---
sidebar_position: 1
id: "es/titan/netron"
slug: "/es/docs/titan/netron"
title: "RPC de Netron"
description: "Un plano RPC agnóstico al transporte: la misma superficie de servicios en HTTP, WebSocket, TCP y Unix."
locale: "es"
canonicalId: "titan/netron"
canonicalSha256: "2c1ba40b81d4213b"
---

# RPC de Netron {#netron-rpc}

Netron es el plano RPC que incluye Titan. Hace una sola cosa: tomar una clase de TypeScript, exponer sus métodos a través de la red y despachar las llamadas entrantes de vuelta a los métodos. El formato de red es binario con msgpack; el contrato es la interfaz de TypeScript.

Esta página es el punto de entrada a Netron. Los detalles de funcionamiento se encuentran en:

| Página                                            | Tema                                                   |
| ------------------------------------------------- | ------------------------------------------------------ |
| [Servicios](./netron/services.md)                 | Definición de clases `@Service`, descriptores y peers  |
| [Transportes](./netron/transports.md)             | HTTP / WebSocket / TCP / Unix: cuándo elegir cada uno  |
| [Middleware](./netron/middleware.md)              | Envoltura por llamada (autenticación, límite de tasa, trazado) |
| [Autenticación](./netron/authentication.md)       | Identidad, claims y políticas                          |
| [Streaming](./netron/streaming.md)                | Métodos AsyncIterable y contrapresión                  |
| [Multi-backend](./netron/multi-backend.md)        | Cliente → múltiples servidores, conmutación por error y balanceo de carga |
| [Serialización](./netron/serialization.md)        | Formato de red, msgpack y códecs personalizados        |

## Recorrido breve {#the-short-tour}

Servidor: define el servicio y luego enlaza un servidor de transporte en la instancia de `Netron` en ejecución:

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

Esa es la superficie principal de la API. El versionado, el enrutamiento, la serialización y el mapeo de errores ocurren por detrás (para la propagación de trazas distribuidas, conecta `@omnitron-dev/titan/tracing` explícitamente en el middleware y en los clientes que realizan llamadas salientes).

> El cliente para navegador es un paquete independiente
> (`@omnitron-dev/netron-browser`) con su propia API de conexión; esta
> página cubre el entorno de ejecución del lado del servidor `@omnitron-dev/titan/netron`.

## Qué es Netron {#what-netron-is}

Algunas capacidades específicas, cada una con un alcance deliberado:

- **Un sistema de descriptores de servicios.** `@Service` registra un contrato tipado; los clientes lo resuelven por nombre y versión.
- **Una abstracción de transporte.** Cuatro transportes integrados que comparten la misma superficie de servicios; extensibles para transportes personalizados.
- **Un pipeline de middleware (transporte HTTP).** Envoltura por llamada para aspectos transversales: autenticación, limitación de tasa, trazado y registro. Los transportes persistentes (WS/TCP/Unix) aplican la autenticación en línea durante el despacho en lugar de hacerlo mediante el pipeline.
- **Un marco de políticas de autenticación.** La autenticación y la autorización son responsabilidades separadas, con políticas componibles mediante `BuiltInPolicies` (`requireRole`, `requireAnyRole`, `requirePermission`, …).
- **Un cliente multi-backend.** Un único cliente puede enrutar hacia múltiples servidores con conmutación por error consciente del estado de salud, circuit breaking y reglas de enrutamiento por servicio.
- **Una primitiva de streaming.** `NetronReadableStream` / `NetronWritableStream` (streams de Node en modo objeto mediante `readable-stream`) transportan datos de larga duración sobre WebSocket / TCP / Unix. Un método generador `async *` se envuelve automáticamente en un stream para los clientes remotos.

## Qué no es Netron {#what-netron-is-not}

- **No es un service mesh.** El descubrimiento, el mTLS y el moldeado de tráfico a nivel de clúster están fuera de alcance. Utiliza un mesh real (Linkerd, Istio, Consul Connect) para eso.
- **No es una cola.** Las llamadas de Netron siguen el modelo solicitud/respuesta; la respuesta puede ser un stream. Para trabajo desacoplado, utiliza [`titan-events`](./modules/events) o [`titan-notifications`](./modules/notifications).
- **No es un lenguaje de esquemas.** La interfaz de TypeScript es el esquema. Sin archivos `.proto` ni YAML de OpenAPI.

## Características de rendimiento {#performance-characteristics}

Costo por llamada en una conexión ya calentada (HTTP/1.1, localhost, sin middleware):

| Operación                              | Costo aproximado  |
| -------------------------------------- | ----------------- |
| Codificación msgpack (payload pequeño) | 5–10 µs           |
| Búsqueda de descriptor de servicio     | <1 µs             |
| Validación (esquema típico)            | 1–5 µs            |
| Invocación del método (tu código)      | variable          |
| Decodificación msgpack                 | 5–10 µs           |
| Enmarcado HTTP                         | 50–200 µs         |

Para un rendimiento sostenido, utiliza WebSocket (sin costo de enmarcado HTTP por llamada) o TCP. Para clientes de vida corta con tráfico en ráfagas, HTTP funciona bien y atraviesa cualquier proxy inverso.
