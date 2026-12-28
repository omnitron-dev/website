---
sidebar_position: 1
id: "vi/frontend/prism/index"
slug: "/vi/docs/frontend/prism"
title: "Tổng quan"
description: "Hệ thống thiết kế cho frontend React chuẩn production — MUI v9 + Prism."
locale: "vi"
canonicalId: "frontend/prism/index"
canonicalSha256: "8ed96ceaae45e0a8"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> là hệ thống thiết kế (design system) cung cấp các component dựng sẵn, nhận biết theme và toàn bộ các khối UI để xây dựng frontend React chuẩn production — được xây dựng trên **MUI v9** + **React 19**, tích hợp sẵn **react-hook-form + zod**, sẵn sàng hoạt động ngay với **Vite / Next / Remix**.

```bash
pnpm add @omnitron-dev/prism
```

Với React Server Components, hãy đặt các provider và component tương tác của Prism tại ranh giới client (client boundary). Các entry point UI được phát hành đều khai báo `"use client"`. Import trực tiếp `@omnitron-dev/prism/http` cho các lời gọi HTTP phía server.

:::tip{title="Các mẫu chuẩn React 19 + MUI v9"}
Prism sử dụng những pattern mới nhất từ cả hai thư viện nền:

- **Không dùng `forwardRef`** — React 19 truyền `ref` trực tiếp qua props,
  vì vậy mọi component đều nhận `ref` như một prop thông thường.
- **API `slotProps`** — cơ chế thay thế ở v9 cho các nhóm prop cũ như
  `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` /
  `BackdropProps={...}` / `componentsProps={...}`.
- **`<Grid>` thống nhất với `size={{ xs, sm, md }}`** — cú pháp viết tắt
  `<Grid item xs={...}>` của v1 đã bị loại bỏ.
- **Các class vị trí cho nhóm control** —
  `ToggleButtonGroup` và `ButtonGroup` đánh dấu các phần tử con bằng
  `firstButton` / `middleButton` / `lastButton`; phần ghi đè theme nhắm vào
  các class này thay vì bộ chọn anh em `:not(:first-of-type)` đã lỗi thời.

