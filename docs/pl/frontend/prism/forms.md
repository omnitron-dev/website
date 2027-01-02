---
sidebar_position: 5
id: "pl/frontend/prism/forms"
slug: "/pl/docs/frontend/prism/forms"
title: "Formularze"
description: "Formularze oparte na schematach z react-hook-form + zod + Prism Field."
locale: "pl"
canonicalId: "frontend/prism/forms"
canonicalSha256: "cade63abbb86f263"
---

# Formularze {#forms}

Warstwa formularzy biblioteki Prism opiera się na **react-hook-form** + **zod**,
wzbogaconych o przestrzeń nazw `Field` z komponentami pól wejściowych powiązanymi z RHF
oraz opcjonalnego dostawcę i18n (`SchemaProvider`) dla zlokalizowanych komunikatów
walidacji.

Nie ma tutaj **żadnego** automatycznego wnioskowania pól na podstawie schematu.
Piszesz schemat zod, podłączasz go do `useForm` przez `zodResolver` i umieszczasz
komponenty `Field.*` adresowane przez `name`. Walidacja przebiega przez resolver;
każdy komponent `Field` odczytuje własny błąd ze stanu react-hook-form i renderuje
go bezpośrednio przy polu (inline).

## Elementy składowe {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="pl" />

1. **Schemat zod** — jedyne źródło prawdy dla struktury danych i walidacji,
   podłączane za pomocą `zodResolver`.
2. **react-hook-form** — `useForm` + `FormProvider` utrzymują stan formularza.
   Komponenty `Field.*` wywołują wewnętrznie `useFormContext()`, dlatego muszą być
   renderowane wewnątrz `<FormProvider>`.
3. **Komponenty `Field.*`** — pola wejściowe z przestrzeni nazw `Field` powiązane
   z RHF, adresowane przez `name`.

