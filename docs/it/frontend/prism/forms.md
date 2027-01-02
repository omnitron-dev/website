---
sidebar_position: 5
id: "it/frontend/prism/forms"
slug: "/it/docs/frontend/prism/forms"
title: "Moduli"
description: "Moduli basati su schema con react-hook-form + zod + Prism Field."
locale: "it"
canonicalId: "frontend/prism/forms"
canonicalSha256: "cade63abbb86f263"
---

# Moduli {#forms}

Il livello dedicato ai moduli di Prism si basa su **react-hook-form** + **zod**, con l'aggiunta di un namespace `Field` di componenti di input collegati a RHF e di un provider i18n opzionale (`SchemaProvider`) per i messaggi di validazione localizzati.

**Non** esiste alcuna inferenza dei campi guidata dallo schema. È sufficiente scrivere uno schema zod, collegarlo a `useForm` tramite `zodResolver` e posizionare i componenti `Field.*` indirizzandoli tramite `name`. La validazione viene eseguita dal resolver; ciascun `Field` legge il proprio errore dallo stato di react-hook-form e lo visualizza inline.

## I componenti principali {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="it" />

1. **Uno schema zod** — la fonte di verità per struttura e validazione, collegata tramite `zodResolver`.
2. **react-hook-form** — `useForm` + `FormProvider` gestiscono lo stato del modulo. I componenti `Field.*` invocano internamente `useFormContext()`, quindi devono essere renderizzati all'interno di un `<FormProvider>`.
3. **Componenti `Field.*`** — input collegati a RHF appartenenti al namespace `Field`, indirizzati tramite `name`.

`Field` viene esportato dalla root del pacchetto e dal subpath `components`. `zodResolver` proviene da `@hookform/resolvers/zod`: è una dipendenza di Prism ma **non** viene riesportato, quindi importalo direttamente (è lo stesso import usato dai blocchi stessi di Prism):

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

`SchemaProvider` **non** accetta una prop `schema` e **non** guida il rendering dei campi. Fornisce un contesto i18n — una funzione di traduzione `t`, un `locale` e override opzionali per `messages` — che produce un set di builder di schemi zod pre-tradotti. Leggili con `useSchema()`, che restituisce `{ t, locale, schema }`, e componi lo schema del modulo usando gli helper `schema.*` affinché gli errori di validazione risultino localizzati.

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

