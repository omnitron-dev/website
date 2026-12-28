---
sidebar_position: 3
id: "de/frontend/prism/blocks"
slug: "/de/docs/frontend/prism/blocks"
title: "Blöcke"
description: "Ganzseitige Verbundkomponenten – einfach einfügen, Slots befüllen, Ansicht ausliefern."
locale: "de"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "22d600e497139bb6"
---

# Blöcke {#blocks}

Blöcke liegen eine Ebene über [Layouts](./layouts.md) und Komponenten.
Sie sind übergeordnete Verbundkomponenten – Auth-Formulare + Guards, ein
einklappbares Dashboard-Panel, ein vollständiges Data-Grid –, die Sie
einfach in eine Route einfügen, mit Ihren Daten-Callbacks verdrahten und produktiv ausliefern.

Importieren Sie `AuthBlock`, `DashboardBlock` und `DataGridBlock` aus `@omnitron-dev/prism/blocks`.

## `AuthBlock` – Auth-Formulare + Route-Guards {#authblock}

`AuthBlock` ist ein **Namespace** aus fertigen Auth-Formularen –
`AuthBlock.Login`, `AuthBlock.Register`, `AuthBlock.ForgotPassword`,
`AuthBlock.ResetPassword`, `AuthBlock.VerifyCode` (dieselben
Komponenten werden auch einzeln als `LoginForm`,
`RegisterForm` usw. exportiert). Es gibt keine einzelne `<AuthBlock mode="…">`-Komponente –
rendern Sie das benötigte Formular und verdrahten Sie dessen `onSubmit`:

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
| ------------------ | --------------------- | -------------- |
| `AuthBlock.Login` | `LoginForm` | `{ email, password, rememberMe? }` |
| `AuthBlock.Register` | `RegisterForm` | `RegisterFormData` |
| `AuthBlock.ForgotPassword` | `ForgotPasswordForm` | `{ email }` |
| `AuthBlock.ResetPassword` | `ResetPasswordForm` | `ResetPasswordFormData` |
| `AuthBlock.VerifyCode` | `VerifyCodeForm` | `{ code }` |

### Gemeinsame Formular-Props {#common-form-props}

| Prop | Typ | Hinweise |
| ---- | --- | -------- |
| `onSubmit` | `(data) => Promise<void> \| void` | Submit-Handler für das Formular |
| `loading` | `boolean` | Deaktiviert Steuerelemente und zeigt Fortschritt an. Optional – siehe unten |
| `disabled` | `boolean` | Formular deaktivieren |
| `schema` | `z.ZodSchema` | Integrierte Zod-Validierung überschreiben |
| `labels` | Label-Überschreibungen pro Feld | Anpassung für i18n / Texte |
| `sx` | `SxProps<Theme>` | Styles für den Formular-Wrapper |
| `slotProps` | `{ wrapper, submitButton, textField }` | MUI-Slot-Überschreibungen |

Die Formulare verwenden intern react-hook-form + Zod – Sie erhalten
E-Mail-Validierung und Fehler auf Feldebene automatisch dazu.

**Sie müssen `loading` nicht übergeben, um ein doppeltes Absenden zu verhindern.**
Das Formular wartet auf Ihr `onSubmit` und greift auf das eigene
`isSubmitting` von react-hook-form zurück, sodass jedes Steuerelement deaktiviert bleibt,
solange das Promise aussteht. Übergeben Sie `loading`, wenn die *übergeordnete Komponente*
einen ausstehenden Zustand verwaltet, den das Formular nicht sehen kann – etwa eine
Weiterleitung nach der Anmeldung, bei der die Schaltfläche über das Auflösen von
`onSubmit` hinaus deaktiviert bleiben soll.

**Fehlermeldungen aus `onSubmit` werden bereinigt angezeigt.** Ein abgelehntes Promise
wird abgefangen und seine Meldung über dem Formular gerendert, sofern sie nicht nach
internen Details aussieht – wie einem Stack-Frame, einem errno, einem SQL-Fragment, einem
Dateipfad oder einem geleakten Zugangsdaten-Wert. Dabei wird der *Wert* geprüft, sodass
„Password must contain at least 2 digits“ und „Reset token expired“ bei den Nutzern
ankommen; `password=hunter2` und ein JWT hingegen nicht.

### Formularspezifische Props {#per-form-props}

| Formular | Prop | Hinweise |
| -------- | ---- | -------- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | |
| Register / ResetPassword | `minPasswordLength` | Speist das integrierte Schema |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | Standard 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | Sekunden bis zum erneuten Aktivieren von „Erneut senden“ (Standard 60) |

