---
sidebar_position: 5
id: "ru/frontend/prism/forms"
slug: "/ru/docs/frontend/prism/forms"
title: "Формы"
description: "Формы с поддержкой схем на основе react-hook-form + zod + Prism Field."
locale: "ru"
canonicalId: "frontend/prism/forms"
canonicalSha256: "079668c46de167cf"
---

# Формы {#forms}

Слой форм в Prism построен на **react-hook-form** + **zod**, дополнен
пространством имён `Field` из компонентов ввода, привязанных к RHF, и
необязательным i18n-провайдером (`SchemaProvider`) для локализованных
сообщений валидации.

Вывод полей на основе схемы **отсутствует**. Вы пишете zod-схему,
подключаете её к `useForm` через `zodResolver` и размещаете компоненты
`Field.*`, адресуемые по `name`. Валидация выполняется через резолвер;
каждый компонент `Field` считывает собственную ошибку из состояния
react-hook-form и отображает её непосредственно под полем.

## Основные элементы {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="ru" />

1. **Zod-схема** — единый источник истины для структуры и валидации,
   подключаемый через `zodResolver`.
2. **react-hook-form** — `useForm` + `FormProvider` управляют состоянием
   формы. Компоненты `Field.*` внутри вызывают `useFormContext()`, поэтому
   они должны рендериться внутри `<FormProvider>`.
3. **Компоненты `Field.*`** — поля ввода из пространства имён `Field`,
   привязанные к RHF и адресуемые по `name`.

`Field` экспортируется из корня пакета и из подпути `components`.
`zodResolver` поставляется пакетом `@hookform/resolvers/zod` — это
зависимость Prism, но он **не** реэкспортируется, поэтому импортируйте его
напрямую (такой же импорт используют и собственные блоки Prism):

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

