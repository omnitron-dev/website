---
sidebar_position: 3
id: "de/frontend/prism/blocks"
slug: "/de/docs/frontend/prism/blocks"
title: "Blöcke"
description: "Kompositionen für ganze Seiten — einfach einfügen, Slots befüllen, Bildschirm ausliefern."
locale: "de"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "6d193e6911aed289"
---

# Blöcke {#blocks}

Blöcke liegen eine Ebene über [Layouts](./layouts.md) und Komponenten.
Es handelt sich um übergeordnete Kompositionen — Auth-Formulare + Guards, ein
einklappbares Dashboard-Panel, ein vollständiges DataGrid —, die Sie in eine
Route einfügen, mit Ihren Daten-Callbacks verdrahten und direkt ausliefern können.

Importieren Sie `AuthBlock`, `DashboardBlock` und `DataGridBlock` aus `@omnitron-dev/prism/blocks`.

## `AuthBlock` — Auth-Formulare + Route Guards {#authblock}

`AuthBlock` ist ein **Namespace** vorgefertigter Auth-Formulare —
`AuthBlock.Login`, `AuthBlock.Register`, `AuthBlock.ForgotPassword`,
`AuthBlock.ResetPassword`, `AuthBlock.VerifyCode` (dieselben
Komponenten werden auch einzeln als `LoginForm`, `RegisterForm` usw.
exportiert). Es gibt keine einzelne `<AuthBlock mode="…">`-Komponente —
rendern Sie einfach das benötigte Formular und verdrahten Sie dessen `onSubmit`:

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

<PrismExample example="auth-login" deferred="true" hydrate="visible" locale="de" />

### Die Formulare {#the-forms}

| Member (Namespace) | Eigenständiger Export | Submit-Payload |
| ------------------ | ----------------- | -------------- |
| `AuthBlock.Login` | `LoginForm` | `{ email, password, rememberMe? }` |
| `AuthBlock.Register` | `RegisterForm` | `RegisterFormData` |
| `AuthBlock.ForgotPassword` | `ForgotPasswordForm` | `{ email }` |
| `AuthBlock.ResetPassword` | `ResetPasswordForm` | `ResetPasswordFormData` |
| `AuthBlock.VerifyCode` | `VerifyCodeForm` | `{ code }` |

### Gemeinsame Formular-Props {#common-form-props}

| Prop | Typ | Hinweise |
| ---- | ---- | ----- |
| `onSubmit` | `(data) => Promise<void> \| void` | Submit-Handler für das Formular |
| `loading` | `boolean` | Deaktiviert das Formular und zeigt einen Ladezustand an. Optional — siehe unten |
| `disabled` | `boolean` | Formular deaktivieren |
| `schema` | `z.ZodSchema` | Eingebaute Zod-Validierung überschreiben |
| `labels` | feldbezogene Label-Überschreibungen | i18n / Anpassung der Texte |
| `sx` | `SxProps<Theme>` | Styles für den Formular-Wrapper |
| `slotProps` | `{ wrapper, submitButton, textField }` | MUI-Slot-Überschreibungen |

Die Formulare verwenden intern react-hook-form + Zod — Sie erhalten
E-Mail-Validierung und feldspezifische Fehlermeldungen ohne zusätzlichen Aufwand.

**Sie müssen `loading` nicht übergeben, um ein doppeltes Absenden zu verhindern.**
Das Formular wartet auf Ihr `onSubmit` und greift auf `isSubmitting` von
react-hook-form zurück, sodass jedes Steuerelement deaktiviert bleibt, solange
das Promise aussteht. Übergeben Sie `loading` nur dann, wenn die *übergeordnete Komponente*
einen ausstehenden Zustand verwaltet, den das Formular nicht sehen kann — etwa bei
einer Weiterleitung nach der Anmeldung, bei der die Schaltfläche über den Abschluss
von `onSubmit` hinaus deaktiviert bleiben soll.

