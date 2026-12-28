---
id: "ko/frontend/prism/state"
slug: "/ko/docs/frontend/prism/state"
title: "상태 및 영속성"
description: "로컬 UI 스토어, 영속화된 환경설정, 마이그레이션 및 서버 상태와의 경계입니다."
locale: "ko"
canonicalId: "frontend/prism/state"
canonicalSha256: "abd74771073f6eff"
---

# 상태 및 영속성 {#state-and-persistence}

`@omnitron-dev/prism/state`에서 스토어 팩토리를 가져옵니다. 이 팩토리들은 Zustand를 Immer 업데이트, 선택적 영속화 및 DevTools 통합으로 래핑합니다. 로컬 인터페이스 상태에는 이러한 스토어를 사용합니다. 원격 쿼리 결과는 새로고침 및 무효화 규칙을 관리하는 [Netron의 쿼리 캐시](../netron/caching.md)에 보관합니다.

## 스토어 선택 {#choose-a-store}

| 팩토리 | 용도 | 영속화 |
| --- | --- | --- |
| `createUIStore(initializer, name)` | 패널, 선택 항목 및 일시적 컨트롤 | 비활성화됨 |
| `createPrismStore(initializer, options)` | 명시적 미들웨어 선택이 있는 스토어 | `options.persist`를 통해 선택 활성화 |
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

컴포넌트에서는 필요한 최소 슬라이스만 읽습니다:

```tsx
function SelectionLabel() {
  const selectedId = useSelection((state) => state.selectedId);
  return <span>{selectedId ?? 'Nothing selected'}</span>;
}
```

React 외부에서는 반환된 스토어의 `getState()`와 `subscribe()`를 사용합니다. 소비자가 폐기(dispose)될 때는 구독 해제 함수를 호출합니다. 모든 스토어를 `createSelectors(store)`로 래핑하면 타입이 지정된 `.use.<field>()` 셀렉터 훅을 자동으로 생성할 수 있습니다. `createPrismStore`는 영속화 키에 자동으로 `prism-${name}` 접두사를 붙이며, 설정 기본값을 부트스트랩할 때는 `PersistedStore.initializeDefaults(defaults)`와 `getDefaultSettings()`를 사용합니다.

## 내장 스토어 {#built-in-stores}

| 훅 | 역할 |
| --- | --- |
| `useSettingsStore` | 테마 환경설정, 밀도, 내비게이션 및 애플리케이션 설정 |
| `useThemeStore` | 독립형 테마 스토어; `PrismProvider` 트리에 대해 두 번째 단일 진실 공급원(SSOT)을 만들지 마세요 |
| `useUIStore` | 공유 인터페이스 상태 |
| `useAuthStore` | 로컬 인증 프레젠테이션 상태 |

각 스토어는 훅이 아닌 별칭(`settingsStore`, `themeStore`, `uiStore`, `authStore`)도 함께 내보냅니다. 프로바이더 기반 애플리케이션에서는 [테마 가이드](./theme.md)를 따라 `useSettingsStore`를 업데이트합니다. 브라우저 스토어의 인증 상태는 서버 접근을 강제하지 않으므로, RPC 세션에는 [Netron 인증 프로바이더](../netron/auth.md)를 사용합니다.

## 환경설정의 의도적인 영속화 {#persist-preferences-deliberately}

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

영속화 팩토리는 스토리지를 사용할 수 없을 때 발생하는 오류를 포착합니다. 기본 마이그레이션은 이름과 기본 형태가 현재 기본값과 여전히 일치하는 필드를 유지합니다. 도메인 모델이 변경된 경우에는 명시적인 마이그레이션이 필요합니다. 원시 타입이 일치한다고 해서 의미적 호환성까지 보장되지는 않습니다.

`persist` 인터페이스에는 `hasHydrated`, `rehydrate`, `clearStorage`, `onHydrate`, `onFinishHydration`, `getOptions` 및 `setOptions`가 포함됩니다. 환경설정에 의존하는 화면을 렌더링하기 전에 하이드레이션(hydration) 여부를 확인하고, 언마운트 시 하이드레이션 리스너를 해제합니다.

구조화된 마이그레이션을 위해 동일한 서브패스에서 `runMigrations`, `createVersionedStorage`, `createVersionedPersistOptions`, `createMigration`, `createRenameMigration`, `createAddFieldMigration`, `createRemoveFieldMigration`, `createTransformMigration`을 내보냅니다. `validateMigrations`와 `getMigrationInfo`는 마이그레이션 체인을 검사하는 데 도움이 됩니다. `exportSettings`, `importSettings`, `checkSettingsVersion`, `clearSettings`, `createSettingsValidator`는 환경설정 가져오기 및 복구를 지원합니다. 각 함수의 최신 시그니처는 [API 색인](../../reference/api-index.mdx)을 참조하세요.

## 서버 렌더링 및 테스트 {#server-rendering-and-tests}

서버에서는 요청별 스토어를 생성합니다. 그렇지 않으면 모듈 수준의 가변 스토어가 요청 간에 사용자 상태를 공유할 수 있습니다. 브라우저 영속화는 하이드레이션 이후에만 사용할 수 있습니다. 양쪽 모두에서 안정적인 초기 상태를 렌더링한 다음, 영속화된 환경설정을 적용합니다.

초기 상태, 액션, 새로고침, 버전 업그레이드 및 스토리지 사용 불가 상황을 테스트합니다. 격리된 스토리지 키를 사용하고 테스트 간에 스토어를 초기화합니다. 비밀번호, 개인 키 또는 권한이 부여된 최종 접근 제어 결정은 절대 영속화된 UI 스토어에 저장하지 마세요.
