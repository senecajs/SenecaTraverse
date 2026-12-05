"use strict";
/* Copyright © 2026 Seneca Project Contributors, MIT License. */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const node_test_1 = require("node:test");
const strict_1 = __importDefault(require("node:assert/strict"));
const __1 = __importDefault(require(".."));
const utils_1 = require("./utils");
// `task_msg` is an arbitrary Seneca pattern; the allowlist closes the
// message-injection vector for untrusted `do:create` callers.
(0, node_test_1.describe)('Traverse: task_msg allowlist', () => {
    (0, node_test_1.test)('rejects a task_msg outside the allowlist', async () => {
        const seneca = (0, utils_1.makeSeneca)().use(__1.default, {
            taskMsgAllow: ['aim:task,allowed:test'],
        });
        await seneca.ready();
        const res = await seneca.post('sys:traverse,on:run,do:create', {
            rootEntity: 'foo/x',
            rootEntityId: '1',
            taskMsg: 'sys:secret,do:exfiltrate',
        });
        strict_1.default.equal(res.ok, false);
        strict_1.default.equal(res.why, 'task-msg-not-allowed');
        // No run should have been created for a rejected pattern.
        const runs = await seneca.entity('sys/traverse').list$();
        strict_1.default.equal(runs.length, 0);
    });
    (0, node_test_1.test)('accepts a task_msg present in the allowlist', async () => {
        const seneca = (0, utils_1.makeSeneca)().use(__1.default, {
            rootExecute: false,
            taskMsgAllow: ['aim:task,allowed:test'],
        });
        await seneca.ready();
        const res = await seneca.post('sys:traverse,on:run,do:create', {
            rootEntity: 'foo/x',
            rootEntityId: '1',
            taskMsg: 'aim:task,allowed:test',
        });
        strict_1.default.equal(res.ok, true);
        strict_1.default.equal(res.run.task_msg, 'aim:task,allowed:test');
    });
    (0, node_test_1.test)('empty allowlist (default) allows any task_msg', async () => {
        const seneca = (0, utils_1.makeSeneca)().use(__1.default, { rootExecute: false });
        await seneca.ready();
        const res = await seneca.post('sys:traverse,on:run,do:create', {
            rootEntity: 'foo/x',
            rootEntityId: '1',
            taskMsg: 'anything:goes',
        });
        strict_1.default.equal(res.ok, true);
    });
});
//# sourceMappingURL=task-msg-allow.test.js.map