const $ = (id) => document.getElementById(id);
const canvas = $('game');
const ctx = canvas.getContext('2d');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);
const choice = (a) => a[Math.floor(Math.random() * a.length)];
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

const ITEMS = {
  wood: { label: 'Madeira' }, stone: { label: 'Pedra' }, scrap: { label: 'Sucata' }, cloth: { label: 'Pano' }, herbs: { label: 'Ervas' },
  food: { label: 'Comida', use: 'food' }, water: { label: 'Água', use: 'water' },
  bat: { label: 'Bastão', weapon: { damage: 22, range: 3, stamina: 9 } },
  axe: { label: 'Machado', weapon: { damage: 38, range: 3.2, stamina: 16 } },
  medkit: { label: 'Kit médico', use: 'heal' }, wall: { label: 'Parede' }, campfire: { label: 'Fogueira' }
};
const RECIPES = [
  { id: 'bat', label: 'Bastão reforçado', need: { wood: 2, scrap: 1 }, makes: { bat: 1 }, info: 'Arma silenciosa.' },
  { id: 'axe', label: 'Machado improvisado', need: { wood: 2, stone: 2, cloth: 1 }, makes: { axe: 1 }, info: 'Dano alto e corta árvores.' },
  { id: 'medkit', label: 'Kit médico', need: { cloth: 2, herbs: 2 }, makes: { medkit: 1 }, info: 'Recupera vida.' },
  { id: 'wall', label: 'Parede de madeira', need: { wood: 4 }, makes: { wall: 1 }, info: 'Bloqueia zumbis.' },
  { id: 'campfire', label: 'Fogueira', need: { wood: 3, stone: 2 }, makes: { campfire: 1 }, info: 'Luz e abrigo.' }
];
const state = {
  x: 0, z: 0, yaw: 0, health: 100, hunger: 8, thirst: 10, stamina: 100,
  minutes: 8 * 60, day: 1, selected: 'bat', inventory: { wood: 2, stone: 1, food: 1, water: 1 },
  buildMode: false, killed: 0, alive: 0, running: false
};
const world = { houses: [], cars: [], trees: [], zombies: [], built: [], loot: [] };
const keys = new Set();
let mouseLocked = false, last = performance.now(), cooldown = 0, weather = 'Tempo limpo';
let messages = [];

const ui = {
  start: $('start-screen'), hud: $('hud'), over: $('game-over'), inv: $('inventory'), prompt: $('prompt'),
  health: $('health'), hunger: $('hunger'), thirst: $('thirst'), stamina: $('stamina'),
  healthText: $('health-text'), hungerText: $('hunger-text'), thirstText: $('thirst-text'), staminaText: $('stamina-text'),
  hotbar: $('hotbar'), log: $('message-log'), invList: $('inventory-list'), craftList: $('crafting-list'), clock: $('clock'), weather: $('weather'), objective: $('objective'), summary: $('summary')
};

function resize() { canvas.width = innerWidth * devicePixelRatio; canvas.height = innerHeight * devicePixelRatio; ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0); }
function makeWorld() {
  for (let i = 0; i < 16; i++) addHouse(rnd(-95, 95), rnd(-95, 95));
  for (let i = 0; i < 22; i++) addCar(rnd(-100, 100), rnd(-100, 100));
  for (let i = 0; i < 130; i++) if (Math.random() > .08) world.trees.push({ x: rnd(-120, 120), z: rnd(-120, 120), r: 1.4, hp: 55, type: 'tree' });
  for (let i = 0; i < 46; i++) addZombie(rnd(-115, 115), rnd(-115, 115));
}
function lootBag(n) { const ids = ['wood', 'stone', 'scrap', 'cloth', 'food', 'water', 'herbs'], l = {}; for (let i = 0; i < n; i++) { const id = choice(ids); l[id] = (l[id] || 0) + 1; } return l; }
function addHouse(x, z) { if (Math.abs(x) < 14 || Math.abs(z) < 14) return; const o = { x, z, w: rnd(6, 11), d: rnd(6, 11), h: rnd(4, 6), r: 6, color: choice(['#7c4a2d', '#475569', '#6b4f35', '#3f5b70']), type: 'Casa', used: false, loot: lootBag(7) }; world.houses.push(o); world.loot.push(o); }
function addCar(x, z) { const o = { x, z, w: 4, d: 2, h: 1.3, r: 2.4, color: choice(['#7c3aed', '#2563eb', '#b91c1c', '#f59e0b']), type: 'Carro', used: false, loot: lootBag(4) }; world.cars.push(o); world.loot.push(o); }
function addZombie(x, z) { if (Math.hypot(x, z) < 18) x += 25; world.zombies.push({ x, z, hp: 68, r: .75, speed: rnd(.75, 1.05), hit: 0, wander: rnd(0, Math.PI * 2), type: 'zombie' }); }

