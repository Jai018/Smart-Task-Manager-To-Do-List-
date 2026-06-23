import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { taskApi } from '../../api/taskApi';

// ── helpers ──
function isNetworkError(err) {
  return !err.response || err.code === 'ERR_NETWORK' || err.code === 'ERR_CONNECTION_REFUSED';
}

function getDemoTasks() {
  try { return JSON.parse(localStorage.getItem('demo_tasks')) || []; }
  catch { return []; }
}
function saveDemoTasks(tasks) {
  localStorage.setItem('demo_tasks', JSON.stringify(tasks));
}

// ── Async Thunks ──
export const fetchTasks = createAsyncThunk('tasks/fetchAll', async (params, { rejectWithValue }) => {
  try {
    const res = await taskApi.getTasks(params);
    return res.data.data;
  } catch (err) {
    if (isNetworkError(err)) {
      const demoTasks = getDemoTasks();
      // Simple local filtering
      let filtered = [...demoTasks];
      if (params?.status)   filtered = filtered.filter(t => t.status === params.status);
      if (params?.priority) filtered = filtered.filter(t => t.priority === params.priority);
      if (params?.category) filtered = filtered.filter(t => t.category === params.category);
      if (params?.q)        filtered = filtered.filter(t => t.title.toLowerCase().includes(params.q.toLowerCase()));
      
      // Simple local sorting
      if (params?.sort === 'created_at') {
        filtered.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      }
      
      return { tasks: filtered, total: filtered.length, demo: true };
    }
    return rejectWithValue(err.response?.data?.error || 'Failed to fetch tasks');
  }
});

export const createTask = createAsyncThunk('tasks/create', async (data, { rejectWithValue }) => {
  try {
    const res = await taskApi.createTask(data);
    return res.data.data.task;
  } catch (err) {
    if (isNetworkError(err)) {
      const newTask = {
        _id: 'demo_task_' + Date.now(),
        ...data,
        status: data.status || 'todo',
        priority: data.priority || 'medium',
        created_at: new Date().toISOString(),
      };
      const demoTasks = getDemoTasks();
      demoTasks.unshift(newTask);
      saveDemoTasks(demoTasks);
      return newTask;
    }
    return rejectWithValue(err.response?.data?.error || 'Failed to create task');
  }
});

export const updateTask = createAsyncThunk('tasks/update', async ({ id, data }, { rejectWithValue }) => {
  try {
    const res = await taskApi.updateTask(id, data);
    return res.data.data.task;
  } catch (err) {
    if (isNetworkError(err)) {
      const demoTasks = getDemoTasks();
      const idx = demoTasks.findIndex(t => t._id === id);
      if (idx !== -1) {
        demoTasks[idx] = { ...demoTasks[idx], ...data, updated_at: new Date().toISOString() };
        saveDemoTasks(demoTasks);
        return demoTasks[idx];
      }
      return rejectWithValue('Task not found in demo data');
    }
    return rejectWithValue(err.response?.data?.error || 'Failed to update task');
  }
});

export const deleteTask = createAsyncThunk('tasks/delete', async (id, { rejectWithValue }) => {
  try {
    await taskApi.deleteTask(id);
    return id;
  } catch (err) {
    if (isNetworkError(err)) {
      const demoTasks = getDemoTasks();
      const filtered = demoTasks.filter(t => t._id !== id);
      saveDemoTasks(filtered);
      return id;
    }
    return rejectWithValue(err.response?.data?.error || 'Failed to delete task');
  }
});

export const updateTaskStatus = createAsyncThunk('tasks/updateStatus', async ({ id, status }, { rejectWithValue }) => {
  try {
    await taskApi.updateStatus(id, status);
    return { id, status };
  } catch (err) {
    if (isNetworkError(err)) {
      const demoTasks = getDemoTasks();
      const task = demoTasks.find(t => t._id === id);
      if (task) {
        task.status = status;
        saveDemoTasks(demoTasks);
        return { id, status };
      }
      return rejectWithValue('Task not found in demo data');
    }
    return rejectWithValue(err.response?.data?.error || 'Failed to update status');
  }
});

// ── Slice ──
const taskSlice = createSlice({
  name: 'tasks',
  initialState: {
    items: [],
    total: 0,
    page: 1,
    loading: false,
    error: null,
    isDemo: false,
    filters: {
      status: '',
      priority: '',
      category: '',
      sort: 'created_at',
      order: 'desc',
    },
  },
  reducers: {
    setFilters:   (state, action) => { state.filters = { ...state.filters, ...action.payload }; },
    clearError:   (state) => { state.error = null; },
    optimisticStatusUpdate: (state, action) => {
      const { id, status } = action.payload;
      const task = state.items.find(t => t._id === id);
      if (task) task.status = status;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchTasks.pending,   (s) => { s.loading = true; })
      .addCase(fetchTasks.fulfilled, (s, a) => {
        s.loading = false;
        s.items = a.payload.tasks;
        s.total = a.payload.total;
        if (a.payload.demo) s.isDemo = true;
      })
      .addCase(fetchTasks.rejected,  (s, a) => { s.loading = false; s.error = a.payload; })
      
      .addCase(createTask.fulfilled, (s, a) => { s.items.unshift(a.payload); s.total += 1; })
      
      .addCase(updateTask.fulfilled, (s, a) => {
        const idx = s.items.findIndex(t => t._id === a.payload._id);
        if (idx !== -1) s.items[idx] = a.payload;
      })
      
      .addCase(deleteTask.fulfilled, (s, a) => {
        s.items = s.items.filter(t => t._id !== a.payload);
        s.total -= 1;
      })
      
      .addCase(updateTaskStatus.fulfilled, (s, a) => {
        const task = s.items.find(t => t._id === a.payload.id);
        if (task) task.status = a.payload.status;
      });
  },
});

export const { setFilters, clearError, optimisticStatusUpdate } = taskSlice.actions;
export default taskSlice.reducer;
