/* ==========================================================================
   TÍNH NHANH & NHỚ TỪ - SCRIPT ENGINE (v2)
   Song ngữ Việt/Anh, lưu kết quả ngày/tuần/tháng, biểu đồ trang chủ
   ========================================================================== */

(function () {
    'use strict';

    // ==========================================================================
    // 0. TIỆN ÍCH
    // ==========================================================================
    function shuffleArray(arr) {
        const a = [...arr];
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    }

    function escapeHtml(str) {
        return String(str).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }

    function fmtDuration(sec) {
        const m = Math.floor(sec / 60);
        const s = sec % 60;
        return m > 0 ? `${m}m ${s}s` : `${s}s`;
    }

    function pad2(n) { return n < 10 ? '0' + n : '' + n; }

    function dayKey(date) {
        const d = new Date(date);
        return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
    }

    function monthKeyOf(dayKeyStr) { return dayKeyStr.slice(0, 7); }

    function parseDayKey(k) {
        const [y, m, d] = k.split('-').map(Number);
        return new Date(y, m - 1, d);
    }

    /** Mốc bắt đầu tuần: 00:01 sáng thứ Hai (giờ máy người chơi). */
    function weekStartOf(ts) {
        const d = new Date(ts);
        const mondayOffset = d.getDay() === 0 ? 6 : d.getDay() - 1;
        let start = new Date(d.getFullYear(), d.getMonth(), d.getDate() - mondayOffset, 0, 1, 0, 0);
        if (d.getTime() < start.getTime()) {
            // 00:00 - 00:01 thứ Hai vẫn thuộc tuần trước
            start = new Date(start.getFullYear(), start.getMonth(), start.getDate() - 7, 0, 1, 0, 0);
        }
        return start.getTime();
    }

    function average(nums) {
        return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
    }

    function round1(n) { return Math.round(n * 10) / 10; }

    // ==========================================================================
    // 1. NGÔN NGỮ (i18n)
    // ==========================================================================
    const I18N = {
        vi: {
            brand: 'Tính Nhanh!', langTitle: 'English', sound: 'Âm thanh', settings: 'Cài đặt', back: 'Quay lại',
            heroBadge: '🧠 Xin chào!', heroTitle: 'Sẵn sàng chưa?', slogan1: 'Ai cũng có bộ óc thiên tài,', slogan2: 'Hãy luyện tập đủ nhiều để đánh thức nó',
            modeMath: 'Tính Nhanh', modeWord: 'Nhớ Từ', wordPill: '20 từ · 2 phút',
            start: 'BẮT ĐẦU', periodDay: 'Ngày', periodWeek: 'Tuần', periodMonth: 'Tháng',
            chartMath: 'Tính nhanh', chartWord: 'Nhớ từ', unitSecPerQ: 'tổng số giây', unitWords: 'từ đúng / 20',
            noData: 'Chưa có kết quả',
            keypad: 'Bàn phím', choices: '4 đáp án', skip: 'Bỏ qua', submit: 'Gửi',
            wmMemorize: '👀 Nhớ 20 từ trong 2 phút', wmDone: 'Đã nhớ xong', wmRecall: '✍️ Gõ lại các từ (không cần đúng thứ tự)',
            wmFinish: 'Chấm điểm', wmPhase1: 'Ghi nhớ', wmPhase2: 'Gõ lại', wordPlaceholder: 'Từ',
            correctWords: 'Từ đúng', time: 'Thời gian', retry: 'Chơi lại', home: 'Trang chủ',
            done: 'Hoàn thành!', correct: 'Đúng', totalTime: 'Tổng thời gian', perQuestion: 'Mỗi câu', bestStreak: 'Chuỗi đúng',
            operation: 'Phép toán', opMix: 'Hỗn hợp', questionCount: 'Số câu', language: 'Ngôn ngữ', save: 'Lưu', reset: 'Mặc định',
            clearHistory: 'Xóa kết quả', ready: 'Sẵn sàng?', go: 'Bắt đầu!', cancel: 'Quay lại', yes: 'Đồng ý', no: 'Không',
            navPlay: 'Chơi',
            qUnit: 'câu', tryAgain: '💪 Thử lại nhé!', skipLater: '⏭️ Làm lại câu này sau', skippedShort: 'câu bỏ qua', wrongTries: 'lần sai',
            notEntered: '(trống)', typed: 'Gõ', extraTyped: 'Gõ chưa đúng',
            confirmExit: 'Dừng bài đang làm?', confirmReset: 'Về cài đặt mặc định?', confirmClear: 'Xóa toàn bộ kết quả?',
            toastSaved: '✅ Đã lưu', toastReset: '↺ Đã về mặc định', toastCleared: '🗑️ Đã xóa',
            opAdd: 'Cộng', opSub: 'Trừ', opMul: 'Nhân', opDiv: 'Chia',
            weekLabel: 'Tuần', dayNames: ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']
        },
        en: {
            brand: 'Quick Math!', langTitle: 'Tiếng Việt', sound: 'Sound', settings: 'Settings', back: 'Back',
            heroBadge: '🧠 Hello!', heroTitle: 'Ready to play?', slogan1: 'Everyone has a genius brain,', slogan2: 'Train enough to wake it up',
            modeMath: 'Quick Math', modeWord: 'Word Memory', wordPill: '20 words · 2 min',
            start: 'START', periodDay: 'Day', periodWeek: 'Week', periodMonth: 'Month',
            chartMath: 'Quick math', chartWord: 'Word memory', unitSecPerQ: 'total seconds', unitWords: 'correct / 20',
            noData: 'No results yet',
            keypad: 'Keypad', choices: '4 choices', skip: 'Skip', submit: 'Submit',
            wmMemorize: '👀 Memorize 20 words in 2 minutes', wmDone: 'I\'m ready', wmRecall: '✍️ Type the words back (any order)',
            wmFinish: 'Check', wmPhase1: 'Memorize', wmPhase2: 'Recall', wordPlaceholder: 'Word',
            correctWords: 'Correct', time: 'Time', retry: 'Play again', home: 'Home',
            done: 'Finished!', correct: 'Correct', totalTime: 'Total time', perQuestion: 'Per question', bestStreak: 'Best streak',
            operation: 'Operation', opMix: 'Mixed', questionCount: 'Questions', language: 'Language', save: 'Save', reset: 'Default',
            clearHistory: 'Clear results', ready: 'Ready?', go: 'Go!', cancel: 'Back', yes: 'Yes', no: 'No',
            navPlay: 'Play',
            qUnit: 'questions', tryAgain: '💪 Try again!', skipLater: '⏭️ This one comes back later', skippedShort: 'skipped', wrongTries: 'wrong tries',
            notEntered: '(empty)', typed: 'Typed', extraTyped: 'Not in the list',
            confirmExit: 'Stop this round?', confirmReset: 'Restore default settings?', confirmClear: 'Delete all results?',
            toastSaved: '✅ Saved', toastReset: '↺ Defaults restored', toastCleared: '🗑️ Cleared',
            opAdd: 'Add', opSub: 'Subtract', opMul: 'Multiply', opDiv: 'Divide',
            weekLabel: 'Week', dayNames: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
        }
    };

    const Lang = {
        KEY: 'tb_lang',
        current: localStorage.getItem('tb_lang') === 'en' ? 'en' : 'vi',
        t(key) { return (I18N[this.current] && I18N[this.current][key]) ?? I18N.vi[key] ?? key; },
        set(lang) {
            this.current = lang === 'en' ? 'en' : 'vi';
            localStorage.setItem(this.KEY, this.current);
            this.apply();
        },
        apply() {
            document.documentElement.lang = this.current;
            document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = this.t(el.dataset.i18n); });
            document.querySelectorAll('[data-i18n-title]').forEach(el => {
                el.title = this.t(el.dataset.i18nTitle);
                el.setAttribute('aria-label', el.title);
            });
            const label = document.getElementById('lang-toggle-label');
            if (label) label.textContent = this.current === 'vi' ? 'EN' : 'VI';
            document.title = this.current === 'vi' ? 'Tính Nhanh - Luyện Trí Nhớ' : 'Quick Math - Memory Training';
            document.querySelectorAll('[data-set-lang]').forEach(b => b.classList.toggle('active', b.dataset.setLang === this.current));
        }
    };

    // ==========================================================================
    // 2. KHO TỪ (đã loại trùng, sửa từ bị cắt cụt)
    // ==========================================================================
    const WORDS_VI = [...new Set([
        "Táo Đỏ", "Xe Máy", "Cà Phê", "Mèo Con", "Ngôi Sao", "Trái Đất", "Mặt Trời", "Bút Viết",
        "Sách Vở", "Mưa Rào", "Cánh Đồng", "Nắng Sớm", "Đèn Đường", "Đồng Hồ", "Xe Đạp", "Mẫu Mực",
        "Hoàn Hảo", "Cây Cối", "Sông Núi", "Mây Trắng", "Quả Táo", "Con Hổ", "Chim Én", "Bông Hoa",
        "Quạt Máy", "Bàn Học", "Cửa Sổ", "Máy Tính", "Điện Thoại", "Tai Nghe", "Áo Len", "Bánh Mì",
        "Cá Sấu", "Dưa Hấu", "Em Bé", "Gió Lốc", "Hạt Gạo", "Lợi Ích", "Áo Khoác", "Bàn Phím",
        "Cái Ghế", "Dòng Sông", "Em Gái", "Gia Đình", "Học Tập", "Kim Loại", "Lá Cây", "Màu Xanh",
        "Ngọn Lửa", "Ô Tô", "Phòng Khách", "Quần Áo", "Rừng Sâu", "Sân Bay", "Trường Học", "Vườn Hoa",
        "Xe Hơi", "Yêu Thương", "Bình Minh", "Hoàng Hôn", "Biển Xanh", "Cát Trắng", "Đồi Núi", "Gió Biển",
        "Hoa Hồng", "Lúa Vàng", "Mây Xanh", "Nước Suối", "Sao Trời", "Trăng Sáng", "Bão Tố", "Chim Chóc",
        "Đất Đai", "Gà Con", "Hươu Sao", "Khỉ Con", "Lợn Rừng", "Ngựa Vằn", "Ong Mật", "Rùa Vàng",
        "Sư Tử", "Thỏ Trắng", "Voi Lớn", "Cá Voi", "Cá Mập", "Đại Bàng", "Hải Âu", "Cú Đêm",
        "Quạ Đen", "Ve Sầu", "Bươm Bướm", "Châu Chấu", "Chuồn Chuồn", "Kiến Đen", "Muỗi Vằn", "Nhện Độc",
        "Bọ Cạp", "Tôm Sông", "Cua Biển", "Mực Ống", "Bạch Tuộc", "San Hô", "Ngọc Trai", "Sóng Biển",
        "Thuyền Nan", "Cánh Buồm", "Bến Đỗ", "Hải Đăng", "Cảng Biển", "Lưới Chài", "Cần Câu", "Móc Câu",
        "Phao Bơi", "Kính Lặn", "Áo Phao", "Bãi Tắm", "Khách Sạn", "Nhà Nghỉ", "Khu Phố", "Đường Phố",
        "Cầu Vồng", "Tòa Nhà", "Công Viên", "Vườn Thú", "Chim Sẻ", "Bảo Tàng", "Rạp Hát", "Sân Bóng",
        "Nhà Sách", "Bệnh Viện", "Phòng Khám", "Hiệu Thuốc", "Chợ Quê", "Siêu Thị", "Cửa Hàng", "Tiệm Bánh",
        "Quán Nước", "Góc Phố", "Ngã Ba", "Ngã Tư", "Đèn Đỏ", "Biển Báo", "Vỉa Hè", "Lòng Đường",
        "Cầu Vượt", "Hầm Chui", "Bến Xe", "Nhà Ga", "Đường Ray", "Tàu Hỏa", "Xe Buýt", "Xe Điện",
        "Tàu Thủy", "Máy Bay", "Tên Lửa", "Vũ Trụ", "Hành Tinh", "Ngân Hà", "Hố Đen", "Sao Chổi",
        "Thiên Thạch", "Phi Công", "Trạm Xăng", "Kính Lúp", "Bản Đồ", "La Bàn", "Quả Bóng", "Lục Địa",
        "Đại Dương", "Kênh Rạch", "Ao Hồ", "Thác Nước", "Suối Nguồn", "Mạch Ngầm", "Hang Động", "Vách Đá",
        "Thung Lũng", "Cao Nguyên", "Đồng Bằng", "Sa Mạc", "Băng Giá", "Bắc Cực", "Nam Cực", "Xích Đạo",
        "Mùa Hạ", "Mùa Thu", "Mùa Đông", "Mùa Xuân", "Nắng Ấm", "Mưa Phùn", "Sương Mù", "Bão Lũ",
        "Hạn Hán", "Động Đất", "Sóng Thần", "Lốc Xoáy", "Sét Đánh", "Ánh Sáng", "Bóng Tối", "Tia Nắng",
        "Đốm Lửa", "Tro Tàn", "Khói Bay", "Hơi Nước", "Giọt Mưa", "Hạt Sương", "Bông Tuyết", "Hòn Đá",
        "Cát Bụi", "Đất Sét", "Than Hồng", "Quặng Sắt", "Kim Cương", "Vàng Ròng", "Bạc Trắng", "Đồng Đỏ",
        "Lá Nhôm", "Thép Cứng", "Gỗ Quý", "Tre Già", "Lá Sen", "Hoa Sen", "Cây Sồi", "Cây Tre",
        "Cây Cọ", "Cây Dừa", "Chuối Tiêu", "Cam Ngọt", "Quýt Vàng", "Bưởi Đào", "Xoài Cát", "Mận Hậu",
        "Đào Tiên", "Vải Thiều", "Nhãn Lồng", "Chôm Chôm", "Sầu Riêng", "Măng Cụt", "Thanh Long", "Dứa Vàng",
        "Đu Đủ", "Bơ Sáp", "Cà Chua", "Khoai Tây", "Cà Rốt", "Hành Tây", "Tỏi Tươi", "Gừng Già",
        "Sả Tươi", "Ớt Đỏ", "Rau Muống", "Rau Cải", "Xà Lách", "Bắp Cải", "Su Hào", "Bí Ngô",
        "Mướp Đắng", "Hạt Tiêu", "Hạt Đậu", "Lạc Rang", "Vừng Đen", "Gạo Nếp", "Bột Mì", "Đường Phèn",
        "Muối Biển", "Nước Mắm", "Dầu Ăn", "Giấm Gạo", "Bơ Sữa", "Phô Mai", "Trứng Gà", "Thịt Bò",
        "Thịt Lợn", "Thịt Gà", "Cá Biển", "Tôm Sú", "Cua Đồng", "Sò Điệp", "Ốc Nhồi", "Chả Giò",
        "Nem Chua", "Bánh Xèo", "Bánh Cuốn", "Phở Bò", "Bún Chả", "Mì Quảng", "Hủ Tiếu", "Cháo Trai",
        "Cơm Lam", "Xôi Gấc", "Chè Lam", "Bánh Cốm", "Bàn Tròn", "Ghế Dựa", "Giường Ngủ", "Tủ Lạnh",
        "Gương Soi", "Lược Chải", "Khăn Mặt", "Bàn Chải", "Kem Que", "Xà Phòng", "Dầu Gội", "Sữa Tắm",
        "Chậu Rửa", "Vòi Nước", "Cái Gáo", "Cái Rổ", "Cái Muôi", "Nồi Cơm", "Cái Chảo", "Dao Thái",
        "Thớt Gỗ", "Đũa Tre", "Thìa Sứ", "Bát Ăn", "Đĩa Tròn", "Cốc Nước", "Phích Nước", "Ấm Đun",
        "Bình Ga", "Bếp Điện", "Lò Nướng", "Máy Sấy", "Quạt Treo", "Điều Hòa", "Máy Giặt", "Bàn Là",
        "Cây Lau", "Chổi Quét", "Thùng Rác", "Móc Phơi", "Dây Phơi", "Giàn Phơi", "Khóa Cửa", "Bản Lề",
        "Tay Nắm", "Truyện Cổ", "Vở Viết", "Bút Bi", "Bút Mực", "Thước Kẻ", "Cục Tẩy", "Hộp Bút",
        "Cặp Sách", "Bảng Đen", "Viên Phấn", "Khăn Lau", "Bục Giảng", "Bảng Con", "Ghế Ngồi", "Phòng Học",
        "Sân Trường", "Cổng Trường", "Thư Viện", "Phòng Thi", "Giấy Nháp", "Điểm Số", "Học Bạ", "Giấy Khen",
        "Huy Chương", "Cúp Vàng", "Bảng Điểm", "Sách Tranh", "Vở Nháp", "Bài Tập", "Bài Thi", "Giờ Học",
        "Tiết Học", "Trống Trường", "Sân Chơi", "Bể Bơi", "Phòng Ngủ", "Quả Cầu", "Máy Chiếu", "Màn Chiếu",
        "Cái Loa", "Cái Micro", "Sổ Tay", "Lịch Treo", "Bút Chì", "Bút Dạ", "Hồ Dán", "Kéo Cắt",
        "Giấy Màu", "Bìa Sách", "Máy Ảnh", "Máy In", "Màn Hình", "Ổ Cắm", "Dây Sạc", "Cục Pin",
        "Thẻ Nhớ", "Ổ Khóa", "Cáp Mạng", "Ăng Ten", "Trang Web", "Mật Khẩu", "Tài Khoản", "Hồ Sơ",
        "Lá Thư", "Tin Nhắn", "Cuộc Gọi", "Bức Ảnh", "Đoạn Phim", "Âm Thanh", "Bản Nhạc", "Tiếng Đàn",
        "Hợp Xướng", "Điệu Múa", "Vở Kịch", "Bức Tranh", "Tượng Đá", "Cuốn Sách", "Tờ Báo", "Tạp Chí",
        "Truyện Tranh", "Tiểu Thuyết", "Thơ Ca", "Ca Sĩ", "Diễn Viên", "Họa Sĩ", "Nhạc Sĩ", "Cầu Thủ",
        "Trọng Tài", "Khán Giả", "Cổ Vũ", "Đội Bóng", "Trận Đấu", "Giải Thưởng", "Huy Hiệu", "Băng Rôn",
        "Khẩu Hiệu", "Biển Hiệu", "Cờ Hoa", "Đèn Lồng", "Pháo Hoa", "Tiếng Kèn", "Tiếng Trống", "Hội Chợ",
        "Lễ Hội", "Đám Cưới", "Sinh Nhật", "Ngày Lễ", "Ngày Tết", "Mùa Hè", "Kỳ Nghỉ", "Chuyến Đi",
        "Tấm Vé", "Hành Lý", "Ba Lô", "Vali Kéo", "Hộ Chiếu", "Thẻ Xe", "Giấy Tờ", "Tiền Bạc",
        "Đồng Xu", "Tờ Tiền", "Ví Da", "Túi Xách", "Chiếc Nhẫn", "Vòng Tay", "Dây Chuyền", "Khuyên Tai",
        "Kính Mắt", "Mũ Len", "Khăn Quàng", "Găng Tay", "Tất Chân", "Giày Da", "Dép Nhựa", "Áo Mưa",
        "Cái Ô", "Quạt Giấy", "Đèn Pin", "Vui Vẻ", "Buồn Bã", "Giận Dữ", "Lo Sợ", "Hạnh Phúc",
        "Bình An", "Tự Tin", "Mệt Mỏi", "Hào Hứng", "Ngạc Nhiên", "Thất Vọng", "Hy Vọng", "Biết Ơn",
        "Hối Hận", "Nhiệt Tình", "Lạnh Lùng", "Ấm Áp", "Thân Thiện", "Tốt Bụng", "Thông Minh", "Nhanh Nhẹn",
        "Chăm Chỉ", "Cẩn Thận", "Kiên Nhẫn", "Dũng Cảm", "Trung Thực", "Khiêm Tốn", "Sáng Tạo", "Năng Động",
        "Giản Dị", "Sạch Sẽ", "Gọn Gàng", "Ngăn Nắp", "Thẳng Thắn", "Hòa Nhã", "Vui Tươi", "Rạng Rỡ",
        "Tươi Tắn", "Mạnh Mẽ", "Kiên Cường", "Ổn Định", "Chắc Chắn", "An Toàn", "Rõ Ràng", "Minh Bạch",
        "Công Bằng", "Tự Do", "Độc Lập", "Hòa Bình", "Đoàn Kết", "Thành Công", "Phát Triển", "Tiến Bộ",
        "Cải Tiến", "Đổi Mới", "Sáng Chói", "Huy Hoàng", "Tươi Đẹp", "Tuyệt Vời", "Đặc Biệt", "Quan Trọng",
        "Cần Thiết", "Hữu Ích", "Hiệu Quả", "Chất Lượng", "Nổi Bật", "Phổ Biến", "Truyền Thống", "Hiện Đại",
        "Đơn Giản", "Phức Tạp", "Dễ Dàng", "Khó Khăn", "Thuận Lợi", "May Mắn", "Thành Thạo", "Tinh Xảo",
        "Khéo Léo", "Tài Ba", "Xuất Sắc", "Đỉnh Cao", "Gương Mẫu", "Tiêu Chuẩn", "Chính Xác", "Đúng Đắn",
        "Hợp Lý", "Phù Hợp", "Thích Hợp", "Tiện Lợi", "Nhanh Chóng", "Kịp Thời", "Đúng Giờ", "Đều Đặn",
        "Thường Xuyên", "Liên Tục", "Bền Bỉ", "Dẻo Dai", "Vững Chắc", "Kiên Định", "Quyết Tâm", "Nỗ Lực",
        "Cố Gắng", "Phấn Đấu", "Vươn Lên", "Khám Phá", "Tìm Tòi", "Học Hỏi", "Nghiên Cứu", "Phân Tích",
        "Tổng Hợp", "Sắp Xếp", "Trang Trí", "Xây Dựng", "Thiết Kế", "Sửa Chữa", "Lắp Ráp", "Vận Hành",
        "Điều Khiển", "Quản Lý", "Tổ Chức", "Lãnh Đạo", "Phối Hợp", "Hợp Tác", "Giao Lưu", "Chia Sẻ",
        "Giúp Đỡ", "Tương Hỗ", "Đùm Bọc", "Quý Mến", "Kính Trọng", "Ghi Nhớ", "Ôn Tập", "Thực Hành",
        "Trải Nghiệm", "Luyện Tập", "Rèn Luyện", "Tu Dưỡng", "Hoàn Thiện", "Phát Huy", "Giữ Gìn", "Bảo Vệ",
        "Đóng Góp", "Cống Hiến", "Phụng Sự", "Giúp Bạn", "Sống Đẹp", "Cao Cả", "Thiêng Liêng", "Trân Trọng",
        "Nâng Niu", "Chăm Sóc", "Nuôi Dưỡng", "Dạy Dỗ", "Chỉ Bảo", "Hướng Dẫn", "Định Hướng", "Khích Lệ",
        "Động Viên", "Tạo Hình", "Truyền Cảm", "Thắp Sáng", "Gieo Mầm", "Nảy Nở", "Đơm Hoa", "Kết Quả",
        "Thành Quả", "Hoa Trái", "Mùa Màng", "Bội Thu", "Sung Túc", "Đủ Đầy", "No Ấm", "Bình Yên",
        "An Khang", "Thịnh Vượng", "Phát Tài", "Phát Lộc", "Trường Thọ", "Sức Khỏe"
    ])];

    const WORDS_EN = [...new Set([
        "Apple", "Banana", "Cherry", "Grape", "Lemon", "Mango", "Orange", "Peach",
        "Pear", "Plum", "Melon", "Carrot", "Potato", "Tomato", "Onion", "Garlic",
        "Pepper", "Cabbage", "Pumpkin", "Corn", "Rice", "Bread", "Butter", "Cheese",
        "Honey", "Sugar", "Salt", "Cookie", "Cake", "Candy", "Pizza", "Noodle",
        "Soup", "Egg", "Milk", "Juice", "Water", "Coffee", "Tea", "Cat",
        "Dog", "Horse", "Cow", "Pig", "Sheep", "Goat", "Rabbit", "Mouse",
        "Tiger", "Lion", "Zebra", "Monkey", "Bear", "Wolf", "Fox", "Deer",
        "Camel", "Elephant", "Giraffe", "Kangaroo", "Panda", "Koala", "Penguin", "Dolphin",
        "Whale", "Shark", "Turtle", "Frog", "Snake", "Lizard", "Eagle", "Owl",
        "Parrot", "Duck", "Chicken", "Swan", "Bee", "Ant", "Spider", "Butterfly",
        "Beetle", "Snail", "Crab", "Octopus", "Jellyfish", "Sun", "Moon", "Star",
        "Cloud", "Rain", "Snow", "Wind", "Storm", "Rainbow", "River", "Lake",
        "Ocean", "Beach", "Island", "Mountain", "Hill", "Valley", "Forest", "Desert",
        "Volcano", "Cave", "Rock", "Sand", "Flower", "Tree", "Leaf", "Grass",
        "Seed", "Garden", "Park", "Bridge", "Road", "Street", "City", "Village",
        "Castle", "Tower", "House", "School", "Library", "Hospital", "Museum", "Market",
        "Station", "Airport", "Harbor", "Farm", "Kitchen", "Bedroom", "Bathroom", "Window",
        "Door", "Roof", "Wall", "Floor", "Table", "Chair", "Sofa", "Lamp",
        "Clock", "Mirror", "Pillow", "Blanket", "Carpet", "Curtain", "Bottle", "Cup",
        "Plate", "Bowl", "Spoon", "Fork", "Knife", "Pan", "Kettle", "Fridge",
        "Oven", "Basket", "Bucket", "Ladder", "Hammer", "Rope", "Candle", "Key",
        "Lock", "Bell", "Drum", "Guitar", "Piano", "Violin", "Trumpet", "Camera",
        "Phone", "Laptop", "Keyboard", "Screen", "Robot", "Rocket", "Planet", "Comet",
        "Bicycle", "Car", "Bus", "Train", "Truck", "Boat", "Ship", "Plane",
        "Helicopter", "Tractor", "Wheel", "Engine", "Ticket", "Map", "Compass", "Wallet",
        "Backpack", "Umbrella", "Jacket", "Sweater", "Scarf", "Glove", "Sock", "Shoe",
        "Boot", "Hat", "Helmet", "Button", "Ribbon", "Necklace", "Ring", "Crown",
        "Pencil", "Crayon", "Eraser", "Ruler", "Notebook", "Paper", "Envelope", "Stamp",
        "Book", "Magazine", "Poster", "Puzzle", "Kite", "Balloon", "Ball", "Doll",
        "Teddy", "Medal", "Trophy", "Flag", "Tent", "Picnic", "Diamond", "Gold",
        "Silver", "Feather", "Shell", "Pearl", "Coral"
    ])];

    function getWordBank() { return Lang.current === 'en' ? WORDS_EN : WORDS_VI; }

    // ==========================================================================
    // 3. CÀI ĐẶT
    // ==========================================================================
    class SettingsManager {
        static STORAGE_KEY = 'math_brain_app_settings';

        static getDefaultSettings() {
            return { defaultOp: 'mix', defaultQCount: 10, soundEnabled: false };
        }

        static getSettings() {
            try {
                const data = localStorage.getItem(this.STORAGE_KEY);
                const merged = data ? { ...this.getDefaultSettings(), ...JSON.parse(data) } : this.getDefaultSettings();
                delete merged.defaultTimeLimit; // không còn giới hạn thời gian mỗi câu
                return merged;
            } catch (e) {
                return this.getDefaultSettings();
            }
        }

        static saveSettings(settings) {
            try { localStorage.setItem(this.STORAGE_KEY, JSON.stringify(settings)); } catch (e) { /* bỏ qua */ }
        }
    }

    // ==========================================================================
    // 4. ÂM THANH
    // ==========================================================================
    class SoundFX {
        constructor() { this.ctx = null; this.muted = true; }

        initContext() {
            if (!this.ctx) {
                const AudioCtx = window.AudioContext || window.webkitAudioContext;
                if (AudioCtx) this.ctx = new AudioCtx();
            }
            if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
        }

        setMuted(isMuted) { this.muted = isMuted; this.updateIconState(); }

        updateIconState() {
            const iconOn = document.getElementById('sound-icon-on');
            const iconOff = document.getElementById('sound-icon-off');
            if (iconOn && iconOff) {
                iconOn.classList.toggle('hidden', this.muted);
                iconOff.classList.toggle('hidden', !this.muted);
            }
            const toggleInp = document.getElementById('setting-sound-toggle');
            if (toggleInp) toggleInp.checked = !this.muted;
        }

        tone(type, freqs, dur, vol, stepGap = 0) {
            if (this.muted) return;
            this.initContext();
            if (!this.ctx) return;
            freqs.forEach((f, i) => {
                const now = this.ctx.currentTime + i * stepGap;
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = type;
                osc.frequency.setValueAtTime(f, now);
                gain.gain.setValueAtTime(vol, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now);
                osc.stop(now + dur);
            });
        }

        playClick() { this.tone('sine', [420], 0.05, 0.12); }
        playCorrect() { this.tone('triangle', [523.25, 659.25, 783.99], 0.25, 0.18, 0.08); }
        playWrong() { this.tone('sawtooth', [150], 0.25, 0.2); }
        playFanfare() { this.tone('triangle', [523.25, 659.25, 783.99, 1046.5], 0.3, 0.2, 0.1); }
    }

    const soundEngine = new SoundFX();

    // ==========================================================================
    // 5. SINH PHÉP TÍNH (phép chia luôn ra số nguyên)
    // ==========================================================================
    class MathGenerator {
        static getRandomInt(min, max) {
            return Math.floor(Math.random() * (max - min + 1)) + min;
        }

        static generate(opType) {
            let op = opType;
            if (opType === 'mix') {
                const ops = ['add', 'sub', 'mul', 'div'];
                op = ops[this.getRandomInt(0, ops.length - 1)];
            }

            let num1, num2, answer, symbol;
            switch (op) {
                case 'add':
                    num1 = this.getRandomInt(0, 9); num2 = this.getRandomInt(0, 9);
                    answer = num1 + num2; symbol = '+';
                    break;
                case 'sub':
                    num1 = this.getRandomInt(0, 9); num2 = this.getRandomInt(0, num1);
                    answer = num1 - num2; symbol = '−';
                    break;
                case 'div':
                    // Chọn số chia và thương trước, rồi nhân lại để lấy số bị chia: luôn chia hết
                    num2 = this.getRandomInt(1, 9);
                    answer = this.getRandomInt(0, 9);
                    num1 = num2 * answer; symbol = '÷';
                    break;
                case 'mul':
                default:
                    op = 'mul';
                    num1 = this.getRandomInt(0, 9); num2 = this.getRandomInt(0, 9);
                    answer = num1 * num2; symbol = '×';
                    break;
            }

            return { op, num1, num2, symbol, answer, choices: this.generateChoices(answer), exprStr: `${num1} ${symbol} ${num2}` };
        }

        static generateChoices(correctAnswer) {
            const set = new Set([correctAnswer]);
            const offsets = [-1, 1, -2, 2, -3, 3, -5, 5, -10, 10];
            const maxVal = Math.max(18, correctAnswer + 10);
            let guard = 0;
            while (set.size < 4 && guard++ < 200) {
                const candidate = correctAnswer + offsets[this.getRandomInt(0, offsets.length - 1)];
                if (candidate >= 0 && candidate <= maxVal) set.add(candidate);
                else set.add(this.getRandomInt(0, maxVal));
            }
            return shuffleArray(Array.from(set));
        }
    }

    // Nhận diện chữ viết tay bằng Gemini (đang ẩn, giữ nguyên chờ quyết định về AI)
    /**
     * Single HandwritingCanvas with Google Gemini REST API (gemini-1.5-flash)
     */
    class HandwritingCanvas {
        constructor(canvasId, onRecognizedCallback) {
            this.canvas = document.getElementById(canvasId);
            if (!this.canvas) return;
            this.ctx = this.canvas.getContext('2d');
            this.onRecognized = onRecognizedCallback;
            this.isDrawing = false;
            this.isAnalyzing = false;
            this.strokes = [];
            this.currentStroke = [];
            this.lastPoint = null;
            this.setupCanvas();
            this.bindEvents();
        }

        setupCanvas() {
            if (!this.canvas) return;
            const rect = this.canvas.getBoundingClientRect();
            const dpr = window.devicePixelRatio || 1;
            this.width = rect.width || 360;
            this.height = rect.height || 180;
            this.canvas.width = this.width * dpr;
            this.canvas.height = this.height * dpr;
            this.ctx.scale(dpr, dpr);
            this.clear();
        }

        clear() {
            if (!this.ctx) return;
            this.ctx.fillStyle = '#0a0e1a';
            this.ctx.fillRect(0, 0, this.width, this.height);
            this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
            this.ctx.lineWidth = 1;
            this.ctx.setLineDash([5, 5]);
            this.ctx.strokeRect(15, 15, this.width - 30, this.height - 30);
            this.ctx.setLineDash([]);
            this.strokes = [];
            this.currentStroke = [];
            this.lastPoint = null;

            const badge = document.getElementById('canvas-recognized-text');
            if (badge) {
                badge.textContent = 'Nhận diện: --';
                badge.classList.remove('warning');
            }

            if (this.onRecognized) this.onRecognized('');
        }

        bindEvents() {
            const getPos = (e) => {
                const rect = this.canvas.getBoundingClientRect();
                const clientX = e.touches ? e.touches[0].clientX : e.clientX;
                const clientY = e.touches ? e.touches[0].clientY : e.clientY;
                return { x: clientX - rect.left, y: clientY - rect.top };
            };

            const startDraw = (e) => {
                e.preventDefault();
                soundEngine.initContext();
                this.isDrawing = true;
                const pos = getPos(e);
                this.lastPoint = pos;
                this.currentStroke = [pos];
                this.strokes.push(this.currentStroke);

                this.ctx.beginPath();
                this.ctx.moveTo(pos.x, pos.y);
                this.ctx.strokeStyle = '#06b6d4';
                this.ctx.lineWidth = 10;
                this.ctx.lineCap = 'round';
                this.ctx.lineJoin = 'round';
                this.ctx.shadowColor = 'rgba(6, 182, 212, 0.7)';
                this.ctx.shadowBlur = 10;
            };

            const moveDraw = (e) => {
                if (!this.isDrawing) return;
                e.preventDefault();
                const pos = getPos(e);
                this.currentStroke.push(pos);

                const midPoint = {
                    x: (this.lastPoint.x + pos.x) / 2,
                    y: (this.lastPoint.y + pos.y) / 2
                };

                this.ctx.quadraticCurveTo(this.lastPoint.x, this.lastPoint.y, midPoint.x, midPoint.y);
                this.ctx.stroke();
                this.lastPoint = pos;
            };

            const endDraw = () => {
                if (!this.isDrawing) return;
                this.isDrawing = false;
                this.ctx.shadowBlur = 0;
                // Tuyệt đối KHÔNG tự động gọi API analyzeDigit() khi kết thúc nét vẽ để tiết kiệm hạn mức API
            };

            this.canvas.addEventListener('mousedown', startDraw);
            this.canvas.addEventListener('mousemove', moveDraw);
            this.canvas.addEventListener('mouseup', endDraw);
            this.canvas.addEventListener('mouseleave', endDraw);

            this.canvas.addEventListener('touchstart', startDraw, { passive: false });
            this.canvas.addEventListener('touchmove', moveDraw, { passive: false });
            this.canvas.addEventListener('touchend', endDraw);
        }

        async analyzeDigit() {
            const badge = document.getElementById('canvas-recognized-text');
            const recBtn = document.getElementById('canvas-recognize-btn');

            if (this.isAnalyzing) return;

            if (this.strokes.length === 0) {
                if (badge) {
                    badge.textContent = 'Hãy vẽ nét trước!';
                    badge.classList.add('warning');
                }
                if (this.onRecognized) this.onRecognized('');
                return;
            }

            this.isAnalyzing = true;

            // Khóa nút bấm và cập nhật UI chống click liên tục (Debounce / Throttle)
            if (recBtn) {
                recBtn.disabled = true;
                recBtn.style.opacity = '0.7';
                recBtn.dataset.originalHtml = recBtn.innerHTML;
                recBtn.innerHTML = '⏳ Đang gửi lên AI...';
            }

            if (badge) {
                badge.textContent = 'Gemini đang đọc...';
                badge.classList.remove('warning');
            }

            try {
                // 1. Chuyển canvas thành base64 JPEG tối ưu và nén dữ liệu gọn gàng
                const dataUrl = this.canvas.toDataURL('image/jpeg', 0.85);
                const base64Image = dataUrl.split(',')[1];

                // 2. Cấu hình API Key và Google Gen AI SDK
                const apiKey = localStorage.getItem('gemini_api_key') || "YOUR_GEMINI_API_KEY";

                // Dynamic import Google Gen AI SDK từ importmap @google/genai
                const { GoogleGenAI } = await import('@google/genai');
                const ai = new GoogleGenAI({ apiKey });

                // 3. Gọi SDK nhận diện hình ảnh với model gemini-3.6-flash
                const response = await ai.models.generateContent({
                    model: 'gemini-3.6-flash',
                    contents: [
                        {
                            inlineData: {
                                mimeType: 'image/jpeg',
                                data: base64Image
                            }
                        },
                        {
                            text: 'Hãy đọc chữ số viết tay từ 0 đến 9 có trong bức ảnh này. Chỉ trả về đúng giá trị số nguyên kết quả (ví dụ: 5 hoặc 8), tuyệt đối không kèm theo bất kỳ từ hay ký tự nào khác.'
                        }
                    ]
                });

                // 4. Trích xuất kết quả trả về từ Google Gen AI SDK
                const aiText = response?.text ? response.text.trim() : '';
                const recognizedNumber = aiText ? aiText.replace(/\D/g, '') : '';

                if (recognizedNumber !== '') {
                    if (badge) {
                        badge.textContent = `Nhận diện: ${recognizedNumber}`;
                        badge.classList.remove('warning');
                    }
                    if (this.onRecognized) this.onRecognized(recognizedNumber);
                } else {
                    if (badge) {
                        badge.textContent = 'Không rõ, hãy thử lại!';
                        badge.classList.add('warning');
                    }
                }
            } catch (error) {
                console.error('Lỗi khi gọi Gemini API:', error);
                const errStr = String(error?.message || error?.status || error || '');
                const isQuotaError = errStr.includes('429') || errStr.includes('RESOURCE_EXHAUSTED') || errStr.includes('Quota') || errStr.includes('rate limit');

                if (badge) {
                    if (isQuotaError) {
                        badge.textContent = '⚠️ Hạn mức đầy (Chờ vài giây thử lại)';
                    } else {
                        badge.textContent = '❌ Lỗi kết nối AI (Thử lại)';
                    }
                    badge.classList.add('warning');
                }
            } finally {
                // Khóa nút bấm trong 2.5 giây chống spam click liên tục gây lỗi 429
                setTimeout(() => {
                    this.isAnalyzing = false;
                    if (recBtn) {
                        recBtn.disabled = false;
                        recBtn.style.opacity = '1';
                        recBtn.innerHTML = recBtn.dataset.originalHtml || '🔍 AI Nhận Diện Chữ Số';
                    }
                }, 2500);
            }
        }
    }

    const OP_KEYS = { add: 'opAdd', sub: 'opSub', mul: 'opMul', div: 'opDiv' };
    const OP_SYMBOLS = { mix: '+ − × ÷', add: '+', sub: '−', mul: '×', div: '÷' };

    // ==========================================================================
    // 6. LƯU KẾT QUẢ: phiên trong tuần hiện tại + tổng hợp tuần + tổng hợp tháng
    //    - Chỉ lưu khi người chơi HOÀN THÀNH bài.
    //    - 00:01 sáng thứ Hai: chốt trung bình tuần cũ, xóa phiên lẻ, giữ tuần & tháng.
    // ==========================================================================
    class ResultsStore {
        static K_SESSIONS = 'tb_sessions_v2';
        static K_WEEKS = 'tb_weeks_v2';
        static K_MONTHS = 'tb_months_v2';
        static K_OLD = 'math_brain_stats_history';

        static read(key, fallback) {
            try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
        }

        static write(key, value) {
            try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* bỏ qua */ }
        }

        static getSessions() { return this.read(this.K_SESSIONS, []); }
        static getWeeks() { return this.read(this.K_WEEKS, []); }
        static getMonths() { return this.read(this.K_MONTHS, {}); }

        /** Chuyển dữ liệu của phiên bản cũ sang định dạng mới (chạy 1 lần). */
        static migrateOld() {
            const old = this.read(this.K_OLD, null);
            if (!Array.isArray(old)) return;
            const sessions = this.getSessions();
            old.forEach(item => {
                if (!item || !item.id) return;
                if (item.opType === 'word-memory') {
                    sessions.push({ ts: item.id, type: 'word', total: 20, correct: item.correctCount || 0, timeSec: item.totalTimeSeconds || 0 });
                } else if (item.totalQuestions > 0 && item.totalTimeSeconds > 0) {
                    sessions.push({
                        ts: item.id, type: 'math', total: item.totalQuestions, correct: item.correctCount || 0,
                        timeSec: item.totalTimeSeconds, secPerQ: round1(item.totalTimeSeconds / item.totalQuestions)
                    });
                }
            });
            this.write(this.K_SESSIONS, sessions);
            localStorage.removeItem(this.K_OLD);
        }

        /** Giá trị một phiên trên biểu đồ. */
        /** Tính nhanh: tổng số giây hoàn thành lượt. Nhớ từ: số từ đúng. */
        static metric(s) { return s.type === 'math' ? s.timeSec : s.correct; }

        /** Trung bình theo ngày: { 'YYYY-MM-DD': { math: x|null, word: y|null } } */
        static dailyAverages(sessions) {
            const buckets = {};
            sessions.forEach(s => {
                const k = dayKey(s.ts);
                buckets[k] = buckets[k] || { math: [], word: [] };
                const v = this.metric(s);
                if (typeof v === 'number' && isFinite(v)) buckets[k][s.type].push(v);
            });
            const out = {};
            Object.keys(buckets).forEach(k => { out[k] = { math: average(buckets[k].math), word: average(buckets[k].word) }; });
            return out;
        }

        /** Chốt các tuần đã qua. Gọi khi mở app, trước khi lưu và trước khi vẽ biểu đồ. */
        static rollover(now = Date.now()) {
            const currentWeekStart = weekStartOf(now);
            const sessions = this.getSessions();
            const past = sessions.filter(s => s.ts < currentWeekStart);
            if (past.length === 0) return;

            const weeks = this.getWeeks();
            const months = this.getMonths();

            // Gom theo tuần
            const byWeek = {};
            past.forEach(s => { const w = weekStartOf(s.ts); (byWeek[w] = byWeek[w] || []).push(s); });

            Object.keys(byWeek).map(Number).sort((a, b) => a - b).forEach(w => {
                const daily = this.dailyAverages(byWeek[w]);
                const days = Object.keys(daily);
                const mathVals = days.map(d => daily[d].math).filter(v => v !== null);
                const wordVals = days.map(d => daily[d].word).filter(v => v !== null);

                const existing = weeks.find(x => x.weekStart === w);
                const rec = {
                    weekStart: w,
                    math: mathVals.length ? round1(average(mathVals)) : null, mathDays: mathVals.length,
                    word: wordVals.length ? round1(average(wordVals)) : null, wordDays: wordVals.length
                };
                if (existing) Object.assign(existing, rec); else weeks.push(rec);

                // Cộng dồn giá trị từng ngày vào tháng của ngày đó (tuần vắt qua 2 tháng vẫn đúng)
                days.forEach(d => {
                    const mk = monthKeyOf(d);
                    const m = months[mk] = months[mk] || { mathSum: 0, mathDays: 0, wordSum: 0, wordDays: 0 };
                    if (daily[d].math !== null) { m.mathSum += daily[d].math; m.mathDays++; }
                    if (daily[d].word !== null) { m.wordSum += daily[d].word; m.wordDays++; }
                });
            });

            weeks.sort((a, b) => a.weekStart - b.weekStart);
            this.write(this.K_WEEKS, weeks);
            this.write(this.K_MONTHS, months);
            this.write(this.K_SESSIONS, sessions.filter(s => s.ts >= currentWeekStart));
        }

        static saveSession(session) {
            this.rollover();
            const sessions = this.getSessions();
            sessions.push(session);
            this.write(this.K_SESSIONS, sessions);
        }

        static clearAll() {
            [this.K_SESSIONS, this.K_WEEKS, this.K_MONTHS, this.K_OLD].forEach(k => localStorage.removeItem(k));
        }

        /**
         * Dữ liệu biểu đồ cho một chỉ số ('math' | 'word') và một kỳ ('day' | 'week' | 'month').
         * Chỉ trả về các mốc CÓ kết quả.
         */
        static series(type, period) {
            this.rollover();
            const t = (k) => Lang.t(k);
            const daily = this.dailyAverages(this.getSessions().filter(s => s.type === type));
            const points = [];

            if (period === 'day') {
                Object.keys(daily).sort().forEach(k => {
                    if (daily[k][type] === null) return;
                    const d = parseDayKey(k);
                    points.push({ label: `${t('dayNames')[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}`, value: round1(daily[k][type]) });
                });
            } else if (period === 'week') {
                this.getWeeks().forEach(w => {
                    if (w[type] === null || w[type] === undefined) return;
                    points.push({ label: this.weekLabel(w.weekStart), value: w[type] });
                });
                const vals = Object.values(daily).map(v => v[type]).filter(v => v !== null);
                if (vals.length) points.push({ label: this.weekLabel(weekStartOf(Date.now())), value: round1(average(vals)) });
            } else {
                const months = JSON.parse(JSON.stringify(this.getMonths()));
                Object.keys(daily).forEach(k => {
                    if (daily[k][type] === null) return;
                    const mk = monthKeyOf(k);
                    const m = months[mk] = months[mk] || { mathSum: 0, mathDays: 0, wordSum: 0, wordDays: 0 };
                    m[type + 'Sum'] += daily[k][type];
                    m[type + 'Days']++;
                });
                Object.keys(months).sort().forEach(mk => {
                    const m = months[mk];
                    if (!m[type + 'Days']) return;
                    const [y, mo] = mk.split('-');
                    points.push({ label: `${Number(mo)}/${y}`, value: round1(m[type + 'Sum'] / m[type + 'Days']) });
                });
            }
            return points;
        }

        static weekLabel(weekStartTs) {
            const s = new Date(weekStartTs);
            const e = new Date(s.getFullYear(), s.getMonth(), s.getDate() + 6);
            return `${s.getDate()}/${s.getMonth() + 1}–${e.getDate()}/${e.getMonth() + 1}`;
        }
    }

    // ==========================================================================
    // 7. ĐIỀU KHIỂN ỨNG DỤNG
    // ==========================================================================
    class AppController {
        constructor() {
            const saved = SettingsManager.getSettings();
            this.config = { activeMainMode: 'math', opType: saved.defaultOp, questionCount: saved.defaultQCount };
            this.chartPeriod = 'day';
            this.charts = { math: null, word: null };
            this.quizState = { active: false };
            this.wordMemoryState = { active: false };
            this.confirmCallback = null;

            ResultsStore.migrateOld();
            ResultsStore.rollover();

            this.screens = {
                home: document.getElementById('home-screen'),
                quiz: document.getElementById('quiz-screen'),
                wordMemory: document.getElementById('word-memory-screen'),
                result: document.getElementById('result-screen'),
                settings: document.getElementById('settings-screen')
            };
            this.container = document.getElementById('app-container');
            this.handwritingCanvas = new HandwritingCanvas('handwriting-canvas', (val) => { if (val !== '') this.setUserAnswer(val); });

            soundEngine.setMuted(!saved.soundEnabled);
            Lang.apply();
            this.applySettingsUI(saved);
            this.bindEvents();
            this.renderCharts();

            // Nếu app mở xuyên qua 00:01 thứ Hai thì vẫn chốt tuần
            setInterval(() => {
                if (!this.quizState.active && !this.wordMemoryState.active) {
                    ResultsStore.rollover();
                    if (this.screens.home.classList.contains('active')) this.renderCharts();
                }
            }, 60 * 1000);
        }

        // ---------------- Điều hướng ----------------
        switchScreen(name) {
            Object.keys(this.screens).forEach(k => this.screens[k].classList.toggle('active', k === name));
            document.querySelectorAll('.bnav-btn').forEach(btn => {
                const target = btn.dataset.nav;
                btn.classList.toggle('active', target === name || (target === 'home' && ['wordMemory', 'quiz', 'result'].includes(name)));
            });
            this.container?.classList.toggle('in-quiz-mode', name === 'quiz' || name === 'wordMemory');
            if (name === 'home') this.renderCharts();
            window.scrollTo(0, 0);
        }

        isSessionActive() { return this.quizState.active || this.wordMemoryState.active; }

        /** Dừng hẳn phiên đang chơi (không lưu kết quả). */
        stopSession() {
            clearInterval(this.quizState.sessionTimerInterval);
            clearInterval(this.wordMemoryState.memorizeTimer);
            clearTimeout(this.quizState.nextTimeout);
            this.quizState.active = false;
            this.wordMemoryState.active = false;
        }

        goHomeWithConfirm() {
            if (this.isSessionActive()) {
                this.askConfirm(Lang.t('confirmExit'), () => { this.stopSession(); this.switchScreen('home'); });
            } else {
                this.switchScreen('home');
            }
        }

        askConfirm(text, onYes) {
            document.getElementById('confirm-text').textContent = text;
            this.confirmCallback = onYes;
            document.getElementById('confirm-modal').classList.remove('hidden');
        }

        showToast(msg) {
            const toast = document.getElementById('settings-toast');
            if (!toast) return;
            toast.textContent = msg;
            toast.classList.remove('hidden');
            clearTimeout(this.toastTimer);
            this.toastTimer = setTimeout(() => toast.classList.add('hidden'), 2500);
        }

        // ---------------- Cài đặt ----------------
        applySettingsUI(settings) {
            document.querySelectorAll('[data-set-op]').forEach(c => c.classList.toggle('active', c.dataset.setOp === settings.defaultOp));
            document.querySelectorAll('#settings-qcount-segment .segment-btn').forEach(b =>
                b.classList.toggle('active', parseInt(b.dataset.setCount, 10) === settings.defaultQCount));
            const soundToggle = document.getElementById('setting-sound-toggle');
            if (soundToggle) soundToggle.checked = settings.soundEnabled;
            this.updateModeLabels();
        }

        updateModeLabels() {
            const pill = document.getElementById('math-card-pill');
            if (pill) pill.textContent = `${OP_SYMBOLS[this.config.opType] || OP_SYMBOLS.mix} · ${this.config.questionCount}`;
            const readyDesc = document.getElementById('ready-desc');
            if (readyDesc) readyDesc.textContent = `${this.config.questionCount} ${Lang.t('qUnit')} · ${OP_SYMBOLS[this.config.opType] || OP_SYMBOLS.mix}`;
        }

        saveSettingsFromUI() {
            const activeOp = document.querySelector('[data-set-op].active');
            const activeCount = document.querySelector('#settings-qcount-segment .segment-btn.active');
            const soundToggle = document.getElementById('setting-sound-toggle');
            const defaults = SettingsManager.getDefaultSettings();
            const newSettings = {
                defaultOp: activeOp ? activeOp.dataset.setOp : defaults.defaultOp,
                defaultQCount: activeCount ? parseInt(activeCount.dataset.setCount, 10) : defaults.defaultQCount,
                soundEnabled: soundToggle ? soundToggle.checked : defaults.soundEnabled
            };
            SettingsManager.saveSettings(newSettings);
            this.config.opType = newSettings.defaultOp;
            this.config.questionCount = newSettings.defaultQCount;
            soundEngine.setMuted(!newSettings.soundEnabled);
            this.applySettingsUI(newSettings);
            this.showToast(Lang.t('toastSaved'));
        }

        // ---------------- Sự kiện ----------------
        bindEvents() {
            const click = (id, fn) => document.getElementById(id)?.addEventListener('click', fn);
            const withClick = fn => (e) => { soundEngine.playClick(); fn(e); };

            // Ngôn ngữ
            click('lang-toggle-btn', withClick(() => this.setLanguage(Lang.current === 'vi' ? 'en' : 'vi')));
            document.querySelectorAll('[data-set-lang]').forEach(b => b.addEventListener('click', withClick(() => this.setLanguage(b.dataset.setLang))));

            // Âm thanh (nút trên header lưu luôn vào cài đặt)
            click('sound-toggle-btn', () => {
                const s = SettingsManager.getSettings();
                s.soundEnabled = soundEngine.muted;
                SettingsManager.saveSettings(s);
                soundEngine.setMuted(!s.soundEnabled);
                soundEngine.playClick();
            });

            // Logo: dừng phiên và về trang chủ
            click('brand-home-btn', () => this.goHomeWithConfirm());
            document.querySelectorAll('.back-nav-btn').forEach(btn => btn.addEventListener('click', withClick(() => this.goHomeWithConfirm())));

            click('settings-header-btn', withClick(() => { if (!this.isSessionActive()) this.switchScreen('settings'); }));
            click('bnav-home-btn', withClick(() => this.switchScreen('home')));
            click('bnav-settings-btn', withClick(() => this.switchScreen('settings')));

            // Popup xác nhận
            click('confirm-yes-btn', withClick(() => {
                document.getElementById('confirm-modal').classList.add('hidden');
                const cb = this.confirmCallback; this.confirmCallback = null;
                if (cb) cb();
            }));
            click('confirm-no-btn', withClick(() => {
                document.getElementById('confirm-modal').classList.add('hidden');
                this.confirmCallback = null;
            }));

            // Chọn chế độ
            document.querySelectorAll('.game-mode-card').forEach(card => {
                card.addEventListener('click', withClick(() => {
                    document.querySelectorAll('.game-mode-card').forEach(b => b.classList.remove('active'));
                    card.classList.add('active');
                    this.config.activeMainMode = card.dataset.mode;
                }));
            });

            // Nút bắt đầu (chống bấm 2 lần khi có cả touch và click)
            let lastStart = 0;
            const startHandler = (e) => {
                const now = Date.now();
                if (now - lastStart < 350) return;
                lastStart = now;
                if (e && e.cancelable) e.preventDefault();
                soundEngine.playClick();
                if (this.config.activeMainMode === 'word-memory') this.startWordMemoryTest();
                else { this.updateModeLabels(); document.getElementById('ready-modal')?.classList.remove('hidden'); }
            };
            const startBtn = document.getElementById('start-btn');
            startBtn?.addEventListener('click', startHandler);
            startBtn?.addEventListener('touchend', startHandler);

            click('ready-start-btn', withClick(() => { document.getElementById('ready-modal')?.classList.add('hidden'); this.startQuiz(); }));
            click('ready-cancel-btn', withClick(() => document.getElementById('ready-modal')?.classList.add('hidden')));

            // Ngày / Tuần / Tháng
            document.querySelectorAll('#home-period-toggle .period-btn').forEach(btn => {
                btn.addEventListener('click', withClick(() => {
                    document.querySelectorAll('#home-period-toggle .period-btn').forEach(b => b.classList.remove('active'));
                    btn.classList.add('active');
                    this.chartPeriod = btn.dataset.period;
                    this.renderCharts();
                }));
            });

            // Màn hình cài đặt
            document.querySelectorAll('[data-set-op]').forEach(chip => chip.addEventListener('click', withClick(() => {
                document.querySelectorAll('[data-set-op]').forEach(c => c.classList.remove('active'));
                chip.classList.add('active');
            })));
            document.querySelectorAll('#settings-qcount-segment .segment-btn').forEach(btn => btn.addEventListener('click', withClick(() => {
                document.querySelectorAll('#settings-qcount-segment .segment-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
            })));
            click('save-settings-btn', withClick(() => this.saveSettingsFromUI()));
            click('reset-settings-btn', withClick(() => this.askConfirm(Lang.t('confirmReset'), () => {
                const d = SettingsManager.getDefaultSettings();
                SettingsManager.saveSettings(d);
                this.config.opType = d.defaultOp;
                this.config.questionCount = d.defaultQCount;
                soundEngine.setMuted(!d.soundEnabled);
                this.applySettingsUI(d);
                this.showToast(Lang.t('toastReset'));
            })));
            click('clear-history-btn', withClick(() => this.askConfirm(Lang.t('confirmClear'), () => {
                ResultsStore.clearAll();
                this.renderCharts();
                this.showToast(Lang.t('toastCleared'));
            })));

            // Bàn phím số / trắc nghiệm
            const numpadBtn = document.getElementById('mode-numpad-btn');
            const mcqBtn = document.getElementById('mode-mcq-btn');
            const numpadView = document.getElementById('numpad-view');
            const mcqView = document.getElementById('mcq-view');
            numpadBtn?.addEventListener('click', withClick(() => {
                numpadBtn.classList.add('active'); mcqBtn?.classList.remove('active');
                numpadView?.classList.remove('hidden'); mcqView?.classList.add('hidden');
            }));
            mcqBtn?.addEventListener('click', withClick(() => {
                mcqBtn.classList.add('active'); numpadBtn?.classList.remove('active');
                mcqView?.classList.remove('hidden'); numpadView?.classList.add('hidden');
            }));

            document.querySelectorAll('.num-btn[data-val]').forEach(btn => btn.addEventListener('click', withClick(() => {
                if (this.quizState.userAnswerInput.length < 4) this.setUserAnswer(this.quizState.userAnswerInput + btn.dataset.val);
            })));
            click('btn-clear-num', withClick(() => this.setUserAnswer('')));
            click('btn-backspace', withClick(() => this.setUserAnswer(this.quizState.userAnswerInput.slice(0, -1))));
            click('submit-answer-btn', () => this.submitCurrentAnswer());
            click('skip-q-btn', withClick(() => this.skipCurrentQuestion()));

            // Nhớ từ
            click('wm-early-submit-btn', withClick(() => this.transitionToWordRecallPhase()));
            click('wm-finish-recall-btn', withClick(() => this.scoreWordMemoryTest()));
            click('retry-btn', withClick(() => this.startQuiz()));
            click('result-home-btn', withClick(() => this.switchScreen('home')));
            click('wm-retry-btn', withClick(() => this.startWordMemoryTest()));
            click('wm-home-btn', withClick(() => this.switchScreen('home')));

            // Bàn phím máy tính
            window.addEventListener('keydown', (e) => {
                if (!this.quizState.active || !this.screens.quiz.classList.contains('active')) return;
                if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
                if (e.key >= '0' && e.key <= '9') {
                    e.preventDefault();
                    if (this.quizState.userAnswerInput.length < 4) this.setUserAnswer(this.quizState.userAnswerInput + e.key);
                } else if (e.key === 'Backspace') {
                    e.preventDefault(); this.setUserAnswer(this.quizState.userAnswerInput.slice(0, -1));
                } else if (e.key === 'Escape' || e.key === 'c' || e.key === 'C') {
                    e.preventDefault(); this.setUserAnswer('');
                } else if (e.key === 'Enter') {
                    e.preventDefault(); this.submitCurrentAnswer();
                }
            });
        }

        setLanguage(lang) {
            Lang.set(lang);
            this.updateModeLabels();
            this.renderCharts();
            if (this.quizState.active) this.renderQuestionLabels();
            if (this.wordMemoryState.active) this.renderWordPhaseLabels();
        }

        // ==========================================================================
        // 8. TÍNH NHANH (đúng mới qua câu; Bỏ qua thì sang câu mới)
        // ==========================================================================
        startQuiz() {
            this.stopSession();
            const questions = [];
            for (let i = 0; i < this.config.questionCount; i++) questions.push(MathGenerator.generate(this.config.opType));

            this.quizState = {
                active: true, currentQIndex: 0, questions,
                // Hàng đợi câu chưa làm đúng. Bỏ qua = đưa câu xuống cuối hàng đợi.
                queue: questions.map((_, i) => i),
                qStats: questions.map(() => ({ wrongTries: 0, skips: 0, timeSec: 0 })),
                currentStreak: 0, maxStreak: 0,
                userAnswerInput: '', isTransitioning: false,
                sessionTimerInterval: null, nextTimeout: null,
                questionStartTime: Date.now(), sessionStartTime: Date.now()
            };

            this.switchScreen('quiz');
            this.startSessionTimer();
            this.loadNextQuestion();
        }

        startSessionTimer() {
            const timeEl = document.getElementById('quiz-total-time-text');
            const update = () => {
                const sec = Math.floor((Date.now() - this.quizState.sessionStartTime) / 1000);
                if (timeEl) timeEl.textContent = `${pad2(Math.floor(sec / 60))}:${pad2(sec % 60)}`;
            };
            update();
            this.quizState.sessionTimerInterval = setInterval(update, 1000);
        }

        renderQuestionLabels() {
            const q = this.quizState.questions[this.quizState.currentQIndex];
            if (!q) return;
            document.getElementById('op-type-tag').textContent = `${q.symbol} ${Lang.t(OP_KEYS[q.op])}`;
        }

        /** Lấy câu đầu hàng đợi; hết hàng đợi (tất cả đã đúng) mới kết thúc lượt. */
        loadNextQuestion() {
            if (!this.quizState.active) return;
            if (this.quizState.queue.length === 0) { this.finishQuiz(); return; }

            const index = this.quizState.queue[0];
            const q = this.quizState.questions[index];
            Object.assign(this.quizState, { isTransitioning: false, currentQIndex: index, userAnswerInput: '', questionStartTime: Date.now() });

            const card = document.getElementById('question-card');
            card?.classList.remove('correct-flash', 'wrong-flash');
            card?.querySelector('.quiz-encouragement-toast')?.remove();
            this.renderAnswerPreview('');

            const total = this.quizState.questions.length;
            const solved = total - this.quizState.queue.length;
            document.getElementById('quiz-progress-text').textContent = `${solved + 1}/${total}`;
            document.getElementById('quiz-progress-fill').style.width = `${((solved + 1) / total) * 100}%`;
            // Chỉ còn 1 câu thì không bỏ qua được nữa
            const skipBtn = document.getElementById('skip-q-btn');
            if (skipBtn) skipBtn.disabled = this.quizState.queue.length <= 1;

            const streakBadge = document.getElementById('streak-badge');
            if (this.quizState.currentStreak >= 2) {
                streakBadge?.classList.remove('hidden');
                document.getElementById('streak-count').textContent = this.quizState.currentStreak;
            } else {
                streakBadge?.classList.add('hidden');
            }

            this.renderQuestionLabels();
            document.getElementById('math-expr').textContent = `${q.exprStr} = ?`;

            const mcqBtns = document.querySelectorAll('.mcq-option-btn');
            q.choices.forEach((val, idx) => {
                const btn = mcqBtns[idx];
                if (!btn) return;
                btn.textContent = val;
                btn.classList.remove('correct', 'incorrect');
                btn.disabled = false;
                btn.onclick = () => {
                    if (this.quizState.isTransitioning) return;
                    soundEngine.playClick();
                    this.quizState.userAnswerInput = String(val);
                    this.renderAnswerPreview(String(val));
                    this.evaluateAnswer(String(val), btn);
                };
            });
        }

        renderAnswerPreview(val) {
            const preview = document.getElementById('user-answer-preview');
            if (!preview) return;
            preview.classList.remove('correct', 'incorrect');
            if (val === '') preview.innerHTML = '<span class="placeholder">?</span>';
            else preview.innerHTML = `<span class="entered-val" style="font-size:2rem; font-weight:900; color:var(--primary);">${escapeHtml(val)}</span>`;
        }

        /** Cập nhật ô trả lời; tự chấm khi gõ đủ số chữ số của đáp án. */
        setUserAnswer(val) {
            if (!this.quizState.active || this.quizState.isTransitioning) return;
            this.quizState.userAnswerInput = val;
            this.renderAnswerPreview(val);
            const q = this.quizState.questions[this.quizState.currentQIndex];
            if (q && val !== '' && val.length >= String(q.answer).length) this.evaluateAnswer(val);
        }

        submitCurrentAnswer() {
            if (!this.quizState.active || this.quizState.isTransitioning || this.quizState.userAnswerInput === '') return;
            this.evaluateAnswer(this.quizState.userAnswerInput);
        }

        skipCurrentQuestion() {
            if (!this.quizState.active || this.quizState.isTransitioning) return;
            if (this.quizState.queue.length <= 1) return;
            this.quizState.isTransitioning = true;
            this.quizState.currentStreak = 0;
            this.addTimeToCurrent();
            this.quizState.qStats[this.quizState.currentQIndex].skips++;
            // Không hiện đáp án: người chơi phải quay lại làm đúng câu này
            this.quizState.queue.push(this.quizState.queue.shift());
            this.showEncouragementToast(Lang.t('skipLater'));
            this.quizState.nextTimeout = setTimeout(() => this.loadNextQuestion(), 900);
        }

        addTimeToCurrent() {
            this.quizState.qStats[this.quizState.currentQIndex].timeSec += (Date.now() - this.quizState.questionStartTime) / 1000;
        }

        evaluateAnswer(valStr, clickedBtn = null) {
            if (this.quizState.isTransitioning) return;
            this.quizState.isTransitioning = true;

            const q = this.quizState.questions[this.quizState.currentQIndex];
            const isCorrect = parseInt(valStr, 10) === q.answer;
            const card = document.getElementById('question-card');
            const preview = document.getElementById('user-answer-preview');

            if (isCorrect) {
                soundEngine.playCorrect();
                card?.classList.remove('wrong-flash'); card?.classList.add('correct-flash');
                preview?.classList.add('correct');
                clickedBtn?.classList.add('correct');
                this.quizState.currentStreak++;
                this.quizState.maxStreak = Math.max(this.quizState.maxStreak, this.quizState.currentStreak);
                this.addTimeToCurrent();
                this.quizState.queue.shift();
                this.quizState.nextTimeout = setTimeout(() => this.loadNextQuestion(), 600);
            } else {
                // Sai: giữ nguyên câu, cho làm lại (đúng mới qua). Không làm lộ đáp án.
                soundEngine.playWrong();
                card?.classList.remove('correct-flash'); card?.classList.add('wrong-flash');
                preview?.classList.add('incorrect');
                clickedBtn?.classList.add('incorrect');
                this.quizState.qStats[this.quizState.currentQIndex].wrongTries++;
                this.quizState.currentStreak = 0;
                this.showEncouragementToast(Lang.t('tryAgain'));
                this.quizState.nextTimeout = setTimeout(() => {
                    if (!this.quizState.active) return;
                    this.quizState.isTransitioning = false;
                    this.quizState.userAnswerInput = '';
                    this.renderAnswerPreview('');
                    card?.classList.remove('wrong-flash');
                    clickedBtn?.classList.remove('incorrect');
                    clickedBtn && (clickedBtn.disabled = true); // không bấm lại đáp án đã sai
                }, 700);
            }
        }

        showEncouragementToast(msg) {
            const card = document.getElementById('question-card');
            if (!card) return;
            let toast = card.querySelector('.quiz-encouragement-toast');
            if (!toast) {
                toast = document.createElement('div');
                toast.className = 'quiz-encouragement-toast';
                card.appendChild(toast);
            }
            toast.textContent = msg;
            clearTimeout(this.encourageTimer);
            this.encourageTimer = setTimeout(() => toast?.remove(), 1500);
        }

        finishQuiz() {
            clearInterval(this.quizState.sessionTimerInterval);
            this.quizState.active = false;

            const results = this.quizState.questions.map((q, i) => ({
                expr: q.exprStr, answer: q.answer,
                skips: this.quizState.qStats[i].skips,
                wrongTries: this.quizState.qStats[i].wrongTries,
                timeSec: round1(this.quizState.qStats[i].timeSec)
            }));
            const total = results.length;
            const timeSec = Math.max(1, Math.round((Date.now() - this.quizState.sessionStartTime) / 1000));
            const correct = total; // lượt chỉ kết thúc khi mọi câu đã làm đúng
            const skipped = results.filter(r => r.skips > 0).length;
            const wrongTries = results.reduce((a, r) => a + r.wrongTries, 0);
            const secPerQ = round1(timeSec / total);

            ResultsStore.saveSession({ ts: Date.now(), type: 'math', op: this.config.opType, total, correct, skipped, wrongTries, timeSec, secPerQ });

            document.getElementById('res-correct-count').textContent = `${total} ${Lang.t('qUnit')}`;
            const extra = [];
            if (skipped) extra.push(`⏭️ ${skipped} ${Lang.t('skippedShort')}`);
            if (wrongTries) extra.push(`❌ ${wrongTries} ${Lang.t('wrongTries')}`);
            document.getElementById('res-skip-info').textContent = extra.join(' · ');
            document.getElementById('res-total-time').textContent = fmtDuration(timeSec);
            document.getElementById('res-avg-speed').textContent = `${secPerQ}s`;
            document.getElementById('res-max-streak').textContent = `${this.quizState.maxStreak} 🔥`;

            const list = document.getElementById('session-questions-list');
            list.innerHTML = '';
            results.forEach((r, idx) => {
                const row = document.createElement('div');
                const clean = r.skips === 0 && r.wrongTries === 0;
                row.className = `q-item-row ${clean ? 'is-correct' : 'is-wrong'}`;
                const status = `${r.skips ? '⏭️' : '✅'} ${r.answer}`;
                const tries = r.wrongTries ? `<span class="q-item-tries">❌×${r.wrongTries}</span>` : '';
                row.innerHTML = `
                    <div class="q-item-expr">${idx + 1}. ${escapeHtml(r.expr)}</div>
                    <div class="q-item-ans">${status} ${tries}</div>
                    <div class="q-item-time">⏱️ ${r.timeSec}s</div>`;
                list.appendChild(row);
            });

            if (skipped === 0 && wrongTries === 0 && window.confetti) {
                window.confetti({ particleCount: 90, spread: 70 });
                soundEngine.playFanfare();
            }
            this.switchScreen('result');
        }

        // ==========================================================================
        // 9. NHỚ TỪ
        // ==========================================================================
        startWordMemoryTest() {
            this.stopSession();
            const words = shuffleArray(getWordBank()).slice(0, 20);
            this.wordMemoryState = { active: true, currentWords: words, memorizeTimer: null, timeRemaining: 120, memorizeStartTime: Date.now(), phase: 1 };

            document.getElementById('wm-memorize-phase')?.classList.remove('hidden');
            document.getElementById('wm-recall-phase')?.classList.add('hidden');
            document.getElementById('wm-result-phase')?.classList.add('hidden');
            document.getElementById('wm-timer-badge')?.classList.remove('hidden');
            this.renderWordPhaseLabels();

            const grid = document.getElementById('wm-words-grid');
            grid.innerHTML = '';
            words.forEach((w, idx) => {
                const chip = document.createElement('div');
                chip.className = 'word-chip';
                chip.innerHTML = `<span class="word-num">${idx + 1}</span><span class="word-text">${escapeHtml(w)}</span>`;
                grid.appendChild(chip);
            });

            this.switchScreen('wordMemory');
            this.startMemorizeTimer();
        }

        renderWordPhaseLabels() {
            const st = document.getElementById('wm-status-text');
            if (st) st.textContent = this.wordMemoryState.phase === 2 ? `2/2 · ${Lang.t('wmPhase2')}` : `1/2 · ${Lang.t('wmPhase1')}`;
            document.querySelectorAll('.recall-input').forEach((inp, i) => { inp.placeholder = `${Lang.t('wordPlaceholder')} ${i + 1}`; });
        }

        startMemorizeTimer() {
            const timerText = document.getElementById('wm-timer-text');
            const update = () => {
                const rem = this.wordMemoryState.timeRemaining;
                if (timerText) timerText.textContent = `${Math.floor(rem / 60)}:${pad2(rem % 60)}`;
            };
            update();
            this.wordMemoryState.memorizeTimer = setInterval(() => {
                this.wordMemoryState.timeRemaining--;
                update();
                if (this.wordMemoryState.timeRemaining <= 0) {
                    soundEngine.playWrong();
                    this.transitionToWordRecallPhase();
                }
            }, 1000);
        }

        transitionToWordRecallPhase() {
            clearInterval(this.wordMemoryState.memorizeTimer);
            this.wordMemoryState.phase = 2;
            document.getElementById('wm-memorize-phase')?.classList.add('hidden');
            document.getElementById('wm-recall-phase')?.classList.remove('hidden');
            document.getElementById('wm-timer-badge')?.classList.add('hidden');

            const grid = document.getElementById('wm-recall-grid');
            grid.innerHTML = '';
            for (let i = 0; i < 20; i++) {
                const item = document.createElement('div');
                item.className = 'recall-item';
                item.innerHTML = `<span class="recall-num">${i + 1}.</span><input type="text" class="recall-input" data-idx="${i}" autocomplete="off" autocapitalize="off" spellcheck="false">`;
                grid.appendChild(item);
            }
            this.renderWordPhaseLabels();
        }

        /** So khớp không phân biệt hoa thường và dấu tiếng Việt. */
        static normalizeWord(str) {
            return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/\s+/g, ' ').trim();
        }

        scoreWordMemoryTest() {
            if (!this.wordMemoryState.active) return;
            const entered = Array.from(document.querySelectorAll('.recall-input')).map(inp => inp.value.trim());
            const targets = this.wordMemoryState.currentWords.map(w => AppController.normalizeWord(w));
            const matched = new Set();

            // Mỗi ô chỉ được tính đúng nếu khớp một từ gốc CHƯA được tính (không đếm trùng)
            const rowIsMatch = entered.map(val => {
                const n = AppController.normalizeWord(val);
                if (!n) return false;
                const idx = targets.findIndex((t, i) => !matched.has(i) && t === n);
                if (idx === -1) return false;
                matched.add(idx);
                return true;
            });

            const correct = matched.size;
            const timeSec = Math.round((Date.now() - this.wordMemoryState.memorizeStartTime) / 1000);
            this.wordMemoryState.active = false;

            ResultsStore.saveSession({ ts: Date.now(), type: 'word', total: 20, correct, timeSec });

            document.getElementById('wm-recall-phase')?.classList.add('hidden');
            document.getElementById('wm-result-phase')?.classList.remove('hidden');
            document.getElementById('wm-res-correct-count').textContent = `${correct} / 20`;
            document.getElementById('wm-res-memo-time').textContent = fmtDuration(timeSec);

            // Bảng đối chiếu: mỗi từ gốc một dòng. Nhớ được: chỉ dấu tick. Chưa nhớ được: dấu X.
            const list = document.getElementById('wm-comparison-list');
            list.innerHTML = '';
            this.wordMemoryState.currentWords.forEach((word, idx) => {
                const ok = matched.has(idx);
                const row = document.createElement('div');
                row.className = `wm-comp-row ${ok ? 'is-correct' : 'is-missed'}`;
                row.innerHTML = `<div class="wm-target-word">${ok ? '✅' : '❌'} ${idx + 1}. ${escapeHtml(word)}</div>`;
                list.appendChild(row);
            });
            // Các từ đã gõ nhưng không khớp (nếu có)
            const extras = entered.filter((v, i) => v && !rowIsMatch[i]);
            if (extras.length) {
                const row = document.createElement('div');
                row.className = 'wm-extra-row';
                row.textContent = `${Lang.t('extraTyped')}: ${extras.join(', ')}`;
                list.appendChild(row);
            }

            if (correct >= 16 && window.confetti) {
                window.confetti({ particleCount: 90, spread: 70 });
                soundEngine.playFanfare();
            } else {
                soundEngine.playCorrect();
            }
        }

        // ==========================================================================
        // 10. BIỂU ĐỒ TRANG CHỦ
        // ==========================================================================
        renderCharts() {
            this.renderOneChart('math', 'math-chart', 'math-chart-empty', '#0284C7', 'rgba(2,132,199,0.15)', null);
            this.renderOneChart('word', 'word-chart', 'word-chart-empty', '#8B5CF6', 'rgba(139,92,246,0.18)', 20);
        }

        renderOneChart(type, canvasId, emptyId, color, fill, yMax) {
            const canvas = document.getElementById(canvasId);
            const empty = document.getElementById(emptyId);
            if (!canvas) return;
            const points = ResultsStore.series(type, this.chartPeriod);

            if (this.charts[type]) { this.charts[type].destroy(); this.charts[type] = null; }

            if (points.length === 0 || typeof Chart === 'undefined') {
                empty?.classList.remove('hidden');
                if (empty && typeof Chart === 'undefined' && points.length) {
                    empty.textContent = points.map(p => `${p.label}: ${p.value}`).join(' · ');
                } else if (empty) {
                    empty.textContent = Lang.t('noData');
                }
                return;
            }
            empty?.classList.add('hidden');

            const font = { family: 'Nunito', size: 11, weight: '700' };
            // Ghi số ngay trên mỗi chấm
            const valueLabels = {
                id: 'valueLabels',
                afterDatasetsDraw(chart) {
                    const ctx = chart.ctx;
                    ctx.save();
                    ctx.font = '800 12px Nunito, sans-serif';
                    ctx.fillStyle = color;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'bottom';
                    chart.getDatasetMeta(0).data.forEach((pt, i) => ctx.fillText(chart.data.datasets[0].data[i], pt.x, pt.y - 8));
                    ctx.restore();
                }
            };
            const maxVal = Math.max(...points.map(p => p.value));
            this.charts[type] = new Chart(canvas.getContext('2d'), {
                type: 'line',
                plugins: [valueLabels],
                data: {
                    labels: points.map(p => p.label),
                    datasets: [{
                        data: points.map(p => p.value),
                        borderColor: color,
                        backgroundColor: fill,
                        fill: false,
                        tension: 0.3,
                        pointRadius: 6,
                        pointHoverRadius: 8,
                        pointBackgroundColor: color,
                        borderWidth: 3
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    layout: { padding: { top: 18, left: 8, right: 8 } },
                    plugins: { legend: { display: false }, tooltip: { titleFont: font, bodyFont: font } },
                    scales: {
                        x: { offset: true, grid: { display: false }, ticks: { color: '#64748B', font } },
                        y: {
                            beginAtZero: true,
                            ...(yMax ? { max: yMax } : { suggestedMax: Math.ceil(maxVal * 1.2) }),
                            grid: { color: 'rgba(148,163,184,0.15)' },
                            ticks: { color: '#94A3B8', font, precision: 0 }
                        }
                    }
                }
            });
        }
    }

    // ==========================================================================
    // 11. NÃO NÂNG TẠ: % sức mạnh từ 10% (đỏ) lên 99% (xanh lá)
    // ==========================================================================
    function startPowerMeter() {
        const pctEl = document.getElementById('power-pct');
        const fillEl = document.getElementById('power-fill');
        const svg = document.querySelector('.brain-lifter');
        if (!pctEl || !fillEl || !svg) return;
        const lift = svg.querySelector('.lift');
        const body = svg.querySelector('.brain-body');
        const rays = [...svg.querySelectorAll('.ray-group')];
        const grooves = [...svg.querySelectorAll('.b-groove')]; // nếp nhăn hiện dần theo mốc data-at
        const RAY_AT = [40, 60, 80, 90];          // mốc hiện thêm từng nhóm tia sáng
        const MIN = 10, MAX = 99, HOLD_MS = 2500;
        // Tốc độ tăng %/giây: đều đến 20%, tăng dần 20→60%, từ 60% trở đi tăng nhanh hơn
        const speedAt = (p) => p < 20 ? 4 : p < 60 ? 4 + (p - 20) * 0.2 : 12 + (p - 60) * 0.55;
        // Thời gian 1 lần nâng tạ (giây), cũng nhanh dần theo cùng mốc
        // Thời gian 1 lần nâng tạ (giây): nhanh dần đều ngay từ 10%
        const periodAt = (p) => 1.0 - (p - MIN) * (1.0 - 0.3) / (MAX - MIN);

        const paint = (v) => {
            const k = (v - MIN) / (MAX - MIN);
            const hue = Math.round(k * 92);            // 0 = đỏ → 92 = xanh lá chanh
            const color = `hsl(${hue}, 80%, 42%)`;
            pctEl.textContent = `${Math.round(v)}%`;
            pctEl.style.color = color;
            fillEl.style.width = `${v}%`;
            fillEl.style.background = color;
            svg.style.setProperty('--b-fill', `hsl(${hue}, 85%, ${68 - k * 16}%)`);
            svg.style.setProperty('--b-stroke', `hsl(${hue}, 75%, ${48 - k * 12}%)`);
            // nếp nhăn sáng dần cùng lúc với từng nhóm tia sáng
            const glow = RAY_AT.filter(a => v >= a).length / RAY_AT.length;
            svg.style.setProperty('--b-groove', `hsl(${hue + 8}, ${95 - glow * 35}%, ${84 - k * 14 + glow * (16 + k * 14)}%)`);
            svg.style.setProperty('--b-groove-glow', glow ? `drop-shadow(0 0 ${1 + glow * 3}px rgba(186, 230, 253, ${0.5 + glow * 0.5}))` : 'none');
            svg.style.setProperty('--b-limb', `hsl(${hue}, 70%, ${58 - k * 14}%)`);
            body.style.filter = k > 0.3 ? `drop-shadow(0 0 ${Math.round((k - 0.3) * 18)}px hsla(${hue}, 100%, 55%, 0.85))` : 'none';
            rays.forEach((r, i) => r.classList.toggle('on', v >= RAY_AT[i]));
            grooves.forEach(g => g.classList.toggle('show', v >= +g.dataset.at));
        };
        const pose = (u) => { // u: 0 = tạ ở dưới, 1 = tạ ở trên
            lift.style.transform = `translateY(${(28 * (1 - u)).toFixed(2)}px)`;
            body.style.transform = `scale(${(1.04 - 0.06 * u).toFixed(3)}, ${(0.95 + 0.08 * u).toFixed(3)})`;
        };

        if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) { paint(MAX); pose(1); return; }

        let last = performance.now(), phase = 0, v = MIN, holdUntil = 0;
        const tick = (now) => {
            const dt = Math.min(0.1, (now - last) / 1000);
            last = now;
            if (v < MAX) {
                v = Math.min(MAX, v + speedAt(v) * dt);
                if (v >= MAX) holdUntil = now + HOLD_MS;
            } else if (now >= holdUntil) {
                v = MIN;
            }
            paint(v);
            phase = (phase + dt / periodAt(v)) % 1;
            pose((1 - Math.cos(phase * 2 * Math.PI)) / 2);
            requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
    }

    document.addEventListener('DOMContentLoaded', () => {
        window.app = new AppController();
        startPowerMeter();
    });

    // Cho phép kiểm thử
    window.__TB__ = { ResultsStore, weekStartOf, MathGenerator, WORDS_VI, WORDS_EN };
})();
