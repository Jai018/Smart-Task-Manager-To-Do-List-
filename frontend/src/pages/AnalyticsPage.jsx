import React, { useEffect, useState } from 'react';
import { analyticsApi } from '../api/analyticsApi';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, LineChart, Line, Legend
} from 'recharts';
import toast from 'react-hot-toast';

export default function AnalyticsPage() {
  const [weekly, setWeekly]   = useState(null);
  const [monthly, setMonthly] = useState(null);
  const [trends, setTrends]   = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      analyticsApi.getWeekly(),
      analyticsApi.getMonthly(),
      analyticsApi.getProductivity(),
    ])
      .then(([w, m, p]) => {
        setWeekly(w.data.data);
        setMonthly(m.data.data.monthly_data || []);
        setTrends(p.data.data.trends || []);
      })
      .catch((err) => {
        if (!err.response || err.code === 'ERR_NETWORK') {
          const demoTasks = JSON.parse(localStorage.getItem('demo_tasks') || '[]');
          const completed = demoTasks.filter(t => t.status === 'completed').length;
          const inProgress = demoTasks.filter(t => t.status === 'in_progress').length;
          const review = demoTasks.filter(t => t.status === 'review').length;
          const todo = demoTasks.filter(t => t.status === 'todo').length;

          setWeekly({
            status_breakdown: { todo, in_progress: inProgress, review, completed },
            category_breakdown: [
              { _id: 'work', count: demoTasks.filter(t => t.category === 'work').length },
              { _id: 'personal', count: demoTasks.filter(t => t.category === 'personal').length },
              { _id: 'college', count: demoTasks.filter(t => t.category === 'college').length },
              { _id: 'learning', count: demoTasks.filter(t => t.category === 'learning').length },
              { _id: 'other', count: demoTasks.filter(t => t.category === 'other').length },
            ].filter(c => c.count > 0)
          });

          setMonthly([
            { created: 2, completed: 1, high_priority: 1 },
            { created: 4, completed: 3, high_priority: 0 },
            { created: 1, completed: 0, high_priority: 1 },
            { created: demoTasks.length, completed, high_priority: demoTasks.filter(t => t.priority === 'high').length }
          ]);

          setTrends([
            { _id: 'Day 1', created: 1, completed: 1 },
            { _id: 'Day 2', created: 2, completed: 0 },
            { _id: 'Today', created: demoTasks.length, completed }
          ]);
        } else {
          toast.error('Failed to load analytics');
        }
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <div className="flex flex-col gap-4">
      {[1,2,3].map(i => <div key={i} className="skeleton" style={{ height: 300, borderRadius: 12 }} />)}
    </div>
  );

  const weeklyBarData = () => {
    const sb = weekly?.status_breakdown || {};
    return [
      { name: 'To Do',      tasks: sb.todo        || 0, fill: '#64748b' },
      { name: 'In Progress', tasks: sb.in_progress || 0, fill: '#6366f1' },
      { name: 'Review',     tasks: sb.review      || 0, fill: '#f59e0b' },
      { name: 'Completed',  tasks: sb.completed   || 0, fill: '#10b981' },
    ];
  };

  const monthlyLineData = monthly.map((d, i) => ({
    name: `W${i + 1}`,
    Created:   d.created,
    Completed: d.completed,
    'High Priority': d.high_priority,
  }));

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">📈 Analytics</h1>
        <p style={{ color: 'var(--text-muted)', marginTop: '0.25rem' }}>Your productivity at a glance</p>
      </div>

      {/* This Week Stats */}
      {weekly && (
        <div className="stats-grid" style={{ marginBottom: '1.5rem' }}>
          {Object.entries(weekly.status_breakdown || {}).map(([status, count]) => {
            const statusInfo = {
              todo:        { label: 'To Do',       icon: '📋', color: '#64748b' },
              in_progress: { label: 'In Progress', icon: '🔄', color: '#6366f1' },
              review:      { label: 'In Review',   icon: '👁️', color: '#f59e0b' },
              completed:   { label: 'Completed',   icon: '✅', color: '#10b981' },
            }[status];
            if (!statusInfo) return null;
            return (
              <div key={status} className="stat-card">
                <div className="stat-icon" style={{ background: `${statusInfo.color}20` }}>
                  {statusInfo.icon}
                </div>
                <div className="stat-info">
                  <div className="stat-value" style={{ color: statusInfo.color }}>{count}</div>
                  <div className="stat-label">{statusInfo.label} (This Week)</div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Charts */}
      <div className="flex flex-col gap-4">
        {/* Bar Chart: This Week */}
        <div className="chart-container">
          <div className="chart-title">📅 This Week's Task Breakdown</div>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={weeklyBarData()} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis dataKey="name" tick={{ fill: '#64748b', fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fill: '#64748b', fontSize: 12 }} />
              <Tooltip contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border-default)', borderRadius: 8 }} />
              <Bar dataKey="tasks" radius={[6, 6, 0, 0]}>
                {weeklyBarData().map((entry, i) => (
                  <rect key={i} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Line Chart: Monthly */}
        {monthlyLineData.length > 0 && (
          <div className="chart-container">
            <div className="chart-title">📆 Monthly Trend (Last 30 Days)</div>
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={monthlyLineData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="name" tick={{ fill: '#64748b', fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fill: '#64748b', fontSize: 12 }} />
                <Tooltip contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border-default)', borderRadius: 8 }} />
                <Legend formatter={v => <span style={{ color: 'var(--text-secondary)', fontSize: 12 }}>{v}</span>} />
                <Line type="monotone" dataKey="Created"       stroke="#6366f1" strokeWidth={2} dot={{ r: 4 }} />
                <Line type="monotone" dataKey="Completed"     stroke="#10b981" strokeWidth={2} dot={{ r: 4 }} />
                <Line type="monotone" dataKey="High Priority" stroke="#ef4444" strokeWidth={2} strokeDasharray="4 4" dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* 30-Day Trend */}
        {trends.length > 0 && (
          <div className="chart-container">
            <div className="chart-title">📈 Daily Activity (Last 30 Days)</div>
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={trends} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="_id" tick={{ fill: '#64748b', fontSize: 10 }} interval={4} />
                <YAxis allowDecimals={false} tick={{ fill: '#64748b', fontSize: 11 }} />
                <Tooltip contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border-default)', borderRadius: 8 }} />
                <Line type="monotone" dataKey="created"   stroke="#6366f1" strokeWidth={2} name="Created"   />
                <Line type="monotone" dataKey="completed" stroke="#10b981" strokeWidth={2} name="Completed" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Category Breakdown */}
        {weekly?.category_breakdown?.length > 0 && (
          <div className="card">
            <div className="chart-title" style={{ marginBottom: '1rem' }}>📂 Task Categories (This Week)</div>
            <div className="flex flex-col gap-3">
              {weekly.category_breakdown.map((cat, i) => {
                const total = weekly.category_breakdown.reduce((s, c) => s + c.count, 0) || 1;
                const pct = Math.round(cat.count / total * 100);
                return (
                  <div key={i}>
                    <div className="flex justify-between mb-1">
                      <span style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', textTransform: 'capitalize' }}>{cat._id || 'other'}</span>
                      <span style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--primary-400)' }}>{cat.count} ({pct}%)</span>
                    </div>
                    <div className="progress-bar-container">
                      <div className="progress-bar-fill" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
