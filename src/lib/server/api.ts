import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { OAuth2Client } from 'google-auth-library'
import { ObjectId, type Db } from 'mongodb'
import { NextResponse, type NextRequest } from 'next/server'
import {
  canManageOrderData,
  getLocalDateTimeForDate,
  getLocalReportDateRange,
  getMonthlyReportDateRange,
  matchesConfiguredAdminCredentials,
  resolveApiAccess,
  selectDataOwner,
} from './authorization'
import {
  clearSessionCookie,
  createSession,
  enforceAuthRateLimit,
  getAuthenticatedUser,
  getEmail,
  getPassword,
  idFrom,
  isRecord,
  publicUser,
  requiredString,
  ValidationError,
  type AuthUser,
  type UserDocument,
} from './auth'
import { getDatabase } from './db'
import { capitalizeFirst, getLocalDateKey } from '../format'

type CustomerDocument = {
  _id: ObjectId
  ownerId: ObjectId
  name: string
  normalizedName: string
  orderCount: number
  created_at: Date
}

type EmployeeDocument = {
  _id: ObjectId
  ownerId: ObjectId
  customer_id: ObjectId
  name: string
  normalizedName: string
  created_at: Date
}

type OrderDocument = {
  _id: ObjectId
  ownerId: ObjectId
  customer_id: ObjectId
  customer_name: string
  employee_name: string | null
  quantity: number | null
  notes: string | null
  created_at: Date
}

type SettingsDocument = {
  _id: ObjectId
  ownerId: ObjectId
  business_name: string
  business_address: string
  business_phone: string
  report_title: string
  updated_at: Date
}

function jsonError(error: string, status: number) {
  return NextResponse.json({ error }, { status })
}

async function readBody(request: NextRequest): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await request.json()
    return isRecord(body) ? body : null
  } catch {
    return null
  }
}

function isDuplicateKey(error: unknown): boolean {
  return isRecord(error) && error.code === 11000
}

function getGoogleAuth() {
  const clientId = process.env.GOOGLE_CLIENT_ID
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET
  const callbackUrl = process.env.GOOGLE_CALLBACK_URL
  return clientId && clientSecret && callbackUrl
    ? new OAuth2Client(clientId, clientSecret, callbackUrl)
    : null
}

