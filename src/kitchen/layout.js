// Kitchen floor plan. Row 0 is the BACK pass counter (customers stand behind it,
// facing the camera). Every row must be the same length.
//
//  .  floor            1/2 player spawns (floor)
//  C  counter          S  solder station (board + chip + VRAM combine here)
//  R  resume desk      D  delivery / pickup window
//  B  board crate      V  VRAM crate
//  F  fan crate        L  liquid-cooler crate
//  E  etcher (grab = load a wafer + etch; leave the chip too long and it burns + catches fire)
//  P  packing (box it)
//  X  trash            K  fire extinguisher rack (grab one, hold Work at a fire)
//  > < ^ v  conveyor belt tiles (carry items one tile at a time in that direction;
//           they hand items into the station they point at, and reverse mid-shift)
//
// The two short belts feed the solder island: drop a chip from the etcher on the left
// belt, or VRAM from the right, and it slides onto the solder station (and waits in the fixture
// for an operator to solder it). When the belts reverse, they push things back out.
export const LAYOUT = [
  'CCRCCDDCCRCCC',
  'C...........C',
  'E....1.2....V',
  'E.>>SSCSS<<.F',
  'E...........L',
  'C...CCCCC...L',
  'B...........C',
  'BCCXCPPKCCCCC',
];
