---
sidebar_position: 3
id: "es/community/changelog"
slug: "/es/docs/community/changelog"
title: "Notas de la versión"
description: "Qué se publicó en Omnitron, dónde encontrar el código fuente correspondiente y cómo planificar una actualización."
locale: "es"
canonicalId: "community/changelog"
canonicalSha256: "75ff28cdcdad8bd1"
---

# Notas de la versión {#release-notes}

El [índice de la API](../reference/api-index.mdx) cubre los 35 paquetes de
[Omnitron 0.4.39](https://github.com/omnitron-dev/omni/tree/v0.4.39).
Esta página destaca los cambios que afectan la configuración, el código de la aplicación y las operaciones.
Para consultar todas las versiones, consulta el [registro de cambios completo](https://github.com/omnitron-dev/omni/blob/v0.4.39/CHANGELOG.md).

## Qué se publicó en 0.4.39 {#where-to-find-release-notes}

| Tarea | Qué revisar |
| --- | --- |
| Confirmar un [lote de eventos de Titan](../titan/modules/events.mdx#transactions) | Ahora la confirmación espera cada acuse de recibo y se detiene si falla. Usa cada lote una sola vez y concilia los efectos anteriores. |
| Mantener abierto el trabajo sin guardar | Los [avisos de actualización de Prism](../frontend/prism/components.md#update-notices) distinguen una compilación nueva de una carga fallida de recursos. [Console](../omnitron/console.md#publishing-console-updates) ofrece recargar conservando los editores. |
| Diagnosticar un reinicio | Usa la [generación de lanzamiento](../omnitron/console.md#which-launch) al leer el estado de disponibilidad. El historial de registros puede abarcar varios reinicios. La denegación de acceso limpia las instantáneas afectadas. |
| Mejorar el primer pintado | Los [diseños de Lumen](../lumen/this-site.md#client-asset-url) pueden precargar una fuente con huella digital y compartir URLs de CSS idénticas. Prism posiciona la página activa en la barra lateral antes de la activación. |
| Revisar una rama más reciente | [Fija ambas revisiones de origen](../omnitron/releases.md#published-source) para una sola actualización. La copia de trabajo registrada permanece en su lugar. |
| Verificar evidencia previa de infraestructura | Las [comprobaciones de montaje](../omnitron/backend-handoff.md#historical-mounts) pueden validar un recibo histórico completo usando la misma observación de Docker. La entrega nativa asigna presupuesto tanto para la validación del archivo como para su extracción. |

## Qué se publicó en 0.4.38 {#release-0-4-38}

| Tarea | Cambio |
| --- | --- |
| Instalar paquetes | Las estaciones de trabajo y CI pueden [descargar paquetes sin iniciar sesión](../getting-started/package-registry.md). La publicación sigue requiriendo el publicador administrado. |
| Confirmar la entrega local de eventos | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) permite que el productor espere a los oyentes inmediatos antes de marcar un elemento del buzón de salida como entregado. Los consumidores aún deben gestionar los duplicados. |
| Actualizar una puerta de enlace | Un [cambio de puerta de enlace](../omnitron/releases.md#prepare-gateway) revisado puede preparar un módulo Lua de OpenResty existente en hosts compatibles. La revisión abarca los trabajadores en ejecución, ambos árboles y la versión de retorno. |
| Evaluar un lanzamiento fallido | La ruta de despliegue conservada comprueba resultados recientes de sondeos HTTP. Ver el mismo fallo en caché varias veces no puede autorizar una reversión. |
| Recuperar una publicación | Si solo falta la versión en GitHub, [verifica el espacio de trabajo original de la versión](./contributing.md#browser-approval-for-a-package-batch) antes de repararlo. |

## Cambios recientes por tarea {#recent-changes}

- **0.4.37** hizo que la preservación de infraestructura sea el comportamiento predeterminado para las actualizaciones de pila con Xec. Las puertas de enlace directas existentes pueden preparar nuevos activos estáticos antes de realizar el cambio. Consulta primero la [admisión de versiones](../omnitron/releases.md).
- **0.4.35–0.4.36** añadieron una transición revisada del SDK del registro y la preparación de una instantánea de reversión mientras las aplicaciones siguen ejecutándose.
- **0.4.32** añadió copia de código fuente accesible desde el teclado en Lumen. Netron React añadió eliminación de consultas y limpieza de caché para vistas montadas.

## Qué se publicó en 0.4.17 {#release-0-4-17}

| Área | Qué cambia para ti |
| --- | --- |
| Recuperación de acceso | El propietario de una instalación puede registrar una llave de acceso (passkey) y guardar códigos de un solo uso sin conexión. Una aplicación vinculada puede entonces reemplazar la contraseña del propietario y revocar las sesiones anteriores. [Recuperación del propietario](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK del proyecto | Una versión puede requerir archivos del SDK confirmados en el repositorio junto con la aplicación. Después del desarrollo local, restaura esa distribución con `omnitron sdk vendored` y verifica los archivos instalados con `omnitron sdk status`. [Selección del SDK](../omnitron/releases.md) |
| Almacenamiento de objetos | Las copias en S3 conservan las claves que contienen Unicode, espacios y secuencias de escape porcentuales literales. [Operaciones de almacenamiento](../titan/modules/storage.md#operations) |

## Qué se publicó en 0.4.16 {#release-0-4-16}

| Área | Qué cambia para ti |
| --- | --- |
| Despliegues remotos | Cuando se cae una conexión, el controlador puede usar el resultado de inicio del nodo receptor y los archivos verificados para reintentar. Un inicio parcial informa qué aplicaciones ya están en línea. [Recuperación de despliegues](../omnitron/releases.md) |
| Documentación | Lumen conserva los encabezados de las tablas y la alineación de columnas en HTML, Markdown y PDF. Los comentarios de código siguen siendo legibles en ambos temas. Las rutas de navegación siguen el tema activo desde la primera página renderizada. [Lumen](../lumen/architecture.md) |
| Aplicaciones React | Prism conserva el estado de los componentes hijos cuando se reconstruye una lista de proveedores. Netron aísla las sesiones de memoria predeterminadas por cliente y respeta el almacenamiento explícito del navegador en su cliente React y en su proveedor de autenticación. [Netron para React](../frontend/netron/multi-backend.md) |
| Notificaciones | Cerrar Rotif durante el inicio libera a los publicadores en espera. Las suscripciones multiproceso conservan los patrones de canal completos. [Notificaciones de Titan](../titan/modules/notifications.mdx) |

## Qué se publicó en 0.4.15 {#release-0-4-15}

| Si quieres… | Empieza aquí |
| --- | --- |
| Trabajar con varios agentes en un mismo proyecto | Crea una sala, elige un líder y conecta adaptadores locales. Los miembros pueden compartir notas y aceptar asignaciones. [Agent Studio](../omnitron/studio.md#team-room) |
| Automatizar una operación | Dibuja un flujo, previsualiza un evento de ejemplo y revisa su siguiente revisión antes de activarlo. Otro controlador inscrito puede recibir un borrador inactivo para su propia revisión. [Flujos de eventos](../omnitron/flows.md) |
| Averiguar por qué un nodo emitió una alerta de almacenamiento | Inspecciona las observaciones RAID y NVMe del nodo Linux que informa en Console. [Estado de almacenamiento del host](../omnitron/diagnostics.md#host-storage-health) |
| Construir un sitio de documentación | Lumen cede el control entre páginas durante el renderizado en paralelo y puede servir una generación publicada sin cargar su renderizador. [Renderizar un corpus grande](../lumen/architecture.md#rendering-a-large-corpus) |

Esta versión también abarca actualizaciones del controlador, retención de versiones, Netron React y Prism. Para ver la lista completa y versiones anteriores, lee el [registro de cambios del repositorio](https://github.com/omnitron-dev/omni/blob/v0.4.15/CHANGELOG.md).

## Relacionar una instalación con su código fuente {#versioning-policy}

1. Comprueba el paquete instalado con `npm ls @omnitron-dev/titan`, o sustitúyelo por el paquete que utilice tu aplicación.
2. Abre la etiqueta Git correspondiente. Sus manifiestos declaran los entornos de ejecución compatibles y los rangos de dependencias entre pares.
3. Para los cambios descritos como **main**, revisa el commit indicado antes de depender de ellos. **Design proposal** identifica una especificación con trabajo aún pendiente de implementar.

### Cómo se alinean las versiones de los paquetes {#per-package-versioning}

El flujo de trabajo de publicación de Xec promueve las notas redactadas en **Unreleased** a la sección versionada cuando prepara una versión. El repositorio utiliza una única versión de publicación para el conjunto publicado. Proyectos independientes como Xec y Kysera tienen sus propios historiales de versiones. [Proceso de publicación](./contributing.md#release-process)

### Compatibilidad previa a la versión 1.0 {#pre-10-exception}

Una versión menor previa a la 1.0 puede cambiar los contratos públicos. Comprueba juntos tu cliente y servidor al actualizar servicios desplegados de forma independiente.

## Planificar una actualización {#upgrade-guides}

Lee las entradas intermedias del registro de cambios, fija tu grafo de dependencias y prueba las rutas que utiliza tu proyecto. Una actualización del entorno de ejecución también necesita una compilación compatible de la aplicación y una ruta de recuperación probada. [Compatibilidad](../reference/compatibility.md) · [Actualizaciones del entorno de ejecución](../omnitron/cli.md#local-runtime-updates)

### Identificar cambios incompatibles {#breaking-change-communication}

Compara los registros de cambios de ambas etiquetas, las declaraciones públicas y las notas de migración para las rutas que utiliza tu aplicación. Las [guías de migración](../titan/migrations/index.md) describen transiciones específicas e identifican diseños propuestos.

### Comprobar el soporte {#support-windows}

Para conocer los requisitos del entorno de ejecución, consulta [Compatibilidad](../reference/compatibility.md). La [política de seguridad](./security.md#supported-versions) identifica las líneas de versiones con soporte para reportes de vulnerabilidades.

## Seguir las publicaciones {#subscribe-to-releases}

### Fechas de publicación {#release-cadence}

Usa la etiqueta Git para datar una versión. El [registro de paquetes](../getting-started/package-registry.md) registra la hora de importación de los archivos migrados. Comprueba la versión exacta del paquete y su integridad al comparar versiones.

GitHub proporciona el [archivo de versiones](https://github.com/omnitron-dev/omni/releases) y el [canal Atom](https://github.com/omnitron-dev/omni/releases.atom). Para comprobar un paquete de forma independiente, ejecuta `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Referencias relacionadas {#see-also}

Encuentra un paquete según su función en el [índice de paquetes](../reference/packages.md), o inspecciona un símbolo público en el [índice de la API](../reference/api-index.mdx).
