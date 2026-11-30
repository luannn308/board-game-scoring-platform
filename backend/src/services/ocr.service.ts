export const parseScorecardMockLogic = async () => {
  // Simulate AI Processing Delay
  await new Promise(resolve => setTimeout(resolve, 2000));

  // Return dummy data
  return {
    draft_scores: [
      { player_name: "Player 1", scores: { gold: 15, vp: 30 } },
      { player_name: "Player 2", scores: { gold: 10, vp: 40 } }
    ]
  };
};
