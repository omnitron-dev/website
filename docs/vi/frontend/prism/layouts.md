---
sidebar_position: 4
id: "vi/frontend/prism/layouts"
slug: "/vi/docs/frontend/prism/layouts"
title: "Bố cục"
description: "DashboardLayout + ba bố cục xác thực + các thành phần cơ bản cho bố cục."
locale: "vi"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "e72c28bc12391b0b"
---

# Bố cục {#layouts}

Các bố cục (layout) là những thành phần khung trang — chúng quản lý phần giao diện khung bao ngoài (thanh bên, tiêu đề đầu trang, chân trang) và chèn nội dung route của bạn vào vị trí dành sẵn (thường là `<Outlet />` của react-router).

Mọi thứ đều nằm dưới một đường dẫn con **duy nhất**, `@omnitron-dev/prism/layouts`.
**Không** có các lệnh import sâu như `/layouts/dashboard`, `/layouts/auth`, hay `/layouts/core` — bản đồ `exports` của gói chỉ khai báo `./layouts`, do đó các import sâu sẽ không thể phân giải được.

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

| Thành phần xuất (Export) | Mô tả |
| ------ | ---------- |
| `DashboardLayout` | Khung ứng dụng đầy đủ — thanh điều hướng bên / thanh điều hướng trên / kết hợp + tiêu đề đầu trang + nội dung |
| `DashboardContent` | Lớp bọc nội dung có khoảng đệm để dùng bên trong `<main>` của bảng điều khiển |
| `PanelLayout` / `SidebarToggle` | Điều hướng lồng nhau với trạng thái thu gọn độc lập và nút điều khiển cạnh dùng chung |
| `Sidenav` / `MobileSidenav` | Thanh bên cho máy tính để bàn / thiết bị di động (được render bởi `DashboardLayout`) |
| `AuthCenteredLayout` | Khung xác thực căn giữa dạng thẻ (đăng nhập / đăng ký / đặt lại mật khẩu) |
| `AuthSplitLayout` | Khung xác thực chia đôi màn hình (hình minh họa + biểu mẫu) |
| `AuthSimpleLayout` | Khung tối giản cho xác thực / trang lỗi / bảo trì |
| `LayoutProvider` | Context provider lưu trữ cấu hình bố cục + trạng thái điều hướng |
| `LayoutSection` / `MainSection` | Các thành phần cấu trúc cơ bản để tự tạo khung tùy chỉnh |
| `HeaderSection` / `HeaderToolbar` | Tiêu đề đầu trang cố định (sticky) dựa trên slot |
| `UserMenu` | Menu thả xuống tài khoản kích hoạt bằng ảnh đại diện dành cho `rightArea` của tiêu đề đầu trang |

**Không** có một component `<AuthLayout>` đơn lẻ nào (chỉ có _kiểu dữ liệu_ `AuthLayoutProps` / `AuthLayoutVariant`), và cũng **không** có `<CoreLayout>` — khung tối giản được ghép từ `LayoutSection` + `HeaderSection`, hoặc bạn có thể sử dụng `AuthSimpleLayout`.

## Điều hướng phụ với `<PanelLayout>` {#secondary-navigation-with-panellayout}

Hãy sử dụng một `DashboardLayout` cho toàn ứng dụng và đặt `PanelLayout` bên trong nó cho mục lục kho tài liệu, điều hướng tài liệu, chỉ mục đồ thị hoặc các công cụ quản trị.
Mỗi bảng điều khiển có thể thu gọn độc lập. Trình soạn thảo chính vẫn được giữ nguyên trạng thái gắn kết (mounted) khi một bảng điều khiển thu gọn hoặc ngăn kéo trên di động (mobile drawer) của nó mở ra. Hãy render bảng điều khiển dưới dạng hàm để cung cấp giao diện điều hướng gọn nhẹ trong khi vẫn giữ nguyên cùng một component và trạng thái của nó.
Một React node thông thường vẫn được giữ mounted nhưng bị ẩn đi khi thu gọn. Ngăn kéo trên di động giữ nguyên phần thân của nó giữa các lần đóng mở.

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

