'use client';

import { useState, useMemo, useRef, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, GeoJSON, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Button } from '@/components/ui/button';

// Fix Leaflet marker icons
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

type ZoomLevel = 'world' | 'pakistan' | 'karachi' | 'islamabad';

interface City {
  name: string;
  lat: number;
  lng: number;
  zoom: number;
}

// Major cities in Pakistan
const PAKISTAN_CITIES: City[] = [
  { name: 'Karachi', lat: 24.8607, lng: 67.0011, zoom: 12 },
  { name: 'Lahore', lat: 31.5497, lng: 74.3436, zoom: 12 },
  { name: 'Islamabad', lat: 33.7294, lng: 73.1897, zoom: 12 },
  { name: 'Peshawar', lat: 34.0151, lng: 71.5249, zoom: 11 },
  { name: 'Quetta', lat: 30.1798, lng: 67.0158, zoom: 11 },
];

// Karachi sectors and areas
const KARACHI_AREAS = [
  { name: 'Clifton', lat: 24.7626, lng: 66.9934 },
  { name: 'Defence', lat: 24.7822, lng: 67.0275 },
  { name: 'Saddar', lat: 24.8445, lng: 67.0212 },
  { name: 'Gulshan-e-Iqbal', lat: 24.8906, lng: 67.1364 },
  { name: 'Bagh Ibne Qasim', lat: 24.8322, lng: 67.0322 },
  { name: 'North Nazimabad', lat: 24.9392, lng: 67.0631 },
  { name: 'Korangi', lat: 24.7958, lng: 67.2483 },
  { name: 'Malir', lat: 24.9011, lng: 67.3292 },
];

// Islamabad sectors
const ISLAMABAD_AREAS = [
  { name: 'F-8', lat: 33.7282, lng: 73.2044 },
  { name: 'F-9', lat: 33.7383, lng: 73.2148 },
  { name: 'G-5', lat: 33.7480, lng: 73.1839 },
  { name: 'G-6', lat: 33.7420, lng: 73.1750 },
  { name: 'G-7', lat: 33.7330, lng: 73.1720 },
  { name: 'G-9', lat: 33.7150, lng: 73.1650 },
  { name: 'I-8', lat: 33.7814, lng: 73.1927 },
  { name: 'I-9', lat: 33.7903, lng: 73.1997 },
];

function MapControls({
  zoomLevel,
  onZoomChange,
}: {
  zoomLevel: ZoomLevel;
  onZoomChange: (level: ZoomLevel) => void;
}) {
  const map = useMap();

  useEffect(() => {
    if (zoomLevel === 'world') {
      map.setView([20, 0], 2);
    } else if (zoomLevel === 'pakistan') {
      map.setView([30.5, 69.5], 5);
    } else if (zoomLevel === 'karachi') {
      map.setView([24.8607, 67.0011], 11);
    } else if (zoomLevel === 'islamabad') {
      map.setView([33.7294, 73.1897], 11);
    }
  }, [zoomLevel, map]);

  return null;
}

