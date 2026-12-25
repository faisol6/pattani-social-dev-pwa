import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import {
  doc,
  getDocFromServer,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from "firebase/firestore";

import { OperationType, getFirebaseClient, handleFirestoreError } from "@/lib/firebase";
import { parseProgressJson } from "@/lib/study-store";
import type { StudyProgressState } from "@/types/study";

const DEVICE_ID_STORAGE_KEY = "pattani-social-dev-pwa:device-id:v1";
const COLLECTION_NAME = "studyProgress";
const MAX_PROGRESS_JSON_BYTES = 240_000;

export interface CloudProgressDoc {
  exists: boolean;
  progress: StudyProgressState | null;
  lastDeviceId: string;
  updatedAtIso: string | null;
}

export interface SignInResult {
  ok: boolean;
  user?: User;
  needsStandaloneBrowser?: boolean;
  errorMessage?: string;
}

export function getOrCreateDeviceId(): string {
  if (typeof window === "undefined") return "server";
  try {
    const existing = window.localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing && existing.length >= 6 && existing.length <= 64) return existing;
    const generated = `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(DEVICE_ID_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `dev-ephemeral-${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function isEmbeddedWebview(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function getStandaloneBrowserUrl(): string {
  if (typeof window === "undefined") return "";
  const url = new URL(window.location.href);
  if (url.hostname === "127.0.0.1") {
    url.hostname = "localhost";
  }
  return url.toString();
}

export async function signInWithGooglePopup(): Promise<SignInResult> {
  if (typeof window === "undefined") return { ok: false, errorMessage: "ไม่รองรับบนเซิร์ฟเวอร์" };
  const standaloneUrl = new URL(window.location.href);
  if (standaloneUrl.hostname === "127.0.0.1") {
    standaloneUrl.hostname = "localhost";
    window.location.replace(standaloneUrl.toString());
    return { ok: false };
  }

  const client = getFirebaseClient();
  if (!client) return { ok: false, errorMessage: "ยังไม่ได้เชื่อมต่อ Firebase" };

  try {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    const cred = await signInWithPopup(client.auth, provider);
    return { ok: true, user: cred.user };
  } catch (err: unknown) {
    const code =
      typeof err === "object" && err !== null && "code" in err
        ? String((err as { code?: unknown }).code)
        : "";
    if (
      code === "auth/popup-blocked" ||
      code === "auth/popup-closed-by-user" ||
      code === "auth/cancelled-popup-request" ||
      code === "auth/unauthorized-domain"
    ) {
      return {
        ok: false,
        needsStandaloneBrowser: true,
        errorMessage:
          code === "auth/unauthorized-domain"
            ? "โดเมนนี้กำลังเปิดใช้งานสิทธิ์ล็อกอิน (รอสัก 1 นาทีแล้วรีเฟรช หรือเปิดในเบราว์เซอร์หลัก)"
            : "หน้าต่างล็อกอินถูกบล็อกหรือถูกปิด กรุณาอนุญาตป๊อปอัปหรือกดเปิดในเบราว์เซอร์หลัก",
      };
    }
    return {
      ok: false,
      errorMessage: "เข้าสู่ระบบ Google ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง",
    };
  }
}

export async function signOutGoogle(): Promise<void> {
  const client = getFirebaseClient();
  if (!client) return;
  await signOut(client.auth);
}

export function subscribeAuthState(callback: (user: User | null) => void): () => void {
  const client = getFirebaseClient();
  if (!client) return () => undefined;
  return onAuthStateChanged(client.auth, callback);
}

function buildWritableFields(progress: StudyProgressState, deviceId: string) {
  const safeDeviceId = deviceId.slice(0, 64) || "dev-unknown";
  let serialized = JSON.stringify(progress);
  if (serialized.length > MAX_PROGRESS_JSON_BYTES) {
    const trimmed: StudyProgressState = {
      ...progress,
      mockHistory: progress.mockHistory.slice(0, 10),
    };
    serialized = JSON.stringify(trimmed);
  }
  const session = progress.quizSession;
  const lastQuizModuleId = Math.min(14, Math.max(1, Math.floor(session.drillModuleId || 1)));
  const rawIdx =
    session.mode === "cheatsheet"
      ? session.cheatIndex
      : session.mode === "mistakes"
        ? session.mistakeIndex
        : (session.drillIndexByModule[lastQuizModuleId] ?? 0);
  const lastQuizQuestionIndex = Math.min(1000, Math.max(0, Math.floor(rawIdx || 0)));
  const answeredCount = Math.min(1000, Math.max(0, Object.keys(progress.answeredQuestions).length));

  return {
    schemaVersion: 2 as const,
    progressJson: serialized,
    lastDeviceId: safeDeviceId,
    lastQuizMode: session.mode,
    lastQuizModuleId,
    lastQuizQuestionIndex,
    answeredCount,
    updatedAt: serverTimestamp(),
  };
}

export async function fetchCloudProgressOnce(uid: string): Promise<CloudProgressDoc> {
  const client = getFirebaseClient();
  if (!client) return { exists: false, progress: null, lastDeviceId: "", updatedAtIso: null };

  const path = `${COLLECTION_NAME}/${uid}`;
  try {
    const snap = await getDocFromServer(doc(client.db, COLLECTION_NAME, uid));
    if (!snap.exists()) {
      return { exists: false, progress: null, lastDeviceId: "", updatedAtIso: null };
    }
    const data = snap.data();
    const rawJson = typeof data.progressJson === "string" ? data.progressJson : "";
    const parsed = rawJson ? parseProgressJson(rawJson) : null;
    const updatedTs =
      data.updatedAt && typeof data.updatedAt.toDate === "function"
        ? data.updatedAt.toDate().toISOString()
        : parsed?.updatedAt ?? null;
    return {
      exists: true,
      progress: parsed,
      lastDeviceId: typeof data.lastDeviceId === "string" ? data.lastDeviceId : "",
      updatedAtIso: updatedTs,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("the client is offline")) {
      console.warn("Firestore offline during initial sync check — continuing with local cache.");
      return { exists: false, progress: null, lastDeviceId: "", updatedAtIso: null };
    }
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export function subscribeCloudProgress(
  uid: string,
  onRemoteData: (docData: CloudProgressDoc) => void,
  onSyncError: (message: string) => void,
): Unsubscribe {
  const client = getFirebaseClient();
  if (!client) return () => undefined;

  const path = `${COLLECTION_NAME}/${uid}`;
  return onSnapshot(
    doc(client.db, COLLECTION_NAME, uid),
    (snap) => {
      if (!snap.exists()) {
        onRemoteData({ exists: false, progress: null, lastDeviceId: "", updatedAtIso: null });
        return;
      }
      const data = snap.data();
      const rawJson = typeof data.progressJson === "string" ? data.progressJson : "";
      const parsed = rawJson ? parseProgressJson(rawJson) : null;
      const updatedTs =
        data.updatedAt && typeof data.updatedAt.toDate === "function"
          ? data.updatedAt.toDate().toISOString()
          : parsed?.updatedAt ?? null;
      onRemoteData({
        exists: true,
        progress: parsed,
        lastDeviceId: typeof data.lastDeviceId === "string" ? data.lastDeviceId : "",
        updatedAtIso: updatedTs,
      });
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.GET, path);
      } catch (wrapped) {
        onSyncError(wrapped instanceof Error ? wrapped.message : String(err));
      }
    },
  );
}

export async function saveCloudProgress(
  uid: string,
  progress: StudyProgressState,
  deviceId: string,
  docExists: boolean,
): Promise<void> {
  const client = getFirebaseClient();
  if (!client) return;

  const path = `${COLLECTION_NAME}/${uid}`;
  const ref = doc(client.db, COLLECTION_NAME, uid);
  const fields = buildWritableFields(progress, deviceId);

  try {
    if (docExists) {
      await updateDoc(ref, fields);
    } else {
      await setDoc(ref, {
        ownerId: uid,
        createdAt: serverTimestamp(),
        ...fields,
      });
    }
  } catch (err: unknown) {
    // Handle race where another device created the doc concurrently (retry once as updateDoc)
    const code =
      typeof err === "object" && err !== null && "code" in err
        ? String((err as { code?: unknown }).code)
        : "";
    if (!docExists && code === "permission-denied") {
      try {
        await updateDoc(ref, fields);
        return;
      } catch (retryErr: unknown) {
        handleFirestoreError(retryErr, OperationType.UPDATE, path);
      }
    }
    handleFirestoreError(err, docExists ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}
