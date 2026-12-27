---
sidebar_position: 5
id: "pl/frontend/prism/forms"
slug: "/pl/docs/frontend/prism/forms"
title: "Formularze"
description: "Formularze oparte na schematach z react-hook-form + zod + Prism Field."
locale: "pl"
canonicalId: "frontend/prism/forms"
canonicalSha256: "9fd6ac694814f1f2"
---

# Formularze {#forms}

Warstwa formularzy w Prism opiera się na **react-hook-form** + **zod**, a także na przestrzeni nazw `Field` zawierającej komponenty pól wejściowych powiązane z RHF oraz opcjonalnym providerze i18n (`SchemaProvider`) zapewniającym zlokalizowane komunikaty walidacji.

Nie ma tu wnioskowania pól na podstawie schematu. Piszesz schemat zod, podpinasz go do `useForm` przez `zodResolver` i umieszczasz komponenty `Field.*` adresowane za pomocą `name`. Walidacja przebiega przez resolver; każdy komponent `Field` sam odczytuje swój błąd ze stanu react-hook-form i renderuje go bezpośrednio przy polu.

## Elementy składowe {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="pl" />

1. **Schemat zod** — pojedyncze źródło prawdy dla struktury i walidacji, podpięte przez `zodResolver`.
2. **react-hook-form** — `useForm` + `FormProvider` zarządzają stanem formularza. Komponenty `Field.*` wywołują wewnętrznie `useFormContext()`, dlatego muszą być renderowane wewnątrz `<FormProvider>`.
3. **Komponenty `Field.*`** — pola wejściowe powiązane z RHF z przestrzeni nazw `Field`, adresowane przez `name`.

