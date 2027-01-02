---
sidebar_position: 5
id: "fr/frontend/prism/forms"
slug: "/fr/docs/frontend/prism/forms"
title: "Formulaires"
description: "Formulaires pilotés par schéma avec react-hook-form + zod + Prism Field."
locale: "fr"
canonicalId: "frontend/prism/forms"
canonicalSha256: "cade63abbb86f263"
---

# Formulaires {#forms}

La couche de formulaires de Prism repose sur **react-hook-form** + **zod**, accompagnés d'un espace de noms `Field` de composants de saisie liés à RHF et d'un fournisseur i18n optionnel (`SchemaProvider`) pour des messages de validation localisés.

Il n'y a **aucune** inférence de champs pilotée par schéma. Vous écrivez un schéma zod, le connectez à `useForm` via `zodResolver`, puis placez des composants `Field.*` identifiés par `name`. La validation s'exécute via le résolveur ; chaque `Field` lit sa propre erreur depuis l'état de react-hook-form et l'affiche en ligne.

## Les éléments clés {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="fr" />

1. **Un schéma zod** — la source de vérité pour la structure et la validation, connecté via `zodResolver`.
2. **react-hook-form** — `useForm` + `FormProvider` gèrent l'état du formulaire. Les composants `Field.*` appellent `useFormContext()` en interne ; ils doivent donc être rendus à l'intérieur d'un `<FormProvider>`.
3. **Les composants `Field.*`** — des champs liés à RHF issus de l'espace de noms `Field`, identifiés par `name`.

`Field` est exporté depuis la racine du paquet ainsi que depuis le sous-chemin `components`. `zodResolver` provient de `@hookform/resolvers/zod` — il s'agit d'une dépendance de Prism qui n'est **pas** réexportée, importez-le donc directement (c'est le même import qu'utilisent les propres blocs de Prism) :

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

:::note{title="FormAlert reçoit le message via children"}
`<FormAlert>` n'accepte pas de prop `error`. Le message correspond à ses `children`. Les erreurs de react-hook-form sont des objets `FieldError`, passez donc `errors.root.message` (une chaîne de caractères), et non l'objet d'erreur lui-même. Voir [Affichage des erreurs](#error-display) ci-dessous.
:::

## Messages de validation localisés (optionnel) {#localized-validation-messages-optional}

`SchemaProvider` ne prend **pas** de prop `schema` et ne pilote **pas** le rendu des champs. Il fournit un contexte i18n — une fonction de traduction `t`, une `locale` et des surcharges optionnelles `messages` — qui produit un ensemble de constructeurs de schémas zod pré-traduits. Lisez-les avec `useSchema()`, qui retourne `{ t, locale, schema }`, et composez votre schéma de formulaire à partir des assistants `schema.*` afin que les erreurs de validation soient localisées.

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

