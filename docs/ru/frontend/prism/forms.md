---
sidebar_position: 5
id: "ru/frontend/prism/forms"
slug: "/ru/docs/frontend/prism/forms"
title: "Формы"
description: "Формы на основе схем с использованием react-hook-form + zod + Prism Field."
locale: "ru"
canonicalId: "frontend/prism/forms"
canonicalSha256: "9fd6ac694814f1f2"
---

# Формы {#forms}

Слой работы с формами в Prism строится на **react-hook-form** + **zod**, а также включает пространство имён `Field` с компонентами ввода, привязанными к RHF, и опциональный i18n-провайдер (`SchemaProvider`) для локализованных сообщений валидации.

Автоматический вывод полей из схемы **не используется**. Вы описываете zod-схему, подключаете её к `useForm` через `zodResolver` и размещаете компоненты `Field.*`, адресуя их по `name`. Валидация выполняется через резолвер; каждое поле `Field` самостоятельно считывает свою ошибку из состояния react-hook-form и отображает её непосредственно под собой.

## Составные части {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="ru" />

1. **Схема zod** — единый источник истины для структуры и правил валидации, подключаемый через `zodResolver`.
2. **react-hook-form** — `useForm` + `FormProvider` управляют состоянием формы. Компоненты `Field.*` внутри вызывают `useFormContext()`, поэтому их необходимо рендерить внутри `<FormProvider>`.
3. **Компоненты `Field.*`** — элементы ввода из пространства имён `Field`, привязанные к RHF и адресуемые по `name`.

