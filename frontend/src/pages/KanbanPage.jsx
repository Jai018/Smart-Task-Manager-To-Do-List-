import React, { useEffect, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  closestCorners,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
  arrayMove,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { taskApi } from '../api/taskApi';
import toast from 'react-hot-toast';
import dayjs from 'dayjs';

const COLUMNS = [
  { id: 'todo',        label: 'To Do',      icon: '📋', color: '#64748b' },
  { id: 'in_progress', label: 'In Progress', icon: '🔄', color: '#6366f1' },
  { id: 'review',      label: 'Review',     icon: '👁️', color: '#f59e0b' },
  { id: 'completed',   label: 'Completed',  icon: '✅', color: '#10b981' },
];

const PRIORITY_COLOR = { high: '#ef4444', medium: '#f59e0b', low: '#10b981' };
const PRIORITY_EMOJI = { high: '🔴', medium: '🟡', low: '🟢' };

// ── Sortable Task Card ──
function SortableTaskCard({ task }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task._id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };

  const isOverdue = task.due_date && new Date(task.due_date) < new Date() && task.status !== 'completed';

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className="task-card"
    >
      {/* Priority indicator */}
      <div style={{ width: '100%', height: 3, background: PRIORITY_COLOR[task.priority] || '#64748b', borderRadius: '3px 3px 0 0', position: 'absolute', top: 0, left: 0 }} />

      <div className="task-card-title" style={{ paddingTop: '0.25rem' }}>{task.title}</div>

      {task.description && (
        <div className="task-card-description">
          {task.description.length > 80 ? task.description.slice(0, 80) + '...' : task.description}
        </div>
      )}

      <div className="task-card-meta">
        <span className={`badge badge-priority-${task.priority}`}>
          {PRIORITY_EMOJI[task.priority]} {task.priority}
        </span>

        <div className="flex gap-2 items-center">
          {task.category && (
            <span className="badge" style={{ background: 'var(--bg-hover)', color: 'var(--text-muted)' }}>
              {task.category}
            </span>
          )}
          {task.comments?.length > 0 && (
            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>💬 {task.comments.length}</span>
          )}
        </div>
      </div>

      {task.due_date && (
        <div className={`task-card-due ${isOverdue ? 'overdue' : ''}`} style={{ marginTop: '0.5rem' }}>
          📅 {dayjs(task.due_date).format('MMM D')}
          {isOverdue && ' · Overdue'}
        </div>
      )}
    </div>
  );
}

// ── Kanban Column ──
function KanbanColumn({ column, tasks }) {
  return (
    <div className="kanban-column">
      <div className="kanban-column-header">
        <div className="kanban-column-title">
          <span>{column.icon}</span>
          <span style={{ color: column.color }}>{column.label}</span>
        </div>
        <span className="kanban-count">{tasks.length}</span>
      </div>

      <SortableContext items={tasks.map(t => t._id)} strategy={verticalListSortingStrategy}>
        {tasks.map(task => (
          <SortableTaskCard key={task._id} task={task} />
        ))}
      </SortableContext>

      {tasks.length === 0 && (
        <div style={{ textAlign: 'center', padding: '2rem 1rem', color: 'var(--text-muted)', fontSize: '0.8125rem', border: '2px dashed var(--border-default)', borderRadius: 'var(--radius-md)' }}>
          Drop tasks here
        </div>
      )}
    </div>
  );
}

