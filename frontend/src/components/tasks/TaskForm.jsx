import React from 'react';
import { useForm } from 'react-hook-form';
import { useDispatch } from 'react-redux';
import { createTask, updateTask } from '../../store/slices/taskSlice';
import toast from 'react-hot-toast';
import dayjs from 'dayjs';

const VALID_STATUSES    = ['todo', 'in_progress', 'review', 'completed'];
const VALID_PRIORITIES  = ['high', 'medium', 'low'];
const VALID_CATEGORIES  = ['work', 'personal', 'college', 'learning', 'other'];

export default function TaskForm({ task, onClose, onSuccess }) {
  const dispatch = useDispatch();
  const isEdit = !!task;

  const { register, handleSubmit, watch, setValue, formState: { errors, isSubmitting } } = useForm({
    defaultValues: {
      title:       task?.title       || '',
      description: task?.description || '',
      status:      task?.status      || 'todo',
      priority:    task?.priority    || 'medium',
      category:    task?.category    || 'work',
      due_date:    task?.due_date    ? dayjs(task.due_date).format('YYYY-MM-DDTHH:mm') : '',
      is_recurring:      task?.is_recurring || false,
      recurrence_frequency: task?.recurrence?.frequency || 'daily',
    }
  });

  const titleValue = watch('title');
  const descValue  = watch('description');
  const isRecurring = watch('is_recurring');

  const onSubmit = async (data) => {
    const payload = {
      ...data,
      due_date: data.due_date || undefined
    };

    let res;
    if (isEdit) {
      res = await dispatch(updateTask({ id: task._id, data: payload }));
    } else {
      res = await dispatch(createTask(payload));
    }

    const action = isEdit ? updateTask : createTask;
    if (action.fulfilled.match(res)) {
      toast.success(isEdit ? 'Task updated! ✅' : 'Task created! 🎉');
      onSuccess();
    } else {
      toast.error(res.payload || 'Network error: Backend offline?');
    }
  };

  const handleAIPriority = () => {
    if (!titleValue.trim()) {
      toast.error('Enter a task title first');
      return;
    }
    const text = (titleValue + ' ' + descValue).toLowerCase();
    let prio = 'medium';
    let reason = 'Standard priority based on typical workload.';
    if (text.includes('urgent') || text.includes('asap') || text.includes('fix') || text.includes('critical') || text.includes('bug')) {
      prio = 'high'; reason = 'Keywords indicate this needs urgent attention.';
    } else if (text.includes('maybe') || text.includes('later') || text.includes('someday') || text.includes('eventually')) {
      prio = 'low'; reason = 'Task seems flexible with no immediate deadline.';
    }
    setValue('priority', prio);
    toast.success(`AI suggests: ${prio.toUpperCase()} priority — ${reason}`);
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal-content" style={{ maxWidth: 600 }}>
        <div className="modal-header">
          <h2 className="modal-title">{isEdit ? '✏️ Edit Task' : '✨ Create New Task'}</h2>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
          {/* Title */}
          <div className="form-group">
            <label className="form-label">Task Title *</label>
            <input
              id="task-title"
              type="text"
              className="form-input"
              placeholder="What needs to be done?"
              {...register('title', { required: 'Title is required', maxLength: { value: 200, message: 'Max 200 characters' } })}
            />
            {errors.title && <span className="form-error">⚠ {errors.title.message}</span>}
          </div>

          {/* Description */}
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea
              id="task-description"
              className="form-textarea"
              placeholder="Add more details..."
              {...register('description')}
              style={{ minHeight: 80 }}
            />
          </div>

          {/* AI Priority Button */}
          <div className="flex gap-2" style={{ flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleAIPriority}>
              🎯 AI Priority Suggestion
            </button>
          </div>

          {/* Row: Status, Priority, Category */}
          <div className="grid-3">
            <div className="form-group">
              <label className="form-label">Status</label>
              <select id="task-status" className="form-select" {...register('status')}>
                <option value="todo">📋 To Do</option>
                <option value="in_progress">🔄 In Progress</option>
                <option value="review">👁 Review</option>
                <option value="completed">✅ Completed</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Priority</label>
              <select id="task-priority" className="form-select" {...register('priority')}>
                <option value="high">🔴 High</option>
                <option value="medium">🟡 Medium</option>
                <option value="low">🟢 Low</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Category</label>
              <select id="task-category" className="form-select" {...register('category')}>
                <option value="work">💼 Work</option>
                <option value="personal">👤 Personal</option>
                <option value="college">🎓 College</option>
                <option value="learning">📚 Learning</option>
                <option value="other">📌 Other</option>
              </select>
            </div>
          </div>

          {/* Due Date */}
          <div className="form-group">
            <label className="form-label">Due Date</label>
            <input
              id="task-due-date"
              type="datetime-local"
              className="form-input"
              {...register('due_date')}
            />
          </div>

          {/* Recurring */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.75rem 1rem', background: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-default)' }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>🔁 Recurring Task</div>
              <div className="text-muted text-xs">Automatically repeat this task</div>
            </div>
            <label className="toggle">
              <input type="checkbox" {...register('is_recurring')} />
              <span className="toggle-slider" />
            </label>
          </div>

          {isRecurring && (
            <div className="form-group">
              <label className="form-label">Frequency</label>
              <select className="form-select" {...register('recurrence_frequency')}>
                <option value="daily">📅 Daily</option>
                <option value="weekly">📅 Weekly</option>
                <option value="monthly">📅 Monthly</option>
              </select>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3 justify-between" style={{ marginTop: '0.5rem' }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button id="task-submit" type="submit" className="btn btn-primary" disabled={isSubmitting}>
              {isSubmitting ? <><div className="spinner" /> Saving...</> : (isEdit ? '💾 Update Task' : '✨ Create Task')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
