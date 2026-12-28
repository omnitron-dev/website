---
sidebar_position: 7
id: "vi/frontend/prism/theme"
slug: "/vi/docs/frontend/prism/theme"
title: "Giao diện"
description: "Bảng màu, kiểu chữ, đổ bóng, chế độ tối và bộ cài sẵn."
locale: "vi"
canonicalId: "frontend/prism/theme"
canonicalSha256: "aca94719b72c0a84"
---

# Giao diện {#theme}

Giao diện của Prism dựa trên theme của MUI v9 cùng các phần mở rộng (đổ bóng tùy chỉnh, token mật độ, bộ cài sẵn thương hiệu, ghi đè màu chủ đạo tại runtime). Factory là `createPrismTheme` — hàm này xây dựng một MUI theme hoàn chỉnh từ một tập nhỏ các tùy chọn cấp cao.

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
> sẽ tự động tạo giao diện từ settings store cho bạn. Chỉ dùng đến factory này
> khi bạn cần một theme bên ngoài React (SSR, Storybook, kiểm thử).

## Bảng màu {#palette}

`createPrismTheme` không nhận một đối tượng `palette` thô của MUI. Thay vào đó, bạn
chọn một `preset` và (tùy chọn) một `primaryColor`, rồi Prism sẽ xây dựng toàn bộ
bảng màu — bao gồm các bảng màu sáng/tối và biến thể kênh màu —
cho bạn. `theme.palette` thu được là một MUI palette tiêu chuẩn:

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

Để đặt màu thương hiệu, hãy truyền `primaryColor: '#7c4dff'` — Prism sẽ suy xuất
các sắc độ sáng/tối và màu chữ tương phản. Để tùy biến sâu hơn, hãy truyền
trực tiếp các tùy chọn MUI thô qua tùy chọn `overrides`
(`createPrismTheme({ overrides: { palette: { … } } })`).

### Token màu ngữ nghĩa {#semantic-colour-tokens}

Tránh dùng mã hex cứng trong mã ứng dụng — hãy dùng các token giao diện:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Cách này giúp chế độ tối hoạt động tự động và cho phép bạn đổi giao diện
mà không cần chạm vào mã component.

### Bề mặt trạng thái dễ đọc {#readable-status-surfaces}

Các alert tiêu chuẩn và dịu nhẹ, chip dịu nhẹ và nhãn dịu nhẹ dùng chung một chính sách
tương phản. Prism so sánh các sắc độ màu ngữ nghĩa với lớp nền bán trong suốt
của chúng được tổng hợp trên `background.paper`, chọn sắc độ có độ tương phản tối thiểu
4.5:1 khi khả dụng. Cơ chế này giữ nguyên token màu và xuất ra cả hai quy tắc
bảng màu, nhờ đó các tiền tố biến CSS tùy chỉnh và việc chuyển đổi sáng/tối trực tiếp
tiếp tục hoạt động. Điều này cũng bao gồm `Alert` và `Chip` của MUI được dùng trực tiếp bên dưới
`PrismProvider` hoặc `createPrismTheme`.

Các bảng màu tùy chỉnh có thể dùng các vai trò sắc độ thông thường của MUI hoặc thang tối
đảo ngược của Prism. Khi không có sắc độ nào được cung cấp đạt độ dễ đọc, hoặc một màu chỉ
có thể được trình duyệt phân giải, Prism sử dụng `text.primary`. Các nhãn đảo ngược
sử dụng nền trắng và màu chữ xám dự phòng của giao diện. Các màu do trình duyệt phân giải,
nền cha tùy chỉnh và các ghi đè `sx` của ứng dụng vẫn cần được kiểm tra độ tương phản
trên giao diện cuối cùng; phép tính giả định một `background.paper` đục bên dưới lớp nền bán trong suốt.

`color` của một alert sẽ ghi đè diện mạo của nó; `severity` vẫn chọn ý nghĩa
và biểu tượng của nó. Ví dụ: `<Alert severity="warning" color="error">`
sử dụng bảng màu error kèm biểu tượng warning. Hãy dùng cả văn bản lẫn màu sắc
để giải thích trạng thái.

## Kiểu chữ {#typography}

