---
sidebar_position: 7
id: "it/frontend/prism/theme"
slug: "/it/docs/frontend/prism/theme"
title: "Tema"
description: "Palette, tipografia, ombre, modalità scura e preset."
locale: "it"
canonicalId: "frontend/prism/theme"
canonicalSha256: "89a34b634b855a88"
---

# Tema {#theme}

Il tema di Prism è basato sul tema di MUI v9 con estensioni aggiuntive (ombre personalizzate, token di densità, preset di brand e sovrascrittura a runtime del colore primario). La factory è `createPrismTheme`: costruisce un tema MUI completo a partire da un piccolo insieme di opzioni di alto livello.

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

> La maggior parte delle app non chiama mai direttamente `createPrismTheme`: `<PrismProvider>` costruisce il tema automaticamente dallo store delle impostazioni. Usa questa factory quando ti serve un tema al di fuori di React (SSR, Storybook, test).

## Palette {#palette}

`createPrismTheme` non accetta un oggetto `palette` MUI grezzo. Al suo posto scegli un `preset` e (opzionalmente) un `primaryColor`, e Prism genera automaticamente la palette completa, inclusi gli schemi di colore chiaro/scuro e le varianti channel. Il `theme.palette` risultante è una palette MUI standard:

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

Per impostare il colore del brand, passa `primaryColor: '#7c4dff'`: Prism ricava automaticamente le tonalità chiare/scure e il colore del testo a contrasto. Per personalizzazioni più spinte, passa le opzioni MUI grezze tramite l'opzione `overrides` (`createPrismTheme({ overrides: { palette: { … } } })`).

### Token semantici di colore {#semantic-colour-tokens}

Evita i codici esadecimali nel codice dell'applicazione; usa i token del tema:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

In questo modo la modalità scura continua a funzionare automaticamente e puoi cambiare veste grafica senza toccare il codice dei componenti.

### Superfici di stato leggibili {#readable-status-surfaces}

Gli alert standard e soft, i chip soft e le etichette soft condividono la stessa politica di contrasto. Prism confronta le tonalità semantiche di colore con il rispettivo riempimento traslucido composto su `background.paper`, selezionando una tonalità con un contrasto di almeno 4.5:1 quando disponibile. Mantiene il token di colore ed emette le regole per entrambi gli schemi, così i prefissi personalizzati delle variabili CSS e il cambio dinamico tra chiaro e scuro continuano a funzionare. Questo comportamento copre anche i componenti MUI `Alert` e `Chip` usati direttamente sotto `PrismProvider` o `createPrismTheme`.

Le palette personalizzate possono usare i normali ruoli tonali di MUI oppure la scala scura invertita di Prism. Quando nessuna delle tonalità fornite è leggibile, o un colore può essere risolto solo dal browser, Prism usa `text.primary`. Le etichette invertite utilizzano la superficie bianca del tema e il testo grigio di fallback. I colori risolti dal browser, gli sfondi personalizzati dei contenitori padre e le sovrascritture `sx` dell'applicazione richiedono comunque una verifica del contrasto nella UI finale; il calcolo presuppone uno sfondo `background.paper` opaco sotto il riempimento traslucido.

La prop `color` di un alert ne sovrascrive l'aspetto; `severity` continua comunque a determinarne il significato e l'icona. Ad esempio, `<Alert severity="warning" color="error">` usa la palette di errore con l'icona di avviso. Usa il testo oltre al colore per spiegare lo stato.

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

Applicala tramite `<Typography>` o `sx`:

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## Spaziatura {#spacing}

`spacing: 8` significa `theme.spacing(N) === 8 × N` pixel. La sintassi abbreviata di `sx` interpreta i numeri in unità di spaziatura:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Convenzione: usa l'unità di spaziatura (`p: 2`) anziché i valori in pixel (`p: '16px'`), così mantieni un ritmo coerente e facilmente regolabile.

## Forme e ombre {#shape--shadows}

Imposta il raggio di base tramite l'opzione `borderRadius` (un numero in px): `createPrismTheme({ borderRadius: 8 })`. Viene esposto come `theme.shape.borderRadius` sul tema MUI risultante. Le ombre vengono generate automaticamente:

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

Usa `<Paper elevation={N}>` per `shadows`; usa `boxShadow: 'customShadows.z4'` tramite `sx` per le varianti personalizzate.

## Modalità scura {#dark-mode}

Prism compila entrambi gli schemi di colore MUI. Un componente utilizza le variabili CSS per i colori e `theme.applyStyles('dark', styles)` per le regole specifiche di uno schema; non dovrebbe scegliere gli stili renderizzati tramite `theme.palette.mode`.

`PrismProvider` supporta tre modelli espliciti di gestione della modalità:

| Proprietario | Configurazione del provider | Aggiornamento della preferenza |
| --- | --- | --- |
| Impostazioni dell'applicazione | Nessuna prop per la modalità | `usePrismContext().setMode()` o lo store delle impostazioni |
| Componente padre | `mode` e `onModeChange` | Il componente padre aggiorna la prop controllata |
| Preferenza del sito web | `modeStorageKey` e `defaultMode` opzionale | `usePrismContext().setMode()`; il meccanismo nativo di MUI la salva e la sincronizza |

