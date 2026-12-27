---
id: "vi/omnitron/automation"
slug: "/vi/docs/omnitron/automation"
title: "Tự động hóa Xec"
description: "Biên soạn, rà soát, thực thi và kiểm tra các pipeline Xec có giới hạn thông qua Console và CLI."
locale: "vi"
canonicalId: "omnitron/automation"
canonicalSha256: "441c5a8af56832b5"
---

# Tự động hóa Xec {#xec-automation}

Sử dụng **Pipelines** trong Console để tạo tác vụ tự động hóa, rà soát mã nguồn và các đích thực thi, chạy kèm tham số và kiểm tra từng bước. Các định nghĩa thuộc về daemon. Từ phiên bản 0.4.13, khi chọn một dự án hoặc stack, hệ thống sẽ hiển thị các định nghĩa có bước phát hành hoặc triển khai nhắm tới nó. Các lượt chạy sử dụng những đích được ghi nhận tại thời điểm tiếp nhận (admission). Workspace Omnitron bao gồm các định nghĩa chỉ dùng shell và các lượt chạy cũ không có đích được ghi lại. Backend kiểm tra quyền hạn của người vận hành trên mọi thao tác. CLI gọi cùng dịch vụ `OmnitronPipelines`. Omnitron quản lý thẩm quyền, trạng thái lượt chạy bền vững và phần hiển thị; `@xec-sh/ops` quản lý đồ thị thực thi, cơ chế thử lại và hủy bỏ; `@xec-sh/core` quản lý việc thực thi tiến trình cục bộ và qua SSH.

Trình thực thi này dành cho các quản trị viên đáng tin cậy. Một tiến trình con tách biệt giúp ngăn script làm tắc nghẽn event loop JavaScript của daemon, nhưng **không** cô lập (sandbox) hệ thống tệp, mạng hay đặc quyền hệ điều hành của script đó. Không cấp socket daemon cục bộ hoặc trình thực thi này cho một agent không đáng tin cậy. Xem [thiết kế tích hợp agent](./agents.md).

Trong Omnitron 0.4.15, trình chỉnh sửa phụ thuộc trên Console cho phép bạn kết nối các bước trong pipeline và rà soát các bước tiền nhiệm bằng bàn phím. Nó lưu cùng các cạnh `dependsOn` mà CLI đọc, và máy chủ sẽ kiểm tra đồ thị trước khi lưu. Các tiêu chí chấp nhận cho những thao tác luồng công việc bổ sung và cơ chế chờ bền vững nằm trong [hợp đồng runtime luồng công việc](./workflow-runtime.md).

Đối với các sự kiện dung lượng đĩa, ngưỡng cảnh báo, thông báo cục bộ và chuyển giao tác vụ cho một thành viên Studio, hãy mở **Flows**. Một flow có thể yêu cầu rà soát hoặc khởi chạy một pipeline chỉ phát hành đã được phê duyệt. [Luồng sự kiện](./flows.md)

## Tác vụ tự động hóa đầu tiên {#first-automation}

Lưu nội dung sau thành `inspect.json`, thay thế thư mục làm việc bằng một thư mục dự án hiện có:

```json
{
  "name": "inspect-runtime",
  "description": "Inspect a runtime before planning a change",
  "steps": [
    {
      "name": "runtime",
      "kind": "xec",
      "cwd": "/srv/projects/example",
      "timeout": 30000,
      "run": "const label: string = String(params.label ?? 'runtime'); console.log(label); await $target`node --version`;"
    }
  ]
}
```

```bash
omnitron pipeline save inspect.json
omnitron pipeline list
omnitron pipeline run <pipeline-id> --params-file parameters.json
omnitron pipeline status <run-id> --output
omnitron pipeline status <run-id> --json
omnitron pipeline cancel <run-id>
```

`parameters.json` chứa một đối tượng JSON, ví dụ `{"label":"candidate"}`. Hãy giữ các tệp tham số riêng tư bên ngoài hệ thống quản lý phiên bản. Giá trị tham số được truyền dưới dạng dữ liệu và được hiển thị là `[provided]` trong lịch sử chạy. Điều này không làm cho việc cố tình in ra hoặc sao chép bí mật trở nên an toàn.

