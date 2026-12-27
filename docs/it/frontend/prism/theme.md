---
sidebar_position: 7
id: "it/frontend/prism/theme"
slug: "/it/docs/frontend/prism/theme"
title: "Tema"
description: "Palette, tipografia, ombre, modalità scura, preset."
locale: "it"
canonicalId: "frontend/prism/theme"
canonicalSha256: "0b0d9e12ae050b04"
---

# Tema {#theme}

Il tema di Prism è il tema di MUI v9 arricchito da estensioni (ombre personalizzate,
token di densità, preset di brand e override a runtime del colore primario). La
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

> La maggior parte delle app non chiama mai direttamente `createPrismTheme` — `<PrismProvider>`
> costruisce il tema per te dallo store delle impostazioni. Ricorri alla factory
> quando hai bisogno di un tema al di fuori di React (SSR, Storybook, test).

## Palette {#palette}

`createPrismTheme` non accetta un oggetto `palette` MUI grezzo. Al contrario,
scegli un `preset` e (opzionalmente) un `primaryColor`, e Prism costruisce l'intera
palette — inclusi gli schemi di colori chiaro/scuro e le varianti di canale —
al posto tuo. Il `theme.palette` risultante è una palette MUI standard:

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

Per impostare il colore del brand, passa `primaryColor: '#7c4dff'` — Prism ricava
automaticamente le tonalità chiare/scure e il testo a contrasto. Per una personalizzazione più approfondita, passa
opzioni MUI grezze tramite l'opzione `overrides`
(`createPrismTheme({ overrides: { palette: { … } } })`).

### Token semantici di colore {#semantic-colour-tokens}

Evita i codici esadecimali nel codice dell'app — usa i token del tema:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

In questo modo la modalità scura continua a funzionare automaticamente e puoi cambiare veste grafica
senza toccare il codice dei componenti.

### Superfici di stato leggibili {#readable-status-surfaces}

Gli alert standard e soft, i chip soft e le label soft condividono un'unica politica
di contrasto. Prism confronta le tonalità semantiche del colore con il relativo riempimento
traslucido composto sopra `background.paper`, selezionando una tonalità con almeno
un contrasto di 4.5:1 quando disponibile. Preserva il token del colore ed emette entrambe
le regole di schema, così i prefissi personalizzati delle variabili CSS e il passaggio dinamico chiaro/scuro
continuano a funzionare. Questo copre anche `Alert` e `Chip` di MUI usati direttamente sotto
`PrismProvider` o `createPrismTheme`.

Le palette personalizzate possono usare sia i normali ruoli tonali di MUI sia la scala
scura invertita di Prism. Quando nessuna delle tonalità fornite è leggibile, o un colore può
essere risolto solo dal browser, Prism usa `text.primary`. Le label invertite
utilizzano la superficie bianca del tema e il fallback di testo grigio. I colori risolti
dal browser, gli sfondi personalizzati dei genitori e gli override `sx` dell'applicazione richiedono comunque
controlli di contrasto nella UI finale; il calcolo presuppone un
`background.paper` opaco sotto il riempimento traslucido.

La prop `color` di un alert ne sovrascrive l'aspetto; `severity` continua a selezionarne il
significato e l'icona. Ad esempio, `<Alert severity="warning" color="error">`
usa la palette di errore con l'icona di avviso. Usa il testo oltre al colore
per spiegare lo stato.

## Tipografia {#typography}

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

Applica tramite `<Typography>` o `sx`:

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## Spaziatura {#spacing}

`spacing: 8` significa `theme.spacing(N) === 8 × N` pixel. La
sintassi abbreviata di `sx` interpreta i numeri in unità di spaziatura:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Convenzione: usa l'unità di spaziatura (`p: 2`) e non i valori in pixel
(`p: '16px'`) — mantiene il ritmo coerente e regolabile.

## Forma e ombre {#shape--shadows}

Imposta il raggio di base tramite l'opzione `borderRadius` (un numero in px) —
`createPrismTheme({ borderRadius: 8 })`. Viene esposto come `theme.shape.borderRadius`
sul tema MUI risultante. Le ombre vengono generate automaticamente:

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

Usa `<Paper elevation={N}>` per `shadows`; `boxShadow:
'customShadows.z4'` tramite `sx` per le varianti personalizzate.

## Modalità scura {#dark-mode}

Prism compila entrambi gli schemi di colori MUI. Un componente usa variabili CSS per i
colori e `theme.applyStyles('dark', styles)` per le regole specifiche dello schema;
non dovrebbe scegliere gli stili renderizzati tramite `theme.palette.mode`.

`PrismProvider` supporta tre modelli espliciti di gestione:

