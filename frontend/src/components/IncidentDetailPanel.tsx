import {useEffect, useState, useCallback} from 'react';
import type {IncidentDetail, UnitRecommendation, DispatchInfo} from '../types';
import {
    fetchIncidentById,
    reviewIncident,
    fetchUnitRecommendation,
    createDispatch,
    fetchDispatchForIncident
} from '../api';
import {
    CheckIcon,
    XIcon,
    CarIcon,
    RouteIcon,
    ClockIcon,
    AlertTriangleIcon
} from './Icons';

interface Props {
    incidentId: string | null;
    onIncidentUpdated?: () => void;
}

export default function IncidentDetailPanel({incidentId, onIncidentUpdated}: Props) {
    const [detail, setDetail] = useState<IncidentDetail | null>(null);
    const [loading, setLoading] = useState(false);
    const [actionLoading, setActionLoading] = useState(false);
    const [recommendation, setRecommendation] = useState<UnitRecommendation | null>(null);
    const [activeDispatch, setActiveDispatch] = useState<DispatchInfo | null>(null);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    const loadData = useCallback(() => {
        if (!incidentId) return;
        Promise.all([
            fetchIncidentById(incidentId),
            fetchDispatchForIncident(incidentId)
        ])
            .then(([incidentData, dispatchData]) => {
                setDetail(incidentData);
                setActiveDispatch(dispatchData);
                setErrorMsg(null);

                if (incidentData.status === 'ABIERTO' || incidentData.status === 'CONFIRMADO') {
                    fetchUnitRecommendation(incidentId)
                        .then(setRecommendation)
                        .catch(() => setRecommendation(null));
                } else {
                    setRecommendation(null);
                }
            })
            .catch((err: unknown) => setErrorMsg(err instanceof Error ? err.message : String(err)))
            .finally(() => setLoading(false));
    }, [incidentId]);

    useEffect(() => {
        if (!incidentId) return;
        const timer = setTimeout(loadData, 0);
        const interval = setInterval(loadData, 5000);
        return () => {
            clearTimeout(timer);
            clearInterval(interval);
        };
    }, [incidentId, loadData]);

    const handleReview = async (action: 'CONFIRMAR' | 'DESCARTAR') => {
        if (!incidentId) return;
        setActionLoading(true);
        setErrorMsg(null);
        try {
            const updated = await reviewIncident(incidentId, action);
            setDetail(updated);
            if (onIncidentUpdated) onIncidentUpdated();
            loadData();
        } catch (err: unknown) {
            setErrorMsg(err instanceof Error ? err.message : String(err));
        } finally {
            setActionLoading(false);
        }
    };

    const handleDispatch = async (unitId: string) => {
        if (!incidentId) return;
        setActionLoading(true);
        setErrorMsg(null);
        try {
            await createDispatch(incidentId, unitId);
            if (onIncidentUpdated) onIncidentUpdated();
            loadData();
        } catch (err: unknown) {
            setErrorMsg(err instanceof Error ? err.message : String(err));
        } finally {
            setActionLoading(false);
        }
    };

    if (!incidentId) {
        return (
            <aside className="detail-panel detail-empty">
                <p className="empty-state">Selecciona un incidente en la lista o el mapa para revisar y despachar.</p>
            </aside>
        );
    }

    if (loading && !detail) {
        return (
            <aside className="detail-panel detail-empty">
                <p className="empty-state">Cargando detalle...</p>
            </aside>
        );
    }

    if (!detail) {
        return (
            <aside className="detail-panel detail-empty">
                <p className="empty-state">{errorMsg || 'Incidente no disponible.'}</p>
            </aside>
        );
    }

    const trustValue = detail.trustScore ?? 0;

    return (
        <aside className="detail-panel">
            <div className="detail-header">
                <div>
                    <span className="detail-eyebrow">Incidente #{detail.id.slice(0, 8)}</span>
                    <h2>{detail.category.replace(/_/g, ' ')}</h2>
                </div>
                <span className={`status-badge status-${detail.status.toLowerCase()}`}>
                    {detail.status}
                </span>
            </div>

            {errorMsg && (
                <div className="inline-alert error">
                    <AlertTriangleIcon size={14} />
                    <span>{errorMsg}</span>
                </div>
            )}

            <div className="detail-metrics">
                <div className="metric-box">
                    <span className="metric-label">TrustScore</span>
                    <span className="metric-value">{detail.trustScore != null ? `${detail.trustScore}%` : '—'}</span>
                    <div className="mini-progress">
                        <div className="mini-progress-fill" style={{width: `${Math.min(100, trustValue)}%`}} />
                    </div>
                </div>
                <div className="metric-box">
                    <span className="metric-label">Reportes</span>
                    <span className="metric-value">{detail.relatedReports.length}</span>
                    <span className="metric-sub">consolidados</span>
                </div>
            </div>

            <div className="detail-meta">
                <div className="meta-row">
                    <span>Coordenadas</span>
                    <code>{detail.latitude.toFixed(5)}, {detail.longitude.toFixed(5)}</code>
                </div>
                <div className="meta-row">
                    <span>Registro</span>
                    <span>{new Date(detail.createdAt).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})} · {new Date(detail.createdAt).toLocaleDateString()}</span>
                </div>
            </div>

            {detail.status === 'ABIERTO' && (
                <div className="detail-section">
                    <h4>Validación</h4>
                    <div className="button-group">
                        <button
                            type="button"
                            className="btn btn-confirm"
                            disabled={actionLoading}
                            onClick={() => handleReview('CONFIRMAR')}
                        >
                            <CheckIcon size={14} />
                            <span>Confirmar</span>
                        </button>
                        <button
                            type="button"
                            className="btn btn-discard"
                            disabled={actionLoading}
                            onClick={() => handleReview('DESCARTAR')}
                        >
                            <XIcon size={14} />
                            <span>Descartar</span>
                        </button>
                    </div>
                </div>
            )}

            {(detail.status === 'ABIERTO' || detail.status === 'CONFIRMADO') && (
                <div className="detail-section">
                    <h4>Unidad recomendada</h4>
                    {recommendation ? (
                        <div className="recommendation-card">
                            <div className="rec-header">
                                <span className="rec-code">
                                    <CarIcon size={14} />
                                    {recommendation.code}
                                </span>
                                <span className="rec-eta">
                                    <ClockIcon size={13} />
                                    {recommendation.estimatedArrivalMinutes} min
                                </span>
                            </div>
                            <p className="rec-dist">
                                {(recommendation.distanceMeters / 1000).toFixed(2)} km ({Math.round(recommendation.distanceMeters)} m)
                            </p>
                            <button
                                type="button"
                                className="btn btn-assign"
                                disabled={actionLoading}
                                onClick={() => handleDispatch(recommendation.unitId)}
                            >
                                <RouteIcon size={14} />
                                <span>Despachar {recommendation.code}</span>
                            </button>
                        </div>
                    ) : (
                        <p className="empty-inline">Sin unidades disponibles con GPS activo.</p>
                    )}
                </div>
            )}

            {activeDispatch && (
                <div className="detail-section">
                    <h4>Despacho asignado</h4>
                    <div className="dispatch-badge">
                        <span className="dispatch-unit">
                            <CarIcon size={14} />
                            <strong>{activeDispatch.unitCode}</strong>
                        </span>
                        <span className={`status-badge status-${activeDispatch.status.toLowerCase()}`}>
                            {activeDispatch.status}
                        </span>
                    </div>
                </div>
            )}

            <div className="detail-section">
                <h4>Reportes asociados ({detail.relatedReports.length})</h4>
                {detail.relatedReports.length === 0 ? (
                    <p className="empty-inline">Sin reportes asociados.</p>
                ) : (
                    <ul className="reports-list">
                        {detail.relatedReports.map((r) => (
                            <li key={r.id} className="report-item">
                                <div className="report-header">
                                    <span className="channel-tag">{r.channel}</span>
                                    <span className="report-time">
                                        {new Date(r.createdAt).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}
                                    </span>
                                </div>
                                <p className="report-desc">{r.description || 'Sin descripción adicional'}</p>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </aside>
    );
}
