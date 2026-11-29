import type { H3Event } from 'h3'
import {
  canAccessApp as canAccessAppShared,
  hasCapability as hasCapabilityShared,
  isRootClaims as isRootGrant
} from '@tuanmjnh/tm-core'
import { CAPABILITIES, type Capability, SYSTEM_CAPABILITIES } from './permissions'
import { requireAuthPayload, type AuthPayload } from './request'

export function hasCapability(payload: AuthPayload, capability: Capability): boolean {
  if (!payload) return false
  // Root short-circuit + wildcard/exact/legacy-alias, from the shared evaluator.
  // The local copy of the alias table used to hold 3 entries against the hub's
  // 12, so a legacy grant opened a route here that the hub would have refused.
  return hasCapabilityShared(payload, capability)
}

export function hasAnyCapability(payload: AuthPayload, capabilities: Capability[]): boolean {
  return capabilities.some(c => hasCapability(payload, c))
}

export function hasAllCapabilities(payload: AuthPayload, capabilities: Capability[]): boolean {
  return capabilities.every(c => hasCapability(payload, c))
}

export function canAccessApp(payload: AuthPayload, targetAppId: string): boolean {
  // A `roles: ['root']` token was previously denied here while the hub allowed
  // it: the local check only read the wildcard.
  return canAccessAppShared(payload, targetAppId, payload?.appId)
}

export function isSystemApp(payload: AuthPayload): boolean {
  return payload.appId === (useRuntimeConfig().public.hubAppId as string) && permsIncludeWildcard(payload.permissions)
}

function permsIncludeWildcard(perms: string[]): boolean {
  return (perms || []).includes('*')
}

export function getAppCapabilities(payload: AuthPayload): Capability[] {
  if (!payload) return []
  return (payload.permissions || []).filter(p => 
    SYSTEM_CAPABILITIES.includes(p as Capability)
  ) as Capability[]
}

export function canAccessAllApps(payload: AuthPayload): boolean {
  if (!payload) return false
  return (payload.permissions || []).includes('*')
}

export function requireCapability(payload: AuthPayload | undefined, capability: Capability): void {
  if (!hasCapability(payload!, capability)) {
    throw createError({
      statusCode: 403,
      statusMessage: 'error.missingCapability',
      message: `Missing required capability: ${capability}`
    })
  }
}

export function isRoot(payload: AuthPayload | undefined): boolean {
  return isRootGrant(payload)
}

/** Hard delete (row delete in DB / external store) — root only. Admin may only toggle status / soft-delete. */
export function requireRoot(payload: AuthPayload | undefined): void {
  if (!isRoot(payload)) {
    throw createError({
      statusCode: 403,
      statusMessage: 'error.notRoot',
      message: 'Only root can perform this action'
    })
  }
}

export function requireAppAccess(payload: AuthPayload | undefined, targetAppId: string): void {
  if (!canAccessApp(payload!, targetAppId)) {
    throw createError({
      statusCode: 403,
      statusMessage: 'error.cannotAccessApp',
      message: `Access denied to application: ${targetAppId}`
    })
  }
}

export function requireSystemApp(payload: AuthPayload | undefined): void {
  if (!payload || payload.appId !== (useRuntimeConfig().public.hubAppId as string) || !(payload.permissions || []).includes('*')) {
    throw createError({
      statusCode: 403,
      statusMessage: 'error.forbidden',
      message: 'System application access required'
    })
  }
}

/**
 * Root-only guard, read from the event context.
 *
 * `requireOwnerId()` proves identity (someone is logged in); it does not prove
 * privilege. Endpoints that can spawn or stop background processes must call
 * this after it, otherwise any authenticated user can start a process on the
 * server (see docs/web-app/v4.2-operations-control-audit.md).
 */
export function requireRootEvent(event: H3Event): void {
  requireRoot((event.context as { auth?: AuthPayload }).auth)
}