// ── Main Kanban Board ──
export default function KanbanPage() {
  const [tasksByStatus, setTasksByStatus] = useState({ todo: [], in_progress: [], review: [], completed: [] });
  const [loading, setLoading] = useState(true);
  const [activeTask, setActiveTask] = useState(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor)
  );

  useEffect(() => {
    loadTasks();
  }, []);

  const loadTasks = async () => {
    setLoading(true);
    try {
      const res = await taskApi.getTasks({ per_page: 200 });
      const tasks = res.data.data.tasks;
      const grouped = { todo: [], in_progress: [], review: [], completed: [] };
      tasks.forEach(t => {
        if (grouped[t.status]) grouped[t.status].push(t);
      });
      setTasksByStatus(grouped);
    } catch {
      toast.error('Failed to load tasks');
    } finally {
      setLoading(false);
    }
  };

  const findContainer = (id) => {
    if (id in tasksByStatus) return id;
    return Object.keys(tasksByStatus).find(key =>
      tasksByStatus[key].some(t => t._id === id)
    );
  };

  const handleDragStart = (event) => {
    const { active } = event;
    const containerId = findContainer(active.id);
    if (containerId) {
      const task = tasksByStatus[containerId].find(t => t._id === active.id);
      setActiveTask(task);
    }
  };

  const handleDragOver = (event) => {
    const { active, over } = event;
    if (!over) return;

    const activeContainer = findContainer(active.id);
    const overContainer = findContainer(over.id) || over.id;

    if (!activeContainer || !overContainer || activeContainer === overContainer) return;

    setTasksByStatus(prev => {
      const activeItems = [...prev[activeContainer]];
      const overItems   = [...prev[overContainer]];
      const activeIdx = activeItems.findIndex(t => t._id === active.id);
      const movedTask = { ...activeItems[activeIdx], status: overContainer };

      activeItems.splice(activeIdx, 1);
      overItems.push(movedTask);

      return { ...prev, [activeContainer]: activeItems, [overContainer]: overItems };
    });
  };

  const handleDragEnd = async (event) => {
    const { active, over } = event;
    if (!over) { setActiveTask(null); return; }

    const activeContainer = findContainer(active.id);
    const overContainer   = findContainer(over.id) || over.id;

    if (activeContainer && overContainer && activeContainer !== overContainer) {
      // Status changed — persist to backend
      try {
        await taskApi.updateStatus(active.id, overContainer);
        toast.success(`Moved to ${COLUMNS.find(c => c.id === overContainer)?.label}`);
      } catch {
        toast.error('Failed to update task status');
        loadTasks(); // Revert on error
      }
    } else if (activeContainer === overContainer) {
      // Reorder within same column
      setTasksByStatus(prev => {
        const items = [...prev[activeContainer]];
        const oldIdx = items.findIndex(t => t._id === active.id);
        const newIdx = items.findIndex(t => t._id === over.id);
        return { ...prev, [activeContainer]: arrayMove(items, oldIdx, newIdx) };
      });
    }

    setActiveTask(null);
  };

  if (loading) {
    return (
      <div>
        <div className="page-header">
          <h1 className="page-title">Kanban Board</h1>
        </div>
        <div className="kanban-board">
          {COLUMNS.map(c => (
            <div key={c.id} className="kanban-column">
              <div className="skeleton" style={{ height: 36, marginBottom: '0.75rem', borderRadius: 8 }} />
              {[1,2,3].map(i => <div key={i} className="skeleton" style={{ height: 100, borderRadius: 10, marginBottom: '0.5rem' }} />)}
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header flex justify-between items-center">
        <div>
          <h1 className="page-title">Kanban Board</h1>
          <p style={{ color: 'var(--text-muted)', marginTop: '0.25rem' }}>Drag and drop tasks to update their status</p>
        </div>
        <button className="btn btn-secondary btn-sm" onClick={loadTasks}>🔄 Refresh</button>
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
      >
        <div className="kanban-board">
          {COLUMNS.map(column => (
            <KanbanColumn
              key={column.id}
              column={column}
              tasks={tasksByStatus[column.id] || []}
            />
          ))}
        </div>

        <DragOverlay>
          {activeTask && (
            <div className="task-card" style={{ rotate: '3deg', boxShadow: 'var(--shadow-lg)', cursor: 'grabbing' }}>
              <div className="task-card-title">{activeTask.title}</div>
            </div>
          )}
        </DragOverlay>
      </DndContext>
    </div>
  );
}
