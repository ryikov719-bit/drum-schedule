const STORAGE_KEY = "drumTeacherScheduler.v1";

const DAYS = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"];
const COURSE_TYPES = ["一对一", "一对二", "体验课", "补课", "集体课"];
const SCHEDULE_STATUS = ["固定", "待确认", "已上课", "请假", "取消", "补课"];
const LESSON_STATUS = ["已上课", "请假", "取消", "补课"];
const STUDENT_STATUS = ["在读", "试听", "暂停", "结课", "待联系"];

const emptyState = {
  settings: {
    teacherName: "请填写老师姓名",
    defaultMinutes: 60,
    lowBalanceThreshold: 2,
  },
  students: [],
  schedules: [],
  lessons: [],
};

const demoState = {
  settings: {
    teacherName: "王老师",
    defaultMinutes: 60,
    lowBalanceThreshold: 2,
  },
  students: [
    { id: id(), name: "示例学生A", phone: "13800000001", level: "入门", purchased: 12, status: "在读", note: "" },
    { id: id(), name: "示例学生B", phone: "13800000002", level: "初级", purchased: 20, status: "在读", note: "" },
    { id: id(), name: "示例学生C", phone: "13800000003", level: "试听", purchased: 1, status: "试听", note: "" },
  ],
  schedules: [
    { id: id(), day: "周一", start: "17:00", end: "18:00", studentName: "示例学生A", type: "一对一", room: "鼓房1", units: 1, status: "固定", note: "" },
    { id: id(), day: "周三", start: "18:30", end: "19:30", studentName: "示例学生B", type: "一对一", room: "鼓房1", units: 1, status: "待确认", note: "" },
    { id: id(), day: "周六", start: "10:00", end: "11:00", studentName: "示例学生C", type: "体验课", room: "鼓房2", units: 1, status: "固定", note: "" },
  ],
  lessons: [
    { id: id(), date: todayISO(), time: "17:00", studentName: "示例学生A", type: "一对一", units: 1, status: "已上课", note: "示例记录" },
    { id: id(), date: offsetDateISO(1), time: "18:30", studentName: "示例学生B", type: "一对一", units: 1, status: "请假", note: "" },
    { id: id(), date: offsetDateISO(2), time: "10:00", studentName: "示例学生C", type: "体验课", units: 1, status: "已上课", note: "" },
  ],
};

let state = loadState();
let activeView = "dashboard";
let activeDay = "全部";
let editing = null;

const els = {
  viewTitle: document.querySelector("#viewTitle"),
  teacherNameLabel: document.querySelector("#teacherNameLabel"),
  navItems: document.querySelectorAll(".nav-item"),
  views: document.querySelectorAll(".view"),
  activeStudentCount: document.querySelector("#activeStudentCount"),
  fixedLessonCount: document.querySelector("#fixedLessonCount"),
  doneLessonCount: document.querySelector("#doneLessonCount"),
  lowBalanceCount: document.querySelector("#lowBalanceCount"),
  todayLabel: document.querySelector("#todayLabel"),
  todayLessons: document.querySelector("#todayLessons"),
  balanceAlerts: document.querySelector("#balanceAlerts"),
  weekChart: document.querySelector("#weekChart"),
  dayTabs: document.querySelector("#dayTabs"),
  scheduleBoard: document.querySelector("#scheduleBoard"),
  studentTable: document.querySelector("#studentTable"),
  lessonTable: document.querySelector("#lessonTable"),
  studentSearch: document.querySelector("#studentSearch"),
  lessonSearch: document.querySelector("#lessonSearch"),
  teacherNameInput: document.querySelector("#teacherNameInput"),
  defaultMinutesInput: document.querySelector("#defaultMinutesInput"),
  lowBalanceInput: document.querySelector("#lowBalanceInput"),
  dialog: document.querySelector("#editorDialog"),
  dialogTitle: document.querySelector("#dialogTitle"),
  dialogBody: document.querySelector("#dialogBody"),
  editorForm: document.querySelector("#editorForm"),
};

bindEvents();
render();

