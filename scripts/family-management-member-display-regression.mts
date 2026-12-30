import assert from "node:assert/strict";
import { groupManagedMembers, managedMemberRemovalReason, type ManagedMember } from "../lib/teaching-dictionary-manager/family-management-contract.ts";
import type { ReviewedFamilyRelationship } from "../lib/teaching-dictionary-manager/family-relationship.ts";

const link = (id: string, word: string, sense: string, part: string) => ({ id, canonical_word_id: word, sense_id: sense,
  component_part_id: part, relationship_kind: "derived", spelling_projection_member: true, is_current_family: true,
  family_key: "reviewed_base_family", canonical_family_key: "reviewed_base_family" }) as ReviewedFamilyRelationship;
const members: ManagedMember[] = [
  { word: "cried", meaning: "Tears, retained older meaning", link: link("older", "cried-id", "old-tears", "base"), removable: true, removalReason: null },
  { word: "cried", meaning: "Tears, reviewed meaning", link: link("current", "cried-id", "tears", "base"), removable: true, removalReason: null },
  { word: "bookshelf", meaning: "A shelf for books", link: link("book", "bookshelf-id", "shelf", "book-part"), removable: true, removalReason: null },
  { word: "bookshelf", meaning: "A shelf for books", link: link("shelf", "bookshelf-id", "shelf", "shelf-part"), removable: true, removalReason: null },
];
const grouped = groupManagedMembers(members);
assert.equal(grouped.length, 2, "One chip per word");
assert.deepEqual(grouped[0].members.map(m => m.link.id), ["older", "current"], "Different meaning approvals remain choices");
assert.deepEqual(grouped[1].members.map(m => m.link.component_part_id), ["book-part", "shelf-part"], "Component approvals are not collapsed");
assert.equal(groupManagedMembers(members.filter(m => m.link.id !== "older"))[0].members[0].link.id, "current", "Removing one approval retains the other");
assert(managedMemberRemovalReason({ ...members[0].link, spelling_projection_member: false }, null));
assert(managedMemberRemovalReason({ ...members[0].link, canonical_word_id: "anchor" }, "anchor"));
console.log("Family member display and exact-choice regression passed.");