Mọi lệnh pipeline đều hỗ trợ cờ toàn cục `--json` hoặc `OMNITRON_OUTPUT=json`. Các yêu cầu thành công xuất ra một đối tượng `{ok: true, data: ...}` trên stdout; các yêu cầu thất bại xuất ra `{ok: false, error: ...}` trên stderr. Một yêu cầu kiểm tra trạng thái cho lượt chạy bị lỗi, bị hủy hoặc bị gián đoạn vẫn trả về bản ghi của nó, kèm mã thoát 1.

Để cập nhật một tác vụ tự động hóa hiện có mà không thay thế danh tính hoặc lịch sử chạy của nó, trước tiên hãy kiểm tra định nghĩa và `revision` trong `omnitron --json pipeline list`, sau đó chạy:

```bash
omnitron pipeline save inspect.json --id <pipeline-id> --expected-revision <reviewed-sha256>
```

Thao tác cập nhật so sánh `revision` đó bên trong một giao dịch cơ sở dữ liệu. Nếu có người chỉnh sửa khác đã thay đổi định nghĩa, thao tác lưu sẽ thất bại mà không ghi đè công việc của họ. Console gửi đi `revision` đã tải khi trình chỉnh sửa được mở và giữ lại bản nháp của bạn khi xảy ra xung đột. Hãy mở lại định nghĩa hiện tại và đối chiếu cả hai chỉnh sửa trước khi lưu lại. Nên ưu tiên dùng ID khi tên có thể gây nhầm lẫn.

## Yêu cầu bền vững {#durable-requests}

**Khả dụng từ Omnitron 0.4.13.**
Hãy cập nhật đồng thời controller và các client trước khi sử dụng các lệnh này.
Các client mới yêu cầu `prepareRun` và `startRun`; chúng không âm thầm quay lui về
endpoint thực thi không bất biến (non-idempotent) của daemon cũ hơn.

```bash
omnitron pipeline run <pipeline-id> --prepare --run-id <uuid-v4> --params-file parameters.json --json
omnitron pipeline start <run-id> --expected-digest <review-digest> --params-file parameters.json
omnitron pipeline status <run-id> --json
```

Sử dụng `omnitron pipeline start` để tiếp nhận một yêu cầu đã lưu. Hãy tạo và lưu giữ
UUID trước khi điều phối. Bước chuẩn bị lưu một yêu cầu ở trạng thái
`awaiting-review`, gắn với `revision` của định nghĩa và một cam kết khóa riêng tư
đối với các tham số của nó. Bước này không thực thi lệnh nào và không chiếm worker nào. Đọc
`review.digest` từ bản ghi đó, rà soát định nghĩa, sau đó khởi chạy cùng ID đó
với digest đó và cùng các tham số. Các giá trị tham số được cung cấp lại;
chúng không được sao chép vào bản ghi tiếp nhận. Một quản trị viên khác có thể phê duyệt
yêu cầu này; biên nhận sẽ phân biệt `triggeredBy` với `startedBy`.

Console sử dụng trình tự tương tự: **Run → Prepare request → Run automation**.
Đóng hộp thoại sẽ giữ lại yêu cầu đang chờ trong lịch sử. Mở lại yêu cầu bằng
**Review request**, hoặc hủy bỏ nó mà không khởi chạy tác vụ. MCP cung cấp các thao tác tương tự là
`pipeline.prepare`, `pipeline.start` và `pipeline.status`. Đây vẫn là
các công cụ quản trị, không phải sandbox cho các agent không đáng tin cậy.

