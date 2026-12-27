---
sidebar_position: 1
id: "tr/deployment/index"
slug: "/tr/docs/deployment"
title: "Dağıtım"
description: "Bir yığın değişikliğini önizleyin, her süreçteki sürümü doğrulayın ve yeni yazma işlemlerini koruyan bir geri dönüş planlayın."
locale: "tr"
canonicalId: "deployment/index"
canonicalSha256: "04c0e47799acb818"
---

# Sürüm dağıtın {#deploy-a-release}

Mevcut bir Omnitron yığını için herhangi bir şeyi durdurmadan önce kurulu sürümü belirleyin ve bir sonrakini önizleyin. İlk kurulum için [bir hedef seçin](#choose-your-path) ve [projeyi ve yığını kaydedin](../omnitron/projects.md).

## Mevcut bir yığını inceleyin {#inspect-a-stack}

Bu örneklerde `example` proje, `test` ise yığındır. Bunların yerine denetleyicinizde kayıtlı adları kullanın. Bu komutlar yalnızca durumu okur.

```bash
omnitron stack status example test
omnitron release status example
omnitron release list
```

| Kanıt | Size ne söyler | Sonraki kontrol |
| --- | --- | --- |
| Sürüm kataloğu | Hangi derlemelerin kullanılabilir olduğunu | `omnitron release show` ve sürüm kimliği ile manifestoyu açın |
| Seçili sürüm | Denetleyicinin hangi derlemeyi çalıştırmayı amaçladığını | Düğüm, manifesto ve gerçek uygulama nesillerini karşılaştırın |
| Süreç sağlığı | Şu anda hangi bağımlılıkların yanıt verdiğini | Normal ağ geçidi üzerinden kullanıcıya dönük rotayı test edin |

Tamamlanmamış bir `release status` komutu `2` koduyla sonlanır. Sonucu otomasyonda kullanmadan önce eksik kanıtları giderin. [CLI referansı](../omnitron/cli.md#releases) kurulu arşivlerin incelenmesini de kapsar.

## Değişikliği önizleyin {#preview-the-change}

[Nitelikli bir sürüm](../omnitron/releases.md#deploy-a-qualified-release) seçin. Kabuğunuzda `RELEASE_ID` değişkenini tam katalog kimliğine ayarlayın. Tek başına bir Git commit'i hedef çalışma zamanını, manifestoyu veya başarılı derleme kontrollerini tanımlayamaz.

```bash
omnitron release show "$RELEASE_ID"
omnitron stack check-release example test "$RELEASE_ID"
omnitron stack start example test --release "$RELEASE_ID" --dry-run
```

Denetleyicinin bir arşiv getirmesi gerekiyorsa Console'da **Fetch and verify** seçeneğini veya aynı proje, yığın ve sürüm kimliğiyle `omnitron stack prepare-release` komutunu kullanın. Hazırlık işlemi kataloğa yazabilir. İşlem tamamlandıktan sonra kontrolleri tekrarlayın.

Alıcıyı, sürümü, altyapıyı, geçiş geçmişini ve geri dönüş yolunu gözden geçirin. Dağıtım incelemesi gereken durumlarda denetleyicinin döndürdüğü kesin eylemi kullanın. Değiştirilen bir seçimi veya süresi dolmuş bir incelemeyi uygulamadan önce yeniden kontrol edin. Bkz. [başlatma ve durdurma kuralları](../omnitron/cli.md#stack-management).

## Başlatmayı takip edin {#follow-the-launch}

Console'da projenin **Deployments** görünümünü açın ve hedef yığını seçin. Yeniden denemeler boyunca aynı etkinliği açık tutun. Bir terminalden aktarımı ve çalışan uygulamaları ayrı ayrı inceleyin.

```bash
omnitron stack progress example test
omnitron stack status example test
omnitron release status example
```

Bağlantı kesilirse yeniden denemeden önce [alıcının kanıtlarını inceleyin](../omnitron/releases.md#remote-start-evidence). Hedeflenen her nesil çalışmaya başladığında alıcı üzerindeki sürüm kimliğini, manifestoyu ve hazırlık durumunu doğrulayın. Ardından ağ geçidi üzerinden gerçek bir isteği test edin. Tek başına tamamlanmış bir aktarım yalnızca teslimatı doğrular.

## Yolunuzu seçin {#choose-your-path}

| Hedef | Buradan başlayın |
| --- | --- |
| Bir Linux ana makinesi veya VM | [systemd ile çalıştırma](./bare-metal.md) |
| Tek bir ana makinede bir konteyner | [Docker Compose](./docker.md) |
| Harici bir zamanlayıcı kullanan bir küme | [Kubernetes](./kubernetes.md) |
| Yönetilen bir uygulama platformu | [PaaS](./paas.md) |

Her süreç için tek bir sahip seçin. Harici platform bir servisi doğrudan yönetiyorsa o servis için platformun kendi dağıtım ve geri alma kontrollerini kullanın.

## Operasyonel kontrol listesi {#cross-cutting-concerns}

### Gönderdikleriniz {#what-you-ship}

Nitelikli arşivleri, manifestoyu, proje bildirimlerini ve statik varlıkları bir arada tutun. Kaynak commit'i, platformu ve çalışma zamanını kaydedin. Sürümü taşımadan önce [derleme hedefini doğrulayın](../omnitron/releases.md#match-the-execution-target).

### Hedefin sağladıkları {#what-you-provide-at-the-target}

[Node.js sürümünü](../getting-started/installation.md#prerequisites), disk alanını ve bildirilen her veritabanı, önbellek ile nesne deposuna erişimi kontrol edin. Herhangi bir konteyneri değiştirmeden önce kalıcı birimlerin kimliklerini kaydedin.

### Ortam değişkenleri {#environment-variables--the-canonical-set}

| Ayar | Kapsam |
| --- | --- |
| `OMNITRON_HOME` | Örnek durumu. Servis ve CLI'ı için aynı dizini kullanın. |
| `OMNITRON_RELEASES_DIR` | Mevcut mutlak [sürüm depolama dizini](../omnitron/releases.md#choose-build-storage) |
| Uygulama değişkenleri | Her servisin yapılandırma kaynakları ve ortam öneki tarafından tanımlanır |

### Günlükler ve metrikler {#logs-and-metrics}

Rol derlemelerini, süreçleri ve gözlem yaşını eşleştirmek için [düğüm durumunu](../omnitron/cli.md#check-a-running-node) kullanın. Uygulama günlüklerini başarısız aşama ve aynı nesille karşılaştırın. Tek başına sağlıklı bir yönetim uç noktası uygulamanın hazır olduğunu doğrulayamaz.

### Gizli bilgiler {#secrets}

Kimlik bilgilerini sürüm kaynaklarından, günlüklerden ve dağıtım örneklerinden uzak tutun. Hedefin gizli bilgi sağlayıcısını yapılandırın ve servis hesabı altında erişimi doğrulayın.

### Geçişler {#migrations}

[Geçiş geçmişini](../omnitron/releases.md#inspect-migration-provenance) canlı şema ile karşılaştırın. Bir kesinti ve yeni yazma işlemlerinden sonra geri dönüş provası yapın. `--infrastructure preserve` ile başlatma, kurulumu ve geçişleri atlar. Sürüm bunlardan birini gerektiriyorsa incelenmiş bir uzlaştırma planı kullanın.

### Yedeklemeler {#backups}

`omnitron backup list` ve `omnitron backup schedules` komutlarını kontrol edin. Veritabanını, sahibini, zaman damgasını ve test edilmiş bir geri yükleme hedefini kaydedin. Veritabanı argümanı olmadan `omnitron backup create`, yerel olarak sağlanan tüm yığın veritabanlarını hedefler. Bkz. [yedekleme kapsamları ve geri yükleme kontrolleri](../omnitron/cli.md#backups).

### Sürüm sırasında erişilebilirlik {#zero-downtime-deploys}

Bir worker yeniden yüklemesi ile bir yığın dağıtımının farklı etkileri vardır. Durdurma gerektiğinde `omnitron stack stop example test --dry-run` ile durdurmayı önizleyin. Etkilenen tüm uygulamaları ve konteynerleri gözden geçirin. Bakım penceresini ayarlamadan önce veritabanı kurtarma, önbellek yükleme ve bağımlılık yoklamaları için zaman tanıyın.

### Çoklu bölge {#multi-region}

Tek bir hedefle başlayın. Başka bir bölgeyi değiştirmeden önce o hedefin sürümünü ve normal istek yolunu doğrulayın. Bölgelerin veriyi nasıl paylaştığını ve hangi kopyanın yazma işlemlerini kabul ettiğini belgeleyin.

### Gözlemlenebilirlik kontrol listesi {#observability-checklist}

- Her uygulama için seçili ve çalışan sürümleri karşılaştırın.
- Birden fazla yoklama boyunca kararlı süreç nesillerini ve yeniden başlatma sayılarını doğrulayın.
- Normal giriş (ingress) üzerinden bağımlılıkları ve bir kullanıcı isteğini doğrulayın.

### Güvenlik kontrol listesi {#security-checklist-deploy-time}

- İşlem için alıcı kimliğini ve erişim kapsamını doğrulayın.
- Yönetim arayüzlerini hedeflenen yönetim ağında tutun.
- Sürüm özetini (digest) ve kurtarma yapıtlarının kaynağını kontrol edin.

### Geri alma {#rollback}

**Mevcut** şemayı ve yeni kayıtları okuyabilen son nitelikli sürümü seçin. Bu sürüm kimliği ve mevcut alıcı ile [önizlemeyi](#preview-the-change) tekrarlayın. Yazma işlemlerini silecekse test edilmiş uyumlu kurtarma sürümünü kullanın veya durup veri kurtarma planını gözden geçirin.

İncelenmiş eylemi uygulayın ve [başlatma doğrulamasını](#follow-the-launch) tekrarlayın. Eski uygulama bazlı komutlar dağıtımı ve geri almayı reddeder. [CLI davranışına bakın](../omnitron/cli.md#stack-deployment-and-rollback).

## Bu kılavuzları elinizin altında tutun {#read-the-per-target-guides}

[Linux](./bare-metal.md#updating) kılavuzu servis güncellemelerini kapsar.
[Kubernetes](./kubernetes.md#topology) kılavuzu hangi denetleyicinin hangi sürece sahip olduğunu gösterir.

## Ayrıca bakınız {#see-also}

- [Bir sürüm derleme ve inceleme](../omnitron/releases.md#build-and-inspect)
- [Düğüm ve filo mimarisi](../omnitron/architecture.md)
- [Proje ve yığın işlemleri](../omnitron/projects.md)
