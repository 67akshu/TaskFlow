
const express = require("express");
const session = require("express-session");
const http = require("http");
const fs = require("fs");
const path = require("path");
const initSqlJs = require("sql.js");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(
  session({
    secret:
      process.env.SESSION_SECRET ||
      "taskflow-local-development-secret",
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: false,
      maxAge: 24 * 60 * 60 * 1000,
    },
  })
);

const bcrypt = require("bcryptjs");

// Register a new user
app.post("/api/auth/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Name, email and password are required.",
      });
    }

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (cleanName.length < 2 || cleanName.length > 60) {
      return res.status(400).json({
        success: false,
        message: "Name must be between 2 and 60 characters.",
      });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address.",
      });
    }

    if (password.length < 8 || password.length > 72) {
      return res.status(400).json({
        success: false,
        message: "Password must be between 8 and 72 characters.",
      });
    }

    const existing = db.exec(
      "SELECT id FROM users WHERE email = ?",
      [cleanEmail]
    );

    if (existing.length && existing[0].values.length > 0) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists.",
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    db.run(
      "INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)",
      [cleanName, cleanEmail, passwordHash]
    );

    const result = db.exec(
      "SELECT id, name, email, created_at FROM users WHERE email = ?",
      [cleanEmail]
    );

    saveDatabase();

    const user = Object.fromEntries(
      result[0].columns.map((column, index) => [
        column,
        result[0].values[0][index],
      ])
    );

    req.session.userId = user.id;

    req.session.save((error) => {
      if (error) {
        console.error("Session save failed:", error.message);
        return res.status(500).json({
          success: false,
          message: "Account created, but session setup failed. Please log in.",
        });
      }

      res.status(201).json({
        success: true,
        message: "Account created successfully.",
        user,
      });
    });
  } catch (error) {
    console.error("Registration error:", error.message);
    res.status(500).json({
      success: false,
      message: "Registration failed. Please try again.",
    });
  }
});

// Log in
app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (
      typeof email !== "string" ||
      typeof password !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required.",
      });
    }

    const cleanEmail = email.trim().toLowerCase();

    const result = db.exec(
      "SELECT id, name, email, password_hash FROM users WHERE email = ?",
      [cleanEmail]
    );

    if (!result.length || !result[0].values.length) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    const [id, name, userEmail, passwordHash] =
      result[0].values[0];

    const validPassword = await bcrypt.compare(
      password,
      passwordHash
    );

    if (!validPassword) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    req.session.regenerate((error) => {
      if (error) {
        console.error("Session regeneration failed:", error.message);
        return res.status(500).json({
          success: false,
          message: "Login failed. Please try again.",
        });
      }

      req.session.userId = id;

      req.session.save((saveError) => {
        if (saveError) {
          console.error("Login session save failed:", saveError.message);
          return res.status(500).json({
            success: false,
            message: "Could not save login session.",
          });
        }

        res.json({
          success: true,
          message: "Login successful.",
          user: {
            id,
            name,
            email: userEmail,
          },
        });
      });
    });
  } catch (error) {
    console.error("Login error:", error.message);
    res.status(500).json({
      success: false,
      message: "Login failed. Please try again.",
    });
  }
});

// Get the currently logged-in user
app.get("/api/auth/me", (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({
      success: false,
      message: "Please log in first.",
    });
  }

  try {
    const result = db.exec(
      "SELECT id, name, email, created_at FROM users WHERE id = ?",
      [req.session.userId]
    );

    if (!result.length || !result[0].values.length) {
      return res.status(401).json({
        success: false,
        message: "User account not found. Please log in again.",
      });
    }

    const user = Object.fromEntries(
      result[0].columns.map((column, index) => [
        column,
        result[0].values[0][index],
      ])
    );

    res.json({
      success: true,
      user,
    });
  } catch (error) {
    console.error("Profile lookup failed:", error.message);
    res.status(500).json({
      success: false,
      message: "Could not load profile.",
    });
  }
});

// Log out
app.post("/api/auth/logout", (req, res) => {
  req.session.destroy((error) => {
    if (error) {
      console.error("Logout failed:", error.message);
      return res.status(500).json({
        success: false,
        message: "Logout failed.",
      });
    }

    res.clearCookie("connect.sid");

    res.json({
      success: true,
      message: "Logged out successfully.",
    });
  });
});


 // Get all projects belonging to the logged-in user
