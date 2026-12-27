---
id: "tr/lumen/this-site"
slug: "/tr/docs/lumen/this-site"
title: "Bu kılavuz nasıl oluşturuluyor"
description: "omnitron.dev sitesinin sayfalarını, yerel aramasını ve Markdown dışa aktarımlarını nasıl derlediğini, doğruladığını ve yayımladığını görün."
locale: "tr"
canonicalId: "lumen/this-site"
canonicalSha256: "b7bdf30933c84ff5"
---

# Bu kılavuz nasıl oluşturuluyor {#how-this-manual-is-built}

Bu depo, Lumen'in standart CLI'ını kullanır. Yerleşimi ise Lumen gezinme bileşenlerini ve Omnitron Console tarafından kullanılan ortak Prism kimliğini temel alır.

## Derleme yolu {#the-build-path}

1. Yerleşik Xec `build` görevi Lumen'i çalıştırır ve ardından üretilen rotaları doğrular. `lumen.config.ts` belge ve sayfa dizinlerini, SSR yerleşimini, ortak ada (island) kayıt defterini ve istemci giriş noktasını tanımlar.
2. Lumen külliyatı ayrıştırır, herkese açık rotaları çözümler ve dahili bağlantılar ile çapaları denetler.
3. Herkese açık hedef kitle projeksiyonu HTML, arama ve Markdown dışa aktarımlarını sağlar.
4. Kayıtlı React örnekleri, tembel yüklenen (lazy) modüller dahil olmak üzere derleme sırasında sayfa bağlamıyla işlenir. Vite tanımlanan istemci girişini paketler; `LumenShell`, etkileşimli sürüm yerleşene kadar statik önizlemeyi görünür tutar.
5. Tamamlanan üretim (generation), tüm envanteri yazıldıktan sonra önceki çıktının yerini alır. Başarısız bir içerik denetimi önceki üretimi korur.

Bu statik kılavuzu okumak veya içinde arama yapmak için herhangi bir uygulama RPC'si gerekmez.

Derleme, denetleme, önizleme, geliştirme ve külliyat dışa aktarma komutları; `import.meta.glob` ve ham kaynak içe aktarımları da dahil olmak üzere aynı çalıştırılabilir proje grafiğini yükler. Programatik entegrasyonlar `withLumenProject(root, async ({ config, build }) => { ... })` kullanır ve bu geri çağırma (callback) dönmeden önce işlerini tamamlar.

Vite; güvenilir yapılandırmayı, yerleşimi ve işleyiciyi birlikte derler. Yerel bileşenler ve içe aktarılan paketler projenin React eş bağımlılıklarını (peer dependencies) paylaşır. Lumen, tembel içe aktarımlar dahil olmak üzere derlemeler ve önizleme başlangıcı sırasında derlenmiş sunucu modüllerini bellekte tutar. Bu sayede her JavaScript parçası için diske yazma işleminden tasarruf edilir. Yayımlanan dosyalar, envanter ve önizleme anlık görüntüsü yine de disk alanı gerektirir.

Tarayıcı kaynakları `clientEntry`, `stylesheets` veya `publicDir` üzerinden dahil edilir. Sunucu yerleşimi veya kayıtlı örnekler tarafından içe aktarılan CSS'ler, göreceli yazı tipleri ve görselleri dahil olmak üzere aynı doğrulanmış çıktı üretimine girer. Derleyici tembel modül sınırlarını korur; bu nedenle ertelenmiş bir tarayıcı bileşeni ilgisiz bir statik önizleme derlenirken değerlendirilmez. Kaynak URL'lerinin sunucu tarafı JavaScript içe aktarımları satır içi varlıklar veya açık herkese açık URL'ler gerektirir; çakışan üretilmiş dosyalar derlemeyi başarısız kılar.

### Tarayıcının kullanacağı yazı tipini önceden yükleyin {#client-asset-url}

