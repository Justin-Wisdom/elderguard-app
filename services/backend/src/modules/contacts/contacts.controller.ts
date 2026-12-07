import { json, type RouteDefinition } from "../../common/http";
import type { ContactEntry } from "../../common/types";
import { ContactsService } from "./contacts.service";

export function createContactsRoutes(contactsService: ContactsService): RouteDefinition[] {
  return [
    {
      method: "GET",
      path: "/contacts",
      description: "List contacts for an elder, optionally filtered by type (trusted|risky)",
      handler: ({ query }) => {
        const elderId = query.get("elderId");
        if (!elderId) {
          return json({ error: "elderId is required" }, 400);
        }
        const typeParam = query.get("type") as 'trusted' | 'risky' | null;
        const items = contactsService.listContacts(elderId, typeParam ?? undefined);
        return json({ items });
      }
    },
    {
      method: "POST",
      path: "/contacts",
      description: "Add a contact entry (trusted or risky) for an elder",
      handler: ({ body }) => {
        const { elderId, name, phone, organization, type, reason } = (body ?? {}) as Partial<Omit<ContactEntry, 'id' | 'addedAt'>>;

        if (!elderId) return json({ error: "elderId is required" }, 400);
        if (!name) return json({ error: "name is required" }, 400);
        if (!type || !['trusted', 'risky'].includes(type)) {
          return json({ error: "type must be 'trusted' or 'risky'" }, 400);
        }
        if (!reason) return json({ error: "reason is required" }, 400);

        const entry = contactsService.addContact({ elderId, name, phone, organization, type, reason });
        return json({ item: entry }, 201);
      }
    },
    {
      method: "DELETE",
      path: "/contacts/:id",
      description: "Delete a contact entry by ID",
      handler: ({ params }) => {
        const deleted = contactsService.deleteContact(params.id);
        if (!deleted) {
          return json({ error: "Contact not found" }, 404);
        }
        return json({ success: true });
      }
    }
  ];
}
