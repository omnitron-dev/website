---
id: "vi/lumen/architecture"
slug: "/vi/docs/lumen/architecture"
title: "Kiến trúc Lumen"
description: "Theo dõi một tài liệu qua các giai đoạn phân tích cú pháp, chiếu quyền truy cập, kết xuất tĩnh, tìm kiếm cục bộ và kích hoạt trên trình duyệt."
locale: "vi"
canonicalId: "lumen/architecture"
canonicalSha256: "8529106a099775e4"
---

# Kiến trúc Lumen {#lumen-architecture}

Lumen tách biệt ngữ nghĩa của tài liệu, quá trình xuất bản và hành vi trên trình duyệt. Trình biên dịch tạo ra một cây có kiểu; tập tài liệu (corpus) gán định danh tài liệu và phân giải các tham chiếu; trình xuất bản phát sinh các tạo phẩm cho đối tượng độc giả được chọn. Sau đó, các thành phần React đáng tin cậy giúp các vùng được chọn có khả năng tương tác. Sự tách biệt này cho phép cùng một tài liệu phục vụ trang web, trình khách Markdown, chỉ mục tìm kiếm hoặc tệp PDF mà không coi mã nguồn như một mô-đun ứng dụng.

## Khám phá đường ống xử lý {#explore-the-pipeline}

Chọn một giai đoạn trong ví dụ Prism đang hoạt động này. Các bảng phân tích cú pháp, phân giải liên kết, kiểm chứng, chiếu và xuất bản hiển thị kết quả thu thập từ các API Lumen đã cài đặt cho một tập tài liệu giả lập nhỏ. Giai đoạn **Activate** chứa một cập nhật trạng thái React thực tế. Bản thân việc chọn giai đoạn không xây dựng lại trang web hay khởi động một dịch vụ.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="vi" />

Giai đoạn **Verify** so sánh một liên kết được chấp nhận với một đích bị thiếu; **Project** cho thấy lý do tại sao việc loại bỏ nội dung bị hạn chế trước khi xuất bản khác với việc ẩn nó trên trình duyệt. **Render** cho phép bạn kiểm tra HTML, Markdown, bản ghi tìm kiếm và chỉ mục cho tác nhân. Bảng mã nguồn hiển thị thành phần ví dụ được sử dụng tại đây.

## Theo dõi một tài liệu {#follow-a-document}

| Giai đoạn | Đầu vào | Đầu ra | Chạy trong |
| --- | --- | --- | --- |
| Parse (Phân tích cú pháp) | Markdown/PDX và frontmatter | `LumenDocumentAst`, vị trí và chẩn đoán | Quá trình build; các API phân tích cú pháp cũng có thể dùng độc lập |
| Assemble (Lắp ghép) | Các tài liệu đã phân tích cú pháp và cấu hình tuyến đường | `CorpusGraph` với ID, tuyến đường, neo và các quan hệ đã khai báo | Quá trình build |
| Verify (Kiểm chứng) | Đồ thị, cây tài liệu và các cổng kiểm tra đã chọn | Kết quả có tên kèm lỗi hoặc cảnh báo | CLI hoặc tích hợp riêng của bạn |
| Project (Chiếu) | Tập tài liệu cùng vai trò đối tượng độc giả | Các tài liệu và phần được phép, kèm siêu dữ liệu dẫn xuất | Trước khi kết xuất công khai, lập chỉ mục và xuất dữ liệu |
| Publish (Xuất bản) | Các tài liệu đã chiếu, bố cục đáng tin cậy và sổ đăng ký island | HTML, tài nguyên đóng gói, tệp Pagefind, bản sao Markdown và bản xuất cho tác nhân | Quá trình build |
| Activate (Kích hoạt) | HTML đã xuất bản, bộ mô tả island và sổ đăng ký máy khách | Các thành phần tương tác bên dưới `LumenShell` | Trình duyệt của người đọc |

