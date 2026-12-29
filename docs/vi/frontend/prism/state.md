---
id: "vi/frontend/prism/state"
slug: "/vi/docs/frontend/prism/state"
title: "Trạng thái và lưu trữ bền vững"
description: "Các store UI cục bộ, tùy chọn được lưu trữ bền vững, migration và ranh giới với trạng thái phía máy chủ."
locale: "vi"
canonicalId: "frontend/prism/state"
canonicalSha256: "e8c907bb68139eba"
---

# Trạng thái và lưu trữ bền vững {#state-and-persistence}

Import các store factory từ `@omnitron-dev/prism/state`. Chúng bọc Zustand với cơ chế cập nhật Immer, tùy chọn lưu trữ bền vững và tích hợp DevTools. Hãy sử dụng các store này cho trạng thái giao diện cục bộ. Giữ kết quả truy vấn từ xa trong [bộ nhớ đệm truy vấn của Netron](../netron/caching.md), nơi quản lý các quy tắc làm mới và vô hiệu hóa của chúng.

## Chọn một store {#choose-a-store}

| Factory | Dùng cho | Lưu trữ bền vững |
| --- | --- | --- |
| `createUIStore(initializer, name)` | Các panel, vùng chọn và điều khiển tạm thời | Đã tắt |
| `createPrismStore(initializer, options)` | Store với các lựa chọn middleware tường minh | Bật tùy chọn thông qua `options.persist` |
| `createPersistedStore(initializer, name, persistOptions?)` | Các tùy chọn được giữ lại qua các lần tải lại trang | Đã bật; cung cấp API `persist` |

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

Đọc phần dữ liệu nhỏ nhất cần thiết trong một component:

```tsx
function SelectionLabel() {
  const selectedId = useSelection((state) => state.selectedId);
  return <span>{selectedId ?? 'Nothing selected'}</span>;
}
```

Bên ngoài React, hãy dùng `getState()` và `subscribe()` của store được trả về. Gọi hàm hủy đăng ký (unsubscribe) khi bên tiêu thụ bị hủy. Bọc bất kỳ store nào bằng `createSelectors(store)` để tự động tạo các selector hook `.use.<field>()` có định kiểu. Theo mặc định, `createPrismStore` thêm tiền tố cho khóa lưu trữ bền vững là `prism-${name}` trừ khi bạn ghi đè khóa thông qua `persist.name`; cũng lưu ý rằng `options.devtools` mặc định là `true` bất cứ khi nào `typeof window !== 'undefined'` (bao gồm cả bản dựng production trừ khi bạn đặt tường minh `devtools: false`). Trên các store lưu trữ bền vững do `createPersistedStore` trả về, hãy gọi `store.initializeDefaults(defaults)` (ví dụ: `useSettingsStore.initializeDefaults(defaults)`) cùng với `getDefaultSettings()` khi khởi tạo các giá trị cài đặt mặc định.

## Các store tích hợp sẵn {#built-in-stores}

| Hook | Trách nhiệm |
| --- | --- |
| `useSettingsStore` | Tùy chọn giao diện (theme), mật độ hiển thị, `fontSize` (giới hạn trong khoảng `12`–`20`), `sidebarCollapsed` (`setSidebarCollapsed` / `getSidebarCollapsed`), `tableRowsPerPage` (`setTableRowsPerPage` / `getTableRowsPerPage`), `updateSettings`, `reset` và `canReset` |
| `useThemeStore` | Store giao diện độc lập (`@deprecated`); không tạo nguồn dữ liệu chuẩn thứ hai cho một cây `PrismProvider` |
| `useUIStore` | Trạng thái giao diện dùng chung |
| `useAuthStore` | Trạng thái hiển thị xác thực cục bộ (bắt đầu với `status: 'loading'` và chỉ lưu trữ bền vững `{ status, sessionId }` thông qua `partialize`) |

Mỗi store tích hợp sẵn cũng export một hook store đã được bọc bởi `createSelectors(...)` — `settingsStore`, `themeStore`, `uiStore` và `authStore` — cung cấp các React selector hook `.use.<field>()` được tạo tự động bên cạnh `.getState()` và `.subscribe()` khi dùng ngoài React. Đối với ứng dụng sử dụng provider, hãy làm theo [hướng dẫn giao diện](./theme.md) và cập nhật `useSettingsStore`. Trạng thái xác thực trong store của trình duyệt không thực thi quyền truy cập phía máy chủ; hãy sử dụng [Netron auth provider](../netron/auth.md) cho các phiên RPC.

## Lưu trữ bền vững các tùy chọn một cách có chủ đích {#persist-preferences-deliberately}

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

Factory lưu trữ bền vững bắt các lỗi khi bộ nhớ lưu trữ không khả dụng. Cơ chế migration mặc định của nó giữ lại các trường có tên và cấu trúc cơ bản vẫn khớp với các giá trị mặc định hiện tại. Một mô hình miền (domain model) đã thay đổi cần có một bước migration tường minh: việc khớp các kiểu nguyên thủy không đảm bảo tính tương thích về mặt ngữ nghĩa.

Giao diện `persist` bao gồm `hasHydrated`, `rehydrate`, `clearStorage`, `onHydrate`, `onFinishHydration`, `getOptions` và `setOptions`. Hãy kiểm tra quá trình hydrate trước khi render một màn hình phụ thuộc vào tùy chọn; hủy bỏ các listener theo dõi hydrate khi component bị unmount.

Đối với các migration có cấu trúc, cùng đường dẫn con (subpath) đó cũng export `runMigrations`, `createVersionedStorage`, `createVersionedPersistOptions`, `createMigration`, `createRenameMigration`, `createAddFieldMigration`, `createRemoveFieldMigration` và `createTransformMigration`. `validateMigrations` và `getMigrationInfo` giúp kiểm tra một chuỗi migration. `exportSettings`, `importSettings`, `checkSettingsVersion`, `clearSettings` và `createSettingsValidator` hỗ trợ nhập và khôi phục tùy chọn. Tham khảo [chỉ mục API](../../reference/api-index.mdx) để biết chữ ký hiện tại của từng hàm.

## Render phía máy chủ và kiểm thử {#server-rendering-and-tests}

Hãy tạo các store riêng biệt cho từng yêu cầu (request) trên máy chủ; nếu không, một store có thể thay đổi ở cấp module có thể chia sẻ trạng thái người dùng giữa các yêu cầu với nhau. Khả năng lưu trữ bền vững trên trình duyệt chỉ khả dụng sau khi hydrate. Hãy render một trạng thái khởi tạo ổn định ở cả hai phía, sau đó mới áp dụng các tùy chọn đã lưu trữ bền vững.

Hãy kiểm thử trạng thái khởi tạo, các action, việc tải lại trang, nâng cấp phiên bản và trường hợp bộ nhớ lưu trữ không khả dụng. Sử dụng các khóa lưu trữ cô lập và đặt lại (reset) các store giữa các bài kiểm thử. Không bao giờ lưu mật khẩu, khóa riêng tư hoặc quyết định phân quyền có thẩm quyền vào một UI store được lưu trữ bền vững.
