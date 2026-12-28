---
sidebar_position: 4
id: "vi/frontend/prism/layouts"
slug: "/vi/docs/frontend/prism/layouts"
title: "Bố cục"
description: "DashboardLayout + ba bố cục xác thực + các thành phần bố cục cốt lõi."
locale: "vi"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "7caf170d516dcb5d"
---

# Bố cục {#layouts}

Các thành phần bố cục (layout) đóng vai trò là khung trang (page-shell) — chúng quản lý phần khung giao diện (thanh bên, tiêu đề, chân trang) và lồng nội dung route của bạn vào bên trong (thường là một `<Outlet />` của react-router).

Mọi thứ đều nằm dưới một đường dẫn phụ **duy nhất** là `@omnitron-dev/prism/layouts`. **Không có** các đường dẫn import sâu như `/layouts/dashboard`, `/layouts/auth`, hoặc `/layouts/core` — trường `exports` của gói chỉ khai báo `./layouts`, do đó các lệnh import sâu sẽ không thể phân giải được.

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
| `DashboardLayout` | Khung ứng dụng đầy đủ — thanh điều hướng bên (sidenav) / thanh điều hướng trên (topnav) / kết hợp (combo) + tiêu đề + nội dung |
| `DashboardContent` | Thành phần bọc nội dung có khoảng đệm (padding) để sử dụng bên trong thẻ `<main>` của dashboard |
| `PanelLayout` / `SidebarToggle` | Điều hướng lồng nhau với trạng thái thu gọn độc lập và điều khiển cạnh dùng chung |
| `Sidenav` / `MobileSidenav` | Thanh bên cho màn hình máy tính / thiết bị di động (được render bởi `DashboardLayout`) |
| `AuthCenteredLayout` | Khung xác thực căn giữa dạng thẻ (đăng nhập / đăng ký / đặt lại mật khẩu) |
| `AuthSplitLayout` | Khung xác thực chia đôi màn hình (hình minh họa + biểu mẫu) |
| `AuthSimpleLayout` | Khung xác thực / báo lỗi / bảo trì tối giản |
| `LayoutProvider` | Context provider lưu giữ cấu hình bố cục + trạng thái điều hướng |
| `LayoutSection` / `MainSection` | Các thành phần cấu trúc nguyên thủy cho khung giao diện tùy chỉnh |
| `HeaderSection` / `HeaderToolbar` | Thanh tiêu đề cố định (sticky header) dựa trên slot |
| `UserMenu` | Menu thả xuống tài khoản kích hoạt bằng ảnh đại diện dành cho `rightArea` của tiêu đề |

**Không có** một component `<AuthLayout>` đơn lẻ nào (chỉ có _kiểu_ `AuthLayoutProps` / `AuthLayoutVariant`), và cũng **không có** `<CoreLayout>` — khung tối giản được ghép từ `LayoutSection` + `HeaderSection`, hoặc bạn có thể dùng `AuthSimpleLayout`.

## Điều hướng phụ với `<PanelLayout>` {#secondary-navigation-with-panellayout}

Sử dụng một `DashboardLayout` cho toàn ứng dụng và đặt `PanelLayout` bên trong nó cho mục lục kho ngữ liệu, điều hướng tài liệu, chỉ mục đồ thị hoặc các công cụ quản trị. Mỗi bảng điều khiển (panel) có thể thu gọn độc lập. Trình soạn thảo chính vẫn được giữ nguyên trạng thái mount khi một bảng điều khiển thu gọn hoặc khi ngăn kéo (drawer) trên di động mở ra. Render bảng điều khiển dưới dạng một hàm để cung cấp giao diện điều hướng thu gọn trong khi vẫn giữ nguyên cùng một component và trạng thái của nó. Một React node thông thường vẫn được giữ mount nhưng bị ẩn đi khi thu gọn. Các ngăn kéo trên di động giữ nguyên phần thân của chúng giữa các lần mở.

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

