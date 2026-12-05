import { parseSync, type Plugin } from "vite";
import {
  cleanJsxText,
  collectSonnerToastLocalNames,
  collectTopLevelBoundaries,
  findMemoCallDepsArray,
  getAstArray,
  getAstNode,
  getPropertyKeyName,
  isAstNode,
  isSonnerToastCall,
  objectHasStableIdentity,
  type AstNode,
} from "./src/client/i18n/ast-utils.ts";
import { ZH_SOURCE_COPY } from "./src/client/i18n/messages.ts";

// 允许在 JSX 属性上进行静态字面量本地化的纯展示属性白名单
const SAFE_JSX_PRESENTATION_ATTRS = new Set([
  "placeholder",
  "title",
  "alt",
  "aria-label",
  "aria-description",
  "label",
  "description",
  "subtitle",
  "emptyMessage",
  "emptyTitle",
  "emptyDescription",
  "heading",
  "tooltip",
  "confirmLabel",
  "cancelLabel",
  "submitLabel",
  "successMessage",
  "ctaLabel",
  "buttonLabel",
  "actionLabel",
]);

// 允许在携带稳定标识键的对象上进行本地化的展示字段
const SAFE_OBJECT_DISPLAY_KEYS = new Set([
  "header",
  "help",
  "tooltip",
  "placeholder",
  "label",
  "title",
  "description",
]);

const SKIPPED_JSX_TAGS = new Set(["code", "pre", "script", "style", "svg"]);

type TextEdit = {
  start: number;
  end: number;
  priority: number;
  replacement: string;
};

type WalkState = {
  code: string;
  topLevelBoundaries: Set<AstNode>;
  toastNames: Set<string>;
  edits: TextEdit[];
  replacedStarts: Set<number>;
  activeBoundaries: Set<AstNode>;
  activeMemoArrays: Set<AstNode>;
};

type ScopeFrame = {
  fnDepth: number;
  boundaries: AstNode[];
  memoArrays: AstNode[];
};

function hasApprovedTranslation(text: string): boolean {
  return Object.hasOwn(ZH_SOURCE_COPY, text);
}

function normalizeFilePath(id: string): string {
  const qIndex = id.indexOf("?");
  const clean = qIndex >= 0 ? id.slice(0, qIndex) : id;
  return clean.replace(/\\/g, "/");
}

export function shouldTransformOpenSeoUiFile(id: string): boolean {
  if (id.includes("?url") || id.includes("?raw")) return false;
  const clean = normalizeFilePath(id);
  if (!clean.endsWith(".tsx")) return false;
  if (!clean.includes("/src/client/") && !clean.includes("/src/routes/")) {
    return false;
  }
  return !(
    clean.includes(".test.") ||
    clean.includes(".spec.") ||
    clean.includes("/src/client/i18n/") ||
    clean.includes("/src/client/widgets/") ||
    clean.includes("/src/report-widgets/") ||
    clean.endsWith("/LanguagePreferenceControl.tsx")
  );
}

function markScopeActive(state: WalkState, frame: ScopeFrame) {
  for (const b of frame.boundaries) {
    state.activeBoundaries.add(b);
  }
  if (frame.boundaries.length > 0) {
    for (const arr of frame.memoArrays) {
      state.activeMemoArrays.add(arr);
    }
  }
}

function replaceStringLiteral(
  state: WalkState,
  lit: AstNode,
  frame: ScopeFrame,
  wrapInBraces = false,
) {
  if (lit.type !== "Literal" || typeof lit.value !== "string") return;
  if (state.replacedStarts.has(lit.start)) return;
  const normalized = lit.value.replace(/\s+/g, " ").trim();
  if (normalized !== lit.value || !hasApprovedTranslation(lit.value)) {
    return;
  }

  state.replacedStarts.add(lit.start);
  const callCode = `__t(${JSON.stringify(lit.value)})`;
  state.edits.push({
    start: lit.start,
    end: lit.end,
    priority: 10,
    replacement: wrapInBraces ? `{${callCode}}` : callCode,
  });
  markScopeActive(state, frame);
}

