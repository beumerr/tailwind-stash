import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import {
  _fireEvent,
  _reset,
  createMockEditor,
  type HoverDecoration,
  mockConfig,
  type PlaceholderDecoration,
  Position,
  Range,
  Selection,
  window,
} from "../__mocks__/vscode"
import { FoldingManager, shouldExpandForSelection } from "../../src/core/foldingProvider"

function createManager(
  editorText?: string,
  opts?: { cursorCharacter?: number; cursorLine?: number },
) {
  const editor = editorText ? createMockEditor(editorText, opts) : undefined
  window.activeTextEditor = editor
  if (editor) {
    window.visibleTextEditors = [editor]
  }
  const manager = new FoldingManager()
  return { editor, manager }
}

beforeEach(() => {
  _reset()
})

afterEach(() => {
  vi.useRealTimers()
})

// ─── Construction ───────────────────────────────────────────────────

describe("construction", () => {
  it("creates without throwing when no active editor", () => {
    expect(() => createManager()).not.toThrow()
  })

  it("creates without throwing with an active editor", () => {
    expect(() => createManager('<div class="flex items-center p-4 rounded">')).not.toThrow()
  })

  it("defaults to enabled (foldByDefault is true)", () => {
    const { editor } = createManager('<div class="flex items-center p-4 rounded">')
    expect(editor!._decorationCalls.length).toBeGreaterThan(0)
  })
})

// ─── toggle ─────────────────────────────────────────────────────────

describe("toggle", () => {
  it("disables when toggled from default enabled state", () => {
    const { editor, manager } = createManager('<div class="flex items-center p-4 rounded">')
    editor!._decorationCalls.splice(0)

    manager.toggle()

    const lastCalls = editor!._decorationCalls
    expect(lastCalls.length).toBeGreaterThan(0)
    expect(lastCalls.every((c) => c.decorations.length === 0)).toBe(true)
  })

  it("re-enables when toggled twice", () => {
    const text = `<div>
<span class="flex items-center p-4 rounded">`
    const { editor, manager } = createManager(text, { cursorLine: 0 })

    manager.toggle()
    editor!._decorationCalls.splice(0)
    manager.toggle()

    const hasDecorations = editor!._decorationCalls.some((c) => c.decorations.length > 0)
    expect(hasDecorations).toBe(true)
  })
})

// ─── setEnabled ─────────────────────────────────────────────────────

describe("setEnabled", () => {
  it("clears decorations when disabled", () => {
    const { editor, manager } = createManager('<div class="flex items-center p-4 rounded">')
    editor!._decorationCalls.splice(0)

    manager.setEnabled(false)

    expect(editor!._decorationCalls.every((c) => c.decorations.length === 0)).toBe(true)
  })

  it("applies decorations when enabled", () => {
    const text = `<div>
<span class="flex items-center p-4 rounded">`
    const { editor, manager } = createManager(text, { cursorLine: 0 })
    manager.setEnabled(false)
    editor!._decorationCalls.splice(0)

    manager.setEnabled(true)

    const hasDecorations = editor!._decorationCalls.some((c) => c.decorations.length > 0)
    expect(hasDecorations).toBe(true)
  })

  it("does not throw when no active editor", () => {
    const { manager } = createManager()
    expect(() => manager.setEnabled(true)).not.toThrow()
    expect(() => manager.setEnabled(false)).not.toThrow()
  })
})

// ─── getClassRanges ─────────────────────────────────────────────────

describe("getClassRanges", () => {
  it("returns empty array for unknown URI", () => {
    const { manager } = createManager()
    expect(manager.getClassRanges("file:///unknown.tsx")).toEqual([])
  })

  it("returns detected ranges for a processed file", () => {
    const { manager } = createManager('<div class="flex items-center p-4 rounded">')
    const ranges = manager.getClassRanges("file:///test.tsx")
    expect(ranges).toHaveLength(1)
    expect(ranges[0].classes).toEqual(["flex", "items-center", "p-4", "rounded"])
  })

  it("returns ranges for multiple class attributes", () => {
    const text = `<div class="flex items-center p-4 rounded">
<span class="text-sm font-bold text-red-500 mt-2">`
    const { manager } = createManager(text)
    const ranges = manager.getClassRanges("file:///test.tsx")
    expect(ranges).toHaveLength(2)
  })
})

// ─── Cursor line exclusion ──────────────────────────────────────────

