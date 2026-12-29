---
sidebar_position: 5
id: "es/frontend/prism/forms"
slug: "/es/docs/frontend/prism/forms"
title: "Formularios"
description: "Formularios con conocimiento de esquema usando react-hook-form + zod + Prism Field."
locale: "es"
canonicalId: "frontend/prism/forms"
canonicalSha256: "96380bbf404ee6ee"
---

# Formularios {#forms}

La capa de formularios de Prism está basada en **react-hook-form** + **zod**, más un espacio de nombres `Field` con componentes de entrada enlazados a RHF y un proveedor opcional de i18n (`SchemaProvider`) para mensajes de validación localizados.

**No** existe inferencia de campos basada en esquemas. Escribes un esquema de zod, lo conectas a `useForm` mediante `zodResolver` y colocas componentes `Field.*` direccionados por `name`. La validación se ejecuta a través del resolver; cada `Field` lee su propio error del estado de react-hook-form y lo renderiza en línea.

## Las piezas {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="es" />

1. **Un esquema de zod** — la fuente de verdad para la estructura y la validación, conectado mediante `zodResolver`.
2. **react-hook-form** — `useForm` + `FormProvider` gestionan el estado del formulario. Los componentes `Field.*` llaman internamente a `useFormContext()`, por lo que deben renderizarse dentro de un `<FormProvider>`.
3. **Componentes `Field.*`** — entradas enlazadas a RHF del espacio de nombres `Field`, direccionadas por `name`.

`Field` se exporta desde la raíz del paquete y desde la subruta `components`. `zodResolver` proviene de `@hookform/resolvers/zod` — es una dependencia de Prism pero **no** se reexporta, así que impórtalo directamente (es la misma importación que usan los propios bloques de Prism):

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

