---
id: "tr/reference/compatibility"
slug: "/tr/docs/reference/compatibility"
title: "Uyumluluk ve durum"
description: "Çalışma zamanı gereksinimleri, paket sınırları, sürümleme ve uygulanmış API'ler ile tasarım önerileri arasındaki ayrım."
locale: "tr"
canonicalId: "reference/compatibility"
canonicalSha256: "21a21fd8dce5147d"
---

# Uyumluluk ve durum {#compatibility-and-status}

[API dizini](./api-index.mdx) genel dışa aktarımların bir Git anlık görüntüsünü kaydeder. Orada gösterilen commit'i kullandığınız derleme ile karşılaştırın. Kayıt defterinden yapılan kurulumlarda, dağıtılan tip bildirimlerine ve tam paket sürümünüze ait etikete başvurun. [Sürüm notları](../community/changelog.md) yayınlanan özelliklere ve kılavuzlarına bağlantı verir.

| Yüzey | Gereksinim veya sınır |
| --- | --- |
| Titan | Node.js 22 veya daha yeni, ESM |
| Omnitron CLI ve daemon | 22.x üzerinde Node.js 22.14+, 23.x üzerinde 23.6+ veya 24+ ([kurulum gereksinimleri](../getting-started/installation.md#prerequisites)) |
| Kaynak çalışma alanı | pnpm 12.16.1; kök `packageManager` alanındaki sürümü kullanın |
| TypeScript uygulamaları | Eski dekoratörler (legacy decorators) ve decorator metadata; bkz. [hızlı başlangıç](../getting-started/quickstart.md) |
| Tarayıcı RPC | `netron-browser`; HTTP ve WebSocket, UI çerçevesinden bağımsız |
| React entegrasyonu | `netron-react` ve Prism; React ve UI bağımlılıkları için `peerDependencies` alanlarına başvurun |
| Diğer çalışma zamanları | [Çapraz çalışma zamanı testleri](../testing/cross-runtime.md) seçili paketleri kapsar; Bun veya Deno üzerinde daemon desteği sağlamaz |
| Daemon IPC | Unix soketleri; daemon'ı benimsemeden önce işletim sisteminizi ve dağıtım hedefinizi doğrulayın |
| Altyapı sağlama | Kapsayıcı tabanlı altyapı için Docker; [bare-metal](../deployment/bare-metal.md) ayrı gereksinimleri sahiptir |
| Dokümantasyon sitesi | Kendi manifest ve TypeScript sürümüne sahip ayrı bir Lumen tüketicisi; yayınlanmamış kaynak için kurallı SDK köprüsünü, yayınlanmış paketler için ise kayıt defteri kilidini kullanın |

## Uygulanmış API ve tasarım ayrımı {#implemented-api-versus-design}

[Agent Studio](../omnitron/studio.md#team-room) ve [Olay akışları (Event flows)](../omnitron/flows.md), 0.4.15 sürümünde kullanabileceğiniz iş akışlarını içerir. **Design proposal** veya **Design RFC** olarak işaretlenen sayfalar ek garantileri veya uygulama düzeyindeki davranışları tanımlar.
[Yetkilendirme bölümü](../auth/index.md) bu tür tasarımları içerir; eksiksiz bir izin sistemini kuran bir anahtar değildir.

Daemon; `admin`, `operator` ve `viewer` operatör rollerini tanımlar. Erişim,
her metodun açık rol listesine göre denetlenir. Kontrol düzlemi kimlik bilgileri
ayrı bir servis kimliği kullanır. Sınırlar için [Auth ve RBAC](../omnitron/auth-rbac.md)
sayfasına bakın; uygulamalar kendi son kullanıcı rollerini kendileri tanımlar.

## Sürümleme {#versioning}

Omnitron henüz 1.0 öncesi (pre-1.0) aşamadadır. Bir minör sürüm genel bir sözleşmeyi değiştirebilir.
Yükseltmeden önce:

1. [Değişiklik günlüğünü](../community/changelog.md) ve ilgili geçiş kılavuzunu okuyun.
2. Paket kilit dosyasını (lockfile) commit'leyin ve tam olarak o bağımlılık grafiğinden derleyin.
3. Hem sunucuyu hem de istemciyi hedeflenen sözleşmeye göre derleyin.
4. Gerçek bir RPC çağrısını, kimlik doğrulamayı ve kurtarma prosedürünüzü test edin.
5. Önceki uygulama derleme çıktısını (artifact) ve bir veritabanı kurtarma planını saklayın.

Paylaşılan bir tip, derleme sırasında uyumsuz kodu yakalar. Ancak halihazırda
dağıtılmış daha eski bir istemcinin daha yeni bir sunucuyu çağırmasını engelleyemez.
Bu durum için geriye dönük uyumluluk veya koordineli bir dağıtım planlayın.

## Uyumluluk sorunu bildirme {#reporting-a-compatibility-problem}

Bir [issue](https://github.com/omnitron-dev/omni/issues) açarken paket sürümünü,
Node.js sürümünü, işletim sistemini, aktarım katmanını (transport), derleyici
yapılandırmasını ve küçük bir yeniden oluşturma örneğini ekleyin.
