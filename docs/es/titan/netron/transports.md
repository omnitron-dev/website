---
sidebar_position: 2
id: "es/titan/netron/transports"
slug: "/es/docs/titan/netron/transports"
title: "Transportes"
description: "HTTP, WebSocket, TCP, Unix: cómo elegir y cómo configurar."
locale: "es"
canonicalId: "titan/netron/transports"
canonicalSha256: "7fab247f93d7e835"
---

# Transportes {#transports}

Un transporte es el protocolo de red que habla Netron. Hay cuatro integrados;
cada uno es opcional. Se puede acceder a la misma clase `@Service` a través de
cualquier transporte que enlaces, con la misma convención de llamada y la misma
pila de middleware.

## Los cuatro transportes {#the-four-transports}

| Transporte | Ideal para                                                | Latencia   | Rendimiento | Streaming |
| ---------- | --------------------------------------------------------- | ---------- | ----------- | --------- |
| HTTP       | Navegadores, integraciones REST, entornos con proxy inverso | Media      | Bajo–medio  | No        |
| WebSocket  | Suscripciones en navegador, sesiones persistentes de cliente | Baja       | Alto        | Sí        |
| TCP        | Comunicación entre servicios dentro de un clúster         | La más baja | El más alto | Sí        |
| Unix       | Sidecars, CLI ↔ daemon, IPC local de baja sobrecarga      | La más baja | El más alto | Sí        |

## Configuración de transportes {#configuring-transports}

Registra los transportes en la instancia `Netron` de la aplicación **antes
del arranque**. `registerTransportServer` guarda una configuración de servidor;
`app.start()` inicia los listeners registrados:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
// WebSocket / TCP / Unix transports auto-register in Node (and are also
// directly importable from `@omnitron-dev/titan/netron/transport/websocket`,
// `/transport/tcp`, and `/transport/unix`). HTTP must be registered explicitly.

