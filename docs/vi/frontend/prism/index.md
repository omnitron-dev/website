---
sidebar_position: 1
id: "vi/frontend/prism/index"
slug: "/vi/docs/frontend/prism"
title: "Tổng quan"
description: "Hệ thống thiết kế cho giao diện React chạy production — MUI v9 + Prism."
locale: "vi"
canonicalId: "frontend/prism/index"
canonicalSha256: "beaba08a677f4527"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> là hệ thống thiết kế cung cấp các thành phần (component) được kết hợp sẵn, nhận biết theme cùng trọn bộ khối giao diện (UI block) để xây dựng giao diện React chạy production — được phát triển trên **MUI v9** + **React 19**, tích hợp sẵn **react-hook-form + zod**, và sẵn sàng hoạt động ngay với **Vite / Next / Remix**.

```bash
pnpm add @omnitron-dev/prism
```

Đối với React Server Components, hãy đặt các provider và các thành phần Prism có tính tương tác tại ranh giới phía client. Các điểm vào giao diện (entry point) đã xuất bản đều khai báo `"use client"`. Các điểm vào trung lập phía server không có `"use client"` (và không phụ thuộc vào runtime của React hay MUI) bao gồm `@omnitron-dev/prism/http`, `@omnitron-dev/prism/update-monitor`, và `@omnitron-dev/prism/utils/format-crypto`.

:::tip{title="Các quy ước của React 19 + MUI v9"}
Prism áp dụng các mẫu thiết kế mới nhất từ cả hai thư viện nền tảng:

- **Không dùng `forwardRef`** — React 19 truyền `ref` trực tiếp qua props, vì vậy mọi component đều nhận `ref` như một prop thông thường.
- **API `slotProps`** — giải pháp thay thế trong v9 cho các nhóm props cũ như `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` / `BackdropProps={...}` / `componentsProps={...}`.
- **Thống nhất `<Grid>` với `size={{ xs, sm, md }}`** — cú pháp rút gọn `<Grid item xs={...}>` của v1 đã bị loại bỏ.
- **Các class vị trí cho nhóm điều khiển (grouped controls)** — `ToggleButtonGroup` và `ButtonGroup` đánh dấu các phần tử con bằng `firstButton` / `middleButton` / `lastButton`; phần ghi đè theme (theme overrides) nhắm vào các class này thay vì selector anh em `:not(:first-of-type)` đã lỗi thời.

