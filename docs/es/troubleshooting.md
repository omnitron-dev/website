---
sidebar_position: 4
id: "es/troubleshooting"
slug: "/es/docs/troubleshooting"
title: "Preguntas frecuentes y solución de problemas"
description: "Preguntas frecuentes y obstáculos habituales en todo el stack."
locale: "es"
canonicalId: "troubleshooting"
canonicalSha256: "bbb794b5c7288622"
---

# Preguntas frecuentes y solución de problemas {#faq-troubleshooting}

Para errores `E401`, versiones de paquetes faltantes, integridad del archivo de bloqueo o un error de antigüedad mínima de publicación, comienza por el [diagnóstico del registro](./getting-started/package-registry.md#troubleshooting).

Las preguntas y los errores que aparecen con más frecuencia. Cada página
de módulo incluye una sección de «Antipatrones»; esta página reúne
los transversales.

## Preguntas frecuentes {#faq}

### ¿Por qué decoradores? {#why-decorators}

Titan lee las declaraciones de servicios, módulos e inyecciones a partir de decoradores de TypeScript. Para la configuración publicada, habilita `experimentalDecorators` y `emitDecoratorMetadata` e importa `reflect-metadata` antes de iniciar la aplicación. Los tokens explícitos identifican las interfaces en tiempo de ejecución. [Inicio rápido](./getting-started/quickstart.md) · [Inyección de dependencias](./titan/di/overview.md)

### ¿Por qué un contenedor de DI personalizado (Nexus)? {#why-a-custom-di-container-nexus}

Nexus gestiona los proveedores dentro de Titan. Un token identifica qué resolver, un proveedor describe cómo construirlo y el ámbito controla cuánto tiempo vive la instancia. Un pool de conexiones a base de datos puede vivir durante todo el ciclo de vida de la aplicación, mientras que un contexto de solicitud pertenece a una sola llamada. [Declaraciones de proveedores](./titan/di/providers.md) · [Ámbitos](./titan/di/scopes.md)

### ¿Por qué MessagePack en lugar de JSON para el transporte? {#why-messagepack-over-json-for-the-wire}

El protocolo binario de Netron utiliza MessagePack. Ambos extremos deben acordar los tipos de extensión cuando un valor necesita algo más que un número, cadena, objeto o arreglo simple. Titan registra códecs para valores como `Date`, `Map` y `BigInt`. El tamaño codificado depende de los mensajes reales. [Tipos de transporte y códigos de extensión](./titan/netron/serialization.md)

### ¿Por qué un único demonio y no sidecars por aplicación? {#why-one-daemon-not-per-app-sidecars}

Cada nodo expone un único plano de control para las aplicaciones registradas. La CLI y Console utilizan Netron para leer el estado y solicitar operaciones del ciclo de vida. Con la ejecución residente, el propietario mantiene los procesos de las aplicaciones y el guardián supervisa el backend. Esto permite que un reemplazo del backend preserve las aplicaciones en ejecución. [Arquitectura ilustrada del nodo](./omnitron/architecture.md) · [Reemplazo del backend](./omnitron/backend-handoff.md)

### ¿Por qué un monorrepositorio? {#why-monorepo}

El espacio de trabajo permite a los responsables de mantenimiento modificar juntos el contrato de un servicio, su cliente y sus pruebas. Las aplicaciones en repositorios separados pueden publicar sus tipos compartidos como un paquete. En ambos diseños sigue siendo necesario un plan de compatibilidad cuando el cliente y el servidor se despliegan de forma independiente. [Estructura del espacio de trabajo](./foundations/monorepo.md)

### ¿Titan está listo para producción? {#is-titan-production-ready}

Evalúa las rutas de las que depende tu aplicación. Pon a prueba el arranque, el apagado ordenado, los fallos de dependencias, las migraciones y la recuperación bajo una carga representativa. La guía de preparación enumera las comprobaciones y la página de compatibilidad identifica los entornos de ejecución compatibles. [Preparación para producción](./deployment/production-readiness.md) · [Compatibilidad](./reference/compatibility.md)

### ¿Por qué no existe el módulo X? {#why-isnt-there-x-module}

El [mapa de módulos](./titan/modules/module-map.mdx) enumera las integraciones publicadas y sus responsabilidades. Para una capacidad específica de la aplicación, declara sus proveedores, dependencias y ciclo de vida como un módulo de Titan. [Crear un módulo](./titan/modules-system/authoring-modules.md)

### ¿Puedo usar Bun o Deno? {#can-i-use-bun-or-deno}

El demonio de Omnitron se ejecuta en Node.js. Algunos paquetes de biblioteca también prueban determinadas API en Bun y Deno. Comprueba la combinación de paquete y entorno de ejecución que importa tu aplicación. [Cobertura entre entornos de ejecución](./testing/cross-runtime.md) · [Compatibilidad](./reference/compatibility.md)

### ¿Cómo funcionan los precios y las licencias? {#how-does-pricing--licensing-work}

El repositorio público de Omnitron cuenta con licencia MIT. Su licencia otorga los términos para usar y distribuir el código. El alojamiento, los dominios y cualquier servicio externo que habilites son costos independientes. [Licencia](https://github.com/omnitron-dev/omni/blob/v0.4.45/LICENSE)

### ¿Cuándo NO debería usar este stack? {#when-should-i-not-use-this-stack}

Elige los paquetes que tu proyecto necesita. Lumen puede publicar un sitio estático en un alojamiento web convencional. Xec puede ejecutar una única automatización de forma independiente. Un navegador puede llamar a Netron mediante `netron-browser` sin React. El supervisor resulta pertinente cuando necesitas un plano de control persistente para procesos e infraestructura. [Casos de uso de Lumen](./lumen/use-cases.md) · [Plantillas iniciales de proyecto](./omnitron/projects.md#choose-a-project) · [Compatibilidad](./reference/compatibility.md)

## Solución de problemas {#troubleshooting}

### Error "Cannot resolve token X" {#cannot-resolve-token-x}

El contenedor no pudo encontrar un proveedor para el token `X`. Causas:

| Causa | Solución |
| ----- | -------- |
| Módulo no importado | Agrégalo a `imports: [...]` del módulo padre |
| Proveedor faltante | Agrega `{provide: TOKEN, useClass: ...}` a `providers: [...]` |
| Dependencia circular | Inspecciona la ruta de dependencias y extrae el proveedor compartido o introduce una frontera explícita |
| Dos versiones de `@omnitron-dev/titan` instaladas | `pnpm why @omnitron-dev/titan` — debe informar una sola versión resuelta |
| Referencia de módulo incorrecta (p. ej., importar la app `Foo` cuando el servicio está en `Bar`) | Usa `app.resolve(TOKEN)` para realizar introspección y luego rastrea las declaraciones |

### Error "Container class identity mismatch" {#container-class-identity-mismatch}

Ves esto al iniciar una aplicación en el modo
module-worker de Omnitron:

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

Causa: la aplicación fijó una versión de `@omnitron-dev/titan` diferente
a la del daemon, **o** el espacio de trabajo tiene directorios
`node_modules` paralelos que se resuelven de forma distinta.

Solución: `pnpm dedupe`, luego `pnpm why @omnitron-dev/titan` — debe
devolver una sola versión resuelta. Si no es así, alinea los rangos de
peer-dependencies entre los paquetes.

### La aplicación arranca, pero la primera solicitud se queda colgada {#app-boots-but-first-request-hangs}

Es probable que un servicio pesado aún no se haya inicializado. Cárgalo de forma anticipada en
`afterCreate`:

```typescript
hooks: {
  afterCreate: async (app) => {
    await app.container.resolveAsync(HEAVY_SERVICE_TOKEN);
    // ... auth wiring ...
  },
}
```

Consulta [Mejores prácticas / Carga anticipada de servicios pesados](./omnitron/best-practices.md#eager-loading-heavy-services).

### El observador se dispara constantemente en desarrollo {#watcher-fires-constantly-in-dev}

Primero identifica el observador. Las aplicaciones de bootstrap usan el grafo de importaciones de esbuild;
las aplicaciones basadas en comandos usan el observador del sistema de archivos. Los archivos de prueba, las dependencias
y los directorios de salida generados se ignoran de forma predeterminada en el observador del sistema de archivos,
incluidos `node_modules`, `dist`, `.turbo`, `coverage` y `.next`.

Las exclusiones adicionales son **segmentos de ruta**, no expresiones glob:

```typescript
watch: {
  directory: './apps/api',
  ignore: ['generated-assets'],
}
```

No uses `**/dist/**`: no es un segmento coincidente. Inspecciona la ruta modificada en
el registro y elimina el observador redundante en lugar de observar la salida generada
de los paquetes externos de una aplicación de bootstrap. Consulta
[desarrollo en espacios de trabajo compartidos](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps).

### Un paquete de origen del espacio de trabajo falla al leer una definición de bootstrap {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

Si un paquete que exporta código fuente importa un módulo `.js` hermano que existe únicamente como
TypeScript, la carga simple con Node es insuficiente. El lector de definiciones debe
compilar ese grafo del espacio de trabajo con la misma política que el empaquetador de la aplicación.
Los decoradores y las propiedades de parámetro también requieren compilación; cambiar simplemente
la extensión de una importación no resuelve ese contrato.

Comprueba tanto el propietario activo como el backend con `omnitron backend status`.
Un traspaso de backend preserva el código cargado del propietario. Verifica la ruta de origen
de desarrollo frente al entorno de ejecución exacto del propietario antes de iniciar cargas de trabajo; mantén cualquier
reemplazo de propietario requerido detrás de un plan concreto de pausa y reversión. No
copies archivos JavaScript en directorios de origen ni sustituyas una versión fija mientras
afirmas que la observación de código fuente del backend está habilitada.

### Error "Daemon already running" {#daemon-already-running}

Ejecuta `omnitron backend status` y `omnitron status` para identificar el backend que atiende las solicitudes, su propietario y las aplicaciones en ejecución. Un identificador de proceso por sí solo no puede establecer la propiedad después de un reinicio. Para una actualización de entorno de ejecución interrumpida, inspecciona el plan guardado con `omnitron runtime update status`; su recibo identifica la acción de recuperación admitida. [Ciclo de vida del daemon](./omnitron/daemon.md) · [Actualizaciones del entorno de ejecución](./omnitron/cli.md#local-runtime-updates)

### Oscilación en latidos / descubrimiento {#heartbeat--discovery-flapping}

Identifica la capa que informó la pérdida. `omnitron node check` prueba la conexión del nodo registrado. Una aplicación que usa Titan Discovery mantiene su propio latido y TTL en su registro. Compara los intervalos reales de latido, la latencia del registro y el TTL configurado antes de modificar sus umbrales. [Guía de ajuste de TTL de Discovery](./titan/modules/discovery.mdx#ttl-tuning-guide)

### La compilación falla con "broken anchor" {#build-fails-with-broken-anchor}

Los enlaces Markdown de Lumen usan ID de anclaje de encabezado derivados
de los encabezados. Si enlazas a `#someAnchor` pero el encabezado es
`## Some long heading`, el anclaje es `#some-long-heading`.

Solución: coincide con el slug generado automáticamente. Ejecuta la compilación; la advertencia
muestra la ruta resuelta.

### Un componente de React se vuelve a renderizar con demasiada frecuencia {#react-component-re-renders-too-often}

Primero distingue un renderizado de React de una solicitud de red usando el panel Network del navegador. Netron React deriva la clave de caché a partir del servicio, el método y los argumentos serializados. Un arreglo recién asignado que contiene los mismos valores aún puede identificar la misma consulta.

Si una solicitud se repite, comprueba la clave, los remontajes del componente, `staleTime`, la invalidación y la configuración de refetch. Si la clave y el recuento de solicitudes son estables, usa el perfilador de React para encontrar el estado o el renderizado padre que cambió. [Opciones de caché de consultas y refetch](./frontend/netron/caching.md#cache-key)

### Error de TypeScript "Type X is not assignable to type Y" tras un cambio en el servidor {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

Compara los argumentos y el tipo de retorno del llamador con la nueva declaración del servicio. Actualiza el consumidor y sus pruebas según el contrato previsto. Si los clientes y los servidores se despliegan por separado, introduce una transición compatible antes de exigir la nueva forma. [Contratos de servicio](./titan/netron/services.md)

### Error "Maximum call stack exceeded" en el middleware {#maximum-call-stack-exceeded-in-middleware}

Middleware recursivo: normalmente un middleware que llama a `next()`
y vuelve a entrar en el mismo middleware (guardia olvidada, reintento
infinito).

Solución: limita los reintentos y asegúrate de que `next()` se llame exactamente una vez por
invocación.

### La aplicación web muestra ChunkLoadError después de un despliegue {#webapp-shows-chunkloaderror-after-deploy}

El HTML antiguo en caché en el navegador de un usuario intenta obtener fragmentos JS eliminados de la
compilación anterior.

Soluciones (combina ambas):
1. **Mantén en línea los fragmentos con hash anteriores entre versiones:** traslada los recursos de la compilación
   anterior al grupo de recursos estáticos inmutables del host mediante
   `omnitron --json fleet publish-assets` (o `carryPreviousBuildForward` /
   `publishLocalAssets` — consulta [Grupos de recursos estáticos inmutables](./omnitron/releases.md#immutable-static-asset-pools)),
   y sirve un `404` real con `Cache-Control: no-store` para los recursos faltantes en lugar
   de un respaldo HTML de SPA.
2. **Recupérate limpiamente en el navegador:** usa `useUpdateMonitor` /
   `isChunkLoadError` de Prism (o un listener global de `error`/`unhandledrejection`) para
   recargar la página una vez por sesión cuando un paquete activo queda reemplazado.

### Ingress del host bloqueado en `recoveryPending` o conflicto de generación {#host-ingress-recovery-pending}

Un comando `omnitron infra ingress apply`, `remove` o `takeover` interrumpido deja un
diario de publicación duradero, u otro operador avanzó la generación del ingress del host
antes de que se ejecutara tu `apply`.

- Inspecciona el estado primero: `omnitron --json infra ingress status` (`generation`,
  `observedGeneration`, `ownerRevisions`, `recoveryPending`).
- Si `recoveryPending` es verdadero después de un fallo o una recarga fallida, concilia
  explícitamente el diario con `omnitron --json infra ingress recover` antes de
  reintentar cualquier despliegue.
- Ante un conflicto de generación, vuelve a leer el estado, vuelve a ejecutar `infra ingress validate` con
  el nuevo `expectedGeneration` y aplica únicamente tu manifiesto de propietario
  `(project, stack, app)`. Consulta [Ingress público propiedad del host](./omnitron/infrastructure.md#host-owned-public-ingress).

### Actualización de backend o recarga de gateway local bloqueada tras una interrupción {#backend-upgrade-recovery}

- Si un backend candidato falló después de publicar su certificado o salió
  bajo una retención `unconfirmed`, inspecciona el plan de recuperación con
  `omnitron backend installation --recovery` y
  `omnitron backend recover <checkpoint> --certified-candidate --check` (o
  `omnitron backend recover --current-state --check`), y luego aplica únicamente el
  resumen de revisión coincidente (`--review <digest>`). Consulta
  [Traspaso de backend](./omnitron/backend-handoff.md).
- Si un reinicio local de Docker rompió el cableado de origen del gateway, verifica y recarga
  con `omnitron stack reload-gateway <project> <stack> --from <A> --to <B> --revalidate`.

### Error "ECONNREFUSED" de Redis al iniciar en desarrollo {#redis-econnrefused-on-dev-boot}

El contenedor de infraestructura no está activo. Puedes usar:

- `omnitron up` (aprovisiona la infraestructura automáticamente).
- `omnitron infra up` (solo infraestructura).
- Comprobar `omnitron infra status` (alias `ps`).

### Migración de base de datos bloqueada {#database-migration-locked}

El ejecutor no pudo adquirir su bloqueo de migración. Comprueba el despliegue que ya está en curso e inspecciona el estado de la migración para la misma base de datos. En PostgreSQL, `pg_locks` identifica a los titulares de bloqueos consultivos y `pg_stat_activity` identifica sus sesiones. Los bloqueos consultivos a nivel de sesión se liberan cuando termina la conexión que los retiene. `pg_advisory_unlock_all()` afecta únicamente a la sesión que la llama.

Deja que la migración activa termine o usa el procedimiento de recuperación del despliegue propietario. Una vez que el titular haya terminado, verifica el historial de migraciones y las sumas de comprobación antes de reintentar. [Migraciones de Omnitron](./omnitron/migrations.md) · [Bloqueos consultivos de PostgreSQL](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### Error "Health probe times out" {#health-probe-times-out}

El endpoint de salud tarda más que `health.timeout`
(5 s por defecto).

Causas:
- La sonda ejecuta una consulta real a la BD — debería usar el resumen de salud
  en caché.
- Un indicador se queda colgado — ejecuta `omnitron health-check <app>` para ver el
  informe detallado por sonda y encontrar el indicador lento.

Solución: almacena previamente en caché el resultado de salud; establece tiempos de espera por indicador.

### Error "JWT expired" pero acabo de iniciar sesión {#jwt-expired-but-i-just-signed-in}

Comprueba la hora del verificador frente al servicio emisor y compara los claims de expiración e inicio de validez del token con la tolerancia de desfase configurada. Mantén el token en las herramientas de confianza de la aplicación. Corrige primero el desfase horario y luego revisa la duración del token de acceso y el manejo de renovación. [Emisión y rotación de tokens](./auth/token-issuance.md)

### Un comando de la CLI no devuelve nada {#cli-command-returns-nothing}

Usa `--json` para ver la salida sin procesar. La mayoría de los comandos suprimen
la salida si no hay nada que mostrar.

```bash
omnitron --json status
```

### El pull-request falla en CI en una prueba no relacionada {#pull-request-fails-ci-on-unrelated-test}

Busca estado compartido entre pruebas. Culpables habituales:
- `vi.useFakeTimers()` no restaurado — se filtra a la siguiente prueba.
- Estado de mock singleton — `vi.clearAllMocks()` en `beforeEach`.
- Fila de BD restante de una prueba sin rollback.
- Escrituras en el sistema de archivos fuera de `tmp/`.

Ejecuta la prueba fallida de forma aislada: `vitest run path/to/file.test.ts -t 'test name'`.

## Dónde buscar a continuación {#where-to-look-next}

Si la pregunta anterior no ayudó:

| Síntoma | Página |
| ------- | ------ |
| Problema específico de un módulo | La página del módulo → sección «Anti-patterns» |
| Problema de RPC / comunicación | [Transportes de Netron](./frontend/netron/transports.md) + [errores](./frontend/netron/errors.md) |
| Problema de autenticación | [Autenticación y RBAC](./omnitron/auth-rbac.md) |
| El daemon no inicia | [Daemon](./omnitron/daemon.md) |
| Problema de pruebas | [Pruebas](./testing/index.md) |
| Lento / uso alto de CPU | [Observabilidad](./omnitron/observability.md) |
| Infraestructura (Postgres/Redis) | [Infraestructura](./omnitron/infrastructure.md) |
| El componente se renderiza mal | [Componentes de Prism](./frontend/prism/components.md) |
| Quiero contribuir con una corrección | [Contribuir](./community/contributing.md) |

## Véase también {#see-also}

- [Comparación](./comparison.md) — contexto para «por qué esta pila»
- [Mejores prácticas](./omnitron/best-practices.md) — patrones que
  previenen la mayoría de los problemas anteriores
- [Arquitectura](./foundations/architecture.md) — cómo se componen las capas
