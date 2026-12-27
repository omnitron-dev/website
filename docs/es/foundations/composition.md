---
id: "es/foundations/composition"
slug: "/es/docs/foundations/composition"
title: "Composición y límites de compilación"
description: "Selecciona primero primitivas pequeñas y luego añade transportes, interfaces de usuario e infraestructura de forma deliberada."
locale: "es"
canonicalId: "foundations/composition"
canonicalSha256: "d544ffbebc48c110"
---

# Composición y límites de compilación {#composition-and-build-boundaries}

Elige los paquetes según su responsabilidad. Una política de dominio compartida
debe ejecutarse sin un contenedor de servidor; un componente de navegador no
debe importar código de base de datos ni de JWT. Mantén los catálogos de la
aplicación, los invariantes de negocio y la propiedad de los datos dentro de la
aplicación. Añade adaptadores del framework en el límite que los necesite.

| Necesidad | Superficie relevante más pequeña | Añadir cuando sea necesario |
| --- | --- | --- |
| Decisiones de roles y permisos | `@omnitron-dev/access` | Preajuste de plataforma, verificador de sesión, adaptadores de recursos |
| RPC en el navegador | `@omnitron-dev/netron-browser/client` | Enlaces de React y herramientas de desarrollo |
| Primitivas de interfaz React | `@omnitron-dev/prism/ui` | Mapas, editores, grafos de conocimiento y sus puntos de entrada CSS |
| Proceso de servicio e inyección de dependencias | `@omnitron-dev/titan/application` | Autenticación, base de datos, caché y otros módulos |
| Bytes de objetos | `@omnitron-dev/titan-storage` | Metadatos de aplicación, cuotas, propiedad y compartición |
| Supervisión de procesos | `@omnitron-dev/omnitron` | Despliegue, telemetría y flujos operativos |

## Mantén la política portable {#keep-policy-portable}

Coloca la definición de roles y el catálogo de permisos en un paquete de
aplicación compartido. El servidor lo usa para aplicar las reglas; la UI lo usa
para las capacidades visibles en la interfaz. Un emisor y un verificador de
tokens usan la misma expansión. Separa el rango de la herencia para que las
capacidades independientes no se conviertan en una única jerarquía lineal. La
[guía de política de acceso](../auth/access-policy.md) contiene las primitivas
ejecutables.

Los adaptadores traducen el contexto autenticado y el estado del dominio a esa
política. Son responsables del aislamiento por inquilino, los límites de
transacción, la invalidación de caché y el comportamiento ante fallos. Una
búsqueda fallida no debe producir accidentalmente un conjunto de permisos sin
restricciones. No conviertas los nombres de servicios ni los esquemas de la
aplicación en valores predeterminados del framework.

## Mantén las funcionalidades costosas detrás de un límite de importación {#keep-expensive-features-behind-an-import-boundary}

Importa las primitivas de interfaz de Prism desde `/ui`. Carga un mapa, un
editor de investigación o un grafo de conocimiento desde su propio punto de
entrada público allí donde se utilice esa funcionalidad. Importa su hoja de
estilos de forma explícita. La [guía de Prism](../frontend/prism/index.md) y el
[índice de API](../reference/api-index.mdx) enumeran las rutas soportadas.

Usa `import type` para contratos compartidos. Evita un archivo barril compartido
que reexporte tanto la política del navegador como los adaptadores de Node:
evaluar ese barril puede arrastrar código de servidor hacia una compilación de
navegador. El campo `exports` del manifiesto de un paquete es el límite
soportado; un directorio fuente no es automáticamente una ruta de importación
pública.

## Verifica el artefacto {#verify-the-artifact}

Una comprobación de tipos demuestra la compatibilidad de tipos. Compila también
los puntos de entrada reales de navegador y servidor, inspecciona los módulos
que contribuyen a ellos y prueba el paquete empaquetado en consumidores reales.
Mide por separado los casos aislados y los fragmentos completos de la
aplicación. Mantén un presupuesto de regresión para primitivas pequeñas y
confirma el tree shaking en lugar de asumir que `sideEffects: false` garantiza
el tamaño del paquete en todos los consumidores.

Usa dependencias de workspace durante el desarrollo del framework. Para un
consumidor previo a la publicación en el registro, un archivo de paquete
versionado en el repositorio con un resumen de contenido y archivo de bloqueo es
portable entre máquinas. Un enlace simbólico absoluto local es una comodidad de
desarrollo, no una dependencia de lanzamiento reproducible.
