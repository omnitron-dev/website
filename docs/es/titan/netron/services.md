---
sidebar_position: 1
id: "es/titan/netron/services"
slug: "/es/docs/titan/netron/services"
title: "Servicios"
description: "@Service, @Public, descriptores de servicio y peers."
locale: "es"
canonicalId: "titan/netron/services"
canonicalSha256: "2b81a2e652698acb"
---

# Servicios {#services}

Un servicio de Netron es una clase de TypeScript que el framework vincula a un
identificador con nombre y versión en la red.

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

El identificador es `name@semver`. Juntos forman la *identidad pública* del
servicio — lo que los clientes pasan a `queryInterface`.

La versión es parte de la identidad, no un detalle de implementación.
`users@1.0.0` y `users@2.0.0` son **servicios distintos** que pueden coexistir
en la misma aplicación, exponer diferentes firmas de métodos y ser invocados
por clientes que fijen su dependencia en uno u otro.

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

> **Requisito de token de clase para la exposición automática:** `ServiceExposer`
> comprueba `container.has(serviceClass)` al vincular clases `@Service` a
> `LocalPeer`. Registra cada clase `@Service` expuesta automáticamente bajo su
> propio token de clase (por ejemplo `providers: [UsersServiceV1]`) — si se
> registra **únicamente** bajo un token de símbolo
> (`{ provide: USERS_TOKEN, useClass: UsersServiceV1 }`), la exposición
> automática la omitirá. Si también necesitas un token de símbolo, crea un alias
> con `useExisting: UsersServiceV1`.

Esta es la forma canónica de versionar APIs. Los clientes se fijan a la versión
para la que fueron escritos; los servidores pueden ejecutar múltiples versiones
en paralelo hasta que los clientes migren.

## `@Public()` — exposición explícita {#public--opt-in-exposure}

De forma predeterminada, los métodos son privados al proceso. `@Public()` marca
un método como invocable mediante RPC.

```typescript
@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string): Promise<User | null> { /* exposed */ }

  @Public()
  async create(input: CreateInput): Promise<User> { /* exposed */ }

  private async hash(password: string) { /* internal — not callable */ }
}
```

Este es un punto de fricción *deliberado*. Muchos frameworks exponen
automáticamente todos los métodos públicos; Netron no lo hace. La razón es que
métodos que parecen seguros dentro del proceso pueden resultar peligrosos al
exponerse (operaciones solo internas, métodos auxiliares que omiten la
validación, rutas obsoletas). `@Public()` exige una decisión explícita por cada
método.

## Descriptores de servicio {#service-descriptors}

Cuando registras una clase `@Service`, Netron extrae los *metadatos del
servicio* — un registro construido a partir de los tipos de diseño de
`reflect-metadata`:

```typescript
{
  name:    'users',
  version: '1.0.0',
  methods: {
    findById: {
      type:      'Promise',                 // design:returntype name
      arguments: [{ index: 0, type: 'String' }],
    },
    create: { /* … */ },
  },
  properties: { /* @Public properties, if any */ },
}
```

(La reflexión registra los *nombres de tipo* en tiempo de ejecución, no los
esquemas completos — por ejemplo, `Promise`, `String`, `Object`. Los argumentos
de tipo genéricos se borran.)

Estos metadatos son la base contra la que resuelve `queryInterface<T>()`. El
genérico `<T>` es tu interfaz de TypeScript, proporcionada en el lado del
cliente; el protocolo de red transporta los metadatos anteriores.

El decorador `@Service` graba los metadatos del descriptor en la clase
(mediante `reflect-metadata`) y se leen cuando se expone el servicio. El peer
local es accesible a través de la instancia en ejecución de `Netron`:

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### Contratos tipados compartidos — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

En lugar de repetir nombres de cadena y genéricos en el lado del cliente en
ambos extremos, define un único `ServiceDescriptor` compartido en un paquete de
contratos usando `@omnitron-dev/netron-protocol` y pásalo a `@Service(...)` en
el servidor y a `client.service(...)` / `client.invoke(...)` en clientes de
navegador y React:

```typescript
import { ServiceDescriptor } from '@omnitron-dev/netron-protocol';
import { Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { getCurrentInvocationContext } from '@omnitron-dev/titan/netron';

export interface CatalogContract {
  read(id: string): Promise<{ id: string; caller?: string }>;
}

export const CatalogServiceDesc = ServiceDescriptor.of<CatalogContract>('Catalog', '1.0.0');

@Service(CatalogServiceDesc)
export class CatalogService implements CatalogContract {
  @Public()
  async read(id: string) {
    const inv = getCurrentInvocationContext();
    return { id, caller: inv?.auth?.userId };
  }
}
```

Dentro de cualquier manejador `@Public()`, llama a
`getCurrentInvocationContext()` desde `@omnitron-dev/titan/netron` para
inspeccionar `serviceName`, `methodName`, `requestId`, `peerId`, `transport` y el
contexto verificado `auth` activos sin necesidad de inventar decoradores de
parámetros.

La consola de Omnitron expone los mismos metadatos a través del servicio de
operador.

## Selección de una versión de servicio {#selecting-a-service-version}

