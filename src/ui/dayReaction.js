// Fictional satirical reactions written for this game.
export const DAY_REACTIONS = {
  good: "Jensen, terrific man. Does good work. Beautiful chips, careful orders. That's what we like to see.",
  bad: "Jensen. What is he doing? We're giving away our big beautiful chips to China. You gotta check your orders more carefully.",
};

export const dayReaction = (state) => state.rep >= 50 && state.delivered > 0 && !(state.illegalShipments > 0) ? 'good' : 'bad';
