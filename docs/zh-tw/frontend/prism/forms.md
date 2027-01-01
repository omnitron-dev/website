---
sidebar_position: 5
id: "zh-tw/frontend/prism/forms"
slug: "/zh-tw/docs/frontend/prism/forms"
title: "表單"
description: "使用 react-hook-form、zod 與 Prism Field 建構具備 schema 感知能力的表單。"
locale: "zh-tw"
canonicalId: "frontend/prism/forms"
canonicalSha256: "3e8bbad2dce88ade"
---

# 表單 {#forms}

Prism 的表單層由 **react-hook-form** 與 **zod** 組成，並搭配與 RHF 綁定的 `Field` 輸入元件命名空間，以及一個選用的 i18n Provider（`SchemaProvider`）來提供本地化的驗證訊息。

本層**不提供**由 schema 驅動的欄位推斷。您需要自行撰寫 zod schema，透過 `zodResolver` 將其接入 `useForm`，並以 `name` 指定對應的 `Field.*` 元件。驗證流程會經由 resolver 執行；每個 `Field` 元件會自行從 react-hook-form 的狀態中讀取錯誤並內嵌呈現。

## 核心組成 {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="zh-tw" />

1. **zod schema** —— 資料結構與驗證規則的唯一真實來源（source of truth），透過 `zodResolver` 接入表單。
2. **react-hook-form** —— 由 `useForm` 與 `FormProvider` 掌管表單狀態。`Field.*` 元件內部會呼叫 `useFormContext()`，因此必須渲染在 `<FormProvider>` 內。
3. **`Field.*` 元件** —— 來自 `Field` 命名空間、已與 RHF 綁定的輸入元件，透過 `name` 來對應欄位。

`Field` 可從套件根目錄及 `components` 子路徑匯出。`zodResolver` 則來自 `@hookform/resolvers/zod` —— 它是 Prism 的相依套件，但並**未**被重新匯出，因此請直接匯入（這與 Prism 自身區塊使用的匯入方式相同）：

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