const app = await Application.create(AppModule);
const netron = app.netron!;

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http',      { name: 'api',  options: { port: 3000 } });
netron.registerTransportServer('websocket', { name: 'ws',   options: { port: 3001 } });
netron.registerTransportServer('tcp',       { name: 'tcp',  options: { port: 4001 } });
netron.registerTransportServer('unix',      { name: 'sock', options: { path: '/tmp/myapp.sock' } });
await app.start();
```

`registerTransportServer(name, { name, options })` recibe una clave de transporte,
una etiqueta de servidor y un objeto `options` (`{ host?, port?, path?, … }`).
Solo se enlazan los transportes que inicias. Un servicio publicado sin restricciones
es accesible a través de cada transporte enlazado. Restringe su superficie remota en la
declaración del servicio o de un miembro:

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

La superficie efectiva es la intersección de las restricciones del servicio y del miembro.
Omitir `transports` no añade ninguna restricción; `[]` deniega todos los transportes remotos.
`ws` se normaliza a `websocket`. Los transportes personalizados usan el `name` de su
implementación, no la etiqueta de un listener. Las declaraciones inválidas fallan durante la publicación.
Las restricciones no inician listeners ni reemplazan la autenticación y los permisos.

El servidor determina el transporte de entrada. Un encabezado de solicitud o un argumento RPC
no puede seleccionar otra identidad de transporte. Las llamadas y lotes HTTP, las llamadas a
métodos persistentes y las operaciones de propiedades aplican todos el mismo límite. El descubrimiento,
OpenAPI y las interfaces de servicios anidados devueltas muestran la superficie correspondiente;
llamar a un nombre de servicio conocido o a un ID de definición no lo elude. Las llamadas
en proceso de confianza siguen siendo operaciones locales.

Si el descubrimiento de interfaz es denegado por una restricción de transporte, el cliente recibe
la misma respuesta de servicio no encontrado que para un servicio desconocido. El servidor registra
una advertencia con el servicio solicitado, el ID del par y el transporte de entrada real, para que
los operadores puedan distinguir una ruta denegada de una publicación ausente sin
revelar un servicio privado al invocador.

Las definiciones reenviadas llevan restricciones de transporte opcionales. Un gateway no puede
ampliarlas; las definiciones de publicadores anteriores sin estos campos permanecen
sin restricciones por transporte. El reenvío remoto también requiere una
[ACL del gateway](./authentication.md#forwarding-through-a-gateway) explícita.

## Cuándo elegir cada uno {#when-to-choose-what}

### HTTP {#http}

Elige HTTP cuando:

- Los navegadores llamen directamente a tu servicio. (Usa WebSocket solo si
  necesitas streaming o sesiones de larga duración).
- Haya un proxy inverso entre el cliente y el servidor (NGINX, Cloud Load
  Balancer, K8s Ingress). HTTP/1.1 los atraviesa sin configuración
  especial.
- Quieras endpoints depurables con curl.

Costo: sobrecarga de entramado HTTP por llamada (~50–200 µs). Despreciable para
tráfico impulsado por humanos; significativa para rutas críticas entre servicios. En Node.js,
`HttpNativeServer` escribe respuestas HTTP `200` `application/json` pequeñas de `/netron/invoke`
(`<= 4096` caracteres, sin `content-encoding`) directamente en
`ServerResponse` con drenado de contrapresión en lugar de envolverlas en un
`ReadableStream` web.

### WebSocket {#websocket}

Elige WebSocket cuando:

- Necesites envío desde el servidor (suscripciones, eventos de larga duración).
- Necesites sesiones persistentes (configuración de autenticación una vez por conexión,
  reutilizada entre muchas llamadas).
- Quieras baja sobrecarga por llamada desde un navegador.

Costo: estado de conexión en el servidor. WebSocket tiene estado; aplica un
límite de conexiones por pod.

### TCP {#tcp}

Elige TCP cuando:

- Se comuniquen servidores entre sí dentro de un clúster, detrás de una red privada.
- Necesites la menor latencia posible.
- No necesites un proxy inverso (TCP no atraviesa la mayoría de los proxies
  solo HTTP).

Costo: una conexión TCP persistente por cada par de nodos. Las llamadas RPC se multiplexan en
esa conexión; no se requiere un pool de conexiones adicional.

### Sockets Unix {#unix-sockets}

Elige Unix cuando:

- Dos procesos en el mismo host necesiten comunicarse (patrón sidecar,
  CLI ↔ daemon).
- Quieras control de acceso a nivel de sistema operativo mediante permisos del sistema de archivos.
- Quieras cero sobrecarga de TCP/TLS.

Limitación: solo en el mismo host. La CLI de Omnitron usa sockets Unix para
hablar con supervisores locales.

## Opciones de transporte comunes {#transport-options--common}

Todos los transportes extienden una base compartida `TransportOptions`
(`netron/transport/types.ts`). Los campos más utilizados:

| Opción              | Valor por defecto      | Efecto                                          |
| ------------------- | ---------------------- | ----------------------------------------------- |
| `port` / `path`     | —                      | Dónde escuchar (se define en las `options` del servidor) |
| `host`              | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP) | Interfaz a enlazar             |
| `maxPacketSize`     | `16 * 1024 * 1024` (16 MiB) | Tope estricto para un paquete entrante, verificado antes de decodificar |
| `connectTimeout`    | `10_000`               | Plazo límite para establecer el transporte y el saludo entre pares, en cliente y servidor |
| `requestTimeout`    | `5_000` (base); `30_000` en `HttpNativeServer` (`0` lo desactiva) | Tiempo de espera por solicitud |
| `streamTimeout`     | `30_000`               | Tiempo de espera de flujo inactivo              |
| `keepAlive`         | `{ enabled?, interval?, timeout? }` | Objeto de configuración de keepalive |
| `compression`       | `false`                | Habilita la compresión de mensajes              |

Las opciones específicas de cada transporte se superponen encima:

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`,
  `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (desactiva Nagle), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (p. ej. `'10mb'`),
  `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`,
  `pathPrefix`.

**No** existen opciones unificadas `maxPayloadBytes` / `keepAliveMs` /
`connectionTimeoutMs`; esos nombres no existen, usa los nombres reales
anteriores.

## Compartir un presupuesto de solicitudes entre HTTP y WebSocket {#share-a-request-budget-across-http-and-websocket}

Crea un limitador por proceso y pasa el mismo objeto a los listeners que atienden a los mismos clientes. Una clave de cliente tiene una única ventana fija entre ambos transportes. El limitador también tiene una ventana fija para todos los clientes. Cada ventana comienza con su primera solicitud aceptada y se reinicia después de `windowMs`.

```typescript
import { TransportRequestLimiter } from '@omnitron-dev/titan/netron';

