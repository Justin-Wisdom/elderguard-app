import { memoryStore } from "../../common/memory-store";
import { HttpError } from "../../common/http";

export class RulesService {
  list() {
    return memoryStore.snapshot().rules;
  }

  update(id: string, input: { value?: string; note?: string }) {
    const state = memoryStore.snapshot();
    const rule = state.rules.find((item) => item.id === id);
    if (!rule) {
      throw new HttpError(404, `Rule not found: ${id}`);
    }

    if (input.value) {
      rule.value = input.value;
    }
    if (input.note) {
      rule.note = input.note;
    }
    rule.updatedAt = new Date().toISOString();

    memoryStore.pushAudit("rules.update", `Updated rule ${rule.name}.`);
    return rule;
  }
}
