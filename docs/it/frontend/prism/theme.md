---
sidebar_position: 7
id: "it/frontend/prism/theme"
slug: "/it/docs/frontend/prism/theme"
title: "Tema"
description: "Palette, tipografia, ombre, modalità scura, preset."
locale: "it"
canonicalId: "frontend/prism/theme"
canonicalSha256: "26e2118fa2f44d9c"
---

# Tema {#theme}

Il tema di Prism è il tema di MUI v9 più estensioni (ombre personalizzate,
token di densità, preset di brand, override del colore primario a runtime). La
factory è `createPrismTheme` — costruisce un tema MUI completo a partire da
un piccolo insieme di opzioni di alto livello.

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

> La maggior parte delle applicazioni non chiama mai direttamente `createPrismTheme` —
> `<PrismProvider>` costruisce il tema dallo store delle impostazioni al posto vostro.
> Ricorrete alla factory quando avete bisogno di un tema al di fuori di React (SSR,
> Storybook, test). Per evitare di includere nel bundle ogni catalogo di
> `@mui/material/locale`, passate uno specifico oggetto `Localization` di MUI tramite
> `<PrismProvider muiLocale={enUS}>` (supportato sia su `@omnitron-dev/prism/core`
> che su `/core/ltr`, valore predefinito `enUS`) oppure chiamate
> `createPrismThemeWithLocale(locale, options)` da `@omnitron-dev/prism/theme`
> (`createPrismTheme({ locale })` basato su stringa mantiene l'intero registro delle
> localizzazioni).

## Palette {#palette}

`createPrismTheme` non accetta un oggetto `palette` MUI grezzo. Al contrario,
scegliete un `preset` e (facoltativamente) un `primaryColor`, e Prism costruisce
per voi l'intera palette — inclusi gli schemi di colori chiaro/scuro e le varianti
dei canali. Il risultante `theme.palette` è una palette MUI standard:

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

Per impostare il colore del brand, passate `primaryColor: '#7c4dff'` — Prism ne
deriva le tonalità chiare/scure e il testo a contrasto. Per una personalizzazione
più profonda, passate opzioni MUI grezze tramite l'opzione `overrides`
(`createPrismTheme({ overrides: { palette: { … } } })`).

### Token semantici di colore {#semantic-colour-tokens}

Evitate i codici esadecimali nel codice dell'applicazione — usate i token del tema:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Questo mantiene la modalità scura funzionante in automatico e consente di cambiare
veste grafica senza toccare il codice dei componenti.

### Superfici di stato leggibili {#readable-status-surfaces}

Gli alert standard e soft, i chip soft e le etichette soft condividono un'unica
politica di contrasto. Prism confronta le tonalità di colore semantiche rispetto
al loro riempimento traslucido composto sopra `background.paper`, selezionando una
tonalità con almeno un contrasto di 4.5:1 quando disponibile. Mantiene il token di
colore ed emette entrambe le regole dello schema, così i prefissi delle variabili
CSS personalizzate e il cambio dinamico chiaro/scuro continuano a funzionare. Ciò
copre anche `Alert` e `Chip` di MUI usati direttamente sotto `PrismProvider` o
`createPrismTheme`.

Le palette personalizzate possono usare i normali ruoli tonali di MUI oppure la
scala scura invertita di Prism. Quando nessuna delle tonalità fornite è leggibile,
o un colore può essere risolto solo dal browser, Prism usa `text.primary`. Le
etichette invertite usano la superficie bianca del tema e il testo grigio di
fallback. I colori risolti dal browser, gli sfondi padre personalizzati e gli
override `sx` dell'applicazione richiedono comunque verifiche di contrasto
nell'interfaccia finale; il calcolo presuppone un `background.paper` opaco sotto
il riempimento traslucido.

Il `color` di un alert ne sovrascrive l'aspetto; `severity` continua comunque a
selezionarne il significato e l'icona. Ad esempio, `<Alert severity="warning" color="error">`
usa la palette di errore con l'icona di avviso. Usate il testo oltre al colore
per spiegare lo stato.

## Tipografia {#typography}

