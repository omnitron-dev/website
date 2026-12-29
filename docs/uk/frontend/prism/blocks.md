---
sidebar_position: 3
id: "uk/frontend/prism/blocks"
slug: "/uk/docs/frontend/prism/blocks"
title: "Блоки"
description: "Повносторінкові композити — додавайте блок, заповнюйте слоти й випускайте готовий екран."
locale: "uk"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "bc5ba640b872dcbb"
---

# Блоки {#blocks}

Блоки розташовані на один рівень вище за [макети](./layouts.md) та компоненти.
Це високорівневі композити — форми автентифікації + захисники,
згортана панель дашборду, повноцінна таблиця даних — які ви додаєте
в маршрут, підключаєте до своїх колбеків даних і запускаєте у роботу.

Імпортуйте `AuthBlock`, `DashboardBlock` і `DataGridBlock` із `@omnitron-dev/prism/blocks`.

## `AuthBlock` — форми автентифікації та захисники маршрутів {#authblock}

`AuthBlock` — це **простір імен** із готовими формами автентифікації:
`AuthBlock.Login`, `AuthBlock.Register`, `AuthBlock.ForgotPassword`,
`AuthBlock.ResetPassword`, `AuthBlock.VerifyCode` (ці самі
компоненти також експортуються окремо як `LoginForm`,
`RegisterForm` тощо). Єдиного компонента `<AuthBlock mode="…">`
немає — рендерите потрібну форму й передайте їй `onSubmit`:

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

<PrismExample example="auth-login" deferred="true" hydrate="visible" locale="uk" />

### Форми {#the-forms}

| Елемент (простір імен) | Окремий експорт | Корисне навантаження при надсиланні |
| ------------------ | ----------------- | -------------- |
| `AuthBlock.Login` | `LoginForm` | `{ email, password, rememberMe? }` |
| `AuthBlock.Register` | `RegisterForm` | `RegisterFormData` |
| `AuthBlock.ForgotPassword` | `ForgotPasswordForm` | `{ email }` |
| `AuthBlock.ResetPassword` | `ResetPasswordForm` | `ResetPasswordFormData` |
| `AuthBlock.VerifyCode` | `VerifyCodeForm` | `{ code }` |

### Спільні пропси форм {#common-form-props}

| Проп | Тип | Примітки |
| ---- | ---- | ----- |
| `onSubmit` | `(data) => Promise<void> \| void` | Обробник надсилання форми |
| `loading` | `boolean` | Вимикає форму й показує індикатор виконання. Необов'язково — див. нижче |
| `disabled` | `boolean` | Вимкнути форму |
| `schema` | `z.ZodSchema` | Перевизначити вбудовану валідацію Zod |
| `labels` | перевизначення підписів для окремих полів | Локалізація (i18n) / налаштування текстів |
| `sx` | `SxProps<Theme>` | Стилі для обгортки форми |
| `slotProps` | `{ wrapper, submitButton, textField }` | Перевизначення слотів MUI |

Форми використовують react-hook-form + Zod під капотом — ви одразу отримуєте
валідацію електронної пошти та помилки на рівні полів.

**Вам не потрібно передавати `loading`, щоб запобігти подвійному надсиланню.**
Форма очікує завершення вашого `onSubmit` і спирається на власний стан
`isSubmitting` у react-hook-form, тож усі елементи керування вимкнені, доки
проміс перебуває в очікуванні. Передавайте `loading`, коли *батьківський компонент* володіє
станом очікування, якого форма не бачить — наприклад, перенаправлення після входу,
коли кнопка має залишатися вимкненою навіть після завершення `onSubmit`.

**Повідомлення про помилки з `onSubmit` відображаються після санітизації.** Відхилений
проміс перехоплюється, а його повідомлення показується над формою — якщо воно не схоже
на внутрішню технічну деталь: кадр стека, код errno, фрагмент SQL, шлях до
файлу або витік облікових даних. Перевірка застосовується саме до *значення*, тому
повідомлення на кшталт "Password must contain at least 2 digits" та "Reset token expired"
дійдуть до користувача, а `password=hunter2` чи JWT — ні.

### Пропси окремих форм {#per-form-props}

