(() => {
  "use strict";

  const STORAGE_KEY = "daymark.tasks.v1";
  const today = localDateString(new Date());
  const dateFormat = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" });
  const shortDateFormat = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });
  const views = {
    all: { title: "All tasks", subtitle: "A clear mind starts with a clear list.", list: "Your tasks" },
    today: { title: "Today", subtitle: "Make a little space for what matters.", list: "On your plate today" },
    upcoming: { title: "Upcoming", subtitle: "A gentle look at what’s ahead.", list: "Coming up" },
    completed: { title: "Completed", subtitle: "Look at all the little things you’ve done.", list: "A job well done" }
  };
  const els = {
    filters: document.querySelector("#filters"),
    breadcrumb: document.querySelector("#breadcrumb-view"),
    pageTitle: document.querySelector("#page-title"),
    subtitle: document.querySelector("#page-subtitle"),
    eyebrow: document.querySelector("#date-eyebrow"),
    topDate: document.querySelector("#top-date"),
    listTitle: document.querySelector("#list-title"),
    list: document.querySelector("#task-list"),
    empty: document.querySelector("#empty-state"),
    emptyTitle: document.querySelector("#empty-title"),
    emptyCopy: document.querySelector("#empty-copy"),
    emptyAdd: document.querySelector("#empty-add"),
    visibleCount: document.querySelector("#visible-count"),
    total: document.querySelector("#progress-total"),
    done: document.querySelector("#progress-number"),
    fill: document.querySelector("#progress-fill"),
    caption: document.querySelector("#progress-caption"),
    allCount: document.querySelector("#all-count"),
    todayCount: document.querySelector("#today-count"),
    completedCount: document.querySelector("#completed-count"),
    search: document.querySelector("#search-input"),
    sort: document.querySelector("#sort-select"),
    quickForm: document.querySelector("#quick-add-form"),
    quickTitle: document.querySelector("#quick-title"),
    dialog: document.querySelector("#task-dialog"),
    form: document.querySelector("#task-form"),
    id: document.querySelector("#task-id"),
    title: document.querySelector("#task-title"),
    description: document.querySelector("#task-description"),
    priority: document.querySelector("#task-priority"),
    due: document.querySelector("#task-due"),
    dialogTitle: document.querySelector("#dialog-title"),
    save: document.querySelector("#save-task"),
    toast: document.querySelector("#toast")
  };

  let tasks = loadTasks();
  let activeFilter = "all";
  let toastTimer;
  render();

  document.querySelector("#open-create").addEventListener("click", () => openDialog());
  els.emptyAdd.addEventListener("click", () => openDialog());
  document.querySelectorAll(".close-dialog").forEach(button => button.addEventListener("click", () => els.dialog.close()));
  els.filters.addEventListener("click", event => {
    const button = event.target.closest("[data-filter]");
    if (!button) return;
    activeFilter = button.dataset.filter;
    els.filters.querySelectorAll("[data-filter]").forEach(item => item.classList.toggle("is-active", item === button));
    render();
  });
  els.search.addEventListener("input", render);
  els.sort.addEventListener("change", render);
  els.quickForm.addEventListener("submit", event => {
    event.preventDefault();
    const title = els.quickTitle.value.trim();
    if (!title) { els.quickTitle.focus(); return; }
    tasks.unshift(makeTask({ title, priority: "medium" }));
    persist();
    els.quickTitle.value = "";
    render();
    announce("Task added to your list");
  });
  els.form.addEventListener("submit", event => {
    event.preventDefault();
    if (!els.form.reportValidity()) return;
    const data = {
      title: els.title.value.trim(),
      description: els.description.value.trim(),
      priority: els.priority.value,
      dueDate: els.due.value
    };
    const existing = tasks.find(task => task.id === els.id.value);
    if (existing) {
      Object.assign(existing, data, { updatedAt: Date.now() });
      announce("Your changes are saved");
    } else {
      tasks.unshift(makeTask(data));
      announce("Task added to your list");
    }
    persist();
    els.dialog.close();
    render();
  });
  els.list.addEventListener("click", event => {
    const card = event.target.closest("[data-task-id]");
    if (!card) return;
    const task = tasks.find(item => item.id === card.dataset.taskId);
    if (!task) return;
    if (event.target.closest("[data-action='toggle']")) {
      task.completed = !task.completed;
      task.completedAt = task.completed ? Date.now() : null;
      persist(); render();
      announce(task.completed ? "Task marked as complete" : "Task moved back to your list");
    } else if (event.target.closest("[data-action='edit']")) {
      openDialog(task);
    } else if (event.target.closest("[data-action='delete']")) {
      tasks = tasks.filter(item => item.id !== task.id);
      persist(); render(); announce("Task deleted");
    }
  });

  function localDateString(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }
  function loadTasks() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(item => item && typeof item.title === "string" && item.id).map(item => ({
        id: String(item.id), title: item.title.slice(0, 120), description: typeof item.description === "string" ? item.description.slice(0, 500) : "",
        priority: ["low", "medium", "high"].includes(item.priority) ? item.priority : "medium", dueDate: /^\d{4}-\d{2}-\d{2}$/.test(item.dueDate || "") ? item.dueDate : "",
        completed: Boolean(item.completed), createdAt: Number(item.createdAt) || Date.now(), completedAt: Number(item.completedAt) || null
      }));
    } catch { return []; }
  }
  function persist() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks)); }
    catch { announce("Storage is full; your changes may not be saved"); }
  }
  function makeTask(data) { return { id: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`, ...data, completed: false, createdAt: Date.now(), completedAt: null }; }
  function openDialog(task) {
    els.form.reset();
    els.id.value = task?.id || "";
    els.title.value = task?.title || "";
    els.description.value = task?.description || "";
    els.priority.value = task?.priority || "medium";
    els.due.value = task?.dueDate || "";
    els.dialogTitle.innerHTML = task ? "Edit task<span class=\"title-period\">.</span>" : "A new task<span class=\"title-period\">.</span>";
    els.save.innerHTML = task ? "Save changes <span aria-hidden=\"true\">↗</span>" : "Create task <span aria-hidden=\"true\">↗</span>";
    els.dialog.showModal();
    requestAnimationFrame(() => els.title.focus());
  }
  function visibleTasks() {
    const query = els.search.value.trim().toLocaleLowerCase();
    let list = tasks.filter(task => {
      const matchesView = activeFilter === "completed" ? task.completed : activeFilter === "today" ? !task.completed && task.dueDate === today : activeFilter === "upcoming" ? !task.completed && task.dueDate > today : true;
      const matchesSearch = !query || `${task.title} ${task.description}`.toLocaleLowerCase().includes(query);
      return matchesView && matchesSearch;
    });
    const sort = els.sort.value;
    const priorityOrder = { high: 0, medium: 1, low: 2 };
    if (sort === "due") list.sort((a, b) => (a.dueDate || "9999").localeCompare(b.dueDate || "9999") || a.createdAt - b.createdAt);
    else if (sort === "priority") list.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority] || a.createdAt - b.createdAt);
    else if (sort === "created") list.sort((a, b) => b.createdAt - a.createdAt);
    else if (activeFilter === "completed") list.sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0));
    else list.sort((a, b) => Number(a.completed) - Number(b.completed) || b.createdAt - a.createdAt);
    return list;
  }
  function formatDue(value) {
    if (!value) return "";
    const date = new Date(`${value}T12:00:00`);
    const label = value === today ? "Today" : shortDateFormat.format(date);
    const classes = value < today ? "is-overdue" : value === today ? "is-today" : "";
    return `<span class="due-date ${classes}">↗ ${escapeHTML(label)}${value < today ? " · overdue" : ""}</span>`;
  }
  function render() {
    const view = views[activeFilter];
    const completedCount = tasks.filter(task => task.completed).length;
    const openTasks = tasks.filter(task => !task.completed);
    const todayCount = openTasks.filter(task => task.dueDate === today).length;
    els.breadcrumb.textContent = view.title;
    els.pageTitle.innerHTML = `${escapeHTML(view.title)}<span class="title-period">.</span>`;
    els.subtitle.textContent = view.subtitle;
    els.eyebrow.textContent = activeFilter === "today" ? "A FRESH START, EVERY DAY" : activeFilter === "completed" ? "TAKE A MOMENT TO CELEBRATE" : "YOUR DAY, AT A GLANCE";
    els.topDate.textContent = dateFormat.format(new Date());
    els.listTitle.textContent = view.list;
    els.allCount.textContent = openTasks.length;
    els.todayCount.textContent = todayCount;
    els.completedCount.textContent = completedCount;
    els.total.textContent = tasks.length;
    els.done.textContent = completedCount;
    els.fill.style.width = tasks.length ? `${Math.round(completedCount / tasks.length * 100)}%` : "0%";
    els.caption.textContent = tasks.length ? completedCount === tasks.length ? "You did it. Take a moment to enjoy that." : `${tasks.length - completedCount} ${tasks.length - completedCount === 1 ? "task" : "tasks"} to go. You’re making progress.` : "Every little bit counts. Pick a place to start.";
    const list = visibleTasks();
    els.visibleCount.textContent = list.length;
    els.list.replaceChildren(...list.map(createTaskCard));
    els.empty.hidden = list.length !== 0;
    if (!list.length) {
      const searching = Boolean(els.search.value.trim());
      els.emptyTitle.textContent = searching ? "Nothing found this time." : activeFilter === "completed" ? "Your next win is waiting." : activeFilter === "today" ? "Your day has room to breathe." : activeFilter === "upcoming" ? "Nothing on the horizon yet." : "A little room to breathe.";
      els.emptyCopy.textContent = searching ? "Try another word or clear your search." : activeFilter === "completed" ? "When you finish a task, you’ll find it here." : activeFilter === "today" ? "No tasks are due today. Enjoy the breathing room." : activeFilter === "upcoming" ? "Add a due date to see what’s coming up." : "Nothing on your list just yet. Add a task and make it yours.";
      els.emptyAdd.hidden = searching || activeFilter === "completed";
    }
  }
  function createTaskCard(task) {
    const card = document.createElement("article");
    card.className = `task-card${task.completed ? " is-complete" : ""}`;
    card.dataset.taskId = task.id;
    const label = task.completed ? "Mark task active" : "Mark task complete";
    card.innerHTML = `
      <button type="button" class="check-button" data-action="toggle" aria-label="${label}" aria-pressed="${task.completed}" title="${label}">${task.completed ? '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 8 3.2 3.2L13 4.7"/></svg>' : ""}</button>
      <div class="task-main"><p class="task-title">${escapeHTML(task.title)}</p>${task.description ? `<p class="task-description">${escapeHTML(task.description)}</p>` : ""}</div>
      <div class="task-meta"><span class="priority-pill priority-${task.priority}">${task.priority[0].toUpperCase()}${task.priority.slice(1)}</span>${formatDue(task.dueDate)}</div>
      <div class="task-actions"><button type="button" class="icon-button" data-action="edit" aria-label="Edit ${escapeHTML(task.title)}" title="Edit task">✎</button><button type="button" class="icon-button delete-button" data-action="delete" aria-label="Delete ${escapeHTML(task.title)}" title="Delete task">⌫</button></div>`;
    return card;
  }
  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
  }
  function announce(message) {
    clearTimeout(toastTimer);
    els.toast.textContent = message;
    els.toast.classList.add("show");
    toastTimer = setTimeout(() => els.toast.classList.remove("show"), 2300);
  }
})();
