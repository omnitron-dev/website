---
sidebar_position: 1
id: "tr/foundations/principles"
slug: "/tr/docs/foundations/principles"
title: "İlkeler"
description: "Tüm yığın genelinde gizlilik, sahiplik, paylaşılan sözleşmeler ve hesap verebilir işletim."
locale: "tr"
canonicalId: "foundations/principles"
canonicalSha256: "c70e19e0e5eac7e5"
---

# İlkeler {#principles}

Omnitron, uygulama kodunu ve operasyonları barındırabileceğiniz ve inceleyebileceğiniz tek bir sistemde bir araya getirir. Gizlilik, güvenlik ve güvenilir işletim bu sistemin sınırlarını belirler.

## Sahipliği açık tutun {#keep-ownership-explicit}

Sistemin nerede çalışacağını, verilerinin nerede saklanacağını ve onu kimin kontrol edebileceğini operatör seçer. Zorunlu bir satıcı kontrol düzlemi yoktur. Operasyonel telemetri, yapılandırılmış depolama ve filo bağlantıları aracılığıyla operatöre hizmet eder.

Harici bağlantıları belgeleyin, uygulama yetkisini operatör yetkisinden ayırın ve sürüm ile kurtarma sonuçlarını görünür tutun. Bunlar, kendi kendine barındırmanın tek başına bir sistemi güvence altına aldığına dair bir vaat değil, mühendislik sözleşmeleridir. [Gizlilik ve sahiplik kılavuzu](./privacy.md) bu sınırları ayrıntılı olarak açıklar.

## Sözleşmeleri paylaşın {#share-contracts}

Netron istemcileri, bir istemci SDK'sı üretmeye gerek kalmadan servis arayüzlerine karşı derlenebilir. Bu tipleri paylaşılan bir pakette tutun veya yalnızca tip (type-only) içe aktarmaları kullanın. Bağımsız olarak dağıtılan çağırıcılar farklı davranışlara ihtiyaç duyduğunda sözleşmeyi sürümleyin.

TypeScript imzası derleme zamanı kısıtıdır. Çalışma zamanında girdileri doğrulayın, çağırıcıların kimliğini doğrulayın ve korunan her işlemi yetkilendirin. Serileştirme bu kontrollerin yerini tutmaz.

## Açıkça birleştirin {#compose-explicitly}

Modüllerde sağlayıcıları, içe aktarmaları ve dışa aktarmaları bildirin. Uygulamaların değişkenlik gösterdiği yerlerde enjeksiyon belirteçleri (injection tokens) kullanın. Yapılandırma ve günlükleme varsayılan olarak çekirdek modüller şeklinde kaydedilir; ek yetenekler isteğe bağlı olarak etkinleştirilir.

Modül bağımlılıkları yine de önemlidir. Dağıtık bir kilit Redis gerektirir; bir veritabanı modülü ise bir sürücü ve canlı bir bağlantı gerektirir. Bir sistemi birleştirmeden önce [modül haritasını](../titan/modules/module-map.mdx) okuyun.

Titan isteğe bağlı dosya sistemi keşfini destekler, ancak açık modül kaydı başlangıç bağımlılıklarını incelemeyi kolaylaştırır.

## Yaşam döngüsünü gözlemlenebilir yapın {#make-lifecycle-observable}

Servisler başlatma ve ayağa kalkma sırasında kaynakları edinir, ardından kapanma sırasında bunları serbest bırakır. Zaman aşımları belirleyin ve kapanmayı devam eden işler için güvenli hale getirin. Mutlu yolun (happy path) yanı sıra başarısız başlatma ve kesintiye uğramış kapanma senaryolarını da test edin.

[Yaşam döngüsü referansı](../titan/application/lifecycle.md) sıralamayı açıklar. İlişkisiz sağlayıcıların tam iç içe geçme sırasına bel bağlamaktan kaçının.

## Çalışma zamanını denetimden ayırın {#separate-runtime-from-supervision}

Bir Titan uygulaması normal bir süreçtir. Dağıtımınıza uygun bir süreç denetleyicisi kullanın. Proje modeline, altyapı yönetimine, sürüm iş akışına veya uzaktan operasyonlara ihtiyaç duyduğunuzda Omnitron'u ekleyin.

CLI ve web konsolu, arka plan servisinin (daemon) RPC servislerini kullanır. Operasyonel erişimin kendi kimliği ve izinleri vardır; aynı aktarımı paylaşmak her çağırıcıya aynı yetkiyi vermez.

## Olanları raporlayın {#report-what-happened}

Tiplenmiş hatalar döndürün, arızaları teşhis etmek için yeterli bağlamı günlükleyin ve hassas ayrıntıları genel yanıtlardan uzak tutun. Hazır olma durumu (readiness), başarılı süreç başlatma ve başarılı bir dağıtım farklı iddialardır. Her birini kendi sahibi olan katmanda doğrulayın.

Dağıtım pratikleri için [Üretime hazır olma](../deployment/production-readiness.md) bölümüyle devam edin.
