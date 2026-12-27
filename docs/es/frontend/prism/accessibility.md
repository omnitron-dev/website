---
id: "es/frontend/prism/accessibility"
slug: "/es/docs/frontend/prism/accessibility"
title: "Accesibilidad"
description: "Simulación de visión, interacción por teclado y composición accesible con Prism."
locale: "es"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "7ea2510cdfa788ee"
---

# Accesibilidad {#accessibility}

La subruta de accesibilidad de Prism exporta herramientas de **simulación de visión**:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` y
`VISION_MODE_OPTIONS`. No exporta una biblioteca general de utilidades ARIA.
La accesibilidad de los componentes también depende de las etiquetas, la semántica y el comportamiento del foco
que proporcione la aplicación.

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
Úsalo en un entorno de desarrollo o vista previa con un control visible de restablecimiento.

| Opción del proveedor | Significado |
| --- | --- |
| `defaultMode` | Modo inicial cuando ninguna preferencia persistida tiene prioridad |
| `storageKey` | Clave de persistencia; por defecto es `prism-vision-mode` |
| `disablePersistence` | Se inicia sin leer ni escribir la preferencia almacenada |
| `attributeName` | Atributo utilizado para el filtro; por defecto es `data-vision` |

La simulación ayuda a detectar distinciones dependientes del color. No mide el
contraste, no establece conformidad ni sustituye las pruebas con teclado y tecnologías de asistencia.

## Componer pantallas accesibles {#compose-accessible-screens}

| Superficie | Responsabilidad de la aplicación |
| --- | --- |
| Acciones solo con icono | Proporcionar un nombre accesible claro, como `aria-label` |
| Campos de entrada | Asociar etiquetas y descripciones; conectar los errores de validación al campo |
| Diálogos y paneles laterales | Verificar el foco inicial, el comportamiento de Escape y la restauración del foco |
| Tablas | Conservar los encabezados; exponer el estado de ordenación y etiquetar las acciones de fila |
| Resultados asíncronos | Proporcionar estados de carga, vacío y fallo; anunciar los cambios significativos |
| Colores de estado | Incluir texto o la forma de un icono además del color |
| Movimiento | Respetar las preferencias de movimiento reducido |

Comienza con la semántica del control subyacente. Evita reemplazar un
botón por un `div` clicable. Los renderizadores personalizados y los slots pueden eliminar
la semántica que proporciona un componente predeterminado, así que prueba la composición final.

## Menús y popovers {#menus-and-popovers}

Con `createPrismTheme` o `PrismProvider`, los menús, los desplegables Select y los
popovers liberan la entrada de puntero cuando `open` pasa a `false`. Su animación de salida
puede terminar en el DOM, pero el siguiente clic en un control vecino
funciona de inmediato. Las capas superpuestas abiertas conservan el comportamiento de clic exterior de MUI, la navegación
por teclado y la restauración del foco. Cerrar un menú dentro de un diálogo mantiene
modal al diálogo padre.

Mantén montado el disparador y asígnale un nombre accesible. Usa el comportamiento nativo de
Escape y restauración del foco; desactivarlo para compensar
una animación puede dejar bloqueados a los usuarios de teclado. Cuando una interacción necesite una eliminación
visual inmediata, el componente `Menu` de MUI exportado desde `@omnitron-dev/prism/ui` acepta
`transitionDuration={{ exit: 0 }}` mediante su API pública habitual.

Prueba el primer clic tras la selección, la reapertura inmediata, Escape seguido
de Tab y los menús dentro de diálogos. Una prueba que reintenta un clic bloqueado hasta que
termina una animación puede ocultar la pérdida del primer clic.

## Ciclo de verificación {#verification-loop}

Navega por una pantalla representativa usando solo Tab, Shift+Tab, Enter, Espacio
y Escape. Comprueba el foco visible en ambos temas, luego prueba el zoom y un
viewport estrecho. Ejecuta el conjunto de pruebas `pnpm -F @omnitron-dev/prism test:a11y` del repositorio
para su aplicación de prueba y añade comprobaciones para tus propias pantallas.
Lee [Pruebas de React](../../testing/react.md) para ver ejemplos a nivel de componente.
