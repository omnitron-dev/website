---
sidebar_position: 7
id: "vi/frontend/prism/theme"
slug: "/vi/docs/frontend/prism/theme"
title: "Chủ đề giao diện"
description: "Bảng màu, kiểu chữ, đổ bóng, chế độ tối và bộ cài đặt sẵn."
locale: "vi"
canonicalId: "frontend/prism/theme"
canonicalSha256: "76ed7e63ad37d4d6"
---

# Chủ đề giao diện {#theme}

Theme của Prism là theme của MUI v9 cộng thêm các phần mở rộng (đổ bóng tùy chỉnh, token mật độ, bộ cài đặt sẵn theo thương hiệu, ghi đè màu chính tại runtime). Hàm factory là `createPrismTheme` — hàm này xây dựng một MUI theme hoàn chỉnh từ một tập nhỏ các tùy chọn cấp cao.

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

> Hầu hết các ứng dụng không bao giờ gọi trực tiếp `createPrismTheme` — `<PrismProvider>`
> sẽ tự động xây dựng theme từ settings store cho bạn. Chỉ dùng đến hàm factory
> khi bạn cần một theme bên ngoài React (SSR, Storybook, kiểm thử). Để tránh
> phải đóng gói toàn bộ catalog `@mui/material/locale`, hãy truyền một đối tượng
> `Localization` cụ thể của MUI qua `<PrismProvider muiLocale={enUS}>` (được hỗ trợ trên
> cả `@omnitron-dev/prism/core` lẫn `/core/ltr`, mặc định là `enUS`) hoặc gọi
> `createPrismThemeWithLocale(locale, options)` từ `@omnitron-dev/prism/theme`
> (dạng chuỗi `createPrismTheme({ locale })` vẫn giữ lại toàn bộ registry ngôn ngữ).

## Bảng màu {#palette}

`createPrismTheme` không nhận một đối tượng `palette` thô của MUI. Thay vào đó, bạn chọn một `preset` và (tùy chọn) một `primaryColor`, và Prism sẽ xây dựng toàn bộ bảng màu — bao gồm các bảng màu sáng/tối và các biến thể kênh màu — cho bạn. `theme.palette` thu được là một MUI palette tiêu chuẩn:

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

Để đặt màu thương hiệu, hãy truyền `primaryColor: '#7c4dff'` — Prism sẽ suy xuất các sắc độ sáng/tối và màu chữ tương phản. Để tùy chỉnh sâu hơn, hãy truyền các tùy chọn MUI thô thông qua tùy chọn `overrides` (`createPrismTheme({ overrides: { palette: { … } } })`).

### Token màu ngữ nghĩa {#semantic-colour-tokens}

Tránh dùng mã hex trong mã nguồn ứng dụng — hãy sử dụng token của theme:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Điều này giúp chế độ tối hoạt động tự động và cho phép bạn đổi giao diện mà không cần chạm vào mã component.

### Bề mặt trạng thái dễ đọc {#readable-status-surfaces}

Các alert chuẩn và dạng soft, soft chip và soft label dùng chung một chính sách độ tương phản. Prism so sánh các tông màu ngữ nghĩa với lớp nền bán trong suốt được kết hợp trên `background.paper`, chọn một tông có độ tương phản ít nhất 4.5:1 khi khả dụng. Cơ chế này bảo toàn token màu và xuất ra quy tắc cho cả hai chế độ sáng/tối, vì vậy các tiền tố biến CSS tùy chỉnh và việc chuyển đổi sáng/tối trực tiếp vẫn tiếp tục hoạt động. Điều này cũng áp dụng cho `Alert` và `Chip` của MUI khi dùng trực tiếp bên dưới `PrismProvider` hoặc `createPrismTheme`.

