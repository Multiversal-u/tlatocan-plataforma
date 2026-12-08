export type ExternalLinkKind = "drive" | "docs" | "notion" | "canva" | "other";

export interface ClassifiedLink {
  kind: ExternalLinkKind;
  label: string;
  hostname: string;
}

export function classifyExternalLink(rawUrl: string): ClassifiedLink {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();

    if (host.includes("drive.google.com")) {
      return { kind: "drive", label: "Google Drive", hostname: host };
    }
    if (host.includes("docs.google.com")) {
      return { kind: "docs", label: "Google Docs", hostname: host };
    }
    if (host.includes("notion.so") || host.includes("notion.site")) {
      return { kind: "notion", label: "Notion", hostname: host };
    }
    if (host.includes("canva.com")) {
      return { kind: "canva", label: "Canva", hostname: host };
    }
    return { kind: "other", label: host.replace(/^www\./, ""), hostname: host };
  } catch {
    return { kind: "other", label: "Enlace externo", hostname: "" };
  }
}

export function isValidHttpsUrl(value: string): boolean {
  try {
    const u = new URL(value.trim());
    return u.protocol === "https:";
  } catch {
    return false;
  }
}
