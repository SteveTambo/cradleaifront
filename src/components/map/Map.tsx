// Map.js or wherever your Map component is defined
import React, { useEffect } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

import { MapContainer, TileLayer, useMap } from "react-leaflet";
import "./map.scss";
import Pin from "../pin/Pin";
import { getCoords, resolveMapView, DEFAULT_CENTER, DEFAULT_ZOOM, SINGLE_ITEM_ZOOM, SEARCH_LOCATION_ZOOM } from "./mapUtils";

// Fix for missing marker icons in Leaflet
import iconRetinaUrl from "leaflet/dist/images/marker-icon-2x.png";
import iconUrl from "leaflet/dist/images/marker-icon.png";
import shadowUrl from "leaflet/dist/images/marker-shadow.png";

delete L.Icon.Default.prototype._getIconUrl;

L.Icon.Default.mergeOptions({
  iconRetinaUrl,
  iconUrl,
  shadowUrl,
});

// MapContainer's `center`/`zoom` props are only honored on the very first
// render -- react-leaflet does not keep the view in sync with them after
// that. Without this, searching a new area (or opening a listing) updates
// the pins but leaves the map staring at wherever it happened to be
// before. This lives inside MapContainer purely so it can reach the
// underlying map instance via useMap() and drive it imperatively whenever
// the result set (or the searched-for location) changes.
//
// `searchLocation` is the geocoded center of whatever the user searched
// for (e.g. "Cape Town" -> Cape Town's coordinates). It matters most when
// there are zero matching pins: without it the map had nothing to go on
// and silently fell back to the default Nairobi view, so searching e.g.
// Lagos or San Francisco looked like it did nothing.
function ChangeMapView({ items, searchLocation }) {
  const map = useMap();

  useEffect(() => {
    const view = resolveMapView(items, searchLocation);

    // Leaflet computes flyTo/flyToBounds destinations from the container's
    // current pixel size. If this effect runs before the container has
    // actually been laid out to its final size (a real gap on Android's
    // WebView, where layout/paint can lag a render by a frame or more --
    // this crashed with "Invalid LatLng object: (NaN, NaN)" there), that
    // math divides against a zero-size container and produces NaN, which
    // Leaflet then throws on rather than silently ignoring. invalidateSize
    // forces Leaflet to re-measure the real DOM size right before we use
    // it, which is the standard fix for "map used before it was sized".
    //
    // Everything here is wrapped in one try/catch as a backstop: uncaught,
    // an error in this effect propagates up to the nearest error boundary
    // -- which here is <Await>'s errorElement in listPage.jsx, so a purely
    // cosmetic fly-animation failure was showing users "Map data didn't
    // load" even though the listings themselves loaded fine.
    try {
      map.invalidateSize();
      const { x, y } = map.getSize();
      if (x === 0 || y === 0) {
        // Still not laid out (e.g. this tab/panel isn't visible yet). Bail
        // out for this run -- the effect re-runs on the next items/
        // searchLocation change, and by then the container has virtually
        // always settled.
        return;
      }

      if (view.type === "bounds") {
        // Multiple results: fit (and pan to) a bounding box that contains
        // every pin, instead of just re-centering on the first/last one.
        const bounds = L.latLngBounds(view.bounds);
        map.flyToBounds(bounds, { padding: [50, 50], duration: 0.75 });
        return;
      }

      map.flyTo(view.center, view.zoom, { duration: 0.75 });
    } catch (err) {
      console.warn("Map view update skipped:", err);
    }
  }, [items, searchLocation, map]);

  return null;
}

function Map({ items, searchLocation }) {
  const singleItemCoords = items.length === 1 ? getCoords(items[0]) : null;

  const initialCenter = singleItemCoords
    ? [singleItemCoords.latitude, singleItemCoords.longitude]
    : searchLocation
      ? [searchLocation.latitude, searchLocation.longitude]
      : DEFAULT_CENTER;

  const initialZoom = singleItemCoords
    ? SINGLE_ITEM_ZOOM
    : searchLocation
      ? SEARCH_LOCATION_ZOOM
      : DEFAULT_ZOOM;

  return (
    <MapContainer
      center={initialCenter}
      zoom={initialZoom}
      // Leaflet's world tiles only cover a fixed height at a given zoom
      // (unlike width, which can repeat infinitely). flyToBounds picks
      // whatever zoom is needed to fit pins spread across continents,
      // which on a wide-but-short container can go low enough that the
      // world's tile height no longer reaches the container's edges --
      // showing blank space above/below. That gap scales with container
      // size, so it's barely visible normally but turns into an obvious
      // solid-color band in fullscreen. Floor the zoom so the world tiles
      // always cover comfortably more than any real viewport height, at
      // the cost of occasionally cropping the very widest bounds.
      minZoom={3}
      scrollWheelZoom={false}
      className="map"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <ChangeMapView items={items} searchLocation={searchLocation} />
      {items.map((item) => (
        <Pin item={item} key={item.id} />
      ))}
    </MapContainer>
  );
}

export default Map;