function bindEvents() {
  els.navItems.forEach((button) => {
    button.addEventListener("click", () => setView(button.dataset.view));
  });

  document.querySelector("#addScheduleBtn").addEventListener("click", () => openScheduleEditor());
  document.querySelector("#addStudentBtn").addEventListener("click", () => openStudentEditor());
  document.querySelector("#addLessonBtn").addEventListener("click", () => openLessonEditor());

  els.studentSearch.addEventListener("input", renderStudents);
  els.lessonSearch.addEventListener("input", renderLessons);

  els.teacherNameInput.addEventListener("input", () => {
    state.settings.teacherName = els.teacherNameInput.value.trim() || "未命名教师";
    persist();
    renderAll();
  });

  els.defaultMinutesInput.addEventListener("input", () => {
    state.settings.defaultMinutes = numberValue(els.defaultMinutesInput.value, 60);
    persist();
  });

  els.lowBalanceInput.addEventListener("input", () => {
    state.settings.lowBalanceThreshold = numberValue(els.lowBalanceInput.value, 2);
    persist();
    renderAll();
  });

  document.querySelector("#resetDemoBtn").addEventListener("click", () => {
    if (!confirm("恢复示例数据会覆盖当前内容。")) return;
    state = clone(demoState);
    persist();
    renderAll();
  });

  document.querySelector("#clearDataBtn").addEventListener("click", () => {
    if (!confirm("确定清空全部学生、排课和消课记录？")) return;
    state = clone(emptyState);
    persist();
    renderAll();
  });

  document.querySelector("#exportBtn").addEventListener("click", exportData);
  document.querySelector("#importInput").addEventListener("change", importData);

  els.editorForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (event.submitter?.value === "cancel") {
      els.dialog.close();
      return;
    }
    saveEditor();
  });
}

function setView(view) {
  activeView = view;
  const titles = {
    dashboard: "总览",
    schedule: "周课表",
    students: "学生",
    lessons: "消课",
    settings: "设置",
  };
  els.viewTitle.textContent = titles[view];
  els.navItems.forEach((item) => item.classList.toggle("active", item.dataset.view === view));
  els.views.forEach((item) => item.classList.toggle("active", item.id === `${view}View`));
}

function render() {
  setView(activeView);
  renderAll();
}

function renderAll() {
  els.teacherNameLabel.textContent = state.settings.teacherName || "教师工作台";
  renderDashboard();
  renderDayTabs();
  renderSchedule();
  renderStudents();
  renderLessons();
  renderSettings();
}

function renderDashboard() {
  const balances = studentBalances();
  const lowThreshold = state.settings.lowBalanceThreshold;
  const doneThisWeek = state.lessons.filter((lesson) => lesson.status === "已上课" && inThisWeek(lesson.date));

  els.activeStudentCount.textContent = state.students.filter((student) => student.status === "在读").length;
  els.fixedLessonCount.textContent = state.schedules.filter((item) => item.status === "固定").length;
  els.doneLessonCount.textContent = doneThisWeek.length;
  els.lowBalanceCount.textContent = balances.filter((item) => item.remaining <= lowThreshold).length;
  els.todayLabel.textContent = `${DAYS[new Date().getDay() === 0 ? 6 : new Date().getDay() - 1]} · ${todayISO()}`;

  const todayDay = DAYS[new Date().getDay() === 0 ? 6 : new Date().getDay() - 1];
  const todaySchedules = state.schedules
    .filter((item) => item.day === todayDay)
    .sort((a, b) => a.start.localeCompare(b.start));
  els.todayLessons.innerHTML = todaySchedules.length
    ? todaySchedules.map(scheduleRow).join("")
    : `<div class="empty">今天暂无课程</div>`;

  const lowBalances = balances
    .filter((item) => item.remaining <= lowThreshold)
    .sort((a, b) => a.remaining - b.remaining);
  els.balanceAlerts.innerHTML = lowBalances.length
    ? lowBalances.map((item) => `
        <div class="list-row">
          <div><strong>${escapeHtml(item.name)}</strong><span>${escapeHtml(item.status)} · 已消 ${fmt(item.used)} 课时</span></div>
          <span class="${item.remaining <= 0 ? "pill danger" : "pill warning"}">${fmt(item.remaining)} 剩余</span>
        </div>
      `).join("")
    : `<div class="empty">暂无低余额学生</div>`;

  const maxCount = Math.max(1, ...DAYS.map((day) => state.schedules.filter((item) => item.day === day && item.status === "固定").length));
  els.weekChart.innerHTML = DAYS.map((day) => {
    const count = state.schedules.filter((item) => item.day === day && item.status === "固定").length;
    const height = Math.max(8, Math.round((count / maxCount) * 150));
    return `
      <div class="bar">
        <div class="bar-track"><div class="bar-fill" style="height:${height}px"></div></div>
        <strong>${count}</strong>
        <label>${day}</label>
      </div>
    `;
  }).join("");
}

