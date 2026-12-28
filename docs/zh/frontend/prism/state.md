---
id: "zh/frontend/prism/state"
slug: "/zh/docs/frontend/prism/state"
title: "状态与持久化"
description: "本地 UI Store、持久化偏好设置、迁移以及与服务端状态的边界。"
locale: "zh"
canonicalId: "frontend/prism/state"
canonicalSha256: "abd74771073f6eff"
---

# 状态与持久化 {#state-and-persistence}

从 `@omnitron-dev/prism/state` 导入 Store 工厂函数。它们对 Zustand 进行了封装，提供 Immer 更新、可选的持久化以及 DevTools 集成。请将这些 Store 用于本地界面状态；将远程查询结果保留在[Netron 的查询缓存](../netron/caching.md)中，由其负责刷新和失效规则。

## 选择 Store {#choose-a-store}

| 工厂函数 | 适用场景 | 持久化 |
| --- | --- | --- |
| `createUIStore(initializer, name)` | 面板、选择状态和临时控件 | 禁用 |
| `createPrismStore(initializer, options)` | 需要显式选择中间件的 Store | 通过 `options.persist` 按需启用 |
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

在组件中读取最小的状态切片：

```tsx
function SelectionLabel() {
  const selectedId = useSelection((state) => state.selectedId);
  return <span>{selectedId ?? 'Nothing selected'}</span>;
}
```

在 React 之外，使用返回 Store 的 `getState()` 和 `subscribe()`。在消费方销毁时调用取消订阅函数。使用 `createSelectors(store)` 包装任意 Store，即可自动生成带类型的 `.use.<field>()` 选择器 Hook。`createPrismStore` 会自动为持久化键添加 `prism-${name}` 前缀；在初始化默认设置时，请使用 `PersistedStore.initializeDefaults(defaults)` 和 `getDefaultSettings()`。

## 内置 Store {#built-in-stores}

| Hook | 职责 |
| --- | --- |
| `useSettingsStore` | 主题偏好、界面密度、导航及应用设置 |
| `useThemeStore` | 独立主题 Store；切勿为 `PrismProvider` 组件树创建第二个单一数据源 |
| `useUIStore` | 共享界面状态 |
| `useAuthStore` | 本地认证展示状态 |

每个内置 Store 还导出了非 Hook 别名：`settingsStore`、`themeStore`、`uiStore` 和 `authStore`。对于由 Provider 驱动的应用，请遵循[主题指南](./theme.md)并更新 `useSettingsStore`。浏览器 Store 中的认证状态并不强制执行服务端访问控制；请使用 [Netron 认证 Provider](../netron/auth.md) 来管理 RPC 会话。

## 审慎地持久化偏好设置 {#persist-preferences-deliberately}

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

持久化工厂函数会捕获存储不可用错误。其默认迁移逻辑会保留名称和基本结构仍与当前默认值匹配的字段。如果领域模型发生变更，则需要显式编写迁移：仅基础类型匹配并不意味着语义兼容。

`persist` 接口包含 `hasHydrated`、`rehydrate`、`clearStorage`、`onHydrate`、`onFinishHydration`、`getOptions` 和 `setOptions`。在渲染依赖偏好设置的界面之前，请先检查水合（hydration）状态；并在组件卸载时销毁水合监听器。

对于结构化迁移，同一子路径还导出了 `runMigrations`、`createVersionedStorage`、`createVersionedPersistOptions`、`createMigration`、`createRenameMigration`、`createAddFieldMigration`、`createRemoveFieldMigration` 和 `createTransformMigration`。`validateMigrations` 和 `getMigrationInfo` 有助于检查迁移链。`exportSettings`、`importSettings`、`checkSettingsVersion`、`clearSettings` 和 `createSettingsValidator` 则支持偏好设置的导入与恢复。有关各项当前的完整签名，请参阅 [API 索引](../../reference/api-index.mdx)。

## 服务端渲染与测试 {#server-rendering-and-tests}

在服务端请创建请求作用域的 Store；否则模块级的可变 Store 可能会在不同请求之间共享用户状态。浏览器持久化仅在水合完成后才可用。请先在服务端和客户端渲染一致的初始状态，然后再应用持久化的偏好设置。

请对初始状态、action 操作、页面刷新、版本升级以及存储不可用场景进行测试。在测试之间使用隔离的存储键并重置 Store。切勿在持久化的 UI Store 中存放密码、私钥或权威权限判定结果。
