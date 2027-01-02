---
sidebar_position: 5
id: "ja/frontend/prism/forms"
slug: "/ja/docs/frontend/prism/forms"
title: "フォーム"
description: "react-hook-form + zod + Prism Field によるスキーマ対応フォーム。"
locale: "ja"
canonicalId: "frontend/prism/forms"
canonicalSha256: "079668c46de167cf"
---

# フォーム {#forms}

Prism のフォームレイヤーは **react-hook-form** + **zod** で構成されており、RHF にバインドされた入力コンポーネントの名前空間である `Field` と、ローカライズされたバリデーションメッセージ用のオプションの i18n プロバイダー（`SchemaProvider`）を備えています。

スキーマ駆動のフィールド推論は**行いません**。zod スキーマを記述して `zodResolver` 経由で `useForm` に接続し、`name` で指定した `Field.*` コンポーネントを配置します。バリデーションはリゾルバーを通じて実行され、各 `Field` は react-hook-form の状態から自身のエラーを読み取り、インラインでレンダリングします。

## 構成要素 {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="ja" />

1. **zod スキーマ** — 形状とバリデーションの信頼できる唯一の情報源（Source of Truth）であり、`zodResolver` を介して接続されます。
2. **react-hook-form** — `useForm` + `FormProvider` がフォームの状態を管理します。`Field.*` コンポーネントは内部で `useFormContext()` を呼び出すため、`<FormProvider>` の内側でレンダリングする必要があります。
3. **`Field.*` コンポーネント** — `Field` 名前空間に属する RHF バインド済み入力コンポーネントであり、`name` によってアドレス指定されます。

`Field` はパッケージルートおよび `components` サブパスからエクスポートされています。`zodResolver` は `@hookform/resolvers/zod` から提供されます — Prism の依存関係に含まれていますが再エクスポートは**されない**ため、直接インポートしてください（これは Prism 自身のブロックが使用しているのと同じインポート方法です）：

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

