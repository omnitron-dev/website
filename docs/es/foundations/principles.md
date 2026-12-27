---
sidebar_position: 1
id: "es/foundations/principles"
slug: "/es/docs/foundations/principles"
title: "Principios"
description: "Privacidad, propiedad, contratos compartidos y operación responsable en toda la pila."
locale: "es"
canonicalId: "foundations/principles"
canonicalSha256: "c70e19e0e5eac7e5"
---

# Principios {#principles}

Omnitron reúne el código de la aplicación y las operaciones en un único sistema que puedes
alojar e inspeccionar. La privacidad, la seguridad y la operación fiable definen sus límites.

## Mantén la propiedad explícita {#keep-ownership-explicit}

El operador elige dónde se ejecuta el sistema, dónde se almacenan sus datos y quién
puede controlarlo. No existe ningún plano de control obligatorio del proveedor. La telemetría
operativa sirve al operador a través del almacenamiento configurado y las conexiones de la flota.

Documenta las conexiones externas, distingue la autoridad de la aplicación de la autoridad
del operador y mantén visibles los resultados de los lanzamientos y la recuperación. Estos son contratos
de ingeniería, no una promesa de que el autoalojamiento por sí solo asegure un sistema. La
[guía de privacidad y propiedad](./privacy.md) describe los límites en detalle.

## Comparte contratos {#share-contracts}

Los clientes de Netron pueden compilarse contra interfaces de servicio sin generar un
SDK cliente. Mantén esos tipos en un paquete compartido o utiliza importaciones solo de tipos.
Versiona el contrato cuando los llamadores desplegados de forma independiente necesiten un comportamiento diferente.

Una firma de TypeScript es una restricción en tiempo de compilación. En tiempo de ejecución, valida
las entradas, autentica a los llamadores y autoriza cada operación protegida.
La serialización no reemplaza esas comprobaciones.

## Compón explícitamente {#compose-explicitly}

Declara proveedores, importaciones y exportaciones en los módulos. Utiliza tokens de inyección
donde las implementaciones varíen. La configuración y el registro se registran como
módulos principales de forma predeterminada; las capacidades adicionales son opcionales.

Las dependencias de los módulos siguen importando. Un bloqueo distribuido necesita Redis; un
módulo de base de datos necesita un controlador y una conexión activa. Lee el
[mapa de módulos](../titan/modules/module-map.mdx) antes de componer un sistema.

Titan admite el descubrimiento opcional del sistema de archivos, pero el registro explícito
de módulos facilita la revisión de las dependencias de inicio.

## Haz observable el ciclo de vida {#make-lifecycle-observable}

Los servicios adquieren recursos durante la inicialización y el inicio, y luego los liberan
durante el apagado. Establece tiempos de espera y haz que el apagado sea seguro para el trabajo
en curso. Prueba tanto el inicio fallido y el apagado interrumpido como el camino esperado.

La [referencia del ciclo de vida](../titan/application/lifecycle.md) describe el
orden. Evita depender del entrelazado exacto de proveedores no relacionados.

## Separa el tiempo de ejecución de la supervisión {#separate-runtime-from-supervision}

Una aplicación de Titan es un proceso normal. Utiliza un supervisor de procesos adecuado
para tu despliegue. Añade Omnitron cuando necesites su modelo de proyecto,
gestión de infraestructura, flujo de trabajo de lanzamientos u operaciones remotas.

La CLI y la consola web utilizan los servicios RPC del demonio. El acceso operativo
tiene su propia identidad y permisos; compartir un transporte no otorga
la misma autoridad a cada llamador.

## Informa lo que ocurrió {#report-what-happened}

Devuelve errores tipados, registra suficiente contexto para diagnosticar fallos y mantén
los detalles sensibles fuera de las respuestas públicas. La disponibilidad, el inicio exitoso
del proceso y un despliegue exitoso son afirmaciones diferentes. Verifica cada una en
la capa que le corresponde.

Para prácticas de despliegue, continúa con
[Preparación para producción](../deployment/production-readiness.md).
