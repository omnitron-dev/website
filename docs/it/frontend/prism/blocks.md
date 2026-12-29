---
sidebar_position: 3
id: "it/frontend/prism/blocks"
slug: "/it/docs/frontend/prism/blocks"
title: "Blocchi"
description: "Compositi a pagina intera: inseriscine uno, riempi gli slot e pubblica subito una schermata."
locale: "it"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "bc5ba640b872dcbb"
---

# Blocchi {#blocks}

I blocchi si collocano un livello sopra i [layout](./layouts.md) e i componenti.
Sono compositi di livello superiore — form di autenticazione + guard, un
pannello dashboard richiudibile, una data-grid completa — da inserire
in una rotta, collegare alle proprie callback dati e rilasciare.

Importa `AuthBlock`, `DashboardBlock` e `DataGridBlock` da `@omnitron-dev/prism/blocks`.

## `AuthBlock` — form di autenticazione e route guard {#authblock}

`AuthBlock` è un **namespace** di form di autenticazione pronti all'uso —
`AuthBlock.Login`, `AuthBlock.Register`, `AuthBlock.ForgotPassword`,
`AuthBlock.ResetPassword`, `AuthBlock.VerifyCode` (gli stessi
componenti sono esportati anche singolarmente come `LoginForm`,
`RegisterForm`, ecc.). Non esiste un unico componente `<AuthBlock mode="…">`:
renderizza il form di cui hai bisogno e collega il relativo `onSubmit`:

```tsx
import { AuthBlock } from '@omnitron-dev/prism/blocks';

function SignInPage() {
  return (
    <AuthBlock.Login
      onSubmit={async ({ email, password, rememberMe }) => {
        await authService.signIn({ email, password });
        navigate('/');
      }}
      showRememberMe
      showForgotPassword
      onForgotPassword={() => navigate('/recover')}
      showSocialLogin
      socialProviders={[
        { id: 'google', name: 'Google', icon: <GoogleIcon />, onClick: oauthGoogle },
        { id: 'github', name: 'GitHub', icon: <GithubIcon />, onClick: oauthGithub },
      ]}
    />
  );
}
```

<PrismExample example="auth-login" deferred="true" hydrate="visible" locale="it" />

### I form {#the-forms}

| Membro (namespace) | Export standalone | Payload di invio |
| ------------------ | ----------------- | ---------------- |
| `AuthBlock.Login` | `LoginForm` | `{ email, password, rememberMe? }` |
| `AuthBlock.Register` | `RegisterForm` | `RegisterFormData` |
| `AuthBlock.ForgotPassword` | `ForgotPasswordForm` | `{ email }` |
| `AuthBlock.ResetPassword` | `ResetPasswordForm` | `ResetPasswordFormData` |
| `AuthBlock.VerifyCode` | `VerifyCodeForm` | `{ code }` |

### Prop comuni dei form {#common-form-props}

| Prop | Tipo | Note |
| ---- | ---- | ---- |
| `onSubmit` | `(data) => Promise<void> \| void` | Gestore dell'invio del form |
| `loading` | `boolean` | Disabilita e mostra l'avanzamento. Opzionale — vedi sotto |
| `disabled` | `boolean` | Disabilita il form |
| `schema` | `z.ZodSchema` | Sovrascrive la validazione Zod predefinita |
| `labels` | override delle etichette per singolo campo | Personalizzazione i18n / testi |
| `sx` | `SxProps<Theme>` | Stili per il wrapper del form |
| `slotProps` | `{ wrapper, submitButton, textField }` | Override degli slot MUI |

I form usano internamente react-hook-form + Zod: ottieni gratuitamente la
validazione dell'email e gli errori a livello di singolo campo.

