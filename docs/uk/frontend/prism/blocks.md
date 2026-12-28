---
sidebar_position: 3
id: "uk/frontend/prism/blocks"
slug: "/uk/docs/frontend/prism/blocks"
title: "Блоки"
description: "Повносторінкові композити — додайте на сторінку, заповніть слоти та випускайте екран."
locale: "uk"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "22d600e497139bb6"
---

# Блоки {#blocks}

Блоки розташовані на один рівень вище за [макети](./layouts.md) та компоненти.
Це високорівневі композити — форми автентифікації + захисники маршрутів,
згортувана панель дашборду, повноцінна таблиця даних, — які ви додаєте
в маршрут, підключаєте до своїх колбеків даних і випускаєте в роботу.

Імпортуйте `AuthBlock`, `DashboardBlock` та `DataGridBlock` з `@omnitron-dev/prism/blocks`.

## `AuthBlock` — форми автентифікації та захисники маршрутів {#authblock}

`AuthBlock` — це **простір імен** готових форм автентифікації:
`AuthBlock.Login`, `AuthBlock.Register`, `AuthBlock.ForgotPassword`,
`AuthBlock.ResetPassword`, `AuthBlock.VerifyCode` (ті самі
компоненти також експортуються окремо як `LoginForm`,
`RegisterForm` тощо). Єдиного компонента `<AuthBlock mode="…">`
не існує — рендерите потрібну форму та підключайте її `onSubmit`:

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

| Елемент (простір імен) | Окремий експорт | Дані надсилання |
| ---------------------- | --------------- | --------------- |
| `AuthBlock.Login` | `LoginForm` | `{ email, password, rememberMe? }` |
| `AuthBlock.Register` | `RegisterForm` | `RegisterFormData` |
| `AuthBlock.ForgotPassword` | `ForgotPasswordForm` | `{ email }` |
| `AuthBlock.ResetPassword` | `ResetPasswordForm` | `ResetPasswordFormData` |
| `AuthBlock.VerifyCode` | `VerifyCodeForm` | `{ code }` |

### Спільні пропси форм {#common-form-props}

| Проп | Тип | Примітки |
| ---- | --- | -------- |
| `onSubmit` | `(data) => Promise<void> \| void` | Обробник надсилання форми |
| `loading` | `boolean` | Вимикає форму та показує індикатор прогресу. Необов'язково — див. нижче |
| `disabled` | `boolean` | Вимкнути форму |
| `schema` | `z.ZodSchema` | Перевизначити вбудовану валідацію Zod |
| `labels` | перевизначення підписів для окремих полів | Налаштування i18n / текстів |
| `sx` | `SxProps<Theme>` | Стилі для обгортки форми |
| `slotProps` | `{ wrapper, submitButton, textField }` | Перевизначення слотів MUI |

Усередині форми використовують react-hook-form + Zod — ви одразу отримуєте
валідацію email і помилки на рівні полів.

**Вам не потрібно передавати `loading`, щоб запобігти повторному надсиланню.**
Форма очікує завершення вашого `onSubmit` і спирається на власний стан
`isSubmitting` із react-hook-form, тому всі елементи керування залишаються
вимкненими, доки проміс перебуває в очікуванні. Передавайте `loading`, коли
*батьківський* компонент володіє станом очікування, якого форма не бачить —
наприклад, при перенаправленні після входу, коли кнопка має залишатися
вимкненою й після завершення `onSubmit`.

**Повідомлення про помилки з `onSubmit` відображаються після санітизації.**
Відхилений проміс перехоплюється, а його повідомлення виводиться над формою,
якщо тільки воно не схоже на внутрішню інформацію — кадр стека, код errno,
фрагмент SQL, шлях до файлу або витік облікових даних. Перевірка аналізує
*значення*, тому повідомлення на кшталт «Password must contain at least 2 digits»
та «Reset token expired» дійдуть до користувача, а `password=hunter2` або JWT — ні.

### Пропси окремих форм {#per-form-props}

