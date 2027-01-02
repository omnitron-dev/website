---
sidebar_position: 5
id: "vi/frontend/prism/forms"
slug: "/vi/docs/frontend/prism/forms"
title: "Biểu mẫu"
description: "Biểu mẫu nhận biết schema với react-hook-form + zod + Prism Field."
locale: "vi"
canonicalId: "frontend/prism/forms"
canonicalSha256: "079668c46de167cf"
---

# Biểu mẫu {#forms}

Lớp biểu mẫu của Prism là **react-hook-form** + **zod**, cùng với namespace `Field`
gồm các component nhập liệu gắn với RHF và một i18n provider tùy chọn
(`SchemaProvider`) cho các thông báo xác thực đã được bản địa hóa.

**Không** có cơ chế suy luận trường tự động từ schema. Bạn viết một zod schema,
kết nối nó vào `useForm` thông qua `zodResolver`, và đặt các component `Field.*`
được định danh bằng `name`. Quá trình xác thực chạy qua resolver; mỗi `Field`
tự đọc lỗi của mình từ trạng thái của react-hook-form và hiển thị lỗi đó ngay tại chỗ.

## Các thành phần {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="vi" />

1. **Một zod schema** — nguồn chân lý duy nhất cho cấu trúc dữ liệu + quy tắc xác thực,
   được kết nối thông qua `zodResolver`.
2. **react-hook-form** — `useForm` + `FormProvider` quản lý trạng thái biểu mẫu.
   Các component `Field.*` gọi `useFormContext()` bên trong, vì vậy chúng phải
   được render bên trong một `<FormProvider>`.
3. **Các component `Field.*`** — các trường nhập liệu gắn với RHF thuộc namespace `Field`,
   được định danh bằng `name`.

`Field` được export từ root của package và từ subpath `components`.
`zodResolver` đến từ `@hookform/resolvers/zod` — đây là một dependency
của Prism nhưng **không** được re-export, vì vậy hãy import trực tiếp
(đây cũng là cách import mà các block của chính Prism sử dụng):

```tsx
import { Field } from '@omnitron-dev/prism/components';
import { FormAlert } from '@omnitron-dev/prism';
import { FormProvider, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

const SignInSchema = z.object({
  email:    z.string().email(),
  password: z.string().min(8).max(128),
  remember: z.boolean().optional(),
});

type SignInInput = z.infer<typeof SignInSchema>;

function SignInForm() {
  const form = useForm<SignInInput>({
    resolver:      zodResolver(SignInSchema),
    defaultValues: { email: '', password: '', remember: false },
  });

  const onSubmit = (data: SignInInput) => authService.signIn(data);

  return (
    <FormProvider {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)}>
        {form.formState.errors.root && (
          <FormAlert>{form.formState.errors.root.message}</FormAlert>
        )}
        <Field.Text     name="email"    label="Email"    type="email" />
        <Field.Text     name="password" label="Password" type="password" />
        <Field.Checkbox name="remember" label="Remember me" />
        <Button type="submit" disabled={form.formState.isSubmitting}>
          Sign in
        </Button>
      </form>
    </FormProvider>
  );
}
```

