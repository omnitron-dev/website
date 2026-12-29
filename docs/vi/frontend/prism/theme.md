---
sidebar_position: 7
id: "vi/frontend/prism/theme"
slug: "/vi/docs/frontend/prism/theme"
title: "Giao diện (Theme)"
description: "Bảng màu, kiểu chữ, đổ bóng, chế độ tối và các bộ cài đặt sẵn (preset)."
locale: "vi"
canonicalId: "frontend/prism/theme"
canonicalSha256: "3c4a18414827e790"
---

# Giao diện (Theme) {#theme}

Theme của Prism là theme của MUI v9 cộng thêm các phần mở rộng (đổ bóng tùy chỉnh,
token mật độ, preset thương hiệu, ghi đè màu chính tại runtime). Hàm
factory là `createPrismTheme` — hàm này xây dựng một MUI theme hoàn chỉnh từ
một tập nhỏ các tùy chọn cấp cao.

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

> Hầu hết ứng dụng không bao giờ gọi trực tiếp `createPrismTheme` — `<PrismProvider>`
> sẽ tự động xây dựng theme từ settings store cho bạn. Chỉ dùng đến hàm factory
> khi bạn cần một theme bên ngoài React (SSR, Storybook, kiểm thử).

## Bảng màu {#palette}

`createPrismTheme` không nhận một object `palette` thô của MUI. Thay vào đó, bạn
chọn một `preset` và (tùy chọn) một `primaryColor`, rồi Prism sẽ xây dựng
toàn bộ bảng màu — bao gồm các bảng phối màu sáng/tối và các biến thể kênh màu —
cho bạn. `theme.palette` thu được là một bảng màu MUI tiêu chuẩn:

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

Để thiết lập màu thương hiệu, hãy truyền `primaryColor: '#7c4dff'` — Prism sẽ suy xuất
các sắc thái sáng/tối và màu chữ tương phản. Để tùy biến sâu hơn, hãy truyền
các tùy chọn MUI thô thông qua tùy chọn `overrides`
(`createPrismTheme({ overrides: { palette: { … } } })`).

### Token màu ngữ nghĩa {#semantic-colour-tokens}

Tránh dùng mã hex trong mã ứng dụng — hãy sử dụng theme token:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Cách này giúp chế độ tối hoạt động tự động và cho phép bạn đổi giao diện
mà không cần sửa mã component.

### Bề mặt trạng thái dễ đọc {#readable-status-surfaces}

Các alert dạng standard và soft, soft chip và soft label dùng chung một chính sách
tương phản. Prism so sánh các tông màu ngữ nghĩa với lớp phủ bán trong suốt của chúng
được ghép lên trên `background.paper`, chọn một tông màu có độ tương phản ít nhất
4.5:1 khi khả dụng. Nó giữ nguyên token màu và phát sinh quy tắc cho cả hai
scheme màu, nhờ đó các tiền tố biến CSS tùy chỉnh và việc chuyển đổi sáng/tối trực tiếp
tiếp tục hoạt động. Điều này cũng áp dụng cho `Alert` và `Chip` của MUI khi dùng trực tiếp dưới
`PrismProvider` hoặc `createPrismTheme`.

Các bảng màu tùy chỉnh có thể sử dụng các vai trò tông màu MUI thông thường hoặc thang màu tối
đảo ngược của Prism. Khi không có tông màu nào được cung cấp đạt độ dễ đọc, hoặc một màu chỉ
có thể được trình duyệt phân giải, Prism sẽ dùng `text.primary`. Các label đảo ngược
sử dụng nền trắng của theme và màu chữ xám dự phòng. Các màu được trình duyệt phân giải,
màu nền cha tùy chỉnh và các ghi đè `sx` của ứng dụng vẫn cần được kiểm tra độ tương phản
trong giao diện cuối cùng; phép tính giả định có một lớp `background.paper` đục
nằm bên dưới lớp phủ bán trong suốt.

