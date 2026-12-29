---
sidebar_position: 2
id: "es/reference/glossary"
slug: "/es/docs/reference/glossary"
title: "Glosario"
description: "Todos los términos utilizados en el stack, con referencias cruzadas."
locale: "es"
canonicalId: "reference/glossary"
canonicalSha256: "76d4ebdefb9ebd66"
---

# Glosario {#glossary}

Términos utilizados en el stack. Con referencias cruzadas; haz clic para ir a
la página detallada.

## A {#a}

**Application** — El objeto raíz de Titan creado mediante
`Application.create(module, options)`. Posee el contenedor de DI,
los transportes de Netron y los hooks de ciclo de vida.
→ [Application](../titan/application)

**`@Auth(opts)`** — Decorador de método de `@omnitron-dev/titan/decorators`
que restringe una llamada RPC de Netron según rol/permiso/política.
`@Auth({ roles: ['admin'] })`. (`@omnitron-dev/titan-auth` proporciona por separado
los decoradores `@RequireAuth` / `@RequireRole`.)
→ [Autenticación en Netron](../titan/netron/authentication.md)

**`AuthenticationClient`** — Gestor del estado de autenticación en el navegador
(de `@omnitron-dev/netron-browser`): almacena tokens,
renueva automáticamente y sincroniza entre pestañas.
→ [Autenticación de netron-browser](../frontend/netron/auth.md)

**Autoscaler** — Escalador integrado del pool de workers de `titan-pm`.
Ajusta `instances` según CPU / profundidad de cola / memoria.
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — Retardo exponencial entre intentos de reintento.
`computeBackoff()` es la primitiva compartida.

**`BackendPool`** — Cliente RPC multibackend; enruta llamadas a
distintos servidores Netron según el patrón de nombre de servicio.
→ [Multibackend](../frontend/netron/multi-backend.md)

**Block** — Componente compuesto de alto nivel de Prism — `<AuthBlock>`,
`<DashboardBlock>`, `<DataGridBlock>`.
→ [Bloques de Prism](../frontend/prism/blocks.md)

**Bootstrap** — El punto de entrada por aplicación que exporta
`defineSystem({...})`. El orquestador lo importa para conocer
la topología de procesos de una aplicación.
→ [Configuración](../omnitron/configuration.md)

## C {#c}

**Cache key** — Clave de caché `[service, method, args]` para `useQuery`.
Los argumentos se comparan por igualdad profunda.

**`@Cacheable`** — Memoriza el valor de retorno de un método en `titan-cache`.

**`cuid`** — Generador de IDs seguros para URL y resistentes a colisiones.
→ [cuid](../utilities/cuid.md)

