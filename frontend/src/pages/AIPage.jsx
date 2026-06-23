import React, { useState, useRef, useEffect } from 'react';
import { aiApi } from '../api/analyticsApi';
import toast from 'react-hot-toast';
import ReactMarkdown from 'react-markdown';

const SUGGESTIONS = [
  "What tasks are due today?",
  "Show my pending tasks",
  "Show high-priority tasks",
  "Summarize this week's progress",
  "How am I doing this month?",
];

export default function AIPage() {
  const [messages, setMessages] = useState([
    { role: 'ai', content: "👋 Hi! I'm your AI task assistant. Ask me anything about your tasks, deadlines, progress, or productivity!" }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [insights, setInsights] = useState(null);
  const [insightsLoading, setInsightsLoading] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async (msg = input) => {
    const text = msg.trim();
    if (!text) return;

    setMessages(prev => [...prev, { role: 'user', content: text }]);
    setInput('');
    setLoading(true);

    try {
      const res = await aiApi.chat(text);
      setMessages(prev => [...prev, { role: 'ai', content: res.data.data.reply }]);
    } catch (err) {
      if (!err.response || err.code === 'ERR_NETWORK') {
        setMessages(prev => [...prev, { role: 'ai', content: "⚡ **Demo Mode Active:** The backend is offline so I can't reach the Gemini API right now.\n\nTo talk to me, please start the Python Flask server and add your Google Gemini API key to the `.env` file!" }]);
      } else {
        setMessages(prev => [...prev, { role: 'ai', content: "⚠️ Sorry, I couldn't process your request. Please try again." }]);
      }
    } finally {
      setLoading(false);
    }
  };

  const loadInsights = async () => {
    setInsightsLoading(true);
    try {
      const res = await aiApi.insights();
      setInsights(res.data.data);
    } catch (err) {
      if (!err.response || err.code === 'ERR_NETWORK') {
        const demoTasks = JSON.parse(localStorage.getItem('demo_tasks') || '[]');
        const completed = demoTasks.filter(t => t.status === 'completed').length;
        setInsights({
          stats: {
            total_tasks: demoTasks.length,
            completed_tasks: completed,
            completion_rate: demoTasks.length ? Math.round((completed / demoTasks.length) * 100) : 0,
            most_active_day: 'Today',
          },
          insights: "💡 **Demo Mode Insights:**\n\nYou are currently running without the backend server. Your tasks are being saved locally in your browser.\n\nTo generate real AI productivity insights based on your task history, run the Python backend and ensure you have configured a Gemini API key."
        });
      } else {
        toast.error('Failed to load AI insights');
      }
    } finally {
      setInsightsLoading(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">🤖 AI Assistant</h1>
        <p style={{ color: 'var(--text-muted)', marginTop: '0.25rem' }}>Powered by Google Gemini AI</p>
      </div>

      <div className="grid-2" style={{ gap: '1.5rem', alignItems: 'start' }}>
        {/* Chat Panel */}
        <div className="card" style={{ padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', height: 580 }}>
          {/* Chat Header */}
          <div style={{ background: 'var(--gradient-primary)', padding: '1rem 1.25rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{ width: 36, height: 36, background: 'rgba(255,255,255,0.2)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.1rem' }}>🤖</div>
            <div>
              <div style={{ fontWeight: 700, color: 'white', fontSize: '0.9375rem' }}>SmartTask AI</div>
              <div style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.7)' }}>● Online · Powered by Gemini</div>
            </div>
          </div>

          {/* Messages */}
          <div className="ai-chat-messages" style={{ flex: 1 }}>
            {messages.map((msg, i) => (
              <div key={i} className={`chat-message ${msg.role}`}>
                {msg.role === 'ai' && (
                  <div style={{ width: 28, height: 28, background: 'var(--gradient-primary)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.875rem', flexShrink: 0, marginTop: 'auto' }}>🤖</div>
                )}
                <div className="chat-bubble" style={{ maxWidth: '85%', padding: '0.75rem 1rem' }}>
                  <ReactMarkdown>{msg.content}</ReactMarkdown>
                </div>
              </div>
            ))}

            {loading && (
              <div className="chat-message ai">
                <div style={{ width: 28, height: 28, background: 'var(--gradient-primary)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.875rem' }}>🤖</div>
                <div className="chat-bubble">
                  <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                    {[0,1,2].map(i => (
                      <div key={i} style={{ width: 6, height: 6, background: 'var(--text-muted)', borderRadius: '50%', animation: `pulse 1.2s ease-in-out ${i * 0.2}s infinite` }} />
                    ))}
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div className="ai-chat-input-area" style={{ padding: '0.75rem 1rem', borderTop: '1px solid var(--border-default)', display: 'flex', gap: '0.5rem' }}>
            <input
              id="ai-chat-input"
              type="text"
              className="form-input"
              placeholder="Ask me anything about your tasks..."
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendMessage()}
              disabled={loading}
              style={{ margin: 0, flex: 1 }}
            />
            <button
              id="ai-send-btn"
              onClick={() => sendMessage()}
              disabled={loading || !input.trim()}
              className="btn btn-primary btn-sm"
              style={{ flexShrink: 0, padding: '0 1rem' }}
            >
              {loading ? <div className="spinner" style={{ width: 16, height: 16 }} /> : '→'}
            </button>
          </div>
        </div>

        {/* Right Panel: Suggestions + Insights */}
        <div className="flex flex-col gap-4">
          {/* Quick Suggestions */}
          <div className="card">
            <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '1rem' }}>💡 Quick Questions</h3>
            <div className="flex flex-col gap-2">
              {SUGGESTIONS.map((s, i) => (
                <button
                  key={i}
                  onClick={() => sendMessage(s)}
                  className="btn btn-secondary"
                  style={{ justifyContent: 'flex-start', textAlign: 'left', padding: '0.625rem 1rem' }}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {/* AI Insights */}
          <div className="card">
            <div className="flex justify-between items-center" style={{ marginBottom: '1rem' }}>
              <h3 style={{ fontSize: '1rem', fontWeight: 700, margin: 0 }}>📊 Productivity Insights</h3>
              <button
                className="btn btn-primary btn-sm"
                onClick={loadInsights}
                disabled={insightsLoading}
              >
                {insightsLoading ? <div className="spinner" style={{ width: 14, height: 14 }} /> : '🔄 Generate'}
              </button>
            </div>

            {insights ? (
              <div>
                {/* Stats */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '1rem' }}>
                  {[
                    { label: 'Total Tasks',      value: insights.stats.total_tasks,      color: '#6366f1' },
                    { label: 'Completed',        value: insights.stats.completed_tasks,  color: '#10b981' },
                    { label: 'Completion Rate',  value: `${insights.stats.completion_rate}%`, color: '#f59e0b' },
                    { label: 'Best Day',         value: insights.stats.most_active_day, color: '#06b6d4' },
                  ].map((s, i) => (
                    <div key={i} style={{ background: 'var(--bg-hover)', borderRadius: 'var(--radius-md)', padding: '0.75rem', textAlign: 'center' }}>
                      <div style={{ fontSize: '1.25rem', fontWeight: 800, color: s.color }}>{s.value}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{s.label}</div>
                    </div>
                  ))}
                </div>

                {/* Insights text */}
                <div style={{ background: 'rgba(99,102,241,0.06)', border: '1px solid rgba(99,102,241,0.15)', borderRadius: 'var(--radius-md)', padding: '1rem', fontSize: '0.875rem', color: 'var(--text-secondary)', lineHeight: 1.7, whiteSpace: 'pre-line' }}>
                  {insights.insights}
                </div>
              </div>
            ) : (
              <div className="empty-state" style={{ padding: '2rem 1rem' }}>
                <div className="empty-state-icon">🤖</div>
                <p>Click Generate to get AI-powered productivity insights</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
