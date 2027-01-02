---
sidebar_position: 4
id: "vi/frontend/prism/layouts"
slug: "/vi/docs/frontend/prism/layouts"
title: "Bố cục"
description: "DashboardLayout + ba bố cục xác thực + các thành phần bố cục cốt lõi."
locale: "vi"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "e63409b3ca8418f1"
---

# Bố cục {#layouts}

Layout là các component khung trang — chúng quản lý phần giao diện khung (sidebar, header, footer) và chèn nội dung route của bạn vào vị trí tương ứng (thường là `<Outlet />` của react-router).

Mọi thứ đều nằm dưới một subpath **duy nhất** là `@omnitron-dev/prism/layouts`. **Không có** các deep import `/layouts/dashboard`, `/layouts/auth` hay `/layouts/core` — ánh xạ `exports` của gói chỉ khai báo `./layouts`, vì vậy các deep import sẽ không phân giải được.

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
| `DashboardContent` | Wrapper nội dung có khoảng đệm để dùng bên trong thẻ `<main>` của dashboard |
| `PanelLayout` / `SidebarToggle` | Điều hướng lồng nhau với trạng thái thu gọn độc lập và nút điều khiển cạnh dùng chung |
| `Sidenav` / `MobileSidenav` | Sidebar cho desktop / mobile (được render bởi `DashboardLayout`) |
| `AuthCenteredLayout` | Khung xác thực căn giữa dạng thẻ (đăng nhập / đăng ký / đặt lại mật khẩu) |
| `AuthSplitLayout` | Khung xác thực chia đôi màn hình (hình minh họa + biểu mẫu) |
| `AuthSimpleLayout` | Khung tối giản cho xác thực / trang lỗi / bảo trì |
| `LayoutProvider` | Context provider lưu cấu hình bố cục + trạng thái điều hướng |
| `LayoutSection` / `MainSection` | Các thành phần cấu trúc cơ bản cho khung tùy chỉnh |
| `HeaderSection` / `HeaderToolbar` | Header cố định (sticky) dựa trên slot |
| `UserMenu` | Dropdown tài khoản kích hoạt bằng avatar cho `rightArea` của header |
| `LayoutGlobalStyles` | Trình trợ giúp biến CSS bố cục toàn cục (`DRAWER_WIDTHS`, `HEADER_HEIGHTS`, `LAYOUT_CSS_VARS`, `DEFAULT_LAYOUT_CSS_VARS`, `defaultLayoutConfig`, `LayoutContext`, `getBaseLayoutCssVars`, `getNavColorCssVars`, `mergeLayoutCssVars`) |

(`Topnav` là một component nội bộ được `DashboardLayout` render cho các chế độ `'topnav'` và `'combo'` và không được export từ `@omnitron-dev/prism/layouts`.)

**Không có** một component `<AuthLayout>` đơn lẻ nào (chỉ có các _type_ `AuthLayoutProps` / `AuthLayoutVariant`), và cũng **không có** `<CoreLayout>` — khung tối giản được ghép từ `LayoutSection` + `HeaderSection`, hoặc bạn có thể sử dụng `AuthSimpleLayout`.

## Điều hướng phụ với `<PanelLayout>` {#secondary-navigation-with-panellayout}

Sử dụng một `DashboardLayout` cho ứng dụng và đặt `PanelLayout` bên trong nó cho nội dung kho ngữ liệu (corpus), điều hướng tài liệu, chỉ mục đồ thị hoặc công cụ quản trị. Mỗi panel có thể thu gọn độc lập. Trình soạn thảo chính vẫn được giữ nguyên trạng thái mount khi panel thu gọn hoặc mobile drawer của nó mở ra. Hãy render panel dưới dạng một hàm để cung cấp điều hướng thu gọn (compact) mà vẫn giữ nguyên cùng một component và trạng thái của nó. Một React node thông thường vẫn được giữ mount nhưng bị ẩn đi khi thu gọn. Mobile drawer giữ lại nội dung bên trong giữa các lần đóng mở.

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

`PanelLayout` không yêu cầu router. `navigationKey` sẽ đóng mobile drawer sau khi thành phần chứa thay đổi lựa chọn; các ứng dụng dùng route có thể truyền `useLocation().key`. Thuộc tính này không đặt lại tùy chọn trên desktop. Hãy dùng các giá trị `persistKey` riêng biệt cho sidebar của ứng dụng và từng loại panel lồng nhau.

