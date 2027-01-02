---
sidebar_position: 1
id: "vi/frontend/prism/index"
slug: "/vi/docs/frontend/prism"
title: "Tổng quan"
description: "Hệ thống thiết kế cho các ứng dụng frontend React production — MUI v9 + Prism."
locale: "vi"
canonicalId: "frontend/prism/index"
canonicalSha256: "86229af82884b8ea"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> là hệ thống thiết kế cung cấp các component dựng sẵn hỗ trợ theme và toàn bộ khối UI hoàn chỉnh để xây dựng frontend React cho môi trường production — phát triển trên nền **MUI v9** + **React 19**, tích hợp sẵn **react-hook-form + zod**, sẵn sàng sử dụng ngay cho **Vite / Next / Remix**.

```bash
pnpm add @omnitron-dev/prism
```

Với React Server Components, hãy đặt các provider và những component Prism có tương tác tại ranh giới client (client boundary). Các entry point UI được xuất bản đều khai báo `"use client"`. Những entry point trung lập với server không có `"use client"` (và không phụ thuộc runtime vào React hay MUI) bao gồm `@omnitron-dev/prism/http`, `@omnitron-dev/prism/update-monitor` và `@omnitron-dev/prism/utils/format-crypto`.

:::tip{title="Đặc trưng của React 19 + MUI v9"}
Prism áp dụng các pattern mới nhất từ cả hai thư viện nền tảng:

- **Không dùng `forwardRef`** — React 19 truyền trực tiếp `ref` qua props, nên mọi component đều nhận `ref` như một prop thông thường.
- **API `slotProps`** — cơ chế thay thế ở v9 cho nhóm props cũ như `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` / `BackdropProps={...}` / `componentsProps={...}`.
- **`<Grid>` hợp nhất với `size={{ xs, sm, md }}`** — cú pháp rút gọn `<Grid item xs={...}>` của v1 không còn tồn tại.
- **Class định vị cho các nhóm điều khiển** — `ToggleButtonGroup` và `ButtonGroup` gắn cho phần tử con các class `firstButton` / `middleButton` / `lastButton`; phần ghi đè theme sẽ nhắm vào các class này thay cho bộ chọn anh em `:not(:first-of-type)` đã lỗi thời.

