---
sidebar_position: 3
id: "ko/frontend/prism/blocks"
slug: "/ko/docs/frontend/prism/blocks"
title: "블록"
description: "전체 페이지 복합 컴포넌트 — 바로 배치하고 슬롯을 채워 화면을 빠르게 출시할 수 있습니다."
locale: "ko"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "22d600e497139bb6"
---

# 블록 {#blocks}

블록은 [레이아웃](./layouts.md)과 컴포넌트보다 한 단계 위 계층에 위치합니다.
인증 폼과 라우트 가드, 접을 수 있는 대시보드 패널, 완전한 기능을 갖춘 데이터 그리드처럼
라우트에 바로 배치하고 데이터 콜백만 연결해 즉시 출시할 수 있는 상위 수준의 복합 컴포넌트입니다.

`@omnitron-dev/prism/blocks`에서 `AuthBlock`, `DashboardBlock`, `DataGridBlock`을 가져와 사용합니다.

## `AuthBlock` — 인증 폼 + 라우트 가드 {#authblock}

`AuthBlock`은 바로 사용할 수 있는 인증 폼들의 **네임스페이스**로,
`AuthBlock.Login`, `AuthBlock.Register`, `AuthBlock.ForgotPassword`,
`AuthBlock.ResetPassword`, `AuthBlock.VerifyCode`를 제공합니다(동일한 컴포넌트들이
`LoginForm`, `RegisterForm` 등으로도 개별 내보내기됩니다). 단일 `<AuthBlock mode="…">`
컴포넌트는 없으므로 필요한 폼을 직접 렌더링하고 `onSubmit`을 연결하면 됩니다.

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

### 제공되는 폼 {#the-forms}

| 멤버(네임스페이스) | 개별 내보내기 | 제출 페이로드 |
| ------------------ | ----------------- | -------------- |
| `AuthBlock.Login` | `LoginForm` | `{ email, password, rememberMe? }` |
| `AuthBlock.Register` | `RegisterForm` | `RegisterFormData` |
| `AuthBlock.ForgotPassword` | `ForgotPasswordForm` | `{ email }` |
| `AuthBlock.ResetPassword` | `ResetPasswordForm` | `ResetPasswordFormData` |
| `AuthBlock.VerifyCode` | `VerifyCodeForm` | `{ code }` |

### 공통 폼 prop {#common-form-props}

| Prop | 타입 | 설명 |
| ---- | ---- | ----- |
| `onSubmit` | `(data) => Promise<void> \| void` | 폼 제출 핸들러 |
| `loading` | `boolean` | 비활성화 및 진행 상태 표시(선택 사항 — 아래 참고) |
| `disabled` | `boolean` | 폼 비활성화 |
| `schema` | `z.ZodSchema` | 내장 Zod 유효성 검사 재정의 |
| `labels` | 필드별 레이블 재정의 객체 | 다국어(i18n) / 문구 커스터마이징 |
| `sx` | `SxProps<Theme>` | 폼 래퍼 스타일 |
| `slotProps` | `{ wrapper, submitButton, textField }` | MUI 슬롯 재정의 |

폼 내부에서는 react-hook-form과 Zod를 사용하므로 이메일 유효성 검사와
필드 단위 오류 처리가 기본적으로 제공됩니다.

**중복 제출을 막기 위해 `loading`을 직접 전달할 필요는 없습니다.**
폼이 `onSubmit`의 완료를 기다리며 react-hook-form 자체의 `isSubmitting` 상태로
대체 동작하므로, 프로미스가 대기 중인 동안 모든 컨트롤이 자동으로 비활성화됩니다.
`loading`은 *부모*가 폼에서 알 수 없는 대기 상태를 소유하고 있을 때만 전달하세요(예: 로그인 후
리다이렉트가 실행되는 동안 `onSubmit`이 완료된 뒤에도 버튼을 계속 비활성화해야 하는 경우).

**`onSubmit`에서 발생한 오류 메시지는 정제(sanitize)된 후 표시됩니다.** 거부(rejection)가
발생하면 이를 포착해 폼 상단에 메시지를 렌더링합니다. 단, 스택 프레임, errno, SQL 조각,
파일 경로, 유출된 자격 증명 값 등 내부 정보로 보이는 내용은 제외됩니다. 검사 시 *값* 자체를
기준으로 판별하므로 `"Password must contain at least 2 digits"`나 `"Reset token expired"` 같은
메시지는 사용자에게 전달되지만 `password=hunter2`나 JWT는 차단됩니다.

### 폼별 prop {#per-form-props}

| 폼 | Prop | 설명 |
| ---- | ---- | ----- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | |
| Register / ResetPassword | `minPasswordLength` | 내장 스키마에 반영 |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | 기본값 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | 재전송 버튼이 다시 활성화되기까지의 초(기본값 60) |

