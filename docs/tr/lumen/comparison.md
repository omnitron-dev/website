---
id: "tr/lumen/comparison"
slug: "/tr/docs/lumen/comparison"
title: "Lumen mühendislik karşılaştırması"
description: "Lumen'i yazım modeli, işleme, arama ve yayınlama gereksinimlerine göre diğer dokümantasyon sistemleriyle karşılaştırın."
locale: "tr"
canonicalId: "lumen/comparison"
canonicalSha256: "218e16b3a5c8c91e"
---

# Lumen mühendislik karşılaştırması {#lumen-engineering-comparison}

Lumen, Omnitron bünyesinde yer alan bir belge derleyicisi, statik yayıncı ve isteğe bağlı bir servis entegrasyonudur. Diğer araçlarla yapılacak anlamlı bir karşılaştırma; nelerin çalıştırıldığı, yazarların neleri ifade edebildiği, verinin nereye gittiği ve bir ekibin neleri sürdürmesi gerektiği üzerine kurulmalıdır. Benzer özellikler, ortak bir köken veya mimari bir bağımlılık anlamına gelmez.

Bu karşılaştırma, Lumen'in uygulanmış paket sınırlarını ve diğer sistemler için bağlantısı verilen resmi dokümantasyonu esas alır. Ölçülmemiş hız, paket boyutu veya güvenlik açısından bir sıralama yapmaz. Docusaurus, belgelenmiş 3.x ailesini ifade eder; diğer isimler ise en son sürümlerine dair bir iddia taşımaksızın ilgili projeleri tanımlar.

## Karşılaştırma nasıl okunmalı {#how-to-read-the-comparison}

**Uygulandı**, Lumen'in genel giriş noktalarında ve kodunda mevcut bir mekanizmanın tanımlanabildiği anlamına gelir. **Entegrasyon**, barındırıcı uygulamanın bunu bir araya getirmesi, yapılandırması veya doğrulaması gerektiği anlamına gelir. **Eksik iş akışı**, mevcut Lumen yapılandırmasının ve CLI'ının uçtan uca bu özelliği sağlamadığı anlamına gelir. Tanıdık bir tür adı veya yapılandırma alanı, bir entegrasyon görevini tamamlanmış bir iş akışına dönüştürmez.

| Kriter | Lumen'in mevcut sınırı |
| --- | --- |
| İşleme ve adacıklar | **Uygulandı:** yükleme/boşta kalma/görünürlük/etkileşim tetikleyicileriyle ortak bir bağlam altında statik HTML ve kayıtlı React adacıkları |
| Yazım ve içerik doğrulama | **Uygulandı:** Markdown/PDX AST, sabit bileşen prop'ları, rota/bağlantı/çapa kontrolleri ve yapılandırılabilir geçitler. **Entegrasyon:** davranışsal inceleme ve içe aktaran örneklerin derlenmesi |
| Tür denetimi | **Uygulandı:** tür güvenli AST/yapılandırma, genel tanımlayıcı birleşimleri ve isteğe bağlı Twoslash. **Sınır:** kod blokları kurulu SDK'lara karşı otomatik olarak tür denetiminden geçirilmez |
| Arama ve gizlilik | **Uygulandı:** herkese açık projeksiyondan yerel Pagefind çıktısı. **Entegrasyon:** barındırıcı erişim kuralları, önbellek politikası ve ek sağlayıcılar |
| Yerelleştirme ve sürümler | **Uygulandı:** yerel ayar meta verileri ve çeviri güncelliği kontrolleri. **Eksik iş akışı:** otomatik yerel ayar/sürüm yönlendirmesi, sürüm anlık görüntüleri ve seçiciler. **0.4.13 sürümünden itibaren:** Pagefind her belgeyi kanonik yerel ayarı altında indeksler. Sunucu araması henüz yerel ayar seçeneğini zorunlu kılmamaktadır |
| Etkileşimli gösterimler | **Uygulandı:** kayıtlı bileşenler ve yalıtılmış QuickJS yürütmesi. **Entegrasyon:** kaynak/önizleme eşleştirmesi, SSR uyumluluğu ve sitedeki tarayıcı testleri |
| Genişletme kontrolü | **Uygulandı:** özel geçitler, güvenilir yerleşim, adacık kayıt defteri ve ayrı ayrıştırıcı/işleyici API'leri. **Entegrasyon:** bu uzantıların bakımı ve doğrulanması |
| Dağıtım ve kanıt | **Uygulandı:** statik yayınlama ve ayrı PDF/tür dışa aktarımları. **Entegrasyon:** barındırma, kimlik doğrulamalı Titan servisleri, tekrarlanabilir bağımlılık kurulumu ve yapıt doğrulaması |

