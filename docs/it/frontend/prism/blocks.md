---
sidebar_position: 3
id: "it/frontend/prism/blocks"
slug: "/it/docs/frontend/prism/blocks"
title: "Blocchi"
description: "Compositi a pagina intera: inseriscine uno, riempi gli slot e rilascia una schermata."
locale: "it"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "22d600e497139bb6"
---

# Blocchi {#blocks}

I blocchi si collocano un livello sopra i [layout](./layouts.md) e i componenti.
Sono componenti compositi di livello più alto — form di autenticazione + guard, un
pannello dashboard comprimibile, una data-grid completa — che puoi inserire
in una route, collegare alle tue callback per i dati e rilasciare.

Importa `AuthBlock`, `DashboardBlock` e `DataGridBlock` da `@omnitron-dev/prism/blocks`.

## `AuthBlock` — form di autenticazione + route guard {#authblock}

`AuthBlock` è un **namespace** di form di autenticazione pronti all'uso —
`AuthBlock.Login`, `AuthBlock.Register`, `AuthBlock.ForgotPassword`,
`AuthBlock.ResetPassword`, `AuthBlock.VerifyCode` (gli stessi
componenti sono esportati anche singolarmente come `LoginForm`,
`RegisterForm`, ecc.). Non esiste un singolo componente `<AuthBlock mode="…">`:
renderizza il form di cui hai bisogno e collega il suo `onSubmit`:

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

| Membro (namespace) | Export singolo | Payload di invio |
| ------------------ | -------------- | ---------------- |
| `AuthBlock.Login` | `LoginForm` | `{ email, password, rememberMe? }` |
| `AuthBlock.Register` | `RegisterForm` | `RegisterFormData` |
| `AuthBlock.ForgotPassword` | `ForgotPasswordForm` | `{ email }` |
| `AuthBlock.ResetPassword` | `ResetPasswordForm` | `ResetPasswordFormData` |
| `AuthBlock.VerifyCode` | `VerifyCodeForm` | `{ code }` |

### Prop comuni dei form {#common-form-props}

| Prop | Tipo | Note |
| ---- | ---- | ---- |
| `onSubmit` | `(data) => Promise<void> \| void` | Handler di invio per il form |
| `loading` | `boolean` | Disabilita i controlli e mostra l'avanzamento. Opzionale — vedi sotto |
| `disabled` | `boolean` | Disabilita il form |
| `schema` | `z.ZodSchema` | Sovrascrive la validazione Zod integrata |
| `labels` | override delle etichette per singolo campo | Personalizzazione i18n / testi |
| `sx` | `SxProps<Theme>` | Stili per il wrapper del form |
| `slotProps` | `{ wrapper, submitButton, textField }` | Override degli slot MUI |

I form usano internamente react-hook-form + Zod: ottieni gratuitamente la
validazione delle email e gli errori a livello di campo.

**Non devi passare `loading` per evitare un doppio invio.**
Il form attende il tuo `onSubmit` e si affida al flag `isSubmitting`
di react-hook-form, quindi ogni controllo rimane disabilitato finché la
promise è in corso. Passa `loading` quando il *genitore* gestisce uno stato
di attesa che il form non può vedere — ad esempio un reindirizzamento eseguito
dopo l'accesso, in cui il pulsante deve rimanere disabilitato oltre la risoluzione di
`onSubmit`.

**I messaggi di errore provenienti da `onSubmit` vengono mostrati, previa sanitizzazione.** Un rejection
viene intercettato e il suo messaggio viene renderizzato sopra il form, a meno che non sembri
qualcosa di interno — uno stack frame, un errno, un frammento SQL, un
percorso di file o il valore di una credenziale esposta. Il controllo riguarda il *valore*, quindi
"Password must contain at least 2 digits" e "Reset token expired"
raggiungono l'utente; `password=hunter2` e un JWT no.

