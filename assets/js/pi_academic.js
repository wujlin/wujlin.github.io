(function () {
  "use strict";

  const PUBLICATIONS = [
    {
      id: "ffr2026",
      type: "preprint",
      selected: true,
      venue_en: "Working Paper · Flagship Interactive Companion · 2026",
      venue_zh: "工作论文 · 旗舰交互可视化系统 · 2026",
      badge_en: "Interactive 3D & Vector System",
      badge_zh: "3D 双城沙盒与实证系统",
      badgeClass: "badge-interactive",
      title_en: "Everyday mobility fluctuations reveal hidden neighbourhood vulnerability to disasters",
      title_zh: "Everyday mobility fluctuations reveal hidden neighbourhood vulnerability to disasters（日常移动涨落揭示灾害下隐蔽的社区脆弱性）",
      authors_html: 'Research Collaboration (<span class="me-author">Jinlin Wu</span> et al.)',
      takeaway_en: "Across 975,092 tracked resident records in 18 US disasters (10,728 census tracts), within-tract comparisons prove that almost-daily commuters cut back 4.28 pp less than alternating neighbours, showing why smaller outage mobility drops reflect routine constraint rather than resilience.",
      takeaway_zh: "基于全美 18 场灾害、10,728 个普查区共 975,092 条追踪居民记录，同普查区固定效应证明高频刚性出行者比规律交替邻居少缩减 4.28 个百分点，揭示停电期间更小的出行降幅源于日常刚性约束而非社区韧性。",
      thumb: "./projects/FFR_mobility/assets/cover_ffr_mobility.png",
      primaryUrl: "./projects/FFR_mobility/index.html",
      links: [
        { label_en: "Interactive 3D & Empirical Explorer ↗", label_zh: "交互式 3D 沙盒与实证网页 ↗", url: "./projects/FFR_mobility/index.html", interactive: true }
      ],
      bibtex: "@unpublished{ffr_mobility_2026,\n  title  = {Everyday mobility fluctuations reveal hidden neighbourhood vulnerability to disasters},\n  note   = {Working paper and interactive 3D companion explorer across 18 US disasters (975,092 resident records)},\n  year   = {2026}\n}"
    },
    {
      id: "isprs2027",
      type: "journal",
      selected: true,
      venue_en: "ISPRS Journal of Photogrammetry and Remote Sensing · Vol. 243, 140–159 (2027)",
      venue_zh: "ISPRS Journal of Photogrammetry and Remote Sensing · 243, 140–159 (2027)",
      badge_en: "Top Remote Sensing / GeoAI",
      badge_zh: "遥感与 GeoAI 顶刊",
      badgeClass: "badge-interactive",
      title_en: "GeoPhysAdapter: Scale-matched geophysical adaptation for cross-domain landslide mapping with vision foundation models",
      title_zh: "GeoPhysAdapter: Scale-matched geophysical adaptation for cross-domain landslide mapping with vision foundation models",
      authors_html: 'Zhihang Liu, Mei-Po Kwan, <span class="me-author">Jinlin Wu</span>, Hao Li',
      takeaway_en: "Aligning geophysical priors with the operative candidate-body decision unit (~207 m) rather than 10 m pixels cuts cross-domain false-positive error by 23.99% (+14.2% relative IoU) across 55 global landslide events.",
      takeaway_zh: "将地形、岩性与降雨触发先验匹配至滑坡候选体决策单元（约 207 m）而非 10 m 像元网格，在全球 55 场滑坡跨域测试中消除 23.99% 的误报误差（相对 IoU 提升 14.2%）。",
      thumb: "./assets/thumbs/thumb_geophys_adapter.png",
      primaryUrl: "https://doi.org/10.1016/j.isprsjprs.2026.09.035",
      links: [
        { label_en: "DOI (ISPRS JPRS)", label_zh: "期刊全文 (DOI)", url: "https://doi.org/10.1016/j.isprsjprs.2026.09.035" },
        { label_en: "arXiv", label_zh: "arXiv 预印本", url: "https://arxiv.org/abs/2608.09325" },
        { label_en: "Code", label_zh: "开源代码", url: "https://github.com/Liu-Zhihang/geophysadapter" }
      ],
      bibtex: "@article{liu2027geophysadapter,\n  title   = {GeoPhysAdapter: Scale-matched geophysical adaptation for cross-domain landslide mapping with vision foundation models},\n  author  = {Liu, Zhihang and Kwan, Mei-Po and Wu, Jinlin and Li, Hao},\n  journal = {ISPRS Journal of Photogrammetry and Remote Sensing},\n  volume  = {243},\n  pages   = {140--159},\n  year    = {2027},\n  doi     = {10.1016/j.isprsjprs.2026.09.035}\n}"
    },
    {
      id: "chaos2026",
      type: "journal",
      selected: true,
      venue_en: "Chaos, Solitons & Fractals · Vol. 208, 118303 (2026)",
      venue_zh: "Chaos, Solitons & Fractals · Vol. 208, 118303 (2026)",
      badge_en: "First Author",
      badge_zh: "第一作者",
      badgeClass: "badge-first",
      title_en: "Competing feedback channels drive phase transitions in collective emotion",
      title_zh: "Competing feedback channels drive phase transitions in collective emotion",
      authors_html: '<span class="me-author">Jinlin Wu</span>, Zhihang Liu',
      takeaway_en: "Models collective emotion under competing stabilizing mainstream media and amplifying user-generated feedback, demonstrating both analytically and empirically that rising engagement intensity precedes abrupt polarization tipping points.",
      takeaway_zh: "构建主流媒体稳态反馈与用户生成内容放大反馈竞争下的集体情绪相变模型，从平均场理论、多智能体仿真与社交媒体实证揭示参与强度上升是极化突变的早期预警信号。",
      thumb: "./assets/thumbs/thumb_collective_emotion.png",
      primaryUrl: "http://www.sciencedirect.com/science/article/pii/S0960077926004443",
      links: [
        { label_en: "ScienceDirect", label_zh: "期刊页面", url: "http://www.sciencedirect.com/science/article/pii/S0960077926004443" },
        { label_en: "RePEc / Metadata", label_zh: "文献索引", url: "https://ideas.repec.org/a/eee/chsofr/v208y2026ip3s0960077926004443.html" }
      ],
      bibtex: "@article{wu2026competing,\n  title   = {Competing feedback channels drive phase transitions in collective emotion},\n  author  = {Wu, Jinlin and Liu, Zhihang},\n  journal = {Chaos, Solitons \\& Fractals},\n  volume  = {208},\n  pages   = {118303},\n  year    = {2026},\n  doi     = {10.1016/j.chaos.2026.118303}\n}"
    },
    {
      id: "tripdist2026",
      type: "preprint",
      selected: true,
      venue_en: "arXiv Preprint · arXiv:2612.12361 (Dec 2026)",
      venue_zh: "arXiv 预印本 · arXiv:2612.12361 (2026.12)",
      badge_en: "Co-First Author (†)",
      badge_zh: "共同第一作者 (†)",
      badgeClass: "badge-first",
      title_en: "A dominant pattern of trip-distance redistribution during urban disaster recovery",
      title_zh: "A dominant pattern of trip-distance redistribution during urban disaster recovery",
      authors_html: 'Zhihang Liu†, Mei-Po Kwan*, <span class="me-author">Jinlin Wu†</span>, Winston Yap, Hao Li',
      takeaway_en: "Shows that aggregate activity counts returning to normal after urban disasters can mask persistent shifts in trip-distance distributions and residential-to-visited socioeconomic context slopes.",
      takeaway_zh: "揭示城市灾后总体出行量恢复至常态区间时仍可伴随显著的出行距离重分布与居住地—到访地社会经济梯度斜率扁平化，为灾后恢复监测提供可迁移诊断框架。",
      thumb: "./assets/thumbs/thumb_trip_redistribution.png",
      primaryUrl: "https://arxiv.org/html/2612.12361",
      links: [
        { label_en: "arXiv HTML / Paper", label_zh: "arXiv 全文", url: "https://arxiv.org/html/2612.12361" }
      ],
      bibtex: "@article{liu2026tripdistance,\n  title   = {A dominant pattern of trip-distance redistribution during urban disaster recovery},\n  author  = {Liu, Zhihang and Kwan, Mei-Po and Wu, Jinlin and Yap, Winston and Li, Hao},\n  journal = {arXiv preprint arXiv:2612.12361},\n  year    = {2026}\n}"
    },
    {
      id: "synpop2026",
      type: "preprint",
      selected: true,
      venue_en: "arXiv Preprint · arXiv:2608.12768 (Aug 2026)",
      venue_zh: "arXiv 预印本 · arXiv:2608.12768 (2026.08)",
      badge_en: "First Author",
      badge_zh: "第一作者",
      badgeClass: "badge-first",
      title_en: "A Generative Framework for the Creation of Multi-Attribute Geographically-Explicit Synthetic Population",
      title_zh: "A Generative Framework for the Creation of Multi-Attribute Geographically-Explicit Synthetic Population",
      authors_html: '<span class="me-author">Jinlin Wu</span>, Si Qiao, Yi Liu, Fuzhen Yin, Na Jiang',
      takeaway_en: "Introduces a generative diffusion framework that reconstructs multi-attribute joint distributions from aggregate census margins while preserving residential and workplace spatial structure beyond IPF baselines.",
      takeaway_zh: "提出面向地理显式多属性合成人口的生成式扩散框架，在保留居住—就业空间格局的同时显著优于传统迭代比例拟合（IPF）与单步扩散基线。",
      thumb: "./assets/thumbs/thumb_synpop_diffusion.png",
      primaryUrl: "https://arxiv.org/pdf/2608.12768",
      links: [
        { label_en: "arXiv PDF", label_zh: "arXiv 全文 PDF", url: "https://arxiv.org/pdf/2608.12768" }
      ],
      bibtex: "@article{wu2026synpop,\n  title   = {A Generative Framework for the Creation of Multi-Attribute Geographically-Explicit Synthetic Population},\n  author  = {Wu, Jinlin and Qiao, Si and Liu, Yi and Yin, Fuzhen and Jiang, Na},\n  journal = {arXiv preprint arXiv:2608.12768},\n  year    = {2026}\n}"
    },
    {
      id: "qspatial2026",
      type: "journal",
      selected: true,
      venue_en: "ACM SIGSPATIAL Q-Spatial '26 · pp. 16–20 (Nov 2026)",
      venue_zh: "ACM SIGSPATIAL Q-Spatial '26 · pp. 16–20 (2026.11)",
      badge_en: "ACM Conference",
      badge_zh: "ACM SIGSPATIAL 专刊",
      badgeClass: "badge-interactive",
      title_en: "Towards Quantum Range Query for Spatial-Temporal-Semantic Trajectory Data",
      title_zh: "Towards Quantum Range Query for Spatial-Temporal-Semantic Trajectory Data",
      authors_html: 'Hao Li, Zhihang Liu, Liwei Zou, <span class="me-author">Jinlin Wu</span>, Wufan Zhao',
      takeaway_en: "Formulates quantum-inspired and hybrid quantum range query primitives for spatiotemporal-semantic trajectory indexing across multi-scale urban mobility workloads.",
      takeaway_zh: "提出面向时空语义轨迹数据的混合量子范围查询原语，为大规模人类移动性分析与地理基础模型检索提供加速索引底座。",
      thumb: "./assets/thumbs/thumb_qspatial_qrq.png",
      primaryUrl: "https://doi.org/10.1145/3849728.3849843",
      links: [
        { label_en: "DOI (ACM)", label_zh: "ACM 全文 (DOI)", url: "https://doi.org/10.1145/3849728.3849843" },
        { label_en: "arXiv", label_zh: "arXiv 预印本", url: "https://arxiv.org/abs/2609.29612" }
      ],
      bibtex: "@inproceedings{li2026quantum,\n  title     = {Towards Quantum Range Query for Spatial-Temporal-Semantic Trajectory Data},\n  author    = {Li, Hao and Liu, Zhihang and Zou, Liwei and Wu, Jinlin and Zhao, Wufan},\n  booktitle = {Proceedings of the 2nd ACM SIGSPATIAL International Workshop on Quantum Computing and Quantum-Inspired Technologies for Spatial Data Systems (Q-Spatial '26)},\n  pages     = {16--20},\n  year      = {2026},\n  doi       = {10.1145/3849728.3849843}\n}"
    },
    {
      id: "hssc2024",
      type: "journal",
      selected: true,
      venue_en: "Humanities and Social Sciences Communications (Nature Portfolio) · 11, 1104 (2024)",
      venue_zh: "Humanities and Social Sciences Communications (Nature 子刊) · 11, 1104 (2024)",
      badge_en: "Interactive Companion",
      badge_zh: "含交互叙事网页",
      badgeClass: "badge-interactive",
      title_en: "Shifting sentiments: Analyzing public reaction to COVID-19 containment policies in Wuhan and Shanghai through Weibo data",
      title_zh: "Shifting sentiments: Analyzing public reaction to COVID-19 containment policies in Wuhan and Shanghai through Weibo data",
      authors_html: 'Zhihang Liu, <span class="me-author">Jinlin Wu</span>, Connor Y. H. Wu, Xinming Xia',
      takeaway_en: "Uncovers divergent trajectories of pandemic fatigue and public sentiment adaptation between Wuhan and Shanghai using large-scale social media semantic networks.",
      takeaway_zh: "基于大规模微博语义与情绪网络，揭示武汉与上海在疫情管控周期中公众情绪演化与“抗疫疲劳”的差异化动力学机制。",
      thumb: "./projects/Covid_fatigue/assets/first_page.png",
      primaryUrl: "https://doi.org/10.1057/s41599-024-03592-3",
      links: [
        { label_en: "DOI (Nature Portfolio)", label_zh: "期刊全文 (DOI)", url: "https://doi.org/10.1057/s41599-024-03592-3" },
        { label_en: "Interactive Story ↗", label_zh: "双城记交互网页 ↗", url: "./projects/Covid_fatigue/index.html", interactive: true },
        { label_en: "Code", label_zh: "开源代码", url: "https://github.com/Liu-Zhihang/weibosemantic" }
      ],
      bibtex: "@article{liu2024shifting,\n  title   = {Shifting sentiments: analyzing public reaction to COVID-19 containment policies in Wuhan and Shanghai through Weibo data},\n  author  = {Liu, Zhihang and Wu, Jinlin and Wu, Connor Y. H. and Xia, Xinming},\n  journal = {Humanities and Social Sciences Communications},\n  volume  = {11},\n  number  = {1},\n  pages   = {1104},\n  year    = {2024},\n  doi     = {10.1057/s41599-024-03592-3}\n}"
    },
    {
      id: "scs2024",
      type: "journal",
      selected: true,
      venue_en: "Sustainable Cities and Society · Vol. 101, 105096 (2024)",
      venue_zh: "Sustainable Cities and Society · Vol. 101, 105096 (2024)",
      badge_en: "Interactive OD System",
      badge_zh: "含多模式 OD 交互系统",
      badgeClass: "badge-interactive",
      title_en: "Efficiency and equality of the multimodal travel between public transit and bike-sharing accounting for multiscale",
      title_zh: "Efficiency and equality of the multimodal travel between public transit and bike-sharing accounting for multiscale",
      authors_html: 'Zhihang Liu, Chenyu Fang, Hao Li, <span class="me-author">Jinlin Wu</span>, Lin Zhou, Martin Werner',
      takeaway_en: "Evaluates multiscale efficiency-equality trade-offs across integrated public transit and bike-sharing origin-destination networks in Shenzhen.",
      takeaway_zh: "构建多尺度公共交通—共享单车联运网络评估框架，量化深圳城市多模式出行的效率与空间公平性权衡。",
      thumb: "./assets/images/sharing_bike_morning.png",
      primaryUrl: "https://doi.org/10.1016/j.scs.2023.105096",
      links: [
        { label_en: "DOI (SCS)", label_zh: "期刊全文 (DOI)", url: "https://doi.org/10.1016/j.scs.2023.105096" },
        { label_en: "Interactive OD Map ↗", label_zh: "多模式 OD 交互地图 ↗", url: "./projects/Sharingbike/Morning_bike_sharing.html", interactive: true },
        { label_en: "Code", label_zh: "开源代码", url: "https://github.com/Liu-Zhihang/bike-sharing" }
      ],
      bibtex: "@article{liu2024efficiency,\n  title   = {Efficiency and equality of the multimodal travel between public transit and bike-sharing accounting for multiscale},\n  author  = {Liu, Zhihang and Fang, Chenyu and Li, Hao and Wu, Jinlin and Zhou, Lin and Werner, Martin},\n  journal = {Sustainable Cities and Society},\n  volume  = {101},\n  pages   = {105096},\n  year    = {2024},\n  doi     = {10.1016/j.scs.2023.105096}\n}"
    },
    {
      id: "scalerev2026",
      type: "preprint",
      selected: false,
      venue_en: "Working Paper · Dec 2026",
      venue_zh: "工作论文 · 2026.12",
      badge_en: "UGCoP & Scale",
      badge_zh: "尺度效应与量子检索",
      badgeClass: "badge-interactive",
      title_en: "Rethinking uncertain geographic context and scale in urban trajectory data through hybrid quantum range queries",
      title_zh: "Rethinking uncertain geographic context and scale in urban trajectory data through hybrid quantum range queries",
      authors_html: 'Zhihang Liu, Mei-Po Kwan, <span class="me-author">Jinlin Wu</span>, Hao Li*',
      takeaway_en: "Examines spatiotemporal scale sensitivity (500 m–5 km, 15 min–6 h) in mobile environmental exposure across Jinan, Zurich, Portici, and Dublin using hybrid quantum range queries.",
      takeaway_zh: "横跨济南、苏黎世、波蒂奇与都柏林移动感知数据，系统检验 500 m–5 km 与 15 min–6 h 时空尺度下的不确定地理情境问题（UGCoP）。",
      thumb: "./assets/images/taxi_pm.png",
      primaryUrl: "https://zhihangliu.cn/papers/scale-reversal/scale-reversal-working-paper-2026.pdf",
      links: [
        { label_en: "Working Paper PDF", label_zh: "工作论文 PDF", url: "https://zhihangliu.cn/papers/scale-reversal/scale-reversal-working-paper-2026.pdf" },
        { label_en: "Jinan PM2.5 Map ↗", label_zh: "济南轨迹与 PM2.5 可视化 ↗", url: "./projects/taxi_pm25/index.html", interactive: true }
      ],
      bibtex: "@unpublished{liu2026scalereversal,\n  title  = {Rethinking uncertain geographic context and scale in urban trajectory data through hybrid quantum range queries},\n  author = {Liu, Zhihang and Kwan, Mei-Po and Wu, Jinlin and Li, Hao},\n  note   = {Working Paper, December 2026},\n  year   = {2026}\n}"
    },
    {
      id: "sigspatial2024",
      type: "journal",
      selected: false,
      venue_en: "ACM SIGSPATIAL '24 · pp. 729–732 (2024)",
      venue_zh: "ACM SIGSPATIAL '24 · pp. 729–732 (2024)",
      badge_en: "ACM SIGSPATIAL",
      badge_zh: "空间计算顶会",
      badgeClass: "badge-interactive",
      title_en: "Optimal Location of Electric Vehicle Charging Stations Using Geospatial Big Data",
      title_zh: "Optimal Location of Electric Vehicle Charging Stations Using Geospatial Big Data",
      authors_html: 'Zhihang Liu, Mei-Po Kwan, <span class="me-author">Jinlin Wu</span>',
      takeaway_en: "Optimizes urban EV charging infrastructure siting by coupling high-resolution trajectory demand with spatial accessibility constraints.",
      takeaway_zh: "结合高分辨率城市轨迹需求与空间可达性约束，优化城市电动汽车充电基础设施选址布局。",
      thumb: "./assets/images/track.png",
      primaryUrl: "https://dblp.org/rec/conf/gis/LiuKW24",
      links: [
        { label_en: "DBLP / DOI: 10.1145/3678717.3700826", label_zh: "DBLP 文献记录", url: "https://dblp.org/rec/conf/gis/LiuKW24" }
      ],
      bibtex: "@inproceedings{liu2024optimal,\n  title     = {Optimal Location of Electric Vehicle Charging Stations Using Geospatial Big Data},\n  author    = {Liu, Zhihang and Kwan, Mei-Po and Wu, Jinlin},\n  booktitle = {Proceedings of the 32nd ACM International Conference on Advances in Geographic Information Systems (SIGSPATIAL '24)},\n  pages     = {729--732},\n  year      = {2024},\n  doi       = {10.1145/3678717.3700826}\n}"
    },
    {
      id: "isprs2023",
      type: "journal",
      selected: false,
      venue_en: "ISPRS Archives · XLVIII-1/W2-2023, 361–368 (2023)",
      venue_zh: "ISPRS Archives · XLVIII-1/W2-2023, 361–368 (2023)",
      badge_en: "Oral Talk (Cairo)",
      badge_zh: "ISPRS 口头报告",
      badgeClass: "badge-interactive",
      title_en: "Spatio-Temporal Analysis of Urban Economic Resilience during COVID-19 with Multilayer Complex Networks",
      title_zh: "Spatio-Temporal Analysis of Urban Economic Resilience during COVID-19 with Multilayer Complex Networks",
      authors_html: 'Zhihang Liu, <span class="me-author">Jinlin Wu</span>, Hao Li, Martin Werner',
      takeaway_en: "Quantifies urban economic recovery dynamics under pandemic shocks using multilayer spatial interaction networks.",
      takeaway_zh: "利用多层空间交互复杂网络刻画疫情冲击下的城市经济韧性与时空恢复动力学。",
      thumb: "./projects/zibo_digital/assets/images/zibo_digital.png",
      primaryUrl: "https://isprs-archives.copernicus.org/articles/XLVIII-1-W2-2023/361/2023/",
      links: [
        { label_en: "Paper (ISPRS)", label_zh: "论文全文", url: "https://isprs-archives.copernicus.org/articles/XLVIII-1-W2-2023/361/2023/" },
        { label_en: "Oral Presentation ↗", label_zh: "开罗大会报告详情 ↗", url: "./presentations/ISPRS.html", interactive: true }
      ],
      bibtex: "@article{liu2023spatiotemporal,\n  title   = {Spatio-Temporal Analysis of Urban Economic Resilience during COVID-19 with Multilayer Complex Networks},\n  author  = {Liu, Zhihang and Wu, Jinlin and Li, Hao and Werner, Martin},\n  journal = {ISPRS Archives},\n  volume  = {XLVIII-1/W2-2023},\n  pages   = {361--368},\n  year    = {2023}\n}"
    }
  ];

  let currentLang = "en";
  let currentFilter = "selected";

  function renderPublications() {
    const host = document.getElementById("pub-list-host");
    if (!host) return;

    const list = PUBLICATIONS.filter((p) => {
      if (currentFilter === "selected") return p.selected;
      if (currentFilter === "journal") return p.type === "journal";
      if (currentFilter === "preprint") return p.type === "preprint";
      return true;
    });

    host.innerHTML = list
      .map((p) => {
        const venue = currentLang === "zh" ? p.venue_zh : p.venue_en;
        const badge = currentLang === "zh" ? p.badge_zh : p.badge_en;
        const title = currentLang === "zh" ? p.title_zh : p.title_en;
        const takeaway = currentLang === "zh" ? p.takeaway_zh : p.takeaway_en;
        const btns = p.links
          .map(
            (lk) =>
              `<a class="pill-link ${lk.interactive ? "pill-interactive" : ""}" href="${lk.url}">${
                currentLang === "zh" ? lk.label_zh : lk.label_en
              }</a>`
          )
          .join("");

        return `
        <article class="pub-row">
          <a class="pub-thumb-link" href="${p.primaryUrl}">
            <img src="${p.thumb}" alt="${p.title_en}" loading="lazy" width="196" height="110" />
          </a>
          <div class="pub-content">
            <div class="pub-meta-top">
              <span class="pub-venue">${venue}</span>
              <span class="badge-role ${p.badgeClass}">${badge}</span>
            </div>
            <h3 class="pub-title"><a href="${p.primaryUrl}">${title}</a></h3>
            <p class="pub-authors">${p.authors_html}</p>
            <p class="pub-takeaway">${takeaway}</p>
            <div class="pub-actions">
              ${btns}
              <button type="button" class="pill-link js-bib-toggle" data-bib-id="bib-${p.id}">BibTeX</button>
            </div>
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
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        currentFilter = btn.getAttribute("data-filter");
        document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b === btn));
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