**Non è necessario passare `loading` per evitare un doppio invio.**
Il form attende il tuo `onSubmit` e si appoggia al flag `isSubmitting`
di react-hook-form, quindi ogni controllo rimane disabilitato finché la
promise è in sospeso. Passa `loading` quando il *parent* gestisce uno stato
in sospeso che il form non può vedere — ad esempio un redirect eseguito dopo
il login, in cui il pulsante deve restare disabilitato anche dopo la risoluzione
di `onSubmit`.

**I messaggi di errore di `onSubmit` vengono mostrati dopo essere stati sanitizzati.**
Una rejection viene catturata e il relativo messaggio viene renderizzato sopra il form,
a meno che non sembri contenere dettagli interni — uno stack frame, un errno, un frammento SQL,
un percorso di file o il valore di una credenziale esposta. Il controllo viene eseguito sul *valore*,
quindi messaggi come "Password must contain at least 2 digits" e "Reset token expired"
raggiungono l'utente; `password=hunter2` e un JWT invece no.

### Prop per singolo form {#per-form-props}

| Form | Prop | Note |
| ---- | ---- | ---- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | `showRememberMe` e `showForgotPassword` hanno valore predefinito `true` |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | `showNameFields` ha valore predefinito `false`; `requireTerms` ha valore predefinito `true` |
| Register / ResetPassword | `minPasswordLength` | Alimenta lo schema predefinito (valore predefinito `8`) |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | Valore predefinito 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | Secondi prima che il pulsante di reinvio venga riabilitato (valore predefinito 60) |

Il reinvio è protetto da un secondo clic mentre la prima richiesta è
ancora in corso, così un doppio clic invia un solo codice invece di due — un aspetto
importante su un endpoint soggetto a rate limit, dove il secondo tentativo è quello che
blocca l'utente fuori dal flusso che sta completando.

### Route guard {#route-guards}

Il blocco esporta inoltre delle route guard componibili (ciascuna accetta un
hook `useAuth` così da poter collegare il proprio auth store):

```tsx
import { AuthGuard, GuestGuard, RoleBasedGuard }
  from '@omnitron-dev/prism/blocks';

<AuthGuard useAuth={useAuth} onUnauthenticated={() => navigate('/sign-in')}>
  <Dashboard />
</AuthGuard>

<RoleBasedGuard
  useAuth={useAuth}
  roles={['admin', 'moderator']}
  roleMatchStrategy="any"
  accessDeniedComponent={<Forbidden />}
>
  <AdminPanel />
</RoleBasedGuard>
```

`AuthGuard` accetta anche `loadingComponent` e `unauthenticatedComponent`;
`GuestGuard` accetta `loadingComponent`, `onAuthenticated` e
`authenticatedComponent`; `RoleBasedGuard` accetta inoltre
`permissionStrategy` (`'any' | 'all'`, valore predefinito `'all'`),
`requireEmailVerified` (valore predefinito `false`) e `onAccessDenied` (invocato con
`'not_authenticated' | 'missing_role' | 'missing_permission' | 'email_not_verified'`).

Gli helper `hasRole`, `hasPermission` e `createConditionalRender`
sono esportati per i controlli inline. `hasRole` e `hasPermission` adottano un approccio fail-closed:
passare un array richiesto vuoto (`[]`) restituisce sempre `false`.

## `<DashboardBlock>` — pannello contenuti richiudibile {#dashboardblock--collapsible-content-panel}

Usa `DashboardBlock` per una sezione con titolo che carica, fallisce o si richiude indipendentemente dai blocchi adiacenti. Fornisci il contenuto e inserisci i comandi secondari in `actions`.

```tsx
import Button from '@mui/material/Button';
import { DashboardBlock } from '@omnitron-dev/prism/blocks';

function RequestsPanel({ count, loading, onRefresh }: {
  count: number;
  loading: boolean;
  onRefresh: () => void;
}) {
  return (
    <DashboardBlock
      title="Requests"
      subtitle="Last 24 hours"
      actions={<Button onClick={onRefresh}>Refresh</Button>}
      loading={loading}
      collapsible
    >
      {count.toLocaleString()} requests
    </DashboardBlock>
  );
}
```

