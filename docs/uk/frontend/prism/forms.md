---
sidebar_position: 5
id: "uk/frontend/prism/forms"
slug: "/uk/docs/frontend/prism/forms"
title: "Форми"
description: "Форми з урахуванням схем на основі react-hook-form, zod і компонентів Prism Field."
locale: "uk"
canonicalId: "frontend/prism/forms"
canonicalSha256: "a8777054ba8720ce"
---

# Форми {#forms}

Рівень форм у Prism базується на **react-hook-form** + **zod**, а також містить простір імен `Field` із компонентами вводу, прив'язаними до RHF, і необов'язковий провайдер i18n (`SchemaProvider`) для локалізованих повідомлень про валідацію.

Автоматичного виведення полів зі схеми **немає**. Ви описуєте схему zod, підключаєте її до `useForm` через `zodResolver` і розміщуєте компоненти `Field.*`, звертаючись до них за `name`. Валідація виконується через resolver; кожен компонент `Field` зчитує власну помилку зі стану react-hook-form і відображає її вбудовано.

## Складові {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="uk" />

1. **Схема zod** — єдине джерело істини для структури та валідації, що підключається через `zodResolver`.
2. **react-hook-form** — `useForm` + `FormProvider` керують станом форми. Компоненти `Field.*` усередині викликають `useFormContext()`, тому їх потрібно рендерити всередині `<FormProvider>`.
3. **Компоненти `Field.*`** — елементи вводу з простору імен `Field`, прив'язані до RHF, до яких звертаються за `name`.