Một thao tác cập nhật cơ sở dữ liệu có điều kiện chỉ tiếp nhận yêu cầu đúng một lần. Nếu phản hồi bị mất, hãy truy vấn
ID của yêu cầu hoặc lặp lại `start` với cùng digest và tham số. Biên nhận đã hoàn tất
vẫn có thể khôi phục sau khi daemon khởi động lại. Việc lặp lại yêu cầu với
một pipeline, revision hoặc bộ tham số khác sẽ bị từ chối. Một định nghĩa đã chỉnh sửa
sẽ làm mất hiệu lực bản rà soát chưa khởi chạy; hãy chuẩn bị một yêu cầu mới cho định nghĩa mới.

Các dự án phát hành đã đăng ký có giới hạn hai lượt chạy trong tổng giới hạn tám lượt chạy
của daemon. Các pipeline shell và TypeScript không gắn phạm vi dự án chia sẻ riêng một hạn mức hai lượt chạy.
Một yêu cầu đang chờ rà soát không giữ slot, vì vậy dự án khác có thể hoàn thành độc lập.
Khi bị từ chối do quá tải, yêu cầu ban đầu vẫn ở trạng thái chờ rà soát; hệ thống không
tạo lệnh thay thế hay âm thầm đưa một tác vụ không giới hạn vào hàng đợi.

## Tiếp tục một đồ thị bị gián đoạn {#continue-an-interrupted-graph}

Nhánh phát triển `main` lưu giữ riêng tư chính xác định nghĩa đã được tiếp nhận. Việc thay đổi
tác vụ tự động hóa có thể chỉnh sửa không làm thay đổi một lượt chạy hiện có. Sau khi xảy ra gián đoạn:

```bash
omnitron pipeline status <run-id> --json
omnitron pipeline reconcile <run-id> --json
omnitron pipeline resume <run-id> --expected-digest <recovery-digest> --params-file parameters.json
```

`omnitron pipeline reconcile` kiểm tra bằng chứng từ phía nhận; `omnitron pipeline resume` tiếp tục từ một điểm kiểm tra đã được rà soát.
`recovery` liệt kê các bước `completed`, `pending` và `blocked`. Hãy đọc `digest` hiện tại của nó
trước khi tiếp tục. Các bước đã xác nhận sẽ không bao giờ chạy lại. Các bước chưa có bản ghi
điều phối được lưu bền vững sẽ tiếp tục trong đồ thị Xec hiện có. Các thao tác shell,
TypeScript và entry đã biên dịch mà đã khởi chạy nhưng chưa rõ hệ quả sẽ chặn việc tiếp tục;
không có thao tác “ép thành công” không an toàn nào. Quá trình đối chiếu chỉ đọc ở phía
nhận và chỉ cập nhật bằng chứng cục bộ. Hãy cung cấp các tham số ban đầu;
cam kết riêng tư đã lưu sẽ từ chối các giá trị khác. Việc lặp lại cùng một lệnh tiếp tục
sẽ trả về biên nhận hiện có của nó. Một điểm kiểm tra đã lỗi thời sẽ bị từ chối.

Console cung cấp **Inspect remote receipts** và **Continue remaining steps** trong
phần chi tiết lượt chạy. MCP sử dụng `pipeline.reconcile` và `pipeline.resume` với cùng
các bước kiểm tra rà soát và thẩm quyền. Đây là cơ chế khôi phục theo ranh giới bước, không phải tiếp tục
ngăn xếp JavaScript hay các script tùy ý từ giữa chừng. Lịch sử định nghĩa không đóng băng
một thư mục làm việc tùy ý. Các bước phát hành đã niêm phong vẫn giữ bước xác minh payload
riêng. Cơ chế chống trùng lặp kết thúc khi lịch sử trạng thái cuối bị xóa.

## Đối chiếu một lần triển khai từ xa {#reconcile-a-remote-deployment}

Một bước triển khai gọi vòng đời stack thông thường của ProjectService, bao gồm
các bước kiểm tra phát hành, khóa và giao vận node. Hãy lấy digest của release manifest
và bản rà soát bảo toàn từ luồng công việc stack thông thường trước khi lưu bước này:

```json
{
  "name": "deploy-test",
  "kind": "deploy",
  "target": {
    "project": "sample",
    "stack": "test",
    "releaseId": "candidate",
    "manifestSha256": "<64-character-manifest-sha256>",
    "review": "<64-character-stack-preservation-review>"
  }
}
```

