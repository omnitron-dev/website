---
sidebar_position: 3
id: "es/community/changelog"
slug: "/es/docs/community/changelog"
title: "Notas de la versión"
description: "Qué se incluyó en Omnitron, dónde encontrar el código fuente correspondiente y cómo planificar una actualización."
locale: "es"
canonicalId: "community/changelog"
canonicalSha256: "86d8b82d626d596d"
---

# Notas de la versión {#release-notes}

El [índice de la API](../reference/api-index.mdx) cubre los 35 paquetes de
[Omnitron 0.4.45](https://github.com/omnitron-dev/omni/tree/v0.4.45).
Esta página destaca los cambios que afectan a la configuración, al código de aplicación y a las operaciones.
Para ver todas las versiones, consulta el [registro de cambios completo](https://github.com/omnitron-dev/omni/blob/v0.4.45/CHANGELOG.md).

## Qué se incluyó en 0.4.45 {#where-to-find-release-notes}

| Área | Qué revisar |
| --- | --- |
| Refuerzo de la admisión de almacenamiento local, sondas nativas y recuperación de Docker | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor) y [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) controlan el crecimiento concurrente de disco y MinIO mediante reservas persistentes del controlador; [`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor) inspeccionan los volúmenes montados bajo demanda; las sondas nativas de Docker (`probe-unverified`) y **Check space** / **Not ready** en Console verifican las comprobaciones de estado de contenedores recién creados; la recuperación local ante códigos de salida 255 de Docker y [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management) recuperan las pasarelas de checkout. |
| Incorporación de políticas de capacidad de clúster, retenciones de ubicación en Fleet y mejoras de flujo en Console | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig) y [`omnitron topology capacity`](../omnitron/topology.md#cli-parity) calculan los presupuestos de réplicas y pausan las actualizaciones continuas antes de superar la capacidad de reserva. [`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations) gestionan las retenciones de ubicación por endpoint exacto (`OmnitronFleet`: 9 métodos). [Console](../omnitron/console.md) añade grupos plegables **By project** en el panel, enlaces `?tab=` guardables en marcadores en Settings y Backups, un lector compartido del historial de métricas, **Replica capacity**, **Remove registration**, **Releases → Prune** con alcance delimitado y resúmenes de revisión, y aislamiento de borradores de Studio por conversación. |
| Unificación de despliegues desatendidos, actualizaciones directas en Linux y reatestación del SDK | [`xec update deploy`](../community/contributing.md#managed-controller-updates) y `xec update host-auto` coordinan reemplazos directos en frío del sistema Linux A→C (incluidos systemd 249 y la recuperación `observe-prepare`/`observe` mediante `service system-preview` y `fleet rollout system-preview`). [`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) y `sdk status --explain` confirman lanzamientos preservados y ediciones de `staticCheckoutFiles` en recibos con UUID de APFS. [`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis) valida migraciones locales preparadas de versiones, y `--add-application` / `--return-expansion` habilitan expansiones reversibles de una sola aplicación. |
| Endurecimiento de conmutación por error, plazos límite, flujos, métricas, almacenamiento y PM en Titan | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover) ahora realiza un intento de forma predeterminada y requiere `hints.idempotent: true` por llamada para la conmutación por error; añade `setBackendDraining`, `hints.signal` y `getBackendCallFailure`. Los transportes HTTP aplican plazos límite `min(requestTimeout, hints.timeout)` con `AbortSignal`, [`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads) añade tokens de lectura ES256 con alcance de método, [`PreparedWork`](../titan/application/shutdown.md) controla `activation: 'after-ready'`, y [`checkResponseCompatibility`](../titan/validation/contracts.md) comprueba el orden de despliegue. [`titan-metrics`](../titan/modules/metrics.mdx) añade un límite `maxSeries` (`getSeriesStatus()`), `METRICS_POSTGRES_SCHEMA_V2`, presupuestos de etiquetas previos al búfer y permisos reforzados en `MetricsRpcService`; [`titan-storage`](../titan/modules/storage.md) corrige la propagación de errores de `S3Adapter.exists()` y añade `AbortSignal` y `getReadMetrics()`; [`titan-pm`](../titan/modules/pm.mdx) implementa `heartbeat.maxMissed` y el traspaso de procesos iniciados sin confirmación; [`titan-notifications`](../titan/modules/notifications.mdx) añade `NotificationWorkerService.onDestroy()`; [`titan-discovery`](../titan/modules/discovery.mdx) cierra al destruirse las instancias independientes de Redis gestionadas por el módulo. |
| Confirmación de suscripciones de Netron, revisiones de lectura y refuerzo de Prism/Lumen | [`netron-react`](../frontend/netron/react.md) añade `QueryRead` (`lastReadRevision`, `isReadConfirmed`), observadores `useQuery` pasivos deshabilitados sin `queryFn`, y `useSubscription` WebSocket nativo confirmado (`status`, `generation`, `gap`, `onGap`, `backend`). [`netron-browser`](../frontend/netron/transports.md) añade drenaje de backends con nombre, `HttpRefusalError`, entramado posicional de `WebSocketPeer` y elección de líder multipestaña reforzada (traspaso en `pagehide`/`freeze`, latidos, `fallback: 'single-tab'`). [`prism`](../frontend/prism/index.md) restringe los reintentos HTTP predeterminados a métodos seguros (`GET`/`HEAD`/`OPTIONS`) y rechaza respuestas JSON ilegibles, reexporta `EmptyConfig`/`DashboardBlockLabels` desde `/blocks`, añade `/components/field/upload`, `/components/image` (`ImageAction`), `PrismProvider.muiLocale`, `createPrismThemeWithLocale`, `Table.rowGroup`, `Tabs.compactBelow` adaptable, `ConfirmDialog.mobileSheet`, `Markdown.math`, `placeMapLabels` y `SettingsDrawer.labels`. [`lumen-ui`](../lumen/this-site.md) valida los anclajes de búsqueda y muestra las traducciones de capítulos faltantes (`resolveSearchSelection`). |

## Qué se incluyó en 0.4.44 {#release-0-4-44}

- **0.4.44** introdujo reservas por lotes acotadas de almacenamiento local (`storage-batch`, `runtime-space`), `omnitron storage roots`, `omnitron fleet list/drain/resume/release-offline`, `omnitron topology capacity`, `omnitron sdk reattest`, `xec update deploy` / `host-auto` / `local-cleanup --installed`, `activation: 'after-ready'` (`PreparedWork`), `checkResponseCompatibility`, `@omnitron-dev/titan-auth/preset/service-token`, reintentos HTTP en Prism solo para métodos seguros, suscripciones WebSocket nativas confirmadas y revisiones `QueryRead`. **0.4.45** completó la ruta de despliegue directo en Linux A→C, las migraciones locales preparadas de versiones (`infra migrate --release --ledger`), los recibos del SDK con UUID de volumen APFS en macOS, la agrupación **By project** y los diagnósticos **Check space** / **Not ready** en Console, y actualizó las versiones fijadas del espacio de trabajo a pnpm `12.31.0`, Xec `^0.13.11` y Kysera `0.10.8`.

## Qué se incluyó en 0.4.43 {#release-0-4-43}

| Área | Qué revisar |
| --- | --- |
| Refuerzo de comprobaciones de estado JSON-RPC de Docker y credenciales de sonda | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) añade de forma opcional `boundedProbe`, `requireResult`, `probeNetrcFile` y `probeNetrcAuth` (`'basic' \| 'digest'`), junto con [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest). [`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) informa `startedAt` y `healthCheck` (`{ completedAt, exitCode }`) filtrados a la encarnación actual del contenedor. |
| Acotamiento de puertas de publicación, paralelización de retención del SDK y trazabilidad de líneas base del registro | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) establece plazos límite por puerta (`1..1440` min, por defecto `120` min) fijados a Git y verificados de nuevo antes de cada puerta. La retención del SDK copia y calcula hashes en paralelo con salida de progreso cada 2 segundos, [`sdk status --stack`](../omnitron/cli.md#development-sdk) verifica cadenas de actualizaciones `local-sync` aceptadas (`registrySdk`), y los [traspasos de backend](../omnitron/backend-handoff.md#replace-the-backend) verifican tanto los artefactos candidatos como los de reversión, además de los puntos de control `prepareBinding` del guardián. |
| Composición de herramientas MCP de Lumen y cancelación de resaltados/escaneos obsoletos | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) adjunta las herramientas y recursos de Lumen a un `McpServer` propiedad de la aplicación con límites de 128 elementos por herramienta y reversión atómica ante conflictos. [`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) acepta `{ signal }`, `CodeBlock` cancela resaltados reemplazados y contrae las colas sin estilo, `DocumentCode` se actualiza de forma incremental, y [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) aborta los escaneos SQL cancelados en los límites de página. |
| Endurecimiento de garantías de caché, salud, base de datos, planificador y eventos en Titan | [`HealthService`](../titan/modules/health.mdx#ttl-caching) fusiona comprobaciones en caché concurrentes por generación y contiene sondas abandonadas de controladores de BD/Redis. [`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) aísla transacciones anidadas o externas y restringe los reintentos de finalización de PostgreSQL a códigos directos `40001`/`40P01`. [`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) añade `context.preventRetry()`, `observerTimeout` y `maxPendingObservers`. [`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) añade `getL2TagStats()`, escrituras por desbordamiento solo en L1 a partir de 50 000 pares de etiquetas, `IL2CacheAdapter.expiresAt`, escritura diferida serializada con plazos absolutos y aislamiento de decoradores. [`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) toma instantáneas de los oyentes confirmados después de los interceptores `before` y verifica que las versiones de `@omnitron-dev/eventemitter` coincidan. |
| Aislamiento de lecturas sensibles en navegador y refuerzo de transportes Netron | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery) (y `useNetronSensitiveQuery` en `@omnitron-dev/prism/netron`) borra los datos privados de forma síncrona ante `pagehide`, pestaña oculta o pérdida de foco opcional de la ventana, y queda fuera de la deshidratación SSR. El [`RetryManager`](../frontend/netron/errors.md#retry-classification) predeterminado ahora requiere `idempotent: true` para HTTP `429`, el reintento de autenticación HTTP requiere `preRpc401` o `idempotent: true`, [`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) aplican pisos mínimos de `Retry-After`, y [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) cargan de forma diferida únicamente el transporte configurado. |
| Reducción de paquetes de rutas de Prism y mejora de la accesibilidad | Prism añade nueve subrutas específicas, incluyendo [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider) con LTR fijo, [`/update-monitor`](../frontend/prism/components.md#update-notices) y [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components) neutrales para servidor, [`/components/markdown-view`](../frontend/prism/components.md#contentrenderer), [`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer), [`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) y [`/components/emoji`](../frontend/prism/components.md#content); añade [`ComparisonScale`](../frontend/prism/components.md#table) e [`iconFocusRingProps`](../frontend/prism/theme.md#mixins); y carga bajo demanda MapLibre, PMTiles y campos `DateRangePicker`. |

## Qué se incluyó en 0.4.42 {#release-0-4-42}

- Lumen aplica estilos renderizados en servidor antes de que los componentes compartidos inicialicen sus cachés. Los ejemplos interactivos siguen cargándose bajo demanda.
- Netron React y Prism pueden compartir lecturas concurrentes dentro de un ámbito de acceso explícito. Titan informa contadores de admisión y observa las ventanas de reintento.
- Los administradores pueden restablecer métricas y registros operativos por separado en la CLI o en Console. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- Revisa un cambio de pasarela local tras un arranque en frío sin iniciar las aplicaciones. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## Novedades de la versión 0.4.41 {#release-0-4-41}

| Tarea | Qué revisar |
| --- | --- |
| Ensayar una migración aditiva de PostgreSQL con un propietario de datos independiente | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) y `OmnitronProject` (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) verifican las versiones en curso, candidatas y de retorno compatibles frente a un propietario de datos de PostgreSQL dedicado (`OmnitronPreservedDataOwner`) con aislamiento de escritura (writer fencing), comprobaciones de particiones mensuales y recibos de recuperación duraderos. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) prepara el retorno de un manejador del mismo SDK y `reviewRegistryCliRelease` verifica los programas históricos de migración del registro. |
| Ejecutar operaciones en línea de PostgreSQL entre migraciones confirmadas | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) añade los callbacks `afterMigration` y `afterMigrationPrefix` que comparten un único bloqueo consultivo de sesión, `MigrationSqlClient` prestado, `db` de Kysely prestado y `advisoryLockKey`; `HardenedMigrationRunner.upTo(target)` aplica un prefijo inclusivo. |
| Colaborar en documentos en vivo y flujos de revisión estructurados | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) amplía `LumenService` a 38 métodos RPC a través de 14 migraciones (`lumen_001`–`lumen_014`): ediciones por rango con cursores reanudables, historial y restauración de revisiones, debates anclados y menciones, sugerencias, rutas/etapas/quórums/recordatorios/escalados/reequilibrios de revisión condicionales, flujos de resumen y analítica de revisiones, confirmaciones de lectura de la bandeja de entrada personal y sincronización de selección multiinstancia mediante Redis (`createRedisLiveEditBus`). Los [espacios de trabajo de investigación de Prism](../frontend/prism/research.md) incorporan `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, ecuaciones y tablas visuales en TipTap y `useKnowledgeNavigation`. |
| Asignar selecciones del DOM al código fuente Markdown y realizar seguimiento de alternativas de demostraciones matemáticas | `@omnitron-dev/lumen-ast` añade `projectTextRange` para la proyección exacta de código fuente a texto UTF-16 ([Autoría](../lumen/authoring.md#programmatic-ast-and-ui)), y `@omnitron-dev/lumen` incorpora publicaciones matemáticas de `CorpusGraph` y el recálculo de soporte para múltiples demostraciones ([Resumen de Lumen](../lumen/overview.md#mathematical-publications)). |
| Limpiar la caché obsoleta al revocar el acceso | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) limpia tanto las entradas de consultas regulares como infinitas y `keepPreviousData` ante respuestas finales 401/403, y cancela las lecturas pendientes en `setError`; `@omnitron-dev/netron-browser/middleware` (y `@omnitron-dev/prism/netron`) exportan `errorStatus` junto con `isAuthError`. |
| Clasificar alertas, flujos, contenedores, trazas y paneles en [Console](../omnitron/console.md) | Bandeja de entrada unificada de notificaciones de alertas y flujos (`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, `NotificationCenter` y `ReviewDialog` de Prism), guardas de revisión optimistas en reglas de alertas (`expectedRevision`), vinculación de `expectedContainerId` para acciones de contenedores, navegación de registros a trazas, búsqueda de proyectos y pipelines, expiración de preparación obsoleta y edición de paneles mediante teclado. |

