---
sidebar_position: 3
id: "pl/frontend/prism/blocks"
slug: "/pl/docs/frontend/prism/blocks"
title: "Bloki"
description: "Pełnostronicowe kompozycje — wstaw, wypełnij sloty i dostarcz gotowy ekran."
locale: "pl"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "bc5ba640b872dcbb"
---

# Bloki {#blocks}

Bloki znajdują się poziom wyżej niż [układy](./layouts.md) oraz komponenty.
Są to złożone elementy wyższego poziomu — formularze uwierzytelniania ze strażnikami tras,
zwijany panel pulpitu nawigacyjnego czy kompletna siatka danych — które wystarczy osadzić
w trasie, podpiąć do callbacków danych i wdrożyć.

Zaimportuj `AuthBlock`, `DashboardBlock` i `DataGridBlock` z `@omnitron-dev/prism/blocks`.

## `AuthBlock` — formularze uwierzytelniania i strażnicy tras {#authblock}

`AuthBlock` to **przestrzeń nazw** gotowych formularzy uwierzytelniania —
`AuthBlock.Login`, `AuthBlock.Register`, `AuthBlock.ForgotPassword`,
`AuthBlock.ResetPassword`, `AuthBlock.VerifyCode` (te same komponenty
są też eksportowane osobno jako `LoginForm`, `RegisterForm` itd.).
Nie istnieje pojedynczy komponent `<AuthBlock mode="…">` — wyrenderuj
potrzebny formularz i podepnij jego `onSubmit`:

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

| Składowa (przestrzeń nazw) | Osobny eksport | Dane przekazywane przy wysyłce |
| -------------------------- | -------------- | ------------------------------ |
| `AuthBlock.Login` | `LoginForm` | `{ email, password, rememberMe? }` |
| `AuthBlock.Register` | `RegisterForm` | `RegisterFormData` |
| `AuthBlock.ForgotPassword` | `ForgotPasswordForm` | `{ email }` |
| `AuthBlock.ResetPassword` | `ResetPasswordForm` | `ResetPasswordFormData` |
| `AuthBlock.VerifyCode` | `VerifyCodeForm` | `{ code }` |

### Wspólne właściwości formularzy {#common-form-props}

| Właściwość | Typ | Uwagi |
| ---------- | --- | ----- |
| `onSubmit` | `(data) => Promise<void> \| void` | Funkcja obsługi wysyłki formularza |
| `loading` | `boolean` | Blokuje formularz i pokazuje stan ładowania. Opcjonalne — patrz niżej |
| `disabled` | `boolean` | Wyłącza formularz |
| `schema` | `z.ZodSchema` | Nadpisuje wbudowaną walidację Zod |
| `labels` | nadpisania etykiet dla poszczególnych pól | Internacjonalizacja / dostosowanie tekstów |
| `sx` | `SxProps<Theme>` | Style dla kontenera formularza |
| `slotProps` | `{ wrapper, submitButton, textField }` | Nadpisania slotów MUI |

Formularze wewnętrznie korzystają z react-hook-form + Zod — walidację adresu e-mail
oraz błędy na poziomie pól dostajesz od razu w standardzie.

**Nie musisz przekazywać `loading`, aby zapobiec podwójnemu wysłaniu formularza.**
Formularz oczekuje na zakończenie `onSubmit` i korzysta z `isSubmitting`
z react-hook-form, więc wszystkie kontrolki pozostają zablokowane przez cały czas
trwania obietnicy (promise). Przekazuj `loading` wtedy, gdy *komponent nadrzędny* zarządza
stanem oczekiwania niewidocznym dla formularza — na przykład przekierowaniem po logowaniu,
gdy przycisk powinien pozostać zablokowany nawet po zakończeniu `onSubmit`.

**Komunikaty błędów z `onSubmit` są wyświetlane po oczyszczeniu (sanityzacji).** Odrzucenie
obietnicy jest przechwytywane, a jego komunikat renderowany nad formularzem — chyba że wygląda
na informację wewnętrzną: ramkę stosu wywołań, kod errno, fragment zapytania SQL,
ścieżkę pliku lub wyciek danych uwierzytelniających. Dopasowanie sprawdza *wartość*, więc
komunikaty „Password must contain at least 2 digits” oraz „Reset token expired”
trafią do użytkownika, natomiast `password=hunter2` lub token JWT zostaną odfiltrowane.

### Właściwości poszczególnych formularzy {#per-form-props}

| Formularz | Właściwość | Uwagi |
| --------- | ---------- | ----- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | `showRememberMe` i `showForgotPassword` mają domyślnie wartość `true` |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | `showNameFields` ma domyślnie `false`; `requireTerms` ma domyślnie `true` |
| Register / ResetPassword | `minPasswordLength` | Zasila wbudowany schemat walidacji (domyślnie `8`) |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | Domyślnie 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | Liczba sekund do ponownego odblokowania przycisku ponownego wysłania (domyślnie 60) |