Xem [Components → Refs (React 19)](./components.md#refs-react-19)
và [Components → MUI v9 slot props](./components.md#mui-v9-slot-props)
để biết bảng tra cứu chuyển đổi nhanh phía ứng dụng sử dụng.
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

Chọn tầng phù hợp với nhu cầu của bạn:

- [**Blocks**](./blocks.md) — sao chép một `<DashboardBlock>`, điền các slot,
  và xuất xưởng ngay một màn hình.
- [**Layouts**](./layouts.md) — tự quản lý routing; dùng `<DashboardLayout>`
  làm khung giao diện.
- [**Components**](./components.md) — lắp ghép từ `<Card>` / `<Table>` /
  `<Drawer>`.
- [**Theme**](./theme.md) — bảng màu, kiểu chữ, đổ bóng, mật độ hiển thị
  và chế độ tối.
- [**Forms**](./forms.md) — biểu mẫu nhận biết schema với `<Field>` +
  `SchemaProvider`.
- [**Danh mục Hooks**](./hooks-catalog.md) — toàn bộ 55 React hook.
- [**Bản đồ (Maps)**](./maps.md) — bản đồ MapLibre tự host, marker, bộ chọn
  điểm và lớp vùng phủ.

## Xuất theo subpath {#subpath-exports}

Các subpath công khai là những package export được khai báo tường minh kèm theo
khai báo JavaScript và TypeScript tương ứng. Ví dụ, các đường dẫn
`./components/card`, `./components/table`, `./components/tabs`,
`./components/chart` và `./components/map` đều khả dụng. Bản thân một thư mục mã
nguồn không tự tạo ra đường dẫn import công khai; không có wildcard export cho
component.

Các named import từ root hoặc `./components` sẽ loại bỏ những module component
không dùng tới. Việc import `Card` không giữ lại trình soạn thảo, bản đồ hay bộ
vẽ biểu đồ. Hãy chọn một subpath công khai khi cần làm rõ ranh giới lazy-loading
cho một route. Trình soạn thảo, bản đồ, tài liệu nghiên cứu và bộ chọn emoji nên
được tải cùng với các route sử dụng chúng.

Hãy import tường minh các entry `styles.css` được tài liệu hóa cho những
component cần CSS; các stylesheet này giữ nguyên side-effect và tồn tại qua bước
tối ưu hóa production, trong khi các file khai báo `.d.ts` được phát hành sẽ
loại bỏ các lệnh import CSS side-effect nội bộ và giữ lại phần mở rộng kiểu
store Immer của Zustand. Việc đăng ký locale cho lịch (calendar) đi kèm với
component của nó. CI build các ứng dụng tiêu thụ từ gói archive thực tế và kiểm
tra cả việc loại bỏ dependency không dùng tới lẫn việc bảo toàn dependency của
lịch, bản đồ và stylesheet. Chạy `pnpm check:packages` sau khi build workspace để
lặp lại kiểm tra này. Hãy đo kích thước các chunk cuối cùng của ứng dụng một
cách độc lập: kích thước phụ thuộc vào component được chọn, peer dependency và
ranh giới route.


| Subpath | Nội dung export |
| ------- | --------------- |
| `@omnitron-dev/prism` | Named import trên toàn bộ API công khai; các module không dùng tới sẽ bị loại bỏ |
| `@omnitron-dev/prism/ui` | Các primitive MUI v9 chọn lọc, `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `Scrollbar` và `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, bảng màu, kiểu chữ, đổ bóng, preset và các tiện ích màu sắc |
| `@omnitron-dev/prism/identity` | Các phần ghi đè theme thương hiệu Omnitron dùng chung (`omnitronTheme`), token và `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `ThemeModeIcon`, `createPrismIcon`, `DuotoneIcon` và hơn 45 icon ngữ nghĩa |
| `@omnitron-dev/prism/core` | `<PrismProvider>`, `<ProviderStack>`, các hàm kết hợp provider (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), các helper ARIA (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext` |
| `@omnitron-dev/prism/components` | Named import từ danh mục component (cộng thêm 30 subpath cho từng component dưới `/components/*` — xem [Danh mục Components](./components.md#opt-in-component-imports) — và các subpath `styles.css` có side-effect cho `chart`, `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination` |
| `@omnitron-dev/prism/components/map` | Bản đồ MapLibre, marker, các lớp (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) và tìm kiếm địa điểm |
| `@omnitron-dev/prism/components/editor` | Chỉ riêng `<Editor>`, tách thành chunk riêng |
| `@omnitron-dev/prism/components/emoji-picker` | Chỉ riêng `<EmojiPicker>` — bộ dữ liệu nặng khoảng ~80 kB gz |
| `@omnitron-dev/prism/forms` | Các helper biểu mẫu nhận biết schema (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Toàn bộ 55 React hook |
| `@omnitron-dev/prism/state` | Store factory dựa trên Zustand (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Provider mô phỏng thị giác và các điều khiển |
| `@omnitron-dev/prism/netron` | Netron RPC thống nhất, các kiểu đọc giới hạn (`QueryCapacityError`, `QueryLimits`), auth guard, UI kết nối (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), token transport và các hook |
| `@omnitron-dev/prism/http` | Các helper HTTP fetcher (`createHttpClient`, `HttpClient`) |
| `@omnitron-dev/prism/cli` | Các helper CLI (được dùng bởi tệp thực thi `prism`) |

Tree-shaking hoạt động trên mọi subpath — hãy import phạm vi nhỏ nhất mà
bundler của bạn cần.

## Thiết lập tối thiểu {#minimum-wiring}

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

`<PrismProvider>` tự tạo theme — bạn không cần gọi `createPrismTheme()` rồi
truyền vào, và cũng không có prop `theme` để nhận nó. Nó đọc settings store
(được lưu bền vững, nên lựa chọn của người dùng được giữ lại sau khi tải lại
trang), dùng `defaultSettings` cho bất kỳ giá trị nào chưa đặt, phân giải
`mode: 'system'` theo tùy chọn hệ điều hành, và gọi `createPrismTheme()` với kết
quả đó. Console của Omnitron cung cấp `mode`, `preset` và `direction` thông qua
giao diện cài đặt này.

`defaultSettings` chấp nhận `mode`, `preset`, `direction`, `primaryColor`,
`contrast`, `fontSize`, `fontFamily` và `navLayout`. Khi cần tùy chỉnh sâu ở cấp
độ MUI, hãy dùng `themeOverrides`, phần này sẽ được gộp vào theme được tạo ra;
`config` chứa các cấu hình không thuộc về theme. `createPrismTheme()` được
export để tạo theme bên ngoài provider (như một cây MUI độc lập hoặc snapshot
test), không phải để truyền ngược vào provider.

Bên cạnh theme, provider còn thiết lập `CacheProvider` của Emotion,
`ThemeProvider` của MUI, `PrismContext`, `LocalizationProvider` của dayjs
(`dateAdapterLocale`, `dateLocaleText`), các style toàn cục cho bộ lọc thị giác
và `CssBaseline`. Nó **không** gắn sẵn `<SnackbarProvider>` hay
`<PrismIconProvider>` — hãy gắn `<SnackbarProvider>` một cách tường minh khi
gọi `useSnackbar()`, và `<PrismIconProvider>` khi ghi đè bộ icon ngữ nghĩa.

Với các ứng dụng phức tạp hơn, hãy sử dụng `<ProviderStack>` (hoặc
`composeProviders`, `createProviderStack`, `conditionalProvider`,
`filterProviders`, `withProviderProps` từ `@omnitron-dev/prism/core`) để xếp lớp
nhiều provider một cách gọn gàng:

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

Prism đi kèm các store factory dựa trên Zustand (tích hợp sẵn Immer + DevTools +
tùy chọn lưu bền vững vào localStorage). Dùng `createPrismStore` cho state thông
thường và `createPersistedStore` cho state lưu bền vững có hỗ trợ migration theo
phiên bản:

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

Đối với các tùy chọn lưu bền vững có migration, hãy truyền `version` cùng với
callback `migrate` thông qua các tùy chọn persist:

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

Khi bạn tăng `version`, state đã lưu từ các phiên bản cũ hơn sẽ chạy qua
`migrate` trước khi được áp dụng. (Xem thêm các helper cài đặt theo phiên bản
trong `@omnitron-dev/prism/state`.)

## Khả năng truy cập {#accessibility}

`@omnitron-dev/prism/accessibility` export tính năng mô phỏng thị giác thông qua
`VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` và
`getVisionModeStyles`. Xem [Khả năng truy cập](./accessibility.md) để biết bề
mặt API thực tế và quy trình kiểm chứng ở cấp ứng dụng.

## Tích hợp Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Các binding xác thực + UI đã cấu hình sẵn cho ứng dụng giao tiếp với backend
Titan thông qua Netron:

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

Đối với thiết lập đa backend:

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

Entry point `@omnitron-dev/prism/netron` cũng re-export các component UI kiểm
soát trạng thái kết nối và phân quyền (`ConnectionAware`, `RequireConnection`,
`BackendConnectionAware`, `RequireBackendConnection`,
`MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`,
`BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`,
`GuestGuard`, `Show`, `Hide`), các token transport phía client
(`BearerClientTokenTransport`, `CookieClientTokenTransport`,
`HybridClientTokenTransport`, `SessionTokenStorage`, `NoopTokenStorage`),
middleware xử lý lỗi xác thực (`createAuthErrorMiddleware`,
`createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`,
`createCsrfMiddleware`), và toàn bộ các hook từ `@omnitron-dev/netron-react` —
xem [netron/react](../netron/react.md) để tham khảo đầy đủ về các hook.

## CLI — tệp thực thi `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI sử dụng các template từ `templates/` (được đóng gói kèm package) cùng với
schema trong `registry.json` để lấy metadata của các component khả dụng.

## Thực hành tốt nhất {#best-practices}

- **Chọn tầng nhỏ nhất.** Một [`<DashboardBlock>`](./blocks.md) nhanh hơn việc
  tự ghép từ 12 component, nhưng sẽ ràng buộc bạn vào API prop của nó. Hãy hạ
  xuống [`<DashboardLayout>`](./layouts.md) + các component khi cần sự linh hoạt.
- **Mỗi ứng dụng chỉ một `<PrismProvider>`.** Nhiều provider sẽ tạo ra các
  theme context xung đột và nhân đôi các quy tắc `CssBaseline`.
- **Dùng các entry point đã khai báo.** Tham khảo
  [chỉ mục API](../../reference/api-index.mdx); các đường dẫn tùy ý tới từng
  component không được phát hành.
- **Dùng biểu mẫu hướng schema.** [`<Field>` + `SchemaProvider`](./forms.md)
  mang lại trải nghiệm nhất quán mà không cần viết code lặp cho từng trường.
- **Hiển thị lỗi biểu mẫu ngay tại chỗ bằng `<FormAlert>`**; chỉ dành toast
  (`<Snackbar>`) cho các sự kiện nền thoáng qua.
- **Ưu tiên `createPrismStore` / `createPersistedStore` thay cho Zustand thuần**
  cho mọi state cần lưu bền vững — các helper cài đặt theo phiên bản sẽ lo phần
  migration.

### Tài liệu hướng dẫn thêm {#further-guides}

- [State và lưu trữ bền vững](./state.md) — các store, hydration và migration.
- [HTTP client](./http.md) — các request REST, hủy bỏ và interceptor.
- [Component CLI](./cli.md) — sao chép và bảo trì mã nguồn component cục bộ.
- [Chỉ mục API](../../reference/api-index.mdx) — mọi export công khai đã khai báo.

## Xem thêm {#see-also}

- [Danh mục Components](./components.md) — hơn 50 widget kèm props + ví dụ
- [Blocks](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`
- [Layouts](./layouts.md) — ba khung ứng dụng
- [Theme](./theme.md) — bảng màu, kiểu chữ, chế độ tối
- [Forms](./forms.md) — các pattern biểu mẫu nhận biết schema
- [Danh mục Hooks](./hooks-catalog.md) — các React hook
- [netron-browser](../netron/browser.md) — RPC client
- [netron-react](../netron/react.md) — các React hook cho RPC
- [Tổng quan Frontend](../overview.md) — bức tranh toàn cảnh ba package
