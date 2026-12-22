// Built-in presets: ready-made rules for popular component libraries, offered on
// the options page so a fresh install recognises something without any typing.
// Each preset is a one-library pack and goes through the same import preview and
// validation as a pack file. The `site` is where its rules were checked.
(() => {
  const lib = (id, name, color, match, site, exclude = []) => ({ id, name, color, match, exclude, site });

  globalThis.__CL_PRESETS__ = [
    lib('mui', 'MUI', '#007fff', ['.Mui*'], 'https://mui.com/material-ui/react-button/'),
    lib('antd', 'Ant Design', '#1677ff', ['.ant-*'], 'https://ant.design/components/button'),
    lib('chakra', 'Chakra UI', '#319795', ['.chakra-*'], 'https://chakra-ui.com/docs/components/button'),
    lib('bootstrap', 'Bootstrap', '#7952b3', [
      '.btn*', '.navbar*', '.nav-link*', '.card*', '.dropdown*', '.modal*', '.alert*', '.badge*', '.form-control*',
      '.form-select*', '.form-check*', '.input-group*', '.list-group*', '.accordion*', '.carousel*', '.offcanvas*',
      '.toast*', '.pagination*', '.breadcrumb*', '.progress*', '.spinner-*', '.table*', '.tooltip*', '.popover*',
    ], 'https://getbootstrap.com/docs/5.3/examples/cheatsheet/'),
    lib('angular-material', 'Angular Material', '#3f51b5', ['mat-*', '[mat*]'], 'https://material.angular.dev/components/button/examples', ['[material*]']),
    lib('shoelace', 'Shoelace', '#0284c7', ['sl-*'], 'https://shoelace.style/components/button'),
    lib('material-web', 'Material Web', '#6750a4', ['md-*'], 'https://material-web.dev/components/button/'),
    lib('spectrum', 'Spectrum Web Components', '#e34850', ['sp-*'], 'https://opensource.adobe.com/spectrum-web-components/components/button/'),
    lib('carbon', 'Carbon', '#0f62fe', ['cds-*', '.cds--*', '.bx--*'], 'https://carbondesignsystem.com/'),
    lib('aem-core', 'AEM Core Components', '#eb1000', ['.cmp-*'], 'https://wknd.site/us/en.html'),
  ].map(({ site, ...library }) => ({ name: library.name, site, libraries: [library] }));
})();
