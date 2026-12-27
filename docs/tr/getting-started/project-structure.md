---
sidebar_position: 3
id: "tr/getting-started/project-structure"
slug: "/tr/docs/getting-started/project-structure"
title: "Proje Yapısı"
description: "Bir Titan uygulamasını, servis sözleşmelerini, istemcilerini ve testlerini bir proje çalışma alanında düzenleyin."
locale: "tr"
canonicalId: "getting-started/project-structure"
canonicalSha256: "67b8b9d66bdf7c27"
---

# Proje Yapısı {#project-structure}

Titan tabanlı bir proje için referans dizin düzeni. Omnitron monoreposunun kendisi de bu yapıyı izler; tüketici projelerin aynı kuralları kullanmak için monorepo olması gerekmez.

## Tek uygulamalı düzen {#single-app-layout}

:::filetree{title="my-app/"}
- `src/`
  - `modules/`
    - `users/`
      - `users.service.ts`
      - `users.module.ts`
      - `users.types.ts`
    - `orders/`
  - `app.module.ts` — Diğerlerini içe aktaran kök modül
  - `main.ts` — Application.create + start
- `tsconfig.json`
- `package.json`
:::

## Monorepo düzeni {#monorepo-layout}

Çok servisli projeler için Omnitron monoreposunu örnek alın:

:::filetree{title="my-monorepo/"}
- `apps/`
  - `api/` — HTTP/WS üzerinden sunulan Titan servisi
  - `worker/` — Yalnızca TCP üzerinden sunulan Titan servisi
  - `web/` — React ön yüzü (Prism + netron-react)
- `packages/`
  - `shared-types/` — Tüm uygulamalar tarafından paylaşılan servis arayüzleri
  - `shared-modules/` — Yeniden kullanılabilir Titan modülleri
- `pnpm-workspace.yaml`
- `turbo.json`
:::

### `pnpm-workspace.yaml` {#pnpm-workspaceyaml}

```yaml
packages:
  - apps/*
  - packages/*
```

### Servis tiplerini paylaşma {#sharing-service-types}

Hem sunucu uygulamasının hem de istemcinin `queryInterface<T>()` çağrısının aynı tipi görmesi için servis arayüzleri paylaşılan bir pakette bulunmalıdır:

:::filetree{title="packages/shared-types/"}
- `src/`
  - `users.contract.ts` — `interface UsersContract { … }`
  - `orders.contract.ts`
- `package.json`
:::

Sunucu sınıfı bu sözleşmeyi uygular; istemci ise `queryInterface<UsersContract>()` çağrısını bu sözleşmeye göre parametrelendirir.

## Yapılandırma {#configuration}

Titan'ın `ConfigModule` modülü; dosyalar, ortam değişkenleri ve şema doğrulamalı geçersiz kılmaların (override) herhangi bir birleşiminden okuma yapar. Tipik bir proje yapısı:

:::filetree{title="my-app/"}
- `config/`
  - `default.yaml` — Her yerde geçerli olan varsayılan değerler
  - `development.yaml` — Yerel geliştirme geçersiz kılmaları
  - `production.yaml` — Üretim ortamı geçersiz kılmaları
- `src/`
  - `app.module.ts` — Kök modül ve yapılandırma kaydı
:::

Yapılandırma kaynakları, doğrulama ve öncelik sırası için [ConfigModule](../titan/modules/config.mdx) belgesine bakın.

## Kurallar {#conventions}

- **Her sınırlı bağlam (bounded context) için bir modül.** Servisleri, repository'leri ve
  şemaları katmana göre değil, alana (domain) göre gruplayın.
- **Paylaşılan paketteki sözleşmeler.** Tarayıcı paketinin sunucu kodunu içeri çekmemesi için
  `*.contract.ts` dosyalarını çalışma zamanı içe aktarmalarından arındırılmış tutun.
- **Uygulama başına tek bir `main.ts`.** Kök dosya `Application.create` çağrısını başlatır;
  içe aktarma sırasında yan etki oluşturan tek giriş noktası olmalıdır.