<PrismExample example="dashboard-block" deferred="true" hydrate="visible" locale="it" />

| Prop | Tipo | Scopo |
| ---- | ---- | ----- |
| `title` / `subtitle` | `string` | Testo dell'intestazione |
| `icon` | `ReactNode` | Icona iniziale dell'intestazione |
| `actions` | `ReactNode` | Slot in alto a destra nell'intestazione |
| `children` | `ReactNode` | Corpo del pannello |
| `footer` | `ReactNode` | Slot del footer |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | Stile visivo |
| `loading` | `boolean` | Mostra lo skeleton di caricamento |
| `loadingConfig` | `LoadingConfig` | Override di skeleton/loader (`skeleton`, `skeletonRows`, `loadingComponent`) |
| `error` | `boolean` | Mostra lo stato di errore (`errorConfig`) |
| `errorConfig` | `ErrorConfig` | Configurazione UI per l'errore (`message`, `onRetry`, `errorComponent`) |
| `empty` | `boolean` | Mostra lo stato vuoto (`emptyConfig`) |
| `emptyConfig` | `EmptyConfig` | Configurazione UI per lo stato vuoto (`title`, `description`, `icon`, `action`, `emptyComponent`) |
| `labels` | `DashboardBlockLabels` | Override dei testi (`error`, `retry`, `expand`, `collapse`) |
| `catchErrors` | `boolean` | Avvolge il corpo in un `<ErrorBoundary>` interno con riprova; valore predefinito `true` |
| `disablePadding` | `boolean` | Rimuove il padding del corpo; valore predefinito `false` |
| `footerDivider` | `boolean` | Renderizza il divisore sopra `footer`; valore predefinito `true` |
| `collapsible` | `boolean` | Abilita i controlli di chiusura/espansione; valore predefinito `false` |
| `defaultCollapsed` | `boolean` | Stato iniziale per un blocco non controllato |
| `mountOnEnter` | `boolean` | Monta alla prima espansione e mantiene lo stato nelle chiusure successive |
| `slotProps` | `{ header?, content?, footer? }` | Override degli slot, incluso `slotProps.header.headingComponent` (`h1`–`h6`) |
| `collapsed` / `onCollapseChange` | `boolean` / callback | Stato controllato e variazioni richieste |
| `sx` | `SxProps<Theme>` | Stili per il contenitore del blocco |

A partire da Prism 0.4.13, il titolo e la freccia chevron formano un unico pulsante. Clicca su uno dei due, tocca la riga dell'intestazione oppure focalizzala con Tab e premi Invio o Spazio. Tab si sposta poi sulle azioni secondarie come **Refresh**, che mantengono il pannello nel suo stato attuale. Gli screen reader annunciano il titolo e lo stato di espansione. La stessa versione introduce `mountOnEnter` e `slotProps.header.headingComponent`.

`DashboardBlockHeader`, `DashboardBlockContent` e
`DashboardBlockFooter` sono esportati per una composizione completamente personalizzata,
e `useDashboardBlock` gestisce lo stato di chiusura, caricamento ed errore (inclusi
`actions.setLoading()`, `actions.setError()`, `actions.clearError()` e
`actions.reset()`). Nota che `EmptyConfig` e `DashboardBlockLabels` sono
esportati dal modulo interno del componente anziché essere riesportati dal
barrel `@omnitron-dev/prism/blocks`.

Capacità e stato sono separati: senza `collapsible`, il blocco rimane
espanso, non renderizza alcun pulsante di chiusura e ignora le azioni di chiusura dal context, anche
se è stato fornito uno stato chiuso. Le intestazioni personalizzate leggono lo stesso flag `collapsible`
da `useDashboardBlockContext`. Un blocco abilitato richiude l'intero
corpo, inclusi gli stati di caricamento, errore e vuoto; la sua intestazione resta disponibile.

