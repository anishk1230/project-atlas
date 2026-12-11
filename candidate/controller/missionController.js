// /**
//  * PROJECT ATLAS — Candidate Mission Controller (INCOMPLETE STARTER)
//  *
//  * Your mission starts here — open `assessment/level-01/TASK.md` first.
//  * Implement `runMission(tools, context)` using the low-level tools documented
//  * in `docs/API_AND_ROBOT.md` (e.g., scanEnvironment, getObjectPose, solveIK,
//  * checkCollision, moveToPose, moveJoints, closeGripper, openGripper, inspectGripper).
//  *
//  * Rules:
//  *   - Keep your controller pure and deterministic (it runs in both browser and headless CLI,
//  *     and is executed against a canonical simulation engine during official evaluation).
//  *   - Do NOT rely on Node-only `fs` modules inside `runMission` if you want it to run in
//  *     both the browser dashboard and the headless CLI.
//  *   - Do NOT modify files inside `packages/` to bypass physical constraints or scoring.
//  *
//  * @param {ReturnType<import('../../packages/robot-tools/index.js').createRobotTools>} tools
//  * @param {{ scenarioId?: string, seed?: number }} [context]
//  */
// export async function runMission(tools, context = {}) {
//   const env = tools.scanEnvironment().data;
//   const state = tools.getRobotState().data;

//   // TODO (Level 1):
//   // 1. Inspect `env.objects`, `env.destination`, `env.platforms`, and `env.obstacles`.
//   // 2. Plan and execute a dynamic, collision-free pick-and-place movement sequence.
//   // 3. Verify grasp/release with `inspectGripper()` (retry on `GRIPPER_SLIP_FAULT`) and `getMissionStatus()`.

//   return {
//     controller: 'starter-incomplete',
//     notes: 'Mission controller is not yet implemented. Edit candidate/controller/missionController.js.',
//     scenarioId: env.scenarioId,
//     seed: context.seed ?? env.seed,
//     initialTcp: state.endEffectorPose.position,
//     missionStatus: tools.getMissionStatus().data,
//   };
// }

// export default runMission;
const ok = (r, label) => {
  if (!r.ok) throw new Error(`${label}: ${r.code} ${r.message}`);
  return r.data;
};

const HOP = 0.18; // vertical approach / lift / carry offset (was 0.18)

export async function runMission(tools, context = {}) {
  const env = ok(tools.scanEnvironment(), 'scan');
  const objectId = env.objects[0].id;

  const joints = () => ok(tools.getJointPositions(), 'joints');

  const ik = (pos, yaw, seed) => {
    const r = tools.solveIK({ position: pos, yaw }, { seedJoints: seed });
    return r.ok ? r.data.joints : null;
  };

  const poseFree = (q) => {
    const r = tools.checkCollision(q, { safetyMargin: 0.02 });
    return r.ok && !r.data.colliding;
  };

  const segmentFree = (a, b) => {
    const r = tools.checkCollision({ fromJoints: a, toJoints: b }, { safetyMargin: 0.02 });
    return r.ok && !r.data.colliding;
  };

  const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);

  // Find a collision-free chain of joint configs from the current pose to goalPos.
  function planTo(goalPos, yaw) {
    const start = joints();
    const startPos = ok(tools.getEndEffectorPose(), 'ee').position;
    const goalQ = ik(goalPos, yaw, start);
    if (!goalQ) throw new Error('goal unreachable');

    const nodes = [
      { pos: startPos, q: start },
      { pos: goalPos, q: goalQ },
    ];
    for (const z of [0.3, 0.45, 0.6, 0.8]) {
      for (const r of [0.3, 0.45, 0.6]) {
        for (let deg = -80; deg <= 80; deg += 20) {
          const a = (deg * Math.PI) / 180;
          const pos = [r * Math.cos(a), r * Math.sin(a), z];
          const q = ik(pos, yaw, start);
          if (q && poseFree(q)) nodes.push({ pos, q });
        }
      }
    }

    // Dijkstra: shortest chain using only collision-free edges.
    const n = nodes.length;
    const cost = Array(n).fill(Infinity);
    const prev = Array(n).fill(-1);
    const done = Array(n).fill(false);
    cost[0] = 0;
    for (let iter = 0; iter < n; iter++) {
      let u = -1;
      for (let i = 0; i < n; i++) if (!done[i] && (u < 0 || cost[i] < cost[u])) u = i;
      if (u < 0 || cost[u] === Infinity) break;
      done[u] = true;
      if (u === 1) break;
      for (let v = 0; v < n; v++) {
        if (done[v]) continue;
        const d = dist(nodes[u].pos, nodes[v].pos);
        if (d > 0.5) continue;
        if (cost[u] + d >= cost[v]) continue;
        if (segmentFree(nodes[u].q, nodes[v].q)) {
          cost[v] = cost[u] + d;
          prev[v] = u;
        }
      }
    }
    if (prev[1] < 0) throw new Error('no collision-free route found');
    const path = [];
    for (let v = 1; v >= 0; v = prev[v]) path.unshift(nodes[v].q);
    return path.slice(1);
  }

  function travel(goalPos, yaw) {
    for (const q of planTo(goalPos, yaw)) ok(tools.moveJoints(q, { speedScale: 1.0 }), 'moveJoints');
  }

  const line = (pos, yaw) =>
    ok(tools.moveToPose({ position: pos, yaw }, { mode: 'linear', speedScale: 1.0 }), 'linear');

  // ---------- PICK (with retry) ----------
  let held = false;
  for (let attempt = 0; attempt < 3 && !held; attempt++) {
    const obj = ok(tools.getObjectPose(objectId), 'objectPose'); // re-read each attempt
    const [ox, oy, oz] = obj.position;
    const yaw = obj.yaw ?? 0;
    travel([ox, oy, oz + HOP], yaw);
    line([ox, oy, oz], yaw);

    const c = tools.closeGripper();
    const g = ok(tools.inspectGripper(), 'inspect');
    held = c.ok && g.holdingObjectId === objectId;
    if (!held) {
      tools.openGripper();
      line([ox, oy, oz + HOP], yaw); // back up before retrying
    }
  }
  if (!held) throw new Error('could not grasp');

  // ---------- TRANSFER ----------
  const [dx, dy, dz] = env.destination.position; // dz = module CENTER height when resting
  const dyaw = 0;
  const placeZ = dz + 0.005; // module bottom ~5 mm above the platform
  const carryZ = placeZ + HOP;
  const here = ok(tools.getObjectPose(objectId), 'objectPose').position;
  line([here[0], here[1], here[2] + HOP], dyaw); // lift straight up
  travel([dx, dy, carryZ], dyaw);

  // ---------- PLACE ----------
  line([dx, dy, placeZ], dyaw);
  ok(tools.openGripper(), 'open');
  line([dx, dy, carryZ], dyaw); // retreat up

  return { controller: 'v3', missionStatus: tools.getMissionStatus().data };
}

export default runMission;