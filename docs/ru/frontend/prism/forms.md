---
sidebar_position: 5
id: "ru/frontend/prism/forms"
slug: "/ru/docs/frontend/prism/forms"
title: "Формы"
description: "Формы на основе схем с react-hook-form, zod и Prism Field."
locale: "ru"
canonicalId: "frontend/prism/forms"
canonicalSha256: "3e8bbad2dce88ade"
---

# Формы {#forms}

Слой работы с формами в Prism построен на **react-hook-form** + **zod**, а также включает пространство имён `Field` с компонентами ввода, привязанными к RHF, и опциональный i18n-провайдер (`SchemaProvider`) для локализованных сообщений валидации.

Здесь **нет** автоматического вывода полей на основе схемы. Вы описываете схему zod, подключаете её к `useForm` через `zodResolver` и размещаете компоненты `Field.*`, обращаясь к ним по `name`. Валидация выполняется через резолвер; каждый компонент `Field` считывает собственную ошибку из состояния react-hook-form и отображает её встроенно.

## Основные составляющие {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="ru" />

1. **Схема zod** — единый источник истины для структуры и правил валидации, подключаемый через `zodResolver`.
2. **react-hook-form** — `useForm` + `FormProvider` управляют состоянием формы. Компоненты `Field.*` внутри себя вызывают `useFormContext()`, поэтому их необходимо рендерить внутри `<FormProvider>`.
3. **Компоненты `Field.*`** — привязанные к RHF поля ввода из пространства имён `Field`, адресуемые по `name`.

`Field` экспортируется из корня пакета и из подпути `components`. `zodResolver` поставляется пакетом `@hookform/resolvers/zod` — это зависимость Prism, которая **не** реэкспортируется, поэтому импортируйте его напрямую (такой же импорт используют собственные блоки Prism):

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

