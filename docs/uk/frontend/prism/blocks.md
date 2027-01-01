---
sidebar_position: 3
id: "uk/frontend/prism/blocks"
slug: "/uk/docs/frontend/prism/blocks"
title: "Блоки"
description: "Повносторінкові композити — вставте блок, заповніть слоти та випустіть готовий екран."
locale: "uk"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "7796e8c166eaf1fb"
---

# Блоки {#blocks}

Блоки розташовані на рівень вище за [макети](./layouts.md) та компоненти.
Це композити вищого рівня — форми автентифікації та захисники маршрутів,
згортувана панель дашборда, повноцінна таблиця даних — які ви додаєте
в маршрут, підключаєте до зворотних викликів даних і випускаєте в роботу.

Імпортуйте `AuthBlock`, `DashboardBlock` та `DataGridBlock` із `@omnitron-dev/prism/blocks`.

## `AuthBlock` — форми автентифікації та захисники маршрутів {#authblock}

`AuthBlock` — це **простір імен** готових форм автентифікації:
`AuthBlock.Login`, `AuthBlock.Register`, `AuthBlock.ForgotPassword`,
`AuthBlock.ResetPassword`, `AuthBlock.VerifyCode` (ці самі
компоненти також експортуються окремо як `LoginForm`,
`RegisterForm` тощо). Єдиного компонента `<AuthBlock mode="…">`
немає — рендерите потрібну вам форму та підключаєте її `onSubmit`:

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

### Загальні пропси форм {#common-form-props}

| Проп | Тип | Примітки |
| ---- | ---- | ----- |
| `onSubmit` | `(data) => Promise<void> \| void` | Обробник надсилання форми |
| `loading` | `boolean` | Вимикає форму та показує індикатор прогресу. Необов'язковий — див. нижче |
| `disabled` | `boolean` | Вимикає форму |
| `schema` | `z.ZodSchema` | Перевизначає вбудовану валідацію Zod |
| `labels` | перевизначення підписів для окремих полів | Налаштування i18n / текстів інтерфейсу |
| `sx` | `SxProps<Theme>` | Стилі для обгортки форми |
| `slotProps` | `{ wrapper, submitButton, textField }` | Перевизначення слотів MUI |

Усередині форми використовують react-hook-form + Zod — ви отримуєте валідацію електронної пошти та помилки на рівні полів без додаткових зусиль.

**Вам не потрібно передавати `loading`, щоб запобігти повторному надсиланню.**
Форма очікує на виконання вашого `onSubmit` і спирається на власний стан
`isSubmitting` у react-hook-form, тож кожен елемент керування залишається вимкненим,
доки проміс перебуває в очікуванні. Передавайте `loading` тоді, коли *батьківський*
компонент керує станом очікування, якого форма не бачить — наприклад, при перенаправленні
після входу, коли кнопка має залишатися вимкненою навіть після завершення `onSubmit`.

**Повідомлення про помилки з `onSubmit` відображаються після очищення.**
Відхилений проміс перехоплюється, а його повідомлення виводиться над формою — якщо воно
не схоже на внутрішню інформацію: фрейм стека, код `errno`, фрагмент SQL, шлях до файлу
чи витік облікових даних. Перевірка збігається зі *значенням*, тому повідомлення на кшталт
«Password must contain at least 2 digits» та «Reset token expired» дійдуть до користувача,
тоді як `password=hunter2` і JWT — ні.

### Пропси окремих форм {#per-form-props}

| Форма | Проп | Примітки |
| ---- | ---- | ----- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | `showRememberMe` та `showForgotPassword` за замовчуванням мають значення `true` |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | `showNameFields` за замовчуванням `false`; `requireTerms` за замовчуванням `true` |
| Register / ResetPassword | `minPasswordLength` | Передається до вбудованої схеми (за замовчуванням `8`) |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | За замовчуванням 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | Секунд до повторного ввімкнення кнопки повторного надсилання (за замовчуванням 60) |

