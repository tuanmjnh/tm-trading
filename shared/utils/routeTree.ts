import type { RouteTreeNode } from '#shared/types/rbac'
import { buildRouteTree as buildRouteTreeCore } from '@tuanmjnh/tm-core'

/** Re-typed for this app: the tree shape here is `RouteTreeNode`, the core only knows `SystemRoute`. */
export function buildRouteTree(flatRoutes: RouteTreeNode[]): RouteTreeNode[] {
  return buildRouteTreeCore(flatRoutes) as RouteTreeNode[]
}
