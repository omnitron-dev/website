---
sidebar_position: 7
id: "vi/frontend/prism/theme"
slug: "/vi/docs/frontend/prism/theme"
title: "Chủ đề"
description: "Bảng màu, kiểu chữ, đổ bóng, chế độ tối và các bộ thiết lập sẵn."
locale: "vi"
canonicalId: "frontend/prism/theme"
canonicalSha256: "39a3d0925456a44a"
---

# Chủ đề {#theme}

Chủ đề (theme) của Prism là chủ đề của MUI v9 kèm các phần mở rộng (đổ bóng tùy chỉnh, token mật độ, bộ thiết lập sẵn thương hiệu, ghi đè màu chính tại runtime). Hàm factory là `createPrismTheme` — nó tạo một đối tượng theme MUI hoàn chỉnh từ một tập nhỏ các tùy chọn cấp cao.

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

> Phần lớn ứng dụng không bao giờ gọi `createPrismTheme` trực tiếp — `<PrismProvider>`
> sẽ tự xây dựng theme từ settings store cho bạn. Chỉ dùng hàm factory này
> khi bạn cần một theme bên ngoài React (SSR, Storybook, kiểm thử). Để tránh
> đóng gói toàn bộ danh mục `@mui/material/locale`, hãy truyền một đối tượng MUI
> `Localization` cụ thể qua `<PrismProvider muiLocale={enUS}>` (được hỗ trợ trên
> cả `@omnitron-dev/prism/core` và `/core/ltr`, mặc định là `enUS`) hoặc gọi
> `createPrismThemeWithLocale(locale, options)` từ `@omnitron-dev/prism/theme`
> (cách gọi theo chuỗi `createPrismTheme({ locale })` vẫn giữ nguyên toàn bộ registry ngôn ngữ).

## Bảng màu {#palette}

`createPrismTheme` không nhận một đối tượng `palette` thô của MUI. Thay vào đó, bạn
chọn một `preset` và (tùy chọn) một `primaryColor`, và Prism sẽ xây dựng toàn bộ
bảng màu — bao gồm các bảng màu sáng/tối và các biến thể kênh màu — cho bạn.
`theme.palette` thu được là một bảng màu MUI tiêu chuẩn:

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

Để đặt màu thương hiệu, hãy truyền `primaryColor: '#7c4dff'` — Prism tự suy ra
các sắc độ sáng/tối và màu chữ tương phản. Để tùy biến sâu hơn, hãy truyền
các tùy chọn MUI thô thông qua tùy chọn `overrides`
(`createPrismTheme({ overrides: { palette: { … } } })`).

### Token màu ngữ nghĩa {#semantic-colour-tokens}

Tránh dùng mã hex trực tiếp trong mã ứng dụng — hãy dùng các token của theme:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Cách này giúp chế độ tối hoạt động tự động và cho phép bạn đổi giao diện
mà không cần sửa mã component.

### Bề mặt trạng thái dễ đọc {#readable-status-surfaces}

Các alert tiêu chuẩn và dạng soft, chip dạng soft và label dạng soft dùng chung
một chính sách tương phản. Prism so sánh các tông màu ngữ nghĩa với lớp phủ bán
trong suốt của chúng được tổng hợp lên `background.paper`, chọn tông màu có độ
tương phản tối thiểu 4.5:1 khi khả dụng. Nó giữ nguyên token màu và xuất cả hai
quy tắc chế độ sáng/tối, vì vậy các tiền tố biến CSS tùy chỉnh và việc chuyển đổi
sáng/tối trực tiếp vẫn tiếp tục hoạt động. Điều này cũng áp dụng cho `Alert` và
`Chip` của MUI khi dùng trực tiếp bên dưới `PrismProvider` hoặc `createPrismTheme`.

Các bảng màu tùy chỉnh có thể sử dụng các vai trò tông màu thông thường của MUI hoặc
thang màu tối đảo ngược của Prism. Khi không có tông màu nào được cung cấp đạt độ
dễ đọc, hoặc màu sắc chỉ có thể được trình duyệt phân giải, Prism sẽ dùng
`text.primary`. Các label đảo ngược sử dụng bề mặt trắng và màu chữ xám dự phòng
của theme. Các màu được trình duyệt phân giải, màu nền cha tùy chỉnh và các ghi đè
`sx` của ứng dụng vẫn cần được kiểm tra độ tương phản trên giao diện cuối cùng; phép
tính giả định có một lớp `background.paper` đục nằm bên dưới lớp phủ bán trong suốt.