| Форма | Проп | Примітки |
| ---- | ---- | ----- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | `showRememberMe` і `showForgotPassword` за замовчуванням мають значення `true` |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | `showNameFields` за замовчуванням `false`; `requireTerms` за замовчуванням `true` |
| Register / ResetPassword | `minPasswordLength` | Передається у вбудовану схему (за замовчуванням `8`) |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | За замовчуванням 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | Секунди до повторного увімкнення кнопки Resend (за замовчуванням 60) |

Повторне надсилання захищене від другого натискання, поки перший запит іще
триває, тож подвійний клік надсилає один код замість двох — це особливо важливо
для ендпоінтів з обмеженням частоти запитів (rate limit), де друга спроба може
заблокувати користувача під час завершення сценарію.

### Захисники маршрутів {#route-guards}

Блок також експортує композиційні захисники маршрутів (кожен приймає
хук `useAuth`, щоб ви могли підключити власне сховище автентифікації):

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

`AuthGuard` також приймає `loadingComponent` і `unauthenticatedComponent`;
`GuestGuard` приймає `loadingComponent`, `onAuthenticated` і
`authenticatedComponent`; а `RoleBasedGuard` додатково приймає
`permissionStrategy` (`'any' | 'all'`, за замовчуванням `'all'`),
`requireEmailVerified` (за замовчуванням `false`) та `onAccessDenied` (викликається з
`'not_authenticated' | 'missing_role' | 'missing_permission' | 'email_not_verified'`).

Допоміжні функції `hasRole`, `hasPermission` і `createConditionalRender`
експортуються для вбудованих перевірок. `hasRole` і `hasPermission` працюють за принципом fail-closed:
передача порожнього масиву обов'язкових значень (`[]`) завжди повертає `false`.

## `<DashboardBlock>` — згортана панель контенту {#dashboardblock--collapsible-content-panel}

Використовуйте `DashboardBlock` для секції із заголовком, яка завантажується, завершується з помилкою або згортається незалежно від сусідніх блоків. Передайте контент, а другорядні команди розмістіть в `actions`.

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

<PrismExample example="dashboard-block" deferred="true" hydrate="visible" locale="uk" />

| Проп | Тип | Призначення |
| ---- | ---- | ------- |
| `title` / `subtitle` | `string` | Текст заголовка |
| `icon` | `ReactNode` | Початкова іконка заголовка |
| `actions` | `ReactNode` | Слот у верхньому правому куті заголовка |
| `children` | `ReactNode` | Вміст панелі |
| `footer` | `ReactNode` | Слот нижньої частини (футера) |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | Візуальний стиль |
| `loading` | `boolean` | Показує скелетон завантаження |
| `loadingConfig` | `LoadingConfig` | Перевизначення скелетона/індикатора (`skeleton`, `skeletonRows`, `loadingComponent`) |
| `error` | `boolean` | Показує стан помилки (`errorConfig`) |
| `errorConfig` | `ErrorConfig` | Конфігурація UI помилки (`message`, `onRetry`, `errorComponent`) |
| `empty` | `boolean` | Показує порожній стан (`emptyConfig`) |
| `emptyConfig` | `EmptyConfig` | Конфігурація порожнього UI (`title`, `description`, `icon`, `action`, `emptyComponent`) |
| `labels` | `DashboardBlockLabels` | Перевизначення текстів (`error`, `retry`, `expand`, `collapse`) |
| `catchErrors` | `boolean` | Обгортає вміст у внутрішній `<ErrorBoundary>` із кнопкою повтору; за замовчуванням `true` |
| `disablePadding` | `boolean` | Прибирає внутрішні відступи тіла; за замовчуванням `false` |
| `footerDivider` | `boolean` | Відображає розділювач над `footer`; за замовчуванням `true` |
| `collapsible` | `boolean` | Вмикає елементи керування згортанням; за замовчуванням `false` |
| `defaultCollapsed` | `boolean` | Початковий стан для некерованого блока |
| `mountOnEnter` | `boolean` | Монтує вміст при першому розгортанні й зберігає стан при наступних згортаннях |
| `slotProps` | `{ header?, content?, footer? }` | Перевизначення слотів, зокрема `slotProps.header.headingComponent` (`h1`–`h6`) |
| `collapsed` / `onCollapseChange` | `boolean` / колбек | Керований стан і запитувані зміни |
| `sx` | `SxProps<Theme>` | Стилі для контейнера блока |