`Field` jest eksportowany z głównego punktu wejścia pakietu oraz z podścieżki `components`. `zodResolver` pochodzi z `@hookform/resolvers/zod` — jest zależnością Prism, ale **nie** jest reeksportowany, więc importuj go bezpośrednio (jest to ten sam import, którego używają wbudowane bloki Prism):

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
`<FormAlert>` nie przyjmuje propa `error`. Komunikat przekazuje się jako `children`. Błędy react-hook-form to obiekty `FieldError`, więc przekaż `errors.root.message` (ciąg znaków), a nie sam obiekt błędu. Zobacz sekcję [Wyświetlanie błędów](#error-display) poniżej.
:::

## Zlokalizowane komunikaty walidacji (opcjonalnie) {#localized-validation-messages-optional}

`SchemaProvider` **nie** przyjmuje propa `schema` i **nie** steruje renderowaniem pól. Dostarcza kontekst i18n — funkcję tłumaczącą `t`, `locale` oraz opcjonalne nadpisania `messages` — który tworzy zestaw wstępnie przetłumaczonych builderów schematów zod. Odczytasz je za pomocą `useSchema()`, które zwraca `{ t, locale, schema }`, i zbudujesz schemat formularza z pomocników `schema.*`, dzięki czemu błędy walidacji będą zlokalizowane.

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

Obiekt pomocniczy `schema` udostępnia takie buildery jak `email()`, `phone()`, `date()` / `dateOptional()`, `boolean()` / `booleanOptional()`, `editor()`, `file()` / `fileOptional()` / `files()`, `url()` / `urlOptional()`, `password()`, `required()`, `sliderRange()`, `nullableInput()` oraz `confirm()` — każdy z nich akceptuje nadpisania komunikatów na poziomie pojedynczego wywołania. Bez biblioteki i18n nadal możesz uzyskać domyślne komunikaty po angielsku za pomocą samodzielnej fabryki:

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` to wariant nierzucający wyjątku — poza providerem zwraca `null`, co przydaje się w komponentach, które mogą być renderowane w obu kontekstach.

## Typy pól {#field-types}

Każda kontrolka jest członkiem przestrzeni nazw `Field`. Każde pole przyjmuje `name` (ścieżkę RHF), odczytuje swój błąd z react-hook-form i renderuje komunikat błędu bezpośrednio pod kontrolką. Większość przekazuje dodatkowe propy bezpośrednio do bazowego komponentu MUI; pola tekstowe akceptują również opcjonalny prop `rules` (`RegisterOptions` z react-hook-form) do walidacji wbudowanej.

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
| `Field.Text` | pole tekstowe | MUI `TextField`; `type`, `multiline`, `rows` są przekazywane dalej |
| `Field.Number` | pole numeryczne | `min`/`max`/`decimals`/`allowNegative`; przechowuje wartość typu `number` |
| `Field.Select` | lista rozwijana | `options: { value, label, disabled? }[]` + `placeholder` |
| `Field.Checkbox` | pole wyboru (checkbox) | `label`, `helperText`, `indeterminate` |
| `Field.Switch` | przełącznik | `label`, `labelPlacement` |
| `Field.Radio` | grupa przycisków radio | `options: { value, label, disabled? }[]`, `row` |
| `Field.Autocomplete` | pole wyboru z wyszukiwaniem | `options`, `loading`, `noOptionsText` |
| `Field.MultiSelect` | wielokrotny wybór z chipami | `options`, `maxSelections`, `limitTags` |
| `Field.Rating` | ocena gwiazdkowa | `showValue` |
| `Field.Slider` | suwak zakresu | `showValue`, `unit`, `formatValue` |
| `Field.DatePicker` | wybór daty (MUI X) | przechowuje ciąg ISO; `minDate`/`maxDate`/`disablePast` |
| `Field.TimePicker` | wybór czasu (MUI X) | |
| `Field.DateTimePicker` | połączony wybór daty i czasu (MUI X) | |
| `Field.MultiCheckbox` | grupa pól wyboru (checkbox) | |
| `Field.MultiSwitch` | grupa przełączników | |
| `Field.Code` | pole OTP / PIN | `length`, `type` |
| `Field.Upload` | strefa przesyłania plików (dropzone) | `multiple`, `thumbnail`; wartością jest `File`/`File[]`/URL |
| `Field.UploadBox` | kompaktowe pole przesyłania | |
| `Field.UploadAvatar` | okrągłe przesyłanie awatara | |
| `Field.Phone` | międzynarodowy numer telefonu | `defaultCountry`, `preferredCountries` |
| `Field.CountrySelect` | wybór kraju | |
| `Field.Editor` | edytor tekstu sformatowanego (rich text) | fallback na textarea lub własny |
| `Field.CustomEditor` | edytor headless | render-prop |

W wąskich nagłówkach nadaj polu ograniczoną szerokość i dostępną etykietę. Od wersji Prism 0.4.13 motyw przycina długą wybraną wartość przed strzałką (chevron) w obu kierunkach czytania. Menu nadal udostępnia pełną opcję. Ikony lub chipy dla niestandardowej wartości umieszczaj w osobnym elemencie potomnym, aby wyzwalacz zachował swój układ w jednej linii.

(Select / Radio / MultiSelect / Autocomplete przyjmują tablicę `options`; **nie** przyjmują komponentów `<MenuItem>` jako dzieci.)

W przypadku pól wejściowych bez wrappera `Field.*` zejdź poziom niżej do `<Controller>` (lub `useController`) i podepnij pole ręcznie:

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

Zalecenia:
- **`onSubmit`** — krótkie formularze, niski próg wejścia dla użytkownika
- **`onTouched`** — najbardziej uniwersalny; użytkownicy widzą błędy dopiero po interakcji z polem
- **`onChange`** — wyłącznie do wskaźników siły hasła lub podglądu na żywo

## Wyświetlanie błędów {#error-display}

<PrismExample example="alert" hydrate="visible" locale="pl" />

### Błędy inline przy polach {#inline-per-field}

Każdy komponent `Field.*` automatycznie renderuje komunikat błędu pod polem, gdy `form.formState.errors[name]` jest ustawione — odczytuje `fieldState.error` z wewnętrznego `<Controller>` i przekazuje komunikat do `helperText` kontrolki MUI (z automatycznie podpiętymi `error`, `aria-invalid` oraz `aria-describedby`). Nie jest potrzebny żaden dodatkowy kod JSX.

### Błędy na poziomie formularza {#form-level}

Dla błędów głównych (odrzucenia po stronie serwera, naruszenia reguł biznesowych) użyj `<FormAlert>`. Jest to kanoniczna powierzchnia inline na platformie do wyświetlania błędów na poziomie formularza (zgodnie z polityką Error-UX: błędy formularza inline przez `FormAlert`, zdarzenia w tle przez toasty). Komunikat jest przekazywany jako **children**:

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

Propy `<FormAlert>` (`packages/prism/src/components/alert/alert.tsx`):

| Prop | Typ | Domyślnie | Uwagi |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | Treść alertu — tutaj trafia komunikat błędu |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | Opcjonalny nagłówek nad komunikatem |
| `onClose` | `() => void` | — | Renderuje przycisk zamknięcia (×); powinien wyczyścić błąd |
| `autoScroll` | `boolean` | `true` | Przewija stronę do alertu przy zamontowaniu |
| `sx` | `SxProps` | — | Nadpisania stylów |

Ustawia `role="alert"` + `aria-live="assertive"`, dzięki czemu czytniki ekranu odczytują komunikat natychmiast, a także automatycznie przewija widok do alertu, aby błąd poniżej linii zgięcia nie został przeoczony.

**Błędy formularza inline, a nie toasty** — toasty znikają; użytkownik musi widzieć błąd podczas poprawiania pola.

### Łączenie błędów walidacji z serwera {#server-validation-merging}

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

Błędy serwerowe dla poszczególnych pól trafiają na pasujące komponenty `Field.*` dokładnie tak samo jak błędy po stronie klienta — bez osobnej ścieżki UI; pole renderuje je inline.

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
| `isSubmitting` | Wysyłanie w toku |
| `isValid` | Bieżące wartości przechodzą walidację schematu |
| `isDirty` | Co najmniej jedno pole zmieniło się względem wartości domyślnych |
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

Schemat musi akceptować strukturę warunkową. `z.discriminatedUnion` to czyste rozwiązanie:

```typescript
const Schema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('admin'), adminScope: z.string() }),
  z.object({ role: z.literal('user') }),
]);
```

### Tablice pól {#field-arrays}

Komponenty `Field.*` adresują elementy tablicy za pomocą ścieżki z indeksem (`items.0.label`, `items.1.label`, …), dzięki czemu łączą się bezpośrednio z `useFieldArray` z react-hook-form:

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

## Kreator wieloetapowy {#multi-step-wizards}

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

`form.trigger(name)` waliduje wybrany podzbiór pól — pozwala to zablokować przejście „Dalej” bez wykonywania pełnego wysłania formularza. (Komponenty kroków odczytują stan przez `useFormContext()`, więc nie potrzebują propa `form`.)

## Wzorce {#patterns}

### Przełączanie widoczności hasła {#password-visibility-toggle}

`usePasswordVisibility()` zwraca `{ visible, toggle, show, hide, type }` — wyłącznie stan i handlery, **bez** wyrenderowanego przycisku. Dostarcz własny `IconButton` w `endAdornment` pola i steruj atrybutem `type` inputa za pomocą tego hooka:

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

### Asynchroniczna walidacja pól {#async-field-validation}

W przypadku sprawdzeń w stylu „czy ten adres e-mail jest już zajęty?”:

```typescript
const Schema = z.object({
  email: z.string().email()
    .refine(async (email) => !(await isEmailTaken(email)), {
      message: 'Email already taken',
    }),
});
```

Użyj `mode: 'onBlur'` — sprawdzanie przy każdym naciśnięciu klawisza przeciążyłoby serwer.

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

Każdy `Field.*`:
- Posiada programatyczny element `<label>` (przez `TextField` / `FormControlLabel` z MUI).
- Ustawia `aria-invalid` w stanie błędu.
- Ustawia `aria-describedby` wskazujący na tekst pomocniczy lub komunikat błędu.
- Ustawia `aria-required`, gdy przekazano `required`.
- Natywnie obsługuje nawigację klawiaturą.

Dla własnych kontrolek podpinanych przez `<Controller>` zachowuj ten sam kontrakt — przekazuj propy `error` + `helperText`, które mapują się na atrybuty ARIA.

## Antywzorce {#anti-patterns}

- **Mieszanie pól kontrolowanych i niekontrolowanych.** Wybierz jeden model (`Field.*` jest kontrolowany przez react-hook-form) i trzymaj się go.
- **`mode: 'onChange'` dla wszystkiego.** Irytujący UX; użytkownicy widzą błędy zanim skończą pisać. Użyj `onTouched` lub `onSubmit`.
- **Toasty dla błędów formularza.** Używaj `<FormAlert>` inline (komunikat przez children).
- **Przekazywanie obiektu `error` do `<FormAlert>`.** Nie ma on propa `error` — przekaż ciąg znaków z komunikatem jako children.
- **Oczekiwanie, że `SchemaProvider` będzie walidował lub renderował pola.** Dostarcza on wyłącznie zlokalizowane komunikaty; za walidację nadal odpowiada `zodResolver`.
- **Własna walidacja HTML5 nałożona na zod.** Postaw na zod; atrybuty HTML5 wynikające ze schematu służą jedynie ergonomii.
- **Ponowna walidacja asynchroniczna przy każdym naciśnięciu klawisza.** Zastosuj debounce lub przejdź na `onBlur`.
- **Przechowywanie stanu formularza w globalnym storze.** Do stanu formularza używaj react-hook-form; wyżej przekazuj dopiero końcowe wysłane wartości.

## Zobacz także {#see-also}

- [Katalog komponentów / Field](./components.md#field) — API `Field`
- [Katalog hooków](./hooks-catalog.md) — `usePasswordVisibility`, `useFocusTrap` itd.
- [Bloki / AuthBlock](./blocks.md#authblock) — gotowy przepływ logowania
- [Dokumentacja zod](https://zod.dev/) — tworzenie schematów
- [react-hook-form](https://react-hook-form.com/) — zarządzanie stanem formularza
