---
sidebar_position: 3
id: "ru/frontend/prism/blocks"
slug: "/ru/docs/frontend/prism/blocks"
title: "Блоки"
description: "Полностраничные композиции — вставьте блок, заполните слоты и выпустите готовый экран."
locale: "ru"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "776a5541088ddb55"
---

# Блоки {#blocks}

Блоки находятся на один уровень выше [макетов](./layouts.md) и компонентов.
Это композиции более высокого уровня — формы аутентификации и защитники маршрутов,
сворачиваемая панель дашборда, полноценная таблица данных, — которые вы добавляете
в маршрут, привязываете к своим обработчикам данных и выпускаете в работу.

Импортируйте `AuthBlock`, `DashboardBlock` и `DataGridBlock` из `@omnitron-dev/prism/blocks`.

## `AuthBlock` — формы аутентификации и защитники маршрутов {#authblock}

`AuthBlock` — это **пространство имён** с готовыми формами аутентификации:
`AuthBlock.Login`, `AuthBlock.Register`, `AuthBlock.ForgotPassword`,
`AuthBlock.ResetPassword`, `AuthBlock.VerifyCode` (те же
компоненты также экспортируются по отдельности как `LoginForm`,
`RegisterForm` и т. д.). Единого компонента `<AuthBlock mode="…">`
нет — отрендерите нужную форму и подключите её `onSubmit`:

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

| Элемент (пространство имён) | Отдельный экспорт | Данные при отправке |
| --------------------------- | ----------------- | ------------------- |
| `AuthBlock.Login` | `LoginForm` | `{ email, password, rememberMe? }` |
| `AuthBlock.Register` | `RegisterForm` | `RegisterFormData` |
| `AuthBlock.ForgotPassword` | `ForgotPasswordForm` | `{ email }` |
| `AuthBlock.ResetPassword` | `ResetPasswordForm` | `ResetPasswordFormData` |
| `AuthBlock.VerifyCode` | `VerifyCodeForm` | `{ code }` |

### Общие пропсы форм {#common-form-props}

| Проп | Тип | Примечания |
| ---- | --- | ---------- |
| `onSubmit` | `(data) => Promise<void> \| void` | Обработчик отправки формы |
| `loading` | `boolean` | Отключает форму и показывает индикатор прогресса. Необязательный — см. ниже |
| `disabled` | `boolean` | Отключает форму |
| `schema` | `z.ZodSchema` | Переопределяет встроенную валидацию Zod |
| `labels` | переопределения меток по полям | Локализация / настройка текстов |
| `sx` | `SxProps<Theme>` | Стили для обёртки формы |
| `slotProps` | `{ wrapper, submitButton, textField }` | Переопределения слотов MUI |

Формы используют react-hook-form + Zod внутри — валидацию email
и ошибки уровня полей вы получаете «из коробки».

**Вам не нужно передавать `loading`, чтобы предотвратить повторную отправку.**
Форма ожидает завершения вашего `onSubmit` и опирается на собственное свойство
`isSubmitting` из react-hook-form, поэтому все элементы управления отключены, пока
промис находится в ожидании. Передавайте `loading`, когда *родительский* компонент владеет состоянием
ожидания, которое форма не может видеть — например, перенаправление после входа,
когда кнопка должна оставаться отключённой и после разрешения
`onSubmit`.

**Сообщения об ошибках из `onSubmit` отображаются после санитизации.** Отклонённый промис
перехватывается, а его сообщение выводится над формой, если только оно не похоже
на внутренние детали — кадр стека, код errno, фрагмент SQL,
путь к файлу или утёкшее значение учётных данных. Проверка анализирует само *значение*, поэтому
«Password must contain at least 2 digits» и «Reset token expired»
дойдут до пользователя, а `password=hunter2` и JWT — нет.

### Пропсы отдельных форм {#per-form-props}

| Форма | Проп | Примечания |
| ----- | ---- | ---------- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | |
| Register / ResetPassword | `minPasswordLength` | Передаётся во встроенную схему |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | По умолчанию 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | Секунды до повторной активации кнопки повторной отправки (по умолчанию 60) |

