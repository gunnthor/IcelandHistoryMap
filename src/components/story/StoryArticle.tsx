import { ReactNode, useContext } from 'react';
import { ConflictEvent, UncertaintyFlag } from '../../types';
import { useExplorer } from '../../state/explorer';
import { LIMITS_EVENT_ID } from '../../data/fishingLimits';
import { LimitsStepper } from '../map/Limits';
import { PEOPLE, cleanPersonName, followableAt } from '../../state/people';
import { useI18n } from '../../i18n';
import { Button, Pips } from '../ui';
import { FLAG_ICONS, Icon, TypeSeal } from '../icons/Icon';
import { SectionId, SheetContext, useStory } from './context';
import { Locator } from './Locator';
import {
  correctionUrl,
  eventUrl,
  headlineCaveat,
  hostname,
  noteBody,
  rangeEnd,
  seeAlso,
  shortDate,
  splitFlags,
  splitParen,
  splitSources,
  yearRange,
} from './format';

// ── The article: one column, read top to bottom ──
// The brief is masthead + lede. The full story adds sections named for the
// questions people ask, each folding away on its own; a folded heading still
// hints at what's inside. Hierarchy comes from type, space and hairlines, never from
// tinted boxes. Every word below the headings is the data's own.

/** "Name (detail)" with the detail set lighter. */
function Paren({ text }: { text: string }) {
  const [main, detail] = splitParen(text);
  return (
    <>
      {main}
      {detail && <span className="story-paren"> ({detail})</span>}
    </>
  );
}

/** One question, folded or not. `hint` is a taste of what's inside, shown
 *  while it's folded — always the data's own words or a count. */
function Section({
  id,
  title,
  hint,
  className,
  children,
}: {
  id: SectionId;
  title: string;
  hint?: string;
  className?: string;
  children: ReactNode;
}) {
  const { openSections, toggleSection } = useStory();
  const open = openSections.has(id);
  const key = `story-${id}`;
  return (
    <section id={key} className={`story-section${className ? ` ${className}` : ''}`} data-open={open || undefined}>
      <h3 className="story-fold">
        <button
          type="button"
          id={`${key}-h`}
          className="story-fold__btn"
          aria-expanded={open}
          aria-controls={`${key}-body`}
          onClick={() => toggleSection(id)}
        >
          <span className="story-fold__text">
            <span className="story-fold__title">{title}</span>
            {hint && !open && <span className="story-fold__hint">{hint}</span>}
          </span>
          <Icon name="chevron-down" size={20} className="story-fold__chev" />
        </button>
      </h3>
      <div id={`${key}-body`} className="story-fold__body" role="region" aria-labelledby={`${key}-h`} hidden={!open}>
        {children}
      </div>
    </section>
  );
}

/** A jump to another event: seal, name, short date. Hovering lights the
 *  marker on the map. */
export function JumpButton({ to, className }: { to: ConflictEvent; className?: string }) {
  const x = useExplorer();
  return (
    <button
      type="button"
      className={`story-jump${className ? ` ${className}` : ''}`}
      onClick={() => x.select(to.id, 'story')}
      onPointerEnter={() => x.setHovered(to.id)}
      onPointerLeave={() => x.setHovered(null)}
      onFocus={() => x.setHovered(to.id)}
      onBlur={() => x.setHovered(null)}
    >
      <TypeSeal type={to.type} confidence={to.confidence} size={24} />
      <span className="story-jump__text">
        <span className="story-jump__name">{to.name}</span>
        <span className="story-jump__date t-num">{shortDate(to)}</span>
      </span>
      <Icon name="arrow-right" size={18} className="story-jump__arrow" />
    </button>
  );
}

