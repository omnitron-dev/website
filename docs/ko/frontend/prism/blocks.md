---
sidebar_position: 3
id: "ko/frontend/prism/blocks"
slug: "/ko/docs/frontend/prism/blocks"
title: "블록"
description: "전체 페이지 복합 컴포넌트 — 바로 배치하고 슬롯을 채워 화면을 빠르게 출시할 수 있습니다."
locale: "ko"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "3e1c42138d119f46"
---

# 블록 {#blocks}

블록은 [레이아웃](./layouts.md)과 컴포넌트보다 한 단계 위에 위치합니다.
인증 폼 + 가드, 접을 수 있는 대시보드 패널, 전체 데이터 그리드 같은 고수준 복합 컴포넌트로, 라우트에 바로 배치하고 데이터 콜백을 연결해 즉시 출시할 수 있습니다.

`@omnitron-dev/prism/blocks`에서 `AuthBlock`, `DashboardBlock`, `DataGridBlock`을 가져옵니다.

## `AuthBlock` — 인증 폼 + 라우트 가드 {#authblock}

`AuthBlock`은 바로 사용할 수 있는 인증 폼들의 **네임스페이스**입니다 —
`AuthBlock.Login`, `AuthBlock.Register`, `AuthBlock.ForgotPassword`,
`AuthBlock.ResetPassword`, `AuthBlock.VerifyCode`(동일한 컴포넌트들이 `LoginForm`,
`RegisterForm` 등으로도 개별 내보내기됩니다). 단일 `<AuthBlock mode="…">`
컴포넌트는 없으므로 필요한 폼을 렌더링하고 `onSubmit`을 연결하세요:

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

<PrismExample example="auth-login" deferred="true" hydrate="visible" locale="ko" />

### 폼 목록 {#the-forms}

| 멤버 (네임스페이스) | 개별 내보내기 | 제출 페이로드 |
| ------------------- | ------------- | ------------- |
| `AuthBlock.Login` | `LoginForm` | `{ email, password, rememberMe? }` |
| `AuthBlock.Register` | `RegisterForm` | `RegisterFormData` |
| `AuthBlock.ForgotPassword` | `ForgotPasswordForm` | `{ email }` |
| `AuthBlock.ResetPassword` | `ResetPasswordForm` | `ResetPasswordFormData` |
| `AuthBlock.VerifyCode` | `VerifyCodeForm` | `{ code }` |

### 공통 폼 props {#common-form-props}

| Prop | 타입 | 설명 |
| ---- | ---- | ---- |
| `onSubmit` | `(data) => Promise<void> \| void` | 폼의 제출 핸들러 |
| `loading` | `boolean` | 비활성화 및 진행 상태 표시. 선택 사항 — 아래 설명 참조 |
| `disabled` | `boolean` | 폼 비활성화 |
| `schema` | `z.ZodSchema` | 내장 Zod 유효성 검사 재정의 |
| `labels` | 필드별 레이블 재정의 | i18n / 문구 커스터마이징 |
| `sx` | `SxProps<Theme>` | 폼 래퍼 스타일 |
| `slotProps` | `{ wrapper, submitButton, textField }` | MUI 슬롯 재정의 |

이 폼들은 내부적으로 react-hook-form + Zod를 사용하므로 이메일 유효성 검사와
필드 수준 오류 표시가 기본 제공됩니다.

**중복 제출을 막기 위해 `loading`을 전달할 필요는 없습니다.**
폼은 `onSubmit`을 `await`하며 react-hook-form 자체의 `isSubmitting`을 기본으로 사용하므로,
Promise가 대기 중인 동안 모든 컨트롤이 비활성화됩니다. 로그인 후 실행되는 리다이렉트처럼
`onSubmit`이 완료된 이후에도 버튼을 계속 비활성화해야 하는 등 *부모*가 폼에서 볼 수 없는
대기 상태를 소유하는 경우에 `loading`을 전달하세요.

**`onSubmit`에서 발생한 오류 메시지는 정제(sanitize)되어 표시됩니다.**
거부(rejection)가 발생하면 이를 포착해 폼 상단에 메시지를 렌더링하지만,
스택 프레임, errno, SQL 조각, 파일 경로 또는 유출된 자격 증명 값처럼
내부 정보로 보이는 내용은 제외됩니다. 검사 대상이 *값* 자체이므로
"Password must contain at least 2 digits"나 "Reset token expired"는 사용자에게 전달되지만,
`password=hunter2`나 JWT는 표시되지 않습니다.

### 폼별 props {#per-form-props}

| 폼 | Prop | 설명 |
| -- | ---- | ---- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | `showRememberMe`와 `showForgotPassword`의 기본값은 `true`입니다 |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | `showNameFields`의 기본값은 `false`, `requireTerms`의 기본값은 `true`입니다 |
| Register / ResetPassword | `minPasswordLength` | 내장 스키마에 전달됩니다 (기본값 `8`) |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | 기본값 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | 재전송 버튼이 다시 활성화되기까지의 초(기본값 60) |

