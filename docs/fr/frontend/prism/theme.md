---
sidebar_position: 7
id: "fr/frontend/prism/theme"
slug: "/fr/docs/frontend/prism/theme"
title: "Thème"
description: "Palette, typographie, ombres, mode sombre, préréglages."
locale: "fr"
canonicalId: "frontend/prism/theme"
canonicalSha256: "108ee2d5bb579cc7"
---

# Thème {#theme}

Le thème de Prism repose sur le thème de MUI v9 enrichi d'extensions (ombres personnalisées, jetons de densité, préréglages de marque, surcharge dynamique de la couleur principale). La fabrique `createPrismTheme` construit un thème MUI complet à partir d'un petit ensemble d'options de haut niveau.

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

> La plupart des applications n'appellent jamais `createPrismTheme` directement : `<PrismProvider>` construit le thème à partir du store de paramètres pour vous. Utilisez la fabrique lorsque vous avez besoin d'un thème en dehors de React (SSR, Storybook, tests). Pour éviter d'inclure chaque catalogue de `@mui/material/locale` dans votre bundle, passez un objet `Localization` MUI spécifique via `<PrismProvider muiLocale={enUS}>` (pris en charge sur `@omnitron-dev/prism/core` et `/core/ltr`, valeur par défaut `enUS`) ou appelez `createPrismThemeWithLocale(locale, options)` depuis `@omnitron-dev/prism/theme` (`createPrismTheme({ locale })` basé sur une chaîne conserve le registre complet des locales).

## Palette {#palette}

`createPrismTheme` ne prend pas d'objet `palette` MUI brut. À la place, vous choisissez un `preset` et (facultativement) une `primaryColor`, et Prism construit pour vous la palette complète — incluant les schémas de couleurs clair/sombre et les variantes de canaux. Le `theme.palette` obtenu est une palette MUI standard :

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

Pour définir la couleur de marque, passez `primaryColor: '#7c4dff'` — Prism en dérive les nuances claires/foncées et le texte contrasté. Pour une personnalisation plus poussée, transmettez des options MUI brutes via l'option `overrides` (`createPrismTheme({ overrides: { palette: { … } } })`).

### Jetons de couleur sémantiques {#semantic-colour-tokens}

Évitez les codes hexadécimaux dans le code applicatif — utilisez les jetons du thème :

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Cela préserve le fonctionnement automatique du mode sombre et vous permet de modifier l'habillage sans toucher au code des composants.

### Surfaces d'état lisibles {#readable-status-surfaces}

Les alertes standard et douces (soft), les chips douces et les étiquettes douces partagent une même politique de contraste. Prism compare les tons de couleur sémantiques à leur remplissage translucide composé par-dessus `background.paper`, en sélectionnant un ton offrant un contraste d'au moins 4,5:1 lorsqu'il est disponible. Il préserve le jeton de couleur et émet les règles des deux schémas, afin que les préfixes de variables CSS personnalisés et le basculement dynamique clair/sombre continuent de fonctionner. Cela couvre également les composants MUI `Alert` et `Chip` utilisés directement sous `PrismProvider` ou `createPrismTheme`.

Les palettes personnalisées peuvent utiliser soit les rôles tonaux MUI ordinaires, soit l'échelle sombre inversée de Prism. Lorsqu'aucun des tons fournis n'est lisible, ou qu'une couleur ne peut être résolue que par le navigateur, Prism utilise `text.primary`. Les étiquettes inversées utilisent la surface blanche du thème et le repli sur le texte gris. Les couleurs résolues par le navigateur, les arrière-plans parents personnalisés et les surcharges `sx` de l'application nécessitent tout de même des vérifications de contraste dans l'interface finale ; le calcul suppose un `background.paper` opaque sous le remplissage translucide.

La propriété `color` d'une alerte surcharge son apparence ; `severity` continue de sélectionner sa signification et son icône. Par exemple, `<Alert severity="warning" color="error">` utilise la palette d'erreur avec l'icône d'avertissement. Utilisez du texte en plus de la couleur pour expliquer l'état.

