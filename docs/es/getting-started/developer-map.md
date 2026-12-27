---
id: "es/getting-started/developer-map"
slug: "/es/docs/getting-started/developer-map"
title: "Mapa para desarrolladores"
description: "Rutas directas desde una tarea de desarrollo hasta la guía, la referencia de la API y el paso de verificación."
locale: "es"
canonicalId: "getting-started/developer-map"
canonicalSha256: "b5c4ca9468950e56"
---

# Mapa para desarrolladores {#developer-map}

Elige la tarea que estás realizando ahora. Cada ruta conecta una guía de trabajo con
la referencia necesaria cuando la aplicación se vuelve más compleja.

## Construir un backend {#build-a-backend}

| Tarea | Guía | Verificar |
| --- | --- | --- |
| Configurar el acceso a paquetes | [Configuración del registro](./package-registry.md) | Leer los metadatos del paquete y comprobar el host de archivos |
| Iniciar un servicio | [Inicio rápido](./quickstart.md) · [Ciclo de vida](../titan/application/lifecycle.md) | Compilar, realizar una llamada RPC y detener limpiamente |
| Organizar dependencias | [Sistema de módulos](../titan/modules-system/defining-modules.md) · [DI](../titan/di/overview.md) | Resolver el grafo y probar anulaciones |
| Almacenar datos | [Base de datos](../titan/modules/database.mdx) | Ejecutar migraciones y probar el rollback de transacciones |
| Autenticar llamadas | [Emisión de tokens](../auth/token-issuance.md) · [Autenticación RPC](../titan/netron/authentication.md) | Probar credenciales ausentes, expiradas e insuficientes |
| Aislar inquilinos | [Guardias de contexto](../titan/modules/rls.md) · [Base de datos](../titan/modules/database.mdx) | Intentar una lectura y escritura entre inquilinos |
| Coordinar trabajo | [Bloqueos](../titan/modules/lock.mdx) · [Planificador](../titan/modules/scheduler.mdx) | Probar pérdida de bloqueo, tareas superpuestas y apagado |
| Recuperarse de dependencias | [Resiliencia](../titan/resilience/overview.md) | Ejercitar tiempos de espera agotados, agotamiento y recuperación |

## Construir una interfaz {#build-an-interface}

| Tarea | Guía | Verificar |
| --- | --- | --- |
| Llamar a RPC desde cualquier interfaz | [Cliente del navegador](../frontend/netron/browser.md) | Conectar, llamar, manejar un error tipado y desconectar |
| Consultar desde React | [Bindings de React](../frontend/netron/react.md) · [Caché](../frontend/netron/caching.md) | Carga, estado vacío, error, mutación e invalidación |
| Componer una pantalla | [Componentes de Prism](../frontend/prism/components.md) · [Diseños](../frontend/prism/layouts.md) | Navegación por teclado y viewport estrecho |
| Capturar entrada | [Formularios](../frontend/prism/forms.md) | Validación en el cliente y rechazo en el servidor |
| Persistir preferencias | [Estado](../frontend/prism/state.md) · [Tema](../frontend/prism/theme.md) | Hidratación y una migración de estado persistido |
| Llamar a un endpoint REST | [Cliente HTTP](../frontend/prism/http.md) | Cancelación y política de reintentos explícita |
| Adaptar el código fuente de componentes | [CLI de Prism](../frontend/prism/cli.md) | Revisar el código copiado y el diff del registro |
| Validar accesibilidad | [Accesibilidad](../frontend/prism/accessibility.md) | Foco, etiquetas, ambos temas y zoom |

## Probar y operar {#test-and-operate}

| Tarea | Guía | Verificar |
| --- | --- | --- |
| Probar un módulo | [Pruebas](../testing/index.md) · [Utilidades de prueba](../testing/testing-package.md) | Esperar la limpieza; aislar estado y almacenamiento |
| Supervisar aplicaciones | [Operaciones](../omnitron/overview.md) · [Configuración](../omnitron/configuration.md) | Comportamiento de salud, reinicio y apagado |
| Publicar una versión | [Ciclo de vida de lanzamientos](../omnitron/releases.md) | Compilar, validar compuertas, desplegar, atestiguar y ensayar el rollback |
| Diagnosticar un despliegue | [CLI](../omnitron/cli.md) · [Observabilidad](../omnitron/observability.md) | Inspeccionar el runtime real y sus hallazgos de diagnóstico |
| Preparar producción | [Preparación](../deployment/production-readiness.md) | Ejercitar procedimientos de fallo y recuperación |

## Crear proyectos y automatizar el trabajo {#projects-and-automation}

| Tarea | Guía | Verificar |
| --- | --- | --- |
| Elegir una plantilla inicial | [Proyectos y stacks](../omnitron/projects.md#choose-a-project) | Ejecutar el servicio generado, la operación de base de datos o la tarea de Xec |
| Conectar un equipo de agentes | [Agent Studio](../omnitron/studio.md#team-room) | Asignar una tarea acotada e inspeccionar su resultado en la sala del proyecto |
| Responder a un evento del host | [Flujos de eventos](../omnitron/flows.md#disk-space) | Previsualizar lecturas normales, de poco espacio y de recuperación antes de activar |
| Inspeccionar una ejecución interrumpida | [Pipelines](../omnitron/automation.md) | Comparar resultados de pasos con recibos remotos antes de reanudar |

## Encontrar la API exacta {#find-the-exact-api}

Usa el [índice de paquetes](../reference/packages.md) para elegir una dependencia
y el [índice de la API](../reference/api-index.mdx) para encontrar una ruta de exportación o importación.
El [mapa de módulos](../titan/modules/module-map.mdx) explica la composición.
El [glosario](../reference/glossary.md) resuelve la terminología.

Las páginas marcadas como **RFC de diseño** describen una arquitectura de aplicación que requiere
implementación adicional. Lee la referencia del módulo publicado antes de
adoptar la estructura de código de un RFC.
