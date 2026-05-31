export type Tone = 'formal' | 'casual' | 'playful';

export interface CopyStrings {
  tagline: string;
  heroSub: string;
  placeholder: string;
  addBtn: string;
  searchBtn: string;
  trendingBtn: string;
  resultsBtn: string;
  chipsLabel: string;
  quickAdd: string;
  feedTrendingTitle: string;
  feedTrendingSub: string;
  feedResultsTitle: string;
  feedResultsSub: string;
  seeMore: string;
  backToTop: string;
  matchSuffix: string;
  missing: string;
  why: string;
  // Hybrid search (Phase 1)
  ingFieldLabel: string;
  ftFieldLabel: string;
  ftPlaceholder: string;
  combineHint: string;
}

export const COPY: Record<Tone, CopyStrings> = {
  formal: {
    tagline: 'Trợ lý nấu ăn AI · biết bạn có gì, đoán bạn thích gì',
    heroSub: 'AI gợi ý món ăn dựa trên nguyên liệu sẵn có và khẩu vị của bạn.',
    placeholder: 'cà chua, trứng, hành lá…',
    addBtn: 'Thêm',
    searchBtn: 'Tìm món ăn',
    trendingBtn: 'Đang thịnh hành',
    resultsBtn: 'Kết quả của bạn',
    chipsLabel: 'Nguyên liệu đã thêm',
    quickAdd: 'Gợi ý nhanh',
    feedTrendingTitle: 'Món thịnh hành tối nay',
    feedTrendingSub: 'Được nhiều người nấu trong 24 giờ qua.',
    feedResultsTitle: 'Đề xuất cho bạn',
    feedResultsSub: 'Sắp xếp theo độ phù hợp với nguyên liệu của bạn.',
    seeMore: 'Xem thêm món',
    backToTop: 'Lên đầu trang',
    matchSuffix: '% phù hợp',
    missing: 'Cần thêm',
    why: 'Vì sao món này',
    ingFieldLabel: 'Nguyên liệu sẵn có',
    ftFieldLabel: 'Tên hoặc kiểu món',
    ftPlaceholder: 'món Việt, canh chua, ăn chay…',
    combineHint: 'Tìm kết hợp nguyên liệu + từ khóa',
  },
  casual: {
    tagline: 'Tủ lạnh có gì, AI nấu được đó',
    heroSub: 'Gõ vài nguyên liệu, tụi mình lo phần còn lại — ưu tiên món bạn (và người giống bạn) sẽ thích.',
    placeholder: 'cà chua, trứng, hành lá…',
    addBtn: 'Thêm',
    searchBtn: 'Tìm món',
    trendingBtn: 'Thịnh hành',
    resultsBtn: 'Kết quả',
    chipsLabel: 'Đang có trong tủ',
    quickAdd: 'Thêm nhanh',
    feedTrendingTitle: 'Đang hot hôm nay',
    feedTrendingSub: 'Mấy món được nấu nhiều nhất 24h qua.',
    feedResultsTitle: 'Gợi ý cho bạn',
    feedResultsSub: 'Đã lọc theo gu của bạn và nguyên liệu đang có.',
    seeMore: 'Xem thêm',
    backToTop: 'Lên đầu',
    matchSuffix: '% hợp gu',
    missing: 'Thiếu',
    why: 'Vì sao gợi món này',
    ingFieldLabel: 'Đang có trong tủ',
    ftFieldLabel: 'Tên / kiểu món',
    ftPlaceholder: 'món việt, canh chua, nhanh gọn…',
    combineHint: 'Gộp nguyên liệu + từ khóa để tìm',
  },
  playful: {
    tagline: 'Tủ lạnh biết nói. AI biết nấu. 🍳',
    heroSub: 'Gõ đại vài thứ trong tủ. AI quật ra menu nóng hổi, kèm điểm từ mấy đứa cùng gu với bạn.',
    placeholder: 'gõ đại đi: trứng, cà chua, hành…',
    addBtn: 'Thêm vô',
    searchBtn: 'Quẩy menu',
    trendingBtn: '🔥 Đang trend',
    resultsBtn: '🍽 Menu của bạn',
    chipsLabel: 'Đang quăng vô nồi',
    quickAdd: 'Tiện tay thêm',
    feedTrendingTitle: '🔥 Đang trend tối nay',
    feedTrendingSub: 'Mấy món được quẩy nhiều nhất 24h qua.',
    feedResultsTitle: 'Tối nay quẩy mấy món này',
    feedResultsSub: 'Đã lọc theo gu của bạn — đảm bảo không nhạt.',
    seeMore: 'Quẩy thêm món',
    backToTop: 'Trên đầu',
    matchSuffix: '% trúng đài',
    missing: 'Còn thiếu',
    why: 'Vì sao trúng',
    ingFieldLabel: 'Quăng vô nồi',
    ftFieldLabel: 'Thèm kiểu gì',
    ftPlaceholder: 'món việt, cay cay, nhanh gọn…',
    combineHint: 'Trộn nguyên liệu + từ khóa cho chuẩn',
  },
};

export const SUGGEST_POOL = [
  'tỏi', 'gừng', 'nấm', 'cải thảo', 'tôm', 'dưa leo',
  'ớt chuông', 'thịt heo', 'đậu hũ', 'rau muống',
  'cà rốt', 'khoai tây', 'cá hồi', 'mì trứng',
];

export const DEFAULT_TONE: Tone = 'casual';
