---
sidebar_position: 5
id: "zh-tw/frontend/prism/forms"
slug: "/zh-tw/docs/frontend/prism/forms"
title: "表單"
description: "結合 react-hook-form、zod 與 Prism Field 的 Schema 感知表單。"
locale: "zh-tw"
canonicalId: "frontend/prism/forms"
canonicalSha256: "079668c46de167cf"
---

# 表單 {#forms}

Prism 的表單層由 **react-hook-form** + **zod** 組成，並搭配提供已綁定 RHF 輸入元件的 `Field` 命名空間，以及一個選用的 i18n Provider（`SchemaProvider`）來提供在地化的驗證訊息。

本系統**不**進行以 schema 驅動的欄位推斷。您需要自行撰寫 zod schema，透過 `zodResolver` 將其接入 `useForm`，並以 `name` 指定放置 `Field.*` 元件。驗證會透過 resolver 執行；每個 `Field` 會從 react-hook-form 的狀態中讀取各自的錯誤並於行內呈現。

## 核心元件 {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="zh-tw" />

1. **zod schema** — 資料結構與驗證的單一事實來源，透過 `zodResolver` 接入。
2. **react-hook-form** — `useForm` + `FormProvider` 負責管理表單狀態。`Field.*` 元件內部會呼叫 `useFormContext()`，因此必須在 `<FormProvider>` 內渲染。
3. **`Field.*` 元件** — 來自 `Field` 命名空間、已綁定 RHF 的輸入元件，透過 `name` 指定對應欄位。

`Field` 從套件根目錄及 `components` 子路徑匯出。`zodResolver` 來自 `@hookform/resolvers/zod` — 它是 Prism 的相依套件，但**未**被重新匯出，因此請直接匯入（這與 Prism 本身區塊所使用的匯入方式相同）：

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

