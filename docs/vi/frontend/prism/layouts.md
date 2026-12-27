---
sidebar_position: 4
id: "vi/frontend/prism/layouts"
slug: "/vi/docs/frontend/prism/layouts"
title: "Bố cục"
description: "DashboardLayout, ba bố cục xác thực và các thành phần bố cục cốt lõi."
locale: "vi"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "038d045f41720dd7"
---

# Bố cục {#layouts}

Các bố cục (layout) là những thành phần khung trang — chúng quản lý phần giao diện khung (thanh bên, tiêu đề đầu trang, chân trang) và chèn nội dung định tuyến của bạn vào vị trí dành sẵn (thường là `<Outlet />` của react-router).

Mọi thứ đều nằm dưới **một** đường dẫn con duy nhất, `@omnitron-dev/prism/layouts`. **Không** có các import sâu như `/layouts/dashboard`, `/layouts/auth` hay `/layouts/core` — trường `exports` của gói chỉ khai báo `./layouts`, vì vậy các import sâu sẽ không thể phân giải được.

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

| Thành phần xuất | Mô tả |
| --------------- | ----- |
| `DashboardLayout` | Khung ứng dụng đầy đủ — thanh điều hướng bên / thanh điều hướng trên / kết hợp + tiêu đề đầu trang + nội dung |
| `DashboardContent` | Lớp bọc nội dung có khoảng đệm để sử dụng bên trong thẻ `<main>` của bảng điều khiển |
| `PanelLayout` / `SidebarToggle` | Điều hướng lồng nhau với trạng thái thu gọn độc lập và nút điều khiển cạnh dùng chung |
| `Sidenav` / `MobileSidenav` | Thanh bên cho máy tính / thiết bị di động (được kết xuất bởi `DashboardLayout`) |
| `AuthCenteredLayout` | Khung xác thực căn giữa dạng thẻ (đăng nhập / đăng ký / đặt lại mật khẩu) |
| `AuthSplitLayout` | Khung xác thực chia đôi màn hình (hình minh họa + biểu mẫu) |
| `AuthSimpleLayout` | Khung tối giản cho xác thực / trang lỗi / bảo trì |
| `LayoutProvider` | Context provider lưu giữ cấu hình bố cục + trạng thái điều hướng |
| `LayoutSection` / `MainSection` | Các thành phần cấu trúc cơ bản để xây dựng khung tùy chỉnh |
| `HeaderSection` / `HeaderToolbar` | Tiêu đề đầu trang cố định (sticky) dựa trên các vùng chứa (slot) |
| `UserMenu` | Menu thả xuống tài khoản kích hoạt bằng ảnh đại diện cho vùng `rightArea` của tiêu đề đầu trang |

**Không** có thành phần `<AuthLayout>` đơn lẻ nào (chỉ có _kiểu_ `AuthLayoutProps` / `AuthLayoutVariant`), và cũng **không** có `<CoreLayout>` — khung tối giản được ghép từ `LayoutSection` + `HeaderSection`, hoặc bạn có thể sử dụng `AuthSimpleLayout`.

## Điều hướng phụ với `<PanelLayout>` {#secondary-navigation-with-panellayout}

Hãy sử dụng một `DashboardLayout` cho toàn ứng dụng và đặt `PanelLayout` bên trong nó cho mục lục kho tài liệu, điều hướng tài liệu, chỉ mục đồ thị hoặc các công cụ quản trị. Mỗi bảng điều khiển có thể thu gọn độc lập. Trình chỉnh sửa chính vẫn được giữ nguyên trạng thái gắn kết (mounted) khi một bảng điều khiển thu gọn hoặc khi ngăn kéo trên thiết bị di động mở ra. Kết xuất bảng điều khiển dưới dạng một hàm để cung cấp điều hướng thu gọn (compact) trong khi vẫn giữ nguyên cùng một thành phần và trạng thái của nó. Một React node thông thường vẫn được giữ nguyên trạng thái gắn kết nhưng bị ẩn đi khi thu gọn. Các ngăn kéo trên thiết bị di động vẫn giữ lại phần thân của chúng giữa các lần đóng mở.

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

