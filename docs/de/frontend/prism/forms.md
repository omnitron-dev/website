---
sidebar_position: 5
id: "de/frontend/prism/forms"
slug: "/de/docs/frontend/prism/forms"
title: "Formulare"
description: "Schemagestützte Formulare mit react-hook-form + zod + Prism Field."
locale: "de"
canonicalId: "frontend/prism/forms"
canonicalSha256: "cade63abbb86f263"
---

# Formulare {#forms}

Die Formularschicht von Prism basiert auf **react-hook-form** + **zod**, ergänzt um einen `Field`-Namespace aus RHF-gebundenen Eingabekomponenten sowie einen optionalen i18n-Provider (`SchemaProvider`) für lokalisierte Validierungsmeldungen.

Es gibt **keine** schemagesteuerte Feldinferenz. Sie schreiben ein zod-Schema, binden es über `zodResolver` in `useForm` ein und platzieren `Field.*`-Komponenten, die über `name` adressiert werden. Die Validierung läuft über den Resolver; jedes `Field` liest seinen eigenen Fehler aus dem Zustand von react-hook-form aus und rendert ihn inline.

## Die Bestandteile {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="de" />

1. **Ein zod-Schema** — die Single Source of Truth für Struktur und Validierung, eingebunden über `zodResolver`.
2. **react-hook-form** — `useForm` + `FormProvider` verwalten den Formularzustand. `Field.*`-Komponenten rufen intern `useFormContext()` auf und müssen daher innerhalb eines `<FormProvider>` gerendert werden.
3. **`Field.*`-Komponenten** — RHF-gebundene Eingabekomponenten aus dem `Field`-Namespace, die über `name` adressiert werden.

`Field` wird sowohl über das Paket-Root als auch über den Subpfad `components` exportiert. `zodResolver` stammt aus `@hookform/resolvers/zod` — es ist eine Abhängigkeit von Prism, wird aber **nicht** re-exportiert; importieren Sie es daher direkt (das ist derselbe Import, den auch die eigenen Blöcke von Prism verwenden):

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

