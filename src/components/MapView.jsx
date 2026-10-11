import React, { useMemo, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import { MapPin, Video, Link2, GraduationCap } from "lucide-react";
import { cn } from "@/lib/utils";
import { lookupCampusVenue } from "@/lib/venues";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function makeIcon(color, label) {
  return L.divIcon({
    className: "",
    html: `<div style="background:${color};width:26px;height:26px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center"><span style="transform:rotate(45deg);color:#fff;font-size:13px;font-weight:700">${label}</span></div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 26],
    popupAnchor: [0, -24],
  });
}

const KIND_ICONS = {
  event: makeIcon("#3b82f6", "E"),
  application: makeIcon("#a855f7", "A"),
  signup: makeIcon("#f59e0b", "S"),
  announcement: makeIcon("#64748b", "N"),
};
const classIcon = makeIcon("#10b981", "C");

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

// Auto-fit the map to show all markers. Falls back to the default center
// when there are no markers or a single marker (keep default zoom).
function FitBounds({ positions }) {
  const map = useMap();
  React.useEffect(() => {
    if (positions.length === 0) return;
    if (positions.length === 1) {
      map.setView(positions[0], 15, { animate: true });
      return;
    }
    const bounds = L.latLngBounds(positions);
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 16 });
  }, [map, positions]);
  return null;
}

export default function MapView({ opportunities, classes = [], selectedId, onSelect }) {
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

  // Resolve class text locations to coordinates via the campus venue registry
  const mappedClasses = useMemo(() => {
    return classes
      .map((c) => {
        const venue = lookupCampusVenue(c.location);
        if (!venue) return null;
        return { ...c, _lat: venue.latitude, _lng: venue.longitude, _venue: venue.venue_name };
      })
      .filter(Boolean);
  }, [classes]);

  const unmappedClasses = useMemo(() => {
    return classes.filter((c) => !lookupCampusVenue(c.location));
  }, [classes]);

  const selected = mapped.find((o) => o.id === selectedId);

  React.useEffect(() => {
    if (selected) setFlyTo([selected.location.latitude, selected.location.longitude]);
  }, [selectedId]);

  // All marker positions, for auto-fitting the map
  const allPositions = useMemo(() => [
    ...mapped.map((o) => [o.location.latitude, o.location.longitude]),
    ...mappedClasses.map((c) => [c._lat, c._lng]),
  ], [mapped, mappedClasses]);

  if (tilesFailed) {
    return (
      <div className="space-y-4">
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-700">
          Map tiles unavailable. Showing the venue list instead.
        </div>
        <VenueList mapped={mapped} unmapped={unmapped} onSelect={onSelect} mappedClasses={mappedClasses} unmappedClasses={unmappedClasses} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className={cn("lg:col-span-2 rounded-xl overflow-hidden border border-slate-200 h-[400px] sm:h-[500px] relative", isDark && "dark-map")}>
          <MapContainer center={DEFAULT_CENTER} zoom={15} className="w-full h-full" scrollWheelZoom={false}>
            <Recenter center={flyTo} />
            <ResizeMap />
            <FitBounds positions={allPositions} />
            <TileLayer
              url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}"
              attribution='&copy; Esri, Maxar, Earthstar Geographics'
              eventHandlers={{ error: () => setTilesFailed(true) }}
            />
            {mapped.map((o) => (
              <Marker
                key={o.id}
                position={[o.location.latitude, o.location.longitude]}
                icon={KIND_ICONS[o.kind] || KIND_ICONS.announcement}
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
            {mappedClasses.map((c) => (
              <Marker
                key={`cls-${c.id}`}
                position={[c._lat, c._lng]}
                icon={classIcon}
              >
                <Popup>
                  <div className="min-w-[180px]">
                    <p className="font-semibold text-sm">{c.course_name}</p>
                    <p className="text-xs text-slate-500">{DAY_LABELS[c.day_of_week]} {c.start_time}–{c.end_time}</p>
                    {c._venue && <p className="text-xs text-slate-500">{c._venue}</p>}
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
          <div className="absolute bottom-3 left-3 z-[1000] bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs space-y-1 shadow-md pointer-events-none">
            <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-blue-500" /> Event</div>
            <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-purple-500" /> Application</div>
            <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-amber-500" /> Sign-up</div>
            <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-slate-500" /> Announcement</div>
            <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-emerald-500" /> Class</div>
          </div>
        </div>
        <div className="space-y-3">
          <VenueList mapped={mapped} unmapped={unmapped} onSelect={onSelect} selectedId={selectedId} mappedClasses={mappedClasses} unmappedClasses={unmappedClasses} />
        </div>
      </div>
    </div>
  );
}

function VenueList({ mapped, unmapped, onSelect, selectedId, mappedClasses = [], unmappedClasses = [] }) {
  return (
    <div className="space-y-3 max-h-[500px] overflow-y-auto">
      {mappedClasses.length > 0 && (
        <div>
          <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-2">Classes ({mappedClasses.length})</p>
          <div className="space-y-1.5">
            {mappedClasses.map((c) => (
              <div
                key={`cls-${c.id}`}
                className="w-full flex items-start gap-2 p-2.5 rounded-lg text-left border border-slate-200"
              >
                <GraduationCap className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">{c.course_name}</p>
                  <p className="text-xs text-slate-500">{DAY_LABELS[c.day_of_week]} {c.start_time}–{c.end_time} · {c._venue}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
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