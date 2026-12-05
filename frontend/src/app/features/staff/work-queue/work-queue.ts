import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatTabsModule } from '@angular/material/tabs';
import { ClaimQueue } from '../claim-queue/claim-queue';

@Component({
  selector: 'app-work-queue',
  imports: [MatTabsModule, ClaimQueue],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './work-queue.html',
  styleUrl: './work-queue.scss',
})
export class WorkQueue {}