## Novedades de la versión 0.4.40 {#release-0-4-40}

| Tarea | Qué revisar |
| --- | --- |
| Revisar copias de seguridad y alcance del espacio de trabajo en [Console](../omnitron/console.md#backups) | La barra lateral y la paleta de comandos agrupan las tareas del controlador y del proyecto en cinco secciones. La nueva página **Copias de seguridad** (`/backups`) muestra la cobertura, registros de archivo con búsqueda y recibos de operación. Al editar el destino SSH de un nodo se borran las credenciales anteriores y se requiere una selección explícita. |
| Recargar un módulo Lua de la pasarela local | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) revisa un cambio de `lua/*.lua` entre dos commits de Git frente a los archivos montados en vivo y verifica los procesos de trabajo (workers) de OpenResty de reemplazo conservando el contenedor. |
| Recuperar una carga directa rechazada en la pasarela | El destinatario escribe los archivos entrantes como la cuenta de servicio registrada (`0600`) y valida la identidad del archivo antes de la publicación. La [preparación de la pasarela](../omnitron/releases.md#prepare-gateway) admite un único reintento revisado solo estático tras un rechazo. |
| Reanudar un traspaso de backend interrumpido | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) inspecciona en modo de solo lectura una activación interrumpida. Las instalaciones de usuario gestionadas en macOS verifican la supervisión descargada y admiten [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) después de que finalice un origen restaurado. |
| Delimitar el apagado ordenado en [Titan](../titan/application/shutdown.md#appstop-options) | La llamada directa `app.stop({ timeout })` comparte un único plazo límite monotónico entre el drenado, los hooks, las tareas de apagado, la liberación de recursos, la detención de Netron y los manejadores de limpieza. |
| Mantener el foco y el desplazamiento predecibles en la interfaz de usuario | [`MobileSidenav` de Prism](../frontend/prism/layouts.md#behaviour) cierra su panel lateral y libera la captura de foco y el bloqueo de desplazamiento cuando pasa a vista de escritorio. El [grafo de conocimiento](../frontend/prism/components.md#knowledgegraph) etiqueta su diálogo expandido a partir de su título y devuelve el foco a Expandir. Las [pestañas de Lumen](../lumen/architecture.md#static-html-and-selective-react-activation) mantienen activos los paneles con foco durante la hidratación y aplazan el colapso del panel durante las pulsaciones del puntero. |

## Novedades de la versión 0.4.39 {#release-0-4-39}

| Tarea | Qué revisar |
| --- | --- |
| Confirmar un [lote de eventos de Titan](../titan/modules/events.mdx#transactions) | Ahora la confirmación espera cada acuse de recibo y se detiene en caso de fallo. Usa cada lote una sola vez y reconcilia los efectos anteriores. |
| Mantener abierto el trabajo sin guardar | Los [avisos de actualización de Prism](../frontend/prism/components.md#update-notices) distinguen una nueva compilación de un fallo al cargar un recurso. [Console](../omnitron/console.md#publishing-console-updates) ofrece una recarga conservando los editores. |
| Diagnosticar un reinicio | Utiliza la [generación de lanzamiento](../omnitron/console.md#which-launch) al leer el estado de preparación. El historial de registros puede abarcar varios reinicios. La denegación de acceso limpia las instantáneas afectadas. |
| Mejorar el primer renderizado | Los [diseños de Lumen](../lumen/this-site.md#client-asset-url) pueden precargar una fuente con huella digital y compartir URLs de CSS idénticas. Prism posiciona la página activa en la barra lateral antes de la activación. |
| Revisar una rama más reciente | [Fija ambas revisiones de origen](../omnitron/releases.md#published-source) para una única actualización. La copia de trabajo registrada permanece en su lugar. |
| Verificar evidencia de infraestructura anterior | Las [comprobaciones de montaje](../omnitron/backend-handoff.md#historical-mounts) pueden validar un recibo histórico completo utilizando la misma observación de Docker. La entrega nativa asigna presupuesto tanto a la validación como a la extracción de archivos. |

## Novedades de la versión 0.4.38 {#release-0-4-38}

| Tarea | Cambio |
| --- | --- |
| Instalar paquetes | Las estaciones de trabajo y los entornos de CI pueden [descargar paquetes sin iniciar sesión](../getting-started/package-registry.md). La publicación sigue requiriendo el publicador gestionado. |
| Confirmar la entrega de eventos locales | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) permite al productor esperar a los oyentes inmediatos antes de marcar un elemento del outbox como entregado. Los consumidores aún deben gestionar duplicados. |
| Actualizar una pasarela | Un [cambio de pasarela](../omnitron/releases.md#prepare-gateway) revisado puede preparar un módulo Lua de OpenResty existente en hosts compatibles. La revisión cubre los workers en ejecución, ambos árboles y la versión de retorno. |
| Evaluar un lanzamiento fallido | La ruta de despliegue retenida comprueba resultados recientes de sondeos HTTP. Observar el mismo fallo en caché varias veces no autoriza una reversión. |
| Recuperar la publicación | Si solo falta la versión en GitHub, [verifica el espacio de trabajo de publicación original](./contributing.md#browser-approval-for-a-package-batch) antes de repararlo. |

## Cambios recientes por tarea {#recent-changes}

- **0.4.37** hizo de la preservación de la infraestructura el comportamiento predeterminado para las actualizaciones de stacks con Xec. Las pasarelas directas existentes pueden preparar nuevos recursos estáticos antes de realizar el cambio. Consulta primero la [admisión de versiones](../omnitron/releases.md).
- **0.4.35–0.4.36** añadieron una transición revisada del SDK del registro y la preparación de una instantánea de reversión mientras las aplicaciones siguen ejecutándose.
- **0.4.32** añadió la copia de código fuente accesible por teclado en Lumen. Netron React añadió la eliminación de consultas y la limpieza de caché para vistas montadas.

## Novedades de la versión 0.4.17 {#release-0-4-17}

| Área | Qué cambia para ti |
| --- | --- |
| Recuperación de acceso | Un propietario de la instalación puede registrar una passkey y guardar códigos de un solo uso sin conexión. Una aplicación emparejada puede entonces reemplazar la contraseña del propietario y revocar las sesiones anteriores. [Recuperación del propietario](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK del proyecto | Una versión puede requerir archivos del SDK incluidos en el repositorio con la aplicación. Tras el desarrollo local, restaura esa distribución con `omnitron sdk vendored` y verifica los archivos instalados con `omnitron sdk status`. [Selección del SDK](../omnitron/releases.md) |
| Almacenamiento de objetos | Las copias en S3 preservan claves que contienen Unicode, espacios y secuencias de escape de porcentaje literales. [Operaciones de almacenamiento](../titan/modules/storage.md#operations) |

## Novedades de la versión 0.4.16 {#release-0-4-16}

| Área | Qué cambia para ti |
| --- | --- |
| Despliegues remotos | Cuando se cae una conexión, el controlador puede utilizar el resultado de inicio del nodo receptor y los archivos verificados para reintentar. Un inicio parcial informa qué aplicaciones ya están en línea. [Recuperación de despliegues](../omnitron/releases.md) |
| Documentación | Lumen preserva los encabezados de las tablas y la alineación de las columnas en HTML, Markdown y PDF. Los comentarios de código permanecen legibles en ambos temas. Las rutas de navegación siguen el tema activo desde la primera página renderizada. [Lumen](../lumen/architecture.md) |
| Aplicaciones React | Prism conserva el estado de los componentes hijos cuando se reconstruye una lista de proveedores. Netron aísla las sesiones de memoria predeterminadas por cliente y respeta el almacenamiento explícito del navegador en su cliente React y proveedor de autenticación. [Netron para React](../frontend/netron/multi-backend.md) |
| Notificaciones | Cerrar Rotif durante el inicio libera a los publicadores en espera. Las suscripciones multiproceso preservan los patrones de canal completos. [Notificaciones de Titan](../titan/modules/notifications.mdx) |

## Novedades de la versión 0.4.15 {#release-0-4-15}

| Si quieres… | Empieza aquí |
| --- | --- |
| Trabajar con varios agentes en un mismo proyecto | Crea una sala, elige un líder y conecta adaptadores locales. Los miembros pueden compartir notas y aceptar asignaciones. [Agent Studio](../omnitron/studio.md#team-room) |
| Automatizar una operación | Dibuja un flujo, previsualiza un evento de muestra y revisa su siguiente revisión antes de la activación. Otro controlador registrado puede recibir un borrador inactivo para su propia revisión. [Flujos de eventos](../omnitron/flows.md) |
| Averiguar por qué un nodo generó una alerta de almacenamiento | Inspecciona las observaciones de RAID y NVMe del nodo Linux que informa en Console. [Estado del almacenamiento del host](../omnitron/diagnostics.md#host-storage-health) |
| Construir un sitio de documentación | Lumen cede el control entre páginas durante el renderizado en paralelo y puede servir una generación publicada sin cargar su renderizador. [Renderizado de un corpus grande](../lumen/architecture.md#rendering-a-large-corpus) |

La versión también abarca actualizaciones del controlador, retención de versiones, Netron React y Prism. Para consultar la lista completa y versiones anteriores, lee el [registro de cambios del repositorio](https://github.com/omnitron-dev/omni/blob/v0.4.45/CHANGELOG.md).

## Relacionar una instalación con su código fuente {#versioning-policy}

1. Comprueba el paquete instalado con `npm ls @omnitron-dev/titan`, o sustitúyelo por el paquete que utilice tu aplicación.
2. Abre la etiqueta Git correspondiente. Sus manifiestos declaran los entornos de ejecución compatibles y los rangos de dependencias peer.
3. Para los cambios descritos como **main**, revisa el commit indicado antes de depender de ellos. **Propuesta de diseño** identifica una especificación con trabajo pendiente de implementar.

### Cómo se alinean las versiones de los paquetes {#per-package-versioning}

El flujo de trabajo de publicación de Xec promueve las notas redactadas bajo **Unreleased** a la sección con versión cuando prepara un lanzamiento. El repositorio utiliza una única versión de lanzamiento para el conjunto publicado. Proyectos independientes como Xec y Kysera tienen sus propios historiales de versiones. [Proceso de lanzamiento](./contributing.md#release-process)

### Compatibilidad previa a la versión 1.0 {#pre-10-exception}

Una versión menor previa a la 1.0 puede modificar contratos públicos. Comprueba conjuntamente el cliente y el servidor al actualizar servicios desplegados de forma independiente.

## Planificar una actualización {#upgrade-guides}

Lee las entradas intermedias del registro de cambios, fija tu grafo de dependencias y ejercita las rutas que utiliza tu proyecto. Una actualización del entorno de ejecución también requiere una compilación compatible de la aplicación y una ruta de recuperación probada. [Compatibilidad](../reference/compatibility.md) · [Actualizaciones del entorno de ejecución](../omnitron/cli.md#local-runtime-updates)

### Identificar cambios incompatibles {#breaking-change-communication}

Compara los dos registros de cambios etiquetados, las declaraciones públicas y las notas de migración para las rutas que utiliza tu aplicación. Las [guías de migración](../titan/migrations/index.md) describen transiciones específicas e identifican los diseños propuestos.

### Consultar el soporte {#support-windows}

Para conocer los requisitos del entorno de ejecución, consulta [Compatibilidad](../reference/compatibility.md). La [política de seguridad](./security.md#supported-versions) identifica las líneas de lanzamiento con soporte para los reportes de vulnerabilidades.

## Seguir los lanzamientos {#subscribe-to-releases}

### Fechas de publicación {#release-cadence}

Usa la etiqueta Git para fechar un lanzamiento. El [registro de paquetes](../getting-started/package-registry.md) registra la fecha y hora de importación de los archivos migrados. Comprueba la versión exacta del paquete y su integridad al comparar lanzamientos.

GitHub proporciona el [archivo de lanzamientos](https://github.com/omnitron-dev/omni/releases) y el [canal Atom](https://github.com/omnitron-dev/omni/releases.atom). Para comprobar un paquete de forma independiente, ejecuta `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Referencias relacionadas {#see-also}

Encuentra un paquete según su función en el [índice de paquetes](../reference/packages.md), o inspecciona un símbolo público en el [índice de la API](../reference/api-index.mdx).
