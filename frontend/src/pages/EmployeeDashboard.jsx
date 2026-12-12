import { useThresholds } from '../hooks/useThresholds';
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import API_BASE from '../config';
import KPICard from '../components/KPICard';
import { LineChart, Line, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, CartesianGrid } from 'recharts';

const COLORS = {};
const PERIODS = [
  { label: 'Today', value: 'today' },
  { label: 'This Week', value: 'week' },
  { label: 'This Month', value: 'month' },
  { label: 'Custom', value: 'custom' }
];

const btnStyle = (active) => ({ padding: '8px 16px', borderRadius: '6px', border: '1px solid #0c2340', background: active ? '#0c2340' : '#fff', color: active ? '#fff' : '#0c2340', cursor: 'pointer', fontSize: '13px', fontWeight: active ? '600' : '500', transition: 'all 0.15s linear' });

const cardStyle = { background: '#fff', borderRadius: '10px', padding: '24px', boxShadow: '0 2px 8px rgba(0,0,0,0.08)', border: '1px solid #e8e8e8', transition: 'all 0.2s linear' };


const STATUS_STYLE = {
  scored: ['#00a86b', 'Scored'],
  insufficient_signals: ['#ff9500', 'Insufficient'],
  unsupported_language: ['#b91c1c', 'Unsupported language'],
  no_presence: ['#6b7280', 'No person'],
  detector_miss: ['#7c3aed', 'Detector miss'],
  failed: ['#e53935', 'Failed'],
  not_processed: ['#999', 'Not processed'],
  in_progress: ['#0c2340', 'In progress'],
  legacy: ['#999', 'Legacy'],
};
const statusBadge = s => {
  const [c, l] = STATUS_STYLE[s] || ['#999', s || '—'];
  return <span style={{ display: 'inline-block', marginTop: '4px', fontSize: '10px', fontWeight: '700', color: c, border: `1px solid ${c}`, borderRadius: '4px', padding: '1px 6px' }}>{l}</span>;
};
const scoreBox = (text, color = '#4b5563', bg = '#f3f4f6') => (
  <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '64px', height: '28px', borderRadius: '6px', background: bg, color, fontWeight: '600', fontSize: '13px', border: `1px solid ${color}33` }}>{text}</span>
);
const clampOrNull = v => (v == null ? null : Math.min(100, Math.max(0, v)));
const fmtNum = v => (v == null ? '—' : Math.round(v));
const fmtPct = v => (v == null ? '—' : `${Math.round(v)}%`);
const fmtSec = v => (v == null ? '—' : `${Number(v).toFixed(1)}s`);
const fmtStars = v => (v == null ? '—' : `${Number(v).toFixed(1)}★`);
const mapSummary = d => (d ? {
  total_interactions: d.total_interactions,
  total_sessions: d.total_sessions,
  insufficient_signal_count: d.insufficient_signal_count,
  unified_score: d.avg_unified_score,
  presence_rate: d.avg_presence,
  emotion_score: d.avg_emotion,
  voice_score: d.avg_voice,
  avg_response: d.avg_response,
  feedback: d.avg_feedback,
} : { error: true });
const mapInteraction = r => ({
  ...r,
  time: r.start_timestamp ? new Date(r.start_timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : null,
  present: null, // no validated presence threshold yet
  emotion: r.emotion_score,
  voice: r.voice_score,
  response: r.response_seconds,
  feedback: r.feedback ?? null,
  status: r.processing_status,
});

const COLOR_OK = '#15803d';
const COLOR_BAD = '#991b1b';
const COLOR_NONE = '#4b5563';
const pickColor = (v, ok) => (v == null || ok == null ? COLOR_NONE : ok ? COLOR_OK : COLOR_BAD);
const unifiedColor = (v, thr) => pickColor(v, thr && v != null ? v >= thr.unifiedScoreMin : null);
const presenceColor = (v, thr) => pickColor(v, thr && v != null ? v >= thr.presenceTarget : null);
const expressionColor = (v, thr) => pickColor(v, thr && v != null ? v >= thr.emotionPositiveRatio : null);
const responseColor = (v, thr) => pickColor(v, thr && v != null ? v <= thr.responseTimeLimit : null);
const voiceColor = (v, thr) => pickColor(v, thr && v != null ? v >= thr.voiceSentimentMin : null);

export default function EmployeeDashboard() {
  const thr = useThresholds();
  const navigate = useNavigate();
  const [summary, setSummary] = useState(null);
  const [interactions, setInteractions] = useState([]);
  const [trendData, setTrendData] = useState([]);
  const [period, setPeriod] = useState('month');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [loading, setLoading] = useState(true);

  const token = sessionStorage.getItem('token');
  const employeeId = sessionStorage.getItem('employee_id');
  const employeeName = sessionStorage.getItem('name') || 'Employee';
  const headers = { Authorization: `Bearer ${token}` };

  const periodLabel = period === 'custom' ? `${dateFrom} to ${dateTo}` : PERIODS.find(p => p.value === period)?.label || 'This Month';

  const buildParams = () => {
    let p = period === 'custom' ? '' : `period=${period}`;
    if (period === 'custom' && dateFrom && dateTo) p = `date_from=${dateFrom}&date_to=${dateTo}`;
    return p ? `?${p}` : '';
  };

  useEffect(() => {
    if (!token || !employeeId) {
      navigate('/login');
      return;
    }
    fetchData();
  }, [token, employeeId, navigate]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const params = buildParams();
      
      const [summaryRes, interactionsRes, trendRes] = await Promise.all([
        axios.get(`${API_BASE}/api/dashboard/summary${params}&employee_id=${employeeId}`, { headers }).catch(() => ({})),
        axios.get(`${API_BASE}/api/dashboard/interactions${params}&employee_id=${employeeId}`, { headers }).catch(() => ({})),
        axios.get(`${API_BASE}/api/dashboard/trend${params}&employee_id=${employeeId}`, { headers }).catch(() => ({}))
      ]);

      console.log('📊 Employee Summary:', summaryRes.data);
      console.log('📋 Employee Interactions:', interactionsRes.data);
      
      setSummary(mapSummary(summaryRes.data));
      setInteractions((Array.isArray(interactionsRes.data) ? interactionsRes.data : []).map(mapInteraction));

      const raw = trendRes.data || {};
      const names = Object.keys(raw);
      if (names.length > 0) {
        const days = raw[names[0]].map(d => d.date);
        const merged = days.map((date, i) => {
          const obj = { date };
          names.forEach(name => { obj[name] = raw[name][i]?.score; });
          return obj;
        });
        setTrendData(merged);
      }
    } catch (err) {
      console.error('Failed to fetch data:', err);
      setSummary({ unified_score: null, presence_rate: null, avg_response: null, feedback: null });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [period, dateFrom, dateTo]);


  return (
    <div style={{ minHeight: '100vh', background: '#f5f8fc' }}>
      <style>{`
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        .card-hover { transition: all 0.2s linear; }
        .card-hover:hover { box-shadow: 0 8px 24px rgba(12,35,64,0.15); transform: translateY(-2px); }
      `}</style>

      {/* Sticky Header */}
      <div style={{ position: 'sticky', top: 0, background: '#e8f1f5', borderTop: '1px solid #0c2340', borderBottom: '1px solid #0c2340', padding: '0 30px', height: '121px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', justifyContent: 'center', boxShadow: '0 2px 8px rgba(0,0,0,0.08)', zIndex: 50 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '30px', marginBottom: '12px' }}>
          <div style={{ flex: 1 }}>
            <h1 style={{ fontSize: '32px', fontWeight: '800', color: '#0c2340', margin: 0, lineHeight: '1.1' }}>My Performance</h1>
            <p style={{ fontSize: '13px', color: '#666', margin: '4px 0 0 0' }}>Welcome, {employeeName}</p>
          </div>
          <div style={{ textAlign: 'right' }}>
            <p style={{ fontSize: '12px', color: '#333', fontWeight: '600' }}>Period: <span style={{ color: '#0c2340', fontWeight: '700' }}>{periodLabel}</span></p>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '13px', color: '#333', fontWeight: '700' }}>Period:</span>
          {PERIODS.map(p => (<button key={p.value} onClick={() => setPeriod(p.value)} style={btnStyle(period === p.value)}>{p.label}</button>))}
          {period === 'custom' && (
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginLeft: '8px' }}>
              <input 
                type="date" 
                value={dateFrom} 
                onChange={e => setDateFrom(e.target.value)} 
                style={{ padding: '6px 10px', border: '1px solid #0c2340', borderRadius: '5px', fontSize: '12px', color: '#1a1a1a', background: '#fff' }} 
              />
              <span style={{ color: '#333', fontSize: '12px', fontWeight: '600' }}>to</span>
              <input 
                type="date" 
                value={dateTo} 
                onChange={e => setDateTo(e.target.value)} 
                style={{ padding: '6px 10px', border: '1px solid #0c2340', borderRadius: '5px', fontSize: '12px', color: '#1a1a1a', background: '#fff' }} 
              />
            </div>
          )}
        </div>
      </div>

      {/* Content */}
      <div style={{ padding: '16px 30px' }}>
        {/* Alerts */}
        {summary?.alerts?.map(a => (
          <div 
            key={a.id} 
            style={{ background: '#fff8e1', border: '1px solid #ffe082', borderLeft: '4px solid #ffc107', color: '#856404', padding: '12px 14px', borderRadius: '6px', fontSize: '13px', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '10px' }}
          >
            <span>⚠</span>
            <span>{a.message}</span>
          </div>
        ))}

        {/* KPI Cards */}
        {summary ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '12px', marginBottom: '12px' }}>
            <div className="card-hover" style={{ animation: 'fadeIn 0.3s ease-out' }}>
              <KPICard label="Total interactions" value={`${fmtNum(summary.total_sessions)}`} sub="matches the filters" color="#0c2340" />
            </div>
            <div className="card-hover" style={{ animation: 'fadeIn 0.3s ease-out' }}>
              <KPICard label="Your Score" value={`${fmtNum(summary.unified_score)}`} sub="out of 100" color="#0c2340" />
            </div>
            <div className="card-hover" style={{ animation: 'fadeIn 0.3s ease-out 0.05s both' }}>
              <KPICard label="Avg presence score" value={`${fmtNum(summary.presence_rate)}`} sub="avg of measured scores" color="#0c2340" />
            </div>
            <div className="card-hover" style={{ animation: 'fadeIn 0.3s ease-out 0.1s both' }}>
              <KPICard label="Avg Response" value={`${fmtSec(summary.avg_response)}`} sub={`limit: ${thr?.responseTimeLimit ?? '—'}s`} color="#0c2340" />
            </div>
            <div className="card-hover" style={{ animation: 'fadeIn 0.3s ease-out 0.15s both' }}>
              <KPICard label="Feedback" value={`${fmtStars(summary.feedback)}`} sub="out of 5" color="#0c2340" />
            </div>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '12px', marginBottom: '12px' }}>
            {[1, 2, 3, 4, 5].map(i => <div key={i} style={{ background: '#e8e8e8', borderRadius: '10px', height: '120px' }} />)}
          </div>
        )}

        {/* Charts Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
          {/* Score Trend */}
          <div className="card-hover" style={cardStyle}>
            <h3 style={{ fontSize: '17px', fontWeight: '700', color: '#0c2340', marginBottom: '6px', marginTop: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#0c2340" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17" /><polyline points="16 7 22 7 22 13" /></svg>
              Your Score Trend
            </h3>
            <p style={{ fontSize: '12px', color: '#666', margin: '0 0 8px' }}>One point per day: your average score that day, out of 100. Higher is better.</p>
            {trendData.length > 0 ? (
              <ResponsiveContainer width="100%" height={320}>
                <LineChart data={trendData} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                  <XAxis dataKey="date" tick={{ fill: '#111827', fontSize: 13 }} tickFormatter={d => d.slice(5)} stroke="#9ca3af" />
                  <YAxis domain={[0, 100]} ticks={[0, 20, 40, 60, 80, 100]} tick={{ fill: '#111827', fontSize: 13 }} stroke="#9ca3af" />
                  <Tooltip labelFormatter={l => `Date: ${l}`} formatter={v => [`${Number(v).toFixed(1)} / 100`, 'Daily score']} contentStyle={{ background: '#fff', border: '2px solid #0c2340', borderRadius: '6px', boxShadow: '0 2px 8px rgba(12,35,64,0.15)', padding: '10px 14px', fontSize: '14px', color: '#0c2340' }} />
                  <Legend wrapperStyle={{ fontSize: '13px', paddingTop: '12px', color: '#0c2340' }} />
                  {Object.keys(trendData[0] || {}).filter(k => k !== 'date').map((name, i) => (
                    <Line key={name} type="monotone" dataKey={name} stroke={COLORS[name] || ['#0c2340', '#00a86b', '#ff6b35', '#9333ea'][i % 4]} strokeWidth={2.5} dot={{ r: 4 }} connectNulls />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div style={{ height: '300px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#999', fontSize: '13px' }}>No data available</div>
            )}
          </div>

          {/* Recent Interactions */}
          <div className="card-hover" style={cardStyle}>
            <h3 style={{ fontSize: '17px', fontWeight: '700', color: '#0c2340', marginBottom: '6px', marginTop: 0 }}>📋 Recent Interactions</h3>
            <p style={{ fontSize: '12px', color: '#666', marginBottom: '12px' }}>Last {interactions.length} interactions</p>
            <div style={{ maxHeight: '345px', overflowY: 'auto', border: '1px solid #e8e8e8', borderRadius: '6px' }}>
              <table style={{ width: '100%', fontSize: '12px', borderCollapse: 'collapse' }}>
                <thead style={{ position: 'sticky', top: 0, background: '#e8f1f5', zIndex: 10 }}>
                  <tr style={{ borderBottom: '2px solid #0c2340' }}>
                    {['Session', 'Time', 'Unified', 'Presence score', 'Expression (exp.)', 'Voice (exp.)', 'Response', 'Rating'].map(h => (
                      <th key={h} style={{ textAlign: h === 'Time' ? 'left' : 'center', padding: '10px 8px', color: '#0c2340', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.3px' }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {interactions.length > 0 ? (
                    interactions.map((i, idx) => (
                      <tr 
                        key={i.id} 
                        style={{ borderBottom: '1px solid #e8f1f5', transition: 'background 0.15s linear', background: idx % 2 === 0 ? '#fafbfc' : '#fff' }} 
                        onMouseEnter={e => e.currentTarget.style.background = '#e8f1f5'} 
                        onMouseLeave={e => e.currentTarget.style.background = idx % 2 === 0 ? '#fafbfc' : '#fff'}
                      >
                        <td style={{ padding: '10px 8px', color: '#374151', fontWeight: '700' }}>#{i.id}</td>
                        <td style={{ padding: '10px 8px', color: '#4b5563', fontWeight: '500' }}>{i.time || '—'}</td>
                        <td style={{ padding: '10px 8px', textAlign: 'center' }}>{scoreBox(fmtNum(i.unified_score), unifiedColor(i.unified_score, thr))}</td>
                        <td style={{ padding: '10px 8px', textAlign: 'center' }}>{scoreBox(fmtNum(i.presence_score), presenceColor(i.presence_score, thr))}</td>
                        <td style={{ padding: '10px 8px', textAlign: 'center' }}>{scoreBox(fmtPct(i.emotion), expressionColor(i.emotion, thr))}</td>
                        <td style={{ padding: '10px 8px', textAlign: 'center' }}>{scoreBox(fmtPct(i.voice), voiceColor(i.voice, thr))}</td>
                        <td style={{ padding: '10px 8px', textAlign: 'center' }}>{scoreBox(fmtSec(i.response), responseColor(i.response, thr))}</td>
                        <td onClick={() => i.feedback && window.alert('Rating: ' + i.feedback + ' star(s)\n\n' + (i.comment || 'No comment'))} style={{ padding: '10px 8px', textAlign: 'center', color: '#555', fontSize: '11px', cursor: i.feedback ? 'pointer' : 'default', textDecoration: i.feedback ? 'underline' : 'none' }}>{i.feedback ? `${i.feedback}★` : '—'}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="8" style={{ padding: '20px', textAlign: 'center', color: '#999', fontSize: '13px' }}>No interactions yet</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}