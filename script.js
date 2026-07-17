/* ==========================================================================
   MonGaz — Application logic
   ========================================================================== */
(function(){
  "use strict";

  // --------------------------------------------------------------------
  // Constantes
  // --------------------------------------------------------------------
  const TARIF_FCFA_PAR_KG = 850; // 10 000 FCFA -> ≈ 11.76 kg

  const DEFAULT_SETTINGS = {
    capaciteKg: 12.5,
    seuilFaible: 30,
    seuilCritique: 15,
    notificationsActives: true,
    darkMode: true,
    langue: "fr",
    consommationKgParJour: 0.35
  };

  const KEYS = {
    user: "mongaz_user",
    settings: "mongaz_settings",
    recharges: "mongaz_recharges",
    niveau: "mongaz_niveau",
    lastAlert: "mongaz_lastAlertStatus"
  };

  // --------------------------------------------------------------------
  // Traductions (sous-ensemble de l'interface)
  // --------------------------------------------------------------------
  const I18N = {
    fr: {
      navAccueil: "Accueil", navHistorique: "Historique", navRecharge: "Recharge",
      navAlertes: "Alertes", navProfil: "Profil", navParams: "Réglages",
      accueilSub: "Voici l'état de votre bouteille de gaz.",
      historiqueTitle: "Historique", historiqueSub: "Toutes vos recharges de gaz.",
      rechargeTitle: "Recharge", rechargeSub: "Entrez le montant payé pour calculer la quantité de gaz.",
      alertesTitle: "Alertes", alertesSub: "Personnalisez les seuils de notification.",
      profilTitle: "Profil", profilSub: "Vos informations personnelles.",
      paramsTitle: "Paramètres", paramsSub: "Personnalisez votre expérience MonGaz.",
      btnCalculer: "Calculer", btnEnregistrer: "Enregistrer la recharge",
      btnModifier: "Modifier", btnSauvegarder: "Sauvegarder",
      btnDeconnexion: "Déconnexion", btnReset: "Réinitialiser l'application",
      bonjour: "Bonjour", bonsoir: "Bonsoir"
    },
    en: {
      navAccueil: "Home", navHistorique: "History", navRecharge: "Refill",
      navAlertes: "Alerts", navProfil: "Profile", navParams: "Settings",
      accueilSub: "Here's the status of your gas bottle.",
      historiqueTitle: "History", historiqueSub: "All your gas refills.",
      rechargeTitle: "Refill", rechargeSub: "Enter the amount paid to calculate the gas quantity.",
      alertesTitle: "Alerts", alertesSub: "Customize notification thresholds.",
      profilTitle: "Profile", profilSub: "Your personal information.",
      paramsTitle: "Settings", paramsSub: "Customize your MonGaz experience.",
      btnCalculer: "Calculate", btnEnregistrer: "Save refill",
      btnModifier: "Edit", btnSauvegarder: "Save",
      btnDeconnexion: "Log out", btnReset: "Reset application",
      bonjour: "Good morning", bonsoir: "Good evening"
    }
  };

  // --------------------------------------------------------------------
  // Stockage (localStorage)
  // --------------------------------------------------------------------
  function getUser(){ try{ return JSON.parse(localStorage.getItem(KEYS.user)); }catch(e){ return null; } }
  function saveUser(u){ localStorage.setItem(KEYS.user, JSON.stringify(u)); }
  function clearUser(){ localStorage.removeItem(KEYS.user); }

  function getSettings(){
    try{
      const s = JSON.parse(localStorage.getItem(KEYS.settings));
      return s ? Object.assign({}, DEFAULT_SETTINGS, s) : Object.assign({}, DEFAULT_SETTINGS);
    }catch(e){ return Object.assign({}, DEFAULT_SETTINGS); }
  }
  function saveSettings(s){ localStorage.setItem(KEYS.settings, JSON.stringify(s)); }

  function getHistorique(){ try{ return JSON.parse(localStorage.getItem(KEYS.recharges)) || []; }catch(e){ return []; } }
  function saveHistorique(list){ localStorage.setItem(KEYS.recharges, JSON.stringify(list)); }

  function getNiveauRaw(){
    try{
      const n = JSON.parse(localStorage.getItem(KEYS.niveau));
      if(n) return n;
    }catch(e){}
    const fresh = { quantiteKg: 0, derniereMaj: Date.now() };
    localStorage.setItem(KEYS.niveau, JSON.stringify(fresh));
    return fresh;
  }
  function saveNiveau(n){ localStorage.setItem(KEYS.niveau, JSON.stringify(n)); }

  // Applique la consommation écoulée depuis la dernière visite
  function applyConsumptionDecay(){
    const settings = getSettings();
    const n = getNiveauRaw();
    const now = Date.now();
    const elapsedDays = (now - n.derniereMaj) / (1000 * 60 * 60 * 24);
    if(elapsedDays > 0){
      n.quantiteKg = Math.max(0, n.quantiteKg - elapsedDays * settings.consommationKgParJour);
      n.derniereMaj = now;
      saveNiveau(n);
    }
    return n;
  }

  // --------------------------------------------------------------------
  // Utilitaires
  // --------------------------------------------------------------------
  function $(id){ return document.getElementById(id); }
  function fmtFCFA(n){ return Math.round(n).toLocaleString("fr-FR") + " FCFA"; }
  function fmtKg(n){ return n.toFixed(2) + " kg"; }
  function fmtDate(iso){
    const d = new Date(iso);
    return d.toLocaleDateString("fr-FR", { day:"2-digit", month:"short", year:"numeric" });
  }
  function validatePhone(raw){
    const digits = (raw || "").replace(/[^\d]/g, "");
    return digits.length >= 8 && digits.length <= 13;
  }
  function setFieldError(wrapperId, hasError){
    const el = $(wrapperId);
    if(!el) return;
    el.classList.toggle("error", !!hasError);
  }

  let toastTimer = null;
  function toast(msg){
    const el = $("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
  }

  function notifierNavigateur(titre, corps){
    if(!("Notification" in window)) return;
    if(Notification.permission === "granted"){
      try{ new Notification(titre, { body: corps, icon: "icons/icon-192.png" }); }catch(e){}
    }
  }
  function demanderPermissionNotif(){
    if("Notification" in window && Notification.permission === "default"){
      Notification.requestPermission();
    }
  }

  // --------------------------------------------------------------------
  // Thème / Langue
  // --------------------------------------------------------------------
  function applyTheme(){
    const s = getSettings();
    if(s.darkMode){ document.body.removeAttribute("data-theme"); }
    else{ document.body.setAttribute("data-theme", "light"); }
  }

  function applyLanguage(){
    const s = getSettings();
    const t = I18N[s.langue] || I18N.fr;

    document.querySelector('.nav-btn[data-page="accueil"] span').textContent = t.navAccueil;
    document.querySelector('.nav-btn[data-page="historique"] span').textContent = t.navHistorique;
    document.querySelector('.nav-btn[data-page="recharge"] span').textContent = t.navRecharge;
    document.querySelector('.nav-btn[data-page="alertes"] span').textContent = t.navAlertes;
    document.querySelector('.nav-btn[data-page="profil"] span').textContent = t.navProfil;
    document.querySelector('.nav-btn[data-page="parametres"] span').textContent = t.navParams;

    document.querySelector("#page-accueil .page-sub").textContent = t.accueilSub;
    document.querySelector("#page-historique .page-title").textContent = t.historiqueTitle;
    document.querySelector("#page-historique .page-sub").textContent = t.historiqueSub;
    document.querySelector("#page-recharge .page-title").textContent = t.rechargeTitle;
    document.querySelector("#page-recharge .page-sub").textContent = t.rechargeSub;
    document.querySelector("#page-alertes .page-title").textContent = t.alertesTitle;
    document.querySelector("#page-alertes .page-sub").textContent = t.alertesSub;
    document.querySelector("#page-profil .page-title").textContent = t.profilTitle;
    document.querySelector("#page-profil .page-sub").textContent = t.profilSub;
    document.querySelector("#page-parametres .page-title").textContent = t.paramsTitle;
    document.querySelector("#page-parametres .page-sub").textContent = t.paramsSub;

    $("btnCalculer").textContent = t.btnCalculer;
    $("btnEnregistrerRecharge").textContent = t.btnEnregistrer;
    $("btnModifierProfil").textContent = t.btnModifier;
    $("btnSauvegarderProfil").textContent = t.btnSauvegarder;
    $("btnDeconnexion").textContent = t.btnDeconnexion;
    $("btnReset").textContent = t.btnReset;

    const hour = new Date().getHours();
    const greet = hour >= 18 || hour < 5 ? t.bonsoir : t.bonjour;
    const user = getUser();
    $("accueilGreeting").textContent = `${greet}${user ? ", " + user.prenom : ""} 👋`;
  }

  // --------------------------------------------------------------------
  // Navigation
  // --------------------------------------------------------------------
  function goToPage(pageId){
    document.querySelectorAll(".page").forEach(p => p.classList.remove("active"));
    const target = $("page-" + pageId);
    if(target) target.classList.add("active");
    document.querySelectorAll(".nav-btn").forEach(b => b.classList.toggle("active", b.dataset.page === pageId));

    if(pageId === "accueil") renderDashboard();
    if(pageId === "historique") renderHistory("");
    if(pageId === "profil") renderProfile();
    if(pageId === "alertes") renderAlertsForm();
    if(pageId === "parametres") renderSettingsForm();

    window.scrollTo(0, 0);
  }

  // --------------------------------------------------------------------
  // Dashboard (Accueil)
  // --------------------------------------------------------------------
  function statusFromPct(pct, settings){
    if(pct <= settings.seuilCritique) return "critique";
    if(pct <= settings.seuilFaible) return "faible";
    return "normal";
  }

  function renderDashboard(){
    const settings = getSettings();
    const n = applyConsumptionDecay();
    const pct = settings.capaciteKg > 0 ? Math.min(100, Math.max(0, (n.quantiteKg / settings.capaciteKg) * 100)) : 0;
    const status = statusFromPct(pct, settings);

    // Jauge bouteille (zone utile : y 40 -> 168, hauteur totale 128)
    const totalH = 128, baseY = 168;
    const h = totalH * (pct / 100);
    const y = baseY - h;
    $("fillLevel").setAttribute("height", h.toFixed(1));
    $("fillLevel").setAttribute("y", y.toFixed(1));
    $("waveGroup").setAttribute("transform", `translate(0,${(y - 6).toFixed(1)})`);
    $("waveGroup").style.display = pct <= 0 ? "none" : "block";

    const colors = {
      normal: ["#34D399", "#22B586"],
      faible: ["#FBBF24", "#E8A317"],
      critique: ["#F87171", "#E14545"]
    };
    $("fillStopTop").setAttribute("stop-color", colors[status][0]);
    $("fillStopBottom").setAttribute("stop-color", colors[status][1]);

    $("bottlePct").textContent = pct.toFixed(0) + "%";
    $("bottlePct").style.color = colors[status][0];
    $("bottleKg").textContent = fmtKg(n.quantiteKg) + " restants";

    const tag = $("bottleStatusTag");
    tag.className = "bottle-status-tag tag-" + status;
    tag.textContent = status === "normal" ? "NORMAL" : status === "faible" ? "FAIBLE" : "CRITIQUE";

    // Stats
    const historique = getHistorique();
    const derniere = historique[0];
    $("statLastAmount").textContent = derniere ? fmtFCFA(derniere.montant) : "—";
    $("statLastDate").textContent = derniere ? fmtDate(derniere.date) : "—";
    $("statConso").textContent = settings.consommationKgParJour.toFixed(2) + " kg/j";
    $("statEtat").textContent = status === "normal" ? "Normal" : status === "faible" ? "Faible" : "Critique";

    checkAndNotify(status, pct);
  }

  function checkAndNotify(status, pct){
    const settings = getSettings();
    const last = localStorage.getItem(KEYS.lastAlert);
    const banner = $("banner");

    if(status === "critique"){
      banner.className = "banner danger show";
      banner.innerHTML = `<span>🔴</span><div><b>Niveau critique</b><span class="body-text">Il ne reste que ${pct.toFixed(0)}% de gaz (${fmtKg(applyConsumptionDecayPeek())}). Rechargez rapidement.</span></div>`;
      if(last !== "critique" && settings.notificationsActives){
        notifierNavigateur("MonGaz — Niveau critique", `Il ne reste que ${pct.toFixed(0)}% de gaz. Rechargez rapidement.`);
      }
      localStorage.setItem(KEYS.lastAlert, "critique");
    } else if(status === "faible"){
      banner.className = "banner warn show";
      banner.innerHTML = `<span>🟠</span><div><b>Niveau faible</b><span class="body-text">Il reste ${pct.toFixed(0)}% de gaz. Pensez à recharger bientôt.</span></div>`;
      if(last !== "faible" && last !== "critique" && settings.notificationsActives){
        notifierNavigateur("MonGaz — Niveau faible", `Il reste ${pct.toFixed(0)}% de gaz.`);
      }
      localStorage.setItem(KEYS.lastAlert, "faible");
    } else {
      banner.className = "banner";
      banner.innerHTML = "";
      localStorage.setItem(KEYS.lastAlert, "normal");
    }
  }
  function applyConsumptionDecayPeek(){
    return getNiveauRaw().quantiteKg;
  }

  // --------------------------------------------------------------------
  // Recharge
  // --------------------------------------------------------------------
  let pendingRecharge = null;

  function handleCalculer(){
    const raw = $("inMontant").value;
    const montant = parseFloat(raw);
    if(!raw || isNaN(montant) || montant <= 0){
      setFieldError("fMontant", true);
      $("rechargeResult").classList.remove("show");
      $("btnEnregistrerRecharge").disabled = true;
      pendingRecharge = null;
      return;
    }
    setFieldError("fMontant", false);
    const kg = montant / TARIF_FCFA_PAR_KG;
    pendingRecharge = { montant, kg };
    $("rechargeKg").textContent = kg.toFixed(2) + " kg";
    $("rechargeResult").classList.add("show");
    $("btnEnregistrerRecharge").disabled = false;
  }

  function handleEnregistrerRecharge(){
    if(!pendingRecharge) return;
    const settings = getSettings();
    const n = applyConsumptionDecay();
    n.quantiteKg = Math.min(settings.capaciteKg, n.quantiteKg + pendingRecharge.kg);
    n.derniereMaj = Date.now();
    saveNiveau(n);

    const pctApres = settings.capaciteKg > 0 ? Math.round((n.quantiteKg / settings.capaciteKg) * 100) : 0;
    const historique = getHistorique();
    historique.unshift({
      date: new Date().toISOString(),
      montant: pendingRecharge.montant,
      quantiteKg: pendingRecharge.kg,
      niveauApres: pctApres
    });
    saveHistorique(historique);

    // Réinitialise l'état d'alerte si le niveau redevient sain
    const status = statusFromPct(pctApres, settings);
    if(status === "normal") localStorage.setItem(KEYS.lastAlert, "normal");

    $("inMontant").value = "";
    $("rechargeResult").classList.remove("show");
    $("btnEnregistrerRecharge").disabled = true;
    pendingRecharge = null;

    toast("Recharge enregistrée ✅");
    goToPage("accueil");
  }

  // --------------------------------------------------------------------
  // Historique
  // --------------------------------------------------------------------
  function renderHistory(filter){
    const list = getHistorique();
    const q = (filter || "").trim().toLowerCase();
    const filtered = !q ? list : list.filter(item => {
      const dateStr = fmtDate(item.date).toLowerCase();
      const montantStr = String(item.montant);
      return dateStr.includes(q) || montantStr.includes(q);
    });

    const container = $("historyList");
    if(filtered.length === 0){
      container.innerHTML = `<div class="empty-state"><span class="emoji">🧾</span>Aucune recharge trouvée.</div>`;
      return;
    }

    container.innerHTML = filtered.map(item => `
      <div class="history-item">
        <div class="history-icon">🔥</div>
        <div class="history-info">
          <div class="history-date">${fmtDate(item.date)}</div>
          <div class="history-amount">${fmtFCFA(item.montant)}</div>
        </div>
        <div class="history-meta">
          <div class="history-kg">+${item.quantiteKg.toFixed(2)} kg</div>
          <div class="history-level">Niveau : ${item.niveauApres}%</div>
        </div>
      </div>
    `).join("");
  }

  // --------------------------------------------------------------------
  // Profil
  // --------------------------------------------------------------------
  function renderProfile(){
    const user = getUser();
    if(!user) return;
    $("pInNom").value = user.nom || "";
    $("pInPrenom").value = user.prenom || "";
    $("pInTel").value = user.telephone || "";
    $("pMarqueGaz").value = user.marqueGaz || "";
    $("pCapaciteGaz").value = user.capaciteGaz || "";
    $("profileName").textContent = `${user.prenom || ""} ${user.nom || ""}`.trim();
    $("profilePhone").textContent = user.telephone || "";

    const initials = ((user.prenom || " ")[0] + (user.nom || " ")[0]).toUpperCase();
    updateAvatar(user, initials);
  }

  function updateAvatar(user, initials){
    const photoEl = $("profilePhoto");
    const initialsEl = $("profileInitials");
    const topbarAvatar = $("topbarAvatar");
    if(user && user.photo){
      photoEl.querySelectorAll("img").forEach(i => i.remove());
      const img = document.createElement("img");
      img.src = user.photo;
      photoEl.insertBefore(img, photoEl.firstChild);
      initialsEl.style.display = "none";
      topbarAvatar.innerHTML = `<img src="${user.photo}" alt="">`;
    } else {
      photoEl.querySelectorAll("img").forEach(i => i.remove());
      initialsEl.style.display = "block";
      initialsEl.textContent = initials;
      topbarAvatar.textContent = initials;
    }
  }

  function toggleProfileEdit(editing){
    ["pInNom", "pInPrenom", "pInTel"].forEach(id => $(id).disabled = !editing);
    $("btnModifierProfil").style.display = editing ? "none" : "flex";
    $("btnSauvegarderProfil").style.display = editing ? "flex" : "none";
  }

  function handleSauvegarderProfil(){
    const nom = $("pInNom").value.trim();
    const prenom = $("pInPrenom").value.trim();
    const tel = $("pInTel").value.trim();
    const marqueGaz = $("pMarqueGaz").value;
    const capaciteGaz = parseFloat($("pCapaciteGaz").value);
    let valid = true;

    if(!nom || !prenom){ valid = false; }
    if(!validatePhone(tel)){ setFieldError("fPTel", true); valid = false; } else { setFieldError("fPTel", false); }
    if(!valid){ toast("Veuillez corriger les champs invalides."); return; }

    const user = getUser() || {};
    user.nom = nom;
    user.prenom = prenom;
    user.telephone = tel;
    user.marqueGaz = marqueGaz;
    user.capaciteGaz = capaciteGaz;
    saveUser(user);
    toggleProfileEdit(false);
    renderProfile();
    applyLanguage();
    toast("Profil mis à jour ✅");
  }

  function handlePhotoChange(e){
    const file = e.target.files && e.target.files[0];
    if(!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const user = getUser() || {};
      user.photo = reader.result;
      saveUser(user);
      renderProfile();
      toast("Photo mise à jour ✅");
    };
    reader.readAsDataURL(file);
  }

  function handleDeconnexion(){
    if(!confirm("Voulez-vous vraiment vous déconnecter ?")) return;
    clearUser();
    $("app").classList.remove("visible");
    setTimeout(() => {
      $("authForm").reset();
      showAuth();
    }, 200);
  }

  // --------------------------------------------------------------------
  // Alertes
  // --------------------------------------------------------------------
  function renderAlertsForm(){
    const s = getSettings();
    $("inSeuilFaible").value = s.seuilFaible;
    $("inSeuilCritique").value = s.seuilCritique;
    $("toggleNotifAlertes").checked = s.notificationsActives;
  }

  function handleSeuilsChange(){
    const faible = parseFloat($("inSeuilFaible").value);
    const critique = parseFloat($("inSeuilCritique").value);

    if(isNaN(faible) || isNaN(critique) || faible <= critique || critique <= 0 || faible >= 100){
      setFieldError("fSeuilFaible", true);
      return;
    }
    setFieldError("fSeuilFaible", false);

    const s = getSettings();
    s.seuilFaible = faible;
    s.seuilCritique = critique;
    saveSettings(s);
    toast("Paramètres enregistrés ✅");
  }

  function handleNotifToggle(checked){
    const s = getSettings();
    s.notificationsActives = checked;
    saveSettings(s);
    $("toggleNotifAlertes").checked = checked;
    $("toggleNotifParams").checked = checked;
    if(checked) demanderPermissionNotif();
    toast("Paramètres enregistrés ✅");
  }

  // --------------------------------------------------------------------
  // Paramètres
  // --------------------------------------------------------------------
  function renderSettingsForm(){
    const s = getSettings();
    $("toggleDarkMode").checked = s.darkMode;
    $("toggleNotifParams").checked = s.notificationsActives;
    $("selectLangue").value = s.langue;
    $("inCapacite").value = s.capaciteKg;

    if(window.deferredInstallPrompt){
      $("installCard").style.display = "block";
    }
  }

  

  function handleReset(){
    if(!confirm("Cette action supprimera toutes vos données (profil, historique, réglages). Continuer ?")) return;
    localStorage.clear();
    location.reload();
  }

  // --------------------------------------------------------------------
  // Formulaire de connexion
  // --------------------------------------------------------------------
  function handleAuthSubmit(e){
    e.preventDefault();
    const nom = $("inNom").value.trim();
    const prenom = $("inPrenom").value.trim();
    const tel = $("inTel").value.trim();
    const marqueGaz = $("inMarqueGaz").value;
    const capaciteGaz = parseFloat($("inCapaciteGaz").value);
    let valid = true;
    if(!marqueGaz){
    toast("Veuillez choisir la marque de votre gaz.");
    return;
}

    if(!capaciteGaz){
      toast("Veuillez choisir la capacité de votre bouteille.");
      return;
}

    if(!nom){ setFieldError("fNom", true); valid = false; } else setFieldError("fNom", false);
    if(!prenom){ setFieldError("fPrenom", true); valid = false; } else setFieldError("fPrenom", false);
    if(!validatePhone(tel)){ setFieldError("fTel", true); valid = false; } else setFieldError("fTel", false);

    if(!valid) return;
    saveUser({
    nom,
    prenom,
    telephone: tel,
    marqueGaz,
    capaciteGaz
});
    showApp();
  }

  // --------------------------------------------------------------------
  // Écrans (splash / auth / app)
  // --------------------------------------------------------------------
  function showAuth(){
    $("authScreen").classList.add("visible");
  }

  function showApp(){
    $("authScreen").classList.remove("visible");
    $("app").classList.add("visible");
    applyTheme();
    applyLanguage();
    goToPage("accueil");
  }

  function runSplashSequence(){
    setTimeout(() => {
      $("splash").classList.add("hidden");
      const user = getUser();
      if(user){ showApp(); } else { showAuth(); }
    }, 1500);
  }

  // --------------------------------------------------------------------
  // Initialisation
  // --------------------------------------------------------------------
  function init(){
    applyTheme();
    applyLanguage();
    runSplashSequence();

    // Navigation
    document.querySelectorAll(".nav-btn").forEach(btn => {
      btn.addEventListener("click", () => goToPage(btn.dataset.page));
    });
    $("topbarAvatar").addEventListener("click", () => goToPage("profil"));

    // Auth
    $("authForm").addEventListener("submit", handleAuthSubmit);
    
    // Recharge
    $("btnCalculer").addEventListener("click", handleCalculer);
    $("btnEnregistrerRecharge").addEventListener("click", handleEnregistrerRecharge);
    $("inMontant").addEventListener("input", () => setFieldError("fMontant", false));

    // Historique
    $("searchHistory").addEventListener("input", (e) => renderHistory(e.target.value));

    // Alertes
    $("inSeuilFaible").addEventListener("change", handleSeuilsChange);
    $("inSeuilCritique").addEventListener("change", handleSeuilsChange);
    $("toggleNotifAlertes").addEventListener("change", (e) => handleNotifToggle(e.target.checked));

    // Profil
    $("btnModifierProfil").addEventListener("click", () => toggleProfileEdit(true));
    $("btnSauvegarderProfil").addEventListener("click", handleSauvegarderProfil);
    $("btnDeconnexion").addEventListener("click", handleDeconnexion);
    $("profilePhoto").addEventListener("click", () => $("inPhoto").click());
    $("inPhoto").addEventListener("change", handlePhotoChange);

    // Paramètres
    $("toggleDarkMode").addEventListener("change", (e) => {
      const s = getSettings(); s.darkMode = e.target.checked; saveSettings(s); applyTheme();
      toast("Paramètres enregistrés ✅");
    });
    $("toggleNotifParams").addEventListener("change", (e) => handleNotifToggle(e.target.checked));
    $("selectLangue").addEventListener("change", (e) => {
      const s = getSettings(); s.langue = e.target.value; saveSettings(s); applyLanguage();
      toast("Paramètres enregistrés ✅");
    });
    $("inCapacite").addEventListener("change", handleCapaciteChange);
    $("btnReset").addEventListener("click", handleReset);

    // Installation PWA
    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      window.deferredInstallPrompt = e;
      $("installCard").style.display = "block";
    });
    $("btnInstall").addEventListener("click", async () => {
      if(!window.deferredInstallPrompt) return;
      window.deferredInstallPrompt.prompt();
      await window.deferredInstallPrompt.userChoice;
      window.deferredInstallPrompt = null;
      $("installCard").style.display = "none";
    });
    window.addEventListener("appinstalled", () => {
      $("installCard").style.display = "none";
      toast("Application installée ✅");
    });

    // Service worker
    if("serviceWorker" in navigator){
      window.addEventListener("load", () => {
        navigator.serviceWorker.register("sw.js").catch(() => {});
      });
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
