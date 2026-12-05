import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatTabsModule } from '@angular/material/tabs';
import { ClaimQueue } from './claim-queue';

@Component({
  selector: 'app-work-queue',
  imports: [MatTabsModule, ClaimQueue],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Work queue</h1>
    <mat-tab-group animationDuration="0ms">
      <mat-tab label="My claims">
        <ng-template matTabContent><app-claim-queue assignedTo="me" /></ng-template>
      </mat-tab>
      <mat-tab label="Unassigned">
        <ng-template matTabContent><app-claim-queue assignedTo="unassigned" /></ng-template>
      </mat-tab>
    </mat-tab-group>
  `,
})
export class WorkQueue {}
