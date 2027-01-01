---
sidebar_position: 1
id: "vi/frontend/prism/index"
slug: "/vi/docs/frontend/prism"
title: "Tổng quan"
description: "Hệ thống thiết kế cho frontend React production — MUI v9 + Prism."
locale: "vi"
canonicalId: "frontend/prism/index"
canonicalSha256: "ad2bc434071c592d"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> là hệ thống thiết kế (design system). Các component có sẵn, nhận biết theme và toàn bộ các khối UI hoàn chỉnh để xây dựng frontend React cho môi trường production — được xây dựng trên **MUI v9** + **React 19**, tích hợp sẵn **react-hook-form + zod**, sẵn sàng sử dụng ngay cho **Vite / Next / Remix**.

```bash
pnpm add @omnitron-dev/prism
```

Với React Server Components, hãy đặt các provider và các component Prism có tính tương tác tại client boundary. Các entry point UI được phát hành đều khai báo `"use client"`. Các entry point trung lập với server không có `"use client"` (và không có dependency runtime của React hay MUI) bao gồm `@omnitron-dev/prism/http`, `@omnitron-dev/prism/update-monitor` và `@omnitron-dev/prism/utils/format-crypto`.

:::tip{title="Các pattern đặc trưng của React 19 + MUI v9"}
Prism sử dụng các pattern mới nhất từ cả hai thư viện nền tảng:

- **Không dùng `forwardRef`** — React 19 truyền `ref` trực tiếp qua props, vì vậy mọi component đều nhận `ref` như một prop thông thường.
- **API `slotProps`** — bản thay thế của v9 cho các nhóm prop cũ `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` / `BackdropProps={...}` / `componentsProps={...}`.
- **`<Grid>` thống nhất với `size={{ xs, sm, md }}`** — cú pháp rút gọn `<Grid item xs={...}>` của v1 đã bị loại bỏ.
- **Các class vị trí cho nhóm control** — `ToggleButtonGroup` và `ButtonGroup` đánh dấu các phần tử con bằng `firstButton` / `middleButton` / `lastButton`; các theme override nhắm vào các class này thay cho sibling selector `:not(:first-of-type)` đã lỗi thời.