Повторне надсилання захищене від другого натискання, доки перший запит ще триває,
тому подвійний клік надішле один код замість двох — це важливо для кінцевих точок
з обмеженням частоти запитів, де друга спроба могла б заблокувати користувачеві
завершення поточного процесу.

### Захисники маршрутів {#route-guards}

Блок також експортує композиційні захисники маршрутів (кожен приймає хук
`useAuth`, щоб ви могли підключити власне сховище автентифікації):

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
`GuestGuard` приймає `loadingComponent`, `onAuthenticated` та
`authenticatedComponent`; а `RoleBasedGuard` додатково приймає
`permissionStrategy` (`'any' | 'all'`, за замовчуванням `'all'`),
`requireEmailVerified` (за замовчуванням `false`) та `onAccessDenied` (викликається зі значенням
`'not_authenticated' | 'missing_role' | 'missing_permission' | 'email_not_verified'`).

Допоміжні функції `hasRole`, `hasPermission` та `createConditionalRender`
експортуються для вбудованих перевірок. `hasRole` і `hasPermission` працюють за принципом
закритої відмови (fail closed): передавання порожнього масиву вимог (`[]`) завжди повертає `false`.

## `<DashboardBlock>` — згортувана панель контенту {#dashboardblock--collapsible-content-panel}

Використовуйте `DashboardBlock` для секції із заголовком, яка завантажується, обробляє помилки або згортається незалежно від сусідніх блоків. Передайте контент і розмістіть другорядні команди в `actions`.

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
| `children` | `ReactNode` | Тіло панелі |
| `footer` | `ReactNode` | Слот нижнього колонтитула |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | Візуальний стиль |
| `loading` | `boolean` | Показує скелетон завантаження |
| `loadingConfig` | `LoadingConfig` | Перевизначення скелетона/індикатора завантаження (`skeleton`, `skeletonRows`, `loadingComponent`) |
| `error` | `boolean` | Показує стан помилки (`errorConfig`) |
| `errorConfig` | `ErrorConfig` | Конфігурація UI помилки (`message`, `onRetry`, `errorComponent`) |
| `empty` | `boolean` | Показує порожній стан (`emptyConfig`) |
| `emptyConfig` | `EmptyConfig` | Конфігурація порожнього стану (`title`, `description`, `icon`, `action`, `emptyComponent`) |
| `labels` | `DashboardBlockLabels` | Перевизначення текстів (`error`, `retry`, `expand`, `collapse`) |
| `catchErrors` | `boolean` | Обгортає тіло у внутрішній `<ErrorBoundary>` із кнопкою повтору; за замовчуванням `true` |
| `disablePadding` | `boolean` | Прибирає внутрішні відступи тіла; за замовчуванням `false` |
| `footerDivider` | `boolean` | Малює розділювач над `footer`; за замовчуванням `true` |
| `collapsible` | `boolean` | Вмикає елементи керування згортанням; за замовчуванням `false` |
| `defaultCollapsed` | `boolean` | Початковий стан для некерованого блока |
| `mountOnEnter` | `boolean` | Монтує вміст під час першого розгортання та зберігає стан при подальших згортаннях |
| `slotProps` | `{ header?, content?, footer? }` | Перевизначення слотів, включно з `slotProps.header.headingComponent` (`h1`–`h6`) |
| `collapsed` / `onCollapseChange` | `boolean` / зворотний виклик | Керований стан і запитані зміни |
| `sx` | `SxProps<Theme>` | Стилі для контейнера блока |

Починаючи з Prism 0.4.13 заголовок і шеврон утворюють одну кнопку. Натисніть на будь-який із них, торкніться рядка заголовка або наведіть фокус клавішею Tab і натисніть Enter чи Space. Далі Tab переводить фокус на другорядні дії, наприклад **Оновити**, які залишають панель у поточному стані. Читачі з екрана оголошують заголовок і стан розгортання. Ця ж версія додає `mountOnEnter` та `slotProps.header.headingComponent`.

