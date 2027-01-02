---
sidebar_position: 3
id: "it/frontend/prism/blocks"
slug: "/it/docs/frontend/prism/blocks"
title: "Blocchi"
description: "Compositi a pagina intera: inseriscine uno, riempi gli slot e pubblica una schermata."
locale: "it"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "30a9c5c8bf9a2737"
---

# Blocchi {#blocks}

I blocchi si collocano un livello sopra i [layout](./layouts.md) e i componenti.
Sono compositi di livello più alto — form di autenticazione + guard, un
pannello dashboard richiudibile, una data-grid completa — che puoi inserire
in una route, collegare alle tue callback dei dati e pubblicare.

Importa `AuthBlock`, `DashboardBlock` e `DataGridBlock` da `@omnitron-dev/prism/blocks`.

## `AuthBlock` — form di autenticazione + route guard {#authblock}

`AuthBlock` è un **namespace** di form di autenticazione pronti all'uso —
`AuthBlock.Login`, `AuthBlock.Register`, `AuthBlock.ForgotPassword`,
`AuthBlock.ResetPassword`, `AuthBlock.VerifyCode` (gli stessi
componenti sono esportati anche singolarmente come `LoginForm`,
`RegisterForm`, ecc.). Non esiste un singolo componente `<AuthBlock mode="…">`
— renderizza il form che ti serve e collega il suo `onSubmit`:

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

| Membro (namespace) | Export standalone | Payload al submit |
| ------------------ | ----------------- | ----------------- |
| `AuthBlock.Login` | `LoginForm` | `{ email, password, rememberMe? }` |
| `AuthBlock.Register` | `RegisterForm` | `RegisterFormData` |
| `AuthBlock.ForgotPassword` | `ForgotPasswordForm` | `{ email }` |
| `AuthBlock.ResetPassword` | `ResetPasswordForm` | `ResetPasswordFormData` |
| `AuthBlock.VerifyCode` | `VerifyCodeForm` | `{ code }` |

### Prop comuni dei form {#common-form-props}

| Prop | Tipo | Note |
| ---- | ---- | ---- |
| `onSubmit` | `(data) => Promise<void> \| void` | Gestore dell'invio per il form |
| `loading` | `boolean` | Disabilita e mostra l'avanzamento. Opzionale — vedi sotto |
| `disabled` | `boolean` | Disabilita il form |
| `schema` | `z.ZodSchema` | Sovrascrive la validazione Zod integrata |
| `labels` | override delle etichette per singolo campo | i18n / personalizzazione dei testi |
| `sx` | `SxProps<Theme>` | Stili per il wrapper del form |
| `slotProps` | `{ wrapper, submitButton, textField }` | Override degli slot MUI |

I form usano internamente react-hook-form + Zod — ottieni gratuitamente la
validazione dell'email e gli errori a livello di campo.

**Non devi passare `loading` per impedire un doppio invio.**
Il form attende il tuo `onSubmit` e ripiega su `isSubmitting` di
react-hook-form, quindi ogni controllo rimane disabilitato finché la
promise è in sospeso. Passa `loading` quando il *genitore* gestisce uno stato
in sospeso che il form non può vedere — ad esempio un redirect eseguito dopo
l'accesso, in cui il pulsante deve restare disabilitato anche dopo la risoluzione di
`onSubmit`.

**I messaggi di errore provenienti da `onSubmit` vengono mostrati, sanitizzati.** Un rifiuto
viene intercettato e il relativo messaggio viene renderizzato sopra il form, a meno che non sembri
qualcosa di interno — uno stack frame, un errno, un frammento SQL, un
percorso file o un valore di credenziale trapelato. Il controllo avviene sul *valore*, quindi
"Password must contain at least 2 digits" e "Reset token expired"
raggiungono l'utente; `password=hunter2` e un JWT no.

### Prop specifici per form {#per-form-props}

| Form | Prop | Note |
| ---- | ---- | ---- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | `showRememberMe` e `showForgotPassword` hanno valore predefinito `true` |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | `showNameFields` ha valore predefinito `false`; `requireTerms` ha valore predefinito `true` |
| Register / ResetPassword | `minPasswordLength` | Alimenta lo schema integrato (predefinito `8`) |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | Predefinito 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | Secondi prima che il rinvio venga riabilitato (predefinito 60) |

Il rinvio è protetto contro un secondo clic mentre la prima richiesta è
ancora aperta, quindi un doppio clic invia un solo codice anziché due — aspetto
importante su un endpoint soggetto a rate limit, dove il secondo tentativo è quello che
blocca l'utente fuori dal flusso che sta completando.

### Route guard {#route-guards}

Il blocco esporta anche route guard componibili (ciascuno accetta un
hook `useAuth` così puoi collegare il tuo auth store):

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
`authenticatedComponent`; e `RoleBasedGuard` accetta inoltre
`permissionStrategy` (`'any' | 'all'`, predefinito `'all'`),
`requireEmailVerified` (predefinito `false`) e `onAccessDenied` (chiamato con
`'not_authenticated' | 'missing_role' | 'missing_permission' | 'email_not_verified'`).

