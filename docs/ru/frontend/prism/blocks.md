---
sidebar_position: 3
id: "ru/frontend/prism/blocks"
slug: "/ru/docs/frontend/prism/blocks"
title: "Блоки"
description: "Полностраничные композитные компоненты — вставьте блок, заполните слоты и выпускайте экран."
locale: "ru"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "22d600e497139bb6"
---

# Блоки {#blocks}

Блоки располагаются на один уровень выше [макетов](./layouts.md) и компонентов.
Это высокоуровневые композитные элементы — формы аутентификации с защитой
маршрутов, сворачиваемая панель дашборда, полноценная таблица данных, — которые вы
добавляете в маршрут, связываете со своими колбэками данных и отправляете в продакшен.

Импортируйте `AuthBlock`, `DashboardBlock` и `DataGridBlock` из `@omnitron-dev/prism/blocks`.

## `AuthBlock` — формы аутентификации и защита маршрутов {#authblock}

`AuthBlock` — это **пространство имён** готовых форм аутентификации:
`AuthBlock.Login`, `AuthBlock.Register`, `AuthBlock.ForgotPassword`,
`AuthBlock.ResetPassword`, `AuthBlock.VerifyCode` (те же компоненты
экспортируются и по отдельности как `LoginForm`, `RegisterForm` и т. д.).
Единого компонента `<AuthBlock mode="…">` не существует — отрендерите
нужную форму и передайте ей обработчик `onSubmit`:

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

<PrismExample example="auth-login" deferred="true" hydrate="visible" locale="ru" />

### Формы {#the-forms}

| Элемент (пространство имён) | Отдельный экспорт | Передаваемые данные |
| --------------------------- | ----------------- | ------------------- |
| `AuthBlock.Login` | `LoginForm` | `{ email, password, rememberMe? }` |
| `AuthBlock.Register` | `RegisterForm` | `RegisterFormData` |
| `AuthBlock.ForgotPassword` | `ForgotPasswordForm` | `{ email }` |
| `AuthBlock.ResetPassword` | `ResetPasswordForm` | `ResetPasswordFormData` |
| `AuthBlock.VerifyCode` | `VerifyCodeForm` | `{ code }` |

### Общие пропы форм {#common-form-props}

| Проп | Тип | Примечания |
| ---- | --- | ---------- |
| `onSubmit` | `(data) => Promise<void> \| void` | Обработчик отправки формы |
| `loading` | `boolean` | Блокирует форму и показывает индикатор выполнения. Необязательный — см. ниже |
| `disabled` | `boolean` | Отключает форму |
| `schema` | `z.ZodSchema` | Переопределяет встроенную валидацию Zod |
| `labels` | переопределения подписей по полям | Локализация / настройка текстов |
| `sx` | `SxProps<Theme>` | Стили для обёртки формы |
| `slotProps` | `{ wrapper, submitButton, textField }` | Переопределения слотов MUI |

Внутри формы используют react-hook-form + Zod — проверку email и
отображение ошибок на уровне отдельных полей вы получаете сразу из коробки.

**Вам не нужно передавать `loading` для защиты от повторной отправки.**
Форма дожидается завершения вашего `onSubmit` и опирается на собственное
состояние `isSubmitting` из react-hook-form, поэтому все элементы управления
остаются отключёнными, пока промис выполняется. Передавайте `loading`, когда
*родительский* компонент управляет состоянием ожидания, которое форма не видит —
например, при перенаправлении после входа, когда кнопка должна оставаться
заблокированной и после завершения `onSubmit`.

**Сообщения об ошибках из `onSubmit` отображаются после санитизации.**
Отклонённый промис перехватывается, а текст ошибки выводится над формой, если
только он не похож на внутреннюю диагностику — фрейм стека, код errno, фрагмент
SQL, путь к файлу или утёкшие учётные данные. Проверка выполняется по *значению*,
поэтому сообщения вроде «Password must contain at least 2 digits» и «Reset token expired»
дойдут до пользователя, а `password=hunter2` или JWT — нет.

### Пропы конкретных форм {#per-form-props}

| Форма | Проп | Примечания |
| ----- | ---- | ---------- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | |
| Register / ResetPassword | `minPasswordLength` | Передаётся во встроенную схему валидации |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | По умолчанию 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | Задержка в секундах до повторной активации кнопки отправки (по умолчанию 60) |

