---
sidebar_position: 1
id: "tr/tutorial/index"
slug: "/tr/docs/tutorial"
title: "Genel Bakış"
description: "6 adımlı eğitim — boş klasörden yayına alınmış uygulamaya."
locale: "tr"
canonicalId: "tutorial/index"
canonicalSha256: "f0988cd5473ba737"
---

# Eğitim — sıfırdan yayına {#tutorial-from-zero-to-deployed}

[İlk HTTP çağrısı](../getting-started/quickstart.md#inside-the-call) üzerine inşa edin.
Her adım bir katman ekler ve bir sonraki adıma geçmeden önce bir kontrol içerir. Çalışma alanı
boyunca aynı Omnitron SDK sürümünü kullanın. Bu örnekler 0.4.51 sürümünü hedefler.

Eğitimin sonunda şunlara sahip olacaksınız:
- Kimlik doğrulama ve veritabanı içeren bir Titan arka ucu.
- React + Prism + netron-react tabanlı bir ön yüz.
- Birim, entegrasyon ve uçtan uca (E2E) testler.
- Tek sunuculu bir Docker Compose dağıtımı.

## Adımlar {#the-steps}

| Adım | Neler inşa edeceksiniz | Süre |
| ---- | -------------- | ---- |
| [1. İskelet Oluşturma](./01-scaffold.md) | Boş monorepo → merhaba diyen ilk Titan uygulaması | 10 dk |
| [2. Servis](./02-service.md) | Gerçek bir veritabanıyla desteklenen tipli RPC servisi | 20 dk |
| [3. Kimlik Doğrulama](./03-auth.md) | JWT ile oturum açma, oturumlar, rol kısıtlı metotlar | 25 dk |
| [4. Ön Yüz](./04-frontend.md) | Servisinizi çağıran React + Prism + netron-react arayüzü | 30 dk |
| [5. Testler](./05-tests.md) | Birim / modül / entegrasyon / E2E kapsamı | 25 dk |
| [6. Dağıtım](./06-deploy.md) | Sunucuya Docker Compose yığını dağıtımı | 30 dk |

Toplam: sıfırdan başlangıçla ~2,5 saat.

## Genel kurallar {#conventions}

- Her adıma çalışma alanı kökünden başlayın. Gösterilen dosyalar için üst dizinleri
  oluşturun ve `<bunun gibi>` şeklinde işaretlenmiş yer tutucuları değiştirin.
- Her adım bir önceki adımın bittiği yerden devam eder.
- Nihai kod monoreponuzdaki `apps/api/` + `apps/web/` dizinlerinde yer alır.

## Ön koşullar {#prerequisites}

- [Servis ve gözetmen (supervisor) için Node.js](../getting-started/installation.md#prerequisites)
- [Proje kayıt defteri yönlendirmesiyle](../getting-started/package-registry.md#pnpm) pnpm 12
- Yerel PostgreSQL ve dağıtım adımı için Docker
- 2. ve 3. adımlardaki SQL dosyaları için `psql` istemcisi
- Bir kod düzenleyici (TypeScript için VS Code önerilir)

## Bu eğitimin varsaydığı bilgiler {#what-this-tutorial-assumes-you-know}

- "Gerçek bir uygulamayı yayına aldım" düzeyinde TypeScript.
- "useState + useEffect" düzeyinde React.
- Biraz SQL.
- Temel Git bilgisi.

Bilmeniz **gerekmeyenler**:

- DI (bağımlılık enjeksiyonu) deneyimi (gerektikçe tanıtacağız).
- RPC çatıları (Netron kendini açıklayacaktır).
- Dekoratörler (TypeScript düzeyinde, örnekler üzerinden öğrenilir).

## Tamamladığınızda {#when-youre-done}

Şunları yapmayı öğrenmiş olacaksınız:
- Bir Titan servisi tanımlamayı ve bunu Netron üzerinden dışa açmayı.
- DI konteynerini etkin bir şekilde kullanmayı.
- Kimlik doğrulama ve RLS (satır düzeyi güvenlik) bağlamayı.
- Uçtan uca tiplerle bir React arayüzü geliştirmeyi.
- Her katmanda test yazmayı.
- Üretim ortamına dağıtım yapmayı.

Ardından [referans belgeleriyle](../intro.md) bilginizi derinleştirin — her
modül, her API, her tarif.
