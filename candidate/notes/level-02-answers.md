# Level 2 Answers

1. **Black Box Design:**
I used handover.json for the curated facts, split into "verified" and "outdated_or_false", each with citations to shift records or source files. store.js keeps the starter's four functions (saveEntry, listEntries, queryEntries, exportHandover) and saves new notes to entries.json so they persist across restarts. I chose JSON because both people and AI tools can read it easily and it is simple to query.

2. **Contradictions Caught:**
First, the 0.80 speedScale cap (REC-02, REC-05) was unverified. The engine only rejects values outside [0.05, 1.0] (I found SPEED_LIMIT_EXCEEDED in packages/simulation-engine/index.js) and my benchmarks ran at 1.0. Second, the "rewrite the IK solver" claim (REC-05) was a misdiagnosis. The raw trace REC-06 shows IK was accurate (dXY 9.4 mm) and the real fault was a gripper slip fixed by retrying.

3. **Optimization Hypothesis & Result:**
The bottleneck was move time at conservative speeds (0.7 joint, 0.5 linear). I raised both to 1.0. Average time went from 8.7381 s to 6.3724 s (27.07% faster) with joint movement, path length and command count essentially unchanged, 12/12 passing and 0 collisions. I also tried shortening the vertical hops from 0.18 m to 0.12 m, but that failed obstacle_inner_block (10/12 pass), so I reverted it.

4. **Trade-Offs & Continuity:**
The trade-off is less time margin per move. Swept collision checking and my 0.02 m planning margin are unchanged, so clearance was not reduced. [EDIT] For continuity I opened a fresh AI chat, gave it only the output of "node candidate/black-box/store.js export", and asked about the barrier height, the speed cap and the slip fault. Result: (write what it answered correctly or got wrong).
