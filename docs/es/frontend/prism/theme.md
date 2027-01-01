---
sidebar_position: 7
id: "es/frontend/prism/theme"
slug: "/es/docs/frontend/prism/theme"
title: "Tema"
description: "Paleta, tipografía, sombras, modo oscuro y preajustes."
locale: "es"
canonicalId: "frontend/prism/theme"
canonicalSha256: "26e2118fa2f44d9c"
---

# Tema {#theme}

El tema de Prism es el tema de MUI v9 más extensiones (sombras personalizadas,
tokens de densidad, preajustes de marca, sobrescritura de color primario en
tiempo de ejecución). La fábrica es `createPrismTheme`, que construye un tema
de MUI completo a partir de un conjunto reducido de opciones de alto nivel.

```tsx
import { createPrismTheme } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({
  preset:       'luxury',   // brand palette (see Presets below)
  mode:         'dark',     // 'light' | 'dark' | 'system'
  primaryColor: '#7c4dff',  // runtime primary override (hex)
  borderRadius: 8,          // base radius in px (not `shape`)
  density:      'standard', // 'compact' | 'standard' | 'comfortable'
});
```

> La mayoría de las aplicaciones nunca llaman a `createPrismTheme` directamente:
> `<PrismProvider>` construye el tema a partir del almacén de configuración por
> ti. Recurre a la fábrica cuando necesites un tema fuera de React (SSR,
> Storybook, pruebas). Para evitar empaquetar todos los catálogos de
> `@mui/material/locale`, pasa un objeto `Localization` específico de MUI
> mediante `<PrismProvider muiLocale={enUS}>` (compatible tanto en
> `@omnitron-dev/prism/core` como en `/core/ltr`, con `enUS` por defecto) o
> llama a `createPrismThemeWithLocale(locale, options)` desde
> `@omnitron-dev/prism/theme` (`createPrismTheme({ locale })` basado en cadenas
> conserva el registro completo de configuraciones regionales).

## Paleta {#palette}

`createPrismTheme` no recibe un objeto `palette` sin procesar de MUI. En su
lugar, eliges un `preset` y (opcionalmente) un `primaryColor`, y Prism construye
la paleta completa por ti, incluidos los esquemas de color claro/oscuro y las
variantes de canal. El `theme.palette` resultante es una paleta estándar de MUI:

```typescript
theme.palette = {
  mode: 'light' | 'dark',
  primary:   { main, light, dark, contrastText },
  secondary: { main, light, dark, contrastText },
  error / warning / info / success: { main, light, dark, contrastText },
  text:       { primary, secondary, disabled },
  background: { default, paper, neutral },   // 'neutral' for subtle section bg
  action:     { active, hover, selected, disabled, disabledBackground, focus },
  divider,
}
```

Para establecer el color de marca, pasa `primaryColor: '#7c4dff'`; Prism deriva
los tonos claros/oscuros y el texto de contraste. Para una personalización más
profunda, pasa opciones sin procesar de MUI mediante la opción `overrides`
(`createPrismTheme({ overrides: { palette: { … } } })`).

### Tokens de color semánticos {#semantic-colour-tokens}

Evita los códigos hexadecimales en el código de la aplicación; usa tokens del
tema:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Esto mantiene el modo oscuro funcionando automáticamente y te permite cambiar la
apariencia sin tocar el código de los componentes.

### Superficies de estado legibles {#readable-status-surfaces}

Las alertas estándar y suaves, los chips suaves y las etiquetas suaves comparten
una misma política de contraste. Prism compara los tonos de color semánticos con
su relleno translúcido compuesto sobre `background.paper`, seleccionando un tono
con al menos un contraste de 4.5:1 cuando está disponible. Conserva el token de
color y emite ambas reglas de esquema, de modo que los prefijos de variables CSS
personalizados y el cambio en vivo entre claro y oscuro sigan funcionando. Esto
también cubre `Alert` y `Chip` de MUI usados directamente bajo `PrismProvider` o
`createPrismTheme`.

Las paletas personalizadas pueden usar roles tonales habituales de MUI o la
escala oscura invertida de Prism. Cuando ninguno de los tonos proporcionados es
legible, o cuando el navegador es el único que puede resolver un color, Prism usa
`text.primary`. Las etiquetas invertidas usan la superficie blanca del tema y el
texto gris de respaldo. Los colores resueltos por el navegador, los fondos de
padres personalizados y las sobrescrituras `sx` de la aplicación siguen
necesitando comprobaciones de contraste en la interfaz final; el cálculo asume
un `background.paper` opaco debajo del relleno translúcido.

