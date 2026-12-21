import { useId } from 'react';

export type Emotion = 'happiness' | 'sadness' | 'anger' | 'fear' | 'surprise' | 'disgust' | 'contempt' | 'neutral';

/** Expression parameters, loosely after facial action units. 0 = neutral. */
interface Params {
  browInner: number; // + raises the inner brow
  browOuter: number; // + raises the outer brow
  browSlant: number; // + inner end down (anger), - inner end up (sadness)
  browTogether: number; // + pulls the brows together
  eyeOpen: number; // 1 normal, >1 wide, <1 narrowed
  lowerLid: number; // + raises the lower lid / cheek
  smile: number; // + corners up, - corners down
  open: number; // 0 closed .. 1 wide open
  mouthWidth: number; // 1 normal
  asym: number; // + raises the right corner only (contempt)
  upperLip: number; // + raises the upper lip (disgust)
  noseWrinkle: number;
}

const NEUTRAL: Params = {
  browInner: 0,
  browOuter: 0,
  browSlant: 0,
  browTogether: 0,
  eyeOpen: 1,
  lowerLid: 0,
  smile: 0,
  open: 0,
  mouthWidth: 1,
  asym: 0,
  upperLip: 0,
  noseWrinkle: 0,
};

const TARGETS: Record<Emotion, Partial<Params>> = {
  neutral: {},
  happiness: { browInner: 0.1, eyeOpen: 0.82, lowerLid: 0.7, smile: 1, open: 0.35, mouthWidth: 1.22 },
  sadness: { browInner: 0.9, browOuter: -0.3, browSlant: -0.8, browTogether: 0.3, eyeOpen: 0.78, smile: -0.9, mouthWidth: 0.88 },
  anger: { browInner: -0.6, browOuter: 0.15, browSlant: 1, browTogether: 1, eyeOpen: 0.95, lowerLid: 0.6, smile: -0.3, mouthWidth: 0.78 },
  fear: { browInner: 1.1, browOuter: 0.5, browSlant: -0.5, browTogether: 0.9, eyeOpen: 1.6, lowerLid: 0.25, smile: -0.45, open: 0.55, mouthWidth: 1.38 },
  surprise: { browInner: 1, browOuter: 1, eyeOpen: 1.6, open: 0.95, mouthWidth: 0.58 },
  disgust: { browInner: -0.45, browSlant: 0.55, browTogether: 0.6, eyeOpen: 0.62, lowerLid: 0.95, smile: -0.65, open: 0.32, mouthWidth: 0.95, upperLip: 1.3, noseWrinkle: 1, asym: 0.25 },
  contempt: { browOuter: 0.25, eyeOpen: 0.88, lowerLid: 0.25, asym: 1 },
};

export function expression(emotion: Emotion, intensity: number): Params {
  const t = TARGETS[emotion];
  const out = { ...NEUTRAL };
  (Object.keys(NEUTRAL) as (keyof Params)[]).forEach((k) => {
    const target = t[k] ?? NEUTRAL[k];
    out[k] = NEUTRAL[k] + (target - NEUTRAL[k]) * intensity;
  });
  return out;
}

export interface Look {
  skin: number;
  hair: number;
  hairStyle: number;
  width: number;
  eye: number;
}

const SKIN = ['#f6d7b8', '#eec39a', '#e0ac69', '#c68642', '#a0663a', '#7a4a26'];
const SKIN_SHADE = ['#e3b994', '#d9a77b', '#c8914f', '#a86d32', '#84502b', '#5e381c'];
const HAIR = ['#2b1d0e', '#4a2f1b', '#8a5a2b', '#c9a15b', '#111111', '#7d3c1d'];
/** Brows a shade darker than the hair, so they stay visible against a fringe. */
const BROW = ['#1e1409', '#2e1d10', '#5a3a1a', '#7a5a2a', '#000000', '#4a2210'];
const EYE = ['#5b3a1e', '#2f5d8a', '#3f6b3f', '#3b2a1a'];

