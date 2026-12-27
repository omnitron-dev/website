---
sidebar_position: 5
id: "it/frontend/prism/forms"
slug: "/it/docs/frontend/prism/forms"
title: "Moduli"
description: "Moduli basati su schema con react-hook-form + zod + Prism Field."
locale: "it"
canonicalId: "frontend/prism/forms"
canonicalSha256: "9fd6ac694814f1f2"
---

# Moduli {#forms}

Il livello per la gestione dei form di Prism si basa su **react-hook-form** + **zod**, oltre a un namespace `Field` di componenti di input collegati a RHF e a un provider i18n opzionale (`SchemaProvider`) per i messaggi di validazione localizzati.

**Non** esiste alcuna inferenza automatica dei campi basata sullo schema. Si definisce uno schema zod, lo si collega a `useForm` tramite `zodResolver` e si posizionano i componenti `Field.*` indirizzandoli tramite `name`. La validazione viene eseguita dal resolver; ciascun `Field` legge il proprio errore dallo stato di react-hook-form e lo renderizza inline.

## Gli elementi principali {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="it" />

1. **Uno schema zod** — la fonte di verità per struttura e validazione, collegata tramite `zodResolver`.
2. **react-hook-form** — `useForm` + `FormProvider` gestiscono lo stato del form. I componenti `Field.*` invocano internamente `useFormContext()`, quindi devono essere renderizzati all'interno di un `<FormProvider>`.
3. **Componenti `Field.*`** — input collegati a RHF appartenenti al namespace `Field`, indirizzati tramite `name`.

`Field` viene esportato dalla root del pacchetto e dal subpath `components`. `zodResolver` proviene da `@hookform/resolvers/zod` — è una dipendenza di Prism ma **non** viene riesportato, quindi importalo direttamente (è lo stesso import utilizzato dai blocchi di Prism):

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

:::note{title="FormAlert riceve il messaggio come children"}
`<FormAlert>` non accetta una prop `error`. Il messaggio corrisponde ai suoi `children`. Gli errori di react-hook-form sono oggetti `FieldError`, quindi passa `errors.root.message` (una stringa), non l'oggetto errore stesso. Consulta [Visualizzazione degli errori](#error-display) più avanti.
:::

## Messaggi di validazione localizzati (opzionale) {#localized-validation-messages-optional}

`SchemaProvider` **non** accetta una prop `schema` e **non** guida il rendering dei campi. Fornisce un contesto i18n — una funzione di traduzione `t`, un `locale` ed eventuali override `messages` — che produce un insieme di builder per schemi zod pre-tradotti. Accedi ad essi con `useSchema()`, che restituisce `{ t, locale, schema }`, e componi lo schema del tuo form utilizzando gli helper `schema.*` affinché gli errori di validazione risultino localizzati.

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

