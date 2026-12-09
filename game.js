(function () {
  const scriptUrl = document.currentScript.src;
  const showError = (message) => {
    console.error("[MINCRAFT 2D]", message);
    const toast = document.getElementById("toast");
    if (toast) {
      toast.textContent = message;
      toast.classList.add("show");
    }
  };

  (async () => {
    try {
      if (!("DecompressionStream" in window)) {
        throw new Error("Ce navigateur ne prend pas en charge la décompression gzip. Essaie une version récente de Chrome, Firefox ou Safari.");
      }
      const coreUrl = new URL("./game-core.js.gz", scriptUrl);
      const response = await fetch(coreUrl);
      if (!response.ok) throw new Error("Impossible de charger le moteur du jeu (" + response.status + ").");
      const stream = response.body.pipeThrough(new DecompressionStream("gzip"));
      const source = await new Response(stream).text();
      const blobUrl = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
      const gameScript = document.createElement("script");
      gameScript.src = blobUrl;
      gameScript.onload = () => URL.revokeObjectURL(blobUrl);
      gameScript.onerror = () => showError("Le moteur du jeu n'a pas pu démarrer.");
      document.head.appendChild(gameScript);
    } catch (error) {
      showError(error && error.message ? error.message : "Erreur au chargement du jeu.");
    }
  })();
})();