재전송 기능은 첫 번째 요청이 아직 진행 중인 동안 두 번째 클릭을 차단하므로,
더블 클릭하더라도 코드가 두 번이 아니라 한 번만 전송됩니다. 이는 요청 빈도 제한(rate-limit)이
걸린 엔드포인트에서 두 번째 시도로 인해 사용자가 진행 중인 인증 흐름에서 차단되는 상황을 방지할 때 중요합니다.

### 라우트 가드 {#route-guards}

이 블록은 조합 가능한 라우트 가드도 내보냅니다(각 가드는 `useAuth` 훅을 받으므로
자체 인증 스토어를 연결해 사용할 수 있습니다).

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

인라인 검사를 위한 `hasRole` / `hasPermission` / `createConditionalRender` 헬퍼도 함께 내보내집니다.

## `<DashboardBlock>` — 접을 수 있는 콘텐츠 패널 {#dashboardblock--collapsible-content-panel}

`DashboardBlock`은 인접한 다른 영역과 독립적으로 로딩되거나, 오류를 표시하거나, 접히는 제목 있는 섹션을 구성할 때 사용합니다. 본문 콘텐츠를 전달하고 보조 명령은 `actions`에 배치하세요.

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
| ---- | ---- | ------- |
| `title` / `subtitle` | `string` | 헤더 텍스트 |
| `icon` | `ReactNode` | 헤더 앞쪽 아이콘 |
| `actions` | `ReactNode` | 우측 상단 헤더 슬롯 |
| `children` | `ReactNode` | 패널 본문 |
| `footer` | `ReactNode` | 푸터 슬롯 |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | 시각적 스타일 |
| `loading` | `boolean` | 로딩 스켈레톤 표시 |
| `error` | `boolean` | 오류 상태 표시(`errorConfig`) |
| `collapsible` | `boolean` | 접기 컨트롤 활성화 여부(기본값 `false`) |
| `defaultCollapsed` | `boolean` | 비제어(uncontrolled) 블록의 초기 상태 |
| `mountOnEnter` | `boolean` | 처음 펼칠 때 마운트하고 이후 접더라도 상태 유지 |
| `slotProps.header.headingComponent` | `h1`~`h6` | 시각적 크기와 무관하게 시맨틱 헤딩 레벨 지정 |
| `collapsed` / `onCollapseChange` | `boolean` / 콜백 | 제어(controlled) 상태 및 변경 요청 콜백 |

Prism 0.4.13부터는 제목과 셰브론 아이콘이 하나의 버튼을 구성합니다. 둘 중 어느 쪽을 클릭하거나 제목 행을 탭하거나, Tab으로 포커스를 맞춘 뒤 Enter 또는 Space를 눌러 토글할 수 있습니다. 이후 Tab을 누르면 **Refresh** 같은 보조 액션으로 이동하며, 보조 액션을 실행해도 패널의 현재 펼침/접힘 상태는 그대로 유지됩니다. 스크린 리더는 제목과 확장 상태를 함께 안내합니다. 같은 버전에서 `mountOnEnter`와 `slotProps.header.headingComponent`도 추가되었습니다.

완전히 커스텀한 구성을 위해 `DashboardBlockHeader`, `DashboardBlockContent`,
`DashboardBlockFooter`가 내보내지며, `useDashboardBlock`이 접기/로딩 상태를 제어합니다.

기능 활성화 여부와 상태는 분리되어 있습니다. `collapsible`이 설정되지 않으면
접힌 상태 값이 전달되더라도 블록은 펼쳐진 상태를 유지하며 접기 버튼을 렌더링하지 않고
컨텍스트의 접기 액션도 무시합니다. 커스텀 헤더 역시 `useDashboardBlockContext`에서 동일한
`collapsible` 플래그를 읽습니다. 접기가 활성화된 블록은 로딩, 오류, 빈 상태를 포함한 본문 전체를
접으며 헤더는 계속 표시됩니다.

내부 상태를 사용하려면 `defaultCollapsed`를 사용하고, 호출자가 상태를 소유해야 한다면
`collapsed`와 `onCollapseChange`를 함께 전달하세요. 두 모드 모두에서 콜백은 요청된
변경 사항을 보고합니다. 공개 훅은 상태 prop을 제공하므로, 이를 스프레드할 때는
기능 활성화 여부를 명시적으로 함께 지정해야 합니다.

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

외부 컨트롤에서는 훅의 `actions.expand()`, `actions.collapse()`,
`actions.toggleCollapse()`를 호출해 동일한 제어 상태를 업데이트할 수 있습니다.

## `<DataGridBlock>` — 필터링 / 정렬 / 페이지네이션 테이블 {#datagridblock--filterable--sortable--paginated-table}

가장 자주 사용되는 블록입니다. **MUI X DataGrid**를 감싸고 툴바,
행 액션, 선택 기능, 빈 상태/오류 상태를 단일 prop API로 제공합니다.
컬럼은 MUI의 `GridColDef`를 사용하며 행 데이터는 `rows` prop으로 직접 전달합니다.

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