`PanelLayout` không yêu cầu phải có router. `navigationKey` sẽ đóng ngăn kéo di động sau khi thành phần chứa thay đổi lựa chọn; các ứng dụng dùng định tuyến có thể truyền vào `useLocation().key`. Thuộc tính này không đặt lại tùy chọn hiển thị trên máy tính. Hãy dùng các giá trị `persistKey` riêng biệt cho thanh bên của ứng dụng và cho từng loại bảng điều khiển lồng nhau. Điểm ngắt mặc định cho máy tính là `md`, chiều rộng khi mở rộng là 264 px, và khoảng cách neo cố định (sticky offset) là 88 px. Thanh thu gọn dạng thanh mảnh (compact rail) rộng 64 px. Chiều cao của nó giống nhau ở cả hai chế độ: mặc định là `calc(100dvh - (offset + 24px))`. Bạn có thể ghi đè `height` cho các bề mặt nhúng như đồ thị, cũng như `collapsedWidth`, `layoutQuery`, `width`, `offset` và `sx` khi cần. `DocSidebar` hỗ trợ `compact`, nhãn chú giải công cụ (tooltip) / trợ năng đầy đủ, định danh đích đang hoạt động và các giá trị `shortLabel` tùy chọn cho từng mục. Hãy ẩn các điều khiển tìm kiếm phụ thay vì gỡ bỏ (unmount) chúng khi việc giữ lại trạng thái nhập liệu là quan trọng. Bảng điều khiển chính và các bảng điều khiển lồng nhau dùng chung `SidebarToggle` và `Scrollbar` theo chủ đề; kiểu dáng thanh cuộn cũng áp dụng cho các vùng tràn lồng nhau thông qua CSS cơ sở của Prism. Trên thiết bị trỏ chính xác (như chuột), thanh kéo cuộn sẽ hiện ra khi di chuột hoặc khi tiêu điểm bàn phím nằm trong vùng đó mà không làm thay đổi bố cục. Thiết bị cảm ứng giữ hiển thị các điều khiển gốc; chế độ màu tương phản bắt buộc (forced-colors) giữ nguyên màu sắc và kích thước gốc.

Thành phần này sử dụng các điều khiển MUI gốc và kho lưu trữ cài đặt dùng chung của Prism, bao gồm cả cơ chế dự phòng khi lỗi lưu trữ. Phần thân bảng điều khiển có thể bị gắn kết lại (remount) khi vượt qua điểm ngắt di động; hãy đưa các bản nháp cần lưu bền vững và trạng thái tìm kiếm lên thành phần tính năng sở hữu nó.

`DashboardLayout.labels` bản địa hóa các nhãn đóng/mở điều hướng, thu gọn/mở rộng, vùng đánh dấu chính (main landmark) và liên kết bỏ qua (skip link). `slotProps.main.id` và `className` tích hợp với tiêu điểm và điều hướng phân đoạn (fragment) của ứng dụng. Ngăn kéo di động của nó tự đóng khi có điều hướng router thực sự; các đích đang thu gọn vẫn giữ nguyên tên trợ năng và giá trị `aria-current`. Một trang web công khai và một không gian làm việc nên kết xuất các khung riêng biệt, thay vì đặt toàn bộ ứng dụng vào bên trong một khung chứa tiếp thị bị giới hạn.

## `<DashboardLayout>` {#dashboardlayout}

