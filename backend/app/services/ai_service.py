"""AI service — uses Google Gemini if configured, otherwise falls back to smart local logic."""
import json
from datetime import datetime, timezone
from flask import current_app


# ── helpers ──────────────────────────────────────────────────────────────────

def _gemini_available() -> bool:
    key = current_app.config.get('GEMINI_API_KEY', '')
    return bool(key and key != 'your-gemini-api-key')


def _get_model():
    import google.generativeai as genai
    genai.configure(api_key=current_app.config['GEMINI_API_KEY'])
    return genai.GenerativeModel('gemini-1.5-flash')


# ── Task Breakdown ────────────────────────────────────────────────────────────

def breakdown_task(task_title: str, task_description: str = "") -> list[str]:
    """Break a task into subtasks. Uses Gemini if available, else keyword-based."""
    if _gemini_available():
        try:
            model = _get_model()
            prompt = f"""Break down this task into 5-8 clear, actionable subtasks.
Task: {task_title}
Description: {task_description or 'None'}
Return ONLY a JSON array of strings. No explanation."""
            response = model.generate_content(prompt)
            text = response.text.strip()
            if '```json' in text:
                text = text.split('```json')[1].split('```')[0].strip()
            elif '```' in text:
                text = text.split('```')[1].split('```')[0].strip()
            result = json.loads(text)
            return result if isinstance(result, list) else []
        except Exception as e:
            current_app.logger.error(f"AI breakdown failed: {e}")

    # ── Local fallback ──
    title_lower = task_title.lower()
    if any(w in title_lower for w in ['design', 'ui', 'wireframe', 'prototype']):
        return [f"Research references and inspiration for: {task_title}",
                "Create low-fidelity wireframes", "Design high-fidelity mockups",
                "Review and gather feedback", "Refine based on feedback", "Finalize and hand off assets"]
    if any(w in title_lower for w in ['develop', 'build', 'implement', 'code', 'feature', 'api']):
        return [f"Understand requirements for: {task_title}",
                "Set up project structure and dependencies", "Implement core logic",
                "Write unit tests", "Review and refactor code", "Deploy and verify"]
    if any(w in title_lower for w in ['test', 'qa', 'bug', 'fix']):
        return [f"Reproduce the issue: {task_title}", "Identify root cause",
                "Implement the fix", "Write regression tests", "Verify fix in staging", "Deploy"]
    if any(w in title_lower for w in ['write', 'document', 'report', 'article', 'blog']):
        return [f"Outline the structure for: {task_title}", "Research key points",
                "Write first draft", "Review and edit", "Proofread", "Publish / submit"]
    # Generic
    return [f"Plan and define scope: {task_title}", "Gather required resources",
            "Execute main work", "Review progress", "Make adjustments", "Complete and verify"]


# ── Priority Prediction ───────────────────────────────────────────────────────

def predict_priority(task_title: str, task_description: str = "") -> dict:
    """Predict task priority. Uses Gemini if available, else keyword-based."""
    if _gemini_available():
        try:
            model = _get_model()
            prompt = f"""Predict priority (high/medium/low) for this task.
Task: {task_title}
Description: {task_description or 'None'}
Return ONLY JSON: {{"priority": "high|medium|low", "reasoning": "one sentence"}}"""
            response = model.generate_content(prompt)
            text = response.text.strip()
            if '```' in text:
                text = text.split('```')[1 if 'json' not in text else 0].split('```')[0].strip()
                text = text.replace('json', '', 1).strip()
            result = json.loads(text)
            return {'priority': result.get('priority', 'medium'), 'reasoning': result.get('reasoning', '')}
        except Exception as e:
            current_app.logger.error(f"AI priority prediction failed: {e}")

    # ── Local fallback ──
    text = (task_title + ' ' + task_description).lower()
    if any(w in text for w in ['urgent', 'asap', 'critical', 'production', 'down', 'bug', 'fix', 'hotfix', 'broken', 'error', 'crash', 'deadline', 'overdue']):
        return {'priority': 'high', 'reasoning': 'Keywords indicate urgency or critical impact.'}
    if any(w in text for w in ['later', 'someday', 'maybe', 'eventually', 'low priority', 'nice to have', 'optional', 'backlog']):
        return {'priority': 'low', 'reasoning': 'Task appears non-urgent and flexible.'}
    return {'priority': 'medium', 'reasoning': 'Standard task with normal priority level.'}


# ── Productivity Insights ─────────────────────────────────────────────────────

