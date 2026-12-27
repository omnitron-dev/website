---
sidebar_position: 7
id: "es/frontend/prism/theme"
slug: "/es/docs/frontend/prism/theme"
title: "Tema"
description: "Paleta, tipografía, sombras, modo oscuro y preajustes."
locale: "es"
canonicalId: "frontend/prism/theme"
canonicalSha256: "0b0d9e12ae050b04"
---

# Tema {#theme}

El tema de Prism es el tema de MUI v9 + extensiones (sombras personalizadas,
tokens de densidad, preajustes de marca y anulación del color primario en
tiempo de ejecución). La fábrica es `createPrismTheme`: construye un tema de
MUI completamente formado a partir de un conjunto reducido de opciones de alto nivel.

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
> `<PrismProvider>` construye el tema a partir del almacén de configuración
> automáticamente. Usa la fábrica cuando necesites un tema fuera de React
> (SSR, Storybook, pruebas).

## Paleta {#palette}

`createPrismTheme` no acepta un objeto `palette` de MUI sin procesar. En su
lugar, eliges un `preset` y (opcionalmente) un `primaryColor`, y Prism construye
la paleta completa por ti, incluidos los esquemas de color claro y oscuro y las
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
los tonos claros y oscuros y el texto de contraste. Para una personalización
más profunda, pasa opciones sin procesar de MUI mediante la opción `overrides`
(`createPrismTheme({ overrides: { palette: { … } } })`).

### Tokens semánticos de color {#semantic-colour-tokens}

Evita los códigos hexadecimales en el código de la aplicación; usa tokens del tema:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Esto mantiene el modo oscuro funcionando automáticamente y te permite cambiar la
apariencia sin tocar el código de los componentes.

### Superficies de estado legibles {#readable-status-surfaces}

Las alertas estándar y suaves, los chips suaves y las etiquetas suaves comparten
una única política de contraste. Prism compara los tonos de color semánticos
contra su relleno translúcido compuesto sobre `background.paper`, seleccionando
un tono con al menos un contraste de 4.5:1 cuando está disponible. Conserva el
token de color y emite reglas para ambos esquemas, de modo que los prefijos
personalizados de variables CSS y el cambio en vivo entre modo claro y oscuro
sigan funcionando. Esto también cubre `Alert` y `Chip` de MUI usados
directamente bajo `PrismProvider` o `createPrismTheme`.

Las paletas personalizadas pueden usar los roles tonales habituales de MUI o la
escala oscura invertida de Prism. Cuando ninguno de los tonos proporcionados es
legible, o un color solo puede ser resuelto por el navegador, Prism usa
`text.primary`. Las etiquetas invertidas utilizan la superficie blanca del tema
y el respaldo de texto gris. Los colores resueltos por el navegador, los fondos
de elementos padre personalizados y las anulaciones `sx` de la aplicación siguen
requiriendo comprobaciones de contraste en la interfaz de usuario final; el
cálculo asume un `background.paper` opaco debajo del relleno translúcido.

El `color` de una alerta anula su apariencia; `severity` sigue seleccionando su
significado e icono. Por ejemplo, `<Alert severity="warning" color="error">` usa
la paleta de error con el icono de advertencia. Usa texto además de color para
explicar el estado.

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

`spacing: 8` significa `theme.spacing(N) === 8 × N` píxeles. La abreviatura `sx`
interpreta los números en unidades de espaciado:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Convención: usa la unidad de espaciado (`p: 2`) en lugar de valores en píxeles
(`p: '16px'`); esto mantiene el ritmo consistente y ajustable.

## Forma y sombras {#shape--shadows}

Establece el radio base mediante la opción `borderRadius` (un número en
píxeles): `createPrismTheme({ borderRadius: 8 })`. Se expone como
`theme.shape.borderRadius` en el tema de MUI resultante. Las sombras se generan
automáticamente:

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

Usa `<Paper elevation={N}>` para `shadows`; y `boxShadow: 'customShadows.z4'`
mediante `sx` para las variantes personalizadas.

## Modo oscuro {#dark-mode}