L'helper `schema` espone builder come `email()`, `phone()`, `date()` / `dateOptional()`, `boolean()` / `booleanOptional()`, `editor()`, `file()` / `fileOptional()` / `files()`, `url()` / `urlOptional()`, `password()`, `required()`, `sliderRange()`, `nullableInput()` e `confirm()` — ciascuno dei quali accetta override dei messaggi per singola chiamata. Anche senza una libreria i18n puoi ottenere i messaggi predefiniti in inglese tramite la factory standalone:

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` è la variante che non lancia eccezioni — restituisce `null` al di fuori di un provider, pensata per componenti che possono essere renderizzati in entrambi i contesti.

## Tipi di campo {#field-types}

Ogni controllo è un membro del namespace `Field`. Ogni campo accetta un `name` (il percorso RHF), legge il proprio errore da react-hook-form e renderizza il messaggio di errore inline sotto il controllo. La maggior parte inoltra le prop aggiuntive al componente MUI sottostante; i campi di tipo testuale accettano anche una prop `rules` opzionale (`RegisterOptions` di react-hook-form) per la validazione inline.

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

Il namespace completo (`packages/prism/src/components/field/index.ts`):

| Membro | Componente | Note |
| ------ | ---------- | ---- |
| `Field.Text` | input testuale | `TextField` di MUI; `type`, `multiline`, `rows` vengono inoltrati |
| `Field.Number` | input numerico | `min`/`max`/`decimals`/`allowNegative`; memorizza un `number` |
| `Field.Select` | menu a tendina | `options: { value, label, disabled? }[]` + `placeholder` |
| `Field.Checkbox` | casella di controllo | `label`, `helperText`, `indeterminate` |
| `Field.Switch` | interruttore | `label`, `labelPlacement` |
| `Field.Radio` | gruppo radio | `options: { value, label, disabled? }[]`, `row` |
| `Field.Autocomplete` | select con ricerca | `options`, `loading`, `noOptionsText` |
| `Field.MultiSelect` | selezione multipla con chip | `options`, `maxSelections`, `limitTags` |
| `Field.Rating` | valutazione a stelle | `showValue` |
| `Field.Slider` | cursore di intervallo | `showValue`, `unit`, `formatValue` |
| `Field.DatePicker` | selettore data (MUI X) | memorizza una stringa ISO; `minDate`/`maxDate`/`disablePast` |
| `Field.TimePicker` | selettore ora (MUI X) | |
| `Field.DateTimePicker` | selettore data e ora combinato (MUI X) | |
| `Field.MultiCheckbox` | gruppo di caselle di controllo | |
| `Field.MultiSwitch` | gruppo di interruttori | |
| `Field.Code` | input OTP / PIN | `length`, `type` |
| `Field.Upload` | caricamento con dropzone | `multiple`, `thumbnail`; il valore è `File`/`File[]`/URL |
| `Field.UploadBox` | riquadro di caricamento compatto | |
| `Field.UploadAvatar` | caricamento avatar circolare | |
| `Field.Phone` | telefono internazionale | `defaultCountry`, `preferredCountries` |
| `Field.CountrySelect` | selettore paese | |
| `Field.Editor` | editor rich text | fallback textarea o personalizzato |
| `Field.CustomEditor` | editor headless | render-prop |

Per intestazioni strette, assegna al campo una larghezza limitata e un'etichetta accessibile. A partire da Prism 0.4.13, il tema tronca un valore selezionato lungo prima dello chevron in entrambe le direzioni di lettura. Il menu continua comunque a mostrare l'opzione completa. Mantieni icone o chip di un valore personalizzato all'interno del proprio elemento figlio in modo che il trigger conservi il layout su riga.

(Select / Radio / MultiSelect / Autocomplete accettano un array `options`; **non** accettano figli `<MenuItem>`.)

Per gli input privi di wrapper `Field.*`, scendi a livello di `<Controller>` (o `useController`) e collega il campo manualmente:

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

## Modalità di validazione {#validation-modes}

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

Raccomandazioni:
- **`onSubmit`** — form brevi, UX a basso attrito
- **`onTouched`** — opzione più adatta alla maggior parte dei casi; gli utenti vedono gli errori solo dopo aver interagito con un campo
- **`onChange`** — solo per indicatori di robustezza della password o anteprime in tempo reale

## Visualizzazione degli errori {#error-display}

<PrismExample example="alert" hydrate="visible" locale="it" />

### Inline per singolo campo {#inline-per-field}

Ogni componente `Field.*` renderizza automaticamente il proprio messaggio di errore sotto l'input quando `form.formState.errors[name]` è impostato — legge `fieldState.error` dal `<Controller>` interno e passa il messaggio all'`helperText` del controllo MUI (con `error`, `aria-invalid` e `aria-describedby` già collegati). Non serve markup aggiuntivo.

### A livello di form {#form-level}

Per gli errori root (rifiuti lato server, violazioni di regole di business), utilizza `<FormAlert>`. È la superficie inline canonica della piattaforma per gli errori a livello di form (secondo la policy Error-UX: errori di form inline tramite `FormAlert`, eventi in background tramite toast). Il messaggio viene passato come **children**:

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

Prop di `<FormAlert>` (`packages/prism/src/components/alert/alert.tsx`):

| Prop | Tipo | Predefinito | Note |
| ---- | ---- | ----------- | ---- |
| `children` | `ReactNode` | — | Il corpo dell'avviso — il messaggio di errore va inserito qui |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | Intestazione opzionale sopra il messaggio |
| `onClose` | `() => void` | — | Renderizza un pulsante di chiusura (×); dovrebbe azzerare l'errore |
| `autoScroll` | `boolean` | `true` | Scorre fino a rendere visibile l'avviso al mount |
| `sx` | `SxProps` | — | Override degli stili |

Imposta `role="alert"` + `aria-live="assertive"` affinché gli screen reader annuncino immediatamente il messaggio e scorre automaticamente nella vista in modo che un errore sotto la piega non passi inosservato.

**Errori del form inline, non toast** — i toast scompaiono; l'utente deve avere l'errore visibile mentre corregge il campo.

### Integrazione della validazione lato server {#server-validation-merging}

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

Gli errori lato server per singolo campo confluiscono sul corrispondente `Field.*` esattamente come gli errori lato client — nessun percorso UI speciale; il campo li renderizza inline.

## Stato di invio {#submit-state}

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

| Stato | Significato |
| ----- | ----------- |
| `isSubmitting` | Invio in corso |
| `isValid` | I valori correnti soddisfano lo schema |
| `isDirty` | Almeno un campo è stato modificato rispetto ai valori predefiniti |
| `isSubmitted` | Il form è stato inviato almeno una volta |
| `isSubmitSuccessful` | L'ultimo invio non ha generato eccezioni |
| `submitCount` | Numero totale di invii |

## Moduli dinamici {#dynamic-forms}

### Campi condizionali {#conditional-fields}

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

Lo schema deve accettare la struttura condizionale. `z.discriminatedUnion` è l'approccio più pulito:

```typescript
const Schema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('admin'), adminScope: z.string() }),
  z.object({ role: z.literal('user') }),
]);
```

### Array di campi {#field-arrays}

I componenti `Field.*` indirizzano gli elementi dell'array tramite percorso indicizzato (`items.0.label`, `items.1.label`, …), quindi si compongono direttamente con `useFieldArray` di react-hook-form:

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

Lo schema per l'array:

```typescript
items: z.array(z.object({
  label: z.string().min(1),
  value: z.string().min(1),
})).min(1, 'At least one item required').max(10),
```

## Procedure guidate multi-step {#multi-step-wizards}

<PrismExample example="stepper" hydrate="visible" locale="it" />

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

`form.trigger(name)` valida un sottoinsieme di campi — permettendoti di abilitare «Avanti» senza eseguire l'invio completo. (I componenti degli step leggono lo stato tramite `useFormContext()`, quindi non necessitano della prop `form`.)

## Pattern {#patterns}

### Attivazione/disattivazione della visibilità della password {#password-visibility-toggle}

`usePasswordVisibility()` restituisce `{ visible, toggle, show, hide, type }` — solo stato e handler, **nessun** pulsante renderizzato. Fornisci il tuo `IconButton` nell'`endAdornment` del campo e controlla il `type` dell'input tramite l'hook:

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

### Validazione asincrona dei campi {#async-field-validation}

Per verifiche del tipo «questa email è già in uso?»:

```typescript
const Schema = z.object({
  email: z.string().email()
    .refine(async (email) => !(await isEmailTaken(email)), {
      message: 'Email already taken',
    }),
});
```

Usa `mode: 'onBlur'` — validare a ogni pressione di tasto sovraccaricherebbe il server.

### Invio ottimistico {#optimistic-submit}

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

## Accessibilità {#accessibility}

Ogni `Field.*`:
- Dispone di una `<label>` programmatica (tramite `TextField` / `FormControlLabel` di MUI).
- Imposta `aria-invalid` quando è in stato di errore.
- Imposta `aria-describedby` collegato al messaggio di aiuto o di errore.
- Imposta `aria-required` quando viene passata la prop `required`.
- Supporta nativamente la navigazione da tastiera.

Per controlli personalizzati collegati tramite `<Controller>`, segui lo stesso contratto — passa le prop `error` + `helperText` che si mappano sugli attributi ARIA.

## Anti-pattern {#anti-patterns}

- **Mescolare campi controllati e non controllati.** Scegli un approccio (`Field.*` è controllato tramite react-hook-form) e mantienilo coerente.
- **`mode: 'onChange'` ovunque.** UX fastidiosa; gli utenti vedono errori prima di finire di digitare. Usa `onTouched` o `onSubmit`.
- **Toast per gli errori del form.** Usa `<FormAlert>` inline (messaggio tramite children).
- **Passare un oggetto `error` a `<FormAlert>`.** Non possiede alcuna prop `error` — passa la stringa del messaggio come children.
- **Aspettarsi che `SchemaProvider` validi o renderizzi i campi.** Fornisce soltanto messaggi localizzati; la validazione resta affidata a `zodResolver`.
- **Validazione HTML5 personalizzata sopra zod.** Scegli zod; gli attributi HTML5 derivati dallo schema servono solo per ergonomia.
- **Rivalidazione asincrona a ogni tasto premuto.** Applica un debounce o spostala su `onBlur`.
- **Salvare lo stato del form in uno store globale.** Usa react-hook-form per lo stato del form; promuovi verso l'alto solo i valori finali inviati.

## Vedi anche {#see-also}

- [Catalogo componenti / Field](./components.md#field) — l'API di `Field`
- [Catalogo hook](./hooks-catalog.md) — `usePasswordVisibility`, `useFocusTrap`, ecc.
- [Blocchi / AuthBlock](./blocks.md#authblock) — flusso di accesso predefinito
- [Documentazione di zod](https://zod.dev/) — scrittura degli schemi
- [react-hook-form](https://react-hook-form.com/) — gestione dello stato dei form
