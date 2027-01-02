---
sidebar_position: 6
id: "fr/frontend/prism/hooks-catalog"
slug: "/fr/docs/frontend/prism/hooks-catalog"
title: "Catalogue des hooks"
description: "Les 55 hooks React exportés depuis @omnitron-dev/prism/hooks."
locale: "fr"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "deb65e64719e63bb"
---

# Catalogue des hooks {#hooks-catalog}

`@omnitron-dev/prism/hooks` fournit les hooks utilisés en interne par les
composants et exposés pour votre code. Tous sont compatibles SSR grâce à
`useIsomorphicLayoutEffect` lorsque nécessaire.

```tsx
import { useArray, useAsync, useKeyboardShortcut } from '@omnitron-dev/prism/hooks';
```

## État et données {#state--data}

### `useArray<T>` {#usearrayt}

Opérations réactives sur les tableaux sans appels manuels à `setState` :

```tsx
const { value, push, removeAt, updateAt, clear } = useArray<Todo>([]);

<Button onClick={() => push({ id: '1', text: 'Buy milk' })}>Add</Button>
<Button onClick={() => removeAt(0)}>Remove first</Button>
<Button onClick={() => updateAt(0, { id: '1', text: 'Buy oat milk' })}>Update</Button>
<Button onClick={clear}>Clear</Button>
```

Le tableau actuel est `value` (et non `items`). Retourne :

| Membre | Effet |
| ------ | ----- |
| `value` | Tableau actuel |
| `setValue(items)` | Remplace tout le tableau |
| `push(item)` | Ajoute en fin de tableau |
| `pushMany(items)` | Ajoute plusieurs éléments en fin de tableau |
| `remove(itemOrPredicate)` | Supprime la première valeur ou le premier prédicat correspondant |
| `removeAt(index)` | Supprime à l'index |
| `removeWhere(pred)` | Supprime tous les éléments correspondant au prédicat |
| `updateAt(index, item)` | Remplace à l'index |
| `updateAtPartial(index, partial)` | Fusionne une mise à jour partielle à l'index |
| `updateWhere(pred, update)` | Met à jour tous les éléments correspondant au prédicat |
| `insertAt(index, item)` | Insère à l'index |
| `move(from, to)` | Réordonne |
| `swap(a, b)` | Échange deux index |
| `clear()` | Réinitialise à `[]` |
| `reset()` | Réinitialise à la valeur initiale |
| `reverse()` / `sort(cmp?)` | Réordonne sur place |

Plus des utilitaires sans mutation (`filter`, `find`, `findIndex`, `includes`) et
des lectures calculées (`length`, `isEmpty`, `first`, `last`).

### `useAsync<T>` {#useasynct}

État asynchrone sûr vis-à-vis du cycle de vie — gère le démontage pendant la requête.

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
Options : `{ initialData, immediate, onSuccess, onError }`. Si le démontage
a lieu avant la résolution, l'état n'est jamais mis à jour (aucun avertissement
de fuite mémoire). Pour une variante « fire-and-forget » sans suivi des données,
consultez `useAsyncFn` (`{ execute, loading, error }`).

### `useUpdateEffect` {#useupdateeffect}

`useEffect` qui ignore le premier rendu — utile pour « réagir au
changement de prop mais pas au montage initial » :

```tsx
useUpdateEffect(() => {
  track('filter.changed', { filter });
}, [filter]);
```

### `useSessionStorage<T>` / `useCookies` {#usesessionstoraget--usecookies}

