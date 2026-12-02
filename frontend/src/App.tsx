import {useEffect, useState, useCallback} from 'react';
import IncidentList from './components/IncidentList';
import MapView from './components/MapView';
import IncidentDetailPanel from './components/IncidentDetailPanel';
import CitizenView from './components/CitizenView';
import PatrolView from './components/PatrolView';
import AdminIntelligenceView from './components/AdminIntelligenceView';
import {fetchIncidents, fetchUnits} from './api';
import type {IncidentSummary, PatrolUnit, RouteResponse} from './types';
import {
    ShieldIcon,
    RadioIcon,
    SmartphoneIcon,
    CarIcon,
    SettingsIcon
} from './components/Icons';
import './App.css';

type ActiveRole = 'CENTRAL' | 'CITIZEN' | 'PATROL' | 'ADMIN';

const ROLE_QUERY_MAP: Record<string, ActiveRole> = {
    central: 'CENTRAL',
    ciudadano: 'CITIZEN',
    patrulla: 'PATROL',
    gestion: 'ADMIN'
};

const ROLE_TO_QUERY: Record<ActiveRole, string> = {
    CENTRAL: 'central',
    CITIZEN: 'ciudadano',
    PATROL: 'patrulla',
    ADMIN: 'gestion'
};

function getInitialRole(): ActiveRole {
    const params = new URLSearchParams(window.location.search);
    const param = params.get('vista')?.toLowerCase() ?? '';
    return ROLE_QUERY_MAP[param] ?? 'CENTRAL';
}

export default function App() {
    const [activeRole, setActiveRole] = useState<ActiveRole>(getInitialRole);
    const [incidents, setIncidents] = useState<IncidentSummary[]>([]);
    const [units, setUnits] = useState<PatrolUnit[]>([]);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [activeRoute, setActiveRoute] = useState<RouteResponse | null>(null);

    const handleRoleChange = (role: ActiveRole) => {
        setActiveRole(role);
        const url = new URL(window.location.href);
        url.searchParams.set('vista', ROLE_TO_QUERY[role]);
        window.history.replaceState({}, '', url.toString());
    };

    const loadData = useCallback(() => {
        fetchIncidents().then(setIncidents).catch(console.error);
        fetchUnits().then(setUnits).catch(console.error);
    }, []);

    useEffect(() => {
        loadData();
        const interval = setInterval(loadData, 5000);
        return () => clearInterval(interval);
    }, [loadData]);

    return (
        <div className="app-wrapper">
            <header className="topbar">
                <div className="brand">
                    <div className="brand-logo-icon">
                        <ShieldIcon size={18} />
                    </div>
                    <div className="brand-text-group">
                        <div className="brand-title-row">
                            <h1>Centinela 360</h1>
                            <span className="brand-location">Chiclayo</span>
                        </div>
                    </div>
                    <span className="sim-pill" title="Datos de entorno académico de validación">
                        Simulación
                    </span>
                </div>

                <nav className="nav-tabs" aria-label="Vistas del sistema">
                    <button
                        className={`tab-btn ${activeRole === 'CENTRAL' ? 'active' : ''}`}
                        onClick={() => handleRoleChange('CENTRAL')}
                    >
                        <RadioIcon size={15} />
                        <span>Central</span>
                    </button>
                    <button
                        className={`tab-btn ${activeRole === 'CITIZEN' ? 'active' : ''}`}
                        onClick={() => handleRoleChange('CITIZEN')}
                    >
                        <SmartphoneIcon size={15} />
                        <span>Ciudadano</span>
                    </button>
                    <button
                        className={`tab-btn ${activeRole === 'PATROL' ? 'active' : ''}`}
                        onClick={() => handleRoleChange('PATROL')}
                    >
                        <CarIcon size={15} />
                        <span>Patrulla</span>
                    </button>
                    <button
                        className={`tab-btn ${activeRole === 'ADMIN' ? 'active' : ''}`}
                        onClick={() => handleRoleChange('ADMIN')}
                    >
                        <SettingsIcon size={15} />
                        <span>Gestión</span>
                    </button>
                </nav>
            </header>

            {activeRole === 'CENTRAL' && (
                <div className="central-columns">
                    <IncidentList
                        incidents={incidents}
                        selectedId={selectedId}
                        onSelect={setSelectedId}
                    />
                    <div className="map-column">
                        <MapView
                            incidents={incidents}
                            units={units}
                            selectedId={selectedId}
                            activeRoute={activeRoute}
                            onSelectIncident={setSelectedId}
                            onClearRoute={() => setActiveRoute(null)}
                        />
                    </div>
                    <IncidentDetailPanel
                        incidentId={selectedId}
                        onIncidentUpdated={loadData}
                    />
                </div>
            )}

            {activeRole === 'CITIZEN' && <CitizenView />}

            {activeRole === 'PATROL' && <PatrolView />}

            {activeRole === 'ADMIN' && (
                <AdminIntelligenceView
                    incidents={incidents}
                    units={units}
                    onRouteCalculated={(route) => {
                        setActiveRoute(route);
                        if (route) {
                            handleRoleChange('CENTRAL');
                        }
                    }}
                    onDataUpdated={loadData}
                />
            )}
        </div>
    );
}
