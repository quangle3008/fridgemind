'use client';

import { useState, useEffect, useRef, KeyboardEvent } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import type { OnboardingPayload } from '@/app/api/users/me/route';

// ── Design tokens ─────────────────────────────────────────────────────────────
const INK    = '#1C1917';
const MUTED  = '#78716C';
const BORDER = '#E7E0D8';
const PAGE   = '#FFFBF5';
const CREAM  = '#FFF7E8';
const ACCENT = '#EA580C';
const DISPLAY = '"Bricolage Grotesque", system-ui, sans-serif';
const SANS    = '"Plus Jakarta Sans", system-ui, sans-serif';
const MONO    = '"JetBrains Mono", ui-monospace, monospace';

// ── Static option lists ───────────────────────────────────────────────────────

const REGIONS = [
  'Hà Nội', 'Tp. Hồ Chí Minh', 'Đà Nẵng', 'Huế', 'Hội An',
  'Hải Phòng', 'Cần Thơ', 'Nha Trang', 'Vũng Tàu',
  'Bangkok', 'Singapore', 'Tokyo', 'Seoul', 'Beijing',
  'Jakarta', 'Paris', 'London', 'New York', 'Sydney',
];

const PERSONA_OPTIONS: { value: string; label: string; emoji: string }[] = [
  { value: 'home_cook',        label: 'Nấu ở nhà',       emoji: '🏠' },
  { value: 'health_conscious', label: 'Ăn healthy',       emoji: '🥗' },
  { value: 'adventurous',      label: 'Thích khám phá',   emoji: '🌍' },
  { value: 'baker',            label: 'Mê làm bánh',      emoji: '🧁' },
  { value: 'dessert_lover',    label: 'Nghiện đồ ngọt',   emoji: '🍮' },
  { value: 'fitness',          label: 'Tập gym / thể thao', emoji: '💪' },
  { value: 'family_oriented',  label: 'Nấu cho cả nhà',   emoji: '👨‍👩‍👧' },
  { value: 'entertainer',      label: 'Hay tổ chức tiệc', emoji: '🎉' },
  { value: 'explorer',         label: 'Thích thử ẩm thực mới', emoji: '🍜' },
  { value: 'sweet_tooth',      label: 'Thích vị ngọt',    emoji: '🍭' },
  { value: 'drinks_fan',       label: 'Đam mê đồ uống',   emoji: '🍹' },
];

const FLAVOR_OPTIONS = [
  'Cay', 'Chua', 'Ngọt', 'Mặn', 'Béo', 'Umami', 'Thơm', 'Tươi nhẹ',
];

const DIET_OPTIONS: { value: string; label: string; emoji: string }[] = [
  { value: 'none',          label: 'Không hạn chế', emoji: '🍽' },
  { value: 'vegetarian',    label: 'Chay (vegetarian)', emoji: '🥦' },
  { value: 'vegan',         label: 'Thuần chay (vegan)', emoji: '🌱' },
  { value: 'gluten-free',   label: 'Không gluten',  emoji: '🌾' },
  { value: 'dairy-free',    label: 'Không sữa',     emoji: '🥛' },
  { value: 'keto',          label: 'Keto',          emoji: '🥩' },
  { value: 'low-carb',      label: 'Low-carb',      emoji: '🥑' },
  { value: 'halal',         label: 'Halal',         emoji: '☪️' },
];

const CUISINE_OPTIONS = [
  'Bánh mì', 'Món chính', 'Món khai vị và ăn nhẹ',
  'Món tráng miệng', 'Món ăn kèm', 'Salad',
  'BBQ & Nướng', 'Công thức pha chế đồ uống',
  'Các công thức nấu súp, món hầm và món cay',
];

// ── Helpers ───────────────────────────────────────────────────────────────────

function toggle<T>(arr: T[], v: T): T[] {
  return arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v];
}

// ── Sub-components ────────────────────────────────────────────────────────────

