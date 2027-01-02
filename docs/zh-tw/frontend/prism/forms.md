---
sidebar_position: 5
id: "zh-tw/frontend/prism/forms"
slug: "/zh-tw/docs/frontend/prism/forms"
title: "表單"
description: "結合 react-hook-form、zod 與 Prism Field 的結構感知表單。"
locale: "zh-tw"
canonicalId: "frontend/prism/forms"
canonicalSha256: "cade63abbb86f263"
---

# 表單 {#forms}

Prism 的表單層以 **react-hook-form** + **zod** 為基礎，搭配一個由 RHF 綁定輸入元件組成的 `Field` 命名空間，以及一個選用的 i18n 提供者（`SchemaProvider`）以提供在地化的驗證訊息。

這裡**沒有**基於結構定義（schema-driven）的欄位推斷機制。您需要撰寫一個 zod schema，透過 `zodResolver` 將其接入 `useForm`，並擺放以 `name` 定址的 `Field.*` 元件。驗證會透過 resolver 執行；每個 `Field` 會從 react-hook-form 狀態讀取自身的錯誤，並在欄位旁內嵌渲染。

## 組成元件 {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="zh-tw" />

1. **zod schema** — 定義資料形狀與驗證規則的唯一真實來源，透過 `zodResolver` 接入。
2. **react-hook-form** — `useForm` + `FormProvider` 負責管理表單狀態。`Field.*` 元件會在內部呼叫 `useFormContext()`，因此必須在 `<FormProvider>` 內渲染。
3. **`Field.*` 元件** — 來自 `Field` 命名空間、與 RHF 綁定的輸入元件，以 `name` 定址。

`Field` 從套件根目錄與 `components` 子路徑匯出。`zodResolver` 來自 `@hookform/resolvers/zod` —— 它是 Prism 的相依套件但**並未**重新匯出，因此請直接匯入它（Prism 自身的區塊也是使用相同的匯入方式）：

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