function Masthead({ e }: { e: ConflictEvent }) {
  const { t, lang } = useI18n();
  const ctl = useStory();
  const sheet = useContext(SheetContext);
  const depth = sheet?.depth ?? ctl.depth;
  const flags = e.uncertaintyFlags ?? [];
  const range = yearRange(e);
  const caveat = headlineCaveat(e);
  const alt = e.icelandicName && e.icelandicName !== e.name ? e.icelandicName : null;
  const conf = t.confidence[e.confidence];
  return (
    <header className="masthead">
      <div className="masthead__head">
        <div className="masthead__names">
          <h2 id={ctl.titleId} ref={ctl.headingRef} tabIndex={-1} className="masthead__title t-title">
            {e.name}
          </h2>
          {alt && (
            <p className="masthead__alt t-subtitle" lang={lang === 'en' ? 'is' : 'en'}>
              {alt}
            </p>
          )}
        </div>
        {/* The dateline carries the date in words; the big year is the anchor. */}
        <p className="masthead__year" aria-hidden="true">
          <span className="t-year">{range ? range[0] : e.year}</span>
          {range && <span className="masthead__year-to">–{rangeEnd(range)}</span>}
        </p>
      </div>
      <div className="masthead__where">
        {depth === 'full' && <Locator event={e} />}
        <p className="masthead__dateline">
          <span className="masthead__date">{e.dateText ?? e.year}</span>
          <span className="masthead__dot" aria-hidden="true">
            {' · '}
          </span>
          <span>{e.locationName}</span>
          {flags.includes('location_uncertain') && (
            <span className="masthead__approx">
              <Icon name="pin" size={14} />
              {t.story.locationApprox}
            </span>
          )}
        </p>
      </div>
      <button
        type="button"
        className="masthead__certainty"
        onClick={() => {
          if (!sheet) return ctl.jumpToTrust();
          sheet.expand(false);
          requestAnimationFrame(() => requestAnimationFrame(ctl.jumpToTrust));
        }}
        aria-label={`${t.story.confidenceAria(conf.label)}${caveat ? `. ${t.flags[caveat].label}` : ''}. ${t.story.howSure}`}
      >
        <Pips confidence={e.confidence} />
        <span className="masthead__conf">{conf.label}</span>
        {caveat && (
          <>
            <span className="masthead__dot" aria-hidden="true">
              ·
            </span>
            <span>{t.flags[caveat].label}</span>
          </>
        )}
        <Icon name="chevron-down" size={16} className="masthead__jump" />
      </button>
    </header>
  );
}

function Lede({ e }: { e: ConflictEvent }) {
  const { t } = useI18n();
  const x = useExplorer();
  const ctl = useStory();
  const sheet = useContext(SheetContext);
  const depth = sheet?.depth ?? ctl.depth;
  const legendary = e.uncertaintyFlags?.includes('legendary');
  return (
    <div className="lede">
      {legendary && (
        <p className="lede__caveat">
          <Icon name={FLAG_ICONS.legendary} size={18} />
          <span>
            <strong>{t.flags.legendary.label}</strong>
            <span className="lede__caveat-desc"> — {t.flags.legendary.description}</span>
          </span>
        </p>
      )}
      {/* First, so the brief shows it whole beside the map it drives. */}
      {e.id === LIMITS_EVENT_ID && <LimitsStepper note={depth === 'full'} />}
      <p className="lede__text" key={ctl.eli12 ? 'eli12' : 'full'}>
        {ctl.eli12 ? e.eli12 : e.summary}
      </p>
      <Button
        variant="ghost"
        size="sm"
        icon={ctl.eli12 ? 'arrow-left' : 'help'}
        className="lede__eli12"
        onClick={() => ctl.setEli12(!ctl.eli12)}
      >
        {ctl.eli12 ? t.story.eli12Back : t.story.eli12}
      </Button>
      {e.id === 'dyrafjordur-royalist-1899' && (
        <Button
          variant="secondary"
          size="sm"
          iconEnd="arrow-right"
          className="lede__limits"
          onClick={() => x.select(LIMITS_EVENT_ID, 'story')}
        >
          {t.map.limits.seeGrowth}
        </Button>
      )}
      {sheet && (
        <Button variant="primary" iconEnd="chevron-up" className="story-peek-more" onClick={() => sheet.expand()}>
          {t.story.readFull}
        </Button>
      )}
    </div>
  );
}

function Happened({ e }: { e: ConflictEvent }) {
  const { t } = useI18n();
  if (!e.humanDrama && !e.winner && !e.casualtyEstimate) return null;
  return (
    <Section id="happened" title={t.story.whatHappened} className="prose prose--human">
      {e.humanDrama && <p>{e.humanDrama}</p>}
      {(e.winner || e.casualtyEstimate) && (
        <dl className="ledger">
          {e.winner && (
            <div className="ledger__row">
              <dt>{t.story.outcome}</dt>
              <dd>{e.winner}</dd>
            </div>
          )}
          {e.casualtyEstimate && (
            <div className="ledger__row">
              <dt>{t.story.humanCost}</dt>
              <dd>{e.casualtyEstimate}</dd>
            </div>
          )}
        </dl>
      )}
    </Section>
  );
}

