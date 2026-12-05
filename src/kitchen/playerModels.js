// Chunky low-poly cooks with cartoon proportions. Each faces +z in local space, feet at y = 0.
// Returns { group, parts } — parts are animated by player.js:
//   legL, legR, armL, armR (pivot groups), body (torso group), head (head group)
import * as THREE from 'three';
import { box, cyl, ball, at } from '../core/gfx.js';

const SKIN_A = 0xf0c09a, SKIN_B = 0xb97a52;

function pivot(x, y, z, ...children) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  for (const c of children) g.add(c);
  return g;
}

/** Legs + shoes (pivot at the hip) and arms + hands (pivot at the shoulder). */
function limbs(g, { pants, shoe, shoeTrim, sleeve, cuff, skin, sleeveFinish }) {
  const leg = (x) => pivot(x, 0.46, 0,
    at(box(0.19, 0.36, 0.21, pants), 0, -0.2, 0),
    at(box(0.22, 0.12, 0.3, shoe), 0, -0.4, 0.04),
    at(box(0.23, 0.035, 0.31, shoeTrim), 0, -0.455, 0.04),
  );
  const arm = (x) => pivot(x, 0.98, 0,
    at(box(0.17, 0.4, 0.2, sleeve, sleeveFinish), 0, -0.18, 0),
    at(box(0.18, 0.06, 0.21, cuff, sleeveFinish), 0, -0.39, 0),
    at(ball(0.095, skin, undefined, 0), 0, -0.47, 0.01),
  );
  const legL = leg(-0.12), legR = leg(0.12), armL = arm(-0.39), armR = arm(0.39);
  g.add(legL, legR, armL, armR);
  return { legL, legR, armL, armR };
}

function eye(x, y, z, size = 0.075) {
  const e = new THREE.Group();
  e.position.set(x, y, z);
  e.add(at(box(size, size * 1.25, 0.02, 0x15121c), 0, 0, 0));
  e.add(at(box(size * 0.4, size * 0.4, 0.022, 0xffffff), size * 0.18, size * 0.25, 0.002));
  return e;
}

/** Jensen: swept silver hair, rectangular glasses, and a black moto jacket. */
export function buildChef() {
  const g = new THREE.Group();
  const leather = { rough: 0.38, metal: 0.08 };
  const hardware = { rough: 0.32, metal: 0.55 };
  const black = 0x17191e;
  const silver = 0xaeb8c4;
  const parts = limbs(g, {
    pants: 0x282b32, shoe: 0x121316, shoeTrim: 0x373a42,
    sleeve: black, cuff: 0x242730, skin: SKIN_A, sleeveFinish: leather,
  });

  const body = pivot(0, 0.46, 0);
  const torso = cyl(0.38, 0.31, 0.57, 8, black, leather);
  torso.rotation.y = Math.PI / 8;
  torso.scale.z = 0.62;
  body.add(at(torso, 0, 0.3, 0));
  body.add(at(box(0.24, 0.28, 0.02, 0x444852), 0, 0.43, 0.214));
  body.add(at(cyl(0.13, 0.15, 0.1, 10, SKIN_A), 0, 0.59, 0));
  for (const side of [-1, 1]) {
    const lapel = box(0.12, 0.28, 0.045, 0x2b2e36, leather);
    lapel.rotation.z = side * 0.48;
    body.add(at(lapel, side * 0.14, 0.46, 0.237));
    const snap = cyl(0.024, 0.024, 0.012, 8, silver, hardware);
    snap.rotation.x = Math.PI / 2;
    body.add(at(snap, side * 0.17, 0.48, 0.266));
    const pocket = box(0.13, 0.015, 0.018, silver, hardware);
    pocket.rotation.z = side * 0.27;
    body.add(at(pocket, side * 0.215, 0.2, 0.205));
  }
  const zipper = box(0.023, 0.38, 0.019, silver, hardware);
  zipper.rotation.z = -0.18;
  body.add(at(zipper, 0.035, 0.245, 0.24));
  body.add(at(box(0.047, 0.067, 0.025, silver, hardware), 0.061, 0.405, 0.25));
  body.add(at(box(0.26, 0.06, 0.03, 0x30343c, leather), 0, 0.08, -0.205));
  g.add(body);

  const head = pivot(0, 1.09, 0);
  const face = cyl(0.265, 0.195, 0.43, 8, SKIN_A);
  face.rotation.y = Math.PI / 8;
  face.scale.z = 0.88;
  head.add(at(face, 0, 0.235, 0));
  for (const side of [-1, 1]) {
    head.add(at(ball(0.063, SKIN_A), side * 0.247, 0.22, 0.004));
    const temple = box(0.023, 0.02, 0.22, black);
    head.add(at(temple, side * 0.219, 0.284, 0.106));
    const x = side * 0.114;
    head.add(eye(x, 0.28, 0.222, 0.044));
    for (const y of [0.24, 0.319]) head.add(at(box(0.2, 0.018, 0.024, black), x, y, 0.234));
    for (const edge of [-0.093, 0.093]) head.add(at(box(0.018, 0.08, 0.024, black), x + edge, 0.28, 0.234));
    const brow = box(0.126, 0.021, 0.02, 0x646971);
    brow.rotation.z = -side * 0.08;
    head.add(at(brow, x, 0.358, 0.219));
  }
  const hair = ball(0.265, 0x818892, { rough: 0.66 });
  hair.scale.set(1.02, 0.62, 1);
  head.add(at(hair, 0, 0.435, -0.048));
  const sweep = ball(0.235, 0xc4cbd3, { rough: 0.56 });
  sweep.scale.set(1.05, 0.43, 0.89);
  sweep.rotation.z = 0.23;
  head.add(at(sweep, -0.046, 0.5, 0.023));
  head.add(at(box(0.048, 0.022, 0.019, black), 0, 0.304, 0.243));
  head.add(at(ball(0.049, 0xe5a782), 0, 0.217, 0.227));
  const smile = box(0.12, 0.018, 0.02, 0x734940);
  smile.rotation.z = 0.08;
  head.add(at(smile, 0.021, 0.128, 0.201));
  g.add(head);
  return { group: g, parts: { ...parts, body, head } };
}

