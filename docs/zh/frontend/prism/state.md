---
id: "zh/frontend/prism/state"
slug: "/zh/docs/frontend/prism/state"
title: "状态与持久化"
description: "本地 UI Store、持久化偏好设置、版本迁移以及与服务端状态的边界。"
locale: "zh"
canonicalId: "frontend/prism/state"
canonicalSha256: "e8c907bb68139eba"
---

# 状态与持久化 {#state-and-persistence}

从 `@omnitron-dev/prism/state` 导入 Store 工厂函数。它们对 Zustand 进行了封装，提供 Immer 更新、可选持久化以及 DevTools 集成。这些 Store 用于管理本地界面状态；远程查询结果则应保留在 [Netron 的查询缓存](../netron/caching.md)中，由其负责刷新与失效规则。

## 选择 Store {#choose-a-store}

| 工厂函数 | 适用场景 | 持久化 |
| --- | --- | --- |
| `createUIStore(initializer, name)` | 面板、选中状态及临时控件 | 禁用 |
| `createPrismStore(initializer, options)` | 需要显式配置中间件的 Store | 通过 `options.persist` 按需启用 |
| `createPersistedStore(initializer, name, persistOptions?)` | 需在页面刷新后保留的偏好设置 | 启用；暴露 `persist` API |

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

在组件中只读取最小的切片：

```tsx
function SelectionLabel() {
  const selectedId = useSelection((state) => state.selectedId);
  return <span>{selectedId ?? 'Nothing selected'}</span>;
}
```

在 React 外部，可使用所返回 Store 的 `getState()` 和 `subscribe()`。在消费者销毁时，务必调用取消订阅函数。使用 `createSelectors(store)` 包装任意 Store，即可自动生成带类型提示的 `.use.<field>()` 选择器 Hook。默认情况下，`createPrismStore` 会将持久化键名加上 `prism-${name}` 前缀，除非你通过 `persist.name` 覆盖键名；另请注意，只要 `typeof window !== 'undefined'`，`options.devtools` 就会默认启用（设为 `true`），这同样适用于生产构建，除非你显式设置 `devtools: false`。对于 `createPersistedStore` 返回的持久化 Store，在初始化默认设置时，请结合 `getDefaultSettings()` 调用 `store.initializeDefaults(defaults)`（例如 `useSettingsStore.initializeDefaults(defaults)`）。

## 内置 Store {#built-in-stores}

| Hook | 职责 |
| --- | --- |
| `useSettingsStore` | 主题偏好、界面密度、`fontSize`（限制在 `12`–`20` 之间）、`sidebarCollapsed`（`setSidebarCollapsed` / `getSidebarCollapsed`）、`tableRowsPerPage`（`setTableRowsPerPage` / `getTableRowsPerPage`）、`updateSettings`、`reset` 以及 `canReset` |
| `useThemeStore` | 独立的主题 Store（`@deprecated`）；切勿为 `PrismProvider` 组件树创建第二个真实数据源 |
| `useUIStore` | 共享界面状态 |
| `useAuthStore` | 本地身份验证展示状态（初始为 `status: 'loading'`，并通过 `partialize` 仅持久化 `{ status, sessionId }`） |

每个内置 Store 还会同时导出一个经过 `createSelectors(...)` 包装的 Hook Store——即 `settingsStore`、`themeStore`、`uiStore` 和 `authStore`——在提供生成的 `.use.<field>()` React 选择器 Hook 的同时，也支持在 React 外部调用 `.getState()` 和 `.subscribe()`。对于基于 Provider 的应用，请遵循[主题指南](./theme.md)并更新 `useSettingsStore`。浏览器 Store 中的身份验证状态并不能强制执行服务端访问控制；请使用 [Netron 认证提供者](../netron/auth.md)管理 RPC 会话。

## 审慎持久化偏好设置 {#persist-preferences-deliberately}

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

持久化工厂函数会捕获存储不可用的错误。其默认迁移逻辑会保留字段名及基本结构仍与当前默认值匹配的字段。一旦领域模型发生变化，就必须编写显式迁移逻辑：基本类型匹配并不意味着语义兼容。

`persist` 接口包含 `hasHydrated`、`rehydrate`、`clearStorage`、`onHydrate`、`onFinishHydration`、`getOptions` 和 `setOptions`。在渲染依赖偏好设置的界面前，请先检查水合（hydration）状态；并在组件卸载时注销水合监听器。

对于结构化迁移，同一子路径还导出了 `runMigrations`、`createVersionedStorage`、`createVersionedPersistOptions`、`createMigration`、`createRenameMigration`、`createAddFieldMigration`、`createRemoveFieldMigration` 和 `createTransformMigration`。`validateMigrations` 和 `getMigrationInfo` 可用于检查迁移链。`exportSettings`、`importSettings`、`checkSettingsVersion`、`clearSettings` 和 `createSettingsValidator` 则支持偏好设置的导入与恢复。各个函数的最新签名请参阅 [API 索引](../../reference/api-index.mdx)。

## 服务端渲染与测试 {#server-rendering-and-tests}

在服务端应为每次请求创建独立的 Store；否则模块级的可变 Store 可能会在请求之间共享用户状态。浏览器持久化仅在水合完成后才可用。请先在客户端与服务端渲染一致的初始状态，然后再应用已持久化的偏好设置。

测试时应覆盖初始状态、Action 操作、页面重载、版本升级以及存储不可用的情况。请使用隔离的存储键名，并在测试之间重置 Store。切勿将密码、私钥或权威权限决策存入持久化的 UI Store 中。
