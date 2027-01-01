---
sidebar_position: 5
id: "ja/frontend/prism/forms"
slug: "/ja/docs/frontend/prism/forms"
title: "フォーム"
description: "react-hook-form + zod + Prism Field によるスキーマ対応フォーム"
locale: "ja"
canonicalId: "frontend/prism/forms"
canonicalSha256: "3e8bbad2dce88ade"
---

# フォーム {#forms}

Prism のフォームレイヤーは、**react-hook-form** + **zod** に加え、RHF にバインドされた入力コンポーネントの名前空間である `Field` と、ローカライズされたバリデーションメッセージ用の任意の i18n プロバイダー（`SchemaProvider`）で構成されています。

スキーマ駆動のフィールド推論は**ありません**。zod スキーマを記述し、`zodResolver` を介して `useForm` に接続し、`name` で指定した `Field.*` コンポーネントを配置します。バリデーションはリゾルバーを通じて実行され、各 `Field` は react-hook-form の状態から自身のエラーを読み取ってインラインで描画します。

## 構成要素 {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="ja" />

1. **zod スキーマ** — 構造とバリデーションの信頼できる唯一の情報源（Single Source of Truth）であり、`zodResolver` を介して接続します。
2. **react-hook-form** — `useForm` + `FormProvider` がフォーム状態を管理します。`Field.*` コンポーネントは内部で `useFormContext()` を呼び出すため、`<FormProvider>` の内側で描画する必要があります。
3. **`Field.*` コンポーネント** — `Field` 名前空間に属する RHF バインド済みの入力コンポーネントで、`name` によって対象を指定します。

