---
sidebar_position: 5
id: "de/frontend/prism/forms"
slug: "/de/docs/frontend/prism/forms"
title: "Formulare"
description: "Schemagestützte Formulare mit react-hook-form + zod + Prism Field."
locale: "de"
canonicalId: "frontend/prism/forms"
canonicalSha256: "9fd6ac694814f1f2"
---

# Formulare {#forms}

Die Formularschicht von Prism basiert auf **react-hook-form** + **zod**, ergänzt durch einen `Field`-Namespace aus an RHF gebundenen Eingabekomponenten sowie einen optionalen i18n-Provider (`SchemaProvider`) für lokalisierte Validierungsmeldungen.

Es gibt **keine** schemagesteuerte Feldinferenz. Sie schreiben ein zod-Schema, binden es über `zodResolver` in `useForm` ein und platzieren über `name` adressierte `Field.*`-Komponenten. Die Validierung läuft über den Resolver; jedes `Field` liest seinen eigenen Fehler aus dem Zustand von react-hook-form und stellt ihn direkt inline dar.

## Die Bausteine {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="de" />

1. **Ein zod-Schema** — die Single Source of Truth für Struktur + Validierung, eingebunden über `zodResolver`.
2. **react-hook-form** — `useForm` + `FormProvider` verwalten den Formularzustand. `Field.*`-Komponenten rufen intern `useFormContext()` auf und müssen daher innerhalb eines `<FormProvider>` gerendert werden.
3. **`Field.*`-Komponenten** — an RHF gebundene Eingabeelemente aus dem `Field`-Namespace, adressiert über `name`.

`Field` wird sowohl über das Paket-Root als auch über den Subpath `components` exportiert. `zodResolver` stammt aus `@hookform/resolvers/zod` — es ist eine Abhängigkeit von Prism, wird jedoch **nicht** re-exportiert, sodass Sie es direkt importieren müssen (dies ist derselbe Import, den auch die eigenen Blöcke von Prism verwenden):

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