| Форма | Проп | Примітки |
| ----- | ---- | -------- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | |
| Register / ResetPassword | `minPasswordLength` | Передається до вбудованої схеми |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | За замовчуванням 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | Секунди до повторної активації Resend (за замовчуванням 60) |

Повторне надсилання захищене від другого натискання, доки перший запит ще
триває, тож подвійний клік надішле один код замість двох — це критично
для ендпоінта з обмеженням частоти запитів, де саме друга спроба блокує
користувачеві завершення сценарію.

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

Для вбудованих перевірок експортуються допоміжні функції `hasRole` /
`hasPermission` / `createConditionalRender`.

## `<DashboardBlock>` — згортувана панель контенту {#dashboardblock--collapsible-content-panel}

Використовуйте `DashboardBlock` для секції із заголовком, яка завантажується, обробляє помилки або згортається незалежно від сусідніх елементів. Передайте вміст, а другорядні команди розмістіть в `actions`.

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
| ---- | --- | ----------- |
| `title` / `subtitle` | `string` | Текст заголовка |
| `icon` | `ReactNode` | Початкова іконка заголовка |
| `actions` | `ReactNode` | Слот у правому верхньому куті заголовка |
| `children` | `ReactNode` | Тіло панелі |
| `footer` | `ReactNode` | Слот нижнього колонтитула |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | Візуальний стиль |
| `loading` | `boolean` | Показує скелетон завантаження |
| `error` | `boolean` | Показує стан помилки (`errorConfig`) |
| `collapsible` | `boolean` | Вмикає елементи керування згортанням; за замовчуванням `false` |
| `defaultCollapsed` | `boolean` | Початковий стан для некерованого блока |
| `mountOnEnter` | `boolean` | Монтувати при першому розгортанні та зберігати стан під час подальших згортань |
| `slotProps.header.headingComponent` | від `h1` до `h6` | Обрати семантичний рівень заголовка незалежно від його візуального розміру |
| `collapsed` / `onCollapseChange` | `boolean` / колбек | Керований стан і запитані зміни |

Починаючи з Prism 0.4.13, заголовок і шеврон утворюють одну кнопку. Натисніть на будь-який із них, торкніться рядка заголовка або переведіть фокус клавішею Tab і натисніть Enter чи Space. Наступне натискання Tab переводить фокус на другорядні дії, наприклад **Refresh**, які залишають панель у поточному стані. Зчитувачі екрана озвучують заголовок і стан розгортання. У тій самій версії додано `mountOnEnter` та `slotProps.header.headingComponent`.

Компоненти `DashboardBlockHeader`, `DashboardBlockContent` та
`DashboardBlockFooter` експортуються для повністю кастомної композиції,
а `useDashboardBlock` керує станом згортання та завантаження.

Можливість і стан розділені: без `collapsible` блок залишається розгорнутим,
не рендерить кнопку згортання та ігнорує контекстні дії згортання, навіть якщо
було передано згорнутий стан. Кастомні заголовки зчитують той самий прапорець
`collapsible` із `useDashboardBlockContext`. Коли можливість увімкнено, блок
згортає все своє тіло, включно зі станами завантаження, помилки та порожнього
стану; заголовок при цьому залишається доступним.

Використовуйте `defaultCollapsed` для внутрішнього стану або поєднуйте
`collapsed` з `onCollapseChange` для стану, яким володіє викликач. Колбек
повідомляє про запитані зміни в обох режимах. Публічний хук надає пропси
стану, тому явно вмикайте відповідну можливість, коли передаєте їх через spread:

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

Зовнішні елементи керування можуть використовувати методи хука `actions.expand()`,
`actions.collapse()` та `actions.toggleCollapse()` для оновлення того самого
керованого стану.

## `<DataGridBlock>` — таблиця з фільтрацією, сортуванням і пагінацією {#datagridblock--filterable--sortable--paginated-table}

