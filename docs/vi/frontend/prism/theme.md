---
sidebar_position: 7
id: "vi/frontend/prism/theme"
slug: "/vi/docs/frontend/prism/theme"
title: "Giao diện (Theme)"
description: "Bảng màu, kiểu chữ, đổ bóng, chế độ tối và bộ thiết lập sẵn."
locale: "vi"
canonicalId: "frontend/prism/theme"
canonicalSha256: "89a34b634b855a88"
---

# Giao diện (Theme) {#theme}

Theme của Prism là theme của MUI v9 kết hợp với các phần mở rộng (đổ bóng tùy chỉnh, token mật độ, bộ thiết lập sẵn theo thương hiệu, ghi đè màu chính tại thời điểm chạy). Hàm factory là `createPrismTheme` — nó tạo ra một theme MUI hoàn chỉnh từ một tập nhỏ các tùy chọn cấp cao.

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

> Hầu hết các ứng dụng không bao giờ gọi trực tiếp `createPrismTheme` — `<PrismProvider>` sẽ tự động tạo theme từ settings store cho bạn. Chỉ dùng đến hàm factory khi bạn cần một theme bên ngoài React (SSR, Storybook, kiểm thử).

## Bảng màu (Palette) {#palette}

`createPrismTheme` không nhận một đối tượng `palette` thô của MUI. Thay vào đó, bạn chọn một `preset` và (tùy chọn) một `primaryColor`, và Prism sẽ tự động tạo toàn bộ bảng màu — bao gồm các bảng màu sáng/tối và các biến thể kênh màu — cho bạn. `theme.palette` thu được là một palette MUI tiêu chuẩn:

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

Để đặt màu thương hiệu, hãy truyền `primaryColor: '#7c4dff'` — Prism sẽ suy ra các sắc thái sáng/tối và màu chữ tương phản. Để tùy biến sâu hơn, hãy truyền các tùy chọn MUI thô thông qua tùy chọn `overrides` (`createPrismTheme({ overrides: { palette: { … } } })`).

### Token màu ngữ nghĩa {#semantic-colour-tokens}

Tránh dùng mã hex trong mã ứng dụng — hãy dùng các token của theme:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Điều này giúp chế độ tối tự động hoạt động và cho phép bạn đổi giao diện mà không cần chạm vào mã component.

### Bề mặt trạng thái dễ đọc {#readable-status-surfaces}

Alert tiêu chuẩn và dạng soft, chip dạng soft và label dạng soft dùng chung một chính sách độ tương phản. Prism so sánh các tông màu ngữ nghĩa với lớp nền mờ của chúng khi được kết hợp trên `background.paper`, chọn một tông màu có độ tương phản ít nhất 4.5:1 khi khả dụng. Cơ chế này giữ nguyên token màu và xuất ra quy tắc cho cả hai chế độ màu, nhờ đó các tiền tố biến CSS tùy chỉnh và việc chuyển đổi sáng/tối trực tiếp vẫn tiếp tục hoạt động. Điều này cũng áp dụng cho `Alert` và `Chip` của MUI được sử dụng trực tiếp bên dưới `PrismProvider` hoặc `createPrismTheme`.

Các bảng màu tùy chỉnh có thể sử dụng vai trò tông màu thông thường của MUI hoặc thang màu tối đảo ngược của Prism. Khi không có tông màu nào được cung cấp đạt đủ độ dễ đọc, hoặc một màu chỉ có thể được trình duyệt phân giải, Prism sẽ dùng `text.primary`. Các label đảo ngược sử dụng bề mặt màu trắng và màu chữ xám dự phòng của theme. Các màu do trình duyệt phân giải, nền phần tử cha tùy chỉnh và các ghi đè `sx` của ứng dụng vẫn cần được kiểm tra độ tương phản trên UI cuối cùng; phép tính giả định có một `background.paper` không trong suốt nằm bên dưới lớp nền mờ.