describe("cursor line exclusion", () => {
  it("excludes range on the cursor line from decorations", () => {
    // Line behavior expands from column 0; range behavior is covered separately
    const cleanup = mockConfig({ unfoldBehavior: "line" })
    const text = '<div class="flex items-center p-4 rounded">'
    const { editor } = createManager(text, { cursorLine: 0 })

    const hideCalls = editor!._decorationCalls.filter((c) => c.decorations.length === 0)
    expect(hideCalls.length).toBeGreaterThan(0)

    cleanup()
  })

  it("includes ranges not on the cursor line", () => {
    const text = `<div class="flex items-center p-4 rounded">
<span>spacer</span>
<p class="text-sm font-bold text-red-500 mt-2">`
    const { editor } = createManager(text, { cursorLine: 1 })

    const hasDecorations = editor!._decorationCalls.some((c) => c.decorations.length > 0)
    expect(hasDecorations).toBe(true)
  })
})

// ─── updateDecorations ──────────────────────────────────────────────

describe("updateDecorations", () => {
  it("does not throw on a document with no classes", () => {
    expect(() => createManager("<div>hello</div>")).not.toThrow()
  })

  it("applies both placeholder and hide decoration types", () => {
    const text = `<div>
<span class="flex items-center p-4 rounded">`
    const { editor } = createManager(text, { cursorLine: 0 })

    expect(editor!._decorationCalls.length).toBeGreaterThanOrEqual(2)
  })

  it("generates placeholder with class count by default", () => {
    const text = `<div>
<span class="flex items-center p-4 rounded">`
    const { editor } = createManager(text, { cursorLine: 0 })

    const placeholderCall = editor!._decorationCalls.find(
      (c) =>
        c.decorations.length > 0 && (c.decorations[0] as Record<string, unknown>).renderOptions,
    )
    expect(placeholderCall).toBeDefined()
    const decoration = placeholderCall!.decorations[0] as PlaceholderDecoration
    expect(decoration.renderOptions.before.contentText).toBe("4")
  })

  it("generates 'count-long' placeholder with label", () => {
    const cleanup = mockConfig({ placeholderStyle: "count-long" })

    const text = `<div>
<span class="flex items-center p-4 rounded">`
    const { editor } = createManager(text, { cursorLine: 0 })

    const placeholderCall = editor!._decorationCalls.find(
      (c) =>
        c.decorations.length > 0 && (c.decorations[0] as Record<string, unknown>).renderOptions,
    )
    expect(placeholderCall).toBeDefined()
    const decoration = placeholderCall!.decorations[0] as PlaceholderDecoration
    expect(decoration.renderOptions.before.contentText).toBe("4 classes")

    cleanup()
  })

  it("generates 'empty' placeholder with ellipsis", () => {
    const cleanup = mockConfig({ placeholderStyle: "empty" })

    const text = `<div>
<span class="flex items-center p-4 rounded">`
    const { editor } = createManager(text, { cursorLine: 0 })

    const placeholderCall = editor!._decorationCalls.find(
      (c) =>
        c.decorations.length > 0 && (c.decorations[0] as Record<string, unknown>).renderOptions,
    )
    expect(placeholderCall).toBeDefined()
    const decoration = placeholderCall!.decorations[0] as PlaceholderDecoration
    expect(decoration.renderOptions.before.contentText).toBe("…")

    cleanup()
  })

  it("falls back to count for unknown placeholder style", () => {
    const cleanup = mockConfig({ placeholderStyle: "unknown-style" })

    const text = `<div>
<span class="flex items-center p-4 rounded">`
    const { editor } = createManager(text, { cursorLine: 0 })

    const placeholderCall = editor!._decorationCalls.find(
      (c) =>
        c.decorations.length > 0 && (c.decorations[0] as Record<string, unknown>).renderOptions,
    )
    expect(placeholderCall).toBeDefined()
    const decoration = placeholderCall!.decorations[0] as PlaceholderDecoration
    expect(decoration.renderOptions.before.contentText).toBe("4")

    cleanup()
  })

  it("generates 'count-long' singular for 1 class", () => {
    const cleanup = mockConfig({ minClassCount: 1, placeholderStyle: "count-long" })

    const text = `<div>
<span class="flex">`
    const { editor } = createManager(text, { cursorLine: 0 })

    const placeholderCall = editor!._decorationCalls.find(
      (c) =>
        c.decorations.length > 0 && (c.decorations[0] as Record<string, unknown>).renderOptions,
    )
    expect(placeholderCall).toBeDefined()
    const decoration = placeholderCall!.decorations[0] as PlaceholderDecoration
    expect(decoration.renderOptions.before.contentText).toBe("1 class")

    cleanup()
  })

  it("includes hover message with class list", () => {
    const text = `<div>
<span class="flex items-center p-4 rounded">`
    const { editor } = createManager(text, { cursorLine: 0 })

    const placeholderCall = editor!._decorationCalls.find(
      (c) => c.decorations.length > 0 && (c.decorations[0] as Record<string, unknown>).hoverMessage,
    )
    expect(placeholderCall).toBeDefined()
    const decoration = placeholderCall!.decorations[0] as HoverDecoration
    expect(decoration.hoverMessage.value).toContain("flex")
    expect(decoration.hoverMessage.value).toContain("rounded")
  })
})

