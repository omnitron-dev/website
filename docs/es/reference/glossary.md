---
sidebar_position: 2
id: "es/reference/glossary"
slug: "/es/docs/reference/glossary"
title: "Glosario"
description: "Cada término utilizado en todo el stack, con referencias cruzadas."
locale: "es"
canonicalId: "reference/glossary"
canonicalSha256: "1e1b60c60f53123b"
---

# Glosario {#glossary}

Términos utilizados en todo el stack. Con referencias cruzadas; haz clic para ir a
la página correspondiente.

## A {#a}

**Application** — El objeto raíz de Titan creado mediante
`Application.create(module, options)`. Posee el contenedor de DI,
los transportes de Netron y los hooks del ciclo de vida.
→ [Application](../titan/application)

**`@Auth(opts)`** — Decorador de método de `@omnitron-dev/titan/decorators`
que restringe una llamada RPC de Netron por rol, permiso o política.
`@Auth({ roles: ['admin'] })`. (`@omnitron-dev/titan-auth` proporciona los decoradores
independientes `@RequireAuth` / `@RequireRole`.)
→ [Autenticación en Netron](../titan/netron/authentication.md)

**`AuthenticationClient`** — Gestor de estado de autenticación del lado del navegador
(de `@omnitron-dev/netron-browser`): almacena tokens,
los renueva automáticamente y los sincroniza entre pestañas.
→ [Autenticación de netron-browser](../frontend/netron/auth.md)

**Autoescalador** — Escalador de pool de workers integrado en `titan-pm`.
Ajusta `instances` en función de la CPU, la profundidad de la cola o la memoria.
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — Retraso exponencial entre intentos de reintento.
`computeBackoff()` es la primitiva compartida.

**`BackendPool`** — Cliente RPC multibackend; enruta llamadas a
diferentes servidores Netron según el patrón del nombre del servicio.
→ [Multibackend](../frontend/netron/multi-backend.md)

**Bloque** — Componente compuesto de alto nivel de Prism — `<AuthBlock>`,
`<DashboardBlock>`, `<DataGridBlock>`.
→ [Bloques de Prism](../frontend/prism/blocks.md)

**Bootstrap** — El punto de entrada por aplicación que exporta
`defineSystem({...})`. El orquestador lo importa para conocer
la topología de procesos de una aplicación.
→ [Configuración](../omnitron/configuration.md)

## C {#c}

**Clave de caché** — `[service, method, args]` para `useQuery`.
Los argumentos se comparan mediante igualdad profunda (deep-equal).

**`@Cacheable`** — Memoriza el valor de retorno de un método en `titan-cache`.

**`cuid`** — Generador de identificadores seguros para URL y resistentes a colisiones.
→ [cuid](../utilities/cuid.md)

