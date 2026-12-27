---
sidebar_position: 3
id: "uk/frontend/prism/blocks"
slug: "/uk/docs/frontend/prism/blocks"
title: "Блоки"
description: "Повносторінкові композиції — додайте компонент, заповніть слоти й випускайте екран."
locale: "uk"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "776a5541088ddb55"
---

# Блоки {#blocks}

Блоки розташовані на один рівень вище за [макети](./layouts.md) та компоненти.
Це композиції вищого рівня — форми автентифікації й захисні обгортки,
згортана панель дашборду, повноцінна таблиця даних — які ви додаєте
до маршруту, прив'язуєте до зворотних викликів даних і випускаєте в продакшн.

Імпортуйте `AuthBlock`, `DashboardBlock` і `DataGridBlock` з `@omnitron-dev/prism/blocks`.

## `AuthBlock` — форми автентифікації та захист маршрутів {#authblock}

`AuthBlock` — це **простір імен** готових форм автентифікації:
`AuthBlock.Login`, `AuthBlock.Register`, `AuthBlock.ForgotPassword`,
`AuthBlock.ResetPassword`, `AuthBlock.VerifyCode` (ті самі компоненти
також експортуються окремо як `LoginForm`, `RegisterForm` тощо).
Єдиного компонента `<AuthBlock mode="…">` не існує — відрендеріть
потрібну форму та підключіть її обробник `onSubmit`:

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

| Учасник (простір імен) | Окремий експорт | Дані відправлення |
| ---------------------- | --------------- | ----------------- |
| `AuthBlock.Login` | `LoginForm` | `{ email, password, rememberMe? }` |
| `AuthBlock.Register` | `RegisterForm` | `RegisterFormData` |
| `AuthBlock.ForgotPassword` | `ForgotPasswordForm` | `{ email }` |
| `AuthBlock.ResetPassword` | `ResetPasswordForm` | `ResetPasswordFormData` |
| `AuthBlock.VerifyCode` | `VerifyCodeForm` | `{ code }` |

### Спільні властивості форм {#common-form-props}

| Властивість | Тип | Примітки |
| ----------- | --- | -------- |
| `onSubmit` | `(data) => Promise<void> \| void` | Обробник відправлення форми |
| `loading` | `boolean` | Блокує форму та показує індикатор виконання. Необов'язково — див. нижче |
| `disabled` | `boolean` | Вимкнути форму |
| `schema` | `z.ZodSchema` | Перевизначити вбудовану валідацію Zod |
| `labels` | перевизначення підписів для окремих полів | Локалізація (i18n) / налаштування текстів |
| `sx` | `SxProps<Theme>` | Стилі для обгортки форми |
| `slotProps` | `{ wrapper, submitButton, textField }` | Перевизначення слотів MUI |

Усередині форми використовують react-hook-form + Zod — валідацію
електронної пошти та помилки на рівні полів ви отримуєте «з коробки».

**Вам не обов'язково передавати `loading`, щоб запобігти повторному відправленню.**
Форма очікує завершення вашого `onSubmit` і спирається на власний стан
`isSubmitting` із react-hook-form, тож усі елементи керування залишаються
вимкненими, доки проміс перебуває в очікуванні. Передавайте `loading`,
коли *батьківський* компонент керує станом очікування, якого форма не
бачить — наприклад, перенаправленням після входу, коли кнопка має
залишатися вимкненою навіть після завершення `onSubmit`.

**Повідомлення про помилки з `onSubmit` відображаються після санітизації.**
Відхилення промісу перехоплюється, а його повідомлення виводиться над формою,
якщо тільки воно не схоже на внутрішню інформацію — кадр стека, код errno,
фрагмент SQL, шлях до файлу або витік облікових даних. Перевіряється саме
*значення*, тому повідомлення на кшталт «Password must contain at least 2 digits»
і «Reset token expired» дійдуть до користувача, а `password=hunter2` чи JWT — ні.

### Властивості окремих форм {#per-form-props}

| Форма | Властивість | Примітки |
| ----- | ----------- | -------- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | |
| Register / ResetPassword | `minPasswordLength` | Передається у вбудовану схему |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | Типово 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | Секунд до повторного ввімкнення кнопки повторного надсилання (типово 60) |

