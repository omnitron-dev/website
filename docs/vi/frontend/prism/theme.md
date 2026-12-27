---
sidebar_position: 7
id: "vi/frontend/prism/theme"
slug: "/vi/docs/frontend/prism/theme"
title: "Chủ đề giao diện"
description: "Bảng màu, kiểu chữ, đổ bóng, chế độ tối và các bộ thiết lập sẵn."
locale: "vi"
canonicalId: "frontend/prism/theme"
canonicalSha256: "0b0d9e12ae050b04"
---

# Chủ đề giao diện {#theme}

Theme của Prism là theme của MUI v9 kết hợp với các phần mở rộng (đổ bóng tùy chỉnh, token mật độ hiển thị, bộ thiết lập sẵn theo thương hiệu, ghi đè màu chính tại runtime). Hàm factory là `createPrismTheme` — hàm này khởi tạo một MUI theme hoàn chỉnh từ một tập nhỏ các tùy chọn cấp cao.

```tsx
import { createPrismTheme } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({
  preset:       'luxury',   // brand palette (see Presets below)
  mode:         'dark',     // 'light' | 'dark' | 'system'
  primaryColor: '#7c4dff',  // runtime primary override (hex)
  borderRadius: 8,          // base radius in px (not `shape`)
  density:      'standard', // 'compact' | 'standard' | 'comfortable'
});
```

> Hầu hết ứng dụng không bao giờ gọi trực tiếp `createPrismTheme` — `<PrismProvider>` tự động xây dựng theme từ settings store cho bạn. Chỉ dùng hàm factory này khi bạn cần một theme bên ngoài React (SSR, Storybook, kiểm thử).

## Bảng màu {#palette}

`createPrismTheme` không nhận một đối tượng `palette` thô của MUI. Thay vào đó, bạn chọn một `preset` và (tùy chọn) một `primaryColor`, và Prism sẽ xây dựng đầy đủ bảng màu — bao gồm các color scheme sáng/tối và các biến thể kênh màu — cho bạn. `theme.palette` thu được là một bảng màu MUI tiêu chuẩn:

```typescript
theme.palette = {
  mode: 'light' | 'dark',
  primary:   { main, light, dark, contrastText },
  secondary: { main, light, dark, contrastText },
  error / warning / info / success: { main, light, dark, contrastText },
  text:       { primary, secondary, disabled },
  background: { default, paper, neutral },   // 'neutral' for subtle section bg
  action:     { active, hover, selected, disabled, disabledBackground, focus },
  divider,
}
```

Để đặt màu thương hiệu, truyền `primaryColor: '#7c4dff'` — Prism sẽ tự suy ra các sắc độ sáng/tối và màu chữ tương phản. Để tùy biến sâu hơn, hãy truyền các tùy chọn MUI thô thông qua tùy chọn `overrides` (`createPrismTheme({ overrides: { palette: { … } } })`).

### Token màu ngữ nghĩa {#semantic-colour-tokens}

Tránh dùng mã hex trong mã nguồn ứng dụng — hãy dùng các theme token:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Cách này giúp chế độ tối tự động hoạt động và cho phép bạn thay đổi giao diện (re-skin) mà không cần chạm vào mã component.

### Bề mặt trạng thái dễ đọc {#readable-status-surfaces}

Các alert tiêu chuẩn và dạng mềm (soft), soft chip và soft label dùng chung một chính sách tương phản. Prism so sánh các tông màu ngữ nghĩa với lớp phủ mờ của chúng được phối lên trên `background.paper`, chọn tông màu có độ tương phản tối thiểu 4.5:1 khi khả dụng. Nó giữ nguyên token màu và xuất cả hai quy tắc scheme, nhờ đó các tiền tố biến CSS tùy chỉnh và việc chuyển đổi sáng/tối trực tiếp vẫn tiếp tục hoạt động. Điều này cũng áp dụng cho `Alert` và `Chip` của MUI khi dùng trực tiếp bên dưới `PrismProvider` hoặc `createPrismTheme`.

