import './style.css';
import { Booking, MAX_SEATS, taka } from './booking';
import { coaches, type Coach, type Deck, type Place } from './layouts';
import { Pano } from './pano';
import { World, img } from './world';

type Scene = 'hero' | 'coach' | 'seats' | 'ticket' | 'look' | 'book' | 'done';
const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const app = $('#app'), ui = $('#ui'), tag = $('#tag'), heroFilm = $<HTMLVideoElement>('#hero'), film = $<HTMLVideoElement>('#film');
const order = coaches; // the way they drive
const ladder = [coaches[0], coaches[2], coaches[1]]; // cheapest first, for upgrades
const start: Record<string, [number, number]> = { classic: [0, -0.1], sleeper: [0.16, -0.2], hybrid: [0.1, -0.2] };
const stops = ['Arambagh counter', 'Sayedabad terminal', 'Kanchpur bridge'];

let scene: Scene = 'hero', coach: Coach = order[0], booking = new Booking(coach), seat: Place | null = null, dragged = false;
let name = '', stop = stops[0], sound = false, token = 0;
let sold: { seats: Place[]; total: number; code: string } | null = null;
const world = new World($('#view'), $('#world'), calm), pano = new Pano($<HTMLCanvasElement>('#pano'));
const low = (c: Coach) => Math.min(...c.places.map((p) => p.price));
const next = () => ladder[ladder.indexOf(coach) + 1];
const flipped = () => !!seat && seat.x > 0;
const wait = (ms: number) => new Promise((r) => setTimeout(r, calm ? 0 : ms));
const go = (s: Scene) => { scene = s; app.dataset.scene = s; app.dataset.coach = coach.id; render(); };

/** Plays a film full screen over everything and leaves its last frame up. Skips quietly if it cannot play. */
async function play(file: string, flip = false) {
  if (calm) return;
  film.src = img(file); film.muted = !sound; film.classList.toggle('flip', flip); film.currentTime = 0;
  try { await film.play(); } catch { return; }
  film.classList.add('on');
  await new Promise<void>((r) => { const end = () => { clearTimeout(t); film.onended = film.onerror = null; r(); }; const t = setTimeout(end, 12000); film.onended = film.onerror = end; });
}
const clearFilm = () => film.classList.remove('on');
const warm = (...f: string[]) => f.forEach((n) => { const l = document.createElement('link'); l.rel = 'prefetch'; l.href = img(n); document.head.append(l); });
async function wipe(title: string, sub: string) { const h = $('#haze'); h.innerHTML = `<b>${title}</b><span>${sub}</span>`; h.dataset.c = coach.id; h.classList.remove('go'); void h.offsetWidth; h.classList.add('go'); }
let toastT = 0;
function toast(t: string) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = window.setTimeout(() => e.classList.remove('on'), 2600); }

