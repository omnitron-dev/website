---
sidebar_position: 3
id: "es/community/changelog"
slug: "/es/docs/community/changelog"
title: "Notas de la versión"
description: "Qué novedades incluye Omnitron, dónde encontrar el código fuente correspondiente y cómo planificar una actualización."
locale: "es"
canonicalId: "community/changelog"
canonicalSha256: "270e13247ee784de"
---

# Notas de la versión {#release-notes}

El [índice de la API](../reference/api-index.mdx) cubre los 35 paquetes de
[Omnitron 0.4.40](https://github.com/omnitron-dev/omni/tree/v0.4.40).
Esta página destaca los cambios que afectan a la configuración, al código de la aplicación y a las operaciones.
Para consultar todas las versiones, consulta el [registro de cambios completo](https://github.com/omnitron-dev/omni/blob/v0.4.40/CHANGELOG.md).

## Novedades en la versión 0.4.40 {#where-to-find-release-notes}

| Tarea | Qué revisar |
| --- | --- |
| Revisar copias de seguridad y el ámbito del espacio de trabajo en [Console](../omnitron/console.md#backups) | La barra lateral y la paleta de comandos agrupan las tareas del controlador y del proyecto en cinco secciones. La nueva página **Backups** (`/backups`) muestra la cobertura, registros de archivos buscables y recibos de operaciones. Editar el destino SSH de un nodo borra las credenciales anteriores y requiere una selección explícita. |
| Recargar un módulo Lua de una puerta de enlace local | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) revisa un cambio de `lua/*.lua` entre dos commits de Git frente a los archivos montados en vivo y verifica los trabajadores de reemplazo de OpenResty conservando el contenedor. |
| Recuperar una carga directa rechazada hacia una puerta de enlace | El receptor escribe los archivos entrantes como la cuenta de servicio inscrita (`0600`) y valida la identidad del archivo antes de la publicación. La [preparación de puertas de enlace](../omnitron/releases.md#prepare-gateway) admite un único reintento revisado solo estático tras un rechazo. |
| Reanudar un traspaso de backend interrumpido | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) inspecciona en modo de solo lectura una activación interrumpida. Las instalaciones administradas de usuario en macOS verifican la supervisión descargada y admiten [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) después de que finalice un origen restaurado. |
| Limitar el apagado ordenado en [Titan](../titan/application/shutdown.md#appstop-options) | La llamada directa `app.stop({ timeout })` comparte un único plazo monótono entre el drenaje, los hooks, las tareas de apagado, la eliminación de recursos, la detención de Netron y los manejadores de limpieza. |
| Mantener predecibles el enfoque y el desplazamiento en la interfaz | [`MobileSidenav` de Prism](../frontend/prism/layouts.md#behaviour) cierra su cajón y libera la trampa de enfoque y el bloqueo de desplazamiento cuando la vista de escritorio toma el control. El [grafo de conocimiento](../frontend/prism/components.md#knowledgegraph) etiqueta su diálogo expandido a partir de su título y devuelve el enfoque a Expand. Las [pestañas de Lumen](../lumen/architecture.md#static-html-and-selective-react-activation) mantienen activos los paneles enfocados durante la hidratación y posponen el colapso del panel mientras se mantiene pulsado el puntero. |

## Novedades en la versión 0.4.39 {#release-0-4-39}

| Tarea | Qué revisar |
| --- | --- |
| Confirmar un [lote de eventos de Titan](../titan/modules/events.mdx#transactions) | Ahora la confirmación espera cada acuse de recibo y se detiene en caso de fallo. Usa cada lote una sola vez y reconcilia los efectos anteriores. |
| Mantener abierto el trabajo sin guardar | Los [avisos de actualización de Prism](../frontend/prism/components.md#update-notices) separan una nueva compilación de un fallo al cargar un recurso. [Console](../omnitron/console.md#publishing-console-updates) ofrece una recarga conservando los editores. |
| Diagnosticar un reinicio | Usa la [generación de lanzamiento](../omnitron/console.md#which-launch) al leer el estado de disponibilidad. El historial de registros puede abarcar varios reinicios. La denegación de acceso borra las instantáneas afectadas. |
| Mejorar el primer pintado | Las [disposiciones de Lumen](../lumen/this-site.md#client-asset-url) pueden precargar una fuente con huella digital y compartir URL de CSS idénticas. Prism posiciona la página activa en la barra lateral antes de la activación. |
| Revisar una rama más reciente | [Fija ambas revisiones de origen](../omnitron/releases.md#published-source) para una única actualización. La copia de trabajo registrada permanece en su lugar. |
| Verificar evidencia previa de infraestructura | Las [comprobaciones de montaje](../omnitron/backend-handoff.md#historical-mounts) pueden validar un recibo histórico completo utilizando la misma observación de Docker. La entrega nativa asigna presupuesto tanto a la validación como a la extracción de archivos. |

## Novedades en la versión 0.4.38 {#release-0-4-38}

| Tarea | Cambio |
| --- | --- |
| Instalar paquetes | Las estaciones de trabajo y la CI pueden [descargar paquetes sin iniciar sesión](../getting-started/package-registry.md). La publicación sigue requiriendo el publicador administrado. |
| Confirmar la entrega local de eventos | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) permite que el productor espere a los oyentes inmediatos antes de marcar como entregado un elemento de la bandeja de salida. Los consumidores aún deben gestionar duplicados. |
| Actualizar una puerta de enlace | Un [cambio de puerta de enlace](../omnitron/releases.md#prepare-gateway) revisado puede preparar un módulo Lua de OpenResty existente en hosts compatibles. La revisión cubre los trabajadores en ejecución, ambos árboles y la versión de retorno. |
| Evaluar un lanzamiento fallido | La ruta de despliegue retenida comprueba resultados recientes de sondas HTTP. Ver el mismo fallo en caché varias veces no puede autorizar una reversión. |
| Recuperar una publicación | Si solo falta la versión en GitHub, [verifica el espacio de trabajo original de la versión](./contributing.md#browser-approval-for-a-package-batch) antes de repararla. |

## Cambios recientes por tarea {#recent-changes}

- **0.4.37** convirtió la preservación de la infraestructura en el comportamiento predeterminado para las actualizaciones de pilas con
  Xec. Las puertas de enlace directas existentes pueden preparar nuevos activos estáticos antes de
  cambiar. Consulta primero la [admisión de versiones](../omnitron/releases.md).
- **0.4.35–0.4.36** añadió una transición revisada del SDK de registro y la preparación
  de una instantánea de reversión mientras las aplicaciones siguen ejecutándose.
- **0.4.32** añadió la copia de código fuente accesible mediante teclado en Lumen. Netron
  React añadió la eliminación de consultas y la limpieza de caché para las vistas montadas.

## Novedades en la versión 0.4.17 {#release-0-4-17}

| Área | Qué cambia para ti |
| --- | --- |
| Recuperación de acceso | El propietario de una instalación puede registrar una llave de acceso y conservar códigos de un solo uso sin conexión. Una aplicación emparejada puede entonces reemplazar la contraseña del propietario y revocar sesiones anteriores. [Recuperación del propietario](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK del proyecto | Una versión puede requerir archivos SDK confirmados junto con la aplicación. Tras el desarrollo local, restaura esa distribución con `omnitron sdk vendored` y verifica los archivos instalados con `omnitron sdk status`. [Selección de SDK](../omnitron/releases.md) |
| Almacenamiento de objetos | Las copias en S3 conservan claves que contienen Unicode, espacios y escapes de porcentaje literales. [Operaciones de almacenamiento](../titan/modules/storage.md#operations) |

## Novedades en la versión 0.4.16 {#release-0-4-16}

| Área | Qué cambia para ti |
| --- | --- |
| Despliegues remotos | Cuando se cae una conexión, el controlador puede usar el resultado de arranque del nodo receptor y los archivos comprobados para reintentar. Un arranque parcial informa las aplicaciones que ya están en línea. [Recuperación de despliegues](../omnitron/releases.md) |
| Documentación | Lumen conserva los encabezados de tabla y la alineación de columnas en HTML, Markdown y PDF. Los comentarios de código siguen siendo legibles en ambos temas. Las rutas de navegación siguen el tema activo desde la primera página renderizada. [Lumen](../lumen/architecture.md) |
| Aplicaciones React | Prism conserva el estado hijo cuando se reconstruye una lista de proveedores. Netron aísla las sesiones en memoria predeterminadas por cliente y respeta el almacenamiento explícito del navegador en su cliente React y proveedor de autenticación. [Netron para React](../frontend/netron/multi-backend.md) |
| Notificaciones | Cerrar Rotif durante el arranque libera a los publicadores en espera. Las suscripciones multiproceso conservan patrones de canal completos. [Notificaciones de Titan](../titan/modules/notifications.mdx) |

## Novedades en la versión 0.4.15 {#release-0-4-15}

| Si quieres… | Empieza aquí |
| --- | --- |
| Trabajar con varios agentes en un proyecto | Crea una sala, elige un líder y conecta adaptadores locales. Los miembros pueden compartir notas y asumir asignaciones. [Agent Studio](../omnitron/studio.md#team-room) |
| Automatizar una operación | Dibuja un flujo, previsualiza un evento de muestra y revisa su siguiente revisión antes de la activación. Otro controlador inscrito puede recibir un borrador inactivo para su propia revisión. [Flujos de eventos](../omnitron/flows.md) |
| Averiguar por qué un nodo generó una alerta de almacenamiento | Inspecciona las observaciones de RAID y NVMe del nodo Linux informante en Console. [Estado de almacenamiento del host](../omnitron/diagnostics.md#host-storage-health) |
| Construir un sitio de documentación | Lumen cede el control entre páginas durante el renderizado en paralelo y puede servir una generación publicada sin cargar su motor de renderizado. [Renderizado de un corpus grande](../lumen/architecture.md#rendering-a-large-corpus) |

La versión también incluye actualizaciones del controlador, retención de versiones, Netron React y Prism. Para consultar la lista completa y versiones anteriores, lee el [registro de cambios del repositorio](https://github.com/omnitron-dev/omni/blob/v0.4.15/CHANGELOG.md).

## Hacer coincidir una instalación con su código fuente {#versioning-policy}

1. Comprueba el paquete instalado con `npm ls @omnitron-dev/titan`, o sustitúyelo por el paquete que utilice tu aplicación.
2. Abre la etiqueta de Git correspondiente. Sus manifiestos declaran los entornos de ejecución compatibles y los rangos de dependencias entre pares.
3. Para los cambios descritos como **main**, comprueba el commit indicado antes de depender de ellos. **Design proposal** identifica una especificación con trabajo aún por implementar.

### Cómo se alinean las versiones de los paquetes {#per-package-versioning}

El flujo de trabajo de publicación de Xec promueve las notas redactadas en **Unreleased** a la sección con versión cuando prepara una publicación. El repositorio usa una única versión de lanzamiento para el conjunto publicado. Proyectos independientes como Xec y Kysera tienen sus propios historiales de versiones. [Proceso de publicación](./contributing.md#release-process)

### Compatibilidad previa a la versión 1.0 {#pre-10-exception}

Una versión menor previa a la 1.0 puede cambiar contratos públicos. Comprueba juntos tu cliente y tu servidor al actualizar servicios desplegados de forma independiente.

## Planificar una actualización {#upgrade-guides}

Lee las entradas intermedias del registro de cambios, fija tu grafo de dependencias y ejercita las rutas que usa tu proyecto. Una actualización del entorno de ejecución también necesita una compilación de aplicación compatible y una ruta de recuperación probada. [Compatibilidad](../reference/compatibility.md) · [Actualizaciones del entorno de ejecución](../omnitron/cli.md#local-runtime-updates)

### Identificar cambios incompatibles {#breaking-change-communication}

Compara los dos registros de cambios etiquetados, las declaraciones públicas y las notas de migración para las rutas que usa tu aplicación. Las [guías de migración](../titan/migrations/index.md) describen transiciones específicas e identifican los diseños propuestos.

### Consultar el soporte {#support-windows}

Para conocer los requisitos del entorno de ejecución, consulta [Compatibilidad](../reference/compatibility.md). La [política de seguridad](./security.md#supported-versions) identifica las líneas de versiones compatibles para los informes de vulnerabilidades.

## Seguir las publicaciones {#subscribe-to-releases}

### Fechas de publicación {#release-cadence}

Usa la etiqueta de Git para fechar una publicación. El [registro de paquetes](../getting-started/package-registry.md) registra la hora de importación de los archivos migrados. Comprueba la versión exacta del paquete y su integridad al comparar publicaciones.

GitHub ofrece el [archivo de versiones](https://github.com/omnitron-dev/omni/releases) y el [canal Atom](https://github.com/omnitron-dev/omni/releases.atom). Para comprobar un paquete de forma independiente, ejecuta `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Referencias relacionadas {#see-also}

Encuentra un paquete por su función en el [índice de paquetes](../reference/packages.md), o inspecciona un símbolo público en el [índice de la API](../reference/api-index.mdx).