:::note{title="FormAlert nhận thông báo dưới dạng children"}
`<FormAlert>` không nhận prop `error`. Thông báo lỗi chính là `children`
của nó. Các lỗi trong react-hook-form là đối tượng `FieldError`, vì vậy hãy truyền
`errors.root.message` (một chuỗi), chứ không phải bản thân đối tượng lỗi. Xem
phần [Hiển thị lỗi](#error-display) bên dưới.
:::

## Thông báo xác thực được bản địa hóa (tùy chọn) {#localized-validation-messages-optional}

`SchemaProvider` **không** nhận prop `schema` và cũng **không** điều khiển việc
render trường. Nó cung cấp một ngữ cảnh i18n — gồm hàm dịch `t`, một `locale`,
và các ghi đè `messages` tùy chọn — để tạo ra một bộ trình dựng zod schema đã được
dịch sẵn. Hãy đọc chúng bằng `useSchema()`, hàm trả về `{ t, locale, schema }`,
và kết hợp schema biểu mẫu của bạn từ các helper `schema.*` để lỗi xác thực
hiển thị theo ngôn ngữ đã bản địa hóa.

```tsx
import { SchemaProvider, useSchema } from '@omnitron-dev/prism/forms';
import { useTranslation } from 'react-i18next';

function App() {
  const { t, i18n } = useTranslation();
  return (
    <SchemaProvider t={t} locale={i18n.language}>
      <SignInForm />
    </SchemaProvider>
  );
}

// inside a form, build the schema with translated messages:
function useSignInSchema() {
  const { schema } = useSchema();           // throws if no provider
  return z.object({
    email:    schema.email(),               // localized "required"/"invalid"
    password: schema.password({ minLength: 8 }),
  });
}
```

Helper `schema` cung cấp các trình dựng như `email()`, `phone()`,
`date()` / `dateOptional()`, `boolean()` / `booleanOptional()`,
`editor()`, `file()` / `fileOptional()` / `files()`, `url()` /
`urlOptional()`, `password()`, `required()`, `sliderRange()`,
`nullableInput()`, và `confirm()` — mỗi hàm đều chấp nhận ghi đè thông báo
cho từng lần gọi. Nếu không dùng thư viện i18n, bạn vẫn có thể lấy các thông báo
tiếng Anh mặc định thông qua factory độc lập:

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` là biến thể không ném lỗi — nó trả về `null` khi nằm
ngoài provider, dành cho các component có thể được render theo cả hai cách.

## Các loại trường {#field-types}

Mỗi control là một thành viên của namespace `Field`. Mọi trường đều nhận một
`name` (đường dẫn RHF), đọc lỗi của mình từ react-hook-form, và hiển thị
thông báo lỗi ngay bên dưới control. Phần lớn các trường truyền tiếp các prop bổ sung
xuống component MUI bên dưới; các trường dạng văn bản cũng chấp nhận prop `rules`
tùy chọn (kiểu `RegisterOptions` của react-hook-form) để xác thực nội tuyến.

```tsx
<Field.Text   name="title"    label="Title" />
<Field.Text   name="bio"      label="Bio" multiline rows={4} />
<Field.Text   name="email"    label="Email" type="email" />
<Field.Text   name="password" label="Password" type="password" />
<Field.Number name="age"      label="Age" min={0} max={150} />
<Field.Phone  name="phone"    label="Phone" defaultCountry="US" />
<Field.DatePicker name="dob"  label="Date of birth" />
<Field.Checkbox   name="active"     label="Active" />
<Field.Switch     name="newsletter" label="Subscribe" />
<Field.Select name="role" label="Role" options={[
  { value: 'admin', label: 'Admin' },
  { value: 'user',  label: 'User' },
]} />
<Field.Radio name="plan" label="Plan" options={[
  { value: 'free', label: 'Free' },
  { value: 'pro',  label: 'Pro' },
]} />
<Field.MultiSelect name="tags" label="Tags" options={tagOptions} />
<Field.Code   name="otp" length={6} />
<Field.Upload name="avatar" />
```

Toàn bộ namespace (`packages/prism/src/components/field/index.ts`):

| Thành viên | Component | Ghi chú |
| ---------- | --------- | ------- |
| `Field.Text` | ô nhập văn bản | MUI `TextField`; các prop `type`, `multiline`, `rows` được truyền tiếp |
| `Field.Number` | ô nhập số | `min`/`max`/`decimals`/`allowNegative`; lưu trữ giá trị kiểu `number` |
| `Field.Select` | danh sách thả xuống | `options: { value, label, disabled? }[]` + `placeholder`; sử dụng wrapper `TextField` tự đặt lại focus của Prism và hợp nhất cả dạng object lẫn dạng hàm của `slotProps.formHelperText` / `slotProps.select` |
| `Field.Checkbox` | hộp kiểm | `label`, `helperText`, `indeterminate` |
| `Field.Switch` | nút gạt | `label`, `labelPlacement` |
| `Field.Radio` | nhóm nút chọn một | `options: { value, label, disabled? }[]`, `row` |
| `Field.Autocomplete` | ô chọn có tìm kiếm | `options`, `loading`, `noOptionsText`, cùng với `disablePortal` và `slotProps` (ví dụ `slotProps={{ popper: { container: () => paperRef.current } }}` để giữ popup nằm trong cây trợ năng của hộp thoại modal; cũng có thể import trực tiếp dưới tên `FieldAutocomplete` từ `@omnitron-dev/prism/components`) |
| `Field.MultiSelect` | chọn nhiều kèm chip | `options`, `maxSelections`, `limitTags` |
| `Field.Rating` | đánh giá sao | `showValue` |
| `Field.Slider` | thanh trượt khoảng giá trị | `showValue`, `unit`, `formatValue` |
| `Field.DatePicker` | bộ chọn ngày (MUI X) | lưu chuỗi ISO; `minDate`/`maxDate`/`disablePast` (`PrismDatePicker`/`PrismTimePicker`/`PrismDateTimePicker` đợi hộp thoại di động đóng xong mới khôi phục focus, bỏ qua thay đổi chế độ xem khi đóng muộn, và ngăn kết quả `onValidityChange` bị lỗi thời) |
| `Field.TimePicker` | bộ chọn giờ (MUI X) | |
| `Field.DateTimePicker` | bộ chọn ngày-giờ kết hợp (MUI X) | |
| `Field.MultiCheckbox` | nhóm hộp kiểm | |
| `Field.MultiSwitch` | nhóm nút gạt | |
| `Field.Code` | ô nhập OTP / PIN | `length`, `type` |
| `Field.Upload` | tải lên kéo-thả | `multiple`, `thumbnail`; giá trị là `File`/`File[]`/URL; quản lý một object URL cho mỗi `File` đang hoạt động (thu hồi khi thay thế/xóa/unmount) và loại bỏ các lượt thả bất đồng bộ lỗi thời sau khi form/trường/giá trị/disabled thay đổi. Import `FieldUpload`, `FieldUploadBox` và `FieldUploadAvatar` từ `@omnitron-dev/prism/components/field/upload` để lược bỏ bundle bộ chọn ngày/giờ và trình soạn thảo. |
| `Field.UploadBox` | ô tải lên nhỏ gọn | Dùng chung vòng đời object-URL và cơ chế bảo vệ chống lượt thả lỗi thời |
| `Field.UploadAvatar` | tải lên ảnh đại diện hình tròn | Dùng chung vòng đời object-URL và cơ chế bảo vệ chống lượt thả lỗi thời |
| `Field.Phone` | số điện thoại quốc tế | `defaultCountry`, `preferredCountries` |
| `Field.CountrySelect` | bộ chọn quốc gia | |
| `Field.Editor` | trình soạn thảo văn bản đa định dạng | dự phòng bằng textarea hoặc tùy chỉnh |
| `Field.CustomEditor` | trình soạn thảo headless | render-prop |

Đối với các header hẹp, hãy đặt độ rộng giới hạn và nhãn có khả năng tiếp cận cho trường.
Từ Prism 0.4.13, theme sẽ tự động cắt gọn giá trị đã chọn quá dài trước biểu tượng
mũi tên theo cả hai hướng đọc. Menu vẫn hiển thị đầy đủ tùy chọn. Hãy giữ các icon
hoặc chip cho giá trị tùy chỉnh bên trong phần tử con riêng của nó để phần kích hoạt
giữ nguyên bố cục dòng.

(Select / Radio / MultiSelect / Autocomplete nhận một mảng `options`;
chúng **không** nhận các phần tử con `<MenuItem>`.)

Đối với các ô nhập chưa có wrapper `Field.*`, hãy dùng `<Controller>` (hoặc
`useController`) và kết nối trường thủ công:

```tsx
import Button from '@mui/material/Button';
import { useController, type Control } from 'react-hook-form';
import { DateRangePicker, formatDateString, parseDateString, useDateRangePicker } from '@omnitron-dev/prism';

type Filters = { range: { start: string | null; end: string | null } };

function RangeField({ control }: { control: Control<Filters> }) {
  const { field } = useController({ control, name: 'range', defaultValue: { start: null, end: null } });
  const picker = useDateRangePicker();
  function open() {
    picker.setStartDate(parseDateString(field.value.start));
    picker.setEndDate(parseDateString(field.value.end));
    picker.onOpen();
  }
  return (
    <>
      <Button onClick={open}>Choose dates</Button>
      <DateRangePicker {...picker} onSubmit={() => {
        field.onChange({ start: formatDateString(picker.startDate) || null, end: formatDateString(picker.endDate) || null });
        field.onBlur();
      }} />
    </>
  );
}
```

## Chế độ xác thực {#validation-modes}

```typescript
useForm({
  resolver: zodResolver(Schema),
  mode:     'onSubmit',    // default — validate on submit only
  // 'onChange'   — validate every keystroke
  // 'onBlur'     — validate when field loses focus
  // 'onTouched'  — onChange after first blur (recommended for sign-in)
  // 'all'        — onChange + onBlur
});
```

Khuyến nghị:
- **`onSubmit`** — các biểu mẫu ngắn, trải nghiệm ít gián đoạn
- **`onTouched`** — phù hợp cho hầu hết trường hợp thông thường; người dùng chỉ thấy lỗi
  sau khi đã tương tác với trường
- **`onChange`** — chỉ dùng cho thanh đo độ mạnh mật khẩu hoặc các trường hợp
  xem trước trực tiếp

## Hiển thị lỗi {#error-display}

<PrismExample example="alert" hydrate="visible" locale="vi" />

### Lỗi nội tuyến theo từng trường {#inline-per-field}

Mọi component `Field.*` tự động hiển thị thông báo lỗi bên dưới ô nhập khi
`form.formState.errors[name]` được thiết lập — nó đọc `fieldState.error` từ
`<Controller>` bên trong và đưa thông báo vào prop `helperText` của control MUI
(kèm `error`, `aria-invalid`, và `aria-describedby` đã được gắn sẵn). Không cần
thêm markup nào.

### Lỗi ở cấp biểu mẫu {#form-level}

Đối với các lỗi ở cấp root (bị máy chủ từ chối, vi phạm quy tắc nghiệp vụ), hãy dùng
`<FormAlert>`. Đây là bề mặt hiển thị nội tuyến chuẩn của nền tảng cho các lỗi cấp
biểu mẫu (theo chính sách Error-UX: lỗi biểu mẫu hiển thị nội tuyến qua `FormAlert`,
sự kiện nền hiển thị qua toast). Thông báo được truyền dưới dạng **children**:

```tsx
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

const submit = async (data: SignInInput) => {
  try {
    await authService.signIn(data);
  } catch (e) {
    const isAuthFailure = errorStatus(e) === ErrorCode.UNAUTHORIZED;
    form.setError('root', {
      type:    'server',
      message: isAuthFailure ? 'Invalid credentials' : (e instanceof Error ? e.message : 'Request failed'),
    });
  }
};

return (
  <form onSubmit={form.handleSubmit(submit)}>
    {form.formState.errors.root && (
      <FormAlert onClose={() => form.clearErrors('root')}>
        {form.formState.errors.root.message}
      </FormAlert>
    )}
    {/* fields */}
  </form>
);
```

Các prop của `<FormAlert>` (`packages/prism/src/components/alert/alert.tsx`):

| Prop | Kiểu | Mặc định | Ghi chú |
| ---- | ---- | -------- | ------- |
| `children` | `ReactNode` | — | Nội dung cảnh báo — thông báo lỗi được đặt tại đây |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | Tiêu đề tùy chọn phía trên thông báo |
| `onClose` | `() => void` | — | Hiển thị nút đóng (×); nên dùng để xóa lỗi |
| `autoScroll` | `boolean` | `true` | Tự động cuộn để đưa cảnh báo vào khung nhìn khi mount |
| `sx` | `SxProps` | — | Ghi đè style |

Component này đặt `role="alert"` + `aria-live="assertive"` để trình đọc màn hình
thông báo lỗi ngay lập tức, và tự động cuộn vào khung nhìn để lỗi nằm dưới vùng
cuộn không bị bỏ sót.

**Hiển thị lỗi biểu mẫu nội tuyến, không dùng toast** — toast sẽ tự biến mất;
người dùng cần thấy lỗi hiển thị trong khi họ sửa trường dữ liệu.

### Hợp nhất lỗi xác thực từ máy chủ {#server-validation-merging}

Qua HTTP, `HttpClient` reject với một `Error` thuần khớp với interface
`HttpRefusalError` (`{ status?, code?, details? }`), trong khi
`WebSocketClient` / `HttpRemotePeer` tái tạo `TitanError` (cả hai đều cung cấp
lỗi theo từng trường dưới `details.errors` — một mảng gồm các mục `{ path, message, code }`).
Hãy dùng `errorStatus(e)` từ `@omnitron-dev/netron-browser/middleware` để hàm xử lý
hoạt động trên cả hai giao thức truyền tải HTTP và WebSocket:

```tsx
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';
import type { HttpRefusalError } from '@omnitron-dev/netron-browser/client';

catch (e) {
  const details = (e as HttpRefusalError)?.details as
    | { errors?: Array<{ path: string; message: string }> }
    | undefined;
  const validationErrors =
    errorStatus(e) === ErrorCode.VALIDATION_ERROR ? details?.errors : undefined;

  if (validationErrors?.length) {
    for (const issue of validationErrors) {
      form.setError(issue.path as any, { type: 'server', message: issue.message });
    }
  } else {
    form.setError('root', { message: e instanceof Error ? e.message : 'Something went wrong' });
  }
}
```

Các lỗi từ máy chủ theo từng trường sẽ đi thẳng vào `Field.*` tương ứng giống hệt
như lỗi phía client — không cần nhánh UI đặc biệt nào; trường sẽ tự render lỗi nội tuyến.

## Trạng thái gửi biểu mẫu {#submit-state}

```tsx
const { formState: { isSubmitting, isValid, isDirty } } = form;

<Button
  type="submit"
  disabled={isSubmitting || !isValid || !isDirty}
  loading={isSubmitting}
>
  Save
</Button>
```

| Trạng thái | Ý nghĩa |
| ---------- | ------- |
| `isSubmitting` | Quá trình gửi đang diễn ra |
| `isValid` | Các giá trị hiện tại đạt yêu cầu của schema |
| `isDirty` | Có ít nhất một trường đã thay đổi so với giá trị mặc định |
| `isSubmitted` | Biểu mẫu đã được gửi ít nhất một lần |
| `isSubmitSuccessful` | Lần gửi gần nhất không ném ra lỗi |
| `submitCount` | Tổng số lần gửi |

## Biểu mẫu động {#dynamic-forms}

### Trường có điều kiện {#conditional-fields}

```tsx
const role = form.watch('role');

<>
  <Field.Select name="role" label="Role" options={[
    { value: 'admin', label: 'Admin' },
    { value: 'user',  label: 'User' },
  ]} />

  {role === 'admin' && (
    <Field.Text name="adminScope" label="Admin scope" />
  )}
</>
```

Schema phải chấp nhận cấu trúc có điều kiện. `z.discriminatedUnion` là cách tiếp cận
gọn gàng nhất:

```typescript
const Schema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('admin'), adminScope: z.string() }),
  z.object({ role: z.literal('user') }),
]);
```

### Mảng trường {#field-arrays}

Các component `Field.*` định danh phần tử trong mảng theo đường dẫn chỉ mục
(`items.0.label`, `items.1.label`, …), nên chúng kết hợp trực tiếp với
`useFieldArray` của react-hook-form:

```tsx
import { useFieldArray } from 'react-hook-form';

