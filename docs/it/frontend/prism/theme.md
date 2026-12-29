---
sidebar_position: 7
id: "it/frontend/prism/theme"
slug: "/it/docs/frontend/prism/theme"
title: "Tema"
description: "Palette, tipografia, ombre, modalità scura, preset."
locale: "it"
canonicalId: "frontend/prism/theme"
canonicalSha256: "3c4a18414827e790"
---

# Tema {#theme}

Il tema di Prism è il tema di MUI v9 con estensioni (ombre personalizzate, token di densità, preset di brand, override del colore primario a runtime). La factory è `createPrismTheme`: costruisce un tema MUI completo a partire da un piccolo insieme di opzioni di alto livello.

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

> La maggior parte delle app non chiama mai direttamente `createPrismTheme`: `<PrismProvider>` costruisce il tema per te a partire dallo store delle impostazioni. Usa la factory quando ti serve un tema al di fuori di React (SSR, Storybook, test).

## Palette {#palette}

`createPrismTheme` non accetta un oggetto `palette` MUI grezzo. Al suo posto scegli un `preset` e (opzionalmente) un `primaryColor`, e Prism costruisce per te l'intera palette — inclusi gli schemi di colore chiaro/scuro e le varianti channel. Il `theme.palette` risultante è una palette MUI standard:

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

Per impostare il colore del brand, passa `primaryColor: '#7c4dff'` — Prism ricava le tonalità chiare/scure e il testo a contrasto. Per una personalizzazione più approfondita, passa direttamente le opzioni MUI grezze tramite l'opzione `overrides` (`createPrismTheme({ overrides: { palette: { … } } })`).

### Token semantici di colore {#semantic-colour-tokens}

Evita i codici esadecimali nel codice dell'applicazione — usa i token del tema:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Questo mantiene automaticamente funzionante la modalità scura e ti consente di cambiare veste grafica senza toccare il codice dei componenti.

### Superfici di stato leggibili {#readable-status-surfaces}

Gli alert standard e soft, i chip soft e le label soft condividono un'unica politica di contrasto. Prism confronta le tonalità di colore semantiche con il rispettivo riempimento traslucido composto su `background.paper`, selezionando una tonalità con un contrasto di almeno 4.5:1 quando disponibile. Preserva il token di colore ed emette entrambe le regole di schema, così i prefissi personalizzati delle variabili CSS e il passaggio live tra chiaro e scuro continuano a funzionare. Questo copre anche `Alert` e `Chip` di MUI usati direttamente sotto `PrismProvider` o `createPrismTheme`.

Le palette personalizzate possono usare i normali ruoli tonali di MUI oppure la scala scura invertita di Prism. Quando nessuna delle tonalità fornite è leggibile, oppure un colore può essere risolto solo dal browser, Prism usa `text.primary`. Le label invertite utilizzano la superficie bianca del tema e il fallback di testo grigio. I colori risolti dal browser, gli sfondi padre personalizzati e gli override `sx` dell'applicazione richiedono comunque verifiche di contrasto nella UI finale; il calcolo presuppone un `background.paper` opaco sotto il riempimento traslucido.

La prop `color` di un alert ne sovrascrive l'aspetto; `severity` continua comunque a selezionarne il significato e l'icona. Ad esempio, `<Alert severity="warning" color="error">` usa la palette di errore con l'icona di avviso. Usa sia il testo sia il colore per spiegare lo stato.

## Tipografia {#typography}

