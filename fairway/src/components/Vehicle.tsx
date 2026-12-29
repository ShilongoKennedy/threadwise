export type VehicleKind = 'ship' | 'feeder' | 'air' | 'truck' | 'last'

export function VehicleMark({ kind }: { kind: VehicleKind }) {
  if (kind === 'air') return <Aircraft />
  if (kind === 'truck' || kind === 'last') return <ReeferTruck compact={kind === 'last'} />
  return <ContainerShip feeder={kind === 'feeder'} />
}

function ContainerShip({ feeder }: { feeder: boolean }) {
  const boxes: [number, number, string][] = feeder
    ? [
        [-16, -5.2, '#b24a28'],
        [-8.4, -5.2, '#1c5c70'],
        [-0.8, -5.2, '#d7c4b4'],
        [-16, 0.6, '#1c5c70'],
        [-8.4, 0.6, '#b24a28'],
        [-0.8, 0.6, '#e7e0d2'],
      ]
    : [
        [-24, -5.4, '#b24a28'],
        [-16.2, -5.4, '#1c5c70'],
        [-8.4, -5.4, '#d7c4b4'],
        [-0.6, -5.4, '#b24a28'],
        [7.2, -5.4, '#1c5c70'],
        [-24, 0.6, '#1c5c70'],
        [-16.2, 0.6, '#b24a28'],
        [-8.4, 0.6, '#e7e0d2'],
        [-0.6, 0.6, '#1c5c70'],
        [7.2, 0.6, '#d7c4b4'],
      ]
  return (
    <g className={`vehicle vehicle-${feeder ? 'feeder' : 'ship'}`}>
      <path
        d={feeder ? 'M-28 0 C-18 7, -4 8, 8 6' : 'M-38 0 C-24 8, -6 9.5, 10 7'}
        fill="none"
        stroke="rgba(245,242,235,0.32)"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d={
          feeder
            ? 'M-26 -7.2 H12 C18 -7.2, 24 -3.4, 27 0 C24 3.4, 18 7.2, 12 7.2 H-26 C-29 -7.2, -29 7.2, -26 -7.2 Z'
            : 'M-34 -8.4 H16 C24 -8.4, 32 -4, 36 0 C32 4, 24 8.4, 16 8.4 H-34 C-38 -8.4, -38 8.4, -34 -8.4 Z'
        }
        fill="#efe8dc"
        stroke="#101820"
        strokeWidth="0.8"
      />
      <path
        d={feeder ? 'M-24 -5.6 H10 V5.6 H-24 Z' : 'M-32 -6.6 H14 V6.6 H-32 Z'}
        fill="#c4b09a"
      />
      {boxes.map(([x, y, fill]) => (
        <g key={`${x}-${y}`}>
          <rect x={x} y={y} width="7.2" height="5.2" rx="0.3" fill={fill} />
          <rect x={x + 0.6} y={y + 2.2} width="6" height="0.6" fill="rgba(16,24,32,0.22)" />
        </g>
      ))}
      <rect x={feeder ? 12.4 : 16.2} y={feeder ? -5.4 : -6.2} width={feeder ? 7.2 : 8.4} height={feeder ? 10.8 : 12.4} rx="0.6" fill="#101820" />
      <rect x={feeder ? 13.6 : 17.6} y={feeder ? -3.6 : -4.2} width={feeder ? 4.8 : 5.6} height="2" fill="#8fb4be" />
      <rect x={feeder ? 13.6 : 17.6} y={feeder ? 1.4 : 1.8} width={feeder ? 4.8 : 5.6} height="2" fill="#6f97a2" />
      <rect x={feeder ? 15.2 : 19.4} y="-1.1" width="1.4" height="2.2" fill="#b24a28" />
    </g>
  )
}

function Aircraft() {
  return (
    <g className="vehicle vehicle-air">
      <path d="M-46 0 H-28" stroke="rgba(245,242,235,0.42)" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M-8 -2.2 L-22 -20 H-14 L2 -2.4 Z" fill="#e7e0d2" stroke="#101820" strokeWidth="0.6" />
      <path d="M-8 2.2 L-22 20 H-14 L2 2.4 Z" fill="#d7c4b4" stroke="#101820" strokeWidth="0.6" />
      <path d="M-26 -1.4 L-34 -8.5 H-29 L-22 -1.6 Z" fill="#1c5c70" />
      <path d="M-26 1.4 L-34 8.5 H-29 L-22 1.6 Z" fill="#1c5c70" />
      <path d="M-30 -2.4 C-28 -4.6, 18 -4.8, 32 -1.2 C34 0, 34 0, 32 1.2 C18 4.8, -28 4.6, -30 2.4 Z" fill="#f3efe6" stroke="#101820" strokeWidth="0.7" />
      <path d="M26 -1.6 C31 -1.2, 35 0, 35 0 C35 0, 31 1.2, 26 1.6 Z" fill="#e7e0d2" />
      <rect x="-6" y="-9.2" width="5.2" height="2.6" rx="1" fill="#1c5c70" />
      <rect x="-6" y="6.6" width="5.2" height="2.6" rx="1" fill="#1c5c70" />
      <rect x="4" y="-8.6" width="4.6" height="2.4" rx="1" fill="#163844" />
      <rect x="4" y="6.2" width="4.6" height="2.4" rx="1" fill="#163844" />
      <rect x="20" y="-1.5" width="6.2" height="3" rx="0.8" fill="#8fb4be" />
    </g>
  )
}

function ReeferTruck({ compact }: { compact: boolean }) {
  const box = compact ? 26 : 34
  return (
    <g className={`vehicle vehicle-${compact ? 'last' : 'truck'}`}>
      <rect x={-box} y="-7.2" width={box} height="14.4" rx="1.1" fill="#f3efe6" stroke="#101820" strokeWidth="0.7" />
      <rect x={-box} y="-7.2" width={box} height="3.2" fill="#1c5c70" />
      <rect x={-box + 2.4} y="-1.2" width="8" height="1.5" fill="#b24a28" />
      <rect x={-box + 1.6} y="-9.4" width="6.4" height="2.4" rx="0.4" fill="#d7c4b4" />
      <rect x="1.2" y="-6.4" width="12.4" height="12.8" rx="1.2" fill="#e7e0d2" stroke="#101820" strokeWidth="0.7" />
      <path d="M10.4 -6.4 H13.6 L16.6 -2.2 V2.2 L13.6 6.4 H10.4 Z" fill="#c4b09a" />
      <rect x="4.2" y="-3.4" width="5.4" height="6.8" rx="0.4" fill="#8fb4be" />
      <rect x={-box + 3} y="-8.6" width="3.2" height="1.6" rx="0.3" fill="#101820" />
      <rect x={-box + 3} y="7" width="3.2" height="1.6" rx="0.3" fill="#101820" />
      <rect x={compact ? -4 : -6} y="-8.6" width="3.2" height="1.6" rx="0.3" fill="#101820" />
      <rect x={compact ? -4 : -6} y="7" width="3.2" height="1.6" rx="0.3" fill="#101820" />
      <rect x="11.4" y="-8.4" width="3.2" height="1.6" rx="0.3" fill="#101820" />
      <rect x="11.4" y="6.8" width="3.2" height="1.6" rx="0.3" fill="#101820" />
    </g>
  )
}
