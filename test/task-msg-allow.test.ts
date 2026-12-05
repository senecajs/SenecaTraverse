/* Copyright © 2026 Seneca Project Contributors, MIT License. */

import { describe, test } from 'node:test'
import assert from 'node:assert/strict'

import Traverse from '..'

import { makeSeneca } from './utils'

// `task_msg` is an arbitrary Seneca pattern; the allowlist closes the
// message-injection vector for untrusted `do:create` callers.
describe('Traverse: task_msg allowlist', () => {
  test('rejects a task_msg outside the allowlist', async () => {
    const seneca = makeSeneca().use(Traverse, {
      taskMsgAllow: ['aim:task,allowed:test'],
    })
    await seneca.ready()

    const res = await seneca.post('sys:traverse,on:run,do:create', {
      rootEntity: 'foo/x',
      rootEntityId: '1',
      taskMsg: 'sys:secret,do:exfiltrate',
    })

    assert.equal(res.ok, false)
    assert.equal(res.why, 'task-msg-not-allowed')

    // No run should have been created for a rejected pattern.
    const runs = await seneca.entity('sys/traverse').list$()
    assert.equal(runs.length, 0)
  })

  test('accepts a task_msg present in the allowlist', async () => {
    const seneca = makeSeneca().use(Traverse, {
      rootExecute: false,
      taskMsgAllow: ['aim:task,allowed:test'],
    })
    await seneca.ready()

    const res = await seneca.post('sys:traverse,on:run,do:create', {
      rootEntity: 'foo/x',
      rootEntityId: '1',
      taskMsg: 'aim:task,allowed:test',
    })

    assert.equal(res.ok, true)
    assert.equal(res.run.task_msg, 'aim:task,allowed:test')
  })

  test('empty allowlist (default) allows any task_msg', async () => {
    const seneca = makeSeneca().use(Traverse, { rootExecute: false })
    await seneca.ready()

    const res = await seneca.post('sys:traverse,on:run,do:create', {
      rootEntity: 'foo/x',
      rootEntityId: '1',
      taskMsg: 'anything:goes',
    })

    assert.equal(res.ok, true)
  })
})
