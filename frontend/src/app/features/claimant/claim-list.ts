import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({ selector: 'app-claim-list', changeDetection: ChangeDetectionStrategy.OnPush, template: '<h1>My claims</h1>' })
export class ClaimList {}