## Typographie {#typography}

Prism définit trois familles de polices (`typography.fontFamily` dans `@omnitron-dev/prism/theme`). `createPrismTheme` laisse la valeur par défaut `typography.fontSize` (`14`) de MUI inchangée ; la mise à l'échelle dynamique du `rem` racine (`12–20` px, `16` par défaut) est gérée par `useSettingsStore` et appliquée sur `<html>` par `PrismProvider` :

- **`primary`** (corps et interface) : `'"Nunito Sans Variable", "Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`secondary`** (titres `h1`–`h6`) : `'"Exo 2", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`mono`** (code et données tabulaires) : `'"JetBrains Mono", "Fira Code", Consolas, Monaco, monospace'`

```typescript
// Key variant defaults from packages/prism/src/theme/typography.ts:
// (MUI's default fontSize: 14 / htmlFontSize: 16 are not overridden here;
//  root 12–20 px scaling is driven by PrismProvider + useSettingsStore.)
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

Appliquez-les via `<Typography>` ou `sx` :

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## Espacement {#spacing}

`spacing: 8` signifie `theme.spacing(N) === 8 × N` pixels. Le raccourci `sx` interprète les nombres en unités d'espacement :

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Convention : utilisez l'unité d'espacement (`p: 2`) et non des valeurs en pixels (`p: '16px'`) — cela préserve un rythme cohérent et ajustable.

## Forme et ombres {#shape--shadows}

Définissez le rayon de base via l'option `borderRadius` (un nombre en px) — `createPrismTheme({ borderRadius: 8 })`. Il apparaît sous `theme.shape.borderRadius` sur le thème MUI obtenu. Les ombres utilisent le tuple standard MUI `shadows` à 25 niveaux généré par `createShadows(primaryColor?, opacityMultiplier?)` (ainsi que `darkShadow` pour les surfaces sombres ; `PrismTheme` n'attache **pas** d'objet `customShadows`) :

```typescript
// shadows[0..24] generated by createShadows():
// shadows[0] = 'none'
// shadows[1] = '0px 1px 2px 0px rgba(0, 0, 0, 0.05)'
// shadows[2] = '0px 1px 3px 0px rgba(0, 0, 0, 0.1), 0px 1px 2px -1px rgba(0, 0, 0, 0.1)'
```

Utilisez `<Paper elevation={N}>` ou `sx={{ boxShadow: 2 }}` pour choisir un niveau dans `theme.shadows`. `@omnitron-dev/prism/theme` exporte également des utilitaires de couleur et de mixin, dont `generateColorScale`, `invertColorScale`, `getContrastRatio`, `getContrastText`, `lighten`, `darken`, `mix`, `hexToRgbChannel`, `cssVarRgba`, `PRESET_INHERENT_MODE`, `PRESET_DISPLAY_NAMES`, `getPresetDisplayName` et `syntaxHighlightStyles`.

## Mode sombre {#dark-mode}

Prism compile les deux schémas de couleurs MUI. Un composant utilise des variables CSS pour les couleurs et `theme.applyStyles('dark', styles)` pour les règles propres à chaque schéma ; il ne doit pas choisir ses styles rendus via `theme.palette.mode`.

`PrismProvider` prend en charge trois modèles explicites de gestion du mode :

| Propriétaire | Configuration du fournisseur | Mise à jour de la préférence |
| --- | --- | --- |
| Paramètres de l'application | Aucune prop de mode | `usePrismContext().setMode()` ou le store de paramètres |
| Composant parent | `mode` et `onModeChange` | Le parent met à jour la prop contrôlée |
| Préférence du site web | `modeStorageKey` et `defaultMode` facultatif | `usePrismContext().setMode()` ; MUI natif la persiste et la synchronise |

Ne combinez pas `mode` avec `modeStorageKey`. Une sélection contrôlée n'écrit jamais dans le store global des paramètres Prism. La préférence vaut `light`, `dark` ou `system` ; `theme.palette.mode` correspond à la palette résolue. `toggleMode()` sélectionne la palette résolue opposée, tandis que `setMode('system')` rétablit le suivi du système d'exploitation.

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

### Prévisualiser un changement avant l'enregistrement {#preview-before-saving}

`PrismProvider` accepte une prop `appearance` pour les formulaires permettant d'apercevoir un changement de couleur, de contraste, de préréglage ou de taille de police avant de choisir **Enregistrer**. Conservez le brouillon dans le formulaire. Ne passez que les champs en cours de prévisualisation, et passez `mode` séparément lors de la prévisualisation du mode clair ou sombre. **Annuler** efface le brouillon et restaure l'apparence enregistrée. Le rechargement de la page abandonne également le brouillon.

Pour enregistrer une préférence distante, attendez que le serveur accepte le brouillon, puis appliquez les valeurs confirmées avec `useSettingsStore.getState().updateSettings(values)`. Si l'enregistrement échoue, conservez le brouillon disponible pour une nouvelle tentative. [Implémentation du fournisseur](https://github.com/omnitron-dev/omni/blob/v0.4.49/packages/prism/src/core/provider-root.tsx)

### Fournisseur LTR fixe sans bundle RTL (`@omnitron-dev/prism/core/ltr`) {#fixed-ltr-provider}

Les applications de gauche à droite qui n'ont pas besoin de bascule RTL à l'exécution peuvent importer `PrismProvider`, `PrismThemeScript`, `PrismThemeScriptContext`, `createPrismSsrThemeScope`, `PrismContext` et `usePrismContext` depuis `@omnitron-dev/prism/core/ltr` au lieu de `@omnitron-dev/prism/core`. Le point d'entrée LTR partage le même cache Emotion, les mêmes palettes, la même base CSS et la même localisation sans importer `stylis-plugin-rtl` :

- `features.rtl` est forcé à `false` et `theme.direction` reste `'ltr'`.
- `defaultSettings.direction` est ignoré et `setDirection()` devient sans effet (`no-op`), laissant toute préférence RTL précédemment persistée dans le stockage intacte plutôt que de l'écraser.
- Importez `@omnitron-dev/prism/core/ltr` de manière cohérente dans les points d'entrée serveur et client ; importer le point d'entrée complet `@omnitron-dev/prism/core` n'importe où dans le même bundle réintroduit `stylis-plugin-rtl`.

### Prévention du flash de mauvais thème (SSR) {#flash-of-wrong-theme-prevention-ssr}

Utilisez la même configuration `PrismProvider` (`modeStorageKey` et `defaultMode`) dans la mise en page serveur et l'arborescence client, et effectuez le rendu de `PrismThemeScript` avant le contenu visible. Il utilise `InitColorSchemeScript` de MUI ainsi que le sélecteur réel du fournisseur ; n'ajoutez pas d'amorçage de site, d'écouteur de stockage ni de palette CSS distincts.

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

Les deux palettes sont présentes dans le HTML statique. Le court script initial sélectionne la préférence enregistrée avant le chargement de React. Une valeur par défaut explicite `system` émet également un repli média CSS pour un lecteur sans JavaScript ni accès au stockage. Les préférences explicites clair/sombre et les modes forcés ont la priorité. Le script accepte un `nonce` CSP ; lorsqu'il est rendu en dehors d'un fournisseur, passez l'`attribute` correspondant.

Dans un moteur de rendu par collecte tel que Lumen, Prism fournit également une règle de canevas de faible priorité pour le sélecteur standard de classe ou d'attribut de données. Avec un arrière-plan de palette littéral, le navigateur peut peindre le mode enregistré avant l'arrivée du CSS externe. Un arrière-plan exprimé sous forme de variable CSS nécessite toujours sa définition. Autorisez le même nonce dans les politiques de script et de style. Les styles propres au site ont la priorité.

Pour vérifier le premier rendu (first paint), choisissez Sombre sur un système configuré en Clair, retardez le CSS externe et rechargez la page. Inspectez l'arrière-plan du document avant l'exécution du premier module client. Répétez l'opération en inversant les préférences puis avec Système sélectionné.

Pour une palette applicative, passez `themeOverrides={({ mode }) => ({ palette: ... })}`. La fabrique évalue ce callback pour **les deux** modes concrets, jamais pour `system`. Gardez la typographie commune et les définitions de composants indépendantes du mode de ce callback. Les styles des composants utilisent `theme.vars` et `theme.applyStyles()` afin que leur balisage initial serveur et client reste stable.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Préréglages {#presets}

Des palettes pré-ajustées pour les esthétiques courantes. Sélectionnez-en une par son nom via l'option `preset` :

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Préréglages disponibles (`PRESET_NAMES`) : `default-light`, `default-dark`, `luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`, `minimal`. Chaque préréglage fournit des palettes claire et sombre appairées. Son identité visuelle ne remplace pas le mode sélectionné. Choisissez un préréglage, puis superposez `primaryColor`, `borderRadius` et `density`.

## Densité {#density}

Trois niveaux de densité ajustent l'espacement, la typographie et la taille des contrôles :

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Les tableaux, listes, formulaires et boîtes de dialogue s'adaptent automatiquement. Pratique pour les interfaces d'administration riches en informations.

## Mixins {#mixins}

Utilitaires de style réutilisables (la plupart sont des fonctions retournant un `CSSObject` à décomposer dans `sx`) :

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

Mixins intégrés (clés de l'objet `mixins`) :

| Mixin | Effet |
| ----- | ----- |
| `textGradient(direction, ...colors)` | Remplissage de texte en dégradé |
| `bgGradient({ direction, colors, ... })` | Arrière-plan en dégradé linéaire |
| `bgBlur({ blur, color })` | Flou d'arrière-plan (`backdrop-filter`) |
| `borderGradient({ color, borderWidth, borderRadius })` | Bordure en dégradé |
| `maxLine({ lines, lineHeight })` | Troncature multi-lignes avec points de suspension |
| `scrollbarStyles(theme, { autoHide: true })` | Barre de défilement native thématisée ; révélation au survol/focus sur pointeurs fins |
| `hideScrollX` / `hideScrollY` | Conteneurs à barre de défilement masquée (objets) |

(Des utilitaires autonomes pour les barres de défilement et l'ellipse sont également exportés nommément : `customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`, `multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

