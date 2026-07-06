const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const WebSocket = require('ws');

const FRONTEND = 'http://localhost:3001';
const BACKEND = 'http://192.168.1.60:8000/api/accounts';
const OUTPUT = 'D:/SNIT Projects/VegetableWaste/VeggieLoop_Project_Screenshots';
const PROFILE = 'D:/SNIT Projects/VegetableWaste/.screenshot-chrome-profile';
const DEBUG_PORT = 9333;

const roles = [
  {
    folder: '04-admin',
    email: 'admin@gmail.com',
    password: 'admin123',
    pages: ['Overview', 'Worker approvals', 'Worker leaves', 'All users', 'Quantity disputes', 'Support tickets', 'Fertilizer managers', 'Vegetable pricing', 'Pickup assignments', 'Orders & delivery', 'Provider wages', 'Reports'],
  },
  {
    folder: '05-provider',
    email: 'amritha@gmail.com',
    password: 'amritha123',
    pages: ['Overview', 'Add waste request', 'My waste requests', 'Earnings & wages', 'Quantity reviews', 'Support tickets', 'My profile'],
  },
  {
    folder: '06-driver',
    email: 'aiswarya@gmail.com',
    password: 'aiswarya123',
    pages: ['Driver overview', 'Assigned pickups', 'Fertilizer deliveries', 'My leaves', 'My profile'],
  },
  {
    folder: '07-helper',
    email: 'aksar@gmail.com',
    password: 'aksar123',
    pages: ['Helper overview', 'Verify waste quantity', 'Verification history', 'My leaves', 'My profile'],
  },
  {
    folder: '08-fertilizer-manager',
    email: 'neethu@gmail.com',
    password: 'neethu123',
    pages: ['Facility overview', 'Received waste', 'Production batches', 'Fertilizer inventory', 'Buyer orders', 'Support tickets', 'My profile'],
  },
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const safeName = (value) => value.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

async function waitForJson(url, attempts = 40) {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const response = await fetch(url);
      if (response.ok) return response.json();
    } catch {}
    await sleep(500);
  }
  throw new Error(`Could not connect to ${url}`);
}

async function login(email, password) {
  const response = await fetch(`${BACKEND}/login/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!response.ok) throw new Error(`Login failed for ${email}: ${response.status} ${await response.text()}`);
  return response.json();
}

async function run() {
  fs.mkdirSync(OUTPUT, { recursive: true });
  fs.mkdirSync(PROFILE, { recursive: true });

  const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [
    '--headless=new',
    '--disable-gpu',
    '--disable-software-rasterizer',
    '--disable-dev-shm-usage',
    '--no-sandbox',
    '--hide-scrollbars',
    `--remote-debugging-port=${DEBUG_PORT}`,
    `--user-data-dir=${PROFILE}`,
    '--window-size=1440,1000',
    FRONTEND,
  ], { stdio: 'ignore' });

  try {
    const targets = await waitForJson(`http://127.0.0.1:${DEBUG_PORT}/json/list`);
    const target = targets.find((item) => item.type === 'page');
    if (!target) throw new Error('Chrome page target was not created.');

    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      ws.once('open', resolve);
      ws.once('error', reject);
    });

    let commandId = 0;
    const pending = new Map();
    ws.on('message', (raw) => {
      const message = JSON.parse(raw.toString());
      if (!message.id || !pending.has(message.id)) return;
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
    });

    const send = (method, params = {}) => new Promise((resolve, reject) => {
      commandId += 1;
      pending.set(commandId, { resolve, reject });
      ws.send(JSON.stringify({ id: commandId, method, params }));
    });

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });

    const evaluate = (expression) => send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    const navigate = async (url, delay = 3500) => {
      await send('Page.navigate', { url });
      await sleep(delay);
    };
    const capture = async (filePath, fullPage = false) => {
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      let params = { format: 'png', fromSurface: true, captureBeyondViewport: fullPage };
      if (fullPage) {
        const metrics = await send('Page.getLayoutMetrics');
        const size = metrics.cssContentSize || metrics.contentSize;
        params.clip = { x: 0, y: 0, width: Math.min(Math.ceil(size.width), 1440), height: Math.min(Math.ceil(size.height), 6000), scale: 1 };
      }
      const result = await send('Page.captureScreenshot', params);
      fs.writeFileSync(filePath, Buffer.from(result.data, 'base64'));
      console.log(filePath);
    };
    const clickText = async (label) => {
      const result = await evaluate(`(() => {
        const label = ${JSON.stringify(label)};
        const element = [...document.querySelectorAll('button,a')].find((node) => node.textContent.trim() === label || node.textContent.includes(label));
        if (!element) return false;
        element.click();
        return true;
      })()`);
      if (!result.result.value) console.warn(`Could not find navigation item: ${label}`);
      await sleep(3000);
    };
    const setSession = async (session, destination = '/app') => {
      await navigate(FRONTEND, 1200);
      await evaluate(`localStorage.setItem('veggieloop_session', ${JSON.stringify(JSON.stringify(session))})`);
      await navigate(`${FRONTEND}${destination}`, 4500);
    };

    await navigate(FRONTEND, 1200);
    await evaluate(`localStorage.removeItem('veggieloop_session')`);
    await navigate(FRONTEND, 4000);
    await capture(`${OUTPUT}/01-public/01-homepage.png`);
    await evaluate(`document.getElementById('marketplace')?.scrollIntoView({ block: 'start' })`);
    await sleep(2500);
    await capture(`${OUTPUT}/01-public/02-marketplace.png`);
    await evaluate(`document.getElementById('workflow')?.scrollIntoView({ block: 'start' })`);
    await sleep(2500);
    await capture(`${OUTPUT}/01-public/03-how-it-works.png`);
    await navigate(`${FRONTEND}/login`, 2500);
    await capture(`${OUTPUT}/01-public/04-login.png`);
    await navigate(`${FRONTEND}/register`, 2500);
    await capture(`${OUTPUT}/01-public/05-registration.png`);

    for (const role of roles) {
      const session = await login(role.email, role.password);
      await setSession(session);
      for (let index = 0; index < role.pages.length; index += 1) {
        const label = role.pages[index];
        if (index > 0) await clickText(label);
        await capture(`${OUTPUT}/${role.folder}/${String(index + 1).padStart(2, '0')}-${safeName(label)}.png`, true);
      }
      await evaluate(`localStorage.removeItem('veggieloop_session')`);
    }

    const buyer = await login('zaya@gmail.com', 'zaya1234');
    await setSession(buyer, '/');
    await capture(`${OUTPUT}/09-buyer/01-buyer-homepage.png`);
    const buyerSections = [
      ['marketplace', '02-fertilizer-marketplace'],
      ['orders', '03-my-orders'],
      ['recommendations', '04-recommendations'],
      ['buyer-notifications', '05-notifications'],
      ['buyer-profile', '06-my-account'],
    ];
    for (const [id, name] of buyerSections) {
      await evaluate(`document.getElementById(${JSON.stringify(id)})?.scrollIntoView({ block: 'start' })`);
      await sleep(3000);
      await capture(`${OUTPUT}/09-buyer/${name}.png`);
    }

    ws.close();
  } finally {
    chrome.kill();
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
