---
sidebar_position: 3
id: "pl/frontend/prism/blocks"
slug: "/pl/docs/frontend/prism/blocks"
title: "Bloki"
description: "Pełnostronicowe kompozycje — wstawiasz blok, wypełniasz sloty i wdrażasz gotowy ekran."
locale: "pl"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "776a5541088ddb55"
---

# Bloki {#blocks}

Bloki znajdują się jeden poziom wyżej niż [układy](./layouts.md) i komponenty.
To kompozycje wyższego poziomu — formularze uwierzytelniania ze strażnikami
tras, zwijany panel dashboardu, pełna tabela danych — które wstawiasz do
trasy, podłączasz do callbacków danych i od razu publikujesz.

Zaimportuj `AuthBlock`, `DashboardBlock` oraz `DataGridBlock` z pakietu `@omnitron-dev/prism/blocks`.

## `AuthBlock` — formularze uwierzytelniania i strażnicy tras {#authblock}

`AuthBlock` to **przestrzeń nazw** zawierająca gotowe formularze uwierzytelniania —
`AuthBlock.Login`, `AuthBlock.Register`, `AuthBlock.ForgotPassword`,
`AuthBlock.ResetPassword`, `AuthBlock.VerifyCode` (te same komponenty
są też eksportowane oddzielnie jako `LoginForm`, `RegisterForm` itd.).
Nie istnieje jeden wspólny komponent `<AuthBlock mode="…">` — wyrenderuj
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

| Element (przestrzeń nazw) | Samodzielny eksport | Dane przesyłane przy wysłaniu |
| ------------------------- | ------------------- | ----------------------------- |
| `AuthBlock.Login` | `LoginForm` | `{ email, password, rememberMe? }` |
| `AuthBlock.Register` | `RegisterForm` | `RegisterFormData` |
| `AuthBlock.ForgotPassword` | `ForgotPasswordForm` | `{ email }` |
| `AuthBlock.ResetPassword` | `ResetPasswordForm` | `ResetPasswordFormData` |
| `AuthBlock.VerifyCode` | `VerifyCodeForm` | `{ code }` |

### Wspólne właściwości formularzy {#common-form-props}

| Właściwość | Typ | Uwagi |
| ---------- | --- | ----- |
| `onSubmit` | `(data) => Promise<void> \| void` | Obsługa wysłania formularza |
| `loading` | `boolean` | Wyłącza formularz i wyświetla wskaźnik postępu. Opcjonalne — zobacz poniżej |
| `disabled` | `boolean` | Wyłącza formularz |
| `schema` | `z.ZodSchema` | Nadpisuje wbudowaną walidację Zod |
| `labels` | nadpisania etykiet dla poszczególnych pól | i18n / dostosowanie tekstów |
| `sx` | `SxProps<Theme>` | Style dla kontenera formularza |
| `slotProps` | `{ wrapper, submitButton, textField }` | Nadpisania slotów MUI |

Formularze korzystają wewnętrznie z react-hook-form oraz Zod — walidację
adresu e-mail i błędy na poziomie poszczególnych pól otrzymujesz od razu
w standardzie.

**Nie musisz przekazywać `loading`, aby zapobiec podwójnemu wysłaniu formularza.**
Formularz oczekuje na zakończenie `onSubmit` i wykorzystuje wbudowany stan
`isSubmitting` z react-hook-form, dzięki czemu każda kontrolka pozostaje
wyłączona tak długo, jak długo obietnica jest w toku. Przekaż `loading` wtedy,
gdy to *komponent nadrzędny* zarządza stanem oczekiwania niewidocznym dla
formularza — na przykład podczas przekierowania po zalogowaniu, kiedy przycisk
powinien pozostać nieaktywny także po zakończeniu działania `onSubmit`.

**Komunikaty błędów z `onSubmit` są wyświetlane po uprzedniej sanityzacji.**
Odrzucenie obietnicy jest przechwytywane, a treść błędu renderowana nad
formularzem — chyba że wygląda na informację wewnętrzną: ramkę stosu, kod
errno, fragment zapytania SQL, ścieżkę pliku lub ujawnione dane uwierzytelniające.
Dopasowanie sprawdza *wartość*, więc komunikaty „Password must contain at least
2 digits” oraz „Reset token expired” dotrą do użytkownika, natomiast
`password=hunter2` czy token JWT już nie.

### Właściwości specyficzne dla formularzy {#per-form-props}

| Formularz | Właściwość | Uwagi |
| --------- | ---------- | ----- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | |
| Register / ResetPassword | `minPasswordLength` | Przekazywana do wbudowanego schematu |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | Domyślnie 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | Liczba sekund przed ponownym włączeniem przycisku ponownego wysłania (domyślnie 60) |