:::note{title="FormAlert принимает сообщение через children"}
`<FormAlert>` не принимает проп `error`. Сообщение передаётся через его
`children`. Ошибки react-hook-form являются объектами `FieldError`,
поэтому передавайте `errors.root.message` (строку), а не сам объект
ошибки. Подробнее см. в разделе [Отображение ошибок](#error-display) ниже.
:::

## Локализованные сообщения валидации (необязательно) {#localized-validation-messages-optional}

`SchemaProvider` **не** принимает проп `schema` и **не** управляет
рендерингом полей. Он предоставляет i18n-контекст — функцию перевода `t`,
локаль `locale` и необязательные переопределения `messages`, — который
формирует набор предварительно переведённых конструкторов zod-схем.
Получайте их через `useSchema()`, который возвращает `{ t, locale, schema }`,
и составляйте схему формы из вспомогательных методов `schema.*`, чтобы
ошибки валидации выводились локализованными.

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

Вспомогательный объект `schema` предоставляет такие конструкторы, как
`email()`, `phone()`, `date()` / `dateOptional()`, `boolean()` /
`booleanOptional()`, `editor()`, `file()` / `fileOptional()` / `files()`,
`url()` / `urlOptional()`, `password()`, `required()`, `sliderRange()`,
`nullableInput()` и `confirm()` — каждый из них принимает переопределения
сообщений на уровне конкретного вызова. Если вы не используете
i18n-библиотеку, стандартные сообщения на английском языке можно получить
через автономную фабрику:

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` — вариант без выбрасывания исключения: вне
провайдера он возвращает `null`, что удобно для компонентов, которые могут
рендериться в обоих режимах.

## Типы полей {#field-types}

Каждый элемент управления является членом пространства имён `Field`.
Каждое поле принимает `name` (путь в RHF), считывает свою ошибку из
react-hook-form и отображает сообщение об ошибке непосредственно под
элементом управления. Большинство полей пробрасывают дополнительные пропы
в базовый компонент MUI; текстоподобные поля также принимают
необязательный проп `rules` (`RegisterOptions` из react-hook-form) для
встроенной валидации.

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

Полное пространство имён (`packages/prism/src/components/field/index.ts`):

| Элемент | Компонент | Примечания |
| ------- | --------- | ---------- |
| `Field.Text` | текстовое поле | MUI `TextField`; `type`, `multiline`, `rows` пробрасываются напрямую |
| `Field.Number` | числовое поле | `min`/`max`/`decimals`/`allowNegative`; хранит `number` |
| `Field.Select` | выпадающий список | `options: { value, label, disabled? }[]` + `placeholder`; использует обёртку `TextField` из Prism со сбросом фокуса и объединяет как объектные, так и функциональные формы `slotProps.formHelperText` / `slotProps.select` |
| `Field.Checkbox` | флажок | `label`, `helperText`, `indeterminate` |
| `Field.Switch` | переключатель | `label`, `labelPlacement` |
| `Field.Radio` | группа радиокнопок | `options: { value, label, disabled? }[]`, `row` |
| `Field.Autocomplete` | выбор с поиском | `options`, `loading`, `noOptionsText`, а также `disablePortal` и `slotProps` (например, `slotProps={{ popper: { container: () => paperRef.current } }}`, чтобы удерживать всплывающие списки внутри дерева доступности модальных диалогов; также доступен для прямого импорта как `FieldAutocomplete` из `@omnitron-dev/prism/components`) |
| `Field.MultiSelect` | множественный выбор с чипами | `options`, `maxSelections`, `limitTags` |
| `Field.Rating` | звёздный рейтинг | `showValue` |
| `Field.Slider` | ползунок диапазона | `showValue`, `unit`, `formatValue` |
| `Field.DatePicker` | выбор даты (MUI X) | хранит ISO-строку; `minDate`/`maxDate`/`disablePast` (`PrismDatePicker`/`PrismTimePicker`/`PrismDateTimePicker` ожидают закрытия мобильного диалога перед восстановлением фокуса, игнорируют запоздалые изменения представления при закрытии и предотвращают устаревшие вердикты `onValidityChange`) |
| `Field.TimePicker` | выбор времени (MUI X) | |
| `Field.DateTimePicker` | комбинированный выбор даты и времени (MUI X) | |
| `Field.MultiCheckbox` | группа флажков | |
| `Field.MultiSwitch` | группа переключателей | |
| `Field.Code` | ввод OTP / PIN | `length`, `type` |
| `Field.Upload` | загрузка через dropzone | `multiple`, `thumbnail`; значение — `File`/`File[]`/URL; управляет одним object URL на каждый активный `File` (отзывая его при замене/удалении/размонтировании) и отбрасывает устаревшие асинхронные сбросы файлов после изменения формы/поля/значения/состояния `disabled`. Импортируйте `FieldUpload`, `FieldUploadBox` и `FieldUploadAvatar` из `@omnitron-dev/prism/components/field/upload`, чтобы исключить бандлы выбора даты/времени и редактора. |
| `Field.UploadBox` | компактная область загрузки | Использует тот же жизненный цикл object URL и защиту от устаревших сбросов |
| `Field.UploadAvatar` | загрузка круглого аватара | Использует тот же жизненный цикл object URL и защиту от устаревших сбросов |
| `Field.Phone` | международный номер телефона | `defaultCountry`, `preferredCountries` |
| `Field.CountrySelect` | выбор страны | |
| `Field.Editor` | форматированный текстовый редактор | резервный режим textarea или кастомная реализация |
| `Field.CustomEditor` | headless-редактор | render-prop |

Для узких заголовков задавайте полю ограниченную ширину и доступную
подпись. Начиная с Prism 0.4.13 тема обрезает длинное выбранное значение
до шеврона в обоих направлениях чтения. В раскрытом меню по-прежнему
отображается полный вариант. Размещайте иконки или чипы для кастомного
значения внутри собственного дочернего элемента, чтобы триггер сохранял
строчную компоновку.

(Select / Radio / MultiSelect / Autocomplete принимают массив `options`;
они **не** принимают дочерние элементы `<MenuItem>`.)

Для полей ввода без обёртки `Field.*` перейдите к `<Controller>` (или
`useController`) и подключите поле вручную:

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

## Режимы валидации {#validation-modes}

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

Рекомендации:
- **`onSubmit`** — короткие формы, минимальное трение в UX
- **`onTouched`** — универсальный вариант для большинства задач;
  пользователи видят ошибки только после взаимодействия с полем
- **`onChange`** — только для индикаторов надёжности пароля или
  сценариев с предпросмотром в реальном времени

## Отображение ошибок {#error-display}

<PrismExample example="alert" hydrate="visible" locale="ru" />

### Встроенные ошибки для каждого поля {#inline-per-field}

Каждый компонент `Field.*` автоматически отображает сообщение об ошибке
под полем ввода, когда установлено `form.formState.errors[name]` — он
считывает `fieldState.error` из внутреннего `<Controller>` и передаёт
сообщение в `helperText` элемента MUI (с подключёнными `error`,
`aria-invalid` и `aria-describedby`). Дополнительная разметка не
требуется.

### Ошибки уровня формы {#form-level}

Для корневых ошибок (серверных отказов, нарушений бизнес-правил)
используйте `<FormAlert>`. Это каноническая встроенная область платформы
для ошибок уровня формы (согласно политике Error-UX: сбои формы
отображаются встроенно через `FormAlert`, фоновые события — через toast).
Сообщение передаётся через **children**:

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

Пропы `<FormAlert>` (`packages/prism/src/components/alert/alert.tsx`):

| Проп | Тип | По умолчанию | Примечания |
| ---- | --- | ------------ | ---------- |
| `children` | `ReactNode` | — | Тело уведомления — сюда передаётся сообщение об ошибке |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | Необязательный заголовок над сообщением |
| `onClose` | `() => void` | — | Отрисовывает кнопку закрытия (×); должна очищать ошибку |
| `autoScroll` | `boolean` | `true` | Прокручивает уведомление в видимую область при монтировании |
| `sx` | `SxProps` | — | Переопределения стилей |

Компонент устанавливает `role="alert"` + `aria-live="assertive"`, чтобы
программы чтения с экрана сразу озвучивали сообщение, а также
автоматически прокручивает экран до области уведомления, чтобы ошибка ниже
линии сгиба не осталась незамеченной.

**Встроенные ошибки формы, а не toast-уведомления** — toast исчезает, а
пользователю нужно видеть ошибку, пока он исправляет поле.

### Объединение с серверной валидацией {#server-validation-merging}

По HTTP `HttpClient` отклоняет запрос обычным `Error`, соответствующим
интерфейсу `HttpRefusalError` (`{ status?, code?, details? }`), тогда как
`WebSocketClient` / `HttpRemotePeer` воссоздают `TitanError` (оба
передают ошибки полей в `details.errors` — массиве элементов
`{ path, message, code }`). Используйте `errorStatus(e)` из
`@omnitron-dev/netron-browser/middleware`, чтобы обработчик работал как
по HTTP, так и по WebSocket:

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

Серверные ошибки для конкретных полей попадают в соответствующий
`Field.*` точно так же, как клиентские ошибки — отдельного пути в UI
нет; поле отображает их встроенно.

## Состояние отправки {#submit-state}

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

| Состояние | Значение |
| --------- | -------- |
| `isSubmitting` | Отправка выполняется |
| `isValid` | Текущие значения проходят проверку по схеме |
| `isDirty` | Хотя бы одно поле изменено относительно значений по умолчанию |
| `isSubmitted` | Форма была отправлена хотя бы один раз |
| `isSubmitSuccessful` | Последняя отправка завершилась без исключения |
| `submitCount` | Общее количество отправок |

## Динамические формы {#dynamic-forms}

### Условные поля {#conditional-fields}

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

Схема должна допускать условную структуру. Чистый способ сделать это —
`z.discriminatedUnion`:

```typescript
const Schema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('admin'), adminScope: z.string() }),
  z.object({ role: z.literal('user') }),
]);
```

### Массивы полей {#field-arrays}

Компоненты `Field.*` адресуют элементы массива по индексному пути
(`items.0.label`, `items.1.label`, …), поэтому они напрямую сочетаются с
`useFieldArray` из react-hook-form:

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

Схема для массива:

```typescript
items: z.array(z.object({
  label: z.string().min(1),
  value: z.string().min(1),
})).min(1, 'At least one item required').max(10),
```

## Многошаговые мастера {#multi-step-wizards}

<PrismExample example="stepper" hydrate="visible" locale="ru" />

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

`form.trigger(name)` валидирует подмножество полей — это позволяет
разрешать переход «Далее», не выполняя полную отправку формы. (Компоненты
шагов читают состояние через `useFormContext()`, поэтому проп `form` им
не нужен.)

## Паттерны {#patterns}

### Переключение видимости пароля {#password-visibility-toggle}

`usePasswordVisibility()` возвращает `{ visible, toggle, show, hide, type }`
— только состояние и обработчики, **без** отрендеренной кнопки.
Передайте собственный `IconButton` в `endAdornment` поля и управляйте
атрибутом `type` поля ввода с помощью хука:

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

### Асинхронная валидация полей {#async-field-validation}

Для проверок вроде «занят ли этот email?»:

```typescript
const Schema = z.object({
  email: z.string().email()
    .refine(async (email) => !(await isEmailTaken(email)), {
      message: 'Email already taken',
    }),
});
```

Используйте `mode: 'onBlur'` — проверка при каждом нажатии клавиши создаст
лишнюю нагрузку на сервер.

### Оптимистичная отправка {#optimistic-submit}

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

## Доступность {#accessibility}

Каждый компонент `Field.*`:
- Имеет программный `<label>` (через `TextField` / `FormControlLabel` из MUI).
- Устанавливает `aria-invalid` при наличии ошибки.
- Устанавливает `aria-describedby`, связывая поле с текстом подсказки/ошибки.
- Устанавливает `aria-required`, когда передан `required`.
- Поддерживает навигацию с клавиатуры из коробки.

Для кастомных элементов управления, подключённых через `<Controller>`,
следуйте тому же контракту — передавайте пропы `error` + `helperText`,
которые отображаются в соответствующие ARIA-атрибуты.

## Антипаттерны {#anti-patterns}

- **Смешивание управляемых и неуправляемых полей.** Выберите один подход
  (`Field.*` управляется через react-hook-form) и придерживайтесь его.
- **`mode: 'onChange'` для всего.** Ухудшает UX: пользователи видят ошибки
  ещё до того, как закончат ввод. Используйте `onTouched` или `onSubmit`.
- **Toast-уведомления для ошибок формы.** Используйте встроенный
  `<FormAlert>` (сообщение передаётся через `children`).
- **Передача объекта `error` в `<FormAlert>`.** У него нет пропа `error` —
  передавайте строку сообщения в `children`.
- **Ожидание, что `SchemaProvider` будет валидировать или рендерить поля.**
  Он только предоставляет локализованные сообщения; валидацию по-прежнему
  выполняет `zodResolver`.
- **Своя HTML5-валидация поверх zod.** Выберите zod; HTML5-атрибуты,
  полученные из схемы, служат только для удобства ввода.
- **Повторная асинхронная валидация на каждое нажатие клавиши.**
  Добавляйте debounce или переносите проверку в `onBlur`.
- **Хранение состояния формы в глобальном сторе.** Используйте
  react-hook-form для состояния формы; поднимайте наверх только итоговые
  отправленные значения.

## См. также {#see-also}

- [Каталог компонентов / Field](./components.md#field) — API `Field`
- [Каталог хуков](./hooks-catalog.md) — `usePasswordVisibility`,
  `useFocusTrap` и т. д.
- [Блоки / AuthBlock](./blocks.md#authblock) — готовый сценарий входа в систему
- [Документация zod](https://zod.dev/) — описание схем
- [react-hook-form](https://react-hook-form.com/) — управление состоянием форм