Thay thế cả hai giá trị giữ chỗ digest bằng các giá trị đã được rà soát. Đích phải là một stack từ xa
hoặc stack cụm. Các ghi đè shell, môi trường, thư mục làm việc và thử lại đều
bị cấm: cơ chế triển khai gốc sở hữu các phần đó. Sử dụng trình chỉnh sửa JSON nâng cao
hoặc `pipeline save`; trình chỉnh sửa trực quan sẽ bảo toàn đích.

Trước khi điều phối, lượt chạy lưu bền vững tập hợp node/ứng dụng/artifact dự kiến.
Sau khi mất phản hồi, quá trình đối chiếu đọc các biên nhận **verified-launch** mới nhất
từ mọi replica dự kiến. Nó kiểm tra các bản phát hành của producer và consumer, manifest,
artifact, bằng chứng cây cài đặt và trạng thái ứng dụng đang chạy. Các replica bị thiếu,
vị trí triển khai bị thay đổi, payload bị sửa đổi và các node không thể truy cập đều giữ trạng thái chưa xác nhận.
Chỉ riêng bản phát hành được chọn và các tệp trên đĩa không thể xác nhận một lần triển khai đang chạy.

Một quan sát khớp sẽ có cơ sở là `observed-target`: bản phát hành mong muốn hiện
đang chạy, nhưng điều này không chứng minh yêu cầu nào đã khởi chạy nó hoặc các tác động nghiệp vụ
tùy ý đã thành công. Quá trình đối chiếu không bao giờ triển khai lại. Khi mọi biên nhận
đều khớp, hãy rà soát recovery digest mới và tiếp tục các bước phụ thuộc. Việc hủy bỏ
sẽ dừng các bước sau đó và chờ một thao tác gốc đã điều phối trước đó ổn định;
nó không đảo ngược lần triển khai. Điều phối outbox liên controller, đối chiếu
connector tùy ý và tác động nghiệp vụ đúng-một-lần vẫn nằm ngoài phạm vi.

## Các bước và đích thực thi {#steps-and-targets}

| Trường | Ý nghĩa |
| --- | --- |
| `name` | Khóa đồ thị duy nhất, 1–80 chữ cái, chữ số, `_`, `.` hoặc `-` |
| `kind` | Mặc định là `shell`; `xec` cho TypeScript; `release` cho entry đã biên dịch được ghim; `deploy` cho stack từ xa đã rà soát |
| `run` | Mã nguồn shell hoặc script TypeScript; không có đối với bước release/deploy |
| `target` | Release: dự án, stack, ứng dụng, artifact và entry; deploy: dự án, stack, ID phát hành, manifest và bản rà soát bảo toàn |
| `args` | Chỉ dành cho bước release: các chuỗi đối số nguyên văn |
| `cwd` | Thư mục làm việc hiện có; các lệnh import module phân giải tương đối theo thư mục này |
| `nodeId` | ID node đã đăng ký; bỏ trống hoặc dùng `local` sẽ chọn máy cục bộ |
| `dependsOn` | Tên các bước phải hoàn thành trước |
| `timeout` | Thời hạn của bước tính bằng mili giây; mặc định năm phút, tối đa 24 giờ |
| `retries` | Số lần thử lại bổ sung, 0–5; chỉ sử dụng với các thao tác có thể lặp lại |
| `env` | Các biến môi trường tường minh |
| `condition` | Một biểu thức tham số ngắn gọn, chẳng hạn như `params.enabled` hoặc `params.stage == 'test'` |

Một script Xec nhận `params`, `$` cho các lệnh cục bộ và `$target` cho đích đã chọn. TypeScript chạy trong một tiến trình con cục bộ; việc chọn một node từ xa không di chuyển trình thông dịch đó sang node. Hãy dùng `$target` cho các lệnh từ xa. Máy chủ phân giải thông tin xác thực SSH từ sổ đăng ký node và vault, đồng thời yêu cầu khóa máy chủ đáng tin cậy. Trình duyệt không bao giờ nhận thông tin xác thực.

