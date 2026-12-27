---
sidebar_position: 4
id: "es/troubleshooting"
slug: "/es/docs/troubleshooting"
title: "Preguntas frecuentes y solución de problemas"
description: "Preguntas frecuentes y obstáculos comunes en todo el stack."
locale: "es"
canonicalId: "troubleshooting"
canonicalSha256: "5c5c74edb407ba6a"
---

# Preguntas frecuentes y solución de problemas {#faq-troubleshooting}

Para `E401`, versiones de paquetes faltantes, integridad del archivo de bloqueo o un error de antigüedad mínima de lanzamiento, comienza con [diagnóstico del registro](./getting-started/package-registry.md#troubleshooting).

Las preguntas y errores que surgen con mayor frecuencia. Cada página
por módulo tiene una sección de «Antipatrones»; esta página recopila
los transversales.

## Preguntas frecuentes {#faq}

### ¿Por qué decoradores? {#why-decorators}

Titan lee las declaraciones de servicios, módulos e inyecciones desde decoradores de TypeScript. Para la configuración publicada, habilita `experimentalDecorators` y `emitDecoratorMetadata` e importa `reflect-metadata` antes del arranque. Los tokens explícitos identifican las interfaces en tiempo de ejecución. [Inicio rápido](./getting-started/quickstart.md) · [Inyección de dependencias](./titan/di/overview.md)

### ¿Por qué un contenedor de DI propio (Nexus)? {#why-a-custom-di-container-nexus}

Nexus gestiona los proveedores dentro de Titan. Un token identifica qué resolver, un proveedor describe cómo construirlo y el alcance controla cuánto tiempo vive la instancia. Un pool de base de datos puede vivir durante todo el ciclo de vida de la aplicación, mientras que un contexto de solicitud pertenece a una sola llamada. [Declaraciones de proveedores](./titan/di/providers.md) · [Alcances](./titan/di/scopes.md)

### ¿Por qué MessagePack en lugar de JSON para el protocolo de red? {#why-messagepack-over-json-for-the-wire}

El protocolo binario de Netron utiliza MessagePack. Ambos extremos deben acordar los tipos de extensión cuando un valor necesita más que un número, cadena, objeto o arreglo simple. Titan registra códecs para valores como `Date`, `Map` y `BigInt`. El tamaño codificado depende de los mensajes reales. [Tipos de protocolo y códigos de extensión](./titan/netron/serialization.md)

### ¿Por qué un único daemon y no sidecars por aplicación? {#why-one-daemon-not-per-app-sidecars}

Cada nodo expone un único plano de control para las aplicaciones registradas. La CLI y la Console usan Netron para leer el estado y solicitar operaciones del ciclo de vida. Con la ejecución residente, el propietario mantiene los procesos de la aplicación y el guardián supervisa el backend. Esto permite que un reemplazo del backend preserve las aplicaciones en ejecución. [Arquitectura ilustrada del nodo](./omnitron/architecture.md) · [Reemplazo del backend](./omnitron/backend-handoff.md)

### ¿Por qué un monorepo? {#why-monorepo}

El espacio de trabajo permite a los mantenedores modificar juntos el contrato de un servicio, su cliente y sus pruebas. Las aplicaciones en repositorios separados pueden publicar sus tipos compartidos como un paquete. En cualquier organización sigue siendo necesario un plan de compatibilidad cuando el cliente y el servidor se despliegan de forma independiente. [Estructura del espacio de trabajo](./foundations/monorepo.md)

### ¿Está Titan listo para producción? {#is-titan-production-ready}

Evalúa las rutas de las que depende tu aplicación. Pon a prueba el arranque, el apagado controlado, los fallos de dependencias, las migraciones y la recuperación bajo una carga representativa. La guía de preparación enumera las comprobaciones y la página de compatibilidad identifica los entornos de ejecución compatibles. [Preparación para producción](./deployment/production-readiness.md) · [Compatibilidad](./reference/compatibility.md)

### ¿Por qué no existe el módulo X? {#why-isnt-there-x-module}

El [mapa de módulos](./titan/modules/module-map.mdx) enumera las integraciones publicadas y sus responsabilidades. Para una capacidad específica de una aplicación, declara sus proveedores, dependencias y ciclo de vida como un módulo de Titan. [Crear un módulo](./titan/modules-system/authoring-modules.md)

### ¿Puedo usar Bun o Deno? {#can-i-use-bun-or-deno}

El daemon de Omnitron se ejecuta en Node.js. Algunos paquetes de biblioteca también prueban determinadas API en Bun y Deno. Verifica el par de paquete y entorno de ejecución que importa tu aplicación. [Cobertura multi-runtime](./testing/cross-runtime.md) · [Compatibilidad](./reference/compatibility.md)

### ¿Cómo funcionan los precios y las licencias? {#how-does-pricing--licensing-work}

El repositorio público de Omnitron cuenta con licencia MIT. Su licencia establece los términos para usar y distribuir el código. El alojamiento, los dominios y cualquier servicio externo que habilites son costos aparte. [Licencia](https://github.com/omnitron-dev/omni/blob/v0.4.40/LICENSE)

### ¿Cuándo NO debería usar este stack? {#when-should-i-not-use-this-stack}

Elige los paquetes que tu proyecto necesita. Lumen puede publicar un sitio estático en un alojamiento web convencional. Xec puede ejecutar una única automatización de forma independiente. Un navegador puede llamar a Netron mediante `netron-browser` sin React. El supervisor resulta relevante cuando necesitas un plano de control persistente para procesos e infraestructura. [Casos de uso de Lumen](./lumen/use-cases.md) · [Plantillas de proyecto](./omnitron/projects.md#choose-a-project) · [Compatibilidad](./reference/compatibility.md)

## Solución de problemas {#troubleshooting}

### Error "Cannot resolve token X" {#cannot-resolve-token-x}

El contenedor no pudo encontrar un proveedor para el token `X`. Causas:

| Causa | Solución |
| ----- | -------- |
| El módulo no está importado | Agrégalo a `imports: [...]` del módulo padre |
| Falta el proveedor | Agrega `{provide: TOKEN, useClass: ...}` a `providers: [...]` |
| Dependencia circular | Inspecciona la ruta de dependencias y extrae el proveedor compartido o introduce un límite explícito |
| Dos versiones de `@omnitron-dev/titan` instaladas | `pnpm why @omnitron-dev/titan` — debería informar una única versión resuelta |
| Referencia de módulo incorrecta (p. ej., importar la aplicación `Foo` cuando el servicio está en `Bar`) | Usa `app.resolve(TOKEN)` para hacer introspección y luego rastrea las declaraciones |

### Error "Container class identity mismatch" {#container-class-identity-mismatch}

Ves este mensaje al iniciar una aplicación en el modo module-worker de Omnitron:

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

Causa: la aplicación fijó una versión de `@omnitron-dev/titan` distinta a la del daemon, **o** el espacio de trabajo tiene directorios `node_modules` paralelos que se resuelven de forma diferente.

Solución: ejecuta `pnpm dedupe` y luego `pnpm why @omnitron-dev/titan` — debe devolver una sola versión resuelta. Si no es así, alinea los rangos de peer-dependency entre los paquetes.

### La aplicación arranca, pero la primera solicitud se queda colgada {#app-boots-but-first-request-hangs}

Es probable que un servicio pesado aún no se haya inicializado. Realiza una carga anticipada (eager-load) en `afterCreate`:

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

Primero identifica el observador. Las aplicaciones bootstrap utilizan el grafo de importaciones de esbuild; las aplicaciones basadas en comandos utilizan el observador del sistema de archivos. Los archivos de prueba, las dependencias y los directorios de salida generados se ignoran de forma predeterminada en el observador del sistema de archivos, incluidos `node_modules`, `dist`, `.turbo`, `coverage` y `.next`.

Las exclusiones adicionales son **segmentos de ruta**, no expresiones glob:

```typescript
watch: {
  directory: './apps/api',
  ignore: ['generated-assets'],
}
```

No uses `**/dist/**`: no es un segmento coincidente. Inspecciona la ruta modificada en el registro y elimina el observador redundante en lugar de observar la salida generada de los paquetes externos de una aplicación bootstrap. Consulta [desarrollo en espacio de trabajo compartido](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps).

### Un paquete fuente del espacio de trabajo falla al leer una definición de bootstrap {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

Si un paquete que exporta código fuente importa un módulo `.js` hermano que solo existe como TypeScript, la carga simple de Node no es suficiente. El lector de definiciones debe compilar ese grafo del espacio de trabajo con la misma política que el empaquetador de la aplicación. Los decoradores y las propiedades de parámetros también requieren compilación; cambiar simplemente la extensión de una importación no resuelve ese contrato.

Comprueba el propietario activo y el backend con `omnitron backend status`. Un traspaso de backend preserva el código cargado del propietario. Verifica la ruta fuente de desarrollo frente al runtime exacto del propietario antes de iniciar cargas de trabajo; mantén cualquier reemplazo necesario del propietario respaldado por un plan concreto de pausa y reversión. No copies archivos JavaScript en directorios fuente ni sustituyas una versión fija afirmando que la observación de código fuente del backend está habilitada.

### Error "Daemon already running" {#daemon-already-running}

Ejecuta `omnitron backend status` y `omnitron status` para identificar el backend en servicio, su propietario y las aplicaciones en ejecución. Un identificador de proceso por sí solo no puede determinar la propiedad después de un reinicio. En caso de una actualización de runtime interrumpida, inspecciona el plan guardado con `omnitron runtime update status`; su recibo identifica la acción de recuperación admitida. [Ciclo de vida del daemon](./omnitron/daemon.md) · [Actualizaciones de runtime](./omnitron/cli.md#local-runtime-updates)

### Oscilación en el heartbeat o en el descubrimiento {#heartbeat--discovery-flapping}

Identifica la capa que informó la pérdida. `omnitron node check` comprueba la conexión del nodo registrado. Una aplicación que usa Titan Discovery mantiene su propio heartbeat y TTL en su registro. Compara los intervalos reales de heartbeat, la latencia del registro y el TTL configurado antes de modificar sus umbrales. [Guía de ajuste del TTL de descubrimiento](./titan/modules/discovery.mdx#ttl-tuning-guide)

### La compilación falla con "broken anchor" {#build-fails-with-broken-anchor}

Los enlaces Markdown de Lumen usan IDs de anclaje derivados de los encabezados. Si enlazas a `#someAnchor` pero el encabezado es `## Some long heading`, el anclaje es `#some-long-heading`.

Solución: haz coincidir el slug autogenerado. Ejecuta la compilación; la advertencia muestra la ruta resuelta.

### Un componente React se vuelve a renderizar con demasiada frecuencia {#react-component-re-renders-too-often}

Primero distingue entre un renderizado de React y una solicitud de red usando el panel Network del navegador. Netron React deriva la clave de caché a partir del servicio, el método y los argumentos serializados. Un arreglo recién asignado que contenga los mismos valores seguirá identificando la misma consulta.

Si una solicitud se repite, revisa la clave, los remontajes del componente, `staleTime`, la invalidación y la configuración de refetch. Si la clave y el recuento de solicitudes son estables, utiliza el perfilador de React para encontrar el estado o el renderizado del componente padre que cambió. [Caché de consultas y opciones de refetch](./frontend/netron/caching.md#cache-key)

### Error de TypeScript "Type X is not assignable to type Y" tras un cambio en el servidor {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

Compara los argumentos y el tipo de retorno del llamador con la nueva declaración del servicio. Actualiza el consumidor y sus pruebas según el contrato previsto. Si los clientes y los servidores se despliegan por separado, introduce una transición compatible antes de exigir la nueva estructura. [Contratos de servicio](./titan/netron/services.md)

### Error "Maximum call stack exceeded" en el middleware {#maximum-call-stack-exceeded-in-middleware}

Middleware recursivo: normalmente un middleware que llama a `next()` y vuelve a entrar en el mismo middleware (guarda olvidada, reintento infinito).

Solución: limita los reintentos y asegúrate de que `next()` se llame exactamente una vez por invocación.

### La aplicación web muestra ChunkLoadError después de un despliegue {#webapp-shows-chunkloaderror-after-deploy}

El HTML antiguo almacenado en caché en el navegador del usuario intenta obtener fragmentos JS eliminados.

Solución: captura `ChunkLoadError` en el shell de la aplicación (p. ej., un listener global de `error`/`unhandledrejection` o un error boundary de React) y recarga la página una vez por sesión para que el navegador obtenga el nuevo HTML y el manifiesto de fragmentos.

### Error "ECONNREFUSED" de Redis al iniciar en desarrollo {#redis-econnrefused-on-dev-boot}

El contenedor de infraestructura no está iniciado. Puedes usar una de estas opciones:

- `omnitron up` (aprovisiona automáticamente la infraestructura).
- `omnitron infra up` (solo la infraestructura).
- Comprueba con `omnitron infra status` (alias `ps`).

### Migración de base de datos bloqueada {#database-migration-locked}

El ejecutor no pudo adquirir su bloqueo de migración. Comprueba el despliegue que ya está en curso e inspecciona el estado de la migración para la misma base de datos. En PostgreSQL, `pg_locks` identifica a los titulares de bloqueos consultivos (advisory locks) y `pg_stat_activity` identifica sus sesiones. Los bloqueos consultivos a nivel de sesión se liberan cuando finaliza la conexión que los retiene. `pg_advisory_unlock_all()` afecta únicamente a la sesión que lo invoca.

Deja que la migración activa termine o utiliza el procedimiento de recuperación del despliegue propietario. Una vez que el titular haya finalizado, verifica el historial de migraciones y las sumas de comprobación antes de reintentar. [Migraciones de Omnitron](./omnitron/migrations.md) · [Bloqueos consultivos de PostgreSQL](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### Error "Health probe times out" {#health-probe-times-out}

El endpoint de salud tarda más que `health.timeout` (por defecto 5 s).

Causas:
- La sonda ejecuta una consulta real a la base de datos: debería usar el resumen de salud en caché.
- Un indicador se queda colgado: ejecuta `omnitron health-check <app>` para obtener el informe detallado por sonda y encontrar el indicador lento.

Solución: almacena en caché previamente el resultado de salud; configura tiempos de espera (timeouts) por indicador.

### "JWT expired" justo después de iniciar sesión {#jwt-expired-but-i-just-signed-in}

Comprueba la hora del verificador frente al servicio emisor y compara los claims de expiración e inicio de validez del token con la tolerancia de desfase configurada. Mantén el token dentro de las herramientas de confianza de la aplicación. Corrige primero la deriva del reloj y luego revisa el tiempo de vida del token de acceso y el manejo de la actualización. [Emisión y rotación de tokens](./auth/token-issuance.md)

### Un comando CLI no devuelve nada {#cli-command-returns-nothing}

Usa `--json` para ver la salida sin procesar. La mayoría de los comandos omiten la salida si no hay nada que mostrar.

```bash
omnitron --json status
```

### El pull request falla en CI en una prueba no relacionada {#pull-request-fails-ci-on-unrelated-test}

Comprueba si hay estado compartido entre pruebas. Causas frecuentes:
- `vi.useFakeTimers()` sin restaurar — se filtra a la siguiente prueba.
- Estado simulado (mock) singleton — usa `vi.clearAllMocks()` en `beforeEach`.
- Fila de base de datos sobrante de una prueba sin rollback.
- Escrituras en el sistema de archivos fuera de `tmp/`.

Ejecuta la prueba que falla de forma aislada: `vitest run path/to/file.test.ts -t 'test name'`.

## Dónde buscar a continuación {#where-to-look-next}

Si la pregunta anterior no ayudó:

| Síntoma | Página |
| ------- | ------ |
| Problema específico de un módulo | La página del módulo → sección «Anti-patterns» |
| Problema de RPC / transmisión (wire) | [Transportes de Netron](./frontend/netron/transports.md) + [errores](./frontend/netron/errors.md) |
| Problema de autenticación | [Autenticación y RBAC](./omnitron/auth-rbac.md) |
| El daemon no inicia | [Daemon](./omnitron/daemon.md) |
| Problema de pruebas | [Pruebas](./testing/index.md) |
| Lento / alto uso de CPU | [Observabilidad](./omnitron/observability.md) |
| Infraestructura (Postgres/Redis) | [Infraestructura](./omnitron/infrastructure.md) |
| El componente se renderiza mal | [Componentes de Prism](./frontend/prism/components.md) |
| Quieres aportar una corrección | [Contribuir](./community/contributing.md) |

## Ver también {#see-also}

- [Comparación](./comparison.md) — contexto sobre «por qué esta pila»
- [Mejores prácticas](./omnitron/best-practices.md) — patrones que previenen la mayoría de los problemas anteriores
- [Arquitectura](./foundations/architecture.md) — cómo se componen las capas
