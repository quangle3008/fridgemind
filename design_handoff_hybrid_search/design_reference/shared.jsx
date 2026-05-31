// shared.jsx — mock dataset + ingredient hook + multi-tone copy
// Recipes are seeded with image placeholder colors + popularity scores so
// the same array can power both the search-results feed and the trending
// feed (sorted differently).

const COPY = {
  formal: {
    tagline: 'Trợ lý nấu ăn AI · biết bạn có gì, đoán bạn thích gì',
    heroTitle: 'Nhập nguyên liệu, tìm món phù hợp',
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
    heroTitle: 'Tủ lạnh đang có gì?',
    heroSub: 'Gõ vài nguyên liệu, tụi mình lo phần còn lại — ưu tiên món bạn (và người giống bạn) sẽ thích.',
    placeholder: 'cà chua, trứng, hành lá…',
    addBtn: 'Thêm',
    searchBtn: 'Tìm món',
    trendingBtn: 'Thịnh hành',
    resultsBtn: 'Kết quả',
    chipsLabel: 'Đang có trong tủ',
    quickAdd: 'Thêm nhanh',
    feedTrendingTitle: 'Đang hot tối nay',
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
    heroTitle: 'Tối nay quẩy món gì?',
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

const SUGGEST_POOL = [
  'tỏi', 'gừng', 'nấm', 'cải thảo', 'tôm', 'dưa leo',
  'ớt chuông', 'thịt heo', 'đậu hũ', 'rau muống',
  'cà rốt', 'khoai tây', 'cá hồi', 'mì trứng',
];

// 16 real Vietnamese + everyday dishes. `color` picks a placeholder block
// tone; `pop` is the popularity score that drives the trending feed.
// `details` holds production-shape fields the modal reads (ingredients with
// quantity, instructions, servings, nutrition, imageUrl, etc.).
const RECIPES = [
  { id: 1,  name: 'Trứng chiên cà chua',    en: 'Tomato omelette',         time: 12, diff: 'Dễ',         rating: 4.8, reviews: 2310, match: 96, have: ['trứng','cà chua','hành lá'],       need: [],                why: 'Bạn đã nấu món tương tự 4 lần',                  tag: 'Bữa sáng',     color: 'tomato',   pop: 92, cookedToday: 1240 },
  { id: 2,  name: 'Bò xào rau muống',       en: 'Beef & morning glory',    time: 18, diff: 'Dễ',         rating: 4.7, reviews: 1840, match: 91, have: ['thịt bò','rau muống','tỏi'],        need: ['dầu hào'],       why: 'Người cùng gu chấm 4.7★',                         tag: 'Bữa chính',    color: 'spring',   pop: 88, cookedToday: 980 },
  { id: 3,  name: 'Canh chua đậu hũ',       en: 'Sweet-sour tofu soup',    time: 25, diff: 'Trung bình', rating: 4.6, reviews: 980,  match: 87, have: ['đậu hũ','cà chua','hành lá'],       need: ['me chua'],       why: 'Hợp khẩu vị chua nhẹ của bạn',                    tag: 'Canh',         color: 'sun',      pop: 74, cookedToday: 540 },
  { id: 4,  name: 'Cơm rang trứng cà chua', en: 'Tomato egg fried rice',   time: 15, diff: 'Dễ',         rating: 4.5, reviews: 3120, match: 84, have: ['trứng','cà chua','hành lá'],        need: ['cơm nguội'],     why: 'Hot trong nhóm sinh viên',                        tag: 'Bữa nhanh',    color: 'ocean',    pop: 90, cookedToday: 1180 },
  { id: 5,  name: 'Phở bò',                 en: 'Vietnamese pho',          time: 90, diff: 'Khó',        rating: 4.9, reviews: 5420, match: 78, have: ['thịt bò','hành lá'],                need: ['xương ống','bánh phở','hoa hồi'], why: 'Món quốc dân, ai cũng chấm cao',  tag: 'Bữa chính',    color: 'rust',     pop: 99, cookedToday: 2310 },
  { id: 6,  name: 'Bún chả',                en: 'Bun cha (grilled pork)',  time: 45, diff: 'Trung bình', rating: 4.8, reviews: 4180, match: 70, have: [],                                   need: ['thịt heo','bún','rau sống'], why: 'Người Hà Nội chấm 4.9★', tag: 'Bữa chính',    color: 'rust',     pop: 95, cookedToday: 1820 },
  { id: 7,  name: 'Gỏi cuốn tôm thịt',      en: 'Fresh spring rolls',      time: 30, diff: 'Trung bình', rating: 4.7, reviews: 2240, match: 75, have: ['tôm','hành lá'],                    need: ['bánh tráng','rau sống'], why: 'Nhẹ bụng, hợp tối hè',                tag: 'Khai vị',      color: 'spring',   pop: 82, cookedToday: 720 },
  { id: 8,  name: 'Cá kho tộ',              en: 'Caramelized fish',        time: 50, diff: 'Trung bình', rating: 4.8, reviews: 3320, match: 68, have: [],                                   need: ['cá lóc','nước dừa','ớt'], why: 'Cơm trắng + món này = bàn ăn full', tag: 'Bữa chính',    color: 'rust',     pop: 86, cookedToday: 940 },
  { id: 9,  name: 'Bánh xèo',               en: 'Crispy savory crepe',     time: 40, diff: 'Trung bình', rating: 4.7, reviews: 1890, match: 65, have: ['tôm'],                              need: ['bột bánh xèo','giá đỗ'], why: 'Cuối tuần làm cho cả nhà',              tag: 'Bữa chính',    color: 'sun',      pop: 80, cookedToday: 660 },
  { id: 10, name: 'Chè đậu xanh',           en: 'Mung bean dessert',       time: 35, diff: 'Dễ',         rating: 4.5, reviews: 760,  match: 60, have: [],                                   need: ['đậu xanh','đường','nước cốt dừa'], why: 'Mát, ngọt thanh',                tag: 'Tráng miệng',  color: 'sun',      pop: 64, cookedToday: 280 },
  { id: 11, name: 'Sinh tố bơ',             en: 'Avocado smoothie',        time: 5,  diff: 'Rất dễ',     rating: 4.6, reviews: 410,  match: 56, have: [],                                   need: ['bơ chín','sữa đặc','đá'], why: 'Bổ, nhanh, hợp sáng vội',                tag: 'Đồ uống',      color: 'spring',   pop: 70, cookedToday: 510 },
  { id: 12, name: 'Bánh mì op la',          en: 'Egg baguette',            time: 15, diff: 'Dễ',         rating: 4.7, reviews: 2150, match: 82, have: ['trứng','cà chua'],                  need: ['bánh mì','pa-tê'],       why: 'Sáng nhanh, no đến trưa',                         tag: 'Bữa sáng',     color: 'tomato',   pop: 88, cookedToday: 1090 },
  { id: 13, name: 'Mì gói trứng',           en: 'Instant noodle w/ egg',   time: 8,  diff: 'Rất dễ',     rating: 4.2, reviews: 6520, match: 88, have: ['trứng','hành lá'],                  need: ['mì gói'],        why: 'Đêm khuya cứu đói',                                tag: 'Bữa nhanh',    color: 'ocean',    pop: 97, cookedToday: 2840 },
  { id: 14, name: 'Súp gà ngô',             en: 'Chicken corn soup',       time: 35, diff: 'Dễ',         rating: 4.6, reviews: 880,  match: 58, have: ['hành lá'],                          need: ['ức gà','ngô ngọt'], why: 'Người bị ốm hay nấu',                            tag: 'Canh',         color: 'sun',      pop: 68, cookedToday: 380 },
  { id: 15, name: 'Mì xào bò',              en: 'Beef chow mein',          time: 22, diff: 'Dễ',         rating: 4.6, reviews: 1210, match: 81, have: ['thịt bò','hành lá'],                need: ['mì trứng','cải thìa'], why: 'Tương tự món bạn lưu tuần trước',          tag: 'Bữa chính',    color: 'rust',     pop: 84, cookedToday: 720 },
  { id: 16, name: 'Salad cà chua dưa leo',  en: 'Tomato cucumber salad',   time: 8,  diff: 'Rất dễ',     rating: 4.3, reviews: 540,  match: 78, have: ['cà chua'],                          need: ['dưa leo','chanh'], why: 'Khai vị nhẹ, kèm món chính',                  tag: 'Khai vị',      color: 'spring',   pop: 60, cookedToday: 240 },
];

function useIngredients(initial = ['cà chua', 'trứng', 'hành lá']) {
  const [items, setItems] = React.useState(initial);
  const [text, setText] = React.useState('');
  const add = (raw) => {
    const t = String(raw || '').trim().toLowerCase();
    if (!t) return;
    if (items.includes(t)) { setText(''); return; }
    setItems([...items, t]);
    setText('');
  };
  const remove = (x) => setItems(items.filter((i) => i !== x));
  const onKey = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      add(text.replace(/,$/, ''));
    } else if (e.key === 'Backspace' && !text && items.length) {
      setItems(items.slice(0, -1));
    }
  };
  return { items, setItems, text, setText, add, remove, onKey };
}

