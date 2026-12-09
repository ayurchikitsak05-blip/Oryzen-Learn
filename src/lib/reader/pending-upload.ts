/**
 * A book the student picked outside the reader (the "Add another book" button on Today).
 * Phones only open the file picker straight from a tap, so the tap happens on Today and the
 * chosen file is handed to the reader here, in memory, for the next page to pick up.
 */
let pending: File | null = null;

export function setPendingReaderUpload(file: File | null): void {
  pending = file;
}

/** Returns the waiting file once, then forgets it. */
export function takePendingReaderUpload(): File | null {
  const file = pending;
  pending = null;
  return file;
}
