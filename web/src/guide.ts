// In-app user guide content (the Guide page and the per-page "?" help panel).
//
// Text is lightly marked up and rendered by <Rich>: **bold**, `code`, and
// [label](/route) links to dashboard pages. Keep button and field names
// identical to the labels in dict.ts so people can find what they read.

import type { Lang } from "./i18n";
import type { IconName } from "./icons";

export interface HelpTask {
  title: string;
  steps: string[];
}

export interface PageHelp {
  route: string; // dashboard route this help belongs to
  icon: IconName;
  title: string;
  what: string; // what the page is for, one or two sentences
  tasks: HelpTask[];
  tips?: string[];
}

export interface Recipe {
  id: string;
  icon: IconName;
  title: string;
  when: string;
  steps: string[];
}

export interface Concept {
  term: string;
  desc: string;
}

export interface ErrorRow {
  code: string;
  meaning: string;
  fix: string;
}

export interface Faq {
  q: string;
  a: string;
}

export interface GuideContent {
  intro: string;
  flow: [string, string, string]; // labels for the 3-box diagram
  flowSub: [string, string, string];
  concepts: Concept[];
  recipes: Recipe[];
  pages: PageHelp[];
  errors: ErrorRow[];
  faq: Faq[];
}

const vi: GuideContent = {
  intro:
    "clirouter là **cổng AI dùng chung**. Mọi ứng dụng và công cụ (CRM, n8n, Claude Code, Cursor…) chỉ cần gọi vào **một địa chỉ**; clirouter chuyển tới nhà cung cấp phù hợp, tự đổi sang nơi khác khi có lỗi, và ghi lại ai dùng bao nhiêu, tốn bao nhiêu.",
  flow: ["Ứng dụng & công cụ", "clirouter", "Nhà cung cấp AI"],
  flowSub: ["CRM · n8n · Claude Code · Cursor", "Kiểm tra key · chọn model · dự phòng · ghi log", "Claude · GPT · Gemini · MiniMax · DeepSeek"],
  concepts: [
    { term: "Provider", desc: "Nơi thực sự trả lời câu hỏi AI: Anthropic (Claude), OpenAI (GPT), Google Gemini, MiniMax, DeepSeek… Mỗi provider có một hoặc nhiều API key." },
    { term: "Tài khoản", desc: "Mỗi API key (hoặc tài khoản đăng nhập) của một provider. Có nhiều tài khoản thì clirouter xoay vòng và tạm nghỉ tài khoản đang bị giới hạn." },
    { term: "Model", desc: "Tên mô hình AI, ví dụ `claude-sonnet-4-5`, `MiniMax-M2`. Có thể chỉ rõ provider bằng dạng `provider/model`, ví dụ `minimax/MiniMax-M2`." },
    { term: "Combo", desc: "Một tên model gồm nhiều nơi xử lý. Ví dụ `fm-smart` = MiniMax, lỗi thì DeepSeek. Ứng dụng nên gọi tên combo để sau này đổi nhà cung cấp không phải sửa ứng dụng." },
    { term: "Alias", desc: "Tên khác cho một model hoặc combo, ví dụ `fm-fast` → `deepseek/deepseek-chat`." },
    { term: "Client key", desc: "Key `sk-clr-…` mà clirouter cấp cho người dùng hoặc ứng dụng. Mỗi key có hạn mức riêng: model được dùng, ngân sách, tốc độ, ngày hết hạn." },
    { term: "Người dùng cuối", desc: "Nhân viên dùng AI thông qua một ứng dụng chung (ví dụ CRM). Hạn mức áp theo email từng người thay vì theo key." },
    { term: "Chi phí ước tính", desc: "Tính từ số token × bảng giá niêm yết. Dùng để theo dõi và đặt ngân sách, có thể lệch nhẹ so với hoá đơn thật." },
  ],
  recipes: [
    {
      id: "first-setup",
      icon: "bolt",
      title: "Thiết lập lần đầu",
      when: "Mới cài clirouter, chưa có gì.",
      steps: [
        "Mở [Providers](/providers) → **Thêm provider** → ở **Thiết lập nhanh** chọn nhà cung cấp (ví dụ Anthropic (Claude) hoặc MiniMax).",
        "Bấm **Lấy API key** để mở trang tạo key của nhà cung cấp, dán key vào ô **Thêm key**.",
        "Bấm **Lấy danh sách model**, chọn model muốn dùng, rồi **Lưu**.",
        "Mở [Playground](/playground), chọn model, gõ câu hỏi và bấm **Gửi** (không cần client key). Có trả lời là đã thông.",
        "Mở [Key & mức dùng](/keys) → **Tạo key** cho từng người hoặc ứng dụng sẽ dùng.",
      ],
    },
    {
      id: "share-colleague",
      icon: "send",
      title: "Cho đồng nghiệp dùng Claude Code",
      when: "Một người cần dùng AI để code qua clirouter.",
      steps: [
        "Kiểm tra **Địa chỉ công khai** trong [Cài đặt](/settings) là địa chỉ máy đồng nghiệp truy cập được (ví dụ `http://192.168.1.10:8317`).",
        "Vào [Key & mức dùng](/keys) → **Tạo key**: đặt **Tên** (ví dụ `an-laptop`), **Model được phép**, **Ngân sách (USD)** theo tháng nếu cần.",
        "Sau khi tạo, cửa sổ tin nhắn hiện ra: bấm **Chép toàn bộ tin nhắn** và gửi qua Zalo/email. Tin nhắn có sẵn key và lệnh cấu hình cho macOS/Linux và Windows.",
        "Key **chỉ hiện một lần**. Lỡ mất thì bấm **Chia sẻ** → **Đổi key** để cấp key mới.",
        "Đồng nghiệp tự xem mức dùng tại trang `/me` bằng key của họ.",
      ],
    },
    {
      id: "crm-budget",
      icon: "accounts",
      title: "Cho CRM dùng AI, hạn mức theo từng nhân viên",
      when: "Một ứng dụng dùng chung một key nhưng muốn giới hạn từng người.",
      steps: [
        "Vào [Người dùng cuối](/end-users), khung **Hạng & chính sách**: tạo các hạng (ví dụ `light` $2/tháng, `standard` $10, `power` $30), chọn **Hạng mặc định**, bấm **Lưu hạng & chính sách**.",
        "Vào [Key & mức dùng](/keys), sửa key của CRM, ô **Người dùng cuối** chọn **Bắt buộc**.",
        "Nhờ kỹ sư cho ứng dụng gửi email người dùng trong trường `user` (hoặc header `X-Clirouter-End-User`).",
        "Quay lại [Người dùng cuối](/end-users) để xếp hạng từng người, xem mức đã dùng, **Khoá** người nghỉ việc.",
      ],
    },
    {
      id: "failover",
      icon: "combos",
      title: "Dự phòng khi nhà cung cấp lỗi",
      when: "Không muốn người dùng bị gián đoạn khi một nhà cung cấp quá tải hoặc sập.",
      steps: [
        "Thêm ít nhất hai provider ở [Providers](/providers), ví dụ MiniMax và DeepSeek.",
        "Vào [Combo & Alias](/combos) → **Thêm combo**: đặt tên (ví dụ `fm-smart`), **Chiến lược** `fallback`, thêm target theo thứ tự ưu tiên: `minimax/MiniMax-M2`, rồi `deepseek/deepseek-chat`.",
        "Cho ứng dụng gọi model `fm-smart`. Khi MiniMax lỗi, clirouter tự chuyển sang DeepSeek trước khi trả về, người dùng không thấy lỗi.",
        "Có thể đặt **Ngân sách (USD)** cho provider đắt tiền: tiêu hết thì clirouter tự dùng provider tiếp theo.",
      ],
    },
    {
      id: "offboard",
      icon: "lock",
      title: "Khi có người nghỉ việc",
      when: "Cần cắt quyền dùng AI của một người ngay lập tức.",
      steps: [
        "Nếu người đó có key riêng: [Key & mức dùng](/keys) → nút **Tắt** (tạm khoá) hoặc nút thùng rác (xoá hẳn) trên dòng của họ.",
        "Nếu người đó dùng qua CRM: [Người dùng cuối](/end-users) → tìm email → **Khoá**.",
        "Có hiệu lực ngay ở request tiếp theo. Lịch sử sử dụng vẫn được giữ lại.",
      ],
    },
    {
      id: "alerts",
      icon: "alert",
      title: "Nhận cảnh báo trước khi hết ngân sách",
      when: "Muốn được báo qua Telegram/Slack thay vì phải mở dashboard xem.",
      steps: [
        "Vào [Cài đặt](/settings), khung **Cảnh báo**: điền **Webhook URL** (Slack, Discord, n8n…) hoặc bot Telegram.",
        "Chọn ngưỡng (mặc định 80% và 100% ngân sách), bấm lưu rồi bấm **Gửi thử**.",
        "clirouter sẽ báo khi key hoặc provider chạm ngưỡng, key sắp hết hạn, hoặc quota gói đăng ký sắp cạn.",
      ],
    },
  ],
  pages: [
    {
      route: "/",
      icon: "overview",
      title: "Tổng quan",
      what: "Bức tranh chung: số request, tỉ lệ lỗi, độ trễ, token và chi phí ước tính theo thời gian.",
      tasks: [
        { title: "Xem tình hình trong một khoảng thời gian", steps: ["Chọn **1h / 6h / 24h / 7d / 30d** ở góc phải trên.", "Các thẻ số và biểu đồ cập nhật theo khoảng đã chọn."] },
        { title: "Phát hiện sự cố", steps: ["**Tỉ lệ lỗi** tăng cao hoặc **Tài khoản đang nghỉ** lớn hơn 0 là dấu hiệu nhà cung cấp đang có vấn đề.", "Bấm **Xem tài khoản** để biết tài khoản nào và lỗi gì."] },
      ],
      tips: ["Khung **Bắt đầu với clirouter** chỉ hiện khi chưa thiết lập xong; bấm **Ẩn** để tắt."],
    },
    {
      route: "/requests",
      icon: "requests",
      title: "Requests",
      what: "Từng request đi qua clirouter: ai gọi, model nào, provider nào xử lý, mất bao lâu, bao nhiêu token, tốn bao nhiêu.",
      tasks: [
        { title: "Theo dõi trực tiếp", steps: ["Tab **Trực tiếp** tự cập nhật 2 giây một lần.", "Bấm **Tạm dừng** để đứng lại xem kỹ, **Tiếp tục** để chạy tiếp."] },
        { title: "Tìm request lỗi", steps: ["Mở tab **Lịch sử**.", "Lọc theo provider/model, bật **Chỉ lỗi**.", "Dòng có viền đỏ là lỗi; mã lỗi tra ở mục **Mã lỗi** trong [Hướng dẫn](/guide)."] },
      ],
      tips: ["Cột **Model → provider/upstream** cho biết ứng dụng gọi tên gì và thực tế ai trả lời. Cột **#** là số lần thử (lớn hơn 1 nghĩa là đã tự chuyển sang nơi khác)."],
    },
    {
      route: "/providers",
      icon: "providers",
      title: "Providers",
      what: "Khai báo nhà cung cấp AI và API key. Mỗi thẻ cho biết base URL, số key, model, và mức đã chi so với ngân sách.",
      tasks: [
        {
          title: "Thêm nhà cung cấp",
          steps: [
            "Bấm **Thêm provider**.",
            "Ở **Thiết lập nhanh** bấm vào ô logo của nhà cung cấp, chia theo nhóm **Nhà cung cấp lớn** (Claude, GPT, Gemini), **Gói đăng ký**, **Nhà cung cấp khác** (MiniMax, DeepSeek, OpenRouter…) hoặc **Chạy trên máy** (Ollama, LM Studio). Loại và Base URL được tự điền.",
            "Bấm **Lấy API key** để mở trang lấy key, dán vào ô **Thêm key** (mỗi dòng một key; nhiều key thì clirouter xoay vòng).",
            "Bấm **Lấy danh sách model** và chọn các model muốn dùng.",
            "Bấm **Lưu**. Có hiệu lực sau khoảng 2 giây.",
          ],
        },
        { title: "Tạm ngừng một nhà cung cấp", steps: ["Gạt công tắc ở góc phải thẻ provider. Bật lại bất cứ lúc nào."] },
        { title: "Giới hạn chi tiêu cho một nhà cung cấp", steps: ["Bấm **Sửa** trên thẻ, điền **Ngân sách (USD)** và **Chu kỳ ngân sách**.", "Tiêu hết, clirouter bỏ qua provider này và dùng provider tiếp theo trong combo."] },
      ],
      tips: [
        "**Ưu tiên**: số nhỏ hơn được thử trước.",
        "Với MiniMax, DeepSeek và các nhà cung cấp kiểu OpenAI-compatible, **bắt buộc** liệt kê model. Với Claude, GPT, Gemini có thể để trống.",
        "Gói đăng ký cá nhân (Claude Pro/Max, ChatGPT Plus…) chỉ nên dùng riêng, lượng nhỏ. Dùng chung cho nhóm hãy dùng API key.",
        "Câu trả lời của MiniMax lẫn `<think>…</think>`: điền `{ \"reasoning_split\": true }` vào ô **Trường bổ sung trong body**. Chọn MiniMax ở Thiết lập nhanh thì ô này được điền sẵn.",
      ],
    },
    {
      route: "/accounts",
      icon: "accounts",
      title: "Tài khoản",
      what: "Tình trạng từng API key / tài khoản của các provider: đang ổn, đang nghỉ hay đang lỗi, và lỗi gần nhất là gì.",
      tasks: [
        { title: "Xử lý tài khoản bị lỗi", steps: ["Đọc cột **Lỗi gần nhất** (bấm để xem đầy đủ).", "Key sai hoặc hết tiền: sửa key ở [Providers](/providers).", "Bấm **Reset** để dùng lại ngay, không chờ hết thời gian nghỉ."] },
        { title: "Đăng nhập gói đăng ký (Claude, ChatGPT, Copilot, Gemini)", steps: ["Ở khung **Tài khoản OAuth**, chọn dịch vụ rồi bấm **Đăng nhập**.", "Làm theo hướng dẫn trên màn hình; xong thì tài khoản hiện ở đây kèm quota còn lại."] },
      ],
      tips: ["**Đang nghỉ** là bình thường khi nhà cung cấp báo giới hạn (lỗi 429): clirouter tự dùng tài khoản khác và tự quay lại sau."],
    },
    {
      route: "/combos",
      icon: "combos",
      title: "Combo & Alias",
      what: "Combo gộp nhiều nơi xử lý thành một tên model; alias đặt tên khác cho một model hay combo.",
      tasks: [
        { title: "Tạo combo dự phòng", steps: ["Bấm **Thêm combo**, đặt **Tên** (ví dụ `fm-smart`).", "**Chiến lược** `fallback`: thử lần lượt từ trên xuống. `round-robin`: chia đều.", "Gõ target dạng `provider/model` rồi **Thêm target**; dùng mũi tên ↑ ↓ để sắp thứ tự.", "Bấm lưu ở cuối trang."] },
        { title: "Tạo alias", steps: ["Bấm **Thêm alias**, điền tên ngắn bên trái và target bên phải (ví dụ `fm-fast` → `deepseek/deepseek-chat`)."] },
      ],
      tips: ["Công cụ cố định tên model (như Claude Code gửi `claude-sonnet-4-5`)? Tạo alias với đúng tên đó trỏ sang combo bạn muốn."],
    },
    {
      route: "/integrations",
      icon: "integrations",
      title: "Kết nối",
      what: "Cấu hình chép-dán sẵn để trỏ Claude Code, Codex CLI, Cursor/Cline/opencode, Gemini CLI hoặc code tự viết về clirouter.",
      tasks: [
        {
          title: "Cấu hình một công cụ",
          steps: [
            "Chọn công cụ ở hàng thẻ trên cùng, chọn **macOS / Linux** hoặc **Windows** ở góc phải.",
            "Kiểm tra **Địa chỉ server**, dán **Client API key** của bạn (đoạn cấu hình tự điền key).",
            "Chọn **Model** (nên chọn combo) và **Model nhỏ/nhanh**.",
            "Bấm **Sao chép** rồi dán vào terminal hoặc file cấu hình.",
            "Bấm **Kiểm tra kết nối** để chắc chắn mọi thứ hoạt động.",
          ],
        },
      ],
      tips: ["Cách nhanh nhất: chạy `clirouter claude` hoặc `clirouter codex` (thêm `--url` và `--key` khi gọi tới server khác)."],
    },
    {
      route: "/keys",
      icon: "key",
      title: "Key & mức dùng",
      what: "Cấp key riêng cho từng người, máy hoặc ứng dụng; đặt hạn mức; theo dõi mức dùng và chi phí.",
      tasks: [
        {
          title: "Tạo key",
          steps: [
            "Bấm **Tạo key**.",
            "**Tên** hiện trong log và thống kê (ví dụ `crm-assistant`, `an-laptop`); **Ghi chú** để nhớ.",
            "**Model được phép**: để trống là mọi model; `claude-*` là mọi model bắt đầu bằng `claude-`.",
            "**Ngân sách (USD)** / **Ngân sách token** + **Chu kỳ**: hạn mức mỗi kỳ (0 = không giới hạn).",
            "**Người dùng cuối**: để **Tắt** cho key cá nhân; chọn **Bắt buộc** cho key của ứng dụng dùng chung như CRM.",
            "**Request mỗi phút**, **Token mỗi phút**, **Request song song tối đa**, **Ngày hết hạn** nếu cần.",
            "Bấm **Tạo key**, rồi **Chép toàn bộ tin nhắn** để gửi cho người dùng. Key chỉ hiện **một lần**.",
          ],
        },
        { title: "Gửi lại thông tin / cấp key mới", steps: ["Bấm **Chia sẻ** trên dòng của key.", "Mất key: bấm **Đổi key**. Key cũ ngừng hoạt động ngay."] },
        { title: "Tạm khoá hoặc xoá key", steps: ["Nút **Tắt** để tạm khoá, bật lại khi cần; nút thùng rác để xoá hẳn."] },
      ],
      tips: ["Biểu đồ **Mức dùng & chi phí** phía dưới xem được theo key, model hoặc provider, trong 7/30/90 ngày."],
    },
    {
      route: "/end-users",
      icon: "accounts",
      title: "Người dùng cuối",
      what: "Hạn mức theo từng nhân viên khi nhiều người dùng chung một key ứng dụng (ví dụ trợ lý AI trong CRM).",
      tasks: [
        { title: "Thiết lập hạng", steps: ["Ở khung **Hạng & chính sách**, bấm **Thêm hạng**: đặt **Tên hạng**, **Ngân sách (USD)**, **Chu kỳ**, **Request/phút**, **Model được dùng**.", "Chọn **Hạng mặc định** cho người chưa được xếp hạng.", "Bấm **Lưu hạng & chính sách**."] },
        { title: "Thêm hoặc xếp hạng một người", steps: ["Nhập email vào ô cạnh ô tìm kiếm, chọn hạng, bấm **Thêm người dùng**.", "Đổi hạng trực tiếp ở cột **Hạng**; có hiệu lực ngay."] },
        { title: "Khoá một người", steps: ["Bấm **Khoá** trên dòng của họ. Bấm **Mở khoá** để mở lại."] },
      ],
      tips: [
        "Trang này chỉ có tác dụng với key đã bật **Người dùng cuối** ở [Key & mức dùng](/keys), và khi ứng dụng gửi email người dùng (trường `user` hoặc header `X-Clirouter-End-User`).",
        "**Chỉ chấp nhận người đã đăng ký**: bật để từ chối email không có trong danh sách.",
        "Mặc định clirouter **xoá email** trước khi gửi lên nhà cung cấp AI để bảo vệ thông tin cá nhân.",
      ],
    },
    {
      route: "/playground",
      icon: "playground",
      title: "Playground",
      what: "Gửi thử một câu hỏi để kiểm tra provider, combo và key có hoạt động không.",
      tasks: [
        { title: "Gửi thử", steps: ["Chọn **Model**.", "Để **Gửi với quyền** là **Admin**: dùng luôn phiên đăng nhập dashboard, không phải nhập key.", "Gõ câu hỏi, bấm **Gửi** hoặc `Ctrl + Enter`."] },
        { title: "Thử hạn mức của một key", steps: ["Chọn **Client key** và dán key `sk-clr-…` cần thử.", "Request đi y như ứng dụng dùng key đó: kiểm tra được model được phép, ngân sách, giới hạn tốc độ."] },
      ],
      tips: ["Các chỉ số bên phải: **TTFB** là thời gian tới chữ đầu tiên, **tok/s** là tốc độ sinh chữ."],
    },
    {
      route: "/settings",
      icon: "settings",
      title: "Cài đặt",
      what: "Cấu hình chung của server. Mọi thay đổi được ghi vào `config.yaml` và có hiệu lực sau khoảng 2 giây.",
      tasks: [
        { title: "Cho máy khác truy cập", steps: ["Điền **Địa chỉ công khai (public_url)** là địa chỉ người khác dùng, ví dụ `http://192.168.1.10:8317`.", "Đặt **Mật khẩu admin** (bắt buộc khi dashboard mở cho máy khác)."] },
        { title: "Cảnh báo ngân sách", steps: ["Khung **Cảnh báo**: điền Webhook hoặc Telegram, chọn ngưỡng, rồi **Gửi thử**."] },
        { title: "Cập nhật bảng giá", steps: ["Khung bảng giá: bấm **Đồng bộ ngay** hoặc bật **Tự đồng bộ hằng ngày**.", "Gói trả phí cố định: đặt giá model bằng 0 để chỉ đếm token."] },
      ],
      tips: ["Đổi `listen` cần khởi động lại clirouter; các mục khác áp dụng ngay."],
    },
  ],
  errors: [
    { code: "400", meaning: "Request sai, hoặc key ở chế độ **Bắt buộc** mà không gửi email người dùng", fix: "Ứng dụng thêm trường `user` hoặc header `X-Clirouter-End-User`" },
    { code: "401", meaning: "Sai key, key đã tắt hoặc hết hạn", fix: "Kiểm tra ở [Key & mức dùng](/keys); mất key thì **Đổi key**" },
    { code: "402", meaning: "Hết ngân sách của kỳ (key, người dùng cuối hoặc mọi provider)", fix: "Tăng ngân sách, đổi hạng, hoặc chờ sang kỳ mới" },
    { code: "403", meaning: "Model không được phép, hoặc người dùng bị khoá / chưa đăng ký", fix: "Sửa **Model được phép** của key hoặc hạng; **Mở khoá** người dùng" },
    { code: "404", meaning: "Không tìm thấy model", fix: "Thêm model vào provider, hoặc tạo alias trỏ tới model đó" },
    { code: "429", meaning: "Vượt giới hạn request/token mỗi phút hoặc số request song song", fix: "Tăng giới hạn, hoặc chờ (xem header `Retry-After`)" },
    { code: "5xx", meaning: "Mọi nhà cung cấp cho model đó đều lỗi", fix: "Xem [Tài khoản](/accounts) để biết lỗi gì; thêm provider dự phòng vào combo" },
  ],
  faq: [
    { q: "Ứng dụng của tôi gọi địa chỉ nào?", a: "Địa chỉ trong ô **ENDPOINT** ở góc trái dưới. Kiểu OpenAI dùng `<địa chỉ>/v1`, kiểu Anthropic dùng `<địa chỉ>` (không có `/v1`). Xem cấu hình chép sẵn ở [Kết nối](/integrations)." },
    { q: "Chi phí hiện $0 dù có dùng?", a: "Model chưa có trong bảng giá. Vào [Cài đặt](/settings) bấm **Đồng bộ ngay**, hoặc tự thêm giá cho model đó." },
    { q: "Sửa cấu hình có cần khởi động lại không?", a: "Không. Mọi thay đổi (trừ `listen`) có hiệu lực sau khoảng 2 giây." },
    { q: "Người dùng tự xem mức đã dùng ở đâu?", a: "Trang `/me` trên cùng địa chỉ, đăng nhập bằng client key của họ. Không cần quyền admin." },
    { q: "Nhà cung cấp lỗi thì người dùng có bị ảnh hưởng không?", a: "Nếu model nằm trong combo có nhiều target, clirouter tự chuyển sang target tiếp theo trước khi trả lời, người dùng không thấy lỗi. Nếu chỉ có một nơi xử lý thì người dùng sẽ nhận lỗi." },
    { q: "Phím tắt?", a: "`1`–`9` chuyển trang, `t` đổi sáng/tối, `l` đổi ngôn ngữ, `?` mở hướng dẫn của trang đang xem." },
  ],
};

