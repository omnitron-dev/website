---
sidebar_position: 12
id: "vi/frontend/prism/research"
slug: "/vi/docs/frontend/prism/research"
title: "Không gian làm việc nghiên cứu"
description: "Tài liệu khoa học, trình soạn thảo khối và đồ thị tri thức định kiểu với chủ đề MUI dùng chung."
locale: "vi"
canonicalId: "frontend/prism/research"
canonicalSha256: "863dc2edd69d375b"
---

# Không gian làm việc nghiên cứu {#research-workspaces}

Prism cung cấp các thành phần có thể kết hợp độc lập cho các ứng dụng nghiên cứu:

| Thành phần | Import | Trách nhiệm |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison` | `@omnitron-dev/prism/components/research` | Kết xuất Markdown, phương trình, biểu đồ, bài viết nhiều trang được lập chỉ mục, bản so sánh phân trang và trích dẫn ánh xạ nguồn chính xác (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Soạn thảo khối khoa học, bảng biểu và phương trình LaTeX trực quan với cộng tác trực tiếp qua Netron (`ResearchCollaboration`, `createNetronResearchTransport`), bản nháp ngoại tuyến bền vững (`openResearchDraft`, `listResearchDrafts`), lịch sử phiên bản, thảo luận neo vị trí và đề xuất chỉnh sửa |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | Thiết kế quy trình xét duyệt nhiều giai đoạn có điều kiện (`createResearchRoute`, `researchRouteError`), kiểm tra số liệu phân tích và xu hướng xét duyệt (`exportReviewOverview`, `researchReviewMetrics`), và quản lý thông báo hộp thư đến cá nhân |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Kiểm tra thực thể, quan hệ định kiểu và vùng lân cận lồng nhau với điều hướng giữ tiêu điểm và cổng giới hạn |

Hãy import đường dẫn con `styles.css` tương ứng cho từng thành phần. Kết xuất chúng bên dưới chủ đề Prism của ứng dụng. Các nút bấm, trường tìm kiếm, hộp thoại chèn và menu khối đều sử dụng MUI, nên các tùy chỉnh ghi đè thành phần và thiết lập ngôn ngữ của ứng dụng cũng được áp dụng bên trong không gian làm việc.

`parseResearchMarkdown` nhận diện các phương trình nội dòng và phương trình khối mà không cần nạp trình kết xuất phương trình. Truyền `sourceProfile="docusaurus"` cho `ResearchDocument` hoặc `parseResearchMarkdown` khi kết xuất các tài liệu có khai báo neo tiêu đề `{#id}` tường minh, liên kết `#fragment` theo không gian tên và các hộp chú thích kiểu Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, hộp chú thích lồng nhau bằng cách thêm dấu hai chấm ở cặp ngoài, thẻ mở đơn lẻ không khớp theo nghĩa đen với giới hạn độ sâu được áp dụng trước khi làm phẳng, hàng rào mã nguyên vẹn bên trong code/toán học/HTML thô, và hộp chú thích ngay sau một chú thích HTML hoàn chỉnh hoặc thẻ `<div>` ghép cặp đơn giản; các khối HTML phức tạp yêu cầu một dòng trống; hồ sơ `'research'` mặc định xử lý tiêu đề theo nghĩa đen). Trình đọc và trình soạn thảo kết xuất thông qua phụ thuộc KaTeX đã khai báo của Prism; bộ phân tách từ vựng Markdown đi kèm sẵn với Prism. Ứng dụng sử dụng không cần ghi đè phiên bản trình kết xuất thứ hai. Biểu đồ được căn giữa tối đa theo chiều rộng tự nhiên và thu nhỏ xuống 75% trên màn hình hẹp trước khi cuộn ngang; các trình kết xuất tùy chỉnh có thể dùng chung cách định kích thước tương tự thông qua `diagramMediaStyle(viewBox, fit)` và `useDiagramFontRevision(fontFamily)` từ `@omnitron-dev/prism/components/doc-layout`.

## Một hệ thống trực quan thống nhất {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="vi" />

Màu sắc lấy từ `theme.palette`; bo góc của trình soạn thảo và đồ thị lấy từ `theme.shape.borderRadius`. Hãy ghi đè các giá trị này thông qua [chủ đề Prism](./theme.md), thay vì thêm CSS toàn cục cho `button` hoặc `input`. Các thành phần khoa học cũng cung cấp hai biến CSS kế thừa:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

Biến thứ nhất điều khiển các ranh giới cấu trúc. Biến thứ hai điều khiển tiêu điểm bàn phím và chỉ báo vị trí chèn của trình soạn thảo. Vùng chọn làm thay đổi màu sắc mà không làm xê dịch bố cục. Các nút, bộ điều khiển, cạnh của React Flow và chỉ mục có thể tìm kiếm đều kế thừa cùng một bảng màu. Các điều khiển canvas gốc vẫn nằm trong phạm vi của đồ thị.

`className` và `sx` cho phép tùy biến kết hợp theo từng thực thể. Các nhãn của đồ thị và trình soạn thảo đều có thể cấu hình; truyền một đối tượng `labels` để bản địa hóa các điều khiển của chúng. Vị trí `renderDetails` của đồ thị có thể chứa thông tin phiên bản và xác minh đặc thù của ứng dụng mà không gắn kết Prism với backend của ứng dụng đó.

## Tách biệt ngữ nghĩa tài liệu và tri thức {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="vi" />

`ResearchEditor` nhận vào `initialSource`. Callback `onChange` của nó trả về một `ResearchSnapshot`; hãy gọi `getSource()` để lấy chính xác mã nguồn hiện tại. Phương thức mệnh lệnh `ResearchEditorHandle.getSnapshot()` đọc cùng trạng thái đó, bao gồm cả giao dịch được gửi gần nhất. Nếu một bộ lọc ProseMirror từ chối giao dịch chỉnh sửa tài liệu, mã nguồn khối hoặc liên kết, trình soạn thảo sẽ phát ra sự kiện `source_rejected` và giữ hộp thoại chỉnh sửa mở nguyên với nội dung người dùng đã nhập. Hãy thay thế React key khi nạp một ấn bản khác, hoặc đối soát tường minh bản nháp hiện có trước khi thay thế. `readOnly` vô hiệu hóa việc chỉnh sửa trực tiếp trên bề mặt contenteditable.

Các widget khoa học đã đăng ký sử dụng các mục type/version tường minh. Một tài liệu không thể tự cấp quyền cho các widget thực thi mới. Các khối mã nguồn không được hỗ trợ vẫn được bảo toàn, và việc thay đổi sổ đăng ký widget của ứng dụng chủ không làm mất bản nháp.

`KnowledgeGraph` nhận `KnowledgeGraphData` với các định danh thực thể và quan hệ ổn định. Các quan hệ có cổng vào/ra theo thứ tự: chúng không bị làm phẳng thành các cạnh theo cặp tùy ý. Thành phần này xác thực các tham chiếu trước khi chiếu và giới hạn vùng lân cận hiển thị bằng `visibleBudget`. Các quan hệ bị lược bỏ được đếm một cách tường minh. Thao tác kéo thả thay đổi tọa độ trực quan thông qua `onLayoutChange`; nó không làm thay đổi quan hệ tri thức.

Các vai trò cạnh được đo lường và sắp đặt cùng nhau, với các hộp nhãn không chồng chéo và cũng tránh vùng bao của nút. Đường dẫn chấm nét giữ mối liên kết với các nhãn bị dịch chuyển; các vai trò lặp lại không bao giờ bị gộp chung. `edgeLabelGap` và `edgeLabelMaxWidth` cấu hình khoảng cách và xuống dòng. Thao tác vừa khung nhìn bao gồm cả phạm vi của nhãn. Nhấp vào một đường nối sẽ chọn quan hệ; thao tác kéo tiếp tục chỉ thay đổi tọa độ. Mở rộng đồ thị sẽ mở một hộp thoại toàn màn hình có tên trợ năng lấy từ tiêu đề đồ thị đang hiển thị (`labels.title`), và nhấn Escape hoặc Collapse sẽ khôi phục tiêu điểm bàn phím về nút Expand nội dòng (`labels.expand` / `labels.collapse`).

Ứng dụng chủ nắm quyền lưu trữ bền vững, phân quyền, chọn phiên bản và kiểm tra chứng minh. Một vùng chọn trực quan hay một phương trình được kết xuất không phải là chứng chỉ chứng minh. Hãy cung cấp trạng thái đã xác minh và chẩn đoán từ ứng dụng chủ thông qua `renderDetails` và các thành phần Prism thông thường.

## Phương trình tại chỗ {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="vi" />

Các phương trình nội dòng và phương trình hiển thị mở ngay bên trong tài liệu. Nhấp vào một phương trình, hoặc đi vào một phương trình nội dòng liền kề bằng phím mũi tên. `Ctrl/Command + Shift + M` chèn một phương trình nội dòng. `Escape` hoặc `Enter` quay trở lại tài liệu; `Shift + Enter` vẫn được giữ lại cho MathLive. Các phím mũi tên ở ranh giới điều hướng ra khỏi công thức. Một phương trình hiển thị không có văn bản lân cận nào truy cập được sẽ tạo ra một đoạn văn có thể chỉnh sửa khi thoát. Các chỉnh sửa công thức tham gia vào lịch sử hoàn tác/làm lại của tài liệu, bao gồm cả các chỉnh sửa từ trường mã nguồn LaTeX.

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

`math.labels` bản địa hóa các điều khiển của ứng dụng chủ; `math.locale` chọn ngôn ngữ cho MathLive. MathLive sử dụng một thiết lập ngôn ngữ và bàn phím ảo trên toàn tài liệu. Các trình soạn thảo trên cùng một trang nên dùng chung ngôn ngữ của ứng dụng. Ứng dụng chủ có thể cấu hình macro, phím tắt nội dòng và tổ hợp phím thông qua `math.options`. Đây là các thiết lập khởi tạo đáng tin cậy: hãy gắn kết lại ô nhập liệu để thay thế chúng. Văn bản tài liệu được nhập vào không bao giờ cung cấp cấu hình có thể thực thi.

`MathInput` cũng có thể được sử dụng độc lập. Cung cấp `value` và `onChange` có kiểm soát; trả về `false` sẽ từ chối chỉnh sửa một cách đồng bộ. `onExit` trả tiêu điểm lại cho ứng dụng chủ, và `onHistory` ủy quyền hoàn tác/làm lại cho lịch sử giao dịch của nó. `readOnly`, nhãn và giá trị vẫn mang tính phản ứng. Ứng dụng chủ nắm quyền lưu trữ bản nháp và giải quyết xung đột.

Bộ máy trực quan là [MathLive](https://mathlive.io/mathfield/guides/integration/), được nạp ở lần chỉnh sửa đầu tiên. Phông chữ được đóng gói cục bộ; thành phần này không nạp tài nguyên CDN, tệp âm thanh hay bộ máy tính toán. Các điều khiển MUI và màu sắc bàn phím kế thừa chủ đề Prism. Bộ làm sạch bảo toàn bố cục toán học, vùng nhận nhập liệu có thể chỉnh sửa và các biểu tượng SVG cục bộ đồng thời loại bỏ mã đánh dấu hoạt động và các tham chiếu tài nguyên bên ngoài. Nếu việc nạp giao diện trực quan thất bại, trường mã nguồn LaTeX vẫn sử dụng được.

Một khối không bị chạm tới giữ nguyên chính xác mã nguồn của nó, bao gồm cả ký tự kết thúc dòng. Một khối được chỉnh sửa được tuần tự hóa thành Markdown/LaTeX; các khối lân cận không bị chạm tới vẫn giữ nguyên từng byte. Siêu dữ liệu toán học không được hỗ trợ được giữ lại trong trình soạn thảo khối bảo toàn mã nguồn. Một ô trực quan trống được lưu tường minh dưới dạng `\placeholder{}`. Lỗi cú pháp vẫn hiển thị kèm theo mã nguồn của chúng. Các giới hạn đầu vào và tài liệu từ chối thay đổi một cách nguyên tử thay vì lưu một biểu thức bị cắt cụt.

Đây là việc chỉnh sửa ký hiệu. Nó không xác lập sự tương đương toán học, không xác thực chứng minh hay cấp chứng chỉ; các tác vụ đó thuộc về dịch vụ xác minh của ứng dụng chủ. Các giới hạn độ dài không thiết lập giới hạn thời gian cho mã LaTeX tùy ý hoặc các macro do người dùng tin cậy định nghĩa.

### Huy hiệu quan sát trong đồ thị tri thức {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` và `KnowledgeRelation` chấp nhận thuộc tính tùy chọn `badges: readonly KnowledgeBadge[]`. Mỗi huy hiệu có một `label` và một `tone` MUI tùy chọn (`default`, `info`, `success`, `warning`, `error`). Canvas và chỉ mục kết xuất cùng các thẻ chip MUI tự xuống dòng; văn bản huy hiệu tham gia vào tìm kiếm chỉ mục. Việc cập nhật các quan sát bảo toàn định danh đối tượng, vùng chọn và cấu trúc liên thuộc.

Huy hiệu là các quan sát do ứng dụng chủ cung cấp. Prism không suy diễn tính hợp lệ của chứng minh hay tính cập nhật của phụ thuộc từ một màu sắc, một quan hệ hay một bố cục thành công. Hãy tách biệt các chiều độc lập, ví dụ như `Judgment verified` và `Review dependencies`, và giữ nguyên định danh quan sát chính xác trong trình kiểm tra.

Sử dụng `useKnowledgeNavigation` từ `@omnitron-dev/prism/components/knowledge-graph` khi điều hướng các vùng lân cận lồng nhau (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) để tiêu điểm và giới hạn cổng lặp lại duy trì tính dự đoán được qua các lần chuyển đổi đồ thị. Cùng đường dẫn con đó xuất khẩu các tiện ích mô hình đồ thị `validateKnowledgeGraph`, `projectKnowledgeGraph`, `incidenceGraph` và `defaultKnowledgeGraphLabels` để xác thực và chiếu các khung nhìn giới hạn bên ngoài React.

## Cộng tác chỉnh sửa, bản nháp và quy trình xét duyệt {#collaborative-editing-and-reviews}

Khi kết hợp với [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx),
`@omnitron-dev/prism/components/research-editor` cung cấp các thành phần nguyên thủy trọn gói
cho việc cộng tác chỉnh sửa và xét duyệt xuất bản:

- **Cộng tác trực tiếp & bản nháp ngoại tuyến:** `CollaborativeResearchEditor` bọc
  `ResearchEditor` cùng với `ResearchCollaboration` và
  `createNetronResearchTransport`, truyền phát các chỉnh sửa theo vùng, vùng chọn của đồng nghiệp
  (`ResearchPeerSelection`), lịch sử phiên bản (`ResearchHistoryTransport`) và
  giải quyết xung đột ở cấp độ vùng (`ResearchMergePlan`), đồng thời lưu trữ
  bền vững các bản nháp ngoại tuyến thông qua `openResearchDraft` và `listResearchDrafts`
  (phát sinh `ResearchDraftConflictError` hoặc `ResearchDraftRevokedError` khi
  phiên làm việc bị xung đột đồng thời hoặc đã bị thu hồi).
- **Bài viết lớn, bảng biểu & công thức toán học trực quan:** `createResearchArticle` /
  `createResearchArticleAsync` lập chỉ mục các bản thảo khoa học kích thước lớn thành
  các trang có định vị nguồn (`ResearchArticle`, `ResearchComparison`,
  `createResearchQuoteMapper`, `researchArticleLimits`, `researchLimits`; khi truyền
  `signal` vào `createResearchArticleAsync`, hàm sẽ nhường một microtask
  trước lần phân tích cú pháp đồng bộ đầu tiên để các chỉnh sửa cùng lượt đã bị thay thế có thể bỏ qua công việc và
  xóa bộ đếm thời gian ngay lập tức khi hủy), trong khi `ResearchEditor` hỗ trợ chỉnh sửa
  xuyên suốt các trang bài viết, tái cấu trúc bảng trong TipTap và giữ nguyên bản nháp
  phương trình qua các lần lập lại chỉ mục.
- **Thảo luận, đề xuất & quy trình công việc:** `ResearchDiscussions`,
  `ResearchSuggestions`, `ResearchWorkflow` và `ResearchNotifications` kết nối
  các chuỗi thảo luận neo theo đoạn văn, lượt nhắc `@`-mentions, đề xuất thay đổi và trạng thái
  phê duyệt đa giai đoạn tới các lớp truyền tải RPC của Titan-Lumen.
- **Tuyến xét duyệt, phân tích & hộp thư đến:** `ResearchRouteBuilder` chỉnh sửa các tuyến
  phê duyệt lồng nhau có điều kiện và các giai đoạn người xét duyệt (`createResearchRoute`,
  `researchRouteError`); `ResearchReviewDashboard` và `ResearchReviewInsights`
  lọc các cửa sổ xét duyệt trực tiếp (giới hạn số lượt tải trang đồng thời tối đa 2 mỗi
  lần truy cập và gộp các lần làm mới nối tiếp), điều hướng từ các thanh xu hướng tới tài liệu
  tương ứng và xuất các báo cáo CSV/JSON được cấp quyền (`exportReviewOverview`,
  `researchReviewMetrics`); `ResearchNotificationCenter` và `ResearchInbox`
  hiển thị các mục hộp thư cá nhân và đồng bộ hóa xác nhận đã đọc qua Netron.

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