Повторная отправка защищена от второго нажатия, пока первый запрос ещё
выполняется, поэтому двойной клик отправит один код вместо двух — это особенно
важно для конечных точек с ограничением частоты запросов, где вторая попытка
может заблокировать пользователю завершение сценария.

### Защита маршрутов {#route-guards}

Блок также экспортирует компонуемые защитники маршрутов (каждый принимает
хук `useAuth`, чтобы вы могли подключить собственное хранилище аутентификации):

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

Для встроенных проверок экспортируются вспомогательные функции
`hasRole` / `hasPermission` / `createConditionalRender`.

## `<DashboardBlock>` — сворачиваемая панель содержимого {#dashboardblock--collapsible-content-panel}

Используйте `DashboardBlock` для секции с заголовком, которая загружается, обрабатывает ошибки или сворачивается независимо от соседних блоков. Передайте основное содержимое, а второстепенные команды поместите в `actions`.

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

<PrismExample example="dashboard-block" deferred="true" hydrate="visible" locale="ru" />

| Проп | Тип | Назначение |
| ---- | --- | ---------- |
| `title` / `subtitle` | `string` | Текст заголовка и подзаголовка |
| `icon` | `ReactNode` | Начальная иконка в заголовке |
| `actions` | `ReactNode` | Слот в правой верхней части заголовка |
| `children` | `ReactNode` | Основное содержимое панели |
| `footer` | `ReactNode` | Слот нижнего колонтитула |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | Визуальный стиль |
| `loading` | `boolean` | Показывает скелетон загрузки |
| `error` | `boolean` | Показывает состояние ошибки (`errorConfig`) |
| `collapsible` | `boolean` | Включает элементы управления сворачиванием; по умолчанию `false` |
| `defaultCollapsed` | `boolean` | Начальное состояние для неконтролируемого блока |
| `mountOnEnter` | `boolean` | Монтировать содержимое при первом разворачивании и сохранять состояние при последующих сворачиваниях |
| `slotProps.header.headingComponent` | от `h1` до `h6` | Выбор семантического уровня заголовка независимо от его визуального размера |
| `collapsed` / `onCollapseChange` | `boolean` / колбэк | Контролируемое состояние и запрашиваемые изменения |

Начиная с Prism 0.4.13, заголовок и шеврон образуют единую кнопку. Вы можете нажать на любой из них, коснуться строки заголовка или перевести на неё фокус клавишей Tab и нажать Enter или Пробел. Затем клавиша Tab переводит фокус к второстепенным действиям, например **Refresh**, которые не меняют текущее состояние панели. Программы чтения с экрана озвучивают заголовок и состояние раскрытия. В этой же версии добавлены `mountOnEnter` и `slotProps.header.headingComponent`.

Компоненты `DashboardBlockHeader`, `DashboardBlockContent` и
`DashboardBlockFooter` экспортируются для полностью кастомной композиции,
а `useDashboardBlock` управляет состоянием сворачивания и загрузки.

Возможность сворачивания и состояние разделены: без `collapsible` блок остаётся
развёрнутым, не отображает кнопку сворачивания и игнорирует действия сворачивания
из контекста, даже если передано свёрнутое состояние. Пользовательские заголовки
считывают тот же флаг `collapsible` из `useDashboardBlockContext`. Когда сворачивание
включено, блок скрывает всё своё тело целиком, включая состояния загрузки, ошибки и
пустого результата; заголовок при этом остаётся доступным.

Используйте `defaultCollapsed` для внутреннего состояния или пару `collapsed` и
`onCollapseChange`, если состоянием управляет вызывающий код. Колбэк сообщает о
запрашиваемых изменениях в обоих режимах. Публичный хук возвращает пропы состояния,
поэтому при их передаче через спред включайте возможность сворачивания явно:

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

Внешние элементы управления могут вызывать методы хука `actions.expand()`, `actions.collapse()` и
`actions.toggleCollapse()` для обновления того же контролируемого состояния.

## `<DataGridBlock>` — таблица с фильтрацией, сортировкой и пагинацией {#datagridblock--filterable--sortable--paginated-table}

Самый часто используемый блок. Он оборачивает **MUI X DataGrid** и объединяет
панель инструментов, действия со строками, выбор строк, а также состояния пустых
данных и ошибок под единым API пропов. Столбцы описываются как MUI `GridColDef`,
а строки передаются напрямую через проп `rows`:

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

<PrismExample example="data-grid-block" deferred="true" hydrate="visible" locale="ru" />

