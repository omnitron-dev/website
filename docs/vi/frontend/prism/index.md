---
sidebar_position: 1
id: "vi/frontend/prism/index"
slug: "/vi/docs/frontend/prism"
title: "Tổng quan"
description: "Hệ thống thiết kế cho frontend React trong môi trường production — MUI v9 + Prism."
locale: "vi"
canonicalId: "frontend/prism/index"
canonicalSha256: "7fb0161d9c03dbd3"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> là hệ thống thiết kế. Các component được dựng sẵn, nhận biết theme và trọn bộ khối UI để xây dựng frontend React trong môi trường production — được xây dựng trên **MUI v9** + **React 19**, tích hợp sẵn **react-hook-form + zod**, sẵn sàng cho **Vite / Next / Remix** ngay khi cài đặt.

```bash
pnpm add @omnitron-dev/prism
```

Đối với React Server Components, hãy đặt các provider và component Prism có tương tác ở ranh giới client. Các entry point UI được phát hành đều khai báo `"use client"`. Hãy import trực tiếp `@omnitron-dev/prism/http` cho các lời gọi HTTP phía server.

:::tip{title="Các mẫu chuẩn của React 19 + MUI v9"}
Prism sử dụng các mẫu mới nhất từ cả hai thư viện nền tảng:

- **Không dùng `forwardRef`** — React 19 truyền `ref` trực tiếp qua props, vì vậy mọi component đều nhận `ref` như một prop thông thường.
- **API `slotProps`** — giải pháp thay thế trong v9 cho các nhóm prop cũ `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` / `BackdropProps={...}` / `componentsProps={...}`.
- **`<Grid>` thống nhất với `size={{ xs, sm, md }}`** — cú pháp rút gọn `<Grid item xs={...}>` của v1 không còn nữa.
- **Các class vị trí cho nhóm điều khiển** — `ToggleButtonGroup` và `ButtonGroup` đánh dấu các phần tử con bằng `firstButton` / `middleButton` / `lastButton`; phần ghi đè theme nhắm vào các class này thay cho bộ chọn anh em `:not(:first-of-type)` đã lỗi thời.

