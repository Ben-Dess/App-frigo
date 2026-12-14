// Ne stocker que le sel, le vecteur d'initialisation et le contenu authentifié.
const utf8 = new TextEncoder();
const keyName = "mon-frigo-vault-v1";
const random = (n) => crypto.getRandomValues(new Uint8Array(n));
function encode(bytes) {
  let text = "";
  for (let i = 0; i < bytes.length; i += 8192)
    text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(text);
}
const decode = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export const currentVault = () => localStorage.getItem(keyName);
async function derive(secret, salt) {
  const base = await crypto.subtle.importKey(
    "raw",
    utf8.encode(secret),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", iterations: 600000, salt },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
async function encrypt(key, salt, data) {
  const iv = random(12);
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    utf8.encode(JSON.stringify(data)),
  );
  return JSON.stringify({
    version: 1,
    salt: encode(salt),
    iv: encode(iv),
    data: encode(new Uint8Array(encrypted)),
  });
}
async function decrypt(key, record) {
  const iv = decode(record.iv);
  if (record.version !== 1 || iv.length !== 12) throw Error();
  const bytes = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    key,
    decode(record.data),
  );
  return JSON.parse(new TextDecoder().decode(bytes));
}
async function openRecord(secret, source) {
  const record = JSON.parse(source);
  if (!record || record.version !== 1) throw Error();
  const salt = decode(record.salt);
  if (salt.length !== 16) throw Error();
  const key = await derive(secret, salt);
  return { salt, key, data: await decrypt(key, record) };
}
export async function readBackup(secret, source) {
  return (await openRecord(secret, source)).data;
}
export async function makeBackup(secret, data) {
  const salt = random(16);
  return encrypt(await derive(secret, salt), salt, data);
}
export async function openVault(secret, initial, backup = null) {
  let previous = currentVault();
  if (backup !== null && previous !== null) throw Error("conflict");
  const source = previous ?? backup;
  const newSalt = source === null ? random(16) : null;
  const { salt, key, data } =
    source === null
      ? { salt: newSalt, key: await derive(secret, newSalt), data: initial }
      : await openRecord(secret, source);
  if (!data) throw Error();
  async function save(next) {
    const payload = await encrypt(key, salt, next);
    if (currentVault() !== previous) throw Error("conflict");
    localStorage.setItem(keyName, payload);
    previous = payload;
  }
  return {
    data,
    save,
    async initialize() {
      if (previous !== null) return;
      await save(data);
      const roundTrip = await decrypt(key, JSON.parse(currentVault()));
      if (JSON.stringify(data) !== JSON.stringify(roundTrip)) throw Error();
    },
  };
}
export function backupVault() {
  const payload = currentVault();
  if (!payload) return;
  downloadBackup(payload);
}
export function downloadBackup(payload) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([payload], { type: "application/json" }),
  );
  link.download =
    "mon-frigo-" + new Date().toLocaleDateString("sv-SE") + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
export function autoLock(lock) {
  const timeout = 5 * 60 * 1000;
  let deadline, alarm;
  function check() {
    if (Date.now() >= deadline) lock();
    else if (!document.hidden) {
      clearTimeout(alarm);
      alarm = setTimeout(check, deadline - Date.now());
    }
  }
  function refresh() {
    if (deadline && Date.now() >= deadline) return lock();
    deadline = Date.now() + timeout;
    clearTimeout(alarm);
    alarm = setTimeout(check, timeout);
  }
  for (const type of ["pointerdown", "keydown", "wheel"])
    window.addEventListener(type, refresh, { passive: true, capture: true });
  document.addEventListener("visibilitychange", check);
  window.addEventListener("pageshow", check);
  window.addEventListener("pagehide", () => {
    document.body.hidden = true;
  });
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) lock();
  });
  window.addEventListener("storage", (e) => {
    if (!e.key || e.key === keyName) lock();
  });
  refresh();
}
