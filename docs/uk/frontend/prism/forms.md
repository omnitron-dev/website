---
sidebar_position: 5
id: "uk/frontend/prism/forms"
slug: "/uk/docs/frontend/prism/forms"
title: "Форми"
description: "Форми з урахуванням схем на базі react-hook-form + zod + Prism Field."
locale: "uk"
canonicalId: "frontend/prism/forms"
canonicalSha256: "60ed7f4dcd7488ee"
---

# Форми {#forms}

Шар форм у Prism базується на **react-hook-form** + **zod**, а також надає простір імен `Field` із компонентами вводу, прив’язаними до RHF, і необов’язковий i18n-провайдер (`SchemaProvider`) для локалізованих повідомлень валідації.

Автоматичного виведення полів зі схеми **немає**. Ви пишете схему zod, під’єднуєте її до `useForm` через `zodResolver` і розміщуєте компоненти `Field.*`, адресуючи їх за `name`. Валідація виконується через resolver; кожен компонент `Field` зчитує власну помилку зі стану react-hook-form і відображає її вбудовано.

## Складові {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="uk" />

1. **Схема zod** — єдине джерело правди для структури та валідації, під’єднане через `zodResolver`.
2. **react-hook-form** — `useForm` + `FormProvider` керують станом форми. Компоненти `Field.*` усередині викликають `useFormContext()`, тому вони мають рендеритися всередині `<FormProvider>`.
3. **Компоненти `Field.*`** — елементи вводу з простору імен `Field`, прив’язані до RHF та адресовані за `name`.

