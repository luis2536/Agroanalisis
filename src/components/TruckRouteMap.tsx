import React, { useEffect } from 'react';
import { CircleMarker, MapContainer, Polyline, TileLayer, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import { LatLngExpression, LeafletMouseEvent } from 'leaflet';
import { ProcessEvent } from '../types';

type RoutePoint = [number, number];

interface TruckRouteMapProps {
  events: ProcessEvent[];
  origin: RoutePoint | null;
  destination: RoutePoint | null;
  selectionMode: 'origin' | 'destination';
  onSelectPoint: (point: RoutePoint) => void;
  onUseCurrentLocation: () => void;
}

const venezuelaCenter: LatLngExpression = [8.0, -66.0];

const RouteFit: React.FC<{ points: RoutePoint[] }> = ({ points }) => {
  const map = useMap();
  useEffect(() => {
    if (points.length > 1) {
      map.fitBounds(points, { padding: [32, 32], maxZoom: 10 });
    } else if (points.length === 1) {
      map.setView(points[0], 10);
    }
  }, [map, points]);
  return null;
};

const MapClickHandler: React.FC<{ onSelect: (point: RoutePoint) => void }> = ({ onSelect }) => {
  useMapEvents({
    click(event: LeafletMouseEvent) {
      onSelect([event.latlng.lat, event.latlng.lng]);
    },
  });
  return null;
};

export const TruckRouteMap: React.FC<TruckRouteMapProps> = ({
  events,
  origin,
  destination,
  selectionMode,
  onSelectPoint,
  onUseCurrentLocation,
}) => {
  const routePoints = [origin, destination].filter((point): point is RoutePoint => point !== null);
  const truckEvents = events.filter(event =>
    Number.isFinite(event.latitude) && Number.isFinite(event.longitude)
  );
  const savedRoutePoints = events.flatMap(event => [
    ...(Number.isFinite(event.originLatitude) && Number.isFinite(event.originLongitude)
      ? [[event.originLatitude!, event.originLongitude!] as RoutePoint]
      : []),
    ...(Number.isFinite(event.destinationLatitude) && Number.isFinite(event.destinationLongitude)
      ? [[event.destinationLatitude!, event.destinationLongitude!] as RoutePoint]
      : []),
  ]);
  const route = [origin, destination].filter((point): point is RoutePoint => point !== null);
  const fitPoints = routePoints.length
    ? routePoints
    : truckEvents.map(event => [event.latitude!, event.longitude!] as RoutePoint).concat(savedRoutePoints);

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <header className="flex flex-col gap-3 bg-slate-900 p-4 text-white sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-extrabold">Mapa logístico · Venezuela</h2>
          <p className="text-xs text-slate-300">OpenStreetMap · el marcador de camión representa el último GPS guardado, no seguimiento en vivo.</p>
        </div>
        <button type="button" onClick={onUseCurrentLocation} className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold hover:bg-emerald-500">
          Usar GPS actual como ubicación
        </button>
      </header>
      <div className="relative z-0 h-[380px] sm:h-[480px]">
        <MapContainer center={venezuelaCenter} zoom={5} scrollWheelZoom className="h-full w-full">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapClickHandler onSelect={onSelectPoint} />
          <RouteFit points={fitPoints} />
          {origin && <CircleMarker center={origin} radius={11} pathOptions={{ color: '#065f46', fillColor: '#34d399', fillOpacity: 0.95 }}><Tooltip permanent>Origen</Tooltip></CircleMarker>}
          {destination && <CircleMarker center={destination} radius={11} pathOptions={{ color: '#9f1239', fillColor: '#fb7185', fillOpacity: 0.95 }}><Tooltip permanent>Destino</Tooltip></CircleMarker>}
          {route.length > 1 && <Polyline positions={route} pathOptions={{ color: '#059669', weight: 5, dashArray: '9 8' }} />}
          {truckEvents.map(event => (
            <CircleMarker
              key={event.id}
              center={[event.latitude!, event.longitude!]}
              radius={9}
              pathOptions={{ color: '#1e3a8a', fillColor: '#60a5fa', fillOpacity: 0.95 }}
            >
              <Tooltip direction="top" offset={[0, -8]}>
                Camión {event.truckPlate} · Lote {event.lotNumber} · {event.stage}
              </Tooltip>
            </CircleMarker>
          ))}
          {events.flatMap(event => [
            ...(Number.isFinite(event.originLatitude) && Number.isFinite(event.originLongitude)
              ? [<CircleMarker
                  key={`${event.id}-origin`}
                  center={[event.originLatitude!, event.originLongitude!]}
                  radius={7}
                  pathOptions={{ color: '#065f46', fillColor: '#6ee7b7', fillOpacity: 0.9 }}
                >
                  <Tooltip>Origen · {event.truckPlate} · Lote {event.lotNumber}</Tooltip>
                </CircleMarker>]
              : []),
            ...(Number.isFinite(event.destinationLatitude) && Number.isFinite(event.destinationLongitude)
              ? [<CircleMarker
                  key={`${event.id}-destination`}
                  center={[event.destinationLatitude!, event.destinationLongitude!]}
                  radius={7}
                  pathOptions={{ color: '#9f1239', fillColor: '#fda4af', fillOpacity: 0.9 }}
                >
                  <Tooltip>Destino · {event.truckPlate} · Lote {event.lotNumber}</Tooltip>
                </CircleMarker>]
              : []),
          ])}
        </MapContainer>
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-2 p-3 text-xs text-slate-600">
        <span>Seleccionando en el mapa: <strong>{selectionMode === 'origin' ? 'origen' : 'destino'}</strong></span>
        <span>La línea muestra ruta directa entre puntos, no navegación vial ni telemetría continua.</span>
      </footer>
    </section>
  );
};