// Rank for search mode: re-rank by ingredient overlap.
function rankByMatch(items) {
  const set = new Set(items.map((x) => x.toLowerCase()));
  return RECIPES.map((r) => {
    const hits = r.have.filter((h) => set.has(h)).length;
    const overlap = r.have.length ? hits / r.have.length : 0;
    const score = items.length === 0 ? r.match : Math.round(r.match * 0.45 + overlap * 55);
    return { ...r, score, hits };
  }).sort((a, b) => b.score - a.score || b.rating - a.rating);
}

// Rank for trending mode: pure popularity.
function rankByTrending() {
  return [...RECIPES].sort((a, b) => b.pop - a.pop || b.cookedToday - a.cookedToday)
    .map((r) => ({ ...r, score: r.pop }));
}

// Build the searchable text blob for a recipe (mimics a MongoDB text index
// over name / english / tag / cuisine / tags / difficulty / ingredients).
function recipeText(r) {
  const d = getRecipeDetails(r);
  const ingNames = (d.ingredients || []).map((x) => x.name);
  return [
    r.name, r.en, r.tag, r.diff,
    ...(d.cuisine || []),
    ...(d.tags || []),
    ...r.have, ...r.need, ...ingNames,
  ].join(' ').toLowerCase();
}

// Combined ranking: vector-style ingredient overlap + MongoDB-style
// full-text query. Either side can be empty.
//   • items  → nguyên liệu (vector search)
//   • query  → từ khóa / tên món (full-text search)
// Returns recipes with { score, hits, textHits, textTotal, matchedText }.
function rankByCombined(items, query) {
  const set = new Set((items || []).map((x) => x.toLowerCase()));
  const q = String(query || '').trim().toLowerCase();
  const terms = q ? q.split(/[\s,]+/).filter(Boolean) : [];
  const hasIng = set.size > 0;
  const hasText = terms.length > 0;

  const scored = RECIPES.map((r) => {
    // ── vector side: ingredient overlap ──
    const hits = r.have.filter((h) => set.has(h)).length;
    const overlap = r.have.length ? hits / r.have.length : 0;
    const vec = hasIng ? (r.match / 100) * 0.45 + overlap * 0.55 : r.match / 100;

    // ── full-text side: term coverage in the recipe blob ──
    const blob = recipeText(r);
    const textHits = terms.filter((t) => blob.includes(t)).length;
    const text = hasText ? textHits / terms.length : 0;

    // ── fuse the two signals ──
    let score;
    if (hasIng && hasText) score = (vec * 0.5 + text * 0.5) * 100;       // hybrid
    else if (hasText)      score = (text * 0.75 + (r.match / 100) * 0.25) * 100; // text only
    else                   score = vec * 100;                            // vector only

    return {
      ...r,
      score: Math.round(score),
      hits,
      textHits,
      textTotal: terms.length,
      matchedText: hasText && textHits > 0,
    };
  });

  // When the user typed a full-text query, drop recipes that match none of
  // the terms (just like a text index returning no hits for that doc).
  const filtered = hasText ? scored.filter((r) => r.textHits > 0) : scored;
  return filtered.sort((a, b) => b.score - a.score || b.rating - a.rating);
}

