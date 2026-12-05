"use strict";
/* Copyright © 2026 Seneca Project Contributors, MIT License. */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const node_test_1 = require("node:test");
const strict_1 = __importDefault(require("node:assert/strict"));
const seneca_1 = __importDefault(require("seneca"));
const __1 = __importDefault(require(".."));
const TraverseDoc = __1.default;
(0, node_test_1.describe)('Traverse: load plugin', () => {
    (0, node_test_1.test)('load-plugin', async () => {
        strict_1.default.ok(null != TraverseDoc);
        const seneca = (0, seneca_1.default)({ legacy: false })
            .test()
            .use('@seneca/entity')
            .use(__1.default);
        await seneca.ready();
        strict_1.default.ok(null != seneca.find_plugin('Traverse'));
    });
});
//# sourceMappingURL=load-plugin.test.js.map