재전송 버튼은 첫 번째 요청이 아직 진행 중일 때 두 번째 클릭을 방지하므로,
더블 클릭하더라도 두 번이 아닌 한 번만 코드를 전송합니다. 이는 두 번째 시도로 인해
진행 중이던 인증 흐름에서 사용자가 차단될 수 있는 속도 제한(rate-limited) 엔드포인트에서 중요합니다.

### 라우트 가드 {#route-guards}

이 블록은 조합 가능한 라우트 가드도 내보냅니다(각 가드는 자체 인증 스토어를 연결할 수 있도록 `useAuth` 훅을 받습니다):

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

`AuthGuard`는 `loadingComponent`와 `unauthenticatedComponent`도 받으며,
`GuestGuard`는 `loadingComponent`, `onAuthenticated`, `authenticatedComponent`를 받습니다.
또한 `RoleBasedGuard`는 `permissionStrategy`(`'any' | 'all'`, 기본값 `'all'`),
`requireEmailVerified`(기본값 `false`), 그리고 `onAccessDenied`
(`'not_authenticated' | 'missing_role' | 'missing_permission' | 'email_not_verified'`와 함께 호출됨)를 추가로 받습니다.

인라인 검사를 위해 `hasRole`, `hasPermission`, `createConditionalRender` 헬퍼가 내보내기됩니다.
`hasRole`과 `hasPermission`은 fail-closed 방식으로 동작하므로, 빈 필수 배열(`[]`)을 전달하면 항상 `false`를 반환합니다.

## `<DashboardBlock>` — 접을 수 있는 콘텐츠 패널 {#dashboardblock--collapsible-content-panel}

주변 요소와 독립적으로 로딩되거나, 실패하거나, 접히는 제목 있는 섹션에는 `DashboardBlock`을 사용하세요. 콘텐츠를 제공하고 보조 명령은 `actions`에 배치합니다.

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

<PrismExample example="dashboard-block" deferred="true" hydrate="visible" locale="ko" />

| Prop | 타입 | 용도 |
| ---- | ---- | ---- |
| `title` / `subtitle` | `string` | 헤더 텍스트 |
| `icon` | `ReactNode` | 헤더 앞쪽 아이콘 |
| `actions` | `ReactNode` | 헤더 오른쪽 상단 슬롯 |
| `children` | `ReactNode` | 패널 본문 |
| `footer` | `ReactNode` | 푸터 슬롯 |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | 시각적 스타일 |
| `loading` | `boolean` | 로딩 스켈레톤 표시 |
| `loadingConfig` | `LoadingConfig` | 스켈레톤/로더 재정의 (`skeleton`, `skeletonRows`, `loadingComponent`) |
| `error` | `boolean` | 오류 상태 표시 (`errorConfig`) |
| `errorConfig` | `ErrorConfig` | 오류 UI 설정 (`message`, `onRetry`, `errorComponent`) |
| `empty` | `boolean` | 빈 상태 표시 (`emptyConfig`) |
| `emptyConfig` | `EmptyConfig` | 빈 상태 UI 설정 (`title`, `description`, `icon`, `action`, `emptyComponent`) |
| `labels` | `DashboardBlockLabels` | 문구 재정의 (`error`, `retry`, `expand`, `collapse`) |
| `catchErrors` | `boolean` | 재시도 기능이 포함된 내부 `<ErrorBoundary>`로 본문을 감쌈; 기본값 `true` |
| `disablePadding` | `boolean` | 본문 패딩 제거; 기본값 `false` |
| `footerDivider` | `boolean` | `footer` 위에 구분선 렌더링; 기본값 `true` |
| `collapsible` | `boolean` | 접기 컨트롤 활성화; 기본값 `false` |
| `defaultCollapsed` | `boolean` | 비제어 블록의 초기 상태 |
| `mountOnEnter` | `boolean` | 처음 펼칠 때 마운트하고 이후 접어도 상태 유지 |
| `slotProps` | `{ header?, content?, footer? }` | `slotProps.header.headingComponent`(`h1`–`h6`)을 포함한 슬롯 재정의 |
| `collapsed` / `onCollapseChange` | `boolean` / 콜백 | 제어 상태 및 변경 요청 |
| `sx` | `SxProps<Theme>` | 블록 컨테이너 스타일 |

Prism 0.4.13부터 제목과 셰브론(chevron)이 하나의 버튼을 이룹니다. 둘 중 하나를 클릭하거나, 제목 행을 탭하거나, Tab으로 포커스를 맞춘 뒤 Enter 또는 Space를 누르세요. 그런 다음 Tab을 누르면 **Refresh** 같은 보조 액션으로 이동하며, 패널은 현재 상태를 유지합니다. 스크린 리더는 제목과 확장 상태를 안내합니다. 같은 버전에서 `mountOnEnter`와 `slotProps.header.headingComponent`도 추가되었습니다.

