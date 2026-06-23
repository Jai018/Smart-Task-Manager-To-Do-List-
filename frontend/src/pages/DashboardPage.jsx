import React, { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { analyticsApi, aiApi } from '../api/analyticsApi';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Legend
} from 'recharts';
import toast from 'react-hot-toast';
import dayjs from 'dayjs';

const STAT_CARDS = [
  { key: 'total_tasks',     label: 'Total Tasks',     icon: '📋', color: '#6366f1' },
  { key: 'completed_tasks', label: 'Completed',       icon: '✅', color: '#10b981' },
  { key: 'in_progress_tasks',label: 'In Progress',    icon: '🔄', color: '#06b6d4' },
  { key: 'overdue_tasks',   label: 'Overdue',         icon: '⚠️', color: '#ef4444' },
  { key: 'due_today',       label: 'Due Today',       icon: '📅', color: '#f59e0b' },
];

const PIE_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#94a3b8'];

export default function DashboardPage() {
  const { user } = useSelector(s => s.auth);
  const [overview, setOverview] = useState(null);
  const [trends, setTrends] = useState([]);
  const [weekly, setWeekly] = useState(null);
  const [insights, setInsights] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboard();
  }, []);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const [overviewRes, trendsRes, weeklyRes] = await Promise.all([
        analyticsApi.getOverview(),
        analyticsApi.getProductivity(),
        analyticsApi.getWeekly(),
      ]);
      setOverview(overviewRes.data.data);
      setTrends(trendsRes.data.data.trends || []);
      setWeekly(weeklyRes.data.data);

      // Load AI insights in background
      aiApi.insights().then(r => setInsights(r.data.data.insights)).catch(() => {});
    } catch (err) {
      if (!err.response || err.code === 'ERR_NETWORK') {
        // --- Demo Mode Fallback ---
        const demoTasks = JSON.parse(localStorage.getItem('demo_tasks') || '[]');
        
        const completed = demoTasks.filter(t => t.status === 'completed').length;
        const inProgress = demoTasks.filter(t => t.status === 'in_progress').length;
        const review = demoTasks.filter(t => t.status === 'review').length;
        const todo = demoTasks.filter(t => t.status === 'todo').length;
        
        const overdue = demoTasks.filter(t => {
          if (!t.due_date || t.status === 'completed') return false;
          return dayjs(t.due_date).isBefore(dayjs(), 'day');
        }).length;
        
        const dueToday = demoTasks.filter(t => {
          if (!t.due_date) return false;
          return dayjs(t.due_date).isSame(dayjs(), 'day');
        }).length;

        const rate = demoTasks.length ? Math.round((completed / demoTasks.length) * 100) : 0;

        setOverview({
          total_tasks: demoTasks.length,
          completed_tasks: completed,
          in_progress_tasks: inProgress,
          overdue_tasks: overdue,
          due_today: dueToday,
          completion_rate: rate,
          priority_breakdown: {
            high: demoTasks.filter(t => t.priority === 'high').length,
            medium: demoTasks.filter(t => t.priority === 'medium').length,
            low: demoTasks.filter(t => t.priority === 'low').length,
          }
        });

        setTrends([
          { _id: dayjs().subtract(2, 'day').format('MM-DD'), created: 2, completed: 1 },
          { _id: dayjs().subtract(1, 'day').format('MM-DD'), created: 3, completed: 2 },
          { _id: dayjs().format('MM-DD'), created: demoTasks.length, completed: completed }
        ]);

        setWeekly({
          status_breakdown: { completed, in_progress: inProgress, review, todo }
        });

        setInsights('💡 (Demo Mode) Keep creating tasks! Connect your backend to unlock AI Productivity Insights and real trend analysis.');
      } else {
        toast.error('Failed to load dashboard data');
      }
    } finally {
      setLoading(false);
    }
  };

  const getPieData = () => {
    if (!weekly?.status_breakdown) return [];
    const sb = weekly.status_breakdown;
    return [
      { name: 'Completed',  value: sb.completed  || 0 },
      { name: 'In Progress', value: sb.in_progress || 0 },
      { name: 'Review',     value: sb.review      || 0 },
      { name: 'To Do',      value: sb.todo        || 0 },
    ].filter(d => d.value > 0);
  };

  const greeting = () => {
    const h = new Date().getHours();
    if (h < 12) return '🌅 Good morning';
    if (h < 17) return '☀️ Good afternoon';
    return '🌙 Good evening';
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        <div className="skeleton" style={{ height: 60, borderRadius: 12 }} />
        <div className="stats-grid">
          {[1,2,3,4,5].map(i => <div key={i} className="skeleton" style={{ height: 100, borderRadius: 12 }} />)}
        </div>
        <div className="skeleton" style={{ height: 300, borderRadius: 12 }} />
      </div>
    );
  }

  return (
    <div style={{ animation: 'slideIn 0.4s ease' }}>
      {/* Header */}
      <div className="page-header">
        <h1 className="page-title">{greeting()}, {user?.name?.split(' ')[0]}!</h1>
        <p style={{ color: 'var(--text-muted)', marginTop: '0.25rem' }}>
          {dayjs().format('dddd, MMMM D, YYYY')} · Here's your productivity overview
        </p>
      </div>

      {/* Stat Cards */}
      <div className="stats-grid">
        {STAT_CARDS.map(card => (
          <div key={card.key} className="stat-card" style={{ cursor: 'default' }}>
            <div className="stat-icon" style={{ background: `${card.color}20` }}>
              <span>{card.icon}</span>
            </div>
            <div className="stat-info">
              <div className="stat-value" style={{ color: card.color }}>
                {overview?.[card.key] ?? '—'}
              </div>
              <div className="stat-label">{card.label}</div>
            </div>
          </div>
        ))}

        {/* Completion Rate */}
        <div className="stat-card" style={{ cursor: 'default' }}>
          <div className="stat-icon" style={{ background: 'rgba(139,92,246,0.15)' }}>
            <span>🎯</span>
          </div>
          <div className="stat-info">
            <div className="stat-value" style={{ color: '#8b5cf6' }}>
              {overview?.completion_rate ?? 0}%
            </div>
            <div className="stat-label">Completion Rate</div>
            <div className="progress-bar-container" style={{ marginTop: '0.5rem' }}>
              <div
                className="progress-bar-fill"
                style={{ width: `${overview?.completion_rate ?? 0}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid-2" style={{ marginBottom: '1.5rem' }}>
        {/* Area Chart: 30-day trends */}
        <div className="chart-container">
          <div className="chart-title">📈 30-Day Productivity Trends</div>
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={trends} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="gradCreated" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#6366f1" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gradCompleted" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#10b981" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis dataKey="_id" tick={{ fill: '#64748b', fontSize: 11 }} tickLine={false} />
              <YAxis tick={{ fill: '#64748b', fontSize: 11 }} tickLine={false} axisLine={false} />
              <Tooltip
                contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border-default)', borderRadius: 8, color: 'var(--text-primary)' }}
              />
              <Area type="monotone" dataKey="created"   stroke="#6366f1" fill="url(#gradCreated)"   strokeWidth={2} name="Created" />
              <Area type="monotone" dataKey="completed" stroke="#10b981" fill="url(#gradCompleted)" strokeWidth={2} name="Completed" />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Pie Chart: weekly status */}
        <div className="chart-container">
          <div className="chart-title">🥧 This Week's Task Status</div>
          {getPieData().length > 0 ? (
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie
                  data={getPieData()}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={95}
                  paddingAngle={4}
                  dataKey="value"
                >
                  {getPieData().map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border-default)', borderRadius: 8 }} />
                <Legend formatter={(v) => <span style={{ color: 'var(--text-secondary)', fontSize: 12 }}>{v}</span>} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="empty-state" style={{ padding: '2rem' }}>
              <div className="empty-state-icon">📊</div>
              <p>No tasks this week yet</p>
            </div>
          )}
        </div>
      </div>

      {/* AI Insights */}
      {insights && (
        <div className="card" style={{ marginBottom: '1.5rem', background: 'linear-gradient(135deg, rgba(99,102,241,0.08), rgba(139,92,246,0.08))' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
            <div style={{ width: 36, height: 36, background: 'var(--gradient-primary)', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.1rem' }}>🤖</div>
            <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700 }}>AI Productivity Insights</h3>
          </div>
          <div style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', lineHeight: 1.7, whiteSpace: 'pre-line' }}>
            {insights}
          </div>
        </div>
      )}

      {/* Priority Breakdown */}
      {overview?.priority_breakdown && (
        <div className="card">
          <div className="chart-title" style={{ marginBottom: '1rem' }}>🎯 Priority Distribution</div>
          <div className="flex flex-col gap-3">
            {[
              { key: 'high',   label: 'High Priority',   color: '#ef4444', icon: '🔴' },
              { key: 'medium', label: 'Medium Priority', color: '#f59e0b', icon: '🟡' },
              { key: 'low',    label: 'Low Priority',    color: '#10b981', icon: '🟢' },
            ].map(p => {
              const count = overview.priority_breakdown[p.key] || 0;
              const total = overview.total_tasks || 1;
              const pct = Math.round(count / total * 100);
              return (
                <div key={p.key}>
                  <div className="flex justify-between mb-1">
                    <span style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>{p.icon} {p.label}</span>
                    <span style={{ fontSize: '0.875rem', fontWeight: 600, color: p.color }}>{count} ({pct}%)</span>
                  </div>
                  <div className="progress-bar-container">
                    <div className="progress-bar-fill" style={{ width: `${pct}%`, background: `linear-gradient(90deg, ${p.color}, ${p.color}aa)` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
