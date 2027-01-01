---
sidebar_position: 5
id: "pl/frontend/prism/forms"
slug: "/pl/docs/frontend/prism/forms"
title: "Formularze"
description: "Formularze oparte na schematach z react-hook-form, zod i Prism Field."
locale: "pl"
canonicalId: "frontend/prism/forms"
canonicalSha256: "60ed7f4dcd7488ee"
---

# Formularze {#forms}

Warstwa formularzy w Prism opiera się na **react-hook-form** + **zod**,
wzbogaconych o przestrzeń nazw `Field` zawierającą komponenty pól
wejściowych powiązane z RHF oraz opcjonalny provider i18n
(`SchemaProvider`) do lokalizowania komunikatów walidacji.

Nie ma tu **żadnego** wnioskowania pól na podstawie schematu. Piszesz
schemat zod, podpinasz go do `useForm` przez `zodResolver` i umieszczasz
komponenty `Field.*` adresowane przez `name`. Walidacja przebiega przez
resolver; każdy komponent `Field` odczytuje własny błąd ze stanu
react-hook-form i renderuje go bezpośrednio pod polem.

## Elementy składowe {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="pl" />

1. **Schemat zod** — źródło prawdy dla struktury i walidacji,
   podpięte przez `zodResolver`.
2. **react-hook-form** — `useForm` + `FormProvider` zarządzają stanem
   formularza. Komponenty `Field.*` wywołują wewnętrznie
   `useFormContext()`, więc muszą być renderowane wewnątrz `<FormProvider>`.
3. **Komponenty `Field.*`** — pola wejściowe z przestrzeni nazw `Field`
   powiązane z RHF i adresowane przez `name`.

`Field` jest eksportowany z głównego punktu wejścia pakietu oraz z
podścieżki `components`. `zodResolver` pochodzi z
`@hookform/resolvers/zod` — jest zależnością Prism, ale **nie** jest
reeksportowany, więc należy go importować bezpośrednio (to ten sam
import, z którego korzystają wbudowane bloki Prism):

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