function Who({ e }: { e: ConflictEvent }) {
  const { t } = useI18n();
  const x = useExplorer();
  const following = x.route?.person?.key;
  const f = e.factions;
  if (!f.length && !e.keyPeople.length) return null;
  const hint = (e.keyPeople.length ? e.keyPeople.map(cleanPersonName) : f.map((s) => splitParen(s)[0])).join(', ');
  return (
    <Section id="who" title={t.story.whoInvolved} hint={hint}>
      <dl className="ledger">
        {f.length > 0 && (
          <div className="ledger__row">
            <dt>{f.length === 1 ? t.story.struggle : t.story.sides}</dt>
            <dd>
              {f.length === 2 ? (
                <>
                  <span className="ledger__side">
                    <Paren text={f[0]} />
                  </span>
                  <span className="ledger__vs">{t.story.vs}</span>
                  <span className="ledger__side">
                    <Paren text={f[1]} />
                  </span>
                </>
              ) : f.length === 1 ? (
                f[0]
              ) : (
                <ul>
                  {f.map((s) => (
                    <li key={s} className="ledger__side">
                      <Paren text={s} />
                    </li>
                  ))}
                </ul>
              )}
            </dd>
          </div>
        )}
        {e.keyPeople.length > 0 && (
          <div className="ledger__row">
            <dt>{t.story.keyPeople}</dt>
            <dd>
              <ul className="people">
                {e.keyPeople.map((name, i) => {
                  const person = followableAt(e.id, i);
                  const n = person ? PEOPLE.get(person.key)?.eventIds.length ?? 0 : 0;
                  return (
                    <li key={`${i}-${name}`} className="people__row">
                      <span className="people__name">
                        <Paren text={name} />
                      </span>
                      {person && (
                        <Button
                          variant="secondary"
                          size="sm"
                          icon="route"
                          className="people__follow"
                          aria-label={t.tours.followAria(cleanPersonName(name), n)}
                          aria-pressed={following === person.key}
                          onClick={() => x.followPerson(person.key)}
                        >
                          {t.tours.follow}
                          <span className="people__count t-num" aria-hidden="true">
                            ({n})
                          </span>
                        </Button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </dd>
          </div>
        )}
      </dl>
    </Section>
  );
}

function Reasons({ e }: { e: ConflictEvent }) {
  const { t } = useI18n();
  return (
    <>
      <Section id="why" title={t.story.whyHappened} className="prose">
        <p>{e.whyItHappened}</p>
      </Section>
      <Section id="matters" title={t.story.whyMatters} className="prose">
        <p>{e.whyItMatters}</p>
      </Section>
    </>
  );
}

function Modern({ e }: { e: ConflictEvent }) {
  const { t } = useI18n();
  if (!e.modernTranslation) return null;
  return (
    <Section id="modern" title={t.story.modernTitle} hint={t.story.modernNote} className="prose analogy">
      <p className="analogy__note">{t.story.modernNote}</p>
      <p>{e.modernTranslation}</p>
    </Section>
  );
}

function Chain({ e }: { e: ConflictEvent }) {
  const { t } = useI18n();
  const x = useExplorer();
  const before = e.before;
  const after = e.after;
  const beforeTo = before?.eventId ? x.byId.get(before.eventId) : undefined;
  const afterTo = after?.eventId ? x.byId.get(after.eventId) : undefined;
  if (!before && !after) return null;
  const hint = [beforeTo?.name, afterTo?.name].filter(Boolean).join(' · ');
  return (
        <Section id="chain" title={t.story.chain} hint={hint || undefined}>
          <ol className="chain">
            {before && (
              <li className="chain__node">
                <p className="chain__label">{t.story.before}</p>
                <p className="chain__text">{before.text}</p>
                {beforeTo && <JumpButton to={beforeTo} />}
              </li>
            )}
            <li className="chain__node chain__node--this" aria-current="true">
              <p className="chain__label">{t.story.thisEvent}</p>
              <p className="chain__this">
                {e.name}
                <span className="chain__this-date"> · {e.dateText ?? e.year}</span>
              </p>
            </li>
            {after && (
              <li className="chain__node">
                <p className="chain__label">{t.story.after}</p>
                <p className="chain__text">{after.text}</p>
                {afterTo && <JumpButton to={afterTo} />}
              </li>
            )}
          </ol>
        </Section>
  );
}

/** Never folded: this is the way on to the next story. */
function Related({ e }: { e: ConflictEvent }) {
  const { t } = useI18n();
  const x = useExplorer();
  const also = seeAlso(e, x.byId);
  if (!also.length) return null;
  return (
        <section className="story-related" aria-labelledby="story-also">
          <h3 id="story-also" className="story-h3">
            {t.story.seeAlso}
          </h3>
          <ul className="also">
            {also.map((r) => (
              <li key={r.id}>
                <JumpButton to={r} />
              </li>
            ))}
          </ul>
        </section>
  );
}

function FlagList({ flags, tone }: { flags: UncertaintyFlag[]; tone: 'established' | 'open' }) {
  const { t } = useI18n();
  return (
    <ul className={`flags flags--${tone}`}>
      {flags.map((f) => (
        <li key={f} className="flags__row">
          <Icon name={FLAG_ICONS[f]} size={20} className="flags__icon" />
          <p>
            <strong>{t.flags[f].label}</strong>
            <span className="flags__desc">{t.flags[f].description}</span>
          </p>
        </li>
      ))}
    </ul>
  );
}

function Trust({ e }: { e: ConflictEvent }) {
  const { t } = useI18n();
  const { established, open } = splitFlags(e);
  const conf = t.confidence[e.confidence];
  return (
    <Section id="trust" title={t.story.howSure} hint={conf.label} className="trust">
      <p className="trust__rating">
        <Pips confidence={e.confidence} className="trust__pips" />
        <span>
          <strong>{conf.label}</strong>
          <span className="trust__desc"> — {conf.description}</span>
        </span>
      </p>
      {e.confidenceNote && <p className="trust__note">{noteBody(e.confidenceNote)}</p>}
      {established.length > 0 && (
        <div className="trust__group">
          <h4 className="trust__h4">{t.story.established}</h4>
          <FlagList flags={established} tone="established" />
        </div>
      )}
      {open.length > 0 && (
        <div className="trust__group">
          <h4 className="trust__h4">{t.story.openQuestions}</h4>
          <FlagList flags={open} tone="open" />
        </div>
      )}
    </Section>
  );
}

function Sources({ e }: { e: ConflictEvent }) {
  const { t } = useI18n();
  const { cited, notes } = splitSources(e.sources);
  if (!cited.length && !notes.length) return null;
  return (
        <Section id="sources" title={t.story.sources} hint={cited.length ? t.story.sourceCount(cited.length) : undefined}>
          {cited.length > 0 && (
            <ol className="sources">
              {cited.map((s, i) => (
                <li key={s.url + i}>
                  <a className="sources__link" href={s.url} target="_blank" rel="noopener noreferrer">
                    <span className="sources__n t-num" aria-hidden="true">
                      {i + 1}
                    </span>
                    <span className="sources__body">
                      <span className="sources__title">{s.title}</span>
                      <span className="sources__host">{hostname(s.url)}</span>
                    </span>
                    <Icon name="external" size={16} className="sources__ext" />
                    <span className="visually-hidden"> {t.opensNewTab}</span>
                  </a>
                </li>
              ))}
            </ol>
          )}
          {notes.length > 0 && (
            <div className="notes">
              <h4 className="trust__h4">{t.story.notes}</h4>
              <ul>
                {notes.map((n, i) => (
                  <li key={i}>{n.title}</li>
                ))}
              </ul>
            </div>
          )}
        </Section>
  );
}

function Colophon({ e }: { e: ConflictEvent }) {
  const { t } = useI18n();
  const issue = correctionUrl(t.story.issueTitle(e.name, e.id), t.story.issueBody(eventUrl(e.id)));
  return (
      <p className="colophon">
        {t.story.spotError}{' '}
        <a href={issue} target="_blank" rel="noopener noreferrer">
          {t.story.suggestCorrection}
          <Icon name="external" size={14} />
          <span className="visually-hidden"> {t.opensNewTab}</span>
        </a>
      </p>
  );
}

/** "One of 53 stories…  See the whole map" — only on arrival by shared link. */
export function DeepLinkLine() {
  const x = useExplorer();
  const { t } = useI18n();
  if (!x.state.cameFromLink) return null;
  return (
    <p className="story-deeplink">
      <span>{t.chrome.welcome.linkedIntro(x.events.length)}</span>{' '}
      <button
        type="button"
        className="story-textlink"
        onClick={() => {
          x.close();
          x.requestFit();
        }}
      >
        {t.chrome.welcome.seeWholeMap}
      </button>
    </p>
  );
}

export function StoryArticle() {
  const { event: e, depth: folioDepth } = useStory();
  const depth = useContext(SheetContext)?.depth ?? folioDepth;
  return (
    <article className="story-article" key={e.id}>
      <Masthead e={e} />
      <Lede e={e} />
      {depth === 'full' && (
        <div className="story-body">
          <Happened e={e} />
          <Who e={e} />
          <Reasons e={e} />
          <Chain e={e} />
          <Modern e={e} />
          <Trust e={e} />
          <Sources e={e} />
          <Related e={e} />
          <Colophon e={e} />
        </div>
      )}
    </article>
  );
}
