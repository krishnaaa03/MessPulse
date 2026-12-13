import { useEffect, useState } from 'react';
import api from '../api';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  BarChart3,
  BrainCircuit,
  ClipboardPlus,
  ScanLine,
  MessageSquareWarning,
  Users,
  Trash2,
  Star,
  CheckCircle2,
} from 'lucide-react';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export default function AdminDashboard({ user }) {
  const [tab, setTab] = useState('analytics');
  const [summary, setSummary] = useState(null);
  const [wasteLogs, setWasteLogs] = useState([]);
  const [feedbacks, setFeedbacks] = useState([]);
  const [sentimentFilter, setSentimentFilter] = useState('All');

  // ML Predictor state
  const [mlForm, setMlForm] = useState({
    meal_type: 'Lunch',
    day_of_week: 0,
    students_present: 420,
    food_prepared_kg: 185,
    is_special_menu: 0,
  });
  const [mlResult, setMlResult] = useState(null);

  // Admin Waste Logger state
  const [wasteForm, setWasteForm] = useState({
    log_date: new Date().toISOString().split('T')[0],
    meal_type: 'Lunch',
    students_present: 410,
    food_prepared_kg: 180,
    food_wasted_kg: 18.5,
    is_weekend: 0,
    is_special_menu: 0,
  });
  const [wasteMsg, setWasteMsg] = useState('');

  // Admin QR Check-in Counter state
  const [scanRoll, setScanRoll] = useState('CS2024001');
  const [scanMeal, setScanMeal] = useState('Lunch');
  const [scanMsg, setScanMsg] = useState('');

  const loadAdminData = async () => {
    try {
      const [sumRes, wasteRes, fbRes] = await Promise.all([
        api.get('/api/analytics/summary'),
        api.get('/api/waste/logs?limit=24'),
        api.get('/api/feedback?limit=30'),
      ]);
      setSummary(sumRes.data);
      setWasteLogs(wasteRes.data);
      setFeedbacks(fbRes.data);
    } catch (err) {
      console.error('Error loading admin data:', err);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  const runPrediction = async (e) => {
    e.preventDefault();
    const { data } = await api.get('/api/ml/predict', { params: mlForm });
    setMlResult(data);
  };

  const handleLogWaste = async (e) => {
    e.preventDefault();
    setWasteMsg('');
    try {
      await api.post('/api/waste/log', wasteForm);
      setWasteMsg('✅ Waste log saved to PostgreSQL & ML dataset updated.');
      loadAdminData();
    } catch (err) {
      setWasteMsg(`❌ ${err.response?.data?.detail || 'Failed to save waste log'}`);
    }
  };

  const handleCheckIn = async (e) => {
    e.preventDefault();
    setScanMsg('');
    try {
      const { data } = await api.post('/api/attendance/mark', {
        roll_number: scanRoll,
        meal_type: scanMeal,
      });
      setScanMsg(`✅ ${data.message}`);
      loadAdminData();
    } catch (err) {
      setScanMsg(`❌ ${err.response?.data?.detail || 'Check-in failed'}`);
    }
  };

  const sentimentData = summary
    ? [
        { name: 'Positive', count: summary.sentiment_breakdown?.Positive || 0, color: '#10b981' },
        { name: 'Neutral', count: summary.sentiment_breakdown?.Neutral || 0, color: '#64748b' },
        { name: 'Negative', count: summary.sentiment_breakdown?.Negative || 0, color: '#ef4444' },
      ]
    : [];

  const filteredFeedbacks =
    sentimentFilter === 'All'
      ? feedbacks
      : feedbacks.filter((f) => f.sentiment_label === sentimentFilter);

  const tabs = [
    { id: 'analytics', label: 'Analytics & Sentiment', icon: BarChart3 },
    { id: 'ml', label: 'ML Forecaster', icon: BrainCircuit },
    { id: 'waste', label: 'Log Daily Waste', icon: ClipboardPlus },
    { id: 'checkin', label: 'QR Check-in Counter', icon: ScanLine },
    { id: 'monitor', label: 'Feedback Monitor', icon: MessageSquareWarning },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 py-6">
      {/* Admin Header Banner */}
      <div className="bg-gradient-to-r from-indigo-950/80 to-slate-900 border border-indigo-800/40 rounded-2xl p-5 mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs text-indigo-400 font-medium uppercase tracking-wider">Admin Operations Console</p>
          <h1 className="text-xl font-bold mt-0.5">Mess Control Center — {user.name}</h1>
          <p className="text-xs text-slate-400 mt-1">Real-time PostgreSQL analytics, Scikit-learn waste forecasting & NLP sentiment monitoring</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 mb-6 border-b border-slate-800 pb-4">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition cursor-pointer ${
              tab === id
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: ANALYTICS & SENTIMENT */}
      {tab === 'analytics' && summary && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard icon={Users} label="Total Hostel Students" value={summary.total_students} sub="Seeded in PostgreSQL" />
            <StatCard icon={CheckCircle2} label="Today's Check-ins" value={summary.today_attendance} sub="Verified at mess counter" />
            <StatCard icon={Trash2} label="Avg Waste / Meal" value={`${summary.avg_waste_kg} kg`} sub={`ML MAE: ${summary.ml_metrics?.model_mae_kg ?? '-'} kg`} />
            <StatCard icon={Star} label="Avg Feedback Rating" value={`${summary.avg_rating} / 5`} sub={`-${summary.ml_metrics?.mae_reduction_pct ?? 0}% ML error vs baseline`} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-xl p-5">
              <h2 className="text-base font-semibold mb-1">Food Waste Trend (kg)</h2>
              <p className="text-xs text-slate-400 mb-4">Last 24 logged meals</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={wasteLogs}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="log_date" stroke="#64748b" fontSize={11} />
                    <YAxis stroke="#64748b" fontSize={11} />
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155' }} />
                    <Area type="monotone" dataKey="food_wasted_kg" stroke="#6366f1" fill="#6366f133" name="Wasted (kg)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
              <h2 className="text-base font-semibold mb-1">Feedback Sentiment (NLP)</h2>
              <p className="text-xs text-slate-400 mb-4">TextBlob polarity distribution</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={sentimentData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="name" stroke="#64748b" fontSize={12} />
                    <YAxis stroke="#64748b" fontSize={11} />
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155' }} />
                    <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                      {sentimentData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ML FORECASTER */}
      {tab === 'ml' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={runPrediction} className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
            <h2 className="text-lg font-semibold">ML Waste & Prep Forecaster</h2>
            <p className="text-xs text-slate-400">GradientBoostingRegressor trained on temporal rolling waste features.</p>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-slate-400">Meal Type</label>
                <select className="mt-1 w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-sm" value={mlForm.meal_type} onChange={(e) => setMlForm({ ...mlForm, meal_type: e.target.value })}>
                  <option>Breakfast</option><option>Lunch</option><option>Dinner</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-400">Day of Week</label>
                <select className="mt-1 w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-sm" value={mlForm.day_of_week} onChange={(e) => setMlForm({ ...mlForm, day_of_week: Number(e.target.value) })}>
                  {DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-slate-400">Expected Students</label>
                <input type="number" className="mt-1 w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-sm" value={mlForm.students_present} onChange={(e) => setMlForm({ ...mlForm, students_present: Number(e.target.value) })} />
              </div>
              <div>
                <label className="text-xs text-slate-400">Planned Food (kg)</label>
                <input type="number" className="mt-1 w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-sm" value={mlForm.food_prepared_kg} onChange={(e) => setMlForm({ ...mlForm, food_prepared_kg: Number(e.target.value) })} />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-300">
              <input type="checkbox" checked={mlForm.is_special_menu === 1} onChange={(e) => setMlForm({ ...mlForm, is_special_menu: e.target.checked ? 1 : 0 })} />
              Special Menu Day
            </label>
            <button className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 rounded-lg font-medium text-sm cursor-pointer">
              Run ML Forecast
            </button>
          </form>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col justify-center">
            {mlResult ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30">
                  <p className="text-xs text-amber-300">Predicted Waste</p>
                  <p className="text-3xl font-bold text-amber-400">{mlResult.predicted_waste_kg} kg</p>
                </div>
                <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
                  <p className="text-xs text-emerald-300">Recommended Cook Quantity</p>
                  <p className="text-3xl font-bold text-emerald-400">{mlResult.recommended_prepare_kg} kg</p>
                </div>
                <div className="text-xs text-slate-400 pt-2 border-t border-slate-800 space-y-1">
                  <p>Baseline MAE: <span className="text-slate-200">{mlResult.model_metrics.baseline_mae_kg} kg</span></p>
                  <p>Model MAE: <span className="text-emerald-400">{mlResult.model_metrics.model_mae_kg} kg</span> ({mlResult.model_metrics.mae_reduction_pct}% error reduction)</p>
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-400 text-center">Run a forecast to get recommended cooking quantities.</p>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: LOG DAILY WASTE (ADMIN ONLY) */}
      {tab === 'waste' && (
        <form onSubmit={handleLogWaste} className="max-w-xl bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
          <h2 className="text-lg font-semibold">Record Daily Meal Waste</h2>
          <p className="text-xs text-slate-400">New entries are stored in Neon PostgreSQL and automatically included in future ML training.</p>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-slate-400">Date</label>
              <input type="date" required className="mt-1 w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-sm" value={wasteForm.log_date} onChange={(e) => setWasteForm({ ...wasteForm, log_date: e.target.value })} />
            </div>
            <div>
              <label className="text-xs text-slate-400">Meal Type</label>
              <select className="mt-1 w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-sm" value={wasteForm.meal_type} onChange={(e) => setWasteForm({ ...wasteForm, meal_type: e.target.value })}>
                <option>Breakfast</option><option>Lunch</option><option>Dinner</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-xs text-slate-400">Students Present</label>
              <input type="number" required className="mt-1 w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-sm" value={wasteForm.students_present} onChange={(e) => setWasteForm({ ...wasteForm, students_present: Number(e.target.value) })} />
            </div>
            <div>
              <label className="text-xs text-slate-400">Prepared (kg)</label>
              <input type="number" step="0.1" required className="mt-1 w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-sm" value={wasteForm.food_prepared_kg} onChange={(e) => setWasteForm({ ...wasteForm, food_prepared_kg: Number(e.target.value) })} />
            </div>
            <div>
              <label className="text-xs text-slate-400">Wasted (kg)</label>
              <input type="number" step="0.1" required className="mt-1 w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-sm" value={wasteForm.food_wasted_kg} onChange={(e) => setWasteForm({ ...wasteForm, food_wasted_kg: Number(e.target.value) })} />
            </div>
          </div>
          <button className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 rounded-lg font-medium text-sm cursor-pointer">
            Save Waste Log
          </button>
          {wasteMsg && <p className="text-xs text-slate-200">{wasteMsg}</p>}
        </form>
      )}

      {/* TAB 4: QR CHECK-IN COUNTER (ADMIN ONLY) */}
      {tab === 'checkin' && (
        <div className="max-w-lg bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
          <h2 className="text-lg font-semibold">Mess Counter QR Check-in</h2>
          <p className="text-xs text-slate-400">Verify student roll number from their QR pass to mark meal attendance (prevents duplicate check-ins).</p>
          <form onSubmit={handleCheckIn} className="space-y-3">
            <input
              type="text"
              placeholder="Student Roll Number (e.g. CS2024001)"
              className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-lg text-sm"
              value={scanRoll}
              onChange={(e) => setScanRoll(e.target.value)}
              required
            />
            <select
              className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-lg text-sm"
              value={scanMeal}
              onChange={(e) => setScanMeal(e.target.value)}
            >
              <option>Breakfast</option><option>Lunch</option><option>Dinner</option>
            </select>
            <button className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-sm font-medium cursor-pointer">
              Verify & Mark Student Present
            </button>
          </form>
          {scanMsg && <p className="text-sm text-slate-200">{scanMsg}</p>}
        </div>
      )}

      {/* TAB 5: FEEDBACK SENTIMENT MONITOR */}
      {tab === 'monitor' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            {['All', 'Negative', 'Neutral', 'Positive'].map((f) => (
              <button
                key={f}
                onClick={() => setSentimentFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                  sentimentFilter === f ? 'bg-indigo-600 text-white' : 'bg-slate-900 border border-slate-800 text-slate-400'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
          <div className="space-y-3">
            {filteredFeedbacks.map((f) => (
              <div key={f.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex justify-between items-start gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
                    <span className="font-semibold text-slate-200">{f.meal_type}</span>
                    <span>•</span>
                    <span className="text-amber-400">{'★'.repeat(f.rating)}</span>
                  </div>
                  <p className="text-sm text-slate-300">{f.comment}</p>
                </div>
                <span className={`px-2.5 py-1 rounded-full text-xs font-medium shrink-0 ${
                  f.sentiment_label === 'Positive'
                    ? 'bg-emerald-500/15 text-emerald-400'
                    : f.sentiment_label === 'Negative'
                    ? 'bg-red-500/15 text-red-400'
                    : 'bg-slate-700 text-slate-300'
                }`}>
                  {f.sentiment_label} ({f.sentiment_score})
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ icon: Icon, label, value, sub }) {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs text-slate-400">{label}</span>
        <Icon className="w-4 h-4 text-indigo-400" />
      </div>
      <p className="text-2xl font-bold">{value}</p>
      <p className="text-xs text-slate-500 mt-1">{sub}</p>
    </div>
  );
}