:::note{title="FormAlert przyjmuje komunikat jako children"}
`<FormAlert>` nie przyjmuje właściwości `error`. Komunikat przekazywany
jest jako jego `children`. Błędy react-hook-form są obiektami
`FieldError`, więc przekaż `errors.root.message` (ciąg znaków), a nie
sam obiekt błędu. Zobacz [Wyświetlanie błędów](#error-display) poniżej.
:::

## Zlokalizowane komunikaty walidacji (opcjonalne) {#localized-validation-messages-optional}

`SchemaProvider` **nie** przyjmuje właściwości `schema` i **nie** steruje
renderowaniem pól. Dostarcza kontekst i18n — funkcję tłumaczącą `t`,
ustawienie `locale` oraz opcjonalne nadpisania `messages` — który tworzy
zestaw wstępnie przetłumaczonych builderów schematów zod. Odczytujesz je
za pomocą `useSchema()`, które zwraca `{ t, locale, schema }`, i budujesz
schemat formularza z pomocników `schema.*`, dzięki czemu błędy walidacji
są zlokalizowane.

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

Pomocnik `schema` udostępnia buildery takie jak `email()`, `phone()`,
`date()` / `dateOptional()`, `boolean()` / `booleanOptional()`,
`editor()`, `file()` / `fileOptional()` / `files()`, `url()` /
`urlOptional()`, `password()`, `required()`, `sliderRange()`,
`nullableInput()` oraz `confirm()` — z których każdy przyjmuje
nadpisania komunikatów dla pojedynczego wywołania. Bez biblioteki i18n
nadal możesz uzyskać domyślne komunikaty po angielsku za pomocą
samodzielnej fabryki:

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` to wariant nierzucający wyjątku — zwraca `null`
poza providerem, dla komponentów, które mogą być renderowane w obu
kontekstach.

## Typy pól {#field-types}

Każda kontrolka należy do przestrzeni nazw `Field`. Każde pole przyjmuje
`name` (ścieżkę RHF), odczytuje swój błąd z react-hook-form i renderuje
komunikat błędu bezpośrednio pod kontrolką. Większość przekazuje
dodatkowe właściwości do bazowego komponentu MUI; pola tekstowe akceptują
również opcjonalną właściwość `rules` (`RegisterOptions` z
react-hook-form) do walidacji w linii.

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

Pełna przestrzeń nazw (`packages/prism/src/components/field/index.ts`):

| Element | Komponent | Uwagi |
| ------ | --------- | ----- |
| `Field.Text` | pole tekstowe | MUI `TextField`; przekazuje dalej `type`, `multiline`, `rows` |
| `Field.Number` | pole liczbowe | `min`/`max`/`decimals`/`allowNegative`; przechowuje wartość `number` |
| `Field.Select` | lista rozwijana | `options: { value, label, disabled? }[]` + `placeholder` |
| `Field.Checkbox` | pole wyboru (checkbox) | `label`, `helperText`, `indeterminate` |
| `Field.Switch` | przełącznik | `label`, `labelPlacement` |
| `Field.Radio` | grupa przycisków opcji (radio) | `options: { value, label, disabled? }[]`, `row` |
| `Field.Autocomplete` | pole wyboru z wyszukiwaniem | `options`, `loading`, `noOptionsText`, a także `disablePortal` i `slotProps` (np. `slotProps={{ popper: { container: () => paperRef.current } }}`, aby utrzymać wyskakujące okienka w drzewach dostępności okien modalnych; można też zaimportować bezpośrednio jako `FieldAutocomplete` z `@omnitron-dev/prism/components`) |
| `Field.MultiSelect` | wielokrotny wybór z chipami | `options`, `maxSelections`, `limitTags` |
| `Field.Rating` | ocena gwiazdkowa | `showValue` |
| `Field.Slider` | suwak zakresu | `showValue`, `unit`, `formatValue` |
| `Field.DatePicker` | wybór daty (MUI X) | przechowuje ciąg ISO; `minDate`/`maxDate`/`disablePast` (`PrismDatePicker`/`PrismTimePicker`/`PrismDateTimePicker` czekają na zamknięcie mobilnego okna dialogowego przed przywróceniem fokusu, ignorują spóźnione zmiany widoku podczas zamykania i zapobiegają nieaktualnym wynikom `onValidityChange`) |
| `Field.TimePicker` | wybór godziny (MUI X) | |
| `Field.DateTimePicker` | wybór daty i godziny (MUI X) | |
| `Field.MultiCheckbox` | grupa pól wyboru | |
| `Field.MultiSwitch` | grupa przełączników | |
| `Field.Code` | pole OTP / PIN | `length`, `type` |
| `Field.Upload` | przesyłanie plików (dropzone) | `multiple`, `thumbnail`; wartością jest `File`/`File[]`/URL; zarządza jednym URL obiektu na aktywny `File` (unieważniając go przy zastąpieniu/usunięciu/odmontowaniu) i odrzuca przestarzałe asynchroniczne upuszczenia po zmianie formularza/pola/wartości/stanu disabled. Zaimportuj `FieldUpload`, `FieldUploadBox` i `FieldUploadAvatar` z `@omnitron-dev/prism/components/field/upload`, aby pominąć pakiety selektorów daty/czasu i edytora. |
| `Field.UploadBox` | kompaktowe pole przesyłania | Współdzieli ten sam cykl życia URL obiektu i ochronę przed przestarzałymi upuszczeniami |
| `Field.UploadAvatar` | okrągłe przesyłanie awatara | Współdzieli ten sam cykl życia URL obiektu i ochronę przed przestarzałymi upuszczeniami |
| `Field.Phone` | międzynarodowy numer telefonu | `defaultCountry`, `preferredCountries` |
| `Field.CountrySelect` | wybór kraju | |
| `Field.Editor` | edytor tekstu sformatowanego (rich text) | rezerwowe pole textarea lub własny edytor |
| `Field.CustomEditor` | edytor bez interfejsu (headless) | render-prop |

W przypadku wąskich nagłówków nadaj polu ograniczoną szerokość i etykietę
dostępną dla czytników ekranu. Od wersji Prism 0.4.13 motyw przycina
długą wybraną wartość przed ikoną strzałki w obu kierunkach czytania.
Menu nadal wyświetla pełną treść opcji. Ikony lub chipy dla
niestandardowej wartości umieść we własnym elemencie potomnym, aby
przycisk wyzwalający zachował swój układ wiersza.

(Select / Radio / MultiSelect / Autocomplete przyjmują tablicę `options`;
**nie** przyjmują elementów potomnych `<MenuItem>`.)

W przypadku pól wejściowych bez wrappera `Field.*` użyj bezpośrednio
`<Controller>` (lub `useController`) i podepnij pole ręcznie:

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

## Tryby walidacji {#validation-modes}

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

Rekomendacje:
- **`onSubmit`** — krótkie formularze, niski próg wejścia UX
- **`onTouched`** — najbardziej uniwersalny; użytkownicy widzą błędy
  dopiero po interakcji z polem
- **`onChange`** — wyłącznie do miernika siły hasła lub podglądu na żywo

## Wyświetlanie błędów {#error-display}

<PrismExample example="alert" hydrate="visible" locale="pl" />

### Bezpośrednio przy polu {#inline-per-field}

Każdy komponent `Field.*` automatycznie renderuje komunikat błędu pod
polem wejściowym, gdy ustawione jest `form.formState.errors[name]` —
odczytuje `fieldState.error` z wewnętrznego `<Controller>` i przekazuje
komunikat do właściwości `helperText` kontrolki MUI (z podpiętymi
atrybutami `error`, `aria-invalid` i `aria-describedby`). Dodatkowy kod
nie jest potrzebny.

### Na poziomie formularza {#form-level}

Dla błędów głównych (odrzucenia po stronie serwera, naruszenia reguł
biznesowych) użyj `<FormAlert>`. Jest to kanoniczny wbudowany komponent
platformy dla błędów na poziomie formularza (zgodnie z polityką Error-UX:
błędy formularza w linii przez `FormAlert`, zdarzenia w tle przez toast).
Komunikat przekazywany jest jako **children**:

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

Właściwości `<FormAlert>` (`packages/prism/src/components/alert/alert.tsx`):

| Właściwość | Typ | Domyślnie | Uwagi |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | Treść alertu — tutaj trafia komunikat błędu |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | Opcjonalny nagłówek nad komunikatem |
| `onClose` | `() => void` | — | Renderuje przycisk zamknięcia (×); powinien wyczyścić błąd |
| `autoScroll` | `boolean` | `true` | Przewija alert do widoku po zamontowaniu |
| `sx` | `SxProps` | — | Nadpisania stylów |

Komponent ustawia `role="alert"` + `aria-live="assertive"`, dzięki czemu
czytniki ekranu ogłaszają komunikat natychmiast, a także automatycznie
przewija widok do alertu, aby błąd poniżej krawędzi ekranu nie został
przeoczony.

**Błędy formularza w linii, nie toasty** — toasty znikają; użytkownik
musi widzieć błąd podczas poprawiania pola.

### Łączenie błędów walidacji po stronie serwera {#server-validation-merging}

Błędy RPC w przeglądarce przychodzą jako `TitanError` / `NetronError`
(z polami `code`, `httpStatus` i `details`, gdzie błędy walidacji serwera
niosą `details.validationErrors` — tablicę elementów `{ path, message, code }`):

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

Błędy serwera dla poszczególnych pól trafiają do odpowiednich `Field.*`
dokładnie tak samo jak błędy po stronie klienta — nie ma osobnej ścieżki
UI; pole renderuje je bezpośrednio w linii.

## Stan wysyłania {#submit-state}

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

| Stan | Znaczenie |
| ----- | ------- |
| `isSubmitting` | Wysyłanie w trakcie |
| `isValid` | Bieżące wartości przechodzą walidację schematu |
| `isDirty` | Co najmniej jedno pole różni się od wartości domyślnych |
| `isSubmitted` | Formularz został wysłany co najmniej raz |
| `isSubmitSuccessful` | Ostatnie wysłanie nie rzuciło wyjątku |
| `submitCount` | Łączna liczba wysłań |

## Formularze dynamiczne {#dynamic-forms}

### Pola warunkowe {#conditional-fields}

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

Schemat musi akceptować strukturę warunkową. Eleganckim rozwiązaniem
jest `z.discriminatedUnion`:

```typescript
const Schema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('admin'), adminScope: z.string() }),
  z.object({ role: z.literal('user') }),
]);
```

### Tablice pól {#field-arrays}

Komponenty `Field.*` adresują elementy tablicy za pomocą ścieżki z
indeksem (`items.0.label`, `items.1.label`, …), więc łączą się
bezpośrednio z `useFieldArray` z react-hook-form:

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

Schemat dla tablicy:

```typescript
items: z.array(z.object({
  label: z.string().min(1),
  value: z.string().min(1),
})).min(1, 'At least one item required').max(10),
```

## Kreatory wieloetapowe {#multi-step-wizards}

<PrismExample example="stepper" hydrate="visible" locale="pl" />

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

`form.trigger(name)` waliduje podzbiór pól — pozwalając odblokować
przycisk „Dalej” bez zatwierdzania pełnego wysłania formularza.
(Komponenty kroków odczytują stan przez `useFormContext()`, więc nie
potrzebują właściwości `form`.)

## Wzorce {#patterns}

### Przełącznik widoczności hasła {#password-visibility-toggle}

`usePasswordVisibility()` zwraca `{ visible, toggle, show, hide, type }`
— wyłącznie stan i procedury obsługi, **bez** wyrenderowanego przycisku.
Dostarcz własny `IconButton` w `endAdornment` pola i steruj `type` pola
wejściowego z poziomu hooka:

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

### Asynchroniczna walidacja pola {#async-field-validation}

Do sprawdzeń typu „czy ten adres e-mail jest zajęty?”:

```typescript
const Schema = z.object({
  email: z.string().email()
    .refine(async (email) => !(await isEmailTaken(email)), {
      message: 'Email already taken',
    }),
});
```

Użyj `mode: 'onBlur'` — walidacja przy każdym naciśnięciu klawisza
przeciążyłaby serwer.

### Optymistyczne wysyłanie {#optimistic-submit}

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

## Dostępność {#accessibility}

Każde `Field.*`:
- Posiada programowy element `<label>` (za pośrednictwem `TextField` / `FormControlLabel` z MUI).
- Ustawia `aria-invalid`, gdy jest w stanie błędu.
- Ustawia `aria-describedby` wskazujące na komunikat pomocniczy/błędu.
- Ustawia `aria-required`, gdy przekazano `required`.
- Obsługuje natywnie nawigację klawiaturą.

W przypadku własnych kontrolek podpinanych przez `<Controller>` zachowuj
ten sam kontrakt — przekazuj właściwości `error` + `helperText`, które
mapują się na atrybuty ARIA.

## Antywzorce {#anti-patterns}

- **Mieszanie pól kontrolowanych i niekontrolowanych.** Wybierz jedno
  podejście (`Field.*` jest kontrolowane przez react-hook-form) i
  trzymaj się go.
- **`mode: 'onChange'` do wszystkiego.** Irytujący UX; użytkownicy widzą
  błędy przed zakończeniem wpisywania. Używaj `onTouched` lub `onSubmit`.
- **Toasty dla błędów formularza.** Używaj `<FormAlert>` w linii
  (komunikat przez `children`).
- **Przekazywanie obiektu `error` do `<FormAlert>`.** Nie ma on
  właściwości `error` — przekaż ciąg znaków z komunikatem jako
  `children`.
- **Oczekiwanie, że `SchemaProvider` będzie walidować lub renderować
  pola.** Dostarcza on tylko zlokalizowane komunikaty; za walidację
  nadal odpowiada `zodResolver`.
- **Własna walidacja HTML5 obok zod.** Postaw na zod; atrybuty HTML5
  wynikające ze schematu służą wyłącznie ergonomii.
- **Ponowna walidacja asynchroniczna przy każdym naciśnięciu klawisza.**
  Zastosuj debounce lub przełącz na `onBlur`.
- **Przechowywanie stanu formularza w globalnym magazynie (store).** Do
  stanu formularza używaj react-hook-form; wyżej przekazuj tylko końcowe
  wysłane wartości.

## Zobacz także {#see-also}

- [Katalog komponentów / Field](./components.md#field) — API `Field`
- [Katalog hooków](./hooks-catalog.md) — `usePasswordVisibility`,
  `useFocusTrap` itd.
- [Bloki / AuthBlock](./blocks.md#authblock) — gotowy przepływ logowania
- [dokumentacja zod](https://zod.dev/) — tworzenie schematów
- [react-hook-form](https://react-hook-form.com/) — zarządzanie stanem
  formularza