| Prop | Kiểu | Mặc định | Ghi chú |
| ---- | ---- | -------- | ------- |
| `panel` | `ReactNode \| ({ collapsed }) => ReactNode` | — (bắt buộc) | Nội dung điều hướng phụ |
| `title` | `string` | — (bắt buộc) | Tiêu đề của header panel và mobile drawer |
| `labels` | `{ expand: string; collapse: string; close: string }` | — (bắt buộc) | Nhãn điều khiển hỗ trợ trợ năng |
| `children` | `ReactNode` | — (bắt buộc) | Nội dung không gian làm việc chính |
| `defaultCollapsed` | `boolean` | `false` | Trạng thái thu gọn ban đầu trên desktop |
| `persistKey` | `string` | — | Khóa lưu trữ tùy chọn vào settings-store |
| `navigationKey` | `string` | — | Đóng mobile drawer khi giá trị thay đổi |
| `width` / `collapsedWidth` | `number` | `264` / `64` | Chiều rộng thanh rail khi mở rộng và khi thu gọn (px) |
| `height` | `string \| number` | `calc(100dvh - (offset + 24px))` | Ghi đè chiều cao cho các bề mặt nhúng chẳng hạn như đồ thị |
| `layoutQuery` | `Breakpoint` | `'md'` | Breakpoint của desktop để chuyển giữa thanh rail cố định và mobile drawer |
| `offset` | `number` | `88` | Khoảng cách bù phía trên khi cố định (px) |
| `sx` | `SxProps<Theme>` | — | Style cho container ngoài cùng |

`DocSidebar` hỗ trợ chế độ `compact`, đầy đủ nhãn tooltip/trợ năng, định danh đích đang hoạt động và các giá trị `shortLabel` tùy chọn cho từng mục. Hãy ẩn các điều khiển tìm kiếm phụ thay vì unmount chúng khi cần giữ trạng thái nhập liệu. Dashboard và các panel lồng nhau dùng chung `SidebarToggle` (`collapsed`, `labels: { expand, collapse }`) và `Scrollbar` theo theme; styling thanh cuộn cũng được áp dụng cho các vùng tràn (overflow) lồng nhau thông qua CSS baseline của Prism. Với con trỏ chính xác (chuột), thanh kéo sẽ hiện ra khi di chuột hoặc có tiêu điểm bàn phím bên trong vùng mà không làm thay đổi bố cục. Thiết bị cảm ứng vẫn hiển thị thanh điều khiển gốc; chế độ forced-colors giữ nguyên màu sắc và kích thước gốc.

Thành phần này sử dụng các control gốc của MUI và settings store dùng chung của Prism, bao gồm cả cơ chế dự phòng khi lưu trữ gặp lỗi. Phần thân panel có thể bị remount khi vượt qua breakpoint mobile; hãy đưa các bản nháp cần giữ lâu dài và trạng thái tìm kiếm lên tính năng sở hữu.

`DashboardLayout.labels` bản địa hóa nhãn đóng/mở điều hướng, thu gọn/mở rộng, landmark chính và liên kết bỏ qua (skip link). `slotProps.main.id` và `className` tích hợp với điều hướng tiêu điểm (focus) và điều hướng fragment của ứng dụng. Mobile drawer của nó sẽ đóng khi có điều hướng router thực sự; các đích đang ở trạng thái thu gọn vẫn giữ nguyên tên trợ năng và giá trị `aria-current`. Một trang web công khai và một không gian làm việc nên render các khung (shell) tách biệt, thay vì đặt toàn bộ ứng dụng vào bên trong một container marketing có giới hạn kích thước.

## `<DashboardLayout>` {#dashboardlayout}