L'helper `schema` espone builder come `email()`, `phone()`, `date()` / `dateOptional()`, `boolean()` / `booleanOptional()`, `editor()`, `file()` / `fileOptional()` / `files()`, `url()` / `urlOptional()`, `password()`, `required()`, `sliderRange()`, `nullableInput()` e `confirm()` — ciascuno dei quali accetta override dei messaggi per singola chiamata. Senza una libreria i18n puoi comunque ottenere i messaggi predefiniti in inglese tramite la factory standalone:

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` è la variante che non lancia eccezioni — restituisce `null` al di fuori di un provider, utile per componenti che possono essere renderizzati in entrambi i contesti.

## Tipi di campo {#field-types}

Ogni controllo è un membro del namespace `Field`. Ogni campo accetta un `name` (il percorso RHF), legge il proprio errore da react-hook-form e mostra il messaggio di errore inline sotto il controllo. La maggior parte inoltra le prop aggiuntive al componente MUI sottostante; i campi di tipo testo accettano inoltre una prop opzionale `rules` (`RegisterOptions` di react-hook-form) per la validazione inline.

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
| `Field.Select` | menu a discesa | `options: { value, label, disabled? }[]` + `placeholder`; usa il wrapper `TextField` di Prism con ripristino del focus e unisce sia la forma ad oggetto sia quella a funzione per `slotProps.formHelperText` / `slotProps.select` |
| `Field.Checkbox` | casella di controllo | `label`, `helperText`, `indeterminate` |
| `Field.Switch` | interruttore | `label`, `labelPlacement` |
| `Field.Radio` | gruppo di pulsanti radio | `options: { value, label, disabled? }[]`, `row` |
| `Field.Autocomplete` | selezione ricercabile | `options`, `loading`, `noOptionsText`, oltre a `disablePortal` e `slotProps` (es. `slotProps={{ popper: { container: () => paperRef.current } }}` per mantenere i popup all'interno dell'albero di accessibilità delle finestre di dialogo modali; importabile anche direttamente come `FieldAutocomplete` da `@omnitron-dev/prism/components`) |
| `Field.MultiSelect` | selezione multipla con chip | `options`, `maxSelections`, `limitTags` |
| `Field.Rating` | valutazione a stelle | `showValue` |
| `Field.Slider` | cursore di intervallo | `showValue`, `unit`, `formatValue` |
| `Field.DatePicker` | selettore di data (MUI X) | memorizza una stringa ISO; `minDate`/`maxDate`/`disablePast` (`PrismDatePicker`/`PrismTimePicker`/`PrismDateTimePicker` attendono l'uscita della finestra di dialogo mobile prima di ripristinare il focus, ignorano i cambi di vista tardivi alla chiusura e prevengono verdetti `onValidityChange` obsoleti) |
| `Field.TimePicker` | selettore di orario (MUI X) | |
| `Field.DateTimePicker` | data e ora combinati (MUI X) | |
| `Field.MultiCheckbox` | gruppo di caselle di controllo | |
| `Field.MultiSwitch` | gruppo di interruttori | |
| `Field.Code` | input OTP / PIN | `length`, `type` |
| `Field.Upload` | caricamento con dropzone | `multiple`, `thumbnail`; il valore è `File`/`File[]`/URL; gestisce un object URL per ogni `File` attivo (revocandolo alla sostituzione/rimozione/smontaggio), scarta i drop asincroni obsoleti o pendenti su `form.reset()` o ai cambi di stato, ripulisce le selezioni native obsolete di `<input type="file">` su `reset()`, rimozione di file o drop rifiutati corrispondenti (così lo stesso percorso file può essere riselezionato da tastiera o puntatore senza alterare i file mantenuti), e renderizza **Remove all** con `type="button"` affinché non invii mai un `<form>` contenitore. Importa `FieldUpload`, `FieldUploadBox` e `FieldUploadAvatar` da `@omnitron-dev/prism/components/field/upload` per escludere i selettori di data/ora e i bundle dell'editor. |
| `Field.UploadBox` | riquadro di caricamento compatto | Condivide lo stesso ciclo di vita degli object URL, la protezione contro i drop obsoleti e la pulizia dell'input nativo su `reset()`/rimozione/rifiuto |
| `Field.UploadAvatar` | caricamento avatar circolare | Condivide lo stesso ciclo di vita degli object URL, la protezione contro i drop obsoleti e la pulizia dell'input nativo su `reset()`/rimozione/rifiuto |
| `Field.Phone` | telefono internazionale | `defaultCountry`, `preferredCountries` |
| `Field.CountrySelect` | selettore del paese | |
| `Field.Editor` | editor rich text | fallback textarea o personalizzato |
| `Field.CustomEditor` | editor headless | render-prop |

Per intestazioni strette, assegna al campo una larghezza limitata e un'etichetta accessibile. A partire da Prism 0.4.13, il tema tronca un valore selezionato lungo prima del chevron in entrambe le direzioni di lettura. Il menu continua comunque a mostrare l'opzione completa. Mantieni eventuali icone o chip di un valore personalizzato all'interno di un proprio elemento figlio, così che il trigger conservi il suo layout su riga.

(Select / Radio / MultiSelect / Autocomplete accettano un array `options`; **non** accettano figli `<MenuItem>`.)

Per gli input privi di un wrapper `Field.*`, scendi a `<Controller>` (oppure `useController`) e collega il campo manualmente:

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
- **`onSubmit`** — moduli brevi, UX a basso attrito
- **`onTouched`** — la più adatta per l'uso generale; gli utenti vedono gli errori solo dopo aver interagito con un campo
- **`onChange`** — solo per indicatori di sicurezza della password o casi di anteprima in tempo reale

## Visualizzazione degli errori {#error-display}

<PrismExample example="alert" hydrate="visible" locale="it" />

### Inline per singolo campo {#inline-per-field}

Ogni componente `Field.*` renderizza automaticamente il proprio messaggio di errore sotto l'input quando `form.formState.errors[name]` è impostato — legge `fieldState.error` dal `<Controller>` interno e passa il messaggio a `helperText` del controllo MUI (con `error`, `aria-invalid` e `aria-describedby` già collegati). Non è necessario alcun markup aggiuntivo.

### A livello di modulo {#form-level}

Per gli errori root (rifiuti lato server, violazioni di regole di business), usa `<FormAlert>`. È la superficie inline canonica della piattaforma per gli errori a livello di modulo (secondo la policy Error-UX: fallimenti del modulo inline tramite `FormAlert`, eventi in background tramite toast). Il messaggio viene passato come **children**:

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

Prop di `<FormAlert>` (`packages/prism/src/components/alert/alert.tsx`):

| Prop | Tipo | Predefinito | Note |
| ---- | ---- | ----------- | ---- |
| `children` | `ReactNode` | — | Il corpo dell'avviso — qui va il messaggio di errore |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | Intestazione opzionale sopra il messaggio |
| `onClose` | `() => void` | — | Renderizza un pulsante di chiusura (×); dovrebbe azzerare l'errore |
| `autoScroll` | `boolean` | `true` | Scorre l'avviso nella vista al mount (rispetta `prefers-reduced-motion: reduce`, usando `'instant'` anziché `'smooth'`) |
| `sx` | `SxProps` | — | Override degli stili |

Imposta `role="alert"` + `aria-live="assertive"` in modo che gli screen reader annuncino immediatamente il messaggio, ed esegue lo scorrimento automatico nella vista affinché un errore sotto la piega non passi inosservato.

**Errori del modulo inline, non toast** — i toast scompaiono; l'utente ha bisogno che l'errore resti visibile mentre corregge il campo.

### Integrazione della validazione lato server {#server-validation-merging}

Su HTTP, `HttpClient` rifiuta con un semplice `Error` conforme all'interfaccia `HttpRefusalError` (`{ status?, code?, details? }`), mentre `WebSocketClient` / `HttpRemotePeer` ricostruiscono `TitanError` (entrambi espongono i problemi dei campi sotto `details.errors` — un array di elementi `{ path, message, code }`). Usa `errorStatus(e)` da `@omnitron-dev/netron-browser/middleware` affinché il gestore funzioni sia sul trasporto HTTP sia su WebSocket:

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

Gli errori del server per singolo campo confluiscono sul `Field.*` corrispondente esattamente come gli errori lato client — nessun percorso UI dedicato; il campo li renderizza inline.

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
| `isValid` | I valori correnti superano lo schema |
| `isDirty` | Almeno un campo è stato modificato rispetto ai valori predefiniti |
| `isSubmitted` | Il modulo è stato inviato almeno una volta |
| `isSubmitSuccessful` | L'ultimo invio non ha lanciato eccezioni |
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

Lo schema deve accettare la struttura condizionale. `z.discriminatedUnion` è il modo più pulito:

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

`form.trigger(name)` valida un sottoinsieme di campi — permettendoti di abilitare il passaggio a "Avanti" senza effettuare un invio completo. (I componenti degli step leggono lo stato tramite `useFormContext()`, quindi non hanno bisogno di una prop `form`.)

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

Per verifiche del tipo "questa email è già in uso?":

```typescript
const Schema = z.object({
  email: z.string().email()
    .refine(async (email) => !(await isEmailTaken(email)), {
      message: 'Email already taken',
    }),
});
```

Usa `mode: 'onBlur'` — eseguirla a ogni pressione di tasto sovraccaricherebbe il server.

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
- Imposta `aria-describedby` collegandolo al messaggio di aiuto o di errore.
- Imposta `aria-required` quando viene passato `required`.
- Supporta nativamente la navigazione da tastiera.

Per i controlli personalizzati collegati tramite `<Controller>`, segui lo stesso contratto — passa le prop `error` + `helperText` che vengono mappate sugli attributi ARIA.

## Anti-pattern {#anti-patterns}

- **Mescolare campi controllati e non controllati.** Scegli un approccio (`Field.*` è
  controllato tramite react-hook-form) e mantienilo.
- **`mode: 'onChange'` per tutto.** UX fastidiosa; gli utenti vedono gli errori
  prima di finire di digitare. Usa `onTouched` o `onSubmit`.
- **Toast per gli errori del form.** Usa `<FormAlert>` inline (messaggio tramite
  children).
- **Passare un oggetto `error` a `<FormAlert>`.** Non ha una prop `error` —
  passa la stringa del messaggio come children.
- **Aspettarsi che `SchemaProvider` validi o renderizzi i campi.** Fornisce solo
  messaggi localizzati; la validazione resta affidata a `zodResolver`.
- **Validazione HTML5 personalizzata sopra zod.** Scegli zod; gli attributi HTML5
  derivati dallo schema servono solo per l'ergonomia.
- **Rivalidare in modo asincrono a ogni pressione di tasto.** Applica il debounce
  o sposta su `onBlur`.
- **Salvare lo stato del form in uno store globale.** Usa react-hook-form per lo stato
  del form; propaga verso l'alto solo i valori finali inviati.

## Vedi anche {#see-also}

- [Catalogo componenti / Field](./components.md#field) — l'API `Field`
- [Catalogo hook](./hooks-catalog.md) — `usePasswordVisibility`,
  `useFocusTrap`, ecc.
- [Blocchi / AuthBlock](./blocks.md#authblock) — flusso di accesso predefinito
- [Documentazione zod](https://zod.dev/) — definizione degli schema
- [react-hook-form](https://react-hook-form.com/) — gestione dello stato del form