function StepDots({ total, current }: { total: number; current: number }) {
  return (
    <div style={{ display: 'flex', gap: 6, justifyContent: 'center', marginBottom: 24 }}>
      {Array.from({ length: total }).map((_, i) => (
        <div
          key={i}
          style={{
            width: i === current ? 24 : 8, height: 8, borderRadius: 999,
            background: i < current ? ACCENT : i === current ? INK : BORDER,
            transition: 'all .25s',
          }}
        />
      ))}
    </div>
  );
}

interface ChipProps {
  label: string;
  active: boolean;
  onClick: () => void;
  emoji?: string;
}
function Chip({ label, active, onClick, emoji }: ChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 6,
        padding: '8px 14px', borderRadius: 999,
        background: active ? INK : '#fff',
        color: active ? '#fff' : INK,
        border: `1.5px solid ${active ? INK : BORDER}`,
        fontFamily: SANS, fontSize: 13, fontWeight: 600,
        cursor: 'pointer',
        boxShadow: active ? `3px 3px 0 ${ACCENT}` : '0 1px 3px rgba(0,0,0,.06)',
        transition: 'all .15s',
        userSelect: 'none',
      }}
    >
      {emoji && <span style={{ fontSize: 15 }}>{emoji}</span>}
      {label}
    </button>
  );
}

interface TagInputProps {
  placeholder: string;
  onAdd: (v: string) => void;
}
function TagInput({ placeholder, onAdd }: TagInputProps) {
  const [val, setVal] = useState('');
  const commit = () => {
    const trimmed = val.trim();
    if (trimmed) { onAdd(trimmed); setVal(''); }
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') { e.preventDefault(); commit(); }
  };
  return (
    <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
      <input
        value={val}
        onChange={(e) => setVal(e.target.value)}
        onKeyDown={onKey}
        placeholder={placeholder}
        style={{
          flex: 1, padding: '9px 14px', borderRadius: 12,
          border: `1.5px solid ${BORDER}`, outline: 'none',
          fontFamily: SANS, fontSize: 13, color: INK,
          background: '#fff',
        }}
      />
      <button
        type="button"
        onClick={commit}
        disabled={!val.trim()}
        style={{
          padding: '9px 16px', borderRadius: 12,
          background: val.trim() ? INK : BORDER,
          color: '#fff', border: 'none', cursor: val.trim() ? 'pointer' : 'default',
          fontFamily: SANS, fontWeight: 700, fontSize: 13,
          transition: 'background .15s',
        }}
      >
        + Thêm
      </button>
    </div>
  );
}

// ── Step components ───────────────────────────────────────────────────────────

// Step 1 — Region
function StepRegion({
  value, onChange,
}: { value: string; onChange: (v: string) => void }) {
  const [custom, setCustom] = useState('');
  const isCustom = value && !REGIONS.includes(value);

  return (
    <div>
      <h2 style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: 26, margin: '0 0 4px', letterSpacing: '-.02em' }}>
        Bạn đang ở đâu? 🗺
      </h2>
      <p style={{ fontFamily: SANS, fontSize: 14, color: MUTED, margin: '0 0 20px' }}>
        Giúp chúng tôi gợi ý món phù hợp với nguyên liệu địa phương.
      </p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        {REGIONS.map((r) => (
          <Chip key={r} label={r} active={value === r} onClick={() => onChange(r)} />
        ))}
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
        <input
          value={isCustom ? value : custom}
          onChange={(e) => {
            setCustom(e.target.value);
            if (e.target.value.trim()) onChange(e.target.value.trim());
          }}
          placeholder="Hoặc nhập thành phố của bạn…"
          style={{
            flex: 1, padding: '9px 14px', borderRadius: 12,
            border: `1.5px solid ${(isCustom || custom) ? INK : BORDER}`,
            outline: 'none', fontFamily: SANS, fontSize: 13, color: INK, background: '#fff',
          }}
        />
      </div>
    </div>
  );
}

