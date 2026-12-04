/**
 * IndexedDB persistence for active workout draft recovery and offline queued mutations.
 * Keeps auth tokens and profile biometrics strictly out of localStorage.
 */

export interface ActiveWorkoutSetDraft {
  setNumber: number;
  reps: number;
  weightKg: number;
  rpe: number | null;
  isCompleted: boolean;
}

export interface ActiveWorkoutExerciseDraft {
  catalogItemId?: string | null;
  name: string;
  muscleGroup: string;
  equipment: string;
  movementPattern: string;
  restSeconds: number;
  notes?: string | null;
  sets: ActiveWorkoutSetDraft[];
}

export interface ActiveWorkoutDraft {
  id: 'current';
  sessionId: string | null;
  planDayId: string | null;
  name: string;
  date: string;
  startedAtMs: number;
  exercises: ActiveWorkoutExerciseDraft[];
  restTimerEndsAtMs: number | null;
  restTimerLabel: string | null;
  restTimerPausedRemainingSec: number | null;
  updatedAtMs: number;
}

export type QueuedWorkoutMutation =
  | {
      id: string;
      kind: 'UPDATE_SESSION';
      sessionId: string;
      idempotencyKey: string;
      payload: {
        name?: string;
        duration?: number;
        weightUnit?: 'KG' | 'LB';
        exercises: Array<{
          catalogItemId?: string;
          name: string;
          muscleGroup: string;
          equipment: string;
          movementPattern: string;
          restSeconds?: number;
          notes?: string;
          sets: Array<{
            setNumber: number;
            reps: number;
            weight: number;
            rpe?: number;
            isCompleted?: boolean;
          }>;
        }>;
      };
      createdAtMs: number;
    }
  | {
      id: string;
      kind: 'COMPLETE_SESSION';
      sessionId: string;
      idempotencyKey: string;
      payload: {
        durationMinutes?: number;
        notes?: string;
      };
      createdAtMs: number;
    }
  | {
      id: string;
      kind: 'LOG_WORKOUT';
      idempotencyKey: string;
      payload: {
        name: string;
        date: string;
        planDayId?: string;
        duration: number;
        weightUnit?: 'KG' | 'LB';
        notes?: string;
        exercises: Array<{
          catalogItemId?: string;
          name: string;
          muscleGroup: string;
          equipment: string;
          movementPattern: string;
          restSeconds?: number;
          notes?: string;
          sets: Array<{
            setNumber: number;
            reps: number;
            weight: number;
            rpe?: number;
            isCompleted?: boolean;
          }>;
        }>;
      };
      createdAtMs: number;
    };

const DB_NAME = 'nutriai_workout_offline_v1';
const DB_VERSION = 1;
const STORE_DRAFTS = 'drafts';
const STORE_QUEUE = 'mutation_queue';

let memoryDraft: ActiveWorkoutDraft | null = null;
let memoryQueue: QueuedWorkoutMutation[] = [];

function openWorkoutDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_DRAFTS)) {
          db.createObjectStore(STORE_DRAFTS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_QUEUE)) {
          db.createObjectStore(STORE_QUEUE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveActiveWorkoutDraft(
  draft: ActiveWorkoutDraft,
): Promise<void> {
  memoryDraft = draft;
  const db = await openWorkoutDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE_DRAFTS, 'readwrite');
    tx.objectStore(STORE_DRAFTS).put(draft);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

export async function loadActiveWorkoutDraft(): Promise<ActiveWorkoutDraft | null> {
  const db = await openWorkoutDb();
  if (!db) return memoryDraft;

  return new Promise((resolve) => {
    const tx = db.transaction(STORE_DRAFTS, 'readonly');
    const req = tx.objectStore(STORE_DRAFTS).get('current');
    req.onsuccess = () =>
      resolve((req.result as ActiveWorkoutDraft | undefined) ?? memoryDraft);
    req.onerror = () => resolve(memoryDraft);
  });
}

export async function clearActiveWorkoutDraft(): Promise<void> {
  memoryDraft = null;
  const db = await openWorkoutDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE_DRAFTS, 'readwrite');
    tx.objectStore(STORE_DRAFTS).delete('current');
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

export async function enqueueWorkoutMutation(
  mutation: QueuedWorkoutMutation,
): Promise<void> {
  memoryQueue = [...memoryQueue.filter((m) => m.id !== mutation.id), mutation];
  const db = await openWorkoutDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE_QUEUE, 'readwrite');
    tx.objectStore(STORE_QUEUE).put(mutation);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

export async function listQueuedWorkoutMutations(): Promise<QueuedWorkoutMutation[]> {
  const db = await openWorkoutDb();
  if (!db) return [...memoryQueue].sort((a, b) => a.createdAtMs - b.createdAtMs);

  return new Promise((resolve) => {
    const tx = db.transaction(STORE_QUEUE, 'readonly');
    const req = tx.objectStore(STORE_QUEUE).getAll();
    req.onsuccess = () => {
      const items = (req.result as QueuedWorkoutMutation[]) ?? memoryQueue;
      resolve([...items].sort((a, b) => a.createdAtMs - b.createdAtMs));
    };
    req.onerror = () =>
      resolve([...memoryQueue].sort((a, b) => a.createdAtMs - b.createdAtMs));
  });
}

export async function removeQueuedWorkoutMutation(id: string): Promise<void> {
  memoryQueue = memoryQueue.filter((m) => m.id !== id);
  const db = await openWorkoutDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE_QUEUE, 'readwrite');
    tx.objectStore(STORE_QUEUE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}