`PanelLayout` không yêu cầu router. `navigationKey` sẽ đóng ngăn kéo di động sau khi thành phần chứa thay đổi lựa chọn; các ứng dụng dùng router có thể truyền `useLocation().key`. Giá trị này không đặt lại tùy chọn trên máy tính để bàn. Hãy dùng các giá trị `persistKey` riêng biệt cho thanh bên ứng dụng và từng loại bảng điều khiển lồng nhau.
Breakpoint mặc định cho máy tính để bàn là `md`, chiều rộng khi mở rộng là 264 px và khoảng bù cố định (sticky offset) là 88 px. Thanh điều hướng thu gọn (compact rail) rộng 64 px. Chiều cao của nó giống nhau ở cả hai chế độ: mặc định là `calc(100dvh - (offset + 24px))`. Ghi đè `height` đối với các bề mặt nhúng chẳng hạn như đồ thị, và tùy chỉnh `collapsedWidth`, `layoutQuery`, `width`, `offset` cũng như `sx` khi cần thiết. `DocSidebar` hỗ trợ `compact`, nhãn chú thích (tooltip) / nhãn hỗ trợ tiếp cận (accessibility) đầy đủ, định danh đích đến đang hoạt động và các giá trị `shortLabel` tùy chọn cho từng mục.
Hãy ẩn các nút điều khiển tìm kiếm phụ trợ thay vì gỡ bỏ (unmount) chúng khi cần giữ lại trạng thái nhập liệu. Bảng điều khiển và các bảng lồng nhau dùng chung `SidebarToggle` và `Scrollbar` theo chủ đề; kiểu dáng thanh cuộn cũng áp dụng cho các vùng tràn lồng nhau thông qua CSS baseline của Prism. Với con trỏ chính xác (fine pointer), thanh kéo (thumb) sẽ hiện ra khi di chuột hoặc nhận tiêu điểm bàn phím bên trong vùng đó mà không làm thay đổi bố cục. Thao tác chạm vẫn giữ các điều khiển gốc hiển thị; chế độ màu tương phản bắt buộc (forced-colors) giữ nguyên màu sắc và kích thước gốc.

Thành phần này sử dụng các điều khiển MUI gốc và kho lưu trữ cài đặt dùng chung của Prism, bao gồm cả cơ chế dự phòng khi ghi lưu trữ thất bại. Phần thân của bảng điều khiển có thể bị gắn kết lại (remount) khi vượt qua ngưỡng breakpoint của thiết bị di động; hãy nâng các bản nháp lâu dài và trạng thái tìm kiếm lên tính năng sở hữu phía trên.

`DashboardLayout.labels` bản địa hóa các nhãn cho việc mở/đóng điều hướng, thu gọn/mở rộng, vùng đánh dấu chính (main landmark) và liên kết bỏ qua (skip link). `slotProps.main.id` và `className` tích hợp với cơ chế tiêu điểm và điều hướng đoạn (fragment) của ứng dụng. Ngăn kéo di động của nó tự động đóng khi có điều hướng router thực sự; các đích đến bị thu gọn vẫn giữ tên hỗ trợ tiếp cận và giá trị `aria-current`. Một trang web công khai và một không gian làm việc nên render các khung (shell) riêng biệt, thay vì đặt toàn bộ ứng dụng vào bên trong một vùng chứa tiếp thị có giới hạn.

## `<DashboardLayout>` {#dashboardlayout}

