---
sidebar_position: 4
id: "es/troubleshooting"
slug: "/es/docs/troubleshooting"
title: "Preguntas frecuentes + Solución de problemas"
description: "Preguntas frecuentes y obstáculos habituales en todo el stack."
locale: "es"
canonicalId: "troubleshooting"
canonicalSha256: "98c6f2d1c2c82be0"
---

# Preguntas frecuentes + Solución de problemas {#faq-troubleshooting}

Para errores `E401`, versiones de paquetes faltantes, integridad del archivo de bloqueo o errores de antigüedad mínima de lanzamiento, comienza por el [diagnóstico del registro](./getting-started/package-registry.md#troubleshooting).

Las preguntas y los errores que surgen con mayor frecuencia. Cada página
de módulo incluye una sección de «Antipatrones»; esta página recopila
los de carácter transversal.

## Preguntas frecuentes {#faq}

### ¿Por qué decoradores? {#why-decorators}

Titan lee las declaraciones de servicios, módulos e inyecciones desde decoradores de TypeScript. Para la configuración publicada, habilita `experimentalDecorators` y `emitDecoratorMetadata` e importa `reflect-metadata` antes del arranque. Los tokens explícitos identifican las interfaces en tiempo de ejecución. [Inicio rápido](./getting-started/quickstart.md) · [Inyección de dependencias](./titan/di/overview.md)

### ¿Por qué un contenedor de inyección de dependencias propio (Nexus)? {#why-a-custom-di-container-nexus}

Nexus gestiona los proveedores dentro de Titan. Un token identifica qué resolver, un proveedor describe cómo construirlo y el alcance controla cuánto tiempo vive la instancia. Un pool de base de datos puede vivir durante todo el ciclo de vida de la aplicación, mientras que un contexto de solicitud pertenece a una única llamada. [Declaraciones de proveedores](./titan/di/providers.md) · [Alcances](./titan/di/scopes.md)

### ¿Por qué MessagePack en lugar de JSON para el transporte? {#why-messagepack-over-json-for-the-wire}

El protocolo binario de Netron utiliza MessagePack. Ambos extremos deben acordar los tipos de extensión cuando un valor requiere más que un número, una cadena, un objeto o un arreglo simples. Titan registra códecs para valores como `Date`, `Map` y `BigInt`. El tamaño codificado depende de los mensajes reales. [Tipos de transporte y códigos de extensión](./titan/netron/serialization.md)

### ¿Por qué un único daemon y no sidecars por aplicación? {#why-one-daemon-not-per-app-sidecars}

Cada nodo expone un único plano de control para las aplicaciones registradas. La CLI y la Consola utilizan Netron para leer el estado y solicitar operaciones del ciclo de vida. Con la ejecución residente, el propietario mantiene los procesos de la aplicación y el guardián supervisa el backend. Esto permite que un reemplazo del backend preserve las aplicaciones en ejecución. [Arquitectura ilustrada del nodo](./omnitron/architecture.md) · [Reemplazo del backend](./omnitron/backend-handoff.md)

### ¿Por qué un monorepo? {#why-monorepo}

El espacio de trabajo permite a los responsables modificar conjuntamente el contrato de un servicio, su cliente y sus pruebas. Las aplicaciones en repositorios separados pueden publicar sus tipos compartidos como un paquete. Cualquiera de las dos organizaciones sigue requiriendo un plan de compatibilidad cuando el cliente y el servidor se despliegan de forma independiente. [Estructura del espacio de trabajo](./foundations/monorepo.md)

### ¿Está Titan listo para producción? {#is-titan-production-ready}

Evalúa las rutas de las que depende tu aplicación. Pon a prueba el arranque, el cierre ordenado, las dependencias fallidas, las migraciones y la recuperación bajo una carga representativa. La guía de preparación enumera las comprobaciones y la página de compatibilidad identifica los entornos de ejecución compatibles. [Preparación para producción](./deployment/production-readiness.md) · [Compatibilidad](./reference/compatibility.md)

### ¿Por qué no existe el módulo X? {#why-isnt-there-x-module}

El [mapa de módulos](./titan/modules/module-map.mdx) enumera las integraciones publicadas y sus responsabilidades. Para una capacidad específica de una aplicación, declara sus proveedores, dependencias y ciclo de vida como un módulo de Titan. [Crear un módulo](./titan/modules-system/authoring-modules.md)

### ¿Puedo usar Bun o Deno? {#can-i-use-bun-or-deno}

El daemon de Omnitron se ejecuta sobre Node.js. Algunos paquetes de biblioteca también prueban determinadas API en Bun y Deno. Comprueba la combinación de paquete y entorno de ejecución que importa tu aplicación. [Cobertura entre entornos de ejecución](./testing/cross-runtime.md) · [Compatibilidad](./reference/compatibility.md)

### ¿Cómo funcionan los precios y las licencias? {#how-does-pricing--licensing-work}

El repositorio público de Omnitron cuenta con licencia MIT. Su licencia establece los términos para usar y distribuir el código. El alojamiento, los dominios y cualquier servicio externo que habilites suponen costes independientes. [Licencia](https://github.com/omnitron-dev/omni/blob/v0.4.48/LICENSE)

### ¿Cuándo NO debería usar este stack? {#when-should-i-not-use-this-stack}

Elige los paquetes que tu proyecto necesita. Lumen puede publicar un sitio estático en un alojamiento web convencional. Xec puede ejecutar una única automatización de forma independiente. Un navegador puede llamar a Netron mediante `netron-browser` sin React. El supervisor resulta útil cuando buscas un plano de control persistente para procesos e infraestructura. [Casos de uso de Lumen](./lumen/use-cases.md) · [Plantillas de proyecto](./omnitron/projects.md#choose-a-project) · [Compatibilidad](./reference/compatibility.md)

## Solución de problemas {#troubleshooting}

### "Cannot resolve token X" {#cannot-resolve-token-x}

El contenedor no pudo encontrar un proveedor para el token `X`. Causas:

| Causa | Solución |
| ----- | --- |
| Módulo no importado | Añádelo a `imports: [...]` del módulo padre |
| Falta el proveedor | Añade `{provide: TOKEN, useClass: ...}` a `providers: [...]` |
| Dependencia circular | Inspecciona la ruta de dependencias y extrae el proveedor compartido o introduce un límite explícito |
| Dos versiones de `@omnitron-dev/titan` instaladas | `pnpm why @omnitron-dev/titan` — debería informar una única versión resuelta |
| Referencia de módulo incorrecta (p. ej., importar la aplicación `Foo` cuando el servicio está en `Bar`) | Usa `app.resolve(TOKEN)` para inspeccionar y luego rastrea las declaraciones |

### "Container class identity mismatch" {#container-class-identity-mismatch}

Ves este error al iniciar una aplicación bajo el modo
module-worker de Omnitron:

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

Causa: la aplicación fijó una versión distinta de `@omnitron-dev/titan`
que la del daemon, **o** el espacio de trabajo tiene `node_modules`
paralelos que se resuelven de forma diferente.

Solución: ejecuta `pnpm dedupe` y luego `pnpm why @omnitron-dev/titan` — debe
devolver una única versión resuelta. Si no es así, alinea los rangos de
peer-dependency entre los paquetes.

### La aplicación arranca, pero la primera petición se queda colgada {#app-boots-but-first-request-hangs}

Es probable que un servicio pesado aún no se haya inicializado. Realiza una
carga anticipada en `afterCreate`:

```typescript
hooks: {
  afterCreate: async (app) => {
    await app.container.resolveAsync(HEAVY_SERVICE_TOKEN);
    // ... auth wiring ...
  },
}
```

Consulta [Buenas prácticas / Carga anticipada de servicios pesados](./omnitron/best-practices.md#eager-loading-heavy-services).

### El observador se dispara constantemente en desarrollo {#watcher-fires-constantly-in-dev}

Primero identifica el observador. Las aplicaciones bootstrap utilizan el grafo de
importación de esbuild; las aplicaciones basadas en comandos utilizan el
observador del sistema de archivos. Los archivos de prueba, las dependencias y
los directorios de salida generados son ignorados por defecto por el observador
del sistema de archivos, incluidos `node_modules`, `dist`, `.turbo`, `coverage` y `.next`.

Las exclusiones adicionales son **segmentos de ruta**, no expresiones glob:

```typescript
watch: {
  directory: './apps/api',
  ignore: ['generated-assets'],
}
```

No uses `**/dist/**`: no es un segmento coincidente. Inspecciona la ruta
modificada en el registro y elimina el observador redundante en lugar de
observar la salida generada de los paquetes externos de una aplicación
bootstrap. Consulta [desarrollo con espacio de trabajo compartido](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps).

### Un paquete fuente del espacio de trabajo falla al leer una definición de bootstrap {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

Si un paquete que exporta código fuente importa un módulo hermano `.js` que
solo existe como TypeScript, la carga simple con Node es insuficiente. El lector
de definiciones debe compilar ese grafo del espacio de trabajo con la misma
política que el empaquetador de la aplicación. Los decoradores y las propiedades
de parámetros también requieren compilación; cambiar simplemente una extensión de
importación no resuelve ese contrato.

Comprueba el propietario activo así como el backend con `omnitron backend status`.
Un traspaso de backend preserva el código cargado del propietario. Verifica la
ruta de código fuente de desarrollo frente al runtime exacto del propietario
antes de iniciar cargas de trabajo; mantén cualquier reemplazo necesario del
propietario sujeto a un plan concreto de pausa y reversión. No copies archivos
JavaScript en directorios de código fuente ni sustituyas una versión fija
afirmando que la observación de código fuente del backend está habilitada.

### "Daemon already running" {#daemon-already-running}

Ejecuta `omnitron backend status` y `omnitron status` para identificar el backend
que atiende las peticiones, su propietario y las aplicaciones en ejecución. Un
identificador de proceso por sí solo no puede establecer la propiedad tras un
reinicio. Para una actualización de runtime interrumpida, inspecciona el plan
guardado con `omnitron runtime update status`; su recibo identifica la acción de
recuperación compatible. [Ciclo de vida del daemon](./omnitron/daemon.md) · [Actualizaciones del runtime](./omnitron/cli.md#local-runtime-updates)

### Oscilación de latidos (heartbeat) o descubrimiento {#heartbeat--discovery-flapping}

Identifica la capa que informó la pérdida. `omnitron node check` prueba la
conexión del nodo registrado. Una aplicación que utiliza Titan Discovery mantiene
su propio heartbeat y TTL en su registro. Compara los intervalos reales entre
latidos, la latencia del registro y el TTL configurado antes de modificar sus
umbrales. [Ajuste del TTL de Discovery](./titan/modules/discovery.mdx#ttl-tuning-guide)

### La compilación falla con "broken anchor" {#build-fails-with-broken-anchor}

Los enlaces Markdown de Lumen usan IDs de ancla de encabezado derivados
de los encabezados. Si enlazas a `#someAnchor` pero el encabezado es
`## Some long heading`, el ancla es `#some-long-heading`.

Solución: haz coincidir el slug autogenerado. Ejecuta la compilación; la
advertencia muestra la ruta resuelta.

### Un componente de React se vuelve a renderizar con demasiada frecuencia {#react-component-re-renders-too-often}

Primero distingue un renderizado de React de una petición de red utilizando el
panel Network del navegador. Netron React deriva la clave de caché a partir del
servicio, el método y los argumentos serializados. Un arreglo recién asignado que
contiene los mismos valores puede seguir identificando la misma consulta.

Si una petición se repite, comprueba la clave, los remontajes del componente,
`staleTime`, la invalidación y la configuración de revalidación. Si la clave y el
recuento de peticiones son estables, utiliza el perfilador de React para
encontrar el estado o el renderizado del padre que cambió. [Caché de consultas y opciones de revalidación](./frontend/netron/caching.md#cache-key)

### Error de TypeScript "Type X is not assignable to type Y" tras un cambio en el servidor {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

Compara los argumentos y el tipo de retorno del llamador con la nueva
declaración del servicio. Actualiza el consumidor y sus pruebas de acuerdo con
el contrato previsto. Si los clientes y servidores se despliegan por separado,
introduce una transición compatible antes de exigir la nueva forma. [Contratos de servicio](./titan/netron/services.md)

### "Maximum call stack exceeded" en el middleware {#maximum-call-stack-exceeded-in-middleware}

Middleware recursivo — normalmente un middleware que llama a `next()`
y vuelve a entrar en el mismo middleware (guarda olvidada, reintento
infinito).

Solución: limita los reintentos y asegúrate de que `next()` se llame exactamente
una vez por invocación.

### La aplicación web muestra ChunkLoadError después de desplegar {#webapp-shows-chunkloaderror-after-deploy}

El HTML antiguo almacenado en la caché del navegador de un usuario intenta
obtener fragmentos JS eliminados de la compilación anterior.

Soluciones (combina ambas):
1. **Mantén en línea los fragmentos con hash anteriores entre versiones:** conserva
   los recursos de la compilación anterior en el conjunto inmutable de recursos
   estáticos del host mediante `omnitron --json fleet publish-assets` (o
   `carryPreviousBuildForward` / `publishLocalAssets` — consulta
   [Conjuntos inmutables de recursos estáticos](./omnitron/releases.md#immutable-static-asset-pools))
   y sirve un `404` real con `Cache-Control: no-store` para los recursos faltantes
   en lugar de un fallback HTML de SPA.
2. **Recupérate de forma limpia en el navegador:** utiliza `useUpdateMonitor` /
   `isChunkLoadError` de Prism (o un listener global de `error`/`unhandledrejection`)
   para recargar la página una vez por sesión cuando un paquete activo sea
   reemplazado.

### El ingress del host queda bloqueado en `recoveryPending` o en conflicto de generación {#host-ingress-recovery-pending}

Un comando `omnitron infra ingress configure`, `apply`, `restore`,
`rollback-takeover` o `remove` interrumpido deja un diario de publicación
duradero, o bien otro operador avanzó la generación del ingress del host antes
de que se ejecutara tu `apply`.

- Inspecciona primero el estado: `omnitron --json infra ingress status`
  (`generation`, `observedGeneration`, `ownerRevisions`, `recoveryPending`).
- Si `recoveryPending` es true después de un fallo o una recarga fallida,
  reconcilia explícitamente el diario con `omnitron --json infra ingress recover`
  antes de reintentar cualquier despliegue.
- Ante un conflicto de generación, vuelve a leer el estado, vuelve a ejecutar
  `infra ingress validate` con el nuevo `expectedGeneration` y aplica únicamente
  el manifiesto de propietario de tu `(project, stack, app)`. Consulta
  [Ingress público gestionado por el host](./omnitron/infrastructure.md#host-owned-public-ingress).

### Actualización del backend o recarga de la puerta de enlace local bloqueada tras una interrupción {#backend-upgrade-recovery}

- Si un backend candidato falló después de publicar su certificado o salió bajo
  una retención `unconfirmed`, inspecciona el plan de recuperación con
  `omnitron backend installation --recovery` y
  `omnitron backend recover <checkpoint> --certified-candidate --check` (o
  `omnitron backend recover --current-state --check`), y luego aplica únicamente
  el resumen de revisión coincidente (`--review <digest>`). Consulta
  [Traspaso de backend](./omnitron/backend-handoff.md).
- Si un reinicio local de Docker rompió el cableado upstream de la puerta de
  enlace en un checkout sin cambios, previsualiza la recuperación con
  `omnitron stack revalidate <project> <stack> --checkout-restart` y aplica el
  resumen de revisión coincidente (`--review <sha256>`). Cuando también apliques
  un cambio de `lua/*.lua` entre dos SHAs de Git completos distintos, previsualiza
  con `omnitron stack reload-gateway <project> <stack> --from <A> --to <B> --revalidate`
  y aplica con `--review <sha256>`.

### Redis "ECONNREFUSED" al arrancar en desarrollo {#redis-econnrefused-on-dev-boot}

El contenedor de infraestructura no está levantado. Puedes usar:

- `omnitron up` (aprovisiona automáticamente la infraestructura).
- `omnitron infra up` (solo infraestructura).
- Comprueba con `omnitron infra status` (alias `ps`).

### Migración de base de datos bloqueada {#database-migration-locked}

El ejecutor no pudo adquirir su bloqueo de migración. Comprueba el despliegue ya
en curso e inspecciona el estado de la migración para la misma base de datos. En
PostgreSQL, `pg_locks` identifica a los titulares de bloqueos consultivos y
`pg_stat_activity` identifica sus sesiones. Los bloqueos consultivos a nivel de
sesión se liberan cuando finaliza la conexión titular. `pg_advisory_unlock_all()`
afecta únicamente a la sesión que lo invoca.

Deja que la migración activa termine o utiliza el procedimiento de recuperación
del despliegue propietario. Una vez que el titular haya terminado, verifica el
historial de migraciones y las sumas de comprobación antes de reintentar. [Migraciones de Omnitron](./omnitron/migrations.md) · [Bloqueos consultivos de PostgreSQL](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### "Health probe times out" {#health-probe-times-out}

El endpoint de salud tarda más que `health.timeout`
(por defecto 5 s).

Causas:
- La sonda ejecuta una consulta real a la BD — debería usar el resumen de salud
  en caché.
- Un indicador se queda colgado — ejecuta `omnitron health-check <app>` para
  obtener el informe detallado por sonda y encontrar el indicador lento.

Solución: almacena previamente en caché el resultado de salud; establece tiempos
de espera límite por indicador.

### "JWT expired", pero acabo de iniciar sesión {#jwt-expired-but-i-just-signed-in}

Compara la hora del verificador con la del servicio emisor y contrasta las
reclamaciones de expiración e inicio de validez del token con la tolerancia de
desfase configurada. Mantén el token dentro de las herramientas de confianza de
la aplicación. Corrige primero la deriva del reloj y luego revisa el tiempo de
vida del token de acceso y la gestión de refresco. [Emisión y rotación de tokens](./auth/token-issuance.md)

### El comando de la CLI no devuelve nada {#cli-command-returns-nothing}

Usa `--json` para ver la salida sin procesar. La mayoría de los comandos omiten
la salida si no hay nada que mostrar.

```bash
omnitron --json status
```

### El pull request falla en CI por una prueba no relacionada {#pull-request-fails-ci-on-unrelated-test}

Comprueba si existe estado compartido entre pruebas. Causas frecuentes:
- `vi.useFakeTimers()` sin restaurar — se filtra a la siguiente prueba.
- Estado simulado de singleton — ejecuta `vi.clearAllMocks()` en `beforeEach`.
- Fila de BD sobrante de una prueba sin rollback.
- Escrituras en el sistema de archivos fuera de `tmp/`.

Ejecuta la prueba fallida de forma aislada: `vitest run path/to/file.test.ts -t 'test name'`.

## Dónde buscar a continuación {#where-to-look-next}

Si la pregunta anterior no ayudó:

| Síntoma | Página |
| ------- | ---- |
| Problema específico de un módulo | La página del módulo → sección "Anti-patterns" |
| Problema de RPC / cableado | [Transportes de Netron](./frontend/netron/transports.md) + [errores](./frontend/netron/errors.md) |
| Problema de autenticación | [Autenticación y RBAC](./omnitron/auth-rbac.md) |
| El daemon no arranca | [Daemon](./omnitron/daemon.md) |
| Problema con pruebas | [Pruebas](./testing/index.md) |
| Lentitud / CPU elevada | [Observabilidad](./omnitron/observability.md) |
| Infraestructura (Postgres/Redis) | [Infraestructura](./omnitron/infrastructure.md) |
| El componente se renderiza mal | [Componentes de Prism](./frontend/prism/components.md) |
| Quieres contribuir con una corrección | [Cómo contribuir](./community/contributing.md) |

## Véase también {#see-also}

- [Comparativa](./comparison.md) — contexto sobre «por qué esta pila tecnológica»
- [Buenas prácticas](./omnitron/best-practices.md) — patrones que
  previenen la mayoría de los problemas anteriores
- [Arquitectura](./foundations/architecture.md) — cómo se componen las capas