Xem [Components → Refs (React 19)](./components.md#refs-react-19) và [Components → MUI v9 slot props](./components.md#mui-v9-slot-props) để xem bảng tra cứu nhanh khi migrate ở phía consumer.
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

- [**Blocks**](./blocks.md) — sao chép một `<DashboardBlock>`, điền vào các slot, và hoàn thiện ngay một màn hình.
- [**Layouts**](./layouts.md) — tự quản lý routing; sử dụng `<DashboardLayout>` làm phần khung vỏ (shell).
- [**Components**](./components.md) — lắp ghép từ `<Card>` / `<Table>` / `<Drawer>`.
- [**Theme**](./theme.md) — bảng màu, typography, đổ bóng, mật độ hiển thị (density), chế độ tối (dark mode).
- [**Forms**](./forms.md) — form nhận biết schema với `<Field>` + `SchemaProvider`.
- [**Danh mục Hooks**](./hooks-catalog.md) — toàn bộ 55 React hook.
- [**Maps**](./maps.md) — bản đồ MapLibre tự host, marker, bộ chọn điểm và lớp vùng phủ (coverage layer).

## Export theo subpath {#subpath-exports}

Các subpath công khai là các package export được khai báo tường minh kèm các file JavaScript và TypeScript declaration tương ứng. Ví dụ: `./components/card`, `./components/table`, `./components/tabs`, `./components/chart` và `./components/map` đều khả dụng. Bản thân một thư mục mã nguồn không tự tạo ra đường dẫn import công khai; không có wildcard component export.

Các named import từ root hoặc `./components` sẽ loại bỏ những module component không được dùng đến. Việc import `Card` không giữ lại editor, bản đồ hay các engine biểu đồ. Hãy chọn một subpath công khai khi cần làm rõ ranh giới lazy-loading cho một route. Editor, bản đồ, tài liệu nghiên cứu và bộ chọn emoji nên được tải cùng với các route sử dụng chúng.

Hãy import tường minh các entry `styles.css` đã được tài liệu hóa đối với các component cần CSS; các stylesheet này vẫn giữ tính chất side-effectful và tồn tại qua quá trình tối ưu hóa production, trong khi các file `.d.ts` được phát hành sẽ loại bỏ các import CSS side-effect nội bộ và giữ nguyên phần mở rộng kiểu (type augmentation) cho Immer store của Zustand. Việc đăng ký locale cho lịch (calendar) vẫn đi kèm với component của nó. CI build các consumer từ gói package thực tế và kiểm chứng cả việc loại bỏ các dependency không dùng đến lẫn việc bảo toàn các dependency của lịch, bản đồ và stylesheet. Chạy `pnpm check:packages` sau khi build workspace (hoặc `pnpm -F @omnitron-dev/prism run test:dist` để kiểm tra trực tiếp các entry point đã build, static import và giới hạn dung lượng byte). Hãy đo lường riêng các chunk ứng dụng cuối cùng: kích thước phụ thuộc vào các component được chọn, peer dependency và ranh giới giữa các route.

| Subpath | Những gì được export |
| ------- | -------------------- |
| `@omnitron-dev/prism` | Các named import trên toàn bộ public API; các module không dùng đến sẽ bị loại bỏ |
| `@omnitron-dev/prism/ui` | Các primitive MUI v9 được tuyển chọn (118 export), `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `selectPrismIcons`, `multilineChipSx`, `Scrollbar`, và `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, `createPrismThemeWithLocale()`, bảng màu, typography, đổ bóng, các preset, các hàm tiện ích màu sắc, `iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | Các theme override dùng chung cho thương hiệu Omnitron (`omnitronTheme`), các token và `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `selectPrismIcons`, `ThemeModeIcon`, `ThemePickerIcon`, `CameraIcon`, `createPrismIcon`, `DuotoneIcon` và hơn 45 icon ngữ nghĩa |
| `@omnitron-dev/prism/core` | `<PrismProvider>` (nhận `muiLocale`), `<ProviderStack>`, các hàm tổ hợp provider (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), các helper ARIA (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/core/ltr` | `<PrismProvider>` cố định hướng LTR, `<PrismThemeScript>`, `createPrismSsrThemeScope` và `usePrismContext` mà không bundle `stylis-plugin-rtl` |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext`, `EmptyConfig`, `DashboardBlockLabels` |
| `@omnitron-dev/prism/components` | Các named import từ danh mục component (cộng thêm 38 subpath cho từng component dưới `/components/*` — xem [Danh mục Components](./components.md#opt-in-component-imports) — và 5 subpath `styles.css` có side-effect cho `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/field/upload` | `FieldUpload`, `FieldUploadBox`, `FieldUploadAvatar` không kèm bộ chọn ngày/giờ hay các bundle của editor |
| `@omnitron-dev/prism/components/image` | `Image`, `ImageAction`, `ImageWithDefault` |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination`, `ComparisonScale`, `TableViewport` |
| `@omnitron-dev/prism/components/map` | Bản đồ MapLibre (lazy-load cùng PMTiles khi mount), marker, các layer (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) và tìm kiếm địa điểm |
| `@omnitron-dev/prism/components/editor` | `<Editor>` với các khối code được tô sáng cú pháp (syntax-highlighted), đóng gói thành một chunk riêng |
| `@omnitron-dev/prism/components/editor/plain` | `<Editor>` với các khối code thuần có thể chỉnh sửa — lược bỏ các grammar của lowlight và bộ chọn ngôn ngữ |
| `@omnitron-dev/prism/components/tiptap-renderer` | `<TipTapRenderer>` chỉ đọc và `registerTipTapNode` không kèm các dependency của editor |
| `@omnitron-dev/prism/components/markdown-view` | Trình render `<MarkdownView>` cho Markdown + HTML đã làm sạch (sanitized) không kèm các grammar tô sáng cú pháp |
| `@omnitron-dev/prism/components/emoji` | Trình render glyph `<Emoji>` không kèm danh mục tìm kiếm của emoji-picker |
| `@omnitron-dev/prism/components/emoji-picker` | Chỉ riêng `<EmojiPicker>` — bộ dữ liệu nặng ~80 kB gz |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | `<AdminDataTable>` không kèm thanh công cụ lọc đầy đủ hay icon barrel |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | Thẻ trạng thái độc lập `<StatusChip>` |
| `@omnitron-dev/prism/update-monitor` | `createUpdateMonitor` trung lập với server (không `"use client"`, không React hay MUI) |
| `@omnitron-dev/prism/utils/format-crypto` | Các tiện ích định dạng số thập phân và số lượng coin trung lập với server (`formatCoinAmount`, `formatDecimalString`, `toScaledInteger`, `fromScaledInteger`, …) |
| `@omnitron-dev/prism/forms` | Các helper cho form nhận biết schema (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Toàn bộ 55 React hook |
| `@omnitron-dev/prism/state` | Store factory dựa trên Zustand (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Provider mô phỏng thị giác và các control điều khiển |
| `@omnitron-dev/prism/netron` | Netron RPC thống nhất, các kiểu dữ liệu đọc giới hạn (`QueryCapacityError`, `QueryLimits`), `useNetronSensitiveQuery` / `SensitiveQueryOptions`, các auth guard, UI kết nối (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), các token transport và hook |
| `@omnitron-dev/prism/http` | Các helper HTTP fetcher trung lập với server (`createHttpClient`, `HttpClient`) |
| `@omnitron-dev/prism/cli` | Các CLI helper (được dùng bởi binary `prism`) |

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

`<PrismProvider>` tự xây dựng theme — bạn không gọi `createPrismTheme()` rồi truyền vào, và cũng không có prop `theme` nào để nhận nó. Nó đọc từ settings store (được lưu bền vững, nên các lựa chọn riêng của người dùng vẫn được giữ lại sau khi tải lại trang), dùng giá trị mặc định từ `defaultSettings` cho những mục chưa thiết lập, phân giải `mode: 'system'` theo tùy chọn của hệ điều hành, và gọi `createPrismTheme()` với kết quả đó. Console của Omnitron cung cấp `mode`, `preset` và `direction` thông qua giao diện cài đặt này.

`defaultSettings` nhận `mode`, `preset`, `direction`, `primaryColor`, `contrast`, `fontSize`, `fontFamily` và `navLayout`. Để tùy chỉnh sâu ở mức MUI, hãy sử dụng `themeOverrides`, phần này sẽ được gộp (merge) vào theme được tạo ra; `config` chứa các cấu hình không thuộc về theme. `createPrismTheme()` được export để tạo theme bên ngoài provider (ví dụ một cây MUI độc lập, hay một snapshot test), chứ không phải để truyền ngược lại vào provider.

Ngoài theme, provider còn thiết lập `CacheProvider` của Emotion, `ThemeProvider` của MUI, `PrismContext`, `LocalizationProvider` của dayjs (`dateAdapterLocale`, `dateLocaleText`), các style toàn cục cho bộ lọc thị giác, và `CssBaseline`. Nó **không** mount `<SnackbarProvider>` hay `<PrismIconProvider>` — hãy mount `<SnackbarProvider>` một cách tường minh khi gọi `useSnackbar()`, và `<PrismIconProvider>` khi ghi đè bộ icon ngữ nghĩa.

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

Prism cung cấp sẵn các store factory dựa trên Zustand (tích hợp sẵn Immer + DevTools + tùy chọn lưu bền vững vào localStorage). Sử dụng `createPrismStore` cho state thông thường và `createPersistedStore` cho state cần lưu bền vững kèm cơ chế migrate theo phiên bản:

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

Đối với các tùy chọn cài đặt được lưu bền vững có kèm migration, hãy truyền `version` cùng callback `migrate` thông qua các tùy chọn persist:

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

Khi bạn tăng `version`, state đã lưu từ các phiên bản cũ hơn sẽ chạy qua `migrate` trước khi được áp dụng. (Xem thêm các helper cài đặt có phiên bản trong `@omnitron-dev/prism/state`.)

## Trợ năng (Accessibility) {#accessibility}

`@omnitron-dev/prism/accessibility` export tính năng mô phỏng thị giác thông qua `VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` và `getVisionModeStyles`. Xem [Trợ năng](./accessibility.md) để biết bề mặt API thực tế và quy trình kiểm chứng ở cấp độ ứng dụng.

## Tích hợp Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Các binding xác thực + giao diện được cấu hình sẵn cho các ứng dụng giao tiếp với backend Titan thông qua Netron:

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

Đối với cấu hình nhiều backend:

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

Entry point `@omnitron-dev/prism/netron` cũng re-export các thành phần UI trạng thái kết nối và phân quyền (`ConnectionAware`, `RequireConnection`, `BackendConnectionAware`, `RequireBackendConnection`, `MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`, `BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`, `GuestGuard`, `Show`, `Hide`), các token transport phía client (`BearerClientTokenTransport`, `CookieClientTokenTransport`, `HybridClientTokenTransport`, `SessionTokenStorage`, `NoopTokenStorage`), middleware xử lý lỗi xác thực (`createAuthErrorMiddleware`, `createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`, `createCsrfMiddleware`), `useNetronSensitiveQuery` (cùng với `SensitiveQueryOptions`), và toàn bộ các hook của `@omnitron-dev/netron-react` — xem [netron/react](../netron/react.md) để biết tài liệu tham khảo đầy đủ về hook.

## CLI — tệp thực thi `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI sử dụng các template từ `templates/` (được đóng gói kèm theo package) cùng với schema trong `registry.json` để lấy metadata của các component khả dụng.

## Thực hành tốt nhất {#best-practices}

- **Chọn lớp nhỏ nhất.** Một [`<DashboardBlock>`](./blocks.md)
  nhanh hơn việc tự lắp ghép từ 12 component, nhưng bị giới hạn
  trong API prop của nó. Hãy chuyển xuống dùng [`<DashboardLayout>`](./layouts.md)
  + các component khi bạn cần sự linh hoạt.
- **Một `<PrismProvider>` cho mỗi ứng dụng.** Nhiều provider sẽ tạo ra
  xung đột theme context và làm trùng lặp các quy tắc `CssBaseline`.
- **Sử dụng các entry point đã khai báo.** Tham khảo [Chỉ mục API](../../reference/api-index.mdx);
  các đường dẫn tùy ý theo từng component không được xuất bản.
- **Sử dụng form hướng schema.** [`<Field>` +
  `SchemaProvider`](./forms.md) mang lại trải nghiệm người dùng nhất quán mà không cần
  mã lặp lại cho từng trường.
- **Hiển thị lỗi form trực tiếp bằng `<FormAlert>`**; chỉ dành
  thông báo toast (`<Snackbar>`) cho các sự kiện nền thoáng qua.
- **Ưu tiên `createPrismStore` / `createPersistedStore` thay cho Zustand thuần**
  cho bất kỳ trạng thái nào cần lưu trữ bền vững — các hàm trợ giúp
  cài đặt có phiên bản sẽ tự động xử lý migration.

### Hướng dẫn chuyên sâu {#further-guides}

- [Trạng thái và lưu trữ bền vững](./state.md) — các store, hydration và migration.
- [HTTP client](./http.md) — các yêu cầu REST, hủy yêu cầu và interceptor.
- [Component CLI](./cli.md) — sao chép và bảo trì mã nguồn component cục bộ.
- [Chỉ mục API](../../reference/api-index.mdx) — mọi public export đã được khai báo.

## Xem thêm {#see-also}

- [Danh mục component](./components.md) — hơn 50 widget kèm
  props + ví dụ
- [Blocks](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`,
  `<DataGridBlock>`
- [Layouts](./layouts.md) — ba khung giao diện ứng dụng
- [Theme](./theme.md) — bảng màu, typography, chế độ tối
- [Forms](./forms.md) — các mẫu form nhận biết schema
- [Danh mục hook](./hooks-catalog.md) — các React hook
- [netron-browser](../netron/browser.md) — RPC client
- [netron-react](../netron/react.md) — các React hook cho RPC
- [Tổng quan Frontend](../overview.md) — bức tranh tổng thể về ba package
