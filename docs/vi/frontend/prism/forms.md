---
sidebar_position: 5
id: "vi/frontend/prism/forms"
slug: "/vi/docs/frontend/prism/forms"
title: "Biểu mẫu"
description: "Biểu mẫu nhận biết schema với react-hook-form + zod + Prism Field."
locale: "vi"
canonicalId: "frontend/prism/forms"
canonicalSha256: "3e8bbad2dce88ade"
---

# Biểu mẫu {#forms}

Lớp biểu mẫu của Prism gồm **react-hook-form** + **zod**, cùng với một namespace `Field` chứa các component nhập liệu gắn kết với RHF và một i18n provider tùy chọn (`SchemaProvider`) cho các thông báo xác thực đã bản địa hóa.

**Không** có cơ chế suy luận trường dựa trên schema. Bạn viết một zod schema, kết nối nó vào `useForm` thông qua `zodResolver`, và đặt các component `Field.*` được định danh bằng `name`. Quá trình xác thực chạy qua resolver; mỗi `Field` tự đọc lỗi của nó từ trạng thái của react-hook-form và hiển thị lỗi đó nội tuyến.

## Các thành phần cốt lõi {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="vi" />

1. **Một zod schema** — nguồn chân lý duy nhất cho cấu trúc + xác thực, được kết nối thông qua `zodResolver`.
2. **react-hook-form** — `useForm` + `FormProvider` quản lý trạng thái biểu mẫu. Các component `Field.*` gọi `useFormContext()` bên trong, vì vậy chúng phải được render bên trong `<FormProvider>`.
3. **Các component `Field.*`** — các input gắn kết RHF thuộc namespace `Field`, được định danh bằng `name`.

