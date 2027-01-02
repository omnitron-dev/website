---
id: "es/frontend/prism/accessibility"
slug: "/es/docs/frontend/prism/accessibility"
title: "Accesibilidad"
description: "Simulación de visión, interacción por teclado y composición accesible con Prism."
locale: "es"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "1bebba442f335ccb"
---

# Accesibilidad {#accessibility}

La subruta de accesibilidad de Prism exporta herramientas de **simulación de visión**:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` y
`VISION_MODE_OPTIONS`. Los utilitarios generales de ARIA, enlaces de salto, foco y teclado
se encuentran en `@omnitron-dev/prism/core` (`SkipLink`, `srOnly`, `focusVisibleStyles`,
`announceToScreenReader`, `ARIA_LABELS`, `generateAriaId`,
`combineAriaDescribedBy`, `getAriaExpanded`, `handleListKeyDown` y
`useOverlayFocusReturn`). La accesibilidad de los componentes también depende de las etiquetas,
la semántica y el comportamiento del foco proporcionados por la aplicación.

## Simular la percepción del color {#simulate-colour-perception}

```tsx
import {
  VisionModeProvider, useVisionMode, VISION_MODE_OPTIONS,
  type VisionMode,
} from '@omnitron-dev/prism/accessibility';

function VisionSelector() {
  const { mode, setMode } = useVisionMode();
  return (
    <label>
      Vision simulation
      <select value={mode} onChange={(event) => setMode(event.target.value as VisionMode)}>
        {VISION_MODE_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </label>
  );
}

export function Preview() {
  return (
    <VisionModeProvider defaultMode="normal" disablePersistence>
      <VisionSelector />
      <p>Review your application controls in each mode.</p>
    </VisionModeProvider>
  );
}
```

Los modos disponibles son `normal`, `protanopia`, `deuteranopia`, `tritanopia` y
`achromatopsia`. El hook también expone `toggle`, `reset` e `isFiltered`.
El proveedor instala filtros SVG y aplica el modo seleccionado de forma global.
Úselo en una superficie de desarrollo o vista previa con un control de restablecimiento visible.

| Opción del proveedor | Significado |
| --- | --- |
| `defaultMode` | Modo inicial cuando no prevalece ninguna preferencia persistida |
| `storageKey` | Clave de persistencia; por defecto es `prism-vision-mode` |
| `disablePersistence` | Se inicia sin leer ni escribir la preferencia almacenada |
| `attributeName` | Atributo utilizado para el filtro; por defecto es `data-vision` |

La simulación ayuda a detectar distinciones que dependen del color. No mide
el contraste, no establece conformidad ni sustituye las pruebas con teclado y
tecnologías de asistencia.

## Componer pantallas accesibles {#compose-accessible-screens}

| Superficie | Responsabilidad de la aplicación |
| --- | --- |
| Acciones solo con icono | Proporcionar un nombre accesible claro como `aria-label`; usar [`iconFocusRingProps`](./theme.md#mixins) para anillos de foco circulares y compactos en iconos |
| Entradas | Asociar etiquetas y descripciones; vincular los errores de validación al campo |
| Diálogos y paneles laterales | Verificar el foco inicial, el comportamiento de Escape y la restauración del foco |
| Tablas y comparaciones | Conservar los encabezados; exponer el estado de ordenación, localizar las casillas de verificación de `AdminDataTable` con `selectionLabels`, proporcionar claves de fila estables (`rowKey` o `row.id`) para que `AdminDataTable` pueda aparcar y restaurar el foco del teclado durante actualizaciones `refreshing` en segundo plano (incluso dentro de filas de detalle expandidas con clave) y en transiciones de paginación por teclado (incluidas páginas que quedan vacías), y usar [`ComparisonScale`](./components.md#table) para comparaciones numéricas de rango compartido |
| Objetivos interactivos y controles deshabilitados | Los enlaces de ruta de navegación aplican objetivos de `24 × 24` px; las `Tabs` desplazables usan contornos de foco interiores (`outlineOffset: -4`) para que los anillos de foco no queden recortados en ambos bordes del desplazador; `ConfirmDialog` mueve el foco a `[role="dialog"]` cuando el estado ocupado deshabilita un botón de acción para que `Escape` permanezca dentro del diálogo; las acciones no disponibles de la barra de herramientas de `Editor` están realmente deshabilitadas y se omiten en el orden de tabulación; establecer `interactive={false}` en las etiquetas decorativas de [`MapMarker`](./maps.md#mapmarker) para aplicar `inert` |
| Resultados asíncronos | Proporcionar estados de carga, vacío y error; anunciar los cambios significativos |
| Colores de estado | Incluir texto o la forma de un icono además del color |
| Movimiento | Respetar las preferencias de movimiento reducido |

Comience por la semántica del control subyacente. Evite reemplazar un
botón por un `div` clicable. Los renderizadores personalizados y los slots pueden eliminar
la semántica que proporciona un componente predeterminado, así que pruebe la composición final.

## Menús y ventanas emergentes {#menus-and-popovers}

Con `createPrismTheme` o `PrismProvider`, los menús, los desplegables Select y
las ventanas emergentes liberan la entrada del puntero cuando `open` pasa a ser `false`. Su animación
de salida puede terminar en el DOM, pero el siguiente clic en un control vecino
funciona de inmediato. Las superposiciones abiertas conservan el comportamiento click-away de MUI, la navegación
por teclado y la restauración del foco. Cerrar un menú dentro de un diálogo mantiene
modal el diálogo padre.

Mantenga montado el activador y asígnele un nombre accesible. Utilice el comportamiento nativo
de Escape y restauración del foco; deshabilitarlo para compensar
una animación puede dejar bloqueados a los usuarios de teclado. Los componentes `Select`, `TextField` (con
`select`), `Field.Select` de Prism y los menús de paginación de tablas también restablecen el foco móvil del menú
a la opción seleccionada tras un Escape + reapertura rápida sin volver a montar el
campo. En `AdminDataTable`, cualquier menú abierto en portal de filas por página se cierra
de inmediato si una lectura lo interrumpe. Cuando una interacción requiera una eliminación visual
inmediata, el componente `Menu` de MUI exportado desde `@omnitron-dev/prism/ui` acepta
`transitionDuration={{ exit: 0 }}` a través de su API pública habitual.

Pruebe el primer clic tras la selección, la reapertura inmediata, Escape seguido
de Tab y los menús dentro de diálogos. Una prueba que reintenta un clic bloqueado hasta
que finaliza una animación puede ocultar un primer clic perdido.

## Bucle de verificación {#verification-loop}

Navegue por una pantalla representativa utilizando únicamente Tab, Shift+Tab, Enter, Space
y Escape. Compruebe el foco visible en ambos temas y, a continuación, pruebe el zoom y una ventana
estrecha. Ejecute la suite `pnpm -F @omnitron-dev/prism test:a11y` del repositorio
para su aplicación de pruebas y añada comprobaciones para sus propias pantallas.
Consulte [Pruebas en React](../../testing/react.md) para ver ejemplos a nivel de componente.
