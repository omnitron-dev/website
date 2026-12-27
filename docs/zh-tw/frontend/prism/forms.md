---
sidebar_position: 5
id: "zh-tw/frontend/prism/forms"
slug: "/zh-tw/docs/frontend/prism/forms"
title: "表單"
description: "使用 react-hook-form、zod 與 Prism Field 建置具備結構定義感知的表單。"
locale: "zh-tw"
canonicalId: "frontend/prism/forms"
canonicalSha256: "9fd6ac694814f1f2"
---

# 表單 {#forms}

Prism 的表單層結合了 **react-hook-form** 與 **zod**，並提供綁定至 RHF 的 `Field` 輸入元件命名空間，以及用於在地化驗證訊息的選用 i18n 提供者（`SchemaProvider`）。

這裡**沒有**結構定義驅動的欄位推斷機制。你需要自行撰寫 zod 結構定義，透過 `zodResolver` 將其接入 `useForm`，並以 `name` 指定對應位置來放置 `Field.*` 元件。驗證會透過 resolver 執行；每個 `Field` 會從 react-hook-form 狀態中讀取自身的錯誤，並以內嵌方式呈現。

## 核心組成 {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="zh-tw" />

1. **zod 結構定義** — 資料結構與驗證規則的唯一真實來源，透過 `zodResolver` 接入。
2. **react-hook-form** — 由 `useForm` 與 `FormProvider` 掌管表單狀態。`Field.*` 元件會在內部呼叫 `useFormContext()`，因此必須在 `<FormProvider>` 內算繪。
3. **`Field.*` 元件** — 來自 `Field` 命名空間、綁定至 RHF 的輸入元件，透過 `name` 進行定址。

`Field` 從套件根目錄與 `components` 子路徑匯出。`zodResolver` 則來自 `@hookform/resolvers/zod` —— 它是 Prism 的相依套件，但**不會**被重新匯出，因此請直接匯入使用（這與 Prism 自身區塊使用的匯入方式相同）：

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

