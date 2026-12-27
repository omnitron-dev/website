---
sidebar_position: 1
id: "tr/intro"
slug: "/tr/docs/intro"
title: "Giriş"
description: "Bir eğitim seçin, çalışan bir düğümü inceleyin, bir dağıtımı takip edin veya genel bir API bulun."
locale: "tr"
canonicalId: "intro"
canonicalSha256: "d2e2f69bd6d8d16b"
---

# Omnitron'a başlangıç {#get-started-with-omnitron}

Bir TypeScript servisi geliştirin, bir istemci bağlayın veya servisleri kendi makinelerinizde çalıştırın.
Bir istemcinin HTTP üzerinden `signals.read()` çağrısı yapmasını görmek için
[hızlı başlangıç](./getting-started/quickstart.md) ile başlayın. Örneği Node.js ve npm ile
kendi makinenizde çalıştırın. Hesap, veritabanı, Docker veya arka plan servisi (daemon) gerekmez.

## Bir başlangıç noktası seçin {#choose-a-starting-point}

| Ne yapmak istiyorum… | Buradan başlayın | Sonucu kontrol edin |
| --- | --- | --- |
| Bir paket kurmak | [Paket kayıt defteri](./getting-started/package-registry.md) | Oturum açmadan belirli bir Titan sürümünü okuyun |
| Uygulama yaparak öğrenmek | [Uygulama eğitimi](./tutorial/index.md) | Bir React istemcisinden bir servisi çağırın |
| Çalışan bir düğümü kontrol etmek | [CLI durumu](./omnitron/cli.md#check-a-running-node) | Sahip süreci (owner), derlemeyi ve alt süreçleri eşleştirin |
| Tek bir yığını (stack) incelemek | [Salt okunur bir komut oluşturun](./omnitron/cli.md#inspect-one-stack) | Uygulama sağlığını altyapı hazırlık durumuyla karşılaştırın |
| Bir sürüm yayınını takip etmek | [Dağıtım kontrolleri](./omnitron/cli.md#trace-a-deployment) | Seçilen sürümü ve çalışan her nesli doğrulayın |
| Bir paket veya sembol bulmak | [API dizini](./reference/api-index.mdx) | İçe aktarma yolunu ve kaynağı kendi derlemenizle karşılaştırın |
| Sistemin nerede çalıştırılacağına karar vermek | [Gizlilik ve sahiplik](./foundations/privacy.md) | Her veri deposunu ve harici bağlantıyı belirleyin |

## Teknoloji yığını {#the-stack}

[Titan](./titan/overview.md) servisinizi çalıştırır. [Netron](./titan/netron.md), servisi HTTP veya WebSocket
üzerinden bir tarayıcı istemcisine bağlar.
[Prism](./frontend/prism/index.md) React bileşenleri sağlar.
[Lumen](./lumen/overview.md) dokümantasyon yayınlar.

[Omnitron denetleyicisi](./omnitron/overview.md) isteğe bağlıdır. Süreçleri ve altyapıyı
CLI ve Konsol üzerinden yönetir.
Bir komutu backend, owner ve guardian katmanları boyunca izlemek için
[bir düğümü keşfedin](./omnitron/architecture.md).

## Ağ üzerindeki sözleşmeler {#contracts-across-the-wire}

Bir TypeScript tipini paylaşmak, her iki taraf da aynı sözleşmeye göre derlendiğinde
hataları erken yakalar. Çalışma zamanında ise bağımsız olarak dağıtılan servisler için
[girdileri doğrulayın](./titan/validation/overview.md),
[çağıranların kimliğini doğrulayın](./titan/netron/authentication.md) ve
[servisleri sürümlendirin](./titan/netron/services.md).

## Yetenekleri bilinçli olarak ekleyin {#add-capabilities-deliberately}

Sonraki görevi [geliştirici haritasından](./getting-started/developer-map.md) seçin.
Her kılavuzu somut bir kontrol adımıyla eşleştirir. Tek tek paketlerin yaşam döngüsü
gereksinimleri ve yapılandırması için [Titan modül haritasını](./titan/modules/module-map.mdx) kullanın.

## Bir tasarımı benimsemeden önce uygulama durumunu okuyun {#read-implementation-status-before-adopting-a-design}

Bir **Design RFC** bir öneriyi tanımlar. Örneğin,
[yetkilendirme tasarımı](./auth/index.md), denetleyicinin
[operatör rollerinden](./omnitron/auth-rbac.md) daha fazlasını kapsar. Çalıştırdığınız sürüm için
[uyumluluk](./reference/compatibility.md) ve [sürüm notları](./community/changelog.md) sayfalarını kontrol edin.

## Kaynak koddan çalışma {#work-from-source}

[Platform](https://github.com/omnitron-dev/omni) ve
[dokümantasyon](https://github.com/omnitron-dev/website) ayrı depolara sahiptir.
[Katkı kılavuzu](./community/contributing.md) her ikisinin de nasıl doğrulanacağını açıklar.