`PanelLayout` không yêu cầu router. `navigationKey` sẽ đóng ngăn kéo trên di động sau khi thành phần chứa thay đổi lựa chọn; các ứng dụng dùng route có thể truyền `useLocation().key`. Giá trị này không đặt lại tùy chọn trên màn hình máy tính. Hãy sử dụng các giá trị `persistKey` riêng biệt cho thanh bên của ứng dụng và từng loại bảng điều khiển lồng nhau. Breakpoint mặc định cho máy tính là `md`, chiều rộng khi mở rộng là 264 px, và khoảng cách cố định (sticky offset) là 88 px. Thanh thu gọn (compact rail) rộng 64 px. Chiều cao của nó giống nhau ở cả hai chế độ: mặc định là `calc(100dvh - (offset + 24px))`. Ghi đè `height` cho các bề mặt nhúng như đồ thị, cũng như `collapsedWidth`, `layoutQuery`, `width`, `offset` và `sx` khi cần thiết. `DocSidebar` hỗ trợ `compact`, đầy đủ tooltip/nhãn trợ năng, định danh đích đang hoạt động và các giá trị `shortLabel` tùy chọn cho từng mục. Hãy ẩn các điều khiển tìm kiếm phụ trợ thay vì unmount chúng khi cần giữ lại trạng thái nhập liệu. Dashboard và các bảng điều khiển lồng nhau dùng chung `SidebarToggle` và `Scrollbar` theo chủ đề; kiểu dáng thanh cuộn cũng được áp dụng cho các vùng tràn (overflow) lồng nhau thông qua CSS baseline của Prism. Với con trỏ chính xác (fine pointer), con trượt thanh cuộn sẽ hiện ra khi di chuột hoặc khi nhận tiêu điểm bàn phím bên trong vùng đó mà không làm thay đổi bố cục. Thao tác chạm giữ cho các điều khiển gốc luôn hiển thị; chế độ forced-colors giữ nguyên màu sắc và kích thước gốc.

Nó sử dụng các điều khiển MUI gốc và kho lưu trữ cài đặt dùng chung của Prism, bao gồm cả cơ chế dự phòng khi lưu trữ gặp lỗi. Phần thân bảng điều khiển có thể bị remount khi đi qua breakpoint di động; hãy đưa các bản nháp cần lưu bền vững và trạng thái tìm kiếm lên tính năng sở hữu nó.

`DashboardLayout.labels` bản địa hóa các nhãn đóng/mở điều hướng, thu gọn/mở rộng, vùng chính (main landmark) và liên kết bỏ qua (skip link). `slotProps.main.id` và `className` tích hợp với việc quản lý tiêu điểm và điều hướng phân đoạn (fragment) của ứng dụng. Ngăn kéo trên di động của nó sẽ tự đóng khi có điều hướng router thực sự; các đích đến khi thu gọn vẫn giữ nguyên tên trợ năng và các giá trị `aria-current`. Một trang web công khai và một không gian làm việc nên render các khung giao diện riêng biệt, thay vì đặt toàn bộ ứng dụng vào bên trong một vùng chứa tiếp thị có giới hạn kích thước.

## `<DashboardLayout>` {#dashboardlayout}

