import {useState, useEffect, useMemo, useCallback} from 'react';
import {
    fetchClusteringComparison,
    calculateOptimalRoute,
    fetchUnits,
    updateUnitStatus,
    fetchNews,
    fetchAlerts,
    createNews,
    createAlert
} from '../api';
import type {
    ClusteringComparisonResponse,
    RouteResponse,
    PatrolUnit,
    IncidentSummary,
    NewsItem,
    AlertItem
} from '../types';
import {
    CarIcon,
    PlusIcon,
    NewspaperIcon,
    BellIcon,
    RouteIcon,
    HeatmapIcon,
    CheckCircleIcon,
    CheckIcon,
    XIcon,
    RefreshIcon,
    ZapIcon,
    ActivityIcon
} from './Icons';

type AdminTab = 'RESUMEN' | 'ANALISIS' | 'FLOTA' | 'COMUNICACIONES';

const CHICLAYO_ROAD_NODES = [
    {id: 'N1', name: 'Parque Principal (San José con Balta)', lat: -6.7714, lon: -79.8409},
    {id: 'N2', name: 'Plaza Elías Aguirre (San José con Elías Aguirre)', lat: -6.7705, lon: -79.8430},
    {id: 'N3', name: 'Av. Balta con Av. Bolognesi', lat: -6.7760, lon: -79.8395},
    {id: 'N4', name: 'Av. Salaverry con Av. Bolognesi', lat: -6.7775, lon: -79.8340},
    {id: 'N5', name: 'Mercado Modelo (Balta con Arica)', lat: -6.7675, lon: -79.8425},
    {id: 'N6', name: 'Hospital Las Mercedes (Luis Gonzales)', lat: -6.7730, lon: -79.8450},
    {id: 'N7', name: 'Av. Leonardo Ortiz con Av. Grau', lat: -6.7640, lon: -79.8410},
    {id: 'N8', name: 'Óvalo Santa Elena (Salida Lambayeque)', lat: -6.7580, lon: -79.8520}
];

interface StaffMember {
    id: string;
    fullName: string;
    dni: string;
    role: string;
    quadrant: string;
    shift: string;
    status: 'EN_SERVICIO' | 'DESCANSO' | 'GUARDIA';
}

const INITIAL_STAFF: StaffMember[] = [
    {id: 'ST-01', fullName: 'Carlos Ramos Torres', dni: '45892147', role: 'Conductor', quadrant: 'Cuadrante 1 — Centro', shift: 'Mañana', status: 'EN_SERVICIO'},
    {id: 'ST-02', fullName: 'María Salazar Vega', dni: '47120394', role: 'Operadora Central', quadrant: 'CECOM', shift: 'Tarde', status: 'EN_SERVICIO'},
    {id: 'ST-03', fullName: 'Jorge Mendoza Pacherres', dni: '41938472', role: 'Supervisor', quadrant: 'Cuadrante 2 — Modelo', shift: 'Mañana', status: 'EN_SERVICIO'},
    {id: 'ST-04', fullName: 'Víctor Quiñones Díaz', dni: '48201934', role: 'Motorizado', quadrant: 'Cuadrante 3 — Bolognesi', shift: 'Noche', status: 'GUARDIA'}
];

const PRESET_IMAGES = [
    {url: '/assets/patrol_serenazgo.jpg', title: 'Patrullaje'},
    {url: '/assets/cecom_control.jpg', title: 'Central CECOM'},
    {url: '/assets/patrol_team.jpg', title: 'Equipo operativo'}
];

interface Props {
    incidents: IncidentSummary[];
    units: PatrolUnit[];
    onRouteCalculated?: (route: RouteResponse | null) => void;
    onDataUpdated?: () => void;
}

