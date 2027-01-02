---
sidebar_position: 3
id: "pl/frontend/prism/blocks"
slug: "/pl/docs/frontend/prism/blocks"
title: "Bloki"
description: "Pełnostronicowe kompozyty — wstawiasz, wypełniasz sloty i publikujesz ekran."
locale: "pl"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "30a9c5c8bf9a2737"
---

# Bloki {#blocks}

Bloki znajdują się o poziom wyżej niż [układy](./layouts.md) i komponenty.
To kompozyty wyższego poziomu — formularze uwierzytelniania ze strażnikami,
zwijany panel dashboardu, pełna tabela danych — które wstawiasz bezpośrednio
do trasy, podpinasz pod swoje callbacki danych i wdrażasz.

Zaimportuj `AuthBlock`, `DashboardBlock` oraz `DataGridBlock` z `@omnitron-dev/prism/blocks`.

## `AuthBlock` — formularze uwierzytelniania i strażnicy tras {#authblock}

`AuthBlock` to **przestrzeń nazw** gotowych formularzy uwierzytelniania —
`AuthBlock.Login`, `AuthBlock.Register`, `AuthBlock.ForgotPassword`,
`AuthBlock.ResetPassword`, `AuthBlock.VerifyCode` (te same komponenty
są też eksportowane indywidualnie jako `LoginForm`, `RegisterForm` itd.).
Nie ma jednego komponentu `<AuthBlock mode="…">` — wyrenderuj potrzebny
formularz i podepnij jego obsługę `onSubmit`:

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

<PrismExample example="auth-login" deferred="true" hydrate="visible" locale="pl" />

### Formularze {#the-forms}

| Składowa (przestrzeń nazw) | Eksport samodzielny | Payload wysyłki |
| -------------------------- | ------------------- | --------------- |
| `AuthBlock.Login` | `LoginForm` | `{ email, password, rememberMe? }` |
| `AuthBlock.Register` | `RegisterForm` | `RegisterFormData` |
| `AuthBlock.ForgotPassword` | `ForgotPasswordForm` | `{ email }` |
| `AuthBlock.ResetPassword` | `ResetPasswordForm` | `ResetPasswordFormData` |
| `AuthBlock.VerifyCode` | `VerifyCodeForm` | `{ code }` |

### Wspólne właściwości formularzy {#common-form-props}

| Właściwość | Typ | Uwagi |
| ---------- | --- | ----- |
| `onSubmit` | `(data) => Promise<void> \| void` | Funkcja obsługująca wysłanie formularza |
| `loading` | `boolean` | Wyłącza formularz i pokazuje postęp. Opcjonalne — patrz niżej |
| `disabled` | `boolean` | Wyłącza formularz |
| `schema` | `z.ZodSchema` | Nadpisuje wbudowaną walidację Zod |
| `labels` | nadpisania etykiet dla poszczególnych pól | i18n / dostosowanie tekstów |
| `sx` | `SxProps<Theme>` | Style kontenera formularza |
| `slotProps` | `{ wrapper, submitButton, textField }` | Nadpisania slotów MUI |

Formularze wykorzystują wewnętrznie react-hook-form + Zod — walidację
adresu e-mail oraz błędy na poziomie pól otrzymujesz od razu.

**Nie musisz przekazywać `loading`, aby zapobiec podwójnemu wysłaniu.**
Formularz oczekuje na zakończenie `onSubmit` i korzysta z własnego stanu
`isSubmitting` z react-hook-form, więc każda kontrolka pozostaje wyłączona
tak długo, jak długo obietnica jest w toku. Przekaż `loading` wtedy, gdy
*komponent nadrzędny* zarządza stanem oczekiwania niewidocznym dla formularza —
na przykład przekierowaniem po zalogowaniu, podczas którego przycisk powinien
pozostać wyłączony także po rozwiązaniu obietnicy `onSubmit`.