function inspectUiExpression(
  state: WalkState,
  expr: AstNode | null,
  frame: ScopeFrame,
) {
  if (!expr) return;
  if (expr.type === "Literal") {
    replaceStringLiteral(state, expr, frame, false);
    return;
  }
  if (expr.type === "ConditionalExpression") {
    inspectUiExpression(state, getAstNode(expr, "consequent"), frame);
    inspectUiExpression(state, getAstNode(expr, "alternate"), frame);
  }
}

function handleJsxTextNode(
  state: WalkState,
  node: AstNode,
  parent: AstNode | null,
  frame: ScopeFrame,
) {
  const opening = getAstNode(parent, "openingElement");
  const nameNode = getAstNode(opening, "name");
  const tagName =
    nameNode?.type === "JSXIdentifier" && typeof nameNode.name === "string"
      ? nameNode.name
      : null;
  if (tagName && SKIPPED_JSX_TAGS.has(tagName)) return;

  const rawText = typeof node.value === "string" ? node.value : "";
  const { trimmed, leadingSpace, trailingSpace } = cleanJsxText(rawText);
  if (!trimmed || !hasApprovedTranslation(trimmed)) return;

  const lead = leadingSpace ? '{" "}' : "";
  const trail = trailingSpace ? '{" "}' : "";
  state.edits.push({
    start: node.start,
    end: node.end,
    priority: 10,
    replacement: `${lead}{__t(${JSON.stringify(trimmed)})}${trail}`,
  });
  markScopeActive(state, frame);
}

function handleJsxAttributeNode(
  state: WalkState,
  node: AstNode,
  frame: ScopeFrame,
) {
  const attrNameNode = getAstNode(node, "name");
  const attrName =
    attrNameNode?.type === "JSXIdentifier" ? attrNameNode.name : null;
  if (
    typeof attrName !== "string" ||
    !SAFE_JSX_PRESENTATION_ATTRS.has(attrName)
  ) {
    return;
  }
  const val = getAstNode(node, "value");
  if (val?.type === "Literal") {
    replaceStringLiteral(state, val, frame, true);
  } else if (val?.type === "JSXExpressionContainer") {
    inspectUiExpression(state, getAstNode(val, "expression"), frame);
  }
}

function handleObjectNode(state: WalkState, node: AstNode, frame: ScopeFrame) {
  if (frame.fnDepth === 0 || !objectHasStableIdentity(node)) return;
  for (const prop of getAstArray(node, "properties")) {
    if (
      prop.type !== "Property" ||
      prop.method === true ||
      prop.kind !== "init"
    ) {
      continue;
    }
    const keyName = getPropertyKeyName(prop);
    if (keyName && SAFE_OBJECT_DISPLAY_KEYS.has(keyName)) {
      inspectUiExpression(state, getAstNode(prop, "value"), frame);
    }
  }
}

function advanceScopeFrame(
  state: WalkState,
  node: AstNode,
  frame: ScopeFrame,
): ScopeFrame {
  const isFn =
    node.type === "FunctionDeclaration" ||
    node.type === "FunctionExpression" ||
    node.type === "ArrowFunctionExpression";
  const memoDeps = findMemoCallDepsArray(node);
  return {
    fnDepth: isFn ? frame.fnDepth + 1 : frame.fnDepth,
    boundaries: state.topLevelBoundaries.has(node)
      ? [...frame.boundaries, node]
      : frame.boundaries,
    memoArrays: memoDeps ? [...frame.memoArrays, memoDeps] : frame.memoArrays,
  };
}

function visitChildNodes(
  state: WalkState,
  node: AstNode,
  nextFrame: ScopeFrame,
) {
  for (const key of Object.keys(node)) {
    if (key === "span" || key === "start" || key === "end" || key === "loc") {
      continue;
    }
    const child = node[key];
    if (Array.isArray(child)) {
      for (const item of child) {
        if (isAstNode(item)) visitAst(state, item, node, nextFrame);
      }
    } else if (isAstNode(child)) {
      visitAst(state, child, node, nextFrame);
    }
  }
}