:::note{title="FormAlert recibe el mensaje como children"}
`<FormAlert>` no acepta una prop `error`. El mensaje es su `children`. Los errores de react-hook-form son objetos `FieldError`, así que pasa `errors.root.message` (una cadena), no el objeto de error en sí. Consulta [Visualización de errores](#error-display) más abajo.
:::

## Mensajes de validación localizados (opcional) {#localized-validation-messages-optional}

`SchemaProvider` **no** recibe una prop `schema` y **no** controla el renderizado de campos. Proporciona un contexto de i18n — una función de traducción `t`, un `locale` y sobrescrituras opcionales de `messages` — que genera un conjunto de constructores de esquemas de zod pretraducidos. Léelos con `useSchema()`, que devuelve `{ t, locale, schema }`, y compón el esquema de tu formulario a partir de los helpers `schema.*` para que los errores de validación salgan localizados.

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

El helper `schema` expone constructores como `email()`, `phone()`, `date()` / `dateOptional()`, `boolean()` / `booleanOptional()`, `editor()`, `file()` / `fileOptional()` / `files()`, `url()` / `urlOptional()`, `password()`, `required()`, `sliderRange()`, `nullableInput()` y `confirm()` — cada uno aceptando sobrescrituras de mensajes por llamada. Sin una biblioteca de i18n aún puedes obtener los mensajes predeterminados en inglés mediante la fábrica independiente:

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` es la variante que no lanza excepciones — devuelve `null` fuera de un proveedor, para componentes que puedan renderizarse de cualquiera de las dos formas.

## Tipos de campo {#field-types}

Cada control es un miembro del espacio de nombres `Field`. Cada campo recibe un `name` (la ruta de RHF), lee su error desde react-hook-form y renderiza el mensaje de error en línea debajo del control. La mayoría reenvían las props adicionales al componente MUI subyacente; los campos de tipo texto también aceptan una prop opcional `rules` (`RegisterOptions` de react-hook-form) para validación en línea.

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

El espacio de nombres completo (`packages/prism/src/components/field/index.ts`):

| Miembro | Componente | Notas |
| ------- | ---------- | ----- |
| `Field.Text` | entrada de texto | `TextField` de MUI; `type`, `multiline`, `rows` se reenvían |
| `Field.Number` | entrada numérica | `min`/`max`/`decimals`/`allowNegative`; almacena un `number` |
| `Field.Select` | lista desplegable | `options: { value, label, disabled? }[]` + `placeholder` |
| `Field.Checkbox` | casilla de verificación | `label`, `helperText`, `indeterminate` |
| `Field.Switch` | interruptor | `label`, `labelPlacement` |
| `Field.Radio` | grupo de botones de opción | `options: { value, label, disabled? }[]`, `row` |
| `Field.Autocomplete` | selector con búsqueda | `options`, `loading`, `noOptionsText` |
| `Field.MultiSelect` | selección múltiple con chips | `options`, `maxSelections`, `limitTags` |
| `Field.Rating` | calificación con estrellas | `showValue` |
| `Field.Slider` | control deslizante de rango | `showValue`, `unit`, `formatValue` |
| `Field.DatePicker` | selector de fecha (MUI X) | almacena cadena ISO; `minDate`/`maxDate`/`disablePast` |
| `Field.TimePicker` | selector de hora (MUI X) | |
| `Field.DateTimePicker` | selector combinado de fecha y hora (MUI X) | |
| `Field.MultiCheckbox` | grupo de casillas de verificación | |
| `Field.MultiSwitch` | grupo de interruptores | |
| `Field.Code` | entrada de OTP / PIN | `length`, `type` |
| `Field.Upload` | carga por zona de arrastre | `multiple`, `thumbnail`; el valor es `File`/`File[]`/URL; gestiona una URL de objeto por cada `File` activo (revocándola al reemplazar/eliminar/desmontar) y descarta soltados asíncronos obsoletos tras cambios en el formulario/campo/valor/estado deshabilitado |
| `Field.UploadBox` | caja de carga compacta | Comparte el mismo ciclo de vida de URL de objeto y protección contra soltados obsoletos |
| `Field.UploadAvatar` | carga de avatar circular | Comparte el mismo ciclo de vida de URL de objeto y protección contra soltados obsoletos |
| `Field.Phone` | teléfono internacional | `defaultCountry`, `preferredCountries` |
| `Field.CountrySelect` | selector de país | |
| `Field.Editor` | editor de texto enriquecido | alternativa de textarea o personalizado |
| `Field.CustomEditor` | editor headless | render-prop |

Para encabezados estrechos, asigna al campo un ancho acotado y una etiqueta accesible.
Desde Prism 0.4.13, el tema trunca un valor seleccionado largo antes del chevrón en ambas direcciones de lectura. El menú sigue mostrando la opción completa. Mantén los iconos o chips de un valor personalizado dentro de su propio elemento hijo para que el disparador conserve su disposición de línea.

(Select / Radio / MultiSelect / Autocomplete reciben un arreglo `options`; **no** reciben hijos `<MenuItem>`.)

Para entradas sin un envoltorio `Field.*`, recurre a `<Controller>` (o `useController`) y conecta el campo manualmente:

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

## Modos de validación {#validation-modes}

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

Recomendaciones:
- **`onSubmit`** — formularios cortos, experiencia de usuario de baja fricción
- **`onTouched`** — el más versátil para uso general; los usuarios ven los errores solo después de interactuar con un campo
- **`onChange`** — solo para medidores de seguridad de contraseña o casos de vista previa en vivo

## Visualización de errores {#error-display}

<PrismExample example="alert" hydrate="visible" locale="es" />

### En línea por campo {#inline-per-field}

Cada componente `Field.*` renderiza automáticamente su mensaje de error debajo de la entrada cuando `form.formState.errors[name]` está definido — lee `fieldState.error` del `<Controller>` interno y pasa el mensaje al `helperText` del control MUI (con `error`, `aria-invalid` y `aria-describedby` conectados). No hace falta marcado adicional.

### A nivel de formulario {#form-level}

Para errores de raíz (rechazos del servidor, fallos de reglas de negocio), usa `<FormAlert>`. Es la superficie en línea canónica de la plataforma para errores a nivel de formulario (según la política de Error-UX: fallos de formulario en línea mediante `FormAlert`, eventos en segundo plano mediante toast). El mensaje se pasa como **children**:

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

Props de `<FormAlert>` (`packages/prism/src/components/alert/alert.tsx`):

| Prop | Tipo | Valor predeterminado | Notas |
| ---- | ---- | -------------------- | ----- |
| `children` | `ReactNode` | — | El cuerpo de la alerta — el mensaje de error va aquí |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | Encabezado opcional sobre el mensaje |
| `onClose` | `() => void` | — | Renderiza un botón de cierre (×); debe limpiar el error |
| `autoScroll` | `boolean` | `true` | Desplaza la alerta a la vista al montarse |
| `sx` | `SxProps` | — | Sobrescrituras de estilo |

Establece `role="alert"` + `aria-live="assertive"` para que los lectores de pantalla anuncien el mensaje de inmediato, y se desplaza automáticamente a la vista para que un error debajo del pliegue no pase desapercibido.

**Errores de formulario en línea, no toasts** — los toasts desaparecen; el usuario necesita que el error siga visible mientras corrige el campo.

### Fusión de validaciones del servidor {#server-validation-merging}

Los errores de RPC del navegador llegan como `TitanError` / `NetronError` (con `code`, `httpStatus` y `details`, donde los errores de validación del servidor incluyen `details.validationErrors` — un arreglo de elementos `{ path, message, code }`):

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

Los errores del servidor por campo recaen en el `Field.*` correspondiente exactamente igual que los errores del cliente — sin ruta de interfaz especial; el campo los renderiza en línea.

## Estado del envío {#submit-state}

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

| Estado | Significado |
| ------ | ----------- |
| `isSubmitting` | Envío en curso |
| `isValid` | Los valores actuales pasan el esquema |
| `isDirty` | Al menos un campo cambió respecto a los valores predeterminados |
| `isSubmitted` | El formulario se ha enviado al menos una vez |
| `isSubmitSuccessful` | El último envío no lanzó una excepción |
| `submitCount` | Total de envíos |

## Formularios dinámicos {#dynamic-forms}

### Campos condicionales {#conditional-fields}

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

El esquema debe aceptar la estructura condicional. `z.discriminatedUnion` es la forma limpia de hacerlo:

```typescript
const Schema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('admin'), adminScope: z.string() }),
  z.object({ role: z.literal('user') }),
]);
```

### Arreglos de campos {#field-arrays}

Los componentes `Field.*` direccionan elementos de arreglos por ruta de índice (`items.0.label`, `items.1.label`, …), por lo que se componen directamente con `useFieldArray` de react-hook-form:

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

El esquema para el arreglo:

```typescript
items: z.array(z.object({
  label: z.string().min(1),
  value: z.string().min(1),
})).min(1, 'At least one item required').max(10),
```

## Asistentes multipaso {#multi-step-wizards}

<PrismExample example="stepper" hydrate="visible" locale="es" />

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

`form.trigger(name)` valida un subconjunto — lo que te permite habilitar "Siguiente" sin comprometerte a un envío completo. (Los componentes de cada paso leen el estado mediante `useFormContext()`, por lo que no necesitan ninguna prop `form`.)

## Patrones {#patterns}

### Alternar visibilidad de la contraseña {#password-visibility-toggle}

`usePasswordVisibility()` devuelve `{ visible, toggle, show, hide, type }` — solo estado y manejadores, **sin** botón renderizado. Proporciona tu propio `IconButton` en el `endAdornment` del campo y controla el `type` de la entrada desde el hook:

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

### Validación asíncrona de campos {#async-field-validation}

Para comprobaciones como "¿este correo ya está en uso?":

```typescript
const Schema = z.object({
  email: z.string().email()
    .refine(async (email) => !(await isEmailTaken(email)), {
      message: 'Email already taken',
    }),
});
```

Usa `mode: 'onBlur'` — validar en cada pulsación de tecla saturaría el servidor.

### Envío optimista {#optimistic-submit}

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

## Accesibilidad {#accessibility}

Cada `Field.*`:
- Tiene una etiqueta `<label>` programática (mediante `TextField` / `FormControlLabel` de MUI).
- Establece `aria-invalid` cuando está en estado de error.
- Establece `aria-describedby` enlazando al mensaje de ayuda o error.
- Establece `aria-required` cuando se pasa `required`.
- Admite navegación por teclado de forma nativa.

Para controles personalizados conectados mediante `<Controller>`, sigue el mismo contrato — pasa props `error` + `helperText` que se asignen a atributos ARIA.

## Antipatrones {#anti-patterns}

- **Mezclar campos controlados y no controlados.** Elige uno (`Field.*` es controlado mediante react-hook-form) y mantente en él.
- **`mode: 'onChange'` para todo.** Mala experiencia de usuario; los usuarios ven errores antes de terminar de escribir. Usa `onTouched` u `onSubmit`.
- **Usar toast para errores de formulario.** Usa `<FormAlert>` en línea (mensaje mediante `children`).
- **Pasar un objeto `error` a `<FormAlert>`.** No tiene prop `error` — pasa la cadena del mensaje como `children`.
- **Esperar que `SchemaProvider` valide o renderice campos.** Solo suministra mensajes localizados; la validación sigue haciéndola `zodResolver`.
- **Validación HTML5 personalizada encima de zod.** Elige zod; los atributos HTML5 derivados del esquema son solo por ergonomía.
- **Revalidar de forma asíncrona en cada pulsación de tecla.** Aplica debounce o muévelo a `onBlur`.
- **Almacenar el estado del formulario en un store global.** Usa react-hook-form para el estado del formulario; eleva únicamente los valores finales enviados.

## Véase también {#see-also}

- [Catálogo de componentes / Field](./components.md#field) — la API de `Field`
- [Catálogo de hooks](./hooks-catalog.md) — `usePasswordVisibility`, `useFocusTrap`, etc.
- [Bloques / AuthBlock](./blocks.md#authblock) — flujo de inicio de sesión preconstruido
- [Documentación de zod](https://zod.dev/) — creación de esquemas
- [react-hook-form](https://react-hook-form.com/) — gestión de estado de formularios