**Fehlermeldungen aus `onSubmit` werden bereinigt angezeigt.** Eine Ablehnung
(Rejection) wird abgefangen und ihre Meldung oberhalb des Formulars dargestellt,
sofern sie nicht nach internen Details aussieht — etwa einem Stack-Frame, einem
errno, einem SQL-Fragment, einem Dateipfad oder einem geleakten Zugangsdaten-Wert.
Dabei wird der *Wert* geprüft, sodass Meldungen wie „Password must contain at least 2 digits“
oder „Reset token expired“ den Benutzer erreichen, `password=hunter2` und ein JWT jedoch nicht.

### Formularspezifische Props {#per-form-props}

| Formular | Prop | Hinweise |
| ---- | ---- | ----- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | `showRememberMe` und `showForgotPassword` sind standardmäßig `true` |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | `showNameFields` ist standardmäßig `false`; `requireTerms` ist standardmäßig `true` |
| Register / ResetPassword | `minPasswordLength` | Speist das eingebaute Schema (Standard `8`) |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | Standard 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | Sekunden, bevor „Erneut senden“ wieder aktiviert wird (Standard 60) |

Das erneute Senden ist gegen einen zweiten Klick geschützt, solange die erste Anfrage
noch offen ist. Ein Doppelklick sendet daher nur einen Code statt zwei — was bei einem
Endpunkt mit Rate-Limiting entscheidend ist, da sonst bereits der zweite Versuch den
Benutzer aus dem laufenden Ablauf aussperrt.

### Route Guards {#route-guards}

Der Block exportiert außerdem komponierbare Route Guards (jeder akzeptiert einen
`useAuth`-Hook, damit Sie Ihren eigenen Auth-Store anbinden können):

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

`AuthGuard` akzeptiert außerdem `loadingComponent` und `unauthenticatedComponent`;
`GuestGuard` akzeptiert `loadingComponent`, `onAuthenticated` und
`authenticatedComponent`; und `RoleBasedGuard` akzeptiert zusätzlich
`permissionStrategy` (`'any' | 'all'`, Standard `'all'`),
`requireEmailVerified` (Standard `false`) sowie `onAccessDenied` (wird mit
`'not_authenticated' | 'missing_role' | 'missing_permission' | 'email_not_verified'` aufgerufen).

Die Hilfsfunktionen `hasRole`, `hasPermission` und `createConditionalRender`
werden für Inline-Prüfungen exportiert. `hasRole` und `hasPermission` verhalten
sich nach dem Fail-Closed-Prinzip: Die Übergabe eines leeren Anforderungs-Arrays
(`[]`) gibt immer `false` zurück.

## `<DashboardBlock>` — einklappbares Inhalts-Panel {#dashboardblock--collapsible-content-panel}

Verwenden Sie `DashboardBlock` für einen betitelten Bereich, der unabhängig von seinen Nachbarn lädt, fehlschlägt oder eingeklappt wird. Übergeben Sie den Inhalt und platzieren Sie sekundäre Befehle in `actions`.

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

<PrismExample example="dashboard-block" deferred="true" hydrate="visible" locale="de" />

