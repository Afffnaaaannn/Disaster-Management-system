import { MapContainer, TileLayer, Marker, Popup, Circle } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Incident, SEVERITY_COLOR } from "@/data/mock";
import { useMemo, useRef, useEffect } from "react";

// Fix for Leaflet marker icons in development
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",
  iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
});

interface IncidentMapProps {
  incidents: Incident[];
  onSelect: (i: Incident) => void;
  selectedId?: string;
}

const makeIcon = (severity: Incident["severity"], pulse: boolean) => {
  if (severity === "critical") {
    const html = `
      <div style="position:relative;width:28px;height:36px;">
        ${pulse ? `<span style="position:absolute;top:0;left:2px;width:24px;height:24px;border-radius:9999px;background:#ef4444;opacity:0.35;animation:ping-soft 1.8s cubic-bezier(0,0,0.2,1) infinite;"></span>` : ""}
        <svg viewBox="0 0 28 36" xmlns="http://www.w3.org/2000/svg" style="width:28px;height:36px;filter:drop-shadow(0 2px 4px rgba(0,0,0,0.5));">
          <path d="M14 1C8.477 1 4 5.477 4 11c0 7.18 10 24 10 24s10-16.82 10-24c0-5.523-4.477-10-10-10z" fill="#ef4444" stroke="white" stroke-width="1.5"/>
          <circle cx="14" cy="11" r="4" fill="white"/>
        </svg>
      </div>
    `;
    return L.divIcon({
      html,
      className: "incident-marker",
      iconSize: [28, 36],
      iconAnchor: [14, 36],
    });
  }

  const color = SEVERITY_COLOR[severity];
  const html = `
    <div style="position:relative;width:24px;height:24px;">
      ${pulse ? `<span style="position:absolute;inset:0;border-radius:9999px;background:${color};opacity:0.45;animation:ping-soft 1.8s cubic-bezier(0,0,0.2,1) infinite;"></span>` : ""}
      <span style="position:absolute;inset:4px;border-radius:9999px;background:${color};border:2px solid white;box-shadow:0 0 12px ${color};"></span>
    </div>
  `;
  return L.divIcon({
    html,
    className: "incident-marker",
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });
};

export function IncidentMap({ incidents, onSelect, selectedId }: IncidentMapProps) {
  // Centered on Karachi, Pakistan
  const center = useMemo<[number, number]>(() => [24.8607, 67.0011], []);
  const mapRef = useRef<any>(null);
  
  // Cleanup map on unmount
  useEffect(() => {
    return () => {
      if (mapRef.current) {
        try {
          mapRef.current.remove();
        } catch (e) {
          // Ignore cleanup errors
        }
      }
    };
  }, []);

  return (
    <div
      className="relative w-full overflow-hidden rounded-lg border border-border"
      style={{ height: '100%', minHeight: 480 }}
    >
      <MapContainer
        ref={mapRef}
        center={center}
        zoom={11}
        scrollWheelZoom
        style={{ height: '100%', width: '100%', minHeight: 480 }}
        attributionControl={false}
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; OpenStreetMap'
        />
        {incidents.map((i) => (
          <Marker
            key={i.id}
            position={[i.lat, i.lng]}
            icon={makeIcon(i.severity, i.severity === "critical" && i.status !== "resolved")}
            eventHandlers={{ click: () => onSelect(i) }}
          >
            <Popup>
              <div className="text-xs">
                <div className="font-semibold">{i.title}</div>
                <div className="opacity-70">{i.address}</div>
              </div>
            </Popup>
          </Marker>
        ))}
        {selectedId &&
          incidents
            .filter((i) => i.id === selectedId)
            .map((i) => (
              <Circle
                key={`c-${i.id}`}
                center={[i.lat, i.lng]}
                radius={500}
                pathOptions={{ color: SEVERITY_COLOR[i.severity], fillOpacity: 0.08 }}
              />
            ))}
      </MapContainer>

      {/* Legend */}
      <div className="absolute bottom-3 left-3 z-[400] panel-elevated px-3 py-2 text-[10px] uppercase tracking-widest font-mono space-y-1">
        <div className="text-muted-foreground mb-1">Severity</div>
        {(["critical", "high", "medium", "low"] as const).map((s) => (
          <div key={s} className="flex items-center gap-2">
            <span
              className="h-2.5 w-2.5 rounded-full border border-white/80"
              style={{ background: SEVERITY_COLOR[s] }}
            />
            <span className="capitalize">{s}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
