---
sidebar_position: 5
id: "id/auth/audit-trail"
slug: "/id/docs/auth/audit-trail"
title: "Jejak Audit"
description: "Proposal desain untuk mencatat siapa yang mengotorisasi tindakan aplikasi dan cara melacaknya ke entri audit."
locale: "id"
canonicalId: "auth/audit-trail"
canonicalSha256: "cf930197cb3c40dd"
---

# Jejak Audit {#audit-trail}

:::caution{title="RFC Desain"}
Disiplin `audit_logs` terstruktur dan pengambilan aktor dari JWT yang dijelaskan di sini merupakan bagian dari stack autentikasi yang direncanakan. Saat ini, Omnitron hanya mencatat aktivitas operator ke dalam log daemon; tabel audit bertipe dan fungsi pembantu di bawah ini adalah desain referensi.
:::

Setiap mutasi yang relevan dengan otorisasi masuk ke tabel `audit_logs` platform.
Jejak ini adalah fondasi akuntabilitas platform — tanpanya,
rekonstruksi pasca-insiden tidak mungkin dilakukan pada platform yang tertutup dan anonim.

## Struktur {#shape}

```ts
interface NewAuditLog {
  actorId?: string;          // user.id (always from JWT — never from request body)
  actorType: 'user' | 'organization' | 'system' | 'admin';
  action: string;            // dot-separated event name
  targetType?: string;       // 'user' | 'employee' | 'organization' | 'shop' | …
  targetId?: string;
  details?: Record<string, unknown>;
  userAgent?: string;
}
```

Dua invarian yang dilindungi platform secara mekanis:

1. **`actorId` selalu diambil dari JWT yang terverifikasi**
   (helper `actorId()` di `@yourorg/auth-utils`). Nilai ini TIDAK PERNAH
   dibaca dari DTO permintaan. Hal ini menutup celah bug pemalsuan aktor
   (memalsukan DTO agar tindakan Anda tercatat atas nama orang lain).
2. **Tabel `audit_logs` berada di tingkat STRICT RLS**
   (`requireContext: true, allowUnfilteredQueries: false`).
   Kueri mentah `sql\`SELECT …\`` tanpa konteks terautentikasi
   akan menolak mengembalikan baris — satu-satunya penulis yang sah adalah
   jalur kode lapisan layanan yang berjalan di bawah JWT asli atau jalur
   pengecualian `'system'` (migrasi, worker).

## Apa yang dicatat {#what-gets-logged}

| Area                                          | Awalan aksi                              |
|-----------------------------------------------|------------------------------------------|
| Penangguhan / pemblokiran / perubahan peran pengguna | `admin.user.statusChanged`, `admin.user.roleChanged` |
| CRUD peran (platform)                         | `admin.role.created`, `admin.role.updated`, `admin.role.deleted` |
| Penimpaan izin platform per pengguna          | `admin.user.permissionGranted`, `admin.user.permissionRevoked`, `admin.user.permissionsReplaced` |
| Penimpaan izin organisasi per karyawan        | `org.employee.permissionGranted`, `org.employee.permissionRevoked`, `org.employee.permissionsReplaced` |
| Pemindahan paksa kepemilikan organisasi (pemulihan admin) | `admin.org.ownership.forceTransferred` |
| Siklus hidup organisasi (setujui / tangguhkan / blokir / verifikasi) | `org.approved`, `org.suspended`, `org.banned`, `org.verificationUpdated` |
| Moderasi toko                                 | `shop.approved`, `shop.suspended`, `shop.banned`, `commerce.shop.*` |
| Sengketa                                      | `dispute.moderatorAssigned`, `dispute.resolved` |
| Autentikasi (tindakan istimewa pada pengguna) | `auth.password.reset`, `auth.totp.disabled`, `auth.pgp.disabled`, `auth.sessions.revoked` |

Setiap metode RPC sisi admin yang memutasi sumber daya istimewa
menulis langsung melalui `AuditLogRepository.log()` atau
mendelegasikannya ke layanan yang melakukannya (layanan per-izin
di [Penimpaan per pengguna](./overrides.md) adalah templat
kanonisnya).

## Invarian pemulihan + perekaman aktor {#recovery--actor-capture-invariant}

Area pemulihan admin
(`OrganizationsService.forceTransferOwnership`) mewajibkan
operator menyertakan `reason` (minimal 8 karakter) dan
merekamnya ke dalam log audit bersama ID
admin yang melakukan pemulihan:

```ts
{
  actorId,                  // recovering admin (from JWT)
  actorType: 'admin',
  action: 'admin.org.ownership.forceTransferred',
  targetType: 'organization',
  targetId: orgId,
  details: { fromUserId, toUserId, reason },
}
```

Pola yang sama berlaku untuk tindakan bergaya pemulihan lainnya; alasan
tersebut diberlakukan di tingkat skema RPC-zod sehingga tidak pernah
menjadi opsional berdasarkan konvensi.

## Area pembacaan {#read-surface}

UI admin membaca melalui layanan RPC `Audit`:

- `/admin/audit` — feed global, dapat difilter berdasarkan `action`,
  `targetType`, `targetId`, dan rentang tanggal.
- Tab audit per pengguna / per organisasi — kueri yang sama, dengan cakupan terbatas pada
  entitas tersebut.

Jalur pembacaan itu sendiri dijaga oleh `admin.audit.view` dan
dilindungi ganda oleh kebijakan STRICT RLS pada `audit_logs`:

```ts
audit_logs: {
  policies: [
    allow('read', (ctx) => hasPermission(ctx.auth.permissions ?? [], 'admin.audit.view'), { name: 'adminAuditRead' }),
    deny(['create', 'update', 'delete'], undefined, { name: 'systemOnlyWrite' }),
  ],
  skipFor: ['system'],
  defaultDeny: true,
}
```

`deny(op, condition)` dari `@kysera/rls` akan memblokir ketika kondisinya
bernilai true; jika dipanggil tanpa kondisi, fungsi ini **selalu** menolak. Dikombinasikan
dengan `skipFor: ['system']`, operasi tulis ditolak untuk setiap
peran kecuali `'system'`, sehingga entri audit hanya dapat
ditulis melalui jalur lapisan layanan yang sah — tidak pernah melalui
INSERT mentah yang dikirim oleh klien.

## Redaksi {#redaction}

Blob `details` berformat bebas ditulis apa adanya. Dua aturan:

1. **Jangan pernah menyertakan kata sandi, rahasia, atau token.** Bentuk
   konvensionalnya adalah `{ field: 'password', changed: true }`
   — catat bahwa kolom tersebut berubah, bukan nilainya.
2. **Untuk kolom teks bebas** (misalnya `reason`), nilainya
   tetap sesuai dengan yang diketik oleh operator. Log audit bersifat internal
   bagi administrator platform.

Penyapuan redaksi atas entri historis merupakan pekerjaan
batch terpisah — lihat daftar periksa keamanan untuk prosedurnya.

## Lihat juga {#see-also}

- [Izin](./permissions.md) — `admin.audit.view` dan
  registri tempatnya berada.
- [Jembatan RLS](./rls-bridge.md) — jaminan tingkat STRICT pada
  `audit_logs`.
- [Model mental](./mental-model.md) — bagaimana audit menghubungkan keempat
  lapisan secara bersamaan.