Ponowne wysłanie kodu jest zabezpieczone przed drugim kliknięciem, dopóki
pierwsze żądanie jest w toku, więc podwójne kliknięcie wysyła jeden kod
zamiast dwóch — co ma znaczenie w przypadku endpointów z limitem zapytań,
gdzie druga próba potrafi zablokować użytkownikowi właśnie kończony proces.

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

Do sprawdzeń inline eksportowane są funkcje pomocnicze `hasRole` / `hasPermission` / `createConditionalRender`.

## `<DashboardBlock>` — zwijany panel treści {#dashboardblock--collapsible-content-panel}

Użyj `DashboardBlock` dla sekcji z tytułem, która ładuje dane, obsługuje błędy lub zwija się niezależnie od sąsiednich elementów. Przekaż zawartość jako treść komponentu, a akcje drugorzędne umieść w `actions`.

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
| `icon` | `ReactNode` | Wiodąca ikona nagłówka |
| `actions` | `ReactNode` | Slot w prawym górnym rogu nagłówka |
| `children` | `ReactNode` | Treść panelu |
| `footer` | `ReactNode` | Slot stopki |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | Styl wizualny |
| `loading` | `boolean` | Wyświetla szkielet ładowania |
| `error` | `boolean` | Wyświetla stan błędu (`errorConfig`) |
| `collapsible` | `boolean` | Włącza kontrolki zwijania; domyślnie `false` |
| `defaultCollapsed` | `boolean` | Stan początkowy dla niekontrolowanego bloku |
| `mountOnEnter` | `boolean` | Montuje zawartość przy pierwszym rozwinięciu i zachowuje jej stan przy kolejnych zwinięciach |
| `slotProps.header.headingComponent` | od `h1` do `h6` | Wybiera semantyczny poziom nagłówka niezależnie od jego rozmiaru wizualnego |
| `collapsed` / `onCollapseChange` | `boolean` / callback | Stan kontrolowany oraz żądane zmiany |

Od wersji Prism 0.4.13 tytuł i strzałka zwijania tworzą jeden przycisk. Kliknij dowolny z nich, stuknij wiersz nagłówka lub ustaw na nim fokus klawiszem Tab i naciśnij Enter albo Spację. Kolejne naciśnięcie Tab przenosi fokus na akcje drugorzędne, takie jak **Refresh**, które nie zmieniają aktualnego stanu panelu. Czytniki ekranu ogłaszają tytuł oraz stan rozwinięcia. Ta sama wersja wprowadza również `mountOnEnter` oraz `slotProps.header.headingComponent`.

Komponenty `DashboardBlockHeader`, `DashboardBlockContent` oraz
`DashboardBlockFooter` są eksportowane z myślą o w pełni niestandardowej
kompozycji, a `useDashboardBlock` steruje stanem zwinięcia i ładowania.

Możliwość zwijania i sam stan są rozdzielone: bez `collapsible` blok pozostaje
rozwinięty, nie renderuje przycisku zwijania i ignoruje akcje zwijania z kontekstu,
nawet jeśli przekazano stan zwinięty. Niestandardowe nagłówki odczytują tę samą
flagę `collapsible` z `useDashboardBlockContext`. Blok z włączonym zwijaniem
ukrywa całą swoją zawartość — łącznie ze stanami ładowania, błędu i pustego
stanu — natomiast jego nagłówek pozostaje dostępny.

Użyj `defaultCollapsed` dla stanu wewnętrznego lub połącz `collapsed` z
`onCollapseChange`, gdy stanem zarządza komponent wywołujący. Callback zgłasza
żądane zmiany w obu trybach. Publiczny hook dostarcza właściwości stanu, więc
włącz możliwość zwijania jawnie podczas ich przekazywania przez spread:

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

Zewnętrzne kontrolki mogą wywoływać metody `actions.expand()`, `actions.collapse()`
oraz `actions.toggleCollapse()` zwracane przez hook, aby aktualizować ten sam
kontrolowany stan.

## `<DataGridBlock>` — tabela z filtrowaniem, sortowaniem i paginacją {#datagridblock--filterable--sortable--paginated-table}

Najczęściej używany blok. Opakowuje **MUI X DataGrid**, dodając pasek
narzędzi, akcje wierszy, zaznaczanie oraz stany pusty i błędu za spójnym API
opartym na propsach. Kolumny to standardowe obiekty `GridColDef` z MUI,
a wiersze przekazuje się bezpośrednio przez właściwość `rows`:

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