Khung giao diện console dành cho quản trị viên / người vận hành. Thành phần này bọc các phần tử con trong một
[`LayoutProvider`](#layoutprovider) và hiển thị thanh header cùng với
sidenav, topnav, hoặc cả hai — được điều khiển bởi `initialConfig.navigationMenuType`
(mặc định là `'sidenav'`).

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

Đối với terminal, trình soạn thảo và các console hạ tầng, hãy đặt `contentMode="workspace"`. Khung giao diện sử dụng `100dvh`, giữ header và footer nằm gọn trong chiều cao khả dụng, đồng thời đặt `minHeight: 0` và ẩn phần tràn (hidden overflow) cho vùng nội dung chính. Các phần tử con nên sử dụng kích thước flex với `minHeight: 0` và `minWidth: 0`; hãy đặt cơ chế cuộn trên panel quản lý nội dung đó. Để cuộn các trang thông thường bên trong cùng một khung giao diện, hãy dùng `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`. Chế độ mặc định `document` giữ nguyên hành vi cuộn trang thông thường cho các ứng dụng khác.

### Thuộc tính (Props) {#props}

| Prop | Kiểu | Mặc định | Ghi chú |
| ---- | ---- | -------- | ------- |
| `children` | `ReactNode` | — | Nội dung trang (`<Outlet />` của bạn) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Luồng tài liệu (document flow), hoặc khung giao diện giới hạn theo viewport trong đó các panel tự quản lý việc cuộn |
| `navData` | `LayoutNavData` | — | Cây điều hướng — `LayoutNavSection[]` (xem bên dưới) |
| `headerSlots` | `HeaderSlots` | — | Nội dung header theo từng vị trí (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Logo hiển thị trong sidenav trên desktop và bên trong header của ngăn kéo trên thiết bị di động (truyền `headerSlots.leftArea` để hiển thị logo ở thanh header trên cùng) |
| `compactLogo` | `ReactNode` | — | Logo thu gọn hiển thị trong các thanh điều hướng thu nhỏ / mini |
| `labels` | `Partial<DashboardLabels>` | — | Nhãn hỗ trợ truy cập đã bản địa hóa cho các nút điều khiển điều hướng của khung giao diện |
| `footer` | `ReactNode` | — | Được hiển thị ở cuối cột chính |
| `sidenavFooter` | `ReactNode` | — | Nội dung chân trang được ghim bên trong sidenav |
| `layoutQuery` | `Breakpoint` | `'lg'` | Breakpoint mà tại đó hoặc lớn hơn, sidenav trên desktop sẽ hiển thị và ngăn kéo di động / nút menu sẽ ẩn đi |
| `initialConfig` | `Partial<LayoutConfig>` | — | Cấu hình bố cục ban đầu (kiểu điều hướng, biến thể sidenav, màu điều hướng, …) |
| `persistKey` | `string` | — | Khi được thiết lập, trạng thái thu gọn của sidenav được lưu vào `localStorage` theo khóa này. Sử dụng một khóa duy nhất cho mỗi bố cục (ví dụ `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header` chuyển tiếp tới `HeaderSection`; `main` chấp nhận `{ id, className, sx, disablePadding, maxWidth }` |

Hoàn toàn **không** có prop `brand` / `navItems` / `topRight` / `topLeft` /
`sidebarWidth` / `defaultCollapsed` / `persistCollapse` /
`showBreadcrumbs` / `userRoles`. Phần header được cấu thành qua
`headerSlots`, logo đi qua `logo`, và điều hướng sử dụng `navData`.
Hãy lọc trước `navData` theo quyền/vai trò hiển thị trước khi truyền vào
`DashboardLayout` (các mục `Sidenav` / `Topnav` mặc định không tự động đánh giá
`allowedRoles` hay `allowedPermissions`; xem
[`LayoutNavItem`](#layoutnavitem)).

:::note{title="Nút menu di động hoạt động tự động"}
Khi sidenav đang hoạt động, `DashboardLayout` tự động chèn một
`<IconButton>` dạng hamburger vào `leftArea` của header ở dưới ngưỡng `layoutQuery` (nút này
dùng để bật/tắt ngăn kéo trên di động). Bạn không cần tự thêm nút này —
bất kỳ thành phần nào bạn truyền vào `headerSlots.leftArea` đều sẽ hiển thị **sau** nút đó.
:::

### `LayoutNavData` {#layoutnavdata}

Điều hướng là một danh sách các **phần (sections)**, mỗi phần có một tiêu đề phụ tùy chọn (subheader)
và một danh sách các mục (items):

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

Thanh điều hướng bên và thanh điều hướng trên cùng sẽ đánh dấu nổi bật phần tương ứng với pathname hiện tại. Từ Prism 0.4.15, một liên kết nội bộ có thể mang bộ lọc hoặc fragment mà vẫn đánh dấu phần đó là đang hoạt động. Ví dụ: một liên kết đến `/projects/reports/apps?stack=dev` vẫn được đánh dấu nổi bật tại `/projects/reports/apps/dev/api`.

- **Khớp chính xác (Exact match)** so sánh các phân đoạn đường dẫn sau khi loại bỏ query, fragment và dấu gạch chéo ở cuối.
- **`deepMatch`** cũng khớp với các đường dẫn con theo mặc định. Hãy sử dụng `deepMatch: false` trên trang tổng quan không gian làm việc để khi mở một phần con, phần đánh dấu nổi bật sẽ chuyển sang đó.
- **`selectionPrefix`** thêm một tiền tố dạng chuỗi nguyên văn cho một URL thay thế. Một mục tại `/communities` có thể dùng `selectionPrefix: '/c/'` để giữ trạng thái hoạt động trên `/c/opensource`. Dấu gạch chéo ở cuối giúp phân biệt tiền tố này với `/calendar`.
- **`current`** (`'page' | 'location' | false`) cho phép lựa chọn do router phân giải ghi đè lên cơ chế khớp đường dẫn tích hợp (và thiết lập `aria-current`) một cách nhất quán trên `Sidenav`, `MobileSidenav` và `Topnav`.
- **`LayoutNavSection.collapsible: true`** thu gọn các phần gồm nhiều mục không hoạt động có khai báo `subheader` trong `Sidenav` và `MobileSidenav` (chia sẻ trạng thái mở trong `LayoutContext`); phần đang hoạt động, các phần chỉ có một mục và thanh thu gọn chỉ hiển thị biểu tượng vẫn luôn được mở rộng.

`children`, `allowedRoles`, `allowedPermissions`, `badge`, và `external` là
các trường siêu dữ liệu ở cấp kiểu (type-level metadata) trên `LayoutNavItem` trong `v0.4.51`: các trình kết xuất mục tích hợp sẵn của
`Sidenav`, `MobileSidenav`, và `Topnav` hiển thị các mục phẳng (flat items) và
**không** tự động mở rộng `children`, đánh giá `allowedRoles`/`allowedPermissions`, hoặc
hiển thị các thuộc tính `badge`/`external`. Hãy lọc trước `navData` theo
vai trò/quyền của người dùng trước khi truyền vào `DashboardLayout`, hoặc xây dựng một
`Sidenav` tùy chỉnh bằng `renderNavItem` và `useNavActive(pathname).isNestedActive`
khi bạn cần các nhóm lồng nhau có thể mở rộng.

### Hành vi {#behaviour}

- **Kiểu điều hướng** — `initialConfig.navigationMenuType` chọn
  `'sidenav'` (mặc định), `'topnav'`, hoặc `'combo'` (cả hai). Sidenav và
  combo hiển thị `Sidenav` + `MobileSidenav`; topnav và combo hiển thị thanh
  `Topnav`.
- **Các biến thể của Sidenav** — `initialConfig.sidenavVariant` nhận `'default'`,
  `'mini'`, hoặc `'stacked'`; chiều rộng được lấy từ `DRAWER_WIDTHS`
  (`full: 280`, `mini: 73`, `stackedExpanded: 300`,
  `stackedCollapsed: 72`). Trong `v0.4.51`, `'stacked'` chỉ điều chỉnh chiều rộng ngăn kéo
  (không hiển thị thanh phụ hai cột).
- **Đáp ứng (Responsive)** — ở mức bằng hoặc lớn hơn `layoutQuery`, `Sidenav` trên desktop hiển thị
  và nội dung chính được đẩy lùi vào một khoảng bằng chiều rộng ngăn kéo; dưới mức đó,
  thanh bên trở thành ngăn kéo `MobileSidenav` được bật/tắt bằng nút menu được chèn vào
  header. `MobileSidenav` phân giải các breakpoint thông qua
  `useTheme()` (hoạt động với cả theme tùy chỉnh hoặc theme MUI mặc định),
  đóng lại với `transitionDuration: 0` (lập tức giải phóng
  bẫy tiêu điểm modal và khóa cuộn thân trang) khi khung nhìn mở rộng tới
  `layoutQuery` hoặc `prefers-reduced-motion` đang bật, và đóng bình thường
  khi chuyển route trên thiết bị di động.
- **Lưu trạng thái thu gọn** — việc bật/tắt thu gọn được lưu vào store cài đặt
  theo `persistKey` (và được khôi phục khi mount). Nếu không có
  `persistKey`, trạng thái thu gọn chỉ tồn tại trong bộ nhớ.
- **Khả năng truy cập (Accessibility)** — hiển thị một `SkipLink` dẫn tới `#main-content`, một
  vùng đánh dấu `role="main"`, và các nhãn ARIA cho header / nav.

### `DashboardContent` {#dashboardcontent}

Lớp bọc có khoảng đệm (padding) tùy chọn cho nội dung hiển thị bên trong `<main>` của dashboard
(rất tiện khi bạn không truyền `slotProps.main`):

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

Mật độ hiển thị (density) là một thiết lập trên store cài đặt của Prism, không phải một prop của bố cục —
đọc/ghi giá trị này bằng `useSettingsStore`:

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

`ComponentDensity` là `'compact' | 'standard' | 'comfortable'`. Bảng,
danh sách và biểu mẫu phản hồi theo thiết lập này thông qua các token giãn cách của theme.

## Bố cục xác thực {#auth-layouts}

Có ba khung giao diện xác thực. `AuthSplitLayout` và `AuthSimpleLayout` dùng chung một
header liên kết trợ giúp (`showHelp`, `helpUrl`, `helpText`, `settingsButton`), trong khi
`AuthCenteredLayout` chỉ hiển thị một logo ở góc (tùy chọn) và một thẻ (card) căn giữa.
Không thành phần nào trong số này yêu cầu `LayoutProvider`.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Biểu mẫu căn giữa dạng thẻ trên nền chuyển sắc nhẹ nhàng — mặc định cho đăng nhập /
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

Thành phần đi kèm: `AuthCenteredContent` — một lớp bọc thẻ độc lập
(`children`, `maxWidth = 420`, `sx`) để tự ghép khung giao diện căn giữa của riêng bạn.

### `<AuthSplitLayout>` {#authsplitlayout}

Chia đôi màn hình: khung minh họa mang dấu ấn thương hiệu ở bên trái (ẩn dưới ngưỡng `md`),
biểu mẫu ở bên phải. Bao gồm một liên kết trợ giúp tích hợp sẵn ở header.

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

Khung minh họa bị ẩn dưới breakpoint `md`; khi đó biểu mẫu
sẽ chiếm toàn bộ chiều rộng. Các thành phần đi kèm `AuthSplitIllustration`
(`title` / `subtitle` / `illustration` / `sx`) và `AuthSplitContent`
(`children` / `maxWidth` / `sx`) cho phép bạn tự lắp ráp bố cục chia đôi tùy chỉnh.

### `<AuthSimpleLayout>` {#authsimplelayout}

Khung giao diện tối giản chỉ có header liên kết trợ giúp — dành cho các trang lỗi (404 /
500), trang bảo trì, hoặc các biểu mẫu xác thực nhỏ gọn.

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
lấp đầy `<Container maxWidth={maxWidth}>`. Thành phần đi kèm:
`SimpleCompactContent` (`children` / `sx`) khi chỉ cần dùng lớp bọc thu gọn.

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` tự động gắn một `LayoutProvider` cho bạn. Chỉ sử dụng trực tiếp
thành phần này khi bạn xây dựng một khung giao diện kiểu dashboard tùy chỉnh từ các thành phần cơ sở
và cần truy cập cấu hình bố cục + trạng thái điều hướng.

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

`LayoutConfig` chứa: `navigationMenuType` (`'sidenav' \| 'topnav' \| 'combo'`),
`sidenavVariant` (`'default' \| 'mini' \| 'stacked'`), `sidenavCollapsed`,
`topnavVariant`, `navColor` (`'default' \| 'vibrant' \| 'integrate'`),
`drawerOpen`, `drawerWidth`, và `compactLayout`.

### Các hook {#hooks}

| Hook | Giá trị trả về |
| ---- | -------------- |
| `useLayoutContext()` | Toàn bộ context: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen` / `setOpenItems`, `isNavItemActive`, `isNestedItemActive`. Ném ra lỗi nếu dùng ngoài `LayoutProvider`. |
| `useLayoutConfig()` | Chỉ trả về `LayoutConfig` hiện tại. |
| `useSidenavVisible()` | `true` đối với `'sidenav'` / `'combo'`. |
| `useTopnavVisible()` | `true` đối với `'topnav'` / `'combo'`. |
| `useNavActive(pathname)` | `{ isItemActive, isNestedActive }` cho một pathname cho trước (truyền `useLocation().pathname` từ router của bạn). |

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

## Các primitive cốt lõi (shell tùy chỉnh) {#core-primitives-custom-shells}

<PrismExample example="doc-layout" hydrate="visible" locale="vi" />

Khi không có shell dựng sẵn nào phù hợp, hãy tự kết hợp shell của riêng bạn từ các
primitive cốt lõi. Không có `<CoreLayout>` — `LayoutSection` là container gốc
(nó đã render `<Box component="main">` cho `children` của mình),
và `HeaderSection` là header dựa trên slot. `MainSection` cũng render một
`<Box component="main">` có padding, vì vậy hãy dùng nó như một landmark `<main>`
độc lập thay thế bên ngoài `LayoutSection` thay vì lồng `<MainSection>` vào bên trong
`<LayoutSection>` (điều đó sẽ tạo ra các landmark `<main>` lồng nhau).

```tsx
import {
  LayoutSection,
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
      <Outlet />
    </LayoutSection>
  );
}
```

### `LayoutSection` {#layoutsection}

| Prop | Kiểu | Ghi chú |
| ---- | ---- | ------- |
| `headerSection` | `ReactNode` | Render ở trên cùng |
| `sidebarSection` | `ReactNode` | Render một hàng flex gồm sidebar + main khi có mặt |
| `footerSection` | `ReactNode` | Render ở dưới cùng của cột chính |
| `children` | `ReactNode` | Nội dung chính |
| `cssVars` | `Record<string, string \| number>` | Ghi đè các biến CSS của layout |
| `sx` | `SxProps<Theme>` | — |

`MainSection` chỉ nhận `children` + `sx` (cột flex `<main>` có padding).

### `HeaderSection` {#headersection}

Một `AppBar` cố định (sticky), dựa trên slot với hiệu ứng làm mờ/độ nổi khi cuộn. Được sử dụng
nội bộ bởi layout dashboard và các layout xác thực split/simple; cũng có thể dùng
độc lập.

| Prop | Kiểu | Mặc định | Ghi chú |
| ---- | ---- | -------- | ------- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | `SxProps` cho từng slot + `container` + `toolbar` | — | Tùy chỉnh kiểu cho từng slot, container hoặc toolbar |
| `disableSticky` | `boolean` | `false` | Dùng `position="static"` |
| `disableOffset` | `boolean` | `false` | Tắt lớp nền làm mờ khi cuộn |
| `disableElevation` | `boolean` | `false` | Tắt đổ bóng khi cuộn |
| `containerized` | `boolean` | `false` | Bọc toolbar trong một `Container` có chiều rộng tối đa |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | Chiều rộng container khi bật `containerized` |
| `sx` | `SxProps<Theme>` | — | — |

Component đi kèm `HeaderToolbar` (`children` / `sx`) là toolbar thuần túy
không có phần bọc `AppBar`.

### `UserMenu` {#usermenu}

Menu thả xuống tài khoản kích hoạt qua avatar, được thiết kế cho `rightArea` của header.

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

## Kết hợp nhiều layout trong một ứng dụng {#mixing-layouts-in-one-app}

Các layout chỉ là các wrapper cho route element — react-router 7 sẽ xử lý phần còn lại.
Khi sử dụng `AuthGuard` và `GuestGuard` từ `@omnitron-dev/prism/auth` (hoặc
`@omnitron-dev/prism/blocks`), hãy truyền hook `useAuth` của bạn; còn nếu bạn import các
guard đã gắn sẵn context từ `@omnitron-dev/netron-react/auth`, `useAuth`
sẽ tự động được đọc từ `<AuthProvider>`:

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

(`ConsoleShell` là wrapper `DashboardLayout` được minh họa ở đầu trang
này; nó render `<Outlet />` cho các route con khớp.)

## Xem thêm {#see-also}

- [Blocks](./blocks.md) — các thành phần tổ hợp thường nằm bên trong layout
- [Danh mục component](./components.md) — các component dùng trong layout tùy chỉnh
- [Theme](./theme.md) — các token mật độ / khoảng cách
