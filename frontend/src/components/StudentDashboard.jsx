import { useEffect, useState } from 'react';
import api from '../api';
import { QRCodeSVG } from 'qrcode.react';
import {
  QrCode,
  CalendarDays,
  MessageSquare,
  CheckCircle2,
  Utensils,
} from 'lucide-react';

const TODAY_NAME = new Date().toLocaleDateString('en-US', { weekday: 'long' });

export default function StudentDashboard({ user }) {
  const [tab, setTab] = useState('pass');
  const [menu, setMenu] = useState([]);
  const [myAttendance, setMyAttendance] = useState([]);
  const [feedbacks, setFeedbacks] = useState([]);
  const [fbForm, setFbForm] = useState({ meal_type: 'Lunch', rating: 5, comment: '' });
  const [fbStatus, setFbStatus] = useState('');

  const loadStudentData = async () => {
    try {
      const [menuRes, attRes, fbRes] = await Promise.all([
        api.get('/api/menu'),
        api.get('/api/attendance/my'),
        api.get('/api/feedback?limit=10'),
      ]);
      setMenu(menuRes.data);
      setMyAttendance(attRes.data);
      setFeedbacks(fbRes.data);
    } catch (err) {
      console.error('Error loading student data:', err);
    }
  };

  useEffect(() => {
    loadStudentData();
  }, []);

  const todaysMenu = menu.filter((m) => m.day_of_week === TODAY_NAME);

  const handleFeedback = async (e) => {
    e.preventDefault();
    setFbStatus('');
    try {
      const { data } = await api.post('/api/feedback', fbForm);
      setFbStatus(`Submitted! AI Sentiment: ${data.sentiment_label} (${data.sentiment_score})`);
      setFbForm({ ...fbForm, comment: '' });
      loadStudentData();
    } catch (err) {
      setFbStatus(err.response?.data?.detail || 'Failed to submit feedback');
    }
  };

  const tabs = [
    { id: 'pass', label: 'My Meal Pass', icon: QrCode },
    { id: 'menu', label: 'Weekly Menu', icon: CalendarDays },
    { id: 'feedback', label: 'Rate a Meal', icon: MessageSquare },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 py-6">
      {/* Student Welcome Banner */}
      <div className="bg-gradient-to-r from-emerald-950/80 to-slate-900 border border-emerald-800/40 rounded-2xl p-5 mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs text-emerald-400 font-medium uppercase tracking-wider">Student Portal</p>
          <h1 className="text-xl font-bold mt-0.5">Welcome back, {user.name}</h1>
          <p className="text-xs text-slate-400 mt-1">
            Roll No: <span className="text-slate-200">{user.roll_number || 'N/A'}</span> • {user.hostel_block}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs text-slate-400">Today</p>
          <p className="text-sm font-semibold text-emerald-300">{TODAY_NAME}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 mb-6">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition cursor-pointer ${
              tab === id
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: QR PASS + TODAY'S MENU + ATTENDANCE HISTORY */}
      {tab === 'pass' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col items-center text-center">
            <h2 className="text-base font-semibold mb-1">Digital Mess QR Pass</h2>
            <p className="text-xs text-slate-400 mb-4">Show at counter to check in</p>
            <div className="p-4 bg-white rounded-xl shadow-inner">
              <QRCodeSVG
                value={JSON.stringify({ roll: user.roll_number, name: user.name })}
                size={165}
              />
            </div>
            <p className="mt-4 text-sm font-mono font-semibold text-emerald-400">
              {user.roll_number}
            </p>
            <p className="text-xs text-slate-500">{user.hostel_block}</p>
          </div>

          <div className="md:col-span-2 space-y-6">
            {/* Today's Menu */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
              <div className="flex items-center gap-2 mb-4">
                <Utensils className="w-4 h-4 text-emerald-400" />
                <h2 className="text-base font-semibold">Today&apos;s Menu ({TODAY_NAME})</h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {todaysMenu.map((m) => (
                  <div key={m.id} className="bg-slate-800/60 border border-slate-700/60 rounded-lg p-3.5">
                    <div className="flex justify-between items-center mb-1.5">
                      <span className="text-xs font-semibold text-emerald-400">{m.meal_type}</span>
                      <span className="text-[11px] text-slate-400">{m.calories} kcal</span>
                    </div>
                    <p className="text-xs text-slate-200 leading-relaxed">{m.items}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Attendance History */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
              <div className="flex items-center gap-2 mb-3">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <h2 className="text-base font-semibold">My Recent Meal Check-ins</h2>
              </div>
              {myAttendance.length === 0 ? (
                <p className="text-xs text-slate-500">No meal check-ins recorded yet. Ask admin to scan your roll number.</p>
              ) : (
                <div className="space-y-2">
                  {myAttendance.slice(0, 6).map((a) => (
                    <div key={a.id} className="flex justify-between items-center bg-slate-800/50 px-3.5 py-2 rounded-lg text-xs">
                      <span className="font-medium text-slate-200">{a.meal_type}</span>
                      <span className="text-slate-400">{a.meal_date}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: FULL WEEKLY MENU */}
      {tab === 'menu' && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-800/80 text-slate-300 text-xs uppercase">
              <tr>
                <th className="px-4 py-3">Day</th>
                <th className="px-4 py-3">Meal</th>
                <th className="px-4 py-3">Dishes</th>
                <th className="px-4 py-3">Calories</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {menu.map((m) => (
                <tr key={m.id} className={m.day_of_week === TODAY_NAME ? 'bg-emerald-500/5' : 'hover:bg-slate-800/40'}>
                  <td className="px-4 py-3 font-medium">
                    {m.day_of_week}
                    {m.day_of_week === TODAY_NAME && (
                      <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400">Today</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-emerald-400">{m.meal_type}</td>
                  <td className="px-4 py-3 text-slate-300">{m.items}</td>
                  <td className="px-4 py-3 text-slate-400">{m.calories} kcal</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 3: SUBMIT FEEDBACK */}
      {tab === 'feedback' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form onSubmit={handleFeedback} className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4 h-fit">
            <h2 className="text-base font-semibold">Rate Today&apos;s Meal</h2>
            <div className="grid grid-cols-2 gap-3">
              <select
                className="px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-sm"
                value={fbForm.meal_type}
                onChange={(e) => setFbForm({ ...fbForm, meal_type: e.target.value })}
              >
                <option>Breakfast</option>
                <option>Lunch</option>
                <option>Dinner</option>
              </select>
              <select
                className="px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-sm"
                value={fbForm.rating}
                onChange={(e) => setFbForm({ ...fbForm, rating: Number(e.target.value) })}
              >
                {[5, 4, 3, 2, 1].map((r) => <option key={r} value={r}>{r} Stars</option>)}
              </select>
            </div>
            <textarea
              rows={3}
              required
              placeholder="Share your feedback on taste, hygiene, or portion size..."
              className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-sm"
              value={fbForm.comment}
              onChange={(e) => setFbForm({ ...fbForm, comment: e.target.value })}
            />
            <button className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 rounded-lg text-sm font-medium cursor-pointer">
              Submit Feedback
            </button>
            {fbStatus && <p className="text-xs text-emerald-400">{fbStatus}</p>}
          </form>

          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-sm font-semibold text-slate-300">Recent Community Reviews</h3>
            {feedbacks.map((f) => (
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
                  {f.sentiment_label}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}