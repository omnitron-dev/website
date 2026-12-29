---
sidebar_position: 5
id: "ja/frontend/prism/forms"
slug: "/ja/docs/frontend/prism/forms"
title: "フォーム"
description: "react-hook-form + zod + Prism Field を使用したスキーマ対応フォーム。"
locale: "ja"
canonicalId: "frontend/prism/forms"
canonicalSha256: "96380bbf404ee6ee"
---

# フォーム {#forms}

Prism のフォームレイヤーは **react-hook-form** + **zod** に加え、RHF にバインドされた入力コンポーネントの名前空間である `Field` と、ローカライズされたバリデーションメッセージ用のオプションの i18n プロバイダー（`SchemaProvider`）で構成されています。

スキーマ駆動のフィールド推論は**ありません**。zod スキーマを記述し、`zodResolver` 経由で `useForm` に接続し、`name` で指定した `Field.*` コンポーネントを配置します。バリデーションはリゾルバーを通じて実行され、各 `Field` は react-hook-form の状態から自身のエラーを読み取り、インラインで表示します。

## 構成要素 {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="ja" />

1. **zod スキーマ** — 形状とバリデーションの唯一の信頼できる情報源（Source of Truth）であり、`zodResolver` を介して接続されます。
2. **react-hook-form** — `useForm` + `FormProvider` がフォームの状態を管理します。`Field.*` コンポーネントは内部で `useFormContext()` を呼び出すため、`<FormProvider>` の内側でレンダリングする必要があります。
3. **`Field.*` コンポーネント** — `Field` 名前空間から提供される RHF バインド済み入力コンポーネントで、`name` によって指定されます。

