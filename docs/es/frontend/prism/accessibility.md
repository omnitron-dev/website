---
id: "es/frontend/prism/accessibility"
slug: "/es/docs/frontend/prism/accessibility"
title: "Accesibilidad"
description: "Simulación de visión, interacción por teclado y composición accesible con Prism."
locale: "es"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "360d51da6d1ec533"
---

# Accesibilidad {#accessibility}

La subruta de accesibilidad de Prism exporta herramientas de **simulación de visión**:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` y
`VISION_MODE_OPTIONS`. Los ayudantes generales de ARIA, enlaces de salto, foco y teclado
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
`achromatopsia`. El hook también expone `toggle`, `reset` y `isFiltered`.
El proveedor instala filtros SVG y aplica el modo seleccionado de forma global.
Úsalo en una superficie de desarrollo o vista previa con un control de restablecimiento visible.

| Opción del proveedor | Significado |
| --- | --- |
| `defaultMode` | Modo inicial cuando ninguna preferencia persistida tiene prioridad |
| `storageKey` | Clave de persistencia; el valor predeterminado es `prism-vision-mode` |
| `disablePersistence` | Se inicia sin leer ni escribir la preferencia almacenada |
| `attributeName` | Atributo usado para el filtro; el valor predeterminado es `data-vision` |

La simulación ayuda a detectar distinciones dependientes del color. No mide
el contraste, no establece conformidad ni sustituye las pruebas con teclado y
tecnologías de asistencia.

## Componer pantallas accesibles {#compose-accessible-screens}

| Superficie | Responsabilidad de la aplicación |
| --- | --- |
| Acciones solo con icono | Proporciona un nombre accesible claro como `aria-label`; usa [`iconFocusRingProps`](./theme.md#mixins) para anillos de foco circulares compactos en iconos |
| Entradas de texto | Asocia etiquetas y descripciones; conecta los errores de validación al campo |
| Diálogos y paneles laterales | Verifica el foco inicial, el comportamiento de Escape y la restauración del foco |
| Tablas y comparaciones | Conserva los encabezados; expón el estado de ordenación, localiza las casillas de verificación de `AdminDataTable` con `selectionLabels`, proporciona claves de fila estables (`rowKey` o `row.id`) para que `AdminDataTable` pueda aparcar y restaurar el foco del teclado durante actualizaciones `refreshing` en segundo plano, y usa [`ComparisonScale`](./components.md#table) para comparaciones numéricas de rango compartido |
| Objetivos interactivos y controles deshabilitados | Los enlaces de migas de pan aplican objetivos de `24 × 24` px; las acciones no disponibles de la barra de herramientas de `Editor` están realmente deshabilitadas y se omiten en el orden de tabulación; establece `interactive={false}` en las etiquetas decorativas de [`MapMarker`](./maps.md#mapmarker) para aplicar `inert` |
| Resultados asíncronos | Proporciona estados de carga, vacío y fallo; anuncia los cambios significativos |
| Colores de estado | Incluye texto o la forma de un icono además del color |
| Movimiento | Respeta las preferencias de movimiento reducido |

Empieza con la semántica del control subyacente. Evita reemplazar un
botón por un `div` clicable. Los renderizadores personalizados y los slots pueden eliminar
la semántica que aporta un componente predeterminado, así que prueba la composición final.

## Menús y popovers {#menus-and-popovers}

Bajo `createPrismTheme` o `PrismProvider`, los menús, los desplegables Select y
los popovers liberan la entrada de puntero cuando `open` pasa a `false`. Su animación de salida
puede terminar en el DOM, pero el siguiente clic en un control vecino
funciona de inmediato. Las superposiciones abiertas conservan el comportamiento de clic fuera, la navegación por teclado
y la restauración del foco de MUI. Cerrar un menú dentro de un diálogo mantiene
modal el diálogo padre.

Mantén el disparador montado y asígnale un nombre accesible. Usa el comportamiento nativo
de Escape y restauración del foco; desactivarlo para compensar
una animación puede dejar atrapados a los usuarios de teclado. Los componentes `Select`, `TextField` (con
`select`), `Field.Select` y los menús de paginación de tablas de Prism también restablecen el foco itinerante del menú
a la opción seleccionada al pulsar Escape y volver a abrir rápidamente sin remontar el
campo. Cuando una interacción requiere una eliminación visual inmediata, el `Menu` de MUI exportado desde `@omnitron-dev/prism/ui` acepta
`transitionDuration={{ exit: 0 }}` a través de su API pública habitual.

Prueba el primer clic tras la selección, la reapertura inmediata, Escape seguido
de Tab y los menús dentro de diálogos. Una prueba que reintenta un clic bloqueado hasta que
termina una animación puede ocultar la pérdida del primer clic.

## Bucle de verificación {#verification-loop}

Navega por una pantalla representativa usando solo Tab, Shift+Tab, Enter, Space
y Escape. Comprueba el foco visible en ambos temas y luego prueba el zoom y un viewport
estrecho. Ejecuta la suite `pnpm -F @omnitron-dev/prism test:a11y` del repositorio
para su aplicación de pruebas y añade comprobaciones para tus propias pantallas.
Lee [Pruebas de React](../../testing/react.md) para ver ejemplos a nivel de componente.
