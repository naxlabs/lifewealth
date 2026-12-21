/** The minimal PouchDB surface the repositories use, so tests can pass an in-memory database. */
export type Db = PouchDB.Database<object>;

export function isConflict(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { status?: number }).status === 409;
}

export function isNotFound(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { status?: number }).status === 404;
}
