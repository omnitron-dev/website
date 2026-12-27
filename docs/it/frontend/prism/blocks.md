---
sidebar_position: 3
id: "it/frontend/prism/blocks"
slug: "/it/docs/frontend/prism/blocks"
title: "Blocchi"
description: "Componenti compositi a pagina intera: inseriscili, riempi gli slot e pubblica una schermata."
locale: "it"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "776a5541088ddb55"
---

# Blocchi {#blocks}

I blocchi si collocano un livello sopra i [layout](./layouts.md) e i componenti.
Sono elementi compositi di livello superiore — moduli di autenticazione + guardie,
un pannello dashboard comprimibile, una data-grid completa — da inserire
in una rotta, collegare alle proprie callback per i dati e pubblicare.

Importa `AuthBlock`, `DashboardBlock` e `DataGridBlock` da `@omnitron-dev/prism/blocks`.

## `AuthBlock` — moduli di autenticazione e guardie di rotta {#authblock}

`AuthBlock` è un **namespace** di moduli di autenticazione pronti all'uso —
`AuthBlock.Login`, `AuthBlock.Register`, `AuthBlock.ForgotPassword`,
`AuthBlock.ResetPassword`, `AuthBlock.VerifyCode` (gli stessi
componenti sono esportati anche singolarmente come `LoginForm`,
`RegisterForm`, ecc.). Non esiste un unico componente `<AuthBlock mode="…">`:
renderizza il modulo di cui hai bisogno e collega il suo `onSubmit`:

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

### I moduli {#the-forms}

| Membro (namespace) | Export singolo | Payload di invio |
| ------------------ | -------------- | ---------------- |
| `AuthBlock.Login` | `LoginForm` | `{ email, password, rememberMe? }` |
| `AuthBlock.Register` | `RegisterForm` | `RegisterFormData` |
| `AuthBlock.ForgotPassword` | `ForgotPasswordForm` | `{ email }` |
| `AuthBlock.ResetPassword` | `ResetPasswordForm` | `ResetPasswordFormData` |
| `AuthBlock.VerifyCode` | `VerifyCodeForm` | `{ code }` |

### Prop comuni dei moduli {#common-form-props}

| Prop | Tipo | Note |
| ---- | ---- | ---- |
| `onSubmit` | `(data) => Promise<void> \| void` | Gestore di invio per il modulo |
| `loading` | `boolean` | Disabilita e mostra l'indicatore di avanzamento. Opzionale — vedi sotto |
| `disabled` | `boolean` | Disabilita il modulo |
| `schema` | `z.ZodSchema` | Sostituisce la validazione Zod integrata |
| `labels` | override delle etichette per singolo campo | Personalizzazione i18n / testi |
| `sx` | `SxProps<Theme>` | Stili per il wrapper del modulo |
| `slotProps` | `{ wrapper, submitButton, textField }` | Override degli slot MUI |

I moduli utilizzano internamente react-hook-form + Zod: ottieni gratuitamente
la validazione delle email e gli errori a livello di campo.

**Non è necessario passare `loading` per impedire un doppio invio.**
Il modulo attende il tuo `onSubmit` e si affida al flag `isSubmitting`
di react-hook-form, quindi ogni controllo rimane disabilitato finché la
promise è in sospeso. Passa `loading` quando il *genitore* gestisce uno stato
di attesa che il modulo non può vedere — ad esempio un reindirizzamento eseguito
dopo l'accesso, in cui il pulsante deve restare disabilitato anche dopo la
risoluzione di `onSubmit`.

**I messaggi di errore provenienti da `onSubmit` vengono mostrati dopo sanitizzazione.**
Un rifiuto della promise viene catturato e il relativo messaggio viene renderizzato sopra
il modulo, a meno che non sembri qualcosa di interno — uno stack frame, un errno, un frammento
SQL, un percorso di file o il valore di una credenziale trapelata. La verifica avviene sul *valore*,
quindi messaggi come "Password must contain at least 2 digits" e "Reset token expired"
raggiungono l'utente; `password=hunter2` e un JWT no.

### Prop per singolo modulo {#per-form-props}

| Modulo | Prop | Note |
| ------ | ---- | ---- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | |
| Register / ResetPassword | `minPasswordLength` | Alimenta lo schema integrato |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | Predefinito 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | Secondi prima della riabilitazione di Resend (predefinito 60) |

Il nuovo invio è protetto da un secondo clic mentre la prima richiesta è
ancora aperta, quindi un doppio clic invia un solo codice anziché due — aspetto
fondamentale su un endpoint soggetto a rate limiting, dove il secondo tentativo è
ciò che blocca l'utente fuori dal flusso che sta completando.

### Guardie di rotta {#route-guards}

Il blocco esporta anche guardie di rotta componibili (ciascuna accetta un
hook `useAuth` così da poter collegare il proprio store di autenticazione):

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

Usa `DashboardBlock` per una sezione con titolo che si carica, fallisce o si comprime indipendentemente dai suoi vicini. Fornisci il contenuto e inserisci i comandi secondari in `actions`.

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
| `footer` | `ReactNode` | Slot del piè di pagina |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | Stile visivo |
| `loading` | `boolean` | Mostra lo skeleton di caricamento |
| `error` | `boolean` | Mostra lo stato di errore (`errorConfig`) |
| `collapsible` | `boolean` | Abilita i controlli di compressione; predefinito `false` |
| `defaultCollapsed` | `boolean` | Stato iniziale per un blocco non controllato |
| `mountOnEnter` | `boolean` | Monta alla prima espansione e mantiene lo stato nelle compressioni successive |
| `slotProps.header.headingComponent` | `h1` fino a `h6` | Sceglie il livello semantico dell'intestazione indipendentemente dalla sua dimensione visiva |
| `collapsed` / `onCollapseChange` | `boolean` / callback | Stato controllato e modifiche richieste |