export function FaceSvg({ emotion, intensity, look, size = 240 }: { emotion: Emotion; intensity: number; look: Look; size?: number }) {
  const p = expression(emotion, intensity);
  const clip = useId();
  const cx = 100;
  const skin = SKIN[look.skin % SKIN.length];
  const shade = SKIN_SHADE[look.skin % SKIN.length];
  const hair = HAIR[look.hair % HAIR.length];
  const rx = 64 * look.width;

  // Eyes
  const eyeY = 100 - p.lowerLid * 1.5;
  const eyeRy = Math.max(1.2, 7 * p.eyeOpen * (1 - 0.38 * p.lowerLid));
  // Brows
  const browBase = 80;
  const innerX = 12 - p.browTogether * 4;
  const innerY = browBase - p.browInner * 10 + p.browSlant * 7;
  const outerY = browBase - p.browOuter * 8 - p.browSlant * 3;
  // Mouth
  const my = 162;
  const mw = 22 * p.mouthWidth;
  const lx = cx - mw;
  const rxm = cx + mw;
  const ly = my - p.smile * 10;
  const ry = my - p.smile * 10 - p.asym * 9;
  const openPx = p.open * 26;

  const hairPath = [
    // short crop
    `M ${cx - rx - 2} 104 Q ${cx - rx - 6} 34 ${cx} 30 Q ${cx + rx + 6} 34 ${cx + rx + 2} 104 Q ${cx + rx - 4} 56 ${cx + 20} 46 Q ${cx} 52 ${cx - 30} 45 Q ${cx - rx + 2} 56 ${cx - rx - 2} 104 Z`,
    // side part
    `M ${cx - rx - 4} 118 Q ${cx - rx - 12} 30 ${cx + 6} 28 Q ${cx + rx + 12} 32 ${cx + rx + 4} 118 Q ${cx + rx} 66 ${cx + 8} 50 Q ${cx - 30} 72 ${cx - rx + 4} 74 Z`,
    // long
    `M ${cx - rx - 8} 200 Q ${cx - rx - 16} 26 ${cx} 26 Q ${cx + rx + 16} 26 ${cx + rx + 8} 200 L ${cx + rx - 6} 200 Q ${cx + rx - 2} 70 ${cx} 54 Q ${cx - rx + 2} 70 ${cx - rx + 6} 200 Z`,
    // very short
    `M ${cx - rx + 2} 82 Q ${cx - rx + 4} 38 ${cx} 36 Q ${cx + rx - 4} 38 ${cx + rx - 2} 82 Q ${cx + 30} 46 ${cx} 46 Q ${cx - 30} 46 ${cx - rx + 2} 82 Z`,
  ][look.hairStyle % 4];

  const brow = (side: -1 | 1) => {
    const ix = cx + side * innerX;
    const ox = cx + side * 40;
    const mx = (ix + ox) / 2;
    const midY = Math.min(innerY, outerY) - 4;
    return <path d={`M ${ix} ${innerY} Q ${mx} ${midY} ${ox} ${outerY}`} stroke={BROW[look.hair % BROW.length]} strokeWidth={5.5} strokeLinecap="round" fill="none" />;
  };

  const eye = (side: -1 | 1) => {
    const ex = cx + side * 26;
    return (
      <g>
        <ellipse cx={ex} cy={eyeY} rx={12} ry={eyeRy} fill="#fff" stroke="#3b2a20" strokeWidth={1.4} />
        <circle cx={ex} cy={eyeY} r={Math.min(4.8, eyeRy)} fill={EYE[look.eye % EYE.length]} />
        <circle cx={ex} cy={eyeY} r={Math.min(2.2, eyeRy * 0.5)} fill="#111" />
        <path d={`M ${ex - 13} ${eyeY - eyeRy * 0.2} Q ${ex} ${eyeY - eyeRy - 3} ${ex + 13} ${eyeY - eyeRy * 0.2}`} stroke="#3b2a20" strokeWidth={1.6} fill="none" />
        {p.lowerLid > 0.45 && p.smile > 0.3 && (
          <path d={`M ${ex - 10} ${eyeY + eyeRy + 5} Q ${ex} ${eyeY + eyeRy + 9} ${ex + 10} ${eyeY + eyeRy + 5}`} stroke={shade} strokeWidth={2} fill="none" />
        )}
      </g>
    );
  };

  const topCtrlY = my - p.upperLip * 9 - openPx * 0.3 + p.smile * 2 - p.asym * 3;
  const botCtrlY = my + openPx + Math.max(0, p.smile) * 12 - Math.max(0, -p.smile) * 6;
  const closed = p.open < 0.08;
  const mouthPath = `M ${lx} ${ly} Q ${cx} ${topCtrlY} ${rxm} ${ry} Q ${cx} ${botCtrlY} ${lx} ${ly} Z`;

  return (
    <svg viewBox="0 0 200 220" width={size} height={size * 1.1} role="img" aria-label="A face">
      <rect width={200} height={220} fill="#eef0f3" />
      {look.hairStyle % 4 === 2 && <path d={hairPath} fill={hair} />}
      <rect x={cx - 18} y={176} width={36} height={40} fill={shade} />
      <ellipse cx={cx - rx + 1} cy={112} rx={8} ry={14} fill={shade} />
      <ellipse cx={cx + rx - 1} cy={112} rx={8} ry={14} fill={shade} />
      <ellipse cx={cx} cy={115} rx={rx} ry={82} fill={skin} />
      {look.hairStyle % 4 !== 2 && <path d={hairPath} fill={hair} />}
      {look.hairStyle % 4 === 2 && (
        <path d={`M ${cx - rx + 2} 80 Q ${cx} 30 ${cx + rx - 2} 80 Q ${cx + 20} 56 ${cx} 58 Q ${cx - 20} 56 ${cx - rx + 2} 80 Z`} fill={hair} />
      )}
      {p.browInner > 0.55 && (
        <g stroke={shade} strokeWidth={1.6} fill="none">
          <path d={`M ${cx - 22} ${innerY - 12} Q ${cx} ${innerY - 15} ${cx + 22} ${innerY - 12}`} />
          <path d={`M ${cx - 16} ${innerY - 18} Q ${cx} ${innerY - 20} ${cx + 16} ${innerY - 18}`} />
        </g>
      )}
      {p.browSlant > 0.45 && (
        <g stroke={shade} strokeWidth={1.8}>
          <line x1={cx - 4} y1={innerY + 1} x2={cx - 3} y2={innerY + 9} />
          <line x1={cx + 4} y1={innerY + 1} x2={cx + 3} y2={innerY + 9} />
        </g>
      )}
      {brow(-1)}
      {brow(1)}
      {eye(-1)}
      {eye(1)}
      <path d={`M ${cx - 3} 106 Q ${cx - 7} 128 ${cx - 9} 134 Q ${cx} 141 ${cx + 9} 134`} stroke={shade} strokeWidth={2.2} fill="none" strokeLinecap="round" />
      {p.noseWrinkle > 0.4 && (
        <g stroke="rgba(60,30,10,0.55)" strokeWidth={2}>
          <line x1={cx - 9} y1={108} x2={cx - 4} y2={114} />
          <line x1={cx + 9} y1={108} x2={cx + 4} y2={114} />
          <line x1={cx - 10} y1={114} x2={cx - 5} y2={119} />
          <line x1={cx + 10} y1={114} x2={cx + 5} y2={119} />
        </g>
      )}
      {closed ? (
        <path d={`M ${lx} ${ly} Q ${cx} ${my + p.smile * 7 - p.asym * 4} ${rxm} ${ry}`} stroke="#8c3b3b" strokeWidth={4} fill="none" strokeLinecap="round" />
      ) : (
        <g>
          <clipPath id={clip}>
            <path d={mouthPath} />
          </clipPath>
          <path d={mouthPath} fill="#5c1a22" />
          {p.smile > 0.4 && <rect x={lx} y={Math.min(ly, ry) - 12} width={mw * 2} height={(my - Math.min(ly, ry)) + 12 + openPx * 0.25} fill="#fff" clipPath={`url(#${clip})`} />}
          {p.upperLip > 0.5 && <rect x={lx} y={topCtrlY - 4} width={mw * 2} height={8} fill="#fff" clipPath={`url(#${clip})`} />}
          <path d={mouthPath} fill="none" stroke="#8c3b3b" strokeWidth={2.5} strokeLinejoin="round" />
        </g>
      )}
    </svg>
  );
}