| Prop | Typ | Zweck |
| ---- | ---- | ------- |
| `title` / `subtitle` | `string` | Kopfzeilentext |
| `icon` | `ReactNode` | Vorangestelltes Kopfzeilen-Icon |
| `actions` | `ReactNode` | Slot oben rechts in der Kopfzeile |
| `children` | `ReactNode` | Panel-Inhalt |
| `footer` | `ReactNode` | Footer-Slot |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | Visueller Stil |
| `loading` | `boolean` | Zeigt das Lade-Skeleton an |
| `loadingConfig` | `LoadingConfig` | Überschreibungen für Skeleton/Loader (`skeleton`, `skeletonRows`, `loadingComponent`) |
| `error` | `boolean` | Zeigt den Fehlerzustand an (`errorConfig`) |
| `errorConfig` | `ErrorConfig` | Konfiguration der Fehler-UI (`message`, `onRetry`, `errorComponent`) |
| `empty` | `boolean` | Zeigt den Leerzustand an (`emptyConfig`) |
| `emptyConfig` | `EmptyConfig` | Konfiguration der Leerzustands-UI (`title`, `description`, `icon`, `action`, `emptyComponent`) |
| `labels` | `DashboardBlockLabels` | Text-Überschreibungen (`error`, `retry`, `expand`, `collapse`) |
| `catchErrors` | `boolean` | Umschließt den Inhalt mit einer internen `<ErrorBoundary>` samt Wiederholungsversuch; Standard `true` |
| `disablePadding` | `boolean` | Entfernt das Body-Padding; Standard `false` |
| `footerDivider` | `boolean` | Rendert eine Trennlinie über dem `footer`; Standard `true` |
| `collapsible` | `boolean` | Aktiviert Einklapp-Steuerelemente; Standard `false` |
| `defaultCollapsed` | `boolean` | Anfangszustand für einen unkontrollierten Block |
| `mountOnEnter` | `boolean` | Beim ersten Aufklappen mounten und Zustand bei späterem Einklappen beibehalten |
| `slotProps` | `{ header?, content?, footer? }` | Slot-Überschreibungen, einschließlich `slotProps.header.headingComponent` (`h1`–`h6`) |
| `collapsed` / `onCollapseChange` | `boolean` / Callback | Kontrollierter Zustand und angeforderte Änderungen |
| `sx` | `SxProps<Theme>` | Styles für den Block-Container |

Ab Prism 0.4.13 bilden Titel und Chevron eine gemeinsame Schaltfläche. Klicken Sie auf eines der beiden Elemente, tippen Sie auf die Kopfzeile oder fokussieren Sie sie mit Tab und drücken Sie Enter oder die Leertaste. Mit Tab springt der Fokus anschließend zu sekundären Aktionen wie **Refresh**, die das Panel in seinem aktuellen Zustand belassen. Screenreader kündigen den Titel und den Aufklappzustand an. Dieselbe Version führt `mountOnEnter` und `slotProps.header.headingComponent` ein.

`DashboardBlockHeader`, `DashboardBlockContent` und
`DashboardBlockFooter` werden neben den Typen `EmptyConfig` und
`DashboardBlockLabels` für vollständig eigene Kompositionen exportiert, während
`useDashboardBlock` den Einklapp-, Lade- und Fehlerzustand steuert (einschließlich
`actions.setLoading()`, `actions.setError()`, `actions.clearError()` und `actions.reset()`).

Fähigkeit und Zustand sind getrennt: Ohne `collapsible` bleibt der Block
aufgeklappt, rendert keine Einklapp-Schaltfläche und ignoriert Einklapp-Aktionen
aus dem Kontext, selbst wenn ein eingeklappter Zustand übergeben wurde. Eigene
Header lesen dasselbe `collapsible`-Flag über `useDashboardBlockContext`. Ein
aktivierter Block klappt seinen gesamten Body einschließlich Lade-, Fehler- und
Leerzustand ein; sein Header bleibt weiterhin verfügbar.

Verwenden Sie `defaultCollapsed` für internen Zustand oder kombinieren Sie `collapsed`
mit `onCollapseChange`, wenn der Zustand beim Aufrufer liegt. Der Callback meldet
angeforderte Änderungen in beiden Modi. Der öffentliche Hook liefert Zustands-Props,
aktivieren Sie die Fähigkeit beim Spreading also explizit:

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

Externe Steuerelemente können `actions.expand()`, `actions.collapse()` und
`actions.toggleCollapse()` des Hooks nutzen, um denselben kontrollierten Zustand
zu aktualisieren.

## `<DataGridBlock>` — filterbare / sortierbare / paginierte Tabelle {#datagridblock--filterable--sortable--paginated-table}

