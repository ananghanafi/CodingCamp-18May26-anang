# Design Document: To-Do List Life Dashboard

## Overview

The To-Do List Life Dashboard is a frontend-only personal productivity web application. It gives users a unified "life dashboard" view of their tasks organized across multiple life domains, with visual progress tracking, recurring task support, due-date awareness, and fast keyword search — all persisted locally in the browser.

### Tech Stack

| Layer | Choice | Rationale |
|---|---|---|
| Framework | **React 18** (with Vite) | Component model maps naturally to the dashboard's card-based UI; large ecosystem; fast HMR with Vite |
| Language | **TypeScript** | Type safety for the rich task/category data model; catches serialization bugs at compile time |
| State Management | **Zustand** | Lightweight, no boilerplate; easy middleware for localStorage persistence |
| Styling | **Tailwind CSS** | Utility-first; rapid iteration on dashboard layouts without a separate CSS file per component |
| Date Handling | **date-fns** | Tree-shakeable, immutable date utilities; no heavy Moment.js dependency |
| Property-Based Testing | **fast-check** | Mature PBT library for TypeScript/JavaScript; integrates with Vitest |
| Unit/Integration Testing | **Vitest** + **React Testing Library** | Native ESM support; same config as Vite; RTL for component interaction tests |
| Persistence | **localStorage** (via Zustand `persist` middleware) | No backend required; survives page refresh; JSON serialization built-in |

### Key Design Decisions

1. **No backend / no auth** — This is a personal, single-user application. All data lives in `localStorage`. This keeps the architecture simple and the app instantly deployable as a static site.
2. **Zustand over Redux** — The state shape is a flat store of tasks and categories. Zustand's minimal API avoids Redux boilerplate while still supporting middleware (persist, devtools).
3. **date-fns over native Date** — Recurring task date arithmetic (add 1 day / 7 days / 1 month) is error-prone with raw `Date`. `date-fns` provides `addDays`, `addWeeks`, `addMonths`, `isPast`, `isToday`, and `startOfDay` as pure functions, making them easy to unit-test.
4. **Derived state for progress metrics** — Progress percentages are computed on the fly from the task list rather than stored. This avoids stale-metric bugs and keeps the store as the single source of truth.

---

## Architecture

The application follows a **unidirectional data flow** pattern:

```
User Interaction
      │
      ▼
React Components  ──(dispatch actions)──▶  Zustand Store
      │                                          │
      │◀──────────(reactive re-render)───────────┤
      │                                          │
      │                                    localStorage
      │                                    (persist middleware)
      ▼
  Rendered UI
```

### Module Structure

```
src/
├── components/
│   ├── dashboard/
│   │   ├── Dashboard.tsx          # Main dashboard view
│   │   ├── CategoryCard.tsx       # Per-category progress card
│   │   ├── OverallProgress.tsx    # Global progress bar
│   │   ├── DueTodaySection.tsx    # "Due Today" task list
│   │   └── OverdueSection.tsx     # Overdue task count + list
│   ├── tasks/
│   │   ├── TaskList.tsx           # Filtered/sorted task list
│   │   ├── TaskItem.tsx           # Single task row
│   │   ├── TaskForm.tsx           # Create / edit task modal
│   │   └── TaskFilters.tsx        # Filter + sort controls
│   ├── categories/
│   │   ├── CategoryList.tsx       # Category management sidebar
│   │   └── CategoryForm.tsx       # Create / rename category modal
│   └── shared/
│       ├── ProgressBar.tsx        # Reusable progress bar
│       ├── Badge.tsx              # Priority / status badges
│       └── SearchBar.tsx          # Global search input
├── store/
│   ├── taskStore.ts               # Zustand store: tasks slice
│   ├── categoryStore.ts           # Zustand store: categories slice
│   └── index.ts                   # Combined store export
├── lib/
│   ├── recurrence.ts              # Recurring task date logic
│   ├── filters.ts                 # Filter + sort pure functions
│   ├── search.ts                  # Search matching pure function
│   ├── progress.ts                # Progress metric computation
│   └── serialization.ts           # JSON serialize / deserialize
├── types/
│   └── index.ts                   # Shared TypeScript types
├── hooks/
│   ├── useTasks.ts                # Selector hooks for task state
│   └── useCategories.ts           # Selector hooks for category state
└── App.tsx
```

### Data Flow for Key Operations

**Task creation:**
`TaskForm` → `taskStore.addTask(task)` → Zustand updates state → `persist` middleware writes to `localStorage` → components re-render with new task → `progress.ts` recomputes metrics.