`Field` はパッケージルートおよび `components` サブパスからエクスポートされます。`zodResolver` は `@hookform/resolvers/zod` から提供されます。Prism の依存関係に含まれていますが、再エクスポートは**されない**ため直接インポートしてください（これは Prism 独自のブロックが使用しているのと同じインポート方法です）。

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
`<FormAlert>` は `error` prop を受け取りません。メッセージは `children` として渡します。react-hook-form のエラーは `FieldError` オブジェクトであるため、エラーオブジェクトそのものではなく `errors.root.message`（文字列）を渡してください。詳細は下記の[エラー表示](#error-display)を参照してください。
:::

## ローカライズされたバリデーションメッセージ（オプション） {#localized-validation-messages-optional}

`SchemaProvider` は `schema` prop を受け取らず、フィールドのレンダリングも行い**ません**。翻訳関数 `t`、`locale`、およびオプションの `messages` オーバーライドといった i18n コンテキストを提供し、事前翻訳済みの zod スキーマビルダーのセットを生成します。`{ t, locale, schema }` を返す `useSchema()` でこれらを読み取り、`schema.*` ヘルパーからフォームスキーマを構成することで、バリデーションエラーがローカライズされて出力されます。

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

`schema` ヘルパーは、`email()`、`phone()`、`date()` / `dateOptional()`、`boolean()` / `booleanOptional()`、`editor()`、`file()` / `fileOptional()` / `files()`、`url()` / `urlOptional()`、`password()`、`required()`、`sliderRange()`、`nullableInput()`、`confirm()` などのビルダーを公開しており、それぞれ呼び出しごとのメッセージオーバーライドを受け付けます。i18n ライブラリを使用しない場合でも、スタンドアロンファクトリーを通じてデフォルトの英語メッセージを取得できます。

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` は例外をスローしないバリアントであり、プロバイダーの外部では `null` を返します。どちらの環境でもレンダリングされる可能性のあるコンポーネント向けです。

## フィールドタイプ {#field-types}

各コントロールは `Field` 名前空間のメンバーです。すべてのフィールドは `name`（RHF パス）を受け取り、react-hook-form からエラーを読み取って、コントロールの下にエラーメッセージをインラインで表示します。ほとんどのコンポーネントは追加の props を基盤となる MUI コンポーネントへそのまま渡します。テキスト系フィールドは、インラインバリデーション用にオプションの `rules` prop（react-hook-form の `RegisterOptions`）も受け付けます。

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

名前空間の全体（`packages/prism/src/components/field/index.ts`）は以下の通りです。

| メンバー | コンポーネント | 備考 |
| ------ | --------- | ----- |
| `Field.Text` | テキスト入力 | MUI `TextField`、`type`、`multiline`、`rows` をそのまま渡します |
| `Field.Number` | 数値入力 | `min`/`max`/`decimals`/`allowNegative`、`number` を格納します |
| `Field.Select` | ドロップダウン | `options: { value, label, disabled? }[]` + `placeholder` |
| `Field.Checkbox` | チェックボックス | `label`、`helperText`、`indeterminate` |
| `Field.Switch` | トグルスイッチ | `label`、`labelPlacement` |
| `Field.Radio` | ラジオグループ | `options: { value, label, disabled? }[]`、`row` |
| `Field.Autocomplete` | 検索可能セレクト | `options`、`loading`、`noOptionsText` |
| `Field.MultiSelect` | チップ付き複数選択 | `options`、`maxSelections`、`limitTags` |
| `Field.Rating` | スター評価 | `showValue` |
| `Field.Slider` | レンジスライダー | `showValue`、`unit`、`formatValue` |
| `Field.DatePicker` | 日付ピッカー（MUI X） | ISO 文字列を格納、`minDate`/`maxDate`/`disablePast` |
| `Field.TimePicker` | 時刻ピッカー（MUI X） | |
| `Field.DateTimePicker` | 日時ピッカー（MUI X） | |
| `Field.MultiCheckbox` | チェックボックスグループ | |
| `Field.MultiSwitch` | スイッチグループ | |
| `Field.Code` | OTP / PIN 入力 | `length`、`type` |
| `Field.Upload` | ドロップゾーンアップロード | `multiple`、`thumbnail`、値は `File`/`File[]`/URL。有効な `File` ごとに 1 つのオブジェクト URL を管理し（置換・削除・アンマウント時に失効）、フォーム・フィールド・値・無効状態の変更後に発生した古い非同期ドロップを破棄します |
| `Field.UploadBox` | コンパクトアップロードボックス | 同じオブジェクト URL ライフサイクルおよび古いドロップ保護を共有します |
| `Field.UploadAvatar` | 円形アバターアップロード | 同じオブジェクト URL ライフサイクルおよび古いドロップ保護を共有します |
| `Field.Phone` | 国際電話番号 | `defaultCountry`、`preferredCountries` |
| `Field.CountrySelect` | 国選択 | |
| `Field.Editor` | リッチテキストエディタ | textarea フォールバックまたはカスタム |
| `Field.CustomEditor` | ヘッドレスエディタ | レンダープロップ（render-prop） |

幅の狭いヘッダーでは、フィールドに制限された幅とアクセシブルなラベルを指定してください。Prism 0.4.13 以降、テーマはどちらの書字方向でも長い選択値をシェブロンの手前で省略表示（トランケート）します。メニューでは引き続きオプション全体が表示されます。カスタム値にアイコンやチップを含める場合は、トリガーの行レイアウトが維持されるよう、独自の子要素内に配置してください。

（Select / Radio / MultiSelect / Autocomplete は `options` 配列を受け取ります。`<MenuItem>` を子要素として受け取ることは**ありません**。）

`Field.*` ラッパーを持たない入力コンポーネントの場合は、`<Controller>`（または `useController`）を使用して手動でフィールドを接続します。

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

推奨事項:
- **`onSubmit`** — 短いフォーム、摩擦の少ない UX 向け
- **`onTouched`** — 最も汎用的な設定。ユーザーがフィールドを操作した後にのみエラーが表示されます
- **`onChange`** — パスワード強度メーターやライブプレビューなどの場合にのみ使用してください

## エラー表示 {#error-display}

<PrismExample example="alert" hydrate="visible" locale="ja" />

### フィールドごとのインライン表示 {#inline-per-field}

すべての `Field.*` コンポーネントは、`form.formState.errors[name]` が設定されると、入力欄の下にエラーメッセージを自動的に表示します。内部の `<Controller>` から `fieldState.error` を読み取り、MUI コントロールの `helperText` にメッセージを渡します（`error`、`aria-invalid`、`aria-describedby` も連携済みです）。追加のマークアップは不要です。

### フォームレベル {#form-level}

ルートエラー（サーバー側の拒否、ビジネスルール違反）には `<FormAlert>` を使用します。これはフォームレベルのエラーに対するプラットフォーム標準のインライン表示領域です（Error-UX ポリシーに準拠：フォームの失敗は `FormAlert` によるインライン表示、バックグラウンドイベントはトーストで表示）。メッセージは **children** として渡します。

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

`<FormAlert>` の props（`packages/prism/src/components/alert/alert.tsx`）は以下の通りです。

| Prop | 型 | デフォルト | 備考 |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | アラート本体 — エラーメッセージをここに渡します |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | メッセージ上部のオプションの見出し |
| `onClose` | `() => void` | — | 閉じる（×）ボタンを表示します。エラーをクリアする処理を実装してください |
| `autoScroll` | `boolean` | `true` | マウント時にアラートが表示領域に入るようスクロールします |
| `sx` | `SxProps` | — | スタイルのオーバーライド |

スクリーンリーダーがメッセージを即座に読み上げられるよう `role="alert"` + `aria-live="assertive"` が設定され、画面下部（fold の下）のエラーが見落とされないように表示領域へ自動スクロールします。

**トーストではなくインラインフォームエラーを使用** — トーストは消えてしまいますが、ユーザーはフィールドを修正している間ずっとエラーを確認できる必要があります。

### サーバーバリデーションのマージ {#server-validation-merging}

ブラウザー RPC エラーは `TitanError` / `NetronError` として届きます（`code`、`httpStatus`、`details` を持ち、サーバーバリデーションエラーには `{ path, message, code }` 項目の配列である `details.validationErrors` が含まれます）。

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

フィールドごとのサーバーエラーはクライアント側のエラーとまったく同じように一致する `Field.*` に反映されます。特別な UI パスは不要で、フィールドがインラインで表示します。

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
| `isValid` | 現在の値がスキーマに合格している |
| `isDirty` | 少なくとも 1 つのフィールドがデフォルト値から変更されている |
| `isSubmitted` | フォームが少なくとも 1 回送信された |
| `isSubmitSuccessful` | 前回の送信で例外がスローされなかった |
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

スキーマは条件付きの形状を受け入れる必要があります。`z.discriminatedUnion` を使うのがクリーンな方法です。

```typescript
const Schema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('admin'), adminScope: z.string() }),
  z.object({ role: z.literal('user') }),
]);
```

### フィールド配列 {#field-arrays}

`Field.*` コンポーネントはインデックスパス（`items.0.label`、`items.1.label`、…）で配列要素を指定するため、react-hook-form の `useFieldArray` と直接組み合わせることができます。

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

配列用のスキーマは次のようになります。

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

`form.trigger(name)` はサブセットのみをバリデーションするため、完全な送信を確定せずに「次へ」の進行を制御できます。（ステップコンポーネントは `useFormContext()` 経由で状態を読み取るため、`form` prop は不要です。）

## パターン {#patterns}

### パスワード表示の切り替え {#password-visibility-toggle}

`usePasswordVisibility()` は `{ visible, toggle, show, hide, type }` を返します。状態とハンドラーのみであり、ボタンのレンダリングは行い**ません**。フィールドの `endAdornment` に独自の `IconButton` を配置し、フックの `type` で入力タイプを制御してください。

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

「このメールアドレスはすでに使用されていますか？」といったチェック向けです。

```typescript
const Schema = z.object({
  email: z.string().email()
    .refine(async (email) => !(await isEmailTaken(email)), {
      message: 'Email already taken',
    }),
});
```

`mode: 'onBlur'` を使用してください。キー入力ごとに実行するとサーバーに過剰な負荷がかかります。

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

すべての `Field.*` は以下の仕様を備えています。
- プログラム可能な `<label>` を持つ（MUI の `TextField` / `FormControlLabel` 経由）。
- エラー状態のときに `aria-invalid` を設定する。
- ヘルパーまたはエラーメッセージに紐づく `aria-describedby` を設定する。
- `required` が渡されたときに `aria-required` を設定する。
- キーボードナビゲーションをネイティブにサポートする。

`<Controller>` 経由で接続するカスタムコントロールについても、同じ契約に従い、ARIA 属性にマッピングされる `error` + `helperText` props を渡してください。

## アンチパターン {#anti-patterns}

- **制御コンポーネントと非制御コンポーネントの混在。** どちらか一方（`Field.*` は react-hook-form によって制御されます）を選び、統一してください。
- **すべてに `mode: 'onChange'` を使用すること。** 入力を終える前にエラーが表示されるため UX を損ないます。`onTouched` または `onSubmit` を使用してください。
- **フォームエラーにトーストを使用すること。** インラインで `<FormAlert>` を使用してください（メッセージは children 経由）。
- **`<FormAlert>` に `error` オブジェクトを渡すこと。** `error` prop は存在しません。メッセージ文字列を children として渡してください。
- **`SchemaProvider` がバリデーションやフィールドのレンダリングを行うと期待すること。** ローカライズされたメッセージを提供するだけであり、バリデーションは引き続き `zodResolver` が担います。
- **zod に加えてカスタム HTML5 バリデーションを行うこと。** zod に統一してください。スキーマから得られる HTML5 属性は利便性のためのものです。
- **キー入力ごとに非同期再バリデーションを行うこと。** デバウンスするか、`onBlur` に移行してください。
- **フォーム状態をグローバルストアに保存すること。** フォーム状態には react-hook-form を使用し、最終的に送信された値のみを上位に持ち上げてください。

## 関連項目 {#see-also}

- [コンポーネントカタログ / Field](./components.md#field) — `Field` API
- [フックカタログ](./hooks-catalog.md) — `usePasswordVisibility`、`useFocusTrap` など
- [ブロック / AuthBlock](./blocks.md#authblock) — ビルド済みサインインフロー
- [zod ドキュメント](https://zod.dev/) — スキーマ作成
- [react-hook-form](https://react-hook-form.com/) — フォーム状態管理