`DashboardBlockHeader`, `DashboardBlockContent` та
`DashboardBlockFooter` експортуються для повністю кастомної композиції разом із типами
`EmptyConfig` та `DashboardBlockLabels`, а `useDashboardBlock` керує
станом згортання, завантаження та помилок (включно з `actions.setLoading()`,
`actions.setError()`, `actions.clearError()` та `actions.reset()`).

Можливість і стан розділені: без `collapsible` блок залишається
розгорнутим, не рендерить кнопку згортання й ігнорує контекстні дії згортання, навіть
якщо було передано згорнутий стан. Кастомні заголовки зчитують той самий прапорець `collapsible`
із `useDashboardBlockContext`. Увімкнений блок згортає все своє
тіло, включно зі станами завантаження, помилки та порожнього вмісту; його заголовок залишається доступним.

Використовуйте `defaultCollapsed` для внутрішнього стану або поєднуйте `collapsed` із
`onCollapseChange` для стану, яким володіє сторона виклику. Зворотний виклик повідомляє про запитані
зміни в обох режимах. Публічний хук надає пропси стану, тож явно вмикайте цю
можливість під час їх розгортання:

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

Зовнішні елементи керування можуть використовувати методи хука `actions.expand()`, `actions.collapse()` та
`actions.toggleCollapse()`, щоб оновлювати той самий керований стан.

## `<DataGridBlock>` — таблиця з фільтрацією, сортуванням і пагінацією {#datagridblock--filterable--sortable--paginated-table}

Найчастіше використовуваний блок. Він обгортає **MUI X DataGrid** і додає
панель інструментів, дії над рядками, вибір рядків та стани порожнього вмісту й помилки за
єдиним API пропсів. Стовпці описуються через `GridColDef` із MUI, а рядки передаються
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

Стовпці — це стандартні `GridColDef` із MUI X: `field`, `headerName`,
`flex` / `width`, `sortable`, `renderCell`, `valueGetter` тощо.
(Не кастомний `ColumnDef`.) Видимість стовпців керується через
`columnVisibilityModel` / `onColumnVisibilityChange` або перемикач
`columnVisibility` на панелі інструментів. Кастомна панель інструментів або дочірні елементи слотів усередині
`<DataGridBlock>` можуть читати стан таблиці через `useDataGridBlockContext()` з
`@omnitron-dev/prism/blocks`.

### Дії над рядками {#row-actions}

Коли для рядка видимі 1–2 дії, `rowActions` рендеряться як вбудовані
кнопки `IconButton` із підказками `Tooltip`; коли видимі 3 або більше дій, вони
згортаються у випадаюче меню для кожного рядка. Кожна дія має ключ та отримує
рядок і подію кліку (використовуйте `rowActionsWidth`, за замовчуванням `80`, щоб налаштувати
ширину стовпця дій):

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
boolean`), `color` та `divider`. (Вбудованого поля
`confirm` немає — відкривайте власний `<ConfirmDialog>` з `onClick`.)

### Вибір рядків і масові операції {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange` повертає `GridRowSelectionModel` із MUI; керуйте
власною панеллю масових дій на основі цього вибору.

### Конфігурація панелі інструментів {#toolbar-config}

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
`densitySelector`, `export.csv`, `export.print`), а також `selection.enabled` та
`disableRowSelectionOnClick` мають значення `true`, а `height` за замовчуванням дорівнює `500`.
`export.excel`, `export.fileName` та `columnVisibility.defaultModel`
оголошені в `DataGridToolbarConfig` для майбутньої сумісності, але в `v0.4.46` ще не підключені
до MUI X `DataGrid`; передавайте `columnVisibilityModel` або `slotProps`
безпосередньо в `<DataGridBlock>`, коли потрібна кастомна початкова видимість або параметри
експорту. Серед додаткових пропсів `<DataGridBlock>` є `error`, `errorMessage`,
`onRetry`, `density`, `autoHeight`, `height`, `hideFooter`, `rowHeight`,
`onRowDoubleClick`, `selectionModel`, `slots`, `slotProps`, а також перемикачі
`disableColumnMenu` / `disableColumnFilter` / `disableColumnSelector` /
`disableVirtualization`.

