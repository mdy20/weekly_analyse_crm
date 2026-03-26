/**
 * ============================================================
 *  WEEKLY EXECUTIVE BRIEF — Looker Studio Community Visualization
 *  Version : 2.0.0
 *  Hébergement : GitHub Pages
 *  Dépendance : dscc (Data Studio Community Components, CDN)
 * ============================================================
 *
 *  STRUCTURE :
 *  1. Bootstrap dscc depuis CDN
 *  2. Transformation des données Looker → objet JS par semaine
 *  3. State management (semaine sélectionnée)
 *  4. Rendering complet : tabs + slide exécutive
 *  5. Interactions (clic onglets)
 *  6. Fallbacks & logs
 * ============================================================
 */

(function () {
  'use strict';

  /* ============================================================
   *  1. BOOTSTRAP DSCC DEPUIS CDN
   *  On charge dscc dynamiquement si pas déjà disponible (dev local)
   * ============================================================ */
  var DSCC_CDN = 'https://unpkg.com/@google/dscc/dist/dscc.min.js';

  function loadDscc(callback) {
    if (typeof dscc !== 'undefined') {
      console.log('[WeeklyBrief] dscc déjà chargé.');
      callback();
      return;
    }
    var script = document.createElement('script');
    script.src = DSCC_CDN;
    script.onload = function () {
      console.log('[WeeklyBrief] dscc chargé depuis CDN.');
      callback();
    };
    script.onerror = function () {
      console.error('[WeeklyBrief] Impossible de charger dscc. Affichage du fallback démo.');
      runDemoMode();
    };
    document.head.appendChild(script);
  }

  /* ============================================================
   *  2. STATE GLOBAL
   * ============================================================ */
  var state = {
    selectedWeek: null,    // Semaine actuellement affichée
    weeks: [],             // Liste triée des semaines uniques
    weekData: {},          // Map semaine → données
    styleConfig: {},       // Config style Looker Studio
    accentColor: '#111111' // Couleur accent (surcharge possible via style)
  };

  /* ============================================================
   *  3. TRANSFORMATION DES DONNÉES LOOKER → OBJET PAR SEMAINE
   *
   *  dscc.objectTransform retourne un objet :
   *  {
   *    tables: { DEFAULT: [ { dimID: [...], metricID: [...] } ] },
   *    fields: { dimID: [{...}], metricID: [{...}] },
   *    style: { elementId: { value: ... } }
   *  }
   * ============================================================ */
  function transformData(data) {
    console.log('[WeeklyBrief] Données reçues :', data);

    var weekMap = {};
    var rows = (data.tables && data.tables.DEFAULT) ? data.tables.DEFAULT : [];

    if (rows.length === 0) {
      console.warn('[WeeklyBrief] Aucune ligne de données reçue.');
      return { weekMap: {}, weeks: [] };
    }

    rows.forEach(function (row) {
      // --- Dimensions ---
      var week             = safeGet(row, 'week',               'S??');
      var headline         = safeGet(row, 'headline',           '');
      var insightPerf      = safeGet(row, 'insight_performance','');
      var insightRisk      = safeGet(row, 'insight_risk',       '');
      var insightWatch     = safeGet(row, 'insight_watch',      '');
      var topFocus         = safeGet(row, 'top_focus',          '');
      var flopFocus        = safeGet(row, 'flop_focus',         '');
      var recommendation   = safeGet(row, 'recommendation',     '');

      // --- Métriques ---
      var kpiCa       = safeGetNum(row, 'kpi_ca');
      var deltaCa     = safeGetNum(row, 'delta_ca');
      var kpiCvr      = safeGetNum(row, 'kpi_cvr');
      var deltaCvr    = safeGetNum(row, 'delta_cvr');
      var kpiVolume   = safeGetNum(row, 'kpi_volume');
      var deltaVolume = safeGetNum(row, 'delta_volume');

      // Normaliser la clé semaine (ex: "10" → "S10")
      var weekKey = normalizeWeekKey(week);

      // Si plusieurs lignes pour la même semaine, on garde la dernière
      weekMap[weekKey] = {
        week:             weekKey,
        headline:         headline,
        insightPerf:      insightPerf,
        insightRisk:      insightRisk,
        insightWatch:     insightWatch,
        topFocus:         topFocus,
        flopFocus:        flopFocus,
        recommendation:   recommendation,
        kpiCa:            kpiCa,
        deltaCa:          deltaCa,
        kpiCvr:           kpiCvr,
        deltaCvr:         deltaCvr,
        kpiVolume:        kpiVolume,
        deltaVolume:      deltaVolume
      };
    });

    // Trier les semaines (S1, S2, ..., S10, S11...)
    var weeks = Object.keys(weekMap).sort(compareWeeks);
    console.log('[WeeklyBrief] Semaines détectées :', weeks);

    return { weekMap: weekMap, weeks: weeks };
  }

  /* ============================================================
   *  4. HELPERS DONNÉES
   * ============================================================ */

  /**
   * Récupère la valeur d'une dimension depuis une ligne Looker.
   * dscc.objectTransform stocke les valeurs dans des tableaux
   * pour chaque champ : row.fieldId[0]
   */
  function safeGet(row, field, fallback) {
    if (!row[field]) return fallback;
    var val = Array.isArray(row[field]) ? row[field][0] : row[field];
    return (val !== null && val !== undefined && val !== '') ? String(val) : fallback;
  }

  function safeGetNum(row, field) {
    if (!row[field]) return null;
    var val = Array.isArray(row[field]) ? row[field][0] : row[field];
    var num = parseFloat(val);
    return isNaN(num) ? null : num;
  }

  /** Normalise une clé semaine : "10" → "S10", "S10" → "S10" */
  function normalizeWeekKey(raw) {
    if (!raw) return 'S?';
    var str = String(raw).trim().toUpperCase();
    if (str.startsWith('S')) return str;
    return 'S' + str;
  }

  /** Compare deux semaines pour le tri ("S9" < "S10") */
  function compareWeeks(a, b) {
    var numA = parseInt(a.replace(/[^0-9]/g, ''), 10) || 0;
    var numB = parseInt(b.replace(/[^0-9]/g, ''), 10) || 0;
    return numA - numB;
  }

  /* ============================================================
   *  5. CALCUL DU STATUT GLOBAL
   *  Basé sur delta_ca + delta_cvr
   * ============================================================ */
  function computeGlobalStatus(weekData) {
    var dCa  = weekData.deltaCa  !== null ? weekData.deltaCa  : 0;
    var dCvr = weekData.deltaCvr !== null ? weekData.deltaCvr : 0;
    var avg = (dCa + dCvr) / 2;

    if (avg > 2)        return { emoji: '🟢', label: 'Performance positive',  cls: 'status-green'  };
    if (avg < -2)       return { emoji: '🔴', label: 'Performance en baisse', cls: 'status-red'    };
    return               { emoji: '⚠️',  label: 'Performance mitigée',   cls: 'status-orange' };
  }

  /* ============================================================
   *  6. FORMATAGE VALEURS
   * ============================================================ */
  function formatValue(num) {
    if (num === null || num === undefined) return '—';
    if (Math.abs(num) >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (Math.abs(num) >= 1000)    return (num / 1000).toFixed(1) + 'K';
    return num.toLocaleString('fr-FR', { maximumFractionDigits: 2 });
  }

  function formatDelta(num) {
    if (num === null || num === undefined) return null;
    var sign = num > 0 ? '+' : '';
    return sign + num.toFixed(1) + '%';
  }

  function deltaClass(num) {
    if (num === null) return 'delta-neutral';
    if (num > 0)  return 'delta-positive';
    if (num < 0)  return 'delta-negative';
    return 'delta-neutral';
  }

  function deltaArrow(num) {
    if (num === null) return '→';
    if (num > 0) return '↑';
    if (num < 0) return '↓';
    return '→';
  }

  /* ============================================================
   *  7. INJECTION DES STYLES CSS
   *  Injecté une seule fois dans <head>
   * ============================================================ */
  function injectStyles(accentColor) {
    var existingStyle = document.getElementById('web-style');
    if (existingStyle) existingStyle.remove();

    var css = [
      '* { box-sizing: border-box; margin: 0; padding: 0; }',

      'body {',
      '  font-family: "DM Sans", "Segoe UI", Arial, sans-serif;',
      '  background: #F0F2F5;',
      '  color: #1A1A2E;',
      '  min-height: 100vh;',
      '  padding: 0;',
      '}',

      /* ---- Wrapper global ---- */
      '#web-root {',
      '  padding: 16px;',
      '  max-width: 1200px;',
      '  margin: 0 auto;',
      '}',

      /* ---- ONGLETS ---- */
      '.tabs-wrapper {',
      '  overflow-x: auto;',
      '  -webkit-overflow-scrolling: touch;',
      '  scrollbar-width: thin;',
      '  padding-bottom: 4px;',
      '  margin-bottom: 16px;',
      '}',
      '.tabs-wrapper::-webkit-scrollbar { height: 4px; }',
      '.tabs-wrapper::-webkit-scrollbar-thumb { background: #ccc; border-radius: 2px; }',

      '.tabs {',
      '  display: flex;',
      '  gap: 6px;',
      '  flex-wrap: nowrap;',
      '  align-items: center;',
      '}',

      '.tab-btn {',
      '  cursor: pointer;',
      '  padding: 8px 18px;',
      '  border-radius: 20px;',
      '  border: 1.5px solid #D1D5DB;',
      '  background: #fff;',
      '  color: #6B7280;',
      '  font-size: 13px;',
      '  font-weight: 600;',
      '  white-space: nowrap;',
      '  transition: all 0.18s ease;',
      '  letter-spacing: 0.5px;',
      '}',
      '.tab-btn:hover {',
      '  background: #F3F4F6;',
      '  border-color: #9CA3AF;',
      '  color: #374151;',
      '}',
      '.tab-btn.active {',
      '  background: ' + accentColor + ';',
      '  color: #fff;',
      '  border-color: ' + accentColor + ';',
      '}',

      /* ---- SLIDE (carte principale) ---- */
      '.slide {',
      '  background: #fff;',
      '  border-radius: 16px;',
      '  box-shadow: 0 4px 24px rgba(0,0,0,0.07);',
      '  overflow: hidden;',
      '}',

      /* ---- HEADER ---- */
      '.slide-header {',
      '  background: ' + accentColor + ';',
      '  padding: 24px 28px 20px;',
      '  display: flex;',
      '  align-items: flex-start;',
      '  justify-content: space-between;',
      '  gap: 16px;',
      '  flex-wrap: wrap;',
      '}',
      '.header-left {}',
      '.header-week {',
      '  font-size: 11px;',
      '  font-weight: 700;',
      '  letter-spacing: 2px;',
      '  text-transform: uppercase;',
      '  color: rgba(255,255,255,0.65);',
      '  margin-bottom: 4px;',
      '}',
      '.header-title {',
      '  font-size: 22px;',
      '  font-weight: 700;',
      '  color: #fff;',
      '  line-height: 1.2;',
      '}',
      '.header-headline {',
      '  margin-top: 8px;',
      '  font-size: 13px;',
      '  color: rgba(255,255,255,0.8);',
      '  max-width: 520px;',
      '  line-height: 1.5;',
      '}',
      '.header-status {',
      '  display: flex;',
      '  flex-direction: column;',
      '  align-items: flex-end;',
      '  gap: 4px;',
      '}',
      '.status-badge {',
      '  display: flex;',
      '  align-items: center;',
      '  gap: 6px;',
      '  background: rgba(255,255,255,0.15);',
      '  border: 1px solid rgba(255,255,255,0.25);',
      '  border-radius: 20px;',
      '  padding: 6px 14px;',
      '  font-size: 12px;',
      '  font-weight: 600;',
      '  color: #fff;',
      '  white-space: nowrap;',
      '}',

      /* ---- BODY ---- */
      '.slide-body {',
      '  padding: 24px 28px;',
      '  display: flex;',
      '  flex-direction: column;',
      '  gap: 20px;',
      '}',

      /* ---- KPI CARDS ---- */
      '.kpi-row {',
      '  display: flex;',
      '  gap: 12px;',
      '  flex-wrap: wrap;',
      '}',

      '.kpi-card {',
      '  flex: 1;',
      '  min-width: 140px;',
      '  background: #F9FAFB;',
      '  border: 1px solid #E5E7EB;',
      '  border-radius: 12px;',
      '  padding: 16px 18px;',
      '  display: flex;',
      '  flex-direction: column;',
      '  gap: 4px;',
      '  transition: box-shadow 0.18s ease;',
      '}',
      '.kpi-card:hover { box-shadow: 0 2px 12px rgba(0,0,0,0.08); }',

      '.kpi-label {',
      '  font-size: 10px;',
      '  font-weight: 700;',
      '  letter-spacing: 1.5px;',
      '  text-transform: uppercase;',
      '  color: #9CA3AF;',
      '}',
      '.kpi-value {',
      '  font-size: 28px;',
      '  font-weight: 800;',
      '  color: #111827;',
      '  line-height: 1;',
      '  margin: 4px 0;',
      '}',
      '.kpi-delta {',
      '  font-size: 13px;',
      '  font-weight: 700;',
      '}',
      '.delta-positive { color: #059669; }',
      '.delta-negative { color: #DC2626; }',
      '.delta-neutral  { color: #D97706; }',

      /* ---- INSIGHTS ---- */
      '.insights-row {',
      '  display: flex;',
      '  gap: 12px;',
      '  flex-wrap: wrap;',
      '}',

      '.insight-card {',
      '  flex: 1;',
      '  min-width: 160px;',
      '  border-radius: 12px;',
      '  padding: 14px 16px;',
      '  display: flex;',
      '  flex-direction: column;',
      '  gap: 6px;',
      '}',
      '.insight-card.perf  { background: #ECFDF5; border: 1px solid #A7F3D0; }',
      '.insight-card.risk  { background: #FEF2F2; border: 1px solid #FECACA; }',
      '.insight-card.watch { background: #FFFBEB; border: 1px solid #FDE68A; }',

      '.insight-header {',
      '  display: flex;',
      '  align-items: center;',
      '  gap: 6px;',
      '  font-size: 10px;',
      '  font-weight: 700;',
      '  letter-spacing: 1.2px;',
      '  text-transform: uppercase;',
      '}',
      '.insight-card.perf  .insight-header { color: #065F46; }',
      '.insight-card.risk  .insight-header { color: #991B1B; }',
      '.insight-card.watch .insight-header { color: #92400E; }',

      '.insight-text {',
      '  font-size: 13px;',
      '  line-height: 1.5;',
      '  color: #374151;',
      '}',

      /* ---- FOCUS ---- */
      '.focus-row {',
      '  display: flex;',
      '  gap: 12px;',
      '  flex-wrap: wrap;',
      '}',

      '.focus-card {',
      '  flex: 1;',
      '  min-width: 180px;',
      '  background: #F9FAFB;',
      '  border: 1px solid #E5E7EB;',
      '  border-radius: 12px;',
      '  padding: 14px 18px;',
      '}',
      '.focus-title {',
      '  font-size: 10px;',
      '  font-weight: 700;',
      '  letter-spacing: 1.5px;',
      '  text-transform: uppercase;',
      '  color: #9CA3AF;',
      '  margin-bottom: 6px;',
      '}',
      '.focus-top  .focus-title { color: #059669; }',
      '.focus-flop .focus-title { color: #DC2626; }',
      '.focus-text {',
      '  font-size: 14px;',
      '  font-weight: 600;',
      '  color: #111827;',
      '  line-height: 1.4;',
      '}',

      /* ---- RECOMMANDATION ---- */
      '.reco-card {',
      '  background: linear-gradient(135deg, #F0F9FF 0%, #E0F2FE 100%);',
      '  border: 1px solid #BAE6FD;',
      '  border-left: 4px solid ' + accentColor + ';',
      '  border-radius: 12px;',
      '  padding: 16px 20px;',
      '  display: flex;',
      '  align-items: flex-start;',
      '  gap: 12px;',
      '}',
      '.reco-icon {',
      '  font-size: 20px;',
      '  flex-shrink: 0;',
      '  margin-top: 1px;',
      '}',
      '.reco-content {}',
      '.reco-label {',
      '  font-size: 10px;',
      '  font-weight: 700;',
      '  letter-spacing: 1.5px;',
      '  text-transform: uppercase;',
      '  color: #0369A1;',
      '  margin-bottom: 4px;',
      '}',
      '.reco-text {',
      '  font-size: 14px;',
      '  color: #0C4A6E;',
      '  line-height: 1.6;',
      '  font-weight: 500;',
      '}',

      /* ---- SECTION LABELS ---- */
      '.section-label {',
      '  font-size: 10px;',
      '  font-weight: 700;',
      '  letter-spacing: 1.5px;',
      '  text-transform: uppercase;',
      '  color: #9CA3AF;',
      '  margin-bottom: -8px;',
      '}',

      /* ---- DIVIDER ---- */
      '.divider {',
      '  height: 1px;',
      '  background: #F3F4F6;',
      '  margin: 0;',
      '}',

      /* ---- FALLBACK / VIDE ---- */
      '.empty-state {',
      '  text-align: center;',
      '  padding: 60px 20px;',
      '  color: #9CA3AF;',
      '}',
      '.empty-state h3 {',
      '  font-size: 18px;',
      '  margin-bottom: 8px;',
      '  color: #6B7280;',
      '}',
      '.empty-state p { font-size: 13px; }',

      /* ---- RESPONSIVE ---- */
      '@media (max-width: 600px) {',
      '  #web-root { padding: 10px; }',
      '  .kpi-row, .insights-row, .focus-row { flex-direction: column; }',
      '  .slide-header { flex-direction: column; }',
      '  .header-status { align-items: flex-start; }',
      '  .kpi-value { font-size: 22px; }',
      '  .header-title { font-size: 18px; }',
      '}'
    ].join('\n');

    var styleEl = document.createElement('style');
    styleEl.id = 'web-style';
    styleEl.textContent = css;
    document.head.appendChild(styleEl);
  }

  /* ============================================================
   *  8. RENDERING — ONGLETS
   * ============================================================ */
  function renderTabs(weeks, selectedWeek) {
    if (!weeks || weeks.length === 0) return '';

    var buttons = weeks.map(function (w) {
      var isActive = (w === selectedWeek);
      return [
        '<button',
        '  class="tab-btn' + (isActive ? ' active' : '') + '"',
        '  data-week="' + escapeAttr(w) + '"',
        '  onclick="window.__webSelectWeek(\'' + escapeAttr(w) + '\')"',
        '>',
        escapeHtml(w),
        '</button>'
      ].join('');
    }).join('');

    return [
      '<div class="tabs-wrapper">',
      '  <div class="tabs">',
      buttons,
      '  </div>',
      '</div>'
    ].join('');
  }

  /* ============================================================
   *  9. RENDERING — CONTENU PRINCIPAL
   * ============================================================ */
  function renderContent(weekData, styleConfig) {
    if (!weekData) {
      return [
        '<div class="slide">',
        '  <div class="empty-state">',
        '    <h3>📭 Aucune donnée</h3>',
        '    <p>Sélectionnez une semaine ou vérifiez vos données.</p>',
        '  </div>',
        '</div>'
      ].join('');
    }

    var status = computeGlobalStatus(weekData);
    var showReco   = styleConfig.showRecommendation !== false;
    var showFocus  = styleConfig.showFocus          !== false;

    /* -- KPI cards -- */
    var kpiCards = [
      buildKpiCard('Chiffre d\'Affaires', weekData.kpiCa,     weekData.deltaCa),
      buildKpiCard('Taux de Conversion', weekData.kpiCvr,     weekData.deltaCvr),
      buildKpiCard('Volume',             weekData.kpiVolume,  weekData.deltaVolume)
    ].join('');

    /* -- Insights -- */
    var insightPerf  = weekData.insightPerf  || 'Aucun insight renseigné.';
    var insightRisk  = weekData.insightRisk  || 'Aucun risque identifié.';
    var insightWatch = weekData.insightWatch || 'Aucun point de vigilance.';

    var insights = [
      '<div class="insight-card perf">',
      '  <div class="insight-header"><span>🟢</span> Performance</div>',
      '  <div class="insight-text">' + escapeHtml(insightPerf) + '</div>',
      '</div>',
      '<div class="insight-card risk">',
      '  <div class="insight-header"><span>🔴</span> Risques</div>',
      '  <div class="insight-text">' + escapeHtml(insightRisk) + '</div>',
      '</div>',
      '<div class="insight-card watch">',
      '  <div class="insight-header"><span>⚠️</span> À surveiller</div>',
      '  <div class="insight-text">' + escapeHtml(insightWatch) + '</div>',
      '</div>'
    ].join('');

    /* -- Focus TOP/FLOP -- */
    var focusSection = '';
    if (showFocus) {
      var topText  = weekData.topFocus  || '—';
      var flopText = weekData.flopFocus || '—';
      focusSection = [
        '<div class="section-label">🎯 Focus</div>',
        '<div class="focus-row">',
        '  <div class="focus-card focus-top">',
        '    <div class="focus-title">↑ Top</div>',
        '    <div class="focus-text">' + escapeHtml(topText) + '</div>',
        '  </div>',
        '  <div class="focus-card focus-flop">',
        '    <div class="focus-title">↓ Flop</div>',
        '    <div class="focus-text">' + escapeHtml(flopText) + '</div>',
        '  </div>',
        '</div>'
      ].join('');
    }

    /* -- Recommandation -- */
    var recoSection = '';
    if (showReco && weekData.recommendation) {
      recoSection = [
        '<div class="reco-card">',
        '  <div class="reco-icon">💡</div>',
        '  <div class="reco-content">',
        '    <div class="reco-label">Recommandation</div>',
        '    <div class="reco-text">' + escapeHtml(weekData.recommendation) + '</div>',
        '  </div>',
        '</div>'
      ].join('');
    }

    /* -- Assemblage final -- */
    return [
      '<div class="slide">',

      /* Header */
      '  <div class="slide-header">',
      '    <div class="header-left">',
      '      <div class="header-week">CRM Performance</div>',
      '      <div class="header-title">Semaine ' + escapeHtml(weekData.week) + '</div>',
      weekData.headline
        ? '      <div class="header-headline">' + escapeHtml(weekData.headline) + '</div>'
        : '',
      '    </div>',
      '    <div class="header-status">',
      '      <div class="status-badge">',
      '        ' + status.emoji + ' ' + escapeHtml(status.label),
      '      </div>',
      '    </div>',
      '  </div>',

      /* Body */
      '  <div class="slide-body">',

      /* KPIs */
      '    <div class="section-label">📊 KPIs</div>',
      '    <div class="kpi-row">',
      kpiCards,
      '    </div>',

      '    <div class="divider"></div>',

      /* Insights */
      '    <div class="section-label">💬 Analyse</div>',
      '    <div class="insights-row">',
      insights,
      '    </div>',

      /* Focus */
      focusSection ? '    <div class="divider"></div>' : '',
      focusSection,

      /* Reco */
      recoSection ? '    <div class="divider"></div>' : '',
      recoSection,

      '  </div>',
      '</div>'
    ].filter(Boolean).join('\n');
  }

  /* -- Helper carte KPI -- */
  function buildKpiCard(label, value, delta) {
    var valStr   = formatValue(value);
    var deltaStr = formatDelta(delta);
    var dClass   = deltaClass(delta);
    var arrow    = deltaArrow(delta);

    var deltaHtml = deltaStr
      ? '<div class="kpi-delta ' + dClass + '">' + arrow + ' ' + escapeHtml(deltaStr) + '</div>'
      : '<div class="kpi-delta delta-neutral">—</div>';

    return [
      '<div class="kpi-card">',
      '  <div class="kpi-label">' + escapeHtml(label) + '</div>',
      '  <div class="kpi-value">' + escapeHtml(valStr) + '</div>',
      deltaHtml,
      '</div>'
    ].join('');
  }

  /* ============================================================
   *  10. RENDER PRINCIPAL
   * ============================================================ */
  function render() {
    // Injecter les styles (inclut accentColor)
    injectStyles(state.accentColor);

    var root = document.getElementById('web-root');
    if (!root) {
      root = document.createElement('div');
      root.id = 'web-root';
      document.body.appendChild(root);
    }

    if (!state.weeks || state.weeks.length === 0) {
      root.innerHTML = [
        '<div class="empty-state">',
        '  <h3>📭 Aucune donnée disponible</h3>',
        '  <p>Connectez vos données CRM et configurez les champs requis dans Looker Studio.</p>',
        '</div>'
      ].join('');
      return;
    }

    var tabsHtml    = renderTabs(state.weeks, state.selectedWeek);
    var contentHtml = renderContent(state.weekData[state.selectedWeek], state.styleConfig);

    root.innerHTML = tabsHtml + contentHtml;

    // Scroll vers l'onglet actif
    var activeTab = root.querySelector('.tab-btn.active');
    if (activeTab) {
      activeTab.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  }

  /* ============================================================
   *  11. INTERACTION — sélection d'une semaine
   * ============================================================ */
  window.__webSelectWeek = function (week) {
    if (state.weekData[week]) {
      state.selectedWeek = week;
      render();
    }
  };

  /* ============================================================
   *  12. CALLBACK PRINCIPAL dscc.subscribeToData
   * ============================================================ */
  function draw(data) {
    console.log('[WeeklyBrief] draw() appelé.');

    // Extraire config style
    try {
      var styleData = data.style || {};
      var accent = styleData.accentColor && styleData.accentColor.value
        ? styleData.accentColor.value.color || '#111111'
        : '#111111';
      state.accentColor = accent;
      state.styleConfig = {
        showRecommendation: styleData.showRecommendation
          ? styleData.showRecommendation.value !== false
          : true,
        showFocus: styleData.showFocus
          ? styleData.showFocus.value !== false
          : true
      };
    } catch (e) {
      console.warn('[WeeklyBrief] Erreur lecture style :', e);
    }

    // Transformer les données
    var result = transformData(data);
    state.weeks   = result.weeks;
    state.weekData = result.weekMap;

    // Sélectionner la semaine la plus récente par défaut
    if (!state.selectedWeek || !state.weekData[state.selectedWeek]) {
      state.selectedWeek = state.weeks.length > 0
        ? state.weeks[state.weeks.length - 1]
        : null;
      console.log('[WeeklyBrief] Semaine par défaut :', state.selectedWeek);
    }

    render();
  }

  /* ============================================================
   *  13. MODE DÉMO — données fictives si dscc indisponible
   * ============================================================ */
  function runDemoMode() {
    console.log('[WeeklyBrief] MODE DÉMO activé (données fictives).');

    state.accentColor = '#1D4ED8';
    state.styleConfig = { showRecommendation: true, showFocus: true };
    state.weekData = {
      'S10': {
        week: 'S10', headline: 'Forte progression des leads qualifiés, pipeline sain.',
        insightPerf:  'Le CA a progressé de +8.2% grâce aux campagnes email relancées.',
        insightRisk:  'Le taux de churn sur les comptes Pro menace la récurrence.',
        insightWatch: 'Le temps de réponse moyen dépasse 4h — risque de satisfaction.',
        topFocus: 'Segment PME — conversion record (+18%)',
        flopFocus: 'Segment Grand Compte — 3 deals reportés en S12',
        recommendation: 'Prioriser les relances Grand Compte dès lundi. Mettre en place un SLA de réponse < 2h pour les leads entrants qualifiés.',
        kpiCa: 245000, deltaCa: 8.2,
        kpiCvr: 3.7, deltaCvr: 0.4,
        kpiVolume: 1842, deltaVolume: -2.1
      },
      'S11': {
        week: 'S11', headline: 'Semaine stable — attention aux signaux faibles sur CVR.',
        insightPerf:  'Volume d\'appels sortants en hausse de 12%. Bonne dynamique commerciale.',
        insightRisk:  'CVR en légère baisse sur le segment Mid-Market (-0.9%).',
        insightWatch: 'Campagne nurturing S11 — taux d\'ouverture sous les 18%.',
        topFocus: 'Produit X — upsell réussi sur 14 comptes existants',
        flopFocus: 'Leads entrants site — taux de qualification en baisse',
        recommendation: 'Retravailler le scoring des leads inbound. Tester un nouveau séquençage email à 3 étapes.',
        kpiCa: 231000, deltaCa: 1.1,
        kpiCvr: 3.3, deltaCvr: -0.9,
        kpiVolume: 1967, deltaVolume: 6.8
      },
      'S12': {
        week: 'S12', headline: 'Reprise du CA, pipeline S13 à renforcer urgemment.',
        insightPerf:  'Signature de 2 deals strategiques. CA en rebond solide.',
        insightRisk:  'Pipeline S13 insuffisant — moins de 60% de l\'objectif couvert.',
        insightWatch: 'Départ d\'un Account Manager senior — transition à gérer.',
        topFocus: 'Deal Acme Corp — 45K€ signé en fin de semaine',
        flopFocus: 'Pipeline SMB — 8 opportunités perdues face à la concurrence',
        recommendation: 'Lancer une campagne de prospection ciblée dès S13. Briefer l\'équipe sur les deal perdu pour ajuster le pitch.',
        kpiCa: 268000, deltaCa: 15.9,
        kpiCvr: 3.9, deltaCvr: 1.8,
        kpiVolume: 1754, deltaVolume: -10.8
      }
    };
    state.weeks = ['S10', 'S11', 'S12'];
    state.selectedWeek = 'S12';
    render();
  }

  /* ============================================================
   *  14. HELPERS SÉCURITÉ HTML
   * ============================================================ */
  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function escapeAttr(str) {
    if (!str) return '';
    return String(str).replace(/'/g, "\\'").replace(/"/g, '&quot;');
  }

  /* ============================================================
   *  15. INIT — point d'entrée
   * ============================================================ */
  function init() {
    console.log('[WeeklyBrief] Initialisation...');

    // Créer le conteneur root
    if (!document.getElementById('web-root')) {
      var root = document.createElement('div');
      root.id = 'web-root';
      document.body.appendChild(root);
    }

    // Charger dscc et s'abonner
    loadDscc(function () {
      try {
        dscc.subscribeToData(draw, { transform: dscc.objectTransform });
        console.log('[WeeklyBrief] Abonné aux données Looker Studio.');
      } catch (e) {
        console.error('[WeeklyBrief] Erreur subscribeToData :', e);
        runDemoMode();
      }
    });
  }

  // Lancer quand le DOM est prêt
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