`Field` экспортируется из корня пакета и из подпути `components`. `zodResolver` поставляется пакетом `@hookform/resolvers/zod` — он является зависимостью Prism, но **не** реэкспортируется, поэтому импортируйте его напрямую (такой же импорт используют и собственные блоки Prism):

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
`<FormAlert>` не принимает проп `error`. Текст сообщения передаётся в `children`. Ошибки react-hook-form представляют собой объекты `FieldError`, поэтому передавайте `errors.root.message` (строку), а не сам объект ошибки. Подробнее см. в разделе [Отображение ошибок](#error-display) ниже.
:::

## Локализованные сообщения валидации (необязательно) {#localized-validation-messages-optional}

`SchemaProvider` **не** принимает проп `schema` и **не** управляет рендерингом полей. Он предоставляет i18n-контекст — функцию перевода `t`, локаль `locale` и необязательные переопределения `messages` — на основе которых формируется набор предварительно переведённых конструкторов zod-схем. Получить их можно с помощью `useSchema()`, который возвращает `{ t, locale, schema }`, и затем составить схему формы из хелперов `schema.*`, чтобы сообщения об ошибках валидации сразу были локализованными.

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

Хелпер `schema` предоставляет такие конструкторы, как `email()`, `phone()`, `date()` / `dateOptional()`, `boolean()` / `booleanOptional()`, `editor()`, `file()` / `fileOptional()` / `files()`, `url()` / `urlOptional()`, `password()`, `required()`, `sliderRange()`, `nullableInput()` и `confirm()` — каждый из них принимает переопределения сообщений на уровне конкретного вызова. Если библиотека i18n не используется, вы всё равно можете получить стандартные сообщения на английском языке через автономную фабрику:

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` — вариант без выбрасывания исключения: вне провайдера он возвращает `null`, что удобно для компонентов, которые могут рендериться в обоих контекстах.

## Типы полей {#field-types}

Каждый элемент управления является членом пространства имён `Field`. Каждое поле принимает `name` (путь RHF), считывает свою ошибку из react-hook-form и выводит сообщение об ошибке непосредственно под полем. Большинство компонентов пробрасывают дополнительные пропы в базовый компонент MUI; текстовые поля также принимают необязательный проп `rules` (`RegisterOptions` из react-hook-form) для встроенной валидации.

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
| `Field.Text` | текстовое поле | MUI `TextField`; пропы `type`, `multiline`, `rows` пробрасываются напрямую |
| `Field.Number` | числовое поле | `min`/`max`/`decimals`/`allowNegative`; хранит значение типа `number` |
| `Field.Select` | выпадающий список | `options: { value, label, disabled? }[]` + `placeholder` |
| `Field.Checkbox` | флажок | `label`, `helperText`, `indeterminate` |
| `Field.Switch` | переключатель | `label`, `labelPlacement` |
| `Field.Radio` | группа радиокнопок | `options: { value, label, disabled? }[]`, `row` |
| `Field.Autocomplete` | список с поиском | `options`, `loading`, `noOptionsText` |
| `Field.MultiSelect` | множественный выбор с чипами | `options`, `maxSelections`, `limitTags` |
| `Field.Rating` | звёздный рейтинг | `showValue` |
| `Field.Slider` | ползунок диапазона | `showValue`, `unit`, `formatValue` |
| `Field.DatePicker` | выбор даты (MUI X) | хранит ISO-строку; `minDate`/`maxDate`/`disablePast` |
| `Field.TimePicker` | выбор времени (MUI X) | |
| `Field.DateTimePicker` | комбинированный выбор даты и времени (MUI X) | |
| `Field.MultiCheckbox` | группа флажков | |
| `Field.MultiSwitch` | группа переключателей | |
| `Field.Code` | ввод OTP / PIN | `length`, `type` |
| `Field.Upload` | загрузка через dropzone | `multiple`, `thumbnail`; значение — `File`/`File[]`/URL |
| `Field.UploadBox` | компактное поле загрузки | |
| `Field.UploadAvatar` | круглая загрузка аватара | |
| `Field.Phone` | международный номер телефона | `defaultCountry`, `preferredCountries` |
| `Field.CountrySelect` | выбор страны | |
| `Field.Editor` | форматированный текстовый редактор | резервный вариант на textarea или пользовательский редактор |
| `Field.CustomEditor` | headless-редактор | render-prop |

Для узких заголовков задавайте полю ограниченную ширину и доступную подпись. Начиная с Prism 0.4.13 тема усекает длинное выбранное значение перед стрелкой шеврона в обоих направлениях чтения. В раскрывающемся меню по-прежнему отображается полный вариант. Размещайте иконки или чипы для пользовательского значения внутри отдельного дочернего элемента, чтобы триггер сохранял строчную вёрстку.

(Select / Radio / MultiSelect / Autocomplete принимают массив `options`; они **не** принимают дочерние элементы `<MenuItem>`.)

Для полей ввода, у которых нет обёртки `Field.*`, опуститесь на уровень `<Controller>` (или `useController`) и подключите поле вручную:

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
- **`onSubmit`** — для коротких форм и сценариев с минимальным трением для пользователя
- **`onTouched`** — наиболее универсальный вариант; пользователи видят ошибки только после взаимодействия с полем
- **`onChange`** — только для индикаторов надёжности пароля или предпросмотра в реальном времени

## Отображение ошибок {#error-display}

<PrismExample example="alert" hydrate="visible" locale="ru" />

### Встроенные ошибки на уровне поля {#inline-per-field}

Каждый компонент `Field.*` автоматически отображает сообщение об ошибке под полем ввода, когда установлено `form.formState.errors[name]` — он считывает `fieldState.error` из внутреннего `<Controller>` и передаёт сообщение в `helperText` элемента MUI (с подключёнными `error`, `aria-invalid` и `aria-describedby`). Дополнительная разметка не требуется.

### Ошибки на уровне формы {#form-level}

Для корневых ошибок (отказы со стороны сервера, нарушения бизнес-правил) используйте `<FormAlert>`. Это каноническая встроенная поверхность платформы для ошибок уровня формы (согласно политике Error-UX: сбои формы отображаются встроенно через `FormAlert`, фоновые события — через toast). Сообщение передаётся как **children**:

```tsx
const submit = async (data: SignInInput) => {
  try {
    await authService.signIn(data);
  } catch (e) {
    form.setError('root', {
      type:    'server',
      message: e instanceof InvalidTokenError ? 'Invalid credentials' : e.message,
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
| `children` | `ReactNode` | — | Содержимое предупреждения — здесь передаётся текст ошибки |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | Необязательный заголовок над сообщением |
| `onClose` | `() => void` | — | Отрисовывает кнопку закрытия (×); должна очищать ошибку |
| `autoScroll` | `boolean` | `true` | Прокручивает предупреждение в область видимости при монтировании |
| `sx` | `SxProps` | — | Переопределения стилей |

Компонент устанавливает `role="alert"` + `aria-live="assertive"`, чтобы программы чтения с экрана немедленно объявляли сообщение, и автоматически прокручивает экран к нему, чтобы ошибка за пределами видимой области не осталась незамеченной.

**Встроенные ошибки формы вместо toast** — toast-уведомления исчезают, тогда как пользователю нужно видеть ошибку, пока он исправляет поле.

### Объединение серверной валидации {#server-validation-merging}

```tsx
catch (e) {
  if (e instanceof ValidationError && e.fieldErrors) {
    for (const [field, message] of Object.entries(e.fieldErrors)) {
      form.setError(field as any, { type: 'server', message });
    }
  } else {
    form.setError('root', { message: 'Something went wrong' });
  }
}
```

Серверные ошибки для отдельных полей попадают в соответствующий компонент `Field.*` точно так же, как клиентские ошибки — отдельный путь в UI не нужен, поле отрисует их встроенно.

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
| `isDirty` | Хотя бы одно поле изменено по сравнению со значениями по умолчанию |
| `isSubmitted` | Форма была отправлена хотя бы один раз |
| `isSubmitSuccessful` | Последняя отправка не завершилась исключением |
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

Схема должна допускать условную структуру. Самый аккуратный способ — `z.discriminatedUnion`:

```typescript
const Schema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('admin'), adminScope: z.string() }),
  z.object({ role: z.literal('user') }),
]);
```

### Массивы полей {#field-arrays}

Компоненты `Field.*` обращаются к элементам массива по индексным путям (`items.0.label`, `items.1.label`, …), поэтому они напрямую сочетаются с `useFieldArray` из react-hook-form:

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

`form.trigger(name)` валидирует подмножество полей — это позволяет ограничивать переход «Далее» без полной отправки формы. (Компоненты шагов считывают состояние через `useFormContext()`, поэтому проп `form` им не нужен.)

## Паттерны {#patterns}

### Переключение видимости пароля {#password-visibility-toggle}

`usePasswordVisibility()` возвращает `{ visible, toggle, show, hide, type }` — только состояние и обработчики, **без** готовой кнопки. Передайте собственный `IconButton` в `endAdornment` поля и управляйте `type` поля ввода с помощью хука:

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

Используйте `mode: 'onBlur'` — проверка на каждом нажатии клавиши создала бы лишнюю нагрузку на сервер.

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

Каждое поле `Field.*`:
- Имеет программно связанный `<label>` (через `TextField` / `FormControlLabel` из MUI).
- Устанавливает `aria-invalid` при наличии ошибки.
- Устанавливает `aria-describedby` со ссылкой на подсказку или сообщение об ошибке.
- Устанавливает `aria-required`, когда передан `required`.
- Поддерживает навигацию с клавиатуры из коробки.

Для пользовательских элементов управления, подключаемых через `<Controller>`, соблюдайте тот же контракт — передавайте пропы `error` + `helperText`, которые проецируются в ARIA-атрибуты.

## Антипаттерны {#anti-patterns}

- **Смешивание управляемых и неуправляемых полей.** Выберите один подход (`Field.*` управляются через react-hook-form) и придерживайтесь его.
- **`mode: 'onChange'` для всего подряд.** Раздражающий UX: пользователи видят ошибки ещё до того, как закончат ввод. Используйте `onTouched` или `onSubmit`.
- **Toast для ошибок формы.** Используйте `<FormAlert>` встроенно (сообщение передаётся через children).
- **Передача объекта `error` в `<FormAlert>`.** У него нет пропа `error` — передавайте строку сообщения в children.
- **Ожидание, что `SchemaProvider` будет валидировать или рендерить поля.** Он лишь предоставляет локализованные сообщения; валидацию по-прежнему выполняет `zodResolver`.
- **Собственная HTML5-валидация поверх zod.** Выбирайте zod; HTML5-атрибуты из схемы предназначены только для удобства ввода.
- **Повторная асинхронная валидация на каждое нажатие клавиши.** Используйте debounce или переходите на `onBlur`.
- **Хранение состояния формы в глобальном сторе.** Используйте react-hook-form для состояния формы; поднимайте наверх только итоговые отправленные значения.

## См. также {#see-also}

- [Каталог компонентов / Field](./components.md#field) — API `Field`
- [Каталог хуков](./hooks-catalog.md) — `usePasswordVisibility`, `useFocusTrap` и др.
- [Блоки / AuthBlock](./blocks.md#authblock) — готовый сценарий входа
- [Документация zod](https://zod.dev/) — написание схем
- [react-hook-form](https://react-hook-form.com/) — управление состоянием форм