Prism định nghĩa ba họ phông chữ (`typography.fontFamily` trong
`@omnitron-dev/prism/theme`) và mặc định `CreatePrismThemeOptions.fontSize`
bằng **`16`** px (giới hạn trong khoảng `12–20`):

- **`primary`** (nội dung & UI): `'"Nunito Sans Variable", "Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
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

Áp dụng qua `<Typography>` hoặc `sx`:

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## Khoảng cách {#spacing}

`spacing: 8` nghĩa là `theme.spacing(N) === 8 × N` pixel. Cú pháp
viết tắt `sx` diễn giải các số theo đơn vị khoảng cách:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Quy ước: sử dụng đơn vị khoảng cách (`p: 2`) thay vì giá trị pixel
(`p: '16px'`) — giúp giữ nhịp bố cục nhất quán và dễ tinh chỉnh.

## Hình dạng & đổ bóng {#shape--shadows}

Đặt bán kính bo góc cơ sở qua tùy chọn `borderRadius` (một số tính bằng px) —
`createPrismTheme({ borderRadius: 8 })`. Giá trị này xuất hiện dưới dạng `theme.shape.borderRadius`
trên MUI theme kết quả. Đổ bóng sử dụng bộ tuple `shadows` 25 bước tiêu chuẩn của MUI
được tạo bởi `createShadows(primaryColor?, opacityMultiplier?)` (cộng thêm
`darkShadow` cho các bề mặt tối; `PrismTheme` **không** gắn thêm
đối tượng `customShadows`):

```typescript
// shadows[0..24] generated by createShadows():
// shadows[0] = 'none'
// shadows[1] = '0px 1px 2px 0px rgba(0, 0, 0, 0.05)'
// shadows[2] = '0px 1px 3px 0px rgba(0, 0, 0, 0.1), 0px 1px 2px -1px rgba(0, 0, 0, 0.1)'
```

Sử dụng `<Paper elevation={N}>` hoặc `sx={{ boxShadow: 2 }}` để chọn một bước từ
`theme.shadows`. `@omnitron-dev/prism/theme` cũng xuất các hàm trợ giúp màu sắc và mixin
bao gồm `generateColorScale`, `invertColorScale`, `getContrastRatio`,
`getContrastText`, `lighten`, `darken`, `mix`, `hexToRgbChannel`, `cssVarRgba`,
`PRESET_INHERENT_MODE`, `PRESET_DISPLAY_NAMES`, `getPresetDisplayName`,
`syntaxHighlightStyles`, và các keyframe hoạt ảnh (`spinKeyframes`,
`pulseKeyframes`, `shimmerKeyframes`, `fadeInKeyframes`, `slideUpKeyframes`).

## Chế độ tối {#dark-mode}

Prism biên dịch cả hai bảng màu của MUI. Một component sử dụng biến CSS cho
màu sắc và `theme.applyStyles('dark', styles)` cho các quy tắc dành riêng cho bảng màu;
nó không nên chọn kiểu hiển thị dựa vào `theme.palette.mode`.

`PrismProvider` hỗ trợ ba mô hình quyền sở hữu rõ ràng:

| Bên sở hữu | Cấu hình Provider | Cập nhật tùy chọn |
| --- | --- | --- |
| Cài đặt ứng dụng | Không có prop chế độ | `usePrismContext().setMode()` hoặc settings store |
| Component cha | `mode` và `onModeChange` | Component cha cập nhật prop được kiểm soát |
| Tùy chọn trang web | `modeStorageKey` và tùy chọn `defaultMode` | `usePrismContext().setMode()`; MUI gốc lưu trữ và đồng bộ giá trị này |

Không kết hợp `mode` với `modeStorageKey`. Lựa chọn được kiểm soát không bao giờ ghi
vào settings store toàn cục của Prism. Tùy chọn này là `light`, `dark` hoặc `system`;
`theme.palette.mode` là bảng màu đã được phân giải. `toggleMode()` chọn bảng màu
đối lập đã được phân giải, trong khi `setMode('system')` khôi phục việc theo dõi hệ điều hành.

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

`PrismProvider` chấp nhận prop `appearance` cho các biểu mẫu nơi người dùng muốn
xem trước thay đổi về màu sắc, độ tương phản, bộ cài sẵn hoặc cỡ chữ trước khi chọn **Save**. Hãy giữ
bản nháp trong biểu mẫu. Chỉ truyền các trường đang được xem trước, và truyền `mode`
riêng biệt khi xem trước chế độ sáng hoặc tối. **Cancel** xóa bản nháp và
khôi phục giao diện đã lưu. Tải lại trang cũng sẽ hủy bản nháp.

Để lưu tùy chọn từ xa, hãy đợi máy chủ chấp nhận bản nháp, sau đó
áp dụng các giá trị đã xác nhận bằng `useSettingsStore.getState().updateSettings(values)`.
Nếu lưu thất bại, hãy giữ lại bản nháp để thử lại. [Mã nguồn Provider](https://github.com/omnitron-dev/omni/blob/v0.4.42/packages/prism/src/core/provider.tsx)

### Ngăn chặn nhấp nháy sai giao diện (SSR) {#flash-of-wrong-theme-prevention-ssr}

Sử dụng cùng một cấu hình `PrismProvider` (`modeStorageKey` và `defaultMode`)
trong layout phía máy chủ và cây phía client, đồng thời render `PrismThemeScript` trước
nội dung hiển thị. Thành phần này sử dụng `InitColorSchemeScript` của MUI và bộ chọn thực tế
của provider; không thêm bootstrap trang web riêng, trình lắng nghe storage hay bảng màu CSS khác.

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
tùy chọn đã lưu trước khi React tải. Giá trị mặc định `system` tường minh cũng phát ra
một CSS media fallback cho trình đọc không có JavaScript hoặc quyền truy cập storage. Các tùy chọn
light/dark tường minh và các chế độ cưỡng bức được ưu tiên cao hơn. Script chấp nhận một
CSP `nonce`; khi render bên ngoài provider, hãy truyền `attribute` tương ứng.

Trong một bộ render có thu thập style như Lumen, Prism cũng cung cấp một quy tắc nền
mức ưu tiên thấp cho bộ chọn class hoặc thuộc tính dữ liệu tiêu chuẩn. Với màu nền bảng màu
dạng giá trị thực (literal), trình duyệt có thể vẽ chế độ đã lưu trước khi CSS bên ngoài
tải xong. Màu nền biểu diễn dưới dạng biến CSS vẫn cần định nghĩa của nó.
Hãy cho phép cùng một nonce trong cả chính sách script và style. Style riêng của trang web
sẽ được ưu tiên cao hơn.

Để kiểm chứng lần vẽ đầu tiên, hãy chọn Dark trên một hệ thống đang dùng Light, trì hoãn CSS bên ngoài
và tải lại trang. Kiểm tra màu nền của tài liệu trước khi mô-đun client đầu tiên
chạy. Lặp lại với tùy chọn đảo ngược và với chế độ System được chọn.

Đối với bảng màu của ứng dụng, hãy truyền `themeOverrides={({ mode }) => ({ palette: ... })}`.
Factory sẽ đánh giá callback đó cho **cả hai** chế độ cụ thể, không bao giờ là `system`.
Giữ các định nghĩa kiểu chữ và component dùng chung độc lập với chế độ của callback đó.
Các style của component sử dụng `theme.vars` và `theme.applyStyles()` để markup ban đầu
trên máy chủ và client luôn ổn định.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Bộ cài sẵn {#presets}

Các bảng màu được tinh chỉnh sẵn cho những phong cách thẩm mỹ phổ biến. Chọn một bộ theo tên qua
tùy chọn `preset`:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Các bộ cài sẵn khả dụng (`PRESET_NAMES`): `default-light`, `default-dark`,
`luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`,
`minimal`. Mỗi bộ cài sẵn cung cấp cặp bảng màu sáng và tối. Bản sắc thị giác của nó
không thay thế chế độ đã chọn. Hãy chọn một bộ cài sẵn, rồi xếp chồng thêm
`primaryColor`, `borderRadius` và `density` lên trên.

## Mật độ {#density}

Ba mức mật độ điều chỉnh khoảng cách + kiểu chữ + kích thước điều khiển:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Bảng, danh sách, biểu mẫu, hộp thoại tự động phản hồi theo. Hữu ích cho
các giao diện quản trị giàu thông tin.

## Mixins {#mixins}

Các hàm trợ giúp style tái sử dụng được (hầu hết là các hàm trả về một `CSSObject` để bạn
spread vào `sx`):

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

Các mixin tích hợp sẵn (các khóa trên đối tượng `mixins`):

| Mixin | Hiệu ứng |
| --- | --- |
| `textGradient(direction, ...colors)` | Tô màu chữ chuyển sắc (gradient) |
| `bgGradient({ direction, colors, ... })` | Nền chuyển sắc tuyến tính |
| `bgBlur({ blur, color })` | Làm mờ nền phía sau (backdrop blur) |
| `borderGradient({ color, borderWidth, borderRadius })` | Viền chuyển sắc |
| `maxLine({ lines, lineHeight })` | Cắt bớt nhiều dòng kèm dấu ba chấm |
| `scrollbarStyles(theme, { autoHide: true })` | Thanh cuộn gốc theo giao diện; hiện khi hover/focus trên thiết bị con trỏ chính xác |
| `hideScrollX` / `hideScrollY` | Bộ chứa ẩn thanh cuộn (dạng đối tượng) |

(Các hàm trợ giúp thanh cuộn/cắt chữ độc lập cũng được xuất theo tên:
`customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`,
`multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