Khung giao diện bảng điều khiển quản trị / vận hành. Thành phần này bọc các thành phần con trong [`LayoutProvider`](#layoutprovider) và kết xuất tiêu đề đầu trang cùng với thanh điều hướng bên, thanh điều hướng trên, hoặc cả hai — được điều khiển bởi `initialConfig.navigationMenuType` (mặc định là `'sidenav'`).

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

Đối với terminal, trình chỉnh sửa và bảng điều khiển hạ tầng, hãy đặt `contentMode="workspace"`. Khung bố cục sử dụng `100dvh`, giữ tiêu đề đầu trang và chân trang nằm trong chiều cao khả dụng, đồng thời cấp cho vùng chính `minHeight: 0` và ẩn phần tràn (hidden overflow). Các thành phần con nên dùng kích thước flex với `minHeight: 0` và `minWidth: 0`; hãy đặt thanh cuộn trên chính bảng điều khiển sở hữu nội dung đó. Để cuộn các trang thông thường bên trong cùng khung bố cục này, hãy dùng `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`. Chế độ `document` mặc định giữ nguyên việc cuộn trang bình thường cho các ứng dụng khác.

### Thuộc tính (Props) {#props}

| Prop | Kiểu | Mặc định | Ghi chú |
| ---- | ---- | -------- | ------- |
| `children` | `ReactNode` | — | Nội dung trang (`<Outlet />` của bạn) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Luồng tài liệu thông thường, hoặc khung giới hạn theo khung nhìn nơi các bảng điều khiển tự quản lý việc cuộn |
| `navData` | `LayoutNavData` | — | Cây điều hướng — `LayoutNavSection[]` (xem bên dưới) |
| `headerSlots` | `HeaderSlots` | — | Nội dung tiêu đề đầu trang theo từng vùng (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Logo hiển thị trong thanh bên (và ở vùng bên trái của tiêu đề đầu trang trên thiết bị di động) |
| `footer` | `ReactNode` | — | Được kết xuất ở phía dưới cùng của cột chính |
| `sidenavFooter` | `ReactNode` | — | Nội dung chân trang được ghim bên trong thanh bên |
| `layoutQuery` | `Breakpoint` | `'lg'` | Điểm ngắt mà tại/trên mức đó thanh bên máy tính hiển thị và nút menu/ngăn kéo di động ẩn đi |
| `initialConfig` | `Partial<LayoutConfig>` | — | Cấu hình bố cục ban đầu (loại điều hướng, biến thể thanh bên, màu điều hướng, …) |
| `persistKey` | `string` | — | Khi được thiết lập, trạng thái thu gọn của thanh bên được lưu vào `localStorage` dưới khóa này. Dùng một khóa duy nhất cho mỗi bố cục (ví dụ `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header` chuyển tiếp tới `HeaderSection`; `main` nhận `{ sx, disablePadding, maxWidth }` |

**Không** có các prop `brand` / `navItems` / `topRight` / `topLeft` / `sidebarWidth` / `defaultCollapsed` / `persistCollapse` / `showBreadcrumbs` / `userRoles`. Tiêu đề đầu trang được cấu thành qua `headerSlots`; logo truyền qua `logo`; điều hướng sử dụng `navData`; và quyền hiển thị mục điều hướng được biểu diễn theo từng mục bằng `allowedRoles` / `allowedPermissions` (xem [`LayoutNavItem`](#layoutnavitem)).

:::note{title="Nút menu trên thiết bị di động được tự động thêm"}
Khi thanh bên đang hoạt động, `DashboardLayout` tự động chèn một `<IconButton>` biểu tượng hamburger vào vùng `leftArea` của tiêu đề đầu trang bên dưới điểm ngắt `layoutQuery` (nút này bật/tắt ngăn kéo di động). Bạn không cần tự thêm nút này — bất kỳ nội dung nào bạn truyền vào `headerSlots.leftArea` sẽ được kết xuất **sau** nút đó.
:::

### `LayoutNavData` {#layoutnavdata}

Điều hướng là một danh sách các **phần (section)**, mỗi phần gồm một tiêu đề phụ tùy chọn và một danh sách các mục:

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

Thanh bên và thanh điều hướng trên sẽ làm nổi bật phần tương ứng với đường dẫn (pathname) hiện tại. Từ Prism 0.4.15, một liên kết nội bộ có thể mang theo bộ lọc hoặc phân đoạn (fragment) mà vẫn đánh dấu phần của nó đang hoạt động. Ví dụ, một liên kết tới `/projects/reports/apps?stack=dev` vẫn giữ trạng thái nổi bật khi ở `/projects/reports/apps/dev/api`.

- **Khớp chính xác (Exact match)** so sánh các đoạn đường dẫn sau khi loại bỏ query, fragment và dấu gạch chéo ở cuối.
- **`deepMatch`** cũng khớp với các đường dẫn con theo mặc định. Hãy dùng `deepMatch: false` trên trang tổng quan của không gian làm việc để khi mở một phần con, trạng thái nổi bật sẽ chuyển sang phần con đó.
- **`selectionPrefix`** thêm một tiền tố nguyên văn cho một URL thay thế. Một mục tại `/communities` có thể dùng `selectionPrefix: '/c/'` để giữ trạng thái hoạt động trên `/c/opensource`. Dấu gạch chéo ở cuối giúp phân biệt tiền tố này với `/calendar`.

Các mục có `children` được kết xuất thành các nhóm có thể mở rộng nội tuyến; một mục cha vẫn giữ trạng thái nổi bật khi một trong các mục con cháu của nó đang hoạt động.

### Hành vi {#behaviour}

- **Loại điều hướng** — `initialConfig.navigationMenuType` chọn `'sidenav'` (mặc định), `'topnav'`, hoặc `'combo'` (cả hai). Chế độ sidenav và combo kết xuất `Sidenav` + `MobileSidenav`; chế độ topnav và combo kết xuất thanh `Topnav`.
- **Biến thể thanh bên** — `initialConfig.sidenavVariant` nhận giá trị `'default'`, `'mini'`, hoặc `'stacked'`; chiều rộng được lấy từ `DRAWER_WIDTHS` (`full: 280`, `mini: 73`, `stackedExpanded: 300`, `stackedCollapsed: 72`).
- **Đáp ứng (Responsive)** — tại/trên điểm ngắt `layoutQuery`, `Sidenav` cho máy tính sẽ hiển thị và nội dung chính được dịch lùi theo chiều rộng của ngăn kéo; bên dưới mức đó, thanh bên trở thành ngăn kéo `MobileSidenav` được bật/tắt bằng nút menu chèn sẵn ở tiêu đề đầu trang.
- **Lưu trạng thái thu gọn** — việc bật/tắt thu gọn sẽ lưu vào kho lưu trữ cài đặt dưới khóa `persistKey` (và được khôi phục khi gắn kết). Nếu không có `persistKey`, trạng thái thu gọn chỉ lưu trong bộ nhớ.
- **Trợ năng** — kết xuất một `SkipLink` dẫn tới `#main-content`, một vùng đánh dấu `role="main"`, và các nhãn ARIA cho tiêu đề đầu trang / thanh điều hướng.

### `DashboardContent` {#dashboardcontent}

Lớp bọc có khoảng đệm tùy chọn cho nội dung được kết xuất bên trong thẻ `<main>` của bảng điều khiển (tiện lợi khi bạn không truyền `slotProps.main`):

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

Mật độ (density) là một thiết lập trên kho lưu trữ cài đặt của Prism, không phải là một prop của bố cục — hãy đọc/ghi giá trị này bằng `useSettingsStore`:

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

`ComponentDensity` có giá trị `'compact' | 'standard' | 'comfortable'`. Các bảng, danh sách và biểu mẫu sẽ phản ứng với thiết lập này thông qua các token khoảng cách của chủ đề (theme).

## Bố cục xác thực {#auth-layouts}

Có ba khung bố cục xác thực. Chúng dùng chung mẫu tiêu đề đầu trang có liên kết trợ giúp nhưng khác nhau về cách đóng khung biểu mẫu. Không thành phần nào trong số này yêu cầu `LayoutProvider`.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Biểu mẫu căn giữa dạng thẻ trên nền dải màu nhẹ — là mặc định cho đăng nhập / đăng ký / đặt lại mật khẩu / xác minh.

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

Thành phần đồng hành: `AuthCenteredContent` — một lớp bọc thẻ độc lập (`children`, `maxWidth = 420`, `sx`) để bạn tự ghép khung căn giữa của riêng mình.

### `<AuthSplitLayout>` {#authsplitlayout}

Chia đôi màn hình: khung minh họa mang dấu ấn thương hiệu ở bên trái (ẩn bên dưới điểm ngắt `md`), biểu mẫu ở bên phải. Bao gồm một liên kết trợ giúp tích hợp sẵn ở tiêu đề đầu trang.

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

Khung minh họa sẽ bị ẩn bên dưới điểm ngắt `md`; khi đó biểu mẫu sẽ chiếm toàn bộ chiều rộng. Các thành phần đồng hành `AuthSplitIllustration` (`title` / `subtitle` / `illustration` / `sx`) và `AuthSplitContent` (`children` / `maxWidth` / `sx`) cho phép bạn tự lắp ghép bố cục chia đôi tùy chỉnh.

### `<AuthSimpleLayout>` {#authsimplelayout}

Khung tối giản chỉ gồm tiêu đề đầu trang có liên kết trợ giúp — dành cho các trang lỗi (404 / 500), trang bảo trì, hoặc các biểu mẫu xác thực gọn nhẹ.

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

Với `compact`, nội dung được căn giữa trong một cột rộng `448px`; nếu không, nội dung sẽ lấp đầy một `<Container maxWidth={maxWidth}>`. Thành phần đồng hành: `SimpleCompactContent` (`children` / `sx`) chỉ dành riêng cho lớp bọc thu gọn.

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` tự động mount một `LayoutProvider` cho bạn. Chỉ sử dụng trực tiếp khi bạn tự xây dựng shell kiểu dashboard tùy chỉnh từ các thành phần gốc và cần truy cập cấu hình layout cùng trạng thái điều hướng.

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

`LayoutConfig` lưu trữ: `navigationMenuType` (`'sidenav' \| 'topnav' \| 'combo'`),
`sidenavVariant` (`'default' \| 'mini' \| 'stacked'`), `sidenavCollapsed`,
`topnavVariant`, `navColor` (`'default' \| 'vibrant' \| 'integrate'`),
`drawerOpen`, `drawerWidth`, và `compactLayout`.

### Hooks {#hooks}

| Hook | Giá trị trả về |
| ---- | -------------- |
| `useLayoutContext()` | Toàn bộ context: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen`, `isNavItemActive`, `isNestedItemActive`. Ném lỗi nếu gọi bên ngoài `LayoutProvider`. |
| `useLayoutConfig()` | Chỉ trả về `LayoutConfig` hiện tại. |
| `useSidenavVisible()` | `true` đối với `'sidenav'` / `'combo'`. |
| `useTopnavVisible()` | `true` đối với `'topnav'` / `'combo'`. |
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

## Các thành phần gốc (shell tùy chỉnh) {#core-primitives-custom-shells}

<PrismExample example="doc-layout" hydrate="visible" locale="vi" />

Khi không có shell dựng sẵn nào phù hợp, hãy tự kết hợp shell của riêng bạn từ các thành phần gốc. Không có `<CoreLayout>` — `LayoutSection` là container gốc, `HeaderSection` là header dạng slot, và `MainSection` là thẻ `<main>` có padding sẵn.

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
| `sidebarSection` | `ReactNode` | Render một hàng flex gồm sidebar + main khi có mặt |
| `footerSection` | `ReactNode` | Được render ở dưới cùng của cột chính |
| `children` | `ReactNode` | Nội dung chính |
| `cssVars` | `Record<string, string \| number>` | Ghi đè các biến CSS của layout |
| `sx` | `SxProps<Theme>` | — |

`MainSection` chỉ nhận `children` + `sx` (một flex column `<main>` có padding).

### `HeaderSection` {#headersection}

Một `AppBar` dạng sticky, dựa trên slot với hiệu ứng làm mờ/đổ bóng khi cuộn trang. Được sử dụng nội bộ bởi các layout dashboard và layout xác thực dạng chia đôi/đơn giản; có thể dùng độc lập.

| Prop | Kiểu | Mặc định | Ghi chú |
| ---- | ---- | -------- | ------- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | `SxProps` cho từng slot + `container` | — | Tùy chỉnh style cho từng slot |
| `disableSticky` | `boolean` | `false` | Sử dụng `position="static"` |
| `disableOffset` | `boolean` | `false` | Tắt lớp nền làm mờ khi cuộn |
| `disableElevation` | `boolean` | `false` | Tắt hiệu ứng bóng đổ khi cuộn |
| `containerized` | `boolean` | `false` | Bọc thanh công cụ trong một `Container` có max-width |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | Chiều rộng của container khi bật `containerized` |
| `sx` | `SxProps<Theme>` | — | — |

Thành phần đi kèm `HeaderToolbar` (`children` / `sx`) là thanh công cụ thuần túy không có lớp bọc `AppBar`.

### `UserMenu` {#usermenu}

Menu thả xuống tài khoản kích hoạt bằng avatar, được thiết kế cho vùng `rightArea` của header.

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

## Kết hợp nhiều layout trong cùng một ứng dụng {#mixing-layouts-in-one-app}

Các layout chỉ đơn giản là các wrapper cho route-element — phần còn lại do react-router 7 đảm nhiệm:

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

(`ConsoleShell` là wrapper `DashboardLayout` được minh họa ở đầu trang này; nó render `<Outlet />` cho các route con khớp.)

## Xem thêm {#see-also}

- [Blocks](./blocks.md) — các thành phần tổ hợp thường nằm bên trong layout
- [Danh mục component](./components.md) — các component được dùng trong layout tùy chỉnh
- [Theme](./theme.md) — các token về mật độ hiển thị / khoảng cách