Los transportes Netron HTTP y persistentes resuelven los nombres de forma
idéntica. Una publicación exacta sin versión como `orders` tiene prioridad sobre
`orders@2.0.0` cuando el llamante solicita `orders`. Si no existe ninguna
publicación sin versión, una solicitud sin calificar selecciona la versión
semántica válida más alta. Una solicitud explícita de `orders@1.0.0` requiere esa
publicación exacta; nunca recurre a otra versión. El orden de registro no altera
esta decisión. Eliminar una publicación deja disponibles las demás versiones.
Usa versiones explícitas cuando una aplicación dependa de un contrato de red
específico.

## Peers {#peers}

El modelo de ejecución de Netron tiene dos tipos de peer:

- **`LocalPeer`** — representa el proceso actual. Posee el conjunto de
  servicios registrados. Hay uno por cada `Application`.
- **`RemotePeer`** — un proxy hacia otro proceso. Las llamadas sobre el proxy
  se serializan como paquetes RPC.

El `LocalPeer` de la aplicación es accesible mediante
`app.netron?.getLocalPeer()`. Rara vez interactúas directamente con él — el
framework conecta los servicios en su nombre.

`RemotePeer` es la vista del lado del cliente. `netron.connect(address)`
devuelve uno; obtienes el proxy tipado mediante su método
`queryInterface<T>('name@version')`.

## Llamadas locales frente a remotas — el mismo código {#local-vs-remote-calls--the-same-code}

Un servicio en el mismo proceso se puede invocar como un método normal — sin
RPC de por medio:

```typescript
@Service('orders@1.0.0')
class OrdersService {
  constructor(private readonly users: UsersService) {}

  @Public()
  async create(userId: string, items: Item[]) {
    const user = await this.users.findById(userId);   // direct method call
    if (!user) throw Errors.notFound('user', userId);
    // …
  }
}
```

El framework detecta que `users` es un proveedor local y enruta las llamadas
directamente. Sin serialización, sin transporte y sin middleware. El mismo código
desde fuera del proceso pasa por la red.

Esto significa que **escribes los servicios de la misma manera sin importar
desde dónde se invoquen**. La optimización de red frente a local es invisible.

## ¿Múltiples servicios por clase? No. {#multiple-services-per-class-no}

Una clase = un servicio = un identificador. Si una clase tiene métodos que
pertenecen a distintos servicios, divídela en dos clases.

Esto es intencional. Agrupar métodos no relacionados en un solo servicio hace
que el contrato de red sea menos coherente y complica el versionado.

## Autorización a nivel de servicio frente a nivel de método {#service-level-decorators}

`@Service` descubre los campos de instancia `@Public()` a partir de los
metadatos del prototipo (`netron:public-fields`) sin instanciar la clase en el
momento de la importación, y las subclases heredan y pueden sobrescribir los
metadatos de los campos sin mutar su clase padre. Las tareas centrales de red
de Netron (`CORE_TASK_*`) se registran con nombres de red explícitos
(`TaskManager.addTask(fn, wireName)`), por lo que la minificación nunca rompe el
enrutamiento.

`@Auth(...)` es **únicamente un decorador a nivel de método** en `v0.4.48` — no
compila sobre una declaración de clase, y el autorizador de métodos de Netron
nunca lee metadatos `@Auth` a nivel de clase (ni `AuthConfig.inherit` /
`override`). Declara `@Auth(...)` (o `@Public({ auth: ... })`) en cada método
`@Public()` expuesto:

```typescript
import { Service, Public, Auth } from '@omnitron-dev/titan/decorators';

@Service('orders@1.0.0')
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* … */ }

  @Public()
  @Auth({ scopes: ['orders:read'] })
  async get(id: string) { /* … */ }

  @Public()
  @Auth({ scopes: ['orders:write'] })
  async create(input: CreateInput) { /* … */ }
}
```

Para reglas predeterminadas a nivel de servicio en todos los métodos (con
sobrescrituras opcionales por método mediante `methodACL.__override`), registra
una ACL de servicio en `AuthorizationManager` y habilita
`authDefaultDeny: true` para que cualquier método sin una política explícita o
ACL falle de forma cerrada. Consulta
[Autenticación](./authentication.md#class-level-vs-method-level).

> `@RateLimit`, `@Cache` y las opciones de `@Public` también son únicamente a
> nivel de método (y ten en cuenta que `@RateLimit` / `@Cache` de
> `@omnitron-dev/titan/decorators` solo almacenan metadatos — consulta
> [Middleware RPC](./middleware.md#per-method-policy-via-decorators)).

## Antipatrones {#anti-patterns}

- **Estado de servicio mutable.** Los servicios singleton se comparten entre
  llamadas. El estado almacenado en `this` es estado compartido, con todos los
  riesgos de concurrencia que ello implica. Limita el estado de la instancia
  del servicio a referencias (base de datos, caché, configuración); el estado
  por llamada pertenece a variables locales del método o a un contexto con
  alcance `Request`.
- **Decorar métodos privados con `@Public`.** Los métodos privados no están
  pensados para invocarse desde el exterior. Si necesitas un método público,
  renómbralo y hazlo parte del contrato.
- **Mezclar identidades de servicio en una sola clase.** "UsersService" y
  "AdminService" deben ser dos clases distintas, incluso si comparten
  auxiliares. El contrato de red es por clase.
- **Omitir la versión.** `@Service('users')` deja la versión **vacía** (el
  nombre calificado es solo `users`, no `users@1.0.0`). Es una identidad válida,
  pero entonces los clientes resuelven `'users'` sin fijar una versión. Escribe
  siempre la versión explícita.