function visitAst(
  state: WalkState,
  node: AstNode,
  parent: AstNode | null,
  frame: ScopeFrame,
) {
  const nextFrame = advanceScopeFrame(state, node, frame);

  if (node.type === "JSXText") {
    handleJsxTextNode(state, node, parent, nextFrame);
    return;
  }
  if (
    node.type === "JSXExpressionContainer" &&
    (parent?.type === "JSXElement" || parent?.type === "JSXFragment")
  ) {
    inspectUiExpression(state, getAstNode(node, "expression"), nextFrame);
  } else if (node.type === "JSXAttribute") {
    handleJsxAttributeNode(state, node, nextFrame);
  } else if (node.type === "ObjectExpression") {
    handleObjectNode(state, node, nextFrame);
  } else if (isSonnerToastCall(node, state.toastNames)) {
    const firstArg = getAstArray(node, "arguments")[0] ?? null;
    inspectUiExpression(state, firstArg, nextFrame);
  }

  visitChildNodes(state, node, nextFrame);
}

function appendSubscriptionEdits(state: WalkState) {
  const targets =
    state.activeBoundaries.size > 0
      ? state.activeBoundaries
      : state.topLevelBoundaries;

  for (const fnNode of targets) {
    const body = getAstNode(fnNode, "body");
    if (!body) continue;
    if (body.type === "BlockStatement") {
      state.edits.push({
        start: body.start + 1,
        end: body.start + 1,
        priority: 1,
        replacement: " const __locale = __useLocale(); void __locale;",
      });
    } else {
      state.edits.push({
        start: body.start,
        end: body.start,
        priority: 1,
        replacement:
          "{ const __locale = __useLocale(); void __locale; return (",
      });
      state.edits.push({
        start: body.end,
        end: body.end,
        priority: 20,
        replacement: "); }",
      });
    }
  }

  for (const arrNode of state.activeMemoArrays) {
    const elements = getAstArray(arrNode, "elements");
    const insertPos = arrNode.end - 1;
    const innerText = state.code.slice(arrNode.start + 1, insertPos).trim();
    const hasTrailingComma = innerText.endsWith(",");
    const prefix = elements.length === 0 || hasTrailingComma ? "" : ", ";
    state.edits.push({
      start: insertPos,
      end: insertPos,
      priority: 15,
      replacement: `${prefix}__locale`,
    });
  }
}

/**
 * 对单个 TSX 源文件执行受控的静态 UI 字面量本地化转换（供 Vite 插件与单元测试共用）。
 */
export function transformOpenSeoUiSource(
  code: string,
  filename: string,
): string | null {
  if (code.includes("__openSeoI18nTransformed")) return null;

  let parsed: ReturnType<typeof parseSync>;
  try {
    parsed = parseSync(filename, code);
  } catch {
    return null;
  }
  if (parsed.errors.length > 0 || !isAstNode(parsed.program)) {
    return null;
  }

  const program = parsed.program;
  const state: WalkState = {
    code,
    topLevelBoundaries: collectTopLevelBoundaries(program),
    toastNames: collectSonnerToastLocalNames(program),
    edits: [],
    replacedStarts: new Set<number>(),
    activeBoundaries: new Set<AstNode>(),
    activeMemoArrays: new Set<AstNode>(),
  };

  visitAst(state, program, null, {
    fnDepth: 0,
    boundaries: [],
    memoArrays: [],
  });

  if (state.edits.length === 0) return null;

  appendSubscriptionEdits(state);
  state.edits.sort((a, b) =>
    b.start !== a.start ? b.start - a.start : b.priority - a.priority,
  );

  let out = code;
  for (const edit of state.edits) {
    out = out.slice(0, edit.start) + edit.replacement + out.slice(edit.end);
  }

  return `/* __openSeoI18nTransformed */\nimport { translateSourceCopy as __t, useLocale as __useLocale } from "@/client/i18n/locale";\n${out}`;
}

export function openSeoI18n(): Plugin {
  return {
    name: "open-seo-i18n",
    enforce: "pre",
    transform(code, id) {
      if (!shouldTransformOpenSeoUiFile(id)) return null;
      const transformed = transformOpenSeoUiSource(code, normalizeFilePath(id));
      return transformed ? { code: transformed, map: null } : null;
    },
  };
}
