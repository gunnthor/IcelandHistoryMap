import { useEffect, useRef, useState } from 'react';
import { MAX_YEAR, MIN_YEAR, PLAY_DWELL_MS, useExplorer } from '../../state/explorer';
import { useIsShort, useLayoutMode, useReportInset } from '../../state/layout';
import { useI18n } from '../../i18n';
import { Button, IconButton } from '../ui';
import { Rail } from './Rail';
import { Scrubber } from './Scrubber';
import { EraPicker } from './EraPicker';
import { TimelineSheet } from './TimelineSheet';
import './timeline.css';

// ════════════════════════════════════════════════════════════════
// The time dock: the instrument for travelling through 1,100 years.
//   wide     — glass dock along the bottom: play and the rail (eras, ticks,
//              brush). Makes room only for the full-height story.
//   compact  — full-width dock on phones and tablet portrait: play + era
//              chips over a scrubber, and ⌃ for the full list and the year
//              range. Collapses to one row while a story is open.
//   short    — landscape phones (wide, but under 500px tall): one 48px row.
// It reports the bottom inset it covers and sets --dock-h so the story
// sheet can sit on top of it.
// ════════════════════════════════════════════════════════════════

type Variant = 'wide' | 'compact' | 'short';

export function TimeDock() {
  const x = useExplorer();
  const { t } = useI18n();
  const mode = useLayoutMode();
  const short = useIsShort();
  const variant: Variant = mode === 'compact' ? 'compact' : short ? 'short' : 'wide';

  const [dock, setDock] = useState<HTMLDivElement | null>(null);
  useReportInset('dock', 'bottom', dock);
  useDockHeight(dock);

  const [expanded, setExpanded] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (variant === 'wide') setExpanded(false);
  }, [variant]);

  // A story is open: give the sheet room — the scrubber row only.
  const collapsed = variant !== 'wide' && !!x.selected;
  const { playing } = x.state;

  return (
    <section id="timeline" className="tl" aria-label={t.timeline.aria} tabIndex={-1}>
      <div
        ref={setDock}
        className={`tl-dock tl-dock--${variant} ui-glass${collapsed ? ' is-collapsed' : ''}${expanded ? ' is-expanded' : ''}`}
      >
        {playing && x.selected && (
          // Re-keyed per event so the CSS animation restarts with the store's
          // dwell timer; under reduced motion it renders as a static line.
          <span
            key={x.selected.id}
            className="tl-dwell"
            style={{ animationDuration: `${PLAY_DWELL_MS}ms` }}
            aria-hidden="true"
          />
        )}
        <PlayButton />
        {variant === 'wide' ? (
          <>
            <Rail />
            <Narrowed />
          </>
        ) : (
          <>
            {!collapsed && <EraPicker />}
            <Scrubber />
            <IconButton
              ref={toggleRef}
              className="tl-expand"
              icon={expanded ? 'chevron-down' : 'chevron-up'}
              label={expanded ? t.timeline.collapse : t.timeline.expand}
              aria-expanded={expanded}
              aria-controls={expanded ? 'tl-sheet' : undefined}
              onClick={() => setExpanded((v) => !v)}
            />
          </>
        )}
      </div>
      {variant !== 'wide' && (
        <TimelineSheet
          open={expanded}
          onClose={() => setExpanded(false)}
          toggleRef={toggleRef}
          showEras={collapsed || variant === 'short'}
        />
      )}
    </section>
  );
}

function PlayButton() {
  const x = useExplorer();
  const { t } = useI18n();
  const { playing } = x.state;
  const nothing = !playing && x.playlist.length === 0;
  return (
    <IconButton
      className="tl-play"
      icon={playing ? 'pause' : 'play'}
      iconSize={16}
      // The name stays "Play"; aria-pressed says whether it's running.
      label={t.timeline.play}
      title={playing ? t.timeline.pause : t.timeline.playTitle}
      aria-pressed={playing}
      aria-disabled={nothing || undefined}
      onClick={() => {
        if (!nothing) x.togglePlay();
      }}
    />
  );
}

/** What a filter leaves, and the way back to every year — there only while
 *  something is narrowed. */
function Narrowed() {
  const x = useExplorer();
  const { t } = useI18n();
  const [r0, r1] = x.state.filters.yearRange;
  if (!x.filtersActive) return null;
  const allYears = r0 <= MIN_YEAR && r1 >= MAX_YEAR;
  return (
    <div className="tl-narrowed">
      <span className="tl-status t-num">{t.shownOf(x.filtered.length, x.events.length)}</span>
      {!allYears && (
        <Button
          variant="ghost"
          size="sm"
          className="tl-all"
          title={t.timeline.allErasTitle(MIN_YEAR, MAX_YEAR)}
          onClick={() => x.selectEra(null)}
        >
          {t.timeline.allEras}
        </Button>
      )}
    </div>
  );
}

/** --dock-h: how much of the viewport bottom the dock takes, gap included —
 *  the story sheet stacks on top of it. */
function useDockHeight(el: HTMLElement | null) {
  useEffect(() => {
    if (!el) return;
    const root = document.documentElement.style;
    const measure = () => {
      const px = Math.max(0, Math.round(window.innerHeight - el.getBoundingClientRect().top));
      root.setProperty('--dock-h', `${px}px`);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
      root.removeProperty('--dock-h');
    };
  }, [el]);
}