Найпоширеніший блок. Він обгортає **MUI X DataGrid** і додає панель
інструментів, дії над рядками, вибір рядків, а також стани порожніх даних і
помилок за єдиним API пропсів. Стовпці є стандартними `GridColDef` з MUI,
а рядки передаються безпосередньо через проп `rows`:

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
`flex` / `width`, `sortable`, `renderCell`, `valueGetter` тощо
(а не спеціальний `ColumnDef`). Видимістю стовпців можна керувати через
`columnVisibilityModel` / `onColumnVisibilityChange` або перемикач
`columnVisibility` на панелі інструментів. Кастомна панель інструментів або
дочірні елементи слотів усередині `<DataGridBlock>` можуть зчитувати стан
таблиці через `useDataGridBlockContext()` із `@omnitron-dev/prism/blocks`.

### Дії над рядками {#row-actions}

`rowActions` відображаються у меню для кожного рядка — кожна дія має
ключ і отримує рядок + подію:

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

### Вибір рядків і масові операції {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange` передає `GridRowSelectionModel` із MUI; керуйте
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
хук `useDataGridBlock`: передайте `fetcher` і розгорніть результат хука
через spread у блок (серверний режим пагінації):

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

Панель інструментів передає розділені пробілами пошукові терміни до
`filterModel.quickFilterValues`. Клієнтські таблиці фільтрують рядки одразу
після завершення вікна debounce. Серверні таблиці передають ті самі терміни
до fetcher, де об'єднаний текст також доступний через `quickFilterValue`.
Передайте `signal` запиту до свого HTTP-клієнта, щоб скасовувати застарілі
запити. Таблиця відображає лише найновішу відповідь, навіть якщо сервер
завершить старіший запит пізніше. Клавіша Escape очищує пошук. Передайте
`toolbar={{ show: false }}`, щоб приховати панель інструментів.

Хук також повертає `refresh()` та `reset()`. Для даних на боці клієнта
просто передайте повний масив `rows` і використовуйте режим пагінації за
замовчуванням (`'client'`).

## Коли використовувати блок, а коли складати власну композицію {#when-to-use-a-block-vs-compose-your-own}

| Обирайте блок, коли… | Компонуйте компоненти, коли… |
| -------------------- | ---------------------------- |
| Екран відповідає стандартному патерну | Макет відрізняється від шаблону |
| Потрібна узгодженість між багатьма подібними екранами | Екран є унікальним |
| Швидкість ітерацій важливіша за повний контроль | Попіксельна точність важливіша за швидкість |
| Ви будуєте адмінські або операторські інтерфейси | Ви будуєте маркетингову або презентаційну сторінку |

Блоки є композиціями публічних компонентів і хуків, тож відмовитися
від них легко. Якщо ви переростете `<DataGridBlock>`, перейдіть
безпосередньо на `<DataGrid>` із MUI X (або на `<FilterToolbar>` +
`<Table>` із Prism), не змінюючи решту сторінки.

## Імпорти підшляхів {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## Точка входу лише для захисників {#guard-only-entry-point}

Використовуйте `@omnitron-dev/prism/auth`, коли вам потрібні захисники без залежностей від форм або макетів:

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

Ця точка входу експортує `AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender` та їхні типи. Захисники не залежать від роутера. Передайте хук автентифікації, що спирається на сесію застосунку та поточну серверну політику. `RoleBasedGuard` обчислює права під час рендерингу, тому відкликані дочірні елементи не зможуть з'явитися на застарілому рендері, поки ефект оновлює стан. Захисники інтерфейсу користувача ніколи не замінюють авторизацію на бекенді.

Omnitron використовує цю точку входу разом із [можливостями, виведеними з RPC](../../omnitron/access.md), зберігаючи однакову рольову політику в Console та CLI.

## Дивіться також {#see-also}

- [Каталог компонентів](./components.md) — з чого складаються
  блоки
- [Макети](./layouts.md) — оболонки, що містять блоки
- [Форми](./forms.md) — `<AuthBlock>` використовує ці примітиви