Khung giao diện bảng điều khiển cho quản trị viên / người vận hành. Nó bọc các phần tử con trong một [`LayoutProvider`](#layoutprovider) và render một thanh tiêu đề cùng với thanh điều hướng bên (sidenav), thanh điều hướng trên (topnav), hoặc cả hai — được điều khiển bởi `initialConfig.navigationMenuType` (mặc định là `'sidenav'`).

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
      {
        id: 'infrastructure',
        title: 'Infrastructure',
        icon: <GridIcon />,
        children: [
          { id: 'containers', title: 'Containers', path: '/containers' },
          { id: 'nodes', title: 'Nodes', path: '/nodes' },
        ],
      },
      {
        id: 'settings',
        title: 'Settings',
        path: '/settings',
        icon: <CogIcon />,
        allowedRoles: ['admin'],
      },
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

Đối với các terminal, trình soạn thảo và bảng điều khiển hạ tầng, hãy đặt `contentMode="workspace"`. Khung giao diện sẽ sử dụng `100dvh`, giữ thanh tiêu đề và chân trang trong chiều cao khả dụng, đồng thời đặt `minHeight: 0` và ẩn tràn (hidden overflow) cho vùng chính. Các phần tử con nên sử dụng kích thước flex với `minHeight: 0` và `minWidth: 0`; hãy đặt thanh cuộn ở bảng điều khiển sở hữu nội dung đó. Để cuộn các trang thông thường bên trong cùng một khung giao diện, hãy sử dụng `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`. Chế độ `document` mặc định vẫn giữ cách cuộn trang thông thường cho các ứng dụng khác.

### Props {#props}

| Prop | Kiểu dữ liệu | Mặc định | Ghi chú |
| ---- | ------------ | -------- | ------- |
| `children` | `ReactNode` | — | Nội dung trang (`<Outlet />` của bạn) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Luồng tài liệu thông thường, hoặc khung giới hạn theo khung nhìn (viewport) nơi các bảng điều khiển tự quản lý việc cuộn |
| `navData` | `LayoutNavData` | — | Cây điều hướng — `LayoutNavSection[]` (xem bên dưới) |
| `headerSlots` | `HeaderSlots` | — | Nội dung thanh tiêu đề theo từng slot (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Logo hiển thị trong thanh bên (và ở slot bên trái của tiêu đề trên di động) |
| `compactLogo` | `ReactNode` | — | Logo thu gọn hiển thị trong các thanh điều hướng thu gọn / mini |
| `labels` | `Partial<DashboardLabels>` | — | Các nhãn trợ năng được bản địa hóa cho điều khiển điều hướng của khung giao diện |
| `footer` | `ReactNode` | — | Được render ở cuối cột chính |
| `sidenavFooter` | `ReactNode` | — | Nội dung chân trang được ghim bên trong thanh bên |
| `layoutQuery` | `Breakpoint` | `'lg'` | Breakpoint mà tại đó trở lên thanh bên trên máy tính sẽ hiển thị và ngăn kéo/nút menu di động sẽ ẩn đi |
| `initialConfig` | `Partial<LayoutConfig>` | — | Cấu hình bố cục ban đầu (loại điều hướng, biến thể thanh bên, màu thanh điều hướng, …) |
| `persistKey` | `string` | — | Khi được thiết lập, trạng thái thu gọn của thanh bên sẽ được lưu bền vững vào `localStorage` dưới khóa này. Hãy dùng khóa duy nhất cho mỗi bố cục (ví dụ `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header` chuyển tiếp tới `HeaderSection`; `main` nhận `{ id, className, sx, disablePadding, maxWidth }` |

**Không có** các prop `brand` / `navItems` / `topRight` / `topLeft` / `sidebarWidth` / `defaultCollapsed` / `persistCollapse` / `showBreadcrumbs` / `userRoles`. Thanh tiêu đề được cấu thành qua `headerSlots`; logo truyền qua `logo`; điều hướng dùng `navData`; và quyền hiển thị từng mục điều hướng được khai báo riêng trên mỗi mục với `allowedRoles` / `allowedPermissions` (xem [`LayoutNavItem`](#layoutnavitem)).

:::note{title="Nút menu trên di động được thêm tự động"}
Khi thanh bên đang hoạt động, `DashboardLayout` tự động chèn một nút hamburger `<IconButton>` vào `leftArea` của thanh tiêu đề ở kích thước dưới `layoutQuery` (nút này dùng để bật/tắt ngăn kéo trên di động). Bạn không cần tự thêm nút này — bất kỳ nội dung nào bạn truyền vào `headerSlots.leftArea` sẽ được render **sau** nút đó.
:::

### `LayoutNavData` {#layoutnavdata}

Cây điều hướng là một danh sách các **phần (section)**, mỗi phần có một tiêu đề phụ tùy chọn và một danh sách các mục:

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

Thanh bên và thanh điều hướng trên sẽ làm nổi bật phần tương ứng với pathname hiện tại. Từ Prism 0.4.15, một liên kết nội bộ có thể mang theo bộ lọc (query) hoặc phân đoạn (fragment) và vẫn đánh dấu phần của nó đang hoạt động. Ví dụ, một liên kết tới `/projects/reports/apps?stack=dev` vẫn được làm nổi bật khi đang ở `/projects/reports/apps/dev/api`.

- **Khớp chính xác (Exact match)** so sánh các phân đoạn đường dẫn sau khi loại bỏ chuỗi truy vấn (query), phân đoạn (fragment) và dấu gạch chéo ở cuối.
- **`deepMatch`** mặc định cũng khớp với các đường dẫn con. Hãy dùng `deepMatch: false` trên trang tổng quan của một không gian làm việc để khi mở một phần con, trạng thái nổi bật sẽ chuyển sang phần con đó.
- **`selectionPrefix`** thêm một tiền tố nguyên văn cho một URL thay thế. Một mục tại `/communities` có thể dùng `selectionPrefix: '/c/'` để vẫn giữ trạng thái hoạt động trên `/c/opensource`. Dấu gạch chéo ở cuối giúp phân biệt tiền tố này với `/calendar`.

Các mục có `children` sẽ được render dưới dạng nhóm có thể mở rộng trực tiếp; một mục cha vẫn được làm nổi bật khi một trong các mục con cháu của nó đang hoạt động.

### Hành vi {#behaviour}

- **Loại điều hướng** — `initialConfig.navigationMenuType` chọn `'sidenav'` (mặc định), `'topnav'`, hoặc `'combo'` (cả hai). Chế độ sidenav và combo render `Sidenav` + `MobileSidenav`; chế độ topnav và combo render thanh `Topnav`.
- **Biến thể thanh bên** — `initialConfig.sidenavVariant` nhận `'default'`, `'mini'`, hoặc `'stacked'`; chiều rộng được lấy từ `DRAWER_WIDTHS` (`full: 280`, `mini: 73`, `stackedExpanded: 300`, `stackedCollapsed: 72`).
- **Đáp ứng (Responsive)** — từ `layoutQuery` trở lên, `Sidenav` dành cho máy tính sẽ hiển thị và nội dung chính được đẩy sang một khoảng bằng chiều rộng ngăn kéo; dưới mức đó, thanh bên trở thành ngăn kéo `MobileSidenav` được bật/tắt bằng nút menu chèn vào thanh tiêu đề. `MobileSidenav` phân giải breakpoint thông qua `useTheme()` (hoạt động với cả theme tùy chỉnh lẫn theme MUI mặc định) và ngay lập tức đóng mọi ngăn kéo đang mở (`transitionDuration: 0`, giải phóng bẫy tiêu điểm modal và khóa cuộn thân trang) khi khung nhìn mở rộng đạt tới `layoutQuery` hoặc khi route thay đổi.
- **Lưu bền vững trạng thái thu gọn** — việc bật/tắt thu gọn được lưu vào kho lưu trữ cài đặt dưới khóa `persistKey` (và được khôi phục khi mount). Nếu không có `persistKey`, trạng thái thu gọn chỉ lưu trong bộ nhớ.
- **Trợ năng (Accessibility)** — render một `SkipLink` dẫn tới `#main-content`, một vùng `role="main"`, và các nhãn ARIA cho thanh tiêu đề / điều hướng.

### `DashboardContent` {#dashboardcontent}

Thành phần bọc có khoảng đệm tùy chọn cho nội dung được render bên trong thẻ `<main>` của dashboard (tiện lợi khi bạn không truyền `slotProps.main`):

```tsx
import { DashboardContent } from '@omnitron-dev/prism/layouts';

<DashboardContent maxWidth="xl">
  <PageHeader title="Apps" />
  <AppsTable />
</DashboardContent>
```

| Prop | Kiểu dữ liệu | Mặc định |
| ---- | ------------ | -------- |
| `children` | `ReactNode` | — |
| `disablePadding` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | — |
| `sx` | `SxProps<Theme>` | — |

### Mật độ bố cục {#layout-density}

Mật độ là một cài đặt nằm trên kho lưu trữ cài đặt của Prism, không phải là một prop của bố cục — hãy đọc/ghi nó bằng `useSettingsStore`:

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

`ComponentDensity` có giá trị `'compact' | 'standard' | 'comfortable'`. Bảng, danh sách và biểu mẫu phản hồi theo cài đặt này thông qua các token khoảng cách của theme.

## Bố cục xác thực {#auth-layouts}

Có ba shell xác thực. Chúng dùng chung mẫu phần đầu chứa liên kết trợ giúp nhưng khác nhau ở cách đóng khung biểu mẫu. Không thành phần nào trong số này yêu cầu `LayoutProvider`.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Biểu mẫu căn giữa dạng thẻ trên nền chuyển sắc nhẹ — mặc định cho các trang đăng nhập / đăng ký / đặt lại mật khẩu / xác minh.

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

Thành phần đi kèm: `AuthCenteredContent` — một trình bao thẻ độc lập (`children`, `maxWidth = 420`, `sx`) để tự kết hợp shell căn giữa của riêng bạn.

### `<AuthSplitLayout>` {#authsplitlayout}

Chia đôi màn hình: khung minh họa mang dấu ấn thương hiệu ở bên trái (ẩn dưới ngưỡng `md`), biểu mẫu ở bên phải. Tích hợp sẵn liên kết trợ giúp trong phần đầu.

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

Khung minh họa sẽ bị ẩn dưới breakpoint `md`; khi đó biểu mẫu sẽ chiếm toàn bộ chiều rộng. Các thành phần đi kèm `AuthSplitIllustration` (`title` / `subtitle` / `illustration` / `sx`) và `AuthSplitContent` (`children` / `maxWidth` / `sx`) cho phép bạn lắp ghép bố cục chia đôi tùy chỉnh.

### `<AuthSimpleLayout>` {#authsimplelayout}

Shell tối giản chỉ có phần đầu chứa liên kết trợ giúp — dành cho các trang lỗi (404 / 500), trang bảo trì hoặc các biểu mẫu xác thực gọn nhẹ.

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

Với `compact`, nội dung được căn giữa trong một cột rộng `448px`; nếu không, nội dung sẽ lấp đầy `<Container maxWidth={maxWidth}>`. Thành phần đi kèm: `SimpleCompactContent` (`children` / `sx`) để chỉ dùng riêng trình bao thu gọn.

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` tự động mount sẵn một `LayoutProvider` cho bạn. Chỉ sử dụng trực tiếp khi bạn xây dựng một shell kiểu bảng điều khiển tùy chỉnh từ các thành phần cơ bản và cần truy cập cấu hình bố cục + trạng thái điều hướng.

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

`LayoutConfig` lưu giữ: `navigationMenuType` (`'sidenav' \| 'topnav' \| 'combo'`), `sidenavVariant` (`'default' \| 'mini' \| 'stacked'`), `sidenavCollapsed`, `topnavVariant`, `navColor` (`'default' \| 'vibrant' \| 'integrate'`), `drawerOpen`, `drawerWidth` và `compactLayout`.

### Các hook {#hooks}

| Hook | Giá trị trả về |
| ---- | ---- |
| `useLayoutContext()` | Ngữ cảnh đầy đủ: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen`, `isNavItemActive`, `isNestedItemActive`. Ném ra lỗi nếu nằm ngoài `LayoutProvider`. |
| `useLayoutConfig()` | Chỉ trả về `LayoutConfig` hiện tại. |
| `useSidenavVisible()` | `true` cho `'sidenav'` / `'combo'`. |
| `useTopnavVisible()` | `true` cho `'topnav'` / `'combo'`. |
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

## Các thành phần cơ bản (shell tùy chỉnh) {#core-primitives-custom-shells}

<PrismExample example="doc-layout" hydrate="visible" locale="vi" />

Khi không có shell dựng sẵn nào phù hợp, hãy tự kết hợp shell của riêng bạn từ các thành phần cơ bản. Không có `<CoreLayout>` — `LayoutSection` là container gốc, `HeaderSection` là phần đầu dùng slot, và `MainSection` là thẻ `<main>` có khoảng đệm.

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
| `headerSection` | `ReactNode` | Hiển thị ở phía trên cùng |
| `sidebarSection` | `ReactNode` | Hiển thị một hàng flex gồm thanh bên + nội dung chính khi có mặt |
| `footerSection` | `ReactNode` | Hiển thị ở phía dưới cùng của cột chính |
| `children` | `ReactNode` | Nội dung chính |
| `cssVars` | `Record<string, string \| number>` | Ghi đè các biến CSS của bố cục |
| `sx` | `SxProps<Theme>` | — |

`MainSection` chỉ nhận `children` + `sx` (cột flex `<main>` có khoảng đệm).

### `HeaderSection` {#headersection}

Một `AppBar` dạng neo dính (sticky) dựa trên slot với hiệu ứng làm mờ/nâng khối khi cuộn. Được sử dụng nội bộ bởi các bố cục bảng điều khiển và xác thực chia đôi/đơn giản; có thể sử dụng độc lập.

| Prop | Kiểu | Mặc định | Ghi chú |
| ---- | ---- | ------- | ----- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | `SxProps` cho từng slot + `container` | — | Định kiểu cho từng slot |
| `disableSticky` | `boolean` | `false` | Sử dụng `position="static"` |
| `disableOffset` | `boolean` | `false` | Tắt lớp nền làm mờ khi cuộn |
| `disableElevation` | `boolean` | `false` | Tắt hiệu ứng đổ bóng khi cuộn |
| `containerized` | `boolean` | `false` | Bọc thanh công cụ trong một `Container` có chiều rộng tối đa |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | Chiều rộng của container khi bật `containerized` |
| `sx` | `SxProps<Theme>` | — | — |

Thành phần đi kèm `HeaderToolbar` (`children` / `sx`) là thanh công cụ trần không có trình bao `AppBar`.

### `UserMenu` {#usermenu}

Menu thả xuống tài khoản kích hoạt bằng ảnh đại diện, được thiết kế cho vùng `rightArea` của phần đầu.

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
| `showEmail` | `boolean` | — |
| `showRole` | `boolean` | — |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

Mỗi `UserMenuItem` có cấu trúc `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`.

## Kết hợp nhiều bố cục trong một ứng dụng {#mixing-layouts-in-one-app}

Các bố cục chỉ đơn thuần là trình bao phần tử tuyến (route-element wrapper) — react-router 7 sẽ lo phần còn lại:

```tsx
<Routes>
  {/* Auth flow */}
  <Route element={<GuestGuard><AuthCenteredLayout logo={<Logo />}><Outlet /></AuthCenteredLayout></GuestGuard>}>
    <Route path="/sign-in" element={<SignInForm />} />
    <Route path="/sign-up" element={<SignUpForm />} />
  </Route>

  {/* Authenticated app */}
  <Route element={<AuthGuard><ConsoleShell /></AuthGuard>}>
    <Route path="/dashboard" element={<DashboardPage />} />
    <Route path="/apps" element={<AppsPage />} />
  </Route>

  {/* Error pages */}
  <Route path="*" element={<AuthSimpleLayout logo={<Logo />} compact><NotFound /></AuthSimpleLayout>} />
</Routes>
```

(`ConsoleShell` là trình bao `DashboardLayout` được minh họa ở đầu trang này; nó hiển thị `<Outlet />` cho các tuyến con khớp lệnh.)

## Xem thêm {#see-also}

- [Các khối (Blocks)](./blocks.md) — các thành phần tổ hợp thường nằm bên trong bố cục
- [Danh mục thành phần](./components.md) — các thành phần được sử dụng trong bố cục tùy chỉnh
- [Giao diện (Theme)](./theme.md) — các token mật độ / khoảng cách