`Field` експортується з кореня пакета та з підшляху `components`. `zodResolver` походить із `@hookform/resolvers/zod` — це залежність Prism, але вона **не** реекспортується, тому імпортуйте її напряму (цей самий імпорт використовують і власні блоки Prism):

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
`<FormAlert>` не приймає пропс `error`. Повідомлення передається через його `children`. Помилки react-hook-form є об’єктами `FieldError`, тому передавайте `errors.root.message` (рядок), а не сам об’єкт помилки. Див. розділ [Відображення помилок](#error-display) нижче.
:::

## Локалізовані повідомлення валідації (необов’язково) {#localized-validation-messages-optional}

`SchemaProvider` **не** приймає пропс `schema` і **не** керує рендерингом полів. Він надає i18n-контекст — функцію перекладу `t`, `locale` та необов’язкові перевизначення `messages`, — який формує набір попередньо перекладених конструкторів схем zod. Отримуйте їх за допомогою `useSchema()`, що повертає `{ t, locale, schema }`, і складайте схему вашої форми з допоміжних функцій `schema.*`, щоб помилки валідації одразу виводилися локалізованими.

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

Допоміжний об’єкт `schema` надає такі конструктори, як `email()`, `phone()`, `date()` / `dateOptional()`, `boolean()` / `booleanOptional()`, `editor()`, `file()` / `fileOptional()` / `files()`, `url()` / `urlOptional()`, `password()`, `required()`, `sliderRange()`, `nullableInput()` і `confirm()` — кожен із них приймає перевизначення повідомлень для конкретного виклику. Без бібліотеки i18n ви все одно можете отримати стандартні англійські повідомлення через автономну фабрику:

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` — це варіант, що не викидає винятків: він повертає `null` поза межами провайдера для компонентів, які можуть рендеритися в обох випадках.

## Типи полів {#field-types}

Кожен елемент керування є членом простору імен `Field`. Кожне поле приймає `name` (шлях RHF), зчитує свою помилку з react-hook-form і відображає повідомлення про помилку вбудовано під полем. Більшість компонентів передають додаткові пропси безпосередньо до базового компонента MUI; текстоподібні поля також приймають необов’язковий пропс `rules` (react-hook-form `RegisterOptions`) для вбудованої валідації.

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
| ------- | --------- | -------- |
| `Field.Text` | текстове поле | MUI `TextField`; `type`, `multiline`, `rows` передаються наскрізно |
| `Field.Number` | числове поле | `min`/`max`/`decimals`/`allowNegative`; зберігає `number` |
| `Field.Select` | розкривний список | `options: { value, label, disabled? }[]` + `placeholder` |
| `Field.Checkbox` | прапорець | `label`, `helperText`, `indeterminate` |
| `Field.Switch` | перемикач | `label`, `labelPlacement` |
| `Field.Radio` | група радіокнопок | `options: { value, label, disabled? }[]`, `row` |
| `Field.Autocomplete` | список із пошуком | `options`, `loading`, `noOptionsText`, а також `disablePortal` і `slotProps` (наприклад, `slotProps={{ popper: { container: () => paperRef.current } }}`, щоб спливні списки залишалися всередині дерев доступності модальних діалогів; також можна імпортувати напряму як `FieldAutocomplete` з `@omnitron-dev/prism/components`) |
| `Field.MultiSelect` | множинний вибір із чипами | `options`, `maxSelections`, `limitTags` |
| `Field.Rating` | зірковий рейтинг | `showValue` |
| `Field.Slider` | повзунок діапазону | `showValue`, `unit`, `formatValue` |
| `Field.DatePicker` | вибір дати (MUI X) | зберігає рядок ISO; `minDate`/`maxDate`/`disablePast` (`PrismDatePicker`/`PrismTimePicker`/`PrismDateTimePicker` очікують завершення виходу мобільного діалогу перед відновленням фокуса, ігнорують пізні зміни вигляду під час закриття та запобігають застарілим вердиктам `onValidityChange`) |
| `Field.TimePicker` | вибір часу (MUI X) | |
| `Field.DateTimePicker` | комбінований вибір дати й часу (MUI X) | |
| `Field.MultiCheckbox` | група прапорців | |
| `Field.MultiSwitch` | група перемикачів | |
| `Field.Code` | введення OTP / PIN | `length`, `type` |
| `Field.Upload` | завантаження перетягуванням | `multiple`, `thumbnail`; значення — `File`/`File[]`/URL; керує одним об’єктним URL на кожен активний `File` (відкликаючи його під час заміни, видалення чи розмонтування) та відкидає застарілі асинхронні перетягування після змін форми, поля, значення або `disabled`. Імпортуйте `FieldUpload`, `FieldUploadBox` і `FieldUploadAvatar` з `@omnitron-dev/prism/components/field/upload`, щоб не включати бандли вибору дати/часу та редактора. |
| `Field.UploadBox` | компактний блок завантаження | Використовує той самий життєвий цикл об’єктних URL і захист від застарілих перетягувань |
| `Field.UploadAvatar` | кругле завантаження аватара | Використовує той самий життєвий цикл об’єктних URL і захист від застарілих перетягувань |
| `Field.Phone` | міжнародний телефон | `defaultCountry`, `preferredCountries` |
| `Field.CountrySelect` | вибір країни | |
| `Field.Editor` | форматований текстовий редактор | резервний textarea або власний |
| `Field.CustomEditor` | headless-редактор | render-prop |

Для вузьких заголовків задайте полю обмежену ширину та доступну мітку.
Починаючи з Prism 0.4.13, тема обрізає довге вибране значення перед стрілкою в обох напрямках читання. Водночас меню показує повний варіант. Тримайте іконки або чипи для власного значення всередині окремого дочірнього елемента, щоб тригер зберігав свій рядковий макет.

(Select / Radio / MultiSelect / Autocomplete приймають масив `options`; вони **не** приймають дочірні елементи `<MenuItem>`.)

Для елементів вводу без обгортки `Field.*` перейдіть на `<Controller>` (або `useController`) і під’єднайте поле вручну:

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
- **`onSubmit`** — короткі форми, мінімум перешкод для користувача
- **`onTouched`** — універсальний варіант для більшості випадків; користувач бачить помилки лише після взаємодії з полем
- **`onChange`** — лише для індикатора надійності пароля або живого попереднього перегляду

## Відображення помилок {#error-display}

<PrismExample example="alert" hydrate="visible" locale="uk" />

### Вбудовано для кожного поля {#inline-per-field}

Кожен компонент `Field.*` автоматично відображає повідомлення про помилку під полем вводу, коли встановлено `form.formState.errors[name]` — він зчитує `fieldState.error` із внутрішнього `<Controller>` і передає повідомлення в `helperText` елемента MUI (із під’єднаними `error`, `aria-invalid` і `aria-describedby`). Додаткова розмітка не потрібна.

### На рівні форми {#form-level}

Для кореневих помилок (серверні відмови, порушення бізнес-правил) використовуйте `<FormAlert>`. Це канонічна вбудована поверхня платформи для помилок рівня форми (згідно з політикою Error-UX: збої форми показуються вбудовано через `FormAlert`, фонові події — через toast). Повідомлення передається як **children**:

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

Пропси `<FormAlert>` (`packages/prism/src/components/alert/alert.tsx`):

| Пропс | Тип | За замовчуванням | Примітки |
| ----- | --- | ---------------- | -------- |
| `children` | `ReactNode` | — | Тіло сповіщення — сюди передається повідомлення про помилку |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | Необов’язковий заголовок над повідомленням |
| `onClose` | `() => void` | — | Відображає кнопку закриття (×); має очищати помилку |
| `autoScroll` | `boolean` | `true` | Прокручує сповіщення в область видимості під час монтування |
| `sx` | `SxProps` | — | Перевизначення стилів |

Компонент встановлює `role="alert"` + `aria-live="assertive"`, щоб скринрідери негайно оголошували повідомлення, і автоматично прокручується в область видимості, щоб помилка за межами екрана не залишилася непоміченою.

**Вбудовані помилки форм замість toast-сповіщень** — toast зникають, а користувач має бачити помилку, доки виправляє поле.

### Об’єднання серверної валідації {#server-validation-merging}

Браузерні RPC-помилки надходять як `TitanError` / `NetronError` (із полями `code`, `httpStatus` та `details`, де серверні помилки валідації містять `details.validationErrors` — масив елементів `{ path, message, code }`):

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

Помилки сервера для окремих полів потрапляють у відповідні `Field.*` точно так само, як і клієнтські помилки — жодного окремого шляху UI; поле відображає їх вбудовано.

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
| ---- | -------- |
| `isSubmitting` | Надсилання триває |
| `isValid` | Поточні значення проходять схему |
| `isDirty` | Принаймні одне поле змінено порівняно зі значеннями за замовчуванням |
| `isSubmitted` | Форму надсилали принаймні один раз |
| `isSubmitSuccessful` | Останнє надсилання не викинуло помилку |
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

Схема має приймати умовну структуру. `z.discriminatedUnion` — це чистий спосіб її описати:

```typescript
const Schema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('admin'), adminScope: z.string() }),
  z.object({ role: z.literal('user') }),
]);
```

### Масиви полів {#field-arrays}

Компоненти `Field.*` адресують елементи масиву за шляхом з індексом (`items.0.label`, `items.1.label`, …), тому вони безпосередньо поєднуються з `useFieldArray` із react-hook-form:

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

`form.trigger(name)` валідує підмножину полів — це дає змогу контролювати перехід «Далі» без повного надсилання форми. (Компоненти кроків зчитують стан через `useFormContext()`, тому їм не потрібен пропс `form`.)

## Патерни {#patterns}

### Перемикач видимості пароля {#password-visibility-toggle}

`usePasswordVisibility()` повертає `{ visible, toggle, show, hide, type }` — лише стан і обробники, **без** відрендереної кнопки. Додайте власну `IconButton` в `endAdornment` поля та керуйте `type` поля вводу за допомогою хука:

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

Використовуйте `mode: 'onBlur'` — перевірка на кожне натискання клавіші перевантажуватиме сервер.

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

Кожен компонент `Field.*`:
- Має програмний `<label>` (через MUI `TextField` / `FormControlLabel`).
- Встановлює `aria-invalid`, коли перебуває у стані помилки.
- Встановлює `aria-describedby`, що посилається на підказку або повідомлення про помилку.
- Встановлює `aria-required`, коли передано `required`.
- Підтримує навігацію з клавіатури «з коробки».

Для власних елементів керування, під’єднаних через `<Controller>`, дотримуйтеся того самого контракту — передавайте пропси `error` + `helperText`, які відображаються на відповідні ARIA-атрибути.

## Антипатерни {#anti-patterns}

- **Змішування керованих і некерованих полів.** Оберіть один підхід (`Field.*` є керованими через react-hook-form) і дотримуйтеся його.
- **`mode: 'onChange'` для всього.** Дратівливий UX; користувачі бачать помилки ще до того, як завершать введення. Використовуйте `onTouched` або `onSubmit`.
- **Toast-сповіщення для помилок форми.** Використовуйте `<FormAlert>` вбудовано (повідомлення через `children`).
- **Передача об’єкта `error` у `<FormAlert>`.** У нього немає пропса `error` — передавайте рядок повідомлення як `children`.
- **Очікування, що `SchemaProvider` валідуватиме або рендеритиме поля.** Він лише надає локалізовані повідомлення; валідацію все одно виконує `zodResolver`.
- **Власна HTML5-валідація поверх zod.** Оберіть zod; HTML5-атрибути зі схеми потрібні лише для зручності.
- **Повторна асинхронна валідація на кожне натискання клавіші.** Застосовуйте debounce або перейдіть на `onBlur`.
- **Зберігання стану форми в глобальному сховищі.** Використовуйте react-hook-form для стану форми; піднімайте нагору лише остаточно надіслані значення.

## Див. також {#see-also}

- [Каталог компонентів / Field](./components.md#field) — API `Field`
- [Каталог хуків](./hooks-catalog.md) — `usePasswordVisibility`, `useFocusTrap` тощо
- [Блоки / AuthBlock](./blocks.md#authblock) — готовий сценарій входу
- [Документація zod](https://zod.dev/) — створення схем
- [react-hook-form](https://react-hook-form.com/) — керування станом форм
