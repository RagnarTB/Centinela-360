import {useState, useMemo} from 'react';
import type {IncidentSummary} from '../types';
import {ClockIcon} from './Icons';

interface Props {
    incidents: IncidentSummary[];
    selectedId: string | null;
    onSelect: (id: string) => void;
}

type FilterMode = 'TODOS' | 'ACTIVOS' | 'CERRADOS';

function timeAgo(dateStr: string): string {
    const diffMs = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'ahora';
    if (mins < 60) return `hace ${mins} min`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `hace ${hours} h`;
    return `hace ${Math.floor(hours / 24)} d`;
}

const STATUS_LABELS: Record<string, string> = {
    ABIERTO: 'Abierto',
    CONFIRMADO: 'Confirmado',
    ASIGNADO: 'Asignado',
    EN_ATENCION: 'En atención',
    ATENDIDO: 'Atendido',
    DESCARTADO: 'Descartado'
};

export default function IncidentList({incidents, selectedId, onSelect}: Props) {
    const [filter, setFilter] = useState<FilterMode>('TODOS');

    const filtered = useMemo(() => {
        if (filter === 'ACTIVOS') {
            return incidents.filter((i) => i.status !== 'ATENDIDO' && i.status !== 'DESCARTADO');
        }
        if (filter === 'CERRADOS') {
            return incidents.filter((i) => i.status === 'ATENDIDO' || i.status === 'DESCARTADO');
        }
        return incidents;
    }, [incidents, filter]);

    return (
        <aside className="incident-list">
            <div className="panel-section-header">
                <h2>Incidentes</h2>
                <span className="count-badge">{filtered.length}</span>
            </div>

            <div className="filter-pills">
                {(['TODOS', 'ACTIVOS', 'CERRADOS'] as FilterMode[]).map((mode) => (
                    <button
                        key={mode}
                        className={`filter-pill ${filter === mode ? 'active' : ''}`}
                        onClick={() => setFilter(mode)}
                    >
                        {mode === 'TODOS' ? 'Todos' : mode === 'ACTIVOS' ? 'Activos' : 'Cerrados'}
                    </button>
                ))}
            </div>

            {filtered.length === 0 ? (
                <p className="empty-state">No hay incidentes en esta vista.</p>
            ) : (
                <div className="incident-cards-stack">
                    {filtered.map((inc) => (
                        <button
                            key={inc.id}
                            type="button"
                            className={`incident-card ${selectedId === inc.id ? 'selected' : ''}`}
                            onClick={() => onSelect(inc.id)}
                        >
                            <div className="incident-card-header">
                                <span className={`status-badge status-${inc.status.toLowerCase()}`}>
                                    {STATUS_LABELS[inc.status] ?? inc.status}
                                </span>
                                <span className="time-meta">
                                    <ClockIcon size={11} />
                                    {timeAgo(inc.createdAt)}
                                </span>
                            </div>
                            <div className="incident-category">{inc.category.replace(/_/g, ' ')}</div>
                            <div className="incident-card-footer">
                                <span className="trust-label">Confianza</span>
                                <span className="trust-value">
                                    {inc.trustScore != null ? `${inc.trustScore}%` : '—'}
                                </span>
                            </div>
                        </button>
                    ))}
                </div>
            )}
        </aside>
    );
}