const en: GuideContent = {
  intro:
    "clirouter is a **shared AI gateway**. Every app and tool (CRM, n8n, Claude Code, Cursor…) calls **one address**; clirouter forwards to the right provider, fails over when one breaks, and records who used how much and what it cost.",
  flow: ["Apps & tools", "clirouter", "AI providers"],
  flowSub: ["CRM · n8n · Claude Code · Cursor", "Check key · pick model · fail over · log", "Claude · GPT · Gemini · MiniMax · DeepSeek"],
  concepts: [
    { term: "Provider", desc: "Where answers actually come from: Anthropic (Claude), OpenAI (GPT), Google Gemini, MiniMax, DeepSeek… Each provider has one or more API keys." },
    { term: "Account", desc: "One API key (or signed-in account) of a provider. With several, clirouter rotates and benches the ones being rate-limited." },
    { term: "Model", desc: "A model name such as `claude-sonnet-4-5` or `MiniMax-M2`. Pin a provider with `provider/model`, e.g. `minimax/MiniMax-M2`." },
    { term: "Combo", desc: "One model name served by several targets, e.g. `fm-smart` = MiniMax, falling back to DeepSeek. Point apps at combos so you can switch vendors without touching the app." },
    { term: "Alias", desc: "Another name for a model or combo, e.g. `fm-fast` → `deepseek/deepseek-chat`." },
    { term: "Client key", desc: "An `sk-clr-…` key clirouter issues to a person or app, with its own limits: allowed models, budget, rate, expiry." },
    { term: "End user", desc: "A person using AI through a shared app (e.g. the CRM). Limits apply per email instead of per key." },
    { term: "Estimated cost", desc: "Tokens × list prices. Good for tracking and budgets; may differ slightly from the real invoice." },
  ],
  recipes: [
    {
      id: "first-setup",
      icon: "bolt",
      title: "First-time setup",
      when: "clirouter was just installed.",
      steps: [
        "Open [Providers](/providers) → **Add provider** → under **Quick setup** pick a vendor (e.g. Anthropic (Claude) or MiniMax).",
        "Click **Get an API key** to open the vendor's key page, paste the key into **Add keys**.",
        "Click **Fetch models**, pick the models to serve, then **Save**.",
        "Open [Playground](/playground), pick a model, type a prompt and **Send** (no client key needed). An answer means it works.",
        "Open [Keys & usage](/keys) → **Create key** for each person or app that will connect.",
      ],
    },
    {
      id: "share-colleague",
      icon: "send",
      title: "Let a colleague use Claude Code",
      when: "Someone needs AI coding through clirouter.",
      steps: [
        "Make sure **Public URL** in [Settings](/settings) is reachable from their machine (e.g. `http://192.168.1.10:8317`).",
        "[Keys & usage](/keys) → **Create key**: set a **Name**, **Allowed models** and a monthly **Budget (USD)** if needed.",
        "The share dialog opens: **Copy whole message** and send it. It contains the key and setup for macOS/Linux and Windows.",
        "The key is shown **once**. If it's lost, **Share** → **Rotate key** issues a new one.",
        "They can check their own usage at `/me` with their key.",
      ],
    },
    {
      id: "crm-budget",
      icon: "accounts",
      title: "Per-person limits for a shared app (CRM)",
      when: "One app serves many people through one key.",
      steps: [
        "[End users](/end-users) → **Tiers & policy**: add tiers (e.g. `light` $2/month, `standard` $10, `power` $30), choose the **Default tier**, **Save tiers & policy**.",
        "[Keys & usage](/keys): edit the app's key, set **End users** to **Required**.",
        "Have the app send the person's email in the `user` field (or the `X-Clirouter-End-User` header).",
        "Back on [End users](/end-users), assign tiers, watch usage, **Block** people who leave.",
      ],
    },
    {
      id: "failover",
      icon: "combos",
      title: "Fail over when a provider breaks",
      when: "Users should not notice an outage or overload.",
      steps: [
        "Add at least two providers on [Providers](/providers), e.g. MiniMax and DeepSeek.",
        "[Combos & aliases](/combos) → **Add combo**: name it (e.g. `fm-smart`), **Strategy** `fallback`, add targets in order: `minimax/MiniMax-M2`, then `deepseek/deepseek-chat`.",
        "Point apps at `fm-smart`. When MiniMax fails, clirouter retries on DeepSeek before answering.",
        "Give an expensive provider a **Budget (USD)**: once spent, the next target is used.",
      ],
    },
    {
      id: "offboard",
      icon: "lock",
      title: "Someone leaves",
      when: "Revoke a person's AI access right away.",
      steps: [
        "Own key: [Keys & usage](/keys) → **Disable** (pause) or the trash button (delete) on their row.",
        "Through the CRM: [End users](/end-users) → find the email → **Block**.",
        "Applies to the next request. Usage history is kept.",
      ],
    },
    {
      id: "alerts",
      icon: "alert",
      title: "Get alerted before budgets run out",
      when: "Be notified on Telegram/Slack instead of checking the dashboard.",
      steps: [
        "[Settings](/settings) → **Alerts**: set a **Webhook URL** (Slack, Discord, n8n…) or a Telegram bot.",
        "Pick thresholds (80% and 100% by default), save, then **Send test**.",
        "You'll be told when a key or provider crosses a threshold, a key is about to expire, or a subscription quota runs low.",
      ],
    },
  ],
  pages: [
    {
      route: "/",
      icon: "overview",
      title: "Overview",
      what: "The big picture: requests, error rate, latency, tokens and estimated cost over time.",
      tasks: [
        { title: "Look at a time range", steps: ["Pick **1h / 6h / 24h / 7d / 30d** at the top right.", "Tiles and charts follow the range."] },
        { title: "Spot trouble", steps: ["A high **Error rate** or **Accounts cooling** above 0 means a provider has issues.", "Click **View accounts** to see which and why."] },
      ],
      tips: ["The **Get started** checklist shows until setup is complete; **Hide** dismisses it."],
    },
    {
      route: "/requests",
      icon: "requests",
      title: "Requests",
      what: "Every request through clirouter: who called, which model, which provider answered, latency, tokens, cost.",
      tasks: [
        { title: "Watch live", steps: ["The **Live** tab refreshes every 2 seconds.", "**Pause** to inspect, **Resume** to continue."] },
        { title: "Find failed requests", steps: ["Open **History**.", "Filter by provider/model, turn on **Errors only**.", "Rows with a red edge failed; look the code up under **Error codes** in the [Guide](/guide)."] },
      ],
      tips: ["**Model → provider/upstream** shows what the app asked for and who answered. **#** is the attempt count (above 1 means it failed over)."],
    },
    {
      route: "/providers",
      icon: "providers",
      title: "Providers",
      what: "AI vendors and their API keys. Each card shows base URL, key count, models and spend vs. budget.",
      tasks: [
        {
          title: "Add a provider",
          steps: [
            "Click **Add provider**.",
            "Under **Quick setup** click a vendor tile: **Major vendors** (Claude, GPT, Gemini), **Subscriptions**, **Other vendors** (MiniMax, DeepSeek, OpenRouter…) or **Local runtimes** (Ollama, LM Studio). Type and base URL are filled in.",
            "Click **Get an API key**, paste keys into **Add keys** (one per line; several keys rotate).",
            "Click **Fetch models** and pick the models.",
            "**Save**. Applies within ~2 seconds.",
          ],
        },
        { title: "Pause a provider", steps: ["Flip the switch on the card. Turn it back on any time."] },
        { title: "Cap spend on a provider", steps: ["**Edit** the card, set **Budget (USD)** and **Budget period**.", "Once spent, clirouter skips it and uses the next combo target."] },
      ],
      tips: [
        "**Priority**: lower is tried first.",
        "MiniMax, DeepSeek and other OpenAI-compatible vendors **need** a model list. Claude, GPT and Gemini can leave it empty.",
        "Personal subscriptions (Claude Pro/Max, ChatGPT Plus…) are for light personal use. Use API keys for teams.",
        "MiniMax answers contain `<think>…</think>`: put `{ \"reasoning_split\": true }` in **Extra body fields**. Picking MiniMax under Quick setup fills it in.",
      ],
    },
    {
      route: "/accounts",
      icon: "accounts",
      title: "Accounts",
      what: "Health of every provider key/account: healthy, cooling down or failing, and the last error.",
      tasks: [
        { title: "Fix a failing account", steps: ["Read **Last error** (click to expand).", "Wrong or out-of-credit key: fix it on [Providers](/providers).", "**Reset** to use it again right away."] },
        { title: "Sign in to a subscription (Claude, ChatGPT, Copilot, Gemini)", steps: ["In **OAuth accounts**, pick the service and click **Login**.", "Follow the prompts; the account then shows here with its remaining quota."] },
      ],
      tips: ["A **cooling** account is normal after a provider rate limit (429): clirouter uses other accounts and returns automatically."],
    },
    {
      route: "/combos",
      icon: "combos",
      title: "Combos & aliases",
      what: "A combo puts several targets behind one model name; an alias is another name for a model or combo.",
      tasks: [
        { title: "Create a fallback combo", steps: ["**Add combo**, set a **Name** (e.g. `fm-smart`).", "**Strategy** `fallback`: try top to bottom. `round-robin`: spread evenly.", "Type `provider/model` targets and **Add target**; reorder with ↑ ↓.", "Save at the bottom of the page."] },
        { title: "Create an alias", steps: ["**Add alias**, short name on the left, target on the right (e.g. `fm-fast` → `deepseek/deepseek-chat`)."] },
      ],
      tips: ["A tool hard-codes a model name (Claude Code sends `claude-sonnet-4-5`)? Alias that exact name to the combo you want."],
    },
    {
      route: "/integrations",
      icon: "integrations",
      title: "Integrations",
      what: "Copy-paste setup that points Claude Code, Codex CLI, Cursor/Cline/opencode, Gemini CLI or your own code at clirouter.",
      tasks: [
        {
          title: "Set up a tool",
          steps: [
            "Pick the tool in the top row, and **macOS / Linux** or **Windows** at the top right.",
            "Check the **Server address**, paste your **Client API key** (the snippets fill it in).",
            "Pick a **Model** (a combo is best) and a **Small/fast model**.",
            "**Copy** and paste into your terminal or config file.",
            "**Test connection** to confirm it works.",
          ],
        },
      ],
      tips: ["Fastest: run `clirouter claude` or `clirouter codex` (add `--url` and `--key` for a remote server)."],
    },
    {
      route: "/keys",
      icon: "key",
      title: "Keys & usage",
      what: "Issue a key per person, machine or app; set limits; watch usage and cost.",
      tasks: [
        {
          title: "Create a key",
          steps: [
            "Click **Create key**.",
            "**Name** shows in logs and stats (e.g. `crm-assistant`); **Note** is a reminder.",
            "**Allowed models**: empty means all; `claude-*` means any model starting with `claude-`.",
            "**Budget (USD)** / **Token budget** + **Period**: limit per period (0 = none).",
            "**End users**: **Off** for personal keys; **Required** for a shared app such as the CRM.",
            "**Requests per minute**, **Tokens per minute**, **Max parallel**, **Expires on** as needed.",
            "**Create key**, then **Copy whole message** to send. The key is shown **once**.",
          ],
        },
        { title: "Resend details / issue a new key", steps: ["Click **Share** on the key's row.", "Lost key: **Rotate key**. The old one stops at once."] },
        { title: "Pause or delete a key", steps: ["**Disable** to pause, re-enable later; the trash button deletes it."] },
      ],
      tips: ["**Usage & cost** below breaks spend down by key, model or provider over 7/30/90 days."],
    },
    {
      route: "/end-users",
      icon: "accounts",
      title: "End users",
      what: "Per-person limits when many people share one app key (e.g. the CRM assistant).",
      tasks: [
        { title: "Set up tiers", steps: ["In **Tiers & policy**, **Add tier**: **Tier name**, **Budget (USD)**, **Period**, **Requests/min**, **Allowed models**.", "Choose the **Default tier** for people without one.", "**Save tiers & policy**."] },
        { title: "Add or assign a person", steps: ["Type the email next to the search box, pick a tier, **Add person**.", "Change the **Tier** column inline; applies at once."] },
        { title: "Block a person", steps: ["**Block** on their row. **Unblock** to restore."] },
      ],
      tips: [
        "Only applies to keys with **End users** turned on in [Keys & usage](/keys), when the app sends the email (`user` field or `X-Clirouter-End-User` header).",
        "**Only accept registered people**: refuse emails not on the list.",
        "By default clirouter **strips the email** before calling the AI provider.",
      ],
    },
    {
      route: "/playground",
      icon: "playground",
      title: "Playground",
      what: "Send a test prompt to check that a provider, combo and key work.",
      tasks: [
        { title: "Send a test", steps: ["Pick a **Model**.", "Leave **Send as** on **Admin**: your dashboard session is used, no key needed.", "Type a prompt, **Send** or `Ctrl + Enter`."] },
        { title: "Test a key's limits", steps: ["Choose **Client key** and paste the `sk-clr-…` key.", "The request goes exactly like an app using that key: allowed models, budget and rate limits apply."] },
      ],
      tips: ["On the right: **TTFB** is time to first token, **tok/s** is generation speed."],
    },
    {
      route: "/settings",
      icon: "settings",
      title: "Settings",
      what: "Server-wide settings. Changes are written to `config.yaml` and apply within ~2 seconds.",
      tasks: [
        { title: "Allow other machines", steps: ["Set **Public URL** to the address others use, e.g. `http://192.168.1.10:8317`.", "Set an **Admin password** (required when the dashboard is reachable from other machines)."] },
        { title: "Budget alerts", steps: ["**Alerts**: set a webhook or Telegram, pick thresholds, **Send test**."] },
        { title: "Update prices", steps: ["Pricing: **Sync now** or turn on daily sync.", "Flat-rate plans: price the model at 0 to count tokens only."] },
      ],
      tips: ["Changing `listen` needs a restart; everything else applies live."],
    },
  ],
  errors: [
    { code: "400", meaning: "Bad request, or a **Required** end-user key got no person id", fix: "Send the `user` field or the `X-Clirouter-End-User` header" },
    { code: "401", meaning: "Wrong, disabled or expired key", fix: "Check [Keys & usage](/keys); **Rotate key** if lost" },
    { code: "402", meaning: "Period budget used up (key, end user or every provider)", fix: "Raise the budget, change tier, or wait for the next period" },
    { code: "403", meaning: "Model not allowed, or person blocked / unregistered", fix: "Edit **Allowed models** of the key or tier; **Unblock** the person" },
    { code: "404", meaning: "Model not found", fix: "Add the model to a provider, or alias it" },
    { code: "429", meaning: "Over requests/tokens per minute or parallel limit", fix: "Raise the limit or wait (see `Retry-After`)" },
    { code: "5xx", meaning: "Every provider for that model failed", fix: "See [Accounts](/accounts) for the error; add a fallback target to the combo" },
  ],
  faq: [
    { q: "Which address does my app call?", a: "The one in **ENDPOINT** at the bottom left. OpenAI-style clients use `<address>/v1`, Anthropic-style use `<address>` (no `/v1`). Ready-made configs are on [Integrations](/integrations)." },
    { q: "Cost shows $0 although it's used?", a: "The model has no price. In [Settings](/settings) click **Sync now**, or add a price for it." },
    { q: "Do config changes need a restart?", a: "No. Everything except `listen` applies within ~2 seconds." },
    { q: "Where do users see their own usage?", a: "At `/me` on the same address, signing in with their client key. No admin access needed." },
    { q: "Do users notice a provider outage?", a: "Not when the model is a combo with several targets: clirouter retries the next one before answering. With a single target they get the error." },
    { q: "Keyboard shortcuts?", a: "`1`–`9` switch pages, `t` theme, `l` language, `?` opens help for the current page." },
  ],
};

export const GUIDE: Record<Lang, GuideContent> = { vi, en };

/** Help for a dashboard route, or undefined if the route has none. */
export function pageHelp(lang: Lang, path: string): PageHelp | undefined {
  const pages = GUIDE[lang].pages;
  return pages.find((p) => (p.route === "/" ? path === "/" : path.startsWith(p.route)));
}