Thuộc tính `color` của một alert ghi đè giao diện hiển thị của nó; `severity` vẫn chọn
ý nghĩa và biểu tượng của alert. Ví dụ, `<Alert severity="warning" color="error">`
sử dụng bảng màu error cùng với biểu tượng warning. Hãy sử dụng văn bản kết hợp với màu sắc
để giải thích trạng thái.

## Kiểu chữ {#typography}

Prism định nghĩa ba họ phông chữ (`typography.fontFamily` trong
`@omnitron-dev/prism/theme`) và đặt mặc định `CreatePrismThemeOptions.fontSize`
là **`16`** px (giới hạn trong khoảng `12–20`):

- **`primary`** (nội dung chính & UI): `'"Nunito Sans Variable", "Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`secondary`** (tiêu đề `h1`–`h6`): `'"Exo 2", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`mono`** (mã nguồn & dữ liệu dạng bảng): `'"JetBrains Mono", "Fira Code", Consolas, Monaco, monospace'`

```typescript
// Key defaults from packages/prism/src/theme/typography.ts:
// fontSize: 16 (base px), htmlFontSize: 16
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

`spacing: 8` nghĩa là `theme.spacing(N) === 8 × N` pixel. Cách viết tắt
`sx` diễn giải các con số theo đơn vị khoảng cách:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Quy ước: sử dụng đơn vị khoảng cách (`p: 2`) thay vì giá trị pixel
(`p: '16px'`) — giúp nhịp điệu bố cục nhất quán và dễ tinh chỉnh.

## Bo góc & đổ bóng {#shape--shadows}

Thiết lập bán kính bo góc cơ sở qua tùy chọn `borderRadius` (một số tính bằng px) —
`createPrismTheme({ borderRadius: 8 })`. Giá trị này xuất hiện dưới dạng `theme.shape.borderRadius`
trên MUI theme kết quả. Đổ bóng sử dụng tuple `shadows` 25 bậc tiêu chuẩn của MUI
được tạo bởi `createShadows(primaryColor?, opacityMultiplier?)` (cộng thêm
`darkShadow` cho các bề mặt tối; `PrismTheme` **không** đính kèm
object `customShadows`):

```typescript
// shadows[0..24] generated by createShadows():
// shadows[0] = 'none'
// shadows[1] = '0px 1px 2px 0px rgba(0, 0, 0, 0.05)'
// shadows[2] = '0px 1px 3px 0px rgba(0, 0, 0, 0.1), 0px 1px 2px -1px rgba(0, 0, 0, 0.1)'
```

Sử dụng `<Paper elevation={N}>` hoặc `sx={{ boxShadow: 2 }}` để chọn một bậc từ
`theme.shadows`. `@omnitron-dev/prism/theme` cũng export các hàm trợ giúp màu sắc và mixin
bao gồm `generateColorScale`, `invertColorScale`, `getContrastRatio`,
`getContrastText`, `lighten`, `darken`, `mix`, `hexToRgbChannel`, `cssVarRgba`,
`PRESET_INHERENT_MODE`, `PRESET_DISPLAY_NAMES`, `getPresetDisplayName`,
`syntaxHighlightStyles`, và các keyframe hoạt ảnh (`spinKeyframes`,
`pulseKeyframes`, `shimmerKeyframes`, `fadeInKeyframes`, `slideUpKeyframes`).

## Chế độ tối {#dark-mode}

Prism biên dịch cả hai bảng phối màu MUI. Một component sử dụng các biến CSS cho
màu sắc và `theme.applyStyles('dark', styles)` cho các quy tắc riêng theo scheme;
nó không nên chọn style kết xuất bằng `theme.palette.mode`.

`PrismProvider` hỗ trợ ba mô hình quyền sở hữu rõ ràng:

| Bên sở hữu | Cấu hình provider | Cập nhật tùy chọn |
| --- | --- | --- |
| Cài đặt ứng dụng | Không có prop chế độ | `usePrismContext().setMode()` hoặc settings store |
| Component cha | `mode` và `onModeChange` | Component cha cập nhật prop được kiểm soát |
| Tùy chọn trang web | `modeStorageKey` và tùy chọn `defaultMode` | `usePrismContext().setMode()`; MUI gốc lưu trữ và đồng bộ hóa giá trị |

Không kết hợp `mode` với `modeStorageKey`. Lựa chọn được kiểm soát không bao giờ ghi vào
settings store toàn cục của Prism. Tùy chọn ưu tiên là `light`, `dark` hoặc `system`;
`theme.palette.mode` là bảng màu đã được phân giải. `toggleMode()` chọn bảng màu
đối nghịch với bảng màu đã phân giải, trong khi `setMode('system')` khôi phục việc theo dõi theo hệ điều hành.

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

`PrismProvider` nhận prop `appearance` cho các biểu mẫu nơi người dùng muốn
xem trước thay đổi về màu sắc, độ tương phản, preset hoặc kích thước phông chữ trước khi chọn **Save**. Hãy giữ
bản nháp trong biểu mẫu. Chỉ truyền những trường đang được xem trước, và truyền riêng `mode`
khi xem trước chế độ sáng hoặc tối. **Cancel** sẽ xóa bản nháp và
khôi phục giao diện đã lưu. Tải lại trang cũng sẽ hủy bản nháp.

Để lưu tùy chọn từ xa, hãy đợi máy chủ chấp nhận bản nháp, sau đó
áp dụng các giá trị đã xác nhận bằng `useSettingsStore.getState().updateSettings(values)`.
Nếu lưu thất bại, hãy giữ lại bản nháp để thử lại. [Mã nguồn triển khai Provider](https://github.com/omnitron-dev/omni/blob/v0.4.43/packages/prism/src/core/provider-root.tsx)

### Provider cố định LTR không kèm gói RTL (`@omnitron-dev/prism/core/ltr`) {#fixed-ltr-provider}

Các ứng dụng viết từ trái sang phải không cần chuyển đổi RTL tại runtime có thể import
`PrismProvider`, `PrismThemeScript`, `PrismThemeScriptContext`,
`createPrismSsrThemeScope`, `PrismContext` và `usePrismContext` từ
`@omnitron-dev/prism/core/ltr` thay vì `@omnitron-dev/prism/core`. Điểm vào LTR
chia sẻ cùng Emotion cache, các bảng màu, baseline và bản địa hóa mà không
import `stylis-plugin-rtl`:

- `features.rtl` bị ép thành `false` và `theme.direction` giữ nguyên là `'ltr'`.
- `defaultSettings.direction` bị bỏ qua và `setDirection()` trở thành hàm không làm gì (no-op),
  giữ nguyên mọi tùy chọn RTL đã lưu trước đó trong storage thay vì
  ghi đè lên nó.
- Import `@omnitron-dev/prism/core/ltr` một cách nhất quán trên cả entry server và client;
  việc import điểm vào đầy đủ `@omnitron-dev/prism/core` ở bất kỳ đâu trong
  cùng bundle sẽ kéo `stylis-plugin-rtl` trở lại.

### Ngăn chớp giao diện sai lúc tải trang (SSR) {#flash-of-wrong-theme-prevention-ssr}

Sử dụng cùng cấu hình `PrismProvider` (`modeStorageKey` và `defaultMode`)
trong layout phía server và cây component phía client, đồng thời kết xuất `PrismThemeScript` trước
nội dung hiển thị. Nó sử dụng `InitColorSchemeScript` của MUI và selector thực tế của
provider; không thêm script khởi tạo trang riêng, trình lắng nghe storage hay bảng màu CSS nào khác.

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

Cả hai bảng màu đều có sẵn trong HTML tĩnh. Đoạn script khởi tạo nhỏ sẽ chọn
tùy chọn đã lưu trước khi React tải xong. Giá trị mặc định `system` tường minh cũng phát sinh
một quy tắc dự phòng qua CSS media cho trình đọc không có JavaScript hoặc không có quyền truy cập storage. Các tùy chọn
light/dark tường minh và các chế độ bị ép buộc sẽ được ưu tiên. Script nhận một
CSP `nonce`; khi kết xuất bên ngoài một provider, hãy truyền `attribute` tương ứng.

Trong một trình kết xuất thu thập style chẳng hạn như Lumen, Prism cũng cung cấp một quy tắc canvas
mức độ ưu tiên thấp cho selector class hoặc data attribute tiêu chuẩn. Với màu nền
bảng màu dạng hằng số, trình duyệt có thể vẽ chế độ đã lưu trước khi CSS bên ngoài
tải tới. Một màu nền được biểu diễn dưới dạng biến CSS vẫn cần có định nghĩa của nó.
Hãy cho phép cùng một nonce trong cả chính sách script và style. Các style riêng của trang web
sẽ được ưu tiên cao hơn.

Để kiểm chứng lần vẽ đầu tiên, hãy chọn Dark trên hệ thống đang dùng Light, làm trễ CSS bên ngoài
và tải lại trang. Kiểm tra màu nền tài liệu trước khi module client đầu tiên
chạy. Lặp lại với các tùy chọn đảo ngược và với lựa chọn System.

Đối với bảng màu của ứng dụng, truyền `themeOverrides={({ mode }) => ({ palette: ... })}`.
Hàm factory sẽ đánh giá callback đó cho **cả hai** chế độ cụ thể, không bao giờ là `system`.
Giữ các định nghĩa typography chung và component độc lập với mode của callback đó.
Các style của component sử dụng `theme.vars` và `theme.applyStyles()` để markup ban đầu
trên server và client luôn ổn định.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Các bộ cài đặt sẵn (Presets) {#presets}

Các bảng màu được tinh chỉnh sẵn cho các phong cách thẩm mỹ phổ biến. Chọn một bộ theo tên thông qua
tùy chọn `preset`:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Các preset khả dụng (`PRESET_NAMES`): `default-light`, `default-dark`,
`luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`,
`minimal`. Mọi preset đều cung cấp cặp bảng màu sáng và tối. Bản sắc trực quan của nó
không thay thế chế độ đã chọn. Chọn một preset, sau đó xếp chồng thêm
`primaryColor`, `borderRadius` và `density` lên trên.

## Mật độ hiển thị {#density}

Ba mức mật độ điều chỉnh khoảng cách + kiểu chữ + kích thước điều khiển:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Bảng, danh sách, biểu mẫu và hộp thoại tự động phản hồi theo. Hữu ích cho
các giao diện quản trị có mật độ thông tin cao.

## Mixin {#mixins}

Các hàm trợ giúp style tái sử dụng được (hầu hết là các hàm trả về một `CSSObject` để bạn
spread vào `sx`):

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

Các mixin tích hợp sẵn (các key trên object `mixins`):

| Mixin | Hiệu ứng |
| ----- | ------ |
| `textGradient(direction, ...colors)` | Tô chữ chuyển sắc |
| `bgGradient({ direction, colors, ... })` | Nền chuyển sắc tuyến tính |
| `bgBlur({ blur, color })` | Làm mờ nền phía sau |
| `borderGradient({ color, borderWidth, borderRadius })` | Viền chuyển sắc |
| `maxLine({ lines, lineHeight })` | Cắt gọn nhiều dòng kèm dấu ba chấm |
| `scrollbarStyles(theme, { autoHide: true })` | Thanh cuộn gốc theo theme; hiện khi hover/focus trên con trỏ chính xác |
| `hideScrollX` / `hideScrollY` | Vùng chứa ẩn thanh cuộn (dạng object) |

(Các hàm trợ giúp thanh cuộn/cắt chữ độc lập cũng được export theo tên:
`customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`,
`multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