Починаючи з Prism 0.4.13, заголовок і шеврон утворюють єдину кнопку. Натисніть на будь-який із них, торкніться рядка заголовка або переведіть на нього фокус клавішею Tab і натисніть Enter чи Space. Наступне натискання Tab переводить фокус на другорядні дії, наприклад **Refresh**, які залишають панель у поточному стані. Читачі екрана озвучують заголовок і стан розгортання. Ця ж версія додає `mountOnEnter` та `slotProps.header.headingComponent`.

`DashboardBlockHeader`, `DashboardBlockContent` і
`DashboardBlockFooter` експортуються для повністю кастомної композиції,
а `useDashboardBlock` керує станами згортання, завантаження та помилки (включно з
`actions.setLoading()`, `actions.setError()`, `actions.clearError()` і
`actions.reset()`). Зауважте, що `EmptyConfig` і `DashboardBlockLabels`
експортуються із внутрішнього модуля компонента, а не реекспортуються з
barrel-файлу `@omnitron-dev/prism/blocks`.

Можливість згортання і поточний стан розділені: без `collapsible` блок залишається
розгорнутим, не рендерить кнопку згортання та ігнорує дії згортання з контексту, навіть
якщо було передано стан згортання. Кастомні заголовки зчитують той самий прапорець `collapsible`
із `useDashboardBlockContext`. Увімкнений блок згортає весь свій
вміст, включно зі станами завантаження, помилки та порожнього стану; заголовок при цьому залишається доступним.

Використовуйте `defaultCollapsed` для внутрішнього стану або поєднуйте `collapsed` із
`onCollapseChange`, якщо станом володіє компонент виклику. Колбек повідомляє про запитувані
зміни в обох режимах. Публічний хук надає пропси стану, тож явно вмикайте
можливість згортання під час їх розгортання (spread):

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

Зовнішні елементи керування можуть використовувати `actions.expand()`, `actions.collapse()` і
`actions.toggleCollapse()` цього хука для оновлення того самого керованого стану.

## `<DataGridBlock>` — таблиця з фільтрацією, сортуванням і пагінацією {#datagridblock--filterable--sortable--paginated-table}

Найчастіше використовуваний блок. Він обгортає **MUI X DataGrid** і додає
панель інструментів, дії над рядками, вибір рядків та стани порожніх даних / помилок за
єдиним API пропсів. Стовпці є стандартними `GridColDef` із MUI, а рядки передаються
безпосередньо через проп `rows`:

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

<PrismExample example="data-grid-block" deferred="true" hydrate="visible" locale="uk" />

### Стовпці {#columns}

Стовпці є стандартними `GridColDef` із MUI X — `field`, `headerName`,
`flex` / `width`, `sortable`, `renderCell`, `valueGetter` тощо
(не окремий кастомний `ColumnDef`). Видимість стовпців керується через
`columnVisibilityModel` / `onColumnVisibilityChange` або перемикач
`columnVisibility` на панелі інструментів. Кастомна панель інструментів або дочірні елементи слотів усередині
`<DataGridBlock>` можуть читати стан таблиці через `useDataGridBlockContext()` із
`@omnitron-dev/prism/blocks`.

### Дії над рядками {#row-actions}

Коли для рядка видимі 1–2 дії, `rowActions` рендеряться як вбудовані
`IconButton` із `Tooltip`; коли видимих дій 3 або більше, вони
згортаються у випадаюче меню для кожного рядка. Кожна дія має ключ і отримує
рядок та подію кліку (використовуйте `rowActionsWidth`, за замовчуванням `80`, щоб налаштувати ширину
стовпця дій):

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

Дії підтримують `disabled` / `hidden` (булеве значення або `(row) =>
boolean`), `color` і `divider`. (Вбудованого поля `confirm`
немає — відкривайте власний `<ConfirmDialog>` з `onClick`.)

### Вибір і масові операції {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange` передає MUI `GridRowSelectionModel`; будуйте
власну панель масових дій на основі цього вибору.

### Налаштування панелі інструментів {#toolbar-config}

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

