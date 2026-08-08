// Map.js or wherever your Map component is defined
import React, { useEffect } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

import { MapContainer, TileLayer, useMap } from "react-leaflet";
import "./map.scss";
import Pin from "../pin/Pin";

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

const DEFAULT_CENTER = [1.2921, 36.8219];
const DEFAULT_ZOOM = 7;
const SINGLE_ITEM_ZOOM = 13;

// MapContainer's `center`/`zoom` props are only honored on the very first
// render -- react-leaflet does not keep the view in sync with them after
// that. Without this, searching a new area updates the pins but leaves the
// map staring at wherever it happened to be before. This lives inside
// MapContainer purely so it can reach the underlying map instance via
// useMap() and drive it imperatively whenever the result set changes.
function ChangeMapView({ items }) {
  const map = useMap();

  useEffect(() => {
    const validItems = items.filter(
      (item) =>
        typeof item.latitude === "number" &&
        typeof item.longitude === "number" &&
        !Number.isNaN(item.latitude) &&
        !Number.isNaN(item.longitude),
    );

    if (validItems.length === 0) {
      map.flyTo(DEFAULT_CENTER, DEFAULT_ZOOM, { duration: 0.75 });
      return;
    }

    if (validItems.length === 1) {
      map.flyTo(
        [validItems[0].latitude, validItems[0].longitude],
        SINGLE_ITEM_ZOOM,
        { duration: 0.75 },
      );
      return;
    }

    // Multiple results: fit (and pan to) a bounding box that contains every
    // pin, instead of just re-centering on the first/last one.
    const bounds = L.latLngBounds(
      validItems.map((item) => [item.latitude, item.longitude]),
    );
    map.flyToBounds(bounds, { padding: [50, 50], duration: 0.75 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, map]);

  return null;
}

function Map({ items }) {
  return (
    <MapContainer
      center={
        items.length === 1
          ? [items[0].latitude, items[0].longitude]
          : DEFAULT_CENTER
      }
      zoom={items.length === 1 ? SINGLE_ITEM_ZOOM : DEFAULT_ZOOM}
      scrollWheelZoom={false}
      className="map"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <ChangeMapView items={items} />
      {items.map((item) => (
        <Pin item={item} key={item.id} />
      ))}
    </MapContainer>
  );
}

export default Map;