### Столбцы {#columns}

Столбцы представляют собой стандартные `GridColDef` из MUI X — `field`, `headerName`,
`flex` / `width`, `sortable`, `renderCell`, `valueGetter` и т. д.
(А не специальный тип `ColumnDef`.) Видимость столбцов управляется через
`columnVisibilityModel` / `onColumnVisibilityChange` или переключатель
`columnVisibility` на панели инструментов. Пользовательская панель инструментов или
дочерние слоты внутри `<DataGridBlock>` могут читать состояние таблицы с помощью
`useDataGridBlockContext()` из `@omnitron-dev/prism/blocks`.

### Действия со строками {#row-actions}

`rowActions` отображаются в меню для каждой строки — у каждого действия есть
ключ, и оно получает строку и событие:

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

Действия поддерживают `disabled` / `hidden` (логическое значение или `(row) =>
boolean`), `color` и разделитель `divider`. (Встроенного поля `confirm` нет —
открывайте собственный `<ConfirmDialog>` из `onClick`.)

### Выбор строк и массовые операции {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange` передаёт MUI `GridRowSelectionModel`; используйте это
выделение для управления собственной панелью массовых действий.

### Конфигурация панели инструментов {#toolbar-config}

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

### Серверные данные — `useDataGridBlock` {#server-side-data--usedatagridblock}

Для серверной пагинации, сортировки и фильтрации используйте хук
`useDataGridBlock`: передайте функцию `fetcher` и разверните возвращённые им
пропы в блок (серверный режим пагинации):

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

Панель инструментов помещает разделённые пробелами поисковые термины в
`filterModel.quickFilterValues`. Клиентские таблицы фильтруют строки сразу по
истечении задержки (debounce). Серверные таблицы передают те же термины в
`fetcher`, при этом объединённый текст также доступен в `quickFilterValue`.
Передайте `signal` запроса в ваш HTTP-клиент, чтобы отменять устаревшие запросы.
Таблица отображает только самый последний ответ, даже если сервер завершит более
старый запрос позже. Клавиша Escape очищает поиск. Передайте
`toolbar={{ show: false }}`, чтобы скрыть панель инструментов.

Хук также возвращает методы `refresh()` и `reset()`. Для клиентских данных
просто передайте полный массив `rows` и используйте режим пагинации по умолчанию
(`'client'`).

## Когда использовать блок, а когда собирать из компонентов {#when-to-use-a-block-vs-compose-your-own}

| Выбирайте блок, когда… | Собирайте из компонентов, когда… |
| ---------------------- | -------------------------------- |
| Экран соответствует стандартному шаблону | Макет отличается от шаблона |
| Важна единообразность на множестве однотипных экранов | Экран уникален |
| Скорость итераций важнее тонкого контроля | Точность до пикселя важнее скорости |
| Вы создаёте административный или операторский интерфейс | Вы делаете маркетинговую или презентационную страницу |

Блоки представляют собой композицию публичных компонентов и хуков, поэтому
отказаться от них в пользу кастомной реализации несложно. Если возможности
`<DataGridBlock>` станут тесны, вы можете перейти напрямую к MUI X `<DataGrid>`
(или комбинации `<FilterToolbar>` и `<Table>` из Prism), не перестраивая
остальную часть страницы.

## Импорт из подпутей {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## Точка входа только для защитников маршрутов {#guard-only-entry-point}

Используйте `@omnitron-dev/prism/auth`, когда вам нужны защитники маршрутов без зависимостей от форм и макетов:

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

Эта точка входа экспортирует `AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender` и их типы. Защитники не зависят от конкретного роутера. Передайте им хук аутентификации, опирающийся на сессию приложения и текущую политику сервера. `RoleBasedGuard` проверяет права во время рендеринга, поэтому дочерние элементы с отозванным доступом не появятся при устаревшем рендере, пока эффект обновляет состояние. UI-защитники никогда не заменяют авторизацию на стороне бэкенда.

Omnitron использует эту точку входа вместе с [правами доступа, выведенными из RPC](../../omnitron/access.md), сохраняя единую ролевую политику в Console и CLI.

## См. также {#see-also}

- [Каталог компонентов](./components.md) — из чего состоят блоки
- [Макеты](./layouts.md) — оболочки, в которых размещаются блоки
- [Формы](./forms.md) — примитивы, используемые внутри `<AuthBlock>`