**Circuit breaker** — Se dispara tras N fallos consecutivos;
falla rápidamente durante el período de enfriamiento. Pasa a estado semiabierto con una sonda.
→ [Cliente de navegador / Interfaz HTTP fluida](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Modo clásico** — Modo de lanzamiento por aplicación donde un único fork ejecuta el
bootstrap completo de principio a fin. Compárese con el **modo module-worker**.

**Clúster** — Conjunto de daemons de Omnitron con elección de líder y
replicación de estado. Diferente de **flota** (sin elección).
→ [Clúster + Flota](../omnitron/cluster.md)

**`cnf.fp`** — Claim JWT que vincula un token de acceso de corta duración a
un ID de token de actualización de larga duración mediante HMAC. Invalida el token de acceso
inmediatamente cuando rota la cadena de actualización.

**Codegen** — Paso de traducción entre servidor y cliente (por ejemplo,
OpenAPI → TS, protobuf → TS). Este stack utiliza **cero** codegen.

**Contenedor** — El registro de DI; resuelve y almacena en caché los proveedores.
Construido sobre la primitiva Nexus.

**Comprobación de identidad del contenedor** — Guardia en tiempo de arranque que asegura que la
clase `Container` importada por los módulos de una aplicación sea físicamente
la misma clase que la del daemon. Versiones diferentes provocan un
error explícito en lugar de un fallo misterioso.

**Inyección contextual** — Mismo token de DI, diferentes proveedores
seleccionados según el contexto de la petición (multitenant, multientorno).

**Contrato** — La interfaz de servicio en TypeScript. El contrato
entre el servidor y el cliente.

## D {#d}

**Daemon** — El proceso supervisor de larga duración de Omnitron.
Siempre activo; todo lo demás (CLI, webapp) es transitorio.
→ [Daemon](../omnitron/daemon.md)

**Decorador** — Sintaxis de metadatos de TypeScript. `@Service`,
`@Public`, `@Inject`, etc. Impulsa la gramática de DI + Netron.
→ [Catálogo de decoradores](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — Función en `omnitron.config.ts`
que declara el ecosistema (aplicaciones, stacks, infraestructura,
supervisión).

**`defineSystem(definition)`** — Función en el `bootstrap.ts` de cada aplicación
que declara la topología de procesos (`IProcessEntry[]`).

**DI** — Inyección de dependencias. El contenedor resuelve dependencias
declaradas mediante constructor o `@Inject(token)`.

**Descubrimiento** — Primitiva de descubrimiento de servicios (`titan-discovery`).
Registro respaldado por Redis con heartbeats; compatible con múltiples pods.

**DLQ** — Cola de mensajes muertos (Dead-letter queue). Las notificaciones fallidas terminan aquí para
su inspección manual.

**DTO** — Objeto de transferencia de datos (Data Transfer Object). Una estructura tipada devuelta por un
método RPC.

## E {#e}

**Ecosistema** — Configuración de proyecto de nivel superior (`omnitron.config.ts`).
Enumera aplicaciones, stacks, supervisión e infraestructura.

**Edge** — Entornos de ejecución diseñados para peticiones de corta duración cerca de los usuarios
(Cloudflare Workers, Deno Deploy). No soportado por el daemon de
Omnitron (solo Node).

**Bus de eventos** — Distribución de eventos entre servicios. `titan-events`
incluye un bus en proceso; `titan-notifications` añade entrega duradera
entre procesos.

## F {#f}

**Arquitectura fan-out** — Forma de producción: una aplicación de identidad
+ N aplicaciones especialistas que comparten JWT + registro de sesiones en Redis.

**`<Field>`** — Espacio de nombres de campos de formulario de Prism vinculados a RHF (`Field.Text`,
`Field.Select`, …), combinado con `zodResolver` y constructores opcionales de
validación localizada `<SchemaProvider>`.

**Flota** — Inventario de daemons remotos direccionados por alias.
Distinto de **clúster** (que añade elección de líder).

**`forFeature(...)`** — Fábrica de módulos que añade configuración adicional
por funcionalidad (repositorios, indicadores, clientes con nombre) después de
`forRoot`.

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** —
Fábrica de módulos de nivel superior. Configuración síncrona frente a asíncrona.

**`forWorker(...)`** — Fábrica específica de `titan-notifications` para
el pod worker (frente al pod productor).

## G {#g}

**Gateway** — Proxy inverso OpenResty/Lua incluido con Omnitron.
Se aprovisiona por stack; soporta modo de mantenimiento en Lua.

**Glosario** — Esta página.

## H {#h}

**Sonda de estado** — Comprobación Live/Ready que devuelve el estado del
servicio. Impulsada por los indicadores de `titan-health`.

**Hook** — Callback del ciclo de vida (`beforeStart`, `afterStart`,
`onHealthCheck`, etc.) declarado en `IAppDefinition` /
`IProcessEntry`.

## I {#i}

**Subsistema de infraestructura** — Aprovisionador declarativo de Omnitron
para Postgres / Redis / S3 / contenedores personalizados.
→ [Infraestructura](../omnitron/infrastructure.md)

**`@Inject(token)`** — Decorador de DI que marca un parámetro o
propiedad para resolución basada en token.

**`@Injectable()`** — Decorador de clase que marca una clase como
instanciable mediante DI.

**`IProcessEntry`** — Especificación por proceso en `defineSystem`.
Se convierte en exactamente un fork (o N si `instances > 1`).

## J {#j}

**JWKS** — Conjunto de claves web JSON (JSON Web Key Set). Claves públicas usadas para verificar
JWT RS256; rotadas por URL.

**JWT** — JSON Web Token. La credencial de autenticación predeterminada.

## K {#k}

**Kb** — Framework de base de conocimiento que impulsa `omnitron kb mcp`.
→ [kb](../utilities/kb.md)

**Kysera** — Kysely + plugins incluidos en `titan-database` —
RLS, borrado lógico (soft-delete), marcas de tiempo y auditoría.

## L {#l}

**Caché L1 / L2** — Caché de dos niveles: L1 en proceso (LRU/LFU),
L2 en Redis (duradera).

**Elección de líder** — Coordinación basada en concesiones (leases) de PostgreSQL para el modo clúster
(`discovery: 'postgres'`, `leaseTtlMs` predeterminado de 15 s, `heartbeatInterval`
predeterminado de 2 s).

**Ciclo de vida** — `onInit` → `onStart` → `onStop` → `onDestroy` (`onInit`/`onDestroy` en proveedores; `onStart`/`onStop` en clases `@Module` y hooks de `Application`).

**Logger** — Registrador estructurado basado en pino; módulo integrado.

**Indicador de mantenimiento en Lua** — Interruptor a nivel de gateway en Redis; actívalo
para devolver 503 con una página de mantenimiento sin reiniciar.

**Lumen** — Sistema de compilación y publicación de documentos (`@omnitron-dev/lumen`,
`lumen-ast`, `lumen-ui`, `lumen-migrate`, `titan-lumen`).
→ [Descripción general de Lumen](../lumen/overview.md)

## M {#m}

**MCP** — Protocolo de Contexto de Modelo (Model Context Protocol). Estándar para que los agentes de IA
descubran y llamen herramientas. El servidor MCP de Omnitron expone 62 herramientas tipadas
(51 herramientas del daemon + 11 herramientas de KB).
→ [MCP](../omnitron/mcp.md)

**MessagePack** — Formato de serialización binario. Formato de transmisión predeterminado de
Netron; preserva Date / Map / Set / BigInt / Error.
→ [msgpack](../utilities/msgpack.md)

**Middleware** — Hook acoplable por llamada. Tres etapas:
pre-petición / post-respuesta / error.
→ [Middleware](../frontend/netron/middleware.md)

**Módulo** — Una unidad de composición. Clase con `@Module({...})`.
Declara proveedores + importaciones + exportaciones.

**Modo module-worker** — Modo de lanzamiento por aplicación donde cada
`IProcessEntry` es un fork independiente que importa únicamente el archivo de
módulo de ese proceso. Compárese con el **modo clásico**.

## N {#n}

**Nexus** — El contenedor de DI personalizado que utiliza Titan. Basado en
tokens de clase; soporta inyección contextual.

**Netron** — El plano RPC de Titan. El mismo `@Service` sobre cuatro
transportes. → [Netron](../titan/netron)

**Nodo** — Bien un proceso de Node.js O un nodo de flota (máquina).
Se desambigua por contexto.

**`NodeInfo`** — Metadatos por nodo de Discovery: ID, dirección,
servicios, marca de tiempo.

## O {#o}

**`OmnitronDaemon`** — El servicio RPC principal del daemon.
32 métodos: start/stop/restart/scale/inspect/watch/etc.
→ [Referencia de servicios](../omnitron/services-reference.md)

**Operador** — Humano / agente que opera la plataforma mediante CLI /
consola / MCP. También: rol intermedio de RBAC
(`viewer < operator < admin`).

**Orquestador** — Subsistema dentro del daemon que gestiona el
lanzamiento por aplicación (cargador de bootstrap, ts-compiler, file-watcher,
dependency-resolver, …).
→ [Orquestador](../omnitron/orchestrator.md)

## P {#p}

**P2C** — Balanceo de carga por elección entre dos opciones (Power-of-two-choices). Elige 2 workers
aleatorios; envía al menos cargado. Balanceo casi óptimo.

**PaaS** — Plataforma como servicio (Platform-as-a-Service). Fly.io / Railway / Render.

**`@PostConstruct`** / **`@PreDestroy`** — Decoradores del ciclo de vida
en métodos.

**`@Process()`** — Marca una clase como un proceso worker de
`titan-pm`.

**`@Public()`** — Expone un método en Netron (core);
marcador de omisión de autenticación (titan-auth); marcador de IPC de worker (titan-pm).
Tres decoradores, efectos diferentes — distinguidos por la importación.

**Pilar** — Capa de nivel superior del stack: Titan, Netron,
Prism, Lumen, Omnitron.

**`<PrismProvider>`** — Proveedor raíz para los componentes de Prism;
configura el tema de MUI, snackbar, etc.

## Q {#q}

**Caché de consultas** — Caché consciente de React de netron-react construida sobre
QueryCache. Impulsa `useQuery` / `useMutation`.

## R {#r}

**RBAC** — Control de acceso basado en roles (Role-Based Access Control). Tres roles integrados:
viewer, operator, admin.

**Reconciliador** — Bucle del subsistema de infraestructura: servicios declarados
frente a contenedores reales; crear / recrear / reiniciar /
eliminar.

**RLS** — Seguridad a nivel de fila (Row-Level Security). Característica de Postgres; el plugin Kysera de
`titan-database` aplica el aislamiento de inquilinos en la capa SQL.

**Ruta** — En RPC: nada (los servicios poseen métodos, no URLs).
En la webapp: ruta de react-router-dom.

## S {#s}

**Sandbox** — Ámbito de DI aislado por contexto. Usado para el
manejo de peticiones multitenant.

**Formulario consciente del esquema** — Patrón `<SchemaProvider>` + `<Field>` de
Prism. El esquema determina el tipo de entrada, si es obligatorio y las restricciones.

**Servicio** — Clase con `@Service('name@version')`. Expone
métodos `@Public()` a través de Netron.

**Descriptor de servicio** — Metadatos en tiempo de ejecución sobre un servicio:
nombre, versión, métodos, esquemas. Devuelto por
`getServiceDescriptor`.

**Sesión** — Sesión de autenticación de usuario. ID almacenado en Redis bajo
`omni:session:{sid}`; revocación instantánea mediante eliminación.

**Stack** — Entorno con nombre en un proyecto (dev / staging /
prod). Cada uno puede tener sus propias anulaciones de infraestructura.

**Stale-while-revalidate** — Estrategia de caché: servir datos obsoletos y actualizar
en segundo plano. Las opciones de `titan-cache` con este nombre están declaradas pero no son
consumidas por su implementación actual.

## T {#t}

**TTL** — Tiempo de vida (Time-to-live). Usado para entradas de caché, registros de
sesión y heartbeats de descubrimiento.

**`titan-X`** — Paquete oficial del workspace instalable por separado (por ejemplo,
`titan-auth`, `titan-cache`).

**Topología** — Declaración por proceso de `expose` /
`access` que controla la malla de servicios entre procesos.

**Transporte** — Formato de transmisión. Netron habla cuatro: HTTP, WS, TCP,
Unix.

**Tutorial** — El recorrido de 6 pasos.
→ [Tutorial](../tutorial)

## U {#u}

**Socket Unix** — Mecanismo de IPC local. Plano de gestión predeterminado del
daemon de Omnitron (`~/.omnitron/daemon.sock`).

**Barra de disponibilidad** — Visualización de 90 días en verde/amarillo/rojo por nodo
en la webapp.

## V {#v}

**`@Validate({ input: schema })`** — Decorador que ejecuta un esquema zod antes
del cuerpo del método. Una entrada incorrecta lanza `Errors.validation`.

**Viewer** — El rol de RBAC más bajo. Solo lectura: listar / inspeccionar /
estado / métricas / salud / registros.

## W {#w}

**WAL** — Write-Ahead Log (registro de escritura anticipada). Utilizado por `titan-telemetry-relay` para
el almacenamiento en búfer duradero.

**Worker pool** — Grupo de procesos multiinstancia con balanceo de carga
P2C; gestionado por `titan-pm`.

## Z {#z}

**Zod** — Biblioteca de esquemas. Utilizada de forma generalizada para
validación, configuración y tipos de contrato. Reexportada desde
`@omnitron-dev/titan/validation`.

**Zero codegen** — La propiedad distintiva del stack: no hay código
generado entre el servidor y el cliente; el compilador de TypeScript
es la única fuente de verdad.

## Véase también {#see-also}

- [Referencia de paquetes](./packages.md) — cada paquete npm
- [Arquitectura](../foundations/architecture.md) — qué encaja en cada lugar
- [Comparación](../comparison.md) — términos en contexto de alternativas
