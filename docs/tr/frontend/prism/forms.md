---
sidebar_position: 5
id: "tr/frontend/prism/forms"
slug: "/tr/docs/frontend/prism/forms"
title: "Formlar"
description: "react-hook-form + zod + Prism Field ile şema farkındalıklı formlar."
locale: "tr"
canonicalId: "frontend/prism/forms"
canonicalSha256: "3e8bbad2dce88ade"
---

# Formlar {#forms}

Prism'in form katmanı **react-hook-form** + **zod**, ayrıca RHF'ye bağlı girdi bileşenlerinden oluşan bir `Field` ad alanı ve yerelleştirilmiş doğrulama mesajları için isteğe bağlı bir i18n sağlayıcısından (`SchemaProvider`) oluşur.

Şema güdümlü alan çıkarımı **yoktur**. Bir zod şeması yazar, bunu `zodResolver` aracılığıyla `useForm` içine bağlar ve `name` ile adreslenen `Field.*` bileşenlerini yerleştirirsiniz. Doğrulama çözümleyici (resolver) üzerinden çalışır; her `Field`, kendi hatasını react-hook-form durumundan okur ve satır içi olarak işler.

## Parçalar {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="tr" />

1. **Bir zod şeması** — yapı + doğrulama için tek gerçeklik kaynağıdır ve `zodResolver` aracılığıyla bağlanır.
2. **react-hook-form** — `useForm` + `FormProvider` form durumunun sahibidir. `Field.*` bileşenleri dahili olarak `useFormContext()` çağırır, bu nedenle bir `<FormProvider>` içinde işlenmelidirler.
3. **`Field.*` bileşenleri** — `Field` ad alanından gelen ve `name` ile adreslenen RHF'ye bağlı girdilerdir.

`Field`, paket kökünden ve `components` alt yolundan dışa aktarılır. `zodResolver` ise `@hookform/resolvers/zod` paketinden gelir — Prism'in bir bağımlılığıdır ancak yeniden dışa **aktarılmaz**, bu yüzden doğrudan içe aktarın (Prism'in kendi blokları da aynı içe aktarmayı kullanır):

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

:::note{title="FormAlert mesajı children olarak alır"}
`<FormAlert>`, bir `error` prop'u kabul etmez. Mesaj onun `children` içeriğidir. react-hook-form hataları `FieldError` nesneleridir; bu yüzden hata nesnesinin kendisini değil, `errors.root.message` değerini (bir dize) geçirin. Aşağıdaki [Hata gösterimi](#error-display) bölümüne bakın.
:::

## Yerelleştirilmiş doğrulama mesajları (isteğe bağlı) {#localized-validation-messages-optional}

`SchemaProvider`, bir `schema` prop'u **almaz** ve alan işlemeyi **yönetmez**. Bir çeviri işlevi `t`, bir `locale` ve isteğe bağlı `messages` geçersiz kılmaları içeren bir i18n bağlamı sağlar; bu bağlam da önceden çevrilmiş bir dizi zod şema oluşturucu üretir. Bunları `{ t, locale, schema }` döndüren `useSchema()` ile okuyun ve doğrulama hatalarının yerelleştirilmiş çıkması için form şemanızı `schema.*` yardımcılarından oluşturun.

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