async function toCoaches(from: 'hero' | 'bus') {
  const n = ++token; hideTag(); app.dataset.busy = '1'; world.focus(null); seat = null;
  if (from === 'hero') {
    world.roofs(true); world.jump(world.shotAll); world.running = true; go('coach'); app.dataset.busy = '1';
    await play('rise.mp4'); app.dataset.top = '1'; clearFilm(); await wait(250); if (n !== token) return; world.roofs(false); await wait(900);
  } else { pano.hide(); clearFilm(); app.dataset.top = '1'; world.running = true; world.roofs(false); go('coach'); await world.fly(world.shotAll, 1.4); }
  if (n !== token) return; delete app.dataset.busy; hoverCoach(coach); warm(...order.map((c) => `dive-${c.id}.mp4`));
}
function hoverCoach(c: Coach) { if (scene !== 'coach') return; coach = c; app.dataset.coach = c.id; world.hover(c); render(); place(); }
async function toSeats(c: Coach) {
  const n = ++token; if (c !== coach || booking.coach !== c) { coach = c; } if (booking.coach !== c) booking = new Booking(c);
  seat = null; world.setDeck('lower'); pano.hide(); clearFilm(); app.dataset.top = '1'; world.running = true; world.roofs(false); hideTag(); world.hover(null); app.dataset.busy = '1'; go('seats');
  world.focus(c); world.mark(null, booking.selected); wipe(c.name, 'Choose your seat'); void pano.load(img(c.id + '-pano.webp')); warm(`away-${c.id}.mp4`);
  await world.fly(world.shotCoach(c), 1.7); if (n !== token) return; delete app.dataset.busy; render();
}
function markSeat(p: Place | null, picked: boolean) {
  if (scene !== 'seats' || app.dataset.busy || !p) return;
  if (p.status !== 'free') { if (picked) toast(p.status === 'female' ? `${p.label} is booked by a woman passenger` : `${p.label} is taken`); return; }
  if (picked && seat === p) return void dive();
  seat = p; world.mark(p, booking.selected); render(); place();
  if (picked && matchMedia('(hover:hover)').matches) void dive();
}
async function dive() {
  if (!seat) return;
  if (!booking.selected.includes(seat)) { const r = booking.toggle(seat); if (r === 'full') { toast(`You can book up to ${MAX_SEATS} seats`); return; } if (r === 'taken') return; }
  const n = ++token; app.dataset.busy = '1'; hideTag(); render();
  const bed = seat.kind === 'berth', look = bed ? coaches[1] : coach, ready = pano.load(img(look.id + '-pano.webp'));
  await world.fly(world.shotSeat(coach, seat), 1.1); if (n !== token) return;
  await play(`dive-${look.id}.mp4`, flipped()); await ready; if (n !== token) return;
  pano.show(...start[look.id], flipped()); await wait(60); clearFilm(); world.running = false; delete app.dataset.busy; go('ticket');
}
const lookCoach = () => (seat?.kind === 'berth' ? coaches[1] : coach);
async function depart() {
  const total = booking.total; sold = { total, seats: booking.confirm(), code: 'TS-' + Math.random().toString(36).slice(2, 7).toUpperCase() };
  const n = ++token; app.dataset.busy = '1'; go('done');
  await play(`away-${coach.id}.mp4`, flipped()); if (n !== token) return;
  delete app.dataset.top; pano.hide(); heroFilm.currentTime = 0; void heroFilm.play().catch(() => {}); delete app.dataset.busy; render(); // the film's last frame stays up behind the ticket
}
async function again() { ++token; seat = null; sold = null; name = ''; booking = new Booking(coach); go('hero'); clearFilm(); }

// Floating label over a coach or a seat
function hideTag() { tag.classList.remove('on'); }
function place() {
  if (app.dataset.busy) return hideTag();
  let at: { x: number; y: number } | null = null;
  if (scene === 'coach') { const b = world.body(coach); at = world.project(b.x, b.y - (world.portrait ? 0 : 95)); tag.innerHTML = `<small>${coach.ac ? 'AC' : 'Non-AC'}</small><b>${coach.name}</b><span>from ${taka(low(coach))}</span><em>${coach.places.filter((p) => p.status === 'free').length} seats free</em><em>${coach.note}</em>`; tag.className = 'glass on coach c-' + coach.id + (world.portrait ? ' side' : ''); }
  if (scene === 'seats' && seat) { const q = world.seatAt(coach, seat); at = world.project(q.x, q.y - (world.portrait ? 0 : q.r)); tag.innerHTML = `<b>${seat.label}</b><span>${seat.kind === 'berth' ? 'Bed' : 'Seat'}, ${taka(seat.price)}</span>`; tag.className = 'glass on seat' + (world.portrait ? ' low' : ''); }
  if (!at) return hideTag();
  const w = tag.offsetWidth / 2 + 10; tag.style.left = Math.max(w, Math.min(innerWidth - w, at.x)) + 'px'; tag.style.top = at.y + 'px';
}
world.onMove = place;
world.onCoach = (c, picked) => { if (scene !== 'coach' || app.dataset.busy || !c) return; hoverCoach(c); if (picked && matchMedia('(hover:hover)').matches) void toSeats(c); };
world.onSeat = markSeat;
pano.onDrag = () => { if (!dragged) { dragged = true; $('#hint')?.remove(); } };

