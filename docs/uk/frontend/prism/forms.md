---
sidebar_position: 5
id: "uk/frontend/prism/forms"
slug: "/uk/docs/frontend/prism/forms"
title: "Форми"
description: "Форми з підтримкою схем на базі react-hook-form + zod + Prism Field."
locale: "uk"
canonicalId: "frontend/prism/forms"
canonicalSha256: "cade63abbb86f263"
---

# Форми {#forms}

Рівень форм у Prism побудований на **react-hook-form** + **zod**, доповнений простором імен `Field` із компонентами вводу, прив’язаними до RHF, та опціональним i18n-провайдером (`SchemaProvider`) для локалізованих повідомлень валідації.

Виведення полів зі схеми **відсутнє**. Ви описуєте zod-схему, підключаєте її до `useForm` через `zodResolver` і розміщуєте компоненти `Field.*`, звертаючись до них за `name`. Валідація виконується через резолвер; кожен `Field` зчитує власну помилку зі стану react-hook-form і рендерить її вбудовано (inline).

## Складові частини {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="uk" />

1. **zod-схема** — єдине джерело істини для структури та валідації, підключене через `zodResolver`.
2. **react-hook-form** — `useForm` + `FormProvider` керують станом форми. Компоненти `Field.*` викликають `useFormContext()` усередині, тому їх потрібно рендерити всередині `<FormProvider>`.
3. **Компоненти `Field.*`** — елементи вводу, прив’язані до RHF, із простору імен `Field`, до яких звертаються за `name`.

`Field` експортується з кореня пакета та з підшляху `components`. `zodResolver` походить із `@hookform/resolvers/zod` — це залежність Prism, але вона **не** реекспортується, тому імпортуйте її напряму (саме такий імпорт використовують власні блоки Prism):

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

