---
sidebar_position: 2
id: "es/titan/netron/transports"
slug: "/es/docs/titan/netron/transports"
title: "Transportes"
description: "HTTP, WebSocket, TCP, Unix — cómo elegir y cómo configurar."
locale: "es"
canonicalId: "titan/netron/transports"
canonicalSha256: "98f84a6370ebdf1d"
---

# Transportes {#transports}

Un transporte es el protocolo de red que habla Netron. Cuatro vienen integrados;
cada uno es opcional. La misma clase `@Service` es accesible a través de cualquier
transporte que enlaces, con la misma convención de llamada y la misma
pila de middleware.

## Los cuatro transportes {#the-four-transports}

| Transporte | Ideal para                                                  | Latencia    | Rendimiento | Streaming |
| ---------- | ----------------------------------------------------------- | ----------- | ----------- | --------- |
| HTTP       | Navegadores, integraciones REST, entornos con proxy inverso | Media       | Bajo–medio  | No        |
| WebSocket  | Suscripciones en navegador, sesiones de cliente persistentes | Baja       | Alto        | Sí        |
| TCP        | Servicio a servicio dentro de un clúster                    | La más baja | El más alto | Sí        |
| Unix       | Sidecars, CLI ↔ demonio, IPC local de baja sobrecarga       | La más baja | El más alto | Sí        |

## Configuración de transportes {#configuring-transports}

Registra los transportes en la instancia `Netron` de la aplicación **antes
del inicio**. `registerTransportServer` almacena una configuración de servidor;
`app.start()` inicia los listeners registrados:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
// WebSocket / TCP / Unix transports auto-register in Node; HTTP must be
// registered explicitly.