:::note{title="FormAlert 將訊息作為 children 傳入"}
`<FormAlert>` 不接受 `error` prop。訊息必須作為其 `children` 傳入。react-hook-form 的錯誤屬於 `FieldError` 物件，因此請傳入 `errors.root.message`（字串），而非錯誤物件本身。請參閱下方的[錯誤顯示](#error-display)。
:::

## 在地化驗證訊息（選用） {#localized-validation-messages-optional}

`SchemaProvider` **不**接受 `schema` prop，也**不**負責驅動欄位渲染。它提供一個 i18n Context — 包含翻譯函式 `t`、`locale` 以及選用的 `messages` 覆寫設定 — 用來產生一組預先翻譯好的 zod schema 建構器。透過 `useSchema()` 讀取它們，其會回傳 `{ t, locale, schema }`，接著您可以利用 `schema.*` 輔助函式組合您的表單 schema，使驗證錯誤以在地化語言顯示。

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

`schema` 輔助物件公開了多種建構器，例如 `email()`、`phone()`、`date()` / `dateOptional()`、`boolean()` / `booleanOptional()`、`editor()`、`file()` / `fileOptional()` / `files()`、`url()` / `urlOptional()`、`password()`、`required()`、`sliderRange()`、`nullableInput()` 與 `confirm()` — 每個建構器皆支援在每次呼叫時傳入訊息覆寫。若未使用 i18n 函式庫，您仍可透過獨立工廠函式取得預設英文訊息：

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` 是不會拋出例外的變體 — 在 Provider 外部呼叫時會回傳 `null`，適用於可能在有或沒有 Provider 的情況下皆會渲染的元件。

## 欄位類型 {#field-types}

每個控制項都是 `Field` 命名空間的成員。每個欄位皆接受一個 `name`（即 RHF 路徑），從 react-hook-form 讀取其錯誤，並將錯誤訊息直接渲染於控制項下方。大多數欄位會將額外的 props 透傳給底層的 MUI 元件；文字類欄位也接受選用的 `rules` prop（react-hook-form 的 `RegisterOptions`）以進行行內驗證。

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
| `Field.Text` | 文字輸入框 | MUI `TextField`；支援透傳 `type`、`multiline`、`rows` |
| `Field.Number` | 數值輸入框 | `min`/`max`/`decimals`/`allowNegative`；儲存為 `number` 型別 |
| `Field.Select` | 下拉選單 | `options: { value, label, disabled? }[]` + `placeholder`；使用 Prism 的焦點重設 `TextField` 包裝元件，並合併物件形式與函式形式的 `slotProps.formHelperText` / `slotProps.select` |
| `Field.Checkbox` | 核取方塊 | `label`、`helperText`、`indeterminate` |
| `Field.Switch` | 切換開關 | `label`、`labelPlacement` |
| `Field.Radio` | 單選按鈕群組 | `options: { value, label, disabled? }[]`、`row` |
| `Field.Autocomplete` | 可搜尋選單 | `options`、`loading`、`noOptionsText`，以及 `disablePortal` 與 `slotProps`（例如 `slotProps={{ popper: { container: () => paperRef.current } }}` 以將彈出層保留在互動視窗的無障礙樹內；亦可直接從 `@omnitron-dev/prism/components` 匯入 `FieldAutocomplete`） |
| `Field.MultiSelect` | 含標籤的多選選單 | `options`、`maxSelections`、`limitTags` |
| `Field.Rating` | 星級評分 | `showValue` |
| `Field.Slider` | 範圍滑桿 | `showValue`、`unit`、`formatValue` |
| `Field.DatePicker` | 日期選擇器（MUI X） | 儲存為 ISO 字串；支援 `minDate`/`maxDate`/`disablePast`（`PrismDatePicker`/`PrismTimePicker`/`PrismDateTimePicker` 會等待行動裝置對話框關閉動畫完成後再還原焦點、忽略延遲關閉的視圖變更，並防止過期的 `onValidityChange` 判斷） |
| `Field.TimePicker` | 時間選擇器（MUI X） | |
| `Field.DateTimePicker` | 日期時間組合選擇器（MUI X） | |
| `Field.MultiCheckbox` | 核取方塊群組 | |
| `Field.MultiSwitch` | 切換開關群組 | |
| `Field.Code` | OTP / PIN 碼輸入 | `length`、`type` |
| `Field.Upload` | 拖放上傳 | `multiple`、`thumbnail`；值為 `File`/`File[]`/URL；為每個存活的 `File` 管理單一物件 URL（在替換／移除／卸載時撤銷），並丟棄表單／欄位／值／停用狀態變更後的過期非同步拖放結果。可從 `@omnitron-dev/prism/components/field/upload` 匯入 `FieldUpload`、`FieldUploadBox` 與 `FieldUploadAvatar`，以排除日期／時間選擇器與編輯器套件包。 |
| `Field.UploadBox` | 精簡上傳方塊 | 共用相同的物件 URL 生命週期與過期拖放防護機制 |
| `Field.UploadAvatar` | 圓形頭像上傳 | 共用相同的物件 URL 生命週期與過期拖放防護機制 |
| `Field.Phone` | 國際電話輸入 | `defaultCountry`、`preferredCountries` |
| `Field.CountrySelect` | 國家／地區選擇器 | |
| `Field.Editor` | 富文本編輯器 | textarea 備援或自訂編輯器 |
| `Field.CustomEditor` | 無頭（Headless）編輯器 | render-prop 模式 |

針對較窄的標頭區域，請為欄位設定有限的寬度與無障礙標籤。從 Prism 0.4.13 起，佈景主題會在兩種書寫方向上於箭頭符號之前截斷過長的已選值。選單仍會顯示完整選項。請將自訂值的圖示或標籤（chip）保留在各自獨立的子元素中，以維持觸發器的行內排版。

（Select / Radio / MultiSelect / Autocomplete 接受 `options` 陣列；它們**不**接受 `<MenuItem>` 作為 children。）

對於沒有 `Field.*` 包裝元件的輸入控制項，請降級使用 `<Controller>`（或 `useController`）並手動連接欄位：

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
- **`onSubmit`** — 適用於簡短表單，提供低干擾的使用者體驗
- **`onTouched`** — 最通用的模式；使用者僅在與欄位互動後才會看到錯誤訊息
- **`onChange`** — 僅適用於密碼強度計或即時預覽等情境

## 錯誤顯示 {#error-display}

<PrismExample example="alert" hydrate="visible" locale="zh-tw" />

### 欄位行內錯誤 {#inline-per-field}

當 `form.formState.errors[name]` 被設定時，每個 `Field.*` 元件會自動在輸入控制項下方渲染錯誤訊息 — 它會從內部的 `<Controller>` 讀取 `fieldState.error`，並將訊息傳入 MUI 控制項的 `helperText`（同時接妥 `error`、`aria-invalid` 與 `aria-describedby`）。無需額外標記。

### 表單層級錯誤 {#form-level}

針對根層級錯誤（例如伺服器端拒絕、商業規則驗證失敗），請使用 `<FormAlert>`。它是平台用於呈現表單層級錯誤的標準行內介面（依據錯誤體驗政策：表單失敗透過 `FormAlert` 行內顯示，背景事件透過 toast 提示）。訊息透過 **children** 傳入：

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

`<FormAlert>` props（`packages/prism/src/components/alert/alert.tsx`）：

| Prop | 型別 | 預設值 | 備註 |
| ---- | ---- | ------ | ---- |
| `children` | `ReactNode` | — | 提示內容主體 — 錯誤訊息放於此處 |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | 訊息上方的選用標題 |
| `onClose` | `() => void` | — | 渲染關閉（×）按鈕；應清除錯誤狀態 |
| `autoScroll` | `boolean` | `true` | 掛載時將提示捲動至可視範圍內 |
| `sx` | `SxProps` | — | 樣式覆寫 |

它會設定 `role="alert"` + `aria-live="assertive"`，讓螢幕閱讀器立即播報訊息，並自動捲動至可視範圍內，確保頁面摺疊線下方的錯誤不會被遺漏。

**使用行內表單錯誤，而非 toast** — toast 會自動消失；使用者在修正欄位時需要持續看到錯誤訊息。

### 伺服器端驗證錯誤合併 {#server-validation-merging}

透過 HTTP 傳輸時，`HttpClient` 會以符合 `HttpRefusalError` 介面的純 `Error` 物件（`{ status?, code?, details? }`）拒絕請求，而 `WebSocketClient` / `HttpRemotePeer` 則會重建 `TitanError`（兩者皆在 `details.errors` 下公開欄位問題 — 為包含 `{ path, message, code }` 項目的陣列）。請使用來自 `@omnitron-dev/netron-browser/middleware` 的 `errorStatus(e)`，讓處理常式能同時運作於 HTTP 與 WebSocket 傳輸通道：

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

逐欄位的伺服器端錯誤會如同用戶端錯誤一樣，準確對應到相符的 `Field.*` — 無需額外的 UI 處理路徑；欄位會直接在行內呈現它們。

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

| 狀態 | 含義 |
| ---- | ---- |
| `isSubmitting` | 正在進行送出請求 |
| `isValid` | 目前的值通過 schema 驗證 |
| `isDirty` | 至少有一個欄位與預設值不同 |
| `isSubmitted` | 表單至少已送出過一次 |
| `isSubmitSuccessful` | 上一次送出未拋出例外 |
| `submitCount` | 總送出次數 |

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

Schema 必須能接受條件式資料結構。使用 `z.discriminatedUnion` 是最簡潔的做法：

```typescript
const Schema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('admin'), adminScope: z.string() }),
  z.object({ role: z.literal('user') }),
]);
```

### 欄位陣列 {#field-arrays}

`Field.*` 元件透過索引路徑（`items.0.label`、`items.1.label` 等）定位陣列成員，因此能直接與 react-hook-form 的 `useFieldArray` 組合使用：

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

該陣列的 schema：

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

`form.trigger(name)` 可驗證部分欄位子集 — 讓您能在不觸發完整送出的情況下把關「下一步」按鈕。（步驟元件透過 `useFormContext()` 讀取狀態，因此不需要傳入 `form` prop。）

## 常用模式 {#patterns}

### 密碼顯示切換 {#password-visibility-toggle}

`usePasswordVisibility()` 會回傳 `{ visible, toggle, show, hide, type }` — 僅提供狀態與處理函式，**不會**渲染按鈕。請自行在欄位的 `endAdornment` 中提供 `IconButton`，並由該 hook 驅動輸入框的 `type`：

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

針對「此電子郵件是否已被使用？」等檢查：

```typescript
const Schema = z.object({
  email: z.string().email()
    .refine(async (email) => !(await isEmailTaken(email)), {
      message: 'Email already taken',
    }),
});
```

請使用 `mode: 'onBlur'` — 若在每次按鍵時驗證將會對伺服器造成過大負擔。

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

每個 `Field.*` 皆具備以下特性：
- 擁有程式化的 `<label>`（透過 MUI 的 `TextField` / `FormControlLabel`）。
- 處於錯誤狀態時會設定 `aria-invalid`。
- 設定 `aria-describedby` 以連結至輔助／錯誤訊息。
- 當傳入 `required` 時會設定 `aria-required`。
- 原生支援鍵盤導覽。

對於透過 `<Controller>` 連接的自訂控制項，請遵循相同的契約 — 傳遞可對應至 ARIA 屬性的 `error` + `helperText` props。

## 反模式 {#anti-patterns}

- **混用受控（controlled）與非受控（uncontrolled）欄位。** 請擇一使用（`Field.*` 是透過 react-hook-form 管理的受控元件）並保持一致。
- **所有表單都使用 `mode: 'onChange'`。** 這會造成不佳的使用者體驗；使用者還沒輸入完就看到錯誤訊息。請改用 `onTouched` 或 `onSubmit`。
- **使用 toast 顯示表單錯誤。** 請改用行內的 `<FormAlert>`（透過 children 傳入訊息）。
- **將 `error` 物件傳給 `<FormAlert>`。** 它沒有 `error` prop — 請將訊息字串作為 children 傳入。
- **期待 `SchemaProvider` 執行驗證或渲染欄位。** 它僅提供在地化訊息；驗證仍由 `zodResolver` 負責。
- **在 zod 之上額外使用自訂 HTML5 驗證。** 請統一使用 zod；從 schema 衍生的 HTML5 屬性僅供操作便利性使用。
- **每次按鍵都重新執行非同步驗證。** 請進行防抖（debounce）或改移至 `onBlur` 時執行。
- **將表單狀態存放在全域狀態庫（global store）中。** 請使用 react-hook-form 管理表單狀態；僅將最終送出的值提升至外部。

## 延伸閱讀 {#see-also}

- [元件目錄 / Field](./components.md#field) — `Field` API
- [Hooks 目錄](./hooks-catalog.md) — `usePasswordVisibility`、`useFocusTrap` 等
- [區塊 / AuthBlock](./blocks.md#authblock) — 預建登入流程
- [zod 文件](https://zod.dev/) — Schema 撰寫
- [react-hook-form](https://react-hook-form.com/) — 表單狀態管理
