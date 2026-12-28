---
sidebar_position: 1
id: "vi/frontend/prism/index"
slug: "/vi/docs/frontend/prism"
title: "Tổng quan"
description: "Hệ thống thiết kế cho frontend React chuẩn production — MUI v9 + Prism."
locale: "vi"
canonicalId: "frontend/prism/index"
canonicalSha256: "cfd1734b680c39f6"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> là hệ thống thiết kế (design system) gồm các component và toàn bộ các khối UI được cấu trúc sẵn, nhận biết theme để xây dựng frontend React chuẩn production — dựa trên **MUI v9** + **React 19**, tích hợp **react-hook-form + zod**, sẵn sàng sử dụng ngay cho **Vite / Next / Remix**.

```bash
pnpm add @omnitron-dev/prism
```

Đối với React Server Components, hãy đặt các provider và những component Prism có tính tương tác ở ranh giới client (client boundary). Các entry point UI được publish đều khai báo `"use client"`. Hãy import trực tiếp `@omnitron-dev/prism/http` cho các lời gọi HTTP phía server.

:::tip{title="Các mẫu chuẩn của React 19 + MUI v9"}
Prism sử dụng các pattern mới nhất từ cả hai thư viện nền tảng:

- **Không dùng `forwardRef`** — React 19 truyền `ref` trực tiếp qua props,
  vì vậy mọi component đều nhận `ref` như một prop thông thường.
- **API `slotProps`** — giải pháp thay thế ở v9 cho các nhóm prop cũ như
  `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` /
  `BackdropProps={...}` / `componentsProps={...}`.
- **`<Grid>` hợp nhất với `size={{ xs, sm, md }}`** — cú pháp rút gọn
  `<Grid item xs={...}>` của v1 đã bị loại bỏ.
- **Các class vị trí cho nhóm điều khiển** —
  `ToggleButtonGroup` và `ButtonGroup` đánh dấu các phần tử con bằng
  `firstButton` / `middleButton` / `lastButton`; phần ghi đè theme
  sẽ nhắm vào các class đó thay vì bộ chọn anh em đã lỗi thời
  `:not(:first-of-type)`.

