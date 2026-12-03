import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { filterSlashCommands } from "./slash-commands-data.ts";

describe("filterSlashCommands", () => {
  it("returns all when query empty", () => {
    assert.ok(filterSlashCommands("").length >= 9);
  });

  it("filters by chinese title", () => {
    const items = filterSlashCommands("待办");
    assert.equal(items.length, 1);
    assert.equal(items[0]?.id, "taskList");
  });

  it("filters by keyword", () => {
    const items = filterSlashCommands("code");
    assert.ok(items.some((i) => i.id === "codeBlock"));
  });

  it("finds table by chinese or english", () => {
    assert.ok(filterSlashCommands("表格").some((i) => i.id === "table"));
    assert.ok(filterSlashCommands("table").some((i) => i.id === "table"));
  });
});