Các bảng màu tùy chỉnh có thể sử dụng các vai trò tông màu MUI thông thường hoặc thang màu tối đảo ngược của Prism. Khi không có tông màu nào được cung cấp đạt độ dễ đọc, hoặc một màu chỉ có thể được phân giải bởi trình duyệt, Prism sẽ dùng `text.primary`. Các label đảo ngược sử dụng bề mặt trắng và màu chữ xám dự phòng của theme. Các màu do trình duyệt phân giải, nền cha tùy chỉnh và các phần ghi đè `sx` của ứng dụng vẫn cần được kiểm tra độ tương phản trên giao diện cuối cùng; phép tính giả định có một `background.paper` đục nằm dưới lớp phủ mờ.

Thuộc tính `color` của một alert sẽ ghi đè giao diện hiển thị của nó; `severity` vẫn quyết định ý nghĩa và biểu tượng. Ví dụ: `<Alert severity="warning" color="error">` sử dụng bảng màu lỗi cùng với biểu tượng cảnh báo. Hãy dùng cả văn bản lẫn màu sắc để giải thích trạng thái.

## Kiểu chữ {#typography}

```typescript
typography: {
  fontFamily:     '"Inter", "Roboto", sans-serif',
  fontSize:       14,            // base px
  htmlFontSize:   16,            // for rem conversion
  fontWeightLight:     300,
  fontWeightRegular:   400,
  fontWeightMedium:    500,
  fontWeightBold:      700,

  h1: { fontSize: '2.5rem', fontWeight: 700, lineHeight: 1.2 },
  h2: { fontSize: '2rem',   fontWeight: 700, lineHeight: 1.25 },
  // … h3, h4, h5, h6
  subtitle1: { fontSize: '1rem',     fontWeight: 600, lineHeight: 1.5 },
  subtitle2: { fontSize: '0.875rem', fontWeight: 600, lineHeight: 1.5 },
  body1:     { fontSize: '1rem',     fontWeight: 400, lineHeight: 1.5 },
  body2:     { fontSize: '0.875rem', fontWeight: 400, lineHeight: 1.5 },
  caption:   { fontSize: '0.75rem',  fontWeight: 400, lineHeight: 1.4 },
  overline:  { fontSize: '0.625rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase' },
  button:    { fontWeight: 600, textTransform: 'none' },     // Prism default: no SHOUTY buttons
}
```

Áp dụng thông qua `<Typography>` hoặc `sx`:

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## Khoảng cách {#spacing}

`spacing: 8` có nghĩa là `theme.spacing(N) === 8 × N` pixel. Thuộc tính viết tắt `sx` diễn giải các con số theo đơn vị spacing:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Quy ước: sử dụng đơn vị spacing (`p: 2`) thay vì giá trị pixel (`p: '16px'`) — giúp nhịp điệu bố cục nhất quán và dễ điều chỉnh.

## Hình dáng & đổ bóng {#shape--shadows}

Thiết lập bán kính bo góc cơ sở thông qua tùy chọn `borderRadius` (một số tính bằng px) — `createPrismTheme({ borderRadius: 8 })`. Giá trị này hiển thị dưới dạng `theme.shape.borderRadius` trên MUI theme kết quả. Các mức đổ bóng được tạo sẵn cho bạn:

```typescript
shadows: [
  'none',
  '0 1px 2px rgba(0,0,0,0.05)',
  '0 1px 3px rgba(0,0,0,0.07), 0 1px 2px rgba(0,0,0,0.06)',
  // … 24 steps
]

customShadows: {
  z1:   '...',     // softer cards
  z4:   '...',     // floating panels
  z8:   '...',     // modals
  z16:  '...',     // popovers
  primary:   '...', // primary-tinted shadow
  secondary: '...',
  error: '...',
  warning: '...',
  info: '...',
  success: '...',
}
```

Dùng `<Paper elevation={N}>` cho `shadows`; dùng `boxShadow: 'customShadows.z4'` qua `sx` cho các biến thể tùy chỉnh.

## Chế độ tối {#dark-mode}

Prism biên dịch cả hai color scheme của MUI. Một component sử dụng các biến CSS cho màu sắc và `theme.applyStyles('dark', styles)` cho các quy tắc theo từng scheme; nó không nên chọn kiểu hiển thị bằng `theme.palette.mode`.

`PrismProvider` hỗ trợ ba mô hình sở hữu (ownership model) tường minh:

| Đối tượng sở hữu | Cấu hình provider | Cập nhật tùy chọn |
| --- | --- | --- |
| Cài đặt ứng dụng | Không có prop mode | `usePrismContext().setMode()` hoặc settings store |
| Component cha | `mode` và `onModeChange` | Component cha cập nhật controlled prop |
| Tùy chọn trang web | `modeStorageKey` và `defaultMode` tùy chọn | `usePrismContext().setMode()`; MUI gốc lưu trữ và đồng bộ hóa tùy chọn đó |

Không kết hợp `mode` với `modeStorageKey`. Lựa chọn được kiểm soát (controlled) không bao giờ ghi vào Prism settings store toàn cục. Tùy chọn là `light`, `dark` hoặc `system`; `theme.palette.mode` là bảng màu đã được phân giải. `toggleMode()` chọn bảng màu đối lập đã được phân giải, trong khi `setMode('system')` khôi phục việc theo dõi theo hệ điều hành.

```tsx
import { PrismProvider, usePrismContext } from '@omnitron-dev/prism/core';
import { IconButton } from '@omnitron-dev/prism/ui';
import { ThemeModeIcon } from '@omnitron-dev/prism/icons';

function ModeToggle() {
  const { settings, toggleMode } = usePrismContext();
  return (
    <IconButton aria-label="Switch colour theme" onClick={toggleMode}>
      <ThemeModeIcon mode={settings.mode} />
    </IconButton>
  );
}

export function App() {
  return <PrismProvider><ModeToggle /></PrismProvider>;
}
```

### Xem trước thay đổi trước khi lưu {#preview-before-saving}

Prism 0.4.13 bổ sung prop `appearance` cho `PrismProvider`. Hãy sử dụng nó cho biểu mẫu nơi người dùng muốn xem thay đổi về màu sắc, độ tương phản, preset hoặc cỡ chữ trước khi chọn **Save**. Giữ bản nháp trong biểu mẫu. Chỉ truyền các trường đang được xem trước, và truyền riêng `mode` khi xem trước chế độ sáng hoặc tối. Nút **Cancel** sẽ xóa bản nháp và khôi phục giao diện đã lưu. Việc tải lại trang cũng hủy bỏ bản nháp.

