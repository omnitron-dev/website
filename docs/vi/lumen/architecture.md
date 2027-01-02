---
id: "vi/lumen/architecture"
slug: "/vi/docs/lumen/architecture"
title: "Kiến trúc Lumen"
description: "Theo dõi hành trình của một tài liệu qua quá trình phân tích cú pháp, ánh xạ quyền truy cập, kết xuất tĩnh, tìm kiếm cục bộ và kích hoạt trên trình duyệt."
locale: "vi"
canonicalId: "lumen/architecture"
canonicalSha256: "908e48c4c3f6220b"
---

# Kiến trúc Lumen {#lumen-architecture}

Lumen tách biệt ngữ nghĩa của tài liệu, quá trình xuất bản và hành vi trên trình duyệt. Trình biên dịch tạo ra một cây định kiểu; kho tài liệu (corpus) gán định danh tài liệu và phân giải các tham chiếu; bộ xuất bản tạo ra các sản phẩm đầu ra cho nhóm đối tượng đã chọn. Sau đó, các component React đáng tin cậy sẽ biến những vùng được chọn thành vùng tương tác. Sự tách biệt này cho phép cùng một tài liệu phục vụ trang web, ứng dụng khách Markdown, chỉ mục tìm kiếm hoặc tệp PDF mà không cần xem tệp nguồn như một module ứng dụng.

## Khám phá pipeline {#explore-the-pipeline}

Hãy chọn một giai đoạn trong ví dụ Prism đang hoạt động này. Các bảng điều khiển phân tích cú pháp, phân giải liên kết, xác minh, ánh xạ và xuất bản hiển thị kết quả thu thập được từ các API Lumen đã cài đặt cho một kho tài liệu giả định nhỏ. Giai đoạn **Activate** chứa một lượt cập nhật trạng thái React thực tế. Bản thân việc chọn giai đoạn không xây dựng lại trang web hay khởi động dịch vụ nào.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="vi" />

Giai đoạn **Verify** so sánh một liên kết hợp lệ với một đích đến bị thiếu; **Project** cho thấy lý do tại sao việc loại bỏ nội dung bị hạn chế trước khi xuất bản khác với việc ẩn nó trên trình duyệt. **Render** cho phép bạn kiểm tra HTML, Markdown, các bản ghi tìm kiếm và chỉ mục agent. Bảng điều khiển mã nguồn hiển thị component ví dụ được sử dụng tại đây.

## Theo dõi một tài liệu {#follow-a-document}

| Giai đoạn | Đầu vào | Đầu ra | Chạy trong |
| --- | --- | --- | --- |
| Parse | Markdown/PDX và frontmatter | `LumenDocumentAst`, vị trí và các chẩn đoán | Quá trình build; các API phân tích cú pháp cũng có thể dùng độc lập |
| Assemble | Các tài liệu đã phân tích cú pháp và cấu hình route | `CorpusGraph` với các ID, route, anchor và quan hệ đã khai báo | Quá trình build |
| Verify | Đồ thị, cây tài liệu và các cổng kiểm tra đã chọn | Các kết quả có tên kèm lỗi hoặc cảnh báo | CLI hoặc tích hợp của riêng bạn |
| Project | Kho tài liệu cùng các vai trò đối tượng | Các tài liệu và phân đoạn được phép, kèm metadata dẫn xuất | Trước khi kết xuất công khai, lập chỉ mục và xuất dữ liệu |
| Publish | Tài liệu đã ánh xạ, bố cục đáng tin cậy và registry của island | HTML, các asset đóng gói, tệp Pagefind, bản sao Markdown và dữ liệu xuất cho agent | Quá trình build |
| Activate | HTML đã xuất bản, bộ mô tả island và client registry | Các component tương tác bên dưới `LumenShell` | Trình duyệt của người đọc |

