---
sidebar_position: 5
id: "de/frontend/prism/forms"
slug: "/de/docs/frontend/prism/forms"
title: "Formulare"
description: "Schemagestützte Formulare mit react-hook-form + zod + Prism Field."
locale: "de"
canonicalId: "frontend/prism/forms"
canonicalSha256: "96380bbf404ee6ee"
---

# Formulare {#forms}

Die Formularschicht von Prism basiert auf **react-hook-form** + **zod**, ergänzt durch einen `Field`-Namespace mit an RHF gebundenen Eingabekomponenten sowie einen optionalen i18n-Provider (`SchemaProvider`) für lokalisierte Validierungsmeldungen.

Es gibt **keine** schemagesteuerte Feldinferenz. Sie schreiben ein zod-Schema, binden es über `zodResolver` in `useForm` ein und platzieren `Field.*`-Komponenten, die über `name` adressiert werden. Die Validierung läuft über den Resolver; jedes `Field` liest seinen eigenen Fehler aus dem Zustand von react-hook-form aus und rendert ihn inline.

## Die Bestandteile {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="de" />

1. **Ein zod-Schema** — die Single Source of Truth für Struktur + Validierung, eingebunden über `zodResolver`.
2. **react-hook-form** — `useForm` + `FormProvider` verwalten den Formularzustand. `Field.*`-Komponenten rufen intern `useFormContext()` auf und müssen daher innerhalb eines `<FormProvider>` gerendert werden.
3. **`Field.*`-Komponenten** — an RHF gebundene Eingabekomponenten aus dem `Field`-Namespace, adressiert über `name`.

