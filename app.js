"use strict";

// Application state kept in one place for clarity
const state = {
  config: null,
  tasks: [],
  editingTaskId: null,
  isBusy: false,
};

// Cached DOM elements matching the required HTML IDs
const elements = {
  statusMessage: document.getElementById("status-message"),
  formHeading: document.getElementById("form-heading"),
  taskForm: document.getElementById("task-form"),
  taskTitle: document.getElementById("task-title"),
  taskDescription: document.getElementById("task-description"),
  taskSubmit: document.getElementById("task-submit"),
  cancelEdit: document.getElementById("cancel-edit"),
  refreshTasks: document.getElementById("refresh-tasks"),
  taskList: document.getElementById("task-list"),
  taskSummary: document.getElementById("task-summary"),
  emptyState: document.getElementById("empty-state"),
};

/**
 * Display a loading, success, info, or error message in #status-message.
 */
function setStatus(message, type = "info") {
  const el = elements.statusMessage;
  el.textContent = message;
  el.className = `status-message is-${type}`;
  el.hidden = false;

  // Use assertive alert only for errors so screen readers announce failures promptly
  if (type === "error") {
    el.setAttribute("role", "alert");
    el.setAttribute("aria-live", "assertive");
  } else {
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
  }
}

/**
 * Load and validate Supabase settings from config.json.
 */
async function loadConfig() {
  let response;
  try {
    response = await fetch("./config.json", { cache: "no-store" });
  } catch (err) {
    throw new Error(
      "Could not load config.json. Make sure you are running the app via a web server (not file://).",
      { cause: err }
    );
  }

  if (!response.ok) {
    throw new Error(`Failed to load config.json (HTTP ${response.status}).`);
  }

  const config = await response.json();
  const { supabaseUrl, supabasePublishableKey, tableName } = config;

  if (!supabaseUrl || !supabasePublishableKey || !tableName) {
    throw new Error(
      "config.json is missing required fields (supabaseUrl, supabasePublishableKey, tableName)."
    );
  }

  if (
    supabaseUrl.includes("YOUR_PROJECT_REF") ||
    supabasePublishableKey.includes("YOUR_SUPABASE_PUBLISHABLE_KEY")
  ) {
    throw new Error(
      "Supabase credentials in config.json are still placeholders. Add your real Supabase URL and publishable key."
    );
  }

  // Strip trailing slash from URL so REST paths stay consistent
  return {
    supabaseUrl: supabaseUrl.replace(/\/+$/, ""),
    supabasePublishableKey: supabasePublishableKey.trim(),
    tableName: tableName.trim(),
  };
}

/**
 * Build required Supabase REST API headers.
 * Modern sb_publishable_... keys use the apikey header only; legacy anon JWTs also work as Bearer tokens.
 */
function buildSupabaseHeaders(extraHeaders = {}) {
  const key = state.config.supabasePublishableKey;
  const headers = {
    apikey: key,
    Accept: "application/json",
    ...extraHeaders,
  };

  if (key.startsWith("eyJ")) {
    headers.Authorization = `Bearer ${key}`;
  }

  return headers;
}

/**
 * Execute a Supabase REST API request with timeout and clear error reporting.
 */
async function supabaseRequest(pathWithQuery, options = {}) {
  if (!state.config) {
    throw new Error("Supabase configuration is not loaded yet.");
  }

  const url = `${state.config.supabaseUrl}/rest/v1/${pathWithQuery}`;
  const signal =
    typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function"
      ? AbortSignal.timeout(12000)
      : undefined;

  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers: buildSupabaseHeaders(options.headers),
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "TimeoutError") {
      throw new Error("Request timed out while contacting Supabase.", { cause: err });
    }
    throw new Error(
      "Network error while contacting Supabase. Check your internet connection and supabaseUrl.",
      { cause: err }
    );
  }

  const rawText = await response.text();
  let parsedBody = null;

  if (rawText) {
    try {
      parsedBody = JSON.parse(rawText);
    } catch {
      parsedBody = null;
    }
  }

  if (!response.ok) {
    const serverMessage =
      parsedBody?.message ||
      parsedBody?.error_description ||
      parsedBody?.error ||
      parsedBody?.hint ||
      response.statusText ||
      `HTTP ${response.status}`;

    throw new Error(`Supabase error (${response.status}): ${serverMessage}`);
  }

  return parsedBody;
}

/**
 * GET /tasks?select=*
 */
async function fetchAllTasks() {
  const table = encodeURIComponent(state.config.tableName);
  const rows = await supabaseRequest(`${table}?select=*`, { method: "GET" });
  return Array.isArray(rows) ? rows : [];
}

/**
 * GET /tasks?id=eq.<id>&select=*
 */
async function fetchTaskById(id) {
  const table = encodeURIComponent(state.config.tableName);
  const encodedId = encodeURIComponent(id);
  const rows = await supabaseRequest(`${table}?id=eq.${encodedId}&select=*`, {
    method: "GET",
  });

  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error(`Task #${id} was not found in the database.`);
  }

  return rows[0];
}

/**
 * POST /tasks
 */
