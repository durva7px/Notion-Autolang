import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import request from "supertest";
import { createDynamoSessionStore } from "../services/dynamo-session-store.js";
import { createFakeDocumentClient } from "./fake-dynamodb.js";
import { buildTestApp, startOAuth } from "./helpers.js";

const DAY_MS = 24 * 60 * 60 * 1000;

// Only Date is faked, so HTTP and timers behave normally while the clock jumps
// days ahead. The agent's cookie jar honours Expires, like a browser does.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-01T09:00:00Z"));
});
afterEach(() => vi.useRealTimers());

const later = ms => vi.setSystemTime(new Date(Date.now() + ms));

const stores = {
  "in-memory store (local)": () => undefined,
  "DynamoDB store (Lambda)": () =>
    createDynamoSessionStore({
      documentClient: createFakeDocumentClient(),
      tableName: "autolang-sessions",
      now: () => Date.now()
    })
};

describe.each(Object.entries(stores))("7-day sign-in with the %s", (_, makeStore) => {
  async function signedInAgent() {
    const agent = request.agent(buildTestApp({ sessionStore: makeStore() }));
    const state = await startOAuth(agent);
    await agent.get("/auth/notion/callback").query({ code: "auth-code", state });
    return agent;
  }

  const isConnected = async agent => (await agent.get("/auth/status")).body.connected;

  it("keeps you signed in for as long as you keep using AutoLang", async () => {
    const agent = await signedInAgent();

    for (let week = 0; week < 3; week++) {
      later(5 * DAY_MS);
      expect(await isConnected(agent)).toBe(true);
    }
  });

  it("signs you out after 7 days without using it", async () => {
    const agent = await signedInAgent();

    later(7 * DAY_MS + 60_000);

    expect(await isConnected(agent)).toBe(false);
  });

  it("counts the 7 days from the last request, not from signing in", async () => {
    const agent = await signedInAgent();
    later(6 * DAY_MS);
    await agent.get("/auth/status");

    later(6 * DAY_MS); // 12 days after signing in, 6 after last use
    expect(await isConnected(agent)).toBe(true);

    later(7 * DAY_MS + 60_000);
    expect(await isConnected(agent)).toBe(false);
  });

  it("sends the browser a renewed cookie that lasts 7 days from now", async () => {
    const agent = await signedInAgent();
    later(3 * DAY_MS);

    const res = await agent.get("/auth/status");

    const cookie = res.headers["set-cookie"]?.find(c => c.startsWith("autolang.sid="));
    expect(cookie).toBeDefined();
    const expires = new Date(/Expires=([^;]+)/.exec(cookie)[1]).getTime();
    expect(expires).toBeGreaterThan(Date.now() + 7 * DAY_MS - 5_000);
  });
});