:::note{title="FormAlert 透過 children 接收訊息"}
`<FormAlert>` 不接受 `error` prop，其訊息是透過 `children` 傳入。react-hook-form 的錯誤為 `FieldError` 物件，因此請傳入 `errors.root.message`（字串），而非錯誤物件本身。詳見下方的[錯誤顯示](#error-display)。
:::

## 本地化驗證訊息（選用） {#localized-validation-messages-optional}

`SchemaProvider` **不**接受 `schema` prop，也**不**負責驅動欄位渲染。它提供一個 i18n context —— 包含翻譯函式 `t`、`locale` 以及選用的 `messages` 覆寫設定 —— 用於產生一組已預先翻譯的 zod schema 建構器。透過 `useSchema()` 讀取它們（回傳 `{ t, locale, schema }`），接著使用 `schema.*` 輔助函式組合您的表單 schema，即可產生本地化的驗證錯誤訊息。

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

`schema` 輔助物件公開了多種建構器，例如 `email()`、`phone()`、`date()` / `dateOptional()`、`boolean()` / `booleanOptional()`、`editor()`、`file()` / `fileOptional()` / `files()`、`url()` / `urlOptional()`、`password()`、`required()`、`sliderRange()`、`nullableInput()` 與 `confirm()` —— 每個建構器皆支援單次呼叫層級的訊息覆寫。若未使用 i18n 函式庫，您仍可透過獨立的 factory 函式取得預設英文訊息：

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` 是不會擲出錯誤的變體 —— 當位於 provider 外部時會回傳 `null`，適合在有或無 provider 情況下皆可能被渲染的元件使用。

## 欄位類型 {#field-types}

每個控制項都是 `Field` 命名空間的成員。每個欄位都接收一個 `name`（即 RHF 路徑），從 react-hook-form 讀取其錯誤狀態，並將錯誤訊息內嵌渲染於控制項下方。大多數元件會將額外 props 透傳到底層的 MUI 元件；類文字欄位亦接受選用的 `rules` prop（react-hook-form 的 `RegisterOptions`）以進行內嵌驗證。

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

| 成員 | 元件 | 說明 |
| ------ | --------- | ----- |
| `Field.Text` | 文字輸入框 | MUI `TextField`；支援透傳 `type`、`multiline`、`rows` |
| `Field.Number` | 數值輸入框 | `min`/`max`/`decimals`/`allowNegative`；儲存型別為 `number` |
| `Field.Select` | 下拉選單 | `options: { value, label, disabled? }[]` + `placeholder` |
| `Field.Checkbox` | 核取方塊 | `label`、`helperText`、`indeterminate` |
| `Field.Switch` | 開關切換 | `label`、`labelPlacement` |
| `Field.Radio` | 單選按鈕群組 | `options: { value, label, disabled? }[]`、`row` |
| `Field.Autocomplete` | 可搜尋選單 | `options`、`loading`、`noOptionsText`，以及 `disablePortal` 和 `slotProps`（例如 `slotProps={{ popper: { container: () => paperRef.current } }}` 以將彈出選單保留在 modal 對話框的無障礙樹內；亦可直接從 `@omnitron-dev/prism/components` 匯入 `FieldAutocomplete`） |
| `Field.MultiSelect` | 含標籤（chips）的多選選單 | `options`、`maxSelections`、`limitTags` |
| `Field.Rating` | 星級評分 | `showValue` |
| `Field.Slider` | 範圍滑桿 | `showValue`、`unit`、`formatValue` |
| `Field.DatePicker` | 日期選擇器（MUI X） | 儲存 ISO 字串；支援 `minDate`/`maxDate`/`disablePast`（`PrismDatePicker`/`PrismTimePicker`/`PrismDateTimePicker` 會等待行動裝置對話框關閉後才還原焦點、忽略延遲關閉的檢視變更，並避免過時的 `onValidityChange` 判定） |
| `Field.TimePicker` | 時間選擇器（MUI X） | |
| `Field.DateTimePicker` | 日期時間組合選擇器（MUI X） | |
| `Field.MultiCheckbox` | 核取方塊群組 | |
| `Field.MultiSwitch` | 開關群組 | |
| `Field.Code` | OTP / PIN 碼輸入 | `length`、`type` |
| `Field.Upload` | 拖放上傳區 | `multiple`、`thumbnail`；值為 `File`/`File[]`/URL；為每個存活的 `File` 管理單一 object URL（於替換／移除／卸載時釋放），並捨棄表單／欄位／值／停用狀態變更後的過時非同步拖放。可從 `@omnitron-dev/prism/components/field/upload` 匯入 `FieldUpload`、`FieldUploadBox` 與 `FieldUploadAvatar`，以略過日期時間選擇器與編輯器套件 |
| `Field.UploadBox` | 精簡上傳框 | 共用相同的 object URL 生命週期與過時拖放防護機制 |
| `Field.UploadAvatar` | 圓形大頭貼上傳 | 共用相同的 object URL 生命週期與過時拖放防護機制 |
| `Field.Phone` | 國際電話輸入 | `defaultCountry`、`preferredCountries` |
| `Field.CountrySelect` | 國家選擇器 | |
| `Field.Editor` | 富文本編輯器 | 支援 textarea 備援或自訂 |
| `Field.CustomEditor` | 無介面（Headless）編輯器 | 使用 render-prop |

在狹窄的頁首區域中，請為欄位設定受限寬度與無障礙標籤。自 Prism 0.4.13 起，佈景主題會在兩種閱讀方向中於向右／向下箭頭符號前截斷過長的已選值，同時選單仍會顯示完整選項。請將自訂值的圖示或 chip 放在獨立的子元素內，以確保觸發器維持原本的行內版面配置。

（Select / Radio / MultiSelect / Autocomplete 皆接收 `options` 陣列，**不**接受 `<MenuItem>` 子元素。）

對於尚未有 `Field.*` 包裝的輸入控制項，請降階使用 `<Controller>`（或 `useController`）並手動連接欄位：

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
- **`onSubmit`** —— 適合簡短表單與低干擾的使用者體驗
- **`onTouched`** —— 最通用的預設模式；使用者僅在與欄位互動後才會看到錯誤
- **`onChange`** —— 僅建議用於密碼強度計量表或即時預覽等情境

## 錯誤顯示 {#error-display}

<PrismExample example="alert" hydrate="visible" locale="zh-tw" />

### 個別欄位內嵌錯誤 {#inline-per-field}

當 `form.formState.errors[name]` 被設定時，每個 `Field.*` 元件都會自動在輸入框下方渲染錯誤訊息 —— 它會從內部的 `<Controller>` 讀取 `fieldState.error`，並將訊息填入 MUI 控制項的 `helperText`（同時接妥 `error`、`aria-invalid` 與 `aria-describedby`），無需額外標記。

### 表單層級錯誤 {#form-level}

對於根層級錯誤（例如伺服器端拒絕、商業邏輯規則失敗），請使用 `<FormAlert>`。它是平台規定的表單層級錯誤內嵌呈現介面（依據 Error-UX 規範：表單失敗透過 `FormAlert` 內嵌顯示，背景事件則透過 toast 通知）。錯誤訊息須作為 **children** 傳入：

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

`<FormAlert>` props（`packages/prism/src/components/alert/alert.tsx`）：

| Prop | 型別 | 預設值 | 說明 |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | 提示內容主體 —— 錯誤訊息放於此處 |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | 訊息上方的選用標題 |
| `onClose` | `() => void` | — | 渲染關閉（×）按鈕；應清除該錯誤 |
| `autoScroll` | `boolean` | `true` | 掛載時自動將提示捲動至可視範圍 |
| `sx` | `SxProps` | — | 樣式覆寫 |

它會設定 `role="alert"` 與 `aria-live="assertive"`，讓螢幕閱讀器立即播報訊息，並自動捲動至可視範圍內，避免使用者漏看摺疊線（fold）以下的錯誤。

**表單錯誤請內嵌顯示，切勿使用 toast** —— toast 會自動消失；使用者在修正欄位時需要錯誤持續可見。

### 合併伺服器端驗證錯誤 {#server-validation-merging}

透過 HTTP 傳輸時，`HttpClient` 會以符合 `HttpRefusalError` 介面（`{ status?, code?, details? }`）的純 `Error` 物件拒絕請求，而 `WebSocketClient` / `HttpRemotePeer` 則會重建 `TitanError`（兩者皆在 `details.errors` 下公開欄位問題 —— 由 `{ path, message, code }` 項目組成的陣列）。請使用來自 `@omnitron-dev/netron-browser/middleware` 的 `errorStatus(e)`，讓錯誤處理程式能同時相容於 HTTP 與 WebSocket 傳輸層：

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

逐欄位的伺服器錯誤會如同用戶端錯誤一樣落於對應的 `Field.*` 上 —— 無需額外的 UI 處理路徑，欄位會自動內嵌顯示這些錯誤。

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
| ----- | ------- |
| `isSubmitting` | 送出請求正在進行中 |
| `isValid` | 目前值通過 schema 驗證 |
| `isDirty` | 至少有一個欄位與預設值不同 |
| `isSubmitted` | 表單至少已送出過一次 |
| `isSubmitSuccessful` | 上一次送出未擲出例外 |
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

Schema 必須能接受條件式結構。使用 `z.discriminatedUnion` 是最簡潔的做法：

```typescript
const Schema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('admin'), adminScope: z.string() }),
  z.object({ role: z.literal('user') }),
]);
```

### 欄位陣列 {#field-arrays}

`Field.*` 元件可透過索引路徑（`items.0.label`、`items.1.label`、…）存取陣列成員，因此能直接與 react-hook-form 的 `useFieldArray` 組合使用：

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

陣列對應的 schema 如下：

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

`form.trigger(name)` 可驗證部分欄位子集 —— 讓您在不觸發完整表單送出的情況下控制「下一步」的推進條件。（各步驟元件透過 `useFormContext()` 讀取狀態，因此不需要傳遞 `form` prop。）

## 常用模式 {#patterns}

### 密碼顯示切換 {#password-visibility-toggle}

`usePasswordVisibility()` 會回傳 `{ visible, toggle, show, hide, type }` —— 僅包含狀態與處理函式，**不會**渲染按鈕。請在欄位的 `endAdornment` 中自行提供 `IconButton`，並由 hook 驅動輸入框的 `type`：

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

適用於「此電子郵件是否已被註冊？」等檢查：

```typescript
const Schema = z.object({
  email: z.string().email()
    .refine(async (email) => !(await isEmailTaken(email)), {
      message: 'Email already taken',
    }),
});
```

請搭配 `mode: 'onBlur'` 使用 —— 每次按鍵都發出驗證請求會對伺服器造成過大負擔。

### 樂觀送出 {#optimistic-submit}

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

每個 `Field.*` 元件皆具備以下無障礙特性：
- 具有程式化關聯的 `<label>`（透過 MUI 的 `TextField` / `FormControlLabel`）。
- 處於錯誤狀態時自動設定 `aria-invalid`。
- 設定 `aria-describedby` 以連結至輔助／錯誤訊息。
- 當傳入 `required` 時設定 `aria-required`。
- 原生支援鍵盤導覽。

對於透過 `<Controller>` 連接的自訂控制項，請遵循相同規範 —— 傳入會對應至 ARIA 屬性的 `error` 與 `helperText` props。

## 反模式 {#anti-patterns}

- **混用受控（controlled）與非受控（uncontrolled）欄位。** 請擇一（`Field.*` 透過 react-hook-form 為受控元件）並保持一致。
- **全部欄位一律使用 `mode: 'onChange'`。** 這會破壞使用者體驗，讓使用者在尚未輸入完成前就看到錯誤提示。請改用 `onTouched` 或 `onSubmit`。
- **使用 toast 顯示表單錯誤。** 請改用 `<FormAlert>` 內嵌顯示（透過 children 傳入訊息）。
- **將 `error` 物件直接傳給 `<FormAlert>`。** 它沒有 `error` prop —— 請將錯誤訊息字串作為 children 傳入。
- **期待 `SchemaProvider` 負責驗證或渲染欄位。** 它僅提供本地化訊息；驗證仍由 `zodResolver` 執行。
- **在 zod 之外疊加自訂 HTML5 驗證。** 請統一使用 zod；來自 schema 的 HTML5 屬性僅供操作便利性之用。
- **每次按鍵都重新執行非同步驗證。** 請加上防抖（debounce）或改為 `onBlur` 觸發。
- **將表單狀態儲存在全域 store 中。** 請使用 react-hook-form 管理表單狀態；僅在需要時提升最終送出的資料值。

## 延伸閱讀 {#see-also}

- [元件目錄 / Field](./components.md#field) —— `Field` API 完整說明
- [Hooks 目錄](./hooks-catalog.md) —— `usePasswordVisibility`、`useFocusTrap` 等 hooks
- [區塊 / AuthBlock](./blocks.md#authblock) —— 預先建置的登入流程
- [zod 文件](https://zod.dev/) —— schema 撰寫指南
- [react-hook-form](https://react-hook-form.com/) —— 表單狀態管理