Der meistgenutzte Block. Er umschließt **MUI X DataGrid** und ergänzt eine
Toolbar, Zeilenaktionen, Auswahl sowie Leer- und Fehlerzustände hinter einer
einheitlichen Prop-API. Spalten sind MUI-`GridColDef`s, und Zeilen werden
direkt über das Prop `rows` übergeben:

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

<PrismExample example="data-grid-block" deferred="true" hydrate="visible" locale="de" />

### Spalten {#columns}

Spalten sind standardmäßige MUI-X-`GridColDef`s — `field`, `headerName`,
`flex` / `width`, `sortable`, `renderCell`, `valueGetter` usw.
(kein eigener `ColumnDef`-Typ). Die Sichtbarkeit von Spalten wird über
`columnVisibilityModel` / `onColumnVisibilityChange` oder den
`columnVisibility`-Umschalter der Toolbar gesteuert. Eigene Toolbar- oder
Slot-Kindelemente innerhalb von `<DataGridBlock>` können den Grid-Zustand über
`useDataGridBlockContext()` aus `@omnitron-dev/prism/blocks` auslesen.

### Zeilenaktionen {#row-actions}

Sind für eine Zeile 1–2 Aktionen sichtbar, werden `rowActions` als Inline-`IconButton`s
mit `Tooltip`s gerendert; sind 3 oder mehr Aktionen sichtbar, werden sie in ein
zeilenweises Dropdown-Menü eingeklappt. Jede Aktion hat einen Key und erhält die
Zeile sowie das Klick-Ereignis (verwenden Sie `rowActionsWidth`, Standard `80`, um
die Breite der Aktionsspalte anzupassen):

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

Aktionen unterstützen `disabled` / `hidden` (Boolean oder `(row) =>
boolean`), `color` und einen `divider`. (Es gibt kein eingebautes
`confirm`-Feld — öffnen Sie Ihren eigenen `<ConfirmDialog>` aus `onClick` heraus.)

### Auswahl & Sammelaktionen {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange` meldet das MUI `GridRowSelectionModel`; steuern Sie
Ihre eigene Leiste für Sammelaktionen auf Basis dieser Auswahl.

### Toolbar-Konfiguration {#toolbar-config}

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

Standardmäßig sind alle Toolbar-Steuerelemente (`quickFilter`, `columnVisibility`,
`densitySelector`, `export.csv`, `export.print`), `selection.enabled` sowie
`disableRowSelectionOnClick` auf `true` gesetzt, und `height` beträgt standardmäßig `500`.
`export.excel`, `export.fileName` und `columnVisibility.defaultModel` sind aus
Gründen der Vorwärtskompatibilität auf `DataGridToolbarConfig` deklariert, in `v0.4.49`
jedoch nicht mit MUI X `DataGrid` verdrahtet; übergeben Sie `columnVisibilityModel` oder
`slotProps` direkt an `<DataGridBlock>`, wenn Sie eine eigene anfängliche Sichtbarkeit
oder Exportoptionen benötigen. Weitere `<DataGridBlock>`-Props umfassen `error`,
`errorMessage`, `onRetry`, `density`, `autoHeight`, `height`, `hideFooter`, `rowHeight`,
`onRowDoubleClick`, `selectionModel`, `slots`, `slotProps` sowie die Schalter
`disableColumnMenu` / `disableColumnFilter` / `disableColumnSelector` /
`disableVirtualization`.

### Serverseitige Daten — `useDataGridBlock` {#server-side-data--usedatagridblock}

Für servergesteuertes Paging, Sortieren und Filtern verwenden Sie den Hook `useDataGridBlock`:
Übergeben Sie einen `fetcher` und verdrahten Sie dessen zurückgegebenen Zustand sowie die
Handler im Server-Paginierungsmodus mit dem Block. Spreaden Sie `grid` **nicht** direkt
auf `<DataGridBlock>` — `grid.error` hat den Typ `Error | null`, während das `error`-Prop
von `<DataGridBlock>` ein `boolean` ist (konvertieren Sie mit `error={!!grid.error}` und
`errorMessage={grid.error?.message}`), und `total`, `refresh` sowie `reset` sind keine
Props von `<DataGridBlock>`:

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

