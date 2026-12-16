import { Html } from '@react-three/drei';

export interface SpatialSpecRow {
  label: string;
  value: string;
  tone?: 'default' | 'steel' | 'amber' | 'red' | 'green';
}

interface SpatialAnnotationProps {
  position: [number, number, number];
  identifier: string;
  identifierTone?: 'default' | 'steel' | 'amber' | 'red' | 'green';
  title: string;
  subtitle?: string;
  specs: SpatialSpecRow[];
  visible?: boolean;
  align?: 'right' | 'left';
}

const TONE_CLASS: Record<NonNullable<SpatialSpecRow['tone']>, string> = {
  default: 'text-[#202521]',
  steel: 'text-[#315B72]',
  amber: 'text-[#A96C20]',
  red: 'text-[#B83C35]',
  green: 'text-[#347253]',
};

export function SpatialAnnotation({
  position,
  identifier,
  identifierTone = 'steel',
  title,
  subtitle,
  specs,
  visible = true,
  align = 'right',
}: SpatialAnnotationProps) {
  const isLeft = align === 'left';

  return (
    <Html position={position} zIndexRange={[10, 0]}>
      <div
        aria-hidden={!visible}
        className="pointer-events-none relative select-none"
        style={{
          opacity: visible ? 1 : 0,
          transform: visible ? 'translate3d(0, 0, 0)' : 'translate3d(0, 5px, 0)',
          transition:
            'opacity 280ms cubic-bezier(0.23, 1, 0.32, 1), transform 280ms cubic-bezier(0.23, 1, 0.32, 1)',
        }}
      >
        {/* Crisp 1px engineered drafting leader line anchored directly to the 3D machine */}
        <svg
          width="68"
          height="58"
          viewBox="0 0 68 58"
          fill="none"
          aria-hidden="true"
          className={`absolute -top-[56px] overflow-visible ${
            isLeft ? '-right-[2px] -scale-x-100' : '-left-[2px]'
          }`}
        >
          <circle
            cx="2"
            cy="56"
            r="4.5"
            stroke="#202521"
            strokeOpacity="0.32"
            strokeWidth="1"
          />
          <circle cx="2" cy="56" r="2" fill="#202521" fillOpacity="0.85" />
          <path
            d="M 2 56 L 28 20 L 66 20"
            pathLength={1}
            stroke="#202521"
            strokeOpacity="0.58"
            strokeWidth="1"
            strokeDasharray="1"
            strokeDashoffset={visible ? 0 : 1}
            style={{
              transition: 'stroke-dashoffset 360ms cubic-bezier(0.23, 1, 0.32, 1)',
            }}
          />
        </svg>

        {/* Unboxed architectural instrumentation spec sheet */}
        <div
          className={`absolute bottom-[30px] min-w-[264px] whitespace-nowrap py-1 ${
            isLeft ? 'right-[64px] pr-2.5 pl-6 text-right' : 'left-[64px] pl-2.5 pr-6 text-left'
          }`}
          style={{
            background: isLeft
              ? 'linear-gradient(270deg, rgba(247,247,244,0.88) 0%, rgba(247,247,244,0.74) 76%, rgba(247,247,244,0) 100%)'
              : 'linear-gradient(90deg, rgba(247,247,244,0.88) 0%, rgba(247,247,244,0.74) 76%, rgba(247,247,244,0) 100%)',
          }}
        >
          <div
            className={`font-mono-tabular text-[10px] font-medium tracking-[0.16em] uppercase ${TONE_CLASS[identifierTone]}`}
          >
            {identifier}
          </div>

          <div className="font-display mt-1 text-[16px] font-semibold leading-[1.2] tracking-[-0.015em] text-[#202521]">
            {title}
          </div>

          {subtitle && (
            <div className="mt-0.5 text-[13px] font-normal leading-[1.3] text-[#515A55]">
              {subtitle}
            </div>
          )}

          <div className="mt-2 divide-y divide-[#202521]/14 border-t border-[#202521]/20">
            {specs.map((row) => (
              <div
                key={row.label}
                className={`flex items-baseline justify-between gap-6 py-1.5 ${
                  isLeft ? 'flex-row-reverse' : ''
                }`}
              >
                <span className="font-mono-tabular text-[10.5px] font-medium tracking-[0.11em] uppercase text-[#515A55]">
                  {row.label}
                </span>
                <span
                  className={`font-mono-tabular text-[13px] font-medium ${
                    TONE_CLASS[row.tone ?? 'default']
                  }`}
                >
                  {row.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Html>
  );
}