Повторне надсилання захищене від другого натискання, доки перший запит
ще триває, тому подвійний клік надсилає один код замість двох — це
важливо для кінцевих точок з обмеженням частоти запитів, де саме друга
спроба може заблокувати користувачеві завершення поточного сценарію.

### Захисники маршрутів {#route-guards}

Блок також експортує композиційні захисники маршрутів (кожен приймає
хук `useAuth`, тож ви можете підключити власне сховище автентифікації):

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

Для вбудованих перевірок експортуються допоміжні функції `hasRole` / `hasPermission` / `createConditionalRender`.

## `<DashboardBlock>` — згортана панель вмісту {#dashboardblock--collapsible-content-panel}

Використовуйте `DashboardBlock` для секції із заголовком, яка завантажується, завершується помилкою або згортається незалежно від сусідніх блоків. Передайте основний вміст, а другорядні команди розмістіть у `actions`.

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

| Властивість | Тип | Призначення |
| ----------- | --- | ----------- |
| `title` / `subtitle` | `string` | Текст заголовка |
| `icon` | `ReactNode` | Початкова іконка заголовка |
| `actions` | `ReactNode` | Слот у верхньому правому куті заголовка |
| `children` | `ReactNode` | Основний вміст панелі |
| `footer` | `ReactNode` | Слот нижньої частини |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | Візуальний стиль |
| `loading` | `boolean` | Показує скелетон завантаження |
| `error` | `boolean` | Показує стан помилки (`errorConfig`) |
| `collapsible` | `boolean` | Вмикає елементи керування згортанням; типово `false` |
| `defaultCollapsed` | `boolean` | Початковий стан для некерованого блока |
| `mountOnEnter` | `boolean` | Монтувати під час першого розгортання та зберігати стан при подальших згортаннях |
| `slotProps.header.headingComponent` | від `h1` до `h6` | Вибір семантичного рівня заголовка незалежно від його візуального розміру |
| `collapsed` / `onCollapseChange` | `boolean` / зворотний виклик | Керований стан і запитані зміни |

Починаючи з Prism 0.4.13, заголовок і шеврон утворюють єдину кнопку. Натисніть на будь-який із них, торкніться рядка заголовка або переведіть на нього фокус клавішею Tab і натисніть Enter чи Пробіл. Наступне натискання Tab переводить фокус на другорядні дії, наприклад **Оновити**, які залишають панель у поточному стані. Читачі з екрана озвучують заголовок і стан розгортання. У цій же версії додано `mountOnEnter` і `slotProps.header.headingComponent`.

Для повністю власної композиції експортуються `DashboardBlockHeader`, `DashboardBlockContent` і `DashboardBlockFooter`, а `useDashboardBlock` керує станом згортання та завантаження.

Можливість згортання та її стан розділені: без `collapsible` блок залишається
розгорнутим, не рендерить кнопку згортання та ігнорує контекстні дії згортання,
навіть якщо було передано згорнутий стан. Власні заголовки зчитують той самий
прапорець `collapsible` з `useDashboardBlockContext`. Увімкнений блок згортає весь
свій вміст, включно зі станами завантаження, помилки та порожнього стану; його
заголовок залишається доступним.

Використовуйте `defaultCollapsed` для внутрішнього стану або поєднуйте `collapsed`
з `onCollapseChange` для стану, яким керує викликач. Зворотний виклик повідомляє про
запитані зміни в обох режимах. Публічний хук повертає властивості стану, тому явно
вмикайте можливість згортання, коли розгортаєте їх через spread:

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

Зовнішні елементи керування можуть використовувати методи хука `actions.expand()`, `actions.collapse()` та `actions.toggleCollapse()`, щоб оновлювати той самий керований стан.

## `<DataGridBlock>` — таблиця з фільтрацією, сортуванням і пагінацією {#datagridblock--filterable--sortable--paginated-table}

Найпоширеніший блок. Він обгортає **MUI X DataGrid** і додає панель
інструментів, дії для рядків, вибір елементів, а також стани порожніх даних
і помилок за єдиним API властивостей. Стовпці — це MUI `GridColDef`, а рядки
передаються безпосередньо через властивість `rows`:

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

