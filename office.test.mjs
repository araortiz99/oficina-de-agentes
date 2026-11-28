
import test from "node:test";
import assert from "node:assert/strict";
import { profiles, example, run, suggest, summarize } from "./office-engine.mjs";
import { createAuthenticatedOfficeClient } from "./office-client.mjs";
const ids = profiles.map(profile => profile.id);
const begin = () => ({ brief: example, entries: [] });

test("sesión individual, respuesta y revisión preservan la sesión", () => {
  const first = run(begin(), [ids[0]]);
  const reply = run(first, [ids[0]], "reply", "Clave combinada");
  const review = run(reply, [ids[0]], "review", "Revisá el mensaje");
  assert.equal(first.entries.length, 1);
  assert.equal(review.entries.length, 3);
  assert.equal(review.entries[1].message, "Clave combinada");
  assert.match(review.entries[2].next, /#2/);
  assert.equal(review.brief, first.brief);
});

test("equipo sugerido entrega aportes en orden y puede sumar un perfil", () => {
  assert.deepEqual(suggest(example.goal), ids.slice(0, 3));
  const team = run(begin(), ids.slice(0, 3));
  assert.deepEqual(team.entries.map(entry => entry.profile), ids.slice(0, 3));
  assert.deepEqual(team.entries[1].received.map(entry => entry.id), [1]);
  assert.deepEqual(team.entries[2].received.map(entry => entry.id), [2]);
  const extended = run({ ...team, closed: true }, [ids[4]], "add");
  assert.equal(extended.closed, false);
  assert.equal(extended.entries.at(-1).mode, "simulated");
  assert.match(extended.entries.at(-1).proposal, /inconcluso/);
  assert.equal(summarize(extended).proposals.length, 4);
});

test("adaptador usa rutas del mismo origen y conserva la revisión y el orden", async () => {
  const calls = [];
  const client = createAuthenticatedOfficeClient(async (path, options) => {
    calls.push([path, options]);
    return { ok: true, json: async () => ({ id: "demo" }) };
  });
  await client.start(example, ids.slice(0, 2), "request-1");
  await client.continue("demo", { action: "add", profile: ids[2], expectedRevision: 2, requestId: "request-2" });
  assert.deepEqual(JSON.parse(calls[0][1].body).profiles, ids.slice(0, 2));
  assert.equal(calls[1][0], "/api/office/v1/sessions/demo/turns");
  assert.equal(calls[1][1].credentials, "same-origin");
  assert.equal(JSON.parse(calls[1][1].body).expectedRevision, 2);
});
