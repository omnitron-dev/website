---
id: "vi/frontend/prism/state"
slug: "/vi/docs/frontend/prism/state"
title: "Trạng thái và lưu trữ bền vững"
description: "Store giao diện cục bộ, tùy chọn được lưu bền vững, migration và ranh giới với trạng thái máy chủ."
locale: "vi"
canonicalId: "frontend/prism/state"
canonicalSha256: "abd74771073f6eff"
---

# Trạng thái và lưu trữ bền vững {#state-and-persistence}

Nhập các store factory từ `@omnitron-dev/prism/state`. Chúng bọc Zustand kèm cập nhật Immer, tùy chọn lưu trữ bền vững và tích hợp DevTools. Sử dụng các store này cho trạng thái giao diện cục bộ. Giữ kết quả truy vấn từ xa trong [bộ nhớ đệm truy vấn của Netron](../netron/caching.md), nơi quản lý các quy tắc làm mới và vô hiệu hóa dữ liệu.

## Chọn store phù hợp {#choose-a-store}

| Factory | Mục đích sử dụng | Lưu trữ bền vững |
| --- | --- | --- |
| `createUIStore(initializer, name)` | Bảng điều khiển, vùng chọn và các điều khiển tạm thời | Tắt |
| `createPrismStore(initializer, options)` | Store với các lựa chọn middleware tường minh | Bật tùy chọn qua `options.persist` |
| `createPersistedStore(initializer, name, persistOptions?)` | Các tùy chọn được giữ lại sau khi tải lại trang | Bật; cung cấp API `persist` |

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

Bên ngoài React, hãy dùng `getState()` và `subscribe()` của store được trả về. Gọi hàm hủy đăng ký khi bên tiêu thụ bị hủy. Bọc bất kỳ store nào bằng `createSelectors(store)` để tự động tạo các hook selector có kiểu dữ liệu là `.use.<field>()`. `createPrismStore` tự động thêm tiền tố `prism-${name}` cho khóa lưu trữ; hãy dùng `PersistedStore.initializeDefaults(defaults)` và `getDefaultSettings()` khi khởi tạo các giá trị cài đặt mặc định.

## Các store tích hợp sẵn {#built-in-stores}

| Hook | Trách nhiệm |
| --- | --- |
| `useSettingsStore` | Tùy chọn giao diện, mật độ hiển thị, điều hướng và cài đặt ứng dụng |
| `useThemeStore` | Store giao diện độc lập; không tạo nguồn chân lý thứ hai cho cây `PrismProvider` |
| `useUIStore` | Trạng thái giao diện dùng chung |
| `useAuthStore` | Trạng thái hiển thị xác thực cục bộ |

Mỗi store cũng xuất ra một bí danh không phải hook: `settingsStore`, `themeStore`, `uiStore` và `authStore`. Đối với ứng dụng có provider bọc ngoài, hãy làm theo [hướng dẫn giao diện](./theme.md) và cập nhật `useSettingsStore`. Trạng thái xác thực trong store trình duyệt không thực thi quyền truy cập phía máy chủ; hãy sử dụng [provider xác thực của Netron](../netron/auth.md) cho các phiên RPC.

## Lưu trữ tùy chọn một cách có chủ đích {#persist-preferences-deliberately}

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

Factory lưu trữ bền vững sẽ bắt các lỗi khi bộ nhớ không khả dụng. Migration mặc định của nó giữ lại những trường có tên và cấu trúc cơ bản vẫn khớp với giá trị mặc định hiện tại. Khi mô hình miền thay đổi, bạn cần viết migration tường minh: việc trùng kiểu dữ liệu nguyên thủy không đồng nghĩa với tương thích về mặt ngữ nghĩa.

Giao diện `persist` bao gồm `hasHydrated`, `rehydrate`, `clearStorage`, `onHydrate`, `onFinishHydration`, `getOptions` và `setOptions`. Hãy kiểm tra trạng thái hydrate trước khi render màn hình phụ thuộc vào tùy chọn; hủy các listener hydrate khi component unmount.

Đối với các migration có cấu trúc, cùng subpath đó xuất ra `runMigrations`, `createVersionedStorage`, `createVersionedPersistOptions`, `createMigration`, `createRenameMigration`, `createAddFieldMigration`, `createRemoveFieldMigration` và `createTransformMigration`. `validateMigrations` và `getMigrationInfo` giúp kiểm tra chuỗi migration. `exportSettings`, `importSettings`, `checkSettingsVersion`, `clearSettings` và `createSettingsValidator` hỗ trợ nhập và khôi phục tùy chọn. Tra cứu [danh mục API](../../reference/api-index.mdx) để xem chữ ký hàm hiện tại của từng API.

## Render phía máy chủ và kiểm thử {#server-rendering-and-tests}

Hãy tạo store riêng cho từng request trên máy chủ; nếu không, một store có thể thay đổi ở cấp module có thể làm rò rỉ trạng thái người dùng giữa các request. Lưu trữ bền vững trên trình duyệt chỉ khả dụng sau khi hydrate. Hãy render một trạng thái khởi tạo ổn định ở cả hai phía, sau đó mới áp dụng các tùy chọn đã lưu.

Hãy kiểm thử trạng thái khởi tạo, các action, tải lại trang, nâng cấp phiên bản và trường hợp bộ nhớ không khả dụng. Sử dụng các khóa lưu trữ tách biệt và đặt lại store giữa các bài kiểm thử. Không bao giờ lưu mật khẩu, khóa riêng tư hoặc quyết định phân quyền có hiệu lực xác thực vào một store giao diện được lưu bền vững.