Các bước shell nhận tham số dưới dạng JSON `OMNITRON_PARAMS`. Việc thay thế trực tiếp trong mã nguồn bằng `{{parameter}}` sẽ bị từ chối. Các điều kiện không được hỗ trợ và trình kích hoạt cron/webhook sẽ bị từ chối thay vì bị bỏ qua âm thầm; phiên bản phát hành này hỗ trợ các trình kích hoạt thủ công. Xec xác thực toàn bộ đồ thị phụ thuộc trước khi bất kỳ bước nào thực thi.

Từ Omnitron 0.3.5 với Xec Ops 0.11.4, các bước shell qua SSH nhận được môi trường đã khai báo và `OMNITRON_PARAMS`. Các callback cục bộ vẫn có thể đọc môi trường của controller. Hãy cấu hình thông tin xác thực và đường dẫn trên node sở hữu chúng.

## Thực thi một bản phát hành được ghim {#execute-a-pinned-release}

Sử dụng `kind: 'release'` khi một tác vụ phải chạy một thành phần đã biên dịch của một bản phát hành ứng dụng đã cài đặt. Định nghĩa sẽ ghim một artifact của producer và một entry tương đối theo gói. Omnitron xác minh bản cài đặt được chọn và sử dụng Node của execution owner thường trú thông qua bộ thực thi Xec hiện có. Định nghĩa không chứa đường dẫn cài đặt vật lý hoặc đường dẫn trình thông dịch.

Bên gọi đang chạy tại entry khởi chạy đã biên dịch được đăng ký của nó có thể lấy danh tính producer thông qua runtime API công khai:

```ts
import { verifyInstalledRuntime } from '@omnitron-dev/omnitron/runtime';
import type { PipelineDef } from '@omnitron-dev/omnitron/dto/services';

const runtime = await verifyInstalledRuntime(new URL(import.meta.url));
if (runtime.state !== 'verified') throw Error(runtime.reason);
const definition: PipelineDef = {
  name: 'publish-results',
  steps: [{
    name: 'publish',
    kind: 'release',
    target: {
      project: 'sample', stack: 'tools', app: 'publisher',
      artifact: runtime.producer,
      entry: 'dist/publish.js',
    },
    cwd: '/srv/sample-output',
    args: ['--checked'],
    timeout: 180000,
    retries: 0,
  }],
};
```

`artifact` ghi nhận `releaseId`, `manifestSha256`, `artifactSha256`, `producerApp`, `projectCommit` và `frameworkCommit`. Một artifact được nhập vẫn giữ nguyên producer của nó; lượt chạy ghi nhận riêng bản phát hành consumer đã chọn. Entry phải là một thành phần JavaScript đã biên dịch vật lý thuộc cùng một closure đã được xác minh. Các đối số là phần tử mảng nguyên văn; các tham số vẫn ở dạng JSON trong `OMNITRON_PARAMS`.

Hãy chuẩn bị và chọn bản phát hành thông qua vòng đời stack thông thường trước khi tiếp nhận pipeline. Quá trình tiếp nhận kiểm tra lại bản cài đặt, danh tính nguồn, bản phát hành đã chọn, khai báo, môi trường và liên kết native owner trước mỗi lần thử. Quá trình này không cài đặt hoặc chuẩn bị artifact bị thiếu, không cấp phát hạ tầng, không thay đổi lựa chọn bản phát hành hay khởi động ứng dụng. Hợp đồng này hỗ trợ các stack cục bộ có chủ sở hữu độc lập; các đích phát hành từ xa sẽ bị từ chối. Nó giữ nguyên owner đã được tiếp nhận trong suốt lượt chạy. Việc xác minh toàn bộ lặp đi lặp lại có thể tốn kém đối với các closure lớn.

