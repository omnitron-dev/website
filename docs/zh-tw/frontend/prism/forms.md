---
sidebar_position: 5
id: "zh-tw/frontend/prism/forms"
slug: "/zh-tw/docs/frontend/prism/forms"
title: "表單"
description: "使用 react-hook-form + zod + Prism Field 建立具備結構描述感知能力的表單。"
locale: "zh-tw"
canonicalId: "frontend/prism/forms"
canonicalSha256: "96380bbf404ee6ee"
---

# 表單 {#forms}

Prism 的表單層採用 **react-hook-form** + **zod**，並搭配一組綁定 RHF 的輸入元件命名空間 `Field`，以及可選用的 i18n 提供者（`SchemaProvider`）來產生在地化的驗證訊息。

這裡**沒有**由結構描述（schema）驅動的欄位推斷機制。您需要編寫 zod schema，透過 `zodResolver` 將其接入 `useForm`，並以 `name` 指定對應的 `Field.*` 元件。驗證會透過 resolver 執行；每個 `Field` 都會從 react-hook-form 狀態讀取自身的錯誤，並以行內方式呈現。

## 核心組成 {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="zh-tw" />

1. **zod schema** — 資料形狀與驗證的單一真實來源，透過 `zodResolver` 接入。
2. **react-hook-form** — `useForm` + `FormProvider` 擁有並管理表單狀態。`Field.*` 元件會在內部呼叫 `useFormContext()`，因此必須渲染於 `<FormProvider>` 內。
3. **`Field.*` 元件** — 來自 `Field` 命名空間、已綁定 RHF 的輸入元件，透過 `name` 進行定址。

`Field` 會從套件根目錄以及 `components` 子路徑匯出。`zodResolver` 來自 `@hookform/resolvers/zod` —— 它是 Prism 的相依套件，但**不會**被重新匯出，因此請直接匯入它（這與 Prism 自帶區塊所使用的匯入方式相同）：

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