**Circuit breaker** — Se activa tras N fallos consecutivos;
falla rápido durante el período de enfriamiento (*cooldown*). Pasa a semiabierto con una sonda.
→ [Cliente de navegador / Interfaz HTTP fluida](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode** — Modo de lanzamiento por aplicación en el que un único fork ejecuta
todo el bootstrap de principio a fin. Compárese con **module-worker mode**.

**Cluster** — Conjunto de daemons de Omnitron con elección de líder +
replicación de estado. Diferente de **fleet** (sin elección).
→ [Cluster + Fleet](../omnitron/cluster.md)

**`cnf.fp`** — Claim JWT que vincula un token de acceso de corta duración a
un ID de token de actualización de larga duración mediante HMAC. Invalida el token de
acceso de inmediato cuando rota la cadena de actualización.

**Codegen** — Paso de traducción entre servidor y cliente (p. ej.,
OpenAPI → TS, protobuf → TS). Este stack utiliza **cero** codegen.

**Container** — El registro de DI; resuelve y almacena en caché los proveedores.
Construido sobre la primitiva Nexus.

**Container identity check** — Comprobación en tiempo de arranque que garantiza que la
clase `Container` importada por los módulos de una aplicación es físicamente
la misma clase que la del daemon. Versiones distintas provocan un
error explícito en lugar de un fallo misterioso.

**Contextual injection** — Mismo token de DI, distintos proveedores
seleccionados según el contexto de la petición (multitenant, multientorno).

**Contract** — La interfaz de servicio en TypeScript. El contrato
entre servidor y cliente.

## D {#d}

**Daemon** — El proceso supervisor de larga duración de Omnitron.
Siempre activo; todo lo demás (CLI, aplicación web) es transitorio.
→ [Daemon](../omnitron/daemon.md)

**Decorator** — Sintaxis de metadatos de TypeScript. `@Service`,
`@Public`, `@Inject`, etc. Impulsa la gramática de DI + Netron.
→ [Catálogo de decoradores](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — Función en `omnitron.config.ts`
que declara el ecosistema (aplicaciones, stacks, infraestructura,
supervisión).

**`defineSystem(definition)`** — Función en el archivo `bootstrap.ts` de cada aplicación
que declara la topología de procesos (`IProcessEntry[]`).

**DI** — Inyección de dependencias (*Dependency Injection*). El contenedor resuelve dependencias
declaradas mediante constructor o `@Inject(token)`.

**Discovery** — Primitiva de descubrimiento de servicios (`titan-discovery`).
Registro respaldado por Redis con latidos (*heartbeats*); compatible con múltiples pods.

**DLQ** — Cola de mensajes fallidos (*Dead-letter queue*). Las notificaciones fallidas llegan aquí para
su inspección manual.

**DTO** — Objeto de transferencia de datos (*Data Transfer Object*). Una estructura tipada devuelta por un
método RPC.

## E {#e}

**Ecosystem** — Configuración de proyecto de nivel superior (`omnitron.config.ts`).
Lista aplicaciones, stacks, supervisión e infraestructura.

**Edge** — Entornos de ejecución diseñados para peticiones de corta duración cercanas a los usuarios
(Cloudflare Workers, Deno Deploy). No compatible con el daemon de Omnitron
(solo Node).

**Event-bus** — Distribución de eventos entre servicios. `titan-events`
incluye un bus en proceso; `titan-notifications` añade entrega duradera entre
procesos.

## F {#f}

**Fan-out architecture** — Topología de producción: una aplicación de identidad
+ N aplicaciones especializadas que comparten JWT + registro de sesiones en Redis.

**`<Field>`** — Espacio de nombres de campos de formulario de Prism vinculados a RHF (`Field.Text`,
`Field.Select`, …), emparejado con `zodResolver` y constructores opcionales de validación
localizada mediante `<SchemaProvider>`.

**Fleet** — Inventario de daemons remotos direccionados por alias.
Distinto de **cluster** (que añade elección de líder).

**`forFeature(...)`** — Fábrica de módulos que añade configuración adicional
por funcionalidad (repositorios, indicadores, clientes con nombre) después de
`forRoot`.

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** —
Fábrica de módulos de nivel superior. Configuración síncrona frente a asíncrona.

**`forWorker(...)`** — Fábrica específica de `titan-notifications` para
el pod worker (frente al pod productor).

## G {#g}

**Gateway** — Proxy inverso OpenResty/Lua incluido con Omnitron.
Se aprovisiona por stack; admite modo de mantenimiento en Lua.

**Glosario** — Esta página.

## H {#h}

**Health probe** — Comprobación de actividad/disponibilidad (*Live/Ready*) que devuelve el estado
del servicio. Impulsada por los indicadores de `titan-health`.

**Hook** — Callback de ciclo de vida (`beforeStart`, `afterStart`,
`onHealthCheck`, etc.) declarado en `IAppDefinition` /
`IProcessEntry`.

## I {#i}

**Infrastructure subsystem** — Aprovisionador declarativo de Omnitron
para Postgres / Redis / S3 / contenedores personalizados.
→ [Infraestructura](../omnitron/infrastructure.md)

**`@Inject(token)`** — Decorador de DI que marca un parámetro o
propiedad para su resolución basada en token.

**`@Injectable()`** — Decorador de clase que marca una clase como
instanciable por DI.

**`IProcessEntry`** — Especificación por proceso en `defineSystem`.
Se convierte en exactamente un fork (o N si `instances > 1`).

## J {#j}

**JWKS** — JSON Web Key Set. Claves públicas usadas para verificar JWTs
RS256; rotadas por URL.

**JWT** — JSON Web Token. La credencial de autenticación predeterminada.

## K {#k}

**Kb** — Framework de base de conocimiento que impulsa `omnitron kb mcp`.
→ [kb](../utilities/kb.md)

**Kysera** — Kysely + plugins incluidos en `titan-database` —
RLS, borrado lógico (*soft-delete*), marcas de tiempo, auditoría.

## L {#l}

**L1 / L2 cache** — Caché de dos niveles: L1 en proceso (LRU/LFU),
L2 en Redis (duradera).

**Leader election** — Coordinación basada en concesiones (*leases*) de PostgreSQL para el modo clúster
(`discovery: 'postgres'`, `leaseTtlMs` por defecto 15 s, `heartbeatInterval`
por defecto 2 s).

**Lifecycle** — `onInit` → `onStart` → `onStop` → `onDestroy` (`onInit`/`onDestroy` en proveedores; `onStart`/`onStop` en clases `@Module` y hooks de `Application`).

**Logger** — Registrador estructurado basado en pino; módulo integrado.

**Lua maintenance flag** — Indicador a nivel de gateway en Redis; actívalo
para devolver 503 con una página de mantenimiento sin reiniciar.

**Lumen** — Sistema de compilación y publicación de documentos (`@omnitron-dev/lumen`,
`lumen-ast`, `lumen-ui`, `lumen-migrate`, `titan-lumen`).
→ [Resumen de Lumen](../lumen/overview.md)

## M {#m}

**MCP** — Model Context Protocol. Estándar para que los agentes de IA
descubran e invoquen herramientas. El servidor MCP de Omnitron expone 60 herramientas tipadas
(49 herramientas de daemon + 11 herramientas de KB).
→ [MCP](../omnitron/mcp.md)

**MessagePack** — Formato de serialización binario. Formato de transmisión predeterminado
de Netron; preserva Date / Map / Set / BigInt / Error.
→ [msgpack](../utilities/msgpack.md)

**Middleware** — Hook conectable por llamada. Tres etapas:
prepetición / postrespuesta / error.
→ [Middleware](../frontend/netron/middleware.md)

**Module** — Una unidad de composición. Clase con `@Module({...})`.
Declara proveedores + importaciones + exportaciones.

**Module-worker mode** — Modo de lanzamiento por aplicación donde cada
`IProcessEntry` es un fork separado que importa únicamente el archivo de módulo
de ese proceso. Compárese con **classic mode**.

## N {#n}

**Nexus** — El contenedor de DI personalizado que utiliza Titan. Basado en tokens
de clase; admite inyección contextual.

**Netron** — El plano RPC de Titan. El mismo `@Service` sobre cuatro
transportes. → [Netron](../titan/netron)

**Node** — Un proceso de Node.js O BIEN un nodo de flota (máquina).
Se desambigua por contexto.

**`NodeInfo`** — Metadatos por nodo de Discovery: ID, dirección,
servicios, marca de tiempo.

## O {#o}

**`OmnitronDaemon`** — El servicio RPC principal del daemon.
32 métodos: start/stop/restart/scale/inspect/watch/etc.
→ [Referencia de servicios](../omnitron/services-reference.md)

**Operator** — Humano / agente que opera la plataforma mediante CLI /
consola / MCP. También: rol intermedio de RBAC
(`viewer < operator < admin`).

**Orchestrator** — Subsistema dentro del daemon que gestiona el
lanzamiento por aplicación (cargador de bootstrap, compilador ts, observador de archivos,
resolvedor de dependencias, …).
→ [Orchestrator](../omnitron/orchestrator.md)

## P {#p}

**P2C** — Balanceo de carga *power-of-two-choices*. Elige 2 workers
al azar; despacha al menos cargado. Balanceo casi óptimo.

**PaaS** — Plataforma como servicio (*Platform-as-a-Service*). Fly.io / Railway / Render.

**`@PostConstruct`** / **`@PreDestroy`** — Decoradores de ciclo de vida
en métodos.

**`@Process()`** — Marca una clase como un proceso worker de
`titan-pm`.

**`@Public()`** — Expone un método en Netron (núcleo);
marcador de omisión de autenticación (titan-auth); marcador de IPC de worker (titan-pm).
Tres decoradores con efectos distintos — se distinguen por la importación.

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

**Reconciler** — Bucle del subsistema de infraestructura: servicios declarados
frente a contenedores reales; crear / recrear / reiniciar /
eliminar.

**RLS** — Seguridad a nivel de fila (*Row-Level Security*). Funcionalidad de Postgres; el plugin
Kysera de `titan-database` aplica el aislamiento de inquilinos (*tenants*) en la capa SQL.

**Route** — En RPC: nada (los servicios poseen métodos, no URLs).
En la aplicación web: ruta de react-router-dom.

## S {#s}

**Sandbox** — Ámbito de DI aislado por contexto. Se utiliza para
el manejo de peticiones multitenant.

**Schema-aware form** — Patrón `<SchemaProvider>` + `<Field>` de Prism.
El esquema determina el tipo de entrada, la obligatoriedad y las restricciones.

**Service** — Clase con `@Service('name@version')`. Expone
métodos `@Public()` sobre Netron.

**Service descriptor** — Metadatos en tiempo de ejecución sobre un servicio:
nombre, versión, métodos, esquemas. Devuelto por
`getServiceDescriptor`.

**Session** — Sesión de autenticación del usuario. El ID se almacena en Redis bajo
`omni:session:{sid}`; revocación instantánea mediante eliminación.

**Stack** — Entorno con nombre en un proyecto (dev / staging /
prod). Cada uno puede tener sus propias sobrescrituras de infraestructura.

**Stale-while-revalidate** — Estrategia de caché: servir datos obsoletos y actualizarlos
en segundo plano. Las opciones de `titan-cache` con este nombre están declaradas, pero no
se consumen en su implementación actual.

## T {#t}

**TTL** — Tiempo de vida (*Time-to-live*). Usado para entradas de caché, registros
de sesión y latidos de descubrimiento.

**`titan-X`** — Paquete oficial del espacio de trabajo instalable por separado (p. ej.,
`titan-auth`, `titan-cache`).

**Topology** — Declaración por proceso de `expose` /
`access` que controla la malla de servicios entre procesos.

**Transport** — Formato de transporte. Netron habla cuatro: HTTP, WS, TCP,
Unix.

**Tutorial** — El recorrido paso a paso de 6 etapas.
→ [Tutorial](../tutorial)

## U {#u}

**Unix socket** — Mecanismo de IPC local. Plano de gestión predeterminado
del daemon de Omnitron (`~/.omnitron/daemon.sock`).

**Uptime bar** — Visualización de 90 días en verde/amarillo/rojo por nodo
en la aplicación web.

## V {#v}

**`@Validate({ input: schema })`** — Decorador que ejecuta un esquema de zod antes del
cuerpo del método. Una entrada inválida lanza `Errors.validation`.

**Viewer** — El rol RBAC más bajo. Solo lectura: list / inspect /
status / metrics / health / logs.

## W {#w}

**WAL** — Registro de escritura anticipada (*Write-Ahead Log*). Utilizado por `titan-telemetry-relay` para el almacenamiento en búfer duradero.

**Worker pool** — Grupo de procesos multiinstancia con balanceo de carga P2C; gestionado por `titan-pm`.

## Z {#z}

**Zod** — Biblioteca de esquemas. Se utiliza de forma generalizada para validación, configuración y tipos de contrato. Reexportada desde `@omnitron-dev/titan/validation`.

**Zero codegen** — La característica distintiva de la pila: no hay código generado entre el servidor y el cliente; el compilador de TypeScript es la única fuente de verdad.

## Véase también {#see-also}

- [Referencia de paquetes](./packages.md) — cada paquete npm
- [Arquitectura](../foundations/architecture.md) — qué encaja en cada lugar
- [Comparativa](../comparison.md) — términos en contexto frente a otras alternativas
