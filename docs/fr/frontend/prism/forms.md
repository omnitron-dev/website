---
sidebar_position: 5
id: "fr/frontend/prism/forms"
slug: "/fr/docs/frontend/prism/forms"
title: "Formulaires"
description: "Formulaires basés sur des schémas avec react-hook-form + zod + Prism Field."
locale: "fr"
canonicalId: "frontend/prism/forms"
canonicalSha256: "9fd6ac694814f1f2"
---

# Formulaires {#forms}

La couche de formulaires de Prism repose sur **react-hook-form** + **zod**, complétée par un espace de noms `Field` regroupant des composants de saisie liés à RHF ainsi qu'un fournisseur i18n optionnel (`SchemaProvider`) pour la localisation des messages de validation.

Il n'y a **aucune** inférence de champs pilotée par le schéma. Vous écrivez un schéma zod, vous le branchez dans `useForm` via `zodResolver`, puis vous placez les composants `Field.*` référencés par `name`. La validation s'exécute via le résolveur ; chaque `Field` lit sa propre erreur depuis l'état de react-hook-form et l'affiche en ligne.

## Les éléments clés {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="fr" />

1. **Un schéma zod** — la source de vérité pour la structure et la validation, branchée via `zodResolver`.
2. **react-hook-form** — `useForm` + `FormProvider` gèrent l'état du formulaire. Les composants `Field.*` appellent `useFormContext()` en interne ; ils doivent donc être rendus à l'intérieur d'un `<FormProvider>`.
3. **Les composants `Field.*`** — des champs de saisie liés à RHF issus de l'espace de noms `Field`, adressés par `name`.

`Field` est exporté depuis la racine du paquet et depuis le sous-chemin `components`. `zodResolver` provient de `@hookform/resolvers/zod` — il s'agit d'une dépendance de Prism qui n'est **pas** réexportée, importez-la donc directement (c'est le même import qu'utilisent les propres blocs de Prism) :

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
`<FormAlert>` n'accepte pas de prop `error`. Le message constitue ses `children`. Les erreurs de react-hook-form étant des objets `FieldError`, passez `errors.root.message` (une chaîne de caractères) et non l'objet d'erreur lui-même. Voir [Affichage des erreurs](#error-display) ci-dessous.
:::

## Messages de validation localisés (facultatif) {#localized-validation-messages-optional}

`SchemaProvider` ne prend **pas** de prop `schema` et ne pilote **pas** le rendu des champs. Il fournit un contexte i18n — une fonction de traduction `t`, une `locale` et des surcharges optionnelles `messages` — qui génère un ensemble de constructeurs de schémas zod pré-traduits. Récupérez-les avec `useSchema()`, qui retourne `{ t, locale, schema }`, et composez votre schéma de formulaire à partir des helpers `schema.*` afin que les erreurs de validation soient localisées.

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

