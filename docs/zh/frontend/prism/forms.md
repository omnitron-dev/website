---
sidebar_position: 5
id: "zh/frontend/prism/forms"
slug: "/zh/docs/frontend/prism/forms"
title: "表单"
description: "基于 react-hook-form、zod 与 Prism Field 的 Schema 感知表单。"
locale: "zh"
canonicalId: "frontend/prism/forms"
canonicalSha256: "079668c46de167cf"
---

# 表单 {#forms}

Prism 的表单层基于 **react-hook-form** + **zod**，并提供绑定至 RHF 的 `Field` 输入组件命名空间，以及用于本地化校验消息的可选国际化提供者（`SchemaProvider`）。

这里**没有**基于 Schema 自动推导字段的机制。你需要编写一个 zod Schema，通过 `zodResolver` 将其接入 `useForm`，再按 `name` 放置对应的 `Field.*` 组件。校验会经由 resolver 执行；每个 `Field` 会从 react-hook-form 状态中读取自身的错误并以内联方式渲染。

## 核心组成 {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="zh" />

1. **zod Schema** — 数据结构与校验规则的单一事实来源，通过 `zodResolver` 接入。
2. **react-hook-form** — `useForm` + `FormProvider` 负责管理表单状态。`Field.*` 组件内部会调用 `useFormContext()`，因此必须在 `<FormProvider>` 内部渲染。
3. **`Field.*` 组件** — 来自 `Field` 命名空间、绑定至 RHF 的输入控件，通过 `name` 进行定位。

`Field` 会从包根目录以及 `components` 子路径导出。`zodResolver` 来自 `@hookform/resolvers/zod` —— 它是 Prism 的依赖项，但**不会**被重新导出，因此需要直接导入（Prism 自身的区块也采用同样的导入方式）：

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