app.get("/api/projects", (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({
      success: false,
      message: "Please log in first.",
    });
  }

  try {
    const result = db.exec(
      `SELECT DISTINCT
         p.id,
         p.name,
         p.description,
         p.owner_id,
         p.created_at
       FROM projects p
       LEFT JOIN project_members pm
         ON pm.project_id = p.id
       WHERE p.owner_id = ? OR pm.user_id = ?
       ORDER BY p.id DESC`,
      [req.session.userId, req.session.userId]
    );

    const projects = result.length
      ? result[0].values.map((row) =>
          Object.fromEntries(
            result[0].columns.map((column, index) => [
              column,
              row[index],
            ])
          )
        )
      : [];

    res.json({
      success: true,
      projects,
    });
  } catch (error) {
    console.error("Get projects error:", error.message);
    res.status(500).json({
      success: false,
      message: "Could not load projects.",
    });
  }
});

// Create a new project
app.post("/api/projects", (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({
      success: false,
      message: "Please log in first.",
    });
  }

  try {
    const { name, description = "" } = req.body;

    if (typeof name !== "string" || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Project name is required.",
      });
    }

    if (name.trim().length > 100) {
      return res.status(400).json({
        success: false,
        message: "Project name cannot exceed 100 characters.",
      });
    }

    if (
      typeof description !== "string" ||
      description.length > 1000
    ) {
      return res.status(400).json({
        success: false,
        message: "Description must be text up to 1000 characters.",
      });
    }

    db.run(
      `INSERT INTO projects (name, description, owner_id)
       VALUES (?, ?, ?)`,
      [name.trim(), description.trim(), req.session.userId]
    );

    const idResult = db.exec("SELECT last_insert_rowid() AS id");
    const projectId = idResult[0].values[0][0];

    db.run(
      `INSERT OR IGNORE INTO project_members
       (project_id, user_id, role)
       VALUES (?, ?, ?)`,
      [projectId, req.session.userId, "owner"]
    );

    saveDatabase();

    const result = db.exec(
      `SELECT id, name, description, owner_id, created_at
       FROM projects WHERE id = ?`,
      [projectId]
    );

    const project = Object.fromEntries(
      result[0].columns.map((column, index) => [
        column,
        result[0].values[0][index],
      ])
    );

    res.status(201).json({
      success: true,
      message: "Project created successfully.",
      project,
    });
  } catch (error) {
    console.error("Create project error:", error.message);
    res.status(500).json({
      success: false,
      message: "Could not create project.",
    });
  }
});
const DB_PATH = path.join(__dirname, "taskflow.sqlite");

let db;
let isShuttingDown = false;



function saveDatabase() {
  if (!db) return;

  const data = db.export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
}

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "TaskFlow backend is running",
  });
});

 // Get tasks for a project
app.get("/api/projects/:projectId/tasks", (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({
      success: false,
      message: "Please log in first.",
    });
  }

  try {
    const projectId = Number(req.params.projectId);

    if (!Number.isInteger(projectId) || projectId < 1) {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID.",
      });
    }

    const access = db.exec(
      `SELECT id FROM projects
       WHERE id = ? AND owner_id = ?`,
      [projectId, req.session.userId]
    );

    const membership = db.exec(
      `SELECT project_id FROM project_members
       WHERE project_id = ? AND user_id = ?`,
      [projectId, req.session.userId]
    );

    if (
      (!access.length || !access[0].values.length) &&
      (!membership.length || !membership[0].values.length)
    ) {
      return res.status(404).json({
        success: false,
        message: "Project not found or access denied.",
      });
    }

    const result = db.exec(
      `SELECT id, project_id, title, description, status,
              priority, assignee_id, due_date, created_at
       FROM tasks
       WHERE project_id = ?
       ORDER BY id DESC`,
      [projectId]
    );

    const tasks = result.length
      ? result[0].values.map((row) =>
          Object.fromEntries(
            result[0].columns.map((column, index) => [
              column,
              row[index],
            ])
          )
        )
      : [];

    res.json({ success: true, tasks });
  } catch (error) {
    console.error("Get tasks error:", error.message);
    res.status(500).json({
      success: false,
      message: "Could not load tasks.",
    });
  }
});

