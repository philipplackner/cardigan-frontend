import { describe, expect, it } from 'vitest'
import { DataError } from '@/core/api/DataError'
import type { AuthFailure } from '../types'
import { authFailureFrom } from './authFailure'

const used = (field: string) => ({ field, code: 'ALREADY_USED' })

describe('authFailureFrom', () => {
  // tests.md: web-auth-connect C09
  it.each<{
    name: string
    error: DataError
    logIn?: AuthFailure
    register?: AuthFailure
  }>([
    {
      name: '401 INVALID_CREDENTIALS',
      error: new DataError('unauthorized', {
        status: 401,
        code: 'INVALID_CREDENTIALS',
      }),
      logIn: { kind: 'invalidCredentials' },
      register: { kind: 'other' },
    },
    {
      name: '401 UNAUTHENTICATED',
      error: new DataError('unauthorized', {
        status: 401,
        code: 'UNAUTHENTICATED',
      }),
      logIn: { kind: 'other' },
    },
    {
      name: '400 INVALID_CREDENTIALS',
      error: new DataError('badRequest', {
        status: 400,
        code: 'INVALID_CREDENTIALS',
      }),
      logIn: { kind: 'other' },
    },
    {
      name: '409 with email/ALREADY_USED',
      error: new DataError('conflict', {
        status: 409,
        code: 'CONFLICT',
        fieldErrors: [used('email')],
      }),
      logIn: { kind: 'other' },
      register: { kind: 'emailUsed' },
    },
    {
      name: '409 with email/ALREADY_USED after another field error',
      error: new DataError('conflict', {
        status: 409,
        code: 'CONFLICT',
        fieldErrors: [used('name'), used('email')],
      }),
      register: { kind: 'emailUsed' },
    },
    {
      name: '409 with name/ALREADY_USED',
      error: new DataError('conflict', {
        status: 409,
        code: 'CONFLICT',
        fieldErrors: [used('name')],
      }),
      register: { kind: 'other' },
    },
    {
      name: '409 with email/TOO_LONG',
      error: new DataError('conflict', {
        status: 409,
        code: 'CONFLICT',
        fieldErrors: [{ field: 'email', code: 'TOO_LONG' }],
      }),
      register: { kind: 'other' },
    },
    {
      name: '400 with email/ALREADY_USED',
      error: new DataError('badRequest', {
        status: 400,
        code: 'SOMETHING_NEW',
        fieldErrors: [used('email')],
      }),
      register: { kind: 'other' },
    },
    {
      name: '429 with a wait',
      error: new DataError('tooManyRequests', {
        status: 429,
        code: 'RATE_LIMITED',
        retryAfterSeconds: 12,
      }),
      logIn: { kind: 'rateLimited', retryAfterSeconds: 12 },
      register: { kind: 'rateLimited', retryAfterSeconds: 12 },
    },
    {
      name: '400 VALIDATION_FAILED',
      error: new DataError('badRequest', {
        status: 400,
        code: 'VALIDATION_FAILED',
        fieldErrors: [
          { field: 'password', code: 'TOO_SHORT', min: 12 },
          { field: 'email', code: 'INVALID_FORMAT' },
        ],
      }),
      logIn: {
        kind: 'invalidFields',
        fields: [
          { field: 'password', code: 'TOO_SHORT', min: 12 },
          { field: 'email', code: 'INVALID_FORMAT' },
        ],
      },
      register: {
        kind: 'invalidFields',
        fields: [
          { field: 'password', code: 'TOO_SHORT', min: 12 },
          { field: 'email', code: 'INVALID_FORMAT' },
        ],
      },
    },
    {
      name: '400 MALFORMED_REQUEST',
      error: new DataError('badRequest', {
        status: 400,
        code: 'MALFORMED_REQUEST',
      }),
      logIn: { kind: 'other' },
      register: { kind: 'other' },
    },
    {
      name: '503',
      error: new DataError('server', { status: 503 }),
      logIn: { kind: 'other' },
      register: { kind: 'other' },
    },
    {
      name: 'a network error',
      error: new DataError('network'),
      logIn: { kind: 'other' },
      register: { kind: 'other' },
    },
    {
      name: 'a timeout',
      error: new DataError('timeout'),
      logIn: { kind: 'other' },
      register: { kind: 'other' },
    },
    {
      name: 'a response that breaks the contract',
      error: new DataError('serialization'),
      logIn: { kind: 'other' },
      register: { kind: 'other' },
    },
  ])('maps $name', ({ error, logIn, register }) => {
    if (logIn) expect(authFailureFrom(error, 'logIn')).toEqual(logIn)
    if (register) expect(authFailureFrom(error, 'register')).toEqual(register)
  })

  // tests.md: web-auth-connect C10
  it.each([
    { name: 'an Error', error: new Error('x') },
    { name: 'undefined', error: undefined },
    { name: 'a string', error: 'text' },
    {
      name: 'a plain object',
      error: { status: 401, code: 'INVALID_CREDENTIALS' },
    },
  ])('maps $name to the general failure', ({ error }) => {
    expect(authFailureFrom(error, 'logIn')).toEqual({ kind: 'other' })
    expect(authFailureFrom(error, 'register')).toEqual({ kind: 'other' })
  })
})