`Field` được export từ root của package và từ subpath `components`. `zodResolver` đến từ `@hookform/resolvers/zod` — đây là một dependency của Prism nhưng **không** được re-export, vì vậy hãy import trực tiếp (đây là cách import giống với các block của chính Prism):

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
`<FormAlert>` không nhận prop `error`. Thông báo chính là `children` của nó. Các lỗi của react-hook-form là các đối tượng `FieldError`, vì vậy hãy truyền `errors.root.message` (một chuỗi), không phải bản thân đối tượng lỗi. Xem phần [Hiển thị lỗi](#error-display) bên dưới.
:::

## Thông báo xác thực được bản địa hóa (tùy chọn) {#localized-validation-messages-optional}

`SchemaProvider` **không** nhận prop `schema` và **không** điều khiển việc render trường. Nó cung cấp một ngữ cảnh i18n — một hàm dịch `t`, một `locale`, và các ghi đè `messages` tùy chọn — để tạo ra một bộ trình tạo zod schema đã được dịch sẵn. Đọc chúng bằng `useSchema()`, vốn trả về `{ t, locale, schema }`, và kết hợp schema biểu mẫu của bạn từ các helper `schema.*` để các lỗi xác thực được hiển thị theo đúng ngôn ngữ đã bản địa hóa.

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

Helper `schema` cung cấp các trình tạo như `email()`, `phone()`, `date()` / `dateOptional()`, `boolean()` / `booleanOptional()`, `editor()`, `file()` / `fileOptional()` / `files()`, `url()` / `urlOptional()`, `password()`, `required()`, `sliderRange()`, `nullableInput()`, và `confirm()` — mỗi hàm đều chấp nhận ghi đè thông báo theo từng lần gọi. Nếu không dùng thư viện i18n, bạn vẫn có thể lấy các thông báo tiếng Anh mặc định thông qua factory độc lập:

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` là biến thể không ném lỗi — nó trả về `null` khi nằm ngoài provider, dành cho các component có thể render ở cả hai ngữ cảnh.

## Các loại trường {#field-types}

Mỗi control là một thành viên của namespace `Field`. Mọi trường đều nhận một `name` (đường dẫn RHF), đọc lỗi của nó từ react-hook-form, và hiển thị thông báo lỗi nội tuyến bên dưới control. Hầu hết chuyển tiếp các prop bổ sung xuống component MUI bên dưới; các trường dạng văn bản cũng chấp nhận prop `rules` tùy chọn (`RegisterOptions` của react-hook-form) cho xác thực nội tuyến.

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
| ------ | --------- | ----- |
| `Field.Text` | ô nhập văn bản | MUI `TextField`; `type`, `multiline`, `rows` được truyền thẳng |
| `Field.Number` | ô nhập số | `min`/`max`/`decimals`/`allowNegative`; lưu giá trị `number` |
| `Field.Select` | danh sách thả xuống | `options: { value, label, disabled? }[]` + `placeholder` |
| `Field.Checkbox` | hộp kiểm | `label`, `helperText`, `indeterminate` |
| `Field.Switch` | công tắc bật/tắt | `label`, `labelPlacement` |
| `Field.Radio` | nhóm nút chọn một | `options: { value, label, disabled? }[]`, `row` |
| `Field.Autocomplete` | ô chọn có tìm kiếm | `options`, `loading`, `noOptionsText`, cùng `disablePortal` và `slotProps` (ví dụ `slotProps={{ popper: { container: () => paperRef.current } }}` để giữ popup bên trong cây khả năng truy cập của modal dialog; cũng có thể import trực tiếp là `FieldAutocomplete` từ `@omnitron-dev/prism/components`) |
| `Field.MultiSelect` | chọn nhiều kèm chip | `options`, `maxSelections`, `limitTags` |
| `Field.Rating` | đánh giá sao | `showValue` |
| `Field.Slider` | thanh trượt phạm vi | `showValue`, `unit`, `formatValue` |
| `Field.DatePicker` | bộ chọn ngày (MUI X) | lưu chuỗi ISO; `minDate`/`maxDate`/`disablePast` (`PrismDatePicker`/`PrismTimePicker`/`PrismDateTimePicker` đợi mobile dialog đóng hẳn trước khi khôi phục tiêu điểm, bỏ qua các thay đổi chế độ xem khi đóng muộn, và ngăn các phán quyết `onValidityChange` lỗi thời) |
| `Field.TimePicker` | bộ chọn giờ (MUI X) | |
| `Field.DateTimePicker` | bộ chọn ngày giờ kết hợp (MUI X) | |
| `Field.MultiCheckbox` | nhóm hộp kiểm | |
| `Field.MultiSwitch` | nhóm công tắc | |
| `Field.Code` | ô nhập OTP / PIN | `length`, `type` |
| `Field.Upload` | tải lên dạng dropzone | `multiple`, `thumbnail`; giá trị là `File`/`File[]`/URL; quản lý một object URL cho mỗi `File` đang hoạt động (thu hồi khi thay thế/xóa/unmount) và loại bỏ các thao tác thả bất đồng bộ lỗi thời sau khi biểu mẫu/trường/giá trị/trạng thái disabled thay đổi. Import `FieldUpload`, `FieldUploadBox` và `FieldUploadAvatar` từ `@omnitron-dev/prism/components/field/upload` để lược bỏ các bundle bộ chọn ngày/giờ và trình soạn thảo. |
| `Field.UploadBox` | hộp tải lên gọn nhẹ | Chia sẻ cùng vòng đời object-URL và cơ chế bảo vệ chống thả tệp lỗi thời |
| `Field.UploadAvatar` | tải lên ảnh đại diện tròn | Chia sẻ cùng vòng đời object-URL và cơ chế bảo vệ chống thả tệp lỗi thời |
| `Field.Phone` | số điện thoại quốc tế | `defaultCountry`, `preferredCountries` |
| `Field.CountrySelect` | bộ chọn quốc gia | |
| `Field.Editor` | trình soạn thảo văn bản đa dạng thức | dự phòng bằng textarea hoặc tùy chỉnh |
| `Field.CustomEditor` | trình soạn thảo headless | render-prop |

Đối với các header hẹp, hãy gán cho trường một chiều rộng giới hạn và một nhãn có khả năng truy cập. Từ Prism 0.4.13, theme sẽ cắt bớt giá trị đã chọn dài trước biểu tượng chevron theo cả hai hướng đọc. Menu vẫn hiển thị đầy đủ tùy chọn. Hãy giữ các biểu tượng hoặc chip cho giá trị tùy chỉnh bên trong phần tử con riêng của nó để phần kích hoạt giữ nguyên bố cục dòng.

(Select / Radio / MultiSelect / Autocomplete nhận một mảng `options`; chúng **không** nhận các phần tử con `<MenuItem>`.)

Đối với các input không có wrapper `Field.*`, hãy dùng xuống `<Controller>` (hoặc `useController`) và kết nối trường thủ công:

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

## Các chế độ xác thực {#validation-modes}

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
- **`onSubmit`** — các biểu mẫu ngắn, trải nghiệm người dùng ít cản trở
- **`onTouched`** — đa năng nhất; người dùng chỉ thấy lỗi sau khi tương tác với một trường
- **`onChange`** — chỉ dành cho thanh đo độ mạnh mật khẩu hoặc các trường hợp xem trước trực tiếp

## Hiển thị lỗi {#error-display}

<PrismExample example="alert" hydrate="visible" locale="vi" />

### Lỗi nội tuyến theo từng trường {#inline-per-field}

Mọi component `Field.*` đều tự động hiển thị thông báo lỗi bên dưới ô nhập liệu khi `form.formState.errors[name]` được thiết lập — nó đọc `fieldState.error` từ `<Controller>` nội bộ và đưa thông báo vào `helperText` của control MUI (với `error`, `aria-invalid`, và `aria-describedby` được gắn kết sẵn). Không cần thêm markup nào khác.

### Lỗi cấp biểu mẫu {#form-level}

Đối với các lỗi ở cấp gốc (từ chối từ phía máy chủ, vi phạm quy tắc nghiệp vụ), hãy sử dụng `<FormAlert>`. Đây là bề mặt nội tuyến chuẩn của nền tảng cho các lỗi cấp biểu mẫu (theo chính sách Error-UX: lỗi biểu mẫu hiển thị nội tuyến qua `FormAlert`, sự kiện nền hiển thị qua toast). Thông báo được truyền dưới dạng **children**:

```tsx
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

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
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | Nội dung cảnh báo — thông báo lỗi được đặt tại đây |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | Tiêu đề tùy chọn phía trên thông báo |
| `onClose` | `() => void` | — | Hiển thị nút đóng (×); nên xóa lỗi khi được gọi |
| `autoScroll` | `boolean` | `true` | Cuộn cảnh báo vào khung nhìn khi mount |
| `sx` | `SxProps` | — | Ghi đè style |

Component này thiết lập `role="alert"` + `aria-live="assertive"` để trình đọc màn hình đọc thông báo ngay lập tức, và tự động cuộn vào khung nhìn để lỗi nằm bên dưới vùng hiển thị không bị bỏ sót.

**Lỗi biểu mẫu nội tuyến, không dùng toast** — toast sẽ biến mất; người dùng cần lỗi vẫn hiển thị trong khi họ sửa trường.

### Hợp nhất xác thực từ phía máy chủ {#server-validation-merging}

Qua HTTP, `HttpClient` từ chối với một `Error` thuần túy khớp với interface `HttpRefusalError` (`{ status?, code?, details? }`), trong khi `WebSocketClient` / `HttpRemotePeer` tái tạo `TitanError` (cả hai đều phơi bày các vấn đề theo trường trong `details.errors` — một mảng gồm các mục `{ path, message, code }`). Hãy dùng `errorStatus(e)` từ `@omnitron-dev/netron-browser/middleware` để trình xử lý hoạt động trên cả hai phương thức truyền tải HTTP và WebSocket:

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

Các lỗi từ máy chủ theo từng trường sẽ đổ vào đúng `Field.*` tương ứng giống hệt như lỗi phía client — không cần nhánh UI đặc biệt nào; trường sẽ tự hiển thị chúng nội tuyến.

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
| ----- | ------- |
| `isSubmitting` | Quá trình gửi đang diễn ra |
| `isValid` | Các giá trị hiện tại đạt yêu cầu của schema |
| `isDirty` | Ít nhất một trường đã thay đổi so với giá trị mặc định |
| `isSubmitted` | Biểu mẫu đã được gửi ít nhất một lần |
| `isSubmitSuccessful` | Lần gửi cuối cùng không ném lỗi |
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

Schema phải chấp nhận cấu trúc có điều kiện. `z.discriminatedUnion` là cách triển khai gọn gàng nhất:

```typescript
const Schema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('admin'), adminScope: z.string() }),
  z.object({ role: z.literal('user') }),
]);
```

### Mảng trường {#field-arrays}

Các component `Field.*` định danh phần tử trong mảng theo đường dẫn chỉ mục (`items.0.label`, `items.1.label`, …), nên chúng kết hợp trực tiếp với `useFieldArray` của react-hook-form:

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

`form.trigger(name)` xác thực một tập con các trường — cho phép bạn kiểm soát nút "Next" mà không cần thực hiện gửi toàn bộ biểu mẫu. (Các component bước đọc trạng thái qua `useFormContext()`, nên chúng không cần prop `form`.)

## Các mẫu thiết kế {#patterns}

### Bật/tắt hiển thị mật khẩu {#password-visibility-toggle}

`usePasswordVisibility()` trả về `{ visible, toggle, show, hide, type }` — chỉ gồm trạng thái và hàm xử lý, **không** render sẵn nút. Hãy tự cung cấp `IconButton` trong `endAdornment` của trường và điều khiển `type` của input từ hook:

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

Dành cho các kiểm tra kiểu "email này đã được sử dụng chưa?":

```typescript
const Schema = z.object({
  email: z.string().email()
    .refine(async (email) => !(await isEmailTaken(email)), {
      message: 'Email already taken',
    }),
});
```

Hãy dùng `mode: 'onBlur'` — xác thực trên mỗi lần nhấn phím sẽ gây quá tải cho máy chủ.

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

## Khả năng truy cập {#accessibility}

Mọi `Field.*`:
- Đều có `<label>` có thể truy cập theo lập trình (thông qua `TextField` / `FormControlLabel` của MUI).
- Thiết lập `aria-invalid` khi ở trạng thái lỗi.
- Thiết lập `aria-describedby` liên kết đến thông báo trợ giúp/lỗi.
- Thiết lập `aria-required` khi truyền `required`.
- Hỗ trợ điều hướng bàn phím nguyên bản.

Đối với các control tùy chỉnh được kết nối qua `<Controller>`, hãy tuân thủ cùng quy ước — truyền các prop `error` + `helperText` ánh xạ tới các thuộc tính ARIA.

## Các lỗi phổ biến cần tránh {#anti-patterns}

- **Trộn lẫn các trường controlled và uncontrolled.** Hãy chọn một cách (`Field.*` là controlled thông qua react-hook-form) và nhất quán với nó.
- **Dùng `mode: 'onChange'` cho mọi thứ.** Trải nghiệm người dùng khó chịu; người dùng thấy lỗi trước khi họ gõ xong. Hãy dùng `onTouched` hoặc `onSubmit`.
- **Dùng toast cho lỗi biểu mẫu.** Hãy dùng `<FormAlert>` nội tuyến (thông báo qua children).
- **Truyền đối tượng `error` cho `<FormAlert>`.** Nó không có prop `error` — hãy truyền chuỗi thông báo dưới dạng children.
- **Kỳ vọng `SchemaProvider` xác thực hoặc render trường.** Nó chỉ cung cấp các thông báo đã bản địa hóa; việc xác thực vẫn do `zodResolver` đảm nhiệm.
- **Thêm xác thực HTML5 tùy chỉnh chồng lên zod.** Hãy chọn zod; các thuộc tính HTML5 suy ra từ schema chỉ nhằm tăng tính tiện dụng.
- **Xác thực lại bất đồng bộ trên mỗi lần nhấn phím.** Hãy debounce hoặc chuyển sang `onBlur`.
- **Lưu trạng thái biểu mẫu trong global store.** Hãy dùng react-hook-form cho trạng thái biểu mẫu; chỉ đưa lên trên các giá trị cuối cùng đã gửi.

## Xem thêm {#see-also}

- [Danh mục Component / Field](./components.md#field) — API của `Field`
- [Danh mục Hook](./hooks-catalog.md) — `usePasswordVisibility`, `useFocusTrap`, v.v.
- [Blocks / AuthBlock](./blocks.md#authblock) — luồng đăng nhập dựng sẵn
- [Tài liệu zod](https://zod.dev/) — cách viết schema
- [react-hook-form](https://react-hook-form.com/) — quản lý trạng thái biểu mẫu
