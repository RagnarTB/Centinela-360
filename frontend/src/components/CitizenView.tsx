import {useState, useEffect, useCallback} from 'react';
import {createReport, fetchMyReports, fetchNews, fetchAlerts} from '../api';
import type {ReportSummary, NewsItem, AlertItem} from '../types';
import {
    RadioIcon,
    NewspaperIcon,
    ShieldIcon,
    MapPinIcon,
    CrosshairIcon,
    LockIcon,
    PhoneIcon,
    AlertTriangleIcon,
    CheckCircleIcon,
    RefreshIcon,
    ZapIcon,
    BellIcon
} from './Icons';

const CHICLAYO_DEFAULT = {lat: -6.7714, lon: -79.8409};

type CitizenSubTab = 'REPORTES' | 'NOTICIAS' | 'DIRECTORIO';

const DEFAULT_NEWS_PHOTOS = [
    '/assets/patrol_serenazgo.jpg',
    '/assets/cecom_control.jpg',
    '/assets/patrol_team.jpg'
];

const QUICK_LOCATIONS = [
    {label: 'Plaza de Armas', lat: -6.7714, lon: -79.8409},
    {label: 'Mercado Modelo', lat: -6.7675, lon: -79.8425},
    {label: 'Elías Aguirre', lat: -6.7705, lon: -79.8430},
    {label: 'Balta / Bolognesi', lat: -6.7760, lon: -79.8395},
    {label: 'Las Mercedes', lat: -6.7730, lon: -79.8450}
];

