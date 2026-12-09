import { createEffect, onCleanup, onMount } from 'solid-js';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

/** Supplier map. Tiles: OpenStreetMap-derived CARTO dark basemap (no API key needed; attribution shown). */
export default function SupplierMap(p: { items: any[]; center: { lat: number; lng: number }; onSelect: (b: any) => void; onMove?: (c: { lat: number; lng: number }) => void }) {
  let el!: HTMLDivElement; let map: L.Map; let layer: L.LayerGroup;
  const pin = L.divIcon({ className: '', html: '<svg width="30" height="38" viewBox="0 0 24 30"><path d="M12 0C5.9 0 1 4.8 1 10.8 1 19 12 30 12 30s11-11 11-19.2C23 4.8 18.1 0 12 0Z" fill="#fdb913" stroke="#0a1730" stroke-width="1.5"/><circle cx="12" cy="10.8" r="4" fill="#0a1730"/></svg>', iconSize: [30, 38], iconAnchor: [15, 38] });
  onMount(() => {
    map = L.map(el, { zoomControl: false, attributionControl: true }).setView([p.center.lat, p.center.lng], 12);
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', { attribution: '© OpenStreetMap contributors © CARTO', maxZoom: 19, subdomains: 'abcd' }).addTo(map);
    layer = L.layerGroup().addTo(map);
    map.on('moveend', () => { const c = map.getCenter(); p.onMove?.({ lat: c.lat, lng: c.lng }); });
    setTimeout(() => map.invalidateSize(), 50);
  });
  createEffect(() => {
    const items = p.items; if (!layer) return;
    layer.clearLayers();
    for (const b of items) if (b.lat != null && b.lng != null) L.marker([b.lat, b.lng], { icon: pin, title: b.name, alt: b.name }).on('click', () => p.onSelect(b)).addTo(layer);
  });
  createEffect(() => { const c = p.center; if (map) map.setView([c.lat, c.lng], map.getZoom()); });
  onCleanup(() => map?.remove());
  return <div ref={el} class="size-full" role="application" aria-label="Map of suppliers" />;
}