async function createTask(taskData) {
  const table = encodeURIComponent(state.config.tableName);
  const rows = await supabaseRequest(table, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    body: JSON.stringify(taskData),
  });

  return Array.isArray(rows) ? rows[0] : rows;
}

/**
 * PATCH /tasks?id=eq.<id>
 */
async function updateTask(id, updates) {
  const table = encodeURIComponent(state.config.tableName);
  const encodedId = encodeURIComponent(id);
  const rows = await supabaseRequest(`${table}?id=eq.${encodedId}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    body: JSON.stringify(updates),
  });

  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error(`Could not update task #${id}. Check RLS update policies.`);
  }

  return rows[0];
}

/**
 * DELETE /tasks?id=eq.<id>
 */
async function deleteTask(id) {
  const table = encodeURIComponent(state.config.tableName);
  const encodedId = encodeURIComponent(id);
  await supabaseRequest(`${table}?id=eq.${encodedId}`, {
    method: "DELETE",
    headers: {
      Prefer: "return=representation",
    },
  });
}

/**
 * Build one <li> element for a task using textContent (prevents XSS).
 */
function createTaskElement(task) {
  const isCompleted = Boolean(task.completed);
  const taskId = String(task.id);
  const titleText = task.title || "Untitled task";
  const descriptionText = task.description ? String(task.description).trim() : "";

  const li = document.createElement("li");
  li.className = isCompleted ? "task-item is-completed" : "task-item";
  li.dataset.id = taskId;
  li.dataset.completed = String(isCompleted);

  const header = document.createElement("div");
  header.className = "task-item-header";

  const titleEl = document.createElement("h3");
  titleEl.className = "task-title";
  titleEl.textContent = titleText;

  const statusEl = document.createElement("span");
  statusEl.className = "task-status";
  statusEl.textContent = isCompleted ? "Completed" : "Pending";

  header.append(titleEl, statusEl);

  const descEl = document.createElement("p");
  if (descriptionText) {
    descEl.className = "task-description";
    descEl.textContent = descriptionText;
  } else {
    descEl.className = "task-description is-empty";
    descEl.textContent = "No description provided.";
  }

  const actions = document.createElement("div");
  actions.className = "task-actions";

  const toggleBtn = document.createElement("button");
  toggleBtn.type = "button";
  toggleBtn.className = "toggle-task";
  toggleBtn.setAttribute("aria-pressed", String(isCompleted));
  toggleBtn.textContent = isCompleted ? "Mark Incomplete" : "Mark Complete";
  toggleBtn.setAttribute(
    "aria-label",
    `${toggleBtn.textContent}: ${titleText}`
  );

  const editBtn = document.createElement("button");
  editBtn.type = "button";
  editBtn.className = "edit-task";
  editBtn.textContent = "Edit";
  editBtn.setAttribute("aria-label", `Edit: ${titleText}`);

  const deleteBtn = document.createElement("button");
  deleteBtn.type = "button";
  deleteBtn.className = "delete-task";
  deleteBtn.textContent = "Delete";
  deleteBtn.setAttribute("aria-label", `Delete: ${titleText}`);

  actions.append(toggleBtn, editBtn, deleteBtn);
  li.append(header, descEl, actions);
  return li;
}

/**
 * Render all tasks into #task-list and update counts.
 */
function renderTasks(tasks) {
  const sorted =
    typeof tasks.toSorted === "function"
      ? tasks.toSorted((a, b) => Number(a.id) - Number(b.id))
      : [...tasks].sort((a, b) => Number(a.id) - Number(b.id));

  const nodes = sorted.map(createTaskElement);
  elements.taskList.replaceChildren(...nodes);

  const totalCount = sorted.length;
  const completedCount = sorted.filter((task) => Boolean(task.completed)).length;
  const label = totalCount === 1 ? "task" : "tasks";
  elements.taskSummary.textContent = `${totalCount} ${label} (${completedCount} completed)`;

  elements.emptyState.hidden = totalCount > 0;
}

/**
 * Switch the form into edit mode for an existing task.
 */