Prism definisce tre famiglie di font (`typography.fontFamily` in
`@omnitron-dev/prism/theme`) e imposta `CreatePrismThemeOptions.fontSize`
come predefinito a **`16`** px (limitato nell'intervallo `12–20`):

- **`primary`** (testo principale e UI): `'"Nunito Sans Variable", "Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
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

Applicate tramite `<Typography>` o `sx`:

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## Spaziatura {#spacing}

`spacing: 8` significa `theme.spacing(N) === 8 × N` pixel. La sintassi
abbreviata di `sx` interpreta i numeri in unità di spaziatura:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Convenzione: usate l'unità di spaziatura (`p: 2`) e non i valori in pixel
(`p: '16px'`) — mantiene il ritmo coerente e regolabile.

## Forma e ombre {#shape--shadows}

Impostate il raggio base tramite l'opzione `borderRadius` (un numero in px) —
`createPrismTheme({ borderRadius: 8 })`. Viene esposto come `theme.shape.borderRadius`
sul tema MUI risultante. Le ombre usano la tupla standard MUI `shadows` a 25 livelli
generata da `createShadows(primaryColor?, opacityMultiplier?)` (più `darkShadow` per
le superfici scure; `PrismTheme` **non** allega un oggetto `customShadows`):

```typescript
// shadows[0..24] generated by createShadows():
// shadows[0] = 'none'
// shadows[1] = '0px 1px 2px 0px rgba(0, 0, 0, 0.05)'
// shadows[2] = '0px 1px 3px 0px rgba(0, 0, 0, 0.1), 0px 1px 2px -1px rgba(0, 0, 0, 0.1)'
```

Usate `<Paper elevation={N}>` o `sx={{ boxShadow: 2 }}` per scegliere un livello da
`theme.shadows`. `@omnitron-dev/prism/theme` esporta anche helper per colori e mixin
tra cui `generateColorScale`, `invertColorScale`, `getContrastRatio`,
`getContrastText`, `lighten`, `darken`, `mix`, `hexToRgbChannel`, `cssVarRgba`,
`PRESET_INHERENT_MODE`, `PRESET_DISPLAY_NAMES`, `getPresetDisplayName`,
`syntaxHighlightStyles` e i keyframe di animazione (`spinKeyframes`,
`pulseKeyframes`, `shimmerKeyframes`, `fadeInKeyframes`, `slideUpKeyframes`).

## Modalità scura {#dark-mode}

Prism compila entrambi gli schemi di colore MUI. Un componente usa le variabili CSS
per i colori e `theme.applyStyles('dark', styles)` per le regole specifiche dello
schema; non dovrebbe scegliere gli stili renderizzati tramite `theme.palette.mode`.

`PrismProvider` supporta tre modelli espliciti di gestione:

| Proprietario | Configurazione del provider | Aggiornamento della preferenza |
| --- | --- | --- |
| Impostazioni dell'applicazione | Nessuna prop di modalità | `usePrismContext().setMode()` o lo store delle impostazioni |
| Componente padre | `mode` e `onModeChange` | Il padre aggiorna la prop controllata |
| Preferenza del sito web | `modeStorageKey` e opzionale `defaultMode` | `usePrismContext().setMode()`; MUI nativo la rende persistente e la sincronizza |

Non combinate `mode` con `modeStorageKey`. La selezione controllata non scrive mai
nello store globale delle impostazioni di Prism. La preferenza è `light`, `dark` o
`system`; `theme.palette.mode` è la palette risolta. `toggleMode()` seleziona la
palette risolta opposta, mentre `setMode('system')` ripristina il rilevamento dal
sistema operativo.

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

`PrismProvider` accetta una prop `appearance` per i form in cui un utente vuole
vedere una modifica di colore, contrasto, preset o dimensione del font prima di
scegliere **Salva**. Mantenete la bozza nel form. Passate solo i campi di cui
mostrare l'anteprima e passate `mode` separatamente quando mostrate l'anteprima
della modalità chiara o scura. **Annulla** cancella la bozza e ripristina l'aspetto
salvato. Anche ricaricare la pagina scarta la bozza.

Per salvare una preferenza remota, attendete che il server accetti la bozza, quindi
applicate i valori confermati con `useSettingsStore.getState().updateSettings(values)`.
Se il salvataggio fallisce, mantenete la bozza disponibile per riprovare.
[Implementazione del provider](https://github.com/omnitron-dev/omni/blob/v0.4.45/packages/prism/src/core/provider-root.tsx)

### Provider LTR fisso senza bundle RTL (`@omnitron-dev/prism/core/ltr`) {#fixed-ltr-provider}

Le applicazioni left-to-right che non necessitano del ribaltamento RTL a runtime
possono importare `PrismProvider`, `PrismThemeScript`, `PrismThemeScriptContext`,
`createPrismSsrThemeScope`, `PrismContext` e `usePrismContext` da
`@omnitron-dev/prism/core/ltr` invece che da `@omnitron-dev/prism/core`. L'entry
point LTR condivide la stessa cache Emotion, le palette, la baseline e la
localizzazione senza importare `stylis-plugin-rtl`:

- `features.rtl` è forzato a `false` e `theme.direction` rimane `'ltr'`.
- `defaultSettings.direction` viene ignorato e `setDirection()` diventa una no-op,
  lasciando intatta qualsiasi preferenza RTL salvata in precedenza nello storage
  anziché sovrascriverla.
- Importate `@omnitron-dev/prism/core/ltr` in modo coerente negli entry point server
  e client; importare l'entry completo `@omnitron-dev/prism/core` in qualsiasi punto
  dello stesso bundle reinserisce `stylis-plugin-rtl`.

### Prevenzione del flash del tema errato (SSR) {#flash-of-wrong-theme-prevention-ssr}

Usate la stessa configurazione di `PrismProvider` (`modeStorageKey` e `defaultMode`)
nel layout server e nell'albero client, e renderizzate `PrismThemeScript` prima del
contenuto visibile. Utilizza `InitColorSchemeScript` di MUI e il selettore effettivo
del provider; non aggiungete un bootstrap separato del sito, un listener di storage
o una palette CSS.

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

Entrambe le palette sono presenti nell'HTML statico. Il piccolo script iniziale
seleziona la preferenza salvata prima del caricamento di React. Un valore predefinito
esplicito `system` emette anche un fallback tramite media query CSS per i client
privi di JavaScript o accesso allo storage. Le preferenze esplicite chiaro/scuro e
le modalità forzate hanno la precedenza. Lo script accetta un `nonce` CSP; quando
viene renderizzato al di fuori di un provider, passate l'`attribute` corrispondente.

In un renderer con raccolta degli stili come Lumen, Prism fornisce anche una regola
canvas a bassa priorità per il selettore standard di classe o attributo dati. Con
uno sfondo di palette letterale il browser può disegnare la modalità salvata prima
che arrivi il CSS esterno. Uno sfondo espresso come variabile CSS necessita comunque
della propria definizione. Consentite lo stesso nonce sia nella policy degli script
che in quella degli stili. Gli stili propri del sito hanno la precedenza.

Per verificare il primo rendering, scegliete Scuro su un sistema che usa Chiaro,
ritardate il CSS esterno e ricaricate. Ispezionate lo sfondo del documento prima che
venga eseguito il primo modulo client. Ripetete con le preferenze invertite e con
Sistema selezionato.

Per una palette applicativa, passate `themeOverrides={({ mode }) => ({ palette: ... })}`.
La factory valuta tale callback per **entrambe** le modalità concrete, mai per `system`.
Mantenete la tipografia comune e le definizioni dei componenti indipendenti dalla
modalità di tale callback. Gli stili dei componenti usano `theme.vars` e
`theme.applyStyles()` affinché il markup iniziale su server e client resti stabile.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Preset {#presets}

Palette pre-configurate per estetiche comuni. Selezionatene una per nome tramite
l'opzione `preset`:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Preset disponibili (`PRESET_NAMES`): `default-light`, `default-dark`,
`luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`,
`minimal`. Ogni preset fornisce palette chiare e scure abbinate. La sua identità
visiva non sostituisce la modalità selezionata. Scegliete un preset, quindi
sovrapponete `primaryColor`, `borderRadius` e `density`.

## Densità {#density}

Tre densità regolano spaziatura + tipografia + dimensioni dei controlli:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Tabelle, liste, form e finestre di dialogo rispondono automaticamente. Utile per
interfacce di amministrazione ad alta densità informativa.

## Mixin {#mixins}

Helper di stile riutilizzabili (la maggior parte sono funzioni che restituiscono
un `CSSObject` da espandere con spread in `sx`):

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

Mixin integrati (chiavi sull'oggetto `mixins`):

| Mixin | Effetto |
| ----- | ------- |
| `textGradient(direction, ...colors)` | Riempimento del testo con gradiente |
| `bgGradient({ direction, colors, ... })` | Sfondo con gradiente lineare |
| `bgBlur({ blur, color })` | Sfocatura dello sfondo |
| `borderGradient({ color, borderWidth, borderRadius })` | Bordo con gradiente |
| `maxLine({ lines, lineHeight })` | Troncamento su più righe con ellissi |
| `scrollbarStyles(theme, { autoHide: true })` | Barra di scorrimento nativa tematizzata; visibile su hover/focus con puntatori di precisione |
| `hideScrollX` / `hideScrollY` | Contenitori con barra di scorrimento nascosta (oggetti) |

(Sono inoltre esportati per nome helper standalone per scrollbar/ellissi:
`customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`,
`multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

Per controlli compatti con icona in cui un contorno circolare di focus da tastiera
debba incorniciare l'icona interna anziché un'area cliccabile ampia, applicate
tramite spread `iconFocusRingProps(options?: IconFocusRingOptions)` da
`@omnitron-dev/prism/theme` (o dalla root del pacchetto) sul pulsante o link
focalizzabile e contrassegnate il wrapper quadrato dell'icona con
`data-prism-focus-icon` (o un `iconSelector` personalizzato):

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

`iconFocusRingProps` restituisce `{ sx, onPointerDownCapture, onKeyDownCapture, onBlurCapture }`.
Sposta il contorno circolare `:focus-visible` / `.Mui-focusVisible` sull'icona
discendente corrispondente tramite `&:has(...)`, si adatta a `Highlight` sotto
`forced-colors: active`, sopprime l'anello quando un puntatore fa clic su un
controllo già focalizzato da tastiera e degrada in modo controllato quando `:has()`
o il selettore dell'icona è assente.

## Override del tema dei componenti {#components-theme-overrides}

Passate gli override grezzi dei componenti MUI tramite l'opzione `overrides`:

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

Utile per applicare convenzioni valide per tutto il progetto (ad es., "tutti i
pulsanti sono contained, niente maiuscole").

## Esportazione delle variabili CSS {#css-variables-export}

Per i componenti e il CSS intorno a un provider Prism, usa le variabili emesse da
MUI, come `var(--prism-palette-primary-main)`. Queste seguono la combinazione di
colori attiva e il prefisso configurato senza bisogno di un altro generatore di temi.

`generateCssVariables(theme, config)` proietta una singola palette risolta in un
dizionario di variabili separato per i consumer non-MUI:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

Il risultato è un oggetto, non una stringa di foglio di stile. Nel browser questa API
installa la proiezione anche nel documento. Non fornisce schemi SSR accoppiati né
sostituisce `PrismThemeScript`; non eseguirla come secondo gestore della modalità
accanto al provider.

## Anti-pattern {#anti-patterns}

- **Colori esadecimali hard-coded nei componenti.** Usa
  `theme.palette.X` / `sx={{ color: 'primary.main' }}` in modo che la modalità
  scura e il cambio tema funzionino.
- **`px` ovunque.** Usa unità di spaziatura; `rem` relativi per la
  tipografia.
- **Più `<ThemeProvider>` nell'albero.** Ereditarietà confusa e regole
  `CssBaseline` duplicate.
- **`styled()` per singolo componente per colori una tantum.** Preferisci `sx`
  per i casi isolati; `styled()` per pattern ricorrenti.
- **Gestori di modalità in competizione.** Scegli lo store delle impostazioni, un
  genitore controllato o la persistenza nativa del sito web; non aggiungere listener
  storage/media specifici del sito.
- **Selettori di fratelli `:not(:first-of-type)` / `:nth-of-type` in
  `styleOverrides`.** MUI v9 ha abbandonato il pattern legacy of-type a favore di
  classi di posizione esplicite (`firstButton` / `middleButton` / `lastButton` su
  `ToggleButtonGroup`, tag simili su altri componenti raggruppati). La forma
  of-type fallisce silenziosamente non appena i consumer aggiungono elementi wrapper
  o frammenti; la posizione rispetto al genitore (`:first-child` / `:last-child` /
  `:nth-child`) è il sostituto generico quando non esiste alcuna classe di posizione.
- **Wrapper `forwardRef` nel codice dei componenti.** React 19 propaga
  automaticamente `ref` tramite le props — dichiara `ref?: Ref<HTMLElement>`
  sull'interfaccia delle props e usalo direttamente. Niente `forwardRef`, nessuna
  impostazione aggiuntiva di `displayName`.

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
| `omnitronTheme({ mode })` | Callback `PrismProvider.themeOverrides` che restituisce override MUI light/dark accoppiati e variabili CSS `--omni-*` |
| `omnitronTokens` / `omnitronCssVariables(mode)` | Token grezzi di colore, font e raggio e mappa delle variabili CSS (`OmnitronColorMode`: `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | Marchio SVG accessibile che supporta `state: 'idle' \| 'loading' \| 'success' \| 'error'` (mettendo in pausa le animazioni fuori schermo o con `prefers-reduced-motion`) e lockup del brand abbinato |
| `OmnitronSplash` | Splash di caricamento a tutta superficie costruito attorno a `OmnitronMark` |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Geometria grezza dei tracciati SVG e markup SVG statico per favicon o shell SSR |

## Primitive UI curate — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui` è il punto di ingresso leggero per MUI v9 di Prism (118
export) per i consumer che desiderano primitive tematizzate senza includere bundle di
componenti pesanti: esporta `PrismThemeProvider`, `useTheme`, `useMediaQuery`,
`PrismIconProvider`, `selectPrismIcons`, `multilineChipSx` (helper opt-in per andare
a capo su etichette di chip lunghe e senza spazi mantenendo non compressi
icona/avatar/controllo di eliminazione e `minHeight` sensibile alla densità; mantieni
`minWidth: 0` sul genitore), `Scrollbar`, superfici/input core di MUI (`Box`, `Stack`,
`Paper`, `Button`, `IconButton`, `Typography`, `Dialog`, `Menu`, `Tooltip`, …) e
input di data/ora localizzati (`PrismDatePicker`, `PrismTimePicker`,
`PrismDateTimePicker`, `datePickerEnUS`, `datePickerRuRU`).

## Famiglie di icone applicative {#application-icon-families}

`PrismIconProvider` da `@omnitron-dev/prism/icons` fornisce un set di icone semantiche
a layout, editor, grafi e slot MUI, inclusi i portali (`@omnitron-dev/prism/icons`
esporta anche `createPrismIcon`, `DuotoneIcon`, `selectPrismIcons`,
`ThemeModeIcon`, `ThemePickerIcon` [slot `themePicker` per i launcher del menu
aspetto, distinto dalle opzioni di modalità], `CameraIcon` [slot `camera`] e oltre
45 icone semantiche con nome come `AddIcon`, `SearchIcon` e `PanelCollapseIcon`).
La sua prop `icons` accetta un `PrismIconSet` parziale e risolve gli override in modo
lazy per ogni slot renderizzato (validando componenti React, wrapper `forwardRef`,
`memo` e `lazy` senza invocare i loader durante l'SSR); gli slot mancanti mantengono
l'icona del genitore o quella inclusa nel bundle. Usa `selectPrismIcons(profile, names)`
per selezionare un sottoinsieme validato di slot di icone per il bundling selettivo per
pagina (lancia `TypeError` su slot sconosciuti o componenti non validi),
`Record<PrismIconName, PrismIconComponent>` per la copertura a compile-time di ogni
slot e `prismIconNames` per enumerarli. I componenti forniti accettano `SvgIconProps`,
inoltrano il ref SVG e preservano la semantica di accessibilità MUI.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

L'applicazione fornisce e concede in licenza le proprie risorse grafiche. Il provider
non scarica icone né sostituisce il DOM renderizzato. Gli slot MUI a livello di
componente e le prop esplicite delle icone hanno la precedenza; i provider annidati
ereditano il set esterno.

## Vedi anche {#see-also}

- [Catalogo dei componenti](./components.md) — componenti tematizzati tramite questi token
- [Layout](./layouts.md) — `<DashboardLayout>` legge la densità
- [Catalogo degli hook](./hooks-catalog.md) — `useSettingsStore`, hook sensibili al tema
- [Documentazione sul theming di MUI v9](https://mui.com/material-ui/customization/theming/) — base sottostante