**Komunikaty błędów z `onSubmit` są wyświetlane po oczyszczeniu.** Odrzucenie
obietnicy jest przechwytywane, a jej komunikat renderowany nad formularzem,
o ile nie wygląda jak informacja wewnętrzna — ramka stosu, kod `errno`, fragment
SQL, ścieżka pliku czy wyciek poświadczeń. Dopasowanie sprawdza *wartość*,
więc komunikaty takie jak „Hasło musi zawierać co najmniej 2 cyfry” czy
„Token resetowania wygasł” trafią do użytkownika, natomiast `password=hunter2`
lub token JWT zostaną odfiltrowane.

### Właściwości poszczególnych formularzy {#per-form-props}

| Formularz | Właściwość | Uwagi |
| --------- | ---------- | ----- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | `showRememberMe` oraz `showForgotPassword` domyślnie mają wartość `true` |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | `showNameFields` domyślnie `false`; `requireTerms` domyślnie `true` |
| Register / ResetPassword | `minPasswordLength` | Przekazywane do wbudowanego schematu (domyślnie `8`) |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | Domyślnie 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | Liczba sekund do ponownego włączenia ponownego wysłania (domyślnie 60) |

Ponowne wysłanie kodu jest zabezpieczone przed drugim kliknięciem, dopóki
pierwsze żądanie jest w toku, dzięki czemu podwójne kliknięcie wysyła jeden
kod zamiast dwóch — ma to znaczenie w przypadku endpointów z limitem zapytań,
gdzie druga próba mogłaby zablokować użytkownikowi kończenie całego procesu.

### Strażnicy tras {#route-guards}

Blok eksportuje również komponowalnych strażników tras (każdy przyjmuje hook
`useAuth`, dzięki czemu możesz podpiąć własny magazyn uwierzytelniania):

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

`AuthGuard` przyjmuje także `loadingComponent` i `unauthenticatedComponent`;
`GuestGuard` przyjmuje `loadingComponent`, `onAuthenticated` oraz
`authenticatedComponent`; a `RoleBasedGuard` przyjmuje dodatkowo
`permissionStrategy` (`'any' | 'all'`, domyślnie `'all'`),
`requireEmailVerified` (domyślnie `false`) oraz `onAccessDenied` (wywoływane z
`'not_authenticated' | 'missing_role' | 'missing_permission' | 'email_not_verified'`).

Do sprawdzeń w linii eksportowane są funkcje pomocnicze `hasRole`,
`hasPermission` oraz `createConditionalRender`. Funkcje `hasRole` i
`hasPermission` działają w trybie bezpiecznej odmowy (fail-closed): przekazanie
pustej tablicy wymaganych wartości (`[]`) zawsze zwraca `false`.

## `<DashboardBlock>` — zwijany panel treści {#dashboardblock--collapsible-content-panel}

Używaj `DashboardBlock` dla sekcji z tytułem, które ładują się, zgłaszają błędy
lub zwijają niezależnie od sąsiednich sekcji. Dostarcz treść główną, a akcje
drugorzędne umieść w `actions`.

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

<PrismExample example="dashboard-block" deferred="true" hydrate="visible" locale="pl" />

