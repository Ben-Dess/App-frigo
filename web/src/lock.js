import { currentVault, backupVault, autoLock } from "./vault.js";
import { unlock, hasLegacy } from "./local.js";

export function lockScreen($, onReady) {
  const form = $("vault");
  const existing = currentVault() !== null;
  const legacy = hasLegacy();
  form.hidden = false;
  $("restoreLabel").hidden = existing || legacy;
  function display() {
    const restoring = !!$("restore").files.length;
    const setup = !existing && !restoring;
    $("confirmLabel").hidden = !setup;
    $("repeat").disabled = !setup;
    $("repeat").required = setup;
    $("secret").autocomplete = setup ? "new-password" : "current-password";
    $("vaultTitle").textContent = setup
      ? "Protéger mon stock"
      : restoring
        ? "Restaurer mon stock"
        : "Bon retour !";
    $("vaultText").textContent = setup
      ? (legacy
          ? "Ton stock et tes courses seront chiffrés sur cet appareil et remplaceront la copie en clair. "
          : "Tes données resteront sur cet appareil. ") +
        "Choisis une phrase unique de 12 caractères minimum. Garde-la en lieu sûr, elle ne peut pas être récupérée."
      : restoring
        ? "Utilise la phrase secrète de la sauvegarde."
        : "Déverrouille le stock chiffré de cet appareil.";
    $("unlock").textContent = setup
      ? "Chiffrer mon stock"
      : restoring
        ? "Restaurer"
        : "Déverrouiller";
    $("vaultError").textContent = "";
  }
  $("restore").onchange = display;
  display();
  form.onsubmit = async (e) => {
    e.preventDefault();
    if ($("unlock").disabled) return;
    const secret = $("secret").value;
    const file = $("restore").files[0];
    if (
      !existing &&
      !file &&
      (secret.trim().length < 12 || secret !== $("repeat").value)
    ) {
      $("vaultError").textContent =
        "Les phrases doivent être identiques et contenir au moins 12 caractères.";
      return;
    }
    $("unlock").disabled = true;
    try {
      if (file && file.size > 10 * 1024 * 1024) throw Error();
      const vault = await unlock(secret, file ? await file.text() : null);
      form.reset();
      form.hidden = true;
      $("logout").hidden = $("backup").hidden = false;
      $("logout").title = "Verrouiller";
      $("logout").setAttribute("aria-label", "Verrouiller");
      $("backup").onclick = backupVault;
      const lock = () => {
        document.body.hidden = true;
        location.reload();
      };
      $("logout").onclick = lock;
      autoLock(lock);
      onReady(vault);
    } catch (e) {
      $("vaultError").textContent =
        existing || file
          ? "Phrase incorrecte ou sauvegarde illisible."
          : "Impossible de chiffrer le stock. Vérifie le stockage disponible et recharge la page.";
    } finally {
      $("secret").value = $("repeat").value = "";
      $("unlock").disabled = false;
    }
  };
}