const requestLimiter = new TransportRequestLimiter({
  enabled: true, windowMs: 60_000, maxRequests: 300, globalMaxRequests: 2_000,
});
netron.registerTransportServer('http', {
  name: 'api', options: { host: '127.0.0.1', port: 8010, requestLimiter },
});
netron.registerTransportServer('websocket', {
  name: 'events', options: { host: '127.0.0.1', port: 8011, requestLimiter },
});
```

HTTP reserva una unidad antes de leer el cuerpo. Un lote de N llamadas requiere otras N−1 unidades antes de que se ejecute el primer manejador. Si el lote supera el saldo restante, la solicitud de entrada sigue contando y no se ejecuta ningún manejador. Abrir un WebSocket e iniciar una llamada o tarea consumen una unidad cada uno. Las respuestas a solicitudes que ya están en curso pueden completarse cuando la ventana está llena.

La clave predeterminada es la dirección del socket remoto. Habilita `trustProxy` solo en un listener accesible exclusivamente a través de un proxy de confianza que sobrescriba los encabezados de reenvío en solicitudes ordinarias y actualizaciones de protocolo. Una solicitud HTTP o actualización agotada recibe `429` y `Retry-After` en segundos (que `HttpClient` analiza en `retryAfterMs` sin emitir un segundo envío; la política predeterminada compartida de `RetryManager` requiere `idempotent: true` antes de reintentar automáticamente HTTP `429`, porque un manejador puede devolver `429` después de confirmar una escritura). Cuando tanto la ventana por cliente como la ventana global se agotan simultáneamente, el limitador cuenta el rechazo una vez bajo `clientRefusals` sin consumir ninguno de los presupuestos, informa `limit: maxRequests` y calcula `resetAt = Math.max(client.resetAt, global.resetAt)` para que `retryAfter` cubra ambas ventanas.

Llama a `requestLimiter.getStats()` para inspeccionar los totales de admisión en vivo bajo `totals`: `{ admitted, refunded, clientRefusals, globalRefusals }` (que cuentan las unidades de costo admitidas/reembolsadas y los rechazos desde la creación o el último `destroy()`, el cual reinicia los cuatro contadores a `0`). En un WebSocket establecido, el invocador recibe un error de límite de tasa de Netron. Un flujo que no puede entregar su siguiente trama, o un par que sigue enviando mientras su rechazo aún está pendiente, se cierra con el código WebSocket 1013. Gestiona ese cierre con un retroceso de reconexión acotado. Una clave en el campo opcional `whitelist` omite ambos límites. Los procesos daemon separados mantienen ventanas independientes. La autorización de métodos se sigue aplicando después de la admisión del transporte.

## Límites de conexión y ciclo de vida {#connection-limits-and-lifecycle}

`Netron` aplica `maxTotalConnections` (por defecto **100**) y
`maxConnectionsPerPeer` (por defecto **10**) mediante un único gestor de conexiones. Los saludos
entrantes pendientes ocupan capacidad. Los identificadores de pares HTTP salientes también cuentan;
las solicitudes HTTP entrantes usan los límites de su middleware de transporte. Configura los límites
a partir de la concurrencia pico medida antes de actualizar desde una compilación anterior en la que estos
ajustes solo emitían una advertencia.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` informa las conexiones reales, los conteos por par
y los totales de bytes de transporte. Los espacios se liberan al desconectar, al rechazar un handshake
y al apagar, incluidos los clientes que nunca inician un servidor de escucha.

