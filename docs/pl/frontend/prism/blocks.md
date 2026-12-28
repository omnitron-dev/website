---
sidebar_position: 3
id: "pl/frontend/prism/blocks"
slug: "/pl/docs/frontend/prism/blocks"
title: "Bloki"
description: "Pełnostronicowe kompozycje — wstaw jedną, wypełnij sloty i wdróż ekran."
locale: "pl"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "22d600e497139bb6"
---

# Bloki {#blocks}

Bloki znajdują się o jeden poziom wyżej niż [układy](./layouts.md) i komponenty.
To wyższopoziomowe kompozycje — formularze uwierzytelniania + strażnicy,
zwijany panel dashboardu, pełna tabela danych — które wstawiasz
do trasy, podpinasz pod swoje callbacki danych i wdrażasz.

Zaimportuj `AuthBlock`, `DashboardBlock` i `DataGridBlock` z `@omnitron-dev/prism/blocks`.

## `AuthBlock` — formularze uwierzytelniania + strażnicy tras {#authblock}

`AuthBlock` jest **przestrzenią nazw** gotowych formularzy uwierzytelniania —
`AuthBlock.Login`, `AuthBlock.Register`, `AuthBlock.ForgotPassword`,
`AuthBlock.ResetPassword`, `AuthBlock.VerifyCode` (te same
komponenty są również eksportowane pojedynczo jako `LoginForm`,
`RegisterForm` itd.). Nie ma jednego komponentu `<AuthBlock mode="…">` —
wyrenderuj potrzebny formularz i podepnij jego `onSubmit`:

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

| Składowa (przestrzeń nazw) | Osobny eksport | Dane wysyłane w `onSubmit` |
| -------------------------- | -------------- | -------------------------- |
| `AuthBlock.Login` | `LoginForm` | `{ email, password, rememberMe? }` |
| `AuthBlock.Register` | `RegisterForm` | `RegisterFormData` |
| `AuthBlock.ForgotPassword` | `ForgotPasswordForm` | `{ email }` |
| `AuthBlock.ResetPassword` | `ResetPasswordForm` | `ResetPasswordFormData` |
| `AuthBlock.VerifyCode` | `VerifyCodeForm` | `{ code }` |

### Wspólne właściwości formularzy {#common-form-props}

| Prop | Typ | Uwagi |
| ---- | --- | ----- |
| `onSubmit` | `(data) => Promise<void> \| void` | Obsługa wysłania formularza |
| `loading` | `boolean` | Wyłącza formularz i pokazuje postęp. Opcjonalny — zobacz poniżej |
| `disabled` | `boolean` | Wyłącza formularz |
| `schema` | `z.ZodSchema` | Nadpisuje wbudowaną walidację Zod |
| `labels` | nadpisania etykiet dla poszczególnych pól | i18n / dostosowanie tekstów |
| `sx` | `SxProps<Theme>` | Style dla wrappera formularza |
| `slotProps` | `{ wrapper, submitButton, textField }` | Nadpisania slotów MUI |

Formularze używają wewnętrznie react-hook-form + Zod — walidację
e-maila oraz błędy na poziomie pól dostajesz od razu.

**Nie musisz przekazywać `loading`, aby zapobiec podwójnemu wysłaniu.**
Formularz oczekuje na Twój `onSubmit` i korzysta z `isSubmitting`
z react-hook-form, więc wszystkie kontrolki są wyłączone tak długo,
jak trwa wykonanie promise'a. Przekaż `loading`, gdy *rodzic* zarządza
stanem oczekiwania niewidocznym dla formularza — na przykład przekierowaniem
uruchamianym po zalogowaniu, gdzie przycisk powinien pozostać nieaktywny
nawet po zakończeniu `onSubmit`.

**Komunikaty błędów z `onSubmit` są wyświetlane po oczyszczeniu.** Odrzucenie
promise'a jest przechwytywane, a jego komunikat renderowany nad formularzem,
o ile nie wygląda na informację wewnętrzną — ramkę stosu, kod errno,
fragment SQL, ścieżkę pliku lub wyciekłe dane uwierzytelniające. Dopasowanie
sprawdza *wartość*, więc komunikaty typu „Hasło musi zawierać co najmniej
2 cyfry” czy „Token resetowania wygasł” docierają do użytkownika, natomiast
`password=hunter2` oraz token JWT już nie.

### Właściwości poszczególnych formularzy {#per-form-props}

| Formularz | Prop | Uwagi |
| --------- | ---- | ----- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | |
| Register / ResetPassword | `minPasswordLength` | Zasila wbudowany schemat walidacji |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | Domyślnie 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | Sekundy do ponownego aktywowania przycisku Wyślij ponownie (domyślnie 60) |