// ─────────────────────────────────────────────────────────────
// Production-shape details for each recipe (read by the modal).
// Keyed by id. Mimics the real Mongo document shape:
//   ingredients: [{ quantity, name }]
//   instructions: [string, …]
//   cuisine: string[]
//   tags: string[]
//   prepTime/cookTime/totalTime, servings, yield
//   nutrition: { calories, protein, sodium, totalCarb, dietaryFiber, … }
//   imageUrl, sourceUrl
// ─────────────────────────────────────────────────────────────
const RECIPE_DETAILS = {
  1: {
    ingredients: [
      { quantity: '3 quả', name: 'trứng gà' },
      { quantity: '2 quả', name: 'cà chua chín' },
      { quantity: '2 nhánh', name: 'hành lá' },
      { quantity: '1 muỗng cà phê', name: 'nước mắm' },
      { quantity: '½ muỗng cà phê', name: 'đường' },
      { quantity: '2 muỗng canh', name: 'dầu ăn' },
      { quantity: null, name: 'muối, tiêu' },
    ],
    instructions: [
      'Cà chua rửa sạch, bổ múi cau. Hành lá thái nhỏ, tách phần đầu trắng và lá xanh.',
      'Đập trứng vào tô, thêm chút muối tiêu, đánh tan.',
      'Phi thơm đầu hành trắng với dầu, cho cà chua vào xào mềm, nêm nước mắm và đường.',
      'Đổ trứng vào, đảo nhẹ tay đến khi trứng vừa chín tới.',
      'Rắc hành lá lên trên, tắt bếp. Dùng nóng với cơm trắng.',
    ],
    cuisine: ['Món Việt', 'Bữa sáng', 'Món xào'],
    prepTime: 5, cookTime: 7, servings: '2', yield: '2 phần ăn',
    nutrition: { calories: '210 kcal', protein: '13g', totalCarb: '6g', sodium: '380mg', dietaryFiber: '1g' },
    sourceUrl: 'https://www.cookpad.com/vn/cong-thuc/trung-chien-ca-chua',
  },
  2: {
    ingredients: [
      { quantity: '300g', name: 'thịt bò thăn' },
      { quantity: '1 bó', name: 'rau muống' },
      { quantity: '4 tép', name: 'tỏi' },
      { quantity: '1 muỗng canh', name: 'dầu hào' },
      { quantity: '1 muỗng cà phê', name: 'nước tương' },
      { quantity: null, name: 'muối, tiêu, dầu ăn' },
    ],
    instructions: [
      'Thịt bò thái lát mỏng ngang thớ, ướp với chút dầu hào, tỏi băm, tiêu trong 10 phút.',
      'Rau muống nhặt, rửa sạch, cắt khúc 5cm.',
      'Phi tỏi vàng thơm, cho thịt bò vào xào lửa lớn 1 phút, vớt ra để riêng.',
      'Vẫn chảo đó, xào rau muống lửa lớn 2 phút, nêm dầu hào và nước tương.',
      'Cho thịt bò trở lại chảo, đảo nhanh tay 30 giây rồi tắt bếp.',
    ],
    cuisine: ['Món Việt', 'Bữa chính', 'Món xào'],
    prepTime: 10, cookTime: 8, servings: '3', yield: '3 phần ăn',
    nutrition: { calories: '290 kcal', protein: '28g', totalCarb: '8g', sodium: '520mg', dietaryFiber: '3g' },
    sourceUrl: 'https://www.cookpad.com/vn/cong-thuc/bo-xao-rau-muong',
  },
  3: {
    ingredients: [
      { quantity: '200g', name: 'đậu hũ non' },
      { quantity: '2 quả', name: 'cà chua' },
      { quantity: '50g', name: 'me chua' },
      { quantity: '1 nhánh', name: 'hành lá' },
      { quantity: '2 nhánh', name: 'rau ngổ' },
      { quantity: '500ml', name: 'nước dùng' },
      { quantity: null, name: 'nước mắm, đường, hạt nêm' },
    ],
    instructions: [
      'Me chua dầm với chút nước nóng, lọc bỏ hạt.',
      'Cà chua thái múi cau, đậu hũ cắt miếng vuông 2cm.',
      'Đun sôi nước dùng, cho cà chua vào nấu 3 phút.',
      'Thêm nước me, nêm 2 muỗng nước mắm, 1 muỗng đường, ½ muỗng hạt nêm.',
      'Thả đậu hũ vào nấu thêm 2 phút, tắt bếp, rắc rau ngổ và hành lá.',
    ],
    cuisine: ['Món Việt', 'Canh', 'Chay'],
    prepTime: 10, cookTime: 15, servings: '4', yield: '4 chén canh',
    nutrition: { calories: '95 kcal', protein: '6g', totalCarb: '10g', sodium: '610mg', dietaryFiber: '2g' },
    sourceUrl: 'https://www.cookpad.com/vn/cong-thuc/canh-chua-dau-hu',
  },
  5: {
    ingredients: [
      { quantity: '1kg', name: 'xương ống bò' },
      { quantity: '500g', name: 'thịt bò tái' },
      { quantity: '500g', name: 'bánh phở tươi' },
      { quantity: '1 củ', name: 'gừng nướng' },
      { quantity: '2 củ', name: 'hành tím nướng' },
      { quantity: '3 hoa', name: 'hoa hồi' },
      { quantity: '1 thanh', name: 'quế' },
      { quantity: '5 nụ', name: 'đinh hương' },
      { quantity: '1 nhánh', name: 'hành lá' },
      { quantity: null, name: 'nước mắm, muối, đường phèn' },
    ],
    instructions: [
      'Chần xương qua nước sôi 5 phút, rửa sạch. Hầm xương với 4 lít nước trong 4 giờ, hớt bọt thường xuyên.',
      'Rang khô hoa hồi, quế, đinh hương cho thơm. Cho vào túi vải, thả vào nồi nước dùng.',
      'Thêm gừng và hành tím đã nướng cháy vỏ vào nồi. Nêm muối, đường phèn, nước mắm.',
      'Thịt bò tái thái lát mỏng, để ngăn mát.',
      'Trụng bánh phở qua nước sôi, cho vào tô. Xếp thịt bò lên trên, chan nước dùng đang sôi.',
      'Rắc hành lá, hành tím thái mỏng. Ăn kèm rau thơm, chanh, ớt.',
    ],
    cuisine: ['Món Việt', 'Bữa chính', 'Phở'],
    prepTime: 30, cookTime: 240, servings: '4', yield: '4 tô phở',
    nutrition: { calories: '480 kcal', protein: '32g', totalCarb: '55g', sodium: '1240mg', dietaryFiber: '2g' },
    sourceUrl: 'https://www.cookpad.com/vn/cong-thuc/pho-bo-ha-noi',
  },
  6: {
    ingredients: [
      { quantity: '400g', name: 'thịt heo ba chỉ' },
      { quantity: '200g', name: 'thịt heo nạc xay' },
      { quantity: '500g', name: 'bún tươi' },
      { quantity: '2 củ', name: 'hành tím' },
      { quantity: '4 tép', name: 'tỏi' },
      { quantity: '1 củ', name: 'cà rốt' },
      { quantity: '1 quả', name: 'đu đủ xanh nhỏ' },
      { quantity: null, name: 'rau sống ăn kèm' },
      { quantity: null, name: 'nước mắm, đường, giấm, chanh, ớt' },
    ],
    instructions: [
      'Ướp thịt ba chỉ thái lát và thịt xay với hành tỏi băm, nước mắm, đường, dầu hào trong 30 phút.',
      'Nướng thịt trên bếp than hoặc lò 200°C, mỗi mặt 4-5 phút đến khi vàng cạnh.',
      'Pha nước chấm: 4 nước mắm + 4 đường + 4 nước sôi + 2 giấm + 1 chanh + tỏi ớt băm.',
      'Cà rốt và đu đủ thái sợi mỏng, ngâm nước muối loãng 5 phút, vớt ra cho vào nước chấm.',
      'Dọn ra: bún – thịt nướng – nước chấm – rau sống. Chấm thịt vào bát nước chấm và ăn.',
    ],
    cuisine: ['Món Việt', 'Bữa chính', 'Hà Nội'],
    prepTime: 30, cookTime: 15, servings: '4', yield: '4 phần ăn',
    nutrition: { calories: '540 kcal', protein: '28g', totalCarb: '62g', sodium: '980mg', dietaryFiber: '4g' },
    sourceUrl: 'https://www.cookpad.com/vn/cong-thuc/bun-cha-ha-noi',
  },
  13: {
    ingredients: [
      { quantity: '1 gói', name: 'mì ăn liền' },
      { quantity: '1 quả', name: 'trứng gà' },
      { quantity: '1 nhánh', name: 'hành lá' },
      { quantity: '400ml', name: 'nước sôi' },
      { quantity: null, name: 'gói gia vị của mì' },
    ],
    instructions: [
      'Đun sôi 400ml nước.',
      'Cho mì vào nồi, đập trứng vào nấu 2 phút.',
      'Cho gói gia vị, dầu, rau khô vào khuấy đều.',
      'Đổ ra tô, rắc hành lá, ăn nóng.',
    ],
    cuisine: ['Bữa nhanh', 'Đêm khuya'],
    prepTime: 1, cookTime: 7, servings: '1', yield: '1 tô mì',
    nutrition: { calories: '420 kcal', protein: '14g', totalCarb: '58g', sodium: '1680mg', dietaryFiber: '2g' },
    sourceUrl: null,
  },
};

