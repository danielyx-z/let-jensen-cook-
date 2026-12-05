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

/** Player 2: original intern "Pixel" — orange hoodie, backwards cap, lanyard, headphones. */
export function buildIntern() {
  const g = new THREE.Group();
  const HOODIE = 0xff7a1a;
  const parts = limbs(g, {
    pants: 0x2c3e66, shoe: 0xf2f2f2, shoeTrim: 0xff3fb4,
    sleeve: HOODIE, cuff: 0xe0661a, skin: SKIN_B,
  });

  const body = pivot(0, 0.46, 0);
  body.add(at(box(0.62, 0.58, 0.4, HOODIE), 0, 0.3, 0));
  body.add(at(box(0.64, 0.08, 0.42, 0xe0661a), 0, 0.03, 0));                 // hem
  body.add(at(box(0.36, 0.16, 0.02, 0xe0661a), 0, 0.14, 0.205));             // kangaroo pocket
  body.add(at(box(0.02, 0.14, 0.02, 0xffffff), -0.06, 0.48, 0.205));         // drawstrings
  body.add(at(box(0.02, 0.14, 0.02, 0xffffff), 0.06, 0.48, 0.205));
  body.add(at(box(0.5, 0.22, 0.16, 0xe0661a), 0, 0.6, -0.2));               // hood (down, behind)
  // lanyard + badge
  body.add(at(box(0.03, 0.24, 0.02, 0x29f0ff), -0.08, 0.42, 0.212));
  body.add(at(box(0.03, 0.24, 0.02, 0x29f0ff), 0.08, 0.42, 0.212));
  body.add(at(box(0.14, 0.17, 0.02, 0xffffff), 0, 0.26, 0.222));
  body.add(at(box(0.1, 0.04, 0.005, 0xff3fb4), 0, 0.31, 0.233));
  body.add(at(box(0.06, 0.06, 0.005, 0x8a8a9a), -0.02, 0.24, 0.233));
  g.add(body);

  const head = pivot(0, 1.08, 0);
  head.add(at(box(0.48, 0.46, 0.44, SKIN_B), 0, 0.24, 0));
  head.add(at(box(0.08, 0.1, 0.06, SKIN_B), -0.26, 0.22, 0));
  head.add(at(box(0.08, 0.1, 0.06, SKIN_B), 0.26, 0.22, 0));
  // curly hair poking out from under the cap
  for (const [x, y, z] of [[-0.22, 0.4, 0.12], [0.22, 0.4, 0.1], [-0.2, 0.36, -0.16], [0.2, 0.38, -0.16], [0.0, 0.36, -0.24], [-0.1, 0.44, 0.2], [0.1, 0.45, 0.2]]) {
    head.add(at(ball(0.09, 0x2a1a12, undefined, 0), x, y, z));
  }
  // big friendly eyes, cheeks, smile
  head.add(eye(-0.11, 0.26, 0.222, 0.08));
  head.add(eye(0.11, 0.26, 0.222, 0.08));
  head.add(at(box(0.08, 0.04, 0.02, 0xe06a6a), -0.17, 0.17, 0.222));
  head.add(at(box(0.08, 0.04, 0.02, 0xe06a6a), 0.17, 0.17, 0.222));
  head.add(at(box(0.12, 0.03, 0.02, 0x4a1a1a), 0, 0.12, 0.222));
  head.add(at(box(0.04, 0.03, 0.02, 0x4a1a1a), -0.07, 0.14, 0.222));
  head.add(at(box(0.04, 0.03, 0.02, 0x4a1a1a), 0.07, 0.14, 0.222));
  // backwards cap
  head.add(at(box(0.5, 0.14, 0.48, 0x29f0ff), 0, 0.5, 0));
  head.add(at(box(0.52, 0.04, 0.5, 0x1fb8c4), 0, 0.44, 0));
  head.add(at(box(0.34, 0.04, 0.22, 0x1fb8c4), 0, 0.45, -0.33));
  head.add(at(box(0.08, 0.05, 0.08, 0xff3fb4), 0, 0.59, 0));
  // headphones around the neck
  head.add(at(box(0.56, 0.05, 0.08, 0x6a3aff), 0, -0.02, -0.06));
  head.add(at(cyl(0.08, 0.08, 0.06, 8, 0x6a3aff), -0.27, -0.02, 0.06));
  head.add(at(cyl(0.08, 0.08, 0.06, 8, 0x6a3aff), 0.27, -0.02, 0.06));
  head.children.slice(-2).forEach((c) => (c.rotation.z = Math.PI / 2));
  g.add(head);

  return { group: g, parts: { ...parts, body, head } };
}
