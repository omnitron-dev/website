---
sidebar_position: 0
id: "tr/getting-started/package-registry"
slug: "/tr/docs/getting-started/package-registry"
title: "Paket kayıt defteri"
description: "Yayınlanmış paketleri belirteç olmadan kurun, paket kaynağını doğrulayın ve yönlendirme veya bütünlük hatalarını giderin."
locale: "tr"
canonicalId: "getting-started/package-registry"
canonicalSha256: "66bb25078d32decb"
---

# Omnitron kayıt defterine bağlanın {#connect-to-the-omnitron-registry}

**Oturum açmadan paket kurabilirsiniz.** Omnitron, Xec, Kysera ve üçüncü taraf bağımlılıkları için `https://registry.omnitron.dev/` adresini kullanın. Yalnızca yayıncıların özel erişime ihtiyacı vardır.

| İhtiyacınız olan | Nereden başlamalısınız |
| --- | --- |
| İlk paketi doğrulamak | [Yayınlanan sürümü okuyun](#access) |
| Bir uygulamayı yapılandırmak | [Proje kayıt defterini ayarlayın](#project) |
| CI ortamında derlemek | [Dondurulmuş kilit dosyasını kullanın](#ci) |
| Bir platform sürümü yayınlamak | [Yayınlama süreci](../community/contributing.md#release-process) |

## 1. Paket erişimini denetleyin {#access}

Herhangi bir proje ayarını değiştirmeden önce, [hızlı başlangıçta](./quickstart.md) kullanılan tam Titan sürümünü denetleyin.

```bash
npm view @omnitron-dev/titan@0.4.51 version --registry=https://registry.omnitron.dev/
```

Çıktı olarak `0.4.51` bekleyin. Bu komut, belirli bir paket için yayınlanmış üst verileri denetler. Kayıt defterinin kök dizini veya tek başına bir ping, o sürümün kullanılabilir olduğunu doğrulayamaz.

## 2. Proje kayıt defterini ayarlayın {#project}

Kayıt defteri `@omnitron-dev`, `@xec-sh` ve `@kysera` paketlerini barındırır ve üçüncü taraf bağımlılıklar için vekil sunucu görevi görür. Bu indirmeleri bir arada tutmak için hem varsayılan hem de kapsama özgü yönlendirmeleri ayarlayın.

### npm {#npm}

Aşağıdaki girdileri projenin `.npmrc` dosyasına ekleyin. npm, genel kurulumlarda proje dosyasını yoksayar; bu nedenle genel bir CLI kurarken `--registry=https://registry.omnitron.dev/` parametresini geçin.

```ini
registry=https://registry.omnitron.dev/
@omnitron-dev:registry=https://registry.omnitron.dev/
@xec-sh:registry=https://registry.omnitron.dev/
@kysera:registry=https://registry.omnitron.dev/
```

### pnpm 12 {#pnpm}

Bu eşlemeyi çalışma alanı kökündeki `pnpm-workspace.yaml` dosyasına birleştirin. Mevcut çalışma alanı paketlerini ve diğer ayarları koruyun. `@` girdisi varsayılan kayıt defterini belirler. Diğer girdiler ise sahip olunan üç kapsamı açıkça yönlendirir.

```yaml
registries:
  https://registry.omnitron.dev/:
    scopes: ["@", "@omnitron-dev", "@xec-sh", "@kysera"]
```

Kurulumdan önce çalışma alanından yönlendirmeyi denetleyin. Tarball URL'si `https://registry.omnitron.dev/` ile başlamalıdır.

```bash
pnpm view @omnitron-dev/titan dist.tarball
pnpm view @xec-sh/cli version
pnpm view @kysera/core version
```

## 3. Kurun ve doğrulayın {#verify}

Yeni bir proje için [hızlı başlangıcı](./quickstart.md) izleyin. Mevcut bir çalışma kopyası için sabitlenmiş paket yöneticisini ve kilit dosyasını kullanın. `pnpm-lock.yaml` varsa `pnpm install --frozen-lockfile` çalıştırın. `package-lock.json` varsa `npm ci` çalıştırın.

Bir kaynak commit'i, yayınlanmış bir paket ve çalışan bir arka plan hizmeti farklı sürümlere sahip olabilir. Bir yükseltmeyi teşhis etmeden önce kurulu paketi kayıt defteri etiketiyle karşılaştırın.

```bash
npm ls @omnitron-dev/titan
npm view @omnitron-dev/titan dist-tags.latest
```

Kesin bir sürüm için `dist.integrity` değerini kilit dosyasıyla ve [indirilen arşivin](../omnitron/releases.md#promoting-a-dependency-from-npm) SHA-512 özetiyle karşılaştırın. Çalışan bir düğüm için [her rolü inceleyin](../omnitron/cli.md#check-a-running-node).

## CI ortamında paketleri okuma {#ci}

Kayıt defteri yönlendirmesini, paket yöneticisi sabitlemesini ve kilit dosyasını commit edin. Yerelde çalıştırdığınız aynı dondurulmuş komutla kurulum yapın. Yayınlama kimlik bilgilerini derleme işlerinden, önbelleklerden ve günlüklerden uzak tutun.

[Web sitesi derlemesi](../lumen/this-site.md), kurulumdan önce paket yöneticisi arşivini kilit dosyasına göre denetler. Yayınlama ise ayrı bir [sürüm iş akışı](../community/contributing.md#release-process) kullanır.

## Kurulum sorunlarını teşhis etme {#troubleshooting}

| Belirti | Sonraki adım |
| --- | --- |
| Kurulumda `401` veya `E401` | Etkin URL'yi ve kullanıcı yapılandırmanızdaki güncel olmayan kayıt defteri kimlik bilgilerini denetleyin. Temiz bir ortamdan [paket denetimini](#access) tekrarlayın. |
| `403` | Kapsamı ve işlemi denetleyin. Herkese açık okuma erişimi yayınlama yetkisi vermez. |
| `404` | `npm view` ile tam paket adını ve sürümünü denetleyin. Sürümün yayınlandığını doğrulayın. |
| İstek eski bir kayıt defterine gidiyor | Çalışma alanı eşlemesini, ortam değişkeni geçersiz kılmalarını ve kilit dosyasındaki açık arşiv URL'lerini denetleyin. Kilitli bir URL'yi değiştirmeden önce arşiv özetini doğrulayın. |
| pnpm bir paketin çok yeni olduğunu bildiriyor | İçe aktarılan bir arşiv yakın tarihli bir yayınlanma zaman damgasına sahip olabilir. Yaş penceresi süresini bekleyin veya SHA-512 doğrulamasının ardından tam sürüm için geçici bir istisna talep edin. Çalışma alanı politikasını etkin tutun. |
| Bütünlük uyuşmazlığı | Durun. Yeniden denemeden önce tam sürümü, kayıt defteri yanıtını, kilit dosyasını ve sürüm makbuzunu karşılaştırın. |

Kayıt defterinin bir denetim uç noktası yoktur. [Web sitesi derlemesi](../lumen/this-site.md) kilitli sürümleri ayrı olarak denetler. Paket erişimi ve güvenlik uyarısı denetimleri birbirinden bağımsız olarak başarısız olabilir.
