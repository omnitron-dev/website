---
sidebar_position: 5
id: "it/frontend/prism/forms"
slug: "/it/docs/frontend/prism/forms"
title: "Moduli"
description: "Moduli basati su schema con react-hook-form + zod + Prism Field."
locale: "it"
canonicalId: "frontend/prism/forms"
canonicalSha256: "60ed7f4dcd7488ee"
---

# Moduli {#forms}

Il livello per la gestione dei moduli di Prism è basato su **react-hook-form** + **zod**, insieme a un namespace `Field` di componenti di input associati a RHF e a un provider i18n opzionale (`SchemaProvider`) per i messaggi di validazione localizzati.

Non esiste **alcuna** inferenza dei campi guidata dallo schema. Si definisce uno schema zod, lo si collega a `useForm` tramite `zodResolver` e si posizionano i componenti `Field.*` indirizzati tramite `name`. La validazione viene eseguita tramite il resolver; ciascun `Field` legge il proprio errore dallo stato di react-hook-form e lo renderizza inline.

## I componenti principali {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="it" />

1. **Uno schema zod** — la fonte di verità per struttura e validazione, collegata tramite `zodResolver`.
2. **react-hook-form** — `useForm` + `FormProvider` gestiscono lo stato del modulo. I componenti `Field.*` chiamano internamente `useFormContext()`, quindi devono essere renderizzati all'interno di un `<FormProvider>`.
3. **Componenti `Field.*`** — input associati a RHF provenienti dal namespace `Field`, indirizzati tramite `name`.

`Field` viene esportato dalla root del pacchetto e dal subpath `components`. `zodResolver` proviene da `@hookform/resolvers/zod` — è una dipendenza di Prism ma **non** viene riesportata, quindi importala direttamente (è lo stesso import utilizzato dai blocchi stessi di Prism):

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

:::note{title="FormAlert accetta il messaggio come children"}
`<FormAlert>` non accetta una prop `error`. Il messaggio è passato come `children`. Gli errori di react-hook-form sono oggetti `FieldError`, quindi passa `errors.root.message` (una stringa), non l'oggetto errore stesso. Consulta [Visualizzazione degli errori](#error-display) più avanti.
:::

## Messaggi di validazione localizzati (opzionale) {#localized-validation-messages-optional}

`SchemaProvider` **non** accetta una prop `schema` e **non** guida il rendering dei campi. Fornisce invece un contesto i18n — una funzione di traduzione `t`, un `locale` e override opzionali di `messages` — che produce un insieme di builder di schemi zod pre-tradotti. Leggili con `useSchema()`, che restituisce `{ t, locale, schema }`, e componi lo schema del modulo a partire dagli helper `schema.*` in modo che gli errori di validazione risultino localizzati.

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

