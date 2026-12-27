---
id: "vi/frontend/prism/state"
slug: "/vi/docs/frontend/prism/state"
title: "Trạng thái và lưu trữ bền vững"
description: "Store giao diện cục bộ, tùy chọn được lưu bền vững, di trú dữ liệu và ranh giới với trạng thái máy chủ."
locale: "vi"
canonicalId: "frontend/prism/state"
canonicalSha256: "98573e8437ba6b5e"
---

# Trạng thái và lưu trữ bền vững {#state-and-persistence}

Import các factory store từ `@omnitron-dev/prism/state`. Chúng bao bọc Zustand
cùng với cơ chế cập nhật qua Immer, lưu trữ bền vững tùy chọn và tích hợp
DevTools. Hãy dùng các store này cho trạng thái giao diện cục bộ. Giữ kết quả
truy vấn từ xa trong [bộ nhớ đệm truy vấn của Netron](../netron/caching.md), nơi
quản lý các quy tắc làm mới và vô hiệu hóa dữ liệu của chúng.

## Chọn store phù hợp {#choose-a-store}

| Factory | Mục đích sử dụng | Lưu trữ bền vững |
| --- | --- | --- |
| `createUIStore(initializer, name)` | Bảng điều khiển, vùng chọn và các điều khiển tạm thời | Đã tắt |
| `createPrismStore(initializer, options)` | Một store với các lựa chọn middleware tường minh | Bật tùy chọn qua `options.persist` |
| `createPersistedStore(initializer, name, persistOptions?)` | Các tùy chọn được giữ lại sau khi tải lại trang | Đã bật; cung cấp API `persist` |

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

Bên ngoài React, sử dụng `getState()` và `subscribe()` của store trả về. Hãy gọi
hàm hủy đăng ký khi bên tiêu thụ bị giải phóng.

## Các store tích hợp sẵn {#built-in-stores}

| Hook | Trách nhiệm |
| --- | --- |
| `useSettingsStore` | Tùy chọn giao diện, mật độ hiển thị, điều hướng và cài đặt ứng dụng |
| `useThemeStore` | Store giao diện độc lập; không tạo nguồn chân lý thứ hai cho một cây `PrismProvider` |
| `useUIStore` | Trạng thái giao diện dùng chung |
| `useAuthStore` | Trạng thái trình bày xác thực cục bộ |

Mỗi hook cũng xuất ra một bí danh không phải hook: `settingsStore`,
`themeStore`, `uiStore` và `authStore`. Đối với ứng dụng sử dụng provider, hãy
làm theo [hướng dẫn giao diện](./theme.md) và cập nhật `useSettingsStore`.
Trạng thái xác thực trong store trình duyệt không thực thi quyền truy cập trên
máy chủ; hãy dùng [nhà cung cấp xác thực Netron](../netron/auth.md) cho các
phiên RPC.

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

Factory lưu trữ bền vững tự động bắt các lỗi bộ nhớ không khả dụng. Cơ chế di
trú mặc định của nó giữ lại các trường có tên và cấu trúc cơ bản vẫn khớp với
giá trị mặc định hiện tại. Một mô hình miền đã thay đổi cần có bước di trú
tường minh: việc khớp các kiểu nguyên thủy không đảm bảo tính tương thích về
mặt ngữ nghĩa.

Giao diện `persist` bao gồm `hasHydrated`, `rehydrate`, `clearStorage`,
`onHydrate`, `onFinishHydration`, `getOptions` và `setOptions`. Hãy kiểm tra
trạng thái hydration trước khi kết xuất màn hình phụ thuộc vào tùy chọn người
dùng; giải phóng các trình lắng nghe hydration khi unmount.

Đối với các bước di trú có cấu trúc, cùng đường dẫn con này xuất ra
`runMigrations`, `createVersionedStorage`, `createVersionedPersistOptions`,
`createMigration`, `createRenameMigration`, `createAddFieldMigration`,
`createRemoveFieldMigration` và `createTransformMigration`.
`validateMigrations` và `getMigrationInfo` giúp kiểm tra chuỗi di trú.
`exportSettings`, `importSettings`, `checkSettingsVersion`, `clearSettings` và
`createSettingsValidator` hỗ trợ nhập và khôi phục tùy chọn. Hãy tham khảo
[chỉ mục API](../../reference/api-index.mdx) để biết chữ ký hiện hành của từng
hàm.

## Kết xuất phía máy chủ và kiểm thử {#server-rendering-and-tests}

Tạo các store riêng theo từng yêu cầu trên máy chủ; nếu không, một store có thể
thay đổi ở cấp module có thể làm lộ trạng thái người dùng giữa các yêu cầu với
nhau. Bộ nhớ bền vững trên trình duyệt chỉ khả dụng sau khi hydration. Hãy kết
xuất một trạng thái khởi tạo ổn định ở cả hai phía, sau đó mới áp dụng các tùy
chọn đã lưu.

Kiểm thử trạng thái khởi tạo, các action, tải lại trang, nâng cấp phiên bản và
trường hợp bộ nhớ không khả dụng. Sử dụng các khóa lưu trữ cô lập và đặt lại
các store giữa các bài kiểm thử. Tuyệt đối không lưu mật khẩu, khóa riêng tư hay
quyết định phân quyền có thẩm quyền vào một UI store lưu trữ bền vững.
