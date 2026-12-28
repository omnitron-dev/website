---
sidebar_position: 6
id: "fr/frontend/prism/hooks-catalog"
slug: "/fr/docs/frontend/prism/hooks-catalog"
title: "Catalogue des hooks"
description: "Les 55 hooks React exportés depuis @omnitron-dev/prism/hooks."
locale: "fr"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "99fae4d7b3473d0f"
---

# Catalogue des hooks {#hooks-catalog}

`@omnitron-dev/prism/hooks` fournit les hooks utilisés en interne par les
composants et exposés pour votre code. Tous sont compatibles SSR via
`useIsomorphicLayoutEffect` lorsque nécessaire.

```tsx
import { useArray, useAsync, useKeyboardShortcut } from '@omnitron-dev/prism/hooks';
```

## État et données {#state--data}

### `useArray<T>` {#usearrayt}

Opérations réactives sur les tableaux sans setState manuel :

```tsx
const { value, push, removeAt, updateAt, clear } = useArray<Todo>([]);

<Button onClick={() => push({ id: '1', text: 'Buy milk' })}>Add</Button>
<Button onClick={() => removeAt(0)}>Remove first</Button>
<Button onClick={() => updateAt(0, { id: '1', text: 'Buy oat milk' })}>Update</Button>
<Button onClick={clear}>Clear</Button>
```

Le tableau courant est `value` (et non `items`). Retourne :

| Membre | Effet |
| ------ | ------ |
| `value` | Tableau courant |
| `setValue(items)` | Remplacer tout le tableau |
| `push(item)` | Ajouter en fin de tableau |
| `pushMany(items)` | Ajouter plusieurs éléments en fin de tableau |
| `remove(itemOrPredicate)` | Supprimer la première valeur ou correspondance au prédicat |
| `removeAt(index)` | Supprimer à l'index |
| `removeWhere(pred)` | Supprimer tous les éléments correspondant au prédicat |
| `updateAt(index, item)` | Remplacer à l'index |
| `updateAtPartial(index, partial)` | Fusionner un objet partiel à l'index |
| `updateWhere(pred, update)` | Mettre à jour tous les éléments correspondant au prédicat |
| `insertAt(index, item)` | Insérer à l'index |
| `move(from, to)` | Réordonner |
| `swap(a, b)` | Échanger deux index |
| `clear()` | Réinitialiser à `[]` |
| `reset()` | Réinitialiser à la valeur initiale |
| `reverse()` / `sort(cmp?)` | Réordonner sur place |

Ainsi que des helpers sans mutation (`filter`, `find`, `findIndex`, `includes`) et
des lectures calculées (`length`, `isEmpty`, `first`, `last`).

### `useAsync<T>` {#useasynct}

État asynchrone sûr vis-à-vis du cycle de vie — gère le démontage pendant le chargement.

```tsx
const { data, loading, error, execute, reset } = useAsync(
  async (id: string) => fetchUser(id),
  { immediate: false },
);

useEffect(() => { execute(userId); }, [userId]);

if (loading)        return <Spinner />;
if (error)          return <ErrorCard error={error} />;
return <UserCard user={data!} />;
```

Retourne `{ data, loading, error, execute, reset, setData, setError }`.
Options : `{ initialData, immediate, onSuccess, onError }`. Si le composant
est démonté avant la résolution, l'état n'est jamais mis à jour (aucun
avertissement de fuite mémoire). Pour une variante « fire-and-forget » sans suivi
des données, voir `useAsyncFn` (`{ execute, loading, error }`).

### `useUpdateEffect` {#useupdateeffect}

Un `useEffect` qui ignore le premier rendu — utile pour « réagir à un
changement de prop mais pas au montage initial » :

```tsx
useUpdateEffect(() => {
  track('filter.changed', { filter });
}, [filter]);
```

### `useSessionStorage<T>` / `useCookies` {#usesessionstoraget--usecookies}

Miroirs de stockage réactifs. Les deux retournent un objet (et non un
tuple `[value, setValue]`) :

```tsx
const { state: draft, setState: setDraft, remove } =
  useSessionStorage<Draft | null>('post-draft', null);

// Single key; supports object values with partial/field updates.
const { state, setState, setField } = useCookies('theme', 'dark', {
  maxAge: 365 * 86400,
  path: '/',
});
```