:::note{title="FormAlert übernimmt die Meldung als children"}
`<FormAlert>` akzeptiert kein `error`-Prop. Die Meldung wird über `children` übergeben. Fehler in react-hook-form sind `FieldError`-Objekte, übergeben Sie also `errors.root.message` (einen String) und nicht das Fehlerobjekt selbst. Siehe [Fehleranzeige](#error-display) weiter unten.
:::

## Lokalisierte Validierungsmeldungen (optional) {#localized-validation-messages-optional}

`SchemaProvider` nimmt **kein** `schema`-Prop entgegen und steuert **nicht** das Rendering von Feldern. Er stellt einen i18n-Kontext bereit — eine Übersetzungsfunktion `t`, ein `locale` sowie optionale `messages`-Überschreibungen —, der eine Reihe vorübersetzter zod-Schema-Builder erzeugt. Lesen Sie diese mit `useSchema()` aus, was `{ t, locale, schema }` zurückgibt, und setzen Sie Ihr Formularschema aus den `schema.*`-Hilfsfunktionen zusammen, damit Validierungsfehler lokalisiert ausgegeben werden.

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

Der `schema`-Helfer stellt Builder wie `email()`, `phone()`, `date()` / `dateOptional()`, `boolean()` / `booleanOptional()`, `editor()`, `file()` / `fileOptional()` / `files()`, `url()` / `urlOptional()`, `password()`, `required()`, `sliderRange()`, `nullableInput()` und `confirm()` bereit — jeder davon akzeptiert pro Aufruf individuelle Meldungsüberschreibungen. Ohne eine i18n-Bibliothek erhalten Sie über die eigenständige Factory weiterhin englische Standardmeldungen:

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` ist die Variante ohne Exception — sie gibt außerhalb eines Providers `null` zurück, für Komponenten, die auf beide Arten gerendert werden können.

## Feldtypen {#field-types}

Jedes Steuerelement ist ein Mitglied des `Field`-Namespace. Jedes Feld akzeptiert ein `name` (den RHF-Pfad), liest seinen Fehler aus react-hook-form aus und rendert die Fehlermeldung inline unterhalb des Steuerelements. Die meisten reichen zusätzliche Props an die zugrunde liegende MUI-Komponente durch; textähnliche Felder akzeptieren außerdem ein optionales `rules`-Prop (react-hook-form `RegisterOptions`) für Inline-Validierung.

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

Der vollständige Namespace (`packages/prism/src/components/field/index.ts`):

| Mitglied | Komponente | Hinweise |
| ------ | --------- | ----- |
| `Field.Text` | Texteingabe | MUI `TextField`; `type`, `multiline`, `rows` werden durchgereicht |
| `Field.Number` | Zahleneingabe | `min`/`max`/`decimals`/`allowNegative`; speichert ein `number` |
| `Field.Select` | Dropdown-Auswahl | `options: { value, label, disabled? }[]` + `placeholder` |
| `Field.Checkbox` | Kontrollkästchen | `label`, `helperText`, `indeterminate` |
| `Field.Switch` | Umschalter | `label`, `labelPlacement` |
| `Field.Radio` | Optionsfeld-Gruppe | `options: { value, label, disabled? }[]`, `row` |
| `Field.Autocomplete` | Durchsuchbare Auswahl | `options`, `loading`, `noOptionsText` |
| `Field.MultiSelect` | Mehrfachauswahl mit Chips | `options`, `maxSelections`, `limitTags` |
| `Field.Rating` | Sternebewertung | `showValue` |
| `Field.Slider` | Bereichs-Schieberegler | `showValue`, `unit`, `formatValue` |
| `Field.DatePicker` | Datumsauswahl (MUI X) | speichert einen ISO-String; `minDate`/`maxDate`/`disablePast` |
| `Field.TimePicker` | Zeitauswahl (MUI X) | |
| `Field.DateTimePicker` | Kombinierte Datums- und Zeitauswahl (MUI X) | |
| `Field.MultiCheckbox` | Kontrollkästchen-Gruppe | |
| `Field.MultiSwitch` | Umschalter-Gruppe | |
| `Field.Code` | OTP- / PIN-Eingabe | `length`, `type` |
| `Field.Upload` | Dropzone-Upload | `multiple`, `thumbnail`; Wert ist `File`/`File[]`/URL |
| `Field.UploadBox` | Kompakte Upload-Box | |
| `Field.UploadAvatar` | Kreisförmiger Avatar-Upload | |
| `Field.Phone` | Internationale Telefonnummer | `defaultCountry`, `preferredCountries` |
| `Field.CountrySelect` | Länderauswahl | |
| `Field.Editor` | Rich-Text-Editor | Textarea-Fallback oder benutzerdefiniert |
| `Field.CustomEditor` | Headless-Editor | Render-Prop |

Für schmale Kopfzeilen geben Sie dem Feld eine begrenzte Breite und ein barrierefreies Label.
Ab Prism 0.4.13 schneidet das Theme einen langen ausgewählten Wert in beiden Leserichtungen vor dem Chevron ab. Das Menü zeigt weiterhin die vollständige Option an. Platzieren Sie Icons oder Chips für einen benutzerdefinierten Wert innerhalb eines eigenen Kindelements, damit der Trigger sein Zeilenlayout beibehält.

(Select / Radio / MultiSelect / Autocomplete erwarten ein `options`-Array; sie akzeptieren **keine** `<MenuItem>`-Children.)

Für Eingaben ohne einen `Field.*`-Wrapper greifen Sie auf `<Controller>` (oder `useController`) zurück und binden das Feld manuell an:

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

## Validierungsmodi {#validation-modes}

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

Empfehlungen:
- **`onSubmit`** — kurze Formulare, reibungsarme UX
- **`onTouched`** — am vielseitigsten einsetzbar; Benutzer sehen Fehler erst, nachdem sie mit einem Feld interagiert haben
- **`onChange`** — nur für Passwortstärke-Anzeigen oder Live-Vorschau-Anwendungsfälle

## Fehleranzeige {#error-display}

<PrismExample example="alert" hydrate="visible" locale="de" />

### Inline pro Feld {#inline-per-field}

Jede `Field.*`-Komponente rendert ihre Fehlermeldung automatisch unterhalb des Eingabefelds, sobald `form.formState.errors[name]` gesetzt ist — sie liest `fieldState.error` aus dem internen `<Controller>` und übergibt die Meldung an `helperText` des MUI-Steuerelements (inklusive Verdrahtung von `error`, `aria-invalid` und `aria-describedby`). Es ist kein zusätzliches Markup erforderlich.

### Auf Formularebene {#form-level}

Für Root-Fehler (serverseitige Ablehnungen, Verstöße gegen Geschäftsregeln) verwenden Sie `<FormAlert>`. Es ist die kanonische Inline-Fläche der Plattform für Fehler auf Formularebene (gemäß der Error-UX-Richtlinie: Formularfehler inline über `FormAlert`, Hintergrundereignisse per Toast). Die Meldung wird als **children** übergeben:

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

`<FormAlert>`-Props (`packages/prism/src/components/alert/alert.tsx`):

| Prop | Typ | Standard | Hinweise |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | Der Inhalt der Meldung — hier gehört die Fehlermeldung hinein |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | Optionale Überschrift über der Meldung |
| `onClose` | `() => void` | — | Rendert eine Schließen-Schaltfläche (×); sollte den Fehler zurücksetzen |
| `autoScroll` | `boolean` | `true` | Scrollt den Hinweis beim Mounten in den sichtbaren Bereich |
| `sx` | `SxProps` | — | Style-Überschreibungen |

Die Komponente setzt `role="alert"` + `aria-live="assertive"`, sodass Screenreader die Meldung sofort vorlesen, und scrollt automatisch in den sichtbaren Bereich, damit ein Fehler außerhalb des aktuellen Viewports nicht übersehen wird.

**Inline-Formularfehler statt Toasts** — Toasts verschwinden wieder; Benutzer müssen den Fehler im Blick behalten, während sie das Feld korrigieren.

### Zusammenführen der Server-Validierung {#server-validation-merging}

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

Feldspezifische Serverfehler landen genau wie clientseitige Fehler am passenden `Field.*` — es gibt keinen gesonderten UI-Pfad; das Feld stellt sie inline dar.

## Übermittlungszustand {#submit-state}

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

| Zustand | Bedeutung |
| ----- | ------- |
| `isSubmitting` | Übermittlung läuft |
| `isValid` | Aktuelle Werte erfüllen das Schema |
| `isDirty` | Mindestens ein Feld weicht von den Standardwerten ab |
| `isSubmitted` | Formular wurde mindestens einmal übermittelt |
| `isSubmitSuccessful` | Letzte Übermittlung hat keinen Fehler ausgelöst |
| `submitCount` | Gesamtanzahl der Übermittlungen |

## Dynamische Formulare {#dynamic-forms}

### Bedingte Felder {#conditional-fields}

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

Das Schema muss die bedingte Struktur akzeptieren. `z.discriminatedUnion` ist dafür die saubere Lösung:

```typescript
const Schema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('admin'), adminScope: z.string() }),
  z.object({ role: z.literal('user') }),
]);
```

### Feld-Arrays {#field-arrays}

`Field.*`-Komponenten adressieren Array-Elemente über Indexpfade (`items.0.label`, `items.1.label`, …) und lassen sich daher direkt mit `useFieldArray` von react-hook-form kombinieren:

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

Das Schema für das Array:

```typescript
items: z.array(z.object({
  label: z.string().min(1),
  value: z.string().min(1),
})).min(1, 'At least one item required').max(10),
```

## Mehrstufige Assistenten {#multi-step-wizards}

<PrismExample example="stepper" hydrate="visible" locale="de" />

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

`form.trigger(name)` validiert eine Teilmenge — so können Sie „Weiter“ freigeben, ohne eine vollständige Übermittlung auszulösen. (Schritt-Komponenten lesen den Zustand über `useFormContext()` und benötigen daher kein `form`-Prop.)

## Muster {#patterns}

### Umschalter für Passwortsichtbarkeit {#password-visibility-toggle}

`usePasswordVisibility()` gibt `{ visible, toggle, show, hide, type }` zurück — nur Zustand und Handler, **keine** gerenderte Schaltfläche. Stellen Sie Ihren eigenen `IconButton` im `endAdornment` des Felds bereit und steuern Sie das `type`-Attribut des Eingabefelds über den Hook:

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

### Asynchrone Feldvalidierung {#async-field-validation}

Für Prüfungen wie „Ist diese E-Mail-Adresse bereits vergeben?“:

```typescript
const Schema = z.object({
  email: z.string().email()
    .refine(async (email) => !(await isEmailTaken(email)), {
      message: 'Email already taken',
    }),
});
```

Verwenden Sie `mode: 'onBlur'` — jeder Tastenanschlag würde den Server überlasten.

### Optimistische Übermittlung {#optimistic-submit}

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

## Barrierefreiheit {#accessibility}

Jedes `Field.*`:
- Besitzt ein programmatisch verknüpftes `<label>` (über `TextField` / `FormControlLabel` von MUI).
- Setzt `aria-invalid` im Fehlerzustand.
- Setzt `aria-describedby` mit Verweis auf die Hilfs- bzw. Fehlermeldung.
- Setzt `aria-required`, wenn `required` übergeben wird.
- Unterstützt Tastaturnavigation nativ.

Halten Sie sich bei benutzerdefinierten Steuerelementen, die über `<Controller>` angebunden sind, an denselben Vertrag — übergeben Sie `error`- + `helperText`-Props, die auf ARIA-Attribute abgebildet werden.

## Anti-Patterns {#anti-patterns}

- **Mischen von kontrollierten und unkontrollierten Feldern.** Entscheiden Sie sich für eines (`Field.*` wird über react-hook-form kontrolliert) und bleiben Sie dabei.
- **`mode: 'onChange'` für alles.** Störende UX; Benutzer sehen Fehler, noch bevor sie zu Ende getippt haben. Nutzen Sie `onTouched` oder `onSubmit`.
- **Toasts für Formularfehler.** Verwenden Sie `<FormAlert>` inline (Meldung über children).
- **Übergabe eines `error`-Objekts an `<FormAlert>`.** Die Komponente besitzt kein `error`-Prop — übergeben Sie den Meldungs-String als children.
- **Erwarten, dass `SchemaProvider` Felder validiert oder rendert.** Er liefert lediglich lokalisierte Meldungen; für die Validierung ist weiterhin `zodResolver` zuständig.
- **Eigene HTML5-Validierung zusätzlich zu zod.** Entscheiden Sie sich für zod; HTML5-Attribute aus dem Schema dienen nur der Ergonomie.
- **Asynchrone Neuvalidierung bei jedem Tastenanschlag.** Entprellen (Debounce) Sie den Aufruf oder wechseln Sie zu `onBlur`.
- **Speichern des Formularzustands in einem globalen Store.** Verwenden Sie react-hook-form für den Formularzustand und heben Sie nur die final übermittelten Werte nach oben.

## Siehe auch {#see-also}

- [Komponentenkatalog / Field](./components.md#field) — die `Field`-API
- [Hooks-Katalog](./hooks-catalog.md) — `usePasswordVisibility`, `useFocusTrap` usw.
- [Blöcke / AuthBlock](./blocks.md#authblock) — vorgefertigter Anmelde-Flow
- [zod-Dokumentation](https://zod.dev/) — Schema-Erstellung
- [react-hook-form](https://react-hook-form.com/) — Verwaltung des Formularzustands
