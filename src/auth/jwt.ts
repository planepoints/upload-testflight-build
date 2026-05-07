import {createSign} from 'crypto'

export function generateJwt(
  issuerId: string,
  apiKeyId: string,
  apiPrivateKey: string,
  ttlSeconds = 600
): string {
  const header = {
    alg: 'ES256',
    kid: apiKeyId,
    typ: 'JWT'
  }

  const now = Math.floor(Date.now() / 1000)

  const payload = {
    iss: issuerId,
    aud: 'appstoreconnect-v1',
    iat: now - 60,
    exp: now + ttlSeconds
  }

  const encodedHeader = Buffer.from(JSON.stringify(header)).toString(
    'base64url'
  )
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString(
    'base64url'
  )
  const signingInput = `${encodedHeader}.${encodedPayload}`

  const signer = createSign('SHA256')
  signer.update(signingInput)
  signer.end()
  const signature = signer.sign({
    key: apiPrivateKey,
    dsaEncoding: 'ieee-p1363'
  })

  const encodedSignature = Buffer.from(signature).toString('base64url')
  return `${signingInput}.${encodedSignature}`
}

/**
 * A function that returns a currently-valid App Store Connect JWT.
 *
 * App Store Connect JWTs have a maximum lifetime of 20 minutes (we mint with
 * a 10-minute TTL by default), and post-upload polling routinely runs longer
 * than that. Long-running operations should call a TokenProvider before each
 * HTTP request rather than capturing a single token at the start of the run.
 */
export type TokenProvider = () => string

/**
 * Build a TokenProvider that lazily mints a new JWT whenever the cached one
 * is within `refreshSafetyMarginSeconds` of expiry. The same credentials are
 * used for every refresh — only the iat/exp claims change.
 */
export function createTokenProvider(
  issuerId: string,
  apiKeyId: string,
  apiPrivateKey: string,
  ttlSeconds = 600,
  refreshSafetyMarginSeconds = 60
): TokenProvider {
  let cachedToken: string | undefined
  let cachedExpiresAt = 0

  return () => {
    const now = Math.floor(Date.now() / 1000)
    if (!cachedToken || now >= cachedExpiresAt - refreshSafetyMarginSeconds) {
      cachedToken = generateJwt(issuerId, apiKeyId, apiPrivateKey, ttlSeconds)
      cachedExpiresAt = now + ttlSeconds
    }
    return cachedToken
  }
}