Các giai đoạn mô tả trách nhiệm, không phải lời hứa rằng mọi lệnh đều chạy mọi cổng kiểm tra. [Bảng kiểm chứng](#what-checks-prove) giải thích sự khác biệt đó. Quá trình kích hoạt trên trình duyệt không phân tích cú pháp lại toàn bộ tập tài liệu nguồn cũng như không khởi động một dịch vụ Titan.

## Tài liệu là dữ liệu; thành phần là mã đáng tin cậy {#a-document-is-data-a-component-is-trusted-code}

Điểm nhập công khai `@omnitron-dev/lumen-ast` xuất ra `parseDocument`, `parseDocumentSync`, các nút có kiểu và các phép biến đổi. Trình phân tích cú pháp chấp nhận Markdown, các directive được hỗ trợ và các widget PDX nguyên văn. Nó không thực thi các lệnh nhập MDX, biểu thức JavaScript tùy ý hay biểu thức trình xử lý sự kiện từ văn bản tài liệu.

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

Một widget gọi tên một thành phần trong sổ đăng ký đáng tin cậy của trang web và truyền dữ liệu có thể tuần tự hóa. Quá trình build cần thành phần đó để tạo ra bản xem trước ban đầu hữu ích; trình duyệt cần bản đăng ký tương ứng để gắn hành vi. Việc thiếu đăng ký là lỗi tích hợp, không phải là một thành phần mới được suy ra từ tên của nó.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` là lớp bao bọc của trang web này quanh `ComponentExample` của Prism; nó không phải là một thẻ Lumen tích hợp sẵn có trong mọi dự án. Mã nguồn và bản xem trước của nó đến từ cùng một mô-đun ví dụ. Xem [hướng dẫn soạn thảo](./authoring.md) để biết chi tiết về đăng ký và hiển thị mã nguồn.

## Đồ thị kết nối các tài liệu {#the-graph-connects-documents}

`CorpusGraph` lưu trữ ID tài liệu, đường dẫn nguồn, tuyến đường đầu ra, neo tiêu đề, đối tượng toán học và các mối quan hệ. Các liên kết có thể được phân giải thông qua đồ thị thay vì chỉ dựa vào tên tệp. Các cạnh phụ thuộc tường minh tham gia vào việc sắp xếp thứ tự phụ thuộc; các liên kết điều hướng thông thường có thể tạo thành chu trình.

`lumen types --outDir generated` xuất bản các kiểu hợp (union) của ID tài liệu công khai, tuyến đường và ID đối tượng toán học. Các ứng dụng có thể sử dụng những khai báo này ở nơi cần kiểm tra định danh tại thời điểm biên dịch. Điều này không tự động gán kiểu cho mọi liên kết Markdown hay mọi chuỗi tùy ý trong mã ứng dụng.

## Những gì các bước kiểm tra chứng minh {#what-checks-prove}

| Kiểm tra | Bằng chứng được triển khai | Giới hạn |
| --- | --- | --- |
| Phân tích cú pháp và lắp ghép tuyến đường | Chẩn đoán cú pháp; ID/tuyến đường trùng lặp và tuyến đường không hợp lệ bị từ chối | Một tài liệu hợp lệ vẫn có thể chứa nhận định sai |
| `linksGate` và `anchorsGate` | Đích nội bộ và phân mảnh được phân giải trong tập tài liệu | URL bên ngoài và hành vi HTTP sau triển khai cần các bước kiểm tra riêng |
| `codeDefaultsGate` | Các giá trị mặc định được ghi chép đã chọn được so sánh với các khai báo TypeScript được hỗ trợ, bao gồm các tệp nguồn được tham chiếu tường minh | Không thể suy luận mọi giá trị mặc định lúc chạy hoặc mọi nhánh cấu hình |
| `undocumentedExportsGate` | Các ký hiệu đã khai báo và phần xuất mã nguồn đã chọn được đối chiếu với bằng chứng tài liệu | Việc nhắc đến một ký hiệu không chứng minh mức độ bao phủ hành vi |
| `codeExamplesGate` | Các khối mã cấp cao nhất bị trống sẽ bị từ chối | Không biên dịch hoặc thực thi các ví dụ |
| `mathKernelGate` | Tính toàn vẹn phụ thuộc/tham chiếu toán học, kiểm tra chu trình và chẩn đoán bản dịch lỗi thời | Không phải là trình hỗ trợ chứng minh hay trình kiểm chứng định lý |
| Khối mã `typescript twoslash` | Phân tích của dịch vụ ngôn ngữ TypeScript cho khối mã đó cùng các thư viện chuẩn được đóng gói | Không thực thi ví dụ hoặc phân giải các phụ thuộc workspace của trang web này |

`lumen check` chạy bộ cổng kiểm tra tích hợp sẵn và các cổng tùy chỉnh đã cấu hình; `--gates` chọn một tập con. `lumen build` thực hiện kiểm tra phân tích cú pháp/tuyến đường, kiểm tra liên kết/neo đã cấu hình và các cổng tùy chỉnh. Nó không ngầm chạy toàn bộ bộ kiểm tra `check`. Hãy cấu hình các liên kết và neo bị hỏng thành `throw` khi quá trình xuất bản phải dừng lại nếu gặp các lỗi đó.

Kho lưu trữ này bổ sung các bước kiểm tra mã nguồn, lệnh nhập, tuyến đường và trình duyệt để đảm bảo các cam kết của chính nó. Các kịch bản đó là phần tích hợp của trang web, không phải các khả năng được kế thừa tự động bởi một dự án Lumen mới. Một lỗi thất bại nên nêu rõ bằng chứng của nó: lỗi phân tích cú pháp, neo không phân giải được, lệnh nhập không hợp lệ, điều khiển không thể truy cập hoặc văn bản không chính xác.

## Một phép chiếu công khai, nhiều đầu ra {#one-public-projection-several-outputs}

Đối tượng độc giả mặc định là ẩn danh. `projectDocumentAst`, `projectCorpusDocument` và `projectCorpus` áp dụng các quy tắc truy cập trước khi suy xuất các đầu ra công khai. Cây đã chiếu cung cấp nội dung cho HTML, văn bản tìm kiếm, bản sao Markdown và bản xuất cho tác nhân. Dữ liệu điều hướng công khai và bố cục phải sử dụng cùng một tập tài liệu đã chiếu.

Một tạo phẩm tĩnh không có bước kiểm tra danh tính tại thời điểm yêu cầu. Bất kỳ ai nhận được bản build có đặc quyền đều có thể đọc các tệp của nó, bao gồm các phân mảnh tìm kiếm và bản xuất Markdown. Hãy giữ các tạo phẩm công khai và có đặc quyền trong các ranh giới xuất bản riêng biệt và kiểm tra mọi định dạng đầu ra. Ẩn một mục điều hướng không phải là một chính sách truy cập.

Pagefind tạo một chỉ mục cục bộ trong quá trình build. Trình duyệt truy xuất các mô-đun và phân mảnh đã xuất bản từ máy chủ lưu trữ của trang web; các truy vấn thông thường không yêu cầu dịch vụ tìm kiếm SaaS hoặc điểm cuối Titan. Nhật ký lưu trữ, các island tùy chỉnh, phân tích và các nhà cung cấp tìm kiếm bổ sung vẫn là các quyết định riêng biệt về quyền riêng tư. Pagefind lập chỉ mục từng tài liệu theo ngôn ngữ chuẩn tắc của nó (chỉ lùi về ngôn ngữ mặc định đã cấu hình khi bị bỏ qua), phát sinh các chỉ mục tiêu đề theo từng ngôn ngữ (`lumen-titles.<tag>.<hash>.json`), và — khi hỗ trợ ICU tiếng Nhật phát hiện các ranh giới không mơ hồ — phát sinh một bảng phân đoạn tiếng Nhật đã được xác minh (`lumen-segments.ja.<hash>.json`) được tải theo yêu cầu kèm kiểm chứng hàm băm (digest). Cả trình khách tìm kiếm Worker và nội tuyến đều sử dụng mã SHA-256 của `pagefind-entry.json` làm thẻ bộ nhớ đệm siêu dữ liệu, cho phép tối đa 15 giây nhàn rỗi / 90 giây tổng cộng cho mỗi lần truyền tệp, và thực hiện một lần thử lại bỏ qua bộ nhớ đệm khi gặp lỗi mạng tạm thời/408/429/5xx; hãy triển khai toàn bộ thư mục `pagefind/` cùng nhau và kiểm tra hợp lệ các chỉ mục ngôn ngữ được phát sinh một cách tường minh.

Đối với tài liệu hướng dẫn được lưu trữ tại `/manual/`, hãy trỏ một `LumenSearchDialog` tùy chỉnh tới `/manual/pagefind/pagefind.js`. Lumen 0.4.13 lưu trữ các tuyến đường tương đối với chỉ mục và để Pagefind tự phân giải tiền tố triển khai. Các mục `buildSearchIndex` công khai của nó bao gồm đường dẫn trang web đầy đủ và tuân thủ `trailingSlash`. `LumenSearchDialog` cũng chấp nhận `describeResult` (đi kèm với `resolveSearchSelection`) để kiểm tra hợp lệ các neo chương đã xuất bản dựa trên tệp kê khai (manifest) và xác định `contentLocale` của chương hiện có khi thiếu bản dịch, mà không cần tải thêm qua mạng.

## HTML tĩnh và kích hoạt React có chọn lọc {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` xuất ra `LumenShell`, các thành phần gốc thời gian chạy của island, các thành phần điều hướng và tìm kiếm. Các island dùng chung ngữ cảnh React provider của shell. Bộ kích hoạt `load`, `idle`, `visible`, `interaction`, hoặc `on<event>` tùy chỉnh của chúng kiểm soát thời điểm kích hoạt (props đi qua ranh giới JSON nghiêm ngặt giới hạn ở `MAX_ISLAND_PROPS_BYTES` = `256 KiB` và `64` cấp lồng nhau). Thời gian chạy giữ lại bản xem trước từ máy chủ cho đến khi phần thay thế được cam kết; HTML nguồn vẫn khả dụng trong khi mã trì hoãn được tải. Trong quá trình chuyển giao bản xem trước, `replacePreview` kiểm tra xem đích tiêu điểm thay thế hoặc bất kỳ phần tử tổ tiên nào của nó có bị vô hiệu hóa, ẩn, inert hoặc `aria-hidden="true"` hay không, giữ nguyên tiêu điểm trên điều khiển xem trước khi phần thay thế bị ẩn khỏi công nghệ hỗ trợ.

Tài liệu hướng dẫn này cung cấp một trình khách toàn trang web cho phần đầu trang, tìm kiếm và các ví dụ. Đối với các dự án sử dụng bố cục và trình khách mặc định, Lumen tải trình khách trên các trang có tab tài liệu, sơ đồ hoặc widget. Một tài liệu hướng dẫn mà điều khiển duy nhất là nhóm `:::tabs` sẽ có điều hướng bằng bàn phím, và các trang Markdown thuần túy trong cùng bản build không cần tập lệnh phía trình khách. Tất cả các bảng đều vẫn đọc được trước khi kích hoạt. Trong quá trình thủy hợp (hydration) tab, một bảng đã chứa tiêu điểm bàn phím sẽ được ưu tiên hơn phân mảnh URL và truyền giá trị của nó tới các nhóm `syncKey` khớp, trong khi `LumenShell` trì hoãn việc thu gọn các bảng tab tĩnh cho đến khi mọi thao tác nhấn con trỏ đang diễn ra ở bất kỳ đâu trong tài liệu kết thúc để các liên kết bên dưới nhóm tab không bị xê dịch khi đang nhấp.

Một island không phải là hộp cát bảo mật. Mã thành phần đáng tin cậy của nó có các khả năng thông thường của ứng dụng trình khách của bạn. Môi trường thử nghiệm QuickJS cô lập là một cơ chế thực thi riêng biệt với ranh giới khác. Không sử dụng việc tải trễ của island như một biện pháp hạn chế truy cập.

Mermaid cũng là một khối lượng công việc trình duyệt riêng biệt: bộ máy thực tế của nó chuyển đổi mã nguồn sơ đồ thành SVG sau khi kích hoạt. Khi không có JavaScript, người đọc vẫn giữ được phần mã nguồn dự phòng. Tô sáng cú pháp, phân tích Twoslash được yêu cầu tường minh và sắp chữ HTML bằng KaTeX có thể diễn ra trong quá trình build. Các thao tác này có chi phí khác nhau và không nên gộp chung vào một khẳng định rằng mọi tính năng đều là tĩnh.

### Kết xuất một tập tài liệu lớn {#rendering-a-large-corpus}

Từ Lumen 0.4.13, trình kết xuất xử lý mặc định bốn tài liệu cùng một lúc. Đặt
`renderConcurrency` trong `lumen.config.ts` để chọn một số nguyên dương khác.
Hạn mức 30 giây của một trang bắt đầu khi quá trình kết xuất trang đó khởi chạy. Nếu một trang
thất bại, Lumen hủy các quá trình kết xuất đang chạy và giữ lại thế hệ đã xuất bản
trước đó. Các tuyến đường và mục kê khai tuân theo thứ tự tập tài liệu ngay cả khi một trang sau
hoàn thành trước. Trình kết xuất nhường luồng giữa các trang để các bản xem trước React bị tạm ngưng
có thể tải xong trong quá trình build song song. Đối với các bản build tĩnh sử dụng một
định danh Prism bất biến duy nhất, `externalSsrStyles: true`, `cacheSsrThemes: true`
(được hỗ trợ bởi `createPrismSsrThemeScope()` từ `@omnitron-dev/prism/core`),
`singleClientStylesheet: true` và `compactCodeLines: true` loại bỏ trùng lặp các
CSS dùng chung và lớp bao bọc dòng mã trên các trang. Khi `externalSsrStyles: true` được bật,
bản build trình khách giữ mã khởi động chuyển giao kiểu SSR cùng các lệnh nhập tĩnh của nó
chung trong phần đoạn ban đầu (`$initial`) để các kiểu được kết xuất từ máy chủ được
tiếp nhận trước khi các bộ nhớ đệm trình khách dùng chung khởi tạo, trong khi các ví dụ tương tác tải trễ
vẫn tiếp tục tách theo nhu cầu. Các bên sử dụng theo lập trình bao bọc việc tải tập tài liệu,
kiểm tra và kết xuất trong `withLumenProject(root, async ({ config, build }) => { ... })`.
[Trình kết xuất tĩnh](https://github.com/omnitron-dev/omni/blob/v0.4.46/packages/lumen/src/ssg/ssg-engine.ts)

## Các định dạng và điểm truy cập runtime {#formats-and-runtime-entry-points}

| Nhu cầu | Điểm truy cập công khai hoặc lệnh | Ranh giới tích hợp |
| --- | --- | --- |
| Phân tích cú pháp hoặc chuyển đổi tài liệu | `@omnitron-dev/lumen-ast` | Cây cú pháp định kiểu (typed tree) và các phép chuyển đổi đầu ra |
| Tô sáng cú pháp hoặc sơ đồ trên trình duyệt | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Tải đúng tính năng dành cho trình duyệt; tránh import rộng hướng phía server |
| Dự án tĩnh | `@omnitron-dev/lumen`, `lumen check/build/serve` | Cấu hình build, kho tài liệu (corpus), bố cục và triển khai |
| Giao diện dùng chung và các island | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Đăng ký rõ ràng các component và hành vi phía client |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Typst worker ngoại tuyến chỉ chạy trên Node; các phần tài liệu và phông chữ được chọn |
| Truy cập của agent cục bộ | `lumen mcp --stdio` | Phép chiếu kho tài liệu cục bộ ẩn danh; hợp đồng MCP chỉ chạy trên Node |
| Tài liệu trực tiếp có xác thực | `@omnitron-dev/titan-lumen` | Ứng dụng máy chủ (host), danh tính Netron được chấp nhận, lưu trữ bền vững và các chính sách |

Tính năng xuất PDF sử dụng trình biên dịch Typst thực thụ với các phông chữ đi kèm và mã nguồn trong bộ nhớ. Nó không tra cứu package-registry hay phông chữ của máy chủ. Các biểu thức toán học không được hỗ trợ hoặc thiếu glyph sẽ gây lỗi; các sơ đồ giữ nguyên mã nguồn trong đầu ra này. Đây là một bản xuất tài liệu, không phải ảnh chụp màn hình bố cục React của trang web.

Titan-Lumen cung cấp `LumenService`, module factory của nó, cơ chế lọc quyền truy cập, chỉnh sửa trực tiếp nhận biết phiên bản (revision-aware) và `LumenMcpAdapter` (xem [hướng dẫn module Titan-Lumen](../titan/modules/lumen.mdx)). Các vai trò đến từ lời gọi Netron đã được chấp nhận. HTTP MCP adapter ủy quyền xử lý thông qua Netron handler hiện có của ứng dụng host; nó không thiết lập thêm stack xác thực hay listener nào khác. Tìm kiếm tệp cục bộ tách biệt với tìm kiếm tĩnh của Pagefind. Một cơ sở tri thức (knowledge base) được cấu hình tùy chọn sẽ bổ sung thêm một phần phụ thuộc truy xuất dữ liệu. Tìm kiếm phía server hiện tại chấp nhận tùy chọn `locale` nhưng không áp dụng nó cho bất kỳ nguồn nào trong hai nguồn trên; đừng sử dụng tùy chọn đó như một bộ lọc ngôn ngữ bắt buộc. Để khắc phục điều này cần có một hợp đồng lọc dùng chung được áp dụng trước khi giới hạn kết quả, bao gồm cả phần truy xuất từ cơ sở tri thức.

## Tái lập quy trình hướng dẫn {#reproduce-the-walkthrough}

Trong kho lưu trữ trang web này, tác vụ Xec tại `.xec/tasks/lumen-example.js` xây dựng một kho tài liệu tạm thời gồm hai tài liệu bằng cách sử dụng các export công khai của gói. Tác vụ này chạy bộ phân tích cú pháp thực thụ, đồ thị, các cổng kiểm tra liên kết/neo (link/anchor gates), phép chiếu theo đối tượng người đọc (audience projection), các bộ tuần tự hóa (serializer) và trình tạo Pagefind, sau đó ghi lại kết quả vào `src/data/lumen-pipeline.json`.

Từ thư mục gốc của kho lưu trữ trang web sau khi cài đặt các phụ thuộc cố định:

```bash
pnpm exec xec run check-lumen-example
```

Bước kiểm tra đối chiếu kết quả đã ghi lại với SDK được cài đặt, bao gồm một liên kết cố tình để hỏng và việc loại bỏ ghi chú nội bộ nhóm (team note) của ví dụ khỏi các đầu ra công khai. Lệnh `pnpm build` thông thường đã bao gồm bước kiểm tra này. Dùng `pnpm exec xec run update-lumen-example` để tạo lại fixture phục vụ việc rà soát. Đây là bước kiểm tra minh họa của trang web, không phải một lệnh tích hợp bổ sung của Lumen. Toàn bộ trang tĩnh vẫn cần quy trình build và xác minh trên trình duyệt riêng.

## Xem lại phần triển khai {#review-the-implementation}

Các ranh giới mã nguồn chính gồm `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` và `packages/titan-lumen/src`. Các package manifest xác định những điểm truy cập nào là công khai. Hãy đọc mã triển khai và các bài kiểm thử cho những hành vi mà bạn dựa vào; tên kiểu được export và các báo cáo kiểm toán cũ tự chúng không khẳng định hành vi đó.

## Xem thêm {#see-also}

- [Các trường hợp sử dụng và trách nhiệm triển khai](./use-cases.md)
- [So sánh kỹ thuật](./comparison.md)
- [Minh họa hoạt động thực tế](./showcase.md)
- [Các lệnh biên soạn và xuất bản](./authoring.md)
- [Triển khai của chính trang web này](./this-site.md)