### Prop per singolo form {#per-form-props}

| Form | Prop | Note |
| ---- | ---- | ---- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | |
| Register / ResetPassword | `minPasswordLength` | Alimenta lo schema integrato |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | Predefinito 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | Secondi prima che il nuovo invio si riabiliti (predefinito 60) |

Il nuovo invio è protetto contro un secondo clic mentre la prima richiesta è
ancora aperta, quindi un doppio clic invia un solo codice anziché due — un aspetto
importante su un endpoint con rate limiting, dove il secondo tentativo è ciò che
blocca l'utente fuori dal flusso che sta completando.

### Route guard {#route-guards}

Il blocco esporta anche route guard componibili (ciascuna accetta un
hook `useAuth` per consentirti di collegare il tuo auth store):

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

Gli helper `hasRole` / `hasPermission` / `createConditionalRender`
sono esportati per i controlli inline.

## `<DashboardBlock>` — pannello di contenuto comprimibile {#dashboardblock--collapsible-content-panel}

Usa `DashboardBlock` per una sezione con titolo che si carica, fallisce o si comprime indipendentemente dalle sezioni adiacenti. Fornisci il contenuto e inserisci i comandi secondari in `actions`.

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
| `error` | `boolean` | Mostra lo stato di errore (`errorConfig`) |
| `collapsible` | `boolean` | Abilita i controlli di compressione; predefinito `false` |
| `defaultCollapsed` | `boolean` | Stato iniziale per un blocco non controllato |
| `mountOnEnter` | `boolean` | Monta alla prima espansione e mantiene lo stato nelle compressioni successive |
| `slotProps.header.headingComponent` | da `h1` a `h6` | Sceglie il livello semantico del titolo indipendentemente dalla dimensione visiva |
| `collapsed` / `onCollapseChange` | `boolean` / callback | Stato controllato e modifiche richieste |

A partire da Prism 0.4.13, il titolo e il chevron formano un unico pulsante. Fai clic su uno dei due, tocca la riga dell'intestazione oppure spostati su di essa con Tab e premi Invio o Spazio. Tab passa poi alle azioni secondarie come **Refresh**, che mantengono il pannello nel suo stato attuale. Gli screen reader annunciano il titolo e lo stato di espansione. La stessa versione aggiunge `mountOnEnter` e `slotProps.header.headingComponent`.

`DashboardBlockHeader`, `DashboardBlockContent` e
`DashboardBlockFooter` sono esportati per una composizione completamente personalizzata,
e `useDashboardBlock` gestisce lo stato di compressione/caricamento.

Capacità e stato sono separati: senza `collapsible`, il blocco rimane
espanso, non renderizza alcun pulsante di compressione e ignora le azioni di compressione del contesto, anche
se è stato fornito uno stato compresso. Le intestazioni personalizzate leggono lo stesso flag `collapsible`
da `useDashboardBlockContext`. Un blocco abilitato comprime l'intero
corpo, inclusi gli stati di caricamento, errore e vuoto; la sua intestazione rimane disponibile.

Usa `defaultCollapsed` per lo stato interno, oppure abbina `collapsed` con
`onCollapseChange` per uno stato gestito dal chiamante. La callback segnala le modifiche richieste
in entrambe le modalità. L'hook pubblico fornisce le prop di stato, quindi abilita
esplicitamente la capacità quando le applichi tramite spread:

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

## `<DataGridBlock>` — tabella filtrabile / ordinabile / paginata {#datagridblock--filterable--sortable--paginated-table}

Il blocco più usato. Incapsula **MUI X DataGrid** e aggiunge una
toolbar, azioni di riga, selezione e stati vuoto/errore dietro
un'unica API di prop. Le colonne sono `GridColDef` di MUI e le righe vengono passate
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