완전한 커스텀 구성을 위해 `DashboardBlockHeader`, `DashboardBlockContent`,
`DashboardBlockFooter`가 `EmptyConfig` 및 `DashboardBlockLabels` 타입과 함께 내보내기되며,
`useDashboardBlock`이 접기, 로딩, 오류 상태(`actions.setLoading()`,
`actions.setError()`, `actions.clearError()`, `actions.reset()` 포함)를 제어합니다.

기능 활성화(capability)와 상태(state)는 분리되어 있습니다. `collapsible`이 없으면
접힌 상태가 전달되더라도 블록은 펼쳐진 상태를 유지하고 접기 버튼을 렌더링하지 않으며
컨텍스트의 접기 액션을 무시합니다. 커스텀 헤더는 `useDashboardBlockContext`에서
동일한 `collapsible` 플래그를 읽습니다. 활성화된 블록은 로딩, 오류, 빈 상태를 포함해
본문 전체를 접으며 헤더는 계속 사용할 수 있습니다.

내부 상태에는 `defaultCollapsed`를 사용하고, 호출자가 상태를 소유하는 경우에는
`collapsed`와 `onCollapseChange`를 함께 사용하세요. 콜백은 두 모드 모두에서 요청된
변경 사항을 보고합니다. 공개 훅은 상태 props를 제공하므로 이를 스프레드할 때는
기능을 명시적으로 활성화하세요:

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

외부 컨트롤에서는 훅의 `actions.expand()`, `actions.collapse()`, `actions.toggleCollapse()`를
사용해 동일한 제어 상태를 업데이트할 수 있습니다.

## `<DataGridBlock>` — 필터링 / 정렬 / 페이지네이션 테이블 {#datagridblock--filterable--sortable--paginated-table}

가장 많이 사용되는 블록입니다. **MUI X DataGrid**를 감싸고 툴바, 행 액션,
선택 기능, 빈 상태/오류 상태를 단일 prop API로 제공합니다. 컬럼은 MUI `GridColDef`이며
행 데이터는 `rows` prop을 통해 직접 전달합니다:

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

<PrismExample example="data-grid-block" deferred="true" hydrate="visible" locale="ko" />

### 컬럼 {#columns}

컬럼은 표준 MUI X `GridColDef`입니다 — `field`, `headerName`,
`flex` / `width`, `sortable`, `renderCell`, `valueGetter` 등을 사용합니다
(별도의 커스텀 `ColumnDef`가 아닙니다). 컬럼 표시 여부는
`columnVisibilityModel` / `onColumnVisibilityChange` 또는 툴바의
`columnVisibility` 토글을 통해 제어합니다. `<DataGridBlock>` 내부의 커스텀 툴바나
슬롯 자식은 `@omnitron-dev/prism/blocks`의 `useDataGridBlockContext()`를 통해
그리드 상태를 읽을 수 있습니다.

### 행 액션 {#row-actions}

한 행에 표시되는 액션이 1–2개일 때 `rowActions`는 `Tooltip`이 포함된 인라인
`IconButton`으로 렌더링되며, 3개 이상 표시될 때는 행별 드롭다운 메뉴로 접힙니다.
각 액션은 키를 가지며 행 데이터와 클릭 이벤트를 전달받습니다(`rowActionsWidth`를 사용해
액션 컬럼 너비를 조정할 수 있으며 기본값은 `80`입니다):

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

액션은 `disabled` / `hidden`(boolean 또는 `(row) => boolean`), `color`,
`divider`를 지원합니다. (내장 `confirm` 필드는 없으므로 `onClick`에서
직접 `<ConfirmDialog>`를 여세요.)

### 선택 및 일괄 작업 {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange`는 MUI `GridRowSelectionModel`을 전달하며,
이 선택 상태를 기반으로 자체 일괄 작업 바를 구동할 수 있습니다.

### 툴바 설정 {#toolbar-config}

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

기본적으로 모든 툴바 컨트롤(`quickFilter`, `columnVisibility`,
`densitySelector`, `export.csv`, `export.print`), `selection.enabled`,
`disableRowSelectionOnClick`의 기본값은 `true`이고 `height`의 기본값은 `500`입니다.
`export.excel`, `export.fileName`, `columnVisibility.defaultModel`은
향후 호환성을 위해 `DataGridToolbarConfig`에 선언되어 있지만 `v0.4.51`의
MUI X `DataGrid`에는 연결되어 있지 않습니다. 커스텀 초기 표시 설정이나 내보내기 옵션이
필요할 때는 `<DataGridBlock>`에 `columnVisibilityModel`이나 `slotProps`를 직접 전달하세요.
추가적인 `<DataGridBlock>` props로는 `error`, `errorMessage`, `onRetry`, `density`,
`autoHeight`, `height`, `hideFooter`, `rowHeight`, `onRowDoubleClick`, `selectionModel`,
`slots`, `slotProps`, 그리고 `disableColumnMenu` / `disableColumnFilter` /
`disableColumnSelector` / `disableVirtualization` 토글이 있습니다.