export function InteractiveGeoMap({
  incidents,
  onSelectIncident,
}: {
  incidents: any[];
  onSelectIncident: (incident: any) => void;
}) {
  const [zoomLevel, setZoomLevel] = useState<ZoomLevel>('world');
  const mapRef = useRef<any>(null);

  const markersByZoom = useMemo(() => {
    if (zoomLevel === 'world') return [];
    if (zoomLevel === 'pakistan') {
      return PAKISTAN_CITIES.map((city) => ({
        lat: city.lat,
        lng: city.lng,
        name: city.name,
        type: 'city',
      }));
    }
    if (zoomLevel === 'karachi') {
      return KARACHI_AREAS.map((area) => ({
        lat: area.lat,
        lng: area.lng,
        name: area.name,
        type: 'area',
      }));
    }
    if (zoomLevel === 'islamabad') {
      return ISLAMABAD_AREAS.map((area) => ({
        lat: area.lat,
        lng: area.lng,
        name: area.name,
        type: 'area',
      }));
    }
    return [];
  }, [zoomLevel]);

  // Filter incidents based on zoom level
  const relevantIncidents = useMemo(() => {
    if (zoomLevel === 'karachi') {
      return incidents.filter(
        (i: any) => i.lat >= 24.7 && i.lat <= 25.0 && i.lng >= 66.9 && i.lng <= 67.35
      );
    }
    if (zoomLevel === 'islamabad') {
      return incidents.filter(
        (i: any) => i.lat >= 33.6 && i.lat <= 33.85 && i.lng >= 73.1 && i.lng <= 73.3
      );
    }
    return [];
  }, [incidents, zoomLevel]);

  useEffect(() => {
    return () => {
      if (mapRef.current) {
        try {
          mapRef.current.remove();
        } catch (e) {}
      }
    };
  }, []);

  return (
    <div className="flex flex-col h-full w-full gap-2">
      <div className="flex gap-2 flex-wrap">
        <Button
          size="sm"
          variant={zoomLevel === 'world' ? 'default' : 'outline'}
          onClick={() => setZoomLevel('world')}
          className={zoomLevel === 'world' ? 'bg-blue-600 hover:bg-blue-700' : 'border-white/10'}
        >
          🌍 World
        </Button>
        <Button
          size="sm"
          variant={zoomLevel === 'pakistan' ? 'default' : 'outline'}
          onClick={() => setZoomLevel('pakistan')}
          className={zoomLevel === 'pakistan' ? 'bg-blue-600 hover:bg-blue-700' : 'border-white/10'}
        >
          🇵🇰 Pakistan Cities
        </Button>
        <Button
          size="sm"
          variant={zoomLevel === 'karachi' ? 'default' : 'outline'}
          onClick={() => setZoomLevel('karachi')}
          className={zoomLevel === 'karachi' ? 'bg-emerald-600 hover:bg-emerald-700' : 'border-white/10'}
        >
          📍 Karachi (Areas)
        </Button>
        <Button
          size="sm"
          variant={zoomLevel === 'islamabad' ? 'default' : 'outline'}
          onClick={() => setZoomLevel('islamabad')}
          className={zoomLevel === 'islamabad' ? 'bg-amber-600 hover:bg-amber-700' : 'border-white/10'}
        >
          📍 Islamabad (Sectors)
        </Button>
      </div>

      <div className="relative flex-1 rounded-lg overflow-hidden border border-white/10">
        <MapContainer
          ref={mapRef}
          center={[20, 0]}
          zoom={2}
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; OpenStreetMap contributors'
          />

          <MapControls zoomLevel={zoomLevel} onZoomChange={setZoomLevel} />

          {/* Geographic markers */}
          {markersByZoom.map((marker, idx) => (
            <Marker key={`marker-${idx}`} position={[marker.lat, marker.lng]}>
              <Popup>
                <div className="text-sm font-semibold">{marker.name}</div>
                <p className="text-xs text-muted-foreground">
                  {marker.type === 'city' ? 'Major City' : 'Area / Sector'}
                </p>
              </Popup>
            </Marker>
          ))}

          {/* Incident markers (when zoomed into cities) */}
          {relevantIncidents.map((incident: any) => (
            <Marker
              key={incident.id}
              position={[incident.lat, incident.lng]}
              icon={L.icon({
                iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
                shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
                iconSize: [25, 41],
                iconAnchor: [12, 41],
                popupAnchor: [1, -34],
                shadowSize: [41, 41],
              })}
            >
              <Popup>
                <div
                  className="cursor-pointer text-sm font-semibold hover:underline"
                  onClick={() => onSelectIncident(incident)}
                >
                  {incident.title}
                </div>
                <p className="text-xs text-muted-foreground">{incident.address}</p>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>

      <div className="text-xs text-muted-foreground px-2">
        {zoomLevel === 'world' && '🌍 Showing world map. Click a button to zoom into regions.'}
        {zoomLevel === 'pakistan' && '🇵🇰 Showing Pakistan with major cities. Click a city button to drill down.'}
        {zoomLevel === 'karachi' && `📍 Showing Karachi areas. ${relevantIncidents.length} incident(s) in view.`}
        {zoomLevel === 'islamabad' && `📍 Showing Islamabad sectors. ${relevantIncidents.length} incident(s) in view.`}
      </div>
    </div>
  );
}
