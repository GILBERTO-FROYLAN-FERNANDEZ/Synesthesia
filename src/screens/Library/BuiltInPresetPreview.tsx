/** Small, distinct visual sketches of the seven built-in preset responses. */
export function BuiltInPresetPreview({ id, name }: { id: string; name: string }) {
  const glow = `preview-glow-${id}`;
  const accent = id === 'honey-bells' ? '#e9a94a' : id === 'smoke-reeds' ? '#b7c6d2' : '#70d5e6';
  return (
    <svg
      viewBox="0 0 420 184"
      role="img"
      aria-label={`${name} visual preview`}
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <radialGradient id={glow}>
          <stop stopColor={accent} stopOpacity=".2" />
          <stop offset="1" stopColor="#071722" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="420" height="184" fill="#071722" />
      <ellipse cx="210" cy="106" rx="200" ry="105" fill={`url(#${glow})`} />
      {id === 'still-water' &&
        [0, 1, 2, 3, 4].map((n) => (
          <path
            key={n}
            d={`M-20 ${76 + n * 22} C70 ${48 + n * 20}, 120 ${120 + n * 11}, 208 ${86 + n * 18} S335 ${47 + n * 23}, 440 ${88 + n * 18}`}
            fill="none"
            stroke={n === 2 ? '#a7e7ec' : '#4ca7ba'}
            strokeWidth={n === 2 ? 3 : 1.4}
            opacity={1 - n * 0.13}
          />
        ))}
      {id === 'rain-ripples' &&
        [
          [90, 72],
          [253, 112],
          [338, 48],
        ].map(([x, y], i) => (
          <g key={i} fill="none" stroke={i === 1 ? '#e9b863' : '#72d3e6'}>
            {[15, 29, 45, 62].map((radius, j) => (
              <ellipse
                key={radius}
                cx={x}
                cy={y}
                rx={radius * 1.45}
                ry={radius * 0.53}
                strokeWidth={j === 0 ? 2.4 : 1.2}
                opacity={1 - j * 0.21}
              />
            ))}
          </g>
        ))}
      {id === 'honey-bells' && (
        <>
          {[0, 1, 2, 3, 4].map((n) => (
            <path
              key={n}
              d={`M${52 + n * 82} -15 C${99 + n * 70} 38, ${14 + n * 87} 93, ${77 + n * 74} 203`}
              fill="none"
              stroke={n % 2 ? '#e39a3c' : '#f5c775'}
              strokeWidth={8 + (n % 3) * 3}
              strokeLinecap="round"
              opacity=".8"
            />
          ))}
          {[105, 224, 343].map((x, i) => (
            <circle key={x} cx={x} cy={53 + i * 33} r={9 + i * 3} fill="#ffd684" opacity=".82" />
          ))}
        </>
      )}
      {id === 'smoke-reeds' &&
        [0, 1, 2, 3, 4].map((n) => (
          <path
            key={n}
            d={`M${24 + n * 84} 190 C${-23 + n * 77} 131, ${100 + n * 60} 127, ${43 + n * 81} 72 S${16 + n * 94} 29, ${71 + n * 69} -20`}
            fill="none"
            stroke={n % 2 ? '#c3d3dc' : '#6a9db1'}
            strokeWidth={19 - n * 2}
            strokeLinecap="round"
            opacity={0.27 + n * 0.08}
          />
        ))}
      {id === 'wind-in-grass' && (
        <>
          <path d="M0 163 Q180 151 420 164 L420 184 L0 184Z" fill="#173e40" />
          {Array.from({ length: 30 }, (_, n) => (
            <path
              key={n}
              d={`M${n * 15 - 8} 179 Q${n * 15 + 17} ${83 + (n % 4) * 12}, ${n * 15 + 47} ${44 + (n % 5) * 13}`}
              fill="none"
              stroke={n % 4 === 0 ? '#e3c879' : '#65b8a9'}
              strokeWidth={n % 3 === 0 ? 2.5 : 1.4}
              opacity={0.45 + (n % 4) * 0.13}
            />
          ))}
        </>
      )}
      {id === 'big-gestures' &&
        [
          [70, 117, 30],
          [150, 60, 16],
          [221, 126, 47],
          [315, 65, 33],
          [377, 126, 19],
        ].map(([x, y, r], i) => (
          <g key={i}>
            <circle cx={x} cy={y} r={r} fill="#63cad9" opacity=".13" />
            <circle
              cx={x}
              cy={y}
              r={r}
              fill="none"
              stroke={i % 2 ? '#f2bd76' : '#80d7e6'}
              strokeWidth="2.5"
            />
            <circle cx={x - r * 0.28} cy={y - r * 0.3} r={r * 0.15} fill="#d9f6f4" opacity=".75" />
          </g>
        ))}
      {id === 'signature-study' && (
        <>
          {[0, 1, 2, 3, 4, 5].map((n) => (
            <path key={n} d={`M0 ${38 + n * 25} H420`} stroke="#225369" strokeWidth="1" />
          ))}
          <path
            d="M0 104 L35 104 L55 74 L71 124 L90 84 L112 103 L148 103 L171 49 L190 143 L208 93 L232 105 L263 104 L280 65 L302 132 L324 88 L345 105 L420 105"
            fill="none"
            stroke="#84dfeb"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {[55, 171, 280, 324].map((x, i) => (
            <circle key={x} cx={x} cy={[74, 49, 65, 88][i]} r="4" fill="#f2bb62" />
          ))}
        </>
      )}
    </svg>
  );
}