**Recurring task completion:**
`TaskItem` marks complete → `taskStore.completeTask(id)` → store calls `recurrence.nextInstance(task)` → new task appended to store → both tasks persisted.

**Filter/sort:**
`TaskFilters` updates `filterState` in store → `TaskList` reads `useTasks(filters)` selector → `filters.ts` pure function applied → filtered list rendered.

---

## Components and Interfaces

### Store Actions Interface

```typescript
// taskStore.ts
interface TaskStore {
  tasks: Task[];
  addTask(task: Omit<Task, 'id' | 'createdAt'>): void;
  updateTask(id: string, updates: Partial<Task>): void;
  deleteTask(id: string, deleteMode?: 'single' | 'all-future'): void;
  completeTask(id: string): void;
}

// categoryStore.ts
interface CategoryStore {
  categories: Category[];
  addCategory(name: string): void;
  renameCategory(id: string, newName: string): void;
  deleteCategory(id: string, taskAction: 'reassign' | 'delete', reassignTo?: string): void;
}
```

### Filter State Interface

```typescript
interface FilterState {
  categoryId: string | null;
  status: TaskStatus | null;
  priority: Priority | null;
  tag: string | null;
  sortBy: 'dueDate' | 'priority' | null;
  searchQuery: string;
}
```

### Pure Function Interfaces

```typescript
// lib/filters.ts
function applyFilters(tasks: Task[], filters: FilterState): Task[];
function sortTasks(tasks: Task[], sortBy: FilterState['sortBy']): Task[];

// lib/search.ts
function searchTasks(tasks: Task[], query: string): Task[];

// lib/progress.ts
function categoryProgress(tasks: Task[], categoryId: string): number;
function overallProgress(tasks: Task[]): number;

// lib/recurrence.ts
function nextInstance(task: Task): Task;
function nextDueDate(currentDue: Date, rule: RecurrenceRule): Date;

// lib/serialization.ts
function serializeTask(task: Task): string;
function deserializeTask(json: string): Task;
function serializeStore(store: AppState): string;
function deserializeStore(json: string): AppState;
```

---

## Data Models

```typescript
// types/index.ts

export type Priority = 'Low' | 'Medium' | 'High';
export type TaskStatus = 'Pending' | 'In Progress' | 'Completed';
export type RecurrenceFrequency = 'daily' | 'weekly' | 'monthly';

export interface RecurrenceRule {
  frequency: RecurrenceFrequency;
  /** ISO date string of the original anchor due date */
  anchorDate: string;
}

export interface Task {
  id: string;                        // UUID v4
  title: string;                     // Non-empty, trimmed
  description?: string;
  categoryId: string;                // FK → Category.id
  priority: Priority;                // Default: 'Medium'
  status: TaskStatus;                // Default: 'Pending'
  tags: string[];                    // User-defined labels
  dueDate?: string;                  // ISO date string (YYYY-MM-DD)
  recurrence?: RecurrenceRule;       // Present only for recurring tasks
  completedAt?: string;              // ISO datetime string, set on completion
  createdAt: string;                 // ISO datetime string
  /** True if this task was auto-generated from a recurring parent */
  isRecurringInstance: boolean;
  /** ID of the original recurring task (if isRecurringInstance) */
  recurringParentId?: string;
}

export interface Category {
  id: string;                        // UUID v4
  name: string;                      // Unique, non-empty, trimmed
  /** ISO datetime string of creation */
  createdAt: string;
  /** Whether this is one of the 5 built-in default categories */
  isDefault: boolean;
}

export interface AppState {
  tasks: Task[];
  categories: Category[];
  filters: FilterState;
  version: number;                   // Schema version for future migrations
}

export interface FilterState {
  categoryId: string | null;
  status: TaskStatus | null;
  priority: Priority | null;
  tag: string | null;
  sortBy: 'dueDate' | 'priority' | null;
  searchQuery: string;
}
```

### Default Categories (seeded on first load)

| id | name | isDefault |
|---|---|---|
| `cat-work` | Work | true |
| `cat-health` | Health | true |
| `cat-personal` | Personal | true |
| `cat-finance` | Finance | true |
| `cat-learning` | Learning | true |

### Progress Metric Formula

```
categoryProgress(categoryId) =
  tasks.filter(t => t.categoryId === categoryId && t.status === 'Completed').length
  ÷
  tasks.filter(t => t.categoryId === categoryId).length
  × 100
  (rounded to nearest integer; returns 0 if denominator is 0)

overallProgress() =
  tasks.filter(t => t.status === 'Completed').length
  ÷
  tasks.length
  × 100
  (rounded to nearest integer; returns 0 if tasks.length === 0)
```

