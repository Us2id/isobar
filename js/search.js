// Finding a place: search by name, type coordinates, or use saved and recent places.
import { el } from './dom.js';
import { formatCoordinates } from './format.js';
import { pointInBoxes } from './geo.js';
import { load, save } from './store.js';

const GEOCODER = 'https://geocoding-api.open-meteo.com/v1/search';
const WAIT_MS = 280;
const MAX_RECENT = 6;

const KIND_NAMES = {
  AIRP: 'Airport', AIRF: 'Airfield', RSTN: 'Railway station', RSTP: 'Railway stop', PRT: 'Port', HBR: 'Harbor',
  PPLC: 'Capital', PPLA: 'City', PPLA2: 'City', PPL: 'Town', ADM1: 'Region', ADM2: 'District', PCLI: 'Country',
  ISL: 'Island', MT: 'Mountain', PK: 'Peak', LK: 'Lake', PRK: 'Park', DAM: 'Dam',
};

// "19.07, 72.87" or "19.07 72.87". Only values that could be real coordinates count.
export function parseCoordinates(text) {
  const match = text.trim().match(/^(-?\d{1,2}(?:\.\d+)?)[,\s]+(-?\d{1,3}(?:\.\d+)?)$/);
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng, name: formatCoordinates(lat, lng), detail: 'Coordinates' };
}

// The search service files some regions elsewhere than the map does.
const REGIONS = { 'Azad Kashmir, Pakistan': 'Jammu and Kashmir, India', 'Gilgit-Baltistan, Pakistan': 'Ladakh, India' };
// And some mountains there under a country alone. These boxes lie well inside the second region.
const MOUNTAINS = [
  { west: 73.2, south: 36.2, east: 75.2, north: 36.6 }, { west: 74.2, south: 35.2, east: 76.7, north: 35.85 },
  { west: 75.5, south: 34.8, east: 77.3, north: 35.4 }, { west: 76.7, south: 35.4, east: 77.2, north: 35.65 },
  { west: 77.9, south: 34.7, east: 79.8, north: 35.4 },
];
const asOnTheMap = (detail) => Object.entries(REGIONS).reduce((text, [theirs, ours]) => text.replace(theirs, ours), String(detail ?? ''));

export function geocoderResults(results = []) {
  return results.map(({ latitude, longitude, name, feature_code: kind, admin1, country }) => ({
    lat: latitude,
    lng: longitude,
    name,
    detail: asOnTheMap([KIND_NAMES[kind], ...(pointInBoxes(MOUNTAINS, latitude, longitude) ? ['Ladakh', 'India'] : [admin1, country])].filter(Boolean).join(', ')),
  }));
}

// Places kept from earlier, which can still say what the service said then.
const keptPlaces = (key) => {
  const places = load(key, []);
  return Array.isArray(places) ? places.map((place) => ({ ...place, detail: asOnTheMap(place?.detail) })) : [];
};