function googleErrorRedirect(request: NextRequest, error = 'google') {
  const origin = process.env.APP_ORIGIN || request.nextUrl.origin
  const response = NextResponse.redirect(new URL(`/?authError=${error}`, origin))
  response.cookies.set('garland_oauth_state', '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  })
  return response
}

function customerDto(document: CustomerDocument) {
  return {
    id: document._id.toHexString(),
    user_id: document.ownerId.toHexString(),
    name: capitalizeFirst(document.name),
    created_at: document.created_at.toISOString(),
  }
}

function employeeDto(document: EmployeeDocument) {
  return {
    id: document._id.toHexString(),
    user_id: document.ownerId.toHexString(),
    customer_id: document.customer_id.toHexString(),
    name: document.name,
    created_at: document.created_at.toISOString(),
  }
}

function orderDto(document: OrderDocument) {
  return {
    id: document._id.toHexString(),
    user_id: document.ownerId.toHexString(),
    customer_id: document.customer_id.toHexString(),
    customer_name: capitalizeFirst(document.customer_name),
    employee_name: document.employee_name,
    quantity: document.quantity,
    notes: document.notes,
    created_at: document.created_at.toISOString(),
  }
}

function settingsDto(document: SettingsDocument) {
  return {
    id: document._id.toHexString(),
    user_id: document.ownerId.toHexString(),
    business_name: document.business_name,
    business_address: document.business_address,
    business_phone: document.business_phone,
    report_title: document.report_title,
    updated_at: document.updated_at.toISOString(),
  }
}

async function dataOwner(
  request: NextRequest,
  user: AuthUser,
  database: Db,
): Promise<ObjectId | NextResponse> {
  const values = request.nextUrl.searchParams.getAll('ownerId')
  const requestedOwnerId = values.length === 0 ? undefined : values.length === 1 ? values[0] : values
  const selection = selectDataOwner(user.id, user.role, requestedOwnerId)
  if (!selection.ok) return jsonError(selection.error, selection.status)

  const ownerId = new ObjectId(selection.ownerId)
  if (selection.ownerId !== user.id && !await database.collection<UserDocument>('users').findOne({ _id: ownerId })) {
    return jsonError('Account not found.', 404)
  }
  return ownerId
}

function isResponse(value: ObjectId | NextResponse): value is NextResponse {
  return value instanceof NextResponse
}

async function handleAuth(
  request: NextRequest,
  path: string[],
  database: Db,
): Promise<NextResponse | null> {
  const method = request.method
  const route = path.join('/')
  const users = database.collection<UserDocument>('users')
  const sessionCookie = request.cookies.get('garland_session')?.value

  if (route === 'auth/me' && method === 'GET') {
    const user = await getAuthenticatedUser(request)
    return user ? NextResponse.json({ user }) : jsonError('Sign in to continue.', 401)
  }

  if (route === 'auth/signup' && method === 'POST') {
    if (await enforceAuthRateLimit(request)) return jsonError('Too many authentication attempts. Try again later.', 429)
    const body = await readBody(request)
    if (!body) return jsonError('Invalid request body.', 400)
    const email = getEmail(body.email)
    const password = getPassword(body.password)
    const user: UserDocument = {
      _id: new ObjectId(),
      email,
      normalizedEmail: email,
      passwordHash: await bcrypt.hash(password, 12),
      role: 'user',
      createdAt: new Date(),
    }
    try {
      await users.insertOne(user)
    } catch (error) {
      if (isDuplicateKey(error)) return jsonError('An account with that email already exists.', 409)
      throw error
    }
    const response = NextResponse.json({ user: publicUser(user) }, { status: 201 })
    await createSession(user, response)
    return response
  }

  if (route === 'auth/login' && method === 'POST') {
    if (await enforceAuthRateLimit(request)) return jsonError('Too many authentication attempts. Try again later.', 429)
    const body = await readBody(request)
    if (!body) return jsonError('Invalid request body.', 400)
    const email = getEmail(body.email)
    const password = getPassword(body.password)

    const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase()
    const adminPassword = process.env.ADMIN_PASSWORD
    if (Boolean(adminEmail) !== Boolean(adminPassword)) {
      return jsonError('Admin sign-in is not fully configured on the server.', 503)
    }
    if (adminEmail && adminPassword && email === adminEmail) {
      if (!matchesConfiguredAdminCredentials(email, password, adminEmail, adminPassword)) {
        return jsonError('Email or password is incorrect.', 401)
      }

      let adminUser = await users.findOne({ normalizedEmail: email })
      if (!adminUser) {
        const newAdmin: UserDocument = {
          _id: new ObjectId(),
          email,
          normalizedEmail: email,
          role: 'admin',
          createdAt: new Date(),
        }
        try {
          await users.insertOne(newAdmin)
          adminUser = newAdmin
        } catch (error) {
          if (!isDuplicateKey(error)) throw error
          adminUser = await users.findOne({ normalizedEmail: email })
        }
      }
      if (!adminUser) throw new Error('Could not initialize the configured administrator account.')

      if ((adminUser.role ?? 'user') !== 'admin') {
        await database.collection('sessions').deleteMany({ userId: adminUser._id })
        await users.updateOne({ _id: adminUser._id }, { $set: { role: 'admin' } })
      }
      const authenticatedAdmin: UserDocument = { ...adminUser, role: 'admin' }
      const response = NextResponse.json({ user: publicUser(authenticatedAdmin) })
      await createSession(authenticatedAdmin, response)
      return response
    }

    const user = await users.findOne({ normalizedEmail: email })
    if (!user?.passwordHash || !(await bcrypt.compare(password, user.passwordHash))) {
      return jsonError('Email or password is incorrect.', 401)
    }
    const response = NextResponse.json({ user: publicUser(user) })
    await createSession(user, response)
    return response
  }

  if (route === 'auth/logout' && method === 'POST') {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      const response = jsonError('Your session has expired. Please sign in again.', 401)
      clearSessionCookie(response)
      return response
    }
    if (sessionCookie) {
      const tokenHash = createHash('sha256').update(sessionCookie).digest('hex')
      await database.collection('sessions').deleteOne({ tokenHash })
    }
    const response = NextResponse.json({ success: true })
    clearSessionCookie(response)
    return response
  }

  if (route === 'auth/google' && method === 'GET') {
    if (await enforceAuthRateLimit(request)) return jsonError('Too many authentication attempts. Try again later.', 429)
    const googleAuth = getGoogleAuth()
    if (!googleAuth) {
      const origin = process.env.APP_ORIGIN || request.nextUrl.origin
      return NextResponse.redirect(new URL('/?authError=google_not_configured', origin))
    }
    const state = randomBytes(32).toString('base64url')
    const response = NextResponse.redirect(googleAuth.generateAuthUrl({
      access_type: 'online',
      prompt: 'select_account',
      scope: ['openid', 'email', 'profile'],
      state,
    }))
    response.cookies.set('garland_oauth_state', state, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 600,
    })
    return response
  }

  if (route === 'auth/google/callback' && method === 'GET') {
    if (await enforceAuthRateLimit(request)) return googleErrorRedirect(request)
    const googleAuth = getGoogleAuth()
    const clientId = process.env.GOOGLE_CLIENT_ID
    if (!googleAuth || !clientId) return googleErrorRedirect(request, 'google_not_configured')
    const expectedState = request.cookies.get('garland_oauth_state')?.value
    const state = request.nextUrl.searchParams.get('state')
    if (!expectedState || !state) return googleErrorRedirect(request)
    const expected = Buffer.from(expectedState)
    const received = Buffer.from(state)
    if (expected.length !== received.length || !timingSafeEqual(expected, received)) {
      return googleErrorRedirect(request)
    }
    try {
      const code = request.nextUrl.searchParams.get('code')
      if (!code) return googleErrorRedirect(request)
      const { tokens } = await googleAuth.getToken(code)
      if (!tokens.id_token) return googleErrorRedirect(request)
      const ticket = await googleAuth.verifyIdToken({ idToken: tokens.id_token, audience: clientId })
      const payload = ticket.getPayload()
      if (!payload?.email || !payload.email_verified || !payload.sub) return googleErrorRedirect(request)
      const email = payload.email.toLowerCase()
      const existingGoogleUser = await users.findOne({ googleId: payload.sub })
      let user = existingGoogleUser
      if (!user) {
        const existingEmailUser = await users.findOne({ normalizedEmail: email })
        if (existingEmailUser) {
          if (existingEmailUser.googleId && existingEmailUser.googleId !== payload.sub) {
            return googleErrorRedirect(request)
          }
          await users.updateOne({ _id: existingEmailUser._id }, { $set: { googleId: payload.sub } })
          user = { ...existingEmailUser, googleId: payload.sub }
        } else {
          user = {
            _id: new ObjectId(),
            email,
            normalizedEmail: email,
            googleId: payload.sub,
            role: 'user',
            createdAt: new Date(),
          }
          await users.insertOne(user)
        }
      }
      const response = NextResponse.redirect(process.env.APP_ORIGIN || request.nextUrl.origin)
      await createSession(user, response)
      response.cookies.set('garland_oauth_state', '', {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 0,
      })
      return response
    } catch (error) {
      console.error('Google sign-in failed:', error instanceof Error ? error.message : 'Unknown error')
      return googleErrorRedirect(request)
    }
  }

  return null
}