El `color` de una alerta sobrescribe su apariencia; `severity` sigue
seleccionando su significado e icono. Por ejemplo, `<Alert severity="warning" color="error">`
usa la paleta de error con el icono de advertencia. Usa texto además de color
para explicar el estado.

## Tipografía {#typography}

Prism define tres familias tipográficas (`typography.fontFamily` en
`@omnitron-dev/prism/theme`) y establece `CreatePrismThemeOptions.fontSize` por
defecto en **`16`** px (limitado a `12–20`):

- **`primary`** (cuerpo e interfaz): `'"Nunito Sans Variable", "Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`secondary`** (encabezados `h1`–`h6`): `'"Exo 2", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`mono`** (código y datos tabulares): `'"JetBrains Mono", "Fira Code", Consolas, Monaco, monospace'`

```typescript
// Key defaults from packages/prism/src/theme/typography.ts:
// fontSize: 16 (base px), htmlFontSize: 16
// h1: { fontSize: '3rem',    fontWeight: 700, lineHeight: 1.25, letterSpacing: '-0.025em' }
// h2: { fontSize: '2.25rem', fontWeight: 700, lineHeight: 1.25 }
// subtitle1: { fontSize: '1rem',     fontWeight: 500, lineHeight: 1.5 }
// subtitle2: { fontSize: '0.875rem', fontWeight: 500, lineHeight: 1.5 }
// body1:     { fontSize: '1rem',     fontWeight: 400, lineHeight: 1.625 }
// body2:     { fontSize: '0.875rem', fontWeight: 400, lineHeight: 1.625 }
// caption:   { fontSize: '0.75rem',  fontWeight: 400, lineHeight: 1.5 }
// overline:  { fontSize: '0.75rem',  fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase' }
// button:    { fontWeight: 600, textTransform: 'none' }
```

Aplícala mediante `<Typography>` o `sx`:

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## Espaciado {#spacing}

`spacing: 8` significa `theme.spacing(N) === 8 × N` píxeles. La abreviatura `sx`
interpreta los números en unidades de espaciado:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Convención: usa la unidad de espaciado (`p: 2`) y no valores en píxeles
(`p: '16px'`), lo que mantiene el ritmo consistente y ajustable.

## Forma y sombras {#shape--shadows}

Establece el radio base mediante la opción `borderRadius` (un número en px):
`createPrismTheme({ borderRadius: 8 })`. Se expone como `theme.shape.borderRadius`
en el tema de MUI resultante. Las sombras usan la tupla estándar de 25 pasos
`shadows` de MUI generada por `createShadows(primaryColor?, opacityMultiplier?)`
(más `darkShadow` para superficies oscuras; `PrismTheme` **no** adjunta un
objeto `customShadows`):

```typescript
// shadows[0..24] generated by createShadows():
// shadows[0] = 'none'
// shadows[1] = '0px 1px 2px 0px rgba(0, 0, 0, 0.05)'
// shadows[2] = '0px 1px 3px 0px rgba(0, 0, 0, 0.1), 0px 1px 2px -1px rgba(0, 0, 0, 0.1)'
```

Usa `<Paper elevation={N}>` o `sx={{ boxShadow: 2 }}` para elegir un paso de
`theme.shadows`. `@omnitron-dev/prism/theme` también exporta utilidades de color
y mixins, incluidos `generateColorScale`, `invertColorScale`, `getContrastRatio`,
`getContrastText`, `lighten`, `darken`, `mix`, `hexToRgbChannel`, `cssVarRgba`,
`PRESET_INHERENT_MODE`, `PRESET_DISPLAY_NAMES`, `getPresetDisplayName`,
`syntaxHighlightStyles` y fotogramas clave de animación (`spinKeyframes`,
`pulseKeyframes`, `shimmerKeyframes`, `fadeInKeyframes`, `slideUpKeyframes`).

## Modo oscuro {#dark-mode}

Prism compila ambos esquemas de color de MUI. Un componente usa variables CSS
para los colores y `theme.applyStyles('dark', styles)` para reglas específicas
del esquema; no debe elegir sus estilos renderizados con `theme.palette.mode`.

`PrismProvider` admite tres modelos explícitos de propiedad:

| Propietario | Configuración del proveedor | Actualización de la preferencia |
| --- | --- | --- |
| Configuración de la aplicación | Sin props de modo | `usePrismContext().setMode()` o el almacén de configuración |
| Componente padre | `mode` y `onModeChange` | El padre actualiza la prop controlada |
| Preferencia del sitio web | `modeStorageKey` y `defaultMode` opcional | `usePrismContext().setMode()`; MUI nativo la persiste y sincroniza |

No combines `mode` con `modeStorageKey`. La selección controlada nunca escribe en
el almacén global de configuración de Prism. La preferencia es `light`, `dark` o
`system`; `theme.palette.mode` es la paleta resuelta. `toggleMode()` elige la
paleta resuelta opuesta, mientras que `setMode('system')` restaura el
seguimiento del sistema operativo.

```tsx
import { PrismProvider, usePrismContext } from '@omnitron-dev/prism/core';
import { IconButton } from '@omnitron-dev/prism/ui';
import { ThemeModeIcon } from '@omnitron-dev/prism/icons';

function ModeToggle() {
  const { settings, toggleMode } = usePrismContext();
  return (
    <IconButton aria-label="Switch colour theme" onClick={toggleMode}>
      <ThemeModeIcon mode={settings.mode} />
    </IconButton>
  );
}

export function App() {
  return <PrismProvider><ModeToggle /></PrismProvider>;
}
```

### Previsualizar un cambio antes de guardar {#preview-before-saving}

`PrismProvider` acepta una prop `appearance` para formularios donde alguien
quiere ver un cambio de color, contraste, preajuste o tamaño de fuente antes de
elegir **Guardar**. Mantén el borrador en el formulario. Pasa solo los campos
que se están previsualizando y pasa `mode` por separado al previsualizar claro
u oscuro. **Cancelar** limpia el borrador y restaura la apariencia guardada.
Recargar la página también descarta el borrador.

