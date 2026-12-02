import {useState, useEffect, useMemo, useCallback} from 'react';
import {MapContainer, TileLayer, Marker, CircleMarker, Polyline, Popup, Tooltip} from 'react-leaflet';
import L from 'leaflet';
import {
    fetchUnits,
    updateUnitLocation,
    updateUnitStatus,
    fetchIncidents,
    fetchDispatchForIncident,
    updateDispatchStatus,
    calculateOptimalRoute
} from '../api';
import type {PatrolUnit, IncidentSummary, DispatchInfo, RouteWaypoint} from '../types';
import {
    CarIcon,
    CrosshairIcon,
    RouteIcon,
    NavigationIcon,
    CheckCircleIcon,
    AlertTriangleIcon,
    ClockIcon,
    CheckIcon,
    XIcon,
    RefreshIcon
} from './Icons';

const createInMapPatrolIcon = (code: string, status: string) => {
    const isAvail = status === 'DISPONIBLE';
    const isEnCamino = status === 'EN_CAMINO';
    const isEnSitio = status === 'EN_SITIO';
    const bgColor = isEnCamino ? '#d97706' : isEnSitio ? '#2563eb' : isAvail ? '#059669' : '#64748b';

    const carSvg = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M14 16H9m10 0h3v-3.15a1 1 0 0 0-.84-.99L16 11l-2.7-3.6a1 1 0 0 0-.8-.4H7.5a1 1 0 0 0-.8.4L4 11l-5.16.86a1 1 0 0 0-.84.99V16h3"/><circle cx="6.5" cy="16.5" r="2.5"/><circle cx="16.5" cy="16.5" r="2.5"/></svg>`;

    return L.divIcon({
        className: 'patrol-gps-marker',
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

function calculateDistanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371000;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Math.round(R * c);
}

export default function PatrolView() {
    const [units, setUnits] = useState<PatrolUnit[]>([]);
    const [selectedUnitId, setSelectedUnitId] = useState<string>('');
    const [activeIncident, setActiveIncident] = useState<IncidentSummary | null>(null);
    const [activeDispatch, setActiveDispatch] = useState<DispatchInfo | null>(null);
    const [waypoints, setWaypoints] = useState<RouteWaypoint[]>([]);
    const [loading, setLoading] = useState(true);
    const [actionMsg, setActionMsg] = useState<{type: 'info' | 'success' | 'warning'; text: string} | null>(null);
    const [showCloseModal, setShowCloseModal] = useState(false);
    const [closureNotes, setClosureNotes] = useState('Intervención concluida sin novedad.');

    const loadUnits = useCallback(() => {
        fetchUnits()
            .then((list) => {
                setUnits(list);
                setSelectedUnitId((prev) => prev || (list[0]?.id ?? ''));
            })
            .catch(console.error)
            .finally(() => setLoading(false));
    }, []);

    useEffect(() => {
        const timer = setTimeout(loadUnits, 0);
        const interval = setInterval(loadUnits, 5000);
        return () => {
            clearTimeout(timer);
            clearInterval(interval);
        };
    }, [loadUnits]);

    const selectedUnit = useMemo(() => units.find((u) => u.id === selectedUnitId), [units, selectedUnitId]);

    const unitLat = selectedUnit?.latitude ?? null;
    const unitLon = selectedUnit?.longitude ?? null;
    const unitCode = selectedUnit?.code ?? '';

    const loadMission = useCallback(async () => {
        if (!selectedUnitId) return;
        try {
            const incidents = await fetchIncidents();
            const assignedIncidents = incidents.filter((i) => i.status === 'ASIGNADO' || i.status === 'EN_ATENCION');
            let foundIncident: IncidentSummary | null = null;
            let foundDispatch: DispatchInfo | null = null;

            for (const inc of assignedIncidents) {
                const disp = await fetchDispatchForIncident(inc.id);
                if (disp && disp.unitId === selectedUnitId && disp.status !== 'ATENDIDO' && disp.status !== 'RECHAZADO') {
                    foundIncident = inc;
                    foundDispatch = disp;
                    break;
                }
            }

            setActiveIncident(foundIncident);
            setActiveDispatch(foundDispatch);

            if (foundIncident && unitLat != null && unitLon != null) {
                try {
                    const route = await calculateOptimalRoute(
                        unitLat,
                        unitLon,
                        foundIncident.latitude,
                        foundIncident.longitude
                    );
                    setWaypoints(route.waypoints || []);
                } catch {
                    setWaypoints([
                        {latitude: unitLat, longitude: unitLon, name: unitCode},
                        {latitude: foundIncident.latitude, longitude: foundIncident.longitude, name: foundIncident.category}
                    ]);
                }
            } else {
                setWaypoints([]);
            }
        } catch (err) {
            console.error(err);
        }
    }, [selectedUnitId, unitLat, unitLon, unitCode]);

    useEffect(() => {
        const timer = setTimeout(() => {
            void loadMission();
        }, 0);
        const interval = setInterval(() => {
            void loadMission();
        }, 5000);
        return () => {
            clearTimeout(timer);
            clearInterval(interval);
        };
    }, [loadMission]);

    const handleStatusChange = async (newStatus: string) => {
        if (!selectedUnitId) return;
        try {
            if (activeDispatch && (newStatus === 'EN_CAMINO' || newStatus === 'EN_SITIO' || newStatus === 'RECHAZADO')) {
                await updateDispatchStatus(activeDispatch.id, newStatus);
            } else {
                await updateUnitStatus(selectedUnitId, newStatus);
            }
            setActionMsg({type: 'success', text: `Estado actualizado: ${newStatus}`});
            loadUnits();
            void loadMission();
        } catch (err: unknown) {
            setActionMsg({type: 'warning', text: `Error: ${err instanceof Error ? err.message : String(err)}`});
        }
    };

    const handleMoveGps = async (deltaLat: number, deltaLon: number) => {
        if (!selectedUnit || selectedUnit.latitude == null || selectedUnit.longitude == null) return;
        const newLat = Number((selectedUnit.latitude + deltaLat).toFixed(6));
        const newLon = Number((selectedUnit.longitude + deltaLon).toFixed(6));

        try {
            await updateUnitLocation(selectedUnit.id, newLat, newLon);
            loadUnits();
        } catch (err: unknown) {
            setActionMsg({type: 'warning', text: `Error GPS: ${err instanceof Error ? err.message : String(err)}`});
        }
    };

    const handleStepTowardsTarget = async () => {
        if (!selectedUnit || selectedUnit.latitude == null || selectedUnit.longitude == null || !activeIncident) return;
        const stepRatio = 0.4;
        const deltaLat = (activeIncident.latitude - selectedUnit.latitude) * stepRatio;
        const deltaLon = (activeIncident.longitude - selectedUnit.longitude) * stepRatio;
        const newLat = Number((selectedUnit.latitude + deltaLat).toFixed(6));
        const newLon = Number((selectedUnit.longitude + deltaLon).toFixed(6));

        try {
            await updateUnitLocation(selectedUnit.id, newLat, newLon);
            const dist = calculateDistanceMeters(newLat, newLon, activeIncident.latitude, activeIncident.longitude);
            if (dist < 40 && activeDispatch && activeDispatch.status !== 'EN_SITIO') {
                await updateDispatchStatus(activeDispatch.id, 'EN_SITIO');
                setActionMsg({type: 'success', text: 'Unidad en el lugar del incidente.'});
            } else {
                setActionMsg({type: 'info', text: `Distancia restante: ${dist} m`});
            }
            loadUnits();
            void loadMission();
        } catch (err: unknown) {
            setActionMsg({type: 'warning', text: `Error al actualizar posición: ${err instanceof Error ? err.message : String(err)}`});
        }
    };

    const handleFinalizeMission = async () => {
        if (!activeDispatch || !selectedUnitId) return;
        try {
            await updateDispatchStatus(activeDispatch.id, 'ATENDIDO', closureNotes);
            setShowCloseModal(false);
            setActiveIncident(null);
            setActiveDispatch(null);
            setWaypoints([]);
            setActionMsg({type: 'success', text: 'Atención finalizada. Unidad disponible.'});
            loadUnits();
        } catch (err: unknown) {
            setActionMsg({type: 'warning', text: `Error al finalizar: ${err instanceof Error ? err.message : String(err)}`});
        }
    };

    const missionDistance = useMemo(() => {
        if (!selectedUnit?.latitude || !selectedUnit?.longitude || !activeIncident) return null;
        return calculateDistanceMeters(
            selectedUnit.latitude,
            selectedUnit.longitude,
            activeIncident.latitude,
            activeIncident.longitude
        );
    }, [selectedUnit, activeIncident]);

    const estimatedEtaMinutes = missionDistance != null ? Math.max(1, Math.ceil(missionDistance / 500)) : null;

    const mapCenter: [number, number] = selectedUnit?.latitude && selectedUnit?.longitude
        ? [selectedUnit.latitude, selectedUnit.longitude]
        : [-6.7714, -79.8409];

    return (
        <div className="page-container patrol-container">
            <div className="patrol-header-bar">
                <div className="patrol-title-group">
                    <div className="patrol-badge-icon">
                        <CarIcon size={18} />
                    </div>
                    <div>
                        <span className="eyebrow-label">Unidad en servicio</span>
                        <h2>{selectedUnit?.code || '—'}</h2>
                    </div>
                </div>

                <div className="unit-selector-wrapper">
                    <select
                        value={selectedUnitId}
                        onChange={(e) => setSelectedUnitId(e.target.value)}
                        disabled={loading}
                        className="unit-select-input"
                        aria-label="Seleccionar unidad"
                    >
                        {units.map((u) => (
                            <option key={u.id} value={u.id}>
                                {u.code} — {u.status}
                            </option>
                        ))}
                    </select>
                    <button type="button" className="btn-icon" onClick={loadUnits} title="Actualizar">
                        <RefreshIcon size={14} />
                    </button>
                </div>
            </div>

            {actionMsg && (
                <div className={`inline-alert ${actionMsg.type === 'warning' ? 'error' : 'success'}`}>
                    {actionMsg.type === 'warning' ? <AlertTriangleIcon size={15} /> : <CheckCircleIcon size={15} />}
                    <span>{actionMsg.text}</span>
                    <button type="button" className="alert-close-btn" onClick={() => setActionMsg(null)}>
                        <XIcon size={13} />
                    </button>
                </div>
            )}

            <div className="patrol-layout">
                <div className="card patrol-map-card">
                    <div className="patrol-map-header">
                        <span className="map-title-row">
                            <CrosshairIcon size={15} />
                            <span>Posición y ruta</span>
                        </span>
                        <span className={`status-badge status-${(selectedUnit?.status || 'disponible').toLowerCase()}`}>
                            {selectedUnit?.status || 'DISPONIBLE'}
                        </span>
                    </div>

                    <div className="patrol-leaflet-wrapper">
                        <MapContainer
                            center={mapCenter}
                            zoom={15}
                            style={{height: '100%', width: '100%', background: '#f1f5f9'}}
                        >
                            <TileLayer
                                attribution="&copy; OpenStreetMap"
                                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                                maxZoom={19}
                            />

                            {selectedUnit?.latitude && selectedUnit?.longitude && (
                                <Marker
                                    position={[selectedUnit.latitude, selectedUnit.longitude]}
                                    icon={createInMapPatrolIcon(selectedUnit.code, selectedUnit.status)}
                                >
                                    <Popup>
                                        <strong>{selectedUnit.code}</strong> · {selectedUnit.status}
                                    </Popup>
                                </Marker>
                            )}

                            {activeIncident && (
                                <CircleMarker
                                    center={[activeIncident.latitude, activeIncident.longitude]}
                                    radius={11}
                                    pathOptions={{
                                        color: '#ffffff',
                                        fillColor: '#dc2626',
                                        fillOpacity: 0.9,
                                        weight: 2.5
                                    }}
                                >
                                    <Tooltip direction="top" permanent>
                                        <span style={{fontWeight: 600, fontSize: '11px'}}>
                                            {activeIncident.category}
                                        </span>
                                    </Tooltip>
                                </CircleMarker>
                            )}

                            {waypoints.length > 1 && (
                                <Polyline
                                    positions={waypoints.map((w) => [w.latitude, w.longitude])}
                                    pathOptions={{
                                        color: '#2563eb',
                                        weight: 4,
                                        dashArray: '8, 6',
                                        opacity: 0.9
                                    }}
                                />
                            )}
                        </MapContainer>
                    </div>

                    <div className="patrol-gps-bar">
                        <div className="dpad-compact">
                            <span className="dpad-label">Desplazamiento GPS</span>
                            <div className="dpad-buttons">
                                <button type="button" className="dpad-btn" onClick={() => handleMoveGps(0.001, 0)} title="Norte">N</button>
                                <button type="button" className="dpad-btn" onClick={() => handleMoveGps(-0.001, 0)} title="Sur">S</button>
                                <button type="button" className="dpad-btn" onClick={() => handleMoveGps(0, -0.001)} title="Oeste">O</button>
                                <button type="button" className="dpad-btn" onClick={() => handleMoveGps(0, 0.001)} title="Este">E</button>
                            </div>
                        </div>

                        {activeIncident && (
                            <button type="button" className="btn-step-target" onClick={handleStepTowardsTarget}>
                                <NavigationIcon size={14} />
                                <span>Avanzar hacia incidente</span>
                            </button>
                        )}
                    </div>
                </div>

                <div className="patrol-side-column">
                    {activeIncident ? (
                        <section className="card mission-card">
                            <div className="mission-head">
                                <span className="mission-pill">Asignación activa</span>
                                <span className={`status-badge status-${(activeDispatch?.status || 'asignado').toLowerCase()}`}>
                                    {activeDispatch?.status || 'ASIGNADO'}
                                </span>
                            </div>

                            <h3 className="mission-category">{activeIncident.category.replace(/_/g, ' ')}</h3>

                            <div className="detail-metrics">
                                <div className="metric-box">
                                    <span className="metric-label">
                                        <ClockIcon size={12} /> ETA
                                    </span>
                                    <span className="metric-value">
                                        {estimatedEtaMinutes != null ? `${estimatedEtaMinutes} min` : '—'}
                                    </span>
                                </div>
                                <div className="metric-box">
                                    <span className="metric-label">
                                        <RouteIcon size={12} /> Distancia
                                    </span>
                                    <span className="metric-value">
                                        {missionDistance != null ? `${missionDistance} m` : '—'}
                                    </span>
                                </div>
                            </div>

                            <div className="detail-meta">
                                <div className="meta-row">
                                    <span>Destino</span>
                                    <code>{activeIncident.latitude.toFixed(5)}, {activeIncident.longitude.toFixed(5)}</code>
                                </div>
                                {activeIncident.trustScore != null && (
                                    <div className="meta-row">
                                        <span>TrustScore</span>
                                        <strong>{activeIncident.trustScore}%</strong>
                                    </div>
                                )}
                            </div>

                            <div className="mission-actions">
                                {activeDispatch?.status === 'ASIGNADO' && (
                                    <button
                                        type="button"
                                        className="btn-primary-full"
                                        onClick={() => handleStatusChange('EN_CAMINO')}
                                    >
                                        <CheckIcon size={15} />
                                        <span>Confirmar salida (En camino)</span>
                                    </button>
                                )}

                                {(activeDispatch?.status === 'EN_CAMINO' || activeDispatch?.status === 'ASIGNADO') && (
                                    <button
                                        type="button"
                                        className="btn-amber-full"
                                        onClick={() => handleStatusChange('EN_SITIO')}
                                    >
                                        <CrosshairIcon size={15} />
                                        <span>Llegué al lugar (En sitio)</span>
                                    </button>
                                )}

                                <button
                                    type="button"
                                    className="btn-green-full"
                                    onClick={() => setShowCloseModal(true)}
                                >
                                    <CheckCircleIcon size={15} />
                                    <span>Finalizar atención</span>
                                </button>
                            </div>
                        </section>
                    ) : (
                        <section className="card">
                            <div className="card-head">
                                <h3>Sin asignación pendiente</h3>
                                <p className="card-desc">La unidad {selectedUnit?.code || ''} está lista para recibir despachos.</p>
                            </div>

                            <div className="detail-meta">
                                <div className="meta-row">
                                    <span>Estado actual</span>
                                    <strong>{selectedUnit?.status || 'DISPONIBLE'}</strong>
                                </div>
                                <div className="meta-row">
                                    <span>Posición GPS</span>
                                    <code>
                                        {selectedUnit?.latitude != null
                                            ? `${selectedUnit.latitude.toFixed(4)}, ${selectedUnit.longitude?.toFixed(4)}`
                                            : 'Sin fijar'}
                                    </code>
                                </div>
                            </div>

                            <div className="status-control-group">
                                <label>Disponibilidad</label>
                                <div className="status-btn-row">
                                    <button
                                        type="button"
                                        className={`pill-btn ${selectedUnit?.status === 'DISPONIBLE' ? 'active' : ''}`}
                                        onClick={() => handleStatusChange('DISPONIBLE')}
                                    >
                                        Disponible
                                    </button>
                                    <button
                                        type="button"
                                        className={`pill-btn ${selectedUnit?.status === 'EN_PATRULLAJE' ? 'active' : ''}`}
                                        onClick={() => handleStatusChange('EN_PATRULLAJE')}
                                    >
                                        En patrullaje
                                    </button>
                                    <button
                                        type="button"
                                        className={`pill-btn ${selectedUnit?.status === 'FUERA_SERVICIO' ? 'active' : ''}`}
                                        onClick={() => handleStatusChange('FUERA_SERVICIO')}
                                    >
                                        Fuera de servicio
                                    </button>
                                </div>
                            </div>
                        </section>
                    )}
                </div>
            </div>

            {showCloseModal && (
                <div className="modal-backdrop">
                    <div className="modal-window">
                        <div className="modal-header">
                            <h3>Cerrar intervención</h3>
                            <button type="button" className="modal-close-x" onClick={() => setShowCloseModal(false)}>
                                <XIcon size={16} />
                            </button>
                        </div>

                        <div className="modal-body">
                            <div className="form-group">
                                <label>Observaciones de cierre</label>
                                <textarea
                                    className="form-textarea"
                                    rows={3}
                                    value={closureNotes}
                                    onChange={(e) => setClosureNotes(e.target.value)}
                                />
                            </div>
                        </div>

                        <div className="modal-actions">
                            <button type="button" className="btn-cancel" onClick={() => setShowCloseModal(false)}>
                                Cancelar
                            </button>
                            <button type="button" className="btn-confirm-save" onClick={handleFinalizeMission}>
                                <CheckIcon size={15} />
                                <span>Registrar cierre</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