const clock = () => { const s = booking.secondsLeft(); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const bars = (s: string) => `<svg class="bars" viewBox="0 0 120 36" preserveAspectRatio="none" aria-hidden="true">${Array.from({ length: 40 }, (_, i) => ((s.charCodeAt(i % s.length) * (i + 7)) % 5 ? `<rect x="${i * 3}" width="${1 + ((s.charCodeAt(i % s.length) + i) % 3) * 0.7}" height="36"/>` : '')).join('')}</svg>`;

function ticket(body: string, buttons: string, seats = booking.selected, total = booking.total) {
  const one = seats.length === 1;
  return `<section class="ticket c-${coach.id}" aria-label="Your ticket"><div class="stub"><div class="pic" style="background-image:url(${img(lookCoach().id + '-pano.webp')})"></div>
  <div class="main"><small>Dhaka to Teknaf</small><h2>${coach.name}</h2>${body}</div>
  <div class="no"><small>${one ? (seats[0].kind === 'berth' ? 'Bed' : 'Seat') : 'Seats'}</small><strong class="${seats.length > 1 ? 'many' : ''}">${seats.map((p) => p.label).join(' ')}</strong>${bars(seats.map((p) => p.id).join('') || 'x')}<span>${taka(total)}</span></div></div>
  <div class="stripe"></div><div class="acts">${buttons}</div></section>`;
}
const facts = () => `<dl><div><dt>Leaves</dt><dd>${coach.date}</dd></div><div><dt>Time</dt><dd>${coach.time}</dd></div><div><dt>From</dt><dd>${stop}</dd></div>${booking.holdUntil ? `<div><dt>Held for</dt><dd id="clock">${clock()}</dd></div>` : ''}</dl>`;
const upsell = () => { const n = next(); return n ? `<button class="pill up c-${n.id}" data-do="upgrade">Want more? ${n.name}</button>` : ''; };
const bookLabel = () => (booking.selected.length > 1 ? `Book ${booking.selected.length} seats` : `Book ${seat?.kind === 'berth' ? 'bed' : 'seat'} ${booking.selected[0]?.label ?? ''}`) + `, ${taka(booking.total)}`;

function render() {
  const busy = !!app.dataset.busy, f = document.activeElement?.id;
  let h = '';
  if (scene === 'hero') h = `<div class="title"><h1>Dhaka to Teknaf</h1><p>Pick your seat from the sky. Sit in it before you pay.</p><button class="pill gold" data-do="start">Choose your coach</button></div>`;
  if (scene === 'coach' && !busy) h = `<div class="bar glass c-${coach.id}"><div class="q"><b>Choose your coach</b><small>Dhaka to Teknaf</small></div><div class="opts" role="group" aria-label="Coach">${order.map((c) => `<button class="opt" data-coach="${c.id}" aria-pressed="${c === coach}">${c.name}<small>${taka(low(c))}</small></button>`).join('')}</div><button class="pill gold" data-do="seats">Choose ${coach.name}</button></div>`;
  if (scene === 'seats') {
    const two = coach.places.some((p) => p.deck === 'upper');
    h = `<button class="pill dark back" data-do="coaches">All coaches</button>${two ? `<div class="decks glass" role="group" aria-label="Deck">${(['lower', 'upper'] as Deck[]).map((d) => `<button data-deck="${d}" aria-pressed="${world.deck === d}">${d === 'lower' ? (coach.id === 'hybrid' ? 'Chairs, lower' : 'Lower deck') : coach.id === 'hybrid' ? 'Beds, upper' : 'Upper deck'}</button>`).join('')}</div>` : ''}
    <div class="center">${seat ? `<button class="pill gold" data-do="dive" ${busy ? 'disabled' : ''}>Choose ${seat.kind === 'berth' ? 'bed' : 'seat'} ${seat.label}</button>` : `<p class="say">${busy ? '' : 'Pick a seat'}</p>`}<button class="link" data-do="list">See all seats as a list</button></div>`;
  }
  if (scene === 'ticket') h = `<div class="mid">${ticket(facts(), `<button class="pill gold" data-do="book">${bookLabel()}</button><button class="pill" data-do="look">Look around</button><button class="pill" data-do="more">Add a seat</button><button class="pill" data-do="change">Change seat</button>${upsell()}`)}</div>`;
  if (scene === 'look') h = `<div class="center">${dragged ? '' : '<p class="say" id="hint">Drag to look around, 360°</p>'}<div class="row"><button class="pill dark" data-do="ticket">Back to my ticket</button><button class="pill gold" data-do="book">${bookLabel()}</button>${upsell()}</div></div>`;
  if (scene === 'book') h = `<div class="mid">${ticket(`<label for="nm">Passenger name</label><input id="nm" autocomplete="off" value="${esc(name)}" placeholder="Name on the ticket"><label for="st">Boarding point</label><select id="st">${stops.map((s) => `<option ${s === stop ? 'selected' : ''}>${s}</option>`).join('')}</select>`, `<button class="pill gold" data-do="confirm">Confirm and leave</button><button class="pill" data-do="ticket">Back</button><p class="fine">Practice version: nothing is charged.</p>`)}</div>`;
  if (scene === 'done' && !busy && sold) h = `<div class="mid low">${ticket(`<dl><div><dt>Passenger</dt><dd>${esc(name || 'Passenger')}</dd></div><div><dt>Leaves</dt><dd>${coach.date}</dd></div><div><dt>Time</dt><dd>${coach.time}</dd></div><div><dt>Board at</dt><dd>${stop}</dd></div></dl>`, `<button class="pill gold" data-do="again">Book another trip</button><p class="fine">Sample ${sold.code}. Not valid for travel.</p>`, sold.seats, sold.total)}</div>`;
  ui.innerHTML = h; if (f) document.getElementById(f)?.focus();
}

function seatList() {
  const d = $<HTMLDialogElement>('#list');
  d.innerHTML = `<header><h2>${coach.name} seats</h2><button class="pill" data-do="close">Close</button></header><p class="key"><span><i></i>Free</span><span><i class="taken"></i>Taken</span><span><i class="female"></i>Woman passenger</span></p>${[...new Set(coach.places.map((p) => p.deck))].map((k) => `<h3>${k === 'lower' ? 'Lower deck' : 'Upper deck'}, front of bus at the top</h3><div class="grid">${coach.places.filter((p) => p.deck === k).map((p) => `<button class="s ${p.status}" style="grid-column:${p.col + 1 + (p.col > 1 ? 1 : 0)};grid-row:${p.row + 1}" data-seat="${p.id}" ${p.status === 'free' ? '' : 'disabled'} aria-label="${p.label}, ${p.status === 'free' ? taka(p.price) : 'taken'}">${p.label}</button>`).join('')}</div>`).join('')}`;
  d.showModal();
}

document.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!b) return; const d = b.dataset;
  if (d.coach) return hoverCoach(coaches.find((c) => c.id === d.coach)!);
  if (d.deck) { seat = null; world.setDeck(d.deck as Deck); world.mark(null, booking.selected); hideTag(); return render(); }
  if (d.seat) { $<HTMLDialogElement>('#list').close(); const p = coach.places.find((x) => x.id === d.seat)!; world.setDeck(p.deck); seat = p; world.mark(p, booking.selected); return void dive(); }
  switch (d.do) {
    case 'start': return void toCoaches('hero');
    case 'coaches': return void toCoaches('bus');
    case 'seats': return void toSeats(coach);
    case 'dive': return void dive();
    case 'list': return seatList();
    case 'close': return $<HTMLDialogElement>('#list').close();
    case 'look': case 'ticket': case 'book': return go(d.do);
    case 'change': if (seat && booking.selected.includes(seat)) booking.toggle(seat); return void toSeats(coach);
    case 'more': return void toSeats(coach);
    case 'upgrade': { const n = next(); if (n) void toSeats(n); return; }
    case 'confirm': return void depart();
    case 'again': return void again();
    case 'sound': sound = !sound; film.muted = !sound; b.textContent = sound ? 'Sound on' : 'Sound off'; b.setAttribute('aria-pressed', String(sound)); return;
  }
});
ui.addEventListener('input', (e) => { const t = e.target as HTMLInputElement; if (t.id === 'nm') name = t.value; if (t.id === 'st') stop = t.value; });
setInterval(() => {
  if (['ticket', 'look', 'book', 'seats'].includes(scene) && !app.dataset.busy && booking.expire()) { toast('Your seat hold ran out'); void toSeats(coach); }
  const c = $('#clock'); if (c) c.textContent = clock();
}, 1000);

$('#open').style.setProperty('--hero', `url(${img('hero.webp')})`);
go('hero');
if (!calm) { heroFilm.src = img('hero.mp4'); heroFilm.play().then(() => heroFilm.classList.add('on')).catch(() => {}); }
warm('rise.mp4', 'road.webp');