За замовчуванням усі елементи керування панелі інструментів (`quickFilter`, `columnVisibility`,
`densitySelector`, `export.csv`, `export.print`), `selection.enabled` і
`disableRowSelectionOnClick` мають значення `true`, а `height` за замовчуванням дорівнює `500`.
`export.excel`, `export.fileName` і `columnVisibility.defaultModel`
оголошені в `DataGridToolbarConfig` для прямої сумісності в майбутньому, але не підключені
до MUI X `DataGrid` у версії `v0.4.43`; передавайте `columnVisibilityModel` або `slotProps`
безпосередньо в `<DataGridBlock>`, коли вам потрібна кастомна початкова видимість або параметри
експорту. Додаткові пропси `<DataGridBlock>` включають `error`, `errorMessage`,
`onRetry`, `density`, `autoHeight`, `height`, `hideFooter`, `rowHeight`,
`onRowDoubleClick`, `selectionModel`, `slots`, `slotProps`, а також перемикачі
`disableColumnMenu` / `disableColumnFilter` / `disableColumnSelector` /
`disableVirtualization`.

### Серверні дані — `useDataGridBlock` {#server-side-data--usedatagridblock}

Для серверної пагінації, сортування та фільтрації використовуйте хук `useDataGridBlock`:
передайте `fetcher` і підключіть повернені стан та обробники до блока в
режимі серверної пагінації. **Не** розгортайте (spread) `grid` безпосередньо на `<DataGridBlock>`
— `grid.error` має тип `Error | null`, тоді як проп `error` у `<DataGridBlock>` є
`boolean` (перетворіть за допомогою `error={!!grid.error}` і `errorMessage={grid.error?.message}`),
а `total`, `refresh` і `reset` не є пропсами `DataGridBlock`:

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

Панель інструментів застосовує розділені пробілами пошукові слова до
`filterModel.quickFilterValues`. Клієнтські таблиці фільтрують рядки одразу
після вікна затримки (debounce). Серверні таблиці передають ті самі слова у `fetcher`,
при цьому `quickFilterValue` доступне як об'єднаний рядок тексту. Передавайте
`signal` запиту до вашого HTTP-клієнта, щоб скасовувати застарілу роботу. Таблиця показує
лише останню відповідь, навіть якщо сервер завершить старіший запит
пізніше. Клавіша Escape очищає пошук. Передайте `toolbar={{ show: false }}`, щоб приховати панель.

Хук також приймає `initialSortModel`, `initialFilterModel`, `autoFetch`
(за замовчуванням `true`) та `keepPreviousData` (за замовчуванням `true`), і повертає `error`
(`Error | null`), `refresh()` та `reset()`. Для клієнтських даних просто передайте
повний масив `rows` і використовуйте режим пагінації за замовчуванням (`'client'`).

## Коли використовувати блок, а коли компонувати власний інтерфейс {#when-to-use-a-block-vs-compose-your-own}

| Використовуйте блок, коли… | Компонуйте компоненти, коли… |
| -------------------------- | ---------------------------- |
| Екран відповідає стандартному шаблону | Макет відрізняється від шаблону |
| Потрібна узгодженість на багатьох схожих екранах | Екран є унікальним |
| Швидкість ітерації важливіша за контроль | Піксельна точність важливіша за швидкість |
| Ви створюєте інтерфейси адміністратора / оператора | Ви створюєте маркетингову / презентаційну сторінку |

Блоки є композиціями публічних компонентів і хуків, тож відмовитися від них легко. Якщо можливостей `<DataGridBlock>` стане замало, перейдіть безпосередньо до `<DataGrid>` з MUI X (або `<FilterToolbar>` + `<Table>` з Prism), не змінюючи решту сторінки.

## Імпорти підшляхів {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## Точка входу лише для гардів {#guard-only-entry-point}

Використовуйте `@omnitron-dev/prism/auth`, коли вам потрібні гарди без залежностей від форм або макетів:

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

Ця точка входу експортує `AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender` та їхні типи. Гарди не залежать від маршрутизатора. Передайте хук автентифікації, що спирається на сесію застосунку та поточну серверну політику. `RoleBasedGuard` обчислює права доступу під час рендерингу, тому дочірні елементи з відкликаним доступом не можуть з’явитися у застарілому рендері, доки ефект оновлює стан. Гарди в UI ніколи не замінюють авторизацію на бекенді.

Omnitron використовує цю точку входу разом із [можливостями, похідними від RPC](../../omnitron/access.md), зберігаючи ту саму рольову політику в Console та CLI.

## Дивіться також {#see-also}

- [Каталог компонентів](./components.md) — з чого складаються блоки
- [Макети](./layouts.md) — оболонки, що містять блоки
- [Форми](./forms.md) — `<AuthBlock>` використовує ці примітиви
