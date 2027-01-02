---
sidebar_position: 2
id: "es/reference/glossary"
slug: "/es/docs/reference/glossary"
title: "Glosario"
description: "Todos los términos usados en el stack, con referencias cruzadas."
locale: "es"
canonicalId: "reference/glossary"
canonicalSha256: "a5fc44c09cb1c7a7"
---

# Glosario {#glossary}

Términos usados en todo el stack. Con referencias cruzadas; haz clic para
ir a la página detallada.

## A {#a}

**Application** — El objeto raíz de Titan creado mediante
`Application.create(module, options)`. Administra el contenedor de DI,
los transportes de Netron y los hooks del ciclo de vida.
→ [Application](../titan/application)

**`@Auth(opts)`** — Decorador de método de `@omnitron-dev/titan/decorators`
que controla el acceso a una llamada RPC de Netron por rol, permiso o política.
`@Auth({ roles: ['admin'] })`. (`@omnitron-dev/titan-auth` proporciona los decoradores
independientes `@RequireAuth` / `@RequireRole`.)
→ [Autenticación en Netron](../titan/netron/authentication.md)

**`AuthenticationClient`** — Gestor de estado de autenticación del lado del navegador
(de `@omnitron-dev/netron-browser`): almacena tokens,
los renueva automáticamente y los sincroniza entre pestañas.
→ [Autenticación en netron-browser](../frontend/netron/auth.md)

**Autoscaler** — Escalador integrado de pools de workers de `titan-pm`.
Ajusta `instances` según la CPU, la profundidad de la cola o la memoria.
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — Retraso exponencial entre intentos de reintento.
`computeBackoff()` es la primitiva compartida.

**`BackendPool`** — Gestor subyacente del pool de conexiones utilizado por
`MultiBackendClient` (`createMultiBackendClient`) para la inicialización diferida
de backends, el estado de salud/drenaje y el ciclo de vida (`MultiBackendClient`
enruta llamadas a servidores Netron por patrón de nombre de servicio mediante `ServiceRouter`).
→ [Multi-backend](../frontend/netron/multi-backend.md)

**Block** — Componente compuesto de alto nivel de Prism: `AuthBlock` (`AuthBlock.Login`,
`AuthBlock.Register`, etc.), `<DashboardBlock>`, `<DataGridBlock>`.
→ [Bloques de Prism](../frontend/prism/blocks.md)

**Bootstrap** — El punto de entrada por aplicación que exporta
`defineSystem({...})`. El orquestador lo importa para conocer
la topología de procesos de una aplicación.
→ [Configuración](../omnitron/configuration.md)

## C {#c}

**Cache key** — `[service, method, args]` para `useQuery`.
Los argumentos se comparan por igualdad profunda (*deep-equal*).

**`@Cacheable`** — Memoriza el valor de retorno de un método en `titan-cache`.

**`cuid`** — Generador de IDs seguros para URL y resistentes a colisiones.
→ [cuid](../utilities/cuid.md)

