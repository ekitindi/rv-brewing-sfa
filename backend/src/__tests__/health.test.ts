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
});