`useSessionStorage` retourne `{ state, setState, remove, hasValue }` et
persiste lors des rechargements dans la session de l'onglet. `useCookies(key, initialState,
options)` retourne `{ state, setState, setField, resetState }` — il gère
une seule clé de cookie, pas une liste. Fonctionne de pair avec `useLocalStorage`
(réexporté depuis `@omnitron-dev/prism/hooks`).

### `useConfigFromQuery` {#useconfigfromquery}

Synchronise la **configuration du thème** (preset / mode / primary / direction /
density / contrast) avec les paramètres de requête d'URL — pour des liens de
démonstration ou d'aperçu partageables. Ce n'est pas un hook générique
d'état de requête piloté par un schéma.

```tsx
const {
  configFromUrl,   // parsed UrlConfigValues from the current URL
  updateUrl,       // (partial) => void — writes via history.replaceState
  clearUrl,        // () => void — strips all recognised params
  generateUrl,     // (partial, baseUrl?) => string — build a share link
  hasUrlConfig,    // boolean
} = useConfigFromQuery({
  onConfigChange: (cfg) => {
    if (cfg.preset) setPreset(cfg.preset);
    if (cfg.mode)   setMode(cfg.mode);
  },
});

const shareUrl = generateUrl({ preset: 'luxury', mode: 'dark' });
```

Les boutons Précédent et Suivant du navigateur mettent à jour `configFromUrl`.
Pour refléter les modifications effectuées dans un panneau de réglages, passez
`{ syncToUrl: true, values: currentSettings }`. Un lien partagé entrant a
la priorité au montage. Les modifications préservent les autres paramètres de
requête, le fragment d'URL et l'état d'historique du routeur.

Paramètres reconnus : `preset`, `mode`, `primary` (hex), `dir`, `density`,
`contrast` (renommables via l'option `paramNames`). Pour un état de requête
typé arbitraire, analysez `URLSearchParams` vous-même ou utilisez un loader
de routeur.

## Minuteurs et cycle de vie {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)` décompte jusqu'à un horodatage précis,
en s'actualisant chaque seconde et en retournant des chaînes à deux chiffres.
`useCountdownSeconds(n)` est un compte à rebours démarré manuellement (idéal
pour les minuteurs de renvoi de code OTP) — il reste à `n` tant que vous
n'appelez pas `start()`.

### `useThrottle<T>` {#usethrottlet}

Limite la fréquence d'une valeur changeant rapidement à au plus une mise à jour par `ms` :

```tsx
const throttled = useThrottle(scrollY, 100);
```

Diffère du debounce — le throttle émet le front montant puis au plus une
valeur par fenêtre temporelle.

### `useOnlineStatus` {#useonlinestatus}

`navigator.onLine` réactif. Retourne un objet, et non un simple booléen :

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

Écoute les événements `online` et `offline` (compatible SSR via
`useSyncExternalStore`).

## Mise en page et dimensionnement {#layout--sizing}

### `useClientRect` {#useclientrect}

Rectangle englobant et dimensions de défilement. Le hook fournit la ref :

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

Les valeurs valent `0` par défaut (jamais null) et sont mises à jour lors
du redimensionnement et du défilement.

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop } = useWindowSize();
```

Soumis à un debounce interne (100 ms par défaut) pour éviter les rendus
excessifs, et expose des booléens de points de rupture alignés sur MUI.

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition` retourne `x` / `y` de défilement (et non `scrollX` / `scrollY`)
ainsi que la direction et des indicateurs de bord. `useScrollOffsetTop(defaultValue)`
retourne `{ offsetTop, elementRef }` — attachez `elementRef` pour suivre le
décalage d'un élément plutôt qu'une valeur fixe en pixels.

### `useBackToTop` {#usebacktotop}

Retourne l'état de visibilité et un gestionnaire de retour en haut de page.
Le seuil est un argument positionnel — une chaîne `'NN%'` (progression du
défilement) ou un nombre de pixels (distance depuis le bas) ; `'90%'` par défaut :

```tsx
const { isVisible, onBackToTop } = useBackToTop('90%');
{isVisible && <Fab onClick={onBackToTop} />}
```

### `useImageDimensions` {#useimagedimensions}

```tsx
const { dimensions, loading, error } = useImageDimensions(src);
// dimensions: { width, height, aspectRatio } | null
```

## Visibilité et focus {#visibility--focus}

### `useIntersectionObserver` {#useintersectionobserver}