**Circuit breaker** — Se dispara tras N fallos consecutivos;
falla rápido (*fail-fast*) durante el período de enfriamiento. Pasa a estado semiabierto con una sonda.
→ [Cliente de navegador / Interfaz HTTP fluida](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode** — Modo heredado de lanzamiento por aplicación (`mode: 'classic'`, `entry.script`)
que bifurca un único script independiente sin `bootstrap` / `defineSystem()`.
Compárese con **bootstrap mode** (`mode: 'bootstrap'`, `entry.bootstrap`), que
carga `defineSystem()` y supervisa workers por proceso y en pool.

**Cluster** — Conjunto de daemons de Omnitron con elección de líder +
replicación de estado. Diferente de **fleet** (sin elección).
→ [Cluster + Fleet](../omnitron/cluster.md)

**`cnf.fp`** — Claim JWT que vincula un token de acceso de corta duración con
el id de un token de actualización de larga duración mediante HMAC. Invalida el token
de acceso inmediatamente cuando rota la cadena de actualización.

**Codegen** — Paso de traducción entre servidor y cliente (por ejemplo,
OpenAPI → TS, protobuf → TS). Este stack utiliza **cero** generación de código.

**Container** — El registro de DI; resuelve y almacena en caché los proveedores.
Construido sobre la primitiva Nexus.

**Container identity check** — Verificación en tiempo de arranque que garantiza que la clase
`Container` importada por los módulos de una aplicación es físicamente
la misma clase que la del daemon. Versiones distintas provocan
un error explícito en lugar de un fallo misterioso.

**Contextual injection** — Mismo token de DI, distintos proveedores
seleccionados por contexto de solicitud (multitenant, multientorno).

**Contract** — La interfaz de servicio en TypeScript. El contrato
entre servidor y cliente.

## D {#d}

**Daemon** — El proceso supervisor de Omnitron de larga duración.
Siempre activo; todo lo demás (CLI, aplicación web) es transitorio.
→ [Daemon](../omnitron/daemon.md)

**Decorator** — Sintaxis de metadatos de TypeScript. `@Service`,
`@Public`, `@Inject`, etc. Impulsa la gramática de DI + Netron.
→ [Catálogo de decoradores](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — Función en `omnitron.config.ts`
que declara el ecosistema (aplicaciones, stacks, infraestructura,
supervisión).

**`defineSystem(definition)`** — Función en el `bootstrap.ts` de cada aplicación
que declara la topología de procesos (`IProcessEntry[]`).

**DI** — Inyección de dependencias (*Dependency Injection*). El contenedor resuelve dependencias
declaradas mediante el constructor o `@Inject(token)`.

**Discovery** — Primitiva de descubrimiento de servicios (`titan-discovery`).
Registro respaldado por Redis con latidos (*heartbeats*); compatible con entornos multi-pod.

**DLQ** — Cola de mensajes fallidos (*Dead-letter queue*). Las notificaciones fallidas llegan aquí para
su inspección manual.

**DTO** — Objeto de transferencia de datos (*Data Transfer Object*). Una estructura tipada devuelta por un
método RPC.

## E {#e}

**Ecosystem** — Configuración de proyecto de nivel superior (`omnitron.config.ts`).
Lista aplicaciones, stacks, supervisión e infraestructura.

**Edge** — Entornos de ejecución diseñados para solicitudes de corta duración cerca de los usuarios
(Cloudflare Workers, Deno Deploy). No soportado por el daemon de Omnitron
(solo Node).

**Event-bus** — Distribución de eventos entre servicios. `titan-events`
incluye un bus en proceso; `titan-notifications` añade entrega durable
entre procesos.

## F {#f}

**Fan-out architecture** — Arquitectura de producción: una aplicación de identidad
+ N aplicaciones especialistas que comparten JWT + registro de sesiones en Redis.

**`<Field>`** — Espacio de nombres de campos de formulario de Prism vinculados a RHF (`Field.Text`,
`Field.Select`, …), emparejado con `zodResolver` y constructores opcionales de validación localizada
`<SchemaProvider>`.

**Fleet** — Inventario de daemons remotos direccionados por alias.
Distinto de **cluster** (que añade elección de líder).

**`forFeature(...)`** — Fábrica de módulos que añade configuración adicional
por funcionalidad (repositorios, indicadores, clientes con nombre) después de
`forRoot`.

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** —
Fábrica de módulos de nivel superior. Configuración síncrona frente a asíncrona.

**`forWorker(...)`** — Fábrica específica de `titan-notifications` para
el pod de worker (frente al pod productor).

## G {#g}

**Gateway** — Proxy inverso OpenResty/Lua incluido con Omnitron.
Aprovisionado por stack; soporta modo de mantenimiento en Lua.

**Glosario** — Esta página.

## H {#h}

**Health probe** — Comprobación Live/Ready que devuelve el estado del
servicio. Impulsada por los indicadores de `titan-health`.

**Hook** — Callback del ciclo de vida (`beforeStart`, `afterStart`,
`onHealthCheck`, etc.) declarado en `IAppDefinition` /
`IProcessEntry`.

## I {#i}

**Infrastructure subsystem** — Aprovisionador declarativo de Omnitron
para Postgres / Redis / S3 / contenedores personalizados.
→ [Infraestructura](../omnitron/infrastructure.md)

**`@Inject(token)`** — Decorador de DI que marca un parámetro o
propiedad para resolución basada en token.

**`@Injectable()`** — Decorador de clase que marca una clase como
instanciable por DI.

**`IProcessEntry`** — Especificación por proceso en `defineSystem`.
Se convierte en exactamente un subproceso (*fork*) (o N si `instances > 1`).

## J {#j}

**JWKS** — JSON Web Key Set. Claves públicas utilizadas para verificar
JWTs RS256; rotadas por URL.

**JWT** — JSON Web Token. La credencial de autenticación predeterminada.

## K {#k}

**Kb** — Framework de base de conocimientos que impulsa `omnitron kb mcp`.
→ [kb](../utilities/kb.md)

**Kysera** — Kysely + complementos incluidos en `titan-database`:
RLS, borrado lógico (*soft-delete*), marcas de tiempo (*timestamps*), auditoría.

## L {#l}

**L1 / L2 cache** — Caché de dos niveles: L1 en proceso (LRU/LFU),
L2 en Redis (durable).

**Leader election** — Coordinación basada en concesiones (*leases*) de PostgreSQL para el modo clúster
(`discovery: 'postgres'`, `leaseTtlMs` por defecto 15 s, `heartbeatInterval`
por defecto 2 s).

**Lifecycle** — `onInit` → `onStart` → `onStop` → `onDestroy` (`onInit`/`onDestroy` en proveedores; `onStart`/`onStop` en clases `@Module` y hooks de `Application`).

**Logger** — Registrador estructurado basado en pino; módulo integrado.

**Lua maintenance flag** — Indicador a nivel de gateway en Redis; actívalo
para devolver un 503 con una página de mantenimiento sin reiniciar.

**Lumen** — Compilador de documentos y sistema de publicación (`@omnitron-dev/lumen`,
`lumen-ast`, `lumen-ui`, `lumen-migrate`, `titan-lumen`).
→ [Resumen de Lumen](../lumen/overview.md)

## M {#m}

**MCP** — Model Context Protocol. Estándar para que los agentes de IA
descubran y llamen herramientas. El servidor MCP de Omnitron expone 62 herramientas tipadas
(51 herramientas del daemon + 11 herramientas de KB).
→ [MCP](../omnitron/mcp.md)

**MessagePack** — Formato de serialización binaria. Formato de transmisión
predeterminado de Netron; preserva Date / Map / Set / BigInt / Error.
→ [msgpack](../utilities/msgpack.md)

**Middleware** — Hook conectable por llamada. Tres etapas:
pre-request / post-response / error.
→ [Middleware](../frontend/netron/middleware.md)

**Module** — Unidad de composición. Clase con `@Module({...})`.
Declara providers + imports + exports.

**Module-worker mode** — Modo de lanzamiento por aplicación donde cada
`IProcessEntry` es un subproceso (*fork*) independiente que importa solo el
archivo de módulo de ese proceso. Compárese con **classic mode**.

## N {#n}

**Nexus** — El contenedor de DI personalizado que utiliza Titan. Basado en tokens
de clase; soporta inyección contextual.

**Netron** — El plano RPC de Titan. El mismo `@Service` sobre cuatro
transportes. → [Netron](../titan/netron)

**Node** — O bien un proceso de Node.js O un nodo de fleet (máquina).
Se desambigua según el contexto.

**`NodeInfo`** — Metadatos por nodo de Discovery: ID, dirección,
servicios, marca de tiempo (*timestamp*).

## O {#o}

**`OmnitronDaemon`** — El servicio RPC principal del daemon.
32 métodos: start/stop/restart/scale/inspect/watch/etc.
→ [Referencia de servicios](../omnitron/services-reference.md)

**Operator** — Humano o agente que opera la plataforma mediante CLI /
consola / MCP. También: el rol intermedio de RBAC
(`viewer < operator < admin`).

**Orchestrator** — Subsistema dentro del daemon que gestiona el lanzamiento
por aplicación (cargador de bootstrap, compilador ts, observador de archivos,
resolvedor de dependencias, …).
→ [Orquestador](../omnitron/orchestrator.md)

## P {#p}

**P2C** — Balanceo de carga por potencia de dos opciones (*power-of-two-choices*). Elige 2 workers
al azar; despacha al menos cargado. Equilibrio casi óptimo.

**PaaS** — Plataforma como servicio (*Platform-as-a-Service*). Fly.io / Railway / Render.

**`@PostConstruct`** / **`@PreDestroy`** — Decoradores del ciclo de vida
en métodos.

**`@Process()`** — Marca una clase como un proceso worker de `titan-pm`.

**`@Public()`** — Expone un método en Netron (núcleo);
marcador de omisión de autenticación (titan-auth); marcador de IPC de worker (titan-pm).
Tres decoradores, efectos distintos — se distinguen por su importación.

**Pillar** — Capa de nivel superior del stack: Titan, Netron,
Prism, Lumen, Omnitron.

**`<PrismProvider>`** — Proveedor raíz para los componentes de Prism;
configura el tema de MUI, snackbar, etc.

## Q {#q}

**Query cache** — Caché consciente de React de netron-react construida sobre
QueryCache. Impulsa `useQuery` / `useMutation`.

## R {#r}

**RBAC** — Control de acceso basado en roles (*Role-Based Access Control*). Tres roles integrados:
viewer, operator, admin.

**Reconciler** — Bucle del subsistema de infraestructura: servicios
declarados frente a contenedores reales; crear / recrear / reiniciar /
eliminar.

**RLS** — Seguridad a nivel de fila (*Row-Level Security*). Funcionalidad de Postgres; el complemento
Kysera de `titan-database` aplica el aislamiento de tenants en la capa SQL.

**Route** — En RPC: nada (los servicios poseen métodos, no URLs).
En aplicación web: ruta de react-router-dom.

## S {#s}

**Sandbox** — Ámbito de DI aislado por contexto. Usado para el
manejo de solicitudes multitenant.

**Schema-aware form** — Patrón `<SchemaProvider>` + `<Field>` de Prism.
El esquema determina el tipo de entrada, si es obligatorio y las restricciones.

**Service** — Clase con `@Service('name@version')`. Expone
métodos `@Public()` sobre Netron.

**Service descriptor** — Metadatos en tiempo de ejecución sobre un servicio:
nombre, versión, métodos, esquemas. Devuelto por
`getServiceDescriptor`.

**Session** — Sesión de autenticación de usuario. En aplicaciones Titan que usan `@omnitron-dev/titan-auth/preset/shared-session`,
los IDs de sesión se almacenan en Redis bajo `omni:session:{sid}` con
revocación instantánea mediante eliminación; las sesiones humanas de Omnitron Console/daemon se almacenan en
PostgreSQL (`omnitron_sessions`).

**Stack** — Entorno con nombre en un proyecto (dev / staging /
prod). Cada uno puede tener sus propias anulaciones de infraestructura.

**Stale-while-revalidate** — Estrategia de caché: sirve datos obsoletos (*stale*) y los actualiza
en segundo plano. Las opciones de `titan-cache` con este nombre están declaradas, pero no
son consumidas por su implementación actual.

## T {#t}

**TTL** — Tiempo de vida (*Time-to-live*). Usado para entradas de caché, registros
de sesión y latidos (*heartbeats*) de descubrimiento.

**`titan-X`** — Paquete oficial del workspace instalable por separado (por ejemplo,
`titan-auth`, `titan-cache`).

**Topology** — Declaración por proceso de `expose` /
`access` que controla la malla de servicios entre procesos.

**Transport** — Formato de transmisión (*wire format*). Netron habla cuatro: HTTP, WS, TCP,
Unix.

**Tutorial** — El recorrido paso a paso de 6 etapas.
→ [Tutorial](../tutorial)

## U {#u}

**Unix socket** — Mecanismo local de IPC. Plano de gestión
predeterminado del daemon de Omnitron (`~/.omnitron/daemon.sock`).

**Uptime bar** — Visualización de 90 días en verde/amarillo/rojo por nodo
en la aplicación web.

## V {#v}

**`@Validate({ input: schema })`** — Decorador que ejecuta un esquema de Zod antes
del cuerpo del método. Una entrada inválida lanza `Errors.validation`.

**Viewer** — El rol RBAC de menor privilegio. Solo lectura: list / inspect /
status / metrics / health / logs.

## W {#w}

**WAL** — Write-Ahead Log (registro de escritura anticipada). Usado por `titan-telemetry-relay` para
almacenamiento en búfer duradero.

**Worker pool** — Grupo de procesos multiinstancia con balanceo de carga
P2C; gestionado por `titan-pm`.

## Z {#z}

**Zod** — Biblioteca de esquemas. Se utiliza en todo el sistema para validación,
configuración y tipos de contrato. Reexportada desde
`@omnitron-dev/titan/validation`.

**Zero codegen** — La propiedad distintiva del stack: sin
código generado entre servidor y cliente; el compilador de TypeScript
es la única fuente de verdad.

## Véase también {#see-also}

- [Referencia de paquetes](./packages.md) — cada paquete npm
- [Arquitectura](../foundations/architecture.md) — qué encaja en cada lugar
- [Comparación](../comparison.md) — términos en el contexto de alternativas