`Field` jest eksportowany z katalogu głównego pakietu oraz ze ścieżki podrzędnej
`components`. `zodResolver` pochodzi z `@hookform/resolvers/zod` — jest zależnością
biblioteki Prism, ale **nie** jest reeksportowany, więc importuj go bezpośrednio
(dokładnie z tego samego importu korzystają własne bloki Prism):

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
`<FormAlert>` nie akceptuje właściwości (prop) `error`. Komunikat przekazuje się jako
jego `children`. Błędy react-hook-form to obiekty `FieldError`, dlatego przekazuj
`errors.root.message` (ciąg znaków), a nie sam obiekt błędu. Zobacz sekcję
[Wyświetlanie błędów](#error-display) poniżej.
:::

## Zlokalizowane komunikaty walidacji (opcjonalnie) {#localized-validation-messages-optional}

`SchemaProvider` **nie** przyjmuje właściwości `schema` i **nie** steruje
renderowaniem pól. Dostarcza kontekst i18n — funkcję tłumaczącą `t`, ustawienie
`locale` oraz opcjonalne nadpisania `messages` — który tworzy zestaw wstępnie
przetłumaczonych kreatorów schematów zod. Odczytuj je za pomocą `useSchema()`,
które zwraca `{ t, locale, schema }`, a następnie buduj schemat formularza
z helperów `schema.*`, aby błędy walidacji były zlokalizowane.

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

Helper `schema` udostępnia takie kreatory jak `email()`, `phone()`,
`date()` / `dateOptional()`, `boolean()` / `booleanOptional()`,
`editor()`, `file()` / `fileOptional()` / `files()`, `url()` /
`urlOptional()`, `password()`, `required()`, `sliderRange()`,
`nullableInput()` oraz `confirm()` — każdy z nich przyjmuje nadpisania komunikatów
dla pojedynczego wywołania. Bez biblioteki i18n nadal możesz uzyskać domyślne
angielskie komunikaty za pomocą samodzielnej fabryki:

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` to wariant niezgłaszający wyjątków — poza dostawcą zwraca
`null`, co sprawdza się w komponentach, które mogą być renderowane w obu kontekstach.

## Typy pól {#field-types}

Każda kontrolka jest elementem przestrzeni nazw `Field`. Każde pole przyjmuje `name`
(ścieżkę RHF), odczytuje swój błąd z react-hook-form i renderuje komunikat błędu
inline pod kontrolką. Większość przekazuje dodatkowe właściwości do bazowego
komponentu MUI; pola tekstowe przyjmują również opcjonalną właściwość `rules`
(`RegisterOptions` z react-hook-form) do walidacji wbudowanej.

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
| `Field.Number` | pole liczbowe | `min`/`max`/`decimals`/`allowNegative`; przechowuje wartość typu `number` |
| `Field.Select` | lista rozwijana | `options: { value, label, disabled? }[]` + `placeholder`; wykorzystuje wrapper `TextField` z Prism resetujący fokus oraz scala zarówno obiektową, jak i funkcyjną postać `slotProps.formHelperText` / `slotProps.select` |
| `Field.Checkbox` | pole wyboru | `label`, `helperText`, `indeterminate` |
| `Field.Switch` | przełącznik | `label`, `labelPlacement` |
| `Field.Radio` | grupa przycisków opcji | `options: { value, label, disabled? }[]`, `row` |
| `Field.Autocomplete` | lista wyboru z wyszukiwaniem | `options`, `loading`, `noOptionsText`, a także `disablePortal` i `slotProps` (np. `slotProps={{ popper: { container: () => paperRef.current } }}`, aby utrzymać wyskakujące okienka w drzewach dostępności okien dialogowych modalnych; można również zaimportować bezpośrednio jako `FieldAutocomplete` z `@omnitron-dev/prism/components`) |
| `Field.MultiSelect` | wielokrotny wybór z chipami | `options`, `maxSelections`, `limitTags` |
| `Field.Rating` | ocena gwiazdkowa | `showValue` |
| `Field.Slider` | suwak zakresu | `showValue`, `unit`, `formatValue` |
| `Field.DatePicker` | selektor daty (MUI X) | przechowuje ciąg ISO; `minDate`/`maxDate`/`disablePast` (`PrismDatePicker`/`PrismTimePicker`/`PrismDateTimePicker` czekają na zamknięcie mobilnego okna dialogowego przed przywróceniem fokusu, ignorują późne zmiany widoku podczas zamykania oraz zapobiegają nieaktualnym wynikom `onValidityChange`) |
| `Field.TimePicker` | selektor czasu (MUI X) | |
| `Field.DateTimePicker` | łączony selektor daty i czasu (MUI X) | |
| `Field.MultiCheckbox` | grupa pól wyboru | |
| `Field.MultiSwitch` | grupa przełączników | |
| `Field.Code` | pole OTP / PIN | `length`, `type` |
| `Field.Upload` | przesyłanie plików (dropzone) | `multiple`, `thumbnail`; wartością jest `File`/`File[]`/URL; zarządza jednym adresem object URL na każdy aktywny obiekt `File` (unieważniając go przy zamianie/usunięciu/odmontowaniu), odrzuca nieaktualne/oczekujące asynchroniczne upuszczenia plików podczas `form.reset()` lub zmian stanu, czyści nieaktualny wybór w natywnym elemencie `<input type="file">` przy `reset()`, usunięciu pliku lub pasujących odrzuconych plikach (dzięki czemu tę samą ścieżkę pliku można wybrać ponownie klawiaturą lub myszą bez naruszania zachowanych plików) oraz renderuje przycisk **Usuń wszystko** z `type="button"`, aby nigdy nie wysyłał otaczającego formularza `<form>`. Zaimportuj `FieldUpload`, `FieldUploadBox` i `FieldUploadAvatar` z `@omnitron-dev/prism/components/field/upload`, aby pominąć selektory daty/czasu i paczki edytora. |
| `Field.UploadBox` | kompaktowe pole przesyłania plików | Współdzieli ten sam cykl życia adresów object URL, ochronę przed nieaktualnymi upuszczeniami oraz czyszczenie natywnego pola wejściowego przy `reset()`/usunięciu/odrzuceniu |
| `Field.UploadAvatar` | okrągłe pole przesyłania awatara | Współdzieli ten sam cykl życia adresów object URL, ochronę przed nieaktualnymi upuszczeniami oraz czyszczenie natywnego pola wejściowego przy `reset()`/usunięciu/odrzuceniu |
| `Field.Phone` | międzynarodowy numer telefonu | `defaultCountry`, `preferredCountries` |
| `Field.CountrySelect` | selektor kraju | |
| `Field.Editor` | edytor tekstu sformatowanego | zapasowy textarea lub niestandardowy |
| `Field.CustomEditor` | edytor headless | render-prop |

W wąskich nagłówkach nadaj polu ograniczoną szerokość i dostępną etykietę.
Od wersji Prism 0.4.13 motyw przycina długą wybraną wartość przed ikoną
strzałki (chevron) w obu kierunkach czytania. Menu nadal udostępnia pełną opcję.
Ikony lub chipy dla niestandardowej wartości umieszczaj we własnym elemencie
podrzędnym, aby wyzwalacz zachował układ wiersza.

(Select / Radio / MultiSelect / Autocomplete przyjmują tablicę `options`;
**nie** przyjmują elementów podrzędnych `<MenuItem>`.)

Dla pól wejściowych bez wrappera `Field.*` użyj `<Controller>` (lub
`useController`) i podłącz pole ręcznie:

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
- **`onSubmit`** — krótkie formularze, płynny UX bez zbędnego tarcia
- **`onTouched`** — najbardziej uniwersalny; użytkownicy widzą błędy dopiero
  po wejściu w interakcję z polem
- **`onChange`** — wyłącznie dla miernika siły hasła lub podglądu na żywo

## Wyświetlanie błędów {#error-display}

<PrismExample example="alert" hydrate="visible" locale="pl" />

### Błędy inline przy każdym polu {#inline-per-field}

Każdy komponent `Field.*` automatycznie renderuje swój komunikat błędu pod
polem wejściowym, gdy ustawione jest `form.formState.errors[name]` — odczytuje
`fieldState.error` z wewnętrznego komponentu `<Controller>` i przekazuje komunikat
do właściwości `helperText` kontrolki MUI (razem z powiązanymi atrybutami `error`,
`aria-invalid` oraz `aria-describedby`). Dodatkowy znacznik HTML nie jest potrzebny.

### Błędy na poziomie formularza {#form-level}

Dla błędów głównych (odrzucenia po stronie serwera, naruszenia reguł biznesowych)
używaj `<FormAlert>`. Jest to kanoniczna powierzchnia inline na platformie dla
błędów poziomu formularza (zgodnie z polityką Error-UX: błędy formularzy inline
przez `FormAlert`, zdarzenia w tle przez toast). Komunikat przekazuje się jako
**children**:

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

Właściwości (props) `<FormAlert>` (`packages/prism/src/components/alert/alert.tsx`):

| Właściwość | Typ | Domyślnie | Uwagi |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | Treść alertu — tutaj trafia komunikat błędu |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | Opcjonalny nagłówek nad komunikatem |
| `onClose` | `() => void` | — | Renderuje przycisk zamykania (×); powinien czyścić błąd |
| `autoScroll` | `boolean` | `true` | Przewija alert do widoku po zamontowaniu (respektuje `prefers-reduced-motion: reduce`, używając `'instant'` zamiast `'smooth'`) |
| `sx` | `SxProps` | — | Nadpisania stylów |

Ustawia on atrybuty `role="alert"` + `aria-live="assertive"`, dzięki czemu czytniki
ekranu ogłaszają komunikat natychmiast, oraz automatycznie przewija widok do alertu,
aby błąd poniżej dolnej krawędzi ekranu nie został przeoczony.

**Błędy formularza inline, a nie w toastach** — toasty znikają; użytkownik musi
widzieć błąd podczas poprawiania pola.

### Scalanie błędów walidacji z serwera {#server-validation-merging}

W przypadku HTTP `HttpClient` odrzuca żądanie zwykłym obiektem `Error` zgodnym
z interfejsem `HttpRefusalError` (`{ status?, code?, details? }`), podczas gdy
`WebSocketClient` / `HttpRemotePeer` odtwarzają `TitanError` (oba udostępniają
problemy dotyczące pól w `details.errors` — tablicy obiektów `{ path, message, code }`).
Użyj `errorStatus(e)` z `@omnitron-dev/netron-browser/middleware`, aby obsługa
działała na obu transportach — HTTP i WebSocket:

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

Błędy serwera dla poszczególnych pól trafiają do odpowiedniego `Field.*` dokładnie
tak samo jak błędy po stronie klienta — nie ma żadnej specjalnej ścieżki UI;
pole renderuje je inline.

## Stan wysyłania formularza {#submit-state}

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
| `isValid` | Bieżące wartości spełniają schemat |
| `isDirty` | Co najmniej jedno pole różni się od wartości domyślnych |
| `isSubmitted` | Formularz został wysłany co najmniej raz |
| `isSubmitSuccessful` | Ostatnie wysłanie nie zgłosiło wyjątku |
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

Schemat musi akceptować kształt warunkowy. Czystym rozwiązaniem jest
`z.discriminatedUnion`:

```typescript
const Schema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('admin'), adminScope: z.string() }),
  z.object({ role: z.literal('user') }),
]);
```

### Tablice pól {#field-arrays}

Komponenty `Field.*` adresują elementy tablicy za pomocą ścieżki indeksowej
(`items.0.label`, `items.1.label`, …), dzięki czemu łączą się bezpośrednio z
`useFieldArray` z react-hook-form:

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

`form.trigger(name)` waliduje podzbiór pól — pozwala to zablokować przejście
przyciskiem „Dalej” bez zatwierdzania pełnego wysłania formularza. (Komponenty
kroków odczytują stan za pomocą `useFormContext()`, więc nie potrzebują właściwości
`form`.)

## Wzorce {#patterns}

### Przełącznik widoczności hasła {#password-visibility-toggle}

`usePasswordVisibility()` zwraca `{ visible, toggle, show, hide, type }`
— wyłącznie stan i funkcje obsługi, **bez** renderowanego przycisku. Zapewnij
własny `IconButton` w `endAdornment` pola i steruj właściwością `type` pola
wejściowego za pomocą tego hooka:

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

Dla sprawdzeń typu „czy ten adres e-mail jest już zajęty?”:

```typescript
const Schema = z.object({
  email: z.string().email()
    .refine(async (email) => !(await isEmailTaken(email)), {
      message: 'Email already taken',
    }),
});
```

Użyj `mode: 'onBlur'` — sprawdzanie przy każdym naciśnięciu klawisza przeciążałoby
serwer.

### Optymistyczne wysyłanie formularza {#optimistic-submit}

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

Każdy komponent `Field.*`:
- Ma programową etykietę `<label>` (poprzez `TextField` / `FormControlLabel` z MUI).
- Ustawia `aria-invalid`, gdy znajduje się w stanie błędu.
- Ustawia `aria-describedby`, łącząc pole z komunikatem pomocniczym lub błędem.
- Ustawia `aria-required`, gdy przekazano `required`.
- Natywnie obsługuje nawigację klawiaturą.

Dla niestandardowych kontrolek podłączanych przez `<Controller>` zachowaj ten sam
kontrakt — przekazuj właściwości `error` + `helperText`, które mapują się na
atrybuty ARIA.

## Antywzorce {#anti-patterns}

- **Mieszanie pól kontrolowanych i niekontrolowanych.** Wybierz jedno
  podejście (`Field.*` jest kontrolowane przez react-hook-form) i się go
  trzymaj.
- **`mode: 'onChange'` dla wszystkiego.** Irytujący UX; użytkownicy
  widzą błędy, zanim skończą pisać. Używaj `onTouched` lub `onSubmit`.
- **Toasty do błędów formularza.** Używaj `<FormAlert>` inline (komunikat
  jako children).
- **Przekazywanie obiektu `error` do `<FormAlert>`.** Nie ma właściwości
  `error` — przekaż tekst komunikatu jako children.
- **Oczekiwanie, że `SchemaProvider` będzie walidować lub renderować
  pola.** Dostarcza on wyłącznie zlokalizowane komunikaty; za walidację
  nadal odpowiada `zodResolver`.
- **Własna walidacja HTML5 obok zod.** Wybierz zod; atrybuty HTML5
  pochodzące ze schematu służą wyłącznie ergonomii.
- **Ponowna walidacja asynchroniczna przy każdym naciśnięciu klawisza.**
  Zastosuj debounce lub przenieś ją na `onBlur`.
- **Przechowywanie stanu formularza w globalnym magazynie (store).**
  Obsługuj go za pomocą react-hook-form; wyżej przekazuj wyłącznie
  ostateczne wartości po wysłaniu.

## Zobacz też {#see-also}

- [Katalog komponentów / Field](./components.md#field) — API `Field`
- [Katalog hooków](./hooks-catalog.md) — `usePasswordVisibility`,
  `useFocusTrap` itd.
- [Bloki / AuthBlock](./blocks.md#authblock) — gotowy proces logowania
- [Dokumentacja zod](https://zod.dev/) — tworzenie schematów
- [react-hook-form](https://react-hook-form.com/) — obsługa stanu
  formularza
