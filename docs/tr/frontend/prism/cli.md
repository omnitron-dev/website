---
id: "tr/frontend/prism/cli"
slug: "/tr/docs/frontend/prism/cli"
title: "Bileşen CLI"
description: "Birlikte gelen CLI ile Prism bileşenlerini başlatın, inceleyin, kopyalayın ve bakımını yapın."
locale: "tr"
canonicalId: "frontend/prism/cli"
canonicalSha256: "36e3269fddadb972"
---

# Bileşen CLI {#component-cli}

`prism` yürütülebilir dosyası `@omnitron-dev/prism` ile birlikte gelir. Kütüphane ile birlikte güncellenmesini istediğiniz bileşenler için paket içe aktarmalarını kullanın. Kaynak kodunun uygulamanıza ait olacağı yerel bir kopya istediğinizde CLI'ı kullanın.

Prism kurulu bir projeden:

```bash
pnpm exec prism init
pnpm exec prism list --components
pnpm exec prism add card
pnpm exec prism doctor
```

Komutlar `init`, `add`, `remove`, `list`, `diff`, `update` ve `doctor` şeklindedir. Bileşen adları `add` komutunun argümanlarıdır; `component` bir ara alt komut değildir.

## Komut referansı {#command-reference}

| Komut | Amaç | Kullanışlı seçenekler |
| --- | --- | --- |
| `init` | Proje yapılandırmasını başlatır | `--defaults`, `--yes`, `--cwd` |
| `list` | Kullanılabilir öğeleri inceler | `--components`, `--blocks`, `--category`, `--json` |
| `add [components...]` | Seçilen öğeleri kopyalar | `--all`, `--path`, `--install`, `--overwrite`, `-y, --yes`, `--cwd` |
| `diff [components...]` | Yerel öğeleri kayıt defteriyle karşılaştırır | `--cwd` |
| `update [components...]` | Kopyalanan öğeleri günceller | `--all`, `--overwrite`, `--yes`, `--cwd` |
| `remove <components...>` | Kurulu öğeleri kaldırır | `--force`, `--yes`, `--cwd` |
| `doctor` | Projenin kurulumunu tanılar | `--cwd` |

Kilit dosyanızda (lockfile) kurulu olan sürümdeki kesin seçenekler için `pnpm exec prism <command> --help` komutunu çalıştırın.

## Yerel değişikliklerle çalışma {#work-with-local-changes}

Kopyalanan bileşenleri güncellemeden önce yerel değişiklikleri commit edin veya başka bir şekilde koruma altına alın. Önce `diff` çıktısını inceleyin. `--overwrite` değiştirilmiş dosyaların üzerine yazılmasına izin verir; `remove --force` ise kurulu bir öğe değiştirilmiş olsa bile kaldırılmasına olanak tanır. Bu bayraklar kaynak kodunuz hakkında bilinçli kararları ifade eder.

`add --install`, seçilen öğenin npm bağımlılıklarını da kurar. Paket ve kilit dosyası farklarını (diff) kopyalanan kaynak kodla birlikte gözden geçirin.

## Programatik kullanım {#programmatic-use}

`@omnitron-dev/prism/cli`, `createCli`, `cli`, komut fabrikalarını, `PRISM_VERSION`, `DEFAULT_CONFIG` ve yapılandırma tiplerini dışa aktarır. Bu bir Node.js giriş noktasıdır; tarayıcı uygulamasının içe aktarma grafiğinin dışında tutun.

Bileşen API'lerinin kendisi için [bileşen kataloğu](./components.md), [bloklar](./blocks.md) ve [yerleşimler](./layouts.md) sayfalarına başvurun. [API dizini](../../reference/api-index.mdx) bildirilen paket giriş noktalarını listeler.