`Field` wird sowohl über den Paket-Root als auch über den Subpath `components` exportiert. `zodResolver` stammt aus `@hookform/resolvers/zod` — es ist eine Abhängigkeit von Prism, wird aber **nicht** re-exportiert; importieren Sie es daher direkt (das ist derselbe Import, den auch Prisms eigene Blöcke verwenden):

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
`<FormAlert>` akzeptiert keine `error`-Prop. Die Meldung wird als `children` übergeben. Fehler von react-hook-form sind `FieldError`-Objekte, übergeben Sie also `errors.root.message` (einen String) und nicht das Fehlerobjekt selbst. Siehe [Fehleranzeige](#error-display) weiter unten.
:::

## Lokalisierte Validierungsmeldungen (optional) {#localized-validation-messages-optional}

`SchemaProvider` nimmt **keine** `schema`-Prop entgegen und steuert **nicht** das Rendering von Feldern. Er stellt einen i18n-Kontext bereit — eine Übersetzungsfunktion `t`, ein `locale` sowie optionale `messages`-Überschreibungen —, der eine Reihe vorübersetzter zod-Schema-Builder erzeugt. Lesen Sie diese mit `useSchema()` aus, was `{ t, locale, schema }` zurückgibt, und setzen Sie Ihr Formularschema aus `schema.*`-Helfern zusammen, damit Validierungsfehler lokalisiert ausgegeben werden.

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

Der `schema`-Helfer stellt Builder wie `email()`, `phone()`, `date()` / `dateOptional()`, `boolean()` / `booleanOptional()`, `editor()`, `file()` / `fileOptional()` / `files()`, `url()` / `urlOptional()`, `password()`, `required()`, `sliderRange()`, `nullableInput()` und `confirm()` bereit — jeder davon akzeptiert pro Aufruf individuelle Meldungsüberschreibungen. Ohne eine i18n-Bibliothek erhalten Sie über die eigenständige Factory dennoch englische Standardmeldungen:

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` ist die Variante ohne Exception — sie gibt außerhalb eines Providers `null` zurück, gedacht für Komponenten, die in beiden Kontexten gerendert werden können.

## Feldtypen {#field-types}

Jedes Steuerelement ist ein Mitglied des `Field`-Namespace. Jedes Feld erwartet ein `name` (den RHF-Pfad), liest seinen Fehler aus react-hook-form und rendert die Fehlermeldung inline unterhalb des Steuerelements. Die meisten Felder reichen zusätzliche Props an die zugrunde liegende MUI-Komponente durch; textähnliche Felder akzeptieren außerdem eine optionale `rules`-Prop (react-hook-form `RegisterOptions`) für Inline-Validierung.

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
| `Field.Number` | Numerische Eingabe | `min`/`max`/`decimals`/`allowNegative`; speichert eine `number` |
| `Field.Select` | Dropdown | `options: { value, label, disabled? }[]` + `placeholder` |
| `Field.Checkbox` | Kontrollkästchen | `label`, `helperText`, `indeterminate` |
| `Field.Switch` | Umschalter | `label`, `labelPlacement` |
| `Field.Radio` | Optionsfeldgruppe | `options: { value, label, disabled? }[]`, `row` |
| `Field.Autocomplete` | Durchsuchbare Auswahl | `options`, `loading`, `noOptionsText` |
| `Field.MultiSelect` | Mehrfachauswahl mit Chips | `options`, `maxSelections`, `limitTags` |
| `Field.Rating` | Sternebewertung | `showValue` |
| `Field.Slider` | Schieberegler | `showValue`, `unit`, `formatValue` |
| `Field.DatePicker` | Datumsauswahl (MUI X) | speichert einen ISO-String; `minDate`/`maxDate`/`disablePast` |
| `Field.TimePicker` | Zeitauswahl (MUI X) | |
| `Field.DateTimePicker` | Kombinierte Datums- und Zeitauswahl (MUI X) | |
| `Field.MultiCheckbox` | Kontrollkästchen-Gruppe | |
| `Field.MultiSwitch` | Umschalter-Gruppe | |
| `Field.Code` | OTP- / PIN-Eingabe | `length`, `type` |
| `Field.Upload` | Dropzone-Upload | `multiple`, `thumbnail`; Wert ist `File`/`File[]`/URL; verwaltet eine Object-URL pro aktivem `File` (Widerruf bei Ersetzung/Entfernung/Unmount) und verwirft veraltete asynchrone Drops nach Änderungen an Formular/Feld/Wert/disabled |
| `Field.UploadBox` | Kompakte Upload-Box | Teilt denselben Object-URL-Lebenszyklus und Schutz vor veralteten Drops |
| `Field.UploadAvatar` | Runder Avatar-Upload | Teilt denselben Object-URL-Lebenszyklus und Schutz vor veralteten Drops |
| `Field.Phone` | Internationale Telefonnummer | `defaultCountry`, `preferredCountries` |
| `Field.CountrySelect` | Länderauswahl | |
| `Field.Editor` | Rich-Text-Editor | Textarea-Fallback oder benutzerdefiniert |
| `Field.CustomEditor` | Headless-Editor | Render-Prop |

Geben Sie dem Feld bei schmalen Headern eine begrenzte Breite und ein barrierefreies Label. Ab Prism 0.4.13 kürzt das Theme einen langen ausgewählten Wert in beiden Leserichtungen vor dem Chevron ab. Das Menü zeigt weiterhin die vollständige Option an. Belassen Sie Icons oder Chips für einen benutzerdefinierten Wert in einem eigenen Kindelement, damit der Trigger sein Zeilenlayout beibehält.

(Select / Radio / MultiSelect / Autocomplete erwarten ein `options`-Array; sie nehmen **keine** `<MenuItem>`-Children entgegen.)

Für Eingaben ohne `Field.*`-Wrapper greifen Sie auf `<Controller>` (oder `useController`) zurück und verdrahten das Feld manuell:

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
- **`onTouched`** — am besten für den allgemeinen Einsatz geeignet; Nutzer sehen Fehler erst, nachdem sie mit einem Feld interagiert haben
- **`onChange`** — nur für Passwortstärke-Anzeigen oder Live-Vorschau-Anwendungsfälle

## Fehleranzeige {#error-display}

<PrismExample example="alert" hydrate="visible" locale="de" />

### Inline pro Feld {#inline-per-field}

Jede `Field.*`-Komponente rendert ihre Fehlermeldung automatisch unterhalb des Eingabefelds, sobald `form.formState.errors[name]` gesetzt ist — sie liest `fieldState.error` aus dem internen `<Controller>` aus und übergibt die Meldung an den `helperText` des MUI-Steuerelements (mit verdrahtetem `error`, `aria-invalid` und `aria-describedby`). Zusätzliches Markup ist nicht erforderlich.

### Auf Formularebene {#form-level}

Für Root-Fehler (serverseitige Ablehnungen, Fehlschläge von Geschäftsregeln) verwenden Sie `<FormAlert>`. Es ist die kanonische Inline-Oberfläche der Plattform für Fehler auf Formularebene (gemäß der Error-UX-Richtlinie: Formularfehler inline über `FormAlert`, Hintergrundereignisse über Toast). Die Meldung wird als **children** übergeben:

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

`<FormAlert>`-Props (`packages/prism/src/components/alert/alert.tsx`):

| Prop | Typ | Standard | Hinweise |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | Der Inhalt der Meldung — hier gehört die Fehlermeldung hinein |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | Optionale Überschrift über der Meldung |
| `onClose` | `() => void` | — | Rendert eine Schließen-Schaltfläche (×); sollte den Fehler zurücksetzen |
| `autoScroll` | `boolean` | `true` | Scrollt die Meldung beim Mounten in den sichtbaren Bereich |
| `sx` | `SxProps` | — | Style-Überschreibungen |

Sie setzt `role="alert"` + `aria-live="assertive"`, sodass Screenreader die Meldung sofort ankündigen, und scrollt automatisch in den sichtbaren Bereich, damit ein Fehler unterhalb des sichtbaren Ausschnitts nicht übersehen wird.

**Inline-Formularfehler statt Toasts** — Toasts verschwinden wieder; die Nutzerinnen und Nutzer müssen den Fehler sichtbar behalten, während sie das Feld korrigieren.

### Zusammenführung serverseitiger Validierung {#server-validation-merging}

Browser-RPC-Fehler treffen als `TitanError` / `NetronError` ein (mit `code`, `httpStatus` und `details`, wobei serverseitige Validierungsfehler `details.validationErrors` mitführen — ein Array aus `{ path, message, code }`-Einträgen):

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

Serverseitige Fehler pro Feld landen genau wie clientseitige Fehler beim passenden `Field.*` — kein spezieller UI-Pfad; das Feld rendert sie inline.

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
| ----- | ------- |
| `isSubmitting` | Übermittlung läuft gerade |
| `isValid` | Aktuelle Werte erfüllen das Schema |
| `isDirty` | Mindestens ein Feld weicht von den Standardwerten ab |
| `isSubmitted` | Formular wurde mindestens einmal abgesendet |
| `isSubmitSuccessful` | Letztes Absenden hat keinen Fehler geworfen |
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

Das Schema muss die bedingte Struktur akzeptieren. `z.discriminatedUnion` ist dafür der saubere Weg:

```typescript
const Schema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('admin'), adminScope: z.string() }),
  z.object({ role: z.literal('user') }),
]);
```

### Feld-Arrays {#field-arrays}

`Field.*`-Komponenten adressieren Array-Einträge über Index-Pfade (`items.0.label`, `items.1.label`, …) und lassen sich daher direkt mit `useFieldArray` von react-hook-form kombinieren:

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

`form.trigger(name)` validiert eine Teilmenge — so können Sie „Weiter“ absichern, ohne bereits ein vollständiges Absenden auszulösen. (Schrittkomponenten lesen den Zustand über `useFormContext()` und benötigen daher keine `form`-Prop.)

## Muster {#patterns}

### Umschalter für Passwortsichtbarkeit {#password-visibility-toggle}

`usePasswordVisibility()` gibt `{ visible, toggle, show, hide, type }` zurück — ausschließlich Zustand und Handler, **keine** gerenderte Schaltfläche. Stellen Sie Ihren eigenen `IconButton` im `endAdornment` des Felds bereit und steuern Sie das `type`-Attribut des Eingabefelds über den Hook:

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

Verwenden Sie `mode: 'onBlur'` — bei jedem Tastenanschlag würde der Server unnötig stark belastet.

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
- Setzt `aria-invalid`, wenn ein Fehlerzustand vorliegt.
- Setzt `aria-describedby`, verknüpft mit der Hilfs-/Fehlermeldung.
- Setzt `aria-required`, wenn `required` übergeben wird.
- Unterstützt nativ die Tastaturnavigation.

Halten Sie bei benutzerdefinierten Steuerelementen, die über `<Controller>` verdrahtet werden, denselben Vertrag ein — übergeben Sie `error`- + `helperText`-Props, die auf ARIA-Attribute abgebildet werden.

## Anti-Patterns {#anti-patterns}

- **Mischen von kontrollierten und unkontrollierten Feldern.** Entscheiden Sie sich für einen Ansatz (`Field.*` ist über react-hook-form kontrolliert) und bleiben Sie dabei.
- **`mode: 'onChange'` für alles.** Unangenehme UX; Nutzer sehen Fehler, bevor sie mit dem Tippen fertig sind. Verwenden Sie `onTouched` oder `onSubmit`.
- **Toast für Formularfehler.** Verwenden Sie `<FormAlert>` inline (Meldung über `children`).
- **Ein `error`-Objekt an `<FormAlert>` übergeben.** Es gibt keine `error`-Prop — übergeben Sie den Meldungs-String als `children`.
- **Erwarten, dass `SchemaProvider` Felder validiert oder rendert.** Er stellt lediglich lokalisierte Meldungen bereit; die Validierung übernimmt weiterhin `zodResolver`.
- **Eigene HTML5-Validierung zusätzlich zu zod.** Setzen Sie auf zod; HTML5-Attribute aus dem Schema dienen nur der Ergonomie.
- **Asynchrone Neuvalidierung bei jedem Tastenanschlag.** Verwenden Sie Debouncing oder wechseln Sie zu `onBlur`.
- **Formularzustand in einem globalen Store speichern.** Verwenden Sie react-hook-form für den Formularzustand; heben Sie nur die final abgesendeten Werte nach oben.

## Siehe auch {#see-also}

- [Komponentenkatalog / Field](./components.md#field) — die `Field`-API
- [Hooks-Katalog](./hooks-catalog.md) — `usePasswordVisibility`, `useFocusTrap` usw.
- [Blöcke / AuthBlock](./blocks.md#authblock) — vorgefertigter Anmelde-Flow
- [zod-Dokumentation](https://zod.dev/) — Schema-Erstellung
- [react-hook-form](https://react-hook-form.com/) — Verwaltung des Formularzustands
