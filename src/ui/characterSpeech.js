import * as THREE from 'three';

const BUYER_LINES = ['How’s my order coming?', 'That chip has my name on it.', 'I saved a spot for it on my desk.'];

// Customer dialogue stays in the world and never pauses the operators.
export function installCharacterSpeech(ctx) {
  let active, idle = 20, sequence = 0;
  function clear() {
    if (!active) return;
    active.sprite.removeFromParent();
    active.sprite.material.map.dispose();
    active.sprite.material.dispose();
    active = null;
  }
  function say(customer, text) {
    if (customer?.portrait?.archetype !== 'baddie' || !customer.bubble || ctx.state.phase !== 'playing') return;
    clear();
    const canvas = document.createElement('canvas');
    const g = canvas.getContext('2d');
    const font = '600 28px system-ui';
    g.font = font;
    const lines = [''];
    for (const word of text.trim().split(/\s+/)) {
      const last = lines.length - 1;
      const next = `${lines[last]} ${word}`.trim();
      if (g.measureText(next).width > 420 && lines[last]) lines.push(word);
      else lines[last] = next;
    }
    const width = Math.ceil(Math.max(...lines.map(line => g.measureText(line).width))) + 36;
    const height = lines.length * 34 + 24;
    canvas.width = width + 8;
    canvas.height = height + 24;
    g.font = font;
    g.fillStyle = '#eef4df';
    g.beginPath();g.roundRect(4, 4, width, height, 14);g.fill();
    const middle = canvas.width / 2;
    g.beginPath();g.moveTo(middle - 12, height + 2);g.lineTo(middle, height + 21);g.lineTo(middle + 12, height + 2);g.fill();
    g.fillStyle = '#14251d';g.textAlign = 'center';g.textBaseline = 'middle';
    lines.forEach((line, i) => g.fillText(line, middle, 33 + i * 34));
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, depthWrite: false }));
    sprite.scale.set(canvas.width * 0.0055, canvas.height * 0.0055, 1);
    sprite.center.set(0.5, 0);
    sprite.position.y = 0.65;sprite.renderOrder = 20;
    sprite.name = 'character-speech';
    customer.bubble.add(sprite);
    active = { sprite, customer, remaining: 4 };
    idle = 22;
  }
  ctx.bus.on('customer:speak', ({ customer, text }) => say(customer, text));
  ctx.bus.on('intro:end', () => say(ctx.customers.list.find(c => c.portrait?.archetype === 'baddie' && c.state !== 'leaving'),
    'I’ll wait here. Make it a good one.'));
  ctx.bus.on('order:approved', ({ customer }) => say(customer, 'Perfect. I’ll wait right here.'));
  ctx.bus.on('order:delivered', ({ customer }) => say(customer, 'That’s mine. Thank you!'));
  ctx.bus.on('shift:start', () => { clear(); idle = 20; });
  ctx.bus.on('shift:end', clear);
  return {
    update(dt) {
      if (ctx.state.phase !== 'playing') { clear(); return; }
      if (active) {
        active.remaining -= dt;
        if (active.remaining <= 0 || !active.customer.model.group.parent) clear();
      }
      idle -= dt;
      if (idle > 0 || active) return;
      const customers = ctx.customers.list.filter(c => c.portrait?.archetype === 'baddie' && ['approved', 'needsReview'].includes(c.state));
      if (customers.length) {
        say(customers[sequence % customers.length], BUYER_LINES[sequence % BUYER_LINES.length]);
        sequence++;
      } else idle = 5;
    },
  };
}
