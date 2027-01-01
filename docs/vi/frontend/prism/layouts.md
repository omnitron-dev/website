---
sidebar_position: 4
id: "vi/frontend/prism/layouts"
slug: "/vi/docs/frontend/prism/layouts"
title: "Bố cục"
description: "DashboardLayout + ba bố cục xác thực + các thành phần bố cục cốt lõi."
locale: "vi"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "81d8c74ae0a92b2c"
---

# Bố cục {#layouts}

Các layout (bố cục) là các component khung trang (page-shell) — chúng quản lý phần khung giao diện (sidebar, header, footer) và chèn nội dung route của bạn vào vị trí dành sẵn (thường là `<Outlet />` của react-router).

Mọi thứ đều nằm dưới một subpath **duy nhất**, `@omnitron-dev/prism/layouts`. **Không** có các import sâu như `/layouts/dashboard`, `/layouts/auth` hay `/layouts/core` — bản đồ `exports` của gói chỉ khai báo `./layouts`, do đó các import sâu sẽ không thể phân giải được.

```tsx
import {
  // Application shell
  DashboardLayout,
  // Auth shells
  AuthCenteredLayout,
  AuthSplitLayout,
  AuthSimpleLayout,
  // Context / config
  LayoutProvider,
  useLayoutContext,
  useLayoutConfig,
  useNavActive,
  // Core primitives (build-your-own)
  LayoutSection,
  MainSection,
  HeaderSection,
  UserMenu,
} from '@omnitron-dev/prism/layouts';
```

| Export | Mô tả |
| ------ | ----- |
| `DashboardLayout` | Khung ứng dụng đầy đủ — sidenav / topnav / combo + header + nội dung |
| `DashboardContent` | Wrapper nội dung có padding để dùng bên trong `<main>` của dashboard |
| `PanelLayout` / `SidebarToggle` | Điều hướng lồng nhau với trạng thái thu gọn độc lập và nút điều khiển cạnh dùng chung |
| `Sidenav` / `MobileSidenav` | Sidebar trên desktop / mobile (được render bởi `DashboardLayout`) |
| `AuthCenteredLayout` | Khung xác thực căn giữa dạng thẻ (đăng nhập / đăng ký / đặt lại mật khẩu) |
| `AuthSplitLayout` | Khung xác thực chia đôi màn hình (hình minh họa + biểu mẫu) |
| `AuthSimpleLayout` | Khung tối giản cho xác thực/lỗi/bảo trì |
| `LayoutProvider` | Context provider lưu cấu hình bố cục + trạng thái điều hướng |
| `LayoutSection` / `MainSection` | Các primitive cấu trúc dành cho khung tùy chỉnh |
| `HeaderSection` / `HeaderToolbar` | Header cố định (sticky) dựa trên slot |
| `UserMenu` | Menu thả xuống tài khoản kích hoạt bằng avatar cho `rightArea` của header |
| `LayoutGlobalStyles` | Trợ giúp biến CSS bố cục toàn cục (`DRAWER_WIDTHS`, `HEADER_HEIGHTS`, `LAYOUT_CSS_VARS`, `DEFAULT_LAYOUT_CSS_VARS`, `defaultLayoutConfig`, `LayoutContext`, `getBaseLayoutCssVars`, `getNavColorCssVars`, `mergeLayoutCssVars`) |

(`Topnav` là một component nội bộ được `DashboardLayout` render cho các chế độ `'topnav'` và `'combo'` và không được export từ `@omnitron-dev/prism/layouts`.)

**Không** có component `<AuthLayout>` đơn lẻ nào (chỉ có _type_ `AuthLayoutProps` / `AuthLayoutVariant`), và cũng **không** có `<CoreLayout>` — khung tối giản được ghép từ `LayoutSection` + `HeaderSection`, hoặc bạn có thể dùng `AuthSimpleLayout`.

## Điều hướng phụ với `<PanelLayout>` {#secondary-navigation-with-panellayout}

Sử dụng một `DashboardLayout` cho ứng dụng và đặt `PanelLayout` bên trong nó cho mục lục kho dữ liệu, điều hướng tài liệu, chỉ mục đồ thị hoặc các công cụ quản trị. Mỗi panel có thể thu gọn độc lập. Trình chỉnh sửa chính vẫn được mount khi panel thu gọn hoặc khi ngăn kéo (drawer) trên mobile mở ra. Render panel dưới dạng hàm để cung cấp điều hướng thu gọn (compact) mà vẫn giữ nguyên cùng một component và state của nó. Một React node thông thường vẫn được mount nhưng bị ẩn khi thu gọn. Các ngăn kéo trên mobile giữ nguyên phần thân (body) giữa các lần mở.