def get_productivity_insights(user_stats: dict) -> str:
    """Generate productivity insights. Uses Gemini if available, else rule-based."""
    if _gemini_available():
        try:
            model = _get_model()
            prompt = f"""You are a productivity coach. Give 3-4 brief, encouraging, actionable insights.
Stats: {json.dumps(user_stats)}
Format as a list with emoji bullets. Be concise."""
            response = model.generate_content(prompt)
            return response.text.strip()
        except Exception as e:
            current_app.logger.error(f"AI insights failed: {e}")

    # ── Local rule-based insights ──
    total = user_stats.get('total_tasks', 0)
    completed = user_stats.get('completed_tasks', 0)
    overdue = user_stats.get('overdue_tasks', 0)
    rate = user_stats.get('completion_rate', 0)
    best_day = user_stats.get('most_active_day', 'Unknown')

    lines = []
    if total == 0:
        return "🚀 **Get started!** Create your first task to begin tracking your productivity."

    if rate >= 80:
        lines.append(f"🏆 **Excellent completion rate of {rate:.0f}%!** You're crushing your tasks — keep the momentum going.")
    elif rate >= 50:
        lines.append(f"📈 **Good progress with {rate:.0f}% completion.** Try tackling one extra task per day to push above 80%.")
    else:
        lines.append(f"💪 **{completed} of {total} tasks completed ({rate:.0f}%).** Focus on finishing existing tasks before creating new ones.")

    if overdue > 0:
        lines.append(f"⚠️ **{overdue} overdue task{'s' if overdue > 1 else ''}.** Review them today — reschedule or complete them to keep your board clean.")
    else:
        lines.append("✅ **No overdue tasks!** Great job staying on top of your deadlines.")

    if best_day and best_day != 'Unknown':
        lines.append(f"📅 **Your most productive day is {best_day}.** Plan your most important tasks on that day for maximum output.")

    high_rate = user_stats.get('high_priority_completion', 0)
    if high_rate > 0:
        lines.append(f"🔴 **High-priority completion: {high_rate:.0f}%.** {'Great focus on what matters most!' if high_rate >= 70 else 'Try to clear high-priority items first each day.'}")

    return '\n\n'.join(lines)


# ── Chat Assistant ────────────────────────────────────────────────────────────

def chat_with_assistant(user_message: str, user_tasks_context: dict) -> str:
    """Chat assistant. Uses Gemini if available, else smart local responses."""
    if _gemini_available():
        try:
            model = _get_model()
            context = json.dumps(user_tasks_context, indent=2, default=str)
            prompt = f"""You are a helpful task management assistant. Answer based on the user's task data.

Context:
{context}

Question: {user_message}

Be concise, helpful, and reference specific tasks when relevant. Use bullet points for lists."""
            response = model.generate_content(prompt)
            return response.text.strip()
        except Exception as e:
            current_app.logger.error(f"AI chat failed: {e}")

    # ── Smart local chat engine ──
    return _local_chat(user_message, user_tasks_context)