`Field` はパッケージルートおよび `components` サブパスからエクスポートされます。`zodResolver` は `@hookform/resolvers/zod` から提供されます — これは Prism の依存パッケージですが再エクスポートは**されていない**ため、直接インポートしてください（これは Prism 自身のブロックでも使用しているのと同じインポート方法です）。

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
`<FormAlert>` は `error` prop を受け取りません。メッセージはその `children` として渡します。react-hook-form のエラーは `FieldError` オブジェクトであるため、エラーオブジェクトそのものではなく `errors.root.message`（文字列）を渡してください。詳細は以下の[エラー表示](#error-display)を参照してください。
:::

## バリデーションメッセージのローカライズ（任意） {#localized-validation-messages-optional}

`SchemaProvider` は `schema` prop を**受け取らず**、フィールドの描画も制御**しません**。翻訳関数 `t`、`locale`、および任意の `messages` オーバーライドを含む i18n コンテキストを提供し、事前翻訳済みの zod スキーマビルダー一式を生成します。`{ t, locale, schema }` を返す `useSchema()` でこれらを読み取り、`schema.*` ヘルパーからフォームスキーマを構成することで、バリデーションエラーがローカライズされた状態で出力されます。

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

`schema` ヘルパーは、`email()`、`phone()`、`date()` / `dateOptional()`、`boolean()` / `booleanOptional()`、`editor()`、`file()` / `fileOptional()` / `files()`、`url()` / `urlOptional()`、`password()`、`required()`、`sliderRange()`、`nullableInput()`、`confirm()` などのビルダーを公開しており、それぞれ呼び出しごとにメッセージのオーバーライドを受け付けます。i18n ライブラリがない場合でも、スタンドアロンのファクトリー経由でデフォルトの英語メッセージを取得できます。

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` は例外をスローしないバリアントで、プロバイダー外では `null` を返します。どちらの環境でも描画される可能性があるコンポーネント向けです。

## フィールドの種類 {#field-types}

各コントロールは `Field` 名前空間のメンバーです。すべてのフィールドは `name`（RHF のパス）を受け取り、react-hook-form からエラーを読み取ってコントロールの直下にインラインでエラーメッセージを描画します。ほとんどは追加の props を基となる MUI コンポーネントへそのまま渡します。テキスト系のフィールドでは、インラインバリデーション用の任意の `rules` prop（react-hook-form の `RegisterOptions`）も受け付けます。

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

完全な名前空間（`packages/prism/src/components/field/index.ts`）は以下のとおりです。

| メンバー | コンポーネント | 備考 |
| ------ | --------- | ----- |
| `Field.Text` | テキスト入力 | MUI `TextField`。`type`、`multiline`、`rows` をそのまま渡します |
| `Field.Number` | 数値入力 | `min` / `max` / `decimals` / `allowNegative`。`number` を格納します |
| `Field.Select` | ドロップダウン | `options: { value, label, disabled? }[]` + `placeholder` |
| `Field.Checkbox` | チェックボックス | `label`、`helperText`、`indeterminate` |
| `Field.Switch` | トグル | `label`、`labelPlacement` |
| `Field.Radio` | ラジオグループ | `options: { value, label, disabled? }[]`、`row` |
| `Field.Autocomplete` | 検索可能な選択 | `options`、`loading`、`noOptionsText` に加え、`disablePortal` と `slotProps`（例: モーダルダイアログのアクセシビリティツリー内にポップアップを保持するための `slotProps={{ popper: { container: () => paperRef.current } }}`）に対応。`@omnitron-dev/prism/components` から `FieldAutocomplete` として直接インポートすることもできます |
| `Field.MultiSelect` | チップ付き複数選択 | `options`、`maxSelections`、`limitTags` |
| `Field.Rating` | 星評価 | `showValue` |
| `Field.Slider` | 範囲スライダー | `showValue`、`unit`、`formatValue` |
| `Field.DatePicker` | 日付ピッカー（MUI X） | ISO 文字列を格納。`minDate` / `maxDate` / `disablePast`（`PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` はフォーカスを戻す前にモバイルダイアログの終了を待機し、遅延した終了時のビュー変更を無視し、古い `onValidityChange` の判定を防ぎます） |
| `Field.TimePicker` | 時刻ピッカー（MUI X） | |
| `Field.DateTimePicker` | 日時ピッカー（MUI X） | |
| `Field.MultiCheckbox` | チェックボックスグループ | |
| `Field.MultiSwitch` | スイッチグループ | |
| `Field.Code` | OTP / PIN 入力 | `length`、`type` |
| `Field.Upload` | ドロップゾーンアップロード | `multiple`、`thumbnail`。値は `File` / `File[]` / URL です。有効な `File` ごとに 1 つのオブジェクト URL を管理し（置換・削除・アンマウント時に失効）、フォーム・フィールド・値・無効状態の変更後に発生した古い非同期ドロップを破棄します。日付/時刻ピッカーやエディターバンドルを除外するには、`@omnitron-dev/prism/components/field/upload` から `FieldUpload`、`FieldUploadBox`、`FieldUploadAvatar` をインポートしてください |
| `Field.UploadBox` | コンパクトなアップロードボックス | 同じオブジェクト URL ライフサイクルと古いドロップの保護を共有します |
| `Field.UploadAvatar` | 円形アバターアップロード | 同じオブジェクト URL ライフサイクルと古いドロップの保護を共有します |
| `Field.Phone` | 国際電話番号 | `defaultCountry`、`preferredCountries` |
| `Field.CountrySelect` | 国選択 | |
| `Field.Editor` | リッチテキストエディター | テキストエリアフォールバックまたはカスタム |
| `Field.CustomEditor` | ヘッドレスエディター | render-prop |

幅の狭いヘッダーでは、フィールドに制限付きの幅とアクセシブルなラベルを指定してください。Prism 0.4.13 以降、テーマはどちらの書字方向でもシェブロンの手前で長い選択値を省略表示します。メニュー内では引き続き完全な選択肢が表示されます。トリガーの行レイアウトを維持するため、カスタム値用のアイコンやチップは独自の子要素内に配置してください。

（Select / Radio / MultiSelect / Autocomplete は `options` 配列を受け取ります。`<MenuItem>` を子要素として受け取ることは**ありません**。）

`Field.*` ラッパーのない入力では、`<Controller>`（または `useController`）を使用して手動でフィールドを接続します。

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
- **`onSubmit`** — 短いフォームや摩擦の少ない UX 向け
- **`onTouched`** — 最も汎用的な設定。ユーザーがフィールドを操作した後にのみエラーが表示されます
- **`onChange`** — パスワード強度メーターやライブプレビューのようなケースにのみ使用します

## エラー表示 {#error-display}

<PrismExample example="alert" hydrate="visible" locale="ja" />

### フィールドごとのインライン表示 {#inline-per-field}

すべての `Field.*` コンポーネントは、`form.formState.errors[name]` が設定されると入力欄の下にエラーメッセージを自動的に描画します。内部の `<Controller>` から `fieldState.error` を読み取り、MUI コントロールの `helperText` にメッセージを渡します（`error`、`aria-invalid`、`aria-describedby` も接続されます）。追加のマークアップは不要です。

### フォームレベル {#form-level}

ルートエラー（サーバー側の拒否、ビジネスルール違反）には `<FormAlert>` を使用します。これはフォームレベルのエラーに対するプラットフォーム標準のインライン表示サーフェスです（Error-UX ポリシーに準拠：フォームの失敗は `FormAlert` によるインライン表示、バックグラウンドイベントはトースト通知）。メッセージは **children** として渡します。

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

`<FormAlert>` の props（`packages/prism/src/components/alert/alert.tsx`）：

| Prop | 型 | デフォルト | 備考 |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | アラート本体 — エラーメッセージをここに渡します |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | メッセージの上部に表示する任意の見出し |
| `onClose` | `() => void` | — | 閉じる（×）ボタンを描画します。エラーをクリアする処理を渡してください |
| `autoScroll` | `boolean` | `true` | マウント時にアラートがビュー内に入るようスクロールします |
| `sx` | `SxProps` | — | スタイルのオーバーライド |

スクリーンリーダーがメッセージを即座に読み上げられるように `role="alert"` + `aria-live="assertive"` を設定し、スクロール位置より下のエラーが見逃されないようにビュー内へ自動スクロールします。

**トーストではなくインラインのフォームエラーを使用する** — トーストは消えてしまいますが、ユーザーはフィールドを修正している間ずっとエラーを確認できる必要があります。

### サーバーバリデーションのマージ {#server-validation-merging}

HTTP 経由では、`HttpClient` は `HttpRefusalError` インターフェース（`{ status?, code?, details? }`）に一致するプレーンな `Error` で reject します。一方、`WebSocketClient` / `HttpRemotePeer` は `TitanError` を再構築します（どちらも `details.errors` 配下に `{ path, message, code }` 項目の配列としてフィールドの問題を公開します）。HTTP と WebSocket の両方のトランスポートでハンドラーが動作するように、`@omnitron-dev/netron-browser/middleware` の `errorStatus(e)` を使用してください。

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

フィールドごとのサーバーエラーはクライアント側のエラーとまったく同じように対応する `Field.*` に反映されます — 特別な UI パスは不要で、フィールドがインラインで描画します。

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
| ----- | ------- |
| `isSubmitting` | 送信処理を実行中 |
| `isValid` | 現在の値がスキーマを満たしている |
| `isDirty` | 少なくとも 1 つのフィールドがデフォルト値から変更されている |
| `isSubmitted` | フォームが少なくとも 1 回送信された |
| `isSubmitSuccessful` | 直近の送信で例外がスローされなかった |
| `submitCount` | 送信の合計回数 |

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

スキーマは条件付きの構造を受け入れる必要があります。`z.discriminatedUnion` を使うと綺麗に記述できます。

```typescript
const Schema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('admin'), adminScope: z.string() }),
  z.object({ role: z.literal('user') }),
]);
```

### フィールド配列 {#field-arrays}

`Field.*` コンポーネントはインデックスパス（`items.0.label`、`items.1.label`、…）で配列要素を指定できるため、react-hook-form の `useFieldArray` と直接組み合わせられます。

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

配列用のスキーマは以下のとおりです。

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

`form.trigger(name)` は一部のフィールドのみをバリデーションするため、完全な送信を確定せずに「次へ」の進行制御を行えます。（ステップコンポーネントは `useFormContext()` 経由で状態を読み取るため、`form` prop は不要です。）

## パターン {#patterns}

### パスワードの表示切り替え {#password-visibility-toggle}

`usePasswordVisibility()` は `{ visible, toggle, show, hide, type }` を返します — 状態とハンドラーのみを提供し、ボタン自体は描画**しません**。フィールドの `endAdornment` に独自の `IconButton` を配置し、入力の `type` をこのフックから駆動してください。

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

「このメールアドレスはすでに使用されているか」といったチェック向けです。

```typescript
const Schema = z.object({
  email: z.string().email()
    .refine(async (email) => !(await isEmailTaken(email)), {
      message: 'Email already taken',
    }),
});
```

`mode: 'onBlur'` を使用してください — すべてのキー入力でチェックするとサーバーに過剰な負荷がかかります。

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

すべての `Field.*` は以下を備えています。
- プログラム的に関連付けられた `<label>`（MUI の `TextField` / `FormControlLabel` 経由）。
- エラー状態時の `aria-invalid` の設定。
- ヘルパーメッセージやエラーメッセージと紐付ける `aria-describedby` の設定。
- `required` が渡された場合の `aria-required` の設定。
- ネイティブのキーボードナビゲーションのサポート。

`<Controller>` 経由で接続するカスタムコントロールでも同じ契約に従ってください — ARIA 属性にマッピングされる `error` + `helperText` props を渡します。

## アンチパターン {#anti-patterns}

- **制御コンポーネントと非制御コンポーネントの混在。** どちらか一方（`Field.*` は react-hook-form により制御されます）を選び、統一してください。
- **すべてに `mode: 'onChange'` を使うこと。** UX を損ねます。入力し終える前にユーザーへエラーが表示されてしまいます。`onTouched` または `onSubmit` を使用してください。
- **フォームエラーにトーストを使うこと。** インラインの `<FormAlert>` を使用してください（メッセージは children で渡します）。
- **`<FormAlert>` に `error` オブジェクトを渡すこと。** `error` prop は存在しません — メッセージ文字列を children として渡してください。
- **`SchemaProvider` がバリデーションやフィールド描画を行うと期待すること。** `SchemaProvider` はローカライズされたメッセージを提供するだけであり、バリデーションは引き続き `zodResolver` が担当します。
- **zod に加えてカスタムの HTML5 バリデーションを重ねること。** zod に統一してください。スキーマに由来する HTML5 属性はあくまで操作性向上のためのものです。
- **キー入力のたびに非同期の再バリデーションを実行すること。** デバウンスするか `onBlur` へ移行してください。
- **フォーム状態をグローバルストアに保存すること。** フォーム状態には react-hook-form を使用し、送信後の最終的な値のみを上位へ持ち上げてください。

## 関連項目 {#see-also}

- [コンポーネントカタログ / Field](./components.md#field) — `Field` API
- [フックカタログ](./hooks-catalog.md) — `usePasswordVisibility`、`useFocusTrap` など
- [Blocks / AuthBlock](./blocks.md#authblock) — ビルド済みのサインインフロー
- [zod ドキュメント](https://zod.dev/) — スキーマの作成方法
- [react-hook-form](https://react-hook-form.com/) — フォーム状態管理