### Due Date Status Logic

Evaluated on every render using `date-fns`:

```
isOverdue(task)   = task.status !== 'Completed'
                    && task.dueDate !== undefined
                    && isPast(startOfDay(parseISO(task.dueDate)))
                    && !isToday(parseISO(task.dueDate))

isDueToday(task)  = task.status !== 'Completed'
                    && task.dueDate !== undefined
                    && isToday(parseISO(task.dueDate))
```

### Recurring Task Next-Instance Logic

```
nextDueDate(currentDue, rule):
  candidate = currentDue + rule.frequency (addDays/addWeeks/addMonths)
  WHILE candidate is in the past:
    candidate = candidate + rule.frequency
  RETURN candidate

nextInstance(task):
  newDue = nextDueDate(parseISO(task.dueDate), task.recurrence)
  RETURN { ...task, id: uuid(), status: 'Pending', dueDate: newDue.toISOString(),
           completedAt: undefined, createdAt: now(), isRecurringInstance: true,
           recurringParentId: task.recurringParentId ?? task.id }
```

---
## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

The property-based testing library used is **fast-check** (TypeScript/JavaScript). Each property test runs a minimum of **100 iterations**.

---

### Property 1: Valid task creation produces a Pending task

*For any* non-empty, non-whitespace-only title string, calling `addTask` with that title SHALL result in a new task appearing in the task list with `status === 'Pending'`.

**Validates: Requirements 1.1**

---

### Property 2: Whitespace-only titles are rejected

*For any* string composed entirely of whitespace characters (spaces, tabs, newlines, or combinations thereof), calling `addTask` with that string as the title SHALL leave the task list unchanged.

**Validates: Requirements 1.2**

---

### Property 3: Task update preserves unchanged fields

*For any* existing task and *any* partial update object (a subset of task fields), calling `updateTask` SHALL update only the specified fields and leave all other fields identical to their original values.

**Validates: Requirements 1.3**

---

### Property 4: Task deletion removes the task

*For any* task list containing at least one task, deleting a randomly selected task SHALL result in that task no longer appearing in the task list, while all other tasks remain unchanged.

**Validates: Requirements 1.4**

---

### Property 5: Default priority is Medium

*For any* task created without an explicit priority value, the stored task SHALL have `priority === 'Medium'`.

**Validates: Requirements 1.5**

---

### Property 6: Task completion records a timestamp

*For any* task in Pending or In Progress status, calling `completeTask` SHALL result in the task having a valid ISO datetime string in its `completedAt` field.

**Validates: Requirements 1.8**

---

### Property 7: Valid category names are accepted

*For any* non-empty, non-whitespace-only string that does not already exist as a category name, calling `addCategory` SHALL add a new category with that name to the category list.

**Validates: Requirements 2.2**

---

### Property 8: Duplicate category names are rejected

*For any* category name already present in the category list, calling `addCategory` with the same name SHALL leave the category list unchanged.

**Validates: Requirements 2.3**

---

### Property 9: Whitespace-only category names are rejected

*For any* string composed entirely of whitespace characters, calling `addCategory` with that string SHALL leave the category list unchanged.

**Validates: Requirements 2.4**

---

### Property 10: Category rename preserves task associations

*For any* category containing tasks, renaming that category SHALL not change the `categoryId` of any task associated with it — all tasks SHALL remain associated with the same category after the rename.

**Validates: Requirements 2.5**

---

### Property 11: Category deletion correctly handles tasks

*For any* category containing tasks:
- When deleted with `taskAction === 'delete'`, no tasks with that `categoryId` SHALL remain in the task list.
- When deleted with `taskAction === 'reassign'` and a valid `reassignTo` category ID, all tasks previously in the deleted category SHALL have their `categoryId` updated to `reassignTo`.

**Validates: Requirements 2.6**

---

### Property 12: Progress metric formula correctness

*For any* collection of tasks belonging to a category (including the empty collection), `categoryProgress(tasks, categoryId)` SHALL equal `Math.round(completedCount / totalCount * 100)` where `completedCount` is the number of tasks with `status === 'Completed'` and `totalCount` is the total number of tasks in that category. When `totalCount === 0`, the result SHALL be `0`.

The same formula SHALL hold for `overallProgress(tasks)` computed across all tasks regardless of category.

**Validates: Requirements 3.2, 3.3, 3.4, 3.5**

---

