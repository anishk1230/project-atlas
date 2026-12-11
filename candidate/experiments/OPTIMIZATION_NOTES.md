# Level 2 Optimization Notes

Baseline (Level 1 controller, speedScale 0.7 / 0.5): avgTime 8.7381 s, avgJoint 11.218 rad, avgPath 2.1595 m, avgCmds 10.5, 12/12 pass.

## Experiment 1: raise speeds (kept)
- Hypothesis: moves were speed-limited; the engine allows speedScale up to 1.0.
- Change: travel 0.7 -> 1.0, linear moves 0.5 -> 1.0.
- Result: avgTime 8.7381 -> 6.3724 s (27.07% faster, validator figure); joint, path and command count essentially unchanged; 12/12 pass, 0 collisions.
- Trade-off: less time margin per move; swept collision checking still covers every path.

## Experiment 2: shorter vertical hops, 0.18 -> 0.12 m (rejected)
- Hypothesis: shorter linear lifts reduce time.
- Result: 10/12 pass. obstacle_inner_block failed outright (0 commands); obstacle_barrier got slower (5.68 -> 7.19 s).
- Decision: reverted to 0.18. Reliability outranks speed.

## Claims checked
- The 0.80 speedScale cap in the shift logs is unverified; 1.0 works.