/* Copyright © 2026 Seneca Project Contributors, MIT License. */

import { describe, test } from 'node:test'
import assert from 'node:assert/strict'

import Seneca from 'seneca'

import Traverse from '..'
const TraverseDoc = Traverse

describe('Traverse: load plugin', () => {
  test('load-plugin', async () => {
    assert.ok(null != TraverseDoc)

    const seneca = Seneca({ legacy: false })
      .test()
      .use('@seneca/entity')
      .use(Traverse)
    await seneca.ready()

    assert.ok(null != seneca.find_plugin('Traverse'))
  })
})
