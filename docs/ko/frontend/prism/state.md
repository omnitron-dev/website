---
id: "ko/frontend/prism/state"
slug: "/ko/docs/frontend/prism/state"
title: "상태 및 영속성"
description: "로컬 UI 스토어, 영속화된 환경설정, 마이그레이션 및 서버 상태와의 경계를 다룹니다."
locale: "ko"
canonicalId: "frontend/prism/state"
canonicalSha256: "e8c907bb68139eba"
---

# 상태 및 영속성 {#state-and-persistence}

`@omnitron-dev/prism/state`에서 스토어 팩토리를 가져옵니다. 이 팩토리들은 Immer 업데이트, 선택적 영속성(persistence), DevTools 통합 기능으로 Zustand를 래핑합니다. 이 스토어들은 로컬 인터페이스 상태에 사용하세요. 원격 쿼리 결과는 새로고침 및 무효화 규칙을 관리하는 [Netron의 쿼리 캐시](../netron/caching.md)에 보관하세요.

## 스토어 선택 {#choose-a-store}

| 팩토리 | 용도 | 영속성 |
| --- | --- | --- |
| `createUIStore(initializer, name)` | 패널, 선택 항목 및 일시적 제어 상태 | 비활성화됨 |
| `createPrismStore(initializer, options)` | 명시적인 미들웨어 선택이 적용된 스토어 | `options.persist`를 통한 옵트인 |
| `createPersistedStore(initializer, name, persistOptions?)` | 새로고침 후에도 유지되는 환경설정 | 활성화됨; `persist` API 노출 |

```typescript
import { createUIStore } from '@omnitron-dev/prism/state';

interface Selection {
  selectedId: string | null;
  select: (id: string | null) => void;
}

export const useSelection = createUIStore<Selection>((set) => ({
  selectedId: null,
  select: (id) => set((state) => { state.selectedId = id; }),
}), 'selection');
```

컴포넌트에서는 가장 작은 슬라이스만 읽으세요:

```tsx
function SelectionLabel() {
  const selectedId = useSelection((state) => state.selectedId);
  return <span>{selectedId ?? 'Nothing selected'}</span>;
}
```

React 외부에서는 반환된 스토어의 `getState()`와 `subscribe()`를 사용하세요. 컨슈머가 폐기될 때 구독 해제 함수를 호출하세요. 스토어를 `createSelectors(store)`로 래핑하면 타입이 지정된 `.use.<field>()` 셀렉터 훅을 자동으로 생성할 수 있습니다. `createPrismStore`는 `persist.name`으로 키를 재정의하지 않는 한 기본적으로 영속성 키에 `prism-${name}` 접두사를 붙입니다. 또한 `typeof window !== 'undefined'`일 때마다(명시적으로 `devtools: false`를 설정하지 않은 프로덕션 빌드 포함) `options.devtools`의 기본값은 `true`라는 점에 유의하세요. `createPersistedStore`가 반환한 영속화된 스토어에서는 설정 기본값을 부트스트랩할 때 `getDefaultSettings()`와 함께 `store.initializeDefaults(defaults)`(예: `useSettingsStore.initializeDefaults(defaults)`)를 호출하세요.

## 내장 스토어 {#built-in-stores}

| 훅 | 책임 |
| --- | --- |
| `useSettingsStore` | 테마 환경설정, 밀도, `fontSize` (`12`–`20` 범위로 제한), `sidebarCollapsed` (`setSidebarCollapsed` / `getSidebarCollapsed`), `tableRowsPerPage` (`setTableRowsPerPage` / `getTableRowsPerPage`), `updateSettings`, `reset`, `canReset` |
| `useThemeStore` | 독립형 테마 스토어 (`@deprecated`); `PrismProvider` 트리에 대해 두 번째 단일 진실 공급원(source of truth)을 만들지 마세요 |
| `useUIStore` | 공유 인터페이스 상태 |
| `useAuthStore` | 로컬 인증 프레젠테이션 상태 (`status: 'loading'`으로 시작하며 `partialize`를 통해 `{ status, sessionId }`만 영속화함) |

각 내장 스토어는 또한 `createSelectors(...)`로 래핑된 훅 스토어인 `settingsStore`, `themeStore`, `uiStore`, `authStore`를 내보내어, React 외부에서 사용하는 `.getState()` 및 `.subscribe()`와 함께 생성된 `.use.<field>()` React 셀렉터 훅을 제공합니다. 프로바이더 기반 애플리케이션의 경우 [테마 가이드](./theme.md)를 따라 `useSettingsStore`를 업데이트하세요. 브라우저 스토어의 인증 상태는 서버 접근을 강제하지 않으므로, RPC 세션에는 [Netron 인증 프로바이더](../netron/auth.md)를 사용하세요.

## 의도적인 환경설정 영속화 {#persist-preferences-deliberately}

```typescript
import { createPersistedStore } from '@omnitron-dev/prism/state';

interface Preferences {
  compact: boolean;
  setCompact: (compact: boolean) => void;
}

export const usePreferences = createPersistedStore<Preferences>(
  (set) => ({
    compact: false,
    setCompact: (compact) => set((state) => { state.compact = compact; }),
  }),
  'preferences',
  { version: 1 },
);
```

영속화된 팩토리는 스토리지를 사용할 수 없을 때 발생하는 오류를 포착합니다. 기본 마이그레이션은 이름과 기본 형태가 현재 기본값과 여전히 일치하는 필드를 유지합니다. 도메인 모델이 변경된 경우에는 명시적 마이그레이션이 필요합니다. 원시 타입이 일치한다고 해서 의미론적 호환성이 보장되지는 않기 때문입니다.

`persist` 인터페이스에는 `hasHydrated`, `rehydrate`, `clearStorage`, `onHydrate`, `onFinishHydration`, `getOptions`, `setOptions`가 포함됩니다. 환경설정에 의존하는 화면을 렌더링하기 전에 하이드레이션 여부를 확인하고, 언마운트 시 하이드레이션 리스너를 해제하세요.

구조화된 마이그레이션을 위해 동일한 서브패스에서 `runMigrations`, `createVersionedStorage`, `createVersionedPersistOptions`, `createMigration`, `createRenameMigration`, `createAddFieldMigration`, `createRemoveFieldMigration`, `createTransformMigration`을 내보냅니다. `validateMigrations`와 `getMigrationInfo`는 마이그레이션 체인을 검사하는 데 도움이 됩니다. `exportSettings`, `importSettings`, `checkSettingsVersion`, `clearSettings`, `createSettingsValidator`는 환경설정 가져오기 및 복구를 지원합니다. 각각의 최신 시그니처는 [API 인덱스](../../reference/api-index.mdx)를 참조하세요.

## 서버 렌더링 및 테스트 {#server-rendering-and-tests}

서버에서는 요청별 스토어를 생성하세요. 그렇지 않으면 모듈 수준의 가변 스토어가 요청 간에 사용자 상태를 공유할 수 있습니다. 브라우저 영속성은 하이드레이션 이후에만 사용할 수 있습니다. 양쪽 모두에서 안정적인 초기 상태를 렌더링한 다음 영속화된 환경설정을 적용하세요.

초기 상태, 액션, 새로고침, 버전 업그레이드, 스토리지 사용 불가 상황을 테스트하세요. 격리된 스토리지 키를 사용하고 테스트 간에 스토어를 초기화하세요. 비밀번호, 개인 키 또는 권한 부여에 관한 신뢰할 수 있는 결정은 절대로 영속화된 UI 스토어에 저장하지 마세요.