Sử dụng các lệnh lưu/chạy pipeline thông thường hoặc trình chỉnh sửa Advanced JSON của Console. Việc lưu vẫn giữ nguyên đích và các đối số. Việc thay đổi owner có thể thay đổi bản cài đặt vật lý đã được xác minh mà không làm thay đổi định nghĩa logic, ID hay lịch sử; việc chọn một producer khác đòi hỏi một bản cập nhật có xem xét tường minh. Chi tiết lượt chạy hiển thị theo từng lần thử các thông tin: artifact, cây cài đặt, tệp thực thi, đích, vòng đời native owner, ID tiến trình và dấu vân tay môi trường. Các giá trị môi trường không được sao chép vào bằng chứng đó.

Bước phát hành không thể đặt `PATH`, `NODE_OPTIONS` hoặc `NODE_PATH`. Ứng dụng đã được xác minh sẽ cung cấp các tùy chọn Node chỉ dành cho tài nguyên của nó. Các điều khiển trình nạp `LD_*` và `DYLD_*` được kế thừa hoặc khai báo đều bị từ chối; đường dẫn thư viện Linux chỉ được suy ra từ closure đã xác minh. `cwd` phải là một thư mục vật lý tuyệt đối, và đầu ra của ứng dụng phải nằm bên ngoài bản cài đặt bất biến.

## Xem xét và thẩm quyền {#review-and-authority}

Mọi phương thức pipeline công khai đều yêu cầu quyền `admin`. Khi gọi lệnh, hệ thống xác thực lại phiên làm việc của người dùng, bao gồm cả vai trò tài khoản hiện tại. Các thao tác thay đổi nhạy cảm phải ghi một audit intent trước khi có hiệu lực; nếu việc ghi kiểm toán thất bại, thao tác sẽ bị từ chối. Unix socket chỉ dành cho chủ sở hữu vẫn là một giao diện quản trị được ủy quyền bởi hệ điều hành.

Phần xem xét lượt chạy hiển thị mã nguồn, tên và ID đích, thư mục làm việc, các phụ thuộc, số lần thử lại, điều kiện và môi trường. Hãy mở rộng từng bước trước khi tiếp nhận.

Định nghĩa mang một giá trị `revision` SHA-256. Console gửi lên revision được hiển thị để xem xét; CLI tải định nghĩa đã chọn ngay trước khi tiếp nhận. Các bên gọi RPC và MCP trực tiếp phải cung cấp `expectedRevision` cho cả việc thực thi và cập nhật. Nếu mã nguồn, các đích, môi trường hoặc các trường định nghĩa được lưu trữ khác đã thay đổi, quá trình tiếp nhận sẽ thất bại trước khi chèn lượt chạy. Đây là cơ chế kiểm soát đồng thời lạc quan, không phải một quy trình phê duyệt nhiều người riêng biệt.

Lịch sử theo từng bước ghi lại bản tóm tắt (digest) của định nghĩa đã tiếp nhận, ID đích, tác nhân, số lần thử, thời gian, kết quả và stdout/stderr có giới hạn. Các lần tiếp nhận mới lưu giữ riêng định nghĩa đã tuần tự hóa để phục hồi tại ranh giới bước. Chúng không lưu trữ các thư mục làm việc tùy ý hay giải quyết các tác động bên ngoài không xác định.

## Nâng cấp các tích hợp hiện có {#upgrading-existing-integrations}

Hãy xem xét lại các định nghĩa đã lưu và các bên gọi của chúng khi nâng cấp hợp đồng pipeline:

