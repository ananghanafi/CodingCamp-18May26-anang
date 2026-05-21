# Requirements Document

## Introduction

The To-Do List Life Dashboard is a personal productivity application that goes beyond a simple task manager. It organizes tasks across multiple life domains (e.g., Work, Health, Personal, Finance, Learning), provides visual progress tracking, supports recurring tasks and deadlines, and surfaces insights to help users maintain balance across all areas of their life. The goal is to give users a single, unified view of their commitments and progress — a "life dashboard" — rather than a flat list of tasks.

## Glossary

- **Task**: A discrete unit of work with a title, optional description, due date, priority, and status.
- **Category**: A named life domain (e.g., Work, Health, Personal, Finance, Learning) used to group tasks.
- **Dashboard**: The main view that aggregates tasks and progress metrics across all categories.
- **Priority**: A ranking of task urgency/importance: Low, Medium, or High.
- **Status**: The current state of a task: Pending, In Progress, or Completed.
- **Recurring Task**: A task that automatically regenerates on a defined schedule (daily, weekly, monthly).
- **Due Date**: The date by which a task should be completed.
- **Progress Metric**: A computed value representing the percentage of completed tasks within a category or overall.
- **Filter**: A user-applied constraint that limits which tasks are displayed.
- **Tag**: A user-defined label that can be applied to tasks for cross-category grouping.
- **System**: The To-Do List Life Dashboard application.

## Requirements

### Requirement 1: Task Creation and Management

**User Story:** As a user, I want to create, edit, and delete tasks with rich metadata, so that I can capture all the details needed to manage my commitments effectively.

#### Acceptance Criteria

1. WHEN a user submits a new task with a non-empty title, THE System SHALL create the task and add it to the task list with a default status of Pending.
2. WHEN a user attempts to create a task with an empty or whitespace-only title, THE System SHALL reject the creation and display a validation error message.
3. WHEN a user edits an existing task, THE System SHALL update the task's fields and preserve all unchanged fields.
4. WHEN a user deletes a task, THE System SHALL permanently remove the task from the task list.
5. THE System SHALL support assigning a Priority (Low, Medium, High) to each task, defaulting to Medium if not specified.
6. THE System SHALL support assigning an optional Due Date to each task.
7. THE System SHALL support assigning one or more Tags to each task.
8. WHEN a user marks a task as Completed, THE System SHALL record the completion timestamp.

---

### Requirement 2: Category Management

**User Story:** As a user, I want to organize my tasks into life-domain categories, so that I can see how my effort is distributed across different areas of my life.

#### Acceptance Criteria

1. THE System SHALL provide a default set of categories: Work, Health, Personal, Finance, and Learning.
2. WHEN a user creates a new category with a unique, non-empty name, THE System SHALL add it to the category list.
3. WHEN a user attempts to create a category with a name that already exists, THE System SHALL reject the creation and display a duplicate-name error.
4. WHEN a user attempts to create a category with an empty or whitespace-only name, THE System SHALL reject the creation and display a validation error.
5. WHEN a user renames a category, THE System SHALL update the category name and preserve all tasks assigned to it.
6. WHEN a user deletes a category that contains tasks, THE System SHALL prompt the user to reassign or delete those tasks before completing the deletion.
7. WHEN a user assigns a task to a category, THE System SHALL associate the task with that category.

---

### Requirement 3: Dashboard and Progress Tracking

**User Story:** As a user, I want a unified dashboard that shows my progress across all life categories, so that I can quickly assess where I am on track and where I need to focus.

#### Acceptance Criteria

1. THE System SHALL display a Dashboard view that shows all categories with their respective Progress Metrics.
2. WHEN tasks are added, completed, or deleted, THE System SHALL recalculate and update the Progress Metric for the affected category immediately.
3. THE System SHALL compute the Progress Metric for a category as the percentage of Completed tasks out of total tasks in that category, rounded to the nearest whole number.
4. THE System SHALL display an overall Progress Metric representing the percentage of all Completed tasks across all categories.
5. WHEN a category contains zero tasks, THE System SHALL display its Progress Metric as 0%.
6. THE System SHALL visually distinguish categories where the Progress Metric is 100% from those where it is below 100%.

