/* ============================================================
 * Project Manager — single-store frontend
 * One localStorage record holds projects, tasks, users, events.
 * Every role view reads/writes the same store.
 * ============================================================ */

const STORAGE_KEY = 'pm_data_v1';

function uid() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

/* ===== Storage ===== */
function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const normalized = normalizeData(parsed);
      if (normalized) return normalized;
    }
  } catch (_) {}
  return seedData();
}

function normalizeData(parsed) {
  if (!parsed
      || !Array.isArray(parsed.users)
      || !Array.isArray(parsed.projects)
      || !Array.isArray(parsed.tasks)
      || !Array.isArray(parsed.events)) {
    return null;
  }

  const roles = ['admin', 'requester', 'user'];
  const settings = parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {};
  const savedUsersByRole = settings.currentUserByRole && typeof settings.currentUserByRole === 'object'
    ? settings.currentUserByRole
    : {};

  const currentUserByRole = {};
  roles.forEach(role => {
    const savedId = savedUsersByRole[role];
    const savedUser = parsed.users.find(u => u.id === savedId && u.role === role);
    const fallbackUser = parsed.users.find(u => u.role === role);
    currentUserByRole[role] = (savedUser || fallbackUser)?.id || null;
  });

  let currentRole = roles.includes(settings.currentRole) ? settings.currentRole : 'admin';
  if (!parsed.users.some(u => u.role === currentRole)) {
    currentRole = roles.find(role => parsed.users.some(u => u.role === role)) || 'admin';
  }

  const adminViews = ['requests', 'projects', 'tasks', 'users', 'log'];
  const reqViews = ['requested', 'approved', 'ongoing', 'completed'];
  const userViews = ['tasks', 'completed'];

  return {
    ...parsed,
    settings: {
      currentRole,
      currentUserByRole,
      reqView: reqViews.includes(settings.reqView) ? settings.reqView : 'ongoing',
      userView: userViews.includes(settings.userView) ? settings.userView : 'tasks',
      adminView: adminViews.includes(settings.adminView) ? settings.adminView : 'requests',
      theme: ['light', 'dark'].includes(settings.theme) ? settings.theme : 'light',
      expanded: settings.expanded && typeof settings.expanded === 'object' && !Array.isArray(settings.expanded)
        ? settings.expanded
        : {},
    },
  };
}

function saveData() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); }
  catch (e) { console.warn('Save failed', e); }
}

function seedData() {
  const adminId = uid();
  const r1 = uid(), r2 = uid();
  const u1 = uid(), u2 = uid(), u3 = uid();
  const t = Date.now();

  const users = [
    { id: adminId, name: 'Avery Chen',   role: 'admin',     createdAt: t - 30 * 86400000 },
    { id: r1,      name: 'Riley Park',   role: 'requester', createdAt: t - 25 * 86400000 },
    { id: r2,      name: 'Robin Singh',  role: 'requester', createdAt: t - 20 * 86400000 },
    { id: u1,      name: 'Uma Patel',    role: 'user',      createdAt: t - 22 * 86400000 },
    { id: u2,      name: 'Uri Ross',     role: 'user',      createdAt: t - 18 * 86400000 },
    { id: u3,      name: 'Una Kim',      role: 'user',      createdAt: t - 15 * 86400000 },
  ];

  const projects = [];
  const tasks = [];
  const events = [];

  // Project 1: ongoing with mid-flight tasks
  const p1Id = uid();
  projects.push({
    id: p1Id,
    title: 'Mobile App Redesign',
    description: 'Refresh the iOS and Android app to align with the new brand system. Includes login, onboarding, and primary navigation.',
    requesterId: r1,
    status: 'approved',
    createdAt: t - 7 * 86400000,
    approvedAt: t - 6 * 86400000,
    approvedBy: adminId,
  });
  events.push({ id: uid(), timestamp: t - 7 * 86400000, type: 'project_requested', actorId: r1,      projectId: p1Id });
  events.push({ id: uid(), timestamp: t - 6 * 86400000, type: 'project_approved',  actorId: adminId, projectId: p1Id });

  const t1Id = uid(), t2Id = uid(), t3Id = uid();
  tasks.push({ id: t1Id, projectId: p1Id, title: 'Design login screen',  description: 'New layout aligned with the brand spec.', assigneeId: u1, assignedBy: adminId, status: 'in_review', createdAt: t - 5 * 86400000 });
  tasks.push({ id: t2Id, projectId: p1Id, title: 'Implement auth flow',  description: 'OAuth + biometric unlock.',               assigneeId: u2, assignedBy: adminId, status: 'assigned',  createdAt: t - 4 * 86400000 });
  tasks.push({ id: t3Id, projectId: p1Id, title: 'QA testing',           description: 'Full regression on iOS and Android.',     assigneeId: u3, assignedBy: adminId, status: 'assigned',  createdAt: t - 3 * 86400000 });

  events.push({ id: uid(), timestamp: t - 5 * 86400000,   type: 'task_created',           actorId: adminId, taskId: t1Id, projectId: p1Id });
  events.push({ id: uid(), timestamp: t - 2.5 * 86400000, type: 'task_submitted',         actorId: u1,      taskId: t1Id, projectId: p1Id, message: 'Initial design uploaded to Figma. Hero matches the new brand spec.' });
  events.push({ id: uid(), timestamp: t - 1.5 * 86400000, type: 'task_review_requested',  actorId: r1,      taskId: t1Id, projectId: p1Id, message: 'Looks great overall. Please align the logo to the 8pt grid and tighten form spacing.' });
  events.push({ id: uid(), timestamp: t - 4 * 86400000,   type: 'task_created',           actorId: adminId, taskId: t2Id, projectId: p1Id });
  events.push({ id: uid(), timestamp: t - 3 * 86400000,   type: 'task_created',           actorId: adminId, taskId: t3Id, projectId: p1Id });

  // Project 2: pending approval
  const p2Id = uid();
  projects.push({
    id: p2Id,
    title: 'Marketing Site v2',
    description: 'Launch a new marketing site for the Q3 product release. Five core pages plus a blog template.',
    requesterId: r2,
    status: 'requested',
    createdAt: t - 86400000,
  });
  events.push({ id: uid(), timestamp: t - 86400000, type: 'project_requested', actorId: r2, projectId: p2Id });

  // Project 3: approved, no tasks yet
  const p3Id = uid();
  projects.push({
    id: p3Id,
    title: 'Internal Analytics Dashboard',
    description: 'Build an internal dashboard to track team productivity and project throughput.',
    requesterId: r1,
    status: 'approved',
    createdAt: t - 3 * 86400000,
    approvedAt: t - 2 * 86400000,
    approvedBy: adminId,
  });
  events.push({ id: uid(), timestamp: t - 3 * 86400000, type: 'project_requested', actorId: r1,      projectId: p3Id });
  events.push({ id: uid(), timestamp: t - 2 * 86400000, type: 'project_approved',  actorId: adminId, projectId: p3Id });

  return {
    users, projects, tasks, events,
    settings: {
      currentRole: 'admin',
      currentUserByRole: { admin: adminId, requester: r1, user: u1 },
      reqView: 'ongoing',
      userView: 'tasks',
      adminView: 'requests',
      theme: 'light',
      expanded: { [p1Id]: true },
    },
  };
}

let data = loadData();
let viewState = {
  openDropdown: null,
  modal: null,
};

function applyTheme() {
  if (document.documentElement) {
    document.documentElement.dataset.theme = data.settings.theme || 'light';
  }
}

