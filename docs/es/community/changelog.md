---
sidebar_position: 3
id: "es/community/changelog"
slug: "/es/docs/community/changelog"
title: "Notas de la versión"
description: "Novedades incluidas en Omnitron, dónde encontrar el código fuente correspondiente y cómo planificar una actualización."
locale: "es"
canonicalId: "community/changelog"
canonicalSha256: "43248f587d4349f1"
---

# Notas de la versión {#release-notes}

El [índice de la API](../reference/api-index.mdx) cubre los 35 paquetes de
[Omnitron 0.4.43](https://github.com/omnitron-dev/omni/tree/v0.4.43).
Esta página destaca los cambios que afectan a la configuración, el código de la aplicación y las operaciones.
Para ver todas las versiones, consulta el [registro de cambios completo](https://github.com/omnitron-dev/omni/blob/v0.4.43/CHANGELOG.md).

## Novedades de 0.4.43 {#where-to-find-release-notes}

| Área | Qué revisar |
| --- | --- |
| Reforzar las comprobaciones de salud JSON-RPC de Docker y las credenciales de sondeo | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) añade los parámetros opcionales `boundedProbe`, `requireResult`, `probeNetrcFile` y `probeNetrcAuth` (`'basic' \| 'digest'`), junto con [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest). [`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) informa `startedAt` y `healthCheck` (`{ completedAt, exitCode }`) filtrados por la instancia actual del contenedor. |
| Acotar las puertas de lanzamiento, paralelizar la retención del SDK y rastrear líneas base del registro | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) establece plazos por puerta (`1..1440` min, por defecto `120` min) fijados a Git y verificados nuevamente antes de cada puerta. La retención del SDK copia y calcula hashes en paralelo con una salida de progreso cada 2 segundos, [`sdk status --stack`](../omnitron/cli.md#development-sdk) verifica cadenas de actualizaciones `local-sync` aceptadas (`registrySdk`) y los [traspasos de backend](../omnitron/backend-handoff.md#replace-the-backend) verifican tanto los artefactos candidatos como los de reversión, además de los puntos de control `prepareBinding` del guardián. |
| Componer herramientas MCP de Lumen y cancelar resaltados o análisis obsoletos | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) adjunta las herramientas y recursos de Lumen a un `McpServer` propiedad de la aplicación con límites de 128 elementos por herramienta y reversión atómica ante conflictos. [`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) acepta `{ signal }`, `CodeBlock` aborta los resaltados reemplazados y contrae las colas sin estilo, `DocumentCode` se actualiza de forma incremental y [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) aborta los análisis SQL cancelados en los límites de página. |
| Reforzar las garantías de caché, salud, base de datos, planificador y eventos de Titan | [`HealthService`](../titan/modules/health.mdx#ttl-caching) unifica comprobaciones concurrentes en caché por generación y contiene los sondeos abandonados de controladores de BD/Redis. [`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) aísla transacciones anidadas o externas y restringe los reintentos de finalización en PostgreSQL a `40001`/`40P01` directos. [`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) añade `context.preventRetry()`, `observerTimeout` y `maxPendingObservers`. [`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) añade `getL2TagStats()`, escrituras de desbordamiento solo en L1 a partir de 50 000 pares de etiquetas, `IL2CacheAdapter.expiresAt`, reescritura serializada con plazos absolutos y aislamiento de decoradores. [`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) toma una instantánea de los oyentes confirmados después de los interceptores `before` y verifica que las versiones de `@omnitron-dev/eventemitter` coincidan. |
| Aislar lecturas sensibles del navegador y reforzar los transportes de Netron | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery) (y `useNetronSensitiveQuery` en `@omnitron-dev/prism/netron`) borra los datos privados de forma síncrona en `pagehide`, al ocultar la pestaña o de forma opcional al perder el foco de la ventana, y queda fuera de la deshidratación SSR. El [`RetryManager`](../frontend/netron/errors.md#retry-classification) predeterminado ahora requiere `idempotent: true` para HTTP `429`, el reintento de autenticación HTTP requiere `preRpc401` o `idempotent: true`, [`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) aplican pisos mínimos de `Retry-After` y [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) cargan bajo demanda únicamente el transporte configurado. |
| Reducir el tamaño de los paquetes de rutas de Prism y mejorar la accesibilidad | Prism añade nueve subrutas específicas, incluidas [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider) con dirección LTR fija, [`/update-monitor`](../frontend/prism/components.md#update-notices) y [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components) neutrales respecto al servidor, [`/components/markdown-view`](../frontend/prism/components.md#contentrenderer), [`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer), [`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) y [`/components/emoji`](../frontend/prism/components.md#content); añade [`ComparisonScale`](../frontend/prism/components.md#table) e [`iconFocusRingProps`](../frontend/prism/theme.md#mixins); y carga bajo demanda MapLibre, PMTiles y los campos de `DateRangePicker`. |

## Novedades de 0.4.42 {#release-0-4-42}

- Lumen aplica los estilos renderizados en el servidor antes de que los componentes compartidos inicialicen sus cachés. Los ejemplos interactivos siguen cargándose bajo demanda.
- Netron React y Prism pueden compartir lecturas concurrentes dentro de un ámbito de acceso explícito. Titan informa contadores de admisión y observa las ventanas de reintento.
- Los administradores pueden restablecer las métricas y los registros operativos por separado en la CLI o en Console. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- Revisa un cambio local de la puerta de enlace tras un arranque en frío sin iniciar aplicaciones. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## Novedades de 0.4.41 {#release-0-4-41}

| Tarea | Qué revisar |
| --- | --- |
| Ensayar una migración aditiva de PostgreSQL con un propietario de datos independiente | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) y `OmnitronProject` (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) verifican las versiones titular, candidata y de retorno compatible frente a un propietario de datos PostgreSQL dedicado (`OmnitronPreservedDataOwner`) con aislamiento de escritores, comprobaciones de particiones mensuales y recibos duraderos de recuperación. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) prepara un retorno de controlador del mismo SDK y `reviewRegistryCliRelease` verifica los programas de migración históricos del registro. |
| Ejecutar trabajo en línea en PostgreSQL entre migraciones confirmadas | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) añade los callbacks `afterMigration` y `afterMigrationPrefix` que comparten un bloqueo consultivo de sesión, un `MigrationSqlClient` prestado, una instancia `db` de Kysely prestada y `advisoryLockKey`; `HardenedMigrationRunner.upTo(target)` aplica un prefijo inclusivo. |
| Colaborar en documentos en vivo y flujos de revisión estructurados | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) amplía `LumenService` a 38 métodos RPC a través de 14 migraciones (`lumen_001`–`lumen_014`): ediciones de rango con cursores reanudables, historial de revisiones y restauración, discusiones ancladas y menciones, sugerencias, rutas de revisión condicionales/etapas/quórums/recordatorios/escalamientos/reequilibrio, flujos de resumen y analítica de revisión, recibos de lectura de bandeja de entrada personal y sincronización de selección multiinstancia en Redis (`createRedisLiveEditBus`). Los [espacios de trabajo de investigación de Prism](../frontend/prism/research.md) añaden `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, ecuaciones y tablas visuales en TipTap y `useKnowledgeNavigation`. |
| Mapear selecciones del DOM al código fuente Markdown y rastrear alternativas de demostración matemática | `@omnitron-dev/lumen-ast` añade `projectTextRange` para una proyección exacta UTF-16 de fuente a texto ([Autoría](../lumen/authoring.md#programmatic-ast-and-ui)), y `@omnitron-dev/lumen` añade publicaciones matemáticas `CorpusGraph` y recálculo de soporte multiprueba ([Descripción general de Lumen](../lumen/overview.md#mathematical-publications)). |
| Limpiar la caché obsoleta al revocar el acceso | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) borra tanto las entradas de consulta normales como las infinitas y `keepPreviousData` ante respuestas finales 401/403 y cancela las lecturas pendientes en `setError`; `@omnitron-dev/netron-browser/middleware` (y `@omnitron-dev/prism/netron`) exportan `errorStatus` junto con `isAuthError`. |
| Clasificar alertas, flujos, contenedores, trazas y paneles en [Console](../omnitron/console.md) | Bandeja de entrada unificada de notificaciones de alertas y flujos (`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, `NotificationCenter` y `ReviewDialog` de Prism), guardas de revisión optimistas en reglas de alerta (`expectedRevision`), vinculación `expectedContainerId` para acciones de contenedor, navegación de registros a trazas, búsqueda de proyectos y pipelines, expiración de preparación obsoleta y edición de paneles mediante teclado. |

