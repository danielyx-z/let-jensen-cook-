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
function limbs(g, { pants, shoe, shoeTrim, sleeve, cuff, skin }) {
  const leg = (x) => pivot(x, 0.46, 0,
    at(box(0.19, 0.36, 0.21, pants), 0, -0.2, 0),
    at(box(0.22, 0.12, 0.3, shoe), 0, -0.4, 0.04),
    at(box(0.23, 0.035, 0.31, shoeTrim), 0, -0.455, 0.04),
  );
  const arm = (x) => pivot(x, 0.98, 0,
    at(box(0.17, 0.4, 0.2, sleeve), 0, -0.18, 0),
    at(box(0.18, 0.06, 0.21, cuff), 0, -0.39, 0),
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

/** Player 1: cartoon chef "Jensen" — black leather jacket, grey hair, glasses, chef hat. */
export function buildChef() {
  const g = new THREE.Group();
  const parts = limbs(g, {
    pants: 0x23232b, shoe: 0x111111, shoeTrim: 0x3a3a3a,
    sleeve: 0x141416, cuff: 0x0a0a0a, skin: SKIN_A,
  });

  // torso: leather jacket with lapels, zip and white tee
  const body = pivot(0, 0.46, 0);
  const LEATHER = { rough: 0.32, metal: 0.25 };
  body.add(at(box(0.64, 0.56, 0.4, 0x141416, LEATHER), 0, 0.3, 0));
  body.add(at(box(0.66, 0.08, 0.42, 0x0a0a0c, LEATHER), 0, 0.04, 0));              // waistband
  body.add(at(box(0.2, 0.46, 0.02, 0xf2f2f2), 0, 0.34, 0.205));                       // tee
  body.add(at(box(0.11, 0.36, 0.03, 0x1d1d22, LEATHER), -0.14, 0.38, 0.21));         // lapels
  body.add(at(box(0.11, 0.36, 0.03, 0x1d1d22, LEATHER), 0.14, 0.38, 0.21));
  body.add(at(box(0.015, 0.42, 0.035, 0xb8c0cc, { metal: 0.9, rough: 0.3 }), -0.09, 0.3, 0.212)); // zipper
  body.add(at(box(0.68, 0.1, 0.44, 0x1d1d22, LEATHER), 0, 0.56, -0.02));            // collar
  body.add(at(box(0.08, 0.06, 0.02, 0x76ff3a, { emissive: 0x76ff3a, emissiveIntensity: 0.8 }), 0.2, 0.42, 0.212)); // tiny green pin
  g.add(body);

  // head
  const head = pivot(0, 1.08, 0);
  head.add(at(box(0.5, 0.46, 0.46, SKIN_A), 0, 0.24, 0));
  head.add(at(box(0.08, 0.1, 0.06, SKIN_A), -0.27, 0.22, 0));                        // ears
  head.add(at(box(0.08, 0.1, 0.06, SKIN_A), 0.27, 0.22, 0));
  // grey swept-back hair: sides + top tuft peeking under the hat
  head.add(at(box(0.52, 0.14, 0.4, 0xb5b5bb), 0, 0.42, -0.05));
  head.add(at(box(0.06, 0.2, 0.36, 0x9a9aa2), -0.26, 0.32, -0.04));
  head.add(at(box(0.06, 0.2, 0.36, 0x9a9aa2), 0.26, 0.32, -0.04));
  head.add(at(box(0.3, 0.07, 0.1, 0xc8c8ce), 0.08, 0.47, 0.2));
  // glasses: thick black frames + lens glint
  for (const x of [-0.12, 0.12]) {
    head.add(at(box(0.17, 0.13, 0.025, 0x0c0c0e), x, 0.27, 0.235));
    head.add(at(box(0.12, 0.08, 0.02, 0x9fd8ff, { metal: 0.6, rough: 0.1, emissive: 0x2a5a7a, emissiveIntensity: 0.3 }), x, 0.27, 0.245));
    head.add(eye(x, 0.27, 0.25, 0.05));
  }
  head.add(at(box(0.07, 0.025, 0.02, 0x0c0c0e), 0, 0.29, 0.24));                    // bridge
  head.add(at(box(0.13, 0.025, 0.02, 0x7a7a80), -0.12, 0.37, 0.235));               // brows
  head.add(at(box(0.13, 0.025, 0.02, 0x7a7a80), 0.12, 0.37, 0.235));
  head.add(at(box(0.06, 0.08, 0.06, 0xe8a888), 0, 0.2, 0.25));                      // nose
  head.add(at(box(0.18, 0.035, 0.02, 0x6a2a2a), 0, 0.11, 0.232));                   // big grin
  head.add(at(box(0.14, 0.02, 0.021, 0xffffff), 0, 0.122, 0.233));
  // chef toque: band + puffy top
  head.add(at(cyl(0.24, 0.24, 0.16, 10, 0xffffff), 0, 0.56, 0));
  for (const [x, z, r] of [[0, 0, 0.22], [-0.13, 0.04, 0.16], [0.13, 0.04, 0.16], [0, -0.12, 0.16]]) {
    head.add(at(ball(r, 0xffffff, undefined, 1), x, 0.73, z));
  }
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
