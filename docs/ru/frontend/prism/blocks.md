---
sidebar_position: 3
id: "ru/frontend/prism/blocks"
slug: "/ru/docs/frontend/prism/blocks"
title: "Блоки"
description: "Полностраничные композитные элементы: вставьте блок, заполните слоты и выпустите готовый экран."
locale: "ru"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "6d193e6911aed289"
---

# Блоки {#blocks}

Блоки находятся на один уровень выше [макетов](./layouts.md) и компонентов.
Это более высокоуровневые композитные элементы — формы аутентификации + защитники маршрутов,
сворачиваемая панель дашборда, полноценная таблица данных, — которые вы добавляете
в маршрут, привязываете к своим колбэкам данных и сразу используете.

Импортируйте `AuthBlock`, `DashboardBlock` и `DataGridBlock` из `@omnitron-dev/prism/blocks`.

## `AuthBlock` — формы аутентификации + защитники маршрутов {#authblock}

`AuthBlock` — это **пространство имён** с готовыми формами аутентификации:
`AuthBlock.Login`, `AuthBlock.Register`, `AuthBlock.ForgotPassword`,
`AuthBlock.ResetPassword`, `AuthBlock.VerifyCode` (эти же компоненты
также экспортируются по отдельности как `LoginForm`,
`RegisterForm` и т. д.). Единого компонента `<AuthBlock mode="…">`
нет — отрендерите нужную вам форму и передайте ей `onSubmit`:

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

| Элемент (пространство имён) | Отдельный экспорт | Отправляемые данные (payload) |
| --------------------------- | ----------------- | ----------------------------- |
| `AuthBlock.Login` | `LoginForm` | `{ email, password, rememberMe? }` |
| `AuthBlock.Register` | `RegisterForm` | `RegisterFormData` |
| `AuthBlock.ForgotPassword` | `ForgotPasswordForm` | `{ email }` |
| `AuthBlock.ResetPassword` | `ResetPasswordForm` | `ResetPasswordFormData` |
| `AuthBlock.VerifyCode` | `VerifyCodeForm` | `{ code }` |

### Общие пропы форм {#common-form-props}

| Проп | Тип | Примечания |
| ---- | --- | ---------- |
| `onSubmit` | `(data) => Promise<void> \| void` | Обработчик отправки формы |
| `loading` | `boolean` | Отключает элементы и показывает индикатор загрузки. Необязательный — см. ниже |
| `disabled` | `boolean` | Отключает форму |
| `schema` | `z.ZodSchema` | Переопределяет встроенную валидацию Zod |
| `labels` | переопределения подписей по полям | Локализация (i18n) / настройка текстов |
| `sx` | `SxProps<Theme>` | Стили для обёртки формы |
| `slotProps` | `{ wrapper, submitButton, textField }` | Переопределения слотов MUI |

Внутри формы используют react-hook-form + Zod — валидацию email
и ошибки на уровне полей вы получаете «из коробки».

**Вам не нужно передавать `loading`, чтобы предотвратить повторную отправку.**
Форма ожидает завершения вашего `onSubmit` и опирается на собственное
состояние `isSubmitting` из react-hook-form, поэтому все элементы управления остаются
отключёнными, пока промис находится в ожидании. Передавайте `loading` только тогда,
когда *родительский* компонент управляет состоянием ожидания, которое форма не видит —
например, при перенаправлении после входа, когда кнопка должна оставаться
отключённой и после завершения `onSubmit`.

**Сообщения об ошибках из `onSubmit` отображаются после санитизации.** Отклонённый
промис перехватывается, и текст ошибки выводится над формой, если только он не похож
на внутреннюю информацию — кадр стека, код errno, фрагмент SQL,
путь к файлу или утёкшее значение учётных данных. Проверка выполняется по *значению*, поэтому
сообщения вроде «Password must contain at least 2 digits» и «Reset token expired»
дойдут до пользователя, а `password=hunter2` и JWT — нет.

### Пропы конкретных форм {#per-form-props}

