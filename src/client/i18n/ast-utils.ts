// 编译期 AST 节点类型守卫与结构判断工具（严格零类型断言）

export type AstNode = Record<string, unknown> & {
  type: string;
  start: number;
  end: number;
};

export function isAstNode(value: unknown): value is AstNode {
  if (typeof value !== "object" || value === null) return false;
  if (!("type" in value) || !("start" in value) || !("end" in value)) {
    return false;
  }
  return (
    typeof value.type === "string" &&
    typeof value.start === "number" &&
    typeof value.end === "number"
  );
}

export function getAstNode(
  parent: AstNode | null | undefined,
  key: string,
): AstNode | null {
  if (!parent) return null;
  const candidate = parent[key];
  return isAstNode(candidate) ? candidate : null;
}

export function getAstArray(parent: AstNode, key: string): AstNode[] {
  const candidate = parent[key];
  if (!Array.isArray(candidate)) return [];
  const result: AstNode[] = [];
  for (const item of candidate) {
    if (isAstNode(item)) {
      result.push(item);
    }
  }
  return result;
}

const STABLE_OBJECT_ID_KEYS = new Set([
  "id",
  "accessorKey",
  "value",
  "field",
  "key",
  "to",
]);

const TOAST_METHODS = new Set([
  "success",
  "error",
  "info",
  "warning",
  "message",
]);

/**
 * 按照 React / Babel 标准规则折叠 JSXText 空白字符，保持同行前后空格语义不变。
 */
export function cleanJsxText(rawValue: string): {
  trimmed: string;
  leadingSpace: boolean;
  trailingSpace: boolean;
} {
  const lines = rawValue.split(/\r\n|\n|\r/);
  let lastNonEmptyLine = 0;

  for (let i = 0; i < lines.length; i++) {
    if (/[^ \t]/.test(lines[i])) {
      lastNonEmptyLine = i;
    }
  }

  let cleaned = "";
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i].replace(/\t/g, " ");
    if (i > 0) line = line.replace(/^ +/, "");
    if (i < lines.length - 1) line = line.replace(/ +$/, "");
    if (line) {
      if (i !== lastNonEmptyLine) line += " ";
      cleaned += line;
    }
  }

  return {
    leadingSpace: cleaned.startsWith(" "),
    trailingSpace: cleaned.length > 1 && cleaned.endsWith(" "),
    trimmed: cleaned.replace(/\s+/g, " ").trim(),
  };
}

export function getPropertyKeyName(prop: AstNode): string | null {
  if (prop.computed === true) return null;
  const key = getAstNode(prop, "key");
  if (!key) return null;
  if (key.type === "Identifier" && typeof key.name === "string") {
    return key.name;
  }
  if (key.type === "Literal" && typeof key.value === "string") {
    return key.value;
  }
  return null;
}

export function objectHasStableIdentity(objNode: AstNode): boolean {
  for (const prop of getAstArray(objNode, "properties")) {
    if (prop.type !== "Property") continue;
    const keyName = getPropertyKeyName(prop);
    if (keyName && STABLE_OBJECT_ID_KEYS.has(keyName)) {
      return true;
    }
  }
  return false;
}

function isHookOrComponentName(name: unknown): boolean {
  return typeof name === "string" && /^(?:[A-Z]|use[A-Z])/.test(name);
}

function unwrapComponentFunction(init: AstNode | null): AstNode | null {
  if (!init) return null;
  if (
    init.type === "ArrowFunctionExpression" ||
    init.type === "FunctionExpression"
  ) {
    return init;
  }
  if (init.type === "CallExpression") {
    const firstArg = getAstArray(init, "arguments")[0];
    if (
      firstArg &&
      (firstArg.type === "ArrowFunctionExpression" ||
        firstArg.type === "FunctionExpression")
    ) {
      return firstArg;
    }
  }
  return null;
}

function inspectTopLevelStatement(stmt: AstNode, boundaries: Set<AstNode>) {
  if (stmt.type === "FunctionDeclaration") {
    const id = getAstNode(stmt, "id");
    if (id && isHookOrComponentName(id.name)) {
      boundaries.add(stmt);
    }
    return;
  }
  if (stmt.type === "VariableDeclaration") {
    for (const decl of getAstArray(stmt, "declarations")) {
      const id = getAstNode(decl, "id");
      if (id?.type === "Identifier" && isHookOrComponentName(id.name)) {
        const fn = unwrapComponentFunction(getAstNode(decl, "init"));
        if (fn) boundaries.add(fn);
      }
    }
  }
}

/**
 * 收集顶层合法的 React 函数组件与自定义 Hook 节点，用于安全注入响应式语言订阅。
 */
export function collectTopLevelBoundaries(program: AstNode): Set<AstNode> {
  const boundaries = new Set<AstNode>();
  for (const stmt of getAstArray(program, "body")) {
    if (
      stmt.type === "ExportNamedDeclaration" ||
      stmt.type === "ExportDefaultDeclaration"
    ) {
      const decl = getAstNode(stmt, "declaration");
      if (!decl) continue;
      if (decl.type === "FunctionDeclaration" && !getAstNode(decl, "id")) {
        boundaries.add(decl);
      } else {
        inspectTopLevelStatement(decl, boundaries);
      }
    } else {
      inspectTopLevelStatement(stmt, boundaries);
    }
  }
  return boundaries;
}

export function collectSonnerToastLocalNames(program: AstNode): Set<string> {
  const names = new Set<string>();
  for (const stmt of getAstArray(program, "body")) {
    if (stmt.type !== "ImportDeclaration") continue;
    const source = getAstNode(stmt, "source");
    if (source?.value !== "sonner") continue;
    for (const spec of getAstArray(stmt, "specifiers")) {
      if (spec.type !== "ImportSpecifier") continue;
      const imported = getAstNode(spec, "imported");
      const local = getAstNode(spec, "local");
      if (imported?.name === "toast" && typeof local?.name === "string") {
        names.add(local.name);
      }
    }
  }
  return names;
}

export function findMemoCallDepsArray(node: AstNode): AstNode | null {
  if (node.type !== "CallExpression") return null;
  const callee = getAstNode(node, "callee");
  const isUseMemo =
    (callee?.type === "Identifier" && callee.name === "useMemo") ||
    (callee?.type === "MemberExpression" &&
      getAstNode(callee, "property")?.name === "useMemo");
  if (!isUseMemo) return null;
  const deps = getAstArray(node, "arguments")[1];
  return deps?.type === "ArrayExpression" ? deps : null;
}

export function isSonnerToastCall(
  node: AstNode,
  toastNames: Set<string>,
): boolean {
  if (toastNames.size === 0 || node.type !== "CallExpression") return false;
  const callee = getAstNode(node, "callee");
  if (
    callee?.type === "Identifier" &&
    typeof callee.name === "string" &&
    toastNames.has(callee.name)
  ) {
    return true;
  }
  if (callee?.type === "MemberExpression" && callee.computed !== true) {
    const obj = getAstNode(callee, "object");
    const prop = getAstNode(callee, "property");
    return Boolean(
      obj?.type === "Identifier" &&
      typeof obj.name === "string" &&
      toastNames.has(obj.name) &&
      prop?.type === "Identifier" &&
      typeof prop.name === "string" &&
      TOAST_METHODS.has(prop.name),
    );
  }
  return false;
}
