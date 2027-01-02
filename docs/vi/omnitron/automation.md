---
id: "vi/omnitron/automation"
slug: "/vi/docs/omnitron/automation"
title: "Tự động hóa Xec"
description: "Soạn thảo, rà soát, thực thi và kiểm tra các pipeline Xec có giới hạn qua Console và CLI."
locale: "vi"
canonicalId: "omnitron/automation"
canonicalSha256: "680332c5fa682141"
---

# Tự động hóa Xec {#xec-automation}

Sử dụng **Pipelines** trong Console để tạo một quy trình tự động hóa, rà soát mã nguồn và các mục tiêu của nó, chạy kèm tham số và kiểm tra từng bước. Các định nghĩa thuộc về daemon. Kể từ phiên bản 0.4.13, khi chọn một dự án hoặc stack, hệ thống sẽ hiển thị các định nghĩa có bước phát hành hoặc triển khai nhắm tới đối tượng đó. Các lần chạy sử dụng những mục tiêu được ghi nhận tại thời điểm tiếp nhận. Không gian làm việc Omnitron bao gồm cả các định nghĩa chỉ dùng shell và các lần chạy cũ không lưu thông tin mục tiêu. Backend kiểm tra quyền hạn của người vận hành trên mọi thao tác. CLI gọi cùng dịch vụ `OmnitronPipelines`. Omnitron nắm quyền thẩm định, trạng thái chạy bền vững và phần trình bày; `@xec-sh/ops` quản lý đồ thị thực thi, cơ chế thử lại và hủy bỏ; `@xec-sh/core` đảm nhận thực thi tiến trình cục bộ và qua SSH.

Trình thực thi này dành cho các quản trị viên đáng tin cậy. Việc tách thành tiến trình con giúp một script không làm nghẽn vòng lặp sự kiện JavaScript của daemon, nhưng **không** cô lập (sandbox) hệ thống tệp, mạng hay các đặc quyền hệ điều hành của nó. Không cấp socket daemon cục bộ hoặc trình thực thi này cho tác nhân không đáng tin cậy. Xem [thiết kế tích hợp tác nhân](./agents.md).

Trong Omnitron 0.4.15, trình chỉnh sửa phụ thuộc trên Console cho phép bạn kết nối các bước pipeline và rà soát các bước tiền nhiệm bằng bàn phím. Trình này lưu đúng các cạnh `dependsOn` mà CLI đọc, và máy chủ kiểm tra đồ thị trước khi lưu. Tiêu chí chấp nhận cho các thao tác quy trình bổ sung và cơ chế chờ bền vững được nêu trong [hợp đồng runtime quy trình](./workflow-runtime.md).

Đối với sự kiện dung lượng đĩa, ngưỡng cảnh báo, thông báo cục bộ và chuyển giao tác vụ cho thành viên Studio, hãy mở **Flows**. Một flow có thể yêu cầu rà soát hoặc khởi chạy một pipeline chỉ-phát-hành đã được phê duyệt sẵn. [Luồng sự kiện](./flows.md)

## Tự động hóa đầu tiên {#first-automation}

