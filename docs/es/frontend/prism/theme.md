---
sidebar_position: 7
id: "es/frontend/prism/theme"
slug: "/es/docs/frontend/prism/theme"
title: "Tema"
description: "Paleta, tipografía, sombras, modo oscuro y preajustes."
locale: "es"
canonicalId: "frontend/prism/theme"
canonicalSha256: "fe387c90a8acd33d"
---

# Tema {#theme}

El tema de Prism es el tema de MUI v9 más extensiones (sombras personalizadas,
tokens de densidad, preajustes de marca y sobrescritura del color primario en
tiempo de ejecución). La fábrica es `createPrismTheme`: construye un tema MUI
completo a partir de un conjunto reducido de opciones de alto nivel.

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

> La mayoría de las aplicaciones nunca llaman directamente a `createPrismTheme`:
> `<PrismProvider>` construye el tema por ti a partir del almacén de
> configuración. Recurre a la fábrica cuando necesites un tema fuera de React
> (SSR, Storybook, pruebas).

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

Para definir el color de marca, pasa `primaryColor: '#7c4dff'`; Prism deriva los
tonos claros/oscuros y el texto de contraste. Para una personalización más
profunda, pasa opciones sin procesar de MUI mediante la opción `overrides`
(`createPrismTheme({ overrides: { palette: { … } } })`).

### Tokens semánticos de color {#semantic-colour-tokens}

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
con al menos 4.5:1 de contraste cuando está disponible. Conserva el token de
color y emite ambas reglas de esquema, de modo que los prefijos de variables CSS
personalizados y el cambio en vivo entre claro y oscuro sigan funcionando. Esto
también cubre `Alert` y `Chip` de MUI usados directamente bajo `PrismProvider` o
`createPrismTheme`.

Las paletas personalizadas pueden usar roles tonales habituales de MUI o la
escala oscura invertida de Prism. Cuando ninguno de los tonos proporcionados es
legible, o cuando un color solo puede resolverse en el navegador, Prism usa
`text.primary`. Las etiquetas invertidas utilizan la superficie blanca del tema
y el texto gris de respaldo. Los colores resueltos por el navegador, los fondos
padre personalizados y las sobrescrituras `sx` de la aplicación siguen
necesitando comprobaciones de contraste en la interfaz final; el cálculo asume
un `background.paper` opaco debajo del relleno translúcido.

El `color` de una alerta sobrescribe su apariencia; `severity` sigue
seleccionando su significado e icono. Por ejemplo,
`<Alert severity="warning" color="error">` usa la paleta de error con el icono
de advertencia. Usa texto además del color para explicar el estado.

## Tipografía {#typography}

```typescript
typography: {
  fontFamily:     '"Inter", "Roboto", sans-serif',
  fontSize:       14,            // base px
  htmlFontSize:   16,            // for rem conversion
  fontWeightLight:     300,
  fontWeightRegular:   400,
  fontWeightMedium:    500,
  fontWeightBold:      700,

  h1: { fontSize: '2.5rem', fontWeight: 700, lineHeight: 1.2 },
  h2: { fontSize: '2rem',   fontWeight: 700, lineHeight: 1.25 },
  // … h3, h4, h5, h6
  subtitle1: { fontSize: '1rem',     fontWeight: 600, lineHeight: 1.5 },
  subtitle2: { fontSize: '0.875rem', fontWeight: 600, lineHeight: 1.5 },
  body1:     { fontSize: '1rem',     fontWeight: 400, lineHeight: 1.5 },
  body2:     { fontSize: '0.875rem', fontWeight: 400, lineHeight: 1.5 },
  caption:   { fontSize: '0.75rem',  fontWeight: 400, lineHeight: 1.4 },
  overline:  { fontSize: '0.625rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase' },
  button:    { fontWeight: 600, textTransform: 'none' },     // Prism default: no SHOUTY buttons
}
```

Aplícala mediante `<Typography>` o `sx`:

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## Espaciado {#spacing}

`spacing: 8` significa `theme.spacing(N) === 8 × N` píxeles. La sintaxis abreviada
de `sx` interpreta los números en unidades de espaciado:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Convención: usa la unidad de espaciado (`p: 2`) en lugar de valores en píxeles
(`p: '16px'`), lo que mantiene el ritmo consistente y ajustable.

## Forma y sombras {#shape--shadows}

Define el radio base mediante la opción `borderRadius` (un número en px):
`createPrismTheme({ borderRadius: 8 })`. Se expone como `theme.shape.borderRadius`
en el tema MUI resultante. Las sombras se generan por ti:

