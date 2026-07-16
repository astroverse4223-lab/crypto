import { createCipheriv, createDecipheriv, randomBytes, scryptSync, timingSafeEqual } from 'crypto'

/**
 * Cryptographic helpers used for the optional app password and for encrypting
 * data backups. Uses scrypt for key derivation and AES-256-GCM for encryption.
 */

const KEY_LEN = 32
const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1 }

export interface PasswordRecord {
  salt: string // hex
  hash: string // hex
}

export function hashPassword(password: string): PasswordRecord {
  const salt = randomBytes(16)
  const hash = scryptSync(password, salt, KEY_LEN, SCRYPT_PARAMS)
  return { salt: salt.toString('hex'), hash: hash.toString('hex') }
}

export function verifyPassword(password: string, record: PasswordRecord): boolean {
  try {
    const salt = Buffer.from(record.salt, 'hex')
    const expected = Buffer.from(record.hash, 'hex')
    const actual = scryptSync(password, salt, KEY_LEN, SCRYPT_PARAMS)
    return actual.length === expected.length && timingSafeEqual(actual, expected)
  } catch {
    return false
  }
}

function deriveKey(password: string, salt: Buffer): Buffer {
  return scryptSync(password, salt, KEY_LEN, SCRYPT_PARAMS)
}

export interface EncryptedBlob {
  v: 1
  salt: string
  iv: string
  tag: string
  data: string
}

export function encryptString(plaintext: string, password: string): EncryptedBlob {
  const salt = randomBytes(16)
  const iv = randomBytes(12)
  const key = deriveKey(password, salt)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return {
    v: 1,
    salt: salt.toString('hex'),
    iv: iv.toString('hex'),
    tag: tag.toString('hex'),
    data: encrypted.toString('base64')
  }
}

export function decryptString(blob: EncryptedBlob, password: string): string {
  const salt = Buffer.from(blob.salt, 'hex')
  const iv = Buffer.from(blob.iv, 'hex')
  const tag = Buffer.from(blob.tag, 'hex')
  const key = deriveKey(password, salt)
  const decipher = createDecipheriv('aes-256-gcm', key, iv)
  decipher.setAuthTag(tag)
  return Buffer.concat([decipher.update(Buffer.from(blob.data, 'base64')), decipher.final()]).toString('utf8')
}
