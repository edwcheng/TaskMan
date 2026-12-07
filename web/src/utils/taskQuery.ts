import type { TaskQuery, TaskSort } from '../api/types'
import { TASK_PRIORITIES, TASK_STATUSES } from './taskMeta'

// Task list filters live in the URL query string (PLAN.md section 12): the
// view parses the query, fetches, and re-renders on query change, which gives
// shareable links and a working back button.

// vue-router query values: scalars or arrays (repeated status/priority).
export type RouteQueryValue = string | number | null | undefined | (string | null)[]
export type RouteQuery = Record<string, RouteQueryValue>

const SORTS: readonly TaskSort[] = ['activity', 'created', 'due', 'priority']

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

// Arrays are not valid scalars; treat them as "not set" for scalar filters.
function scalar(value: RouteQueryValue): string | number | null | undefined {
  return Array.isArray(value) ? undefined : value
}

function firstValue(value: RouteQueryValue): string | null {
  const item = scalar(value)

  if (item === null || item === undefined) return null

  const text = String(item).trim()

  return text === '' ? null : text
}

function values(value: RouteQueryValue): string[] {
  const list = Array.isArray(value) ? value : [value]

  return list
    .map((item) => (item === null || item === undefined ? '' : String(item).trim()))
    .filter((item) => item !== '')
}

function onlyAllowed<T extends string>(list: string[], allowed: readonly T[]): T[] {
  return list.filter((item): item is T => allowed.includes(item as T))
}

function parsePage(value: string | null): number {
  const parsed = Number(value)

  return Number.isInteger(parsed) && parsed >= 1 ? parsed : 1
}

function parsePageSize(value: string | null): number {
  if (value === null) return 25

  const parsed = Number(value)

  if (!Number.isInteger(parsed)) return 25

  return Math.min(100, Math.max(1, parsed))
}

export function defaultTaskQuery(): TaskQuery {
  return {
    status: [],
    priority: [],
    assigneeId: null,
    authorId: null,
    tag: '',
    q: '',
    dueBefore: null,
    dueAfter: null,
    overdue: false,
    page: 1,
    pageSize: 25,
    sort: 'activity',
  }
}

export function parseTaskQuery(query: RouteQuery): TaskQuery {
  const defaults = defaultTaskQuery()

  const status = onlyAllowed(values(query.status), TASK_STATUSES)
  const priority = onlyAllowed(values(query.priority), TASK_PRIORITIES)
  const assigneeId = firstValue(query.assigneeId)
  const authorId = firstValue(query.authorId)
  const sort = firstValue(query.sort)
  const dueBefore = firstValue(scalar(query.dueBefore))
  const dueAfter = firstValue(scalar(query.dueAfter))

  return {
    status,
    priority,
    assigneeId: assigneeId !== null ? assigneeId : null,
    authorId: authorId !== null ? authorId : null,
    tag: firstValue(scalar(query.tag)) ?? defaults.tag,
    q: firstValue(scalar(query.q)) ?? defaults.q,
    dueBefore: dueBefore !== null && DATE_PATTERN.test(dueBefore) ? dueBefore : null,
    dueAfter: dueAfter !== null && DATE_PATTERN.test(dueAfter) ? dueAfter : null,
    overdue: firstValue(scalar(query.overdue)) === 'true',
    page: parsePage(firstValue(scalar(query.page))),
    pageSize: parsePageSize(firstValue(scalar(query.pageSize))),
    sort: SORTS.includes(sort as TaskSort) ? (sort as TaskSort) : defaults.sort,
  }
}

// Serialize back to router query params, omitting defaults so URLs stay short.
export function taskQueryToRouteQuery(query: TaskQuery): RouteQuery {
  const route: RouteQuery = {}

  if (query.status.length > 0) route.status = query.status
  if (query.priority.length > 0) route.priority = query.priority
  if (query.assigneeId !== null) route.assigneeId = query.assigneeId
  if (query.authorId !== null) route.authorId = query.authorId
  if (query.tag !== '') route.tag = query.tag
  if (query.q !== '') route.q = query.q
  if (query.dueBefore !== null) route.dueBefore = query.dueBefore
  if (query.dueAfter !== null) route.dueAfter = query.dueAfter
  if (query.overdue) route.overdue = 'true'
  if (query.page > 1) route.page = String(query.page)
  if (query.pageSize !== 25) route.pageSize = String(query.pageSize)
  if (query.sort !== 'activity') route.sort = query.sort

  return route
}
