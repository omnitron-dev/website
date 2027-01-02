---
sidebar_position: 5
id: "zh/frontend/prism/forms"
slug: "/zh/docs/frontend/prism/forms"
title: "表单"
description: "基于 react-hook-form、zod 与 Prism Field 的模式感知表单。"
locale: "zh"
canonicalId: "frontend/prism/forms"
canonicalSha256: "cade63abbb86f263"
---

# 表单 {#forms}

Prism 的表单层基于 **react-hook-form** + **zod** 构建，并提供包含 RHF 绑定输入组件的 `Field` 命名空间，以及用于本地化校验消息的可选国际化提供程序（`SchemaProvider`）。

这里**没有**基于模式的字段自动推断。你需要自行编写 zod 模式，通过 `zodResolver` 将其接入 `useForm`，并按 `name` 放置对应的 `Field.*` 组件。校验通过解析器执行；每个 `Field` 都会从 react-hook-form 状态中读取自身错误并内联渲染。

## 核心组成 {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="zh" />

1. **zod 模式（schema）**——数据结构与校验规则的唯一真实来源，通过 `zodResolver` 接入。
2. **react-hook-form**——`useForm` + `FormProvider` 负责管理表单状态。`Field.*` 组件内部会调用 `useFormContext()`，因此必须渲染在 `<FormProvider>` 内部。
3. **`Field.*` 组件**——来自 `Field` 命名空间、绑定至 RHF 的输入组件，通过 `name` 寻址。