Các giai đoạn mô tả trách nhiệm, không phải lời hứa rằng mọi lệnh đều chạy mọi cổng kiểm tra. [Bảng xác minh](#what-checks-prove) giải thích sự khác biệt đó. Việc kích hoạt trên trình duyệt không phân tích cú pháp lại toàn bộ kho tài liệu nguồn cũng như không khởi động dịch vụ Titan.

## Tài liệu là dữ liệu; component là mã đáng tin cậy {#a-document-is-data-a-component-is-trusted-code}

Điểm vào công khai `@omnitron-dev/lumen-ast` xuất ra `parseDocument`, `parseDocumentSync`, các nút định kiểu và các phép biến đổi. Trình phân tích cú pháp chấp nhận Markdown, các directive được hỗ trợ và các widget PDX dạng literal. Nó không thực thi các lệnh import MDX, các biểu thức JavaScript tùy ý hay các biểu thức xử lý sự kiện từ văn bản tài liệu.

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

Một widget chỉ định tên một component trong registry đáng tin cậy của trang web và truyền dữ liệu có thể tuần tự hóa. Quá trình build cần component đó để tạo bản xem trước ban đầu hữu ích; trình duyệt cần đăng ký tương ứng để gắn hành vi. Việc thiếu đăng ký là một lỗi tích hợp, chứ không phải một component mới được suy luận từ tên của nó.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` là lớp bọc của trang web này quanh `ComponentExample` của Lumen UI (`@omnitron-dev/lumen-ui/blocks`); đây không phải là thẻ Lumen tích hợp sẵn có trong mọi dự án. Mã nguồn và bản xem trước của nó đến từ cùng một module ví dụ. Xem [hướng dẫn viết tài liệu](./authoring.md) để biết chi tiết về việc đăng ký và hiển thị mã nguồn.

## Đồ thị kết nối các tài liệu {#the-graph-connects-documents}

`CorpusGraph` lưu trữ ID tài liệu, đường dẫn nguồn, route đầu ra, anchor tiêu đề, đối tượng toán học và các mối quan hệ. Liên kết có thể được phân giải thông qua đồ thị thay vì chỉ dựa vào tên tệp. Các cạnh phụ thuộc tường minh tham gia vào thứ tự phụ thuộc; các liên kết điều hướng thông thường có thể tạo thành chu trình.

`lumen types --outDir generated` xuất bản các kiểu union gồm ID tài liệu công khai, route và ID đối tượng toán học. Các ứng dụng có thể sử dụng các khai báo này ở những nơi cần kiểm tra định danh tại thời điểm biên dịch. Điều này không tự động định kiểu cho mọi liên kết Markdown hoặc mọi chuỗi tùy ý trong mã ứng dụng.

## Những gì các bước kiểm tra chứng minh {#what-checks-prove}

| Kiểm tra | Bằng chứng được triển khai | Giới hạn |
| --- | --- | --- |
| Phân tích cú pháp và lắp ráp route | Chẩn đoán cú pháp; các ID/route trùng lặp và route không hợp lệ bị từ chối | Một tài liệu hợp lệ vẫn có thể chứa nhận định sai lệch |
| `linksGate` và `anchorsGate` | Các đích đến và fragment nội bộ được phân giải trong kho tài liệu | Các URL bên ngoài và hành vi HTTP khi triển khai cần các kiểm tra riêng biệt |
| `codeDefaultsGate` | Các giá trị mặc định được ghi trong tài liệu đã chọn được đối chiếu với các khai báo TypeScript được hỗ trợ, bao gồm các tệp nguồn được tham chiếu tường minh | Không thể suy luận mọi giá trị mặc định lúc chạy hoặc mọi nhánh cấu hình |
| `undocumentedExportsGate` | Các symbol đã khai báo và các export nguồn được chọn được đối chiếu với bằng chứng tài liệu | Việc nhắc đến một symbol không chứng minh được độ phủ về mặt hành vi |
| `codeExamplesGate` | Các khối mã cấp cao nhất bị rỗng sẽ bị từ chối | Không biên dịch hay thực thi các ví dụ |
| `mathKernelGate` | Tính toàn vẹn phụ thuộc/tham chiếu toán học, kiểm tra chu trình và chẩn đoán bản dịch lỗi thời | Không phải là trình hỗ trợ chứng minh hay trình xác minh định lý |
| Một khối mã `typescript twoslash` | Phân tích dịch vụ ngôn ngữ TypeScript cho khối mã đó với các thư viện chuẩn được đóng gói | Không thực thi ví dụ hay phân giải các phụ thuộc workspace của trang web này |

`lumen check` chạy bộ cổng kiểm tra tích hợp sẵn và các cổng tùy chỉnh đã cấu hình; `--gates` chọn một tập con. `lumen build` thực hiện kiểm tra phân tích cú pháp/route, các kiểm tra liên kết/anchor đã cấu hình và các cổng tùy chỉnh. Nó không ngầm chạy toàn bộ bộ kiểm tra `check`. Hãy cấu hình các liên kết và anchor bị hỏng thành `throw` khi quá trình xuất bản phải dừng lại nếu gặp các lỗi đó.

Kho lưu trữ này bổ sung các kiểm tra về mã nguồn, import, route và trình duyệt để đảm bảo các cam kết của riêng mình. Các script đó là phần tích hợp của trang web, không phải các khả năng được kế thừa tự động bởi một dự án Lumen mới. Một lỗi thất bại cần nêu rõ bằng chứng của nó: lỗi phân tích cú pháp, anchor không phân giải được, import không hợp lệ, điều khiển không thể truy cập hoặc văn bản không chính xác.

## Một phép ánh xạ công khai, nhiều đầu ra {#one-public-projection-several-outputs}

Nhóm đối tượng mặc định là ẩn danh. `projectDocumentAst`, `projectCorpusDocument` và `projectCorpus` áp dụng các quy tắc truy cập trước khi suy xuất các đầu ra công khai. Cây đã ánh xạ cung cấp nội dung cho HTML, văn bản tìm kiếm, bản sao Markdown và dữ liệu xuất cho agent. Dữ liệu điều hướng và bố cục công khai phải sử dụng cùng kho tài liệu đã ánh xạ đó.

Một sản phẩm tĩnh không có kiểm tra danh tính tại thời điểm yêu cầu. Bất kỳ ai nhận được bản build có đặc quyền đều có thể đọc các tệp của nó, bao gồm các shard tìm kiếm và bản xuất Markdown. Hãy giữ các sản phẩm công khai và có đặc quyền trong các ranh giới xuất bản riêng biệt và kiểm tra mọi định dạng đầu ra. Ẩn một mục điều hướng không phải là một chính sách truy cập.

Pagefind tạo một chỉ mục cục bộ trong quá trình build. Trình duyệt truy xuất các module và shard đã xuất bản từ máy chủ lưu trữ của trang web; các truy vấn thông thường không cần đến SaaS tìm kiếm hay endpoint Titan. Nhật ký lưu trữ, các island tùy chỉnh, phân tích dữ liệu và các nhà cung cấp tìm kiếm bổ sung của bạn vẫn là những quyết định về quyền riêng tư riêng biệt. Pagefind lập chỉ mục từng tài liệu theo ngôn ngữ chuẩn của nó (chỉ quay về mặc định đã cấu hình khi bị bỏ qua), phát sinh các chỉ mục tiêu đề theo từng ngôn ngữ (`lumen-titles.<tag>.<hash>.json`), và — khi hỗ trợ ICU tiếng Nhật phát hiện các ranh giới rõ ràng — phát sinh một bảng phân đoạn tiếng Nhật đã xác minh (`lumen-segments.ja.<hash>.json`) được tải theo yêu cầu kèm xác minh mã băm (digest). Cả trình khách tìm kiếm Worker và nội tuyến đều sử dụng mã SHA-256 của `pagefind-entry.json` làm thẻ bộ nhớ đệm metadata, cho phép 15 giây nhàn rỗi / tổng cộng 90 giây cho mỗi lượt truyền tệp, và thực hiện một lần thử lại bỏ qua bộ nhớ đệm khi gặp lỗi mạng tạm thời/408/429/5xx; hãy triển khai toàn bộ thư mục `pagefind/` cùng nhau và xác thực tường minh các chỉ mục ngôn ngữ được phát sinh.

Đối với tài liệu hướng dẫn được lưu trữ tại `/manual/`, hãy trỏ một `LumenSearchDialog` tùy chỉnh tới `/manual/pagefind/pagefind.js`. Lumen 0.4.13 lưu trữ các route tương đối với chỉ mục và để Pagefind phân giải tiền tố triển khai. Các mục `buildSearchIndex` công khai của nó bao gồm đường dẫn trang web đầy đủ và tuân thủ `trailingSlash`. `LumenSearchDialog` cũng chấp nhận `describeResult` (kết hợp với `resolveSearchSelection`) để xác thực các anchor chương đã xuất bản dựa trên manifest và xác định `contentLocale` của chương khả dụng khi thiếu bản dịch, mà không cần thêm các yêu cầu mạng.

## HTML tĩnh và kích hoạt React có chọn lọc {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` xuất ra `LumenShell`, các thành phần cơ bản của runtime island, các component điều hướng và tìm kiếm. Các island chia sẻ ngữ cảnh provider React của shell. Các trigger `load`, `idle`, `visible`, `interaction`, hoặc `on<event>` tùy chỉnh của chúng kiểm soát thời điểm kích hoạt (props đi qua một ranh giới JSON nghiêm ngặt bị giới hạn ở `MAX_ISLAND_PROPS_BYTES` = `256 KiB` và `64` cấp lồng nhau). Runtime giữ nguyên bản xem trước từ máy chủ cho đến khi bản thay thế của nó commit xong; HTML nguồn vẫn khả dụng trong khi mã trì hoãn đang tải. Trong quá trình chuyển giao bản xem trước, `replacePreview` kiểm tra xem đích tiêu điểm thay thế hoặc bất kỳ phần tử cha nào của nó có bị vô hiệu hóa, ẩn, inert hay `aria-hidden="true"` hay không, đồng thời giữ tiêu điểm trên điều khiển xem trước khi bản thay thế bị ẩn khỏi công nghệ hỗ trợ.

Tài liệu hướng dẫn này cung cấp một client cho toàn trang phục vụ phần đầu trang, tìm kiếm và các ví dụ. Đối với các dự án sử dụng bố cục và client mặc định, Lumen tải client trên các trang có tab tài liệu, sơ đồ hoặc widget. Một tài liệu hướng dẫn mà điều khiển duy nhất là nhóm `:::tabs` sẽ nhận được điều hướng bằng bàn phím, và các trang Markdown thuần túy trong cùng bản build không cần script phía client. Mọi bảng điều khiển vẫn đọc được trước khi kích hoạt. Trong quá trình hydrate tab, một bảng điều khiển vốn đã chứa tiêu điểm bàn phím sẽ được ưu tiên hơn fragment URL và lan truyền giá trị của nó tới các nhóm `syncKey` khớp nhau, trong khi `LumenShell` trì hoãn việc thu gọn các bảng điều khiển tab tĩnh cho đến khi mọi thao tác nhấn con trỏ đang diễn ra ở bất kỳ đâu trong tài liệu kết thúc để các liên kết bên dưới nhóm tab không bị dịch chuyển ngay dưới cú nhấp chuột.

Một island không phải là một sandbox bảo mật. Mã component đáng tin cậy của nó có các quyền hạn thông thường của ứng dụng phía client của bạn. Playground QuickJS cô lập là một cơ chế thực thi riêng biệt với ranh giới khác. Đừng sử dụng việc tải trì hoãn của một island như một biện pháp hạn chế truy cập.

Mermaid cũng là một khối lượng công việc riêng biệt trên trình duyệt: engine thực tế của nó chuyển đổi mã nguồn sơ đồ thành SVG sau khi kích hoạt. Khi không có JavaScript, người đọc vẫn giữ được mã nguồn dự phòng. Tô sáng cú pháp, phân tích Twoslash được yêu cầu tường minh và sắp chữ HTML KaTeX có thể diễn ra trong quá trình build. Các tác vụ này có chi phí khác nhau và không nên gộp chung vào một tuyên bố rằng mọi tính năng đều tĩnh.

### Kết xuất một kho tài liệu lớn {#rendering-a-large-corpus}

Từ Lumen 0.4.13, trình kết xuất xử lý mặc định bốn tài liệu cùng lúc. Đặt
`renderConcurrency` trong `lumen.config.ts` để chọn một số nguyên dương
khác. Thời hạn 30 giây của một trang bắt đầu khi quá trình kết xuất của trang đó bắt đầu. Nếu một trang
thất bại, Lumen sẽ hủy các lượt kết xuất đang hoạt động và giữ lại thế hệ đã xuất bản
trước đó. Các route và mục manifest tuân theo thứ tự kho tài liệu ngay cả khi một trang sau
hoàn thành trước. Trình kết xuất nhường luồng giữa các trang để các bản xem trước React bị tạm ngưng
có thể hoàn tất việc tải trong quá trình build song song. Đối với các bản build tĩnh sử dụng một
định danh Prism bất biến duy nhất, `externalSsrStyles: true`, `cacheSsrThemes: true`
(được hỗ trợ bởi `createPrismSsrThemeScope()` từ `@omnitron-dev/prism/core`),
`singleClientStylesheet: true` và `compactCodeLines: true` sẽ khử trùng lặp
CSS chung và các lớp bọc dòng trên các trang. Khi `externalSsrStyles: true` được kích hoạt,
bản build client giữ phần khởi tạo chuyển giao kiểu SSR và các import tĩnh của nó
cùng nhau trong chunk ban đầu (`$initial`) để các kiểu được kết xuất từ máy chủ được
áp dụng trước khi các bộ nhớ đệm client dùng chung khởi tạo, trong khi các ví dụ tương tác tải lười
tiếp tục được tách theo yêu cầu. Các bên sử dụng theo lập trình bọc quá trình tải kho tài liệu,
kiểm tra và kết xuất trong `withLumenProject(root, async ({ config, build }) => { ... })`.
[Trình kết xuất tĩnh](https://github.com/omnitron-dev/omni/blob/v0.4.47/packages/lumen/src/ssg/ssg-engine.ts)

## Định dạng và các entry point runtime {#formats-and-runtime-entry-points}

| Nhu cầu | Entry point công khai hoặc lệnh | Ranh giới tích hợp |
| --- | --- | --- |
| Phân tích cú pháp hoặc chuyển đổi tài liệu | `@omnitron-dev/lumen-ast` | Cây định kiểu và các phép chuyển đổi đầu ra |
| Tô sáng cú pháp hoặc sơ đồ trên trình duyệt | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Nạp đúng tính năng trình duyệt cụ thể; tránh import rộng hướng phía server |
| Dự án tĩnh | `@omnitron-dev/lumen`, `lumen check/build/serve` | Cấu hình build, kho tài liệu, bố cục và triển khai |
| Giao diện dùng chung và các island | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Đăng ký tường minh các thành phần và hành vi phía client |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Typst worker ngoại tuyến chỉ chạy trên Node; các phần trang giấy và phông chữ được chọn |
| Truy cập của agent cục bộ | `lumen mcp --stdio` | Phép chiếu kho tài liệu cục bộ ẩn danh; giao ước MCP chỉ chạy trên Node |
| Tài liệu trực tiếp có xác thực | `@omnitron-dev/titan-lumen` | Ứng dụng chủ, danh tính Netron được cấp quyền, lưu trữ bền vững và các chính sách |

Tính năng xuất PDF sử dụng trình biên dịch Typst thực thụ với các phông chữ đóng gói sẵn và mã nguồn trong bộ nhớ. Nó không tra cứu package registry hay phông chữ của máy chủ. Các biểu thức toán học không được hỗ trợ hoặc glyph bị thiếu sẽ gây lỗi; sơ đồ vẫn giữ nguyên mã nguồn trong đầu ra này. Đây là bản xuất tài liệu, không phải ảnh chụp màn hình bố cục React của trang web.

Titan-Lumen công khai `LumenService`, module factory của nó, bộ lọc quyền truy cập, chỉnh sửa trực tiếp nhận biết phiên bản sửa đổi và `LumenMcpAdapter` (xem [hướng dẫn mô-đun Titan-Lumen](../titan/modules/lumen.mdx)). Các vai trò được lấy từ lời gọi Netron đã được chấp nhận. Bộ điều hợp HTTP MCP ủy quyền xử lý thông qua handler Netron hiện có của ứng dụng chủ; nó không thiết lập thêm một ngăn xếp xác thực hay listener nào khác. Tìm kiếm tệp cục bộ tách biệt với tìm kiếm Pagefind tĩnh. Một cơ sở tri thức tùy chọn được cấu hình sẽ bổ sung thêm một phần phụ thuộc truy xuất. Cơ chế tìm kiếm phía server hiện tại có nhận tùy chọn `locale` nhưng không áp dụng tùy chọn này cho cả hai nguồn; không sử dụng tùy chọn đó như một bộ lọc ngôn ngữ bắt buộc. Để khắc phục điều này, cần có một giao ước lọc dùng chung được áp dụng trước khi giới hạn số lượng kết quả, bao gồm cả phần truy xuất cơ sở tri thức.

## Tái lập quy trình hướng dẫn {#reproduce-the-walkthrough}

Trong kho mã nguồn trang web này, tác vụ Xec tại `.xec/tasks/lumen-example.js` xây dựng một kho tài liệu tạm thời gồm hai tài liệu bằng các điểm xuất công khai của gói. Nó chạy trình phân tích cú pháp thực thụ, đồ thị, các cổng kiểm tra liên kết/neo, phép chiếu đối tượng người đọc, các trình tuần tự hóa và trình tạo Pagefind, sau đó ghi lại kết quả vào `src/data/lumen-pipeline.json`.

Từ thư mục gốc của kho mã nguồn trang web sau khi cài đặt các gói phụ thuộc cố định:

```bash
pnpm exec xec run check-lumen-example
```

Bước kiểm tra này đối chiếu kết quả đã ghi lại với SDK đang cài đặt, bao gồm cả một liên kết bị hỏng có chủ đích và việc loại bỏ ghi chú nội bộ nhóm của ví dụ khỏi các đầu ra công khai. Lệnh `pnpm build` thông thường đã bao gồm bước kiểm tra này. Hãy dùng `pnpm exec xec run update-lumen-example` để tạo lại dữ liệu mẫu phục vụ việc rà soát. Đây là một bước kiểm tra minh họa của trang web, không phải một lệnh tích hợp bổ sung của Lumen. Toàn bộ trang web tĩnh vẫn cần quy trình build và xác minh trên trình duyệt riêng.

## Xem xét phần triển khai {#review-the-implementation}

Các ranh giới mã nguồn chính gồm `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` và `packages/titan-lumen/src`. Tệp manifest của từng gói xác định những entry point nào được công khai. Hãy đọc phần triển khai và các bài kiểm thử để nắm rõ hành vi bạn phụ thuộc vào; bản thân tên kiểu được xuất và các báo cáo kiểm toán cũ không tự khẳng định hành vi đó.

## Xem thêm {#see-also}

- [Các trường hợp sử dụng và trách nhiệm triển khai](./use-cases.md)
- [So sánh kỹ thuật](./comparison.md)
- [Trang trưng bày hoạt động thực tế](./showcase.md)
- [Lệnh biên soạn và xuất tài liệu](./authoring.md)
- [Cách triển khai của trang web này](./this-site.md)