export default function CitizenView() {
    const [subTab, setSubTab] = useState<CitizenSubTab>('REPORTES');

    const [category, setCategory] = useState('ROBO');
    const [description, setDescription] = useState('');
    const [latitude, setLatitude] = useState(CHICLAYO_DEFAULT.lat);
    const [longitude, setLongitude] = useState(CHICLAYO_DEFAULT.lon);
    const [anonymous, setAnonymous] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [feedback, setFeedback] = useState<{type: 'success' | 'error'; msg: string} | null>(null);

    const [myReports, setMyReports] = useState<ReportSummary[]>([]);
    const [loadingReports, setLoadingReports] = useState(true);

    const [news, setNews] = useState<NewsItem[]>([]);
    const [alerts, setAlerts] = useState<AlertItem[]>([]);

    const loadReports = useCallback(() => {
        fetchMyReports()
            .then(setMyReports)
            .catch(console.error)
            .finally(() => setLoadingReports(false));
    }, []);

    const loadInfo = useCallback(() => {
        Promise.all([fetchNews(), fetchAlerts()])
            .then(([newsData, alertData]) => {
                setNews(newsData);
                setAlerts(alertData);
            })
            .catch(console.error);
    }, []);

    useEffect(() => {
        loadReports();
        loadInfo();
        const interval = setInterval(loadReports, 5000);
        return () => clearInterval(interval);
    }, [loadReports, loadInfo]);

    const captureLocation = () => {
        if ('geolocation' in navigator) {
            navigator.geolocation.getCurrentPosition(
                (pos) => {
                    setLatitude(Number(pos.coords.latitude.toFixed(6)));
                    setLongitude(Number(pos.coords.longitude.toFixed(6)));
                    setFeedback({type: 'success', msg: 'Ubicación GPS actualizada.'});
                },
                () => {
                    setFeedback({type: 'error', msg: 'No se pudo obtener GPS del navegador; se mantiene Chiclayo Centro.'});
                }
            );
        }
    };

    const handleSOS = async () => {
        setSubmitting(true);
        setFeedback(null);
        try {
            const result = await createReport({
                channel: 'APP',
                category: 'EMERGENCIA_SOS',
                description: 'Alerta SOS enviada desde portal ciudadano.',
                location: {latitude, longitude}
            });
            setFeedback({
                type: 'success',
                msg: `Alerta SOS enviada (${result.id.slice(0, 8)}). Central notificada.`
            });
            loadReports();
        } catch (err: unknown) {
            setFeedback({type: 'error', msg: `Error al enviar SOS: ${err instanceof Error ? err.message : String(err)}`});
        } finally {
            setSubmitting(false);
        }
    };

    const handleSubmitQuickReport = async (e: React.FormEvent) => {
        e.preventDefault();
        setSubmitting(true);
        setFeedback(null);
        try {
            const result = await createReport({
                channel: 'APP',
                category,
                description: description.trim() || `Reporte de ${category}`,
                location: {latitude, longitude}
            });
            setFeedback({
                type: 'success',
                msg: `Reporte registrado (${result.id.slice(0, 8)}). Estado: ${result.status}`
            });
            setDescription('');
            loadReports();
        } catch (err: unknown) {
            setFeedback({type: 'error', msg: `Error al registrar reporte: ${err instanceof Error ? err.message : String(err)}`});
        } finally {
            setSubmitting(false);
        }
    };

    const extractPhotoAndBody = (rawBody: string, index: number) => {
        const match = rawBody.match(/\[IMAGEN:(.*?)\]/);
        if (match) {
            return {
                photoUrl: match[1],
                cleanText: rawBody.replace(/\[IMAGEN:.*?\]/, '').trim()
            };
        }
        return {
            photoUrl: DEFAULT_NEWS_PHOTOS[index % DEFAULT_NEWS_PHOTOS.length],
            cleanText: rawBody
        };
    };

    return (
        <div className="page-container">
            <div className="subnav-bar">
                <button
                    type="button"
                    className={`subnav-btn ${subTab === 'REPORTES' ? 'active' : ''}`}
                    onClick={() => setSubTab('REPORTES')}
                >
                    <RadioIcon size={15} />
                    <span>Reportar y SOS</span>
                </button>
                <button
                    type="button"
                    className={`subnav-btn ${subTab === 'NOTICIAS' ? 'active' : ''}`}
                    onClick={() => setSubTab('NOTICIAS')}
                >
                    <NewspaperIcon size={15} />
                    <span>Noticias y alertas ({alerts.length + news.length})</span>
                </button>
                <button
                    type="button"
                    className={`subnav-btn ${subTab === 'DIRECTORIO' ? 'active' : ''}`}
                    onClick={() => setSubTab('DIRECTORIO')}
                >
                    <ShieldIcon size={15} />
                    <span>Emergencias</span>
                </button>
            </div>

            {subTab === 'REPORTES' && (
                <div className="citizen-grid">
                    {/* Columna 1: SOS y Ubicación */}
                    <section className="card sos-card">
                        <div className="card-head">
                            <h3>Emergencia SOS</h3>
                            <p className="card-desc">Envío prioritario con ubicación actual.</p>
                        </div>

                        <div className="sos-center">
                            <button
                                type="button"
                                className="btn-sos"
                                onClick={handleSOS}
                                disabled={submitting}
                            >
                                <span className="sos-main">SOS</span>
                                <span className="sos-sub">Alerta inmediata</span>
                            </button>
                        </div>

                        <div className="location-picker">
                            <div className="picker-head">
                                <label>Ubicación</label>
                                <button type="button" className="link-action" onClick={captureLocation}>
                                    <CrosshairIcon size={13} />
                                    <span>Usar mi GPS</span>
                                </button>
                            </div>

                            <div className="quick-locations-pills">
                                {QUICK_LOCATIONS.map((loc) => {
                                    const active = Math.abs(latitude - loc.lat) < 0.0002 && Math.abs(longitude - loc.lon) < 0.0002;
                                    return (
                                        <button
                                            key={loc.label}
                                            type="button"
                                            className={`pill-btn ${active ? 'active' : ''}`}
                                            onClick={() => {
                                                setLatitude(loc.lat);
                                                setLongitude(loc.lon);
                                            }}
                                        >
                                            <MapPinIcon size={12} />
                                            <span>{loc.label}</span>
                                        </button>
                                    );
                                })}
                            </div>

                            <div className="coords-inputs">
                                <input
                                    type="number"
                                    step="0.0001"
                                    value={latitude}
                                    onChange={(e) => setLatitude(parseFloat(e.target.value) || 0)}
                                    aria-label="Latitud"
                                />
                                <input
                                    type="number"
                                    step="0.0001"
                                    value={longitude}
                                    onChange={(e) => setLongitude(parseFloat(e.target.value) || 0)}
                                    aria-label="Longitud"
                                />
                            </div>
                        </div>
                    </section>

                    {/* Columna 2: Reporte detallado */}
                    <section className="card">
                        <div className="card-head">
                            <h3>Nuevo reporte</h3>
                            <p className="card-desc">Ingresa el tipo de incidente y detalles relevantes.</p>
                        </div>

                        <form onSubmit={handleSubmitQuickReport} className="clean-form">
                            <div className="form-group">
                                <label>Categoría</label>
                                <select value={category} onChange={(e) => setCategory(e.target.value)}>
                                    <option value="ROBO">Robo / Arrebato</option>
                                    <option value="ACCIDENTE">Accidente de tránsito</option>
                                    <option value="SOSPECHOSO">Actividad sospechosa</option>
                                    <option value="VIOLENCIA">Alteración del orden / Riña</option>
                                    <option value="DROGAS">Consumo o venta ilícita</option>
                                    <option value="PROBLEMA_URBANO">Incidencia urbana (luminaria, vía)</option>
                                    <option value="OTRO">Otro</option>
                                </select>
                            </div>

                            <div className="form-group">
                                <label>Descripción</label>
                                <textarea
                                    rows={4}
                                    value={description}
                                    onChange={(e) => setDescription(e.target.value)}
                                    placeholder="Referencia del lugar, vestimenta, vehículo..."
                                />
                            </div>

                            <label className="checkbox-row">
                                <input
                                    type="checkbox"
                                    checked={anonymous}
                                    onChange={(e) => setAnonymous(e.target.checked)}
                                />
                                <LockIcon size={13} />
                                <span>Mantener identidad reservada</span>
                            </label>

                            {feedback && (
                                <div className={`inline-alert ${feedback.type}`}>
                                    {feedback.type === 'success' ? <CheckCircleIcon size={15} /> : <AlertTriangleIcon size={15} />}
                                    <span>{feedback.msg}</span>
                                </div>
                            )}

                            <button type="submit" className="btn-primary-full" disabled={submitting}>
                                <ZapIcon size={15} />
                                <span>{submitting ? 'Enviando...' : 'Enviar reporte'}</span>
                            </button>
                        </form>
                    </section>

                    {/* Columna 3: Mis Reportes */}
                    <section className="card my-reports-card">
                        <div className="reports-card-header">
                            <div>
                                <h3>Mis reportes</h3>
                                <span className="card-desc">{myReports.length} registrados</span>
                            </div>
                            <button
                                type="button"
                                className="btn-icon"
                                onClick={() => {
                                    setLoadingReports(true);
                                    loadReports();
                                }}
                                disabled={loadingReports}
                                title="Actualizar"
                            >
                                <RefreshIcon size={14} />
                            </button>
                        </div>

                        {loadingReports && myReports.length === 0 ? (
                            <p className="empty-state">Cargando...</p>
                        ) : myReports.length === 0 ? (
                            <p className="empty-state">Aún no registras reportes.</p>
                        ) : (
                            <div className="my-reports-list">
                                {myReports.map((r) => (
                                    <div key={r.id} className="citizen-report-item">
                                        <div className="cr-top">
                                            <span className="cr-cat">{r.category.replace(/_/g, ' ')}</span>
                                            <span className={`status-badge status-${r.status.toLowerCase()}`}>
                                                {r.status}
                                            </span>
                                        </div>
                                        <p className="cr-desc">{r.description || 'Sin descripción'}</p>
                                        <span className="cr-time">{new Date(r.createdAt).toLocaleString()}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>
                </div>
            )}

            {subTab === 'NOTICIAS' && (
                <div className="news-alerts-container">
                    <div className="section-block">
                        <div className="section-title-row">
                            <BellIcon size={16} />
                            <h3>Alertas zonales activas ({alerts.length})</h3>
                        </div>
                        {alerts.length === 0 ? (
                            <p className="empty-state">Sin alertas zonales activas.</p>
                        ) : (
                            <div className="alerts-grid">
                                {alerts.map((a) => (
                                    <div key={a.id} className="alert-card-item">
                                        <div className="alert-card-header">
                                            <span className="alert-badge">Alerta zonal</span>
                                            {a.expiresAt && (
                                                <span className="alert-expiry">
                                                    Hasta {new Date(a.expiresAt).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}
                                                </span>
                                            )}
                                        </div>
                                        <h4>{a.title}</h4>
                                        <p>{a.body}</p>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="section-block">
                        <div className="section-title-row">
                            <NewspaperIcon size={16} />
                            <h3>Comunicados municipales ({news.length})</h3>
                        </div>
                        {news.length === 0 ? (
                            <p className="empty-state">Sin comunicados publicados.</p>
                        ) : (
                            <div className="citizen-news-grid">
                                {news.map((n, idx) => {
                                    const {photoUrl, cleanText} = extractPhotoAndBody(n.body, idx);
                                    return (
                                        <article key={n.id} className="citizen-news-card">
                                            <div className="news-card-media">
                                                <img src={photoUrl} alt={n.title} />
                                                <span className={`tag-pill tag-${n.tag.toLowerCase()}`}>{n.tag}</span>
                                            </div>
                                            <div className="news-card-details">
                                                <span className="news-date">{new Date(n.publishedAt).toLocaleDateString()}</span>
                                                <h4>{n.title}</h4>
                                                <p>{cleanText}</p>
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {subTab === 'DIRECTORIO' && (
                <div className="tips-grid">
                    <section className="card">
                        <div className="section-title-row">
                            <PhoneIcon size={16} />
                            <h3>Líneas de emergencia — Chiclayo</h3>
                        </div>
                        <ul className="contacts-list">
                            <li>
                                <strong>Serenazgo Provincial</strong>
                                <span>(074) 20-3333</span>
                            </li>
                            <li>
                                <strong>Policía Nacional (PNP)</strong>
                                <span>105 · Comisaría César Llatas (074) 23-1000</span>
                            </li>
                            <li>
                                <strong>Bomberos Salvadora N.° 27</strong>
                                <span>116 · (074) 23-3333</span>
                            </li>
                            <li>
                                <strong>SAMU Lambayeque</strong>
                                <span>106</span>
                            </li>
                            <li>
                                <strong>Defensoría del Pueblo</strong>
                                <span>0800-15170</span>
                            </li>
                        </ul>
                    </section>

                    <section className="card">
                        <div className="section-title-row">
                            <ShieldIcon size={16} />
                            <h3>Pautas preventivas</h3>
                        </div>
                        <div className="tip-list">
                            <div className="tip-item">
                                <h4>Zonas comerciales y financieras</h4>
                                <p>Evita traslados de efectivo sin acompañamiento y utiliza canales digitales en el circuito Mercado Modelo – Av. Balta.</p>
                            </div>
                            <div className="tip-item">
                                <h4>Transporte autorizado</h4>
                                <p>Verifica placa y registro municipal antes de abordar vehículos en horario nocturno.</p>
                            </div>
                            <div className="tip-item">
                                <h4>Incidencias urbanas</h4>
                                <p>Reporta fallas de alumbrado público o semaforización bajo la categoría Problema Urbano.</p>
                            </div>
                        </div>
                    </section>
                </div>
            )}
        </div>
    );
}