| Właściwość | Typ | Przeznaczenie |
| ---------- | --- | ------------- |
| `title` / `subtitle` | `string` | Tekst nagłówka |
| `icon` | `ReactNode` | Ikona wiodąca w nagłówku |
| `actions` | `ReactNode` | Slot w prawym górnym rogu nagłówka |
| `children` | `ReactNode` | Treść główna panelu |
| `footer` | `ReactNode` | Slot stopki |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | Styl wizualny |
| `loading` | `boolean` | Wyświetla szkielet ładowania |
| `loadingConfig` | `LoadingConfig` | Nadpisania szkieletu/loadera (`skeleton`, `skeletonRows`, `loadingComponent`) |
| `error` | `boolean` | Wyświetla stan błędu (`errorConfig`) |
| `errorConfig` | `ErrorConfig` | Konfiguracja UI błędu (`message`, `onRetry`, `errorComponent`) |
| `empty` | `boolean` | Wyświetla stan pusty (`emptyConfig`) |
| `emptyConfig` | `EmptyConfig` | Konfiguracja UI stanu pustego (`title`, `description`, `icon`, `action`, `emptyComponent`) |
| `labels` | `DashboardBlockLabels` | Nadpisania tekstów (`error`, `retry`, `expand`, `collapse`) |
| `catchErrors` | `boolean` | Owija treść w wewnętrzny `<ErrorBoundary>` z możliwością ponowienia; domyślnie `true` |
| `disablePadding` | `boolean` | Usuwa dopełnienie (padding) treści; domyślnie `false` |
| `footerDivider` | `boolean` | Renderuje separator nad `footer`; domyślnie `true` |
| `collapsible` | `boolean` | Włącza kontrolki zwijania; domyślnie `false` |
| `defaultCollapsed` | `boolean` | Stan początkowy dla bloku niekontrolowanego |
| `mountOnEnter` | `boolean` | Montuje zawartość przy pierwszym rozwinięciu i zachowuje stan przy kolejnych zwinięciach |
| `slotProps` | `{ header?, content?, footer? }` | Nadpisania slotów, w tym `slotProps.header.headingComponent` (`h1`–`h6`) |
| `collapsed` / `onCollapseChange` | `boolean` / callback | Stan kontrolowany oraz żądania zmiany stanu |
| `sx` | `SxProps<Theme>` | Style kontenera bloku |

Od wersji Prism 0.4.13 tytuł i strzałka tworzą jeden przycisk. Kliknij dowolny
z tych elementów, stuknij wiersz nagłówka albo ustaw na nim fokus klawiszem Tab
i naciśnij Enter lub Spację. Kolejne naciśnięcie Tab przenosi fokus do akcji
drugorzędnych, takich jak **Odśwież**, które pozostawiają panel w jego obecnym
stanie. Czytniki ekranu ogłaszają tytuł oraz stan rozwinięcia. Ta sama wersja
dodaje właściwości `mountOnEnter` oraz `slotProps.header.headingComponent`.

Komponenty `DashboardBlockHeader`, `DashboardBlockContent` oraz
`DashboardBlockFooter` są eksportowane na potrzeby w pełni niestandardowej
kompozycji wraz z typami `EmptyConfig` i `DashboardBlockLabels`, natomiast
hook `useDashboardBlock` steruje stanem zwinięcia, ładowania i błędu
(obejmując metody `actions.setLoading()`, `actions.setError()`,
`actions.clearError()` oraz `actions.reset()`).

Możliwość zwijania oraz stan są rozdzielone: bez `collapsible` blok pozostaje
rozwinięty, nie renderuje przycisku zwijania i ignoruje akcje zwijania z kontekstu,
nawet jeśli przekazano stan zwinięcia. Niestandardowe nagłówki odczytują tę samą
flagę `collapsible` z `useDashboardBlockContext`. Blok z włączonym zwijaniem
zwija całą swoją zawartość, włącznie ze stanami ładowania, błędu i braku danych;
jego nagłówek pozostaje dostępny.

Użyj `defaultCollapsed` dla stanu wewnętrznego albo połącz `collapsed` z
`onCollapseChange`, gdy stanem zarządza komponent wywołujący. W obu trybach
callback informuje o żądanych zmianach. Publiczny hook dostarcza właściwości
stanu, więc podczas ich rozpakowywania włącz samą funkcję zwijania jawnie:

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

Zewnętrzne kontrolki mogą korzystać z metod `actions.expand()`,
`actions.collapse()` oraz `actions.toggleCollapse()` udostępnianych przez hook,
aby aktualizować ten sam kontrolowany stan.

