/* Sanguity · the shared lab pieces (#1268): a lab's ledger row's cells and the finding sentences, said and drawn one
   way wherever a lab's latest is shown: the Overview's Key labs, headline and featured trend, Labs' Latest and headline
   (#1297, #1298), a lab draw in the drawer (#1295) and a share link's page (#1314) call them, not copy them.
   Words from the records only: what's flagged against the reports' own ranges, never a judgement of it.
   Loaded by index.html after chartkit.js and before overview.js, and by share.html after units.js (#1314); plain
   script, all files share one global scope. */
"use strict";
/* "1 result", "3 results" */
const nResults = n => `${n} result${n === 1 ? "" : "s"}`;
/* a result with a range to be within: a low, a high, or a flag (a report's own H or L counts as one) */
const labHasRange = p => p[2] != null || p[3] != null || !!p[4];
/* a series' sparkline (chartkit.js ckSpark) in its colour: the labs' blue, a watch's or the scale's --measure */
const labSpark = (s, pts, {band = true} = {}) => ckSpark(pts, {band, color: s.watch ? "var(--measure)" : "var(--c-lab)"});

/* ---- a ledger row's cells for a lab's result `last` in its series s, against the result before it, prev (null for
   none): -> {pos, val, orig, spark, chg, sure}
   - pos: the result's place in its own range (chartkit.js ckPosStrip), in red when it's outside it;
   - val: the value as the report gave it ("<5" too), its unit beside it; orig: "Reported 5.2 mmol/L" where it was
     converted (#41), else null;
   - spark: the 6 months up to it (chartkit.js ckSpark), or up to upTo (a time) where given, as a visit summary would
     end at its visit; from (a time) where given, from it instead of 6 months before (a share link's page: every
     result in the link's dates, #1314); its room kept but nothing drawn under two results (#1103: a lone dot in a band says nothing
     about a trend);
   - chg: the change since prev as ↑ / ↓ or "no change", in the words Latest says it (lab-panel.js labChgWords, #1201),
     never from a value given as "<5" or ">90" (#718: "<5" then 6 was "↑ 1"): "change not worked out", as the lab
     panel says it (labSure), and sure false; null without prev. Never ▲ / ▼, a result's own flags (#623) */
function labLedgerCells(s, last, prev, {upTo = null, from = null} = {}) {
  const st = statusOf(last), end = upTo ?? last.ts, sure = !prev || labSure(prev) && labSure(last);
  const recent = s.pts.filter(p => p.ts >= (from ?? end - 182 * DAY) && p.ts <= end);
  return {
    pos: ckPosStrip(last, {out: !!st && st.cls !== "ok"}),
    val: el("span", {class: "val"}, last[5] || fmtNum(last[1]), el("small", {text: s.unit})),
    orig: ucOrig(s, last) ? el("span", {class: "orig", text: "Reported " + ucOrig(s, last)}) : null,
    spark: labSpark(s, recent.filter(p => Number.isFinite(p[1])).length < 2 ? [] : recent),
    chg: !prev ? null : sure ? labChgWords(prev, last) : "change not worked\u00a0out", sure,
  };
}

/* ---- a draw's finding (the Overview's headline, in the page header: #tabHead, #1270): how many of the results from
   the draw at time `draw` are outside their reference range, or that none is. A lab's result is the draw's when its
   latest is within two days of it. upTo (a time): each lab's latest up to it, for a period that ends before today's
   (Labs' headline, #1298: the latest draw in the period shown, said as it was then). year: the draw's date said with
   its year, for a period in a past year (#1298). -> the sentence, without its full stop; null with no draw or nothing
   from it.
   flags, where a draw's results are known (the drawer's lab day or result, drawer.js resultFinding, #1295: a draw of
   any day, not only the latest): each result's flag, "" for none; its ▲ and ▼ outside their range, a ◆ flagged on its
   report and said so (#819). of: what they're from, in words ("this panel"), for "the Apr 20 draw" (its year said
   where it isn't this year's: the drawer opens a draw of any year). ranged: with flags, whether each result had a
   range to be within (labHasRange), so results with none are said as such, as labFinding says them */
