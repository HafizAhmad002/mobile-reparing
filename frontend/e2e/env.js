// Addresses and logins of the test copy of the site. None of this touches your own data.
import os from 'node:os'
import path from 'node:path'

export const DB_PORT = 27117
export const API = 'http://localhost:8001'
export const SITE = 'http://localhost:5174'
export const ADMIN_SITE = 'http://admin.localhost:5174' // the admin's own address, like a subdomain
export const ADMIN = { email: 'owner@example.com', password: 'test-owner-password-123' }
export const BACKEND_ENV = {
  MONGODB_URL: `mongodb://127.0.0.1:${DB_PORT}/?directConnection=true`,
  DB_NAME: 'fixpoint_e2e',
  SECRET_KEY: 'only-for-tests-0123456789-0123456789-0123456789',
  ADMIN_EMAIL: ADMIN.email,
  ADMIN_PASSWORD: ADMIN.password,
  ADMIN_AUTO_LOGIN: 'true',
  CORS_ORIGINS: `${SITE},${ADMIN_SITE}`,
  FRONTEND_URL: SITE,
  BACKEND_URL: API,
  UPLOAD_DIR: path.join(os.tmpdir(), 'fixpoint-e2e-uploads'),
  POSTCODE_LOOKUP: 'false',
  // Tests never send real email
  SMTP_HOST: '',
  SMTP_USER: '',
  SMTP_PASSWORD: '',
  MAIL_FROM: '',
}