| Форма | Проп | Примечания |
| ----- | ---- | ---------- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | `showRememberMe` и `showForgotPassword` по умолчанию `true` |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | `showNameFields` по умолчанию `false`; `requireTerms` по умолчанию `true` |
| Register / ResetPassword | `minPasswordLength` | Передаётся во встроенную схему (по умолчанию `8`) |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | По умолчанию 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | Секунды до повторной активации кнопки отправки кода (по умолчанию 60) |

Повторная отправка защищена от второго клика, пока первый запрос ещё
выполняется, поэтому двойной клик отправит один код вместо двух — это
важно для эндпоинта с ограничением частоты запросов (rate limit), где вторая
попытка может заблокировать пользователю завершение сценария.

### Защитники маршрутов {#route-guards}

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

`AuthGuard` также принимает `loadingComponent` и `unauthenticatedComponent`;
`GuestGuard` принимает `loadingComponent`, `onAuthenticated` и
`authenticatedComponent`; а `RoleBasedGuard` дополнительно принимает
`permissionStrategy` (`'any' | 'all'`, по умолчанию `'all'`),
`requireEmailVerified` (по умолчанию `false`) и `onAccessDenied` (вызывается со значением
`'not_authenticated' | 'missing_role' | 'missing_permission' | 'email_not_verified'`).

Для встроенных проверок экспортируются вспомогательные функции `hasRole`,
`hasPermission` и `createConditionalRender`. `hasRole` и `hasPermission`
придерживаются принципа безопасного отказа (fail-closed): передача пустого
массива требуемых значений (`[]`) всегда возвращает `false`.

## `<DashboardBlock>` — сворачиваемая панель контента {#dashboardblock--collapsible-content-panel}

Используйте `DashboardBlock` для именованного раздела, который загружается, обрабатывает ошибки или сворачивается независимо от соседних блоков. Передайте содержимое и разместите второстепенные команды в `actions`.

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
| `title` / `subtitle` | `string` | Текст заголовка |
| `icon` | `ReactNode` | Иконка в начале заголовка |
| `actions` | `ReactNode` | Слот в правом верхнем углу заголовка |
| `children` | `ReactNode` | Основное содержимое панели |
| `footer` | `ReactNode` | Слот нижнего колонтитула |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | Визуальный стиль |
| `loading` | `boolean` | Показывает скелетон загрузки |
| `loadingConfig` | `LoadingConfig` | Переопределения скелетона/индикатора загрузки (`skeleton`, `skeletonRows`, `loadingComponent`) |
| `error` | `boolean` | Показывает состояние ошибки (`errorConfig`) |
| `errorConfig` | `ErrorConfig` | Конфигурация UI ошибки (`message`, `onRetry`, `errorComponent`) |
| `empty` | `boolean` | Показывает пустое состояние (`emptyConfig`) |
| `emptyConfig` | `EmptyConfig` | Конфигурация пустого UI (`title`, `description`, `icon`, `action`, `emptyComponent`) |
| `labels` | `DashboardBlockLabels` | Переопределения текстов (`error`, `retry`, `expand`, `collapse`) |
| `catchErrors` | `boolean` | Оборачивает содержимое во внутренний `<ErrorBoundary>` с повторной попыткой; по умолчанию `true` |
| `disablePadding` | `boolean` | Убирает внутренние отступы тела панели; по умолчанию `false` |
| `footerDivider` | `boolean` | Отрисовывает разделитель над `footer`; по умолчанию `true` |
| `collapsible` | `boolean` | Включает элементы управления сворачиванием; по умолчанию `false` |
| `defaultCollapsed` | `boolean` | Начальное состояние для неконтролируемого блока |
| `mountOnEnter` | `boolean` | Монтирует содержимое при первом раскрытии и сохраняет состояние при последующих сворачиваниях |
| `slotProps` | `{ header?, content?, footer? }` | Переопределения слотов, включая `slotProps.header.headingComponent` (`h1`–`h6`) |
| `collapsed` / `onCollapseChange` | `boolean` / колбэк | Контролируемое состояние и запрашиваемые изменения |
| `sx` | `SxProps<Theme>` | Стили для контейнера блока |