`schema` yardımcısı `email()`, `phone()`, `date()` / `dateOptional()`, `boolean()` / `booleanOptional()`, `editor()`, `file()` / `fileOptional()` / `files()`, `url()` / `urlOptional()`, `password()`, `required()`, `sliderRange()`, `nullableInput()` ve `confirm()` gibi oluşturucuları sunar — her biri çağrı başına mesaj geçersiz kılmalarını kabul eder. Bir i18n kütüphanesi olmadan da tek başına fabrika işlevi üzerinden varsayılan İngilizce mesajları alabilirsiniz:

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()`, hata fırlatmayan varyanttır — her iki şekilde de işlenebilen bileşenler için bir sağlayıcı dışında `null` döndürür.

## Alan türleri {#field-types}

Her denetim, `Field` ad alanının bir üyesidir. Her alan bir `name` (RHF yolu) alır, hatasını react-hook-form'dan okur ve hata mesajını denetimin altında satır içi olarak işler. Çoğu, fazladan prop'ları altta yatan MUI bileşenine aktarır; metin benzeri alanlar satır içi doğrulama için isteğe bağlı bir `rules` prop'unu (react-hook-form `RegisterOptions`) da kabul eder.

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

Tam ad alanı (`packages/prism/src/components/field/index.ts`):

| Üye | Bileşen | Notlar |
| --- | ------- | ------ |
| `Field.Text` | metin girdisi | MUI `TextField`; `type`, `multiline`, `rows` doğrudan aktarılır |
| `Field.Number` | sayısal girdi | `min`/`max`/`decimals`/`allowNegative`; bir `number` saklar |
| `Field.Select` | açılır liste | `options: { value, label, disabled? }[]` + `placeholder` |
| `Field.Checkbox` | onay kutusu | `label`, `helperText`, `indeterminate` |
| `Field.Switch` | anahtar | `label`, `labelPlacement` |
| `Field.Radio` | radyo düğmesi grubu | `options: { value, label, disabled? }[]`, `row` |
| `Field.Autocomplete` | aranabilir seçici | `options`, `loading`, `noOptionsText`, ayrıca `disablePortal` ve `slotProps` (örneğin açılır pencereleri modal iletişim kutusu erişilebilirlik ağaçlarının içinde tutmak için `slotProps={{ popper: { container: () => paperRef.current } }}`; ayrıca `@omnitron-dev/prism/components` üzerinden `FieldAutocomplete` olarak doğrudan içe aktarılabilir) |
| `Field.MultiSelect` | chipli çoklu seçici | `options`, `maxSelections`, `limitTags` |
| `Field.Rating` | yıldız derecelendirmesi | `showValue` |
| `Field.Slider` | aralık kaydırıcısı | `showValue`, `unit`, `formatValue` |
| `Field.DatePicker` | tarih seçici (MUI X) | ISO dizesi saklar; `minDate`/`maxDate`/`disablePast` (`PrismDatePicker`/`PrismTimePicker`/`PrismDateTimePicker` odağı geri yüklemeden önce mobil iletişim kutusunun kapanmasını bekler, geç gelen kapatma görünüm değişikliklerini yok sayar ve eski `onValidityChange` kararlarını önler) |
| `Field.TimePicker` | saat seçici (MUI X) | |
| `Field.DateTimePicker` | birleşik tarih-saat (MUI X) | |
| `Field.MultiCheckbox` | onay kutusu grubu | |
| `Field.MultiSwitch` | anahtar grubu | |
| `Field.Code` | OTP / PIN girdisi | `length`, `type` |
| `Field.Upload` | sürükle-bırak yükleme | `multiple`, `thumbnail`; değer `File`/`File[]`/URL türündedir; her canlı `File` için tek bir nesne URL'si yönetir (değiştirme/kaldırma/unmount sırasında iptal eder) ve form/alan/değer/devre dışı değişikliklerinden sonra geçerliliğini yitirmiş eşzamansız bırakmaları atar. Tarih/saat seçicilerini ve düzenleyici paketlerini dışarıda bırakmak için `FieldUpload`, `FieldUploadBox` ve `FieldUploadAvatar` bileşenlerini `@omnitron-dev/prism/components/field/upload` üzerinden içe aktarın. |
| `Field.UploadBox` | kompakt yükleme kutusu | Aynı nesne URL'si yaşam döngüsünü ve geçersiz bırakma korumasını paylaşır |
| `Field.UploadAvatar` | dairesel avatar yükleme | Aynı nesne URL'si yaşam döngüsünü ve geçersiz bırakma korumasını paylaşır |
| `Field.Phone` | uluslararası telefon | `defaultCountry`, `preferredCountries` |
| `Field.CountrySelect` | ülke seçici | |
| `Field.Editor` | zengin metin düzenleyici | textarea yedeği veya özel |
| `Field.CustomEditor` | başsız (headless) düzenleyici | render-prop |

Dar başlıklar için alana sınırlı bir genişlik ve erişilebilir bir etiket verin.
Prism 0.4.13 sürümünden itibaren tema, uzun bir seçili değeri her iki okuma yönünde de açılır ok (chevron) işaretinden önce kısaltır. Menü yine de tam seçeneği gösterir. Tetikleyicinin satır düzenini koruması için özel bir değere ait simgeleri veya chipleri kendi alt öğesi içinde tutun.

(Select / Radio / MultiSelect / Autocomplete bir `options` dizisi alır; `<MenuItem>` alt öğeleri **almazlar**.)

`Field.*` sarmalayıcısı olmayan girdiler için `<Controller>` (veya `useController`) kullanımına inin ve alanı manuel olarak bağlayın:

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

## Doğrulama modları {#validation-modes}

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

Öneriler:
- **`onSubmit`** — kısa formlar, düşük sürtünmeli UX
- **`onTouched`** — çoğu genel amaçlı kullanım için; kullanıcılar hataları yalnızca bir alanla etkileşime geçtikten sonra görür
- **`onChange`** — yalnızca parola gücü göstergesi veya canlı önizleme durumları için

## Hata gösterimi {#error-display}

<PrismExample example="alert" hydrate="visible" locale="tr" />

### Alan bazında satır içi {#inline-per-field}

Her `Field.*` bileşeni, `form.formState.errors[name]` ayarlandığında hata mesajını otomatik olarak girdinin altında işler — dahili `<Controller>` üzerinden `fieldState.error` değerini okur ve mesajı MUI denetiminin `helperText` prop'una besler (`error`, `aria-invalid` ve `aria-describedby` bağlı olarak). Ek işaretleme gerekmez.

### Form düzeyinde {#form-level}

Kök hatalar (sunucu taraflı retler, iş kuralı başarısızlıkları) için `<FormAlert>` kullanın. Platformun form düzeyindeki hatalar için standart satır içi yüzeyidir (Error-UX politikası uyarınca: form başarısızlıkları satır içi `FormAlert` ile, arka plan olayları toast ile gösterilir). Mesaj **children** olarak geçirilir:

```tsx
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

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

