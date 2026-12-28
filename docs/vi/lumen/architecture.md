---
id: "vi/lumen/architecture"
slug: "/vi/docs/lumen/architecture"
title: "Kiến trúc Lumen"
description: "Theo dõi một tài liệu qua các bước phân tích cú pháp, phép chiếu quyền truy cập, kết xuất tĩnh, tìm kiếm cục bộ và kích hoạt trên trình duyệt."
locale: "vi"
canonicalId: "lumen/architecture"
canonicalSha256: "e282d011c24b0fc5"
---

# Kiến trúc Lumen {#lumen-architecture}

Lumen tách biệt ngữ nghĩa tài liệu, việc xuất bản và hành vi trên trình duyệt. Trình biên dịch tạo ra một cây có kiểu; corpus gán danh tính tài liệu và phân giải các tham chiếu; trình xuất bản tạo ra các artifact cho đối tượng người đọc được chọn. Các React component đáng tin cậy sau đó giúp các vùng được chọn có khả năng tương tác. Sự tách biệt này cho phép cùng một tài liệu cung cấp nội dung cho một trang web, một trình đọc Markdown, một chỉ mục tìm kiếm hoặc một tệp PDF mà không cần xem tệp nguồn như một module ứng dụng.

## Khám phá pipeline {#explore-the-pipeline}

Hãy chọn một giai đoạn trong ví dụ Prism đang hoạt động này. Các bảng phân tích cú pháp, phân giải liên kết, xác minh, phép chiếu và xuất bản hiển thị kết quả được ghi lại từ các API Lumen đã cài đặt cho một corpus giả định nhỏ. Giai đoạn **Activate** chứa một bản cập nhật trạng thái React thực sự. Bản thân việc chọn giai đoạn không xây dựng lại trang web hay khởi động một dịch vụ.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="vi" />

Giai đoạn **Verify** so sánh một liên kết hợp lệ với một đích bị thiếu; **Project** cho thấy lý do tại sao việc loại bỏ nội dung bị hạn chế trước khi xuất bản lại khác với việc ẩn nó trên trình duyệt. **Render** cho phép bạn kiểm tra HTML, Markdown, các bản ghi tìm kiếm và chỉ mục agent. Bảng mã nguồn hiển thị component ví dụ được sử dụng tại đây.

## Theo dõi một tài liệu {#follow-a-document}

| Giai đoạn | Đầu vào | Đầu ra | Chạy trong |
| --- | --- | --- | --- |
| Parse | Markdown/PDX và frontmatter | `LumenDocumentAst`, vị trí và thông tin chẩn đoán | Tiến trình build; các API phân tích cú pháp cũng có thể được sử dụng độc lập |
| Assemble | Các tài liệu đã phân tích và cấu hình route | `CorpusGraph` với các ID, route, anchor và mối quan hệ đã khai báo | Tiến trình build |
| Verify | Đồ thị, cây tài liệu và các gate được chọn | Các kết quả có tên kèm lỗi hoặc cảnh báo | CLI hoặc tích hợp riêng của bạn |
| Project | Corpus cùng với các vai trò người đọc | Các tài liệu và phần được phép, kèm siêu dữ liệu dẫn xuất | Trước khi kết xuất công khai, lập chỉ mục và xuất dữ liệu |
| Publish | Các tài liệu đã chiếu, bố cục tin cậy và registry của island | HTML, tài nguyên đã đóng gói, các tệp Pagefind, bản sao Markdown và dữ liệu xuất cho agent | Tiến trình build |
| Activate | HTML đã xuất bản, bộ mô tả island và registry phía client | Các component tương tác bên dưới `LumenShell` | Trình duyệt của người đọc |