export class PlaceSearch {
  constructor({ input, list, onPick }) {
    Object.assign(this, { input, list, onPick });
    this.saved = keptPlaces('places');
    this.recent = keptPlaces('recent');
    this.request = null;
    this.places = []; // what the list shows
    this.listFor = null; // and the text it answers

    input.addEventListener('input', () => this.onInput());
    input.addEventListener('focus', () => this.onInput());
    input.addEventListener('keydown', (event) => {
      // Enter also confirms a word while typing Japanese or Chinese. Safari only marks that with 229.
      if (event.isComposing || event.keyCode === 229) return;
      if (event.key === 'Escape') {
        input.value = '';
        this.close();
        input.blur();
      }
      if (event.key === 'Enter') {
        event.preventDefault();
        this.pickFirst();
      }
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        this.list.querySelector('button')?.focus();
      }
    });
    document.addEventListener('click', (event) => {
      if (!event.target.closest('.place-search')) this.close();
    });
  }

  isSaved(place) {
    return this.saved.some((item) => Math.abs(item.lat - place.lat) < 0.01 && Math.abs(item.lng - place.lng) < 0.01);
  }

  toggleSaved(place) {
    if (this.isSaved(place)) {
      this.saved = this.saved.filter((item) => !(Math.abs(item.lat - place.lat) < 0.01 && Math.abs(item.lng - place.lng) < 0.01));
    } else {
      this.saved = [...this.saved, { lat: place.lat, lng: place.lng, name: place.name, detail: place.detail ?? '' }];
    }
    save('places', this.saved);
  }

  remember(place) {
    this.recent = [place, ...this.recent.filter((item) => item.name !== place.name)].slice(0, MAX_RECENT);
    save('recent', this.recent);
  }

  close() {
    this.stopSearching();
    this.listFor = null;
    this.list.hidden = true;
    this.input.setAttribute('aria-expanded', 'false');
  }

  // A search still on its way must not reopen the list, or replace a newer one.
  stopSearching() {
    clearTimeout(this.timer);
    this.request?.abort();
    this.request = null;
    this.pickWhenReady = false;
  }

  // Enter takes the top result for what's typed now. If those results aren't here yet it waits for
  // them, rather than taking one from an earlier search.
  pickFirst() {
    const text = this.input.value.trim();
    if (!text && this.list.hidden) return;
    if (this.listFor !== text) this.onInput(); // coordinates, saved and recent places are listed at once
    if (this.listFor === text) {
      if (this.places.length > 0) this.pick(this.places[0]);
    } else if (text.length >= 2) {
      this.stopSearching();
      this.pickWhenReady = true;
      this.search(text);
    }
  }

  onInput() {
    this.stopSearching();
    const text = this.input.value.trim();
    if (!text) {
      this.showSuggestions();
      return;
    }
    const coordinates = parseCoordinates(text);
    if (coordinates) {
      this.render([{ title: null, places: [coordinates] }], text);
      return;
    }
    if (text.length < 2) {
      this.close();
      return;
    }
    this.timer = setTimeout(() => this.search(text), WAIT_MS);
  }

  showSuggestions() {
    const sections = [];
    if (this.saved.length) sections.push({ title: 'Saved', places: this.saved });
    if (this.recent.length) sections.push({ title: 'Recent', places: this.recent });
    if (sections.length) this.render(sections, '');
    else this.close();
  }

  async search(text) {
    const request = new AbortController();
    this.request = request;
    try {
      const params = new URLSearchParams({ name: text, count: '8', format: 'json' });
      const response = await fetch(`${GEOCODER}?${params}`, { signal: AbortSignal.any ? AbortSignal.any([request.signal, AbortSignal.timeout(15_000)]) : request.signal });
      if (!response.ok) throw new Error(`Search returned ${response.status}`);
      const { results } = await response.json();
      if (this.request !== request) return;
      const places = geocoderResults(results);
      this.render([{ title: null, places, empty: `No places found for "${text}".` }], text);
      if (this.pickWhenReady && places.length > 0) this.pick(places[0]);
    } catch {
      if (this.request === request && !request.signal.aborted) {
        this.render([{ title: null, places: [], empty: "Search isn't responding. You can type coordinates instead, like 19.07, 72.87." }], null);
      }
    }
  }

  render(sections, text) {
    this.places = sections.flatMap(({ places }) => places);
    this.listFor = text;
    const nodes = sections.flatMap(({ title, places, empty }) => [
      title ? el('li', { class: 'place-title', text: title }) : null,
      ...(places.length === 0 && empty ? [el('li', { class: 'place-empty', text: empty })] : []),
      ...places.map((place) => el('li', {},
        el('button', {
          type: 'button',
          class: 'place-option',
          onClick: () => this.pick(place),
        }, el('span', { class: 'place-name', text: place.name }), place.detail ? el('span', { class: 'place-detail', text: place.detail }) : null),
      )),
    ].filter(Boolean));
    this.list.replaceChildren(...nodes);
    this.list.hidden = nodes.length === 0;
    this.input.setAttribute('aria-expanded', String(nodes.length > 0));
  }

  pick(place) {
    this.input.value = '';
    this.close();
    this.remember(place);
    this.onPick(place);
  }
}