## `<DataGridBlock>` — tabela z filtrowaniem, sortowaniem i stronicowaniem {#datagridblock--filterable--sortable--paginated-table}

Najczęściej używany blok. Opakowuje **MUI X DataGrid** i dodaje pasek narzędzi,
akcje wiersza, zaznaczanie oraz stany braku danych i błędów pod jednym API
właściwości. Kolumny są standardowymi definicjami MUI `GridColDef`, a wiersze
przekazuje się bezpośrednio przez właściwość `rows`:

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

<PrismExample example="data-grid-block" deferred="true" hydrate="visible" locale="pl" />

### Kolumny {#columns}

Kolumny to standardowe obiekty MUI X `GridColDef` — `field`, `headerName`,
`flex` / `width`, `sortable`, `renderCell`, `valueGetter` itd.
(Nie jest to autorski typ `ColumnDef`). Widocznością kolumn steruje się przez
`columnVisibilityModel` / `onColumnVisibilityChange` albo za pomocą przełącznika
`columnVisibility` na pasku narzędzi. Niestandardowy pasek narzędzi lub elementy
podrzędne slotów wewnątrz `<DataGridBlock>` mogą odczytywać stan tabeli przez
`useDataGridBlockContext()` z `@omnitron-dev/prism/blocks`.

### Akcje wiersza {#row-actions}

Gdy dla danego wiersza widoczne są 1–2 akcje, `rowActions` renderują się jako
przyciski `IconButton` w linii z podpowiedziami `Tooltip`; gdy widoczne są 3 lub
więcej akcji, zwijają się do rozwijanego menu przypisanego do wiersza. Każda akcja
ma własny klucz i otrzymuje obiekt wiersza oraz zdarzenie kliknięcia (użyj
`rowActionsWidth`, domyślnie `80`, aby dostosować szerokość kolumny akcji):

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

Akcje obsługują właściwości `disabled` / `hidden` (wartość logiczna lub
`(row) => boolean`), `color` oraz `divider`. (Nie ma wbudowanego pola `confirm` —
otwórz własny `<ConfirmDialog>` z poziomu `onClick`.)

### Zaznaczanie i operacje zbiorcze {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange` przekazuje model `GridRowSelectionModel` z MUI; na podstawie
tego zaznaczenia możesz sterować własnym paskiem akcji zbiorczych.

### Konfiguracja paska narzędzi {#toolbar-config}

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

Domyślnie wszystkie kontrolki paska narzędzi (`quickFilter`, `columnVisibility`,
`densitySelector`, `export.csv`, `export.print`), `selection.enabled` oraz
`disableRowSelectionOnClick` mają wartość `true`, a `height` wynosi domyślnie
`500`. Pola `export.excel`, `export.fileName` oraz
`columnVisibility.defaultModel` są zadeklarowane w `DataGridToolbarConfig` z myślą
o przyszłej kompatybilności, ale w wersji `v0.4.48` nie są jeszcze podpięte do
`DataGrid` z MUI X; gdy potrzebujesz własnej początkowej widoczności kolumn lub
opcji eksportu, przekaż `columnVisibilityModel` lub `slotProps` bezpośrednio do
`<DataGridBlock>`. Dodatkowe właściwości `<DataGridBlock>` obejmują `error`,
`errorMessage`, `onRetry`, `density`, `autoHeight`, `height`, `hideFooter`,
`rowHeight`, `onRowDoubleClick`, `selectionModel`, `slots`, `slotProps`, a także
przełączniki `disableColumnMenu` / `disableColumnFilter` /
`disableColumnSelector` / `disableVirtualization`.

### Dane po stronie serwera — `useDataGridBlock` {#server-side-data--usedatagridblock}