Prism compila ambos esquemas de color de MUI. Un componente utiliza variables CSS
para los colores y `theme.applyStyles('dark', styles)` para las reglas
específicas del esquema; no debe elegir sus estilos renderizados mediante
`theme.palette.mode`.

`PrismProvider` admite tres modelos explícitos de propiedad del modo:

| Propietario | Configuración del proveedor | Actualización de la preferencia |
| --- | --- | --- |
| Configuración de la aplicación | Sin props de modo | `usePrismContext().setMode()` o el almacén de configuración |
| Componente padre | `mode` y `onModeChange` | El componente padre actualiza la prop controlada |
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

Prism 0.4.13 añade una prop `appearance` a `PrismProvider`. Úsala para un
formulario en el que alguien quiera ver un cambio de color, contraste, preajuste
o tamaño de fuente antes de elegir **Guardar**. Mantén el borrador en el
formulario. Pasa solo los campos que se están previsualizando y pasa `mode` por
separado cuando se previsualice claro u oscuro. **Cancelar** limpia el borrador
y restaura la apariencia guardada. Recargar la página también descarta el
borrador.

Para guardar una preferencia remota, espera a que el servidor acepte el borrador
y luego aplica los valores confirmados con
`useSettingsStore.getState().updateSettings(values)`. Si falla el guardado,
mantén el borrador disponible para reintentarlo. Tanto `mode` controlado como
`appearance` están disponibles en el paquete publicado Prism 0.4.13.
[Implementación del proveedor](https://github.com/omnitron-dev/omni/blob/4b113978b5f41a7a4702823cfa313930923439ee/packages/prism/src/core/provider.tsx)

### Prevención del destello del tema incorrecto (SSR) {#flash-of-wrong-theme-prevention-ssr}

El paquete publicado Prism 0.4.12 incluye tanto `PrismThemeScript` como
`modeStorageKey`.

Usa la misma configuración del proveedor en el diseño del servidor y en el árbol
del cliente. Renderiza `PrismThemeScript` antes del contenido visible. Utiliza
`InitColorSchemeScript` de MUI y el selector real del proveedor; no añadas un
arranque del sitio, un listener de almacenamiento ni una paleta CSS por separado.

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
selecciona la preferencia guardada antes de que React se cargue. Un valor
predeterminado explícito de `system` también emite un respaldo mediante CSS
media para un lector sin acceso a JavaScript o al almacenamiento. Las
preferencias explícitas de claro/oscuro y los modos forzados tienen prioridad. El
script acepta un `nonce` de CSP; cuando se renderice fuera de un proveedor,
pasa el `attribute` correspondiente.

En un renderizador recolector como Lumen, Prism también proporciona una regla de
lienzo de baja prioridad para el selector de clase o atributo de datos estándar.
Con un fondo de paleta literal, el navegador puede pintar el modo guardado antes
de que llegue el CSS externo. Un fondo expresado como variable CSS sigue
necesitando su definición. Permite el mismo nonce tanto en las políticas de
script como en las de estilo. Los estilos propios del sitio tienen prioridad.

Para verificar el primer pintado, elige Oscuro en un sistema que use Claro,
retrasa el CSS externo y recarga. Inspecciona el fondo del documento antes de
que se ejecute el primer módulo del cliente. Repite con las preferencias
invertidas y con Sistema seleccionado.

Para una paleta de aplicación, pasa
`themeOverrides={({ mode }) => ({ palette: ... })}`. La fábrica evalúa esa
función de retorno para **ambos** modos concretos, nunca para `system`. Mantén
la tipografía común y las definiciones de componentes independientes del modo de
esa función de retorno. Los estilos de los componentes usan `theme.vars` y
`theme.applyStyles()` para que su marcado inicial en servidor y cliente
permanezca estable.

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
`minimal`. Cada preajuste proporciona paletas emparejadas para modo claro y
oscuro. Su identidad visual no reemplaza el modo seleccionado. Elige un
preajuste y luego superpón `primaryColor`, `borderRadius` y `density`.

## Densidad {#density}

Tres niveles de densidad ajustan el espaciado + la tipografía + los tamaños de
los controles:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Las tablas, listas, formularios y diálogos responden automáticamente. Útil para
superficies de administración con alta densidad de información.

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
| `maxLine({ lines, lineHeight })` | Truncamiento multilínea con puntos suspensivos |
| `scrollbarStyles(theme, { autoHide: true })` | Barra de desplazamiento nativa con tema; se revela al pasar el cursor o enfocar en punteros finos |
| `hideScrollX` / `hideScrollY` | Contenedores con barra de desplazamiento oculta (objetos) |

(Los ayudantes independientes de barra de desplazamiento y puntos suspensivos
también se exportan por nombre: `customScrollbarMixin`, `hideScrollbarMixin`,
`textEllipsisMixin`, `multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

## Anulaciones de tema de componentes {#components-theme-overrides}

Pasa anulaciones sin procesar de componentes de MUI mediante la opción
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

Útil para hacer cumplir convenciones en todo el proyecto (por ejemplo, "todos
los botones son `contained`, sin mayúsculas").

## Exportación de variables CSS {#css-variables-export}

Para componentes y CSS alrededor de un proveedor de Prism, usa las variables
emitidas por MUI, como `var(--prism-palette-primary-main)`. Siguen el esquema de
color activo y el prefijo configurado sin otro generador de temas.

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

- **Colores hexadecimales fijos en los componentes.** Usa
  `theme.palette.X` / `sx={{ color: 'primary.main' }}` para que el modo oscuro y
  los cambios de tema funcionen.
- **`px` en todas partes.** Usa unidades de espaciado; `rem` relativo para la
  tipografía.
- **Múltiples `<ThemeProvider>` en el árbol.** Herencia confusa y hosts de
  snackbar duplicados.
- **`styled()` por componente para colores puntuales.** Prefiere `sx` para
  casos puntuales; `styled()` para patrones recurrentes.
- **Propietarios de modo en conflicto.** Elige el almacén de configuración, un
  componente padre controlado o la persistencia nativa del sitio web; no añadas
  listeners de almacenamiento o media por sitio.
- **Selectores de hermanos `:not(:first-of-type)` / `:nth-of-type` en
  `styleOverrides`.** MUI v9 abandonó el patrón heredado `of-type` en favor de
  clases de posición explícitas (`firstButton` / `middleButton` / `lastButton`
  en `ToggleButtonGroup`, y etiquetas similares en otros componentes agrupados).
  La forma `of-type` falla silenciosamente una vez que los consumidores añaden
  elementos contenedores o fragmentos; la posición de hijo
  (`:first-child` / `:last-child` / `:nth-child`) es el reemplazo de propósito
  general cuando no existe una clase de posición.
- **Envoltorios `forwardRef` en el código de componentes.** React 19 pasa `ref`
  a través de las props automáticamente: declara `ref?: Ref<HTMLElement>` en la
  interfaz de props y úsalo directamente. Sin `forwardRef` y sin necesidad de
  añadir `displayName`.

## Familias de iconos de aplicación {#application-icon-families}

`PrismIconProvider` de `@omnitron-dev/prism/icons` proporciona un conjunto
semántico de iconos a diseños, editores, gráficos y slots de MUI, incluidos los
portales. Su prop `icons` acepta un `PrismIconSet` parcial; los slots faltantes
conservan el icono del padre o el incluido en el paquete. Usa
`Record<PrismIconName, PrismIconComponent>` para una cobertura en tiempo de
compilación de cada slot, y `prismIconNames` para enumerarlos. Los componentes
proporcionados aceptan `SvgIconProps`, reenvían la referencia SVG y preservan la
semántica de accesibilidad de MUI.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

La aplicación proporciona y licencia sus propios recursos gráficos. El proveedor
no descarga iconos ni reemplaza el DOM renderizado. Los slots de MUI a nivel de
componente y las props explícitas de icono tienen prioridad; los proveedores
anidados heredan el conjunto exterior.

## Ver también {#see-also}

- [Catálogo de componentes](./components.md) — componentes estilizados mediante estos tokens
- [Diseños](./layouts.md) — `<DashboardLayout>` lee la densidad
- [Catálogo de hooks](./hooks-catalog.md) — `useSettingsStore`, hooks conscientes del tema
- [Documentación de tematización de MUI v9](https://mui.com/material-ui/customization/theming/) — base subyacente