| Gestore | Configurazione del provider | Aggiornamento della preferenza |
| --- | --- | --- |
| Impostazioni dell'applicazione | Nessuna prop di modalità | `usePrismContext().setMode()` o lo store delle impostazioni |
| Componente genitore | `mode` e `onModeChange` | Il genitore aggiorna la prop controllata |
| Preferenza del sito web | `modeStorageKey` e `defaultMode` opzionale | `usePrismContext().setMode()`; MUI nativo la persiste e la sincronizza |

Non combinare `mode` con `modeStorageKey`. La selezione controllata non scrive mai
nello store globale delle impostazioni di Prism. La preferenza è `light`, `dark` o `system`;
`theme.palette.mode` è la palette risolta. `toggleMode()` sceglie la palette
risolta opposta, mentre `setMode('system')` ripristina il tracciamento del sistema operativo.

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

Prism 0.4.13 aggiunge una prop `appearance` a `PrismProvider`. Usala per un
form in cui un utente vuole vedere una modifica di colore, contrasto, preset o dimensione del carattere
prima di scegliere **Save**. Mantieni la bozza nel form. Passa solo i campi
in anteprima e passa `mode` separatamente quando visualizzi l'anteprima chiaro o scuro.
**Cancel** cancella la bozza e ripristina l'aspetto salvato. Anche il ricaricamento della
pagina scarta la bozza.