### Property 13: Multi-filter conjunction correctness

*For any* task list and *any* combination of active filters (category, status, priority, tag — any subset), `applyFilters(tasks, filters)` SHALL return exactly the tasks that satisfy **all** active filter conditions simultaneously. No task satisfying all conditions SHALL be excluded, and no task failing any condition SHALL be included.

**Validates: Requirements 4.1, 4.2, 4.3, 4.4, 4.5**

---

### Property 14: Due-date sort ordering invariant

*For any* task list sorted by due date, *for any* two adjacent tasks in the result, the earlier task's due date SHALL be ≤ the later task's due date. Tasks with no due date SHALL appear after all tasks that have a due date.

**Validates: Requirements 4.6**

---

### Property 15: Priority sort ordering invariant

*For any* task list sorted by priority, no task with priority `'Low'` SHALL appear before a task with priority `'Medium'` or `'High'`, and no task with priority `'Medium'` SHALL appear before a task with priority `'High'`.

**Validates: Requirements 4.7**

---

### Property 16: Clearing filters restores full task list

*For any* task list with *any* combination of active filters applied, clearing all filters (setting all filter fields to `null` / empty string) SHALL result in `applyFilters` returning all tasks in the list.

**Validates: Requirements 4.8**

---

### Property 17: Recurring task completion generates a future-dated Pending instance

*For any* recurring task (with any recurrence frequency: daily, weekly, or monthly) and *any* due date (including past dates), calling `completeTask` SHALL generate a new task instance with:
- `status === 'Pending'`
- `recurrence` rule identical to the original
- `dueDate` set to a date that is strictly in the future relative to the current date

**Validates: Requirements 5.2, 5.3, 5.5**

---

### Property 18: Recurring task deletion modes

*For any* family of recurring task instances sharing a `recurringParentId`:
- Deleting with `deleteMode === 'single'` SHALL remove exactly one task and leave all others unchanged.
- Deleting with `deleteMode === 'all-future'` SHALL remove all tasks sharing the same `recurringParentId`.

**Validates: Requirements 5.4**

---

### Property 19: Due-today and overdue classification

*For any* task with `status !== 'Completed'`:
- If `dueDate` equals today's date, `isDueToday(task)` SHALL return `true` and `isOverdue(task)` SHALL return `false`.
- If `dueDate` is strictly before today, `isOverdue(task)` SHALL return `true` and `isDueToday(task)` SHALL return `false`.
- The count of overdue tasks displayed on the Dashboard SHALL equal `tasks.filter(isOverdue).length`.

**Validates: Requirements 6.1, 6.2, 6.3**

---

### Property 20: Completed tasks lose due-date designations

*For any* task with *any* due date (past, today, or future), marking it as Completed SHALL result in both `isOverdue(task)` and `isDueToday(task)` returning `false`.

**Validates: Requirements 6.5**

---

### Property 21: Task serialization round-trip

*For any* valid `Task` object (with any combination of optional fields present or absent), `deserializeTask(serializeTask(task))` SHALL produce an object that is deeply equal to the original task.

**Validates: Requirements 7.5, 7.6**

---

### Property 22: AppState serialization round-trip

*For any* valid `AppState` object (containing any number of tasks and categories), `deserializeStore(serializeStore(state))` SHALL produce an object that is deeply equal to the original state.

**Validates: Requirements 7.3**

---

### Property 23: Case-insensitive search correctness

*For any* task list and *any* search query string:
- `searchTasks(tasks, query)` SHALL return all tasks whose `title` or `description` contains `query` as a substring (case-insensitive), and SHALL exclude all tasks that do not.
- `searchTasks(tasks, query.toUpperCase())` SHALL return the same set of tasks as `searchTasks(tasks, query.toLowerCase())`.

**Validates: Requirements 8.1, 8.4**

---

### Property 24: Clearing search restores full task list

*For any* task list, applying a search query and then clearing it (setting `searchQuery` to `''`) SHALL result in `searchTasks` returning all tasks (subject to any other active filters).

**Validates: Requirements 8.3**

---
## Error Handling

### Validation Errors

| Trigger | Behavior |
|---|---|
| Empty / whitespace-only task title | Reject creation; display inline validation message below the title field |
| Empty / whitespace-only category name | Reject creation; display inline validation message |
| Duplicate category name | Reject creation; display "A category with this name already exists" |
| Task assigned to non-existent category | Reject; display "Selected category no longer exists" |

### Storage Errors