Các giai đoạn mô tả trách nhiệm, không phải lời cam kết rằng mọi lệnh đều chạy mọi gate. [Bảng xác minh](#what-checks-prove) giải thích sự khác biệt đó. Việc kích hoạt trên trình duyệt không phân tích lại toàn bộ corpus nguồn và cũng không khởi động một dịch vụ Titan.

## Tài liệu là dữ liệu; component là mã tin cậy {#a-document-is-data-a-component-is-trusted-code}

Điểm truy cập công khai `@omnitron-dev/lumen-ast` xuất ra `parseDocument`, `parseDocumentSync`, các nút có kiểu và các phép biến đổi. Trình phân tích cú pháp chấp nhận Markdown, các directive được hỗ trợ và các widget PDX dạng literal. Nó không thực thi các lệnh import MDX, biểu thức JavaScript tùy ý hoặc biểu thức xử lý sự kiện từ văn bản tài liệu.

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

Một widget chỉ định tên một component trong registry tin cậy của trang web và truyền dữ liệu có thể tuần tự hóa. Quá trình build cần component đó để tạo ra bản xem trước ban đầu hữu ích; trình duyệt cần phần đăng ký tương ứng để gắn hành vi. Việc thiếu đăng ký là một lỗi tích hợp, chứ không phải một component mới được suy luận từ tên của nó.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` là lớp bọc của trang web này quanh `ComponentExample` của Prism; đây không phải là một thẻ Lumen tích hợp sẵn có trong mọi dự án. Mã nguồn và bản xem trước của nó đến từ cùng một module ví dụ. Xem [biên soạn nội dung](./authoring.md) để biết chi tiết về đăng ký và hiển thị mã nguồn.

## Đồ thị kết nối các tài liệu {#the-graph-connects-documents}

`CorpusGraph` lưu trữ ID tài liệu, đường dẫn nguồn, route đầu ra, anchor tiêu đề, đối tượng toán học và các mối quan hệ. Các liên kết có thể được phân giải thông qua đồ thị thay vì chỉ dựa vào tên tệp. Các cạnh phụ thuộc tường minh tham gia vào thứ tự phụ thuộc; các liên kết điều hướng thông thường có thể tạo thành chu trình.

`lumen types --outDir generated` xuất ra các kiểu union của ID tài liệu công khai, route và ID đối tượng toán học. Các ứng dụng có thể sử dụng những khai báo này ở những nơi cần kiểm tra định danh tại thời điểm biên dịch. Điều này không tự động gán kiểu cho mọi liên kết Markdown hay mọi chuỗi tùy ý trong mã ứng dụng.

## Những gì các bước kiểm tra chứng minh {#what-checks-prove}

| Kiểm tra | Bằng chứng đã triển khai | Giới hạn |
| --- | --- | --- |
| Phân tích cú pháp và lắp ráp route | Chẩn đoán cú pháp; các ID/route trùng lặp và route không hợp lệ bị từ chối | Một tài liệu hợp lệ vẫn có thể chứa nhận định sai |
| `linksGate` và `anchorsGate` | Các đích nội bộ và fragment được phân giải trong corpus | Các URL bên ngoài và hành vi HTTP sau khi triển khai cần các bước kiểm tra riêng |
| `codeDefaultsGate` | Các giá trị mặc định được ghi trong tài liệu đã chọn được so sánh với các khai báo TypeScript được hỗ trợ, bao gồm các tệp nguồn được tham chiếu tường minh | Không thể suy luận mọi giá trị mặc định khi chạy hoặc mọi nhánh cấu hình |
| `undocumentedExportsGate` | Các symbol đã khai báo và các export nguồn được chọn được đối chiếu với bằng chứng trong tài liệu | Việc nhắc đến một symbol không chứng minh được mức độ bao phủ hành vi |
| `codeExamplesGate` | Các khối mã cấp cao nhất bị rỗng sẽ bị từ chối | Không biên dịch hay thực thi các ví dụ |
| `mathKernelGate` | Tính toàn vẹn phụ thuộc/tham chiếu toán học, kiểm tra chu trình và chẩn đoán bản dịch lỗi thời | Không phải là trợ lý chứng minh hay trình xác minh định lý |
| Khối mã `typescript twoslash` | Phân tích bằng language-service của TypeScript đối với khối mã đó cùng các thư viện chuẩn được đóng gói | Không thực thi ví dụ hoặc phân giải các phụ thuộc workspace của trang web này |

`lumen check` chạy bộ gate tích hợp sẵn và các gate tùy chỉnh đã cấu hình; `--gates` chọn một tập con. `lumen build` thực hiện kiểm tra phân tích cú pháp/route, kiểm tra liên kết/anchor đã cấu hình và các gate tùy chỉnh. Nó không ngầm chạy toàn bộ bộ kiểm tra `check`. Hãy cấu hình các liên kết và anchor bị hỏng thành `throw` khi quá trình xuất bản phải dừng lại nếu gặp các lỗi đó.

Kho lưu trữ này bổ sung các bước kiểm tra mã nguồn, import, route và trình duyệt để bao phủ những cam kết riêng của nó. Các script đó là phần tích hợp của trang web, không phải các khả năng được kế thừa tự động bởi một dự án Lumen mới. Một lỗi thất bại nên chỉ rõ bằng chứng của nó: lỗi phân tích cú pháp, anchor chưa phân giải được, import không hợp lệ, phần tử điều khiển không thể truy cập hoặc câu văn không chính xác.

## Một phép chiếu công khai, nhiều đầu ra {#one-public-projection-several-outputs}

Đối tượng người đọc mặc định là ẩn danh. `projectDocumentAst`, `projectCorpusDocument` và `projectCorpus` áp dụng các quy tắc truy cập trước khi tạo ra các đầu ra công khai. Cây đã chiếu cung cấp nội dung cho HTML, văn bản tìm kiếm, bản sao Markdown và dữ liệu xuất cho agent. Điều hướng công khai và dữ liệu bố cục phải sử dụng cùng một corpus đã chiếu.

Một artifact tĩnh không có bước kiểm tra danh tính tại thời điểm yêu cầu. Bất kỳ ai nhận được bản build có đặc quyền đều có thể đọc các tệp của nó, bao gồm các shard tìm kiếm và dữ liệu xuất Markdown. Hãy giữ các artifact công khai và có đặc quyền trong các ranh giới xuất bản riêng biệt và kiểm tra tất cả các định dạng đầu ra. Việc ẩn một mục điều hướng không phải là một chính sách truy cập.

Pagefind tạo một chỉ mục cục bộ trong quá trình build. Trình duyệt tải các module và shard đã xuất bản từ máy chủ của trang web; các truy vấn thông thường không yêu cầu dịch vụ tìm kiếm SaaS hoặc endpoint Titan. Nhật ký lưu trữ, các island tùy chỉnh, phân tích dữ liệu và các nhà cung cấp tìm kiếm bổ sung của bạn vẫn là những quyết định quyền riêng tư tách biệt. Pagefind lập chỉ mục mỗi tài liệu theo locale chuẩn của nó (chỉ quay về giá trị mặc định đã cấu hình khi bị bỏ qua), phát sinh các chỉ mục tiêu đề theo từng locale (`lumen-titles.<tag>.<hash>.json`), và — khi bộ hỗ trợ ICU tiếng Nhật phát hiện các ranh giới rõ ràng — phát sinh một bảng phân đoạn tiếng Nhật đã được xác minh (`lumen-segments.ja.<hash>.json`) được tải theo yêu cầu kèm xác minh mã băm digest. Cả trình khách tìm kiếm Worker và nội tuyến đều sử dụng SHA-256 của `pagefind-entry.json` làm thẻ bộ nhớ đệm siêu dữ liệu, cho phép 15 giây chờ / tổng cộng 90 giây cho mỗi lần truyền tệp, và thực hiện một lần thử lại bỏ qua bộ nhớ đệm khi gặp lỗi mạng tạm thời/408/429/5xx; hãy triển khai toàn bộ thư mục `pagefind/` cùng nhau và xác thực tường minh các chỉ mục ngôn ngữ được phát sinh.

Đối với tài liệu hướng dẫn được lưu trữ tại `/manual/`, hãy trỏ `LumenSearchDialog` tùy chỉnh tới `/manual/pagefind/pagefind.js`. Lumen 0.4.13 lưu các route tương đối so với chỉ mục và để Pagefind phân giải tiền tố triển khai. Các mục `buildSearchIndex` công khai của nó bao gồm đường dẫn đầy đủ của trang web và tuân thủ `trailingSlash`.

## HTML tĩnh và kích hoạt React có chọn lọc {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` xuất ra `LumenShell`, các thành phần cơ bản cho runtime của island, các component điều hướng và tìm kiếm. Các island dùng chung React provider context của shell. Các trigger `load`, `idle`, `visible`, `interaction` hoặc `on<event>` tùy chỉnh của chúng kiểm soát thời điểm kích hoạt (các prop đi qua một ranh giới JSON nghiêm ngặt bị giới hạn ở `MAX_ISLAND_PROPS_BYTES` = `256 KiB` và `64` cấp lồng nhau). Runtime bảo toàn bản xem trước từ máy chủ cho đến khi bản thay thế được commit; HTML nguồn vẫn khả dụng trong khi mã trì hoãn đang tải.

Tài liệu hướng dẫn này cung cấp một client toàn trang cho phần đầu trang, tìm kiếm và các ví dụ. Đối với các dự án sử dụng bố cục và client mặc định, Lumen tải client trên các trang chứa tab tài liệu, sơ đồ hoặc widget. Một tài liệu hướng dẫn chỉ có điều khiển là một nhóm `:::tabs` vẫn có điều hướng bằng bàn phím, và các trang Markdown thuần túy trong cùng bản build không cần script phía client. Tất cả các bảng đều có thể đọc được trước khi kích hoạt. Trong quá trình hydrate tab, một bảng đang giữ tiêu điểm bàn phím được ưu tiên hơn URL fragment và lan truyền giá trị của nó tới các nhóm `syncKey` khớp, trong khi `LumenShell` hoãn việc thu gọn các bảng tab tĩnh cho đến khi mọi thao tác nhấn con trỏ đang diễn ra ở bất kỳ đâu trong tài liệu kết thúc để các liên kết bên dưới một nhóm tab không bị dịch chuyển ngay dưới cú nhấp chuột.

Một island không phải là một sandbox bảo mật. Mã component tin cậy của nó có các khả năng thông thường như ứng dụng phía client của bạn. Môi trường thử nghiệm QuickJS cô lập là một cơ chế thực thi riêng biệt với ranh giới khác. Không sử dụng việc tải trễ của island làm biện pháp hạn chế truy cập.

Mermaid cũng là một tác vụ riêng biệt trên trình duyệt: engine thực sự của nó chuyển đổi mã nguồn sơ đồ thành SVG sau khi kích hoạt. Khi không có JavaScript, người đọc vẫn giữ lại mã nguồn dự phòng. Tô sáng cú pháp, phân tích Twoslash được yêu cầu tường minh và sắp chữ HTML bằng KaTeX có thể diễn ra trong quá trình build. Các thao tác này có chi phí khác nhau và không nên gộp chung thành một khẳng định rằng mọi tính năng đều là tĩnh.

### Kết xuất một corpus lớn {#rendering-a-large-corpus}

Từ Lumen 0.4.13, trình kết xuất mặc định xử lý bốn tài liệu cùng lúc. Đặt `renderConcurrency` trong `lumen.config.ts` để chọn một số nguyên dương khác. Thời hạn 30 giây của một trang bắt đầu khi quá trình kết xuất trang đó bắt đầu. Nếu một trang gặp lỗi, Lumen sẽ hủy các tiến trình kết xuất đang hoạt động và giữ lại thế hệ đã xuất bản trước đó. Các route và mục manifest tuân theo thứ tự corpus ngay cả khi một trang phía sau hoàn thành trước. Trình kết xuất nhường luồng giữa các trang để các bản xem trước React đang tạm dừng có thể tải xong trong quá trình build song song. Đối với các bản build tĩnh sử dụng một danh tính Prism bất biến duy nhất, `externalSsrStyles: true`, `cacheSsrThemes: true` (được hỗ trợ bởi `createPrismSsrThemeScope()` từ `@omnitron-dev/prism/core`), `singleClientStylesheet: true` và `compactCodeLines: true` giúp loại bỏ trùng lặp CSS chung và các lớp bọc dòng trên khắp các trang. Người dùng lập trình qua API bọc việc tải corpus, kiểm tra và kết xuất trong `withLumenProject(root, async ({ config, build }) => { ... })`. [Trình kết xuất tĩnh](https://github.com/omnitron-dev/omni/blob/v0.4.41/packages/lumen/src/ssg/ssg-engine.ts)

## Định dạng và các điểm đầu vào runtime {#formats-and-runtime-entry-points}

| Nhu cầu | Điểm đầu vào công khai hoặc lệnh | Ranh giới tích hợp |
| --- | --- | --- |
| Phân tích cú pháp hoặc chuyển đổi tài liệu | `@omnitron-dev/lumen-ast` | Cây định kiểu và các phép chuyển đổi đầu ra |
| Tô sáng cú pháp hoặc sơ đồ trên trình duyệt | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Tải tính năng trình duyệt cụ thể; tránh import tổng quát hướng máy chủ |
| Dự án tĩnh | `@omnitron-dev/lumen`, `lumen check/build/serve` | Cấu hình build, kho ngữ liệu, bố cục và triển khai |
| Giao diện dùng chung và các island | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Đăng ký các thành phần và hành vi phía client một cách tường minh |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Worker Typst ngoại tuyến chỉ dành cho Node; các phần khổ giấy và phông chữ được chọn |
| Truy cập agent cục bộ | `lumen mcp --stdio` | Chiếu kho ngữ liệu cục bộ ẩn danh; hợp đồng MCP chỉ dành cho Node |
| Tài liệu trực tiếp có xác thực | `@omnitron-dev/titan-lumen` | Ứng dụng máy chủ, danh tính Netron được chấp nhận, lưu trữ bền vững và các chính sách |

Xuất PDF sử dụng trình biên dịch Typst thực thụ với các phông chữ được đóng gói sẵn và mã nguồn trong bộ nhớ. Nó không tra cứu package registry hay phông chữ trên máy chủ. Các biểu thức toán học không được hỗ trợ hoặc thiếu glyph sẽ thất bại; sơ đồ giữ nguyên mã nguồn trong đầu ra này. Đây là bản xuất tài liệu, không phải ảnh chụp màn hình bố cục React của trang web.

Titan-Lumen cung cấp `LumenService`, module factory của nó, lọc quyền truy cập, chỉnh sửa trực tiếp nhận biết phiên bản và `LumenMcpAdapter` (xem [hướng dẫn module Titan-Lumen](../titan/modules/lumen.mdx)). Các vai trò đến từ lời gọi Netron được chấp nhận. Bộ điều hợp HTTP MCP ủy quyền thông qua trình xử lý Netron hiện có của máy chủ; nó không thiết lập một ngăn xếp xác thực hoặc trình lắng nghe nào khác. Tìm kiếm tệp cục bộ tách biệt với tìm kiếm Pagefind tĩnh. Một cơ sở tri thức tùy chọn được cấu hình sẽ bổ sung thêm một phụ thuộc truy xuất. Tìm kiếm phía máy chủ hiện tại chấp nhận tùy chọn `locale` nhưng không áp dụng cho cả hai nguồn; không sử dụng tùy chọn đó như một bộ lọc ngôn ngữ bắt buộc. Việc khắc phục điều này đòi hỏi một hợp đồng lọc dùng chung được áp dụng trước các giới hạn kết quả, bao gồm cả truy xuất cơ sở tri thức.

## Tái hiện quy trình hướng dẫn {#reproduce-the-walkthrough}

Trong kho lưu trữ trang web này, tác vụ Xec tại `.xec/tasks/lumen-example.js` xây dựng một kho ngữ liệu tạm thời gồm hai tài liệu bằng các điểm xuất gói công khai. Nó chạy trình phân tích cú pháp, đồ thị, các cổng kiểm tra liên kết/neo, phép chiếu đối tượng người đọc, trình tuần tự hóa và trình tạo Pagefind thực thụ, sau đó ghi lại kết quả vào `src/data/lumen-pipeline.json`.

Từ thư mục gốc của kho lưu trữ trang web sau khi cài đặt các phụ thuộc cố định:

```bash
pnpm exec xec run check-lumen-example
```

Quá trình kiểm tra so sánh kết quả thu được với SDK đã cài đặt, bao gồm một liên kết cố ý bị hỏng và việc lược bỏ ghi chú nhóm của ví dụ khỏi các đầu ra công khai. Lệnh `pnpm build` thông thường đã bao gồm bước kiểm tra này. Sử dụng `pnpm exec xec run update-lumen-example` để tạo lại dữ liệu mẫu phục vụ việc rà soát. Đây là một bước kiểm tra minh họa cho trang web, không phải lệnh Lumen tích hợp sẵn bổ sung. Trang web tĩnh hoàn chỉnh vẫn cần quy trình build và xác minh trên trình duyệt riêng.

## Rà soát mã nguồn triển khai {#review-the-implementation}

Các ranh giới mã nguồn chính là `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` và `packages/titan-lumen/src`. Tệp kê khai gói xác định những điểm đầu vào nào là công khai. Hãy đọc mã triển khai và các bài kiểm thử cho hành vi bạn phụ thuộc vào; tên kiểu được xuất và các báo cáo kiểm toán lịch sử tự chúng không xác lập hành vi đó.

## Xem thêm {#see-also}

- [Các trường hợp sử dụng và trách nhiệm triển khai](./use-cases.md)
- [So sánh kỹ thuật](./comparison.md)
- [Bản trình diễn hoạt động](./showcase.md)
- [Các lệnh biên soạn và xuất bản](./authoring.md)
- [Triển khai của trang web này](./this-site.md)