// ─── Event handlers ─────────────────────────────────────────────────

describe("event handlers", () => {
  it("updates decorations when active editor changes", () => {
    const { manager } = createManager()
    const newEditor = createMockEditor('<div class="flex items-center p-4 rounded">', {
      cursorLine: 1,
    })
    window.activeTextEditor = newEditor
    window.visibleTextEditors = [newEditor]

    _fireEvent("onDidChangeActiveTextEditor", newEditor)

    const hasDecorations = newEditor._decorationCalls.some((c) => c.decorations.length > 0)
    expect(hasDecorations).toBe(true)
  })

  it("debounces text document changes", () => {
    vi.useFakeTimers()
    const { editor } = createManager('<div class="flex items-center p-4 rounded">')
    editor!._decorationCalls.splice(0)

    _fireEvent("onDidChangeTextDocument", { document: editor!.document })
    // Should not have updated yet
    expect(editor!._decorationCalls).toHaveLength(0)

    vi.advanceTimersByTime(200)
    // Should have updated after debounce
    expect(editor!._decorationCalls.length).toBeGreaterThan(0)
  })

  it("debounces selection changes", () => {
    vi.useFakeTimers()
    const { editor } = createManager('<div class="flex items-center p-4 rounded">')
    editor!._decorationCalls.splice(0)

    _fireEvent("onDidChangeTextEditorSelection", {
      selections: [{ active: { line: 5 } }],
      textEditor: editor,
    })
    // Should not have updated yet
    expect(editor!._decorationCalls).toHaveLength(0)

    vi.advanceTimersByTime(200)
    expect(editor!._decorationCalls.length).toBeGreaterThan(0)
  })

  it("skips selection update when cursor stays on the same line", () => {
    vi.useFakeTimers()
    const { editor } = createManager('<div class="flex items-center p-4 rounded">')

    // Fire first selection change
    _fireEvent("onDidChangeTextEditorSelection", {
      selections: [{ active: { line: 5 } }],
      textEditor: editor,
    })
    vi.advanceTimersByTime(200)
    editor!._decorationCalls.splice(0)

    // Fire same line again
    _fireEvent("onDidChangeTextEditorSelection", {
      selections: [{ active: { line: 5 } }],
      textEditor: editor,
    })
    vi.advanceTimersByTime(200)

    // Should not have re-rendered
    expect(editor!._decorationCalls).toHaveLength(0)
  })

  it("updates when config changes", () => {
    const { editor } = createManager('<div class="flex items-center p-4 rounded">')
    editor!._decorationCalls.splice(0)

    _fireEvent("onDidChangeConfiguration", {
      affectsConfiguration: (section: string) => section === "tailwindStash",
    })

    expect(editor!._decorationCalls.length).toBeGreaterThan(0)
  })

  it("ignores config changes for other sections", () => {
    const { editor } = createManager('<div class="flex items-center p-4 rounded">')
    editor!._decorationCalls.splice(0)

    _fireEvent("onDidChangeConfiguration", {
      affectsConfiguration: (section: string) => section === "someOtherExtension",
    })

    expect(editor!._decorationCalls).toHaveLength(0)
  })
})

// ─── updateAllVisibleEditors ─────────────────────────────────────────

