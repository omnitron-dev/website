---
sidebar_position: 3
id: "es/community/changelog"
slug: "/es/docs/community/changelog"
title: "Notas de la versión"
description: "Qué se incluyó en Omnitron, dónde encontrar el código fuente correspondiente y cómo planificar una actualización."
locale: "es"
canonicalId: "community/changelog"
canonicalSha256: "2f44954f8293062d"
---

# Notas de la versión {#release-notes}

El [índice de API](../reference/api-index.mdx) cubre los 35 paquetes de
[Omnitron 0.4.42](https://github.com/omnitron-dev/omni/tree/v0.4.42).
Esta página destaca los cambios que afectan a la configuración, el código de las aplicaciones y las operaciones.
Para consultar cada versión, véase el [registro de cambios completo](https://github.com/omnitron-dev/omni/blob/v0.4.42/CHANGELOG.md).

## Novedades en 0.4.42 {#where-to-find-release-notes}

- Lumen aplica los estilos del servidor antes de que los componentes compartidos inicialicen sus cachés. Los ejemplos interactivos siguen cargándose bajo demanda.
- Netron React y Prism pueden agrupar lecturas simultáneas en un ámbito de acceso explícito. Titan expone contadores de admisión y respeta los intervalos de reintento.
- Los administradores pueden borrar por separado las métricas y los registros operativos desde la CLI o la Console. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- Revise los cambios de la puerta de enlace local después de un arranque en frío sin iniciar las aplicaciones. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## Novedades en 0.4.41 {#release-0-4-41}

| Tarea | Qué revisar |
| --- | --- |
| Ensayar una migración aditiva de PostgreSQL con un propietario de datos independiente | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) y `OmnitronProject` (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) verifican las versiones en ejercicio, candidatas y de retorno compatibles frente a un propietario de datos PostgreSQL dedicado (`OmnitronPreservedDataOwner`) con aislamiento de escritura, comprobaciones de particiones mensuales y recibos de recuperación duraderos. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) prepara un retorno de manejadores del mismo SDK y `reviewRegistryCliRelease` verifica los programas históricos de migración de registro. |
| Ejecutar tareas en línea de PostgreSQL entre migraciones confirmadas | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) añade las retrollamadas `afterMigration` y `afterMigrationPrefix` que comparten un único bloqueo consultivo de sesión, `MigrationSqlClient` prestado, `db` de Kysely prestada y `advisoryLockKey`; `HardenedMigrationRunner.upTo(target)` aplica un prefijo inclusivo. |
| Colaborar en documentos en vivo y flujos de trabajo de revisión estructurados | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) amplía `LumenService` a 38 métodos RPC a través de 14 migraciones (`lumen_001`–`lumen_014`): ediciones por rango con cursores reanudables, historial de revisiones y restauración, discusiones ancladas y menciones, sugerencias, rutas/etapas/quórums/recordatorios/escalaciones/reequilibrios de revisión condicionales, flujos de resumen y analítica de revisiones, recibos de lectura de bandeja de entrada personal y sincronización de selección multiinstancia en Redis (`createRedisLiveEditBus`). Los [espacios de trabajo de investigación de Prism](../frontend/prism/research.md) añaden `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, ecuaciones y tablas visuales en TipTap y `useKnowledgeNavigation`. |
| Mapear selecciones del DOM al código fuente Markdown y rastrear alternativas de demostraciones matemáticas | `@omnitron-dev/lumen-ast` añade `projectTextRange` para la proyección exacta UTF-16 de fuente a texto ([Creación de contenido](../lumen/authoring.md#programmatic-ast-and-ui)), y `@omnitron-dev/lumen` añade publicaciones matemáticas `CorpusGraph` y recálculo de soporte multidemo ([Descripción general de Lumen](../lumen/overview.md#mathematical-publications)). |
| Limpiar la caché obsoleta al revocar el acceso | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) limpia tanto las entradas de consultas normales e infinitas como `keepPreviousData` ante respuestas finales 401/403 y cancela las lecturas pendientes en `setError`; `@omnitron-dev/netron-browser/middleware` (y `@omnitron-dev/prism/netron`) exportan `errorStatus` junto con `isAuthError`. |
| Clasificar alertas, flujos, contenedores, trazas y paneles en [Console](../omnitron/console.md) | Bandeja de entrada unificada de notificaciones de alertas y flujos (`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, `NotificationCenter` y `ReviewDialog` de Prism), guardas optimistas de revisión en reglas de alerta (`expectedRevision`), vinculación de `expectedContainerId` para acciones de contenedores, navegación de registros a trazas, búsqueda de proyectos y canalizaciones, caducidad de disponibilidad obsoleta y edición de paneles mediante teclado. |