Để lưu tùy chọn từ xa, hãy đợi máy chủ chấp nhận bản nháp, sau đó áp dụng các giá trị đã xác nhận bằng `useSettingsStore.getState().updateSettings(values)`. Nếu lưu thất bại, giữ lại bản nháp để thử lại. Cả `mode` có kiểm soát và `appearance` đều có sẵn trong gói Prism 0.4.13 đã phát hành. [Mã nguồn triển khai provider](https://github.com/omnitron-dev/omni/blob/4b113978b5f41a7a4702823cfa313930923439ee/packages/prism/src/core/provider.tsx)

### Ngăn nhấp nháy sai theme khi SSR {#flash-of-wrong-theme-prevention-ssr}

Gói Prism 0.4.12 đã phát hành bao gồm cả `PrismThemeScript` và `modeStorageKey`.

Sử dụng cùng một cấu hình provider trong layout phía máy chủ và cây component phía máy khách. Render `PrismThemeScript` trước nội dung hiển thị. Nó sử dụng `InitColorSchemeScript` của MUI và bộ chọn thực tế của provider; đừng thêm một script khởi tạo trang web riêng, bộ lắng nghe storage hoặc bảng màu CSS nào khác.

```tsx
import { PrismProvider, PrismThemeScript } from '@omnitron-dev/prism/core';
import type { ReactNode } from 'react';

export function SiteTheme({ children }: { children: ReactNode }) {
  return (
    <PrismProvider modeStorageKey="site-theme" defaultMode="system">
      <PrismThemeScript modeStorageKey="site-theme" defaultMode="system" />
      {children}
    </PrismProvider>
  );
}
```

Cả hai bảng màu đều có mặt trong HTML tĩnh. Đoạn script khởi tạo nhỏ chọn tùy chọn đã lưu trước khi React tải. Giá trị mặc định `system` tường minh cũng xuất ra một CSS media fallback cho trình đọc không có JavaScript hoặc không có quyền truy cập storage. Các tùy chọn sáng/tối tường minh và các chế độ bị ép buộc sẽ được ưu tiên. Script chấp nhận một CSP `nonce`; khi được render bên ngoài một provider, hãy truyền `attribute` tương ứng.

Trong một bộ render thu thập style như Lumen, Prism cũng cung cấp một quy tắc canvas mức ưu tiên thấp cho bộ chọn class hoặc data attribute tiêu chuẩn. Với nền bảng màu dạng giá trị trực tiếp (literal), trình duyệt có thể vẽ (paint) chế độ đã lưu trước khi CSS bên ngoài được tải về. Nền được biểu diễn dưới dạng biến CSS vẫn cần có phần định nghĩa của nó. Hãy cho phép cùng một nonce trong cả hai chính sách script và style. Các style riêng của trang web sẽ được ưu tiên áp dụng.

Để kiểm chứng lần vẽ đầu tiên (first paint), hãy chọn Dark trên một hệ thống đang dùng Light, làm trễ CSS bên ngoài và tải lại trang. Kiểm tra nền tài liệu trước khi module client đầu tiên chạy. Lặp lại với tùy chọn đảo ngược và với chế độ System được chọn.

Đối với bảng màu của ứng dụng, hãy truyền `themeOverrides={({ mode }) => ({ palette: ... })}`. Factory đánh giá callback đó cho **cả hai** chế độ cụ thể, không bao giờ cho `system`. Giữ cho các định nghĩa typography và component chung độc lập với `mode` của callback đó. Các style của component sử dụng `theme.vars` và `theme.applyStyles()` để markup ban đầu giữa server và client luôn ổn định.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Các bộ thiết lập sẵn (Presets) {#presets}

Các bảng màu được tinh chỉnh sẵn cho các phong cách thẩm mỹ phổ biến. Chọn một bộ theo tên thông qua tùy chọn `preset`:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Các preset hiện có (`PRESET_NAMES`): `default-light`, `default-dark`, `luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`, `minimal`. Mỗi preset cung cấp cặp bảng màu sáng và tối. Bản sắc thị giác của nó không thay thế chế độ đã chọn. Hãy chọn một preset, rồi xếp lớp `primaryColor`, `borderRadius` và `density` lên trên.

## Mật độ hiển thị {#density}

Ba mức mật độ điều chỉnh khoảng cách + kiểu chữ + kích thước điều khiển:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Bảng, danh sách, biểu mẫu và hộp thoại tự động phản hồi theo. Hữu ích cho các giao diện quản trị giàu thông tin.

## Mixins {#mixins}

Các hàm trợ giúp style tái sử dụng được (hầu hết là các hàm trả về một `CSSObject` để bạn trải vào `sx`):

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

Các mixin tích hợp sẵn (các khóa trên đối tượng `mixins`):

| Mixin | Hiệu ứng |
| ----- | ------ |
| `textGradient(direction, ...colors)` | Tô màu chữ dạng dải chuyển sắc (gradient) |
| `bgGradient({ direction, colors, ... })` | Nền chuyển sắc tuyến tính |
| `bgBlur({ blur, color })` | Làm mờ nền phía sau (backdrop blur) |
| `borderGradient({ color, borderWidth, borderRadius })` | Viền chuyển sắc |
| `maxLine({ lines, lineHeight })` | Cắt bớt văn bản nhiều dòng kèm dấu ba chấm |
| `scrollbarStyles(theme, { autoHide: true })` | Thanh cuộn gốc theo theme; hiện khi hover/focus trên thiết bị trỏ chính xác |
| `hideScrollX` / `hideScrollY` | Container ẩn thanh cuộn (dạng đối tượng) |

(Các helper độc lập cho thanh cuộn/dấu ba chấm cũng được export theo tên: `customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`, `multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

## Ghi đè theme cho component {#components-theme-overrides}

Truyền các phần ghi đè component MUI thô thông qua tùy chọn `overrides`:

```typescript
createPrismTheme({
  overrides: {
    components: {
      MuiButton: {
        defaultProps:  { variant: 'contained', size: 'medium' },
        styleOverrides: {
          root: { borderRadius: 8, textTransform: 'none' },
        },
      },
      MuiTextField: {
        defaultProps: { variant: 'outlined', size: 'small' },
      },
    },
  },
});
```

Hữu ích để áp đặt các quy ước toàn dự án (ví dụ: "tất cả các nút đều ở dạng contained, không viết hoa toàn bộ").

## Xuất biến CSS {#css-variables-export}

Đối với các component và CSS xung quanh một Prism provider, hãy sử dụng các biến được xuất ra bởi MUI, chẳng hạn như `var(--prism-palette-primary-main)`. Chúng tuân theo color scheme đang hoạt động và tiền tố đã cấu hình mà không cần thêm trình tạo theme nào khác.

`generateCssVariables(theme, config)` chiếu một bảng màu đơn lẻ đã được phân giải thành một từ điển biến riêng biệt cho các đối tượng sử dụng không phải MUI:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

Kết quả là một đối tượng, không phải chuỗi stylesheet. Trên trình duyệt, API này cũng cài đặt phần ánh xạ đó vào document. Nó không cung cấp các cặp scheme cho SSR hay thay thế `PrismThemeScript`; không chạy nó như một đối tượng sở hữu mode thứ hai bên cạnh provider.

## Các phản mẫu (Anti-patterns) {#anti-patterns}

- **Mã màu hex cứng (hard-coded) trong component.** Hãy dùng `theme.palette.X` / `sx={{ color: 'primary.main' }}` để chế độ tối và chuyển đổi theme hoạt động đúng.
- **Dùng `px` ở khắp nơi.** Hãy dùng đơn vị spacing; dùng `rem` tương đối cho kiểu chữ.
- **Nhiều `<ThemeProvider>` trong cây component.** Gây nhầm lẫn kế thừa, trùng lặp snackbar host.
- **Dùng `styled()` cho từng component chỉ để đặt màu dùng một lần.** Ưu tiên `sx` cho các trường hợp dùng một lần; dùng `styled()` cho các mẫu lặp lại.
- **Các đối tượng sở hữu mode cạnh tranh nhau.** Chọn settings store, component cha được kiểm soát hoặc cơ chế lưu trữ gốc của trang web; không thêm bộ lắng nghe storage/media riêng cho từng trang.
- **Bộ chọn anh em `:not(:first-of-type)` / `:nth-of-type` trong `styleOverrides`.** MUI v9 đã loại bỏ mẫu of-type cũ để chuyển sang các class vị trí tường minh (`firstButton` / `middleButton` / `lastButton` trên `ToggleButtonGroup`, và các thẻ tương tự trên các component nhóm khác). Dạng of-type sẽ âm thầm sai lệch ngay khi người dùng thêm các phần tử bọc hoặc fragment; bộ chọn vị trí con (`:first-child` / `:last-child` / `:nth-child`) là giải pháp thay thế tổng quát khi không có class vị trí.
- **Các wrapper `forwardRef` trong mã component.** React 19 tự động truyền `ref` qua props — hãy khai báo `ref?: Ref<HTMLElement>` trên interface props và sử dụng trực tiếp. Không cần `forwardRef`, không cần gán `displayName` theo sau.

## Bộ biểu tượng ứng dụng {#application-icon-families}

`PrismIconProvider` từ `@omnitron-dev/prism/icons` cung cấp một bộ biểu tượng ngữ nghĩa cho các layout, trình soạn thảo, đồ thị và slot của MUI, bao gồm cả portal. Prop `icons` của nó chấp nhận một `PrismIconSet` bán phần; các slot bị thiếu sẽ giữ lại biểu tượng của provider cha hoặc biểu tượng đi kèm mặc định. Dùng `Record<PrismIconName, PrismIconComponent>` để kiểm tra độ phủ tại thời điểm biên dịch cho mọi slot, và dùng `prismIconNames` để liệt kê chúng. Các component được cung cấp chấp nhận `SvgIconProps`, chuyển tiếp ref của SVG và bảo toàn ngữ nghĩa trợ năng (accessibility) của MUI.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

Ứng dụng tự cung cấp và cấp phép bản quyền cho tác phẩm đồ họa của mình. Provider không tải biểu tượng từ mạng hay thay thế DOM đã render. Các MUI slot ở cấp component và các icon prop tường minh được ưu tiên cao hơn; các provider lồng nhau sẽ kế thừa bộ biểu tượng bên ngoài.

## Xem thêm {#see-also}

- [Danh mục component](./components.md) — các component được tạo theme thông qua các token này
- [Layouts](./layouts.md) — `<DashboardLayout>` đọc giá trị density
- [Danh mục hooks](./hooks-catalog.md) — `useSettingsStore`, các hook nhận biết theme
- [Tài liệu theme của MUI v9](https://mui.com/material-ui/customization/theming/) — nền tảng bên dưới