Ponowne wysłanie kodu jest zabezpieczone przed drugim kliknięciem,
gdy pierwsze żądanie jest jeszcze w toku, dzięki czemu podwójne kliknięcie
wysyła jeden kod zamiast dwóch — ma to znaczenie przy endpointach z limitami
żądań (rate-limiting), gdzie druga próba potrafi zablokować użytkownika
właśnie w trakcie kończenia procesu.

### Strażnicy tras {#route-guards}

Blok eksportuje również komponowalnych strażników tras (każdy przyjmuje
hook `useAuth`, dzięki czemu możesz podpiąć własny store uwierzytelniania):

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

Do sprawdzeń w linii eksportowane są helpery `hasRole` / `hasPermission` /
`createConditionalRender`.

## `<DashboardBlock>` — zwijany panel zawartości {#dashboardblock--collapsible-content-panel}

Używaj `DashboardBlock` dla sekcji z tytułem, która ładuje się, zgłasza błędy lub zwija się niezależnie od sąsiednich sekcji. Dostarcz zawartość, a drugorzędne polecenia umieść w `actions`.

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

| Prop | Typ | Przeznaczenie |
| ---- | --- | ------------- |
| `title` / `subtitle` | `string` | Tekst nagłówka |
| `icon` | `ReactNode` | Wiodąca ikona nagłówka |
| `actions` | `ReactNode` | Prawy górny slot nagłówka |
| `children` | `ReactNode` | Treść panelu |
| `footer` | `ReactNode` | Slot stopki |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | Styl wizualny |
| `loading` | `boolean` | Pokazuje szkielet ładowania |
| `error` | `boolean` | Pokazuje stan błędu (`errorConfig`) |
| `collapsible` | `boolean` | Włącza kontrolki zwijania; domyślnie `false` |
| `defaultCollapsed` | `boolean` | Stan początkowy dla bloku niekontrolowanego |
| `mountOnEnter` | `boolean` | Montuje zawartość przy pierwszym rozwinięciu i zachowuje stan przy kolejnych zwinięciach |
| `slotProps.header.headingComponent` | `h1` do `h6` | Wybór semantycznego poziomu nagłówka niezależnie od jego rozmiaru wizualnego |
| `collapsed` / `onCollapseChange` | `boolean` / callback | Stan kontrolowany oraz żądane zmiany |

Od wersji Prism 0.4.13 tytuł i strzałka (chevron) tworzą jeden przycisk. Kliknij dowolny z nich, dotknij wiersza nagłówka albo ustaw na nim fokus klawiszem Tab i naciśnij Enter lub Spację. Kolejne naciśnięcie Tab przenosi fokus do akcji drugorzędnych, takich jak **Odśwież**, które nie zmieniają aktualnego stanu rozwinięcia panelu. Czytniki ekranu ogłaszają tytuł oraz stan rozwinięcia. Ta sama wersja dodaje również `mountOnEnter` i `slotProps.header.headingComponent`.

`DashboardBlockHeader`, `DashboardBlockContent` oraz
`DashboardBlockFooter` są eksportowane z myślą o w pełni niestandardowej kompozycji,
natomiast `useDashboardBlock` steruje stanem zwinięcia i ładowania.

Możliwość zwijania i sam stan są rozdzielone: bez `collapsible` blok pozostaje
rozwinięty, nie renderuje przycisku zwijania i ignoruje akcje zwijania z kontekstu,
nawet jeśli przekazano stan zwinięty. Niestandardowe nagłówki odczytują tę samą
flagę `collapsible` z `useDashboardBlockContext`. Włączony blok zwija całą
swoją zawartość, włącznie ze stanami ładowania, błędu i pustym; jego nagłówek
pozostaje dostępny.

Użyj `defaultCollapsed` dla stanu wewnętrznego albo połącz `collapsed` z
`onCollapseChange`, gdy stan należy do wywołującego. Callback zgłasza żądane
zmiany w obu trybach. Publiczny hook dostarcza właściwości stanu, więc przy ich
rozpakowywaniu włącz możliwość zwijania jawnie:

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

Zewnętrzne kontrolki mogą używać metod `actions.expand()`, `actions.collapse()` i
`actions.toggleCollapse()` z hooka, aby aktualizować ten sam kontrolowany stan.

## `<DataGridBlock>` — tabela z filtrowaniem, sortowaniem i stronicowaniem {#datagridblock--filterable--sortable--paginated-table}

Najczęściej używany blok. Opakowuje **MUI X DataGrid** i dodaje
pasek narzędzi, akcje wierszy, zaznaczanie oraz stany pusty/błędu za
jednym API opartym na propsach. Kolumny to `GridColDef` z MUI, a wiersze
przekazuje się bezpośrednio przez prop `rows`:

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