// Step 2 — Persona
function StepPersona({
  value, onChange,
}: { value: string[]; onChange: (v: string[]) => void }) {
  const [customs, setCustoms] = useState<string[]>([]);

  const addCustom = (v: string) => {
    if (customs.includes(v) || PERSONA_OPTIONS.some((p) => p.value === v)) return;
    setCustoms((prev) => [...prev, v]);
    onChange([...value, v]);
  };

  return (
    <div>
      <h2 style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: 26, margin: '0 0 4px', letterSpacing: '-.02em' }}>
        Phong cách nấu ăn của bạn? 👨‍🍳
      </h2>
      <p style={{ fontFamily: SANS, fontSize: 14, color: MUTED, margin: '0 0 20px' }}>
        Chọn những phong cách phù hợp với bạn nhất (có thể chọn nhiều).
      </p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 4 }}>
        {PERSONA_OPTIONS.map((p) => (
          <Chip
            key={p.value}
            label={p.label}
            emoji={p.emoji}
            active={value.includes(p.value)}
            onClick={() => onChange(toggle(value, p.value))}
          />
        ))}
        {customs.map((c) => (
          <Chip
            key={c}
            label={c}
            active={value.includes(c)}
            onClick={() => onChange(toggle(value, c))}
          />
        ))}
      </div>
      <TagInput placeholder="Thêm phong cách khác…" onAdd={addCustom} />
    </div>
  );
}

// Step 3 — Khẩu vị
function StepFlavors({
  spiceLevel, onSpice,
  diet, onDiet,
  flavors, onFlavors,
  disliked, onDisliked,
}: {
  spiceLevel: number; onSpice: (v: number) => void;
  diet: string[]; onDiet: (v: string[]) => void;
  flavors: string[]; onFlavors: (v: string[]) => void;
  disliked: string[]; onDisliked: (v: string[]) => void;
}) {
  const [customFlavors, setCustomFlavors] = useState<string[]>([]);
  const [dislikedInput, setDislikedInput] = useState('');

  const addFlavor = (v: string) => {
    if (customFlavors.includes(v) || FLAVOR_OPTIONS.includes(v)) return;
    setCustomFlavors((prev) => [...prev, v]);
    onFlavors([...flavors, v]);
  };

  const addDisliked = (v: string) => {
    if (!disliked.includes(v)) onDisliked([...disliked, v]);
  };
  const removeDisliked = (v: string) => onDisliked(disliked.filter((x) => x !== v));

  const SPICE_LABELS = ['Không cay', 'Hơi cay', 'Vừa', 'Cay', 'Rất cay'];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <h2 style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: 26, margin: 0, letterSpacing: '-.02em' }}>
        Khẩu vị của bạn? 🌶
      </h2>

      {/* Spice */}
      <div>
        <div style={{ fontFamily: MONO, fontSize: 10, letterSpacing: '.15em', textTransform: 'uppercase', color: MUTED, marginBottom: 10 }}>
          Mức độ cay
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {SPICE_LABELS.map((label, i) => (
            <button
              key={i}
              type="button"
              onClick={() => onSpice(i + 1)}
              style={{
                flex: 1, padding: '10px 4px', borderRadius: 12, border: `1.5px solid ${spiceLevel === i + 1 ? INK : BORDER}`,
                background: spiceLevel === i + 1 ? INK : '#fff',
                color: spiceLevel === i + 1 ? '#fff' : INK,
                fontFamily: SANS, fontSize: 11, fontWeight: 600,
                cursor: 'pointer', textAlign: 'center',
                boxShadow: spiceLevel === i + 1 ? `2px 2px 0 ${ACCENT}` : 'none',
                transition: 'all .15s',
              }}
            >
              {'🌶'.repeat(i + 1)}<br />
              <span style={{ fontSize: 10 }}>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Chế độ ăn */}
      <div>
        <div style={{ fontFamily: MONO, fontSize: 10, letterSpacing: '.15em', textTransform: 'uppercase', color: MUTED, marginBottom: 10 }}>
          Chế độ ăn
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {DIET_OPTIONS.map((d) => (
            <Chip
              key={d.value}
              label={d.label}
              emoji={d.emoji}
              active={diet.includes(d.value)}
              onClick={() => {
                if (d.value === 'none') {
                  onDiet(['none']);
                } else {
                  const without = diet.filter((x) => x !== 'none');
                  onDiet(toggle(without, d.value));
                }
              }}
            />
          ))}
        </div>
      </div>

      {/* Hương vị yêu thích */}
      <div>
        <div style={{ fontFamily: MONO, fontSize: 10, letterSpacing: '.15em', textTransform: 'uppercase', color: MUTED, marginBottom: 10 }}>
          Hương vị yêu thích
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {[...FLAVOR_OPTIONS, ...customFlavors].map((f) => (
            <Chip key={f} label={f} active={flavors.includes(f)} onClick={() => onFlavors(toggle(flavors, f))} />
          ))}
        </div>
        <TagInput placeholder="Thêm hương vị khác…" onAdd={addFlavor} />
      </div>

      {/* Nguyên liệu không thích (optional) */}
      <div>
        <div style={{ fontFamily: MONO, fontSize: 10, letterSpacing: '.15em', textTransform: 'uppercase', color: MUTED, marginBottom: 10 }}>
          Nguyên liệu không thích{' '}
          <span style={{ fontSize: 9, fontWeight: 400, textTransform: 'none' }}>(tuỳ chọn)</span>
        </div>
        {disliked.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
            {disliked.map((d) => (
              <span
                key={d}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 5,
                  padding: '5px 10px', borderRadius: 999,
                  background: '#FEF2F2', color: '#B91C1C',
                  border: '1px solid #FECACA',
                  fontFamily: SANS, fontSize: 12, fontWeight: 600,
                }}
              >
                {d}
                <button
                  type="button"
                  onClick={() => removeDisliked(d)}
                  style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: '#B91C1C', lineHeight: 1, fontSize: 14 }}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            value={dislikedInput}
            onChange={(e) => setDislikedInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { e.preventDefault(); if (dislikedInput.trim()) { addDisliked(dislikedInput.trim()); setDislikedInput(''); } }
            }}
            placeholder="vd. rau mùi, tỏi…"
            style={{
              flex: 1, padding: '9px 14px', borderRadius: 12,
              border: `1.5px solid ${BORDER}`, outline: 'none',
              fontFamily: SANS, fontSize: 13, color: INK, background: '#fff',
            }}
          />
          <button
            type="button"
            onClick={() => { if (dislikedInput.trim()) { addDisliked(dislikedInput.trim()); setDislikedInput(''); } }}
            disabled={!dislikedInput.trim()}
            style={{
              padding: '9px 16px', borderRadius: 12,
              background: dislikedInput.trim() ? '#B91C1C' : BORDER,
              color: '#fff', border: 'none', cursor: dislikedInput.trim() ? 'pointer' : 'default',
              fontFamily: SANS, fontWeight: 700, fontSize: 13, transition: 'background .15s',
            }}
          >
            + Thêm
          </button>
        </div>
      </div>
    </div>
  );
}

