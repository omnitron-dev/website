---
id: "vi/lumen/architecture"
slug: "/vi/docs/lumen/architecture"
title: "Kiến trúc Lumen"
description: "Theo dõi hành trình của một tài liệu qua các giai đoạn phân tích cú pháp, chiếu quyền truy cập, kết xuất tĩnh, tìm kiếm cục bộ và kích hoạt trên trình duyệt."
locale: "vi"
canonicalId: "lumen/architecture"
canonicalSha256: "ae98326d8e231679"
---

# Kiến trúc Lumen {#lumen-architecture}

Lumen tách biệt ý nghĩa tài liệu, quá trình xuất bản và hành vi trên trình duyệt. Trình biên dịch tạo ra một cây cú pháp định kiểu; corpus gán danh tính tài liệu và phân giải các tham chiếu; bộ xuất bản tạo ra các artifact cho đối tượng độc giả được chọn. Sau đó, các React component đáng tin cậy giúp các vùng được chọn có khả năng tương tác. Sự tách biệt này cho phép cùng một tài liệu phục vụ trang web, trình khách Markdown, chỉ mục tìm kiếm hoặc tệp PDF mà không cần coi mã nguồn tài liệu là một module ứng dụng.

## Khám phá pipeline {#explore-the-pipeline}

Hãy chọn một giai đoạn trong ví dụ Prism đang hoạt động này. Các bảng phân tích cú pháp, phân giải liên kết, xác minh, phép chiếu và xuất bản hiển thị kết quả thu được từ các API Lumen đã cài đặt cho một corpus giả định nhỏ. Giai đoạn **Activate** chứa một cập nhật state React thực tế. Bản thân việc chọn giai đoạn không xây dựng lại trang web hay khởi chạy dịch vụ nào.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="vi" />

Giai đoạn **Verify** so sánh một liên kết hợp lệ với một đích bị thiếu; **Project** cho thấy lý do việc loại bỏ nội dung bị hạn chế trước khi xuất bản khác với việc ẩn nó trên trình duyệt. **Render** cho phép bạn kiểm tra HTML, Markdown, các bản ghi tìm kiếm và chỉ mục agent. Bảng mã nguồn hiển thị component ví dụ được dùng tại đây.

## Theo dõi một tài liệu {#follow-a-document}

| Giai đoạn | Đầu vào | Đầu ra | Chạy trong |
| --- | --- | --- | --- |
| Parse | Markdown/PDX và frontmatter | `LumenDocumentAst`, vị trí và chẩn đoán lỗi | Quá trình build; các API phân tích cú pháp cũng có thể dùng độc lập |
| Assemble | Các tài liệu đã phân tích và cấu hình route | `CorpusGraph` với các ID, route, anchor và mối quan hệ đã khai báo | Quá trình build |
| Verify | Đồ thị, cây tài liệu và các gate được chọn | Kết quả có tên kèm lỗi hoặc cảnh báo | CLI hoặc tích hợp riêng của bạn |
| Project | Corpus cùng các vai trò đối tượng độc giả | Các tài liệu và phần được phép truy cập, kèm metadata suy xuất | Trước khi kết xuất công khai, lập chỉ mục và xuất dữ liệu |
| Publish | Tài liệu đã chiếu, layout đáng tin cậy và registry của island | HTML, tài nguyên đã đóng gói, tệp Pagefind, bản sao Markdown và dữ liệu xuất cho agent | Quá trình build |
| Activate | HTML đã xuất bản, bộ mô tả island và registry phía client | Các component tương tác bên dưới `LumenShell` | Trình duyệt của người đọc |