```typescript
shadows: [
  'none',
  '0 1px 2px rgba(0,0,0,0.05)',
  '0 1px 3px rgba(0,0,0,0.07), 0 1px 2px rgba(0,0,0,0.06)',
  // … 24 steps
]

customShadows: {
  z1:   '...',     // softer cards
  z4:   '...',     // floating panels
  z8:   '...',     // modals
  z16:  '...',     // popovers
  primary:   '...', // primary-tinted shadow
  secondary: '...',
  error: '...',
  warning: '...',
  info: '...',
  success: '...',
}
```

Usa `<Paper elevation={N}>` para `shadows`; `boxShadow: 'customShadows.z4'`
mediante `sx` para las variantes personalizadas.

## Modo oscuro {#dark-mode}

Prism compila ambos esquemas de color de MUI. Un componente utiliza variables
CSS para los colores y `theme.applyStyles('dark', styles)` para reglas
específicas del esquema; no debe elegir sus estilos renderizados con
`theme.palette.mode`.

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
elegir **Guardar**. Mantén el borrador en el formulario. Pasa únicamente los
campos que se están previsualizando y pasa `mode` por separado al previsualizar
claro u oscuro. **Cancelar** limpia el borrador y restaura la apariencia
guardada. Recargar la página también descarta el borrador.