Các bảng màu tùy chỉnh có thể sử dụng vai trò tông màu MUI thông thường hoặc thang màu tối đảo ngược của Prism. Khi không có tông màu nào được cung cấp đạt độ dễ đọc, hoặc một màu chỉ có thể được phân giải bởi trình duyệt, Prism sẽ dùng `text.primary`. Các nhãn đảo ngược sử dụng bề mặt trắng và màu chữ xám dự phòng của theme. Các màu được trình duyệt phân giải, nền phần tử cha tùy chỉnh và các ghi đè `sx` của ứng dụng vẫn cần được kiểm tra độ tương phản trên giao diện cuối cùng; phép tính giả định có một lớp `background.paper` đục nằm bên dưới lớp nền bán trong suốt.

Thuộc tính `color` của một alert sẽ ghi đè giao diện hiển thị của nó; `severity` vẫn chọn ý nghĩa và biểu tượng tương ứng. Ví dụ, `<Alert severity="warning" color="error">` sử dụng bảng màu lỗi cùng với biểu tượng cảnh báo. Hãy kết hợp cả văn bản lẫn màu sắc để giải thích trạng thái.

## Kiểu chữ {#typography}

Prism định nghĩa ba họ phông chữ (`typography.fontFamily` trong `@omnitron-dev/prism/theme`). `createPrismTheme` giữ nguyên `typography.fontSize` mặc định của MUI (`14`); việc co giãn `rem` gốc tại runtime (`12–20` px, mặc định `16`) do `useSettingsStore` quản lý và được `PrismProvider` áp dụng lên `<html>`:

- **`primary`** (nội dung & UI): `'"Nunito Sans Variable", "Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`secondary`** (tiêu đề `h1`–`h6`): `'"Exo 2", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`mono`** (mã nguồn & dữ liệu dạng bảng): `'"JetBrains Mono", "Fira Code", Consolas, Monaco, monospace'`

```typescript
// Key variant defaults from packages/prism/src/theme/typography.ts:
// (MUI's default fontSize: 14 / htmlFontSize: 16 are not overridden here;
//  root 12–20 px scaling is driven by PrismProvider + useSettingsStore.)
// h1: { fontSize: '3rem',    fontWeight: 700, lineHeight: 1.25, letterSpacing: '-0.025em' }
// h2: { fontSize: '2.25rem', fontWeight: 700, lineHeight: 1.25 }
// subtitle1: { fontSize: '1rem',     fontWeight: 500, lineHeight: 1.5 }
// subtitle2: { fontSize: '0.875rem', fontWeight: 500, lineHeight: 1.5 }
// body1:     { fontSize: '1rem',     fontWeight: 400, lineHeight: 1.625 }
// body2:     { fontSize: '0.875rem', fontWeight: 400, lineHeight: 1.625 }
// caption:   { fontSize: '0.75rem',  fontWeight: 400, lineHeight: 1.5 }
// overline:  { fontSize: '0.75rem',  fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase' }
// button:    { fontWeight: 600, textTransform: 'none' }
```

Áp dụng thông qua `<Typography>` hoặc `sx`:

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## Khoảng cách {#spacing}

`spacing: 8` có nghĩa là `theme.spacing(N) === 8 × N` pixel. Cú pháp viết tắt trong `sx` diễn giải các con số theo đơn vị khoảng cách:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Quy ước: sử dụng đơn vị khoảng cách (`p: 2`) thay vì giá trị pixel (`p: '16px'`) — giúp duy trì nhịp điệu bố cục nhất quán và dễ tinh chỉnh.

## Hình dạng & đổ bóng {#shape--shadows}

Đặt bán kính bo góc cơ bản qua tùy chọn `borderRadius` (một số tính bằng px) — `createPrismTheme({ borderRadius: 8 })`. Giá trị này xuất hiện dưới dạng `theme.shape.borderRadius` trên MUI theme kết quả. Đổ bóng sử dụng bộ `shadows` 25 bước tiêu chuẩn của MUI được tạo bởi `createShadows(primaryColor?, opacityMultiplier?)` (cộng thêm `darkShadow` cho các bề mặt tối; `PrismTheme` **không** đính kèm đối tượng `customShadows`):