Usa `defaultCollapsed` per lo stato interno, oppure abbina `collapsed` a
`onCollapseChange` per uno stato gestito dal chiamante. La callback segnala le modifiche
richieste in entrambe le modalità. L'hook pubblico fornisce le prop di stato, quindi abilita
esplicitamente la capacità quando ne fai lo spread:

```tsx
import { DashboardBlock, useDashboardBlock } from '@omnitron-dev/prism/blocks';

function ActivityPanel() {
  const { blockProps } = useDashboardBlock({ defaultCollapsed: false });
  return (
    <DashboardBlock title="Activity" collapsible {...blockProps}>
      <ActivityFeed />
    </DashboardBlock>
  );
}
```

I controlli esterni possono usare `actions.expand()`, `actions.collapse()` e
`actions.toggleCollapse()` dell'hook per aggiornare quello stesso stato controllato.

## `<DataGridBlock>` — tabella filtrabile / ordinabile / impaginata {#datagridblock--filterable--sortable--paginated-table}

Il blocco più utilizzato. Avvolge **MUI X DataGrid** e aggiunge una
toolbar, azioni per riga, selezione e stati vuoto/errore dietro
un'unica API basata su prop. Le colonne sono `GridColDef` di MUI e le righe vengono passate
direttamente tramite la prop `rows`:

```tsx
import { DataGridBlock } from '@omnitron-dev/prism/blocks';

type UserRow = { id: string; email: string; role: string; status: string; createdAt: string };

function UsersPage({ users, loading }: { users: UserRow[]; loading: boolean }) {
  return (
    <DataGridBlock<UserRow>
      rows={users}
      getRowId={(row) => row.id}
      loading={loading}
      columns={[
        { field: 'email',  headerName: 'Email', flex: 1, sortable: true },
        { field: 'role',   headerName: 'Role' },
        { field: 'status', headerName: 'Status',
          renderCell: (p) => <StatusChip status={p.value} /> },
        { field: 'createdAt', headerName: 'Created',
          renderCell: (p) => <span>{fDate(p.value)}</span> },
      ]}
      onRowClick={(params) => navigate(`/users/${params.id}`)}
      rowActions={[
        { key: 'edit',   label: 'Edit',   icon: <EditIcon />,  onClick: (row) => navigate(`/users/${row.id}/edit`) },
        { key: 'remove', label: 'Remove', icon: <TrashIcon />, color: 'error', onClick: handleRemove },
      ]}
      selection={{ enabled: true, checkboxSelection: true }}
      onSelectionChange={(model) => setSelected(model)}
      toolbar={{
        quickFilter:      { enabled: true, placeholder: 'Search by email' },
        export:           { csv: true },
        columnVisibility: { enabled: true },
        densitySelector:  true,
      }}
      pagination={{ defaultPageSize: 25, pageSizeOptions: [25, 50, 100] }}
      empty={{
        title:       'No users yet',
        description: 'Invite your first user.',
        action:      { label: 'Invite', onClick: onInvite },
      }}
    />
  );
}
```

<PrismExample example="data-grid-block" deferred="true" hydrate="visible" locale="it" />

### Colonne {#columns}

Le colonne sono `GridColDef` standard di MUI X — `field`, `headerName`,
`flex` / `width`, `sortable`, `renderCell`, `valueGetter`, ecc.
(Non un `ColumnDef` personalizzato.) La visibilità delle colonne è controllata tramite
`columnVisibilityModel` / `onColumnVisibilityChange`, oppure tramite il selettore
`columnVisibility` della toolbar. Una toolbar personalizzata o i figli degli slot dentro
`<DataGridBlock>` possono leggere lo stato della griglia tramite `useDataGridBlockContext()` da
`@omnitron-dev/prism/blocks`.

### Azioni per riga {#row-actions}