L'helper `schema` espone builder come `email()`, `phone()`, `date()` / `dateOptional()`, `boolean()` / `booleanOptional()`, `editor()`, `file()` / `fileOptional()` / `files()`, `url()` / `urlOptional()`, `password()`, `required()`, `sliderRange()`, `nullableInput()` e `confirm()` — ciascuno dei quali accetta override dei messaggi per singola chiamata. Anche senza una libreria i18n è possibile ottenere i messaggi predefiniti in inglese tramite la factory standalone:

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` è la variante che non solleva eccezioni — restituisce `null` al di fuori di un provider, utile per componenti che possono essere renderizzati in entrambi i contesti.

## Tipi di campo {#field-types}

Ogni controllo è un membro del namespace `Field`. Ogni campo accetta un `name` (il percorso RHF), legge il proprio errore da react-hook-form e renderizza il messaggio di errore inline sotto il controllo. La maggior parte inoltra le prop aggiuntive al componente MUI sottostante; i campi testuali accettano anche una prop opzionale `rules` (`RegisterOptions` di react-hook-form) per la validazione inline.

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
| ------ | --------- | ----- |
| `Field.Text` | input di testo | `TextField` MUI; `type`, `multiline`, `rows` vengono inoltrati |
| `Field.Number` | input numerico | `min`/`max`/`decimals`/`allowNegative`; memorizza un `number` |
| `Field.Select` | menu a tendina | `options: { value, label, disabled? }[]` + `placeholder` |
| `Field.Checkbox` | casella di controllo | `label`, `helperText`, `indeterminate` |
| `Field.Switch` | interruttore | `label`, `labelPlacement` |
| `Field.Radio` | gruppo di pulsanti radio | `options: { value, label, disabled? }[]`, `row` |
| `Field.Autocomplete` | selezione con ricerca | `options`, `loading`, `noOptionsText`, oltre a `disablePortal` e `slotProps` (es. `slotProps={{ popper: { container: () => paperRef.current } }}` per mantenere i popup all'interno dell'albero di accessibilità delle finestre di dialogo modali; importabile anche direttamente come `FieldAutocomplete` da `@omnitron-dev/prism/components`) |
| `Field.MultiSelect` | selezione multipla con chip | `options`, `maxSelections`, `limitTags` |
| `Field.Rating` | valutazione a stelle | `showValue` |
| `Field.Slider` | cursore di intervallo | `showValue`, `unit`, `formatValue` |
| `Field.DatePicker` | selettore data (MUI X) | memorizza una stringa ISO; `minDate`/`maxDate`/`disablePast` (`PrismDatePicker`/`PrismTimePicker`/`PrismDateTimePicker` attendono la chiusura della finestra di dialogo mobile prima di ripristinare il focus, ignorano le modifiche tardive della vista alla chiusura ed evitano valutazioni `onValidityChange` obsolete) |
| `Field.TimePicker` | selettore ora (MUI X) | |
| `Field.DateTimePicker` | data e ora combinati (MUI X) | |
| `Field.MultiCheckbox` | gruppo di caselle di controllo | |
| `Field.MultiSwitch` | gruppo di interruttori | |
| `Field.Code` | input OTP / PIN | `length`, `type` |
| `Field.Upload` | caricamento con dropzone | `multiple`, `thumbnail`; il valore è `File`/`File[]`/URL; gestisce un object URL per ogni `File` attivo (revocandolo alla sostituzione/rimozione/unmount) e scarta i drop asincroni obsoleti dopo modifiche a form/campo/valore/stato disabilitato. Importa `FieldUpload`, `FieldUploadBox` e `FieldUploadAvatar` da `@omnitron-dev/prism/components/field/upload` per escludere i bundle dei selettori di data/ora e dell'editor. |
| `Field.UploadBox` | riquadro di caricamento compatto | Condivide lo stesso ciclo di vita degli object URL e la protezione dai drop obsoleti |
| `Field.UploadAvatar` | caricamento avatar circolare | Condivide lo stesso ciclo di vita degli object URL e la protezione dai drop obsoleti |
| `Field.Phone` | telefono internazionale | `defaultCountry`, `preferredCountries` |
| `Field.CountrySelect` | selettore paese | |
| `Field.Editor` | editor di testo formattato | fallback a textarea o personalizzato |
| `Field.CustomEditor` | editor headless | render-prop |

Per intestazioni strette, assegna al campo una larghezza limitata e un'etichetta accessibile. A partire da Prism 0.4.13, il tema tronca un valore selezionato lungo prima dello chevron in entrambe le direzioni di lettura. Il menu continua comunque a mostrare l'opzione completa. Mantieni icone o chip per un valore personalizzato all'interno di un proprio elemento figlio, in modo che il trigger preservi il proprio layout di riga.

(Select / Radio / MultiSelect / Autocomplete accettano un array `options`; **non** accettano figli `<MenuItem>`.)

Per gli input privi di un wrapper `Field.*`, utilizza `<Controller>` (oppure `useController`) e collega manualmente il campo:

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
- **`onSubmit`** — moduli brevi, esperienza utente a basso attrito
- **`onTouched`** — scelta più versatile; gli utenti vedono gli errori solo dopo aver interagito con un campo
- **`onChange`** — solo per indicatori di robustezza della password o casi di anteprima dal vivo

## Visualizzazione degli errori {#error-display}

<PrismExample example="alert" hydrate="visible" locale="it" />

### Inline per singolo campo {#inline-per-field}

Ogni componente `Field.*` renderizza automaticamente il proprio messaggio di errore sotto l'input quando `form.formState.errors[name]` è impostato — legge `fieldState.error` dal `<Controller>` interno e passa il messaggio a `helperText` del controllo MUI (con `error`, `aria-invalid` e `aria-describedby` già collegati). Non è necessario alcun markup aggiuntivo.

### A livello di modulo {#form-level}

Per gli errori di radice (rifiuti lato server, violazioni di regole di business), usa `<FormAlert>`. È la superficie inline canonica della piattaforma per gli errori a livello di modulo (secondo la policy Error-UX: errori del modulo inline tramite `FormAlert`, eventi in background tramite toast). Il messaggio viene passato come **children**:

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

Prop di `<FormAlert>` (`packages/prism/src/components/alert/alert.tsx`):

| Prop | Tipo | Predefinito | Note |
| ---- | ---- | ----------- | ----- |
| `children` | `ReactNode` | — | Il corpo dell'avviso — qui va inserito il messaggio di errore |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | Intestazione opzionale sopra il messaggio |
| `onClose` | `() => void` | — | Renderizza un pulsante di chiusura (×); dovrebbe azzerare l'errore |
| `autoScroll` | `boolean` | `true` | Scorre automaticamente l'avviso nella vista al montaggio |
| `sx` | `SxProps` | — | Override degli stili |

Imposta `role="alert"` + `aria-live="assertive"` affinché gli screen reader annuncino immediatamente il messaggio e scorre automaticamente nella vista per evitare che un errore sotto la piega passi inosservato.

**Errori del modulo inline, non toast** — i toast scompaiono; l'utente ha bisogno che l'errore resti visibile mentre corregge il campo.

### Unione della validazione lato server {#server-validation-merging}

Gli errori RPC nel browser arrivano come `TitanError` / `NetronError` (con `code`, `httpStatus` e `details`, dove gli errori di validazione del server includono `details.validationErrors` — un array di elementi `{ path, message, code }`):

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

Gli errori del server per singolo campo arrivano sul corrispondente `Field.*` esattamente come gli errori lato client — nessun percorso UI speciale; il campo li renderizza inline.

## Stato dell'invio {#submit-state}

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
| `isDirty` | Almeno un campo è cambiato rispetto ai valori predefiniti |
| `isSubmitted` | Il modulo è stato inviato almeno una volta |
| `isSubmitSuccessful` | L'ultimo invio non ha sollevato eccezioni |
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

I componenti `Field.*` indirizzano gli elementi dell'array tramite percorso per indice (`items.0.label`, `items.1.label`, …), quindi si compongono direttamente con `useFieldArray` di react-hook-form:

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

`form.trigger(name)` valida un sottoinsieme di campi — consentendoti di controllare il passaggio a "Avanti" senza effettuare un invio completo. (I componenti dei singoli passaggi leggono lo stato tramite `useFormContext()`, quindi non necessitano della prop `form`.)

## Pattern comuni {#patterns}

### Attivazione/disattivazione della visibilità della password {#password-visibility-toggle}

`usePasswordVisibility()` restituisce `{ visible, toggle, show, hide, type }` — solo stato e handler, **nessun** pulsante renderizzato. Fornisci il tuo `IconButton` in `endAdornment` del campo e controlla il `type` dell'input tramite l'hook:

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

Per verifiche come "questa email è già in uso?":

```typescript
const Schema = z.object({
  email: z.string().email()
    .refine(async (email) => !(await isEmailTaken(email)), {
      message: 'Email already taken',
    }),
});
```

Usa `mode: 'onBlur'` — eseguire una verifica a ogni pressione di tasto sovraccaricherebbe il server.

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
- Dispone di un `<label>` programmatico (tramite `TextField` / `FormControlLabel` di MUI).
- Imposta `aria-invalid` quando si trova in stato di errore.
- Imposta `aria-describedby` collegato al messaggio di aiuto o di errore.
- Imposta `aria-required` quando viene passato `required`.
- Supporta nativamente la navigazione da tastiera.

Per i controlli personalizzati collegati tramite `<Controller>`, segui lo stesso contratto — passa le prop `error` + `helperText` mappate sugli attributi ARIA.

## Anti-pattern {#anti-patterns}

- **Mescolare campi controllati e non controllati.** Scegli un approccio (`Field.*` è controllato tramite react-hook-form) e mantienilo in modo coerente.
- **`mode: 'onChange'` per tutto.** UX fastidiosa; gli utenti vedono errori prima ancora di finire di digitare. Usa `onTouched` oppure `onSubmit`.
- **Toast per gli errori del modulo.** Usa `<FormAlert>` inline (passando il messaggio tramite `children`).
- **Passare un oggetto `error` a `<FormAlert>`.** Non dispone di una prop `error` — passa la stringa del messaggio come `children`.
- **Aspettarsi che `SchemaProvider` validi o renderizzi i campi.** Fornisce solo messaggi localizzati; la validazione rimane affidata a `zodResolver`.
- **Validazione HTML5 personalizzata sopra zod.** Scegli zod; gli attributi HTML5 derivati dallo schema servono solo per ergonomia.
- **Rivalidazione asincrona a ogni pressione di tasto.** Applica un debounce o passa a `onBlur`.
- **Salvare lo stato del modulo in uno store globale.** Usa react-hook-form per lo stato del modulo; porta all'esterno solo i valori finali inviati.

## Vedi anche {#see-also}

- [Catalogo dei componenti / Field](./components.md#field) — l'API di `Field`
- [Catalogo degli hook](./hooks-catalog.md) — `usePasswordVisibility`, `useFocusTrap`, ecc.
- [Blocchi / AuthBlock](./blocks.md#authblock) — flusso di accesso predefinito
- [Documentazione di zod](https://zod.dev/) — scrittura degli schemi
- [react-hook-form](https://react-hook-form.com/) — gestione dello stato dei moduli