<PrismExample example="data-grid-block" deferred="true" hydrate="visible" locale="uk" />

### Стовпці {#columns}

Стовпці — це стандартні `GridColDef` з MUI X: `field`, `headerName`,
`flex` / `width`, `sortable`, `renderCell`, `valueGetter` тощо
(а не власний тип `ColumnDef`). Видимість стовпців керується через
`columnVisibilityModel` / `onColumnVisibilityChange` або перемикач
`columnVisibility` на панелі інструментів.

### Дії над рядками {#row-actions}

`rowActions` відображаються в меню кожного рядка — кожна дія має ключ і отримує рядок та подію:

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
boolean`), `color` та `divider`. (Вбудованого поля `confirm` немає —
відкривайте власний `<ConfirmDialog>` з `onClick`.)

### Вибір і масові операції {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange` повертає `GridRowSelectionModel` із MUI; керуйте
власною панеллю масових дій на основі цього вибору.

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

### Серверні дані — `useDataGridBlock` {#server-side-data--usedatagridblock}

Для пагінації, сортування та фільтрації на боці сервера використовуйте
хук `useDataGridBlock`: передайте `fetcher` і розгорніть результат через
spread на блок (режим серверної пагінації):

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

Панель інструментів записує розділені пробілами пошукові терміни у
`filterModel.quickFilterValues`. Клієнтські таблиці фільтрують свої рядки
одразу після вікна затримки (debounce). Серверні таблиці передають ті самі
терміни у `fetcher`, при цьому `quickFilterValue` доступне як об'єднаний текст.
Передайте `signal` запиту своєму HTTP-клієнту, щоб скасовувати застарілі
запити. Таблиця відображає лише найновішу відповідь, навіть якщо сервер
завершить старіший запит пізніше. Клавіша Escape очищує пошук. Передайте
`toolbar={{ show: false }}`, щоб приховати панель інструментів.

Хук також повертає `refresh()` і `reset()`. Для даних на боці клієнта
просто передайте повний масив `rows` і використовуйте типовий режим
пагінації (`'client'`).

## Коли використовувати блок, а коли складати власну композицію {#when-to-use-a-block-vs-compose-your-own}

| Обирайте блок, коли… | Складайте компоненти самостійно, коли… |
| -------------------- | -------------------------------------- |
| Екран відповідає стандартному шаблону | Макет відрізняється від шаблону |
| Потрібна узгодженість на багатьох схожих екранах | Екран є унікальним |
| Швидкість ітерацій важливіша за детальний контроль | Точність до пікселя важливіша за швидкість |
| Ви будуєте інтерфейси адміністратора / оператора | Ви будуєте маркетингову / презентаційну сторінку |

Блоки побудовані з публічних компонентів і хуків, тому відмовитися від них
просто. Якщо можливостей `<DataGridBlock>` стане замало, перейдіть безпосередньо
на MUI X `<DataGrid>` (або `<FilterToolbar>` + `<Table>` з Prism), не
змінюючи решту сторінки.

## Імпорти підшляхів {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## Точка входу лише із захисниками {#guard-only-entry-point}

Використовуйте `@omnitron-dev/prism/auth`, коли потрібні захисники без форм і залежностей макета:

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

Ця точка входу експортує `AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender` та їхні типи. Захисники не залежать від маршрутизатора. Надайте хук автентифікації, що спирається на сесію застосунку й актуальну серверну політику. `RoleBasedGuard` обчислює права доступу під час рендерингу, тому дочірні елементи з відкликаним доступом не з'являться у застарілому рендері, доки ефект оновлює стан. Захисники в UI ніколи не замінюють авторизацію на бекенді.

Omnitron використовує цю точку входу разом із [можливостями, виведеними з RPC](../../omnitron/access.md), зберігаючи однакову рольову політику в Console та CLI.

## Див. також {#see-also}

- [Каталог компонентів](./components.md) — з чого складаються блоки
- [Макети](./layouts.md) — оболонки, що містять блоки
- [Форми](./forms.md) — `<AuthBlock>` використовує ці примітиви