### 서버 측 데이터 — `useDataGridBlock` {#server-side-data--usedatagridblock}

서버 기반 페이징/정렬/필터링에는 `useDataGridBlock` 훅을 사용하세요.
`fetcher`를 전달하고 반환된 상태와 핸들러를 서버 페이지네이션 모드의 블록에 연결합니다.
`grid`를 `<DataGridBlock>`에 직접 스프레드하지 **마세요** —
`grid.error`는 `Error | null`인 반면 `<DataGridBlock>`의 `error` prop은 `boolean`이므로
(`error={!!grid.error}`와 `errorMessage={grid.error?.message}`로 변환하세요),
그리고 `total`, `refresh`, `reset`은 `DataGridBlock`의 props가 아닙니다:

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

툴바는 공백으로 구분된 검색어를 `filterModel.quickFilterValues`에 적용합니다.
클라이언트 그리드는 디바운스 시간이 지나면 즉시 행을 필터링합니다. 서버 그리드는
동일한 검색어를 fetcher에 전달하며, 결합된 텍스트로 `quickFilterValue`를 사용할 수 있습니다.
이전 작업을 취소하려면 요청의 `signal`을 HTTP 클라이언트에 전달하세요.
서버가 이전 요청을 더 늦게 완료하더라도 그리드는 항상 최신 응답만 표시합니다.
Escape를 누르면 검색어가 지워집니다. 툴바를 생략하려면 `toolbar={{ show: false }}`를 전달하세요.

이 훅은 `initialSortModel`, `initialFilterModel`, `autoFetch`(기본값 `true`),
`keepPreviousData`(기본값 `true`)도 받으며, `error`(`Error | null`), `refresh()`,
`reset()`을 반환합니다. 클라이언트 측 데이터의 경우 전체 `rows` 배열을 전달하고
기본(`'client'`) 페이지네이션 모드를 사용하면 됩니다.

## 블록을 사용할 때 vs 직접 조합할 때 {#when-to-use-a-block-vs-compose-your-own}

| 블록을 선택해야 할 때… | 컴포넌트를 직접 조합해야 할 때… |
| ----------------------- | ------------------------ |
| 화면이 표준 패턴과 일치할 때 | 레이아웃이 템플릿과 다를 때 |
| 유사한 여러 화면 전반에서 일관성이 필요할 때 | 화면이 고유한 구조를 가질 때 |
| 세밀한 제어보다 빠른 반복 개발이 더 중요할 때 | 속도보다 픽셀 단위의 정밀도가 더 중요할 때 |
| 관리자 / 운영자용 화면을 구축할 때 | 마케팅 / 소개 페이지를 구축할 때 |

블록은 공개 컴포넌트와 훅을 조합해 만든 것이므로, 블록에서 벗어나는 비용이 낮습니다. `<DataGridBlock>`으로 요구 사항을 감당하기 어려워지면 페이지의 나머지 부분을 변경하지 않고도 MUI X `<DataGrid>`(또는 `<FilterToolbar>` + Prism `<Table>`)로 바로 전환할 수 있습니다.

## 하위 경로 임포트 {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## 가드 전용 진입점 {#guard-only-entry-point}

폼이나 레이아웃 의존성 없이 가드만 필요한 경우 `@omnitron-dev/prism/auth`를 사용합니다:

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

이 진입점은 `AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender` 및 해당 타입들을 내보냅니다. 가드는 라우터에 독립적입니다. 애플리케이션 세션과 현재 서버 정책을 기반으로 하는 인증 훅을 전달합니다. `RoleBasedGuard`는 렌더링 중에 권한 부여 여부를 평가하므로, 이펙트가 상태를 업데이트하는 동안 회수된 자식 요소가 이전 렌더(stale render)에서 노출되지 않습니다. UI 가드는 결코 백엔드 인가를 대체하지 않습니다.

Omnitron은 이 진입점을 [RPC 파생 권한(capabilities)](../../omnitron/access.md)과 함께 사용하여, Console과 CLI에서 동일한 역할 정책을 유지합니다.

## 관련 문서 {#see-also}

- [컴포넌트 카탈로그](./components.md) — 블록을 구성하는 요소
- [레이아웃](./layouts.md) — 블록을 담는 셸(shell)
- [폼](./forms.md) — `<AuthBlock>`이 사용하는 기본 요소
