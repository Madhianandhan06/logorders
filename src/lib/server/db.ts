import { MongoClient, type Db } from 'mongodb'

const globalForMongo = globalThis as typeof globalThis & {
  mongoClientPromise?: Promise<MongoClient>
  mongoIndexPromise?: Promise<void>
}

export async function getDatabase(): Promise<Db> {
  const uri = process.env.MONGO_URI
  if (!uri) throw new Error('MONGO_URI is required. Add your MongoDB connection string to the server environment.')

  globalForMongo.mongoClientPromise ??= new MongoClient(uri).connect()
  const client = await globalForMongo.mongoClientPromise
  const database = client.db(process.env.MONGO_DB_NAME || undefined)
  globalForMongo.mongoIndexPromise ??= ensureIndexes(database)
  await globalForMongo.mongoIndexPromise
  return database
}

async function ensureIndexes(database: Db) {
  const users = database.collection('users')
  const sessions = database.collection('sessions')
  const customers = database.collection('customers')
  const employees = database.collection('employees')
  const orders = database.collection('orders')
  const settings = database.collection('app_settings')
  const authLimits = database.collection('auth_limits')

  await Promise.all([
    users.createIndex({ normalizedEmail: 1 }, { unique: true }),
    users.createIndex({ googleId: 1 }, { unique: true, sparse: true }),
    sessions.createIndex({ tokenHash: 1 }, { unique: true }),
    sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    customers.createIndex({ ownerId: 1, normalizedName: 1 }, { unique: true }),
    employees.createIndex({ ownerId: 1, customer_id: 1, normalizedName: 1 }, { unique: true }),
    orders.createIndex({ ownerId: 1, created_at: -1, _id: -1 }),
    orders.createIndex({ ownerId: 1, customer_id: 1 }),
    orders.createIndex({ created_at: 1 }),
    settings.createIndex({ ownerId: 1 }, { unique: true }),
    authLimits.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
  ])
}
