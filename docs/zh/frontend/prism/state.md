---
id: "zh/frontend/prism/state"
slug: "/zh/docs/frontend/prism/state"
title: "状态与持久化"
description: "本地 UI store、持久化偏好设置、版本迁移以及与服务端状态的边界。"
locale: "zh"
canonicalId: "frontend/prism/state"
canonicalSha256: "98573e8437ba6b5e"
---

# 状态与持久化 {#state-and-persistence}

从 `@omnitron-dev/prism/state` 导入 store 工厂函数。它们对 Zustand 进行了封装，集成了 Immer 更新、可选的持久化以及 DevTools 支持。请使用这些 store 管理本地界面状态；远程查询结果则应保留在 [Netron 的查询缓存](../netron/caching.md) 中，由其负责刷新和失效规则。

## 选择 store {#choose-a-store}

| 工厂函数 | 适用场景 | 持久化 |
| --- | --- | --- |
| `createUIStore(initializer, name)` | 面板、选区和临时控件 | 禁用 |
| `createPrismStore(initializer, options)` | 需要显式选择中间件的 store | 通过 `options.persist` 按需启用 |
| `createPersistedStore(initializer, name, persistOptions?)` | 需要跨页面刷新保留的偏好设置 | 启用；暴露 `persist` API |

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

在组件中读取最小粒度的状态切片：

```tsx
function SelectionLabel() {
  const selectedId = useSelection((state) => state.selectedId);
  return <span>{selectedId ?? 'Nothing selected'}</span>;
}
```

在 React 外部，可使用返回的 store 上的 `getState()` 和 `subscribe()`。在消费方销毁时，请调用取消订阅函数。

## 内置 store {#built-in-stores}

| Hook | 职责 |
| --- | --- |
| `useSettingsStore` | 主题偏好、界面密度、导航及应用程序设置 |
| `useThemeStore` | 独立的主题 store；请勿为 `PrismProvider` 组件树创建第二个状态单一来源 |
| `useUIStore` | 共享的界面状态 |
| `useAuthStore` | 本地认证展示状态 |

每个 store 还导出了非 Hook 别名：`settingsStore`、`themeStore`、`uiStore` 和 `authStore`。对于由 Provider 驱动的应用程序，请遵循[主题指南](./theme.md)并更新 `useSettingsStore`。浏览器 store 中的认证状态并不能强制控制服务端访问权限；请使用 [Netron 认证提供器](../netron/auth.md) 管理 RPC 会话。

## 有意识地持久化偏好设置 {#persist-preferences-deliberately}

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

持久化工厂函数会捕获存储不可用的错误。其默认迁移逻辑会保留名称和基本结构仍与当前默认值相匹配的字段。如果领域模型发生变更，则需要编写显式迁移逻辑：基础类型匹配并不意味着语义兼容。

`persist` 接口包含 `hasHydrated`、`rehydrate`、`clearStorage`、`onHydrate`、`onFinishHydration`、`getOptions` 和 `setOptions`。在渲染依赖偏好设置的界面之前请先检查水合状态，并在组件卸载时销毁水合监听器。

针对结构化迁移，同一子路径还导出了 `runMigrations`、`createVersionedStorage`、`createVersionedPersistOptions`、`createMigration`、`createRenameMigration`、`createAddFieldMigration`、`createRemoveFieldMigration` 和 `createTransformMigration`。`validateMigrations` 和 `getMigrationInfo` 可用于检查迁移链。`exportSettings`、`importSettings`、`checkSettingsVersion`、`clearSettings` 和 `createSettingsValidator` 则用于支持偏好设置的导入与恢复。各个函数的当前签名请查阅 [API 索引](../../reference/api-index.mdx)。

## 服务端渲染与测试 {#server-rendering-and-tests}

在服务端请按请求创建独立的 store；否则模块级的可变 store 可能会在不同请求之间共享用户状态。浏览器持久化仅在客户端水合完成后才可用。请先在服务端和客户端渲染一致的初始状态，然后再应用持久化偏好设置。

测试应覆盖初始状态、action、重载、版本升级以及存储不可用等场景。请使用隔离的存储键，并在测试之间重置 store。切勿将密码、私钥或权威的权限判定结果存放在持久化的 UI store 中。
