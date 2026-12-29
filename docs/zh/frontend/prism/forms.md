---
sidebar_position: 5
id: "zh/frontend/prism/forms"
slug: "/zh/docs/frontend/prism/forms"
title: "表单"
description: "基于 react-hook-form + zod + Prism Field 的模式感知表单。"
locale: "zh"
canonicalId: "frontend/prism/forms"
canonicalSha256: "96380bbf404ee6ee"
---

# 表单 {#forms}

Prism 的表单层基于 **react-hook-form** + **zod**，并提供了绑定 RHF 的输入组件命名空间 `Field`，以及用于本地化校验消息的可选国际化提供者（`SchemaProvider`）。

这里**没有**基于模式的字段自动推断。你需要编写一个 zod 模式，通过 `zodResolver` 将其接入 `useForm`，并放置由 `name` 寻址的 `Field.*` 组件。校验通过解析器运行；每个 `Field` 都会从 react-hook-form 状态中读取自身的错误并以内联方式渲染。

## 核心组成 {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="zh" />

1. **zod 模式** —— 数据结构与校验规则的唯一事实来源，通过 `zodResolver` 接入。
2. **react-hook-form** —— `useForm` + `FormProvider` 持有表单状态。`Field.*` 组件在内部调用 `useFormContext()`，因此必须在 `<FormProvider>` 内部渲染。
3. **`Field.*` 组件** —— 来自 `Field` 命名空间、绑定 RHF 的输入组件，通过 `name` 进行寻址。