---

### Requirement 4: Task Filtering and Sorting

**User Story:** As a user, I want to filter and sort my tasks by various criteria, so that I can focus on what matters most at any given time.

#### Acceptance Criteria

1. WHEN a user applies a filter by Category, THE System SHALL display only tasks belonging to the selected category.
2. WHEN a user applies a filter by Status, THE System SHALL display only tasks matching the selected status.
3. WHEN a user applies a filter by Priority, THE System SHALL display only tasks matching the selected priority.
4. WHEN a user applies a filter by Tag, THE System SHALL display only tasks that have the selected tag.
5. WHEN a user applies multiple filters simultaneously, THE System SHALL display only tasks that satisfy all active filters.
6. WHEN a user sorts tasks by Due Date, THE System SHALL order tasks with the earliest due date first, placing tasks with no due date at the end.
7. WHEN a user sorts tasks by Priority, THE System SHALL order tasks from High to Low priority.
8. WHEN a user clears all filters, THE System SHALL display all tasks.

---

### Requirement 5: Recurring Tasks

**User Story:** As a user, I want to define recurring tasks on a schedule, so that I can automatically track repeating commitments without manually re-creating them.

#### Acceptance Criteria

1. WHEN a user creates a recurring task with a schedule (daily, weekly, or monthly), THE System SHALL store the recurrence rule alongside the task.
2. WHEN a recurring task is marked as Completed, THE System SHALL automatically generate the next instance of that task according to its recurrence rule, with a status of Pending.
3. THE System SHALL set the Due Date of the next recurring task instance to the appropriate future date based on the recurrence rule and the original Due Date.
4. WHEN a user deletes a recurring task, THE System SHALL prompt the user to choose between deleting only the current instance or all future instances.
5. IF a recurring task's next instance would have a Due Date in the past, THEN THE System SHALL set the Due Date to the next valid future occurrence.

---

### Requirement 6: Due Date Notifications and Overdue Tracking

**User Story:** As a user, I want to be alerted when tasks are approaching or past their due dates, so that I can prioritize and avoid missing deadlines.

#### Acceptance Criteria

1. WHEN the current date equals the Due Date of a Pending or In Progress task, THE System SHALL mark that task as "Due Today" and surface it prominently on the Dashboard.
2. WHEN the current date is past the Due Date of a Pending or In Progress task, THE System SHALL mark that task as "Overdue".
3. THE System SHALL display the count of Overdue tasks on the Dashboard.
4. WHEN a user views the Dashboard, THE System SHALL display all "Due Today" tasks in a dedicated section.
5. IF a task is marked as Completed, THEN THE System SHALL remove any "Overdue" or "Due Today" designation from that task.

---

### Requirement 7: Data Persistence

**User Story:** As a user, I want my tasks and settings to be saved automatically, so that my data is not lost when I close or refresh the application.

#### Acceptance Criteria

1. WHEN a task is created, updated, or deleted, THE System SHALL persist the change to storage immediately.
2. WHEN a category is created, renamed, or deleted, THE System SHALL persist the change to storage immediately.
3. WHEN the application loads, THE System SHALL restore all tasks, categories, and settings from storage.
4. IF storage is unavailable or corrupted, THEN THE System SHALL display an error message and allow the user to continue with an empty state.
5. THE System SHALL serialize all task and category data to a structured format (JSON) for storage.
6. FOR ALL task objects, serializing then deserializing SHALL produce an equivalent task object (round-trip property).

---

### Requirement 8: Search

**User Story:** As a user, I want to search for tasks by keyword, so that I can quickly locate specific tasks without manually browsing.

#### Acceptance Criteria

1. WHEN a user enters a search query, THE System SHALL return all tasks whose title or description contains the query string (case-insensitive).
2. WHEN a search query matches zero tasks, THE System SHALL display an empty results state with a message indicating no tasks were found.
3. WHEN a user clears the search query, THE System SHALL restore the full task list (subject to any active filters).
4. THE System SHALL perform search matching in a case-insensitive manner.