Thuộc tính `color` của alert ghi đè giao diện hiển thị của nó; `severity` vẫn quyết
định ý nghĩa và biểu tượng. Ví dụ, `<Alert severity="warning" color="error">` sử
dụng bảng màu lỗi cùng với biểu tượng cảnh báo. Hãy kết hợp cả văn bản lẫn màu sắc
để giải thích trạng thái.

## Kiểu chữ {#typography}

Prism định nghĩa ba họ phông chữ (`typography.fontFamily` trong
`@omnitron-dev/prism/theme`). `createPrismTheme` giữ nguyên `typography.fontSize`
mặc định của MUI (`14`); việc co giãn `rem` gốc tại runtime (`12–20` px, mặc
định `16`) do `useSettingsStore` quản lý và được `PrismProvider` áp dụng lên
`<html>`:

- **`primary`** (nội dung chính & UI): `'"Nunito Sans Variable", "Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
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

`spacing: 8` có nghĩa là `theme.spacing(N) === 8 × N` pixel. Cú pháp
viết tắt `sx` diễn giải các số theo đơn vị khoảng cách:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Quy ước: hãy dùng đơn vị khoảng cách (`p: 2`) thay vì giá trị pixel
(`p: '16px'`) — giúp giữ nhịp điệu bố cục nhất quán và dễ tinh chỉnh.

## Hình khối và đổ bóng {#shape--shadows}

Đặt bán kính bo góc cơ sở thông qua tùy chọn `borderRadius` (một số tính bằng px) —
`createPrismTheme({ borderRadius: 8 })`. Giá trị này xuất hiện dưới dạng
`theme.shape.borderRadius` trên theme MUI kết quả. Đổ bóng sử dụng tuple
`shadows` 25 bậc tiêu chuẩn của MUI được tạo bởi `createShadows(primaryColor?, opacityMultiplier?)`
(cộng thêm `darkShadow` cho các bề mặt tối; `PrismTheme` **không** đính kèm
đối tượng `customShadows`):

```typescript
// shadows[0..24] generated by createShadows():
// shadows[0] = 'none'
// shadows[1] = '0px 1px 2px 0px rgba(0, 0, 0, 0.05)'
// shadows[2] = '0px 1px 3px 0px rgba(0, 0, 0, 0.1), 0px 1px 2px -1px rgba(0, 0, 0, 0.1)'
```

Dùng `<Paper elevation={N}>` hoặc `sx={{ boxShadow: 2 }}` để chọn một bậc từ
`theme.shadows`. `@omnitron-dev/prism/theme` cũng xuất các hàm hỗ trợ màu sắc và
mixin bao gồm `generateColorScale`, `invertColorScale`, `getContrastRatio`,
`getContrastText`, `lighten`, `darken`, `mix`, `hexToRgbChannel`, `cssVarRgba`,
`PRESET_INHERENT_MODE`, `PRESET_DISPLAY_NAMES`, `getPresetDisplayName` và
`syntaxHighlightStyles`.

## Chế độ tối {#dark-mode}

Prism biên dịch cả hai bảng màu của MUI. Một component dùng biến CSS cho màu sắc
và `theme.applyStyles('dark', styles)` cho các quy tắc riêng theo chế độ;
component không nên dựa vào `theme.palette.mode` để chọn style hiển thị.

`PrismProvider` hỗ trợ ba mô hình sở hữu tường minh:

| Bên sở hữu | Cấu hình Provider | Cập nhật tùy chọn |
| --- | --- | --- |
| Cài đặt ứng dụng | Không truyền prop mode | `usePrismContext().setMode()` hoặc settings store |
| Component cha | `mode` và `onModeChange` | Component cha cập nhật prop được kiểm soát |
| Tùy chọn trang web | `modeStorageKey` và tùy chọn `defaultMode` | `usePrismContext().setMode()`; MUI gốc lưu trữ và đồng bộ hóa giá trị |

Không kết hợp `mode` với `modeStorageKey`. Lựa chọn được kiểm soát không bao giờ ghi
vào Prism settings store toàn cục. Tùy chọn người dùng là `light`, `dark` hoặc `system`;
`theme.palette.mode` là bảng màu đã được phân giải. `toggleMode()` chọn bảng màu đối lập
với bảng màu đang phân giải, trong khi `setMode('system')` khôi phục việc theo dõi theo hệ điều hành.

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

`PrismProvider` nhận prop `appearance` cho các biểu mẫu nơi người dùng muốn xem trước
thay đổi về màu sắc, độ tương phản, bộ thiết lập sẵn hoặc cỡ chữ trước khi chọn **Save**.
Hãy giữ bản nháp trong biểu mẫu. Chỉ truyền những trường đang được xem trước, và truyền
riêng `mode` khi xem trước chế độ sáng hoặc tối. **Cancel** sẽ xóa bản nháp và khôi phục
giao diện đã lưu. Tải lại trang cũng sẽ hủy bản nháp.

Để lưu tùy chọn từ xa, hãy chờ máy chủ chấp nhận bản nháp, sau đó áp dụng các giá trị đã
xác nhận bằng `useSettingsStore.getState().updateSettings(values)`. Nếu lưu thất bại,
hãy giữ lại bản nháp để thử lại. [Mã nguồn triển khai Provider](https://github.com/omnitron-dev/omni/blob/v0.4.48/packages/prism/src/core/provider-root.tsx)

### Provider cố định LTR không kèm gói RTL (`@omnitron-dev/prism/core/ltr`) {#fixed-ltr-provider}

Các ứng dụng viết từ trái sang phải không cần chuyển đổi RTL tại runtime có thể import
`PrismProvider`, `PrismThemeScript`, `PrismThemeScriptContext`,
`createPrismSsrThemeScope`, `PrismContext` và `usePrismContext` từ
`@omnitron-dev/prism/core/ltr` thay vì `@omnitron-dev/prism/core`. Điểm vào LTR
dùng chung bộ đệm Emotion, bảng màu, baseline và bản địa hóa mà không cần
import `stylis-plugin-rtl`:

- `features.rtl` bị ép thành `false` và `theme.direction` giữ nguyên `'ltr'`.
- `defaultSettings.direction` bị bỏ qua và `setDirection()` trở thành hàm không làm gì,
  giữ nguyên mọi tùy chọn RTL đã lưu trước đó trong bộ nhớ lưu trữ thay vì ghi đè lên nó.
- Import `@omnitron-dev/prism/core/ltr` một cách nhất quán ở cả điểm vào phía máy chủ
  và máy khách; việc import điểm vào đầy đủ `@omnitron-dev/prism/core` ở bất kỳ đâu
  trong cùng bundle sẽ kéo `stylis-plugin-rtl` quay trở lại.

### Ngăn hiện tượng chớp sai chủ đề (SSR) {#flash-of-wrong-theme-prevention-ssr}

Sử dụng cùng một cấu hình `PrismProvider` (`modeStorageKey` và `defaultMode`)
trong layout phía máy chủ và cây component phía máy khách, đồng thời render
`PrismThemeScript` trước nội dung hiển thị. Thành phần này sử dụng
`InitColorSchemeScript` của MUI và bộ chọn thực tế của provider; không thêm đoạn
khởi tạo trang riêng, trình lắng nghe storage hay bảng màu CSS riêng.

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

Cả hai bảng màu đều có sẵn trong HTML tĩnh. Đoạn script khởi tạo nhỏ sẽ chọn tùy chọn
đã lưu trước khi React tải. Giá trị mặc định `system` tường minh cũng phát ra quy tắc
CSS media dự phòng cho trình đọc không có JavaScript hoặc không có quyền truy cập
storage. Các tùy chọn sáng/tối tường minh và các chế độ bị ép buộc sẽ được ưu tiên.
Script nhận một CSP `nonce`; khi render bên ngoài provider, hãy truyền `attribute`
tương ứng.

Trong trình render thu thập kiểu như Lumen, Prism cũng cung cấp một quy tắc canvas ưu
tiên thấp cho bộ chọn class hoặc thuộc tính dữ liệu tiêu chuẩn. Với một màu nền bảng
màu dạng giá trị tĩnh, trình duyệt có thể vẽ chế độ đã lưu trước khi CSS bên ngoài tải
xong. Màu nền được biểu diễn bằng biến CSS vẫn cần định nghĩa của nó. Hãy cho phép cùng
một nonce trong cả chính sách script và style. Các style riêng của trang web sẽ có độ ưu
tiên cao hơn.

Để kiểm chứng lượt vẽ đầu tiên, hãy chọn Dark trên một hệ thống đang dùng Light, làm
trễ CSS bên ngoài rồi tải lại trang. Kiểm tra màu nền của document trước khi module phía
máy khách đầu tiên chạy. Lặp lại với tùy chọn đảo ngược và với chế độ System được chọn.

Đối với bảng màu của ứng dụng, hãy truyền `themeOverrides={({ mode }) => ({ palette: ... })}`.
Hàm factory đánh giá callback đó cho **cả hai** chế độ cụ thể, không bao giờ là `system`.
Hãy giữ các định nghĩa kiểu chữ và component dùng chung độc lập với `mode` của callback đó.
Style của component sử dụng `theme.vars` và `theme.applyStyles()` để markup ban đầu trên
máy chủ và máy khách luôn nhất quán.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Bộ thiết lập sẵn {#presets}

Các bảng màu đã được tinh chỉnh sẵn cho những phong cách thẩm mỹ phổ biến. Chọn một bộ
theo tên thông qua tùy chọn `preset`:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Các bộ thiết lập sẵn khả dụng (`PRESET_NAMES`): `default-light`, `default-dark`,
`luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`,
`minimal`. Mỗi bộ thiết lập sẵn đều cung cấp cặp bảng màu sáng và tối đi kèm.
Bản sắc thị giác của nó không thay thế chế độ sáng/tối đã chọn. Hãy chọn một bộ
thiết lập sẵn, rồi xếp chồng thêm `primaryColor`, `borderRadius` và `density` lên trên.

## Mật độ hiển thị {#density}

Ba mức mật độ điều chỉnh đồng thời khoảng cách + kiểu chữ + kích thước điều khiển:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Bảng, danh sách, biểu mẫu và hộp thoại tự động đáp ứng theo. Hữu ích cho các
giao diện quản trị có mật độ thông tin cao.

## Mixins {#mixins}

Các hàm hỗ trợ style tái sử dụng (phần lớn là các hàm trả về một `CSSObject` để bạn
trải vào `sx`):

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

Các mixin tích hợp sẵn (các key trên đối tượng `mixins`):

| Mixin | Hiệu ứng |
| ----- | ------ |
| `textGradient(direction, ...colors)` | Tô màu chữ dạng chuyển sắc |
| `bgGradient({ direction, colors, ... })` | Nền chuyển sắc tuyến tính |
| `bgBlur({ blur, color })` | Làm mờ nền phía sau |
| `borderGradient({ color, borderWidth, borderRadius })` | Viền chuyển sắc |
| `maxLine({ lines, lineHeight })` | Cắt bớt nhiều dòng kèm dấu ba chấm |
| `scrollbarStyles(theme, { autoHide: true })` | Thanh cuộn gốc theo theme; hiện khi di chuột/focus trên con trỏ chính xác |
| `hideScrollX` / `hideScrollY` | Bộ chứa ẩn thanh cuộn (dạng đối tượng) |

(Các hàm hỗ trợ thanh cuộn/dấu ba chấm độc lập cũng được xuất theo tên:
`customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`,
`multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

