---
sidebar_position: 12
id: "es/frontend/prism/research"
slug: "/es/docs/frontend/prism/research"
title: "Espacios de trabajo de investigación"
description: "Documentos científicos, edición por bloques y grafos de conocimiento tipados con un tema MUI compartido."
locale: "es"
canonicalId: "frontend/prism/research"
canonicalSha256: "4ec683dfd0b30f75"
---

# Espacios de trabajo de investigación {#research-workspaces}

Prism proporciona componentes componibles de forma independiente para aplicaciones de investigación:

| Componente | Importación | Responsabilidad |
| --- | --- | --- |
| `ResearchDocument` | `@omnitron-dev/prism/components/research` | Renderizar Markdown, ecuaciones, diagramas, metadatos de origen y bloques interactivos registrados |
| `ResearchEditor` | `@omnitron-dev/prism/components/research-editor` | Editar bloques científicos y entregar una instantánea exacta del código fuente |
| `MathInput` | `@omnitron-dev/prism/components/research-editor` | Editar LaTeX visualmente en el mismo lugar o mediante su campo de origen |
| `KnowledgeGraph` | `@omnitron-dev/prism/components/knowledge-graph` | Inspeccionar entidades y relaciones tipadas mediante un grafo o un índice con búsqueda |

Importa la subruta `styles.css` correspondiente a cada componente. Renderízalos bajo el tema de Prism de la aplicación. Los botones, campos de búsqueda, diálogos de inserción y menús de bloques utilizan MUI, por lo que las personalizaciones de componentes y la configuración regional de la aplicación también se aplican dentro del espacio de trabajo.

`parseResearchMarkdown` reconoce ecuaciones en línea y en bloque sin cargar un renderizador de ecuaciones. Pasa `sourceProfile="docusaurus"` a `ResearchDocument` o `parseResearchMarkdown` al renderizar documentos que declaran anclas de encabezado explícitas `{#id}` y enlaces `#fragment` con espacio de nombres (el perfil predeterminado `'research'` trata los encabezados de forma literal). El lector y el editor renderizan mediante la dependencia KaTeX declarada por Prism; el tokenizador de Markdown se distribuye con Prism. Los consumidores no necesitan anular una segunda versión del renderizador. Los diagramas se centran hasta su ancho natural y se reducen al 75 % en pantallas estrechas antes de desplazarse horizontalmente; los renderizadores personalizados pueden compartir el mismo dimensionamiento mediante `diagramMediaStyle(viewBox, fit)` y `useDiagramFontRevision(fontFamily)` desde `@omnitron-dev/prism/components/doc-layout`.

## Un sistema visual único {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="es" />

Los colores provienen de `theme.palette`; los radios del editor y del grafo provienen de `theme.shape.borderRadius`. Sobrescríbelos a través del [tema de Prism](./theme.md), en lugar de añadir CSS global para `button` o `input`. Los componentes científicos también exponen dos variables CSS heredadas:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

La primera controla los límites estructurales. La segunda controla el foco del teclado y el indicador de inserción del editor. La selección cambia de color sin mover la disposición. Los nodos, controles, aristas de React Flow y el índice con búsqueda heredan la misma paleta. Los controles nativos del lienzo permanecen restringidos al grafo.

`className` y `sx` permiten la composición por instancia. Las etiquetas del grafo y del editor son configurables; pasa un objeto `labels` para localizar sus controles. La ranura `renderDetails` de un grafo puede contener información de revisión y verificación específica de la aplicación sin acoplar Prism al backend de esa aplicación.

## Mantener separadas la semántica del documento y del conocimiento {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="es" />

`ResearchEditor` acepta `initialSource`. Su callback `onChange` entrega un `ResearchSnapshot`; llama a `getSource()` para obtener el código fuente actual exacto. El método imperativo `ResearchEditorHandle.getSnapshot()` lee el mismo estado, incluida la última transacción entregada. Reemplaza la clave de React al cargar una edición diferente, o reconcilia explícitamente un borrador existente antes de reemplazarlo. `readOnly` desactiva la edición en la propia superficie contenteditable.

Los widgets científicos registrados utilizan entradas explícitas de tipo y versión. Un documento no puede autorizar nuevos widgets ejecutables. Los bloques fuente no soportados se conservan, y cambiar el registro de widgets del host no descarta el borrador.

`KnowledgeGraph` recibe `KnowledgeGraphData` con identidades estables de entidades y relaciones. Las relaciones tienen puertos de entrada/salida ordenados: no se aplanan en aristas arbitrarias por pares. El componente valida las referencias antes de la proyección y acota la vecindad mostrada con `visibleBudget`. Las relaciones omitidas se contabilizan explícitamente. Arrastrar modifica las coordenadas visuales mediante `onLayoutChange`; no modifica la relación de conocimiento.

