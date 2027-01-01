---
sidebar_position: 5
id: "zh-tw/frontend/prism/forms"
slug: "/zh-tw/docs/frontend/prism/forms"
title: "表單"
description: "結合 react-hook-form、zod 與 Prism Field 的 Schema 感知表單。"
locale: "zh-tw"
canonicalId: "frontend/prism/forms"
canonicalSha256: "60ed7f4dcd7488ee"
---

# 表單 {#forms}

Prism 的表單層結合了 **react-hook-form** 與 **zod**，並提供綁定 RHF 的 `Field` 輸入元件命名空間，以及可選的 i18n Provider（`SchemaProvider`）來產生在地化驗證訊息。

本層**不採用**由 Schema 驅動的欄位推論。你需要撰寫 zod Schema、透過 `zodResolver` 接入 `useForm`，並以 `name` 指定對應的 `Field.*` 元件位置。驗證會經由 resolver 執行；每個 `Field` 都會從 react-hook-form 狀態讀取自身的錯誤並於行內呈現。

## 組成要素 {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="zh-tw" />

1. **zod Schema** — 資料結構與驗證規則的單一真實來源，透過 `zodResolver` 接入。
2. **react-hook-form** — 由 `useForm` 與 `FormProvider` 持有表單狀態。`Field.*` 元件內部會呼叫 `useFormContext()`，因此必須在 `<FormProvider>` 內算繪。
3. **`Field.*` 元件** — 來自 `Field` 命名空間、已綁定 RHF 的輸入元件，透過 `name` 定址。