Bir istemci stil sayfasının `./book.woff2` dosyasına başvurduğunu ve bu dosyanın yerleşim modülünüzün yanında yer aldığını varsayalım. İstemci derlemesi bu dosyayı bir içerik özeti (hash) ile yeniden adlandırabilir. Ön yükleme (preload) ve stil sayfasının aynı dosyayı istemesi için sunucu yerleşiminde `clientAssetUrl` üzerinden üretilen URL'yi sorgulayın.

```tsx
import type { LumenPageLayoutProps } from '@omnitron-dev/lumen';

export function Layout({ children, clientAssetUrl }: LumenPageLayoutProps) {
  const source = new URL(import.meta.resolve('./book.woff2'));
  const href = clientAssetUrl?.(source);
  return <>
    {href && <link rel="preload" as="font" type="font/woff2"
      crossOrigin="anonymous" href={href} />}
    <main>{children}</main>
  </>;
}
```

Bu sorgu yeni bir dosya üretmez. URL halihazırda dağıtım ön ekini içerir. İkili dosya satır içi (inlined) hale getirilmişse, kaynak birden fazla çıktıya eşleniyorsa, dosya eksikse veya istemcinin derleme üst verisi yoksa ön yüklemeyi atlayın. Tarayıcının ağ panelinde `woff2` ile filtreleyin ve ilk ziyarette ön yükleme ile CSS'in aynı isteği paylaştığını doğrulayın.

Aynı varlık dizinindeki özdeş sunucu ve istemci stil sayfaları için Lumen her iki konumda da tek bir URL'yi yeniden kullanabilir. Her iki bağlantıyı da korumak basamaklamayı (cascade) muhafaza eder. Farklı dizinler göreceli URL'leri farklı çözümleyebileceğinden bu kaynaklar ayrı tutulur.

Lumen ayrıca bir sayfayı işlerken Prism'in [tema başlatıcısını](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr) ve [kenar çubuğu konumlandırmasını](../frontend/prism/components.md#sidebar-position) da toplar. İkisi için de ikinci bir site betiği gerekmez.

### Eksiksiz bir üretimi değiştirin {#replace-generation}

Yayımlama işlemi, önceki çıktıyı taşımadan önce küçük bir kurtarma günlüğü kaydeder. Bir kesintiden sonra, bir sonraki derleme veya sunma işlemi eksiksiz yeni üretimi korumadan ya da eksiksiz önceki üretimi geri yüklemeden önce sahipliği ve dosya özetlerini doğrular. `lumen serve` kapanana kadar doğrulanmış bir anlık görüntüyü tutar; daha sonraki bir derlemeyi önizlemek için yeniden başlatın. Yeniden derleme sırasında başka bir geliştirme sunucusunu değiştirilebilir çıktı dizinine yönlendirmeyin. Bu, yerel macOS veya Linux dosya sisteminde kısa bir yeniden adlandırma aralığıyla gerçekleşen kurtarılabilir bir dizin değiştirme işlemidir; Windows üzerinde yayımlama desteklenmez.

## Neler etkileşimli {#what-is-interactive}