Đối với các điều khiển nhỏ gọn chứa biểu tượng, nơi đường viền focus bàn phím hình tròn
cần ôm sát biểu tượng bên trong thay vì vùng nhấn rộng, hãy trải
`iconFocusRingProps(options?: IconFocusRingOptions)` từ
`@omnitron-dev/prism/theme` (hoặc gốc của gói) lên nút hoặc liên kết có thể focus và
đánh dấu phần bọc biểu tượng hình vuông bằng `data-prism-focus-icon` (hoặc một
`iconSelector` tùy chỉnh):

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

`iconFocusRingProps` trả về `{ sx, onPointerDownCapture, onKeyDownCapture, onBlurCapture }`.
Nó dịch chuyển đường viền tròn `:focus-visible` / `.Mui-focusVisible` vào biểu tượng
con khớp qua `&:has(...)`, thích ứng với `Highlight` dưới `forced-colors: active`, ẩn
vòng focus khi con trỏ nhấp vào một điều khiển vốn đang được focus bằng bàn phím, và
dự phòng mượt mà khi `:has()` hoặc bộ chọn biểu tượng không tồn tại.

## Ghi đè chủ đề thành phần {#components-theme-overrides}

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

Hữu ích để áp đặt các quy ước trên toàn dự án (ví dụ: "tất cả nút đều là
contained, không viết hoa toàn bộ").

## Xuất biến CSS {#css-variables-export}

Đối với các component và CSS xung quanh một Prism provider, hãy sử dụng các biến do MUI phát ra, chẳng hạn như `var(--prism-palette-primary-main)`. Chúng tuân theo color scheme đang hoạt động và tiền tố đã cấu hình mà không cần trình tạo theme nào khác.

`generateCssVariables(theme, config)` ánh xạ một palette đã phân giải duy nhất thành một từ điển biến riêng biệt cho các consumer không dùng MUI:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

Kết quả trả về là một object, không phải chuỗi stylesheet. Trên trình duyệt, API này cũng cài đặt phép ánh xạ đó vào document. Nó không cung cấp các SSR scheme theo cặp hoặc thay thế `PrismThemeScript`; không chạy nó như một bộ quản lý chế độ thứ hai bên cạnh provider.

## Các anti-pattern cần tránh {#anti-patterns}

- **Gán cứng mã màu hex trong component.** Hãy dùng
  `theme.palette.X` / `sx={{ color: 'primary.main' }}` để dark
  mode và việc chuyển đổi theme hoạt động đúng.
- **Dùng `px` ở mọi nơi.** Hãy dùng đơn vị spacing; dùng đơn vị tương đối `rem` cho
  typography.
- **Nhiều `<ThemeProvider>` trong cây component.** Gây nhầm lẫn
  về kế thừa và trùng lặp các quy tắc `CssBaseline`.
- **Dùng `styled()` riêng lẻ cho từng component chỉ để đổi màu một lần.** Ưu tiên `sx`
  cho các trường hợp dùng một lần; dùng `styled()` cho các mẫu lặp đi lặp lại.
- **Xung đột bộ quản lý chế độ.** Chọn settings store, component cha được kiểm soát
  hoặc cơ chế lưu trữ gốc của website; không thêm listener cho storage/media riêng lẻ theo từng trang.
- **Bộ chọn anh em `:not(:first-of-type)` / `:nth-of-type`
  trong `styleOverrides`.** MUI v9 đã loại bỏ mẫu of-type cũ
  để chuyển sang các class vị trí tường minh
  (`firstButton` / `middleButton` / `lastButton` trên
  `ToggleButtonGroup`, và các thẻ tương tự trên các component
  dạng nhóm khác). Dạng of-type sẽ âm thầm sai lệch ngay khi
  consumer thêm các phần tử bọc hoặc fragment; bộ chọn theo vị trí phần tử con
  (`:first-child` / `:last-child` / `:nth-child`) là giải pháp
  thay thế tổng quát khi không có class vị trí.
- **Bọc `forwardRef` trong mã component.** React 19
  tự động truyền `ref` qua props — hãy khai báo
  `ref?: Ref<HTMLElement>` trên interface props và sử dụng
  trực tiếp. Không cần `forwardRef`, không cần bổ sung `displayName`.

## Bộ nhận diện dùng chung của Omnitron — `@omnitron-dev/prism/identity` {#omnitron-identity}

Cả Omnitron Console và trang tài liệu này đều chia sẻ các token bảng màu,
các phần ghi đè theme MUI và biểu trưng thương hiệu vector thông qua `@omnitron-dev/prism/identity`:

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
| `omnitronTokens` / `omnitronCssVariables(mode)` | Các token màu sắc, phông chữ, bo góc thô và bảng ánh xạ biến CSS (`OmnitronColorMode`: `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | Biểu trưng SVG hỗ trợ khả năng truy cập với `state: 'idle' \| 'loading' \| 'success' \| 'error'` (tạm dừng hoạt ảnh khi ra khỏi màn hình hoặc khi bật `prefers-reduced-motion`) và cụm khóa thương hiệu đi kèm |
| `OmnitronSplash` | Màn hình chờ tải toàn bề mặt được xây dựng xoay quanh `OmnitronMark` |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Hình học đường dẫn SVG thô và mã SVG tĩnh cho favicon hoặc SSR shell |

## Các UI primitive được tuyển chọn — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui` là điểm truy cập MUI v9 gọn nhẹ của Prism (118
export) dành cho các consumer muốn sử dụng các primitive đã áp dụng theme mà không phải kéo theo các
bundle component nặng nề: gói này export `PrismThemeProvider`, `useTheme`, `useMediaQuery`,
`PrismIconProvider`, `selectPrismIcons`, `multilineChipSx` (hàm trợ giúp
tùy chọn để ngắt dòng cho các nhãn chip dài không có khoảng trắng trong khi vẫn giữ nguyên kích thước không bị co của các nút điều khiển icon/avatar/xóa
và `minHeight` theo mật độ; hãy giữ phần tử cha có `minWidth: 0`),
`Scrollbar`, các surface/input cốt lõi của MUI (`Box`, `Stack`,
`Paper`, `Button`, `IconButton`, `Typography`, `Dialog`, `Menu`, `Tooltip`,
`Select`, `TextField`, …),
và các input ngày/giờ được bản địa hóa (`PrismDatePicker`, `PrismTimePicker`,
`PrismDateTimePicker`, `datePickerEnUS`, `datePickerRuRU`).

`Select` và `TextField` (với `select`) được export từ `@omnitron-dev/prism/ui`
bọc các primitive của MUI sao cho khi mở lại menu thả xuống ngay sau khi đóng,
roving focus sẽ được đặt lại về tùy chọn đang được chọn mà không cần mount lại trường nhập liệu. Cả hai
lớp bọc đều bảo toàn `native`, `slots.select` tùy chỉnh, `MenuProps.slots.list` và
các ghi đè ở cấp theme như `MuiTextField.defaultProps.slots.select` /
`MuiMenu.defaultProps.slots.list`.

## Họ biểu tượng ứng dụng {#application-icon-families}

`PrismIconProvider` từ `@omnitron-dev/prism/icons` cung cấp một bộ icon ngữ nghĩa
cho các layout, trình soạn thảo, đồ thị và các slot của MUI, bao gồm cả các portal (`@omnitron-dev/prism/icons`
cũng export `createPrismIcon`, `DuotoneIcon`, `selectPrismIcons`,
`ThemeModeIcon`, `ThemePickerIcon` [slot `themePicker` cho nút mở menu
giao diện, tách biệt với các tùy chọn chế độ], `CameraIcon` [slot `camera`], và hơn 45
icon ngữ nghĩa đặt tên sẵn như `AddIcon`, `SearchIcon` và `PanelCollapseIcon`).
Prop `icons` của nó nhận một `PrismIconSet` bán phần và phân giải các ghi đè một cách lười biếng
theo từng slot được render (kiểm tra tính hợp lệ của React component, các lớp bọc `forwardRef`, `memo` và `lazy`
mà không gọi loader trong quá trình SSR); các slot bị thiếu sẽ giữ lại icon từ provider cha
hoặc bộ icon tích hợp sẵn. Dùng `selectPrismIcons(profile, names)` để chọn một tập con
các slot icon đã được xác thực nhằm đóng gói chọn lọc theo từng trang (ném lỗi `TypeError` khi gặp
slot không xác định hoặc component không hợp lệ), dùng `Record<PrismIconName, PrismIconComponent>`
để kiểm tra độ phủ của mọi slot tại thời điểm biên dịch, và dùng `prismIconNames` để liệt kê chúng.
Các component được cung cấp nhận `SvgIconProps`, chuyển tiếp SVG ref và bảo toàn các
ngữ nghĩa hỗ trợ truy cập của MUI.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

Ứng dụng tự cung cấp và cấp phép bản quyền cho bộ đồ họa của mình. Provider không tải
icon từ bên ngoài hoặc thay thế DOM đã render. Các slot MUI ở cấp component và các prop icon tường minh
được ưu tiên cao hơn; các provider lồng nhau sẽ kế thừa bộ icon từ lớp ngoài.

## Xem thêm {#see-also}

- [Danh mục Component](./components.md) — các component được áp dụng theme thông qua các token này
- [Layouts](./layouts.md) — `<DashboardLayout>` đọc thiết lập mật độ
- [Danh mục Hook](./hooks-catalog.md) — `useSettingsStore`, các hook nhận biết theme
- [Tài liệu theming MUI v9](https://mui.com/material-ui/customization/theming/) — nền tảng bên dưới
