// IndexedDB requests as promises, for the vault and the notification preferences.
export function idbSettled<T>(
  request: IDBRequest<T>,
  action: string,
): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(new Error(`${action} failed`, { cause: request.error }));
  });
}
