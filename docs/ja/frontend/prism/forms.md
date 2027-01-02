---
sidebar_position: 5
id: "ja/frontend/prism/forms"
slug: "/ja/docs/frontend/prism/forms"
title: "フォーム"
description: "react-hook-form + zod + Prism Field を使用したスキーマ対応フォーム。"
locale: "ja"
canonicalId: "frontend/prism/forms"
canonicalSha256: "cade63abbb86f263"
---

# フォーム {#forms}

Prism のフォームレイヤーは **react-hook-form** + **zod** に加え、RHF にバインドされた入力コンポーネントの `Field` 名前空間、およびローカライズされたバリデーションメッセージ用のオプションの i18n プロバイダー（`SchemaProvider`）で構成されています。

スキーマ駆動のフィールド推論は**ありません**。zod スキーマを作成し、`zodResolver` 経由で `useForm` に接続し、`name` を指定して `Field.*` コンポーネントを配置します。バリデーションはリゾルバーを通じて実行され、各 `Field` は react-hook-form の状態から自身のエラーを読み取り、インラインで描画します。

## 構成要素 {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="ja" />

1. **zod スキーマ** — 構造とバリデーションの単一の情報源（source of truth）であり、`zodResolver` 経由で接続します。
2. **react-hook-form** — `useForm` + `FormProvider` がフォームの状態を管理します。`Field.*` コンポーネントは内部で `useFormContext()` を呼び出すため、`<FormProvider>` の内側でレンダリングする必要があります。
3. **`Field.*` コンポーネント** — `Field` 名前空間から提供される RHF バインド済みの入力コンポーネントで、`name` によって参照されます。

