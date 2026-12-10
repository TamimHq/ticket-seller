import './style.css';
import { Booking, MAX_SEATS, taka } from './booking';
import { coaches, type Deck, type Place } from './layouts';
import { Stage, type View } from './stage';

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const panel = $('#panel');
let booking = new Booking(coaches[0]);
let step: 'seats' | 'details' | 'ticket' = 'seats';
let hover: Place | null = null;
let simulate = true, simulated = 0;
let name = '', stop = 'Arambagh counter';
let issued: { seats: Place[]; total: number; code: string } | null = null;
let stage: Stage | null = null;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
let toastTimer = 0;
function toast(t: string) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastTimer); toastTimer = window.setTimeout(() => e.classList.remove('on'), 3200); }
const decks = () => [...new Set(booking.coach.places.map((p) => p.deck))];
const paint = () => stage?.bus.refresh(booking.selected, hover);

function view(v: View, p?: Place) { stage?.go(v, p); controls(); }
function controls() {
  const v = stage?.view ?? 'outside', touch = matchMedia('(pointer:coarse)').matches;
  $('#views').innerHTML = ([['outside', 'Outside'], ['inside', 'Step inside'], ['plan', 'Seat map']] as const).map(([k, t]) => `<button data-view="${k}" aria-pressed="${v === k}">${t}</button>`).join('');
  $('#hint').textContent = { outside: 'Drag to walk around the bus', inside: touch ? 'Drag to look, arrows to walk, tap a seat' : 'Drag to look, scroll to walk, click a seat', plan: touch ? 'Tap a seat. Pinch to zoom' : 'Click a seat. Scroll to zoom', seat: 'Your view on the road. Drag to look around' }[v];
  $('#aisle').hidden = v !== 'inside';
  const d = $('#decks'); d.hidden = v !== 'plan' || decks().length < 2;
  d.innerHTML = (['lower', 'upper'] as Deck[]).map((k) => `<button data-deck="${k}" aria-pressed="${stage?.deck === k}">${k === 'lower' ? 'Lower' : 'Upper'} deck</button>`).join('');
}

function choose(p: Place) {
  const r = booking.toggle(p);
  if (r === 'taken') toast(p.status === 'female' ? `${p.label} is booked by a woman passenger` : `${p.label} is already taken`);
  if (r === 'full') toast(`You can pick up to ${MAX_SEATS} seats`);
  if (r === 'added') toast(`${p.label} is yours for 10 minutes`);
  step = 'seats'; paint(); render();
}