## Novedades en 0.4.40 {#release-0-4-40}

| Tarea | Qué revisar |
| --- | --- |
| Revisar copias de seguridad y ámbito del espacio de trabajo en [Console](../omnitron/console.md#backups) | La barra lateral y la paleta de comandos agrupan las tareas del controlador y del proyecto en cinco secciones. La nueva página **Copias de seguridad** (`/backups`) muestra la cobertura, los registros de archivo buscables y los recibos de operación. Al editar el destino SSH de un nodo se borran las credenciales anteriores y se exige una selección explícita. |
| Recargar un módulo Lua de puerta de enlace local | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) revisa un cambio de `lua/*.lua` entre dos commits de Git frente a los archivos montados en vivo y verifica los trabajadores OpenResty de reemplazo conservando el contenedor. |
| Recuperar una carga directa de puerta de enlace rechazada | El receptor escribe los archivos entrantes como la cuenta de servicio inscrita (`0600`) y valida la identidad del archivo antes de su publicación. La [preparación de puerta de enlace](../omnitron/releases.md#prepare-gateway) admite un único reintento revisado solo para contenido estático tras un rechazo. |
| Reanudar un traspaso de backend interrumpido | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) inspecciona en modo de solo lectura una activación interrumpida. Las instalaciones de usuario gestionadas en macOS verifican la supervisión descargada y admiten [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) después de que finalice un origen restaurado. |
| Limitar el apagado ordenado en [Titan](../titan/application/shutdown.md#appstop-options) | La llamada directa `app.stop({ timeout })` comparte un único plazo monotónico entre el drenaje, los hooks, las tareas de apagado, la eliminación de recursos, la detención de Netron y los manejadores de limpieza. |
| Mantener el foco y el desplazamiento predecibles en la interfaz | [`MobileSidenav` de Prism](../frontend/prism/layouts.md#behaviour) cierra su cajón y libera la trampa de foco y el bloqueo de desplazamiento cuando el modo de escritorio toma el control. [Grafo de conocimiento](../frontend/prism/components.md#knowledgegraph) etiqueta su diálogo expandido a partir de su título y devuelve el foco a Expandir. Las [pestañas de Lumen](../lumen/architecture.md#static-html-and-selective-react-activation) mantienen activos los paneles enfocados durante la hidratación y aplazan el colapso del panel durante las pulsaciones del puntero. |

## Novedades en 0.4.39 {#release-0-4-39}

| Tarea | Qué revisar |
| --- | --- |
| Confirmar un [lote de eventos de Titan](../titan/modules/events.mdx#transactions) | La confirmación ahora espera cada acuse de recibo y se detiene ante un fallo. Usa cada lote una sola vez y reconcilia los efectos anteriores. |
| Mantener abierto el trabajo sin guardar | Los [avisos de actualización de Prism](../frontend/prism/components.md#update-notices) separan una nueva compilación de un fallo al cargar un recurso. [Console](../omnitron/console.md#publishing-console-updates) ofrece recargar conservando los editores. |
| Diagnosticar un reinicio | Usa la [generación de lanzamiento](../omnitron/console.md#which-launch) al leer el estado de disponibilidad. El historial de registros puede abarcar varios reinicios. La denegación de acceso limpia las instantáneas afectadas. |
| Mejorar el primer pintado | Los [diseños de Lumen](../lumen/this-site.md#client-asset-url) pueden precargar una fuente con huella digital y compartir URLs de CSS idénticas. Prism posiciona la página activa en la barra lateral antes de la activación. |
| Revisar una rama más reciente | [Fija ambas revisiones de origen](../omnitron/releases.md#published-source) para una única actualización. La copia de trabajo registrada permanece en su lugar. |
| Verificar evidencia de infraestructura anterior | Las [comprobaciones de montaje](../omnitron/backend-handoff.md#historical-mounts) pueden validar un recibo histórico completo usando la misma observación de Docker. La entrega nativa presupuesta tanto la validación del archivo como su extracción. |

## Novedades en 0.4.38 {#release-0-4-38}

| Tarea | Cambio |
| --- | --- |
| Instalar paquetes | Las estaciones de trabajo y la CI pueden [descargar paquetes sin iniciar sesión](../getting-started/package-registry.md). La publicación sigue requiriendo el publicador gestionado. |
| Confirmar la entrega local de eventos | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) permite al productor esperar a los oyentes inmediatos antes de marcar un elemento de la bandeja de salida como entregado. Los consumidores aún deben gestionar duplicados. |
| Actualizar una puerta de enlace | Un [cambio de puerta de enlace](../omnitron/releases.md#prepare-gateway) revisado puede preparar un módulo Lua de OpenResty existente en hosts compatibles. La revisión cubre los trabajadores en ejecución, ambos árboles y la versión de retorno. |
| Evaluar un lanzamiento fallido | La ruta de despliegue retenida comprueba resultados frescos de sondas HTTP. Ver el mismo fallo en caché varias veces no puede autorizar una reversión. |
| Recuperar una publicación | Si solo falta la versión en GitHub, [verifica el espacio de trabajo de publicación original](./contributing.md#browser-approval-for-a-package-batch) antes de repararlo. |

## Cambios recientes por tarea {#recent-changes}

- **0.4.37** convirtió la preservación de infraestructura en el comportamiento predeterminado para las actualizaciones de pila con Xec. Las puertas de enlace directas existentes pueden preparar nuevos activos estáticos antes de realizar el cambio. Revisa primero la [admisión de versiones](../omnitron/releases.md).
- **0.4.35–0.4.36** añadió una transición revisada del SDK de registro y la preparación de una instantánea de reversión mientras las aplicaciones continúan ejecutándose.
- **0.4.32** añadió la copia de código fuente accesible por teclado en Lumen. Netron React añadió la eliminación de consultas y la limpieza de caché para vistas montadas.

## Novedades en 0.4.17 {#release-0-4-17}

| Área | Qué cambia para ti |
| --- | --- |
| Recuperación de acceso | Un propietario de instalación puede registrar una llave de acceso y guardar códigos de un solo uso sin conexión. Una aplicación emparejada puede entonces reemplazar la contraseña del propietario y revocar sesiones anteriores. [Recuperación del propietario](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK del proyecto | Una versión puede requerir archivos del SDK confirmados junto con la aplicación. Tras el desarrollo local, restaura esa distribución con `omnitron sdk vendored` y verifica los archivos instalados con `omnitron sdk status`. [Selección de SDK](../omnitron/releases.md) |
| Almacenamiento de objetos | Las copias en S3 conservan claves que contienen Unicode, espacios y secuencias de escape de porcentaje literales. [Operaciones de almacenamiento](../titan/modules/storage.md#operations) |

## Novedades en 0.4.16 {#release-0-4-16}

| Área | Qué cambia para ti |
| --- | --- |
| Despliegues remotos | Cuando se pierde una conexión, el controlador puede usar el resultado de inicio del nodo receptor y los archivos comprobados para reintentar. Un inicio parcial informa las aplicaciones que ya están en línea. [Recuperación de despliegues](../omnitron/releases.md) |
| Documentación | Lumen conserva los encabezados de tabla y la alineación de columnas en HTML, Markdown y PDF. Los comentarios de código permanecen legibles en ambos temas. Las rutas de navegación siguen el tema activo desde la primera página renderizada. [Lumen](../lumen/architecture.md) |
| Aplicaciones React | Prism conserva el estado de los hijos cuando se reconstruye una lista de proveedores. Netron aísla las sesiones de memoria predeterminadas por cliente y respeta el almacenamiento explícito del navegador en su cliente React y proveedor de autenticación. [Netron para React](../frontend/netron/multi-backend.md) |
| Notificaciones | Cerrar Rotif durante el inicio libera a los publicadores en espera. Las suscripciones multiproceso conservan patrones de canal completos. [Notificaciones de Titan](../titan/modules/notifications.mdx) |

## Novedades en 0.4.15 {#release-0-4-15}

| Si quieres… | Empieza aquí |
| --- | --- |
| Trabajar con varios agentes en un proyecto | Crea una sala, elige un líder y conecta adaptadores locales. Los miembros pueden compartir notas y aceptar asignaciones. [Agent Studio](../omnitron/studio.md#team-room) |
| Automatizar una operación | Dibuja un flujo, previsualiza un evento de muestra y revisa su siguiente revisión antes de la activación. Otro controlador inscrito puede recibir un borrador inactivo para su propia revisión. [Flujos de eventos](../omnitron/flows.md) |
| Averiguar por qué un nodo generó una alerta de almacenamiento | Inspecciona las observaciones de RAID y NVMe del nodo Linux informante en Console. [Estado del almacenamiento del host](../omnitron/diagnostics.md#host-storage-health) |
| Construir un sitio de documentación | Lumen cede el control entre páginas durante el renderizado paralelo y puede servir una generación publicada sin cargar su renderizador. [Renderizado de un gran corpus](../lumen/architecture.md#rendering-a-large-corpus) |

La versión también incluye actualizaciones del controlador, retención de versiones, Netron React y Prism. Para la lista completa y versiones anteriores, lee el [registro de cambios del repositorio](https://github.com/omnitron-dev/omni/blob/v0.4.42/CHANGELOG.md).

## Asociar una instalación con su código fuente {#versioning-policy}

1. Compruebe el paquete instalado con `npm ls @omnitron-dev/titan`, o sustitúyalo por el paquete que utilice su aplicación.
2. Abra la etiqueta de Git correspondiente. Sus manifiestos declaran los entornos de ejecución compatibles y los rangos de dependencias entre pares.
3. Para los cambios descritos como **main**, revise el commit indicado antes de depender de ellos. **Propuesta de diseño** identifica una especificación con trabajo aún pendiente de implementar.

### Cómo se alinean las versiones de los paquetes {#per-package-versioning}

El flujo de trabajo de publicación de Xec promueve las notas redactadas en **Sin publicar** a la sección versionada cuando prepara un lanzamiento. El repositorio utiliza una única versión de lanzamiento para el conjunto publicado. Proyectos independientes como Xec y Kysera tienen sus propios historiales de lanzamientos. [Proceso de lanzamiento](./contributing.md#release-process)

### Compatibilidad previa a la versión 1.0 {#pre-10-exception}

Una versión menor previa a la 1.0 puede modificar contratos públicos. Compruebe su cliente y su servidor en conjunto al actualizar servicios desplegados de forma independiente.

## Planificar una actualización {#upgrade-guides}

Lea las entradas intermedias del registro de cambios, fije su grafo de dependencias y pruebe las rutas que utiliza su proyecto. Una actualización del entorno de ejecución también requiere una compilación de aplicación compatible y una ruta de recuperación probada. [Compatibilidad](../reference/compatibility.md) · [Actualizaciones del entorno de ejecución](../omnitron/cli.md#local-runtime-updates)

### Identificar cambios incompatibles {#breaking-change-communication}

Compare los registros de cambios de ambas etiquetas, las declaraciones públicas y las notas de migración para las rutas que utiliza su aplicación. Las [guías de migración](../titan/migrations/index.md) describen transiciones específicas e identifican los diseños propuestos.

### Consultar el soporte {#support-windows}

Para conocer los requisitos del entorno de ejecución, consulte [Compatibilidad](../reference/compatibility.md). La [política de seguridad](./security.md#supported-versions) identifica las líneas de lanzamiento compatibles para los reportes de vulnerabilidades.

## Seguir los lanzamientos {#subscribe-to-releases}

### Fechas de publicación {#release-cadence}

Use la etiqueta de Git para fechar un lanzamiento. El [registro de paquetes](../getting-started/package-registry.md) registra la hora de importación de los archivos migrados. Verifique la versión exacta y la integridad del paquete al comparar lanzamientos.

GitHub proporciona el [archivo de lanzamientos](https://github.com/omnitron-dev/omni/releases) y el [canal Atom](https://github.com/omnitron-dev/omni/releases.atom). Para consultar un paquete de forma independiente, ejecute `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Referencias relacionadas {#see-also}

Encuentre un paquete según su función en el [índice de paquetes](../reference/packages.md), o inspeccione un símbolo público en el [índice de la API](../reference/api-index.mdx).