`Field` 從套件根目錄以及 `components` 子路徑匯出。`zodResolver` 來自 `@hookform/resolvers/zod` — 它是 Prism 的相依套件但**不會**重新匯出，因此請直接匯入（這與 Prism 自身區塊使用的匯入方式相同）：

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
`<FormAlert>` 不接受 `error` prop，訊息內容是透過其 `children` 傳入。react-hook-form 的錯誤為 `FieldError` 物件，因此請傳入 `errors.root.message`（字串），而非錯誤物件本身。請參閱下方的[錯誤顯示](#error-display)。
:::

## 在地化驗證訊息（選用） {#localized-validation-messages-optional}

`SchemaProvider` **不接受** `schema` prop，也**不會**驅動欄位算繪。它負責提供一個 i18n context — 包含翻譯函式 `t`、`locale` 與選用的 `messages` 覆寫設定 — 用來產生一組預先翻譯好的 zod Schema 建構器。你可以透過 `useSchema()` 讀取它們（回傳 `{ t, locale, schema }`），並使用 `schema.*` 輔助函式組合表單 Schema，讓驗證錯誤以在地化文字輸出。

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

`schema` 輔助物件公開了如 `email()`、`phone()`、`date()` / `dateOptional()`、`boolean()` / `booleanOptional()`、`editor()`、`file()` / `fileOptional()` / `files()`、`url()` / `urlOptional()`、`password()`、`required()`、`sliderRange()`、`nullableInput()` 與 `confirm()` 等建構器 — 每個建構器皆支援單次呼叫層級的訊息覆寫。若未使用 i18n 函式庫，仍可透過獨立工廠函式取得預設的英文訊息：

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` 是不會擲出例外的變體 — 當元件位於 Provider 之外時會回傳 `null`，適合在有無 Provider 情境下皆可能算繪的元件使用。

## 欄位類型 {#field-types}

每個控制項都是 `Field` 命名空間的成員。每個欄位都接收 `name`（RHF 路徑），從 react-hook-form 讀取錯誤並於控制項下方行內呈現錯誤訊息。多數欄位會將額外 props 透傳至底層 MUI 元件；文字類欄位也接受選用的 `rules` prop（react-hook-form `RegisterOptions`）以進行行內驗證。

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
| `Field.Text` | 文字輸入 | MUI `TextField`；會透傳 `type`、`multiline`、`rows` |
| `Field.Number` | 數值輸入 | `min`/`max`/`decimals`/`allowNegative`；儲存 `number` 型別值 |
| `Field.Select` | 下拉選單 | `options: { value, label, disabled? }[]` 與 `placeholder` |
| `Field.Checkbox` | 核取方塊 | `label`、`helperText`、`indeterminate` |
| `Field.Switch` | 開關 | `label`、`labelPlacement` |
| `Field.Radio` | 單選按鈕群組 | `options: { value, label, disabled? }[]`、`row` |
| `Field.Autocomplete` | 可搜尋選單 | `options`、`loading`、`noOptionsText`，以及 `disablePortal` 與 `slotProps`（例如 `slotProps={{ popper: { container: () => paperRef.current } }}`，可讓彈出層保留在互動視窗的無障礙樹內；亦可直接從 `@omnitron-dev/prism/components` 匯入 `FieldAutocomplete`） |
| `Field.MultiSelect` | 標籤式多選 | `options`、`maxSelections`、`limitTags` |
| `Field.Rating` | 星級評分 | `showValue` |
| `Field.Slider` | 範圍滑桿 | `showValue`、`unit`、`formatValue` |
| `Field.DatePicker` | 日期選擇器（MUI X） | 儲存 ISO 字串；`minDate`/`maxDate`/`disablePast`（`PrismDatePicker`/`PrismTimePicker`/`PrismDateTimePicker` 會等待行動版對話框退場後再恢復焦點、忽略延遲關閉造成的檢視切換，並避免過時的 `onValidityChange` 判斷） |
| `Field.TimePicker` | 時間選擇器（MUI X） | |
| `Field.DateTimePicker` | 結合日期與時間（MUI X） | |
| `Field.MultiCheckbox` | 核取方塊群組 | |
| `Field.MultiSwitch` | 開關群組 | |
| `Field.Code` | OTP / PIN 輸入 | `length`、`type` |
| `Field.Upload` | 拖放上傳 | `multiple`、`thumbnail`；值為 `File`/`File[]`/URL；會為每個作用中的 `File` 管理單一 object URL（於替換／移除／卸載時撤銷），並在表單／欄位／值／停用狀態變更後捨棄過時的非同步拖放結果。可從 `@omnitron-dev/prism/components/field/upload` 匯入 `FieldUpload`、`FieldUploadBox` 與 `FieldUploadAvatar`，以略過日期／時間選擇器與編輯器套件體積。 |
| `Field.UploadBox` | 精簡上傳框 | 共用相同的 object-URL 生命週期與過時拖放防護機制 |
| `Field.UploadAvatar` | 圓形頭像上傳 | 共用相同的 object-URL 生命週期與過時拖放防護機制 |
| `Field.Phone` | 國際電話號碼 | `defaultCountry`、`preferredCountries` |
| `Field.CountrySelect` | 國家選擇器 | |
| `Field.Editor` | 富文本編輯器 | 支援 textarea 備援或自訂實作 |
| `Field.CustomEditor` | 無頭編輯器 | render-prop 模式 |

針對較窄的標頭區域，請為欄位設定有限寬度與無障礙標籤。從 Prism 0.4.13 起，佈景主題會在兩種閱讀方向上於箭頭符號之前截斷過長的已選值，而選單仍會顯示完整選項。請將自訂值的圖示或晶片保留在各自的子元素內，以維持觸發器原有的單行版面配置。

（Select / Radio / MultiSelect / Autocomplete 接收 `options` 陣列；它們**不接收** `<MenuItem>` 子元素。）

對於沒有 `Field.*` 包裝器的輸入控制項，請改用 `<Controller>`（或 `useController`）手動連接欄位：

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
- **`onTouched`** — 最泛用的選項；使用者僅在與欄位互動後才會看到錯誤
- **`onChange`** — 僅適用於密碼強度計或即時預覽等情境

## 錯誤顯示 {#error-display}

<PrismExample example="alert" hydrate="visible" locale="zh-tw" />

### 單一欄位行內錯誤 {#inline-per-field}

當 `form.formState.errors[name]` 被設定時，每個 `Field.*` 元件都會自動於輸入框下方呈現錯誤訊息 — 它會從內部的 `<Controller>` 讀取 `fieldState.error`，並將訊息傳入 MUI 控制項的 `helperText`（同時接妥 `error`、`aria-invalid` 與 `aria-describedby`），無需額外標記。

### 表單層級錯誤 {#form-level}

針對根層級錯誤（伺服器端拒絕、商業邏輯規則失敗），請使用 `<FormAlert>`。它是平台規範的表單層級行內錯誤呈現介面（依據 Error-UX 政策：表單失敗透過 `FormAlert` 行內顯示，背景事件透過 toast 提示）。訊息透過 **children** 傳入：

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

| Prop | 型別 | 預設值 | 說明 |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | 提示主體 — 錯誤訊息放於此處 |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | 訊息上方的選用標題 |
| `onClose` | `() => void` | — | 算繪關閉（×）按鈕；應清除該錯誤 |
| `autoScroll` | `boolean` | `true` | 掛載時自動捲動至提示可見位置 |
| `sx` | `SxProps` | — | 樣式覆寫 |

它會設定 `role="alert"` 與 `aria-live="assertive"`，讓螢幕閱讀器立即播報訊息，並自動捲動至可視範圍內，確保頁面折線下方的錯誤不會被忽略。

**表單錯誤應採行內顯示，而非 toast** — toast 會自動消失；使用者在修正欄位時需要持續看到錯誤訊息。

### 伺服器驗證錯誤合併 {#server-validation-merging}

瀏覽器端 RPC 錯誤會以 `TitanError` / `NetronError` 形式傳回（包含 `code`、`httpStatus` 與 `details`，其中伺服器端驗證錯誤會於 `details.validationErrors` 攜帶由 `{ path, message, code }` 項目組成的陣列）：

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

個別欄位的伺服器錯誤會直接對應至相符的 `Field.*`，運作方式與用戶端錯誤完全相同 — 無需特殊 UI 路徑，欄位會直接在行內呈現。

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
| `isSubmitting` | 正在送出中 |
| `isValid` | 目前值通過 Schema 驗證 |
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

Schema 必須能接受條件式結構，使用 `z.discriminatedUnion` 是最簡潔的做法：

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

陣列對應的 Schema：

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

`form.trigger(name)` 可驗證部分欄位子集 — 讓你在進入「下一步」前先進行閘控檢查，而無需觸發完整表單送出。（步驟元件透過 `useFormContext()` 讀取狀態，因此不需要傳入 `form` prop。）

## 常見模式 {#patterns}

### 密碼顯示切換 {#password-visibility-toggle}

`usePasswordVisibility()` 會回傳 `{ visible, toggle, show, hide, type }` — 僅包含狀態與處理函式，**不會**算繪按鈕。請在欄位的 `endAdornment` 中自行提供 `IconButton`，並由該 hook 驅動輸入框的 `type`：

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

針對如「此電子郵件是否已被註冊？」的檢查：

```typescript
const Schema = z.object({
  email: z.string().email()
    .refine(async (email) => !(await isEmailTaken(email)), {
      message: 'Email already taken',
    }),
});
```

請使用 `mode: 'onBlur'` — 每次按鍵都觸發驗證會對伺服器造成過度負擔。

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

## 無障礙設計 {#accessibility}

每個 `Field.*` 皆具備以下特性：
- 具備程式化 `<label>`（透過 MUI 的 `TextField` / `FormControlLabel`）。
- 處於錯誤狀態時會設定 `aria-invalid`。
- 設定連結至輔助／錯誤訊息的 `aria-describedby`。
- 傳入 `required` 時會設定 `aria-required`。
- 原生支援鍵盤導覽。

對於透過 `<Controller>` 接線的自訂控制項，請遵循相同契約 — 傳入能對應至 ARIA 屬性的 `error` 與 `helperText` props。

## 反模式 {#anti-patterns}

- **混用受控與非受控欄位。** 請擇一並保持一致（`Field.*` 皆透過 react-hook-form 受控）。
- **全部表單皆使用 `mode: 'onChange'`。** 這會破壞體驗；使用者尚未輸入完成就會看到錯誤提示。請改用 `onTouched` 或 `onSubmit`。
- **使用 toast 顯示表單錯誤。** 請改用行內的 `<FormAlert>`（透過 children 傳入訊息）。
- **將 `error` 物件直接傳給 `<FormAlert>`。** 它沒有 `error` prop — 請將訊息字串作為 children 傳入。
- **期待 `SchemaProvider` 執行驗證或算繪欄位。** 它僅提供在地化訊息；驗證仍由 `zodResolver` 負責。
- **在 zod 之上疊加自訂 HTML5 驗證。** 統一使用 zod；來自 Schema 的 HTML5 屬性僅用於輔助互動體驗。
- **每次按鍵都重新執行非同步驗證。** 請加上防抖（debounce）或改為 `onBlur`。
- **將表單狀態存放在全域 store 中。** 請使用 react-hook-form 管理表單狀態；僅將最終送出的值提升至外部。

## 延伸閱讀 {#see-also}

- [元件目錄 / Field](./components.md#field) — `Field` API 參考
- [Hooks 目錄](./hooks-catalog.md) — `usePasswordVisibility`、`useFocusTrap` 等
- [Blocks / AuthBlock](./blocks.md#authblock) — 預建的登入流程
- [zod 文件](https://zod.dev/) — Schema 撰寫指南
- [react-hook-form](https://react-hook-form.com/) — 表單狀態管理