/** Player 2: Elon-inspired caricature with swept brown hair and a black tee. */
export function buildIntern() {
  const g = new THREE.Group();
  const skin = 0xedc4ae;
  const shirt = 0x202229;
  const parts = limbs(g, {
    pants: 0x303746, shoe: 0x15171b, shoeTrim: 0x6c727a,
    sleeve: shirt, cuff: skin, skin,
  });
  const body = pivot(0, 0.46, 0);
  body.add(at(box(0.68, 0.57, 0.42, shirt), 0, 0.3, 0));
  body.add(at(cyl(0.13, 0.14, 0.12, 10, skin), 0, 0.6, 0));
  const badge = box(0.14, 0.025, 0.018, 0xeeeeee);
  badge.rotation.z = 0.7;
  body.add(at(badge, 0, 0.39, 0.22));
  const cross = badge.clone();
  cross.rotation.z = -0.7;
  body.add(cross);
  g.add(body);
  const head = pivot(0, 1.09, 0);
  const face = cyl(0.285, 0.23, 0.46, 8, skin);
  face.rotation.y = Math.PI / 8;
  face.scale.z = 0.83;
  head.add(at(face, 0, 0.24, 0));
  for (const side of [-1, 1]) {
    head.add(at(ball(0.063, skin), side * 0.263, 0.23, 0));
    head.add(eye(side * 0.113, 0.28, 0.235, 0.045));
    const brow = box(0.13, 0.025, 0.02, 0x584437);
    brow.rotation.z = side * 0.08;
    head.add(at(brow, side * 0.115, 0.355, 0.23));
  }
  const hair = ball(0.28, 0x4b3930);
  hair.scale.set(1.02, 0.57, 0.86);
  head.add(at(hair, 0, 0.46, -0.055));
  const quiff = ball(0.23, 0x624b3a);
  quiff.scale.set(1, 0.44, 0.73);
  quiff.rotation.z = -0.19;
  head.add(at(quiff, 0.02, 0.515, 0.04));
  head.add(at(ball(0.048, 0xdca98e), 0, 0.225, 0.235));
  const smile = box(0.145, 0.02, 0.02, 0x996457);
  smile.rotation.z = -0.06;
  head.add(at(smile, 0.018, 0.13, 0.214));
  g.add(head);
  return { group: g, parts: { ...parts, body, head } };
}
