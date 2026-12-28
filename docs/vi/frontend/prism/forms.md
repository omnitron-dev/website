---
sidebar_position: 5
id: "vi/frontend/prism/forms"
slug: "/vi/docs/frontend/prism/forms"
title: "Biểu mẫu"
description: "Biểu mẫu nhận biết schema với react-hook-form + zod + Prism Field."
locale: "vi"
canonicalId: "frontend/prism/forms"
canonicalSha256: "a8777054ba8720ce"
---

# Biểu mẫu {#forms}

Tầng biểu mẫu của Prism là **react-hook-form** + **zod**, cùng với namespace `Field`
chứa các component nhập liệu gắn với RHF và một provider i18n tùy chọn
(`SchemaProvider`) cho các thông báo xác thực được bản địa hóa.

**Không** có cơ chế suy diễn trường tự động từ schema. Bạn viết một zod schema,
kết nối vào `useForm` thông qua `zodResolver`, và đặt các component `Field.*`
được định danh bằng `name`. Việc xác thực chạy qua resolver; mỗi `Field` tự
đọc lỗi của nó từ trạng thái của react-hook-form và render lỗi đó nội tuyến.

## Các thành phần {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="vi" />

1. **Một zod schema** — nguồn chân lý cho cấu trúc + xác thực, được kết nối
   thông qua `zodResolver`.
2. **react-hook-form** — `useForm` + `FormProvider` quản lý trạng thái biểu mẫu.
   Các component `Field.*` gọi `useFormContext()` ở bên trong, vì vậy chúng phải
   được render bên trong một `<FormProvider>`.
3. **Các component `Field.*`** — các input gắn với RHF từ namespace `Field`,
   được định danh bằng `name`.