컬럼은 표준 MUI X `GridColDef`를 사용합니다(`field`, `headerName`,
`flex` / `width`, `sortable`, `renderCell`, `valueGetter` 등 —
별도의 커스텀 `ColumnDef`가 아닙니다). 컬럼 표시 여부는
`columnVisibilityModel` / `onColumnVisibilityChange` 또는 툴바의
`columnVisibility` 토글러로 제어합니다. `<DataGridBlock>` 내부의 커스텀 툴바나
슬롯 자식 컴포넌트는 `@omnitron-dev/prism/blocks`의 `useDataGridBlockContext()`를 통해
그리드 상태를 읽을 수 있습니다.

### 행 액션 {#row-actions}

`rowActions`는 각 행의 메뉴로 렌더링되며, 각 항목은 키를 가지고 해당 행과 이벤트를 전달받습니다.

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

액션은 `disabled` / `hidden`(불리언 또는 `(row) => boolean`), `color`,
`divider`를 지원합니다(내장 `confirm` 필드는 없으므로 `onClick`에서 직접 `<ConfirmDialog>`를 여세요).

### 선택 및 일괄 작업 {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange`는 MUI의 `GridRowSelectionModel`을 전달합니다.
이 선택 상태를 기반으로 원하는 일괄 작업 바를 구현하면 됩니다.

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

### 서버 측 데이터 — `useDataGridBlock` {#server-side-data--usedatagridblock}

서버 기반 페이지네이션/정렬/필터링이 필요한 경우 `useDataGridBlock` 훅을 사용하세요.
`fetcher`를 전달하고 반환값을 블록에 스프레드하면 서버 페이지네이션 모드로 동작합니다.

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
클라이언트 그리드는 디바운스 대기 시간이 지나면 즉시 행을 필터링합니다.
서버 그리드는 동일한 검색어 배열을 fetcher로 전달하며, 공백으로 합쳐진 문자열을
`quickFilterValue`로도 사용할 수 있습니다. 요청의 `signal`을 HTTP 클라이언트에 전달하면
이전 요청을 취소할 수 있습니다. 서버에서 이전 요청이 뒤늦게 완료되더라도 그리드는 항상
가장 최신 응답만 표시합니다. Escape 키를 누르면 검색어가 지워집니다.
툴바를 생략하려면 `toolbar={{ show: false }}`를 전달하세요.

이 훅은 `refresh()`와 `reset()`도 반환합니다. 클라이언트 측 데이터라면
전체 `rows` 배열만 전달하고 기본값(`'client'`) 페이지네이션 모드를 사용하면 됩니다.

## 블록 사용 vs 직접 조합 기준 {#when-to-use-a-block-vs-compose-your-own}

| 블록을 선택해야 하는 경우… | 컴포넌트를 직접 조합해야 하는 경우… |
| ----------------------- | ------------------------ |
| 화면이 표준 패턴과 일치할 때 | 레이아웃이 템플릿과 다를 때 |
| 유사한 여러 화면 전반의 일관성이 필요할 때 | 화면 구성이 고유할 때 |
| 세밀한 제어보다 빠른 반복 개발이 중요할 때 | 개발 속도보다 픽셀 단위의 정밀한 제어가 중요할 때 |
| 관리자 / 운영자용 화면을 구축할 때 | 마케팅 / 소개 페이지를 구축할 때 |

블록은 공개 컴포넌트와 훅의 조합으로 만들어져 있으므로 필요할 때 빠져나오는 비용이 낮습니다.
`<DataGridBlock>`의 범위를 넘어서는 요구 사항이 생기면 페이지의 나머지 부분은 그대로 둔 채
MUI X `<DataGrid>`(또는 `<FilterToolbar>` + Prism `<Table>`)를 직접 사용하도록 전환할 수 있습니다.

## 서브패스 임포트 {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## 가드 전용 진입점 {#guard-only-entry-point}

폼이나 레이아웃 의존성 없이 가드만 필요하다면 `@omnitron-dev/prism/auth`를 사용하세요.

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

이 진입점은 `AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender` 및 관련 타입을 내보냅니다. 가드는 라우터에 독립적입니다. 애플리케이션 세션과 최신 서버 정책을 반영하는 인증 훅을 연결해 사용하세요. `RoleBasedGuard`는 렌더링 시점에 권한을 평가하므로, 이펙트가 상태를 갱신하는 동안 권한이 회수된 자식 컴포넌트가 이전 렌더에 잠시 노출되는 일이 없습니다. UI 가드는 어떠한 경우에도 백엔드 인가를 대체하지 않습니다.

Omnitron은 이 진입점을 [RPC 기반 권한 기능](../../omnitron/access.md)과 함께 사용하여 Console과 CLI 전반에서 동일한 역할 정책을 유지합니다.

## 관련 문서 {#see-also}

- [컴포넌트 카탈로그](./components.md) — 블록을 구성하는 하위 요소
- [레이아웃](./layouts.md) — 블록을 감싸는 셸 구조
- [폼](./forms.md) — `<AuthBlock>`이 사용하는 기본 폼 프리미티브
