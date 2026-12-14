// new addition - Integration tests for the saved jobs API using Node built-ins.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../server.js";

// new addition - Give each test a temporary data file and HTTP server with cleanup.
async function setup(t) {
  const directory = await mkdtemp(join(tmpdir(), "saved-jobs-"));
  let server;
  t.after(async () => { if (server?.listening) await new Promise(resolve => server.close(resolve)); await rm(directory, { recursive: true, force: true }); });
  async function start() {
    server = createApp({ savedPath: join(directory, "saved.json") });
    await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
    return `http://127.0.0.1:${server.address().port}`;
  }
  let base = await start();
  return {
    get: async () => (await fetch(`${base}/api/saved`)).json(),
    post: body => fetch(`${base}/api/saved`, { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }),
    remove: id => fetch(`${base}/api/saved/${id}`, { method: "DELETE" }),
    async restart() { await new Promise(resolve => server.close(resolve)); base = await start(); },
  };
}
// new addition - Verify saving, duplicate prevention, restart persistence and removal.
test("save, deduplicate, persist across server restart and remove", async t => {
  const api = await setup(t);
  assert.deepEqual(await api.get(), []);
  assert.equal((await api.post({ jobId: "j1" })).status, 200);
  await api.post({ jobId: "j1" });
  assert.deepEqual((await api.get()).map(job => job.id), ["j1"]);
  await api.restart();
  assert.equal((await api.get())[0].id, "j1");
  assert.equal((await api.remove("j1")).status, 204);
  assert.equal((await api.remove("j1")).status, 204);
  await api.restart();
  assert.deepEqual(await api.get(), []);
});
// new addition - Verify clear validation errors and continued server operation.
test("invalid requests return clear errors and leave server usable", async t => {
  const api = await setup(t);
  for (const body of ["{", {}, null, { jobId: 12 }, { jobId: " " }]) {
    const response = await api.post(body);
    assert.equal(response.status, 400);
    assert.ok((await response.json()).error);
  }
  assert.equal((await api.post({ jobId: "missing" })).status, 404);
  assert.equal((await api.remove("missing")).status, 404);
  assert.equal((await api.post("x".repeat(4097))).status, 413);
  assert.deepEqual(await api.get(), []);
  assert.equal((await api.post({ jobId: "j1" })).status, 200);
});
// new addition - Verify simultaneous saves preserve distinct jobs.
test("overlapping saves preserve all jobs and prevent duplicates", async t => {
  const api = await setup(t);
  const results = await Promise.all(["j1", "j2", "j3", "j1"].map(jobId => api.post({ jobId })));
  assert.ok(results.every(response => response.status === 200));
  assert.deepEqual((await api.get()).map(job => job.id), ["j1", "j2", "j3"]);
});
