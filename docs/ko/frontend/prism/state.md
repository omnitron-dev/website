---
id: "ko/frontend/prism/state"
slug: "/ko/docs/frontend/prism/state"
title: "상태 및 영속성"
description: "로컬 UI 스토어, 영속화된 환경설정, 마이그레이션 및 서버 상태와의 경계를 다룹니다."
locale: "ko"
canonicalId: "frontend/prism/state"
canonicalSha256: "98573e8437ba6b5e"
---

# 상태 및 영속성 {#state-and-persistence}

`@omnitron-dev/prism/state`에서 스토어 팩토리를 임포트하세요. 이 팩토리들은 Immer 업데이트,
선택적 영속성(persistence) 및 DevTools 연동을 통해 Zustand를 감쌉니다. 로컬 인터페이스
상태에는 이러한 스토어를 사용하세요. 원격 쿼리 결과는 갱신 및 무효화 규칙을 소유하는
[Netron의 쿼리 캐시](../netron/caching.md)에 보관하세요.

## 스토어 선택 {#choose-a-store}

| 팩토리 | 용도 | 영속성 |
| --- | --- | --- |
| `createUIStore(initializer, name)` | 패널, 선택 상태 및 일시적 컨트롤 | 비활성화 |
| `createPrismStore(initializer, options)` | 미들웨어를 명시적으로 선택하는 스토어 | `options.persist`를 통한 선택적 활성화 |
| `createPersistedStore(initializer, name, persistOptions?)` | 새로고침 후에도 유지되는 환경설정 | 활성화; `persist` API 노출 |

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

React 외부에서는 반환된 스토어의 `getState()`와 `subscribe()`를 사용하세요.
소비자가 해제될 때 구독 해제 함수를 호출하세요.

## 내장 스토어 {#built-in-stores}

| 훅 | 역할 |
| --- | --- |
| `useSettingsStore` | 테마 환경설정, 밀도, 내비게이션 및 애플리케이션 설정 |
| `useThemeStore` | 독립형 테마 스토어; `PrismProvider` 트리에 대해 두 번째 진실 공급원(source of truth)을 만들지 마세요 |
| `useUIStore` | 공유 인터페이스 상태 |
| `useAuthStore` | 로컬 인증 표현 상태 |

각 스토어는 훅이 아닌 별칭인 `settingsStore`, `themeStore`, `uiStore`, `authStore`도
내보냅니다. 프로바이더 기반 애플리케이션의 경우 [테마 가이드](./theme.md)를 따라
`useSettingsStore`를 업데이트하세요. 브라우저 스토어의 인증 상태는 서버 접근을 강제하지
않으므로, RPC 세션에는 [Netron 인증 프로바이더](../netron/auth.md)를 사용하세요.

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

영속화된 팩토리는 스토리지를 사용할 수 없을 때 발생하는 오류를 포착합니다. 기본
마이그레이션은 이름과 기본 형태가 현재 기본값과 여전히 일치하는 필드를 유지합니다.
변경된 도메인 모델에는 명시적 마이그레이션이 필요합니다. 원시 타입이 일치한다고 해서
의미론적 호환성이 보장되지는 않습니다.

`persist` 인터페이스는 `hasHydrated`, `rehydrate`, `clearStorage`, `onHydrate`,
`onFinishHydration`, `getOptions`, `setOptions`를 포함합니다. 환경설정에 의존하는
화면을 렌더링하기 전에 하이드레이션(hydration) 여부를 확인하고, 마운트 해제 시
하이드레이션 리스너를 정리하세요.

구조화된 마이그레이션을 위해 같은 하위 경로에서 `runMigrations`,
`createVersionedStorage`, `createVersionedPersistOptions`, `createMigration`,
`createRenameMigration`, `createAddFieldMigration`, `createRemoveFieldMigration`,
`createTransformMigration`을 내보냅니다. `validateMigrations`와 `getMigrationInfo`는
마이그레이션 체인을 검사하는 데 도움이 됩니다. `exportSettings`, `importSettings`,
`checkSettingsVersion`, `clearSettings`, `createSettingsValidator`는 환경설정
가져오기 및 복구를 지원합니다. 각 항목의 최신 시그니처는
[API 인덱스](../../reference/api-index.mdx)를 참조하세요.

## 서버 렌더링과 테스트 {#server-rendering-and-tests}

서버에서는 요청별 스토어를 생성하세요. 그렇지 않으면 모듈 수준의 가변 스토어가 요청 간에
사용자 상태를 공유할 수 있습니다. 브라우저 영속성은 하이드레이션 이후에만 사용할 수
있습니다. 양쪽 모두에서 안정적인 초기 상태를 렌더링한 다음 영속화된 환경설정을 적용하세요.

초기 상태, 액션, 새로고침, 버전 업그레이드 및 스토리지 사용 불가 상황을 테스트하세요.
격리된 스토리지 키를 사용하고 테스트 사이에 스토어를 초기화하세요. 비밀번호, 비공개 키
또는 권한에 대한 권위 있는 판단을 영속화된 UI 스토어에 절대 저장하지 마세요.
