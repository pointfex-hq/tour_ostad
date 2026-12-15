import { randomBytes, randomInt, scrypt as scryptCallback } from 'node:crypto';
import { chmodSync, readFileSync, writeFileSync } from 'node:fs';
import { promisify } from 'node:util';
import { MongoClient, ObjectId, type ClientSession, type Db } from 'mongodb';
import { COLLECTIONS } from '../lib/db/collection-names';
import { getEnv } from '../lib/server/env';

const scrypt = promisify(scryptCallback);
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type AccountConfig = {
  key: 'ADMIN' | 'STAFF' | 'CUSTOMER';
  name: string;
  role: 'Admin' | 'Staff' | 'Customer';
  defaultEmail: string;
};

const accounts: AccountConfig[] = [
  { key: 'ADMIN', name: 'Demo Admin', role: 'Admin', defaultEmail: 'admin.demo@tourostat.test' },
  { key: 'STAFF', name: 'Demo Staff', role: 'Staff', defaultEmail: 'staff.demo@tourostat.test' },
  { key: 'CUSTOMER', name: 'Demo Customer', role: 'Customer', defaultEmail: 'customer.demo@tourostat.test' },
];

type ProvisionedAccount = AccountConfig & {
  email: string;
  password: string;
  mobile: string;
};

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  const derived = await scrypt(password, salt, 64) as Buffer;
  return `${salt}:${derived.toString('hex')}`;
}

function updateEnvFile(values: Record<string, string>): void {
  const path = `${process.cwd()}/.env.local`;
  let contents = readFileSync(path, 'utf8');
  for (const [key, value] of Object.entries(values)) {
    const expression = new RegExp(`^${key}=.*$`, 'm');
    const line = `${key}=${value}`;
    if (expression.test(contents)) {
      contents = contents.replace(expression, line);
    } else {
      contents += `${contents.endsWith('\n') ? '' : '\n'}${line}\n`;
    }
  }
  writeFileSync(path, contents, { mode: 0o600 });
  chmodSync(path, 0o600);
}

function newMobile(): string {
  return `+88017${randomInt(0, 100_000_000).toString().padStart(8, '0')}`;
}

async function ensureRole(db: Db, session: ClientSession, name: string, now: Date): Promise<ObjectId> {
  const result = await db.collection(COLLECTIONS.roles).findOneAndUpdate(
    { name },
    { $setOnInsert: { name, description: `${name} account`, createdAt: now, updatedAt: now } },
    { upsert: true, returnDocument: 'after', session },
  );
  if (!result?._id) throw new Error(`Could not prepare the ${name} role.`);
  return result._id;
}

async function createAccount(
  db: Db,
  session: ClientSession,
  account: ProvisionedAccount,
  roleId: ObjectId,
  userId: ObjectId,
  assignedBy: ObjectId,
  now: Date,
): Promise<ObjectId> {
  const emailNormalized = account.email.trim().toLowerCase();
  const existing = await db.collection(COLLECTIONS.users).findOne(
    { emailNormalized },
    { projection: { _id: 1 }, session },
  );
  if (existing) {
    throw new Error(`Account ${emailNormalized} already exists. No existing password or role was changed.`);
  }

  await db.collection(COLLECTIONS.users).insertOne({
    _id: userId,
    name: account.name,
    email: emailNormalized,
    emailNormalized,
    mobile: account.mobile,
    mobileNormalized: account.mobile,
    passwordHash: await hashPassword(account.password),
    preferredLanguage: 'en',
    status: 'Active',
    emailVerifiedAt: now,
    lastLoginAt: null,
    createdAt: now,
    updatedAt: now,
  }, { session });

  await db.collection(COLLECTIONS.userRoles).insertOne({
    userId,
    roleId,
    assignedBy,
    createdAt: now,
  }, { session });

  if (account.role === 'Staff') {
    await db.collection(COLLECTIONS.staff).insertOne({
      userId,
      employeeCode: `BOOTSTRAP-${userId.toHexString().slice(-8).toUpperCase()}`,
      role: 'Staff',
      status: 'Active',
      emergencyContact: null,
      joinedAt: now,
      disabledAt: null,
      createdAt: now,
      updatedAt: now,
    }, { session });
  }

  return userId;
}

async function run(): Promise<void> {
  const { mongodbUri, mongodbDatabase } = getEnv();
  if (!mongodbUri) throw new Error('Set MONGODB_URI before creating initial accounts.');

  const envPath = `${process.cwd()}/.env.local`;
  readFileSync(envPath, 'utf8');

  const configured = accounts.map((account) => {
    const email = process.env[`INITIAL_${account.key}_EMAIL`] || account.defaultEmail;
    const password = process.env[`INITIAL_${account.key}_PASSWORD`] || randomBytes(24).toString('base64url');
    if (!emailPattern.test(email)) throw new Error(`INITIAL_${account.key}_EMAIL must be a valid email address.`);
    if (password.length < 8 || password.length > 128) {
      throw new Error(`INITIAL_${account.key}_PASSWORD must be between 8 and 128 characters.`);
    }
    return { ...account, email, password, mobile: newMobile() };
  });

  if (new Set(configured.map((account) => account.email.toLowerCase())).size !== configured.length) {
    throw new Error('Each initial account must use a different email address.');
  }

  updateEnvFile(Object.fromEntries(configured.flatMap((account) => [
    [`INITIAL_${account.key}_EMAIL`, account.email],
    [`INITIAL_${account.key}_PASSWORD`, account.password],
  ])));

  const client = new MongoClient(mongodbUri, { serverSelectionTimeoutMS: 5000 });
  try {
    await client.connect();
    const db = client.db(mongodbDatabase);
    const session = client.startSession();
    try {
      await session.withTransaction(async () => {
        const now = new Date();
        const roleIds = new Map<string, ObjectId>();
        for (const account of configured) {
          roleIds.set(account.role, await ensureRole(db, session, account.role, now));
        }

        const admin = configured.find((account) => account.role === 'Admin');
        const staff = configured.find((account) => account.role === 'Staff');
        const customer = configured.find((account) => account.role === 'Customer');
        if (!admin || !staff || !customer) throw new Error('Initial account definitions are incomplete.');

        const adminId = new ObjectId();
        await createAccount(db, session, admin, roleIds.get('Admin')!, adminId, adminId, now);
        await createAccount(db, session, staff, roleIds.get('Staff')!, new ObjectId(), adminId, now);
        await createAccount(db, session, customer, roleIds.get('Customer')!, new ObjectId(), adminId, now);
      });
    } finally {
      await session.endSession();
    }
  } finally {
    await client.close();
  }

  for (const account of configured) {
    console.log(`Created ${account.role} login: ${account.email}`);
  }
  console.log('Generated login passwords are saved in the ignored .env.local file.');
}

run().catch((error) => {
  console.error(error instanceof Error ? error.message : 'Initial account creation failed.');
  process.exitCode = 1;
});