Gli helper `hasRole`, `hasPermission` e `createConditionalRender`
sono esportati per i controlli inline. `hasRole` e `hasPermission` applicano il fail-closed:
passare un array richiesto vuoto (`[]`) restituisce sempre `false`.

## `<DashboardBlock>` — pannello contenuti richiudibile {#dashboardblock--collapsible-content-panel}

Usa `DashboardBlock` per una sezione con titolo che carica, fallisce o si richiude in modo indipendente dai suoi vicini. Fornisci il contenuto e inserisci i comandi secondari in `actions`.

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
| `icon` | `ReactNode` | Icona iniziale nell'intestazione |
| `actions` | `ReactNode` | Slot in alto a destra nell'intestazione |
| `children` | `ReactNode` | Corpo del pannello |
| `footer` | `ReactNode` | Slot del piè di pagina |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | Stile visivo |
| `loading` | `boolean` | Mostra lo skeleton di caricamento |
| `loadingConfig` | `LoadingConfig` | Override di skeleton/loader (`skeleton`, `skeletonRows`, `loadingComponent`) |
| `error` | `boolean` | Mostra lo stato di errore (`errorConfig`) |
| `errorConfig` | `ErrorConfig` | Configurazione UI di errore (`message`, `onRetry`, `errorComponent`) |
| `empty` | `boolean` | Mostra lo stato vuoto (`emptyConfig`) |
| `emptyConfig` | `EmptyConfig` | Configurazione UI stato vuoto (`title`, `description`, `icon`, `action`, `emptyComponent`) |
| `labels` | `DashboardBlockLabels` | Override dei testi (`error`, `retry`, `expand`, `collapse`) |
| `catchErrors` | `boolean` | Avvolge il corpo in un `<ErrorBoundary>` interno con retry; predefinito `true` |
| `disablePadding` | `boolean` | Rimuove il padding del corpo; predefinito `false` |
| `footerDivider` | `boolean` | Renderizza un divisore sopra `footer`; predefinito `true` |
| `collapsible` | `boolean` | Abilita i controlli di chiusura; predefinito `false` |
| `defaultCollapsed` | `boolean` | Stato iniziale per un blocco non controllato |
| `mountOnEnter` | `boolean` | Monta alla prima espansione e conserva lo stato alle chiusure successive |
| `slotProps` | `{ header?, content?, footer? }` | Override degli slot, incluso `slotProps.header.headingComponent` (`h1`–`h6`) |
| `collapsed` / `onCollapseChange` | `boolean` / callback | Stato controllato e modifiche richieste |
| `sx` | `SxProps<Theme>` | Stili per il contenitore del blocco |

A partire da Prism 0.4.13, il titolo e lo chevron formano un unico pulsante. Fai clic su uno dei due, tocca la riga dell'intestazione oppure spostati su di essa con Tab e premi Invio o Spazio. Tab passa poi alle azioni secondarie come **Refresh**, che mantengono il pannello nel suo stato corrente. Gli screen reader annunciano il titolo e lo stato di espansione. La stessa versione aggiunge `mountOnEnter` e `slotProps.header.headingComponent`.

`DashboardBlockHeader`, `DashboardBlockContent` e
`DashboardBlockFooter` sono esportati per una composizione completamente personalizzata insieme ai tipi
`EmptyConfig` e `DashboardBlockLabels`, mentre `useDashboardBlock` gestisce
lo stato di chiusura, caricamento ed errore (inclusi `actions.setLoading()`,
`actions.setError()`, `actions.clearError()` e `actions.reset()`).

Funzionalità e stato sono separati: senza `collapsible`, il blocco rimane
espanso, non renderizza alcun pulsante di chiusura e ignora le azioni di chiusura del contesto, anche
se è stato fornito uno stato chiuso. Le intestazioni personalizzate leggono lo stesso flag `collapsible`
da `useDashboardBlockContext`. Un blocco abilitato richiude l'intero
corpo, inclusi gli stati di caricamento, errore e vuoto; la sua intestazione rimane disponibile.

Usa `defaultCollapsed` per lo stato interno, oppure abbina `collapsed` a
`onCollapseChange` per uno stato gestito dal chiamante. La callback segnala le modifiche
richieste in entrambe le modalità. L'hook pubblico fornisce le prop di stato, quindi abilita la
funzionalità esplicitamente quando le applichi tramite spread:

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
`actions.toggleCollapse()` dell'hook per aggiornare lo stesso stato controllato.

## `<DataGridBlock>` — tabella filtrabile / ordinabile / paginata {#datagridblock--filterable--sortable--paginated-table}

Il blocco più utilizzato. Avvolge **MUI X DataGrid** e aggiunge una
toolbar, azioni di riga, selezione e stati vuoto/errore dietro
un'unica API a prop. Le colonne sono `GridColDef` di MUI e le righe vengono passate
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
`columnVisibility` della toolbar. I figli della toolbar personalizzata o degli slot dentro
`<DataGridBlock>` possono leggere lo stato della griglia tramite `useDataGridBlockContext()` da
`@omnitron-dev/prism/blocks`.

