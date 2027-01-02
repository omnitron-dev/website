---
sidebar_position: 5
id: "ru/frontend/prism/forms"
slug: "/ru/docs/frontend/prism/forms"
title: "Формы"
description: "Формы с поддержкой схем валидации на основе react-hook-form, zod и Prism Field."
locale: "ru"
canonicalId: "frontend/prism/forms"
canonicalSha256: "cade63abbb86f263"
---

# Формы {#forms}

Слой форм в Prism построен на **react-hook-form** + **zod**, дополнен
пространством имён `Field` с компонентами ввода, привязанными к RHF, и
опциональным i18n-провайдером (`SchemaProvider`) для локализованных
сообщений валидации.

Вывода полей из схемы здесь **нет**. Вы пишете zod-схему, подключаете её
к `useForm` через `zodResolver` и размещаете компоненты `Field.*` с
адресацией по `name`. Валидация выполняется через резолвер; каждый
компонент `Field` считывает собственную ошибку из состояния
react-hook-form и отображает её встроенно.

## Основные элементы {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="ru" />

1. **Zod-схема** — единый источник истины для структуры данных и
   валидации, подключаемый через `zodResolver`.
2. **react-hook-form** — `useForm` + `FormProvider` управляют состоянием
   формы. Компоненты `Field.*` внутри вызывают `useFormContext()`, поэтому
   они должны рендериться внутри `<FormProvider>`.
3. **Компоненты `Field.*`** — поля ввода из пространства имён `Field`,
   привязанные к RHF и адресуемые по `name`.

