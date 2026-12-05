import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { ReportingApi } from '../../../core/api/reporting-api';
import { parseProblem } from '../../../core/errors/problem';
import { MoneyPipe } from '../../../shared/money-pipe';
import { StatusChip } from '../../../shared/status-chip/status-chip';

@Component({
  selector: 'app-dashboard',
  imports: [DatePipe, MatCardModule, MatButtonModule, MatTableModule, MatProgressBarModule, MoneyPipe, StatusChip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard {
  private readonly api = inject(ReportingApi);

  protected readonly columns = ['officerName', 'openCount', 'awaitingInfoCount', 'oldestOpenDays', 'idleCount'];
  protected readonly exposure = rxResource({ stream: () => this.api.exposure() });
  protected readonly workload = rxResource({ stream: () => this.api.workload() });

  protected refresh(): void {
    this.exposure.reload();
    this.workload.reload();
  }

  protected message(err: unknown): string {
    return parseProblem(err).detail;
  }
}