Kolumny to standardowe obiekty `GridColDef` z MUI X — `field`, `headerName`,
`flex` / `width`, `sortable`, `renderCell`, `valueGetter` itd.
(Nie ma tu niestandardowego `ColumnDef`). Widoczność kolumn kontroluje się
przez `columnVisibilityModel` / `onColumnVisibilityChange` albo przełącznik
`columnVisibility` na pasku narzędzi. Niestandardowy pasek narzędzi lub dzieci
slotów wewnątrz `<DataGridBlock>` mogą odczytywać stan tabeli przez
`useDataGridBlockContext()` z `@omnitron-dev/prism/blocks`.

### Akcje wiersza {#row-actions}

`rowActions` renderują się w menu dla każdego wiersza — każda akcja ma
klucz i otrzymuje obiekt wiersza + zdarzenie:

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
boolean`), `color` oraz `divider`. (Nie ma wbudowanego pola `confirm` —
własny `<ConfirmDialog>` otwieraj bezpośrednio z `onClick`).

### Zaznaczanie i operacje zbiorcze {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange` zwraca `GridRowSelectionModel` z MUI; na podstawie
tego zaznaczenia możesz zbudować własny pasek akcji zbiorczych.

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

### Dane po stronie serwera — `useDataGridBlock` {#server-side-data--usedatagridblock}

Do stronicowania, sortowania i filtrowania po stronie serwera użyj hooka
`useDataGridBlock`: przekaż funkcję `fetcher` i rozpakuj jej wynik
bezpośrednio na bloku (tryb stronicowania serwerowego):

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

Pasek narzędzi przekazuje rozdzielone spacjami frazy wyszukiwania do
`filterModel.quickFilterValues`. Tabele po stronie klienta filtrują wiersze
natychmiast po oknie debounce. Tabele po stronie serwera przekazują te same
frazy do funkcji `fetcher`, z dostępnym `quickFilterValue` jako połączonym
tekstem. Przekaż `signal` żądania do klienta HTTP, aby anulować nieaktualną
pracę. Tabela wyświetla wyłącznie najnowszą odpowiedź, nawet jeśli serwer
zakończy starsze żądanie później. Klawisz Escape czyści wyszukiwanie. Przekaż
`toolbar={{ show: false }}`, aby ukryć pasek narzędzi.

Hook zwraca również `refresh()` i `reset()`. Dla danych po stronie klienta
po prostu przekaż pełną tablicę `rows` i użyj domyślnego trybu stronicowania
(`'client'`).

## Kiedy użyć bloku, a kiedy komponować własne komponenty {#when-to-use-a-block-vs-compose-your-own}

| Sięgnij po blok, gdy… | Komponuj komponenty, gdy… |
| --------------------- | ------------------------- |
| Ekran odpowiada standardowemu wzorcowi | Układ odbiega od szablonu |
| Zależy Ci na spójności wielu podobnych ekranów | Ekran jest unikatowy |
| Szybkość iteracji jest ważniejsza niż pełna kontrola | Precyzja co do piksela jest ważniejsza niż tempo |
| Budujesz widoki administracyjne / operatorskie | Budujesz stronę marketingową / wizerunkową |

Bloki są kompozycjami publicznych komponentów + hooków, więc
rezygnacja z nich jest tania. Jeśli wyrośniesz z `<DataGridBlock>`, zejdź
bezpośrednio do `<DataGrid>` z MUI X (albo do `<FilterToolbar>` + `<Table>`
z Prism) bez zmieniania reszty strony.

## Importy podścieżek {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## Punkt wejścia tylko dla strażników {#guard-only-entry-point}

Użyj `@omnitron-dev/prism/auth`, gdy potrzebujesz samych strażników bez zależności od formularzy i układów:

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

Ten punkt wejścia eksportuje `AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender` oraz ich typy. Strażnicy są niezależni od routera. Dostarcz hook uwierzytelniania oparty na sesji aplikacji i aktualnej polityce serwera. `RoleBasedGuard` ocenia uprawnienia podczas renderowania, dzięki czemu cofnięte uprawnienia dzieci nie mogą pojawić się na ułamek sekundy przy nieaktualnym renderze, zanim efekt zaktualizuje stan. Strażnicy UI nigdy nie zastępują autoryzacji po stronie backendu.

Omnitron używa tego punktu wejścia wraz z [uprawnieniami wywodzonymi z RPC](../../omnitron/access.md), utrzymując tę samą politykę ról w Console i CLI.

## Zobacz także {#see-also}

- [Katalog komponentów](./components.md) — z czego składają się bloki
- [Układy](./layouts.md) — szkielety utrzymujące bloki
- [Formularze](./forms.md) — `<AuthBlock>` korzysta z tych prymitywów
