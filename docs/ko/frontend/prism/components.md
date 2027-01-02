---
sidebar_position: 2
id: "ko/frontend/prism/components"
slug: "/ko/docs/frontend/prism/components"
title: "컴포넌트 카탈로그"
description: "Prism 위젯별 상세 레퍼런스입니다."
locale: "ko"
canonicalId: "frontend/prism/components"
canonicalSha256: "5b82015ce77cad4e"
---

# 컴포넌트 카탈로그 {#components-catalog}

작업을 선택하고 예제를 사용해 본 뒤 **Source code**를 열어 TypeScript 코드를 확인해 보세요.
이 레퍼런스는 JavaScript가 비활성화된 상태에서도 사용할 수 있습니다.

| 작업 | 이동 |
| --- | --- |
| 오류를 설명하거나 진행 상태 표시 | [상태 및 피드백](#status--feedback) |
| 작성 중인 초안을 잃지 않고 새로고침 제안 | [업데이트 알림](#update-notices) |
| 레코드 표시 | [데이터 표시](#data-display) |
| 화면 간 이동 | [내비게이션](#navigation) |
| 입력 수집 | [폼](#input--form) |
| 페이지 배치 | [레이아웃 유틸리티](#layout--utility) 또는 [페이지 레이아웃](./layouts.md) |
| 문서 워크스페이스 구성 | [문서 레이아웃](#doclayout) 또는 [리서치 워크스페이스](./research.md) |

전체 화면 섹션을 구성하려면 [블록](./blocks.md)을 사용하세요.
컴포넌트를 통합하기 전에 [임포트](#per-component-subpaths)와 [키보드 동작](#accessibility--across-the-catalog)을 확인하세요.

## 상태 및 피드백 {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

이 샘플은 유효한 상태로 시작합니다. **Show validation error**를 선택하여
`FormAlert`를 확인해 보세요. 표시되는 메시지는 이 예제에 속합니다.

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

| Prop | 타입 | 기본값 | 비고 |
| ---- | ---- | ------- | ----- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | 아이콘과 색상을 결정합니다 |
| `title` | `ReactNode` | — | 굵게 표시되는 첫 줄입니다 |
| `onClose` | `() => void` | — | 닫기 콜백입니다(`closable={true}`일 때만 닫기 버튼을 렌더링합니다) |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | 시각적 강조 정도입니다 |
| `icon` | `ReactNode \| false` | (자동 파생) | 아이콘 재정의(또는 `false`로 숨김) |
| `closable` | `boolean` | `false` | 닫기 버튼을 표시합니다(`onClose`가 버튼을 렌더링하려면 필수입니다) |

**`<FormAlert>`** 는 **인라인** 폼 오류를 표시하기 위한 표준 영역입니다.
토스트/스낵바는 일시적인 백그라운드 이벤트 전용으로 사용합니다. 기본값은 `severity="error"`이며,
메시지는 **children**으로 전달합니다(`error` prop은 없습니다). `autoScroll`이 활성화되면
`prefers-reduced-motion: reduce`를 존중하여(`'smooth'` 대신 `behavior: 'instant'` 사용) 동작합니다.
`react-hook-form`과 함께 다음과 같이 조합해 사용할 수 있습니다.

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

새 빌드가 도착해도 에디터의 마운트 상태를 유지하세요. 애플리케이션당 하나의 모니터를 생성하고
라우터 위에 알림을 렌더링합니다. 리더(reader)는 애플리케이션에 속합니다.
이 예제에서는 서버가 `/build.json`에 `{ "version": "…" }`를 게시하고
HTML에 일치하는 `<meta name="build">`가 포함되어 있습니다.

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

위의 리더는 빌드 ID만 비교합니다. 점검(maintenance)을 위해서는
보류(hold)를 명시적으로 승인하거나 종료하는 신뢰할 수 있는 상태 엔드포인트를 사용하세요.
차단 응답을 활성화하기 전에 각 상태를 어떻게 표시할지 결정해야 합니다.

| 스냅샷 | 사용자에게 표시되는 내용 | 변경 시점 |
| --- | --- | --- |
| `current` | 알림 없음 | 첫 번째 읽기 전의 초기 서버 스냅샷이기도 합니다. |
| `scheduled` | 비차단 안내 메시지 | 선택적인 에포크 밀리초 단위의 `checkAt`으로 추가 읽기를 요청합니다. 이 시점에 도달해도 보류를 시작할 수 없습니다. |
| `holding` | 필수 `title`이 포함된 모달 | 검증된 상태이거나 인증된 점검 거부 응답 후 `updates.hold(data)`를 호출한 경우입니다. |
| `unconfirmed` | 차단 알림이 열린 상태로 유지됨 | 보류 중에 읽기가 실패하거나 연결이 끊어진 경우입니다. `updates.refresh()`를 제공하세요. |
| `available` / `load-error` | 직접 제공한 액션이 포함된 비차단 알림 | 다른 빌드이거나 Vite 프리로드 오류인 경우입니다. 리소스 오류만으로는 업데이트를 증명할 수 없습니다. |

`useUpdateMonitor`는 컴포넌트와 함께 옵저버를 시작하고 해제합니다.
기본 폴링 간격은 일반 상태에서 60초, 차단 상태에서 5초입니다.
읽기 요청은 5초 후 타임아웃됩니다. 숨겨진 탭이나 오프라인 탭은 폴링을 중지하고
복귀 시 다시 확인합니다. 읽기 실패만으로는 보류가 해제되지 않습니다. 모달 뒤의
폼은 마운트된 상태로 유지하세요. Escape 키와 배경 클릭으로 모달을 닫을 수 없습니다.
모니터는 탭을 새로고침하거나 사용자 작업을 재시도하지 않습니다.
React나 MUI를 불러오지 않고 초기 부트스트랩 모듈이나 서버 중립 코드에서 모니터를 초기화하려면
`@omnitron-dev/prism/update-monitor`에서 `createUpdateMonitor`(및 해당 타입인
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)를 임포트하세요.
이 경로는 `useUpdateMonitor`와 `UpdateNotice`를 UI 엔트리에 유지한 채
`@omnitron-dev/prism/components/alert`와 완전히 동일한 팩토리를 내보냅니다.
[Console이 실패한 라우트를 처리하는 방법](../../omnitron/console.md#publishing-console-updates)도 참고하세요.

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert`는 Console과 협업 리서치 워크스페이스에서 사용하는
키보드 접근이 가능한 알림 대화상자인 `<NotificationCenter>`도 내보냅니다.
대화상자를 열어도 항목이 자동으로 읽음 처리되지는 않으며,
호스트가 권한 확인과 페이지네이션이 적용된 `items: NotificationCenterItem[]`,
`unreadCount`, `unreadOnly` 필터 상태, `onOpenItem`, `onMarkRead` 및
선택적 `onMarkAllRead` 콜백을 제공합니다.

```tsx
import { NotificationCenter, type NotificationCenterItem } from '@omnitron-dev/prism/components/alert';

export function InboxDialog({ open, onClose, items }: {
  open: boolean;
  onClose: () => void;
  items: NotificationCenterItem[];
}) {
  return (
    <NotificationCenter
      open={open}
      onOpenChange={(next) => { if (!next) onClose(); }}
      unreadCount={items.filter((i) => !i.read).length}
      unreadOnly={false}
      onUnreadOnlyChange={() => {}}
      items={items}
      onOpenItem={() => {}}
      onMarkRead={() => {}}
    />
  );
}
```

### `<Snackbar>` {#snackbar}

<PrismExample example="snackbar" hydrate="visible" locale="ko" />

일시적인 전역 알림입니다. `<PrismProvider>`는 스낵바 호스트를 자동으로 마운트하지 **않습니다**.
`useSnackbar()`를 호출하기 전에 앱을
(`<@omnitron-dev/prism/components/snackbar>` 또는 `@omnitron-dev/prism`에서 가져온)
`<SnackbarProvider>`로 감싸세요.

```tsx
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { Button } from '@omnitron-dev/prism/ui';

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

export function CopyPanel({ text }: { text: string }) {
  return (
    <SnackbarProvider defaultDuration={4_000}>
      <CopyButton text={text} />
    </SnackbarProvider>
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

`useSnackbar()`는 `success` / `error` / `warning` / `info` / `close` 단축 메서드도 제공합니다.
`<SnackbarProvider>`에서 `defaultDuration`, `defaultPosition`, `sx`를 설정하세요.
(`maxSnackbars`는 호환성을 위해 props 타입에 선언되어 있지만 런타임에서는 무시됩니다.
한 번에 최대 하나의 스낵바만 렌더링되며, 각 `show()` 호출은 현재 스낵바를 대체합니다.)

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="ko" />

`<ConfirmDialog>`는 제어(controlled) 컴포넌트이므로 `open` / `onClose` / `onConfirm`을 전달해야 합니다
(`useConfirmDialog` 훅은 제공되지 않습니다).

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

`onConfirm`은 비동기 함수일 수 있으며, 처리되는 동안 스피너를 표시하려면 `loading`을 전달하세요.
내부적으로 `<ConfirmDialog>`는 동기식 `acting` ref로 `onConfirm`과 `onClose`를 모두 보호하여
React가 disabled 상태를 커밋하기 전에 발생하는 빠른 더블 클릭이나 재진입 콜백을 무시합니다.
또한 `DialogActions`에서 `Enter` 키를 길게 누를 때 발생하는 반복 이벤트(`event.repeat`)를 억제하고,
`open && loading` 상태로 인해 포커스된 액션 버튼이 비활성화되거나 **Confirm** 버튼에 포커스가 있는 상태에서
`disabled`가 확인 동작을 취소할 때(**Cancel**에 포커스가 있었다면 **Cancel**의 포커스를 유지함)
`useLayoutEffect`에서 포커스를 `[role="dialog"]`로 이동시킵니다.
이를 통해 포커스가 `document.body`로 빠지지 않고(즉시 거부되거나 검토 도중 권한이 변경되더라도
대화상자 내부에 `Escape` 키가 유지됨) 안전하게 동작합니다.
`<DeleteDialog>` 프리셋도 함께 내보내집니다. `<ConfirmDialog>`나 `<DeleteDialog>`에
`mobileSheet`(기본값 `false`)를 전달하거나, `@omnitron-dev/prism/components/confirm-dialog`에서 내보낸
`mobileDialogSheetSx` 헬퍼를 커스텀 MUI `<Dialog scroll="paper" sx={mobileDialogSheetSx}>`에 적용하면
`sm` 미만 화면에서 데스크톱, `fullScreen`, `scroll="body"` 동작은 그대로 유지한 채
바텀 시트(최대 `90dvh`, safe-area 및 `env(keyboard-inset-height)` 인식, 스크롤 가능한 콘텐츠 및 줄바꿈되는 액션 버튼)로 렌더링됩니다.

근거 자료를 스크롤하는 동안 제목과 결정 버튼이 계속 표시되어야 하는 긴 운영 검토 화면을 위해
`@omnitron-dev/prism/components/confirm-dialog`는 `<ReviewDialog>`도 내보냅니다.

```tsx
import { ReviewDialog } from '@omnitron-dev/prism/components/confirm-dialog';
import { Button } from '@omnitron-dev/prism/ui';

export function StopReview({ open, onClose, onConfirm }: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <ReviewDialog
      open={open}
      title="Review stop plan"
      onClose={onClose}
      actions={<Button variant="contained" onClick={onConfirm}>Confirm</Button>}
    >
      <p>Inspect retained containers and digest before approving.</p>
    </ReviewDialog>
  );
}
```

검토를 안전하게 닫을 수 없는 상태라면 `onClose`를 생략하세요. 닫힌 후에는
`useOverlayFocusReturn`을 통해 트리거 요소로 포커스가 복원됩니다.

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

Prism 테마가 통합된 표준 MUI 툴팁입니다. 프래그먼트가 아닌 단일 자식 요소를 감싸야 합니다.

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="ko" />

전체 뷰포트 로딩 바입니다. 일반적으로 Suspense 폴백으로 사용합니다.

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

포털을 통해 렌더링하려면 `portal`을 전달하고, 진행률 표시기를 재정의하려면
`slots.progress` / `slotProps.progress`를 사용하세요.
브랜드가 적용된 전체 화면용 `SplashScreen`과 인라인용 `Spinner`도 함께 내보내집니다.

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="ko" />

데이터를 불러오는 동안 표시하는 애니메이션 플레이스홀더입니다.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>`은 MUI의 Skeleton(`variant`: `text` / `circular` / `rectangular`)을 감쌉니다.
복합 플레이스홀더가 필요하면 전용으로 내보내지는 `<CardSkeleton>`과 `<TableSkeleton>`을 사용하세요.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="ko" />

비어 있는 상태를 친절하게 안내하는 카드입니다. 비어 있을 수 있는 모든 목록에 사용하세요.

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

`illustration`과 `icon`은 모두 `ReactNode`를 받습니다(이름으로 지정하는 기본 내장 일러스트레이션은 없습니다).
`icon`은 원형 색상 래퍼 내부에 렌더링되고, `illustration`은 전달된 그대로 렌더링됩니다.
`SearchEmptyContent`와 `LoadingEmptyContent` 프리셋 변형도 제공됩니다.

### `<ErrorBoundary>` {#errorboundary}

<PrismExample example="error-boundary" hydrate="visible" locale="ko" />

`fallback`은 단일 `FallbackProps` 객체(`{ error, errorInfo, parsedStack, resetErrorBoundary }`)를 전달받습니다.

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

동기 렌더링 오류를 포착합니다. 비동기 오류나 이벤트 핸들러 오류는 포착하지 않으며,
이러한 오류는 전역 window 오류 핸들러로 전달됩니다.
`fallback`을 생략하면 내장 오류 화면(개발 모드 스택 상세 정보 포함)이 사용됩니다.

라우트 경계는 outlet 주변에 배치하고, 영구적인 에디터는 그 바깥에 두세요.
새로운 `resetKeys` 값으로 인해 실패가 발생하면 경계는 폴백을 한 번 표시합니다.
이후 키 값이 변경되면 이미 표시된 폴백이 초기화됩니다.
이를 통해 동일한 업데이트 도중 실패한 라우트를 반복 재시도하는 것을 방지합니다.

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

선형(linear) 및 원형(circular) 변형과 확정적(determinate) 및 불확정적(indeterminate) 모드를 지원합니다.
(단일 `<Progress>` 내보내기는 없으므로 구체적인 컴포넌트를 선택해 사용하세요.)

`CountdownRing`은 지속 시간(duration)이 아니라 **마감 시각(deadline)**(`Date` 또는 ISO 문자열)을 기준으로
카운트다운합니다. 따라서 지속 시간 타이머가 놓치기 쉬운 리마운트나 백그라운드 탭 전환 상황에서도 정확하게 동작합니다.
`totalMs`는 채워진 비율을 계산하기 위한 분모로만 사용되며, 생략하면 링이 가득 찬 상태에서 시작합니다.
남은 시간이 `warningThresholdMs` 미만이면 `warningColor`로, 마감 시각이 지나면 `expiredColor`로 전환됩니다.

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

`StatCard`는 필수 속성인 `label`과 `value`를 비롯해 `change`(방향 표시와 함께 렌더링되는 백분율), `icon`, `color`, `subtitle`, `loading`을 받습니다. `Omit<CardProps, 'children'>`를 확장하므로 `Card`에서 상속받은 `title`도 유효한 prop이지만, 이는 통계 값이 아니라 *카드 헤더*를 위한 것입니다. `title`과 `total`을 전달한 타일은 헤더 아래에 빈 통계 영역이 렌더링되므로, 잘못된 prop 쌍을 전달해도 겉보기에는 깨진 것처럼 보이지 않을 수 있습니다. 좁은 컨테이너에서 `StatCard`는 인라인 컨테이너 쿼리(`containerType: 'inline-size'`, `icon`이 제공된 경우 `containIntrinsicInlineSize: '12rem'`)를 사용합니다. 텍스트 열은 깔끔하게 줄바꿈되며(`minWidth: 0`, `overflowWrap: 'anywhere'`), 로딩 스켈레톤은 `maxWidth: '100%'`로 제한되고, 장식용 `icon` 래퍼(`aria-hidden="true"`)는 `10rem` 미만에서 자동으로 숨겨집니다.

| Prop | 타입 | 기본값 | 설명 |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | 시각적 강조 스타일 |
| `title` | `ReactNode` | — | 카드 헤더 제목 |
| `subheader` | `ReactNode` | — | 카드 헤더 부제목 |
| `headerAction` | `ReactNode` | — | 헤더 우측 상단 슬롯 |
| `actions` | `ReactNode` | — | 푸터 액션 행 |
| `disablePadding` | `boolean` | `false` | 콘텐츠 패딩 제거 |

`Card`는 MUI의 `Card`를 확장하므로 MUI prop(`onClick`, `elevation`, `sx` 등)이 그대로 전달됩니다. `CardSection`과 `StatCard`도 함께 내보내집니다. 카드는 일반적으로 `<Grid>` 안에 배치하며, `<Card>` 자체는 레이아웃을 처리하지 않습니다.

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

| Prop | 타입 | 기본값 | 설명 |
| ---- | ---- | ------- | ----- |
| `src` | `string` | — | 이미지 URL; 없을 경우 이니셜로 대체 |
| `name` | `string` | — | 이니셜 및 alt 텍스트 생성에 사용 |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | 상태 표시 점(dot) |
| `badge` | `ReactNode` | — | 모서리 배지(예: 개수) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

대체 표시(fallback)는 **결정적(deterministic)**입니다. 동일한 이름에는 항상 같은 색상과 이니셜이 생성되므로 프로필 사진이 없어도 사용자를 시각적으로 구분할 수 있습니다.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="ko" />

`<Badge>`는 MUI Badge를 래핑한 컴포넌트입니다(`badgeContent` / `variant="dot"` 사용). 개수 오버레이에는 `count` / `max`를 지원하는 `<CountBadge>` 헬퍼가 더 편리하며, `<StatusDot>`은 독립적인 상태 점(dot)을 렌더링합니다.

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

`max`는 표시 값의 상한을 정해 `+` 접미사(`99+`)를 붙이며, `variant="dot"`은 숫자 없이 색상 점만 표시합니다.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="ko" />

저수준 테이블 컴포넌트입니다. 대부분의 애플리케이션 테이블에는 필터링, 정렬, 페이지네이션, 행 액션이 추가된 [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) 또는 `components/admin-filters`에서 다시 내보내는 `<AdminDataTable>`을 사용하는 것이 좋습니다.

`<Table>`은 설정 기반(config-driven)으로 동작하므로 `<TableRow>` / `<TableCell>`을 조합하는 MUI 방식이 아니라 `columns`와 `data`를 전달합니다.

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

Prism 0.4.13부터는 각 레코드를 식별하는 열에 `rowHeader: true`를 설정할 수 있습니다. 해당 열의 셀은 네이티브 행 헤더가 되어 스크린 리더가 다른 열의 수치를 읽는 동안에도 레코드를 식별할 수 있습니다. 이 컴포넌트는 `selectable`, `sortable`, `paginated`, `rowGroup`(`{ key, label, header, collapsed? }` — 현재 페이지의 그룹마다 레이블이 지정된 `<tbody>`를 하나씩 렌더링하며, 선택할 수 없는 `data-group-header` 행은 `TableViewport` 방향키 탐색에서 건너뛰고 페이지네이션 개수 계산에서도 제외하되 행 콜백의 원래 페이지 인덱스는 유지함), `loading` prop도 지원합니다(`TableProps` 참고). `Table`과 `AdminDataTable` 모두 현지화 가능한 `scrollLabel`이 포함된 경계가 지정되고 키보드 포커스가 가능한 `TableViewport`를 사용합니다. 페이지네이션은 스크롤 영역 밖에 위치하며 컨테이너 너비에 맞게 조정됩니다(`onRowsPerPageChange`가 생략되면 페이지당 행 수 선택기를 숨기고, 활성 페이지 크기의 중복을 제거하며, 다시 열 때 페이지네이션 메뉴의 로빙(roving) 포커스를 초기화함). `maxHeight`는 표시되는 행 높이를 제한합니다. 고정 헤더 셀은 불투명한 테마 표면을 사용합니다. `onRowClick`이 지정된 행은 행 자체에 포커스가 있을 때 반복되지 않는 `Enter`와 `Space` 키 입력을 허용하며(길게 눌렀을 때의 `event.repeat`은 무시), 중첩된 대화형 컨트롤(`[role="combobox"]` 및 `[role="option"]` 포함)에서 발생한 키보드 이벤트는 원래 동작을 그대로 유지합니다.

열의 가독성을 확보하려면 `TableColumn.minWidth` 또는 테이블의 `sx`를 사용하세요. `AdminDataTable`은 테이블 전체에 `minWidth`를, 개별 열에 `ColumnDef.minWidth`를 받습니다. 직접 조합하는 MUI 테이블에서도 동일한 뷰포트를 바로 재사용할 수 있습니다.

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

페이지네이션은 `TableViewport` 밖에 배치하세요. `TableViewport`는 스크롤 영역만 제공할 뿐 행 데이터, 정렬 또는 별도의 페이지네이션 구현을 제공하지 않습니다.

스크린 리더 사용자와 시각 사용자 모두에게 시각적 마커와 함께 정확한 수치를 전달해야 하는 공유 범위 기반 수치 비교를 위해, `@omnitron-dev/prism/components/table`(`@omnitron-dev/prism/components` 및 루트에서도 다시 내보냄)은 `ComparisonScale`(`ComparisonScaleProps` 및 `ComparisonScaleRow` 포함)을 내보냅니다.

```tsx
import {
  ComparisonScale,
  type ComparisonScaleProps,
  type ComparisonScaleRow,
} from '@omnitron-dev/prism/components/table';

const rows: readonly ComparisonScaleRow[] = [
  { id: 'p50', label: 'Median', value: 42, shape: 'circle' },
  { id: 'p95', label: 'p95', value: 118, shape: 'diamond' },
  { id: 'p99', label: 'p99', value: null, shape: 'triangle' },
];

const scaleProps: ComparisonScaleProps = {
  caption: 'Request latency by percentile',
  min: 0,
  max: 150,
  unit: 'ms',
  rows,
  formatValue: (v) => `${v} ms`,
  missingLabel: 'N/A',
};

<ComparisonScale {...scaleProps} />;
```

`ComparisonScale`은 행 헤더, 장식용 SVG 도트 플롯 트랙(`aria-hidden="true"`), 그리고 `<bdi>` 값이 포함된 네이티브 `<table>`을 렌더링합니다. 각 행은 서로 구분되는 네 가지 마커 모양(`'circle' | 'square' | 'diamond' | 'triangle'`) 중 하나를 사용하며, `0`은 범위의 시작 위치에 렌더링되고 `null`은 마커 없이 `missingLabel`(기본값 `'—'`)을 렌더링합니다. 잘못된 범위 경계, 중복 ID, 지원되지 않는 모양 또는 범위를 벗어난 값이 전달되면 `RangeError`를 발생시킵니다.

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table`(`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components`, `@omnitron-dev/prism`에서도 다시 내보냄)은 `TableViewport` 기반으로 구축된 서버 페이지네이션·정렬·선택 지원 관리용 테이블을 제공합니다. 읽기 상태를 명시적으로 분리하여 쿼리나 권한이 변경될 때 이전 행 데이터나 성급한 합계 정보가 노출되지 않도록 합니다.

| 상태 | Props | 렌더링 동작 |
| --- | --- | --- |
| 첫 번째 읽기 또는 범위(scope) 변경 | `loading={true}` (`refreshing`보다 우선함) | 테이블에 `aria-busy="true"`를 설정하고, 사용 중인 테이블 밖에 `role="status"` 레이블(`loadingLabel`, 기본값 `'Loading data…'`)을 렌더링하며, `aria-hidden` 스켈레톤 행을 표시하고, 이전 행, `loadError`, `renderExpanded`, `bulkActions`, `TablePagination`을 숨깁니다(성급한 `0–0 of 0` 합계 표시 방지). |
| 동일한 권한의 페이지 새로고침 | 확정된 `data`와 함께 `refreshing={true}` (`loading={false}`) | `aria-busy="true"`를 설정하고 테이블 밖에 `refreshingLabel`(기본값 `'Refreshing data…'`, 좁은 뷰포트에서 깔끔하게 줄바꿈됨)을 알리며, 현재 행과 범위를 읽기 전용으로 계속 표시합니다. 또한 정렬, 선택, `TableViewport` 키보드 탐색 및 페이지네이션을 비활성화하고(`<TablePagination key={busy ? 'pending' : 'ready'}>`를 통해 열려 있는 포털 기반 페이지당 행 수 메뉴를 즉시 닫음), `bulkActions`와 부분 `loadError`를 숨기며, `<tbody>`에 `inert`를 설정합니다. 확장된 상세 행은 평면 형제 `<TableRow key="detail:...">` 요소로 렌더링하여(행을 확장, 축소 또는 정렬할 때 기본 행을 다시 마운트하지 않고 포커스된 컨트롤과 저장되지 않은 편집 내용을 유지), 키가 지정된 행·확장된 키 상세 행(`rowKey` 또는 `row.id != null` / `data-keyed`, 대화형 행은 `tabIndex={-1}` 유지)·비활성화된 헤더 컨트롤(`<StyledTableHead>`) 또는 사라지는 일괄 작업 버튼의 키보드 포커스를 `TableViewport`(`[role="region"]`)로 임시 이동시키고(일괄 작업에서 열린 포털 다이얼로그의 포커스 복원은 그대로 유지), 정상적인 새로고침 완료 후 해당 DOM 노드로 포커스를 복원합니다(페이지네이션/정렬 변경, 사용자 상호작용 또는 행이 사라진 경우 복원 취소). 아울러 셀이나 확장 행 내부의 **React 포털**에서 발생하는 포인터, 클릭, 변경, 제출 및 키보드 활성화 이벤트를 차단합니다(`Tab`과 `Escape`는 포커스 이동과 닫기를 위해 활성 상태 유지). |
| 사용 가능한 행이 없는 상태의 새로고침 | `data={[]}`와 함께 `refreshing={true}` | `refreshingLabel` 상태와 `aria-hidden` 스켈레톤만 렌더링하고, `emptyMessage`, `loadError`, 페이지네이션 및 `Previous page`를 숨깁니다. |
| 확정된 빈 쿼리 결과 | `data={[]}`, `total={0}`, `!loading && !refreshing`, `loadError` 없음 | `<EmptyIcon />`과 `emptyMessage`(`role="status"`)를 렌더링하며, 페이지네이션 범위 없이 비대화형 일반 정렬 헤더를 표시합니다. |
| 비어 있는 이후 페이지 | `data={[]}`, `total > 0`, `!loading && !refreshing`, `loadError` 없음 | `paginationLabels.emptyPage`(기본값 `'No rows on this page'`)를 알리고, `page > 0`인 경우 오해의 소지가 있는 범위 표시 없이 포커스 가능한 `Previous page` 버튼(`paginationLabels.previousPage`)을 렌더링합니다. |
| 읽기 실패 | 비어 있지 않은 `loadError`, `!loading && !refreshing` | `data={[]}`인 경우: `loadErrorLabels.empty`(`'Could not load this data'`)와 오류 상세 정보를 표시하고 `emptyMessage` 및 페이지네이션을 숨기며 `page > 0`일 때 `Previous page`를 활성 상태로 유지합니다. `data.length > 0`인 경우: 기존 행 위에 경고 배너(`loadErrorLabels.partial`, `'Some of this data could not be loaded'`)를 렌더링합니다. |

`AdminDataTable`은 이전 페이지에 대한 내부 캐시를 유지하지 않습니다. 로딩, 새로고침, 빈 상태 및 오류 상태 전반에 걸쳐 지속되는 `TableViewport` 스크롤 영역(페이지네이션 제외)을 참조하려면 `viewportRef`(`Ref<HTMLDivElement>`)를 전달하세요. 예를 들어 상세 드로어가 열려 있는 동안 이를 연 행이 테이블에서 사라질 때 오버레이의 `fallbackFocusRef`로 사용할 수 있습니다. 가로 스크롤이 가능한 `TableViewport` 내부에서 요소 박스나 포커스 링이 양쪽 가로 가장자리에 잘리는 `:focus-visible` 컨트롤(`button`, `a[href]`, `[role="button"]`)은 페이지를 스크롤하거나 포커스를 다시 이동시키지 않고 가로 방향으로만 화면 안에 들어오도록 스크롤됩니다(LTR 및 RTL 모두에서 `behavior: 'instant'` 적용, 프로그래밍 방식의 새로고침 포커스 복원 중에는 건너뜀). 일괄 작업 도구 모음은 선택된 개수 요소에 `marginInlineEnd: 'auto'`를, 일괄 작업 바 및 페이지네이션 컨트롤에 `scrollMarginBlock: '6px'`를 사용한 flex 줄바꿈을 적용하여 `320px` 너비와 200% 텍스트 크기에서도 LTR 및 RTL 환경 모두에서 포커스 링이 잘리지 않고 일괄 작업 버튼이 깔끔하게 줄바꿈됩니다. 또한 선택 해제, 모든 행 삭제 또는 새로고침으로 일괄 작업 버튼이 제거될 때 포커스가 다른 곳으로 이동하지 않았다면 `TableViewport`로 포커스를 되돌립니다. 페이지네이션 컨트롤은 `onPageSizeChange`가 생략되면 페이지 크기 선택기를 숨기고, 활성 `pageSize`의 중복을 제거하며, 다시 열 때 메뉴 포커스를 초기화하고, 읽기 작업이 끼어들면 열려 있는 페이지 크기 메뉴를 닫습니다. 아울러 `busy`/`loading` 상태 동안 키보드로 시작된 페이지네이션 포커스를 `TableViewport`로 임시 이동시켰다가 요청한 페이지가 도착하면 일치하는 페이지네이션 버튼으로 포커스를 복원합니다(이후 페이지가 비어 있게 되면 빈 페이지의 **Previous page** 버튼으로 복원). `refreshing`은 인증된 사용자, 권한, 워크스페이스, 필터, 정렬 및 페이지가 모두 변경되지 않은 경우에만 **한정하여** 사용하세요. 이 중 하나라도 변경되면 이전 `data`, `total`, `selectedKeys`, 열려 있는 행 메뉴 및 `loadError`를 비우고 `loading={true}`를 설정한 뒤, 대체된 이전 요청에서 뒤늦게 도착한 응답은 폐기해야 합니다.

```tsx
import { useState } from 'react';
import {
  AdminDataTable,
  type ColumnDef,
} from '@omnitron-dev/prism/components/admin-filters/admin-data-table';

interface OrderRow {
  id: string;
  number: string;
  status: string;
}

const columns: ColumnDef<OrderRow>[] = [
  { key: 'number', header: 'Order', sortable: true, render: (row) => row.number },
  { key: 'status', header: 'Status', render: (row) => row.status },
];

export function OrdersTable({
  rows,
  total,
  page,
  isScopeChange,
  isSameQueryRefresh,
  loadError,
  onPageChange,
}: {
  rows: OrderRow[];
  total: number;
  page: number;
  isScopeChange: boolean;
  isSameQueryRefresh: boolean;
  loadError: string | null;
  onPageChange: (nextPage: number) => void;
}) {
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(() => new Set());

  const handlePageChange = (nextPage: number) => {
    setSelectedKeys(new Set());
    onPageChange(nextPage);
  };

  return (
    <AdminDataTable<OrderRow>
      columns={columns}
      data={rows}
      total={total}
      page={page}
      pageSize={25}
      onPageChange={handlePageChange}
      rowKey={(row) => row.id}
      loading={isScopeChange}
      refreshing={isSameQueryRefresh}
      loadingLabel="Loading orders…"
      refreshingLabel="Refreshing orders…"
      emptyMessage="No orders found"
      loadError={loadError}
      loadErrorLabels={{
        empty: 'Could not load orders',
        partial: 'Some orders could not be loaded',
      }}
      paginationLabels={{
        emptyPage: 'No orders on this page',
        previousPage: 'Previous page',
      }}
      selectable
      selectedKeys={selectedKeys}
      onSelectionChange={setSelectedKeys}
    />
  );
}
```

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

`useChart`는 사용자 정의 재정의(override) 값을 Prism 테마 기반 기본값(색상, 눈금선, 툴팁, 글꼴)에 병합합니다. 원시 ApexCharts 옵션을 직접 전달하기보다는 항상 이 훅을 사용하세요. 테마의 일관성을 유지할 수 있습니다.

독립형 `components/chart` 엔트리는 차트를 애플리케이션의 메인 컴포넌트 배럴(barrel)에서 분리합니다. 플로팅 라이브러리는 지연 로드(lazy load)됩니다. 숫자형 높이를 지정하면 로딩 중에도 차트 영역의 공간을 미리 확보하며, 래퍼는 flex/grid 작업 영역 내부에서 크기가 축소될 수 있습니다. 툴팁과 범례는 사용자 지정 CSS 변수 접두사를 포함해 현재 활성화된 테마를 상속받습니다. `prefers-reduced-motion`이 설정된 경우 호출자가 애니메이션을 활성화하더라도 비활성화됩니다.

운영 시계열(time series) 차트에는 직선, 명시적 단위, 그리고 로컬/UTC 시간 레이블을 사용하세요. `ChartSeries`는 `Array<number | null>`, `number[][]`, `Array<{ x: string | number; y: number | null }>`, 그리고 `Array<{ x: string | number; y: [number, number] | null }>`(`rangeBar` 및 `rangeArea` 구간용이며, 최상위 `number[]`는 파이/도넛 차트를 위해 숫자 배열로 유지됨)를 허용합니다. 누락된 샘플에는 `null`(`y: null`)을 사용하며, 0으로 대체하거나 긴 공백 구간을 선으로 연결하지 마세요. 정확한 수치가 중요한 경우 접근 가능한 이름(`role="img"`, `aria-label`)과 표 형태의 대체 수단을 제공하세요. 선택 컨트롤은 이미지 외부에 키보드로 조작 가능한 일반 버튼으로 배치해야 합니다. `ChartLegends`는 긴 레이블을 자동으로 줄바꿈합니다.

지원되는 `type` 값: `line`, `area`, `bar`, `pie`, `donut`, `radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`, `boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`, `treemap` (`column` 타입은 없으므로 대신 `bar`를 사용하세요).

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="ko" />

슬라이드는 (`slides` 배열 prop이 아니라) **children**으로 전달합니다:

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| Prop | 타입 | 기본값 |
| ---- | ---- | ------- |
| `children` | `ReactNode` (슬라이드) | — |
| `autoplay` | `boolean` | `false` |
| `autoplayInterval` | `number` (ms) | `4000` |
| `pauseOnHover` | `boolean` | `true` |
| `loop` | `boolean` | `false` |
| `dots` | `boolean` | `false` |
| `arrows` | `boolean` | `true` |
| `slidesToShow` | `number` | `1` |
| `spacing` | `number` (px) | `0` |
| `responsive` | `CarouselBreakpoint[]` | — |

### `<Lightbox>` {#lightbox}

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="ko" />

`useLightbox`로 열림/인덱스 상태를 제어한 다음, `getLightboxProps()`를 `<Lightbox>`(`slides` 배열을 받음)에 스프레드하세요. `controller` prop은 없습니다:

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

키보드 탐색(방향키, Esc), 확대/축소 컨트롤, 썸네일, 카운터, 선택적 다운로드/공유 버튼을 제공합니다.

### 지도 지점 선택기 {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="ko" />

로컬 GeoJSON 레이어에서 지점을 선택하거나, 지도를 이동(pan)하거나, 선택을 해제할 수 있습니다. 이 예제는 패키징된 지도 워커와 자체 데이터로 실행됩니다.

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

추가 기능: `ratio`를 통한 종횡비(aspect-ratio) 컨테이너(레이아웃 이동 없음), 오류 시 폴백(`fallbackSrc` URL 또는 `fallback` ReactNode), `overlay`(`ReactNode | ((loaded: boolean) => ReactNode)`, `fallback`이 표시되거나 `src`/`srcSet`이 비어 있을 때도 렌더링됨), 기본 지연 로딩(`disableLazy`로 비활성화 가능), 그리고 선택적 로딩 `placeholder`를 제공합니다(`aspectRatio`가 아니라 `ratio`가 prop 이름입니다). 소스 속성(`src`, `srcSet`, `sizes`, `crossOrigin`, `referrerPolicy`)이 업데이트되면 내부 렌더 세대가 증가하여 기본 `<img>` 요소를 동기적으로 다시 마운트하고 이전 요청의 오래된 `onLoad`/`onError` 콜백을 무시하므로, 빠른 `A → B → A` 전환 시 이전 픽셀이 깜빡이는 현상을 방지합니다.

대화형 아바타나 배너 업로드/변경 영역을 구현하려면 `@omnitron-dev/prism/components/image`에서 (`Image` 및 `ImageWithDefault`와 함께) `<ImageAction>`을 가져와 사용하세요:

```tsx
import { ImageAction } from '@omnitron-dev/prism/components/image';

<ImageAction
  variant="avatar" // 'avatar' | 'banner'
  src={user.avatarUrl}
  alt={user.name}
  label="Change avatar"
  onClick={openAvatarPicker}
/>
```

`ImageAction`은 중앙에 배치된 `CameraIcon`과 함께 `<Image>`를 접근 가능한 단일 `ButtonBase`로 감쌉니다(`dimEmpty`, `open`, `dragging`, `disabled`, `fallback`, `aria-controls`/`aria-describedby`/`aria-haspopup` 지원). 제거 동작은 내부에 대화형 요소를 중첩하지 말고 형제 버튼으로 분리해 배치하세요.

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

각 태그는 `{ id, name, slug, postCount, … }` 형태이며, 태그 클라우드는 `postCount`에 비례하여 태그 크기를 조절합니다. `variant="list"`를 지정하면 순위 목록 형태로 렌더링됩니다. `onTagClick`은 전체 태그 객체를 인자로 받습니다.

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
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | 이동 경로 목록 |
| `heading` | `string` | — | 이동 경로 위에 표시되는 페이지 제목 |
| `activeLast` | `boolean` | `false` | 마지막 항목을 클릭 가능한 상태로 유지 |
| `backHref` | `string` | — | 제목 앞에 뒤로 가기 화살표 표시 |
| `action` | `ReactNode` | — | 오른쪽 액션 슬롯 |
| `linkComponent` | `ElementType` | — | 클라이언트 측 내비게이션을 위한 라우터 `Link` |

이동 경로 링크를 클라이언트 측 내비게이션으로 유지하려면 `linkComponent`(예: react-router의 `Link`)를 전달하세요. 상위 항목에는 실제 이동 대상을 지정하고 현재 페이지 항목에는 `href`를 비워 두세요. 현재 페이지는 `aria-current="page"`로 안내됩니다. 뒤로 가기, 이동 경로, 접힌 오버플로 링크는 최소 `24 × 24` px의 대화형 타깃 크기를 보장합니다. 이 사이트에는 하이드레이션(hydration) 전에도 활성 테마에서 두 계층 모두 가독성을 유지하도록 하는 Prism 보정이 포함되어 있습니다.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="ko" />

드롭다운 메뉴입니다. `<IconButton>`이나 다른 트리거 요소와 함께 사용합니다:

`<Menu>`는 설정 기반으로 동작합니다. `items`(`MenuItemDef[]`)를 전달하고 `useMenu` 훅으로 열림/앵커 상태를 제어하세요. `<MenuItem>`이나 `<MenuDivider>` 같은 자식 컴포넌트는 존재하지 않습니다:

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

항목 구조: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`. 우클릭 메뉴를 위한 `<ContextMenu>` 변형도 함께 내보냅니다.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="ko" />

내비게이션 계층이 깊은 사이트를 위한 다단 드롭다운입니다. 설정 기반으로 동작하므로 `data` 배열을 전달하면 됩니다(`<MegaMenuColumn>` 자식 컴포넌트는 없습니다). `MegaMenu`(자동)를 사용하거나 `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile` 변형을 명시적으로 사용할 수 있습니다:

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

내비게이션 허브를 위한 컴팩트한 카드 컴포넌트입니다. `<NavCard>`는 (`href`가 아니라) `to` + `linkComponent`를 통해 이동하며, `icon`은 `ReactNode`입니다. `<NavCardGrid>`는 (고정된 `columns` 개수가 아니라) `minTileWidth`를 기준으로 자동 줄바꿈됩니다:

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

사이드바 내비게이션 빌더입니다. `<DashboardLayout>`이 내부적으로 사용하며, 독립적으로도 사용할 수 있습니다:

`data` prop으로 구동되며, 각 섹션이 선택적 `subheader`와 `items` 배열을 갖는 섹션 배열을 전달합니다(활성 상태는 라우터에서 자동으로 계산됩니다):

```tsx
import { MenuIcon, FilterIcon } from '@omnitron-dev/prism/icons';

<NavSection
  data={[
    {
      subheader: 'Main',
      items: [
        { title: 'Dashboard', path: '/', icon: <MenuIcon /> },
        {
          title: 'Settings',
          path:  '/settings',
          icon:  <FilterIcon />,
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

React 아이콘 엘리먼트를 직접 전달하거나, `render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}` 맵과 함께 문자열 아이콘 키를 전달하세요(`render.navIcon`이 없으면 문자열 키는 일반 텍스트 그대로 렌더링됩니다).

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini`는 명시적 레이아웃 변형입니다.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="ko" />

페이지 상단 로딩 바입니다. 라우트 전환 중에 표시되며, 라우터에서 현재 `pathname`(및 선택적으로 `search`)을 전달하면 해당 값이 변경될 때 완료됩니다:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay`(기본값 100ms)는 빠른 전환 시 화면이 깜빡이는 현상을 방지합니다.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="ko" />

`<Stepper>`는 설정 기반으로 동작합니다. `steps` 배열을 전달하세요(별도의 `<Step>` 컴포넌트는 없습니다):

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

기본값은 가로 방향이며, 측면 스테퍼가 필요하면 `orientation="vertical"`을 전달하세요. `StepperActions`와 `useStepper`가 다음/이전/초기화 연결을 처리합니다.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="ko" />

별도의 `<Tab>` 컴포넌트는 없습니다. `{ value, label, content }` 형태의 `tabs` 배열을 전달하거나 `<TabPanel>` 자식을 조합하면 됩니다. `<Tabs>`는 각 패널의 `value` / `label`을 바탕으로 탭 목록을 구성하고 활성화된 패널을 렌더링합니다. `onChange`는 새 값을 직접 인자로 받습니다.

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

컴포넌트 외부에서 활성 값 상태를 관리해야 할 때는 `useTabs` 훅을 사용할 수 있습니다. Prism의 `MuiTab` 테마 재정의는 `:focus-visible` / `.Mui-focusVisible`에 안쪽 여백이 있는 키보드 포커스 윤곽선(`outlineOffset: -4`)을 적용하므로, 스크롤 가능한 탭 영역(`.MuiTabs-scroller`)의 양쪽 가장자리에서도 클릭 영역을 변경하지 않고 포커스 링이 잘리지 않게 유지됩니다.

비제어(uncontrolled) 탭은 활성화된 항목을 자동으로 선택합니다. 모든 항목이 비활성화되어 있으면 활성 패널이 없습니다. 제어(controlled) 탭에서 `value`가 누락되었거나 비활성화된 항목을 가리키는 경우에도 모든 인라인 패널이 비활성 상태로 유지됩니다. 읽기 전용 미리보기나 하이드레이션을 기다리는 뷰에서는 선택 상태를 제어 `value` 및 `onChange` 상태에 유지하면서 비활성화된 탭 스트립 외부(또는 외부 `panelId`를 통해)에 초기 콘텐츠를 렌더링하세요. 이후 탭을 활성화하면 해당 선택이 즉시 활성화됩니다. `content`를 생략할 때 탭을 외부 패널에 연결하려면 `TabItem`에 `panelId`를 전달하고, `compactBelow`(`Breakpoint | number`)를 설정해 `ResizeObserver`로 (`action`을 제외한) 탭 스트립의 flex 슬롯 너비를 측정하여 임곗값 미만일 때 `NativeSelect`로 전환하세요. 모드 전환 시 포커스가 자연스럽게 이전되고, `onChange`를 발생시키지 않으면서 선택 상태가 유지되며, 패널 역할이 `role="region"`으로 전환됩니다(닫기 가능한 탭은 모든 너비에서 탭 형태를 유지합니다).

개별적으로 닫을 수 있는 탭을 만들려면 각 항목에 `closable: true`를 설정하고 `onClose(value)`를 전달하세요. 닫기 아이콘은 해당 탭의 일부로 포함되며, 탭에 포커스가 있을 때 **Delete** 키를 누르면 닫기를 요청합니다. 닫기 버튼을 클릭해도 비활성 탭이 선택되지는 않습니다. `closeDisabled`는 선택은 가능하게 둔 채 닫기 기능만 일시 중지하며, `closeLabel`은 현지화된 접근성 이름을 제공합니다. 동일한 옵션은 `TabPanel` 자식에도 적용됩니다. 닫기 동작은 하나의 요청이며, 확인 및 제거, 그리고 제어 모드에서의 선택 변경은 호출자가 담당합니다. 탭이 제거된 후에는 사용 가능한 다음 탭으로, 마지막 탭을 닫은 경우에는 이전 탭으로 포커스가 이동합니다(단, 포커스가 닫히는 탭이나 `document.body`에 남아 있던 경우에만 해당). 포커스를 다른 곳으로 옮기거나 지연된 닫기를 취소하면 대기 중이던 탭 포커스 복원이 취소되므로 이후의 제거 작업이 포커스를 가로채지 않습니다. 모든 탭이 제거되면 호출자는 새 탭 생성 컨트롤이나 논리적인 다음 작업 요소로 포커스를 이동해야 합니다. 기본 탭은 닫기 불가 상태를 유지합니다.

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

콘텐츠를 `<ScrollSpyProvider>`로 감싸고, 추적할 각 영역을 `<ScrollSpySection id="…">`로 표시한 뒤, `useScrollSpy()` 훅에서 현재 화면에 보이는 섹션(`activeId`)을 읽어 원하는 내비게이션을 구성하세요. 올인원 `<ScrollSpy items={…}>` 내비게이션 위젯은 제공하지 않습니다:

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

(이 컴포넌트는 내비게이션 시 스크롤을 초기화하는 용도이며, 화면에 떠 있는 "맨 위로 이동" 버튼이 아닙니다. 해당 기능은 `useBackToTop` 훅을 참고하세요.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="ko" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

네이티브 스크롤링의 크로스 브라우저 스타일링을 제공합니다. 정밀 포인터(마우스 등) 환경에서는 유휴 상태에서 스크롤 썸(thumb)이 투명하게 유지되다가 컨테이너에 호버하거나 내부로 키보드 포커스가 이동하면 나타납니다. 표시 여부가 변해도 스크롤포트(scrollport)의 크기는 달라지지 않습니다. 터치 입력 및 강제 색상(forced-colors) 모드에서는 네이티브 컨트롤이 계속 표시되어 쉽게 찾을 수 있습니다.

`autoHide`의 기본값은 `true`이며, 썸을 항상 표시하려면 `autoHide={false}`로 설정하세요. `hideScrollbar`는 스크롤 기능을 유지하면서 스크롤바를 명시적으로 숨깁니다. 공유 CSS 베이스라인을 통해 중첩된 오버플로 영역에도 동일한 동작이 적용됩니다.

## 입력 및 폼 {#input--form}

### `Field` (네임스페이스: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="ko" />

`Field`는 react-hook-form과 통합된 입력 컴포넌트 **네임스페이스**입니다. 단일 다형성 `<Field>` 엘리먼트가 아니라 `<Field.Text>`, `<Field.Select>`, `<Field.Number>` 등을 사용합니다. 각 필드는 `name`을 통해 상위 react-hook-form `FormProvider`에서 값을 읽어옵니다.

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

사용 가능한 멤버에는 `Field.Text`, `Field.Select`, `Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`, `Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`, `Field.Slider`, `Field.DatePicker`, `Field.TimePicker`, `Field.DateTimePicker`, `Field.Code`, `Field.Upload`, `Field.Phone`, `Field.CountrySelect`, `Field.Editor` 등이 포함됩니다.

각 텍스트 필드는 MUI의 `TextField` prop과 더불어 다음을 확장합니다.

| Prop | 타입 | 참고 |
| ---- | ---- | ---- |
| `name` | `string` | react-hook-form 필드에 매핑됩니다(필수) |
| `rules` | `RegisterOptions` | 필드별 react-hook-form 유효성 검사 규칙 |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | MUI `TextField`에서 상속됩니다 |

폼을 [`<SchemaProvider>`](./forms.md)로 감싸면 Zod 스키마 메시지가 i18n을 인식하여 필드로 전달되며, `rules`는 필드별로 이를 재정의합니다.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="ko" />

작은 상태/카테고리 칩입니다(HTML 폼 `<label>`이 아님). 상태 알약(pill)에는 `color` + `variant`를 사용하세요. `StatusLabel`과 `BooleanLabel`이 프리셋으로 제공됩니다.

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

분리된 진입점은 `@omnitron-dev/prism/components/label`입니다. 변형(variant)은 `soft`(기본값), `filled`, `outlined`, `inverted`입니다. 색상이 지정된 `soft` 레이블은 페이퍼 색상 단독이 아니라 테마의 페이퍼 표면 위에 합성된 반투명 채우기(fill)를 기준으로 대비를 측정합니다. 작은 텍스트에 대해 최소 4.5:1 대비를 갖는 톤을 선택하며, 필요 시 Prism의 확장 톤 스케일을 사용합니다. 이는 다크 모드에서 반전된 톤 역할을 갖는 프리셋도 처리합니다. `inverted` 레이블은 비교 시 흰색 표면을 사용합니다.

색상은 테마의 CSS 변수 및 커스텀 접두사에 계속 바인딩됩니다. 적합한 톤이 없는 일반 MUI 팔레트나 브라우저에서만 해석 가능한 브랜드 색상은 시맨틱 텍스트 색상으로 폴백됩니다. `sx`로 표현을 재정의할 수 있으며, 표면이나 텍스트 색상을 변경할 때는 결과 대비를 확인하세요. 색상과 함께 텍스트 상태를 유지하고, 크기가 조절된 시각화 내부에서는 읽기 쉬운 텍스트 크기를 사용하세요.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="ko" />

지우기 버튼이 포함된 디바운스(debounced) 검색 입력입니다.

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

`debounce > 0`이면 사용자가 입력을 멈춘 후 해당 밀리초만큼 지나 `onChange`가 호출되며(원시 문자열을 전달받음), 호출 지점마다 `useDebounce`를 연결할 필요가 없습니다. 지우기 버튼이 내장되어 있습니다. `aria-label`은 플레이스홀더와 독립적으로 입력창의 이름을 지정하며, `clearTooltip`은 지우기 버튼의 이름을 지정합니다.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="ko" />

`<DateRangePicker>`는 `useDateRangePicker` 훅으로 제어되는 대화상자입니다. 훅의 반환값을 전개하여 전달하세요(날짜는 Day.js 값입니다).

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

`variant`는 `'input'`(기본값) 또는 `'calendar'`입니다. 대화상자를 로컬라이즈하려면 `translations`를 전달하세요(대화상자를 처음 열 때 온디맨드로 로드되는 `@mui/x-date-pickers` 번들을 위한 `loading`, `loadError`, `retry` 포함 — 로딩 중에도 Escape와 Cancel은 활성 상태로 유지되고, Apply는 필드가 로드되어 검증될 때까지 대기하며, 로드 실패 시 Retry 컨트롤이 포함된 `role="alert"` 배너를 표시합니다). `<DateRangeInput>`(두 개의 필드로 구성된 인라인 폼으로, Enter 또는 Space 키로 대화상자를 열고 로딩 중에도 외부 `startDate`/`endDate` 업데이트를 동기화함)도 함께 내보냅니다.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="ko" />

TTL, 타임아웃 같은 "기간" 입력용 컴포넌트입니다. 값은 **초 단위** 기간입니다(`null` = 영구/무기한).

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
  onValidityChange={setDurationValid}
/>
```

`onChange`는 `number | null`(초 단위)을 전달받습니다. 커스텀 수량은 `1..9999` 범위의 정수(`/^\d+$/`)여야 하며, 빈 값, 0, 음수, 소수, 지수 표기 또는 범위를 벗어난 초안은 `onChange`를 발생시키지 않고 유효하지 않은 상태로 유지됩니다. 포커스를 잃거나 시간 단위를 변경해도 이전의 유효한 값이 되살아나지 않습니다. 유효하지 않은 초안은 `aria-describedby`로 연결된 가시적인 `role="alert"` 메시지를 렌더링하고, `setCustomValidity`로 네이티브 제약 유효성을 설정하며(`Enter`로 폼 제출 차단), 부모 폼과 대화상자가 `false`인 동안 확인 버튼을 비활성화할 수 있도록 `onValidityChange?: (valid: boolean) => void`를 동기적으로 알립니다. 에코된 부모 업데이트는 초 단위가 프리셋과 일치하더라도 커스텀 모드를 편집 가능한 상태로 유지하며, 외부 `value` 변경은 표현 불가능한 값을 반올림하지 않고 초안을 교체합니다(예: `1.5`시간은 `1.5`를 표시하고 수정되거나 프리셋으로 교체될 때까지 `onValidityChange(false)`를 보고함).

단위 선택기는 Prism의 포커스 초기화 `Select`를 사용하므로 `Escape`로 취소하고 다시 열 때 로빙 포커스(roving focus)가 활성 옵션으로 재설정되며, 반응형 `min(...)` 크기 조절과 `whiteSpace: 'normal'` / `overflowWrap: 'anywhere'`가 적용되어 길게 번역된 단위 레이블과 `role="alert"` 유효성 검사 메시지가 `320px` 너비 및 200% 텍스트 크기에서도 가로 오버플로우 없이 깔끔하게 줄바꿈됩니다. 프리셋 그룹은 `aria-label={labels?.title ?? 'Duration'}`을 가지며, `rem` 기반 flex 줄바꿈으로 컨트롤이 잘리지 않도록 유지합니다. 프리셋 캡션(`presets`), 커스텀 단위 문자열(`hours`, `days`, `weeks`, `months`), 필드 접근성 이름(`amount`, `unit`), 유효성 검사 메시지(`invalidAmount`, 기본값 `'Enter a whole number from 1 to 9999.'`)를 로컬라이즈하려면 `labels`(`DurationPickerLabels`)를 전달하세요.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="ko" />

국기와 검색 기능이 있는 ISO 3166 국가 드롭다운입니다. **에셋이 내장되어 있지 않으며**, 소비자가 `options` 목록(및 선택적으로 `getFlagSrc` 리졸버)을 제공합니다. Prism은 국가 데이터를 번들에 포함하지 않습니다.

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

값과 변경 이벤트 값은 소문자 ISO 3166-1 alpha-2 코드입니다(지우려면 `null` 전달, 글로벌 옵션을 위해 선택적으로 `worldwideValue` / `worldwideLabel` 사용 가능). 선택기 내부에서 각 국가 이름은 필드 값과 보이는 옵션 텍스트를 통해 **한 번만** 안내되며(국기 및 지구본 래퍼에는 `aria-hidden="true"`와 `alt=""`가 지정됨), 옵션 레이블은 `320px` 너비와 200% 텍스트 크기에서 깔끔하게 줄바꿈되고(`overflowWrap: 'anywhere'`), ISO 코드 캡션은 `text.secondary` 대비를 사용합니다.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="ko" />

TipTap 기반 리치 텍스트 편집기 및 읽기 전용 렌더러입니다. `toolbar` prop은 단순 배열이 아니라 **프리셋**(`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`) 또는 명시적 `{ items: [...] }` 구성을 받습니다.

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

변경 사항은 에디터 트랜잭션 시점에 동기적으로 전달됩니다. 비용이 큰 영속성 저장이나 미리보기는 신뢰할 수 있는 원본 초안이 아니라 호스트 측에서 디바운스하세요.
비활성화된 툴바 항목은 `disabled`를 `ButtonBase`에 직접 전달하므로 사용할 수 없는 명령은 Tab 탐색에서 건너뛰고 활성화할 수 없습니다. `useToolbarState`는 `canUndo`와 `canRedo`를 독립적으로 평가하므로 실행 취소 스택이 비어 있어도 다시 실행이 비활성화되지 않습니다.

구문 강조나 편집이 필요 없는 라우트에서 번들 크기를 줄이려면 다음을 사용하세요.

- lowlight 문법이나 언어 선택기를 번들링하지 않고 동일한 툴바 프리셋과 일반 편집 가능 코드 블록(코드 블록 언어 속성 유지)을 사용하려면 `@omnitron-dev/prism/components/editor/plain`에서 `Editor`를 가져오세요.
- 에디터 의존성을 끌어오지 않고 읽기 전용으로 표시하려면 `@omnitron-dev/prism/components/tiptap-renderer`에서 `TipTapRenderer`와 `registerTipTapNode`를 가져오세요.

저장 형식은 TipTap의 JSON 문서로, 편집/보기 간 이식이 가능하고 전문 검색을 위해 인덱싱할 수 있으며 원시 HTML보다 안전합니다.
(렌더러 내보내기 이름은 `TipTapRenderer`입니다 — 대문자 T에 유의하세요.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="ko" />

저장된 TipTap 문서, Markdown 또는 HTML을 표시하려면 전용 진입점을 사용하세요. 콘텐츠에 강조 표시된 코드가 포함된 경우 애플리케이션 진입점에서 스타일시트를 한 번 가져오세요. 렌더러는 전달받은 콘텐츠에 따라 형식을 선택합니다.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Prop: `content`, `compact`, `className`, `sx`, `markdownComponents`, `routerLinkComponent`(내부 링크를 클라이언트 측으로 유지하려면 라우터를 인식하는 `Link`를 전달).

구문 강조 문법 없이 Markdown과 살균된(sanitized) HTML을 렌더링하려면 `@omnitron-dev/prism/components/markdown-view`에서 `MarkdownView`(`MarkdownProps` 포함)를 가져오세요. 이는 `rehypeRaw` → `rehypeSanitize` → 커스텀 `rehypePlugins`를 실행하고 `embeddedMedia="text"` 및 선택적 `math`(KaTeX와 `@omnitron-dev/prism/components/research/styles.css`를 지연 로드하여 `$...$`, `$$...$$`, `\(...\)`, `\[...\]` 및 펜스된 `math`/`latex`/`tex` 블록을 지원하며, `\$5` 같은 통화 값을 보호하고 클립보드 복사 시 깔끔한 TeX를 복사함)를 지원하는 동시에 `rehype-highlight`는 제외합니다(`content-renderer`의 `Markdown`은 구문 강조와 함께 `MarkdownView`를 감싸며 동일한 `math` prop을 공유합니다).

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

각 액션은 `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }` 형태입니다. 제목 + 키워드로 퍼지 매칭(fuzzy match)하며, 화살표 키 + Enter로 선택하고 Esc로 닫습니다. 제어 모드로 사용하려면 `open` / `onOpenChange`를 전달하세요.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="ko" />

관리자 테이블 상단의 필터 툴바입니다. `search`, `select`, `multi-select`, `date-range`, `boolean`, `number-range` 필터 타입을 지원합니다. 상태는 중앙에서 관리됩니다. `filters`(`FilterConfig[]`)를 선언하고 단일 `values` 객체를 유지하며 하나의 `onChange`로 업데이트합니다.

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

각 필터는 `{ key, type, label, options?, … }` 형태입니다. 이 모듈은 또한 관리자 테이블 표면을 위한 `AdminDataTable`, `StatusChip`, `AmountCell`을 내보냅니다(또는 라우트 청크에서 전체 필터 툴바와 아이콘 배럴을 제외하려면 `@omnitron-dev/prism/components/admin-filters/admin-data-table`에서 `AdminDataTable`만, `@omnitron-dev/prism/components/admin-filters/status-chip`에서 `StatusChip`만 가져오세요). 행 선택 체크박스와 선택 안내를 로컬라이즈하려면 `AdminDataTable`에 `selectionLabels`(`selectAllOnPage`, `selectRow`, `selectedCount`)를 전달하세요.
(`<AdminFilters>` 내보내기나 내장 뷰로 저장 기능은 없습니다.) 컨트롤은 사용 가능한 너비 내에서 줄바꿈됩니다. `search` 필터는 여유 공간을 사용하도록 늘어나며, 선택 및 범위 컨트롤은 오버플로우되기 전에 축소됩니다. 툴바당 하나의 디바운스 검색 필드를 사용하세요. 대기 중인 디바운스 편집은 해당 `searchKey`에 바인딩되므로 검색 필드를 전환하거나 외부 `values` 업데이트를 받거나 리셋을 호출하면 오래된 대기 편집이 즉시 취소되며, 에코된 제출은 최신 키 입력을 그대로 유지하고, 실행 시 관련 없는 필터 렌더링에서 디바운스 타이머를 재시작하지 않고 최신 비검색 필터 값들을 병합합니다.

날짜 범위는 `<key>From`과 `<key>To`를 저장하고, 숫자 범위는 `<key>Min`과 `<key>Max`를 저장합니다. 날짜 범위를 업데이트하면 다른 필터 값을 유지하면서 양쪽 끝을 하나의 `onChange`로 내보냅니다. `date-range` 입력과 캘린더 팝오버를 로컬라이즈하려면 `<FilterToolbar>`에 `dateRangeTranslations`와 `dateRangePickerTranslations`를 전달하세요. `date-range` 항목의 필터별 `placeholder`는 공유 날짜 범위 플레이스홀더를 재정의합니다. `boolean` 토글 칩은 `aria-pressed`를 노출하고 `multilineChipSx`(`minHeight: '2rem'`)를 통해 깔끔하게 줄바꿈되며, `number-range` 필터는 `min`/`max` 필드의 auto-fit 그리드(`aria-label="<label> min"` / `"<label> max"`)와 함께 시맨틱 `<fieldset>`/`<legend>`를 렌더링하여 `320px` 너비와 200% 텍스트 크기에서도 읽기 쉽게 유지됩니다. 숫자 0을 포함한 부분 범위도 활성 상태로 간주되며 리셋할 수 있습니다. `onReset`을 사용하면 호스트가 자체 기본값을 복원할 수 있습니다.

## 레이아웃 및 유틸리티 {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="ko" />

측면 패널 — 왼쪽, 오른쪽, 위쪽, 아래쪽:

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

왼쪽/오른쪽 앵커에는 `width`를, 위쪽/아래쪽 앵커에는 `height`를 사용합니다(사전 정의된 `size` prop은 없습니다). `variant` prop을 통해 변형을 지정할 수 있습니다:
- `temporary` (기본값) — 오버레이로 표시되며 배경 클릭 시 닫힙니다
- `persistent` — 콘텐츠를 밀어냅니다
- `permanent` — 항상 표시됩니다

일시적(`temporary`) 드로어는 `PaperProps['aria-label']` 또는
`PaperProps['aria-labelledby']`를 지정하지 않는 한 표시되는 `title` 제목에
`aria-labelledby`를 자동으로 설정합니다. `44×44` 헤더 닫기 버튼을 현지화하려면
`closeLabel`(기본값 `'Close drawer'`)을 전달하세요. `prefers-reduced-motion: reduce`가
활성화되어 있으면 `transitionDuration={0}`이 자동으로 적용됩니다. 닫을 때의 포커스
복원을 `useOverlayFocusReturn`에 위임하려면 `returnFocusRef`와
`fallbackFocusRef`(단일 ref 또는 `[viewportRef, searchRef]`와 같이 순서가 지정된 ref
배열)를 전달하세요. `useOverlayFocusReturn`은 `visualViewport`, 클리핑하는 스크롤
조상 요소 및 겹치는 형제 요소를 기준으로 가시성을 확인한 뒤 표시되는 첫 번째 대상을
선택합니다.

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="ko" />

세로 스택 형태의 콘텐츠 래퍼입니다(일관된 섹션 `gap`, 선택적 `fill`). 제목이나
브레드크럼 헤더는 **렌더링하지 않으므로**, 그 위에 `<Breadcrumbs>` + 제목을
조합하거나 레이아웃을 사용하세요. 브레드크럼에는(위에서 설명한) 독립형
`<Breadcrumbs>` 컴포넌트를 사용합니다:

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="ko" />

페이지 탐색에는 `DocSidebar`를, 현재 페이지 내 제목 탐색에는 `DocSectionNav`를
사용합니다. 다른 탭에서 열 수 있도록 각 페이지에 안정적인 ID와 `href`를 지정하세요.
현재 페이지 ID는 `activeId`로 전달합니다. 주제만 그룹화하는 챕터의 경우
`children`을 제공하고 `href`는 생략하세요.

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

정적 Lumen 레이아웃에서는 `DocSidebar`가 현재 페이지의 초기화 함수를 자동으로
등록합니다. 커스텀 인덱스에서도 동일한 동작을 사용할 수 있습니다. 루트를 스크롤
가능한 `nav` 또는 `aside` **내부**에 배치하고, 서버와 클라이언트에서 안정적인 제목과
첫 번째 항목 ID를 사용하세요.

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

Lumen은 문서당 하나의 초기화 함수를 수집합니다. 키보드 포커스, 사이드바 내
프래그먼트 대상 및 독자의 수동 스크롤을 존중합니다. 수집 렌더러가 없거나
비활성화된 경우 서버 훅은 빈 객체를 반환합니다. 스크립트가 비활성화된 상태에서도
현재 링크는 계속 표시되며 사용할 수 있습니다.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="ko" />

`<Accordion>`은 설정 기반으로 동작하므로 `items` 배열을 전달합니다(`<Accordion.Item>`
자식은 없습니다). 기본적으로 한 번에 하나의 패널만 열리며, 여러 패널을 동시에 열 수
있게 하려면 `multiple`을 전달하세요:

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

항목 형태: `{ id, title, subtitle?, content, icon?, disabled? }`.
편의 래퍼인 `<SimpleAccordion>`도 함께 내보내집니다. 이 래퍼는 SSR과 하이드레이션
전반에서 외부 딥링크 `id`를 그대로 유지하면서 `AccordionSummary`에 결정론적인
`useId()` 기반의 `id`와 `aria-controls`를 할당합니다.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="ko" />

`animate` 모듈은 애니메이션 그라데이션 테두리가 있는 `Box`인 `AnimateBorder`와
framer-motion 기능을 지연 로딩하는 프로바이더인 `MotionLazy`를 내보냅니다(범용
`<Animate type="fade-up">` 진입 래퍼는 없습니다):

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

SVG를 인라인으로 삽입하고 CSS 마스크를 통해 색상을 적용합니다(기본값으로
`currentColor`를 사용하며, `sx`를 통해 테마 토큰 등 원하는 CSS 색상을 전달할 수
있습니다):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

색상별로 사본을 내보내지 않고도 아이콘에 색조를 입힐 수 있습니다.

### 설정 드로어 — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="ko" />

앱 내 설정 드로어(테마 모드, 레이아웃, 색상 프리셋)입니다. 앱을
`<SettingsProvider>`로 감싸고 `<SettingsDrawer>`를 한 번 마운트한 다음
`useSettingsDrawer` 훅을 통해 엽니다. `open`/`onClose` props를 받는 단일
`<Settings>` 컴포넌트는 없습니다:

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

상태는 Prism 설정 스토어(`@omnitron-dev/prism/state`의 `useSettingsStore`)가
관리하며 localStorage에 영구 저장됩니다. 드로어 제목(paper의 `aria-labelledby`에
연결됨), 패널 컨트롤 및 테마 모드 이름을 현지화하려면 `<SettingsDrawer>`에
`labels`(`title`, `reset`, `resetSettings`, `closeSettings`, `close`, `mode`,
`colorMode`, `light`, `dark`, `system`)를 전달하세요.

### 변경 이력 — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="ko" />

변경 내역 피드를 렌더링합니다(단일 `<Changelog>` 컴포넌트는 없으며
`<ChangelogTimeline>` 안에 `<ChangelogEntry>` 자식을 조합하여 구성합니다):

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

모든 인터랙티브 컴포넌트는 다음을 제공합니다:

- **포커스 관리** — 모달/드로어의 `useFocusTrap`, 닫기 시 `useOverlayFocusReturn`
  (`@omnitron-dev/prism/core`).
- **키보드 내비게이션** — 메뉴, 탭, 스테퍼, 커맨드 팔레트, 라이트박스에 대한 완벽한
  지원.
- **ARIA 역할** — 올바른 `role` / `aria-*` 속성.
- **스크린 리더 텍스트** — 아이콘 전용 버튼 및 상태 표시기를 위한 `srOnly` 스타일
  헬퍼, `SkipLink` 및 `announceToScreenReader` (`@omnitron-dev/prism/core`).
- **동작 축소** — 애니메이션은 `prefers-reduced-motion` 설정을 준수합니다.

버튼 / 입력 / 선택 컴포넌트는 기본적으로 WCAG 2.1 AA를 준수하는 MUI v9의 접근성
기반을 상속합니다.

## Refs (React 19) {#refs-react-19}

모든 prism 컴포넌트는 표준 `ref` prop을 통해 기본 DOM 요소를 노출합니다. React 19는
`ref`를 props로 직접 전달하므로 거쳐야 할 **`forwardRef` 래퍼가 없으며**, 소비자 호출
측에서도 `React.forwardRef`가 필요하지 않습니다.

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

명령형 핸들을 노출하는 컴포넌트는 props 인터페이스에 `ref?: Ref<HandleType>`
필드를 통해 핸들 타입을 연결합니다. 호출 측 사용성은 동일하며, 소비자 측에서 별도의
`useImperativeHandle` 절차가 필요하지 않습니다.

## MUI v9 슬롯 props {#mui-v9-slot-props}

슬롯을 지원하는 컴포넌트(`<TextField>`, `<Select>`, `<Autocomplete>` 등)의 경우
prism은 MUI v9의 `slotProps` API를 다시 내보냅니다. 레거시 `InputProps={…}` /
`InputLabelProps={…}` / `MenuProps={…}` 형태도 하위 호환성을 위해 계속 동작하지만
MUI v9 개발 모드에서 지원 중단 경고를 출력하므로, 각 소비 코드를 수정할 때
`slotProps={{ input: { … } }}` 등으로 마이그레이션하세요.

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

동일한 마이그레이션이 Tabs(`TabIndicatorProps` → `slotProps.indicator`),
Modal/Drawer/Popover(`BackdropProps` → `slotProps.backdrop`),
Autocomplete(`componentsProps` → `slotProps`)에도 적용됩니다.

## 컴포넌트 임포트 {#per-component-subpaths}

아래 컨트롤에는 컴포넌트 배럴을 사용하세요. 지도 및 리서치 에디터와 같은 대규모 기능을 위한 전용 진입점은 [패키지 인덱스](../../reference/api-index.mdx)에 나열되어 있습니다.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## 기타 내보내기 {#also-exported}

이 컴포넌트들은 `@omnitron-dev/prism/components`에서 내보내지지만 이 문서에 별도
항목이 없던 것들입니다. 임의로 만든 예제 대신 실제 시그니처와 함께 나열하며, 존재
여부를 안내하기 위해 정리했습니다.

### 목록 및 레이아웃 {#lists-and-layout}

| 컴포넌트 | 시그니처 | 설명 |
| -------- | -------- | ---- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | `@tanstack/react-virtual` 기반의 윈도우 리스트입니다. 행이 마운트될 때 크기를 측정하므로 **가변 높이가 동작하며** 스크롤을 깨뜨리지 않고 행이 확장될 수 있습니다. 스크롤 및 무관한 부모 렌더링 시에도 캐시된 행 측정값이 유지되도록 `getKey`를 안정적으로 유지하고 재정렬 시 새 `items` 배열을 전달하세요. Dialog 내부처럼 부모의 높이가 제한되지 않은 경우 `maxHeight`를 설정하세요(자동 높이 뷰포트가 계속 보이도록 `'strict'` 대신 `contain: 'content'`를 적용합니다). `onEndReached`는 `loadMoreThreshold` 대비 실제 스크롤 거리를 측정하여 임계값에 도달할 때마다 한 번씩(그리고 추가된 끝부분이 범위 내에 남아 있을 때 다시) 실행됩니다 |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | 각 직계 자식을 그리드 셀로 감쌉니다 |
| `ContentRoot` | styled `div` | 콘텐츠 렌더러가 렌더링하는 타이포그래피 컨테이너입니다 |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | 선택적 컴팩트 레일을 지원하는 [문서 내비게이션](#doclayout)입니다 |

### 콘텐츠 {#content}

| 컴포넌트 | 시그니처 | 설명 |
| -------- | -------- | ---- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown`(`@omnitron-dev/prism/components` 및 `content-renderer`에 포함)은 구문 강조를 추가하며, `MarkdownView`는 (`@omnitron-dev/prism/components`가 아닌) `@omnitron-dev/prism/components/markdown-view`에서만 내보내지고 문법 강조 없이 정제된(sanitized) Markdown + HTML을 렌더링합니다. 둘 다 지연 로딩되는 KaTeX를 위해 `math`를 받습니다 |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | 피커의 데이터셋을 로드하지 않고 세트에서 단일 이모지를 표시합니다(독립형 서브패스 `@omnitron-dev/prism/components/emoji`; Twemoji SVG 실패 상태는 `native` 글리프별로 격리 유지됨) |
| `FlagIcon` | `{ code?, src?, alt?, … }` | `CountrySelect` / `Field.CountrySelect`에서 사용하는 국기 아이콘입니다. 단독으로 사용할 때는 현지화된 `alt`를 설정하세요(생략 시 대문자 `code`로 대체되며, 명시적인 `alt=""`는 `code`가 있어도 장식용으로 유지합니다). `src`가 없거나 로드에 실패하면 이름이 지정된 국기는 `aria-hidden="true" focusable="false"` 지구본 SVG가 포함된 폴백 `<span>`에 `role="img"`와 `aria-label`을 유지하며, `src`가 변경되면 오류 상태가 초기화됩니다 |
| `ImageWithDefault` | `(props: ImageProps)` | 소스가 실패할 때 아이콘으로 폴백하는 `<Image>`입니다 |

### 피드백 및 오버레이 {#feedback-and-overlays}

| 컴포넌트 | 시그니처 | 설명 |
| -------- | -------- | ---- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | 페이지 가장자리가 아닌 흐름 내부에 표시되는 알림입니다. 폼 오류에 대해서는 [폼](./forms.md)의 정책을 참조하세요 |
| `SimpleSnackbar` | `{ … }` | 프로바이더가 없는 스낵바입니다 — 상위에 `<PrismProvider>`가 없는 화면용입니다 |
| `CustomPopover` | `{ … }` | `usePopover()`가 대상으로 하는 팝오버입니다 |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | 초과 개수를 표시하는 겹쳐진 아바타 그룹입니다 |

### 차트 {#charts}

| 컴포넌트 | 시그니처 | 설명 |
| -------- | -------- | ---- |
| `ChartLegends` | `{ … }` | 차트와 별개로 사용할 수 있는 범례 행입니다 |
| `ChartLoading` | `{ sx, className, type }` | 차트 형태의 스켈레톤입니다 |

### 내비게이션 내부 구성 요소 {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal`, `NavSectionMini`는
내비게이션 API이며 위에서 문서화되어 있습니다. 이를 구성하는 부품인 `Nav`, `NavList`,
`NavSubList`, `NavItem`, `NavItemBase`, `NavUl`, `NavLi`, `NavIcon`, `NavTexts`,
`NavInfo`, `NavArrow`, `NavSubheader`는 프로젝트가 네 가지 프리셋으로 다룰 수 없는
내비게이션 형태를 구축해야 할 때 사용할 수 있도록 내보내집니다. 이 경우에만 사용하세요.
기본 프리셋이 접근성 동작을 포함하고 있습니다.

### 기타 문서 {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker`, `MapCoverageLayer`는 별도 페이지인
[지도](./maps.md)에 문서화되어 있습니다. `Field.*` 입력 컴포넌트는 [폼](./forms.md)에 있습니다.

## 연구 문서 {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="ko" />

`@omnitron-dev/prism/components/research`는 소스를 보존하는 Markdown → 타입이 지정된 문서 → React 경로를 추가합니다(또한 Mermaid가 아닌 엔진은 소스 블록으로 유지하면서 Mermaid를 로드하기 전에 엄격한 텍스트 전용 플로우차트를 허용하도록 `embeddedMedia?: 'inline' | 'text'`를 지원하는 독립 실행형 `ResearchDiagram`을 내보냅니다). `@omnitron-dev/prism/components/research/styles.css`를 한 번만 가져오세요. GFM, 안정적인 유니코드 제목 앵커, 주의문(admonition), 탭, KaTeX 및 엄격한 Mermaid 다이어그램을 지원합니다. `parseResearchMarkdown(source, documentId)`는 문서 트리, 제목 개요 및 진단을 반환하며, 노드 속성은 소스 위치를 유지합니다.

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

수식에는 `$...$` / `$$...$$`를 사용하고, 다이어그램에는 `mermaid` 코드 펜스를, 등록된 위젯에는 `{"type":"quantity","version":1,"props":{"value":3}}`이 포함된 `prism` 코드 펜스를 사용합니다. `:::note`, `:::warning`, 그리고 중첩된 `:::tab{label="..."}`가 있는 `:::tabs`는 디렉티브 문법을 사용합니다. 사용자 정의 위젯은 버전이 명시된 prop 검증을 갖춘 일반적인 호스트 소유 React 컴포넌트입니다. 소스는 JavaScript를 가져오거나 컴포넌트를 등록하거나 접근 권한을 부여할 수 없습니다. 레지스트리는 프로세스 전역 상태가 아니라 각 문서에 속합니다. `TipTapRenderer`는 `nodeRenderers`와 `inheritRegisteredNodes`도 노출합니다. 기존 전역 등록은 기본적으로 계속 지원되며, `ResearchDocument`는 상속을 비활성화합니다.

원시 HTML과 지원되지 않는 구문은 소스 진단 정보와 함께 비활성 상태로 남습니다. 지원되지 않는 다이어그램 엔진은 소스를 그대로 유지하며, Pintora는 Mermaid로 해석되지 않습니다. TeX는 trust가 비활성화된 상태에서 확장 및 크기 제한을 적용하여 실행됩니다. Mermaid 소스는 렌더러 구성을 변경할 수 없으며, 렌더링된 SVG는 살균(sanitize) 처리되어 격리된 SVG 이미지로 표시되므로 문서에서 제어하는 CSS를 페이지에 삽입하지 않고도 레이아웃 스타일을 보존합니다. 활성 요소와 링크는 제거되며, 브라우저 이미지 경계는 스크립팅과 외부 리소스를 비활성화합니다. 테마 변경은 직렬화됩니다. 다이어그램은 원래 너비까지 가운데 정렬되며, 좁은 화면에서는 가로 스크롤이 생기기 전에 75%까지 축소됩니다. 사용자 정의 렌더러는 `@omnitron-dev/prism/components/doc-layout`의 `diagramMediaStyle(viewBox, fit)` 및 `useDiagramFontRevision(fontFamily)`를 재사용할 수 있습니다. 명시적 `{#id}` 제목 앵커, 네임스페이스가 지정된 프래그먼트 링크, Docusaurus 스타일 콜아웃(`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, 콜론이 추가된 중첩 콜아웃, 짝이 맞지 않는 리터럴 열기 구문, 코드/수식/원시 HTML 내부의 온전한 펜스, 완전한 HTML 주석이나 단순한 짝을 이루는 `<div>` 바로 뒤에 오는 콜아웃)을 사용하는 콘텐츠를 렌더링할 때는 `sourceProfile="docusaurus"`를 전달하세요. 신뢰할 수 없거나 비공개 메시지를 렌더링할 때는 `@omnitron-dev/prism/components/content-renderer`의 `Markdown`과 `@omnitron-dev/prism/components/markdown-view`의 `MarkdownView`가 `embeddedMedia="text"`를 지원하여 일반 링크를 클릭 가능하게 유지하면서 이미지 설명을 표시합니다. 소스/AST/블록/엣지 제한은 **실행 시간이 아니라** 허용되는 입력 크기를 제한합니다. Mermaid는 브라우저 메인 스레드에서 실행됩니다. 호스트 소유 위젯은 호스트의 접근성, 리소스, 네트워크 및 권한 정책을 독립적으로 준수해야 합니다. 이 렌더러는 증명 검사나 도메인별 증명 시맨틱이 아니라 프레젠테이션을 제공합니다. 불변 개정(revision) ID, 다이제스트 검증, 권한 부여 및 게시는 호스트가 소유합니다. 알 수 없거나 실패한 블록은 검증에 성공한 것처럼 위장하지 않고 소스를 보존합니다.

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

`initialSource`는 의도적으로 초기값으로만 사용되며, 모든 키 입력마다 제어되는 문자열이 아닙니다. 다른 에디션을 로드하거나 충돌을 명시적으로 조정할 때는 React `key`를 교체하세요. `onChange`는 동기식 불변 `ResearchSnapshot`(`format`, `blocks`, `getSource()`)을 전달받으므로 저장 작업이 디바운스된 업데이트를 기다리지 않습니다. 내부 ProseMirror JSON이 아니라 반환된 Markdown을 저장하세요. 개정 관리, 권한 부여, 저장 요청, 충돌 및 협업은 호스트가 소유합니다.

| Prop | 용도 |
| ---- | ------- |
| `initialSource` | 초기 Markdown입니다. 변경되지 않은 블록은 원본 소스가 유지됩니다. |
| `onChange` | 트랜잭션 스냅샷입니다. 전체 애플리케이션의 리렌더링을 방지하려면 최신 스냅샷을 ref에 보관하세요. |
| `ref` | `getSnapshot()`, `focus()` 및 `getCaretOffset()`(`number \| undefined`)을 제공합니다. |
| `readOnly` | 컨트롤과 편집 가능한 영역을 모두 잠급니다. |
| `maxSourceLength` | UTF-16 코드 단위 기준의 소스 길이 제한으로, 연구 파서의 전역 제한 범위 내에 있어야 합니다. |
| `labels`, `previewLabels` | 편집기 컨트롤 및 공유 과학 문서 미리보기 레이블입니다. |
| `widgets` | 명시적이고 범위가 지정된 `ResearchWidgets` 레지스트리입니다. |
| `insertions` | 호스트가 제공하는 추가 `{ id, label, source, keywords? }` 블록 레시피입니다. |
| `blockControls` | 단일 컨텍스트 블록 거터 표시 여부입니다(기본값 `true`). 숨겨진 상태에서도 키보드 명령은 계속 사용할 수 있습니다. |
| `className`, `sx` | 테마와 호환되는 프레젠테이션 사용자 지정 옵션입니다. |

빈 단락에서 `/`를 입력하면 삽입 팔레트가 열립니다. 제목, 목록, 작업 목록, 코드, 인라인 수식 및 일반 GFM 표는 편집 가능한 구조를 갖습니다. 블록 수식, 다이어그램, 등록된 위젯 및 지원되지 않는 문법은 과학 문서 미리보기와 소스 대화상자를 갖춘 원자적(atomic) 블록으로 소스를 보존합니다. 컨텍스트 거터는 마우스를 올리거나 선택한 블록에서 삽입 기능과 블록 메뉴를 제공합니다. 그립을 드래그하여 순서를 변경할 수 있으며, 터치 기기에서는 메뉴를 사용하세요. Ctrl/Command + Alt + Up/Down 단축키를 사용하면 포인터 없이 현재 블록을 이동할 수 있습니다. 세 가지 경로 모두 ID 기반 ProseMirror 트랜잭션을 공유하며, 오래된 ID를 거부하고, 이동된 단락 내부의 커서 위치를 보존합니다. 각 개별 블록 작업은 인접한 타이핑과 분리된 독립적인 실행 취소(undo) 단계가 됩니다. `blockMenu` 및 `dragBlock` 레이블은 지역화할 수 있습니다. 문서에는 단 하나의 거터만 마운트되며, 과학 콘텐츠는 두 번째 편집 가능 DOM 트리로 복사되지 않습니다. 전체 문서 및 블록 소스 편집은 명시적 작업입니다. `readOnly`로 전환하면 열린 편집 대화상자가 닫히고 트랜잭션 명령이 잠깁니다. 지원되지 않는 표 병합(span)과 예산을 초과하는 작업은 조용히 평탄화되거나 잘리지 않고 거부됩니다. ProseMirror 필터가 문서, 블록 소스 또는 링크 편집 트랜잭션을 거부하면 편집기는 `source_rejected`를 발생시키고 사용자의 입력을 그대로 유지한 채 대화상자를 열어 둡니다.

수정되지 않은 블록은 원본 줄바꿈과 문법을 보존합니다. 편집된 지원 블록은 Markdown 이스케이프 처리를 거쳐 직렬화됩니다. 이는 모든 편집 후 **정확한 바이트 단위의 보존을 보장한다는 의미가 아닙니다**. HTML 클립보드 전송은 일반 Markdown을 정규화할 수 있습니다. 수식 아톰, 불투명(opaque) 과학 소스 및 지원되는 서식은 유지됩니다. 참조 스타일 링크, 정렬된 표 및 알 수 없는 구문은 파괴적으로 근사 변환되지 않고 소스 블록으로 남습니다. 세션 블록 ID는 안정적인 게시 ID나 인용 ID가 아니므로, 애플리케이션 모델에서 불변 에디션 ID와 소스 로케이터를 유지하세요.

과학 문서 미리보기는 뷰포트 근처에서 활성화됩니다. React는 각 트랜잭션마다 상위 문서를 리렌더링하지 않으며, 변경되지 않은 블록 직렬화는 불변 ProseMirror 노드를 기준으로 캐시됩니다. 직렬화와 구조적 검증에는 여전히 문서 크기에 비례하는 비용이 들며, React 노드 뷰에도 비용이 발생합니다. 브라우저 입력 지연 시간은 파싱 또는 직렬화와 별도로 측정하세요. 상수 시간 편집이나 임의의 문서 크기에 대한 보장은 제공되지 않습니다.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="ko" />

타입이 지정된 지식 관계를 위한 구성 가능한 React Flow 서피스입니다. 데이터 모델은 React Flow 노드 좌표와 독립적입니다. 관계(relation)는 순서가 지정되고 이름이 부여된 입력 및 출력 발생(occurrence)을 갖는 일급(first-class) 노드이며, 서로 무관한 쌍별(pairwise) 엣지로 평탄화되지 않습니다.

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

이 컴포넌트는 관계의 타당성을 인증하지 않습니다. 해당 관계가 인용, 가설, 파생 또는 다른 관계를 나타내는지는 호스트가 결정합니다. 서로 다른 역할로 반복 등장하는 참여자는 보존되며 순환(cycle)도 허용됩니다. 입력 검증은 중복 ID와 끊어진 참조(dangling reference)를 거부합니다. 엔티티 ID와 관계 ID는 독립적인 네임스페이스를 가집니다.

| Prop | 용도 |
| ---- | ------- |
| `data` | 엔티티와 관계를 포함하는 `KnowledgeGraphData`입니다. |
| `visibleBudget` | 표시 가능한 최대 엔티티 + 관계 노드 수입니다. 기본값은 300입니다. |
| `labels` | 지역화된 컨트롤, 안내 및 진단 메시지입니다. |
| `onSelect` | 선택 해제를 포함한 엔티티 또는 관계 선택 콜백입니다. |
| `layout` | `KnowledgeProjection`을 위해 호스트가 제공하는 좌표입니다. |
| `onLayoutChange` | 드래그 후의 시각적 좌표입니다. 시맨틱 그래프 변경이 아닙니다. |
| `renderDetails` | 선택된 객체를 위한 호스트 인스펙터입니다. |
| `height` | 맵 높이입니다. 기본값은 560px입니다. |
| `edgeLabelGap` | 측정된 역할 레이블과 노드 사이의 최소 캔버스 공간 간격입니다. 기본값은 8입니다. |
| `edgeLabelMaxWidth` | 줄바꿈 전 최대 레이블 너비(캔버스 단위)입니다. 기본값은 240입니다. |
| `className`, `sx` | 스타일링 및 테마 통합 옵션입니다. |

검색 가능한 인덱스와 맵은 선택 상태를 공유합니다. 확장 컨트롤을 누르면 선택 상태와 레이아웃을 유지한 채 접근 가능한 전체 화면 작업 공간이 열리며, 해당 대화상자는 표시되는 그래프 제목(`aria-labelledby`)에서 접근성 이름을 가져옵니다. Escape 키나 축소 버튼을 누르면 대화상자가 닫히고 키보드 포커스가 확장 버튼으로 돌아갑니다(`labels.title`, `labels.expand` 및 `labels.collapse`로 이러한 컨트롤을 지역화합니다). 키보드로 접근 가능한 인덱스 컨트롤과 목록 보기는 공간 탐색의 대안을 제공합니다. 제한된(bounded) 이웃 영역은 관계의 모든 끝점(endpoint)이 함께 포함될 때만 해당 관계를 허용합니다. UI는 생략된 관계를 명시적으로 보고합니다. 대규모 그래프는 사용자가 이웃 영역을 선택할 수 있는 인덱스로 시작하며, 해당 보기에 엣지가 없다고 해서 관계가 존재하지 않는 것은 아닙니다. 권한이 부여된 데이터만 전달하세요. 이 프레젠테이션 예산은 접근 제어, 저장소 제한 또는 서버 측 페이지네이션의 대체 수단이 아닙니다. 기본 그리드는 결정론적 시작 레이아웃일 뿐 인과적 순서가 아닙니다. 좌표를 제공할 때는 `entityNodeId`와 `relationNodeId`를 사용하세요.

역할 레이블은 하나의 측정된 배치 레이어를 공유합니다. 반복 등장하는 참여자를 포함하여 순서가 지정된 모든 발생은 전체 텍스트와 ID를 유지합니다. Prism은 렌더링된 레이블 상자를 측정하고 긴 역할을 줄바꿈하며, 상자가 다른 레이블 및 노드와 겹치지 않도록 배치합니다. 이동된 레이블에는 자체 경로 중간점까지 이어지는 점선 지시선(dotted leader)이 표시됩니다. 배치는 측정된 기하 구조에 대해 결정론적이지만, 전역적으로 최소화된 레이아웃을 보장하거나 위치를 통해 시맨틱 우선순위를 인코딩하지는 않습니다.

경로, 텍스트, 글꼴 또는 노드 크기가 변경되면 컴포넌트가 배치를 다시 계산합니다. 패닝(pan)과 확대/축소(zoom)는 동일한 월드 기하 구조를 변환합니다. 맞춤(fit) 컨트롤은 노드 경계 밖의 레이블도 포함하며, 이후의 편집에서도 사용자의 뷰포트가 유지됩니다. 허용된 모든 엣지는 마운트된 상태로 유지되므로 뷰포트 컬링(culling)으로 인해 역할이 조용히 삭제되거나 배치가 변경되지 않습니다. `visibleBudget`은 여전히 허용되는 결합 투영(incidence projection) 수를 제한합니다. 선을 선택하면 해당 관계와 전체 정렬된 포트 목록을 검사할 수 있으며, 검색 가능한 인덱스는 여전히 키보드 대안으로 유지됩니다. 포커스를 유지하면서 중첩된 이웃 탐색(`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`)을 관리하려면 `@omnitron-dev/prism/components/knowledge-graph`의 `useKnowledgeNavigation`을 사용하세요.

### 엔진 선택 및 범위 {#engine-choices-and-scope}

과학 에디터는 기존 Tiptap/ProseMirror 스택을 확장하여 호환되지 않는 별도의 두 번째 문서 모델이 생기는 것을 방지합니다. BlockNote는 ProseMirror 기반의 기성 블록 경험을 제공하고, Lexical은 또 다른 에디터 상태 및 플러그인 시스템을 제공하며, Slate/Plate, Milkdown, Editor.js, Quill은 서로 다른 통합 규약을 제공합니다. 이 워크로드에 대해 어느 것도 자동으로 더 빠르지는 않습니다. 선택한 방식은 Prism의 호스트 소유 MUI 디자인, Markdown 보존, 과학적 렌더링을 하나의 규약 아래에 유지합니다. 트랜잭션 구독과 격리된 React 렌더링 구현에는 Tiptap의 [성능 가이드](https://tiptap.dev/docs/guides/performance)를 참고했습니다.

검사 가능한 대화형 관계 다이어그램에는 React Flow를 사용합니다. 안정적인 노드 컴포넌트, 메모이제이션된 투영(projection), 제한된 뷰 설계에는 React Flow의 [성능 가이드](https://reactflow.dev/learn/advanced-use/performance)를 참고했습니다. 실제 규모를 측정한 후 집계 개요가 필요한 경우 Cytoscape 또는 Sigma와 같은 Canvas 또는 WebGL 렌더러도 호스트 수준에서 선택할 수 있습니다. 현재 컴포넌트는 수백만 노드를 무제한으로 다루는 캔버스나 시맨틱 추론 엔진이 아닙니다. 두 컴포넌트 모두 애플리케이션 소유의 레이블, 데이터, 정책 및 확장 레지스트리를 지원하며, 특정 도메인 백엔드를 요구하지 않습니다.

Prism 연구 에디터는 오픈소스 Tiptap/ProseMirror 코어 위에 독립적으로 구현된 인터페이스입니다. 유료 Tiptap Notion 템플릿은 포함하지 않습니다. 블록 상호작용 스타일은 저장 형식이나 증명(proof) 모델이 아닙니다. 실시간 협업, 영속적 블록 식별자, 오프라인 초안, 도메인별 시맨틱 명령 및 증명 검사는 명시적인 호스트 프로토콜이 필요하며 블록 컨트롤만으로 암묵적으로 제공되지 않습니다. 브라우저 인수 테스트 스위트는 실제 드래그, 키보드 이동, 좁은 다크 레이아웃, 접근성 및 정확한 직렬화 소스 스냅샷을 검증합니다. 별도의 2000-블록 타이핑 샘플은 beforeinput-to-animation-frame 타이밍을 기록하지만, 이는 로컬 진단 측정치일 뿐 현장 INP나 가장 빠른 에디터라는 주장이 아닙니다.

### 추가로 내보내는 컴포넌트 {#additional-exported-components}

| 컴포넌트 / 헬퍼 | 진입점 | 용도 |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | 검색 가능한 이모지 선택기(약 80 kB gz 데이터셋; 하위 경로를 통해 가져오면 라우트 단위로 범위를 유지할 수 있습니다) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | 선택기 검색 카탈로그가 없는 단일 이모지 글리프 렌더러 |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | 구문 강조 문법이 없는 정제된(sanitized) Markdown + HTML 렌더러(지연 로딩 KaTeX를 위한 `math` 지원) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | 종횡비 이미지 및 접근 가능한 아바타/배너 액션 버튼(`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | 날짜/시간 선택기나 에디터 번들이 없는 격리된 파일 업로드 폼 필드 |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | `<Dialog scroll="paper">`용 `sm` 미만 화면에서 재사용 가능한 모바일 바텀 시트 스타일 |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | 아이콘 및 삭제 컨트롤이 축소되지 않도록 유지하면서 공백 없는 긴 레이블을 줄 바꿈하기 위한 옵트인 칩 스타일 헬퍼 |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | `embeddedMedia="text"` 텍스트 순서도 허용 목록을 지원하는 독립형 Mermaid 다이어그램 블록 |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | MapLibre 컨트롤 주변의 우선순위 기반 비중첩 지도 레이블 배치 |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | 에디터 의존성이 없는 읽기 전용 구조화 TipTap 디스플레이 |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | 고유한 SVG 도형을 갖춘 접근 가능한 공유 범위 숫자 비교 테이블 |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | 포커스를 유지하는 접근 가능한 불투명 커서 페이지네이션 바(`first`, `previous`, `next`, `pending`, `labels`, `status`) |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | 서버 중립적인 정확한 소수점 및 코인 수량 포맷 헬퍼(`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | React나 MUI가 없는 서버 중립적 업데이트 모니터 팩토리 |
| `<Rail>` | `@omnitron-dev/prism/components` | 반응형 `itemWidth` 및 호버 감지 스크롤 화살표를 갖춘 CSS 스크롤 스냅 가로 항목 레일 |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | `<time>` 툴팁과 함께 `later` → `soon` → `urgent` → `overdue` 상태로 전환되는 로케일 인식 카운트다운 상태 칩 |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | 레이아웃을 보존하는 로딩 상태를 갖춘 접이식 `tile`/`banner`/`compact` 배치 슬롯 |
| `useAccordion` | `@omnitron-dev/prism/components` | 제어/비제어 아코디언 상태 헬퍼 |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | 명령형 에러 바운더리 트리거 및 스택 프레임 파싱 헬퍼 |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Markdown 스포일러 플러그인 및 HTML↔Markdown 변환 헬퍼 |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | 사용자 정의 가능한 TipTap 툴바 프리미티브 및 확장 |

## 옵트인 컴포넌트 가져오기 {#opt-in-component-imports}

Console은 전용 패키지 진입점을 통해 컴포넌트를 가져옵니다. 각 진입점은 배포된 빌드에 JavaScript와 타입 선언을 모두 포함하고 있어, 애플리케이션은 지도나 리치 텍스트 에디터를 로드하지 않고도 내비게이션, 피드백, 데이터 테이블을 사용할 수 있습니다.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

다음 컴포넌트 그룹들은 독립적으로 가져올 수 있습니다:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (또한 `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`용 전용 `*/styles.css` 스타일시트 하위 경로도 제공됩니다).

`PrismProvider` 및 핵심 훅에는 `@omnitron-dev/prism/core`(또는 `stylis-plugin-rtl`이 없는 고정 LTR 앱의 경우 `@omnitron-dev/prism/core/ltr`)를, 경량 MUI v9 프리미티브와 `PrismDatePicker`에는 `@omnitron-dev/prism/ui`를, 레이아웃 구성에는 `@omnitron-dev/prism/layouts`를, 스토어에는 `@omnitron-dev/prism/state`를, RPC 및 인증 가드에는 `@omnitron-dev/prism/netron`을 사용하세요. 클라이언트 UI 의존성을 피할 때는 서버 중립적인 `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http`를 사용합니다. 루트 배럴도 호환성을 유지하지만, 옵트인 가져오기를 사용하면 소비자가 의존성 그래프를 더 엄밀하게 제어할 수 있습니다.

## 참고 항목 {#see-also}

- [블록](./blocks.md) — 컴포넌트로 구성된 전체 페이지 복합체
- [레이아웃](./layouts.md) — 셸 컴포넌트
- [폼](./forms.md) — `<Field>` + 스키마 기반 폼
- [훅 카탈로그](./hooks-catalog.md) — 전체 55개 React 훅
- [테마](./theme.md) — 색상, 타이포그래피, 다크 모드