const app = await Application.create(AppModule);
const netron = app.netron!;

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http',      { name: 'api',  options: { port: 3000 } });
netron.registerTransportServer('websocket', { name: 'ws',   options: { port: 3001 } });
netron.registerTransportServer('tcp',       { name: 'tcp',  options: { port: 4001 } });
netron.registerTransportServer('unix',      { name: 'sock', options: { path: '/tmp/myapp.sock' } });
await app.start();
```

`registerTransportServer(name, { name, options })` recibe una clave de
transporte, una etiqueta de servidor y un objeto `options` (`{ host?, port?, path?, … }`).
Solo se enlazan los transportes que inicias. Un servicio publicado sin restricciones
es accesible a través de cada transporte enlazado. Restringe su superficie remota en la
declaración del servicio o de sus miembros:

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

La superficie efectiva es la intersección de las restricciones del servicio y del miembro.
Omitir `transports` no añade ninguna restricción; `[]` deniega todos los transportes remotos.
`ws` se normaliza a `websocket`. Los transportes personalizados usan el `name`
de su implementación, no una etiqueta de listener. Las declaraciones inválidas fallan durante la publicación.
Las restricciones no inician listeners ni reemplazan la autenticación y los permisos.

El servidor determina el transporte de entrada. Un encabezado de solicitud o un argumento RPC
no pueden seleccionar otra identidad de transporte. Las llamadas y lotes HTTP, las llamadas a
métodos persistentes y las operaciones sobre propiedades aplican el mismo límite. El descubrimiento,
OpenAPI y las interfaces de servicios anidados devueltas muestran la superficie correspondiente;
llamar a un nombre de servicio o ID de definición conocido no lo elude. Las llamadas confiables
en el mismo proceso siguen siendo operaciones locales.

Si el descubrimiento de interfaz es denegado por una restricción de transporte, el cliente recibe
la misma respuesta de servicio no encontrado que para un servicio desconocido. El servidor registra
una advertencia con el servicio solicitado, el ID del par y el transporte de entrada real, para que
los operadores puedan distinguir una ruta denegada de una publicación inexistente sin
revelar un servicio privado al invocador.

Las definiciones reenviadas llevan restricciones de transporte opcionales. Un gateway no puede
ampliarlas; las definiciones de publicadores anteriores sin estos campos permanecen
sin restricciones por transporte. El reenvío remoto también requiere una
[ACL de gateway](./authentication.md#forwarding-through-a-gateway) explícita.

## Cuándo elegir cada uno {#when-to-choose-what}

### HTTP {#http}

Elige HTTP cuando:

- Los navegadores llaman a tu servicio directamente. (Usa WebSocket solo si
  necesitas streaming o sesiones de larga duración.)
- Hay un proxy inverso entre el cliente y el servidor (NGINX, Cloud Load
  Balancer, K8s Ingress). HTTP/1.1 los atraviesa sin configuración
  especial.
- Quieres endpoints depurables con curl.

Costo: sobrecarga de entramado HTTP por llamada (~50–200 µs). Insignificante para
tráfico impulsado por humanos; significativa para rutas críticas de servicio a servicio.

### WebSocket {#websocket}

Elige WebSocket cuando:

- Necesitas envío desde el servidor (suscripciones, eventos de larga duración).
- Necesitas sesiones persistentes (configuración de autenticación una vez por conexión,
  reutilizada en muchas llamadas).
- Quieres baja sobrecarga por llamada desde un navegador.

Costo: estado de conexión en el servidor. WebSocket tiene estado; aplica un
límite de conexiones por pod.

### TCP {#tcp}

Elige TCP cuando:

- Comunicación servidor a servidor dentro de un clúster, detrás de una red privada.
- Necesitas la menor latencia posible.
- No necesitas un proxy inverso (TCP no atraviesa la mayoría de los proxies
  solo HTTP).

Costo: una conexión TCP persistente por par de nodos. Las llamadas RPC se multiplexan en
esa conexión; no se requiere un pool de conexiones adicional.

### Sockets Unix {#unix-sockets}

Elige Unix cuando:

- Dos procesos en el mismo host necesitan comunicarse (patrón sidecar,
  CLI ↔ demonio).
- Quieres control de acceso a nivel de sistema operativo mediante permisos del sistema de archivos.
- Quieres cero sobrecarga de TCP/TLS.

Limitación: solo en el mismo host. La CLI de Omnitron usa sockets Unix para
comunicarse con los supervisores locales.

## Opciones de transporte — comunes {#transport-options--common}

Todos los transportes extienden una base común `TransportOptions`
(`netron/transport/types.ts`). Los campos más usados:

| Opción              | Valor predeterminado                       | Efecto                                                         |
| ------------------- | ------------------------------------------ | -------------------------------------------------------------- |
| `port` / `path`     | —                                          | Dónde escuchar (se configura mediante `options` del servidor)  |
| `host`              | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP) | Interfaz a enlazar                                             |
| `maxPacketSize`     | `16 * 1024 * 1024` (16 MiB)                | Límite máximo de un paquete entrante, verificado antes de decodificar |
| `connectTimeout`    | `10_000`                                   | Plazo para establecer el transporte y el saludo del par, en cliente y servidor |
| `requestTimeout`    | `5_000`                                    | Tiempo de espera por solicitud                                 |
| `streamTimeout`     | `30_000`                                   | Tiempo de espera para streams inactivos                        |
| `keepAlive`         | `{ enabled?, interval?, timeout? }`        | Objeto de configuración de keepalive                           |
| `compression`       | `false`                                    | Habilita la compresión de mensajes                             |

Las opciones específicas de cada transporte se superponen encima:

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`,
  `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (desactiva Nagle), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (p. ej. `'10mb'`),
  `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`,
  `pathPrefix`.

**No** existe una opción unificada `maxPayloadBytes` / `keepAliveMs` /
`connectionTimeoutMs` — esos nombres no existen; usa los nombres reales
indicados arriba.

## Compartir un presupuesto de solicitudes entre HTTP y WebSocket {#share-a-request-budget-across-http-and-websocket}

Crea un limitador por proceso y pasa el mismo objeto a los listeners que atienden a los mismos clientes. Una clave de cliente tiene una ventana fija compartida entre ambos transportes. El limitador también tiene una ventana fija para todos los clientes. Cada ventana comienza con su primera solicitud aceptada y se reinicia después de `windowMs`.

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

HTTP reserva una unidad antes de leer el cuerpo. Un lote de N llamadas requiere otras N−1 unidades antes de que se ejecute el primer manejador. Si el lote supera la cuota restante, la solicitud de entrada sigue contando y no se ejecuta ningún manejador. Abrir un WebSocket e iniciar una llamada o tarea consumen una unidad cada uno. Las respuestas a solicitudes que ya están en curso pueden completarse cuando la ventana está llena.

La clave predeterminada es la dirección del socket remoto. Habilita `trustProxy` únicamente en un listener accesible exclusivamente a través de un proxy de confianza que sobrescriba los encabezados de reenvío en solicitudes ordinarias y actualizaciones de protocolo. Una solicitud o actualización HTTP agotada recibe `429` y `Retry-After` en segundos. En un WebSocket establecido, el invocador recibe un error de límite de tasa de Netron. Un stream que no puede entregar su siguiente trama, o un par que sigue enviando mientras su rechazo aún está pendiente, se cierra con el código WebSocket 1013. Maneja ese cierre con un retroceso de reconexión acotado. Una clave en la lista opcional `whitelist` omite ambos límites. Los procesos demonio separados mantienen ventanas independientes. La autorización de métodos sigue aplicándose después de la admisión del transporte.

## Límites de conexión y ciclo de vida {#connection-limits-and-lifecycle}

`Netron` aplica `maxTotalConnections` (por defecto **100**) y
`maxConnectionsPerPeer` (por defecto **10**) mediante un único gestor de conexiones. Los
saludos entrantes pendientes ocupan capacidad. Los manejadores de pares HTTP salientes también cuentan;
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

Netron gestiona la reconexión junto con el handshake entre pares. La reconexión de transporte en bruto
está deshabilitada para los sockets que posee, evitando bucles de recuperación en competencia. Detener
Netron cancela los handshakes y reconexiones pendientes; los resultados tardíos se cierran.

El inicio solo tiene éxito cuando cada transporte de servidor configurado está disponible y ha
arrancado. Si algún listener falla, Netron espera a que las demás fábricas terminen,
luego cierra todos los listeners y conexiones creados mediante la misma ruta de limpieza
que `stop()`. Una fábrica tardía no puede dejar un socket detrás de un inicio fallido.
La disponibilidad de WebSocket espera al listener nativo, incluida la resolución del host y
un servidor HTTP externo. Los errores de enlace rechazan el inicio en lugar de devolver un adaptador
listo. El puerto `0`, en las opciones o en una dirección `ws://host:0`, solicita al sistema operativo un puerto
libre; nunca selecciona el puerto predeterminado del protocolo.
Un `stop()` concurrente se une a ese ciclo de vida; un nuevo `start()` o `connect()` es rechazado
mientras la limpieza está en ejecución. La configuración permanece disponible para un reintento.