:::note{title="FormAlert 會以 children 接收訊息"}
`<FormAlert>` 不接受 `error` 屬性，訊息是透過其 `children` 傳入。react-hook-form 的錯誤為 `FieldError` 物件，因此請傳入 `errors.root.message`（字串），而非錯誤物件本身。詳見下方的[錯誤顯示](#error-display)。
:::

## 在地化驗證訊息（選用） {#localized-validation-messages-optional}

`SchemaProvider` **不**接受 `schema` 屬性，也**不**負責驅動欄位算繪。它提供一個包含翻譯函式 `t`、`locale` 以及選用 `messages` 覆寫的 i18n 上下文，藉此產生一組預先翻譯的 zod 結構定義建構器。你可以透過 `useSchema()` 讀取 `{ t, locale, schema }`，並運用 `schema.*` 輔助函式組合表單結構定義，讓驗證錯誤以在地化語言輸出。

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

`schema` 輔助物件公開了如 `email()`、`phone()`、`date()` / `dateOptional()`、`boolean()` / `booleanOptional()`、`editor()`、`file()` / `fileOptional()` / `files()`、`url()` / `urlOptional()`、`password()`、`required()`、`sliderRange()`、`nullableInput()` 與 `confirm()` 等建構器 —— 每個皆支援單次呼叫的訊息覆寫。即使沒有使用 i18n 函式庫，你仍可透過獨立工廠函式取得預設的英文訊息：

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` 是不拋出例外的變體 —— 在提供者外部呼叫時會回傳 `null`，適合在兩種情境下皆可能算繪的元件使用。

## 欄位類型 {#field-types}

每個控制項皆為 `Field` 命名空間的成員。每個欄位都接收 `name`（RHF 路徑），從 react-hook-form 讀取錯誤，並將錯誤訊息內嵌顯示於控制項下方。大多數欄位會將額外屬性透傳至底層的 MUI 元件；類文字欄位亦接受選用的 `rules` 屬性（react-hook-form 的 `RegisterOptions`）以進行內嵌驗證。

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

完整命名空間（`packages/prism/src/components/field/index.ts`）：

| 成員 | 元件 | 備註 |
| ---- | ---- | ---- |
| `Field.Text` | 文字輸入框 | MUI `TextField`；可透傳 `type`、`multiline`、`rows` |
| `Field.Number` | 數值輸入框 | `min`/`max`/`decimals`/`allowNegative`；儲存為 `number` |
| `Field.Select` | 下拉選單 | `options: { value, label, disabled? }[]` + `placeholder` |
| `Field.Checkbox` | 核取方塊 | `label`、`helperText`、`indeterminate` |
| `Field.Switch` | 切換開關 | `label`、`labelPlacement` |
| `Field.Radio` | 單選按鈕群組 | `options: { value, label, disabled? }[]`、`row` |
| `Field.Autocomplete` | 可搜尋選單 | `options`、`loading`、`noOptionsText` |
| `Field.MultiSelect` | 含標籤的多選選單 | `options`、`maxSelections`、`limitTags` |
| `Field.Rating` | 星級評分 | `showValue` |
| `Field.Slider` | 範圍滑桿 | `showValue`、`unit`、`formatValue` |
| `Field.DatePicker` | 日期選擇器（MUI X） | 儲存 ISO 字串；`minDate`/`maxDate`/`disablePast` |
| `Field.TimePicker` | 時間選擇器（MUI X） | |
| `Field.DateTimePicker` | 日期時間選擇器（MUI X） | |
| `Field.MultiCheckbox` | 核取方塊群組 | |
| `Field.MultiSwitch` | 切換開關群組 | |
| `Field.Code` | OTP / PIN 輸入框 | `length`、`type` |
| `Field.Upload` | 拖曳上傳區 | `multiple`、`thumbnail`；值為 `File`/`File[]`/URL |
| `Field.UploadBox` | 精簡上傳框 | |
| `Field.UploadAvatar` | 圓形頭像上傳 | |
| `Field.Phone` | 國際電話輸入框 | `defaultCountry`、`preferredCountries` |
| `Field.CountrySelect` | 國家選擇器 | |
| `Field.Editor` | 富文本編輯器 | textarea 備援方案或自訂實作 |
| `Field.CustomEditor` | 無頭編輯器 | render-prop 模式 |

針對狹窄的頁首空間，請為欄位設定有限寬度並提供無障礙標籤。自 Prism 0.4.13 起，佈景主題會在雙向閱讀方向下，於下拉箭頭之前截斷過長的已選值；選單本身仍會顯示完整選項。請將自訂值的圖示或標籤保留在其專屬的子元素內，以維持觸發器的單行版面配置。

（Select / Radio / MultiSelect / Autocomplete 接收 `options` 陣列，**不**接收 `<MenuItem>` 子元素。）

對於沒有 `Field.*` 包裝器的輸入元件，請降階使用 `<Controller>`（或 `useController`）手動接線欄位：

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

## 驗證模式 {#validation-modes}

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

建議選用方式：
- **`onSubmit`** — 簡短表單、低阻力的使用者體驗
- **`onTouched`** — 最泛用的選擇；使用者僅在與欄位互動後才會看到錯誤
- **`onChange`** — 僅適用於密碼強度計或即時預覽等情境

## 錯誤顯示 {#error-display}

<PrismExample example="alert" hydrate="visible" locale="zh-tw" />

### 個別欄位內嵌顯示 {#inline-per-field}

當 `form.formState.errors[name]` 被設定時，每個 `Field.*` 元件都會自動在輸入框下方算繪其錯誤訊息 —— 它會從內部的 `<Controller>` 讀取 `fieldState.error`，並將訊息餵給 MUI 控制項的 `helperText`（同時接妥 `error`、`aria-invalid` 與 `aria-describedby`）。無需任何額外標記。

### 表單層級 {#form-level}

針對根層級錯誤（伺服器端拒絕、商業規則失敗），請使用 `<FormAlert>`。它是平台上表單層級錯誤的標準內嵌顯示介面（依據錯誤體驗原則：表單失敗透過 `FormAlert` 內嵌顯示，背景事件則透過 toast 通知）。訊息透過 **children** 傳入：

```tsx
const submit = async (data: SignInInput) => {
  try {
    await authService.signIn(data);
  } catch (e) {
    form.setError('root', {
      type:    'server',
      message: e instanceof InvalidTokenError ? 'Invalid credentials' : e.message,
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

`<FormAlert>` 屬性（`packages/prism/src/components/alert/alert.tsx`）：

| 屬性 | 型別 | 預設值 | 備註 |
| ---- | ---- | ------ | ---- |
| `children` | `ReactNode` | — | 警告主體 — 錯誤訊息放置於此 |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | 訊息上方的選用標題 |
| `onClose` | `() => void` | — | 算繪關閉（×）按鈕；應於其中清除錯誤 |
| `autoScroll` | `boolean` | `true` | 掛載時自動將警告捲動至可視範圍 |
| `sx` | `SxProps` | — | 樣式覆寫 |

它會設定 `role="alert"` 與 `aria-live="assertive"`，讓螢幕閱讀器能立即播報訊息，並自動捲動至可視範圍內，確保不會遺漏頁面下方的錯誤。

**表單錯誤應採內嵌顯示，而非 toast** —— toast 會自動消失，但使用者在修正欄位時需要持續看見錯誤訊息。

### 合併伺服器端驗證錯誤 {#server-validation-merging}

```tsx
catch (e) {
  if (e instanceof ValidationError && e.fieldErrors) {
    for (const [field, message] of Object.entries(e.fieldErrors)) {
      form.setError(field as any, { type: 'server', message });
    }
  } else {
    form.setError('root', { message: 'Something went wrong' });
  }
}
```

個別欄位的伺服器錯誤會落在對應的 `Field.*` 上，表現與用戶端錯誤完全一致 —— 不需要特別的 UI 處理路徑，欄位會直接將其內嵌算繪出來。

## 送出狀態 {#submit-state}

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

| 狀態 | 意義 |
| ---- | ---- |
| `isSubmitting` | 送出正在進行中 |
| `isValid` | 目前的值通過結構定義驗證 |
| `isDirty` | 至少有一個欄位與預設值不同 |
| `isSubmitted` | 表單至少已送出過一次 |
| `isSubmitSuccessful` | 上次送出未拋出例外 |
| `submitCount` | 總送出次數 |

## 動態表單 {#dynamic-forms}

### 條件式欄位 {#conditional-fields}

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

結構定義必須能接受該條件式的資料形狀。使用 `z.discriminatedUnion` 是最簡潔的做法：

```typescript
const Schema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('admin'), adminScope: z.string() }),
  z.object({ role: z.literal('user') }),
]);
```

### 欄位陣列 {#field-arrays}

`Field.*` 元件透過索引路徑（`items.0.label`、`items.1.label` 等）定址陣列成員，因此能直接與 react-hook-form 的 `useFieldArray` 組合使用：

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

對應陣列的結構定義：

```typescript
items: z.array(z.object({
  label: z.string().min(1),
  value: z.string().min(1),
})).min(1, 'At least one item required').max(10),
```

## 多步驟精靈 {#multi-step-wizards}

<PrismExample example="stepper" hydrate="visible" locale="zh-tw" />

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

`form.trigger(name)` 會驗證部分欄位 —— 讓你在進入「下一步」前進行檢核，而無需執行完整的表單送出。（步驟元件透過 `useFormContext()` 讀取狀態，因此不需要傳入 `form` 屬性。）

## 常見模式 {#patterns}

### 切換密碼顯示狀態 {#password-visibility-toggle}

`usePasswordVisibility()` 會回傳 `{ visible, toggle, show, hide, type }` —— 僅包含狀態與處理函式，**不**會算繪任何按鈕。請在欄位的 `endAdornment` 中提供你自己的 `IconButton`，並由這個 hook 驅動輸入框的 `type`：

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

### 非同步欄位驗證 {#async-field-validation}

適用於「這個電子郵件是否已被註冊？」等檢查：

```typescript
const Schema = z.object({
  email: z.string().email()
    .refine(async (email) => !(await isEmailTaken(email)), {
      message: 'Email already taken',
    }),
});
```

請使用 `mode: 'onBlur'` —— 每次按鍵都觸發驗證會對伺服器造成過大負擔。

### 樂觀式送出 {#optimistic-submit}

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

## 無障礙支援 {#accessibility}

每個 `Field.*` 皆具備以下特性：
- 擁有程式化的 `<label>`（透過 MUI 的 `TextField` / `FormControlLabel`）。
- 處於錯誤狀態時會設定 `aria-invalid`。
- 設定連結至輔助說明或錯誤訊息的 `aria-describedby`。
- 傳入 `required` 時會設定 `aria-required`。
- 原生支援鍵盤導覽。

對於透過 `<Controller>` 接線的自訂控制項，請遵循相同的契約 —— 傳遞能對應至 ARIA 屬性的 `error` 與 `helperText` 屬性。

## 反模式 {#anti-patterns}

- **混用受控與非受控欄位。** 請擇一使用（`Field.*` 是透過 react-hook-form 進行受控管理）並貫徹一致。
- **全面使用 `mode: 'onChange'`。** 這會帶來令人困擾的使用者體驗；使用者還沒輸入完就會看到錯誤訊息。請改用 `onTouched` 或 `onSubmit`。
- **使用 toast 顯示表單錯誤。** 請改用內嵌的 `<FormAlert>`（透過 children 傳入訊息）。
- **將 `error` 物件傳遞給 `<FormAlert>`。** 它沒有 `error` 屬性 —— 請將錯誤訊息字串作為 children 傳入。
- **期待 `SchemaProvider` 執行驗證或算繪欄位。** 它僅提供在地化訊息；驗證仍由 `zodResolver` 負責。
- **在 zod 之上疊加自訂 HTML5 驗證。** 請專注使用 zod；來自結構定義的 HTML5 屬性僅用於提升操作體驗。
- **在每次按鍵時重新執行非同步驗證。** 請加上防抖（debounce）或改用 `onBlur`。
- **將表單狀態存放於全域 store。** 請使用 react-hook-form 管理表單狀態；僅在最終送出後提升並保存已送出的值。

## 延伸閱讀 {#see-also}

- [元件目錄 / Field](./components.md#field) — `Field` API 說明
- [Hooks 目錄](./hooks-catalog.md) — `usePasswordVisibility`、`useFocusTrap` 等
- [區塊 / AuthBlock](./blocks.md#authblock) — 預先建置的登入流程
- [zod 文件](https://zod.dev/) — 結構定義撰寫指南
- [react-hook-form](https://react-hook-form.com/) — 表單狀態管理