async function handleData(
  request: NextRequest,
  path: string[],
  user: AuthUser,
  database: Db,
): Promise<NextResponse | null> {
  const ownerResult = await dataOwner(request, user, database)
  if (isResponse(ownerResult)) return ownerResult
  const ownerId = ownerResult
  const customers = database.collection<CustomerDocument>('customers')
  const employees = database.collection<EmployeeDocument>('employees')
  const orders = database.collection<OrderDocument>('orders')
  const settings = database.collection<SettingsDocument>('app_settings')
  const method = request.method

  if (path.length === 1 && path[0] === 'data' && method === 'GET') {
    const [customerRows, employeeRows, orderRows, settingsDocument] = await Promise.all([
      customers.find({ ownerId }).sort({ name: 1, _id: 1 }).toArray(),
      employees.find({ ownerId }).sort({ name: 1, _id: 1 }).toArray(),
      orders.find({ ownerId }).sort({ created_at: -1, _id: -1 }).toArray(),
      settings.findOne({ ownerId }),
    ])
    return NextResponse.json({
      customers: customerRows.map(customerDto),
      employees: employeeRows.map(employeeDto),
      orders: orderRows.map(orderDto),
      settings: settingsDocument ? settingsDto(settingsDocument) : null,
    })
  }

  if (path.length === 1 && path[0] === 'customers' && method === 'POST') {
    const body = await readBody(request)
    if (!body) return jsonError('Invalid request body.', 400)
    const name = capitalizeFirst(requiredString(body.name, 'Employee name', 160))
    const customer: CustomerDocument = {
      _id: new ObjectId(),
      ownerId,
      name,
      normalizedName: name.toLocaleLowerCase(),
      orderCount: 0,
      created_at: new Date(),
    }
    try {
      await customers.insertOne(customer)
    } catch (error) {
      if (isDuplicateKey(error)) return jsonError('This employee name is already saved.', 409)
      throw error
    }
    return NextResponse.json({ customer: customerDto(customer) }, { status: 201 })
  }

  if (path.length === 2 && path[0] === 'customers' && method === 'PATCH') {
    const id = idFrom(path[1])
    if (!id) return jsonError('Invalid record ID.', 400)
    const body = await readBody(request)
    if (!body) return jsonError('Invalid request body.', 400)
    const name = capitalizeFirst(requiredString(body.name, 'Employee name', 160))
    try {
      const result = await customers.updateOne(
        { _id: id, ownerId },
        { $set: { name, normalizedName: name.toLocaleLowerCase() } },
      )
      if (!result.matchedCount) return jsonError('Employee name not found.', 404)
      await orders.updateMany(
        { ownerId, customer_id: id },
        { $set: { customer_name: name } },
      )
      return NextResponse.json({ success: true })
    } catch (error) {
      if (isDuplicateKey(error)) return jsonError('This employee name is already saved.', 409)
      throw error
    }
  }

  if (path.length === 2 && path[0] === 'customers' && method === 'DELETE') {
    const id = idFrom(path[1])
    if (!id) return jsonError('Invalid record ID.', 400)
    const result = await customers.deleteOne({ _id: id, ownerId, orderCount: 0 })
    if (!result.deletedCount) {
      if (!await customers.findOne({ _id: id, ownerId })) return jsonError('Employee name not found.', 404)
      return jsonError('This employee name has order history and cannot be deleted. Its records are preserved.', 409)
    }
    await employees.deleteMany({ ownerId, customer_id: id })
    return NextResponse.json({ success: true })
  }

  if (path.length === 3 && path[0] === 'customers' && path[2] === 'employees' && method === 'POST') {
    const customerId = idFrom(path[1])
    if (!customerId) return jsonError('Invalid record ID.', 400)
    const body = await readBody(request)
    if (!body) return jsonError('Invalid request body.', 400)
    const name = requiredString(body.name, 'Employee name', 160)
    if (!await customers.findOne({ _id: customerId, ownerId })) return jsonError('Employee name not found.', 404)
    const employee: EmployeeDocument = {
      _id: new ObjectId(),
      ownerId,
      customer_id: customerId,
      name,
      normalizedName: name.toLocaleLowerCase(),
      created_at: new Date(),
    }
    try {
      await employees.insertOne(employee)
    } catch (error) {
      if (isDuplicateKey(error)) return jsonError('That contact name is already saved for this employee name.', 409)
      throw error
    }
    return NextResponse.json({ employee: employeeDto(employee) }, { status: 201 })
  }

  if (path.length === 2 && path[0] === 'employees' && method === 'DELETE') {
    const id = idFrom(path[1])
    if (!id) return jsonError('Invalid record ID.', 400)
    const result = await employees.deleteOne({ _id: id, ownerId })
    if (!result.deletedCount) return jsonError('Employee not found.', 404)
    return NextResponse.json({ success: true })
  }

  if (path.length === 1 && path[0] === 'orders' && method === 'POST') {
    const body = await readBody(request)
    if (!body) return jsonError('Invalid request body.', 400)
    const customerId = typeof body.customer_id === 'string' ? idFrom(body.customer_id) : null
    if (!customerId) return jsonError('Choose a valid employee name.', 400)
    const employeeName = typeof body.employee_name === 'string' ? body.employee_name.trim() : ''
    const notes = typeof body.notes === 'string' ? body.notes.trim() : ''
    const quantity = body.quantity
    const now = new Date()
    const createdAt = body.order_date === undefined
      ? now
      : getLocalDateTimeForDate(typeof body.order_date === 'string' ? body.order_date : null, now)
    if (!createdAt) return jsonError('Provide a valid order date in YYYY-MM-DD format.', 400)
    if (quantity !== null && quantity !== undefined && (!Number.isInteger(quantity) || Number(quantity) < 1)) {
      return jsonError('Quantity must be a whole number greater than zero.', 400)
    }
    if (employeeName.length > 160) return jsonError('Employee name must be 160 characters or fewer.', 400)
    if (notes.length > 2000) return jsonError('Notes must be 2,000 characters or fewer.', 400)
    const customer = await customers.findOneAndUpdate(
      { _id: customerId, ownerId },
      { $inc: { orderCount: 1 } },
      { returnDocument: 'before' },
    )
    if (!customer) return jsonError('Employee name not found.', 404)
    const order: OrderDocument = {
      _id: new ObjectId(),
      ownerId,
      customer_id: customerId,
      customer_name: capitalizeFirst(customer.name),
      employee_name: employeeName || null,
      quantity: quantity === null || quantity === undefined ? null : Number(quantity),
      notes: notes || null,
      created_at: createdAt,
    }
    try {
      await orders.insertOne(order)
    } catch (error) {
      await customers.updateOne({ _id: customerId, ownerId }, { $inc: { orderCount: -1 } })
      throw error
    }
    return NextResponse.json({ order: orderDto(order) }, { status: 201 })
  }

  if (path.length === 1 && path[0] === 'orders' && method === 'DELETE') {
    const body = await readBody(request)
    if (!body || !Array.isArray(body.order_ids) || body.order_ids.length === 0 || body.order_ids.length > 100) {
      return jsonError('Choose between 1 and 100 orders to delete.', 400)
    }

    const ids: ObjectId[] = []
    for (const value of body.order_ids) {
      if (typeof value !== 'string') return jsonError('Invalid order ID.', 400)
      const id = idFrom(value)
      if (!id) return jsonError('Invalid order ID.', 400)
      ids.push(id)
    }

    const uniqueIds = [...new Map(ids.map((id) => [id.toHexString(), id])).values()]
    const deletedIds: string[] = []
    for (const id of uniqueIds) {
      const order = await orders.findOneAndDelete({ _id: id, ownerId })
      if (!order) continue
      await customers.updateOne({ _id: order.customer_id, ownerId }, { $inc: { orderCount: -1 } })
      deletedIds.push(id.toHexString())
    }

    return NextResponse.json({ success: true, deletedIds })
  }

  if (path.length === 2 && path[0] === 'orders' && method === 'PATCH') {
    const id = idFrom(path[1])
    if (!id) return jsonError('Invalid record ID.', 400)
    const body = await readBody(request)
    if (!body) return jsonError('Invalid request body.', 400)
    const customerId = typeof body.customer_id === 'string' ? idFrom(body.customer_id) : null
    if (!customerId) return jsonError('Choose a valid employee name.', 400)
    const quantity = body.quantity
    if (quantity !== null && (!Number.isInteger(quantity) || Number(quantity) < 1)) {
      return jsonError('Quantity must be a whole number greater than zero.', 400)
    }
    const employeeName = typeof body.employee_name === 'string' ? body.employee_name.trim() : ''
    const notes = typeof body.notes === 'string' ? body.notes.trim() : ''
    if (employeeName.length > 160) return jsonError('Employee name must be 160 characters or fewer.', 400)
    if (notes.length > 2000) return jsonError('Notes must be 2,000 characters or fewer.', 400)
    const originalOrder = await orders.findOne({ _id: id, ownerId })
    if (!originalOrder) return jsonError('Order not found.', 404)
    const isChangingCustomer = !originalOrder.customer_id.equals(customerId)
    const customer = isChangingCustomer
      ? await customers.findOneAndUpdate(
          { _id: customerId, ownerId },
          { $inc: { orderCount: 1 } },
          { returnDocument: 'before' },
        )
      : await customers.findOne({ _id: customerId, ownerId })
    if (!customer) return jsonError('Employee name not found.', 404)
    let result
    try {
      result = await orders.updateOne(
        { _id: id, ownerId, customer_id: originalOrder.customer_id },
        {
          $set: {
            customer_id: customerId,
            customer_name: capitalizeFirst(customer.name),
            employee_name: employeeName || null,
            quantity: quantity === null ? null : Number(quantity),
            notes: notes || null,
          },
        },
      )
    } catch (error) {
      if (isChangingCustomer) await customers.updateOne({ _id: customerId, ownerId }, { $inc: { orderCount: -1 } })
      throw error
    }
    if (!result.matchedCount) {
      if (isChangingCustomer) await customers.updateOne({ _id: customerId, ownerId }, { $inc: { orderCount: -1 } })
      if (!await orders.findOne({ _id: id, ownerId })) return jsonError('Order not found.', 404)
      return jsonError('This order changed while you were editing it. Reload and try again.', 409)
    }
    if (isChangingCustomer) {
      await customers.updateOne({ _id: originalOrder.customer_id, ownerId }, { $inc: { orderCount: -1 } })
    }
    return NextResponse.json({ success: true })
  }

  if (path.length === 2 && path[0] === 'orders' && method === 'DELETE') {
    const id = idFrom(path[1])
    if (!id) return jsonError('Invalid record ID.', 400)
    const order = await orders.findOneAndDelete({ _id: id, ownerId })
    if (!order) return jsonError('Order not found.', 404)
    await customers.updateOne({ _id: order.customer_id, ownerId }, { $inc: { orderCount: -1 } })
    return NextResponse.json({ success: true })
  }

  if (path.length === 1 && path[0] === 'settings' && method === 'PUT') {
    const body = await readBody(request)
    if (!body) return jsonError('Invalid request body.', 400)
    const businessName = requiredString(body.business_name, 'Business name', 160)
    const reportTitle = requiredString(body.report_title, 'Report title', 160)
    const businessAddress = typeof body.business_address === 'string' ? body.business_address.trim().slice(0, 400) : ''
    const businessPhone = typeof body.business_phone === 'string' ? body.business_phone.trim().slice(0, 40) : ''
    const updatedAt = new Date()
    const document = await settings.findOneAndUpdate(
      { ownerId },
      {
        $set: {
          business_name: businessName,
          business_address: businessAddress,
          business_phone: businessPhone,
          report_title: reportTitle,
          updated_at: updatedAt,
        },
        $setOnInsert: { _id: new ObjectId() },
      },
      { upsert: true, returnDocument: 'after' },
    )
    if (!document) throw new Error('Settings could not be saved.')
    return NextResponse.json({ settings: settingsDto(document) })
  }

  return null
}

