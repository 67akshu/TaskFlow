
import { useEffect, useState } from "react";
import "./App.css";

const API = "/api";

export default function App() {
  const [user, setUser] = useState(null);
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [projects, setProjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [projectName, setProjectName] = useState("");
  const [projectDescription, setProjectDescription] = useState("");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDescription, setTaskDescription] = useState("");
  const [priority, setPriority] = useState("medium");
  const [selectedProject, setSelectedProject] = useState(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [showProjectModal, setShowProjectModal] = useState(false);
const [showTaskModal, setShowTaskModal] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [editingTaskId, setEditingTaskId] = useState(null);
const [editTitle, setEditTitle] = useState("");
const [editDescription, setEditDescription] = useState("");
const [editPriority, setEditPriority] = useState("medium");

const [commentsTask, setCommentsTask] = useState(null);
const [comments, setComments] = useState([]);
const [commentText, setCommentText] = useState("");
const [commentsLoading, setCommentsLoading] = useState(false);

  async function request(path, options = {}) {
    const response = await fetch(`${API}${path}`, {
      ...options,
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...options.headers,
      },
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok || data.success === false) {
      throw new Error(data.message || data.error || "Request failed");
    }

    return data;
  }

  async function loadProjects() {
    const data = await request("/projects");
    const list = data.projects || [];
    setProjects(list);

    if (list.length > 0) {
      const current = list.find(
        (project) => project.id === selectedProject
      );
      const projectId = current ? current.id : list[0].id;
      setSelectedProject(projectId);
      await loadTasks(projectId);
    } else {
      setSelectedProject(null);
      setTasks([]);
    }
  }

  async function loadTasks(projectId) {
    const data = await request(`/projects/${projectId}/tasks`);
    setTasks(data.tasks || []);
  }

  useEffect(() => {
    request("/auth/me")
      .then(async (data) => {
        const currentUser = data.user || data;
        setUser(currentUser);
        await loadProjects();
      })
      .catch(() => {});
  }, []);

  async function handleAuth(event) {
    event.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      const data = await request(
        `/auth/${mode}`,
        {
          method: "POST",
          body: JSON.stringify(
            mode === "register"
              ? { name, email, password }
              : { email, password }
          ),
        }
      );

      const currentUser = data.user || data;
      setUser(currentUser);
      await loadProjects();
      setMessage("Welcome to TaskFlow!");
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function createProject(event) {
    event.preventDefault();
    setMessage("");

    try {
      await request("/projects", {
        method: "POST",
        body: JSON.stringify({
          name: projectName,
          description: projectDescription,
        }),
      });

            setProjectName("");
      setProjectDescription("");
      await loadProjects();
      setShowProjectModal(false);
      setMessage("Project created successfully.");
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function createTask(event) {
    event.preventDefault();

    if (!selectedProject) {
      setMessage("Create or select a project first.");
      return;
    }

    try {
      await request(`/projects/${selectedProject}/tasks`, {
        method: "POST",
        body: JSON.stringify({
          title: taskTitle,
          description: taskDescription,
          priority,
        }),
      });

            setTaskTitle("");
      setTaskDescription("");
      setPriority("medium");
      await loadTasks(selectedProject);
      setShowTaskModal(false);
      setMessage("Task created successfully.");
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function updateStatus(taskId, status) {
    try {
      await request(
        `/projects/${selectedProject}/tasks/${taskId}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({ status }),
        }
      );

      await loadTasks(selectedProject);
      setMessage("Task status updated.");
    } catch (error) {
      setMessage(error.message);
    }
  }

  function startEditing(task) {
  setEditingTaskId(task.id);
  setEditTitle(task.title || "");
  setEditDescription(task.description || "");
  setEditPriority(task.priority || "medium");
}

async function saveTaskEdit(event, taskId) {
  event.preventDefault();
  setMessage("");

  if (!editTitle.trim()) {
    setMessage("Task title cannot be empty.");
    return;
  }

  try {
    await request(`/projects/${selectedProject}/tasks/${taskId}`, {
      method: "PATCH",
      body: JSON.stringify({
        title: editTitle.trim(),
        description: editDescription.trim(),
        priority: editPriority,
      }),
    });

    await loadTasks(selectedProject);
    setEditingTaskId(null);
    setMessage("Task updated successfully!");
  } catch (error) {
    setMessage(error.message || "Could not update task.");
  }
}

async function deleteTask(task) {
  const confirmed = window.confirm(
    `Are you sure you want to delete "${task.title}"?`
  );

  if (!confirmed) return;

  try {
    const response = await request(
      `/projects/${selectedProject}/tasks/${task.id}`,
      {
        method: "DELETE",
      }
    );

    if (!response.ok) {
      const data = await response.json();
      throw new Error(data.error || "Task deletion failed");
    }

    await loadTasks(selectedProject);
    setMessage("Task deleted successfully!");
  } catch (error) {
    setMessage(error.message || "Could not delete task.");
  }
}


async function openComments(task) {
  setCommentsTask(task);
  setComments([]);
  setCommentText("");
  setCommentsLoading(true);

  try {
    const data = await request(
      `/projects/${selectedProject}/tasks/${task.id}/comments`
    );

    setComments(data.comments || []);
  } catch (error) {
    setMessage(error.message || "Could not load comments.");
  } finally {
    setCommentsLoading(false);
  }
}
async function addComment(event, taskId) {
  event.preventDefault();

  const content = commentText.trim();

  if (!content) {
    setMessage("Please enter a comment.");
    return;
  }

  try {
    await request(
      `/projects/${selectedProject}/tasks/${taskId}/comments`,
      {
        method: "POST",
        body: JSON.stringify({ content }),
      }
    );

    setCommentText("");
    await openComments(commentsTask);
    setMessage("Comment added successfully!");
  } catch (error) {
    setMessage(error.message || "Could not add comment.");
  }
}

  async function logout() {
    try {
      await request("/auth/logout", { method: "POST" });
      setUser(null);
      setProjects([]);
      setTasks([]);
      setSelectedProject(null);
      setMessage("");
    } catch (error) {
      setMessage(error.message);
    }
  }

  if (!user) {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <div className="brand">
            <span className="brand-icon">T</span>
            <span>TaskFlow</span>
          </div>

          <p className="eyebrow">PLAN · COLLABORATE · DELIVER</p>
          <h1>{mode === "login" ? "Welcome back" : "Create your account"}</h1>
          <p className="muted">
            {mode === "login"
              ? "Sign in to continue to your workspace."
              : "Get started with your project workspace."}
          </p>

          <form onSubmit={handleAuth} className="form-stack">
            {mode === "register" && (
              <label>
                Full name
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  required
                />
              </label>
            )}

            <label>
              Email address
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
              />
            </label>

            <label>
              Password
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
              />
            </label>

            <button className="primary-btn" disabled={loading}>
              {loading
                ? "Please wait..."
                : mode === "login"
                ? "Sign in"
                : "Create account"}
            </button>
          </form>

          <p className="switch-auth">
            {mode === "login"
              ? "New to TaskFlow?"
              : "Already have an account?"}{" "}
            <button
              className="text-btn"
              onClick={() =>
                setMode(mode === "login" ? "register" : "login")
              }
            >
              {mode === "login" ? "Create account" : "Sign in"}
            </button>
          </p>

          {message && <p className="notice">{message}</p>}
        </section>
      </main>
    );
  }

  const completed = tasks.filter((task) => task.status === "completed").length;
  const inProgress = tasks.filter(
    (task) => task.status === "in-progress"
  ).length;
  const todo = tasks.filter(
    (task) => !task.status || task.status === "todo"
  ).length;

  const columns = [
    { id: "todo", title: "To do", color: "gray" },
    { id: "in-progress", title: "In progress", color: "blue" },
    { id: "completed", title: "Completed", color: "green" },
  ];
  const filteredTasks = tasks.filter((task) => {
  const query = searchText.trim().toLowerCase();

  if (!query) return true;

  return (
    (task.title || "").toLowerCase().includes(query) ||
    (task.description || "").toLowerCase().includes(query) ||
    (task.priority || "").toLowerCase().includes(query) ||
    String(task.id).includes(query)
  );
});

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-icon">T</span>
          <span>TaskFlow</span>
        </div>

        <p className="side-label">WORKSPACE</p>
        <button className="nav-item active">▦ &nbsp; Overview</button>
        <button className="nav-item">▤ &nbsp; My projects</button>
        <button className="nav-item">✓ &nbsp; My tasks</button>

        <div className="side-project-heading">
          <span className="side-label">YOUR PROJECTS</span>
          <span>{projects.length}</span>
        </div>

        {projects.map((project) => (
          <button
            key={project.id}
            className={`project-link ${
              selectedProject === project.id ? "selected" : ""
            }`}
            onClick={async () => {
              setSelectedProject(project.id);
              try {
                await loadTasks(project.id);
              } catch (error) {
                setMessage(error.message);
              }
            }}
          >
            <span className="project-dot" />
            <span className="project-link-name">
              {project.name || project.title}
            </span>
          </button>
        ))}

        <div className="sidebar-bottom">
          <div className="avatar">{(user.name || user.email || "U")[0].toUpperCase()}</div>
          <div className="user-details">
            <strong>{user.name || "TaskFlow User"}</strong>
            <span>{user.email}</span>
          </div>
          <button className="logout-btn" onClick={logout} title="Sign out">
            ↗
          </button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <span className="breadcrumb">Workspace / </span>
            <strong>Overview</strong>
          </div>
          <div className="topbar-right">
            <span className="online-dot" />
            <span>Workspace active</span>
            <div className="avatar small">
              {(user.name || user.email || "U")[0].toUpperCase()}
            </div>
          </div>
        </header>

        <section className="page-content">
          <div className="welcome-row">
            <div>
              <p className="eyebrow">YOUR WORKSPACE</p>
              <h1>Good to see you, {(user.name || "there").split(" ")[0]} 👋</h1>
              <p className="muted">
                Keep your projects moving and your team in sync.
              </p>
            </div>
            <span className="date-pill">
              {new Date().toLocaleDateString("en-IN", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </span>
          </div>

          {message && (
            <div className="notice dashboard-notice">
              <span>{message}</span>
              <button onClick={() => setMessage("")}>×</button>
            </div>
          )}

          <div className="stats-grid">
            <StatCard label="Total projects" value={projects.length} icon="▦" />
            <StatCard label="Total tasks" value={tasks.length} icon="☷" />
            <StatCard label="In progress" value={inProgress} icon="◷" />
            <StatCard label="Completed" value={completed} icon="✓" />
          </div>

                    <div className="dashboard-actions">
            <div className="dashboard-actions-copy">
              <h2>Quick actions</h2>
              <p>Keep your workspace moving.</p>
            </div>

            <div className="dashboard-actions-buttons">
              <button
                type="button"
                className="secondary-action-btn"
                onClick={() => setShowProjectModal(true)}
              >
                + New Project
              </button>

              <button
                type="button"
                className="primary-btn action-primary"
                onClick={() => setShowTaskModal(true)}
                disabled={projects.length === 0}
              >
                + New Task
              </button>
            </div>
          </div>

          <section className="board-section">
            <div className="board-heading">
              <div>
                <h2>Project board</h2>
                <p>
                  {projects.find((p) => p.id === selectedProject)?.name ||
                    projects.find((p) => p.id === selectedProject)?.title ||
                    "Select a project to view tasks"}
                </p>
              </div>
              <span className="task-count">{tasks.length} tasks</span>
              <div className="task-search">
  <input
    type="search"
    value={searchText}
    onChange={(e) => setSearchText(e.target.value)}
    placeholder="Search tasks by title, description, priority or ID..."
  />
</div>
            </div>

            {projects.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">▦</div>
                <h3>Your workspace starts here</h3>
                <p>Create your first project above, then add tasks to its board.</p>
              </div>
            ) : (
              <div className="kanban-board">
                {columns.map((column) => {
                  const columnTasks = filteredTasks.filter((task) => {
                    const status = task.status || "todo";
                    return status === column.id;
                  });

                  return (
                    <div className="kanban-column" key={column.id}>
                      <div className="column-heading">
                        <span className={`status-dot ${column.color}`} />
                        <strong>{column.title}</strong>
                        <span className="column-count">{columnTasks.length}</span>
                      </div>

                      {columnTasks.length === 0 && (
                        <div className="column-empty">No tasks yet</div>
                      )}

                      {columnTasks.map((task) => (
  <article className="task-card" key={task.id}>
    <div className="task-card-top">
      <span className={`priority ${String(task.priority || "medium").toLowerCase()}`}>
        {task.priority || "medium"}
      </span>
      <span className="task-id">#{task.id}</span>
    </div>

    {editingTaskId === task.id ? (
      <form onSubmit={(event) => saveTaskEdit(event, task.id)} className="edit-task-form">
        <label>Task title</label>
        <input
          value={editTitle}
          onChange={(event) => setEditTitle(event.target.value)}
          required
        />

        <label>Description</label>
        <textarea
          value={editDescription}
          onChange={(event) => setEditDescription(event.target.value)}
          rows="3"
        />

        <label>Priority</label>
        <select
          value={editPriority}
          onChange={(event) => setEditPriority(event.target.value)}
        >
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
        </select>

        <button type="submit">Save Changes</button>
        <button type="button" onClick={() => setEditingTaskId(null)}>
          Cancel
        </button>
      </form>
    ) : (
      <>
        <h3>{task.title}</h3>

        {task.description && <p>{task.description}</p>}

        <div className="task-card-actions">
          <button type="button" onClick={() => startEditing(task)}>
            Edit
          </button>

          <button type="button" onClick={() => openComments(task)}>
            Comments
          </button>

          <button type="button" onClick={() => deleteTask(task)}>
            Delete
          </button>
        </div>
      </>
    )}

    <div className="task-card-footer">
      <span className="task-owner">
        {(user.name || user.email || "U")[0].toUpperCase()}
      </span>

      <select
        aria-label={`Update status for ${task.title}`}
        value={task.status || "todo"}
        onChange={(event) => updateStatus(task.id, event.target.value)}
      >
        <option value="todo">To do</option>
        <option value="in-progress">In progress</option>
        <option value="completed">Completed</option>
      </select>
    </div>
  </article>
))}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </section>
                {showProjectModal && (
          <div
            className="modal-overlay"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                setShowProjectModal(false);
              }
            }}
          >
            <section className="comments-modal creation-modal">
              <div className="comments-header">
                <div>
                  <p className="eyebrow">WORKSPACE SETUP</p>
                  <h2>Create a project</h2>
                </div>
                <button type="button" onClick={() => setShowProjectModal(false)}>
                  Close
                </button>
              </div>

              <form
                className="form-stack"
                onSubmit={async (event) => {
                  await createProject(event);
                }}
              >
                <label>
                  Project name
                  <input
                    value={projectName}
                    onChange={(event) => setProjectName(event.target.value)}
                    placeholder="e.g. Website redesign"
                    required
                  />
                </label>

                <label>
                  Description
                  <textarea
                    value={projectDescription}
                    onChange={(event) => setProjectDescription(event.target.value)}
                    placeholder="What is this project about?"
                    rows="3"
                  />
                </label>

                <button className="primary-btn" type="submit">
                  Create project
                </button>
              </form>
            </section>
          </div>
        )}

        {showTaskModal && (
          <div
            className="modal-overlay"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                setShowTaskModal(false);
              }
            }}
          >
            <section className="comments-modal creation-modal">
              <div className="comments-header">
                <div>
                  <p className="eyebrow">TASK MANAGEMENT</p>
                  <h2>Create a task</h2>
                </div>
                <button type="button" onClick={() => setShowTaskModal(false)}>
                  Close
                </button>
              </div>

              <form
                className="form-stack"
                onSubmit={async (event) => {
                  await createTask(event);
                }}
              >
                <label>
                  Select project
                  <select
                    value={selectedProject || ""}
                    onChange={async (event) => {
                      const id = Number(event.target.value);
                      setSelectedProject(id || null);

                      if (id) {
                        try {
                          await loadTasks(id);
                        } catch (error) {
                          setMessage(error.message);
                        }
                      } else {
                        setTasks([]);
                      }
                    }}
                    required
                  >
                    <option value="">Choose a project</option>
                    {projects.map((project) => (
                      <option key={project.id} value={project.id}>
                        {project.name || project.title}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Task title
                  <input
                    value={taskTitle}
                    onChange={(event) => setTaskTitle(event.target.value)}
                    placeholder="e.g. Build landing page"
                    required
                  />
                </label>

                <label>
                  Description
                  <textarea
                    value={taskDescription}
                    onChange={(event) => setTaskDescription(event.target.value)}
                    placeholder="Task details..."
                    rows="2"
                  />
                </label>

                <label>
                  Priority
                  <select
                    value={priority}
                    onChange={(event) => setPriority(event.target.value)}
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </label>

                <button className="primary-btn" type="submit">
                  Add task
                </button>
              </form>
            </section>
          </div>
        )}
        {commentsTask && (
  <div className="modal-overlay">
    <section className="comments-modal">
      <div className="comments-header">
        <h2>Comments: {commentsTask.title}</h2>
        <button type="button" onClick={() => setCommentsTask(null)}>
          Close
        </button>
      </div>

      {commentsLoading ? (
        <p>Loading comments...</p>
      ) : (
        <div className="comments-list">
          {comments.length === 0 ? (
            <p>No comments yet. Be the first to comment!</p>
          ) : (
            comments.map((comment) => (
              <div className="comment-item" key={comment.id}>
                <p>{comment.content}</p>
                <small>
                  {comment.user_name || comment.name || comment.email || "User"}
                  {comment.created_at ? ` · ${comment.created_at}` : ""}
                </small>
              </div>
            ))
          )}
        </div>
      )}

      <form onSubmit={(event) => addComment(event, commentsTask.id)}>
        <textarea
          value={commentText}
          onChange={(event) => setCommentText(event.target.value)}
          placeholder="Write a comment..."
          required
          rows="3"
        />
        <button type="submit" disabled={!commentText.trim()}>
          Add Comment
        </button>
      </form>
    </section>
  </div>
)}
      </main>
    </div>
  );
}

function StatCard({ label, value, icon }) {
  return (
    <article className="stat-card">
      <div className="stat-top">
        <span>{label}</span>
        <span className="stat-icon">{icon}</span>
      </div>
      <strong>{value}</strong>
    </article>
  );
}
