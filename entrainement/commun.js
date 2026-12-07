(function () {
  'use strict';
  var C = window.QCM_CONFIG;
  /* Session limitée à l'onglet : fermer l'onglet déconnecte (postes partagés). */
  var db = window.supabase.createClient(C.URL, C.CLE, { auth: { storage: window.sessionStorage, persistSession: true, autoRefreshToken: true } });
  var Q = window.Q = { C: C, db: db };
  Q.$ = function (s, r) { return (r || document).querySelector(s); };
  Q.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  Q.rpc = function (nom, p) {
    return db.schema('lms').rpc('qcm_' + nom, p || {}).then(function (r) {
      if (r.error) {
        var m = r.error.message || '';
        if (/JWT|expired/i.test(m)) { m = 'Votre session a expiré. Reconnectez-vous : vos réponses sont enregistrées.'; }
        else if (/fetch|network/i.test(m)) { m = 'La connexion internet semble coupée. Réessayez dans un instant.'; }
        throw new Error(m);
      }
      return r.data;
    });
  };
  Q.pct = function (a, b) { return b ? Math.round(100 * a / b) : 0; };
  Q.date = function (d) { return new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }); };
  Q.pl = function (n, mot) { return n + ' ' + mot + (n > 1 ? 's' : ''); };
  /* Une notion est jugée à partir de 3 questions différentes */
  Q.etat = function (justes, vues) {
    if (vues < 3) return { c: 'nu', t: 'À découvrir', r: 3 };
    var p = Q.pct(justes, vues);
    return p >= C.SEUIL ? { c: 'ok', t: 'Acquis', r: 2 } : p >= 50 ? { c: 'att', t: 'À consolider', r: 1 } : { c: 'ko', t: 'À retravailler', r: 0 };
  };
  Q.connexion = function (zone, suite) {
    zone.innerHTML = '<form class="carte connexion"><h1>Entraînement IOBSP</h1><p>Connectez-vous avec la même adresse et le même mot de passe que pour votre espace de formation.</p>' +
      '<label class="ch" for="em">Adresse e-mail</label><input id="em" type="email" autocomplete="username" required>' +
      '<label class="ch" for="mp">Mot de passe</label><input id="mp" type="password" autocomplete="current-password" required>' +
      '<div class="msg" role="alert" hidden></div><p style="margin-top:1.2rem"><button class="btn" style="width:100%">Se connecter</button></p>' +
      '<p class="doux">Mot de passe oublié ? Adressez-vous à votre gestionnaire de formation.</p></form>';
    Q.$('form', zone).onsubmit = function (e) {
      e.preventDefault();
      var b = Q.$('button', zone), m = Q.$('.msg', zone); b.disabled = true; m.hidden = true;
      db.auth.signInWithPassword({ email: Q.$('#em').value.trim(), password: Q.$('#mp').value }).then(function (r) {
        if (r.error) throw r.error; suite();
      }).catch(function (x) {
        m.textContent = /Invalid login/i.test(x.message || '') ? 'Adresse ou mot de passe incorrect.' : 'La connexion a échoué. Vérifiez votre accès internet, puis réessayez.';
        m.hidden = false; b.disabled = false;
      });
    };
  };
  Q.sortir = function () { db.auth.signOut().then(function () { location.reload(); }, function () { location.reload(); }); };
  Q.erreur = function (zone, e, reprise) {
    zone.innerHTML = '<div class="carte"><h2>Impossible d\'afficher cette page</h2><p>' + Q.esc(e.message) + '</p><div class="rang"><button class="btn" id="re">Réessayer</button><button class="btn sec" id="so">Changer de compte</button></div></div>';
    Q.$('#re').onclick = reprise; Q.$('#so').onclick = Q.sortir;
  };
  /* Courbe des pourcentages de réussite, avec le seuil de l'examen */
  Q.courbe = function (zone, series) {
    var s = series.slice(-20), W = 560, H = 210, g = 38, d = 14, h = 12, b = 26;
    if (s.length < 2) { zone.innerHTML = '<p class="doux">La courbe apparaîtra après deux séries terminées.</p>'; return; }
    var x = function (i) { return g + i * (W - g - d) / (s.length - 1); }, y = function (p) { return h + (100 - p) * (H - h - b) / 100; };
    var pts = s.map(function (z, i) { return { x: x(i), y: y(Q.pct(z.score, z.nombre)), p: Q.pct(z.score, z.nombre), z: z }; });
    var o = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Réussite par série, de ' + pts[0].p + ' % à ' + pts[pts.length - 1].p + ' %">';
    [0, 50, 100].forEach(function (p) { o += '<line x1="' + g + '" x2="' + (W - d) + '" y1="' + y(p) + '" y2="' + y(p) + '" stroke="#E8DCE5"/><text x="' + (g - 7) + '" y="' + (y(p) + 4) + '" text-anchor="end" font-size="12" fill="#75666F">' + p + '</text>'; });
    o += '<line x1="' + g + '" x2="' + (W - d) + '" y1="' + y(C.SEUIL) + '" y2="' + y(C.SEUIL) + '" stroke="#283C28" stroke-dasharray="5 4"/><text x="' + (g - 7) + '" y="' + (y(C.SEUIL) + 4) + '" text-anchor="end" font-size="12" font-weight="700" fill="#283C28">' + C.SEUIL + '</text>';
    o += '<polyline fill="none" stroke="#8C1E70" stroke-width="2" stroke-linejoin="round" points="' + pts.map(function (p) { return p.x + ',' + p.y; }).join(' ') + '"/>';
    pts.forEach(function (p) { o += '<circle cx="' + p.x + '" cy="' + p.y + '" r="4.5" fill="#8C1E70" stroke="#fff" stroke-width="2"/>'; });
    o += '<text x="' + g + '" y="' + (H - 6) + '" font-size="12" fill="#75666F">' + Q.date(s[0].creee_le) + '</text><text x="' + (W - d) + '" y="' + (H - 6) + '" text-anchor="end" font-size="12" fill="#75666F">' + Q.date(s[s.length - 1].creee_le) + '</text></svg><div class="bulle" hidden></div>';
    zone.className = 'graphe'; zone.innerHTML = o;
    var bu = Q.$('.bulle', zone);
    zone.onpointermove = function (e) {
      var r = zone.getBoundingClientRect(), mx = (e.clientX - r.left) * W / r.width, p = pts.reduce(function (a, c) { return Math.abs(c.x - mx) < Math.abs(a.x - mx) ? c : a; });
      bu.innerHTML = '<b>' + p.p + ' %</b> (' + p.z.score + '/' + p.z.nombre + ')<br>J' + p.z.journee + ', ' + Q.date(p.z.creee_le);
      bu.hidden = false; bu.style.left = Math.min(r.width - 55, Math.max(55, p.x * r.width / W)) + 'px'; bu.style.top = Math.max(50, p.y * r.width / W - 4) + 'px';
    };
    zone.onpointerleave = function () { bu.hidden = true; };
  };
})();
