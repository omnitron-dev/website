---
sidebar_position: 3
id: "de/frontend/prism/blocks"
slug: "/de/docs/frontend/prism/blocks"
title: "Blöcke"
description: "Ganzseitige Kompositionen – einfügen, Slots befüllen, Ansicht ausliefern."
locale: "de"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "bc5ba640b872dcbb"
---

# Blöcke {#blocks}

Blöcke stehen eine Ebene über [Layouts](./layouts.md) und Komponenten.
Es handelt sich um übergeordnete Kompositionen – Auth-Formulare + Guards, ein
einklappbares Dashboard-Panel, ein vollständiges Data-Grid –, die Sie einfach
in eine Route einfügen, mit Ihren Daten-Callbacks verdrahten und ausliefern.

Importieren Sie `AuthBlock`, `DashboardBlock` und `DataGridBlock` aus `@omnitron-dev/prism/blocks`.

## `AuthBlock` — Auth-Formulare + Route Guards {#authblock}

`AuthBlock` ist ein **Namespace** vorgefertigter Auth-Formulare –
`AuthBlock.Login`, `AuthBlock.Register`, `AuthBlock.ForgotPassword`,
`AuthBlock.ResetPassword`, `AuthBlock.VerifyCode` (dieselben
Komponenten werden auch einzeln als `LoginForm`,
`RegisterForm` usw. exportiert). Es gibt keine einzelne
`<AuthBlock mode="…">`-Komponente – rendern Sie das benötigte Formular und verdrahten Sie dessen `onSubmit`:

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

| Mitglied (Namespace) | Eigenständiger Export | Submit-Payload |
| -------------------- | --------------------- | -------------- |
| `AuthBlock.Login` | `LoginForm` | `{ email, password, rememberMe? }` |
| `AuthBlock.Register` | `RegisterForm` | `RegisterFormData` |
| `AuthBlock.ForgotPassword` | `ForgotPasswordForm` | `{ email }` |
| `AuthBlock.ResetPassword` | `ResetPasswordForm` | `ResetPasswordFormData` |
| `AuthBlock.VerifyCode` | `VerifyCodeForm` | `{ code }` |

### Allgemeine Formular-Props {#common-form-props}

| Prop | Typ | Hinweise |
| ---- | --- | -------- |
| `onSubmit` | `(data) => Promise<void> \| void` | Submit-Handler für das Formular |
| `loading` | `boolean` | Deaktiviert + zeigt Fortschritt an. Optional – siehe unten |
| `disabled` | `boolean` | Deaktiviert das Formular |
| `schema` | `z.ZodSchema` | Überschreibt die integrierte Zod-Validierung |
| `labels` | Label-Überschreibungen pro Feld | i18n- / Text-Anpassung |
| `sx` | `SxProps<Theme>` | Styles für den Formular-Wrapper |
| `slotProps` | `{ wrapper, submitButton, textField }` | MUI-Slot-Überschreibungen |

Die Formulare verwenden intern react-hook-form + Zod – Sie erhalten
E-Mail-Validierung und feldspezifische Fehler automatisch mitgeliefert.

**Sie müssen `loading` nicht übergeben, um ein doppeltes Absenden zu verhindern.**
Das Formular wartet auf Ihr `onSubmit` und greift auf das eigene
`isSubmitting` von react-hook-form zurück, sodass jedes Steuerelement deaktiviert bleibt,
solange das Promise aussteht. Übergeben Sie `loading`, wenn die *Elternkomponente* einen
ausstehenden Zustand besitzt, den das Formular nicht sehen kann – etwa eine Weiterleitung
nach der Anmeldung, bei der der Button über die Auflösung von `onSubmit` hinaus
deaktiviert bleiben soll.

**Fehlermeldungen aus `onSubmit` werden bereinigt angezeigt.** Eine Ablehnung
wird abgefangen und ihre Meldung oberhalb des Formulars gerendert, sofern sie nicht
wie etwas Internes aussieht – ein Stack-Frame, ein errno, ein SQL-Fragment, ein
Dateipfad oder ein geleakter Credential-Wert. Der Abgleich erfolgt anhand des *Werts*, sodass
„Password must contain at least 2 digits“ und „Reset token expired“ den Benutzer
erreichen; `password=hunter2` und ein JWT hingegen nicht.

### Formularspezifische Props {#per-form-props}

| Formular | Prop | Hinweise |
| -------- | ---- | -------- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | `showRememberMe` und `showForgotPassword` sind standardmäßig `true` |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | `showNameFields` ist standardmäßig `false`; `requireTerms` ist standardmäßig `true` |
| Register / ResetPassword | `minPasswordLength` | Speist das integrierte Schema (Standard `8`) |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | Standard 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | Sekunden, bevor Resend wieder aktiviert wird (Standard 60) |