const { fields, append, remove } = useFieldArray({
  control: form.control,
  name:    'items',
});

<>
  {fields.map((field, index) => (
    <div key={field.id}>
      <Field.Text name={`items.${index}.label`} label="Label" />
      <Field.Text name={`items.${index}.value`} label="Value" />
      <IconButton onClick={() => remove(index)}>
        <DeleteIcon />
      </IconButton>
    </div>
  ))}
  <Button onClick={() => append({ label: '', value: '' })}>
    Add row
  </Button>
</>
```

Schema cho mảng:

```typescript
items: z.array(z.object({
  label: z.string().min(1),
  value: z.string().min(1),
})).min(1, 'At least one item required').max(10),
```

## Trình hướng dẫn nhiều bước {#multi-step-wizards}

<PrismExample example="stepper" hydrate="visible" locale="vi" />

```tsx
import { Stepper } from '@omnitron-dev/prism';

const Schema = z.object({
  account: z.object({ email: z.string().email(), password: z.string().min(8) }),
  profile: z.object({ name: z.string().min(1) }),
  plan:    z.enum(['free', 'pro', 'enterprise']),
});

const steps = ['account', 'profile', 'plan'] as const;

function Wizard() {
  const [step, setStep] = useState(0);
  const form = useForm({ resolver: zodResolver(Schema) });

  const next = async () => {
    // validate just this step's fields before advancing
    const ok = await form.trigger(steps[step] as any);
    if (ok) setStep(s => s + 1);
  };

  return (
    <FormProvider {...form}>
      <Stepper
        activeStep={step}
        steps={[
          { label: 'Account', description: 'Email and password' },
          { label: 'Profile', description: 'Your name' },
          { label: 'Plan' },
        ]}
      />

      {step === 0 && <AccountStep />}
      {step === 1 && <ProfileStep />}
      {step === 2 && <PlanStep />}

      <Stack direction="row" spacing={2}>
        {step > 0 && <Button onClick={() => setStep(s => s - 1)}>Back</Button>}
        {step < 2 && <Button variant="contained" onClick={next}>Next</Button>}
        {step === 2 && <Button type="submit" variant="contained">Finish</Button>}
      </Stack>
    </FormProvider>
  );
}
```

`form.trigger(name)` xác thực một tập hợp con các trường — cho phép bạn kiểm tra điều kiện
nút "Next" mà chưa cần thực hiện gửi toàn bộ biểu mẫu. (Các component của từng bước
đọc trạng thái qua `useFormContext()`, nên không cần truyền prop `form`.)

## Các mẫu thiết kế {#patterns}

### Chuyển đổi hiển thị mật khẩu {#password-visibility-toggle}

`usePasswordVisibility()` trả về `{ visible, toggle, show, hide, type }`
— chỉ gồm trạng thái và các hàm xử lý, **không** render sẵn nút bấm. Hãy tự cung cấp
`IconButton` trong `endAdornment` của trường và điều khiển `type` của ô nhập
từ hook này:

```tsx
import { usePasswordVisibility } from '@omnitron-dev/prism/hooks';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';