`Field` được export từ root của package và từ subpath `components`.
`zodResolver` đến từ `@hookform/resolvers/zod` — đây là một dependency của Prism
nhưng **không** được re-export, vì vậy hãy import trực tiếp nó
(đây là cùng cách import mà các block của Prism sử dụng):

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
`<FormAlert>` không nhận prop `error`. Thông báo chính là `children` của nó.
Các lỗi của react-hook-form là các đối tượng `FieldError`, vì vậy hãy truyền
`errors.root.message` (một chuỗi), không truyền chính đối tượng lỗi đó. Xem
[Hiển thị lỗi](#error-display) bên dưới.
:::

## Thông báo xác thực được bản địa hóa (tùy chọn) {#localized-validation-messages-optional}

`SchemaProvider` **không** nhận prop `schema` và **không** điều khiển việc
render trường. Nó cung cấp một i18n context — một hàm dịch `t`, một `locale`,
và các giá trị ghi đè `messages` tùy chọn — để tạo ra một tập các trình tạo
zod schema đã được dịch sẵn. Đọc chúng bằng `useSchema()`, hàm trả về
`{ t, locale, schema }`, và kết hợp schema biểu mẫu của bạn từ các helper
`schema.*` để các lỗi xác thực được xuất ra theo ngôn ngữ đã bản địa hóa.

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

Helper `schema` cung cấp các trình tạo như `email()`, `phone()`,
`date()` / `dateOptional()`, `boolean()` / `booleanOptional()`,
`editor()`, `file()` / `fileOptional()` / `files()`, `url()` /
`urlOptional()`, `password()`, `required()`, `sliderRange()`,
`nullableInput()`, và `confirm()` — mỗi hàm đều chấp nhận ghi đè thông báo
cho từng lần gọi. Nếu không có thư viện i18n, bạn vẫn có thể lấy các thông báo
tiếng Anh mặc định thông qua factory độc lập:

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` là biến thể không ném lỗi — nó trả về `null` bên ngoài
provider, dành cho các component có thể render theo cả hai cách.

## Các loại trường {#field-types}

Mỗi control là một thành viên của namespace `Field`. Mọi trường đều nhận một
`name` (đường dẫn RHF), đọc lỗi của nó từ react-hook-form, và render thông báo
lỗi nội tuyến bên dưới control. Hầu hết truyền các prop bổ sung xuống
component MUI bên dưới; các trường dạng văn bản cũng chấp nhận prop `rules`
tùy chọn (react-hook-form `RegisterOptions`) để xác thực nội tuyến.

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
| `Field.Text` | ô nhập văn bản | MUI `TextField`; `type`, `multiline`, `rows` được truyền thẳng |
| `Field.Number` | ô nhập số | `min`/`max`/`decimals`/`allowNegative`; lưu một `number` |
| `Field.Select` | danh sách thả xuống | `options: { value, label, disabled? }[]` + `placeholder` |
| `Field.Checkbox` | hộp kiểm | `label`, `helperText`, `indeterminate` |
| `Field.Switch` | công tắc bật/tắt | `label`, `labelPlacement` |
| `Field.Radio` | nhóm nút chọn đơn | `options: { value, label, disabled? }[]`, `row` |
| `Field.Autocomplete` | chọn có tìm kiếm | `options`, `loading`, `noOptionsText` |
| `Field.MultiSelect` | chọn nhiều với chip | `options`, `maxSelections`, `limitTags` |
| `Field.Rating` | đánh giá sao | `showValue` |
| `Field.Slider` | thanh trượt phạm vi | `showValue`, `unit`, `formatValue` |
| `Field.DatePicker` | bộ chọn ngày (MUI X) | lưu chuỗi ISO; `minDate`/`maxDate`/`disablePast` |
| `Field.TimePicker` | bộ chọn giờ (MUI X) | |
| `Field.DateTimePicker` | bộ chọn ngày-giờ kết hợp (MUI X) | |
| `Field.MultiCheckbox` | nhóm hộp kiểm | |
| `Field.MultiSwitch` | nhóm công tắc | |
| `Field.Code` | nhập OTP / PIN | `length`, `type` |
| `Field.Upload` | tải lên kéo thả | `multiple`, `thumbnail`; giá trị là `File`/`File[]`/URL |
| `Field.UploadBox` | hộp tải lên gọn | |
| `Field.UploadAvatar` | tải lên ảnh đại diện hình tròn | |
| `Field.Phone` | số điện thoại quốc tế | `defaultCountry`, `preferredCountries` |
| `Field.CountrySelect` | bộ chọn quốc gia | |
| `Field.Editor` | trình soạn thảo văn bản đa định dạng | fallback textarea hoặc tùy chỉnh |
| `Field.CustomEditor` | trình soạn thảo headless | render-prop |

Đối với các header hẹp, hãy cấp cho trường một chiều rộng giới hạn và một nhãn
trợ năng. Từ Prism 0.4.13, theme sẽ cắt ngắn một giá trị đã chọn dài trước
dấu mũi tên chevron theo cả hai hướng đọc. Menu vẫn hiển thị đầy đủ tùy chọn.
Giữ các biểu tượng hoặc chip cho giá trị tùy chỉnh bên trong phần tử con riêng
của nó để trigger duy trì bố cục dòng.

(Select / Radio / MultiSelect / Autocomplete nhận mảng `options`; chúng
**không** nhận các phần tử con `<MenuItem>`.)

Đối với các input không có wrapper `Field.*`, hãy dùng `<Controller>` (hoặc
`useController`) và kết nối trường theo cách thủ công:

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
- **`onSubmit`** — các biểu mẫu ngắn, UX ít cản trở
- **`onTouched`** — đa năng nhất; người dùng chỉ thấy lỗi sau khi tương tác với một trường
- **`onChange`** — chỉ dành cho các trường hợp đo độ mạnh mật khẩu hoặc xem trước trực tiếp

## Hiển thị lỗi {#error-display}

<PrismExample example="alert" hydrate="visible" locale="vi" />

### Nội tuyến theo từng trường {#inline-per-field}

Mọi component `Field.*` tự động render thông báo lỗi bên dưới input khi
`form.formState.errors[name]` được đặt — nó đọc `fieldState.error` từ
`<Controller>` bên trong và đưa thông báo vào `helperText` của control MUI
(với `error`, `aria-invalid`, và `aria-describedby` được kết nối sẵn). Không
cần thêm markup.

### Cấp độ biểu mẫu {#form-level}

Đối với các lỗi root (từ chối từ phía máy chủ, thất bại quy tắc nghiệp vụ),
hãy sử dụng `<FormAlert>`. Đây là bề mặt nội tuyến chuẩn của nền tảng cho các
lỗi cấp độ biểu mẫu (theo chính sách Error-UX: lỗi biểu mẫu hiển thị nội tuyến
qua `FormAlert`, sự kiện nền hiển thị qua toast). Thông báo được truyền dưới
dạng **children**:

```tsx
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

const submit = async (data: SignInInput) => {
  try {
    await authService.signIn(data);
  } catch (e) {
    const isAuthFailure =
      e instanceof TitanError && e.code === ErrorCode.UNAUTHORIZED;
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
| `children` | `ReactNode` | — | Phần thân cảnh báo — thông báo lỗi đặt tại đây |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | Tiêu đề tùy chọn phía trên thông báo |
| `onClose` | `() => void` | — | Render nút đóng (×); nên xóa lỗi |
| `autoScroll` | `boolean` | `true` | Cuộn cảnh báo vào vùng nhìn thấy khi mount |
| `sx` | `SxProps` | — | Ghi đè style |

Nó đặt `role="alert"` + `aria-live="assertive"` để trình đọc màn hình thông báo
ngay lập tức, và tự động cuộn vào vùng nhìn thấy để lỗi nằm ngoài màn hình
không bị bỏ sót.

**Lỗi biểu mẫu nội tuyến, không dùng toast** — toast sẽ biến mất; người dùng
cần thấy lỗi hiển thị trong khi họ sửa trường dữ liệu.

### Hợp nhất lỗi xác thực từ máy chủ {#server-validation-merging}

Các lỗi RPC trên trình duyệt trả về dưới dạng `TitanError` / `NetronError`
(với `code`, `httpStatus` và `details`, trong đó các lỗi xác thực máy chủ
mang theo `details.validationErrors` — một mảng gồm các mục `{ path, message, code }`):

```tsx
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

catch (e) {
  const validationErrors =
    e instanceof TitanError && e.code === ErrorCode.VALIDATION_ERROR
      ? (e.details?.validationErrors as Array<{ path: string; message: string }> | undefined)
      : undefined;

  if (validationErrors?.length) {
    for (const issue of validationErrors) {
      form.setError(issue.path as any, { type: 'server', message: issue.message });
    }
  } else {
    form.setError('root', { message: e instanceof Error ? e.message : 'Something went wrong' });
  }
}
```

Các lỗi máy chủ theo từng trường sẽ đi vào `Field.*` tương ứng giống hệt như
lỗi phía client — không có luồng UI đặc biệt nào; trường sẽ render chúng
nội tuyến.

## Trạng thái gửi {#submit-state}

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
| `isSubmitting` | Đang thực hiện gửi |
| `isValid` | Các giá trị hiện tại đạt schema |
| `isDirty` | Ít nhất một trường đã thay đổi so với mặc định |
| `isSubmitted` | Biểu mẫu đã được gửi ít nhất một lần |
| `isSubmitSuccessful` | Lần gửi gần nhất không ném lỗi |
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

Schema phải chấp nhận cấu trúc có điều kiện. `z.discriminatedUnion` là cách
gọn gàng để thực hiện:

```typescript
const Schema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('admin'), adminScope: z.string() }),
  z.object({ role: z.literal('user') }),
]);
```

### Mảng trường {#field-arrays}

Các component `Field.*` định danh các phần tử mảng theo đường dẫn chỉ mục
(`items.0.label`, `items.1.label`, …), vì vậy chúng kết hợp trực tiếp với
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

`form.trigger(name)` xác thực một tập con — cho phép bạn kiểm soát nút "Next"
mà không cần thực hiện gửi toàn bộ biểu mẫu. (Các component bước đọc trạng
thái qua `useFormContext()`, nên chúng không cần prop `form`.)

## Các mẫu phổ biến {#patterns}

### Bật/tắt hiển thị mật khẩu {#password-visibility-toggle}

`usePasswordVisibility()` trả về `{ visible, toggle, show, hide, type }` — chỉ
gồm trạng thái và các hàm xử lý, **không** render sẵn nút bấm. Hãy tự cung
cấp `IconButton` của riêng bạn trong `endAdornment` của trường và điều khiển
`type` của input từ hook:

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

Đối với các kiểm tra kiểu "email này đã được sử dụng chưa?":

```typescript
const Schema = z.object({
  email: z.string().email()
    .refine(async (email) => !(await isEmailTaken(email)), {
      message: 'Email already taken',
    }),
});
```

Hãy dùng `mode: 'onBlur'` — xác thực theo từng lần gõ phím sẽ gây quá tải cho
máy chủ.

### Gửi lạc quan {#optimistic-submit}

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
- Đều có `<label>` theo chương trình (thông qua `TextField` / `FormControlLabel` của MUI).
- Đặt `aria-invalid` khi ở trạng thái lỗi.
- Đặt `aria-describedby` liên kết với thông báo trợ giúp/lỗi.
- Đặt `aria-required` khi truyền `required`.
- Hỗ trợ điều hướng bằng bàn phím một cách tự nhiên.

Đối với các control tùy chỉnh được kết nối qua `<Controller>`, hãy tuân theo
cùng hợp đồng này — truyền các prop `error` + `helperText` ánh xạ tới các
thuộc tính ARIA.

## Các phản mẫu {#anti-patterns}

- **Trộn lẫn trường controlled và uncontrolled.** Chọn một cách (`Field.*` được
  điều khiển qua react-hook-form) và nhất quán với nó.
- **Dùng `mode: 'onChange'` cho mọi thứ.** Gây khó chịu về UX; người dùng thấy
  lỗi trước khi họ kịp gõ xong. Hãy dùng `onTouched` hoặc `onSubmit`.
- **Dùng toast cho lỗi biểu mẫu.** Hãy dùng `<FormAlert>` nội tuyến (truyền
  thông báo qua children).
- **Truyền đối tượng `error` vào `<FormAlert>`.** Nó không có prop `error` —
  hãy truyền chuỗi thông báo dưới dạng children.
- **Kỳ vọng `SchemaProvider` sẽ xác thực hoặc render trường.** Nó chỉ cung cấp
  các thông báo được bản địa hóa; việc xác thực vẫn do `zodResolver` đảm nhiệm.
- **Xác thực HTML5 tùy chỉnh chồng lên zod.** Hãy chọn zod; các thuộc tính
  HTML5 từ schema chỉ nhằm mục đích hỗ trợ tiện dụng.
- **Xác thực bất đồng bộ lại trên mỗi lần nhấn phím.** Hãy debounce hoặc chuyển
  sang `onBlur`.
- **Lưu trạng thái biểu mẫu trong global store.** Hãy dùng react-hook-form cho
  trạng thái biểu mẫu; chỉ nâng lên state chung các giá trị cuối cùng đã gửi.

## Xem thêm {#see-also}

- [Danh mục Component / Field](./components.md#field) — API của `Field`
- [Danh mục Hook](./hooks-catalog.md) — `usePasswordVisibility`,
  `useFocusTrap`, v.v.
- [Blocks / AuthBlock](./blocks.md#authblock) — luồng đăng nhập dựng sẵn
- [Tài liệu zod](https://zod.dev/) — viết schema
- [react-hook-form](https://react-hook-form.com/) — quản lý trạng thái biểu mẫu
