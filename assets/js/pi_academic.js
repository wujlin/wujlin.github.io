(function () {
  "use strict";

  // Peer-Reviewed Published / Accepted Papers — Pure Scholarly Bibliography (Zero Synthetic Thumbnails, Zero Blurbs)
  const PUBLICATIONS = [
    {
      id: "isprs2027",
      year: "2027",
      type: "journal",
      title: "GeoPhysAdapter: Scale-matched geophysical adaptation for cross-domain landslide mapping with vision foundation models",
      authors_html: 'Zhihang Liu, Mei-Po Kwan, <span class="me-author">Jinlin Wu</span>, Hao Li',
      journal: "ISPRS Journal of Photogrammetry and Remote Sensing",
      detail: "243, 140–159",
      primaryUrl: "https://doi.org/10.1016/j.isprsjprs.2026.09.035",
      links: [
        { label_en: "DOI", label_zh: "DOI", url: "https://doi.org/10.1016/j.isprsjprs.2026.09.035" },
        { label_en: "Code", label_zh: "Code", url: "https://github.com/Liu-Zhihang/geophysadapter" }
      ],
      bibtex: "@article{liu2027geophysadapter,\n  title   = {GeoPhysAdapter: Scale-matched geophysical adaptation for cross-domain landslide mapping with vision foundation models},\n  author  = {Liu, Zhihang and Kwan, Mei-Po and Wu, Jinlin and Li, Hao},\n  journal = {ISPRS Journal of Photogrammetry and Remote Sensing},\n  volume  = {243},\n  pages   = {140--159},\n  year    = {2027},\n  doi     = {10.1016/j.isprsjprs.2026.09.035}\n}"
    },
    {
      id: "chaos2026",
      year: "2026",
      type: "journal",
      title: "Competing feedback channels drive phase transitions in collective emotion",
      authors_html: '<span class="me-author">Jinlin Wu</span>, Zhihang Liu',
      journal: "Chaos, Solitons & Fractals",
      detail: "208, 118303",
      primaryUrl: "http://www.sciencedirect.com/science/article/pii/S0960077926004443",
      links: [
        { label_en: "Paper", label_zh: "全文", url: "http://www.sciencedirect.com/science/article/pii/S0960077926004443" }
      ],
      bibtex: "@article{wu2026competing,\n  title   = {Competing feedback channels drive phase transitions in collective emotion},\n  author  = {Wu, Jinlin and Liu, Zhihang},\n  journal = {Chaos, Solitons \\& Fractals},\n  volume  = {208},\n  pages   = {118303},\n  year    = {2026},\n  doi     = {10.1016/j.chaos.2026.118303}\n}"
    },
    {
      id: "qspatial2026",
      year: "2026",
      type: "conference",
      title: "Towards Quantum Range Query for Spatial-Temporal-Semantic Trajectory Data",
      authors_html: 'Hao Li, Zhihang Liu, Liwei Zou, <span class="me-author">Jinlin Wu</span>, Wufan Zhao',
      journal: "ACM SIGSPATIAL Q-Spatial '26",
      detail: "pp. 16–20",
      primaryUrl: "https://doi.org/10.1145/3849728.3849843",
      links: [
        { label_en: "DOI", label_zh: "DOI", url: "https://doi.org/10.1145/3849728.3849843" }
      ],
      bibtex: "@inproceedings{li2026quantum,\n  title     = {Towards Quantum Range Query for Spatial-Temporal-Semantic Trajectory Data},\n  author    = {Li, Hao and Liu, Zhihang and Zou, Liwei and Wu, Jinlin and Zhao, Wufan},\n  booktitle = {Proceedings of the 2nd ACM SIGSPATIAL International Workshop on Quantum Computing and Quantum-Inspired Technologies for Spatial Data Systems (Q-Spatial '26)},\n  pages     = {16--20},\n  year      = {2026},\n  doi       = {10.1145/3849728.3849843}\n}"
    },
    {
      id: "hssc2024",
      year: "2024",
      type: "journal",
      title: "Shifting sentiments: Analyzing public reaction to COVID-19 containment policies in Wuhan and Shanghai through Weibo data",
      authors_html: 'Zhihang Liu, <span class="me-author">Jinlin Wu</span>, Connor Y. H. Wu, Xinming Xia',
      journal: "Humanities and Social Sciences Communications",
      detail: "11, 1104",
      primaryUrl: "https://doi.org/10.1057/s41599-024-03592-3",
      links: [
        { label_en: "DOI", label_zh: "DOI", url: "https://doi.org/10.1057/s41599-024-03592-3" },
        { label_en: "Interactive ↗", label_zh: "交互长文 ↗", url: "./projects/Covid_fatigue/index.html" },
        { label_en: "Code", label_zh: "Code", url: "https://github.com/Liu-Zhihang/weibosemantic" }
      ],
      bibtex: "@article{liu2024shifting,\n  title   = {Shifting sentiments: analyzing public reaction to COVID-19 containment policies in Wuhan and Shanghai through Weibo data},\n  author  = {Liu, Zhihang and Wu, Jinlin and Wu, Connor Y. H. and Xia, Xinming},\n  journal = {Humanities and Social Sciences Communications},\n  volume  = {11},\n  number  = {1},\n  pages   = {1104},\n  year    = {2024},\n  doi     = {10.1057/s41599-024-03592-3}\n}"
    },
    {
      id: "scs2024",
      year: "2024",
      type: "journal",
      title: "Efficiency and equality of the multimodal travel between public transit and bike-sharing accounting for multiscale",
      authors_html: 'Zhihang Liu, Chenyu Fang, Hao Li, <span class="me-author">Jinlin Wu</span>, Lin Zhou, Martin Werner',
      journal: "Sustainable Cities and Society",
      detail: "101, 105096",
      primaryUrl: "https://doi.org/10.1016/j.scs.2023.105096",
      links: [
        { label_en: "DOI", label_zh: "DOI", url: "https://doi.org/10.1016/j.scs.2023.105096" },
        { label_en: "Interactive ↗", label_zh: "交互地图 ↗", url: "./projects/Sharingbike/Morning_bike_sharing.html" },
        { label_en: "Code", label_zh: "Code", url: "https://github.com/Liu-Zhihang/bike-sharing" }
      ],
      bibtex: "@article{liu2024efficiency,\n  title   = {Efficiency and equality of the multimodal travel between public transit and bike-sharing accounting for multiscale},\n  author  = {Liu, Zhihang and Fang, Chenyu and Li, Hao and Wu, Jinlin and Zhou, Lin and Werner, Martin},\n  journal = {Sustainable Cities and Society},\n  volume  = {101},\n  pages   = {105096},\n  year    = {2024},\n  doi     = {10.1016/j.scs.2023.105096}\n}"
    },
    {
      id: "sigspatial2024",
      year: "2024",
      type: "conference",
      title: "Optimal Location of Electric Vehicle Charging Stations Using Geospatial Big Data",
      authors_html: 'Zhihang Liu, Mei-Po Kwan, <span class="me-author">Jinlin Wu</span>',
      journal: "ACM SIGSPATIAL '24",
      detail: "pp. 729–732",
      primaryUrl: "https://dblp.org/rec/conf/gis/LiuKW24",
      links: [
        { label_en: "DBLP", label_zh: "DBLP", url: "https://dblp.org/rec/conf/gis/LiuKW24" }
      ],
      bibtex: "@inproceedings{liu2024optimal,\n  title     = {Optimal Location of Electric Vehicle Charging Stations Using Geospatial Big Data},\n  author    = {Liu, Zhihang and Kwan, Mei-Po and Wu, Jinlin},\n  booktitle = {Proceedings of the 32nd ACM International Conference on Advances in Geographic Information Systems (SIGSPATIAL '24)},\n  pages     = {729--732},\n  year      = {2024},\n  doi       = {10.1145/3678717.3700826}\n}"
    },
    {
      id: "isprs2023",
      year: "2023",
      type: "conference",
      title: "Spatio-Temporal Analysis of Urban Economic Resilience during COVID-19 with Multilayer Complex Networks",
      authors_html: 'Zhihang Liu, <span class="me-author">Jinlin Wu</span>, Hao Li, Martin Werner',
      journal: "ISPRS Archives",
      detail: "XLVIII-1/W2-2023, 361–368",
      primaryUrl: "https://isprs-archives.copernicus.org/articles/XLVIII-1-W2-2023/361/2023/",
      links: [
        { label_en: "Paper", label_zh: "全文", url: "https://isprs-archives.copernicus.org/articles/XLVIII-1-W2-2023/361/2023/" },
        { label_en: "Slides ↗", label_zh: "报告幻灯 ↗", url: "./presentations/ISPRS.html" }
      ],
      bibtex: "@article{liu2023spatiotemporal,\n  title   = {Spatio-Temporal Analysis of Urban Economic Resilience during COVID-19 with Multilayer Complex Networks},\n  author  = {Liu, Zhihang and Wu, Jinlin and Li, Hao and Werner, Martin},\n  journal = {ISPRS Archives},\n  volume  = {XLVIII-1/W2-2023},\n  pages   = {361--368},\n  year    = {2023}\n}"
    }
  ];

  const UNDER_REVIEW = [
    {
      journal: "Landscape and Urban Planning",
      topic_en: "Human-centric visual perception and built-environment exposure in urban landscape planning",
      topic_zh: "人本视觉空间感知与城市建成环境景观规划研究"
    },
    {
      journal: "Cities",
      topic_en: "Fine-scale metropolitan mobility dynamics and spatial equity in urban governance",
      topic_zh: "大都市细粒度移动性演化与城市空间治理公平研究"
    },
    {
      journal: "Health Communication",
      topic_en: "Affective network dynamics and public risk perception during health crises",
      topic_zh: "公共健康危机中的情绪网络演化与风险感知机制研究"
    }
  ];

  let currentLang = "en";
  let currentFilter = "all";

  function renderPublications() {
    const host = document.getElementById("pub-list-host");
    if (!host) return;

    const list = PUBLICATIONS.filter((p) => {
      if (currentFilter === "journal") return p.type === "journal";
      if (currentFilter === "conference") return p.type === "conference";
      return true;
    });

    host.innerHTML = list
      .map((p) => {
        const items = p.links
          .map(
            (lk) =>
              `<a class="bib-action" href="${lk.url}">${currentLang === "zh" ? lk.label_zh : lk.label_en}</a>`
          )
          .concat([
            `<button type="button" class="bib-action js-bib-toggle" data-bib-id="bib-${p.id}">BibTeX</button>`
          ]);

        return `
        <article class="bib-entry">
          <div class="bib-year">${p.year}</div>
          <div class="bib-body">
            <h3 class="bib-title"><a href="${p.primaryUrl}">${p.title}</a></h3>
            <p class="bib-authors">${p.authors_html}</p>
            <p class="bib-venue-line">
              <em>${p.journal}</em>, ${p.detail}.
              <span class="bib-links">${items.join('<span class="bib-link-sep">·</span>')}</span>
            </p>
            <div class="bib-drawer" id="bib-${p.id}">
              <button type="button" class="bib-copy-btn" data-copy-target="code-${p.id}">${
                currentLang === "zh" ? "复制" : "Copy"
              }</button>
              <pre id="code-${p.id}">${p.bibtex}</pre>
            </div>
          </div>
        </article>`;
      })
      .join("");

    const urHost = document.getElementById("under-review-host");
    if (urHost) {
      urHost.innerHTML = UNDER_REVIEW.map((u) => {
        if (currentLang === "zh") {
          return `<li>${u.topic_zh} — 审稿中：<em>${u.journal}</em></li>`;
        }
        return `<li>${u.topic_en} — Under review at <em>${u.journal}</em></li>`;
      }).join("");
    }

    host.querySelectorAll(".js-bib-toggle").forEach((btn) => {
      btn.addEventListener("click", () => {
        const drawer = document.getElementById(btn.getAttribute("data-bib-id"));
        if (drawer) drawer.classList.toggle("open");
      });
    });

    host.querySelectorAll(".bib-copy-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pre = document.getElementById(btn.getAttribute("data-copy-target"));
        if (pre && navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(pre.textContent).catch(() => {});
        }
        btn.textContent = currentLang === "zh" ? "已复制" : "Copied";
        setTimeout(() => {
          btn.textContent = currentLang === "zh" ? "复制" : "Copy";
        }, 1800);
      });
    });
  }

  function applyLanguage() {
    document.querySelectorAll("[data-en]").forEach((el) => {
      const val = currentLang === "zh" ? el.getAttribute("data-zh") : el.getAttribute("data-en");
      if (val !== null) el.innerHTML = val;
    });
    const langBtn = document.getElementById("btn-lang-switch");
    if (langBtn) langBtn.textContent = currentLang === "en" ? "中文" : "EN";
    renderPublications();
  }

  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll(".filter-link").forEach((btn) => {
      btn.addEventListener("click", () => {
        currentFilter = btn.getAttribute("data-filter");
        document.querySelectorAll(".filter-link").forEach((b) => b.classList.toggle("active", b === btn));
        renderPublications();
      });
    });

    const langBtn = document.getElementById("btn-lang-switch");
    if (langBtn) {
      langBtn.addEventListener("click", () => {
        currentLang = currentLang === "en" ? "zh" : "en";
        applyLanguage();
      });
    }

    applyLanguage();
  });
})();