// Build a sensible fallback `details` for any recipe that doesn't have a
// hand-written entry, so the modal still renders rich content.
function getRecipeDetails(r) {
  const explicit = RECIPE_DETAILS[r.id];
  if (explicit) return explicit;
  // Fallback: synthesize from card-level fields.
  return {
    ingredients: [
      ...r.have.map((h) => ({ quantity: null, name: h })),
      ...r.need.map((n) => ({ quantity: null, name: n + ' (chưa có)' })),
    ],
    instructions: [
      `Chuẩn bị các nguyên liệu cho món ${r.name.toLowerCase()}.`,
      'Sơ chế: rửa sạch, thái/cắt miếng vừa ăn.',
      'Nêm nếm gia vị theo khẩu vị gia đình.',
      'Trình bày ra đĩa, dùng nóng với cơm trắng.',
    ],
    cuisine: ['Món Việt', r.tag],
    prepTime: Math.max(5, Math.floor(r.time * 0.3)),
    cookTime: Math.max(3, Math.floor(r.time * 0.7)),
    servings: '2-3',
    yield: '2-3 phần ăn',
    nutrition: { calories: '— kcal', protein: '—', totalCarb: '—', sodium: '—', dietaryFiber: '—' },
    sourceUrl: null,
  };
}

Object.assign(window, { COPY, RECIPES, RECIPE_DETAILS, SUGGEST_POOL, useIngredients, rankByMatch, rankByTrending, rankByCombined, recipeText, getRecipeDetails });

