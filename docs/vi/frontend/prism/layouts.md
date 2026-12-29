---
sidebar_position: 4
id: "vi/frontend/prism/layouts"
slug: "/vi/docs/frontend/prism/layouts"
title: "Bố cục"
description: "DashboardLayout + ba bố cục xác thực + các thành phần bố cục cốt lõi."
locale: "vi"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "88c2b81fe0d94375"
---

# Bố cục {#layouts}

Các layout là các component khung trang (page-shell) — chúng quản lý phần khung giao diện (sidebar, header, footer) và chèn nội dung route của bạn vào vị trí dành sẵn (thường là `<Outlet />` của react-router).

Mọi thứ đều nằm dưới một subpath **duy nhất** là `@omnitron-dev/prism/layouts`. **Không** có các deep import như `/layouts/dashboard`, `/layouts/auth`, hay `/layouts/core` — ánh xạ `exports` của package chỉ khai báo `./layouts`, vì vậy các deep import sẽ không phân giải được.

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
| ------ | ---------- |
| `DashboardLayout` | Khung ứng dụng đầy đủ — sidenav / topnav / combo + header + nội dung |
| `DashboardContent` | Wrapper nội dung có padding để dùng bên trong thẻ `<main>` của dashboard |
| `PanelLayout` / `SidebarToggle` | Điều hướng lồng nhau với trạng thái thu gọn độc lập và nút điều khiển cạnh dùng chung |
| `Sidenav` / `MobileSidenav` | Sidebar cho desktop / mobile (được render bởi `DashboardLayout`) |
| `AuthCenteredLayout` | Khung xác thực căn giữa dạng card (đăng nhập / đăng ký / đặt lại mật khẩu) |
| `AuthSplitLayout` | Khung xác thực chia đôi màn hình (hình minh họa + biểu mẫu) |
| `AuthSimpleLayout` | Khung tối giản cho xác thực/lỗi/bảo trì |
| `LayoutProvider` | Context provider lưu trữ cấu hình bố cục + trạng thái điều hướng |
| `LayoutSection` / `MainSection` | Các thành phần cấu trúc cơ bản cho các khung tùy chỉnh |
| `HeaderSection` / `HeaderToolbar` | Header cố định (sticky) dựa trên slot |
| `UserMenu` | Menu thả xuống tài khoản kích hoạt bằng avatar cho vùng `rightArea` của header |
| `LayoutGlobalStyles` | Helper biến CSS bố cục toàn cục (`DRAWER_WIDTHS`, `HEADER_HEIGHTS`, `LAYOUT_CSS_VARS`, `DEFAULT_LAYOUT_CSS_VARS`, `defaultLayoutConfig`, `LayoutContext`, `getBaseLayoutCssVars`, `getNavColorCssVars`, `mergeLayoutCssVars`) |

(`Topnav` là một component nội bộ được `DashboardLayout` render cho các chế độ `'topnav'` và `'combo'`, và không được export từ `@omnitron-dev/prism/layouts`.)

**Không** có component `<AuthLayout>` đơn lẻ nào (chỉ có _type_ `AuthLayoutProps` / `AuthLayoutVariant`), và cũng **không** có `<CoreLayout>` — khung tối giản được ghép từ `LayoutSection` + `HeaderSection`, hoặc bạn có thể dùng `AuthSimpleLayout`.

## Điều hướng phụ với `<PanelLayout>` {#secondary-navigation-with-panellayout}

Hãy sử dụng một `DashboardLayout` cho ứng dụng và đặt `PanelLayout` bên trong nó cho nội dung kho tài liệu, điều hướng tài liệu, chỉ mục đồ thị hoặc công cụ quản trị. Mỗi panel có thể thu gọn độc lập. Trình soạn thảo chính vẫn được giữ mounted khi một panel thu gọn hoặc mobile drawer của nó mở ra. Hãy render panel dưới dạng một hàm để cung cấp điều hướng thu gọn trong khi vẫn giữ nguyên cùng một component và trạng thái của nó. Một React node thông thường vẫn được giữ mounted nhưng bị ẩn đi khi thu gọn. Mobile drawer vẫn giữ lại phần nội dung thân của nó giữa các lần mở.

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

`PanelLayout` không yêu cầu router. `navigationKey` sẽ đóng mobile drawer sau khi thành phần chứa thay đổi lựa chọn; các ứng dụng dùng route có thể truyền `useLocation().key`. Thuộc tính này không đặt lại tùy chọn hiển thị trên desktop. Hãy dùng các giá trị `persistKey` riêng biệt cho sidebar của ứng dụng và từng loại panel lồng nhau.