Xem [Thành phần → Refs (React 19)](./components.md#refs-react-19)
và [Thành phần → Slot props của MUI v9](./components.md#mui-v9-slot-props)
để tham khảo bảng tra cứu chuyển đổi dành cho phía người dùng.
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

- [**Khối giao diện (Blocks)**](./blocks.md) — sao chép một `<DashboardBlock>`, điền vào các slot, và hoàn thiện ngay một màn hình.
- [**Bố cục (Layouts)**](./layouts.md) — tự quản lý định tuyến (routing); sử dụng `<DashboardLayout>` làm khung giao diện chính.
- [**Thành phần (Components)**](./components.md) — lắp ghép từ `<Card>` / `<Table>` / `<Drawer>`.
- [**Giao diện (Theme)**](./theme.md) — bảng màu, kiểu chữ (typography), đổ bóng, mật độ hiển thị (density), chế độ tối (dark mode).
- [**Biểu mẫu (Forms)**](./forms.md) — biểu mẫu nhận biết schema với `<Field>` + `SchemaProvider`.
- [**Danh mục Hooks**](./hooks-catalog.md) — toàn bộ 55 React hooks.
- [**Bản đồ (Maps)**](./maps.md) — bản đồ MapLibre tự lưu trữ (self-hosted), điểm đánh dấu (markers), bộ chọn tọa độ và lớp vùng phủ (coverage layer).

## Các subpath export {#subpath-exports}

Các subpath công khai là những package export được khai báo tường minh kèm theo file JavaScript và khai báo TypeScript tương ứng. Ví dụ: `./components/card`, `./components/table`, `./components/tabs`, `./components/chart` và `./components/map` đều khả dụng. Bản thân một thư mục mã nguồn không tự tạo ra đường dẫn import công khai; không có cơ chế export component bằng ký tự đại diện (wildcard).

Các named import từ đường dẫn gốc hoặc `./components` sẽ loại bỏ những module component không được sử dụng. Việc import `Card` sẽ không giữ lại các engine trình soạn thảo, bản đồ hay biểu đồ. Hãy chọn một subpath công khai khi điều đó giúp ranh giới lazy-loading của một route rõ ràng hơn. Trình soạn thảo, bản đồ, tài liệu nghiên cứu và bộ chọn emoji nên được tải cùng với các route sử dụng chúng.

Hãy import tường minh các tệp `styles.css` đã được ghi trong tài liệu đối với những component cần CSS; các style này giữ nguyên hiệu ứng phụ (side-effectful) và tồn tại qua quá trình tối ưu hóa production, trong khi các tệp khai báo `.d.ts` xuất bản sẽ lược bỏ các lệnh import CSS side-effect nội bộ và giữ lại phần mở rộng kiểu (type augmentation) của Immer store trong Zustand. Việc đăng ký locale cho lịch (calendar) vẫn đi kèm với component của nó. CI build các dự án tiêu thụ từ tệp lưu trữ gói thực tế và xác minh cả việc loại bỏ các phụ thuộc không dùng tới lẫn việc bảo toàn các phụ thuộc lịch, bản đồ và stylesheet. Chạy `pnpm check:packages` sau khi build workspace (hoặc `pnpm -F @omnitron-dev/prism run test:dist` để kiểm tra trực tiếp các entry point đã build, static import và ngân sách dung lượng byte). Hãy đo lường riêng các chunk ứng dụng cuối cùng: kích thước phụ thuộc vào các component được chọn, các peer dependency và ranh giới route.


| Subpath | Nội dung export |
| ------- | --------------- |
| `@omnitron-dev/prism` | Các named import trên toàn bộ API công khai; các module không sử dụng sẽ bị loại bỏ |
| `@omnitron-dev/prism/ui` | Các primitive MUI v9 được tuyển chọn (118 export), `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `selectPrismIcons`, `multilineChipSx`, `Scrollbar`, và `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, `createPrismThemeWithLocale()`, bảng màu, kiểu chữ, đổ bóng, các preset, tiện ích màu sắc, `iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | Các phần ghi đè theme thương hiệu Omnitron dùng chung (`omnitronTheme`), các token và `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `selectPrismIcons`, `ThemeModeIcon`, `ThemePickerIcon`, `CameraIcon`, `createPrismIcon`, `DuotoneIcon` và hơn 45 icon ngữ nghĩa |
| `@omnitron-dev/prism/core` | `<PrismProvider>` (nhận `muiLocale`), `<ProviderStack>`, các bộ tổ hợp provider (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), các hàm hỗ trợ ARIA (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/core/ltr` | `<PrismProvider>` cố định hướng LTR, `<PrismThemeScript>`, `createPrismSsrThemeScope` và `usePrismContext` mà không đóng gói kèm `stylis-plugin-rtl` |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/auth` | Các giao diện xác thực độc lập (`AuthView`, `LoginView`, `RegisterView`, `ForgotPasswordView`, `ResetPasswordView`) |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext`, `EmptyConfig`, `DashboardBlockLabels` |
| `@omnitron-dev/prism/components` | Các named import từ danh mục component (cùng 38 subpath theo từng component dưới `/components/*` — xem [Danh mục thành phần](./components.md#opt-in-component-imports) — và 5 subpath `styles.css` có side-effect cho `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/field/upload` | `FieldUpload`, `FieldUploadBox`, `FieldUploadAvatar` không kèm bộ chọn ngày/giờ hay các bundle trình soạn thảo |
| `@omnitron-dev/prism/components/image` | `Image`, `ImageAction`, `ImageWithDefault` |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination`, `ComparisonScale`, `TableViewport` |
| `@omnitron-dev/prism/components/map` | Bản đồ MapLibre (tải lười cùng PMTiles khi mount), các điểm đánh dấu, các lớp (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) và tìm kiếm địa điểm |
| `@omnitron-dev/prism/components/editor` | `<Editor>` với các khối code tô sáng cú pháp (syntax-highlighted), tách thành chunk riêng |
| `@omnitron-dev/prism/components/editor/plain` | `<Editor>` với các khối code dạng văn bản thuần có thể chỉnh sửa — lược bỏ bộ ngữ pháp lowlight và bộ chọn ngôn ngữ |
| `@omnitron-dev/prism/components/tiptap-renderer` | `<TipTapRenderer>` chỉ đọc và `registerTipTapNode` không kèm các phụ thuộc của trình soạn thảo |
| `@omnitron-dev/prism/components/markdown-view` | Trình kết xuất Markdown + HTML đã làm sạch `<MarkdownView>` không kèm các bộ ngữ pháp tô sáng cú pháp |
| `@omnitron-dev/prism/components/emoji` | Trình kết xuất ký tự `<Emoji>` không kèm danh mục tìm kiếm của bộ chọn emoji |
| `@omnitron-dev/prism/components/emoji-picker` | Chỉ riêng `<EmojiPicker>` — bộ dữ liệu nặng ~80 kB gz |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | `<AdminDataTable>` không kèm toàn bộ thanh công cụ bộ lọc hay icon barrel |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | Thẻ trạng thái độc lập `<StatusChip>` |
| `@omnitron-dev/prism/update-monitor` | `createUpdateMonitor` trung lập phía server (không có `"use client"`, không có React hay MUI) |
| `@omnitron-dev/prism/utils/format-crypto` | Các tiện ích định dạng số thập phân và số lượng coin trung lập phía server (`formatCoinAmount`, `formatDecimalString`, `toScaledInteger`, `fromScaledInteger`, …) |
| `@omnitron-dev/prism/forms` | Các hàm hỗ trợ biểu mẫu nhận biết schema (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Toàn bộ 55 React hooks |
| `@omnitron-dev/prism/state` | Factory tạo store dựa trên Zustand (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Provider và các điều khiển mô phỏng thị lực |
| `@omnitron-dev/prism/netron` | Netron RPC thống nhất, các kiểu dữ liệu đọc giới hạn (`QueryCapacityError`, `QueryLimits`), `useNetronSensitiveQuery` / `SensitiveQueryOptions`, các guard xác thực, giao diện kết nối (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), token transport và các hook |
| `@omnitron-dev/prism/http` | Các hàm hỗ trợ HTTP fetcher trung lập phía server (`createHttpClient`, `http`; cùng kiểu `HttpClient`) |
| `@omnitron-dev/prism/cli` | Các hàm hỗ trợ CLI (được dùng bởi tệp thực thi `prism`) |

Tree-shaking hoạt động trên mọi subpath — hãy import phạm vi nhỏ nhất mà bundler của bạn cần.

## Kết nối tối thiểu {#minimum-wiring}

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

`<PrismProvider>` tự xây dựng theme — bạn không gọi `createPrismTheme()` rồi truyền vào, và cũng không có prop `theme` nào để nhận nó. Component này đọc store cài đặt (được lưu trữ bền vững để lựa chọn của người dùng được giữ lại sau khi tải lại trang), dùng `defaultSettings` làm giá trị dự phòng cho bất kỳ mục nào chưa thiết lập, phân giải `mode: 'system'` dựa theo tùy chọn của hệ điều hành, và gọi `createPrismTheme()` với kết quả thu được. Bảng điều khiển Omnitron cung cấp `mode`, `preset` và `direction` thông qua giao diện cài đặt này.

`defaultSettings` nhận `mode`, `preset`, `direction`, `primaryColor`, `contrast`, `fontSize`, `fontFamily` và `navLayout`. Để tùy biến sâu ở cấp độ MUI, hãy dùng `themeOverrides` (sẽ được gộp vào theme được tạo ra); `config` mang các cấu hình không thuộc theme. `createPrismTheme()` được export để tạo theme bên ngoài provider (ví dụ: một cây MUI độc lập hoặc snapshot test), không phải để truyền ngược vào provider.

Ngoài theme, provider còn thiết lập `CacheProvider` của Emotion, `ThemeProvider` của MUI, `PrismContext`, `LocalizationProvider` của dayjs (`dateAdapterLocale`, `dateLocaleText`), các style toàn cục cho bộ lọc thị lực, và `CssBaseline`. Nó **không** tự mount `<SnackbarProvider>` hay `<PrismIconProvider>` — hãy mount `<SnackbarProvider>` một cách tường minh khi gọi `useSnackbar()`, và `<PrismIconProvider>` khi ghi đè họ icon ngữ nghĩa.

Đối với các ứng dụng phức tạp hơn, hãy dùng `<ProviderStack>` (hoặc `composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps` từ `@omnitron-dev/prism/core`) để xếp lớp nhiều provider một cách gọn gàng:

```tsx
<ProviderStack
  providers={[
    [QueryClientProvider, { client: queryClient }],
    [AuthProvider,         { client: authClient }],
    [PrismProvider,        { defaultSettings: { mode: 'dark', preset: 'midnight' } }],
  ]}
>
  <RouterProvider router={router} />
</ProviderStack>
```

## Quản lý trạng thái — `createPrismStore` / `createPersistedStore` {#state-management--createprismstore--createpersistedstore}

Prism đi kèm các factory tạo store dựa trên Zustand (tích hợp sẵn Immer + DevTools + tùy chọn lưu trữ bền vững qua localStorage). Dùng `createPrismStore` cho trạng thái thông thường và `createPersistedStore` cho trạng thái bền vững có hỗ trợ di chuyển dữ liệu theo phiên bản (version-aware migration):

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

Đối với các tùy chọn cài đặt bền vững có di chuyển dữ liệu, hãy truyền `version` cùng với callback `migrate` qua các tùy chọn lưu trữ bền vững (persist options):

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

Khi bạn tăng `version`, trạng thái được lưu từ các phiên bản cũ hơn sẽ chạy qua `migrate` trước khi được áp dụng. (Xem thêm các hàm hỗ trợ cài đặt theo phiên bản trong `@omnitron-dev/prism/state`.)

## Khả năng tiếp cận {#accessibility}

`@omnitron-dev/prism/accessibility` export tính năng mô phỏng thị lực thông qua `VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` và `getVisionModeStyles`. Xem [Khả năng tiếp cận](./accessibility.md) để biết bề mặt API thực tế và quy trình xác minh ở cấp độ ứng dụng.

## Tích hợp Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Các binding xác thực + UI được cấu hình sẵn dành cho ứng dụng giao tiếp với backend Titan thông qua Netron:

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

Điểm vào `@omnitron-dev/prism/netron` cũng re-export các component UI quản lý trạng thái kết nối và phân quyền (`ConnectionAware`, `RequireConnection`, `BackendConnectionAware`, `RequireBackendConnection`, `MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`, `BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`, `GuestGuard`, `Show`, `Hide`), các transport token phía client (`BearerClientTokenTransport`, `CookieClientTokenTransport`, `HybridClientTokenTransport`, `SessionTokenStorage`, `NoopTokenStorage`), middleware xử lý lỗi xác thực (`createAuthErrorMiddleware`, `createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`, `createCsrfMiddleware`), cùng các React hook `useNetron*` (`useNetronQuery`, `useNetronSensitiveQuery` với `SensitiveQueryOptions`, `useNetronInfiniteQuery`, `useNetronMutation`, `useNetronSubscription`, `useNetronService`, `createNetronServiceHook` — hãy import trực tiếp `useQueries`, `LocalTokenStorage` và `MemoryTokenStorage` từ `@omnitron-dev/netron-react` hoặc `@omnitron-dev/netron-browser`). Xem [netron/react](../netron/react.md) để tham khảo đầy đủ các hook.

## CLI — binary `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI sử dụng các template từ `templates/` (được đóng gói kèm package) cùng schema trong `registry.json` cho metadata của các component khả dụng.

## Thực hành tốt nhất {#best-practices}

- **Chọn lớp nhỏ nhất phù hợp.** [`<DashboardBlock>`](./blocks.md)
  nhanh hơn việc tự ghép từ 12 component, nhưng sẽ giới hạn
  bạn trong API prop của nó. Hãy chuyển xuống [`<DashboardLayout>`](./layouts.md)
  + các component khi bạn cần sự linh hoạt.
- **Mỗi ứng dụng chỉ dùng một `<PrismProvider>`.** Nhiều provider sẽ tạo ra
  xung đột theme context và nhân đôi các rule `CssBaseline`.
- **Sử dụng các điểm vào đã công bố.** Tham khảo [Chỉ mục API](../../reference/api-index.mdx);
  các đường dẫn tùy ý tới từng component riêng lẻ không được publish.
- **Sử dụng form hướng schema.** [`<Field>` +
  `SchemaProvider`](./forms.md) mang lại UX nhất quán mà không cần
  code lặp lại cho từng trường.
- **Hiển thị lỗi form nội tuyến bằng `<FormAlert>`**; chỉ dành
  toast (`<Snackbar>`) cho các sự kiện nền tức thời.
- **Ưu tiên `createPrismStore` / `createPersistedStore` thay vì
  Zustand thuần** cho mọi state có lưu trữ bền vững — các hàm trợ giúp
  cài đặt theo phiên bản sẽ tự động xử lý migration.

### Hướng dẫn chuyên sâu {#further-guides}

- [Quản lý state và lưu trữ bền vững](./state.md) — các store, hydration và migration.
- [HTTP client](./http.md) — request REST, hủy request và interceptor.
- [Component CLI](./cli.md) — sao chép và bảo trì mã nguồn component cục bộ.
- [Chỉ mục API](../../reference/api-index.mdx) — toàn bộ public export đã công bố.

## Xem thêm {#see-also}

- [Danh mục component](./components.md) — hơn 50 widget kèm
  prop + ví dụ
- [Các block](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`,
  `<DataGridBlock>`
- [Các layout](./layouts.md) — ba khung giao diện ứng dụng
- [Theme](./theme.md) — bảng màu, kiểu chữ, chế độ tối
- [Form](./forms.md) — các mẫu form nhận biết schema
- [Danh mục hook](./hooks-catalog.md) — các React hook
- [netron-browser](../netron/browser.md) — RPC client
- [netron-react](../netron/react.md) — các React hook cho RPC
- [Tổng quan frontend](../overview.md) — bức tranh toàn cảnh ba package
