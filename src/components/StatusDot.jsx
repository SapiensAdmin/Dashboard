// Indian MF NAVs for trading day D are published the evening of D (~9-11pm IST)
// and our workflow picks them up at 5am IST on D+1. So the freshest NAV we can
// ever hold during the day is the previous trading day's — comparing against
// "today" would render Stale permanently.

const GRACE_WEEKDAYS = 2; // tolerate market holidays before crying stale

const iso = (dt) => dt.toISOString().slice(0, 10);

function parseISO(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function isWeekend(dt) {
  const day = dt.getUTCDay();
  return day === 0 || day === 6;
}

function prevWeekday(dt) {
  const d = new Date(dt);
  do {
    d.setUTCDate(d.getUTCDate() - 1);
  } while (isWeekend(d));
  return d;
}

function istParts() {
  const now = new Date();
  const date = now.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const hour = Number(
    now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata', hour: '2-digit', hour12: false })
  );
  return { date, hour };
}

// The most recent date we could plausibly have a NAV for, right now.
function expectedLatestNavDate() {
  const { date, hour } = istParts();
  let expected = parseISO(date);
  // Today's NAV only lands late evening; before that, yesterday is the best we can do.
  if (hour < 23 || isWeekend(expected)) expected = prevWeekday(expected);
  return expected;
}

function weekdaysBetween(fromISO, toISO) {
  let d = parseISO(fromISO);
  const end = parseISO(toISO);
  let n = 0;
  while (d < end) {
    d.setUTCDate(d.getUTCDate() + 1);
    if (!isWeekend(d)) n += 1;
  }
  return n;
}

export default function StatusDot({ lastUpdated }) {
  if (!lastUpdated) return null;

  const expected = expectedLatestNavDate();
  let floor = expected;
  for (let i = 0; i < GRACE_WEEKDAYS; i += 1) floor = prevWeekday(floor);

  const isLive = lastUpdated >= iso(floor);
  const behind = isLive ? 0 : weekdaysBetween(lastUpdated, iso(expected));

  return (
    <div
      className="flex items-center gap-1.5"
      title={
        isLive
          ? 'Current. Indian mutual fund NAVs publish one business day in arrears.'
          : `No NAV update for ${behind} business day${behind === 1 ? '' : 's'}.`
      }
    >
      {isLive ? (
        <>
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-live opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-live" />
          </span>
          <span className="font-mono text-[13px] text-live">Live</span>
        </>
      ) : (
        <>
          <span className="inline-flex rounded-full h-2.5 w-2.5 bg-stale" />
          <span className="font-mono text-[13px] text-stale">
            Stale · {behind}d
          </span>
        </>
      )}
    </div>
  );
}