:::note{title="FormAlert erwartet die Meldung als children"}
`<FormAlert>` akzeptiert kein `error`-Prop. Die Meldung wird über `children` übergeben. Fehler von react-hook-form sind `FieldError`-Objekte; übergeben Sie daher `errors.root.message` (einen String) und nicht das Fehlerobjekt selbst. Siehe [Fehleranzeige](#error-display) weiter unten.
:::

## Lokalisierte Validierungsmeldungen (optional) {#localized-validation-messages-optional}

`SchemaProvider` nimmt **kein** `schema`-Prop entgegen und steuert **nicht** das Rendering von Feldern. Er stellt einen i18n-Kontext bereit — eine Übersetzungsfunktion `t`, eine `locale` und optionale `messages`-Überschreibungen —, der eine Reihe vorübersetzter zod-Schema-Builder erzeugt. Sie lesen diese mit `useSchema()` aus, was `{ t, locale, schema }` zurückgibt, und setzen Ihr Formularschema aus `schema.*`-Hilfsfunktionen zusammen, sodass Validierungsfehler lokalisiert ausgegeben werden.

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

Das `schema`-Hilfsobjekt stellt Builder wie `email()`, `phone()`, `date()` / `dateOptional()`, `boolean()` / `booleanOptional()`, `editor()`, `file()` / `fileOptional()` / `files()`, `url()` / `urlOptional()`, `password()`, `required()`, `sliderRange()`, `nullableInput()` und `confirm()` bereit — jeder davon akzeptiert pro Aufruf individuelle Meldungsüberschreibungen. Ohne eine i18n-Bibliothek erhalten Sie englische Standardmeldungen weiterhin über die eigenständige Factory:

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` ist die Variante ohne Exception — sie gibt außerhalb eines Providers `null` zurück, gedacht für Komponenten, die in beiden Kontexten gerendert werden können.

## Feldtypen {#field-types}

Jedes Steuerelement ist ein Mitglied des `Field`-Namespace. Jedes Feld erwartet ein `name`-Prop (den RHF-Pfad), liest seinen Fehler aus react-hook-form aus und rendert die Fehlermeldung inline unter dem Steuerelement. Die meisten reichen zusätzliche Props an die zugrunde liegende MUI-Komponente durch; textähnliche Felder akzeptieren außerdem ein optionales `rules`-Prop (`RegisterOptions` von react-hook-form) für Inline-Validierung.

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
| -------- | ---------- | -------- |
| `Field.Text` | Texteingabe | MUI `TextField`; `type`, `multiline`, `rows` werden durchgereicht |
| `Field.Number` | Zahleneingabe | `min`/`max`/`decimals`/`allowNegative`; speichert ein `number` |
| `Field.Select` | Dropdown-Auswahl | `options: { value, label, disabled? }[]` + `placeholder`; nutzt Prisms `TextField`-Wrapper mit Fokus-Reset und führt sowohl Objekt- als auch Funktionsformen von `slotProps.formHelperText` / `slotProps.select` zusammen |
| `Field.Checkbox` | Kontrollkästchen | `label`, `helperText`, `indeterminate` |
| `Field.Switch` | Umschalter | `label`, `labelPlacement` |
| `Field.Radio` | Optionsfeldgruppe | `options: { value, label, disabled? }[]`, `row` |
| `Field.Autocomplete` | durchsuchbares Auswahlfeld | `options`, `loading`, `noOptionsText`, sowie `disablePortal` und `slotProps` (z. B. `slotProps={{ popper: { container: () => paperRef.current } }}`, um Popups innerhalb der Barrierefreiheits-Bäume modaler Dialoge zu halten; auch direkt als `FieldAutocomplete` aus `@omnitron-dev/prism/components` importierbar) |
| `Field.MultiSelect` | Mehrfachauswahl mit Chips | `options`, `maxSelections`, `limitTags` |
| `Field.Rating` | Sternebewertung | `showValue` |
| `Field.Slider` | Bereichsschieberegler | `showValue`, `unit`, `formatValue` |
| `Field.DatePicker` | Datumsauswahl (MUI X) | speichert einen ISO-String; `minDate`/`maxDate`/`disablePast` (`PrismDatePicker`/`PrismTimePicker`/`PrismDateTimePicker` warten das Schließen mobiler Dialoge ab, bevor der Fokus wiederhergestellt wird, ignorieren verspätete View-Änderungen beim Schließen und verhindern veraltete `onValidityChange`-Bewertungen) |
| `Field.TimePicker` | Zeitauswahl (MUI X) | |
| `Field.DateTimePicker` | kombinierte Datums- und Zeitauswahl (MUI X) | |
| `Field.MultiCheckbox` | Kontrollkästchengruppe | |
| `Field.MultiSwitch` | Schaltergruppe | |
| `Field.Code` | OTP- / PIN-Eingabe | `length`, `type` |
| `Field.Upload` | Dropzone-Upload | `multiple`, `thumbnail`; Wert ist `File`/`File[]`/URL; verwaltet eine Object-URL pro aktivem `File` (Widerruf bei Ersetzung/Entfernung/Unmount), verwirft veraltete/ausstehende asynchrone Drops bei `form.reset()` oder Zustandsänderungen, bereinigt veraltete native `<input type="file">`-Auswahlen bei `reset()`, Dateientfernung oder passenden abgelehnten Drops (sodass derselbe Dateipfad per Tastatur oder Zeigegerät erneut ausgewählt werden kann, ohne beibehaltene Dateien zu beeinträchtigen) und rendert **Remove all** mit `type="button"`, damit ein umschließendes `<form>` niemals abgesendet wird. Importieren Sie `FieldUpload`, `FieldUploadBox` und `FieldUploadAvatar` aus `@omnitron-dev/prism/components/field/upload`, um Datums-/Zeitauswahl- und Editor-Bundles wegzulassen. |
| `Field.UploadBox` | kompakte Upload-Box | Teilt sich denselben Object-URL-Lebenszyklus, den Schutz vor veralteten Drops sowie die Bereinigung des nativen Inputs bei `reset()`/Entfernung/Ablehnung |
| `Field.UploadAvatar` | runder Avatar-Upload | Teilt sich denselben Object-URL-Lebenszyklus, den Schutz vor veralteten Drops sowie die Bereinigung des nativen Inputs bei `reset()`/Entfernung/Ablehnung |
| `Field.Phone` | internationale Telefonnummer | `defaultCountry`, `preferredCountries` |
| `Field.CountrySelect` | Länderauswahl | |
| `Field.Editor` | Rich-Text-Editor | Textarea-Fallback oder benutzerdefiniert |
| `Field.CustomEditor` | Headless-Editor | Render-Prop |

Geben Sie dem Feld in schmalen Headern eine begrenzte Breite und ein barrierefreies Label. Ab Prism 0.4.13 schneidet das Theme einen langen ausgewählten Wert in beiden Leserichtungen vor dem Chevron ab. Das Menü zeigt weiterhin die vollständige Option an. Belassen Sie Icons oder Chips für einen benutzerdefinierten Wert in einem eigenen Kindelement, sodass der Trigger sein Zeilenlayout beibehält.

(Select / Radio / MultiSelect / Autocomplete erwarten ein `options`-Array; sie akzeptieren **keine** `<MenuItem>`-Kindelemente.)

Für Eingaben ohne `Field.*`-Wrapper greifen Sie auf `<Controller>` (oder `useController`) zurück und binden das Feld manuell ein:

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
- **`onTouched`** — am besten für allgemeine Anwendungsfälle geeignet; Benutzer sehen Fehler erst nach der Interaktion mit einem Feld
- **`onChange`** — nur für Passwortstärke-Anzeigen oder Live-Vorschauen

## Fehleranzeige {#error-display}

<PrismExample example="alert" hydrate="visible" locale="de" />

### Inline pro Feld {#inline-per-field}

Jede `Field.*`-Komponente rendert ihre Fehlermeldung automatisch unter dem Eingabefeld, sobald `form.formState.errors[name]` gesetzt ist — sie liest `fieldState.error` aus dem internen `<Controller>` und übergibt die Meldung an `helperText` des MUI-Steuerelements (mit verknüpften Attributen `error`, `aria-invalid` und `aria-describedby`). Es ist kein zusätzliches Markup erforderlich.

### Auf Formularebene {#form-level}

Verwenden Sie für Root-Fehler (serverseitige Ablehnungen, Verstöße gegen Geschäftsregeln) `<FormAlert>`. Dies ist die kanonische Inline-Oberfläche der Plattform für Fehler auf Formularebene (gemäß der Error-UX-Richtlinie: Formularfehler inline über `FormAlert`, Hintergrundereignisse über Toast). Die Meldung wird als **children** übergeben:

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

Props von `<FormAlert>` (`packages/prism/src/components/alert/alert.tsx`):

| Prop | Typ | Standard | Hinweise |
| ---- | --- | -------- | -------- |
| `children` | `ReactNode` | — | Der Inhalt des Alerts — hier steht die Fehlermeldung |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | Optionale Überschrift über der Meldung |
| `onClose` | `() => void` | — | Rendert eine Schließen-Schaltfläche (×); sollte den Fehler zurücksetzen |
| `autoScroll` | `boolean` | `true` | Scrollt den Alert beim Mounten in den sichtbaren Bereich (berücksichtigt `prefers-reduced-motion: reduce` und nutzt `'instant'` statt `'smooth'`) |
| `sx` | `SxProps` | — | Stilüberschreibungen |

Die Komponente setzt `role="alert"` + `aria-live="assertive"`, sodass Screenreader die Meldung sofort vorlesen, und scrollt automatisch in den sichtbaren Bereich, damit ein Fehler unterhalb des sichtbaren Bereichs nicht übersehen wird.

**Inline-Formularfehler statt Toasts** — Toasts verschwinden; Benutzer müssen den Fehler während der Korrektur des Feldes weiterhin sehen können.

### Zusammenführung von Server-Validierungen {#server-validation-merging}

Über HTTP lehnt `HttpClient` mit einem einfachen `Error` ab, der dem `HttpRefusalError`-Interface (`{ status?, code?, details? }`) entspricht, während `WebSocketClient` / `HttpRemotePeer` einen `TitanError` rekonstruieren (beide stellen Feldprobleme unter `details.errors` bereit — einem Array aus `{ path, message, code }`-Einträgen). Verwenden Sie `errorStatus(e)` aus `@omnitron-dev/netron-browser/middleware`, damit der Handler sowohl mit HTTP- als auch mit WebSocket-Transports funktioniert:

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

Feldbezogene Serverfehler landen genau wie clientseitige Fehler beim passenden `Field.*` — es gibt keinen gesonderten UI-Pfad; das Feld rendert sie inline.

## Submit-Status {#submit-state}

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

| Status | Bedeutung |
| ------ | --------- |
| `isSubmitting` | Absenden läuft gerade |
| `isValid` | Aktuelle Werte erfüllen das Schema |
| `isDirty` | Mindestens ein Feld wurde gegenüber den Standardwerten geändert |
| `isSubmitted` | Formular wurde mindestens einmal abgesendet |
| `isSubmitSuccessful` | Letztes Absenden hat keine Exception geworfen |
| `submitCount` | Gesamtanzahl der Absendevorgänge |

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

Das Schema muss die bedingte Struktur abbilden. `z.discriminatedUnion` ist dafür der saubere Weg:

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

`form.trigger(name)` validiert eine Teilmenge — so können Sie die Schaltfläche „Weiter“ absichern, ohne ein vollständiges Absenden auszulösen. (Schrittkomponenten lesen den Zustand über `useFormContext()` aus und benötigen daher kein `form`-Prop.)

## Muster {#patterns}

### Passwort-Sichtbarkeit umschalten {#password-visibility-toggle}

`usePasswordVisibility()` gibt `{ visible, toggle, show, hide, type }` zurück — ausschließlich Zustand und Handler, **keinen** gerenderten Button. Stellen Sie Ihren eigenen `IconButton` im `endAdornment` des Feldes bereit und steuern Sie das `type`-Attribut des Inputs über den Hook:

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

Verwenden Sie `mode: 'onBlur'` — jeder Tastenanschlag würde den Server unnötig belasten.

### Optimistisches Absenden {#optimistic-submit}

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
- Besitzt ein programmatisches `<label>` (über `TextField` / `FormControlLabel` von MUI).
- Setzt `aria-invalid` im Fehlerzustand.
- Setzt `aria-describedby` zur Verknüpfung mit der Hilfe- oder Fehlermeldung.
- Setzt `aria-required`, wenn `required` übergeben wird.
- Unterstützt nativ Tastaturnavigation.

Halten Sie sich bei benutzerdefinierten Steuerelementen, die über `<Controller>` eingebunden werden, an denselben Vertrag — übergeben Sie `error`- und `helperText`-Props, die auf die entsprechenden ARIA-Attribute abgebildet werden.

## Anti-Patterns {#anti-patterns}

- **Mischen von kontrollierten und unkontrollierten Feldern.** Entscheiden Sie sich für einen Ansatz (`Field.*` wird über react-hook-form kontrolliert) und bleiben Sie dabei.
- **`mode: 'onChange'` für alles.** Störende UX; Benutzer sehen Fehler, bevor sie mit der Eingabe fertig sind. Verwenden Sie `onTouched` oder `onSubmit`.
- **Toast für Formularfehler.** Verwenden Sie `<FormAlert>` inline (Nachricht über children).
- **Übergeben eines `error`-Objekts an `<FormAlert>`.** Es besitzt keine `error`-Prop — übergeben Sie den Nachrichten-String als children.
- **Erwarten, dass `SchemaProvider` Felder validiert oder rendert.** Er liefert lediglich lokalisierte Meldungen; die Validierung erfolgt weiterhin über `zodResolver`.
- **Eigene HTML5-Validierung zusätzlich zu zod.** Entscheiden Sie sich für zod; HTML5-Attribute aus dem Schema dienen nur der Ergonomie.
- **Asynchrone Neuvalidierung bei jedem Tastenanschlag.** Entprellen (Debouncing) Sie die Eingabe oder verlagern Sie die Validierung auf `onBlur`.
- **Speichern des Formularzustands in einem globalen Store.** Verwenden Sie react-hook-form für den Formularzustand; reichen Sie nur die endgültig übermittelten Werte nach oben weiter.

## Siehe auch {#see-also}

- [Komponentenkatalog / Field](./components.md#field) — die `Field`-API
- [Hooks-Katalog](./hooks-catalog.md) — `usePasswordVisibility`, `useFocusTrap` usw.
- [Blocks / AuthBlock](./blocks.md#authblock) — vorgefertigter Anmelde-Flow
- [zod-Dokumentation](https://zod.dev/) — Schema-Erstellung
- [react-hook-form](https://react-hook-form.com/) — Verwaltung des Formularzustands