`<FormAlert>` prop'ları (`packages/prism/src/components/alert/alert.tsx`):

| Prop | Tür | Varsayılan | Notlar |
| ---- | --- | ---------- | ------ |
| `children` | `ReactNode` | — | Uyarı gövdesi — hata mesajı buraya gider |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | Mesajın üzerindeki isteğe bağlı başlık |
| `onClose` | `() => void` | — | Kapatma (×) düğmesi işler; hatayı temizlemelidir |
| `autoScroll` | `boolean` | `true` | Bileşen bağlandığında uyarıyı görünür alana kaydırır |
| `sx` | `SxProps` | — | Stil geçersiz kılmaları |

Ekran okuyucuların mesajı hemen duyurması için `role="alert"` + `aria-live="assertive"` özniteliklerini ayarlar ve ekranın alt kısmında kalan bir hatanın gözden kaçmaması için otomatik olarak görünür alana kaydırır.

**Toast değil, satır içi form hataları** — toast bildirimleri kaybolur; kullanıcının alanı düzeltirken hatayı görmeye devam etmesi gerekir.

### Sunucu doğrulama birleştirme {#server-validation-merging}

HTTP üzerinden `HttpClient`, `HttpRefusalError` arayüzüyle (`{ status?, code?, details? }`) eşleşen düz bir `Error` ile reddeder; `WebSocketClient` / `HttpRemotePeer` ise `TitanError` nesnesini yeniden oluşturur (her ikisi de alan sorunlarını `details.errors` altında — `{ path, message, code }` öğelerinden oluşan bir dizi olarak — sunar). İşleyicinin hem HTTP hem de WebSocket aktarımlarında çalışması için `@omnitron-dev/netron-browser/middleware` içinden `errorStatus(e)` kullanın:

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

Alan bazlı sunucu hataları, tıpkı istemci taraflı hatalar gibi eşleşen `Field.*` üzerine düşer — özel bir arayüz yolu yoktur; alan bunları satır içi olarak işler.

## Gönderim durumu {#submit-state}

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

| Durum | Anlamı |
| ----- | ------ |
| `isSubmitting` | Gönderim sürüyor |
| `isValid` | Geçerli değerler şemadan geçiyor |
| `isDirty` | En az bir alan varsayılan değerlerden farklılaştı |
| `isSubmitted` | Form en az bir kez gönderildi |
| `isSubmitSuccessful` | Son gönderim hata fırlatmadı |
| `submitCount` | Toplam gönderim sayısı |

## Dinamik formlar {#dynamic-forms}

### Koşullu alanlar {#conditional-fields}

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

Şemanın koşullu yapıyı kabul etmesi gerekir. `z.discriminatedUnion` bunun için temiz bir yoldur:

```typescript
const Schema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('admin'), adminScope: z.string() }),
  z.object({ role: z.literal('user') }),
]);
```

### Alan dizileri {#field-arrays}

