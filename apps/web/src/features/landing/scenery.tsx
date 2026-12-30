import { Create } from "./elements";
import { times } from "./media";

function ridge(j: number) {
  const y = 350 + j * 46;
  let path = "M -20 900 ";
  for (let i = -1; i <= 151; i++) {
    const a = Math.abs(75 - i) / 75;
    const v =
      y +
      Math.cos(i * 0.073 + j * 1.69) * 39 +
      Math.sin(i * 0.17 + j) * 15 -
      (85 + 35 * Math.cos(j)) * a +
      Math.sin(i * 1.7) * Math.cos(i * 7 + j) * 10;
    path += `L ${i * 12} ${v.toFixed(0)} `;
  }
  return `${path}L1820 900Z`;
}
const stars = Array.from({ length: 63 }, (_, i) => ({
  left: `${(i * 17.47) % 100}%`,
  top: `${((i * i * 2.733) % 53).toFixed(1)}%`,
  opacity: 0.3 + 0.1 * (i % 7),
}));
export function Duration() {
  return (
    <div className="skyScene">
      <section id="lifetime" className="skyTime tourIn" data-time="2">
        <div className="skyWash" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </div>
        <div className="vista" aria-hidden="true">
          <div className="stardust">
            {stars.map((style) => (
              <i key={style.left} style={style} />
            ))}
          </div>
          <div className="solarPosition">
            <div className="sun" />
          </div>
          <svg
            aria-hidden="true"
            viewBox="0 0 1800 800"
            preserveAspectRatio="none"
          >
            {[0, 1, 2, 3, 4, 5].map((j) => (
              <path
                key={j}
                fill="var(--peak)"
                opacity={0.19 + j * 0.143}
                d={ridge(j)}
              />
            ))}
          </svg>
          <div className="birds">
            {[0, 1, 2, 3, 4].map((i) => (
              <svg
                key={i}
                aria-hidden="true"
                viewBox="0 0 44 14"
                width={22 + i * 4}
                style={{
                  left: `${i * 2.7}vw`,
                  top: `${Math.sin(i * 5) * 29}px`,
                  animationDelay: `${i * -0.55}s`,
                }}
              >
                <path
                  d="M1 2q13 0 21 10Q32 2 43 3"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                />
              </svg>
            ))}
          </div>
        </div>
        <div className="clockCopy">
          <h2>
            A day, a week,
            <br />
            <em>or longer.</em>
          </h2>
          <p>Choose how long your room stays open.</p>
        </div>
        <div className="dialset">
          <div className="dialTrack">
            <div className="dayArc" aria-hidden="true">
              <svg
                aria-hidden="true"
                viewBox="0 0 480 48"
                preserveAspectRatio="none"
                fill="none"
              >
                <defs>
                  <linearGradient id="orbitLine">
                    <stop stopColor="#fff" stopOpacity="0" />
                    <stop offset=".2" stopColor="#fff" stopOpacity=".45" />
                    <stop offset=".8" stopColor="#fff" stopOpacity=".45" />
                    <stop offset="1" stopColor="#fff" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path
                  d="M0 43 Q240 -21 480 43"
                  stroke="url(#orbitLine)"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
              {times.map((t, i) => (
                <i
                  key={t}
                  style={{
                    left: `${(i + 0.5) * 25}%`,
                    top: i === 0 || i === 3 ? 29 : 13,
                  }}
                />
              ))}
              <div className="dayTraveler">
                <span />
              </div>
            </div>
            <div className="duration">
              {times.map((t, i) => (
                <button
                  type="button"
                  key={t}
                  tabIndex={-1}
                  data-act={`setTime:${i}`}
                >
                  {t}
                </button>
              ))}
            </div>
            <input
              id="timeRange"
              type="range"
              min="0"
              max="3"
              step="1"
              defaultValue="2"
              aria-label="Room duration"
            />
          </div>
          <div className="scheduled" aria-live="off" />
          <Create timed />
        </div>
      </section>
    </div>
  );
}
