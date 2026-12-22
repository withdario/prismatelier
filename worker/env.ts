export interface Env {
  DB: D1Database
  FILES: R2Bucket
  /** Secret: your key from kie.ai. */
  KIE_API_KEY?: string
  /** Secret: the login password. Required as soon as the app is not on your own computer. */
  APP_PASSWORD?: string
  /** '1' is set by `npm start` and `npm run demo` only: no login for requests to localhost. */
  LOCAL?: string
  /** '1' in the demo: results come from the fake Kie server in demo/. */
  DEMO?: string
  /** Other addresses for the Kie API, used by the demo. */
  KIE_API_BASE?: string
  KIE_UPLOAD_BASE?: string
}

/** An error with the HTTP status the API should answer with. */
export class HttpError extends Error {
  status: 400 | 401 | 403 | 404 | 413 | 429 | 502 | 503
  constructor(message: string, status: HttpError['status']) {
    super(message)
    this.status = status
  }
}