Do stronicowania, sortowania i filtrowania po stronie serwera użyj hooka
`useDataGridBlock`: przekaż funkcję `fetcher`, a zwrócony stan i handlery
podepnij do bloku w trybie stronicowania serwerowego. **Nie** rozpakowuj obiektu
`grid` bezpośrednio na `<DataGridBlock>` — `grid.error` ma typ `Error | null`,
podczas gdy właściwość `error` w `<DataGridBlock>` jest typu `boolean`
(przekonwertuj ją przez `error={!!grid.error}` i `errorMessage={grid.error?.message}`),
natomiast `total`, `refresh` oraz `reset` nie są właściwościami `DataGridBlock`:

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

Pasek narzędzi przekazuje wyszukiwane frazy rozdzielone spacjami do
`filterModel.quickFilterValues`. Tabele klienckie filtrują swoje wiersze
natychmiast po upływie okna debounce. Tabele serwerowe przekazują te same frazy
do funkcji `fetcher`, udostępniając także `quickFilterValue` jako połączony tekst.
Przekazuj `signal` z żądania do swojego klienta HTTP, aby anulować nieaktualne
zapytania. Tabela wyświetla wyłącznie najnowszą odpowiedź, nawet jeśli serwer
zakończy obsługę starszego żądania później. Klawisz Escape czyści wyszukiwanie.
Przekaż `toolbar={{ show: false }}`, aby ukryć pasek narzędzi.

Hook przyjmuje także `initialSortModel`, `initialFilterModel`, `autoFetch`
(domyślnie `true`) oraz `keepPreviousData` (domyślnie `true`) i zwraca `error`
(`Error | null`), `refresh()` oraz `reset()`. Dla danych po stronie klienta
wystarczy przekazać pełną tablicę `rows` i użyć domyślnego trybu stronicowania
(`'client'`).

## Kiedy użyć bloku, a kiedy stworzyć własną kompozycję {#when-to-use-a-block-vs-compose-your-own}

| Sięgnij po blok, gdy… | Komponuj komponenty, gdy… |
| --------------------- | ------------------------- |
| Ekran odpowiada standardowemu wzorcowi | Układ odbiega od szablonu |
| Zależy Ci na spójności wielu podobnych ekranów | Ekran jest unikalny |
| Szybkość iteracji jest ważniejsza niż pełna kontrola | Precyzja co do piksela jest ważniejsza niż szybkość |
| Tworzysz panele administracyjne lub operatorskie | Tworzysz stronę marketingową lub wizerunkową |

Bloki to kompozycje publicznych komponentów i hooków, więc rezygnacja z nich jest prosta. Jeśli wyrośniesz z `<DataGridBlock>`, przejdź bezpośrednio na `<DataGrid>` z MUI X (lub `<FilterToolbar>` + `<Table>` z Prism) bez zmiany reszty strony.

## Importy podścieżek {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## Punkt wejścia wyłącznie dla guardów {#guard-only-entry-point}

Użyj `@omnitron-dev/prism/auth`, gdy potrzebujesz samych guardów bez formularzy i zależności układu:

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

Ten punkt wejścia eksportuje `AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender` oraz ich typy. Guardy są niezależne od routera. Przekaż hook uwierzytelniania oparty na sesji aplikacji i aktualnej polityce serwera. `RoleBasedGuard` weryfikuje uprawnienia podczas renderowania, dzięki czemu komponenty podrzędne z cofniętym dostępem nie mogą pojawić się na nieaktualnym renderze w czasie, gdy efekt aktualizuje stan. Guardy w warstwie UI nigdy nie zastępują autoryzacji po stronie backendu.

Omnitron wykorzystuje ten punkt wejścia wraz z [uprawnieniami wyprowadzanymi z RPC](../../omnitron/access.md), zachowując tę samą politykę ról w Console i CLI.

## Zobacz też {#see-also}

- [Katalog komponentów](./components.md) — z czego składają się bloki
- [Układy](./layouts.md) — powłoki zawierające bloki
- [Formularze](./forms.md) — `<AuthBlock>` korzysta z tych prymitywów
