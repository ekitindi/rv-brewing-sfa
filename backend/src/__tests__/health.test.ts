import request from "supertest";
import { createApp } from "../app";

describe("API smoke tests", () => {
  const app = createApp();

  it("GET /health returns status ok", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
  });

  it("GET /outlets without token returns 401", async () => {
    const res = await request(app).get("/outlets");
    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty("error");
  });

  it("GET /docs.json returns OpenAPI 3.0.3 spec", async () => {
    const res = await request(app).get("/docs.json");
    expect(res.status).toBe(200);
    expect(res.body.openapi).toBe("3.0.3");
    expect(res.body.paths).toHaveProperty("/auth/login");
    expect(res.body.paths).toHaveProperty("/reports/summary");
  });
});
