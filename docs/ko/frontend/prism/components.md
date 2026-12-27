---
sidebar_position: 2
id: "ko/frontend/prism/components"
slug: "/ko/docs/frontend/prism/components"
title: "컴포넌트 카탈로그"
description: "Prism 위젯별 컴포넌트 레퍼런스입니다."
locale: "ko"
canonicalId: "frontend/prism/components"
canonicalSha256: "ad7d30b82411651b"
---

# 컴포넌트 카탈로그 {#components-catalog}

작업을 선택하고 예제를 체험한 뒤 **Source code**를 열어 TypeScript 코드를 확인해 보세요.
JavaScript가 비활성화된 환경에서도 레퍼런스를 볼 수 있습니다.

| 작업 | 이동 |
| --- | --- |
| 오류 설명 또는 진행 상태 표시 | [상태 및 피드백](#status--feedback) |
| 작성 중인 초안을 잃지 않고 새로고침 안내 제공 | [업데이트 알림](#update-notices) |
| 레코드 표시 | [데이터 표시](#data-display) |
| 화면 간 이동 | [내비게이션](#navigation) |
| 입력 수집 | [폼](#input--form) |
| 페이지 배치 | [레이아웃 유틸리티](#layout--utility) 또는 [페이지 레이아웃](./layouts.md) |
| 문서 워크스페이스 구성 | [문서 레이아웃](#doclayout) 또는 [리서치 워크스페이스](./research.md) |

완성된 화면 섹션이 필요하면 [블록](./blocks.md)을 사용하세요.
컴포넌트를 통합하기 전에 [임포트 방식](#per-component-subpaths)과 [키보드 동작](#accessibility--across-the-catalog)을 확인하세요.

## 상태 및 피드백 {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

이 예제는 유효한 상태에서 시작합니다. **Show validation error**를 선택하여
`FormAlert`를 확인해 보세요. 표시되는 메시지는 이 예제에 속한 내용입니다.

<PrismExample example="alert" hydrate="visible" locale="ko" />

```tsx
import { Alert, FormAlert } from '@omnitron-dev/prism';

<Alert severity="warning" title="Storage low">
  90% of the bucket quota is in use.
</Alert>

<FormAlert title="Invalid email">
  Please enter a valid email address.
</FormAlert>
```

| Prop | 타입 | 기본값 | 설명 |
| ---- | ---- | ------- | ----- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | 아이콘 및 색상을 결정합니다 |
| `title` | `ReactNode` | — | 굵게 표시되는 첫 줄 제목입니다 |
| `onClose` | `() => void` | — | 닫기 버튼을 렌더링합니다 |
| `variant` | `'standard' \| 'filled' \| 'outlined'` | `'standard'` | 시각적 강조 스타일입니다 |
| `icon` | `ReactNode \| false` | (파생됨) | 아이콘 재정의(숨기려면 `false`) |
| `closable` | `boolean` | `false` | 닫기 버튼 표시 여부입니다 |

**`<FormAlert>`**는 **인라인** 폼 오류를 표시하기 위한 표준 컴포넌트입니다.
토스트/스낵바는 일시적인 백그라운드 이벤트용으로만 사용합니다.
기본값은 `severity="error"`이며, 메시지는 **children**으로 전달합니다(`error` prop은 없습니다).
`react-hook-form`과 함께 다음과 같이 사용합니다:

```tsx
const { formState, register } = useForm();

<form>
  {formState.errors.root && (
    <FormAlert>{formState.errors.root.message}</FormAlert>
  )}
  <input {...register('email')} />
</form>
```

### 업데이트 알림 {#update-notices}

새 빌드가 도착해도 에디터 마운트를 유지하세요. 애플리케이션당 하나의 모니터를 생성하고
라우터 상위에 해당 알림을 렌더링합니다. 리더(reader)는 애플리케이션 측에서 구현합니다.
이 예제에서는 서버가 `/build.json` 경로에 `{ "version": "…" }`를 게시하고
HTML에는 이에 대응하는 `<meta name="build">`가 포함됩니다.

```tsx
import {
  createUpdateMonitor, UpdateNotice, useUpdateMonitor,
} from '@omnitron-dev/prism/components/alert';

const updates = createUpdateMonitor<void>({
  async read(signal) {
    const loaded = document.querySelector<HTMLMetaElement>('meta[name="build"]')?.content;
    if (!loaded) return null;
    const response = await fetch('/build.json', { signal, cache: 'no-store' });
    if (!response.ok || response.redirected) return null;
    const value = await response.json();
    if (typeof value?.version !== 'string' || !value.version.trim()) return null;
    return { kind: value.version === loaded ? 'current' : 'available', data: undefined };
  },
});

export function BuildBanner() {
  const { kind } = useUpdateMonitor(updates);
  if (kind !== 'available' && kind !== 'load-error') return null;
  return (
    <UpdateNotice kind={kind}
      action={<button type="button" onClick={() => window.location.reload()}>Reload</button>}>
      {kind === 'available' ? 'A new build is available.' : 'A resource could not load.'}
      {' Save your edits before reloading.'}
    </UpdateNotice>
  );
}
```

위의 리더는 빌드 ID만 비교합니다. 점검(maintenance)을 위해서는 보류(hold) 상태를
명시적으로 승인하거나 종료하는 신뢰할 수 있는 상태 엔드포인트를 사용하세요.
차단 응답을 활성화하기 전에 각 상태를 어떻게 표시할지 결정해야 합니다.

| 스냅샷 | 사용자에게 표시되는 화면 | 상태가 변경되는 시점 |
| --- | --- | --- |
| `current` | 알림 없음 | 첫 읽기 전 초기 서버 스냅샷이기도 합니다. |
| `scheduled` | 비차단 안내 공지 | 선택적 `checkAt`(에포크 밀리초)은 추가 확인을 요청합니다. 해당 시각에 도달해도 보류 상태가 시작되지는 않습니다. |
| `holding` | 필수 `title`이 있는 모달 | 검증된 상태 응답 또는 인증된 점검 거부 이후 `updates.hold(data)` 호출 시 전환됩니다. |
| `unconfirmed` | 차단 알림이 계속 열려 있음 | 보류 중에 읽기가 실패하거나 연결이 끊어진 경우입니다. `updates.refresh()`를 제공하세요. |
| `available` / `load-error` | 직접 제공한 액션을 포함한 비차단 알림 | 다른 빌드가 감지되었거나 Vite 프리로드 오류가 발생한 경우입니다. 리소스 오류만으로는 업데이트를 확정할 수 없습니다. |

`useUpdateMonitor`는 컴포넌트의 생명주기에 맞춰 옵저버를 시작하고 해제합니다.
기본 폴링 간격은 일반 상태에서 60초, 차단 상태에서는 5초이며,
읽기 요청은 5초 후 타임아웃됩니다. 탭이 숨겨지거나 오프라인 상태가 되면 폴링을 중단하고
다시 복귀할 때 확인을 재개합니다. 읽기 실패만으로는 보류 상태가 해제되지 않습니다.
모달 뒤에서도 폼 마운트를 유지하세요. Escape 키나 배경 클릭으로는 모달을 닫을 수 없습니다.
모니터는 탭을 새로고침하거나 사용자 작업을 자동으로 재시도하지 않습니다.
자세한 내용은 [Console에서 실패한 라우트를 처리하는 방법](../../omnitron/console.md#publishing-console-updates)을 참고하세요.

### `<Snackbar>` {#snackbar}

<PrismExample example="snackbar" hydrate="visible" locale="ko" />

일시적인 전역 알림입니다. `<PrismProvider>`에 한 번 마운트되며
어디서나 호출할 수 있습니다:

```tsx
import { useSnackbar } from '@omnitron-dev/prism';

function CopyButton({ text }: { text: string }) {
  const { show } = useSnackbar();
  return (
    <Button onClick={() => {
      navigator.clipboard.writeText(text);
      show({ message: 'Copied', severity: 'success', duration: 2_000 });
    }}>
      Copy
    </Button>
  );
}
```

| Prop | 타입 | 기본값 |
| ---- | ---- | ------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()`는 `success` / `error` / `warning` / `info` / `close`
단축 메서드도 제공합니다. 최대 스택 개수는 프로바이더 수준에서 설정합니다(`maxSnackbars`).

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="ko" />

`<ConfirmDialog>`는 제어 컴포넌트입니다. `open` / `onClose` / `onConfirm`을
직접 연결해야 합니다(`useConfirmDialog` 훅은 없습니다):

```tsx
import { ConfirmDialog } from '@omnitron-dev/prism';

function DeleteButton({ onDelete }: { onDelete: () => void }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button color="error" onClick={() => setOpen(true)}>Delete</Button>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        onConfirm={onDelete}
        title="Delete project?"
        content="This cannot be undone."
        confirmLabel="Delete"
        cancelLabel="Keep"
        confirmColor="error"
      />
    </>
  );
}
```

`onConfirm`은 비동기 함수일 수 있으며, 처리되는 동안 스피너를 표시하려면
`loading`을 전달하세요. `<DeleteDialog>` 프리셋도 함께 내보내집니다.

### `<Tooltip>` {#tooltip}

<PrismExample example="tooltip" hydrate="visible" locale="ko" />

```tsx
import { Tooltip } from '@omnitron-dev/prism';

<Tooltip title="Restart this app" placement="top">
  <IconButton onClick={restart}>
    <RefreshIcon />
  </IconButton>
</Tooltip>
```

Prism 테마가 통합된 표준 MUI 툴팁입니다.
프래그먼트가 아닌 단일 자식 요소만 감싸야 합니다.

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="ko" />

전체 뷰포트 로딩 바입니다. 일반적으로 Suspense 폴백으로 사용합니다:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

포털을 통해 렌더링하려면 `portal`을 전달하고, 진행 표시기를 재정의하려면
`slots.progress` / `slotProps.progress`를 사용하세요.
`SplashScreen`(브랜드 전체 화면)과 `Spinner`(인라인)도 함께 내보내집니다.

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="ko" />

데이터를 불러오는 동안 표시하는 애니메이션 플레이스홀더입니다.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>`은 MUI의 Skeleton(`variant`: `text` / `circular` / `rectangular`)을 감쌉니다.
복합 플레이스홀더에는 전용 `<CardSkeleton>` 및 `<TableSkeleton>` 익스포트를 사용하세요.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="ko" />

친화적인 빈 상태(empty-state) 카드입니다. 비어 있을 수 있는 모든 목록에 사용하세요.

```tsx
import { EmptyContent } from '@omnitron-dev/prism';

{items.length === 0 ? (
  <EmptyContent
    title="No projects yet"
    description="Create your first project to get started."
    action={<Button onClick={onCreate}>Create project</Button>}
    icon={<FolderIcon />}
  />
) : (
  <ItemList items={items} />
)}
```

`illustration`과 `icon` 모두 `ReactNode`를 받습니다(내장된 이름 기반 일러스트레이션은 없습니다).
`icon`은 원형 컬러 래퍼 내부에 렌더링되며, `illustration`은 전달된 그대로 렌더링됩니다.
`SearchEmptyContent`와 `LoadingEmptyContent` 프리셋 변형도 제공됩니다.

### `<ErrorBoundary>` {#errorboundary}

<PrismExample example="error-boundary" hydrate="visible" locale="ko" />

`fallback`은 단일 `FallbackProps` 객체(`{ error, errorInfo, parsedStack, resetErrorBoundary }`)를
전달받습니다:

```tsx
import { ErrorBoundary } from '@omnitron-dev/prism';

<ErrorBoundary
  fallback={({ error, resetErrorBoundary }) =>
    <ErrorScreen error={error} onReset={resetErrorBoundary} />}
  onError={(error, errorInfo) => reportToSentry(error, errorInfo)}
  resetKeys={[location.pathname]}
>
  <Outlet />
</ErrorBoundary>
```

동기 렌더링 오류를 포착합니다. 비동기 오류나 이벤트 핸들러 오류는
포착하지 않으며, 해당 오류는 전역 window 오류 핸들러로 전달됩니다.
`fallback`을 생략하면 내장 오류 화면(개발 모드 스택 세부 정보 포함)을 사용합니다.

라우트 경계는 아웃렛(outlet) 주위에 배치하고, 영속적인 에디터는 그 바깥에 유지하세요.
새로운 `resetKeys` 값으로 인해 실패가 발생하면 경계는 폴백을 한 번 표시합니다.
이후 키가 다시 변경되면 이미 표시된 폴백을 초기화합니다. 이를 통해 동일한 업데이트 중에
실패한 라우트를 반복 재시도하는 것을 방지합니다.

### `<LinearProgress>` / `<CircularProgress>` / `<ProgressBar>` / `<CountdownRing>` {#linearprogress--circularprogress--progressbar--countdownring}

<PrismExample example="progress" hydrate="visible" locale="ko" />

```tsx
import { LinearProgress, CircularProgress, ProgressBar, CountdownRing }
  from '@omnitron-dev/prism';

<>
  <ProgressBar segments={[{ value: 75, color: 'success' }, { value: 25, color: 'info' }]} />
  <LinearProgress />
  <CircularProgress variant="determinate" value={50} />
  <CountdownRing deadline={expiresAt} totalMs={30_000} />
</>
```

선형(linear)과 원형(circular) 변형, 그리고 확정적(determinate) 및
불확정적(indeterminate) 모드를 지원합니다. (단일 `<Progress>` 익스포트는 없으므로
구체적인 컴포넌트를 선택하세요.)

`CountdownRing`은 지속 시간(duration)이 아니라 **마감 시각(deadline)**(`Date` 또는
ISO 문자열)을 기준으로 카운트다운합니다. 따라서 지속 시간 타이머가 오작동하기 쉬운
리마운트나 백그라운드 탭 전환 상황에서도 정확하게 동작합니다.
`totalMs`는 채워진 비율을 계산하기 위한 분모 역할만 하며, 생략하면 링이 가득 찬 상태로
시작합니다. `warningThresholdMs` 미만으로 내려가면 `warningColor`로, 마감 시각을
지나면 `expiredColor`로 전환됩니다.

## 데이터 표시 {#data-display}

### `<Card>` {#card}

<PrismExample example="card" hydrate="visible" locale="ko" />

```tsx
import { Card, StatCard } from '@omnitron-dev/prism';

<Card title="Active users" subheader="last 30 days">
  <Typography variant="h3">1,234</Typography>
</Card>

<Card
  variant="outlined"
  title="Project Alpha"
  headerAction={<IconButton><MoreIcon /></IconButton>}
  actions={<Button>Open</Button>}
>
  <Typography variant="body2">Last updated 2 hours ago</Typography>
</Card>

{/* Pre-composed stat tile: */}
<StatCard label="Revenue" value="$48,200" change={12.5} />
```

`StatCard`는 `label`과 `value`(둘 다 필수)를 비롯하여 `change`(방향과 함께 렌더링되는 백분율), `icon`, `color`, `subtitle`, `loading`을 받습니다. `Omit<CardProps, 'children'>`를 확장하므로 `Card`에서 상속된 `title`도 유효한 prop이지만, 이는 통계 값이 아니라 *카드 헤더*입니다. `title`과 `total`을 전달한 타일은 헤더 아래에 빈 통계가 렌더링되므로, 잘못된 prop 조합을 사용하더라도 한눈에는 깨져 보이지 않습니다.

| Prop | 타입 | 기본값 | 비고 |
| ---- | ---- | ------ | ---- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | 시각적 강조 수준 |
| `title` | `ReactNode` | — | 카드 헤더 제목 |
| `subheader` | `ReactNode` | — | 카드 헤더 부제목 |
| `headerAction` | `ReactNode` | — | 헤더 우측 상단 슬롯 |
| `actions` | `ReactNode` | — | 푸터 액션 행 |
| `disablePadding` | `boolean` | `false` | 콘텐츠 패딩 제거 |

Card는 MUI의 `Card`를 확장하므로 MUI prop(`onClick`, `elevation`, `sx`, …)이 그대로 전달됩니다. `CardSection`과 `StatCard`도 함께 내보내집니다. 카드는 일반적으로 `<Grid>` 안에 배치하며, `<Card>` 자체는 레이아웃을 처리하지 않습니다.

### `<Avatar>` {#avatar}

<PrismExample example="avatar" hydrate="visible" locale="ko" />

```tsx
import { Avatar, CustomAvatarGroup } from '@omnitron-dev/prism';

<Avatar src={user.avatarUrl} name={user.name} size="md" />
<Avatar name="Alice" online />
<CustomAvatarGroup
  max={3}
  avatars={team.map(u => ({ name: u.name, src: u.avatarUrl }))}
/>
```

| Prop | 타입 | 기본값 | 비고 |
| ---- | ---- | ------ | ---- |
| `src` | `string` | — | 이미지 URL; 실패 시 이니셜로 폴백 |
| `name` | `string` | — | 이니셜 및 alt 텍스트에 사용 |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | 상태 표시 점 |
| `badge` | `ReactNode` | — | 모서리 배지(예: 개수) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

폴백은 **결정적(deterministic)**으로 동작합니다. 동일한 이름은 항상 같은 색상과 이니셜을 생성하므로 사진이 없어도 사용자를 시각적으로 구분할 수 있습니다.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="ko" />

`<Badge>`는 MUI Badge를 래핑합니다(`badgeContent` / `variant="dot"` 사용). 개수 오버레이의 경우 `count` / `max`를 사용하는 `<CountBadge>` 헬퍼가 더 편리하며, `<StatusDot>`은 독립형 상태 점을 렌더링합니다.

```tsx
import { Badge, CountBadge, StatusDot }
  from '@omnitron-dev/prism';

<Badge badgeContent={5}>
  <NotificationsIcon />
</Badge>

<Badge variant="dot" color="error">
  <Avatar src={src} />
</Badge>

<CountBadge count={150} max={99}>
  <ShoppingCartIcon />
</CountBadge>

<StatusDot status="online" pulse />
```

`max`는 표시 값의 상한을 정해 `+` 접미사(`99+`)와 함께 표시하며, `variant="dot"`은 숫자 없이 색상 점만 표시합니다.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="ko" />

저수준 테이블 컴포넌트입니다. 대부분의 애플리케이션 테이블에는 필터링, 정렬, 페이지네이션, 행 액션을 추가 제공하는 [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) 또는 `<AdminDataTable>`(`components/admin-filters`에서 다시 내보냄)을 사용하는 것이 좋습니다.

`<Table>`은 설정 기반(config-driven)으로 동작하므로 `columns`와 `data`를 전달하면 됩니다(MUI 스타일의 `<TableRow>` / `<TableCell>` 조합 방식이 아닙니다).

```tsx
import { Table } from '@omnitron-dev/prism';

type UserRow = { id: string; name: string; email: string; karma: number };
declare const users: UserRow[];

<Table<UserRow>
  rowKey="id"
  data={users}
  columns={[
    { id: 'name', label: 'Name' },
    { id: 'email', label: 'Email' },
    { id: 'karma', label: 'Karma', align: 'right',
      render: (u) => u.karma },
  ]}
/>
```

Prism 0.4.13부터는 각 레코드를 식별하는 컬럼에 `rowHeader: true`를 설정하세요. 해당 셀이 네이티브 행 헤더(row header)가 되므로 스크린 리더가 다른 컬럼의 측정값을 읽을 때도 레코드를 식별할 수 있습니다.
이 컴포넌트는 `selectable`, `sortable`, `paginated`, `loading` prop도 지원합니다(`TableProps` 참고). `Table`과 `AdminDataTable` 모두 현지화 가능한 `scrollLabel`을 갖춘, 크기가 제한되고 키보드 포커스가 가능한 `TableViewport`를 사용합니다.
페이지네이션은 스크롤 영역 외부에 유지되며 컨테이너 너비에 맞게 조정되고, `maxHeight`는 표시되는 행 높이를 제한합니다. 고정(sticky) 헤더 셀에는 불투명한 테마 서피스가 적용됩니다.
`onRowClick`이 지정된 행은 행 자체에 포커스가 있을 때 Enter와 Space 키 입력을 허용하며, 중첩된 컨트롤에서 발생한 키보드 이벤트는 원래 동작을 그대로 유지합니다.

읽기 쉬운 컬럼 너비를 유지하려면 `TableColumn.minWidth`나 테이블의 `sx`를 사용하세요. `AdminDataTable`은 테이블 전체에 대한 `minWidth`와 개별 컬럼에 대한 `ColumnDef.minWidth`를 지원합니다. 직접 조합하는 MUI 테이블에서도 동일한 뷰포트를 바로 재사용할 수 있습니다.

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

페이지네이션은 `TableViewport` 외부에 두세요. `TableViewport`는 스크롤 영역만 제공할 뿐 행 데이터, 정렬 또는 별도의 페이지네이션 구현을 제공하지 않습니다.

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="ko" />

테마를 인식하는 기본값이 적용된 ApexCharts 래퍼입니다.

```tsx
import { Chart, useChart } from '@omnitron-dev/prism/components/chart';

function CpuChart({ series }: { series: TimeSeries[] }) {
  const options = useChart({
    chart:   { type: 'area', stacked: true },
    xaxis:   { type: 'datetime' },
    yaxis:   { labels: { formatter: (v) => `${v}%` } },
    legend:  { position: 'top' },
  });

  return <Chart options={options} series={series} type="area" height={320} />;
}
```

`useChart`는 사용자 재정의 옵션을 Prism 테마 기본값(색상, 눈금선, 툴팁, 글꼴)에 병합합니다. 테마의 일관성을 유지하려면 원시 ApexCharts 옵션을 직접 전달하지 말고 항상 `useChart`를 거치세요.

독립형 `components/chart` 진입점은 차트를 애플리케이션의 메인 컴포넌트 배럴(barrel)에서 분리합니다. 차트 라이브러리는 지연 로드됩니다. 숫자 형식의 높이를 지정하면 로딩 중에도 차트 공간이 예약되며, 래퍼는 flex/grid 작업 공간 내에서 축소될 수 있습니다. 툴팁과 범례는 사용자 지정 CSS 변수 접두사를 포함해 활성 테마를 상속받습니다. `prefers-reduced-motion`이 설정된 경우 호출자가 애니메이션을 활성화하더라도 애니메이션이 비활성화됩니다.

운영 시계열 데이터에는 직선, 명시적 단위, 그리고 로컬/UTC 시간 레이블을 사용하세요. 누락된 샘플은 `{ x, y: null }`로 표현하며, 0으로 대체하거나 긴 공백 구간을 선으로 연결하지 마세요. 접근 가능한 이름(`role="img"`, `aria-label`)을 제공하고, 정확한 값이 중요한 경우에는 표 형태의 대안을 함께 제공하세요. 선택 컨트롤은 이미지 외부에 배치된 일반 키보드 조작 가능 버튼이어야 합니다. `ChartLegends`는 긴 레이블을 자동으로 줄바꿈합니다.

지원되는 `type` 값: `line`, `area`, `bar`, `pie`, `donut`, `radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`, `boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`, `treemap`. (`column` 타입은 없으므로 대신 `bar`를 사용하세요.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="ko" />

슬라이드는 (`slides` 배열 prop이 아니라) **children**으로 전달합니다.

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| Prop | 타입 | 기본값 |
| ---- | ---- | ------ |
| `children` | `ReactNode` (슬라이드) | — |
| `autoplay` | `boolean` | `false` |
| `autoplayInterval` | `number` (ms) | — |
| `pauseOnHover` | `boolean` | — |
| `loop` | `boolean` | — |
| `dots` | `boolean` | — |
| `arrows` | `boolean` | — |
| `slidesToShow` | `number` | `1` |
| `spacing` | `number` (px) | — |
| `responsive` | `CarouselBreakpoint[]` | — |

### `<Lightbox>` {#lightbox}

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="ko" />

`useLightbox`로 열림 상태와 인덱스 상태를 관리한 다음, `getLightboxProps()`를 `<Lightbox>`에 spread하세요(`Lightbox`는 `slides` 배열을 받습니다). `controller` prop은 없습니다.

```tsx
import { Lightbox, useLightbox } from '@omnitron-dev/prism';

function Gallery({ images }: { images: string[] }) {
  const lightbox = useLightbox({ totalSlides: images.length });
  const slides = images.map((src) => ({ src }));
  return (
    <>
      {images.map((src, i) => (
        <img key={src} src={src} onClick={() => lightbox.onOpen(i)} />
      ))}
      <Lightbox slides={slides} {...lightbox.getLightboxProps()} />
    </>
  );
}
```

키보드 탐색(화살표, Esc), 확대/축소 컨트롤, 썸네일, 카운터, 선택적 다운로드/공유 버튼을 지원합니다.

### 지도 지점 선택기 {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="ko" />

로컬 GeoJSON 레이어에서 지점을 선택하거나, 지도를 이동하거나, 선택을 해제할 수 있습니다. 이 예제는 패키징된 지도 워커와 자체 데이터로 실행됩니다.

### `<Image>` {#image}

<PrismExample example="image" hydrate="visible" locale="ko" />

```tsx
import { Image } from '@omnitron-dev/prism';

<Image
  src={user.avatarUrl}
  alt={user.name}
  ratio="1/1"
  fallbackSrc="/default-avatar.png"
  placeholder
/>
```

`ratio`를 통한 종횡비 컨테이너(레이아웃 시프트 방지), 오류 시 폴백(`fallbackSrc` URL 또는 `fallback` ReactNode), 기본 지연 로딩(`disableLazy`로 비활성화 가능), 선택적 로딩 `placeholder` 기능을 제공합니다. (`aspectRatio`가 아니라 `ratio`가 prop 이름입니다.)

### `<TagCloud>` {#tagcloud}

<PrismExample example="tags" hydrate="visible" locale="ko" />

```tsx
import { TagCloud } from '@omnitron-dev/prism';

<TagCloud
  tags={[
    { id: '1', name: 'react',      slug: 'react',      postCount: 142 },
    { id: '2', name: 'typescript', slug: 'typescript', postCount: 98 },
    { id: '3', name: 'rpc',        slug: 'rpc',        postCount: 31 },
  ]}
  variant="cloud"
  onTagClick={(tag) => navigate(`/search?q=${tag.slug}`)}
/>
```

각 태그는 `{ id, name, slug, postCount, … }` 형태이며, 태그 클라우드는 `postCount`에 비례하여 태그 크기를 조절합니다. `variant="list"`를 설정하면 대신 순위 목록을 렌더링합니다. `onTagClick`은 전체 태그 객체를 전달받습니다.

## 내비게이션 {#navigation}

### `<Breadcrumbs>` {#breadcrumbs}

<PrismExample example="breadcrumbs" hydrate="visible" locale="ko" />

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism';

<Breadcrumbs
  heading="Alpha"
  links={[
    { name: 'Home',     href: '/' },
    { name: 'Projects', href: '/projects' },
    { name: 'Alpha' },               // current page — no href
  ]}
/>
```

| Prop | 타입 | 기본값 | 비고 |
| ---- | ---- | ------- | ----- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | 브레드크럼 경로 목록 |
| `heading` | `string` | — | 브레드크럼 위에 표시할 페이지 제목 |
| `activeLast` | `boolean` | `false` | 마지막 항목을 클릭 가능하게 유지 |
| `backHref` | `string` | — | 제목 앞에 뒤로 가기 화살표 표시 |
| `action` | `ReactNode` | — | 오른쪽 액션 슬롯 |
| `linkComponent` | `ElementType` | — | 클라이언트 측 내비게이션을 위한 라우터 `Link` |

브레드크럼 링크를 클라이언트 측 내비게이션으로 유지하려면 `linkComponent`(예: react-router의 `Link`)를 전달하세요. 상위 항목에는 실제 이동 경로를 지정하고 현재 페이지 항목에는 `href`를 비워 두세요. 현재 페이지는 `aria-current="page"`로 안내됩니다. 이 사이트에는 하이드레이션(hydration) 전에도 활성 테마에서 두 계층 모두 읽기 쉽게 유지하는 Prism 보정이 포함되어 있습니다.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="ko" />

드롭다운 메뉴입니다. `<IconButton>` 또는 임의의 트리거와 함께 사용합니다:

`<Menu>`는 설정(config) 기반으로 동작합니다. `items`(`MenuItemDef[]`)를 전달하고 `useMenu` 훅으로 열림/앵커 상태를 제어하세요. 별도의 `<MenuItem>` / `<MenuDivider>` 자식 컴포넌트는 없습니다:

```tsx
import { Menu, useMenu } from '@omnitron-dev/prism';

function UserMenu() {
  const menu = useMenu();
  return (
    <>
      <IconButton onClick={menu.handleOpen}><MoreIcon /></IconButton>
      <Menu
        {...menu.menuProps}
        items={[
          { key: 'profile',  label: 'Profile',  icon: <ProfileIcon />,  onClick: () => navigate('/me') },
          { key: 'settings', label: 'Settings', icon: <SettingsIcon />, onClick: () => navigate('/settings') },
          { type: 'divider', key: 'd1' },
          { key: 'signout',  label: 'Sign out', icon: <LogoutIcon />,   danger: true, onClick: signOut },
        ]}
      />
    </>
  );
}
```

항목 구조: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`.
우클릭 메뉴를 위한 `<ContextMenu>` 변형도 함께 내보냅니다.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="ko" />

내비게이션 계층이 깊은 사이트를 위한 다중 열 드롭다운입니다. 설정(config) 기반으로 동작하므로 `data` 배열을 전달하면 됩니다(별도의 `<MegaMenuColumn>` 자식 컴포넌트는 없습니다). `MegaMenu`(자동)를 사용하거나 `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile` 변형을 명시적으로 사용하세요:

```tsx
import { MegaMenu } from '@omnitron-dev/prism';

<MegaMenu
  data={[
    {
      title: 'Products',
      path:  '/products',
      children: [
        { subheader: 'Backend',  items: [
          { title: 'Titan',   path: '/titan' },
          { title: 'Modules', path: '/modules' },
        ]},
        { subheader: 'Frontend', items: [
          { title: 'Prism',        path: '/prism' },
          { title: 'netron-react', path: '/netron-react' },
        ]},
      ],
    },
  ]}
/>
```

### `<NavCard>` / `<NavCardGrid>` {#navcard--navcardgrid}

<PrismExample example="nav-card" hydrate="visible" locale="ko" />

내비게이션 허브용 컴팩트 카드입니다. `<NavCard>`는 `href`가 아니라 `to` + `linkComponent`를 통해 이동하며, `icon`은 `ReactNode`입니다.
`<NavCardGrid>`는 고정된 `columns` 수가 아니라 `minTileWidth`를 기준으로 자동 줄바꿈됩니다:

```tsx
import { Link as RouterLink } from 'react-router-dom';

<NavCardGrid minTileWidth={260} gap={3}>
  <NavCard title="Apps"     to="/apps"     linkComponent={RouterLink} icon={<BoxIcon />}  description="Manage applications" />
  <NavCard title="Infra"    to="/infra"    linkComponent={RouterLink} icon={<GridIcon />} description="Containers + services" />
  <NavCard title="Settings" to="/settings" linkComponent={RouterLink} icon={<CogIcon />}  description="Per-user preferences" />
</NavCardGrid>
```

### `<NavSection>` {#navsection}

<PrismExample example="nav-section" hydrate="visible" locale="ko" />

사이드바 내비게이션 빌더입니다. `<DashboardLayout>`이 내부적으로 이 컴포넌트를 사용하며, 단독으로도 사용할 수 있습니다:

`data` prop으로 동작하며, 각 섹션은 선택적인 `subheader`와 `items` 배열을 가집니다(활성 상태는 라우터에서 자동으로 파생됩니다):

```tsx
<NavSection
  data={[
    {
      subheader: 'Main',
      items: [
        { title: 'Dashboard', path: '/', icon: 'home' },
        {
          title: 'Settings',
          path:  '/settings',
          icon:  'cog',
          children: [
            { title: 'Profile',  path: '/settings/profile' },
            { title: 'Security', path: '/settings/security' },
          ],
        },
      ],
    },
  ]}
/>
```

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini`는 명시적인 레이아웃 변형입니다.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="ko" />

라우트 전환 중에 표시되는 페이지 상단 로딩 바입니다. 라우터에서 현재 `pathname`(및 선택적으로 `search`)을 전달하면 해당 값이 변경될 때 로딩이 완료됩니다:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay`(기본값 100ms)는 빠른 전환 시 화면이 깜박이는 것을 방지합니다.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="ko" />

`<Stepper>`는 설정(config) 기반으로 동작하므로 `steps` 배열을 전달하면 됩니다(별도의 `<Step>` 컴포넌트는 없습니다):

```tsx
import { Stepper } from '@omnitron-dev/prism';

const [activeStep, setActiveStep] = useState(0);

<Stepper
  activeStep={activeStep}
  steps={[
    { label: 'Account', description: 'Email + password' },
    { label: 'Profile', description: 'Name + avatar' },
    { label: 'Plan',    description: 'Choose a tier' },
    { label: 'Confirm', description: 'Review & finish', optional: true },
  ]}
/>
```

기본값은 가로 방향이며, 세로형 사이드 스테퍼를 원하면 `orientation="vertical"`을 전달하세요. `StepperActions` + `useStepper`가 다음/이전/초기화 연결을 처리합니다.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="ko" />

별도의 `<Tab>` 컴포넌트는 없습니다. `{ value, label, content }` 형태의 `tabs` 배열을 전달하거나 `<TabPanel>` 자식을 조합하세요. `<Tabs>`는 각 패널의 `value` / `label`로 탭 스트립을 구성하고 활성 패널을 렌더링합니다. `onChange`는 새 값을 직접 전달받습니다.

```tsx
import { Tabs, TabPanel } from '@omnitron-dev/prism';

const configuredTabs = <Tabs
  defaultValue="overview"
  onChange={(value) => console.log(value)}
  tabs={[
    { value: 'overview', label: 'Overview', content: <Overview /> },
    { value: 'logs',     label: 'Logs',     content: <Logs /> },
    { value: 'metrics',  label: 'Metrics',  content: <Metrics /> },
  ]}
/>

const composedTabs = <Tabs defaultValue="overview">
  <TabPanel value="overview" label="Overview"><Overview /></TabPanel>
  <TabPanel value="logs"     label="Logs"><Logs /></TabPanel>
  <TabPanel value="metrics"  label="Metrics"><Metrics /></TabPanel>
</Tabs>
```

컴포넌트 외부에서 상태가 필요한 경우 `useTabs` 훅이 활성 값 상태를 관리해 줍니다.

비제어(uncontrolled) 탭은 활성화된 항목 중 하나를 선택합니다. 모든 항목이 비활성화되어 있으면 활성 패널이 없습니다. 읽기 전용 미리보기나 하이드레이션을 기다리는 뷰에서는 제어(controlled) `value` 및 `onChange` 상태로 선택 상태를 유지하세요. `disabled`가 입력을 막는 동안에도 선택된 콘텐츠는 계속 읽을 수 있으며, 이후 탭을 활성화하면 해당 선택이 유지됩니다.

개별적으로 닫을 수 있는 탭을 만들려면 각 항목에 `closable: true`를 설정하고 `onClose(value)`를 제공하세요. 닫기 아이콘은 해당 탭의 일부이며, 탭에 포커스가 있을 때 **Delete** 키를 누르면 닫기를 요청합니다. 닫기를 클릭해도 비활성 탭이 선택되지는 않습니다. `closeDisabled`는 선택 기능은 유지한 채 닫기만 일시 중지하며, `closeLabel`은 현지화된 접근성 이름을 제공합니다. 동일한 옵션이 `TabPanel` 자식에서도 동작합니다. 닫기는 하나의 요청이므로, 확인 및 제거 그리고 제어 모드에서의 선택 처리는 호출자가 담당합니다. 제거 후 포커스는 다음으로 사용 가능한 탭으로 이동하며, 마지막 탭을 닫은 경우에는 이전 탭으로 이동합니다. 모든 탭이 제거되면 호출자가 생성 컨트롤이나 다른 논리적인 다음 동작으로 포커스를 옮겨야 합니다. 기본 탭은 닫을 수 없는 상태로 유지됩니다.

```tsx
import { Tabs } from '@omnitron-dev/prism/components/tabs';

<Tabs
  value={activeId}
  onChange={setActiveId}
  onClose={setPendingCloseId}
  tabs={sessions.map(session => ({
    value: session.id,
    label: session.label,
    closable: true,
    closeDisabled: saving,
    closeLabel: `Close ${session.label}`,
  }))}
  variant="scrollable"
  aria-label="Sessions"
/>
```

### `<ScrollSpy>` / `<ScrollSpyProvider>` {#scrollspy--scrollspyprovider}

<PrismExample example="scroll-spy" hydrate="visible" locale="ko" />

콘텐츠를 `<ScrollSpyProvider>`로 감싸고, 추적할 각 영역을 `<ScrollSpySection id="…">`로 표시한 뒤, `useScrollSpy()` 훅에서 현재 화면에 보이는 섹션(`activeId`)을 읽어 자체 내비게이션을 구동하세요. 일체형 `<ScrollSpy items={…}>` 내비게이션 위젯은 없습니다:

```tsx
import { ScrollSpyProvider, ScrollSpySection, useScrollSpy }
  from '@omnitron-dev/prism';

function Toc() {
  const { activeId } = useScrollSpy();
  return (
    <aside>
      {['intro', 'setup', 'api'].map((id) => (
        <a key={id} href={`#${id}`} aria-current={activeId === id}>{id}</a>
      ))}
    </aside>
  );
}

<ScrollSpyProvider>
  <article>
    <ScrollSpySection id="intro">…</ScrollSpySection>
    <ScrollSpySection id="setup">…</ScrollSpySection>
    <ScrollSpySection id="api">…</ScrollSpySection>
  </article>
  <Toc />
</ScrollSpyProvider>
```

`activeId`를 통해 현재 화면에 보이는 섹션을 추적합니다. 문서 페이지에서 사용됩니다.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="ko" />

라우트가 변경될 때마다 창을 맨 위로 스크롤합니다. 라우터에서 현재 `pathname`을 전달하세요:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(이 컴포넌트는 내비게이션 시 스크롤을 초기화하며, 플로팅 "맨 위로 이동" 버튼이 아닙니다. 해당 기능은 `useBackToTop` 훅을 참고하세요.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="ko" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

네이티브 스크롤링의 크로스 브라우저 스타일링을 제공합니다. 정밀 포인터(마우스 등) 환경에서는 스크롤바 썸(thumb)이 유휴 상태일 때 투명하게 유지되다가 컨테이너에 호버하거나 내부로 키보드 포커스가 이동하면 나타납니다. 표시 여부는 스크롤포트(scrollport)의 크기를 변경하지 않습니다. 터치 입력과 강제 색상(forced-colors) 모드에서는 네이티브 컨트롤을 쉽게 찾을 수 있도록 유지합니다.

`autoHide`의 기본값은 `true`이며, 썸을 항상 표시하려면 `autoHide={false}`로 설정하세요. `hideScrollbar`는 스크롤 기능은 유지한 채 스크롤바를 명시적으로 숨깁니다. 공유 CSS 베이스라인은 중첩된 오버플로 영역에도 동일한 동작을 적용합니다.

## 입력 및 폼 {#input--form}

### `Field` (네임스페이스: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="ko" />

`Field`는 react-hook-form과 통합된 입력 컴포넌트들의 **네임스페이스**입니다. 단일 다형성 `<Field>` 요소 대신 `<Field.Text>`, `<Field.Select>`, `<Field.Number>` 등을 사용합니다. 각 필드는 `name`을 기준으로 상위 react-hook-form `FormProvider`에서 상태를 읽어옵니다.

```tsx
import { Field } from '@omnitron-dev/prism';
import { useForm, FormProvider } from 'react-hook-form';

const methods = useForm();

<FormProvider {...methods}>
  <Field.Text   name="email"    label="Email"    type="email" />
  <Field.Text   name="password" label="Password" type="password" />
  <Field.Text   name="bio"      label="Bio"      multiline rows={4} />
  <Field.Select name="role"     label="Role" options={[
    { value: 'viewer', label: 'Viewer' },
    { value: 'admin',  label: 'Admin' },
  ]} />
</FormProvider>
```

사용 가능한 멤버에는 `Field.Text`, `Field.Select`, `Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`, `Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`, `Field.Slider`, `Field.DatePicker`, `Field.TimePicker`, `Field.DateTimePicker`, `Field.Code`, `Field.Upload`, `Field.Phone`, `Field.CountrySelect`, `Field.Editor` 등이 있습니다.

각 텍스트 필드는 MUI의 `TextField` props를 확장하며 다음 props를 추가로 제공합니다.

| Prop | 타입 | 비고 |
| ---- | ---- | ---- |
| `name` | `string` | react-hook-form 필드에 매핑됩니다 (필수) |
| `rules` | `RegisterOptions` | 필드별 react-hook-form 유효성 검사 규칙 |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | MUI `TextField`에서 상속됨 |

폼을 [`<SchemaProvider>`](./forms.md)로 감싸면 Zod 스키마 메시지가 i18n을 지원하며 필드로 전달되고, `rules`는 필드별로 이를 재정의합니다.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="ko" />

작은 상태/카테고리 칩입니다(HTML 폼의 `<label>`이 아닙니다). 상태 필(pill)에는 `color` + `variant`를 사용하며, `StatusLabel`과 `BooleanLabel`이 프리셋으로 제공됩니다.

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

독립 진입점은 `@omnitron-dev/prism/components/label`입니다. Variant는 `soft`(기본값), `filled`, `outlined`, `inverted`가 있습니다. 유채색 soft 레이블은 paper 색상 단독이 아니라 테마의 paper 표면 위에 합성된 반투명 채우기 배경을 기준으로 대비를 측정합니다. 작은 텍스트에 대해 최소 4.5:1 대비를 만족하는 톤을 선택하며, 필요시 Prism의 확장 톤 스케일을 사용합니다. 이는 다크 모드에서 반전된 톤 역할을 갖는 프리셋도 함께 처리합니다. Inverted 레이블은 비교 시 흰색 표면을 사용합니다.

색상은 테마의 CSS 변수와 커스텀 접두사에 계속 바인딩됩니다. 적절한 톤이 없는 일반 MUI 팔레트나 브라우저에서만 해석 가능한 브랜드 색상은 시맨틱 텍스트 색상으로 폴백됩니다. `sx`로 표현을 재정의할 수 있으며, 표면이나 텍스트 색상을 변경할 때는 결과 대비를 확인하세요. 색상과 함께 텍스트 상태를 유지하고, 크기가 축소된 시각화 내부에서도 읽기 쉬운 텍스트 크기를 사용하세요.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="ko" />

지우기 버튼이 포함된 디바운스(debounced) 검색 입력 컴포넌트입니다.

```tsx
import { SearchInput } from '@omnitron-dev/prism/components/search-input';

<SearchInput
  value={query}
  onChange={(v) => setQuery(v)}
  debounce={300}
  placeholder="Search projects…"
  aria-label="Search projects"
/>
```

`debounce > 0`이면 사용자가 입력을 멈춘 후 해당 밀리초(ms) 뒤에 `onChange`가 호출되며(원본 문자열을 전달받음), 호출부마다 `useDebouncedValue`를 직접 연결할 필요가 없습니다. 지우기 버튼이 내장되어 있습니다. `aria-label`은 placeholder와 별도로 입력 필드의 이름을 지정하며, `clearTooltip`은 지우기 버튼의 이름을 지정합니다.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="ko" />

`<DateRangePicker>`는 `useDateRangePicker` 훅으로 제어되는 대화상자입니다. 훅의 반환값을 컴포넌트에 그대로 펼처 전달(spread)하세요(날짜는 Day.js 값입니다).

```tsx
import { DateRangePicker, useDateRangePicker }
  from '@omnitron-dev/prism';

function Filter() {
  const range = useDateRangePicker();
  return (
    <>
      <Button onClick={range.onOpen}>{range.label || 'Pick dates'}</Button>
      <DateRangePicker {...range} variant="calendar" />
    </>
  );
}
```

`variant`는 `'input'`(기본값) 또는 `'calendar'`이며, 대화상자를 현지화하려면 `translations`를 전달하세요. 인라인 2필드 폼인 `<DateRangeInput>`도 함께 export됩니다.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="ko" />

TTL, 타임아웃 등 "얼마나 오래"를 입력하기 위한 컴포넌트입니다. 값은 **초 단위** 기간입니다(`null` = 영구/무기한).

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange`는 `number | null`(초)을 전달받습니다. 단위 문자열을 현지화하려면 `labels`를 전달하세요.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="ko" />

국기와 검색 기능을 갖춘 ISO 3166 국가 드롭다운입니다. **에셋이 내장되어 있지 않으므로(asset-free)** 소비 측에서 `options` 목록(및 선택적으로 `getFlagSrc` 리졸버)을 제공해야 하며, Prism은 국가 데이터를 번들링하지 않습니다.

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

값과 변경 이벤트는 소문자 ISO 3166-1 alpha-2 코드입니다.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="ko" />

TipTap 기반 리치 텍스트 에디터와 읽기 전용 렌더러입니다. `toolbar` prop은 단순 배열이 아니라 **프리셋**(`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`) 또는 명시적인 `{ items: [...] }` 설정 객체를 받습니다.

```tsx
import { Editor } from '@omnitron-dev/prism/components/editor';
import { TipTapRenderer } from '@omnitron-dev/prism';

// Edit mode (onChange receives a string — JSON by default, or HTML
// when format="html"):
<Editor
  value={content}
  onChange={setContent}
  format="json"
  toolbar={{ items: ['bold', 'italic', 'link', 'heading', 'bulletList', 'code'] }}
/>

// Read mode (e.g., displaying a saved post):
<TipTapRenderer content={post.content} />
```

변경 사항은 에디터 트랜잭션 시 동기적으로 전달됩니다. 비용이 큰 저장 작업이나 미리보기의 디바운싱은 신뢰할 수 있는 초안 상태가 아니라 호스트 측에서 처리하세요.

저장 포맷은 TipTap의 JSON 문서로, 편집/보기 간 이식이 가능하고 전문 검색(full-text search) 인덱싱이 가능하며 원시 HTML보다 안전합니다. (렌더러 export 이름은 대문자 T가 포함된 `TipTapRenderer`입니다.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="ko" />

저장된 TipTap 문서, Markdown 또는 HTML을 표시하려면 전용 진입점을 사용하세요. 콘텐츠에 하이라이트된 코드가 포함된 경우 애플리케이션 진입점에서 스타일시트를 한 번 import하세요. 렌더러는 전달받은 콘텐츠에서 포맷을 자동으로 선택합니다.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Props: `content`, `compact`, `className`, `sx`, `markdownComponents`, `routerLinkComponent`(내부 링크를 클라이언트 사이드로 유지하려면 라우터를 인식하는 `Link`를 전달하세요).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="ko" />

`Cmd+K` 스타일의 커맨드 팔레트입니다. `triggerKey`(기본값 `'k'` + 플랫폼 메타 키)를 통해 열림 상태를 자체 관리하므로 `actions`만 전달하면 됩니다.

```tsx
import { CommandPalette }
  from '@omnitron-dev/prism';

function App() {
  return (
    <>
      <Outlet />
      <CommandPalette
        actions={[
          { id: 'new-project', title: 'New project', icon: <PlusIcon />,   onSelect: () => navigate('/projects/new') },
          { id: 'sign-out',    title: 'Sign out',    icon: <LogoutIcon />, onSelect: signOut },
        ]}
      />
    </>
  );
}
```

각 액션은 `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }` 형태입니다. `title`과 `keywords`를 기준으로 퍼지 매칭(fuzzy-match)을 수행하며, 방향키와 Enter로 이동/선택하고 Esc로 닫습니다. 제어 모드를 사용하려면 `open` / `onOpenChange`를 전달하세요.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="ko" />

관리자 테이블 상단의 필터 툴바로 `search`, `select`, `multi-select`, `date-range`, `boolean`, `number-range` 필터 타입을 지원합니다. 상태는 중앙에서 관리됩니다. `filters`(`FilterConfig[]`)를 선언하고 단일 `values` 객체를 유지하며 하나의 `onChange`로 업데이트합니다.

```tsx
import { FilterToolbar } from '@omnitron-dev/prism';

const [values, setValues] = useState({});

<FilterToolbar
  filters={[
    { key: 'status', type: 'multi-select', label: 'Status',
      options: [{ value: 'active', label: 'Active' }, { value: 'archived', label: 'Archived' }] },
    { key: 'tier', type: 'multi-select', label: 'Tier',
      options: [{ value: 'free', label: 'Free' }, { value: 'pro', label: 'Pro' }] },
    { key: 'q', type: 'search', label: 'Search' },
  ]}
  values={values}
  onChange={setValues}
  onReset={() => setValues({})}
  total={results.length}
/>
```

각 필터는 `{ key, type, label, options?, … }` 형태입니다. 이 모듈은 관리자 테이블 화면을 위한 `AdminDataTable`, `StatusChip`, `AmountCell`도 함께 export합니다. (`<AdminFilters>` export나 내장된 뷰 저장 기능은 없습니다.) 컨트롤은 사용 가능한 너비 안에서 줄바꿈됩니다. `search` 필터는 남는 공간을 채우도록 늘어나고, select 및 range 컨트롤은 오버플로되기 전에 줄어듭니다. 툴바당 디바운스된 검색 필드는 하나만 사용하세요.

날짜 범위는 `<key>From`과 `<key>To`로 저장되고, 숫자 범위는 `<key>Min`과 `<key>Max`로 저장됩니다. 날짜 범위를 업데이트하면 다른 필터 값을 유지한 채 양쪽 끝 값을 하나의 `onChange`로 함께 내보냅니다. 숫자 0을 포함한 부분 범위도 활성 상태로 간주되며 초기화할 수 있습니다. `onReset`을 사용하면 호스트가 자체 기본값을 복원할 수 있습니다.

## 레이아웃 및 유틸리티 {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="ko" />

왼쪽, 오른쪽, 위쪽, 아래쪽 측면 패널입니다.

```tsx
import { Drawer } from '@omnitron-dev/prism';

const [open, setOpen] = useState(false);

<Drawer
  open={open}
  onClose={() => setOpen(false)}
  anchor="right"
  width={480}           // px or any CSS width (for left/right anchors)
  title="Edit user"
  footer={<><Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="contained" onClick={save}>Save</Button></>}
>
  <UserForm user={user} />
</Drawer>
```

왼쪽/오른쪽 앵커에는 `width`를, 위쪽/아래쪽 앵커에는 `height`를 사용하세요(프리셋 `size` prop은 없습니다). `variant` prop으로 다음 변형을 지정할 수 있습니다.
- `temporary` (기본값) — 오버레이로 표시되며 배경 클릭 시 닫힙니다.
- `persistent` — 콘텐츠를 밀어냅니다.
- `permanent` — 항상 표시됩니다.

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="ko" />

일관된 섹션 간격(`gap`)과 선택적 `fill`을 제공하는 수직 스택 콘텐츠 래퍼입니다. 제목이나 브레드크럼 헤더는 **직접 렌더링하지 않으므로**, 상단에 `<Breadcrumbs>` + 제목을 조합하거나 레이아웃을 사용하세요. 브레드크럼에는 위의 독립 `<Breadcrumbs>` 컴포넌트를 사용합니다.

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="ko" />

페이지 목록에는 `DocSidebar`를, 현재 페이지 내 제목 탐색에는 `DocSectionNav`를 사용하세요. 새 탭에서도 열 수 있도록 각 페이지에 안정적인 ID와 `href`를 부여하고, 현재 페이지 ID를 `activeId`로 전달하세요. 하위 주제만 묶는 챕터인 경우 `children`을 제공하고 `href`는 생략하세요.

```tsx
import { DocLayout, DocSidebar, DocSectionNav }
  from '@omnitron-dev/prism';

<DocLayout
  sidebar={<DocSidebar items={navItems} />}
  sectionNav={<DocSectionNav headings={headings} />}
>
  <article>{content}</article>
</DocLayout>
```

#### 활성화 전에 현재 페이지 복원 {#sidebar-position}

정적 Lumen 레이아웃에서는 `DocSidebar`가 현재 페이지의 초기화 함수(initializer)를 자동으로 등록합니다. 커스텀 인덱스에서도 동일한 동작을 사용할 수 있습니다. 스크롤 가능한 `nav` 또는 `aside` **내부**에 루트를 배치하고, 서버와 클라이언트에서 안정적인 제목과 첫 번째 항목 ID를 사용하세요.

```tsx
import { useRef } from 'react';
import {
  useDocSidebarPrepaint, useDocSidebarScroll,
} from '@omnitron-dev/prism/components/doc-layout';

export function HandbookIndex({ activeId }: { activeId: string }) {
  const root = useRef<HTMLUListElement>(null);
  const firstItem = 'overview';
  const pages = [firstItem, 'guides', 'reference'];
  const options = {
    title: 'Handbook', firstItem, activeId, enabled: pages.includes(activeId),
  };
  const prepaint = useDocSidebarPrepaint(options);
  useDocSidebarScroll(root, options);
  return (
    <nav aria-label="Handbook" style={{ overflowY: 'auto', maxHeight: '70vh' }}>
      <ul ref={root} {...prepaint}>
        {pages.map(id => <li key={id}>
          <a href={'/handbook/' + id} aria-current={id === activeId ? 'page' : undefined}>
            {id}
          </a>
        </li>)}
      </ul>
    </nav>
  );
}
```

Lumen은 문서당 하나의 초기화 함수를 수집합니다. 이 초기화 함수는 키보드 포커스, 사이드바 내 프래그먼트 대상, 그리고 독자의 수동 스크롤을 존중합니다. 수집 렌더러가 없거나 비활성화된 경우 서버 훅은 빈 객체를 반환합니다. 스크립트가 비활성화된 상태에서도 현재 링크는 표시된 상태로 정상 작동합니다.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="ko" />

`<Accordion>`은 설정 기반(config-driven)으로 동작하므로 `items` 배열을 전달합니다(`<Accordion.Item>` 자식은 없습니다). 기본적으로 한 번에 하나만 열리며, 여러 패널을 동시에 열려면 `multiple`을 전달하세요.

```tsx
import { Accordion } from '@omnitron-dev/prism';

<Accordion
  multiple
  items={[
    { id: 'overview',     title: 'Overview',     content: 'What it does.' },
    { id: 'installation', title: 'Installation', content: 'How to install.' },
  ]}
/>
```

항목 형태: `{ id, title, subtitle?, content, icon?, disabled? }`. 편의 래퍼인 `<SimpleAccordion>`도 함께 export됩니다.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="ko" />

`animate` 모듈은 애니메이션 그라데이션 테두리를 가진 `Box`인 `AnimateBorder`와 framer-motion 기능을 지연 로드(lazy-load)하는 프로바이더인 `MotionLazy`를 export합니다(범용 `<Animate type="fade-up">` 진입 래퍼는 없습니다).

```tsx
import { AnimateBorder, MotionLazy }
  from '@omnitron-dev/prism';

// Animated gradient border around any content:
<AnimateBorder duration={8}>
  <Card>…</Card>
</AnimateBorder>

// Lazy-load framer-motion once near the app root:
<MotionLazy>
  <App />
</MotionLazy>
```

### `<SvgColor>` {#svgcolor}

<PrismExample example="svg" hydrate="visible" locale="ko" />

SVG를 인라인으로 렌더링하고 CSS 마스크를 통해 색상을 적용합니다(기본값은 `currentColor`이며, `sx`를 통해 테마 토큰 등 모든 CSS 색상을 전달할 수 있습니다).

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

색상별 사본을 따로 export하지 않고도 아이콘에 색조를 입힐 수 있습니다.

### 설정 드로어 — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="ko" />

앱 내 설정 드로어(테마 모드, 레이아웃, 색상 프리셋)입니다. 앱을 `<SettingsProvider>`로 감싸고 `<SettingsDrawer>`를 한 번 마운트한 다음 `useSettingsDrawer` 훅으로 여세요(`open`/`onClose` props를 받는 단일 `<Settings>` 컴포넌트는 없습니다).

```tsx
import { SettingsProvider, SettingsDrawer, useSettingsDrawer }
  from '@omnitron-dev/prism';

function Header() {
  const drawer = useSettingsDrawer();
  return <IconButton onClick={drawer.onOpen}><SettingsIcon /></IconButton>;
}

<SettingsProvider>
  <App />
  <SettingsDrawer />
</SettingsProvider>
```

상태는 `@omnitron-dev/prism/state`의 Prism 설정 스토어(`useSettingsStore`)가 관리하며 localStorage에 영구 저장됩니다.

### 변경 로그 — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="ko" />

변경 내역 피드를 렌더링합니다(단일 `<Changelog>` 컴포넌트는 없으며 `<ChangelogTimeline>` 안에 `<ChangelogEntry>` 자식을 조합해 사용합니다).

```tsx
import { ChangelogTimeline, ChangelogEntry }
  from '@omnitron-dev/prism';

<ChangelogTimeline>
  <ChangelogEntry version="1.4.0" date="2026-05-16">
    New dashboard — added project overview.
  </ChangelogEntry>
  <ChangelogEntry version="1.3.1" date="2026-05-10">
    Fixed logs — resolved tail buffering.
  </ChangelogEntry>
</ChangelogTimeline>
```

## 접근성 — 카탈로그 전반 {#accessibility--across-the-catalog}

모든 인터랙티브 컴포넌트는 다음을 제공합니다.

- **포커스 관리** — 모달/드로어에서 `useFocusTrap`, 닫을 때 `useReturnFocus`를 사용합니다.
- **키보드 탐색** — 메뉴, 탭, 스테퍼, 커맨드 팔레트, 라이트박스 전반에서 완전한 키보드 탐색을 지원합니다.
- **ARIA 역할** — 올바른 `role` / `aria-*` 속성을 제공합니다.
- **스크린 리더 텍스트** — 아이콘 전용 버튼과 상태 표시기에는 `<VisuallyHidden>`을 사용합니다.
- **동작 줄이기(Reduced motion)** — 애니메이션은 `prefers-reduced-motion`을 준수합니다.

버튼 / 입력 / 선택 컴포넌트는 MUI v9의 접근성 기반을 상속하므로 별도 설정 없이 WCAG 2.1 AA를 준수합니다.

## Ref (React 19) {#refs-react-19}

모든 Prism 컴포넌트는 표준 `ref` prop을 통해 기반 DOM 요소를 노출합니다. React 19는 `ref`를 props로 직접 전달하므로 중간에 거칠 **`forwardRef` 래퍼가 없으며**, 소비 측 호출부에서도 `React.forwardRef`가 필요하지 않습니다.

```tsx
import { useRef, useEffect } from 'react';
import { Card } from '@omnitron-dev/prism';

function ScrollIntoViewExample() {
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    cardRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  return <Card ref={cardRef}>…</Card>;
}
```

명령형 핸들(imperative handle)을 노출하는 컴포넌트는 props 인터페이스에 `ref?: Ref<HandleType>` 필드를 통해 핸들 타입을 연결합니다. 호출부 사용 방식은 동일하며, 소비 측에서 별도의 `useImperativeHandle` 상용구 코드를 작성할 필요가 없습니다.

## MUI v9 slot props {#mui-v9-slot-props}

슬롯을 지원하는 컴포넌트(`<TextField>`, `<Select>`, `<Autocomplete>` 등)에 대해 Prism은 MUI v9의 `slotProps` API를 다시 내보냅니다. 기존의 `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` 형태도 하위 호환성을 위해 계속 동작하지만 MUI v9 개발 모드에서는 지원 중단 경고가 출력되므로, 각 사용처를 수정할 때 `slotProps={{ input: { … } }}` 등의 형태로 마이그레이션하세요.

```tsx
// ❌ Legacy (deprecated in MUI v9)
<TextField
  InputProps={{ endAdornment: <PasswordToggle /> }}
  FormHelperTextProps={{ sx: { ml: 0 } }}
/>

// ✅ MUI v9 idiom
<TextField
  slotProps={{
    input: { endAdornment: <PasswordToggle /> },
    formHelperText: { sx: { ml: 0 } },
  }}
/>
```

Tabs(`TabIndicatorProps` → `slotProps.indicator`), Modal/Drawer/Popover(`BackdropProps` → `slotProps.backdrop`), Autocomplete(`componentsProps` → `slotProps`)에도 동일한 마이그레이션이 적용됩니다.

## 컴포넌트 가져오기 {#per-component-subpaths}

아래 컨트롤에는 컴포넌트 배럴(barrel)을 사용하세요. 지도 및 리서치 에디터와 같은 대규모 기능을 위한 전용 진입점은 [패키지 인덱스](../../reference/api-index.mdx)에 나열되어 있습니다.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## 추가 내보내기 항목 {#also-exported}

`@omnitron-dev/prism/components`에서 내보내지만 이 문서에 별도 항목이 없던 컴포넌트들입니다. 임의로 만든 예제 대신 실제 시그니처와 함께 정리했습니다 — 존재한다는 사실 자체가 누락되어 있던 항목들입니다.

### 목록 및 레이아웃 {#lists-and-layout}

| 컴포넌트 | 시그니처 | 설명 |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | `@tanstack/react-virtual` 기반의 윈도우(가상화) 목록입니다. 행이 마운트될 때 크기를 측정하므로 **가변 높이가 지원**되며 스크롤을 깨뜨리지 않고 행이 확장될 수 있습니다. `getKey`는 순서가 변경되어도 유지되어야 하므로 안정적이어야 합니다. Dialog 내부처럼 부모 요소에 높이 제한이 없는 경우 `maxHeight`를 설정하세요 |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | 각 직계 자식을 그리드 셀로 감쌉니다 |
| `ContentRoot` | styled `div` | 콘텐츠 렌더러가 렌더링하는 타이포그래피 컨테이너입니다 |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | 선택적 컴팩트 레일을 지원하는 [문서 내비게이션](#doclayout)입니다 |

### 콘텐츠 {#content}

| 컴포넌트 | 시그니처 | 설명 |
| --------- | --------- | ---------- |
| `Markdown` | `{ children, className, … }` | 콘텐츠 페이지에서 사용하는 Markdown 렌더러입니다 |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | 피커의 데이터셋을 로드하지 않고 세트에서 단일 이모지를 표시합니다 |
| `FlagIcon` | `{ code, … }` | `Field.CountrySelect`에서 사용하는 국기 아이콘입니다 |
| `ImageWithDefault` | `(props: ImageProps)` | 이미지 소스를 불러오지 못할 때 아이콘으로 폴백하는 `<Image>`입니다 |

### 피드백 및 오버레이 {#feedback-and-overlays}

| 컴포넌트 | 시그니처 | 설명 |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | 페이지 가장자리가 아닌 콘텐츠 흐름 내부에 배치하는 알림입니다. 폼 오류에 대한 정책은 [폼](./forms.md)을 참고하세요 |
| `SimpleSnackbar` | `{ … }` | 프로바이더가 없는 스낵바입니다 — 상위에 `<PrismProvider>`가 없는 화면에서 사용합니다 |
| `CustomPopover` | `{ … }` | `usePopover()`가 대상으로 하는 팝오버입니다 |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | 초과 개수가 표시되는 겹침 아바타 그룹입니다 |

### 차트 {#charts}

| 컴포넌트 | 시그니처 | 설명 |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | 차트와 별도로 사용할 수 있는 범례 행입니다 |
| `ChartLoading` | `{ sx, className, type }` | 차트 형태의 스켈레톤입니다 |

### 내비게이션 내부 구성 요소 {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal`, `NavSectionMini`가 내비게이션 API이며 앞선 섹션에서 설명했습니다. 이들을 조립하는 세부 구성 요소인 `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`, `NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader`는 프로젝트에서 네 가지 프리셋으로 다루지 못하는 내비게이션 형태를 직접 구현할 수 있도록 내보내고 있습니다. 접근성 동작은 프리셋에 내장되어 있으므로, 그러한 경우에만 이 요소들을 사용하세요.

### 기타 위치 {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker`, `MapCoverageLayer`는 별도 페이지인 [지도](./maps.md)에서 다룹니다. `Field.*` 입력 컴포넌트는 [폼](./forms.md)에 있습니다.

## 연구 문서 {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="ko" />

`@omnitron-dev/prism/components/research`는 원본을 보존하는 Markdown → 타입 지정 문서 → React 경로를 추가합니다. `@omnitron-dev/prism/components/research/styles.css`를 한 번 가져오세요. 이 모듈은 GFM, 안정적인 Unicode 제목 앵커, 주의 문구(admonition), 탭, KaTeX 및 엄격한 Mermaid 다이어그램을 지원합니다. `parseResearchMarkdown(source, documentId)`는 문서 트리, 제목 개요 및 진단 정보를 반환하며, 노드 속성은 원본 위치를 유지합니다.

```tsx
import { ResearchDocument, defineResearchWidget } from '@omnitron-dev/prism/components/research';
import '@omnitron-dev/prism/components/research/styles.css';
import { z } from 'zod';

const props = z.object({ value: z.number().finite() }).strict();
const widgets = {
  quantity: defineResearchWidget(1, input => props.parse(input),
    ({ value }) => <output aria-label="Quantity">{value}</output>),
};
<ResearchDocument source={markdown} documentId="paper-overview" widgets={widgets} contents />;
```

수식에는 `$...$` / `$$...$$`, 다이어그램에는 `mermaid` 코드 펜스, 등록된 위젯에는 `{"type":"quantity","version":1,"props":{"value":3}}`를 담은 `prism` 코드 펜스를 사용합니다. `:::note`, `:::warning`, 그리고 중첩된 `:::tab{label="..."}`가 포함된 `:::tabs`는 디렉티브 구문을 사용합니다. 커스텀 위젯은 명시적이고 버전이 지정된 prop 검증을 갖춘 일반 호스트 소유 React 컴포넌트입니다. 문서 원본은 JavaScript를 가져오거나, 컴포넌트를 등록하거나, 접근 권한을 부여할 수 없습니다. 레지스트리는 프로세스 전역 상태가 아니라 각 문서에 속합니다. `TipTapRenderer`는 `nodeRenderers`와 `inheritRegisteredNodes`도 노출합니다. 기존 전역 등록은 기본적으로 계속 지원되지만, `ResearchDocument`는 상속을 비활성화합니다.

원시 HTML과 지원되지 않는 구문은 원본 진단 정보와 함께 비활성 상태로 유지됩니다. 지원되지 않는 다이어그램 엔진은 원본을 그대로 유지하며, Pintora는 Mermaid로 해석되지 않습니다. TeX는 신뢰(trust) 모드가 비활성화되고 확장/크기 제한이 적용된 상태로 실행됩니다. Mermaid 원본은 렌더러 설정을 변경할 수 없으며, 렌더링된 SVG는 새니타이즈(sanitize)되어 격리된 SVG 이미지로 표시되므로 문서가 제어하는 CSS를 페이지에 삽입하지 않고도 레이아웃 스타일을 유지합니다. 활성 요소와 링크는 제거되며, 브라우저 이미지 경계가 스크립팅과 외부 리소스를 비활성화합니다. 테마 변경은 직렬화됩니다. 원본/AST/블록/엣지 제한은 **실행 시간이 아니라** 허용되는 입력을 제한합니다. Mermaid는 브라우저 메인 스레드에서 실행됩니다. 호스트 소유 위젯은 호스트의 접근성, 리소스, 네트워크 및 권한 정책을 독립적으로 준수해야 합니다. 이 렌더러는 표현을 제공할 뿐 증명 검사나 Noesis 시맨틱을 제공하지 않습니다. 불변 리비전 식별자, 다이제스트 검증, 인가 및 게시는 호스트가 소유합니다. 알 수 없거나 실패한 블록은 성공적으로 검증된 것처럼 가장하지 않고 원본을 보존합니다.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="ko" />

Tiptap/ProseMirror와 `ResearchDocument`와 동일한 Markdown, 수식, 다이어그램 및 위젯 계약을 사용하는 블록 지향 과학 문서 편집기입니다.

```tsx
import { useRef, useState } from 'react';
import {
  ResearchEditor, type ResearchEditorHandle,
} from '@omnitron-dev/prism/components/research-editor';
import '@omnitron-dev/prism/components/research-editor/styles.css';

function PaperEditor({ edition, source, save }) {
  const editor = useRef<ResearchEditorHandle>(null);
  const [dirty, setDirty] = useState(false);
  return <>
    <ResearchEditor key={edition} ref={editor} initialSource={source}
      maxSourceLength={20000}
      onChange={snapshot => setDirty(snapshot.getSource() !== source)} />
    <button disabled={!dirty} onClick={() => save(editor.current!.getSnapshot().getSource())}>
      Save edition
    </button>
  </>;
}
```

`initialSource`는 의도적으로 초기값일 뿐이며, 매 키 입력마다 제어되는(controlled) 문자열이 아닙니다. 다른 에디션을 불러오거나 충돌을 명시적으로 조정할 때는 React `key`를 교체하세요. `onChange`는 동기적 불변 `ResearchSnapshot`(`format`, `blocks`, `getSource()`)을 전달받으므로, 저장 작업이 디바운스된 업데이트를 기다리지 않습니다. 내부 ProseMirror JSON이 아니라 반환된 Markdown을 저장하세요. 리비전, 인가, 저장 요청, 충돌 및 협업은 호스트가 소유합니다.

| Prop | 용도 |
| ---- | ------- |
| `initialSource` | 초기 Markdown입니다. 변경되지 않은 블록에는 원본 소스가 유지됩니다. |
| `onChange` | 트랜잭션 스냅샷입니다. 애플리케이션 전체가 다시 렌더링되는 것을 방지하려면 최신 스냅샷을 ref에 유지하세요. |
| `ref` | `getSnapshot()`과 `focus()`를 제공합니다. |
| `readOnly` | 컨트롤과 편집 가능한 영역을 모두 잠급니다. |
| `maxSourceLength` | UTF-16 코드 단위 기준의 소스 길이 제한으로, 연구 파서의 전역 제한에 의해 상한이 정해집니다. |
| `labels`, `previewLabels` | 편집기 컨트롤과 공유 과학 미리보기 레이블입니다. |
| `widgets` | 명시적이고 범위가 지정된 `ResearchWidgets` 레지스트리입니다. |
| `insertions` | 호스트가 제공하는 추가 `{ id, label, source, keywords? }` 블록 레시피입니다. |
| `blockControls` | 하나의 컨텍스트 블록 거터(gutter)를 표시합니다(기본값 `true`). 숨겨진 상태에서도 키보드 명령은 사용할 수 있습니다. |
| `className`, `sx` | 테마와 호환되는 표현 커스터마이징입니다. |

빈 문단에서 `/`를 입력하면 삽입 팔레트가 열립니다. 제목, 목록, 작업 목록, 코드, 인라인 수식 및 일반 GFM 표는 편집 가능한 구조를 갖습니다. 블록 수식, 다이어그램, 등록된 위젯 및 지원되지 않는 구문은 과학 미리보기와 소스 대화 상자가 포함된 원자적(atomic) 블록으로 원본을 보존합니다. 컨텍스트 거터는 호버하거나 선택한 블록에서 삽입 기능과 블록 메뉴를 제공합니다. 그립을 드래그하여 순서를 변경할 수 있으며, 터치 기기에서는 메뉴를 사용하세요. Ctrl/Command + Alt + Up/Down을 사용하면 포인터 없이 현재 블록을 이동할 수 있습니다. 세 가지 경로 모두 식별자 기반 ProseMirror 트랜잭션을 공유하고, 오래된(stale) 식별자를 거부하며, 이동된 문단 내부의 커서를 유지합니다. 각 개별 블록 작업은 인접한 타이핑과 분리된 독립적인 실행 취소 단계가 됩니다. `blockMenu`와 `dragBlock` 레이블은 현지화할 수 있습니다. 문서 전체에 단 하나의 거터만 마운트되며, 과학 콘텐츠가 두 번째 편집 가능한 DOM 트리로 복사되지 않습니다. 전체 문서 및 블록 소스 편집은 명시적인 작업입니다. `readOnly`로 전환하면 열려 있는 편집 대화 상자가 닫히고 트랜잭션 명령이 잠깁니다. 지원되지 않는 표 병합(span)과 허용 범위를 초과하는 작업은 조용히 평탄화되거나 잘리지 않고 거부됩니다.

건드리지 않은 블록은 원본 줄 바꿈과 구문을 그대로 유지합니다. 편집된 지원 블록은 Markdown 이스케이핑을 적용하여 직렬화됩니다. 이는 모든 편집 후에 **정확한 바이트 보존을 보장한다는 주장이 아닙니다**. HTML 클립보드 전송은 일반 Markdown을 정규화할 수 있습니다. 수식 원자, 불투명한 과학 소스 및 지원되는 서식은 유지됩니다. 참조 스타일 링크, 정렬된 표 및 알 수 없는 구문은 파괴적으로 근사 변환되지 않고 소스 블록으로 남습니다. 세션 블록 ID는 안정적인 게시 또는 인용 ID가 아니므로, 애플리케이션 모델에 불변 에디션 식별자와 소스 로케이터를 보관하세요.

과학 미리보기는 뷰포트 근처에서 활성화됩니다. React는 각 트랜잭션마다 부모 문서를 다시 렌더링하지 않으며, 변경되지 않은 블록 직렬화는 불변 ProseMirror 노드를 기준으로 캐시됩니다. 직렬화와 구조적 검증에는 여전히 문서 크기에 비례하는 비용이 들며, React 노드 뷰에도 비용이 발생합니다. 브라우저 입력 지연 시간은 파싱이나 직렬화와 별도로 측정해야 하며, 상수 시간 편집이나 임의의 문서 크기를 보장하지는 않습니다.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="ko" />

타입이 지정된 지식 관계를 위한 구성 가능한 React Flow 표면(surface)입니다. 데이터 모델은 React Flow 노드 좌표와 독립적입니다. 관계는 순서가 있고 이름이 지정된 입력 및 출력 발생(occurrence)을 갖는 일급(first-class) 노드이며, 서로 무관한 쌍별 엣지로 평탄화되지 않습니다.

```tsx
import { KnowledgeGraph } from '@omnitron-dev/prism/components/knowledge-graph';
import '@omnitron-dev/prism/components/knowledge-graph/styles.css';

const knowledge = {
  entities: [
    { id: 'premise-a', kind: 'assumption', label: 'A' },
    { id: 'premise-b', kind: 'assumption', label: 'B' },
    { id: 'claim', kind: 'claim', label: 'C' },
  ],
  relations: [{
    id: 'derivation', kind: 'candidate derivation', label: 'Joint premises',
    inputs: [{ entity: 'premise-a', role: 'first' }, { entity: 'premise-b', role: 'second' }],
    outputs: [{ entity: 'claim', role: 'conclusion' }],
  }],
};
<KnowledgeGraph data={knowledge} visibleBudget={300}
  onSelect={selection => inspect(selection)}
  renderDetails={selection => <ObjectDetails selection={selection} />} />;
```

이 컴포넌트는 해당 관계를 인증하지 않습니다. 그것이 인용, 가설, 도출 또는 다른 관계를 나타내는지는 호스트가 결정합니다. 서로 다른 역할로 반복 참여하는 엔티티도 보존되며 순환이 허용됩니다. 입력 검증은 중복 식별자와 댕글링(dangling) 참조를 거부합니다. 엔티티 ID와 관계 ID는 독립적인 네임스페이스를 가집니다.

| Prop | 용도 |
| ---- | ------- |
| `data` | 엔티티와 관계가 포함된 `KnowledgeGraphData`입니다. |
| `visibleBudget` | 표시 가능한 최대 엔티티 + 관계 노드 수입니다(기본값 300). |
| `labels` | 현지화된 컨트롤, 안내 문구 및 진단 정보입니다. |
| `onSelect` | 선택 해제를 포함한 엔티티 또는 관계 선택 콜백입니다. |
| `layout` | `KnowledgeProjection`에 대해 호스트가 제공한 좌표입니다. |
| `onLayoutChange` | 드래그 후의 시각적 좌표입니다. 시맨틱 그래프 변형이 아닙니다. |
| `renderDetails` | 선택된 객체를 위한 호스트 인스펙터입니다. |
| `height` | 맵 높이입니다(기본값 560px). |
| `edgeLabelGap` | 측정된 역할 레이블과 노드 사이의 최소 캔버스 공간 간격입니다(기본값 8). |
| `edgeLabelMaxWidth` | 줄 바꿈 전 최대 레이블 너비(캔버스 단위)입니다(기본값 240). |
| `className`, `sx` | 스타일링 및 테마 통합입니다. |

검색 가능한 인덱스와 맵은 선택 상태를 공유합니다. 확장 컨트롤은 선택과 레이아웃을 유지한 채 접근 가능한 전체 화면 작업 공간을 엽니다. Escape 키로 닫을 수 있습니다. 키보드로 접근 가능한 인덱스 컨트롤과 목록 뷰는 공간 탐색에 대한 대안을 제공합니다. 제한된 근방(neighbourhood)은 모든 끝점과 함께일 때만 관계를 수용합니다. UI는 생략된 관계를 명시적으로 보고합니다. 대규모 그래프는 사용자가 근방을 선택할 수 있는 인덱스로 시작하며, 해당 뷰에 엣지가 없다고 해서 관계 자체가 없는 것은 아닙니다. 인가된 데이터만 전달하세요. 이 프레젠테이션 예산은 접근 제어, 저장소 제한 또는 서버 측 페이지네이션의 대체 수단이 아닙니다. 기본 그리드는 결정론적 시작 레이아웃일 뿐 인과적 순서를 나타내지 않습니다. 좌표를 제공할 때는 `entityNodeId`와 `relationNodeId`를 사용하세요.

역할 레이블은 하나의 측정된 배치 레이어를 공유합니다. 순서가 지정된 모든 발생은 반복 참여자를 포함하여 전체 텍스트와 식별자를 유지합니다. Prism은 렌더링된 레이블 상자를 측정하고 긴 역할을 줄 바꿈하며, 다른 레이블 및 노드와 겹치지 않도록 상자를 배치합니다. 이동된 레이블에는 자체 경로 중점을 가리키는 점선 지시선이 표시됩니다. 배치는 측정된 기하 구조에 대해 결정론적으로 동작하며, 전역적으로 최소화된 레이아웃을 보장하거나 위치를 통해 시맨틱 우선순위를 인코딩하지는 않습니다.

경로, 텍스트, 글꼴 또는 노드 크기가 변경되면 컴포넌트가 배치를 다시 계산합니다. 이동(pan)과 확대/축소(zoom)는 동일한 월드 기하 구조를 변환합니다. 맞춤(fit) 컨트롤은 노드 경계 밖의 레이블까지 포함하며, 이후의 편집에서도 사용자의 뷰포트를 유지합니다. 수용된 모든 엣지는 뷰포트 컬링으로 인해 역할이 조용히 버려지거나 배치가 변경되지 않도록 마운트된 상태를 유지합니다. `visibleBudget`은 여전히 수용되는 결합(incidence) 투영 수를 제한합니다. 선을 선택하면 해당 관계와 순서가 지정된 전체 포트 목록을 검사할 수 있으며, 검색 가능한 인덱스는 키보드 대안으로 유지됩니다.

### 엔진 선택과 적용 범위 {#engine-choices-and-scope}

과학 문서 편집기는 기존 Tiptap/ProseMirror 스택을 확장하여 호환되지 않는 두 번째 문서 모델을 만들지 않습니다. BlockNote는 ProseMirror 기반의 완성형 블록 경험을 제공하고, Lexical은 또 다른 편집기 상태 및 플러그인 시스템을 제공하며, Slate/Plate, Milkdown, Editor.js, Quill은 서로 다른 통합 계약을 제공합니다. 이 워크로드에서 어떤 것도 자동으로 더 빠르지는 않습니다. 선택한 경로는 Prism의 호스트 소유 MUI 디자인, Markdown 보존 및 과학 렌더링을 하나의 계약 아래에 유지합니다. Tiptap의 [성능 가이드](https://tiptap.dev/docs/guides/performance)가 트랜잭션 구독과 격리된 React 렌더링 설계에 참고되었습니다.

검사 가능한 대화형 관계 다이어그램에는 React Flow가 사용됩니다. React Flow의 [성능 가이드](https://reactflow.dev/learn/advanced-use/performance)가 안정적인 노드 컴포넌트, 메모이제이션된 투영 및 제한된 뷰 설계의 기반이 되었습니다. 실제 규모를 측정한 후에는 집계 개요를 위해 Cytoscape 또는 Sigma와 같은 Canvas나 WebGL 렌더러를 호스트 수준에서 선택할 수도 있습니다. 현재 컴포넌트는 무제한 수백만 노드 캔버스나 시맨틱 추론 엔진이 아닙니다. 두 컴포넌트 모두 애플리케이션이 소유한 레이블, 데이터, 정책 및 확장 레지스트리를 지원하며, 어느 쪽도 특정 도메인 백엔드를 요구하지 않습니다.

Prism 연구 편집기는 오픈 소스 Tiptap/ProseMirror 코어 위에 독립적으로 구현된 인터페이스입니다. 유료 Tiptap Notion 템플릿을 포함하지 않습니다. 블록 상호작용 스타일은 저장 형식이나 증명 모델이 아닙니다. 실시간 협업, 지속성 있는 블록 식별자, 오프라인 초안, Noesis 시맨틱 명령 및 증명 검사는 명시적인 호스트 프로토콜이 필요하며 블록 컨트롤에 의해 암묵적으로 제공되지 않습니다. 브라우저 인수 테스트 스위트는 실제 드래그, 키보드 이동, 좁은 다크 레이아웃, 접근성 및 정확한 직렬화 소스 스냅샷을 다룹니다. 별도의 2000블록 타이핑 샘플은 beforeinput에서 애니메이션 프레임까지의 타이밍을 기록하지만, 이는 로컬 진단 측정치일 뿐 필드 INP나 가장 빠른 편집기라는 주장이 아닙니다.

## 선택적 컴포넌트 임포트 {#opt-in-component-imports}

Console은 전용 패키지 엔트리 포인트를 통해 컴포넌트를 임포트합니다. 각 엔트리에는 배포된 빌드에 JavaScript와 타입 선언이 모두 포함되어 있어, 애플리케이션이 지도나 리치 텍스트 에디터를 로드하지 않고도 내비게이션, 피드백, 데이터 테이블을 사용할 수 있습니다.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

다음 컴포넌트 그룹은 개별적으로 임포트할 수 있습니다.

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`.

`PrismProvider`와 코어 훅에는 `@omnitron-dev/prism/core`를, 레이아웃 구성에는 `@omnitron-dev/prism/layouts`를, 스토어에는 `@omnitron-dev/prism/state`를, 가드에는 `@omnitron-dev/prism/auth`를 사용하세요. 지도와 에디터는 기존의 명시적 하위 경로를 유지하며, 이를 필요로 하는 라우트에서만 로드할 수 있습니다. 루트 배럴(root barrel)도 계속 호환되지만, 선택적 임포트를 사용하면 컨슈머가 의존성 그래프를 더 세밀하게 제어할 수 있습니다.

## 관련 문서 {#see-also}

- [블록](./blocks.md) — 컴포넌트로 구성된 전체 페이지 컴포지트
- [레이아웃](./layouts.md) — 셸 컴포넌트
- [폼](./forms.md) — `<Field>` + 스키마 기반 폼
- [훅 카탈로그](./hooks-catalog.md) — 25개 이상의 React 훅
- [테마](./theme.md) — 색상, 타이포그래피, 다크 모드
