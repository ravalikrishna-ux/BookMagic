import {
  AdventureFormData,
  FamilyFormData,
  SavedHeroProfile,
  SavedPortrait,
  Storybook,
  StudioView,
  ValentineFormData,
} from "./types";

const DB_NAME = "bookmagic_library_v1";
const DB_VERSION = 3;
const BOOKS_STORE = "books";
const PORTRAITS_STORE = "portraits";
const DRAFTS_STORE = "drafts";
const HEROES_STORE = "heroes";
const DRAFT_KEY = "active_wizard_draft";

export interface WizardDraftState {
  id: string;
  view: StudioView;
  adventureStep: number;
  familyStep: number;
  valentineStep?: number;
  adventureData: AdventureFormData;
  familyData: FamilyFormData;
  valentineData?: ValentineFormData;
  updatedAt: string;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(BOOKS_STORE)) {
        db.createObjectStore(BOOKS_STORE, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(PORTRAITS_STORE)) {
        db.createObjectStore(PORTRAITS_STORE, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(DRAFTS_STORE)) {
        db.createObjectStore(DRAFTS_STORE, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(HEROES_STORE)) {
        db.createObjectStore(HEROES_STORE, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function loadSavedBooks(): Promise<Storybook[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(BOOKS_STORE, "readonly");
      const req = tx.objectStore(BOOKS_STORE).getAll();
      req.onsuccess = () => {
        const items = (req.result as Storybook[]) || [];
        items.sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveBookToLibrary(book: Storybook): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(BOOKS_STORE, "readwrite");
      tx.objectStore(BOOKS_STORE).put(book);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Non-fatal in private browsing
  }
}

export async function deleteBookFromLibrary(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(BOOKS_STORE, "readwrite");
      tx.objectStore(BOOKS_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Non-fatal
  }
}

export async function loadSavedPortraits(): Promise<SavedPortrait[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(PORTRAITS_STORE, "readonly");
      const req = tx.objectStore(PORTRAITS_STORE).getAll();
      req.onsuccess = () => {
        const items = (req.result as SavedPortrait[]) || [];
        items.sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function savePortraitToLibrary(
  portrait: SavedPortrait
): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(PORTRAITS_STORE, "readwrite");
      tx.objectStore(PORTRAITS_STORE).put(portrait);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Non-fatal
  }
}

export async function deletePortraitFromLibrary(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(PORTRAITS_STORE, "readwrite");
      tx.objectStore(PORTRAITS_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Non-fatal
  }
}

export async function loadSavedHeroes(): Promise<SavedHeroProfile[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(HEROES_STORE, "readonly");
      const req = tx.objectStore(HEROES_STORE).getAll();
      req.onsuccess = () => {
        const items = (req.result as SavedHeroProfile[]) || [];
        items.sort(
          (a, b) =>
            new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        );
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveHeroProfile(profile: SavedHeroProfile): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(HEROES_STORE, "readwrite");
      tx.objectStore(HEROES_STORE).put(profile);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Non-fatal
  }
}

export async function deleteHeroProfile(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(HEROES_STORE, "readwrite");
      tx.objectStore(HEROES_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Non-fatal
  }
}

export async function saveWizardDraft(
  draft: Omit<WizardDraftState, "id" | "updatedAt">
): Promise<void> {
  try {
    const db = await openDb();
    const record: WizardDraftState = {
      id: DRAFT_KEY,
      ...draft,
      updatedAt: new Date().toISOString(),
    };
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(DRAFTS_STORE, "readwrite");
      tx.objectStore(DRAFTS_STORE).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Non-fatal
  }
}

export async function loadWizardDraft(): Promise<WizardDraftState | null> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(DRAFTS_STORE, "readonly");
      const req = tx.objectStore(DRAFTS_STORE).get(DRAFT_KEY);
      req.onsuccess = () =>
        resolve((req.result as WizardDraftState | undefined) || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function clearWizardDraft(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(DRAFTS_STORE, "readwrite");
      tx.objectStore(DRAFTS_STORE).delete(DRAFT_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Non-fatal
  }
}