:::note{title="FormAlert 通过 children 接收消息"}
`<FormAlert>` 不接受 `error` prop，消息内容作为其 `children` 传入。react-hook-form 的错误是 `FieldError` 对象，因此请传入 `errors.root.message`（字符串），而不是错误对象本身。参见下方的[错误展示](#error-display)。
:::

## 本地化校验消息（可选） {#localized-validation-messages-optional}

`SchemaProvider` **不**接受 `schema` prop，也**不**驱动字段渲染。它提供一个国际化上下文——包含翻译函数 `t`、`locale` 以及可选的 `messages` 覆盖项——用于生成一组预先翻译好的 zod Schema 构建器。通过 `useSchema()` 读取它们（返回 `{ t, locale, schema }`），并使用 `schema.*` 辅助函数组合表单 Schema，从而输出本地化后的校验错误。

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

`schema` 辅助对象暴露了诸如 `email()`、`phone()`、`date()` / `dateOptional()`、`boolean()` / `booleanOptional()`、`editor()`、`file()` / `fileOptional()` / `files()`、`url()` / `urlOptional()`、`password()`、`required()`、`sliderRange()`、`nullableInput()` 以及 `confirm()` 等构建器——每个构建器都支持在调用时传入消息覆盖项。在没有国际化库的情况下，你仍然可以通过独立工厂函数获取默认的英文消息：

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` 是不抛出异常的变体——在 Provider 外部调用时会返回 `null`，适用于在两种环境下都可能被渲染的组件。

## 字段类型 {#field-types}

每个控件都是 `Field` 命名空间的成员。每个字段都会接收一个 `name`（RHF 路径），从 react-hook-form 读取其错误，并在控件下方内联渲染错误消息。大多数控件会将额外 props 透传给底层的 MUI 组件；类文本字段还接受可选的 `rules` prop（react-hook-form 的 `RegisterOptions`）用于内联校验。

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

完整命名空间（`packages/prism/src/components/field/index.ts`）：

| 成员 | 组件 | 说明 |
| ------ | --------- | ----- |
| `Field.Text` | 文本输入 | MUI `TextField`；透传 `type`、`multiline`、`rows` |
| `Field.Number` | 数值输入 | `min`/`max`/`decimals`/`allowNegative`；存储为 `number` |
| `Field.Select` | 下拉选择 | `options: { value, label, disabled? }[]` + `placeholder`；使用 Prism 可重置焦点的 `TextField` 包装器，并同时合并对象形式与函数形式的 `slotProps.formHelperText` / `slotProps.select` |
| `Field.Checkbox` | 复选框 | `label`、`helperText`、`indeterminate` |
| `Field.Switch` | 开关 | `label`、`labelPlacement` |
| `Field.Radio` | 单选框组 | `options: { value, label, disabled? }[]`、`row` |
| `Field.Autocomplete` | 可搜索选择器 | `options`、`loading`、`noOptionsText`，另支持 `disablePortal` 和 `slotProps`（例如 `slotProps={{ popper: { container: () => paperRef.current } }}` 以将弹出层保留在模态对话框的无障碍树内；也可直接从 `@omnitron-dev/prism/components` 导入为 `FieldAutocomplete`） |
| `Field.MultiSelect` | 带标签多选 | `options`、`maxSelections`、`limitTags` |
| `Field.Rating` | 星级评分 | `showValue` |
| `Field.Slider` | 范围滑块 | `showValue`、`unit`、`formatValue` |
| `Field.DatePicker` | 日期选择器（MUI X） | 存储 ISO 字符串；`minDate`/`maxDate`/`disablePast`（`PrismDatePicker`/`PrismTimePicker`/`PrismDateTimePicker` 会等待移动端对话框退出后再恢复焦点、忽略延迟关闭时的视图变更，并防止过期的 `onValidityChange` 判定） |
| `Field.TimePicker` | 时间选择器（MUI X） | |
| `Field.DateTimePicker` | 日期时间选择器（MUI X） | |
| `Field.MultiCheckbox` | 复选框组 | |
| `Field.MultiSwitch` | 开关组 | |
| `Field.Code` | OTP / PIN 输入 | `length`、`type` |
| `Field.Upload` | 拖拽上传 | `multiple`、`thumbnail`；值为 `File`/`File[]`/URL；为每个存活的 `File` 管理一个对象 URL（在替换/移除/卸载时吊销），并在表单/字段/值/禁用状态变更后丢弃过期的异步拖放结果。从 `@omnitron-dev/prism/components/field/upload` 导入 `FieldUpload`、`FieldUploadBox` 和 `FieldUploadAvatar` 可避免引入日期/时间选择器和编辑器打包产物。 |
| `Field.UploadBox` | 紧凑上传框 | 共享相同的对象 URL 生命周期管理与过期拖放防护机制 |
| `Field.UploadAvatar` | 圆形头像上传 | 共享相同的对象 URL 生命周期管理与过期拖放防护机制 |
| `Field.Phone` | 国际电话 | `defaultCountry`、`preferredCountries` |
| `Field.CountrySelect` | 国家选择器 | |
| `Field.Editor` | 富文本编辑器 | textarea 回退方案或自定义实现 |
| `Field.CustomEditor` | 无头编辑器 | render-prop 模式 |

对于较窄的头部区域，请为字段设置有限宽度及无障碍标签。从 Prism 0.4.13 起，主题会在两种阅读方向下于下拉箭头前自动截断过长的已选值，菜单中仍会展示完整选项。如需为自定义值添加图标或标签（chip），请将其放在独立的子元素中，以便触发器保持原有的行内布局。

（Select / Radio / MultiSelect / Autocomplete 接收 `options` 数组；它们**不**接收 `<MenuItem>` 子元素。）

对于没有 `Field.*` 包装器的输入控件，可降级使用 `<Controller>`（或 `useController`）手动接入字段：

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

## 校验模式 {#validation-modes}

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

建议：
- **`onSubmit`** — 适合简短表单，低摩擦的用户体验
- **`onTouched`** — 最通用；用户仅在与字段交互后才会看到错误
- **`onChange`** — 仅适用于密码强度检测或实时预览等场景

## 错误展示 {#error-display}

<PrismExample example="alert" hydrate="visible" locale="zh" />

### 字段内联错误 {#inline-per-field}

当 `form.formState.errors[name]` 被设置时，每个 `Field.*` 组件都会自动在输入框下方渲染错误消息——它从内部的 `<Controller>` 读取 `fieldState.error`，并将消息填入 MUI 控件的 `helperText`（同时关联 `error`、`aria-invalid` 和 `aria-describedby`）。无需编写额外标记。

### 表单级错误 {#form-level}

对于根级错误（服务端拒绝、业务规则失败），请使用 `<FormAlert>`。它是平台用于表单级错误的标准内联界面（遵循 Error-UX 策略：表单失败通过 `FormAlert` 内联展示，后台事件通过 toast 展示）。消息内容通过 **children** 传入：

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

| Prop | 类型 | 默认值 | 说明 |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | 提示框主体——错误消息放在此处 |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | 消息上方的可选标题 |
| `onClose` | `() => void` | — | 渲染关闭（×）按钮；应清除错误状态 |
| `autoScroll` | `boolean` | `true` | 挂载时将提示框滚动至可视区域 |
| `sx` | `SxProps` | — | 样式覆盖 |

它会设置 `role="alert"` + `aria-live="assertive"`，以便屏幕阅读器立即播报消息，并自动滚动到可视区域，避免折叠区下方的错误被遗漏。

**表单错误应内联展示，而非使用 toast** —— toast 会自动消失；用户在修正字段时需要错误提示保持可见。

### 服务端校验合并 {#server-validation-merging}

在 HTTP 传输下，`HttpClient` 会以符合 `HttpRefusalError` 接口（`{ status?, code?, details? }`）的普通 `Error` 拒绝请求，而 `WebSocketClient` / `HttpRemotePeer` 则会重建 `TitanError`（两者均在 `details.errors` 下暴露字段问题——即由 `{ path, message, code }` 项组成的数组）。使用 `@omnitron-dev/netron-browser/middleware` 中的 `errorStatus(e)`，即可让处理逻辑同时兼容 HTTP 和 WebSocket 传输层：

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

逐字段的服务端错误会像客户端错误一样落到对应的 `Field.*` 上——无需特殊 UI 路径，字段会直接将其内联渲染出来。

## 提交状态 {#submit-state}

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

| 状态 | 含义 |
| ----- | ------- |
| `isSubmitting` | 正在提交中 |
| `isValid` | 当前值通过 Schema 校验 |
| `isDirty` | 至少有一个字段相对默认值发生变更 |
| `isSubmitted` | 表单至少已提交过一次 |
| `isSubmitSuccessful` | 上一次提交未抛出异常 |
| `submitCount` | 累计提交次数 |

## 动态表单 {#dynamic-forms}

### 条件字段 {#conditional-fields}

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

Schema 必须能匹配条件分支形态。`z.discriminatedUnion` 是最简洁的实现方式：

```typescript
const Schema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('admin'), adminScope: z.string() }),
  z.object({ role: z.literal('user') }),
]);
```

### 字段数组 {#field-arrays}

`Field.*` 组件通过索引路径（`items.0.label`、`items.1.label` 等）定位数组成员，因此可以直接与 react-hook-form 的 `useFieldArray` 组合使用：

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

该数组对应的 Schema：

```typescript
items: z.array(z.object({
  label: z.string().min(1),
  value: z.string().min(1),
})).min(1, 'At least one item required').max(10),
```

## 多步向导 {#multi-step-wizards}

<PrismExample example="stepper" hydrate="visible" locale="zh" />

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

`form.trigger(name)` 可校验字段子集——使你能够在不触发完整提交的情况下控制“下一步”的放行。（步骤组件通过 `useFormContext()` 读取状态，因此不需要传入 `form` prop。）

## 常见模式 {#patterns}

### 密码可见性切换 {#password-visibility-toggle}

`usePasswordVisibility()` 返回 `{ visible, toggle, show, hide, type }` —— 仅包含状态与处理函数，**不会**渲染按钮。请在字段的 `endAdornment` 中自行提供 `IconButton`，并使用该 Hook 返回值驱动输入框的 `type`：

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

### 异步字段校验 {#async-field-validation}

用于“该邮箱是否已被占用？”等校验场景：

```typescript
const Schema = z.object({
  email: z.string().email()
    .refine(async (email) => !(await isEmailTaken(email)), {
      message: 'Email already taken',
    }),
});
```

请使用 `mode: 'onBlur'` —— 每次按键都请求会给服务端带来过大压力。

### 乐观提交 {#optimistic-submit}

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

## 无障碍支持 {#accessibility}

每个 `Field.*` 都具备以下特性：
- 拥有程序化的 `<label>`（通过 MUI 的 `TextField` / `FormControlLabel` 实现）。
- 处于错误状态时设置 `aria-invalid`。
- 设置 `aria-describedby` 以关联帮助或错误消息。
- 传入 `required` 时设置 `aria-required`。
- 原生支持键盘导航。

对于通过 `<Controller>` 接入的自定义控件，请遵循相同契约——传入能够映射到 ARIA 属性的 `error` + `helperText` props。

## 反模式 {#anti-patterns}

- **混用受控字段与非受控字段。** 选定一种方式（`Field.*` 通过 react-hook-form 受控）并保持一致。
- **所有场景都使用 `mode: 'onChange'`。** 体验烦人；用户在输入完成前就会看到错误。请改用 `onTouched` 或 `onSubmit`。
- **用 toast 展示表单错误。** 请内联使用 `<FormAlert>`（通过 children 传入消息）。
- **向 `<FormAlert>` 传入 `error` 对象。** 它没有 `error` prop —— 请将消息字符串作为 children 传入。
- **指望 `SchemaProvider` 来执行校验或渲染字段。** 它只提供本地化消息；校验依然由 `zodResolver` 负责。
- **在 zod 之上额外编写自定义 HTML5 校验。** 统一使用 zod；来自 Schema 的 HTML5 属性仅用于提升交互便利性。
- **在每次按键时都触发异步重校验。** 请进行防抖或改为 `onBlur`。
- **将表单状态存放在全局 Store 中。** 表单状态交给 react-hook-form 管理；仅将最终提交后的值提升至外部。

## 另请参阅 {#see-also}

- [组件目录 / Field](./components.md#field) — `Field` API
- [Hooks 目录](./hooks-catalog.md) — `usePasswordVisibility`、
  `useFocusTrap` 等
- [区块 / AuthBlock](./blocks.md#authblock) — 预构建的登录流程
- [zod 文档](https://zod.dev/) — schema 编写
- [react-hook-form](https://react-hook-form.com/) — 表单状态管理
