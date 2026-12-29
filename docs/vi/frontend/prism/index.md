---
sidebar_position: 1
id: "vi/frontend/prism/index"
slug: "/vi/docs/frontend/prism"
title: "Tổng quan"
description: "Hệ thống thiết kế cho frontend React production — MUI v9 + Prism."
locale: "vi"
canonicalId: "frontend/prism/index"
canonicalSha256: "73d3076780ddbae9"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> là hệ thống thiết kế (design system) cung cấp các component được kết hợp sẵn, nhận biết theme và toàn bộ khối UI để xây dựng frontend React cho môi trường production — được xây dựng trên **MUI v9** + **React 19**, tích hợp **react-hook-form + zod**, sẵn sàng sử dụng ngay cho **Vite / Next / Remix**.

```bash
pnpm add @omnitron-dev/prism
```

Đối với React Server Components, hãy đặt các provider và component Prism có tương tác tại client boundary. Các entry point UI đã xuất bản đều khai báo `"use client"`. Các entry point trung lập với server không có `"use client"` (và không phụ thuộc runtime của React hay MUI) bao gồm `@omnitron-dev/prism/http`, `@omnitron-dev/prism/update-monitor`, và `@omnitron-dev/prism/utils/format-crypto`.

:::tip{title="Các idiom của React 19 + MUI v9"}
Prism áp dụng các pattern mới nhất từ cả hai thư viện nền tảng:

- **Không dùng `forwardRef`** — React 19 truyền `ref` trực tiếp qua props, vì vậy mọi component đều nhận `ref` như một prop bình thường.
- **API `slotProps`** — giải pháp thay thế trong v9 cho các họ prop cũ như `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` / `BackdropProps={...}` / `componentsProps={...}`.
- **`<Grid>` hợp nhất với `size={{ xs, sm, md }}`** — cú pháp rút gọn `<Grid item xs={...}>` của v1 đã bị loại bỏ.
- **Class vị trí cho các control theo nhóm** — `ToggleButtonGroup` và `ButtonGroup` đánh dấu các phần tử con bằng `firstButton` / `middleButton` / `lastButton`; các quy tắc ghi đè theme nhắm vào các class đó thay vì bộ chọn anh em `:not(:first-of-type)` đã lỗi thời.