Pour les contrôles compacts portant une icône où un contour de focus clavier circulaire doit encadrer l'icône interne plutôt qu'une zone cliquable large, décomposez `iconFocusRingProps(options?: IconFocusRingOptions)` depuis `@omnitron-dev/prism/theme` (ou depuis la racine du paquet) sur le bouton ou le lien focalisable et marquez le conteneur carré de l'icône avec `data-prism-focus-icon` (ou un `iconSelector` personnalisé) :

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

`iconFocusRingProps` retourne `{ sx, onPointerDownCapture, onKeyDownCapture, onBlurCapture }`. Il déplace le contour circulaire `:focus-visible` / `.Mui-focusVisible` sur l'icône descendante correspondante via `&:has(...)`, s'adapte à `Highlight` sous `forced-colors: active`, supprime l'anneau lorsqu'un pointeur clique sur un contrôle déjà focalisé au clavier et se replie proprement lorsque `:has()` ou le sélecteur d'icône est absent.

## Surcharges de thème des composants {#components-theme-overrides}

Passez des surcharges brutes de composants MUI via l'option `overrides` :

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

Utile pour imposer des conventions à l'échelle du projet (par ex. « tous les boutons sont `contained`, sans majuscules »).

## Export des variables CSS {#css-variables-export}

Pour les composants et le CSS autour d'un fournisseur Prism, utilisez les variables émises par MUI, telles que `var(--prism-palette-primary-main)`. Elles suivent le jeu de couleurs actif et le préfixe configuré sans nécessiter d'autre générateur de thème.