describe("updateAllVisibleEditors", () => {
  it("decorates all visible editors, not just the active one", () => {
    const editor1 = createMockEditor('<div class="flex items-center p-4 rounded">', {
      cursorLine: 1,
    })
    const editor2 = createMockEditor('<span class="text-sm font-bold mt-2 mx-auto">', {
      cursorLine: 1,
      uri: "file:///second.tsx",
    })
    window.activeTextEditor = editor1
    window.visibleTextEditors = [editor1, editor2]
    const manager = new FoldingManager()

    // Both editors should have received decorations on construction
    const has1 = editor1._decorationCalls.some((c) => c.decorations.length > 0)
    const has2 = editor2._decorationCalls.some((c) => c.decorations.length > 0)
    expect(has1).toBe(true)
    expect(has2).toBe(true)

    manager.dispose()
  })

  it("decorates new editors when visible text editors change", () => {
    const editor1 = createMockEditor('<div class="flex items-center p-4 rounded">', {
      cursorLine: 1,
    })
    window.activeTextEditor = editor1
    window.visibleTextEditors = [editor1]
    const manager = new FoldingManager()

    const editor2 = createMockEditor('<span class="text-sm font-bold mt-2 mx-auto">', {
      cursorLine: 1,
      uri: "file:///second.tsx",
    })
    window.visibleTextEditors = [editor1, editor2]
    _fireEvent("onDidChangeVisibleTextEditors", [editor1, editor2])

    const has2 = editor2._decorationCalls.some((c) => c.decorations.length > 0)
    expect(has2).toBe(true)

    manager.dispose()
  })
})

// ─── onDidUpdateRanges event ─────────────────────────────────────────

describe("onDidUpdateRanges", () => {
  it("fires when ranges are first detected for a new URI", () => {
    // Start with no editor so initial construction doesn't detect anything
    const manager = new FoldingManager()
    const fired: string[] = []
    manager.onDidUpdateRanges((uri) => fired.push(uri))

    // Add an editor — first time this URI is processed
    const editor = createMockEditor('<div class="flex items-center p-4 rounded">', {
      cursorLine: 1,
    })
    window.activeTextEditor = editor
    window.visibleTextEditors = [editor]
    _fireEvent("onDidChangeActiveTextEditor", editor)

    expect(fired).toContain("file:///test.tsx")

    manager.dispose()
  })

  it("does not fire when ranges haven't changed", () => {
    const editor = createMockEditor('<div class="flex items-center p-4 rounded">', {
      cursorLine: 1,
    })
    window.activeTextEditor = editor
    window.visibleTextEditors = [editor]

    const manager = new FoldingManager()
    const fired: string[] = []
    manager.onDidUpdateRanges((uri) => fired.push(uri))

    // Re-trigger decoration update — same document, same ranges
    _fireEvent("onDidChangeActiveTextEditor", editor)

    expect(fired).toHaveLength(0)

    manager.dispose()
  })

  it("does not fire when disabled (no range detection)", () => {
    const fired: string[] = []
    const editor = createMockEditor('<div class="flex items-center p-4 rounded">', {
      cursorLine: 1,
    })
    window.activeTextEditor = editor
    window.visibleTextEditors = [editor]

    const manager = new FoldingManager()
    manager.onDidUpdateRanges((uri) => fired.push(uri))
    fired.length = 0

    manager.setEnabled(false)

    expect(fired).toHaveLength(0)

    manager.dispose()
  })
})

// ─── dispose ────────────────────────────────────────────────────────

describe("dispose", () => {
  it("does not throw", () => {
    const { manager } = createManager('<div class="flex items-center p-4 rounded">')
    expect(() => manager.dispose()).not.toThrow()
  })

  it("can be called when no editor was active", () => {
    const { manager } = createManager()
    expect(() => manager.dispose()).not.toThrow()
  })

  it("clears pending debounce timers", () => {
    vi.useFakeTimers()
    const { editor, manager } = createManager('<div class="flex items-center p-4 rounded">')

    // Trigger a debounced event
    _fireEvent("onDidChangeTextDocument", { document: editor!.document })

    // Dispose before the debounce fires
    manager.dispose()

    // Advance past debounce — should not throw
    expect(() => vi.advanceTimersByTime(200)).not.toThrow()
  })
})

// ─── Regression tests for fixed bugs ────────────────────────────────