Un ID de par es una identidad de enrutamiento, **no autenticación**. Los saludos entrantes no pueden
reemplazar una identidad ya conectada. Usa una instancia `Netron` separada para cada
entidad autenticada concurrente; desconecta la conexión anterior antes de reutilizar
su identidad en el mismo servidor. Los ID están limitados a 256 caracteres sin
espacios en blanco ni caracteres de control. Un saludo debe caber en 4096 bytes y completarse dentro de
`connectTimeout`.

Netron gestiona la reconexión junto con el handshake entre pares. La reconexión del transporte en bruto
está deshabilitada para los sockets que posee, lo que evita bucles de recuperación en conflicto. Detener
Netron cancela los handshakes y reconexiones pendientes; los resultados tardíos se cierran.

El arranque tiene éxito solo cuando cada transporte de servidor configurado está disponible y se ha
iniciado. Si algún listener falla, Netron espera a que las demás fábricas finalicen y
luego cierra todos los listeners y conexiones creados mediante la misma ruta de limpieza
que `stop()`. Una fábrica tardía no puede dejar un socket abierto tras un arranque fallido.
La disponibilidad de WebSocket espera al listener nativo, incluida la resolución de host y
un servidor HTTP externo. Los errores de enlace rechazan el arranque en lugar de devolver un
adaptador listo. El puerto `0`, en las opciones o en una dirección `ws://host:0`, solicita al SO un puerto
libre; nunca selecciona el puerto predeterminado del protocolo.
Un `stop()` concurrente se une a ese ciclo de vida; un nuevo `start()` o `connect()` es rechazado
mientras la limpieza está en ejecución. La configuración permanece disponible para un reintento.

Un fallo de cierre se informa en lugar de tratarse como una detención limpia. Los demás recursos
se siguen liberando; los listeners fallidos permanecen registrados para que `stop()` pueda reintentar.
`start()` no puede declarar disponibilidad sobre un listener dejado por una limpieza incompleta.
Inspecciona el error de arranque original y cualquier error de limpieza antes de reintentar.

Las conexiones RPC persistentes permanecen asignadas hasta la desconexión. El tamaño del pool, la limpieza por inactividad
y las opciones de latido del pool se aplican a las conexiones de repuesto sin asignar gestionadas directamente
mediante `connectionManager`; no crean sockets RPC adicionales ni expulsan
a un par persistente que de otro modo estaría inactivo. El keepalive del transporte gestiona su estado activo.

## TLS {#tls}

Los transportes de Netron actualmente no exponen una opción TLS/`tls`
integrada. Termina TLS en el balanceador de carga, ingress o proxy inverso
delante del proceso: HTTP y WebSocket los atraviesan sin problemas.
Para TCP entre hosts, ejecútalo sobre una red privada o un túnel.

Los sockets Unix no necesitan cifrado de transporte; su control de acceso son
los permisos del sistema de archivos.

## Mismo servicio, múltiples transportes: ¿qué cambia? {#same-service-multiple-transports--what-changes}

Nada en el código del servicio. La misma lógica de despacho, la misma pila de
middleware y el mismo mapeo de errores. El transporte es invisible para el
cuerpo del método.

Algunas diferencias del lado del cliente:

- **Navegador** solo puede usar HTTP y WebSocket.
- **Métodos de streaming** (que devuelven `AsyncIterable<T>`) requieren WS, TCP
  o Unix — HTTP no admite streaming.
- **El estado de conexión WS** persiste entre llamadas. La credencial inicial
  se revalida antes de cada invocación; la revocación y los cambios de rol no
  quedan congelados en el momento de la conexión. HTTP autentica por solicitud.

## El registro de transportes {#the-transport-registry}

Los transportes son intercambiables. **Cada instancia de `Netron` posee su
propio registro** (`new TransportRegistry()` en el constructor), el cual
registra automáticamente `tcp`, `ws`/`websocket` y `unix`. Agrega el tuyo
implementando la interfaz de transporte y registrándolo **en la instancia**:

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
// ITransport ships from the http entry point — that is currently its only
// public path, though the interface itself is transport-agnostic.
import type {
  ITransport, ITransportConnection, ITransportServer,
  TransportOptions, TransportAddress,
} from '@omnitron-dev/titan/netron/transport/http';

