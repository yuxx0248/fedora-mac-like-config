const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const path = process.argv[2];
let code = fs.readFileSync(path, 'utf8').replace(/^import .*;\n/gm, '')
    .replace('export default class FullscreenWorkspace extends Extension', 'class FullscreenWorkspace extends Extension');
code += '\nthis.FullscreenWorkspace = FullscreenWorkspace;';
let nextId = 0;
const pending = new Map();
const GLib = {PRIORITY_DEFAULT_IDLE: 0, SOURCE_REMOVE: false,
    idle_add: (_priority, callback) => { pending.set(++nextId, callback); return nextId; },
    source_remove: id => pending.delete(id)};
const Meta = {WindowType: {NORMAL: 0, DIALOG: 1}};
const manager = {workspaces: [], active: null,
    get_workspace_by_index(i) { return this.workspaces[i]; },
    get_active_workspace() { return this.active; },
    append_new_workspace() { const ws = workspace(); this.workspaces.push(ws); return ws; },
    reorder_workspace(ws, index) { this.workspaces.splice(this.workspaces.indexOf(ws), 1); this.workspaces.splice(index, 0, ws); }};
let callback, created;
const global = {workspace_manager: manager, get_current_time: () => 123, get_window_actors: () => [],
    display: {connect: (_signal, cb) => { created = cb; return 2; }, disconnect: () => { created = null; }},
    window_manager: {connect: (_signal, cb) => { callback = cb; return 1; }, disconnect: () => { callback = null; }}};
const context = {GLib, Meta, global, console: {log() {}}, Extension: class {}};
vm.runInNewContext(code, context);
function workspace() { return {windows: [], list_windows() { return this.windows; },
    index() { return manager.workspaces.indexOf(this); },
    activate_with_focus(win) { this.focus = win; manager.active = this; }}; }
function window(ws, options = {}) { const signals = new Map(); let signalId = 0; const w = {
    connect(name, fn) { const id = ++signalId; signals.set(id, {name, fn}); return id; },
    disconnect(id) { signals.delete(id); },
    setFullscreen() { options.fullscreen = true; for (const s of signals.values()) if (s.name === "notify::fullscreen") s.fn(); },
    setMinimized(value) { this.minimized = value; for (const s of signals.values()) if (s.name === "notify::minimized") s.fn(); },
    minimized: !!options.minimized,
    get_pid: () => 42, get_wm_class: () => options.wmClass ?? null, get_wm_class_instance: () => options.instance ?? null,
    get_gtk_application_id: () => options.appId ?? null,
    get_window_type: () => options.type ?? 0, get_transient_for: () => options.transient ?? null,
    is_on_all_workspaces: () => !!options.sticky, is_fullscreen: () => !!options.fullscreen,
    get_workspace: () => ws, change_workspace(target) { ws.windows = ws.windows.filter(x => x !== w); target.windows.push(w); ws = target; for (const s of signals.values()) if (s.name === "workspace-changed") s.fn(); }};
    ws.windows.push(w); return w; }
