// The old page header still renders its own tabs and badge under the new tag names.
@Component({ selector: 'lg-page-header', template: '<ng-content />' })
export class LgPageHeaderComponent {}

@Component({ selector: 'nv-tabs', template: '<ng-content />' })
export class LgHeaderTabsComponent {}

@Component({ selector: 'nv-badge', template: '<ng-content />' })
export class LgHeaderBadgeComponent {}