Đối với các nút điều khiển nhỏ gọn có biểu tượng, nơi đường viền focus bàn phím hình tròn cần
bao quanh biểu tượng bên trong thay vì vùng bấm rộng, hãy spread
`iconFocusRingProps(options?: IconFocusRingOptions)` từ
`@omnitron-dev/prism/theme` (hoặc gốc package) lên nút hoặc liên kết có thể focus
và đánh dấu phần bọc biểu tượng hình vuông bằng `data-prism-focus-icon` (hoặc một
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
Nó chuyển đường viền tròn `:focus-visible` / `.Mui-focusVisible` lên
biểu tượng con khớp điều kiện thông qua `&:has(...)`, thích ứng với `Highlight` dưới chế độ
`forced-colors: active`, ẩn vòng focus khi con trỏ nhấp vào một điều khiển vốn đang được
focus bằng bàn phím, và dự phòng mượt mà khi `:has()` hoặc icon
selector không tồn tại.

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

Hữu ích để áp đặt các quy ước trên toàn dự án (ví dụ: "tất cả
button đều ở dạng contained, không viết hoa toàn bộ").

## Xuất biến CSS {#css-variables-export}

Đối với các component và CSS xung quanh một Prism provider, hãy sử dụng các biến được
MUI phát sinh, chẳng hạn như `var(--prism-palette-primary-main)`. Chúng tuân theo bảng phối màu
đang hoạt động và tiền tố đã cấu hình mà không cần thêm trình tạo theme nào khác.

`generateCssVariables(theme, config)` ánh xạ một bảng màu đã phân giải duy nhất vào một
từ điển biến riêng biệt cho các thành phần sử dụng không phải MUI:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

Kết quả trả về là một object, không phải chuỗi stylesheet. Trên trình duyệt, API này cũng
cài đặt ánh xạ đó vào tài liệu. Nó không cung cấp cặp scheme SSR
hay thay thế `PrismThemeScript`; không chạy nó như một bên sở hữu chế độ thứ hai bên cạnh
provider.

## Các anti-pattern {#anti-patterns}

- **Mã màu hex cứng (hard-code) trong component.** Hãy dùng
  `theme.palette.X` / `sx={{ color: 'primary.main' }}` để chế độ tối (dark mode)
  và việc chuyển đổi theme hoạt động đúng.
- **Dùng `px` ở khắp mọi nơi.** Hãy dùng các đơn vị spacing; dùng đơn vị
  tương đối `rem` cho typography.
- **Nhiều `<ThemeProvider>` trong cây component.** Gây nhầm lẫn
  kế thừa và trùng lặp các quy tắc `CssBaseline`.
- **Dùng `styled()` cho từng component chỉ để gán màu dùng một lần.** Ưu tiên `sx`
  cho các trường hợp dùng một lần; dùng `styled()` cho các mẫu lặp lại.
- **Nhiều nơi cùng quản lý chế độ màu (mode).** Hãy chọn settings store, component cha
  được kiểm soát (controlled parent) hoặc cơ chế lưu trữ gốc của trang web; không thêm các listener storage/media riêng lẻ cho từng trang.
- **Bộ chọn anh em `:not(:first-of-type)` / `:nth-of-type`
  trong `styleOverrides`.** MUI v9 đã loại bỏ mẫu of-type cũ
  để chuyển sang các class vị trí tường minh
  (`firstButton` / `middleButton` / `lastButton` trên
  `ToggleButtonGroup` và các nhãn tương tự trên các component nhóm khác).
  Dạng of-type sẽ âm thầm sai lệch ngay khi bên sử dụng thêm phần tử bọc hoặc fragment;
  bộ chọn vị trí phần tử con (`:first-child` / `:last-child` / `:nth-child`) là
  giải pháp thay thế tổng quát khi không có class vị trí.
- **Bọc `forwardRef` trong mã nguồn component.** React 19
  tự động truyền `ref` qua props — hãy khai báo
  `ref?: Ref<HTMLElement>` trên interface props và sử dụng
  trực tiếp. Không cần `forwardRef`, không cần gán `displayName` kèm theo.

## Nhận diện thương hiệu Omnitron dùng chung — `@omnitron-dev/prism/identity` {#omnitron-identity}

Cả Omnitron Console và trang tài liệu này đều dùng chung các token bảng màu,
phần ghi đè theme MUI và dấu hiệu thương hiệu vector thông qua `@omnitron-dev/prism/identity`:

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
| `omnitronTokens` / `omnitronCssVariables(mode)` | Các token màu sắc, phông chữ và bo góc thô cùng ánh xạ biến CSS (`OmnitronColorMode`: `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | Biểu tượng SVG đảm bảo khả năng truy cập (accessibility), hỗ trợ `state: 'idle' \| 'loading' \| 'success' \| 'error'` (tạm dừng hoạt ảnh khi ra khỏi màn hình hoặc khi bật `prefers-reduced-motion`) và cụm logo thương hiệu đi kèm |
| `OmnitronSplash` | Màn hình chờ tải toàn bề mặt được xây dựng xoay quanh `OmnitronMark` |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Dữ liệu hình học đường dẫn SVG thô và mã SVG tĩnh cho favicon hoặc khung vỏ SSR |

## Các thành phần UI cơ bản được chọn lọc — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui` là điểm truy cập MUI v9 gọn nhẹ của Prism (116
export) dành cho các bên sử dụng muốn dùng các thành phần cơ bản đã được áp dụng theme mà không phải kéo theo các gói
component nặng: nó export `PrismThemeProvider`, `useTheme`, `useMediaQuery`,
`PrismIconProvider`, `Scrollbar`, các bề mặt/trường nhập liệu MUI cốt lõi (`Box`, `Stack`,
`Paper`, `Button`, `IconButton`, `Typography`, `Dialog`, `Menu`, `Tooltip`, …),
và các bộ nhập ngày/giờ đã bản địa hóa (`PrismDatePicker`, `PrismTimePicker`,
`PrismDateTimePicker`, `datePickerEnUS`, `datePickerRuRU`).

## Bộ biểu tượng cho ứng dụng {#application-icon-families}

`PrismIconProvider` từ `@omnitron-dev/prism/icons` cung cấp bộ biểu tượng ngữ nghĩa
cho bố cục, trình soạn thảo, đồ thị và các slot của MUI, bao gồm cả portal (`@omnitron-dev/prism/icons`
cũng export `createPrismIcon`, `DuotoneIcon` và hơn 45 biểu tượng ngữ nghĩa có tên như
`AddIcon`, `SearchIcon` và `PanelCollapseIcon`). Prop `icons` của nó
nhận một `PrismIconSet` bán phần; các slot bị thiếu sẽ giữ lại biểu tượng từ provider cha hoặc biểu tượng đi kèm sẵn.
Hãy dùng `Record<PrismIconName, PrismIconComponent>` để kiểm tra độ phủ tại thời điểm biên dịch cho mọi
slot, và dùng `prismIconNames` để liệt kê chúng. Các component được cung cấp nhận
`SvgIconProps`, chuyển tiếp ref của SVG và bảo toàn ngữ nghĩa truy cập (accessibility) của MUI.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

Ứng dụng tự cung cấp và đảm bảo bản quyền cho bộ đồ họa của mình. Provider không tải
biểu tượng từ xa hay thay thế DOM đã kết xuất. Các slot MUI ở cấp component và các prop biểu tượng tường minh
được ưu tiên hơn; các provider lồng nhau sẽ kế thừa bộ biểu tượng bên ngoài.

## Xem thêm {#see-also}

- [Danh mục component](./components.md) — các component được tạo theme thông qua các token này
- [Bố cục](./layouts.md) — `<DashboardLayout>` đọc mật độ hiển thị (density)
- [Danh mục hook](./hooks-catalog.md) — `useSettingsStore`, các hook nhận biết theme
- [Tài liệu tạo theme MUI v9](https://mui.com/material-ui/customization/theming/) — nền tảng bên dưới
