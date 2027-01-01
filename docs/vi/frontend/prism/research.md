---
sidebar_position: 12
id: "vi/frontend/prism/research"
slug: "/vi/docs/frontend/prism/research"
title: "Không gian làm việc nghiên cứu"
description: "Tài liệu khoa học, chỉnh sửa theo khối và đồ thị tri thức định kiểu với theme MUI dùng chung."
locale: "vi"
canonicalId: "frontend/prism/research"
canonicalSha256: "e96c775f8eab0097"
---

# Không gian làm việc nghiên cứu {#research-workspaces}

Prism cung cấp các thành phần có thể kết hợp độc lập cho các ứng dụng nghiên cứu:

| Thành phần | Import | Trách nhiệm |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison`, `ResearchDiagram` | `@omnitron-dev/prism/components/research` | Kết xuất Markdown, phương trình, sơ đồ Mermaid độc lập (`embeddedMedia="text"` với danh sách cho phép sơ đồ luồng văn bản nghiêm ngặt), bài viết nhiều trang được đánh chỉ mục, so sánh phân trang (kèm điều hướng thay đổi có kiểm soát/không kiểm soát và `renderChangeActions`) cùng các trích dẫn ánh xạ nguồn chính xác (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Chỉnh sửa các khối khoa học, bảng và phương trình LaTeX trực quan với khả năng cộng tác Netron thời gian thực (`ResearchCollaboration`, `createNetronResearchTransport`), bản nháp ngoại tuyến bền vững (`openResearchDraft`, `listResearchDrafts`), lịch sử phiên bản, thảo luận neo vị trí và đề xuất chỉnh sửa |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | Thiết kế các luồng phản biện đa giai đoạn có điều kiện (`createResearchRoute`, `researchRouteError`), kiểm tra phân tích và xu hướng phản biện (`exportReviewOverview`, `researchReviewMetrics`), cũng như quản lý thông báo hộp thư cá nhân |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Kiểm tra các thực thể, quan hệ định kiểu và vùng lân cận lồng nhau với điều hướng giữ nguyên tiêu điểm và các cổng giới hạn |

Import đường dẫn phụ `styles.css` tương ứng cho từng thành phần. Kết xuất chúng
bên dưới theme Prism của ứng dụng. Các nút bấm, trường tìm kiếm, hộp thoại chèn
và menu khối đều sử dụng MUI, vì vậy các thiết lập ghi đè thành phần và cài đặt
ngôn ngữ (locale) của ứng dụng cũng được áp dụng bên trong không gian làm việc.

`parseResearchMarkdown` nhận diện các phương trình nội dòng và dạng khối mà
không cần tải trình kết xuất phương trình. Truyền `sourceProfile="docusaurus"` vào
`ResearchDocument` hoặc `parseResearchMarkdown` khi kết xuất các tài liệu khai báo
rõ neo tiêu đề `{#id}`, liên kết `#fragment` có không gian tên và các hộp chú thích
(callout) kiểu Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`,
các callout lồng nhau thông qua thêm dấu hai chấm ở cặp ngoài cùng, các thẻ mở
không khớp được giữ nguyên văn bản với giới hạn độ sâu áp dụng trước khi làm phẳng,
các dấu rào trong khối mã/toán học/HTML thô được giữ nguyên vẹn, và các callout
nằm ngay sau một chú thích HTML hoàn chỉnh hoặc thẻ `<div>` ghép cặp đơn giản;
các khối HTML phức tạp yêu cầu một dòng trống; hồ sơ `'research'` mặc định xử lý
tiêu đề theo đúng nghĩa đen). Trình đọc và trình chỉnh sửa kết xuất thông qua phần
phụ thuộc KaTeX đã khai báo của Prism; bộ tách từ (tokenizer) Markdown được đóng
gói sẵn cùng Prism. Phía sử dụng không cần ghi đè phiên bản trình kết xuất thứ hai.
Các sơ đồ được căn giữa tối đa theo chiều rộng tự nhiên của chúng và thu nhỏ
xuống 75% trên màn hình hẹp trước khi cuộn ngang; các trình kết xuất tùy chỉnh có
thể dùng chung cơ chế định kích thước tương tự thông qua
`diagramMediaStyle(viewBox, fit)` và `useDiagramFontRevision(fontFamily)` từ
`@omnitron-dev/prism/components/doc-layout`.

## Một hệ thống trực quan thống nhất {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="vi" />

Màu sắc lấy từ `theme.palette`; bán kính bo góc của trình chỉnh sửa và đồ thị
lấy từ `theme.shape.borderRadius`. Hãy ghi đè các giá trị này thông qua
[theme Prism](./theme.md), thay vì thêm CSS toàn cục cho `button` hoặc `input`.
Các thành phần khoa học cũng cung cấp hai biến CSS kế thừa:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

Biến thứ nhất điều khiển các đường biên cấu trúc. Biến thứ hai điều khiển tiêu
điểm bàn phím và chỉ báo vị trí chèn của trình chỉnh sửa. Việc chọn đối tượng làm
thay đổi màu sắc mà không làm xê dịch bố cục. Các nút, điều khiển, cạnh của React
Flow và chỉ mục có thể tìm kiếm đều kế thừa cùng bảng màu này. Các điều khiển
canvas gốc vẫn giữ phạm vi giới hạn trong đồ thị.

`className` và `sx` cho phép tùy biến kết hợp theo từng thực thể. Nhãn của đồ thị
và trình chỉnh sửa có thể cấu hình được; hãy truyền một đối tượng `labels` để bản
địa hóa các điều khiển của chúng. Khe cắm `renderDetails` của đồ thị có thể chứa
thông tin phiên bản và xác minh đặc thù của ứng dụng mà không gắn kết Prism với
backend của ứng dụng đó.

## Tách biệt ngữ nghĩa tài liệu và tri thức {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="vi" />

`ResearchEditor` nhận vào `initialSource`. Hàm gọi lại `onChange` của nó trả về
một `ResearchSnapshot`; hãy gọi `getSource()` để lấy chính xác mã nguồn hiện tại.
Phương thức mệnh lệnh `ResearchEditorHandle.getSnapshot()` đọc cùng trạng thái đó,
bao gồm cả giao dịch được gửi gần nhất. Nếu một bộ lọc ProseMirror từ chối một
giao dịch chỉnh sửa tài liệu, mã nguồn khối hoặc liên kết, trình chỉnh sửa sẽ phát
ra `source_rejected` và giữ hộp thoại chỉnh sửa mở với dữ liệu người dùng đã
nhập còn nguyên vẹn. Hãy thay đổi React key khi tải một ấn bản khác, hoặc đối
soát rõ ràng bản nháp hiện có trước khi thay thế nó. `readOnly` vô hiệu hóa việc
chỉnh sửa ngay trên chính bề mặt contenteditable.

Các widget khoa học đã đăng ký sử dụng các mục type/version tường minh. Một tài
liệu không thể tự cấp quyền cho các widget thực thi mới. Các khối mã nguồn không
được hỗ trợ vẫn được bảo toàn nguyên vẹn, và việc thay đổi sổ đăng ký widget của
ứng dụng chủ không làm mất bản nháp.

`KnowledgeGraph` nhận `KnowledgeGraphData` với các định danh thực thể và quan hệ
ổn định. Các quan hệ có các cổng đầu vào/đầu ra theo thứ tự: chúng không bị làm
phẳng thành các cạnh nối từng cặp tùy ý. Thành phần này xác thực các tham chiếu
trước khi chiếu và giới hạn vùng lân cận hiển thị bằng `visibleBudget`. Các quan
hệ bị lược bỏ được đếm một cách tường minh. Thao tác kéo thả thay đổi tọa độ trực
quan thông qua `onLayoutChange`; nó không làm thay đổi quan hệ tri thức.

Các vai trò cạnh được đo đạc và bố trí cùng nhau, với các hộp nhãn không chồng
lấn và đồng thời tránh ranh giới các nút. Các đường dẫn chấm nét giữ nguyên sự liên
kết với các nhãn bị dời vị trí; các vai trò lặp lại không bao giờ bị gộp chung.
`edgeLabelGap` và `edgeLabelMaxWidth` cấu hình khoảng cách và ngắt dòng. Chế độ
thu gọn vừa khung nhìn bao gồm cả phạm vi của nhãn. Nhấp vào một đường nối sẽ chọn
quan hệ; kéo thả vẫn chỉ thay đổi tọa độ. Mở rộng đồ thị sẽ mở một hộp thoại toàn
màn hình có tên trợ năng lấy từ tiêu đề đồ thị hiển thị (`labels.title`), và nhấn
Escape hoặc Thu gọn sẽ khôi phục tiêu điểm bàn phím về nút Mở rộng nội dòng
(`labels.expand` / `labels.collapse`).

Ứng dụng chủ nắm quyền lưu trữ bền vững, phân quyền, chọn phiên bản và kiểm tra
chứng minh. Một vùng chọn trực quan hay một phương trình được kết xuất không phải
là chứng chỉ chứng minh. Hãy cung cấp trạng thái đã xác minh và thông tin chẩn
đoán từ ứng dụng chủ thông qua `renderDetails` và các thành phần Prism thông thường.

## Chỉnh sửa phương trình trực tiếp {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="vi" />

Các phương trình nội dòng và phương trình hiển thị riêng dòng mở trực tiếp bên
trong tài liệu. Nhấp vào một phương trình, hoặc đi vào một phương trình nội dòng
liền kề bằng phím mũi tên. `Ctrl/Command + Shift + M` chèn một phương trình nội
dòng. `Escape` hoặc `Enter` quay trở lại tài liệu; `Shift + Enter` vẫn được giữ
lại cho MathLive. Các phím mũi tên ở biên điều hướng ra khỏi công thức. Một phương
trình hiển thị riêng dòng không có văn bản liền kề có thể đi tới sẽ tạo một đoạn
văn bản có thể chỉnh sửa khi thoát ra. Các chỉnh sửa công thức tham gia vào lịch
sử hoàn tác/làm lại của tài liệu, bao gồm cả các chỉnh sửa từ trường mã nguồn LaTeX.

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

`math.labels` bản địa hóa các điều khiển của ứng dụng chủ; `math.locale` chọn
ngôn ngữ (locale) cho MathLive. MathLive sử dụng một locale và bàn phím ảo chung
cho toàn bộ tài liệu. Các trình chỉnh sửa trên cùng một trang nên dùng chung
locale của ứng dụng. Ứng dụng chủ có thể cấu hình macro, phím tắt nội dòng và gán
phím thông qua `math.options`. Đây là các thiết lập ban đầu đáng tin cậy: hãy gắn
kết lại (remount) ô nhập liệu để thay thế chúng. Văn bản tài liệu được nhập vào
không bao giờ cung cấp cấu hình thực thi được.

`MathInput` cũng có thể được sử dụng độc lập. Cung cấp `value` và `onChange` ở
chế độ kiểm soát; việc trả về `false` sẽ từ chối chỉnh sửa một cách đồng bộ.
`onExit` trả tiêu điểm về lại cho ứng dụng chủ, và `onHistory` ủy quyền hoàn
tác/làm lại cho lịch sử giao dịch của nó. `readOnly`, các nhãn và giá trị vẫn mang
tính phản ứng (reactive). Ứng dụng chủ nắm quyền lưu trữ bản nháp và giải quyết
xung đột.

Bộ máy trực quan là [MathLive](https://mathlive.io/mathfield/guides/integration/),
được tải ở lần chỉnh sửa đầu tiên. Phông chữ được đóng gói cục bộ; thành phần này
không tải tài nguyên CDN, tệp âm thanh hay bộ máy tính toán. Các điều khiển MUI
và màu sắc bàn phím kế thừa theme Prism. Bộ lọc làm sạch (sanitizer) bảo toàn bố
cục toán học, vùng nhập liệu có thể chỉnh sửa và các biểu tượng SVG cục bộ trong
khi loại bỏ markup chủ động và các tham chiếu tài nguyên bên ngoài. Nếu việc tải
giao diện trực quan thất bại, trường mã nguồn LaTeX vẫn sử dụng được bình thường.

Một khối không bị chạm tới vẫn giữ nguyên chính xác mã nguồn của nó, bao gồm cả
ký tự kết thúc dòng. Một khối đã chỉnh sửa được tuần tự hóa dưới dạng
Markdown/LaTeX; các khối lân cận không bị sửa vẫn giống hệt nhau từng byte. Siêu
dữ liệu toán học không được hỗ trợ vẫn nằm trong trình chỉnh sửa khối bảo toàn mã
nguồn. Một ô trực quan trống được lưu trữ tường minh dưới dạng `\placeholder{}`.
Lỗi cú pháp vẫn hiển thị cùng với mã nguồn của chúng. Các giới hạn đầu vào và tài
liệu từ chối thay đổi một cách nguyên tử thay vì lưu một biểu thức bị cắt cụt.

Đây là chỉnh sửa ký hiệu toán học. Nó không thiết lập tính tương đương toán học,
không xác thực chứng minh hay cấp chứng chỉ; những tác vụ đó thuộc về dịch vụ xác
minh của ứng dụng chủ. Các giới hạn độ dài không thiết lập cận thời gian cho mã
LaTeX tùy ý hoặc các macro do người dùng tin cậy tự định nghĩa.

### Huy hiệu quan sát trong đồ thị tri thức {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` và `KnowledgeRelation` chấp nhận thuộc tính tùy chọn `badges: readonly KnowledgeBadge[]`.
Mỗi huy hiệu có một `label` và một `tone` MUI tùy chọn (`default`, `info`, `success`, `warning`, `error`).
Canvas và chỉ mục kết xuất cùng các thẻ chip MUI tự xuống dòng; văn bản huy hiệu tham gia vào quá trình tìm kiếm trong chỉ mục.
Việc cập nhật các quan sát vẫn bảo toàn định danh đối tượng, trạng thái chọn và cấu trúc liên thuộc (incidence structure).

Huy hiệu là các quan sát do ứng dụng chủ cung cấp. Prism không suy luận tính hợp lệ của chứng minh hay tính cập nhật của phần phụ thuộc
từ màu sắc, quan hệ hay một bố cục thành công. Hãy tách biệt các chiều độc lập, ví dụ
`Judgment verified` và `Review dependencies`, và giữ nguyên chính xác định danh quan sát trong trình kiểm tra (inspector).

Hãy sử dụng `useKnowledgeNavigation` từ `@omnitron-dev/prism/components/knowledge-graph`
khi điều hướng qua các vùng lân cận lồng nhau (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) để tiêu điểm và ranh giới
các cổng lặp lại luôn dễ dự đoán qua các lần chuyển đồ thị. Cùng đường dẫn phụ đó
cũng xuất các tiện ích mô hình đồ thị `validateKnowledgeGraph`, `projectKnowledgeGraph`,
`incidenceGraph` và `defaultKnowledgeGraphLabels` để xác thực và chiếu các khung
nhìn giới hạn bên ngoài React.

## Cộng tác chỉnh sửa, bản nháp và quy trình xét duyệt {#collaborative-editing-and-reviews}

Khi kết hợp với [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx),
`@omnitron-dev/prism/components/research-editor` cung cấp các thành phần nguyên thủy đầu-cuối cho việc
cộng tác chỉnh sửa và xét duyệt xuất bản:

- **Cộng tác trực tiếp và bản nháp ngoại tuyến:** `CollaborativeResearchEditor` bọc
  `ResearchEditor` cùng với `ResearchCollaboration` và
  `createNetronResearchTransport`, truyền phát các chỉnh sửa theo vùng, vùng chọn của người dùng khác
  (`ResearchPeerSelection`), lịch sử phiên bản (`ResearchHistoryTransport`) và
  giải quyết xung đột ở cấp độ vùng (`ResearchMergePlan`), đồng thời lưu trữ
  bản nháp ngoại tuyến bền vững qua `openResearchDraft` và `listResearchDrafts`
  (ném lỗi `ResearchDraftConflictError` hoặc `ResearchDraftRevokedError` khi
  có phiên đồng thời hoặc phiên đã bị thu hồi).
- **Bài viết lớn, sơ đồ, so sánh và công thức toán trực quan:** `createResearchArticle` /
  `createResearchArticleAsync` lập chỉ mục các bản thảo khoa học lớn thành
  các trang có định vị nguồn (`ResearchArticle`, `ResearchComparison` — hỗ trợ
  `initialChangeIndex`, `changeIndex` / `onChangeIndexChange(index, change)` ở chế độ controlled
  và `renderChangeActions(change, index)` — thành phần độc lập `ResearchDiagram` với
  `embeddedMedia?: 'inline' | 'text'` cho phép hiển thị lưu đồ thuần văn bản nghiêm ngặt trước khi
  tải Mermaid trong khi giữ các engine không phải Mermaid dưới dạng khối mã nguồn,
  `createResearchQuoteMapper`, `researchArticleLimits`, `researchLimits`; khi một
  `signal` được truyền vào `createResearchArticleAsync`, hàm sẽ nhường một microtask
  trước lần phân tích cú pháp đồng bộ đầu tiên để các chỉnh sửa bị thay thế trong cùng lượt bỏ qua việc xử lý và
  xóa bộ hẹn giờ ngay lập tức khi hủy), trong khi `ResearchEditor` hỗ trợ chỉnh sửa
  xuyên suốt các trang bài viết, tái cấu trúc bảng trong TipTap và giữ lại các bản nháp
  phương trình qua các lần lập chỉ mục lại.
- **Thảo luận, đề xuất và quy trình (các kiểu cấu hình/vận chuyển):** các
  interface TypeScript `ResearchDiscussions`, `ResearchSuggestions`,
  `ResearchWorkflow` và `ResearchNotifications` (các export chỉ dành cho kiểu dữ liệu được truyền dưới dạng
  props vào `CollaborativeResearchEditor`) kết nối các chuỗi thảo luận gắn với đoạn văn bản,
  nhắc tên `@`, các thay đổi được đề xuất và trạng thái phê duyệt đa giai đoạn với các transport
  RPC của Titan-Lumen.
- **Tuyến xét duyệt, phân tích và hộp thư đến:** `ResearchRouteBuilder` chỉnh sửa các tuyến
  phê duyệt lồng nhau có điều kiện và các giai đoạn người xét duyệt (`createResearchRoute`,
  `researchRouteError`); `ResearchReviewDashboard` và `ResearchReviewInsights`
  lọc các cửa sổ xét duyệt trực tiếp (giới hạn số lần tải trang đồng thời tối đa là 2 cho mỗi
  lượt truy cập và gộp các lần làm mới ở cuối), điều hướng từ các thanh xu hướng đến tài liệu
  tương ứng và xuất các báo cáo CSV/JSON được cấp quyền (`exportReviewOverview`,
  `researchReviewMetrics`); `ResearchNotificationCenter` và `ResearchInbox`
  hiển thị các mục hộp thư đến cá nhân và đồng bộ hóa xác nhận đã đọc qua Netron.

```tsx
import {
  createResearchArticle,
  createResearchQuoteMapper,
  type ResearchChange,
  type ResearchRevision,
} from '@omnitron-dev/prism/components/research';
import {
  openResearchDraft,
  ResearchDraftConflictError,
  createResearchRoute,
  type ResearchDraftScope,
  type ResearchRouteDesigner,
} from '@omnitron-dev/prism/components/research-editor';
import { validateKnowledgeGraph, type KnowledgeGraphData } from '@omnitron-dev/prism/components/knowledge-graph';

export function inspectManuscript(
  base: ResearchRevision,
  next: ResearchRevision,
  changes: readonly ResearchChange[],
  designer: ResearchRouteDesigner,
  graph: KnowledgeGraphData,
) {
  const article = createResearchArticle(next.source, { documentId: 'paper-1' });
  const quoteMapper = createResearchQuoteMapper(base, next, changes);
  const route = createResearchRoute(designer);
  validateKnowledgeGraph(graph); // throws on invalid entities or relation references
  return { pages: article.pages.length, quoteMapper, route };
}

export async function loadOfflineDraft(scope: ResearchDraftScope) {
  try {
    return await openResearchDraft(scope);
  } catch (err) {
    if (err instanceof ResearchDraftConflictError) return null;
    throw err;
  }
}
```