Thuộc tính `color` của alert sẽ ghi đè giao diện của nó; `severity` vẫn quyết định ý nghĩa và biểu tượng. Ví dụ, `<Alert severity="warning" color="error">` sử dụng bảng màu lỗi cùng với biểu tượng cảnh báo. Hãy sử dụng cả văn bản lẫn màu sắc để giải thích trạng thái.

## Kiểu chữ (Typography) {#typography}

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

## Khoảng cách (Spacing) {#spacing}

`spacing: 8` có nghĩa là `theme.spacing(N) === 8 × N` pixel. Cách viết tắt trong `sx` diễn giải các số theo đơn vị khoảng cách:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Quy ước: hãy dùng đơn vị khoảng cách (`p: 2`) thay vì giá trị pixel (`p: '16px'`) — giúp nhịp điệu bố cục nhất quán và dễ điều chỉnh.

## Hình dạng & đổ bóng {#shape--shadows}

Đặt bán kính bo góc cơ bản thông qua tùy chọn `borderRadius` (số pixel) — `createPrismTheme({ borderRadius: 8 })`. Giá trị này xuất hiện dưới dạng `theme.shape.borderRadius` trên theme MUI thu được. Các hiệu ứng đổ bóng được tạo tự động cho bạn:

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

Sử dụng `<Paper elevation={N}>` cho `shadows`; `boxShadow: 'customShadows.z4'` qua `sx` cho các biến thể tùy chỉnh.

## Chế độ tối (Dark mode) {#dark-mode}

Prism biên dịch cả hai bảng màu của MUI. Một component sử dụng biến CSS cho màu sắc và `theme.applyStyles('dark', styles)` cho các quy tắc riêng theo bảng màu; nó không nên chọn kiểu hiển thị dựa vào `theme.palette.mode`.

`PrismProvider` hỗ trợ ba mô hình sở hữu trạng thái rõ ràng:

| Bên sở hữu | Cấu hình provider | Cập nhật tùy chọn |
| --- | --- | --- |
| Cài đặt ứng dụng | Không có prop chế độ nào | `usePrismContext().setMode()` hoặc settings store |
| Component cha | `mode` và `onModeChange` | Component cha cập nhật prop được kiểm soát |
| Tùy chọn trang web | `modeStorageKey` và tùy chọn `defaultMode` | `usePrismContext().setMode()`; MUI gốc lưu trữ và đồng bộ hóa giá trị |

Không kết hợp `mode` với `modeStorageKey`. Lựa chọn được kiểm soát không bao giờ ghi vào settings store toàn cục của Prism. Tùy chọn có giá trị là `light`, `dark` hoặc `system`; `theme.palette.mode` là bảng màu đã được phân giải. `toggleMode()` chọn bảng màu đã phân giải đối lập, trong khi `setMode('system')` khôi phục việc theo dõi theo hệ điều hành.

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

`PrismProvider` chấp nhận prop `appearance` cho các biểu mẫu nơi người dùng muốn xem trước thay đổi về màu sắc, độ tương phản, preset hoặc cỡ chữ trước khi chọn **Save**. Hãy giữ bản nháp trong biểu mẫu. Chỉ truyền các trường đang được xem trước, và truyền `mode` riêng khi xem trước chế độ sáng hoặc tối. **Cancel** xóa bản nháp và khôi phục giao diện đã lưu. Tải lại trang cũng hủy bỏ bản nháp.