```tsx
import { PanelLayout } from '@omnitron-dev/prism/layouts';

<PanelLayout
  title="Document contents"
  labels={{ expand: 'Expand contents', collapse: 'Collapse contents', close: 'Close contents' }}
  persistKey="research.document-contents"
  navigationKey={selectedDocumentId}
  panel={({ collapsed }) => <DocumentContents compact={collapsed} />}
>
  <DocumentEditor />
</PanelLayout>
```

`PanelLayout` không yêu cầu router. `navigationKey` đóng ngăn kéo trên mobile sau khi thành phần chứa (host) thay đổi lựa chọn; các ứng dụng dùng route có thể truyền vào `useLocation().key`. Nó không đặt lại tùy chọn trên desktop. Hãy dùng các giá trị `persistKey` riêng biệt cho sidebar của ứng dụng và cho từng loại panel lồng nhau.

| Prop | Kiểu | Mặc định | Ghi chú |
| ---- | ---- | -------- | ------- |
| `panel` | `ReactNode \| ({ collapsed }) => ReactNode` | — (bắt buộc) | Nội dung điều hướng phụ |
| `title` | `string` | — (bắt buộc) | Tiêu đề panel và tiêu đề ngăn kéo trên mobile |
| `labels` | `{ expand: string; collapse: string; close: string }` | — (bắt buộc) | Nhãn điều khiển hỗ trợ truy cập |
| `children` | `ReactNode` | — (bắt buộc) | Nội dung không gian làm việc chính |
| `defaultCollapsed` | `boolean` | `false` | Trạng thái thu gọn ban đầu trên desktop |
| `persistKey` | `string` | — | Khóa lưu trữ tùy chọn trong settings-store |
| `navigationKey` | `string \| number` | — | Đóng ngăn kéo trên mobile khi giá trị thay đổi |
| `width` / `collapsedWidth` | `number` | `264` / `64` | Chiều rộng thanh điều hướng khi mở rộng và khi thu gọn (px) |
| `height` | `string \| number` | `calc(100dvh - (offset + 24px))` | Giá trị ghi đè cho các bề mặt nhúng chẳng hạn như đồ thị |
| `layoutQuery` | `Breakpoint` | `'md'` | Breakpoint trên desktop để chuyển đổi giữa thanh cố định và ngăn kéo trên mobile |
| `offset` | `number` | `88` | Khoảng lệch trên khi dính (px) |
| `sx` | `SxProps<Theme>` | — | Style cho container bên ngoài |

`DocSidebar` hỗ trợ `compact`, đầy đủ nhãn tooltip/khả năng truy cập, định danh đích đến đang hoạt động và các giá trị `shortLabel` tùy chọn cho từng mục. Hãy ẩn các điều khiển tìm kiếm phụ trợ thay vì unmount chúng khi cần giữ lại trạng thái nhập liệu. Dashboard và các panel lồng nhau dùng chung `SidebarToggle` (`collapsed`, `labels: { expand, collapse }`) và `Scrollbar` theo theme; styling thanh cuộn cũng áp dụng cho các vùng tràn (overflow) lồng nhau thông qua CSS baseline của Prism. Trên thiết bị trỏ chính xác (fine pointer), thanh kéo (thumb) hiện ra khi di chuột (hover) hoặc focus bàn phím bên trong vùng đó mà không làm thay đổi bố cục. Thao tác cảm ứng giữ hiển thị các điều khiển gốc; chế độ forced-colors giữ nguyên màu sắc và kích thước gốc.

Nó sử dụng các điều khiển MUI gốc và Prism settings store dùng chung, bao gồm cơ chế dự phòng khi lưu trữ gặp lỗi. Phần thân của panel có thể bị remount khi vượt qua breakpoint của mobile; hãy nâng (lift) các bản nháp bền vững và trạng thái tìm kiếm lên feature sở hữu.

`DashboardLayout.labels` bản địa hóa việc đóng/mở điều hướng, thu gọn/mở rộng, vùng đánh dấu chính (main landmark) và liên kết bỏ qua (skip link). `slotProps.main.id` và `className` tích hợp với điều hướng focus và fragment của ứng dụng. Ngăn kéo trên mobile của nó tự đóng khi điều hướng router thực tế diễn ra; các đích đến khi thu gọn vẫn giữ tên hỗ trợ truy cập và các giá trị `aria-current`. Một trang web công khai và một không gian làm việc nên render các khung riêng biệt, thay vì đặt toàn bộ ứng dụng vào bên trong một container marketing bị giới hạn kích thước.

