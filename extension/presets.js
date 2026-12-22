// Built-in presets: ready-made rules for popular component libraries, offered on
// the options page so a fresh install recognises something without any typing.
// Each preset is a one-library pack and goes through the same import preview and
// validation as a pack file. `site` is the live page its rules were checked on;
// `group` is the heading it is listed under.
(() => {
  const GROUPS = ['React', 'Angular', 'Vue', 'Web components', 'CSS frameworks', 'Design systems', 'CMS and sites'];
  const lib = (group, id, name, color, match, site, exclude = []) => ({ group, id, name, color, match, exclude, site });

  const presets = [
    // React
    lib('React', 'antd', 'Ant Design', '#1677ff', ['.ant-*'], 'https://ant.design/components/button'),
    lib('React', 'blueprint', 'Blueprint', '#2d72d2', ['.bp6-*', '.bp5-*', '.bp4-*', '.bp3-*'], 'https://blueprintjs.com/docs/#core/components/buttons'),
    lib('React', 'chakra', 'Chakra UI', '#319795', ['.chakra-*'], 'https://chakra-ui.com/docs/components/button'),
    lib('React', 'fluent-ui', 'Fluent UI React v9', '#0f6cbd', ['.fui-*'], 'https://react.fluentui.dev/iframe.html?viewMode=docs&id=components-button-button--docs'),
    lib('React', 'headless-ui', 'Headless UI', '#66e3ff', ['*[data-headlessui-state]', '*[id^="headlessui-"]'], 'https://catalyst-demo.tailwindui.com/'),
    lib('React', 'heroui', 'HeroUI (NextUI)', '#006fee', ['class:HeroUI*', 'class:NextUI*', '.nextui-*'], 'https://www.heroui.com/docs/components/button'),
    lib('React', 'mantine', 'Mantine', '#339af0', [
      '.mantine-A*', '.mantine-B*', '.mantine-C*', '.mantine-D*', '.mantine-E*', '.mantine-F*', '.mantine-G*',
      '.mantine-H*', '.mantine-J*', '.mantine-K*', '.mantine-L*', '.mantine-M*', '.mantine-N*', '.mantine-O*',
      '.mantine-Q*', '.mantine-R*', '.mantine-S*', '.mantine-V*', '.mantine-W*', '.mantine-X*', '.mantine-Y*',
      '.mantine-Z*', '.mantine-P*', '.mantine-T*', '.mantine-I*', '.mantine-U*',
    ], 'https://mantine.dev/core/button/'),
    lib('React', 'mui', 'MUI', '#007fff', ['.Mui*'], 'https://mui.com/material-ui/react-button/'),
    lib('React', 'primereact', 'PrimeReact', '#10b981', [
      '.p-a*', '.p-b*', '.p-d*', '.p-e*', '.p-f*', '.p-g*', '.p-h*', '.p-i*', '.p-k*', '.p-li*', '.p-me*', '.p-mu*',
      '.p-o*', '.p-pa*', '.p-pi*', '.p-pl*', '.p-po*', '.p-pr*', '.p-r*', '.p-sc*', '.p-se*', '.p-si*', '.p-sk*',
      '.p-sl*', '.p-so*', '.p-sp*', '.p-st*', '.p-su*', '.p-t*', '.p-v*', '.p-c*',
    ], 'https://primereact.dev/docs/styled/components/button', ['.p-dark']),
    lib('React', 'radix-themes', 'Radix Themes', '#8145b5', [
      '.rt-Bu*', '.rt-A*', '.rt-C*', '.rt-D*', '.rt-E*', '.rt-F*', '.rt-G*', '.rt-H*', '.rt-I*', '.rt-K*', '.rt-L*',
      '.rt-P*', '.rt-Q*', '.rt-R*', '.rt-S*', '.rt-T*', '.rt-V*', '.rt-B*',
    ], 'https://www.radix-ui.com/themes/playground'),
    // Angular
    lib('Angular', 'angular-material', 'Angular Material', '#3f51b5', ['mat-*', '[mat*]'], 'https://material.angular.dev/components/button/examples', ['[material*]']),
    lib('Angular', 'kendo-angular', 'Kendo UI for Angular', '#ff6358', ['kendo-*', '[kendobutton*]', '[kendo*]'], 'https://demos.telerik.com/kendo-angular-ui/demos/grid/filter-all-columns?theme=meridian-main'),
    lib('Angular', 'nebular', 'Nebular', '#3366ff', ['nb-*', '[nbbutton*]', '[nb*]'], 'https://akveo.github.io/nebular/example/button/button-showcase.component'),
    lib('Angular', 'ng-zorro', 'NG-ZORRO (Ant Design for Angular)', '#1677ff', ['nz-*', '[nz-button*]', '[nz-*]'], 'https://ng.ant.design/components/button/en'),
    lib('Angular', 'primeng', 'PrimeNG', '#10b981', ['p-*', '[pbutton*]', '[pinputtext*]'], 'https://sakai.primeng.org/', ['.hydrated']),
    lib('Angular', 'taiga-ui', 'Taiga UI', '#ff7043', [
      'tui-*', '[tuibutton*]', '[tuiiconbutton*]', '[tuilink*]', '[tuichip*]', '[tuitextfield*]', '[tuicheckbox*]',
      '[tuiradio*]', '[tuiswitch*]', '[tuibadge*]', '[tuiavatar*]', '[tuicell*]', '[tuititle*]', '[tuiheader*]',
      '[tui*]',
    ], 'https://taiga-ui.dev/components/button'),
    // Vue
    lib('Vue', 'ant-design-vue', 'Ant Design Vue', '#1677ff', ['.ant-*', '.anticon*'], 'https://antdv.com/components/button'),
    lib('Vue', 'element-plus', 'Element Plus', '#409eff', ['.el-*'], 'https://element-plus.org/en-US/component/button.html'),
    // Smart Slider 3 (WordPress) gives its layers hashed n-uc-* classes.
    lib('Vue', 'naive-ui', 'Naive UI', '#18a058', ['.n-*'], 'https://www.naiveui.com/en-US/os-theme/components/button', ['.n-uc-*']),
    lib('Vue', 'primevue', 'PrimeVue', '#10b981', ['.p-*'], 'https://primevue.org/button/', [':not([data-pc-name],[data-pc-section],.p-icon)']),
    lib('Vue', 'quasar', 'Quasar', '#1976d2', ['.q-*'], 'https://quasar.dev/vue-components/button', [
      ':not([class^="q-"])',
      ':is([class^="q-pa-"],[class^="q-px-"],[class^="q-py-"],[class^="q-pt-"],[class^="q-pb-"],[class^="q-pl-"],[class^="q-pr-"],[class^="q-ma-"],[class^="q-mx-"],[class^="q-my-"],[class^="q-mt-"],[class^="q-mb-"],[class^="q-ml-"],[class^="q-mr-"],[class^="q-gutter"],[class^="q-col-gutter"])',
      '.q-focus-helper', '.q-anchor--skip[class*="__"]',
    ]),
    lib('Vue', 'vuetify', 'Vuetify', '#1867c0', ['.v-*'], 'https://vuetifyjs.com/en/components/buttons/', [':not(.v-application, .v-application *)']),
    // Web components
    lib('Web components', 'calcite', 'Esri Calcite', '#007ac2', ['calcite-*'], 'https://developers.arcgis.com/calcite-design-system/components/button/'),
    lib('Web components', 'fluent-wc', 'Fluent UI Web Components', '#0f6cbd', ['fluent-*'], 'https://storybooks.fluentui.dev/web-components/iframe.html?id=components-button-button--docs&viewMode=docs'),
    lib('Web components', 'ionic', 'Ionic', '#3880ff', ['ion-*'], 'https://ionic-docs-demo-v8.vercel.app/?ionic:mode=md'),
    lib('Web components', 'shoelace', 'Shoelace', '#0284c7', ['sl-*'], 'https://shoelace.style/components/button', ['sl-p-*']),
    lib('Web components', 'spectrum', 'Spectrum Web Components', '#e34850', ['sp-*'], 'https://opensource.adobe.com/spectrum-web-components/components/button/'),
    lib('Web components', 'ui5-webcomponents', 'SAP UI5 Web Components', '#0a6ed1', ['ui5-*'], 'https://sap-samples.github.io/ui5-webcomponents-sample-react/'),
    lib('Web components', 'vaadin', 'Vaadin', '#00b4f0', ['vaadin-*'], 'https://vaadin.com/'),
    lib('Web components', 'webawesome', 'Web Awesome', '#f36944', ['wa-*'], 'https://webawesome.com/docs/components/button'),
    // CSS frameworks
    lib('CSS frameworks', 'bootstrap', 'Bootstrap', '#7952b3', [
      '.btn*', '.navbar*', '.nav-link*', '.card*', '.dropdown*', '.modal*', '.alert*', '.badge*', '.form-control*',
      '.form-select*', '.form-check*', '.input-group*', '.list-group*', '.accordion*', '.carousel*', '.offcanvas*',
      '.toast*', '.pagination*', '.breadcrumb*', '.progress*', '.spinner-*', '.table*', '.tooltip*', '.popover*',
    ], 'https://getbootstrap.com/docs/5.3/examples/cheatsheet/'),
    lib('CSS frameworks', 'bulma', 'Bulma', '#00d1b2', [
      '.button*', '.navbar*', '.card*', '.modal*', '.notification*', '.message*', '.tag*', '.box*', '.field*',
      '.control*', '.input*', '.textarea*', '.select*', '.checkbox*', '.radio*', '.file*', '.dropdown*', '.menu*',
      '.panel*', '.tabs*', '.pagination*', '.breadcrumb*', '.hero*', '.media*', '.progress*', '.table*', '.delete*',
    ], 'https://bulma.io/documentation/components/navbar/', ['.selected:not(.select)']),
    lib('CSS frameworks', 'daisyui', 'daisyUI', '#5a0ef8', [
      '.btn*', '.menu*', '.card*', '.badge*', '.alert*', '.modal*', '.dropdown*', '.navbar*', '.drawer*', '.tab*',
      '.tooltip*', '.collapse*', '.input*', '.select', '.textarea*', '.checkbox*', '.toggle*', '.radio*', '.range*',
      '.rating*', '.avatar*', '.join*', '.kbd*', '.loading*', '.progress*', '.stat*', '.step*', '.chat*', '.toast*',
      '.swap*', '.timeline*', '.breadcrumbs*', '.fieldset*', '.file-input*', '.divider*', '.indicator*',
      '.skeleton*', '.dock*', '.mockup-*', '.hero*', '.carousel*', '.footer*', '.link*', '.status*', '.countdown*',
      '.diff*', '.stack*',
    ], 'https://daisyui.com/components/button/', ['.tabular-nums', '.static']),
    lib('CSS frameworks', 'foundation', 'Foundation', '#1779ba', [
      '.button*', '.callout*', '.accordion*', '.menu*', '.dropdown*', '.drilldown*', '.label*', '.badge*', '.card*',
      '.top-bar*', '.title-bar*', '.off-canvas*', '.reveal*', '.tabs*', '.orbit*', '.pagination*', '.breadcrumbs*',
      '.progress*', '.slider*', '.switch*', '.close-button*', '.input-group*', '.media-object*', '.thumbnail*',
      '.tooltip*',
    ], 'https://get.foundation/sites/docs/kitchen-sink.html'),
    lib('CSS frameworks', 'semantic-ui', 'Semantic UI / Fomantic UI', '#35bdb2', [
      '.ui',
      '.ui .item, .ui .menu, .ui .column, .ui .row, .ui .line, .ui .paragraph, .ui .header, .ui .content, .ui .title, i.icon',
    ], 'https://react.semantic-ui.com/elements/button/'),
    lib('CSS frameworks', 'uikit', 'UIkit', '#1e87f0', [
      '.uk-button*', '.uk-card*', '.uk-navbar*', '.uk-nav*', '.uk-subnav*', '.uk-icon*', '.uk-tab*', '.uk-switcher*',
      '.uk-drop*', '.uk-modal*', '.uk-offcanvas*', '.uk-accordion*', '.uk-alert*', '.uk-badge*', '.uk-label*',
      '.uk-input*', '.uk-select*', '.uk-textarea*', '.uk-checkbox*', '.uk-radio*', '.uk-form*', '.uk-tooltip*',
      '.uk-slide*', '.uk-lightbox*', '.uk-pagination*', '.uk-breadcrumb*', '.uk-progress*', '.uk-spinner*',
      '.uk-search*', '.uk-notification*', '.uk-list*', '.uk-overlay*', '.uk-close*', '[uk-*]',
    ], 'https://getuikit.com/docs/button'),
    // Design systems
    lib('Design systems', 'atlassian', 'Atlassian Design System', '#0c66e4', [
      'class:Lozenge', 'class:SectionMessage*', 'class:InlineMessage', 'class:Textfield', 'class:LinkButton',
      'class:DynamicTable*', 'class:ProgressTracker', 'class:Blanket', '.atlaskit-*',
    ], 'https://atlassian.design/components/section-message/examples'),
    lib('Design systems', 'carbon', 'Carbon', '#0f62fe', ['cds-*', 'c4d-*', 'dds-*', '.cds--*', '.bx--*'], 'https://carbondesignsystem.com/'),
    lib('Design systems', 'clarity', 'Clarity Design (VMware)', '#0072a3', ['clr-*', '[clr*]', 'dg-*', 'cds-icon'], 'https://clarity.design/documentation/datagrid', ['.dox-content-panel']),
    lib('Design systems', 'govuk-frontend', 'GOV.UK Frontend', '#1d70b8', ['.govuk-*'], 'https://design-system.service.gov.uk/components/button/'),
    lib('Design systems', 'patternfly', 'PatternFly', '#0066cc', ['.pf-v6-c-*', '.pf-v5-c-*', '.pf-c-*', '.pf-v6-l-*', '.pf-v5-l-*', '.pf-l-*'], 'https://www.patternfly.org/components/button'),
    lib('Design systems', 'primer', 'GitHub Primer React', '#8250df', ['.prc-*'], 'https://primer.style/product/components/button/'),
    lib('Design systems', 'slds', 'Salesforce Lightning Design System', '#0176d3', [
      '.slds-button*', '.slds-icon*', '.slds-card*', '.slds-form-element*', '.slds-input*', '.slds-select*',
      '.slds-textarea*', '.slds-checkbox*', '.slds-radio*', '.slds-combobox*', '.slds-dropdown*', '.slds-listbox*',
      '.slds-modal*', '.slds-tabs*', '.slds-table*', '.slds-pill*', '.slds-badge*', '.slds-avatar*',
      '.slds-breadcrumb*', '.slds-page-header*', '.slds-popover*', '.slds-spinner*', '.slds-notify*',
      '.slds-datepicker*', '.slds-tree*', '.slds-path*', '.slds-progress*', '.slds-accordion*', '.slds-section*',
      '.slds-media*', '.slds-tile*', '.slds-nav-vertical*', '.slds-global-header*', '.slds-context-bar*',
      '.slds-file*', '.slds-carousel*', '.slds-timeline*',
    ], 'https://v1.lightningdesignsystem.com/components/buttons/'),
    lib('Design systems', 'uswds', 'U.S. Web Design System (USWDS)', '#005ea2', ['.usa-*'], 'https://designsystem.digital.gov/components/button/'),
    // CMS and sites
    lib('CMS and sites', 'aem-core', 'AEM Core Components', '#eb1000', ['.cmp-*'], 'https://wknd.site/us/en.html'),
    // Divi numbers every section, row, column and module (et_pb_text_0); parts
    // inside them (et_pb_text_inner) have no number and are left out.
    lib('CMS and sites', 'divi', 'Divi', '#8f42ec', ['.et_pb_*'], 'https://www.elegantthemes.com/preview/Divi/', [
      ':not([class*="_0"], [class*="_1"], [class*="_2"], [class*="_3"], [class*="_4"], [class*="_5"], [class*="_6"], [class*="_7"], [class*="_8"], [class*="_9"])',
      '.et_pb_button_module_wrapper',
    ]),
    lib('CMS and sites', 'drupal', 'Drupal', '#0678be', ['.block-*', '.paragraph--type--*', '.node--type-*', '.field--name-*', '.view-id-*'], 'https://www.drupal.org/', [':not(html:has(script[data-drupal-selector="drupal-settings-json"]) *)']),
    // Classic widgets carry elementor-widget-<type>; Elementor 4 atomic widgets
    // carry e-<type>-base instead (layout ones like e-flexbox-base are left out).
    lib('CMS and sites', 'elementor', 'Elementor', '#92003b', [
      '.elementor-widget-*', '.e-heading-base*', '.e-paragraph-base*', '.e-button-base*', '.e-image-base*',
      '.e-svg-base*', '.e-divider-base*', '.e-youtube-base*', '.e-tabs-base*', '.e-accordion-base*',
    ], 'https://elementor.com/', ['.elementor-widget-container', '.elementor-widget-wrap']),
    lib('CMS and sites', 'webflow', 'Webflow', '#146ef5', ['.w-*'], 'https://webflow.com/', [':not([data-wf-site] *)', '[class*="w-variant-"]']),
    lib('CMS and sites', 'wordpress-blocks', 'WordPress blocks (Gutenberg)', '#3858e9', ['.wp-block-*'], 'https://wordpress.org/news/'),
  ];

  // Presets whose rules use plain words (.button*, .btn*, .card*) match class
  // names on many sites that don't use them. They are only suggested when the
  // page also has one of these marks only that framework leaves.
  const SIGNATURE = {
    bootstrap: '[data-bs-toggle], [data-bs-target], [data-bs-theme], [data-toggle="collapse"], [data-toggle="dropdown"], [class*="navbar-expand"]',
    bulma: '.navbar-burger, .columns > .column, .button.is-primary, .button.is-link, .button.is-info, .button.is-success, .title.is-1, .title.is-2, .title.is-3, .title.is-4',
    daisyui: '.bg-base-100, .bg-base-200, .bg-base-300, .text-base-content, .btn-ghost, .btn-neutral, .drawer-toggle, .join-item',
    foundation: '.grid-x, [data-accordion], [data-dropdown-menu], [data-responsive-menu], [data-off-canvas], .top-bar-left',
    'semantic-ui': '.ui.button, .ui.menu, .ui.segment, .ui.grid, .ui.container',
  };

  // Suggestions need a few matching elements before they show. Headless UI
  // renders unstyled parts, often only one or two on a page, but its
  // data-headlessui-* marks appear nowhere else, so one is enough.
  const MIN_MATCHES = { 'headless-ui': 1 };

  globalThis.__CL_PRESET_GROUPS__ = GROUPS;
  globalThis.__CL_PRESETS__ = presets
    .sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group) || a.name.localeCompare(b.name))
    .map(({ site, group, ...library }) => ({ name: library.name, group, site, signature: SIGNATURE[library.id] || null, minMatches: MIN_MATCHES[library.id] || null, libraries: [library] }));
})();
