"""Google Gemini AI service for task analysis and chat."""
import json
from flask import current_app
import google.generativeai as genai


def _get_model():
    """Get configured Gemini model."""
    genai.configure(api_key=current_app.config['GEMINI_API_KEY'])
    return genai.GenerativeModel('gemini-1.5-flash')


def breakdown_task(task_title: str, task_description: str = "") -> list[str]:
    """
    Break down a task into smaller actionable subtasks using AI.
    Returns list of subtask strings.
    """
    model = _get_model()
    prompt = f"""You are a project management expert. Break down the following task into 5-8 clear, actionable subtasks.

Task Title: {task_title}
Task Description: {task_description if task_description else "No description provided"}

Respond ONLY with a JSON array of strings (subtasks). Example:
["Create wireframe", "Design UI components", "Implement frontend"]

Important: Return ONLY the JSON array, no explanation."""

    try:
        response = model.generate_content(prompt)
        text = response.text.strip()
        # Extract JSON from response
        if '```json' in text:
            text = text.split('```json')[1].split('```')[0].strip()
        elif '```' in text:
            text = text.split('```')[1].split('```')[0].strip()
        subtasks = json.loads(text)
        return subtasks if isinstance(subtasks, list) else []
    except Exception as e:
        current_app.logger.error(f"AI breakdown failed: {e}")
        return []


def predict_priority(task_title: str, task_description: str = "") -> dict:
    """
    Predict task priority using AI based on title and description.
    Returns dict with 'priority' and 'reasoning'.
    """
    model = _get_model()
    prompt = f"""You are a task management AI. Analyze the following task and predict its priority level.

Task Title: {task_title}
Task Description: {task_description if task_description else "No description"}

Priority levels: high, medium, low

Consider:
- Urgency indicators (deadline, ASAP, urgent, critical)
- Impact level (production, customer-facing, revenue)
- Effort required

Respond ONLY with JSON in this exact format:
{{"priority": "high|medium|low", "reasoning": "Brief 1-sentence explanation"}}"""

    try:
        response = model.generate_content(prompt)
        text = response.text.strip()
        if '```json' in text:
            text = text.split('```json')[1].split('```')[0].strip()
        elif '```' in text:
            text = text.split('```')[1].split('```')[0].strip()
        result = json.loads(text)
        return {
            'priority': result.get('priority', 'medium'),
            'reasoning': result.get('reasoning', '')
        }
    except Exception as e:
        current_app.logger.error(f"AI priority prediction failed: {e}")
        return {'priority': 'medium', 'reasoning': ''}


def get_productivity_insights(user_stats: dict) -> str:
    """
    Generate productivity insights based on user's task statistics.
    Returns markdown-formatted insights string.
    """
    model = _get_model()
    prompt = f"""You are a productivity coach. Analyze this user's task data and provide 3-4 actionable insights.

User Statistics:
- Total tasks created: {user_stats.get('total_tasks', 0)}
- Completed tasks: {user_stats.get('completed_tasks', 0)}
- Overdue tasks: {user_stats.get('overdue_tasks', 0)}
- Completion rate: {user_stats.get('completion_rate', 0):.1f}%
- Most active day: {user_stats.get('most_active_day', 'Unknown')}
- Average tasks per day: {user_stats.get('avg_tasks_per_day', 0):.1f}
- High priority completion rate: {user_stats.get('high_priority_completion', 0):.1f}%

Provide brief, encouraging, actionable insights. Be concise (2-3 sentences per insight).
Format as a simple list with emoji bullets."""

    try:
        response = model.generate_content(prompt)
        return response.text.strip()
    except Exception as e:
        current_app.logger.error(f"AI insights failed: {e}")
        return "Unable to generate insights at this time."


def chat_with_assistant(user_message: str, user_tasks_context: dict) -> str:
    """
    AI chat assistant that answers questions about user's tasks.
    user_tasks_context: dict with task summaries for context.
    """
    model = _get_model()

    context = json.dumps(user_tasks_context, indent=2, default=str)
    prompt = f"""You are a helpful task management assistant. Answer the user's question based on their task data.

User's Task Context:
{context}

User's Question: {user_message}

Guidelines:
- Be concise and helpful
- Reference specific tasks when relevant
- If you don't have enough information, say so
- Format lists nicely with bullet points
- Today's date context: answer relative to the data provided"""

    try:
        response = model.generate_content(prompt)
        return response.text.strip()
    except Exception as e:
        current_app.logger.error(f"AI chat failed: {e}")
        return "I'm having trouble processing your request right now. Please try again."