function project(x, y, z) {
  const camX = state.x - Math.sin(state.yaw) * 10, camZ = state.z - Math.cos(state.yaw) * 10, camY = 6.2;
  const dx = x - camX, dz = z - camZ;
  const right = dx * Math.cos(state.yaw) - dz * Math.sin(state.yaw);
  const depth = dx * Math.sin(state.yaw) + dz * Math.cos(state.yaw);
  if (depth <= .2) return null;
  const f = Math.min(innerWidth, innerHeight) * .92;
  return { x: innerWidth / 2 + right * f / depth, y: innerHeight * .42 + (camY - y) * f / depth, s: f / depth, d: depth };
}
function drawVertical(o, color, kind = 'box') {
  const p0 = project(o.x, 0, o.z), p1 = project(o.x, o.h || 2, o.z); if (!p0 || !p1) return;
  const w = Math.max(2, (o.w || o.r * 2) * p0.s), h = Math.max(4, p0.y - p1.y);
  ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(p0.x, p0.y + 4, w * .45, Math.max(3, w * .15), 0, 0, 7); ctx.fill();
  if (kind === 'tree') {
    ctx.fillStyle = '#6b4423'; ctx.fillRect(p0.x - w * .08, p1.y + h * .45, w * .16, h * .55);
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(p0.x, p1.y); ctx.lineTo(p0.x - w * .55, p1.y + h * .65); ctx.lineTo(p0.x + w * .55, p1.y + h * .65); ctx.fill(); return;
  }
  if (kind === 'zombie') { ctx.fillStyle = color; ctx.fillRect(p0.x - w * .25, p1.y + h * .28, w * .5, h * .55); ctx.fillStyle = '#9ca36c'; ctx.beginPath(); ctx.arc(p0.x, p1.y + h * .18, w * .22, 0, 7); ctx.fill(); return; }
  ctx.fillStyle = color; ctx.fillRect(p0.x - w / 2, p1.y, w, h); ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(p0.x - w / 2, p1.y, w, h * .18);
}
function drawGround() {
  const day = daylight();
  ctx.fillStyle = `rgb(${Math.round(8 + day * 45)},${Math.round(18 + day * 70)},${Math.round(30 + day * 70)})`; ctx.fillRect(0, 0, innerWidth, innerHeight);
  ctx.fillStyle = day < .25 ? '#172019' : '#334b2f'; ctx.fillRect(0, innerHeight * .42, innerWidth, innerHeight);
  ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.lineWidth = 1;
  for (let x = -120; x <= 120; x += 10) line3(x, 0, -120, x, 0, 120);
  for (let z = -120; z <= 120; z += 10) line3(-120, 0, z, 120, 0, z);
  road(-7, -120, 7, 120); road(-120, -6, 120, 6);
}
function line3(x1, y1, z1, x2, y2, z2) { const a = project(x1, y1, z1), b = project(x2, y2, z2); if (a && b) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); } }
function road(x1, z1, x2, z2) { ctx.strokeStyle = '#20242d'; ctx.lineWidth = Math.max(18, innerWidth / 45); line3(x1, 0.01, z1, x2, 0.01, z2); ctx.lineWidth = 1; }
function render() {
  drawGround();
  const objects = [...world.houses, ...world.cars, ...world.trees.filter(t => t.hp > 0), ...world.built, ...world.zombies.filter(z => z.hp > 0), { x: state.x, z: state.z, h: 2, w: 1.1, r: .7, color: '#38bdf8', player: true }];
  objects.sort((a, b) => cameraDepth(b) - cameraDepth(a));
  for (const o of objects) {
    if (o.type === 'tree') drawVertical({ ...o, h: 5, w: 3 }, '#1f6f38', 'tree');
    else if (o.type === 'zombie') drawVertical({ ...o, h: 2, w: 1.1 }, '#48613f', 'zombie');
    else if (o.type === 'campfire') drawVertical({ ...o, h: .5, w: 2.2 }, '#ff7a1a');
    else drawVertical(o, o.color || '#7c4a2d');
  }
  drawCrosshair();
}
function cameraDepth(o) { return (o.x - state.x) * Math.sin(state.yaw) + (o.z - state.z) * Math.cos(state.yaw); }
function drawCrosshair() { ctx.strokeStyle = '#e5f0ff'; ctx.beginPath(); ctx.moveTo(innerWidth / 2 - 8, innerHeight / 2); ctx.lineTo(innerWidth / 2 + 8, innerHeight / 2); ctx.moveTo(innerWidth / 2, innerHeight / 2 - 8); ctx.lineTo(innerWidth / 2, innerHeight / 2 + 8); ctx.stroke(); if (state.buildMode) { const p = buildPoint(); const pp = project(p.x, 0, p.z); if (pp) { ctx.fillStyle = 'rgba(84,214,166,.5)'; ctx.fillRect(pp.x - 35, pp.y - 40, 70, 40); } } }

