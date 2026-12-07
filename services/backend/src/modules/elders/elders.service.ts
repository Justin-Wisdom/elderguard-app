import { HttpError } from "../../common/http";
import { memoryStore } from "../../common/memory-store";
import type { ElderRecord } from "../../common/types";

export class EldersService {
  list() {
    const state = memoryStore.snapshot();
    return state.elders.map((elder) => this.enrichElder(elder));
  }

  getById(id: string) {
    const state = memoryStore.snapshot();
    const elder = state.elders.find((item) => item.id === id);
    if (!elder) {
      throw new HttpError(404, `Elder not found: ${id}`);
    }

    return this.enrichElder(elder);
  }

  create(input: Partial<ElderRecord>) {
    const next: ElderRecord = {
      id: memoryStore.createId("elder"),
      name: this.requireText(input.name, "name"),
      age: this.requireAge(input.age),
      gender: this.requireGender(input.gender),
      livingType: this.requireText(input.livingType, "livingType"),
      address: this.requireText(input.address, "address"),
      tags: this.normalizeTags(input.tags),
      latestSummary: this.normalizeSummary(input.latestSummary),
      emergencyContacts: this.normalizeContacts(input.emergencyContacts)
    };

    const state = memoryStore.snapshot();
    state.elders.unshift(next);
    memoryStore.pushAudit("elders.create", `Created elder profile ${next.name}.`);

    return this.enrichElder(next);
  }

  update(id: string, input: Partial<ElderRecord>) {
    const state = memoryStore.snapshot();
    const elder = state.elders.find((item) => item.id === id);
    if (!elder) {
      throw new HttpError(404, `Elder not found: ${id}`);
    }

    if (input.name !== undefined) {
      elder.name = this.requireText(input.name, "name");
    }
    if (input.age !== undefined) {
      elder.age = this.requireAge(input.age);
    }
    if (input.gender !== undefined) {
      elder.gender = this.requireGender(input.gender);
    }
    if (input.livingType !== undefined) {
      elder.livingType = this.requireText(input.livingType, "livingType");
    }
    if (input.address !== undefined) {
      elder.address = this.requireText(input.address, "address");
    }
    if (input.tags !== undefined) {
      elder.tags = this.normalizeTags(input.tags);
    }
    if (input.latestSummary !== undefined) {
      elder.latestSummary = this.normalizeSummary(input.latestSummary);
    }
    if (input.emergencyContacts !== undefined) {
      elder.emergencyContacts = this.normalizeContacts(input.emergencyContacts);
    }

    memoryStore.pushAudit("elders.update", `Updated elder profile ${elder.name}.`);
    return this.enrichElder(elder);
  }

  private requireText(value: unknown, field: string) {
    if (typeof value !== "string" || !value.trim()) {
      throw new HttpError(400, `${field} is required`);
    }

    return value.trim();
  }

  private requireAge(value: unknown) {
    if (typeof value !== "number" || !Number.isFinite(value) || value < 1 || value > 120) {
      throw new HttpError(400, "age must be a valid number between 1 and 120");
    }

    return Math.round(value);
  }

  private requireGender(value: unknown): ElderRecord["gender"] {
    if (value !== "male" && value !== "female") {
      throw new HttpError(400, "gender must be male or female");
    }

    return value;
  }

  private normalizeTags(value: unknown) {
    if (!Array.isArray(value)) {
      return [];
    }

    return value
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter(Boolean);
  }

  private normalizeSummary(value: unknown) {
    if (typeof value !== "string" || !value.trim()) {
      return "新建老人档案，等待形成个体化基线。";
    }

    return value.trim();
  }

  private normalizeContacts(value: unknown): ElderRecord["emergencyContacts"] {
    if (!Array.isArray(value)) {
      return [];
    }

    return value
      .map((item) => {
        if (!item || typeof item !== "object") {
          return null;
        }

        const raw = item as Record<string, unknown>;
        const name = typeof raw.name === "string" ? raw.name.trim() : "";
        const relation = typeof raw.relation === "string" ? raw.relation.trim() : "";
        const phone = typeof raw.phone === "string" ? raw.phone.trim() : "";

        if (!name && !relation && !phone) {
          return null;
        }

        if (!name || !relation || !phone) {
          throw new HttpError(400, "emergencyContacts items require name, relation and phone");
        }

        return { name, relation, phone };
      })
      .filter((item): item is ElderRecord["emergencyContacts"][number] => Boolean(item));
  }

  private enrichElder(elder: ElderRecord) {
    const state = memoryStore.snapshot();
    const devices = state.devices.filter((device) => device.elderId === elder.id);
    const alerts = state.alerts
      .filter((alert) => alert.elderId === elder.id)
      .sort((left, right) => right.occurredAt.localeCompare(left.occurredAt));

    return {
      ...elder,
      devices,
      alerts: alerts.slice(0, 5)
    };
  }
}