```typescript
// shadows[0..24] generated by createShadows():
// shadows[0] = 'none'
// shadows[1] = '0px 1px 2px 0px rgba(0, 0, 0, 0.05)'
// shadows[2] = '0px 1px 3px 0px rgba(0, 0, 0, 0.1), 0px 1px 2px -1px rgba(0, 0, 0, 0.1)'
```

Sử dụng `<Paper elevation={N}>` hoặc `sx={{ boxShadow: 2 }}` để chọn một bước từ `theme.shadows`. `@omnitron-dev/prism/theme` cũng export các hàm trợ giúp về màu sắc và mixin bao gồm `generateColorScale`, `invertColorScale`, `getContrastRatio`, `getContrastText`, `lighten`, `darken`, `mix`, `hexToRgbChannel`, `cssVarRgba`, `PRESET_INHERENT_MODE`, `PRESET_DISPLAY_NAMES`, `getPresetDisplayName`, và `syntaxHighlightStyles`.

## Chế độ tối {#dark-mode}

Prism biên dịch cả hai color scheme của MUI. Một component sử dụng biến CSS cho màu sắc và `theme.applyStyles('dark', styles)` cho các quy tắc riêng theo scheme; component không nên dựa vào `theme.palette.mode` để chọn kiểu hiển thị.

`PrismProvider` hỗ trợ ba mô hình sở hữu trạng thái rõ ràng:

| Bên sở hữu | Cấu hình Provider | Cập nhật tùy chọn |
| --- | --- | --- |
| Cài đặt ứng dụng | Không truyền prop mode | `usePrismContext().setMode()` hoặc settings store |
| Component cha | `mode` và `onModeChange` | Component cha cập nhật prop được kiểm soát |
| Tùy chọn trang web | `modeStorageKey` và tùy chọn `defaultMode` | `usePrismContext().setMode()`; MUI gốc tự động lưu trữ và đồng bộ hóa |

Không kết hợp `mode` với `modeStorageKey`. Việc lựa chọn ở chế độ controlled không bao giờ ghi vào settings store toàn cục của Prism. Tùy chọn là `light`, `dark` hoặc `system`; `theme.palette.mode` là bảng màu đã phân giải. `toggleMode()` chọn bảng màu đã phân giải đối lập, trong khi `setMode('system')` khôi phục việc theo dõi theo hệ điều hành.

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

`PrismProvider` chấp nhận prop `appearance` cho các biểu mẫu nơi người dùng muốn xem trước thay đổi về màu sắc, độ tương phản, preset hoặc cỡ chữ trước khi chọn **Lưu**. Giữ bản nháp trong biểu mẫu. Chỉ truyền những trường đang được xem trước, và truyền riêng `mode` khi xem trước chế độ sáng hoặc tối. **Hủy** sẽ xóa bản nháp và khôi phục giao diện đã lưu. Tải lại trang cũng sẽ hủy bỏ bản nháp.