def _local_chat(message: str, ctx: dict) -> str:
    """Rule-based chat engine using real task context from MongoDB."""
    msg = message.lower()
    tasks = ctx.get('tasks', [])
    name = ctx.get('user_name', 'there')
    total = ctx.get('total_tasks', 0)
    now_str = ctx.get('current_date', '')

    try:
        now = datetime.fromisoformat(now_str) if now_str else datetime.now(timezone.utc)
    except Exception:
        now = datetime.now(timezone.utc)

    def is_overdue(t):
        if not t.get('due_date'):
            return False
        try:
            due = datetime.fromisoformat(str(t['due_date']))
            if due.tzinfo is None:
                due = due.replace(tzinfo=timezone.utc)
            return due < now and t.get('status') != 'completed'
        except Exception:
            return False

    todo_tasks       = [t for t in tasks if t.get('status') == 'todo']
    in_progress      = [t for t in tasks if t.get('status') == 'in_progress']
    completed_tasks  = [t for t in tasks if t.get('status') == 'completed']
    review_tasks     = [t for t in tasks if t.get('status') == 'review']
    high_priority    = [t for t in tasks if t.get('priority') == 'high']
    overdue_tasks    = [t for t in tasks if is_overdue(t)]

    def fmt_list(items, limit=5):
        shown = items[:limit]
        lines = '\n'.join(f"  • **{t.get('title', 'Untitled')}** [{t.get('status','?')}]" for t in shown)
        if len(items) > limit:
            lines += f"\n  _(and {len(items) - limit} more)_"
        return lines

    # Greeting
    if any(w in msg for w in ['hello', 'hi', 'hey', 'help', 'what can you']):
        return (f"👋 Hi **{name}**! I'm your SmartTask assistant.\n\n"
                f"You have **{total} tasks** total. I can help you with:\n"
                "  • What tasks are due today / overdue?\n"
                "  • Show pending, in-progress, or completed tasks\n"
                "  • Show high-priority tasks\n"
                "  • Summarize your progress\n\n"
                "Just ask away!")

    # Overdue
    if any(w in msg for w in ['overdue', 'late', 'missed', 'past due']):
        if not overdue_tasks:
            return "✅ Great news — you have **no overdue tasks**! You're all caught up."
        return (f"⚠️ You have **{len(overdue_tasks)} overdue task{'s' if len(overdue_tasks) > 1 else ''}**:\n\n"
                f"{fmt_list(overdue_tasks)}\n\nConsider rescheduling or completing these as soon as possible.")

    # Today
    if 'today' in msg or 'due today' in msg:
        today_tasks = []
        for t in tasks:
            if not t.get('due_date') or t.get('status') == 'completed':
                continue
            try:
                due = datetime.fromisoformat(str(t['due_date']))
                if due.tzinfo is None:
                    due = due.replace(tzinfo=timezone.utc)
                if due.date() == now.date():
                    today_tasks.append(t)
            except Exception:
                pass
        if not today_tasks:
            return "📅 **No tasks due today!** Enjoy some breathing room, or get ahead on tomorrow's work."
        return (f"📅 **{len(today_tasks)} task{'s' if len(today_tasks) > 1 else ''} due today:**\n\n"
                f"{fmt_list(today_tasks)}")

    # Pending / todo
    if any(w in msg for w in ['pending', 'to do', 'todo', 'not started', 'not done']):
        if not todo_tasks:
            return "✅ No pending tasks! Your to-do list is clear."
        return (f"📋 You have **{len(todo_tasks)} pending task{'s' if len(todo_tasks) > 1 else ''}**:\n\n"
                f"{fmt_list(todo_tasks)}")

    # In progress
    if any(w in msg for w in ['in progress', 'working on', 'current', 'active']):
        if not in_progress:
            return "🔄 No tasks are currently in progress."
        return (f"🔄 **{len(in_progress)} task{'s' if len(in_progress) > 1 else ''} in progress:**\n\n"
                f"{fmt_list(in_progress)}")

    # Completed
    if any(w in msg for w in ['completed', 'done', 'finished', 'achieved']):
        if not completed_tasks:
            return "You haven't completed any tasks yet. Pick a task and get going! 💪"
        return (f"✅ You've completed **{len(completed_tasks)} task{'s' if len(completed_tasks) > 1 else ''}**! Well done, {name}.\n\n"
                f"{fmt_list(completed_tasks)}")

    # High priority
    if any(w in msg for w in ['high priority', 'urgent', 'important', 'critical', 'high']):
        if not high_priority:
            return "🟢 No high-priority tasks right now. Everything looks manageable!"
        pending_high = [t for t in high_priority if t.get('status') != 'completed']
        return (f"🔴 **{len(pending_high)} high-priority task{'s' if len(pending_high) > 1 else ''} pending:**\n\n"
                f"{fmt_list(pending_high)}\n\nFocus on these first!")

    # Summary / progress
    if any(w in msg for w in ['summary', 'progress', 'overview', 'how am i', 'doing', 'stats', 'status']):
        rate = round(len(completed_tasks) / total * 100) if total else 0
        return (f"📊 **Your Progress Summary, {name}:**\n\n"
                f"  • 📋 Total tasks: **{total}**\n"
                f"  • ✅ Completed: **{len(completed_tasks)}** ({rate}%)\n"
                f"  • 🔄 In progress: **{len(in_progress)}**\n"
                f"  • 👁 In review: **{len(review_tasks)}**\n"
                f"  • 📝 To do: **{len(todo_tasks)}**\n"
                f"  • ⚠️ Overdue: **{len(overdue_tasks)}**\n"
                f"  • 🔴 High priority: **{len(high_priority)}**\n\n"
                + (f"{'Great work! Keep it up! 🏆' if rate >= 70 else 'Keep pushing — you can do it! 💪'}"))

    # Review
    if 'review' in msg:
        if not review_tasks:
            return "👁 No tasks in review right now."
        return (f"👁 **{len(review_tasks)} task{'s' if len(review_tasks) > 1 else ''} awaiting review:**\n\n"
                f"{fmt_list(review_tasks)}")

    # Default fallback
    return (f"🤖 I can help you understand your tasks, {name}! Try asking:\n\n"
            "  • _\"What's overdue?\"_\n"
            "  • _\"Show my high-priority tasks\"_\n"
            "  • _\"Give me a progress summary\"_\n"
            "  • _\"What's due today?\"_\n\n"
            f"You currently have **{total} tasks** in your board.")
