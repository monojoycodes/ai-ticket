import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import app from "../app.js";

describe("app startup without MongoDB", () => {
  let server;
  let baseUrl;

  before(async () => {
    assert.equal(
      mongoose.connection.readyState,
      0,
      "Importing app.js must not open a MongoDB connection"
    );

    server = app.listen(0, "127.0.0.1");
    await new Promise((resolve) => server.once("listening", resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it("GET / returns 200 with welcome message", async () => {
    const res = await fetch(`${baseUrl}/`);
    const text = await res.text();
    assert.equal(res.status, 200);
    assert.equal(text, "Welcome to the AI Ticketing System API");
  });

  it("GET /api/tickets without token returns 401", async () => {
    const res = await fetch(`${baseUrl}/api/tickets`);
    const body = await res.json();
    assert.equal(res.status, 401);
    assert.equal(body.error, "Access Denied. No token found.");
  });

  it("POST /api/tickets without token returns 401", async () => {
    const res = await fetch(`${baseUrl}/api/tickets`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Test", description: "Desc" }),
    });
    const body = await res.json();
    assert.equal(res.status, 401);
    assert.equal(body.error, "Access Denied. No token found.");
  });

  it("GET /api/auth/users without token returns 401", async () => {
    const res = await fetch(`${baseUrl}/api/auth/users`);
    const body = await res.json();
    assert.equal(res.status, 401);
    assert.equal(body.error, "Access Denied. No token found.");
  });

  it("POST /api/auth/logout without token returns 401", async () => {
    const res = await fetch(`${baseUrl}/api/auth/logout`, { method: "POST" });
    const body = await res.json();
    assert.equal(res.status, 401);
    assert.equal(body.error, "Unauthorized");
  });

  it("GET /api/inngest is mounted", async () => {
    const res = await fetch(`${baseUrl}/api/inngest`);
    assert.notEqual(res.status, 404);
  });

  it("remains disconnected from MongoDB during HTTP tests", () => {
    assert.equal(mongoose.connection.readyState, 0);
  });
});