Le colonne sono normali `GridColDef` di MUI X — `field`, `headerName`,
`flex` / `width`, `sortable`, `renderCell`, `valueGetter`, ecc.
(Non un `ColumnDef` personalizzato.) La visibilità delle colonne è controllata tramite
`columnVisibilityModel` / `onColumnVisibilityChange`, oppure tramite il
selettore `columnVisibility` della toolbar. I figli della toolbar personalizzata o degli slot all'interno di
`<DataGridBlock>` possono leggere lo stato della griglia tramite `useDataGridBlockContext()` da
`@omnitron-dev/prism/blocks`.

### Azioni di riga {#row-actions}

`rowActions` renderizza un menu per ogni riga — ciascuna azione ha una chiave e riceve
la riga + l'evento:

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
boolean`), `color` e un `divider`. (Non esiste un campo
`confirm` integrato — apri il tuo `<ConfirmDialog>` da `onClick`.)

### Selezione e operazioni massive {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange` riporta il `GridRowSelectionModel` di MUI; pilota
la tua barra delle azioni massive a partire da quella selezione.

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

### Dati lato server — `useDataGridBlock` {#server-side-data--usedatagridblock}

Per paginazione/ordinamento/filtro guidati dal server, usa l'hook
`useDataGridBlock`: passa un `fetcher` e applica tramite spread il valore restituito
sul blocco (modalità di paginazione server):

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
`filterModel.quickFilterValues`. Le griglie client filtrano le proprie righe subito
dopo la finestra di debounce. Le griglie server passano gli stessi termini al fetcher,
con `quickFilterValue` disponibile come testo concatenato. Inoltra il
`signal` della richiesta al tuo client HTTP per annullare le operazioni superate. La griglia mostra
solo la risposta più recente, anche quando il server completa una richiesta precedente
in ritardo. Esc cancella la ricerca. Passa `toolbar={{ show: false }}` per ometterla.

L'hook restituisce anche `refresh()` e `reset()`. Per dati lato client,
passa semplicemente l'array completo `rows` e usa la modalità di paginazione predefinita
(`'client'`).

## Quando usare un blocco rispetto alla composizione manuale {#when-to-use-a-block-vs-compose-your-own}

| Scegli un blocco quando… | Componi i componenti quando… |
| ------------------------ | ---------------------------- |
| La schermata segue un pattern standard | Il layout differisce dal template |
| Vuoi coerenza tra molte schermate simili | La schermata è unica |
| La velocità di iterazione conta più del controllo | La precisione al pixel conta più della velocità |
| Stai costruendo interfacce admin / per operatori | Stai costruendo una pagina marketing / vetrina |

I blocchi sono composizioni di componenti pubblici + hook, quindi
uscirne è economico. Se `<DataGridBlock>` ti sta stretto, scendi direttamente
a `<DataGrid>` di MUI X (o `<FilterToolbar>` + `<Table>` di Prism)
senza modificare il resto della pagina.

## Importazione tramite subpath {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## Entry point solo per le guard {#guard-only-entry-point}

Usa `@omnitron-dev/prism/auth` quando ti servono le guard senza dipendenze da form o layout:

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

Questo entry point esporta `AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender` e i relativi tipi. Le guard sono indipendenti dal router. Fornisci un hook di autenticazione basato sulla sessione dell'applicazione e sulla policy server corrente. `RoleBasedGuard` valuta i permessi durante il rendering, quindi eventuali figli revocati non possono apparire in un render obsoleto mentre un effetto aggiorna lo stato. Le guard UI non sostituiscono mai l'autorizzazione lato backend.

Omnitron usa questo entry point con le [funzionalità derivate da RPC](../../omnitron/access.md), preservando la stessa policy dei ruoli in Console e CLI.

## Vedi anche {#see-also}

- [Catalogo dei componenti](./components.md) — di cosa sono composti
  i blocchi
- [Layout](./layouts.md) — contenitori che ospitano i blocchi
- [Form](./forms.md) — `<AuthBlock>` usa queste primitive