:::note{title="FormAlert принимает сообщение как children"}
`<FormAlert>` не принимает проп `error`. Сообщение передаётся через его `children`. Ошибки react-hook-form представляют собой объекты `FieldError`, поэтому передавайте `errors.root.message` (строку), а не сам объект ошибки. Подробнее см. в разделе [Отображение ошибок](#error-display) ниже.
:::

## Локализованные сообщения валидации (опционально) {#localized-validation-messages-optional}

`SchemaProvider` **не** принимает проп `schema` и **не** управляет рендерингом полей. Он предоставляет i18n-контекст — функцию перевода `t`, локаль `locale` и опциональные переопределения `messages`, — который формирует набор предварительно переведённых конструкторов схем zod. Получайте их с помощью `useSchema()`, возвращающего `{ t, locale, schema }`, и собирайте схему вашей формы из хелперов `schema.*`, чтобы ошибки валидации сразу выводились локализованными.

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

Хелпер `schema` предоставляет такие конструкторы, как `email()`, `phone()`, `date()` / `dateOptional()`, `boolean()` / `booleanOptional()`, `editor()`, `file()` / `fileOptional()` / `files()`, `url()` / `urlOptional()`, `password()`, `required()`, `sliderRange()`, `nullableInput()` и `confirm()` — каждый из них принимает переопределения сообщений на уровне конкретного вызова. Если вы не используете библиотеку интернационализации, вы всё равно можете получить стандартные сообщения на английском языке через автономную фабрику:

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` — это вариант, не выбрасывающий исключение: вне провайдера он возвращает `null`, что удобно для компонентов, которые могут рендериться в обоих режимах.

## Типы полей {#field-types}

Каждый элемент управления входит в пространство имён `Field`. Каждое поле принимает `name` (путь RHF), считывает свою ошибку из react-hook-form и отображает сообщение об ошибке встроенно под элементом управления. Большинство полей пробрасывают дополнительные пропы в базовый компонент MUI; текстовые поля также принимают опциональный проп `rules` (`RegisterOptions` из react-hook-form) для встроенной валидации.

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
| `Field.Text` | текстовое поле | MUI `TextField`; `type`, `multiline`, `rows` передаются напрямую |
| `Field.Number` | числовое поле | `min`/`max`/`decimals`/`allowNegative`; хранит значение типа `number` |
| `Field.Select` | выпадающий список | `options: { value, label, disabled? }[]` + `placeholder` |
| `Field.Checkbox` | флажок | `label`, `helperText`, `indeterminate` |
| `Field.Switch` | переключатель | `label`, `labelPlacement` |
| `Field.Radio` | группа переключателей | `options: { value, label, disabled? }[]`, `row` |
| `Field.Autocomplete` | список с поиском | `options`, `loading`, `noOptionsText`, а также `disablePortal` и `slotProps` (например, `slotProps={{ popper: { container: () => paperRef.current } }}`, чтобы удерживать всплывающие окна внутри дерева доступности модальных диалогов; также доступен для прямого импорта как `FieldAutocomplete` из `@omnitron-dev/prism/components`) |
| `Field.MultiSelect` | множественный выбор с чипами | `options`, `maxSelections`, `limitTags` |
| `Field.Rating` | звёздный рейтинг | `showValue` |
| `Field.Slider` | ползунок диапазона | `showValue`, `unit`, `formatValue` |
| `Field.DatePicker` | выбор даты (MUI X) | хранит ISO-строку; `minDate`/`maxDate`/`disablePast` (`PrismDatePicker`/`PrismTimePicker`/`PrismDateTimePicker` ожидают завершения закрытия мобильного диалога перед восстановлением фокуса, игнорируют запоздалые смены представления при закрытии и предотвращают устаревшие вердикты `onValidityChange`) |
| `Field.TimePicker` | выбор времени (MUI X) | |
| `Field.DateTimePicker` | выбор даты и времени (MUI X) | |
| `Field.MultiCheckbox` | группа флажков | |
| `Field.MultiSwitch` | группа переключателей | |
| `Field.Code` | ввод OTP / PIN-кода | `length`, `type` |
| `Field.Upload` | загрузка через dropzone | `multiple`, `thumbnail`; значение — `File`/`File[]`/URL; управляет одним object URL на каждый активный `File` (отзывая его при замене, удалении или размонтировании) и отбрасывает устаревшие асинхронные операции перетаскивания после изменения формы, поля, значения или состояния `disabled`. Импортируйте `FieldUpload`, `FieldUploadBox` и `FieldUploadAvatar` из `@omnitron-dev/prism/components/field/upload`, чтобы не включать в бандл компоненты выбора даты/времени и редактора. |
| `Field.UploadBox` | компактный блок загрузки | Использует тот же жизненный цикл object URL и защиту от устаревших перетаскиваний |
| `Field.UploadAvatar` | круглая загрузка аватара | Использует тот же жизненный цикл object URL и защиту от устаревших перетаскиваний |
| `Field.Phone` | международный телефон | `defaultCountry`, `preferredCountries` |
| `Field.CountrySelect` | выбор страны | |
| `Field.Editor` | форматированный текстовый редактор | запасной вариант на textarea или пользовательский |
| `Field.CustomEditor` | headless-редактор | render-prop |

Для узких заголовков задавайте полю ограниченную ширину и доступную метку. Начиная с Prism 0.4.13, тема обрезает длинное выбранное значение перед стрелкой в обоих направлениях чтения. В самом меню по-прежнему отображается полный текст варианта. Иконки или чипы для пользовательского значения размещайте внутри собственного дочернего элемента, чтобы триггер сохранял однострочную вёрстку.

(Select / Radio / MultiSelect / Autocomplete принимают массив `options`; они **не** принимают дочерние элементы `<MenuItem>`.)

Для элементов ввода без обёртки `Field.*` используйте `<Controller>` (или `useController`) и подключайте поле вручную:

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
- **`onSubmit`** — для коротких форм и максимально плавного UX
- **`onTouched`** — универсальный вариант для большинства задач; пользователи видят ошибки только после взаимодействия с полем
- **`onChange`** — только для индикаторов надёжности пароля или предпросмотра в реальном времени

## Отображение ошибок {#error-display}

<PrismExample example="alert" hydrate="visible" locale="ru" />

### Встроенные ошибки на уровне поля {#inline-per-field}

Каждый компонент `Field.*` автоматически отображает сообщение об ошибке под полем ввода, когда задано `form.formState.errors[name]` — он считывает `fieldState.error` из внутреннего `<Controller>` и передаёт сообщение в `helperText` элемента MUI (вместе с настроенными `error`, `aria-invalid` и `aria-describedby`). Дополнительная разметка не требуется.

### Ошибки на уровне формы {#form-level}

Для корневых ошибок (отказы сервера, нарушения бизнес-правил) используйте `<FormAlert>`. Это каноническая встроенная поверхность платформы для ошибок уровня формы (согласно политике Error-UX: ошибки формы отображаются встроенно через `FormAlert`, а фоновые события — через toast-уведомления). Сообщение передаётся через **children**:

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

Пропы `<FormAlert>` (`packages/prism/src/components/alert/alert.tsx`):

| Проп | Тип | По умолчанию | Примечания |
| ---- | --- | ------------ | ---------- |
| `children` | `ReactNode` | — | Содержимое оповещения — сюда передаётся текст ошибки |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | Опциональный заголовок над сообщением |
| `onClose` | `() => void` | — | Отрисовывает кнопку закрытия (×); должна очищать ошибку |
| `autoScroll` | `boolean` | `true` | Прокручивает оповещение в видимую область при монтировании |
| `sx` | `SxProps` | — | Переопределения стилей |

Компонент устанавливает `role="alert"` + `aria-live="assertive"`, чтобы программы чтения с экрана немедленно озвучивали сообщение, и автоматически прокручивается в область видимости, чтобы ошибка за пределами экрана не осталась незамеченной.

**Встроенные ошибки формы вместо toast-уведомлений** — toast-уведомления исчезают, тогда как пользователю нужно видеть ошибку всё время, пока он исправляет поле.

### Объединение серверной валидации {#server-validation-merging}

При работе по HTTP `HttpClient` отклоняет запрос с обычным `Error`, соответствующим интерфейсу `HttpRefusalError` (`{ status?, code?, details? }`), тогда как `WebSocketClient` / `HttpRemotePeer` восстанавливают `TitanError` (оба варианта передают ошибки полей в `details.errors` — массиве объектов вида `{ path, message, code }`). Используйте `errorStatus(e)` из `@omnitron-dev/netron-browser/middleware`, чтобы обработчик работал как на HTTP-, так и на WebSocket-транспорте:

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

Полевые ошибки с сервера попадают в соответствующий компонент `Field.*` точно так же, как клиентские ошибки — без особого пути в UI; поле отображает их встроенно.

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
| `isSubmitting` | Отправка выполняется в данный момент |
| `isValid` | Текущие значения проходят проверку по схеме |
| `isDirty` | Хотя бы одно поле изменено относительно значений по умолчанию |
| `isSubmitted` | Форма отправлялась хотя бы один раз |
| `isSubmitSuccessful` | Последняя отправка завершилась без исключений |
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

Схема должна допускать условную структуру. Наиболее чистый способ — `z.discriminatedUnion`:

```typescript
const Schema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('admin'), adminScope: z.string() }),
  z.object({ role: z.literal('user') }),
]);
```

### Массивы полей {#field-arrays}

Компоненты `Field.*` обращаются к элементам массива по индексному пути (`items.0.label`, `items.1.label`, …), поэтому они напрямую компонуются с `useFieldArray` из react-hook-form:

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

`form.trigger(name)` валидирует подмножество полей, позволяя открывать переход «Далее» без полной отправки формы. (Компоненты шагов читают состояние через `useFormContext()`, поэтому проп `form` им не нужен.)

## Паттерны {#patterns}

### Переключатель видимости пароля {#password-visibility-toggle}

`usePasswordVisibility()` возвращает `{ visible, toggle, show, hide, type }` — только состояние и обработчики, **без** готовой кнопки. Передайте собственный `IconButton` в `endAdornment` поля и управляйте пропом `type` поля ввода из хука:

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

Используйте `mode: 'onBlur'` — проверка при каждом нажатии клавиши создаст лишнюю нагрузку на сервер.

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
- Имеет программно связанный `<label>` (через `TextField` / `FormControlLabel` из MUI).
- Устанавливает `aria-invalid` при наличии ошибки.
- Устанавливает `aria-describedby`, связывающий поле с вспомогательным текстом или сообщением об ошибке.
- Устанавливает `aria-required`, когда передан `required`.
- Поддерживает навигацию с клавиатуры из коробки.

Для пользовательских элементов управления, подключаемых через `<Controller>`, соблюдайте тот же контракт — передавайте пропы `error` + `helperText`, которые отображаются в соответствующие ARIA-атрибуты.

## Антипаттерны {#anti-patterns}

- **Смешивание управляемых и неуправляемых полей.** Выберите один подход (`Field.*` управляется через react-hook-form) и придерживайтесь его.
- **`mode: 'onChange'` для всего подряд.** Это раздражает пользователей: они видят ошибки ещё до того, как закончили ввод. Используйте `onTouched` или `onSubmit`.
- **Toast-уведомления для ошибок формы.** Используйте `<FormAlert>` встроенно (сообщение через `children`).
- **Передача объекта `error` в `<FormAlert>`.** У него нет пропа `error` — передавайте строку сообщения как `children`.
- **Ожидание, что `SchemaProvider` будет валидировать или рендерить поля.** Он лишь поставляет локализованные сообщения; за валидацию по-прежнему отвечает `zodResolver`.
- **Пользовательская HTML5-валидация поверх zod.** Выберите zod; HTML5-атрибуты из схемы предназначены только для удобства ввода.
- **Повторная асинхронная валидация при каждом нажатии клавиши.** Используйте debounce или переключитесь на `onBlur`.
- **Хранение состояния формы в глобальном хранилище.** Для состояния формы используйте react-hook-form; поднимайте наверх только итоговые отправленные значения.

## Смотрите также {#see-also}

- [Каталог компонентов / Field](./components.md#field) — API `Field`
- [Каталог хуков](./hooks-catalog.md) — `usePasswordVisibility`, `useFocusTrap` и др.
- [Блоки / AuthBlock](./blocks.md#authblock) — готовый сценарий входа
- [Документация zod](https://zod.dev/) — составление схем
- [react-hook-form](https://react-hook-form.com/) — управление состоянием формы