// ─────────────────────────────────────────────────────────────
// Shared history hook — used by both HistoryScreen and RecipeModal
// so liking/saving toggles propagate everywhere.
//   • like / save: one entry per (recipe, action). Toggle removes/adds.
//   • cook: append-only event log. Multiple entries allowed.
// ─────────────────────────────────────────────────────────────
function buildInitialHistory() {
  const now = new Date('2026-05-27T19:30:00');
  const HOUR = 3600 * 1000;
  const seed = [
    [13, 'cook',   1.5,  '2 lần trong tuần'],
    [1,  'like',   3,    null],
    [1,  'cook',   25,   'Bữa sáng, ngon'],
    [4,  'save',   26,   null],
    [12, 'cook',   28,   'Sáng đi học'],
    [5,  'like',   30,   'Phải thử cuối tuần'],
    [2,  'cook',   52,   'Cả nhà khen'],
    [3,  'save',   55,   null],
    [15, 'like',   72,   null],
    [13, 'cook',   76,   'Đêm khuya'],
    [6,  'save',   100,  'Để dành cuối tuần'],
    [7,  'like',   120,  null],
    [9,  'save',   140,  null],
    [16, 'cook',   168,  null],
    [11, 'like',   200,  null],
    [8,  'save',   240,  'Tết làm'],
    [10, 'like',   290,  null],
    [14, 'cook',   340,  'Khi cảm cúm'],
    [2,  'like',   380,  null],
    [5,  'save',   420,  null],
  ];
  return seed.map(([id, action, hours, note], i) => {
    const recipe = RECIPES.find((r) => r.id === id);
    return {
      uid: `${id}-${action}-${i}`,
      recipe, action, note,
      time: new Date(now.getTime() - hours * HOUR),
    };
  });
}