Ponowne wysłanie kodu jest zabezpieczone przed drugim kliknięciem, dopóki pierwsze żądanie
wciąż trwa, dzięki czemu podwójne kliknięcie wysyła jeden kod zamiast dwóch — ma to duże znaczenie
przy endpointach objętych limitem zapytań, gdzie druga próba potrafi zablokować użytkownika
w trakcie kończenia procesu.

### Strażnicy tras {#route-guards}

Blok eksportuje również komponowalnych strażników tras (każdy przyjmuje
hook `useAuth`, dzięki czemu możesz podłączyć własny store uwierzytelniania):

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

`AuthGuard` przyjmuje również `loadingComponent` i `unauthenticatedComponent`;
`GuestGuard` przyjmuje `loadingComponent`, `onAuthenticated` oraz
`authenticatedComponent`; z kolei `RoleBasedGuard` przyjmuje dodatkowo
`permissionStrategy` (`'any' | 'all'`, domyślnie `'all'`),
`requireEmailVerified` (domyślnie `false`) oraz `onAccessDenied` (wywoływane z
`'not_authenticated' | 'missing_role' | 'missing_permission' | 'email_not_verified'`).

Do sprawdzeń w linii (inline) eksportowane są funkcje pomocnicze `hasRole`,
`hasPermission` oraz `createConditionalRender`. Funkcje `hasRole` i `hasPermission`
działają w trybie fail-closed: przekazanie pustej tablicy wymaganych uprawnień lub ról (`[]`)
zawsze zwraca `false`.

## `<DashboardBlock>` — zwijany panel zawartości {#dashboardblock--collapsible-content-panel}

Używaj `DashboardBlock` do sekcji z tytułem, które ładują dane, zgłaszają błędy lub zwijają się niezależnie od sąsiednich bloków. Dostarcz zawartość główną, a akcje drugorzędne umieść w `actions`.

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
| `icon` | `ReactNode` | Ikona początkowa nagłówka |
| `actions` | `ReactNode` | Slot w prawym górnym rogu nagłówka |
| `children` | `ReactNode` | Treść panelu |
| `footer` | `ReactNode` | Slot stopki |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | Styl wizualny |
| `loading` | `boolean` | Wyświetla szkielet ładowania |
| `loadingConfig` | `LoadingConfig` | Nadpisania szkieletu/loadera (`skeleton`, `skeletonRows`, `loadingComponent`) |
| `error` | `boolean` | Wyświetla stan błędu (`errorConfig`) |
| `errorConfig` | `ErrorConfig` | Konfiguracja UI błędu (`message`, `onRetry`, `errorComponent`) |
| `empty` | `boolean` | Wyświetla stan pusty (`emptyConfig`) |
| `emptyConfig` | `EmptyConfig` | Konfiguracja UI stanu pustego (`title`, `description`, `icon`, `action`, `emptyComponent`) |
| `labels` | `DashboardBlockLabels` | Nadpisania tekstów (`error`, `retry`, `expand`, `collapse`) |
| `catchErrors` | `boolean` | Otacza treść wewnętrznym `<ErrorBoundary>` z opcją ponowienia; domyślnie `true` |
| `disablePadding` | `boolean` | Usuwa wewnętrzne dopełnienie (padding) treści; domyślnie `false` |
| `footerDivider` | `boolean` | Renderuje separator nad `footer`; domyślnie `true` |
| `collapsible` | `boolean` | Włącza kontrolki zwijania; domyślnie `false` |
| `defaultCollapsed` | `boolean` | Stan początkowy dla bloku niekontrolowanego |
| `mountOnEnter` | `boolean` | Montuje zawartość przy pierwszym rozwinięciu i zachowuje jej stan przy kolejnych zwinięciach |
| `slotProps` | `{ header?, content?, footer? }` | Nadpisania slotów, w tym `slotProps.header.headingComponent` (`h1`–`h6`) |
| `collapsed` / `onCollapseChange` | `boolean` / callback | Stan kontrolowany i zgłaszane żądania jego zmiany |
| `sx` | `SxProps<Theme>` | Style dla kontenera bloku |

Od wersji Prism 0.4.13 tytuł i ikona strzałki (chevron) tworzą jeden przycisk. Kliknij dowolny z tych elementów, stuknij w wiersz nagłówka albo ustaw na nim fokus klawiszem Tab i naciśnij Enter lub Spację. Klawisz Tab przechodzi następnie do akcji drugorzędnych, takich jak **Odśwież**, które nie zmieniają bieżącego stanu zwinięcia panelu. Czytniki ekranu ogłaszają tytuł oraz stan rozwinięcia. Ta sama wersja wprowadza również `mountOnEnter` i `slotProps.header.headingComponent`.