:::note{title="FormAlert 以 children 接收訊息"}
`<FormAlert>` 不接受 `error` 屬性，訊息是作為其 `children` 傳入的。react-hook-form 的錯誤是 `FieldError` 物件，因此請傳入 `errors.root.message`（字串），而非錯誤物件本身。請參閱下方的[錯誤顯示](#error-display)。
:::

## 在地化驗證訊息（選用） {#localized-validation-messages-optional}

`SchemaProvider` **不會**接受 `schema` 屬性，也**不會**驅動欄位渲染。它會提供一個 i18n context —— 包含翻譯函式 `t`、`locale` 以及選用的 `messages` 覆寫設定 —— 用來產生一組預先翻譯好的 zod schema 建構器。透過 `useSchema()` 讀取它們（會回傳 `{ t, locale, schema }`），並從 `schema.*` 輔助函式組合您的表單 schema，即可讓驗證錯誤訊息以在地化語言呈現。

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

`schema` 輔助物件公開了多種建構器，例如 `email()`、`phone()`、`date()` / `dateOptional()`、`boolean()` / `booleanOptional()`、`editor()`、`file()` / `fileOptional()` / `files()`、`url()` / `urlOptional()`、`password()`、`required()`、`sliderRange()`、`nullableInput()` 以及 `confirm()` —— 每一個都支援針對單次呼叫覆寫訊息。若沒有使用 i18n 函式庫，您仍然可以透過獨立工廠函式取得預設的英文訊息：

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` 是不會拋出例外的變體 —— 當元件位於 provider 外部時會回傳 `null`，適合用於可能獨立或於 provider 內渲染的元件。

## 欄位類型 {#field-types}

每個控制項都是 `Field` 命名空間的成員。每個欄位都接受一個 `name`（RHF 路徑），從 react-hook-form 讀取其錯誤，並在控制項下方內嵌渲染錯誤訊息。大多數欄位會將額外的屬性透傳給底層的 MUI 元件；類文字欄位也接受選用的 `rules` 屬性（react-hook-form 的 `RegisterOptions`）以進行內嵌驗證。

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

完整的命名空間（`packages/prism/src/components/field/index.ts`）：

| 成員 | 元件 | 備註 |
| ---- | ---- | ---- |
| `Field.Text` | 文字輸入框 | MUI `TextField`；會透傳 `type`、`multiline`、`rows` |
| `Field.Number` | 數值輸入框 | `min`/`max`/`decimals`/`allowNegative`；儲存為 `number` |
| `Field.Select` | 下拉選單 | `options: { value, label, disabled? }[]` + `placeholder`；使用 Prism 會重設焦點的 `TextField` 包裝器，並同時合併物件形式與函式形式的 `slotProps.formHelperText` / `slotProps.select` |
| `Field.Checkbox` | 核取方塊 | `label`、`helperText`、`indeterminate` |
| `Field.Switch` | 開關切換 | `label`、`labelPlacement` |
| `Field.Radio` | 單選按鈕群組 | `options: { value, label, disabled? }[]`、`row` |
| `Field.Autocomplete` | 可搜尋選單 | `options`、`loading`、`noOptionsText`，以及 `disablePortal` 與 `slotProps`（例如 `slotProps={{ popper: { container: () => paperRef.current } }}`，可將彈出視窗保留在 modal dialog 的無障礙樹內；也可直接從 `@omnitron-dev/prism/components` 匯入 `FieldAutocomplete`） |
| `Field.MultiSelect` | 含標籤（chips）的多選框 | `options`、`maxSelections`、`limitTags` |
| `Field.Rating` | 星級評分 | `showValue` |
| `Field.Slider` | 範圍滑桿 | `showValue`、`unit`、`formatValue` |
| `Field.DatePicker` | 日期選擇器（MUI X） | 儲存為 ISO 字串；`minDate`/`maxDate`/`disablePast`（`PrismDatePicker`/`PrismTimePicker`/`PrismDateTimePicker` 會等待行動裝置對話框關閉後才還原焦點、忽略延遲關閉時的檢視變更，並防止過時的 `onValidityChange` 判斷） |
| `Field.TimePicker` | 時間選擇器（MUI X） | |
| `Field.DateTimePicker` | 結合日期與時間的選擇器（MUI X） | |
| `Field.MultiCheckbox` | 核取方塊群組 | |
| `Field.MultiSwitch` | 開關群組 | |
| `Field.Code` | OTP / PIN 輸入框 | `length`、`type` |
| `Field.Upload` | 拖放上傳 | `multiple`、`thumbnail`；值為 `File`/`File[]`/URL；為每個存活的 `File` 管理單一物件 URL（於替換／移除／卸載時撤銷）、在 `form.reset()` 或狀態變更時捨棄過時／擱置中的非同步拖放、在 `reset()`、移除檔案或符合條件的拒絕拖放時清除過時的原生 `<input type="file">` 選取（使相同的檔案路徑可透過鍵盤或指標重新選取，同時不影響保留的檔案），並以 `type="button"` 渲染 **Remove all** 按鈕，避免誤觸發外層 `<form>` 送出。從 `@omnitron-dev/prism/components/field/upload` 匯入 `FieldUpload`、`FieldUploadBox` 與 `FieldUploadAvatar` 可略過日期／時間選擇器與編輯器的打包體積。 |
| `Field.UploadBox` | 精簡型上傳框 | 共用相同的物件 URL 生命週期、過時拖放保護，以及 `reset()`／移除／拒絕時的原生輸入框清理機制 |
| `Field.UploadAvatar` | 圓形頭像上傳 | 共用相同的物件 URL 生命週期、過時拖放保護，以及 `reset()`／移除／拒絕時的原生輸入框清理機制 |
| `Field.Phone` | 國際電話號碼 | `defaultCountry`、`preferredCountries` |
| `Field.CountrySelect` | 國家選擇器 | |
| `Field.Editor` | 富文本編輯器 | textarea 備援方案或自訂編輯器 |
| `Field.CustomEditor` | 無頭（headless）編輯器 | render-prop |

在狹窄的標頭（header）中使用時，請為欄位指定有限寬度與無障礙標籤。從 Prism 0.4.13 開始，主題會在兩種書寫方向下，於箭頭圖示前自動截斷過長的已選取數值，而下拉選單仍會顯示完整選項。請將自訂數值的圖示或標籤（chips）保留在其專屬的子元素內，以維持觸發器的單行版面配置。

（Select / Radio / MultiSelect / Autocomplete 接受 `options` 陣列；它們**不**接受 `<MenuItem>` 子元素。）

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

建議：
- **`onSubmit`** — 簡短表單、低阻力的使用者體驗
- **`onTouched`** — 最泛用的模式；使用者僅在與欄位互動後才會看到錯誤
- **`onChange`** — 僅用於密碼強度計或即時預覽等情境

## 錯誤顯示 {#error-display}

<PrismExample example="alert" hydrate="visible" locale="zh-tw" />

### 欄位內嵌顯示 {#inline-per-field}

當設定了 `form.formState.errors[name]` 時，每個 `Field.*` 元件都會自動在輸入框下方渲染錯誤訊息 —— 它會從內部的 `<Controller>` 讀取 `fieldState.error`，並將訊息傳入 MUI 控制項的 `helperText`（同時連接好 `error`、`aria-invalid` 與 `aria-describedby`）。不需要額外的標記語法。

### 表單層級 {#form-level}

針對根層級錯誤（伺服器端拒絕、商業邏輯規則失敗），請使用 `<FormAlert>`。它是平台用於表單層級錯誤的標準內嵌顯示介面（依據 Error-UX 政策：表單失敗透過 `FormAlert` 內嵌顯示，背景事件則透過 toast 通知）。訊息是作為 **children** 傳入：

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

`<FormAlert>` 屬性（`packages/prism/src/components/alert/alert.tsx`）：

| 屬性 | 型別 | 預設值 | 備註 |
| ---- | ---- | ------ | ---- |
| `children` | `ReactNode` | — | 警告內容主體 —— 錯誤訊息置於此處 |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | 訊息上方的選用標題 |
| `onClose` | `() => void` | — | 渲染關閉（×）按鈕；應清除該錯誤 |
| `autoScroll` | `boolean` | `true` | 掛載時將警告捲動至可視範圍內（遵循 `prefers-reduced-motion: reduce`，改用 `'instant'` 而非 `'smooth'`） |
| `sx` | `SxProps` | — | 樣式覆寫 |

它會設定 `role="alert"` + `aria-live="assertive"`，讓螢幕閱讀器立即播報訊息，並自動捲動至可視範圍內，避免位於畫面下方的錯誤被忽略。

**使用內嵌表單錯誤，而非 toast** —— toast 會自動消失；使用者在修正欄位時需要錯誤訊息持續可見。

### 伺服器端驗證合併 {#server-validation-merging}

在 HTTP 傳輸下，`HttpClient` 會以符合 `HttpRefusalError` 介面（`{ status?, code?, details? }`）的純 `Error` 物件拒絕請求，而 `WebSocketClient` / `HttpRemotePeer` 則會重建 `TitanError`（兩者皆會在 `details.errors` 下公開欄位問題 —— 為包含 `{ path, message, code }` 項目的陣列）。請使用來自 `@omnitron-dev/netron-browser/middleware` 的 `errorStatus(e)`，讓處理常式能同時相容於 HTTP 與 WebSocket 傳輸：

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

各欄位的伺服器端錯誤會如同用戶端錯誤一樣直接落在對應的 `Field.*` 上 —— 無須額外的 UI 處理路徑，欄位會將其內嵌渲染。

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
| `isSubmitting` | 送出請求正在進行中 |
| `isValid` | 目前的值已通過 schema 驗證 |
| `isDirty` | 至少有一個欄位與預設值不同 |
| `isSubmitted` | 表單至少已送出過一次 |
| `isSubmitSuccessful` | 上一次送出未拋出例外 |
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

schema 必須能接受條件式的資料形狀。`z.discriminatedUnion` 是最簡潔的做法：

```typescript
const Schema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('admin'), adminScope: z.string() }),
  z.object({ role: z.literal('user') }),
]);
```

### 欄位陣列 {#field-arrays}

`Field.*` 元件以索引路徑（`items.0.label`、`items.1.label`、…）定址陣列成員，因此能直接與 react-hook-form 的 `useFieldArray` 組合使用：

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

陣列對應的 schema：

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

`form.trigger(name)` 可驗證部分欄位子集 —— 讓您能控制「下一步」按鈕的驗證門檻，而無需執行完整的表單送出。（步驟元件透過 `useFormContext()` 讀取狀態，因此不需要傳入 `form` 屬性。）

## 常見模式 {#patterns}

### 密碼顯示切換 {#password-visibility-toggle}

`usePasswordVisibility()` 會回傳 `{ visible, toggle, show, hide, type }` —— 僅包含狀態與處理函式，**不會**渲染按鈕。請在欄位的 `endAdornment` 中提供您自己的 `IconButton`，並使用該 hook 的 `type` 來驅動輸入框類型：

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

用於檢查「此電子郵件是否已被註冊？」等情況：

```typescript
const Schema = z.object({
  email: z.string().email()
    .refine(async (email) => !(await isEmailTaken(email)), {
      message: 'Email already taken',
    }),
});
```

請使用 `mode: 'onBlur'` —— 若每次按鍵都觸發驗證將會對伺服器造成過大負擔。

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

## 無障礙性 {#accessibility}

每個 `Field.*` 都具備以下特性：
- 擁有程式化的 `<label>`（透過 MUI 的 `TextField` / `FormControlLabel`）。
- 處於錯誤狀態時會設定 `aria-invalid`。
- 設定 `aria-describedby` 以連結至輔助／錯誤訊息。
- 傳入 `required` 時會設定 `aria-required`。
- 原生支援鍵盤導覽。

對於透過 `<Controller>` 連接的自訂控制項，請遵循相同的契約 —— 傳入能對應至 ARIA 屬性的 `error` + `helperText` 屬性。

## 反模式 {#anti-patterns}

- **混用受控與非受控欄位。** 選擇一種方式（`Field.*` 是透過 react-hook-form 管理的受控欄位）並保持一致。
- **對所有欄位使用 `mode: 'onChange'`。** 這會帶來令人困擾的使用者體驗；使用者還沒輸入完就會看到錯誤訊息。請改用 `onTouched` 或 `onSubmit`。
- **使用 Toast 顯示表單錯誤。** 請在表單內嵌使用 `<FormAlert>`（透過 children 傳入訊息）。
- **將 `error` 物件傳給 `<FormAlert>`。** 它沒有 `error` prop — 請將訊息字串作為 children 傳入。
- **期待 `SchemaProvider` 負責驗證或渲染欄位。** 它僅提供在地化訊息；驗證仍由 `zodResolver` 處理。
- **在 zod 之上額外加上自訂 HTML5 驗證。** 請專注使用 zod；從 schema 產生的 HTML5 屬性僅用於提升操作體驗。
- **每次按鍵時都重新執行非同步驗證。** 請加上防抖（debounce）處理或改移至 `onBlur`。
- **將表單狀態儲存在全域 store 中。** 請使用 react-hook-form 管理表單狀態；只將最終送出的值往上層傳遞。

## 延伸閱讀 {#see-also}

- [元件目錄 / Field](./components.md#field) — `Field` API
- [Hooks 目錄](./hooks-catalog.md) — `usePasswordVisibility`、`useFocusTrap` 等
- [區塊 / AuthBlock](./blocks.md#authblock) — 預先建置的登入流程
- [zod 文件](https://zod.dev/) — schema 撰寫指南
- [react-hook-form](https://react-hook-form.com/) — 表單狀態管理
