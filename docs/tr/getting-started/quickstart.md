---
sidebar_position: 2
id: "tr/getting-started/quickstart"
slug: "/tr/docs/getting-started/quickstart"
title: "Hızlı Başlangıç"
description: "Bir Titan servisini derleyin, bir HTTP aktarımı bağlayın ve onu tipli bir istemciden çağırın."
locale: "tr"
canonicalId: "getting-started/quickstart"
canonicalSha256: "11873d76f9ed55b0"
---

# İlk servisiniz {#your-first-service}

Bilgisayarınızda iki Node süreci çalıştırın. Biri `127.0.0.1:3000` adresini dinler.
Diğeri `signals.read()` metodunu çağırır ve `{ status: 'online' }` çıktısını vermelidir.

**Node.js 22+**, npm ve iki terminale ihtiyacınız var. [Kayıt defteri herkese açık okumalara izin verir](./package-registry.md#access).
Bu örnek veritabanı, Docker veya bir supervisor olmadan çalışır.

## Çağrının iç yapısı {#inside-the-call}

İstemci `/netron/invoke` adresine bir `POST` isteği gönderir. Aşağıdaki her iki çağrı da
aynı sunucuya ulaşmıştır. SDK 0.4.45'dan kaydedilen yanıtları karşılaştırmak için sürümleri
değiştirin. Bu sayfa makinenize hiçbir istek göndermez.

<RequestTrace hydrate="visible" locale="tr" />

`signals@1.0.0` ile sunucu HTTP 200 döndürür ve istemci `{ status: 'online' }`
sonucuna çözümlenir. Bunun yerine `signals@2.0.0` istendiğinde sunucu
HTTP 404 döndürür. Metot adı her iki çağrıda da geçerlidir. İsteğin metoda
ulaşıp ulaşmayacağına servis sürümü karar verir.

## 1. Projeyi oluşturun {#1-create-the-project}

```bash
mkdir signal-service
cd signal-service
npm init -y
npm pkg set type=module
npm config set registry=https://registry.omnitron.dev/ --location=project
npm install --save-exact @omnitron-dev/titan@0.4.45 @omnitron-dev/netron-browser@0.4.45
npm install -D --save-exact @typescript/typescript6@6.0.2 @types/node@26.6.6
mkdir src
```

`package-lock.json` dosyasını ve proje kayıt defteri URL'sini birlikte tutun. Mevcut bir
çalışma alanı için [kapsam yönlendirmesini](./package-registry.md#project) kontrol edin. Proje kök dizininde `tsconfig.json` dosyasını oluşturun.

```json title="tsconfig.json"
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "rootDir": "src",
    "outDir": "dist",
    "strict": true,
    "skipLibCheck": true,
    "experimentalDecorators": true,
    "emitDecoratorMetadata": true,
    "useDefineForClassFields": false
  },
  "include": ["src/**/*.ts"]
}
```

Sabitlenen derleyici `tsc6` komutunu sağlar ve Titan'ın kullandığı dekoratör meta verilerini üretir.
Node'un yerleşik TypeScript ayıklama özelliği bu dekoratörleri derlemez.

## 2. Servisi tanımlayın {#2-declare-the-service}

```typescript title="src/signals.service.ts"
import { Service, Public } from '@omnitron-dev/titan/decorators';

@Service('signals@1.0.0')
export class SignalsService {
  @Public()
  async read(): Promise<{ status: string }> {
    return { status: 'online' };
  }
}
```

`@Service`, servise ağ üzerindeki kimliğini verir. `@Public()`, metodu
RPC çağırıcılarına açar. Bu örnekte kimlik doğrulama yoktur ve herhangi bir
argüman kabul etmez; yerel makinenizde çalıştırılmak üzere tasarlanmıştır.

## 3. Modülü ve aktarımı kaydedin {#3-register-the-module-and-transport}

```typescript title="src/main.ts"
import { Application, Module } from '@omnitron-dev/titan';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
import { SignalsService } from './signals.service.js';

@Module({ providers: [SignalsService] })
class AppModule {}

const app = await Application.create(AppModule);
const netron = app.netron;
if (!netron) throw new Error('Netron is unavailable');

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', {
  name: 'api',
  options: { host: '127.0.0.1', port: 3000 },
});

await app.start();
console.log('Signals service ready at http://127.0.0.1:3000');
```

Aktarımları `app.start()` çağrısından **önce** kaydedin. Kayıt işlemi sunucu
yapılandırmasını saklar; başlatma ise dinleyiciyi açar ve servis örneklerini dışa açar.
Uygulama varsayılan olarak düzgün kapanma (graceful shutdown) işleyicilerini yükler.

Derleyin ve çalıştırın:

```bash
npm exec -- tsc6
node dist/main.js
```

Bu terminali açık tutun. Başlatma tamamlandıktan sonra hazırlık mesajı görünür.
İşiniz bittiğinde süreci Ctrl+C ile durdurun.

## 4. Tipli bir çağrı yapın {#4-make-a-typed-call}

```typescript title="src/client.ts"
import { createClient } from '@omnitron-dev/netron-browser';
import type { SignalsService } from './signals.service.js';

const client = createClient({ url: 'http://127.0.0.1:3000', transport: 'http' });
try {
  await client.connect();
  const signals = client.service<SignalsService>('signals@1.0.0');
  console.log(await signals.read());
} finally {
  await client.disconnect();
}
```

İkinci bir terminalde, aynı proje dizininden çalıştırın:

```bash
npm exec -- tsc6
node dist/client.js
```

Beklenen çıktı:

```text
{ status: 'online' }
```

İstemci yalnızca servis **tipini** içe aktarır. Arka uç uygulaması sunucuda kalır.

404 hatasını yeniden oluşturmak için yalnızca istemci dizesini `signals@2.0.0` olarak değiştirin,
tekrar derleyin ve istemciyi çalıştırın. Sunucu çalışmaya devam etmelidir. Özgün
sürümü geri yükleyin ve düzeldiğini doğrulamak için istemciyi yeniden çalıştırın. İlk terminaldeki
sunucuyu Ctrl+C ile durdurun.

## Hata durumunda {#if-it-fails}

| Belirti | Kontrol |
| --- | --- |
| Paket erişimi reddedildi | Yeniden denemeden önce [kayıt defteri URL'sini ve kapsam kurallarını kontrol edin](./package-registry.md#troubleshooting). |
| `EADDRINUSE` | Başka bir süreç 3000 portunu kullanıyor. Her iki dosyada da boş bir port seçin. |
| Bağlantı reddedildi | Önce sunucuyu başlatın ve hazırlık mesajını doğrulayın. |
| Servis bulunamadı | `signals@1.0.0` ifadesini birebir eşleştirin ve sınıfı bir sağlayıcı (provider) olarak kaydedin. |
| Dekoratör derleme hatası | Yukarıdaki yapılandırmayı kullanın ve `tsc6` ile derleyin. |
| `Netron is unavailable` | Bu örnek için Titan'ın çekirdek modüllerini etkin tutun. |

## Servisi genişletin {#extend-the-service}

Güvenilmeyen girdileri kabul etmeden önce [doğrulama](../titan/validation/overview.md)
ve korumalı metotları açmadan önce [kimlik doğrulama](../titan/netron/authentication.md) ekleyin.
Tipler tek başına bu sınırların ikisini de zorunlu kılmaz.

[Uygulama yaşam döngüsü](../titan/application/index.md),
[aktarım referansı](../titan/netron/transports.md) veya
[React bağlamaları](../frontend/netron/react.md) ile devam edin.