## `<DashboardLayout>` {#dashboardlayout}

Shell cho bảng điều khiển quản trị / vận hành. Thành phần này bọc các thành phần con trong một [`LayoutProvider`](#layoutprovider) và hiển thị thanh tiêu đề cùng với thanh điều hướng bên (`sidenav`), thanh điều hướng trên (`topnav`), hoặc cả hai — được điều khiển bởi `initialConfig.navigationMenuType` (mặc định là `'sidenav'`).

```tsx
import { DashboardLayout, UserMenu } from '@omnitron-dev/prism/layouts';
import type { LayoutNavData } from '@omnitron-dev/prism/layouts';
import { Outlet } from 'react-router-dom';

const navData: LayoutNavData = [
  {
    id: 'main',
    subheader: 'Overview',
    items: [
      { id: 'dashboard', title: 'Dashboard', path: '/', icon: <DashboardIcon /> },
      { id: 'apps', title: 'Apps', path: '/apps', icon: <AppsIcon /> },
    ],
  },
  {
    id: 'infra',
    subheader: 'Infrastructure',
    items: [
      { id: 'containers', title: 'Containers', path: '/containers', icon: <GridIcon /> },
      { id: 'nodes', title: 'Nodes', path: '/nodes', icon: <GridIcon /> },
      // Pre-filter navData by role/permission before passing it to DashboardLayout
      ...(isAdmin ? [{ id: 'settings', title: 'Settings', path: '/settings', icon: <CogIcon /> }] : []),
    ],
  },
];

function ConsoleShell() {
  return (
    <DashboardLayout
      logo={<Logo size={32} />}
      navData={navData}
      headerSlots={{
        centerArea: <CommandPaletteTrigger />,
        rightArea: (
          <>
            <NotificationsBell />
            <UserMenu user={{ name: 'Ada Lovelace', email: 'ada@example.com' }} />
          </>
        ),
      }}
      initialConfig={{ navigationMenuType: 'sidenav', sidenavVariant: 'default' }}
      persistKey="console"
    >
      <Outlet />
    </DashboardLayout>
  );
}
```

### Không gian làm việc giới hạn khung nhìn {#bounded-workspaces}

Đối với terminal, trình soạn thảo và các bảng điều khiển hạ tầng, hãy đặt `contentMode="workspace"`. Shell sử dụng `100dvh`, giữ phần đầu và chân trang nằm trong chiều cao khả dụng, đồng thời thiết lập cho vùng chính `minHeight: 0` và ẩn phần tràn (`overflow: hidden`). Các thành phần con nên dùng kích thước flex với `minHeight: 0` và `minWidth: 0`; đặt thanh cuộn trên bảng điều khiển sở hữu nó. Để cuộn các trang thông thường bên trong cùng một shell, hãy dùng `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`. Chế độ `document` mặc định vẫn giữ nguyên cơ chế cuộn trang thông thường cho các ứng dụng khác.

### Props {#props}

| Prop | Kiểu | Mặc định | Ghi chú |
| ---- | ---- | -------- | ------- |
| `children` | `ReactNode` | — | Nội dung trang (`<Outlet />` của bạn) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Luồng tài liệu thông thường, hoặc một shell giới hạn theo viewport nơi các bảng điều khiển tự quản lý việc cuộn |
| `navData` | `LayoutNavData` | — | Cây điều hướng — `LayoutNavSection[]` (xem bên dưới) |
| `headerSlots` | `HeaderSlots` | — | Nội dung thanh tiêu đề theo từng slot (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Logo hiển thị trong sidenav trên desktop và trong phần đầu của ngăn kéo trên di động (truyền `headerSlots.leftArea` để hiển thị logo trên thanh tiêu đề phía trên) |
| `compactLogo` | `ReactNode` | — | Logo thu gọn hiển thị trong các thanh điều hướng ở chế độ thu gọn / mini |
| `labels` | `Partial<DashboardLabels>` | — | Nhãn hỗ trợ truy cập đã được bản địa hóa cho các nút điều khiển điều hướng của shell |
| `footer` | `ReactNode` | — | Hiển thị ở cuối cột chính |
| `sidenavFooter` | `ReactNode` | — | Nội dung chân trang được ghim bên trong sidenav |
| `layoutQuery` | `Breakpoint` | `'lg'` | Breakpoint mà từ đó trở lên sidenav trên desktop sẽ hiển thị và ngăn kéo/nút menu di động sẽ ẩn đi |
| `initialConfig` | `Partial<LayoutConfig>` | — | Cấu hình bố cục ban đầu (loại điều hướng, biến thể sidenav, màu sắc điều hướng, …) |
| `persistKey` | `string` | — | Khi được thiết lập, trạng thái thu gọn của sidenav sẽ được lưu vào `localStorage` theo khóa này. Hãy dùng một khóa duy nhất cho mỗi bố cục (ví dụ `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header` chuyển tiếp tới `HeaderSection`; `main` nhận `{ id, className, sx, disablePadding, maxWidth }` |

**Không** có các prop `brand` / `navItems` / `topRight` / `topLeft` /
`sidebarWidth` / `defaultCollapsed` / `persistCollapse` /
`showBreadcrumbs` / `userRoles`. Thanh tiêu đề được ghép nối qua
`headerSlots`, logo được truyền qua `logo`, và điều hướng sử dụng `navData`.
Hãy lọc trước `navData` theo quyền/vai trò hiển thị trước khi truyền vào
`DashboardLayout` (các mục `Sidenav` / `Topnav` mặc định không tự động đánh giá
`allowedRoles` hoặc `allowedPermissions`; xem
[`LayoutNavItem`](#layoutnavitem)).

:::note{title="Nút menu trên di động được tự động thêm"}
Khi sidenav đang hoạt động, `DashboardLayout` tự động chèn một
`<IconButton>` dạng hamburger vào `leftArea` của thanh tiêu đề ở bên dưới ngưỡng `layoutQuery` (nút này bật/tắt ngăn kéo trên di động). Bạn không cần tự thêm nút này — mọi thứ bạn truyền vào `headerSlots.leftArea` sẽ hiển thị **sau** nút đó.
:::

### `LayoutNavData` {#layoutnavdata}

Điều hướng là một danh sách các **phân mục (section)**, mỗi phân mục có một tiêu đề phụ tùy chọn và một danh sách các mục:

```typescript
type LayoutNavData = LayoutNavSection[];

interface LayoutNavSection {
  id: string;
  subheader?: string;       // group heading
  collapsible?: boolean;    // fold inactive multi-item sections with subheader in Sidenav/MobileSidenav
  items: LayoutNavItem[];
}
```

### `LayoutNavItem` {#layoutnavitem}

```typescript
interface LayoutNavItem {
  id: string;                       // unique item ID (required)
  title: string;                    // display label
  path?: string;                    // route (leaf items)
  icon?: ReactNode;                 // icon element
  info?: ReactNode;                 // trailing info/label
  caption?: string;                 // secondary description text
  disabled?: boolean;
  external?: boolean;               // external link
  children?: LayoutNavItem[];       // nested menu — expands inline
  allowedRoles?: string[];          // visibility filter (roles)
  allowedPermissions?: string[];    // visibility filter (permissions)
  deepMatch?: boolean;              // active on child routes (default: true)
  current?: 'page' | 'location' | false; // explicit router-resolved aria-current override
  badge?: string | number;          // count / "new" indicator
  selectionPrefix?: string | string[]; // keep active across disjoint URL spaces
}
```

Thanh điều hướng bên và thanh điều hướng trên sẽ làm nổi bật phân mục tương ứng với đường dẫn hiện tại. Từ Prism 0.4.15, một liên kết nội bộ có thể mang theo bộ lọc hoặc fragment mà vẫn đánh dấu phân mục của nó là đang hoạt động. Ví dụ, một liên kết tới `/projects/reports/apps?stack=dev` vẫn giữ trạng thái nổi bật khi ở `/projects/reports/apps/dev/api`.

- **Khớp chính xác (Exact match)** so sánh các phân đoạn đường dẫn sau khi loại bỏ chuỗi truy vấn, fragment và dấu gạch chéo ở cuối.
- **`deepMatch`** mặc định cũng khớp với các đường dẫn con. Hãy dùng `deepMatch: false` trên trang tổng quan của workspace để khi mở một mục con, trạng thái nổi bật sẽ chuyển sang mục con đó.
- **`selectionPrefix`** thêm một tiền tố nguyên văn cho một URL thay thế. Một mục ở `/communities` có thể dùng `selectionPrefix: '/c/'` để vẫn giữ trạng thái hoạt động trên `/c/opensource`. Dấu gạch chéo ở cuối giúp phân biệt tiền tố này với `/calendar`.
- **`current`** (`'page' | 'location' | false`) cho phép lựa chọn do router phân giải ghi đè lên cơ chế khớp đường dẫn tích hợp sẵn (và thiết lập `aria-current`) một cách nhất quán trên cả `Sidenav`, `MobileSidenav` và `Topnav`.
- **`LayoutNavSection.collapsible: true`** thu gọn các phân mục nhiều mục không hoạt động có khai báo `subheader` trong `Sidenav` và `MobileSidenav` (chia sẻ trạng thái mở trong `LayoutContext`); phân mục đang hoạt động, các phân mục chỉ có một mục và thanh chỉ hiển thị biểu tượng thu gọn vẫn giữ nguyên trạng thái mở rộng.

`children`, `allowedRoles`, `allowedPermissions`, `badge`, và `external` là
các trường siêu dữ liệu ở mức kiểu (type-level) trên `LayoutNavItem` trong `v0.4.46`: các trình kết xuất mục tích hợp sẵn của
`Sidenav`, `MobileSidenav`, và `Topnav` chỉ kết xuất các mục phẳng và
**không** tự động mở rộng `children`, đánh giá `allowedRoles`/`allowedPermissions`, hay
kết xuất các thuộc tính `badge`/`external`. Hãy lọc trước `navData` theo
vai trò/quyền của người dùng trước khi truyền vào `DashboardLayout`, hoặc xây dựng một
`Sidenav` tùy chỉnh với `renderNavItem` và `useNavActive(pathname).isNestedActive`
khi bạn cần các nhóm lồng nhau có thể mở rộng.

### Hành vi {#behaviour}

- **Loại điều hướng** — `initialConfig.navigationMenuType` chọn
  `'sidenav'` (mặc định), `'topnav'`, hoặc `'combo'` (cả hai). Sidenav và
  combo kết xuất `Sidenav` + `MobileSidenav`; topnav và combo kết xuất thanh
  `Topnav`.
- **Biến thể sidenav** — `initialConfig.sidenavVariant` là `'default'`,
  `'mini'`, hoặc `'stacked'`; chiều rộng lấy từ `DRAWER_WIDTHS`
  (`full: 280`, `mini: 73`, `stackedExpanded: 300`,
  `stackedCollapsed: 72`). Trong `v0.4.46`, `'stacked'` chỉ điều chỉnh chiều rộng ngăn kéo
  (không kết xuất thanh phụ hai cột).
- **Đáp ứng (Responsive)** — tại/trên ngưỡng `layoutQuery`, `Sidenav` trên desktop hiển thị
  và nội dung chính được đẩy lệch một khoảng bằng chiều rộng ngăn kéo; bên dưới ngưỡng đó, thanh bên trở thành ngăn kéo `MobileSidenav` được bật/tắt bởi nút menu được chèn vào thanh tiêu đề. `MobileSidenav` phân giải các breakpoint thông qua `useTheme()` (hoạt động với cả theme tùy chỉnh hoặc theme MUI mặc định), đóng với `transitionDuration: 0` (ngay lập tức giải phóng bẫy tiêu điểm modal và khóa cuộn thân trang) khi viewport mở rộng tới `layoutQuery` hoặc khi `prefers-reduced-motion` đang bật, và đóng bình thường khi thay đổi route trên di động.
- **Lưu trạng thái thu gọn** — việc bật/tắt thu gọn được lưu vào kho cài đặt theo `persistKey` (và được khôi phục khi mount). Nếu không có `persistKey`, trạng thái thu gọn chỉ lưu trong bộ nhớ.
- **Khả năng truy cập (Accessibility)** — kết xuất một `SkipLink` tới `#main-content`, một mốc `role="main"`, và các nhãn ARIA cho thanh tiêu đề / điều hướng.

### `DashboardContent` {#dashboardcontent}

Thành phần bọc có đệm (padding) tùy chọn cho nội dung được kết xuất bên trong `<main>` của bảng điều khiển (tiện lợi khi bạn không truyền `slotProps.main`):

```tsx
import { DashboardContent } from '@omnitron-dev/prism/layouts';

<DashboardContent maxWidth="xl">
  <PageHeader title="Apps" />
  <AppsTable />
</DashboardContent>
```

| Prop | Kiểu | Mặc định |
| ---- | ---- | -------- |
| `children` | `ReactNode` | — |
| `disablePadding` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | — |
| `sx` | `SxProps<Theme>` | — |

### Mật độ bố cục {#layout-density}

Mật độ là một thiết lập trên kho cài đặt của Prism, không phải là prop của bố cục —
đọc/ghi nó bằng `useSettingsStore`:

```tsx
import { useSettingsStore } from '@omnitron-dev/prism';

function DensityToggle() {
  const density = useSettingsStore((s) => s.density);
  const setDensity = useSettingsStore((s) => s.setDensity);
  return (
    <select value={density} onChange={(e) => setDensity(e.target.value as any)}>
      <option value="compact">Compact</option>
      <option value="standard">Standard</option>
      <option value="comfortable">Comfortable</option>
    </select>
  );
}
```

`ComponentDensity` có giá trị là `'compact' | 'standard' | 'comfortable'`. Bảng,
danh sách và biểu mẫu sẽ phản hồi theo thiết lập này thông qua các token khoảng cách của theme.

## Bố cục xác thực {#auth-layouts}

Có ba shell xác thực. `AuthSplitLayout` và `AuthSimpleLayout` dùng chung một
thanh tiêu đề chứa liên kết trợ giúp (`showHelp`, `helpUrl`, `helpText`, `settingsButton`), trong khi
`AuthCenteredLayout` chỉ hiển thị một logo ở góc (tùy chọn) và một thẻ (card) căn giữa.
Không shell nào trong số này yêu cầu `LayoutProvider`.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Biểu mẫu dạng thẻ căn giữa trên nền chuyển sắc nhẹ — mặc định cho đăng nhập /
đăng ký / đặt lại mật khẩu / xác minh.

```tsx
import { AuthCenteredLayout } from '@omnitron-dev/prism/layouts';

function SignInPage() {
  return (
    <AuthCenteredLayout logo={<Logo />}>
      <SignInForm />
    </AuthCenteredLayout>
  );
}
```

| Prop | Kiểu | Mặc định |
| ---- | ---- | -------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `maxWidth` | `number \| string` | `420` |
| `sx` | `SxProps<Theme>` | — |

Thành phần đồng hành: `AuthCenteredContent` — một thành phần bọc thẻ độc lập
(`children`, `maxWidth = 420`, `sx`) để tự ghép shell căn giữa của riêng bạn.

### `<AuthSplitLayout>` {#authsplitlayout}

Chia đôi màn hình: khung hình minh họa mang dấu ấn thương hiệu ở bên trái (ẩn dưới ngưỡng `md`),
biểu mẫu ở bên phải. Bao gồm một liên kết trợ giúp tích hợp sẵn trong thanh tiêu đề.

```tsx
import { AuthSplitLayout } from '@omnitron-dev/prism/layouts';

function SignInPage() {
  return (
    <AuthSplitLayout
      logo={<Logo />}
      title="Welcome to Platform"
      subtitle="Sign in to continue to your dashboard"
      illustration={<img src="/auth-illustration.svg" alt="" />}
    >
      <SignInForm />
    </AuthSplitLayout>
  );
}
```

| Prop | Kiểu | Mặc định |
| ---- | ---- | -------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `title` | `string` | `'Welcome'` |
| `subtitle` | `string` | — |
| `illustration` | `ReactNode` | — |
| `showHelp` | `boolean` | `true` |
| `helpUrl` | `string` | `'/help'` |
| `helpText` | `string` | `'Need help?'` |
| `settingsButton` | `ReactNode` | — |
| `maxWidth` | `number \| string` | `480` |
| `illustrationSx` | `SxProps<Theme>` | — |
| `sx` | `SxProps<Theme>` | — |

Khung hình minh họa sẽ bị ẩn dưới breakpoint `md`; khi đó biểu mẫu
chiếm toàn bộ chiều rộng. Các thành phần đồng hành `AuthSplitIllustration`
(`title` / `subtitle` / `illustration` / `sx`) và `AuthSplitContent`
(`children` / `maxWidth` / `sx`) cho phép bạn tự lắp ráp bố cục chia đôi tùy chỉnh.

### `<AuthSimpleLayout>` {#authsimplelayout}

Shell tối giản chỉ có thanh tiêu đề chứa liên kết trợ giúp — dành cho trang lỗi (404 /
500), trang bảo trì, hoặc các biểu mẫu xác thực gọn nhẹ.

```tsx
import { AuthSimpleLayout } from '@omnitron-dev/prism/layouts';

function NotFoundPage() {
  return (
    <AuthSimpleLayout logo={<Logo />} compact>
      <NotFoundContent />
    </AuthSimpleLayout>
  );
}
```

| Prop | Kiểu | Mặc định |
| ---- | ---- | -------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `showHelp` | `boolean` | `true` |
| `helpUrl` | `string` | `'/help'` |
| `helpText` | `string` | `'Need help?'` |
| `settingsButton` | `ReactNode` | — |
| `compact` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | `'lg'` |
| `sx` | `SxProps<Theme>` | — |

Với `compact`, nội dung được căn giữa trong một cột rộng `448px`; nếu không, nội dung sẽ
lấp đầy một `<Container maxWidth={maxWidth}>`. Thành phần đồng hành:
`SimpleCompactContent` (`children` / `sx`) cho riêng phần bọc thu gọn.

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` tự động mount một `LayoutProvider` cho bạn. Chỉ sử dụng trực tiếp thành phần này
khi bạn xây dựng một shell kiểu bảng điều khiển tùy chỉnh từ các thành phần cơ bản (primitives)
và cần truy cập vào cấu hình bố cục + trạng thái điều hướng.

```tsx
import { LayoutProvider, useLayoutContext } from '@omnitron-dev/prism/layouts';

<LayoutProvider initialConfig={{ navigationMenuType: 'combo' }} persistKey="admin">
  <CustomShell />
</LayoutProvider>
```

| Prop | Kiểu | Mặc định |
| ---- | ---- | -------- |
| `children` | `ReactNode` | — |
| `initialConfig` | `Partial<LayoutConfig>` | — |
| `persistKey` | `string` | — |

`LayoutConfig` lưu giữ: `navigationMenuType` (`'sidenav' \| 'topnav' \| 'combo'`),
`sidenavVariant` (`'default' \| 'mini' \| 'stacked'`), `sidenavCollapsed`,
`topnavVariant`, `navColor` (`'default' \| 'vibrant' \| 'integrate'`),
`drawerOpen`, `drawerWidth`, và `compactLayout`.

### Hooks {#hooks}

| Hook | Giá trị trả về |
| ---- | -------------- |
| `useLayoutContext()` | Toàn bộ context: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen` / `setOpenItems`, `isNavItemActive`, `isNestedItemActive`. Ném ngoại lệ nếu gọi bên ngoài `LayoutProvider`. |
| `useLayoutConfig()` | Chỉ trả về `LayoutConfig` hiện tại. |
| `useSidenavVisible()` | `true` đối với `'sidenav'` / `'combo'`. |
| `useTopnavVisible()` | `true` đối với `'topnav'` / `'combo'`. |
| `useNavActive(pathname)` | `{ isItemActive, isNestedActive }` cho một đường dẫn nhất định (truyền `useLocation().pathname` từ router của bạn). |

```tsx
import { useLayoutContext } from '@omnitron-dev/prism/layouts';

function CollapseToggle() {
  const { config, toggleSidenavCollapse } = useLayoutContext();
  return (
    <IconButton onClick={toggleSidenavCollapse}>
      {config.sidenavCollapsed ? <MenuOpenIcon /> : <MenuIcon />}
    </IconButton>
  );
}
```

## Các thành phần cơ bản (shell tùy chỉnh) {#core-primitives-custom-shells}

<PrismExample example="doc-layout" hydrate="visible" locale="vi" />

Khi không có shell dựng sẵn nào phù hợp, hãy tự kết hợp shell của riêng bạn từ các thành phần cơ bản. Không có `<CoreLayout>` — `LayoutSection` là container gốc, `HeaderSection` là header theo slot, và `MainSection` là một thẻ `<main>` có padding.

```tsx
import {
  LayoutSection,
  MainSection,
  HeaderSection,
  Sidenav,
} from '@omnitron-dev/prism/layouts';

function CustomShell() {
  return (
    <LayoutSection
      headerSection={
        <HeaderSection
          slots={{ leftArea: <Logo />, rightArea: <UserMenu user={user} /> }}
        />
      }
      sidebarSection={<Sidenav navData={navData} />}
      footerSection={<Footer />}
    >
      <MainSection>
        <Outlet />
      </MainSection>
    </LayoutSection>
  );
}
```

### `LayoutSection` {#layoutsection}

| Prop | Kiểu | Ghi chú |
| ---- | ---- | ------- |
| `headerSection` | `ReactNode` | Được render ở phía trên cùng |
| `sidebarSection` | `ReactNode` | Render một hàng flex gồm sidebar+main khi có mặt |
| `footerSection` | `ReactNode` | Được render ở dưới cùng của cột chính |
| `children` | `ReactNode` | Nội dung chính |
| `cssVars` | `Record<string, string \| number>` | Ghi đè các biến CSS của bố cục |
| `sx` | `SxProps<Theme>` | — |

`MainSection` chỉ nhận `children` + `sx` (cột flex `<main>` có padding).

### `HeaderSection` {#headersection}

Một `AppBar` cố định (sticky) dựa trên slot với hiệu ứng làm mờ/nâng độ nổi khi cuộn trang. Được dùng nội bộ bởi các bố cục dashboard và auth dạng split/simple; cũng có thể dùng độc lập.

| Prop | Kiểu | Mặc định | Ghi chú |
| ---- | ---- | -------- | ------- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | `SxProps` cho từng slot + `container` + `toolbar` | — | Tùy chỉnh style cho từng slot, container hoặc toolbar |
| `disableSticky` | `boolean` | `false` | Sử dụng `position="static"` |
| `disableOffset` | `boolean` | `false` | Tắt lớp nền làm mờ khi cuộn trang |
| `disableElevation` | `boolean` | `false` | Tắt đổ bóng khi cuộn trang |
| `containerized` | `boolean` | `false` | Bọc toolbar trong một `Container` có chiều rộng tối đa |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | Chiều rộng của container khi bật `containerized` |
| `sx` | `SxProps<Theme>` | — | — |

Thành phần đi kèm `HeaderToolbar` (`children` / `sx`) là thanh công cụ trần không có wrapper `AppBar`.

### `UserMenu` {#usermenu}

Dropdown tài khoản kích hoạt bằng avatar, được thiết kế cho `rightArea` của header.

```tsx
import { UserMenu } from '@omnitron-dev/prism/layouts';

<UserMenu
  user={{ name: 'Ada Lovelace', email: 'ada@example.com', role: 'Admin' }}
  menuItems={[
    { key: 'profile', label: 'Profile', onClick: goToProfile },
    { key: 'logout', label: 'Sign out', destructive: true, onClick: signOut },
  ]}
  showEmail
/>
```

| Prop | Kiểu | Mặc định |
| ---- | ---- | -------- |
| `user` | `UserMenuUser` (`{ name; email?; avatarUrl?; role? }`) | — (bắt buộc) |
| `menuItems` | `UserMenuItem[]` | — |
| `header` / `footer` | `ReactNode` | — |
| `avatarSize` | `'small' \| 'medium' \| 'large'` | `'medium'` |
| `showEmail` | `boolean` | `true` |
| `showRole` | `boolean` | `false` |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

Mỗi `UserMenuItem` có dạng `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`.

## Kết hợp nhiều bố cục trong cùng một ứng dụng {#mixing-layouts-in-one-app}

Các bố cục chỉ đơn thuần là wrapper cho route-element — react-router 7 sẽ xử lý phần còn lại. Khi sử dụng `AuthGuard` và `GuestGuard` từ `@omnitron-dev/prism/auth` (hoặc `@omnitron-dev/prism/blocks`), hãy truyền hook `useAuth` của bạn vào; nếu thay vào đó bạn import các guard đã gắn context sẵn từ `@omnitron-dev/netron-react/auth`, `useAuth` sẽ tự động được đọc từ `<AuthProvider>`:

```tsx
<Routes>
  {/* Auth flow */}
  <Route
    element={
      <GuestGuard useAuth={useAuth}>
        <AuthCenteredLayout logo={<Logo />}>
          <Outlet />
        </AuthCenteredLayout>
      </GuestGuard>
    }
  >
    <Route path="/sign-in" element={<SignInForm />} />
    <Route path="/sign-up" element={<SignUpForm />} />
  </Route>

  {/* Authenticated app */}
  <Route element={<AuthGuard useAuth={useAuth}><ConsoleShell /></AuthGuard>}>
    <Route path="/dashboard" element={<DashboardPage />} />
    <Route path="/apps" element={<AppsPage />} />
  </Route>

  {/* Error pages */}
  <Route path="*" element={<AuthSimpleLayout logo={<Logo />} compact><NotFound /></AuthSimpleLayout>} />
</Routes>
```

(`ConsoleShell` là wrapper `DashboardLayout` được trình bày ở đầu trang này; nó render `<Outlet />` cho các route con khớp điều kiện.)

## Xem thêm {#see-also}

- [Blocks](./blocks.md) — các thành phần tổng hợp thường nằm bên trong bố cục
- [Danh mục components](./components.md) — các component được sử dụng trong bố cục tùy chỉnh
- [Theme](./theme.md) — các token mật độ / khoảng cách