Komponenty `DashboardBlockHeader`, `DashboardBlockContent` oraz
`DashboardBlockFooter` są eksportowane na potrzeby w pełni niestandardowej kompozycji,
a hook `useDashboardBlock` steruje stanem zwijania, ładowania i błędów (w tym poprzez
`actions.setLoading()`, `actions.setError()`, `actions.clearError()` oraz
`actions.reset()`). Zwróć uwagę, że `EmptyConfig` oraz `DashboardBlockLabels` są
eksportowane z wewnętrznego modułu komponentu, a nie re-eksportowane z głównego
pliku indeksowego `@omnitron-dev/prism/blocks`.

Możliwość zwijania oraz sam stan są rozdzielone: bez `collapsible` blok pozostaje
rozwinięty, nie renderuje przycisku zwijania i ignoruje akcje zwijania z kontekstu, nawet
jeśli przekazano stan zwinięty. Niestandardowe nagłówki odczytują tę samą flagę `collapsible`
z `useDashboardBlockContext`. Gdy funkcja jest włączona, blok zwija całą swoją
zawartość, włącznie ze stanami ładowania, błędu i pustym, podczas gdy nagłówek pozostaje dostępny.

Użyj `defaultCollapsed` dla stanu wewnętrznego albo połącz `collapsed` z
`onCollapseChange`, gdy stanem zarządza komponent wywołujący. W obu trybach callback zgłasza
żądane zmiany. Publiczny hook dostarcza właściwości stanu, więc przy ich rozpakowywaniu
(spread) włącz możliwość zwijania jawnie:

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

Zewnętrzne kontrolki mogą korzystać z metod `actions.expand()`, `actions.collapse()` oraz
`actions.toggleCollapse()` udostępnianych przez hook, aby aktualizować ten sam kontrolowany stan.

## `<DataGridBlock>` — tabela z filtrowaniem, sortowaniem i stronicowaniem {#datagridblock--filterable--sortable--paginated-table}

Najczęściej używany blok. Opakowuje **MUI X DataGrid** i dodaje
pasek narzędzi, akcje wierszy, zaznaczanie oraz stany pusty i błędu pod
jednym spójnym API właściwości. Kolumny są definicjami `GridColDef` z MUI, a wiersze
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

Kolumny to standardowe definicje `GridColDef` z MUI X — `field`, `headerName`,
`flex` / `width`, `sortable`, `renderCell`, `valueGetter` itd.
(a nie autorski typ `ColumnDef`). Widocznością kolumn steruje się za pomocą
`columnVisibilityModel` / `onColumnVisibilityChange` albo przełącznika
`columnVisibility` na pasku narzędzi. Niestandardowy pasek narzędzi lub komponenty potomne slotów
wewnątrz `<DataGridBlock>` mogą odczytywać stan tabeli przez `useDataGridBlockContext()` z
`@omnitron-dev/prism/blocks`.

### Akcje wierszy {#row-actions}

Gdy dla danego wiersza widoczne są 1–2 akcje, `rowActions` renderują się jako przyciski
`IconButton` w linii z etykietami `Tooltip`; gdy widoczne są 3 lub więcej akcje,
zwijają się do rozwijanego menu dla wiersza. Każda akcja ma swój klucz i otrzymuje
wiersz oraz zdarzenie kliknięcia (użyj `rowActionsWidth`, domyślnie `80`, aby dostosować
szerokość kolumny akcji):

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

Akcje obsługują `disabled` / `hidden` (wartość logiczna lub `(row) =>
boolean`), `color` oraz `divider`. (Nie ma wbudowanego pola
`confirm` — własne okno `<ConfirmDialog>` otwórz z poziomu `onClick`.)

### Zaznaczanie i operacje zbiorcze {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange` przekazuje model `GridRowSelectionModel` z MUI; na podstawie tego zaznaczenia
możesz sterować własnym paskiem akcji zbiorczych.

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
`disableRowSelectionOnClick` mają wartość `true`, a `height` ma domyślnie wartość `500`.
Pola `export.excel`, `export.fileName` oraz `columnVisibility.defaultModel` są
zadeklarowane w `DataGridToolbarConfig` na potrzeby przyszłej kompatybilności, ale w wersji `v0.4.43`
nie są jeszcze podłączone do MUI X `DataGrid`; jeśli potrzebujesz własnej początkowej widoczności
kolumn lub opcji eksportu, przekaż `columnVisibilityModel` lub `slotProps` bezpośrednio do
`<DataGridBlock>`. Dodatkowe właściwości `<DataGridBlock>` obejmują `error`, `errorMessage`,
`onRetry`, `density`, `autoHeight`, `height`, `hideFooter`, `rowHeight`,
`onRowDoubleClick`, `selectionModel`, `slots`, `slotProps` oraz przełączniki
`disableColumnMenu` / `disableColumnFilter` / `disableColumnSelector` /
`disableVirtualization`.

