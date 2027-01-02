---
id: "vi/lumen/this-site"
slug: "/vi/docs/lumen/this-site"
title: "Cách xây dựng tài liệu hướng dẫn này"
description: "Tìm hiểu cách omnitron.dev xây dựng, kiểm chứng và xuất bản các trang, tìm kiếm cục bộ và bản xuất Markdown."
locale: "vi"
canonicalId: "lumen/this-site"
canonicalSha256: "2411a0b353e9e176"
---

# Cách xây dựng tài liệu hướng dẫn này {#how-this-manual-is-built}

Kho lưu trữ này sử dụng CLI thông thường của Lumen. Bố cục của trang sử dụng các thành phần điều hướng của Lumen và hệ thống nhận diện Prism dùng chung với Omnitron Console.

## Quy trình xây dựng {#the-build-path}

1. Tác vụ Xec gốc `build` chạy Lumen, sau đó kiểm chứng các route đã xuất ra. `lumen.config.ts` khai báo các thư mục tài liệu và trang, `titleTemplate: '{title} · {site}'` để tiêu đề tab trình duyệt nhất quán, `llmsFull: { mode: 'split', maxBytes: 1_048_576 }` cho danh mục `llms-full.txt` theo từng ngôn ngữ với các phần 1 MiB trên tất cả 16 locale, cùng bố cục SSR, sổ đăng ký island dùng chung và điểm vào phía client.
2. Lumen phân tích cú pháp tập tài liệu, phân giải các route công khai và kiểm tra các liên kết nội bộ cũng như anchor.
3. Phép chiếu đối tượng công khai cung cấp HTML, tìm kiếm và các bản xuất Markdown.
4. Các ví dụ React đã đăng ký được kết xuất cùng ngữ cảnh trang trong quá trình xây dựng, bao gồm cả các module nạp lười (lazy module). Vite đóng gói điểm vào phía client đã khai báo; `LumenShell` giữ nguyên bản xem trước tĩnh hiển thị cho đến khi phần thay thế có tương tác hoàn tất commit.
5. Thế hệ hoàn chỉnh sẽ thay thế đầu ra trước đó sau khi toàn bộ bảng kiểm kê được ghi xong. Nếu bước kiểm tra nội dung thất bại, thế hệ trước đó sẽ được giữ lại.

Không cần RPC ứng dụng để đọc hoặc tìm kiếm tài liệu hướng dẫn tĩnh này.

Các lệnh build, check, preview, development và corpus-export đều tải cùng một đồ thị dự án khả thi, bao gồm `import.meta.glob` và các lệnh import mã nguồn thô. Các tích hợp lập trình sử dụng `withLumenProject(root, async ({ config, build }) => { ... })` và hoàn tất công việc của chúng trước khi callback đó trả về.

Vite biên dịch cùng nhau phần cấu hình tin cậy, bố cục và trình kết xuất. Các thành phần cục bộ và các gói được import dùng chung các React peer của dự án. Lumen giữ các module server đã biên dịch trong bộ nhớ trong suốt quá trình xây dựng và khởi động bản xem trước, bao gồm cả các import nạp lười. Điều này giúp tiết kiệm một thao tác ghi cho mỗi chunk JavaScript. Các tệp đã xuất bản, bảng kiểm kê và snapshot xem trước vẫn cần dung lượng đĩa.

Tài nguyên trình duyệt đi vào thông qua `clientEntry`, `stylesheets` hoặc `publicDir`. CSS được import bởi bố cục phía server hoặc các ví dụ đã đăng ký, bao gồm cả phông chữ và hình ảnh tương đối của nó, đều đi vào cùng một thế hệ đầu ra đã kiểm chứng. Trình biên dịch bảo toàn ranh giới của các module nạp lười, nhờ vậy một thành phần trình duyệt trì hoãn sẽ không bị đánh giá khi đang xây dựng một bản xem trước tĩnh không liên quan. Các lệnh import JavaScript phía server đối với URL tài nguyên yêu cầu tài nguyên nội tuyến hoặc URL công khai tường minh; các tệp đầu ra xung đột nhau sẽ làm quá trình xây dựng thất bại.

### Tải trước phông chữ mà trình duyệt sẽ sử dụng {#client-asset-url}

Giả sử một stylesheet phía client tham chiếu đến `./book.woff2` và tệp đó nằm cạnh module bố cục của bạn. Bản dựng phía client có thể đổi tên tệp kèm mã băm nội dung. Trong bố cục phía server, hãy hỏi `clientAssetUrl` để lấy URL đã xuất ra nhằm đảm bảo thẻ preload và stylesheet yêu cầu cùng một tệp.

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