| Prop | Kiểu dữ liệu | Mặc định | Ghi chú |
| ---- | ---- | ------- | ----- |
| `panel` | `ReactNode \| ({ collapsed }) => ReactNode` | — (bắt buộc) | Nội dung điều hướng phụ |
| `title` | `string` | — (bắt buộc) | Tiêu đề panel và tiêu đề mobile drawer |
| `labels` | `{ expand: string; collapse: string; close: string }` | — (bắt buộc) | Các nhãn điều khiển hỗ trợ khả năng truy cập (accessibility) |
| `children` | `ReactNode` | — (bắt buộc) | Nội dung không gian làm việc chính |
| `defaultCollapsed` | `boolean` | `false` | Trạng thái thu gọn ban đầu trên desktop |
| `persistKey` | `string` | — | Khóa lưu trữ tùy chọn trong settings-store |
| `navigationKey` | `string \| number` | — | Đóng mobile drawer khi giá trị thay đổi |
| `width` / `collapsedWidth` | `number` | `264` / `64` | Độ rộng thanh điều hướng khi mở rộng và thu gọn (px) |
| `height` | `string \| number` | `calc(100dvh - (offset + 24px))` | Ghi đè chiều cao cho các bề mặt nhúng như đồ thị |
| `layoutQuery` | `Breakpoint` | `'md'` | Breakpoint desktop để chuyển đổi giữa thanh cố định và mobile drawer |
| `offset` | `number` | `88` | Khoảng cách sticky từ đỉnh trang (px) |
| `sx` | `SxProps<Theme>` | — | Style cho container ngoài cùng |

`DocSidebar` hỗ trợ chế độ `compact`, đầy đủ nhãn tooltip/accessibility, định danh đích đang hoạt động và các giá trị `shortLabel` tùy chọn cho từng mục. Hãy ẩn các điều khiển tìm kiếm phụ thay vì unmount chúng khi cần giữ nguyên trạng thái nhập liệu. Dashboard và các panel lồng nhau dùng chung `SidebarToggle` (`collapsed`, `labels: { expand, collapse }`) và `Scrollbar` theo theme; style của thanh cuộn cũng áp dụng cho các vùng tràn nội dung (overflow) lồng nhau thông qua CSS baseline của Prism. Với con trỏ chính xác (fine pointer), thanh kéo (thumb) sẽ hiện ra khi di chuột hoặc focus bằng bàn phím bên trong vùng đó mà không làm thay đổi bố cục. Thiết bị cảm ứng giữ nguyên các điều khiển gốc luôn hiển thị; chế độ forced-colors giữ nguyên màu sắc và kích thước gốc.

Thành phần này sử dụng các điều khiển MUI gốc và settings store dùng chung của Prism, bao gồm cả cơ chế dự phòng khi lưu trữ thất bại. Phần thân panel có thể bị remount khi vượt qua breakpoint mobile; hãy đưa các bản nháp cần lưu lâu dài và trạng thái tìm kiếm lên tính năng sở hữu nó.

`DashboardLayout.labels` bản địa hóa các nhãn đóng/mở điều hướng, thu gọn/mở rộng, landmark chính và liên kết bỏ qua (skip link). `slotProps.main.id` và `className` tích hợp với cơ chế focus và điều hướng fragment của ứng dụng. Mobile drawer của nó sẽ đóng lại khi có điều hướng router thực sự; các đích đến khi bị thu gọn vẫn giữ nguyên tên trợ năng và giá trị `aria-current`. Một trang web công khai và một không gian làm việc nên render các khung (shell) riêng biệt, thay vì đặt toàn bộ ứng dụng vào bên trong một container marketing bị giới hạn kích thước.

## `<DashboardLayout>` {#dashboardlayout}

