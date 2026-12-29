---
id: "tr/reference/compatibility"
slug: "/tr/docs/reference/compatibility"
title: "Uyumluluk ve durum"
description: "Çalışma zamanı gereksinimleri, paket sınırları, sürümleme ve uygulanmış API'ler ile tasarım önerileri arasındaki ayrım."
locale: "tr"
canonicalId: "reference/compatibility"
canonicalSha256: "0fc9b649dfeaef01"
---

# Uyumluluk ve durum {#compatibility-and-status}

[API dizini](./api-index.mdx), herkese açık dışa aktarımların bir Git anlık görüntüsünü kaydeder. Orada gösterilen commit'i kullandığınız derlemeyle karşılaştırın. Kayıt defteri üzerinden yapılan bir kurulum için, paketle birlikte gelen bildirimlere ve tam paket sürümünüze ait etikete bakın. [Sürüm notları](../community/changelog.md), yayınlanan özelliklere ve bunların kılavuzlarına bağlantı verir.

| Yüzey | Gereksinim veya sınır |
| --- | --- |
| Titan | Node.js 22 veya daha yeni (Bun `>=1.2.0` isteğe bağlı), ESM |
| Lumen, `titan-lumen`, `netron-react` ve `testing` | Node.js 22.12 veya daha yeni (`>=22.12.0`) |
| Omnitron CLI ve daemon | 22.x üzerinde Node.js 22.14+, 23.x üzerinde 23.6+ veya 24+ ([kurulum gereksinimleri](../getting-started/installation.md#prerequisites)) |
| Kaynak çalışma alanı | pnpm 12.16.1; kök `packageManager` alanındaki sürümü kullanın |
| TypeScript uygulamaları | Eski dekoratörler ve dekoratör üstverisi; [hızlı başlangıca](../getting-started/quickstart.md) bakın |
| Tarayıcı RPC | `netron-browser`; HTTP ve WebSocket, UI çatısından bağımsız |
| React entegrasyonu | `netron-react` ve Prism; React ve UI bağımlılıkları için bunların `peerDependencies` alanlarına bakın |
| Diğer çalışma zamanları | [Çapraz çalışma zamanı testleri](../testing/cross-runtime.md) seçili paketleri kapsar; Bun veya Deno üzerinde daemon desteği sağlamaz |
| Daemon IPC | Unix soketleri; daemon'ı benimsemeden önce işletim sisteminizi ve dağıtım hedefinizi doğrulayın |
| Altyapı sağlama | Konteyner tabanlı altyapı için Docker; [bare-metal](../deployment/bare-metal.md) ayrı gereksinimlere sahiptir |
| Dokümantasyon sitesi | Kendi manifestosuna ve TypeScript sürümüne sahip ayrı bir Lumen tüketicisi; yayınlanmamış kaynak için kanonik SDK köprüsünü ve yayınlanmış paketler için bir kayıt defteri kilidini kullanın |

## Uygulanmış API ve tasarım karşılaştırması {#implemented-api-versus-design}

[Agent Studio](../omnitron/studio.md#team-room) ve [Olay akışları](../omnitron/flows.md), 0.4.15 sürümünden beri kullanılabilir olan iş akışlarını içerir (mevcut sürüm: `0.4.43`). **Design proposal** veya **Design RFC** olarak işaretlenmiş sayfalar ek garantileri veya uygulama düzeyindeki davranışları açıklar. [Yetkilendirme bölümü](../auth/index.md) bu tür tasarımları içerir; eksiksiz bir izin sistemi kuran bir anahtar değildir.

Daemon `admin`, `operator` ve `viewer` operatör rollerini tanımlar. Erişim, her yöntemin açık rol listesine göre kontrol edilir. Kontrol düzlemi kimlik bilgileri ayrı bir hizmet kimliği kullanır. Sınırlar için [Kimlik Doğrulama ve RBAC](../omnitron/auth-rbac.md) sayfasına bakın; uygulamalar kendi son kullanıcı rollerini tanımlar.

## Sürümleme {#versioning}

Omnitron 1.0 öncesi aşamadadır. Bir minör sürüm herkese açık bir sözleşmeyi değiştirebilir. Yükseltmeden önce:

1. [Değişiklik günlüğünü](../community/changelog.md) ve ilgili geçiş kılavuzunu okuyun.
2. Paket kilit dosyasını commit edin ve tam olarak o bağımlılık grafiğinden derleme yapın.
3. Hem sunucuyu hem de istemciyi hedeflenen sözleşmeye göre derleyin.
4. Gerçek bir RPC çağrısı, kimlik doğrulama ve kurtarma prosedürünüzü uygulayarak test edin.
5. Önceki uygulama yapıtını ve bir veritabanı kurtarma planını saklayın.

Paylaşılan bir tip derleme sırasında uyumsuz kodu yakalar. Ancak halihazırda dağıtılmış eski bir istemcinin daha yeni bir sunucuyu çağırmasını engelleyemez. Bu durum için geriye dönük uyumluluk veya koordineli bir dağıtım planlayın.

## Uyumluluk sorunu bildirme {#reporting-a-compatibility-problem}

Bir [sorun kaydında](https://github.com/omnitron-dev/omni/issues) paket sürümünü, Node.js sürümünü, işletim sistemini, aktarım katmanını, derleyici yapılandırmasını ve küçük bir yeniden oluşturma örneğini paylaşın.