`generateCssVariables(theme, config)` projette une palette résolue unique dans un dictionnaire de variables distinct pour les consommateurs non-MUI :

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

Le résultat est un objet, et non une chaîne de feuille de style. Dans un navigateur, cette API installe également la projection dans le document. Elle ne fournit pas de jeux de couleurs SSR appariés et ne remplace pas `PrismThemeScript` ; ne l'exécutez pas en tant que second gestionnaire de mode aux côtés du fournisseur.

## Anti-modèles {#anti-patterns}

- **Couleurs hexadécimales codées en dur dans les composants.** Utilisez `theme.palette.X` / `sx={{ color: 'primary.main' }}` afin que le mode sombre et les changements de thème fonctionnent.
- **Des `px` partout.** Utilisez les unités d'espacement ; utilisez des unités relatives `rem` pour la typographie.
- **Plusieurs `<ThemeProvider>` dans l'arborescence.** Cela entraîne un héritage confus et des règles `CssBaseline` dupliquées.
- **Des appels `styled()` par composant pour des couleurs ponctuelles.** Privilégiez `sx` pour les cas ponctuels et `styled()` pour les motifs récurrents.
- **Des gestionnaires de mode concurrents.** Choisissez le store de paramètres, un parent contrôlé ou la persistance native du site web ; n'ajoutez pas d'écouteurs de stockage ou de média par site.
- **Des sélecteurs de frères `:not(:first-of-type)` / `:nth-of-type` dans `styleOverrides`.** MUI v9 a abandonné l'ancien modèle `of-type` au profit de classes de position explicites (`firstButton` / `middleButton` / `lastButton` sur `ToggleButtonGroup`, et des marques similaires sur les autres composants groupés). La forme `of-type` échoue silencieusement dès que les consommateurs ajoutent des éléments enveloppants ou des fragments ; la position d'enfant (`:first-child` / `:last-child` / `:nth-child`) constitue le remplacement générique lorsqu'aucune classe de position n'existe.
- **Des enveloppes `forwardRef` dans le code des composants.** React 19 transmet automatiquement `ref` via les props — déclarez `ref?: Ref<HTMLElement>` dans l'interface des props et utilisez-la directement. Plus besoin de `forwardRef`, ni de `displayName` en complément.

