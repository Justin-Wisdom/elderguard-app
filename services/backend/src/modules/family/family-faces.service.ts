import { HttpError } from "../../common/http";
import { memoryStore } from "../../common/memory-store";
import type { FamilyFaceEntry } from "../../common/types";

interface VisionFaceClient {
  listFaces(): Promise<Array<{ faceId: string; name: string; relation: string }>>;
  registerFace(name: string, relation: string, photoBase64: string): Promise<{ faceId: string }>;
  deleteFace(faceId: string): Promise<boolean>;
}

export class HttpVisionFaceClient implements VisionFaceClient {
  constructor(private readonly baseUrl: string) {}
  private get base() { return this.baseUrl.replace(/\/$/, ""); }

  async listFaces() {
    try {
      const response = await fetch(`${this.base}/api/stranger/faces`);
      if (!response.ok) return [];
      const payload = await response.json() as { items?: Array<{ id?: string; name?: string; relation?: string }> };
      return (payload.items ?? []).filter((item) => item.id).map((item) => ({ faceId: item.id!, name: item.name ?? "", relation: item.relation ?? "" }));
    } catch { return []; }
  }

  async registerFace(name: string, relation: string, photoBase64: string) {
    const encoded = photoBase64.includes(",") ? photoBase64.slice(photoBase64.indexOf(",") + 1) : photoBase64;
    const bytes = Buffer.from(encoded, "base64");
    if (!bytes.length || bytes.length > 6 * 1024 * 1024) throw new HttpError(400, "photoBase64 must contain an image smaller than 6 MB");
    const form = new FormData();
    form.append("name", name);
    form.append("relation", relation);
    form.append("file", new Blob([bytes]), "trusted-face.jpg");
    let response: Response;
    try { response = await fetch(`${this.base}/api/stranger/faces`, { method: "POST", body: form }); }
    catch { throw new HttpError(502, "Stranger-recognition service is unavailable"); }
    const payload = await response.json().catch(() => ({})) as { faceId?: string; error?: string };
    if (!response.ok || !payload.faceId) throw new HttpError(response.status === 422 ? 422 : 502, payload.error ?? `Face registration failed: ${response.status}`);
    return { faceId: payload.faceId };
  }

  async deleteFace(faceId: string) {
    try { return (await fetch(`${this.base}/api/stranger/faces/${encodeURIComponent(faceId)}`, { method: "DELETE" })).ok; }
    catch { return false; }
  }
}

export class FamilyFacesService {
  constructor(private readonly vision: VisionFaceClient) {}

  listFaces(elderId?: string) { return memoryStore.listFamilyFaces(elderId); }

  async syncFromVision(elderId = "elder-001") {
    const existing = new Set(memoryStore.listFamilyFaces().map((item) => item.faceId));
    let added = 0;
    for (const face of await this.vision.listFaces()) {
      if (existing.has(face.faceId)) continue;
      memoryStore.addFamilyFace({ elderId, name: face.name || "未命名", relation: face.relation || "家人", faceId: face.faceId });
      existing.add(face.faceId);
      added += 1;
    }
    return added;
  }

  async registerFace(input: { elderId: string; name: string; relation: string; photoBase64: string }): Promise<FamilyFaceEntry> {
    if (!memoryStore.snapshot().elders.some((elder) => elder.id === input.elderId)) throw new HttpError(404, "Elder not found");
    if (!input.name.trim() || !input.relation.trim()) throw new HttpError(400, "name and relation are required");
    const { faceId } = await this.vision.registerFace(input.name.trim(), input.relation.trim(), input.photoBase64);
    const entry = memoryStore.addFamilyFace({ elderId: input.elderId, name: input.name.trim(), relation: input.relation.trim(), faceId });
    memoryStore.pushAudit("family.face.added", `Registered trusted face ${entry.id} for ${entry.elderId}`);
    return entry;
  }

  async deleteFace(id: string) {
    const entry = memoryStore.listFamilyFaces().find((item) => item.id === id);
    if (!entry) return false;
    if (!await this.vision.deleteFace(entry.faceId)) {
      throw new HttpError(502, "Stranger-recognition service did not confirm face deletion");
    }
    memoryStore.removeFamilyFace(id);
    memoryStore.pushAudit("family.face.deleted", `Deleted trusted face ${entry.id} for ${entry.elderId}`);
    return true;
  }
}