function update(dt) {
  state.alive += dt; cooldown = Math.max(0, cooldown - dt); state.minutes += dt * 5.8;
  if (state.minutes >= 1440) { state.minutes -= 1440; state.day++; for (let i = 0; i < 8 + state.day * 3; i++) addZombie(rnd(-120, 120), rnd(-120, 120)); log(`Dia ${state.day}: nova horda chegou.`); }
  state.hunger = clamp(state.hunger + dt * .28, 0, 100); state.thirst = clamp(state.thirst + dt * .36, 0, 100); if (state.hunger > 98 || state.thirst > 98) state.health -= dt * 4;
  movePlayer(dt); updateZombies(dt); updatePrompt(); updateUI(); if (state.health <= 0) endGame();
}
function movePlayer(dt) {
  const f = { x: Math.sin(state.yaw), z: Math.cos(state.yaw) }, r = { x: Math.cos(state.yaw), z: -Math.sin(state.yaw) }; let mx = 0, mz = 0;
  if (keys.has('KeyW')) { mx += f.x; mz += f.z; } if (keys.has('KeyS')) { mx -= f.x; mz -= f.z; } if (keys.has('KeyD')) { mx += r.x; mz += r.z; } if (keys.has('KeyA')) { mx -= r.x; mz -= r.z; }
  const m = Math.hypot(mx, mz); const sprint = keys.has('ShiftLeft') && state.stamina > 3 && m > 0; const sp = sprint ? 7.2 : 4.2;
  if (m) { mx /= m; mz /= m; const nx = clamp(state.x + mx * sp * dt, -120, 120), nz = clamp(state.z + mz * sp * dt, -120, 120); if (!blocked(nx, nz, .8)) { state.x = nx; state.z = nz; } if (sprint) state.stamina = clamp(state.stamina - dt * 24, 0, 100); }
  else state.stamina = clamp(state.stamina + dt * 16, 0, 100);
}
function blocked(x, z, r) { return [...world.houses, ...world.cars, ...world.trees.filter(t => t.hp > 0), ...world.built.filter(b => b.type === 'wall')].some(o => Math.hypot(x - o.x, z - o.z) < r + (o.r || 2)); }
function updateZombies(dt) { for (const z of world.zombies) { if (z.hp <= 0) continue; const d = Math.hypot(z.x - state.x, z.z - state.z); let dx, dz; if (d < (isNight() ? 28 : 18)) { dx = (state.x - z.x) / d; dz = (state.z - z.z) / d; } else { z.wander += rnd(-.7, .7) * dt; dx = Math.sin(z.wander); dz = Math.cos(z.wander); } const sp = z.speed * (d < 20 ? (isNight() ? 1.8 : 1.25) : .45); const nx = z.x + dx * sp * dt, nz = z.z + dz * sp * dt; if (!blocked(nx, nz, .65) || d < 3) { z.x = nx; z.z = nz; } z.hit -= dt; if (d < 1.55 && z.hit <= 0) { z.hit = 1.05; state.health -= isNight() ? 13 : 9; log('Zumbi te acertou!'); } } }
function attackOrBuild() { if (state.buildMode) return placeBuild(); if (cooldown > 0) return; const id = state.selected; if (id === 'medkit') return useItem('medkit'); const w = ITEMS[id]?.weapon || ITEMS.bat.weapon; if (id !== 'bat' && !(state.inventory[id] > 0)) return log('Você não tem essa arma.'); if (state.stamina < w.stamina) return log('Sem estamina.'); state.stamina -= w.stamina; cooldown = .5; let hit = false; for (const z of world.zombies) { if (z.hp <= 0) continue; const dx = z.x - state.x, dz = z.z - state.z, d = Math.hypot(dx, dz); const aim = (dx / d) * Math.sin(state.yaw) + (dz / d) * Math.cos(state.yaw); if (d < w.range && aim > .25) { z.hp -= w.damage; hit = true; if (z.hp <= 0) { state.killed++; if (Math.random() < .55) addItem(choice(['cloth', 'scrap']), 1); log('Zumbi eliminado.'); } } } if (!hit && id === 'axe') chopTree(); }
function chopTree() { const t = world.trees.find(t => t.hp > 0 && Math.hypot(t.x - state.x, t.z - state.z) < 3); if (t) { t.hp -= 35; log('Você golpeou uma árvore.'); if (t.hp <= 0) { addItem('wood', 3); log('Madeira coletada.'); } } }
function interact() { const l = nearestLoot(); if (l) { l.used = true; Object.entries(l.loot).forEach(([id, n]) => addItem(id, n)); log(`${l.type} saqueado: ${Object.entries(l.loot).map(([id, n]) => ITEMS[id].label + ' x' + n).join(', ')}`); save(); return; } if (['food', 'water', 'medkit'].includes(state.selected)) useItem(state.selected); else log('Nada para interagir aqui.'); }
function nearestLoot() { return world.loot.find(l => !l.used && Math.hypot(l.x - state.x, l.z - state.z) < (l.r || 3) + 2); }
function buildPoint() { return { x: state.x + Math.sin(state.yaw) * 5, z: state.z + Math.cos(state.yaw) * 5 }; }
function placeBuild() { const type = state.inventory.wall ? 'wall' : (state.inventory.campfire ? 'campfire' : null); if (!type) return log('Fabrique parede ou fogueira no inventário primeiro.'); removeItem(type, 1); const p = buildPoint(); world.built.push({ ...p, type, r: type === 'wall' ? 2.3 : 1.2, w: type === 'wall' ? 4 : 2, h: type === 'wall' ? 2.5 : .4, color: type === 'wall' ? '#7c4a2d' : '#ff7a1a' }); log(`${ITEMS[type].label} posicionada.`); save(); }