Xem [Components → Refs (React 19)](./components.md#refs-react-19) và [Components → MUI v9 slot props](./components.md#mui-v9-slot-props) để biết bảng tra cứu chuyển đổi nhanh cho phía sử dụng.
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

- [**Blocks**](./blocks.md) — sao chép một `<DashboardBlock>`, điền dữ liệu vào các slot và xuất xưởng màn hình.
- [**Layouts**](./layouts.md) — tự quản lý routing; dùng `<DashboardLayout>` làm khung giao diện.
- [**Components**](./components.md) — lắp ghép từ `<Card>` / `<Table>` / `<Drawer>`.
- [**Theme**](./theme.md) — bảng màu, typography, đổ bóng, mật độ hiển thị và dark mode.
- [**Forms**](./forms.md) — biểu mẫu nhận biết schema với `<Field>` + `SchemaProvider`.
- [**Danh mục hooks**](./hooks-catalog.md) — toàn bộ 55 React hook.
- [**Bản đồ**](./maps.md) — bản đồ MapLibre tự host, marker, bộ chọn điểm và lớp phủ vùng (coverage layer).

## Export theo subpath {#subpath-exports}

Các subpath công khai là những package export được khai báo tường minh kèm file JavaScript và khai báo TypeScript tương ứng. Ví dụ, các đường dẫn `./components/card`, `./components/table`, `./components/tabs`, `./components/chart` và `./components/map` đều khả dụng. Bản thân một thư mục mã nguồn không tự tạo thành đường dẫn import công khai; không có export dạng wildcard cho component.

Các named import từ root hoặc `./components` sẽ loại bỏ những module component không sử dụng. Việc import `Card` sẽ không kéo theo trình soạn thảo, bản đồ hay engine biểu đồ. Hãy chọn subpath công khai khi cần làm rõ ranh giới lazy-loading của một route. Trình soạn thảo, bản đồ, tài liệu nghiên cứu và bộ chọn emoji nên được tải cùng với các route thực sự dùng chúng.

Hãy import tường minh các entry `styles.css` đã được tài liệu hóa cho những component cần CSS; các stylesheet này vẫn giữ hiệu ứng phụ (side-effectful) và được bảo toàn qua quá trình tối ưu hóa production, trong khi các file khai báo `.d.ts` xuất bản sẽ loại bỏ các import CSS gây hiệu ứng phụ nội bộ và giữ lại phần mở rộng kiểu cho store Immer của Zustand. Việc đăng ký locale cho lịch vẫn đi cùng với component của nó. CI build các consumer trực tiếp từ gói lưu trữ thực tế và kiểm tra cả việc loại bỏ dependency thừa lẫn việc bảo toàn các dependency của lịch, bản đồ và stylesheet. Chạy `pnpm check:packages` sau khi build workspace (hoặc `pnpm -F @omnitron-dev/prism run test:dist` để kiểm tra trực tiếp các entry point đã build, static import và ngân sách dung lượng theo byte). Hãy đo lường riêng các chunk ứng dụng cuối cùng: kích thước phụ thuộc vào các component được chọn, peer dependency và ranh giới route.


| Subpath | Nội dung export |
| ------- | --------------- |
| `@omnitron-dev/prism` | Named imports trên toàn bộ API công khai; các module không dùng đến sẽ bị loại bỏ |
| `@omnitron-dev/prism/ui` | Các primitive MUI v9 được tuyển chọn (118 export, kèm các wrapper `Select` và `TextField` tự đặt lại focus), `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `selectPrismIcons`, `multilineChipSx`, `Scrollbar`, và `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, `createPrismThemeWithLocale()`, bảng màu, typography, đổ bóng, các preset, tiện ích màu sắc, `iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | Ghi đè theme thương hiệu Omnitron dùng chung (`omnitronTheme`), token và `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `selectPrismIcons`, `ThemeModeIcon`, `ThemePickerIcon`, `CameraIcon`, `createPrismIcon`, `DuotoneIcon` và hơn 45 icon ngữ nghĩa |
| `@omnitron-dev/prism/core` | `<PrismProvider>` (nhận `muiLocale`), `<ProviderStack>`, các hàm tổ hợp provider (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), các helper ARIA (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/core/ltr` | `<PrismProvider>` cố định hướng LTR, `<PrismThemeScript>`, `createPrismSsrThemeScope` và `usePrismContext` mà không đóng gói kèm `stylis-plugin-rtl` |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/auth` | Các route guard độc lập với router và helper phân quyền (`AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender`) |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext`, `EmptyConfig`, `DashboardBlockLabels` |
| `@omnitron-dev/prism/components` | Các named import từ danh mục component (cộng thêm 38 subpath riêng theo từng component dưới `/components/*` — xem [Danh mục component](./components.md#opt-in-component-imports) — và 5 subpath `styles.css` có hiệu ứng phụ cho `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/field/upload` | `FieldUpload`, `FieldUploadBox`, `FieldUploadAvatar` không kèm bộ chọn ngày/giờ hay bundle trình soạn thảo |
| `@omnitron-dev/prism/components/image` | `Image`, `ImageAction`, `ImageWithDefault` |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination`, `ComparisonScale`, `TableViewport` |
| `@omnitron-dev/prism/components/map` | Bản đồ MapLibre (lazy-load cùng PMTiles khi mount), marker, layer (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) và tìm kiếm địa điểm |
| `@omnitron-dev/prism/components/editor` | `<Editor>` kèm khối mã có tô sáng cú pháp, tách thành chunk riêng |
| `@omnitron-dev/prism/components/editor/plain` | `<Editor>` với khối mã văn bản thuần có thể chỉnh sửa — lược bỏ grammar lowlight và bộ chọn ngôn ngữ |
| `@omnitron-dev/prism/components/tiptap-renderer` | `<TipTapRenderer>` chỉ đọc và `registerTipTapNode` không kèm các dependency của trình soạn thảo |
| `@omnitron-dev/prism/components/markdown-view` | Trình kết xuất `<MarkdownView>` cho Markdown + HTML đã làm sạch, không kèm grammar tô sáng cú pháp |
| `@omnitron-dev/prism/components/emoji` | Trình kết xuất glyph `<Emoji>` không kèm danh mục tìm kiếm của bộ chọn emoji |
| `@omnitron-dev/prism/components/emoji-picker` | Chỉ `<EmojiPicker>` — bộ dữ liệu nặng khoảng ~80 kB gz |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | Entry tinh gọn cho `<AdminDataTable>` (`< 26 KB`, loại trừ `FilterToolbar`, `TextField`/`Select` và bước kiểm tra icon-profile) |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | Nhãn trạng thái độc lập `<StatusChip>` |
| `@omnitron-dev/prism/update-monitor` | `createUpdateMonitor` trung lập với server (không `"use client"`, không React hay MUI) |
| `@omnitron-dev/prism/utils/format-crypto` | Các tiện ích định dạng số thập phân và số lượng coin trung lập với server (`formatCoinAmount`, `formatDecimalString`, `toScaledInteger`, `fromScaledInteger`, …) |
| `@omnitron-dev/prism/forms` | Các helper biểu mẫu nhận biết schema (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Toàn bộ 55 React hook |
| `@omnitron-dev/prism/state` | Bộ tạo store dựa trên Zustand (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Provider và các điều khiển mô phỏng thị lực |
| `@omnitron-dev/prism/netron` | Netron RPC hợp nhất, các kiểu truy vấn giới hạn (`QueryCapacityError`, `QueryLimits`), `useNetronSensitiveQuery` / `SensitiveQueryOptions`, các guard xác thực, UI kết nối (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), các transport token và hooks |
| `@omnitron-dev/prism/http` | Các helper HTTP fetcher trung lập với server (`createHttpClient`, `http`; cùng kiểu `HttpClient`) |
| `@omnitron-dev/prism/cli` | Các helper CLI (được dùng bởi binary `prism`) |

Tree-shaking hoạt động trên mọi subpath — hãy import phạm vi nhỏ nhất mà bundler của bạn cần.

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

`<PrismProvider>` tự khởi tạo theme — bạn không cần gọi `createPrismTheme()` rồi truyền vào, và cũng không có prop `theme` nào để nhận nó. Provider đọc settings store (được lưu trữ bền vững nên các lựa chọn riêng của người dùng vẫn giữ nguyên sau khi tải lại trang), dùng `defaultSettings` làm giá trị dự phòng cho những mục chưa thiết lập, phân giải `mode: 'system'` theo tùy chọn của hệ điều hành, rồi gọi `createPrismTheme()` với kết quả đó. Console của Omnitron cung cấp `mode`, `preset` và `direction` thông qua giao diện cài đặt này.

`defaultSettings` nhận `mode`, `preset`, `direction`, `primaryColor`, `contrast`, `fontSize`, `fontFamily` và `navLayout`. Với các tinh chỉnh sâu ở cấp MUI, hãy dùng `themeOverrides`, phần này sẽ được gộp vào theme được tạo ra; `config` chứa các cấu hình không thuộc về theme. `createPrismTheme()` được export để tạo theme bên ngoài provider (như một cây MUI độc lập hoặc snapshot test), chứ không dùng để truyền ngược vào provider.

Bên cạnh theme, provider còn thiết lập `CacheProvider` của Emotion, `ThemeProvider` của MUI, `PrismContext`, `LocalizationProvider` của dayjs (`dateAdapterLocale`, `dateLocaleText`), các style toàn cục cho bộ lọc thị lực, và `CssBaseline`. Nó **không** tự mount `<SnackbarProvider>` hay `<PrismIconProvider>` — hãy mount tường minh `<SnackbarProvider>` khi gọi `useSnackbar()`, và `<PrismIconProvider>` khi ghi đè họ icon ngữ nghĩa.

Với các ứng dụng phức tạp hơn, hãy dùng `<ProviderStack>` (hoặc `composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps` từ `@omnitron-dev/prism/core`) để xếp tầng nhiều provider một cách gọn gàng:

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

## Quản lý state — `createPrismStore` / `createPersistedStore` {#state-management--createprismstore--createpersistedstore}

Prism cung cấp sẵn các hàm tạo store dựa trên Zustand (tích hợp sẵn Immer + DevTools + tùy chọn lưu trữ bền vững trên localStorage). Dùng `createPrismStore` cho state thông thường và `createPersistedStore` cho state lưu trữ bền vững có hỗ trợ migration theo phiên bản:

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

Đối với các tùy chọn ưu tiên cần lưu trữ bền vững kèm migration, hãy truyền `version` cùng callback `migrate` qua các tùy chọn persist:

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

Khi bạn tăng `version`, state đã lưu từ các phiên bản cũ sẽ đi qua `migrate` trước khi được áp dụng. (Xem thêm các helper quản lý cài đặt theo phiên bản trong `@omnitron-dev/prism/state`.)

## Khả năng tiếp cận {#accessibility}

`@omnitron-dev/prism/accessibility` export tính năng mô phỏng thị lực thông qua `VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` và `getVisionModeStyles`. Xem [Khả năng tiếp cận](./accessibility.md) để biết bề mặt API thực tế và quy trình kiểm chứng ở cấp ứng dụng.

## Tích hợp Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Các liên kết xác thực + giao diện người dùng được cấu hình sẵn cho các ứng dụng giao tiếp với Titan backend thông qua Netron:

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

Đối với các thiết lập đa backend:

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

Entry point `@omnitron-dev/prism/netron` cũng tái xuất các component UI quản lý trạng thái kết nối và phân quyền (`ConnectionAware`, `RequireConnection`, `BackendConnectionAware`, `RequireBackendConnection`, `MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`, `BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`, `GuestGuard`, `Show`, `Hide`), các bộ truyền tải token phía client (`BearerClientTokenTransport`, `CookieClientTokenTransport`, `HybridClientTokenTransport`, `SessionTokenStorage`, `NoopTokenStorage`), middleware xử lý lỗi xác thực (`createAuthErrorMiddleware`, `createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`, `createCsrfMiddleware`), cùng các React hook `useNetron*` (`useNetronQuery`, `useNetronSensitiveQuery` với `SensitiveQueryOptions`, `useNetronInfiniteQuery`, `useNetronMutation`, `useNetronSubscription`, `useNetronService`, `createNetronServiceHook` — hãy import trực tiếp `useQueries`, `LocalTokenStorage` và `MemoryTokenStorage` từ `@omnitron-dev/netron-react` hoặc `@omnitron-dev/netron-browser`). Xem [netron/react](../netron/react.md) để tham khảo đầy đủ về các hook.

## CLI — tệp thực thi `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI sử dụng các template từ `templates/` (được đóng gói kèm theo package) cùng với schema trong `registry.json` cho metadata của các component khả dụng.

## Thực hành tốt nhất {#best-practices}

- **Chọn tầng nhỏ nhất.** [`<DashboardBlock>`](./blocks.md) giúp triển khai nhanh hơn so với việc tự ghép từ 12 component, nhưng sẽ giới hạn bạn trong prop API của nó. Hãy chuyển xuống dùng [`<DashboardLayout>`](./layouts.md) + các component khi bạn cần sự linh hoạt.
- **Chỉ dùng một `<PrismProvider>` cho mỗi ứng dụng.** Nhiều provider sẽ tạo ra các theme context xung đột nhau và làm trùng lặp các quy tắc `CssBaseline`.
- **Sử dụng các entry point đã khai báo.** Tham khảo [chỉ mục API](../../reference/api-index.mdx); các đường dẫn tùy ý tới từng component riêng lẻ không được công bố.
- **Sử dụng biểu mẫu hướng schema.** [`<Field>` + `SchemaProvider`](./forms.md) mang lại trải nghiệm người dùng nhất quán mà không cần viết mã lặp lại cho từng trường.
- **Hiển thị lỗi biểu mẫu nội tuyến bằng `<FormAlert>`**; chỉ dành toast (`<Snackbar>`) cho các sự kiện chạy nền tạm thời.
- **Ưu tiên `createPrismStore` / `createPersistedStore` thay vì Zustand thuần** cho mọi state cần lưu trữ bền vững — các helper hỗ trợ phiên bản cài đặt sẽ xử lý việc migrate.

### Hướng dẫn thêm {#further-guides}

- [Trạng thái và lưu trữ bền vững](./state.md) — store, hydrate và migrate.
- [HTTP client](./http.md) — yêu cầu REST, hủy bỏ và interceptor.
- [Component CLI](./cli.md) — sao chép và bảo trì mã nguồn component cục bộ.
- [Chỉ mục API](../../reference/api-index.mdx) — mọi public export đã khai báo.

## Xem thêm {#see-also}

- [Danh mục component](./components.md) — hơn 50 widget kèm prop + ví dụ
- [Các block](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`
- [Bố cục](./layouts.md) — ba khung giao diện ứng dụng
- [Chủ đề](./theme.md) — bảng màu, kiểu chữ, chế độ tối
- [Biểu mẫu](./forms.md) — các mẫu biểu mẫu nhận biết schema
- [Danh mục hook](./hooks-catalog.md) — các React hook
- [netron-browser](../netron/browser.md) — RPC client
- [netron-react](../netron/react.md) — các React hook cho RPC
- [Tổng quan về Frontend](../overview.md) — bức tranh toàn cảnh ba package
