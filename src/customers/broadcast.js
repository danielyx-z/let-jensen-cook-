import { campaignPassed } from './campaign.js';

export function createBroadcast({ day, nextDay, dayNumber, results, patienceBefore, patienceAfter }) {
  const report = day.broadcast;
  const final = !nextDay;
  const passed = final && campaignPassed(results);
  const alternate = !results.at(-1)?.incidentFulfilled && report?.alternate;
  const story = alternate || report;
  const headline = story?.headline ?? (passed ? 'Factory clears final audit' : 'Factory fails final audit');
  const lead = story?.lead ?? (passed ? day.victory : day.defeat);
  const directToPress = report?.directToPress;
  const scenes = [];
  if (!directToPress) scenes.push({ type: 'intro', duration: 1.4 });
  scenes.push({ type: 'anchor', duration: 4, headline, lead });

  if (report?.evidence) {
    scenes.push({ type: 'evidence', duration: 4.15, ...report.evidence, ...alternate?.evidence });
  }
  if (report?.press) {
    if (!directToPress) scenes.push({ type: 'handoff', duration: 0.8 });
    scenes.push({ type: 'press', duration: 4.7, ...report.press });
  }
  if (patienceBefore !== patienceAfter) {
    scenes.push({ type: 'patience', duration: 1.2, from: patienceBefore, to: patienceAfter });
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
