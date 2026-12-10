// HELPDESK_CATEGORIES used to be a hardcoded array mirroring the backend's
// HelpdeskCategory enum. Categories are now an admin-editable catalog (see
// AdminHelpdeskCategoriesPage) — fetch the live list with
// listHelpdeskCategoriesAdmin()/listHelpdeskCategoriesEss() (api/helpdesk.ts)
// instead of a static array.

// Generic label formatter, NOT category-specific — also used for
// HelpdeskCaseStatus values (e.g. AdminHelpdeskPage's status dropdown) and
// any other SCREAMING_SNAKE_CASE value that needs a human-readable label.
export function helpdeskCategoryLabel(c: string): string {
  return c.replaceAll('_', ' ').replace(/\w\S*/g, (w) => w[0] + w.slice(1).toLowerCase())
}
