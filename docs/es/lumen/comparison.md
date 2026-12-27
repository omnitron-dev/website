---
id: "es/lumen/comparison"
slug: "/es/docs/lumen/comparison"
title: "Comparativa de ingeniería de Lumen"
description: "Compara Lumen con otros sistemas de documentación según el modelo de creación, el renderizado, la búsqueda y las necesidades de publicación."
locale: "es"
canonicalId: "lumen/comparison"
canonicalSha256: "218e16b3a5c8c91e"
---

# Comparativa de ingeniería de Lumen {#lumen-engineering-comparison}

Lumen es un compilador de documentos, publicador estático e integración de servicios opcional dentro de Omnitron. Su comparación útil frente a otras herramientas se centra en qué se ejecuta, qué pueden expresar los autores, adónde van los datos y qué debe mantener un equipo. Que existan características similares no implica un origen compartido ni una dependencia arquitectónica.

Esta comparativa utiliza los límites implementados del paquete de Lumen y la documentación oficial enlazada de otros sistemas. No clasifica la velocidad no medida, el tamaño del paquete (bundle) ni la seguridad. Docusaurus hace referencia a su familia documentada 3.x; los demás nombres identifican proyectos y no constituyen una afirmación sobre su versión más reciente.

## Cómo leer la comparativa {#how-to-read-the-comparison}

**Implementado** significa que se puede identificar un mecanismo existente en los puntos de entrada públicos y en la implementación de Lumen. **Integración** significa que la aplicación anfitriona debe ensamblarlo, configurarlo o verificarlo. **Flujo de trabajo faltante** significa que la configuración actual y la CLI de Lumen no proporcionan la funcionalidad de extremo a extremo. Un nombre de tipo familiar o un campo de configuración no convierte una tarea de integración en un flujo de trabajo completo.

| Criterio | Límite actual de Lumen |
| --- | --- |
| Renderizado e islas | **Implementado:** HTML estático más islas de React registradas bajo un contexto compartido, con activadores de carga, inactividad, visibilidad e interacción |
| Creación y validación de contenido | **Implementado:** AST de Markdown/PDX, propiedades literales de widgets, comprobaciones de rutas/enlaces/anclas y puertas configurables. **Integración:** revisión de comportamiento y compilación de ejemplos con importaciones |
| Tipado | **Implementado:** AST/configuración tipados, uniones de identificadores públicos y Twoslash opcional. **Límite:** los bloques de código no se verifican automáticamente en cuanto a tipos frente a los SDK instalados |
| Búsqueda y privacidad | **Implementado:** salida local de Pagefind a partir de la proyección pública. **Integración:** reglas de acceso del host, política de caché y cualquier proveedor adicional |
| Localización y versiones | **Implementado:** metadatos de idioma (locale) y comprobaciones de obsolescencia de traducciones. **Flujo de trabajo faltante:** enrutamiento automático de idioma/versión, instantáneas de lanzamiento y selectores. **Desde la 0.4.13:** Pagefind indexa cada documento bajo su idioma canónico. La búsqueda en servidor aún no aplica su opción de idioma |
| Demostraciones interactivas | **Implementado:** componentes registrados y ejecución aislada con QuickJS. **Integración:** acoplamiento entre código fuente y vista previa, compatibilidad con SSR y pruebas de navegador en el sitio |
| Control de extensiones | **Implementado:** puertas personalizadas, diseño de confianza, registro de islas y API separadas de análisis sintáctico/renderizado. **Integración:** mantener y validar esas extensiones |
| Despliegue y evidencia | **Implementado:** publicación estática y exportaciones separadas de PDF/tipos. **Integración:** alojamiento, servicios Titan autenticados, instalación reproducible de dependencias y verificación de artefactos |

La [guía de arquitectura](./architecture.md) nombra los límites de código fuente detrás de estas afirmaciones. La [demostración](./showcase.md) expone interacciones reales en lugar de insignias de capacidad.

## Modelos de renderizado y componentes {#rendering-and-component-models}