### Azioni di riga {#row-actions}

Quando 1–2 azioni sono visibili per una riga, `rowActions` vengono renderizzate inline come
`IconButton` con `Tooltip`; quando sono visibili 3 o più azioni, si
raggruppano in un menu a discesa per riga. Ogni azione ha una chiave e riceve la
riga e l'evento di clic (usa `rowActionsWidth`, predefinito `80`, per regolare la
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
boolean`), `color` e un `divider`. (Non esiste un campo `confirm` integrato
— apri il tuo `<ConfirmDialog>` da `onClick`.)

### Selezione e operazioni in blocco {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange` riporta il `GridRowSelectionModel` di MUI; gestisci
la tua barra delle azioni in blocco a partire da quella selezione.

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
`disableRowSelectionOnClick` sono impostati su `true`, mentre `height` è impostato su `500`.
`export.excel`, `export.fileName` e `columnVisibility.defaultModel` sono
dichiarati su `DataGridToolbarConfig` per compatibilità futura ma non sono collegati
a MUI X `DataGrid` nella `v0.4.48`; passa `columnVisibilityModel` o `slotProps`
direttamente su `<DataGridBlock>` quando ti servono visibilità iniziale o opzioni di esportazione
personalizzate. Tra le altre prop di `<DataGridBlock>` figurano `error`, `errorMessage`,
`onRetry`, `density`, `autoHeight`, `height`, `hideFooter`, `rowHeight`,
`onRowDoubleClick`, `selectionModel`, `slots`, `slotProps` e i flag
`disableColumnMenu` / `disableColumnFilter` / `disableColumnSelector` /
`disableVirtualization`.

### Dati lato server — `useDataGridBlock` {#server-side-data--usedatagridblock}

Per paginazione/ordinamento/filtro guidati dal server, usa l'hook `useDataGridBlock`:
passa un `fetcher` e collega lo stato e gli handler restituiti al blocco in
modalità di paginazione server. **Non** applicare direttamente lo spread di `grid` su `<DataGridBlock>`
— `grid.error` è `Error | null`, mentre la prop `error` di `<DataGridBlock>` è un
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
`filterModel.quickFilterValues`. Le griglie lato client filtrano le proprie righe subito
dopo la finestra di debounce. Le griglie lato server passano gli stessi termini al fetcher,
con `quickFilterValue` disponibile come testo unito. Inoltra il `signal` della
richiesta al tuo client HTTP per annullare il lavoro superato. La griglia visualizza
solo la risposta più recente, anche quando il server completa in seguito una richiesta
più vecchia. Esc cancella la ricerca. Passa `toolbar={{ show: false }}` per ometterla.

L'hook accetta anche `initialSortModel`, `initialFilterModel`, `autoFetch`
(predefinito `true`) e `keepPreviousData` (predefinito `true`), e restituisce `error`
(`Error | null`), `refresh()` e `reset()`. Per i dati lato client, passa semplicemente
l'intero array `rows` e usa la modalità di paginazione predefinita (`'client'`).

## Quando usare un blocco rispetto alla composizione manuale {#when-to-use-a-block-vs-compose-your-own}

| Scegli un blocco quando… | Componi i componenti quando… |
| ----------------------- | ------------------------ |
| La schermata segue un pattern standard | Il layout differisce dal template |
| Vuoi coerenza tra molte schermate simili | La schermata è unica |
| La velocità di iterazione conta più del controllo | La precisione al pixel conta più della velocità |
| Stai sviluppando interfacce di amministrazione / per operatori | Stai sviluppando una pagina marketing / vetrina |

I blocchi sono composizioni di componenti pubblici + hook, quindi
sostituirli è poco oneroso. Se `<DataGridBlock>` non ti basta più, passa direttamente a
`<DataGrid>` di MUI X (oppure a `<FilterToolbar>` + `<Table>` di Prism)
senza modificare il resto della pagina.

## Import da subpath {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## Entry point solo per i guard {#guard-only-entry-point}

Usa `@omnitron-dev/prism/auth` quando ti servono i guard senza dipendenze da form o layout:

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

L'entry point esporta `AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender` e i relativi tipi. I guard sono indipendenti dal router. Fornisci un hook di autenticazione basato sulla sessione dell'applicazione e sulla policy corrente del server. `RoleBasedGuard` valuta i permessi durante il rendering, evitando che eventuali componenti figli revocati possano comparire in un render obsoleto mentre un effect aggiorna lo stato. I guard della UI non sostituiscono mai l'autorizzazione sul backend.

Omnitron utilizza questo entry point con le [capacità derivate da RPC](../../omnitron/access.md), mantenendo la stessa policy sui ruoli nella Console e nella CLI.

## Vedi anche {#see-also}

- [Catalogo dei componenti](./components.md) — di cosa sono composti
  i blocchi
- [Layout](./layouts.md) — le shell che ospitano i blocchi
- [Form](./forms.md) — `<AuthBlock>` utilizza queste primitive