// Step 4 — Cuisines
function StepCuisines({
  value, onChange,
}: { value: string[]; onChange: (v: string[]) => void }) {
  const [customs, setCustoms] = useState<string[]>([]);

  const addCustom = (v: string) => {
    if (customs.includes(v) || CUISINE_OPTIONS.includes(v)) return;
    setCustoms((prev) => [...prev, v]);
    onChange([...value, v]);
  };

  return (
    <div>
      <h2 style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: 26, margin: '0 0 4px', letterSpacing: '-.02em' }}>
        Món ăn bạn yêu thích? 🍜
      </h2>
      <p style={{ fontFamily: SANS, fontSize: 14, color: MUTED, margin: '0 0 20px' }}>
        Chọn các danh mục món bạn hay nấu hoặc muốn khám phá.
      </p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 4 }}>
        {[...CUISINE_OPTIONS, ...customs].map((c) => (
          <Chip key={c} label={c} active={value.includes(c)} onClick={() => onChange(toggle(value, c))} />
        ))}
      </div>
      <TagInput placeholder="Thêm loại món khác…" onAdd={addCustom} />
    </div>
  );
}

// ── Validation per step ───────────────────────────────────────────────────────

function validateStep(step: number, data: OnboardingPayload): string | null {
  if (step === 0 && !data.region?.trim())
    return 'Vui lòng chọn hoặc nhập khu vực của bạn.';
  if (step === 1 && data.persona.length === 0)
    return 'Vui lòng chọn ít nhất 1 phong cách nấu ăn.';
  if (step === 2) {
    if (!data.preferences.spiceLevel)
      return 'Vui lòng chọn mức độ cay.';
    if (data.preferences.diet.length === 0)
      return 'Vui lòng chọn chế độ ăn (hoặc "Không hạn chế").';
    if (data.preferences.preferredFlavors.length === 0)
      return 'Vui lòng chọn ít nhất 1 hương vị yêu thích.';
  }
  if (step === 3 && data.preferences.cuisines.length === 0)
    return 'Vui lòng chọn ít nhất 1 loại món ăn.';
  return null;
}