| Trigger | Behavior |
|---|---|
| `localStorage` unavailable (private browsing, quota exceeded) | Display a dismissible banner: "Storage unavailable — changes will not be saved." App continues with in-memory state. |
| Corrupted / unparseable JSON in `localStorage` | Log the error to console; clear the corrupted key; initialize with default state (5 default categories, empty task list); display a one-time toast: "Saved data could not be loaded. Starting fresh." |
| `localStorage` quota exceeded on write | Display a toast: "Storage limit reached. Please delete some tasks to free space." Do not discard the in-memory change. |

### Recurring Task Edge Cases

| Trigger | Behavior |
|---|---|
| Next recurring due date falls in the past | Advance the date by the recurrence interval until it is in the future (loop in `nextDueDate`) |
| Recurring task has no due date | Skip due-date generation; new instance inherits `dueDate: undefined` |

### Error Boundary

A React Error Boundary wraps the entire application. If an unhandled render error occurs, the boundary displays a fallback UI with a "Reload" button rather than a blank screen.

---

## Testing Strategy

### Overview

The testing strategy uses a **dual approach**: property-based tests for universal correctness guarantees and unit/integration tests for specific examples, edge cases, and UI behavior.

### Property-Based Tests (fast-check + Vitest)

Each of the 24 Correctness Properties above is implemented as a single `fc.assert(fc.property(...))` test. Configuration:

- **Minimum iterations**: 100 per property (fast-check default is 100; increase to 200 for serialization properties)
- **Seed**: Fixed seed in CI for reproducibility; random seed in local development
- **Tag format**: Each test is annotated with a comment:
  ```typescript
  // Feature: todo-life-dashboard, Property 1: Valid task creation produces a Pending task
  ```

**Generators needed:**

| Generator | Description |
|---|---|
| `arbNonEmptyString` | Non-empty, non-whitespace-only string |
| `arbWhitespaceString` | String composed entirely of whitespace characters |
| `arbPriority` | One of `'Low' \| 'Medium' \| 'High'` |
| `arbStatus` | One of `'Pending' \| 'In Progress' \| 'Completed'` |
| `arbRecurrenceFrequency` | One of `'daily' \| 'weekly' \| 'monthly'` |
| `arbTask` | Full `Task` object with all optional fields randomly present/absent |
| `arbCategory` | Full `Category` object |
| `arbAppState` | `AppState` with random tasks and categories |
| `arbFilterState` | `FilterState` with random combination of active filters |
| `arbISODate` | ISO date string (past, present, or future) |
| `arbPastISODate` | ISO date string strictly before today |
| `arbTodayISODate` | ISO date string equal to today |

**Files:**
- `src/lib/__tests__/filters.property.test.ts`
- `src/lib/__tests__/search.property.test.ts`
- `src/lib/__tests__/progress.property.test.ts`
- `src/lib/__tests__/recurrence.property.test.ts`
- `src/lib/__tests__/serialization.property.test.ts`
- `src/store/__tests__/taskStore.property.test.ts`
- `src/store/__tests__/categoryStore.property.test.ts`

### Unit Tests (Vitest)

Focus on specific examples, edge cases, and error conditions not covered by property tests:

- Task form validation UI (empty title shows error message)
- Category form validation UI (duplicate name shows error)
- Dashboard renders correct progress bars for known task sets
- Due Today section renders correct tasks for a known date
- Storage error handling (mocked `localStorage` throwing)
- Corrupted storage recovery (mocked invalid JSON)
- Default categories seeded on first load (smoke test)
- Category at 100% has distinct visual style from category below 100%

**Files:**
- `src/components/**/__tests__/*.test.tsx` (React Testing Library)
- `src/lib/__tests__/*.test.ts` (pure function unit tests)
- `src/store/__tests__/*.test.ts` (store action unit tests)

### Integration Tests (Vitest + jsdom)

Test the full data flow from user action to localStorage:

- Create task → verify localStorage updated
- Delete task → verify localStorage updated
- Reload app → verify state restored from localStorage
- Storage unavailable → verify app renders with empty state

**Files:**
- `src/__tests__/persistence.integration.test.ts`

### Test Commands

```bash
# Run all tests once (CI mode)
npx vitest run

# Run with coverage
npx vitest run --coverage

# Run only property tests
npx vitest run --reporter=verbose src/lib/__tests__/*.property.test.ts
```

### Coverage Targets

| Layer | Target |
|---|---|
| `src/lib/` (pure functions) | 95%+ |
| `src/store/` (store actions) | 90%+ |
| `src/components/` (UI) | 70%+ |
| Overall | 85%+ |