## Identité partagée Omnitron — `@omnitron-dev/prism/identity` {#omnitron-identity}

La Console Omnitron et ce site de documentation partagent tous deux leurs jetons de palette, leurs surcharges de thème MUI et leur marque vectorielle via `@omnitron-dev/prism/identity` :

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

| Export | Rôle |
| --- | --- |
| `omnitronTheme({ mode })` | Rappel `PrismProvider.themeOverrides` renvoyant des surcharges MUI clair/sombre appariées et les variables CSS `--omni-*` |
| `omnitronTokens` / `omnitronCssVariables(mode)` | Jetons bruts de couleur, de police et de rayon ainsi que la table des variables CSS (`OmnitronColorMode` : `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | Marque SVG accessible prenant en charge `state: 'idle' \| 'loading' \| 'success' \| 'error'` (mettant les animations en pause hors écran ou avec `prefers-reduced-motion`) et bloc-marque associé |
| `OmnitronSplash` | Écran de chargement pleine surface construit autour de `OmnitronMark` |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Géométrie de tracé SVG brute et balisage SVG statique pour les favicons ou les coquilles SSR |

## Primitives d'interface sélectionnées — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui` est le point d'entrée MUI v9 léger de Prism (118 exports) destiné aux consommateurs qui souhaitent des primitives thématisées sans embarquer de lourds bundles de composants : il exporte `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `selectPrismIcons`, `multilineChipSx` (utilitaire optionnel de retour à la ligne pour les longs libellés de puces sans espaces, tout en évitant le rétrécissement des icônes, avatars et contrôles de suppression et en conservant une hauteur `minHeight` sensible à la densité ; gardez `minWidth: 0` sur le parent), `Scrollbar`, les surfaces et champs MUI essentiels (`Box`, `Stack`, `Paper`, `Button`, `IconButton`, `Typography`, `Dialog`, `Menu`, `Tooltip`, `Select`, `TextField`, …), ainsi que les champs de date et d'heure localisés (`PrismDatePicker`, `PrismTimePicker`, `PrismDateTimePicker`, `datePickerEnUS`, `datePickerRuRU`).

`Select` et `TextField` (avec `select`) exportés depuis `@omnitron-dev/prism/ui` encapsulent les primitives MUI afin que la réouverture d'un menu déroulant immédiatement après sa fermeture réinitialise le focus itinérant (*roving focus*) sur l'option sélectionnée sans remonter le champ. Les deux enveloppes préservent `native`, `slots.select` personnalisé, `MenuProps.slots.list` ainsi que les surcharges de thème `MuiTextField.defaultProps.slots.select` / `MuiMenu.defaultProps.slots.list`.

Les surcharges de thème pour `Button`, `Chip` et `TextField` s'adaptent via des unités `pxToRem` / `rem` — y compris les tailles de police des boutons, les tailles d'icônes, les formes `circle`/`square`, les hauteurs de puces (`minHeight: 'calc(1lh + 2px)'` sur la racine, des libellés MUI extensibles sans surcharges de rétrécissement en pixels fixes sur `.MuiChip-labelSmall`/`Medium`), les boîtes de ligne des champs de saisie, les marges internes, les marges des libellés et les transformations d'encoche des libellés réduits en variante `outlined` — afin que les libellés et les valeurs restent lisibles et sans troncature à une taille de texte du navigateur de 200 %, en densité compacte comme en densité standard.

## Familles d'icônes applicatives {#application-icon-families}

`PrismIconProvider` de `@omnitron-dev/prism/icons` fournit un jeu d'icônes sémantiques aux mises en page, éditeurs, graphes et emplacements MUI, y compris les portails (`@omnitron-dev/prism/icons` exporte également `createPrismIcon`, `DuotoneIcon`, `selectPrismIcons`, `ThemeModeIcon`, `ThemePickerIcon` [emplacement `themePicker` pour les déclencheurs de menu d'apparence, distinct des options de mode], `CameraIcon` [emplacement `camera`], et plus de 45 icônes sémantiques nommées telles que `AddIcon`, `SearchIcon` et `PanelCollapseIcon`). Sa prop `icons` accepte un `PrismIconSet` partiel et résout les surcharges de manière paresseuse pour chaque emplacement rendu (en validant les composants React ainsi que les enveloppes `forwardRef`, `memo` et `lazy` sans invoquer les chargeurs pendant le SSR) ; les emplacements manquants conservent l'icône du parent ou celle fournie par défaut. Utilisez `selectPrismIcons(profile, names)` pour sélectionner un sous-ensemble validé d'emplacements d'icônes en vue d'un découpage sélectif par page (lève une `TypeError` en cas d'emplacement inconnu ou de composant invalide), `Record<PrismIconName, PrismIconComponent>` pour garantir à la compilation la couverture de chaque emplacement, et `prismIconNames` pour les énumérer. Les composants fournis acceptent `SvgIconProps`, transmettent la `ref` SVG et préservent la sémantique d'accessibilité MUI.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

L'application fournit et détient les licences de ses illustrations. Le fournisseur ne télécharge pas d'icônes et ne remplace pas le DOM rendu. Les emplacements MUI au niveau des composants et les props d'icône explicites sont prioritaires ; les fournisseurs imbriqués héritent du jeu externe.

## Voir aussi {#see-also}

- [Catalogue des composants](./components.md) — composants thématisés via ces jetons
- [Mises en page](./layouts.md) — `<DashboardLayout>` lit la densité
- [Catalogue des hooks](./hooks-catalog.md) — `useSettingsStore`, hooks sensibles au thème
- [Documentation de thématisation MUI v9](https://mui.com/material-ui/customization/theming/) — socle sous-jacent
