---
sidebar_position: 5
id: "uk/frontend/prism/forms"
slug: "/uk/docs/frontend/prism/forms"
title: "Форми"
description: "Форми з підтримкою схем на базі react-hook-form + zod + Prism Field."
locale: "uk"
canonicalId: "frontend/prism/forms"
canonicalSha256: "3e8bbad2dce88ade"
---

# Форми {#forms}

Рівень форм у Prism побудований на **react-hook-form** + **zod**, доповнений простором імен `Field` із прив'язаними до RHF компонентами введення та необов'язковим i18n-провайдером (`SchemaProvider`) для локалізованих повідомлень валідації.

Виведення полів на основі схеми **відсутнє**. Ви описуєте схему zod, підключаєте її до `useForm` через `zodResolver` і розміщуєте компоненти `Field.*`, адресовані за `name`. Валідація виконується через резолвер; кожен `Field` зчитує власну помилку зі стану react-hook-form і відображає її вбудовано.

## Складові {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="uk" />

1. **Схема zod** — єдине джерело істини для структури та валідації, підключене через `zodResolver`.
2. **react-hook-form** — `useForm` + `FormProvider` керують станом форми. Компоненти `Field.*` усередині викликають `useFormContext()`, тому їх потрібно рендерити всередині `<FormProvider>`.
3. **Компоненти `Field.*`** — прив'язані до RHF елементи введення з простору імен `Field`, адресовані за `name`.

