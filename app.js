// Simple client-side auth and app simulation for Robo-Task
(() => {
  const qs = (sel, el = document) => el.querySelector(sel);
  const qsa = (sel, el = document) => [...el.querySelectorAll(sel)];
  const authEl = qs('#auth');
  const appEl = qs('#app');
  const roleBadge = qs('#role-badge');
  const userNameEl = qs('#user-name');
  const logoutBtn = qs('#logout');
  const navLinks = qs('.nav-links');
  const menuToggle = qs('#menu-toggle');

  const loginForm = qs('#login-form');
  const signupForm = qs('#signup-form');
  const tabs = qsa('.auth-tabs .tab');

  const batteryCanvas = qs('#battery-gauge');
  const batteryText = qs('#battery-text');
  const drainBtn = qs('#drain-battery');
  const chargeBtn = qs('#charge-battery');
  const lowBatteryAudio = qs('#low-battery-audio');

  const robotStateEl = qs('#robot-state');
  const robotLocationEl = qs('#robot-location');
  const servingUserEl = qs('#serving-user');
  const usersOnlineEl = qs('#users-online');
  const adminsOnlineEl = qs('#admins-online');

  const enqueueForm = qs('#enqueue-form');
  const taskInput = qs('#task-input');
  const queueList = qs('#queue-list');
  const startNextBtn = qs('#start-next');
  const clearQueueBtn = qs('#clear-queue');

  const mapCanvas = qs('#map-canvas');
  const fromRoomSel = qs('#from-room');
  const toRoomSel = qs('#to-room');
  const packageInput = qs('#package-name');
  const taskForm = qs('#task-form');
  const obstacleBtn = qs('#simulate-obstacle');
  const completeBtn = qs('#complete-delivery');
  const taskAlert = qs('#task-alert');
  const obstacleAudio = qs('#obstacle-audio');

  const ROUTES = ['home', 'features', 'about', 'tasks'];

  // Local storage helpers
  const LS = {
    getUsers() { return JSON.parse(localStorage.getItem('rt_users') || '[]'); },
    setUsers(users) { localStorage.setItem('rt_users', JSON.stringify(users)); },
    getSession() { return JSON.parse(localStorage.getItem('rt_session') || 'null'); },
    setSession(session) { localStorage.setItem('rt_session', JSON.stringify(session)); },
    clearSession() { localStorage.removeItem('rt_session'); },
    getQueue() { return JSON.parse(localStorage.getItem('rt_queue') || '[]'); },
    setQueue(q) { localStorage.setItem('rt_queue', JSON.stringify(q)); },
    getRobot() { return JSON.parse(localStorage.getItem('rt_robot') || 'null'); },
    setRobot(r) { localStorage.setItem('rt_robot', JSON.stringify(r)); },
  };

  // Seed defaults for demo
  function seed() {
    if (!LS.getUsers().length) {
      LS.setUsers([
        { id: '1', name: 'Admin', email: 'admin@robo', password: 'admin123', role: 'admin' },
        { id: '2', name: 'Alex', email: 'alex@robo', password: 'user123', role: 'user' },
      ]);
    }
    if (!LS.getRobot()) {
      LS.setRobot({ battery: 100, state: 'Idle', location: 'Lobby', servingUser: null, usersOnline: [], adminsOnline: [] });
    }
  }

  // Tabs logic
  tabs.forEach(btn => btn.addEventListener('click', () => {
    tabs.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const tab = btn.getAttribute('data-tab');
    loginForm.classList.toggle('hidden', tab !== 'login');
    signupForm.classList.toggle('hidden', tab !== 'signup');
  }));

  // Mobile menu
  menuToggle?.addEventListener('click', () => {
    const open = navLinks.classList.toggle('open');
    menuToggle.setAttribute('aria-expanded', String(open));
  });

  // Routing
  function showRoute(id) {
    ROUTES.forEach(r => qs(`#${r}`).classList.add('hidden'));
    qs(`#${id}`).classList.remove('hidden');
    if (navLinks.classList.contains('open')) navLinks.classList.remove('open');
  }
  qsa('[data-route]').forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    const id = a.getAttribute('href').replace('#','');
    showRoute(id);
  }));

  // Auth
  function login(email, password, wantAdmin) {
    const users = LS.getUsers();
    const user = users.find(u => u.email === email && u.password === password && (!wantAdmin || u.role === 'admin'));
    if (!user) throw new Error('Invalid credentials');
    LS.setSession({ userId: user.id });
    const robot = LS.getRobot();
    if (user.role === 'admin' && !robot.adminsOnline.includes(user.id)) robot.adminsOnline.push(user.id);
    if (user.role === 'user' && !robot.usersOnline.includes(user.id)) robot.usersOnline.push(user.id);
    LS.setRobot(robot);
    return user;
  }
  function signup(name, email, password, role) {
    const users = LS.getUsers();
    if (users.some(u => u.email === email)) throw new Error('Email already registered');
    const id = String(Date.now());
    const user = { id, name, email, password, role };
    users.push(user);
    LS.setUsers(users);
    return user;
  }
  function currentUser() {
    const session = LS.getSession();
    if (!session) return null;
    return LS.getUsers().find(u => u.id === session.userId) || null;
  }
  function logout() {
    const user = currentUser();
    if (user) {
      const robot = LS.getRobot();
      robot.usersOnline = robot.usersOnline.filter(id => id !== user.id);
      robot.adminsOnline = robot.adminsOnline.filter(id => id !== user.id);
      LS.setRobot(robot);
    }
    LS.clearSession();
    renderAuth();
  }

  loginForm?.addEventListener('submit', e => {
    e.preventDefault();
    const data = new FormData(loginForm);
    try {
      const user = login(String(data.get('email')).trim(), String(data.get('password')), Boolean(data.get('isAdmin')));
      renderApp(user);
    } catch (err) {
      alert(err.message);
    }
  });
  signupForm?.addEventListener('submit', e => {
    e.preventDefault();
    const data = new FormData(signupForm);
    try {
      const user = signup(String(data.get('name')).trim(), String(data.get('email')).trim(), String(data.get('password')), String(data.get('role')));
      alert('Signup successful. You can now login.');
      tabs.find(t => t.dataset.tab === 'login').click();
    } catch (err) {
      alert(err.message);
    }
  });
  logoutBtn?.addEventListener('click', logout);

  function renderAuth() {
    appEl.classList.add('hidden');
    authEl.classList.remove('hidden');
  }
  function renderApp(user = currentUser()) {
    if (!user) return renderAuth();
    authEl.classList.add('hidden');
    appEl.classList.remove('hidden');
    roleBadge.textContent = user.role.toUpperCase();
    userNameEl.textContent = user.name;
    showRoute('home');
    updateRobotPanels();
    drawBattery();
    populateRooms();
    renderQueue();
  }

  // Battery gauge
  function drawBattery() {
    if (!batteryCanvas) return;
    const robot = LS.getRobot();
    const ctx = batteryCanvas.getContext('2d');
    const w = batteryCanvas.width, h = batteryCanvas.height;
    ctx.clearRect(0,0,w,h);
    const pct = Math.max(0, Math.min(100, robot.battery));
    batteryText.textContent = pct + '%';
    // Background bar
    const barW = w - 60, barH = 36, x = 30, y = h/2 - barH/2;
    ctx.fillStyle = '#1a2248';
    roundRect(ctx, x, y, barW, barH, 12, true, false);
    // Fill
    const fillW = (barW - 4) * (pct / 100);
    ctx.fillStyle = pct < 20 ? '#ff6b6b' : pct < 40 ? '#ffcc66' : '#6aa1ff';
    roundRect(ctx, x+2, y+2, Math.max(0, fillW), barH-4, 10, true, false);
    // Cap
    ctx.fillStyle = '#1a2248';
    roundRect(ctx, x + barW + 6, y + 8, 10, barH - 16, 4, true, false);
  }
  function roundRect(ctx, x, y, w, h, r, fill, stroke) {
    if (w < 0 || h < 0) return;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    if (fill) ctx.fill();
    if (stroke) ctx.stroke();
  }
  function setBattery(pct) {
    const robot = LS.getRobot();
    robot.battery = Math.max(0, Math.min(100, pct));
    LS.setRobot(robot);
    drawBattery();
    if (robot.battery < 20) {
      try { lowBatteryAudio.play().catch(()=>{}); } catch {}
      alert('Battery low: < 20%');
    }
  }
  drainBtn?.addEventListener('click', () => setBattery(LS.getRobot().battery - 15));
  chargeBtn?.addEventListener('click', () => setBattery(100));

  // Robot panels
  function updateRobotPanels() {
    const robot = LS.getRobot();
    const user = currentUser();
    robotStateEl.textContent = robot.state;
    robotLocationEl.textContent = robot.location;
    servingUserEl.textContent = robot.servingUser ? (LS.getUsers().find(u => u.id === robot.servingUser)?.name || robot.servingUser) : 'None';
    usersOnlineEl.textContent = robot.usersOnline.length;
    adminsOnlineEl.textContent = robot.adminsOnline.length;
    // Role specific details could be toggled here if needed
  }

  // Queue
  function renderQueue() {
    const queue = LS.getQueue();
    queueList.innerHTML = '';
    queue.forEach((item, idx) => {
      const li = document.createElement('li');
      li.textContent = `${idx+1}. ${item.userName}: ${item.text}`;
      queueList.appendChild(li);
    });
  }
  enqueueForm?.addEventListener('submit', e => {
    e.preventDefault();
    const text = taskInput.value.trim();
    if (!text) return;
    const user = currentUser();
    const queue = LS.getQueue();
    queue.push({ id: String(Date.now()), userId: user.id, userName: user.name, text });
    LS.setQueue(queue);
    taskInput.value = '';
    renderQueue();
  });
  clearQueueBtn?.addEventListener('click', () => { LS.setQueue([]); renderQueue(); });
  startNextBtn?.addEventListener('click', () => {
    const queue = LS.getQueue();
    const robot = LS.getRobot();
    if (!queue.length) return alert('Queue is empty');
    const next = queue.shift();
    robot.state = 'Executing';
    robot.servingUser = next.userId;
    LS.setQueue(queue);
    LS.setRobot(robot);
    updateRobotPanels();
    renderQueue();
    // Simulate completion
    setTimeout(() => {
      const r = LS.getRobot();
      r.state = 'Idle';
      r.servingUser = null;
      LS.setRobot(r);
      updateRobotPanels();
    }, 3000);
  });

  // Map & tasks
  const ROOMS = ['Lobby','Lab 1','Lab 2','Lab 3','Admin','Storage'];
  function populateRooms() {
    [fromRoomSel, toRoomSel].forEach(sel => {
      sel.innerHTML = '';
      ROOMS.forEach(room => {
        const opt = document.createElement('option');
        opt.value = room; opt.textContent = room; sel.appendChild(opt);
      });
    });
  }
  function drawMap(path = []) {
    if (!mapCanvas) return;
    const ctx = mapCanvas.getContext('2d');
    const w = mapCanvas.width, h = mapCanvas.height;
    ctx.clearRect(0,0,w,h);
    // grid
    ctx.strokeStyle = '#1f2957';
    ctx.lineWidth = 1;
    for (let x=40; x<w; x+=40) { ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,h); ctx.stroke(); }
    for (let y=40; y<h; y+=40) { ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(w,y); ctx.stroke(); }
    // rooms nodes
    const nodes = {
      'Lobby': { x: 80, y: 360 },
      'Lab 1': { x: 240, y: 120 },
      'Lab 2': { x: 400, y: 120 },
      'Lab 3': { x: 560, y: 120 },
      'Admin': { x: 640, y: 360 },
      'Storage': { x: 400, y: 360 },
    };
    // draw nodes
    Object.entries(nodes).forEach(([name, p]) => {
      ctx.fillStyle = '#263165';
      ctx.beginPath(); ctx.arc(p.x, p.y, 10, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = '#9aa4bf';
      ctx.fillText(name, p.x - 20, p.y - 14);
    });
    // obstacles
    ctx.fillStyle = '#ff6b6b';
    ctx.fillRect(300, 250, 60, 20);
    ctx.fillRect(500, 200, 20, 80);

    // path
    if (path.length >= 2) {
      ctx.strokeStyle = '#6aa1ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(path[0].x, path[0].y);
      for (let i = 1; i < path.length; i++) ctx.lineTo(path[i].x, path[i].y);
      ctx.stroke();
    }
  }
  function planPath(from, to) {
    const nodes = {
      'Lobby': { x: 80, y: 360 },
      'Lab 1': { x: 240, y: 120 },
      'Lab 2': { x: 400, y: 120 },
      'Lab 3': { x: 560, y: 120 },
      'Admin': { x: 640, y: 360 },
      'Storage': { x: 400, y: 360 },
    };
    const a = nodes[from], b = nodes[to];
    if (!a || !b) return [];
    // simple L path
    return [a, { x: a.x, y: b.y }, b];
  }
  function setTaskAlert(msg, type = 'info') {
    taskAlert.textContent = msg;
    taskAlert.className = 'alert ' + (type === 'danger' ? 'danger' : type === 'success' ? 'success' : '');
  }
  let currentPath = [];
  let robotPos = null;
  let moveTimer = null;
  taskForm?.addEventListener('submit', e => {
    e.preventDefault();
    const from = fromRoomSel.value, to = toRoomSel.value, pkg = packageInput.value.trim();
    if (from === to) return setTaskAlert('Choose different rooms', 'danger');
    currentPath = planPath(from, to);
    robotPos = { ...currentPath[0] };
    drawMap(currentPath);
    moveRobotAlongPath();
    setTaskAlert(`Delivering "${pkg}" from ${from} → ${to}`);
  });
  function moveRobotAlongPath() {
    const ctx = mapCanvas.getContext('2d');
    let idx = 0;
    clearInterval(moveTimer);
    moveTimer = setInterval(() => {
      if (!currentPath.length) return clearInterval(moveTimer);
      const target = currentPath[idx];
      if (!target) { clearInterval(moveTimer); return; }
      // step towards target
      const dx = target.x - robotPos.x; const dy = target.y - robotPos.y;
      const dist = Math.hypot(dx, dy);
      const step = 4;
      if (dist <= step) {
        robotPos = { ...target };
        idx++;
        if (idx >= currentPath.length) { drawRobot(ctx); clearInterval(moveTimer); return; }
      } else {
        robotPos.x += (dx / dist) * step;
        robotPos.y += (dy / dist) * step;
      }
      drawMap(currentPath);
      drawRobot(ctx);
    }, 30);
  }
  function drawRobot(ctx) {
    if (!robotPos) return;
    ctx.fillStyle = '#27c28a';
    ctx.beginPath(); ctx.arc(robotPos.x, robotPos.y, 8, 0, Math.PI*2); ctx.fill();
  }
  obstacleBtn?.addEventListener('click', () => {
    try { obstacleAudio.play().catch(()=>{}); } catch {}
    setTaskAlert('Obstacle detected! Rerouting required.', 'danger');
    alert('Obstacle alert sent to admin and current user.');
  });
  completeBtn?.addEventListener('click', () => {
    setTaskAlert('Delivery successful!', 'success');
    alert('Delivery successful');
  });

  // Init
  function init() {
    seed();
    const user = currentUser();
    if (user) renderApp(user); else renderAuth();
    drawMap();
    window.addEventListener('resize', drawBattery);
  }
  init();
})();