// Create a task inside a project
app.post("/api/projects/:projectId/tasks", (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({
      success: false,
      message: "Please log in first.",
    });
  }

  try {
    const projectId = Number(req.params.projectId);
    const { title, description = "", priority = "medium", due_date = null } = req.body;

    if (!Number.isInteger(projectId) || projectId < 1) {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID.",
      });
    }

    if (typeof title !== "string" || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: "Task title is required.",
      });
    }

    if (title.trim().length > 150) {
      return res.status(400).json({
        success: false,
        message: "Task title cannot exceed 150 characters.",
      });
    }

    if (typeof description !== "string" || description.length > 2000) {
      return res.status(400).json({
        success: false,
        message: "Description must be text up to 2000 characters.",
      });
    }

    if (!["low", "medium", "high"].includes(priority)) {
      return res.status(400).json({
        success: false,
        message: "Priority must be low, medium, or high.",
      });
    }

    if (
      due_date !== null &&
      (typeof due_date !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(due_date) ||
        Number.isNaN(Date.parse(due_date)))
    ) {
      return res.status(400).json({
        success: false,
        message: "Due date must use YYYY-MM-DD format.",
      });
    }

    const access = db.exec(
      `SELECT id FROM projects
       WHERE id = ? AND owner_id = ?`,
      [projectId, req.session.userId]
    );

    const membership = db.exec(
      `SELECT project_id FROM project_members
       WHERE project_id = ? AND user_id = ?`,
      [projectId, req.session.userId]
    );

    if (
      (!access.length || !access[0].values.length) &&
      (!membership.length || !membership[0].values.length)
    ) {
      return res.status(404).json({
        success: false,
        message: "Project not found or access denied.",
      });
    }

    db.run(
      `INSERT INTO tasks
       (project_id, title, description, status, priority, due_date)
       VALUES (?, ?, ?, 'todo', ?, ?)`,
      [
        projectId,
        title.trim(),
        description.trim(),
        priority,
        due_date,
      ]
    );

    const idResult = db.exec("SELECT last_insert_rowid() AS id");
    const taskId = idResult[0].values[0][0];

    saveDatabase();

    const result = db.exec(
      `SELECT id, project_id, title, description, status,
              priority, assignee_id, due_date, created_at
       FROM tasks WHERE id = ?`,
      [taskId]
    );

    const task = Object.fromEntries(
      result[0].columns.map((column, index) => [
        column,
        result[0].values[0][index],
      ])
    );

    res.status(201).json({
      success: true,
      message: "Task created successfully.",
      task,
    });
  } catch (error) {
    console.error("Create task error:", error.message);
    res.status(500).json({
      success: false,
      message: "Could not create task.",
    });
  }
});


// Edit Task
app.patch("/api/projects/:projectId/tasks/:taskId", (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ success: false, message: "Please log in first." });
  }

  try {
    const projectId = Number(req.params.projectId);
    const taskId = Number(req.params.taskId);
    const { title, description, priority, due_date } = req.body;

    const access = db.exec(
      `SELECT p.id FROM projects p
       LEFT JOIN project_members pm ON pm.project_id = p.id
       WHERE p.id = ? AND (p.owner_id = ? OR pm.user_id = ?)`,
      [projectId, req.session.userId, req.session.userId]
    );

    if (!access.length || !access[0].values.length) {
      return res.status(404).json({ success: false, message: "Project not found or access denied." });
    }

    const task = db.exec(
      "SELECT id FROM tasks WHERE id = ? AND project_id = ?",
      [taskId, projectId]
    );

    if (!task.length || !task[0].values.length) {
      return res.status(404).json({ success: false, message: "Task not found." });
    }

    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: "Task title is required." });
    }

    db.run(
      `UPDATE tasks
       SET title = ?, description = ?, priority = ?, due_date = ?
       WHERE id = ? AND project_id = ?`,
      [
        title.trim(),
        description || "",
        ["low", "medium", "high"].includes(priority) ? priority : "medium",
        due_date || null,
        taskId,
        projectId
      ]
    );

    saveDatabase();

    res.json({ success: true, message: "Task updated successfully." });
  } catch (error) {
    console.error("Edit task error:", error.message);
    res.status(500).json({ success: false, message: "Could not edit task." });
  }
});

