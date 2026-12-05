"use strict";

/* ---------- Ключи хранилищ ---------- */
const LS_LIST_KEY = "readingList";
const LS_FILTER_KEY = "readingFilter";
const SS_DRAFT_KEY = "draftTitle";

/* ---------- Состояние приложения ---------- */
let records = [];            // [{ id, title, status: "unread" | "read" }]
let currentFilter = "all";   // "all" | "unread" | "read"

/* ---------- DOM ---------- */
const form        = document.getElementById("add-form");
const input       = document.getElementById("title-input");
const listEl      = document.getElementById("list");
const emptyEl     = document.getElementById("empty");
const messageEl   = document.getElementById("message");
const filtersEl   = document.getElementById("filters");

/* =========================================================
   Проверка и чтение localStorage
   ========================================================= */
function isValidRecord(r) {
  return (
    r !== null &&
    typeof r === "object" &&
    typeof r.id === "string" &&
    typeof r.title === "string" &&
    (r.status === "unread" || r.status === "read")
  );
}

function loadRecords() {
  let raw;
  try {
    raw = localStorage.getItem(LS_LIST_KEY);
  } catch (e) {
    console.warn("Не удалось прочитать localStorage:", e);
    showMessage("Не удалось прочитать сохранённые данные. Начинаем с пустого списка.", "error");
    return [];
  }

  if (raw === null) return [];

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (e) {
    showMessage("Сохранённый список повреждён. Открыт пустой список.", "error");
    try { localStorage.removeItem(LS_LIST_KEY); } catch (_) {}
    return [];
  }

  if (!Array.isArray(parsed) || !parsed.every(isValidRecord)) {
    showMessage("Сохранённый список повреждён. Открыт пустой список.", "error");
    try { localStorage.removeItem(LS_LIST_KEY); } catch (_) {}
    return [];
  }

  return parsed;
}

function loadFilter() {
  try {
    const f = localStorage.getItem(LS_FILTER_KEY);
    if (f === "all" || f === "unread" || f === "read") return f;
  } catch (e) {
    console.warn("Не удалось прочитать фильтр:", e);
  }
  return "all";
}

/* =========================================================
   Запись localStorage
   ========================================================= */
function saveRecords() {
  try {
    localStorage.setItem(LS_LIST_KEY, JSON.stringify(records));
  } catch (e) {
    console.warn("Не удалось сохранить список:", e);
    showMessage("Не удалось сохранить список в localStorage. Данные останутся только в памяти.", "error");
  }
}

function saveFilter() {
  try {
    localStorage.setItem(LS_FILTER_KEY, currentFilter);
  } catch (e) {
    console.warn("Не удалось сохранить фильтр:", e);
  }
}

/* =========================================================
   Сообщения
   ========================================================= */
let messageTimer = null;
function showMessage(text, type = "info") {
  messageEl.textContent = text;
  messageEl.className = "message" + (type === "error" ? " error" : "");
  if (messageTimer) clearTimeout(messageTimer);
  if (text) {
    messageTimer = setTimeout(() => {
      messageEl.textContent = "";
      messageEl.className = "message";
    }, 5000);
  }
}

/* =========================================================
   РЕНДЕР — бейдж статуса + кнопка с подписью действия
   ========================================================= */
function render() {
  listEl.textContent = "";

  const visible = records.filter((r) => {
    if (currentFilter === "all") return true;
    return r.status === currentFilter;
  });

  emptyEl.classList.toggle("hidden", visible.length > 0);

  visible.forEach((record) => {
    const isRead = record.status === "read";

    const li = document.createElement("li");
    li.className = "item" + (isRead ? " read" : "");

    // Название
    const title = document.createElement("span");
    title.className = "item-title";
    title.textContent = record.title;

    // Бейдж — ТЕКУЩИЙ статус
    const badge = document.createElement("span");
    badge.className = "status-badge " + record.status;
    badge.textContent = isRead ? "Прочитано" : "К прочтению";

    // Блок кнопок
    const actions = document.createElement("div");
    actions.className = "item-actions";

    // Кнопка — ДЕЙСТВИЕ при клике
    const toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    if (isRead) {
      toggleBtn.className = "btn-toggle to-unread";
      toggleBtn.textContent = "↺ Вернуть";
      toggleBtn.title = "Вернуть в непрочитанные";
    } else {
      toggleBtn.className = "btn-toggle to-read";
      toggleBtn.textContent = "✓ Прочитано";
      toggleBtn.title = "Отметить как прочитанное";
    }
    toggleBtn.addEventListener("click", () => toggleStatus(record.id));

    // Удалить
    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "btn-delete";
    delBtn.textContent = "🗑";
    delBtn.title = "Удалить запись";
    delBtn.addEventListener("click", () => deleteRecord(record.id));

    actions.append(toggleBtn, delBtn);
    li.append(title, badge, actions);
    listEl.appendChild(li);
  });

  // Активный фильтр
  [...filtersEl.children].forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.filter === currentFilter);
  });
}

/* =========================================================
   Операции над записями
   ========================================================= */
function addRecord(rawTitle) {
  const title = String(rawTitle).trim();
  if (title === "") {
    showMessage("Название не может быть пустым.", "error");
    return false;
  }

  records.push({
    id: (crypto.randomUUID && crypto.randomUUID()) || String(Date.now() + Math.random()),
    title,
    status: "unread",
  });

  saveRecords();
  render();
  return true;
}

function toggleStatus(id) {
  const rec = records.find((r) => r.id === id);
  if (!rec) return;
  rec.status = rec.status === "read" ? "unread" : "read";
  saveRecords();
  render();
}

function deleteRecord(id) {
  records = records.filter((r) => r.id !== id);
  saveRecords();
  render();
}

/* =========================================================
   Фильтры
   ========================================================= */
function setFilter(filter) {
  if (!["all", "unread", "read"].includes(filter)) filter = "all";
  currentFilter = filter;
  saveFilter();
  render();
}

filtersEl.addEventListener("click", (e) => {
  const btn = e.target.closest(".filter-btn");
  if (!btn) return;
  setFilter(btn.dataset.filter);
});

/* =========================================================
   Форма добавления
   ========================================================= */
form.addEventListener("submit", (e) => {
  e.preventDefault();
  const ok = addRecord(input.value);
  if (ok) {
    input.value = "";
    try { sessionStorage.removeItem(SS_DRAFT_KEY); } catch (_) {}
    input.focus();
  }
});

/* =========================================================
   Черновик в sessionStorage
   ========================================================= */
input.addEventListener("input", () => {
  try {
    if (input.value === "") {
      sessionStorage.removeItem(SS_DRAFT_KEY);
    } else {
      sessionStorage.setItem(SS_DRAFT_KEY, input.value);
    }
  } catch (e) {
    console.warn("Не удалось сохранить черновик:", e);
  }
});

function restoreDraft() {
  try {
    const draft = sessionStorage.getItem(SS_DRAFT_KEY);
    if (draft !== null) input.value = draft;
  } catch (e) {
    console.warn("Не удалось восстановить черновик:", e);
  }
}

/* =========================================================
   Инициализация
   ========================================================= */
function init() {
  records = loadRecords();
  currentFilter = loadFilter();
  render();
  restoreDraft();
}

init();