Per salvare una preferenza remota, attendi che il server accetti la bozza, quindi
applica i valori confermati con `useSettingsStore.getState().updateSettings(values)`.
Se il salvataggio fallisce, mantieni la bozza disponibile per un nuovo tentativo. Sia `mode` controllato che
`appearance` sono disponibili nel pacchetto Prism 0.4.13 pubblicato. [Implementazione del provider](https://github.com/omnitron-dev/omni/blob/4b113978b5f41a7a4702823cfa313930923439ee/packages/prism/src/core/provider.tsx)

### Prevenzione del flash del tema errato (SSR) {#flash-of-wrong-theme-prevention-ssr}

Il pacchetto Prism 0.4.12 pubblicato include sia `PrismThemeScript` sia
`modeStorageKey`.

Usa la stessa configurazione del provider nel layout server e nell'albero client.
Renderizza `PrismThemeScript` prima del contenuto visibile. Utilizza `InitColorSchemeScript` di
MUI e il selettore effettivo del provider; non aggiungere un bootstrap separato
del sito, un listener sullo storage o una palette CSS.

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

Entrambe le palette sono presenti nell'HTML statico. Il piccolo script iniziale seleziona
la preferenza salvata prima del caricamento di React. Un valore predefinito esplicito `system` emette anche
un fallback tramite media query CSS per un lettore senza JavaScript o senza accesso allo storage. Le preferenze esplicite
chiaro/scuro e le modalità forzate hanno la precedenza. Lo script accetta un
`nonce` CSP; quando viene renderizzato al di fuori di un provider, passa l'`attribute` corrispondente.

In un renderer che raccoglie gli stili come Lumen, Prism fornisce anche una regola canvas a bassa
priorità per il selettore standard di classe o attributo dati. Con uno sfondo di palette
letterale, il browser può disegnare la modalità salvata prima che arrivi il CSS esterno.
Uno sfondo espresso come variabile CSS necessita comunque della propria definizione.
Consenti lo stesso nonce sia nelle policy degli script sia in quelle degli stili. Gli stili
propri del sito hanno la precedenza.

Per verificare il primo paint, scegli Dark su un sistema che usa Light, ritarda il CSS esterno
e ricarica. Ispeziona lo sfondo del documento prima che venga eseguito il primo modulo client.
Ripeti con le preferenze invertite e con System selezionato.

Per una palette dell'applicazione, passa `themeOverrides={({ mode }) => ({ palette: ... })}`.
La factory valuta tale callback per **entrambe** le modalità concrete, mai per `system`.
Mantieni le definizioni comuni di tipografia e componenti indipendenti dalla modalità di tale
callback. Gli stili dei componenti usano `theme.vars` e `theme.applyStyles()` in modo che il markup iniziale
server e client rimanga stabile.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Preset {#presets}

Palette pre-tarate per estetiche comuni. Selezionane una per nome tramite l'opzione
`preset`:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Preset disponibili (`PRESET_NAMES`): `default-light`, `default-dark`,
`luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`,
`minimal`. Ogni preset fornisce palette chiare e scure abbinate. La sua identità visiva
non sostituisce la modalità selezionata. Scegli un preset, quindi sovrapponi
`primaryColor`, `borderRadius` e `density`.

## Densità {#density}

Tre livelli di densità regolano spaziatura + tipografia + dimensioni dei controlli:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Tabelle, liste, form e finestre di dialogo rispondono automaticamente. Utile per
interfacce di amministrazione ad alta densità informativa.

## Mixin {#mixins}

Helper di stile riutilizzabili (la maggior parte sono funzioni che restituiscono un `CSSObject` da
espandere in `sx`):

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

Mixin integrati (chiavi sull'oggetto `mixins`):

| Mixin | Effetto |
| ----- | ------- |
| `textGradient(direction, ...colors)` | Riempimento testo con gradiente |
| `bgGradient({ direction, colors, ... })` | Sfondo con gradiente lineare |
| `bgBlur({ blur, color })` | Sfocatura dello sfondo (backdrop blur) |
| `borderGradient({ color, borderWidth, borderRadius })` | Bordo con gradiente |
| `maxLine({ lines, lineHeight })` | Troncamento su più righe con puntini di sospensione |
| `scrollbarStyles(theme, { autoHide: true })` | Scrollbar nativa a tema; comparsa al passaggio del mouse o focus su puntatori precisi |
| `hideScrollX` / `hideScrollY` | Contenitori con scrollbar nascosta (oggetti) |

(Sono inoltre esportati per nome helper standalone per scrollbar ed ellissi:
`customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`,
`multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

## Override del tema dei componenti {#components-theme-overrides}

Passa gli override grezzi dei componenti MUI tramite l'opzione `overrides`:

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

Utile per imporre convenzioni a livello di progetto (es. "tutti i
pulsanti sono contained, niente tutto maiuscolo").

## Esportazione delle variabili CSS {#css-variables-export}

Per componenti e CSS attorno a un provider Prism, usa le variabili emesse da
MUI, come `var(--prism-palette-primary-main)`. Seguono lo schema di colori attivo
e il prefisso configurato senza un altro generatore di temi.

`generateCssVariables(theme, config)` proietta una singola palette risolta in un
dizionario di variabili separato per i consumer non MUI:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

Il risultato è un oggetto, non una stringa di foglio di stile. In un browser questa API
installa anche la proiezione nel documento. Non fornisce schemi SSR abbinati
né sostituisce `PrismThemeScript`; non eseguirla come secondo gestore di modalità accanto al
provider.

## Anti-pattern {#anti-patterns}

- **Codici colore esadecimali hard-coded nei componenti.** Usa
  `theme.palette.X` / `sx={{ color: 'primary.main' }}` in modo che la modalità scura
  + il cambio tema funzionino.
- **`px` ovunque.** Usa unità di spaziatura; `rem` relativi per la
  tipografia.
- **Più `<ThemeProvider>` nell'albero.** Ereditarietà
  confusa, host di snackbar duplicati.
- **`styled()` per singolo componente per colori una tantum.** Preferisci `sx`
  per casi singoli; `styled()` per pattern ricorrenti.
- **Gestori di modalità in concorrenza.** Scegli lo store delle impostazioni, un genitore controllato
  oppure la persistenza nativa del sito web; non aggiungere listener storage/media specifici del sito.
- **Selettori di fratelli `:not(:first-of-type)` / `:nth-of-type`
  in `styleOverrides`.** MUI v9 ha abbandonato il pattern legacy of-type
  a favore di classi di posizione esplicite
  (`firstButton` / `middleButton` / `lastButton` su
  `ToggleButtonGroup`, tag simili su altri componenti raggruppati).
  La forma of-type fallisce silenziosamente non appena
  i consumer aggiungono elementi wrapper o frammenti; la posizione rispetto ai figli
  (`:first-child` / `:last-child` / `:nth-child`) è il
  sostituto generico quando non esiste alcuna classe di posizione.
- **Wrapper `forwardRef` nel codice dei componenti.** React 19
  propaga automaticamente `ref` tramite le prop — dichiara
  `ref?: Ref<HTMLElement>` sull'interfaccia delle prop e usalo
  direttamente. Niente `forwardRef`, nessun `displayName` aggiuntivo.

## Famiglie di icone dell'applicazione {#application-icon-families}

`PrismIconProvider` da `@omnitron-dev/prism/icons` fornisce un set di icone semantiche
a layout, editor, grafici e slot MUI, inclusi i portal. La sua prop `icons`
accetta un `PrismIconSet` parziale; gli slot mancanti mantengono l'icona del genitore o quella inclusa nel bundle.
Usa `Record<PrismIconName, PrismIconComponent>` per la copertura a compile-time di ogni
slot e `prismIconNames` per enumerarli. I componenti forniti accettano
`SvgIconProps`, inoltrano il ref SVG e preservano la semantica di accessibilità MUI.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

L'applicazione fornisce e concede in licenza le proprie grafiche. Il provider non scarica
icone né sostituisce il DOM renderizzato. Gli slot MUI a livello di componente e le prop esplicite per le icone
hanno la precedenza; i provider annidati ereditano il set esterno.

## Vedi anche {#see-also}

- [Catalogo dei componenti](./components.md) — componenti tematizzati tramite questi token
- [Layout](./layouts.md) — `<DashboardLayout>` legge la densità
- [Catalogo degli hook](./hooks-catalog.md) — `useSettingsStore`, hook consapevoli del tema
- [Documentazione sul theming di MUI v9](https://mui.com/material-ui/customization/theming/) — fondamenta sottostanti