Un fallo al cerrar se reporta en lugar de tratarse como una detención limpia. Otros recursos
aún se liberan; los listeners fallidos permanecen registrados para que `stop()` pueda reintentar.
`start()` no puede declarar disponibilidad sobre un listener dejado por una limpieza incompleta.
Inspecciona el error de inicio original y cualquier error de limpieza antes de reintentar.

Las conexiones RPC persistentes permanecen asignadas hasta la desconexión. Las opciones de tamaño de pool, limpieza por inactividad
y latido del pool se aplican a las conexiones de reserva no asignadas gestionadas directamente
a través de `connectionManager`; no crean sockets RPC adicionales ni expulsan
a un par persistente por lo demás inactivo. El keepalive del transporte gestiona su vitalidad.

## TLS {#tls}

Los transportes de Netron no exponen actualmente una opción TLS/`tls`
integrada. Termina TLS en el balanceador de carga, ingress o proxy inverso
delante del proceso — HTTP y WebSocket los atraviesan limpiamente.
Para TCP entre hosts, ejecútalo sobre una red privada o un túnel.

Los sockets Unix no necesitan cifrado de transporte; su control de acceso son los
permisos del sistema de archivos.

## Mismo servicio, múltiples transportes — ¿qué cambia? {#same-service-multiple-transports--what-changes}