Các giai đoạn mô tả trách nhiệm, không phải cam kết rằng mọi lệnh đều chạy tất cả các gate. [Bảng xác minh](#what-checks-prove) giải thích sự khác biệt đó. Việc kích hoạt trên trình duyệt không phân tích lại toàn bộ corpus nguồn và cũng không khởi chạy dịch vụ Titan nào.

## Tài liệu là dữ liệu; component là mã nguồn đáng tin cậy {#a-document-is-data-a-component-is-trusted-code}

Điểm nhập công khai `@omnitron-dev/lumen-ast` xuất ra `parseDocument`, `parseDocumentSync`, các nút định kiểu và các phép biến đổi. Trình phân tích cú pháp chấp nhận Markdown, các directive được hỗ trợ và các widget PDX dạng literal. Nó không thực thi các lệnh import MDX, biểu thức JavaScript tùy ý hay biểu thức xử lý sự kiện từ văn bản tài liệu.

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

Một widget đặt tên cho một component trong registry đáng tin cậy của trang web và truyền vào dữ liệu có thể tuần tự hóa. Quá trình build cần component đó để tạo bản xem trước ban đầu hữu ích; trình duyệt cần đăng ký tương ứng để gắn hành vi. Việc thiếu đăng ký là một lỗi tích hợp, chứ không phải một component mới được suy ra từ tên của nó.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` là lớp bọc của trang web này quanh `ComponentExample` của Lumen UI (`@omnitron-dev/lumen-ui/blocks`); nó không phải là một thẻ Lumen tích hợp sẵn trong mọi dự án. Mã nguồn và bản xem trước của nó đến từ cùng một module ví dụ. Xem [biên soạn nội dung](./authoring.md) để biết chi tiết về đăng ký và hiển thị mã nguồn.

## Đồ thị kết nối các tài liệu {#the-graph-connects-documents}

`CorpusGraph` lưu trữ ID tài liệu, đường dẫn nguồn, route đầu ra, anchor tiêu đề, đối tượng toán học và các mối quan hệ. Các liên kết có thể được phân giải thông qua đồ thị thay vì chỉ dựa vào tên tệp. Các cạnh phụ thuộc tường minh tham gia vào việc sắp xếp thứ tự phụ thuộc; các liên kết điều hướng thông thường có thể tạo thành chu trình.

`lumen types --outDir generated` xuất bản các kiểu union gồm ID tài liệu công khai, route và ID đối tượng toán học. Các ứng dụng có thể sử dụng những khai báo này ở nơi cần kiểm tra định danh tại thời điểm biên dịch. Điều này không tự động định kiểu cho mọi liên kết Markdown hoặc mọi chuỗi tùy ý trong mã ứng dụng.

## Những gì các bước kiểm tra chứng minh {#what-checks-prove}

| Bước kiểm tra | Bằng chứng đã triển khai | Giới hạn |
| --- | --- | --- |
| Phân tích cú pháp và lắp ghép route | Chẩn đoán lỗi cú pháp; các ID/route trùng lặp và route không hợp lệ bị từ chối | Một tài liệu hợp lệ vẫn có thể chứa nhận định sai |
| `linksGate` và `anchorsGate` | Đích nội bộ và fragment được phân giải trong corpus | URL bên ngoài và hành vi HTTP khi triển khai cần các kiểm tra riêng |
| `codeDefaultsGate` | Các giá trị mặc định được chọn trong tài liệu được so sánh với các khai báo TypeScript được hỗ trợ, bao gồm các tệp nguồn được tham chiếu tường minh | Không thể suy luận mọi giá trị mặc định lúc chạy hoặc mọi nhánh cấu hình |
| `undocumentedExportsGate` | Các symbol đã khai báo và các export nguồn được chọn được đối chiếu với bằng chứng tài liệu | Việc nhắc đến một symbol không chứng minh được độ bao phủ về hành vi |
| `codeExamplesGate` | Các khối mã cấp cao nhất bị rỗng sẽ bị từ chối | Không biên dịch hoặc thực thi các ví dụ |
| `mathKernelGate` | Tính toàn vẹn của phụ thuộc/tham chiếu toán học, kiểm tra chu trình và chẩn đoán bản dịch lỗi thời | Không phải là trợ lý chứng minh hay trình xác minh định lý |
| Khối mã `typescript twoslash` | Phân tích dịch vụ ngôn ngữ TypeScript cho khối mã đó cùng các thư viện chuẩn đi kèm | Không thực thi ví dụ hoặc phân giải các phụ thuộc workspace của trang web này |

`lumen check` chạy tập hợp gate tích hợp sẵn và các gate tùy chỉnh đã cấu hình; `--gates` chọn một tập con. `lumen build` thực hiện kiểm tra phân tích cú pháp/route, kiểm tra liên kết/anchor đã cấu hình và các gate tùy chỉnh. Lệnh này không ngầm chạy toàn bộ bộ kiểm tra `check`. Hãy cấu hình các liên kết và anchor bị hỏng thành `throw` khi quá trình xuất bản phải dừng lại nếu gặp các lỗi đó.

Kho lưu trữ này bổ sung các bước kiểm tra mã nguồn, import, route và trình duyệt để đảm bảo các cam kết của chính nó. Những script đó thuộc phần tích hợp của trang web, không phải tính năng tự động được kế thừa bởi một dự án Lumen mới. Một lỗi thất bại cần nêu rõ bằng chứng của nó: lỗi phân tích cú pháp, anchor chưa được phân giải, import không hợp lệ, thành phần điều khiển không thể truy cập hoặc nội dung văn bản không chính xác.

## Một phép chiếu công khai, nhiều đầu ra {#one-public-projection-several-outputs}

Đối tượng độc giả mặc định là ẩn danh. `projectDocumentAst`, `projectCorpusDocument` và `projectCorpus` áp dụng các quy tắc truy cập trước khi suy xuất các đầu ra công khai, xây dựng lại `headers` từ các tiêu đề hiển thị và suy xuất lại tiêu đề suy luận từ tiêu đề hiển thị đầu tiên (hoặc ID tài liệu) để các phần bị hạn chế không bao giờ rò rỉ vào `<title>`, `og:title`, `llms.txt`, hoặc `llms-full.txt`. Cây đã chiếu cung cấp nội dung cho HTML, văn bản tìm kiếm, bản sao Markdown và dữ liệu xuất cho agent (bao gồm các phần `llms-full/<locale>/NNNN.txt` được tách theo ngôn ngữ khi `llmsFull: { mode: 'split', maxBytes }` được cấu hình). Dữ liệu điều hướng công khai và layout phải sử dụng cùng một corpus đã chiếu này.

Một artifact tĩnh không có bước kiểm tra danh tính tại thời điểm yêu cầu. Bất kỳ ai nhận được bản build có đặc quyền đều có thể đọc các tệp của nó, bao gồm cả các shard tìm kiếm và bản xuất Markdown. Hãy giữ các artifact công khai và artifact có đặc quyền trong các ranh giới xuất bản riêng biệt và kiểm tra tất cả các định dạng đầu ra. Việc ẩn một mục điều hướng không phải là một chính sách truy cập.

Pagefind tạo một chỉ mục cục bộ trong quá trình build. Trình duyệt tải các module và shard đã xuất bản từ máy chủ của trang web; các truy vấn thông thường không yêu cầu dịch vụ tìm kiếm SaaS hay endpoint Titan. Nhật ký lưu trữ (hosting logs), các island tùy chỉnh, phân tích dữ liệu và các nhà cung cấp tìm kiếm bổ sung vẫn là các quyết định riêng biệt về quyền riêng tư. Pagefind lập chỉ mục từng tài liệu theo ngôn ngữ chuẩn tắc của nó (chỉ quay về mặc định đã cấu hình khi bị bỏ trống), xuất ra các chỉ mục tiêu đề theo từng ngôn ngữ (`lumen-titles.<tag>.<hash>.json`), và — khi hỗ trợ ICU tiếng Nhật phát hiện được các ranh giới không mơ hồ — xuất ra bảng phân tách từ tiếng Nhật đã xác minh (`lumen-segments.ja.<hash>.json`) được tải theo nhu cầu kèm xác minh digest. Cả trình khách tìm kiếm Worker và inline đều sử dụng mã SHA-256 của `pagefind-entry.json` làm thẻ cache metadata, cho phép 15 giây nhàn rỗi / 90 giây tổng cộng cho mỗi lần truyền tệp, và thực hiện một lần thử lại bỏ qua cache khi gặp lỗi mạng tạm thời hoặc lỗi 408/429/5xx; hãy triển khai toàn bộ thư mục `pagefind/` cùng nhau và xác thực tường minh các chỉ mục ngôn ngữ được xuất ra.

Đối với tài liệu hướng dẫn được lưu trữ tại `/manual/`, hãy trỏ một `LumenSearchDialog` tùy chỉnh tới `/manual/pagefind/pagefind.js`. Lumen 0.4.13 lưu trữ các route tương đối so với chỉ mục và để Pagefind phân giải tiền tố triển khai. Các mục `buildSearchIndex` công khai của nó bao gồm đường dẫn đầy đủ của trang web và tuân thủ `trailingSlash`. `LumenSearchDialog` cũng chấp nhận `describeResult` (kết hợp với `resolveSearchSelection`) để xác thực các anchor chương đã xuất bản dựa trên manifest và xác định `contentLocale` của chương hiện có khi thiếu bản dịch, mà không cần thêm lượt tải mạng nào.

## HTML tĩnh và kích hoạt React có chọn lọc {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` export `LumenShell`, các primitive cho runtime của island, cùng các thành phần điều hướng và tìm kiếm. Các island dùng chung React provider context của shell. Các trigger `load`, `idle`, `visible`, `interaction`, hoặc `on<event>` tùy chỉnh của chúng điều khiển thời điểm kích hoạt (props đi qua một ranh giới JSON nghiêm ngặt có giới hạn `MAX_ISLAND_PROPS_BYTES` = `256 KiB` và `64` cấp lồng nhau). Runtime giữ nguyên bản xem trước từ phía server cho đến khi phần thay thế của nó commit; HTML nguồn vẫn khả dụng trong khi mã được trì hoãn đang tải. Trong quá trình chuyển giao bản xem trước, `replacePreview` kiểm tra xem phần tử đích nhận tiêu điểm thay thế hoặc bất kỳ phần tử tổ tiên nào của nó có bị vô hiệu hóa, ẩn, ở trạng thái inert hay `aria-hidden="true"` hay không, và giữ tiêu điểm trên điều khiển xem trước khi phần tử thay thế bị ẩn khỏi công nghệ hỗ trợ.

Tài liệu hướng dẫn này cung cấp một client trên toàn trang web cho phần header, tìm kiếm và các ví dụ. Đối với các dự án sử dụng bố cục và client mặc định, Lumen tải client trên những trang có chứa tab tài liệu, sơ đồ hoặc widget. Một tài liệu hướng dẫn chỉ có điều khiển duy nhất là nhóm `:::tabs` vẫn có khả năng điều hướng bằng bàn phím, và các trang Markdown thuần túy trong cùng bản dựng không cần đến client script. Tất cả các panel đều có thể đọc được trước khi kích hoạt. Trong quá trình hydrate tab, một panel vốn đã chứa tiêu điểm bàn phím sẽ được ưu tiên hơn URL fragment và lan truyền giá trị của nó tới các nhóm có `syncKey` khớp nhau, trong khi `LumenShell` trì hoãn việc thu gọn các panel tab tĩnh cho đến khi mọi thao tác nhấn con trỏ đang diễn ra ở bất kỳ đâu trong tài liệu kết thúc, giúp các liên kết bên dưới nhóm tab không bị dịch chuyển ngay dưới cú nhấp chuột.

Một island không phải là hộp cát bảo mật (security sandbox). Mã thành phần đáng tin cậy của nó có đầy đủ các quyền thông thường của ứng dụng client của bạn. Playground QuickJS cô lập là một cơ chế thực thi riêng biệt với ranh giới khác. Không sử dụng việc tải trì hoãn của một island làm cơ chế giới hạn quyền truy cập.

Mermaid cũng là một tác vụ trình duyệt riêng biệt: engine thực tế của nó chuyển đổi mã nguồn sơ đồ thành SVG sau khi kích hoạt. Khi không có JavaScript, người đọc vẫn giữ được phần mã nguồn dự phòng. Tô sáng cú pháp, phân tích Twoslash được yêu cầu tường minh và sắp chữ HTML bằng KaTeX có thể diễn ra trong quá trình build. Các tác vụ này có chi phí khác nhau và không nên bị gộp chung thành nhận định rằng mọi tính năng đều hoàn toàn tĩnh.

### Kết xuất kho tài liệu lớn {#rendering-a-large-corpus}

Từ Lumen 0.4.13, trình kết xuất mặc định xử lý đồng thời bốn tài liệu cùng lúc. Đặt
`renderConcurrency` trong `lumen.config.ts` để chọn một số nguyên dương khác. Thời hạn
30 giây của mỗi trang bắt đầu tính khi quá trình kết xuất trang đó khởi chạy. Nếu một
trang gặp lỗi, Lumen sẽ hủy các tác vụ kết xuất đang hoạt động và giữ lại thế hệ đã
xuất bản trước đó. Các route và mục manifest tuân theo thứ tự của kho tài liệu ngay cả
khi một trang phía sau hoàn thành trước. Trình kết xuất nhường luồng xử lý giữa các
trang để các bản xem trước React đang tạm dừng (suspended) có thể tải xong trong quá
trình build song song. Đối với các bản build tĩnh sử dụng một định danh Prism bất biến
duy nhất, `externalSsrStyles: true`, `cacheSsrThemes: true` (được hỗ trợ bởi
`createPrismSsrThemeScope()` từ `@omnitron-dev/prism/core`), `singleClientStylesheet: true`
và `compactCodeLines: true` giúp loại bỏ trùng lặp CSS dùng chung và các thẻ bọc dòng
trên nhiều trang. Khi `externalSsrStyles: true` được bật, bản build client giữ phần
khởi tạo chuyển giao style SSR cùng các lệnh import tĩnh của nó trong cùng chunk ban
đầu (`$initial`) để các style kết xuất từ server được áp dụng trước khi các bộ nhớ đệm
client dùng chung khởi tạo, trong khi các ví dụ tương tác tải lười (lazy) tiếp tục được
tách chunk theo nhu cầu. Bằng chứng thế hệ đã xuất bản trong `.lumen-generation.json` sắp
xếp các đường dẫn danh mục một cách xác định bất kể thứ tự hoàn thành kết xuất đồng
thời. Các bên tích hợp bằng mã nguồn bọc việc tải kho tài liệu, kiểm tra và kết xuất
trong `withLumenProject(root, async ({ config, build }) => { ... })`.
[Trình kết xuất tĩnh](https://github.com/omnitron-dev/omni/blob/v0.4.51/packages/lumen/src/ssg/ssg-engine.ts)

## Các định dạng và điểm đầu vào runtime {#formats-and-runtime-entry-points}

| Nhu cầu | Điểm đầu vào công khai hoặc lệnh | Ranh giới tích hợp |
| --- | --- | --- |
| Phân tích cú pháp hoặc chuyển đổi tài liệu | `@omnitron-dev/lumen-ast` | Cây định kiểu và các phép biến đổi đầu ra |
| Tô sáng cú pháp hoặc sơ đồ trên trình duyệt | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Tải tính năng trình duyệt cụ thể; tránh import diện rộng hướng server |
| Dự án tĩnh | `@omnitron-dev/lumen`, `lumen check/build/serve` | Cấu hình build, kho tài liệu, bố cục và triển khai |
| Giao diện dùng chung và các island | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Đăng ký thành phần và hành vi client một cách tường minh |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Worker Typst ngoại tuyến chỉ chạy trên Node; các phần trang giấy và phông chữ được chọn sẵn |
| Truy cập của agent cục bộ | `lumen mcp --stdio` | Phép chiếu kho tài liệu cục bộ ẩn danh; giao thức MCP chỉ chạy trên Node |
| Tài liệu trực tiếp có xác thực | `@omnitron-dev/titan-lumen` | Ứng dụng chủ, danh tính Netron được chấp nhận, lưu trữ bền vững và các chính sách |

Tính năng xuất PDF sử dụng trình biên dịch Typst thực thụ với các phông chữ đóng gói sẵn và mã nguồn trong bộ nhớ. Nó không tra cứu package registry hay phông chữ của máy chủ. Công thức toán không được hỗ trợ hoặc thiếu glyph sẽ gây lỗi; các sơ đồ giữ nguyên mã nguồn trong đầu ra này. Đây là bản xuất tài liệu, không phải ảnh chụp màn hình bố cục React của trang web.

Titan-Lumen cung cấp `LumenService`, module factory của nó, cơ chế lọc quyền truy cập, chỉnh sửa trực tiếp có nhận biết phiên bản (revision) và `LumenMcpAdapter` (xem [hướng dẫn mô-đun Titan-Lumen](../titan/modules/lumen.mdx)). Các vai trò đến từ lời gọi Netron đã được chấp nhận. Bộ điều hợp HTTP MCP ủy quyền qua trình xử lý Netron hiện có của máy chủ; nó không thiết lập một ngăn xếp xác thực hay trình lắng nghe khác. Tìm kiếm tệp cục bộ tách biệt với tìm kiếm Pagefind tĩnh. Một cơ sở tri thức (knowledge base) được cấu hình tùy chọn sẽ bổ sung thêm một phụ thuộc truy xuất nữa. Tính năng tìm kiếm phía server hiện tại chấp nhận tùy chọn `locale` nhưng không áp dụng nó cho bất kỳ nguồn nào trong hai nguồn trên; không sử dụng tùy chọn đó như một bộ lọc ngôn ngữ bắt buộc. Để khắc phục điều này cần một giao ước lọc dùng chung được áp dụng trước khi giới hạn số lượng kết quả, bao gồm cả truy xuất từ cơ sở tri thức.

## Tái lập phần hướng dẫn từng bước {#reproduce-the-walkthrough}

Trong kho lưu trữ trang web này, tác vụ Xec tại `.xec/tasks/lumen-example.js` xây dựng một kho tài liệu tạm thời gồm hai tài liệu bằng các API công khai được export từ các package. Nó chạy trình phân tích cú pháp, đồ thị, các cổng kiểm tra liên kết/neo, phép chiếu đối tượng người đọc, các trình tuần tự hóa và trình tạo Pagefind thực tế, sau đó ghi lại kết quả vào `src/data/lumen-pipeline.json`.

Từ thư mục gốc của kho lưu trữ trang web sau khi cài đặt các phụ thuộc ở trạng thái cố định (frozen):

```bash
pnpm exec xec run check-lumen-example
```

Kiểm tra này đối chiếu kết quả đã ghi lại với SDK đang cài đặt, bao gồm một liên kết cố tình bị hỏng và việc lược bỏ ghi chú nội bộ nhóm của ví dụ khỏi các đầu ra công khai. Lệnh `pnpm build` thông thường đã bao gồm bước kiểm tra này. Sử dụng `pnpm exec xec run update-lumen-example` để tạo lại dữ liệu mẫu phục vụ việc rà soát. Đây là một kiểm tra minh họa của trang web, không phải một lệnh tích hợp sẵn bổ sung của Lumen. Toàn bộ trang web tĩnh vẫn cần quy trình build và xác minh trên trình duyệt riêng.

## Rà soát phần triển khai {#review-the-implementation}

Các ranh giới mã nguồn chính gồm `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` và `packages/titan-lumen/src`. Các tệp manifest của package định nghĩa những điểm đầu vào nào là công khai. Hãy đọc mã triển khai và các bài kiểm thử cho hành vi mà bạn phụ thuộc vào; tên kiểu được export và các báo cáo kiểm toán trước đây tự thân chúng không khẳng định hành vi đó.

## Xem thêm {#see-also}

- [Các trường hợp sử dụng và trách nhiệm triển khai](./use-cases.md)
- [So sánh kỹ thuật](./comparison.md)
- [Trình diễn hoạt động thực tế](./showcase.md)
- [Các lệnh soạn thảo và xuất bản](./authoring.md)
- [Triển khai của chính trang web này](./this-site.md)
