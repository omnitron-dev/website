---
sidebar_position: 5
id: "uk/frontend/prism/forms"
slug: "/uk/docs/frontend/prism/forms"
title: "Форми"
description: "Схемо-орієнтовані форми з react-hook-form + zod + Prism Field."
locale: "uk"
canonicalId: "frontend/prism/forms"
canonicalSha256: "96380bbf404ee6ee"
---

# Форми {#forms}

Шар форм у Prism побудований на **react-hook-form** + **zod**, доповнений простором імен `Field` із прив'язаними до RHF компонентами введення та необов'язковим i18n-провайдером (`SchemaProvider`) для локалізованих повідомлень валідації.

Тут **немає** автоматичної генерації полів зі схеми. Ви описуєте zod-схему, підключаєте її до `useForm` через `zodResolver` і розміщуєте компоненти `Field.*`, адресовані за `name`. Валідація виконується через resolver; кожен компонент `Field` самостійно зчитує власну помилку зі стану react-hook-form і відображає її безпосередньо під полем.

## Складові {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="uk" />

1. **zod-схема** — єдине джерело істини для структури та валідації, підключене через `zodResolver`.
2. **react-hook-form** — `useForm` + `FormProvider` керують станом форми. Компоненти `Field.*` викликають `useFormContext()` усередині себе, тому їх потрібно рендерити всередині `<FormProvider>`.
3. **Компоненти `Field.*`** — прив'язані до RHF елементи введення з простору імен `Field`, адресовані за `name`.

