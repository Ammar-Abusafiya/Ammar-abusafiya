import { expect, Page, test } from '@playwright/test';

function account() {
  const id = crypto.randomUUID().slice(0, 8);
  return { username: 'Tester-' + id, email: id + '@example.test', password: 'Local-test-' + id + '!' };
}

async function signUp(page: Page, user: ReturnType<typeof account>) {
  await page.goto('/signup');
  await page.getByLabel('Username', { exact: true }).fill(user.username);
  await page.getByLabel('Email address').fill(user.email);
  await page.getByLabel('Password', { exact: true }).fill(user.password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/overview$/);
  await page.getByRole('navigation', { name: 'Workspace' }).getByRole('link', { name: 'My tasks' }).click();
  await expect(page).toHaveURL(/\/tasks$/);
}

async function fillTask(page: Page, title: string, dueDate = '2026-12-08T12:00') {
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Title', { exact: true }).fill(title);
  await dialog.getByLabel('Description').fill('Check that the task survives a reload.');
  await dialog.getByLabel('Start date').fill('2026-12-07T09:00');
  await dialog.getByLabel('Due date').fill(dueDate);
}

test('signup, validation, task CRUD, filters, refresh, and logout', async ({ page }) => {
  const user = account();
  const browserErrors: string[] = [];
  page.on('pageerror', error => browserErrors.push(error.message));

  await page.goto('/tasks');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page).toHaveTitle('Ammar Abusafieh');
  await page.getByRole('link', { name: 'Create an account' }).click();
  await expect(page.getByRole('heading', { name: 'Create an account' })).toBeVisible();
  await signUp(page, user);
  await expect(page.getByRole('heading', { name: 'My tasks' })).toBeVisible();
  await expect(page.getByText('No tasks yet')).toBeVisible();

  await page.getByRole('button', { name: 'New task' }).click();
  await fillTask(page, 'Prepare course notes', '2026-12-06T12:00');
  await page.getByRole('button', { name: 'Save task' }).click();
  await expect(page.getByRole('alert')).toHaveText('The start date must be on or before the due date.');
  await page.getByRole('dialog').getByLabel('Due date').fill('2026-12-08T12:00');
  await page.getByRole('button', { name: 'Save task' }).click();
  await expect(page.getByText('Task created.')).toBeVisible();

  const task = page.getByRole('row', { name: /Prepare course notes/ });
  await expect(task).toContainText('Initiated');
  await page.reload();
  await expect(task).toBeVisible();

  await page.getByRole('button', { name: 'Edit Prepare course notes' }).click();
  const editor = page.getByRole('dialog', { name: 'Edit task' });
  await expect(editor.getByLabel('Description')).toHaveValue('Check that the task survives a reload.');
  await editor.getByLabel('Status').selectOption({ label: 'In Progress' });
  await editor.getByRole('button', { name: 'Save task' }).click();
  await expect(task).toContainText('In Progress');

  await page.getByRole('button', { name: 'Completed', exact: true }).click();
  await expect(page.getByText('No matching tasks')).toBeVisible();
  await page.getByRole('button', { name: 'In Progress', exact: true }).click();
  await page.getByRole('searchbox').fill('COURSE');
  await expect(task).toBeVisible();
  await page.getByRole('searchbox').fill('missing');
  await expect(page.getByText('No matching tasks')).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(task).toBeVisible();
  await page.getByRole('searchbox').fill('missing');
  await expect(page.getByText('No matching tasks')).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(task).toBeVisible();

  await page.getByRole('button', { name: 'Delete Prepare course notes' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
  await expect(task).toBeVisible();
  await page.getByRole('button', { name: 'Delete Prepare course notes' }).click();
  await page.getByRole('button', { name: 'Delete task', exact: true }).click();
  await expect(page.getByText('Task deleted.')).toBeVisible();
  await expect(task).toHaveCount(0);

  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel('Email address').fill(user.email);
  await page.getByLabel('Password', { exact: true }).fill('wrong-password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Invalid email or password.');
  await page.getByLabel('Password', { exact: true }).fill(user.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/overview$/);
  await page.getByRole('navigation', { name: 'Workspace' }).getByRole('link', { name: 'My tasks' }).click();
  await expect(page.getByText('No tasks yet')).toBeVisible();
  expect(browserErrors).toEqual([]);
});

test('a second browser session receives only its own tasks', async ({ page, browser, baseURL }) => {
  await signUp(page, account());
  await page.getByRole('button', { name: 'New task' }).click();
  await fillTask(page, 'First account only');
  await page.getByRole('button', { name: 'Save task' }).click();
  await expect(page.getByRole('button', { name: 'First account only', exact: true })).toBeVisible();

  const separate = await browser.newContext({ baseURL });
  try {
    const other = await separate.newPage();
    await signUp(other, account());
    await expect(other.getByText('No tasks yet')).toBeVisible();
    await expect(other.getByRole('button', { name: 'First account only', exact: true })).toHaveCount(0);
  } finally {
    await separate.close();
  }

  await page.getByRole('button', { name: 'Delete First account only' }).click();
  await page.getByRole('button', { name: 'Delete task', exact: true }).click();
  await expect(page.getByText('Task deleted.')).toBeVisible();
});

test('signing out clears the task page in another tab', async ({ page, context }) => {
  await signUp(page, account());
  const secondTab = await context.newPage();
  await secondTab.goto('/tasks');
  await expect(secondTab.getByRole('heading', { name: 'My tasks' })).toBeVisible();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(secondTab).toHaveURL(/\/login$/);
  await expect(secondTab.getByRole('heading', { name: 'Sign in' })).toBeVisible();
});

test('a rejected session returns to sign in with an explanation', async ({ page }) => {
  await signUp(page, account());
  await expect(page.getByText('No tasks yet')).toBeVisible();
  await page.route('**/api/tasks/GetByCriteria**', route => route.fulfill({ status: 401 }));
  await page.getByRole('button', { name: 'Completed', exact: true }).click();
  await expect(page).toHaveURL(/\/login\?session=expired$/);
  await expect(page.getByRole('alert')).toHaveText('Your session ended. Sign in again to continue.');
});

test('editing a task preserves fields the user did not change', async ({ page }) => {
  const user = account();
  await signUp(page, user);
  const login = await page.request.post('/api/auth/Login', { data: { email: user.email, password: user.password } });
  const { token } = await login.json() as { token: string };
  const headers = { Authorization: 'Bearer ' + token };
  const description = '  Preserve my formatting.  ';
  const initial = await page.request.post('/api/tasks/Add', {
    headers,
    data: { title: 'Original fields', description, fromDate: '0001-01-01T09:00:00Z', toDate: '2026-12-08T09:00:00Z' },
  });
  expect(initial.status()).toBe(201);
  const { id } = await initial.json() as { id: number };
  await page.reload();
  await page.getByRole('button', { name: 'Edit Original fields' }).click();
  const editor = page.getByRole('dialog', { name: 'Edit task' });
  await expect(editor.getByLabel('Start date')).toHaveValue(/^0001-01-01T/);
  await editor.getByLabel('Status').selectOption({ label: 'Completed' });
  await editor.getByRole('button', { name: 'Save task' }).click();
  await expect(page.getByText('Task updated.')).toBeVisible();
  const updated = await page.request.get('/api/tasks/GetById/' + id, { headers });
  expect(await updated.json()).toMatchObject({ statusId: 4, description, fromDate: '0001-01-01T09:00:00Z' });
});

test('task pages and editor fit a narrow viewport', async ({ page, request }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const user = account();
  await signUp(page, user);
  const login = await request.post('/api/auth/Login', { data: { email: user.email, password: user.password } });
  expect(login.ok()).toBeTruthy();
  const { token } = await login.json() as { token: string };
  for (let i = 1; i <= 9; i++) {
    const result = await request.post('/api/tasks/Add', {
      headers: { Authorization: 'Bearer ' + token },
      data: { title: 'Page task ' + i, fromDate: '2026-12-07T09:00Z', toDate: '2026-12-08T09:00Z' },
    });
    expect(result.status()).toBe(201);
  }
  await page.reload();
  await expect(page.getByText('Page 1 of 2')).toBeVisible();
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByText('Page 2 of 2')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Page task 1', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'New task' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test('overview reflects real tasks and its status links filter the task page', async ({ page }) => {
  await signUp(page, account());
  await page.getByRole('button', { name: 'New task' }).click();
  await fillTask(page, 'Dashboard test task');
  await page.getByRole('button', { name: 'Save task' }).click();
  await expect(page.getByRole('button', { name: 'Dashboard test task', exact: true })).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Workspace' });
  await nav.getByRole('link', { name: 'Overview' }).click();
  await expect(nav.getByRole('link', { name: 'Overview' })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('heading', { name: '1 open task' })).toBeVisible();
  await expect(page.getByText('Dashboard test task')).toBeVisible();
  const ornament = page.locator('.scene-cube');
  const cubeTransform = () => ornament.evaluate(element => getComputedStyle(element).transform);
  const initialCube = await cubeTransform();
  await page.locator('.overview-hero').hover({ position: { x: 25, y: 30 } });
  await expect.poll(cubeTransform).not.toBe(initialCube);

  await page.getByRole('link', { name: 'Initiated 1' }).click();
  await expect(page).toHaveURL(/\/tasks\?status=2$/);
  await expect(page.getByRole('button', { name: 'Initiated' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Dashboard test task', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Initiated' })).toHaveAttribute('aria-pressed', 'true');
  await nav.getByRole('link', { name: 'My tasks' }).click();
  await expect(page.getByRole('button', { name: 'All tasks' })).toHaveAttribute('aria-pressed', 'true');
});

test('the background moves with the pointer and respects reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/login');
  const visual = page.locator('.auth-art');
  const matrix = () => visual.evaluate(element => getComputedStyle(element).transform);
  await page.mouse.move(160, 230);
  await expect.poll(() => page.locator('.auth-layout').evaluate(element => element.style.getPropertyValue('--scene-x'))).toBe('-0.750');
  const left = await matrix();
  await page.mouse.move(1080, 640);
  await expect.poll(matrix).not.toBe(left);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  const still = await matrix();
  await page.mouse.move(300, 320);
  expect(await matrix()).toBe(still);
});

test('touch input moves the background on a phone-sized screen', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  try {
    const page = await context.newPage();
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
    const scene = page.locator('.auth-layout');
    await page.touchscreen.tap(300, 85);
    await expect.poll(() => scene.evaluate(element =>
      Number(element.style.getPropertyValue('--scene-x')))).toBeGreaterThan(.25);
  } finally {
    await context.close();
  }
});