Tra cứu này không xuất ra tệp mới nào. URL đã bao gồm tiền tố triển khai. Bỏ qua việc tải trước nếu tệp nhị phân đã được nội tuyến, mã nguồn ánh xạ tới nhiều đầu ra, tệp bị thiếu hoặc phía client không có siêu dữ liệu bản dựng. Trong bảng điều khiển mạng của trình duyệt, hãy lọc theo `woff2` và xác minh rằng thẻ preload và CSS dùng chung một yêu cầu trong lần truy cập đầu tiên.

Đối với các stylesheet phía server và client giống hệt nhau trong cùng một thư mục tài nguyên, Lumen có thể tái sử dụng một URL ở cả hai vị trí. Việc giữ cả hai liên kết giúp bảo toàn thứ tự tầng (cascade). Các thư mục khác nhau có thể phân giải các URL tương đối theo cách khác nhau, nên những tài nguyên đó được giữ tách biệt.

Lumen cũng thu thập [trình khởi tạo chủ đề](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr) và [định vị thanh bên](../frontend/prism/components.md#sidebar-position) của Prism trong khi kết xuất trang. Cả hai đều không cần thêm script thứ hai cho trang web.

### Thay thế toàn bộ một thế hệ đầu ra {#replace-generation}

Quá trình xuất bản lưu bền vững một nhật ký phục hồi nhỏ trước khi di chuyển đầu ra trước đó. Sau khi bị gián đoạn, lần build hoặc serve tiếp theo sẽ xác minh quyền sở hữu và mã băm tệp trước khi giữ lại thế hệ mới hoàn chỉnh hoặc khôi phục thế hệ trước đó hoàn chỉnh. `lumen serve` giữ một snapshot đã kiểm chứng cho đến khi tắt; hãy khởi động lại nó để xem trước một bản dựng sau đó. Không trỏ một máy chủ phát triển khác vào đầu ra có thể thay đổi trong khi đang xây dựng lại. Đây là cơ chế thay thế thư mục có thể phục hồi trên hệ thống tệp cục bộ của macOS hoặc Linux, với một khoảng hở đổi tên rất ngắn; việc xuất bản trên Windows không được hỗ trợ.

## Những thành phần có tính tương tác {#what-is-interactive}

- Phần đầu trang mở hộp thoại tìm kiếm cục bộ của Lumen.
- Các ví dụ Prism thông thường bao gồm bản xem trước ban đầu và mã nguồn trong HTML tĩnh. Các điều khiển của chúng được kích hoạt khi trình xử lý đã sẵn sàng. Các ví dụ tức thời cho phép quá trình tải bất đồng bộ chạm tới ranh giới ngoài của Lumen, nơi giữ nguyên bản xem trước tĩnh hoàn chỉnh; chúng không thay thế nó bằng một placeholder đang tải. Các ví dụ yêu cầu thư viện chỉ chạy trên trình duyệt sẽ hiển thị rõ nút **Tải ví dụ**, thay vì âm thầm thất bại trong quá trình xây dựng.
- [Trình khám phá kiến trúc Lumen](./architecture.md#explore-the-pipeline) hiển thị các đầu ra có thể tái tạo của trình biên dịch/tập tài liệu và một tương tác React cục bộ thực sự, sử dụng cùng sổ đăng ký ví dụ của Prism.
- Chỉ mục API lọc các ký hiệu công khai được tạo ra theo gói, đường dẫn import và loại.
- Hướng dẫn biên soạn chạy mã JavaScript có thể chỉnh sửa bên trong một worker QuickJS có giới hạn và kết xuất sơ đồ Mermaid bằng công cụ trình duyệt thực tế.
- Các chú thích kiểu và dàn trang toán học được tạo trong quá trình xây dựng và vẫn đọc được mà không cần JavaScript.
- Trình đơn chủ đề cung cấp các chế độ Light, Dark và System. Nó ghi nhớ chế độ đã chọn; System tự động theo dõi các thay đổi tùy chọn của hệ điều hành. Các token màu dùng chung được áp dụng trước khi client mount, và PrismProvider quản lý các cập nhật chủ đề trực tiếp.
- Biểu tượng ở đầu trang mở ra khi di chuột hoặc lấy nét bằng bàn phím và thu lại sau đó. Nó giữ nguyên trạng thái đứng yên khi người dùng yêu cầu giảm chuyển động.
- Bảng kiểm kê API chỉ được nạp khi island của nó có mặt trên trang.
- Mục đang hoạt động theo dõi tài liệu trên cả máy tính để bàn và thiết bị di động. Đường dẫn điều hướng liên kết đến các trang cha đã xuất bản. Trên màn hình hẹp, **Trên trang này** mở các liên kết mục và bản xuất Markdown. Các trang không có mục nào sẽ cung cấp **Tùy chọn trang**.
- Nút Trước và Tiếp theo tuân theo trình đơn bên trái theo thứ tự đọc. Khi một liên kết vượt qua ranh giới danh mục, dòng chỉ hướng sẽ nêu tên danh mục đích.
- Điều hướng và nội dung trang vẫn là các liên kết thông thường và HTML tĩnh. Các điều khiển chủ đề và tìm kiếm được kích hoạt sau khi trình xử lý phía client sẵn sàng; tài liệu và điều hướng vẫn dùng được mà không cần JavaScript.

Bảng kiểm kê API được tạo từ manifest của các gói công khai và các re-export của TypeScript. Quá trình này kiểm tra xem mỗi điểm vào có tài liệu hướng dẫn hay không; nó không chứng minh rằng mọi hành vi đều có một ví dụ hoàn chỉnh.

## Một trang dành cho cả con người và công cụ {#a-page-for-people-and-tools}

Các tab định dạng đọc tương tác và liên kết bản sao Markdown trực tiếp trong mục này yêu cầu Lumen 0.4.8 trở lên.

Hãy chọn một định dạng cho hướng dẫn biên soạn. Cả ba liên kết đều là một phần của tài liệu tĩnh. Dùng các phím mũi tên để chuyển tab, hoặc Home và End để nhảy đến hai đầu.

:::tabs{label="Định dạng đọc công khai"}
:::tab{label="HTML" value="html"}
Dùng [hướng dẫn biên soạn](./authoring.md) để thử sơ đồ và playground.
:::
:::tab{label="Markdown" value="markdown"}
Đọc [hướng dẫn biên soạn dưới dạng Markdown](/vi/docs/lumen/authoring.md) để tái sử dụng văn bản và mã nguồn của nó.
:::
:::tab{label="Chỉ mục agent" value="agents"}
Tìm các tài liệu công khai trong [chỉ mục agent](https://omnitron.dev/llms.txt).
:::
:::

Đoạn Markdown bên dưới tạo ra nhóm này. Hãy thêm một `syncKey` dùng chung vào nhiều nhóm trên cùng một trang khi lựa chọn giống nhau cần đồng bộ theo người đọc. Gán cùng một `value` cho các lựa chọn tương ứng.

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

## Bảo toàn các liên kết công khai {#preserving-public-links}

Quá trình di trú ghi lại bảng kiểm kê route và anchor của trang đã dựng trước đó vào `migration/url-contract.json`. Bước xác thực so sánh đầu ra mới với hợp đồng đó và kiểm tra các liên kết nội bộ trong HTML đã xuất ra, bao gồm cả đích fragment. Các thay đổi nội dung phải giữ lại các anchor hữu ích từ bên ngoài hoặc cung cấp một chuyển hướng tường minh đã được xem xét.

### Các gói giao diện, tìm kiếm và di trú {#layout-search-and-migration-packages}

Trang này kết hợp khung trang và tìm kiếm cục bộ từ `@omnitron-dev/lumen-ui` và bảo toàn sự tương đương route với Docusaurus bằng `@omnitron-dev/lumen-migrate`:

| Điểm vào | Thành phần xuất chính |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `resolveSearchSelection` (`LumenSearchTarget`, `LumenSearchSelection`), `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages` (bao gồm `translationMissing` và `sectionMissing` trên cả 8 danh mục tích hợp sẵn), `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` & `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `loadDocusaurusConfigFromDir`, `parseConfigFile`, `parseSidebarsFile`, `parseDocusaurusConfigContent`, `parseDocusaurusSidebarsContent`, `convertSidebarItem`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `crawlDocumentationDirectory`, `compareUrlArrays`, `normalizeUrl`, `normalizeAnchor`, `formatParityReport` |

Chạy `@omnitron-dev/lumen-migrate` từ dòng lệnh để chuyển đổi một tập tài liệu Docusaurus hiện có và xác minh sự tương đương chính xác về route và anchor:

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

**Hợp đồng di trú và ranh giới an toàn (`@omnitron-dev/lumen-migrate`):**

- **Staging và quyền sở hữu thư mục đích:** `docusaurus` trước tiên chuyển đổi các tệp vào một thư mục riêng tư `.lumen-migrate-stage-*` và xác minh tính tương đương route/anchor trước khi chiếm giữ độc quyền một `targetDir` **chưa tồn tại** (`mkdir` với quyền `0700`; các thư mục đã tồn tại — kể cả thư mục rỗng — và symlink đều bị từ chối, đồng thời thư mục cha phải đã tồn tại). Việc sao chép vào `targetDir` **không phải** là thao tác hoán đổi thư mục nguyên tử: nếu sao chép thất bại, cả đường dẫn staging lẫn bất kỳ thư mục đích chưa hoàn chỉnh nào đã được chiếm giữ đều được giữ lại để người vận hành kiểm tra. Nguồn và đích phải là các đường dẫn vật lý tách biệt, không chồng chéo; thư mục nguồn luôn ở trạng thái chỉ đọc.
- **Phạm vi và giới hạn chuyển đổi:** Chọn `<sourceDir>/docs` khi tồn tại (nếu không thì chọn `<sourceDir>`), chuyển đổi các tệp `.md`/`.mdx`/`.pdx` sang `.pdx`, và sao chép nguyên vẹn từng byte đối với các tài nguyên khác. Việc phân tích cú pháp cấu hình và thanh bên hoàn toàn tĩnh — các biểu thức JS/TS động sẽ thất bại tường minh, còn các thành phần React tùy chỉnh, plugin, theme và `package.json` sẽ không được chuyển đổi. Các ngưỡng tiếp nhận (`DOCUMENTATION_LIMITS`) giới hạn đầu vào ở mức `10,000` mục, `64` cấp thư mục, `16 MiB` mỗi tệp và `128 MiB` tổng cộng. `verify` thoát với mã `1` khi có bất kỳ sai lệch nào về tương đương route hoặc anchor. Các kiểu xuất chính bao gồm `MigrationOptions`, `MigrationResult`, `ParityReport`, `ConvertedLumenConfig`, `DocusaurusConfigInput`, `CrawledProjectUrls` và kiểu hợp nhất `SidebarItem` (`SidebarDocItem`, `SidebarCategoryItem`, `SidebarLinkItem`, `SidebarAutogeneratedItem`).

## Cách hoạt động của các hướng dẫn tương tác {#interactive-guides}

[Hướng dẫn từng bước qua HTTP](../getting-started/quickstart.md#inside-the-call) sử dụng hai lời gọi đã ghi lại từ SDK đã xuất bản. Cả hai đều gửi đến cùng một dịch vụ Titan cục bộ. Chỉ có phiên bản do client yêu cầu là thay đổi. Trang có thể hiển thị yêu cầu, phản hồi và các mã định danh khớp nhau mà không cần API trực tiếp.

[Trình tạo lệnh stack](../omnitron/cli.md#inspect-one-stack) định dạng tên và các tùy chọn chỉ đọc ngay trên trình duyệt. Lumen kết xuất một ví dụ trên server, sau đó kích hoạt các điều khiển khi bạn cuộn tới chúng. Bố cục sử dụng bảng màu Prism dùng chung, điều hướng theo tiêu đề và các nút sao chép. Các kiểu SSR thông thường được tạo dấu vân tay một lần cho mỗi bản dựng. Các danh sách mã thông thường bỏ qua lớp bọc dòng bổ sung, trong khi các ví dụ có chú thích vẫn giữ nguyên chúng.

## Mã nguồn và phân phối {#source-and-distribution}

Trang web và framework nằm ở các repository riêng biệt. Người đọc có thể sử dụng HTML,
Markdown và chỉ mục agent mà không cần tài khoản. Quy trình build của Pages tải xuống
các package một cách ẩn danh từ [Omnitron registry](../getting-started/package-registry.md).
Hệ thống xác minh các gói nén của trình quản lý package dựa trên lockfile tương ứng và kiểm tra
các phiên bản package đã khóa bằng OSV. Chỉ đầu ra tĩnh được chấp nhận mới được đưa lên Pages.

CI cài đặt các phiên bản
Lumen và Prism đã phát hành từ lockfile của trang web, sau đó xác minh tài liệu
đối chiếu với đúng commit Omni được ghi nhận trong `src/data/api-index.json`. Commit đó
có thể bao gồm các API nền tảng mới hơn, nhưng phải sẵn có trên GitHub trước khi
trang web được push lên. Chỉ mục API sử dụng cùng bản sửa đổi đó cho các liên kết khai báo.
Việc kiểm tra mã nguồn thành công ở máy cục bộ không chứng minh được rằng CI có thể fetch commit đó.

Hãy sử dụng quy trình Omnitron SDK thông thường cho bản checkout phát triển và các phiên bản
package đã phát hành cho mục đích phân phối. Một bản ứng viên SDK chưa xuất bản phải được
kiểm định rõ ràng; liên kết phụ thuộc cục bộ không phải là bằng chứng cho khả năng cài đặt
lặp lại từ registry. Các ví dụ trực tiếp phải hoạt động với trình kết xuất đã khóa.

Xem [hướng dẫn đóng góp](../community/contributing.md) để biết quy trình dự án và [tương thích](../reference/compatibility.md) để xem các phiên bản được hỗ trợ.


## Xem thêm {#see-also}

- [Kiến trúc Lumen](./architecture.md)
- [Trình diễn hoạt động thực tế](./showcase.md)
- [So sánh kỹ thuật](./comparison.md)
- [Soạn thảo nội dung](./authoring.md)