Das erneute Senden ist gegen einen zweiten Klick geschützt, solange die erste Anfrage
noch läuft, sodass ein Doppelklick nur einen Code statt zweier sendet – was bei einem
Endpunkt mit Rate-Limiting entscheidend ist, da der zweite Versuch den Benutzer genau
aus dem Ablauf aussperrt, den er gerade abschließt.

### Route Guards {#route-guards}

Der Block exportiert außerdem komponierbare Route Guards (jeder nimmt einen
`useAuth`-Hook entgegen, sodass Sie Ihren eigenen Auth-Store einbinden können):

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

`AuthGuard` akzeptiert zudem `loadingComponent` und `unauthenticatedComponent`;
`GuestGuard` akzeptiert `loadingComponent`, `onAuthenticated` und
`authenticatedComponent`; und `RoleBasedGuard` akzeptiert zusätzlich
`permissionStrategy` (`'any' | 'all'`, Standard `'all'`),
`requireEmailVerified` (Standard `false`) sowie `onAccessDenied` (aufgerufen mit
`'not_authenticated' | 'missing_role' | 'missing_permission' | 'email_not_verified'`).

Die Hilfsfunktionen `hasRole`, `hasPermission` und `createConditionalRender`
werden für Inline-Prüfungen exportiert. `hasRole` und `hasPermission` arbeiten nach dem Fail-Closed-Prinzip:
Die Übergabe eines leeren erforderlichen Arrays (`[]`) gibt immer `false` zurück.

## `<DashboardBlock>` — einklappbares Inhalts-Panel {#dashboardblock--collapsible-content-panel}

Verwenden Sie `DashboardBlock` für einen betitelten Bereich, der unabhängig von seinen Nachbarn lädt, fehlschlägt oder einklappt. Stellen Sie den Inhalt bereit und platzieren Sie sekundäre Befehle in `actions`.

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
| ---- | --- | ----- |
| `title` / `subtitle` | `string` | Header-Text |
| `icon` | `ReactNode` | Vorangestelltes Header-Icon |
| `actions` | `ReactNode` | Header-Slot oben rechts |
| `children` | `ReactNode` | Panel-Body |
| `footer` | `ReactNode` | Footer-Slot |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | Visueller Stil |
| `loading` | `boolean` | Zeigt das Lade-Skeleton an |
| `loadingConfig` | `LoadingConfig` | Skeleton-/Loader-Überschreibungen (`skeleton`, `skeletonRows`, `loadingComponent`) |
| `error` | `boolean` | Zeigt den Fehlerzustand an (`errorConfig`) |
| `errorConfig` | `ErrorConfig` | Fehler-UI-Konfiguration (`message`, `onRetry`, `errorComponent`) |
| `empty` | `boolean` | Zeigt den Leerzustand an (`emptyConfig`) |
| `emptyConfig` | `EmptyConfig` | Leerzustand-UI-Konfiguration (`title`, `description`, `icon`, `action`, `emptyComponent`) |
| `labels` | `DashboardBlockLabels` | Text-Überschreibungen (`error`, `retry`, `expand`, `collapse`) |
| `catchErrors` | `boolean` | Umschließt den Body mit einer internen `<ErrorBoundary>` samt Retry; Standard `true` |
| `disablePadding` | `boolean` | Entfernt das Body-Padding; Standard `false` |
| `footerDivider` | `boolean` | Rendert eine Trennlinie oberhalb von `footer`; Standard `true` |
| `collapsible` | `boolean` | Aktiviert die Einklapp-Steuerelemente; Standard `false` |
| `defaultCollapsed` | `boolean` | Anfangszustand für einen unkontrollierten Block |
| `mountOnEnter` | `boolean` | Erst beim ersten Aufklappen mounten und Zustand bei späterem Einklappen beibehalten |
| `slotProps` | `{ header?, content?, footer? }` | Slot-Überschreibungen, einschließlich `slotProps.header.headingComponent` (`h1`–`h6`) |
| `collapsed` / `onCollapseChange` | `boolean` / Callback | Kontrollierter Zustand und angeforderte Änderungen |
| `sx` | `SxProps<Theme>` | Styles für den Block-Container |

Ab Prism 0.4.13 bilden Titel und Chevron einen einzigen Button. Klicken Sie auf eines von beiden, tippen Sie auf die Überschriftenzeile oder fokussieren Sie sie mit Tab und drücken Sie Enter oder die Leertaste. Mit Tab gelangen Sie anschließend zu sekundären Aktionen wie **Refresh**, die das Panel in seinem aktuellen Zustand belassen. Screenreader kündigen den Titel und den Aufklapp-Zustand an. Dieselbe Version ergänzt `mountOnEnter` und `slotProps.header.headingComponent`.