Para guardar una preferencia remota, espera a que el servidor acepte el
borrador y luego aplica los valores confirmados con
`useSettingsStore.getState().updateSettings(values)`. Si falla el guardado,
mantén el borrador disponible para reintentarlo. [Implementación del proveedor](https://github.com/omnitron-dev/omni/blob/v0.4.45/packages/prism/src/core/provider-root.tsx)

### Proveedor LTR fijo sin paquete RTL (`@omnitron-dev/prism/core/ltr`) {#fixed-ltr-provider}

Las aplicaciones de izquierda a derecha que no necesitan inversión RTL en tiempo
de ejecución pueden importar `PrismProvider`, `PrismThemeScript`,
`PrismThemeScriptContext`, `createPrismSsrThemeScope`, `PrismContext` y
`usePrismContext` desde `@omnitron-dev/prism/core/ltr` en lugar de
`@omnitron-dev/prism/core`. El punto de entrada LTR comparte la misma caché de
Emotion, paletas, línea base y localización sin importar `stylis-plugin-rtl`:

- `features.rtl` se fuerza a `false` y `theme.direction` permanece en `'ltr'`.
- `defaultSettings.direction` se ignora y `setDirection()` se convierte en una
  operación nula, dejando intacta cualquier preferencia RTL previamente
  persistida en el almacenamiento en lugar de sobrescribirla.
- Importa `@omnitron-dev/prism/core/ltr` de forma consistente entre los puntos
  de entrada de servidor y cliente; importar el punto de entrada completo
  `@omnitron-dev/prism/core` en cualquier parte del mismo paquete vuelve a
  incluir `stylis-plugin-rtl`.

### Prevención del parpadeo de tema incorrecto (SSR) {#flash-of-wrong-theme-prevention-ssr}

Usa la misma configuración de `PrismProvider` (`modeStorageKey` y `defaultMode`)
en el diseño del servidor y en el árbol del cliente, y renderiza
`PrismThemeScript` antes del contenido visible. Usa `InitColorSchemeScript` de
MUI y el selector real del proveedor; no agregues un arranque de sitio separado,
un listener de almacenamiento ni una paleta CSS adicional.

```tsx
import { PrismProvider, PrismThemeScript } from '@omnitron-dev/prism/core';
import type { ReactNode } from 'react';

export function SiteTheme({ children }: { children: ReactNode }) {
  return (
    <PrismProvider modeStorageKey="site-theme" defaultMode="system">
      <PrismThemeScript modeStorageKey="site-theme" defaultMode="system" />
      {children}
    </PrismProvider>
  );
}
```

Ambas paletas están presentes en el HTML estático. El pequeño script inicial
selecciona la preferencia guardada antes de que cargue React. Un valor
predeterminado explícito `system` también emite un respaldo de consulta de medios
CSS para un lector sin acceso a JavaScript o almacenamiento. Las preferencias
explícitas claro/oscuro y los modos forzados tienen prioridad. El script acepta
un `nonce` de CSP; cuando se renderiza fuera de un proveedor, pasa el
`attribute` correspondiente.

En un renderizador con recolección como Lumen, Prism también proporciona una
regla de lienzo de baja prioridad para el selector estándar de clase o atributo
de datos. Con un fondo de paleta literal, el navegador puede pintar el modo
guardado antes de que llegue el CSS externo. Un fondo expresado como variable CSS
aún necesita su definición. Permite el mismo nonce en las políticas tanto de
scripts como de estilos. Los estilos propios del sitio tienen prioridad.

Para verificar el primer pintado, elige Oscuro en un sistema que use Claro,
retrasa el CSS externo y recarga. Inspecciona el fondo del documento antes de
que se ejecute el primer módulo del cliente. Repite con las preferencias
invertidas y con Sistema seleccionado.

Para una paleta de aplicación, pasa `themeOverrides={({ mode }) => ({ palette: ... })}`.
La fábrica evalúa esa devolución de llamada para **ambos** modos concretos,
nunca para `system`. Mantén la tipografía común y las definiciones de
componentes independientes del modo de esa devolución de llamada. Los estilos de
los componentes usan `theme.vars` y `theme.applyStyles()` para que su marcado
inicial en servidor y cliente permanezca estable.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Preajustes {#presets}

Paletas preajustadas para estéticas comunes. Selecciona una por nombre mediante
la opción `preset`:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Preajustes disponibles (`PRESET_NAMES`): `default-light`, `default-dark`,
`luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`,
`minimal`. Cada preajuste proporciona paletas emparejadas clara y oscura. Su
identidad visual no reemplaza el modo seleccionado. Elige un preajuste y luego
superpón `primaryColor`, `borderRadius` y `density` encima.

## Densidad {#density}

Tres densidades ajustan el espaciado + la tipografía + los tamaños de los
controles:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Las tablas, listas, formularios y diálogos responden automáticamente. Útil para
superficies de administración con alta densidad de información.

## Mixins {#mixins}

Utilidades de estilo reutilizables (la mayoría son funciones que devuelven un
`CSSObject` que propagas en `sx`):

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

Mixins integrados (claves en el objeto `mixins`):

| Mixin | Efecto |
| ----- | ------ |
| `textGradient(direction, ...colors)` | Relleno de texto con degradado |
| `bgGradient({ direction, colors, ... })` | Fondo con degradado lineal |
| `bgBlur({ blur, color })` | Desenfoque de fondo |
| `borderGradient({ color, borderWidth, borderRadius })` | Borde con degradado |
| `maxLine({ lines, lineHeight })` | Truncado multilínea con puntos suspensivos |
| `scrollbarStyles(theme, { autoHide: true })` | Barra de desplazamiento nativa con tema; se muestra al pasar el cursor o enfocar en punteros finos |
| `hideScrollX` / `hideScrollY` | Contenedores con barra de desplazamiento oculta (objetos) |

(Las utilidades independientes de barra de desplazamiento y puntos suspensivos
también se exportan por nombre: `customScrollbarMixin`, `hideScrollbarMixin`,
`textEllipsisMixin`, `multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

Para controles compactos con icono donde un contorno de enfoque circular por
teclado debe enmarcar el icono interno en lugar de un área de impacto amplia,
propaga `iconFocusRingProps(options?: IconFocusRingOptions)` desde
`@omnitron-dev/prism/theme` (o la raíz del paquete) sobre el botón o enlace
enfocable y marca el contenedor cuadrado del icono con `data-prism-focus-icon`
(o un `iconSelector` personalizado):

```tsx
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import { iconFocusRingProps, type IconFocusRingOptions } from '@omnitron-dev/prism/theme';

const ringOptions: IconFocusRingOptions = { offset: 2 };

export function CompactIconAction({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <ButtonBase aria-label={label} onClick={onClick} {...iconFocusRingProps(ringOptions)}>
      <Box component="span" data-prism-focus-icon sx={{ display: 'inline-flex' }}>
        ★
      </Box>
    </ButtonBase>
  );
}
```

`iconFocusRingProps` devuelve `{ sx, onPointerDownCapture, onKeyDownCapture, onBlurCapture }`.
Desplaza el contorno circular de `:focus-visible` / `.Mui-focusVisible` hacia el
icono descendiente coincidente mediante `&:has(...)`, se adapta a `Highlight`
bajo `forced-colors: active`, suprime el anillo cuando un puntero hace clic en
un control que ya tenía el foco del teclado y retrocede con elegancia cuando
`:has()` o el selector de icono están ausentes.

## Sobrescrituras de tema de componentes {#components-theme-overrides}

Pasa sobrescrituras de componentes de MUI sin procesar mediante la opción
`overrides`:

```typescript
createPrismTheme({
  overrides: {
    components: {
      MuiButton: {
        defaultProps:  { variant: 'contained', size: 'medium' },
        styleOverrides: {
          root: { borderRadius: 8, textTransform: 'none' },
        },
      },
      MuiTextField: {
        defaultProps: { variant: 'outlined', size: 'small' },
      },
    },
  },
});
```

Útil para hacer cumplir convenciones en todo el proyecto (por ejemplo, «todos
los botones son contained, sin mayúsculas»).

## Exportación de variables CSS {#css-variables-export}

Para los componentes y el CSS en torno a un proveedor de Prism, utiliza las variables emitidas por MUI, como `var(--prism-palette-primary-main)`. Estas siguen el esquema de color activo y el prefijo configurado sin necesidad de otro generador de temas.

`generateCssVariables(theme, config)` proyecta una única paleta resuelta en un diccionario de variables independiente para consumidores que no usan MUI:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

El resultado es un objeto, no una cadena de hoja de estilos. En un navegador, esta API también instala la proyección en el documento. No proporciona esquemas emparejados de SSR ni reemplaza a `PrismThemeScript`; no la ejecutes como un segundo propietario de modo junto al proveedor.

## Antipatrones {#anti-patterns}

- **Colores hexadecimales codificados de forma rígida en los componentes.** Usa
  `theme.palette.X` / `sx={{ color: 'primary.main' }}` para que el modo
  oscuro y los cambios de tema funcionen.
- **`px` en todas partes.** Usa unidades de espaciado; `rem` relativos para la
  tipografía.
- **Múltiples `<ThemeProvider>` en el árbol.** Herencia confusa
  y reglas `CssBaseline` duplicadas.
- **`styled()` por componente para colores puntuales.** Prefiere `sx`
  para casos puntuales; `styled()` para patrones recurrentes.
- **Propietarios de modo en conflicto.** Elige el almacén de configuración, un padre controlado
  o la persistencia nativa del sitio web; no añadas listeners de almacenamiento o medios por sitio.
- **Selectores de hermanos `:not(:first-of-type)` / `:nth-of-type`
  en `styleOverrides`.** MUI v9 eliminó el patrón heredado of-type
  en favor de clases de posición explícitas
  (`firstButton` / `middleButton` / `lastButton` en
  `ToggleButtonGroup`, etiquetas similares en otros componentes
  agrupados). La forma of-type falla silenciosamente una vez que
  los consumidores añaden elementos contenedores o fragmentos; la posición de hijo
  (`:first-child` / `:last-child` / `:nth-child`) es el
  reemplazo de propósito general cuando no existe una clase de posición.
- **Envoltorios `forwardRef` en el código de componentes.** React 19
  pasa `ref` a través de las props automáticamente: declara
  `ref?: Ref<HTMLElement>` en la interfaz de props y úsalo
  directamente. Sin `forwardRef` y sin tener que añadir `displayName` después.

## Identidad compartida de Omnitron — `@omnitron-dev/prism/identity` {#omnitron-identity}

Tanto Omnitron Console como este sitio de documentación comparten sus tokens de paleta, anulaciones de tema de MUI y marca vectorial mediante `@omnitron-dev/prism/identity`:

```tsx
import { PrismProvider } from '@omnitron-dev/prism/core';
import {
  omnitronTheme,
  OmnitronBrand,
  OmnitronMark,
  OmnitronSplash,
  omnitronTokens,
  omnitronCssVariables,
} from '@omnitron-dev/prism/identity';
import type { ReactNode } from 'react';

export function BrandedShell({ children }: { children: ReactNode }) {
  return (
    <PrismProvider themeOverrides={omnitronTheme}>
      <OmnitronBrand size={28} />
      <OmnitronMark size={24} state="loading" label="Syncing" />
      {children}
    </PrismProvider>
  );
}
```

| Exportación | Propósito |
| --- | --- |
| `omnitronTheme({ mode })` | Callback de `PrismProvider.themeOverrides` que devuelve anulaciones de MUI emparejadas claro/oscuro y variables CSS `--omni-*` |
| `omnitronTokens` / `omnitronCssVariables(mode)` | Tokens sin procesar de color, fuente y radio, y mapa de variables CSS (`OmnitronColorMode`: `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | Marca SVG accesible que admite `state: 'idle' \| 'loading' \| 'success' \| 'error'` (pausando las animaciones fuera de pantalla o bajo `prefers-reduced-motion`) y composición de marca emparejada |
| `OmnitronSplash` | Pantalla de carga de superficie completa construida en torno a `OmnitronMark` |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Geometría de trazado SVG sin procesar y marcado SVG estático para favicons o shells de SSR |

## Primitivas de interfaz de usuario seleccionadas — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui` es el punto de entrada ligero de MUI v9 de Prism (118
exportaciones) para consumidores que desean primitivas con tema sin incorporar paquetes
de componentes pesados: exporta `PrismThemeProvider`, `useTheme`, `useMediaQuery`,
`PrismIconProvider`, `selectPrismIcons`, `multilineChipSx` (ayudante opcional de ajuste de línea
para etiquetas de chip largas sin espacios, manteniendo los controles de icono/avatar/eliminación
sin encogerse y con `minHeight` adaptado a la densidad; mantén `minWidth: 0` en el padre),
`Scrollbar`, superficies y entradas principales de MUI (`Box`, `Stack`,
`Paper`, `Button`, `IconButton`, `Typography`, `Dialog`, `Menu`, `Tooltip`, …),
y selectores de fecha y hora localizados (`PrismDatePicker`, `PrismTimePicker`,
`PrismDateTimePicker`, `datePickerEnUS`, `datePickerRuRU`).

## Familias de iconos de aplicación {#application-icon-families}

`PrismIconProvider` de `@omnitron-dev/prism/icons` proporciona un conjunto de iconos semánticos
a diseños, editores, gráficos y slots de MUI, incluidos los portales (`@omnitron-dev/prism/icons`
también exporta `createPrismIcon`, `DuotoneIcon`, `selectPrismIcons`,
`ThemeModeIcon`, `ThemePickerIcon` [slot `themePicker` para lanzadores de menú de
apariencia, distinto de las opciones de modo], `CameraIcon` [slot `camera`] y más de 45
iconos semánticos con nombre como `AddIcon`, `SearchIcon` y `PanelCollapseIcon`).
Su prop `icons` acepta un `PrismIconSet` parcial y resuelve las anulaciones de forma diferida
por cada slot renderizado (validando componentes de React y envoltorios `forwardRef`, `memo` y `lazy`
sin invocar cargadores durante SSR); los slots ausentes conservan el icono del padre
o el incluido en el paquete. Usa `selectPrismIcons(profile, names)` para seleccionar un subconjunto
validado de slots de iconos para empaquetado selectivo por página (lanza `TypeError` ante
slots desconocidos o componentes no válidos), `Record<PrismIconName, PrismIconComponent>`
para cobertura en tiempo de compilación de cada slot y `prismIconNames` para enumerarlos.
Los componentes proporcionados aceptan `SvgIconProps`, reenvían la ref del SVG y preservan la
semántica de accesibilidad de MUI.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

La aplicación proporciona y licencia sus gráficos. El proveedor no descarga
iconos ni reemplaza el DOM renderizado. Los slots de MUI a nivel de componente y las props explícitas de iconos
tienen prioridad; los proveedores anidados heredan el conjunto exterior.

## Véase también {#see-also}

- [Catálogo de componentes](./components.md) — componentes con tema mediante estos tokens
- [Diseños](./layouts.md) — `<DashboardLayout>` lee la densidad
- [Catálogo de hooks](./hooks-catalog.md) — `useSettingsStore`, hooks conscientes del tema
- [Documentación de tematización de MUI v9](https://mui.com/material-ui/customization/theming/) — base subyacente
