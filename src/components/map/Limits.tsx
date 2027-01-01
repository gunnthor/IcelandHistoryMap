import { KeyboardEvent, useEffect, useLayoutEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { LIMITS } from '../../data/fishingLimits';
import { useExplorer } from '../../state/explorer';
import { prefersReducedMotion, setInset, useInsets, useLayoutMode } from '../../state/layout';
import { useI18n } from '../../i18n';
import { IconButton } from '../ui';
import { esc } from './markers';

// ── The fishing limits ──
// Five lines, 1901–1975. The current one is solid brass with a light wash
// inside it; the ones already passed stay as hairlines, so the growth reads at
// a glance. The stepper below chooses; it sits in the Cod Wars story, or in a
// card on the map when the layer is on by itself.

const LAST = LIMITS.length - 1;

/** Draws the lines while `on`. The outlines load the first time they're needed. */
export function useLimitsLayer(map: L.Map | null, on: boolean, step: number, label: (i: number) => string): void {
  const [rings, setRings] = useState<Record<number, [number, number][][]> | null>(null);
  const drawn = useRef<{ els: Element[][]; tag: L.Marker; spots: [number, number][] } | null>(null);

  useEffect(() => {
    if (!on || rings) return;
    let alive = true;
    import('../../data/fishingLimitRings').then(
      (m) => alive && setRings(m.LIMIT_RINGS),
      () => undefined, // offline: the story still reads without the lines
    );
    return () => {
      alive = false;
    };
  }, [on, rings]);

  useEffect(() => {
    if (!map || !on || !rings) return;
    const opts = { pane: 'limits', interactive: false, lineJoin: 'round', smoothFactor: 0.5 } as const;
    const layers: L.Layer[] = [];
    const els = LIMITS.map(({ year }) => {
      const casing = L.polygon(rings[year], { ...opts, fill: false, weight: 5, className: 'map-limit-casing' }).addTo(map);
      const line = L.polygon(rings[year], { ...opts, weight: 2.25, className: 'map-limit' }).addTo(map);
      layers.push(casing, line);
      return [casing.getElement()!, line.getElement()!];
    });
    // The early lines hug the coast, so their name hangs below them, clear of
    // Iceland's markers. The later ones carry it on the line itself, in the
    // south-west, away from the credits and the control column.
    const spots = LIMITS.map(({ year, miles }) => {
      const reach = ([lat, lng]: [number, number]) => (miles >= 50 ? -lat - lng * 0.42 : -lat);
      return rings[year][0].reduce((a, b) => (reach(b) > reach(a) ? b : a));
    });
    const tag = L.marker(spots[0], {
      pane: 'limits',
      interactive: false,
      keyboard: false,
      zIndexOffset: 1000, // above the lines in the same pane
      icon: L.divIcon({ className: 'map-limit-tag', html: '<span></span>', iconSize: [0, 0] }),
    }).addTo(map);
    layers.push(tag);
    map.getPane('limits')?.setAttribute('aria-hidden', 'true');
    drawn.current = { els, tag, spots };
    return () => {
      drawn.current = null;
      layers.forEach((l) => l.remove());
    };
  }, [map, on, rings]);

  useEffect(() => {
    const d = drawn.current;
    if (!d) return;
    d.els.forEach((pair, i) =>
      pair.forEach((el) => {
        el.classList.toggle('is-now', i === step);
        el.classList.toggle('is-past', i < step);
      }),
    );
    d.tag.setLatLng(d.spots[step]);
    d.tag.getElement()?.classList.toggle('is-on-line', LIMITS[step].miles >= 50);
    const span = d.tag.getElement()?.firstElementChild;
    if (span) span.innerHTML = esc(label(step));
  }, [map, on, rings, step, label]);
}

/** Year by year. Plays through once when it appears (under five seconds);
 *  choosing a year stops that. */
export function LimitsStepper({ note = false }: { note?: boolean }) {
  const { t } = useI18n();
  const x = useExplorer();
  const s = t.map.limits;
  const step = x.state.limitStep;
  const { setLimitStep } = x;
  const btns = useRef<(HTMLButtonElement | null)[]>([]);
  const timer = useRef(0);

  useLayoutEffect(() => {
    if (prefersReducedMotion()) {
      setLimitStep(LAST);
      return;
    }
    setLimitStep(0);
    let i = 0;
    const next = () => {
      setLimitStep(++i);
      if (i < LAST) timer.current = window.setTimeout(next, 850);
    };
    timer.current = window.setTimeout(next, 1500);
    return () => window.clearTimeout(timer.current);
  }, [setLimitStep]);

  const choose = (i: number) => {
    window.clearTimeout(timer.current);
    setLimitStep(i);
    x.announce(`${s.size(LIMITS[i].miles)}, ${s.steps[LIMITS[i].year].area}. ${s.steps[LIMITS[i].year].text}`);
  };
  const onKeys = (e: KeyboardEvent, i: number) => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const n = (i + d + LIMITS.length) % LIMITS.length;
    choose(n);
    btns.current[n]?.focus();
  };

  const now = LIMITS[step];
  return (
    <div className="limits">
      <div className="limits__years" role="radiogroup" aria-label={s.title}>
        {LIMITS.map(({ year, miles }, i) => (
          <button
            key={year}
            ref={(el) => (btns.current[i] = el)}
            type="button"
            role="radio"
            aria-checked={i === step}
            aria-label={`${year}, ${s.size(miles)}`}
            tabIndex={i === step ? 0 : -1}
            className="limits__year"
            data-past={i < step || undefined}
            onClick={() => choose(i)}
            onKeyDown={(e) => onKeys(e, i)}
          >
            <span className="limits__n t-num">{year}</span>
            <span className="limits__mi t-num">{s.short(miles)}</span>
          </button>
        ))}
      </div>
      <p className="limits__text">
        <strong>
          {s.size(now.miles)} · {s.steps[now.year].area}
        </strong>
        <span className="limits__more">{s.steps[now.year].text}</span>
      </p>
      {note && <p className="limits__note">{s.note}</p>}
    </div>
  );
}

const CARD_GAP = 12;

/** The stepper's own card, for the layer without its story. It reports the
 *  edge it covers like any panel — top on phones, left elsewhere — so the
 *  lines are framed beside it, and places itself by what the others report. */
export function LimitsCard() {
  const { t } = useI18n();
  const x = useExplorer();
  const edge = useLayoutMode() === 'compact' ? 'top' : 'left';
  const insets = useInsets();
  const ref = useRef<HTMLElement>(null);
  const [own, setOwn] = useState(0);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const px = CARD_GAP + (edge === 'top' ? el.offsetHeight : el.offsetWidth);
      setOwn(px);
      setInset('limits', edge, px);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => {
      ro.disconnect();
      setInset('limits', edge, 0);
    };
  }, [edge]);

  // Before the report lands the edge doesn't include this card yet.
  const before = Math.max(0, insets[edge] - own);
  const style = {
    top: (edge === 'top' ? before : insets.top) + CARD_GAP,
    left: (edge === 'left' ? before : insets.left) + 16,
  };
  return (
    <section ref={ref} className="map-limits" style={style} aria-labelledby="map-limits-title">
      <div className="map-limits__head">
        <h2 id="map-limits-title" className="map-limits__title">
          {t.map.limits.title}
        </h2>
        <IconButton icon="x" label={t.map.limits.hide} iconSize={18} onClick={() => x.setShowLimits(false)} />
      </div>
      <LimitsStepper note />
    </section>
  );
}
