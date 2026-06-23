import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchTasks, deleteTask, updateTaskStatus, setFilters } from '../store/slices/taskSlice';
import toast from 'react-hot-toast';
import TaskForm from '../components/tasks/TaskForm';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';

dayjs.extend(relativeTime);

const STATUSES  = ['', 'todo', 'in_progress', 'review', 'completed'];
const PRIORITIES = ['', 'high', 'medium', 'low'];
const CATEGORIES = ['', 'work', 'personal', 'college', 'learning', 'other'];

const STATUS_LABELS = { todo: 'To Do', in_progress: 'In Progress', review: 'Review', completed: 'Completed' };
const PRIORITY_EMOJI = { high: '🔴', medium: '🟡', low: '🟢' };

export default function TasksPage() {
  const dispatch = useDispatch();
  const { items: tasks, total, loading, filters } = useSelector(s => s.tasks);
  const [showForm, setShowForm] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    dispatch(fetchTasks({ ...filters, page, per_page: 20, q: searchQuery || undefined }));
  }, [filters, page, searchQuery]);

  const handleDelete = async (id) => {
    if (!confirm('Delete this task?')) return;
    const res = await dispatch(deleteTask(id));
    if (deleteTask.fulfilled.match(res)) {
      toast.success('Task deleted');
    }
  };

  const handleStatusChange = async (id, status) => {
    const res = await dispatch(updateTaskStatus({ id, status }));
    if (updateTaskStatus.fulfilled.match(res)) {
      toast.success(`Moved to ${STATUS_LABELS[status]}`);
    }
  };

  const handleFilterChange = (key, value) => {
    dispatch(setFilters({ [key]: value }));
    setPage(1);
  };

  const handleSearch = (e) => {
    setSearchQuery(e.target.value);
    setPage(1);
  };

  const isOverdue = (task) =>
    task.due_date && new Date(task.due_date) < new Date() && task.status !== 'completed';

  return (
    <div>
      {/* Header */}
      <div className="page-header flex justify-between items-center">
        <div>
          <h1 className="page-title">My Tasks</h1>
          <p style={{ color: 'var(--text-muted)', marginTop: '0.25rem' }}>{total} total tasks</p>
        </div>
        <button
          id="create-task-btn"
          className="btn btn-primary"
          onClick={() => { setEditingTask(null); setShowForm(true); }}
        >
          ✨ New Task
        </button>
      </div>

      {/* Search + Filters */}
      <div className="filters-bar">
        {/* Search */}
        <div className="search-container" style={{ flex: 1, minWidth: 200 }}>
          <span className="search-icon">🔍</span>
          <input
            id="task-search"
            type="text"
            className="form-input search-input"
            placeholder="Search tasks..."
            value={searchQuery}
            onChange={handleSearch}
            style={{ margin: 0 }}
          />
        </div>

        {/* Status Filter */}
        <select
          id="filter-status"
          className="form-select"
          style={{ width: 'auto', margin: 0 }}
          value={filters.status}
          onChange={e => handleFilterChange('status', e.target.value)}
        >
          <option value="">All Status</option>
          {STATUSES.filter(Boolean).map(s => (
            <option key={s} value={s}>{STATUS_LABELS[s]}</option>
          ))}
        </select>

        {/* Priority Filter */}
        <select
          id="filter-priority"
          className="form-select"
          style={{ width: 'auto', margin: 0 }}
          value={filters.priority}
          onChange={e => handleFilterChange('priority', e.target.value)}
        >
          <option value="">All Priority</option>
          {PRIORITIES.filter(Boolean).map(p => (
            <option key={p} value={p}>{PRIORITY_EMOJI[p]} {p.charAt(0).toUpperCase() + p.slice(1)}</option>
          ))}
        </select>

        {/* Category Filter */}
        <select
          id="filter-category"
          className="form-select"
          style={{ width: 'auto', margin: 0 }}
          value={filters.category}
          onChange={e => handleFilterChange('category', e.target.value)}
        >
          <option value="">All Categories</option>
          {CATEGORIES.filter(Boolean).map(c => (
            <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>
          ))}
        </select>

        {/* Sort */}
        <select
          id="sort-tasks"
          className="form-select"
          style={{ width: 'auto', margin: 0 }}
          value={`${filters.sort}_${filters.order}`}
          onChange={e => {
            const [sort, order] = e.target.value.split('_');
            dispatch(setFilters({ sort, order }));
          }}
        >
          <option value="created_at_desc">Newest First</option>
          <option value="created_at_asc">Oldest First</option>
          <option value="due_date_asc">Due Date ↑</option>
          <option value="due_date_desc">Due Date ↓</option>
          <option value="priority_desc">Priority ↓</option>
        </select>
      </div>

      {/* Task List */}
      {loading ? (
        <div className="flex flex-col gap-3">
          {[1,2,3,4].map(i => <div key={i} className="skeleton" style={{ height: 90, borderRadius: 12 }} />)}
        </div>
      ) : tasks.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">📭</div>
          <div className="empty-state-title">No tasks found</div>
          <p>Create your first task to get started!</p>
          <button className="btn btn-primary" style={{ marginTop: '1rem' }} onClick={() => setShowForm(true)}>
            ✨ Create Task
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {tasks.map(task => (
            <div key={task._id} className="card" style={{ padding: '1rem 1.25rem', cursor: 'default' }}>
              <div className="flex items-center gap-4">
                {/* Checkbox */}
                <input
                  type="checkbox"
                  checked={task.status === 'completed'}
                  onChange={() => handleStatusChange(task._id, task.status === 'completed' ? 'todo' : 'completed')}
                  style={{ width: 18, height: 18, accentColor: 'var(--primary-500)', cursor: 'pointer', flexShrink: 0 }}
                />

                {/* Task Info */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="flex items-center gap-2 mb-1" style={{ flexWrap: 'wrap' }}>
                    <span
                      className="font-bold"
                      style={{
                        textDecoration: task.status === 'completed' ? 'line-through' : 'none',
                        opacity: task.status === 'completed' ? 0.6 : 1,
                        fontSize: '0.9375rem'
                      }}
                    >
                      {task.title}
                    </span>
                    <span className={`badge badge-priority-${task.priority}`}>
                      {PRIORITY_EMOJI[task.priority]} {task.priority}
                    </span>
                    <span className={`badge badge-status-${task.status}`}>
                      {STATUS_LABELS[task.status]}
                    </span>
                    {task.category && (
                      <span className="badge" style={{ background: 'var(--bg-hover)', color: 'var(--text-muted)' }}>
                        {task.category}
                      </span>
                    )}
                    {isOverdue(task) && (
                      <span className="badge" style={{ background: 'rgba(239,68,68,0.15)', color: 'var(--accent-red)' }}>
                        ⚠ Overdue
                      </span>
                    )}
                  </div>

                  {task.description && (
                    <p className="truncate text-muted text-sm">{task.description}</p>
                  )}

                  <div className="flex items-center gap-4 mt-1" style={{ flexWrap: 'wrap' }}>
                    {task.due_date && (
                      <span className={`text-xs flex items-center gap-1 ${isOverdue(task) ? 'text-red' : 'text-muted'}`}
                            style={{ color: isOverdue(task) ? 'var(--accent-red)' : 'var(--text-muted)' }}>
                        📅 {dayjs(task.due_date).fromNow()}
                      </span>
                    )}
                    {task.comments?.length > 0 && (
                      <span className="text-xs text-muted">💬 {task.comments.length}</span>
                    )}
                    {task.attachments?.length > 0 && (
                      <span className="text-xs text-muted">📎 {task.attachments.length}</span>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex gap-2">
                  <select
                    value={task.status}
                    onChange={e => handleStatusChange(task._id, e.target.value)}
                    className="form-select"
                    style={{ width: 'auto', margin: 0, fontSize: '0.8125rem', padding: '0.375rem 0.625rem' }}
                  >
                    {STATUSES.filter(Boolean).map(s => (
                      <option key={s} value={s}>{STATUS_LABELS[s]}</option>
                    ))}
                  </select>
                  <button
                    className="btn btn-ghost btn-icon"
                    onClick={() => { setEditingTask(task); setShowForm(true); }}
                    title="Edit"
                  >✏️</button>
                  <button
                    className="btn btn-ghost btn-icon"
                    onClick={() => handleDelete(task._id)}
                    title="Delete"
                    style={{ color: 'var(--accent-red)' }}
                  >🗑️</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {total > 20 && (
        <div className="flex justify-center gap-2" style={{ marginTop: '1.5rem' }}>
          <button className="btn btn-secondary btn-sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>← Prev</button>
          <span style={{ padding: '0.375rem 0.75rem', color: 'var(--text-muted)', fontSize: '0.875rem' }}>Page {page}</span>
          <button className="btn btn-secondary btn-sm" onClick={() => setPage(p => p + 1)} disabled={tasks.length < 20}>Next →</button>
        </div>
      )}

      {/* Task Form Modal */}
      {showForm && (
        <TaskForm
          task={editingTask}
          onClose={() => { setShowForm(false); setEditingTask(null); }}
          onSuccess={() => {
            setShowForm(false);
            setEditingTask(null);
            dispatch(fetchTasks({ ...filters, page }));
          }}
        />
      )}
    </div>
  );
}