Le hook retourne la fonction de rappel `ref` à attacher (il ne prend pas de ref en argument) :

```tsx
const { ref, isIntersecting } = useIntersectionObserver({
  threshold: 0.5,
  rootMargin: '100px',
  triggerOnce: true,
});

<div ref={ref}>{isIntersecting && <Image src={src} />}</div>
```

Retourne `{ ref, entry, isIntersecting, disconnect }`. Base idéale pour
les modèles de chargement différé (lazy-loading).

### `useInfiniteScroll` {#useinfinitescroll}

Prend une fonction de récupération de page (et non une configuration `hasMore`/`onLoadMore`)
et gère lui-même l'état de pagination :

```tsx
const { items, isFetchingMore, hasNextPage, fetchNextPage, sentinelRef } =
  useInfiniteScroll<Row>(
    async ({ cursor, pageSize }) => {
      const res = await api.list({ cursor, limit: pageSize });
      return { items: res.rows, pageInfo: { hasNextPage: res.hasMore, endCursor: res.next } };
    },
    { pageSize: 20 },
  );

<>
  {items.map(i => <Row key={i.id} {...i} />)}
  <div ref={sentinelRef}>{isFetchingMore && <Spinner />}</div>
</>
```

La fonction de récupération retourne `{ items, pageInfo: { hasNextPage, endCursor } }` ;
le hook aplatit les pages dans `items` et charge automatiquement la suite
lorsque `sentinelRef` entre dans le champ d'intersection. À utiliser avec
modération — la pagination reste plus ergonomique que le défilement infini
pour la plupart des applications.

### `useFocusTrap` {#usefocustrap}

Le hook retourne `{ ref, focusFirst, focusLast }` — déstructurez `ref`.
L'option d'activation est `enabled` (et non `active`) :

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

Piège la navigation par tabulation à l'intérieur du conteneur (options :
`enabled`, `autoFocus`, `restoreFocus`, `focusableSelector`). Les composants
modale, tiroir et dialogue l'utilisent en interne.

### `useKeyboardShortcut` {#usekeyboardshortcut}

Le raccourci est un objet descripteur `{ key, ctrl?, shift?, alt?, meta? }`
(un par appel), et non une chaîne `'cmd+k'` ou un tableau :

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true` correspond à Ctrl ou Cmd. Définissez `ignoreInputs: true` pour
désactiver le raccourci lorsque le focus se trouve dans un élément input /
textarea / contenteditable (désactivé par défaut) ; `enabled` active ou
désactive complètement l'écouteur.

## Interaction {#interaction}

### `useDoubleClick` {#usedoubleclick}

Distingue un clic simple d'un double-clic (délai intégré afin que les clics
simples ne se déclenchent qu'après la fenêtre de double-clic). Les options sont
`click`, `doubleClick`, `timeout` ; le hook retourne un unique gestionnaire de clic :

```tsx
const handleClick = useDoubleClick({
  click:       () => select(item),
  doubleClick: () => navigate(`/items/${item.id}`),
  timeout:     250,
});

<div onClick={handleClick} />
```

### `useLazyQuery` {#uselazyquery}

Déclenche une requête à la demande plutôt qu'au montage. Passez une fonction
de requête ; appelez `query(variables)` pour l'exécuter :

```tsx
const { query, data, isLoading, isSuccess } = useLazyQuery(
  (q: string) => searchApi(q),
  { cacheTime: 60_000 },
);

<>
  <SearchInput value={q} onChange={setQ} debounce={300} />
  <Button onClick={() => query(q)}>Search</Button>
  {isSuccess && <Results items={data!.items} />}
</>
```

Retourne `{ data, error, isLoading, isSuccess, isError, isCalled,
isFetching, isRefetching, query, refetch, reset, setData }` avec les options
facultatives `cacheTime` / `staleTime` / `retry`.

### `useMutation` (celui de Prism) {#usemutation-prisms}

```tsx
// useMutation(mutationFn, options) — mutationFn is the first positional arg.
const save = useMutation(
  (data) => api.save(data),
  {
    onMutate:  (data) => { setLocal(data); toast.info('Saving…'); },      // optimistic update
    onSuccess: () => toast.success('Saved'),
    onError:   (e) => { setLocal(previous); toast.error(`Save failed: ${e.message}`); }, // rollback
  },
);

<Button onClick={() => save.mutate(values)} disabled={save.isLoading}>
  Save
