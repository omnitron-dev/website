---
sidebar_position: 5
id: "id/frontend/prism/forms"
slug: "/id/docs/frontend/prism/forms"
title: "Formulir"
description: "Formulir berbasis skema dengan react-hook-form + zod + Prism Field."
locale: "id"
canonicalId: "frontend/prism/forms"
canonicalSha256: "079668c46de167cf"
---

# Formulir {#forms}

Lapisan formulir Prism terdiri dari **react-hook-form** + **zod**, ditambah namespace `Field` berisi komponen input yang terikat pada RHF serta penyedia i18n opsional (`SchemaProvider`) untuk pesan validasi yang terlokalisasi.

**Tidak** ada inferensi field berbasis skema secara otomatis. Anda menulis skema zod, menghubungkannya ke `useForm` melalui `zodResolver`, lalu menempatkan komponen `Field.*` yang dialamatkan melalui `name`. Validasi berjalan melalui resolver; setiap `Field` membaca error-nya sendiri dari state react-hook-form dan merendernya secara inline.

## Komponen penyusunnya {#the-pieces}

<PrismExample example="field" hydrate="visible" locale="id" />

1. **Skema zod** — sumber kebenaran tunggal untuk bentuk data + validasi, dihubungkan melalui `zodResolver`.
2. **react-hook-form** — `useForm` + `FormProvider` memegang state formulir. Komponen `Field.*` memanggil `useFormContext()` secara internal, sehingga harus dirender di dalam `<FormProvider>`.
3. **Komponen `Field.*`** — input yang terikat pada RHF dari namespace `Field`, dialamatkan dengan `name`.

`Field` diekspor dari root paket dan dari subpath `components`. `zodResolver` berasal dari `@hookform/resolvers/zod` — paket ini adalah dependensi Prism tetapi **tidak** diekspor ulang, jadi impor langsung (ini adalah impor yang sama dengan yang digunakan oleh blok-blok Prism sendiri):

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