Để lưu tùy chọn từ xa, hãy đợi máy chủ chấp nhận bản nháp, sau đó áp dụng các giá trị đã xác nhận bằng `useSettingsStore.getState().updateSettings(values)`. Nếu việc lưu thất bại, hãy giữ nguyên bản nháp để thử lại. [Triển khai Provider](https://github.com/omnitron-dev/omni/blob/v0.4.51/packages/prism/src/core/provider-root.tsx)

### Provider cố định LTR không kèm gói RTL (`@omnitron-dev/prism/core/ltr`) {#fixed-ltr-provider}

Các ứng dụng viết từ trái sang phải (LTR) không cần chuyển đổi RTL tại runtime có thể import `PrismProvider`, `PrismThemeScript`, `PrismThemeScriptContext`, `createPrismSsrThemeScope`, `PrismContext` và `usePrismContext` từ `@omnitron-dev/prism/core/ltr` thay vì `@omnitron-dev/prism/core`. Điểm vào LTR dùng chung Emotion cache, bảng màu, baseline và bản địa hóa giống hệt nhau mà không import `stylis-plugin-rtl`:

- `features.rtl` bị ép thành `false` và `theme.direction` giữ nguyên là `'ltr'`.
- `defaultSettings.direction` bị bỏ qua và `setDirection()` trở thành hàm không thao tác (no-op), giữ nguyên mọi tùy chọn RTL đã lưu trước đó trong storage thay vì ghi đè lên nó.
- Import `@omnitron-dev/prism/core/ltr` một cách nhất quán trên cả entry phía server và client; việc import entry `@omnitron-dev/prism/core` đầy đủ ở bất kỳ đâu trong cùng một bundle sẽ kéo `stylis-plugin-rtl` quay trở lại.

### Ngăn chớp giao diện sai theme (SSR) {#flash-of-wrong-theme-prevention-ssr}

Sử dụng cùng một cấu hình `PrismProvider` (`modeStorageKey` và `defaultMode`) trong layout phía server và cây component phía client, đồng thời render `PrismThemeScript` trước nội dung hiển thị. Thành phần này sử dụng `InitColorSchemeScript` của MUI và bộ chọn thực tế của provider; không thêm đoạn bootstrap trang web, trình lắng nghe storage hay bảng màu CSS riêng lẻ nào khác.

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

Cả hai bảng màu đều có sẵn trong HTML tĩnh. Đoạn script khởi tạo nhỏ sẽ chọn tùy chọn đã lưu trước khi React tải xong. Giá trị mặc định `system` tường minh cũng xuất ra một quy tắc CSS media dự phòng cho trình đọc không có JavaScript hoặc không có quyền truy cập storage. Các tùy chọn sáng/tối tường minh và chế độ bị ép buộc được ưu tiên cao hơn. Script chấp nhận `nonce` của CSP; khi render bên ngoài provider, hãy truyền `attribute` tương ứng.

Trong một renderer có khả năng thu thập style như Lumen, Prism cũng cung cấp một quy tắc canvas có độ ưu tiên thấp cho bộ chọn class hoặc thuộc tính dữ liệu tiêu chuẩn. Với màu nền bảng màu dạng giá trị trực tiếp, trình duyệt có thể vẽ chế độ đã lưu trước khi CSS bên ngoài kịp tải về. Một màu nền được biểu diễn dưới dạng biến CSS vẫn cần định nghĩa của nó. Hãy cho phép cùng một nonce trong cả chính sách script và style. Các style riêng của trang web vẫn được ưu tiên cao hơn.

Để xác minh lần vẽ đầu tiên (first paint), hãy chọn Dark trên một hệ thống đang dùng Light, làm trễ CSS bên ngoài và tải lại trang. Kiểm tra màu nền tài liệu trước khi module client đầu tiên chạy. Lặp lại với tùy chọn đảo ngược và với chế độ System được chọn.

Đối với bảng màu của ứng dụng, hãy truyền `themeOverrides={({ mode }) => ({ palette: ... })}`. Hàm factory đánh giá callback đó cho **cả hai** chế độ cụ thể, không bao giờ là `system`. Hãy giữ các định nghĩa kiểu chữ và component dùng chung độc lập với `mode` của callback đó. Style của component sử dụng `theme.vars` và `theme.applyStyles()` để markup ban đầu trên server và client luôn nhất quán.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Bộ cài đặt sẵn {#presets}

Các bảng màu đã được tinh chỉnh sẵn cho những phong cách thẩm mỹ phổ biến. Chọn một bộ theo tên thông qua tùy chọn `preset`:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Các preset khả dụng (`PRESET_NAMES`): `default-light`, `default-dark`, `luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`, `minimal`. Mỗi preset cung cấp cặp bảng màu sáng và tối đi kèm nhau. Bản sắc trực quan của nó không thay thế chế độ màu đã chọn. Hãy chọn một preset, sau đó xếp chồng thêm `primaryColor`, `borderRadius` và `density` lên trên.

## Mật độ hiển thị {#density}

Ba mức mật độ sẽ điều chỉnh đồng thời khoảng cách + kiểu chữ + kích thước điều khiển:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Bảng, danh sách, biểu mẫu, hộp thoại tự động phản hồi theo. Hữu ích cho các giao diện quản trị có mật độ thông tin cao.

## Mixins {#mixins}

Các hàm trợ giúp style có thể tái sử dụng (hầu hết là các hàm trả về một `CSSObject` để bạn trải vào `sx`):

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

Các mixin tích hợp sẵn (các khóa trên đối tượng `mixins`):

| Mixin | Hiệu ứng |
| ----- | -------- |
| `textGradient(direction, ...colors)` | Tô màu chuyển sắc cho chữ |
| `bgGradient({ direction, colors, ... })` | Nền chuyển sắc tuyến tính |
| `bgBlur({ blur, color })` | Làm mờ nền phía sau |
| `borderGradient({ color, borderWidth, borderRadius })` | Viền chuyển sắc |
| `maxLine({ lines, lineHeight })` | Cắt bớt văn bản nhiều dòng kèm dấu ba chấm |
| `scrollbarStyles(theme, { autoHide: true })` | Thanh cuộn gốc theo theme; hiện khi di chuột/focus trên thiết bị trỏ chính xác |
| `hideScrollX` / `hideScrollY` | Vùng chứa ẩn thanh cuộn (dạng đối tượng) |

(Các hàm trợ giúp thanh cuộn/cắt bớt văn bản độc lập cũng được export theo tên: `customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`, `multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

Đối với các điều khiển nhỏ gọn chứa biểu tượng, nơi đường viền focus bàn phím hình tròn cần ôm sát biểu tượng bên trong thay vì vùng bấm rộng, hãy trải `iconFocusRingProps(options?: IconFocusRingOptions)` từ `@omnitron-dev/prism/theme` (hoặc gốc gói) lên nút hoặc liên kết có thể focus và đánh dấu wrapper biểu tượng hình vuông bằng `data-prism-focus-icon` (hoặc một `iconSelector` tùy chỉnh):

```tsx
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import { iconFocusRingProps, type IconFocusRingOptions } from '@omnitron-dev/prism/theme';

const ringOptions: IconFocusRingOptions = { offset: 2 };

export function CompactIconAction({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <ButtonBase aria-label={label} onClick={onClick} {...iconFocusRingProps(ringOptions)}>
      <Box component="span" data-prism-focus-icon sx={{ display: 'inline-flex' }}>
        ★
      </Box>
    </ButtonBase>
  );
}
```

`iconFocusRingProps` trả về `{ sx, onPointerDownCapture, onKeyDownCapture, onBlurCapture }`. Hàm này dịch chuyển đường viền tròn `:focus-visible` / `.Mui-focusVisible` sang biểu tượng con khớp điều kiện thông qua `&:has(...)`, thích ứng với `Highlight` trong chế độ `forced-colors: active`, ẩn vòng focus khi con trỏ nhấp vào một điều khiển đang được focus bằng bàn phím, và dự phòng hợp lý khi `:has()` hoặc bộ chọn biểu tượng không tồn tại.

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

Hữu ích để thực thi các quy ước trên toàn dự án (ví dụ: "tất cả các nút đều ở dạng contained, không viết hoa toàn bộ").

## Xuất biến CSS {#css-variables-export}

Đối với các component và CSS xung quanh một Prism provider, hãy sử dụng các biến do MUI phát ra, chẳng hạn như `var(--prism-palette-primary-main)`. Chúng tự động tuân theo bảng màu (colour scheme) đang hoạt động và tiền tố đã cấu hình mà không cần một trình tạo theme nào khác.

`generateCssVariables(theme, config)` chiếu một bảng màu đã phân giải đơn lẻ thành một từ điển biến riêng biệt cho các consumer không dùng MUI:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

Kết quả trả về là một object, không phải chuỗi stylesheet. Trong trình duyệt, API này cũng cài đặt ánh xạ đó vào document. Nó không cung cấp cặp chế độ sáng/tối SSR hay thay thế `PrismThemeScript`; không chạy hàm này như một trình quản lý chế độ thứ hai bên cạnh provider.

## Các lỗi thiết kế cần tránh {#anti-patterns}

- **Hard-code mã màu hex trong component.** Hãy dùng `theme.palette.X` / `sx={{ color: 'primary.main' }}` để chế độ tối và chuyển đổi theme hoạt động đúng.
- **Dùng `px` ở khắp nơi.** Hãy dùng đơn vị spacing; dùng `rem` tương đối cho typography.
- **Nhiều `<ThemeProvider>` lồng nhau trong cây component.** Gây nhầm lẫn về kế thừa và trùng lặp quy tắc `CssBaseline`.
- **Dùng `styled()` cho từng component chỉ để đặt màu dùng một lần.** Ưu tiên `sx` cho các trường hợp dùng một lần; dùng `styled()` cho các mẫu lặp lại.
- **Nhiều trình quản lý chế độ (mode owner) tranh chấp nhau.** Hãy chọn settings store, component cha điều khiển (controlled parent), hoặc cơ chế lưu trữ tích hợp của website; không thêm listener cho storage/media riêng lẻ theo từng trang.
- **Các sibling selector `:not(:first-of-type)` / `:nth-of-type` trong `styleOverrides`.** MUI v9 đã loại bỏ mẫu of-type cũ để chuyển sang các class vị trí tường minh (`firstButton` / `middleButton` / `lastButton` trên `ToggleButtonGroup`, và các thẻ tương tự trên các component nhóm khác). Dạng of-type sẽ âm thầm sai lệch khi consumer thêm các phần tử bọc hoặc fragment; selector theo vị trí phần tử con (`:first-child` / `:last-child` / `:nth-child`) là lựa chọn thay thế tổng quát khi không có class vị trí.
- **Bọc `forwardRef` trong mã nguồn component.** React 19 tự động truyền `ref` qua props — hãy khai báo `ref?: Ref<HTMLElement>` trên interface props và sử dụng trực tiếp. Không cần `forwardRef`, không cần gán `displayName` sau đó.

## Nhận diện dùng chung của Omnitron — `@omnitron-dev/prism/identity` {#omnitron-identity}

Cả Omnitron Console và trang tài liệu này đều dùng chung các palette token, phần ghi đè theme MUI và biểu trưng thương hiệu vector thông qua `@omnitron-dev/prism/identity`:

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

| Export | Mục đích |
| --- | --- |
| `omnitronTheme({ mode })` | Callback `PrismProvider.themeOverrides` trả về cặp ghi đè MUI sáng/tối và các biến CSS `--omni-*` |
| `omnitronTokens` / `omnitronCssVariables(mode)` | Các token màu sắc, phông chữ, bo góc thô và bản đồ biến CSS (`OmnitronColorMode`: `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | Biểu trưng SVG hỗ trợ khả năng truy cập với `state: 'idle' \| 'loading' \| 'success' \| 'error'` (tạm dừng hoạt ảnh khi ra khỏi khung hình hoặc khi bật `prefers-reduced-motion`) và cụm khóa thương hiệu đi kèm |
| `OmnitronSplash` | Màn hình chờ tải toàn bề mặt được xây dựng xoay quanh `OmnitronMark` |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Hình học đường dẫn SVG thô và mã SVG tĩnh dùng cho favicon hoặc SSR shell |

## Các primitive UI chọn lọc — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui` là điểm truy cập MUI v9 gọn nhẹ của Prism (118 export) dành cho các consumer muốn sử dụng các primitive đã được áp dụng theme mà không phải kéo theo các bundle component nặng: gói này export `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `selectPrismIcons`, `multilineChipSx` (helper hỗ trợ ngắt dòng tùy chọn cho nhãn chip dài không có khoảng trắng trong khi giữ các nút điều khiển icon/avatar/xóa không bị co lại và `minHeight` thích ứng theo mật độ; hãy giữ phần tử cha có `minWidth: 0`), `Scrollbar`, các bề mặt/ô nhập liệu cốt lõi của MUI (`Box`, `Stack`, `Paper`, `Button`, `IconButton`, `Typography`, `Dialog`, `Menu`, `Tooltip`, `Select`, `TextField`, …), và các ô nhập ngày/giờ bản địa hóa (`PrismDatePicker`, `PrismTimePicker`, `PrismDateTimePicker`, `datePickerEnUS`, `datePickerRuRU`).

`Select` và `TextField` (với `select`) được export từ `@omnitron-dev/prism/ui` bọc các primitive của MUI sao cho việc mở lại menu thả xuống ngay sau khi đóng sẽ đặt lại roving focus về tùy chọn đang được chọn mà không cần remount trường nhập liệu. Cả hai wrapper đều bảo toàn `native`, `slots.select` tùy chỉnh, `MenuProps.slots.list` và các ghi đè cấp theme `MuiTextField.defaultProps.slots.select` / `MuiMenu.defaultProps.slots.list`.

Các ghi đè theme cho `Button`, `Chip` và `TextField` co giãn theo đơn vị `pxToRem` / `rem` — bao gồm cỡ chữ của nút, kích thước icon, hình dạng `circle`/`square`, chiều cao chip (`minHeight: 'calc(1lh + 2px)'` trên root, nhãn MUI có thể co giãn mà không có các ghi đè thu nhỏ `.MuiChip-labelSmall`/`Medium` dùng `px` cố định), hộp dòng nhập liệu, padding, lề nhãn và phép biến đổi phần khuyết nhãn outlined khi thu gọn — nhờ đó các nhãn và giá trị luôn dễ đọc và không bị cắt xén ở mức kích thước chữ trình duyệt 200% trên cả hai mật độ tiêu chuẩn và thu gọn.

## Bộ icon ứng dụng {#application-icon-families}

`PrismIconProvider` từ `@omnitron-dev/prism/icons` cung cấp bộ icon ngữ nghĩa cho các layout, trình soạn thảo, đồ thị và slot của MUI, bao gồm cả các portal (`@omnitron-dev/prism/icons` cũng export `createPrismIcon`, `DuotoneIcon`, `selectPrismIcons`, `ThemeModeIcon`, `ThemePickerIcon` [slot `themePicker` cho nút mở menu giao diện, tách biệt với các tùy chọn chế độ], `CameraIcon` [slot `camera`], và hơn 45 icon ngữ nghĩa đặt tên sẵn như `AddIcon`, `SearchIcon` và `PanelCollapseIcon`). Prop `icons` của nó nhận một `PrismIconSet` bán phần và phân giải các phần ghi đè một cách lười biếng (lazily) theo từng slot được render (xác thực React component, wrapper `forwardRef`, `memo` và `lazy` mà không gọi các loader trong quá trình SSR); các slot bị thiếu sẽ giữ lại icon từ provider cha hoặc icon mặc định đi kèm. Hãy sử dụng `selectPrismIcons(profile, names)` để chọn một tập con các slot icon đã xác thực nhằm đóng gói chọn lọc theo từng trang (ném ra `TypeError` với các slot không xác định hoặc component không hợp lệ), `Record<PrismIconName, PrismIconComponent>` để kiểm tra bao phủ đầy đủ mọi slot tại thời điểm biên dịch, và `prismIconNames` để liệt kê chúng. Các component được cung cấp cần nhận `SvgIconProps`, chuyển tiếp SVG ref và bảo toàn ngữ nghĩa khả năng truy cập của MUI.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

Ứng dụng tự cung cấp và cấp phép bản quyền cho bộ đồ họa của mình. Provider không tải icon qua mạng hay thay thế DOM đã render. Các slot MUI ở cấp component và các prop icon tường minh được ưu tiên cao hơn; các provider lồng nhau sẽ kế thừa bộ icon từ bên ngoài.

## Xem thêm {#see-also}

- [Danh mục component](./components.md) — các component được áp dụng theme thông qua các token này
- [Layouts](./layouts.md) — `<DashboardLayout>` đọc giá trị mật độ
- [Danh mục hook](./hooks-catalog.md) — `useSettingsStore`, các hook nhận biết theme
- [Tài liệu tạo theme MUI v9](https://mui.com/material-ui/customization/theming/) — nền tảng bên dưới
