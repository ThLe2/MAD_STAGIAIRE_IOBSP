(function () {
  'use strict';
  var $ = Q.$, esc = Q.esc, pct = Q.pct, zone = $('#zone'), moi, G = [], D = null, onglet = 'suivi', groupe = null, F = { j: '', st: '', t: '', max: 40 };
  $('#sortir').onclick = Q.sortir;
  function demarrer() {
    $('#sortir').hidden = false;
    return Q.rpc('accueil').then(function (a) {
      moi = a; if (!a.personnel) { location.replace('index.html'); return; }
      return Q.rpc('groupes').then(function (g) { G = g; var o = g.filter(function (x) { return x.ouvert; })[0]; groupe = groupe || (o && o.id); cadre(); });
    }).catch(function (e) { Q.erreur(zone, e, demarrer); });
  }
  function cadre() {
    var T = [['suivi', 'Suivi des stagiaires']]; if (moi.gestionnaire) T.push(['questions', 'Questions'], ['ajout', 'Ajouter des questions'], ['journees', 'Journées et conseils'], ['groupes', 'Groupes']);
    zone.innerHTML = '<h1>Espace formateur</h1><div class="onglets" role="tablist">' + T.map(function (t) { return '<button role="tab" data-o="' + t[0] + '" aria-selected="' + (t[0] === onglet) + '">' + t[1] + '</button>'; }).join('') + '</div><div id="vue"><p class="doux">Chargement…</p></div><dialog id="dlg"></dialog>';
    zone.querySelectorAll('[data-o]').forEach(function (b) { b.onclick = function () { onglet = b.dataset.o; cadre(); }; });
    var v = $('#vue'), p = onglet === 'suivi' ? suivi(v) : onglet === 'groupes' ? groupes(v) : charger().then(function () { ({ questions: questions, ajout: ajout, journees: journees })[onglet](v); });
    if (p) p.catch(function (e) { v.innerHTML = '<div class="msg">' + esc(e.message) + '</div>'; });
  }
  function charger() { return Q.rpc('questions').then(function (d) { D = d; D.N = {}; d.notions.forEach(function (n) { D.N[n.id] = n; }); }); }
  function fermer() { $('#dlg').close(); }

  /* ---- suivi ---- */
  function mini(s) {
    if (!s || s.length < 2) return ''; var W = 110, H = 28, x = function (i) { return 3 + i * (W - 6) / (s.length - 1); }, y = function (p) { return 3 + (100 - p) * (H - 6) / 100; };
    return '<svg width="' + W + '" height="' + H + '" role="img" aria-label="Évolution : ' + s.join(', ') + ' %"><title>' + s.join(' %, ') + ' %</title><line x1="0" x2="' + W + '" y1="' + y(Q.C.SEUIL) + '" y2="' + y(Q.C.SEUIL) + '" stroke="#B7A5B1" stroke-dasharray="3 3"/><polyline fill="none" stroke="#8C1E70" stroke-width="2" points="' + s.map(function (p, i) { return x(i) + ',' + y(p); }).join(' ') + '"/></svg>';
  }
  function suivi(v) {
    var ouverts = G.filter(function (g) { return g.ouvert; });
    if (!ouverts.length) { v.innerHTML = '<div class="carte"><p>Aucun groupe n\'a encore accès à l\'entraînement.</p></div>'; return; }
    return Q.rpc('suivi', { p_groupe: groupe }).then(function (d) {
      var faibles = d.notions.filter(function (n) { return n.pct < Q.C.SEUIL; });
      v.innerHTML = '<div style="max-width:340px"><label class="ch" for="gr">Groupe</label><select id="gr">' + ouverts.map(function (g) { return '<option value="' + g.id + '"' + (g.id === groupe ? ' selected' : '') + '>' + esc(g.libelle || g.code) + '</option>'; }).join('') + '</select></div>' +
        '<section class="carte"><h2>Stagiaires</h2><p class="doux">La maîtrise tient compte de la dernière réponse donnée à chaque question.</p><div class="defile"><table><thead><tr><th>Stagiaire</th><th class="n">Séries</th><th class="n">Questions vues</th><th class="n">Maîtrise</th><th>Évolution</th><th>Dernière activité</th><th></th></tr></thead><tbody>' + d.stagiaires.map(function (s) {
          return '<tr><td>' + esc(s.nom + ' ' + s.prenom) + '</td><td class="n">' + s.series + '</td><td class="n">' + s.vues + '</td><td class="n">' + (s.vues ? pct(s.justes, s.vues) + ' %' : '–') + '</td><td>' + mini(s.scores) + '</td><td>' + (s.derniere ? Q.date(s.derniere) : 'Jamais') + '</td><td>' + (s.vues ? '<button class="lien" data-s="' + s.id + '">Détail</button>' : '') + '</td></tr>';
        }).join('') + '</tbody></table></div><p><button class="btn sec petit" id="csv">Télécharger pour Excel</button></p></section>' +
        '<section class="carte"><h2>À reprendre avec le groupe</h2>' + (faibles.length ? '<p class="doux">Notions sous ' + Q.C.SEUIL + ' % de réussite, à partir de 5 réponses.</p><div class="defile"><table><thead><tr><th>Notion</th><th class="n">Réponses</th><th class="n">Réussite</th></tr></thead><tbody>' + faibles.slice(0, 10).map(function (n) { return '<tr><td>J' + n.journee + ', ' + esc(n.libelle) + '</td><td class="n">' + n.vues + '</td><td class="n">' + n.pct + ' %</td></tr>'; }).join('') + '</tbody></table></div>' : '<p>' + (d.notions.length ? 'Aucune notion sous ' + Q.C.SEUIL + ' % pour le moment.' : 'Les notions à reprendre apparaîtront dès que les stagiaires auront répondu.') + '</p>') + '</section>';
      $('#gr').onchange = function () { groupe = +this.value; cadre(); };
      v.querySelectorAll('[data-s]').forEach(function (b) { b.onclick = function () { detail(b.dataset.s); }; });
      $('#csv').onclick = function () {
        var c = function (x) { x = String(x == null ? '' : x); if (/^[=+\-@]/.test(x)) x = "'" + x; return '"' + x.replace(/"/g, '""') + '"'; };
        var l = [['Nom', 'Prénom', 'Séries terminées', 'Questions vues', 'Maîtrise (%)', 'Derniers résultats (%)', 'Dernière activité']].concat(d.stagiaires.map(function (s) { return [s.nom, s.prenom, s.series, s.vues, s.vues ? pct(s.justes, s.vues) : '', (s.scores || []).join(' / '), s.derniere ? new Date(s.derniere).toLocaleDateString('fr-FR') : '']; }));
        var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + l.map(function (r) { return r.map(c).join(';'); }).join('\r\n')], { type: 'text/csv' })); a.download = 'suivi_entrainement_iobsp.csv'; a.click();
      };
    });
  }
  function detail(id) {
    Q.rpc('suivi_stagiaire', { p_stagiaire: id }).then(function (d) {
      var dl = $('#dlg'), n = d.notions.slice().sort(function (a, b) { return Q.etat(a.justes, a.vues).r - Q.etat(b.justes, b.vues).r || a.justes / a.vues - b.justes / b.vues; });
      dl.innerHTML = '<h2>' + esc(d.prenom + ' ' + d.nom) + '</h2><p class="doux">' + Q.pl(d.nb_series, 'série') + ', ' + Q.pl(d.nb_reponses, 'réponse') + '. Réussite par série, en %.</p><div id="cd"></div><div class="defile"><table><thead><tr><th>Notion</th><th class="n">Juste</th><th>État</th></tr></thead><tbody>' + n.map(function (x) { var e = Q.etat(x.justes, x.vues); return '<tr><td>J' + x.journee + ', ' + esc(x.libelle) + '</td><td class="n">' + x.justes + '/' + x.vues + '</td><td><span class="etat ' + e.c + '">' + (e.c === 'nu' ? 'Trop peu de réponses' : e.t) + '</span></td></tr>'; }).join('') + '</tbody></table></div><p><button class="btn" id="fe">Fermer</button></p>';
      dl.showModal(); Q.courbe($('#cd'), d.series); $('#fe').onclick = fermer;
    }).catch(function (e) { alerte(e); });
  }
  function alerte(e) { var d = $('#dlg'); d.innerHTML = '<p>' + esc(e.message) + '</p><button class="btn">Fermer</button>'; $('button', d).onclick = fermer; if (!d.open) d.showModal(); }

  /* ---- questions ---- */
  var ST = { active: ['ok', 'Active'], a_verifier: ['att', 'À vérifier'], archivee: ['nu', 'Retirée'] };
  function optJ(sel, tous) { return (tous ? '<option value="">Toutes</option>' : '') + D.journees.map(function (j) { return '<option value="' + j.numero + '"' + (String(j.numero) === String(sel) ? ' selected' : '') + '>J' + j.numero + ', ' + esc(j.titre) + '</option>'; }).join(''); }
  function questions(v) {
    var av = D.questions.filter(function (q) { return q.statut === 'a_verifier'; }).length;
    v.innerHTML = (D.signalements.length ? '<section class="carte"><h2>Signalements des stagiaires (' + D.signalements.length + ')</h2>' + D.signalements.map(function (s) { var q = D.questions.filter(function (x) { return x.id === s.question_id; })[0]; return '<div class="lq"><div><b>' + esc(q.enonce) + '</b><p>« ' + esc(s.texte) + ' »</p><p class="doux">' + esc(s.par || '') + ', ' + Q.date(s.cree_le) + '</p></div><button class="btn sec petit" data-q="' + q.id + '">Modifier</button><button class="btn sec petit" data-sg="' + s.id + '">Traité</button></div>'; }).join('') + '</section>' : '') +
      '<section class="carte"><h2>Base de questions</h2><p class="doux">' + D.questions.filter(function (q) { return q.statut === 'active'; }).length + ' questions actives' + (av ? ', ' + av + ' à vérifier, non proposées aux stagiaires' : '') + '. Une correction s\'applique aux prochaines séries, jamais à une série déjà générée.</p>' +
      '<div class="filtres"><div><label class="ch" for="fj">Journée</label><select id="fj">' + optJ(F.j, true) + '</select></div><div><label class="ch" for="fs">État</label><select id="fs"><option value="">Tous</option>' + Object.keys(ST).map(function (k) { return '<option value="' + k + '"' + (F.st === k ? ' selected' : '') + '>' + ST[k][1] + '</option>'; }).join('') + '</select></div><div><label class="ch" for="ft">Rechercher</label><input id="ft" type="search" value="' + esc(F.t) + '" placeholder="Mot de l\'énoncé ou référence"></div><button class="btn" id="nv">Nouvelle question</button></div><div id="liste" style="margin-top:1rem"></div></section>';
    $('#fj').onchange = function () { F.j = this.value; F.max = 40; liste(); }; $('#fs').onchange = function () { F.st = this.value; F.max = 40; liste(); }; $('#ft').oninput = function () { F.t = this.value; F.max = 40; liste(); };
    $('#nv').onclick = function () { editer({ journee: F.j || D.journees[0].numero, propositions: ['', '', '', ''], bonne: null, statut: 'active', melange: true }); };
    v.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.q) editer(D.questions.filter(function (x) { return x.id === +b.dataset.q; })[0]);
      if (b.dataset.sg) { b.disabled = true; Q.rpc('traiter_signalement', { p_id: +b.dataset.sg }).then(cadre, alerte); }
    };
    liste();
  }
  function liste() {
    var t = F.t.trim().toLowerCase(), r = D.questions.filter(function (q) { return (!F.j || q.journee === +F.j) && (!F.st || q.statut === F.st) && (!t || (q.ref + ' ' + q.enonce + ' ' + q.propositions.join(' ')).toLowerCase().indexOf(t) >= 0); });
    $('#liste').innerHTML = '<p class="doux">' + Q.pl(r.length, 'question') + '</p>' + r.slice(0, F.max).map(function (q) {
      return '<div class="lq"><div><b>' + esc(q.enonce) + '</b><p>' + esc(q.propositions[q.bonne]) + '</p>' + (q.motif ? '<p style="color:var(--att)">' + esc(q.motif) + '</p>' : '') + '<p class="doux">' + esc(q.ref) + ', J' + q.journee + ', ' + esc(D.N[q.notion_id].libelle) + (q.posee ? ', réussie à ' + q.pct + ' % sur ' + Q.pl(q.posee, 'réponse') : '') + '</p></div><span class="etat ' + ST[q.statut][0] + '">' + ST[q.statut][1] + '</span><button class="btn sec petit" data-q="' + q.id + '">Modifier</button></div>';
    }).join('') + (r.length > F.max ? '<p><button class="btn sec" id="plus">Afficher la suite</button></p>' : '');
    if ($('#plus')) $('#plus').onclick = function () { F.max += 80; liste(); };
  }
  function editer(q) {
    var d = $('#dlg'), P = q.propositions.slice(); while (P.length < 4) P.push('');
    var notions = function (j, sel) { return D.notions.filter(function (n) { return n.journee === +j || n.id === sel || +j === 12; }).map(function (n) { return '<option value="' + n.id + '"' + (n.id === sel ? ' selected' : '') + '>' + (n.journee !== +j ? 'J' + n.journee + ', ' : '') + esc(n.libelle) + '</option>'; }).join('') + '<option value="">Nouvelle notion…</option>'; };
    d.innerHTML = '<form><h2>' + (q.id ? 'Modifier la question ' + esc(q.ref) : 'Nouvelle question') + '</h2>' + (q.motif ? '<div class="msg" style="background:var(--attf);color:var(--att)">' + esc(q.motif) + '</div>' : '') +
      '<label class="ch" for="ej">Journée</label><select id="ej">' + optJ(q.journee) + '</select><label class="ch" for="eo">Notion</label><select id="eo">' + notions(q.journee, q.notion_id) + '</select><input id="en2" type="text" placeholder="Nom de la nouvelle notion" aria-label="Nom de la nouvelle notion" style="margin-top:.4rem">' +
      '<label class="ch" for="ee">Question</label><textarea id="ee" required>' + esc(q.enonce) + '</textarea><label class="ch">Propositions, en cochant la bonne réponse</label>' + P.map(function (p, i) { return '<div class="ligneprop"><input type="radio" name="b" value="' + i + '"' + (q.bonne === i ? ' checked' : '') + ' aria-label="Bonne réponse ' + (i + 1) + '"><input type="text" class="pp" value="' + esc(p) + '" aria-label="Proposition ' + (i + 1) + '"></div>'; }).join('') +
      '<label class="ch" for="ex">Explication montrée au stagiaire</label><textarea id="ex">' + esc(q.explication) + '</textarea><label class="ch" for="eco">Où la retrouver dans le cours</label><input id="eco" type="text" value="' + esc(q.cours) + '" placeholder="Book stagiaire, séquence 2 — titre"><label class="ch" for="es">État</label><select id="es">' + Object.keys(ST).map(function (k) { return '<option value="' + k + '"' + (q.statut === k ? ' selected' : '') + '>' + ST[k][1] + '</option>'; }).join('') + '</select>' +
      '<p><label><input type="checkbox" id="em2"' + (q.melange ? ' checked' : '') + '> Mélanger l\'ordre des propositions</label></p><div class="msg" id="err" role="alert" hidden></div><div class="actions"><button type="button" class="btn sec" id="an">Annuler</button><button class="btn" id="ok">Enregistrer</button></div></form>';
    var maj = function () { $('#en2').hidden = $('#eo').value !== ''; }; maj(); $('#eo').onchange = maj; $('#ej').onchange = function () { $('#eo').innerHTML = notions(this.value); maj(); }; $('#an').onclick = fermer;
    $('form', d).onsubmit = function (e) {
      e.preventDefault(); var c = $('input[name=b]:checked', d), all = [].map.call(d.querySelectorAll('.pp'), function (x) { return x.value.trim(); }), g = c ? all[+c.value] : '', pr = all.filter(Boolean), er = $('#err');
      if (!g) { er.textContent = 'Cochez la bonne réponse.'; er.hidden = false; return; }
      $('#ok').disabled = true;
      Q.rpc('enregistrer_question', { p: { id: q.id || null, journee: +$('#ej').value, notion_id: $('#eo').value || null, notion: $('#en2').value, enonce: $('#ee').value, propositions: pr, bonne: pr.indexOf(g), explication: $('#ex').value, cours: $('#eco').value, statut: $('#es').value, melange: $('#em2').checked } })
        .then(function () { fermer(); return charger().then(function () { questions($('#vue')); }); }).catch(function (x) { er.textContent = x.message; er.hidden = false; $('#ok').disabled = false; });
    };
    d.showModal();
  }

  /* ---- ajout par collage depuis un tableur ---- */
  function tsv(t) {
    var R = [], r = [], c = '', g = false, i, ch; t = t.replace(/\r\n?/g, '\n');
    for (i = 0; i < t.length; i++) { ch = t[i];
      if (g) { if (ch === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else g = false; } else c += ch; }
      else if (ch === '"' && c === '') g = true; else if (ch === '\t') { r.push(c); c = ''; } else if (ch === '\n') { r.push(c); R.push(r); r = []; c = ''; } else c += ch; }
    r.push(c); R.push(r); return R.filter(function (x) { return x.join('').trim(); });
  }
  function ajout(v) {
    v.innerHTML = '<section class="carte"><h2>Ajouter plusieurs questions d\'un coup</h2><p>Copiez les lignes dans Excel ou Google Sheets, puis collez-les ici. Les colonnes suivent l\'ordre de votre feuille « Base questions » :</p><p><b>Question, Choix A, Choix B, Choix C, Choix D, Réponse (a, b, c ou d), Explication</b>, puis la notion si vous le souhaitez.</p>' +
      '<div class="duo"><div><label class="ch" for="aj">Journée de ces questions</label><select id="aj">' + optJ(F.j) + '</select></div><div><label class="ch" for="an2">Notion, si la colonne est vide</label><input id="an2" type="text" list="ln"><datalist id="ln"></datalist></div></div><label class="ch" for="at">Lignes copiées</label><textarea id="at" style="min-height:9rem"></textarea><div class="rang" style="margin-top:.8rem"><button class="btn sec" id="ctl">Contrôler</button><button class="btn" id="imp" disabled>Ajouter à la base</button></div><div id="ap"></div></section><p class="doux">Pour une seule question, utilisez « Nouvelle question » dans l\'onglet Questions.</p>';
    var P = [], raz = function () { P = []; $('#imp').disabled = true; $('#ap').innerHTML = ''; }, ln = function () { $('#ln').innerHTML = D.notions.filter(function (n) { return n.journee === +$('#aj').value; }).map(function (n) { return '<option value="' + esc(n.libelle) + '">'; }).join(''); };
    ln(); $('#aj').onchange = function () { ln(); raz(); }; $('#at').oninput = raz; $('#an2').oninput = raz;
    $('#ctl').onclick = function () {
      var L = tsv($('#at').value), j = +$('#aj').value, er = []; if (L.length && /^question$/i.test(L[0][0].trim())) L.shift();
      var deja = {}; D.questions.forEach(function (q) { if (q.statut !== 'archivee') deja[q.enonce.trim().toLowerCase()] = 1; });
      P = L.map(function (l, i) {
        l = l.map(function (x) { return x.trim(); }); var o = l.slice(1, 5), k = 'abcd'.indexOf((l[5] || '').toLowerCase()), g = k >= 0 && l[5].length === 1 ? o[k] : '', pr = o.filter(Boolean), n = (/^\d*$/.test(l[7] || '') ? l[8] : l[7]) || $('#an2').value.trim(), s = [];
        if (!l[0]) s.push('question vide'); if (pr.length < 2) s.push('moins de deux propositions'); if (!g) s.push('réponse absente ou hors de a à d'); if (!n) s.push('notion manquante'); if (deja[(l[0] || '').toLowerCase()]) s.push('question déjà présente'); deja[(l[0] || '').toLowerCase()] = 1;
        if (s.length) er.push('Ligne ' + (i + 1) + ' : ' + s.join(', '));
        return { journee: j, notion: n, enonce: l[0], propositions: pr, bonne: pr.indexOf(g), explication: l[6] || '', melange: pr.length > 2 && !/(toutes? (ces|les)|tous (ces|les)|les deux|aucun)/i.test(pr.join(' ')) };
      });
      $('#imp').disabled = !P.length || er.length > 0;
      $('#ap').innerHTML = !P.length ? '<div class="msg">Aucune ligne à contrôler.</div>' : er.length ? '<div class="msg"><b>À corriger avant l\'ajout</b><br>' + er.map(esc).join('<br>') + '</div>' : '<div class="msg ok">' + Q.pl(P.length, 'question') + (P.length > 1 ? ' prêtes' : ' prête') + ' pour la journée ' + j + '.</div>' + P.slice(0, 5).map(function (p) { return '<div class="lq"><div><b>' + esc(p.enonce) + '</b><p>Bonne réponse : ' + esc(p.propositions[p.bonne]) + '</p><p class="doux">' + esc(p.notion) + '</p></div></div>'; }).join('');
    };
    $('#imp').onclick = function () { var b = this; b.disabled = true; Q.rpc('importer', { p_lignes: P }).then(function (n) { return charger().then(function () { $('#at').value = ''; P = []; $('#ap').innerHTML = '<div class="msg ok">' + Q.pl(n, 'question') + (n > 1 ? ' ajoutées' : ' ajoutée') + '. Les prochaines séries des stagiaires peuvent déjà les utiliser.</div>'; }); }).catch(function (e) { $('#ap').innerHTML = '<div class="msg">' + esc(e.message) + ' Rien n\'a été ajouté.</div>'; b.disabled = false; }); };
  }

  /* ---- journées, notions, groupes ---- */
  function journees(v) {
    v.innerHTML = '<section class="carte"><div class="rang" style="justify-content:space-between"><h2>Journées</h2><button class="btn" id="nj">Ajouter une journée</button></div>' + D.journees.map(function (j) {
      var ns = D.notions.filter(function (n) { return n.journee === j.numero; }), nb = D.questions.filter(function (q) { return q.journee === j.numero && q.statut === 'active'; }).length;
      return '<div class="lq"><div><b>J' + j.numero + ', ' + esc(j.titre) + '</b> ' + (j.active ? '' : '<span class="etat nu">Masquée</span>') + '<p class="doux">' + Q.pl(nb, 'question active').replace('question actives', 'questions actives') + '</p>' + (ns.length ? '<details><summary>Notions et conseils de révision (' + ns.length + ')</summary>' + ns.map(function (n) { return '<div class="lq"><div><b>' + esc(n.libelle) + '</b><p>' + esc(n.conseil || 'Aucun conseil rédigé.') + '</p></div><button class="btn sec petit" data-n="' + n.id + '">Modifier</button></div>'; }).join('') + '</details>' : '') + '</div><button class="btn sec petit" data-j="' + j.numero + '">Modifier</button></div>';
    }).join('') + '</section>';
    v.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.id === 'nj') fiche({ numero: D.journees.length ? D.journees[D.journees.length - 1].numero + 1 : 1, titre: '', active: true }, true);
      if (b.dataset.j) fiche(D.journees.filter(function (j) { return j.numero === +b.dataset.j; })[0]);
      if (b.dataset.n) conseil(D.N[b.dataset.n]);
    };
  }
  function boite(h, envoi) {
    var d = $('#dlg'); d.innerHTML = '<form>' + h + '<div class="msg" id="err" role="alert" hidden></div><div class="actions"><button type="button" class="btn sec" id="an">Annuler</button><button class="btn" id="ok">Enregistrer</button></div></form>'; $('#an').onclick = fermer; d.showModal();
    $('form', d).onsubmit = function (e) { e.preventDefault(); var x = $('#err'); $('#ok').disabled = true; Promise.resolve().then(envoi).then(function () { fermer(); cadre(); }).catch(function (m) { x.textContent = m.message; x.hidden = false; $('#ok').disabled = false; }); };
  }
  function fiche(j, neuve) {
    boite('<h2>' + (neuve ? 'Nouvelle journée' : 'Journée ' + j.numero) + '</h2><label class="ch" for="jn">Numéro</label><input id="jn" type="number" min="1" max="99" value="' + j.numero + '"' + (neuve ? '' : ' disabled') + '><label class="ch" for="jt">Titre</label><input id="jt" type="text" required value="' + esc(j.titre) + '"><p><label><input type="checkbox" id="ja"' + (j.active ? ' checked' : '') + '> Visible par les stagiaires</label></p><p class="doux">Le livret de révision est proposé automatiquement quand il est ouvert au groupe.</p>', function () {
      var n = +$('#jn').value; if (neuve && D.journees.some(function (x) { return x.numero === n; })) throw new Error('La journée ' + n + ' existe déjà.');
      return Q.rpc('enregistrer_journee', { p_numero: n, p_titre: $('#jt').value, p_livret: j.livret_url || '', p_active: $('#ja').checked });
    });
  }
  function conseil(n) { boite('<h2>Conseil de révision</h2><label class="ch" for="cl">Notion</label><input id="cl" type="text" required value="' + esc(n.libelle) + '"><label class="ch" for="cc">Conseil affiché quand la notion est à revoir</label><textarea id="cc">' + esc(n.conseil) + '</textarea>', function () { return Q.rpc('enregistrer_conseil', { p_notion: n.id, p_libelle: $('#cl').value, p_conseil: $('#cc').value }); }); }
  function groupes(v) {
    v.innerHTML = '<section class="carte"><h2>Groupes ayant accès</h2><p class="doux">Les stagiaires viennent du LMS : il n\'y a pas de compte à créer.</p>' + G.map(function (g) { return '<div class="lq"><div><b>' + esc(g.libelle || g.code) + '</b><p class="doux">' + esc(g.code) + ', ' + Q.pl(g.stagiaires, 'stagiaire') + '</p></div><span class="etat ' + (g.ouvert ? 'ok' : 'nu') + '">' + (g.ouvert ? 'Ouvert' : 'Fermé') + '</span><button class="btn sec petit" data-g="' + g.id + '" data-v="' + (g.ouvert ? '' : 1) + '">' + (g.ouvert ? 'Fermer l\'accès' : 'Ouvrir l\'accès') + '</button></div>'; }).join('') + '</section>';
    v.onclick = function (e) { var b = e.target.closest('[data-g]'); if (!b) return; b.disabled = true; Q.rpc('ouvrir_groupe', { p_groupe: +b.dataset.g, p_ouvert: !!b.dataset.v }).then(function () { groupe = null; return demarrer(); }).catch(alerte); };
  }

  Q.db.auth.getSession().then(function (r) { if (r.data && r.data.session) demarrer(); else Q.connexion(zone, demarrer); });
})();