function useHistory() {
  const [history, setHistory] = React.useState(buildInitialHistory);

  const isLiked = (recipe) => history.some((e) => e.recipe.id === recipe.id && e.action === 'like');
  const isSaved = (recipe) => history.some((e) => e.recipe.id === recipe.id && e.action === 'save');
  const cookCount = (recipe) => history.filter((e) => e.recipe.id === recipe.id && e.action === 'cook').length;

  const toggleLike = (recipe) => {
    setHistory((h) => {
      const existing = h.find((e) => e.recipe.id === recipe.id && e.action === 'like');
      if (existing) return h.filter((e) => e !== existing);
      return [{ uid: `${recipe.id}-like-${Date.now()}`, recipe, action: 'like', note: null, time: new Date() }, ...h];
    });
  };
  const toggleSave = (recipe) => {
    setHistory((h) => {
      const existing = h.find((e) => e.recipe.id === recipe.id && e.action === 'save');
      if (existing) return h.filter((e) => e !== existing);
      return [{ uid: `${recipe.id}-save-${Date.now()}`, recipe, action: 'save', note: null, time: new Date() }, ...h];
    });
  };
  const addCook = (recipe, note) => {
    setHistory((h) => {
      const total = h.filter((e) => e.recipe.id === recipe.id && e.action === 'cook').length + 1;
      return [{ uid: `${recipe.id}-cook-${Date.now()}`, recipe, action: 'cook', note: note || `Nấu lại lần thứ ${total}`, time: new Date() }, ...h];
    });
  };

  return { history, setHistory, isLiked, isSaved, cookCount, toggleLike, toggleSave, addCook };
}

window.useHistory = useHistory;