export default function AdminIntelligenceView({incidents, units: propUnits, onRouteCalculated, onDataUpdated}: Props) {
    const [activeTab, setActiveTab] = useState<AdminTab>('RESUMEN');

    const [staffList, setStaffList] = useState<StaffMember[]>(INITIAL_STAFF);
    const [overrideUnits, setOverrideUnits] = useState<PatrolUnit[] | null>(null);
    const [loadingUnits, setLoadingUnits] = useState(false);
    const units = overrideUnits ?? propUnits;

    const [news, setNews] = useState<NewsItem[]>([]);
    const [alerts, setAlerts] = useState<AlertItem[]>([]);

    // Clustering
    const [kVal, setKVal] = useState(3);
    const [epsVal, setEpsVal] = useState(300);
    const [minPtsVal, setMinPtsVal] = useState(2);
    const [clusteringData, setClusteringData] = useState<ClusteringComparisonResponse | null>(null);
    const [loadingClustering, setLoadingClustering] = useState(false);

    // Ruteo A*
    const [startNodeId, setStartNodeId] = useState('N1');
    const [endNodeId, setEndNodeId] = useState('N5');
    const [routeData, setRouteData] = useState<RouteResponse | null>(null);
    const [loadingRoute, setLoadingRoute] = useState(false);

    // Modales
    const [showAgentModal, setShowAgentModal] = useState(false);
    const [showNewsModal, setShowNewsModal] = useState(false);
    const [showAlertModal, setShowAlertModal] = useState(false);

    const [newAgentName, setNewAgentName] = useState('');
    const [newAgentDni, setNewAgentDni] = useState('');
    const [newAgentRole, setNewAgentRole] = useState('Operador');
    const [newAgentQuadrant, setNewAgentQuadrant] = useState('Cuadrante 1 — Centro');
    const [newAgentShift, setNewAgentShift] = useState('Mañana');

    const [newsTitle, setNewsTitle] = useState('');
    const [newsBody, setNewsBody] = useState('');
    const [newsTag, setNewsTag] = useState<'OFICIAL' | 'PREVENTIVO' | 'INFORMATIVO'>('OFICIAL');
    const [newsImage, setNewsImage] = useState('/assets/patrol_serenazgo.jpg');

    const [alertTitle, setAlertTitle] = useState('');
    const [alertBody, setAlertBody] = useState('');
    const [alertSector, setAlertSector] = useState('Chiclayo Centro');

    const [feedbackToast, setFeedbackToast] = useState<{type: 'success' | 'info'; text: string} | null>(null);

    const loadUnitsData = useCallback(() => {
        setLoadingUnits(true);
        fetchUnits()
            .then(setOverrideUnits)
            .catch(console.error)
            .finally(() => setLoadingUnits(false));
    }, []);

    const loadComms = useCallback(() => {
        Promise.all([fetchNews(), fetchAlerts()])
            .then(([n, a]) => {
                setNews(n);
                setAlerts(a);
            })
            .catch(console.error);
    }, []);

    useEffect(() => {
        loadComms();
    }, [loadComms]);

    const showToast = (text: string, type: 'success' | 'info' = 'success') => {
        setFeedbackToast({type, text});
        setTimeout(() => setFeedbackToast(null), 3500);
    };

    // Métricas reales calculadas desde incidentes y unidades
    const liveStats = useMemo(() => {
        const active = incidents.filter((i) => i.status !== 'ATENDIDO' && i.status !== 'DESCARTADO').length;
        const attended = incidents.filter((i) => i.status === 'ATENDIDO').length;
        const availableUnits = units.filter((u) => u.status === 'DISPONIBLE').length;
        const scored = incidents.filter((i) => i.trustScore != null);
        const avgTrust = scored.length > 0
            ? scored.reduce((acc, cur) => acc + (cur.trustScore ?? 0), 0) / scored.length
            : 0;

        const byCategory: Record<string, number> = {};
        for (const inc of incidents) {
            byCategory[inc.category] = (byCategory[inc.category] || 0) + 1;
        }

        return {
            total: incidents.length,
            active,
            attended,
            availableUnits,
            totalUnits: units.length,
            avgTrust: avgTrust.toFixed(1),
            byCategory: Object.entries(byCategory).sort((a, b) => b[1] - a[1])
        };
    }, [incidents, units]);

    const handleRunClustering = () => {
        setLoadingClustering(true);
        fetchClusteringComparison(kVal, epsVal, minPtsVal)
            .then(setClusteringData)
            .catch(console.error)
            .finally(() => setLoadingClustering(false));
    };

    const handleCalculateRoute = () => {
        const start = CHICLAYO_ROAD_NODES.find((n) => n.id === startNodeId);
        const end = CHICLAYO_ROAD_NODES.find((n) => n.id === endNodeId);
        if (!start || !end) return;

        setLoadingRoute(true);
        calculateOptimalRoute(start.lat, start.lon, end.lat, end.lon)
            .then(setRouteData)
            .catch(console.error)
            .finally(() => setLoadingRoute(false));
    };

    const handleToggleUnitStatus = async (unit: PatrolUnit) => {
        const newStatus = unit.status === 'DISPONIBLE' ? 'EN_PATRULLAJE' : 'DISPONIBLE';
        try {
            await updateUnitStatus(unit.id, newStatus);
            loadUnitsData();
            if (onDataUpdated) onDataUpdated();
            showToast(`Unidad ${unit.code} → ${newStatus}`);
        } catch (err: unknown) {
            alert('Error actualizando unidad: ' + (err instanceof Error ? err.message : String(err)));
        }
    };

    const handleSaveAgent = (e: React.FormEvent) => {
        e.preventDefault();
        if (!newAgentName.trim() || !newAgentDni.trim()) return;

        const newStaff: StaffMember = {
            id: `ST-0${staffList.length + 1}`,
            fullName: newAgentName.trim(),
            dni: newAgentDni.trim(),
            role: newAgentRole,
            quadrant: newAgentQuadrant,
            shift: newAgentShift,
            status: 'EN_SERVICIO'
        };

        setStaffList([newStaff, ...staffList]);
        setShowAgentModal(false);
        setNewAgentName('');
        setNewAgentDni('');
        showToast(`Personal ${newStaff.fullName} registrado.`);
    };

    const handleSaveNews = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newsTitle.trim() || !newsBody.trim()) return;

        try {
            const fullBody = `${newsBody.trim()}\n\n[IMAGEN:${newsImage}]`;
            await createNews({title: newsTitle.trim(), body: fullBody, tag: newsTag});
            setShowNewsModal(false);
            setNewsTitle('');
            setNewsBody('');
            loadComms();
            showToast('Comunicado publicado.');
        } catch (err: unknown) {
            alert('Error al publicar: ' + (err instanceof Error ? err.message : String(err)));
        }
    };

    const handleSaveAlert = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!alertTitle.trim() || !alertBody.trim()) return;

        try {
            await createAlert({title: alertTitle.trim(), body: `Sector ${alertSector}: ${alertBody.trim()}`});
            setShowAlertModal(false);
            setAlertTitle('');
            setAlertBody('');
            loadComms();
            showToast(`Alerta emitida para ${alertSector}.`);
        } catch (err: unknown) {
            alert('Error al emitir alerta: ' + (err instanceof Error ? err.message : String(err)));
        }
    };

    return (
        <div className="page-container">
            <div className="admin-topbar">
                <div>
                    <h2>Gestión y análisis espacial</h2>
                    <p className="card-desc">Indicadores en vivo, clustering de incidentes, rutas viales y comunicaciones.</p>
                </div>

                <div className="subnav-bar">
                    <button
                        type="button"
                        className={`subnav-btn ${activeTab === 'RESUMEN' ? 'active' : ''}`}
                        onClick={() => setActiveTab('RESUMEN')}
                    >
                        <ActivityIcon size={14} />
                        <span>Resumen</span>
                    </button>
                    <button
                        type="button"
                        className={`subnav-btn ${activeTab === 'ANALISIS' ? 'active' : ''}`}
                        onClick={() => setActiveTab('ANALISIS')}
                    >
                        <HeatmapIcon size={14} />
                        <span>Clustering y Rutas</span>
                    </button>
                    <button
                        type="button"
                        className={`subnav-btn ${activeTab === 'FLOTA' ? 'active' : ''}`}
                        onClick={() => setActiveTab('FLOTA')}
                    >
                        <CarIcon size={14} />
                        <span>Flota y personal</span>
                    </button>
                    <button
                        type="button"
                        className={`subnav-btn ${activeTab === 'COMUNICACIONES' ? 'active' : ''}`}
                        onClick={() => setActiveTab('COMUNICACIONES')}
                    >
                        <NewspaperIcon size={14} />
                        <span>Comunicaciones</span>
                    </button>
                </div>
            </div>

            {feedbackToast && (
                <div className="inline-alert success" style={{marginBottom: 16}}>
                    <CheckCircleIcon size={15} />
                    <span>{feedbackToast.text}</span>
                </div>
            )}

            {activeTab === 'RESUMEN' && (
                <div className="admin-stack">
                    <div className="kpi-grid">
                        <div className="kpi-card">
                            <span className="kpi-label">Incidentes activos</span>
                            <div className="kpi-value">{liveStats.active}</div>
                            <span className="kpi-sub">de {liveStats.total} registrados</span>
                        </div>
                        <div className="kpi-card">
                            <span className="kpi-label">Atendidos</span>
                            <div className="kpi-value">{liveStats.attended}</div>
                            <span className="kpi-sub">casos cerrados</span>
                        </div>
                        <div className="kpi-card">
                            <span className="kpi-label">Unidades disponibles</span>
                            <div className="kpi-value">{liveStats.availableUnits} / {liveStats.totalUnits}</div>
                            <span className="kpi-sub">flota operativa</span>
                        </div>
                        <div className="kpi-card">
                            <span className="kpi-label">TrustScore promedio</span>
                            <div className="kpi-value">{liveStats.avgTrust}%</div>
                            <span className="kpi-sub">confianza consolidada</span>
                        </div>
                    </div>

                    <div className="summary-split">
                        <section className="card">
                            <div className="card-head">
                                <h3>Incidentes por categoría</h3>
                            </div>
                            {liveStats.byCategory.length === 0 ? (
                                <p className="empty-state">Sin incidentes registrados.</p>
                            ) : (
                                <div className="category-bars">
                                    {liveStats.byCategory.map(([cat, count]) => {
                                        const pct = Math.round((count / Math.max(1, liveStats.total)) * 100);
                                        return (
                                            <div key={cat} className="cat-bar-row">
                                                <div className="cat-bar-meta">
                                                    <span>{cat.replace(/_/g, ' ')}</span>
                                                    <strong>{count}</strong>
                                                </div>
                                                <div className="mini-progress">
                                                    <div className="mini-progress-fill" style={{width: `${pct}%`}} />
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </section>

                        <section className="card">
                            <div className="card-head">
                                <h3>Actividad reciente</h3>
                            </div>
                            {incidents.length === 0 ? (
                                <p className="empty-state">Sin actividad.</p>
                            ) : (
                                <div className="units-table-wrapper">
                                    <table className="admin-table">
                                        <thead>
                                            <tr>
                                                <th>Categoría</th>
                                                <th>Estado</th>
                                                <th>TrustScore</th>
                                                <th>Hora</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {incidents.slice(0, 6).map((inc) => (
                                                <tr key={inc.id}>
                                                    <td><strong>{inc.category.replace(/_/g, ' ')}</strong></td>
                                                    <td><span className={`status-badge status-${inc.status.toLowerCase()}`}>{inc.status}</span></td>
                                                    <td>{inc.trustScore != null ? `${inc.trustScore}%` : '—'}</td>
                                                    <td>{new Date(inc.createdAt).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </section>
                    </div>
                </div>
            )}

            {activeTab === 'ANALISIS' && (
                <div className="admin-stack">
                    {/* Clustering */}
                    <section className="card">
                        <div className="ai-card-header">
                            <div>
                                <h3>Clustering espacial (K-Means vs. DBSCAN)</h3>
                                <p className="card-desc">Agrupación geodésica sobre reportes registrados en Chiclayo.</p>
                            </div>
                            <button
                                type="button"
                                className="btn-primary"
                                onClick={handleRunClustering}
                                disabled={loadingClustering}
                            >
                                <ZapIcon size={14} />
                                <span>{loadingClustering ? 'Calculando...' : 'Ejecutar análisis'}</span>
                            </button>
                        </div>

                        <div className="ai-controls-row">
                            <div className="param-item">
                                <label>K-Means (K): <strong>{kVal}</strong></label>
                                <input type="range" min="2" max="6" value={kVal} onChange={(e) => setKVal(parseInt(e.target.value, 10))} />
                            </div>
                            <div className="param-item">
                                <label>Radio DBSCAN (ε): <strong>{epsVal} m</strong></label>
                                <input type="range" min="100" max="800" step="50" value={epsVal} onChange={(e) => setEpsVal(parseInt(e.target.value, 10))} />
                            </div>
                            <div className="param-item">
                                <label>MinPts DBSCAN: <strong>{minPtsVal}</strong></label>
                                <input type="range" min="2" max="5" value={minPtsVal} onChange={(e) => setMinPtsVal(parseInt(e.target.value, 10))} />
                            </div>
                        </div>

                        {clusteringData && (
                            <>
                                <div className="ai-results-grid">
                                    <div className="result-column">
                                        <h4>K-Means (K = {clusteringData.kMeans.k})</h4>
                                        <div className="kv-list">
                                            <div><span>Puntos analizados</span><strong>{clusteringData.totalReportsAnalyzed}</strong></div>
                                            <div><span>Inercia total</span><strong>{clusteringData.kMeans.inertia.toFixed(0)} m²</strong></div>
                                            <div><span>Tiempo</span><strong>{clusteringData.kMeans.executionTimeMs} ms</strong></div>
                                        </div>
                                        <div className="centroids-list">
                                            {clusteringData.kMeans.centroids.map((c) => (
                                                <div key={c.clusterId} className="centroid-item">
                                                    <span>Centroide {c.clusterId + 1}</span>
                                                    <code>{c.latitude.toFixed(4)}, {c.longitude.toFixed(4)}</code>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="result-column result-highlight">
                                        <h4>DBSCAN (ε = {clusteringData.dbscan.epsMeters} m)</h4>
                                        <div className="kv-list">
                                            <div><span>Clusters detectados</span><strong>{clusteringData.dbscan.clustersCount}</strong></div>
                                            <div><span>Puntos aislados (ruido)</span><strong>{clusteringData.dbscan.noisePointsCount}</strong></div>
                                            <div><span>Tiempo</span><strong>{clusteringData.dbscan.executionTimeMs} ms</strong></div>
                                            <div><span>MinPts</span><strong>{clusteringData.dbscan.minPts}</strong></div>
                                        </div>
                                    </div>
                                </div>

                                <div className="ai-conclusion-banner">
                                    {clusteringData.recommendation}
                                </div>
                            </>
                        )}
                    </section>

                    {/* Ruteo A* */}
                    <section className="card">
                        <div className="ai-card-header">
                            <div>
                                <h3>Cálculo de ruta vial (A*)</h3>
                                <p className="card-desc">Trayectoria sobre intersecciones principales de Chiclayo con heurística Haversine.</p>
                            </div>
                            <button
                                type="button"
                                className="btn-primary"
                                onClick={handleCalculateRoute}
                                disabled={loadingRoute}
                            >
                                <RouteIcon size={14} />
                                <span>{loadingRoute ? 'Calculando...' : 'Calcular ruta'}</span>
                            </button>
                        </div>

                        <div className="route-selectors-grid">
                            <div className="form-group">
                                <label>Origen</label>
                                <select value={startNodeId} onChange={(e) => setStartNodeId(e.target.value)}>
                                    {CHICLAYO_ROAD_NODES.map((n) => (
                                        <option key={n.id} value={n.id}>{n.id} — {n.name}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="form-group">
                                <label>Destino</label>
                                <select value={endNodeId} onChange={(e) => setEndNodeId(e.target.value)}>
                                    {CHICLAYO_ROAD_NODES.map((n) => (
                                        <option key={n.id} value={n.id}>{n.id} — {n.name}</option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {routeData && (
                            <div className="route-result-box">
                                <div className="route-metrics-header">
                                    <div className="route-pills">
                                        <span className="metric-pill">{routeData.algorithm}</span>
                                        <span className="metric-pill highlight">{routeData.totalDistanceMeters} m</span>
                                        <span className="metric-pill time">{routeData.estimatedArrivalMinutes} min ETA</span>
                                    </div>
                                    {onRouteCalculated && (
                                        <button
                                            type="button"
                                            className="btn-secondary-sm"
                                            onClick={() => onRouteCalculated(routeData)}
                                        >
                                            Ver en mapa Central
                                        </button>
                                    )}
                                </div>

                                <div className="waypoints-list">
                                    {routeData.waypoints.map((wp, i) => (
                                        <span key={i} className="waypoint-badge">
                                            {i + 1}. {wp.name}
                                        </span>
                                    ))}
                                </div>

                                {routeData.roadSegments.length > 0 && (
                                    <div className="road-segments-row">
                                        {routeData.roadSegments.map((s, idx) => (
                                            <span key={idx} className="segment-chip">{s}</span>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}
                    </section>
                </div>
            )}

            {activeTab === 'FLOTA' && (
                <div className="admin-stack">
                    <section className="card">
                        <div className="card-header-sm">
                            <div>
                                <h3>Flota vehicular ({units.length})</h3>
                                <p className="card-desc">Estado y última posición reportada.</p>
                            </div>
                            <button type="button" className="btn-icon" onClick={loadUnitsData} disabled={loadingUnits} title="Actualizar">
                                <RefreshIcon size={14} />
                            </button>
                        </div>

                        <div className="units-table-wrapper">
                            <table className="admin-table">
                                <thead>
                                    <tr>
                                        <th>Unidad</th>
                                        <th>Estado</th>
                                        <th>Coordenadas</th>
                                        <th>Último reporte</th>
                                        <th>Acción</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {units.map((u) => (
                                        <tr key={u.id}>
                                            <td><strong>{u.code}</strong></td>
                                            <td><span className={`status-badge status-${u.status.toLowerCase()}`}>{u.status}</span></td>
                                            <td><code>{u.latitude != null ? `${u.latitude.toFixed(4)}, ${u.longitude?.toFixed(4)}` : '—'}</code></td>
                                            <td>{u.lastLocationAt ? new Date(u.lastLocationAt).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'}) : '—'}</td>
                                            <td>
                                                <button type="button" className="btn-table-action" onClick={() => handleToggleUnitStatus(u)}>
                                                    {u.status === 'DISPONIBLE' ? 'Pasar a patrullaje' : 'Marcar disponible'}
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </section>

                    <section className="card">
                        <div className="card-header-sm">
                            <div>
                                <h3>Personal asignado ({staffList.length})</h3>
                                <p className="card-desc">Operadores, supervisores y conductores por turno.</p>
                            </div>
                            <button type="button" className="btn-secondary-sm" onClick={() => setShowAgentModal(true)}>
                                <PlusIcon size={14} />
                                <span>Registrar personal</span>
                            </button>
                        </div>

                        <div className="units-table-wrapper">
                            <table className="admin-table">
                                <thead>
                                    <tr>
                                        <th>ID</th>
                                        <th>Nombre</th>
                                        <th>DNI</th>
                                        <th>Rol</th>
                                        <th>Sector</th>
                                        <th>Turno</th>
                                        <th>Estado</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {staffList.map((st) => (
                                        <tr key={st.id}>
                                            <td><code>{st.id}</code></td>
                                            <td><strong>{st.fullName}</strong></td>
                                            <td>{st.dni}</td>
                                            <td>{st.role}</td>
                                            <td>{st.quadrant}</td>
                                            <td>{st.shift}</td>
                                            <td><span className={`status-badge status-${st.status.toLowerCase()}`}>{st.status}</span></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </section>
                </div>
            )}

            {activeTab === 'COMUNICACIONES' && (
                <div className="admin-stack">
                    <div className="toolbar-row">
                        <button type="button" className="btn-primary" onClick={() => setShowNewsModal(true)}>
                            <NewspaperIcon size={14} />
                            <span>Publicar comunicado</span>
                        </button>
                        <button type="button" className="btn-secondary" onClick={() => setShowAlertModal(true)}>
                            <BellIcon size={14} />
                            <span>Emitir alerta zonal</span>
                        </button>
                    </div>

                    <div className="summary-split">
                        <section className="card">
                            <div className="card-head">
                                <h3>Alertas activas ({alerts.length})</h3>
                            </div>
                            {alerts.length === 0 ? (
                                <p className="empty-state">No hay alertas activas.</p>
                            ) : (
                                <div className="comms-list">
                                    {alerts.map((a) => (
                                        <div key={a.id} className="comms-item">
                                            <div className="comms-item-head">
                                                <strong>{a.title}</strong>
                                                {a.expiresAt && (
                                                    <span className="cr-time">Expira {new Date(a.expiresAt).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}</span>
                                                )}
                                            </div>
                                            <p>{a.body}</p>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </section>

                        <section className="card">
                            <div className="card-head">
                                <h3>Comunicados publicados ({news.length})</h3>
                            </div>
                            {news.length === 0 ? (
                                <p className="empty-state">No hay comunicados.</p>
                            ) : (
                                <div className="comms-list">
                                    {news.map((n) => (
                                        <div key={n.id} className="comms-item">
                                            <div className="comms-item-head">
                                                <strong>{n.title}</strong>
                                                <span className={`tag-pill tag-${n.tag.toLowerCase()}`}>{n.tag}</span>
                                            </div>
                                            <p>{n.body.replace(/\[IMAGEN:.*?\]/, '').trim()}</p>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </section>
                    </div>
                </div>
            )}

            {/* Modal Personal */}
            {showAgentModal && (
                <div className="modal-backdrop">
                    <div className="modal-window">
                        <div className="modal-header">
                            <h3>Registrar personal</h3>
                            <button type="button" className="modal-close-x" onClick={() => setShowAgentModal(false)}>
                                <XIcon size={16} />
                            </button>
                        </div>
                        <form onSubmit={handleSaveAgent}>
                            <div className="modal-body">
                                <div className="form-group">
                                    <label>Nombre completo</label>
                                    <input type="text" className="form-input" value={newAgentName} onChange={(e) => setNewAgentName(e.target.value)} required />
                                </div>
                                <div className="form-row-two">
                                    <div className="form-group">
                                        <label>DNI</label>
                                        <input type="text" maxLength={8} className="form-input" value={newAgentDni} onChange={(e) => setNewAgentDni(e.target.value)} required />
                                    </div>
                                    <div className="form-group">
                                        <label>Rol</label>
                                        <select className="form-input" value={newAgentRole} onChange={(e) => setNewAgentRole(e.target.value)}>
                                            <option value="Operador">Operador</option>
                                            <option value="Conductor">Conductor</option>
                                            <option value="Supervisor">Supervisor</option>
                                            <option value="Motorizado">Motorizado</option>
                                        </select>
                                    </div>
                                </div>
                                <div className="form-row-two">
                                    <div className="form-group">
                                        <label>Sector</label>
                                        <select className="form-input" value={newAgentQuadrant} onChange={(e) => setNewAgentQuadrant(e.target.value)}>
                                            <option value="Cuadrante 1 — Centro">Cuadrante 1 — Centro</option>
                                            <option value="Cuadrante 2 — Modelo">Cuadrante 2 — Modelo</option>
                                            <option value="Cuadrante 3 — Bolognesi">Cuadrante 3 — Bolognesi</option>
                                            <option value="CECOM">CECOM</option>
                                        </select>
                                    </div>
                                    <div className="form-group">
                                        <label>Turno</label>
                                        <select className="form-input" value={newAgentShift} onChange={(e) => setNewAgentShift(e.target.value)}>
                                            <option value="Mañana">Mañana</option>
                                            <option value="Tarde">Tarde</option>
                                            <option value="Noche">Noche</option>
                                        </select>
                                    </div>
                                </div>
                            </div>
                            <div className="modal-actions">
                                <button type="button" className="btn-cancel" onClick={() => setShowAgentModal(false)}>Cancelar</button>
                                <button type="submit" className="btn-confirm-save"><CheckIcon size={15} /><span>Guardar</span></button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal Noticia */}
            {showNewsModal && (
                <div className="modal-backdrop">
                    <div className="modal-window modal-wide">
                        <div className="modal-header">
                            <h3>Publicar comunicado</h3>
                            <button type="button" className="modal-close-x" onClick={() => setShowNewsModal(false)}>
                                <XIcon size={16} />
                            </button>
                        </div>
                        <form onSubmit={handleSaveNews}>
                            <div className="modal-body">
                                <div className="form-group">
                                    <label>Título</label>
                                    <input type="text" className="form-input" value={newsTitle} onChange={(e) => setNewsTitle(e.target.value)} required />
                                </div>
                                <div className="form-group">
                                    <label>Etiqueta</label>
                                    <select className="form-input" value={newsTag} onChange={(e) => setNewsTag(e.target.value as 'OFICIAL' | 'PREVENTIVO' | 'INFORMATIVO')}>
                                        <option value="OFICIAL">OFICIAL</option>
                                        <option value="PREVENTIVO">PREVENTIVO</option>
                                        <option value="INFORMATIVO">INFORMATIVO</option>
                                    </select>
                                </div>
                                <div className="form-group">
                                    <label>Imagen</label>
                                    <div className="photo-picker-row">
                                        {PRESET_IMAGES.map((img, i) => (
                                            <button
                                                type="button"
                                                key={i}
                                                className={`photo-option ${newsImage === img.url ? 'selected' : ''}`}
                                                onClick={() => setNewsImage(img.url)}
                                            >
                                                <img src={img.url} alt={img.title} />
                                                <span>{img.title}</span>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                <div className="form-group">
                                    <label>Contenido</label>
                                    <textarea rows={4} className="form-textarea" value={newsBody} onChange={(e) => setNewsBody(e.target.value)} required />
                                </div>
                            </div>
                            <div className="modal-actions">
                                <button type="button" className="btn-cancel" onClick={() => setShowNewsModal(false)}>Cancelar</button>
                                <button type="submit" className="btn-confirm-save"><CheckIcon size={15} /><span>Publicar</span></button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal Alerta */}
            {showAlertModal && (
                <div className="modal-backdrop">
                    <div className="modal-window">
                        <div className="modal-header">
                            <h3>Emitir alerta zonal</h3>
                            <button type="button" className="modal-close-x" onClick={() => setShowAlertModal(false)}>
                                <XIcon size={16} />
                            </button>
                        </div>
                        <form onSubmit={handleSaveAlert}>
                            <div className="modal-body">
                                <div className="form-group">
                                    <label>Título</label>
                                    <input type="text" className="form-input" value={alertTitle} onChange={(e) => setAlertTitle(e.target.value)} required />
                                </div>
                                <div className="form-group">
                                    <label>Sector</label>
                                    <select className="form-input" value={alertSector} onChange={(e) => setAlertSector(e.target.value)}>
                                        <option value="Chiclayo Centro">Chiclayo Centro</option>
                                        <option value="Mercado Modelo">Mercado Modelo</option>
                                        <option value="Av. Bolognesi">Av. Bolognesi</option>
                                        <option value="Av. Salaverry">Av. Salaverry</option>
                                    </select>
                                </div>
                                <div className="form-group">
                                    <label>Detalle</label>
                                    <textarea rows={3} className="form-textarea" value={alertBody} onChange={(e) => setAlertBody(e.target.value)} required />
                                </div>
                            </div>
                            <div className="modal-actions">
                                <button type="button" className="btn-cancel" onClick={() => setShowAlertModal(false)}>Cancelar</button>
                                <button type="submit" className="btn-confirm-save"><CheckIcon size={15} /><span>Emitir</span></button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