Khung giao diện bảng điều khiển dành cho quản trị viên / người vận hành. Thành phần này bọc các phần tử con trong [`LayoutProvider`](#layoutprovider) và render tiêu đề đầu trang cùng với thanh điều hướng bên (sidenav), thanh điều hướng trên (topnav) hoặc cả hai — được điều khiển bởi `initialConfig.navigationMenuType` (mặc định là `'sidenav'`).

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

Đối với terminal, trình soạn thảo và bảng điều khiển hạ tầng, hãy đặt `contentMode="workspace"`. Khung giao diện sẽ sử dụng `100dvh`, giữ tiêu đề đầu trang và chân trang nằm gọn trong chiều cao khả dụng, đồng thời đặt `minHeight: 0` và ẩn phần tràn cho vùng chính. Các phần tử con nên sử dụng kích thước flex với `minHeight: 0` và `minWidth: 0`; đặt thanh cuộn lên bảng điều khiển trực tiếp sở hữu nội dung cuộn đó. Để cuộn các trang thông thường bên trong cùng một khung, hãy sử dụng `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`. Chế độ `document` mặc định vẫn giữ kiểu cuộn trang thông thường cho các ứng dụng khác.

### Thuộc tính (Props) {#props}

| Prop | Kiểu | Mặc định | Ghi chú |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | Nội dung trang (`<Outlet />` của bạn) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Luồng tài liệu thông thường, hoặc khung giới hạn theo khung nhìn nơi các bảng tự quản lý việc cuộn |
| `navData` | `LayoutNavData` | — | Cây điều hướng — `LayoutNavSection[]` (xem bên dưới) |
| `headerSlots` | `HeaderSlots` | — | Nội dung tiêu đề đầu trang theo từng slot (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Logo hiển thị trong thanh bên (và làm slot bên trái của tiêu đề đầu trang trên di động) |
| `footer` | `ReactNode` | — | Render ở dưới cùng của cột chính |
| `sidenavFooter` | `ReactNode` | — | Nội dung chân trang được ghim bên trong thanh bên |
| `layoutQuery` | `Breakpoint` | `'lg'` | Breakpoint tại/trên mức đó thì thanh bên máy tính để bàn hiển thị và ngăn kéo/nút menu di động ẩn đi |
| `initialConfig` | `Partial<LayoutConfig>` | — | Cấu hình bố cục ban đầu (loại điều hướng, biến thể thanh bên, màu thanh điều hướng, …) |
| `persistKey` | `string` | — | Khi được thiết lập, trạng thái thu gọn của thanh bên được lưu bền vững vào `localStorage` dưới khóa này. Hãy dùng một khóa duy nhất cho mỗi bố cục (ví dụ `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header` chuyển tiếp tới `HeaderSection`; `main` chấp nhận `{ sx, disablePadding, maxWidth }` |

**Không** có các prop `brand` / `navItems` / `topRight` / `topLeft` / `sidebarWidth` / `defaultCollapsed` / `persistCollapse` / `showBreadcrumbs` / `userRoles`. Tiêu đề đầu trang được cấu thành qua `headerSlots`; logo truyền qua `logo`; điều hướng dùng `navData`; và khả năng hiển thị mục điều hướng được khai báo cho từng mục bằng `allowedRoles` / `allowedPermissions` (xem [`LayoutNavItem`](#layoutnavitem)).

:::note{title="Nút menu trên thiết bị di động là tự động"}
Khi thanh bên đang hoạt động, `DashboardLayout` tự động chèn một nút `<IconButton>` biểu tượng hamburger vào `leftArea` của tiêu đề đầu trang ở kích thước dưới `layoutQuery` (nút này bật/tắt ngăn kéo di động). Bạn không cần tự thêm nút này — mọi thứ bạn truyền vào `headerSlots.leftArea` sẽ được render **sau** nó.
:::

### `LayoutNavData` {#layoutnavdata}

Điều hướng là một danh sách các **nhóm (sections)**, mỗi nhóm có một tiêu đề phụ tùy chọn và một danh sách các mục:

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

Thanh bên và thanh điều hướng trên làm nổi bật mục tương ứng với đường dẫn (pathname) hiện tại. Từ Prism 0.4.15, một liên kết nội bộ có thể mang theo bộ lọc hoặc fragment mà vẫn đánh dấu mục của nó ở trạng thái hoạt động. Ví dụ, liên kết tới `/projects/reports/apps?stack=dev` vẫn được làm nổi bật khi ở `/projects/reports/apps/dev/api`.

- **Khớp chính xác (Exact match)** so sánh các phân đoạn đường dẫn sau khi loại bỏ chuỗi truy vấn (query), fragment và dấu gạch chéo ở cuối.
- **`deepMatch`** mặc định cũng khớp với các đường dẫn con. Hãy đặt `deepMatch: false` trên trang tổng quan của không gian làm việc để khi mở một mục con thì phần làm nổi bật chuyển sang mục con đó.
- **`selectionPrefix`** thêm một tiền tố theo đúng nghĩa đen cho một URL thay thế. Một mục tại `/communities` có thể dùng `selectionPrefix: '/c/'` để giữ trạng thái hoạt động tại `/c/opensource`. Dấu gạch chéo ở cuối giúp phân biệt tiền tố này với `/calendar`.

Các mục có `children` được render dưới dạng các nhóm có thể mở rộng nội tuyến; mục cha vẫn được làm nổi bật khi một trong các mục con cháu của nó đang hoạt động.

### Hành vi {#behaviour}

- **Loại điều hướng** — `initialConfig.navigationMenuType` chọn `'sidenav'` (mặc định), `'topnav'`, hoặc `'combo'` (cả hai). Chế độ sidenav và combo render `Sidenav` + `MobileSidenav`; chế độ topnav và combo render thanh `Topnav`.
- **Biến thể thanh bên** — `initialConfig.sidenavVariant` nhận `'default'`, `'mini'`, hoặc `'stacked'`; chiều rộng lấy từ `DRAWER_WIDTHS` (`full: 280`, `mini: 73`, `stackedExpanded: 300`, `stackedCollapsed: 72`).
- **Thích ứng đa màn hình (Responsive)** — ở mức bằng/trên `layoutQuery`, `Sidenav` dành cho máy tính để bàn hiển thị và nội dung chính được đẩy lùi bằng chiều rộng của ngăn kéo; dưới mức đó, thanh bên trở thành ngăn kéo `MobileSidenav` được bật/tắt bởi nút menu được chèn vào tiêu đề đầu trang. `MobileSidenav` phân giải các breakpoint thông qua `useTheme()` (hoạt động với cả theme tùy chỉnh lẫn theme MUI mặc định) và ngay lập tức đóng mọi ngăn kéo đang mở (`transitionDuration: 0`, giải phóng bẫy tiêu điểm modal và khóa cuộn thân trang) khi khung nhìn mở rộng tới `layoutQuery` hoặc khi route thay đổi.
- **Lưu bền vững trạng thái thu gọn** — việc bật/tắt thu gọn được lưu vào kho cài đặt dưới khóa `persistKey` (và được khôi phục khi mount). Nếu không có `persistKey`, trạng thái thu gọn chỉ lưu trong bộ nhớ.
- **Hỗ trợ tiếp cận (Accessibility)** — render một `SkipLink` tới `#main-content`, một vùng đánh dấu `role="main"`, và các nhãn ARIA cho tiêu đề đầu trang / điều hướng.

### `DashboardContent` {#dashboardcontent}

Lớp bọc có khoảng đệm tùy chọn cho nội dung được render bên trong `<main>` của bảng điều khiển (tiện lợi khi bạn không truyền `slotProps.main`):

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

Mật độ là một thiết lập nằm trong kho lưu trữ cài đặt của Prism, không phải là một prop của bố cục — hãy đọc/ghi nó bằng `useSettingsStore`:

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

`ComponentDensity` có kiểu `'compact' | 'standard' | 'comfortable'`. Bảng, danh sách và biểu mẫu phản hồi với giá trị này thông qua các token khoảng cách của theme.

## Bố cục xác thực {#auth-layouts}

Có ba khung giao diện xác thực (auth shell). Chúng dùng chung mẫu header có liên kết trợ giúp nhưng khác nhau ở cách đóng khung biểu mẫu. Không khung nào yêu cầu `LayoutProvider`.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Biểu mẫu căn giữa trong thẻ trên nền gradient nhẹ — mặc định cho đăng nhập / đăng ký / đặt lại mật khẩu / xác minh.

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

Thành phần đi kèm: `AuthCenteredContent` — một wrapper thẻ độc lập (`children`, `maxWidth = 420`, `sx`) để tự kết hợp khung căn giữa của riêng bạn.

### `<AuthSplitLayout>` {#authsplitlayout}

Chia đôi màn hình: khung minh họa thương hiệu ở bên trái (ẩn dưới ngưỡng `md`), biểu mẫu ở bên phải. Tích hợp sẵn liên kết trợ giúp trong header.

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

Khung minh họa sẽ bị ẩn dưới breakpoint `md`; khi đó biểu mẫu sẽ chiếm toàn bộ chiều rộng. Các thành phần đi kèm `AuthSplitIllustration` (`title` / `subtitle` / `illustration` / `sx`) và `AuthSplitContent` (`children` / `maxWidth` / `sx`) cho phép bạn tự lắp ghép bố cục chia đôi tùy chỉnh.

### `<AuthSimpleLayout>` {#authsimplelayout}

Khung tối giản chỉ gồm header chứa liên kết trợ giúp — phù hợp cho các trang lỗi (404 / 500), trang bảo trì hoặc các biểu mẫu xác thực gọn nhẹ.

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

Với `compact`, nội dung được căn giữa trong một cột `448px`; nếu không, nội dung sẽ lấp đầy `<Container maxWidth={maxWidth}>`. Thành phần đi kèm: `SimpleCompactContent` (`children` / `sx`) chỉ dành cho wrapper gọn nhẹ.

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` tự gắn sẵn một `LayoutProvider` cho bạn. Chỉ sử dụng trực tiếp thành phần này khi bạn tự xây dựng khung giao diện dạng dashboard từ các thành phần cơ bản và cần truy cập cấu hình bố cục + trạng thái điều hướng.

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

`LayoutConfig` lưu giữ: `navigationMenuType` (`'sidenav' \| 'topnav' \| 'combo'`), `sidenavVariant` (`'default' \| 'mini' \| 'stacked'`), `sidenavCollapsed`, `topnavVariant`, `navColor` (`'default' \| 'vibrant' \| 'integrate'`), `drawerOpen`, `drawerWidth` và `compactLayout`.

### Hooks {#hooks}

| Hook | Giá trị trả về |
| ---- | -------------- |
| `useLayoutContext()` | Context đầy đủ: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen`, `isNavItemActive`, `isNestedItemActive`. Ném ngoại lệ nếu gọi ngoài `LayoutProvider`. |
| `useLayoutConfig()` | Chỉ trả về `LayoutConfig` hiện tại. |
| `useSidenavVisible()` | `true` cho `'sidenav'` / `'combo'`. |
| `useTopnavVisible()` | `true` cho `'topnav'` / `'combo'`. |
| `useNavActive(pathname)` | `{ isItemActive, isNestedActive }` cho một pathname cụ thể (truyền `useLocation().pathname` từ router của bạn). |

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

## Thành phần cơ bản (khung tùy chỉnh) {#core-primitives-custom-shells}

<PrismExample example="doc-layout" hydrate="visible" locale="vi" />

Khi không có khung dựng sẵn nào phù hợp, bạn có thể tự kết hợp khung riêng từ các thành phần cơ bản. Không có `<CoreLayout>` — `LayoutSection` là container gốc, `HeaderSection` là header dạng slot, và `MainSection` là thẻ `<main>` có khoảng đệm.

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
| `headerSection` | `ReactNode` | Hiển thị ở trên cùng |
| `sidebarSection` | `ReactNode` | Hiển thị hàng flex gồm sidebar + main khi được truyền vào |
| `footerSection` | `ReactNode` | Hiển thị ở cuối cột main |
| `children` | `ReactNode` | Nội dung chính |
| `cssVars` | `Record<string, string \| number>` | Ghi đè các biến CSS của bố cục |
| `sx` | `SxProps<Theme>` | — |

`MainSection` chỉ nhận `children` + `sx` (cột flex `<main>` có khoảng đệm).

### `HeaderSection` {#headersection}

Một `AppBar` dạng slot có tính năng dính (sticky) cùng hiệu ứng làm mờ/đổ bóng khi cuộn. Được sử dụng nội bộ bởi các bố cục dashboard và xác thực dạng split/simple; cũng có thể dùng độc lập.

| Prop | Kiểu | Mặc định | Ghi chú |
| ---- | ---- | -------- | ------- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | `SxProps` cho từng slot + `container` | — | Tùy biến kiểu dáng cho từng slot |
| `disableSticky` | `boolean` | `false` | Dùng `position="static"` |
| `disableOffset` | `boolean` | `false` | Tắt lớp nền làm mờ khi cuộn |
| `disableElevation` | `boolean` | `false` | Tắt bóng đổ khi cuộn |
| `containerized` | `boolean` | `false` | Bọc toolbar trong một `Container` có chiều rộng tối đa |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | Chiều rộng container khi bật `containerized` |
| `sx` | `SxProps<Theme>` | — | — |

Thành phần đi kèm `HeaderToolbar` (`children` / `sx`) là thanh công cụ trần không có lớp bọc `AppBar`.

### `UserMenu` {#usermenu}

Menu thả xuống của tài khoản kích hoạt qua avatar, được thiết kế cho vùng `rightArea` trên header.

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
| `showEmail` | `boolean` | — |
| `showRole` | `boolean` | — |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

Mỗi `UserMenuItem` có dạng `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`.

## Kết hợp nhiều bố cục trong một ứng dụng {#mixing-layouts-in-one-app}

Các bố cục thực chất chỉ là các wrapper bọc phần tử tuyến đường (route-element) — react-router 7 sẽ đảm nhiệm phần còn lại:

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

(`ConsoleShell` là wrapper của `DashboardLayout` được minh họa ở đầu trang này; nó hiển thị `<Outlet />` cho các route con khớp với đường dẫn.)

## Xem thêm {#see-also}

- [Khối giao diện](./blocks.md) — các thành phần tổ hợp thường đặt bên trong bố cục
- [Danh mục thành phần](./components.md) — các thành phần được sử dụng trong bố cục tùy chỉnh
- [Giao diện (Theme)](./theme.md) — các token về mật độ và khoảng cách