// Delete Task
app.delete("/api/projects/:projectId/tasks/:taskId", (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ success: false, message: "Please log in first." });
  }

  try {
    const projectId = Number(req.params.projectId);
    const taskId = Number(req.params.taskId);

    const access = db.exec(
      `SELECT p.id FROM projects p
       LEFT JOIN project_members pm ON pm.project_id = p.id
       WHERE p.id = ? AND (p.owner_id = ? OR pm.user_id = ?)`,
      [projectId, req.session.userId, req.session.userId]
    );

    if (!access.length || !access[0].values.length) {
      return res.status(404).json({ success: false, message: "Project not found or access denied." });
    }

    const task = db.exec(
      "SELECT id FROM tasks WHERE id = ? AND project_id = ?",
      [taskId, projectId]
    );

    if (!task.length || !task[0].values.length) {
      return res.status(404).json({ success: false, message: "Task not found." });
    }

    db.run("DELETE FROM comments WHERE task_id = ?", [taskId]);
    db.run("DELETE FROM tasks WHERE id = ? AND project_id = ?", [taskId, projectId]);

    saveDatabase();

    res.json({ success: true, message: "Task deleted successfully." });
  } catch (error) {
    console.error("Delete task error:", error.message);
    res.status(500).json({ success: false, message: "Could not delete task." });
  }
});

// Get Task Comments
app.get("/api/projects/:projectId/tasks/:taskId/comments", (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ success: false, message: "Please log in first." });
  }

  try {
    const projectId = Number(req.params.projectId);
    const taskId = Number(req.params.taskId);

    const access = db.exec(
      `SELECT p.id FROM projects p
       LEFT JOIN project_members pm ON pm.project_id = p.id
       WHERE p.id = ? AND (p.owner_id = ? OR pm.user_id = ?)`,
      [projectId, req.session.userId, req.session.userId]
    );

    const task = db.exec(
      "SELECT id FROM tasks WHERE id = ? AND project_id = ?",
      [taskId, projectId]
    );

    if (!access.length || !access[0].values.length || !task.length || !task[0].values.length) {
      return res.status(404).json({ success: false, message: "Task not found or access denied." });
    }

    const result = db.exec(
      `SELECT comments.id, comments.content, comments.created_at, users.name
       FROM comments
       JOIN users ON users.id = comments.user_id
       WHERE comments.task_id = ?
       ORDER BY comments.id ASC`,
      [taskId]
    );

    const comments = result.length
      ? result[0].values.map(row => ({
          id: row[0],
          content: row[1],
          created_at: row[2],
          name: row[3]
        }))
      : [];

    res.json({ success: true, comments });
  } catch (error) {
    console.error("Get comments error:", error.message);
    res.status(500).json({ success: false, message: "Could not load comments." });
  }
});

// Add Task Comment
app.post("/api/projects/:projectId/tasks/:taskId/comments", (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ success: false, message: "Please log in first." });
  }

  try {
    const projectId = Number(req.params.projectId);
    const taskId = Number(req.params.taskId);
    const content = typeof req.body.content === "string" ? req.body.content.trim() : "";

    const access = db.exec(
      `SELECT p.id FROM projects p
       LEFT JOIN project_members pm ON pm.project_id = p.id
       WHERE p.id = ? AND (p.owner_id = ? OR pm.user_id = ?)`,
      [projectId, req.session.userId, req.session.userId]
    );

    const task = db.exec(
      "SELECT id FROM tasks WHERE id = ? AND project_id = ?",
      [taskId, projectId]
    );

    if (!access.length || !access[0].values.length || !task.length || !task[0].values.length) {
      return res.status(404).json({ success: false, message: "Task not found or access denied." });
    }

    if (!content) {
      return res.status(400).json({ success: false, message: "Comment cannot be empty." });
    }

    db.run(
      "INSERT INTO comments (task_id, user_id, content) VALUES (?, ?, ?)",
      [taskId, req.session.userId, content]
    );

    saveDatabase();

    res.json({ success: true, message: "Comment added successfully." });
  } catch (error) {
    console.error("Add comment error:", error.message);
    res.status(500).json({ success: false, message: "Could not add comment." });
  }
});
 // Update task status
