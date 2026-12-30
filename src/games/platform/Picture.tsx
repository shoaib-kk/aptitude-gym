import { memo } from 'react';
import { makeRng } from '../../lib/rng';

/** A made-up landscape, 300×300, drawn from a seed. x/y/w/h crop it to one puzzle piece. */
export const PictureArt = memo(function PictureArt({ seed, x, y, w, h }: { seed: number; x: number; y: number; w: number; h: number }) {
  const r = makeRng(seed);
  const [sky, far, near, water] = r.pick([
    ['#a5d8ff', '#74a57f', '#4f8a5b', '#4dabf7'],
    ['#ffd8a8', '#c2705a', '#8f4a3c', '#5c7cfa'],
    ['#d0bfff', '#7b6cb0', '#4d4480', '#3bc9db'],
    ['#b2f2bb', '#5c9ead', '#326273', '#22b8cf'],
  ]);
  const sunX = r.int(40, 260);
  const horizon = r.int(130, 165);
  const p1 = r.int(20, 130);
  const p2 = r.int(170, 290);
  const house = r.int(25, 200);
  const tree = house > 110 ? r.int(15, 65) : r.int(215, 265);
  const boat = r.int(50, 230);
  const roof = r.pick(['#c92a2a', '#5f3dc4', '#e67700']);
  const sail = r.pick(['#fff', '#ffe066', '#ffa8a8']);
  const cloud = sunX > 150 ? r.int(30, 80) : r.int(190, 240);
  return (
    <svg viewBox={`${x} ${y} ${w} ${h}`} aria-hidden>
      <rect width={300} height={300} fill={sky} />
      <circle cx={sunX} cy={48} r={26} fill="#ffd43b" />
      <g fill="#fff">
        <ellipse cx={cloud} cy={62} rx={34} ry={12} />
        <ellipse cx={cloud - 8} cy={52} rx={17} ry={13} />
      </g>
      <path d={`M-20 ${horizon + 40}L${p1} ${horizon - 62}L${(p1 + p2) / 2} ${horizon + 6}L${p2} ${horizon - 44}L330 ${horizon + 40}Z`} fill={far} />
      <path d={`M${p1 - 17} ${horizon - 40}L${p1} ${horizon - 62}L${p1 + 19} ${horizon - 44}L${p1 + 5} ${horizon - 48}Z`} fill="#fff" />
      <path d={`M0 ${horizon + 22}Q80 ${horizon - 4} 160 ${horizon + 20}T300 ${horizon + 12}V300H0Z`} fill={near} />
      <rect x={house} y={horizon + 14} width={52} height={36} fill="#fff3e0" />
      <path d={`M${house - 7} ${horizon + 16}L${house + 26} ${horizon - 12}L${house + 59} ${horizon + 16}Z`} fill={roof} />
      <rect x={house + 20} y={horizon + 28} width={13} height={22} fill="#6b4226" />
      <rect x={house + 6} y={horizon + 22} width={9} height={9} fill="#4dabf7" />
      <rect x={tree} y={horizon + 18} width={9} height={36} fill="#6b4226" />
      <circle cx={tree + 4} cy={horizon + 6} r={21} fill="#2f9e44" />
      <circle cx={tree - 8} cy={horizon + 16} r={13} fill="#37b24d" />
      <path d={`M0 228Q75 214 150 228T300 226V300H0Z`} fill={water} />
      <path d={`M${boat - 28} 254H${boat + 28}L${boat + 17} 272H${boat - 17}Z`} fill="#7c4a21" />
      <path d={`M${boat} 250V206L${boat + 28} 247Z`} fill={sail} />
      <path d={`M${boat - 4} 249V218L${boat - 23} 247Z`} fill={sail} opacity={0.85} />
      <path d="M18 284q9-6 18 0t18 0M228 288q9-6 18 0t18 0" stroke="#fff" strokeWidth={3} fill="none" />
    </svg>
  );
});