Khung giao diện console cho quản trị viên / người vận hành. Thành phần này bọc các phần tử con trong một
[`LayoutProvider`](#layoutprovider) và kết xuất phần header cùng với
sidenav, topnav hoặc cả hai — được điều khiển bởi `initialConfig.navigationMenuType`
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

Đối với terminal, trình soạn thảo và console hạ tầng, hãy đặt `contentMode="workspace"`. Khung giao diện sử dụng `100dvh`, giữ header và footer trong chiều cao khả dụng, đồng thời thiết lập cho vùng chính `minHeight: 0` và ẩn phần tràn. Các phần tử con nên sử dụng kích thước flex với `minHeight: 0` và `minWidth: 0`; đặt thanh cuộn trên panel trực tiếp quản lý phần cuộn đó. Để cuộn các trang thông thường bên trong cùng một khung giao diện, hãy dùng `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`. Chế độ `document` mặc định vẫn giữ nguyên hành vi cuộn trang thông thường cho các ứng dụng khác.

### Props {#props}

| Prop | Kiểu | Mặc định | Ghi chú |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | Nội dung trang (`<Outlet />` của bạn) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Luồng tài liệu thông thường, hoặc khung giao diện giới hạn theo viewport mà từng panel tự quản lý việc cuộn |
| `navData` | `LayoutNavData` | — | Cây điều hướng — `LayoutNavSection[]` (xem bên dưới) |
| `headerSlots` | `HeaderSlots` | — | Nội dung header theo từng slot (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Logo hiển thị trong sidenav trên desktop và trong phần header của drawer trên thiết bị di động (truyền `headerSlots.leftArea` để hiển thị logo ở thanh header trên cùng) |
| `compactLogo` | `ReactNode` | — | Logo thu gọn hiển thị trên thanh điều hướng thu gọn / mini |
| `labels` | `Partial<DashboardLabels>` | — | Nhãn hỗ trợ truy cập đã được bản địa hóa cho các nút điều khiển điều hướng của khung giao diện |
| `footer` | `ReactNode` | — | Kết xuất ở dưới cùng của cột nội dung chính |
| `sidenavFooter` | `ReactNode` | — | Nội dung footer được ghim bên trong sidenav |
| `layoutQuery` | `Breakpoint` | `'lg'` | Breakpoint mà tại đó hoặc lớn hơn, sidenav trên desktop sẽ hiển thị và nút menu/drawer trên di động sẽ ẩn đi |
| `initialConfig` | `Partial<LayoutConfig>` | — | Cấu hình bố cục ban đầu (loại điều hướng, biến thể sidenav, màu sắc thanh điều hướng, …) |
| `persistKey` | `string` | — | Khi được thiết lập, trạng thái thu gọn của sidenav sẽ được lưu vào `localStorage` theo khóa này. Hãy dùng một khóa duy nhất cho mỗi bố cục (ví dụ: `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header` chuyển tiếp tới `HeaderSection`; `main` nhận `{ id, className, sx, disablePadding, maxWidth }` |

**Không** có các prop `brand` / `navItems` / `topRight` / `topLeft` /
`sidebarWidth` / `defaultCollapsed` / `persistCollapse` /
`showBreadcrumbs` / `userRoles`. Phần header được cấu thành thông qua
`headerSlots`, logo được truyền qua `logo`, và điều hướng sử dụng `navData`.
Hãy lọc trước `navData` theo quyền/vai trò hiển thị trước khi truyền vào
`DashboardLayout` (các mục `Sidenav` / `Topnav` mặc định không tự động đánh giá
`allowedRoles` hay `allowedPermissions`; xem
[`LayoutNavItem`](#layoutnavitem)).

:::note{title="Nút menu trên di động được thêm tự động"}
Khi sidenav đang hoạt động, `DashboardLayout` tự động chèn một nút
`<IconButton>` dạng hamburger vào `leftArea` của header bên dưới ngưỡng `layoutQuery` (nút này
dùng để bật/tắt drawer trên di động). Bạn không cần tự thêm nút này —
bất kỳ thành phần nào bạn truyền vào `headerSlots.leftArea` sẽ được kết xuất **sau** nút đó.
:::

### `LayoutNavData` {#layoutnavdata}

Thanh điều hướng là một danh sách gồm các **nhóm (section)**, mỗi nhóm có một tiêu đề phụ tùy chọn
và một danh sách các mục:

```typescript
type LayoutNavData = LayoutNavSection[];

interface LayoutNavSection {
  id: string;
  subheader?: string;       // group heading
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
  badge?: string | number;          // count / "new" indicator
  selectionPrefix?: string | string[]; // keep active across disjoint URL spaces
}
```

Thanh bên và thanh điều hướng trên cùng sẽ làm nổi bật mục tương ứng với pathname hiện tại. Từ Prism 0.4.15, một liên kết nội bộ có thể mang theo bộ lọc hoặc fragment mà vẫn đánh dấu mục của nó đang hoạt động. Ví dụ, liên kết tới `/projects/reports/apps?stack=dev` vẫn được giữ trạng thái nổi bật khi ở đường dẫn `/projects/reports/apps/dev/api`.

- **Khớp chính xác (Exact match)** so sánh các phân đoạn đường dẫn sau khi loại bỏ query, fragment và dấu gạch chéo ở cuối.
- **`deepMatch`** mặc định cũng khớp với các đường dẫn con. Hãy dùng `deepMatch: false` trên trang tổng quan không gian làm việc để khi mở một mục con, trạng thái nổi bật sẽ chuyển sang mục con đó.
- **`selectionPrefix`** bổ sung một tiền tố cố định cho một URL thay thế. Một mục tại `/communities` có thể dùng `selectionPrefix: '/c/'` để giữ trạng thái hoạt động khi ở `/c/opensource`. Dấu gạch chéo ở cuối giúp phân biệt tiền tố này với `/calendar`.

`children`, `allowedRoles`, `allowedPermissions`, `badge`, và `external` là
các trường metadata ở cấp độ kiểu dữ liệu trên `LayoutNavItem` trong `v0.4.43`: các trình kết xuất
mục tích hợp sẵn của `Sidenav`, `MobileSidenav`, và `Topnav` chỉ kết xuất các mục phẳng và
**không** tự động mở rộng `children`, đánh giá `allowedRoles`/`allowedPermissions`, hoặc
kết xuất các thuộc tính `badge`/`external`. Hãy lọc trước `navData` theo
vai trò/quyền của người dùng trước khi truyền vào `DashboardLayout`, hoặc xây dựng
`Sidenav` tùy chỉnh với `renderNavItem` và `useNavActive(pathname).isNestedActive`
khi bạn cần các nhóm lồng nhau có thể mở rộng.

### Hành vi {#behaviour}

- **Loại điều hướng** — `initialConfig.navigationMenuType` chọn
  `'sidenav'` (mặc định), `'topnav'`, hoặc `'combo'` (cả hai). Sidenav và
  combo kết xuất `Sidenav` + `MobileSidenav`; topnav và combo kết xuất thanh
  `Topnav`.
- **Các biến thể sidenav** — `initialConfig.sidenavVariant` nhận giá trị `'default'`,
  `'mini'`, hoặc `'stacked'`; chiều rộng lấy từ `DRAWER_WIDTHS`
  (`full: 280`, `mini: 73`, `stackedExpanded: 300`,
  `stackedCollapsed: 72`). Trong `v0.4.43`, `'stacked'` chỉ điều chỉnh chiều rộng của drawer
  (không kết xuất thanh phụ hai cột).
- **Đáp ứng (Responsive)** — ở ngưỡng `layoutQuery` trở lên, `Sidenav` trên desktop sẽ hiển thị
  và nội dung chính được đẩy lệch theo chiều rộng của drawer; dưới ngưỡng đó,
  thanh bên chuyển thành drawer `MobileSidenav` được bật/tắt bởi nút
  menu được chèn trên header. `MobileSidenav` phân giải các breakpoint thông qua
  `useTheme()` (hoạt động với cả theme tùy chỉnh lẫn theme MUI mặc định),
  đóng với `transitionDuration: 0` (giải phóng ngay lập tức bẫy tiêu điểm modal
  và khóa cuộn thân trang) khi viewport mở rộng đến ngưỡng `layoutQuery` hoặc
  khi `prefers-reduced-motion` đang bật, và đóng bình thường khi chuyển route trên di động.
- **Lưu trữ trạng thái thu gọn** — việc bật/tắt thu gọn được lưu vào settings store
  dưới khóa `persistKey` (và được khôi phục khi mount). Nếu không có
  `persistKey`, trạng thái thu gọn chỉ lưu trong bộ nhớ.
- **Khả năng truy cập (Accessibility)** — kết xuất một `SkipLink` tới `#main-content`, một
  vùng mốc `role="main"`, và các nhãn ARIA cho header / nav.

### `DashboardContent` {#dashboardcontent}

Thành phần bọc có khoảng đệm tùy chọn cho nội dung được kết xuất bên trong thẻ
`<main>` của bảng điều khiển (tiện lợi khi bạn không truyền `slotProps.main`):

```tsx
import { DashboardContent } from '@omnitron-dev/prism/layouts';

<DashboardContent maxWidth="xl">
  <PageHeader title="Apps" />
  <AppsTable />
</DashboardContent>
```

| Prop | Kiểu | Mặc định |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `disablePadding` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | — |
| `sx` | `SxProps<Theme>` | — |

### Mật độ bố cục {#layout-density}

Mật độ là một thiết lập nằm trong settings store của Prism, không phải là một prop của bố cục —
hãy đọc/ghi giá trị này bằng `useSettingsStore`:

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

`ComponentDensity` có giá trị `'compact' | 'standard' | 'comfortable'`. Các bảng,
danh sách, và biểu mẫu sẽ phản ứng theo thiết lập này thông qua các token khoảng cách của theme.

## Bố cục xác thực {#auth-layouts}

Có ba khung giao diện xác thực. `AuthSplitLayout` và `AuthSimpleLayout` dùng chung một
header chứa liên kết trợ giúp (`showHelp`, `helpUrl`, `helpText`, `settingsButton`), trong khi
`AuthCenteredLayout` chỉ kết xuất một logo ở góc (tùy chọn) và một thẻ căn giữa.
Không khung giao diện nào trong số này yêu cầu `LayoutProvider`.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Biểu mẫu dạng thẻ căn giữa trên nền chuyển sắc nhẹ — giao diện mặc định cho đăng nhập /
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
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `maxWidth` | `number \| string` | `420` |
| `sx` | `SxProps<Theme>` | — |

Thành phần đi kèm: `AuthCenteredContent` — một lớp bọc thẻ độc lập
(`children`, `maxWidth = 420`, `sx`) để tự lắp ghép khung giao diện căn giữa của riêng bạn.

### `<AuthSplitLayout>` {#authsplitlayout}

Chia đôi màn hình: khung hình minh họa mang thương hiệu ở bên trái (ẩn dưới ngưỡng `md`),
biểu mẫu ở bên phải. Bao gồm sẵn một liên kết trợ giúp trong header.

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
| ---- | ---- | ------- |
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
sẽ chiếm toàn bộ chiều rộng. Các thành phần đi kèm `AuthSplitIllustration`
(`title` / `subtitle` / `illustration` / `sx`) và `AuthSplitContent`
(`children` / `maxWidth` / `sx`) cho phép bạn tự lắp ghép bố cục chia đôi tùy chỉnh.

### `<AuthSimpleLayout>` {#authsimplelayout}

Khung giao diện tối giản chỉ gồm một header chứa liên kết trợ giúp — dành cho các trang lỗi (404 /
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
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `showHelp` | `boolean` | `true` |
| `helpUrl` | `string` | `'/help'` |
| `helpText` | `string` | `'Need help?'` |
| `settingsButton` | `ReactNode` | — |
| `compact` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | `'lg'` |
| `sx` | `SxProps<Theme>` | — |

Với `compact`, nội dung được căn giữa trong một cột rộng `448px`; nếu không, nội dung
sẽ lấp đầy một `<Container maxWidth={maxWidth}>`. Thành phần đi kèm:
`SimpleCompactContent` (`children` / `sx`) chỉ dành riêng cho lớp bọc thu gọn.

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` tự động gắn sẵn một `LayoutProvider` cho bạn. Chỉ sử dụng trực tiếp
thành phần này khi bạn tự xây dựng một khung giao diện kiểu dashboard tùy chỉnh từ các thành phần cơ bản
và cần truy cập vào cấu hình bố cục + trạng thái điều hướng.

```tsx
import { LayoutProvider, useLayoutContext } from '@omnitron-dev/prism/layouts';

<LayoutProvider initialConfig={{ navigationMenuType: 'combo' }} persistKey="admin">
  <CustomShell />
</LayoutProvider>
```

| Prop | Kiểu | Mặc định |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `initialConfig` | `Partial<LayoutConfig>` | — |
| `persistKey` | `string` | — |

`LayoutConfig` chứa: `navigationMenuType` (`'sidenav' \| 'topnav' \| 'combo'`),
`sidenavVariant` (`'default' \| 'mini' \| 'stacked'`), `sidenavCollapsed`,
`topnavVariant`, `navColor` (`'default' \| 'vibrant' \| 'integrate'`),
`drawerOpen`, `drawerWidth`, và `compactLayout`.

### Hooks {#hooks}

| Hook | Giá trị trả về |
| ---- | ------- |
| `useLayoutContext()` | Toàn bộ context: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen` / `setOpenItems`, `isNavItemActive`, `isNestedItemActive`. Ném lỗi nếu dùng bên ngoài `LayoutProvider`. |
| `useLayoutConfig()` | Chỉ trả về `LayoutConfig` hiện tại. |
| `useSidenavVisible()` | `true` đối với `'sidenav'` / `'combo'`. |
| `useTopnavVisible()` | `true` đối với `'topnav'` / `'combo'`. |
| `useNavActive(pathname)` | `{ isItemActive, isNestedActive }` cho một pathname nhất định (truyền `useLocation().pathname` từ router của bạn). |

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

Khi không có shell dựng sẵn nào phù hợp, bạn có thể tự kết hợp từ các primitive cốt lõi. Không có `<CoreLayout>` — `LayoutSection` là container gốc, `HeaderSection` là header dạng slot, và `MainSection` là một thẻ `<main>` có padding.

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
| ---- | ---- | ----- |
| `headerSection` | `ReactNode` | Hiển thị ở phía trên |
| `sidebarSection` | `ReactNode` | Hiển thị hàng flex sidebar+main khi có mặt |
| `footerSection` | `ReactNode` | Hiển thị ở cuối cột chính |
| `children` | `ReactNode` | Nội dung chính |
| `cssVars` | `Record<string, string \| number>` | Ghi đè các biến CSS của layout |
| `sx` | `SxProps<Theme>` | — |

`MainSection` chỉ nhận `children` + `sx` (cột flex `<main>` có padding).

### `HeaderSection` {#headersection}

Một `AppBar` cố định (sticky) hoạt động theo slot với hiệu ứng làm mờ và đổ bóng (elevation) khi cuộn trang. Được dùng nội bộ bởi các layout dashboard và auth dạng split/simple; cũng có thể dùng độc lập.

| Prop | Kiểu | Mặc định | Ghi chú |
| ---- | ---- | ------- | ----- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | `SxProps` theo từng slot + `container` + `toolbar` | — | Tùy chỉnh style cho từng slot, container hoặc toolbar |
| `disableSticky` | `boolean` | `false` | Dùng `position="static"` |
| `disableOffset` | `boolean` | `false` | Tắt lớp nền làm mờ khi cuộn |
| `disableElevation` | `boolean` | `false` | Tắt hiệu ứng bóng đổ khi cuộn |
| `containerized` | `boolean` | `false` | Bọc toolbar trong một `Container` có `maxWidth` |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | Độ rộng của container khi bật `containerized` |
| `sx` | `SxProps<Theme>` | — | — |

`HeaderToolbar` đi kèm (`children` / `sx`) là thanh toolbar thuần không có lớp bọc `AppBar`.

### `UserMenu` {#usermenu}

Menu thả xuống tài khoản kích hoạt từ avatar, được thiết kế cho `rightArea` của header.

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
| ---- | ---- | ------- |
| `user` | `UserMenuUser` (`{ name; email?; avatarUrl?; role? }`) | — (bắt buộc) |
| `menuItems` | `UserMenuItem[]` | — |
| `header` / `footer` | `ReactNode` | — |
| `avatarSize` | `'small' \| 'medium' \| 'large'` | `'medium'` |
| `showEmail` | `boolean` | `true` |
| `showRole` | `boolean` | `false` |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

Mỗi `UserMenuItem` có cấu trúc `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`.

## Kết hợp nhiều layout trong một ứng dụng {#mixing-layouts-in-one-app}

Các layout chỉ đơn giản là các wrapper cho route element — phần còn lại do react-router 7 xử lý. Khi dùng `AuthGuard` và `GuestGuard` từ `@omnitron-dev/prism/auth` (hoặc `@omnitron-dev/prism/blocks`), hãy truyền hook `useAuth` của bạn vào; nếu bạn import các guard đã gắn sẵn context từ `@omnitron-dev/netron-react/auth`, `useAuth` sẽ tự động được đọc từ `<AuthProvider>`:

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

(`ConsoleShell` là wrapper `DashboardLayout` được minh họa ở đầu trang này; nó render `<Outlet />` cho các route con khớp.)

## Xem thêm {#see-also}

- [Blocks](./blocks.md) — các thành phần tổng hợp thường đặt bên trong layout
- [Danh mục component](./components.md) — các component được sử dụng trong layout tùy chỉnh
- [Theme](./theme.md) — các token về mật độ hiển thị / khoảng cách