Die Toolbar übernimmt durch Leerzeichen getrennte Suchbegriffe in
`filterModel.quickFilterValues`. Client-Grids filtern ihre Zeilen unmittelbar nach Ablauf
des Debounce-Fensters. Server-Grids geben dieselben Begriffe an den Fetcher weiter,
wobei `quickFilterValue` als zusammengefügter Text zur Verfügung steht. Leiten Sie das
`signal` der Anfrage an Ihren HTTP-Client weiter, um überholte Anfragen abzubrechen.
Das Grid zeigt stets nur die aktuellste Antwort an, selbst wenn der Server eine ältere
Anfrage später abschließt. Escape leert die Suche. Übergeben Sie `toolbar={{ show: false }}`,
um die Toolbar auszublenden.

Der Hook akzeptiert außerdem `initialSortModel`, `initialFilterModel`, `autoFetch`
(Standard `true`) und `keepPreviousData` (Standard `true`) und gibt `error`
(`Error | null`), `refresh()` und `reset()` zurück. Für clientseitige Daten übergeben
Sie einfach das vollständige `rows`-Array und verwenden den standardmäßigen
Paginierungsmodus (`'client'`).

## Wann Sie einen Block verwenden vs. eigene Komponenten zusammensetzen sollten {#when-to-use-a-block-vs-compose-your-own}

| Verwenden Sie einen Block, wenn… | Setzen Sie Komponenten zusammen, wenn… |
| -------------------------------- | -------------------------------------- |
| Der Bildschirm einem Standardmuster entspricht | Das Layout von der Vorlage abweicht |
| Sie Konsistenz über viele ähnliche Bildschirme wünschen | Der Bildschirm einzigartig ist |
| Iterationsgeschwindigkeit wichtiger als Kontrolle ist | Pixelgenauigkeit wichtiger als Geschwindigkeit ist |
| Sie Admin- / Operator-Oberflächen erstellen | Sie eine Marketing- / Informationsseite erstellen |

Die Blöcke sind Kompositionen aus öffentlichen Komponenten und Hooks, sodass ein Umstieg kaum Aufwand verursacht. Wenn `<DataGridBlock>` Ihren Anforderungen nicht mehr genügt, wechseln Sie direkt zu MUI X `<DataGrid>` (oder `<FilterToolbar>` + dem Prism-`<Table>`), ohne den Rest Ihrer Seite ändern zu müssen.

## Subpath-Importe {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## Einstiegspunkt nur für Guards {#guard-only-entry-point}

Verwenden Sie `@omnitron-dev/prism/auth`, wenn Sie Guards ohne Formulare oder Layout-Abhängigkeiten benötigen:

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

Dieser Einstiegspunkt exportiert `AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender` sowie deren Typen. Guards sind Router-unabhängig. Übergeben Sie einen Authentifizierungs-Hook, der durch die Sitzung der Anwendung und die aktuelle Server-Policy gestützt wird. `RoleBasedGuard` wertet Berechtigungen während des Renderings aus, sodass entzogene untergeordnete Elemente nicht bei einem veralteten Render erscheinen können, während ein Effekt den Zustand aktualisiert. UI-Guards ersetzen niemals die Backend-Autorisierung.

Omnitron verwendet diesen Einstiegspunkt zusammen mit [RPC-abgeleiteten Capabilities](../../omnitron/access.md) und bewahrt so dieselbe Rollen-Policy in der Console und der CLI.

## Siehe auch {#see-also}

- [Komponentenkatalog](./components.md) — woraus Blöcke zusammengesetzt sind
- [Layouts](./layouts.md) — Grundgerüste, die Blöcke aufnehmen
- [Formulare](./forms.md) — `<AuthBlock>` verwendet diese Primitiven