Miroirs de stockage réactifs. Les deux retournent un objet (et non un tuple
`[value, setValue]`) :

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
survit aux rechargements au sein de la session d'onglet. `useCookies(key, initialState,
options)` retourne `{ state, setState, setField, resetState }` — il gère
une seule clé de cookie, pas une liste. Il s'associe à `useLocalStorage` (réexporté
depuis `@omnitron-dev/prism/hooks`), qui retourne un tuple `[value, setValue, removeValue]`
plutôt qu'un objet.

### `useConfigFromQuery` {#useconfigfromquery}

Synchronise la **configuration du thème** (preset / mode / primary / direction /
density / contrast) avec les paramètres de requête d'URL — pour des liens de
démonstration ou de prévisualisation partageables. Ce n'est pas un hook générique
d'état de requête piloté par schéma.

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

Les boutons Précédent et Suivant du navigateur mettent à jour `configFromUrl`. Pour
refléter les modifications effectuées depuis un panneau de paramètres, passez
`{ syncToUrl: true, values: currentSettings }`. Un lien partagé entrant prend le
dessus au montage. Les modifications préservent les autres paramètres de requête,
le fragment d'URL et l'état d'historique du routeur.

Paramètres reconnus : `preset`, `mode`, `primary` (hex), `dir`, `density`,
`contrast` (renommables via l'option `paramNames`). Pour un état de requête typé
arbitraire, analysez `URLSearchParams` vous-même ou utilisez un loader de routeur.

## Minuteurs et cycle de vie {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)` accepte une instance de `Date` (`placeholder`
par défaut : `'- -'`), s'actualise chaque seconde et retourne des chaînes à deux
chiffres. `useCountdownSeconds(n)` est un compte à rebours démarré manuellement
(idéal pour les minuteurs de renvoi d'OTP) — il reste à `n` jusqu'à ce que vous
appeliez `start()`.

### `useThrottle<T>` {#usethrottlet}

Régule une valeur qui change rapidement à au plus une mise à jour par `ms`
(3ᵉ argument optionnel `{ leading?: boolean; trailing?: boolean }`, tous deux à `true` par défaut) :

```tsx
const throttled = useThrottle(scrollY, 100);
```

Diffère du debounce — le throttle émet le front montant puis au plus
une valeur par fenêtre temporelle.

### `useOnlineStatus` {#useonlinestatus}

`navigator.onLine` réactif. Retourne un objet, et non un simple booléen :

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

Écoute les événements `online` + `offline` (compatible SSR via
`useSyncExternalStore`).

## Mise en page et dimensions {#layout--sizing}

### `useClientRect` {#useclientrect}

Rectangle englobant + dimensions de défilement. Le hook fournit la ref :

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

Les valeurs valent `0` par défaut (jamais null) et sont mises à jour lors du
redimensionnement ou du défilement. Accepte également des arguments optionnels
`(inputRef?, eventType?)` et retourne `scrollWidth`, `scrollHeight` et `update`.

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop, isLargeDesktop } = useWindowSize();
```

S'appuie sur `useSyncExternalStore` pour des instantanés SSR/hydratation
cohérents (`initialWidth` par défaut à `1200`, `initialHeight` par défaut à `800`),
avec un debounce interne (`100` ms par défaut) pour éviter les rendus excessifs ;
accepte l'argument optionnel `{ breakpoints?, debounce?, initialWidth?, initialHeight? }`
et expose des booléens de points de rupture alignés sur MUI (`isTablet: 600–899px`,
`isDesktop: >= 900px`, `isLargeDesktop: >= 1200px`).

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition` retourne les positions de défilement `x` / `y` (et non
`scrollX` / `scrollY`) ainsi que la direction et des indicateurs de bord.
`useScrollOffsetTop(defaultValue)` retourne `{ offsetTop, elementRef }` —
attachez `elementRef` pour suivre le décalage d'un élément plutôt qu'une
valeur fixe en pixels.

### `useBackToTop` {#usebacktotop}

Retourne l'état de visibilité + un gestionnaire de retour en haut (`{ isVisible,
onBackToTop, setIsVisible }`). Le seuil est un argument positionnel — une chaîne
`'NN%'` (progression du défilement) ou un nombre en pixels (distance depuis le bas) ;
`'90%'` par défaut, avec un 2ᵉ argument optionnel `debounce` (`false` par défaut) :

```tsx
const { isVisible, onBackToTop } = useBackToTop('90%');
{isVisible && <Fab onClick={onBackToTop} />}
```

### `useImageDimensions` {#useimagedimensions}

```tsx
const { dimensions, loading, error, retry } = useImageDimensions(src);
// dimensions: { width, height, aspectRatio } | null
// optional 2nd arg: { crossOrigin?, timeout?, immediate? }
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
le hook aplatit les pages dans `items` (et retourne également `pages`, `error`,
`isLoading`, `isEmpty`, `totalCount`, `refresh`, `reset`, `prependItems`,
`appendItems`, `removeItem` et `updateItem`) et charge automatiquement lorsque
`sentinelRef` entre dans le champ d'intersection. À utiliser avec modération — la
pagination reste plus ergonomique que le défilement infini pour la plupart des applications.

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

