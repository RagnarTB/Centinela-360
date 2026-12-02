import {useState} from 'react';
import {MapContainer, TileLayer, Marker, Popup, CircleMarker, Polyline, Tooltip} from 'react-leaflet';
import L from 'leaflet';
import type {IncidentSummary, PatrolUnit, RouteWaypoint} from '../types';
import {MoonIcon, SunIcon, RouteIcon, XIcon} from './Icons';

const CHICLAYO_CENTER: [number, number] = [-6.7714, -79.8409];

const createPatrolIcon = (code: string, status: string) => {
    const isAvail = status === 'DISPONIBLE';
    const isEnCamino = status === 'EN_CAMINO';
    const isEnSitio = status === 'EN_SITIO';
    const bgColor = isEnCamino ? '#d97706' : isEnSitio ? '#2563eb' : isAvail ? '#059669' : '#64748b';

    const carSvg = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M14 16H9m10 0h3v-3.15a1 1 0 0 0-.84-.99L16 11l-2.7-3.6a1 1 0 0 0-.8-.4H7.5a1 1 0 0 0-.8.4L4 11l-5.16.86a1 1 0 0 0-.84.99V16h3"/><circle cx="6.5" cy="16.5" r="2.5"/><circle cx="16.5" cy="16.5" r="2.5"/></svg>`;

    return L.divIcon({
        className: 'custom-patrol-marker',
        html: `
            <div style="
                background: ${bgColor};
                color: #ffffff;
                font-family: Inter, system-ui, sans-serif;
                font-size: 11px;
                font-weight: 600;
                padding: 3px 8px;
                border-radius: 999px;
                box-shadow: 0 2px 6px rgba(15, 23, 42, 0.28);
                border: 2px solid #ffffff;
                display: flex;
                align-items: center;
                gap: 4px;
                white-space: nowrap;
                transform: translate(-50%, -50%);
            ">
                ${carSvg}
                <span>${code}</span>
            </div>
        `,
        iconSize: [60, 24],
        iconAnchor: [30, 12]
    });
};

const statusColor: Record<string, string> = {
    ABIERTO: '#dc2626',
    CONFIRMADO: '#ea580c',
    ASIGNADO: '#d97706',
    EN_ATENCION: '#2563eb',
    ATENDIDO: '#059669',
    DESCARTADO: '#64748b'
};

interface Props {
    incidents: IncidentSummary[];
    units: PatrolUnit[];
    selectedId?: string | null;
    activeRoute?: {waypoints: RouteWaypoint[]; algorithm?: string; totalDistanceMeters?: number; estimatedArrivalMinutes?: number} | null;
    onSelectIncident?: (id: string) => void;
    onClearRoute?: () => void;
}

export default function MapView({incidents, units, selectedId, activeRoute, onSelectIncident, onClearRoute}: Props) {
    const [mapStyle, setMapStyle] = useState<'street' | 'dark'>('street');

    const tileUrl = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
    const attribution = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

    const routePositions: [number, number][] = activeRoute?.waypoints?.map((w) => [w.latitude, w.longitude]) || [];

    return (
        <div className={`map-view-container ${mapStyle === 'dark' ? 'tactical-dark-map' : 'street-light-map'}`}>
            <div className="map-controls-overlay">
                <div className="map-legend">
                    <span className="legend-item"><span className="legend-dot dot-open"></span>Abierto</span>
                    <span className="legend-item"><span className="legend-dot dot-assigned"></span>Asignado</span>
                    <span className="legend-item"><span className="legend-dot dot-resolved"></span>Atendido</span>
                </div>

                <div className="map-right-controls">
                    {routePositions.length > 1 && activeRoute && (
                        <div className="active-route-chip">
                            <RouteIcon size={13} />
                            <span>
                                {activeRoute.totalDistanceMeters ? `${activeRoute.totalDistanceMeters} m` : 'Ruta'}
                                {activeRoute.estimatedArrivalMinutes ? ` · ${activeRoute.estimatedArrivalMinutes} min` : ''}
                            </span>
                            {onClearRoute && (
                                <button type="button" className="chip-close" onClick={onClearRoute} title="Ocultar ruta">
                                    <XIcon size={12} />
                                </button>
                            )}
                        </div>
                    )}

                    <div className="map-style-toggle">
                        <button
                            type="button"
                            className={`map-style-btn ${mapStyle === 'street' ? 'active' : ''}`}
                            onClick={() => setMapStyle('street')}
                        >
                            <SunIcon size={13} />
                            <span>Mapa</span>
                        </button>
                        <button
                            type="button"
                            className={`map-style-btn ${mapStyle === 'dark' ? 'active' : ''}`}
                            onClick={() => setMapStyle('dark')}
                        >
                            <MoonIcon size={13} />
                            <span>Oscuro</span>
                        </button>
                    </div>
                </div>
            </div>

            <MapContainer
                center={CHICLAYO_CENTER}
                zoom={14}
                style={{height: '100%', width: '100%', background: mapStyle === 'dark' ? '#0f172a' : '#f1f5f9'}}
            >
                <TileLayer attribution={attribution} url={tileUrl} maxZoom={19} />

                {routePositions.length > 1 && (
                    <Polyline
                        positions={routePositions}
                        pathOptions={{
                            color: '#2563eb',
                            weight: 4,
                            dashArray: '8, 6',
                            lineCap: 'round',
                            opacity: 0.9
                        }}
                    >
                        <Tooltip sticky>
                            <span>Ruta óptima (A*)</span>
                        </Tooltip>
                    </Polyline>
                )}

                {incidents.map((inc) => {
                    const isSelected = selectedId === inc.id;
                    const color = statusColor[inc.status] ?? '#d97706';

                    return (
                        <CircleMarker
                            key={inc.id}
                            center={[inc.latitude, inc.longitude]}
                            radius={isSelected ? 12 : 8}
                            pathOptions={{
                                color: isSelected ? '#0f172a' : '#ffffff',
                                fillColor: color,
                                fillOpacity: 0.9,
                                weight: isSelected ? 2.5 : 2
                            }}
                            eventHandlers={{
                                click: () => onSelectIncident && onSelectIncident(inc.id)
                            }}
                        >
                            <Popup>
                                <div className="map-popup">
                                    <div className="map-popup-head">
                                        <strong>{inc.category.replace(/_/g, ' ')}</strong>
                                        <span className="map-popup-status" style={{background: color}}>{inc.status}</span>
                                    </div>
                                    <div className="map-popup-meta">
                                        Confianza: <strong>{inc.trustScore != null ? `${inc.trustScore}%` : '—'}</strong>
                                    </div>
                                    <button
                                        type="button"
                                        className="map-popup-btn"
                                        onClick={() => onSelectIncident && onSelectIncident(inc.id)}
                                    >
                                        Ver detalle
                                    </button>
                                </div>
                            </Popup>
                        </CircleMarker>
                    );
                })}

                {units.map((unit) => {
                    if (unit.latitude == null || unit.longitude == null) return null;

                    return (
                        <Marker
                            key={unit.id}
                            position={[unit.latitude, unit.longitude]}
                            icon={createPatrolIcon(unit.code, unit.status)}
                        >
                            <Popup>
                                <div className="map-popup">
                                    <strong>Unidad {unit.code}</strong>
                                    <div className="map-popup-meta">Estado: {unit.status}</div>
                                    <div className="map-popup-meta">
                                        {unit.latitude.toFixed(4)}, {unit.longitude.toFixed(4)}
                                    </div>
                                </div>
                            </Popup>
                        </Marker>
                    );
                })}
            </MapContainer>
        </div>
    );
}
