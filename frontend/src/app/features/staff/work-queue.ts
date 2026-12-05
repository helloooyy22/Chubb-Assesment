import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({ selector: 'app-work-queue', changeDetection: ChangeDetectionStrategy.OnPush, template: '<h1>Work queue</h1>' })
export class WorkQueue {}