`DashboardBlockHeader`, `DashboardBlockContent` und
`DashboardBlockFooter` werden für eine vollständig benutzerdefinierte Komposition exportiert,
und `useDashboardBlock` steuert den Einklapp-, Lade- und Fehlerzustand (einschließlich
`actions.setLoading()`, `actions.setError()`, `actions.clearError()` und
`actions.reset()`). Beachten Sie, dass `EmptyConfig` und `DashboardBlockLabels`
aus dem internen Modul der Komponente exportiert werden und nicht über das
Barrel `@omnitron-dev/prism/blocks` re-exportiert sind.

Fähigkeit und Zustand sind getrennt: Ohne `collapsible` bleibt der Block
aufgeklappt, rendert keinen Einklapp-Button und ignoriert Kontext-Einklappaktionen, selbst
wenn ein eingeklappter Zustand übergeben wurde. Eigene Header lesen dasselbe
`collapsible`-Flag aus `useDashboardBlockContext`. Ein aktivierter Block klappt seinen gesamten
Body ein, einschließlich Lade-, Fehler- und Leerzuständen; sein Header bleibt verfügbar.

Verwenden Sie `defaultCollapsed` für den internen Zustand oder kombinieren Sie `collapsed` mit
`onCollapseChange` für einen von der aufrufenden Komponente verwalteten Zustand. Der Callback meldet
angeforderte Änderungen in beiden Modi. Der öffentliche Hook liefert Zustands-Props, aktivieren Sie
die Fähigkeit also explizit, wenn Sie diese per Spread übergeben:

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
`actions.toggleCollapse()` des Hooks verwenden, um denselben kontrollierten Zustand zu aktualisieren.

## `<DataGridBlock>` — filterbare / sortierbare / paginierte Tabelle {#datagridblock--filterable--sortable--paginated-table}

Der am häufigsten verwendete Block. Er umschließt **MUI X DataGrid** und ergänzt eine
Toolbar, Zeilenaktionen, Auswahl sowie Leer- und Fehlerzustände hinter
einer einzigen Prop-API. Spalten sind `GridColDef`-Definitionen von MUI und Zeilen werden
direkt über die `rows`-Prop übergeben:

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

Spalten sind reguläre MUI X `GridColDef`-Definitionen – `field`, `headerName`,
`flex` / `width`, `sortable`, `renderCell`, `valueGetter` usw.
(Keine eigene `ColumnDef`.) Die Spaltensichtbarkeit wird über
`columnVisibilityModel` / `onColumnVisibilityChange` oder den
`columnVisibility`-Umschalter der Toolbar gesteuert. Benutzerdefinierte Toolbar- oder Slot-Kindelemente innerhalb von
`<DataGridBlock>` können den Grid-Zustand über `useDataGridBlockContext()` aus
`@omnitron-dev/prism/blocks` auslesen.

### Zeilenaktionen {#row-actions}

Wenn 1–2 Aktionen für eine Zeile sichtbar sind, werden `rowActions` als direkte
`IconButton`s mit `Tooltip`s gerendert; sobald 3 oder mehr Aktionen sichtbar sind,
werden sie in ein Dropdown-Menü pro Zeile eingeklappt. Jede Aktion hat einen Key und erhält die
Zeile sowie das Click-Event (verwenden Sie `rowActionsWidth`, Standard `80`, um die
Breite der Aktionsspalte anzupassen):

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
`confirm`-Feld – öffnen Sie Ihren eigenen `<ConfirmDialog>` aus `onClick` heraus.)

### Auswahl & Massenoperationen {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange` meldet das `GridRowSelectionModel` von MUI; steuern Sie
Ihre eigene Leiste für Massenaktionen anhand dieser Auswahl.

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
`densitySelector`, `export.csv`, `export.print`), `selection.enabled` und
`disableRowSelectionOnClick` auf `true` gesetzt, und `height` beträgt standardmäßig `500`.
`export.excel`, `export.fileName` und `columnVisibility.defaultModel` sind
aus Gründen der Vorwärtskompatibilität auf `DataGridToolbarConfig` deklariert, in `v0.4.43`
jedoch nicht mit MUI X `DataGrid` verdrahtet; übergeben Sie `columnVisibilityModel` oder `slotProps`
direkt an `<DataGridBlock>`, wenn Sie benutzerdefinierte Anfangssichtbarkeiten oder Exportoptionen
benötigen. Zu den weiteren `<DataGridBlock>`-Props gehören `error`, `errorMessage`,
`onRetry`, `density`, `autoHeight`, `height`, `hideFooter`, `rowHeight`,
`onRowDoubleClick`, `selectionModel`, `slots`, `slotProps` sowie die Schalter
`disableColumnMenu` / `disableColumnFilter` / `disableColumnSelector` /
`disableVirtualization`.