`Field` экспортируется из корня пакета и из подпути `components`.
`zodResolver` поставляется пакетом `@hookform/resolvers/zod` — он входит
в зависимости Prism, но **не** реэкспортируется, поэтому импортируйте его
напрямую (так же делают и собственные блоки Prism):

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
`<FormAlert>` не принимает проп `error`. Сообщение передаётся как его
`children`. Ошибки react-hook-form — это объекты `FieldError`, поэтому
передавайте `errors.root.message` (строку), а не сам объект ошибки. См.
раздел [Отображение ошибок](#error-display) ниже.
:::

## Локализованные сообщения валидации (опционально) {#localized-validation-messages-optional}

`SchemaProvider` **не** принимает проп `schema` и **не** управляет
рендерингом полей. Он предоставляет контекст i18n — функцию перевода `t`,
локаль `locale` и опциональные переопределения `messages` — на основе
которого формируется набор предварительно переведённых конструкторов
zod-схем. Получить их можно с помощью `useSchema()`, который возвращает
`{ t, locale, schema }`, и затем собрать схему формы из вспомогательных
методов `schema.*`, чтобы ошибки валидации выводились уже локализованными.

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

Хелпер `schema` предоставляет такие конструкторы, как `email()`, `phone()`,
`date()` / `dateOptional()`, `boolean()` / `booleanOptional()`,
`editor()`, `file()` / `fileOptional()` / `files()`, `url()` /
`urlOptional()`, `password()`, `required()`, `sliderRange()`,
`nullableInput()` и `confirm()` — каждый из них принимает переопределения
сообщений для конкретного вызова. Если вы не используете библиотеку i18n,
вы всё равно можете получить стандартные сообщения на английском языке
через автономную фабрику:

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` — вариант без выбрасывания исключения: он
возвращает `null` вне провайдера, что удобно для компонентов, которые
могут рендериться в обоих режимах.

## Типы полей {#field-types}

Каждый элемент управления является членом пространства имён `Field`.
Каждое поле принимает `name` (путь RHF), считывает свою ошибку из
react-hook-form и выводит сообщение об ошибке прямо под элементом
управления. Большинство полей пробрасывают дополнительные пропы в базовый
компонент MUI; текстоподобные поля также принимают опциональный проп
`rules` (`RegisterOptions` из react-hook-form) для встроенной валидации.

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

Полный состав пространства имён (`packages/prism/src/components/field/index.ts`):

| Элемент | Компонент | Примечания |
| ------ | --------- | ----- |
| `Field.Text` | текстовое поле | MUI `TextField`; пробрасываются `type`, `multiline`, `rows` |
| `Field.Number` | числовое поле | `min`/`max`/`decimals`/`allowNegative`; хранит значение типа `number` |
| `Field.Select` | выпадающий список | `options: { value, label, disabled? }[]` + `placeholder`; использует обёртку Prism над `TextField` со сбросом фокуса и объединяет как объектные, так и функциональные формы `slotProps.formHelperText` / `slotProps.select` |
| `Field.Checkbox` | флажок | `label`, `helperText`, `indeterminate` |
| `Field.Switch` | переключатель | `label`, `labelPlacement` |
| `Field.Radio` | группа радиокнопок | `options: { value, label, disabled? }[]`, `row` |
| `Field.Autocomplete` | список с поиском | `options`, `loading`, `noOptionsText`, а также `disablePortal` и `slotProps` (например, `slotProps={{ popper: { container: () => paperRef.current } }}`, чтобы всплывающие списки оставались внутри дерева доступности модального диалога; также можно импортировать напрямую как `FieldAutocomplete` из `@omnitron-dev/prism/components`) |
| `Field.MultiSelect` | множественный выбор с чипами | `options`, `maxSelections`, `limitTags` |
| `Field.Rating` | звёздный рейтинг | `showValue` |
| `Field.Slider` | ползунок диапазона | `showValue`, `unit`, `formatValue` |
| `Field.DatePicker` | выбор даты (MUI X) | хранит ISO-строку; `minDate`/`maxDate`/`disablePast` (`PrismDatePicker`/`PrismTimePicker`/`PrismDateTimePicker` дожидаются закрытия мобильного диалога перед восстановлением фокуса, игнорируют запоздалые смены представления при закрытии и предотвращают устаревшие вердикты `onValidityChange`) |
| `Field.TimePicker` | выбор времени (MUI X) | |
| `Field.DateTimePicker` | комбинированный выбор даты и времени (MUI X) | |
| `Field.MultiCheckbox` | группа флажков | |
| `Field.MultiSwitch` | группа переключателей | |
| `Field.Code` | ввод OTP / PIN | `length`, `type` |
| `Field.Upload` | загрузка файлов перетаскиванием | `multiple`, `thumbnail`; значение — `File`/`File[]`/URL; управляет одним object URL на каждый активный `File` (отзывая его при замене/удалении/размонтировании), отбрасывает устаревшие/ожидающие асинхронные перетаскивания при `form.reset()` или изменении состояния, очищает устаревшие выделения нативного `<input type="file">` при `reset()`, удалении файла или совпадении отклонённых перетаскиваний (чтобы тот же путь к файлу можно было выбрать повторно с клавиатуры или указателя без затрагивания сохранённых файлов), и рендерит **Remove all** с `type="button"`, чтобы кнопка никогда не отправляла внешнюю `<form>`. Импортируйте `FieldUpload`, `FieldUploadBox` и `FieldUploadAvatar` из `@omnitron-dev/prism/components/field/upload`, чтобы не включать в бандл пикеры даты/времени и редакторы. |
| `Field.UploadBox` | компактная область загрузки | Разделяет тот же жизненный цикл object URL, защиту от устаревших перетаскиваний и очистку нативного input при `reset()`/удалении/отклонении |
| `Field.UploadAvatar` | круглая загрузка аватара | Разделяет тот же жизненный цикл object URL, защиту от устаревших перетаскиваний и очистку нативного input при `reset()`/удалении/отклонении |
| `Field.Phone` | международный номер телефона | `defaultCountry`, `preferredCountries` |
| `Field.CountrySelect` | выбор страны | |
| `Field.Editor` | визуальный текстовый редактор | резервная textarea или пользовательский редактор |
| `Field.CustomEditor` | headless-редактор | render-prop |

Для узких заголовков задавайте полю ограниченную ширину и доступную подпись.
Начиная с Prism 0.4.13, тема обрезает длинное
выбранное значение перед шевроном в обоих
направлениях чтения. При этом в меню отображается полный вариант. Размещайте
иконки или чипы для пользовательского значения внутри отдельного дочернего
элемента, чтобы триггер сохранял строчную компоновку.

(Select / Radio / MultiSelect / Autocomplete принимают массив `options`;
они **не** принимают дочерние элементы `<MenuItem>`.)

Для элементов ввода без обёртки `Field.*` перейдите на `<Controller>` (или
`useController`) и привяжите поле вручную:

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
- **`onSubmit`** — короткие формы с минимальным трением для пользователя
- **`onTouched`** — универсальный вариант по умолчанию; пользователи видят
  ошибки только после взаимодействия с полем
- **`onChange`** — только для индикаторов надёжности пароля или
  сценариев с живым предпросмотром

## Отображение ошибок {#error-display}

<PrismExample example="alert" hydrate="visible" locale="ru" />

### Встроенное отображение для поля {#inline-per-field}

Каждый компонент `Field.*` автоматически выводит сообщение об ошибке под
полем ввода, когда задано `form.formState.errors[name]` — он считывает
`fieldState.error` из внутреннего `<Controller>` и передаёт сообщение в
`helperText` компонента MUI (с привязанными `error`, `aria-invalid` и
`aria-describedby`). Дополнительная разметка не требуется.

### На уровне формы {#form-level}

Для корневых ошибок (отклонения на стороне сервера, нарушения
бизнес-правил) используйте `<FormAlert>`. Это каноническая встроенная
поверхность платформы для ошибок уровня формы (согласно политике
Error-UX: ошибки формы показываются встроенно через `FormAlert`, а фоновые
события — через toast). Сообщение передаётся как **children**:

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
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | Тело уведомления — сюда передаётся сообщение об ошибке |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | Необязательный заголовок над сообщением |
| `onClose` | `() => void` | — | Отображает кнопку закрытия (×); должна очищать ошибку |
| `autoScroll` | `boolean` | `true` | Прокручивает уведомление в область видимости при монтировании (учитывает `prefers-reduced-motion: reduce`, используя `'instant'` вместо `'smooth'`) |
| `sx` | `SxProps` | — | Переопределения стилей |

Компонент устанавливает `role="alert"` + `aria-live="assertive"`, чтобы
программы чтения с экрана немедленно озвучивали сообщение, и автоматически
прокручивается в область видимости, чтобы ошибка ниже первого экрана не
осталась незамеченной.

**Встроенные ошибки формы вместо toast-уведомлений** — toast исчезает,
а пользователю нужно видеть ошибку, пока он исправляет поле.

### Объединение серверной валидации {#server-validation-merging}

По HTTP `HttpClient` отклоняет запрос с обычным `Error`, соответствующим
интерфейсу `HttpRefusalError` (`{ status?, code?, details? }`), тогда как
`WebSocketClient` / `HttpRemotePeer` воссоздают `TitanError` (оба
передают ошибки полей в `details.errors` — массиве элементов
`{ path, message, code }`). Используйте `errorStatus(e)` из
`@omnitron-dev/netron-browser/middleware`, чтобы обработчик работал на
обоих транспортах — HTTP и WebSocket:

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

Серверные ошибки по отдельным полям попадают в соответствующий `Field.*`
точно так же, как и клиентские ошибки — отдельного UI-пути нет, поле
отображает их встроенно.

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
| ----- | ------- |
| `isSubmitting` | Отправка выполняется |
| `isValid` | Текущие значения проходят схему |
| `isDirty` | Хотя бы одно поле изменено по сравнению со значениями по умолчанию |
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

Схема должна допускать условную структуру. Самый аккуратный способ —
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
блокировать переход «Далее» без полной отправки формы. (Компоненты шагов
читают состояние через `useFormContext()`, поэтому проп `form` им не
нужен.)

## Паттерны {#patterns}

### Переключение видимости пароля {#password-visibility-toggle}

`usePasswordVisibility()` возвращает `{ visible, toggle, show, hide, type }`
— только состояние и обработчики, **без** отрендеренной кнопки. Передайте
собственный `IconButton` в `endAdornment` поля и управляйте значением
`type` поля ввода с помощью хука:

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

Для проверок вида «занят ли этот email?»:

```typescript
const Schema = z.object({
  email: z.string().email()
    .refine(async (email) => !(await isEmailTaken(email)), {
      message: 'Email already taken',
    }),
});
```

Используйте `mode: 'onBlur'` — проверка при каждом нажатии клавиши будет
перегружать сервер.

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
- Имеет программную метку `<label>` (через `TextField` / `FormControlLabel` из MUI).
- Устанавливает `aria-invalid` в состоянии ошибки.
- Устанавливает `aria-describedby`, связывающий поле со вспомогательным текстом или сообщением об ошибке.
- Устанавливает `aria-required`, если передан `required`.
- Поддерживает навигацию с клавиатуры из коробки.

Для пользовательских элементов управления, подключаемых через `<Controller>`,
придерживайтесь того же контракта — передавайте пропы `error` и
`helperText`, которые отображаются в соответствующие ARIA-атрибуты.

## Антипаттерны {#anti-patterns}

- **Смешивание управляемых и неуправляемых полей.** Выберите один подход (`Field.*` управляется через react-hook-form) и придерживайтесь его.
- **`mode: 'onChange'` для всего подряд.** Навязчивый UX: пользователи видят ошибки ещё до того, как закончили ввод. Используйте `onTouched` или `onSubmit`.
- **Всплывающие уведомления (toast) для ошибок формы.** Используйте встроенный компонент `<FormAlert>` (сообщение передаётся через children).
- **Передача объекта `error` в `<FormAlert>`.** У него нет пропса `error` — передавайте строку сообщения как children.
- **Ожидание, что `SchemaProvider` будет валидировать или рендерить поля.** Он лишь предоставляет локализованные сообщения; за валидацию по-прежнему отвечает `zodResolver`.
- **Пользовательская HTML5-валидация поверх zod.** Выберите zod; HTML5-атрибуты из схемы предназначены только для удобства.
- **Повторная асинхронная валидация при каждом нажатии клавиши.** Используйте debounce или перенесите её на `onBlur`.
- **Хранение состояния формы в глобальном хранилище.** Используйте react-hook-form для состояния формы; поднимайте наверх только итоговые отправленные значения.

## Смотрите также {#see-also}

- [Каталог компонентов / Field](./components.md#field) — API `Field`
- [Каталог хуков](./hooks-catalog.md) — `usePasswordVisibility`, `useFocusTrap` и др.
- [Блоки / AuthBlock](./blocks.md#authblock) — готовый сценарий входа
- [Документация zod](https://zod.dev/) — написание схем
- [react-hook-form](https://react-hook-form.com/) — управление состоянием форм
