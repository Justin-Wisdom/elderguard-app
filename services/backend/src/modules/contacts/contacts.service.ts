import { memoryStore } from "../../common/memory-store";
import type { ContactEntry } from "../../common/types";

export class ContactsService {
  addContact(data: Omit<ContactEntry, 'id' | 'addedAt'>): ContactEntry {
    const entry = memoryStore.addContact(data);
    memoryStore.pushAudit(
      'contacts.add',
      `Added ${entry.type} contact "${entry.name}" (phone: ${entry.phone ?? 'N/A'}) for elder ${entry.elderId}`
    );
    return entry;
  }

  listContacts(elderId: string, type?: 'trusted' | 'risky'): ContactEntry[] {
    return memoryStore.listContacts(elderId, type);
  }

  deleteContact(id: string): boolean {
    const deleted = memoryStore.deleteContact(id);
    if (deleted) {
      memoryStore.pushAudit('contacts.delete', `Deleted contact ${id}`);
    }
    return deleted;
  }
}