function addItem(id, n) { state.inventory[id] = (state.inventory[id] || 0) + n; }
function removeItem(id, n) { state.inventory[id] = Math.max(0, (state.inventory[id] || 0) - n); if (!state.inventory[id]) delete state.inventory[id]; }
function hasNeed(need) { return Object.entries(need).every(([id, n]) => (state.inventory[id] || 0) >= n); }
function craft(id) { const r = RECIPES.find(x => x.id === id); if (!hasNeed(r.need)) return log('Materiais insuficientes.'); Object.entries(r.need).forEach(([i, n]) => removeItem(i, n)); Object.entries(r.makes).forEach(([i, n]) => addItem(i, n)); log(`Fabricado: ${r.label}`); renderInventory(); }
function useItem(id) { if (!(state.inventory[id] > 0)) return log('Item indisponível.'); removeItem(id, 1); if (id === 'food') state.hunger = clamp(state.hunger - 38, 0, 100); if (id === 'water') state.thirst = clamp(state.thirst - 45, 0, 100); if (id === 'medkit') state.health = clamp(state.health + 45, 0, 100); log('Item usado.'); }

function renderInventory() { ui.invList.innerHTML = ''; Object.entries(state.inventory).sort().forEach(([id, n]) => { const row = document.createElement('div'); row.className = 'item-row'; row.innerHTML = `<div><b>${ITEMS[id]?.label || id}</b><small>${n}x</small></div>`; if (ITEMS[id]?.use) { const b = document.createElement('button'); b.textContent = 'Usar'; b.onclick = () => { useItem(id); renderInventory(); }; row.appendChild(b); } ui.invList.appendChild(row); }); ui.craftList.innerHTML = ''; RECIPES.forEach(r => { const row = document.createElement('div'); row.className = 'item-row'; row.innerHTML = `<div><b>${r.label}</b><small>${r.info}<br>${Object.entries(r.need).map(([id, n]) => ITEMS[id].label + ': ' + n).join(' · ')}</small></div>`; const b = document.createElement('button'); b.textContent = 'Criar'; b.disabled = !hasNeed(r.need); b.onclick = () => craft(r.id); row.appendChild(b); ui.craftList.appendChild(row); }); }
function updateUI() { const h = Math.floor(state.minutes / 60).toString().padStart(2, '0'), m = Math.floor(state.minutes % 60).toString().padStart(2, '0'); ui.clock.textContent = `Dia ${state.day} · ${h}:${m}`; ui.weather.textContent = weather; ['health', 'hunger', 'thirst', 'stamina'].forEach(k => { ui[k].value = state[k]; ui[k + 'Text'].textContent = Math.round(state[k]) + '%'; }); ui.hotbar.innerHTML = ''; ['bat', 'axe', 'medkit', 'food', 'water'].forEach((id, i) => { const s = document.createElement('div'); s.className = 'slot ' + (state.selected === id ? 'active' : ''); s.textContent = `${i + 1}. ${ITEMS[id].label}\n${state.inventory[id] || (id === 'bat' ? 1 : 0)}x`; s.onclick = () => { state.selected = id; }; ui.hotbar.appendChild(s); }); }
function updatePrompt() { const l = nearestLoot(); ui.prompt.textContent = l ? `Pressione E para saquear ${l.type}` : (state.buildMode ? 'Modo construção: clique para posicionar' : ''); }
function daylight() { return clamp(Math.sin((state.minutes / 1440) * Math.PI * 2 - Math.PI / 2) * .5 + .5, .05, 1); }
function isNight() { return state.minutes < 360 || state.minutes > 1140; }
function log(t) { const e = document.createElement('div'); e.className = 'toast'; e.textContent = t; ui.log.prepend(e); messages.unshift(t); setTimeout(() => e.remove(), 4300); }
function save() { localStorage.setItem('nuvem-save-v2', JSON.stringify({ state, world })); }
function load() { const raw = localStorage.getItem('nuvem-save-v2'); if (!raw) return log('Nenhum save encontrado.'); try { const s = JSON.parse(raw); Object.assign(state, s.state); Object.assign(world, s.world); log('Save carregado.'); } catch { log('Save inválido.'); } }
function endGame() { state.health = 0; document.exitPointerLock?.(); ui.over.classList.remove('hidden'); ui.summary.textContent = `Você sobreviveu ${state.day} dia(s) e eliminou ${state.killed} zumbi(s).`; localStorage.removeItem('nuvem-save-v2'); }
function gameLoop(t) { const dt = Math.min((t - last) / 1000, .05); last = t; if (state.running && state.health > 0) update(dt); render(); requestAnimationFrame(gameLoop); }
function start(loadSave) { if (loadSave) load(); state.running = true; ui.start.classList.add('hidden'); ui.hud.classList.remove('hidden'); canvas.requestPointerLock?.(); log('Jogo iniciado. Se o mouse não prender, clique na tela.'); }