/* ===== Helpers ===== */
function escapeHTML(s) {
  if (s == null) return '';
  return String(s).replace(/[&<>"']/g, m => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[m]);
}

function userById(id) { return data.users.find(u => u.id === id); }
function userName(id) { const u = userById(id); return u ? u.name : 'Unknown'; }
function userInitials(name) {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || '?';
}
function projectById(id) { return data.projects.find(p => p.id === id); }
function taskById(id) { return data.tasks.find(t => t.id === id); }
function tasksByProject(pid) {
  return data.tasks.filter(t => t.projectId === pid).sort((a, b) => a.createdAt - b.createdAt);
}
function eventsByTask(tid) {
  return data.events.filter(e => e.taskId === tid).sort((a, b) => a.timestamp - b.timestamp);
}

// Blueprint icon paths from @blueprintjs/icons (Apache-2.0).
// Source: https://github.com/palantir/blueprint/tree/develop/packages/icons
const BP_ICON_PATHS = {
  chevronDown: ["M12 5c-.28 0-.53.11-.71.29L8 8.59l-3.29-3.3a1.003 1.003 0 0 0-1.42 1.42l4 4c.18.18.43.29.71.29s.53-.11.71-.29l4-4A1.003 1.003 0 0 0 12 5"],
  chevronRight: ["m10.71 7.29-4-4a1.003 1.003 0 0 0-1.42 1.42L8.59 8 5.3 11.29c-.19.18-.3.43-.3.71a1.003 1.003 0 0 0 1.71.71l4-4c.18-.18.29-.43.29-.71s-.11-.53-.29-.71"],
  clipboard: ["M11 2c0-.55-.45-1-1-1h.22C9.88.4 9.24 0 8.5 0S7.12.4 6.78 1H7c-.55 0-1 .45-1 1v1h5zm2 0h-1v2H5V2H4c-.55 0-1 .45-1 1v12c0 .55.45 1 1 1h9c.55 0 1-.45 1-1V3c0-.55-.45-1-1-1"],
  cross: ["m9.41 8 3.29-3.29c.19-.18.3-.43.3-.71a1.003 1.003 0 0 0-1.71-.71L8 6.59l-3.29-3.3a1.003 1.003 0 0 0-1.42 1.42L6.59 8 3.3 11.29c-.19.18-.3.43-.3.71a1.003 1.003 0 0 0 1.71.71L8 9.41l3.29 3.29c.18.19.43.3.71.3a1.003 1.003 0 0 0 .71-1.71z"],
  folderOpen: ["M2.06 6.69c.14-.4.5-.69.94-.69h11V5c0-.55-.45-1-1-1H6.41l-1.7-1.71A1 1 0 0 0 4 2H1c-.55 0-1 .45-1 1v9.84l2.05-6.15zM16 8c0-.55-.45-1-1-1H4a.99.99 0 0 0-.94.69l-2 6c-.04.09-.06.2-.06.31 0 .55.45 1 1 1h11c.44 0 .81-.29.94-.69l2-6c.04-.09.06-.2.06-.31"],
  history: ["M8 3c-.55 0-1 .45-1 1v4c0 .28.11.53.29.71l2 2a1.003 1.003 0 0 0 1.42-1.42L9 7.59V4c0-.55-.45-1-1-1m0-3a7.95 7.95 0 0 0-6 2.74V1c0-.55-.45-1-1-1S0 .45 0 1v4c0 .55.45 1 1 1h4c.55 0 1-.45 1-1s-.45-1-1-1H3.54C4.64 2.78 6.23 2 8 2c3.31 0 6 2.69 6 6 0 2.61-1.67 4.81-4 5.63v-.01c-.63.23-1.29.38-2 .38-3.31 0-6-2.69-6-6 0-.55-.45-1-1-1s-1 .45-1 1c0 4.42 3.58 8 8 8 .34 0 .67-.03 1-.07.02 0 .04-.01.06-.01C12.98 15.4 16 12.06 16 8c0-4.42-3.58-8-8-8"],
  inbox: ["M13.91 2.6c-.16-.36-.51-.61-.92-.61h-10c-.41 0-.77.25-.92.61L-.01 7.45v5.54c0 .55.45 1 1 1h14c.55 0 1-.45 1-1V7.45zm-1.92 5.39c-.55 0-1 .45-1 1v1h-6v-1c0-.55-.45-1-1-1H1.94l1.71-4h8.68l1.71 4z"],
  moon: ["M15 11.38A7.84 7.84 0 0 1 7.85 16C3.51 16 0 12.49 0 8.15 0 4.97 1.89 2.23 4.62 1c-.45.99-.7 2.08-.7 3.23a7.85 7.85 0 0 0 7.85 7.85c1.15 0 2.24-.25 3.23-.7"],
  plus: ["M13 7H9V3c0-.55-.45-1-1-1s-1 .45-1 1v4H3c-.55 0-1 .45-1 1s.45 1 1 1h4v4c0 .55.45 1 1 1s1-.45 1-1V9h4c.55 0 1-.45 1-1s-.45-1-1-1"],
  refresh: ["M8 3a5 5 0 0 0-5 5 1 1 0 0 1-2 0 7 7 0 0 1 7-7c1.72 0 3.62.416 5 1.567V2a1 1 0 1 1 2 0v3a1 1 0 0 1-1 1h-3a1 1 0 1 1 0-2h.586C10.702 3.334 9.417 3 8 3m0 10a5 5 0 0 0 5-5 1 1 0 1 1 2 0 7 7 0 0 1-7 7c-1.72 0-3.62-.416-5-1.568V14a1 1 0 1 1-2 0v-3a1 1 0 0 1 1-1h3a1 1 0 1 1 0 2h-.586c.884.666 2.169 1 3.586 1"],
  sun: ["M4 8c0-.55-.45-1-1-1H1c-.55 0-1 .45-1 1s.45 1 1 1h2c.55 0 1-.45 1-1m4-4c.55 0 1-.45 1-1V1c0-.55-.45-1-1-1S7 .45 7 1v2c0 .55.45 1 1 1M3.79 5.21a1.003 1.003 0 0 0 1.42-1.42l-1.5-1.5a1.003 1.003 0 0 0-1.42 1.42zm.71 5.29c-.28 0-.53.11-.71.29l-1.5 1.5a1.003 1.003 0 0 0 1.42 1.42l1.5-1.5a1.003 1.003 0 0 0-.71-1.71m7-5c.28 0 .53-.11.71-.29l1.5-1.5a1.003 1.003 0 0 0-1.42-1.42l-1.5 1.5a1.003 1.003 0 0 0 .71 1.71m.71 5.29a1.003 1.003 0 0 0-1.42 1.42l1.5 1.5a1.003 1.003 0 0 0 1.42-1.42zM15 7h-2c-.55 0-1 .45-1 1s.45 1 1 1h2c.55 0 1-.45 1-1s-.45-1-1-1M8 5C6.34 5 5 6.34 5 8s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3m0 4c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1m0 3c-.55 0-1 .45-1 1v2c0 .55.45 1 1 1s1-.45 1-1v-2c0-.55-.45-1-1-1"],
  team: ["M11.328 10.238c1.015.413 2.16.878 2.439 1.516.303.69.248 2.67.235 3.143L14 15H2s-.113-2.465.232-3.253c.28-.638 1.424-1.104 2.44-1.517.238-.097.47-.191.682-.284.985-.436 1-.722 1.02-1.067l.008-.127q0-.039.004-.079l.004-.078a3.35 3.35 0 0 1-.916-1.351l-.008-.008q0-.005-.003-.01l-.004-.012a3 3 0 0 1-.113-.368c-.262-.045-.412-.323-.472-.585-.053-.105-.173-.36-.15-.646.037-.382.195-.555.375-.623v-.06c0-.48.037-1.163.127-1.613.015-.128.045-.248.083-.375a2.8 2.8 0 0 1 .96-1.396C6.742 1.188 7.41 1 8.003 1s1.261.195 1.741.548a2.76 2.76 0 0 1 1.043 1.77c.083.451.128 1.142.128 1.614V5c.165.068.315.24.353.615a1.2 1.2 0 0 1-.15.653c-.053.255-.203.533-.458.586a3 3 0 0 1-.113.36c-.007.007-.015.037-.015.037-.202.533-.51.998-.893 1.336 0 .06 0 .12.008.173q.006.078.008.15c.011.335.021.618.99 1.043.212.093.444.187.683.285M4.5 7.521a1.6 1.6 0 0 1-.282-.308 2 2 0 0 1-.279-.593c-.304-.652-.29-1.486.153-2.074.023-.628.065-1.278.244-1.884a4 4 0 0 1 .177-.473A2.9 2.9 0 0 0 3.497 2c-.543 0-1.156.179-1.596.502a2.53 2.53 0 0 0-.956 1.624 9.5 9.5 0 0 0-.117 1.479v.062c-.152.062-.29.22-.323.564a1.1 1.1 0 0 0 .137.598c.048.234.186.489.42.537.027.11.062.227.103.33a3.1 3.1 0 0 0 .832 1.259q.002.084-.007.158-.006.072-.007.139c-.01.306-.02.565-.908.955C.281 10.556 0 11.046 0 12v3h1s-.16-2.356 0-3 .572-1.184 1.108-1.59c.61-.46 1.333-.753 2.04-1.039l.213-.087c.857-.35.7-.644.421-1.164a5 5 0 0 1-.282-.6m7 .001a1.6 1.6 0 0 0 .282-.308c.136-.193.224-.401.278-.593.305-.652.292-1.486-.152-2.074-.024-.628-.065-1.278-.244-1.884a4 4 0 0 0-.177-.473A2.9 2.9 0 0 1 12.503 2c.543 0 1.156.179 1.596.502a2.53 2.53 0 0 1 .956 1.624c.076.412.117 1.045.117 1.479v.062c.151.062.289.22.323.564a1.1 1.1 0 0 1-.137.598c-.048.234-.186.489-.42.537-.027.11-.062.227-.103.33a3.1 3.1 0 0 1-.832 1.259q-.002.084.006.158.006.072.008.139c.01.306.02.565.907.955C15.72 10.556 16 11.046 16 12v3h-1s.16-2.356 0-3-.572-1.184-1.108-1.59c-.61-.46-1.333-.753-2.04-1.039l-.213-.087c-.857-.35-.7-.644-.421-1.164a5 5 0 0 0 .283-.599"],
  tickCircle: ["M8 16c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8m4-11c-.28 0-.53.11-.71.29L7 9.59l-2.29-2.3a1.003 1.003 0 0 0-1.42 1.42l3 3c.18.18.43.29.71.29s.53-.11.71-.29l5-5A1.003 1.003 0 0 0 12 5"],
  time: ["M8 0C3.58 0 0 3.58 0 8s3.58 8 8 8 8-3.58 8-8-3.58-8-8-8m0 14c-3.31 0-6-2.69-6-6s2.69-6 6-6 6 2.69 6 6-2.69 6-6 6m1-6.41V4c0-.55-.45-1-1-1s-1 .45-1 1v4c0 .28.11.53.29.71l2 2a1.003 1.003 0 0 0 1.42-1.42z"],
  tick: ["M14 3c-.28 0-.53.11-.71.29L6 10.59l-3.29-3.3a1.003 1.003 0 0 0-1.42 1.42l4 4c.18.18.43.29.71.29s.53-.11.71-.29l8-8A1.003 1.003 0 0 0 14 3"],
};

function bpIcon(name, size = 16, className = 'bp-icon') {
  const paths = BP_ICON_PATHS[name];
  if (!paths) return '';
  return `
    <svg class="${escapeHTML(className)}" width="${size}" height="${size}" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      ${paths.map(path => `<path d="${path}"></path>`).join('')}
    </svg>
  `;
}

function projectStatus(p) {
  if (p.status === 'requested' || p.status === 'rejected') return p.status;
  const ts = tasksByProject(p.id);
  if (ts.length === 0) return 'approved';
  if (ts.every(t => t.status === 'accepted')) return 'completed';
  return 'ongoing';
}

function relTime(ts) {
  const diff = Date.now() - ts;
  if (diff < 0) return 'soon';
  if (diff < 60_000) return 'just now';
  if (diff < 3_600_000) return Math.floor(diff / 60_000) + 'm ago';
  if (diff < 86_400_000) return Math.floor(diff / 3_600_000) + 'h ago';
  if (diff < 7 * 86_400_000) return Math.floor(diff / 86_400_000) + 'd ago';
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function getCurrentUser() {
  const role = data.settings.currentRole;
  const id = data.settings.currentUserByRole[role];
  return userById(id) || data.users.find(u => u.role === role) || null;
}

function requireCurrentUser(message) {
  const me = getCurrentUser();
  if (!me) toast(message || 'No active user selected');
  return me;
}

function setRole(role) {
  data.settings.currentRole = role;
  if (!userById(data.settings.currentUserByRole[role])) {
    const u = data.users.find(x => x.role === role);
    data.settings.currentUserByRole[role] = u ? u.id : null;
  }
  saveData(); render();
}

function setActiveUser(userId) {
  const u = userById(userId);
  if (!u) return;
  data.settings.currentRole = u.role;
  data.settings.currentUserByRole[u.role] = userId;
  saveData(); render();
}

function toggleTheme() {
  data.settings.theme = data.settings.theme === 'dark' ? 'light' : 'dark';
  saveData(); render();
}

function toast(msg) {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  root.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .2s'; }, 1800);
  setTimeout(() => { el.remove(); }, 2100);
}

function pushEvent(ev) {
  data.events.push({ id: uid(), timestamp: Date.now(), ...ev });
}

/* ===== Actions (single source of truth — every role uses these) ===== */
function actRequestProject(title, description) {
  const me = requireCurrentUser('Select a requester first'); if (!me) return;
  const p = { id: uid(), title, description, requesterId: me.id, status: 'requested', createdAt: Date.now() };
  data.projects.push(p);
  pushEvent({ type: 'project_requested', actorId: me.id, projectId: p.id });
  saveData(); render(); toast('Project requested');
}

function actApproveProject(projectId) {
  const p = projectById(projectId);
  const me = requireCurrentUser('Select an admin first');
  if (!p || !me) return;
  p.status = 'approved'; p.approvedAt = Date.now(); p.approvedBy = me.id;
  pushEvent({ type: 'project_approved', actorId: p.approvedBy, projectId: p.id });
  saveData(); render(); toast('Project approved');
}

function actRejectProject(projectId, reason) {
  const p = projectById(projectId);
  const me = requireCurrentUser('Select an admin first');
  if (!p || !me) return;
  p.status = 'rejected'; p.rejectedAt = Date.now(); p.rejectedBy = me.id; p.rejectReason = reason;
  pushEvent({ type: 'project_rejected', actorId: p.rejectedBy, projectId: p.id, message: reason });
  saveData(); render(); toast('Project rejected');
}

function actCreateTask(projectId, title, description, assigneeId) {
  const p = projectById(projectId);
  const me = requireCurrentUser('Select an admin first');
  const assignee = userById(assigneeId);
  if (!p || !me) return;
  if (!['approved', 'ongoing'].includes(projectStatus(p))) {
    toast('Tasks can only be added to active projects'); return;
  }
  if (!assignee || assignee.role !== 'user') {
    toast('Choose a valid assignee'); return;
  }
  const t = { id: uid(), projectId, title, description, assigneeId, assignedBy: me.id, status: 'assigned', createdAt: Date.now() };
  data.tasks.push(t);
  pushEvent({ type: 'task_created', actorId: me.id, taskId: t.id, projectId });
  saveData(); render(); toast('Task assigned');
}

function actSubmitTask(taskId, message) {
  const t = taskById(taskId);
  const me = requireCurrentUser('Select a user first');
  if (!t || !me) return;
  t.status = 'submitted';
  pushEvent({ type: 'task_submitted', actorId: me.id, taskId, projectId: t.projectId, message });
  saveData(); render(); toast('Submitted for review');
}

function actRequestReview(taskId, message) {
  const t = taskById(taskId);
  const me = requireCurrentUser('Select a requester first');
  if (!t || !me) return;
  t.status = 'in_review';
  pushEvent({ type: 'task_review_requested', actorId: me.id, taskId, projectId: t.projectId, message });
  saveData(); render(); toast('Review requested');
}

function actAcceptTask(taskId) {
  const t = taskById(taskId);
  const me = requireCurrentUser('Select a requester first');
  if (!t || !me) return;
  t.status = 'accepted';
  pushEvent({ type: 'task_accepted', actorId: me.id, taskId, projectId: t.projectId });
  saveData(); render(); toast('Task accepted');
}

function actAddUser(name, role) {
  const u = { id: uid(), name, role, createdAt: Date.now() };
  data.users.push(u);
  pushEvent({ type: 'user_added', actorId: getCurrentUser()?.id, message: `${name} (${role})` });
  saveData(); render(); toast('User added');
}

function actRemoveUser(userId) {
  const u = userById(userId); if (!u) return;
  if (u.role === 'admin' && data.users.filter(x => x.role === 'admin').length <= 1) {
    toast('At least one admin is required'); return;
  }
  if (data.tasks.some(t => t.assigneeId === userId && t.status !== 'accepted')) {
    toast('Cannot remove — user has open tasks'); return;
  }
  if (data.projects.some(p => p.requesterId === userId && !['completed', 'rejected'].includes(projectStatus(p)))) {
    toast('Cannot remove — user has active projects'); return;
  }
  data.users = data.users.filter(x => x.id !== userId);
  Object.keys(data.settings.currentUserByRole).forEach(role => {
    if (data.settings.currentUserByRole[role] === userId) {
      const next = data.users.find(x => x.role === role);
      data.settings.currentUserByRole[role] = next ? next.id : null;
    }
  });
  pushEvent({ type: 'user_removed', actorId: getCurrentUser()?.id, message: u.name });
  saveData(); render(); toast('User removed');
}

function actResetData() {
  if (!confirm('Reset all data? This will erase everything and reload sample data.')) return;
  localStorage.removeItem(STORAGE_KEY);
  data = loadData();
  viewState = { openDropdown: null, modal: null };
  render(); toast('Reset to sample data');
}

/* ============================================================
 * Rendering
 * ============================================================ */
function render() {
  applyTheme();
  document.getElementById('app').innerHTML = renderShell();
  document.getElementById('modal-root').innerHTML = renderModal();
}

function renderShell() {
  return `
    ${renderHeader()}
    <div class="workspace">
      ${renderSidebar()}
      <div class="main-scroll">
        <div class="main">${renderMain()}</div>
      </div>
    </div>
  `;
}

/* ===== Header ===== */
function renderHeader() {
  const role = data.settings.currentRole;
  const me = getCurrentUser();
  const roles = ['admin', 'user', 'requester'];
  const labels = { admin: 'Admin', user: 'User', requester: 'Requester' };
  const dropdownOpen = viewState.openDropdown === 'user';
  const isDark = data.settings.theme === 'dark';
  const nextTheme = isDark ? 'light' : 'dark';

  return `
    <header class="header">
      <div class="brand">
        <span class="brand-wordmark">Project Manager</span>
      </div>
      <div class="role-tabs">
        ${roles.map(r => `
          <button class="role-tab ${r === role ? 'active' : ''}" data-action="set-role" data-role="${r}">${labels[r]}</button>
        `).join('')}
      </div>
      <div class="header-actions">
        <button class="theme-toggle" data-action="toggle-theme" type="button" aria-label="Switch to ${nextTheme} mode" aria-pressed="${isDark}" title="Switch to ${nextTheme} mode">
          ${bpIcon(isDark ? 'sun' : 'moon', 15)}
        </button>
        <div class="user-pill">
          <button class="user-pill-btn" data-action="toggle-dropdown" data-dropdown="user">
            <span class="avatar">${escapeHTML(userInitials(me?.name))}</span>
            <span>${escapeHTML(me?.name || 'No user')}</span>
            ${bpIcon('chevronDown', 12, 'bp-icon caret')}
          </button>
          ${dropdownOpen ? renderUserDropdown() : ''}
        </div>
      </div>
    </header>
  `;
}

function renderUserDropdown() {
  const role = data.settings.currentRole;
  const meId = data.settings.currentUserByRole[role];
  const usersInRole = data.users.filter(u => u.role === role);
  return `
    <div class="dropdown" data-stop-close>
      <div class="dropdown-section">Acting as ${role}</div>
      ${usersInRole.length === 0 ? `<div class="dropdown-item" style="color:var(--text-muted)">No ${role}s</div>` : ''}
      ${usersInRole.map(u => `
        <button class="dropdown-item" data-action="set-user" data-user-id="${u.id}">
          <span class="avatar avatar-sm">${escapeHTML(userInitials(u.name))}</span>
          <span>${escapeHTML(u.name)}</span>
          ${u.id === meId ? bpIcon('tick', 14, 'bp-icon check') : ''}
        </button>
      `).join('')}
      <div class="divider"></div>
      <button class="dropdown-item" data-action="reset-data">
        ${bpIcon('refresh', 14)}
        <span>Reset sample data</span>
      </button>
    </div>
  `;
}

/* ===== Sidebar ===== */
function renderSidebar() {
  const role = data.settings.currentRole;
  if (role === 'admin') return renderAdminSidebar();
  if (role === 'requester') return renderRequesterSidebar();
  return renderUserSidebar();
}

function renderAdminSidebar() {
  const view = data.settings.adminView;
  const items = [
    ['requests', 'Pending Requests', data.projects.filter(p => p.status === 'requested').length, 'inbox'],
    ['projects', 'All Projects',     data.projects.length, 'folderOpen'],
    ['tasks',    'All Tasks',        data.tasks.length, 'clipboard'],
    ['users',    'Users',            data.users.length, 'team'],
    ['log',      'Activity Log',     data.events.length, 'history'],
  ];
  return sidebarTemplate('Admin', items, view, 'set-admin-view');
}

function renderRequesterSidebar() {
  const view = data.settings.reqView;
  const me = getCurrentUser();
  const myProjects = data.projects.filter(p => p.requesterId === me?.id);
  const items = [
    ['requested', 'Projects Requested', myProjects.filter(p => ['requested', 'rejected'].includes(projectStatus(p))).length, 'inbox'],
    ['approved',  'Projects Approved',  myProjects.filter(p => projectStatus(p) === 'approved').length, 'tickCircle'],
    ['ongoing',   'Ongoing Projects',   myProjects.filter(p => projectStatus(p) === 'ongoing').length, 'time'],
    ['completed', 'Completed',          myProjects.filter(p => projectStatus(p) === 'completed').length, 'tickCircle'],
  ];
  return sidebarTemplate('Requester', items, view, 'set-req-view');
}

function renderUserSidebar() {
  const view = data.settings.userView;
  const me = getCurrentUser();
  const myTasks = data.tasks.filter(t => t.assigneeId === me?.id);
  const items = [
    ['tasks',     'My Tasks',  myTasks.filter(t => t.status !== 'accepted').length, 'clipboard'],
    ['completed', 'Completed', myTasks.filter(t => t.status === 'accepted').length, 'tickCircle'],
  ];
  return sidebarTemplate('User', items, view, 'set-user-view');
}

function sidebarTemplate(label, items, activeId, action) {
  return `
    <aside class="sidebar">
      <div class="sidebar-label">${label}</div>
      ${items.map(([id, l, count, icon]) => `
        <button class="nav-item ${activeId === id ? 'active' : ''}" data-action="${action}" data-view="${id}">
          <span class="nav-label">
            ${icon ? bpIcon(icon, 14, 'bp-icon nav-icon') : ''}
            <span>${l}</span>
          </span>
          <span class="nav-count">${count}</span>
        </button>
      `).join('')}
    </aside>
  `;
}

/* ===== Main ===== */
function renderMain() {
  const role = data.settings.currentRole;
  if (role === 'admin') return renderAdminMain();
  if (role === 'requester') return renderRequesterMain();
  return renderUserMain();
}

/* ----- Requester ----- */
function renderRequesterMain() {
  const me = getCurrentUser();
  const view = data.settings.reqView;
  if (!me) return renderEmpty('No requester selected', 'Add a requester from Admin → Users.');

  const myProjects = data.projects.filter(p => p.requesterId === me.id);
  const filtered = myProjects.filter(p => {
    const s = projectStatus(p);
    if (view === 'requested') return s === 'requested' || s === 'rejected';
    return s === view;
  }).sort((a, b) => b.createdAt - a.createdAt);

  const titles = {
    requested: 'Projects Requested',
    approved:  'Projects Approved',
    ongoing:   'Ongoing Projects',
    completed: 'Completed Projects',
  };
  const subtitles = {
    requested: 'Awaiting admin approval.',
    approved:  'Approved — waiting for tasks to be assigned.',
    ongoing:   'In progress. Review submissions as they come in.',
    completed: 'All tasks accepted.',
  };

  const showNewBtn = true;

  return `
    <div class="page-header">
      <div>
        <div class="page-title">${titles[view]}</div>
        <div class="page-subtitle">${subtitles[view]}</div>
      </div>
      ${showNewBtn ? `
        <button class="btn btn-primary" data-action="open-modal" data-modal="new-project">
          ${bpIcon('plus', 14)}
          New project request
        </button>
      ` : ''}
    </div>
    ${filtered.length === 0
      ? renderEmpty(`No ${view} projects`, view === 'requested' ? 'Click "New project request" to start one.' : '')
      : `<div class="proj-list">
          ${filtered.map(p => (view === 'ongoing' || view === 'completed')
            ? renderProjectExpandable(p, 'requester')
            : renderProjectSummary(p)).join('')}
        </div>`
    }
  `;
}

function renderProjectSummary(p) {
  const status = projectStatus(p);
  const reqUser = userById(p.requesterId);
  return `
    <div class="proj-item">
      <div class="card-pad">
        <div class="card-row">
          <div style="min-width:0">
            <div class="proj-title">${escapeHTML(p.title)}</div>
            <div class="proj-meta">Requested by ${escapeHTML(reqUser?.name || '—')} · ${relTime(p.createdAt)}</div>
          </div>
          <span class="badge badge-${status}">${statusLabel(status)}</span>
        </div>
        ${p.description ? `<div style="margin-top:10px" class="text-sm muted">${escapeHTML(p.description)}</div>` : ''}
        ${status === 'rejected' && p.rejectReason ? `<div style="margin-top:8px" class="text-sm muted"><strong>Reason:</strong> ${escapeHTML(p.rejectReason)}</div>` : ''}
      </div>
    </div>
  `;
}

function renderProjectExpandable(p, perspective) {
  const isOpen = !!data.settings.expanded[p.id];
  const tasks = tasksByProject(p.id);
  const done = tasks.filter(t => t.status === 'accepted').length;
  const total = tasks.length;
  const pct = total === 0 ? 0 : Math.round((done / total) * 100);
  const status = projectStatus(p);
  const reqUser = userById(p.requesterId);

  return `
    <div class="proj-item ${isOpen ? 'expanded' : ''}">
      <button class="proj-head" data-action="toggle-expand" data-id="${p.id}">
        <div class="proj-head-left">
          ${bpIcon('chevronRight', 16, 'bp-icon chev')}
          <div class="proj-info">
            <div class="proj-title">${escapeHTML(p.title)}</div>
            <div class="proj-meta">Requested by ${escapeHTML(reqUser?.name || '—')} · ${total} task${total === 1 ? '' : 's'}</div>
          </div>
        </div>
        <div class="proj-head-right">
          ${total > 0 ? `<div class="proj-progress"><span>${done}/${total}</span><div class="progress-bar"><div class="progress-bar-fill" style="width:${pct}%"></div></div></div>` : ''}
          <span class="badge badge-${status}">${statusLabel(status)}</span>
        </div>
      </button>
      ${isOpen ? `
        <div class="proj-body">
          ${p.description ? `<div class="proj-desc">${escapeHTML(p.description)}</div>` : ''}
          ${perspective === 'admin' ? `
            <div class="card-row" style="margin-bottom:10px">
              <div class="text-sm muted">${total} task${total === 1 ? '' : 's'}</div>
              ${(status === 'approved' || status === 'ongoing') ? `
                <button class="btn btn-secondary btn-sm" data-action="open-modal" data-modal="new-task" data-id="${p.id}">
                  ${bpIcon('plus', 12)}
                  Add task
                </button>` : ''}
            </div>
          ` : ''}
          ${tasks.length === 0
            ? `<div class="empty"><div class="empty-title">No tasks yet</div><div class="empty-msg">${perspective === 'admin' ? 'Add a task to assign work.' : 'Admin will assign tasks soon.'}</div></div>`
            : `<div class="task-list">${tasks.map(t => renderTask(t, perspective)).join('')}</div>`
          }
        </div>
      ` : ''}
    </div>
  `;
}

function renderTask(t, perspective) {
  const isOpen = !!data.settings.expanded[t.id];
  const events = eventsByTask(t.id);
  const assignee = userById(t.assigneeId);

  return `
    <div class="task-row ${isOpen ? 'expanded' : ''}">
      <button class="task-head" data-action="toggle-expand" data-id="${t.id}">
        <div class="task-head-left">
          ${bpIcon('chevronRight', 16, 'bp-icon chev')}
          <div class="task-info">
            <div class="task-title">${escapeHTML(t.title)}</div>
            <div class="task-meta">Assigned to ${escapeHTML(assignee?.name || '—')} · ${relTime(t.createdAt)}</div>
          </div>
        </div>
        <div class="task-head-right">
          <span class="badge badge-${t.status}">${statusLabel(t.status)}</span>
        </div>
      </button>
      ${isOpen ? `
        <div class="task-body">
          ${t.description ? `<div class="text-sm muted" style="margin-bottom:12px">${escapeHTML(t.description)}</div>` : ''}
          ${renderTimeline(events)}
          ${renderTaskActions(t, perspective)}
        </div>
      ` : ''}
    </div>
  `;
}

function renderTimeline(events) {
  if (events.length === 0) return `<div class="text-sm subtle">No activity yet.</div>`;
  return `<div class="timeline">${events.map(renderEvent).join('')}</div>`;
}

function renderEvent(ev) {
  const map = {
    task_created:          { dot: '',        label: 'Assigned' },
    task_submitted:        { dot: 'info',    label: 'Submitted' },
    task_review_requested: { dot: 'warning', label: 'Review requested' },
    task_accepted:         { dot: 'success', label: 'Accepted' },
    project_requested:     { dot: '',        label: 'Project requested' },
    project_approved:      { dot: 'success', label: 'Project approved' },
    project_rejected:      { dot: 'danger',  label: 'Project rejected' },
    user_added:            { dot: '',        label: 'User added' },
    user_removed:          { dot: 'danger',  label: 'User removed' },
  };
  const m = map[ev.type] || { dot: '', label: ev.type };
  return `
    <div class="event">
      <div class="event-dot ${m.dot}"></div>
      <div class="event-content">
        <div class="event-head">
          <span>${m.label}</span>
          <span class="event-actor">by ${escapeHTML(userName(ev.actorId))}</span>
          <span class="event-time">${relTime(ev.timestamp)}</span>
        </div>
        ${ev.message ? `<div class="event-msg">${escapeHTML(ev.message)}</div>` : ''}
      </div>
    </div>
  `;
}

function renderTaskActions(t, perspective) {
  const me = getCurrentUser();
  if (!me) return '';

  if (perspective === 'requester') {
    if (t.status === 'submitted') {
      return `
        <div class="task-actions">
          <button class="btn btn-success btn-sm" data-action="accept-task" data-id="${t.id}">
            ${bpIcon('tick', 12)}
            Accept
          </button>
          <button class="btn btn-secondary btn-sm" data-action="open-modal" data-modal="review" data-id="${t.id}">Mark for review</button>
        </div>`;
    }
    if (t.status === 'in_review') {
      return `<div class="task-actions"><span class="text-sm subtle">Awaiting revised submission.</span></div>`;
    }
    return '';
  }

  if (perspective === 'user') {
    if (t.assigneeId !== me.id) {
      return `<div class="task-actions"><span class="text-sm subtle">Assigned to ${escapeHTML(userName(t.assigneeId))}.</span></div>`;
    }
    if (t.status === 'assigned' || t.status === 'in_review') {
      return `
        <div class="task-actions">
          <button class="btn btn-primary btn-sm" data-action="open-modal" data-modal="submit" data-id="${t.id}">
            ${t.status === 'in_review' ? 'Submit revision' : 'Submit as done'}
          </button>
        </div>`;
    }
    if (t.status === 'submitted') return `<div class="task-actions"><span class="text-sm subtle">Awaiting requester review.</span></div>`;
    if (t.status === 'accepted')  return `<div class="task-actions"><span class="text-sm subtle">Accepted. Nothing more to do.</span></div>`;
  }

  if (perspective === 'admin') {
    return `<div class="task-actions"><span class="text-sm subtle">Read-only admin view.</span></div>`;
  }
  return '';
}

/* ----- User main ----- */
function renderUserMain() {
  const me = getCurrentUser();
  const view = data.settings.userView;
  if (!me) return renderEmpty('No user selected', 'Add a user from Admin → Users.');

  const myTasks = data.tasks.filter(t => t.assigneeId === me.id);
  const filtered = (view === 'completed'
    ? myTasks.filter(t => t.status === 'accepted')
    : myTasks.filter(t => t.status !== 'accepted')
  ).sort((a, b) => a.createdAt - b.createdAt);

  const titles = { tasks: 'My Tasks', completed: 'Completed Tasks' };
  const subtitles = {
    tasks: 'Tasks assigned to you. Submit when done — every action is tracked.',
    completed: 'Tasks that have been accepted by the requester.',
  };

  return `
    <div class="page-header">
      <div>
        <div class="page-title">${titles[view]}</div>
        <div class="page-subtitle">${subtitles[view]}</div>
      </div>
    </div>
    ${filtered.length === 0
      ? renderEmpty(`No ${view === 'completed' ? 'completed' : 'open'} tasks`, view === 'completed' ? '' : 'You’re all caught up.')
      : `<div class="task-list">${filtered.map(renderUserTask).join('')}</div>`
    }
  `;
}

function renderUserTask(t) {
  const isOpen = !!data.settings.expanded[t.id];
  const events = eventsByTask(t.id);
  const project = projectById(t.projectId);
  const assigner = userById(t.assignedBy);

  return `
    <div class="task-row ${isOpen ? 'expanded' : ''}">
      <button class="task-head" data-action="toggle-expand" data-id="${t.id}">
        <div class="task-head-left">
          ${bpIcon('chevronRight', 16, 'bp-icon chev')}
          <div class="task-info">
            <div class="task-title">${escapeHTML(t.title)}</div>
            <div class="task-meta">${escapeHTML(project?.title || 'Unknown')} · assigned by ${escapeHTML(assigner?.name || '—')} · ${relTime(t.createdAt)}</div>
          </div>
        </div>
        <div class="task-head-right">
          <span class="badge badge-${t.status}">${statusLabel(t.status)}</span>
        </div>
      </button>
      ${isOpen ? `
        <div class="task-body">
          ${t.description ? `<div class="text-sm muted" style="margin-bottom:12px">${escapeHTML(t.description)}</div>` : ''}
          ${renderTimeline(events)}
          ${renderTaskActions(t, 'user')}
        </div>
      ` : ''}
    </div>
  `;
}

/* ----- Admin ----- */
function renderAdminMain() {
  const view = data.settings.adminView;
  if (view === 'requests') return renderAdminRequests();
  if (view === 'projects') return renderAdminProjects();
  if (view === 'tasks')    return renderAdminTasks();
  if (view === 'users')    return renderAdminUsers();
  if (view === 'log')      return renderAdminLog();
  return '';
}

function renderAdminRequests() {
  const requests = data.projects.filter(p => p.status === 'requested').sort((a, b) => b.createdAt - a.createdAt);
  return `
    <div class="page-header">
      <div>
        <div class="page-title">Pending Requests</div>
        <div class="page-subtitle">Approve to allow tasks to be assigned.</div>
      </div>
    </div>
    ${requests.length === 0
      ? renderEmpty('Nothing pending', 'No project requests are waiting.')
      : `<div class="proj-list">
          ${requests.map(p => `
            <div class="proj-item">
              <div class="card-pad">
                <div class="card-row">
                  <div style="min-width:0">
                    <div class="proj-title">${escapeHTML(p.title)}</div>
                    <div class="proj-meta">Requested by ${escapeHTML(userName(p.requesterId))} · ${relTime(p.createdAt)}</div>
                  </div>
                  <div class="row">
                    <button class="btn btn-danger btn-sm" data-action="open-modal" data-modal="reject" data-id="${p.id}">Reject</button>
                    <button class="btn btn-primary btn-sm" data-action="approve-project" data-id="${p.id}">Approve</button>
                  </div>
                </div>
                ${p.description ? `<div style="margin-top:10px" class="text-sm muted">${escapeHTML(p.description)}</div>` : ''}
              </div>
            </div>
          `).join('')}
        </div>`
    }
  `;
}

function renderAdminProjects() {
  const all = [...data.projects].sort((a, b) => b.createdAt - a.createdAt);
  const stats = {
    total: data.projects.length,
    pending: data.projects.filter(p => p.status === 'requested').length,
    ongoing: data.projects.filter(p => projectStatus(p) === 'ongoing').length,
    completed: data.projects.filter(p => projectStatus(p) === 'completed').length,
  };
  return `
    <div class="page-header">
      <div>
        <div class="page-title">All Projects</div>
        <div class="page-subtitle">Expand a project to manage its tasks.</div>
      </div>
    </div>
    <div class="stats">
      <div class="stat"><div class="stat-label">Total</div><div class="stat-value">${stats.total}</div></div>
      <div class="stat"><div class="stat-label">Pending</div><div class="stat-value">${stats.pending}</div></div>
      <div class="stat"><div class="stat-label">Ongoing</div><div class="stat-value">${stats.ongoing}</div></div>
      <div class="stat"><div class="stat-label">Completed</div><div class="stat-value">${stats.completed}</div></div>
    </div>
    ${all.length === 0
      ? renderEmpty('No projects yet')
      : `<div class="proj-list">${all.map(p => renderProjectExpandable(p, 'admin')).join('')}</div>`
    }
  `;
}

function renderAdminTasks() {
  const all = [...data.tasks].sort((a, b) => b.createdAt - a.createdAt);
  return `
    <div class="page-header">
      <div>
        <div class="page-title">All Tasks</div>
        <div class="page-subtitle">Tasks across every project.</div>
      </div>
    </div>
    ${all.length === 0
      ? renderEmpty('No tasks yet', 'Tasks appear here as soon as they are assigned.')
      : `<div class="table-wrap">
          <table class="table">
            <thead><tr><th>Task</th><th>Project</th><th>Assignee</th><th>Status</th><th>Created</th></tr></thead>
            <tbody>
              ${all.map(t => `
                <tr>
                  <td>${escapeHTML(t.title)}</td>
                  <td class="muted">${escapeHTML(projectById(t.projectId)?.title || '—')}</td>
                  <td><div class="row"><span class="avatar avatar-sm">${escapeHTML(userInitials(userName(t.assigneeId)))}</span>${escapeHTML(userName(t.assigneeId))}</div></td>
                  <td><span class="badge badge-${t.status}">${statusLabel(t.status)}</span></td>
                  <td class="muted">${relTime(t.createdAt)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>`
    }
  `;
}

function renderAdminUsers() {
  const users = [...data.users].sort((a, b) => a.name.localeCompare(b.name));
  return `
    <div class="page-header">
      <div>
        <div class="page-title">Users</div>
        <div class="page-subtitle">Manage requesters, team members, and admins.</div>
      </div>
      <button class="btn btn-primary" data-action="open-modal" data-modal="new-user">
        ${bpIcon('plus', 14)}
        Add user
      </button>
    </div>
    <div class="table-wrap">
      <table class="table">
        <thead><tr><th>Name</th><th>Role</th><th>Created</th><th class="col-actions"></th></tr></thead>
        <tbody>
          ${users.map(u => `
            <tr>
              <td><div class="row"><span class="avatar avatar-sm">${escapeHTML(userInitials(u.name))}</span>${escapeHTML(u.name)}</div></td>
              <td><span class="badge badge-${u.role}">${u.role}</span></td>
              <td class="muted">${relTime(u.createdAt)}</td>
              <td class="col-actions"><button class="btn btn-danger btn-sm" data-action="remove-user" data-id="${u.id}">Remove</button></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function renderAdminLog() {
  const all = [...data.events].sort((a, b) => b.timestamp - a.timestamp);
  return `
    <div class="page-header">
      <div>
        <div class="page-title">Activity Log</div>
        <div class="page-subtitle">Everything that has happened, newest first.</div>
      </div>
    </div>
    ${all.length === 0
      ? renderEmpty('No activity yet')
      : `<div class="log-list">${all.map(renderLogItem).join('')}</div>`
    }
  `;
}

function renderLogItem(ev) {
  const actor = userById(ev.actorId);
  const proj = ev.projectId ? projectById(ev.projectId) : null;
  const task = ev.taskId ? taskById(ev.taskId) : null;
  const map = {
    project_requested:     ['requested project', proj?.title],
    project_approved:      ['approved project',  proj?.title],
    project_rejected:      ['rejected project',  proj?.title],
    task_created:          ['created task',      task?.title],
    task_submitted:        ['submitted task',    task?.title],
    task_review_requested: ['requested review on', task?.title],
    task_accepted:         ['accepted task',     task?.title],
    user_added:            ['added user',        ev.message],
    user_removed:          ['removed user',      ev.message],
  };
  const [verb, target] = map[ev.type] || [ev.type, ''];
  const showQuote = ev.message && ['task_submitted', 'task_review_requested', 'project_rejected'].includes(ev.type);
  return `
    <div class="log-item">
      <div class="log-icon"><span class="avatar avatar-sm">${escapeHTML(userInitials(actor?.name))}</span></div>
      <div class="log-text">
        <div><strong>${escapeHTML(actor?.name || '—')}</strong> ${verb} <strong>${escapeHTML(target || '')}</strong>${proj && task ? ` <span class="muted">in ${escapeHTML(proj.title)}</span>` : ''}</div>
        ${showQuote ? `<div class="log-msg-quote">${escapeHTML(ev.message)}</div>` : ''}
      </div>
      <div class="log-time">${relTime(ev.timestamp)}</div>
    </div>
  `;
}

/* ===== Misc ===== */
function renderEmpty(title, msg) {
  return `<div class="empty"><div class="empty-title">${escapeHTML(title)}</div>${msg ? `<div class="empty-msg">${escapeHTML(msg)}</div>` : ''}</div>`;
}

function statusLabel(s) {
  return ({
    assigned: 'Assigned', submitted: 'Submitted', in_review: 'In review', accepted: 'Accepted',
    requested: 'Pending', approved: 'Approved', ongoing: 'Ongoing', completed: 'Completed', rejected: 'Rejected',
  })[s] || s;
}

/* ============================================================
 * Modals
 * ============================================================ */
function renderModal() {
  if (!viewState.modal) return '';
  const m = viewState.modal;
  if (m.type === 'new-project') return modalNewProject();
  if (m.type === 'reject')      return modalReject(m.id);
  if (m.type === 'submit')      return modalSubmit(m.id);
  if (m.type === 'review')      return modalReview(m.id);
  if (m.type === 'new-task')    return modalNewTask(m.id);
  if (m.type === 'new-user')    return modalNewUser();
  return '';
}

function modalShell(title, subtitle, body) {
  return `
    <div class="modal-overlay" data-action="close-modal">
      <div class="modal" data-stop-close>
        <div class="modal-head">
          <div>
            <div class="modal-title">${escapeHTML(title)}</div>
            ${subtitle ? `<div class="modal-subtitle">${escapeHTML(subtitle)}</div>` : ''}
          </div>
          <button class="btn-icon modal-close" data-action="close-modal" type="button" aria-label="Close modal">
            ${bpIcon('cross', 14)}
          </button>
        </div>
        ${body}
      </div>
    </div>
  `;
}

function modalNewProject() {
  return modalShell('New project request', 'Describe what you need built.', `
    <form data-form="new-project">
      <div class="modal-body">
        <div class="field">
          <label>Title</label>
          <input name="title" required maxlength="120" placeholder="e.g. Customer portal redesign" autofocus />
        </div>
        <div class="field">
          <label>Description</label>
          <textarea name="description" placeholder="Goals, constraints, deadlines..."></textarea>
        </div>
      </div>
      <div class="modal-foot">
        <button type="button" class="btn btn-secondary" data-action="close-modal">Cancel</button>
        <button type="submit" class="btn btn-primary">Submit request</button>
      </div>
    </form>
  `);
}

function modalReject(id) {
  const p = projectById(id);
  return modalShell('Reject project', p?.title || '', `
    <form data-form="reject" data-id="${id}">
      <div class="modal-body">
        <div class="field">
          <label>Reason (optional)</label>
          <textarea name="reason" placeholder="Why is this being rejected?" autofocus></textarea>
        </div>
      </div>
      <div class="modal-foot">
        <button type="button" class="btn btn-secondary" data-action="close-modal">Cancel</button>
        <button type="submit" class="btn btn-danger">Reject</button>
      </div>
    </form>
  `);
}

function modalSubmit(id) {
  const t = taskById(id);
  return modalShell(t?.status === 'in_review' ? 'Submit revision' : 'Submit task', t?.title || '', `
    <form data-form="submit" data-id="${id}">
      <div class="modal-body">
        <div class="field">
          <label>Notes</label>
          <textarea name="message" required placeholder="Summary of what you delivered, links, etc." autofocus></textarea>
        </div>
      </div>
      <div class="modal-foot">
        <button type="button" class="btn btn-secondary" data-action="close-modal">Cancel</button>
        <button type="submit" class="btn btn-primary">Submit</button>
      </div>
    </form>
  `);
}

function modalReview(id) {
  const t = taskById(id);
  return modalShell('Request changes', t?.title || '', `
    <form data-form="review" data-id="${id}">
      <div class="modal-body">
        <div class="field">
          <label>What needs revising?</label>
          <textarea name="message" required placeholder="Be specific so the assignee can act on it." autofocus></textarea>
        </div>
      </div>
      <div class="modal-foot">
        <button type="button" class="btn btn-secondary" data-action="close-modal">Cancel</button>
        <button type="submit" class="btn btn-primary">Send review</button>
      </div>
    </form>
  `);
}

function modalNewTask(projectId) {
  const p = projectById(projectId);
  const userOptions = data.users
    .filter(u => u.role === 'user')
    .map(u => `<option value="${u.id}">${escapeHTML(u.name)}</option>`).join('');
  return modalShell('Add task', p?.title || '', `
    <form data-form="new-task" data-id="${projectId}">
      <div class="modal-body">
        <div class="field">
          <label>Title</label>
          <input name="title" required maxlength="120" placeholder="e.g. Build settings page" autofocus />
        </div>
        <div class="field">
          <label>Description</label>
          <textarea name="description" placeholder="What needs to be done?"></textarea>
        </div>
        <div class="field">
          <label>Assign to</label>
          <select name="assigneeId" required>
            ${userOptions || '<option value="" disabled>No users available</option>'}
          </select>
        </div>
      </div>
      <div class="modal-foot">
        <button type="button" class="btn btn-secondary" data-action="close-modal">Cancel</button>
        <button type="submit" class="btn btn-primary">Create task</button>
      </div>
    </form>
  `);
}

function modalNewUser() {
  return modalShell('Add user', 'Add a new team member or requester.', `
    <form data-form="new-user">
      <div class="modal-body">
        <div class="field">
          <label>Name</label>
          <input name="name" required maxlength="60" placeholder="Full name" autofocus />
        </div>
        <div class="field">
          <label>Role</label>
          <select name="role" required>
            <option value="user">User — executes tasks</option>
            <option value="requester">Requester — asks for projects</option>
            <option value="admin">Admin — full access</option>
          </select>
        </div>
      </div>
      <div class="modal-foot">
        <button type="button" class="btn btn-secondary" data-action="close-modal">Cancel</button>
        <button type="submit" class="btn btn-primary">Add user</button>
      </div>
    </form>
  `);
}

/* ============================================================
 * Event delegation
 * ============================================================ */
document.addEventListener('click', e => {
  // Close dropdown on outside click (but not when clicking the toggle or inside the dropdown)
  if (viewState.openDropdown
      && !e.target.closest('[data-stop-close]')
      && !e.target.closest('[data-action="toggle-dropdown"]')) {
    viewState.openDropdown = null;
    // Don't render yet — let the action handler render if there is one
  }

  const t = e.target.closest('[data-action]');
  if (!t) {
    // No action — render only if we changed something (dropdown close)
    if (viewState.openDropdown === null && document.querySelector('.dropdown')) render();
    return;
  }
  const action = t.dataset.action;

  switch (action) {
    case 'set-role':
      setRole(t.dataset.role); break;

    case 'toggle-dropdown':
      viewState.openDropdown = viewState.openDropdown === t.dataset.dropdown ? null : t.dataset.dropdown;
      render(); break;

    case 'set-user':
      viewState.openDropdown = null;
      setActiveUser(t.dataset.userId); break;

    case 'toggle-theme':
      viewState.openDropdown = null;
      toggleTheme(); break;

    case 'reset-data':
      viewState.openDropdown = null;
      actResetData(); break;

    case 'set-admin-view':
      data.settings.adminView = t.dataset.view; saveData(); render(); break;

    case 'set-req-view':
      data.settings.reqView = t.dataset.view; saveData(); render(); break;

    case 'set-user-view':
      data.settings.userView = t.dataset.view; saveData(); render(); break;

    case 'toggle-expand':
      data.settings.expanded[t.dataset.id] = !data.settings.expanded[t.dataset.id];
      saveData(); render(); break;

    case 'open-modal':
      viewState.modal = { type: t.dataset.modal, id: t.dataset.id };
      render(); break;

    case 'close-modal': {
      // Close only if we clicked the overlay backdrop directly, or a button explicitly marked as close.
      const onCloseBtn = !!e.target.closest('button[data-action="close-modal"]');
      const onOverlay = e.target.classList && e.target.classList.contains('modal-overlay');
      if (onCloseBtn || onOverlay) {
        viewState.modal = null;
        render();
      }
      break;
    }

    case 'approve-project':
      actApproveProject(t.dataset.id); break;

    case 'accept-task':
      actAcceptTask(t.dataset.id); break;

    case 'remove-user':
      if (confirm('Remove this user?')) actRemoveUser(t.dataset.id);
      break;
  }
});

document.addEventListener('submit', e => {
  const form = e.target.closest('[data-form]');
  if (!form) return;
  e.preventDefault();
  const fd = new FormData(form);
  const get = name => (fd.get(name) || '').toString().trim();
  const formType = form.dataset.form;
  const id = form.dataset.id;

  switch (formType) {
    case 'new-project': {
      const title = get('title'); if (!title) return;
      actRequestProject(title, get('description'));
      viewState.modal = null; render(); break;
    }
    case 'reject':
      actRejectProject(id, get('reason'));
      viewState.modal = null; render(); break;
    case 'submit': {
      const msg = get('message'); if (!msg) return;
      actSubmitTask(id, msg);
      viewState.modal = null; render(); break;
    }
    case 'review': {
      const msg = get('message'); if (!msg) return;
      actRequestReview(id, msg);
      viewState.modal = null; render(); break;
    }
    case 'new-task': {
      const title = get('title'); const assigneeId = get('assigneeId');
      if (!title || !assigneeId) return;
      actCreateTask(id, title, get('description'), assigneeId);
      viewState.modal = null; render(); break;
    }
    case 'new-user': {
      const name = get('name'); const role = get('role');
      if (!name || !role) return;
      actAddUser(name, role);
      viewState.modal = null; render(); break;
    }
  }
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (viewState.modal)        { viewState.modal = null; render(); }
    else if (viewState.openDropdown) { viewState.openDropdown = null; render(); }
  }
});

/* ===== Init ===== */
render();
