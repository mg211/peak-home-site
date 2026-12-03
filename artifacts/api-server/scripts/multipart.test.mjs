import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import express from "express";
import multer from "multer";

// Exercise the same text-only parser used by SendGrid Inbound Parse, without
// database writes or external SendGrid requests.
let server;
let url;

before(async () => {
  const app = express();
  app.post("/", multer().none(), (req, res) => res.json(req.body));
  app.use((err, _req, res, _next) => {
    res.status(400).json({ error: err.code ?? err.message });
  });
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });
  url = `http://127.0.0.1:${server.address().port}/`;
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
});

test("parses SendGrid text fields including reply headers", async () => {
  const fields = {
    from: "Sender <sender@example.test>",
    subject: "Re: Service audit",
    text: "Please send more information.",
    headers: "In-Reply-To: <outreach@example.test>\r\n",
  };
  const body = new FormData();
  for (const [key, value] of Object.entries(fields)) body.set(key, value);
  const response = await fetch(url, { method: "POST", body });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), fields);
});

test("still rejects file attachments", async () => {
  const body = new FormData();
  body.set("attachment1", new Blob(["not stored"]), "attachment.txt");
  const response = await fetch(url, { method: "POST", body });
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error, "LIMIT_UNEXPECTED_FILE");
});

test("rejects a truncated multipart body without crashing", async () => {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "multipart/form-data; boundary=test-boundary" },
    body: '--test-boundary\r\nContent-Disposition: form-data; name="text"\r\n\r\ntruncated',
  });
  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /Unexpected end of form/);

  const body = new FormData();
  body.set("text", "still healthy");
  const healthy = await fetch(url, { method: "POST", body });
  assert.equal(healthy.status, 200);
  assert.deepEqual(await healthy.json(), { text: "still healthy" });
});

test("rejects a missing multipart boundary", async () => {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "multipart/form-data" },
    body: "invalid",
  });
  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /Boundary not found/);
});