app.patch("/api/projects/:projectId/tasks/:taskId/status", (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({
      success: false,
      message: "Please log in first.",
    });
  }

  try {
    const projectId = Number(req.params.projectId);
    const taskId = Number(req.params.taskId);
    const { status } = req.body;

    if (
      !Number.isInteger(projectId) ||
      projectId < 1 ||
      !Number.isInteger(taskId) ||
      taskId < 1
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID or task ID.",
      });
    }

    if (!["todo", "in-progress", "completed"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be todo, in-progress, or completed.",
      });
    }

    const access = db.exec(
      `SELECT p.id
       FROM projects p
       LEFT JOIN project_members pm ON pm.project_id = p.id
       WHERE p.id = ?
         AND (p.owner_id = ? OR pm.user_id = ?)`,
      [projectId, req.session.userId, req.session.userId]
    );

    if (!access.length || !access[0].values.length) {
      return res.status(404).json({
        success: false,
        message: "Project not found or access denied.",
      });
    }

    const existingTask = db.exec(
      "SELECT id FROM tasks WHERE id = ? AND project_id = ?",
      [taskId, projectId]
    );

    if (!existingTask.length || !existingTask[0].values.length) {
      return res.status(404).json({
        success: false,
        message: "Task not found in this project.",
      });
    }

    db.run(
      "UPDATE tasks SET status = ? WHERE id = ? AND project_id = ?",
      [status, taskId, projectId]
    );

    saveDatabase();

    res.json({
      success: true,
      message: "Task status updated successfully.",
      task: {
        id: taskId,
        project_id: projectId,
        status,
      },
    });
  } catch (error) {
    console.error("Update task status error:", error.message);
    res.status(500).json({
      success: false,
      message: "Could not update task status.",
    });
  }
});
async function startServer() {
  const SQL = await initSqlJs();

  // Load the existing database or create a new one.
  if (fs.existsSync(DB_PATH)) {
    const fileData = fs.readFileSync(DB_PATH);
    db = new SQL.Database(new Uint8Array(fileData));
    console.log("Existing database loaded.");
  } else {
    db = new SQL.Database();
    console.log("New database created.");
  }

  db.run("PRAGMA foreign_keys = ON");

  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT DEFAULT '',
      owner_id INTEGER NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (owner_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS project_members (
      project_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      role TEXT DEFAULT 'member',
      PRIMARY KEY (project_id, user_id),
      FOREIGN KEY (project_id) REFERENCES projects(id),
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'todo',
      priority TEXT NOT NULL DEFAULT 'medium',
      assignee_id INTEGER,
      due_date TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (project_id) REFERENCES projects(id),
      FOREIGN KEY (assignee_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (task_id) REFERENCES tasks(id),
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      message TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    );
  `);

  // Save the database structure to disk.
  saveDatabase();

  app.get("/api/health/db", (req, res) => {
    try {
      const result = db.exec(
        "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name"
      );

      const tables = result.length
        ? result[0].values.map((row) => row[0])
        : [];

      res.json({
        success: true,
        database: "ready",
        persistent: fs.existsSync(DB_PATH),
        tables,
      });
    } catch (error) {
      console.error("Database check failed:", error.message);
      res.status(500).json({
        success: false,
        message: "Database check failed",
      });
    }
  });

  io.on("connection", (socket) => {
    console.log("A client connected:", socket.id);

    socket.on("disconnect", () => {
      console.log("A client disconnected:", socket.id);
    });
  });

  server.listen(PORT, () => {
    console.log(`TaskFlow backend running at http://localhost:${PORT}`);
    console.log(`Health check: http://localhost:${PORT}/api/health`);
    console.log(`Database check: http://localhost:${PORT}/api/health/db`);
    console.log(`Database file: ${DB_PATH}`);
  });
}

function shutdown() {
  if (isShuttingDown) return;
  isShuttingDown = true;

  try {
    saveDatabase();
    console.log("\nDatabase saved successfully.");
  } catch (error) {
    console.error("Database save failed:", error.message);
    process.exitCode = 1;
  }

  server.close(() => {
    process.exit();
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

startServer().catch((error) => {
  console.error("Failed to start TaskFlow:", error);
  process.exitCode = 1;
});