`Field` はパッケージルートおよび `components` サブパスからエクスポートされます。`zodResolver` は `@hookform/resolvers/zod` から提供されます — これは Prism の依存関係ですが再エクスポートは**されない**ため、直接インポートしてください（これは Prism 自身のブロックで使用されているのと同じインポート方法です）：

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
`<FormAlert>` は `error` prop を受け取りません。メッセージはその `children` として渡します。react-hook-form のエラーは `FieldError` オブジェクトであるため、エラーオブジェクト自体ではなく `errors.root.message`（文字列）を渡してください。下記の[エラー表示](#error-display)を参照してください。
:::

## ローカライズされたバリデーションメッセージ（オプション） {#localized-validation-messages-optional}

`SchemaProvider` は `schema` prop を**受け取らず**、フィールドのレンダリングを駆動することも**ありません**。これは翻訳関数 `t`、`locale`、およびオプションの `messages` オーバーライドを含む i18n コンテキストを提供し、事前翻訳された zod スキーマビルダーのセットを生成します。`{ t, locale, schema }` を返す `useSchema()` でこれらを読み取り、`schema.*` ヘルパーからフォームスキーマを構成することで、バリデーションエラーをローカライズできます。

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

`schema` ヘルパーは、`email()`、`phone()`、`date()` / `dateOptional()`、`boolean()` / `booleanOptional()`、`editor()`、`file()` / `fileOptional()` / `files()`、`url()` / `urlOptional()`、`password()`、`required()`、`sliderRange()`、`nullableInput()`、`confirm()` などのビルダーを公開しており、それぞれ呼び出しごとのメッセージオーバーライドを受け付けます。i18n ライブラリがない場合でも、スタンドアロンファクトリーを通じてデフォルトの英語メッセージを取得できます：

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` は例外をスローしないバリアントで、プロバイダー外では `null` を返します。どちらの環境でもレンダリングされる可能性のあるコンポーネント向けです。

## フィールドの種類 {#field-types}

各コントロールは `Field` 名前空間のメンバーです。すべてのフィールドは `name`（RHF のパス）を受け取り、react-hook-form からエラーを読み取り、コントロールの下にエラーメッセージをインラインで描画します。ほとんどのコンポーネントは追加の props を基になる MUI コンポーネントへ透過的に渡し、テキスト系フィールドはインラインバリデーション用にオプションの `rules` prop（react-hook-form の `RegisterOptions`）も受け付けます。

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
| ------ | --------- | ----- |
| `Field.Text` | テキスト入力 | MUI `TextField`；`type`、`multiline`、`rows` を透過的に渡します |
| `Field.Number` | 数値入力 | `min`/`max`/`decimals`/`allowNegative`；`number` を格納します |
| `Field.Select` | ドロップダウン | `options: { value, label, disabled? }[]` + `placeholder`；Prism のフォーカスをリセットする `TextField` ラッパーを使用し、オブジェクト形式および関数形式の `slotProps.formHelperText` / `slotProps.select` の両方をマージします |
| `Field.Checkbox` | チェックボックス | `label`、`helperText`、`indeterminate` |
| `Field.Switch` | トグルスイッチ | `label`、`labelPlacement` |
| `Field.Radio` | ラジオグループ | `options: { value, label, disabled? }[]`、`row` |
| `Field.Autocomplete` | 検索可能なセレクト | `options`、`loading`、`noOptionsText`、さらに `disablePortal` および `slotProps`（例：モーダルダイアログのアクセシビリティツリー内にポップアップを保持するための `slotProps={{ popper: { container: () => paperRef.current } }}`；`@omnitron-dev/prism/components` から `FieldAutocomplete` として直接インポートすることも可能） |
| `Field.MultiSelect` | チップ付き複数選択 | `options`、`maxSelections`、`limitTags` |
| `Field.Rating` | 星評価 | `showValue` |
| `Field.Slider` | レンジスライダー | `showValue`、`unit`、`formatValue` |
| `Field.DatePicker` | 日付ピッカー（MUI X） | ISO 文字列を格納；`minDate`/`maxDate`/`disablePast`（`PrismDatePicker`/`PrismTimePicker`/`PrismDateTimePicker` はフォーカスを復元する前にモバイルダイアログの終了を待機し、遅延した解除によるビュー変更を無視し、古い `onValidityChange` 判定を防ぎます） |
| `Field.TimePicker` | 時刻ピッカー（MUI X） | |
| `Field.DateTimePicker` | 日時ピッカー（MUI X） | |
| `Field.MultiCheckbox` | チェックボックスグループ | |
| `Field.MultiSwitch` | スイッチグループ | |
| `Field.Code` | OTP / PIN 入力 | `length`、`type` |
| `Field.Upload` | ドロップゾーンアップロード | `multiple`、`thumbnail`；値は `File`/`File[]`/URL；有効な `File` ごとに 1 つのオブジェクト URL を管理し（置換/削除/アンマウント時に revoke）、`form.reset()` や状態変更時に古い/保留中の非同期ドロップを破棄し、`reset()`・ファイル削除・一致する拒否されたドロップ時に古いネイティブ `<input type="file">` の選択をクリアします（そのため、保持されたファイルを乱すことなくキーボードやポインターで同じファイルパスを再選択できます）。また、親の `<form>` を誤って送信しないように **Remove all** を `type="button"` で描画します。日付/時刻ピッカーやエディターバンドルを除外するには、`@omnitron-dev/prism/components/field/upload` から `FieldUpload`、`FieldUploadBox`、`FieldUploadAvatar` をインポートしてください。 |
| `Field.UploadBox` | コンパクトなアップロードボックス | 同じオブジェクト URL ライフサイクル、古いドロップの保護、および `reset()`/削除/拒否時のネイティブ入力クリーンアップを共有します |
| `Field.UploadAvatar` | 円形アバターアップロード | 同じオブジェクト URL ライフサイクル、古いドロップの保護、および `reset()`/削除/拒否時のネイティブ入力クリーンアップを共有します |
| `Field.Phone` | 国際電話番号入力 | `defaultCountry`、`preferredCountries` |
| `Field.CountrySelect` | 国セレクター | |
| `Field.Editor` | リッチテキストエディター | textarea フォールバックまたはカスタム |
| `Field.CustomEditor` | ヘッドレスエディター | render-prop |

幅の狭いヘッダーでは、フィールドに制限された幅とアクセシブルなラベルを指定してください。
Prism 0.4.13 以降、テーマでは両方の書字方向でシェブロン（山括弧）の前に長い選択値が省略表示されます。メニューには引き続き完全なオプションが表示されます。トリガーの行レイアウトを維持するため、カスタム値用のアイコンやチップは独自の子要素内に配置してください。

（Select / Radio / MultiSelect / Autocomplete は `options` 配列を受け取ります。`<MenuItem>` の children は**受け取りません**。）

`Field.*` ラッパーのない入力には、`<Controller>`（または `useController`）にフォールバックしてフィールドを手動で接続します：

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
- **`onSubmit`** — 短いフォーム、低摩擦な UX
- **`onTouched`** — 最も汎用的な設定；ユーザーがフィールドを操作した後にのみエラーが表示されます
- **`onChange`** — パスワード強度メーターやライブプレビューのケースのみに使用してください

## エラー表示 {#error-display}

<PrismExample example="alert" hydrate="visible" locale="ja" />

### フィールドごとのインライン表示 {#inline-per-field}

すべての `Field.*` コンポーネントは、`form.formState.errors[name]` が設定されている場合に入力欄の下へ自動的にエラーメッセージを描画します — 内部の `<Controller>` から `fieldState.error` を読み取り、MUI コントロールの `helperText` にメッセージを渡します（`error`、`aria-invalid`、`aria-describedby` も接続されます）。追加のマークアップは不要です。

### フォームレベル {#form-level}

ルートエラー（サーバー側の拒否、ビジネスルールの失敗）には `<FormAlert>` を使用します。これはフォームレベルのエラーに対するプラットフォームの正規のインラインサーフェスです（Error-UX ポリシーに準拠：フォームの失敗は `FormAlert` によるインライン表示、バックグラウンドイベントはトースト表示）。メッセージは **children** として渡します：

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
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | アラート本体 — ここにエラーメッセージが入ります |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | メッセージの上のオプションの見出し |
| `onClose` | `() => void` | — | 閉じる（×）ボタンを描画します；エラーをクリアする必要があります |
| `autoScroll` | `boolean` | `true` | マウント時にアラートが画面内に入るようスクロールします（`prefers-reduced-motion: reduce` を尊重し、`'smooth'` の代わりに `'instant'` を使用します） |
| `sx` | `SxProps` | — | スタイルのオーバーライド |

`role="alert"` + `aria-live="assertive"` が設定されるため、スクリーンリーダーが即座にメッセージを読み上げ、また画面下部のエラーを見逃さないよう自動的にスクロールして表示領域に入ります。

**トーストではなくインラインのフォームエラーを使用してください** — トーストは消えてしまいますが、ユーザーはフィールドを修正している間エラーを見続けられる必要があります。

### サーバー側バリデーションのマージ {#server-validation-merging}

HTTP 経由では、`HttpClient` は `HttpRefusalError` インターフェース（`{ status?, code?, details? }`）に一致するプレーンな `Error` で reject しますが、`WebSocketClient` / `HttpRemotePeer` は `TitanError` を再構築します（どちらも `{ path, message, code }` 項目の配列である `details.errors` 配下にフィールドの問題を公開します）。ハンドラーが HTTP と WebSocket の両方のトランスポートで動作するよう、`@omnitron-dev/netron-browser/middleware` の `errorStatus(e)` を使用してください：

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

フィールドごとのサーバーエラーは、クライアント側のエラーとまったく同じように一致する `Field.*` に反映されます — 特別な UI パスは不要で、フィールドがインラインで描画します。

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

スキーマは条件付きの形状を受け入れる必要があります。`z.discriminatedUnion` を使うのがクリーンな方法です：

```typescript
const Schema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('admin'), adminScope: z.string() }),
  z.object({ role: z.literal('user') }),
]);
```

### フィールド配列 {#field-arrays}

`Field.*` コンポーネントはインデックスパス（`items.0.label`、`items.1.label`、…）で配列要素を参照するため、react-hook-form の `useFieldArray` と直接組み合わせることができます：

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

`form.trigger(name)` はサブセットを検証します — これにより、完全な送信を確定せずに「Next」をゲート制御できます。（ステップコンポーネントは `useFormContext()` 経由で状態を読み取るため、`form` prop は不要です。）

## パターン {#patterns}

### パスワード表示の切り替え {#password-visibility-toggle}

`usePasswordVisibility()` は `{ visible, toggle, show, hide, type }` を返します — 状態とハンドラーのみであり、ボタン自体はレンダリング**しません**。フィールドの `endAdornment` に独自の `IconButton` を指定し、フックから入力の `type` を制御してください：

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

「このメールアドレスは既に使用されていますか？」といったチェックを行う場合：

```typescript
const Schema = z.object({
  email: z.string().email()
    .refine(async (email) => !(await isEmailTaken(email)), {
      message: 'Email already taken',
    }),
});
```

`mode: 'onBlur'` を使用してください — キー入力のたびに実行するとサーバーに負荷がかかります。

### オプティミスティック送信 {#optimistic-submit}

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

すべての `Field.*` は以下の仕様を満たします：
- プログラム的に関連付けられた `<label>` を持ちます（MUI の `TextField` / `FormControlLabel` 経由）。
- エラー状態のとき `aria-invalid` を設定します。
- ヘルパー/エラーメッセージにリンクする `aria-describedby` を設定します。
- `required` が渡されたとき `aria-required` を設定します。
- キーボードナビゲーションをネイティブにサポートします。

`<Controller>` 経由で接続されたカスタムコントロールについても、同じコントラクトに従ってください — ARIA 属性にマッピングされる `error` + `helperText` props を渡します。

## アンチパターン {#anti-patterns}

- **制御フィールドと非制御フィールドの混在。** いずれか一方（`Field.*` は react-hook-form によって制御されます）を選び、統一してください。
- **すべてに `mode: 'onChange'` を指定する。** ユーザーが入力を終える前にエラーが表示され、UX を損ねます。`onTouched` または `onSubmit` を使用してください。
- **フォームエラーに Toast を使用する。** `<FormAlert>` をインラインで使用してください（メッセージは children として渡します）。
- **`<FormAlert>` に `error` オブジェクトを渡す。** `<FormAlert>` には `error` プロパティがありません — メッセージ文字列を children として渡してください。
- **`SchemaProvider` がフィールドのバリデーションやレンダリングを行うと期待する。** ローカライズされたメッセージを提供するだけであり、バリデーションは引き続き `zodResolver` が担当します。
- **zod に加えてカスタムの HTML5 バリデーションを行う。** zod を使用してください。スキーマから導出される HTML5 属性はあくまで操作性向上のためのものです。
- **キーストロークごとに非同期バリデーションを再実行する。** デバウンスするか、`onBlur` に移行してください。
- **フォームの状態をグローバルストアに保存する。** フォームの状態管理には react-hook-form を使用し、最終的に送信された値のみを上位に引き上げてください。

## 関連項目 {#see-also}

- [コンポーネントカタログ / Field](./components.md#field) — `Field` API
- [フックカタログ](./hooks-catalog.md) — `usePasswordVisibility`、`useFocusTrap` など
- [ブロック / AuthBlock](./blocks.md#authblock) — ビルド済みサインインフロー
- [zod ドキュメント](https://zod.dev/) — スキーマ作成
- [react-hook-form](https://react-hook-form.com/) — フォーム状態管理