### Dane po stronie serwera — `useDataGridBlock` {#server-side-data--usedatagridblock}

Do stronicowania, sortowania i filtrowania po stronie serwera użyj hooka `useDataGridBlock`:
przekaż funkcję `fetcher` i podepnij zwracany przez niego stan oraz handlery do bloku
w trybie stronicowania serwerowego. **Nie** rozpakowuj (spread) obiektu `grid` bezpośrednio na `<DataGridBlock>`
— `grid.error` ma typ `Error | null`, podczas gdy właściwość `error` w `<DataGridBlock>` jest typu
`boolean` (przekonwertuj ją przez `error={!!grid.error}` i `errorMessage={grid.error?.message}`),
a ponadto `total`, `refresh` oraz `reset` nie są właściwościami `DataGridBlock`:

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

Pasek narzędzi umieszcza rozdzielone spacjami wyszukiwane frazy w
`filterModel.quickFilterValues`. Tabele po stronie klienta filtrują wiersze natychmiast
po upływie okna debounce. Tabele serwerowe przekazują te same frazy do funkcji `fetcher`,
gdzie dostępna jest też wartość `quickFilterValue` jako połączony tekst. Przekaż
`signal` żądania do swojego klienta HTTP, aby anulować nieaktualne zapytania. Tabela wyświetla
wyłącznie najnowszą odpowiedź, nawet jeśli serwer ukończy starsze żądanie później.
Klawisz Escape czyści wyszukiwanie. Przekaż `toolbar={{ show: false }}`, aby ukryć pasek narzędzi.

Hook przyjmuje również `initialSortModel`, `initialFilterModel`, `autoFetch`
(domyślnie `true`) oraz `keepPreviousData` (domyślnie `true`), a zwraca `error`
(`Error | null`), `refresh()` i `reset()`. W przypadku danych po stronie klienta wystarczy przekazać
pełną tablicę `rows` i użyć domyślnego trybu stronicowania (`'client'`).

## Kiedy użyć bloku, a kiedy tworzyć własną kompozycję {#when-to-use-a-block-vs-compose-your-own}

| Wybierz blok, gdy… | Komponuj komponenty, gdy… |
| ----------------------- | ------------------------ |
| Ekran odpowiada standardowemu wzorcowi | Układ odbiega od szablonu |
| Zależy Ci na spójności między wieloma podobnymi ekranami | Ekran jest unikalny |
| Szybkość iteracji jest ważniejsza niż pełna kontrola | Precyzja co do piksela jest ważniejsza niż szybkość |
| Budujesz interfejsy administracyjne / operatorskie | Budujesz stronę marketingową / wizerunkową |

Bloki są kompozycjami publicznych komponentów i hooków, więc
rezygnacja z nich jest tania. Jeśli przestaniesz mieścić się w możliwościach `<DataGridBlock>`, przejdź bezpośrednio na
MUI X `<DataGrid>` (lub `<FilterToolbar>` + `<Table>` z
Prism) bez zmieniania reszty strony.

## Importy z podścieżek {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## Punkt wejścia wyłącznie dla guardów {#guard-only-entry-point}

Użyj `@omnitron-dev/prism/auth`, gdy potrzebujesz samych guardów bez zależności od formularzy ani układów:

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

Ten punkt wejścia eksportuje `AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender` oraz ich typy. Guardy są niezależne od routera. Dostarcz hook uwierzytelniania oparty na sesji aplikacji i aktualnej polityce serwera. `RoleBasedGuard` ocenia uprawnienia podczas renderowania, dzięki czemu elementy podrzędne z cofniętymi uprawnieniami nie pojawią się w nieaktualnym renderze podczas aktualizacji stanu przez efekt. Guardy w UI nigdy nie zastępują autoryzacji po stronie backendu.

Omnitron wykorzystuje ten punkt wejścia z [uprawnieniami wyprowadzanymi z RPC](../../omnitron/access.md), zachowując tę samą politykę ról w Console i CLI.

## Zobacz także {#see-also}

- [Katalog komponentów](./components.md) — z czego składają się
  bloki
- [Układy](./layouts.md) — powłoki zawierające bloki
- [Formularze](./forms.md) — `<AuthBlock>` korzysta z tych prymitywów