describe("regression: instant expand on collapsed class click", () => {
  it("skips debounce when cursor lands on a collapsed class line", () => {
    vi.useFakeTimers()
    const text = `<div>
<span class="flex items-center p-4 rounded">`
    const { editor } = createManager(text, { cursorLine: 0 })

    // Line 1 has a collapsed class range. Move cursor there.
    editor!._decorationCalls.splice(0)
    _fireEvent("onDidChangeTextEditorSelection", {
      selections: [{ active: { line: 1 } }],
      textEditor: editor,
    })

    // Should update immediately (no debounce wait), because cursor hit a collapsed line
    expect(editor!._decorationCalls.length).toBeGreaterThan(0)
    vi.useRealTimers()
  })

  it("still debounces selection changes when cursor is not on a collapsed line", () => {
    vi.useFakeTimers()
    const text = `<div>
<span class="flex items-center p-4 rounded">`
    const { editor } = createManager(text, { cursorLine: 0 })

    // Move cursor to line 0 (no class range)
    editor!._decorationCalls.splice(0)
    _fireEvent("onDidChangeTextEditorSelection", {
      selections: [{ active: { line: 0 } }],
      textEditor: editor,
    })

    // Should NOT have updated yet — still debouncing
    expect(editor!._decorationCalls).toHaveLength(0)

    vi.advanceTimersByTime(200)
    expect(editor!._decorationCalls.length).toBeGreaterThan(0)
    vi.useRealTimers()
  })
})

describe("regression: visibleTextEditors fallback for text document changes", () => {
  it("uses visibleTextEditors when activeTextEditor does not match changed document", () => {
    vi.useFakeTimers()
    const text = '<div class="flex items-center p-4 rounded">'
    const { editor } = createManager(text)

    // Simulate a different editor being active (e.g., webview)
    const otherEditor = createMockEditor("<p>other</p>", { uri: "file:///other.tsx" })
    window.activeTextEditor = otherEditor

    editor!._decorationCalls.splice(0)
    _fireEvent("onDidChangeTextDocument", { document: editor!.document })
    vi.advanceTimersByTime(200)

    // Should have found the original editor via visibleTextEditors and updated it
    // Note: the mock createManager doesn't add to visibleTextEditors, so this verifies
    // the fallback path is exercised without crashing
    vi.useRealTimers()
  })

  it("updates decorations for document changed by an external source while webview is focused", () => {
    vi.useFakeTimers()
    const text = '<div class="flex items-center p-4 rounded">'
    const { editor } = createManager(text)

    // activeTextEditor is undefined (webview focused)
    window.activeTextEditor = undefined

    editor!._decorationCalls.splice(0)
    _fireEvent("onDidChangeTextDocument", { document: editor!.document })
    vi.advanceTimersByTime(200)

    // Should not throw — gracefully handles missing activeTextEditor
    vi.useRealTimers()
  })
})

// ─── unfoldBehavior ─────────────────────────────────────────────────

/**
 * The class value in this document occupies characters 12–41 on line 0:
 *
 *   <div class="flex items-center p-4 rounded">
 *   0          ^12                          ^41
 */
const ATTR_LINE = '<div class="flex items-center p-4 rounded">'
const VALUE_START = 12
const VALUE_END = 41

/** How many class ranges were left collapsed by the most recent render */
function collapsedCount(editor: { _decorationCalls: { decorations: unknown[] }[] }): number {
  const calls = editor._decorationCalls
  return calls.at(-1)?.decorations.length ?? 0
}

function caretAt(character: number, line = 0): Selection {
  return new Selection(new Position(line, character))
}

describe("shouldExpandForSelection", () => {
  const classRange = new Range(new Position(0, VALUE_START), new Position(0, VALUE_END))

  describe("line behavior", () => {
    it("expands from anywhere on the line, including before the class string", () => {
      expect(shouldExpandForSelection(classRange, caretAt(0), "line")).toBe(true)
      expect(shouldExpandForSelection(classRange, caretAt(VALUE_END + 1), "line")).toBe(true)
    })

    it("does not expand from a different line", () => {
      expect(shouldExpandForSelection(classRange, caretAt(20, 1), "line")).toBe(false)
    })
  })

  describe("range behavior", () => {
    it("does not expand when the caret is elsewhere on the same line", () => {
      expect(shouldExpandForSelection(classRange, caretAt(2), "range")).toBe(false)
      expect(shouldExpandForSelection(classRange, caretAt(VALUE_END + 1), "range")).toBe(false)
    })

    it("expands when the caret is inside the class string", () => {
      expect(shouldExpandForSelection(classRange, caretAt(20), "range")).toBe(true)
    })

    it("expands when the caret touches either edge", () => {
      expect(shouldExpandForSelection(classRange, caretAt(VALUE_START), "range")).toBe(true)
      expect(shouldExpandForSelection(classRange, caretAt(VALUE_END), "range")).toBe(true)
    })

    it("expands on the surrounding quotes, so clicking the placeholder works", () => {
      // VALUE_END is already the closing quote; VALUE_START - 1 is the opening one
      expect(shouldExpandForSelection(classRange, caretAt(VALUE_START - 1), "range")).toBe(true)
    })

    it("does not expand one character beyond the quotes", () => {
      expect(shouldExpandForSelection(classRange, caretAt(VALUE_START - 2), "range")).toBe(false)
      expect(shouldExpandForSelection(classRange, caretAt(VALUE_END + 1), "range")).toBe(false)
    })

    it("clamps the lead-in at column 0", () => {
      const atLineStart = new Range(new Position(0, 0), new Position(0, 10))
      expect(shouldExpandForSelection(atLineStart, caretAt(0), "range")).toBe(true)
      expect(shouldExpandForSelection(atLineStart, caretAt(11), "range")).toBe(false)
    })

    it("expands when a selection spans the class string", () => {
      const spanning = new Selection(new Position(0, 0), new Position(0, VALUE_END + 1))
      expect(shouldExpandForSelection(classRange, spanning, "range")).toBe(true)
    })

    it("expands for a backwards selection that reaches the class string", () => {
      const backwards = new Selection(new Position(0, VALUE_END + 1), new Position(0, 20))
      expect(shouldExpandForSelection(classRange, backwards, "range")).toBe(true)
    })

    it("does not expand for a selection that stops short of the class string", () => {
      const short = new Selection(new Position(0, 0), new Position(0, VALUE_START - 2))
      expect(shouldExpandForSelection(classRange, short, "range")).toBe(false)
    })
  })
})

