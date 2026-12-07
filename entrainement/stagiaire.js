(function () {
  'use strict';
  var $ = Q.$, esc = Q.esc, pct = Q.pct, pl = Q.pl, zone = $('#zone'), A = null, S = null, livrets = {}, SEUIL = Q.C.SEUIL;
  var choix = { journee: null, nombre: 20, mode: 'cumul' };
  $('#sortir').onclick = Q.sortir;
  ['copy', 'cut', 'contextmenu'].forEach(function (t) { document.addEventListener(t, function (e) { if (e.target.closest && e.target.closest('.quiz')) e.preventDefault(); }); });

  /* Seuls les livrets ouverts au groupe du stagiaire sont proposés */
  function chargerLivrets(groupe) {
    return fetch('../livrets.json?v=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (c) {
      var code = Q.C.LIVRETS[groupe] || 'defaut', g = c.groupes.filter(function (x) { return x.code === code; })[0] || { ouverts: [] };
      livrets = {};
      c.livrets.forEach(function (l) { if (g.ouverts.indexOf(l.id) >= 0) livrets[parseInt(l.id.slice(1), 10)] = '../' + l.dossier; });
    }).catch(function () { livrets = {}; });
  }
  function lienLivret(j) { return livrets[j] ? ' <a href="' + esc(livrets[j]) + '" target="_blank" rel="noopener">Ouvrir le livret de la journée ' + j + '</a>' : ''; }

  function accueil() {
    return Q.rpc('accueil').then(function (a) { A = a; return chargerLivrets(a.groupe); }).then(function () {
      $('#sortir').hidden = false; $('#form').hidden = !A.personnel; afficherAccueil(); window.scrollTo(0, 0);
    }).catch(function (e) { $('#sortir').hidden = false; Q.erreur(zone, e, accueil); });
  }

  function ligneNotion(n) {
    var e = Q.etat(n.justes, n.vues);
    return '<div class="notion"><div class="t"><h3>' + esc(n.libelle) + '</h3><span class="etat ' + e.c + '">' + e.t + '</span></div><p class="doux">Journée ' + n.journee + ', ' + n.justes + ' sur ' + n.vues + '</p>' +
      (e.c === 'ok' ? '' : '<p>' + esc(n.conseil || 'Relisez cette partie du cours avant de refaire une série.') + lienLivret(n.journee) + '</p>') + '</div>';
  }

  function afficherAccueil() {
    var cinq = A.series.slice(-5), moy = cinq.length ? Math.round(cinq.reduce(function (t, s) { return t + pct(s.score, s.nombre); }, 0) / cinq.length) : null;
    var tot = A.journees.reduce(function (t, j) { return t + j.questions; }, 0), vues = A.journees.reduce(function (t, j) { return t + j.vues; }, 0);
    var juges = A.notions.filter(function (n) { return n.vues >= 3; });
    var faibles = juges.filter(function (n) { return pct(n.justes, n.vues) < SEUIL; }).sort(function (a, b) { return a.justes / a.vues - b.justes / b.vues; });
    var acquis = juges.filter(function (n) { return pct(n.justes, n.vues) >= SEUIL; });
    if (choix.journee == null || !A.journees.some(function (j) { return j.numero === choix.journee; })) choix.journee = A.series.length ? A.series[A.series.length - 1].journee : A.journees[0].numero;
    var mot = moy == null ? 'Choisissez une journée et générez votre première série. Vous avancez à votre rythme.' :
      moy >= SEUIL ? 'Vous êtes à ' + moy + ' % sur vos dernières séries, au niveau demandé à l\'examen (' + SEUIL + ' %).' :
      'Vous êtes à ' + moy + ' % sur vos dernières séries. L\'examen demande ' + SEUIL + ' %.' + (faibles.length ? ' Commencez par revoir : ' + faibles[0].libelle + '.' : '');
    var h = '<h1>Bonjour ' + esc(A.prenom || '') + '</h1><p>' + esc(mot) + '</p>';
    if (A.en_cours) h += '<div class="carte rang" style="justify-content:space-between"><div><h2>Votre série en cours</h2><p class="doux">Journée ' + A.en_cours.journee + ', ' + pl(A.en_cours.faites, 'réponse') + ' sur ' + A.en_cours.nombre + '</p></div><button class="btn" id="reprendre">Reprendre</button></div>';
    h += '<section class="carte"><h2>Nouvelle série</h2><div class="jours" role="group" aria-label="Journée">' + A.journees.map(function (j) {
      return '<button class="jour" data-j="' + j.numero + '" aria-pressed="' + (j.numero === choix.journee) + '"><b>J' + j.numero + '</b><span>' + esc(j.titre) + '</span><small>' + Q.pl(j.vues, 'vue') + ' sur ' + j.questions + '</small><div class="jauge"><i style="width:' + pct(j.vues, j.questions) + '%"></i></div></button>';
    }).join('') + '</div><div class="reglages"><div><p>Nombre de questions</p><div class="seg" data-k="nombre">' + [10, 20, 40].map(function (n) { return '<button data-v="' + n + '" aria-pressed="' + (choix.nombre === n) + '">' + n + '</button>'; }).join('') +
      '</div></div><div id="bmode"><p>Contenu</p><div class="seg" data-k="mode"><button data-v="cumul" aria-pressed="' + (choix.mode === 'cumul') + '">Avec les journées précédentes</button><button data-v="seule" aria-pressed="' + (choix.mode === 'seule') + '">Cette journée seulement</button></div></div></div>' +
      '<div class="rang"><button class="btn" id="generer">Générer mes questions</button>' + (A.erreurs ? '<button class="btn sec" id="erreurs">Revoir mes erreurs (' + A.erreurs + ')</button>' : '') + '</div><div class="msg" role="alert" hidden></div></section>';
    if (A.nb_reponses) {
      h += '<div class="duo"><section class="carte"><h2>Ma progression</h2><div class="chiffres"><div><b>' + (moy == null ? '–' : moy + ' %') + '</b><span>sur mes 5 dernières séries</span></div><div><b>' + A.nb_series + '</b><span>' + (A.nb_series > 1 ? 'séries terminées' : 'série terminée') + '</span></div><div><b>' + vues + '</b><span>questions vues sur ' + tot + '</span></div></div><p class="doux">Réussite par série, en %. En pointillé : le niveau de l\'examen.</p><div id="courbe"></div></section>' +
        '<section class="carte"><h2>Ce que je dois revoir</h2>' + (faibles.length ? faibles.slice(0, 4).map(ligneNotion).join('') : '<p>' + (juges.length ? 'Rien d\'urgent : toutes les notions travaillées sont au niveau. Passez à une nouvelle journée.' : 'Terminez une série : vos conseils de révision apparaîtront ici.') + '</p>') +
        (faibles.length > 4 ? '<details><summary>' + (faibles.length > 5 ? 'Voir les ' + (faibles.length - 4) + ' autres notions' : 'Voir une autre notion') + '</summary>' + faibles.slice(4).map(ligneNotion).join('') + '</details>' : '') +
        (acquis.length ? '<details><summary>Mes notions acquises (' + acquis.length + ')</summary>' + acquis.map(ligneNotion).join('') + '</details>' : '') + '</section></div>';
      if (A.series.length) h += '<section class="carte"><h2>Mes séries</h2><div class="defile"><table><thead><tr><th>Date</th><th>Journée</th><th class="n">Résultat</th><th class="n">Réussite</th><th></th></tr></thead><tbody>' + A.series.slice().reverse().map(function (s, i) {
        return '<tr' + (i > 7 ? ' hidden' : '') + '><td>' + Q.date(s.creee_le) + '</td><td>' + (s.mode === 'erreurs' ? 'Mes erreurs' : 'J' + s.journee) + '</td><td class="n">' + s.score + '/' + s.nombre + '</td><td class="n">' + pct(s.score, s.nombre) + ' %</td><td><button class="lien" data-s="' + s.id + '">Revoir le corrigé</button></td></tr>';
      }).join('') + '</tbody></table></div>' + (A.series.length > 8 ? '<button class="lien" id="toutes">Afficher toutes mes séries</button>' : '') + '</section>';
    }
    zone.innerHTML = h;
    if ($('#courbe')) Q.courbe($('#courbe'), A.series);
    if ($('#reprendre')) $('#reprendre').onclick = function () { ouvrir(A.en_cours.id, this); };
    if ($('#toutes')) $('#toutes').onclick = function () { zone.querySelectorAll('tr[hidden]').forEach(function (t) { t.hidden = false; }); this.remove(); };
    zone.querySelectorAll('.jour').forEach(function (b) { b.onclick = function () { choix.journee = +b.dataset.j; presser('.jour', b); $('#bmode').hidden = premiere(); }; });
    $('#bmode').hidden = premiere();
    zone.querySelectorAll('.seg button').forEach(function (b) { b.onclick = function () { var k = b.parentNode.dataset.k; choix[k] = k === 'nombre' ? +b.dataset.v : b.dataset.v; b.parentNode.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); }; });
    zone.querySelectorAll('[data-s]').forEach(function (b) { b.onclick = function () { ouvrir(b.dataset.s, b); }; });
    $('#generer').onclick = function () { generer(choix.journee, choix.nombre, choix.mode, this); };
    if ($('#erreurs')) $('#erreurs').onclick = function () { generer(derniere(), choix.nombre, 'erreurs', this); };
  }
  function premiere() { return choix.journee === A.journees[0].numero; }
  function derniere() { return A.journees[A.journees.length - 1].numero; }
  function presser(sel, b) { zone.querySelectorAll(sel).forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); }
  function souci(e, b) { var m = $('.msg', zone); if (b) b.disabled = false; if (m) { m.textContent = e.message; m.hidden = false; } else Q.erreur(zone, e, accueil); }

  function generer(j, n, mode, b) {
    if (A.en_cours && A.en_cours.faites && !b.dataset.sur) {
      var m = $('.msg', zone); m.hidden = false; m.textContent = 'Vous avez une série en cours. Elle sera fermée, mais vos réponses restent comptées. Cliquez à nouveau pour confirmer.'; b.dataset.sur = 1; return;
    }
    b.disabled = true;
    Q.rpc('generer', { p_journee: j, p_nombre: n, p_mode: mode }).then(function (id) { return ouvrir(id, b); }).catch(function (e) { souci(e, b); });
  }
  function ouvrir(id, b) {
    if (b) b.disabled = true;
    return Q.rpc('serie', { p_serie: id }).then(function (s) {
      S = s; var i = s.questions.findIndex(function (q) { return q.choix == null; });
      if (s.statut === 'en_cours' && i >= 0) question(i); else bilan();
      window.scrollTo(0, 0);
    }).catch(function (e) { souci(e, b); });
  }

  var L = 'ABCDEF';
  function question(i) {
    var q = S.questions[i], sel = null;
    var faites = S.questions.filter(function (x) { return x.choix != null; }).length;
    zone.innerHTML = '<div class="quiz"><div class="rang" style="justify-content:space-between"><span><b>Question ' + (i + 1) + '</b> sur ' + S.nombre + '</span><button class="lien" id="pause">Faire une pause</button></div><div class="avance"><i style="width:' + pct(faites, S.nombre) + '%"></i></div>' +
      '<div class="carte"><p class="enonce" id="en" tabindex="-1">' + esc(q.enonce) + '</p><div role="radiogroup" aria-labelledby="en">' + q.propositions.map(function (p, k) { return '<button class="prop" role="radio" aria-checked="false" data-k="' + k + '"><i>' + L[k] + '</i><span>' + esc(p) + '</span><em></em></button>'; }).join('') + '</div><div id="ret"></div><div class="msg" role="alert" hidden></div>' +
      '<div class="actions"><button class="lien" id="sig" hidden>Signaler cette question</button><span></span><button class="btn" id="val" disabled>Valider</button></div></div></div>';
    var props = [].slice.call(zone.querySelectorAll('.prop')), val = $('#val');
    $('#en').focus({ preventScroll: true });
    $('#pause').onclick = accueil;
    props.forEach(function (b, k) { b.onclick = function () { sel = k; props.forEach(function (x) { x.setAttribute('aria-checked', x === b); }); val.disabled = false; }; });
    val.onclick = function () {
      val.disabled = true; props.forEach(function (b) { b.disabled = true; }); $('.msg', zone).hidden = true;
      Q.rpc('repondre', { p_serie: S.id, p_position: q.position, p_choix: sel }).then(function (r) {
        q.choix = r.choix; q.juste = r.juste; q.bonne = r.bonne; q.explication = r.explication; q.cours = r.cours; S.statut = r.statut; S.score = r.score;
        props.forEach(function (b, k) { b.setAttribute('aria-checked', k === r.choix); });
        props[r.bonne].classList.add('juste'); $('em', props[r.bonne]).textContent = r.juste ? 'Votre réponse, juste' : 'Bonne réponse';
        if (!r.juste) { props[r.choix].classList.add('faux'); $('em', props[r.choix]).textContent = 'Votre réponse'; }
        $('#ret').innerHTML = '<div class="retour ' + (r.juste ? 'ok' : 'ko') + '" role="status"><b>' + (r.juste ? 'Bonne réponse' : 'Ce n\'est pas la bonne réponse') + '</b>' + (r.explication ? esc(r.explication) : (r.juste ? '' : 'À retenir : ' + esc(q.propositions[r.bonne]))) + '</div><p class="doux">Notion : ' + esc(q.notion) + ' (journée ' + q.journee + ')' + (r.cours ? '<br>À retrouver dans le cours : ' + esc(r.cours) : '') + '</p>';
        $('.avance i', zone).style.width = pct(faites + 1, S.nombre) + '%';
        $('#sig').hidden = false; $('#sig').onclick = function () { signaler(q, this); };
        var fin = S.statut !== 'en_cours', suiv = S.questions.findIndex(function (x) { return x.choix == null; });
        val.textContent = fin ? 'Voir mon bilan' : 'Question suivante'; val.disabled = false; val.focus({ preventScroll: true });
        val.onclick = function () { if (fin) bilan(); else question(suiv); window.scrollTo(0, 0); };
        val.scrollIntoView({ block: 'nearest' });
      }).catch(function (e) { props.forEach(function (b) { b.disabled = false; }); souci(e, val); });
    };
  }
  document.addEventListener('keydown', function (e) {
    if (!$('.quiz') || /INPUT|TEXTAREA/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
    var k = /^[1-6]$/.test(e.key) ? +e.key - 1 : L.toLowerCase().indexOf(e.key.toLowerCase()), b = k >= 0 && e.key.length === 1 && zone.querySelectorAll('.prop')[k];
    if (b && !b.disabled) { b.click(); $('#val').focus(); }
  });
  function signaler(q, b) {
    var f = document.createElement('form'); f.style.width = '100%';
    f.innerHTML = '<label class="ch" for="tx">Qu\'est-ce qui vous paraît inexact ?</label><textarea id="tx" required maxlength="1000"></textarea><p><button class="btn petit">Envoyer au formateur</button></p>';
    b.replaceWith(f); $('#tx').focus();
    f.onsubmit = function (e) { e.preventDefault(); $('button', f).disabled = true; Q.rpc('signaler', { p_serie: S.id, p_position: q.position, p_texte: $('#tx').value }).then(function () { f.innerHTML = '<p class="doux">Merci, votre formateur va vérifier cette question.</p>'; }).catch(function (x) { souci(x, $('button', f)); }); };
  }

  function bilan() {
    var rep = S.questions.filter(function (q) { return q.choix != null; }), ok = rep.filter(function (q) { return q.juste; }).length, p = pct(ok, rep.length), par = {};
    rep.forEach(function (q) { var n = par[q.notion_id] = par[q.notion_id] || { libelle: q.notion, conseil: q.conseil, journee: q.journee, ok: 0, n: 0 }; n.n++; if (q.juste) n.ok++; });
    var L2 = Object.keys(par).map(function (k) { return par[k]; }), revoir = L2.filter(function (n) { return n.ok / n.n < SEUIL / 100; }).sort(function (a, b) { return (b.n - b.ok) - (a.n - a.ok) || a.ok / a.n - b.ok / b.n; }), bien = L2.filter(function (n) { return n.ok / n.n >= SEUIL / 100; });
    var prec = A.series.filter(function (s) { return s.id !== S.id && s.journee === S.journee && s.mode === S.mode && s.creee_le < S.creee_le; }).pop(), ec = prec ? p - pct(prec.score, prec.nombre) : null;
    var t = p >= 90 ? 'Excellent, cette série est maîtrisée.' : p >= SEUIL ? 'Objectif atteint : vous êtes au niveau de l\'examen.' : p >= 50 ? 'Vous approchez du niveau de l\'examen (' + SEUIL + ' %). Revoyez les points ci-dessous, puis refaites une série.' : 'Cette partie demande une relecture du cours. Reprenez les points ci-dessous avant de relancer une série.';
    if (ec) t += ec > 0 ? ' Vous gagnez ' + pl(ec, 'point') + ' par rapport à votre série précédente.' : ' Vous perdez ' + pl(-ec, 'point') + ' par rapport à votre série précédente.';
    var rate = rep.filter(function (q) { return !q.juste; });
    var copie = function (q) { return '<div class="copie"><b>' + esc(q.enonce) + '</b><p>' + (q.juste ? '<span class="etat ok">Juste</span> ' + esc(q.propositions[q.bonne]) : '<span class="etat ko">Votre réponse</span> ' + esc(q.propositions[q.choix]) + '</p><p><span class="etat ok">Bonne réponse</span> ' + esc(q.propositions[q.bonne])) + '</p>' + (q.explication ? '<p class="doux">' + esc(q.explication) + '</p>' : '') + (q.cours && !q.juste ? '<p class="doux">À retrouver dans le cours : ' + (/^Journée/.test(q.cours) ? '' : 'journée ' + q.journee + ', ') + esc(q.cours) + '</p>' : '') + '</div>'; };
    zone.innerHTML = '<div class="quiz bilan"><p class="imp">' + esc([A.prenom, A.nom].filter(Boolean).join(' ')) + '</p><h1>Bilan de la série</h1><p class="doux">' + (S.mode === 'erreurs' ? 'Révision de mes erreurs' : 'Journée ' + S.journee + ' : ' + esc(S.titre)) + ', le ' + new Date(S.creee_le).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) + '</p><button class="lien noimp" data-imp>Imprimer mon bilan</button>' +
      '<section class="carte"><div class="rang" style="gap:1.4rem"><div class="score">' + p + ' %</div><div style="flex:1;min-width:220px"><b>' + pl(ok, 'bonne') + ' réponse' + (ok > 1 ? 's' : '') + ' sur ' + rep.length + '</b><p>' + esc(t) + '</p></div></div></section>' +
      (revoir.length ? '<section class="carte"><h2>À revoir en priorité</h2>' + revoir.slice(0, 5).map(function (n) { return '<div class="notion"><div class="t"><h3>' + esc(n.libelle) + '</h3><span class="etat ' + (n.ok / n.n < .5 ? 'ko' : 'att') + '">' + n.ok + ' sur ' + n.n + '</span></div><p>' + esc(n.conseil || 'Relisez cette partie du cours.') + lienLivret(n.journee) + '</p></div>'; }).join('') + (revoir.length > 5 ? '<p class="doux">À regarder ensuite : ' + esc(revoir.slice(5).map(function (n) { return n.libelle; }).join(' ; ')) + '.</p>' : '') + '</section>' : '') +
      (bien.length ? '<section class="carte"><h2>Réussi dans cette série</h2><p>' + esc(bien.map(function (n) { return n.libelle; }).join(' ; ')) + '.</p></section>' : '') +
      '<section class="carte"><h2>Le corrigé</h2>' + (rate.length ? '<details open data-err><summary>Mes erreurs (' + rate.length + ')</summary>' + rate.map(copie).join('') + '</details>' : '<p>Aucune erreur sur cette série.</p>') + (ok ? '<details><summary>Mes bonnes réponses (' + ok + ')</summary>' + rep.filter(function (q) { return q.juste; }).map(copie).join('') + '</details>' : '') + '</section>' +
      '<section class="carte noimp"><h2>Garder une trace</h2><p>Imprimez votre bilan ou enregistrez-le en PDF : il reprend votre résultat, les points à revoir et le corrigé de vos erreurs.</p>' + (ok && rate.length ? '<p><label><input type="checkbox" id="tout"> Ajouter aussi mes bonnes réponses</label></p>' : '') + '<button class="btn sec" data-imp>Imprimer mon bilan</button></section>' +
      '<div class="msg" role="alert" hidden></div><div class="actions"><button class="btn sec" id="ret0">Retour à l\'accueil</button>' + (S.mode === 'erreurs' ? '' : '<button class="btn" id="enc">Générer une autre série J' + S.journee + '</button>') + '</div></div>';
    $('#ret0').onclick = accueil;
    zone.querySelectorAll('[data-imp]').forEach(function (b) { b.onclick = function () { window.print(); }; });
    if ($('#enc')) $('#enc').onclick = function () { var b = this; b.disabled = true; Q.rpc('accueil').then(function (a) { A = a; generer(S.journee, choix.nombre, S.mode, b); }).catch(function (e) { souci(e, b); }); };
  }

  /* Impression du bilan, par le bouton ou par Ctrl+P : erreurs toujours, bonnes réponses si la case est cochée */
  var avant = null;
  window.addEventListener('beforeprint', function () {
    if (avant || !$('.bilan')) return;
    var d = [].slice.call(zone.querySelectorAll('.bilan details')), tout = !$('#tout') || $('#tout').checked;
    avant = { titre: document.title, d: d.map(function (x) { return [x, x.open]; }) };
    d.forEach(function (x) { x.open = tout || x.hasAttribute('data-err'); });
    document.title = 'Bilan IOBSP ' + (S.mode === 'erreurs' ? 'erreurs' : 'J' + S.journee) + ' ' + new Date(S.creee_le).toLocaleDateString('fr-FR').replace(/\//g, '-');
  });
  window.addEventListener('afterprint', function () {
    if (!avant) return;
    avant.d.forEach(function (x) { x[0].open = x[1]; }); document.title = avant.titre; avant = null;
  });

  Q.db.auth.getSession().then(function (r) { if (r.data && r.data.session) accueil(); else Q.connexion(zone, accueil); });
})();