:::note{title="FormAlert menerima pesan sebagai children"}
`<FormAlert>` tidak menerima prop `error`. Pesannya adalah `children`-nya. Error react-hook-form adalah objek `FieldError`, jadi berikan `errors.root.message` (berupa string), bukan objek error itu sendiri. Lihat [Tampilan error](#error-display) di bawah.
:::

## Pesan validasi terlokalisasi (opsional) {#localized-validation-messages-optional}

`SchemaProvider` **tidak** menerima prop `schema` dan **tidak** mengendalikan rendering field. Komponen ini menyediakan konteks i18n — sebuah fungsi terjemahan `t`, `locale`, dan override `messages` opsional — yang menghasilkan sekumpulan builder skema zod yang sudah diterjemahkan. Baca nilai tersebut dengan `useSchema()`, yang mengembalikan `{ t, locale, schema }`, lalu susun skema formulir Anda dari helper `schema.*` agar error validasi muncul dalam bahasa yang terlokalisasi.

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

Helper `schema` menyediakan builder seperti `email()`, `phone()`, `date()` / `dateOptional()`, `boolean()` / `booleanOptional()`, `editor()`, `file()` / `fileOptional()` / `files()`, `url()` / `urlOptional()`, `password()`, `required()`, `sliderRange()`, `nullableInput()`, dan `confirm()` — masing-masing menerima override pesan per pemanggilan. Tanpa pustaka i18n, Anda tetap bisa mendapatkan pesan default berbahasa Inggris melalui factory mandiri:

```ts
import { createSchemaUtils } from '@omnitron-dev/prism/forms';

const schema = createSchemaUtils();          // English defaults
const userSchema = z.object({ email: schema.email() });
```

`useSchemaOptional()` adalah varian yang tidak melempar error — ia mengembalikan `null` di luar provider, untuk komponen yang mungkin dirender di dalam maupun di luar provider.

## Jenis field {#field-types}

Setiap kontrol merupakan anggota dari namespace `Field`. Setiap field menerima `name` (path RHF), membaca error-nya dari react-hook-form, dan merender pesan error secara inline di bawah kontrol. Sebagian besar meneruskan prop tambahan langsung ke komponen MUI di baliknya; field bertipe teks juga menerima prop `rules` opsional (`RegisterOptions` dari react-hook-form) untuk validasi inline.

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

Namespace lengkap (`packages/prism/src/components/field/index.ts`):

| Anggota | Komponen | Catatan |
| ------- | -------- | ------- |
| `Field.Text` | input teks | MUI `TextField`; `type`, `multiline`, `rows` diteruskan |
| `Field.Number` | input numerik | `min`/`max`/`decimals`/`allowNegative`; menyimpan `number` |
| `Field.Select` | dropdown | `options: { value, label, disabled? }[]` + `placeholder`; menggunakan wrapper `TextField` Prism yang mereset fokus dan menggabungkan `slotProps.formHelperText` / `slotProps.select` baik dalam bentuk objek maupun fungsi |
| `Field.Checkbox` | kotak centang | `label`, `helperText`, `indeterminate` |
| `Field.Switch` | sakelar toggle | `label`, `labelPlacement` |
| `Field.Radio` | grup radio | `options: { value, label, disabled? }[]`, `row` |
| `Field.Autocomplete` | pilihan dengan pencarian | `options`, `loading`, `noOptionsText`, ditambah `disablePortal` dan `slotProps` (misalnya `slotProps={{ popper: { container: () => paperRef.current } }}` untuk menjaga popup tetap berada di dalam pohon aksesibilitas dialog modal; juga dapat diimpor langsung sebagai `FieldAutocomplete` dari `@omnitron-dev/prism/components`) |
| `Field.MultiSelect` | pilihan ganda dengan chip | `options`, `maxSelections`, `limitTags` |
| `Field.Rating` | peringkat bintang | `showValue` |
| `Field.Slider` | penggeser rentang | `showValue`, `unit`, `formatValue` |
| `Field.DatePicker` | pemilih tanggal (MUI X) | menyimpan string ISO; `minDate`/`maxDate`/`disablePast` (`PrismDatePicker`/`PrismTimePicker`/`PrismDateTimePicker` menunggu animasi keluar dialog seluler selesai sebelum memulihkan fokus, mengabaikan perubahan tampilan saat penutupan terlambat, dan mencegah putusan `onValidityChange` yang usang) |
| `Field.TimePicker` | pemilih waktu (MUI X) | |
| `Field.DateTimePicker` | gabungan tanggal-waktu (MUI X) | |
| `Field.MultiCheckbox` | grup kotak centang | |
| `Field.MultiSwitch` | grup sakelar toggle | |
| `Field.Code` | input OTP / PIN | `length`, `type` |
| `Field.Upload` | unggah dropzone | `multiple`, `thumbnail`; nilainya berupa `File`/`File[]`/URL; mengelola satu object URL per `File` aktif (mencabutnya saat penggantian/penghapusan/unmount) dan membuang drop asinkron yang sudah usang setelah perubahan formulir/field/nilai/disabled. Impor `FieldUpload`, `FieldUploadBox`, dan `FieldUploadAvatar` dari `@omnitron-dev/prism/components/field/upload` untuk mengecualikan bundle pemilih tanggal/waktu dan editor. |
| `Field.UploadBox` | kotak unggah ringkas | Berbagi siklus hidup object-URL dan perlindungan drop usang yang sama |
| `Field.UploadAvatar` | unggah avatar melingkar | Berbagi siklus hidup object-URL dan perlindungan drop usang yang sama |
| `Field.Phone` | telepon internasional | `defaultCountry`, `preferredCountries` |
| `Field.CountrySelect` | pemilih negara | |
| `Field.Editor` | editor teks kaya | fallback textarea atau kustom |
| `Field.CustomEditor` | editor headless | render-prop |

Untuk header yang sempit, berikan lebar yang terbatas dan label yang aksesibel pada field. Sejak Prism 0.4.13, tema memotong nilai terpilih yang panjang sebelum ikon chevron di kedua arah baca. Menu tetap menampilkan opsi secara penuh. Simpan ikon atau chip untuk nilai kustom di dalam elemen anaknya sendiri agar pemicunya tetap mempertahankan tata letak barisnya.

(Select / Radio / MultiSelect / Autocomplete menerima array `options`; komponen-komponen tersebut **tidak** menerima children `<MenuItem>`.)

Untuk input tanpa wrapper `Field.*`, gunakan `<Controller>` (atau `useController`) dan hubungkan field secara manual:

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

## Mode validasi {#validation-modes}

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

Rekomendasi:
- **`onSubmit`** — formulir pendek, UX dengan hambatan minimal
- **`onTouched`** — paling cocok untuk penggunaan umum; pengguna baru melihat error setelah berinteraksi dengan field
- **`onChange`** — hanya untuk kasus pengukur kekuatan kata sandi atau pratinjau langsung

## Tampilan error {#error-display}

<PrismExample example="alert" hydrate="visible" locale="id" />

### Inline per field {#inline-per-field}

Setiap komponen `Field.*` merender pesan error-nya secara otomatis di bawah input ketika `form.formState.errors[name]` terisi — ia membaca `fieldState.error` dari `<Controller>` internal dan meneruskan pesannya ke `helperText` kontrol MUI (dengan `error`, `aria-invalid`, dan `aria-describedby` yang sudah terhubung). Tidak perlu markup tambahan.

### Tingkat formulir {#form-level}

Untuk error tingkat root (penolakan sisi server, kegagalan aturan bisnis), gunakan `<FormAlert>`. Ini adalah permukaan inline kanonik platform untuk error tingkat formulir (sesuai kebijakan Error-UX: kegagalan formulir ditampilkan inline melalui `FormAlert`, sedangkan kejadian latar belakang melalui toast). Pesan diteruskan sebagai **children**:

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

Prop `<FormAlert>` (`packages/prism/src/components/alert/alert.tsx`):

| Prop | Tipe | Default | Catatan |
| ---- | ---- | ------- | ------- |
| `children` | `ReactNode` | — | Isi peringatan — pesan error ditempatkan di sini |
| `severity` | `'error' \| 'warning' \| 'info' \| 'success'` | `'error'` | |
| `title` | `ReactNode` | — | Judul opsional di atas pesan |
| `onClose` | `() => void` | — | Merender tombol tutup (×); sebaiknya membersihkan error |
| `autoScroll` | `boolean` | `true` | Menggulir peringatan ke dalam tampilan saat mount |
| `sx` | `SxProps` | — | Override gaya |

Komponen ini menetapkan `role="alert"` + `aria-live="assertive"` sehingga pembaca layar langsung mengumumkan pesannya, serta menggulir otomatis ke dalam tampilan agar error di bagian bawah halaman tidak terlewat.

**Error formulir secara inline, bukan toast** — toast akan menghilang; pengguna perlu melihat error tersebut tetap tampil selagi mereka memperbaiki field.

### Penggabungan validasi server {#server-validation-merging}

Melalui HTTP, `HttpClient` menolak dengan `Error` biasa yang sesuai dengan antarmuka `HttpRefusalError` (`{ status?, code?, details? }`), sedangkan `WebSocketClient` / `HttpRemotePeer` merekonstruksi `TitanError` (keduanya mengekspos masalah field di bawah `details.errors` — sebuah array berisi item `{ path, message, code }`). Gunakan `errorStatus(e)` dari `@omnitron-dev/netron-browser/middleware` agar handler bekerja pada transport HTTP maupun WebSocket:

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

Error server per field langsung mendarat pada `Field.*` yang sesuai persis seperti error sisi klien — tanpa jalur UI khusus; field merendernya secara inline.

## State pengiriman {#submit-state}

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

| State | Arti |
| ----- | ---- |
| `isSubmitting` | Pengiriman sedang berlangsung |
| `isValid` | Nilai saat ini lolos skema |
| `isDirty` | Setidaknya satu field berubah dari nilai default |
| `isSubmitted` | Formulir sudah pernah dikirim setidaknya satu kali |
| `isSubmitSuccessful` | Pengiriman terakhir tidak melempar error |
| `submitCount` | Total pengiriman |

## Formulir dinamis {#dynamic-forms}

### Field kondisional {#conditional-fields}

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

Skema harus menerima bentuk kondisional tersebut. `z.discriminatedUnion` adalah cara yang bersih untuk melakukannya:

```typescript
const Schema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('admin'), adminScope: z.string() }),
  z.object({ role: z.literal('user') }),
]);
```

### Array field {#field-arrays}

Komponen `Field.*` mengalamatkan anggota array melalui path indeks (`items.0.label`, `items.1.label`, …), sehingga langsung dapat dikomposisikan dengan `useFieldArray` dari react-hook-form:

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

Skema untuk array tersebut:

```typescript
items: z.array(z.object({
  label: z.string().min(1),
  value: z.string().min(1),
})).min(1, 'At least one item required').max(10),
```

## Wizard multi-langkah {#multi-step-wizards}

<PrismExample example="stepper" hydrate="visible" locale="id" />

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

`form.trigger(name)` memvalidasi sebagian field — memungkinkan Anda mengontrol tombol "Berikutnya" tanpa melakukan pengiriman penuh. (Komponen langkah membaca state melalui `useFormContext()`, sehingga tidak memerlukan prop `form`.)

## Pola penggunaan {#patterns}

### Toggle visibilitas kata sandi {#password-visibility-toggle}

`usePasswordVisibility()` mengembalikan `{ visible, toggle, show, hide, type }` — hanya state dan handler, **tanpa** tombol yang dirender. Sediakan `IconButton` Anda sendiri di dalam `endAdornment` field dan kendalikan `type` input dari hook tersebut:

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

### Validasi field asinkron {#async-field-validation}

Untuk pemeriksaan seperti "apakah email ini sudah digunakan?":

```typescript
const Schema = z.object({
  email: z.string().email()
    .refine(async (email) => !(await isEmailTaken(email)), {
      message: 'Email already taken',
    }),
});
```

Gunakan `mode: 'onBlur'` — memvalidasi pada setiap ketukan tombol akan membebani server.

### Pengiriman optimistis {#optimistic-submit}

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

## Aksesibilitas {#accessibility}

Setiap `Field.*`:
- Memiliki `<label>` terprogram (melalui `TextField` / `FormControlLabel` MUI).
- Menetapkan `aria-invalid` saat berada dalam kondisi error.
- Menetapkan `aria-describedby` yang tertaut ke pesan bantuan/error.
- Menetapkan `aria-required` saat `required` diberikan.
- Mendukung navigasi keyboard secara bawaan.

Untuk kontrol kustom yang dihubungkan melalui `<Controller>`, ikuti kontrak yang sama — teruskan prop `error` + `helperText` yang dipetakan ke atribut ARIA.

## Anti-pola {#anti-patterns}

- **Mencampur field controlled dan uncontrolled.** Pilih salah satu (`Field.*` bersifat controlled melalui react-hook-form) dan konsistenlah dengannya.
- **Menggunakan `mode: 'onChange'` untuk semuanya.** UX yang mengganggu; pengguna melihat error sebelum selesai mengetik. Gunakan `onTouched` atau `onSubmit`.
- **Toast untuk error formulir.** Gunakan `<FormAlert>` secara inline (pesan melalui children).
- **Meneruskan objek `error` ke `<FormAlert>`.** Komponen ini tidak memiliki prop `error` — teruskan string pesan sebagai children.
- **Mengharapkan `SchemaProvider` memvalidasi atau merender field.** Komponen ini hanya menyediakan pesan yang terlokalisasi; validasi tetap ditangani oleh `zodResolver`.
- **Validasi HTML5 kustom di atas zod.** Pilih zod; atribut HTML5 dari skema hanya untuk ergonomi.
- **Memvalidasi ulang secara asinkron pada setiap ketukan tombol.** Lakukan debounce atau pindahkan ke `onBlur`.
- **Menyimpan state formulir di store global.** Gunakan react-hook-form untuk state formulir; angkat hanya nilai akhir yang sudah dikirimkan.

## Lihat juga {#see-also}

- [Katalog komponen / Field](./components.md#field) — API `Field`
- [Katalog hooks](./hooks-catalog.md) — `usePasswordVisibility`,
  `useFocusTrap`, dll.
- [Blok / AuthBlock](./blocks.md#authblock) — alur masuk siap pakai
- [Dokumentasi zod](https://zod.dev/) — pembuatan skema
- [react-hook-form](https://react-hook-form.com/) — manajemen state formulir