function drawFinding(draw, {flags = null, of = null, ranged = null, upTo = null, year = false} = {}) {
  if (flags) {
    const n = flags.length, out = flags.filter(flagOut).length, dia = flags.filter(flagSaysNeither).length;
    if (!n) return null;
    const bare = ranged ? ranged.filter(r => !r).length : 0, thisYear = zdate(draw).getFullYear() === zdate(Date.now()).getFullYear();
    const from = of || `the ${thisYear ? fmtD(draw).replace(/, \d{4}$/, "") : fmtD(draw)} draw`;
    if (bare === n && !dia) return `${nResults(n)} from ${from}, none with a reference range`;
    return (out ? `${out} of ${nResults(n)} from ${from} ${out === 1 ? "is" : "are"} outside ${out === 1 ? "its" : "their"} reference range`
      : `Nothing from ${from} is outside its reference range`) + (dia ? `; ${dia} ${dia === 1 ? "is" : "are"} flagged on ${dia === 1 ? "its" : "their"} report` : "")
      + (bare ? `; ${bare} of ${nResults(n)} came with no reference range` : "");
  }
  const lastOf = s => upTo == null ? s.pts.at(-1) : s.pts.findLast(p => p.ts <= upTo);
  const drawn = draw ? SERIES.filter(s => !s.watch && lastOf(s)?.ts >= draw - 2 * DAY) : [];
  if (!drawn.length) return null;
  const out = drawn.filter(s => lastOf(s)[4]).length, day = year ? fmtD(draw) : fmtD(draw).replace(/, \d{4}$/, "");
  return out ? `${out} of ${drawn.length} results from the ${day} draw ${out === 1 ? "is" : "are"} outside ${out === 1 ? "its" : "their"} reference range`
    : `Nothing from the ${day} draw is outside its reference range`;
}

/* ---- how many of n labs are flagged in what a view shows (Labs' views' hints, #1298): out of them outside their
   reference range (▲ ▼), odd flagged by their report alone (◆, a flag that says neither way, counted with them and said
   so). when(k): where, for k labs ("at its latest result" for one, or none of them, "at their latest results" for more).
   "3 of 12 labs are outside their reference range at their latest results", "None of the 12 labs is outside its
   reference range at its latest result". -> the sentence, without its full stop; null for no labs */
function labsOutWords(n, out, odd, when) {
  if (!n) return null;
  const k = out + odd, its = k === 1 ? "its" : "their";
  if (!k) return `${n === 1 ? "The one lab isn't" : `None of the ${n.toLocaleString("en-US")} labs is`} outside its reference range ${when(0)}`;
  return `${n === 1 ? "The one lab is" : `${k.toLocaleString("en-US")} of ${n.toLocaleString("en-US")} labs ${k === 1 ? "is" : "are"}`} outside ${its} reference range${odd ? ` or flagged by ${its} report` : ""} ${when(k)}`;
}

/* ---- a lab's finding over its results pts (the Overview's featured trend, #ovFeatured): its latest outside its range;
   else since when it's been in it, after how many outside it in pts; else in it throughout. "Within" only for results
   that have a range to be within (labHasRange), so results with none are said as such. -> the sentence, without its
   full stop */
function labFinding(s, pts) {
  const flagged = pts.filter(p => p[4]), last = s.pts.at(-1), lastOut = flagged.at(-1), back = lastOut && pts.find(p => p.ts > lastOut.ts);
  const after = pts.filter(p => !lastOut || p.ts > lastOut.ts), bare = after.filter(p => !labHasRange(p)).length, name = nice(s.name);
  return last[4] ? `${name} is ${FLAG_OF(last[4]).word} at ${last[5] || fmtNum(last[1])} ${s.unit}, as of ${fmtD(last.ts)}`
    : !pts.some(labHasRange) ? `${name}: ${nResults(pts.length)} in this period, none with a reference range`
    : bare ? `${name}: ${bare} of the ${nResults(after.length)} ${lastOut ? "since its last one outside its reference range" : "in this period"} came with no reference range`
    : back ? `${name} has been within its reference range since ${zdate(back.ts).toLocaleDateString(undefined, {month: "long", year: "numeric"})}, after ${flagged.length} result${flagged.length === 1 ? "" : "s"} outside it in this period`
    : `${name} stayed within its reference range over this period`;
}