Xem [Components → Refs (React 19)](./components.md#refs-react-19) và [Components → Slot props của MUI v9](./components.md#mui-v9-slot-props) để có bảng tra cứu nhanh cho việc chuyển đổi ở phía ứng dụng sử dụng.
:::

## Ba tầng API {#three-layers-of-api}

```mermaid
flowchart LR
  Blocks[Blocks<br/>full-page composites]
  Layouts[Layouts<br/>shell + slots]
  Components[Components<br/>composable widgets]
  Core[Core primitives<br/>theme, providers, types]

  Blocks --> Layouts
  Blocks --> Components
  Layouts --> Components
  Components --> Core
  Layouts --> Core
```

Chọn cấp độ phù hợp với nhu cầu của bạn:

- [**Blocks**](./blocks.md) — sao chép một `<DashboardBlock>`, điền vào các slot và xuất bản một màn hình.
- [**Layouts**](./layouts.md) — tự làm chủ phần định tuyến (routing); dùng `<DashboardLayout>` làm khung giao diện.
- [**Components**](./components.md) — tự lắp ghép từ `<Card>` / `<Table>` / `<Drawer>`.
- [**Theme**](./theme.md) — bảng màu, kiểu chữ, đổ bóng, mật độ hiển thị, chế độ tối.
- [**Forms**](./forms.md) — form nhận biết schema với `<Field>` + `SchemaProvider`.
- [**Danh mục Hooks**](./hooks-catalog.md) — toàn bộ 48 React hook.
- [**Maps**](./maps.md) — bản đồ MapLibre tự lưu trữ (self-hosted), điểm đánh dấu, bộ chọn điểm và lớp phủ vùng.

## Các export theo đường dẫn con {#subpath-exports}

Các subpath công khai là những package export được khai báo tường minh kèm phần khai báo JavaScript và TypeScript tương ứng. Ví dụ, `./components/card`, `./components/table`, `./components/tabs`, `./components/chart` và `./components/map` đều khả dụng. Bản thân một thư mục mã nguồn không tự tạo ra đường dẫn import công khai; không có wildcard component export.

Các named import từ gốc gói hoặc `./components` sẽ loại bỏ những module component không được sử dụng. Việc import `Card` không giữ lại trình soạn thảo, bản đồ hay engine biểu đồ. Hãy chọn một subpath công khai khi nó giúp ranh giới lazy-loading của một route rõ ràng hơn. Trình soạn thảo, bản đồ, tài liệu nghiên cứu và bộ chọn emoji nên được tải cùng với các route sử dụng chúng.

Hãy import tường minh các entry `styles.css` đã được tài liệu hóa cho những component cần CSS; các stylesheet này vẫn giữ hiệu ứng phụ (side-effectful) và được bảo toàn qua quá trình tối ưu hóa production. Việc đăng ký locale cho lịch được giữ cùng với component của nó. CI build các ứng dụng sử dụng từ gói archive thực tế và kiểm chứng cả việc loại bỏ dependency không dùng lẫn việc bảo toàn các dependency của lịch, bản đồ và stylesheet. Chạy `pnpm check:packages` sau khi build workspace để lặp lại kiểm tra này. Hãy đo kích thước các chunk cuối cùng của ứng dụng một cách độc lập: kích thước phụ thuộc vào các component được chọn, các peer dependency và ranh giới route.


| Subpath | Thành phần được export |
| ------- | ---------------------- |
| `@omnitron-dev/prism` | Named import trên toàn bộ API công khai; các module không dùng được loại bỏ |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, bảng màu, kiểu chữ, đổ bóng, preset |
| `@omnitron-dev/prism/core` | `<PrismProvider>`, `<ProviderStack>`, các thành phần cơ sở của context |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>` |
| `@omnitron-dev/prism/components` | Named import từ danh mục component |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable` |
| `@omnitron-dev/prism/components/map` | Bản đồ MapLibre, điểm đánh dấu, lớp (layer) và tìm kiếm địa điểm |
| `@omnitron-dev/prism/components/editor` | Riêng `<Editor>`, dưới dạng chunk độc lập |
| `@omnitron-dev/prism/components/emoji-picker` | Riêng `<EmojiPicker>` — bộ dữ liệu nặng ~80 kB gz |
| `@omnitron-dev/prism/forms` | Các helper tạo form nhận biết schema |
| `@omnitron-dev/prism/hooks` | 48 React hook |
| `@omnitron-dev/prism/state` | Store factory dựa trên Zustand |
| `@omnitron-dev/prism/accessibility` | Provider mô phỏng thị giác và các điều khiển |
| `@omnitron-dev/prism/netron` | Các binding xác thực/UI cho Netron đã nối sẵn |
| `@omnitron-dev/prism/http` | Các helper cho HTTP fetcher |
| `@omnitron-dev/prism/cli` | Các helper CLI (được dùng bởi tệp thực thi `prism`) |

Tree-shaking hoạt động trên mọi subpath — hãy import phạm vi nhỏ nhất mà bundler của bạn cần.

## Cấu hình tối thiểu {#minimum-wiring}

<PrismExample example="tabs" hydrate="visible" locale="vi" />

```tsx
import { PrismProvider } from '@omnitron-dev/prism/core';

function App() {
  return (
    <PrismProvider
      defaultSettings={{ mode: 'dark', preset: 'midnight', primaryColor: '#7c4dff' }}
    >
      <Outlet />
    </PrismProvider>
  );
}
```

`<PrismProvider>` tự xây dựng theme — bạn không cần gọi `createPrismTheme()` rồi truyền vào, và cũng không có prop `theme` nào để nhận nó. Provider này đọc settings store (được lưu bền vững để lựa chọn của người dùng còn nguyên sau khi tải lại trang), dùng `defaultSettings` làm giá trị dự phòng cho những mục chưa thiết lập, phân giải `mode: 'system'` theo tùy chọn của hệ điều hành và gọi `createPrismTheme()` với kết quả đó. Console của Omnitron cung cấp `mode`, `preset` và `direction` thông qua giao diện thiết lập này.

`defaultSettings` chấp nhận `mode`, `preset`, `direction`, `primaryColor`, `contrast`, `fontSize`, `fontFamily` và `navLayout`. Đối với các tùy chỉnh sâu ở cấp độ MUI, hãy dùng `themeOverrides`, phần này sẽ được gộp vào theme được tạo ra; `config` mang các cấu hình không thuộc theme. `createPrismTheme()` được export để tạo theme bên ngoài provider (một cây MUI độc lập, một snapshot test), chứ không phải để truyền ngược vào provider.

Bên cạnh theme, provider còn thiết lập `ThemeProvider` của MUI, `CssBaseline`, snackbar host, icon registry và localization context (`dateAdapterLocale`, `dateLocaleText`).

Đối với các ứng dụng phức tạp hơn, hãy dùng `<ProviderStack>` để xếp lớp nhiều provider một cách gọn gàng:

```tsx
<ProviderStack
  providers={[
    [QueryClientProvider, { client: queryClient }],
    [AuthProvider,         { client: authClient }],
    [PrismProvider,        { defaultSettings: { mode: 'dark', preset: 'midnight' } }],
    [RouterProvider,       { router }],
  ]}
>
  <Outlet />
</ProviderStack>
```

## Quản lý state — `createPrismStore` / `createPersistedStore` {#state-management--createprismstore--createpersistedstore}

Prism cung cấp sẵn các store factory dựa trên Zustand (tích hợp sẵn Immer + DevTools + tùy chọn lưu trữ localStorage). Dùng `createPrismStore` cho state thông thường và `createPersistedStore` cho state lưu bền vững có hỗ trợ migration theo phiên bản:

```tsx
import { createPrismStore } from '@omnitron-dev/prism/state';

interface UIState {
  sidebarOpen: boolean;
  toggleSidebar: () => void;
}

// Immer middleware is enabled — mutate `state` directly in `set`.
export const useUIStore = createPrismStore<UIState, Pick<UIState, 'sidebarOpen'>>((set) => ({
  sidebarOpen:   true,
  toggleSidebar: () => set((s) => { s.sidebarOpen = !s.sidebarOpen; }),
}), {
  name:    'ui-store',
  persist: { partialize: (s) => ({ sidebarOpen: s.sidebarOpen }) },
});
```

Đối với các tùy chọn lưu bền vững có migration, hãy truyền `version` cùng với một callback `migrate` thông qua các tùy chọn persist:

```tsx
import { createPersistedStore } from '@omnitron-dev/prism/state';

export const useSettings = createPersistedStore<SettingsState>(
  (set) => ({ /* … */ }),
  'settings',                       // store name (positional)
  {
    version: 2,
    migrate: (persisted, version) => {
      // version-aware migration
      return persisted as SettingsState;
    },
  },
);
```

Khi bạn tăng `version`, state đã lưu từ các phiên bản cũ sẽ đi qua `migrate` trước khi được áp dụng. (Xem thêm các helper thiết lập theo phiên bản trong `@omnitron-dev/prism/state`.)

## Trợ năng {#accessibility}

`@omnitron-dev/prism/accessibility` export tính năng mô phỏng thị giác thông qua `VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` và `getVisionModeStyles`. Xem [Trợ năng](./accessibility.md) để biết bề mặt API thực tế và quy trình kiểm chứng ở cấp độ ứng dụng.

## Tích hợp Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Các binding xác thực + UI đã nối sẵn dành cho những ứng dụng giao tiếp với backend Titan thông qua Netron:

```tsx
import { NetronProvider, createNetronClient }
  from '@omnitron-dev/prism/netron';

const client = createNetronClient({ transport: 'http', url: '/api' });

function App() {
  return (
    <NetronProvider client={client}>
      <Outlet />
    </NetronProvider>
  );
}
```

Đối với cấu hình đa backend:

```tsx
import { createMultiBackendClient, MultiBackendProvider }
  from '@omnitron-dev/prism/netron';

const client = createMultiBackendClient({
  baseUrl: '',
  backends: {
    main:    { path: '/api/main' },
    storage: { path: '/api/storage' },
    realtime:{ path: '/api/realtime' },
  },
  defaultBackend: 'main',
});

<MultiBackendProvider client={client} autoConnect>
  <Outlet />
</MultiBackendProvider>
```

Các binding này export lại các hook của `@omnitron-dev/netron-react` — xem [netron/react](../netron/react.md) để tham khảo đầy đủ danh sách hook.

## CLI — tệp thực thi `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI sử dụng các template từ `templates/` (được đóng gói kèm theo package) cùng với schema trong `registry.json` cho metadata của các component hiện có.

## Thực hành tốt nhất {#best-practices}

- **Chọn tầng nhỏ nhất.** Một [`<DashboardBlock>`](./blocks.md) nhanh hơn việc tự ghép từ 12 component, nhưng sẽ ràng buộc bạn vào API prop của nó. Hãy chuyển xuống [`<DashboardLayout>`](./layouts.md) + các component khi bạn cần sự linh hoạt.
- **Chỉ dùng một `<PrismProvider>` cho mỗi ứng dụng.** Nhiều provider sẽ tạo ra các snackbar host trùng lặp và làm rối context của theme.
- **Sử dụng các entry point đã khai báo.** Tra cứu [chỉ mục API](../../reference/api-index.mdx); các đường dẫn tùy ý cho từng component không được phát hành.
- **Dùng form định hướng theo schema.** [`<Field>` + `SchemaProvider`](./forms.md) mang lại trải nghiệm người dùng nhất quán mà không cần viết code lặp cho từng trường.
- **Hiển thị lỗi form trực tiếp bằng `<FormAlert>`**; chỉ dành thông báo nổi (`<Snackbar>`) cho các sự kiện nền mang tính nhất thời.
- **Ưu tiên `createPrismStore` / `createPersistedStore` thay cho Zustand thuần** đối với mọi state cần lưu bền vững — các helper thiết lập theo phiên bản sẽ xử lý phần migration.

### Hướng dẫn chuyên sâu {#further-guides}

- [State và lưu bền vững](./state.md) — các store, hydration và migration.
- [HTTP client](./http.md) — các request REST, hủy bỏ (cancellation) và interceptor.
- [Component CLI](./cli.md) — sao chép và bảo trì mã nguồn component cục bộ.
- [Chỉ mục API](../../reference/api-index.mdx) — mọi public export được khai báo.

## Xem thêm {#see-also}

- [Danh mục Components](./components.md) — hơn 50 widget kèm props + ví dụ
- [Blocks](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`
- [Layouts](./layouts.md) — ba khung ứng dụng
- [Theme](./theme.md) — bảng màu, kiểu chữ, chế độ tối
- [Forms](./forms.md) — các mẫu form nhận biết schema
- [Danh mục Hooks](./hooks-catalog.md) — các React hook
- [netron-browser](../netron/browser.md) — RPC client
- [netron-react](../netron/react.md) — các React hook cho RPC
- [Tổng quan Frontend](../overview.md) — bức tranh toàn cảnh ba package
