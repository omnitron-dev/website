---
sidebar_position: 5
id: "uk/frontend/prism/forms"
slug: "/uk/docs/frontend/prism/forms"
title: "Форми"
description: "Форми на основі схем із react-hook-form, zod та Prism Field."
locale: "uk"
canonicalId: "frontend/prism/forms"
canonicalSha256: "9fd6ac694814f1f2"
---

# Форми {#forms}

Рівень форм у Prism базується на **react-hook-form** + **zod**, а також просторі імен `Field` із компонентами введення, прив'язаними до RHF, і необов'язковому i18n-провайдері (`SchemaProvider`) для локалізованих повідомлень валідації.

Тут **немає** автоматичного виведення полів зі схеми. Ви пишете схему zod, підключаєте її до `useForm` через `zodResolver` і розміщуєте компоненти `Field.*`, адресовані за допомогою `name`. Валідація виконується через resolver; кожен компонент `Field` зчитує власну помилку зі стану react-hook-form і відображає її вбудовано.

## Складові частини {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="uk" />

1. **Схема zod** — єдине джерело істини для структури та валідації, підключене через `zodResolver`.
2. **react-hook-form** — `useForm` + `FormProvider` керують станом форми. Компоненти `Field.*` внутрішньо викликають `useFormContext()`, тому вони мають рендеритися всередині `<FormProvider>`.
3. **Компоненти `Field.*`** — елементи введення, прив'язані до RHF, із простору імен `Field`, що адресуються через `name`.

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
`<FormAlert>` не приймає проп `error`. Повідомленням є його `children`. Помилки react-hook-form — це об'єкти `FieldError`, тому передавайте `errors.root.message` (рядок), а не сам об'єкт помилки. Дивіться [Відображення помилок](#error-display) нижче.
:::

## Локалізовані повідомлення валідації (необов'язково) {#localized-validation-messages-optional}

`SchemaProvider` **не** приймає проп `schema` і **не** керує рендерингом полів. Він надає i18n-контекст — функцію перекладу `t`, `locale` та необов'язкові перевизначення `messages` — який формує набір попередньо перекладених конструкторів схем zod. Зчитуйте їх за допомогою `useSchema()`, що повертає `{ t, locale, schema }`, і складайте схему форми з допоміжних функцій `schema.*`, щоб помилки валідації виводилися локалізованими.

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

Допоміжний об'єкт `schema` надає такі конструктори, як `email()`, `phone()`, `date()` / `dateOptional()`, `boolean()` / `booleanOptional()`, `editor()`, `file()` / `fileOptional()` / `files()`, `url()` / `urlOptional()`, `password()`, `required()`, `sliderRange()`, `nullableInput()` та `confirm()` — кожен із яких приймає перевизначення повідомлень для конкретного виклику. Без i18n-бібліотеки ви все одно можете отримати стандартні англійські повідомлення через окрему фабрику:

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` — це варіант, який не викидає виняток: він повертає `null` поза межами провайдера, що зручно для компонентів, які можуть рендеритися в обох випадках.

## Типи полів {#field-types}

Кожен елемент керування є членом простору імен `Field`. Кожне поле приймає `name` (шлях RHF), зчитує свою помилку з react-hook-form і відображає повідомлення про помилку вбудовано під полем. Більшість передають додаткові пропи безпосередньо до базового компонента MUI; текстоподібні поля також приймають необов'язковий проп `rules` (`RegisterOptions` із react-hook-form) для вбудованої валідації.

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

| Член | Компонент | Примітки |
| ------ | --------- | ----- |
| `Field.Text` | текстове поле | MUI `TextField`; пропи `type`, `multiline`, `rows` передаються далі |
| `Field.Number` | числове поле | `min`/`max`/`decimals`/`allowNegative`; зберігає `number` |
| `Field.Select` | випадний список | `options: { value, label, disabled? }[]` + `placeholder` |
| `Field.Checkbox` | прапорець | `label`, `helperText`, `indeterminate` |
| `Field.Switch` | перемикач | `label`, `labelPlacement` |
| `Field.Radio` | група перемикачів radio | `options: { value, label, disabled? }[]`, `row` |
| `Field.Autocomplete` | вибір із пошуком | `options`, `loading`, `noOptionsText` |
| `Field.MultiSelect` | множинний вибір із чипами | `options`, `maxSelections`, `limitTags` |
| `Field.Rating` | рейтинг у зірках | `showValue` |
| `Field.Slider` | повзунок діапазону | `showValue`, `unit`, `formatValue` |
| `Field.DatePicker` | вибір дати (MUI X) | зберігає рядок ISO; `minDate`/`maxDate`/`disablePast` |
| `Field.TimePicker` | вибір часу (MUI X) | |
| `Field.DateTimePicker` | комбінований вибір дати й часу (MUI X) | |
| `Field.MultiCheckbox` | група прапорців | |
| `Field.MultiSwitch` | група перемикачів | |
| `Field.Code` | поле OTP / PIN | `length`, `type` |
| `Field.Upload` | завантаження через dropzone | `multiple`, `thumbnail`; значення — `File`/`File[]`/URL |
| `Field.UploadBox` | компактне поле завантаження | |
| `Field.UploadAvatar` | кругле завантаження аватара | |
| `Field.Phone` | міжнародний телефон | `defaultCountry`, `preferredCountries` |
| `Field.CountrySelect` | вибір країни | |
| `Field.Editor` | візуальний текстовий редактор | резервний textarea або власний |
| `Field.CustomEditor` | headless-редактор | render-prop |

Для вузьких заголовків задайте полю обмежену ширину та доступну мітку. Починаючи з Prism 0.4.13, тема обрізає довге вибране значення перед шевроном в обох напрямках читання. Меню при цьому все одно показує повний варіант. Тримайте іконки або чипи для власного значення всередині окремого дочірнього елемента, щоб тригер зберігав рядкову розмітку.

(Select / Radio / MultiSelect / Autocomplete приймають масив `options`; вони **не** приймають дочірні елементи `<MenuItem>`.)

Для полів без обгортки `Field.*` спустіться на рівень `<Controller>` (або `useController`) і підключіть поле вручну:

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
- **`onSubmit`** — короткі форми, UX із мінімальним тертям
- **`onTouched`** — оптимально для більшості завдань; користувачі бачать помилки лише після взаємодії з полем
- **`onChange`** — лише для індикатора надійності пароля або випадків із живим попереднім переглядом

## Відображення помилок {#error-display}

<PrismExample example="alert" hydrate="visible" locale="uk" />

### Вбудовані помилки окремих полів {#inline-per-field}

Кожен компонент `Field.*` автоматично відображає своє повідомлення про помилку під полем введення, коли встановлено `form.formState.errors[name]` — він зчитує `fieldState.error` із внутрішнього `<Controller>` і передає повідомлення до `helperText` елемента керування MUI (з підключеними `error`, `aria-invalid` та `aria-describedby`). Додаткова розмітка не потрібна.

### Помилки рівня форми {#form-level}

Для кореневих помилок (відхилень із боку сервера, порушень бізнес-правил) використовуйте `<FormAlert>`. Це канонічна вбудована поверхня платформи для помилок рівня форми (згідно з політикою Error-UX: збої форми відображаються вбудовано через `FormAlert`, фонові події — через toast). Повідомлення передається як **children**:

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

Пропи `<FormAlert>` (`packages/prism/src/components/alert/alert.tsx`):

| Проп | Тип | За замовчуванням | Примітки |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | Тіло сповіщення — сюди передається повідомлення про помилку |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | Необов'язковий заголовок над повідомленням |
| `onClose` | `() => void` | — | Відображає кнопку закриття (×); має очищати помилку |
| `autoScroll` | `boolean` | `true` | Прокручує сповіщення у видиму область під час монтування |
| `sx` | `SxProps` | — | Перевизначення стилів |

Компонент встановлює `role="alert"` + `aria-live="assertive"`, щоб екранні диктори оголошували повідомлення миттєво, і автоматично прокручується в область видимості, щоб помилка за межами екрана не залишилася непоміченою.

**Вбудовані помилки форми замість toast-сповіщень** — toast зникають; користувачеві потрібно бачити помилку, поки він виправляє поле.

### Об'єднання серверної валідації {#server-validation-merging}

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

Серверні помилки окремих полів потрапляють у відповідний `Field.*` точно так само, як і клієнтські помилки — жодного окремого шляху UI; поле відображає їх вбудовано.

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
| `isSubmitted` | Форму надсилали принаймні один раз |
| `isSubmitSuccessful` | Останнє надсилання не завершилося винятком |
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

`form.trigger(name)` валідує підмножину полів — це дозволяє контролювати перехід «Далі» без повного надсилання форми. (Компоненти кроків зчитують стан через `useFormContext()`, тому їм не потрібен проп `form`.)

## Патерни {#patterns}

### Перемикач видимості пароля {#password-visibility-toggle}

`usePasswordVisibility()` повертає `{ visible, toggle, show, hide, type }` — лише стан і обробники, **без** відрендереної кнопки. Надайте власну `IconButton` в `endAdornment` поля та керуйте `type` поля введення з хука:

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

### Асинхронна валідація полів {#async-field-validation}

Для перевірок на кшталт «чи зайнятий цей email?»:

```typescript
const Schema = z.object({
  email: z.string().email()
    .refine(async (email) => !(await isEmailTaken(email)), {
      message: 'Email already taken',
    }),
});
```

Використовуйте `mode: 'onBlur'` — перевірка на кожне натискання клавіші надмірно навантажуватиме сервер.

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
- Має програмно пов'язаний `<label>` (через `TextField` / `FormControlLabel` із MUI).
- Встановлює `aria-invalid` у стані помилки.
- Встановлює `aria-describedby`, пов'язуючи поле з допоміжним повідомленням або повідомленням про помилку.
- Встановлює `aria-required`, коли передано `required`.
- Підтримує навігацію з клавіатури «з коробки».

Для власних елементів керування, підключених через `<Controller>`, дотримуйтеся того самого контракту — передавайте пропи `error` + `helperText`, які відображаються в атрибути ARIA.

## Антипатерни {#anti-patterns}

- **Змішування контрольованих і неконтрольованих полів.** Оберіть один підхід (`Field.*` є контрольованими через react-hook-form) і дотримуйтеся його.
- **`mode: 'onChange'` для всього.** Дратівливий UX: користувачі бачать помилки ще до завершення введення. Використовуйте `onTouched` або `onSubmit`.
- **Toast-сповіщення для помилок форми.** Використовуйте `<FormAlert>` вбудовано (повідомлення через children).
- **Передача об'єкта `error` у `<FormAlert>`.** У нього немає пропа `error` — передавайте рядок повідомлення як children.
- **Очікування, що `SchemaProvider` валідуватиме або рендеритиме поля.** Він надає лише локалізовані повідомлення; валідацію досі виконує `zodResolver`.
- **Власна HTML5-валідація поверх zod.** Оберіть zod; атрибути HTML5 зі схеми призначені лише для ергономіки.
- **Повторна асинхронна валідація на кожне натискання клавіші.** Застосовуйте debounce або переходьте на `onBlur`.
- **Зберігання стану форми в глобальному сховищі.** Використовуйте react-hook-form для стану форми; підіймайте нагору лише фінальні надіслані значення.

## Див. також {#see-also}

- [Каталог компонентів / Field](./components.md#field) — API `Field`
- [Каталог хуків](./hooks-catalog.md) — `usePasswordVisibility`, `useFocusTrap` тощо.
- [Блоки / AuthBlock](./blocks.md#authblock) — готовий сценарій входу
- [Документація zod](https://zod.dev/) — створення схем
- [react-hook-form](https://react-hook-form.com/) — керування станом форм