Повторная отправка защищена от второго нажатия, пока первый запрос ещё
не завершён, поэтому двойной клик отправляет один код, а не два — это
важно для эндпоинта с ограничением частоты запросов, где вторая попытка как раз
блокирует пользователю завершение сценария.

### Защитники маршрутов {#route-guards}

Блок также экспортирует композируемые защитники маршрутов (каждый принимает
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

Для встроенных проверок экспортируются вспомогательные функции `hasRole` / `hasPermission` / `createConditionalRender`.

## `<DashboardBlock>` — сворачиваемая панель содержимого {#dashboardblock--collapsible-content-panel}

Используйте `DashboardBlock` для секции с заголовком, которая загружается, завершается ошибкой или сворачивается независимо от соседних панелей. Передайте содержимое и поместите второстепенные команды в `actions`.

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
| `icon` | `ReactNode` | Ведущая иконка заголовка |
| `actions` | `ReactNode` | Слот в правом верхнем углу заголовка |
| `children` | `ReactNode` | Тело панели |
| `footer` | `ReactNode` | Слот нижнего колонтитула |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | Визуальный стиль |
| `loading` | `boolean` | Показывает скелетон загрузки |
| `error` | `boolean` | Показывает состояние ошибки (`errorConfig`) |
| `collapsible` | `boolean` | Включает элементы управления сворачиванием; по умолчанию `false` |
| `defaultCollapsed` | `boolean` | Начальное состояние для неконтролируемого блока |
| `mountOnEnter` | `boolean` | Монтировать при первом раскрытии и сохранять состояние при последующем сворачивании |
| `slotProps.header.headingComponent` | от `h1` до `h6` | Выбор семантического уровня заголовка независимо от его визуального размера |
| `collapsed` / `onCollapseChange` | `boolean` / коллбэк | Контролируемое состояние и запрашиваемые изменения |

Начиная с Prism 0.4.13, заголовок и шеврон образуют единую кнопку. Нажмите на любой из них, коснитесь строки заголовка или переведите фокус с помощью Tab и нажмите Enter или Space. Далее Tab переводит фокус к второстепенным действиям, таким как **Refresh**, которые сохраняют текущее состояние панели. Скринридеры объявляют заголовок и состояние раскрытия. В этой же версии добавлены `mountOnEnter` и `slotProps.header.headingComponent`.

Для полностью пользовательской композиции экспортируются `DashboardBlockHeader`, `DashboardBlockContent` и
`DashboardBlockFooter`, а состоянием сворачивания и загрузки управляет `useDashboardBlock`.

Возможность сворачивания и само состояние разделены: без `collapsible` блок остаётся
раскрытым, не рендерит кнопку сворачивания и игнорирует действия сворачивания из контекста, даже
если передано свёрнутое состояние. Пользовательские заголовки считывают тот же флаг `collapsible`
из `useDashboardBlockContext`. Когда сворачивание включено, блок сворачивает всё
своё тело, включая состояния загрузки, ошибки и пустого состояния; его заголовок остаётся доступным.

Используйте `defaultCollapsed` для внутреннего состояния или свяжите `collapsed` с
`onCollapseChange` для состояния, которым управляет вызывающая сторона. Коллбэк сообщает о запрашиваемых
изменениях в обоих режимах. Публичный хук предоставляет пропсы состояния, поэтому при их передаче через spread явно включайте
возможность сворачивания:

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

Внешние элементы управления могут вызывать `actions.expand()`, `actions.collapse()` и
`actions.toggleCollapse()` этого хука, чтобы обновлять то же самое контролируемое состояние.

## `<DataGridBlock>` — таблица с фильтрацией, сортировкой и пагинацией {#datagridblock--filterable--sortable--paginated-table}

Самый часто используемый блок. Он оборачивает **MUI X DataGrid** и добавляет
панель инструментов, действия со строками, выбор строк и состояния пустых данных / ошибок за
единым API пропсов. Столбцы задаются как `GridColDef` из MUI, а строки передаются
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

<PrismExample example="data-grid-block" deferred="true" hydrate="visible" locale="ru" />

### Столбцы {#columns}

Столбцы представляют собой стандартные `GridColDef` из MUI X — `field`, `headerName`,
`flex` / `width`, `sortable`, `renderCell`, `valueGetter` и т. д.
(а не собственный тип `ColumnDef`). Видимость столбцов управляется через
`columnVisibilityModel` / `onColumnVisibilityChange` или через переключатель
`columnVisibility` на панели инструментов.

### Действия со строками {#row-actions}

`rowActions` отображаются в меню каждой строки — каждое действие имеет ключ и получает
строку и событие:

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

Действия поддерживают `disabled` / `hidden` (булево значение или `(row) => boolean`), `color` и `divider`. (Встроенного поля
`confirm` нет — открывайте собственный `<ConfirmDialog>` из `onClick`.)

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

### Настройка панели инструментов {#toolbar-config}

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

Для пагинации, сортировки и фильтрации на стороне сервера используйте хук
`useDataGridBlock`: передайте `fetcher` и разверните возвращаемый объект
в пропсы блока (серверный режим пагинации):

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

Панель инструментов применяет поисковые слова, разделённые пробелами, к
`filterModel.quickFilterValues`. Клиентские таблицы фильтруют свои строки сразу
после окна задержки (debounce). Серверные таблицы передают те же слова в fetcher,
причём `quickFilterValue` доступен в виде объединённого текста. Передавайте `signal` запроса
в ваш HTTP-клиент, чтобы отменять устаревшие запросы. Таблица отображает
только последний ответ, даже если сервер завершит более старый запрос
позже. Escape очищает поиск. Передайте `toolbar={{ show: false }}`, чтобы скрыть панель инструментов.

Хук также возвращает `refresh()` и `reset()`. Для клиентских
данных просто передайте полный массив `rows` и используйте режим пагинации
по умолчанию (`'client'`).

## Когда использовать блок, а когда собирать самостоятельно {#when-to-use-a-block-vs-compose-your-own}

| Выбирайте блок, когда… | Собирайте из компонентов, когда… |
| ---------------------- | -------------------------------- |
| Экран соответствует стандартному паттерну | Макет отличается от шаблона |
| Нужно единообразие на множестве похожих экранов | Экран уникален |
| Скорость итераций важнее полного контроля | Точность до пикселя важнее скорости |
| Вы строите админку или интерфейс оператора | Вы строите маркетинговую или презентационную страницу |

Блоки представляют собой композиции публичных компонентов и хуков, поэтому
отказаться от них несложно. Если вы перерастёте `<DataGridBlock>`, перейдите напрямую
на `<DataGrid>` из MUI X (или на `<FilterToolbar>` + `<Table>` из Prism),
не меняя остальную часть страницы.

## Импорты по подпутям {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## Точка входа только с защитниками {#guard-only-entry-point}

Используйте `@omnitron-dev/prism/auth`, когда вам нужны защитники без зависимостей от форм или макетов:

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

Эта точка входа экспортирует `AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender` и их типы. Защитники не зависят от маршрутизатора. Передайте хук аутентификации, опирающийся на сессию приложения и актуальную политику сервера. `RoleBasedGuard` проверяет права во время рендеринга, поэтому отозванные дочерние элементы не смогут показаться при устаревшем рендере, пока эффект обновляет состояние. Защитники в UI никогда не заменяют авторизацию на бэкенде.

Omnitron использует эту точку входа вместе с [возможностями, полученными через RPC](../../omnitron/access.md), сохраняя единую ролевую политику в Console и CLI.

## См. также {#see-also}

- [Каталог компонентов](./components.md) — из чего состоят блоки
- [Макеты](./layouts.md) — оболочки, в которых размещаются блоки
- [Формы](./forms.md) — `<AuthBlock>` использует эти примитивы