Để lưu tùy chọn từ xa, hãy đợi máy chủ chấp nhận bản nháp, sau đó áp dụng các giá trị đã xác nhận bằng `useSettingsStore.getState().updateSettings(values)`. Nếu lưu thất bại, hãy giữ lại bản nháp để thử lại. [Triển khai Provider](https://github.com/omnitron-dev/omni/blob/v0.4.40/packages/prism/src/core/provider.tsx)

### Ngăn nháy giao diện sai khi tải (SSR) {#flash-of-wrong-theme-prevention-ssr}

Sử dụng cùng một cấu hình `PrismProvider` (`modeStorageKey` và `defaultMode`) trong layout phía máy chủ và cây component phía máy khách, đồng thời render `PrismThemeScript` trước nội dung hiển thị. Thành phần này sử dụng `InitColorSchemeScript` của MUI và bộ chọn thực tế của provider; không thêm đoạn bootstrap trang web, trình lắng nghe storage hay bảng màu CSS riêng lẻ nào khác.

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

Cả hai bảng màu đều có mặt trong HTML tĩnh. Đoạn script khởi tạo nhỏ sẽ chọn tùy chọn đã lưu trước khi React tải. Giá trị mặc định `system` tường minh cũng phát sinh một quy tắc dự phòng bằng CSS media cho trình đọc không có JavaScript hoặc quyền truy cập bộ nhớ lưu trữ. Các tùy chọn light/dark tường minh và chế độ ép buộc sẽ được ưu tiên. Script chấp nhận một `nonce` của CSP; khi được render bên ngoài provider, hãy truyền `attribute` tương ứng.

Trong một trình render có khả năng thu thập kiểu như Lumen, Prism cũng cung cấp một quy tắc nền (canvas) có độ ưu tiên thấp cho bộ chọn class hoặc thuộc tính dữ liệu tiêu chuẩn. Với màu nền bảng màu dạng giá trị trực tiếp, trình duyệt có thể tô chế độ đã lưu trước khi CSS bên ngoài tải tới. Màu nền được biểu diễn dưới dạng biến CSS vẫn cần định nghĩa của nó. Hãy cho phép cùng một nonce trong cả chính sách script và style. Kiểu dáng riêng của trang web vẫn có độ ưu tiên cao hơn.

Để xác minh lần tô màu đầu tiên (first paint), hãy chọn Dark trên hệ thống đang dùng Light, làm trễ CSS bên ngoài và tải lại trang. Kiểm tra màu nền tài liệu trước khi module client đầu tiên chạy. Lặp lại với tùy chọn đảo ngược và khi chọn System.

Đối với bảng màu của ứng dụng, hãy truyền `themeOverrides={({ mode }) => ({ palette: ... })}`. Factory sẽ đánh giá hàm callback đó cho **cả hai** chế độ cụ thể, không bao giờ là `system`. Hãy giữ các định nghĩa kiểu chữ và component dùng chung độc lập với `mode` của callback đó. Các kiểu của component sử dụng `theme.vars` và `theme.applyStyles()` để markup ban đầu giữa server và client luôn ổn định.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Bộ thiết lập sẵn (Presets) {#presets}

Các bảng màu được tinh chỉnh sẵn cho những phong cách thẩm mỹ phổ biến. Chọn một bộ theo tên thông qua tùy chọn `preset`:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Các preset khả dụng (`PRESET_NAMES`): `default-light`, `default-dark`, `luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`, `minimal`. Mỗi preset đều cung cấp cặp bảng màu sáng và tối. Bản sắc thị giác của nó không thay thế chế độ đã chọn. Chọn một preset, sau đó xếp chồng `primaryColor`, `borderRadius` và `density` lên trên.

## Mật độ (Density) {#density}

Ba mức mật độ điều chỉnh khoảng cách + kiểu chữ + kích thước điều khiển:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Bảng, danh sách, biểu mẫu, hộp thoại tự động phản hồi theo. Hữu ích cho các giao diện quản trị giàu thông tin.

## Mixins {#mixins}

Các hàm hỗ trợ tạo kiểu tái sử dụng được (hầu hết là hàm trả về một `CSSObject` để bạn trải vào `sx`):

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

Các mixin tích hợp sẵn (các khóa trên đối tượng `mixins`):

| Mixin | Tác dụng |
| ----- | ------ |
| `textGradient(direction, ...colors)` | Tô màu chuyển sắc cho chữ |
| `bgGradient({ direction, colors, ... })` | Nền chuyển sắc tuyến tính |
| `bgBlur({ blur, color })` | Làm mờ nền phía sau (backdrop blur) |
| `borderGradient({ color, borderWidth, borderRadius })` | Viền chuyển sắc |
| `maxLine({ lines, lineHeight })` | Cắt bớt văn bản nhiều dòng kèm dấu ba chấm |
| `scrollbarStyles(theme, { autoHide: true })` | Thanh cuộn gốc theo theme; hiện khi di chuột/focus trên thiết bị trỏ chính xác |
| `hideScrollX` / `hideScrollY` | Vùng chứa ẩn thanh cuộn (dạng đối tượng) |

(Các hàm hỗ trợ thanh cuộn/dấu ba chấm độc lập cũng được xuất theo tên: `customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`, `multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

## Ghi đè theme cho component {#components-theme-overrides}

Truyền các ghi đè component MUI thô thông qua tùy chọn `overrides`:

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

Hữu ích để thực thi các quy ước xuyên suốt dự án (ví dụ: "tất cả các nút đều ở dạng contained, không viết hoa toàn bộ").

## Xuất biến CSS {#css-variables-export}

Đối với các component và CSS xung quanh một Prism provider, hãy sử dụng các biến do MUI phát sinh, chẳng hạn như `var(--prism-palette-primary-main)`. Chúng tuân theo bảng màu đang hoạt động và tiền tố đã cấu hình mà không cần thêm trình tạo theme nào khác.

`generateCssVariables(theme, config)` ánh xạ một bảng màu đã phân giải duy nhất thành một từ điển biến riêng biệt cho các thành phần tiêu thụ không dùng MUI:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

Kết quả là một đối tượng, không phải chuỗi stylesheet. Trong trình duyệt, API này cũng cài đặt phép ánh xạ đó vào tài liệu. Nó không cung cấp cặp chế độ SSR hay thay thế `PrismThemeScript`; không chạy nó như một bên sở hữu chế độ thứ hai bên cạnh provider.

## Các mẫu cần tránh (Anti-patterns) {#anti-patterns}

- **Mã màu hex viết cứng trong component.** Hãy dùng `theme.palette.X` / `sx={{ color: 'primary.main' }}` để chế độ tối + chuyển đổi theme hoạt động bình thường.
- **`px` ở khắp mọi nơi.** Hãy dùng đơn vị khoảng cách; dùng đơn vị tương đối `rem` cho kiểu chữ.
- **Nhiều `<ThemeProvider>` trong cùng cây component.** Gây nhầm lẫn kế thừa, trùng lặp các snackbar host.
- **Dùng `styled()` riêng lẻ cho mỗi component chỉ để gán màu dùng một lần.** Ưu tiên `sx` cho các trường hợp đơn lẻ; dùng `styled()` cho các mẫu lặp đi lặp lại.
- **Nhiều bên cạnh tranh quyền sở hữu chế độ.** Hãy chọn settings store, component cha được kiểm soát hoặc cơ chế lưu trữ gốc của trang web; không thêm các trình lắng nghe storage/media riêng cho từng trang.
- **Bộ chọn anh em `:not(:first-of-type)` / `:nth-of-type` trong `styleOverrides`.** MUI v9 đã loại bỏ mẫu `of-type` cũ để chuyển sang các class vị trí tường minh (`firstButton` / `middleButton` / `lastButton` trên `ToggleButtonGroup`, các thẻ tương tự trên những component nhóm khác). Dạng `of-type` sẽ âm thầm sai lệch ngay khi người dùng thêm các phần tử bọc hoặc fragment; bộ chọn vị trí con (`:first-child` / `:last-child` / `:nth-child`) là lựa chọn thay thế đa dụng khi không có class vị trí.
- **Các lớp bọc `forwardRef` trong mã component.** React 19 tự động luồng `ref` qua props — hãy khai báo `ref?: Ref<HTMLElement>` trên interface props và sử dụng trực tiếp. Không cần `forwardRef`, không cần gán `displayName` theo sau.

## Nhận diện Omnitron dùng chung — `@omnitron-dev/prism/identity` {#omnitron-identity}

Cả Omnitron Console và trang tài liệu này đều chia sẻ các token bảng màu, phần ghi đè theme MUI và biểu trưng vector thương hiệu thông qua `@omnitron-dev/prism/identity`:

```tsx
import { PrismProvider } from '@omnitron-dev/prism/core';
import {
  omnitronTheme,
  OmnitronBrand,
  OmnitronMark,
  OmnitronSplash,
  omnitronTokens,
  omnitronCssVariables,
} from '@omnitron-dev/prism/identity';
import type { ReactNode } from 'react';

export function BrandedShell({ children }: { children: ReactNode }) {
  return (
    <PrismProvider themeOverrides={omnitronTheme}>
      <OmnitronBrand size={28} />
      <OmnitronMark size={24} state="loading" label="Syncing" />
      {children}
    </PrismProvider>
  );
}
```

| Thành phần xuất (Export) | Mục đích |
| --- | --- |
| `omnitronTheme({ mode })` | Hàm callback cho `PrismProvider.themeOverrides` trả về cặp ghi đè MUI sáng/tối và các biến CSS `--omni-*` |
| `omnitronTokens` / `omnitronCssVariables(mode)` | Các token màu sắc, phông chữ, bán kính thô và bản đồ biến CSS (`OmnitronColorMode`: `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | Biểu trưng SVG hỗ trợ truy cập với `state: 'idle' \| 'loading' \| 'success' \| 'error'` (tạm dừng hoạt ảnh khi ngoài màn hình hoặc khi bật `prefers-reduced-motion`) và cụm khóa thương hiệu đi kèm |
| `OmnitronSplash` | Màn hình chờ tải toàn bề mặt được xây dựng xoay quanh `OmnitronMark` |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Hình học đường dẫn SVG thô và mã SVG tĩnh cho favicon hoặc vỏ SSR |

## Họ biểu tượng ứng dụng {#application-icon-families}

`PrismIconProvider` từ `@omnitron-dev/prism/icons` cung cấp một bộ biểu tượng
ngữ nghĩa cho các bố cục, trình soạn thảo, đồ thị và các slot MUI, bao gồm cả
portal. Prop `icons` của nó chấp nhận một `PrismIconSet` bán phần; các slot bị
thiếu sẽ giữ lại biểu tượng từ provider cha hoặc biểu tượng đi kèm sẵn. Sử dụng
`Record<PrismIconName, PrismIconComponent>` để đảm bảo bao phủ mọi slot tại
thời điểm biên dịch, và `prismIconNames` để liệt kê chúng. Các component được
cung cấp chấp nhận `SvgIconProps`, chuyển tiếp ref SVG và giữ nguyên ngữ nghĩa
trợ năng của MUI.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

Ứng dụng tự cung cấp và cấp phép cho bộ đồ họa của mình. Provider không tìm nạp
biểu tượng hay thay thế DOM đã render. Các slot MUI ở cấp component và các prop
biểu tượng tường minh sẽ được ưu tiên; các provider lồng nhau sẽ kế thừa bộ biểu
tượng bên ngoài.

## Xem thêm {#see-also}

- [Danh mục component](./components.md) — các component được tạo theme thông qua các token này
- [Bố cục](./layouts.md) — `<DashboardLayout>` đọc cấu hình mật độ
- [Danh mục hook](./hooks-catalog.md) — `useSettingsStore`, các hook nhận biết theme
- [Tài liệu tạo theme MUI v9](https://mui.com/material-ui/customization/theming/) — nền tảng bên dưới