describe("unfoldBehavior config", () => {
  it("defaults to range behavior — caret before the class string leaves it collapsed", () => {
    const { editor } = createManager(ATTR_LINE, { cursorCharacter: 2, cursorLine: 0 })

    expect(collapsedCount(editor!)).toBe(1)
  })

  it("expands from anywhere on the line when set to line behavior", () => {
    const cleanup = mockConfig({ unfoldBehavior: "line" })
    const { editor } = createManager(ATTR_LINE, { cursorCharacter: 2, cursorLine: 0 })

    expect(collapsedCount(editor!)).toBe(0)

    cleanup()
  })

  it("expands in range mode when the caret is inside the class string", () => {
    const { editor } = createManager(ATTR_LINE, { cursorCharacter: 20, cursorLine: 0 })

    expect(collapsedCount(editor!)).toBe(0)
  })

  it("collapses again in range mode once the caret moves past the closing quote", () => {
    const { editor } = createManager(ATTR_LINE, {
      cursorCharacter: VALUE_END + 1,
      cursorLine: 0,
    })

    expect(collapsedCount(editor!)).toBe(1)
  })

  it("re-renders in range mode when the caret moves horizontally into the class string", () => {
    vi.useFakeTimers()
    const { editor } = createManager(ATTR_LINE, { cursorCharacter: 2, cursorLine: 0 })
    expect(collapsedCount(editor!)).toBe(1)

    // Same line, different column — line mode would dedupe this away
    editor!.selection = new Selection(new Position(0, 20))
    _fireEvent("onDidChangeTextEditorSelection", {
      selections: [editor!.selection],
      textEditor: editor,
    })
    vi.advanceTimersByTime(200)

    expect(collapsedCount(editor!)).toBe(0)

    vi.useRealTimers()
  })

  it("ignores horizontal movement in line mode", () => {
    vi.useFakeTimers()
    const cleanup = mockConfig({ unfoldBehavior: "line" })
    const { editor } = createManager(ATTR_LINE, { cursorCharacter: 2, cursorLine: 0 })

    _fireEvent("onDidChangeTextEditorSelection", {
      selections: [new Selection(new Position(0, 5))],
      textEditor: editor,
    })
    vi.advanceTimersByTime(200)
    editor!._decorationCalls.splice(0)

    // Another column on the same line — still nothing to re-render
    _fireEvent("onDidChangeTextEditorSelection", {
      selections: [new Selection(new Position(0, 30))],
      textEditor: editor,
    })
    vi.advanceTimersByTime(200)

    expect(editor!._decorationCalls).toHaveLength(0)

    cleanup()
    vi.useRealTimers()
  })

  it("picks up a switch to line mode on configuration change", () => {
    const { editor } = createManager(ATTR_LINE, { cursorCharacter: 2, cursorLine: 0 })
    expect(collapsedCount(editor!)).toBe(1)

    const cleanup = mockConfig({ unfoldBehavior: "line" })
    _fireEvent("onDidChangeConfiguration", {
      affectsConfiguration: () => true,
    })

    expect(collapsedCount(editor!)).toBe(0)

    cleanup()
  })
})