- Tên bước là các định danh ổn định dài từ 1–80 ký tự gồm chữ cái, chữ số, dấu gạch dưới, dấu chấm hoặc dấu gạch nối. Hãy cập nhật các tham chiếu phụ thuộc khi đổi tên một bước.
- Các bên gọi RPC trực tiếp tải định nghĩa và gửi `revision` của nó dưới dạng `expectedRevision`. Trước khi cập nhật, hãy yêu cầu `conditionalUpdates: true` trong phản hồi đó; các daemon cũ hơn sẽ bỏ qua các trường yêu cầu bổ sung và không thể thực thi điều kiện tiên quyết khi cập nhật. Một bộ điều phối định kỳ nên ghim revision đã được xem xét và ngừng điều phối sau khi xảy ra xung đột cho đến khi người vận hành xem xét thay đổi; nó không được tự động chấp nhận một định nghĩa mới hơn.
- Thay thế việc nội suy mã nguồn bằng các tham số dữ liệu và loại bỏ các bộ mô tả trigger không được hỗ trợ. Các bộ lập lịch bên ngoài hiện có có thể tiếp tục điều phối các lượt chạy thủ công.
- Các tích hợp mới gắn với bản phát hành sử dụng `kind: 'release'` và danh tính artifact của producer. Owner sẽ phân giải tệp thực thi vật lý. Các định nghĩa shell hiện có dùng để so sánh đường dẫn tuyệt đối hoặc các giá trị `PATH` được tạo ra cần một bên gọi được xem xét riêng và một bản cập nhật định nghĩa có điều kiện tường minh; hợp đồng framework này không tự động viết lại chúng.

Xác thực các định nghĩa đã cập nhật trước khi bật điều phối định kỳ. Việc đăng ký lại một định nghĩa tách biệt với việc thực thi các bước triển khai hoặc xuất bản của nó.

Một ứng dụng định kỳ được ghim không tự động ghim các chương trình được khởi chạy bởi các bước shell. Hãy đóng gói các điểm vào chạy một lần cùng với ứng dụng và sử dụng đích phát hành cho các thành phần đã biên dịch đó. Giữ các thư mục dữ liệu có thể thay đổi ở vị trí riêng biệt. Bộ điều phối phải yêu cầu đích, đối số, môi trường và revision đã được xem xét. Việc chuyển sang một producer khác đòi hỏi một bản cập nhật định nghĩa có điều kiện tường minh; nó không được âm thầm chấp nhận một pipeline đã thay đổi hoặc biên dịch một trình trợ giúp từ bản checkout phát triển trong một lượt chạy sản xuất.

## Tiến trình và lỗi {#progress-and-failure}

Console hiển thị trạng thái từng bước riêng lẻ, thời gian đã trôi qua, số lần thử, mã thoát và đầu ra. Mở một lượt chạy để xem chi tiết; bảng lịch sử tải các bản tóm tắt mà không tải xuống toàn bộ đầu ra của mọi lượt chạy. Lần làm mới thất bại được hiển thị dưới dạng dữ liệu cũ. Trên các cửa sổ hẹp, phần chi tiết sử dụng toàn bộ khung nhìn và các đoạn mã/đầu ra dài vẫn nằm gọn trong vùng cuộn của chúng.

`omnitron pipeline cancel <run-id>` trước tiên ghi nhận trạng thái `cancelling`, gửi tín hiệu tới tác vụ đang hoạt động và chờ bộ thực thi kết thúc trước khi trả về trạng thái kết thúc. Các bước phụ thuộc sẽ không khởi chạy sau khi hủy. Việc khởi động lại daemon sẽ đánh dấu các lượt chạy chưa hoàn thành là `interrupted`; nó không bao giờ tự động phát lại các tác vụ. Hãy kiểm tra các tác động bên ngoài trước khi thử lại một lượt chạy bị gián đoạn.

Các lần thử phát hành lưu giữ bằng chứng thực thi ở trạng thái `prepared`, `started`, `completed` hoặc `unconfirmed`. Nếu quá trình thực thi đã bắt đầu nhưng không thể xác nhận được liên kết hoặc sự hoàn tất bền vững của nó, lần thử đó sẽ có trạng thái `unconfirmed` và việc thử lại tự động sẽ bị từ chối. Quá trình phục hồi đánh dấu các lần thử prepared/started chưa hoàn thành thành unconfirmed trong khi vẫn bảo toàn các lần thử đã hoàn thành. Việc thiếu xác nhận khởi tạo tiến trình không chứng minh rằng không có tác động nào xảy ra. Hãy kiểm tra các tác động trước khi chạy lại một cách tường minh. Bằng chứng từ owner là một quan sát, không phải một hợp đồng thuê tiến trình của hệ điều hành hay một cam kết thực thi chính xác một lần.