Para guardar una preferencia remota, espera a que el servidor acepte el borrador
y luego aplica los valores confirmados con
`useSettingsStore.getState().updateSettings(values)`. Si falla el guardado,
mantén el borrador disponible para reintentarlo. [Implementación del proveedor](https://github.com/omnitron-dev/omni/blob/v0.4.41/packages/prism/src/core/provider.tsx)

### Prevención de destello del tema incorrecto (SSR) {#flash-of-wrong-theme-prevention-ssr}

Usa la misma configuración de `PrismProvider` (`modeStorageKey` y `defaultMode`)
en el layout del servidor y en el árbol del cliente, y renderiza
`PrismThemeScript` antes del contenido visible. Utiliza `InitColorSchemeScript`
de MUI y el selector real del proveedor; no añadas una inicialización de sitio
separada, un listener de almacenamiento ni una paleta CSS adicional.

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
predeterminado explícito `system` también emite un respaldo de media query CSS
para un lector sin JavaScript o sin acceso a almacenamiento. Las preferencias
explícitas claro/oscuro y los modos forzados tienen prioridad. El script acepta
un `nonce` de CSP; cuando se renderice fuera de un proveedor, pasa el
`attribute` coincidente.

En un renderizador con recolección de estilos como Lumen, Prism también
proporciona una regla de lienzo de baja prioridad para el selector estándar de
clase o atributo de datos. Con un fondo de paleta literal, el navegador puede
pintar el modo guardado antes de que llegue el CSS externo. Un fondo expresado
como variable CSS sigue necesitando su definición. Permite el mismo nonce tanto
en la política de scripts como en la de estilos. Los estilos propios del sitio
tienen prioridad.

Para verificar el primer pintado, elige Oscuro en un sistema que use Claro,
retrasa el CSS externo y recarga. Inspecciona el fondo del documento antes de
que se ejecute el primer módulo del cliente. Repite con las preferencias
invertidas y con Sistema seleccionado.

Para una paleta de aplicación, pasa
`themeOverrides={({ mode }) => ({ palette: ... })}`. La fábrica evalúa esa
función callback para **ambos** modos concretos, nunca `system`. Mantén la
tipografía común y las definiciones de componentes independientes del modo de
esa callback. Los estilos de componentes usan `theme.vars` y
`theme.applyStyles()` para que su marcado inicial en servidor y cliente permanezca
estable.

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
`minimal`. Cada preajuste proporciona paletas clara y oscura emparejadas. Su
identidad visual no reemplaza el modo seleccionado. Elige un preajuste y luego
aplica encima `primaryColor`, `borderRadius` y `density`.

## Densidad {#density}

Tres densidades ajustan el espaciado + la tipografía + los tamaños de los
controles:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Las tablas, listas, formularios y diálogos responden automáticamente. Es útil
para superficies de administración con alta densidad de información.

## Mixins {#mixins}

Ayudantes de estilo reutilizables (la mayoría son funciones que devuelven un
`CSSObject` que propagas dentro de `sx`):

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

(También se exportan por nombre ayudantes independientes de barra de
desplazamiento y puntos suspensivos: `customScrollbarMixin`,
`hideScrollbarMixin`, `textEllipsisMixin`, `multiLineEllipsisMixin`,
`glassMixin`, `focusRingMixin`.)

## Sobrescrituras de tema para componentes {#components-theme-overrides}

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

Es útil para hacer cumplir convenciones en todo el proyecto (por ejemplo, «todos
los botones son contained, sin mayúsculas»).

## Exportación de variables CSS {#css-variables-export}

Para componentes y CSS alrededor de un proveedor de Prism, usa las variables
emitidas por MUI, como `var(--prism-palette-primary-main)`. Siguen el esquema de
color activo y el prefijo configurado sin necesidad de otro generador de temas.

`generateCssVariables(theme, config)` proyecta una única paleta resuelta en un
diccionario de variables separado para consumidores que no usan MUI:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

El resultado es un objeto, no una cadena de hoja de estilos. En un navegador,
esta API también instala la proyección en el documento. No proporciona esquemas
SSR emparejados ni reemplaza a `PrismThemeScript`; no la ejecutes como un
segundo propietario de modo junto al proveedor.

## Antipatrones {#anti-patterns}

- **Colores hexadecimales codificados directamente en los componentes.** Usa
  `theme.palette.X` / `sx={{ color: 'primary.main' }}` para que el modo oscuro y
  los cambios de tema funcionen.
- **`px` por todas partes.** Usa unidades de espaciado; `rem` relativo para la
  tipografía.
- **Múltiples `<ThemeProvider>` en el árbol.** Herencia confusa y anfitriones de
  snackbar duplicados.
- **`styled()` por componente para colores puntuales.** Prefiere `sx` para casos
  puntuales; `styled()` para patrones recurrentes.
- **Propietarios de modo en competencia.** Elige el almacén de configuración, un
  padre controlado o la persistencia nativa del sitio web; no añadas listeners
  de almacenamiento o medios por sitio.
- **Selectores de hermanos `:not(:first-of-type)` / `:nth-of-type` en
  `styleOverrides`.** MUI v9 abandonó el patrón heredado of-type en favor de
  clases de posición explícitas (`firstButton` / `middleButton` / `lastButton` en
  `ToggleButtonGroup`, y etiquetas similares en otros componentes agrupados). La
  forma of-type falla silenciosamente en cuanto los consumidores añaden elementos
  envoltorios o fragmentos; la posición respecto al hijo (`:first-child` /
  `:last-child` / `:nth-child`) es el reemplazo de propósito general cuando no
  existe una clase de posición.
- **Envoltorios `forwardRef` en código de componentes.** React 19 pasa `ref` a
  través de las props automáticamente: declara `ref?: Ref<HTMLElement>` en la
  interfaz de props y úsala directamente. Sin `forwardRef`, ni `displayName`
  adicional.

## Identidad compartida de Omnitron — `@omnitron-dev/prism/identity` {#omnitron-identity}

Tanto Omnitron Console como este sitio de documentación comparten sus tokens de
paleta, sobrescrituras de tema de MUI y marca vectorial a través de
`@omnitron-dev/prism/identity`:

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
| `omnitronTheme({ mode })` | Callback `PrismProvider.themeOverrides` que devuelve sobrescrituras de MUI emparejadas claro/oscuro y variables CSS `--omni-*` |
| `omnitronTokens` / `omnitronCssVariables(mode)` | Tokens sin procesar de color, fuente y radio, y mapa de variables CSS (`OmnitronColorMode`: `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | Marca SVG accesible que admite `state: 'idle' \| 'loading' \| 'success' \| 'error'` (pausando animaciones fuera de pantalla o con `prefers-reduced-motion`) y composición de marca emparejada |
| `OmnitronSplash` | Pantalla de carga de superficie completa construida alrededor de `OmnitronMark` |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Geometría de trazos SVG sin procesar y marcado SVG estático para favicons o shells SSR |

## Familias de iconos de aplicación {#application-icon-families}

`PrismIconProvider` de `@omnitron-dev/prism/icons` proporciona un conjunto semántico de iconos
a diseños, editores, grafos y ranuras de MUI, incluidos los portales. Su prop `icons`
acepta un `PrismIconSet` parcial; las ranuras omitidas conservan el icono padre o el incluido por defecto.
Usa `Record<PrismIconName, PrismIconComponent>` para cubrir en tiempo de compilación cada
ranura, y `prismIconNames` para enumerarlas. Los componentes proporcionados aceptan
`SvgIconProps`, reenvían la referencia SVG y preservan la semántica de accesibilidad de MUI.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

La aplicación proporciona y licencia sus propios recursos gráficos. El proveedor no descarga
iconos ni reemplaza el DOM renderizado. Las ranuras de MUI a nivel de componente y las props explícitas de icono
tienen prioridad; los proveedores anidados heredan el conjunto exterior.

## Véase también {#see-also}

- [Catálogo de componentes](./components.md) — componentes estilizados mediante estos tokens
- [Diseños](./layouts.md) — `<DashboardLayout>` lee la densidad
- [Catálogo de hooks](./hooks-catalog.md) — `useSettingsStore`, hooks conscientes del tema
- [Documentación de temas de MUI v9](https://mui.com/material-ui/customization/theming/) — base subyacente