:::note{title="FormAlert 以 children 作為訊息內容"}
`<FormAlert>` 不接受 `error` prop，訊息內容是透過其 `children` 傳入。react-hook-form 的錯誤為 `FieldError` 物件，因此請傳入 `errors.root.message`（字串），而非錯誤物件本身。請參閱下方的[錯誤顯示](#error-display)。
:::

## 在地化驗證訊息（選用） {#localized-validation-messages-optional}

`SchemaProvider` **不會**接受 `schema` prop，也**不會**驅動欄位渲染。它提供的是一個 i18n 上下文 —— 包含翻譯函式 `t`、`locale`，以及選用的 `messages` 覆寫設定 —— 用於產生一組預先翻譯好的 zod schema 建構器。透過 `useSchema()` 讀取它們（會回傳 `{ t, locale, schema }`），並使用 `schema.*` 輔助函式組合您的表單 schema，即可輸出在地化的驗證錯誤訊息。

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

`schema` 輔助物件公開了多種建構器，例如 `email()`、`phone()`、`date()` / `dateOptional()`、`boolean()` / `booleanOptional()`、`editor()`、`file()` / `fileOptional()` / `files()`、`url()` / `urlOptional()`、`password()`、`required()`、`sliderRange()`、`nullableInput()` 與 `confirm()` —— 每一個都支援針對單次呼叫覆寫訊息。即使沒有使用 i18n 函式庫，您仍可透過獨立工廠函式取得預設的英文訊息：

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` 是不會拋出例外的變體 —— 在沒有提供者的環境下會回傳 `null`，適合在有或無提供者時皆須渲染的元件使用。

## 欄位類型 {#field-types}

每個控制項都是 `Field` 命名空間的成員。每個欄位都接受一個 `name`（RHF 路徑），從 react-hook-form 讀取錯誤，並在控制項下方以行內方式呈現錯誤訊息。多數欄位會將額外的 props 透傳到底層的 MUI 元件；類文字欄位也接受選用的 `rules` prop（react-hook-form 的 `RegisterOptions`）以進行行內驗證。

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
| `Field.Switch` | 開關切換 | `label`、`labelPlacement` |
| `Field.Radio` | 單選按鈕群組 | `options: { value, label, disabled? }[]`、`row` |
| `Field.Autocomplete` | 可搜尋選單 | `options`、`loading`、`noOptionsText` |
| `Field.MultiSelect` | 帶標籤晶片的多選選單 | `options`、`maxSelections`、`limitTags` |
| `Field.Rating` | 星級評分 | `showValue` |
| `Field.Slider` | 範圍滑桿 | `showValue`、`unit`、`formatValue` |
| `Field.DatePicker` | 日期選擇器（MUI X） | 儲存為 ISO 字串；`minDate`/`maxDate`/`disablePast` |
| `Field.TimePicker` | 時間選擇器（MUI X） | |
| `Field.DateTimePicker` | 日期時間組合選擇器（MUI X） | |
| `Field.MultiCheckbox` | 核取方塊群組 | |
| `Field.MultiSwitch` | 開關群組 | |
| `Field.Code` | OTP / PIN 碼輸入框 | `length`、`type` |
| `Field.Upload` | 拖放上傳區 | `multiple`、`thumbnail`；值為 `File`/`File[]`/URL；為每個作用中的 `File` 管理單一 object URL（於替換／移除／卸載時撤銷），並在表單／欄位／值／停用狀態變更後捨棄過時的非同步拖放結果 |
| `Field.UploadBox` | 精簡上傳框 | 共用相同的 object-URL 生命週期與過時拖放保護機制 |
| `Field.UploadAvatar` | 圓形頭像上傳 | 共用相同的 object-URL 生命週期與過時拖放保護機制 |
| `Field.Phone` | 國際電話輸入框 | `defaultCountry`、`preferredCountries` |
| `Field.CountrySelect` | 國家選擇器 | |
| `Field.Editor` | 富文字編輯器 | textarea 備援或自訂實作 |
| `Field.CustomEditor` | 無頭編輯器 | render-prop |

針對狹窄的頁首區域，請為欄位設定受限的寬度與無障礙標籤。從 Prism 0.4.13 開始，主題會在雙向閱讀方向中於向右／向下箭頭符號前截斷過長的已選取數值，而下拉選單仍會完整顯示選項內容。若自訂數值包含圖示或晶片（chips），請將其保留在自身的子元素內，以確保觸發器能維持單行排版配置。

（Select / Radio / MultiSelect / Autocomplete 皆接受 `options` 陣列；它們**不**接受 `<MenuItem>` 子元素。）

對於沒有 `Field.*` 包裝器的輸入元件，請降階使用 `<Controller>`（或 `useController`）並手動連接欄位：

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
- **`onTouched`** — 最泛用的模式；使用者只有在操作過欄位後才會看到錯誤
- **`onChange`** — 僅適用於密碼強度計或即時預覽等情境

## 錯誤顯示 {#error-display}

<PrismExample example="alert" hydrate="visible" locale="zh-tw" />

### 單一欄位行內顯示 {#inline-per-field}

當 `form.formState.errors[name]` 被設定時，每個 `Field.*` 元件都會自動在輸入框下方呈現錯誤訊息 —— 它會從內部的 `<Controller>` 讀取 `fieldState.error`，並將訊息傳入 MUI 控制項的 `helperText`（同時接妥 `error`、`aria-invalid` 與 `aria-describedby`），無需額外標記。

### 表單層級顯示 {#form-level}

對於根層級錯誤（例如伺服器端拒絕請求、商業規則驗證失敗），請使用 `<FormAlert>`。它是平台規範的表單層級行內錯誤呈現介面（依據 Error-UX 原則：表單失敗透過 `FormAlert` 行內顯示，背景事件則透過 toast 通知）。訊息透過 **children** 傳入：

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

`<FormAlert>` props（`packages/prism/src/components/alert/alert.tsx`）：

| Prop | 型別 | 預設值 | 備註 |
| ---- | ---- | ------ | ---- |
| `children` | `ReactNode` | — | 警示內容主體 —— 錯誤訊息放置於此 |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | 訊息上方的選用標題 |
| `onClose` | `() => void` | — | 渲染關閉（×）按鈕；呼叫時應清除錯誤 |
| `autoScroll` | `boolean` | `true` | 掛載時自動捲動使警示進入可視範圍 |
| `sx` | `SxProps` | — | 樣式覆寫 |

它會設定 `role="alert"` + `aria-live="assertive"`，讓螢幕閱讀器能立即播報訊息，並自動捲動至可視區域，避免位於視窗摺線下方的錯誤被遺漏。

**表單錯誤請採用行內顯示，而非 toast** —— toast 會自動消失；使用者在修正欄位的過程中需要持續看見錯誤訊息。

### 伺服器驗證錯誤合併 {#server-validation-merging}

瀏覽器端 RPC 錯誤會以 `TitanError` / `NetronError` 的形式傳回（包含 `code`、`httpStatus` 與 `details`，其中伺服器端驗證錯誤會帶有 `details.validationErrors` —— 一個包含 `{ path, message, code }` 項目的陣列）：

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

各欄位的伺服器錯誤會與用戶端錯誤完全相同地落到對應的 `Field.*` 上 —— 無需特殊的 UI 路徑；欄位會直接以行內方式呈現這些錯誤。

## 提交狀態 {#submit-state}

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
| `isSubmitting` | 正在執行提交請求 |
| `isValid` | 目前的表單值通過 schema 驗證 |
| `isDirty` | 至少有一個欄位與預設值不同 |
| `isSubmitted` | 表單已至少提交過一次 |
| `isSubmitSuccessful` | 最近一次提交未拋出例外 |
| `submitCount` | 累計提交次數 |

## 動態表單 {#dynamic-forms}

### 條件欄位 {#conditional-fields}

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

Schema 必須能接受這類條件式的資料結構。使用 `z.discriminatedUnion` 是最簡潔的做法：

```typescript
const Schema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('admin'), adminScope: z.string() }),
  z.object({ role: z.literal('user') }),
]);
```

### 欄位陣列 {#field-arrays}

`Field.*` 元件透過索引路徑（`items.0.label`、`items.1.label`、…）來定址陣列成員，因此可以直接與 react-hook-form 的 `useFieldArray` 組合使用：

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

陣列的 schema 定義如下：

```typescript
items: z.array(z.object({
  label: z.string().min(1),
  value: z.string().min(1),
})).min(1, 'At least one item required').max(10),
```

## 多步驟精靈表單 {#multi-step-wizards}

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

`form.trigger(name)` 可驗證部分欄位子集 —— 讓您無需執行完整提交，即可對「下一步」進行驗證把關。（步驟元件可透過 `useFormContext()` 讀取狀態，因此不需要傳入 `form` prop。）

## 常見模式 {#patterns}

### 密碼顯示切換 {#password-visibility-toggle}

`usePasswordVisibility()` 會回傳 `{ visible, toggle, show, hide, type }` —— 僅包含狀態與處理函式，**不會**渲染按鈕。請在欄位的 `endAdornment` 中自行提供 `IconButton`，並由該 hook 驅動輸入框的 `type`：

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

適用於「此電子郵件是否已被註冊？」等檢查情境：

```typescript
const Schema = z.object({
  email: z.string().email()
    .refine(async (email) => !(await isEmailTaken(email)), {
      message: 'Email already taken',
    }),
});
```

請使用 `mode: 'onBlur'` —— 每次按鍵都觸發驗證會對伺服器造成龐大負擔。

### 樂觀提交 {#optimistic-submit}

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

## 無障礙設計 {#accessibility}

每個 `Field.*` 元件皆具備以下特性：
- 擁有程式化的 `<label>`（透過 MUI 的 `TextField` / `FormControlLabel`）。
- 在錯誤狀態下設定 `aria-invalid`。
- 設定 `aria-describedby` 以連結至說明文字／錯誤訊息。
- 當傳入 `required` 時設定 `aria-required`。
- 原生支援鍵盤導覽。

對於透過 `<Controller>` 接線的自訂控制項，請遵循相同的契約 —— 傳入能對應至 ARIA 屬性的 `error` + `helperText` props。

## 反模式 {#anti-patterns}

- **混用受控與非受控欄位。** 請擇一使用（`Field.*` 是透過 react-hook-form 管理的受控元件）並保持一致。
- **全面使用 `mode: 'onChange'`。** 這會造成不佳的使用者體驗；使用者還沒打完字就會看到錯誤提示。請改用 `onTouched` 或 `onSubmit`。
- **使用 toast 顯示表單錯誤。** 請改用行內的 `<FormAlert>`（透過 children 傳入訊息）。
- **將 `error` 物件傳給 `<FormAlert>`。** 它沒有 `error` prop —— 請將錯誤訊息字串作為 children 傳入。
- **期待 `SchemaProvider` 負責驗證或渲染欄位。** 它僅提供在地化訊息；驗證仍由 `zodResolver` 負責。
- **在 zod 之外疊加自訂的 HTML5 驗證。** 請統一使用 zod；從 schema 推導出的 HTML5 屬性僅供操作便利性之用。
- **在每次按鍵時重新執行非同步驗證。** 請加入防抖（debounce）機制，或改至 `onBlur` 時機執行。
- **將表單狀態存放在全域 store 中。** 請使用 react-hook-form 管理表單狀態；僅在需要時將最終提交的值提升（lift）出去。

## 延伸閱讀 {#see-also}

- [元件目錄 / Field](./components.md#field) — `Field` API 說明
- [Hooks 目錄](./hooks-catalog.md) — `usePasswordVisibility`、`useFocusTrap` 等
- [區塊 / AuthBlock](./blocks.md#authblock) — 預建的登入流程
- [zod 文件](https://zod.dev/) — schema 編寫指南
- [react-hook-form](https://react-hook-form.com/) — 表單狀態管理
