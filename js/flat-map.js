// The flat map, drawn by Leaflet. The globe answers the same questions, so the rest of the page can work with
// either one.
import { addBasemap } from './basemap.js';
import { PANE_ORDER } from './config.js';

const LEAFLET_CREDIT = '<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>';

export class FlatMap {
  // Opens on `bounds` if there are any, and otherwise around a point.
  constructor(container, { lat, lng, zoom, bounds }, { onClick, onPointer, onDragStart, ...messages }) {
    this.container = container;
    container.hidden = false;
    const map = L.map(container, { zoomControl: false, minZoom: 2, maxZoom: 11, worldCopyJump: true });
    this.map = map;
    if (bounds) map.fitBounds(bounds, { animate: false });
    else map.setView([lat, lng], Math.min(Math.max(Math.round(zoom), map.getMinZoom()), map.getMaxZoom()), { animate: false });
    map.attributionControl.setPrefix(LEAFLET_CREDIT);
    this.creditBox = map.attributionControl.getContainer();
    L.control.zoom({ position: 'bottomright' }).addTo(map);
    PANE_ORDER.forEach((name, index) => {
      const pane = map.createPane(name);
      pane.style.zIndex = 300 + index * 5;
      pane.style.pointerEvents = name === 'clickable' ? 'auto' : 'none';
    });
    this.basemap = addBasemap(map, { labelsPane: 'labels', ...messages });
    this.spot = null;

    map.on('dragstart', onDragStart);
    map.on('click', ({ latlng }) => onClick(latlng));
    // Keyboard users can pan with the arrow keys and press Enter for the spot at the map's center.
    map.on('keypress', ({ originalEvent }) => {
      if (originalEvent.key === 'Enter' && document.activeElement === container) onClick(map.getCenter());
    });
    map.on('mousemove', ({ latlng }) => onPointer(latlng));
    map.on('mouseout', () => onPointer(null));
  }

  // What the layers draw on.
  get target() {
    return this.map;
  }

  position() {
    const { lat, lng } = this.map.getCenter();
    return { lat, lng, zoom: this.map.getZoom() };
  }

  goTo(lat, lng, minZoom) {
    this.map.setView([lat, lng], Math.max(this.map.getZoom(), minZoom));
  }

  setSpot(lat, lng) {
    if (this.spot) {
      this.spot.setLatLng([lat, lng]);
      return;
    }
    this.spot = L.marker([lat, lng], {
      icon: L.divIcon({ className: 'spot-marker', iconSize: [24, 24] }),
      interactive: false,
      keyboard: false,
    }).addTo(this.map);
  }

  clearSpot() {
    if (this.spot) this.map.removeLayer(this.spot);
    this.spot = null;
  }

  keepSpotInView(lat, lng, { top, bottom }) {
    this.map.panInside([lat, lng], { paddingTopLeft: [20, top + 20], paddingBottomRight: [20, bottom + 60] });
  }

  closePopup() {
    this.map.closePopup();
  }

  focus() {
    this.container.focus({ preventScroll: true });
  }

  remove() {
    this.basemap?.remove();
    this.map.remove();
    this.container.replaceChildren();
    this.container.hidden = true;
  }
}
