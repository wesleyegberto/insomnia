#!/usr/bin/env node

import type http from "node:http";

// The offline-only app no longer talks to the Insomnia cloud API (accounts,
// Cloud Sync, vault, collaborators, Konnect), so this mock only answers the
// few first-party endpoints the app still calls: the update check and the
// mock LLM backend's model list.
const ROUTES: Record<string, unknown> = {
  "GET /mock-llm/models": {
    data: [
      { id: "mock-llm-model-1", object: "model" },
      { id: "mock-llm-model-2", object: "model" },
    ],
  },
};

/**
 * Express middleware: handles the routes this mock owns and falls through
 * (`next()`) for everything else so the rest of the mock server
 * (misc/server/index.ts) can answer.
 */
export function mockApi(req: http.IncomingMessage, res: http.ServerResponse, next: () => void) {
  const url = new URL(req.url!, "http://localhost:4010");
  const key = `${req.method} ${url.pathname}`;
  process.stdout.write(`${key}\n`);

  if (req.method === "GET" && url.pathname.startsWith("/builds/check/")) {
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "Access-Control-Allow-Origin": "*",
    });
    res.write(": no update available\n\n");
    return;
  }

  const body = ROUTES[key];
  if (body === undefined) {
    next();
    return;
  }
  res.writeHead(200, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
  });
  res.end(JSON.stringify(body));
}