Các nhóm tiến trình cục bộ và các kênh Xec SSH cùng tham gia vào quá trình hủy. Một lệnh cố tình tách rời một tiến trình từ xa có thể tồn tại lâu hơn kênh SSH của nó; việc đóng kênh không phải là bằng chứng cho thấy mọi tác dụng phụ từ xa đã dừng lại. Hãy sử dụng các tác vụ Omnitron được quản lý hoặc một playbook có thể đảo ngược tường minh cho các dịch vụ chạy dài hạn.

## Quyền sở hữu SSH và các tác động không chắc chắn {#ssh-ownership-and-uncertain-effects}

Omnitron chịu trách nhiệm về ủy quyền, danh tính nút tin cậy, trạng thái tác vụ bền vững, kiểm toán và trình bày. Xec chịu trách nhiệm về xác thực SSH, xác minh máy chủ, tái sử dụng kết nối, kênh, SFTP, chuyển tiếp và hủy bỏ. Các ứng dụng phải sử dụng Xec API và các kiểu công khai thay vì nhập thư viện truyền tải của nó hoặc thêm một nhóm kết nối song song.

Xec 0.12 phân biệt `outcome-unknown` với một lỗi lệnh đã biết: việc mất phản hồi sau khi điều phối không chứng minh được liệu một tác vụ đã chạy hay chưa. Ranh giới thực thi từ chối phát lại tự động và trả ra `recoverable: false`. Hãy kiểm tra tác động từ xa hoặc đối soát biên nhận tác vụ trước khi thử lại một cách tường minh. Việc gián đoạn SFTP có thể để lại tệp đích chưa hoàn chỉnh; các trình trợ giúp tải lên/tải xuống không phải là các giao dịch triển khai nguyên tử. Mô hình tác vụ bền vững của Omnitron phải giữ nguyên sự phân biệt đó thông qua cả CLI lẫn Console.

[Danh sách kiểm tra phát hành](./release-readiness.md) phân biệt ứng viên mã nguồn đã xác minh này với hành vi của cụm máy đã cài đặt. Việc xuất bản phụ thuộc và kích hoạt phối hợp vẫn là các bước riêng biệt. Các ứng dụng hiện có không cần phụ thuộc trực tiếp vào lớp truyền tải SSH.

## Giới hạn tài nguyên {#resource-bounds}

| Tài nguyên | Giới hạn |
| --- | --- |
| Số bước trên mỗi định nghĩa | 32 |
| Số lượt chạy hoạt động trên mỗi daemon | 8 |
| Số bước đồng thời trên mỗi lượt chạy | 4 |
| Mã nguồn trên mỗi bước | 128 KiB |
| Tham số | 64 giá trị JSON vô hướng, tổng cộng 16 KiB |
| Đầu ra stdout/stderr được lưu giữ | 32 KiB trên mỗi luồng và bước |
| Yêu cầu lịch sử | Tối đa 200 bản tóm tắt |

Việc lưu trữ đầu ra được điều tiết và chờ đợi, áp dụng cơ chế áp lực ngược thay vì khởi tạo các thao tác ghi cơ sở dữ liệu không giới hạn. Luồng SSH của Xec tuân thủ áp lực ngược ghi và tránh việc thu thập không giới hạn lần thứ hai. Lịch sử báo cáo việc cắt bớt một cách tường minh. Các giá trị tham số/thông tin xác thực đã biết và các khối khóa riêng tư được che mờ; việc che mờ mang tính nỗ lực tối đa và không thay thế cho việc cô lập bí mật.

Daemon công bố các bộ đếm lượt chạy và biểu đồ phân phối thời lượng với nhãn giới hạn thông qua đường dẫn chỉ số Titan hiện có. Mã nguồn, tham số người dùng và ID lượt chạy không phải là nhãn chỉ số. Xem [Khả năng quan sát](./observability.md) để truy vấn tín hiệu và [Quyền truy cập Console](./access.md) để xem các quyền được cấp hiệu lực.