- Üst bilgi, Lumen'in yerel arama iletişim kutusunu açar.
- Sıradan Prism örnekleri başlangıç önizlemelerini ve kaynak kodlarını statik HTML içinde barındırır. Kontrolleri, işleyiciler hazır olduğunda etkinleşir. Anlık (immediate) örnekler, eşzamansız yüklemenin eksiksiz statik önizlemeyi koruyan Lumen'in dış sınırına ulaşmasına izin verir; önizlemeyi bir yükleme yer tutucusuyla değiştirmezler. Yalnızca tarayıcıda çalışan kütüphaneler gerektiren örnekler ise derleme sırasında sessizce başarısız olmak yerine açıkça **Örneği yükle** seçeneği sunar.
- [Lumen mimari gezgini](./architecture.md#explore-the-pipeline), aynı Prism örnek kayıt defterini kullanarak tekrarlanabilir derleyici/külliyat çıktılarını ve gerçek bir yerel React etkileşimini görüntüler.
- API dizini, üretilen herkese açık sembolleri pakete, içe aktarma yoluna ve türe göre filtreler.
- Yazım kılavuzu, düzenlenebilir JavaScript kodunu sınırlandırılmış bir QuickJS çalışanı (worker) içinde çalıştırır ve gerçek tarayıcı motoruyla bir Mermaid diyagramı işler.
- Tür ek açıklamaları ve matematiksel dizgi derleme sırasında üretilir ve JavaScript olmadan da okunabilir kalır.
- Tema menüsü Açık, Koyu ve Sistem seçeneklerini sunar. Seçilen modu hatırlar; Sistem, işletim sistemi tercihindeki değişiklikleri izler. Ortak renk belirteçleri istemci bağlanmadan önce uygulanır ve canlı tema güncellemelerini PrismProvider yönetir.
- Üst bilgi işareti üzerine gelindiğinde veya klavye odağı aldığında açılır ve sonrasında eski haline döner. Azaltılmış hareket tercih edildiğinde sabit kalır.
- API envanteri yalnızca ilgili ada (island) sayfada bulunduğunda getirilir.
- Etkin bölüm hem masaüstünde hem de mobilde belgeyi takip eder. İçerik haritası (breadcrumbs), yayımlanmış üst sayfalara bağlantı verir. Dar ekranlarda **Bu sayfada**, bölüm bağlantılarını ve Markdown dışa aktarımını açar. Bölümü olmayan sayfalar **Sayfa seçenekleri** sunar.
- Önceki ve Sonraki bağlantıları okuma sırasına göre sol menüyü takip eder. Bir bağlantı kategori sınırını aştığında, yön satırı hedef kategoriyi belirtir.
- Gezinme ve sayfa içerikleri sıradan bağlantılar ve statik HTML olarak kalır. Tema ve arama kontrolleri istemci işleyicileri hazır olduktan sonra etkinleşir; belge ve gezinme JavaScript olmadan da kullanılabilir durumda kalır.

API envanteri, herkese açık paket bildirimlerinden (manifests) ve TypeScript yeniden dışa aktarımlarından üretilir. Her giriş noktasının bir kılavuzu olup olmadığını denetler; her davranışın eksiksiz bir örneğine sahip olduğunu kanıtlamaz.

## İnsanlar ve araçlar için bir sayfa {#a-page-for-people-and-tools}

Bu bölümdeki etkileşimli okuma biçimi sekmeleri ve doğrudan Markdown ayna bağlantıları Lumen 0.4.8 veya sonraki bir sürümünü gerektirir.

Yazım kılavuzu için bir biçim seçin. Üç bağlantı da statik belgenin bir parçasıdır. Sekmeleri değiştirmek için ok tuşlarını veya her iki uca atlamak için Home ve End tuşlarını kullanın.

:::tabs{label="Herkese açık okuma biçimleri"}
:::tab{label="HTML" value="html"}
Diyagramı ve deneme alanını (playground) denemek için [yazım kılavuzunu](./authoring.md) kullanın.
:::
:::tab{label="Markdown" value="markdown"}
Metnini ve kodunu yeniden kullanmak için [yazım kılavuzunu Markdown olarak](/tr/docs/lumen/authoring.md) okuyun.
:::
:::tab{label="Ajan dizini" value="agents"}
Herkese açık belgeleri [ajan dizininde](https://omnitron.dev/llms.txt) bulun.
:::
:::

Aşağıdaki Markdown bu grubu üretir. Aynı seçimin okuyucuyu takip etmesi gerektiğinde, bir sayfadaki birden fazla gruba ortak bir `syncKey` ekleyin. Eşleşen seçimlere aynı `value` değerini verin.

```markdown
:::tabs{label="Public reading formats"}
:::tab{label="HTML" value="html"}
Use the [authoring guide](./authoring.md) to try the diagram and playground.
:::
:::tab{label="Markdown" value="markdown"}
Read the [authoring guide as Markdown](/docs/lumen/authoring.md) to reuse its text and code.
:::
:::tab{label="Agent index" value="agents"}
Find public documents in the [agent index](https://omnitron.dev/llms.txt).
:::
:::
```

## Herkese açık bağlantıları koruma {#preserving-public-links}

Geçiş süreci, önceden derlenmiş sitenin rota ve çapa envanterini `migration/url-contract.json` dosyasına kaydeder. Doğrulama işlemi yeni çıktıyı bu sözleşmeyle karşılaştırır ve üretilen HTML içindeki parça (fragment) hedefleri dahil olmak üzere dahili bağlantıları denetler. İçerik değişiklikleri, dışarıdan faydalı çapaları korumalı veya açıkça gözden geçirilmiş bir yönlendirme sağlamalıdır.

## Etkileşimli kılavuzlar nasıl çalışır {#interactive-guides}

[HTTP anlatımı](../getting-started/quickstart.md#inside-the-call), yayımlanan SDK'dan yakalanmış iki çağrıyı kullanır. Her ikisi de aynı yerel Titan servisine gider. Yalnızca istemcinin talep ettiği sürüm değişir. Sayfa, canlı bir API olmadan isteği, yanıtı ve eşleşen tanımlayıcıları gösterebilir.

[Yığın komut oluşturucusu](../omnitron/cli.md#inspect-one-stack), adları ve salt okunur seçenekleri tarayıcıda biçimlendirir. Lumen bir örneği sunucuda işler, ardından siz ona ulaştığınızda kontrolleri etkinleştirir. Yerleşim; ortak Prism paletini, başlık gezinmesini ve kopyalama kontrollerini kullanır. Ortak SSR stilleri her derleme başına bir kez parmak iziyle (fingerprint) işaretlenir. Sıradan kod listelemeleri fazladan satır sarmalayıcılarını atlar, ek açıklamalı örnekler ise bunları korur.

## Kaynak ve dağıtım {#source-and-distribution}

Web sitesi ve çerçeve ayrı depolardır. Okuyucular bir hesap olmadan HTML, Markdown ve ajan dizinini kullanabilirler. Pages derlemesi, paketleri [Omnitron kayıt defterinden](../getting-started/package-registry.md) anonim olarak indirir. Paket yöneticisi arşivlerini kilit dosyalarına (lockfile) göre doğrular ve kilitli paket sürümlerini OSV ile denetler. Yalnızca kabul edilen statik çıktı Pages'e gönderilir.

CI, web sitesi kilit dosyasından yayımlanmış Lumen ve Prism sürümlerini kurar, ardından dokümantasyonu `src/data/api-index.json` içinde kayıtlı tam Omni commit'ine göre doğrular. Bu commit daha yeni platform API'lerini içerebilir, ancak web sitesi gönderilmeden (push) önce GitHub'da halihazırda erişilebilir olmalıdır. API dizini, bildirim bağlantıları için aynı revizyonu kullanır. Başarılı bir yerel kaynak denetimi, CI'ın bunu getirebileceğini garanti etmez.

Bir geliştirme çalışma kopyası (checkout) için normal Omnitron SDK iş akışını, dağıtım için ise yayımlanmış paket sürümlerini kullanın. Yayımlanmamış bir SDK adayı açıkça nitelendirilmelidir; yerel bir bağımlılık bağlantısı tekrarlanabilir bir kayıt defteri kurulumunun kanıtı değildir. Canlı örnekler kilitli işleyiciyle çalışmalıdır.

Proje iş akışı için [katkıda bulunma](../community/contributing.md) kılavuzuna ve desteklenen sürümler için [uyumluluk](../reference/compatibility.md) sayfasına bakın.


## Ayrıca bakınız {#see-also}

- [Lumen mimarisi](./architecture.md)
- [Çalışan vitrin](./showcase.md)
- [Mühendislik karşılaştırması](./comparison.md)
- [Yazım](./authoring.md)
