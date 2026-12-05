import { campaignPassed } from './campaign.js';

export function createBroadcast({ day, nextDay, dayNumber, results, patienceBefore, patienceAfter }) {
  const report = day.broadcast;
  const final = !nextDay;
  const passed = final && campaignPassed(results);
  const alternate = !results.at(-1)?.incidentFulfilled && report?.alternate;
  const story = alternate || report;
  const headline = story?.headline ?? (passed ? 'Factory clears final audit' : 'Factory fails final audit');
  const lead = story?.lead ?? (passed ? day.victory : day.defeat);
  const scenes = [
    { type: 'intro', duration: 2.25 },
    { type: 'anchor', duration: 6.2, headline, lead },
  ];

  if (report?.evidence) {
    scenes.push({ type: 'evidence', duration: 6.4, ...report.evidence, ...alternate?.evidence });
  }
  if (report?.press) {
    scenes.push({ type: 'handoff', duration: 1.35 });
    scenes.push({ type: 'press', duration: 6.4, ...report.press });
  }
  if (patienceBefore !== patienceAfter) {
    scenes.push({ type: 'patience', duration: 3.55, from: patienceBefore, to: patienceAfter });
  }
  if (nextDay?.executiveOrder) {
    scenes.push({ type: 'order', ...nextDay.executiveOrder, blacklist: nextDay.blacklist, day: dayNumber + 1 });
  } else {
    scenes.push({ type: 'audit', headline, lead, patience: patienceAfter });
  }

  return {
    dayNumber,
    ticker: [headline, report?.evidence && 'GNN investigation', nextDay?.executiveOrder?.title ?? 'Campaign audit complete'].filter(Boolean),
    scenes,
  };
}
