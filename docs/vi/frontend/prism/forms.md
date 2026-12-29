---
sidebar_position: 5
id: "vi/frontend/prism/forms"
slug: "/vi/docs/frontend/prism/forms"
title: "Biểu mẫu"
description: "Biểu mẫu nhận biết schema với react-hook-form + zod + Prism Field."
locale: "vi"
canonicalId: "frontend/prism/forms"
canonicalSha256: "96380bbf404ee6ee"
---

# Biểu mẫu {#forms}

Lớp biểu mẫu của Prism sử dụng **react-hook-form** + **zod**, kết hợp với
namespace `Field` gồm các component nhập liệu gắn với RHF và một provider i18n
tùy chọn (`SchemaProvider`) cho các thông báo xác thực đã được bản địa hóa.

Hệ thống **không** tự suy luận trường từ schema. Bạn viết một schema zod,
kết nối nó vào `useForm` thông qua `zodResolver`, và đặt các component `Field.*`
được định danh bằng `name`. Quá trình xác thực chạy qua resolver; mỗi `Field`
tự đọc lỗi của mình từ trạng thái react-hook-form và hiển thị lỗi đó ngay tại chỗ.

## Các thành phần {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="vi" />

1. **Một schema zod** — nguồn chân lý duy nhất cho cấu trúc dữ liệu + quy tắc
   xác thực, được kết nối thông qua `zodResolver`.
2. **react-hook-form** — `useForm` + `FormProvider` quản lý trạng thái biểu mẫu.
   Các component `Field.*` gọi `useFormContext()` ở bên trong, vì vậy chúng phải
   được render bên trong `<FormProvider>`.
3. **Các component `Field.*`** — các thành phần nhập liệu gắn với RHF thuộc
   namespace `Field`, được định danh bằng `name`.

`Field` được export từ thư mục gốc của package và từ subpath `components`.
`zodResolver` đến từ `@hookform/resolvers/zod` — đây là một dependency của
Prism nhưng **không** được re-export, nên hãy import trực tiếp từ gói đó
(đây cũng là cách import mà các block của Prism đang sử dụng):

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

