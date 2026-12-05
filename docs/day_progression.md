# Day progression

The three-day campaign moves from untimed manufacturing practice to employer screening and then final-recipient verification. See the [campaign specification](campaign-spec.md) for the gameplay, arrivals, and story events on each day.

Each day's maximum revenue is the sum of the selling price of every GPU requested by buyers who meet that day's rules. Each eligible card counts as soon as it ships, including cards shipped toward a multi-card order. Tips and restricted sales still affect total cash. They contribute no revenue toward the rating.

The default goals are 65%, 80%, and 95% of maximum revenue, rounded up to whole dollars. A campaign day can override these with an ascending `starPercentages` array, expressed as whole percentage points. One star unlocks the next day. A zero-star shift can be retried with the original cash, factory, and Trump Patience. At zero Trump Patience, the campaign ends immediately.

The shift report counts manual approvals and denials as decisions. The first day preapproves all buyers.
