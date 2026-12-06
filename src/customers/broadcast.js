import { DAY_REACTIONS } from '../ui/dayReaction.js';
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
  if (!directToPress) scenes.push({ type: 'intro', duration: .75 });
  scenes.push({ type: 'anchor', duration: 1.8, headline, lead });

  if (report?.evidence) {
    scenes.push({ type: 'evidence', duration: 2.0, ...report.evidence, ...alternate?.evidence });
  }
  if (report?.press) {
    if (!directToPress) scenes.push({ type: 'handoff', duration: .4 });
    const last = results.at(-1);
    const reaction = day.tutorial || last?.illegalShipments > 0 || last?.stars === 0 ? 'bad' : 'good';
    const duration = reaction === 'good' ? 4.352 : 6.272;
    scenes.push({ type: 'press', ...report.press, duration,
      audio: `voice/day-${reaction}.mp3`, cues: [[0, duration, DAY_REACTIONS[reaction]]] });
  }
  if (patienceBefore !== patienceAfter) {
    scenes.push({ type: 'patience', duration: .8, from: patienceBefore, to: patienceAfter });
  }
  if (nextDay?.executiveOrder && !day.tutorial) {
    scenes.push({ type: 'order', ...nextDay.executiveOrder, blacklist: nextDay.blacklist, day: dayNumber + 1 });
  } else if (!nextDay) {
    scenes.push({ type: 'audit', headline, lead, patience: patienceAfter });
  }

  return {
    dayNumber,
    ticker: [headline, report?.evidence && 'GNN investigation', nextDay?.executiveOrder?.title ?? 'Campaign audit complete'].filter(Boolean),
    scenes,
  };
}