L'assistant `schema` expose des constructeurs tels que `email()`, `phone()`, `date()` / `dateOptional()`, `boolean()` / `booleanOptional()`, `editor()`, `file()` / `fileOptional()` / `files()`, `url()` / `urlOptional()`, `password()`, `required()`, `sliderRange()`, `nullableInput()` et `confirm()` — chacun acceptant des surcharges de message par appel. Sans bibliothèque i18n, vous pouvez tout de même obtenir les messages anglais par défaut via la fabrique autonome :

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` est la variante qui ne lève pas d'exception — elle retourne `null` en dehors d'un fournisseur, pour les composants susceptibles d'être rendus dans les deux contextes.

## Types de champs {#field-types}

Chaque contrôle est membre de l'espace de noms `Field`. Chaque champ accepte un `name` (le chemin RHF), lit son erreur depuis react-hook-form et affiche le message d'erreur en ligne sous le contrôle. La plupart transmettent les props supplémentaires au composant MUI sous-jacent ; les champs de type texte acceptent également une prop optionnelle `rules` (`RegisterOptions` de react-hook-form) pour une validation en ligne.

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
| `Field.Text` | champ texte | `TextField` MUI ; `type`, `multiline`, `rows` sont transmis |
| `Field.Number` | champ numérique | `min`/`max`/`decimals`/`allowNegative` ; stocke un `number` |
| `Field.Select` | liste déroulante | `options: { value, label, disabled? }[]` + `placeholder` |
| `Field.Checkbox` | case à cocher | `label`, `helperText`, `indeterminate` |
| `Field.Switch` | interrupteur | `label`, `labelPlacement` |
| `Field.Radio` | groupe de boutons radio | `options: { value, label, disabled? }[]`, `row` |
| `Field.Autocomplete` | sélection avec recherche | `options`, `loading`, `noOptionsText` |
| `Field.MultiSelect` | sélection multiple avec puces | `options`, `maxSelections`, `limitTags` |
| `Field.Rating` | notation par étoiles | `showValue` |
| `Field.Slider` | curseur de plage | `showValue`, `unit`, `formatValue` |
| `Field.DatePicker` | sélecteur de date (MUI X) | stocke une chaîne ISO ; `minDate`/`maxDate`/`disablePast` |
| `Field.TimePicker` | sélecteur d'heure (MUI X) | |
| `Field.DateTimePicker` | sélecteur date-heure combiné (MUI X) | |
| `Field.MultiCheckbox` | groupe de cases à cocher | |
| `Field.MultiSwitch` | groupe d'interrupteurs | |
| `Field.Code` | saisie OTP / PIN | `length`, `type` |
| `Field.Upload` | zone de dépôt de fichiers | `multiple`, `thumbnail` ; la valeur est `File`/`File[]`/URL |
| `Field.UploadBox` | boîte de téléversement compacte | |
| `Field.UploadAvatar` | téléversement d'avatar circulaire | |
| `Field.Phone` | téléphone international | `defaultCountry`, `preferredCountries` |
| `Field.CountrySelect` | sélecteur de pays | |
| `Field.Editor` | éditeur de texte riche | repli sur textarea ou personnalisé |
| `Field.CustomEditor` | éditeur sans interface | render-prop |

Pour les en-têtes étroits, donnez au champ une largeur bornée et un libellé accessible. À partir de Prism 0.4.13, le thème tronque une valeur sélectionnée longue avant le chevron dans les deux sens de lecture. Le menu continue d'exposer l'option complète. Conservez les icônes ou puces d'une valeur personnalisée dans son propre élément enfant afin que le déclencheur préserve son alignement sur une ligne.

(Select / Radio / MultiSelect / Autocomplete attendent un tableau `options` ; ils n'acceptent **pas** d'enfants `<MenuItem>`.)

Pour les champs sans enveloppe `Field.*`, descendez au niveau de `<Controller>` (ou `useController`) et câblez le champ manuellement :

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
- **`onSubmit`** — formulaires courts, expérience utilisateur sans friction
- **`onTouched`** — le mode le plus polyvalent ; les utilisateurs ne voient les erreurs qu'après avoir interagi avec un champ
- **`onChange`** — uniquement pour les indicateurs de robustesse de mot de passe ou les aperçus en direct

## Affichage des erreurs {#error-display}

<PrismExample example="alert" hydrate="visible" locale="fr" />

### En ligne par champ {#inline-per-field}

Chaque composant `Field.*` affiche automatiquement son message d'erreur sous le champ lorsque `form.formState.errors[name]` est défini — il lit `fieldState.error` depuis le `<Controller>` interne et injecte le message dans le `helperText` du contrôle MUI (avec `error`, `aria-invalid` et `aria-describedby` câblés). Aucun balisage supplémentaire n'est nécessaire.

### Au niveau du formulaire {#form-level}

Pour les erreurs racines (rejets côté serveur, échecs de règles métier), utilisez `<FormAlert>`. C'est la surface en ligne canonique de la plateforme pour les erreurs au niveau du formulaire (conformément à la politique Error-UX : échecs de formulaire en ligne via `FormAlert`, événements d'arrière-plan via toast). Le message est passé en tant que **children** :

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

Props de `<FormAlert>` (`packages/prism/src/components/alert/alert.tsx`) :

| Prop | Type | Défaut | Notes |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | Le corps de l'alerte — le message d'erreur va ici |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | Titre optionnel au-dessus du message |
| `onClose` | `() => void` | — | Affiche un bouton de fermeture (×) ; doit effacer l'erreur |
| `autoScroll` | `boolean` | `true` | Fait défiler l'alerte dans la vue au montage |
| `sx` | `SxProps` | — | Surcharges de style |

Il définit `role="alert"` + `aria-live="assertive"` afin que les lecteurs d'écran annoncent immédiatement le message, et défile automatiquement dans la vue pour qu'une erreur située sous la ligne de flottaison ne passe pas inaperçue.

**Des erreurs de formulaire en ligne, pas de toasts** — les toasts disparaissent ; l'utilisateur doit garder l'erreur sous les yeux pendant qu'il corrige le champ.

### Fusion de la validation serveur {#server-validation-merging}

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

Les erreurs serveur par champ atterrissent sur le composant `Field.*` correspondant exactement comme les erreurs côté client — aucun chemin d'interface particulier n'est requis ; le champ les affiche en ligne.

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
| ----- | ------- |
| `isSubmitting` | Soumission en cours |
| `isValid` | Les valeurs actuelles satisfont le schéma |
| `isDirty` | Au moins un champ diffère des valeurs par défaut |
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

Le schéma doit accepter la structure conditionnelle. `z.discriminatedUnion` est la manière la plus propre de procéder :

```typescript
const Schema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('admin'), adminScope: z.string() }),
  z.object({ role: z.literal('user') }),
]);
```

### Tableaux de champs {#field-arrays}

Les composants `Field.*` adressent les éléments d'un tableau par chemin d'index (`items.0.label`, `items.1.label`, …) ; ils se composent donc directement avec `useFieldArray` de react-hook-form :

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

`form.trigger(name)` valide un sous-ensemble de champs — ce qui vous permet de conditionner le passage à l'étape « Suivant » sans déclencher une soumission complète. (Les composants d'étape lisent l'état via `useFormContext()`, ils n'ont donc pas besoin de prop `form`.)

## Modèles courants {#patterns}

### Bascule de visibilité du mot de passe {#password-visibility-toggle}

`usePasswordVisibility()` retourne `{ visible, toggle, show, hide, type }` — uniquement l'état et les gestionnaires, **sans** bouton rendu. Fournissez votre propre `IconButton` dans le `endAdornment` du champ et pilotez le `type` du champ depuis le hook :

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

Pour des vérifications du type « cet e-mail est-il déjà utilisé ? » :

```typescript
const Schema = z.object({
  email: z.string().email()
    .refine(async (email) => !(await isEmailTaken(email)), {
      message: 'Email already taken',
    }),
});
```

Utilisez `mode: 'onBlur'` — valider à chaque frappe saturerait le serveur.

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

Pour les contrôles personnalisés câblés via `<Controller>`, respectez le même contrat — passez les props `error` + `helperText` qui correspondent aux attributs ARIA.

## Anti-patrons {#anti-patterns}

- **Mélanger des champs contrôlés et non contrôlés.** Choisissez une approche (`Field.*` est contrôlé via react-hook-form) et tenez-vous-y.
- **`mode: 'onChange'` pour tout.** Expérience utilisateur pénible ; les utilisateurs voient des erreurs avant même d'avoir fini de taper. Utilisez `onTouched` ou `onSubmit`.
- **Utiliser un toast pour les erreurs de formulaire.** Utilisez `<FormAlert>` en ligne (message passé via `children`).
- **Passer un objet `error` à `<FormAlert>`.** Il n'a pas de prop `error` — passez la chaîne du message en tant que `children`.
- **Attendre de `SchemaProvider` qu'il valide ou rende des champs.** Il fournit uniquement des messages localisés ; la validation reste assurée par `zodResolver`.
- **Ajouter une validation HTML5 personnalisée par-dessus zod.** Choisissez zod ; les attributs HTML5 issus du schéma ne servent qu'à l'ergonomie.
- **Relancer une validation asynchrone à chaque frappe.** Utilisez un anti-rebond (debounce) ou passez à `onBlur`.
- **Stocker l'état du formulaire dans un store global.** Utilisez react-hook-form pour l'état du formulaire ; ne remontez que les valeurs finales soumises.

## Voir aussi {#see-also}

- [Catalogue des composants / Field](./components.md#field) — l'API `Field`
- [Catalogue des hooks](./hooks-catalog.md) — `usePasswordVisibility`, `useFocusTrap`, etc.
- [Blocs / AuthBlock](./blocks.md#authblock) — flux de connexion prêt à l'emploi
- [Documentation zod](https://zod.dev/) — écriture de schémas
- [react-hook-form](https://react-hook-form.com/) — gestion de l'état des formulaires