Начиная с Prism 0.4.13, заголовок и шеврон образуют единую кнопку. Нажмите на любой из них, коснитесь строки заголовка или сфокусируйтесь на ней клавишей Tab и нажмите Enter или Пробел. Затем Tab переходит к второстепенным действиям, таким как **Refresh**, которые оставляют панель в текущем состоянии. Скринридеры озвучивают заголовок и состояние раскрытия. В этой же версии добавлены `mountOnEnter` и `slotProps.header.headingComponent`.

`DashboardBlockHeader`, `DashboardBlockContent` и
`DashboardBlockFooter` экспортируются для полностью кастомной композиции наряду с
типами `EmptyConfig` и `DashboardBlockLabels`, а `useDashboardBlock` управляет
состоянием сворачивания, загрузки и ошибки (включая `actions.setLoading()`,
`actions.setError()`, `actions.clearError()` и `actions.reset()`).

Возможность сворачивания и само состояние разделены: без `collapsible` блок остаётся
раскрытым, не рендерит кнопку сворачивания и игнорирует контекстные действия сворачивания, даже
если передано свёрнутое состояние. Кастомные заголовки считывают тот же флаг `collapsible`
из `useDashboardBlockContext`. Когда сворачивание включено, блок скрывает всё
содержимое целиком, включая состояния загрузки, ошибки и пустого состояния; его заголовок остаётся доступным.

Используйте `defaultCollapsed` для внутреннего состояния или объедините `collapsed` с
`onCollapseChange` для состояния, которым управляет вызывающий код. Колбэк сообщает о запрашиваемых
изменениях в обоих режимах. Публичный хук предоставляет пропы состояния, поэтому явно включайте
возможность сворачивания при их передаче через spread:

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

Внешние элементы управления могут использовать `actions.expand()`, `actions.collapse()` и
`actions.toggleCollapse()` хука для обновления этого же контролируемого состояния.

## `<DataGridBlock>` — таблица с фильтрацией, сортировкой и пагинацией {#datagridblock--filterable--sortable--paginated-table}

Самый часто используемый блок. Он оборачивает **MUI X DataGrid** и добавляет
панель инструментов, действия над строками, выбор строк и состояния пустых данных / ошибок за
единым API пропов. Столбцы задаются как `GridColDef` из MUI, а строки передаются
напрямую через проп `rows`:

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
(Не кастомный `ColumnDef`.) Видимость столбцов контролируется через
`columnVisibilityModel` / `onColumnVisibilityChange` или переключатель
`columnVisibility` на панели инструментов. Кастомная панель инструментов или дочерние элементы слотов внутри
`<DataGridBlock>` могут читать состояние таблицы через `useDataGridBlockContext()` из
`@omnitron-dev/prism/blocks`.

### Действия над строками {#row-actions}

Когда для строки видны 1–2 действия, `rowActions` отображаются как встроенные
`IconButton` с `Tooltip`; когда видны 3 и более действий, они
сворачиваются в выпадающее меню для каждой строки. У каждого действия есть ключ, и оно получает
строку и событие клика (используйте `rowActionsWidth`, по умолчанию `80`, чтобы настроить
ширину столбца действий):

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

Действия поддерживают `disabled` / `hidden` (boolean или `(row) =>
boolean`), `color` и `divider`. (Встроенного поля `confirm` нет —
открывайте собственный `<ConfirmDialog>` из `onClick`.)

### Выбор строк и массовые операции {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange` передаёт `GridRowSelectionModel` из MUI; управляйте
собственной панелью массовых действий на основе этого выбора.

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

По умолчанию все элементы управления панели инструментов (`quickFilter`, `columnVisibility`,
`densitySelector`, `export.csv`, `export.print`), `selection.enabled` и
`disableRowSelectionOnClick` имеют значение `true`, а `height` по умолчанию равен `500`.
`export.excel`, `export.fileName` и `columnVisibility.defaultModel`
объявлены в `DataGridToolbarConfig` для прямой совместимости, но не подключены
к MUI X `DataGrid` в `v0.4.49`; передавайте `columnVisibilityModel` или `slotProps`
напрямую в `<DataGridBlock>`, когда вам нужны кастомные начальные настройки видимости или параметры
экспорта. К дополнительным пропам `<DataGridBlock>` относятся `error`, `errorMessage`,
`onRetry`, `density`, `autoHeight`, `height`, `hideFooter`, `rowHeight`,
`onRowDoubleClick`, `selectionModel`, `slots`, `slotProps`, а также переключатели
`disableColumnMenu` / `disableColumnFilter` / `disableColumnSelector` /
`disableVirtualization`.

