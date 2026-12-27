---
sidebar_position: 1
id: "id/titan/recipes/index"
slug: "/id/docs/titan/recipes"
title: "Resep"
description: "Komposisi multi-modul ujung ke ujung untuk backend yang umum digunakan."
locale: "id"
canonicalId: "titan/recipes/index"
canonicalSha256: "b202da88fce0e083"
---

# Resep {#recipes}

Halaman per modul membahas apa yang dilakukan masing-masing modul. Bagian ini
menunjukkan bagaimana modul-modul tersebut **dikomposisikan** — tumpukan nyata
untuk bentuk backend yang paling umum, lengkap dengan konfigurasi `forRoot` dan
pengkabelan lintas modul yang membuatnya bekerja bersama.

Setiap resep dibaca dari atas ke bawah: pilih yang sesuai dengan beban kerja
Anda, salin `AppModule`, ganti nilai environment, lalu rilis.

## Resep {#recipes-1}

| Resep                                                                        | Kasus penggunaan                                                      |
| ---------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| [Tumpukan layanan API](./api-service.md)                                     | API HTTP / WS publik: autentikasi, database, cache, pembatasan laju, kesehatan, metrik |
| [Armada worker](./worker-fleet.md)                                           | Pekerjaan latar belakang di berbagai pod: manajer proses, kunci terdistribusi, penjadwal, metrik |
| [Tumpukan observabilitas](./observability-stack.md)                          | Log / metrik / jejak / kesehatan, dikirim melalui relay               |
| [Alur notifikasi](./notifications-pipeline.md)                               | Produsen → antrean → worker → saluran, dengan batas laju + preferensi |
| [SaaS multi-tenant](./multi-tenant-saas.md)                                  | Database terisolasi RLS, injeksi kontekstual, batas laju bercakupan tenant |

## Cara membaca resep {#how-to-read-a-recipe}

Setiap resep memiliki struktur yang sama:

1. **Bentuk** — jenis backend seperti apa ini dan kapan harus menggunakannya.
2. **Diagram arsitektur** — modul yang terlibat dan bagaimana mereka meneruskan data.
3. **`AppModule`** — modul root kanonis dengan setiap `forRoot` yang Anda
   butuhkan.
4. **Catatan pengkabelan lintas modul** — bagian yang tidak langsung terlihat: token mana
   dari modul A yang dikonsumsi oleh modul B, urutan apa yang penting, nilai konfigurasi
   apa yang harus selaras.
5. **Daftar periksa produksi** — apa yang harus diverifikasi sebelum dirilis.

## Peta dependensi modul {#module-dependency-map}

```mermaid
flowchart LR
  subgraph Foundation
    Redis[titan-redis]
    Logger[LoggerModule built-in]
    Config[ConfigModule built-in]
  end

  subgraph Storage
    DB[titan-database]
    Cache[titan-cache]
  end

  subgraph Coordination
    Lock[titan-lock]
    Discovery[titan-discovery]
    Scheduler[titan-scheduler]
  end

  subgraph Edge
    Auth[titan-auth]
    RateLimit[titan-ratelimit]
  end

  subgraph Workflows
    Events[titan-events]
    Notify[titan-notifications]
    PM[titan-pm]
  end

  subgraph Observability
    Health[titan-health]
    Metrics[titan-metrics]
    Relay[titan-telemetry-relay]
  end

  Cache -.L2.-> Redis
  Lock --> Redis
  Discovery --> Redis
  RateLimit -.optional.-> Redis
  Notify --> Redis
  Notify --> Events
  Scheduler -.distributed.-> Lock
  Health -.indicator.-> DB
  Health -.indicator.-> Redis
  Metrics -.ships via.-> Relay
```

Gunakan peta ini untuk merencanakan tumpukan Anda: mulai dari beban kerja (API /
worker / notifikasi) dan telusuri dependensinya.
