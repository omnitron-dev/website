---
id: "tr/reference/compatibility"
slug: "/tr/docs/reference/compatibility"
title: "Uyumluluk ve durum"
description: "Çalışma zamanı gereksinimleri, paket sınırları, sürümleme ve uygulanmış API'ler ile tasarım önerileri arasındaki ayrım."
locale: "tr"
canonicalId: "reference/compatibility"
canonicalSha256: "b42719a612b51724"
---

# Uyumluluk ve durum {#compatibility-and-status}

[API dizini](./api-index.mdx), genel dışa aktarımların (public exports) bir Git anlık görüntüsünü kaydeder. Orada gösterilen commit'i kullandığınız derleme ile karşılaştırın. Kayıt defterinden (registry) kurulum için dağıtılan tip bildirimlerine ve tam paket sürümünüze ait etikete başvurun. [Sürüm notları](../community/changelog.md), yayınlanan özelliklere ve ilgili kılavuzlara bağlantı verir.

| Yüzey | Gereksinim veya sınır |
| --- | --- |
| Titan | Node.js 22 veya üzeri (isteğe bağlı Bun `>=1.2.0`), ESM |
| Lumen, `titan-lumen`, `netron-react` ve `testing` | Node.js 22.12 veya üzeri (`>=22.12.0`) |
| Omnitron CLI ve arka plan servisi (daemon) | 22.x üzerinde Node.js 22.14+, 23.x üzerinde 23.6+ veya 24+ ([kurulum gereksinimleri](../getting-started/installation.md#prerequisites)) |
| Depolama iş günlüğü (`openStorageJournal`) | POSIX ana makine ve `enableDefensive` ile `StatementSync.prototype.iterate` destekleyen Node.js `node:sqlite` (test edilen temel sürüm: Node.js 24.13.0) |
| Kaynak çalışma alanı | pnpm 12.31.0; kök `packageManager` alanındaki sürümü kullanın |
| TypeScript uygulamaları | Eski (legacy) dekoratörler ve dekoratör üstverisi; [hızlı başlangıç](../getting-started/quickstart.md) kılavuzuna bakın |
| Tarayıcı RPC | `netron-browser`; UI çatısından bağımsız olarak HTTP ve WebSocket |
| React entegrasyonu | `netron-react` ve Prism; React ve UI bağımlılıkları için `peerDependencies` alanlarına bakın |
| Diğer çalışma zamanları | [Çalışma zamanları arası testler](../testing/cross-runtime.md) seçili paketleri kapsar; Bun veya Deno üzerinde arka plan servisi (daemon) desteğini garanti etmez |
| Arka plan servisi (daemon) IPC | Unix soketleri; arka plan servisini benimsemeden önce işletim sisteminizi ve dağıtım hedefinizi doğrulayın |
| Altyapı sağlama | Kapsayıcı tabanlı altyapı için Docker; [bare-metal](../deployment/bare-metal.md) kurulumun ayrı gereksinimleri vardır |
| Dokümantasyon sitesi | Kendi bildirim dosyasına ve TypeScript sürümüne sahip ayrı bir Lumen tüketicisi; yayınlanmamış kaynak kod için kanonik SDK köprüsünü, yayınlanmış paketler için kayıt defteri kilit dosyasını kullanın |

## Uygulanmış API ve tasarım karşılaştırması {#implemented-api-versus-design}

[Agent Studio](../omnitron/studio.md#team-room) ve [Olay akışları](../omnitron/flows.md), 0.4.15 sürümünden beri kullanılabilir olan iş akışlarını içerir (güncel sürüm: `0.4.47`). **Design proposal** veya **Design RFC** olarak işaretlenen sayfalar ek garantileri ya da uygulama düzeyindeki davranışları açıklar.
[Yetkilendirme bölümü](../auth/index.md) bu tür tasarımları içerir; eksiksiz bir izin sistemi kuran bir anahtar değildir.

Arka plan servisi (daemon) `admin`, `operator` ve `viewer` operatör rollerini tanımlar. Erişim,
her metodun açık rol listesine göre denetlenir. Kontrol düzlemi kimlik bilgileri
ayrı bir servis kimliği kullanır. Sınırlar için [Kimlik Doğrulama ve RBAC](../omnitron/auth-rbac.md)
sayfasına bakın; uygulamalar kendi son kullanıcı rollerini tanımlar.

## Sürümleme {#versioning}

Omnitron 1.0 öncesi aşamadadır. Küçük (minor) bir sürüm genel bir sözleşmeyi değiştirebilir.
Yükseltme yapmadan önce:

1. [Değişiklik günlüğünü](../community/changelog.md) ve ilgili geçiş kılavuzunu okuyun.
2. Paket kilit dosyasını commit edin ve doğrudan bu bağımlılık grafiğinden derleme yapın.
3. Hem sunucuyu hem de istemciyi hedeflenen sözleşmeye göre derleyin.
4. Gerçek bir RPC çağrısı, kimlik doğrulama ve kurtarma prosedürünüzü test edin.
5. Önceki uygulama derleme çıktısını (artifact) ve bir veritabanı kurtarma planını saklayın.

Paylaşılan bir tip, uyumsuz kodu derleme sırasında yakalar. Ancak
halihazırda dağıtılmış daha eski bir istemcinin daha yeni bir sunucuyu çağırmasını engelleyemez.
Bu durum için geriye dönük uyumluluk veya koordineli bir dağıtım planlayın.

## Uyumluluk sorunu bildirme {#reporting-a-compatibility-problem}

Bir [hata kaydında](https://github.com/omnitron-dev/omni/issues) paket sürümünü,
Node.js sürümünü, işletim sistemini, aktarım katmanını,
derleyici yapılandırmasını ve küçük bir yeniden oluşturma örneğini ekleyin.
