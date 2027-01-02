---
id: "tr/frontend/prism/cli"
slug: "/tr/docs/frontend/prism/cli"
title: "Bileşen CLI"
description: "Birlikte gelen CLI ile Prism bileşenlerini başlatın, inceleyin, kopyalayın ve bakımını yapın."
locale: "tr"
canonicalId: "frontend/prism/cli"
canonicalSha256: "b0ce6c49d116a146"
---

# Bileşen CLI {#component-cli}

`prism` ikili dosyası `@omnitron-dev/prism` ile birlikte gelir. Kütüphane ile birlikte güncellemek istediğiniz bileşenler için paket içe aktarmalarını kullanın. Kaynak kodunun uygulamanıza ait olacağı yerel bir kopya istediğinizde CLI'ı kullanın.

Prism kurulu bir projeden:

```bash
pnpm exec prism init
pnpm exec prism list --components
pnpm exec prism add card
pnpm exec prism add block:auth-forms
pnpm exec prism doctor
```

Komutlar `init`, `add`, `remove`, `list`, `diff`, `update` ve `doctor` şeklindedir (`-v, --version` `PRISM_VERSION` değerini yazdırır). Öğe adları `add` komutuna konumsal argüman olarak verilir; `component` bir ara alt komut değildir. `add`, `diff`, `update` ve `remove` komutlarında blok adlarının başına `block:` öneki ekleyin (örneğin `block:auth-forms`). `init` komutu `prism.config.json` dosyasını yazar; `add` / `update` / `remove` ise kurulu sürümleri `prism.lock.json` içinde takip eder.

## Komut referansı {#command-reference}

| Komut | Amaç | Yararlı seçenekler |
| --- | --- | --- |
| `init` | `prism.config.json` dosyasını başlatır | `-d, --defaults`, `-y, --yes`, `--cwd` |
| `list` | Kullanılabilir öğeleri inceler | `-c, --components`, `-b, --blocks`, `--category`, `--json` |
| `add [items...]` | Yerel bileşen/blok dosyaları oluşturur | `-a, --all`, `-p, --path`, `-i, --install`, `-o, --overwrite`, `-y, --yes`, `--cwd` |
| `diff [items...]` | Kilit dosyası sürümlerini ve eksik/fazla dosyaları karşılaştırır | `--cwd` |
| `update [items...]` | Sürümü değişen kurulu öğeleri yeniden oluşturur | `-a, --all`, `-o, --overwrite`, `-y, --yes`, `--cwd` |
| `remove <items...>` | Kurulu öğeleri kaldırır | `-f, --force`, `-y, --yes`, `--cwd` |
| `doctor` | Projenin kurulumunu tanılar | `--cwd` |

Kilit dosyanızda kurulu olan sürümdeki tam seçenekler için `pnpm exec prism <command> --help` komutunu çalıştırın.

## Yerel değişikliklerle çalışma {#work-with-local-changes}

`update` veya `remove` çalıştırmadan önce yerel değişikliklerinizi commit edin veya başka bir şekilde koruyun:

- **`add`** projenizde başlangıç bileşen/blok dosyaları oluşturur ve `-o, --overwrite` verilmedikçe mevcut bir dizinin üzerine yazmayı reddeder. `-i, --install` veya `-y, --yes` seçeneklerinden birinin verilmesi, seçilen öğelerin npm bağımlılıklarını otomatik olarak kurar — paket ve kilit dosyası farkını oluşturulan kaynak kodla birlikte inceleyin.
- **`diff`** `prism.lock.json` içindeki kayıtlı sürümleri ve her öğe dizinindeki eksik veya fazla dosyaları kontrol eder (satır satır yama farkı değildir).
- **`update`** kilit dosyası sürümü CLI kayıt defterinden farklı olan öğeleri yeniden oluşturur. `--overwrite` olmadan mevcut dosyalar önce `.prism-backup/` dizinine kopyalanır; `--overwrite` verilmesi bu yedeğin oluşturulmasını atlar.
- **`remove`** hedef öğe dizinini koşulsuz olarak siler — `--force` veya `--yes` olmadan bile `v0.4.48` sürümünde onay istemez veya yerel düzenlemeleri kontrol **etmez**.

## Programatik kullanım {#programmatic-use}

`@omnitron-dev/prism/cli` dışa aktarımları arasında `createCli`, `cli`, tekil komut fabrikaları (`initCommand`, `addCommand`, `removeCommand`, `listCommand`, `diffCommand`, `updateCommand`, `doctorCommand`), `PRISM_VERSION`, `DEFAULT_CONFIG`, `PrismConfigSchema` ve `PrismConfig` tipleri bulunur. Bu bir Node.js giriş noktasıdır. Tarayıcı uygulamasının içe aktarma grafiğinin dışında tutun.

Bileşen API'lerinin kendileri için [bileşen kataloğuna](./components.md), [bloklara](./blocks.md) ve [düzenlere](./layouts.md) bakın. [API dizini](../../reference/api-index.mdx), bildirilen paket giriş noktalarını listeler.