function renderDayTabs() {
  const tabs = ["全部", ...DAYS];
  els.dayTabs.innerHTML = tabs.map((day) => `
    <button class="${day === activeDay ? "active" : ""}" type="button" data-day="${day}">${day}</button>
  `).join("");
  els.dayTabs.querySelectorAll("button").forEach((button) => {
    button.addEventListener("click", () => {
      activeDay = button.dataset.day;
      renderDayTabs();
      renderSchedule();
    });
  });
}

function renderSchedule() {
  const days = activeDay === "全部" ? DAYS : [activeDay];
  els.scheduleBoard.innerHTML = days.map((day) => {
    const items = state.schedules
      .filter((item) => item.day === day)
      .sort((a, b) => a.start.localeCompare(b.start));
    return `
      <section class="day-column">
        <h3>${day}</h3>
        <div class="schedule-list">
          ${items.length ? items.map(scheduleCard).join("") : `<div class="empty">暂无排课</div>`}
        </div>
      </section>
    `;
  }).join("");

  els.scheduleBoard.querySelectorAll("[data-edit-schedule]").forEach((button) => {
    button.addEventListener("click", () => openScheduleEditor(button.dataset.editSchedule));
  });
  els.scheduleBoard.querySelectorAll("[data-delete-schedule]").forEach((button) => {
    button.addEventListener("click", () => removeItem("schedules", button.dataset.deleteSchedule));
  });
}

function renderStudents() {
  const keyword = els.studentSearch.value.trim().toLowerCase();
  const balances = studentBalances();
  const rows = balances.filter((student) => {
    const haystack = `${student.name} ${student.phone} ${student.level} ${student.status}`.toLowerCase();
    return haystack.includes(keyword);
  });

  els.studentTable.innerHTML = rows.length
    ? rows.map((student) => `
        <tr>
          <td><strong>${escapeHtml(student.name)}</strong></td>
          <td>${escapeHtml(student.phone || "")}</td>
          <td>${escapeHtml(student.level || "")}</td>
          <td>${fmt(student.purchased)}</td>
          <td>${fmt(student.used)}</td>
          <td><span class="${student.remaining <= state.settings.lowBalanceThreshold ? "pill warning" : "pill"}">${fmt(student.remaining)}</span></td>
          <td>${escapeHtml(student.status)}</td>
          <td>
            <button class="mini-button" data-edit-student="${student.id}" type="button">编辑</button>
            <button class="mini-button delete" data-delete-student="${student.id}" type="button">删除</button>
          </td>
        </tr>
      `).join("")
    : `<tr><td colspan="8"><div class="empty">暂无学生</div></td></tr>`;

  els.studentTable.querySelectorAll("[data-edit-student]").forEach((button) => {
    button.addEventListener("click", () => openStudentEditor(button.dataset.editStudent));
  });
  els.studentTable.querySelectorAll("[data-delete-student]").forEach((button) => {
    button.addEventListener("click", () => removeItem("students", button.dataset.deleteStudent));
  });
}

function renderLessons() {
  const keyword = els.lessonSearch.value.trim().toLowerCase();
  const rows = state.lessons
    .filter((lesson) => `${lesson.studentName} ${lesson.type} ${lesson.status} ${lesson.note}`.toLowerCase().includes(keyword))
    .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));

  els.lessonTable.innerHTML = rows.length
    ? rows.map((lesson) => `
        <tr>
          <td>${escapeHtml(lesson.date)}</td>
          <td>${escapeHtml(lesson.time || "")}</td>
          <td><strong>${escapeHtml(lesson.studentName)}</strong></td>
          <td>${escapeHtml(lesson.type)}</td>
          <td>${fmt(lesson.units)}</td>
          <td><span class="${statusClass(lesson.status)}">${escapeHtml(lesson.status)}</span></td>
          <td>${escapeHtml(lesson.note || "")}</td>
          <td>
            <button class="mini-button" data-edit-lesson="${lesson.id}" type="button">编辑</button>
            <button class="mini-button delete" data-delete-lesson="${lesson.id}" type="button">删除</button>
          </td>
        </tr>
      `).join("")
    : `<tr><td colspan="8"><div class="empty">暂无消课记录</div></td></tr>`;

  els.lessonTable.querySelectorAll("[data-edit-lesson]").forEach((button) => {
    button.addEventListener("click", () => openLessonEditor(button.dataset.editLesson));
  });
  els.lessonTable.querySelectorAll("[data-delete-lesson]").forEach((button) => {
    button.addEventListener("click", () => removeItem("lessons", button.dataset.deleteLesson));
  });
}