class QuicTransport implements ITransport {
  readonly name = 'quic';
  readonly capabilities = {
    streaming: true, bidirectional: true, binary: true,
    reconnection: true, multiplexing: true, server: true,
  };

  async connect(address: string, options?: TransportOptions): Promise<ITransportConnection> {
    throw new Error('not implemented');
  }
  async createServer(options?: TransportOptions): Promise<ITransportServer> {
    throw new Error('not implemented');
  }
  isValidAddress(address: string) { return address.startsWith('quic://'); }
  parseAddress(address: string): TransportAddress {
    return { protocol: 'quic', host: 'localhost', port: 4433 };
  }
}

// registerTransport takes a *factory*, not the class itself.
netron.registerTransport('quic', () => new QuicTransport());
netron.registerTransportServer('quic', { name: 'quic', options: { port: 4433 } });
```

`registerTransportServer` lanza `NotFound` a menos que el nombre se haya
registrado primero, por lo que el orden de ambas llamadas importa.

Registra transportes personalizados en cada instancia de Netron que los sirva. La instancia es propietaria de su registro de transportes.

## Disponibilidad de transportes entre entornos de ejecución {#cross-runtime-transport-availability}

| Entorno de ejecución | HTTP | WebSocket | TCP | Unix |
| -------------------- | ---- | --------- | --- | ---- |
| Node                 | ✓    | ✓         | ✓   | ✓    |
| Bun                  | ✓    | ✓         | ✓   | ✓    |
| Deno                 | ✓    | ✓         | ✓   | ✓    |
| Navegador            | ✓    | ✓         | —   | —    |

Una instancia nueva de `Netron` ya incluye `tcp`, `ws`/`websocket` y `unix`.
**HTTP nunca se registra automáticamente** — regístralo en la instancia antes
de iniciar un servidor HTTP:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

Para navegadores, usa [el cliente de navegador de Netron](../../frontend/netron/browser.md).

## Fallos HTTP y plazos límite {#http-failures-and-deadlines}

Titan y el cliente de navegador decodifican los errores HTTP mediante el mismo
contrato `netron-protocol`. Los códigos numéricos, de cadena decimal y
simbólicos compartidos conservan su categoría en las rutas de par, de conexión
directa y de sugerencias por solicitud. Los símbolos de aplicación desconocidos
permanecen en `details.errorCode`, con el estado de fallo HTTP como categoría.
Los encabezados de solicitud, correlación y traza sobreviven a la decodificación.
Un rechazo 401/403 no debe convertirse en un error interno ni en una caída
reintentable.

Un plazo límite de solicitud cubre tanto los encabezados de respuesta como el
consumo del cuerpo. Cada solicitud concurrente tiene su propio controlador de
cancelación; cerrar la conexión cancela todas las solicitudes pendientes. Una
solicitud válida enviada mediante `connection.send()` propaga los fallos de
transporte y los rechazos remotos a su llamador. Un tiempo de espera agotado
significa que no se recibió confirmación, no que una mutación remota se haya
deshecho.

## Antipatrones {#anti-patterns}

- **Vincular los cuatro transportes por defecto.** Cada transporte abierto es
  un puerto y una superficie de ataque. Vincula solo lo necesario.
- **HTTP para rutas críticas de servicio a servicio.** El costo de entramado
  por llamada domina. Usa TCP o WS dentro del clúster.
- **WebSocket para clientes de corta duración.** Un cliente efímero que se
  conecta, realiza una llamada y se desconecta paga el costo de establecimiento
  de la conexión una y otra vez. HTTP es más simple.
- **Dejar el límite de paquete en el valor predeterminado de 16 MiB.** Reduce
  `maxPacketSize` (y `maxRequestSize` en HTTP) a lo que tu contrato realmente
  necesita — protege contra una amplificación accidental de memoria en
  transportes con pares no confiables.
