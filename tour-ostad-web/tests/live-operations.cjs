// Run after npm run build and npm test, with RH_TEST_MONGO_URI pointing at a local replica set.
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { MongoClient, ObjectId } = require('mongodb');
const { installCoreDatabaseSchema } = require('../.database-test/lib/db/install-core-schema');
const { seedDemoData } = require('../.database-test/lib/db/seeds/seed-demo-data');
const { DEMO_IDS } = require('../.database-test/lib/db/seeds/demo-data');

async function run() {
  const uri = process.env.RH_TEST_MONGO_URI;
  if (!uri || !['localhost', '127.0.0.1'].includes(new URL(uri).hostname)) throw new Error('A local test replica set is required.');
  const client = new MongoClient(uri);
  const db = client.db(`rh_test_${new ObjectId()}`);
  const listener = require('node:net').createServer();
  listener.listen(0, '127.0.0.1');
  await once(listener, 'listening');
  const port = listener.address().port;
  await new Promise(resolve => listener.close(resolve));
  const base = `http://127.0.0.1:${port}/api/v1`;
  const secret = randomBytes(32).toString('hex');
  let server;
  async function start() {
    server = spawn(process.execPath, [require.resolve('next/dist/bin/next'), 'start', '-H', '127.0.0.1', '-p', String(port)],
      {
        env: {
          ...process.env,
          ACCESS_TOKEN_SECRET: secret,
          CONTACT_ENCRYPTION_KEY: secret,
          EMAIL_CREDENTIAL_ENCRYPTION_KEY: secret,
          PAYMENT_CREDENTIAL_ENCRYPTION_KEY: secret,
          MONGODB_URI: uri,
          MONGODB_DB_NAME: db.databaseName,
        },
      });
    server.stderr.on('data', data => process.stderr.write(data));
    server.stdout.resume();
    for (let i = 0; i < 100; i++) {
      if (server.exitCode !== null) throw new Error('Test server exited.');
      if (await fetch(base + '/health').then(r => r.ok).catch(() => false)) return;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    throw new Error('Test server failed to start.');
  }
  async function stop() {
    if (server && server.exitCode === null && !server.signalCode) {
      const done = once(server, 'exit'); server.kill(); await done;
    }
  }
  async function api(path, method, body, status = 200, cookie = '', headers = {}) {
    const response = await fetch(base + path, { method, headers: { cookie, 'content-type': 'application/json', ...headers },
      body: body === undefined ? undefined : JSON.stringify(body) });
    const result = await response.json();
    assert.equal(response.status, status, `${method} ${path}: ${result?.error?.message || response.status}`);
    return { data: result.data, error: result.error, cookie: response.headers.getSetCookie().map(c => c.split(';')[0]).join('; ') };
  }
  const link = async (address, type) => {
    const row = await db.collection('notifications').findOne({ recipientAddress: address, templateKey: type }, { sort: { _id: -1 } });
    return new URL(row.body).searchParams.get('token');
  };
  const resetCode = async address => {
    const row = await db.collection('notifications').findOne(
      { recipientAddress: address, templateKey: 'PasswordReset' },
      { sort: { _id: -1 } },
    );
    const match = row?.body.match(/code is (\d{6})/);
    assert.ok(match, 'password reset notification should contain a six-digit OTP');
    return match[1];
  };
  try {
    await installCoreDatabaseSchema(db);
    await seedDemoData(db, { environment: 'test' });
    await start();
    const input = { name: 'Test admin', email: 'rh@example.test', mobile: '01712345678', password: 'test-password-123' };
    await api('/auth/register', 'POST', input);
    await api('/auth/register', 'POST', input, 409);
    await api('/auth/login', 'POST', input, 401);
    const verification = { token: await link(input.email, 'EmailVerification') };
    await api('/auth/verify-email', 'POST', verification);
    await api('/auth/verify-email', 'POST', verification, 401);
    const customer = (await api('/auth/login', 'POST', input)).cookie;
    assert.equal((await api('/me', 'GET', undefined, 200, customer)).data.role, 'Customer');
    await api('/admin/activity', 'GET', undefined, 403, customer);
    await api('/admin/activity', 'GET', undefined, 401, '', { 'x-actor-role': 'admin', 'x-actor-id': 'ignored' });
    const user = await db.collection('users').findOne({ email: input.email });
    await db.collection('userRoles').insertOne({ userId: user._id, roleId: DEMO_IDS.roles.admin, assignedBy: user._id, createdAt: new Date() });
    const admin = (await api('/auth/refresh', 'POST', {}, 200, customer)).cookie;
    await api('/auth/refresh', 'POST', {}, 401, customer);
    await api('/me', 'GET', undefined, 401, customer);
    assert.equal((await api('/me', 'GET', undefined, 200, admin)).data.role, 'Admin');
    await api('/me', 'PATCH', { name: 'Updated' }, 403, admin);
    await api('/me', 'PATCH', { name: 'Updated', currentPassword: 'wrong-password' }, 403, admin);
    const profile = await api('/me', 'PATCH', {
      name: 'Updated',
      currentPassword: input.password,
    }, 200, admin);
    assert.equal(profile.data.name, 'Updated');
    const companySettings = {
      companyName: 'Tour Ostad Test',
      supportEmail: 'support@example.test',
      supportPhone: '+8801712345678',
      holdDurationMinutes: 15,
      currency: 'BDT',
      timezone: 'Asia/Dhaka',
    };
    await api('/admin/settings/company', 'PUT', companySettings, 422, admin);
    await api('/admin/settings/company', 'PUT', {
      ...companySettings,
      currentPassword: 'wrong-password',
    }, 403, admin);
    await api('/admin/settings/company', 'PUT', {
      ...companySettings,
      currentPassword: input.password,
    }, 200, admin);
    const publicCompanyContact = await api('/company/contact', 'GET');
    assert.deepEqual(publicCompanyContact.data, {
      companyName: companySettings.companyName,
      supportEmail: companySettings.supportEmail,
      supportPhone: companySettings.supportPhone,
    });

    const paymentSettings = {
      enabled: false,
      mode: 'Sandbox',
      storeId: 'test-store',
      storePassword: 'test-store-password',
    };
    await api('/admin/settings/sslcommerz', 'PUT', paymentSettings, 422, admin);
    await api('/admin/settings/sslcommerz', 'PUT', {
      ...paymentSettings,
      currentPassword: 'wrong-password',
    }, 403, admin);
    await api('/admin/settings/sslcommerz', 'PUT', {
      ...paymentSettings,
      currentPassword: input.password,
    }, 200, admin);

    const emailSettings = {
      senderEmail: 'notifications@example.test',
      appPassword: 'test-app-password',
    };
    await api('/admin/settings/email', 'PUT', emailSettings, 422, admin);
    await api('/admin/settings/email', 'PUT', {
      ...emailSettings,
      currentPassword: 'wrong-password',
    }, 403, admin);
    await api('/admin/settings/email', 'PUT', {
      ...emailSettings,
      currentPassword: input.password,
    }, 200, admin);

    const workspaceKeys = { adminKey: 'a'.repeat(32) };
    await api('/admin/settings/workspace-keys', 'PUT', workspaceKeys, 422, admin);
    await api('/admin/settings/workspace-keys', 'PUT', {
      ...workspaceKeys,
      currentPassword: 'wrong-password',
    }, 403, admin);
    await api('/admin/settings/workspace-keys', 'PUT', {
      ...workspaceKeys,
      currentPassword: input.password,
    }, 200, admin);

    const accountConflict = await api('/admin/staff', 'POST', {
      name: 'Existing customer',
      email: input.email,
      mobile: '01712345680',
      employeeCode: 'RH-existing-customer',
      role: 'Guide',
    }, 409, admin);
    assert.match(accountConflict.error.message, /even if it is not listed as staff/);
    const staffInput = { name: 'Test guide', email: 'guide@example.test', mobile: '01712345679', employeeCode: 'RH-test', role: 'Guide' };
    const invite = await api('/admin/staff', 'POST', staffInput, 200, admin);
    const first = await link(staffInput.email, 'StaffInvite');
    await api(`/admin/staff/${invite.data.id}`, 'PATCH', { reissue: true }, 200, admin);
    await api('/auth/staff-setup', 'POST', { token: first, password: input.password }, 401);
    await api('/auth/staff-setup', 'POST', { token: await link(staffInput.email, 'StaffInvite'), password: input.password });
    const guide = (await api('/auth/login', 'POST', { email: staffInput.email, password: input.password })).cookie;
    assert.equal((await api('/me', 'GET', undefined, 200, guide)).data.role, 'Guide');
    const dep = DEMO_IDS.departures.saintMartinLimited.toHexString();
    const checkpoints = `/departures/${dep}/checkpoints`;
    await api(checkpoints, 'GET', undefined, 403, guide);
    await api(`/admin/departures/${dep}/assignments`, 'POST', { staffId: invite.data.id, assignmentRole: 'SupportGuide' }, 200, admin);
    assert.equal((await api('/staff/my-departures', 'GET', undefined, 200, guide)).data.length, 1);
    await api(`/admin/staff/${invite.data.id}`, 'PATCH', { status: 'Disabled' }, 409, admin);
    const formerStaffInput = {
      name: 'Former guide',
      email: 'former-guide@example.test',
      mobile: '01712345680',
      employeeCode: 'RH-former-guide',
      role: 'Guide',
    };
    const formerStaff = await api('/admin/staff', 'POST', formerStaffInput, 200, admin);
    await api('/auth/staff-setup', 'POST', {
      token: await link(formerStaffInput.email, 'StaffInvite'),
      password: input.password,
    });
    await api(`/admin/staff/${formerStaff.data.id}`, 'DELETE', undefined, 200, admin);
    assert.equal(
      (await db.collection('users').findOne({ emailNormalized: formerStaffInput.email })).status,
      'Disabled',
    );
    await db.collection('staff').deleteOne({ _id: new ObjectId(formerStaff.data.id) });
    await api('/admin/staff', 'POST', formerStaffInput, 409, admin);
    const restoredStaff = await api('/admin/staff', 'POST', {
      ...formerStaffInput,
      restoreExistingAccess: true,
    }, 200, admin);
    assert.equal(restoredStaff.data.status, 'Active');
    assert.equal(restoredStaff.data.restoredAccount, true);
    assert.equal(restoredStaff.data.restoredProfile, false);
    assert.equal(
      (await db.collection('users').findOne({ emailNormalized: formerStaffInput.email })).status,
      'Active',
    );
    const restoredGuide = (await api('/auth/login', 'POST', {
      email: formerStaffInput.email,
      password: input.password,
    })).cookie;
    assert.equal((await api('/me', 'GET', undefined, 200, restoredGuide)).data.role, 'Guide');

    await db.collection('users').updateOne(
      { emailNormalized: formerStaffInput.email },
      { $set: { status: 'Blocked' } },
    );
    await api('/admin/staff', 'POST', {
      ...formerStaffInput,
      employeeCode: 'RH-former-guide-blocked',
      restoreExistingAccess: true,
    }, 409, admin);

    const checkpoint = { title: 'Meet group', location: 'Dhaka', scheduledTime: '09:00' };
    await api(checkpoints, 'POST', { ...checkpoint, updatedBy: 'not-a-server-actor' }, 422, guide);
    const created = (await api(checkpoints, 'POST', checkpoint, 200, guide)).data;
    const changed = (await api(checkpoints, 'PATCH', { id: created.id, status: 'done' }, 200, guide)).data;
    assert.equal(created.updatedBy, (await db.collection('users').findOne({ email: staffInput.email }))._id.toHexString());
    assert.equal(changed.updatedBy, created.updatedBy);
    assert.ok(Date.parse(changed.updatedAt) >= Date.parse(created.updatedAt));
    await api('/admin' + checkpoints, 'GET', undefined, 403, guide);
    assert.equal((await api('/admin' + checkpoints, 'GET', undefined, 200, admin)).data.progress, 100);
    const adminCheckpoint = (await api('/admin' + checkpoints, 'POST', {
      title: 'Admin added stop',
      location: 'Admin test location',
      scheduledTime: '11:30',
    }, 200, admin)).data;
    assert.equal(adminCheckpoint.status, 'upcoming');
    const editedAdminCheckpoint = (await api('/admin' + checkpoints, 'PATCH', {
      id: adminCheckpoint.id,
      title: 'Admin edited stop',
      location: 'Updated location',
      scheduledTime: '12:00',
      status: 'in_progress',
    }, 200, admin)).data;
    assert.equal(editedAdminCheckpoint.title, 'Admin edited stop');
    assert.equal(editedAdminCheckpoint.location, 'Updated location');
    assert.equal(editedAdminCheckpoint.scheduledTime, '12:00');
    assert.equal(editedAdminCheckpoint.status, 'in_progress');
    await api('/admin' + checkpoints, 'POST', {
      title: 'Unauthorized stop',
      location: 'Unauthorized location',
      scheduledTime: '13:00',
    }, 403, guide);
    const originalDeparture = await db.collection('departures').findOne({ _id: new ObjectId(dep) });
    const concurrentDepartureId = new ObjectId();
    const concurrentStart = new Date(Date.now() + 10 * 365 * 86400000);
    await db.collection('departures').insertOne({
      ...originalDeparture,
      _id: concurrentDepartureId,
      startDate: concurrentStart,
      endDate: new Date(concurrentStart.getTime() + 86400000),
    });
    await db.collection('departureCheckpoints').insertOne({
      _id: new ObjectId(),
      departureId: concurrentDepartureId,
      packageId: originalDeparture.packageId,
      title: 'Independent concurrent stop',
      location: 'Test location',
      scheduledTime: '10:00',
      status: 'upcoming',
      updatedBy: new ObjectId(created.updatedBy),
      updatedAt: new Date(),
    });
    const firstFeed = (await api('/admin' + checkpoints, 'GET', undefined, 200, admin)).data;
    const concurrentFeed = (await api(`/admin/departures/${concurrentDepartureId}/checkpoints`, 'GET', undefined, 200, admin)).data;
    assert.equal(firstFeed.progress, 100);
    assert.equal(firstFeed.checkpoints.length, 1);
    assert.equal(concurrentFeed.progress, 0);
    assert.equal(concurrentFeed.checkpoints.length, 1);
    const roster = (await api(`/departures/${dep}/manifest`, 'GET', undefined, 200, guide)).data;
    const participantId = roster[0]._id;
    const contactPath = `/participants/${participantId}`;
    await api(contactPath, 'PATCH', { nid: 'not permitted' }, 422, admin);
    await api(contactPath, 'GET', undefined, 403, guide);
    await api(contactPath, 'PATCH', { emergencyContact: { name: 'Contact', mobile: '01712345678' } }, 200, admin);
    assert.equal((await api(contactPath, 'GET', undefined, 200, admin)).data.emergencyContact.mobile, '***5678');
    const arrival = { checkpointId: created.id, entries: [{ participantId, status: 'Present' }] };
    const arrivalPath = `/departures/${dep}/attendance`;
    const retry = { 'idempotency-key': 'test-rollcall' };
    await api(arrivalPath, 'POST', arrival, 200, guide, retry);
    await api(arrivalPath, 'POST', arrival, 200, guide, retry);
    assert.equal(await db.collection('attendanceSnapshots').countDocuments(), 1);
    await api(`/departures/${dep}/allocations`, 'POST', { participantId, seatLabel: 'A1' }, 200, admin);
    const task = (await api('/tasks', 'POST', { departureId: dep, assignedTo: created.updatedBy, title: 'Meet group',
      dueAt: new Date(Date.now() + 86400000).toISOString() }, 200, admin)).data;
    await api(`/tasks/${task.id}`, 'PATCH', { status: 'Blocked' }, 422, guide);
    await api(`/tasks/${task.id}`, 'PATCH', { status: 'Completed' }, 200, guide);
    await api('/announcements', 'POST', { departureId: dep, title: 'Meeting', body: 'Meet at gate two.' }, 200, admin);
    const incident = (await api('/incidents', 'POST', { departureId: dep, category: 'Transport', severity: 'Critical', description: 'Vehicle stopped.' }, 200, guide)).data;
    assert.equal((await db.collection('incidents').findOne({ _id: new ObjectId(incident.id) })).status, 'Escalated');
    const ledgerPath = `/admin/staff/${invite.data.id}/ledger`;
    const entry = (await api(ledgerPath, 'POST', { departureId: dep, amount: 5000, currency: 'BDT', category: 'TourFee', status: 'Pending' }, 200, admin)).data;
    await api(ledgerPath, 'PATCH', { entryId: entry.id, status: 'Disbursed' }, 200, admin);
    assert.equal((await api(ledgerPath, 'GET', undefined, 200, admin)).data[0].history.length, 2);
    for (const role of ['Staff', 'TourManager']) {
      const roleId = (await db.collection('roles').findOne({ name: role }))._id;
      await db.collection('userRoles').updateOne({ userId: new ObjectId(created.updatedBy) }, { $set: { roleId } });
      await api('/admin/activity', 'GET', undefined, 403, guide);
      await api('/staff/my-departures', 'GET', undefined, 200, guide);
    }
    const jwt = admin.match(/tour_ostad_session=([^;]+)/)[1];
    const [header, payload] = jwt.split('.');
    const expiredPayload = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(payload, 'base64url')), exp: 1 })).toString('base64url');
    const mac = require('node:crypto').createHmac('sha256', secret).update(`${header}.${expiredPayload}`).digest('base64url');
    await api('/me', 'GET', undefined, 401, `tour_ostad_session=${header}.${expiredPayload}.${mac}`);
    // Force ONLY audit inserts to fail on this disposable DB. Business write must roll back.
    await db.command({ collMod: 'auditEvents', validator: { action: { $ne: 'checkpoint.created' } } });
    await api(checkpoints, 'POST', checkpoint, 503, guide);
    assert.equal(await db.collection('departureCheckpoints').countDocuments(), 2);
    await installCoreDatabaseSchema(db);
    await stop(); await start();
    assert.equal((await api('/admin/activity?action=checkpoint.created', 'GET', undefined, 200, admin)).data.total, 1);
    const unknownEmail = 'not-registered@example.test';
    const otpCountBefore = await db.collection('authTokens').countDocuments({ type: 'PasswordResetOtp' });
    const unknownRequest = await api('/auth/forgot-password', 'POST', { email: unknownEmail });
    assert.equal(await db.collection('authTokens').countDocuments({ type: 'PasswordResetOtp' }), otpCountBefore);
    const validRequest = await api('/auth/forgot-password', 'POST', { email: input.email });
    assert.deepEqual(unknownRequest.data, validRequest.data);
    const resetVerification = (await api('/auth/verify-password-reset-otp', 'POST', {
      email: input.email,
      code: await resetCode(input.email),
    })).data;
    const reset = { token: resetVerification.token, password: 'replacement-123' };
    await api('/auth/reset-password', 'POST', reset);
    await api('/auth/reset-password', 'POST', reset, 401);
    await api('/me', 'GET', undefined, 401, admin);
    await api('/auth/logout', 'POST', {}, 200, guide);
    await api('/auth/refresh', 'POST', {}, 401, guide);
    console.log('PASS: real HTTP sessions, staff invite, assignment isolation, checkpoint history, rollback and restart persistence.');
  } finally {
    await stop();
    await db.dropDatabase();
    await client.close();
  }
}
run().catch(error => { console.error(error.message); process.exitCode = 1; });