`Field` 从包根目录和 `components` 子路径导出。`zodResolver` 来自 `@hookform/resolvers/zod` —— 它是 Prism 的依赖项，但**不会**被重新导出，因此请直接导入（Prism 自身的区块也采用相同的导入方式）：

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
`<FormAlert>` 不接受 `error` 属性，消息内容应作为其 `children` 传入。react-hook-form 的错误是 `FieldError` 对象，因此请传入 `errors.root.message`（字符串），而不是错误对象本身。参见下方的[错误显示](#error-display)。
:::

## 本地化校验消息（可选） {#localized-validation-messages-optional}

`SchemaProvider` **不**接受 `schema` 属性，也**不**驱动字段渲染。它提供一个国际化上下文 —— 包含翻译函数 `t`、区域设置 `locale` 以及可选的 `messages` 覆写项 —— 用于生成一组预先翻译好的 zod 模式构建器。通过 `useSchema()` 读取它们（返回 `{ t, locale, schema }`），并使用 `schema.*` 辅助函数组合你的表单模式，从而输出本地化的校验错误。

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

`schema` 辅助对象暴露了诸如 `email()`、`phone()`、`date()` / `dateOptional()`、`boolean()` / `booleanOptional()`、`editor()`、`file()` / `fileOptional()` / `files()`、`url()` / `urlOptional()`、`password()`、`required()`、`sliderRange()`、`nullableInput()` 和 `confirm()` 等构建器 —— 每个构建器都支持在单次调用时覆写提示消息。即使不接入国际化库，你也可以通过独立工厂函数获取默认的英文消息：

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` 是不抛出异常的变体 —— 在 Provider 外部调用时会返回 `null`，适用于在有或无 Provider 环境下都可能渲染的组件。

## 字段类型 {#field-types}

每个控件都是 `Field` 命名空间的成员。每个字段都接收一个 `name`（RHF 路径），从 react-hook-form 读取错误，并将错误消息内联渲染在控件下方。大多数控件会将额外属性透传给底层的 MUI 组件；类文本字段还接受可选的 `rules` 属性（react-hook-form 的 `RegisterOptions`）用于内联校验。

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
| `Field.Text` | 文本输入框 | MUI `TextField`；透传 `type`、`multiline`、`rows` |
| `Field.Number` | 数字输入框 | 支持 `min`/`max`/`decimals`/`allowNegative`；存储为 `number` 类型 |
| `Field.Select` | 下拉选择框 | `options: { value, label, disabled? }[]` + `placeholder` |
| `Field.Checkbox` | 复选框 | `label`、`helperText`、`indeterminate` |
| `Field.Switch` | 开关 | `label`、`labelPlacement` |
| `Field.Radio` | 单选框组 | `options: { value, label, disabled? }[]`、`row` |
| `Field.Autocomplete` | 可搜索选择框 | `options`、`loading`、`noOptionsText` |
| `Field.MultiSelect` | 带标签的多选框 | `options`、`maxSelections`、`limitTags` |
| `Field.Rating` | 星级评分 | `showValue` |
| `Field.Slider` | 范围滑块 | `showValue`、`unit`、`formatValue` |
| `Field.DatePicker` | 日期选择器（MUI X） | 存储 ISO 字符串；支持 `minDate`/`maxDate`/`disablePast` |
| `Field.TimePicker` | 时间选择器（MUI X） | |
| `Field.DateTimePicker` | 日期时间组合选择器（MUI X） | |
| `Field.MultiCheckbox` | 复选框组 | |
| `Field.MultiSwitch` | 开关组 | |
| `Field.Code` | 验证码 / PIN 码输入框 | `length`、`type` |
| `Field.Upload` | 拖拽区域上传 | `multiple`、`thumbnail`；值为 `File`/`File[]`/URL；为每个存活的 `File` 管理一个对象 URL（在替换/移除/卸载时释放），并在表单/字段/值/禁用状态变更后丢弃过时的异步拖拽结果 |
| `Field.UploadBox` | 紧凑型上传框 | 共享相同的对象 URL 生命周期和过时拖拽防护机制 |
| `Field.UploadAvatar` | 圆形头像上传 | 共享相同的对象 URL 生命周期和过时拖拽防护机制 |
| `Field.Phone` | 国际电话号码输入 | `defaultCountry`、`preferredCountries` |
| `Field.CountrySelect` | 国家/地区选择器 | |
| `Field.Editor` | 富文本编辑器 | 文本域回退或自定义实现 |
| `Field.CustomEditor` | 无头编辑器 | render-prop 模式 |

对于较窄的头部区域，请为字段设置有限宽度并提供无障碍标签。从 Prism 0.4.13 开始，主题会在两种阅读方向下于下拉箭头之前截断过长的已选值，而下拉菜单中仍会显示完整选项。请将自定义值的图标或标签（chip）放在独立的子元素中，以便触发器保持其单行布局。

（Select / Radio / MultiSelect / Autocomplete 均接受 `options` 数组；它们**不**接受 `<MenuItem>` 子元素。）

对于没有对应 `Field.*` 包装组件的输入控件，可以降级使用 `<Controller>`（或 `useController`）手动接入字段：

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
- **`onSubmit`** —— 适用于短表单和低干扰的用户体验
- **`onTouched`** —— 最通用的模式；用户仅在与字段交互后才会看到错误提示
- **`onChange`** —— 仅用于密码强度指示器或实时预览等场景

## 错误显示 {#error-display}

<PrismExample example="alert" hydrate="visible" locale="zh" />

### 字段内联错误 {#inline-per-field}

当 `form.formState.errors[name]` 被设置时，每个 `Field.*` 组件都会自动在输入框下方渲染错误消息 —— 它会从内部的 `<Controller>` 读取 `fieldState.error`，并将消息传入 MUI 控件的 `helperText`（同时自动关联 `error`、`aria-invalid` 和 `aria-describedby`）。无需额外编写标记。

### 表单级错误 {#form-level}

对于根级错误（服务端拒绝、业务规则校验失败），请使用 `<FormAlert>`。它是平台规范中用于表单级错误的标准内联展示载体（遵循错误交互规范：表单失败通过 `FormAlert` 内联展示，后台事件通过 toast 提示）。错误消息作为 **children** 传入：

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

`<FormAlert>` 属性（`packages/prism/src/components/alert/alert.tsx`）：

| 属性 | 类型 | 默认值 | 说明 |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | 提示框主体内容 —— 错误消息置于此处 |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | 显示在消息上方的可选标题 |
| `onClose` | `() => void` | — | 渲染关闭（×）按钮；回调中应清除对应错误 |
| `autoScroll` | `boolean` | `true` | 挂载时将提示框滚动至可见区域 |
| `sx` | `SxProps` | — | 样式覆写 |

它会设置 `role="alert"` + `aria-live="assertive"`，以便屏幕阅读器立即播报消息，并自动滚动到可见区域，确保处于视口下方的错误不会被遗漏。

**使用内联表单错误，而非 toast** —— toast 会自动消失，而用户在修正字段期间需要错误提示持续可见。

### 合并服务端校验错误 {#server-validation-merging}

浏览器 RPC 错误会以 `TitanError` / `NetronError` 的形式返回（包含 `code`、`httpStatus` 和 `details`，其中服务端校验错误携带 `details.validationErrors` —— 一个由 `{ path, message, code }` 项组成的数组）：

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

各字段的服务端错误会像客户端错误一样直接落到对应的 `Field.*` 上 —— 无需特殊 UI 处理路径，字段会自动以内联方式渲染它们。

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
| `isValid` | 当前值已通过模式校验 |
| `isDirty` | 至少有一个字段相对默认值发生了变更 |
| `isSubmitted` | 表单至少已提交过一次 |
| `isSubmitSuccessful` | 最近一次提交未抛出异常 |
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

模式必须能够匹配条件分支的数据结构。使用 `z.discriminatedUnion` 是最简洁的做法：

```typescript
const Schema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('admin'), adminScope: z.string() }),
  z.object({ role: z.literal('user') }),
]);
```

### 字段数组 {#field-arrays}

`Field.*` 组件通过索引路径（`items.0.label`、`items.1.label`、…）来寻址数组成员，因此可以直接与 react-hook-form 的 `useFieldArray` 组合使用：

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

数组对应的模式定义：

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

`form.trigger(name)` 用于校验部分字段 —— 使你可以在执行完整提交前控制“下一步”的放行条件。（步骤组件通过 `useFormContext()` 读取状态，因此不需要传入 `form` 属性。）

## 常见模式 {#patterns}

### 密码可见性切换 {#password-visibility-toggle}

`usePasswordVisibility()` 返回 `{ visible, toggle, show, hide, type }` —— 仅包含状态和处理函数，**不**负责渲染按钮。请自行在字段的 `endAdornment` 中提供 `IconButton`，并使用该 Hook 返回的 `type` 控制输入框类型：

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

用于诸如“该邮箱是否已被占用？”之类的校验：

```typescript
const Schema = z.object({
  email: z.string().email()
    .refine(async (email) => !(await isEmailTaken(email)), {
      message: 'Email already taken',
    }),
});
```

请使用 `mode: 'onBlur'` —— 每次按键都触发请求会给服务器带来过大压力。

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

## 无障碍访问 {#accessibility}

每个 `Field.*` 组件均具备以下特性：
- 拥有以编程方式关联的 `<label>`（通过 MUI 的 `TextField` / `FormControlLabel`）。
- 在错误状态下设置 `aria-invalid`。
- 设置 `aria-describedby` 关联至辅助文本或错误消息。
- 当传入 `required` 时设置 `aria-required`。
- 原生支持键盘导航。

对于通过 `<Controller>` 接入的自定义控件，请遵循相同契约 —— 传递映射到 ARIA 属性的 `error` 与 `helperText` 属性。

## 反模式 {#anti-patterns}

- **混用受控与非受控字段。** 选定一种方式（`Field.*` 通过 react-hook-form 实现受控）并始终保持一致。
- **对所有表单使用 `mode: 'onChange'`。** 这会带来糟糕的体验，用户在输入完成前就会看到错误提示。请改用 `onTouched` 或 `onSubmit`。
- **使用 Toast 提示表单错误。** 请使用内联的 `<FormAlert>`（通过 children 传入消息）。
- **向 `<FormAlert>` 传入 `error` 对象。** 它没有 `error` 属性 —— 请将错误消息字符串作为 children 传入。
- **指望 `SchemaProvider` 来校验或渲染字段。** 它仅负责提供本地化消息；实际校验仍由 `zodResolver` 执行。
- **在 zod 之上额外叠加自定义 HTML5 校验。** 统一使用 zod；源自模式的 HTML5 属性仅用于改善交互体验。
- **在每次按键时都重新触发异步校验。** 请进行防抖处理，或改用 `onBlur` 模式。
- **将表单状态存储在全局状态库中。** 表单状态应交由 react-hook-form 管理，仅在需要时提升最终提交的值。

## 另请参阅 {#see-also}

- [组件目录 / Field](./components.md#field) —— `Field` API 参考
- [Hooks 目录](./hooks-catalog.md) —— `usePasswordVisibility`、`useFocusTrap` 等
- [区块 / AuthBlock](./blocks.md#authblock) —— 预置登录流程
- [zod 文档](https://zod.dev/) —— 模式编写指南
- [react-hook-form](https://react-hook-form.com/) —— 表单状态管理