`Field.*` bileşenleri dizi üyelerini dizin yoluyla (`items.0.label`, `items.1.label`, …) adresler, bu sayede react-hook-form'un `useFieldArray` kancasıyla doğrudan birleşirler:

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

Dizi için şema:

```typescript
items: z.array(z.object({
  label: z.string().min(1),
  value: z.string().min(1),
})).min(1, 'At least one item required').max(10),
```

## Çok adımlı sihirbazlar {#multi-step-wizards}

<PrismExample example="stepper" hydrate="visible" locale="tr" />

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

`form.trigger(name)` bir alt kümeyi doğrular — böylece tam bir gönderim yapmadan "İleri" adımını geçit altına alabilirsiniz. (Adım bileşenleri durumu `useFormContext()` üzerinden okur, bu yüzden `form` prop'una ihtiyaç duymazlar.)

## Örüntüler {#patterns}

### Parola görünürlüğü aç/kapat {#password-visibility-toggle}

`usePasswordVisibility()`, `{ visible, toggle, show, hide, type }` döndürür — yalnızca durum ve işleyiciler içerir, işlenmiş düğme **yoktur**. Alanın `endAdornment` kısmına kendi `IconButton` bileşenini sağlayın ve girdi `type` değerini kancadan yönetin:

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

### Eşzamansız alan doğrulama {#async-field-validation}

"Bu e-posta adresi alınmış mı?" kontrolleri için:

```typescript
const Schema = z.object({
  email: z.string().email()
    .refine(async (email) => !(await isEmailTaken(email)), {
      message: 'Email already taken',
    }),
});
```

`mode: 'onBlur'` kullanın — her tuş vuruşu sunucuyu yoracaktır.

### İyimser gönderim {#optimistic-submit}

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

## Erişilebilirlik {#accessibility}

Her `Field.*`:
- Programatik bir `<label>` etiketine sahiptir (MUI'nin `TextField` / `FormControlLabel` bileşenleri üzerinden).
- Hata durumundayken `aria-invalid` özniteliğini ayarlar.
- Yardımcı/hata mesajına bağlanan `aria-describedby` özniteliğini ayarlar.
- `required` geçirildiğinde `aria-required` özniteliğini ayarlar.
- Klavye gezinmesini doğal olarak destekler.

`<Controller>` aracılığıyla bağlanan özel denetimler için de aynı sözleşmeyi izleyin — ARIA özniteliklerine eşlenen `error` + `helperText` prop'larını geçirin.

## Kaçınılması gereken örüntüler {#anti-patterns}

- **Denetimli (controlled) ve denetimsiz (uncontrolled) alanları karıştırmak.** Birini seçin (`Field.*`, react-hook-form üzerinden denetimlidir) ve ona bağlı kalın.
- **Her şey için `mode: 'onChange'` kullanmak.** Rahatsız edici bir UX oluşturur; kullanıcılar yazmayı bitirmeden hata görür. `onTouched` veya `onSubmit` kullanın.
- **Form hataları için toast kullanmak.** Satır içi olarak `<FormAlert>` kullanın (mesaj children üzerinden).
- **`<FormAlert>` bileşenine `error` nesnesi geçirmek.** `error` prop'u yoktur — mesaj dizesini children olarak geçirin.
- **`SchemaProvider` bileşeninin alanları doğrulamasını veya işlemesini beklemek.** Yalnızca yerelleştirilmiş mesajları sağlar; doğrulama hâlâ `zodResolver` üzerinden yapılır.
- **zod üzerine özel HTML5 doğrulaması eklemek.** zod'u seçin; şemadan gelen HTML5 öznitelikleri yalnızca ergonomi içindir.
- **Her tuş vuruşunda eşzamansız olarak yeniden doğrulamak.** Debounce uygulayın veya `onBlur` moduna geçin.
- **Form durumunu global bir store içinde saklamak.** Form durumu için react-hook-form kullanın; yalnızca son gönderilen değerleri yukarı taşıyın.

## Ayrıca bkz. {#see-also}

- [Bileşen kataloğu / Field](./components.md#field) — `Field` API'si
- [Kanca kataloğu](./hooks-catalog.md) — `usePasswordVisibility`, `useFocusTrap` vb.
- [Bloklar / AuthBlock](./blocks.md#authblock) — önceden oluşturulmuş oturum açma akışı
- [zod belgeleri](https://zod.dev/) — şema yazımı
- [react-hook-form](https://react-hook-form.com/) — form durum yönetimi
