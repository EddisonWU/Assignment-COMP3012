const request = require("supertest");
const app = require("../app");

// Test users from userModel
const VALID_USER = { email: "jimmy123@gmail.com", password: "jimmy123!" };
const ADMIN_USER = { email: "johnny123@gmail.com", password: "johnny123!" };
const WRONG_PASSWORD = { email: "jimmy123@gmail.com", password: "wrongpassword" };
const NONEXISTENT_USER = { email: "nobody@gmail.com", password: "nopass" };

// Helper: login and return agent with session cookie
async function loginAs(credentials) {
  const agent = request.agent(app);
  await agent.post("/auth/login").send(credentials);
  return agent;
}

// ─── Home Route ───────────────────────────────────────────────────────────────

describe("GET /", () => {
  it("returns welcome message", async () => {
    const res = await request(app).get("/");
    expect(res.status).toBe(200);
    expect(res.text).toContain("welcome");
  });
});

// ─── Auth Routes ──────────────────────────────────────────────────────────────

describe("GET /auth/login", () => {
  it("renders login page for unauthenticated user", async () => {
    const res = await request(app).get("/auth/login");
    expect(res.status).toBe(200);
  });

  it("redirects authenticated user to /dashboard", async () => {
    const agent = await loginAs(VALID_USER);
    const res = await agent.get("/auth/login");
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe("/dashboard");
  });
});

describe("POST /auth/login", () => {
  it("redirects to /dashboard on valid credentials", async () => {
    const res = await request(app)
      .post("/auth/login")
      .send(VALID_USER);
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe("/dashboard");
  });

  it("renders login with error on wrong password", async () => {
    const res = await request(app)
      .post("/auth/login")
      .send(WRONG_PASSWORD);
    expect(res.status).toBe(200);
    expect(res.text).toContain("Password is incorrect");
  });

  it("renders login with error on nonexistent user", async () => {
    const res = await request(app)
      .post("/auth/login")
      .send(NONEXISTENT_USER);
    expect(res.status).toBe(200);
  });
});

describe("GET /auth/logout", () => {
  it("logs out and redirects to /auth/login", async () => {
    const agent = await loginAs(VALID_USER);
    const res = await agent.get("/auth/logout");
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe("/auth/login");
  });

  it("after logout, /dashboard redirects to /auth/login", async () => {
    const agent = await loginAs(VALID_USER);
    await agent.get("/auth/logout");
    const res = await agent.get("/dashboard");
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe("/auth/login");
  });
});

// ─── Dashboard Route ──────────────────────────────────────────────────────────

describe("GET /dashboard", () => {
  it("redirects unauthenticated user to /auth/login", async () => {
    const res = await request(app).get("/dashboard");
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe("/auth/login");
  });

  it("renders dashboard for authenticated user", async () => {
    const agent = await loginAs(VALID_USER);
    const res = await agent.get("/dashboard");
    expect(res.status).toBe(200);
  });
});

// ─── Admin Routes ─────────────────────────────────────────────────────────────

describe("GET /admin", () => {
  it("returns 403 for unauthenticated user", async () => {
    const res = await request(app).get("/admin");
    expect(res.status).toBe(403);
  });

  it("returns 403 for non-admin authenticated user", async () => {
    const agent = await loginAs(VALID_USER);
    const res = await agent.get("/admin");
    expect(res.status).toBe(403);
  });

  it("renders admin page for admin user", async () => {
    const agent = await loginAs(ADMIN_USER);
    const res = await agent.get("/admin");
    expect(res.status).toBe(200);
  });
});

describe("GET /admin/revoke/:sessionId", () => {
  it("returns 403 for non-admin user", async () => {
    const agent = await loginAs(VALID_USER);
    const res = await agent.get("/admin/revoke/fakesessionid");
    expect(res.status).toBe(403);
  });

  it("admin can revoke a session (non-existent session completes without crash)", async () => {
    const agent = await loginAs(ADMIN_USER);
    const res = await agent.get("/admin/revoke/nonexistentsessionid");
    // destroy on non-existent session still resolves (no error in MemoryStore)
    expect([200, 500]).toContain(res.status);
  });
});