const clock = () => { const s = booking.secondsLeft(); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

function seatButton(p: Place) {
  const on = booking.selected.includes(p), free = p.status === 'free';
  return `<button class="s ${p.kind} ${free ? '' : p.status}" style="grid-column:${p.col + 1 + (p.col > 1 ? 1 : 0)};grid-row:${p.row + 1}" data-seat="${p.id}" aria-pressed="${on}" ${free ? '' : 'disabled'} aria-label="${p.label}, ${p.kind}, ${free ? taka(p.price) : p.status === 'female' ? 'booked by a woman' : 'taken'}">${p.label}</button>`;
}

function seatsStep() {
  const c = booking.coach, sel = booking.selected;
  return `<div class="body"><h1>Dhaka to Teknaf</h1><p class="sub">Pick a coach, then a seat in 3D or below.</p>
  ${coaches.map((k) => `<button class="coach" style="--c:${k.paint}" data-coach="${k.id}" aria-pressed="${k === c}"><i></i><b>${k.name}</b><em>from ${taka(Math.min(...k.places.map((p) => p.price)))}</em><span>${k.note}</span><em><span>${k.date}, ${k.time}</span></em></button>`).join('')}
  <div class="map"><h2>${booking.left} of ${c.places.length} seats left</h2>
  <p class="key"><span><i></i>Free</span><span><i style="background:var(--sun)"></i>Yours</span><span><i style="background:var(--grey)"></i>Taken</span><span><i style="background:var(--pink)"></i>Woman passenger</span></p>
  ${decks().map((d) => `<div class="deckname">${decks().length > 1 ? (d === 'lower' ? 'Lower deck' : 'Upper deck') : 'Front of bus'}</div><div class="grid">${c.places.filter((p) => p.deck === d).map(seatButton).join('')}</div>`).join('')}
  <label class="check"><input type="checkbox" id="sim" ${simulate ? 'checked' : ''}>Simulate other passengers booking</label>
  <p class="note">Practice version. Fares, coaches and times are samples, and no ticket is really sold.</p></div></div>
  <div class="foot">${sel.length ? `<div class="chips">${sel.map((p) => `<button data-sit="${p.id}">Sit in ${p.label}</button>`).join('')}</div>` : ''}
  <div class="sum"><span>${sel.length ? `${sel.length} seat${sel.length > 1 ? 's' : ''} <span class="hold">held <span id="clock">${clock()}</span></span>` : 'No seat picked yet'}</span><b>${taka(booking.total)}</b></div>
  <button class="go" data-do="details" ${sel.length ? '' : 'disabled'}>Continue</button></div>`;
}
function detailsStep() {
  return `<div class="body"><button class="plain" data-do="seats">Back to seats</button><h1>Who is travelling?</h1>
  <label for="nm">Passenger name</label><input id="nm" autocomplete="off" value="${esc(name)}" placeholder="Name on the ticket">
  <label for="st">Boarding point</label><select id="st">${['Arambagh counter', 'Sayedabad terminal', 'Kanchpur bridge'].map((s) => `<option ${s === stop ? 'selected' : ''}>${s}</option>`).join('')}</select>
  <div style="margin-top:18px">${booking.selected.map((p) => `<div class="row"><span>${booking.coach.name}, ${p.kind} ${p.label}</span><b>${taka(p.price)}</b></div>`).join('')}</div>
  <p class="note">bKash, Nagad and card payment go here. In this practice version nothing is charged.</p></div>
  <div class="foot"><div class="sum"><span class="hold">Held <span id="clock">${clock()}</span></span><b>${taka(booking.total)}</b></div><button class="go" data-do="confirm">Confirm practice booking</button></div>`;
}
function ticketStep() {
  const t = issued!, c = booking.coach;
  return `<div class="body"><h1>You're on board</h1><p class="sub">Watch the bus leave the stand.</p>
  <div class="ticket"><div class="big">Dhaka to Teknaf</div><hr><dl><div><dt>Passenger</dt><dd>${esc(name || 'Passenger')}</dd></div><div><dt>Seats</dt><dd>${t.seats.map((p) => p.label).join(', ')}</dd></div><div><dt>Coach</dt><dd>${c.name}</dd></div><div><dt>Leaves</dt><dd>${c.date}, ${c.time}</dd></div><div><dt>Board at</dt><dd>${stop}</dd></div><div><dt>Fare</dt><dd>${taka(t.total)}</dd></div></dl><hr>Sample ${t.code}. Not valid for travel.</div></div>
  <div class="foot"><button class="go" data-do="again">Book another trip</button></div>`;
}
function render() {
  const top = panel.scrollTop, focus = (document.activeElement as HTMLElement)?.dataset?.seat;
  panel.innerHTML = step === 'seats' ? seatsStep() : step === 'details' ? detailsStep() : ticketStep();
  panel.scrollTop = step === 'seats' ? top : 0;
  if (focus) panel.querySelector<HTMLElement>(`[data-seat="${focus}"]`)?.focus({ preventScroll: true });
}

function loadCoach(id: string) {
  booking = new Booking(coaches.find((c) => c.id === id)!); hover = null; step = 'seats'; simulated = 0;
  stage?.load(booking.coach); paint(); controls(); render();
}

document.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!b) return;
  const d = b.dataset, find = (id: string) => booking.coach.places.find((p) => p.id === id)!;
  if (d.view) view(d.view as View);
  if (d.deck) { stage?.setDeck(d.deck as Deck); controls(); }
  if (d.coach && d.coach !== booking.coach.id) loadCoach(d.coach);
  if (d.seat) { choose(find(d.seat)); }
  if (d.sit) view('seat', find(d.sit));
  if (d.do === 'details' || d.do === 'seats') { step = d.do; render(); }
  if (d.do === 'again') loadCoach(booking.coach.id);
  if (d.do === 'confirm') {
    const total = booking.total; issued = { seats: booking.confirm(), total, code: 'TS-' + Math.random().toString(36).slice(2, 7).toUpperCase() };
    step = 'ticket'; paint(); stage?.depart(); controls(); render();
  }
});
panel.addEventListener('input', (e) => { const t = e.target as HTMLInputElement; if (t.id === 'nm') name = t.value; if (t.id === 'st') stop = t.value; if (t.id === 'sim') simulate = t.checked; });
for (const b of document.querySelectorAll<HTMLElement>('#aisle button')) {
  b.addEventListener('pointerdown', () => stage?.stride(+b.dataset.w!));
  for (const k of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(k, () => stage?.stride(0));
}
addEventListener('keydown', (e) => { if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return; if (e.key === 'ArrowUp') stage?.stride(1); if (e.key === 'ArrowDown') stage?.stride(-1); if (e.key === 'Escape' && stage?.view === 'seat') view('inside'); });
addEventListener('keyup', () => stage?.stride(0));

$('#modes').innerHTML = `<button aria-current="true">Bus</button>` + ['Train', 'Plane', 'Launch'].map((m) => `<button disabled>${m}<small>later</small></button>`).join('');
render();

setInterval(() => {
  if (booking.expire()) { toast('Your seat hold ran out'); if (step === 'details') step = 'seats'; paint(); render(); }
  const c = $('#clock'); if (c) c.textContent = clock();
}, 1000);

async function start() {
  try { await Promise.race([Promise.all([document.fonts.load('700 40px "Baloo Da 2"', 'টিকিট A'), document.fonts.load('600 40px "Hind Siliguri"', 'A')]), new Promise((r) => setTimeout(r, 1500))]); } catch { /* system fonts are fine */ }
  try {
    stage = new Stage($('#stage'));
    stage.load(booking.coach);
  } catch { stage = null; $('#loading').textContent = '3D is not available in this browser. You can still pick seats from the list.'; $('#views').hidden = true; return; }
  $('#loading').remove();
  stage.onPick = choose;
  stage.onHover = (p) => { if (p !== hover) { hover = p; paint(); $('#hint').textContent = p ? `${p.label}, ${p.status === 'free' ? taka(p.price) : 'taken'}` : $('#hint').textContent; if (!p) controls(); } };
  stage.onBoard = () => {
    const free = booking.coach.places.filter((p) => p.status === 'free' && !booking.selected.includes(p));
    if (!simulate || step !== 'seats' || simulated >= 8 || !free.length) return;
    const p = free[Math.floor(Math.random() * free.length)]; p.status = 'taken'; simulated++;
    toast(`Simulated passenger boarded: seat ${p.label}`); paint(); render();
  };
  paint(); controls();
}
start();