:::note{title="FormAlert nhận thông báo qua children"}
`<FormAlert>` không nhận prop `error`. Nội dung thông báo chính là `children`
của nó. Lỗi của react-hook-form là các đối tượng `FieldError`, vì vậy hãy
truyền `errors.root.message` (một chuỗi), chứ không phải bản thân đối tượng
lỗi. Xem phần [Hiển thị lỗi](#error-display) bên dưới.
:::

## Thông báo xác thực được bản địa hóa (tùy chọn) {#localized-validation-messages-optional}

`SchemaProvider` **không** nhận prop `schema` và **không** điều khiển việc
render trường. Nó cung cấp một context i18n — gồm hàm dịch `t`, giá trị `locale`
và tùy chọn ghi đè `messages` — để tạo ra một bộ trình dựng schema zod đã được
dịch sẵn. Bạn đọc chúng bằng `useSchema()`, hàm này trả về `{ t, locale, schema }`,
rồi kết hợp schema biểu mẫu từ các helper `schema.*` để thông báo lỗi xác thực
hiển thị đúng ngôn ngữ.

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
`nullableInput()` và `confirm()` — mỗi trình dựng đều chấp nhận ghi đè thông báo
cho từng lần gọi. Nếu không dùng thư viện i18n, bạn vẫn có thể lấy các thông báo
tiếng Anh mặc định thông qua factory độc lập:

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` là biến thể không ném lỗi — nó trả về `null` khi ở ngoài
provider, dành cho các component có thể render trong cả hai trường hợp.

## Các loại trường {#field-types}

Mỗi control là một thành viên của namespace `Field`. Mọi trường đều nhận `name`
(đường dẫn RHF), đọc lỗi tương ứng từ react-hook-form và render thông báo lỗi
nội tuyến ngay bên dưới control. Hầu hết đều chuyển tiếp các prop bổ sung xuống
component MUI bên dưới; các trường dạng văn bản cũng chấp nhận prop `rules`
tùy chọn (`RegisterOptions` của react-hook-form) cho xác thực nội tuyến.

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
| `Field.Text` | ô nhập văn bản | `TextField` của MUI; `type`, `multiline`, `rows` được truyền thẳng xuống |
| `Field.Number` | ô nhập số | `min`/`max`/`decimals`/`allowNegative`; lưu giá trị kiểu `number` |
| `Field.Select` | danh sách thả xuống | `options: { value, label, disabled? }[]` + `placeholder` |
| `Field.Checkbox` | hộp kiểm | `label`, `helperText`, `indeterminate` |
| `Field.Switch` | công tắc bật/tắt | `label`, `labelPlacement` |
| `Field.Radio` | nhóm nút radio | `options: { value, label, disabled? }[]`, `row` |
| `Field.Autocomplete` | ô chọn có tìm kiếm | `options`, `loading`, `noOptionsText` |
| `Field.MultiSelect` | chọn nhiều kèm chip | `options`, `maxSelections`, `limitTags` |
| `Field.Rating` | đánh giá sao | `showValue` |
| `Field.Slider` | thanh trượt phạm vi | `showValue`, `unit`, `formatValue` |
| `Field.DatePicker` | bộ chọn ngày (MUI X) | lưu chuỗi ISO; `minDate`/`maxDate`/`disablePast` |
| `Field.TimePicker` | bộ chọn giờ (MUI X) | |
| `Field.DateTimePicker` | bộ chọn ngày-giờ kết hợp (MUI X) | |
| `Field.MultiCheckbox` | nhóm hộp kiểm | |
| `Field.MultiSwitch` | nhóm công tắc | |
| `Field.Code` | ô nhập OTP / PIN | `length`, `type` |
| `Field.Upload` | vùng kéo thả tải tệp | `multiple`, `thumbnail`; giá trị là `File`/`File[]`/URL; quản lý một object URL cho mỗi `File` đang hoạt động (thu hồi khi thay thế/xóa/unmount) và loại bỏ các lượt thả bất đồng bộ lỗi thời sau khi form/field/value/disabled thay đổi |
| `Field.UploadBox` | hộp tải tệp nhỏ gọn | Dùng chung vòng đời object URL và cơ chế bảo vệ chống lượt thả lỗi thời |
| `Field.UploadAvatar` | tải ảnh đại diện hình tròn | Dùng chung vòng đời object URL và cơ chế bảo vệ chống lượt thả lỗi thời |
| `Field.Phone` | số điện thoại quốc tế | `defaultCountry`, `preferredCountries` |
| `Field.CountrySelect` | bộ chọn quốc gia | |
| `Field.Editor` | trình soạn thảo văn bản đa dạng thức | phương án dự phòng textarea hoặc tùy chỉnh |
| `Field.CustomEditor` | trình soạn thảo headless | render-prop |

Đối với các phần đầu trang hẹp, hãy đặt chiều rộng giới hạn và nhãn hỗ trợ
tiếp cận cho trường. Từ Prism 0.4.13, theme sẽ tự động cắt gọn giá trị đã chọn
bị dài trước biểu tượng chevron theo cả hai hướng đọc. Menu vẫn hiển thị đầy đủ
lựa chọn. Hãy giữ các icon hoặc chip của giá trị tùy chỉnh bên trong phần tử con
riêng của nó để nút kích hoạt giữ nguyên bố cục dòng.

(Select / Radio / MultiSelect / Autocomplete nhận mảng `options`; chúng
**không** nhận các thẻ con `<MenuItem>`.)

Đối với các input chưa có wrapper `Field.*`, hãy dùng `<Controller>` (hoặc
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
- **`onSubmit`** — cho biểu mẫu ngắn, trải nghiệm ít gián đoạn
- **`onTouched`** — phù hợp cho đa số trường hợp; người dùng chỉ thấy lỗi sau
  khi đã tương tác với trường
- **`onChange`** — chỉ dùng cho thanh đo độ mạnh mật khẩu hoặc các trường hợp
  xem trước trực tiếp

## Hiển thị lỗi {#error-display}

<PrismExample example="alert" hydrate="visible" locale="vi" />

### Lỗi nội tuyến theo từng trường {#inline-per-field}

Mọi component `Field.*` đều tự động render thông báo lỗi ngay bên dưới ô nhập
khi `form.formState.errors[name]` được thiết lập — nó đọc `fieldState.error` từ
`<Controller>` bên trong và đưa thông báo vào `helperText` của control MUI
(với `error`, `aria-invalid` và `aria-describedby` được gắn sẵn). Không cần
viết thêm markup.

### Lỗi ở cấp độ biểu mẫu {#form-level}

Đối với các lỗi ở cấp gốc (từ chối từ phía máy chủ, lỗi quy tắc nghiệp vụ),
hãy dùng `<FormAlert>`. Đây là bề mặt hiển thị nội tuyến chuẩn của nền tảng cho
các lỗi cấp biểu mẫu (theo chính sách Error-UX: lỗi biểu mẫu hiển thị nội tuyến
qua `FormAlert`, sự kiện nền hiển thị qua toast). Thông báo được truyền vào dưới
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
| `children` | `ReactNode` | — | Nội dung cảnh báo — thông báo lỗi được đặt tại đây |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | Tiêu đề tùy chọn phía trên thông báo |
| `onClose` | `() => void` | — | Render nút đóng (×); nên dùng để xóa lỗi |
| `autoScroll` | `boolean` | `true` | Cuộn cảnh báo vào vùng nhìn thấy khi mount |
| `sx` | `SxProps` | — | Ghi đè style |

Component này thiết lập `role="alert"` + `aria-live="assertive"` để trình đọc
màn hình thông báo lỗi ngay lập tức, đồng thời tự động cuộn vào vùng nhìn thấy
để lỗi nằm ngoài khung hình không bị bỏ sót.

**Hiển thị lỗi biểu mẫu nội tuyến, không dùng toast** — toast sẽ tự biến mất;
người dùng cần lỗi luôn hiển thị trong khi họ sửa lại trường nhập liệu.

### Hợp nhất lỗi xác thực từ máy chủ {#server-validation-merging}

Lỗi RPC trên trình duyệt trả về dưới dạng `TitanError` / `NetronError` (với
`code`, `httpStatus` và `details`, trong đó lỗi xác thực từ máy chủ mang theo
`details.validationErrors` — một mảng gồm các phần tử `{ path, message, code }`):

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

Lỗi máy chủ theo từng trường sẽ được gán vào đúng component `Field.*` tương ứng
giống hệt như lỗi phía client — không cần luồng UI đặc biệt; trường sẽ tự động
render chúng nội tuyến.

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
| `isDirty` | Ít nhất một trường đã thay đổi so với giá trị mặc định |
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

Schema phải chấp nhận cấu trúc có điều kiện. `z.discriminatedUnion` là cách triển
khai gọn gàng nhất:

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

Schema cho mảng trường:

```typescript
items: z.array(z.object({
  label: z.string().min(1),
  value: z.string().min(1),
})).min(1, 'At least one item required').max(10),
```

## Biểu mẫu nhiều bước {#multi-step-wizards}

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

`form.trigger(name)` xác thực một tập con các trường — cho phép bạn kiểm soát
nút "Tiếp theo" mà không cần thực hiện submit toàn bộ biểu mẫu. (Các component
từng bước đọc trạng thái thông qua `useFormContext()`, nên không cần truyền prop
`form`.)

## Các mẫu phổ biến {#patterns}

### Bật/tắt hiển thị mật khẩu {#password-visibility-toggle}

`usePasswordVisibility()` trả về `{ visible, toggle, show, hide, type }` — chỉ
gồm trạng thái và hàm xử lý, **không** render sẵn nút bấm. Hãy tự cung cấp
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

Dành cho các kiểm tra như "email này đã được sử dụng chưa?":

```typescript
const Schema = z.object({
  email: z.string().email()
    .refine(async (email) => !(await isEmailTaken(email)), {
      message: 'Email already taken',
    }),
});
```

Hãy sử dụng `mode: 'onBlur'` — nếu chạy ở mỗi lần nhấn phím sẽ tạo tải liên tục
lên máy chủ.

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

Mọi `Field.*` đều:
- Có thẻ `<label>` đúng ngữ nghĩa (thông qua `TextField` / `FormControlLabel` của MUI).
- Thiết lập `aria-invalid` khi đang ở trạng thái lỗi.
- Thiết lập `aria-describedby` liên kết tới thông báo hướng dẫn/lỗi.
- Thiết lập `aria-required` khi truyền `required`.
- Hỗ trợ điều hướng bằng bàn phím một cách tự nhiên.

Đối với các control tùy chỉnh gắn qua `<Controller>`, hãy tuân thủ cùng quy ước
này — truyền các prop `error` + `helperText` ánh xạ tới các thuộc tính ARIA.

## Những điều cần tránh {#anti-patterns}

- **Trộn lẫn trường controlled và uncontrolled.** Chọn một cách (`Field.*` được
  điều khiển qua react-hook-form) và dùng nhất quán.
- **Dùng `mode: 'onChange'` cho mọi thứ.** Gây khó chịu cho trải nghiệm người
  dùng vì thấy lỗi trước khi nhập xong. Hãy dùng `onTouched` hoặc `onSubmit`.
- **Dùng toast cho lỗi biểu mẫu.** Hãy dùng `<FormAlert>` nội tuyến (truyền
  thông báo qua children).
- **Truyền đối tượng `error` vào `<FormAlert>`.** Component này không có prop
  `error` — hãy truyền chuỗi thông báo qua children.
- **Kỳ vọng `SchemaProvider` tự xác thực hoặc render trường.** Nó chỉ cung cấp
  thông báo đã bản địa hóa; việc xác thực vẫn do `zodResolver` đảm nhiệm.
- **Tự thêm xác thực HTML5 chồng lên zod.** Hãy chọn zod; các thuộc tính HTML5
  suy ra từ schema chỉ nhằm hỗ trợ tiện ích thao tác.
- **Xác thực bất đồng bộ lại sau mỗi lần nhấn phím.** Hãy debounce hoặc chuyển
  sang `onBlur`.
- **Lưu trạng thái biểu mẫu trong global store.** Hãy dùng react-hook-form cho
  trạng thái biểu mẫu; chỉ đưa ra ngoài các giá trị cuối cùng sau khi đã gửi.

## Xem thêm {#see-also}

- [Danh mục Components / Field](./components.md#field) — API của `Field`
- [Danh mục Hooks](./hooks-catalog.md) — `usePasswordVisibility`,
  `useFocusTrap`, v.v.
- [Blocks / AuthBlock](./blocks.md#authblock) — luồng đăng nhập dựng sẵn
- [Tài liệu zod](https://zod.dev/) — cách viết schema
- [react-hook-form](https://react-hook-form.com/) — quản lý trạng thái biểu mẫu
