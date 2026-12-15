const key = "mon-frigo-camera";
export function preferredCamera(devices) {
  const back = devices.filter(
    (d) =>
      /back|rear|arrière|arriere|environment/i.test(d.label) &&
      !/ultra|macro|tele|télé|depth|front|avant|0[.,][56]/i.test(d.label),
  );
  return (
    back.find((d) =>
      /main|principal|standard|1\s*[x×]|wide angle|grand.angle/i.test(d.label),
    ) ??
    back.find((d) =>
      /^(back camera|rear camera|caméra arrière)$/i.test(d.label),
    ) ??
    back[0]
  );
}
export function savedCamera() {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
export function rememberCamera(id) {
  try {
    localStorage.setItem(key, id);
  } catch {
    /* navigation privée */
  }
}
export async function cameras() {
  try {
    return (await navigator.mediaDevices.enumerateDevices()).filter(
      (d) => d.kind === "videoinput" && d.deviceId,
    );
  } catch {
    return [];
  }
}
export function capture(id) {
  return navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      ...(id
        ? { deviceId: { exact: id } }
        : { facingMode: { ideal: "environment" } }),
      width: { ideal: 1280 },
      height: { ideal: 720 },
    },
  });
}