Das erneute Senden ist gegen einen zweiten Klick geschützt, solange die erste Anfrage
noch läuft, sodass ein Doppelklick nur einen Code statt zweier sendet – das ist bei
einem Endpoint mit Rate-Limit entscheidend, bei dem der zweite Versuch dazu führen könnte,
dass Nutzer aus dem laufenden Vorgang ausgesperrt werden.

### Route-Guards {#route-guards}

Der Block exportiert außerdem komponierbare Route-Guards (jeder nimmt einen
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

Die Hilfsfunktionen `hasRole` / `hasPermission` / `createConditionalRender`
werden für Inline-Prüfungen exportiert.

## `<DashboardBlock>` – einklappbares Inhalts-Panel {#dashboardblock--collapsible-content-panel}

Verwenden Sie `DashboardBlock` für einen betitelten Abschnitt, der unabhängig von seinen Nachbarn lädt, fehlschlägt oder eingeklappt wird. Stellen Sie den Inhalt bereit und platzieren Sie sekundäre Befehle in `actions`.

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
| `title` / `subtitle` | `string` | Kopfzeilentext |
| `icon` | `ReactNode` | Vorangestelltes Kopfzeilen-Icon |
| `actions` | `ReactNode` | Slot oben rechts in der Kopfzeile |
| `children` | `ReactNode` | Panel-Inhalt |
| `footer` | `ReactNode` | Footer-Slot |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | Visueller Stil |
| `loading` | `boolean` | Zeigt das Lade-Skeleton an |
| `error` | `boolean` | Zeigt den Fehlerzustand an (`errorConfig`) |
| `collapsible` | `boolean` | Aktiviert Einklapp-Steuerelemente; Standard `false` |
| `defaultCollapsed` | `boolean` | Ausgangszustand für einen ungesteuerten Block |
| `mountOnEnter` | `boolean` | Beim ersten Aufklappen mounten und Zustand bei späterem Einklappen beibehalten |
| `slotProps.header.headingComponent` | `h1` bis `h6` | Semantische Überschriftenebene unabhängig von der visuellen Größe wählen |
| `collapsed` / `onCollapseChange` | `boolean` / Callback | Gesteuerter Zustand und angeforderte Änderungen |

Ab Prism 0.4.13 bilden Titel und Chevron zusammen eine einzige Schaltfläche. Klicken Sie auf eines von beiden, tippen Sie auf die Kopfzeile oder fokussieren Sie sie mit Tab und drücken Sie Enter oder die Leertaste. Tab springt danach weiter zu sekundären Aktionen wie **Refresh**, die das Panel in seinem aktuellen Zustand belassen. Screenreader geben den Titel und den aufgeklappten Zustand aus. Dieselbe Version ergänzt `mountOnEnter` und `slotProps.header.headingComponent`.

`DashboardBlockHeader`, `DashboardBlockContent` und
`DashboardBlockFooter` werden für vollständig individuelle Kompositionen exportiert,
und `useDashboardBlock` steuert den Einklapp- und Ladezustand.

Fähigkeit und Zustand sind getrennt: Ohne `collapsible` bleibt der Block
aufgeklappt, rendert keine Einklapp-Schaltfläche und ignoriert Einklapp-Aktionen aus dem Kontext, selbst
wenn ein eingeklappter Zustand übergeben wurde. Eigene Header lesen dasselbe `collapsible`-Flag
aus `useDashboardBlockContext`. Ein aktivierter Block klappt seinen gesamten
Rumpf einschließlich Lade-, Fehler- und Leerzustand ein; sein Header bleibt zugänglich.

Verwenden Sie `defaultCollapsed` für internen Zustand oder kombinieren Sie `collapsed` mit
`onCollapseChange` für vom Aufrufer verwalteten Zustand. Der Callback meldet angeforderte
Änderungen in beiden Modi. Der öffentliche Hook liefert Zustands-Props, aktivieren Sie
die Fähigkeit beim Übergeben per Spread-Operator also explizit:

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
`actions.toggleCollapse()` des Hooks verwenden, um genau diesen gesteuerten Zustand zu aktualisieren.

## `<DataGridBlock>` – filterbare / sortierbare / paginierte Tabelle {#datagridblock--filterable--sortable--paginated-table}

Der am häufigsten genutzte Block. Er umschließt **MUI X DataGrid** und ergänzt eine
Toolbar, Zeilenaktionen, Auswahl sowie Leer-/Fehlerzustände hinter
einer einzigen Prop-API. Spalten sind MUI-`GridColDef`s und Zeilen werden
direkt über das `rows`-Prop übergeben:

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

Spalten sind standardmäßige MUI-X-`GridColDef`s – `field`, `headerName`,
`flex` / `width`, `sortable`, `renderCell`, `valueGetter` usw.
(kein eigenes `ColumnDef`). Die Spaltensichtbarkeit wird über
`columnVisibilityModel` / `onColumnVisibilityChange` oder den
`columnVisibility`-Umschalter der Toolbar gesteuert. Eigene Toolbar- oder Slot-Kindkomponenten innerhalb von
`<DataGridBlock>` können den Grid-Zustand über `useDataGridBlockContext()` aus
`@omnitron-dev/prism/blocks` auslesen.

### Zeilenaktionen {#row-actions}

`rowActions` werden in einem Menü pro Zeile gerendert – jede Aktion hat einen Key und erhält
die Zeile + das Event:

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
boolean`), `color` und `divider`. (Es gibt kein integriertes
`confirm`-Feld – öffnen Sie Ihren eigenen `<ConfirmDialog>` aus `onClick` heraus.)

### Auswahl & Massenoperationen {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange` meldet das MUI-`GridRowSelectionModel`; steuern Sie
damit Ihre eigene Aktionsleiste für Massenoperationen.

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

### Serverseitige Daten – `useDataGridBlock` {#server-side-data--usedatagridblock}

Für servergesteuerte Paginierung, Sortierung und Filterung verwenden Sie den
`useDataGridBlock`-Hook: Übergeben Sie einen `fetcher` und verteilen Sie seinen Rückgabewert
per Spread auf den Block (Server-Paginierungsmodus):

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
wobei `quickFilterValue` als zusammengefügter Text verfügbar ist. Leiten Sie das
`signal` der Anfrage an Ihren HTTP-Client weiter, um überholte Anfragen abzubrechen. Das Grid zeigt
nur die neueste Antwort an, selbst wenn der Server eine ältere Anfrage später
abschließt. Escape leert die Suche. Übergeben Sie `toolbar={{ show: false }}`, um sie auszublenden.

Der Hook gibt außerdem `refresh()` und `reset()` zurück. Für clientseitige
Daten übergeben Sie einfach das vollständige `rows`-Array und verwenden den standardmäßigen
Paginierungsmodus (`'client'`).

## Wann einen Block verwenden und wann selbst komponieren {#when-to-use-a-block-vs-compose-your-own}

| Greifen Sie zu einem Block, wenn… | Komponieren Sie Komponenten selbst, wenn… |
| --------------------------------- | ----------------------------------------- |
| Die Ansicht einem Standardmuster entspricht | Das Layout von der Vorlage abweicht |
| Sie Konsistenz über viele ähnliche Ansichten wünschen | Die Ansicht einzigartig ist |
| Schnelle Iteration wichtiger ist als volle Kontrolle | Pixelgenauigkeit wichtiger ist als Geschwindigkeit |
| Sie Admin- / Operator-Oberflächen bauen | Sie eine Marketing- oder Produktseite bauen |

Die Blöcke sind Kompositionen aus öffentlichen Komponenten und Hooks, sodass
ein Umstieg problemlos möglich ist. Wenn Ihnen `<DataGridBlock>` nicht mehr ausreicht, wechseln Sie
direkt zu MUI X `<DataGrid>` (oder `<FilterToolbar>` + Prism
`<Table>`), ohne den Rest Ihrer Seite zu ändern.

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

Dieser Einstiegspunkt exportiert `AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender` sowie deren Typen. Guards sind Router-unabhängig. Übergeben Sie einen Authentifizierungs-Hook, der auf der Sitzung der Anwendung und der aktuellen Server-Policy basiert. `RoleBasedGuard` wertet Berechtigungen während des Renderings aus, sodass entzogene Kindkomponenten nicht für einen veralteten Render sichtbar werden können, während ein Effect den Zustand aktualisiert. UI-Guards ersetzen niemals die Autorisierung im Backend.

Omnitron nutzt diesen Einstiegspunkt zusammen mit [RPC-abgeleiteten Capabilities](../../omnitron/access.md) und bewahrt so dieselbe Rollen-Policy in Console und CLI.

## Siehe auch {#see-also}

- [Komponentenkatalog](./components.md) – woraus Blöcke
  zusammengesetzt sind
- [Layouts](./layouts.md) – Grundgerüste, die Blöcke aufnehmen
- [Formulare](./forms.md) – `<AuthBlock>` nutzt diese Primitiven
