import * as THREE from 'three';

const COOK_LINES = [
  ['Let him cook.', 'Clean joints. Clean conscience.', 'One beautiful chip at a time.'],
  ['Factory mode. Maximum effort.', 'Please tell me that was the right order.', 'The fans are doing their best.'],
];
const BUYER_LINES = ['No rush. Well, a little rush.', 'That is a very shiny factory.', 'I saved a spot for it on my desk.'];

// Short world-space dialogue, with one speaker at a time and no gameplay pause.
export function installCharacterSpeech(ctx) {
  let active, idle = 20, sequence = 0;
  function clear() {
    if (!active) return;
    active.sprite.removeFromParent();
    active.sprite.material.map.dispose();
    active.sprite.material.dispose();
    active = null;
  }
  function say(group, text, y = 2.5) {
    if (!group || ctx.state.phase !== 'playing') return;
    clear();
    const canvas = document.createElement('canvas');
    canvas.width = 640; canvas.height = 192;
    const g = canvas.getContext('2d');
    g.font = '600 28px system-ui';
    const lines = [''];
    for (const word of text.split(' ')) {
      const last = lines.length - 1;
      const next = `${lines[last]} ${word}`.trim();
      if (g.measureText(next).width > 560 && lines[last]) lines.push(word);
      else lines[last] = next;
    }
    const visible = lines.slice(0, 3);
    const height = visible.length * 34 + 36;
    g.fillStyle = '#eef4df';
    g.beginPath();g.roundRect(8, 8, 624, height, 22);g.fill();
    g.beginPath();g.moveTo(290, height);g.lineTo(316, height + 22);g.lineTo(332, height);g.fill();
    g.fillStyle = '#14251d';g.textAlign = 'center';
    visible.forEach((line, i) => g.fillText(line, 320, 47 + i * 34));
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, depthWrite: false }));
    sprite.scale.set(3.5, 1.05, 1);sprite.position.y = y;sprite.renderOrder = 20;
    sprite.name = 'character-speech';
    group.add(sprite);
    active = { sprite, remaining: 5 };
    idle = 22;
  }
  ctx.bus.on('customer:speak', ({ customer, text }) => {
    say(customer.bubble, text, 0.9);
  });
  ctx.bus.on('intro:end', () => say(ctx.players[0]?.group,
    ctx.state.dayNumber === 0 ? "Order received. One 5090. Let's cook." : 'Order received. Check the paperwork first.'));
  ctx.bus.on('order:approved', ({ player }) => say(player?.group, 'Order cleared. Let’s build it.'));
  ctx.bus.on('order:delivered', ({ player }) => say(player?.group, 'Boxed. Shipped. Beautiful.'));
  ctx.bus.on('shift:start', () => { clear(); idle = 20; });
  ctx.bus.on('shift:end', clear);
  return {
    update(dt) {
      if (ctx.state.phase !== 'playing') { clear(); return; }
      if (active) { active.remaining -= dt; if (active.remaining <= 0) clear(); }
      idle -= dt;
      if (idle > 0 || active) return;
      const customers = ctx.customers.list.filter(c => ['approved', 'needsReview'].includes(c.state));
      const cook = ctx.players[sequence % 2];
      if (sequence % 3 === 2 && customers.length) {
        say(customers[0].bubble, BUYER_LINES[Math.floor(sequence / 3) % BUYER_LINES.length], 0.9);
      } else if (cook && !cook.busy) {
        const lines = COOK_LINES[cook.index];
        say(cook.group, lines[Math.floor(sequence / 2) % lines.length]);
      } else idle = 5;
      sequence++;
    },
  };
}