Quando per una riga sono visibili 1–2 azioni, `rowActions` renderizza degli `IconButton`
inline con `Tooltip`; quando sono visibili 3 o più azioni, vengono
raggruppate in un menu a discesa per singola riga. Ogni azione ha una chiave e riceve la
riga e l'evento di clic (usa `rowActionsWidth`, valore predefinito `80`, per regolare la
larghezza della colonna delle azioni):

```tsx
rowActions={[
  { key: 'edit',   label: 'Edit',   icon: <EditIcon />,  onClick: (row, e) => { /* … */ } },
  { key: 'view',   label: 'View',   icon: <EyeIcon />,   onClick: (row, e) => { /* … */ } },
  { key: 'remove', label: 'Remove', icon: <TrashIcon />, color: 'error',
    disabled: (row) => row.locked,
    divider: true,
    onClick: (row, e) => { /* … */ },
  },
]}
```

Le azioni supportano `disabled` / `hidden` (booleano o `(row) =>
boolean`), `color` e un `divider`. (Non esiste un campo predefinito
`confirm`: apri la tua `<ConfirmDialog>` da `onClick`.)

### Selezione e operazioni massive {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange` segnala il `GridRowSelectionModel` di MUI; pilota
la tua barra di azioni massive a partire da quella selezione.

### Configurazione della toolbar {#toolbar-config}

```typescript
interface DataGridToolbarConfig {
  show?:             boolean;
  quickFilter?:      { enabled?, placeholder?, debounceMs? };
  export?:           { csv?, excel?, print?, fileName? };
  columnVisibility?: { enabled?, defaultModel? };
  densitySelector?:  boolean;
  actions?:          ReactNode;          // custom toolbar actions
  startContent?:     ReactNode;          // left-aligned custom content
  endContent?:       ReactNode;          // right-aligned custom content
}
```

Per impostazione predefinita, tutti i controlli della toolbar (`quickFilter`, `columnVisibility`,
`densitySelector`, `export.csv`, `export.print`), `selection.enabled` e
`disableRowSelectionOnClick` hanno valore predefinito `true`, mentre `height` ha valore predefinito `500`.
`export.excel`, `export.fileName` e `columnVisibility.defaultModel` sono
dichiarati su `DataGridToolbarConfig` per compatibilità futura ma non sono collegati
a MUI X `DataGrid` nella `v0.4.43`; passa `columnVisibilityModel` o `slotProps`
direttamente su `<DataGridBlock>` quando hai bisogno di opzioni personalizzate di visibilità iniziale o esportazione.
Altre prop di `<DataGridBlock>` includono `error`, `errorMessage`,
`onRetry`, `density`, `autoHeight`, `height`, `hideFooter`, `rowHeight`,
`onRowDoubleClick`, `selectionModel`, `slots`, `slotProps` e i flag
`disableColumnMenu` / `disableColumnFilter` / `disableColumnSelector` /
`disableVirtualization`.

### Dati lato server — `useDataGridBlock` {#server-side-data--usedatagridblock}

Per paginazione, ordinamento e filtraggio gestiti dal server, usa l'hook `useDataGridBlock`:
passa un `fetcher` e collega lo stato e i gestori restituiti al blocco in
modalità di paginazione server. **Non** fare lo spread di `grid` direttamente su `<DataGridBlock>`:
`grid.error` è `Error | null`, mentre la prop `error` di `<DataGridBlock>` è un
`boolean` (converti con `error={!!grid.error}` e `errorMessage={grid.error?.message}`),
e `total`, `refresh` e `reset` non sono prop di `DataGridBlock`:

```tsx
import { DataGridBlock, useDataGridBlock } from '@omnitron-dev/prism/blocks';

function UsersPage() {
  const grid = useDataGridBlock({
    fetcher: async ({ page, pageSize, sortModel, filterModel, quickFilterValue }) => {
      const res = await usersService.list({ page, pageSize, sortModel, filterModel, q: quickFilterValue });
      return { rows: res.items, total: res.total };   // DataGridFetchResult
    },
    initialPageSize: 25,
  });

  return (
    <DataGridBlock
      columns={columns}
      rows={grid.rows}
      loading={grid.loading}
      pagination={{ mode: 'server', rowCount: grid.total }}
      paginationModel={grid.paginationModel}
      onPaginationChange={grid.onPaginationChange}
      sortModel={grid.sortModel}
      onSortChange={grid.onSortChange}
      filterModel={grid.filterModel}
      onFilterChange={grid.onFilterChange}
    />
  );
}
```

La toolbar applica i termini di ricerca separati da spazi a
`filterModel.quickFilterValues`. Le griglie lato client filtrano le righe immediatamente
dopo la finestra di debounce. Le griglie lato server passano gli stessi termini al fetcher,
con `quickFilterValue` disponibile come testo unito. Inoltra il
`signal` della richiesta al tuo client HTTP per annullare il lavoro superato. La griglia mostra
solo la risposta più recente, anche quando il server completa una richiesta precedente
in un secondo momento. Esc cancella la ricerca. Passa `toolbar={{ show: false }}` per ometterla.

L'hook accetta anche `initialSortModel`, `initialFilterModel`, `autoFetch`
(valore predefinito `true`) e `keepPreviousData` (valore predefinito `true`), e restituisce `error`
(`Error | null`), `refresh()` e `reset()`. Per dati lato client, è sufficiente passare
l'intero array `rows` e usare la modalità di paginazione predefinita (`'client'`).

## Quando usare un blocco rispetto alla composizione manuale {#when-to-use-a-block-vs-compose-your-own}

| Usa un blocco quando… | Componi i componenti quando… |
| ----------------------- | ---------------------------- |
| La schermata corrisponde a un pattern standard | Il layout differisce dal template |
| Vuoi coerenza tra molte schermate simili | La schermata è unica |
| La velocità di iterazione conta più del controllo | La precisione al pixel conta più della velocità |
| Stai realizzando interfacce di amministrazione / operatore | Stai realizzando una pagina di marketing / vetrina |

I blocchi sono composizioni di componenti pubblici + hook, quindi abbandonarli è economico. Se `<DataGridBlock>` non ti basta più, passa direttamente a `<DataGrid>` di MUI X (o a `<FilterToolbar>` + `<Table>` di Prism) senza modificare il resto della pagina.

## Import da subpath {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## Entry point per sole guardie {#guard-only-entry-point}

Usa `@omnitron-dev/prism/auth` quando hai bisogno delle guardie senza dipendenze da form o layout:

```tsx
import { RoleBasedGuard, hasPermission, type AuthState } from '@omnitron-dev/prism/auth';

function TerminalArea() {
  return (
    <RoleBasedGuard useAuth={useConsoleAuthorization} permissions={['OmnitronTerminal.open']}
      loadingComponent={<p>Checking access…</p>}
      accessDeniedComponent={<p>Access unavailable</p>}>
      <TerminalWorkspace />
    </RoleBasedGuard>
  );
}
```

Questo entry point esporta `AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender` e i relativi tipi. Le guardie sono indipendenti dal router. Fornisci un hook di autenticazione supportato dalla sessione dell'applicazione e dalla policy corrente del server. `RoleBasedGuard` valuta le autorizzazioni durante il rendering, in modo che i componenti figli revocati non possano apparire in un render obsoleto mentre un effect aggiorna lo stato. Le guardie UI non sostituiscono mai l'autorizzazione lato backend.

Omnitron utilizza questo entry point con le [capacità derivate da RPC](../../omnitron/access.md), preservando la stessa policy dei ruoli in Console e CLI.

## Vedi anche {#see-also}

- [Catalogo dei componenti](./components.md) — di cosa sono composti i blocchi
- [Layout](./layouts.md) — le shell che ospitano i blocchi
- [Form](./forms.md) — `<AuthBlock>` utilizza queste primitive