</Button>
```

Le `useMutation` de Prism retourne `{ mutate, isLoading, isSuccess, isError,
isIdle, data, error, reset }` — effectuez les mises à jour optimistes dans
`onMutate` et annulez-les dans `onError` (il n'existe pas d'options séparées
`optimistic`/`rollback`).

Pour les mutations RPC, privilégiez `useMutation` de
`@omnitron-dev/netron-react` — il s'intègre au cache.
La version de Prism est destinée aux opérations non RPC.

### `usePopoverHover` {#usepopoverhover}

État d'ouverture d'un popover géré au survol. Retourne la ref du déclencheur,
les gestionnaires d'ouverture/fermeture et l'élément d'ancrage (pas de groupes
`triggerProps` / `popoverProps`) :

```tsx
const { open, anchorEl, onOpen, onClose, elementRef } =
  usePopoverHover<HTMLDivElement>();

<Box ref={elementRef} onMouseEnter={onOpen} onMouseLeave={onClose}>
  <Avatar />
</Box>
<Popover open={open} anchorEl={anchorEl} onClose={onClose}>
  <UserCard />
</Popover>
```

### `usePasswordVisibility` {#usepasswordvisibility}

Retourne `{ visible, toggle, show, hide, type }` (état et helpers, et non un
bouton préconstruit). Reliez `type` et `toggle` à votre propre élément décoratif :

```tsx
const { type, visible, toggle } = usePasswordVisibility();

<TextField
  type={type}
  slotProps={{
    input: {
      endAdornment: (
        <IconButton onClick={toggle} aria-label="Toggle password visibility">
          {visible ? <VisibilityOff /> : <Visibility />}
        </IconButton>
      ),
    },
  }}