:::note{title="FormAlert приймає повідомлення як children"}
`<FormAlert>` не приймає проп `error`. Повідомлення передається як його `children`. Помилки react-hook-form є об’єктами `FieldError`, тому передавайте `errors.root.message` (рядок), а не сам об’єкт помилки. Дивіться [Відображення помилок](#error-display) нижче.
:::

## Локалізовані повідомлення валідації (опціонально) {#localized-validation-messages-optional}

`SchemaProvider` **не** приймає проп `schema` і **не** керує рендерингом полів. Він надає контекст інтернаціоналізації (i18n) — функцію перекладу `t`, `locale` та опціональні перевизначення `messages`, — який створює набір попередньо перекладених конструкторів zod-схем. Отримуйте їх за допомогою `useSchema()`, що повертає `{ t, locale, schema }`, і формуйте схему форми з допоміжних функцій `schema.*`, щоб помилки валідації поверталися локалізованими.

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

Помічник `schema` надає такі конструктори, як `email()`, `phone()`, `date()` / `dateOptional()`, `boolean()` / `booleanOptional()`, `editor()`, `file()` / `fileOptional()` / `files()`, `url()` / `urlOptional()`, `password()`, `required()`, `sliderRange()`, `nullableInput()` та `confirm()` — кожен із яких приймає перевизначення повідомлень для окремого виклику. Без бібліотеки i18n ви все одно можете отримати стандартні англійські повідомлення через автономну фабрику:

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` — це варіант, який не викидає виняток: за межами провайдера він повертає `null` і призначений для компонентів, які можуть рендеритися в обох режимах.

## Типи полів {#field-types}

Кожен елемент керування є членом простору імен `Field`. Кожне поле приймає `name` (шлях RHF), зчитує свою помилку з react-hook-form і рендерить повідомлення про помилку безпосередньо під елементом керування. Більшість полів передають додаткові пропи до базового компонента MUI; текстоподібні поля також приймають опціональний проп `rules` (`RegisterOptions` із react-hook-form) для вбудованої валідації.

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

Повний простір імен (`packages/prism/src/components/field/index.ts`):

| Елемент | Компонент | Примітки |
| ------ | --------- | ----- |
| `Field.Text` | текстове поле | MUI `TextField`; `type`, `multiline`, `rows` передаються наскрізно |
| `Field.Number` | числовий ввід | `min`/`max`/`decimals`/`allowNegative`; зберігає `number` |
| `Field.Select` | випадаючий список | `options: { value, label, disabled? }[]` + `placeholder`; використовує обгортку `TextField` із Prism, що скидає фокус, і об’єднує як об’єктну, так і функціональну форми `slotProps.formHelperText` / `slotProps.select` |
| `Field.Checkbox` | прапорець | `label`, `helperText`, `indeterminate` |
| `Field.Switch` | перемикач | `label`, `labelPlacement` |
| `Field.Radio` | група перемикачів | `options: { value, label, disabled? }[]`, `row` |
| `Field.Autocomplete` | вибір із пошуком | `options`, `loading`, `noOptionsText`, а також `disablePortal` і `slotProps` (наприклад, `slotProps={{ popper: { container: () => paperRef.current } }}`, щоб утримувати спливні списки всередині дерев доступності модальних діалогів; також доступний для прямого імпорту як `FieldAutocomplete` із `@omnitron-dev/prism/components`) |
| `Field.MultiSelect` | множинний вибір із чипами | `options`, `maxSelections`, `limitTags` |
| `Field.Rating` | оцінка зірками | `showValue` |
| `Field.Slider` | повзунок діапазону | `showValue`, `unit`, `formatValue` |
| `Field.DatePicker` | вибір дати (MUI X) | зберігає рядок ISO; `minDate`/`maxDate`/`disablePast` (`PrismDatePicker`/`PrismTimePicker`/`PrismDateTimePicker` чекають завершення закриття мобільного діалогу перед відновленням фокуса, ігнорують запізнілі зміни вигляду при закритті та запобігають застарілим вердиктам `onValidityChange`) |
| `Field.TimePicker` | вибір часу (MUI X) | |
| `Field.DateTimePicker` | комбінована дата й час (MUI X) | |
| `Field.MultiCheckbox` | група прапорців | |
| `Field.MultiSwitch` | група перемикачів | |
| `Field.Code` | ввід OTP / PIN | `length`, `type` |
| `Field.Upload` | завантаження перетягуванням (dropzone) | `multiple`, `thumbnail`; значенням є `File`/`File[]`/URL; керує одним object URL для кожного активного `File` (відкликаючи його при заміні/видаленні/демонтуванні), відкидає застарілі/очікувані асинхронні скидання файлів під час `form.reset()` або зміни стану, очищає застарілі вибори нативного `<input type="file">` при `reset()`, видаленні файлу або відповідних відхилених скиданнях (щоб той самий шлях до файлу можна було вибрати повторно з клавіатури чи вказівника без впливу на збережені файли) і рендерить **Remove all** з `type="button"`, щоб кнопка ніколи не надсилала охоплюючу `<form>`. Імпортуйте `FieldUpload`, `FieldUploadBox` і `FieldUploadAvatar` з `@omnitron-dev/prism/components/field/upload`, щоб виключити бандли засобів вибору дати/часу та редактора. |
| `Field.UploadBox` | компактний блок завантаження | Використовує той самий життєвий цикл object URL, захист від застарілих скидань і очищення нативного input при `reset()`/видаленні/відхиленні |
| `Field.UploadAvatar` | кругле завантаження аватара | Використовує той самий життєвий цикл object URL, захист від застарілих скидань і очищення нативного input при `reset()`/видаленні/відхиленні |
| `Field.Phone` | міжнародний телефон | `defaultCountry`, `preferredCountries` |
| `Field.CountrySelect` | вибір країни | |
| `Field.Editor` | текстовий редактор із форматуванням | резервний варіант textarea або власний |
| `Field.CustomEditor` | headless-редактор | render-prop |

Для вузьких заголовків задайте полю обмежену ширину та доступну мітку (accessible label). Починаючи з Prism 0.4.13, тема обрізає довге вибране значення перед шевроном в обох напрямках читання. Меню при цьому й надалі показує повний варіант. Розміщуйте іконки або чипи для власного значення всередині окремого дочірнього елемента, щоб тригер зберігав рядкову розмітку.

(Select / Radio / MultiSelect / Autocomplete приймають масив `options`; вони **не** приймають дочірні елементи `<MenuItem>`.)

Для елементів вводу без обгортки `Field.*` перейдіть на `<Controller>` (або `useController`) і підключіть поле вручну:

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

## Режими валідації {#validation-modes}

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

Рекомендації:
- **`onSubmit`** — короткі форми, мінімальне навантаження на UX
- **`onTouched`** — найкраще підходить для більшості загальних сценаріїв; користувачі бачать помилки лише після взаємодії з полем
- **`onChange`** — лише для індикаторів надійності пароля або сценаріїв попереднього перегляду в реальному часі

## Відображення помилок {#error-display}

<PrismExample example="alert" hydrate="visible" locale="uk" />

### Вбудоване для кожного поля {#inline-per-field}

Кожен компонент `Field.*` автоматично відображає повідомлення про помилку під полем вводу, коли встановлено `form.formState.errors[name]` — він зчитує `fieldState.error` із внутрішнього `<Controller>` і передає повідомлення в `helperText` елемента керування MUI (разом із підключеними `error`, `aria-invalid` та `aria-describedby`). Додаткова розмітка не потрібна.

### На рівні форми {#form-level}

Для кореневих помилок (серверні відмови, порушення бізнес-правил) використовуйте `<FormAlert>`. Це канонічна вбудована поверхня платформи для помилок рівня форми (згідно з політикою Error-UX: помилки форми відображаються вбудовано через `FormAlert`, фонові події — через toast-сповіщення). Повідомлення передається як **children**:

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

Пропи `<FormAlert>` (`packages/prism/src/components/alert/alert.tsx`):

| Проп | Тип | За замовчуванням | Примітки |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | Тіло сповіщення — сюди передається повідомлення про помилку |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | Опціональний заголовок над повідомленням |
| `onClose` | `() => void` | — | Рендерить кнопку закриття (×); має очищати помилку |
| `autoScroll` | `boolean` | `true` | Прокручує сповіщення у видиму область при монтуванні (враховує `prefers-reduced-motion: reduce`, використовуючи `'instant'` замість `'smooth'`) |
| `sx` | `SxProps` | — | Перевизначення стилів |

Компонент встановлює `role="alert"` + `aria-live="assertive"`, щоб скринрідери негайно оголошували повідомлення, і автоматично прокручується у видиму область, щоб помилка нижче межі екрана не залишилася непоміченою.

**Вбудовані помилки форми, а не toast-сповіщення** — toast-сповіщення зникають; користувачеві потрібно бачити помилку, доки він виправляє поле.

### Об’єднання серверної валідації {#server-validation-merging}

По HTTP `HttpClient` відхиляє запит зі звичайним `Error`, що відповідає інтерфейсу `HttpRefusalError` (`{ status?, code?, details? }`), тоді як `WebSocketClient` / `HttpRemotePeer` відтворюють `TitanError` (обидва надають проблеми полів у `details.errors` — масиві елементів `{ path, message, code }`). Використовуйте `errorStatus(e)` із `@omnitron-dev/netron-browser/middleware`, щоб обробник працював на обох транспортах — HTTP і WebSocket:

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

Серверні помилки окремих полів потрапляють у відповідний `Field.*` так само, як і клієнтські помилки — жодного окремого шляху UI; поле рендерить їх вбудовано.

## Стан надсилання {#submit-state}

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

| Стан | Значення |
| ----- | ------- |
| `isSubmitting` | Надсилання триває |
| `isValid` | Поточні значення проходять схему |
| `isDirty` | Принаймні одне поле змінено порівняно зі значеннями за замовчуванням |
| `isSubmitted` | Форму було надіслано щонайменше один раз |
| `isSubmitSuccessful` | Останнє надсилання не викинуло виняток |
| `submitCount` | Загальна кількість надсилань |

## Динамічні форми {#dynamic-forms}

### Умовні поля {#conditional-fields}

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

Схема має приймати умовну структуру. `z.discriminatedUnion` — чистий спосіб це описати:

```typescript
const Schema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('admin'), adminScope: z.string() }),
  z.object({ role: z.literal('user') }),
]);
```

### Масиви полів {#field-arrays}

Компоненти `Field.*` звертаються до елементів масиву за індексним шляхом (`items.0.label`, `items.1.label`, …), тому вони напряму поєднуються з `useFieldArray` із react-hook-form:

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

Схема для масиву:

```typescript
items: z.array(z.object({
  label: z.string().min(1),
  value: z.string().min(1),
})).min(1, 'At least one item required').max(10),
```

## Багатокрокові майстри {#multi-step-wizards}

<PrismExample example="stepper" hydrate="visible" locale="uk" />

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

`form.trigger(name)` валідує підмножину полів — дозволяючи перевіряти перехід «Далі» без виконання повного надсилання. (Компоненти кроків зчитують стан через `useFormContext()`, тому їм не потрібен проп `form`.)

## Патерни {#patterns}

### Перемикач видимості пароля {#password-visibility-toggle}

`usePasswordVisibility()` повертає `{ visible, toggle, show, hide, type }` — лише стан і обробники, **без** відрендереної кнопки. Передайте власну `IconButton` у `endAdornment` поля та керуйте `type` поля вводу за допомогою хука:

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

### Асинхронна валідація поля {#async-field-validation}

Для перевірок на кшталт «чи зайнятий цей email?»:

```typescript
const Schema = z.object({
  email: z.string().email()
    .refine(async (email) => !(await isEmailTaken(email)), {
      message: 'Email already taken',
    }),
});
```

Використовуйте `mode: 'onBlur'` — перевірка на кожне натискання клавіші створювала б надмірне навантаження на сервер.

### Оптимістичне надсилання {#optimistic-submit}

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

## Доступність {#accessibility}

Кожен `Field.*`:
- Має програмний `<label>` (через `TextField` / `FormControlLabel` із MUI).
- Встановлює `aria-invalid`, коли перебуває у стані помилки.
- Встановлює `aria-describedby` із посиланням на допоміжне повідомлення або повідомлення про помилку.
- Встановлює `aria-required`, коли передано `required`.
- Підтримує навігацію з клавіатури нативно.

Для власних елементів керування, підключених через `<Controller>`, дотримуйтеся того самого контракту — передавайте пропи `error` + `helperText`, які відображаються на відповідні ARIA-атрибути.

## Антипатерни {#anti-patterns}

- **Змішування контрольованих і неконтрольованих полів.** Оберіть один підхід (`Field.*`
  контролюється через react-hook-form) і дотримуйтеся його.
- **`mode: 'onChange'` для всього.** Дратівливий UX; користувачі бачать помилки
  ще до завершення введення. Використовуйте `onTouched` або `onSubmit`.
- **Toast-сповіщення для помилок форм.** Використовуйте `<FormAlert>` безпосередньо у формі (повідомлення передається через
  children).
- **Передавання об'єкта `error` у `<FormAlert>`.** У нього немає пропса `error`
  — передавайте рядок повідомлення як children.
- **Очікування, що `SchemaProvider` валідуватиме або рендеритиме поля.** Він лише
  надає локалізовані повідомлення; валідацію досі виконує `zodResolver`.
- **Власна HTML5-валідація поверх zod.** Оберіть zod; HTML5-атрибути
  зі схеми призначені лише для ергономіки.
- **Асинхронна повторна валідація при кожному натисканні клавіші.** Застосовуйте дебаунс або перенесіть її на
  `onBlur`.
- **Зберігання стану форми в глобальному сховищі.** Використовуйте react-hook-form для стану
  форми; піднімайте нагору лише остаточні надіслані значення.

## Дивіться також {#see-also}

- [Каталог компонентів / Field](./components.md#field) — API компонента `Field`
- [Каталог хуків](./hooks-catalog.md) — `usePasswordVisibility`,
  `useFocusTrap` тощо
- [Блоки / AuthBlock](./blocks.md#authblock) — готовий сценарій входу
- [Документація zod](https://zod.dev/) — створення схем
- [react-hook-form](https://react-hook-form.com/) — керування станом форм
