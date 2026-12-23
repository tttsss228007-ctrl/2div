import { promises as fs } from "node:fs";
import path from "node:path";
import { applyAction } from "@/demo/reducer";
import { createSeedState } from "@/demo/seed";
import type { DemoAction, DemoActionResult, DemoState } from "@/demo/types";

const PROJECT_ROOT = process.cwd();
const DEFAULT_RELATIVE_STATE_FILE = path.join(".demo-data", "state.json");

export function getDemoStateFilePath(): string {
  const configured = process.env.DEMO_STATE_FILE;
  const relative = configured && configured.trim() ? configured.trim() : DEFAULT_RELATIVE_STATE_FILE;
  // turbopackIgnore: путь задаётся во время выполнения и ограничен PROJECT_ROOT ниже.
  const absolute = path.resolve(/* turbopackIgnore: true */ PROJECT_ROOT, relative);
  const rootWithSeparator = PROJECT_ROOT.endsWith(path.sep) ? PROJECT_ROOT : `${PROJECT_ROOT}${path.sep}`;
  if (absolute !== PROJECT_ROOT && !absolute.startsWith(rootWithSeparator)) {
    throw new Error("DEMO_STATE_FILE должен находиться внутри PROJECT_ROOT.");
  }
  return absolute;
}

function isNotFound(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "ENOENT"
  );
}

function assertDemoState(value: unknown): asserts value is DemoState {
  if (typeof value !== "object" || value === null) throw new Error("Файл демо-состояния повреждён: ожидался объект.");
  const candidate = value as Partial<DemoState>;
  if (candidate.version !== 1) throw new Error("Файл демо-состояния имеет несовместимую версию.");
  if (
    !Array.isArray(candidate.users) ||
    !Array.isArray(candidate.events) ||
    !Array.isArray(candidate.categories) ||
    !Array.isArray(candidate.registrations) ||
    !Array.isArray(candidate.comments) ||
    !Array.isArray(candidate.reactions) ||
    !Array.isArray(candidate.notifications) ||
    !Array.isArray(candidate.auditLog) ||
    typeof candidate.activeUserId !== "string" ||
    typeof candidate.settings !== "object" ||
    candidate.settings === null
  ) {
    throw new Error("Файл демо-состояния повреждён: не хватает обязательных разделов.");
  }
}

async function writeStateFile(filePath: string, state: DemoState): Promise<void> {
  const dir = path.dirname(filePath);
  await fs.mkdir(dir, { recursive: true });
  const tmpPath = path.join(dir, `.state-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.tmp`);
  await fs.writeFile(tmpPath, `${JSON.stringify(state, null, 2)}\n`, "utf8");
  await fs.rename(tmpPath, filePath);
}

async function readStateFile(): Promise<DemoState> {
  const filePath = getDemoStateFilePath();
  try {
    const raw = await fs.readFile(filePath, "utf8");
    const parsed: unknown = JSON.parse(raw);
    assertDemoState(parsed);
    return parsed;
  } catch (error) {
    if (isNotFound(error)) {
      const seeded = createSeedState();
      await writeStateFile(filePath, seeded);
      return seeded;
    }
    throw error;
  }
}

let queue: Promise<unknown> = Promise.resolve();

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export function getDemoState(): Promise<DemoState> {
  return enqueue(readStateFile);
}

export function performDemoAction(action: DemoAction): Promise<DemoActionResult> {
  return enqueue(async () => {
    const state = await readStateFile();
    const result = applyAction(state, action);
    if (result.ok) await writeStateFile(getDemoStateFilePath(), result.state);
    return result;
  });
}

export function resetDemoState(activeUserId?: string): Promise<DemoState> {
  return enqueue(async () => {
    const seeded = createSeedState();
    if (activeUserId && seeded.users.some((user) => user.id === activeUserId)) {
      seeded.activeUserId = activeUserId;
    }
    await writeStateFile(getDemoStateFilePath(), seeded);
    return seeded;
  });
}