Nada en el código del servicio. Misma lógica de despacho, misma pila de
middleware, mismo mapeo de errores. El transporte es invisible para el cuerpo
del método.

Algunas diferencias del lado del cliente:

- El **navegador** solo puede usar HTTP y WebSocket.
- Los **métodos de streaming** (que devuelven `AsyncIterable<T>`) requieren WS, TCP
  o Unix — HTTP no puede hacer streaming.
- El **estado de conexión WS** persiste entre llamadas. La credencial inicial se
  revalida antes de cada invocación; la revocación y los cambios de rol no quedan congelados
  en el momento de la conexión. HTTP autentica por solicitud.

## El registro de transportes {#the-transport-registry}

Los transportes son acoplables. **Cada instancia de `Netron` posee su propio
registro** (`new TransportRegistry()` en el constructor), que
registra automáticamente `tcp`, `ws`/`websocket` y `unix`. Añade el tuyo propio
implementando la interfaz de transporte y registrándolo **en la
instancia**:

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

`registerTransportServer` lanza `NotFound` a menos que el nombre haya sido
registrado primero, por lo que ambas llamadas tienen un orden obligatorio.

Registra los transportes personalizados en cada instancia de Netron que los sirva. La instancia posee su registro de transportes.

## Disponibilidad de transportes entre entornos de ejecución {#cross-runtime-transport-availability}

| Entorno de ejecución | HTTP | WebSocket | TCP | Unix |
| -------------------- | ---- | --------- | --- | ---- |
| Node                 | ✓    | ✓         | ✓   | ✓    |
| Bun                  | ✓    | ✓         | ✓   | ✓    |
| Deno                 | ✓    | ✓         | ✓   | ✓    |
| Navegador            | ✓    | ✓         | —   | —    |

Una instancia nueva de `Netron` ya incluye `tcp`, `ws`/`websocket` y `unix`.
**HTTP nunca se registra automáticamente** — regístralo en la instancia antes de
iniciar un servidor HTTP:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

Para navegadores, usa [el cliente de Netron para navegador](../../frontend/netron/browser.md).

## Fallos HTTP y plazos límite {#http-failures-and-deadlines}

Titan y el cliente para navegador decodifican los errores HTTP mediante el mismo
contrato `netron-protocol`. Los códigos numéricos, las cadenas decimales y los códigos simbólicos compartidos
conservan su categoría en las rutas de par, conexión directa y sugerencia por solicitud.
Los símbolos de aplicación desconocidos permanecen en `details.errorCode`, con el estado de fallo
HTTP como categoría. Los encabezados de solicitud, correlación y traza sobreviven a la decodificación.
Un rechazo 401/403 no debe convertirse en un error interno ni en una interrupción reintentable.

El plazo límite de una solicitud cubre tanto los encabezados de respuesta como el consumo del cuerpo. Cada
solicitud concurrente tiene su propio controlador de cancelación; cerrar la conexión
cancela todas las solicitudes pendientes. Una solicitud válida enviada a través de `connection.send()`
propaga los fallos de transporte y los rechazos remotos a su llamador. Un tiempo de espera agotado significa
que no se recibió confirmación, no que se haya deshecho una mutación remota.

## Antipatrones {#anti-patterns}

- **Vincular los cuatro transportes por defecto.** Cada transporte abierto
  es un puerto y una superficie de ataque. Vincula solo lo que sea necesario.
- **HTTP para rutas críticas entre servicios.** El costo de entramado por llamada
  predomina. Usa TCP o WS dentro del clúster.
- **WebSocket para clientes de vida corta.** Un cliente de vida corta que
  se conecta, realiza una llamada y se desconecta paga el costo de establecimiento
  de la conexión una y otra vez. HTTP es más sencillo.
- **Dejar el límite de paquetes en el valor predeterminado de 16 MiB.** Ajusta
  `maxPacketSize` (y `maxRequestSize` de HTTP) a la baja hasta lo que tu
  contrato realmente necesite — protege contra la amplificación accidental de memoria
  en transportes con pares no confiables.