`Field` експортується з кореня пакета та з підшляху `components`. `zodResolver` походить із `@hookform/resolvers/zod` — це залежність Prism, яка **не** реекспортується, тому імпортуйте її напряму (такий самий імпорт використовують власні блоки Prism):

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
`<FormAlert>` не приймає проп `error`. Повідомлення передається як його `children`. Помилки react-hook-form — це об'єкти `FieldError`, тому передавайте `errors.root.message` (рядок), а не сам об'єкт помилки. Дивіться розділ [Відображення помилок](#error-display) нижче.
:::

## Локалізовані повідомлення валідації (необов'язково) {#localized-validation-messages-optional}

`SchemaProvider` **не** приймає проп `schema` і **не** керує рендерингом полів. Він надає контекст i18n — функцію перекладу `t`, `locale` та необов'язкові перевизначення `messages`, — що формує набір попередньо перекладених конструкторів схем zod. Отримуйте їх за допомогою `useSchema()`, який повертає `{ t, locale, schema }`, і складайте схему форми з допоміжних функцій `schema.*`, щоб помилки валідації виводилися локалізованими.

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

Допоміжний об'єкт `schema` надає такі конструктори, як `email()`, `phone()`, `date()` / `dateOptional()`, `boolean()` / `booleanOptional()`, `editor()`, `file()` / `fileOptional()` / `files()`, `url()` / `urlOptional()`, `password()`, `required()`, `sliderRange()`, `nullableInput()` та `confirm()` — кожен із них приймає перевизначення повідомлень для конкретного виклику. Без бібліотеки i18n ви все одно можете отримувати стандартні англомовні повідомлення через автономну фабрику:

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` — це варіант, що не викидає виняток: поза межами провайдера він повертає `null`, що зручно для компонентів, які можуть рендеритися в обох режимах.

## Типи полів {#field-types}

Кожен елемент керування є членом простору імен `Field`. Кожне поле приймає `name` (шлях RHF), зчитує свою помилку з react-hook-form і рендерить повідомлення про помилку вбудовано під елементом керування. Більшість із них передають додаткові пропи базовому компоненту MUI; текстові поля також приймають необов'язковий проп `rules` (`RegisterOptions` із react-hook-form) для вбудованої валідації.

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
| `Field.Text` | текстове поле вводу | MUI `TextField`; `type`, `multiline`, `rows` передаються далі |
| `Field.Number` | числове поле вводу | `min`/`max`/`decimals`/`allowNegative`; зберігає `number` |
| `Field.Select` | випадний список | `options: { value, label, disabled? }[]` + `placeholder` |
| `Field.Checkbox` | прапорець | `label`, `helperText`, `indeterminate` |
| `Field.Switch` | перемикач | `label`, `labelPlacement` |
| `Field.Radio` | група радіокнопок | `options: { value, label, disabled? }[]`, `row` |
| `Field.Autocomplete` | список із пошуком | `options`, `loading`, `noOptionsText` |
| `Field.MultiSelect` | множинний вибір із чипами | `options`, `maxSelections`, `limitTags` |
| `Field.Rating` | оцінка зірочками | `showValue` |
| `Field.Slider` | повзунок діапазону | `showValue`, `unit`, `formatValue` |
| `Field.DatePicker` | вибір дати (MUI X) | зберігає рядок ISO; `minDate`/`maxDate`/`disablePast` |
| `Field.TimePicker` | вибір часу (MUI X) | |
| `Field.DateTimePicker` | комбінований вибір дати й часу (MUI X) | |
| `Field.MultiCheckbox` | група прапорців | |
| `Field.MultiSwitch` | група перемикачів | |
| `Field.Code` | поле для OTP / PIN | `length`, `type` |
| `Field.Upload` | завантаження через dropzone | `multiple`, `thumbnail`; значення — `File`/`File[]`/URL |
| `Field.UploadBox` | компактне поле завантаження | |
| `Field.UploadAvatar` | кругле завантаження аватара | |
| `Field.Phone` | міжнародний номер телефону | `defaultCountry`, `preferredCountries` |
| `Field.CountrySelect` | вибір країни | |
| `Field.Editor` | візуальний редактор тексту | резервний варіант textarea або власний редактор |
| `Field.CustomEditor` | headless-редактор | render-prop |

Для вузьких заголовків задайте полю обмежену ширину та доступну мітку. Починаючи з Prism 0.4.13, тема обрізає довге вибране значення перед стрілкою в обох напрямках читання. Меню при цьому й надалі показує повний варіант. Розміщуйте іконки або чипи для власного значення всередині окремого дочірнього елемента, щоб тригер зберігав рядкову розмітку.

(Select / Radio / MultiSelect / Autocomplete приймають масив `options`; вони **не** приймають дочірні елементи `<MenuItem>`.)

Для полів вводу без обгортки `Field.*` перейдіть на `<Controller>` (або `useController`) і підключіть поле вручну:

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
- **`onSubmit`** — короткі форми, мінімум тертя в UX
- **`onTouched`** — найкращий варіант для більшості завдань; користувачі бачать помилки лише після взаємодії з полем
- **`onChange`** — лише для індикаторів надійності пароля або сценаріїв попереднього перегляду наживо

## Відображення помилок {#error-display}

<PrismExample example="alert" hydrate="visible" locale="uk" />

### Вбудовано для кожного поля {#inline-per-field}

Кожен компонент `Field.*` автоматично відображає повідомлення про помилку під полем вводу, коли встановлено `form.formState.errors[name]` — він зчитує `fieldState.error` із внутрішнього `<Controller>` і передає повідомлення в `helperText` елемента керування MUI (з підключеними `error`, `aria-invalid` та `aria-describedby`). Додаткова розмітка не потрібна.

### На рівні форми {#form-level}

Для кореневих помилок (відхилення з боку сервера, порушення бізнес-правил) використовуйте `<FormAlert>`. Це канонічна вбудована поверхня платформи для помилок рівня форми (згідно з політикою Error-UX: збої форми — вбудовано через `FormAlert`, фонові події — через toast). Повідомлення передається як **children**:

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

Пропи `<FormAlert>` (`packages/prism/src/components/alert/alert.tsx`):

| Проп | Тип | За замовчуванням | Примітки |
| ---- | --- | ---------------- | -------- |
| `children` | `ReactNode` | — | Тіло сповіщення — сюди передається повідомлення про помилку |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | Необов'язковий заголовок над повідомленням |
| `onClose` | `() => void` | — | Рендерить кнопку закриття (×); має очищати помилку |
| `autoScroll` | `boolean` | `true` | Прокручує сповіщення в область видимості під час монтування |
| `sx` | `SxProps` | — | Перевизначення стилів |

Він встановлює `role="alert"` + `aria-live="assertive"`, щоб скринрідери негайно оголошували повідомлення, і автоматично прокручується в область видимості, щоб помилка за межами екрана не залишилася непоміченою.

**Вбудовані помилки форми замість toast-сповіщень** — toast-сповіщення зникають, а користувачеві потрібно бачити помилку, поки він виправляє поле.

### Об'єднання серверної валідації {#server-validation-merging}

Помилки RPC у браузері надходять як `TitanError` / `NetronError` (із `code`, `httpStatus` і `details`, де серверні помилки валідації містять `details.validationErrors` — масив елементів `{ path, message, code }`):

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

Серверні помилки окремих полів потрапляють у відповідний компонент `Field.*` точно так само, як і клієнтські помилки — без окремого UI-шляху; поле відображає їх вбудовано.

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
| `isSubmitting` | Надсилання в процесі |
| `isValid` | Поточні значення проходять схему |
| `isDirty` | Щонайменше одне поле змінено відносно початкових значень |
| `isSubmitted` | Форму надсилали хоча б один раз |
| `isSubmitSuccessful` | Останнє надсилання завершилося без винятку |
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

Схема має приймати умовну структуру. Найчистіший спосіб — `z.discriminatedUnion`:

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

`form.trigger(name)` валідує підмножину полів, даючи змогу керувати переходом «Далі» без повного надсилання форми. (Компоненти кроків зчитують стан через `useFormContext()`, тому їм не потрібен проп `form`.)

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

Кожен компонент `Field.*`:
- Має програмно пов'язаний `<label>` (через `TextField` / `FormControlLabel` із MUI).
- Встановлює `aria-invalid` у стані помилки.
- Встановлює `aria-describedby` із посиланням на допоміжне повідомлення або повідомлення про помилку.
- Встановлює `aria-required`, якщо передано `required`.
- Підтримує навігацію з клавіатури з коробки.

Для власних елементів керування, підключених через `<Controller>`, дотримуйтеся того самого контракту — передавайте пропи `error` + `helperText`, які відображаються у відповідні ARIA-атрибути.

## Антипатерни {#anti-patterns}

- **Змішування керованих і некерованих полів.** Оберіть один підхід (`Field.*` є керованим через react-hook-form) і дотримуйтеся його.
- **`mode: 'onChange'` для всього.** Дратує в UX: користувачі бачать помилки ще до того, як завершили введення. Використовуйте `onTouched` або `onSubmit`.
- **Toast-сповіщення для помилок форми.** Використовуйте `<FormAlert>` вбудовано (повідомлення через `children`).
- **Передавання об'єкта `error` у `<FormAlert>`.** У нього немає пропа `error` — передавайте рядок повідомлення як `children`.
- **Очікування, що `SchemaProvider` валідуватиме чи рендеритиме поля.** Він лише надає локалізовані повідомлення; валідація все одно виконується через `zodResolver`.
- **Власна HTML5-валідація поверх zod.** Оберіть zod; HTML5-атрибути зі схеми потрібні лише для ергономіки.
- **Повторна асинхронна валідація на кожне натискання клавіші.** Застосовуйте debounce або переходьте на `onBlur`.
- **Зберігання стану форми в глобальному сховищі.** Використовуйте react-hook-form для стану форми; піднімайте нагору лише фінальні надіслані значення.

## Дивіться також {#see-also}

- [Каталог компонентів / Field](./components.md#field) — API `Field`
- [Каталог хуків](./hooks-catalog.md) — `usePasswordVisibility`, `useFocusTrap` тощо
- [Блоки / AuthBlock](./blocks.md#authblock) — готовий сценарій входу
- [Документація zod](https://zod.dev/) — створення схем
- [react-hook-form](https://react-hook-form.com/) — керування станом форми