function PasswordField() {
  const password = usePasswordVisibility();   // { visible, toggle, type, ... }
  const value    = form.watch('password');
  const strength = getPasswordStrength(value);

  return (
    <Field.Text
      name="password"
      label="Password"
      type={password.type}                      // 'text' | 'password'
      helperText={<PasswordStrengthBar score={strength} />}
      slotProps={{
        input: {
          endAdornment: (
            <InputAdornment position="end">
              <IconButton onClick={password.toggle} aria-label="Toggle password visibility">
                {password.visible ? <VisibilityOff /> : <Visibility />}
              </IconButton>
            </InputAdornment>
          ),
        },
      }}
    />
  );
}
```

### Xác thực trường bất đồng bộ {#async-field-validation}

Đối với các bước kiểm tra kiểu "email này đã được sử dụng chưa?":

```typescript
const Schema = z.object({
  email: z.string().email()
    .refine(async (email) => !(await isEmailTaken(email)), {
      message: 'Email already taken',
    }),
});
```

Hãy dùng `mode: 'onBlur'` — xác thực ở mỗi lần gõ phím sẽ gửi quá nhiều yêu cầu lên máy chủ.

### Gửi biểu mẫu lạc quan {#optimistic-submit}

```tsx
const submit = async (data: ProfileInput) => {
  // Optimistic local update
  setLocalUser({ ...user, ...data });
  try {
    await users.update.mutateAsync(data);
  } catch (e) {
    setLocalUser(user);  // rollback
    form.setError('root', { message: 'Could not save changes' });
  }
};
```

## Khả năng tiếp cận {#accessibility}

Mỗi `Field.*`:
- Có một thẻ `<label>` được gắn theo chương trình (thông qua `TextField` / `FormControlLabel` của MUI).
- Thiết lập `aria-invalid` khi đang ở trạng thái lỗi.
- Thiết lập `aria-describedby` liên kết tới thông báo trợ giúp/lỗi.
- Thiết lập `aria-required` khi truyền `required`.
- Hỗ trợ điều hướng bằng bàn phím một cách tự nhiên.

Đối với các control tùy chỉnh được kết nối qua `<Controller>`, hãy tuân theo cùng quy ước —
truyền các prop `error` + `helperText` ánh xạ sang các thuộc tính ARIA tương ứng.

## Các mẫu nên tránh {#anti-patterns}

- **Trộn lẫn các trường controlled và uncontrolled.** Hãy chọn một cách (`Field.*` được
  kiểm soát qua react-hook-form) và nhất quán với nó.
- **Dùng `mode: 'onChange'` cho mọi thứ.** Gây trải nghiệm khó chịu; người dùng thấy lỗi
  trước khi kịp gõ xong. Hãy dùng `onTouched` hoặc `onSubmit`.
- **Dùng toast cho lỗi biểu mẫu.** Hãy dùng `<FormAlert>` nội tuyến (truyền thông báo qua
  children).
- **Truyền một đối tượng `error` vào `<FormAlert>`.** Component này không có prop `error`
  — hãy truyền chuỗi thông báo làm children.
- **Kỳ vọng `SchemaProvider` sẽ tự xác thực hoặc render trường.** Nó chỉ cung cấp
  các thông báo đã bản địa hóa; việc xác thực vẫn do `zodResolver` đảm nhiệm.
- **Tự thêm xác thực HTML5 chồng lên zod.** Hãy chọn zod; các thuộc tính HTML5 suy ra
  từ schema chỉ nhằm hỗ trợ thao tác nhập liệu thuận tiện hơn.
- **Xác thực lại bất đồng bộ sau mỗi phím bấm.** Hãy debounce hoặc chuyển sang `onBlur`.
- **Lưu trạng thái biểu mẫu trong global store.** Hãy dùng react-hook-form cho trạng thái
  biểu mẫu; chỉ đưa ra ngoài các giá trị cuối cùng đã được gửi.

## Xem thêm {#see-also}

- [Danh mục thành phần / Field](./components.md#field) — API của `Field`
- [Danh mục Hooks](./hooks-catalog.md) — `usePasswordVisibility`,
  `useFocusTrap`, v.v.
- [Blocks / AuthBlock](./blocks.md#authblock) — luồng đăng nhập dựng sẵn
- [Tài liệu zod](https://zod.dev/) — viết schema
- [react-hook-form](https://react-hook-form.com/) — quản lý trạng thái biểu mẫu