addEventListener('resize', resize); resize(); makeWorld(); updateUI(); requestAnimationFrame(gameLoop);
document.addEventListener('keydown', e => { keys.add(e.code); if (e.code === 'KeyI') { ui.inv.classList.toggle('hidden'); renderInventory(); } if (e.code === 'KeyB') { state.buildMode = !state.buildMode; log(state.buildMode ? 'Modo construção ligado.' : 'Modo construção desligado.'); } if (e.code === 'KeyE') interact(); if (e.code === 'Digit1') state.selected = 'bat'; if (e.code === 'Digit2') state.selected = 'axe'; if (e.code === 'Digit3') state.selected = 'medkit'; });
document.addEventListener('keyup', e => keys.delete(e.code));
document.addEventListener('mousemove', e => { if (mouseLocked) state.yaw -= e.movementX * .0025; });
document.addEventListener('pointerlockchange', () => mouseLocked = document.pointerLockElement === canvas);
canvas.addEventListener('click', () => mouseLocked ? attackOrBuild() : canvas.requestPointerLock?.());
$('start-button').onclick = () => start(false); $('continue-button').onclick = () => start(true); $('restart-button').onclick = () => location.reload(); $('close-inventory').onclick = () => ui.inv.classList.add('hidden');
setInterval(() => { if (state.running && state.health > 0) save(); }, 8000);