export async function handleApiRequest(request: NextRequest, path: string[]) {
  const access = resolveApiAccess(path, request.method)
  if (access === 'not-found') return jsonError('API route not found.', 404)
  if (access === 'method-not-allowed') return methodNotAllowed()

  try {
    if (access === 'daily-summary') {
      const todayKey = getLocalDateKey(new Date())
      const todayStart = new Date(`${todayKey}T00:00:00.000+05:30`)
      const tomorrowStart = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000)
      const monthRange = getMonthlyReportDateRange(todayKey.slice(0, 7))
      if (!monthRange) throw new Error('Could not calculate the current report month.')

      const database = await getDatabase()
      const orders = database.collection<OrderDocument>('orders')
      const [clients, todayOrders, monthQuantityResult, recentOrders] = await Promise.all([
        database.collection<CustomerDocument>('customers')
          .find()
          .project<{ name: string }>({ _id: 0, name: 1 })
          .sort({ name: 1 })
          .toArray(),
        orders.find({ created_at: { $gte: todayStart, $lt: tomorrowStart } }).project<{
          _id: ObjectId
          customer_name: string
          quantity: number | null
          created_at: Date
        }>({
          _id: 1,
          customer_name: 1,
          quantity: 1,
          created_at: 1,
        }).sort({ created_at: -1, _id: -1 }).toArray(),
        orders.aggregate<{ _id: null; quantityTotal: number }>([
          { $match: { created_at: { $gte: monthRange.start, $lt: monthRange.end } } },
          { $group: { _id: null, quantityTotal: { $sum: { $ifNull: ['$quantity', 0] } } } },
        ]).toArray(),
        orders.find({ created_at: { $gte: monthRange.start, $lt: monthRange.end } }).project<{
          _id: ObjectId
          customer_name: string
          quantity: number | null
          created_at: Date
        }>({
          _id: 1,
          customer_name: 1,
          quantity: 1,
          created_at: 1,
        }).sort({ created_at: -1, _id: -1 }).toArray(),
      ])
      const todayQuantity = todayOrders.reduce((total, order) => total + (order.quantity ?? 0), 0)

      return NextResponse.json({
        clientCount: clients.length,
        clientNames: [...new Set(clients.map((client) => capitalizeFirst(client.name)))],
        todayQuantity,
        todayOrders: todayOrders.map((order) => ({
          id: order._id.toHexString(),
          customer_name: capitalizeFirst(order.customer_name),
          quantity: order.quantity,
          created_at: order.created_at.toISOString(),
        })),
        monthQuantity: monthQuantityResult[0]?.quantityTotal ?? 0,
        recentOrders: recentOrders.map((order) => ({
          id: order._id.toHexString(),
          customer_name: capitalizeFirst(order.customer_name),
          quantity: order.quantity,
          created_at: order.created_at.toISOString(),
        })),
      }, { headers: { 'Cache-Control': 'no-store' } })
    }

    if (access === 'monthly-report') {
      const searchParams = request.nextUrl.searchParams
      const monthValues = request.nextUrl.searchParams.getAll('month')
      const startDateValues = searchParams.getAll('startDate')
      const endDateValues = searchParams.getAll('endDate')
      let range: { start: Date; end: Date } | null
      if (monthValues.length === 1 && startDateValues.length === 0 && endDateValues.length === 0) {
        range = getMonthlyReportDateRange(monthValues[0])
        if (!range) return jsonError('Provide a valid report month in YYYY-MM format.', 400)
      } else if (monthValues.length === 0 && startDateValues.length === 1 && endDateValues.length === 1) {
        range = getLocalReportDateRange(startDateValues[0], endDateValues[0])
        if (!range) return jsonError('Provide valid dates in YYYY-MM-DD format with the start date on or before the end date.', 400)
      } else {
        return jsonError('Provide either one report month or one start date and end date.', 400)
      }

      const orders = await (await getDatabase()).collection<OrderDocument>('orders')
        .find({ created_at: { $gte: range.start, $lt: range.end } })
        .project<{ _id: ObjectId; customer_name: string; quantity: number | null; created_at: Date }>({
          _id: 1,
          customer_name: 1,
          quantity: 1,
          created_at: 1,
        })
        .sort({ created_at: 1, _id: 1 })
        .toArray()

      return NextResponse.json({
        orders: orders.map((order) => ({
          id: order._id.toHexString(),
          customer_name: capitalizeFirst(order.customer_name),
          quantity: order.quantity,
          created_at: order.created_at.toISOString(),
        })),
      }, { headers: { 'Cache-Control': 'no-store' } })
    }

    const database = await getDatabase()
    if (access === 'admin-auth') {
      const response = await handleAuth(request, path, database)
      if (response) return response
    }

    if (access === 'admin-data') {
      const user = await getAuthenticatedUser(request)
      if (!user) return jsonError('Sign in to continue.', 401)
      if (!canManageOrderData(user.role)) return jsonError('Administrator access is required.', 403)
      const response = await handleData(request, path, user, database)
      if (response) return response
    }

    return jsonError('API route not found.', 404)
  } catch (error) {
    if (error instanceof ValidationError) return jsonError(error.message, 400)
    console.error('API request failed:', error instanceof Error ? error.message : 'Unknown error')
    return jsonError('The server could not complete the request.', 500)
  }
}

export function methodNotAllowed() {
  return jsonError('Method not allowed.', 405)
}