function renderSettings() {
  els.teacherNameInput.value = state.settings.teacherName;
  els.defaultMinutesInput.value = state.settings.defaultMinutes;
  els.lowBalanceInput.value = state.settings.lowBalanceThreshold;
}

function scheduleRow(item) {
  return `
    <div class="list-row">
      <div><strong>${escapeHtml(item.start)}-${escapeHtml(item.end)} · ${escapeHtml(item.studentName)}</strong><span>${escapeHtml(item.type)} · ${escapeHtml(item.room || "未填教室")}</span></div>
      <span class="${statusClass(item.status)}">${escapeHtml(item.status)}</span>
    </div>
  `;
}

function scheduleCard(item) {
  return `
    <article class="schedule-item">
      <div>
        <strong>${escapeHtml(item.start)}-${escapeHtml(item.end)} · ${escapeHtml(item.studentName)}</strong>
        <span>${escapeHtml(item.type)} · ${fmt(item.units)} 课时 · ${escapeHtml(item.room || "未填教室")}</span>
      </div>
      <div>
        <span class="${statusClass(item.status)}">${escapeHtml(item.status)}</span>
        ${item.note ? `<span>${escapeHtml(item.note)}</span>` : ""}
      </div>
      <div class="item-actions">
        <button class="mini-button" data-edit-schedule="${item.id}" type="button">编辑</button>
        <button class="mini-button delete" data-delete-schedule="${item.id}" type="button">删除</button>
      </div>
    </article>
  `;
}

function openStudentEditor(itemId) {
  const item = state.students.find((student) => student.id === itemId) || {
    id: id(),
    name: "",
    phone: "",
    level: "入门",
    purchased: 12,
    status: "在读",
    note: "",
  };
  editing = { collection: "students", itemId, item };
  els.dialogTitle.textContent = itemId ? "编辑学生" : "新增学生";
  els.dialogBody.innerHTML = `
    ${inputField("name", "学生姓名", item.name, "text", true)}
    ${inputField("phone", "手机号", item.phone, "tel")}
    ${inputField("level", "级别", item.level)}
    ${inputField("purchased", "购买课时", item.purchased, "number")}
    ${selectField("status", "学生状态", STUDENT_STATUS, item.status)}
    ${textareaField("note", "备注", item.note)}
  `;
  els.dialog.showModal();
}

function openScheduleEditor(itemId) {
  const firstStudent = state.students[0]?.name || "";
  const item = state.schedules.find((schedule) => schedule.id === itemId) || {
    id: id(),
    day: activeDay === "全部" ? "周一" : activeDay,
    start: "17:00",
    end: "18:00",
    studentName: firstStudent,
    type: "一对一",
    room: "鼓房1",
    units: 1,
    status: "固定",
    note: "",
  };
  editing = { collection: "schedules", itemId, item };
  els.dialogTitle.textContent = itemId ? "编辑排课" : "新增排课";
  els.dialogBody.innerHTML = `
    ${selectField("day", "星期", DAYS, item.day)}
    ${inputField("start", "开始时间", item.start, "time", true)}
    ${inputField("end", "结束时间", item.end, "time", true)}
    ${studentNameField(item.studentName)}
    ${selectField("type", "课程类型", COURSE_TYPES, item.type)}
    ${inputField("room", "教室/鼓房", item.room)}
    ${inputField("units", "课时数", item.units, "number")}
    ${selectField("status", "状态", SCHEDULE_STATUS, item.status)}
    ${textareaField("note", "备注", item.note)}
  `;
  els.dialog.showModal();
}

function openLessonEditor(itemId) {
  const firstStudent = state.students[0]?.name || "";
  const item = state.lessons.find((lesson) => lesson.id === itemId) || {
    id: id(),
    date: todayISO(),
    time: "17:00",
    studentName: firstStudent,
    type: "一对一",
    units: 1,
    status: "已上课",
    note: "",
  };
  editing = { collection: "lessons", itemId, item };
  els.dialogTitle.textContent = itemId ? "编辑消课" : "新增消课";
  els.dialogBody.innerHTML = `
    ${inputField("date", "日期", item.date, "date", true)}
    ${inputField("time", "时间", item.time, "time")}
    ${studentNameField(item.studentName)}
    ${selectField("type", "课程类型", COURSE_TYPES, item.type)}
    ${inputField("units", "课时数", item.units, "number")}
    ${selectField("status", "上课状态", LESSON_STATUS, item.status)}
    ${textareaField("note", "备注", item.note)}
  `;
  els.dialog.showModal();
}

