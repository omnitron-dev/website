---
id: "es/frontend/prism/accessibility"
slug: "/es/docs/frontend/prism/accessibility"
title: "Accesibilidad"
description: "Simulación de visión, interacción por teclado y composición accesible con Prism."
locale: "es"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "5ff5bc6cf3dbbde0"
---

# Accesibilidad {#accessibility}

El subpaquete de accesibilidad de Prism exporta herramientas de **simulación de visión**:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` y
`VISION_MODE_OPTIONS`. Los asistentes generales de ARIA, enlaces de salto, foco y teclado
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

Los modos son `normal`, `protanopia`, `deuteranopia`, `tritanopia` y
`achromatopsia`. El hook también expone `toggle`, `reset` e `isFiltered`.
El proveedor instala filtros SVG y aplica el modo seleccionado de forma global.
Úselo en un entorno de desarrollo o vista previa con un control de restablecimiento visible.

| Opción del proveedor | Significado |
| --- | --- |
| `defaultMode` | Modo inicial cuando ninguna preferencia persistida tiene prioridad |
| `storageKey` | Clave de persistencia; por defecto es `prism-vision-mode` |
| `disablePersistence` | Se inicia sin leer ni escribir la preferencia almacenada |
| `attributeName` | Atributo usado para el filtro; por defecto es `data-vision` |

La simulación ayuda a detectar distinciones dependientes del color. No mide el
contraste, no establece conformidad ni sustituye las pruebas con teclado y
tecnologías de asistencia.

## Componer pantallas accesibles {#compose-accessible-screens}

| Superficie | Responsabilidad de la aplicación |
| --- | --- |
| Acciones solo con icono | Proporcionar un nombre accesible claro, como `aria-label`; usar [`iconFocusRingProps`](./theme.md#mixins) para anillos de foco circulares compactos en iconos |
| Campos de entrada | Asociar etiquetas y descripciones; conectar los errores de validación al campo |
| Diálogos y cajones | Verificar el foco inicial, el comportamiento de Escape y la restauración del foco; los `Drawer` temporales conectan automáticamente `aria-labelledby` a partir del `title` visible, admiten `closeLabel` localizado, garantizan un botón de cierre de `44 × 44` px y aceptan un arreglo ordenado `fallbackFocusRef` mediante `useOverlayFocusReturn` (comprobando `visualViewport`, contenedores de desplazamiento que recortan contenido y solapamientos de elementos fijos) |
| Tablas y comparaciones | Conservar los encabezados; exponer el estado de ordenación, localizar las casillas de verificación de `AdminDataTable` con `selectionLabels`, pasar `viewportRef` cuando un cajón de detalle de fila necesite un respaldo de foco persistente entre actualizaciones y estados vacíos, proporcionar claves de fila estables (`rowKey` o `row.id`) para que `AdminDataTable` conserve el foco del teclado y las ediciones de celdas sin guardar durante actualizaciones `refreshing` en segundo plano, expansión u ordenación de filas (filas hermanas planas `detail:`), controles de encabezado deshabilitados, acciones masivas que desaparecen y transiciones de paginación (incluidas páginas que quedan vacías), apoyarse en la revelación horizontal automática de controles `:focus-visible` recortados y en el ajuste de línea con `scrollMarginBlock` para acciones masivas al 200 % de tamaño de texto, y usar [`ComparisonScale`](./components.md#table) para comparaciones numéricas de rango compartido |
| Objetivos interactivos y controles deshabilitados | Los enlaces de migas de pan garantizan objetivos de `24 × 24` px; los `Tabs` desplazables usan contornos de foco interiores (`outlineOffset: -4`) y cancelan la restauración diferida del foco al cerrar si el foco se mueve a otro lugar; `ConfirmDialog` mueve el foco a `[role="dialog"]` cuando `busy` o `disabled` deshabilitan el botón de acción enfocado para que `Escape` permanezca dentro del diálogo; `FilterToolbar` expone `aria-pressed` en chips booleanos y límites `<fieldset>`/`<legend>` en rangos numéricos; `DurationPicker` ajusta las etiquetas de unidad traducidas largas con zoom alto e informa borradores no válidos mediante `onValidityChange` y `role="alert"`; `CountrySelect` anuncia cada país una sola vez manteniendo las banderas decorativas fuera del árbol de accesibilidad y `FlagIcon` independiente conserva `role="img"` + `aria-label` en respaldos por error de imagen; las acciones no disponibles de la barra de herramientas de `Editor` están realmente deshabilitadas y se omiten en el orden de tabulación; establecer `interactive={false}` en etiquetas decorativas de [`MapMarker`](./maps.md#mapmarker) para aplicar `inert` |
| Resultados asíncronos | Proporcionar estados de carga, vacío y fallo; anunciar los cambios significativos |
| Colores de estado | Incluir texto o una forma de icono además del color |
| Movimiento | Respetar las preferencias de movimiento reducido (`autoScroll` de `FormAlert` cambia a `'instant'` y los `Drawer` temporales usan `transitionDuration={0}` bajo `prefers-reduced-motion: reduce`) |

Comience con la semántica del control subyacente. Evite sustituir un
botón por un `div` clicable. Los renderizadores personalizados y los slots pueden eliminar
la semántica que aporta un componente predeterminado, así que pruebe la composición final.

## Menús y popovers {#menus-and-popovers}

Con `createPrismTheme` o `PrismProvider`, los menús, desplegables de Select y
popovers liberan la entrada de puntero cuando `open` pasa a ser `false`. Su animación
de salida puede terminar en el DOM, pero el siguiente clic en un control vecino
funciona de inmediato. Las capas superpuestas abiertas mantienen el comportamiento de clic exterior de MUI, la navegación
por teclado y la restauración del foco. Cerrar un menú dentro de un diálogo mantiene
modal al diálogo padre.

Mantenga el activador montado y asígnele un nombre accesible. Use el comportamiento
nativo de Escape y restauración del foco; deshabilitarlo para compensar una
animación puede dejar atrapados a los usuarios de teclado. `Select`, `TextField` (con
`select`), `Field.Select`, el selector de unidad de `DurationPicker` y los menús de
paginación de tabla de Prism también restablecen el foco itinerante del menú en la opción seleccionada al pulsar Escape rápidamente y
volver a abrir sin desmontar el campo. En `AdminDataTable`, cualquier menú en portal abierto de
filas por página se descarta
de inmediato si una lectura lo interrumpe. Cuando una interacción necesite una eliminación
visual inmediata, el `Menu` de MUI exportado desde `@omnitron-dev/prism/ui` acepta
`transitionDuration={{ exit: 0 }}` mediante su API pública habitual.

Pruebe el primer clic después de la selección, la reapertura inmediata, Escape seguido
de Tab y los menús dentro de diálogos. Una prueba que reintenta un clic bloqueado hasta
que termina una animación puede ocultar un primer clic perdido.

## Ciclo de verificación {#verification-loop}

Recorra una pantalla representativa usando solo Tab, Shift+Tab, Enter, Space
y Escape. Compruebe el foco visible en ambos temas y luego pruebe con zoom y un
viewport estrecho. Ejecute la suite `pnpm -F @omnitron-dev/prism test:a11y` del repositorio
para su aplicación de pruebas y añada comprobaciones para sus propias pantallas.
Consulte [Pruebas de React](../../testing/react.md) para ver ejemplos a nivel de componente.
