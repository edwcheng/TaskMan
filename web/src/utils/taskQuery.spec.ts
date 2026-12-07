import { describe, expect, it } from 'vitest'
import { defaultTaskQuery, parseTaskQuery, taskQueryToRouteQuery } from './taskQuery'

describe('parseTaskQuery', () => {
  it('returns defaults for an empty query', () => {
    expect(parseTaskQuery({})).toEqual(defaultTaskQuery())
  })

  it('parses repeated status and priority values', () => {
    const query = parseTaskQuery({
      status: ['Open', 'InProgress'],
      priority: ['High', 'Urgent'],
    })

    expect(query.status).toEqual(['Open', 'InProgress'])
    expect(query.priority).toEqual(['High', 'Urgent'])
  })

  it('drops values outside the allowed sets', () => {
    const query = parseTaskQuery({
      status: ['Open', 'Bogus'],
      priority: ['Nope'],
    })

    expect(query.status).toEqual(['Open'])
    expect(query.priority).toEqual([])
  })

  it('parses scalar filters, dates, and overdue', () => {
    const query = parseTaskQuery({
      assigneeId: 'me',
      authorId: 'user-1',
      tag: 'release',
      q: 'login bug',
      dueBefore: '2026-12-31',
      dueAfter: '2026-01-01',
      overdue: 'true',
      page: '3',
      pageSize: '50',
      sort: 'due',
    })

    expect(query.assigneeId).toBe('me')
    expect(query.authorId).toBe('user-1')
    expect(query.tag).toBe('release')
    expect(query.q).toBe('login bug')
    expect(query.dueBefore).toBe('2026-12-31')
    expect(query.dueAfter).toBe('2026-01-01')
    expect(query.overdue).toBe(true)
    expect(query.page).toBe(3)
    expect(query.pageSize).toBe(50)
    expect(query.sort).toBe('due')
  })

  it('rejects malformed dates and sorts, keeps defaults for bad pages', () => {
    const query = parseTaskQuery({
      dueBefore: '31-12-2026',
      sort: 'sideways',
      page: 'zero',
      pageSize: 'not-a-number',
    })

    expect(query.dueBefore).toBeNull()
    expect(query.sort).toBe('activity')
    expect(query.page).toBe(1)
    expect(query.pageSize).toBe(25)
  })

  it('clamps page size to the server maximum', () => {
    const query = parseTaskQuery({ pageSize: '500' })

    expect(query.pageSize).toBe(100)
  })

  it('ignores array values for scalar filters', () => {
    const query = parseTaskQuery({ tag: ['a', 'b'], overdue: ['true'] })

    expect(query.tag).toBe('')
    expect(query.overdue).toBe(false)
  })
})

describe('taskQueryToRouteQuery', () => {
  it('omits defaults to keep URLs short', () => {
    expect(taskQueryToRouteQuery(defaultTaskQuery())).toEqual({})
  })

  it('serializes every non-default filter', () => {
    const route = taskQueryToRouteQuery({
      status: ['Open'],
      priority: ['High'],
      assigneeId: 'me',
      authorId: null,
      tag: 'release',
      q: 'search',
      dueBefore: '2026-12-31',
      dueAfter: null,
      overdue: true,
      page: 2,
      pageSize: 50,
      sort: 'due',
    })

    expect(route).toEqual({
      status: ['Open'],
      priority: ['High'],
      assigneeId: 'me',
      tag: 'release',
      q: 'search',
      dueBefore: '2026-12-31',
      overdue: 'true',
      page: '2',
      pageSize: '50',
      sort: 'due',
    })
  })

  it('round-trips parse and serialize', () => {
    const route = {
      status: ['Open', 'OnHold'],
      assigneeId: 'me',
      overdue: 'true',
      page: '2',
      pageSize: '50',
      sort: 'priority',
    }

    expect(taskQueryToRouteQuery(parseTaskQuery(route))).toEqual(route)
  })
})