function saveEditor() {
  const formData = new FormData(els.editorForm);
  const item = { ...editing.item };
  for (const [key, value] of formData.entries()) {
    item[key] = ["purchased", "units"].includes(key) ? numberValue(value, 0) : value.trim();
  }
  if (!item.name && editing.collection === "students") return alert("请填写学生姓名。");
  if (!item.studentName && editing.collection !== "students") return alert("请选择或填写学生姓名。");

  if (editing.itemId) {
    state[editing.collection] = state[editing.collection].map((row) => row.id === editing.itemId ? item : row);
  } else {
    state[editing.collection].push(item);
  }
  persist();
  els.dialog.close();
  renderAll();
}

function removeItem(collection, itemId) {
  if (!confirm("确定删除这一条？")) return;
  state[collection] = state[collection].filter((item) => item.id !== itemId);
  persist();
  renderAll();
}

function inputField(name, label, value = "", type = "text", required = false) {
  const step = type === "number" ? `step="0.5" min="0"` : "";
  return `
    <label>
      ${label}
      <input name="${name}" type="${type}" value="${escapeAttr(value)}" ${step} ${required ? "required" : ""} />
    </label>
  `;
}

function selectField(name, label, options, value) {
  return `
    <label>
      ${label}
      <select name="${name}">
        ${options.map((option) => `<option value="${escapeAttr(option)}" ${option === value ? "selected" : ""}>${escapeHtml(option)}</option>`).join("")}
      </select>
    </label>
  `;
}

function studentNameField(value) {
  const names = state.students.map((student) => student.name).filter(Boolean);
  return `
    <label>
      学生姓名
      <input name="studentName" list="studentNames" value="${escapeAttr(value)}" required />
      <datalist id="studentNames">
        ${names.map((name) => `<option value="${escapeAttr(name)}"></option>`).join("")}
      </datalist>
    </label>
  `;
}

function textareaField(name, label, value = "") {
  return `
    <label class="full">
      ${label}
      <textarea name="${name}">${escapeHtml(value)}</textarea>
    </label>
  `;
}

function studentBalances() {
  return state.students.map((student) => {
    const used = state.lessons
      .filter((lesson) => lesson.status === "已上课" && lesson.studentName === student.name)
      .reduce((sum, lesson) => sum + numberValue(lesson.units, 0), 0);
    const purchased = numberValue(student.purchased, 0);
    return { ...student, purchased, used, remaining: Math.max(0, purchased - used) };
  });
}

function persist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return clone(demoState);
  try {
    return normalizeState(JSON.parse(raw));
  } catch {
    return clone(demoState);
  }
}

function normalizeState(source) {
  return {
    settings: { ...emptyState.settings, ...(source.settings || {}) },
    students: Array.isArray(source.students) ? source.students : [],
    schedules: Array.isArray(source.schedules) ? source.schedules : [],
    lessons: Array.isArray(source.lessons) ? source.lessons : [],
  };
}

function exportData() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `架子鼓排课数据-${todayISO()}.json`;
  link.click();
  URL.revokeObjectURL(link.href);
}

function importData(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      state = normalizeState(JSON.parse(String(reader.result)));
      persist();
      renderAll();
    } catch {
      alert("文件格式不对。");
    }
  };
  reader.readAsText(file);
  event.target.value = "";
}

function inThisWeek(dateText) {
  const date = new Date(dateText);
  if (Number.isNaN(date.getTime())) return false;
  const now = new Date();
  const monday = new Date(now);
  const day = now.getDay() === 0 ? 7 : now.getDay();
  monday.setDate(now.getDate() - day + 1);
  monday.setHours(0, 0, 0, 0);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 7);
  return date >= monday && date < sunday;
}

function todayISO() {
  return localDateISO(new Date());
}

function offsetDateISO(offset) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return localDateISO(date);
}

function localDateISO(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function id() {
  return Math.random().toString(36).slice(2, 10);
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function numberValue(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function fmt(value) {
  const num = numberValue(value, 0);
  return Number.isInteger(num) ? String(num) : num.toFixed(1);
}

function statusClass(status) {
  if (status === "取消") return "pill danger";
  if (status === "请假" || status === "待确认") return "pill warning";
  return "pill";
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function escapeAttr(value) {
  return escapeHtml(value).replaceAll("\n", " ");
}
