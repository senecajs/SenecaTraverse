/* Copyright © 2026 Seneca Project Contributors, MIT License. */

import { describe, test } from 'node:test'
import assert from 'node:assert/strict'

import Traverse from '..'

import { makeSeneca, waitFor } from './utils'

describe('Traverse: atomic rollback', () => {
  test('run-completes', async () => {
    const seneca = makeSeneca()
      .use(Traverse, {
        relations: { parental: [['foo/s0', 'foo/s1']] },
      })
      .message('aim:task,run:test', async function (this: any, msg: any) {
        const taskEnt = msg.task
        await this.post('sys:traverse,on:task,do:complete', {
          taskId: taskEnt.id,
        })
        return { ok: true }
      })

    await seneca.ready()

    await seneca.entity('foo/s1').save$({ s0_id: 'root1' })

    const createRes = await seneca.post('sys:traverse,on:run,do:create', {
      rootEntity: 'foo/s0',
      rootEntityId: 'root1',
      taskMsg: 'aim:task,run:test',
    })

    assert.equal(createRes.ok, true)
    assert.equal(createRes.tasksCreated, 2) // root + child
    assert.equal(createRes.tasksFailed, 0)

    await seneca.post('sys:traverse,on:run,do:start', {
      runId: createRes.run.id,
    })

    const run = await waitFor(
      () => seneca.entity('sys/traverse').load$(createRes.run.id),
      (r: any) => r.status === 'completed',
    )
    assert.equal(run.status, 'completed')
  })

  test('stop-halts-the-run', async () => {
    // A stop mid-run halts dispatch: not every task runs and the run ends
    // 'stopped', not 'completed'. Hold the first task inside its handler until
    // the stop has landed — no timing race for the chain to lose.
    const dispatched: string[] = []

    let firstDispatched!: () => void
    const firstSeen = new Promise<void>((r) => (firstDispatched = r))
    let releaseFirst!: () => void
    const gate = new Promise<void>((r) => (releaseFirst = r))

    const seneca = makeSeneca()
      .use(Traverse, {
        relations: {
          parental: [
            ['foo/d0', 'foo/d1'],
            ['foo/d1', 'foo/d2'],
            ['foo/d2', 'foo/d3'],
          ],
        },
      })
      .message('aim:task,stop:test', async function (this: any, msg: any) {
        dispatched.push(msg.task.child_canon)
        // Block the first task until the test has posted do:stop, so the chain
        // cannot advance to completion before the stop is observed.
        if (dispatched.length === 1) {
          firstDispatched()
          await gate
        }
        await this.post('sys:traverse,on:task,do:complete', {
          taskId: msg.task.id,
        })
        return { ok: true }
      })

    await seneca.ready()

    const d1 = await seneca.entity('foo/d1').save$({ d0_id: 'root3' })
    const d2 = await seneca.entity('foo/d2').save$({ d1_id: d1.id })
    await seneca.entity('foo/d3').save$({ d2_id: d2.id })

    const createRes = await seneca.post('sys:traverse,on:run,do:create', {
      rootEntity: 'foo/d0',
      rootEntityId: 'root3',
      taskMsg: 'aim:task,stop:test',
    })

    assert.equal(createRes.tasksCreated, 4) // root + d1 + d2 + d3

    seneca.post('sys:traverse,on:run,do:start', { runId: createRes.run.id })

    // Stop while the first task is held in its handler.
    await firstSeen
    await seneca.post('sys:traverse,on:run,do:stop', {
      runId: createRes.run.id,
    })
    releaseFirst()

    // The released task completes; dispatchNext sees a stopped run and does not
    // chain the next one.
    const run = await waitFor(
      () => seneca.entity('sys/traverse').load$(createRes.run.id),
      (r: any) => r.completed_tasks >= 1,
    )
    assert.equal(run.status, 'stopped')
    assert.ok(dispatched.length < 4)
  })

  test('create-run-rolls-back-all-on-partial-failure', async () => {
    // Force one task save to fail; rollback must remove every created task AND
    // the run, returning ok:false with the failure count.
    const seneca = makeSeneca({ quiet: true })
      .use(Traverse, {
        rootExecute: false,
        relations: {
          parental: [
            ['foo/m0', 'foo/m1'],
            ['foo/m0', 'foo/m2'],
          ],
        },
      })
      .message('aim:task,rollback:fail', async function () {
        return { ok: true }
      })

    await seneca.ready()

    seneca.add(
      'sys:entity,cmd:save,name:traversetask',
      function (this: any, msg: any, reply: any) {
        if (msg.ent && msg.ent.child_canon === 'foo/m2') {
          return reply(new Error('forced-save-failure'))
        }
        return this.prior(msg, reply)
      },
    )

    await seneca.entity('foo/m1').save$({ m0_id: 'root5' })
    await seneca.entity('foo/m2').save$({ m0_id: 'root5' })

    const createRes = await seneca.post('sys:traverse,on:run,do:create', {
      rootEntity: 'foo/m0',
      rootEntityId: 'root5',
      taskMsg: 'aim:task,rollback:fail',
    })

    assert.equal(createRes.ok, false)
    assert.equal(createRes.why, 'task-create-failed')
    assert.equal(createRes.tasksCreated, 0)
    assert.equal(createRes.tasksFailed, 1)

    const runs = await seneca.entity('sys/traverse').list$({})
    assert.equal(runs.length, 0)

    const leaked = await seneca.entity('sys/traversetask').list$({})
    assert.equal(leaked.length, 0)
  })

  test('create-run-no-leaked-tasks-on-success', async () => {
    const seneca = makeSeneca()
      .use(Traverse, {
        relations: {
          parental: [
            ['foo/a0', 'foo/a1'],
            ['foo/a0', 'foo/a2'],
          ],
        },
      })
      .message('aim:task,rollback:test', async function (this: any, msg: any) {
        const taskEnt = msg.task
        await this.post('sys:traverse,on:task,do:complete', {
          taskId: taskEnt.id,
        })
        return { ok: true }
      })

    await seneca.ready()

    await seneca.entity('foo/a1').save$({ a0_id: 'root4' })
    await seneca.entity('foo/a2').save$({ a0_id: 'root4' })

    const createRes = await seneca.post('sys:traverse,on:run,do:create', {
      rootEntity: 'foo/a0',
      rootEntityId: 'root4',
      taskMsg: 'aim:task,rollback:test',
    })

    assert.equal(createRes.ok, true)
    assert.equal(createRes.tasksFailed, 0)
    assert.equal(createRes.tasksCreated, 3) // root + 2 children
    assert.equal(createRes.run.total_tasks, 3)

    const allTasks = await seneca
      .entity('sys/traversetask')
      .list$({ run_id: createRes.run.id })
    assert.equal(allTasks.length, 3)
  })
})