Prism definisce tre famiglie di font (`typography.fontFamily` in `@omnitron-dev/prism/theme`) e imposta il valore predefinito di `CreatePrismThemeOptions.fontSize` a **`16`** px (limitato nell'intervallo `12–20`):

- **`primary`** (corpo e UI): `'"Nunito Sans Variable", "Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`secondary`** (titoli `h1`–`h6`): `'"Exo 2", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`mono`** (codice e dati tabellari): `'"JetBrains Mono", "Fira Code", Consolas, Monaco, monospace'`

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

Applicala tramite `<Typography>` o `sx`:

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## Spaziatura {#spacing}

`spacing: 8` significa `theme.spacing(N) === 8 × N` pixel. La sintassi abbreviata di `sx` interpreta i numeri come unità di spaziatura:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Convenzione: usa l'unità di spaziatura (`p: 2`) e non i valori in pixel (`p: '16px'`) — mantiene il ritmo coerente e regolabile.

## Forma e ombre {#shape--shadows}

Imposta il raggio base tramite l'opzione `borderRadius` (un numero in px) — `createPrismTheme({ borderRadius: 8 })`. Viene esposto come `theme.shape.borderRadius` sul tema MUI risultante. Le ombre usano la tupla standard MUI a 25 livelli `shadows` generata da `createShadows(primaryColor?, opacityMultiplier?)` (oltre a `darkShadow` per le superfici scure; `PrismTheme` **non** allega un oggetto `customShadows`):

```typescript
// shadows[0..24] generated by createShadows():
// shadows[0] = 'none'
// shadows[1] = '0px 1px 2px 0px rgba(0, 0, 0, 0.05)'
// shadows[2] = '0px 1px 3px 0px rgba(0, 0, 0, 0.1), 0px 1px 2px -1px rgba(0, 0, 0, 0.1)'
```

Usa `<Paper elevation={N}>` o `sx={{ boxShadow: 2 }}` per selezionare un livello da `theme.shadows`. `@omnitron-dev/prism/theme` esporta inoltre helper per colori e mixin, tra cui `generateColorScale`, `invertColorScale`, `getContrastRatio`, `getContrastText`, `lighten`, `darken`, `mix`, `hexToRgbChannel`, `cssVarRgba`, `PRESET_INHERENT_MODE`, `PRESET_DISPLAY_NAMES`, `getPresetDisplayName`, `syntaxHighlightStyles` e i keyframe per le animazioni (`spinKeyframes`, `pulseKeyframes`, `shimmerKeyframes`, `fadeInKeyframes`, `slideUpKeyframes`).

## Modalità scura {#dark-mode}

Prism compila entrambi gli schemi di colore MUI. Un componente usa variabili CSS per i colori e `theme.applyStyles('dark', styles)` per le regole specifiche dello schema; non dovrebbe scegliere gli stili renderizzati tramite `theme.palette.mode`.

`PrismProvider` supporta tre modelli espliciti di gestione della modalità:

| Gestore | Configurazione del provider | Aggiornamento della preferenza |
| --- | --- | --- |
| Impostazioni dell'applicazione | Nessuna prop `mode` | `usePrismContext().setMode()` o lo store delle impostazioni |
| Componente padre | `mode` e `onModeChange` | Il padre aggiorna la prop controllata |
| Preferenza del sito web | `modeStorageKey` e `defaultMode` opzionale | `usePrismContext().setMode()`; MUI nativo la rende persistente e la sincronizza |

Non combinare `mode` con `modeStorageKey`. La selezione controllata non scrive mai nello store globale delle impostazioni di Prism. La preferenza è `light`, `dark` o `system`; `theme.palette.mode` è la palette risolta. `toggleMode()` seleziona la palette risolta opposta, mentre `setMode('system')` ripristina il tracciamento del sistema operativo.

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

### Anteprima di una modifica prima del salvataggio {#preview-before-saving}

`PrismProvider` accetta una prop `appearance` per i form in cui si vuole visualizzare una modifica a colore, contrasto, preset o dimensione del font prima di scegliere **Save**. Mantieni la bozza nel form. Passa solo i campi in anteprima e passa `mode` separatamente quando visualizzi l'anteprima della modalità chiara o scura. **Cancel** cancella la bozza e ripristina l'aspetto salvato. Anche ricaricare la pagina scarta la bozza.

Per salvare una preferenza remota, attendi che il server accetti la bozza, quindi applica i valori confermati con `useSettingsStore.getState().updateSettings(values)`. Se il salvataggio fallisce, mantieni la bozza disponibile per un nuovo tentativo. [Implementazione del provider](https://github.com/omnitron-dev/omni/blob/v0.4.43/packages/prism/src/core/provider-root.tsx)

### Provider LTR fisso senza bundle RTL (`@omnitron-dev/prism/core/ltr`) {#fixed-ltr-provider}

Le applicazioni da sinistra a destra che non necessitano dell'inversione RTL a runtime possono importare `PrismProvider`, `PrismThemeScript`, `PrismThemeScriptContext`, `createPrismSsrThemeScope`, `PrismContext` e `usePrismContext` da `@omnitron-dev/prism/core/ltr` anziché da `@omnitron-dev/prism/core`. L'entry point LTR condivide la stessa cache Emotion, le palette, la baseline e la localizzazione senza importare `stylis-plugin-rtl`:

- `features.rtl` è forzato a `false` e `theme.direction` rimane `'ltr'`.
- `defaultSettings.direction` viene ignorato e `setDirection()` diventa una no-op, lasciando intatta nello storage qualsiasi preferenza RTL salvata in precedenza invece di sovrascriverla.
- Importa `@omnitron-dev/prism/core/ltr` in modo coerente negli entry point server e client; importare l'entry point completo `@omnitron-dev/prism/core` in qualsiasi punto dello stesso bundle reintroduce `stylis-plugin-rtl`.

### Prevenzione del flash del tema errato (SSR) {#flash-of-wrong-theme-prevention-ssr}

Usa la stessa configurazione di `PrismProvider` (`modeStorageKey` e `defaultMode`) nel layout server e nell'albero client, e renderizza `PrismThemeScript` prima del contenuto visibile. Utilizza `InitColorSchemeScript` di MUI e il selettore effettivo del provider; non aggiungere un bootstrap separato per il sito, un listener sullo storage o una palette CSS.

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

Entrambe le palette sono presenti nell'HTML statico. Il piccolo script iniziale seleziona la preferenza salvata prima del caricamento di React. Un valore predefinito esplicito `system` emette anche un fallback CSS media per chi legge senza JavaScript o senza accesso allo storage. Le preferenze esplicite chiaro/scuro e le modalità forzate hanno la precedenza. Lo script accetta un `nonce` CSP; quando viene renderizzato al di fuori di un provider, passa l'`attribute` corrispondente.

In un renderer con raccolta degli stili come Lumen, Prism fornisce anche una regola canvas a bassa priorità per il selettore standard di classe o attributo data. Con uno sfondo della palette espresso come valore letterale, il browser può disegnare la modalità salvata prima dell'arrivo del CSS esterno. Uno sfondo espresso come variabile CSS necessita comunque della propria definizione. Consenti lo stesso nonce sia nelle policy per gli script sia in quelle per gli stili. Gli stili propri del sito hanno la precedenza.

Per verificare il first paint, scegli Dark su un sistema che usa Light, ritarda il CSS esterno e ricarica. Ispeziona lo sfondo del documento prima che venga eseguito il primo modulo client. Ripeti con le preferenze invertite e con System selezionato.

Per una palette applicativa, passa `themeOverrides={({ mode }) => ({ palette: ... })}`. La factory valuta tale callback per **entrambe** le modalità concrete, mai per `system`. Mantieni la tipografia comune e le definizioni dei componenti indipendenti dalla modalità di quella callback. Gli stili dei componenti usano `theme.vars` e `theme.applyStyles()` così che il markup iniziale su server e client rimanga stabile.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Preset {#presets}

Palette preconfigurate per stili visivi comuni. Selezionane una per nome tramite l'opzione `preset`:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Preset disponibili (`PRESET_NAMES`): `default-light`, `default-dark`, `luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`, `minimal`. Ogni preset fornisce palette accoppiate per modalità chiara e scura. La sua identità visiva non sostituisce la modalità selezionata. Scegli un preset, poi sovrapponi `primaryColor`, `borderRadius` e `density`.

## Densità {#density}

Tre livelli di densità regolano spaziatura, tipografia e dimensioni dei controlli:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Tabelle, liste, form e dialog si adattano automaticamente. Utile per interfacce di amministrazione ad alta densità informativa.

## Mixin {#mixins}

Helper di stile riutilizzabili (la maggior parte sono funzioni che restituiscono un `CSSObject` da espandere in `sx`):

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

Mixin integrati (chiavi sull'oggetto `mixins`):

| Mixin | Effetto |
| ----- | ------ |
| `textGradient(direction, ...colors)` | Riempimento del testo con gradiente |
| `bgGradient({ direction, colors, ... })` | Sfondo con gradiente lineare |
| `bgBlur({ blur, color })` | Sfocatura dello sfondo (backdrop blur) |
| `borderGradient({ color, borderWidth, borderRadius })` | Bordo con gradiente |
| `maxLine({ lines, lineHeight })` | Troncamento su più righe con puntini di sospensione |
| `scrollbarStyles(theme, { autoHide: true })` | Scrollbar nativa a tema; visibile su hover/focus con puntatori di precisione |
| `hideScrollX` / `hideScrollY` | Contenitori con scrollbar nascosta (oggetti) |

(Sono esportati per nome anche helper autonomi per scrollbar ed ellissi: `customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`, `multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

Per i controlli compatti con icona in cui un contorno circolare di focus da tastiera deve incorniciare l'icona interna anziché un'area cliccabile ampia, applica tramite spread `iconFocusRingProps(options?: IconFocusRingOptions)` da `@omnitron-dev/prism/theme` (o dalla root del pacchetto) sul pulsante o link focalizzabile e contrassegna il wrapper quadrato dell'icona con `data-prism-focus-icon` (o con un `iconSelector` personalizzato):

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

`iconFocusRingProps` restituisce `{ sx, onPointerDownCapture, onKeyDownCapture, onBlurCapture }`. Sposta il contorno circolare `:focus-visible` / `.Mui-focusVisible` sull'icona discendente corrispondente tramite `&:has(...)`, si adatta a `Highlight` sotto `forced-colors: active`, sopprime l'anello quando un puntatore fa clic su un controllo già focalizzato da tastiera e degrada in modo elegante quando `:has()` o il selettore dell'icona non sono presenti.

## Override del tema dei componenti {#components-theme-overrides}

Passa override grezzi dei componenti MUI tramite l'opzione `overrides`:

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

Utile per imporre convenzioni valide per l'intero progetto (ad es. «tutti i pulsanti sono contained, niente tutto maiuscolo»).

## Esportazione delle variabili CSS {#css-variables-export}

Per i componenti e il CSS attorno a un provider Prism, usa le variabili emesse da MUI, come `var(--prism-palette-primary-main)`. Seguono lo schema di colori attivo e il prefisso configurato senza un ulteriore generatore di temi.

`generateCssVariables(theme, config)` proietta una singola palette risolta in un dizionario di variabili separato per i consumer non MUI:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

Il risultato è un oggetto, non una stringa di foglio di stile. In un browser questa API installa inoltre la proiezione nel documento. Non fornisce schemi SSR accoppiati né sostituisce `PrismThemeScript`; non eseguirla come secondo gestore della modalità accanto al provider.

## Anti-pattern {#anti-patterns}

- **Colori esadecimali hard-coded nei componenti.** Usa
  `theme.palette.X` / `sx={{ color: 'primary.main' }}` affinché la modalità
  scura e il cambio tema funzionino correttamente.
- **`px` ovunque.** Usa le unità di spaziatura; `rem` relativi per la
  tipografia.
- **Più `<ThemeProvider>` nell'albero.** Comportano un'ereditarietà
  confusa e regole `CssBaseline` duplicate.
- **`styled()` per singolo componente per colori una tantum.** Preferisci `sx`
  per i casi isolati; `styled()` per i pattern ricorrenti.
- **Gestori concorrenti della modalità.** Scegli lo store delle impostazioni, un genitore
  controllato oppure la persistenza nativa del sito web; non aggiungere listener storage/media per singolo sito.
- **Selettori di fratelli `:not(:first-of-type)` / `:nth-of-type`
  in `styleOverrides`.** MUI v9 ha abbandonato il vecchio pattern
  of-type a favore di classi di posizione esplicite
  (`firstButton` / `middleButton` / `lastButton` su
  `ToggleButtonGroup`, tag simili su altri componenti
  raggruppati). La forma of-type fallisce silenziosamente non appena
  i consumer aggiungono elementi wrapper o frammenti; la posizione rispetto al genitore
  (`:first-child` / `:last-child` / `:nth-child`) è il
  sostituto generico quando non esiste alcuna classe di posizione.
- **Wrapper `forwardRef` nel codice dei componenti.** React 19
  propaga automaticamente `ref` tramite le props: dichiara
  `ref?: Ref<HTMLElement>` sull'interfaccia delle props e usala
  direttamente. Niente `forwardRef`, né gestione successiva di `displayName`.

## Identità condivisa di Omnitron — `@omnitron-dev/prism/identity` {#omnitron-identity}

Sia Omnitron Console sia questo sito di documentazione condividono i token della palette,
gli override del tema MUI e il marchio vettoriale tramite `@omnitron-dev/prism/identity`:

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

| Export | Scopo |
| --- | --- |
| `omnitronTheme({ mode })` | Callback di `PrismProvider.themeOverrides` che restituisce override MUI appaiati chiaro/scuro e variabili CSS `--omni-*` |
| `omnitronTokens` / `omnitronCssVariables(mode)` | Token grezzi di colore, font e raggio e mappa delle variabili CSS (`OmnitronColorMode`: `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | Marchio SVG accessibile che supporta `state: 'idle' \| 'loading' \| 'success' \| 'error'` (mettendo in pausa le animazioni fuori schermo o con `prefers-reduced-motion`) e lockup del brand abbinato |
| `OmnitronSplash` | Schermata di caricamento a tutta superficie costruita attorno a `OmnitronMark` |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Geometria grezza dei tracciati SVG e markup SVG statico per favicon o shell SSR |

## Primitive UI selezionate — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui` è l'entry point leggero di Prism per MUI v9 (116
export) destinato ai consumer che desiderano primitive tematizzate senza includere
bundle di componenti pesanti: esporta `PrismThemeProvider`, `useTheme`, `useMediaQuery`,
`PrismIconProvider`, `Scrollbar`, superfici/input MUI di base (`Box`, `Stack`,
`Paper`, `Button`, `IconButton`, `Typography`, `Dialog`, `Menu`, `Tooltip`, …)
e input data/ora localizzati (`PrismDatePicker`, `PrismTimePicker`,
`PrismDateTimePicker`, `datePickerEnUS`, `datePickerRuRU`).

## Famiglie di icone dell'applicazione {#application-icon-families}

`PrismIconProvider` di `@omnitron-dev/prism/icons` fornisce un set semantico di icone
a layout, editor, grafi e slot MUI, inclusi i portali (`@omnitron-dev/prism/icons`
esporta inoltre `createPrismIcon`, `DuotoneIcon` e oltre 45 icone semantiche nominate come
`AddIcon`, `SearchIcon` e `PanelCollapseIcon`). La sua prop `icons`
accetta un `PrismIconSet` parziale; gli slot mancanti mantengono l'icona del genitore o quella inclusa nel pacchetto.
Usa `Record<PrismIconName, PrismIconComponent>` per ottenere la copertura a compile-time di ogni
slot e `prismIconNames` per enumerarli. I componenti forniti accettano
`SvgIconProps`, inoltrano la ref SVG e preservano la semantica di accessibilità di MUI.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

L'applicazione fornisce e gestisce le licenze delle proprie risorse grafiche. Il provider non scarica
icone né sostituisce il DOM renderizzato. Gli slot MUI a livello di componente e le prop esplicite delle icone
hanno la precedenza; i provider annidati ereditano il set esterno.

## Vedi anche {#see-also}

- [Catalogo dei componenti](./components.md) — componenti tematizzati tramite questi token
- [Layout](./layouts.md) — `<DashboardLayout>` legge la densità
- [Catalogo degli hook](./hooks-catalog.md) — `useSettingsStore`, hook sensibili al tema
- [Documentazione sulla tematizzazione di MUI v9](https://mui.com/material-ui/customization/theming/) — base sottostante
