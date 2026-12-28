---
id: "es/frontend/prism/accessibility"
slug: "/es/docs/frontend/prism/accessibility"
title: "Accesibilidad"
description: "Simulación de visión, interacción por teclado y composición accesible con Prism."
locale: "es"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "1aff8a8989a7b0ee"
---

# Accesibilidad {#accessibility}

La subruta de accesibilidad de Prism exporta herramientas de **simulación de visión**:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` y
`VISION_MODE_OPTIONS`. Los utilitarios generales de ARIA, enlaces de salto, foco y teclado
residen en `@omnitron-dev/prism/core` (`SkipLink`, `srOnly`, `focusVisibleStyles`,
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
| `defaultMode` | Modo inicial cuando no prevalece ninguna preferencia persistida |
| `storageKey` | Clave de persistencia; por defecto es `prism-vision-mode` |
| `disablePersistence` | Se inicia sin leer ni escribir la preferencia almacenada |
| `attributeName` | Atributo usado para el filtro; por defecto es `data-vision` |

La simulación ayuda a detectar distinciones dependientes del color. No mide el
contraste, no establece conformidad ni sustituye las pruebas con teclado y tecnologías de asistencia.

## Componer pantallas accesibles {#compose-accessible-screens}

| Superficie | Responsabilidad de la aplicación |
| --- | --- |
| Acciones solo con icono | Proporcionar un nombre accesible claro, como `aria-label` |
| Entradas | Asociar etiquetas y descripciones; conectar los errores de validación al campo |
| Diálogos y cajones | Verificar el foco inicial, el comportamiento de Escape y la restauración del foco |
| Tablas | Preservar los encabezados; exponer el estado de ordenación y etiquetar las acciones de fila |
| Resultados asíncronos | Proporcionar estados de carga, vacío y fallo; anunciar los cambios significativos |
| Colores de estado | Incluir texto o una forma de icono además del color |
| Movimiento | Respetar las preferencias de movimiento reducido |

Empieza por la semántica del control subyacente. Evita sustituir un
botón por un `div` clicable. Los renderizadores personalizados y los slots pueden eliminar
la semántica que proporciona un componente por defecto, así que prueba la composición final.

## Menús y popovers {#menus-and-popovers}

Bajo `createPrismTheme` o `PrismProvider`, los menús, los desplegables Select y los
popovers liberan la entrada de puntero cuando `open` pasa a ser `false`. Su animación
de salida puede terminar en el DOM, pero el siguiente clic en un control vecino
funciona de inmediato. Las superposiciones abiertas conservan el comportamiento de clic exterior, la navegación
por teclado y la restauración del foco de MUI. Cerrar un menú dentro de un diálogo mantiene
modal el diálogo padre.

Mantén el disparador montado y asígnale un nombre accesible. Usa el comportamiento nativo
de Escape y restauración del foco; desactivarlo para compensar una animación
puede dejar bloqueados a los usuarios de teclado. Cuando una interacción necesite una eliminación
visual inmediata, el `Menu` de MUI exportado desde `@omnitron-dev/prism/ui` acepta
`transitionDuration={{ exit: 0 }}` mediante su API pública habitual.

Prueba el primer clic tras la selección, la reapertura inmediata, Escape seguido
de Tab y los menús dentro de diálogos. Una prueba que reintenta un clic bloqueado hasta que
termina una animación puede ocultar la pérdida de un primer clic.

## Bucle de verificación {#verification-loop}

Navega por una pantalla representativa usando solo Tab, Shift+Tab, Enter, Espacio
y Escape. Comprueba el foco visible en ambos temas y luego prueba el zoom y un viewport
estrecho. Ejecuta la suite `pnpm -F @omnitron-dev/prism test:a11y` del repositorio
para su aplicación de pruebas y añade comprobaciones para tus propias pantallas.
Lee [Pruebas de React](../../testing/react.md) para ver ejemplos a nivel de componente.