Lưu nội dung sau thành `inspect.json`, thay thư mục làm việc bằng một thư mục dự án hiện có:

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
omnitron pipeline check inspect.json
omnitron pipeline save inspect.json
omnitron pipeline list
omnitron pipeline show <pipeline-id>
omnitron pipeline run <pipeline-id> --params-file parameters.json
omnitron pipeline status <run-id> --output
omnitron pipeline status <run-id> --json [--shell-receipt [sha256]]
omnitron pipeline cancel <run-id>
```

Các lệnh pipeline chuyên biệt bổ sung bao gồm
`omnitron pipeline physical-restore <verifyRunId> <project> <stack>` và
`omnitron pipeline qualify-recovery <verifier> <input>` để xác minh bản sao lưu
và thẩm định khôi phục khi di chuyển dữ liệu.

`parameters.json` chứa một đối tượng JSON, ví dụ `{"label":"candidate"}`. Hãy giữ các tệp tham số riêng tư bên ngoài hệ thống quản lý phiên bản. Giá trị tham số được truyền dưới dạng dữ liệu và hiển thị thành `[provided]` trong lịch sử chạy. Điều này không làm cho việc cố tình in ra hoặc sao chép bí mật trở nên an toàn.

Mọi lệnh pipeline đều hỗ trợ cờ toàn cục `--json` hoặc `OMNITRON_OUTPUT=json`. Các yêu cầu thành công xuất một đối tượng `{ok: true, data: ...}` ra stdout; các yêu cầu thất bại xuất `{ok: false, error: ...}` ra stderr. Yêu cầu kiểm tra trạng thái cho một lần chạy bị lỗi, bị hủy hoặc bị gián đoạn vẫn trả về bản ghi của nó, kèm mã thoát 1.

Để cập nhật một tự động hóa hiện có mà không thay thế danh tính hay lịch sử chạy của nó, trước tiên hãy xem định nghĩa và `revision` của nó trong `omnitron --json pipeline list`, sau đó chạy:

```bash
omnitron pipeline save inspect.json --id <pipeline-id> --expected-revision <reviewed-sha256>
```

Thao tác cập nhật đối chiếu `revision` đó bên trong một giao dịch cơ sở dữ liệu. Nếu một người chỉnh sửa khác đã thay đổi định nghĩa, thao tác lưu sẽ thất bại mà không ghi đè công việc của họ. Console gửi `revision` đã tải khi mở trình chỉnh sửa và giữ lại bản nháp của bạn khi xảy ra xung đột. Hãy mở lại định nghĩa hiện tại và hợp nhất cả hai chỉnh sửa trước khi lưu lại. Ưu tiên dùng ID khi tên có thể gây nhầm lẫn.

## Yêu cầu bền vững {#durable-requests}

**Khả dụng từ Omnitron 0.4.13.**
Hãy cập nhật đồng bộ bộ điều khiển và các client trước khi sử dụng các lệnh này.
Các client mới yêu cầu `prepareRun` và `startRun`; chúng không âm thầm quay về
endpoint thực thi không lũy đẳng của một daemon cũ hơn.

```bash
omnitron pipeline run <pipeline-id> --prepare --run-id <uuid-v4> --params-file parameters.json --json
omnitron pipeline start <run-id> --expected-digest <review-digest> --params-file parameters.json
omnitron pipeline status <run-id> --json
```

Dùng `omnitron pipeline start` để tiếp nhận một yêu cầu đã lưu. Tạo và giữ lại
UUID trước khi điều phối. Bước chuẩn bị lưu một yêu cầu ở trạng thái
`awaiting-review`, gắn với `revision` của định nghĩa và một cam kết khóa riêng tư
đối với các tham số của nó. Bước này không thực thi lệnh nào và không chiếm worker. Đọc
`review.digest` từ bản ghi đó, rà soát định nghĩa, sau đó khởi chạy đúng ID đó
với digest và các tham số tương ứng. Giá trị tham số được cung cấp lại; chúng
không được sao chép vào bản ghi tiếp nhận. Một quản trị viên khác có thể phê duyệt
yêu cầu; biên nhận phân biệt `triggeredBy` với `startedBy`.

Console sử dụng cùng trình tự: **Run → Prepare request → Run automation**.
Đóng hộp thoại sẽ giữ lại yêu cầu đang chờ trong lịch sử. Mở lại bằng
**Review request**, hoặc hủy bỏ mà không bắt đầu thực thi. MCP cung cấp các thao tác
`pipeline.prepare`, `pipeline.start` và `pipeline.status` tương ứng. Đây vẫn là
các công cụ quản trị, không phải sandbox cho các tác nhân không đáng tin cậy.

Một cập nhật cơ sở dữ liệu có điều kiện chỉ nhận quyền thực thi yêu cầu một lần. Nếu phản hồi bị mất, hãy truy vấn
ID của nó hoặc lặp lại `start` với cùng digest và tham số. Biên nhận đã hoàn tất
vẫn có thể khôi phục sau khi daemon khởi động lại. Việc lặp lại yêu cầu với
một pipeline, `revision` hoặc bộ tham số khác sẽ bị từ chối. Một định nghĩa đã chỉnh sửa
sẽ làm mất hiệu lực bản rà soát chưa khởi chạy; hãy chuẩn bị yêu cầu mới cho định nghĩa mới.

Các dự án phát hành đã đăng ký có giới hạn hai lần chạy trong tổng giới hạn tám lần chạy
của daemon. Các pipeline shell và TypeScript không gắn phạm vi dùng chung một ngân sách hai lần chạy riêng.
Một yêu cầu đang chờ rà soát không giữ slot nào, nên dự án khác vẫn có thể hoàn tất độc lập.
Việc từ chối do vượt quá công suất sẽ giữ nguyên yêu cầu gốc ở trạng thái chờ rà soát; nó không
tạo lệnh thay thế hay âm thầm đưa vào hàng đợi một tác vụ không giới hạn.

## Tiếp tục đồ thị bị gián đoạn {#continue-an-interrupted-graph}

Omnitron lưu giữ riêng tư chính xác định nghĩa đã được tiếp nhận. Việc thay đổi
tự động hóa có thể chỉnh sửa không làm thay đổi một lần chạy đã tồn tại. Sau khi bị gián đoạn:

```bash
omnitron pipeline status <run-id> --json
omnitron pipeline reconcile <run-id> --json
omnitron pipeline resume <run-id> --expected-digest <recovery-digest> --params-file parameters.json
```

`omnitron pipeline reconcile` kiểm tra bằng chứng từ phía bộ nhận; `omnitron pipeline resume` tiếp tục từ một checkpoint đã rà soát.
`recovery` liệt kê các bước `completed`, `pending` và `blocked`. Hãy đọc `digest`
hiện tại của nó trước khi tiếp tục. Các bước đã được xác nhận sẽ không bao giờ chạy lại. Các bước chưa có
bản ghi điều phối được lưu bền vững sẽ tiếp tục trong đồ thị Xec hiện có. Các thao tác shell,
TypeScript và compiled-entry đã bắt đầu nhưng chưa rõ tác động sẽ chặn việc tiếp tục;
không có thao tác "ép thành công" thiếu an toàn nào. Đối soát chỉ đọc tại
bộ nhận và chỉ cập nhật bằng chứng cục bộ. Hãy cung cấp đúng các tham số ban đầu;
cam kết riêng tư đã lưu sẽ từ chối các giá trị khác. Lặp lại cùng thao tác resume
sẽ trả về biên nhận hiện có. Một checkpoint lỗi thời sẽ bị từ chối.

Console cung cấp **Inspect remote receipts** và **Continue remaining steps** trong
chi tiết lần chạy. MCP sử dụng `pipeline.reconcile` và `pipeline.resume` với cùng
các kiểm tra rà soát và thẩm quyền. Đây là khôi phục ở ranh giới bước, không phải tiếp tục giữa chừng
ngăn xếp JavaScript hay các script tùy ý. Lịch sử định nghĩa không đóng băng
một thư mục làm việc tùy ý. Các bước phát hành được niêm phong giữ nguyên cơ chế xác minh
payload riêng. Việc khử trùng lặp kết thúc khi lịch sử ở trạng thái kết thúc bị xóa.

## Đối soát triển khai từ xa {#reconcile-a-remote-deployment}

Một bước triển khai gọi vòng đời stack ProjectService thông thường, bao gồm
các bước kiểm tra phát hành, khóa và truyền tải nút. Hãy lấy digest của manifest phát hành
và bản rà soát bảo toàn từ quy trình stack thông thường trước khi lưu bước này:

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

Thay thế cả hai placeholder digest bằng các giá trị đã rà soát. Mục tiêu phải là một stack
từ xa hoặc cụm. Cấm ghi đè shell, biến môi trường, thư mục làm việc và số lần thử lại:
cơ chế triển khai gốc chịu trách nhiệm cho các phần đó. Sử dụng trình chỉnh sửa JSON nâng cao
hoặc `pipeline save`; trình chỉnh sửa trực quan sẽ bảo toàn mục tiêu.

Trước khi điều phối, lần chạy lưu bền vững tập node/application/artifact dự kiến.
Sau khi bị mất phản hồi, quá trình đối soát đọc các biên nhận **verified-launch** mới
từ mọi bản sao dự kiến. Nó kiểm tra các bản phát hành producer và consumer, manifest,
artifact, bằng chứng cây cài đặt và trạng thái ứng dụng đang chạy. Các bản sao bị thiếu,
vị trí bị thay đổi, payload bị sửa đổi và các node không thể liên lạc sẽ vẫn chưa được xác nhận.
Chỉ riêng bản phát hành được chọn và các tệp trên đĩa không thể xác nhận một triển khai đang chạy.

Một quan sát khớp có cơ sở `observed-target`: bản phát hành mong muốn hiện đang
chạy, nhưng điều này không chứng minh yêu cầu nào đã khởi chạy nó hay các tác động
nghiệp vụ tùy ý đã thành công. Đối soát không bao giờ triển khai lại. Khi mọi biên nhận
đều khớp, hãy rà soát recovery digest mới và tiếp tục các bước phụ thuộc. Việc hủy bỏ
sẽ dừng các bước tiếp theo và chờ một thao tác gốc đã điều phối ổn định lại;
nó không đảo ngược bản triển khai. Điều phối outbox liên bộ điều khiển, đối soát
connector tùy ý và tác động nghiệp vụ chính xác một lần vẫn nằm ngoài phạm vi.

## Các bước và mục tiêu {#steps-and-targets}

| Trường | Ý nghĩa |
| --- | --- |
| `name` | Khóa đồ thị duy nhất, 1–80 ký tự chữ cái, chữ số, `_`, `.` hoặc `-` |
| `kind` | Mặc định là `shell`; `xec` cho TypeScript; `release` cho một compiled entry được ghim; `deploy` cho một stack từ xa đã rà soát; `build-issuer` làm bước 0 của một quy trình build được ghim (theo sau bởi các bước `xec` cục bộ phụ thuộc không thử lại) |
| `run` | Mã nguồn shell hoặc script TypeScript; không có ở các bước release/deploy |
| `target` | Release: project, stack, app, artifact và entry; deploy: project, stack, release ID, manifest và bản rà soát bảo toàn |
| `args` | Chỉ dành cho bước release: các chuỗi đối số nguyên văn |
| `cwd` | Thư mục làm việc hiện có; các lệnh import mô-đun được phân giải tương đối theo thư mục này |
| `nodeId` | ID node đã đăng ký; bỏ trống hoặc `local` để chọn máy cục bộ |
| `dependsOn` | Tên các bước phải hoàn tất trước |
| `timeout` | Thời hạn của bước tính bằng mili-giây; mặc định năm phút, tối đa 24 giờ |
| `retries` | Số lần thử bổ sung, 0–5; chỉ dùng với các thao tác có thể lặp lại |
| `env` | Các mục biến môi trường khai báo tường minh |
| `condition` | Một biểu thức tham số nhỏ, chẳng hạn `params.enabled` hoặc `params.stage == 'test'` |

Một script Xec nhận `params`, `$` cho các lệnh cục bộ và `$target` cho mục tiêu đã chọn. TypeScript chạy trong một tiến trình con cục bộ; việc chọn một node từ xa không di chuyển trình thông dịch đó sang node. Hãy dùng `$target` cho các lệnh từ xa. Máy chủ phân giải thông tin xác thực SSH từ registry của node và vault, đồng thời yêu cầu khóa máy chủ đáng tin cậy. Trình duyệt không bao giờ nhận thông tin xác thực.

Các bước shell nhận tham số dưới dạng JSON qua `OMNITRON_PARAMS`. Việc thay thế mã nguồn dạng `{{parameter}}` bị từ chối. Các điều kiện không được hỗ trợ và trigger cron/webhook bị từ chối thay vì âm thầm bỏ qua; bản phát hành này hỗ trợ trigger thủ công. Xec xác thực toàn bộ đồ thị phụ thuộc trước khi bất kỳ bước nào được thực thi.

Từ Omnitron 0.3.5 với Xec Ops 0.11.4, các bước shell qua SSH nhận biến môi trường đã khai báo và `OMNITRON_PARAMS`. Các callback cục bộ vẫn có thể đọc môi trường của bộ điều khiển. Hãy cấu hình thông tin xác thực và đường dẫn trên node sở hữu chúng.

## Thực thi một bản phát hành được ghim {#execute-a-pinned-release}

Sử dụng `kind: 'release'` khi một thao tác phải chạy một thành phần đã biên dịch của một bản phát hành ứng dụng đã được cài đặt. Định nghĩa sẽ ghim một producer artifact và một điểm vào tương đối theo gói. Omnitron xác minh bản cài đặt được chọn và sử dụng Node của execution owner thường trú thông qua trình thực thi Xec hiện có. Định nghĩa không chứa đường dẫn cài đặt vật lý hay đường dẫn trình thông dịch nào.

Một caller đang chạy tại điểm khởi chạy đã biên dịch và được đăng ký của nó có thể lấy danh tính producer thông qua API runtime công khai:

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

`artifact` ghi lại `releaseId`, `manifestSha256`, `artifactSha256`, `producerApp`, `projectCommit` và `frameworkCommit`. Một artifact được nhập vào vẫn giữ nguyên producer của nó; lượt chạy sẽ ghi lại bản phát hành consumer được chọn một cách riêng biệt. Điểm vào phải là một thành phần JavaScript đã biên dịch vật lý thuộc cùng closure đã được xác minh. Các đối số là các phần tử mảng nguyên văn; các tham số vẫn ở dạng JSON trong `OMNITRON_PARAMS`.

Hãy chuẩn bị và chọn bản phát hành thông qua vòng đời stack thông thường trước khi tiếp nhận pipeline. Quá trình tiếp nhận kiểm tra lại bản cài đặt, danh tính nguồn, bản phát hành được chọn, khai báo, môi trường và liên kết native owner trước mỗi lần thử. Quá trình này không cài đặt hay chuẩn bị một artifact bị thiếu, không cấp phát hạ tầng, không thay đổi lựa chọn bản phát hành hoặc khởi động ứng dụng. Hợp đồng này hỗ trợ các local stack được sở hữu độc lập; các release target từ xa sẽ bị từ chối. Nó giữ nguyên owner đã được tiếp nhận trong suốt lượt chạy. Việc xác minh đầy đủ lặp đi lặp lại có thể tốn kém đối với các closure lớn.

Sử dụng các lệnh lưu/chạy pipeline thông thường hoặc trình chỉnh sửa Advanced JSON của Console. Việc lưu sẽ giữ lại target và các đối số. Thay đổi owner có thể thay đổi bản cài đặt vật lý đã xác minh mà không làm thay đổi định nghĩa logic, ID hoặc lịch sử; việc chọn một producer khác đòi hỏi một bản cập nhật có xem xét một cách tường minh. Chi tiết lượt chạy hiển thị thông tin theo từng lần thử gồm artifact, cây cài đặt, tệp thực thi, target, vòng đời native owner, ID tiến trình và dấu vân tay môi trường. Giá trị môi trường không được sao chép vào bằng chứng đó.

Bước release không thể thiết lập `PATH`, `NODE_OPTIONS` hoặc `NODE_PATH`. Ứng dụng đã xác minh sẽ tự cung cấp các tùy chọn Node chỉ dành cho tài nguyên của nó. Các điều khiển bộ nạp `LD_*` và `DYLD_*` được kế thừa hoặc khai báo đều bị từ chối; đường dẫn thư viện Linux chỉ được suy ra từ closure đã xác minh. `cwd` phải là một thư mục vật lý tuyệt đối, và đầu ra của ứng dụng phải nằm bên ngoài bản cài đặt bất biến.

## Xem xét và thẩm quyền {#review-and-authority}

Mọi phương thức pipeline công khai đều yêu cầu quyền `admin`. Lời gọi sẽ xác thực lại phiên làm việc của người dùng, bao gồm vai trò tài khoản hiện tại của họ. Các thay đổi nhạy cảm phải ghi một audit intent trước khi có hiệu lực; việc ghi audit thất bại sẽ từ chối thao tác. Unix socket chỉ dành cho chủ sở hữu vẫn là một giao diện quản trị được ủy quyền bởi hệ điều hành.

Phần xem xét lượt chạy hiển thị mã nguồn, tên và ID của target, thư mục làm việc, các phụ thuộc, số lần thử lại, điều kiện và môi trường. Hãy mở rộng từng bước trước khi tiếp nhận nó.

Định nghĩa mang một giá trị `revision` SHA-256. Console gửi lên revision đang hiển thị để xem xét; CLI lấy định nghĩa được chọn ngay trước khi tiếp nhận. Các caller RPC và MCP trực tiếp phải cung cấp `expectedRevision` cho cả việc thực thi lẫn cập nhật. Nếu mã nguồn, target, môi trường hoặc các trường định nghĩa được lưu trữ khác bị thay đổi, quá trình tiếp nhận sẽ thất bại trước khi chèn một lượt chạy. Đây là cơ chế kiểm soát đồng thời lạc quan, không phải một quy trình phê duyệt nhiều người riêng biệt.

Lịch sử theo từng bước ghi lại một digest của định nghĩa đã được tiếp nhận, ID target, tác nhân thực hiện, số lần thử, thời gian, kết quả và stdout/stderr có giới hạn dung lượng. Các lượt tiếp nhận mới lưu giữ riêng tư định nghĩa đã tuần tự hóa để phục hồi tại ranh giới bước. Chúng không lưu trữ các thư mục làm việc tùy ý hay giải quyết các tác động bên ngoài không xác định.

## Nâng cấp các tích hợp hiện có {#upgrading-existing-integrations}

Hãy xem xét các định nghĩa đã lưu và caller của chúng khi nâng cấp hợp đồng pipeline:

- Tên bước là các định danh ổn định gồm 1–80 chữ cái, chữ số, dấu gạch dưới, dấu chấm hoặc dấu gạch nối. Hãy cập nhật các tham chiếu phụ thuộc khi đổi tên một bước.
- Các caller RPC trực tiếp lấy định nghĩa và gửi `revision` của nó dưới dạng `expectedRevision`. Trước khi cập nhật, hãy yêu cầu `conditionalUpdates: true` trong phản hồi đó; các daemon cũ hơn sẽ bỏ qua các trường yêu cầu bổ sung và không thể thực thi điều kiện tiên quyết khi cập nhật. Một operator chạy định kỳ nên ghim revision đã được xem xét và ngừng điều phối sau khi xảy ra xung đột cho đến khi người vận hành xem xét thay đổi; nó không được tự động chấp nhận một định nghĩa mới hơn.
- Thay thế phép nội suy mã nguồn bằng các tham số dữ liệu và loại bỏ các trigger descriptor không được hỗ trợ. Các bộ lập lịch bên ngoài hiện có vẫn có thể tiếp tục điều phối các lượt chạy thủ công.
- Các tích hợp gắn với bản phát hành mới sử dụng `kind: 'release'` và một danh tính producer artifact. Owner sẽ phân giải tệp thực thi vật lý. Các định nghĩa shell hiện có so sánh đường dẫn tuyệt đối hoặc giá trị `PATH` được tạo ra cần một caller được xem xét riêng và một cập nhật định nghĩa có điều kiện một cách tường minh; hợp đồng framework này không tự động viết lại chúng.

Xác thực các định nghĩa đã cập nhật trước khi bật điều phối định kỳ. Việc đăng ký lại một định nghĩa tách biệt với việc thực thi các bước triển khai hoặc xuất bản của nó.

Một ứng dụng định kỳ được ghim không tự động ghim các chương trình được khởi chạy bởi các bước shell. Hãy đóng gói các điểm vào chạy một lần cùng với ứng dụng và sử dụng một release target cho các thành phần đã biên dịch đó. Giữ riêng các thư mục dữ liệu có thể thay đổi. Bộ điều phối phải yêu cầu target, đối số, môi trường và revision đã được xem xét. Việc chuyển sang một producer khác đòi hỏi một cập nhật định nghĩa có điều kiện một cách tường minh; nó không được âm thầm chấp nhận một pipeline đã bị thay đổi hoặc biên dịch một helper từ bản checkout phát triển trong một lượt chạy production.

## Tiến trình và lỗi {#progress-and-failure}

Console hiển thị trạng thái từng bước, thời gian đã trôi qua, số lần thử, mã thoát và đầu ra. Mở một lượt chạy để xem chi tiết; bảng lịch sử chỉ lấy các bản tóm tắt mà không tải xuống đầu ra của mọi lượt chạy. Một lần làm mới thất bại sẽ được hiển thị dưới dạng dữ liệu cũ. Trên các cửa sổ hẹp, phần chi tiết sử dụng toàn bộ khung nhìn và mã/đầu ra dài vẫn nằm gọn trong vùng cuộn của nó.

`omnitron pipeline cancel <run-id>` trước tiên ghi nhận trạng thái `cancelling`, gửi tín hiệu tới tác vụ đang hoạt động và chờ trình thực thi kết thúc trước khi trả về `{ success, status?, unconfirmed? }`. Việc hủy không hoàn tác các thao tác ghi từ xa hoặc chứng minh rằng một tiến trình từ xa đã tách thực sự dừng lại; các bước phụ thuộc sẽ không bắt đầu sau khi hủy. Nếu phản hồi RPC hủy bị mất hoặc thất bại, CLI và Console sẽ đối soát bằng cách đọc lượt chạy gốc qua `getRunStatus` mà không tự động thử lại (`pipeline cancel` phát ra `{ runId, outcome: 'unconfirmed', observedStatus }` và thoát với mã `1`). `pipeline status` cùng lịch sử/chi tiết lượt chạy trên Console cảnh báo người vận hành cần xác minh tác vụ từ xa đối với các lượt chạy `cancelling`, `cancelled` và `interrupted`. Khi daemon khởi động lại, các lượt chạy chưa hoàn thành sẽ được đánh dấu là `interrupted`; nó không bao giờ tự động chạy lại các thao tác. Hãy kiểm tra các tác động bên ngoài trước khi thử lại một lượt chạy bị gián đoạn.

Mỗi bước từ xa ghi lại bền vững `remoteOutcome: 'unconfirmed'` trước khi điều phối, hủy bỏ các lần thử lại khi có sự không chắc chắn hoặc lỗi, và chỉ chuyển sang `remoteOutcome: 'completed'` khi có xác nhận thoát hợp lệ (`exitCode >= 0`, `exitCode === 0` đối với `xec`, không bị hủy bỏ ngang và không bị ngắt bởi tín hiệu). `pipeline status` in ra `· remote command <unconfirmed|completed>` cho từng bước. Các lượt chạy có bất kỳ bước nào mang `remoteOutcome === 'unconfirmed'` sẽ buộc trạng thái `interrupted` trên các bản dựng issuer, chặn việc tiếp tục bước và phục hồi (`completedStep`/`recoverableStep`), đồng thời giữ lại không cấp biên nhận xác nhận `releaseBuild` và triển khai trên khắp CLI, Console (`Unconfirmed` trong hoạt động triển khai), `preparationFromRun` và `deploymentConfirmed`.

Các lần thử release lưu giữ bằng chứng thực thi ở dạng `prepared`, `started`, `completed` hoặc `unconfirmed`. Nếu quá trình thực thi đã bắt đầu nhưng không thể xác nhận được liên kết hoặc trạng thái hoàn thành bền vững của nó, lần thử sẽ là `unconfirmed` và việc tự động thử lại bị từ chối. Quá trình phục hồi đánh dấu các lần thử prepared/started chưa hoàn thành là unconfirmed trong khi vẫn giữ nguyên các lần thử đã hoàn thành. Việc thiếu xác nhận khởi tạo tiến trình không chứng minh rằng không có tác động nào xảy ra. Hãy kiểm tra các tác động trước khi chạy lại một cách tường minh. Bằng chứng về owner chỉ là một sự quan sát, không phải một hợp đồng thuê tiến trình của hệ điều hành hay lời hứa thực thi đúng một lần.

Các nhóm tiến trình cục bộ và kênh SSH Xec đều tham gia vào quá trình hủy. Một lệnh cố tình tách một tiến trình từ xa có thể tồn tại lâu hơn kênh SSH của nó; việc đóng kênh không phải là bằng chứng cho thấy mọi tác dụng phụ từ xa đã dừng lại. Hãy sử dụng các tác vụ Omnitron được quản lý hoặc một playbook có thể hoàn tác tường minh cho các dịch vụ chạy dài.

## Quyền sở hữu SSH và các tác động không chắc chắn {#ssh-ownership-and-uncertain-effects}

Omnitron chịu trách nhiệm về phân quyền, danh tính nút tin cậy, trạng thái thao tác bền vững, kiểm toán và hiển thị. Xec chịu trách nhiệm về xác thực SSH, xác minh host, tái sử dụng kết nối, kênh, SFTP, chuyển tiếp và hủy bỏ. Các ứng dụng phải sử dụng API và các kiểu công khai của Xec thay vì nhập trực tiếp thư viện truyền tải của nó hoặc thêm một pool kết nối song song.

Xec 0.12 phân biệt `outcome-unknown` với một lỗi lệnh đã biết: việc mất phản hồi sau khi điều phối không chứng minh được thao tác đã chạy hay chưa. Ranh giới thực thi từ chối tự động phát lại và trả về `recoverable: false`. Hãy kiểm tra tác động từ xa hoặc đối soát biên nhận thao tác trước khi thử lại một cách tường minh. Việc gián đoạn SFTP có thể để lại tệp đích chưa hoàn chỉnh; các hàm trợ giúp tải lên/tải xuống không phải là giao dịch triển khai nguyên tử. Mô hình thao tác bền vững của Omnitron phải bảo toàn sự phân biệt đó xuyên suốt cả CLI lẫn Console.

[Danh sách kiểm tra phát hành](./release-readiness.md) phân biệt ứng viên mã nguồn đã xác minh này với hành vi trên fleet đã cài đặt. Việc xuất bản phụ thuộc và kích hoạt phối hợp vẫn là các bước riêng biệt. Các ứng dụng hiện có không cần một phụ thuộc truyền tải SSH trực tiếp.

## Giới hạn tài nguyên {#resource-bounds}

| Tài nguyên | Giới hạn |
| --- | --- |
| Số bước mỗi định nghĩa | 32 |
| Số lượt chạy đang hoạt động mỗi daemon | 8 |
| Số bước đồng thời mỗi lượt chạy | 4 |
| Mã nguồn mỗi bước | 128 KiB |
| Tham số | 64 giá trị JSON vô hướng, tổng cộng 16 KiB |
| stdout/stderr được lưu giữ | 32 KiB mỗi luồng và mỗi bước |
| Yêu cầu lịch sử | Tối đa 200 bản tóm tắt |

Việc lưu bền vững đầu ra được điều tiết và chờ hoàn tất, áp dụng cơ chế điều áp thay vì khởi tạo các lượt ghi cơ sở dữ liệu không giới hạn. Luồng SSH của Xec tuân thủ cơ chế điều áp ghi và tránh việc thu thập không giới hạn lần thứ hai. Lịch sử báo cáo việc cắt bớt một cách tường minh. Các giá trị tham số/thông tin xác thực đã biết và các khối khóa riêng tư sẽ được che đi; việc che thông tin này mang tính nỗ lực tối đa và không thay thế cho việc cô lập bí mật.

Daemon công bố các bộ đếm lượt chạy với nhãn giới hạn và biểu đồ phân phối thời lượng thông qua đường dẫn chỉ số Titan hiện có. Mã, tham số người dùng và ID lượt chạy không phải là nhãn chỉ số. Xem [Khả năng quan sát](./observability.md) để truy vấn tín hiệu và [Quyền truy cập Console](./access.md) để biết các quyền cấp hiệu lực.