## Novedades de 0.4.40 {#release-0-4-40}

| Tarea | Qué revisar |
| --- | --- |
| Revisar copias de seguridad y el ámbito del espacio de trabajo en [Console](../omnitron/console.md#backups) | La barra lateral y la paleta de comandos agrupan las tareas del controlador y del proyecto en cinco secciones. La nueva página **Backups** (`/backups`) muestra la cobertura, los registros de archivo con búsqueda y los recibos de operación. Editar el destino SSH de un nodo borra las credenciales anteriores y exige una selección explícita. |
| Recargar un módulo Lua de una puerta de enlace local | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) revisa un cambio en `lua/*.lua` entre dos commits de Git frente a los archivos montados en vivo y verifica los trabajadores de reemplazo de OpenResty conservando el contenedor. |
| Recuperar una carga directa rechazada hacia la puerta de enlace | El destinatario escribe los archivos entrantes como la cuenta de servicio inscrita (`0600`) y valida la identidad del archivo antes de publicarlo. La [preparación de la puerta de enlace](../omnitron/releases.md#prepare-gateway) admite un único reintento revisado solo estático tras un rechazo. |
| Reanudar un traspaso de backend interrumpido | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) inspecciona en modo de solo lectura una activación interrumpida. Las instalaciones de usuario gestionadas en macOS verifican la supervisión descargada y admiten [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) después de que finalice una fuente restaurada. |
| Acotar el apagado ordenado en [Titan](../titan/application/shutdown.md#appstop-options) | La llamada directa a `app.stop({ timeout })` comparte un único plazo monótono entre el drenaje, los hooks, las tareas de apagado, la eliminación de recursos, la detención de Netron y los manejadores de limpieza. |
| Mantener predecibles el foco y el desplazamiento en la interfaz de usuario | [`MobileSidenav` de Prism](../frontend/prism/layouts.md#behaviour) cierra su panel lateral y libera la trampa de foco y el bloqueo de desplazamiento cuando el modo escritorio toma el control. El [grafo de conocimiento](../frontend/prism/components.md#knowledgegraph) etiqueta su diálogo expandido a partir de su título y devuelve el foco a Expand. Las [pestañas de Lumen](../lumen/architecture.md#static-html-and-selective-react-activation) mantienen activos los paneles enfocados durante la hidratación y difieren el colapso del panel mientras el puntero está presionado. |

## Novedades en 0.4.39 {#release-0-4-39}

| Tarea | Qué comprobar |
| --- | --- |
| Confirmar un [lote de eventos de Titan](../titan/modules/events.mdx#transactions) | Ahora la confirmación espera cada acuse de recibo y se detiene si ocurre un fallo. Usa cada lote una sola vez y reconcilia los efectos anteriores. |
| Mantener abierto el trabajo sin guardar | Los [avisos de actualización de Prism](../frontend/prism/components.md#update-notices) distinguen entre una nueva compilación y una carga de recurso fallida. [Console](../omnitron/console.md#publishing-console-updates) ofrece recargar conservando los editores. |
| Diagnosticar un reinicio | Usa la [generación de lanzamiento](../omnitron/console.md#which-launch) al consultar la disponibilidad. El historial de registros puede abarcar varios reinicios. La denegación de acceso borra las instantáneas afectadas. |
| Mejorar el primer renderizado | Los [diseños de Lumen](../lumen/this-site.md#client-asset-url) pueden precargar una fuente con huella digital y compartir URL de CSS idénticas. Prism posiciona la página activa en la barra lateral antes de la activación. |
| Revisar una rama más reciente | [Fija ambas revisiones de origen](../omnitron/releases.md#published-source) para una sola actualización. La copia de trabajo registrada permanece en su lugar. |
| Verificar evidencia previa de infraestructura | Las [comprobaciones de montaje](../omnitron/backend-handoff.md#historical-mounts) pueden validar un recibo histórico completo usando la misma observación de Docker. La entrega nativa asigna presupuesto tanto para la validación del archivo como para su extracción. |

## Novedades en 0.4.38 {#release-0-4-38}

| Tarea | Cambio |
| --- | --- |
| Instalar paquetes | Las estaciones de trabajo y la CI pueden [descargar paquetes sin iniciar sesión](../getting-started/package-registry.md). La publicación sigue requiriendo el publicador administrado. |
| Confirmar la entrega local de eventos | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) permite que el productor espere a los oyentes inmediatos antes de marcar un elemento de la bandeja de salida como entregado. Los consumidores aún deben gestionar duplicados. |
| Actualizar una puerta de enlace | Un [cambio de puerta de enlace](../omnitron/releases.md#prepare-gateway) revisado puede preparar un módulo Lua de OpenResty existente en hosts compatibles. La revisión abarca los trabajadores en ejecución, ambos árboles y la versión de retorno. |
| Evaluar un lanzamiento fallido | La ruta de despliegue retenida comprueba resultados recientes de sondeos HTTP. Ver el mismo fallo en caché varias veces no autoriza una reversión. |
| Recuperar una publicación | Si solo falta el lanzamiento en GitHub, [verifica el espacio de trabajo de lanzamiento original](./contributing.md#browser-approval-for-a-package-batch) antes de repararlo. |

## Cambios recientes por tarea {#recent-changes}

- **0.4.37** estableció la preservación de infraestructura como comportamiento predeterminado para las actualizaciones de pilas de Xec. Las puertas de enlace directas existentes pueden preparar nuevos activos estáticos antes de realizar el cambio. Consulta primero la [admisión de lanzamientos](../omnitron/releases.md).
- **0.4.35–0.4.36** añadió una transición revisada del SDK del registro y la preparación de una instantánea de reversión mientras las aplicaciones siguen ejecutándose.
- **0.4.32** añadió la copia de código fuente accesible por teclado en Lumen. Netron React añadió la eliminación de consultas y el borrado de caché para vistas montadas.

## Novedades en 0.4.17 {#release-0-4-17}

| Área | Qué cambia para ti |
| --- | --- |
| Recuperación de acceso | El propietario de una instalación puede registrar una clave de acceso (passkey) y guardar códigos de un solo uso sin conexión. Una aplicación emparejada puede luego reemplazar la contraseña del propietario y revocar las sesiones anteriores. [Recuperación del propietario](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK del proyecto | Un lanzamiento puede requerir archivos de SDK incluidos en el repositorio con la aplicación. Tras el desarrollo local, restaura esa distribución con `omnitron sdk vendored` y verifica los archivos instalados con `omnitron sdk status`. [Selección de SDK](../omnitron/releases.md) |
| Almacenamiento de objetos | Las copias en S3 conservan las claves que contienen Unicode, espacios y escapes de porcentaje literales. [Operaciones de almacenamiento](../titan/modules/storage.md#operations) |

## Novedades en 0.4.16 {#release-0-4-16}

| Área | Qué cambia para ti |
| --- | --- |
| Despliegues remotos | Cuando se interrumpe una conexión, el controlador puede usar el resultado de inicio del nodo receptor y los archivos verificados para reintentar. Un inicio parcial informa qué aplicaciones ya están en línea. [Recuperación de despliegues](../omnitron/releases.md) |
| Documentación | Lumen conserva los encabezados de tabla y la alineación de columnas en HTML, Markdown y PDF. Los comentarios de código permanecen legibles en ambos temas. Las rutas de navegación siguen el tema activo desde la primera página renderizada. [Lumen](../lumen/architecture.md) |
| Aplicaciones React | Prism conserva el estado de los componentes hijos cuando se reconstruye una lista de proveedores. Netron aísla las sesiones de memoria predeterminadas por cliente y respeta el almacenamiento explícito del navegador en su cliente de React y su proveedor de autenticación. [Netron para React](../frontend/netron/multi-backend.md) |
| Notificaciones | Cerrar Rotif durante el inicio libera a los publicadores en espera. Las suscripciones multiproceso conservan los patrones de canal completos. [Notificaciones de Titan](../titan/modules/notifications.mdx) |

## Novedades en 0.4.15 {#release-0-4-15}

| Si quieres… | Empieza aquí |
| --- | --- |
| Trabajar con varios agentes en un proyecto | Crea una sala, elige un líder y conecta adaptadores locales. Los miembros pueden compartir notas y asumir tareas asignadas. [Agent Studio](../omnitron/studio.md#team-room) |
| Automatizar una operación | Dibuja un flujo, previsualiza un evento de muestra y revisa su siguiente revisión antes de activarlo. Otro controlador registrado puede recibir un borrador inactivo para su propia revisión. [Flujos de eventos](../omnitron/flows.md) |
| Averiguar por qué un nodo emitió una alerta de almacenamiento | Inspecciona en Console las observaciones de RAID y NVMe del nodo Linux que informó la alerta. [Estado del almacenamiento del host](../omnitron/diagnostics.md#host-storage-health) |
| Construir un sitio de documentación | Lumen cede el control entre páginas durante el renderizado en paralelo y puede servir una generación publicada sin cargar su renderizador. [Renderizado de un corpus grande](../lumen/architecture.md#rendering-a-large-corpus) |

El lanzamiento también abarca actualizaciones del controlador, retención de lanzamientos, Netron React y Prism. Para ver la lista completa y lanzamientos anteriores, lee el [registro de cambios del repositorio](https://github.com/omnitron-dev/omni/blob/v0.4.43/CHANGELOG.md).

## Vincular una instalación con su código fuente {#versioning-policy}

1. Comprueba el paquete instalado con `npm ls @omnitron-dev/titan`, o sustitúyelo por el paquete que utilice tu aplicación.
2. Abre la etiqueta de Git correspondiente. Sus manifiestos declaran los entornos de ejecución compatibles y los rangos de dependencias entre pares.
3. Para los cambios descritos como **main**, comprueba el commit indicado antes de depender de ellos. **Propuesta de diseño** identifica una especificación con trabajo aún pendiente de implementar.

### Cómo se alinean las versiones de los paquetes {#per-package-versioning}

El flujo de trabajo de lanzamiento de Xec promueve las notas redactadas en **Unreleased** a la sección con versión cuando prepara un lanzamiento. El repositorio utiliza una única versión de lanzamiento para el conjunto publicado. Proyectos independientes como Xec y Kysera tienen sus propios historiales de lanzamientos. [Proceso de lanzamiento](./contributing.md#release-process)

### Compatibilidad previa a la versión 1.0 {#pre-10-exception}

Una versión menor previa a la 1.0 puede cambiar los contratos públicos. Comprueba el cliente y el servidor en conjunto al actualizar servicios desplegados de forma independiente.

## Planificar una actualización {#upgrade-guides}

Lee las entradas intermedias del registro de cambios, fija tu grafo de dependencias y ejercita las rutas que utiliza tu proyecto. Una actualización del entorno de ejecución también necesita una compilación compatible de la aplicación y una ruta de recuperación probada. [Compatibilidad](../reference/compatibility.md) · [Actualizaciones del entorno de ejecución](../omnitron/cli.md#local-runtime-updates)

### Identificar cambios incompatibles {#breaking-change-communication}

Compara los registros de cambios de ambas etiquetas, las declaraciones públicas y las notas de migración para las rutas que utiliza tu aplicación. Las [guías de migración](../titan/migrations/index.md) describen transiciones específicas e identifican diseños propuestos.

### Comprobar el soporte {#support-windows}

Para conocer los requisitos del entorno de ejecución, consulta [Compatibilidad](../reference/compatibility.md). La [política de seguridad](./security.md#supported-versions) identifica las líneas de lanzamiento con soporte para informes de vulnerabilidades.

## Seguir los lanzamientos {#subscribe-to-releases}

### Fechas de publicación {#release-cadence}

Usa la etiqueta de Git para fechar un lanzamiento. El [registro de paquetes](../getting-started/package-registry.md) registra la hora de importación de los archivos migrados. Comprueba la versión exacta y la integridad del paquete al comparar lanzamientos.

GitHub proporciona el [archivo de lanzamientos](https://github.com/omnitron-dev/omni/releases) y el [feed Atom](https://github.com/omnitron-dev/omni/releases.atom). Para comprobar un paquete de forma independiente, ejecuta `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Referencias relacionadas {#see-also}

Encuentra un paquete según su función en el [índice de paquetes](../reference/packages.md), o inspecciona un símbolo público en el [índice de API](../reference/api-index.mdx).
