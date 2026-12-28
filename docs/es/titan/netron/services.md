---
sidebar_position: 1
id: "es/titan/netron/services"
slug: "/es/docs/titan/netron/services"
title: "Servicios"
description: "@Service, @Public, descriptores de servicio y peers."
locale: "es"
canonicalId: "titan/netron/services"
canonicalSha256: "f52fadc8dd30394e"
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

El identificador es `name@semver`. En conjunto, forman la *identidad
pública* del servicio — lo que los clientes pasan a `queryInterface`.

La versión forma parte de la identidad, no es un detalle de implementación.
`users@1.0.0` y `users@2.0.0` son **servicios distintos** que pueden
coexistir en la misma aplicación, exponer diferentes firmas de métodos y ser
invocados por clientes fijados a una u otra versión.

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

Esta es la forma canónica de versionar APIs. Los clientes se fijan a la
versión para la que fueron escritos; los servidores pueden ejecutar múltiples
versiones en paralelo hasta que los clientes migren.

## `@Public()` — exposición explícita {#public--opt-in-exposure}

Los métodos son privados para el proceso por defecto. `@Public()` marca uno
como invocable mediante RPC.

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

Este es un punto de fricción *deliberado*. Muchos frameworks exponen cada
método público automáticamente; Netron no lo hace. El motivo: los métodos
que parecen seguros dentro del proceso pueden ser peligrosos cuando se exponen
(operaciones exclusivamente internas, métodos auxiliares que omiten la validación,
rutas obsoletas). `@Public()` exige una decisión explícita por cada
método.

## Descriptores de servicio {#service-descriptors}

Al registrar una clase `@Service`, Netron extrae los *metadatos del
servicio* — un registro construido a partir de los tipos de diseño de `reflect-metadata`:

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

(La reflexión registra los *nombres de tipo* en tiempo de ejecución, no esquemas completos — por ejemplo,
`Promise`, `String`, `Object`. Los argumentos de tipo genéricos se borran.)

Estos metadatos son la referencia contra la cual resuelve `queryInterface<T>()`. El
genérico `<T>` es tu interfaz de TypeScript, proporcionada del lado del cliente;
la red transporta los metadatos anteriores.

Los metadatos del descriptor son grabados en la clase por el decorador `@Service`
(mediante `reflect-metadata`) y se leen cuando el servicio es
expuesto. El peer local es accesible a través de la instancia de `Netron` en
ejecución:

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### Contratos tipados compartidos — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

En lugar de repetir nombres de cadena y genéricos del lado del cliente en ambos extremos, define
un `ServiceDescriptor` compartido en un paquete de contratos usando
`@omnitron-dev/netron-protocol` y pásalo a `@Service(...)` en el servidor
y a `client.service(...)` / `client.invoke(...)` en clientes de navegador y React:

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

Dentro de cualquier controlador `@Public()`, llama a `getCurrentInvocationContext()` desde
`@omnitron-dev/titan/netron` para inspeccionar `serviceName`, `methodName`,
`requestId`, `peerId`, `transport` activos y el contexto `auth` verificado sin
inventar decoradores de parámetros.

La consola de Omnitron expone los mismos metadatos a través del servicio
operador.

## Selección de una versión de servicio {#selecting-a-service-version}

Los transportes HTTP y persistentes de Netron resuelven los nombres de manera idéntica. Una publicación
exacta sin versión, como `orders`, tiene prioridad sobre `orders@2.0.0`
cuando el invocador solicita `orders`. Si no existe una publicación sin versión, una
solicitud sin calificar selecciona la versión semántica válida más alta. Una solicitud
explícita de `orders@1.0.0` requiere esa publicación exacta; nunca recurre
a otra versión. El orden de registro no cambia esta decisión.
Al eliminar una publicación, las demás versiones siguen disponibles. Usa versiones
explícitas cuando una aplicación dependa de un contrato de red específico.

## Peers {#peers}

El modelo en tiempo de ejecución de Netron tiene dos tipos de peer:

- **`LocalPeer`** — representa el proceso actual. Es propietario del conjunto de
  servicios registrados. Hay uno por cada `Application`.
- **`RemotePeer`** — un proxy hacia otro proceso. Las llamadas al proxy
  se serializan como paquetes RPC.

El `LocalPeer` de la aplicación es accesible mediante
`app.netron?.getLocalPeer()`. Rara vez interactúas con él directamente —
el framework conecta los servicios en su lugar.

`RemotePeer` es la vista del lado del cliente. `netron.connect(address)`
devuelve uno; obtienes el proxy tipado a través de su método
`queryInterface<T>('name@version')`.

## Llamadas locales frente a remotas — el mismo código {#local-vs-remote-calls--the-same-code}

Un servicio en el mismo proceso es invocable como un método normal —
sin RPC de por medio:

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

El framework detecta que `users` es un proveedor local y enruta las
llamadas directamente. Sin serialización, sin transporte, sin middleware. El
mismo código desde fuera del proceso viaja por la red.

Esto significa que **escribes los servicios de la misma forma sin importar desde dónde
se invoquen**. La optimización entre llamada por red y llamada local es invisible.

## ¿Múltiples servicios por clase? No. {#multiple-services-per-class-no}

Una clase = un servicio = un identificador. Si una clase tiene métodos que
pertenecen a distintos servicios, divídela en dos clases.

Esto es intencional. Agrupar métodos no relacionados en un solo servicio hace que
el contrato de red sea menos coherente y complica el versionado.

## Decoradores a nivel de servicio {#service-level-decorators}

Además de los decoradores a nivel de método, puedes aplicar `@Auth` a
nivel de **clase** — en ese caso cubre cada método `@Public` de la clase:

```typescript
import { Service, Public, Auth } from '@omnitron-dev/titan/decorators';

@Service('orders@1.0.0')
@Auth({ scopes: ['orders:read'] })                    // class-level auth
class OrdersService {
  @Public() async list() { /* … */ }
  @Public() async get(id: string) { /* … */ }
  @Public()
  @Auth({ scopes: ['orders:write'] })                 // override for this method
  async create(input: CreateInput) { /* … */ }
}
```

`@Auth` a nivel de método **sobrescribe** la configuración a nivel de clase para ese
método (usa las banderas `inherit` / `override` en `AuthConfig` para un
control más preciso). Para permitir el acceso anónimo en un método, declara
`@Auth({ allowAnonymous: true })`.

> `@Auth` es el único decorador que se combina de esta manera a nivel de
> clase. `@RateLimit`, `@Cache` y las demás opciones de `@Public` son
> únicamente a nivel de método.

## Antipatrones {#anti-patterns}

- **Estado mutable del servicio.** Los servicios singleton se comparten entre
  llamadas. El estado almacenado en `this` es estado compartido, con todos los
  riesgos de concurrencia que esto implica. Limita el estado de la instancia del servicio a
  referencias (base de datos, caché, configuración); el estado por llamada pertenece
  a variables locales del método o a un contexto con alcance de `Request`.
- **Decorar métodos privados con `@Public`.** Los métodos privados no
  están pensados para invocarse desde fuera. Si necesitas un método público,
  renómbralo y hazlo parte del contrato.
- **Mezclar identidades de servicio en una clase.** "UsersService" y
  "AdminService" deben ser dos clases distintas, incluso si comparten utilidades auxiliares.
  El contrato de red es por clase.
- **Omitir la versión.** `@Service('users')` deja la versión
  **vacía** (el nombre calificado es simplemente `users`, no `users@1.0.0`).
  Es una identidad válida, pero entonces los clientes resuelven `'users'` sin
  fijar una versión. Escribe siempre la versión explícita.
