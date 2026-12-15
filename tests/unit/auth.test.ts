import { describe, expect, it } from "vitest";
import {
  getHomeRouteForLevel,
  resolveSafePostLoginRoute,
} from "@/lib/auth/types";

describe("Auth routing & post-login redirect safety", () => {
  it("maps each account level to its expected default home route", () => {
    expect(getHomeRouteForLevel("pending")).toBe("/pendiente");
    expect(getHomeRouteForLevel("rejected")).toBe("/pendiente");
    expect(getHomeRouteForLevel("external")).toBe("/mun");
    expect(getHomeRouteForLevel("member")).toBe("/dia-a-dia");
    expect(getHomeRouteForLevel("club_admin")).toBe("/dia-a-dia");
  });

  it("blocks open redirects to external URLs or protocol-relative paths", () => {
    expect(resolveSafePostLoginRoute("https://evil.example/phish", "club_admin")).toBe(
      "/dia-a-dia"
    );
    expect(resolveSafePostLoginRoute("//evil.example/phish", "member")).toBe("/dia-a-dia");
    expect(resolveSafePostLoginRoute("/mun\\evil.com", "external")).toBe("/mun");
  });

  it("never redirects back into auth loops or API routes", () => {
    expect(resolveSafePostLoginRoute("/cambiar-contrasena", "club_admin")).toBe("/dia-a-dia");
    expect(resolveSafePostLoginRoute("/login", "member")).toBe("/dia-a-dia");
    expect(resolveSafePostLoginRoute("/pendiente", "external")).toBe("/mun");
    expect(resolveSafePostLoginRoute("/api/admin/vault/123", "club_admin")).toBe("/dia-a-dia");
  });

  it("enforces role boundaries on deep links", () => {
    // External MUN can only enter /mun/**
    expect(resolveSafePostLoginRoute("/mun/csonu/documentos", "external")).toBe(
      "/mun/csonu/documentos"
    );
    expect(resolveSafePostLoginRoute("/dia-a-dia", "external")).toBe("/mun");
    expect(resolveSafePostLoginRoute("/admin/miembros", "external")).toBe("/mun");

    // Regular member can enter internal modules & /mun/**, never /admin/**
    expect(resolveSafePostLoginRoute("/simulaciones", "member")).toBe("/simulaciones");
    expect(resolveSafePostLoginRoute("/mun/senado", "member")).toBe("/mun/senado");
    expect(resolveSafePostLoginRoute("/admin/miembros", "member")).toBe("/dia-a-dia");

    // Club admin can enter /admin/** and all modules
    expect(resolveSafePostLoginRoute("/admin/miembros", "club_admin")).toBe("/admin/miembros");
    expect(resolveSafePostLoginRoute("/mun/csonu/mesa", "club_admin")).toBe("/mun/csonu/mesa");

    // Pending / rejected always stay on /pendiente
    expect(resolveSafePostLoginRoute("/dia-a-dia", "pending")).toBe("/pendiente");
    expect(resolveSafePostLoginRoute("/mun", "rejected")).toBe("/pendiente");
  });
});