| Sistema | Modelo de documento y renderizado | Consecuencia para una referencia interactiva |
| --- | --- | --- |
| Lumen | Árbol Markdown/PDX tipado, publicación estática, registro explícito de islas de React | Los autores pasan datos a componentes aprobados; el sitio es propietario del código y la activación de los componentes |
| Docusaurus 3 | MDX se compila a componentes de React; los plugins de Node y el tema de React se comunican a través del pipeline de compilación | Una aplicación de documentación en React con alcance de componentes MDX y personalización de temas. [MDX](https://docusaurus.io/docs/markdown-features/react), [arquitectura](https://docusaurus.io/docs/advanced/architecture) |
| Astro Starlight | Astro renderiza componentes a HTML por defecto; las directivas `client:*` activan el comportamiento en el navegador para los componentes seleccionados | Un encaje directo para un documento mayormente estático con regiones interactivas seleccionadas, incluido React mediante su integración. [Islas de Astro](https://docs.astro.build/en/concepts/islands/) |
| Fumadocs | Las fuentes de contenido alimentan a Core y UI; Fumadocs MDX convierte los documentos en componentes de React y datos estructurados | Permite componer documentación dentro de un framework de React elegido. La documentación actual ofrece más que una integración exclusiva para Next.js. [Introducción](https://www.fumadocs.dev/docs), [MDX](https://www.fumadocs.dev/docs/mdx) |
| VitePress | Markdown se procesa como un componente de archivo único de Vue; las regiones estáticas se optimizan fuera del JavaScript inicial de la página y se omiten durante la hidratación | Permite usar componentes de Vue y lógica en la página, respetando la compatibilidad con SSR. Las islas de React no forman parte de su modelo de componentes documentado. [Vue en Markdown](https://vitepress.dev/guide/using-vue) |
| Rspress | Documentación estática basada en Rspack con React y MDX | Permite usar componentes de React en documentos y el modelo de extensión de tema/compilación provisto. [Introducción](https://rspress.rs/guide/start/introduction) |
| Mintlify | Las páginas MDX pueden contener componentes JSX/TSX personalizados y estado en el cliente | Su entorno de componentes documentado tiene restricciones: hooks inyectados, paquetes de terceros configurados, sin exportaciones por defecto, sin importaciones dinámicas ni `React.lazy`. [Componentes de React](https://www.mintlify.com/docs/customize/react-components) |
| Quarto | Markdown y celdas de código ejecutables producen documentos y sitios web | Su flujo de trabajo central de creación conecta la narrativa con los cálculos; utiliza sus mecanismos de salida interactiva para el lenguaje/entorno de ejecución elegido. [Opciones de ejecución](https://quarto.org/docs/computations/execution-options.html), [sitios web](https://quarto.org/docs/websites/) |
| MyST | MyST Markdown y los notebooks forman un modelo de documento estructurado; los temas web proporcionan experiencias de lectura de libros/artículos | Evalúa la composición de documentos científicos y la reutilización de notebooks junto con la personalización de temas. Esto se refiere a la CLI de MyST, no únicamente al analizador separado de Sphinx. [Descripción general](https://mystmd.org/guide), [temas](https://mystmd.org/guide/website-templates) |

Tanto Lumen como Astro exponen límites de activación explícitos, pero son implementaciones separadas con diferentes API de configuración y extensión. El contexto compartido de React de Lumen importa cuando varios controles de Prism necesitan el mismo tema o proveedor. El modelo documentado de Astro también admite componentes independientes y múltiples frameworks de interfaz de usuario. Ninguna de las dos observaciones establece un resultado universal de rendimiento.

## Creación, validación y tipado {#authoring-validation-and-typing}

La fuente de documentos de Lumen consiste en datos estructurados. PDX permite propiedades literales para widgets registrados, mientras que un módulo normal de TypeScript contiene su implementación de confianza. Eso restringe lo que un documento puede ejecutar, y también significa que las importaciones arbitrarias de MDX y las expresiones de JavaScript no son una función de creación lista para usar. Las puertas de validación de la CLI cubren relaciones definidas y contratos de origen seleccionados; `codeExamplesGate` no compila los fragmentos de código. Consulta [qué demuestran las comprobaciones](./architecture.md#what-checks-prove).

Docusaurus y Rspress convierten la creación con React/MDX en el eje central. Docusaurus admite importaciones y un alcance global de componentes; Rspress documenta Markdown, MDX y componentes de React como parte de su modelo de creación. Esto resulta útil cuando los autores mantienen código de interfaz de usuario junto con la prosa. Aun así, la integración debe decidir cómo se comprueban los tipos y se ejercita el código importado. [MDX de Docusaurus](https://docusaurus.io/docs/markdown-features/react), [guía de Rspress](https://rspress.rs/guide/start/introduction).

Starlight acepta Markdown con metadatos de página obligatorios y ofrece MDX o Markdoc con su respectiva sintaxis. Su catálogo de plugins identifica por separado un validador de enlaces de la comunidad y una integración con TypeDoc. No equipares unos metadatos válidos según el esquema con la corrección del código fuente o de la API. [Creación de contenido](https://starlight.astro.build/guides/authoring-content/), [plugins](https://starlight.astro.build/resources/plugins/).

Fumadocs MDX proporciona colecciones de contenido tipadas. Los esquemas de colección validan el frontmatter o los metadatos, incluidos validadores compatibles con Standard Schema. Esta es una distinción útil frente a tipar únicamente la configuración del sitio. Aun así, no demuestra que un ejemplo de código se comporte como se describe. [MDX](https://www.fumadocs.dev/docs/mdx), [esquemas de colección](https://www.fumadocs.dev/docs/mdx/collections).

La compilación de Vue de VitePress permite expresiones de plantilla, directivas y lógica de componentes dentro de Markdown. Mintlify admite componentes de React reutilizables dentro de sus restricciones documentadas de MDX. En ambos casos, prueba las características de creación y las dependencias exactas que requieren tus ejemplos en lugar de asumir un soporte ilimitado de JavaScript. [VitePress](https://vitepress.dev/guide/using-vue), [Mintlify](https://www.mintlify.com/docs/customize/react-components).

Las celdas ejecutables de Quarto exponen controles de evaluación y salida. La creación científica de MyST incluye metadatos estructurados, citas y referencias cruzadas. Estas capacidades son valiosas cuando una publicación necesita un registro computacional o académico. Lumen cuenta con objetos matemáticos, KaTeX y exportación a Typst, pero no dispone de un pipeline integrado de Jupyter/Knitr ni de un asistente de demostración. [Ejecución en Quarto](https://quarto.org/docs/computations/execution-options.html), [documentos científicos en MyST](https://mystmd.org/guide/quickstart-myst-documents).

Para cada sistema, separa cuatro comprobaciones: sintaxis del documento, esquema de metadatos, compilación de ejemplos y comportamiento de ejemplos. Las declaraciones de TypeScript para una biblioteca no garantizan automáticamente las cuatro. Una buena prueba de adopción incluye un enlace roto intencionadamente, un campo no válido, una importación incorrecta y una aserción errónea, y luego registra qué capa detecta cada fallo.

## Búsqueda y privacidad {#search-and-privacy}

| Sistema | Ruta de búsqueda documentada | Decisión a validar |
| --- | --- | --- |
| Lumen | Índice y recursos de Pagefind generados a partir de la proyección anónima | Prueba la relevancia, las descargas de fragmentos (shards) y cada exportación publicada; la búsqueda autenticada en servidor es una ruta diferente |
| Docusaurus 3 | Algolia DocSearch, Typesense, plugins comunitarios de búsqueda local o un componente de búsqueda personalizado | Elige el proveedor deliberadamente; no está restringido intrínsecamente a SaaS. [Búsqueda](https://docusaurus.io/docs/search) |
| Starlight | Pagefind por defecto; plugin opcional de Algolia DocSearch | La indexación local ya es una opción estándar aquí. [Búsqueda del sitio](https://starlight.astro.build/guides/site-search/) |
| Fumadocs | Búsqueda integrada en servidor o un índice estático exportado consumido con el cliente estático; hay otros proveedores disponibles | El modo estático descarga el índice exportado, por lo que el tamaño del corpus afecta al costo en el cliente. [Búsqueda integrada](https://www.fumadocs.dev/docs/headless/search/orama) |
| VitePress | MiniSearch en el navegador con el proveedor local; Algolia y otras integraciones son alternativas | Evalúa la tokenización, la relevancia y el tamaño del índice descargado. [Búsqueda](https://vitepress.dev/reference/default-theme-search) |
| Rspress | Búsqueda de texto completo integrada mediante FlexSearch | Inspecciona el índice emitido y cualquier extensión de búsqueda personalizada. [Introducción](https://rspress.rs/guide/start/introduction) |
| Mintlify | Búsqueda de documentación administrada con clasificación, exclusión y presentación de resultados configurables | Inspecciona la configuración del servicio y las reglas de acceso. Excluir una página de la búsqueda no la vuelve inaccesible. [Búsqueda](https://www.mintlify.com/docs/optimize/search) |
| Quarto | Índice de texto completo generado localmente por defecto; Algolia alojado opcional | Evalúa la entrega del índice local o el servicio externo seleccionado. [Búsqueda del sitio web](https://quarto.org/docs/websites/website-search.html) |
| MyST | El comportamiento de búsqueda pertenece al sitio/tema seleccionado y al despliegue | Inspecciona el comportamiento de red en ese despliegue concreto; esta comparativa no hace ninguna afirmación sin respaldo de que cada tema de MyST utilice un motor local específico. [Temas](https://mystmd.org/guide/website-templates), [despliegue](https://mystmd.org/guide/deployment) |

Un índice local puede mantener el procesamiento de consultas en el navegador, pero el servidor anfitrión sigue entregando páginas y recursos. La analítica, los componentes personalizados y los proveedores externos pueden añadir tráfico de red. Por el contrario, un servicio de búsqueda puede autoalojarse. Revisa las solicitudes reales y los límites del despliegue; ni «estático» ni «búsqueda local» demuestran confidencialidad para todo el contenido.

## Configuraciones regionales y versiones {#locales-and-versions}

| Sistema | Flujo de trabajo establecido o límite de integración |
| --- | --- |
| Lumen | Existen campos de configuración regional y diagnósticos de traducciones desactualizadas. Las rutas por configuración regional, la interfaz traducida, las instantáneas de versión y los selectores requieren trabajo en la aplicación. Valide el manejo de idiomas de Pagefind instalado; la opción de configuración regional de búsqueda del servidor aún no se aplica |
| Docusaurus 3 | Convenciones integradas para archivos de traducción e instantáneas de documentos y barras laterales versionadas. [i18n](https://docusaurus.io/docs/i18n/introduction), [versionado](https://docusaurus.io/docs/versioning) |
| Starlight | Enrutamiento multilingüe integrado, contenido de respaldo y compatibilidad con RTL. Su catálogo oficial incluye el versionado de documentación como un complemento de la comunidad. [i18n](https://starlight.astro.build/guides/i18n/), [complementos](https://starlight.astro.build/resources/plugins/) |
| Fumadocs | La i18n de la documentación se coordina con el framework anfitrión; las carpetas raíz versionadas pueden compartir un sitio, o las versiones pueden usar despliegues separados. [integración de i18n](https://www.fumadocs.dev/docs/next/internationalization), [navegación por versiones](https://www.fumadocs.dev/docs/next/navigation) |
| VitePress | Los directorios de configuración regional y la configuración específica por idioma están documentados. Seleccione y verifique por separado una estrategia de despliegue y navegación por versiones de lanzamiento. [Internacionalización](https://vitepress.dev/guide/i18n) |
| Rspress | Configuración de idioma y documentos/navegación por idioma; configuración multiversión del tema predeterminado y directorios de versión. [i18n](https://rspress.rs/guide/basic/i18n), [multiversión](https://rspress.rs/guide/basic/multi-version) |
| Mintlify | Los grupos de navegación admiten selectores de versión y organización por idioma. El ciclo de vida del contenido y el proceso de traducción aún necesitan una política editorial. [Navegación](https://www.mintlify.com/docs/organize/navigation) |
| Quarto / MyST | Comience por la estructura de publicación y alojamiento, y luego valide las URL, los selectores y las exportaciones de configuración regional y versión requeridos. Las fuentes de sitio web y tema citadas aquí no establecen un flujo de trabajo equivalente llave en mano para versiones de SDK. [Sitios web de Quarto](https://quarto.org/docs/websites/), [Despliegue de MyST](https://mystmd.org/guide/deployment) |

Los metadatos de traducción, las etiquetas de interfaz traducidas, el enrutamiento por configuración regional y el manejo del idioma de búsqueda son funcionalidades independientes. Del mismo modo, un menú desplegable que enlaza dos compilaciones es distinto de crear y mantener instantáneas de lanzamiento. Incluya enlaces profundos antiguos, traducciones faltantes y navegación entre versiones en una prueba.

## Control de extensiones, despliegue y costo de evidencia {#extension-control-deployment-and-evidence-cost}

| Opción | Qué controla el equipo | Trabajo a tener en cuenta |
| --- | --- | --- |
| Lumen | API de análisis sintáctico y transformación, compuertas de corpus, diseño e islas de React confiables; salida estática o servicios opcionales de Titan | Mantener las extensiones; probar cada exportación e interacción; configurar explícitamente el alojamiento autenticado y los servicios en vivo |
| Docusaurus 3 | Ciclo de vida de complementos de Node, tema y componentes React/MDX | Validar los cambios de complementos y temas y el contenido en todas las versiones admitidas. [Arquitectura](https://docusaurus.io/docs/advanced/architecture) |
| Starlight | Integración con Astro, personalizaciones de interfaz y complementos oficiales o de la comunidad | Verificar los complementos seleccionados y las integraciones de islas y frameworks. [Modelo de complementos](https://starlight.astro.build/resources/plugins/), [islas](https://docs.astro.build/en/concepts/islands/) |
| Fumadocs | Utilidades principales, interfaz de usuario y fuentes de contenido dentro de un framework seleccionado | Hacerse cargo del enrutamiento y renderizado del framework, los esquemas de origen y el despliegue de búsqueda. [Introducción](https://www.fumadocs.dev/docs), [búsqueda](https://www.fumadocs.dev/docs/headless/search/orama) |
| VitePress / Rspress | Código de documentación en Vue o React, configuración de temas y extensiones de compilación | Mantener el ecosistema de componentes elegido y verificar SSR, búsqueda e integraciones personalizadas. [VitePress](https://vitepress.dev/guide/using-vue), [Rspress](https://rspress.rs/guide/start/introduction) |
| Mintlify | Contenido del repositorio, extensiones de componentes documentadas y configuración gestionada del proyecto | Revisar las restricciones de la plataforma y la configuración del servicio; su inicio rápido utiliza despliegue gestionado y Git o un editor web. Esto no afirma que cualquier otra opción de exportación o alojamiento no esté disponible. [Inicio rápido](https://www.mintlify.com/docs/quickstart), [componentes](https://www.mintlify.com/docs/customize/react-components) |
| Quarto | Fuentes de documentos, opciones de ejecución y salida de publicación | Reproducir los entornos de lenguaje y los resultados generados; se admite el alojamiento de sitios web estáticos. [Ejecución](https://quarto.org/docs/computations/execution-options.html), [publicación de un sitio web](https://quarto.org/docs/websites/) |
| MyST | Estructura de documentos, temas y despliegue estático o de aplicación | Verificar el tema elegido y la ruta de exportación; los dos modos de despliegue tienen comportamientos y requisitos operativos diferentes. [Despliegue](https://mystmd.org/guide/deployment) |

Ser propietario de una extensión otorga control sobre su comportamiento, pero también la responsabilidad de sus actualizaciones, accesibilidad y defectos. Un servicio gestionado traslada parte de ese trabajo a un proveedor, pero introduce un contrato de servicio. Una compilación estática elimina la necesidad de un servidor de aplicaciones para la lectura, aunque deja dependencias de compilación y activos del cliente por mantener. Ninguna opción elimina el riesgo de dependencias ni de la cadena de suministro.

## Elija con un pequeño corpus funcional {#choose-with-a-small-working-corpus}

Para un portal de SDK en React con instantáneas de lanzamiento y traducciones establecidas, examine primero los flujos de trabajo documentados de Docusaurus y Rspress. Para un sitio principalmente estático con islas de cliente explícitas y búsqueda local integrada, Starlight es una comparación relevante. Para documentación integrada en una aplicación React, evalúe la composición de fuentes e interfaz de usuario de Fumadocs. VitePress es una opción relevante cuando el equipo y los ejemplos utilizan Vue. Un flujo de trabajo de publicación gestionado hace que valga la pena evaluar Mintlify frente a los límites requeridos de componentes y datos. Quarto y MyST merecen pruebas directas cuando los cuadernos, las citas y las exportaciones científicas impulsan el trabajo.

Vale la pena probar Lumen cuando el mismo corpus necesita comprobaciones de grafo, proyección de audiencias, múltiples exportaciones y demostraciones controladas en React dentro de la pila de Omnitron. Sus costos actuales incluyen ensamblar flujos de trabajo de configuración regional y versiones, así como demostrar ejemplos específicos del sitio, el despliegue y el comportamiento de acceso. Estos son criterios de ingeniería basados en los mecanismos anteriores, no afirmaciones de que algún sistema sea el mejor en todos los escenarios.

Utilice una guía representativa, una referencia rota, un ejemplo de importación, una sección restringida, una página traducida y un conjunto grande de resultados de búsqueda. Compílelos y despliéguelos a través de la ruta prevista de cada candidato. Registre los artefactos y el trabajo de integración pendiente junto con las mediciones. Eso ofrece un registro de decisiones más útil que un conteo de funcionalidades.

## Véase también {#see-also}

- [Arquitectura y verificación de Lumen](./architecture.md)
- [Casos de uso y límites de despliegue](./use-cases.md)
- [Demostración funcional](./showcase.md)
- [Autoría](./authoring.md)
- [Implementación de este sitio](./this-site.md)
