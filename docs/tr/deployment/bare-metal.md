---
sidebar_position: 5
id: "tr/deployment/bare-metal"
slug: "/tr/docs/deployment/bare-metal"
title: "systemd ile Linux"
description: "Bir Linux ana makinesinde veya sanal makinesinde servis kapsamını belirleyin, gözetimi hazırlayın ve bir sürümü doğrulayın."
locale: "tr"
canonicalId: "deployment/bare-metal"
canonicalSha256: "5bc3f717f9eaaa90"
---

# Omnitron'u systemd ile Linux üzerinde çalıştırma {#run-omnitron-on-linux-with-systemd}

Hizmet hesabıyla ve ona ait örnek (instance) diziniyle başlayın. Mevcut bir ana makinede, birimleri, çalışma zamanını veya uygulama seçimini değiştirmeden önce geçerli kurulumu inceleyin. Kurtarma işlemleri için mevcut rol derlemelerini ve uygulama sürüm kimliklerini saklayın.

## Topoloji {#topology}

[Yerleşik modda](../omnitron/architecture.md#component-map) systemd, owner ve guardian rollerini gözetir. Guardian ise backend'i gözetir. Owner, uyumlu bir backend devri sırasında kesintisiz çalışmaya devam edebilen uygulama süreçlerini yürütür.

```mermaid
flowchart TB
  OS[systemd] --> Owner
  OS --> Guardian
  Guardian --> Backend
  Backend -->|management requests| Owner
  Owner --> Applications
```

Gerçek modu `omnitron status` ile kontrol edin. Tek başına çalışan bir daemon, tek bir servise sahip olabilir. Kurulumunuzun bildirdiği rol bilgilerini kullanın.

## Ön koşullar {#prerequisites}

- CLI ve uygulamalar için [çalışma zamanı gereksinimlerini](../getting-started/installation.md#prerequisites) kontrol edin.
- Bir hesap ve kalıcı bir örnek dizini seçin. Bu örneği incelerken aynı `OMNITRON_HOME` değerini kullanın.
- Yeni çalışma zamanı, saklanan sürüm ve kurtarma verileri için disk alanını kontrol edin. Hizmet hesabının uygulama yapılandırmasını okuyabildiğini doğrulayın.

```bash
node --version
omnitron --version
omnitron service status
```

## Derlemeyi dağıtma {#ship-the-build}

Uygulamayı uyumlu bir hedef üzerinde derleyin ve doğrulayın. [Sürümü denetleyicide hazırlayın](../omnitron/releases.md#deploy-a-qualified-release) ve alıcısını doğrulayın. Bir uygulama sürümü ile Omnitron çalışma zamanı ayrı kimliklere ve güncelleme prosedürlerine sahiptir.

## Servis kapsamını seçme {#systemd-unit}

| Kapsam | Birim dizini | Operasyonel sınır |
| --- | --- | --- |
| `user` | `~/.config/systemd/user/` | Hizmet hesabının kullanıcı yöneticisi tarafından yönetilir |
| `system` | `/etc/systemd/system/` | Yönetici incelemesi gerektiren ana makine düzeyinde kurulum |

Seçilmiş mühürlü bir çalışma zamanına sahip mevcut bir yerleşik kurulum için, önerilen servis tanımlarını hedeflenen kapsam altında hazırlayın. Bu örnekte kullanıcı yöneticisi kullanılmaktadır. Hazırlık aşaması bir plan yazar ve çalışan süreçlere dokunmaz.

```bash
omnitron service install --scope user --prepare
```

Çalışma zamanı karma (hash) değerlerini, kapsamı ve örnek kimliğini kontrol edin. Bağımsız olarak seçilen bir owner, backend'in gereksinimlerini karşılamalıdır. Temiz bir Debian veya Ubuntu x86-64 ana makinesi için, denetleyicide `pnpm exec xec publish-initial-runtime` ile doğrulanmış bir Linux x64 `v24.10.0` dağıtımı yayımlayabilir ve Console'da **Nodes → Install Omnitron** adımını çalıştırabilirsiniz (bu işlem `/var/lib/omnitron-node` konumunda kilitli `omnitron` hesabını oluşturur, eksik işletim sistemi paketlerini kurar, systemd linger'ı ve her iki `/etc/systemd/system` birimini etkinleştirir, üç rolün tamamını doğrular ve hedefte Node, npm veya kod deposu kopyası gerektirmeden yönetilen güncellemeleri kaydeder). Alternatif olarak, boş bir Linux ana makinesini özel hesaplı yerleşik bir sistem ikincil düğümü (system slave) olarak elle devreye almak için yalnızca yerleşik ikincil düğüm ilkesini başlatın (önce `omnitron service initialize-system-slave --check`, ardından `<review>`), `omnitron service install --scope system --prepare` komutunu çalıştırın, ilk özel gözetim kaydını yayımlayın (önce `omnitron service publish-initial-system-plan --check`, ardından `<review>`) ve root yöneticisinin temiz bir ortamda `omnitron service system-pair-initial review|install|observe --publication <base64url>` komutuyla durdurulmuş `/etc/systemd/system` birim çiftini inceleyip kurmasını sağlayın. Docker ve iş yükü bulunmayan, dokunulmamış bir ilk sistem ikincil düğümünde `omnitron health`, Docker veya bir iş yükü eklenene kadar Docker durumunu `not-required` olarak bildirir; hizmet hesabı için rootless Docker zaten çalışıyorsa, ilk sistem hazırlığı doğrulanmış `DOCKER_HOST` soketini kaydeder. Özel Linux hesabı ve yönetici adımları için [servis hazırlama ve sistem çiftleri](../omnitron/cli.md#omnitron-service-installuninstallstatus) ile [Linux sistem teslimi](../omnitron/cluster.md#linux-system-delivery) belgelerine bakın.

## Etkinleştirme ve doğrulama {#enable--start}

Yukarıdaki kullanıcı kapsamı için kurulumda `omnitron service install --scope user` kullanılır. Kurulumu yalnızca planı inceledikten ve gerekli kapatma işlemlerini tamamladıktan sonra yapın. Hazırlık sırasında bir owner karma değeri sağladıysanız, kurulumda da aynı karma değeri verin. Kabul onayına kadar önceki planı ve çalışma zamanını erişilebilir tutun.

Sonucu aynı hesap altında okuyarak doğrulayın.

```bash
omnitron service status
omnitron status
systemctl --user status omnitron-owner.service omnitron-daemon.service
```

Sistem kapsamı için, sistem yöneticisini `--user` olmadan inceleyin. Owner, guardian ve backend commit'lerini planla eşleştirin. Uygulamaları değiştirmeden önce eksik veya güncel olmayan herhangi bir owner gözlemini araştırın.

## Veritabanı kurulumu {#database-setup}

Her servisin kullandığı veritabanını ve birimi (volume) belirleyin. Canlı şemayı [taşıma geçmişiyle](../omnitron/releases.md#inspect-migration-provenance) karşılaştırın. Bir şema değişikliğini kabul etmeden önce yalıtılmış bir kopya üzerinde kurtarma testi yapın.

## Ters vekil sunucu {#reverse-proxy-nginx}

Genel ana makine adını hedeflenen uygulama ağ geçidine yönlendirin. Yönetim dinleyicisini özel tutun. Genel rota üzerinden normal bir kullanıcı isteğini ve her bağımlılık için ayrı bir hazırlık (readiness) kontrolünü doğrulayın.

## TLS sertifikaları {#tls-via-lets-encrypt}

Giriş (ingress) katmanınız için yapılandırılan sertifika sağlayıcısını kullanın. Bir vekil sunucu değişikliğinden sonra ana makine dışından ana makine adını, sertifika zincirini ve yenileme yolunu doğrulayın.

## Güncelleme {#updating}

| Değişiklik | Prosedür |
| --- | --- |
| Uygulama kodu | [Bir sürümü gözden geçirip başlatın](./index.md#preview-the-change) |
| Yalnızca backend | [Rol kimliğini ve devrini](../omnitron/architecture.md#component-map) kontrol edin ve uygulama nesillerinin kesintisiz devam ettiğini doğrulayın |
| Owner veya guardian | Rolleri değiştirmeden önce servis tanımlarını, kesinti süresini, saklanan verileri ve geri dönüş planını gözden geçirin |

Yönetim bağlantısı kesilirse, ikinci bir değişiklik göndermeden önce [mevcut girişimi inceleyin](../omnitron/releases.md#remote-start-evidence). Yeni bir owner'ın seçilen uygulama yapıtlarını doğrulaması veya yeniden kurması gerekebilir. Dağıtımı alıcı üzerinde onaylayın.

## Yedeklemeler {#backups}

Her veritabanından sorumlu daemon üzerinde [zamanlamayı ve gerçek yedekleme sonuçlarını](../omnitron/cli.md#backups) kontrol edin. Harici birimleri kurtarma planına dahil edin. Tek başına bir sürüm geçişi veritabanı içeriğini geri yükleyemez.

## Çok sunuculu filo {#multi-server-fleet}

Her ana makine için [uzak durum kontrollerini](../omnitron/cli.md#check-a-running-node) çalıştırın ve mevcut rolleri kaydedin. Kayıtlı düğümlerdeki çalışma zamanı değişiklikleri için [Filo iş akışını](../omnitron/cli.md#fleet-operations) kullanın.

## İzleme {#monitoring}

Kayıtlı proje ve yığın için servis durumunu `omnitron stack status example test` komutuyla karşılaştırın. Uygulama günlüklerinde ve journal'da aynı zaman aralığını inceleyin. Kullanıcı servisleri için aşağıdaki komutu çalıştırın.

```bash
journalctl --user -u omnitron-owner.service -u omnitron-daemon.service --since "15 minutes ago"
```

## Güvenlik duvarı {#firewall}

Bu ana makinedeki gerçek dinleyicilerin ve izin verilen istemcilerin envanterini çıkarın. Yalnızca hedeflenen giriş (ingress) noktasının genel olarak erişilebilir olduğunu ve yönetim rotasının denetleyiciden çalıştığını doğrulayın.

## Güvenlik sıkılaştırma kontrol listesi {#hardening-checklist}

- Hizmet kimliğini ve durum ile kimlik bilgisi dosyaları üzerindeki izinleri kontrol edin.
- Gizli bilgileri uygulama arşivlerinin ve günlüklerin dışında tutun.
- Saklanan çalışma zamanının ve önceki sürümün hâlâ erişilebilir olduğunu doğrulayın.
- Dağıtım sonrasında kullanıcıların yazmış olacağı verilerle bir kurtarma testi yapın.

## Ne zaman Linux ana makinesi seçilmeli {#when-bare-metal-beats-dockerk8s}

Ekibiniz ana makineyi, depolamayı, giriş (ingress) katmanını ve kurtarma süreçlerini kendisi yönettiğinde bu modeli seçin. Uygulama kopyalarını zaten bir zamanlayıcı (scheduler) yönetiyorsa, bu iş yükleri için o zamanlayıcının yaşam döngüsü ve sağlık kontrollerini kullanın.

## Ayrıca bakınız {#see-also}

- [Dağıtım kontrol listesi](./index.md)
- [Proje ve yığın işlemleri](../omnitron/projects.md)
- [Yedeklemeler ve veri kurtarma](../omnitron/cli.md#backups)