L'assistant `schema` expose des constructeurs tels que `email()`, `phone()`, `date()` / `dateOptional()`, `boolean()` / `booleanOptional()`, `editor()`, `file()` / `fileOptional()` / `files()`, `url()` / `urlOptional()`, `password()`, `required()`, `sliderRange()`, `nullableInput()` et `confirm()` — chacun acceptant des surcharges de messages par appel. Sans bibliothèque i18n, vous pouvez tout de même obtenir les messages anglais par défaut via la fabrique autonome :

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` est la variante qui ne lève pas d'exception — elle retourne `null` en dehors d'un fournisseur, pour les composants susceptibles d'être rendus dans les deux contextes.

## Types de champs {#field-types}

Chaque contrôle est membre de l'espace de noms `Field`. Chaque champ prend un `name` (le chemin RHF), lit son erreur depuis react-hook-form et affiche le message d'erreur en ligne sous le contrôle. La plupart transmettent les props supplémentaires au composant MUI sous-jacent ; les champs de type texte acceptent également une prop optionnelle `rules` (`RegisterOptions` de react-hook-form) pour une validation en ligne.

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

L'espace de noms complet (`packages/prism/src/components/field/index.ts`) :

| Membre | Composant | Notes |
| ------ | --------- | ----- |
| `Field.Text` | champ texte | `TextField` MUI ; `type`, `multiline`, `rows` sont transmis directement |
| `Field.Number` | champ numérique | `min`/`max`/`decimals`/`allowNegative` ; stocke un `number` |
| `Field.Select` | liste déroulante | `options: { value, label, disabled? }[]` + `placeholder` ; utilise le wrapper `TextField` de Prism qui réinitialise le focus et fusionne `slotProps.formHelperText` / `slotProps.select` sous forme d'objet ou de fonction |
| `Field.Checkbox` | case à cocher | `label`, `helperText`, `indeterminate` |
| `Field.Switch` | interrupteur | `label`, `labelPlacement` |
| `Field.Radio` | groupe radio | `options: { value, label, disabled? }[]`, `row` |
| `Field.Autocomplete` | sélection avec recherche | `options`, `loading`, `noOptionsText`, plus `disablePortal` et `slotProps` (par ex. `slotProps={{ popper: { container: () => paperRef.current } }}` pour conserver les popups dans l'arbre d'accessibilité des boîtes de dialogue modales ; également importable directement sous le nom `FieldAutocomplete` depuis `@omnitron-dev/prism/components`) |
| `Field.MultiSelect` | sélection multiple avec puces | `options`, `maxSelections`, `limitTags` |
| `Field.Rating` | notation par étoiles | `showValue` |
| `Field.Slider` | curseur de plage | `showValue`, `unit`, `formatValue` |
| `Field.DatePicker` | sélecteur de date (MUI X) | stocke une chaîne ISO ; `minDate`/`maxDate`/`disablePast` (`PrismDatePicker`/`PrismTimePicker`/`PrismDateTimePicker` attendent la fermeture de la boîte de dialogue mobile avant de restaurer le focus, ignorent les changements de vue tardifs lors de la fermeture et empêchent les verdicts `onValidityChange` obsolètes) |
| `Field.TimePicker` | sélecteur d'heure (MUI X) | |
| `Field.DateTimePicker` | sélecteur date-heure combiné (MUI X) | |
| `Field.MultiCheckbox` | groupe de cases à cocher | |
| `Field.MultiSwitch` | groupe d'interrupteurs | |
| `Field.Code` | saisie OTP / PIN | `length`, `type` |
| `Field.Upload` | zone de dépôt de fichiers | `multiple`, `thumbnail` ; la valeur est `File`/`File[]`/URL ; gère une URL d'objet par `File` actif (révoquée lors du remplacement, de la suppression ou du démontage), ignore les dépôts asynchrones obsolètes ou en attente lors d'un `form.reset()` ou de changements d'état, efface les sélections natives `<input type="file">` obsolètes lors d'un `reset()`, d'une suppression de fichier ou de dépôts rejetés correspondants (afin que le même chemin de fichier puisse être resélectionné au clavier ou au pointeur sans perturber les fichiers conservés), et affiche **Remove all** avec `type="button"` afin de ne jamais soumettre un `<form>` englobant. Importez `FieldUpload`, `FieldUploadBox` et `FieldUploadAvatar` depuis `@omnitron-dev/prism/components/field/upload` pour exclure les sélecteurs de date/heure et les bundles d'éditeur. |
| `Field.UploadBox` | boîte de téléversement compacte | Partage le même cycle de vie d'URL d'objet, la protection contre les dépôts obsolètes et le nettoyage de l'input natif lors de `reset()`/suppression/rejet |
| `Field.UploadAvatar` | téléversement d'avatar circulaire | Partage le même cycle de vie d'URL d'objet, la protection contre les dépôts obsolètes et le nettoyage de l'input natif lors de `reset()`/suppression/rejet |
| `Field.Phone` | téléphone international | `defaultCountry`, `preferredCountries` |
| `Field.CountrySelect` | sélecteur de pays | |
| `Field.Editor` | éditeur de texte riche | zone de texte de repli ou personnalisé |
| `Field.CustomEditor` | éditeur headless | render-prop |

Pour les en-têtes étroits, donnez au champ une largeur bornée et un libellé accessible. À partir de Prism 0.4.13, le thème tronque une valeur sélectionnée longue avant le chevron dans les deux sens de lecture. Le menu continue d'exposer l'option complète. Conservez les icônes ou les puces d'une valeur personnalisée dans leur propre élément enfant afin que le déclencheur préserve son alignement en ligne.

(Select / Radio / MultiSelect / Autocomplete prennent un tableau `options` ; ils n'acceptent **pas** d'enfants `<MenuItem>`.)

Pour les champs sans wrapper `Field.*`, passez à `<Controller>` (ou `useController`) et connectez le champ manuellement :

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

## Modes de validation {#validation-modes}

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

Recommandations :
- **`onSubmit`** — formulaires courts, expérience utilisateur fluide sans friction
- **`onTouched`** — usage le plus courant ; les utilisateurs ne voient les erreurs qu'après avoir interagi avec un champ
- **`onChange`** — uniquement pour les cas d'indicateur de robustesse de mot de passe ou d'aperçu en direct

## Affichage des erreurs {#error-display}

<PrismExample example="alert" hydrate="visible" locale="fr" />

### Erreurs en ligne par champ {#inline-per-field}

Chaque composant `Field.*` affiche automatiquement son message d'erreur sous le champ lorsque `form.formState.errors[name]` est défini — il lit `fieldState.error` depuis le `<Controller>` interne et injecte le message dans le `helperText` du contrôle MUI (avec `error`, `aria-invalid` et `aria-describedby` câblés). Aucun balisage supplémentaire n'est nécessaire.

### Au niveau du formulaire {#form-level}

Pour les erreurs racine (rejets côté serveur, échecs de règles métier), utilisez `<FormAlert>`. C'est la surface en ligne canonique de la plateforme pour les erreurs au niveau du formulaire (selon la politique Error-UX : les échecs de formulaire en ligne via `FormAlert`, les événements d'arrière-plan via toast). Le message est passé en tant que **children** :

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

Props de `<FormAlert>` (`packages/prism/src/components/alert/alert.tsx`) :

| Prop | Type | Défaut | Notes |
| ---- | ---- | ------ | ----- |
| `children` | `ReactNode` | — | Le corps de l'alerte — le message d'erreur va ici |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | Titre optionnel au-dessus du message |
| `onClose` | `() => void` | — | Affiche un bouton de fermeture (×) ; doit effacer l'erreur |
| `autoScroll` | `boolean` | `true` | Fait défiler l'alerte dans la zone visible au montage (respecte `prefers-reduced-motion: reduce`, en utilisant `'instant'` au lieu de `'smooth'`) |
| `sx` | `SxProps` | — | Surcharges de style |

Il définit `role="alert"` + `aria-live="assertive"` afin que les lecteurs d'écran annoncent immédiatement le message, et fait automatiquement défiler la page vers l'alerte pour qu'une erreur située sous la ligne de flottaison ne passe pas inaperçue.

**Des erreurs de formulaire en ligne, pas de toasts** — les toasts disparaissent ; l'utilisateur a besoin que l'erreur reste visible pendant qu'il corrige le champ.

### Fusion de la validation serveur {#server-validation-merging}

En HTTP, `HttpClient` rejette avec une `Error` simple correspondant à l'interface `HttpRefusalError` (`{ status?, code?, details? }`), tandis que `WebSocketClient` / `HttpRemotePeer` reconstruisent `TitanError` (tous deux exposent les problèmes de champs sous `details.errors` — un tableau d'éléments `{ path, message, code }`). Utilisez `errorStatus(e)` depuis `@omnitron-dev/netron-browser/middleware` afin que le gestionnaire fonctionne sur les deux transports HTTP et WebSocket :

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

Les erreurs serveur par champ atterrissent sur le `Field.*` correspondant exactement comme les erreurs côté client — aucun chemin d'interface spécial ; le champ les affiche en ligne.

## État de soumission {#submit-state}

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

| État | Signification |
| ---- | ------------- |
| `isSubmitting` | Soumission en cours |
| `isValid` | Les valeurs actuelles satisfont le schéma |
| `isDirty` | Au moins un champ a changé par rapport aux valeurs par défaut |
| `isSubmitted` | Le formulaire a été soumis au moins une fois |
| `isSubmitSuccessful` | La dernière soumission n'a pas levé d'erreur |
| `submitCount` | Nombre total de soumissions |

## Formulaires dynamiques {#dynamic-forms}

### Champs conditionnels {#conditional-fields}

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

Le schéma doit accepter la structure conditionnelle. `z.discriminatedUnion` est l'approche la plus propre :

```typescript
const Schema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('admin'), adminScope: z.string() }),
  z.object({ role: z.literal('user') }),
]);
```

### Tableaux de champs {#field-arrays}

Les composants `Field.*` adressent les éléments d'un tableau par chemin d'index (`items.0.label`, `items.1.label`, …), ce qui leur permet de se composer directement avec `useFieldArray` de react-hook-form :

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

Le schéma pour le tableau :

```typescript
items: z.array(z.object({
  label: z.string().min(1),
  value: z.string().min(1),
})).min(1, 'At least one item required').max(10),
```

## Assistants multi-étapes {#multi-step-wizards}

<PrismExample example="stepper" hydrate="visible" locale="fr" />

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

`form.trigger(name)` valide un sous-ensemble — vous permettant de conditionner le passage à « Suivant » sans déclencher une soumission complète. (Les composants d'étape lisent l'état via `useFormContext()`, ils n'ont donc besoin d'aucune prop `form`.)

## Modèles courants {#patterns}

### Bascule de visibilité du mot de passe {#password-visibility-toggle}

`usePasswordVisibility()` retourne `{ visible, toggle, show, hide, type }` — uniquement l'état et les gestionnaires, **aucun** bouton rendu. Fournissez votre propre `IconButton` dans le `endAdornment` du champ et pilotez le `type` de l'entrée à partir du hook :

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

### Validation asynchrone de champ {#async-field-validation}

Pour les vérifications du type « cet e-mail est-il déjà pris ? » :

```typescript
const Schema = z.object({
  email: z.string().email()
    .refine(async (email) => !(await isEmailTaken(email)), {
      message: 'Email already taken',
    }),
});
```

Utilisez `mode: 'onBlur'` — valider à chaque frappe surchargerait le serveur.

### Soumission optimiste {#optimistic-submit}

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

## Accessibilité {#accessibility}

Chaque `Field.*` :
- Possède un `<label>` programmatique (via `TextField` / `FormControlLabel` de MUI).
- Définit `aria-invalid` lorsqu'il est en état d'erreur.
- Définit `aria-describedby` pointant vers le message d'aide ou d'erreur.
- Définit `aria-required` lorsque `required` est passé.
- Prend en charge nativement la navigation au clavier.

Pour les contrôles personnalisés connectés via `<Controller>`, respectez le même contrat — passez les props `error` + `helperText` qui correspondent aux attributs ARIA.

## Anti-modèles {#anti-patterns}

- **Mélanger des champs contrôlés et non contrôlés.** Choisissez une approche (`Field.*` est
  contrôlé via react-hook-form) et tenez-vous-y.
- **Utiliser `mode: 'onChange'` pour tout.** Expérience utilisateur irritante ; les utilisateurs voient les erreurs
  avant d'avoir fini de taper. Utilisez `onTouched` ou `onSubmit`.
- **Utiliser des notifications toast pour les erreurs de formulaire.** Utilisez `<FormAlert>` en ligne (message transmis via
  les enfants).
- **Passer un objet `error` à `<FormAlert>`.** Il ne possède pas de prop `error`
  — passez la chaîne du message comme enfant.
- **Attendre de `SchemaProvider` qu'il valide ou affiche les champs.** Il fournit
  uniquement des messages localisés ; la validation reste assurée par `zodResolver`.
- **Ajouter une validation HTML5 personnalisée par-dessus zod.** Choisissez zod ; les attributs HTML5
  issus du schéma servent uniquement à l'ergonomie.
- **Relancer une validation asynchrone à chaque frappe.** Appliquez un anti-rebond ou déplacez-la vers
  `onBlur`.
- **Stocker l'état du formulaire dans un store global.** Utilisez react-hook-form pour l'état
  du formulaire ; ne remontez que les valeurs finales soumises.

## Voir aussi {#see-also}

- [Catalogue des composants / Field](./components.md#field) — l'API `Field`
- [Catalogue des hooks](./hooks-catalog.md) — `usePasswordVisibility`,
  `useFocusTrap`, etc.
- [Blocs / AuthBlock](./blocks.md#authblock) — parcours de connexion prêt à l'emploi
- [Documentation de zod](https://zod.dev/) — rédaction de schémas
- [react-hook-form](https://react-hook-form.com/) — gestion de l'état des formulaires