`Field` експортується з кореня пакета та з підшляху `components`. `zodResolver` походить із `@hookform/resolvers/zod` — це залежність Prism, яка **не** реекспортується, тому імпортуйте її напряму (такий самий імпорт використовують і власні блоки Prism):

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
`<FormAlert>` не приймає проп `error`. Повідомлення передається через `children`. Помилки react-hook-form є об'єктами `FieldError`, тому передавайте `errors.root.message` (рядок), а не сам об'єкт помилки. Дивіться [Відображення помилок](#error-display) нижче.
:::

## Локалізовані повідомлення валідації (необов'язково) {#localized-validation-messages-optional}

`SchemaProvider` **не** приймає проп `schema` і **не** керує рендерингом полів. Він надає i18n-контекст — функцію перекладу `t`, `locale` та необов'язкові перевизначення `messages`, — який створює набір попередньо перекладених конструкторів zod-схем. Отримуйте їх за допомогою `useSchema()`, який повертає `{ t, locale, schema }`, і складайте схему вашої форми з допоміжних методів `schema.*`, щоб помилки валідації формувалися вже локалізованими.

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

Допоміжний об'єкт `schema` надає такі конструктори, як `email()`, `phone()`, `date()` / `dateOptional()`, `boolean()` / `booleanOptional()`, `editor()`, `file()` / `fileOptional()` / `files()`, `url()` / `urlOptional()`, `password()`, `required()`, `sliderRange()`, `nullableInput()` та `confirm()` — кожен із них приймає перевизначення повідомлень для конкретного виклику. Без i18n-бібліотеки ви все одно можете отримати стандартні англомовні повідомлення через окрему фабрику:

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` — це варіант, який не викидає помилку: поза межами провайдера він повертає `null`, що зручно для компонентів, які можуть рендеритися в обох режимах.

## Типи полів {#field-types}

Кожен елемент керування входить до простору імен `Field`. Кожне поле приймає `name` (шлях у RHF), зчитує свою помилку з react-hook-form і відображає текст помилки безпосередньо під елементом керування. Більшість полів передають додаткові пропи базовому компоненту MUI; текстоподібні поля також приймають необов'язковий проп `rules` (`RegisterOptions` із react-hook-form) для вбудованої валідації.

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
| `Field.Text` | текстове поле | `TextField` з MUI; `type`, `multiline`, `rows` передаються напряму |
| `Field.Number` | числове поле | `min`/`max`/`decimals`/`allowNegative`; зберігає `number` |
| `Field.Select` | випадаючий список | `options: { value, label, disabled? }[]` + `placeholder` |
| `Field.Checkbox` | прапорець | `label`, `helperText`, `indeterminate` |
| `Field.Switch` | перемикач | `label`, `labelPlacement` |
| `Field.Radio` | група радіокнопок | `options: { value, label, disabled? }[]`, `row` |
| `Field.Autocomplete` | вибір із пошуком | `options`, `loading`, `noOptionsText` |
| `Field.MultiSelect` | множинний вибір із чипами | `options`, `maxSelections`, `limitTags` |
| `Field.Rating` | оцінка зірками | `showValue` |
| `Field.Slider` | повзунок діапазону | `showValue`, `unit`, `formatValue` |
| `Field.DatePicker` | вибір дати (MUI X) | зберігає рядок ISO; `minDate`/`maxDate`/`disablePast` |
| `Field.TimePicker` | вибір часу (MUI X) | |
| `Field.DateTimePicker` | комбінований вибір дати й часу (MUI X) | |
| `Field.MultiCheckbox` | група прапорців | |
| `Field.MultiSwitch` | група перемикачів | |
| `Field.Code` | поле OTP / PIN-коду | `length`, `type` |
| `Field.Upload` | завантаження перетягуванням | `multiple`, `thumbnail`; значенням є `File`/`File[]`/URL; керує одним object URL на активний `File` (відкликає при заміні/видаленні/демонтуванні) та відкидає застарілі асинхронні перетягування після змін форми/поля/значення/стану disabled |
| `Field.UploadBox` | компактний блок завантаження | Використовує той самий життєвий цикл object-URL і захист від застарілих перетягувань |
| `Field.UploadAvatar` | кругле завантаження аватара | Використовує той самий життєвий цикл object-URL і захист від застарілих перетягувань |
| `Field.Phone` | міжнародний номер телефону | `defaultCountry`, `preferredCountries` |
| `Field.CountrySelect` | вибір країни | |
| `Field.Editor` | текстовий редактор із форматуванням | резервний варіант textarea або власний |
| `Field.CustomEditor` | headless-редактор | render-prop |

Для вузьких заголовків задайте полю обмежену ширину та доступну мітку (`label`). Починаючи з Prism 0.4.13, тема обрізає довге вибране значення перед стрілкою (шевроном) в обох напрямках читання. Водночас у випадаючому меню відображається повний варіант. Тримайте іконки або чипи для власного значення всередині окремого дочірнього елемента, щоб тригер зберігав рядкову розмітку.

(Select / Radio / MultiSelect / Autocomplete приймають масив `options`; вони **не** приймають дочірні елементи `<MenuItem>`.)

Для елементів введення без обгортки `Field.*` перейдіть на `<Controller>` (або `useController`) і підключіть поле вручну:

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
- **`onSubmit`** — короткі форми, мінімальне втручання в UX
- **`onTouched`** — універсальний варіант для більшості сценаріїв; користувачі бачать помилки лише після взаємодії з полем
- **`onChange`** — лише для індикаторів надійності пароля або сценаріїв миттєвого попереднього перегляду

## Відображення помилок {#error-display}

<PrismExample example="alert" hydrate="visible" locale="uk" />

### Вбудоване відображення для кожного поля {#inline-per-field}

Кожен компонент `Field.*` автоматично відображає повідомлення про помилку під полем введення, коли встановлено `form.formState.errors[name]` — він зчитує `fieldState.error` із внутрішнього `<Controller>` і передає повідомлення у `helperText` елемента керування MUI (разом із прив'язаними `error`, `aria-invalid` та `aria-describedby`). Додаткова розмітка не потрібна.

### На рівні форми {#form-level}

Для кореневих помилок (відмов сервера, порушень бізнес-правил) використовуйте `<FormAlert>`. Це канонічна вбудована поверхня платформи для помилок рівня форми (згідно з політикою Error-UX: помилки форми — вбудовано через `FormAlert`, фонові події — через toast). Повідомлення передається як **children**:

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
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | Тіло сповіщення — сюди передається повідомлення про помилку |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | Необов'язковий заголовок над повідомленням |
| `onClose` | `() => void` | — | Відображає кнопку закриття (×); має очищати помилку |
| `autoScroll` | `boolean` | `true` | Прокручує сповіщення в область видимості під час монтування |
| `sx` | `SxProps` | — | Перевизначення стилів |

Компонент встановлює `role="alert"` + `aria-live="assertive"`, щоб екранні диктори негайно озвучували повідомлення, і автоматично прокручує сторінку до сповіщення, щоб помилка за межами екрана не залишилася непоміченою.

**Вбудовані помилки форм, а не toast-сповіщення** — toast-сповіщення зникають, а користувач повинен бачити помилку, доки виправляє поле.

### Об'єднання серверної валідації {#server-validation-merging}

Помилки RPC у браузері надходять як `TitanError` / `NetronError` (із `code`, `httpStatus` та `details`, де серверні помилки валідації містять `details.validationErrors` — масив елементів `{ path, message, code }`):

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

Серверні помилки для окремих полів потрапляють у відповідний `Field.*` так само, як і клієнтські — жодного окремого шляху UI; поле відображає їх безпосередньо під собою.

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
| `isSubmitting` | Триває надсилання |
| `isValid` | Поточні значення проходять схему |
| `isDirty` | Щонайменше одне поле змінено порівняно зі значеннями за замовчуванням |
| `isSubmitted` | Форму було надіслано щонайменше один раз |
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

Схема має приймати умовну структуру. Чистий спосіб — `z.discriminatedUnion`:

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

`form.trigger(name)` валідує підмножину полів — це дозволяє розблокувати кнопку «Далі», не виконуючи повне надсилання форми. (Компоненти кроків зчитують стан через `useFormContext()`, тому їм не потрібен проп `form`.)

## Патерни {#patterns}

### Перемикач видимості пароля {#password-visibility-toggle}

`usePasswordVisibility()` повертає `{ visible, toggle, show, hide, type }` — лише стан і обробники, **без** відрендереної кнопки. Додайте власну `IconButton` у `endAdornment` поля та керуйте `type` поля введення через хук:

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

Використовуйте `mode: 'onBlur'` — інакше кожне натискання клавіші навантажуватиме сервер.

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
- Встановлює `aria-invalid` у стані помилки.
- Встановлює `aria-describedby`, пов'язуючи поле з підказкою чи повідомленням про помилку.
- Встановлює `aria-required`, коли передано `required`.
- Підтримує навігацію з клавіатури нативно.

Для власних елементів керування, підключених через `<Controller>`, дотримуйтеся того самого контракту — передавайте пропи `error` + `helperText`, які відображаються в ARIA-атрибути.

## Антипатерни {#anti-patterns}

- **Змішування керованих і некерованих полів.** Оберіть один підхід (`Field.*` керуються через react-hook-form) і дотримуйтеся його.
- **`mode: 'onChange'` для всього.** Дратує в UX; користувачі бачать помилки ще до того, як завершили введення. Використовуйте `onTouched` або `onSubmit`.
- **Toast для помилок форми.** Використовуйте `<FormAlert>` вбудовано (повідомлення через children).
- **Передавання об'єкта `error` у `<FormAlert>`.** У нього немає пропу `error` — передавайте рядок повідомлення як children.
- **Очікування, що `SchemaProvider` валідуватиме або рендеритиме поля.** Він лише надає локалізовані повідомлення; валідацію й надалі виконує `zodResolver`.
- **Власна HTML5-валідація поверх zod.** Оберіть zod; HTML5-атрибути зі схеми слугують лише для зручності.
- **Повторна асинхронна валідація на кожне натискання клавіші.** Використовуйте debounce або перенесіть на `onBlur`.
- **Зберігання стану форми в глобальному сховищі.** Використовуйте react-hook-form для стану форми; піднімайте назовні лише фінальні надіслані значення.

## Дивіться також {#see-also}

- [Каталог компонентів / Field](./components.md#field) — API для `Field`
- [Каталог хуків](./hooks-catalog.md) — `usePasswordVisibility`, `useFocusTrap` тощо
- [Блоки / AuthBlock](./blocks.md#authblock) — готовий сценарій входу
- [Документація zod](https://zod.dev/) — створення схем
- [react-hook-form](https://react-hook-form.com/) — керування станом форм