:::note{title="FormAlert はメッセージを children として受け取ります"}
`<FormAlert>` は `error` prop を受け取りません。メッセージはその `children` として渡します。react-hook-form のエラーは `FieldError` オブジェクトであるため、エラーオブジェクトそのものではなく `errors.root.message`（文字列）を渡してください。詳細は下記の[エラー表示](#error-display)を参照してください。
:::

## ローカライズされたバリデーションメッセージ（オプション） {#localized-validation-messages-optional}

`SchemaProvider` は `schema` prop を**受け取らず**、フィールドのレンダリングも**制御しません**。代わりに、i18n コンテキスト（翻訳関数 `t`、`locale`、およびオプションの `messages` オーバーライド）を提供し、事前翻訳された zod スキーマビルダーのセットを生成します。`useSchema()`（`{ t, locale, schema }` を返します）でこれらを取得し、`schema.*` ヘルパーからフォームスキーマを構成することで、バリデーションエラーがローカライズされて出力されます。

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

`schema` ヘルパーは `email()`、`phone()`、`date()` / `dateOptional()`、`boolean()` / `booleanOptional()`、`editor()`、`file()` / `fileOptional()` / `files()`、`url()` / `urlOptional()`、`password()`、`required()`、`sliderRange()`、`nullableInput()`、`confirm()` などのビルダーを公開しており、それぞれ呼び出しごとのメッセージオーバーライドを受け付けます。i18n ライブラリがない場合でも、スタンドアロンのファクトリーを介してデフォルトの英語メッセージを取得できます：

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` は例外をスローしないバリアントであり、プロバイダー外では `null` を返すため、どちらの環境でもレンダリングされ得るコンポーネントに適しています。

## フィールドの種類 {#field-types}

各コントロールは `Field` 名前空間のメンバーです。すべてのフィールドは `name`（RHF パス）を受け取り、react-hook-form からエラーを読み取ってコントロールの下にエラーメッセージをインラインでレンダリングします。ほとんどのコンポーネントは追加の props を基盤となる MUI コンポーネントにそのまま渡します。テキスト系フィールドでは、インラインバリデーション用のオプションの `rules` prop（react-hook-form の `RegisterOptions`）も受け付けます。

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

完全な名前空間（`packages/prism/src/components/field/index.ts`）：

| メンバー | コンポーネント | 備考 |
| -------- | -------------- | ---- |
| `Field.Text` | テキスト入力 | MUI `TextField`；`type`、`multiline`、`rows` がそのまま渡されます |
| `Field.Number` | 数値入力 | `min`/`max`/`decimals`/`allowNegative`；`number` 型を格納します |
| `Field.Select` | ドロップダウン | `options: { value, label, disabled? }[]` + `placeholder`；Prism のフォーカスをリセットする `TextField` ラッパーを使用し、オブジェクト形式と関数形式の両方の `slotProps.formHelperText` / `slotProps.select` をマージします |
| `Field.Checkbox` | チェックボックス | `label`、`helperText`、`indeterminate` |
| `Field.Switch` | トグル | `label`、`labelPlacement` |
| `Field.Radio` | ラジオグループ | `options: { value, label, disabled? }[]`、`row` |
| `Field.Autocomplete` | 検索可能なセレクト | `options`、`loading`、`noOptionsText` に加え、`disablePortal` および `slotProps`（モーダルダイアログのアクセシビリティツリー内にポップアップを保持するための `slotProps={{ popper: { container: () => paperRef.current } }}` など；`@omnitron-dev/prism/components` から `FieldAutocomplete` として直接インポートすることも可能） |
| `Field.MultiSelect` | チップ付き複数選択 | `options`、`maxSelections`、`limitTags` |
| `Field.Rating` | 星評価 | `showValue` |
| `Field.Slider` | レンジスライダー | `showValue`、`unit`、`formatValue` |
| `Field.DatePicker` | 日付ピッカー（MUI X） | ISO 文字列を格納；`minDate`/`maxDate`/`disablePast`（`PrismDatePicker`/`PrismTimePicker`/`PrismDateTimePicker` はフォーカスを復元する前にモバイルダイアログの終了を待機し、遅延した閉じる際のビュー変更を無視し、古い `onValidityChange` 判定を防ぎます） |
| `Field.TimePicker` | 時刻ピッカー（MUI X） | |
| `Field.DateTimePicker` | 日時ピッカー（MUI X） | |
| `Field.MultiCheckbox` | チェックボックスグループ | |
| `Field.MultiSwitch` | スイッチグループ | |
| `Field.Code` | OTP / PIN 入力 | `length`、`type` |
| `Field.Upload` | ドロップゾーンアップロード | `multiple`、`thumbnail`；値は `File`/`File[]`/URL；ライブ状態の `File` ごとに 1 つのオブジェクト URL を管理し（置換/削除/アンマウント時に破棄）、フォーム/フィールド/値/disabled の変更後に発生した古い非同期ドロップを破棄します。日付/時刻ピッカーやエディターバンドルを除外するには、`@omnitron-dev/prism/components/field/upload` から `FieldUpload`、`FieldUploadBox`、`FieldUploadAvatar` をインポートしてください。 |
| `Field.UploadBox` | コンパクトなアップロードボックス | 同じオブジェクト URL ライフサイクルおよび古いドロップ保護を共有 |
| `Field.UploadAvatar` | 円形アバターアップロード | 同じオブジェクト URL ライフサイクルおよび古いドロップ保護を共有 |
| `Field.Phone` | 国際電話番号 | `defaultCountry`、`preferredCountries` |
| `Field.CountrySelect` | 国セレクター | |
| `Field.Editor` | リッチテキストエディター | textarea フォールバックまたはカスタム |
| `Field.CustomEditor` | ヘッドレスエディター | render-prop |

幅の狭いヘッダーでは、フィールドに制限された幅とアクセシブルなラベルを指定してください。Prism 0.4.13 以降、テーマは選択された長い値をどちらの書字方向でもシェブロンの手前で省略表示します。メニュー側には引き続き完全なオプションが表示されます。トリガーの行レイアウトを維持するため、カスタム値用のアイコンやチップは独自の子要素内に配置してください。

（Select / Radio / MultiSelect / Autocomplete は `options` 配列を受け取ります。`<MenuItem>` を子要素として受け取ることは**ありません**。）

`Field.*` ラッパーのない入力には、`<Controller>`（または `useController`）を使用して手動でフィールドを接続します：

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

## バリデーションモード {#validation-modes}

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

推奨事項：
- **`onSubmit`** — 短いフォーム、摩擦の少ない UX 向け
- **`onTouched`** — 最も汎用的；ユーザーがフィールドを操作した後にのみエラーが表示されます
- **`onChange`** — パスワード強度メーターやライブプレビューが必要な場合にのみ使用してください

## エラー表示 {#error-display}

<PrismExample example="alert" hydrate="visible" locale="ja" />

### フィールドごとのインライン表示 {#inline-per-field}

すべての `Field.*` コンポーネントは、`form.formState.errors[name]` が設定されると、入力欄の下にエラーメッセージを自動的にレンダリングします — 内部の `<Controller>` から `fieldState.error` を読み取り、MUI コントロールの `helperText` にメッセージを渡します（`error`、`aria-invalid`、`aria-describedby` も接続されます）。追加のマークアップは不要です。

### フォームレベル {#form-level}

ルートエラー（サーバー側の拒否やビジネスルールの失敗）には `<FormAlert>` を使用します。これはフォームレベルのエラーに対するプラットフォームの標準インライン表示サーフェスです（Error-UX ポリシーに準拠：フォームの失敗は `FormAlert` でインライン表示、バックグラウンドイベントはトースト表示）。メッセージは **children** として渡します：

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

`<FormAlert>` の props（`packages/prism/src/components/alert/alert.tsx`）：

| Prop | 型 | デフォルト | 備考 |
| ---- | -- | ---------- | ---- |
| `children` | `ReactNode` | — | アラート本文 — エラーメッセージをここに渡します |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | メッセージの上のオプションの見出し |
| `onClose` | `() => void` | — | 閉じる（×）ボタンをレンダリングします；エラーをクリアする処理を指定してください |
| `autoScroll` | `boolean` | `true` | マウント時にアラートが画面内に入るようスクロールします |
| `sx` | `SxProps` | — | スタイルオーバーライド |

`role="alert"` + `aria-live="assertive"` が設定されるため、スクリーンリーダーがメッセージを即座に読み上げます。また、画面下部の見えない位置にあるエラーを見落とさないよう、自動的にビュー内へスクロールします。

**トーストではなくインラインのフォームエラーを使用する** — トーストは消えてしまいますが、ユーザーはフィールドを修正している間、エラーが表示され続けている必要があります。

### サーバーバリデーションのマージ {#server-validation-merging}

HTTP 経由では、`HttpClient` は `HttpRefusalError` インターフェース（`{ status?, code?, details? }`）に一致するプレーンな `Error` で reject します。一方、`WebSocketClient` / `HttpRemotePeer` は `TitanError` を再構築します（どちらも `details.errors` の下に `{ path, message, code }` 項目の配列としてフィールドの問題を公開します）。HTTP と WebSocket の両方のトランスポートでハンドラーが動作するように、`@omnitron-dev/netron-browser/middleware` の `errorStatus(e)` を使用してください：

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

フィールド単位のサーバーエラーは、クライアント側のエラーとまったく同じように一致する `Field.*` に反映されます — 特別な UI パスは不要で、フィールドがインラインでレンダリングします。

## 送信状態 {#submit-state}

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

| 状態 | 意味 |
| ---- | ---- |
| `isSubmitting` | 送信処理が実行中 |
| `isValid` | 現在の値がスキーマを満たしている |
| `isDirty` | 少なくとも 1 つのフィールドがデフォルト値から変更された |
| `isSubmitted` | フォームが少なくとも 1 回送信された |
| `isSubmitSuccessful` | 最後の送信で例外がスローされなかった |
| `submitCount` | 合計送信回数 |

## 動的フォーム {#dynamic-forms}

### 条件付きフィールド {#conditional-fields}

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

スキーマは条件付きの形状を受け入れられる必要があります。`z.discriminatedUnion` を使うのがクリーンな方法です：

```typescript
const Schema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('admin'), adminScope: z.string() }),
  z.object({ role: z.literal('user') }),
]);
```

### フィールド配列 {#field-arrays}

`Field.*` コンポーネントはインデックスパス（`items.0.label`、`items.1.label`、…）で配列メンバーを指定するため、react-hook-form の `useFieldArray` とそのまま組み合わせられます：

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

配列用のスキーマ：

```typescript
items: z.array(z.object({
  label: z.string().min(1),
  value: z.string().min(1),
})).min(1, 'At least one item required').max(10),
```

## マルチステップウィザード {#multi-step-wizards}

<PrismExample example="stepper" hydrate="visible" locale="ja" />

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

`form.trigger(name)` はサブセットのみをバリデーションするため、完全な送信を確定せずに「次へ」の進行制御を行えます。（ステップコンポーネントは `useFormContext()` 経由で状態を読み取るため、`form` prop は不要です。）

## パターン {#patterns}

### パスワード表示の切り替え {#password-visibility-toggle}

`usePasswordVisibility()` は `{ visible, toggle, show, hide, type }` を返します — 状態とハンドラーのみであり、ボタン自体はレンダリング**しません**。フィールドの `endAdornment` に独自の `IconButton` を配置し、フックから取得した `type` を入力欄に適用してください：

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

### 非同期フィールドバリデーション {#async-field-validation}

「このメールアドレスはすでに使用されているか」といったチェック向け：

```typescript
const Schema = z.object({
  email: z.string().email()
    .refine(async (email) => !(await isEmailTaken(email)), {
      message: 'Email already taken',
    }),
});
```

`mode: 'onBlur'` を使用してください — キー入力ごとにリクエストを送るとサーバーに過剰な負荷がかかります。

### 楽観的送信 {#optimistic-submit}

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

## アクセシビリティ {#accessibility}

すべての `Field.*` コンポーネントには以下が備わっています：
- プログラム的な `<label>`（MUI の `TextField` / `FormControlLabel` 経由）。
- エラー状態のときの `aria-invalid` の設定。
- ヘルパー/エラーメッセージにリンクする `aria-describedby` の設定。
- `required` が渡されたときの `aria-required` の設定。
- ネイティブのキーボードナビゲーションのサポート。

`<Controller>` 経由で接続するカスタムコントロールについても、同じ契約に従い、ARIA 属性にマッピングされる `error` + `helperText` props を渡してください。

## アンチパターン {#anti-patterns}

- **制御された（controlled）フィールドと非制御（uncontrolled）フィールドの混在。** どちらか一方（`Field.*` は react-hook-form によって制御されます）を選び、一貫させてください。
- **すべてに `mode: 'onChange'` を使用する。** ユーザーが入力を終える前にエラーが表示され、UX が悪化します。`onTouched` または `onSubmit` を使用してください。
- **フォームエラーにトーストを使用する。** `<FormAlert>` をインラインで使用してください（メッセージは children で渡します）。
- **`<FormAlert>` に `error` オブジェクトを渡す。** `error` prop は存在しません — メッセージ文字列を children として渡してください。
- **`SchemaProvider` がバリデーションやフィールドのレンダリングを行うと期待する。** これはローカライズされたメッセージを提供するだけであり、バリデーションは引き続き `zodResolver` が担います。
- **zod に重ねてカスタムの HTML5 バリデーションを追加する。** zod を選んでください；スキーマ由来の HTML5 属性はあくまで操作性（ergonomics）のためのものです。
- **キー入力ごとに非同期再バリデーションを実行する。** デバウンスするか、`onBlur` に移行してください。
- **フォームの状態をグローバルストアに保存する。** フォームの状態管理には react-hook-form を使用し、最終的に送信された値のみを上位に引き上げてください。

## 関連項目 {#see-also}

- [コンポーネントカタログ / Field](./components.md#field) — `Field` API
- [フックカタログ](./hooks-catalog.md) — `usePasswordVisibility`、`useFocusTrap` など
- [ブロック / AuthBlock](./blocks.md#authblock) — 事前構築済みのサインインフロー
- [zod ドキュメント](https://zod.dev/) — スキーマ作成
- [react-hook-form](https://react-hook-form.com/) — フォーム状態管理