`Field` експортується з кореня пакета та з підшляху `components`. `zodResolver` походить із `@hookform/resolvers/zod` — це залежність Prism, але вона **не** реекспортується, тому імпортуйте її напряму (такий самий імпорт використовують власні блоки Prism):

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
`<FormAlert>` не приймає проп `error`. Повідомленням є його `children`. Помилки react-hook-form є об'єктами `FieldError`, тому передавайте `errors.root.message` (рядок), а не сам об'єкт помилки. Див. [Відображення помилок](#error-display) нижче.
:::

## Локалізовані повідомлення валідації (опційно) {#localized-validation-messages-optional}

`SchemaProvider` **не** приймає проп `schema` і **не** керує рендерингом полів. Він надає контекст i18n — функцію перекладу `t`, `locale` та необов'язкові перевизначення `messages` — який створює набір попередньо перекладених конструкторів схем zod. Отримуйте їх через `useSchema()`, що повертає `{ t, locale, schema }`, і складайте схему вашої форми з допоміжних функцій `schema.*`, щоб помилки валідації поверталися локалізованими.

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

Хелпер `schema` надає такі конструктори, як `email()`, `phone()`, `date()` / `dateOptional()`, `boolean()` / `booleanOptional()`, `editor()`, `file()` / `fileOptional()` / `files()`, `url()` / `urlOptional()`, `password()`, `required()`, `sliderRange()`, `nullableInput()` та `confirm()` — кожен із них приймає перевизначення повідомлень на рівні окремого виклику. Без бібліотеки i18n ви все одно можете отримати стандартні повідомлення англійською за допомогою автономної фабрики:

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` — це варіант без викидання винятків: він повертає `null` поза провайдером, що зручно для компонентів, які можуть рендеритися в обох режимах.

## Типи полів {#field-types}

Кожен елемент керування є членом простору імен `Field`. Кожне поле приймає `name` (шлях RHF), зчитує свою помилку з react-hook-form і відображає повідомлення про помилку вбудовано під елементом керування. Більшість із них передають додаткові пропи базовому компоненту MUI; текстові поля також приймають необов'язковий проп `rules` (`RegisterOptions` з react-hook-form) для вбудованої валідації.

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
| `Field.Text` | текстове поле | MUI `TextField`; `type`, `multiline`, `rows` передаються напряму |
| `Field.Number` | числове поле | `min`/`max`/`decimals`/`allowNegative`; зберігає `number` |
| `Field.Select` | випадний список | `options: { value, label, disabled? }[]` + `placeholder` |
| `Field.Checkbox` | прапорець | `label`, `helperText`, `indeterminate` |
| `Field.Switch` | перемикач | `label`, `labelPlacement` |
| `Field.Radio` | група радіокнопок | `options: { value, label, disabled? }[]`, `row` |
| `Field.Autocomplete` | вибір із пошуком | `options`, `loading`, `noOptionsText`, а також `disablePortal` та `slotProps` (наприклад, `slotProps={{ popper: { container: () => paperRef.current } }}`, щоб утримувати спливні списки всередині дерев доступності модальних діалогів; також можна імпортувати напряму як `FieldAutocomplete` з `@omnitron-dev/prism/components`) |
| `Field.MultiSelect` | множинний вибір із чипами | `options`, `maxSelections`, `limitTags` |
| `Field.Rating` | оцінка зірочками | `showValue` |
| `Field.Slider` | повзунок діапазону | `showValue`, `unit`, `formatValue` |
| `Field.DatePicker` | вибір дати (MUI X) | зберігає ISO-рядок; `minDate`/`maxDate`/`disablePast` (`PrismDatePicker`/`PrismTimePicker`/`PrismDateTimePicker` очікують завершення виходу мобільного діалогу перед відновленням фокусу, ігнорують запізнілі зміни вигляду при закритті та запобігають застарілим вердиктам `onValidityChange`) |
| `Field.TimePicker` | вибір часу (MUI X) | |
| `Field.DateTimePicker` | комбінований вибір дати й часу (MUI X) | |
| `Field.MultiCheckbox` | група прапорців | |
| `Field.MultiSwitch` | група перемикачів | |
| `Field.Code` | введення OTP / PIN | `length`, `type` |
| `Field.Upload` | завантаження через dropzone | `multiple`, `thumbnail`; значення — `File`/`File[]`/URL; керує одним object URL для кожного активного `File` (відкликаючи його при заміні/видаленні/демонтуванні) та відкидає застарілі асинхронні перетягування після змін форми/поля/значення/стану `disabled`. Імпортуйте `FieldUpload`, `FieldUploadBox` та `FieldUploadAvatar` з `@omnitron-dev/prism/components/field/upload`, щоб не включати бандли вибору дати/часу та редактора. |
| `Field.UploadBox` | компактне поле завантаження | Має той самий життєвий цикл object URL та захист від застарілих перетягувань |
| `Field.UploadAvatar` | кругле завантаження аватара | Має той самий життєвий цикл object URL та захист від застарілих перетягувань |
| `Field.Phone` | міжнародний телефон | `defaultCountry`, `preferredCountries` |
| `Field.CountrySelect` | вибір країни | |
| `Field.Editor` | форматований текстовий редактор | резервний textarea або кастомний |
| `Field.CustomEditor` | headless-редактор | render-prop |

Для вузьких заголовків задавайте полю обмежену ширину та доступну мітку. Починаючи з Prism 0.4.13, тема обрізає довге вибране значення перед стрілкою (chevron) в обох напрямках читання. Водночас меню відображає повний варіант. Тримайте іконки або чипи для кастомного значення всередині окремого дочірнього елемента, щоб тригер зберігав свою рядкову розмітку.

(Select / Radio / MultiSelect / Autocomplete приймають масив `options`; вони **не** приймають дочірні елементи `<MenuItem>`.)

Для елементів введення без обгортки `Field.*` перейдіть до `<Controller>` (або `useController`) і підключіть поле вручну:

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
- **`onSubmit`** — короткі форми, мінімум перешкод для UX
- **`onTouched`** — найкраще підходить для більшості завдань; користувачі бачать помилки лише після взаємодії з полем
- **`onChange`** — лише для індикатора надійності пароля або сценаріїв живого попереднього перегляду

## Відображення помилок {#error-display}

<PrismExample example="alert" hydrate="visible" locale="uk" />

### Вбудовані для кожного поля {#inline-per-field}

Кожен компонент `Field.*` автоматично відображає повідомлення про помилку під полем введення, коли встановлено `form.formState.errors[name]` — він зчитує `fieldState.error` із внутрішнього `<Controller>` і передає повідомлення в `helperText` елемента керування MUI (разом із підключеними `error`, `aria-invalid` та `aria-describedby`). Додаткова розмітка не потрібна.

### На рівні форми {#form-level}

Для кореневих помилок (відхилення з боку сервера, порушення бізнес-правил) використовуйте `<FormAlert>`. Це канонічна вбудована поверхня платформи для помилок рівня форми (згідно з політикою Error-UX: збої форми — вбудовано через `FormAlert`, фонові події — через toast). Повідомлення передається як **children**:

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

Пропи `<FormAlert>` (`packages/prism/src/components/alert/alert.tsx`):

| Проп | Тип | За замовчуванням | Примітки |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | Тіло сповіщення — сюди передається повідомлення про помилку |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | Необов'язковий заголовок над повідомленням |
| `onClose` | `() => void` | — | Відображає кнопку закриття (×); має очищати помилку |
| `autoScroll` | `boolean` | `true` | Прокручує сповіщення в область видимості при монтуванні |
| `sx` | `SxProps` | — | Перевизначення стилів |

Він встановлює `role="alert"` + `aria-live="assertive"`, завдяки чому екранні диктори негайно озвучують повідомлення, і автоматично прокручується в область видимості, щоб помилка поза межами екрана не залишилася непоміченою.

**Вбудовані помилки форми, а не toast-сповіщення** — toast-сповіщення зникають; користувачеві потрібно бачити помилку, поки він виправляє поле.

### Об'єднання серверної валідації {#server-validation-merging}

По HTTP `HttpClient` відхиляє запит зі звичайним `Error`, що відповідає інтерфейсу `HttpRefusalError` (`{ status?, code?, details? }`), тоді як `WebSocketClient` / `HttpRemotePeer` відновлюють `TitanError` (обидва надають проблеми полів у `details.errors` — масиві елементів `{ path, message, code }`). Використовуйте `errorStatus(e)` із `@omnitron-dev/netron-browser/middleware`, щоб обробник працював як на HTTP-, так і на WebSocket-транспортах:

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

Серверні помилки окремих полів потрапляють у відповідні `Field.*` точно так само, як і клієнтські помилки — жодного окремого UI-шляху не потрібно; поле відображає їх вбудовано.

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
| `isDirty` | Принаймні одне поле змінено відносно початкових значень |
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

Схема має приймати умовну структуру. Чистий спосіб — `z.discriminatedUnion`:

```typescript
const Schema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('admin'), adminScope: z.string() }),
  z.object({ role: z.literal('user') }),
]);
```

### Масиви полів {#field-arrays}

Компоненти `Field.*` адресують елементи масиву за індексним шляхом (`items.0.label`, `items.1.label`, …), тому вони безпосередньо поєднуються з `useFieldArray` із react-hook-form:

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

`form.trigger(name)` валідує підмножину полів, дозволяючи контролювати перехід «Далі» без повного надсилання форми. (Компоненти кроків зчитують стан через `useFormContext()`, тому їм не потрібен проп `form`.)

## Патерни {#patterns}

### Перемикач видимості пароля {#password-visibility-toggle}

`usePasswordVisibility()` повертає `{ visible, toggle, show, hide, type }` — лише стан і обробники, **без** відрендереної кнопки. Передайте власну `IconButton` у `endAdornment` поля та керуйте `type` поля введення через хук:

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

Для перевірок на кшталт «чи зайнята ця електронна пошта?»:

```typescript
const Schema = z.object({
  email: z.string().email()
    .refine(async (email) => !(await isEmailTaken(email)), {
      message: 'Email already taken',
    }),
});
```

Використовуйте `mode: 'onBlur'` — перевірка при кожному натисканні клавіші перевантажуватиме сервер.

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
- Має програмний `<label>` (через `TextField` / `FormControlLabel` з MUI).
- Встановлює `aria-invalid` у стані помилки.
- Встановлює `aria-describedby`, пов'язаний із підказкою або повідомленням про помилку.
- Встановлює `aria-required`, коли передано `required`.
- Підтримує навігацію з клавіатури нативно.

Для кастомних елементів керування, підключених через `<Controller>`, дотримуйтеся того самого контракту — передавайте пропи `error` + `helperText`, які відображаються на відповідні атрибути ARIA.

## Антипатерни {#anti-patterns}

- **Змішування керованих і некерованих полів.** Оберіть один підхід (`Field.*` керується через react-hook-form) і дотримуйтеся його.
- **`mode: 'onChange'` для всього.** Дратує користувачів — вони бачать помилки ще до того, як завершать введення. Використовуйте `onTouched` або `onSubmit`.
- **Toast для помилок форми.** Використовуйте `<FormAlert>` вбудовано (повідомлення через `children`).
- **Передавання об'єкта `error` у `<FormAlert>`.** У нього немає пропа `error` — передавайте рядок повідомлення як `children`.
- **Очікування, що `SchemaProvider` валідуватиме або рендеритиме поля.** Він лише надає локалізовані повідомлення; валідацію все ще виконує `zodResolver`.
- **Власна HTML5-валідація поверх zod.** Оберіть zod; HTML5-атрибути зі схеми потрібні лише для ергономіки.
- **Повторна асинхронна валідація при кожному натисканні клавіші.** Використовуйте debounce або перейдіть на `onBlur`.
- **Зберігання стану форми в глобальному сховищі.** Використовуйте react-hook-form для стану форми; піднімайте вгору лише фінальні надіслані значення.

## Див. також {#see-also}

- [Каталог компонентів / Field](./components.md#field) — API компонента `Field`
- [Каталог хуків](./hooks-catalog.md) — `usePasswordVisibility`, `useFocusTrap` тощо
- [Блоки / AuthBlock](./blocks.md#authblock) — готовий сценарій входу
- [Документація zod](https://zod.dev/) — створення схем
- [react-hook-form](https://react-hook-form.com/) — керування станом форми