### Serverseitige Daten — `useDataGridBlock` {#server-side-data--usedatagridblock}

Für servergesteuertes Paging, Sortieren und Filtern verwenden Sie den Hook `useDataGridBlock`:
Übergeben Sie einen `fetcher` und verdrahten Sie dessen zurückgegebene Zustände und Handler im
Server-Paginierungsmodus mit dem Block. Übergeben Sie `grid` **nicht** direkt per Spread an `<DataGridBlock>`
– `grid.error` ist `Error | null`, während die `error`-Prop von `<DataGridBlock>` ein
`boolean` ist (konvertieren Sie mit `error={!!grid.error}` und `errorMessage={grid.error?.message}`),
und `total`, `refresh` sowie `reset` sind keine Props von `DataGridBlock`:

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

Die Toolbar wendet durch Leerzeichen getrennte Suchbegriffe auf
`filterModel.quickFilterValues` an. Client-Grids filtern ihre Zeilen unmittelbar
nach dem Debounce-Fenster. Server-Grids übergeben dieselben Begriffe an den Fetcher,
wobei `quickFilterValue` als zusammengefügter Text verfügbar ist. Leiten Sie das `signal` der Anfrage
an Ihren HTTP-Client weiter, um überholte Vorgänge abzubrechen. Das Grid zeigt
stets nur die neueste Antwort an, selbst wenn der Server eine ältere Anfrage
später abschließt. Escape leert die Suche. Übergeben Sie `toolbar={{ show: false }}`, um sie wegzulassen.

Der Hook akzeptiert außerdem `initialSortModel`, `initialFilterModel`, `autoFetch`
(Standard `true`) und `keepPreviousData` (Standard `true`) und gibt `error`
(`Error | null`), `refresh()` sowie `reset()` zurück. Für clientseitige Daten übergeben Sie einfach das
vollständige `rows`-Array und verwenden den Standard-Paginierungsmodus (`'client'`).

## Wann Sie einen Block verwenden und wann selbst zusammensetzen {#when-to-use-a-block-vs-compose-your-own}

| Wann Sie zu einem Block greifen sollten… | Wann Sie Komponenten selbst zusammensetzen sollten… |
| ---------------------------------------- | --------------------------------------------------- |
| Die Ansicht einem Standardmuster entspricht | Das Layout von der Vorlage abweicht |
| Sie Konsistenz über viele ähnliche Ansichten hinweg wünschen | Die Ansicht einzigartig ist |
| Iterationsgeschwindigkeit wichtiger als Kontrolle ist | Pixelgenauigkeit wichtiger als Geschwindigkeit ist |
| Sie Admin- oder Operator-Oberflächen bauen | Sie eine Marketing- oder Produktseite bauen |

Die Blöcke sind Kompositionen aus öffentlichen Komponenten und Hooks, sodass ein Umstieg kaum Aufwand verursacht. Wenn `<DataGridBlock>` für Ihre Anforderungen nicht mehr ausreicht, wechseln Sie einfach direkt zu MUI X `<DataGrid>` (oder zu `<FilterToolbar>` + der Prism-Komponente `<Table>`), ohne den Rest Ihrer Seite zu ändern.

## Subpath-Importe {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## Einstiegspunkt nur für Guards {#guard-only-entry-point}

Verwenden Sie `@omnitron-dev/prism/auth`, wenn Sie Guards ohne Formular- oder Layout-Abhängigkeiten benötigen:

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

Dieser Einstiegspunkt exportiert `AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender` sowie die zugehörigen Typen. Guards sind Router-unabhängig. Übergeben Sie einen Authentifizierungs-Hook, der durch die Sitzung der Anwendung und die aktuelle Server-Richtlinie gestützt wird. `RoleBasedGuard` wertet Berechtigungen während des Renderings aus, sodass entzogene Child-Elemente nicht während eines veralteten Render-Durchlaufs erscheinen können, während ein Effect den State aktualisiert. UI-Guards ersetzen niemals die Autorisierung im Backend.

Omnitron nutzt diesen Einstiegspunkt zusammen mit [RPC-abgeleiteten Capabilities](../../omnitron/access.md) und wahrt damit dieselbe Rollenrichtlinie in Console und CLI.

## Siehe auch {#see-also}

- [Komponentenkatalog](./components.md) — woraus Blöcke zusammengesetzt sind
- [Layouts](./layouts.md) — Shells, die Blöcke aufnehmen
- [Formulare](./forms.md) — `<AuthBlock>` nutzt diese Primitives
