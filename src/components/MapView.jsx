import React, { useMemo, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import { MapPin, Video, Link2 } from "lucide-react";
import { cn } from "@/lib/utils";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

// Fix default marker icons in Vite
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

const DEFAULT_CENTER = [36.9979, -122.0626]; // UCSC

function Recenter({ center }) {
  const map = useMap();
  React.useEffect(() => {
    if (center) map.setView(center, 15, { animate: true });
  }, [center, map]);
  return null;
}

// Leaflet sometimes initializes before the container has its final size (e.g.
// when mounted after a loading state clears), leaving gray tiles. Invalidating
// after a tick forces a relayout so tiles render correctly.
function ResizeMap() {
  const map = useMap();
  React.useEffect(() => {
    const t = setTimeout(() => map.invalidateSize(), 200);
    return () => clearTimeout(t);
  }, [map]);
  return null;
}

export default function MapView({ opportunities, selectedId, onSelect }) {
  const [tilesFailed, setTilesFailed] = useState(false);
  const [flyTo, setFlyTo] = useState(null);
  const [isDark, setIsDark] = useState(() =>
    typeof document !== "undefined" && document.documentElement.classList.contains("dark")
  );

  React.useEffect(() => {
    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains("dark"));
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  const mapped = useMemo(() => {
    return opportunities.filter((o) => o.location && o.location.latitude && o.location.longitude);
  }, [opportunities]);

  const unmapped = useMemo(() => {
    return opportunities.filter((o) => !o.location || !o.location.latitude || !o.location.longitude);
  }, [opportunities]);

  const selected = mapped.find((o) => o.id === selectedId);

  React.useEffect(() => {
    if (selected) setFlyTo([selected.location.latitude, selected.location.longitude]);
  }, [selectedId]);

  if (tilesFailed) {
    return (
      <div className="space-y-4">
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-700">
          Map tiles unavailable. Showing the venue list instead.
        </div>
        <VenueList mapped={mapped} unmapped={unmapped} onSelect={onSelect} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-xl overflow-hidden border border-slate-200 h-[400px] sm:h-[500px]">
          <MapContainer center={DEFAULT_CENTER} zoom={15} className="w-full h-full" scrollWheelZoom={false}>
            <Recenter center={flyTo} />
            <ResizeMap />
            <TileLayer
              key={isDark ? "dark" : "light"}
              url={isDark
                ? "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
                : "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
              }
              attribution='&copy; OpenStreetMap contributors &copy; CARTO'
              eventHandlers={{ error: () => setTilesFailed(true) }}
            />
            {mapped.map((o) => (
              <Marker
                key={o.id}
                position={[o.location.latitude, o.location.longitude]}
                eventHandlers={{ click: () => onSelect(o.id) }}
              >
                <Popup>
                  <div className="min-w-[180px]">
                    <p className="font-semibold text-sm">{o.title}</p>
                    <p className="text-xs text-slate-500">{o.location.venue_name}{o.location.room ? `, ${o.location.room}` : ""}</p>
                    <button onClick={() => onSelect(o.id)} className="text-xs text-blue-600 mt-1">View details</button>
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        </div>
        <div className="space-y-3">
          <VenueList mapped={mapped} unmapped={unmapped} onSelect={onSelect} selectedId={selectedId} />
        </div>
      </div>
    </div>
  );
}

function VenueList({ mapped, unmapped, onSelect, selectedId }) {
  return (
    <div className="space-y-3 max-h-[500px] overflow-y-auto">
      {mapped.length > 0 && (
        <div>
          <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-2">Verified locations ({mapped.length})</p>
          <div className="space-y-1.5">
            {mapped.map((o) => (
              <button
                key={o.id}
                onClick={() => onSelect(o.id)}
                className={cn(
                  "w-full flex items-start gap-2 p-2.5 rounded-lg text-left border transition-colors",
                  selectedId === o.id ? "border-slate-900 bg-slate-50" : "border-slate-200 hover:bg-slate-50"
                )}
              >
                <MapPin className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">{o.title}</p>
                  <p className="text-xs text-slate-500">{o.location.venue_name}{o.location.room ? `, ${o.location.room}` : ""}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
      {unmapped.length > 0 && (
        <div>
          <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-2">
            Online / unresolved ({unmapped.length})
          </p>
          <div className="space-y-1.5">
            {unmapped.map((o) => (
              <button
                key={o.id}
                onClick={() => onSelect(o.id)}
                className={cn(
                  "w-full flex items-start gap-2 p-2.5 rounded-lg text-left border transition-colors",
                  selectedId === o.id ? "border-slate-900 bg-slate-50" : "border-slate-200 hover:bg-slate-50"
                )}
              >
                {o.location?.mode === "online" ? <Video className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" /> : <Link2 className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />}
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">{o.title}</p>
                  <p className="text-xs text-slate-500">
                    {o.location?.mode === "online" ? "Online" : o.location?.venue_name || "Location unresolved"}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
      {mapped.length === 0 && unmapped.length === 0 && (
        <p className="text-sm text-slate-400 py-8 text-center">No opportunities with location data.</p>
      )}
    </div>
  );
}