/>
```

## SSR et isomorphisme {#ssr--isomorphism}

### `useIsomorphicLayoutEffect` {#useisomorphiclayouteffect}

`useLayoutEffect` côté client ; `useEffect` côté serveur — évite les
avertissements SSR :

```tsx
useIsomorphicLayoutEffect(() => {
  // DOM measurement / sync state
}, [deps]);
```

À utiliser chaque fois que votre effet nécessite une exécution synchrone
après le rendu et que vous utilisez le SSR.

## Hooks utilisés en interne par les composants {#hooks-used-internally-by-components}

Ceux-ci sont exposés mais généralement consommés via le composant
correspondant :

| Hook | Composant / domaine |
| ---- | --------- |
| `useMenu` | `<Menu>` (depuis `@omnitron-dev/prism`) |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` — ouverture et index uniquement ; le composant gère son propre zoom |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>` (depuis `/core`) |
| `useSettingsStore` | réglages / mode de thème / densité (depuis `/state`) |
| `useLayoutContext` | mises en page (depuis `/layouts`) |

`useCarousel` est volontairement absent de ce tableau. Il exporte l'état du
carrousel — index, bornes, lecture automatique — pour un curseur que vous
affichez vous-même, et il ne pilote **pas** `<Carousel>` : ce composant
conserve sa propre copie du même état et n'accepte aucune prop contrôlée,
donc rien de ce que vous faites avec le hook ne peut le déplacer. Utilisez
l'un ou l'autre.

Le mode sombre est piloté via `useSettingsStore` (`mode`, `setMode`,
`toggleMode`) — il n'existe pas de hook `useColorMode`. `<ConfirmDialog>` et
`<CommandPalette>` sont uniquement des composants (sans hook `use*` associé).

## Modèles de composition {#composition-patterns}

Les hooks se composent librement :

```tsx
function ProductGrid({ filters }: { filters: ProductFilters }) {
  const { items, isFetchingMore, fetchNextPage, sentinelRef } =
    useInfiniteScroll<Product>(
      async ({ cursor, pageSize }) => {
        const res = await api.list({ ...filters, cursor, limit: pageSize });
        return { items: res.items, pageInfo: { hasNextPage: res.hasMore, endCursor: res.nextCursor } };
      },
      { pageSize: 24 },
    );

  return (
    <Stack>
      <Grid>
        {items.map(p => <ProductCard key={p.id} {...p} />)}
      </Grid>
      <div ref={sentinelRef}>
        {isFetchingMore && <Spinner />}
      </div>
    </Stack>
  );
}
```

## Également exportés {#also-exported}

Les autres hooks exportés depuis `@omnitron-dev/prism/hooks` sont répertoriés ci-dessous avec leurs signatures afin que chaque hook exporté puisse être trouvé directement.

### État {#state}

| Hook | Signature | Rôle |
| ---- | --------- | ---- |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | Un booléen doté de `setTrue` / `setFalse` / `toggle`, pour l'état d'ouverture/fermeture dont chaque boîte de dialogue a besoin |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | `setState` avec mises à jour partielles, comme dans un composant classe |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | État de sélection multiple — sélectionner, désélectionner, basculer, tout sélectionner |
| `usePrevious` | `<T>(value: T): T \| undefined` | La valeur issue du rendu précédent |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | Copie avec un indicateur `copied` qui se réinitialise automatiquement |

### Minuteurs et cycle de vie {#timers-and-lifecycle}

| Hook | Signature | Rôle |
| ---- | --------- | ---- |
| `useCountdown` | `(options: UseCountdownOptions)` | Compte à rebours à partir d'une durée ; voir également `useCountdownDate` / `useCountdownSeconds` ci-dessus |
| `useTimeout` | `(callback: () => void, delay: number)` | `setTimeout` qui résiste aux changements de fonction de rappel et se nettoie au démontage |
| `useDebounce` | `<T>(value: T, delay = 500): T` | Applique un anti-rebond (debounce) à une valeur réactive et n'émet qu'après `delay` ms d'inactivité |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay: 500)` | Applique un anti-rebond à l'appel, là où `useDebounce` l'applique à la valeur |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number)` | L'équivalent pour fonction de rappel de `useThrottle` |
| `useInterval` | `(callback: () => void, delay: number \| null)` | `setInterval` qui résiste aux changements de fonction de rappel ; **`null` le met en pause** plutôt que d'imposer un hook conditionnel |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | Ajoute un écouteur et le supprime au démontage, typé selon le nom de l'événement |
| `useIsClient` | `(): UseIsClientReturn` | Faux pendant le SSR et le premier rendu, vrai ensuite — la garde d'hydratation |
| `useMounted` | `(): UseMountedReturn` | Indique si le composant est toujours monté — pour sécuriser les traitements asynchrones à leur achèvement |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | `useLayoutEffect` qui ignore le premier rendu |

### Mise en page et dimensionnement {#layout-and-sizing}

| Hook | Signature | Rôle |
| ---- | --------- | ---- |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | Le point de rupture actuel sous forme d'une valeur unique |
| `useBreakpoints` | `(): UseBreakpointsReturn` | L'état de chaque point de rupture en une seule fois — utilisez-le lorsqu'un composant s'adapte à plusieurs seuils |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | Même comportement, sous forme d'un ensemble de booléens sur lesquels baser des conditions |
| `useMediaQuery` | `(query: string): boolean` | Une requête média unique |
| `useResponsiveQuery` | `(query: string): UseResponsiveQueryReturn` | Une requête média avec son état de correspondance détaillé |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | Verrouille le défilement de `body` — idéal pour une fenêtre modale |
| `useScrollToTop` | `(options?: { threshold?: number })` | `scrollToTop` accompagné d'un indicateur précisant si le bouton doit s'afficher |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | Dimensions de plusieurs images simultanément |

### Pointeur et clavier {#pointer-and-keyboard}

| Hook | Signature | Rôle |
| ---- | --------- | ---- |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void)` | Se déclenche lorsqu'un clic survient en dehors de la référence retournée |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | Ancre et état d'ouverture pour une infobulle contextuelle (popover), sans composant dédié |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Touche Entrée, au-dessus de `useKeyboardShortcut` |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Touche Échap, au-dessus de `useKeyboardShortcut` |

Les hooks mentionnés sur d'autres pages — `useSnackbar`, `useLightbox`, `useCarousel`, `useChart`, `useMenu`, `usePrismContext`, `useOverlayFocusReturn`, `useLayoutContext`, `useSettingsStore` — sont exportés depuis `/components`, `/core`, `/layouts` et `/state` plutôt que depuis `/hooks`, ce qui explique leur absence de cette liste.

## Voir aussi {#see-also}

- [Catalogue des composants](./components.md) — composants associés à ces hooks
- [Formulaires](./forms.md) — hooks utilisés dans les modèles de formulaires
- [Hooks netron-react](../netron/react.md) — hooks spécifiques aux appels RPC (utilisez ceux-ci, et non ceux de cette page, pour récupérer des données depuis un backend Titan)