## Ghi đè giao diện thành phần {#components-theme-overrides}

Truyền các ghi đè component MUI thô qua tùy chọn `overrides`:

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

Hữu ích để thực thi các quy ước trên toàn dự án (ví dụ: "tất cả
nút đều dùng dạng contained, không viết hoa toàn bộ").

## Xuất biến CSS {#css-variables-export}

Đối với các component và CSS xung quanh một Prism provider, hãy sử dụng các biến do
MUI phát ra, chẳng hạn như `var(--prism-palette-primary-main)`. Chúng tuân theo bảng màu
đang hoạt động và tiền tố đã cấu hình mà không cần một trình tạo giao diện khác.

`generateCssVariables(theme, config)` ánh xạ một bảng màu đã phân giải đơn lẻ thành một
từ điển biến riêng cho các bên tiêu thụ không dùng MUI:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

Kết quả trả về là một đối tượng, không phải chuỗi stylesheet. Trên trình duyệt, API này cũng
cài đặt phần ánh xạ đó vào tài liệu. Nó không cung cấp cặp bảng màu SSR
hay thay thế `PrismThemeScript`; không chạy nó như một bên sở hữu chế độ thứ hai bên cạnh
provider.

## Các mẫu cần tránh {#anti-patterns}

- **Mã màu hex cứng trong các component.** Hãy dùng
  `theme.palette.X` / `sx={{ color: 'primary.main' }}` để chế độ tối
  và việc chuyển đổi giao diện hoạt động đúng.
- **Dùng `px` ở mọi nơi.** Hãy dùng đơn vị khoảng cách; dùng `rem` tương đối cho
  kiểu chữ.
- **Nhiều `<ThemeProvider>` trong cùng một cây.** Gây nhầm lẫn
  tính kế thừa và trùng lặp các quy tắc `CssBaseline`.
- **Dùng `styled()` riêng cho từng component chỉ để đặt màu dùng một lần.** Ưu tiên `sx`
  cho các trường hợp dùng một lần; dùng `styled()` cho các mẫu lặp lại.
- **Các bên sở hữu chế độ cạnh tranh nhau.** Chọn settings store, component cha được kiểm soát
  hoặc cơ chế lưu trữ gốc của trang web; không thêm trình lắng nghe storage/media riêng cho từng trang.
- **Các bộ chọn anh em `:not(:first-of-type)` / `:nth-of-type`
  trong `styleOverrides`.** MUI v9 đã bỏ mẫu of-type cũ
  để chuyển sang các class vị trí tường minh
  (`firstButton` / `middleButton` / `lastButton` trên
  `ToggleButtonGroup`, và các thẻ tương tự trên các component
  nhóm khác). Dạng of-type âm thầm sai lệch ngay khi
  người dùng thêm phần tử bọc hoặc fragment; bộ chọn vị trí con
  (`:first-child` / `:last-child` / `:nth-child`) là
  giải pháp thay thế tổng quát khi không có class vị trí.
- **Các lớp bọc `forwardRef` trong mã component.** React 19
  tự động truyền `ref` qua props — hãy khai báo
  `ref?: Ref<HTMLElement>` trên interface props và sử dụng
  trực tiếp. Không cần `forwardRef`, không cần gán thêm `displayName`.

## Nhận diện chung của Omnitron — `@omnitron-dev/prism/identity` {#omnitron-identity}

Cả Omnitron Console và trang tài liệu này đều dùng chung các token bảng màu, phần ghi đè theme MUI và biểu trưng thương hiệu vector thông qua `@omnitron-dev/prism/identity`:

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

| Thành phần export | Mục đích |
| --- | --- |
| `omnitronTheme({ mode })` | Hàm callback cho `PrismProvider.themeOverrides` trả về cặp ghi đè MUI sáng/tối và các biến CSS `--omni-*` |
| `omnitronTokens` / `omnitronCssVariables(mode)` | Các token thô về màu sắc, phông chữ, bo góc và ánh xạ biến CSS (`OmnitronColorMode`: `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | Biểu trưng SVG hỗ trợ khả năng truy cập với `state: 'idle' \| 'loading' \| 'success' \| 'error'` (tạm dừng hoạt ảnh khi ngoài vùng nhìn thấy hoặc khi bật `prefers-reduced-motion`) cùng cụm logo thương hiệu đi kèm |
| `OmnitronSplash` | Màn hình chờ tải toàn bề mặt được xây dựng xoay quanh `OmnitronMark` |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Dữ liệu hình học đường dẫn SVG thô và mã SVG tĩnh dùng cho favicon hoặc khung SSR |

## Các thành phần UI cơ bản tinh gọn — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui` là điểm truy cập MUI v9 gọn nhẹ của Prism (116
export) dành cho các ứng dụng cần những thành phần cơ bản đã được áp theme mà không phải kéo theo các gói component nặng: gói này export `PrismThemeProvider`, `useTheme`, `useMediaQuery`,
`PrismIconProvider`, `Scrollbar`, các thành phần bề mặt/nhập liệu MUI cốt lõi (`Box`, `Stack`,
`Paper`, `Button`, `IconButton`, `Typography`, `Dialog`, `Menu`, `Tooltip`, …),
và các bộ nhập ngày/giờ đã bản địa hóa (`PrismDatePicker`, `PrismTimePicker`,
`PrismDateTimePicker`, `datePickerEnUS`, `datePickerRuRU`).

## Bộ biểu tượng ứng dụng {#application-icon-families}

`PrismIconProvider` từ `@omnitron-dev/prism/icons` cung cấp bộ biểu tượng ngữ nghĩa
cho các bố cục, trình soạn thảo, đồ thị và các slot của MUI, bao gồm cả portal (`@omnitron-dev/prism/icons`
cũng export `createPrismIcon`, `DuotoneIcon` và hơn 45 biểu tượng ngữ nghĩa có tên như
`AddIcon`, `SearchIcon` và `PanelCollapseIcon`). Prop `icons` của provider này
nhận một `PrismIconSet` không bắt buộc đầy đủ; các slot còn thiếu sẽ giữ nguyên biểu tượng của provider cha hoặc biểu tượng mặc định đi kèm.
Sử dụng `Record<PrismIconName, PrismIconComponent>` để kiểm tra độ phủ tại thời điểm biên dịch cho mọi
slot, và dùng `prismIconNames` để liệt kê chúng. Các component được cung cấp đều nhận
`SvgIconProps`, chuyển tiếp ref SVG và bảo toàn ngữ nghĩa khả năng truy cập của MUI.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

Ứng dụng tự cung cấp và chịu trách nhiệm bản quyền cho các tài nguyên đồ họa của mình. Provider không tải
biểu tượng từ mạng hay thay thế DOM đã render. Các slot MUI ở cấp component và prop biểu tượng truyền tường minh
được ưu tiên hơn; các provider lồng nhau sẽ kế thừa bộ biểu tượng từ lớp ngoài.

## Xem thêm {#see-also}

- [Danh mục component](./components.md) — các component được áp theme thông qua những token này
- [Bố cục](./layouts.md) — `<DashboardLayout>` đọc cấu hình mật độ hiển thị
- [Danh mục hook](./hooks-catalog.md) — `useSettingsStore`, các hook nhận biết theme
- [Tài liệu theming của MUI v9](https://mui.com/material-ui/customization/theming/) — nền tảng bên dưới