function flush() { while (pending.size) { const jobs = [...pending.values()]; pending.clear(); jobs.forEach(fn => fn()); } }
function map(win) { created(null, win); callback(null, {get_meta_window: () => win}); flush(); }
function setup() { const first = workspace(), source = workspace(); manager.workspaces = [first, source]; manager.active = source; return {first, source}; }
const extension = new context.FullscreenWorkspace(); extension.enable();
{
    const {source} = setup(); const sibling = window(source), fullscreen = window(source);
    created(null, fullscreen); fullscreen.setFullscreen(); flush();
    const right = manager.workspaces[manager.workspaces.indexOf(source) + 1];
    assert.strictEqual(fullscreen.get_workspace(), right); assert.strictEqual(sibling.get_workspace(), source);
    assert.strictEqual(manager.active, right); assert.strictEqual(right.focus, fullscreen);
    assert.strictEqual(manager.workspaces.indexOf(right), manager.workspaces.indexOf(source) + 1);
}
{
    const {source} = setup(); const fullscreen = window(source);
    created(null, fullscreen); fullscreen.setFullscreen(); flush();
    assert.strictEqual(manager.workspaces.length, 2); assert.strictEqual(fullscreen.get_workspace(), source);
}
{
    const {source} = setup(); const fullscreen = window(source); created(null, fullscreen); fullscreen.setFullscreen(); flush();
    for (const options of [{type: 1}, {transient: {}}, {sticky: true},
        {wmClass: 'Handy'}, {instance: 'handy'}, {appId: 'com.pais.handy'},
        {wmClass: 'Ulauncher'}, {instance: 'ulauncher'}, {appId: 'net.launchpad.ulauncher'},
        {wmClass: 'io.github.bugaevc.wl-clipboard'}, {instance: 'io.github.bugaevc.wl-clipboard'},
        {appId: 'io.github.bugaevc.wl-clipboard'}]) {
        const companion = window(source, options); map(companion);
        assert.strictEqual(companion.get_workspace(), source);
        assert.strictEqual(fullscreen.get_workspace(), source);
    }
    assert.strictEqual(manager.workspaces.length, 2);
}
{
    const {source} = setup(); const fullscreen = window(source, {fullscreen: true, minimized: true});
    const companion = window(source); map(companion);
    assert.strictEqual(companion.get_workspace(), source); assert.strictEqual(manager.workspaces.length, 2);
}
{
    const {source} = setup(); const fullscreen = window(source, {fullscreen: true});
    const newcomer = window(source); map(newcomer);
    const right = manager.workspaces[manager.workspaces.indexOf(source) + 1];
    assert.strictEqual(newcomer.get_workspace(), right); assert.strictEqual(manager.active, right);
    assert.strictEqual(right.focus, newcomer);
}
{
    const {first, source} = setup(); const fullscreen = window(source, {fullscreen: true});
    const newcomer = window(first); created(null, newcomer); callback(null, {get_meta_window: () => newcomer});
    newcomer.change_workspace(source); flush();
    const right = manager.workspaces[manager.workspaces.indexOf(source) + 1];
    assert.strictEqual(newcomer.get_workspace(), right); assert.strictEqual(manager.active, right);
}
{
    const {first, source} = setup(); const sibling = window(source), fullscreen = window(source);
    manager.active = first; created(null, fullscreen); fullscreen.setFullscreen(); flush();
    const right = manager.workspaces[manager.workspaces.indexOf(source) + 1];
    assert.strictEqual(fullscreen.get_workspace(), right); assert.strictEqual(sibling.get_workspace(), source);
    assert.strictEqual(manager.active, first); assert.strictEqual(right.focus, undefined);
}
{
    const {first, source} = setup(); manager.active = first; const sibling = window(source), fullscreen = window(first, {fullscreen: true});
    created(null, fullscreen); fullscreen.change_workspace(source); flush();
    const right = manager.workspaces[manager.workspaces.indexOf(source) + 1];
    assert.strictEqual(fullscreen.get_workspace(), source); assert.strictEqual(sibling.get_workspace(), source);
}
{
    const {source} = setup(); const sibling = window(source);
    const fullscreen = window(source, {fullscreen: true, minimized: true}); created(null, fullscreen);
    fullscreen.setMinimized(false); flush();
    const right = manager.workspaces[manager.workspaces.indexOf(source) + 1];
    assert.strictEqual(fullscreen.get_workspace(), source); assert.strictEqual(sibling.get_workspace(), source);
}
{
    const {source} = setup(); const fullscreen = window(source, {fullscreen: true});
    manager.active = manager.workspaces[0]; const newcomer = window(source); map(newcomer);
    const right = manager.workspaces[manager.workspaces.indexOf(source) + 1];
    assert.strictEqual(newcomer.get_workspace(), right); assert.strictEqual(manager.active, manager.workspaces[0]);
}
{
    const {source} = setup(); const fullscreen = window(source, {fullscreen: true}); const newcomer = window(source);
    created(null, newcomer); callback(null, {get_meta_window: () => newcomer});
    extension.disable(); assert.strictEqual(pending.size, 0); assert.strictEqual(newcomer.get_workspace(), source);
}