`Field` 同时从包根路径和 `components` 子路径导出。`zodResolver` 来自 `@hookform/resolvers/zod`——它是 Prism 的依赖项但**不会**被重新导出，因此请直接导入它（这与 Prism 自身区块所使用的导入方式一致）：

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
`<FormAlert>` 不接受 `error` 属性，消息内容通过其 `children` 传入。react-hook-form 的错误是 `FieldError` 对象，因此请传入 `errors.root.message`（字符串），而不是错误对象本身。参见下文的[错误展示](#error-display)。
:::

## 本地化校验消息（可选） {#localized-validation-messages-optional}

`SchemaProvider` **不**接受 `schema` 属性，也**不**驱动字段渲染。它提供一个国际化上下文——包含翻译函数 `t`、`locale` 以及可选的 `messages` 覆盖项——用于生成一组预先翻译好的 zod 模式构建器。通过返回 `{ t, locale, schema }` 的 `useSchema()` 读取这些构建器，并使用 `schema.*` 辅助方法组合你的表单模式，从而输出本地化的校验错误。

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

`schema` 辅助对象暴露了诸如 `email()`、`phone()`、`date()` / `dateOptional()`、`boolean()` / `booleanOptional()`、`editor()`、`file()` / `fileOptional()` / `files()`、`url()` / `urlOptional()`、`password()`、`required()`、`sliderRange()`、`nullableInput()` 和 `confirm()` 等构建器——每个构建器都支持在单次调用时覆写提示消息。如果不使用国际化库，你仍可通过独立的工厂函数获取默认英文消息：

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` 是不会抛出异常的变体——在提供程序外部调用时会返回 `null`，适用于可能处于提供程序内外两种场景的组件。

## 字段类型 {#field-types}

每个控件都是 `Field` 命名空间的成员。每个字段都接收一个 `name`（即 RHF 路径），从 react-hook-form 读取错误信息，并在控件下方内联渲染错误提示。大多数控件会将额外属性透传给底层的 MUI 组件；文本类字段还接受可选的 `rules` 属性（react-hook-form 的 `RegisterOptions`）用于内联校验。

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

完整的命名空间成员如下（`packages/prism/src/components/field/index.ts`）：

| 成员 | 组件 | 说明 |
| ---- | ---- | ---- |
| `Field.Text` | 文本输入框 | MUI `TextField`；透传 `type`、`multiline`、`rows` |
| `Field.Number` | 数字输入框 | `min`/`max`/`decimals`/`allowNegative`；存储为 `number` 类型 |
| `Field.Select` | 下拉选择框 | `options: { value, label, disabled? }[]` + `placeholder`；使用 Prism 的焦点重置 `TextField` 包装器，并同时合并对象形式与函数形式的 `slotProps.formHelperText` / `slotProps.select` |
| `Field.Checkbox` | 复选框 | `label`、`helperText`、`indeterminate` |
| `Field.Switch` | 开关 | `label`、`labelPlacement` |
| `Field.Radio` | 单选框组 | `options: { value, label, disabled? }[]`、`row` |
| `Field.Autocomplete` | 可搜索选择框 | `options`、`loading`、`noOptionsText`，以及 `disablePortal` 和 `slotProps`（例如 `slotProps={{ popper: { container: () => paperRef.current } }}`，以将弹出层保留在模态对话框无障碍树内；也可直接从 `@omnitron-dev/prism/components` 导入 `FieldAutocomplete`） |
| `Field.MultiSelect` | 带标签的多选框 | `options`、`maxSelections`、`limitTags` |
| `Field.Rating` | 星级评分 | `showValue` |
| `Field.Slider` | 范围滑块 | `showValue`、`unit`、`formatValue` |
| `Field.DatePicker` | 日期选择器（MUI X） | 存储 ISO 字符串；`minDate`/`maxDate`/`disablePast`（`PrismDatePicker`/`PrismTimePicker`/`PrismDateTimePicker` 会等待移动端对话框退出后再恢复焦点、忽略延迟关闭引起的视图变化，并防止过时的 `onValidityChange` 判定结果） |
| `Field.TimePicker` | 时间选择器（MUI X） | |
| `Field.DateTimePicker` | 日期时间选择器（MUI X） | |
| `Field.MultiCheckbox` | 复选框组 | |
| `Field.MultiSwitch` | 开关组 | |
| `Field.Code` | 验证码 / PIN 输入框 | `length`、`type` |
| `Field.Upload` | 拖拽上传 | `multiple`、`thumbnail`；值为 `File`/`File[]`/URL；为每个存活的 `File` 管理一个对象 URL（在替换、移除或卸载时自动释放），在调用 `form.reset()` 或状态变化时丢弃过时/挂起的异步拖放操作，在 `reset()`、文件移除或匹配到被拒绝的拖放时清除过时的原生 `<input type="file">` 选中状态（从而允许通过键盘或指针重新选择同一文件路径，且不干扰保留的文件），并以 `type="button"` 渲染 **Remove all** 按钮，确保不会触发表单提交。从 `@omnitron-dev/prism/components/field/upload` 导入 `FieldUpload`、`FieldUploadBox` 和 `FieldUploadAvatar`，可排除日期/时间选择器和编辑器打包体积。 |
| `Field.UploadBox` | 紧凑上传框 | 共享相同的对象 URL 生命周期、过时拖放防护以及 `reset()`/移除/拒绝时的原生输入框清理机制 |
| `Field.UploadAvatar` | 圆形头像上传 | 共享相同的对象 URL 生命周期、过时拖放防护以及 `reset()`/移除/拒绝时的原生输入框清理机制 |
| `Field.Phone` | 国际电话输入 | `defaultCountry`、`preferredCountries` |
| `Field.CountrySelect` | 国家选择器 | |
| `Field.Editor` | 富文本编辑器 | 支持 textarea 回退或自定义实现 |
| `Field.CustomEditor` | 无头编辑器 | render-prop 模式 |

对于较窄的头部区域，请为字段设置有限的宽度和无障碍标签。从 Prism 0.4.13 起，主题会在两种阅读方向下将过长的已选值截断在下拉箭头之前，同时菜单中仍会展示完整选项。对于自定义值中的图标或标签（chip），请将其保留在独立的子元素中，以使触发器保持单行布局。

（Select / Radio / MultiSelect / Autocomplete 接收 `options` 数组，**不**接收 `<MenuItem>` 子元素。）

对于没有 `Field.*` 包装器的输入控件，请降级使用 `<Controller>`（或 `useController`）并手动绑定字段：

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

使用建议：
- **`onSubmit`** — 适合短表单，交互阻力小
- **`onTouched`** — 最通用的选择；用户仅在与字段交互后才会看到错误提示
- **`onChange`** — 仅适用于密码强度检测或实时预览等场景

## 错误展示 {#error-display}

<PrismExample example="alert" hydrate="visible" locale="zh" />

### 单字段内联错误 {#inline-per-field}

当 `form.formState.errors[name]` 存在值时，每个 `Field.*` 组件都会自动在输入框下方渲染错误消息——它从内部的 `<Controller>` 读取 `fieldState.error`，并将错误消息传入 MUI 控件的 `helperText`（同时自动关联 `error`、`aria-invalid` 和 `aria-describedby`）。无需编写额外标记。

### 表单级错误 {#form-level}

对于根级错误（服务端拒绝、业务规则校验失败等），请使用 `<FormAlert>`。它是平台用于展示表单级错误的规范内联界面（遵循 Error-UX 策略：表单失败通过 `FormAlert` 内联展示，后台事件通过 toast 提示）。错误消息作为 **children** 传入：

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

`<FormAlert>` 属性（`packages/prism/src/components/alert/alert.tsx`）：

| 属性 | 类型 | 默认值 | 说明 |
| ---- | ---- | ------ | ---- |
| `children` | `ReactNode` | — | 提示框主体内容——错误消息写在这里 |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | 消息上方的可选标题 |
| `onClose` | `() => void` | — | 渲染关闭（×）按钮；应在回调中清除错误 |
| `autoScroll` | `boolean` | `true` | 挂载时将提示框滚动到可视区域（遵循 `prefers-reduced-motion: reduce`，此时使用 `'instant'` 而非 `'smooth'`） |
| `sx` | `SxProps` | — | 样式覆盖 |

它会设置 `role="alert"` + `aria-live="assertive"`，以便屏幕阅读器立即播报消息，并自动滚动到可视区域内，避免折叠区域下方的错误被遗漏。

**表单错误应内联展示，而非使用 toast**——toast 会自动消失，而用户在修正字段时需要错误提示保持可见。

### 服务端校验结果合并 {#server-validation-merging}

在 HTTP 传输下，`HttpClient` 会以符合 `HttpRefusalError` 接口（`{ status?, code?, details? }`）的普通 `Error` 拒绝请求；而在 WebSocket 下，`WebSocketClient` / `HttpRemotePeer` 会重建 `TitanError`（两者均通过 `details.errors` 暴露字段问题，即包含 `{ path, message, code }` 项的数组）。使用来自 `@omnitron-dev/netron-browser/middleware` 的 `errorStatus(e)`，即可让处理逻辑同时兼容 HTTP 与 WebSocket 传输：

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

服务端返回的逐字段错误会像客户端错误一样直接落到对应的 `Field.*` 上——无需任何特殊 UI 路径，字段会自动将其内联渲染。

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
| ---- | ---- |
| `isSubmitting` | 正在提交中 |
| `isValid` | 当前值通过模式校验 |
| `isDirty` | 至少有一个字段与默认值不同 |
| `isSubmitted` | 表单至少被提交过一次 |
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

模式定义必须能够接受这种条件结构。使用 `z.discriminatedUnion` 是最简洁的做法：

```typescript
const Schema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('admin'), adminScope: z.string() }),
  z.object({ role: z.literal('user') }),
]);
```

### 字段数组 {#field-arrays}

`Field.*` 组件通过索引路径（`items.0.label`、`items.1.label`……）寻址数组成员，因此可以直接与 react-hook-form 的 `useFieldArray` 组合使用：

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

`form.trigger(name)` 可对部分字段执行校验——让你在点击“下一步”时进行前置校验，而无需触发完整提交。（各步骤组件通过 `useFormContext()` 读取状态，因此不需要传入 `form` 属性。）

## 常见模式 {#patterns}

### 密码可见性切换 {#password-visibility-toggle}

`usePasswordVisibility()` 返回 `{ visible, toggle, show, hide, type }`——仅包含状态与处理函数，**不**渲染按钮。请在字段的 `endAdornment` 中提供你自己的 `IconButton`，并使用该 Hook 返回的 `type` 驱动输入框类型：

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

请使用 `mode: 'onBlur'`——若每次按键都触发校验，会对服务器造成过高请求压力。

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

每个 `Field.*` 组件都具备以下无障碍特性：
- 拥有可编程关联的 `<label>`（通过 MUI 的 `TextField` / `FormControlLabel` 实现）。
- 处于错误状态时自动设置 `aria-invalid`。
- 设置 `aria-describedby` 以关联辅助文本或错误消息。
- 当传入 `required` 时设置 `aria-required`。
- 原生支持键盘导航。

对于通过 `<Controller>` 接入的自定义控件，请遵循相同约定——传入能够映射到对应 ARIA 属性的 `error` 与 `helperText` 属性。

## 反模式 {#anti-patterns}

- **混用受控字段与非受控字段。** 选定一种方式（`Field.*` 通过 react-hook-form 受控）并始终保持一致。
- **所有表单都使用 `mode: 'onChange'`。** 这会造成不佳的用户体验，用户在输入完成前就会看到报错。请使用 `onTouched` 或 `onSubmit`。
- **使用 Toast 提示表单错误。** 请在内联位置使用 `<FormAlert>`（通过 children 传入错误信息）。
- **向 `<FormAlert>` 传入 `error` 对象。** 它没有 `error` 属性 — 请将错误消息字符串作为 children 传入。
- **期望 `SchemaProvider` 负责校验或渲染字段。** 它仅提供本地化消息，校验仍然由 `zodResolver` 负责。
- **在 zod 之上额外编写自定义 HTML5 校验。** 统一使用 zod 即可；从 schema 派生的 HTML5 属性仅用于提升交互便利性。
- **每次按键都重新执行异步校验。** 请进行防抖处理，或将其移至 `onBlur` 触发。
- **将表单状态存入全局状态管理中。** 请使用 react-hook-form 管理表单状态，仅将最终提交的值向上提升。

## 另请参阅 {#see-also}

- [组件目录 / Field](./components.md#field) — `Field` API
- [Hook 目录](./hooks-catalog.md) — `usePasswordVisibility`、`useFocusTrap` 等
- [区块 / AuthBlock](./blocks.md#authblock) — 预置登录流程
- [zod 文档](https://zod.dev/) — schema 编写指南
- [react-hook-form](https://react-hook-form.com/) — 表单状态管理