Los roles de las aristas se miden y colocan conjuntamente, con cajas de etiquetas que no se superponen y que también evitan los límites de los nodos. Las líneas guía punteadas mantienen la asociación con las etiquetas desplazadas; los roles repetidos nunca se fusionan. `edgeLabelGap` y `edgeLabelMaxWidth` configuran el espaciado y el ajuste de línea. El ajuste a la vista incluye la extensión de las etiquetas. Al hacer clic en una línea se selecciona la relación; arrastrar continúa modificando únicamente las coordenadas. Expandir el grafo abre un diálogo a pantalla completa cuyo nombre accesible proviene del título visible del grafo (`labels.title`), y pulsar Escape o Contraer devuelve el foco del teclado al botón Expandir en línea (`labels.expand` / `labels.collapse`).

El host es responsable de la persistencia, los permisos, la selección de revisiones y la comprobación de pruebas. Una selección visual o una ecuación renderizada no constituye un certificado de prueba. Proporciona el estado verificado y los diagnósticos desde el host mediante `renderDetails` y los componentes habituales de Prism.

## Ecuaciones en su lugar {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="es" />

Las ecuaciones en línea y en bloque se abren dentro del documento. Haz clic en una ecuación o entra en una ecuación en línea adyacente con una tecla de flecha. `Ctrl/Command + Shift + M` inserta una ecuación en línea. `Escape` o `Enter` vuelve al documento; `Shift + Enter` sigue estando disponible para MathLive. Las flechas en los límites permiten salir de la fórmula. Una ecuación en bloque sin ningún texto vecino alcanzable crea un párrafo editable al salir. Las ediciones de fórmulas participan en el historial de deshacer/rehacer del documento, incluidas las ediciones desde el campo de origen LaTeX.

```tsx
<ResearchEditor
  initialSource={source}
  onChange={(snapshot) => saveDraft(snapshot.getSource())}
  math={{
    locale: 'en',
    maxLength: 16_384,
    labels: { field: 'Equation', done: 'Return to document' },
    options: { mathVirtualKeyboardPolicy: 'manual' },
  }}
/>
```

`math.labels` localiza los controles del host; `math.locale` selecciona la configuración regional de MathLive. MathLive utiliza una configuración regional y un teclado virtual a nivel de todo el documento. Los editores de una misma página deben compartir la configuración regional de la aplicación. El host puede configurar macros, atajos en línea y combinaciones de teclas mediante `math.options`. Estos son ajustes iniciales de confianza: vuelve a montar el campo de entrada para reemplazarlos. El texto importado del documento nunca aporta configuración ejecutable.

`MathInput` también puede usarse de forma independiente. Proporciona `value` y `onChange` controlados; devolver `false` rechaza la edición de forma síncrona. `onExit` devuelve el foco al host, y `onHistory` delega las acciones de deshacer/rehacer a su historial de transacciones. `readOnly`, las etiquetas y el valor permanecen reactivos. El host gestiona el almacenamiento de borradores y la resolución de conflictos.

El motor visual es [MathLive](https://mathlive.io/mathfield/guides/integration/), que se carga en la primera edición. Las fuentes se empaquetan localmente; el componente no carga recursos de CDN, archivos de sonido ni un motor de cálculo. Los controles de MUI y los colores del teclado heredan el tema de Prism. Un sanitizador preserva la disposición matemática, el receptor de entrada editable y los iconos SVG locales mientras elimina el marcado activo y las referencias a recursos externos. Si falla la carga visual, el campo de origen LaTeX sigue siendo utilizable.

Un bloque sin modificar conserva su código fuente exacto, incluidos los saltos de línea. Un bloque editado se serializa como Markdown/LaTeX; los bloques vecinos sin modificar permanecen idénticos byte a byte. Los metadatos matemáticos no soportados permanecen en el editor de bloques que preserva el código fuente. Una ranura visual vacía se almacena explícitamente como `\placeholder{}`. Los errores de sintaxis permanecen visibles junto con su código fuente. Los límites de entrada y de documento rechazan un cambio de forma atómica en lugar de guardar una expresión truncada.

Esto es edición de notación. No establece equivalencia matemática, no valida una prueba ni otorga un certificado; esas operaciones pertenecen al servicio de verificación del host. Los límites de longitud no establecen una cota temporal para LaTeX arbitrario o macros de confianza definidas por el usuario.

### Insignias de observación en grafos de conocimiento {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` y `KnowledgeRelation` aceptan la propiedad opcional `badges: readonly KnowledgeBadge[]`. Cada insignia tiene una etiqueta `label` y un tono `tone` de MUI opcional (`default`, `info`, `success`, `warning`, `error`). El lienzo y el índice renderizan los mismos chips MUI con ajuste de línea; el texto de las insignias participa en la búsqueda del índice. La actualización de observaciones conserva la identidad del objeto, la selección y la estructura de incidencia.

Las insignias son observaciones proporcionadas por el host. Prism no infiere la validez de una prueba ni la vigencia de las dependencias a partir de un color, una relación o una disposición correcta. Mantén separadas las dimensiones independientes, por ejemplo `Judgment verified` y `Review dependencies`, y conserva la identidad exacta de la observación en el inspector.