<PrismExample example="data-grid-block" deferred="true" hydrate="visible" locale="pl" />

### Kolumny {#columns}

Kolumny to standardowe obiekty `GridColDef` z MUI X — `field`, `headerName`,
`flex` / `width`, `sortable`, `renderCell`, `valueGetter` itd.
(Nie jest to własny typ `ColumnDef`.) Widocznością kolumn steruje się za pomocą
`columnVisibilityModel` / `onColumnVisibilityChange` lub przełącznika
`columnVisibility` na pasku narzędzi.

### Akcje wiersza {#row-actions}

`rowActions` renderują się w menu przypisanym do każdego wiersza — każda akcja
ma swój klucz i otrzymuje wiersz oraz zdarzenie:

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
`confirm` — otwórz własny `<ConfirmDialog>` z poziomu `onClick`.)

### Zaznaczanie i operacje masowe {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange` przekazuje model zaznaczenia MUI `GridRowSelectionModel`;
na podstawie tego zaznaczenia możesz sterować własnym paskiem akcji masowych.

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

Aby obsłużyć paginację, sortowanie i filtrowanie po stronie serwera, użyj
hooka `useDataGridBlock`: przekaż funkcję `fetcher` i rozłóż zwracany
obiekt na bloku (tryb paginacji serwerowej):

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

Pasek narzędzi zapisuje rozdzielone spacjami frazy wyszukiwania w
`filterModel.quickFilterValues`. Tabele po stronie klienta filtrują wiersze
natychmiast po upływie okna debounce. Tabele serwerowe przekazują te same
frazy do funkcji `fetcher`, gdzie `quickFilterValue` jest dostępne jako
połączony tekst. Przekaż `signal` żądania do swojego klienta HTTP, aby
anulować nieaktualne zapytania. Tabela wyświetla wyłącznie najnowszą odpowiedź,
nawet jeśli serwer ukończy starsze żądanie później. Klawisz Escape czyści
wyszukiwanie. Przekaż `toolbar={{ show: false }}`, aby pominąć pasek narzędzi.

Hook zwraca również metody `refresh()` i `reset()`. W przypadku danych po
stronie klienta wystarczy przekazać pełną tablicę `rows` i pozostawić
domyślny tryb paginacji (`'client'`).

## Kiedy użyć bloku, a kiedy budować z własnych komponentów {#when-to-use-a-block-vs-compose-your-own}

| Sięgnij po blok, gdy… | Składaj komponenty samodzielnie, gdy… |
| --------------------- | ------------------------------------- |
| Ekran odpowiada standardowemu wzorcowi | Układ odbiega od szablonu |
| Zależy Ci na spójności między wieloma podobnymi ekranami | Ekran jest unikatowy |
| Szybkość iteracji jest ważniejsza niż pełna kontrola | Precyzja co do piksela jest ważniejsza niż tempo pracy |
| Tworzysz panele administracyjne / operatorskie | Tworzysz stronę marketingową / wizerunkową |

Bloki są złożeniem publicznych komponentów i hooków, więc rezygnacja z nich
jest prosta. Jeśli wyrośniesz z `<DataGridBlock>`, możesz przejść bezpośrednio
na MUI X `<DataGrid>` (albo `<FilterToolbar>` + `<Table>` z Prism) bez
przebudowy reszty strony.

## Importy z podścieżek {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## Punkt wejścia tylko dla strażników {#guard-only-entry-point}

Użyj `@omnitron-dev/prism/auth`, gdy potrzebujesz samych strażników bez formularzy ani zależności układów:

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

Ten punkt wejścia eksportuje `AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender` oraz ich typy. Strażnicy są niezależni od routera. Dostarcz hook uwierzytelniania oparty na sesji aplikacji i aktualnej polityce serwera. `RoleBasedGuard` weryfikuje uprawnienia podczas renderowania, dzięki czemu odebrane uprawnienia nie mogą na chwilę wyświetlić dzieci w nieaktualnym renderze, zanim efekt zaktualizuje stan. Strażnicy w UI nigdy nie zastępują autoryzacji po stronie backendu.

Omnitron wykorzystuje ten punkt wejścia wraz z [uprawnieniami wyliczanymi z RPC](../../omnitron/access.md), zachowując tę samą politykę ról w Console i CLI.

## Zobacz także {#see-also}

- [Katalog komponentów](./components.md) — z czego składają się bloki
- [Układy](./layouts.md) — szkielet mieszczący bloki
- [Formularze](./forms.md) — prymitywy wykorzystywane przez `<AuthBlock>`