[Mimari kılavuzu](./architecture.md), bu ifadelerin arkasındaki kaynak sınırlarını adlandırır. [Vitrin](./showcase.md) ise yetenek rozetleri yerine gerçek etkileşimleri sergiler.

## İşleme ve bileşen modelleri {#rendering-and-component-models}

| Sistem | Belge ve işleme modeli | Etkileşimli bir referans için sonucu |
| --- | --- | --- |
| Lumen | Tür güvenli Markdown/PDX ağacı, statik yayınlama, açık React adacık kayıt defteri | Yazarlar onaylı bileşenlere veri aktarır; bileşen kodu ve etkinleştirme sitenin sorumluluğundadır |
| Docusaurus 3 | MDX, React bileşenlerine derlenir; Node eklentileri ve React teması derleme hattı üzerinden iletişim kurar | MDX bileşen kapsamına ve tema özelleştirmesine sahip bir React dokümantasyon uygulaması. [MDX](https://docusaurus.io/docs/markdown-features/react), [mimari](https://docusaurus.io/docs/advanced/architecture) |
| Astro Starlight | Astro bileşenleri varsayılan olarak HTML'e işler; `client:*` yönergeleri bileşenleri tarayıcı davranışına dahil eder | Entegrasyonu aracılığıyla React dahil olmak üzere, seçili etkileşimli bölgelere sahip büyük ölçüde statik bir belge için doğrudan uygundur. [Astro adacıkları](https://docs.astro.build/en/concepts/islands/) |
| Fumadocs | İçerik kaynakları Core ve UI'ı besler; Fumadocs MDX belgeleri React bileşenlerine ve yapılandırılmış verilere dönüştürür | Seçilen bir React çatısı içinde dokümantasyon oluşturun. Mevcut dokümantasyon, yalnızca Next.js'e özgü bir entegrasyondan fazlasını sunar. [Giriş](https://www.fumadocs.dev/docs), [MDX](https://www.fumadocs.dev/docs/mdx) |
| VitePress | Markdown bir Vue tek dosya bileşeni olarak işlenir; statik bölgeler başlangıç sayfa JavaScript'inden çıkarılarak optimize edilir ve hidrasyon sırasında atlanır | SSR uyumluluğunu gözeterek Vue bileşenlerini ve sayfa içi mantığı kullanın. React adacıkları belgelenmiş bileşen modeli değildir. [Markdown'da Vue](https://vitepress.dev/guide/using-vue) |
| Rspress | React ve MDX ile Rspack tabanlı statik dokümantasyon | Belgelerde React bileşenlerini ve sağlanan tema/derleme genişletme modelini kullanın. [Giriş](https://rspress.rs/guide/start/introduction) |
| Mintlify | MDX sayfaları özel JSX/TSX bileşenleri ve istemci durumu içerebilir | Belgelenmiş bileşen ortamının kısıtlamaları vardır: enjekte edilmiş hook'lar, yapılandırılmış üçüncü taraf paketler, varsayılan dışa aktarma yok, dinamik içe aktarma veya `React.lazy` yok. [React bileşenleri](https://www.mintlify.com/docs/customize/react-components) |
| Quarto | Markdown ve çalıştırılabilir kod hücreleri belgeler ve web siteleri üretir | Temel yazım iş akışı, anlatıyı hesaplamalarla birleştirir; seçilen dil/çalışma zamanı için etkileşimli çıktı mekanizmalarını kullanın. [Yürütme seçenekleri](https://quarto.org/docs/computations/execution-options.html), [web siteleri](https://quarto.org/docs/websites/) |
| MyST | MyST Markdown ve not defterleri yapılandırılmış bir belge modeli oluşturur; web temaları kitap/makale okuma deneyimleri sunar | Tema özelleştirmesiyle birlikte bilimsel belge oluşturma ve not defteri yeniden kullanımını değerlendirin. Bu, yalnızca ayrı Sphinx ayrıştırıcısını değil MyST CLI'ı ifade eder. [Genel bakış](https://mystmd.org/guide), [temalar](https://mystmd.org/guide/website-templates) |

Hem Lumen hem de Astro açık etkinleştirme sınırları sunar, ancak farklı yapılandırma ve genişletme API'lerine sahip ayrı uygulamalardır. Lumen'in paylaşılan React bağlamı, birden fazla Prism kontrolünün aynı temaya veya sağlayıcıya ihtiyaç duyduğu durumlarda önem taşır. Astro'nun belgelenmiş modeli ayrıca bağımsız bileşenleri ve birden fazla UI çatısını destekler. Bu gözlemlerin hiçbiri evrensel bir performans sonucu ortaya koymaz.

## Yazım, doğrulama ve tür denetimi {#authoring-validation-and-typing}

Lumen'in belge kaynağı yapılandırılmış veridir. PDX, kayıtlı bileşenler için sabit prop'lara izin verirken, bunların güvenilir uygulaması normal bir TypeScript modülünde yer alır. Bu durum bir belgenin neler çalıştırabileceğini sınırlar ve ayrıca rastgele MDX içe aktarmalarının ve JavaScript ifadelerinin doğrudan bir yazım özelliği olarak kullanılamayacağı anlamına gelir. CLI geçitleri tanımlanmış ilişkileri ve seçili kaynak sözleşmelerini kapsar; `codeExamplesGate` kod parçacıklarını derlemez. Bkz. [kontroller neyi kanıtlar](./architecture.md#what-checks-prove).

Docusaurus ve Rspress, React/MDX yazımını merkeze alır. Docusaurus içe aktarmaları ve küresel bir bileşen kapsamını destekler; Rspress ise yazım modelinin bir parçası olarak Markdown, MDX ve React bileşenlerini belgeler. Bu, yazarların düz metinle birlikte UI kodunu da sürdürdüğü durumlarda kullanışlıdır. Yine de entegrasyonun, içe aktarılan kodun nasıl tür denetiminden geçirileceğine ve çalıştırılacağına karar vermesi gerekir. [Docusaurus MDX](https://docusaurus.io/docs/markdown-features/react), [Rspress kılavuzu](https://rspress.rs/guide/start/introduction).

Starlight, zorunlu sayfa meta verileriyle birlikte Markdown'ı kabul eder ve kendi sözdizimleriyle MDX veya Markdoc sunar. Eklenti kataloğunda ayrıca bir topluluk bağlantı doğrulayıcısı ve TypeDoc entegrasyonu yer alır. Şema açısından geçerli meta verileri kaynak/API doğruluğu ile eşdeğer tutmayın. [İçerik yazımı](https://starlight.astro.build/guides/authoring-content/), [eklentiler](https://starlight.astro.build/resources/plugins/).

Fumadocs MDX tür güvenli içerik koleksiyonları sağlar. Koleksiyon şemaları, Standard Schema uyumlu doğrulayıcılar dahil olmak üzere frontmatter veya meta verileri doğrular. Bu, yalnızca site yapılandırmasını türlendirmekten ayrılan yararlı bir farktır. Yine de bir kod örneğinin açıklandığı gibi davrandığını kanıtlamaz. [MDX](https://www.fumadocs.dev/docs/mdx), [koleksiyon şemaları](https://www.fumadocs.dev/docs/mdx/collections).

VitePress'in Vue derlemesi, Markdown içinde şablon ifadelerine, yönergelere ve bileşen mantığına olanak tanır. Mintlify, belgelenmiş MDX kısıtlamaları dahilinde yeniden kullanılabilir React bileşenlerini destekler. Her ikisi için de sınırsız JavaScript desteği varsaymak yerine örneklerinizin gerektirdiği kesin yazım özelliklerini ve bağımlılıkları test edin. [VitePress](https://vitepress.dev/guide/using-vue), [Mintlify](https://www.mintlify.com/docs/customize/react-components).

Quarto'nun çalıştırılabilir hücreleri değerlendirme ve çıktı kontrolleri sunar. MyST'nin bilimsel yazım özellikleri arasında yapılandırılmış meta veriler, atıflar ve çapraz referanslar bulunur. Bunlar, bir yayının hesaplamalı veya akademik bir kayıt gerektirdiği durumlarda değerlidir. Lumen matematiksel nesnelere, KaTeX ve Typst dışa aktarımına sahiptir; ancak yerleşik bir Jupyter/Knitr işlem hattı veya kanıt yardımcısı içermez. [Quarto yürütme](https://quarto.org/docs/computations/execution-options.html), [MyST bilimsel belgeleri](https://mystmd.org/guide/quickstart-myst-documents).

Her sistem için dört kontrolü birbirinden ayırın: belge sözdizimi, meta veri şeması, örnek derlemesi ve örnek davranışı. Bir kütüphane için TypeScript bildirimleri bu dördünü otomatik olarak sağlamaz. İyi bir benimseme denemesi; bilerek bozulmuş bir bağlantı, geçersiz bir alan, yanlış bir içe aktarma ve hatalı bir doğrulama içerir, ardından her bir hatayı hangi katmanın yakaladığını kaydeder.

## Arama ve gizlilik {#search-and-privacy}

| Sistem | Belgelenmiş arama yolu | Doğrulanacak karar |
| --- | --- | --- |
| Lumen | Anonim projeksiyondan oluşturulan Pagefind indeksi ve varlıkları | Alaka düzeyini, parça indirmelerini ve yayınlanan her dışa aktarımı test edin; kimlik doğrulamalı sunucu araması farklı bir yoldur |
| Docusaurus 3 | Algolia DocSearch, Typesense, topluluk yerel arama eklentileri veya özel bir arama bileşeni | Sağlayıcıyı bilinçli olarak seçin; doğası gereği SaaS ile sınırlı değildir. [Arama](https://docusaurus.io/docs/search) |
| Starlight | Varsayılan olarak Pagefind; isteğe bağlı Algolia DocSearch eklentisi | Yerel indeksleme burada halihazırda standart bir seçenektir. [Site araması](https://starlight.astro.build/guides/site-search/) |
| Fumadocs | Yerleşik sunucu araması veya statik istemciyle tüketilen statik olarak dışa aktarılmış indeks; başka sağlayıcılar da mevcuttur | Statik mod dışa aktarılan indeksi indirir, bu nedenle külliyat boyutu istemci maliyetini etkiler. [Yerleşik arama](https://www.fumadocs.dev/docs/headless/search/orama) |
| VitePress | Yerel sağlayıcı ile tarayıcı içi MiniSearch; Algolia ve diğer entegrasyonlar alternatiflerdir | Belirteçleştirmeyi, alaka düzeyini ve indirilen indeks boyutunu değerlendirin. [Arama](https://vitepress.dev/reference/default-theme-search) |
| Rspress | FlexSearch kullanan yerleşik tam metin araması | Üretilen indeksi ve özel arama uzantılarını inceleyin. [Giriş](https://rspress.rs/guide/start/introduction) |
| Mintlify | Yapılandırılabilir sıralama, hariç tutma ve sonuç sunumu ile yönetilen dokümantasyon araması | Servis yapılandırmasını ve erişim kurallarını inceleyin. Bir sayfayı aramadan hariç tutmak onu erişilemez yapmaz. [Arama](https://www.mintlify.com/docs/optimize/search) |
| Quarto | Varsayılan olarak yerel oluşturulan tam metin indeksi; isteğe bağlı barındırılan Algolia | Yerel indeks dağıtımını veya seçilen harici servisi değerlendirin. [Web sitesi araması](https://quarto.org/docs/websites/website-search.html) |
| MyST | Arama davranışı seçilen siteye/temaya ve dağıtıma aittir | İlgili somut dağıtımdaki ağ davranışını inceleyin; bu karşılaştırma her MyST temasının belirli bir yerel motor kullandığına dair desteksiz bir iddiada bulunmaz. [Temalar](https://mystmd.org/guide/website-templates), [dağıtım](https://mystmd.org/guide/deployment) |

Yerel bir indeks sorgu işlemeyi tarayıcıda tutabilir, ancak barındırıcı yine de sayfaları ve varlıkları sunar. Analitik araçları, özel bileşenler ve harici sağlayıcılar ağ trafiği ekleyebilir. Öte yandan, bir arama servisi kendi sunucunuzda barındırılabilir. Gerçek istekleri ve dağıtım sınırlarını inceleyin; ne "statik" ne de "yerel arama" tüm içerikler için gizliliği tek başına kanıtlar.

## Yerel ayarlar ve sürümler {#locales-and-versions}

| Sistem | Yerleşik iş akışı veya entegrasyon sınırı |
| --- | --- |
| Lumen | Yerel ayar alanları ve güncelliğini yitirmiş çeviri tanıları mevcuttur. Yerel ayar rotaları, çevrilmiş kullanıcı arayüzü, sürüm anlık görüntüleri ve seçiciler uygulama geliştirme çalışması gerektirir. Kurulu Pagefind dil işlemesini doğrulayın; sunucu arama yerel ayar seçeneği henüz zorunlu kılınmamıştır |
| Docusaurus 3 | Yerleşik çeviri dosyası kuralları ve sürümlendirilmiş belge/kenar çubuğu anlık görüntüleri. [i18n](https://docusaurus.io/docs/i18n/introduction), [sürümlendirme](https://docusaurus.io/docs/versioning) |
| Starlight | Yerleşik çok dilli yönlendirme, yedek içerik ve RTL desteği. Resmi kataloğu, belge sürümlendirmesini bir topluluk eklentisi olarak listeler. [i18n](https://starlight.astro.build/guides/i18n/), [eklentiler](https://starlight.astro.build/resources/plugins/) |
| Fumadocs | Belge i18n desteği ana çatı ile koordine olur; sürümlendirilmiş kök klasörler tek bir siteyi paylaşabilir veya sürümler ayrı dağıtımlar kullanabilir. [i18n entegrasyonu](https://www.fumadocs.dev/docs/next/internationalization), [sürüm gezinimi](https://www.fumadocs.dev/docs/next/navigation) |
| VitePress | Yerel ayar dizinleri ve yerel ayara özgü yapılandırma belgelenmiştir. Sürüm dağıtım/gezinim stratejisini ayrıca seçin ve doğrulayın. [Uluslararasılaştırma](https://vitepress.dev/guide/i18n) |
| Rspress | Dil yapılandırması ve dile göre belgeler/gezinim; varsayılan tema çoklu sürüm yapılandırması ve sürüm dizinleri. [i18n](https://rspress.rs/guide/basic/i18n), [çoklu sürüm](https://rspress.rs/guide/basic/multi-version) |
| Mintlify | Gezinim grupları sürüm seçicilerini ve dil düzenlemesini destekler. İçerik yaşam döngüsü ve çeviri süreci hâlâ bir editoryal politika gerektirir. [Gezinim](https://www.mintlify.com/docs/organize/navigation) |
| Quarto / MyST | Yayın ve barındırma yapısından başlayın, ardından gerekli yerel ayar/sürüm URL'lerini, seçicileri ve dışa aktarımları doğrulayın. Burada alıntılanan web sitesi/tema kaynakları eşdeğer bir anahtar teslim SDK sürüm iş akışı ortaya koymamaktadır. [Quarto web siteleri](https://quarto.org/docs/websites/), [MyST dağıtımı](https://mystmd.org/guide/deployment) |

Çeviri üst verileri, çevrilmiş arayüz etiketleri, yerel ayar yönlendirmesi ve arama dili işlemesi ayrı özelliklerdir. Benzer şekilde, iki derlemeyi birbirine bağlayan bir açılır menü, sürüm anlık görüntüleri oluşturmaktan ve sürdürmekten farklıdır. Bir denemeye eski derin bağlantıları, eksik çevirileri ve sürümler arası gezinimi de dahil edin.

## Uzantı kontrolü, dağıtım ve kanıt maliyeti {#extension-control-deployment-and-evidence-cost}

| Seçenek | Ekibin kontrol ettiği alan | Hesaba katılması gereken iş |
| --- | --- | --- |
| Lumen | Ayrıştırıcı/dönüştürücü API'leri, derlem geçitleri, güvenilir React düzeni ve adaları; statik çıktı veya isteğe bağlı Titan servisleri | Uzantıları sürdürün; her dışa aktarımı ve etkileşimi test edin; kimlik doğrulamalı barındırma ve canlı servisleri açıkça yapılandırın |
| Docusaurus 3 | Node eklenti yaşam döngüsü, tema ve React/MDX bileşenleri | Desteklenen sürümler genelinde eklenti/tema değişikliklerini ve içeriği doğrulayın. [Mimari](https://docusaurus.io/docs/advanced/architecture) |
| Starlight | Astro entegrasyonu, kullanıcı arayüzü geçersiz kılmaları ve resmi/topluluk eklentileri | Seçilen eklentileri ve ada/çatı entegrasyonlarını doğrulayın. [Eklenti modeli](https://starlight.astro.build/resources/plugins/), [adalar](https://docs.astro.build/en/concepts/islands/) |
| Fumadocs | Seçilen bir çatı içindeki çekirdek yardımcı programlar, kullanıcı arayüzü ve içerik kaynakları | Çatı yönlendirmesini/işlemesini, kaynak şemalarını ve arama dağıtımını üstlenin. [Giriş](https://www.fumadocs.dev/docs), [arama](https://www.fumadocs.dev/docs/headless/search/orama) |
| VitePress / Rspress | Vue veya React belgeleme kodu, tema yapılandırması ve derleme uzantıları | Seçilen bileşen ekosistemini sürdürün ve SSR, arama ve özel entegrasyonları doğrulayın. [VitePress](https://vitepress.dev/guide/using-vue), [Rspress](https://rspress.rs/guide/start/introduction) |
| Mintlify | Depo içeriği, belgelenmiş bileşen uzantıları ve yönetilen proje ayarları | Platform kısıtlamalarını ve servis yapılandırmasını gözden geçirin; hızlı başlangıç kılavuzu yönetilen dağıtım ile Git veya bir web düzenleyicisi kullanır. Bu, diğer tüm dışa aktarma/barındırma seçeneklerinin kullanılamaz olduğu anlamına gelmez. [Hızlı başlangıç](https://www.mintlify.com/docs/quickstart), [bileşenler](https://www.mintlify.com/docs/customize/react-components) |
| Quarto | Belge kaynakları, yürütme seçenekleri ve yayın çıktısı | Dil ortamlarını ve üretilen sonuçları yeniden üretin; statik web sitesi barındırma desteklenir. [Yürütme](https://quarto.org/docs/computations/execution-options.html), [web sitesi yayınlama](https://quarto.org/docs/websites/) |
| MyST | Belge yapısı, temalar ve statik veya uygulama dağıtımı | Seçilen temayı ve dışa aktarma yolunu doğrulayın; iki dağıtım modu farklı davranışlara ve işletim gereksinimlerine sahiptir. [Dağıtım](https://mystmd.org/guide/deployment) |

Bir uzantıya sahip olmak, onun davranışı üzerinde kontrol sağlarken yükseltmeler, erişilebilirlik ve hatalar için sorumluluk da getirir. Yönetilen bir servis bu işin bir kısmını bir sağlayıcıya devreder ancak bir servis sözleşmesi gerektirir. Statik bir derleme, okuma için gerekli bir uygulama sunucusunu ortadan kaldırırken bakımı yapılması gereken derleme bağımlılıkları ve istemci varlıkları bırakır. Hiçbir seçenek bağımlılık veya tedarik zinciri riskini ortadan kaldırmaz.

## Küçük bir çalışma derlemiyle seçim yapın {#choose-with-a-small-working-corpus}

Yerleşik sürüm anlık görüntüleri ve çevirileri olan bir React SDK portalı için önce belgelenmiş Docusaurus ve Rspress iş akışlarını inceleyin. Açık istemci adaları ve yerleşik yerel aramaya sahip, çoğunlukla statik bir site için Starlight ilgili bir karşılaştırmadır. Bir React uygulamasına gömülü belgeler için Fumadocs'un kaynak ve kullanıcı arayüzü bileşimini değerlendirin. Ekip ve örnekler Vue kullanıyorsa VitePress uygun bir seçimdir. Yönetilen bir yayınlama iş akışı, Mintlify'ı gerekli bileşen ve veri sınırlarına göre değerlendirmeye değer kılar. Not defterleri, alıntılar ve bilimsel dışa aktarımlar çalışmaya yön veriyorsa Quarto ve MyST doğrudan denemeyi hak eder.

Lumen; aynı derlemin Omnitron yığını içinde grafik kontrollerine, hedef kitle projeksiyonuna, birden çok dışa aktarıma ve kontrollü React gösterimlerine ihtiyaç duyduğu durumlarda denemeye değerdir. Mevcut maliyetleri arasında yerel ayar/sürüm iş akışlarını bir araya getirmek ve siteye özgü örnekleri, dağıtımı ve erişim davranışını kanıtlamak yer alır. Bunlar yukarıdaki mekanizmalara dayalı mühendislik yargılarıdır; herhangi bir sistemin her ortamda en iyi olduğuna dair iddialar değildir.

Temsili bir kılavuz, bozuk bir referans, içe aktarma yapan bir örnek, kısıtlı bir bölüm, çevrilmiş bir sayfa ve büyük bir arama sonuç kümesi kullanın. Bunları her adayın amaçlanan yolu üzerinden derleyin ve dağıtın. Yapıtları ve çözülmemiş entegrasyon işlerini ölçümlerle birlikte kaydedin. Bu, bir özellik sayımından daha kullanışlı bir karar kaydı sağlar.

## Ayrıca bakınız {#see-also}

- [Lumen mimarisi ve doğrulama](./architecture.md)
- [Kullanım senaryoları ve dağıtım sınırları](./use-cases.md)
- [Çalışan vitrin](./showcase.md)
- [İçerik yazımı](./authoring.md)
- [Bu sitenin uygulaması](./this-site.md)