Non combinare `mode` con `modeStorageKey`. La selezione controllata non scrive mai nello store globale delle impostazioni di Prism. La preferenza è `light`, `dark` o `system`; `theme.palette.mode` rappresenta invece la palette risolta. `toggleMode()` seleziona la palette risolta opposta, mentre `setMode('system')` ripristina il rilevamento automatico dal sistema operativo.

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

`PrismProvider` accetta una prop `appearance` per i form in cui l'utente vuole vedere in anteprima una modifica di colore, contrasto, preset o dimensione del font prima di scegliere **Save**. Mantieni la bozza nello stato del form. Passa soltanto i campi in anteprima e passa `mode` separatamente quando stai mostrando l'anteprima di chiaro o scuro. **Cancel** cancella la bozza e ripristina l'aspetto salvato. Anche il ricaricamento della pagina scarta la bozza.

Per salvare una preferenza remota, attendi che il server accetti la bozza, quindi applica i valori confermati con `useSettingsStore.getState().updateSettings(values)`. Se il salvataggio fallisce, mantieni la bozza disponibile per poter riprovare. [Implementazione del provider](https://github.com/omnitron-dev/omni/blob/v0.4.40/packages/prism/src/core/provider.tsx)

### Prevenzione del flash del tema errato (SSR) {#flash-of-wrong-theme-prevention-ssr}

Usa la stessa configurazione di `PrismProvider` (`modeStorageKey` e `defaultMode`) nel layout server e nell'albero client, e renderizza `PrismThemeScript` prima del contenuto visibile. Utilizza `InitColorSchemeScript` di MUI e il selettore effettivo del provider; non aggiungere un bootstrap separato del sito, un listener sullo storage o un'ulteriore palette CSS.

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

Entrambe le palette sono presenti nell'HTML statico. Il piccolo script iniziale seleziona la preferenza salvata prima che React venga caricato. Un valore predefinito esplicito `system` emette anche un fallback tramite media query CSS per i lettori senza JavaScript o accesso allo storage. Le preferenze esplicite `light`/`dark` e le modalità forzate hanno la precedenza. Lo script accetta un `nonce` CSP; quando viene renderizzato al di fuori di un provider, passa l'`attribute` corrispondente.

In un renderer a raccolta come Lumen, Prism fornisce anche una regola canvas a bassa priorità per il selettore standard basato su classe o attributo `data`. Con uno sfondo della palette espresso come valore letterale, il browser può disegnare la modalità salvata prima dell'arrivo del CSS esterno. Uno sfondo espresso come variabile CSS necessita comunque della relativa definizione. Consenti lo stesso nonce sia nelle policy degli script sia in quelle degli stili. Gli stili propri del sito hanno la precedenza.

Per verificare il first paint, seleziona Dark su un sistema impostato su Light, ritarda il caricamento del CSS esterno e ricarica la pagina. Ispeziona lo sfondo del documento prima che venga eseguito il primo modulo client. Ripeti l'operazione con le preferenze invertite e con System selezionato.

Per una palette applicativa, passa `themeOverrides={({ mode }) => ({ palette: ... })}`. La factory valuta quella callback per **entrambe** le modalità concrete, mai per `system`. Mantieni la tipografia comune e le definizioni dei componenti indipendenti dalla modalità di quella callback. Gli stili dei componenti usano `theme.vars` e `theme.applyStyles()` in modo che il markup iniziale su server e client rimanga stabile.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Preset {#presets}

Palette preconfigurate per le estetiche più comuni. Selezionane una per nome tramite l'opzione `preset`:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Preset disponibili (`PRESET_NAMES`): `default-light`, `default-dark`, `luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`, `minimal`. Ogni preset fornisce palette abbinate per la modalità chiara e scura. La sua identità visiva non sostituisce la modalità selezionata. Scegli un preset e poi applica sopra `primaryColor`, `borderRadius` e `density`.

## Densità {#density}

Tre livelli di densità regolano spaziatura, tipografia e dimensioni dei controlli:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Tabelle, liste, form e finestre di dialogo si adattano automaticamente. Utile per interfacce di amministrazione ad alta densità informativa.

## Mixin {#mixins}

Helper di stile riutilizzabili (la maggior parte sono funzioni che restituiscono un `CSSObject` da espandere tramite spread in `sx`):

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
| `bgBlur({ blur, color })` | Sfocatura dello sfondo (`backdrop-blur`) |
| `borderGradient({ color, borderWidth, borderRadius })` | Bordo con gradiente |
| `maxLine({ lines, lineHeight })` | Troncamento multi-riga con ellissi |
| `scrollbarStyles(theme, { autoHide: true })` | Barra di scorrimento nativa tematizzata; visibile su hover/focus con puntatori di precisione |
| `hideScrollX` / `hideScrollY` | Contenitori con barra di scorrimento nascosta (oggetti) |

(Sono esportati per nome anche helper standalone per scrollbar ed ellissi: `customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`, `multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

## Sovrascritture del tema per i componenti {#components-theme-overrides}

Passa le sovrascritture grezze dei componenti MUI tramite l'opzione `overrides`:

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

Utile per applicare convenzioni uniformi in tutto il progetto (ad esempio, «tutti i pulsanti sono `contained`, niente maiuscolo»).

## Esportazione delle variabili CSS {#css-variables-export}

Per i componenti e il CSS attorno a un provider Prism, usa le variabili emesse da MUI, come `var(--prism-palette-primary-main)`. Seguono lo schema di colore attivo e il prefisso configurato senza bisogno di un altro generatore di temi.

`generateCssVariables(theme, config)` proietta una singola palette risolta in un dizionario separato di variabili per i consumer non MUI:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

Il risultato è un oggetto, non una stringa di foglio di stile. Nel browser questa API installa anche la proiezione nel documento. Non fornisce schemi SSR abbinati né sostituisce `PrismThemeScript`; non eseguirla come secondo gestore della modalità accanto al provider.

## Anti-pattern {#anti-patterns}

- **Codici esadecimali hard-coded nei componenti.** Usa `theme.palette.X` / `sx={{ color: 'primary.main' }}` affinché la modalità scura e il cambio tema funzionino correttamente.
- **`px` ovunque.** Usa le unità di spaziatura; usa valori `rem` relativi per la tipografia.
- **Più `<ThemeProvider>` nell'albero.** Generano ereditarietà confusa e host snackbar duplicati.
- **`styled()` per singolo componente per colori una tantum.** Preferisci `sx` per i casi isolati e `styled()` per i pattern ricorrenti.
- **Gestori concorrenti della modalità.** Scegli tra lo store delle impostazioni, un componente padre controllato o la persistenza nativa del sito web; non aggiungere listener di storage o media query specifici del sito.
- **Selettori tra fratelli `:not(:first-of-type)` / `:nth-of-type` in `styleOverrides`.** MUI v9 ha abbandonato il vecchio pattern `of-type` a favore di classi di posizione esplicite (`firstButton` / `middleButton` / `lastButton` su `ToggleButtonGroup`, e classi analoghe sugli altri componenti raggruppati). La forma `of-type` smette silenziosamente di funzionare appena i consumer aggiungono elementi wrapper o frammenti; i selettori sulla posizione del figlio (`:first-child` / `:last-child` / `:nth-child`) rappresentano l'alternativa generica quando non esiste una classe di posizione.
- **Wrapper `forwardRef` nel codice dei componenti.** React 19 propaga automaticamente `ref` tramite le props: dichiara `ref?: Ref<HTMLElement>` sull'interfaccia delle props e usala direttamente. Niente `forwardRef`, né impostazione successiva di `displayName`.

## Identità condivisa Omnitron — `@omnitron-dev/prism/identity` {#omnitron-identity}

Sia Omnitron Console sia questo sito di documentazione condividono i token della palette, le sovrascritture del tema MUI e il marchio vettoriale tramite `@omnitron-dev/prism/identity`:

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
| `omnitronTheme({ mode })` | Callback per `PrismProvider.themeOverrides` che restituisce sovrascritture MUI abbinate chiaro/scuro e variabili CSS `--omni-*` |
| `omnitronTokens` / `omnitronCssVariables(mode)` | Token grezzi di colore, font e raggio e mappa delle variabili CSS (`OmnitronColorMode`: `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | Marchio SVG accessibile che supporta `state: 'idle' \| 'loading' \| 'success' \| 'error'` (mettendo in pausa le animazioni fuori schermo o con `prefers-reduced-motion`) e blocco logo/testo abbinato |
| `OmnitronSplash` | Schermata di caricamento a tutta superficie costruita attorno a `OmnitronMark` |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Geometria SVG grezza dei tracciati e markup SVG statico per favicon o shell SSR |

## Famiglie di icone dell'applicazione {#application-icon-families}

`PrismIconProvider` da `@omnitron-dev/prism/icons` fornisce un set di icone semantiche
a layout, editor, grafi e slot MUI, inclusi i portali. La sua prop `icons`
accetta un `PrismIconSet` parziale; gli slot mancanti mantengono l'icona del genitore o quella inclusa nel bundle.
Usa `Record<PrismIconName, PrismIconComponent>` per garantire la copertura a compile-time di ogni
slot e `prismIconNames` per enumerarli. I componenti forniti accettano
`SvgIconProps`, inoltrano il ref SVG e preservano la semantica di accessibilità di MUI.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

L'applicazione fornisce e gestisce le licenze delle proprie risorse grafiche. Il provider non scarica
icone né sostituisce il DOM renderizzato. Gli slot MUI a livello di componente e le prop esplicite delle icone
hanno la precedenza; i provider annidati ereditano il set esterno.

## Vedi anche {#see-also}

- [Catalogo dei componenti](./components.md) — componenti stilizzati tramite questi token
- [Layout](./layouts.md) — `<DashboardLayout>` legge la densità
- [Catalogo degli hook](./hooks-catalog.md) — `useSettingsStore`, hook sensibili al tema
- [Documentazione sul theming di MUI v9](https://mui.com/material-ui/customization/theming/) — base sottostante
