---
sidebar_position: 1
id: "es/titan/netron/services"
slug: "/es/docs/titan/netron/services"
title: "Servicios"
description: "@Service, @Public, descriptores de servicio y pares."
locale: "es"
canonicalId: "titan/netron/services"
canonicalSha256: "28f576d92a033162"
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

El identificador es `name@semver`. En conjunto forman la
*identidad pública* del servicio — lo que los clientes pasan a `queryInterface`.

La versión forma parte de la identidad, no es un detalle de implementación.
`users@1.0.0` y `users@2.0.0` son **servicios distintos** que pueden
coexistir en la misma aplicación, exponer firmas de métodos diferentes y ser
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

Los métodos son privados para el proceso por defecto. `@Public()` marca un
método como invocable mediante RPC.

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

Este es un punto de fricción *deliberado*. Muchos frameworks exponen todos
los métodos públicos automáticamente; Netron no lo hace. La razón es que
métodos que parecen seguros dentro del proceso pueden ser peligrosos al
exponerse (operaciones estrictamente internas, métodos auxiliares que omiten
validaciones o rutas obsoletas). `@Public()` exige una decisión explícita por
cada método.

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

(La reflexión registra los *nombres de tipo* en tiempo de ejecución, no
esquemas completos — por ejemplo, `Promise`, `String`, `Object`. Los argumentos
de tipo genéricos se borran.)

Estos metadatos son la referencia contra la que resuelve
`queryInterface<T>()`. El genérico `<T>` es tu interfaz de TypeScript,
proporcionada del lado del cliente; la comunicación de red transporta los
metadatos anteriores.

El decorador `@Service` graba los metadatos del descriptor en la clase
(mediante `reflect-metadata`) y se leen de vuelta cuando el servicio se expone.
El par local es accesible a través de la instancia de `Netron` en ejecución:

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### Contratos tipados compartidos — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

En lugar de repetir nombres en cadenas de texto y genéricos del lado del
cliente en ambos extremos, define un único `ServiceDescriptor` compartido en
un paquete de contratos usando `@omnitron-dev/netron-protocol` y pásalo a
`@Service(...)` en el servidor y a `client.service(...)` / `client.invoke(...)`
en clientes de navegador y React:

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
inspeccionar el `serviceName`, `methodName`, `requestId`, `peerId`, `transport`
activos y el contexto verificado de `auth` sin inventar decoradores de
parámetros.

La consola de Omnitron expone los mismos metadatos a través del servicio de
operador.

## Selección de una versión de servicio {#selecting-a-service-version}

Los transportes HTTP y persistentes de Netron resuelven los nombres de forma
idéntica. Una publicación exacta sin versión, como `orders`, tiene prioridad
sobre `orders@2.0.0` cuando quien realiza la llamada solicita `orders`. Si no
existe una publicación sin versión, una solicitud sin calificador selecciona
la versión semántica válida más alta. Una solicitud explícita de
`orders@1.0.0` exige esa publicación exacta; nunca recurre a otra versión. El
orden de registro no altera esta decisión. Eliminar una publicación deja
disponibles las demás versiones. Usa versiones explícitas cuando una aplicación
dependa de un contrato de comunicación específico.

## Pares {#peers}

El modelo de ejecución de Netron tiene dos tipos de pares:

- **`LocalPeer`** — representa el proceso actual. Posee el conjunto de
  servicios registrados. Hay uno por cada `Application`.
- **`RemotePeer`** — un proxy hacia otro proceso. Las llamadas sobre el proxy
  se serializan como paquetes RPC.

El `LocalPeer` de la aplicación es accesible mediante
`app.netron?.getLocalPeer()`. Rara vez interactúas con él directamente — el
framework conecta los servicios en su nombre.

`RemotePeer` es la vista del lado del cliente. `netron.connect(address)`
devuelve uno; obtienes el proxy tipado a través de su método
`queryInterface<T>('name@version')`.

## Llamadas locales frente a remotas — el mismo código {#local-vs-remote-calls--the-same-code}

Un servicio en el mismo proceso puede invocarse como un método normal — sin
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
directamente. Sin serialización, sin transporte, sin middleware. El mismo
código desde fuera del proceso pasa por la red.

Esto significa que **escribes los servicios de la misma manera sin importar
desde dónde se invoquen**. La optimización entre llamada local o por red es
invisible.

## ¿Múltiples servicios por clase? No. {#multiple-services-per-class-no}

Una clase = un servicio = un identificador. Si una clase tiene métodos que
pertenecen a servicios distintos, divídela en dos clases.

Esto es intencional. Agrupar métodos no relacionados en un mismo servicio hace
que el contrato de comunicación sea menos coherente y complica el versionado.

## Autorización a nivel de servicio frente a nivel de método {#service-level-decorators}

`@Service` descubre los campos de instancia `@Public()` a partir de los
metadatos del prototipo (`netron:public-fields`) sin instanciar la clase al
momento de importar, y las subclases heredan y pueden sobrescribir los
metadatos de campo sin mutar su clase padre. Las tareas centrales de protocolo
de Netron (`CORE_TASK_*`) se registran con nombres explícitos
(`TaskManager.addTask(fn, wireName)`), de modo que la minificación nunca rompe
el enrutamiento.

`@Auth(...)` es **únicamente un decorador a nivel de método** en `v0.4.46` —
no compila sobre una declaración de clase, y el autorizador de métodos de
Netron nunca lee metadatos `@Auth` a nivel de clase (ni `AuthConfig.inherit` /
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

Para reglas predeterminadas a nivel de todo el servicio en cada método (con
anulaciones opcionales por método mediante `methodACL.__override`), registra
una ACL de servicio en `AuthorizationManager` y habilita
`authDefaultDeny: true` para que cualquier método sin una política explícita o
ACL falle de forma cerrada. Consulta
[Autenticación](./authentication.md#class-level-vs-method-level).

> `@RateLimit`, `@Cache` y las opciones de `@Public` también son únicamente a
> nivel de método (y ten en cuenta que `@RateLimit` / `@Cache` de
> `@omnitron-dev/titan/decorators` solo almacenan metadatos — consulta
> [Middleware de RPC](./middleware.md#per-method-policy-via-decorators)).

## Antipatrones {#anti-patterns}

- **Estado de servicio mutable.** Los servicios singleton se comparten entre
  llamadas. El estado almacenado en `this` es estado compartido, con todos los
  riesgos de concurrencia que ello implica. Limita el estado de la instancia
  del servicio a referencias (base de datos, caché, configuración); el estado
  por llamada pertenece a variables locales del método o a un contexto con
  alcance de `Request`.
- **Decorar métodos privados con `@Public`.** Los métodos privados no están
  pensados para ser invocados desde el exterior. Si necesitas un método
  público, renómbralo y hazlo parte del contrato.
- **Mezclar identidades de servicio en una misma clase.** "UsersService" y
  "AdminService" deben ser dos clases distintas, incluso si comparten
  utilidades auxiliares. El contrato de comunicación es por clase.
- **Omitir la versión.** `@Service('users')` deja la versión **vacía** (el
  nombre calificado es simplemente `users`, no `users@1.0.0`). Es una identidad
  válida, pero los clientes entonces resuelven `'users'` sin fijación de
  versión. Escribe siempre la versión explícita.