Piège la navigation par tabulation à l'intérieur du conteneur (options : `enabled`,
`autoFocus`, `restoreFocus`, `focusableSelector`). Les composants modal / drawer /
dialog l'utilisent en interne.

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
textarea / contenteditable (désactivé par défaut) ; `enabled` active ou désactive
entièrement l'écouteur.

## Interaction {#interaction}

### `useDoubleClick` {#usedoubleclick}

Distingue le simple clic du double clic (délai intégré pour que les simples clics
ne se déclenchent qu'après la fenêtre de double clic). Les options sont `click`,
`doubleClick`, `timeout` ; le hook retourne un unique gestionnaire de clic :

```tsx
const handleClick = useDoubleClick({
  click:       () => select(item),
  doubleClick: () => navigate(`/items/${item.id}`),
  timeout:     250,
});

<div onClick={handleClick} />
```

### `useLazyQuery` {#uselazyquery}

Déclenche une requête à la demande plutôt qu'au montage. Passez une fonction de
requête ; appelez `query(variables)` pour l'exécuter :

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
isFetching, isRefetching, query, refetch, reset, setData }` avec en option
`cacheTime` / `staleTime` / `retry`.

### `useMutation` (de Prism) {#usemutation-prisms}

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

Le `useMutation` de Prism retourne `{ mutate, mutateAsync, status, isLoading,
isSuccess, isError, isIdle, data, error, reset }` et accepte `onMutate`,
`onSuccess`, `onError`, `onSettled`, `retry` et `retryDelay` — effectuez les mises
à jour optimistes dans `onMutate` et annulez-les dans `onError` (il n'y a pas
d'options `optimistic`/`rollback` distinctes).

Pour les mutations RPC, privilégiez `useMutation` depuis
`@omnitron-dev/netron-react` — il s'intègre au cache.
La version de Prism est destinée aux opérations non-RPC.

### `usePopoverHover` {#usepopoverhover}

État d'ouverture de popover géré au survol. Retourne la ref du déclencheur + les
gestionnaires d'ouverture/fermeture + l'élément d'ancrage (sans objets groupés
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

Retourne `{ visible, toggle, show, hide, type }` (état + utilitaires, pas un bouton
préconstruit). Branchez `type` et `toggle` sur votre propre élément décoratif :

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

À utiliser dès que votre effet nécessite une exécution synchrone après rendu
et que vous utilisez le SSR.

## Hooks utilisés en interne par les composants {#hooks-used-internally-by-components}

Ces hooks sont exposés mais généralement utilisés via le composant
correspondant :

| Hook | Composant / domaine |
| ---- | ------------------- |
| `useMenu` | `<Menu>` (depuis `@omnitron-dev/prism`) |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` — ouverture et index uniquement ; le composant gère son propre zoom |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>` (depuis `/core`) |
| `useSettingsStore` | paramètres / mode de thème / densité (depuis `/state`) |
| `useLayoutContext` | mises en page (depuis `/layouts`) |

`useCarousel` est délibérément absent de ce tableau. Il exporte l'état du
carrousel — index, bornes, lecture automatique — pour un carrousel que vous affichez
vous-même, et il ne pilote **pas** `<Carousel>` : ce composant conserve sa propre
copie du même état et n'accepte aucune prop contrôlée, donc rien de ce que vous
faites avec le hook ne peut le déplacer. Utilisez l'un ou l'autre.

Le mode sombre est piloté via `useSettingsStore` (`mode`, `setMode`,
`toggleMode`) — il n'existe pas de hook `useColorMode`. `<ConfirmDialog>` et
`<CommandPalette>` sont uniquement des composants (aucun hook `use*` associé).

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

D'autres hooks exportés depuis `@omnitron-dev/prism/hooks` sont répertoriés
ci-dessous avec leurs signatures afin que chaque hook exporté puisse être trouvé directement.

### État {#state}

| Hook | Signature | Rôle |
| ---- | --------- | ---- |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | Retourne `{ value, onTrue, onFalse, onToggle, setValue }` pour gérer un état ouvert/fermé |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | `setState` avec mises à jour partielles, comme dans un composant de classe |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | État de sélection multiple — sélectionner, désélectionner, basculer, tout sélectionner |
| `usePrevious` | `<T>(value: T): T \| undefined` | La valeur du rendu précédent |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | Retourne `{ state: 'idle' \| 'success' \| 'error', copiedText, copy, reset }` ; `state` revient à `'idle'` après `resetTimeout` |

### Minuteurs et cycle de vie {#timers-and-lifecycle}

| Hook | Signature | Rôle |
| ---- | --------- | ---- |
| `useCountdown` | `(options: UseCountdownOptions)` | Compte à rebours à partir d'une durée ; voir aussi `useCountdownDate` / `useCountdownSeconds` ci-dessus |
| `useTimeout` | `(callback: () => void, delay: number)` | `setTimeout` qui résiste au changement de callback, se nettoie au démontage et retourne `{ reset, clear, isActive }` |
| `useDebounce` | `<T>(value: T, delay = 500): T` | Applique un debounce à une valeur réactive et n'émet qu'après `delay` ms d'inactivité |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay = 500)` | Retourne `{ debouncedCallback, cancel, flush }` |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number, options?)` | Retourne une fonction de rappel régulée (`options` : `{ leading?, trailing? }`) |
| `useInterval` | `(callback: () => void, delay: number \| null)` | `setInterval` qui résiste au changement de callback ; **`null` le met en pause** plutôt que d'exiger un hook conditionnel |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | Ajoute un écouteur d'événements et le supprime au démontage, typé par nom d'événement |
| `useIsClient` | `(): UseIsClientReturn` | Faux pendant le SSR et le premier rendu, vrai ensuite — le garde d'hydratation |
| `useMounted` | `(): { isMounted: () => boolean }` | Retourne le callback `{ isMounted }` pour sécuriser les opérations asynchrones (et non un simple booléen) |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | `useLayoutEffect` qui ignore le premier rendu |

### Mise en page et dimensions {#layout-and-sizing}

| Hook | Signature | Rôle |
| ---- | --------- | ---- |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | Le point de rupture actuel sous forme d'une seule valeur |
| `useBreakpoints` | `(): UseBreakpointsReturn` | L'état de tous les points de rupture à la fois — utilisez-le lorsqu'un composant dépend de plusieurs d'entre eux |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | La même chose, sous forme d'un ensemble de booléens sur lesquels brancher la logique |
| `useMediaQuery` | `(query: string \| ((theme: Theme) => string), options?): boolean` | Hook de media query MUI |
| `useResponsiveQuery` | `(query: string): boolean` | Basé sur `useSyncExternalStore` (`false` pendant le SSR), retournant un `boolean` brut via `window.matchMedia(query)` sans nécessiter de contexte de thème MUI |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | Verrouille le défilement du corps de page — ce dont une modale a besoin |
| `useScrollToTop` | `(options?: { threshold?: number })` | `scrollToTop` ainsi que l'indication d'affichage du bouton |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | Dimensions de plusieurs images à la fois |

### Pointeur et clavier {#pointer-and-keyboard}

| Hook | Signature | Rôle |
| ---- | --------- | ---- |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void, providedRef?)` | Se déclenche lorsqu'un clic survient en dehors de l'élément retourné (ou `providedRef`) |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | Ancre + état d'ouverture pour un popover, sans composant |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Touche Entrée, basé sur `useKeyboardShortcut` |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Touche Échap, basé sur `useKeyboardShortcut` |

Les hooks mentionnés sur d'autres pages — `useSnackbar`, `useLightbox`, `useCarousel`,
`useChart`, `useMenu`, `usePrismContext`, `useOverlayFocusReturn`,
`useLayoutContext`, `useSettingsStore` — sont exportés depuis `/components`,
`/core`, `/layouts` et `/state` plutôt que depuis `/hooks`, ce qui explique pourquoi ils
ne figurent pas dans cette liste.

## Voir aussi {#see-also}

- [Catalogue des composants](./components.md) — composants associés
  à ces hooks
- [Formulaires](./forms.md) — hooks utilisés dans les modèles de formulaires
- [Hooks netron-react](../netron/react.md) — hooks spécifiques au RPC
  (utilisez ceux-ci, et non ceux de cette page, pour récupérer des données depuis un backend Titan)