function enterEditMode(task) {
  state.editingTaskId = task.id;
  elements.formHeading.textContent = `Edit Task #${task.id}`;
  elements.taskTitle.value = task.title ?? "";
  elements.taskDescription.value = task.description ?? "";
  elements.taskTitle.removeAttribute("aria-invalid");
  elements.taskTitle.setCustomValidity("");
  elements.taskSubmit.textContent = "Save Changes";
  elements.cancelEdit.hidden = false;
  elements.taskTitle.focus();
  elements.taskForm.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

/**
 * Reset the form back to create-task mode.
 */
function exitEditMode() {
  state.editingTaskId = null;
  elements.formHeading.textContent = "Add a Task";
  elements.taskForm.reset();
  elements.taskTitle.removeAttribute("aria-invalid");
  elements.taskTitle.setCustomValidity("");
  elements.taskSubmit.textContent = "Add Task";
  elements.cancelEdit.hidden = true;
}

/**
 * Reload tasks from Supabase and update the UI.
 */
async function refreshTaskList({ showSuccess = false } = {}) {
  setStatus("Loading tasks...", "loading");
  elements.refreshTasks.disabled = true;

  try {
    state.tasks = await fetchAllTasks();
    renderTasks(state.tasks);

    if (showSuccess) {
      setStatus("Tasks refreshed from Supabase.", "success");
    } else {
      setStatus(`Loaded ${state.tasks.length} task(s).`, "success");
    }
  } catch (err) {
    setStatus(err.message, "error");
  } finally {
    elements.refreshTasks.disabled = false;
  }
}

/**
 * Handle create or update form submission.
 */
async function handleFormSubmit(event) {
  event.preventDefault();
  if (state.isBusy) return;

  const title = elements.taskTitle.value.trim();
  const description = elements.taskDescription.value.trim();

  if (!title) {
    elements.taskTitle.setAttribute("aria-invalid", "true");
    elements.taskTitle.setCustomValidity("Please enter a task title.");
    elements.taskTitle.reportValidity();
    elements.taskTitle.focus();
    setStatus("Task title is required.", "error");
    return;
  }

  elements.taskTitle.removeAttribute("aria-invalid");
  elements.taskTitle.setCustomValidity("");

  state.isBusy = true;
  elements.taskSubmit.disabled = true;
  elements.cancelEdit.disabled = true;

  try {
    if (state.editingTaskId !== null) {
      setStatus(`Updating task #${state.editingTaskId}...`, "loading");
      const updated = await updateTask(state.editingTaskId, {
        title,
        description: description || null,
      });

      state.tasks = state.tasks.map((task) =>
        String(task.id) === String(updated.id) ? updated : task
      );
      renderTasks(state.tasks);
      exitEditMode();
      setStatus(`Task "${updated.title}" updated.`, "success");
    } else {
      setStatus("Adding new task...", "loading");
      const created = await createTask({
        title,
        description: description || null,
        completed: false,
      });

      state.tasks = [...state.tasks, created];
      renderTasks(state.tasks);
      elements.taskForm.reset();
      setStatus(`Task "${created.title}" added.`, "success");
    }
  } catch (err) {
    setStatus(err.message, "error");
  } finally {
    state.isBusy = false;
    elements.taskSubmit.disabled = false;
    elements.cancelEdit.disabled = false;
  }
}

/**
 * Handle Toggle, Edit, and Delete clicks inside #task-list using event delegation.
 */
async function handleTaskListClick(event) {
  const button = event.target.closest("button");
  if (!button) return;

  const taskItem = button.closest(".task-item");
  if (!taskItem) return;

  const taskId = taskItem.dataset.id;
  if (!taskId) return;

  if (button.classList.contains("toggle-task")) {
    const currentCompleted = taskItem.dataset.completed === "true";
    button.disabled = true;
    setStatus(`Updating status for task #${taskId}...`, "loading");

    try {
      const updated = await updateTask(taskId, { completed: !currentCompleted });
      state.tasks = state.tasks.map((task) =>
        String(task.id) === String(updated.id) ? updated : task
      );
      renderTasks(state.tasks);
      setStatus(
        `Task "${updated.title}" marked as ${updated.completed ? "completed" : "pending"}.`,
        "success"
      );
    } catch (err) {
      setStatus(err.message, "error");
      button.disabled = false;
    }
    return;
  }

  if (button.classList.contains("edit-task")) {
    button.disabled = true;
    setStatus(`Loading task #${taskId} details...`, "loading");

    try {
      const freshTask = await fetchTaskById(taskId);
      enterEditMode(freshTask);
      setStatus(`Editing task "${freshTask.title}".`, "info");
    } catch (err) {
      setStatus(err.message, "error");
    } finally {
      button.disabled = false;
    }
    return;
  }

  if (button.classList.contains("delete-task")) {
    button.disabled = true;
    setStatus(`Deleting task #${taskId}...`, "loading");

    try {
      await deleteTask(taskId);
      state.tasks = state.tasks.filter((task) => String(task.id) !== String(taskId));
      renderTasks(state.tasks);

      if (String(state.editingTaskId) === String(taskId)) {
        exitEditMode();
      }

      setStatus(`Task #${taskId} deleted.`, "success");
    } catch (err) {
      setStatus(err.message, "error");
      button.disabled = false;
    }
  }
}

/**
 * Initialize the application on page load.
 */
async function init() {
  elements.taskForm.addEventListener("submit", handleFormSubmit);
  elements.cancelEdit.addEventListener("click", () => {
    exitEditMode();
    setStatus("Edit cancelled.", "info");
  });
  elements.refreshTasks.addEventListener("click", () => {
    refreshTaskList({ showSuccess: true });
  });
  elements.taskList.addEventListener("click", handleTaskListClick);

  // Clear validation errors as soon as the user starts fixing the title
  elements.taskTitle.addEventListener("input", () => {
    elements.taskTitle.setCustomValidity("");
    if (elements.taskTitle.value.trim()) {
      elements.taskTitle.removeAttribute("aria-invalid");
    }
  });

  try {
    state.config = await loadConfig();
    await refreshTaskList();
  } catch (err) {
    renderTasks([]);
    setStatus(err.message, "error");
  }
}

document.addEventListener("DOMContentLoaded", init);
