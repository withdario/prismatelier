// Shapes exchanged between the app and its Worker.

import type { Kind, Params } from './models'

export type GenStatus = 'waiting' | 'generating' | 'saving' | 'done' | 'failed'
export type MediaType = 'image' | 'video' | 'audio'

export interface Output {
  key: string
  type: MediaType
  mime: string
}

export interface Generation {
  id: string
  createdAt: number
  updatedAt: number
  modelId: string
  kind: Kind
  /** The user's own words, without the style sentence. */
  prompt: string
  /** Id of the chosen style, or null. */
  style: string | null
  params: Params
  refIds: string[]
  status: GenStatus
  error: string | null
  estimate: number | null
  credits: number | null
  outputs: Output[]
  /** Small preview of the first image; null until the app has made one. */
  thumbUrl: string | null
}

export interface Upload {
  id: string
  createdAt: number
  name: string
  mime: string
  size: number
  url: string
  thumbUrl: string | null
}

/** One control derived from a Kie input schema. */
export interface Field {
  name: string
  type: 'enum' | 'boolean' | 'number' | 'integer' | 'string'
  label: string
  options?: { value: string | number | boolean; label: string }[]
  min?: number
  max?: number
  step?: number
  defaultValue?: unknown
  required?: boolean
}

export interface Session {
  /** open: use the app; login: ask for the password; setup: no usable password is set, everything stays closed. */
  state: 'open' | 'login' | 'setup'
  demo: boolean
  /** True when the app runs without a login on this computer. */
  local: boolean
}

export interface CreditInfo {
  balance: number | null
  spent: number
  generations: number
}

export const fileUrl = (key: string) => `/files/${key}`