Xem [Components → Refs (React 19)](./components.md#refs-react-19) và [Components → MUI v9 slot props](./components.md#mui-v9-slot-props) để biết bảng tóm tắt chuyển đổi cho phía người dùng.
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

- [**Blocks**](./blocks.md) — sao chép một `<DashboardBlock>`, điền vào các slot và xuất bản một màn hình hoàn chỉnh.
- [**Layouts**](./layouts.md) — tự quản lý routing; dùng `<DashboardLayout>` làm khung giao diện.
- [**Components**](./components.md) — tự lắp ghép từ `<Card>` / `<Table>` / `<Drawer>`.
- [**Theme**](./theme.md) — bảng màu, kiểu chữ, đổ bóng, mật độ hiển thị, chế độ tối (dark mode).
- [**Forms**](./forms.md) — biểu mẫu nhận biết schema với `<Field>` + `SchemaProvider`.
- [**Danh mục Hooks**](./hooks-catalog.md) — toàn bộ 55 React hook.
- [**Bản đồ (Maps)**](./maps.md) — bản đồ MapLibre tự lưu trữ, marker, bộ chọn điểm và lớp vùng phủ.

## Xuất theo subpath {#subpath-exports}

Các subpath công khai là những package export tường minh với khai báo JavaScript và TypeScript tương ứng. Ví dụ: `./components/card`, `./components/table`, `./components/tabs`, `./components/chart` và `./components/map` đều khả dụng. Bản thân một thư mục mã nguồn không tự tạo ra đường dẫn import công khai; không có wildcard component export.

Các named import từ root hoặc `./components` sẽ loại bỏ những module component không được sử dụng. Việc import `Card` không giữ lại trình soạn thảo, bản đồ hay engine biểu đồ. Hãy chọn một subpath công khai khi cần làm rõ ranh giới lazy-loading của một route. Trình soạn thảo, bản đồ, tài liệu nghiên cứu và bộ chọn emoji nên được tải cùng với các route sử dụng chúng.

Import tường minh các entry `styles.css` được ghi tài liệu đối với những component cần CSS; các style này giữ nguyên hiệu ứng phụ (side-effectful) và tồn tại qua bước tối ưu hóa production, trong khi các khai báo `.d.ts` được xuất bản sẽ lược bỏ các import CSS nội bộ có side-effect và giữ lại phần mở rộng kiểu store Immer của Zustand. Việc đăng ký locale của lịch đi kèm với component của nó. CI build các consumer từ gói lưu trữ thực tế và xác minh cả việc loại bỏ dependency không dùng lẫn việc giữ nguyên các dependency của lịch, bản đồ và stylesheet. Chạy `pnpm check:packages` sau khi build workspace (hoặc `pnpm -F @omnitron-dev/prism run test:dist` để kiểm tra trực tiếp các entry point đã build, static import và giới hạn dung lượng byte). Hãy đo lường riêng các chunk cuối cùng của ứng dụng: kích thước phụ thuộc vào các component đã chọn, peer dependency và ranh giới route.


| Subpath | Thành phần được export |
| ------- | ---------------------- |
| `@omnitron-dev/prism` | Named import trên toàn bộ API công khai; các module không dùng sẽ bị loại bỏ |
| `@omnitron-dev/prism/ui` | Các primitive MUI v9 được tuyển chọn, `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `Scrollbar`, và `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, bảng màu, kiểu chữ, đổ bóng, preset, tiện ích màu sắc, `iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | Các ghi đè theme thương hiệu Omnitron dùng chung (`omnitronTheme`), token và `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `ThemeModeIcon`, `createPrismIcon`, `DuotoneIcon` và hơn 45 icon ngữ nghĩa |
| `@omnitron-dev/prism/core` | `<PrismProvider>`, `<ProviderStack>`, các hàm kết hợp provider (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), các helper ARIA (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/core/ltr` | `<PrismProvider>` cố định LTR, `<PrismThemeScript>`, `createPrismSsrThemeScope` và `usePrismContext` mà không đóng gói kèm `stylis-plugin-rtl` |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext` |
| `@omnitron-dev/prism/components` | Các named import từ danh mục component (cùng 37 subpath cho từng component dưới `/components/*` — xem [Danh mục Components](./components.md#opt-in-component-imports) — và 5 subpath `styles.css` có side-effect cho `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination`, `ComparisonScale`, `TableViewport` |
| `@omnitron-dev/prism/components/map` | Bản đồ MapLibre (lazy-load cùng PMTiles khi mount), các marker, layer (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) và tìm kiếm địa điểm |
| `@omnitron-dev/prism/components/editor` | `<Editor>` với khối mã tô sáng cú pháp, tách thành chunk riêng |
| `@omnitron-dev/prism/components/editor/plain` | `<Editor>` với khối mã thuần có thể chỉnh sửa — lược bỏ grammar lowlight và bộ chọn ngôn ngữ |
| `@omnitron-dev/prism/components/tiptap-renderer` | `<TipTapRenderer>` chỉ đọc và `registerTipTapNode` không kèm dependency của trình soạn thảo |
| `@omnitron-dev/prism/components/markdown-view` | `<MarkdownView>` trình kết xuất Markdown + HTML đã làm sạch (sanitized) không kèm grammar tô sáng cú pháp |
| `@omnitron-dev/prism/components/emoji` | Trình kết xuất ký tự `<Emoji>` không kèm danh mục tìm kiếm của bộ chọn emoji |
| `@omnitron-dev/prism/components/emoji-picker` | Chỉ riêng `<EmojiPicker>` — bộ dữ liệu nặng ~80 kB gz |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | `<AdminDataTable>` không kèm toàn bộ thanh công cụ bộ lọc hay icon barrel |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | `<StatusChip>` nhãn trạng thái độc lập |
| `@omnitron-dev/prism/update-monitor` | `createUpdateMonitor` trung lập với server (không có `"use client"`, không có React hay MUI) |
| `@omnitron-dev/prism/utils/format-crypto` | Các tiện ích định dạng số thập phân và số lượng coin trung lập với server (`formatCoinAmount`, `formatDecimalString`, `toScaledInteger`, `fromScaledInteger`, …) |
| `@omnitron-dev/prism/forms` | Các helper biểu mẫu nhận biết schema (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Toàn bộ 55 React hook |
| `@omnitron-dev/prism/state` | Factory tạo store dựa trên Zustand (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Provider mô phỏng thị lực và các điều khiển |
| `@omnitron-dev/prism/netron` | Netron RPC hợp nhất, các kiểu đọc giới hạn (`QueryCapacityError`, `QueryLimits`), `useNetronSensitiveQuery` / `SensitiveQueryOptions`, guard xác thực, UI trạng thái kết nối (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), token transport và các hook |
| `@omnitron-dev/prism/http` | Các helper HTTP fetcher trung lập với server (`createHttpClient`, `HttpClient`) |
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

`<PrismProvider>` tự xây dựng theme — bạn không gọi `createPrismTheme()` rồi truyền vào, và cũng không có prop `theme` nào để nhận nó. Nó đọc settings store (được lưu bền vững để lựa chọn của người dùng giữ nguyên sau khi tải lại trang), quay về `defaultSettings` cho những giá trị chưa đặt, phân giải `mode: 'system'` theo thiết lập hệ điều hành, rồi gọi `createPrismTheme()` với kết quả đó. Omnitron console cung cấp `mode`, `preset` và `direction` thông qua giao diện cài đặt này.

`defaultSettings` chấp nhận `mode`, `preset`, `direction`, `primaryColor`, `contrast`, `fontSize`, `fontFamily` và `navLayout`. Đối với các tùy biến sâu ở cấp MUI, hãy dùng `themeOverrides`, phần này được hợp nhất vào theme được tạo; `config` chứa các cấu hình không thuộc theme. `createPrismTheme()` được export để tạo theme bên ngoài provider (ví dụ cây MUI độc lập hoặc snapshot test), chứ không phải để truyền ngược vào provider.

Ngoài theme, provider còn thiết lập `CacheProvider` của Emotion, `ThemeProvider` của MUI, `PrismContext`, `LocalizationProvider` của dayjs (`dateAdapterLocale`, `dateLocaleText`), các global style cho bộ lọc thị lực và `CssBaseline`. Nó **không** mount `<SnackbarProvider>` hay `<PrismIconProvider>` — hãy mount `<SnackbarProvider>` một cách tường minh khi gọi `useSnackbar()`, và `<PrismIconProvider>` khi ghi đè bộ icon ngữ nghĩa.

Đối với các ứng dụng phức tạp hơn, hãy dùng `<ProviderStack>` (hoặc `composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps` từ `@omnitron-dev/prism/core`) để xếp lớp nhiều provider một cách gọn gàng:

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

Prism đi kèm các factory tạo store dựa trên Zustand (tích hợp sẵn Immer + DevTools + tùy chọn lưu bền vững qua localStorage). Dùng `createPrismStore` cho state thông thường và `createPersistedStore` cho state lưu bền vững có hỗ trợ di chuyển dữ liệu theo phiên bản:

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

Đối với các tùy chọn lưu bền vững cần migration, hãy truyền `version` cùng callback `migrate` qua các tùy chọn persist:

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

Khi bạn tăng `version`, state đã lưu từ các phiên bản cũ hơn sẽ chạy qua `migrate` trước khi được áp dụng. (Xem thêm các helper quản lý cài đặt theo phiên bản trong `@omnitron-dev/prism/state`.)

## Khả năng tiếp cận (Accessibility) {#accessibility}

`@omnitron-dev/prism/accessibility` export tính năng mô phỏng thị lực thông qua `VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` và `getVisionModeStyles`. Xem [Khả năng tiếp cận](./accessibility.md) để biết bề mặt API thực tế và quy trình kiểm thử ở cấp ứng dụng.

## Tích hợp Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Các binding xác thực + UI được kết nối sẵn cho những ứng dụng giao tiếp với backend Titan thông qua Netron:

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

Entry point `@omnitron-dev/prism/netron` cũng re-export các component UI kiểm soát trạng thái kết nối và phân quyền (`ConnectionAware`, `RequireConnection`, `BackendConnectionAware`, `RequireBackendConnection`, `MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`, `BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`, `GuestGuard`, `Show`, `Hide`), các token transport phía client (`BearerClientTokenTransport`, `CookieClientTokenTransport`, `HybridClientTokenTransport`, `SessionTokenStorage`, `NoopTokenStorage`), các middleware xử lý lỗi xác thực (`createAuthErrorMiddleware`, `createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`, `createCsrfMiddleware`), `useNetronSensitiveQuery` (cùng `SensitiveQueryOptions`), và toàn bộ các hook từ `@omnitron-dev/netron-react` — xem [netron/react](../netron/react.md) để biết tài liệu tham khảo đầy đủ về hook.

## CLI — tệp thực thi `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI sử dụng các template từ `templates/` (được đóng gói kèm package) cùng với schema trong `registry.json` cho metadata của các component khả dụng.

## Thực hành tốt nhất {#best-practices}

- **Chọn tầng nhỏ nhất phù hợp.** Dùng [`<DashboardBlock>`](./blocks.md)
  nhanh hơn so với việc tự ghép từ 12 component, nhưng sẽ giới hạn
  bạn trong prop API của nó. Hãy chuyển xuống [`<DashboardLayout>`](./layouts.md)
  + các component khi bạn cần sự linh hoạt.
- **Mỗi ứng dụng chỉ dùng một `<PrismProvider>`.** Nhiều provider sẽ tạo ra
  các theme context xung đột nhau và làm trùng lặp các quy tắc `CssBaseline`.
- **Sử dụng các điểm vào đã khai báo.** Tham khảo [Chỉ mục API](../../reference/api-index.mdx);
  các đường dẫn tùy ý tới từng component riêng lẻ không được publish.
- **Sử dụng form điều khiển bởi schema.** [`<Field>` +
  `SchemaProvider`](./forms.md) mang lại UX nhất quán mà không cần
  viết mã lặp lại cho từng trường.
- **Hiển thị lỗi form trực tiếp tại chỗ bằng `<FormAlert>`**; chỉ dành
  toast (`<Snackbar>`) cho các sự kiện nền tạm thời.
- **Ưu tiên `createPrismStore` / `createPersistedStore` thay vì
  Zustand thuần** cho mọi trạng thái cần lưu trữ bền vững — các helper quản lý cài đặt theo phiên bản
  sẽ xử lý việc migration.

### Hướng dẫn tiếp theo {#further-guides}

- [Trạng thái và lưu trữ bền vững](./state.md) — các store, quá trình hydration và migration.
- [HTTP client](./http.md) — các yêu cầu REST, hủy yêu cầu và interceptor.
- [Component CLI](./cli.md) — sao chép và bảo trì mã nguồn component cục bộ.
- [Chỉ mục API](../../reference/api-index.mdx) — toàn bộ các export công khai đã khai báo.

## Xem thêm {#see-also}

- [Danh mục component](./components.md) — hơn 50 widget kèm
  props + ví dụ
- [Blocks](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`,
  `<DataGridBlock>`
- [Layouts](./layouts.md) — ba shell ứng dụng
- [Theme](./theme.md) — bảng màu, typography, chế độ tối
- [Forms](./forms.md) — các mẫu form nhận biết schema
- [Danh mục hook](./hooks-catalog.md) — các React hook
- [netron-browser](../netron/browser.md) — RPC client
- [netron-react](../netron/react.md) — các React hook cho RPC
- [Tổng quan Frontend](../overview.md) — bức tranh tổng thể về ba package
