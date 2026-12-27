---
sidebar_position: 12
id: "vi/frontend/prism/research"
slug: "/vi/docs/frontend/prism/research"
title: "Không gian làm việc nghiên cứu"
description: "Tài liệu khoa học, chỉnh sửa theo khối và đồ thị tri thức định kiểu với giao diện MUI dùng chung."
locale: "vi"
canonicalId: "frontend/prism/research"
canonicalSha256: "bc6951a224bede46"
---

# Không gian làm việc nghiên cứu {#research-workspaces}

Prism cung cấp các thành phần có thể kết hợp độc lập cho các ứng dụng nghiên cứu:

| Thành phần | Import | Vai trò |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison` | `@omnitron-dev/prism/components/research` | Kết xuất Markdown, phương trình, biểu đồ, bài viết nhiều trang được lập chỉ mục, so sánh phân trang và trích dẫn ánh xạ chính xác theo nguồn (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Chỉnh sửa các khối khoa học, bảng biểu và phương trình LaTeX trực quan với cộng tác trực tiếp qua Netron (`ResearchCollaboration`, `createNetronResearchTransport`), bản nháp ngoại tuyến bền vững (`openResearchDraft`, `listResearchDrafts`), lịch sử phiên bản, thảo luận neo theo đoạn và đề xuất chỉnh sửa |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | Thiết kế lộ trình xét duyệt đa giai đoạn có điều kiện (`createResearchRoute`, `researchRouteError`), kiểm tra số liệu phân tích và xu hướng xét duyệt (`exportReviewOverview`, `researchReviewMetrics`), và quản lý thông báo hộp thư đến cá nhân |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Kiểm tra thực thể, quan hệ định kiểu và vùng lân cận lồng nhau với điều hướng giữ nguyên tiêu điểm và các cổng giới hạn |

Nhập subpath `styles.css` tương ứng cho từng thành phần. Kết xuất chúng
bên dưới theme Prism của ứng dụng. Các nút bấm, trường tìm kiếm, hộp thoại chèn
và menu khối đều sử dụng MUI, nhờ đó các cấu hình ghi đè thành phần và thiết lập bản địa hóa
của ứng dụng cũng được áp dụng bên trong không gian làm việc.

`parseResearchMarkdown` nhận diện các phương trình nội dòng (inline) và khối (block) mà không cần tải
trình kết xuất phương trình. Truyền `sourceProfile="docusaurus"` vào `ResearchDocument` hoặc
`parseResearchMarkdown` khi kết xuất các tài liệu khai báo neo tiêu đề `{#id}`
tường minh và liên kết `#fragment` theo không gian tên (hồ sơ `'research'` mặc định
xử lý tiêu đề theo nghĩa đen). Trình đọc và trình chỉnh sửa kết xuất thông qua phụ thuộc KaTeX
được Prism khai báo; bộ tách từ Markdown được đóng gói sẵn cùng Prism. Phía sử dụng không cần
ghi đè một phiên bản trình kết xuất thứ hai. Biểu đồ được căn giữa tối đa theo chiều rộng tự nhiên
và thu nhỏ xuống 75% trên màn hình hẹp trước khi cuộn ngang; các trình kết xuất tùy chỉnh
có thể dùng chung kích thước tương tự thông qua `diagramMediaStyle(viewBox, fit)` và
`useDiagramFontRevision(fontFamily)` từ `@omnitron-dev/prism/components/doc-layout`.

## Một hệ thống trực quan thống nhất {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="vi" />

Màu sắc được lấy từ `theme.palette`; bán kính bo góc của trình chỉnh sửa và đồ thị lấy từ
`theme.shape.borderRadius`. Hãy ghi đè các giá trị này thông qua
[theme Prism](./theme.md), thay vì thêm CSS toàn cục cho `button` hoặc `input`.
Các thành phần khoa học cũng cung cấp hai biến CSS kế thừa:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

Biến đầu tiên điều khiển đường biên cấu trúc. Biến thứ hai điều khiển tiêu điểm bàn phím
và chỉ báo vị trí chèn của trình chỉnh sửa. Trạng thái chọn sẽ thay đổi màu sắc mà không làm
dịch chuyển bố cục. Các nút, bộ điều khiển, cạnh của React Flow và chỉ mục có thể tìm kiếm đều kế thừa
cùng một bảng màu. Các điều khiển canvas gốc vẫn giữ phạm vi giới hạn trong đồ thị.

`className` và `sx` cho phép kết hợp tùy biến theo từng thực thể. Nhãn của đồ thị và trình chỉnh sửa
có thể cấu hình được; truyền một đối tượng `labels` để bản địa hóa các điều khiển của chúng. Vị trí
`renderDetails` của đồ thị có thể chứa thông tin phiên bản và xác minh đặc thù của ứng dụng
mà không gắn kết Prism vào backend của ứng dụng đó.

## Tách biệt ngữ nghĩa tài liệu và tri thức {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="vi" />

`ResearchEditor` nhận tham số `initialSource`. Callback `onChange` của nó trả về một
`ResearchSnapshot`; gọi `getSource()` để lấy chính xác mã nguồn hiện tại.
Phương thức mệnh lệnh `ResearchEditorHandle.getSnapshot()` đọc cùng trạng thái đó,
bao gồm cả giao dịch được gửi gần nhất. Thay thế React key khi tải
một ấn bản khác, hoặc đối soát tường minh bản nháp hiện có trước khi thay thế
nó. `readOnly` vô hiệu hóa việc chỉnh sửa ngay trên bề mặt contenteditable.

Các widget khoa học đã đăng ký sử dụng các mục type/version tường minh. Một tài liệu
không thể cấp quyền cho các widget thực thi mới. Các khối mã nguồn không được hỗ trợ vẫn được
bảo toàn, và việc thay đổi bộ đăng ký widget của ứng dụng chủ không làm mất bản nháp.

`KnowledgeGraph` nhận `KnowledgeGraphData` với định danh thực thể và quan hệ
ổn định. Các quan hệ có cổng đầu vào/đầu ra theo thứ tự: chúng không bị làm phẳng
thành các cạnh ghép đôi tùy ý. Thành phần này xác thực các tham chiếu trước khi
chiếu và giới hạn vùng lân cận hiển thị bằng `visibleBudget`.
Các quan hệ bị lược bỏ được đếm tường minh. Thao tác kéo thả thay đổi tọa độ trực quan
thông qua `onLayoutChange`; nó không làm thay đổi quan hệ tri thức.

Vai trò của các cạnh được đo lường và bố trí cùng nhau, với các hộp nhãn không chồng chéo
và cũng tránh đường biên của nút. Đường dẫn nét chấm giữ nguyên liên kết với các nhãn bị dịch chuyển
vị trí; các vai trò lặp lại không bao giờ bị gộp chung. `edgeLabelGap` và `edgeLabelMaxWidth`
cấu hình khoảng cách và ngắt dòng. Chế độ thu phóng vừa khung nhìn (fit-to-view) tính cả phạm vi nhãn.
Nhấp vào một đường nối sẽ chọn quan hệ tương ứng; thao tác kéo vẫn chỉ thay đổi tọa độ.
Mở rộng đồ thị sẽ mở một hộp thoại toàn màn hình có tên trợ năng lấy từ
tiêu đề đồ thị hiển thị (`labels.title`), và nhấn Escape hoặc Thu gọn sẽ
khôi phục tiêu điểm bàn phím về nút Mở rộng nội dòng (`labels.expand` /
`labels.collapse`).

Ứng dụng chủ sở hữu việc lưu trữ bền vững, phân quyền, chọn phiên bản và kiểm tra chứng minh.
Một vùng chọn trực quan hay một phương trình được kết xuất không phải là chứng chỉ chứng minh. Hãy cung cấp
trạng thái đã xác minh và chẩn đoán từ ứng dụng chủ thông qua `renderDetails` và
các thành phần Prism thông thường.

## Chỉnh sửa phương trình tại chỗ {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="vi" />

Các phương trình nội dòng và hiển thị khối mở trực tiếp bên trong tài liệu. Nhấp vào một phương trình, hoặc
đi vào một phương trình nội dòng liền kề bằng phím mũi tên. `Ctrl/Command + Shift + M`
chèn một phương trình nội dòng. `Escape` hoặc `Enter` quay trở lại tài liệu;
`Shift + Enter` vẫn được dành cho MathLive. Các phím mũi tên ở biên điều hướng ra khỏi
công thức. Một phương trình khối không có đoạn văn bản liền kề có thể chạm tới sẽ tạo ra một
đoạn văn có thể chỉnh sửa khi thoát ra. Các thao tác sửa công thức tham gia vào
lịch sử hoàn tác/làm lại của tài liệu, bao gồm cả các chỉnh sửa từ trường mã nguồn LaTeX.

```tsx
<ResearchEditor
  initialSource={source}
  onChange={(snapshot) => saveDraft(snapshot.getSource())}
  math={{
    locale: 'en',
    maxLength: 16_384,
    labels: { field: 'Equation', done: 'Return to document' },
    options: { mathVirtualKeyboardPolicy: 'manual' },
  }}
/>
```

`math.labels` bản địa hóa các điều khiển của ứng dụng chủ; `math.locale` chọn ngôn ngữ vùng
của MathLive. MathLive sử dụng một locale và bàn phím ảo trên toàn tài liệu. Các trình chỉnh sửa trên
cùng một trang nên dùng chung locale của ứng dụng. Ứng dụng chủ có thể cấu hình macro,
phím tắt nội dòng và tổ hợp phím thông qua `math.options`. Đây là các thiết lập
ban đầu, đáng tin cậy: gắn kết lại (remount) trường nhập liệu để thay thế chúng. Văn bản tài liệu được nhập vào
không bao giờ cung cấp cấu hình thực thi.

`MathInput` cũng có thể được sử dụng độc lập. Cung cấp `value` được kiểm soát và
`onChange`; trả về `false` sẽ từ chối chỉnh sửa một cách đồng bộ. `onExit` trao lại
tiêu điểm cho ứng dụng chủ, và `onHistory` ủy thác hoàn tác/làm lại cho lịch sử giao dịch
của nó. `readOnly`, các nhãn và giá trị vẫn có tính phản ứng. Ứng dụng chủ sở hữu việc lưu trữ bản nháp và giải quyết xung đột.

Công cụ trực quan là [MathLive](https://mathlive.io/mathfield/guides/integration/),
được tải ở lần chỉnh sửa đầu tiên. Phông chữ được đóng gói cục bộ; thành phần này không tải
tài nguyên CDN, tệp âm thanh hay công cụ tính toán. Các điều khiển MUI và màu sắc bàn phím
kế thừa theme Prism. Bộ làm sạch (sanitizer) bảo toàn bố cục toán học, vùng nhận nhập liệu
có thể chỉnh sửa và các biểu tượng SVG cục bộ trong khi loại bỏ mã đánh dấu chủ động và tham chiếu tài nguyên bên ngoài.
Nếu quá trình tải giao diện trực quan thất bại, trường mã nguồn LaTeX vẫn sử dụng được bình thường.

Một khối không bị tác động sẽ giữ nguyên chính xác mã nguồn của nó, bao gồm cả ký tự kết thúc dòng. Một khối
đã chỉnh sửa được tuần tự hóa dưới dạng Markdown/LaTeX; các khối lân cận không bị tác động vẫn giữ nguyên
giống hệt từng byte. Siêu dữ liệu toán học không được hỗ trợ vẫn nằm trong trình chỉnh sửa khối
bảo toàn mã nguồn. Một ô trống trực quan được lưu tường minh dưới dạng `\placeholder{}`. Lỗi cú pháp
vẫn hiển thị cùng với mã nguồn của chúng. Giới hạn đầu vào và tài liệu sẽ từ chối
thay đổi một cách nguyên tử thay vì lưu một biểu thức bị cắt cụt.

Đây là chỉnh sửa ký hiệu toán học. Nó không thiết lập sự tương đương toán học,
không xác thực phép chứng minh hay cấp chứng chỉ; các thao tác đó thuộc về dịch vụ
xác minh của ứng dụng chủ. Giới hạn độ dài không thiết lập giới hạn thời gian thực thi cho
mã LaTeX tùy ý hoặc các macro do người dùng định nghĩa đáng tin cậy.

### Huy hiệu quan sát trong đồ thị tri thức {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` và `KnowledgeRelation` chấp nhận thuộc tính tùy chọn `badges: readonly KnowledgeBadge[]`.
Mỗi huy hiệu có một `label` và một `tone` MUI tùy chọn (`default`, `info`, `success`, `warning`, `error`).
Canvas và chỉ mục kết xuất cùng các chip MUI tự xuống dòng; văn bản của huy hiệu tham gia vào tìm kiếm chỉ mục.
Việc cập nhật các quan sát vẫn bảo toàn định danh đối tượng, trạng thái chọn và cấu trúc liên thuộc.

Huy hiệu là các quan sát do ứng dụng chủ cung cấp. Prism không suy diễn tính hợp lệ của chứng minh hay tính cập nhật của phụ thuộc
từ màu sắc, quan hệ hoặc bố cục thành công. Hãy giữ tách biệt các chiều độc lập, ví dụ
`Judgment verified` và `Review dependencies`, và lưu giữ chính xác định danh quan sát trong trình kiểm tra.

Sử dụng `useKnowledgeNavigation` từ `@omnitron-dev/prism/components/knowledge-graph`
khi điều hướng các vùng lân cận lồng nhau (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) để tiêu điểm và đường biên cổng lặp lại
luôn ổn định qua các lần chuyển đổi đồ thị.

## Cộng tác chỉnh sửa, bản nháp và quy trình xét duyệt {#collaborative-editing-and-reviews}

Khi kết hợp với [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx),
`@omnitron-dev/prism/components/research-editor` cung cấp các thành phần cơ sở đầu-cuối cho việc
cộng tác chỉnh sửa và xét duyệt xuất bản:

- **Cộng tác trực tiếp & bản nháp ngoại tuyến:** `CollaborativeResearchEditor` bao bọc
  `ResearchEditor` cùng `ResearchCollaboration` và
  `createNetronResearchTransport`, truyền phát các chỉnh sửa theo vùng, vùng chọn của đồng tác giả
  (`ResearchPeerSelection`), lịch sử phiên bản (`ResearchHistoryTransport`) và
  giải quyết xung đột ở cấp độ vùng (`ResearchMergePlan`), đồng thời lưu trữ bền vững
  các bản nháp ngoại tuyến thông qua `openResearchDraft` và `listResearchDrafts`
  (phát sinh `ResearchDraftConflictError` hoặc `ResearchDraftRevokedError` khi
  có phiên đồng thời hoặc bị thu hồi).
- **Bài viết lớn, bảng biểu & toán học trực quan:** `createResearchArticle` /
  `createResearchArticleAsync` lập chỉ mục các bản thảo khoa học lớn thành
  các trang có định vị nguồn (`ResearchArticle`, `ResearchComparison`,
  `createResearchQuoteMapper`), trong khi `ResearchEditor` hỗ trợ chỉnh sửa xuyên suốt
  các trang bài viết, tái cấu trúc bảng trong TipTap và giữ lại các bản nháp phương trình
  qua các lần lập chỉ mục lại.
- **Thảo luận, đề xuất & quy trình công việc:** `ResearchDiscussions`,
  `ResearchSuggestions`, `ResearchWorkflow` và `ResearchNotifications` kết nối
  các chuỗi thảo luận neo theo đoạn văn, lượt nhắc `@`, thay đổi đề xuất và trạng thái
  phê duyệt đa giai đoạn tới các lớp truyền tải RPC của Titan-Lumen.
- **Lộ trình xét duyệt, phân tích & hộp thư đến:** `ResearchRouteBuilder` chỉnh sửa các lộ trình
  phê duyệt lồng nhau có điều kiện và các giai đoạn xét duyệt; `ResearchReviewDashboard` và
  `ResearchReviewInsights` lọc các khung thời gian xét duyệt trực tiếp, điều hướng từ các thanh xu hướng
  tới tài liệu tương ứng và xuất báo cáo CSV/JSON được cấp phép
  (`exportReviewOverview`); `ResearchNotificationCenter` và `ResearchInbox`
  hiển thị các mục hộp thư đến cá nhân và đồng bộ hóa trạng thái đã đọc qua Netron.
