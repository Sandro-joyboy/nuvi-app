// O céu da Nuvi: azul em cima, nuvens brancas e um azul muito claro em baixo. Fica parado
// (fixed, altura do ecrã inteiro) enquanto o conteúdo desliza por cima. No tema escuro, noite.

type Puff = [x: number, y: number, r: number];

// Cada nuvem é um grupo de círculos; juntos, com um pouco de desfoque, ficam fofos.
const LEFT: Puff[] = [
  [-40, 330, 150], [90, 300, 105], [200, 330, 80], [285, 370, 60], [20, 230, 95], [140, 225, 70], [-20, 420, 140], [180, 420, 110],
];
const RIGHT: Puff[] = [
  [1480, 300, 170], [1330, 280, 110], [1220, 330, 85], [1140, 370, 62], [1400, 190, 100], [1270, 215, 70], [1460, 430, 150], [1250, 430, 120],
];
const FAR: Puff[] = [
  [520, 210, 34], [560, 196, 42], [604, 212, 30], [880, 170, 26], [912, 158, 34], [946, 172, 24],
];
const BANK: Puff[] = [
  [-60, 600, 170], [120, 560, 130], [300, 600, 150], [470, 570, 120], [640, 610, 150], [800, 575, 125], [960, 610, 150],
  [1130, 570, 130], [1300, 600, 150], [1480, 570, 160],
];

const circles = (list: Puff[]) => list.map(([cx, cy, r]) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} />);

export default function Sky() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-0 h-lvh overflow-hidden">
      <div className="absolute inset-0 bg-[linear-gradient(180deg,#4FA9EE_0%,#7DC1F4_24%,#BFE2FA_50%,#DFF1FD_72%,#EAF6FE_100%)] dark:bg-[linear-gradient(180deg,#0A1A2E_0%,#0D2036_45%,#101B29_100%)]" />
      <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMin slice" className="absolute inset-0 h-full w-full text-white dark:text-[#9FC9F0]">
        <defs>
          <filter id="sky-soft" x="-10%" y="-10%" width="120%" height="120%">
            <feGaussianBlur stdDeviation="2.5" />
          </filter>
          <linearGradient id="sky-fade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="currentColor" stopOpacity="0" />
            <stop offset="0.35" stopColor="currentColor" stopOpacity="0.55" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0.75" />
          </linearGradient>
        </defs>
        <g fill="currentColor" filter="url(#sky-soft)" className="opacity-40 dark:opacity-[0.05]">
          {circles(FAR)}
        </g>
        <g fill="currentColor" filter="url(#sky-soft)" className="opacity-[0.55] dark:opacity-[0.05]">
          {circles(BANK)}
          <rect x="-100" y="600" width="1640" height="400" />
        </g>
        <g fill="currentColor" filter="url(#sky-soft)" className="opacity-[0.85] dark:opacity-[0.07]">
          {circles(LEFT)}
          {circles(RIGHT)}
        </g>
        <rect x="-100" y="520" width="1640" height="400" fill="url(#sky-fade)" className="opacity-60 dark:opacity-0" />
      </svg>
    </div>
  );
}