A partire da Prism 0.4.13, il titolo e il chevron formano un unico pulsante. Fai clic su uno dei due, tocca la riga dell'intestazione oppure sposta il focus su di essa con Tab e premi Invio o Spazio. Tab passa quindi alle azioni secondarie come **Refresh**, che mantengono il pannello nel suo stato attuale. Gli screen reader annunciano il titolo e lo stato di espansione. La stessa versione introduce `mountOnEnter` e `slotProps.header.headingComponent`.

`DashboardBlockHeader`, `DashboardBlockContent` e
`DashboardBlockFooter` sono esportati per una composizione completamente personalizzata,
e `useDashboardBlock` gestisce lo stato di compressione e caricamento.

Capacità e stato sono separati: senza `collapsible`, il blocco rimane
espanso, non renderizza alcun pulsante di compressione e ignora le azioni di compressione del contesto, anche
se è stato fornito uno stato `collapsed`. Le intestazioni personalizzate leggono lo stesso flag
`collapsible` da `useDashboardBlockContext`. Un blocco abilitato comprime il proprio corpo
completo, inclusi gli stati di caricamento, errore e vuoto; la sua intestazione rimane disponibile.

Usa `defaultCollapsed` per lo stato interno, oppure abbina `collapsed` a
`onCollapseChange` per lo stato gestito dal chiamante. La callback segnala le modifiche
richieste in entrambe le modalità. L'hook pubblico fornisce le prop di stato, quindi abilita
esplicitamente la capacità quando le espandi con lo spread:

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
barra degli strumenti, azioni di riga, selezione e stati vuoto/errore dietro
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
          renderCell: (p) => <DateCell value={p.value} /> },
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
(Non un `ColumnDef` personalizzato.) La visibilità delle colonne si controlla tramite
`columnVisibilityModel` / `onColumnVisibilityChange`, oppure tramite il selettore
`columnVisibility` della barra degli strumenti.

### Azioni di riga {#row-actions}

`rowActions` vengono renderizzate in un menu per singola riga — ciascuna ha una chiave e riceve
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
boolean`), `color` e un `divider`. (Non esiste un campo integrato
`confirm`: apri il tuo `<ConfirmDialog>` da `onClick`.)

### Selezione e operazioni in blocco {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange` segnala il `GridRowSelectionModel` di MUI; gestisci
la tua barra delle azioni in blocco a partire da quella selezione.

### Configurazione della barra degli strumenti {#toolbar-config}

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

Per paginazione, ordinamento e filtraggio guidati dal server, usa l'hook
`useDataGridBlock`: passa un `fetcher` e applica con lo spread il suo valore restituito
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

La barra degli strumenti applica i termini di ricerca separati da spazi a
`filterModel.quickFilterValues`. Le griglie client filtrano le proprie righe immediatamente
dopo la finestra di debounce. Le griglie server passano gli stessi termini al fetcher,
con `quickFilterValue` disponibile come testo unito. Inoltra il
`signal` della richiesta al tuo client HTTP per annullare il lavoro superato. La griglia mostra
solo l'ultima risposta, anche quando il server completa in ritardo una richiesta precedente.
Esc cancella la ricerca. Passa `toolbar={{ show: false }}` per ometterla.

L'hook restituisce anche `refresh()` e `reset()`. Per i dati lato client,
passa semplicemente l'array `rows` completo e usa la modalità di paginazione
predefinita (`'client'`).

## Quando usare un blocco e quando comporre in autonomia {#when-to-use-a-block-vs-compose-your-own}

| Scegli un blocco quando… | Componi i componenti quando… |
| ------------------------ | ---------------------------- |
| La schermata segue un pattern standard | Il layout si discosta dal modello |
| Vuoi coerenza tra molte schermate simili | La schermata è unica |
| La velocità di iterazione conta più del controllo | La precisione al pixel conta più della velocità |
| Stai costruendo interfacce admin / per operatori | Stai costruendo una pagina marketing / vetrina |

I blocchi sono composizioni di componenti pubblici + hook, quindi
uscirne ha un costo minimo. Se `<DataGridBlock>` ti sta stretto, passa
direttamente a `<DataGrid>` di MUI X (oppure a `<FilterToolbar>` + `<Table>`
di Prism) senza modificare il resto della pagina.

## Importazioni di sottopercorsi {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## Entry point per sole guardie {#guard-only-entry-point}

Usa `@omnitron-dev/prism/auth` quando hai bisogno delle guardie senza dipendenze da moduli o layout:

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

L'entry point esporta `AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender` e i relativi tipi. Le guardie sono indipendenti dal router. Fornisci un hook di autenticazione supportato dalla sessione dell'applicazione e dalla policy server corrente. `RoleBasedGuard` valuta le autorizzazioni durante il rendering, quindi i componenti figli revocati non possono apparire in un render stantio mentre un effect aggiorna lo stato. Le guardie UI non sostituiscono mai l'autorizzazione lato backend.

Omnitron usa questo entry point con le [funzionalità derivate da RPC](../../omnitron/access.md), preservando la stessa policy dei ruoli in Console e CLI.

## Vedi anche {#see-also}

- [Catalogo dei componenti](./components.md) — di cosa sono composti
  i blocchi
- [Layout](./layouts.md) — i contenitori che ospitano i blocchi
- [Moduli](./forms.md) — `<AuthBlock>` usa queste primitive