Xem [Components → Refs (React 19)](./components.md#refs-react-19)
và [Components → MUI v9 slot props](./components.md#mui-v9-slot-props)
để tra cứu nhanh cách chuyển đổi ở phía ứng dụng sử dụng.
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

Chọn mức độ phù hợp với nhu cầu của bạn:

- [**Blocks**](./blocks.md) — sao chép một `<DashboardBlock>`, điền các
  slot và hoàn thiện ngay một màn hình.
- [**Layouts**](./layouts.md) — tự quản lý routing; dùng
  `<DashboardLayout>` làm khung giao diện.
- [**Components**](./components.md) — lắp ghép từ `<Card>` /
  `<Table>` / `<Drawer>`.
- [**Theme**](./theme.md) — bảng màu, typography, đổ bóng,
  mật độ hiển thị, dark mode.
- [**Forms**](./forms.md) — form nhận biết schema với `<Field>` +
  `SchemaProvider`.
- [**Hooks catalog**](./hooks-catalog.md) — toàn bộ 55 React hook.
- [**Maps**](./maps.md) — bản đồ MapLibre tự lưu trữ, marker,
  bộ chọn điểm và lớp vùng phủ (coverage layer).

## Các subpath export {#subpath-exports}

Các subpath công khai là các package export được khai báo tường minh kèm theo khai báo JavaScript và TypeScript tương ứng. Ví dụ: `./components/card`, `./components/table`, `./components/tabs`, `./components/chart` và `./components/map` đều khả dụng. Bản thân một thư mục mã nguồn không tự động tạo ra đường dẫn import công khai; gói không có các component export dạng wildcard.

Các named import từ root hoặc `./components` sẽ loại bỏ những module component không được sử dụng. Việc import `Card` sẽ không giữ lại các engine cho editor, bản đồ hay biểu đồ. Hãy chọn một subpath công khai khi điều đó giúp ranh giới lazy-loading của route rõ ràng hơn. Editor, bản đồ, tài liệu nghiên cứu và bộ chọn emoji nên được tải cùng với các route sử dụng chúng.

Hãy import tường minh các entry `styles.css` được tài liệu hóa cho những component cần CSS; các stylesheet này giữ nguyên side-effect và không bị loại bỏ khi tối ưu hóa bản production. Việc đăng ký locale của lịch vẫn đi kèm với component tương ứng. CI build các ứng dụng tiêu thụ từ gói nén thực tế và xác minh cả việc loại bỏ dependency dư thừa lẫn việc giữ lại các dependency của lịch, bản đồ và stylesheet. Chạy `pnpm check:packages` sau khi build workspace để lặp lại kiểm tra này. Hãy đo lường riêng kích thước các chunk cuối cùng của ứng dụng: kích thước thực tế phụ thuộc vào các component đã chọn, các peer dependency và ranh giới route.


| Subpath | Thành phần được export |
| ------- | --------------- |
| `@omnitron-dev/prism` | Các named import trên toàn bộ API công khai; các module không dùng đến sẽ bị loại bỏ |
| `@omnitron-dev/prism/ui` | Các primitive MUI v9 được tuyển chọn, `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `Scrollbar` và `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, bảng màu, typography, đổ bóng, preset và các hàm tiện ích màu sắc |
| `@omnitron-dev/prism/identity` | Các phần ghi đè theme thương hiệu Omnitron dùng chung (`omnitronTheme`), các token và `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `ThemeModeIcon`, `createPrismIcon`, `DuotoneIcon` và hơn 45 icon ngữ nghĩa |
| `@omnitron-dev/prism/core` | `<PrismProvider>`, `<ProviderStack>`, các hàm tổ hợp provider (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), các helper ARIA (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext` |
| `@omnitron-dev/prism/components` | Các named import từ danh mục component (cộng thêm 30 subpath cho từng component dưới `/components/*` — xem [Danh mục component](./components.md#opt-in-component-imports) — và các subpath `styles.css` có side-effect cho `chart`, `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination` |
| `@omnitron-dev/prism/components/map` | Bản đồ MapLibre, các marker, layer (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) và tìm kiếm địa điểm |
| `@omnitron-dev/prism/components/editor` | Chỉ riêng `<Editor>`, tách thành một chunk riêng |
| `@omnitron-dev/prism/components/emoji-picker` | Chỉ riêng `<EmojiPicker>` — bộ dữ liệu có kích thước ~80 kB gz |
| `@omnitron-dev/prism/forms` | Các helper form nhận biết schema (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Toàn bộ 55 React hook |
| `@omnitron-dev/prism/state` | Store factory dựa trên Zustand (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Provider và các bộ điều khiển mô phỏng thị giác |
| `@omnitron-dev/prism/netron` | Netron RPC hợp nhất, các auth guard, UI trạng thái kết nối (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), các token transport và hook |
| `@omnitron-dev/prism/http` | Các helper HTTP fetcher (`createHttpClient`, `HttpClient`) |
| `@omnitron-dev/prism/cli` | Các helper CLI (được dùng bởi binary `prism`) |

Tree-shaking hoạt động trên mọi subpath — hãy import phạm vi nhỏ nhất
mà bundler của bạn cần.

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

`<PrismProvider>` tự xây dựng theme — bạn không cần gọi
`createPrismTheme()` rồi truyền vào, và cũng không có prop `theme`
nào để truyền. Nó đọc settings store (được lưu bền vững, nên lựa chọn
của người dùng được giữ lại sau khi tải lại trang), dùng `defaultSettings`
cho bất kỳ giá trị nào chưa thiết lập, phân giải `mode: 'system'` theo
tùy chọn của hệ điều hành và gọi `createPrismTheme()` với kết quả đó.
Omnitron console cung cấp `mode`, `preset` và `direction` thông qua
giao diện thiết lập này.

`defaultSettings` nhận `mode`, `preset`, `direction`,
`primaryColor`, `contrast`, `fontSize`, `fontFamily` và
`navLayout`. Để tùy biến sâu ở mức MUI, hãy dùng `themeOverrides` — đối tượng này sẽ được
gộp vào theme được tạo; `config` chứa các cấu hình không thuộc theme.
`createPrismTheme()` được export để tạo theme bên ngoài provider (như một cây MUI độc lập, hay một bài kiểm thử snapshot), không phải để truyền ngược vào provider.

Ngoài theme, provider còn thiết lập `CacheProvider` của Emotion, `ThemeProvider`
của MUI, `PrismContext`, `LocalizationProvider` của dayjs
(`dateAdapterLocale`, `dateLocaleText`), các global style cho bộ lọc thị giác và
`CssBaseline`. Nó **không** tự mount `<SnackbarProvider>` hoặc
`<PrismIconProvider>` — hãy mount tường minh `<SnackbarProvider>` khi gọi
`useSnackbar()`, và `<PrismIconProvider>` khi ghi đè bộ icon ngữ nghĩa.

Đối với các ứng dụng phức tạp hơn, hãy dùng `<ProviderStack>` (hoặc `composeProviders`,
`createProviderStack`, `conditionalProvider`, `filterProviders`,
`withProviderProps` từ `@omnitron-dev/prism/core`) để xếp lớp nhiều
provider một cách gọn gàng:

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

Prism cung cấp các store factory dựa trên Zustand (tích hợp sẵn Immer + DevTools +
tùy chọn lưu bền vững vào localStorage). Dùng
`createPrismStore` cho state thông thường và `createPersistedStore`
cho state lưu bền vững có hỗ trợ migration theo phiên bản:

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

Đối với các tùy chọn cài đặt cần lưu bền vững và migration, hãy truyền `version`
cùng một callback `migrate` thông qua các tùy chọn persist:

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

Khi bạn tăng `version`, state được lưu từ các phiên bản cũ hơn
sẽ đi qua `migrate` trước khi được áp dụng. (Xem thêm các helper
quản lý thiết lập theo phiên bản trong `@omnitron-dev/prism/state`.)

## Khả năng tiếp cận (Accessibility) {#accessibility}

`@omnitron-dev/prism/accessibility` export tính năng mô phỏng thị giác thông qua
`VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` và
`getVisionModeStyles`. Xem [Khả năng tiếp cận](./accessibility.md) để biết
bề mặt API thực tế và quy trình kiểm chứng ở cấp độ ứng dụng.

## Tích hợp Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Các binding xác thực + UI được kết nối sẵn cho những ứng dụng giao tiếp với backend Titan
thông qua Netron:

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

Đối với cấu hình đa backend (multi-backend):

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

Entry point `@omnitron-dev/prism/netron` cũng re-export các UI component về
trạng thái kết nối và phân quyền (`ConnectionAware`, `RequireConnection`,
`BackendConnectionAware`, `RequireBackendConnection`,
`MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`,
`BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`,
`GuestGuard`, `Show`, `Hide`), các token transport phía client (`BearerClientTokenTransport`,
`CookieClientTokenTransport`, `HybridClientTokenTransport`, `SessionTokenStorage`,
`NoopTokenStorage`), middleware xử lý lỗi xác thực (`createAuthErrorMiddleware`,
`createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`,
`createCsrfMiddleware`), và toàn bộ các hook từ `@omnitron-dev/netron-react` — xem
[netron/react](../netron/react.md) để tra cứu đầy đủ các hook.

## CLI — tệp thực thi `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI sử dụng các template từ `templates/` (đi kèm trong package)
cùng với schema trong `registry.json` để lấy metadata của các
component khả dụng.

## Thực hành tốt nhất {#best-practices}

- **Chọn tầng nhỏ nhất đáp ứng được nhu cầu.** Một [`<DashboardBlock>`](./blocks.md)
  nhanh hơn việc tự ghép từ 12 component, nhưng sẽ giới hạn bạn
  trong prop API của nó. Hãy hạ xuống [`<DashboardLayout>`](./layouts.md)
  + các component khi bạn cần sự linh hoạt.
- **Một `<PrismProvider>` cho mỗi ứng dụng.** Nhiều provider sẽ tạo ra
  các theme context xung đột nhau và trùng lặp các quy tắc `CssBaseline`.
- **Dùng các entry point đã khai báo.** Tra cứu [Chỉ mục API](../../reference/api-index.mdx);
  các đường dẫn tùy ý cho từng component không được publish.
- **Dùng form hướng theo schema.** [`<Field>` +
  `SchemaProvider`](./forms.md) mang lại UX nhất quán mà không cần
  code lặp lại cho từng trường.
- **Hiển thị lỗi form nội tuyến với `<FormAlert>`**; chỉ dùng
  toast (`<Snackbar>`) cho các sự kiện nền mang tính nhất thời.
- **Ưu tiên `createPrismStore` / `createPersistedStore` thay vì Zustand
  thuần** cho mọi state cần lưu bền vững — các helper thiết lập theo phiên bản
  sẽ xử lý phần migration.

### Hướng dẫn chuyên sâu {#further-guides}

- [State và lưu trữ bền vững](./state.md) — các store, hydration và migration.
- [HTTP client](./http.md) — yêu cầu REST, hủy yêu cầu và interceptor.
- [Component CLI](./cli.md) — sao chép và bảo trì mã nguồn component cục bộ.
- [Chỉ mục API](../../reference/api-index.mdx) — mọi export công khai đã khai báo.

## Xem thêm {#see-also}

- [Danh mục component](./components.md) — hơn 50 widget kèm
  props + ví dụ
- [Blocks](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`,
  `<DataGridBlock>`
- [Layouts](./layouts.md) — ba bộ khung ứng dụng
- [Theme](./theme.md) — bảng màu, typography, dark mode
- [Forms](./forms.md) — các pattern form nhận biết schema
- [Danh mục hooks](./hooks-catalog.md) — các React hook
- [netron-browser](../netron/browser.md) — RPC client
- [netron-react](../netron/react.md) — các React hook cho RPC
- [Tổng quan Frontend](../overview.md) — bức tranh toàn cảnh ba package