### Серверні дані — `useDataGridBlock` {#server-side-data--usedatagridblock}

Для серверної пагінації, сортування та фільтрації використовуйте хук `useDataGridBlock`:
передайте `fetcher` і підключіть повернуті стан та обробники до блока в
режимі серверної пагінації. **Не** розгортайте `grid` безпосередньо в `<DataGridBlock>` —
`grid.error` має тип `Error | null`, тоді як проп `error` у `<DataGridBlock>` має тип
`boolean` (перетворюйте через `error={!!grid.error}` та `errorMessage={grid.error?.message}`),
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

Панель інструментів застосовує пошукові слова, розділені пробілами, до
`filterModel.quickFilterValues`. Клієнтські таблиці фільтрують рядки одразу
після завершення інтервалу debounce. Серверні таблиці передають ці самі слова у fetcher,
де `quickFilterValue` доступне як об'єднаний текст. Передайте `signal`
запиту до вашого HTTP-клієнта, щоб скасувати застарілу роботу. Таблиця показує
лише останню відповідь, навіть якщо сервер завершить старіший запит
пізніше. Клавіша Escape очищує пошук. Передайте `toolbar={{ show: false }}`, щоб приховати панель інструментів.

Хук також приймає `initialSortModel`, `initialFilterModel`, `autoFetch`
(за замовчуванням `true`) та `keepPreviousData` (за замовчуванням `true`) і повертає `error`
(`Error | null`), `refresh()` та `reset()`. Для клієнтських даних просто передайте
повний масив `rows` і використовуйте режим пагінації за замовчуванням (`'client'`).

## Коли використовувати блок, а коли складати власну композицію {#when-to-use-a-block-vs-compose-your-own}

| Обирайте блок, коли… | Компонуйте компоненти, коли… |
| ----------------------- | ------------------------ |
| Екран відповідає стандартному шаблону | Макет відрізняється від шаблону |
| Потрібна узгодженість на багатьох схожих екранах | Екран є унікальним |
| Швидкість ітерацій важливіша за детальний контроль | Піксельна точність важливіша за швидкість |
| Ви створюєте інтерфейси адміністратора чи оператора | Ви створюєте маркетингову чи презентаційну сторінку |

Блоки є композиціями публічних компонентів і хуків, тому відмовитися
від них легко. Якщо можливостей `<DataGridBlock>` стане замало, перейдіть
безпосередньо на MUI X `<DataGrid>` (або `<FilterToolbar>` + Prism
`<Table>`), не змінюючи решту сторінки.

## Імпорти підшляхів {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## Точка входу лише для гардів {#guard-only-entry-point}

Використовуйте `@omnitron-dev/prism/auth`, коли вам потрібні гарди без форм або залежностей макета:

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

Ця точка входу експортує `AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender` та їхні типи. Гарди не залежать від маршрутизатора. Передайте хук автентифікації, що спирається на сесію застосунку й поточну серверну політику. `RoleBasedGuard` оцінює права під час рендерингу, тому відкликані дочірні елементи не можуть з'явитися при застарілому рендері, поки ефект оновлює стан. UI-гарди ніколи не замінюють серверну авторизацію.

Omnitron використовує цю точку входу з [можливостями, виведеними з RPC](../../omnitron/access.md), зберігаючи ту саму рольову політику в Console та CLI.

## Дивіться також {#see-also}

- [Каталог компонентів](./components.md) — з чого складаються
  блоки
- [Макети](./layouts.md) — оболонки, що містять блоки
- [Форми](./forms.md) — `<AuthBlock>` використовує ці примітиви