// ── Main modal ────────────────────────────────────────────────────────────────

const TOTAL_STEPS = 4;

export function OnboardingSurveyModal() {
  const { user, needsSurvey, completeProfile } = useAuth();
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [data, setData] = useState<OnboardingPayload>({
    region: '',
    persona: [],
    preferences: {
      cuisines: [],
      spiceLevel: 0,
      diet: [],
      preferredFlavors: [],
      dislikedIngredients: [],
    },
  });

  // Reset when modal opens for a new user session
  const prevUser = useRef<string | null>(null);
  useEffect(() => {
    if (user?.id !== prevUser.current) {
      prevUser.current = user?.id ?? null;
      setStep(0);
      setError(null);
      setData({
        region: '',
        persona: [],
        preferences: { cuisines: [], spiceLevel: 0, diet: [], preferredFlavors: [], dislikedIngredients: [] },
      });
    }
  }, [user?.id]);

  // Body scroll lock
  useEffect(() => {
    if (!needsSurvey || !user) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [needsSurvey, user]);

  if (!user || !needsSurvey) return null;

  const patch = <K extends keyof OnboardingPayload>(key: K, val: OnboardingPayload[K]) =>
    setData((d) => ({ ...d, [key]: val }));

  const patchPref = <K extends keyof OnboardingPayload['preferences']>(
    key: K, val: OnboardingPayload['preferences'][K]
  ) => setData((d) => ({ ...d, preferences: { ...d.preferences, [key]: val } }));

  const handleNext = () => {
    const err = validateStep(step, data);
    if (err) { setError(err); return; }
    setError(null);
    setStep((s) => s + 1);
  };

  const handleBack = () => { setError(null); setStep((s) => s - 1); };

  const handleSubmit = async () => {
    const err = validateStep(step, data);
    if (err) { setError(err); return; }
    setError(null);
    setSubmitting(true);
    const result = await completeProfile(data);
    setSubmitting(false);
    if (result.error) setError(result.error);
  };

  const STEP_LABELS = ['Khu vực', 'Phong cách', 'Khẩu vị', 'Món yêu thích'];

  return (
    <>
      <style>{`
        @keyframes surveyFadeIn { from { opacity: 0 } to { opacity: 1 } }
        @keyframes surveyPop { from { transform: translateY(16px) scale(.96); opacity: 0 } to { transform: none; opacity: 1 } }
        .survey-scroll::-webkit-scrollbar { width: 4px }
        .survey-scroll::-webkit-scrollbar-thumb { background: ${BORDER}; border-radius: 4px }
      `}</style>

      <div
        style={{
          position: 'fixed', inset: 0, zIndex: 1100,
          background: 'rgba(28,25,23,.6)',
          backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: 20,
          animation: 'surveyFadeIn .2s ease-out',
        }}
      >
        <div
          style={{
            position: 'relative',
            width: 'min(580px, 100%)',
            maxHeight: 'calc(100vh - 40px)',
            background: PAGE,
            border: `2.5px solid ${INK}`,
            borderRadius: 28,
            boxShadow: `12px 12px 0 ${INK}`,
            display: 'flex',
            flexDirection: 'column',
            animation: 'surveyPop .28s cubic-bezier(.2,.9,.3,1.1)',
            fontFamily: SANS,
          }}
        >
          {/* Header */}
          <div style={{
            padding: '22px 28px 18px',
            borderBottom: `2px solid ${BORDER}`,
            background: CREAM,
            borderRadius: '26px 26px 0 0',
            flexShrink: 0,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
              <div>
                <div style={{ fontFamily: MONO, fontSize: 10, letterSpacing: '.18em', textTransform: 'uppercase', color: MUTED, marginBottom: 2 }}>
                  Khảo sát ban đầu · {step + 1}/{TOTAL_STEPS}
                </div>
                <div style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: 20, letterSpacing: '-.02em', color: INK }}>
                  {STEP_LABELS[step]}
                </div>
              </div>
              <div style={{
                background: INK, color: '#fff',
                padding: '6px 14px', borderRadius: 999,
                fontFamily: MONO, fontSize: 10, letterSpacing: '.1em',
              }}>
                Bắt buộc
              </div>
            </div>
            <StepDots total={TOTAL_STEPS} current={step} />
          </div>

          {/* Body */}
          <div
            className="survey-scroll"
            style={{ padding: '24px 28px', overflowY: 'auto', flex: 1 }}
          >
            {step === 0 && (
              <StepRegion value={data.region} onChange={(v) => patch('region', v)} />
            )}
            {step === 1 && (
              <StepPersona value={data.persona} onChange={(v) => patch('persona', v)} />
            )}
            {step === 2 && (
              <StepFlavors
                spiceLevel={data.preferences.spiceLevel}
                onSpice={(v) => patchPref('spiceLevel', v)}
                diet={data.preferences.diet}
                onDiet={(v) => patchPref('diet', v)}
                flavors={data.preferences.preferredFlavors}
                onFlavors={(v) => patchPref('preferredFlavors', v)}
                disliked={data.preferences.dislikedIngredients}
                onDisliked={(v) => patchPref('dislikedIngredients', v)}
              />
            )}
            {step === 3 && (
              <StepCuisines value={data.preferences.cuisines} onChange={(v) => patchPref('cuisines', v)} />
            )}
          </div>

          {/* Footer */}
          <div style={{
            padding: '16px 28px 22px',
            borderTop: `1.5px solid ${BORDER}`,
            flexShrink: 0,
          }}>
            {error && (
              <div style={{
                marginBottom: 12, padding: '10px 14px', borderRadius: 10,
                background: '#FEF2F2', color: '#B91C1C',
                border: '1px solid #FECACA',
                fontFamily: SANS, fontSize: 13, fontWeight: 500,
              }}>
                {error}
              </div>
            )}
            <div style={{ display: 'flex', gap: 10 }}>
              {step > 0 && (
                <button
                  type="button"
                  onClick={handleBack}
                  style={{
                    flex: 1,
                    background: '#fff', color: INK,
                    border: `2px solid ${INK}`,
                    padding: '13px 20px', borderRadius: 999,
                    fontFamily: DISPLAY, fontWeight: 700, fontSize: 15,
                    cursor: 'pointer',
                  }}
                >
                  ← Quay lại
                </button>
              )}
              <button
                type="button"
                onClick={step === TOTAL_STEPS - 1 ? handleSubmit : handleNext}
                disabled={submitting}
                style={{
                  flex: step > 0 ? 2 : 1,
                  background: INK, color: PAGE,
                  border: `2px solid ${INK}`,
                  padding: '13px 20px', borderRadius: 999,
                  fontFamily: DISPLAY, fontWeight: 700, fontSize: 15,
                  cursor: submitting ? 'wait' : 'pointer',
                  boxShadow: `4px 4px 0 ${ACCENT}`,
                  opacity: submitting ? 0.7 : 1,
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                  transition: 'transform .12s, box-shadow .12s',
                }}
                onMouseEnter={(e) => { if (!submitting) { e.currentTarget.style.transform = 'translate(-2px,-2px)'; e.currentTarget.style.boxShadow = `6px 6px 0 ${ACCENT}`; } }}
                onMouseLeave={(e) => { e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = `4px 4px 0 ${ACCENT}`; }}
              >
                {submitting
                  ? 'Đang lưu...'
                  : step === TOTAL_STEPS - 1
                    ? 'Hoàn thành 🎉'
                    : 'Tiếp theo →'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
