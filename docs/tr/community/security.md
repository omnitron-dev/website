---
sidebar_position: 2
id: "tr/community/security"
slug: "/tr/docs/community/security"
title: "Güvenlik politikası"
description: "Güvenlik açıklarının nasıl bildirileceği, desteklenen sürümler ve açıklama SLA'sı."
locale: "tr"
canonicalId: "community/security"
canonicalSha256: "7482d9458ba08f34"
---

# Güvenlik politikası {#security-policy}

## Desteklenen sürümler {#supported-versions}

| Sürüm | Destekleniyor mu |
| ------- | :-------: |
| `0.x.x` (güncel) | ✓ |
| `0.1.0` öncesi geliştirme sürümleri | ✗ |

Kararlı sürümler başladığında destek pencereleri şu şekilde olacaktır:

- **Güncel ana sürüm (major)** — tam güvenlik ve hata düzeltmeleri.
- **Önceki ana sürüm (major)** — bir sonraki ana sürümün yayınlanmasından
  sonraki 12 ay boyunca yalnızca güvenlik düzeltmeleri.

## Güvenlik açığı bildirme {#reporting-a-vulnerability}

Güvenlik bildirimleri için **herkese açık GitHub issue'ları açmayın**.

Bildirimleri şu adrese e-posta ile gönderin: **security@omnitron.dev**

Bildirimde şunlara yer verin:

1. Etkilenen paket(ler) ve sürüm(ler).
2. Güvenlik açığının net bir açıklaması.
3. Yeniden oluşturma adımları veya kavram kanıtı (PoC) kodu.
4. Etki değerlendirmesi (veri sızıntısı, RCE, DoS vb.).
5. Biliniyorsa önerilen azaltma yöntemi.
6. Adınız ve kurumunuz (isteğe bağlı — teşekkür belirtimi için).

Hassas materyaller için, ekleri paylaşmadan önce özel bir kanal ayarlamak ve alıcının şifreleme anahtarını doğrulamak amacıyla ilk e-postayı kullanın.

## Sonrasında ne olur {#what-happens-next}

| Zaman Çizelgesi | Ne yapıyoruz |
| -------- | ---------- |
| **24 saat** | Bildiriminizin alındığını teyit ederiz. |
| **72 saat** | İlk değerlendirme; önem derecesi sınıflandırması. |
| **7 gün** | Onaylanan güvenlik açığı → geliştirme aşamasında düzeltme; uygunsa CVE atanması. |
| **30 gün** | Yama yayınlanır (kritik veya aktif olarak istismar edilen açıklar için daha erken). |
| **+30 gün** | İsteğiniz doğrultusunda adınızla birlikte kamuya açıklama. |

Olağanüstü derecede kritik sorunlar (aktif istismar, kitlesel
etki) için zaman çizelgesi sıkıştırılır — sizinle daha hızlı
bir süreç üzerinde koordinasyon sağlarız.

## Önem derecesi sınıflandırması {#severity-classification}

CVSS v3.1 temel puanlarını kullanıyoruz:

| Puan | Önem Derecesi | Yanıt |
| ----- | -------- | -------- |
| 9.0 – 10.0 | **Kritik** | 7 gün içinde yama; koordineli açıklama |
| 7.0 – 8.9  | **Yüksek** | 14 gün içinde yama |
| 4.0 – 6.9  | **Orta** | Bir sonraki düzenli sürümde yama (≤ 30 gün) |
| 0.1 – 3.9  | **Düşük** | Bir sonraki düzenli sürümde yama (≤ 60 gün) |

## Kamuya açıklama {#disclosure}

Bir düzeltme yayınlandığında:

1. GitHub üzerinde bir **güvenlik duyurusu (security advisory)** yayınlarız.
2. Sürüm notları, (atandıysa) bir CVE referansı ile düzeltmeyi vurgular
   ve bildirene teşekkür eder.
3. Kullanıcılar şu kanallar üzerinden bilgilendirilir:
   - Dokümantasyon sitesindeki sürüm akışı.
   - GitHub Security Advisories.
   - `@omnitron-dev/titan` npm paketi güvenlik duyurusu.

## Kapsam {#scope}

Kapsam dahilinde: [omni](https://github.com/omnitron-dev/omni) deposundan
yayınlanan `@omnitron-dev/*` altındaki her npm paketi.

Kapsam dışı:

- omnitron.dev adresindeki dokümantasyon sitesi (GitHub issue'larına bildirin;
  güvenlik açısından hassas değildir).
- Üçüncü taraf eklentiler / topluluk modülleri — ilgili
  bakımcılara bildirin.
- Üst akış (upstream) bağımlılıklardaki sorunlar — önce ilgili
  projelere bildirin; alt akış yama sürecini koordine ederiz.

## İlk olarak nelere bakıyoruz {#what-we-look-at-first}

En yüksek riskli alanlar:

1. **Kimlik doğrulama (Auth)** — JWT doğrulama, oturum yönetimi, belirteç
   bağlama, yenileme rotasyonu.
2. **RPC** — wire-format ayrıştırma (MessagePack), ara katman (middleware),
   rota yetkilendirmesi.
3. **Veritabanı** — RLS, sorgu oluşturma, parametre bağlama.
4. **Süreç denetimi** — Omnitron arka plan hizmeti RBAC'ı, gizli bilgi
   depolama, alt süreç yalıtımı.
5. **Altyapı sağlama (provisioning)** — Docker konteyner yapılandırması,
   yalın donanım (bare-metal) SSH yürütme.

## Onur listesi {#hall-of-fame}

Güvenlik açıklarını sorumlu bir şekilde bildiren araştırmacılar (adlarının
geçmesine izin verenler):

*Henüz kimse yok — platform bir liste için henüz çok yeni. İlk siz olun.*

## Sıkılaştırma rehberi {#hardening-guidance}

Modül başına üretim ortamı dağıtım kontrol listeleri:
[Güvenlik kontrol listesi](../titan/modules/security-checklist.mdx).

Operatör tarafı sıkılaştırma:
[Omnitron Kimlik Doğrulama ve RBAC](../omnitron/auth-rbac.md) ve
[En iyi uygulamalar](../omnitron/best-practices.md).

## Geçmiş duyurular {#past-advisories}

Yayınlanan raporlar ve etkilenen sürümler için [proje güvenlik duyurularına](https://github.com/omnitron-dev/omni/security/advisories) başvurun.

## İletişim {#contact}

- **Güvenlik açığı bildirimleri**: security@omnitron.dev (PGP isteğe bağlı)
- **Genel güvenlik soruları**: GitHub Discussions üzerinden tartışın

Platformu güvende tutmaya yardımcı olduğunuz için teşekkür ederiz.