### Серверные данные — `useDataGridBlock` {#server-side-data--usedatagridblock}

Для серверной пагинации, сортировки и фильтрации используйте хук `useDataGridBlock`:
передайте `fetcher` и привяжите возвращаемые им состояние и обработчики к блоку в
режиме серверной пагинации. **Не** передавайте `grid` целиком через spread в `<DataGridBlock>` —
`grid.error` имеет тип `Error | null`, тогда как проп `error` у `<DataGridBlock>` имеет тип
`boolean` (преобразуйте через `error={!!grid.error}` и `errorMessage={grid.error?.message}`),
а `total`, `refresh` и `reset` не являются пропами `DataGridBlock`:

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

Панель инструментов применяет поисковые запросы, разделённые пробелами, к
`filterModel.quickFilterValues`. Клиентские таблицы фильтруют свои строки сразу
после окна задержки (debounce). Серверные таблицы передают те же условия в fetcher,
при этом `quickFilterValue` доступен в виде объединённой строки. Передайте `signal` запроса
в ваш HTTP-клиент для отмены устаревших запросов. Таблица отображает
только последний ответ, даже если сервер завершит более старый запрос
позже. Клавиша Escape очищает поиск. Передайте `toolbar={{ show: false }}`, чтобы скрыть панель инструментов.

Хук также принимает `initialSortModel`, `initialFilterModel`, `autoFetch`
(по умолчанию `true`) и `keepPreviousData` (по умолчанию `true`), а возвращает `error`
(`Error | null`), `refresh()`, и `reset()`. Для клиентских данных просто передайте
полный массив `rows` и используйте режим пагинации по умолчанию (`'client'`).

## Когда использовать блок, а когда собирать самостоятельно {#when-to-use-a-block-vs-compose-your-own}

| Когда стоит взять блок… | Когда стоит собирать из компонентов… |
| ----------------------- | ------------------------ |
| Экран соответствует стандартному паттерну | Компоновка отличается от шаблона |
| Нужна единообразность на множестве похожих экранов | Экран уникален |
| Скорость итераций важнее полного контроля | Попиксельная точность важнее скорости |
| Вы создаёте интерфейсы администратора или оператора | Вы создаёте маркетинговую или презентационную страницу |

Блоки представляют собой композицию публичных компонентов и хуков, поэтому
отказаться от них несложно. Если возможностей `<DataGridBlock>` станет недостаточно,
перейдите напрямую к MUI X `<DataGrid>` (или к связке `<FilterToolbar>` и
`<Table>` из Prism), не меняя остальную часть страницы.

## Импорты из подпутей {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## Точка входа только для гардов {#guard-only-entry-point}

Используйте `@omnitron-dev/prism/auth`, когда вам нужны гарды без зависимостей от форм или макетов:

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

Эта точка входа экспортирует `AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender` и их типы. Гарды не зависят от маршрутизатора. Передайте им хук аутентификации, опирающийся на сессию приложения и текущую политику сервера. `RoleBasedGuard` проверяет права непосредственно во время рендеринга, поэтому отозванные дочерние элементы не смогут отобразиться при устаревшем рендере, пока эффект обновляет состояние. UI-гарды никогда не заменяют авторизацию на стороне бэкенда.

Omnitron использует эту точку входа совместно с [возможностями, вычисляемыми из RPC](../../omnitron/access.md), сохраняя единую ролевую политику в Console и CLI.

## Смотрите также {#see-also}

- [Каталог компонентов](./components.md) — из чего состоят
  блоки
- [Макеты](./layouts.md) — оболочки, в которых размещаются блоки
- [Формы](./forms.md) — `<AuthBlock>` использует эти примитивы
